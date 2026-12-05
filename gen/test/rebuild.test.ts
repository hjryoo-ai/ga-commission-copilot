import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Kind } from "../explain/context.ts";
import { promptVersionOf } from "../explain/generate.ts";
import { REPO_ROOT } from "../providers/prompt.ts";
import { loadRulebook, loadSimStub } from "../load/d1.ts";
import { type D1Exec, type ExplanationInput, loadExplanations, loadSlot, metaRows, purgeInactive, slotCounts } from "../load/flow.ts";
import { CHECKSUM_EXCLUDE, checksums, DERIVED_TABLES, inputsFromFiles, KEPT_TABLES, purgeStatements, rebuild, type RebuildInputs, type RebuildReport } from "../load/rebuild.ts";
import { loadMigration, READ_MODEL } from "../load/sql.ts";
import { pickStream } from "../load/views.ts";

// Phase 7 항목 3(설계서 v0.1.52 §5.4 재구축): 마이그레이션 0001~0007 전부를 node:sqlite에 적용하고(load-flow 시험과 같은 방식 — D1과 같은 SQLite 엔진),
// 실제 활성 스트림(data/stream) · 설명(data/explain) · 사규집(data/rulebook) · 시뮬레이션 스텁(contracts/sim)으로 재구축을 돌린다.
// wrangler 로컬 D1 실행은 docs/evidence/logs/phase-7-rebuild.log(같은 rebuild 함수, 실행기만 wrangler).
const MIGRATIONS = readdirSync(join(REPO_ROOT, "worker/migrations"))
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((f) => readFileSync(join(REPO_ROOT, "worker/migrations", f), "utf8"));

function sqliteExec(db: DatabaseSync): D1Exec {
  return {
    query: (sql) => db.prepare(sql).all() as Record<string, unknown>[],
    apply: (statements) => statements.map((s) => ({ changes: Number(db.prepare(s).run().changes) })),
  };
}

const quiet = { log: () => {} };
let inputs: RebuildInputs;
let sqlite: DatabaseSync;
let db: D1Exec;

// 시간 제한(2026-12-05 첫 푸시 ci 런 47275433535 — 러너가 로컬보다 약 7~8배 느리다): 리플레이 훅과 CI에서 1초를 넘긴 시험에 러너 실측의 5배 이상(하한 30초)
beforeAll(() => {
  inputs = inputsFromFiles(pickStream(undefined)); // projection-java 리플레이 1회(뷰 해시 대조 포함)
}, 120_000); // 기본 10초 — 리플레이(JVM)라 러너에서 가장 무겁다
beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  for (const m of MIGRATIONS) sqlite.exec(m);
  db = sqliteExec(sqlite);
}, 30_000);

/** 운영 기록 표 5개에 한 행씩(재구축 뒤에도 그대로여야 한다). */
function seedOperational(): Record<string, unknown[]> {
  sqlite.exec(`
    INSERT INTO answer_log (answer_id, tenant_id, agent_id, question, normalized_question, stream_hash, prompt_version, provider, model, fallback_depth,
      retrieved_chunks, tool_calls, answer, numbers_used, citations, refused, refuse_reason, grounding_status, latency_ms, cache_hit, created_at, violations)
      VALUES ('ans-1', 'T1', 'A-1001', '이번 달 수수료?', '이번 달 수수료', 'old-hash', 'answer/v3', 'groq', 'm', 0, '[]', '[]', NULL, NULL, NULL, 1, 'G1', 'NONE', 12, 0, '2026-11-20T00:00:00Z', NULL);
    INSERT INTO budget_counter (scope, day, used) VALUES ('global', '2026-11-20', 7);
    INSERT INTO eval_run (run_id, started_at, trigger, prompt_versions, stream_hash, model, total, passed) VALUES ('run-1', '2026-11-20T00:00:00Z', 'manual', '{}', 'old-hash', 'm', 1, 1);
    INSERT INTO eval_case_result (run_id, case_id, passed, expected, actual, failure_kind) VALUES ('run-1', 'A-01', 1, '{}', '{}', NULL);
    INSERT INTO llm_trace (trace_id, request_hash, provider, model, request, response, created_at) VALUES ('tr-1', 'h', 'groq', 'm', '{}', '{}', '2026-11-20T00:00:00Z');
  `);
  return dumpKept();
}
const dumpKept = () => Object.fromEntries(KEPT_TABLES.map((t) => [t, db.query(`SELECT * FROM ${t}`)]));
const sums = (r: RebuildReport) => Object.fromEntries(r.checksums.map((c) => [c.table, `${c.rows}:${c.sha256}`]));

