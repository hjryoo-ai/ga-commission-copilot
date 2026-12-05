import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../providers/prompt.ts";
import type { ChainSummary } from "../weekly/chain.ts";
import { NEURONS, parseWranglerRows, precheck, precheckMarkdown, RESERVE_SCOPE, reserveSql, runtimeCapOf, usageSql } from "../weekly/reserve.ts";
import { findEvalSummary, weeklyMarkdown, weeklySummary, weeklyTitle } from "../weekly/summary.ts";

// PHASES Phase 7 항목 1 — 평가 배치의 Workers AI 런타임 예약(설계서 v0.1.54 §6.2)과 주간 한 표(§11 weekly-generate.yml ⓓ). 원격 호출 없음 — SQL은 node:sqlite로 돌린다.
const MIGRATIONS = readdirSync(join(REPO_ROOT, "worker/migrations"))
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((f) => readFileSync(join(REPO_ROOT, "worker/migrations", f), "utf8"));
const DAY = "2026-12-05";
const NOON = new Date("2026-12-05T12:00:00Z");

describe("예약 한 문장(INSERT … ON CONFLICT(scope, day) DO UPDATE SET used = MAX(used, excluded.used))", () => {
  it("문장 원문 — 검사한 리터럴만, 날·호출 수 형식이 틀리면 던진다", () => {
    expect(reserveSql(DAY, 60)).toBe(
      "INSERT INTO budget_counter (scope, day, used) VALUES ('reserve:provider:workers-ai', '2026-12-05', 60) ON CONFLICT(scope, day) DO UPDATE SET used = MAX(used, excluded.used)",
    );
    expect(() => reserveSql("2026-12-5", 60)).toThrow(/YYYY-MM-DD/);
    expect(() => reserveSql("2026-13-40", 60)).toThrow(/YYYY-MM-DD/);
    expect(() => reserveSql(DAY, -1)).toThrow(/정수/);
    expect(() => reserveSql(DAY, 1.5)).toThrow(/정수/);
    expect(() => reserveSql("2026-12-05'; DROP TABLE budget_counter; --", 60)).toThrow();
  });

  it("마이그레이션 그대로의 budget_counter(PK scope, day)에서: 처음은 넣고, 다시 돌리면 큰 값 하나(멱등 — 줄이지 않는다), 사용 카운터·다른 날은 그대로", () => {
    const db = new DatabaseSync(":memory:");
    for (const m of MIGRATIONS) db.exec(m);
    db.exec("INSERT INTO budget_counter (scope, day, used) VALUES ('provider:workers-ai', '2026-12-05', 7), ('reserve:provider:workers-ai', '2026-12-04', 60)");
    const rows = () => db.prepare("SELECT scope, day, used FROM budget_counter ORDER BY scope, day").all().map((r) => ({ ...r }));
    db.exec(reserveSql(DAY, 60));
    db.exec(reserveSql(DAY, 60));
    db.exec(reserveSql(DAY, 40));
    expect(rows()).toEqual([
      { scope: "provider:workers-ai", day: "2026-12-05", used: 7 },
      { scope: RESERVE_SCOPE, day: "2026-12-04", used: 60 },
      { scope: RESERVE_SCOPE, day: "2026-12-05", used: 60 },
    ]);
    db.exec(reserveSql(DAY, 80));
    expect(rows().at(-1)).toEqual({ scope: RESERVE_SCOPE, day: DAY, used: 80 });
  });

  it("사전 점검 읽기 문장: 그날 런타임·배치·예약 세 범위만", () => {
    expect(usageSql(DAY)).toBe("SELECT scope, used FROM budget_counter WHERE day = '2026-12-05' AND scope IN ('provider:workers-ai', 'batch:explain:workers-ai', 'reserve:provider:workers-ai')");
  });

  it("wrangler --json 출력(앞 진행 문구 허용)을 읽고, 배포 설정 BUDGET_WORKERS_AI(최상위 vars)는 80", () => {
    const out = `🌀 Executing on remote database copilot\n[\n  {\n    "results": [{ "scope": "provider:workers-ai", "used": 3 }],\n    "success": true,\n    "meta": {}\n  }\n]\n`;
    expect(parseWranglerRows(out)).toEqual([{ scope: "provider:workers-ai", used: 3 }]);
    expect(() => parseWranglerRows("no json")).toThrow(/JSON이 없다/);
    expect(runtimeCapOf(readFileSync(join(REPO_ROOT, "worker/wrangler.jsonc"), "utf8"))).toBe(80);
  });
});

