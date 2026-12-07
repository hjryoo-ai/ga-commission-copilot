import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUCKET_ORDER, buildExamples, CASES, eligible, type GoldenCase, OUT, parseCases, parseReference, passStats, REFERENCE, render, type Stage } from "../scripts/examples.mjs";
import data from "../src/examples.json";
import { examplesFor } from "../src/examples";

// PHASES Phase 8 항목 2 · 설계서 §8-4(v0.1.56 → v0.1.57 → v0.1.59): 화면 4 예시 질문 칩 = 선택한 데모 설계사의 골든 질문 6개
// (유형마다 하나 + 활성 answer 버전의 60문항 런 전부에서 통과한 문항 위주). 골든(evals/cases.jsonl)은 읽기만 한다. 참조 런 통과 목록은 web/scripts/examples.reference.json.
const golden = parseCases(readFileSync(CASES, "utf8"));
const byQuestion = new Map(golden.map((c) => [c.question, c]));
const reference = parseReference(readFileSync(REFERENCE, "utf8"));
const runs = reference.runs.map((r) => r.passed);
const stats = passStats(runs);
const stable = stats.stable;
const passCount = (id: string) => stats.count.get(id) ?? 0;
const runPassed = (runId: string) => new Set(reference.runs.find((r) => r.runId === runId)!.passed);
const R1 = "20261113T225638-baseline-r1";
const WEEKLY = "20261206T102251-weekly";
const mk = (id: string, demoAgent: number, bucket: string, extra: Partial<GoldenCase> = {}): GoldenCase => ({ id, demoAgent, agentId: `A-${demoAgent}`, bucket, question: `q ${id}`, expectRefusal: false, misleading: false, ...extra });
const ids = (d: ReturnType<typeof buildExamples>, n: string) => d.agents[n]!.items.map((x) => x.id);
const allChips = (d: ReturnType<typeof buildExamples>) => Object.values(d.agents).flatMap((a) => a.items);