describe("재구축 결정론(PHASES Phase 7 완료 기준 — 2회 적재 → 동일 체크섬)", () => {
  it("같은 스트림으로 2회 재구축하면 표별·전체 체크섬이 같다(적재 시각이 달라도)", () => {
    const first = rebuild(db, inputs, { ...quiet, now: () => "2026-11-20T00:00:00.000Z" });
    const second = rebuild(db, inputs, { ...quiet, now: () => "2026-11-21T09:30:00.000Z" });
    expect(second.total).toBe(first.total);
    expect(sums(second)).toEqual(sums(first));
    // 표별 행 수 = 스트림 meta의 리플레이 표 행 수, 그 밖의 파생 표는 생성물 수
    const rows = Object.fromEntries(first.checksums.map((c) => [c.table, c.rows]));
    for (const t of READ_MODEL) expect(rows[t], t).toBe(inputs.views[t]!.length);
    expect(rows).toMatchObject({ stream_meta: 1, demo_agents: 3, explanation: inputs.explanations!.length, sim_stub: 1 });
    expect(rows.rulebook_chunk).toBeGreaterThan(0);
    expect(first.problems).toEqual([]);
    expect(first.slot).toBe("a");
    expect(first.explanation?.recheck.violations).toBe(0);
    // 제외 열은 코드에 명시한 것뿐이고 체크섬 표에 그대로 찍힌다
    expect(first.checksums.filter((c) => c.excluded.length).map((c) => [c.table, c.excluded])).toEqual(Object.entries(CHECKSUM_EXCLUDE));
    // verified_at은 실제로 달랐다(제외하지 않으면 체크섬이 달라진다)
    expect(db.query("SELECT verified_at FROM stream_meta")[0]!.verified_at).toBe("2026-11-21T09:30:00.000Z");
  }, 30_000); // CI 1,547ms

  it("체크섬은 슬롯과 무관하다 — 슬롯 흐름으로 b에 적재한 같은 스트림과 재구축(a) 결과가 같다", () => {
    const rebuilt = rebuild(db, inputs, quiet);
    // 새 DB: 다른 스트림 X를 a에 넣고 → 진짜 스트림을 b로 전환 → a 비우기 → 설명·사규집·스텁(load:d1 경로 그대로)
    const other = new DatabaseSync(":memory:");
    for (const m of MIGRATIONS) other.exec(m);
    const x = sqliteExec(other);
    const opts = { migrationSql: loadMigration(), log: () => {} };
    const xHash = "0".repeat(64);
    loadSlot(x, { ...inputs.info, hash: xHash }, inputs.views, opts);
    expect(loadSlot(x, inputs.info, inputs.views, opts).activeAfter?.slot).toBe("b");
    purgeInactive(x, () => {});
    loadExplanations(x, inputs.info.hash, inputs.explanations!, () => {});
    loadRulebook(x, inputs.rulebookHash!, () => {});
    loadSimStub(x, () => {});
    const viaSlotB = checksums(x, "b");
    expect(viaSlotB.total).toBe(rebuilt.total);
    expect(viaSlotB.tables).toEqual(rebuilt.checksums);
  }, 30_000); // CI 1,384ms

  it("내용이 다르면 체크섬이 달라진다(라인 금액 1원)", () => {
    const r = rebuild(db, inputs, quiet);
    sqlite.exec("UPDATE earnings_line_a SET amount = amount + 1 WHERE rowid = (SELECT MIN(rowid) FROM earnings_line_a)");
    const after = checksums(db, "a");
    expect(after.total).not.toBe(r.total);
    expect(after.tables.filter((t, i) => t.sha256 !== r.checksums[i]!.sha256).map((t) => t.table)).toEqual(["earnings_line"]);
  });
});