describe("사전 점검(그날 Workers AI 최악 뉴런 > 9,500이면 평가 Workers AI 0 — Groq만)", () => {
  const base = { requested: 60, runtimeCap: 80, day: DAY, now: NOON };

  it("수치 근거 상수: 답변 경로 110(phase-6 기준선 4,641.6 ÷ 42) · 배치 98(v0.1.19) · 멈춤선 9,500", () => {
    expect(NEURONS).toEqual({ answerPerCall: 110, batchPerCall: 98, stopAt: 9_500, dailyFree: 10_000 });
    expect(4641.6 / 42).toBeCloseTo(110.5, 1); // 설계서 v0.1.39 "60호출 약 6,600" = 60 × 110
  });

  it("평소(사용 0): 예약 60, 런타임 실효 상한 80 − 60 = 20, 최악 = 20 × 110 + 60 × 110 = 8,800", () => {
    const p = precheck({ ...base, rows: [] });
    expect([p.wai, p.effectiveRuntimeCap, p.neurons.total]).toEqual([60, 20, 8_800]);
    expect(p.reason).toMatch(/예약 60, 런타임 실효 상한 20/);
  });

  it("런타임이 이미 실효 상한보다 많이 썼으면 그 사용으로 센다 — 25회면 25 × 110 + 6,600 = 9,350(통과), 30회면 9,900 → 0", () => {
    expect(precheck({ ...base, rows: [{ scope: "provider:workers-ai", used: 25 }] })).toMatchObject({ wai: 60, neurons: { total: 9_350 } });
    const p = precheck({ ...base, rows: [{ scope: "provider:workers-ai", used: 30 }] });
    expect([p.wai, p.neurons.total]).toEqual([0, 9_900]);
    expect(p.reason).toMatch(/9,900뉴런 > 9,500 — 평가 Workers AI 0\(Groq만\)/);
  });

  it("같은 날 설명 배치가 돌았으면(90 × 98 = 8,820) 0, 같은 날 앞선 예약(다른 평가 배치 — 원격 카운터에 없는 호출)도 0", () => {
    expect(precheck({ ...base, rows: [{ scope: "batch:explain:workers-ai", used: 90 }] }).wai).toBe(0);
    expect(precheck({ ...base, rows: [{ scope: "batch:explain:workers-ai", used: 6 }] }).wai).toBe(60); // 8,800 + 588 = 9,388
    const again = precheck({ ...base, rows: [{ scope: RESERVE_SCOPE, used: 60 }] });
    expect([again.wai, again.neurons.earlierReserve]).toEqual([0, 6_600]);
  });

  it("요청 0 · UTC 23시 이후 시작 · 예약 날 ≠ 지금 UTC 날 → 0(예약하지 않는다)", () => {
    expect(precheck({ ...base, requested: 0, rows: [] })).toMatchObject({ wai: 0, reason: expect.stringContaining("요청 0") });
    expect(precheck({ ...base, now: new Date("2026-12-05T23:05:00Z"), rows: [] })).toMatchObject({ wai: 0, reason: expect.stringContaining("자정") });
    expect(precheck({ ...base, now: new Date("2026-12-06T00:01:00Z"), rows: [] })).toMatchObject({ wai: 0, reason: expect.stringContaining("≠ 지금 UTC 날") });
  });

  it("요약 표(마크다운)에 사용·실효 상한·최악 뉴런·결정이 있다", () => {
    const md = precheckMarkdown(precheck({ ...base, rows: [] }));
    expect(md).toContain("| 런타임 설정 상한 → 예약 뒤 실효 상한 | 80 → 20 |");
    expect(md).toContain("| 평가 Workers AI 호출 | 요청 60 → **60** |");
  });
});

