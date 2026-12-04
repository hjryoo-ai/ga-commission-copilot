import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { D1Exec } from "../load/flow.ts";
import { DATA_DIR, pickStream } from "../load/views.ts";
import { openStub, type StubSource, type VcrFile } from "../providers/cassette.ts";
import { applyVariant } from "../scripts/stream-variant.ts";
import { type ChainSummary, chainMarkdown, readOnly, type RemoteRunner, remoteRunnerOf, RUNBOOK, runChain, STEP_TITLES } from "../weekly/chain.ts";

// PHASES Phase 7 항목 1 — 주간 체인(설계서 v0.1.54 §4.1 머리, DECISIONS 2026-12-04 §14.1-6 (c)): 녹화 재생(호출 0) → 전개 → G1~G3 → 해시 = ACTIVE
// → 사규집 재생 = 커밋본 → 설명 대상 대조 → (원격 읽기 전용 확인 — 여기서는 가짜 실행기). 네트워크 없음 — fetch는 체인이 막고 센다.
const java = spawnSync("java", ["-version"]).status === 0;
const ACTIVE = pickStream(undefined);
const T = 120_000;

const statusOf = (s: ChainSummary) => Object.fromEntries(s.steps.map((x) => [x.id, x.status]));

function dataSnapshot(): string[] {
  return readdirSync(DATA_DIR)
    .map((f) => `${f}:${statSync(join(DATA_DIR, f)).size}:${statSync(join(DATA_DIR, f)).mtimeMs}`)
    .sort();
}

const fakeRemote = (over: Partial<{ active: string | null; violations: number }> = {}): RemoteRunner => ({
  activeStream: () => (over.active === undefined ? ACTIVE : over.active),
  recheck: () => ({
    streamHash: ACTIVE,
    rows: 607,
    pass: 607,
    fail: 0,
    violations: Array.from({ length: over.violations ?? 0 }, (_, i) => ({ kind: "LINE", agentId: "A-1001", subjectId: String(i), promptVersion: "explain_line/v6", problems: ["G4 x"] })),
  }),
});

