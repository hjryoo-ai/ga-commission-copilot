// E2E가 화면 값과 대조할 로컬 D1 사실(PHASES Phase 8 항목 3 — "그 설계사의 데이터가 실제로 보인다"). 원격은 읽지 않는다(--local만).
// 설계사 행을 읽는 질의는 전부 tenant_id·agent_id 조건을 단다(CLAUDE.md 규약 3). 금액은 읽은 값을 그대로 쓰고 계산하지 않는다(규약 2).
// global-setup.ts가 한 번 읽어 e2e/.facts.<이름>.json(.gitignore)에 쓰고, 시험은 그 파일을 읽는다. 오늘 예산 행처럼 시험 도중 바뀌는 값은 d1()로 그때 읽는다.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const WORKER = join(import.meta.dirname, "../../worker");
export const TENANT = "T1";
/** 답 단위 재사용 창(설계서 §6.4 — 24시간). 준비(e2e:prepare)의 스텁 평가 런 행이 이 안에 있어야 칩이 진짜 서버에서 답 카드를 낸다. 여유 1시간. */
const REUSE_WINDOW_MS = 23 * 60 * 60 * 1000;

type Row = Record<string, unknown>;

/** wrangler d1 execute copilot --local --json --command(문장 여러 개 — 문장마다 결과 배열). */
export function d1(sql: string): Row[][] {
  const r = spawnSync("pnpm", ["exec", "wrangler", "d1", "execute", "copilot", "--local", "--json", "--command", sql], {
    cwd: WORKER,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CLOUDFLARE_API_TOKEN: "", CLOUDFLARE_ACCOUNT_ID: "", NO_COLOR: "1" },
  });
  if (r.status !== 0) throw new Error(`wrangler d1 execute --local 실패(exit ${r.status}): ${(r.stderr || r.stdout).slice(0, 1500)}`);
  const start = r.stdout.search(/^\[/m);
  if (start < 0) throw new Error(`wrangler 출력에 JSON 없음: ${r.stdout.slice(0, 500)}`);
  return (JSON.parse(r.stdout.slice(start)) as { results: Row[] }[]).map((x) => x.results);
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

export interface AnswerRow {
  answerId: string;
  question: string;
  answer: string;
  promptVersion: string;
  toolCalls: number;
}

export interface AgentFacts {
  demoNo: 1 | 2 | 3;
  agentId: string;
  cardLabel: string;
  contractCount: number;
  name: string;
  grade: string | null;
  orgPath: string;
  /** 마지막 달(화면 2 기본) — close_ym · gross(세전) · 라인 수. */
  lastYm: string;
  lastGross: number;
  lastLineCount: number;
  ledgerCount: number;
  /** ledger_id → limit_amount(한도 상세 "한도 X원"). */
  limitAmount: Record<string, number>;
  /** 이 설계사의 재사용 가능한 검증 통과 답(스텁 평가 런 — cache_hit 0, 규정 검색 있음, 24시간 안). 최근 것이 앞. */
  passAnswers: AnswerRow[];
  /** 검증 통과 라인 설명(kind LINE) — calc_id · prompt_version. 화면에 나오는 것은 활성 explain_line 버전뿐이라 시험이 /me로 거른다. */
  lineExplanations: { calcId: string; promptVersion: string }[];
}

export interface Facts {
  streamHash: string;
  slot: "a" | "b";
  agents: AgentFacts[];
  latestEval: { runId: string; trigger: string; total: number; passed: number } | null;
  readAt: string;
}

export function loadFacts(now = new Date()): Facts {
  const [meta] = d1("SELECT stream_hash, slot FROM stream_meta WHERE active = 1");
  const active = meta?.[0] as { stream_hash: string; slot: "a" | "b" } | undefined;
  if (!active) throw new Error("로컬 D1에 활성 스트림이 없다 — 먼저 pnpm run e2e:prepare");
  const { stream_hash: h, slot } = active;
  if (slot !== "a" && slot !== "b") throw new Error(`slot ${String(slot)}`);
  const [demo] = d1(`SELECT demo_no, agent_id, card_label, contract_count FROM demo_agents WHERE stream_hash = ${q(h)} AND tenant_id = ${q(TENANT)} ORDER BY demo_no`);
  const ids = (demo ?? []).map((r) => String(r.agent_id));
  if (ids.length !== 3) throw new Error(`demo_agents ${ids.length}행 — 3이어야 한다`);
  const inIds = `agent_id IN (${ids.map(q).join(", ")})`;
  const scope = `tenant_id = ${q(TENANT)} AND ${inIds}`;
  const [profiles, months, lines, ledgers, answers, evals, expl] = d1(
    [
      `SELECT agent_id, name, grade, org_path FROM agent_profile_${slot} WHERE ${scope}`,
      `SELECT agent_id, close_ym, gross FROM earnings_month_${slot} WHERE ${scope}`,
      `SELECT agent_id, close_ym, COUNT(*) AS n FROM earnings_line_${slot} WHERE ${scope} GROUP BY agent_id, close_ym`,
      `SELECT agent_id, ledger_id, limit_amount FROM policy_limit_${slot} WHERE ${scope}`,
      `SELECT agent_id, answer_id, question, answer, prompt_version, tool_calls, created_at FROM answer_log WHERE ${scope} AND stream_hash = ${q(h)} AND cache_hit = 0 AND refused = 0 AND grounding_status = 'PASS' AND retrieved_chunks <> '[]' ORDER BY created_at DESC`,
      `SELECT run_id, trigger, total, passed FROM eval_run ORDER BY started_at DESC LIMIT 1`,
      `SELECT agent_id, subject_id, prompt_version FROM explanation WHERE ${scope} AND stream_hash = ${q(h)} AND kind = 'LINE' AND grounding_status = 'PASS' ORDER BY CAST(subject_id AS INTEGER)`,
    ].join(";\n"),
  );
  const since = now.getTime() - REUSE_WINDOW_MS;
  const agents = (demo ?? []).map((d): AgentFacts => {
    const id = String(d.agent_id);
    const p = (profiles ?? []).find((r) => r.agent_id === id);
    if (!p) throw new Error(`agent_profile 없음: ${id}`);
    const ms = (months ?? []).filter((r) => r.agent_id === id).sort((a, b) => String(a.close_ym).localeCompare(String(b.close_ym)));
    const last = ms.at(-1);
    if (!last) throw new Error(`earnings_month 없음: ${id}`);
    const lastYm = String(last.close_ym);
    const ls = (ledgers ?? []).filter((r) => r.agent_id === id);
    return {
      demoNo: Number(d.demo_no) as 1 | 2 | 3,
      agentId: id,
      cardLabel: String(d.card_label),
      contractCount: Number(d.contract_count),
      name: String(p.name),
      grade: p.grade === null ? null : String(p.grade),
      orgPath: String(p.org_path),
      lastYm,
      lastGross: Number(last.gross),
      lastLineCount: Number((lines ?? []).find((r) => r.agent_id === id && r.close_ym === lastYm)?.n ?? 0),
      ledgerCount: ls.length,
      limitAmount: Object.fromEntries(ls.map((r) => [String(r.ledger_id), Number(r.limit_amount)])),
      passAnswers: (answers ?? [])
        .filter((r) => r.agent_id === id && Date.parse(String(r.created_at)) >= since)
        .map((r) => ({ answerId: String(r.answer_id), question: String(r.question), answer: String(r.answer), promptVersion: String(r.prompt_version), toolCalls: (JSON.parse(String(r.tool_calls)) as unknown[]).length })),
      lineExplanations: (expl ?? []).filter((r) => r.agent_id === id).map((r) => ({ calcId: String(r.subject_id), promptVersion: String(r.prompt_version) })),
    };
  });
  const e = evals?.[0];
  return {
    streamHash: h,
    slot,
    agents,
    latestEval: e ? { runId: String(e.run_id), trigger: String(e.trigger), total: Number(e.total), passed: Number(e.passed) } : null,
    readAt: now.toISOString(),
  };
}

export const factsPath = (name: string) => join(import.meta.dirname, `.facts.${name}.json`);
export const writeFacts = (name: string, f: Facts) => writeFileSync(factsPath(name), `${JSON.stringify(f, null, 2)}\n`);
export const readFacts = (name: string): Facts => JSON.parse(readFileSync(factsPath(name), "utf8")) as Facts;

/** 화면의 금액 표기(web/src/format.ts won과 같은 ko-KR 천 단위 + "원"). 값은 D1에서 읽은 그대로 — 계산하지 않는다. */
export const wonText = (n: number) => `${new Intl.NumberFormat("ko-KR").format(n)}원`;

/** 오늘(UTC) 전역 질문 카운터(budget_counter scope 'global') — 공개 /budget 대조용, 시험 도중 바뀌므로 그때 읽는다. 설계사 행이 아니다. */
export function globalUsedToday(now = new Date()): number {
  const day = now.toISOString().slice(0, 10);
  const [rows] = d1(`SELECT used FROM budget_counter WHERE scope = 'global' AND day = ${q(day)}`);
  return Number(rows?.[0]?.used ?? 0);
}