describe("주간 한 표(weekly-summary)", () => {
  const chain: ChainSummary = {
    kind: "weekly-chain",
    version: 1,
    startedAt: "2026-12-05T18:00:00.000Z",
    finishedAt: "2026-12-05T18:00:03.000Z",
    durationMs: 3000,
    ok: true,
    activeStream: "f".repeat(64),
    streamHash: "f".repeat(64),
    llmCalls: { total: 0 },
    steps: (["plan", "expand", "verify", "hash", "rulebook", "explain", "remote"] as const).map((id) => ({ id, title: id, status: "ok" as const, reason: "", durationMs: 100, llmCalls: 0, warnings: [], detail: {} })),
  };

  it("eval-out에서 가장 늦게 끝난 런의 calls·소요를 읽어 한 표 — 생성 0, 평가 Groq n · Workers AI m", () => {
    const dir = mkdtempSync(join(tmpdir(), "eval-out-"));
    for (const [id, fin, groq, wai] of [
      ["20261205T180500-weekly", "2026-12-05T18:33:00.000Z", 50, 43],
      ["20261128T180500-weekly", "2026-11-28T18:30:00.000Z", 1, 1],
    ] as const) {
      mkdirSync(join(dir, id));
      writeFileSync(join(dir, id, "summary.json"), JSON.stringify({ runId: id, trigger: "weekly", set: "all", startedAt: "2026-12-05T18:05:00.000Z", finishedAt: fin, calls: { groq, "workers-ai": wai } }));
    }
    const facts = findEvalSummary(dir)!;
    expect([facts.runId, facts.calls, facts.durationMs]).toEqual(["20261205T180500-weekly", { groq: 50, "workers-ai": 43 }, 28 * 60_000]);
    const reserve = precheck({ requested: 60, runtimeCap: 80, day: DAY, now: NOON, rows: [] });
    const s = weeklySummary({ chain, reserve, reserveResult: "success", evalFacts: facts, evalResult: "success" });
    expect(s.ok).toBe(true);
    expect(s.llmCalls).toEqual({ generation: 0, evalGroq: 50, evalWorkersAi: 43 });
    expect(s.rows).toHaveLength(9);
    const md = weeklyMarkdown(s);
    expect(md).toContain("LLM 호출: 플랜 0 · 설명 0 · 사규집 0(생성 합 0 — 녹화 재생) · 평가 Groq 50 · Workers AI 43");
    expect(md).toContain("| 평가 60문항(eval-on-prompt-change 재사용) | success | 28m 0s | 50 · 43 |");
    expect(md).toContain("| 예약(사전 점검 → 예약 한 문장) | 예약 60 |");
  });

  it("평가를 건너뛰었거나 산출물이 없으면 평가 호출 0, 체인 요약이 없으면 미완주", () => {
    const skipped = weeklySummary({ chain, reserve: null, reserveResult: "success", evalFacts: null, evalResult: "skipped" });
    expect([skipped.ok, skipped.llmCalls]).toEqual([true, { generation: 0, evalGroq: 0, evalWorkersAi: 0 }]);
    expect(findEvalSummary(join(tmpdir(), "없는-폴더-weekly"))).toBeNull();
    const broken = weeklySummary({ chain: null, chainResult: "failure", reserve: null, evalFacts: null, evalResult: "skipped" });
    expect(broken.ok).toBe(false);
    expect(weeklyMarkdown(broken)).toMatch(/^## 주간 배치 — 미완주/);
  });

  it("제목: 평가 skipped면 \"체인만(평가 건너뜀)\" — 완주가 아니다(예행 런 47474193942: skip_eval=true · 예약 없음 · 평가 skipped)", () => {
    const reserve = precheck({ requested: 0, runtimeCap: 80, day: DAY, now: NOON, rows: [] });
    const s = weeklySummary({ chain, chainResult: "success", reserve, reserveResult: "success", evalFacts: null, evalResult: "skipped" });
    expect([s.ok, s.status, s.failed]).toEqual([true, "chain-only", []]);
    expect(weeklyTitle(s)).toBe("주간 배치 — 체인만(평가 건너뜀)");
    expect(weeklyMarkdown(s)).toMatch(/^## 주간 배치 — 체인만\(평가 건너뜀\)\n/);
    expect(weeklyMarkdown(s)).not.toContain("완주");
    // 평가 잡 결과 인자가 없고 산출물도 없으면 역시 건너뜀
    expect(weeklySummary({ chain, reserve: null, evalFacts: null }).status).toBe("chain-only");
  });

  it("제목: 체인 ok + 평가 성공일 때만 \"완주\"(잡 결과 인자가 없으면 평가 산출물이 있을 때 성공)", () => {
    const facts = { runId: "20261206T180500-weekly", trigger: "weekly", set: "all", startedAt: "2026-12-06T18:05:00.000Z", finishedAt: "2026-12-06T18:30:00.000Z", durationMs: 25 * 60_000, calls: { groq: 50, "workers-ai": 43 } };
    const s = weeklySummary({ chain, chainResult: "success", reserve: null, reserveResult: "success", evalFacts: facts, evalResult: "success" });
    expect([s.ok, s.status, weeklyTitle(s)]).toEqual([true, "complete", "주간 배치 — 완주"]);
    expect(weeklyMarkdown(s)).toMatch(/^## 주간 배치 — 완주\n/);
    expect(weeklySummary({ chain, reserve: null, evalFacts: facts }).status).toBe("complete");
    // 평가 잡이 success라고 했으면 산출물이 없어도(다운로드 실패) 완주 — 평가 행 비고에 "평가 산출물 없음"
    const noArtifact = weeklySummary({ chain, reserve: null, evalFacts: null, evalResult: "success" });
    expect([noArtifact.status, noArtifact.rows.at(-1)!.note]).toEqual(["complete", "평가 산출물 없음"]);
  });

  it("제목: 체인 · 예약 · 평가 중 실패가 있으면 실패한 잡을 제목에 — 평가 성공이어도 완주가 아니다", () => {
    const facts = { runId: "r", trigger: "weekly", set: "all", startedAt: "2026-12-06T18:05:00.000Z", finishedAt: "2026-12-06T18:30:00.000Z", durationMs: 1, calls: { groq: 1, "workers-ai": 1 } };
    const title = (input: Parameters<typeof weeklySummary>[0]) => weeklyTitle(weeklySummary(input));
    expect(title({ chain: { ...chain, ok: false }, chainResult: "failure", reserve: null, reserveResult: "skipped", evalFacts: null, evalResult: "skipped" })).toBe("주간 배치 — 미완주(실패: 체인)");
    expect(title({ chain: null, chainResult: "failure", reserve: null, evalFacts: null, evalResult: "skipped" })).toBe("주간 배치 — 미완주(실패: 체인(failure))");
    expect(title({ chain: null, chainResult: "success", reserve: null, evalFacts: null })).toBe("주간 배치 — 미완주(실패: 체인(요약 없음))");
    // chain.json은 ok인데 chain 잡이 실패(업로드 뒤 단계 등) — 전에는 놓쳤다
    expect(title({ chain, chainResult: "failure", reserve: null, evalFacts: facts, evalResult: "success" })).toBe("주간 배치 — 미완주(실패: 체인(failure))");
    expect(title({ chain, chainResult: "success", reserve: null, reserveResult: "failure", evalFacts: null, evalResult: "skipped" })).toBe("주간 배치 — 미완주(실패: 예약(failure))");
    expect(title({ chain, chainResult: "success", reserve: null, reserveResult: "success", evalFacts: null, evalResult: "failure" })).toBe("주간 배치 — 미완주(실패: 평가(failure))");
    expect(title({ chain, chainResult: "success", reserve: null, reserveResult: "success", evalFacts: facts, evalResult: "cancelled" })).toBe("주간 배치 — 미완주(실패: 평가(cancelled))");
    const both = weeklySummary({ chain: { ...chain, ok: false }, reserve: null, reserveResult: "failure", evalFacts: null, evalResult: "failure" });
    expect([both.ok, both.status, both.failed]).toEqual([false, "incomplete", ["체인", "예약(failure)", "평가(failure)"]]);
    expect(weeklyMarkdown(both)).toMatch(/^## 주간 배치 — 미완주\(실패: 체인 · 예약\(failure\) · 평가\(failure\)\)\n/);
  });
});