describe("비우는 표·남기는 표", () => {
  it("운영 기록 표(answer_log·budget_counter·eval_run·eval_case_result·llm_trace)는 재구축 뒤에도 그대로다", () => {
    const before = seedOperational();
    const r = rebuild(db, inputs, quiet);
    expect(dumpKept()).toEqual(before);
    expect(r.kept.after).toEqual(r.kept.before);
    expect(Object.values(r.kept.before)).toEqual([1, 1, 1, 1, 1]);
  });

  it("비우기는 파생 표 21개 전부(stream_meta가 맨 앞), 테넌트 열이 있는 표는 테넌트 조건으로", () => {
    expect(DERIVED_TABLES).toHaveLength(5 + READ_MODEL.length * 2);
    const st = purgeStatements("T1");
    expect(st[0]).toBe("DELETE FROM stream_meta");
    expect(st).toContain("DELETE FROM rulebook_chunk");
    expect(st).toContain("DELETE FROM earnings_line_b WHERE tenant_id = 'T1'");
    expect(st.filter((s) => !s.includes("WHERE tenant_id = 'T1'"))).toEqual(["DELETE FROM stream_meta", "DELETE FROM rulebook_chunk"]);
    for (const t of KEPT_TABLES) expect(st.join("\n")).not.toContain(t);
  });

  it("두 목록 밖의 표가 D1에 있으면 아무것도 지우기 전에 멈춘다", () => {
    rebuild(db, inputs, quiet);
    const before = checksums(db, "a").total;
    sqlite.exec("CREATE TABLE new_feature (tenant_id TEXT NOT NULL, x INTEGER) STRICT");
    expect(() => rebuild(db, inputs, quiet)).toThrow(/모르는 표 new_feature/);
    expect(checksums(db, "a").total).toBe(before);
  }, 30_000); // CI 1,113ms
});

describe("실패 시 남는 상태", () => {
  /** label이 prefix로 시작하는 apply에서 던지는 실행기(그 전 apply는 이미 반영돼 있다 — D1 --command/--file도 호출 사이는 트랜잭션이 아니다). */
  const failingAt = (prefix: string): D1Exec => ({
    query: db.query,
    apply: (s, label) => {
      if (label.startsWith(prefix)) throw new Error(`주입 실패 ${label}`);
      return db.apply(s, label);
    },
  });

  it("스트림 적재(④)에서 멈추면 파생 표는 빈 채로 남는다 — 활성 스트림 없음, 운영 기록 표 그대로, 다시 돌리면 같은 체크섬", () => {
    const clean = rebuild(db, inputs, quiet);
    const kept = seedOperational();
    expect(() => rebuild(failingAt("load-"), inputs, quiet)).toThrow(/주입 실패/);
    expect(metaRows(db)).toEqual({ active: null, rows: [] });
    expect(slotCounts(db, "a").earnings_line).toBe(0);
    for (const t of DERIVED_TABLES) expect(Number(db.query(`SELECT COUNT(*) AS n FROM ${t}`)[0]!.n), t).toBe(0);
    expect(dumpKept()).toEqual(kept);
    expect(rebuild(db, inputs, quiet).total).toBe(clean.total);
  }, 30_000); // CI 1,859ms

  it("설명 적재(전환 뒤)에서 멈추면 스트림은 활성이고 설명·사규집·스텁은 비어 있다 — 다시 돌리면 같은 체크섬", () => {
    const clean = rebuild(db, inputs, quiet);
    expect(() => rebuild(failingAt("explain-"), inputs, quiet)).toThrow(/주입 실패/);
    expect(metaRows(db).active?.stream_hash).toBe(inputs.info.hash);
    expect(slotCounts(db, "a").earnings_line).toBe(inputs.views.earnings_line!.length);
    expect(db.query("SELECT (SELECT COUNT(*) FROM explanation) AS e, (SELECT COUNT(*) FROM rulebook_chunk) AS r, (SELECT COUNT(*) FROM sim_stub) AS s")[0]).toEqual({ e: 0, r: 0, s: 0 });
    expect(rebuild(db, inputs, quiet).total).toBe(clean.total);
  }, 30_000); // CI 1,320ms

  it("전수 재검증이 실패하면 던진다 — 활성 버전 PASS 설명에 컨텍스트 밖 숫자", () => {
    const at = inputs.explanations!.findIndex((r) => r.groundingStatus === "PASS" && r.promptVersion === promptVersionOf(r.kind as Kind));
    const active = inputs.explanations![at]!;
    const bad = inputs.explanations!.map((r, i): ExplanationInput => (i === at ? { ...r, text: `${r.text} 추가로 987,654,321원입니다.` } : r));
    let report: RebuildReport | undefined;
    try {
      rebuild(db, { ...inputs, explanations: bad }, quiet);
    } catch (e) {
      report = (e as { report?: RebuildReport }).report;
    }
    expect(report?.problems.some((p) => p.startsWith(`설명 위반 ${active.kind} ${active.agentId} ${active.subjectId}`))).toBe(true);
    expect(report?.checksums).toHaveLength(13); // 실패해도 체크섬은 남긴다
  });
});