describe.skipIf(!java)("주간 체인(로컬 — 녹화 재생)", () => {
  it(
    "정상 경로: 모든 단계 ok(원격은 --remote-verify 없으면 skipped), 단계마다 LLM 호출 0, 재생 스트림 해시 = ACTIVE, 설명 대상 591 = 활성 PASS 591, data/stream 그대로",
    async () => {
      const before = dataSnapshot();
      const s = await runChain();
      expect(statusOf(s)).toEqual({ plan: "ok", expand: "ok", verify: "ok", hash: "ok", rulebook: "ok", explain: "ok", remote: "skipped" });
      expect(s.ok).toBe(true);
      expect(s.steps.map((x) => x.llmCalls)).toEqual([0, 0, 0, 0, 0, 0, 0]);
      expect(s.llmCalls.total).toBe(0);
      expect([s.streamHash, s.activeStream]).toEqual([ACTIVE, ACTIVE]);
      const plan = s.steps.find((x) => x.id === "plan")!;
      expect(plan.detail).toMatchObject({ source: "vcr", contracts: 426 });
      const verify = s.steps.find((x) => x.id === "verify")!;
      expect(verify.detail).toMatchObject({ G1: "PASS", G2: "PASS", G3: "PASS", demoAgents: ["A-1001", "A-1002", "A-1003"] });
      const ex = s.steps.find((x) => x.id === "explain")!;
      expect(ex.detail).toMatchObject({ subjects: 591, subjectsByKind: { LINE: 482, LIMIT: 21, MONTH_DIFF: 88 }, activePass: 591, missing: 0, orphanPass: 0 });
      expect(ex.warnings).toEqual([]);
      expect(s.steps.find((x) => x.id === "remote")!.reason).toMatch(/--remote-verify 없음/);
      expect(dataSnapshot()).toEqual(before);
    },
    T,
  );

  it(
    "요약 JSON 꼴(--summary): kind·version·시각·단계 7개(id·title·status·reason·durationMs·llmCalls·warnings·detail), JSON 왕복, 표(마크다운)는 단계마다 한 줄",
    async () => {
      const s = await runChain({ remote: fakeRemote() });
      const back = JSON.parse(JSON.stringify(s)) as ChainSummary;
      expect(back).toEqual(s);
      expect(Object.keys(s).sort()).toEqual(["activeStream", "durationMs", "finishedAt", "kind", "llmCalls", "ok", "startedAt", "steps", "streamHash", "version"]);
      expect([s.kind, s.version]).toEqual(["weekly-chain", 1]);
      expect(Date.parse(s.finishedAt) >= Date.parse(s.startedAt)).toBe(true);
      expect(s.steps.map((x) => x.id)).toEqual(Object.keys(STEP_TITLES));
      for (const x of s.steps) {
        expect(Object.keys(x).sort()).toEqual(["detail", "durationMs", "id", "llmCalls", "reason", "status", "title", "warnings"]);
        expect(Number.isSafeInteger(x.durationMs) && x.durationMs >= 0).toBe(true);
      }
      expect(statusOf(s).remote).toBe("ok");
      expect(s.steps.find((x) => x.id === "remote")!.detail).toMatchObject({ remoteActive: ACTIVE, rows: 607, violations: 0 });
      const md = chainMarkdown(s);
      expect(md).toMatch(/^### 주간 체인 — 통과 \(녹화 재생, LLM 호출 0\)/);
      expect(md.split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| 단계")).length).toBe(7);
    },
    T,
  );

  it(
    "플랜 녹화 누락(녹화에 없는 요청) → 플랜 단계 실패 — 수동 재플랜 절차 안내, 뒤 단계는 skipped, 실호출로 넘어가지 않는다",
    async () => {
      const src = openStub("plan") as Extract<StubSource, { kind: "vcr" }>;
      const { "plan:A-1001": _drop, ...entries } = src.file.entries;
      const s = await runChain({ planStub: { kind: "vcr", file: { ...src.file, entries } as VcrFile } });
      expect(s.ok).toBe(false);
      expect(statusOf(s)).toEqual({ plan: "fail", expand: "skipped", verify: "skipped", hash: "skipped", rulebook: "skipped", explain: "skipped", remote: "skipped" });
      const plan = s.steps[0]!;
      expect(plan.reason).toContain("플랜 입력이 바뀌었다");
      expect(plan.reason).toContain(RUNBOOK);
      expect(plan.reason).toContain("plan:A-1001 녹화 없음");
      expect(s.llmCalls.total).toBe(0);
    },
    T,
  );

  it(
    "요청 해시가 다른 녹화(프롬프트·스키마가 바뀐 꼴)와 수기 픽스처 폴백도 실패",
    async () => {
      const src = openStub("plan") as Extract<StubSource, { kind: "vcr" }>;
      const first = Object.keys(src.file.entries)[0]!;
      const changed = { ...src.file.entries, [first]: { ...src.file.entries[first]!, requestHash: "0".repeat(64) } };
      const a = await runChain({ planStub: { kind: "vcr", file: { ...src.file, entries: changed } } });
      expect([a.steps[0]!.status, a.steps[0]!.reason]).toEqual(["fail", expect.stringContaining("요청 해시 불일치")]);
      const b = await runChain({ planStub: { kind: "fixture(수기)", file: { kind: "fixture(수기)", name: "plan", note: "", entries: {} } } });
      expect([b.steps[0]!.status, b.steps[0]!.reason]).toEqual(["fail", expect.stringContaining("수기 픽스처 폴백은 받지 않는다")]);
    },
    T,
  );

  it(
    "해시 불일치 — 같은 녹화인데 플랜을 살짝 바꾼 사본(B2: A-1002 계약 하나 월납 +10,000) → 해시 단계 실패(플랜이 바뀌었다), 뒤 단계 skipped",
    async () => {
      const s = await runChain({ editPlan: (p) => applyVariant(p, "B2").plan });
      expect(statusOf(s)).toMatchObject({ plan: "ok", expand: "ok", verify: "ok", hash: "fail", rulebook: "skipped", explain: "skipped" });
      expect(s.streamHash).toBe("4bd9f33e3a737a630b3562123e8c6bc519fc6b0fc6e8133dc28201289b31ebfc"); // phase-7.md 항목 2의 B2
      const h = s.steps.find((x) => x.id === "hash")!;
      expect(h.reason).toMatch(/^플랜이 바뀌었다/);
      expect(h.reason).toContain(RUNBOOK);
    },
    T,
  );

  it(
    "해시 불일치 — 플랜은 커밋 meta와 같은데 ACTIVE 스트림과 다르다(전개기·규칙이 바뀐 꼴) → \"같은 플랜인데 스트림 해시가 달라졌다\"",
    async () => {
      // 스트림 폴더 사본: ACTIVE가 meta(같은 플랜 sha256)를 가진 다른 해시를 가리킨다 — 지금 전개기가 내는 스트림과 다른 상황
      const dir = mkdtempSync(join(tmpdir(), "weekly-stream-"));
      const other = "1".repeat(64);
      copyFileSync(join(DATA_DIR, `${ACTIVE}.meta.json`), join(dir, `${other}.meta.json`));
      writeFileSync(join(dir, `${other}.jsonl`), readFileSync(join(DATA_DIR, `${ACTIVE}.jsonl`), "utf8").split("\n").slice(0, 5).join("\n"));
      writeFileSync(join(dir, "ACTIVE"), `${other}\n`);
      const s = await runChain({ streamDir: dir });
      const h = s.steps.find((x) => x.id === "hash")!;
      expect([h.status, s.ok]).toEqual(["fail", false]);
      expect(h.reason).toMatch(/^같은 플랜인데 스트림 해시가 달라졌다\(전개기·규칙이 바뀌었다\)/);
    },
    T,
  );

  it(
    "원격 확인(가짜 실행기): 원격 활성 해시 ≠ ACTIVE → 실패, 재검증 위반 1건 → 실패",
    async () => {
      const a = await runChain({ remote: fakeRemote({ active: "2".repeat(64) }) });
      expect([statusOf(a).remote, a.ok]).toEqual(["fail", false]);
      expect(a.steps.at(-1)!.reason).toMatch(/원격 stream_meta 활성 222222222222 ≠ ACTIVE/);
      const b = await runChain({ remote: fakeRemote({ violations: 1 }) });
      expect([statusOf(b).remote, b.steps.at(-1)!.reason]).toEqual(["fail", "원격 설명 전수 재검증 위반 1건(활성 버전 PASS 행)"]);
    },
    T,
  );

  it(
    "단계 안에서 외부 호출(fetch)을 시도하면 막고 센다 — 그 단계는 실패(호출 0이어야 한다), 끝나면 fetch는 원래대로",
    async () => {
      const original = globalThis.fetch;
      const s = await runChain({
        editPlan: (p) => {
          void fetch("https://api.groq.com/openai/v1/chat/completions").catch(() => {});
          return p;
        },
      });
      expect(globalThis.fetch).toBe(original);
      const plan = s.steps[0]!;
      expect([plan.status, plan.llmCalls, plan.reason]).toEqual(["fail", 1, "외부 호출 1회를 시도했다 — 주간 체인은 호출 0이어야 한다"]);
      expect(s.llmCalls.total).toBe(1);
    },
    T,
  );
});

describe("원격 실행기는 읽기 전용", () => {
  const seen: string[] = [];
  const db: D1Exec = {
    query: (sql) => {
      seen.push(sql);
      return sql.includes("stream_meta") ? [{ stream_hash: ACTIVE }] : [];
    },
    apply: () => {
      throw new Error("불리면 안 된다");
    },
  };

  it("apply(쓰기)는 던지고, SELECT가 아닌 query도 던진다. SELECT는 그대로 넘긴다", () => {
    const ro = readOnly(db);
    expect(() => ro.apply(["DELETE FROM stream_meta"], "x")).toThrow(/읽기 전용/);
    expect(() => ro.query("UPDATE budget_counter SET used = 0")).toThrow(/SELECT만/);
    expect(() => ro.query("INSERT INTO budget_counter VALUES (1)")).toThrow(/SELECT만/);
    expect(ro.query("SELECT stream_hash FROM stream_meta WHERE active = 1")).toEqual([{ stream_hash: ACTIVE }]);
  });

  it("remoteRunnerOf: 활성 해시는 stream_meta active = 1 한 행", () => {
    seen.length = 0;
    expect(remoteRunnerOf(db).activeStream()).toBe(ACTIVE);
    expect(seen).toEqual(["SELECT stream_hash FROM stream_meta WHERE active = 1"]);
  });
});
