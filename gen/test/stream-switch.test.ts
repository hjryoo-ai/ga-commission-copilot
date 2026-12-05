import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeAll, describe, expect, it } from "vitest";
import type { AgentRows, Row } from "../explain/context.ts";
import { canonicalJson, carry, diffPaths, diffSubjects, pendingAfterCarry, type StreamRows, type SubjectDiff, tally } from "../explain/diff.ts";
import { labelOf } from "../explain/generate.ts";
import { recheckExplanations } from "../explain/recheck.ts";
import { agentRowsOf } from "../explain/run.ts";
import { DATA_EXPLAIN, ExplanationStore } from "../explain/store.ts";
import { DATA_EXPLAIN_DIR, readExplanationRecords, streamInfoOf } from "../load/d1.ts";
import { type D1Exec, loadExplanations, loadSlot, metaRows, purgeInactive, rollback, slotCounts } from "../load/flow.ts";
import { loadMigration, READ_MODEL } from "../load/sql.ts";
import { DATA_DIR, pickStream, readMeta, type StreamMeta, viewsOf } from "../load/views.ts";
import { REPO_ROOT } from "../providers/prompt.ts";
import { buildVariantStream, type VariantStream } from "../scripts/stream-variant.ts";

// PHASES Phase 7 항목 2 · 완료 기준 2("새 해시 전환 후 화면 정상 · 구 설명 미노출") — DECISIONS 2026-12-04 §14.1-6 (c): 로컬 두 번째 시험용 스트림.
// 시험용 스트림 B1·B2는 커밋된 플랜(VCR 재생)을 계약 하나만 바꿔 전개기로 그때그때 만든다(임시 폴더 — data/stream에 쓰지 않는다, LLM 호출 없음).
// 시간 제한(2026-12-05 첫 푸시 ci 런 47275433535 — 러너가 로컬보다 약 7~8배 느리다): CI에서 1초를 넘긴 시험에는 러너 실측의 5배 이상(하한 30초)을 명시한다.
// 적재·전환은 rebuild 시험과 같이 node:sqlite + 마이그레이션 전부(D1과 같은 SQLite 엔진). API 쪽(활성 해시 설명만)은 worker/test/stream-switch.test.ts.
const java = spawnSync("java", ["-version"]).status === 0;

const MIGRATIONS = readdirSync(join(REPO_ROOT, "worker/migrations"))
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort()
  .map((f) => readFileSync(join(REPO_ROOT, "worker/migrations", f), "utf8"));

interface Loaded {
  hash: string;
  meta: StreamMeta;
  views: Record<string, Row[]>;
  stream: StreamRows;
}

function loadFiles(hash: string, dir: string): Loaded {
  const meta = readMeta(hash, dir);
  const views = viewsOf(hash, meta, dir);
  return { hash, meta, views, stream: { hash, rows: agentRowsOf(views, meta.demoAgents!.map((d) => d.agentId)) } };
}

const counts = (views: Record<string, Row[]>) => Object.fromEntries(READ_MODEL.map((t) => [t, (views[t] ?? []).length]));
const byChange = (diff: readonly SubjectDiff[], c: SubjectDiff["change"]) => diff.filter((d) => d.change === c);