describe("화면 4 예시 질문 칩 — 골든에서 뽑은 산출물(web/src/examples.json)", () => {
  it("산출물 = 지금 골든 + 참조 파일로 만든 것(손으로 고친 칩 없음 — node web/scripts/examples.mjs)", () => {
    expect(readFileSync(OUT, "utf8")).toBe(render(buildExamples(golden, runs)));
  });

  it("데모 설계사 1·2·3 모두, 설계사마다 정확히 6개 · 서로 겹치지 않는 문항", () => {
    expect(Object.keys(data.agents).sort()).toEqual(["1", "2", "3"]);
    for (const n of [1, 2, 3] as const) {
      const items = examplesFor(n);
      expect(items, `데모 ${n}`).toHaveLength(6);
      expect(new Set(items.map((x) => x.id)).size, `데모 ${n}`).toBe(6);
    }
  });

  it("칩 문장 ⊂ 골든 질문(원문 그대로) · id가 그 골든 케이스 · 그 케이스의 설계사 = 칩을 보여 주는 설계사(규정 문항만 공통)", () => {
    for (const n of [1, 2, 3] as const) {
      const agent = data.agents[String(n) as "1" | "2" | "3"];
      const own = golden.find((c) => c.demoAgent === n)!;
      expect(agent.agentId, `데모 ${n}`).toBe(own.agentId);
      for (const x of examplesFor(n)) {
        const c = byQuestion.get(x.question);
        expect(c, `${n}: ${x.question}`).toBeDefined();
        expect(c!.id).toBe(x.id);
        if (c!.demoAgent !== n) expect(c!.bucket, `${x.id}는 데모 ${c!.demoAgent}의 문항 — 공통(규정)만 다른 설계사 칩에 둔다`).toBe("rule");
        else expect(c!.agentId).toBe(agent.agentId);
      }
    }
  });

  it("거부가 기대되는 문항·오답 유도 문항은 칩에 없다", () => {
    for (const n of [1, 2, 3] as const) {
      for (const x of examplesFor(n)) {
        const c = byQuestion.get(x.question)!;
        expect(c.expectRefusal, x.id).toBe(false);
        expect(c.misleading, x.id).toBe(false);
      }
    }
  });

  it("보이는 순서는 골든 순서 · 다른 설계사 문항은 규정(공통)만", () => {
    for (const n of [1, 2, 3] as const) {
      const items = examplesFor(n);
      for (const x of items) {
        const c = byQuestion.get(x.question)!;
        if (c.demoAgent !== n) expect(c.bucket, x.id).toBe("rule");
      }
      const idx = items.map((x) => golden.findIndex((c) => c.id === x.id));
      expect(idx, `데모 ${n}`).toEqual([...idx].sort((a, b) => a - b));
    }
  });

  it("통과 목록이 비면(새 프롬프트 버전 직후) v0.1.56 규칙: 유형 line → limit → deferral → rule 한 바퀴씩(유형 안은 골든 순서)", () => {
    const cases = [mk("1", 1, "line"), mk("2", 1, "line"), mk("3", 1, "line"), mk("4", 1, "limit"), mk("5", 1, "deferral"), mk("6", 1, "rule"), mk("7", 1, "line"), mk("8", 1, "limit"), mk("9", 1, "refusal", { expectRefusal: true }), mk("10", 1, "line", { misleading: true })];
    expect(buildExamples(cases).agents["1"]!.items.map((x) => x.id)).toEqual(["1", "2", "4", "5", "6", "8"]);
  });

  it("통과 목록이 비고 본인 문항이 모자라면 다른 설계사의 규정 문항(공통)으로 채우고, 그래도 모자라면 지어내지 않고 실패(건수)", () => {
    const one = [mk("a1", 1, "line"), mk("a2", 1, "limit"), mk("a3", 1, "rule"), mk("a4", 1, "line"), mk("a5", 1, "limit"), mk("a6", 1, "line"), mk("a7", 1, "limit")];
    const two = [mk("b1", 2, "line"), mk("b2", 2, "line"), mk("b3", 2, "line"), mk("b4", 2, "limit"), mk("b5", 2, "line", { misleading: true })];
    // 데모 2: 본인 b1~b4 4건 + 데모 1의 규정 a3 1건 = 5건 → 지어내지 않고 실패
    expect(() => buildExamples([...one, ...two])).toThrow(/데모 설계사 2: 칩 후보 5건\(본인 4 \+ 공통 규정 1\)/);
    // 데모 1의 규정 문항이 하나 더 있으면 채운다 — 데모 1의 데이터 문항(a1·a2 …)은 데모 2 칩에 들어가지 않는다
    const filled = buildExamples([...one, mk("a8", 1, "rule"), ...two]);
    expect(filled.agents["2"]!.items.map((x) => x.id)).toEqual(["a3", "a8", "b1", "b2", "b3", "b4"]);
    expect(filled.agents["1"]!.items.map((x) => x.id)).toEqual(["a1", "a2", "a3", "a4", "a5", "a8"]);
  });
});

