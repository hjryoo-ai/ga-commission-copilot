// 평가 배치의 Workers AI 런타임 예약(설계서 v0.1.54 §6.2·§10.4 — v0.1.39 "평가 당일 BUDGET_WORKERS_AI 0"을 설정 커밋·배포 없이).
// 예약 행 = budget_counter(scope 'reserve:provider:workers-ai', day = UTC 날, used = 예약 호출 수). 런타임 실효 상한 = max(0, BUDGET_WORKERS_AI − 예약).
// 사용 카운터(provider:workers-ai)는 건드리지 않는다. 예약을 쓰는 것은 워크플로뿐이다(런타임 코드에 쓰기 경로 없음) — 이 파일은 SQL을 만들고 점검만 한다.
// 실행(원격 읽기·쓰기)은 weekly-generate.yml이 wrangler d1 execute copilot --remote로 한다.
//   node weekly/reserve.ts --print [--calls 60] [--day YYYY-MM-DD]                  예약 한 문장(INSERT … ON CONFLICT … MAX)
//   node weekly/reserve.ts --usage-sql [--day …]                                    사전 점검용 읽기 한 문장
//   node weekly/reserve.ts --precheck <wrangler --json 출력> [--calls 60] [--day …] [--now ISO] [--github-output <f>] [--markdown <f>]
//                                                                                     → wai=<실제 쓸 Workers AI 호출 수>·reason·result(JSON 한 줄)
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "../providers/prompt.ts";

export const RESERVE_SCOPE = "reserve:provider:workers-ai";
/** 사전 점검이 읽는 범위(그날 Workers AI 뉴런을 쓰는 원격 카운터). 평가 하네스 호출은 로컬 D1에 세므로 원격에 없다 — 예약 행으로 본다. */
export const USAGE_SCOPES = ["provider:workers-ai", "batch:explain:workers-ai", RESERVE_SCOPE] as const;
/** 평가 60문항 런의 Workers AI 호출 기본값(eval-on-prompt-change set=all — 설계서 v0.1.37). */
export const DEFAULT_CALLS = 60;

/**
 * 뉴런 단가와 멈춤선(설계서 v0.1.54 §6.2 — 근거):
 * - answerPerCall 110: 답변 경로(런타임 폴백 = 평가 하네스 — 같은 worker 공급자 코드·answer 프롬프트) 실측 4,641.6뉴런 ÷ 응답 42회 = 110.5
 *   (phase-6.md 기준선 2026-11-13, §10.1 표 "실측 107.5"). §6.2 표의 98은 설명 배치 실측이라 답변 경로에는 110을 쓴다(실측이 다르면 실측).
 * - batchPerCall 98: 설명 배치 실측(대시보드 70회 = 6,870뉴런, 응답 usage와 일치 — v0.1.19 §4.1(b)·§10.4).
 * - stopAt 9,500: 하루 10,000뉴런(§10.1)에서 질문 임베딩 bge-m3(질문당 수 뉴런)·여유 500.
 */
export const NEURONS = { answerPerCall: 110, batchPerCall: 98, stopAt: 9_500, dailyFree: 10_000 } as const;
/** 평가 60문항은 약 28분(phase-6.md 기준선 27분 44초) — 예약은 UTC 날 단위라 이 시각 뒤에 시작하면 자정을 넘겨 예약 밖으로 나간다. */
export const LATEST_START_UTC_HOUR = 23;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const utcDay = (now: Date) => now.toISOString().slice(0, 10);

function checkDay(day: string): string {
  if (!DAY.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) throw new Error(`day ${day}: YYYY-MM-DD 아님`);
  return day;
}

function checkCalls(calls: number): number {
  if (!Number.isSafeInteger(calls) || calls < 0 || calls > 9_999) throw new Error(`calls ${calls}: 0~9999 정수 아님`);
  return calls;
}

/**
 * 예약 한 문장. 같은 날 다시 돌려도 큰 값 하나만 남는다(MAX — 멱등, 줄이지 않는다). 값은 검사한 리터럴뿐(외부 입력 없음).
 * 규약 5의 카운터 증가 문장이 아니다 — 예약 행은 세는 행이 아니라 그날 평가 배치 몫을 적는 행이다(설계서 v0.1.54 §6.2).
 */