describe.skipIf(!java)("스트림 교체 — 바뀐 subject 판정 · 이월 · 해시 전환(로컬)", () => {
  const work = mkdtempSync(join(tmpdir(), "stream-switch-"));
  const streamDir = join(work, "stream");
  let A: Loaded;
  let B1: Loaded;
  let B2: Loaded;
  let v1: VariantStream;
  let v2: VariantStream;
  let d1: SubjectDiff[];
  let d2: SubjectDiff[];

  beforeAll(async () => {
    v1 = await buildVariantStream("B1", streamDir);
    v2 = await buildVariantStream("B2", streamDir);
    A = loadFiles(pickStream(undefined), DATA_DIR);
    B1 = loadFiles(v1.hash, streamDir);
    B2 = loadFiles(v2.hash, streamDir);
    d1 = diffSubjects(A.stream, B1.stream);
    d2 = diffSubjects(A.stream, B2.stream);
  }, 600_000);

  describe("시험용 스트림", () => {
    it("B1(비데모 설계사 계약에 해약 추가): 해시 다름 · G1~G3 PASS · 데모 설계사 3명 그대로 · 이벤트 수가 달라 전역 seq가 밀린다", () => {
      expect(v1.hash).not.toBe(A.hash);
      expect(v1.report.ok).toBe(true);
      expect(v1.changed.agentId).not.toMatch(/^A-100[123]$/);
      expect(B1.meta.demoAgents!.map((d) => d.agentId)).toEqual(A.meta.demoAgents!.map((d) => d.agentId));
      expect(v1.events).not.toBe(A.meta.eventCount);
      // seq가 밀린 증거: 선정 근거의 seq(HELD·재산정)가 A와 다르다 — 내용은 같은데 seq만 다른 경우를 판정이 견디는지 본다
      expect(B1.meta.demoAgents![1]!.basis.heldSeq).not.toBe(A.meta.demoAgents![1]!.basis.heldSeq);
      const seqOf = (s: StreamRows) => s.rows[1]!.earnings_line.map((l) => l.source_seq);
      expect(seqOf(B1.stream)).not.toEqual(seqOf(A.stream));
    });

    it("B2(데모 설계사 A-1002의 강제 주입 아닌 계약 월납 변경): G1~G3 PASS · 데모 설계사 3명 그대로 · 이벤트 수 같음", () => {
      expect(v2.report.ok).toBe(true);
      expect(v2.changed).toMatchObject({ agentId: "A-1002", from: { monthlyPremium: 120_000 }, to: { monthlyPremium: 130_000 } });
      expect(B2.meta.demoAgents).toEqual(A.meta.demoAgents);
      expect(v2.events).toBe(A.meta.eventCount);
    });

    it("같은 변형은 같은 해시(결정론)", async () => {
      expect((await buildVariantStream("B1", mkdtempSync(join(tmpdir(), "again-")))).hash).toBe(v1.hash);
    }, 60_000); // 다시 생성해야 결정론을 본다(공유 불가) — CI 6,707ms(기본 5초 초과로 실패)
  });

  describe("바뀐 subject 판정(지금 설명 생성이 쓰는 컨텍스트 빌더 — 정규화 JSON 동일 여부)", () => {
    it("B1: 데모 설계사 3명의 대상 591건이 전부 그대로(seq가 밀려도)", () => {
      expect(tally(d1)).toEqual({
        LINE: { SAME: 482, CHANGED: 0, ADDED: 0, REMOVED: 0 },
        LIMIT: { SAME: 21, CHANGED: 0, ADDED: 0, REMOVED: 0 },
        MONTH_DIFF: { SAME: 88, CHANGED: 0, ADDED: 0, REMOVED: 0 },
      });
    });

    it("B2: A-1002의 일부 대상만 바뀜(라인 26 · 월비교 24), 새로 생김·없어짐 0", () => {
      expect(tally(d2)).toEqual({
        LINE: { SAME: 456, CHANGED: 26, ADDED: 0, REMOVED: 0 },
        LIMIT: { SAME: 21, CHANGED: 0, ADDED: 0, REMOVED: 0 },
        MONTH_DIFF: { SAME: 64, CHANGED: 24, ADDED: 0, REMOVED: 0 },
      });
      const changed = byChange(d2, "CHANGED");
      expect(new Set(changed.map((d) => d.agentId))).toEqual(new Set(["A-1002"]));
      // 바뀐 라인 = 바꾼 계약의 라인(금액·계약 요약) + 월 합계에서 오는 환수 채권 금액이 바뀐 라인
      const policyOf = new Map(B2.stream.rows[1]!.earnings_line.map((l) => [String(l.calc_id), String(l.policy_no)]));
      for (const d of changed.filter((x) => x.kind === "LINE")) {
        if (policyOf.get(d.subjectId) === v2.changed.policyNo) expect(d.paths, labelOf(d)).toEqual(["line.amount", "policySummary.monthlyPremium"]);
        else expect(d.paths!.every((p) => p.startsWith("receivable.")), `${labelOf(d)} ${d.paths}`).toBe(true);
      }
      expect(changed.filter((d) => d.kind === "LINE" && policyOf.get(d.subjectId) === v2.changed.policyNo)).toHaveLength(
        B2.stream.rows[1]!.earnings_line.filter((l) => l.policy_no === v2.changed.policyNo).length,
      );
    });

    it("정규화: 키 순서는 무시하고 값·배열 순서·한쪽에만 있는 키는 차이로 센다", () => {
      expect(canonicalJson({ b: 1, a: { d: [1, 2], c: "x" } })).toBe(canonicalJson({ a: { c: "x", d: [1, 2] }, b: 1 }));
      expect(canonicalJson({ a: [1, 2] })).not.toBe(canonicalJson({ a: [2, 1] }));
      expect(diffPaths({ line: { amount: 1 }, history: [{ x: 1 }] }, { line: { amount: 2 }, history: [{ x: 1 }, { x: 2 }], extra: 0 })).toEqual(["extra", "history.length", "history[]", "line.amount"]);
    });

    it("컨텍스트 값 하나(라인 금액 1원)만 달라도 바뀜, 라인이 사라지면 없어짐·생기면 새로 생김", () => {
      const rows = A.stream.rows.map((r): AgentRows => ({ ...r, earnings_line: r.earnings_line.map((l) => ({ ...l })) }));
      const first = rows[0]!.earnings_line.find((l) => l.calc_id === "1")!;
      first.amount = Number(first.amount) + 1;
      const moved = rows[2]!.earnings_line.pop()!;
      rows[2]!.earnings_line.push({ ...moved, calc_id: "c-new-1" });
      const d = diffSubjects(A.stream, { hash: "x", rows });
      const label = (c: SubjectDiff["change"]) => byChange(d, c).map((x) => `${x.kind}:${x.subjectId}`);
      expect(label("CHANGED")).toContain("LINE:1");
      expect(byChange(d, "CHANGED").find((x) => x.subjectId === "1")!.paths).toContain("line.amount");
      expect(label("REMOVED")).toEqual([`LINE:${moved.calc_id}`]);
      expect(label("ADDED")).toEqual(["LINE:c-new-1"]);
    });
  });

  describe("이월(--carry): 그대로인 대상의 설명을 새 컨텍스트로 G4~G6 재검증 뒤 새 해시로", () => {
    let carryDir: string;
    beforeAll(() => {
      carryDir = join(work, "explain");
    });

    it("B1: 591건 전부 옮김(재검증 탈락 0, 이력 버전 16건은 옮기지 않음) → 생성 대상 0 · 실호출 0", () => {
      const store = new ExplanationStore(carryDir, B1.hash);
      const r = carry(d1, B1.stream, new ExplanationStore(DATA_EXPLAIN, A.hash), store);
      expect(r).toMatchObject({ same: 591, carried: 591, alreadyPresent: 0, noRecord: 0, failRecords: 0, historyRecords: 16, rejected: [] });
      expect(store.all().every((x) => x.streamHash === B1.hash)).toBe(true);
      const p = pendingAfterCarry(d1, B1.stream, store);
      expect([p.pending.length, p.needsLive]).toEqual([0, 0]);
      // 다시 돌려도 같다(멱등)
      expect(carry(d1, B1.stream, new ExplanationStore(DATA_EXPLAIN, A.hash), new ExplanationStore(carryDir, B1.hash))).toMatchObject({ carried: 0, alreadyPresent: 591 });
    }, 30_000); // CI 1,932ms

    it("B2: 그대로 541건만 옮김 → 생성 대상 50 = 바뀐 대상 전부(라인 26 · 월비교 24), 카세트로 재생할 수 있는 것 0 → 실호출 50", () => {
      const store = new ExplanationStore(carryDir, B2.hash);
      const r = carry(d2, B2.stream, new ExplanationStore(DATA_EXPLAIN, A.hash), store);
      expect(r).toMatchObject({ same: 541, carried: 541, rejected: [], historyRecords: 12 });
      const p = pendingAfterCarry(d2, B2.stream, store);
      expect(p.byChange).toEqual({ SAME: 0, CHANGED: 50, ADDED: 0, REMOVED: 0 });
      expect(p.byKind).toEqual({ LINE: 26, LIMIT: 0, MONTH_DIFF: 24 });
      expect(p.pending.map((x) => x.label).sort()).toEqual(byChange(d2, "CHANGED").map(labelOf).sort());
      expect(p.needsLive).toBe(50);
    }, 30_000); // CI 1,033ms

    it("재검증에 걸리는 레코드는 옮기지 않는다(본문에 컨텍스트 밖 숫자 — 검증기 우회 없음)", () => {
      const oldDir = mkdtempSync(join(tmpdir(), "old-explain-"));
      const old = new ExplanationStore(oldDir, A.hash);
      const src = new ExplanationStore(DATA_EXPLAIN, A.hash).all().filter((x) => x.kind === "LIMIT" && x.promptVersion.endsWith("/v6") && x.groundingStatus === "PASS");
      old.put({ ...src[0]!, text: `${src[0]!.text} 추가로 987,654,321원입니다.` });
      old.put(src[1]!);
      const store = new ExplanationStore(mkdtempSync(join(tmpdir(), "new-explain-")), B1.hash);
      const r = carry(d1, B1.stream, old, store);
      expect(r.carried).toBe(1);
      expect(r.rejected).toHaveLength(1);
      expect(r.rejected[0]).toMatchObject({ label: labelOf(src[0]!), g4: ["987,654,321"] });
      expect(store.has(src[0]!)).toBe(false);
      expect(store.has(src[1]!)).toBe(true);
    });
  });

  describe("해시 전환(node:sqlite — 비활성 슬롯 적재 → 이월 설명 적재 → UPDATE 한 문장 전환 → 되돌리기)", () => {
    /** 문장마다 실행 뒤 active=1 행 수를 기록하는 실행기. */
    function monitored() {
      const sqlite = new DatabaseSync(":memory:");
      for (const m of MIGRATIONS) sqlite.exec(m);
      const active: number[] = [];
      const applied: { label: string; sql: string }[] = [];
      const db: D1Exec = {
        query: (sql) => sqlite.prepare(sql).all() as Record<string, unknown>[],
        apply: (statements, label) =>
          statements.map((s) => {
            const changes = Number(sqlite.prepare(s).run().changes);
            applied.push({ label, sql: s });
            active.push(Number((sqlite.prepare("SELECT COUNT(*) AS n FROM stream_meta WHERE active = 1").get() as { n: number }).n));
            return { changes };
          }),
      };
      return { db, active, applied };
    }
    const opts = { migrationSql: loadMigration(), log: () => {} };
    const explanationsByHash = (db: D1Exec) => Object.fromEntries(db.query("SELECT stream_hash, COUNT(*) AS n FROM explanation GROUP BY stream_hash").map((r) => [r.stream_hash, Number(r.n)]));

    it("A → B1 → (되돌리기) A: 활성 1행 = 전환 대상, 활성 슬롯 = 그 스트림의 뷰, 설명 표에는 두 해시가 함께, 어느 시점에도 활성 행은 정확히 1개", () => {
      const { db, active, applied } = monitored();
      const aRecords = readExplanationRecords(join(DATA_EXPLAIN_DIR, A.hash));
      const b1Records = readExplanationRecords(join(work, "explain", B1.hash));
      expect(b1Records).toHaveLength(591);

      // A 적재 + A 설명(운영과 같은 상태)
      loadSlot(db, streamInfoOf(A.hash, A.meta), A.views, opts);
      loadExplanations(db, A.hash, aRecords, () => {});
      const firstActive = active.findIndex((n) => n === 1);

      // B1을 비활성 슬롯 b에 적재 — 재검사 통과, 전환하지 않음
      const staged = loadSlot(db, streamInfoOf(B1.hash, B1.meta), B1.views, { ...opts, switch: false });
      expect(staged).toMatchObject({ slot: "b", previousActive: A.hash, resumed: false });
      expect(staged.check!.problems).toEqual([]);
      expect(staged.activeAfter).toBeUndefined();
      expect(metaRows(db).active).toMatchObject({ stream_hash: A.hash, slot: "a" });
      // B1 설명은 이월분만(591) — 전환 전에 넣는다
      loadExplanations(db, B1.hash, b1Records, () => {});
      expect(explanationsByHash(db)).toEqual({ [A.hash]: aRecords.length, [B1.hash]: 591 });
      expect(recheckExplanations(db, B1.hash)).toMatchObject({ slot: "b", active: false, rows: 591, violations: [] });

      // 전환: 같은 적재 명령을 다시 → 재개 경로(④ 건너뜀) → UPDATE 한 문장
      const before = applied.length;
      const sw = loadSlot(db, streamInfoOf(B1.hash, B1.meta), B1.views, opts);
      expect(sw).toMatchObject({ resumed: true, activeAfter: { n: 1, hash: B1.hash, slot: "b" } });
      const switchStatements = applied.slice(before).filter((x) => x.label === "switch");
      expect(switchStatements.map((x) => x.sql)).toEqual([`UPDATE stream_meta SET active = CASE WHEN stream_hash = '${B1.hash}' THEN 1 ELSE 0 END`]);
      expect(applied.slice(before).filter((x) => /stream_meta\s+SET\s+active/i.test(x.sql)).map((x) => x.label)).toEqual(["switch"]);

      // 확인: 활성 1행 = B1, 활성 슬롯 표 = B1의 뷰(A와 다른 행 수), 설명은 두 해시 함께, 활성(B1) 설명 전수 재검증 위반 0
      expect(metaRows(db).active).toMatchObject({ stream_hash: B1.hash, slot: "b" });
      expect(slotCounts(db, "b")).toEqual(counts(B1.views));
      expect(slotCounts(db, "b")).not.toEqual(counts(A.views));
      expect(slotCounts(db, "a")).toEqual(counts(A.views));
      expect(explanationsByHash(db)).toEqual({ [A.hash]: aRecords.length, [B1.hash]: 591 });
      expect(recheckExplanations(db)).toMatchObject({ streamHash: B1.hash, slot: "b", active: true, rows: 591, violations: [] });
      expect(db.query("SELECT agent_id FROM demo_agents WHERE stream_hash = (SELECT stream_hash FROM stream_meta WHERE active = 1) ORDER BY demo_no").map((r) => r.agent_id)).toEqual(["A-1001", "A-1002", "A-1003"]);

      // 되돌리기(--rollback A): 재적재 없이 A로
      const rb = rollback(db, A.hash, counts(A.views), () => {});
      expect(rb.activeAfter).toMatchObject({ n: 1, hash: A.hash, slot: "a" });
      expect(metaRows(db).active).toMatchObject({ stream_hash: A.hash, slot: "a" });
      expect(slotCounts(db, "a")).toEqual(counts(A.views));
      expect(explanationsByHash(db)).toEqual({ [A.hash]: aRecords.length, [B1.hash]: 591 });
      expect(recheckExplanations(db)).toMatchObject({ streamHash: A.hash, slot: "a", active: true, rows: aRecords.length, violations: [] });

      // 첫 활성화 뒤 모든 문장 직후 활성 행 수 = 1(0도 2도 없다)
      expect(firstActive).toBeGreaterThanOrEqual(0);
      expect(active.slice(firstActive).every((n) => n === 1)).toBe(true);
    });

    it("A → B2(이월분만): 바뀐 대상 50건은 새 해시 설명이 없고(구 해시 행은 남아 있다), 이월분은 B2 슬롯 표로 재검증 위반 0", () => {
      const { db, active } = monitored();
      loadSlot(db, streamInfoOf(A.hash, A.meta), A.views, opts);
      loadExplanations(db, A.hash, readExplanationRecords(join(DATA_EXPLAIN_DIR, A.hash)), () => {});
      // 다른 스트림을 b에 거쳐 간 뒤 비우고(B1) 다시 b에 B2 — 비우기 흐름(--purge-inactive)이 이월 설명도 지운다
      loadSlot(db, streamInfoOf(B1.hash, B1.meta), B1.views, opts);
      loadExplanations(db, B1.hash, readExplanationRecords(join(work, "explain", B1.hash)), () => {});
      rollback(db, A.hash, counts(A.views), () => {});
      purgeInactive(db, () => {});
      expect(explanationsByHash(db)).toEqual({ [A.hash]: 607 });

      loadSlot(db, streamInfoOf(B2.hash, B2.meta), B2.views, { ...opts, switch: false });
      loadExplanations(db, B2.hash, readExplanationRecords(join(work, "explain", B2.hash)), () => {});
      loadSlot(db, streamInfoOf(B2.hash, B2.meta), B2.views, opts);
      expect(metaRows(db).active).toMatchObject({ stream_hash: B2.hash, slot: "b" });
      expect(recheckExplanations(db)).toMatchObject({ streamHash: B2.hash, rows: 541, violations: [] });
      const rowsFor = (hash: string, d: SubjectDiff) =>
        Number(
          db.query(`SELECT COUNT(*) AS n FROM explanation WHERE tenant_id = 'T1' AND agent_id = '${d.agentId}' AND kind = '${d.kind}' AND subject_id = '${d.subjectId}' AND stream_hash = '${hash}'`)[0]!.n,
        );
      for (const d of byChange(d2, "CHANGED")) {
        expect(rowsFor(B2.hash, d), labelOf(d)).toBe(0);
        expect(rowsFor(A.hash, d), labelOf(d)).toBeGreaterThan(0);
      }
      expect(active.slice(active.findIndex((n) => n === 1)).every((n) => n === 1)).toBe(true);
    });
  });
});