describe("v0.1.59 참조 런 전부에서 통과한 문항(안정 통과) 위주 — 참조 파일(web/scripts/examples.reference.json)", () => {
  it("참조 파일: 활성 answer 버전 · 런마다 출처 칸 · 통과 id ⊂ 골든 · 중복 없음 · 지금 r1과 주간 런 2개", () => {
    expect(reference.promptVersions.answer).toMatch(/^v\d+$/);
    expect(reference.runs.map((r) => r.runId)).toEqual([R1, WEEKLY]);
    const golds = new Set(golden.map((c) => c.id));
    for (const r of reference.runs) {
      expect(r.promptVersions.answer, r.runId).toBe(reference.promptVersions.answer);
      expect(r.source, r.runId).not.toBe("");
      expect(r.fetchedAt, r.runId).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const id of r.passed) expect(golds.has(id), `${r.runId} ${id}`).toBe(true);
      expect(new Set(r.passed).size, r.runId).toBe(r.passed.length);
    }
    expect(runPassed(R1).size).toBe(26);
    expect(runPassed(WEEKLY).size).toBe(21);
    expect(stats.runs).toBe(2);
    expect(stable.size).toBe(18); // 두 런 모두 통과(거부 문항 포함)
  });

  it("참조 파일 모양 검사: 다른 answer 버전의 런 · 같은 런 두 번 · 칸 빠짐은 던지고, 런이 없으면([]) 받는다", () => {
    const run = (runId: string, answer = "v3") => ({ runId, promptVersions: { answer }, source: "s", fetchedAt: "2026-12-06", passed: ["A-04"] });
    const doc = (rs: unknown[]) => JSON.stringify({ promptVersions: { answer: "v3" }, runs: rs });
    expect(parseReference(doc([])).runs).toEqual([]);
    expect(parseReference(doc([run("a"), run("b")])).runs).toHaveLength(2);
    expect(() => parseReference(doc([run("a"), run("b", "v4")]))).toThrow(/b는 answer=v4 — 활성 answer=v3의 런만/);
    expect(() => parseReference(doc([run("a"), run("a")]))).toThrow(/런 a가 두 번/);
    expect(() => parseReference(doc([{ ...run("a"), source: undefined }]))).toThrow(/runId · promptVersions.answer · source · fetchedAt/);
    expect(() => parseReference(doc([{ ...run("a"), passed: "A-04" }]))).toThrow(/passed는 문항 id 배열/);
    expect(() => parseReference(JSON.stringify({ runs: [] }))).toThrow(/promptVersions.answer/);
    expect(() => parseReference(JSON.stringify({ promptVersions: { answer: "v3" }, passed: [] }))).toThrow(/runs는 런 배열/);
  });

  it("passStats: 문항마다 통과한 런 수 · 안정 통과 = 참조 런 전부에서 통과, 참조 런이 없으면 안정 통과도 없다", () => {
    const s = passStats([
      ["a", "b"],
      ["b", "c"],
      ["b", "a"],
    ]);
    expect(s.runs).toBe(3);
    expect(Object.fromEntries(s.count)).toEqual({ a: 2, b: 3, c: 1 });
    expect([...s.stable]).toEqual(["b"]);
    expect(passStats([]).stable.size).toBe(0);
    expect([...passStats([["x"]]).stable]).toEqual(["x"]);
  });

  it("지금 칩(골든 순서) — 데모 1 · 2 · 3", () => {
    const d = buildExamples(golden, runs);
    expect(ids(d, "1")).toEqual(["A-01", "A-04", "A-08", "G-42", "G-44", "G-46"]);
    expect(ids(d, "2")).toEqual(["A-08", "G-13", "G-27", "G-32", "G-42", "G-48"]);
    expect(ids(d, "3")).toEqual(["A-08", "G-15", "G-24", "G-36", "G-44", "G-46"]);
  });

  it("1차: 설계사마다 유형별로 안정 통과 → 통과 런 수가 많은 순 → 골든 순서의 첫 문항이 뽑혔다", () => {
    const picks: Record<string, { id: string; stage: Stage }[]> = {};
    buildExamples(golden, runs, undefined, picks);
    for (const n of [1, 2, 3] as const) {
      const first = picks[String(n)]!.filter((p) => p.stage === 1).map((p) => p.id);
      for (const b of BUCKET_ORDER) {
        const own = golden.filter((c) => c.demoAgent === n && c.bucket === b && eligible(c));
        if (own.length === 0) continue;
        const want = own.find((c) => stable.has(c.id)) ?? [...own].sort((x, y) => passCount(y.id) - passCount(x.id))[0]!;
        expect(first, `데모 ${n} 유형 ${b}`).toContain(want.id);
      }
    }
    // 데모 2 line: 안정 통과 없음 — 통과 런 1개인 G-13(주간) · G-17(r1) · G-23(r1) 중 골든 첫째
    expect(picks["2"]!.find((p) => p.stage === 1 && ["G-13", "G-17", "G-23"].includes(p.id))?.id).toBe("G-13");
  });

  it("2차 자리는 전부 안정 통과 문항 · 지금 골든은 3 · 4차까지 가지 않는다", () => {
    const picks: Record<string, { id: string; stage: Stage }[]> = {};
    buildExamples(golden, runs, undefined, picks);
    for (const n of [1, 2, 3] as const) {
      const p = picks[String(n)]!;
      for (const x of p.filter((q) => q.stage === 2)) expect(stable.has(x.id), `데모 ${n} ${x.id}`).toBe(true);
      expect(
        p.filter((q) => q.stage >= 3),
        `데모 ${n}`,
      ).toEqual([]);
      expect(p).toHaveLength(6);
    }
  });

  it("지금 칩 18개 중 안정 통과 11개 · r1 단독 참조(v0.1.57)면 r1 통과 13개였고 그 18개는 주간 런에서 5개만 통과 · v0.1.56 규칙이면 r1 통과 4개", () => {
    const now = buildExamples(golden, runs);
    expect(allChips(now).filter((x) => stable.has(x.id))).toHaveLength(11);
    const r1 = runPassed(R1);
    const weekly = runPassed(WEEKLY);
    const v057 = buildExamples(golden, [[...r1]]);
    expect(allChips(v057).filter((x) => r1.has(x.id))).toHaveLength(13);
    expect(allChips(v057).filter((x) => weekly.has(x.id))).toHaveLength(5);
    expect(allChips(buildExamples(golden, [])).filter((x) => r1.has(x.id))).toHaveLength(4);
  });

  it("참조 런이 없어도 설계사마다 6개(v0.1.56 규칙과 같은 결과)", () => {
    const empty = buildExamples(golden, []);
    for (const n of ["1", "2", "3"]) expect(empty.agents[n]!.items, `데모 ${n}`).toHaveLength(6);
    expect(ids(empty, "1")).toEqual(["A-01", "A-02", "A-03", "A-05", "A-08", "G-47"]);
    expect(buildExamples(golden)).toEqual(empty);
  });

  it("참조 런이 하나면 v0.1.57 규칙(합성 골든): 1차 유형마다 통과 문항 먼저 · 2차 본인 통과 → 공통 통과 규정 · 그다음 유형 한 바퀴 → 공통 규정", () => {
    const cases = [
      mk("a1", 1, "line"),
      mk("a2", 1, "line"),
      mk("a3", 1, "line"),
      mk("a4", 1, "limit"),
      mk("a5", 1, "rule"),
      mk("a6", 1, "rule"),
      mk("a7", 1, "line", { misleading: true }),
      mk("b1", 2, "rule"),
      mk("b2", 2, "rule"),
      mk("b3", 2, "line"),
      mk("b4", 2, "line", { expectRefusal: true }),
    ];
    const picks: Record<string, { id: string; stage: Stage }[]> = {};
    // 통과: a2(line) · a6(rule) · a3(line) · b2(공통 규정) · a7(오답 유도 — 후보 아님) · b4(거부 — 후보 아님) · b3(데이터 문항 — 다른 설계사 칩에 들어가지 않는다)
    const d = buildExamples([...cases, mk("b5", 2, "limit"), mk("b6", 2, "deferral")], [["a2", "a6", "a3", "b2", "a7", "b4", "b3"]], undefined, picks);
    expect(picks["1"]).toEqual([
      { id: "a2", stage: 1 },
      { id: "a4", stage: 1 },
      { id: "a6", stage: 1 },
      { id: "a3", stage: 2 },
      { id: "b2", stage: 2 },
      { id: "a1", stage: 4 }, // 런 하나면 통과 = 안정 통과라 3차(통과 런 수 순)에 들 문항이 없다 — v0.1.57의 3차가 지금 4차
    ]);
    expect(d.agents["1"]!.items.map((x) => x.id)).toEqual(["a1", "a2", "a3", "a4", "a6", "b2"]);
    expect(picks["2"]!.map((x) => x.id).sort()).toEqual(["a6", "b1", "b2", "b3", "b5", "b6"]); // b3 통과(1차 line) · b2 통과(1차 rule) · a6 공통 통과(2차) · 남은 자리는 4차
    // b5·b6이 없으면 데모 2는 본인 후보 b1·b2·b3 + 공통 규정 a5·a6 = 5건 → 지어내지 않고 실패
    expect(() => buildExamples(cases, [["a2", "a6", "a3", "b2"]])).toThrow(/데모 설계사 2: 칩 후보 5건\(본인 3 \+ 공통 규정 2\)/);
  });

  it("참조 런 여러 개(합성 골든): 1차 안정 통과 → 통과 런 수 → 골든 순서 · 2차 안정 통과만 · 3차 통과 런 수 순(본인 → 공통) · 4차 v0.1.56", () => {
    const cases = [
      mk("l1", 1, "line"),
      mk("l2", 1, "line"),
      mk("l3", 1, "line"),
      mk("m1", 1, "limit"),
      mk("r1", 1, "rule"),
      mk("r2", 1, "rule"),
      mk("c1", 2, "rule"),
      mk("c2", 2, "rule"),
      mk("c3", 2, "rule"),
      mk("d1", 2, "line"),
    ];
    // 통과 런 수: l3 3(안정) · c2 3(안정) · l2 2 · m1 1 · c1 1 · r2 1, 나머지 0
    const three = [
      ["l2", "l3", "m1", "c1", "c2"],
      ["l3", "c2", "r2"],
      ["l3", "c2", "l2"],
    ];
    const picks: Record<string, { id: string; stage: Stage }[]> = {};
    const d = buildExamples(cases, three, undefined, picks);
    expect(picks["1"]).toEqual([
      { id: "l3", stage: 1 }, // line: 안정 통과 l3가 골든 앞의 l1(0) · l2(2)보다 먼저
      { id: "m1", stage: 1 },
      { id: "r2", stage: 1 }, // rule: 통과 런 1개인 r2가 골든 앞의 r1(0)보다 먼저
      { id: "c2", stage: 2 }, // 2차: 안정 통과만 — 본인 l3는 이미, 공통 규정 c2
      { id: "l2", stage: 3 }, // 3차: 통과 런 수 순 — 본인 l2(2)
      { id: "c1", stage: 3 }, //        다음 공통 규정 c1(1)
    ]);
    expect(ids(d, "1")).toEqual(["l2", "l3", "m1", "r2", "c1", "c2"]);
    expect(picks["2"]).toEqual([
      { id: "d1", stage: 1 },
      { id: "c2", stage: 1 },
      { id: "c1", stage: 3 }, // 다른 설계사의 안정 통과 규정이 없어 2차는 비고, 3차 본인 c1 → 공통 r2
      { id: "r2", stage: 3 },
      { id: "c3", stage: 4 },
      { id: "r1", stage: 4 },
    ]);
    // 같은 목록이 런 하나에만 있으면(통과 = 안정 통과) 1차 line은 골든 첫 통과 문항 l2
    expect(ids(buildExamples(cases, [three[0]!]), "1")).toContain("l2");
  });

  it("골든에 없는 id가 참조에 있으면 던진다(다른 골든에서 온 목록)", () => {
    expect(() => buildExamples([mk("a1", 1, "line")], [["a1"], ["Z-99"]], 1)).toThrow(/골든에 없는 id: Z-99/);
  });
});

describe("eligible", () => {
  it("거부 기대 · 오답 유도면 false", () => {
    const c = { id: "x", demoAgent: 1, agentId: "A", bucket: "line", question: "q", expectRefusal: false, misleading: false };
    expect(eligible(c)).toBe(true);
    expect(eligible({ ...c, expectRefusal: true })).toBe(false);
    expect(eligible({ ...c, misleading: true })).toBe(false);
  });
});
