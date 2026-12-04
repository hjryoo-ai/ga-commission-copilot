// 주간 배치 한 표(설계서 v0.1.54 §11 — weekly-generate.yml ⓓ summary). 의존성 없음(node 내장만) — summary 잡은 pnpm install 없이 돈다.
// 입력: 체인 요약(chain.ts --summary) · 예약 점검 결과(reserve.ts --precheck의 result JSON) · 평가 산출물(eval-out/<runId>/summary.json의 calls·시각) · 잡 결과.
//   node weekly/summary.ts --chain <chain.json> [--reserve '<json>'] [--eval-dir <eval-out>] [--eval-result success|failure|skipped|cancelled]
//                          [--reserve-result …] [--chain-result …] [--out <json>] [--markdown <md — 덧붙임>]
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChainSummary } from "./chain.ts";
import type { Precheck } from "./reserve.ts";

export interface EvalFacts {
  runId: string;
  trigger: string;
  set: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  calls: { groq: number; "workers-ai": number };
}

export interface WeeklyRow {
  stage: string;
  result: string;
  durationMs: number | null;
  /** 생성(플랜·설명·사규집)은 녹화 재생이라 0, 평가는 공급자별. */
  calls: { groq: number; "workers-ai": number };
  note: string;
}

export interface WeeklySummary {
  kind: "weekly-summary";
  version: 1;
  ok: boolean;
  rows: WeeklyRow[];
  llmCalls: { generation: number; evalGroq: number; evalWorkersAi: number };
}

/** eval-out 아래에서 가장 늦게 끝난 런의 summary.json(평가 하네스 evals/out/<runId>/summary.json). 없으면 null. */
export function findEvalSummary(dir: string): EvalFacts | null {
  if (!existsSync(dir)) return null;
  const cands: string[] = [];
  if (existsSync(join(dir, "summary.json"))) cands.push(join(dir, "summary.json"));
  for (const d of readdirSync(dir)) {
    const p = join(dir, d, "summary.json");
    if (statSync(join(dir, d)).isDirectory() && existsSync(p)) cands.push(p);
  }
  const facts = cands
    .map((p) => JSON.parse(readFileSync(p, "utf8")) as { runId: string; trigger: string; set: string; startedAt: string; finishedAt?: string; calls?: Record<string, number> })
    .filter((s) => typeof s.runId === "string" && typeof s.startedAt === "string")
    .map((s) => {
      const finishedAt = s.finishedAt ?? s.startedAt;
      return {
        runId: s.runId,
        trigger: s.trigger,
        set: s.set,
        startedAt: s.startedAt,
        finishedAt,
        durationMs: Math.max(0, Date.parse(finishedAt) - Date.parse(s.startedAt)),
        calls: { groq: s.calls?.groq ?? 0, "workers-ai": s.calls?.["workers-ai"] ?? 0 },
      };
    })
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  return facts.at(-1) ?? null;
}

const ZERO = { groq: 0, "workers-ai": 0 } as const;

export function weeklySummary(input: {
  chain: ChainSummary | null;
  chainResult?: string;
  reserve: Precheck | null;
  reserveResult?: string;
  evalFacts: EvalFacts | null;
  evalResult?: string;
}): WeeklySummary {
  const rows: WeeklyRow[] = [];
  if (input.chain) {
    for (const s of input.chain.steps)
      rows.push({ stage: `체인 · ${s.title}`, result: s.status, durationMs: s.status === "skipped" ? null : s.durationMs, calls: { ...ZERO }, note: s.reason || s.warnings.join(" · ") });
  } else rows.push({ stage: "체인", result: input.chainResult ?? "없음", durationMs: null, calls: { ...ZERO }, note: "체인 요약 없음(chain 잡 산출물)" });
  const r = input.reserve;
  rows.push({
    stage: "예약(사전 점검 → 예약 한 문장)",
    result: r ? (r.wai > 0 ? `예약 ${r.wai}` : "예약 없음") : (input.reserveResult ?? "skipped"),
    durationMs: null,
    calls: { ...ZERO },
    note: r ? `${r.reason} · 런타임 실효 상한 ${r.effectiveRuntimeCap}` : "",
  });
  const e = input.evalFacts;
  rows.push({
    stage: "평가 60문항(eval-on-prompt-change 재사용)",
    result: input.evalResult ?? (e ? "success" : "skipped"),
    durationMs: e?.durationMs ?? null,
    calls: e ? { ...e.calls } : { ...ZERO },
    note: e ? `${e.runId} · trigger ${e.trigger} · set ${e.set}` : "평가 산출물 없음",
  });
  const generation = input.chain ? input.chain.llmCalls.total : 0;
  const okResults = new Set(["success", "skipped", undefined]);
  const ok = Boolean(input.chain?.ok) && okResults.has(input.reserveResult) && okResults.has(input.evalResult);
  return { kind: "weekly-summary", version: 1, ok, rows, llmCalls: { generation, evalGroq: e?.calls.groq ?? 0, evalWorkersAi: e?.calls["workers-ai"] ?? 0 } };
}

const dur = (ms: number | null) => (ms === null ? "—" : ms >= 60_000 ? `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s` : `${(ms / 1000).toFixed(1)}s`);
const cell = (s: string) => s.replaceAll("|", "\\|").replaceAll("\n", " ");

export function weeklyMarkdown(s: WeeklySummary): string {
  return [
    `## 주간 배치 — ${s.ok ? "완주" : "미완주"}`,
    "",
    `LLM 호출: 플랜 0 · 설명 0 · 사규집 0(생성 합 ${s.llmCalls.generation} — 녹화 재생) · 평가 Groq ${s.llmCalls.evalGroq} · Workers AI ${s.llmCalls.evalWorkersAi}`,
    "",
    "| 단계 | 결과 | 소요 | LLM 호출(Groq · Workers AI) | 비고 |",
    "|---|---|---|---|---|",
    ...s.rows.map((r) => `| ${r.stage} | ${r.result} | ${dur(r.durationMs)} | ${r.calls.groq} · ${r.calls["workers-ai"]} | ${cell(r.note)} |`),
    "",
    "배포 단계 없음 — 주간 체인은 코드·데이터를 바꾸지 않는다(스트림 자동 교체 없음, DECISIONS 2026-12-04 §14.1-6 (c)).",
    "",
  ].join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  const arg = (name: string) => {
    const v = args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
    return v === "" ? undefined : v;
  };
  const chainPath = arg("--chain");
  const chain = chainPath && existsSync(chainPath) ? (JSON.parse(readFileSync(chainPath, "utf8")) as ChainSummary) : null;
  const reserveRaw = arg("--reserve");
  const reserve = reserveRaw ? (JSON.parse(reserveRaw) as Precheck) : null;
  const evalDir = arg("--eval-dir");
  const s = weeklySummary({
    chain,
    chainResult: arg("--chain-result"),
    reserve,
    reserveResult: arg("--reserve-result"),
    evalFacts: evalDir ? findEvalSummary(evalDir) : null,
    evalResult: arg("--eval-result"),
  });
  const md = weeklyMarkdown(s);
  console.log(md);
  const out = arg("--out");
  if (out) writeFileSync(out, `${JSON.stringify(s, null, 2)}\n`);
  const mdOut = arg("--markdown");
  if (mdOut) appendFileSync(mdOut, `${md}\n`);
}

if (import.meta.main) main();