export function reserveSql(day: string, calls: number): string {
  return `INSERT INTO budget_counter (scope, day, used) VALUES ('${RESERVE_SCOPE}', '${checkDay(day)}', ${checkCalls(calls)}) ON CONFLICT(scope, day) DO UPDATE SET used = MAX(used, excluded.used)`;
}

export function usageSql(day: string): string {
  return `SELECT scope, used FROM budget_counter WHERE day = '${checkDay(day)}' AND scope IN (${USAGE_SCOPES.map((s) => `'${s}'`).join(", ")})`;
}

/** wrangler d1 execute --json 출력(앞에 진행 문구가 있을 수 있다 — JSON 배열이 시작하는 줄부터) → 행. */
export function parseWranglerRows(text: string): { scope: string; used: number }[] {
  const start = text.search(/^\[/m);
  if (start < 0) throw new Error(`wrangler 출력에 JSON이 없다: ${text.slice(0, 200)}`);
  const res = JSON.parse(text.slice(start)) as { results?: { scope: string; used: number }[] }[];
  const rows = res.at(-1)?.results;
  if (!Array.isArray(rows)) throw new Error("wrangler 출력에 results가 없다");
  for (const r of rows) if (typeof r.scope !== "string" || !Number.isSafeInteger(r.used)) throw new Error(`행 형식: ${JSON.stringify(r)}`);
  return rows;
}

/** worker/wrangler.jsonc 최상위 vars의 BUDGET_WORKERS_AI(배포 설정 — 런타임 설정 상한). */
export function runtimeCapOf(wranglerText: string): number {
  const m = wranglerText.match(/"BUDGET_WORKERS_AI":\s*"(\d{1,4})"/);
  if (!m) throw new Error("wrangler.jsonc에 BUDGET_WORKERS_AI가 없다");
  return Number(m[1]);
}

export interface Precheck {
  day: string;
  /** 요청한 평가 Workers AI 호출 수. */
  requested: number;
  /** 실제 쓸 수(0이면 Groq만, 예약하지 않는다). */
  wai: number;
  reason: string;
  usage: { runtime: number; batch: number; reserved: number };
  runtimeCap: number;
  /** 예약 뒤 런타임 실효 상한 = max(0, 설정 상한 − max(기존 예약, 요청)). */
  effectiveRuntimeCap: number;
  /** 그날 Workers AI 뉴런 최악 추정(답변 경로 110 · 배치 98). */
  neurons: { runtime: number; batch: number; earlierReserve: number; eval: number; total: number; stopAt: number };
}

/**
 * 사전 점검: 그날 최악 뉴런 = max(런타임 사용, 예약 뒤 실효 상한) × 110 + 배치 사용 × 98 + 기존 예약 × 110(그날 이미 다른 평가 배치가 예약했다 — 그 호출은 원격 카운터에 없다)
 * + 요청 × 110 이 멈춤선(9,500)을 넘으면 평가 Workers AI 0(Groq만). UTC 23시 이후 시작도 0(자정을 넘기면 예약 밖).
 */
export function precheck(input: { rows: readonly { scope: string; used: number }[]; requested: number; runtimeCap: number; day: string; now: Date }): Precheck {
  const requested = checkCalls(input.requested);
  const used = (s: string) => input.rows.find((r) => r.scope === s)?.used ?? 0;
  const usage = { runtime: used("provider:workers-ai"), batch: used("batch:explain:workers-ai"), reserved: used(RESERVE_SCOPE) };
  const effectiveRuntimeCap = Math.max(0, input.runtimeCap - Math.max(usage.reserved, requested));
  const n = {
    runtime: Math.max(usage.runtime, effectiveRuntimeCap) * NEURONS.answerPerCall,
    batch: usage.batch * NEURONS.batchPerCall,
    earlierReserve: usage.reserved * NEURONS.answerPerCall,
    eval: requested * NEURONS.answerPerCall,
  };
  const neurons = { ...n, total: n.runtime + n.batch + n.earlierReserve + n.eval, stopAt: NEURONS.stopAt };
  const base = { day: input.day, requested, usage, runtimeCap: input.runtimeCap, effectiveRuntimeCap, neurons };
  if (requested === 0) return { ...base, wai: 0, reason: "요청 0 — 예약하지 않는다(Groq만)" };
  if (input.day !== utcDay(input.now)) return { ...base, wai: 0, reason: `예약 날 ${input.day} ≠ 지금 UTC 날 ${utcDay(input.now)} — Groq만` };
  if (input.now.getUTCHours() >= LATEST_START_UTC_HOUR) return { ...base, wai: 0, reason: `UTC ${LATEST_START_UTC_HOUR}시 이후 — 평가(약 28분)가 자정을 넘겨 예약 밖으로 나갈 수 있다, Groq만` };
  if (neurons.total > NEURONS.stopAt)
    return { ...base, wai: 0, reason: `그날 Workers AI 최악 ${neurons.total.toLocaleString("en-US")}뉴런 > ${NEURONS.stopAt.toLocaleString("en-US")} — 평가 Workers AI 0(Groq만)` };
  return { ...base, wai: requested, reason: `최악 ${neurons.total.toLocaleString("en-US")}뉴런 ≤ ${NEURONS.stopAt.toLocaleString("en-US")} — 예약 ${requested}, 런타임 실효 상한 ${effectiveRuntimeCap}` };
}

export function precheckMarkdown(p: Precheck): string {
  return [
    `### Workers AI 예약(${p.day} UTC)`,
    "",
    "| 항목 | 값 |",
    "|---|---|",
    `| 원격 사용 — 런타임 provider:workers-ai · 배치 · 기존 예약 | ${p.usage.runtime} · ${p.usage.batch} · ${p.usage.reserved} |`,
    `| 런타임 설정 상한 → 예약 뒤 실효 상한 | ${p.runtimeCap} → ${p.effectiveRuntimeCap} |`,
    `| 최악 뉴런(런타임 ${p.neurons.runtime} + 배치 ${p.neurons.batch} + 기존 예약 ${p.neurons.earlierReserve} + 평가 ${p.neurons.eval}) | ${p.neurons.total} / 멈춤선 ${p.neurons.stopAt} |`,
    `| 평가 Workers AI 호출 | 요청 ${p.requested} → **${p.wai}** |`,
    `| 이유 | ${p.reason.replaceAll("|", "\\|")} |`,
    "",
    "",
  ].join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const now = arg("--now") ? new Date(arg("--now")!) : new Date();
  const day = checkDay(arg("--day") ?? utcDay(now));
  const calls = checkCalls(Number(arg("--calls") ?? DEFAULT_CALLS));
  if (args.includes("--print")) {
    console.log(reserveSql(day, calls));
    return;
  }
  if (args.includes("--usage-sql")) {
    console.log(usageSql(day));
    return;
  }
  const file = arg("--precheck");
  if (!file) {
    console.error("usage: reserve.ts --print [--calls N] [--day D] | --usage-sql [--day D] | --precheck <wrangler.json> [--calls N] [--day D] [--now ISO] [--github-output f] [--markdown f]");
    process.exit(2);
  }
  const runtimeCap = runtimeCapOf(readFileSync(join(REPO_ROOT, "worker/wrangler.jsonc"), "utf8"));
  const p = precheck({ rows: parseWranglerRows(readFileSync(file, "utf8")), requested: calls, runtimeCap, day, now });
  const lines = [`wai=${p.wai}`, `reason=${p.reason.replaceAll("\n", " ")}`, `result=${JSON.stringify(p)}`];
  console.log(lines.join("\n"));
  const gh = arg("--github-output");
  if (gh) appendFileSync(gh, `${lines.join("\n")}\n`);
  const md = arg("--markdown");
  if (md) appendFileSync(md, precheckMarkdown(p));
}

if (import.meta.main) main();
