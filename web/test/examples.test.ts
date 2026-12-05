import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUCKET_ORDER, buildExamples, CASES, eligible, type GoldenCase, OUT, parseCases, parseReference, REFERENCE, render } from "../scripts/examples.mjs";
import data from "../src/examples.json";
import { examplesFor } from "../src/examples";

// PHASES Phase 8 항목 2 · 설계서 §8-4(v0.1.56 → v0.1.57): 화면 4 예시 질문 칩 = 선택한 데모 설계사의 골든 질문 6개(유형마다 하나 + 관문 기준 런 통과 문항 위주).
// 골든(evals/cases.jsonl)은 읽기만 한다. 기준 런 통과 목록은 web/scripts/examples.reference.json.
const golden = parseCases(readFileSync(CASES, "utf8"));
const byQuestion = new Map(golden.map((c) => [c.question, c]));
const reference = parseReference(readFileSync(REFERENCE, "utf8"));
const passed = new Set(reference.passed);
const mk = (id: string, demoAgent: number, bucket: string, extra: Partial<GoldenCase> = {}): GoldenCase => ({ id, demoAgent, agentId: `A-${demoAgent}`, bucket, question: `q ${id}`, expectRefusal: false, misleading: false, ...extra });

describe("화면 4 예시 질문 칩 — 골든에서 뽑은 산출물(web/src/examples.json)", () => {
  it("산출물 = 지금 골든 + 참조 파일로 만든 것(손으로 고친 칩 없음 — node web/scripts/examples.mjs)", () => {
    expect(readFileSync(OUT, "utf8")).toBe(render(buildExamples(golden, reference.passed)));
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

describe("v0.1.57 기준 런 통과 문항 위주 — 참조 파일(web/scripts/examples.reference.json)", () => {
  it("참조 파일: 출처 칸이 있고 · 통과 id ⊂ 골든 · 중복 없음", () => {
    expect(reference.runId).toBe("20261113T225638-baseline-r1");
    expect(reference.promptVersions.answer).toMatch(/^v\d+$/);
    expect(reference.source).not.toBe("");
    expect(reference.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const ids = new Set(golden.map((c) => c.id));
    for (const id of reference.passed) expect(ids.has(id), id).toBe(true);
    expect(passed.size).toBe(reference.passed.length);
  });

  it("1차: 설계사마다 유형별로 기준 런 통과 문항이 있으면 그 유형의 칩 중 하나는 통과 문항(골든 순서 첫 통과 문항이 뽑혔다)", () => {
    const picks: Record<string, { id: string; stage: 1 | 2 | 3 }[]> = {};
    buildExamples(golden, reference.passed, undefined, picks);
    for (const n of [1, 2, 3] as const) {
      const first = picks[String(n)]!.filter((p) => p.stage === 1).map((p) => p.id);
      for (const b of BUCKET_ORDER) {
        const own = golden.filter((c) => c.demoAgent === n && c.bucket === b && eligible(c));
        if (own.length === 0) continue;
        const want = own.find((c) => passed.has(c.id)) ?? own[0]!;
        expect(first, `데모 ${n} 유형 ${b}`).toContain(want.id);
      }
    }
  });

  it("2차 자리는 전부 기준 런 통과 문항 · 지금 골든은 3차까지 가지 않는다", () => {
    const picks: Record<string, { id: string; stage: 1 | 2 | 3 }[]> = {};
    buildExamples(golden, reference.passed, undefined, picks);
    for (const n of [1, 2, 3] as const) {
      const p = picks[String(n)]!;
      for (const x of p.filter((q) => q.stage === 2)) expect(passed.has(x.id), `데모 ${n} ${x.id}`).toBe(true);
      expect(p.filter((q) => q.stage === 3), `데모 ${n}`).toEqual([]);
      expect(p).toHaveLength(6);
    }
  });

  it("지금 칩 18개 중 기준 런 통과 13개(v0.1.56 규칙이면 4개)", () => {
    const count = (d: ReturnType<typeof buildExamples>) => Object.values(d.agents).flatMap((a) => a.items).filter((x) => passed.has(x.id)).length;
    expect(count(buildExamples(golden, reference.passed))).toBe(13);
    expect(count(buildExamples(golden, []))).toBe(4);
  });

  it("참조 목록이 비어도 설계사마다 6개(v0.1.56 규칙과 같은 결과)", () => {
    const empty = buildExamples(golden, []);
    for (const n of ["1", "2", "3"]) expect(empty.agents[n]!.items, `데모 ${n}`).toHaveLength(6);
    expect(empty.agents["1"]!.items.map((x) => x.id)).toEqual(["A-01", "A-02", "A-03", "A-05", "A-08", "G-47"]);
  });

  it("규칙(합성 골든): 1차 유형마다 통과 문항 먼저 · 2차 본인 통과 → 공통 통과 규정 · 3차 유형 한 바퀴 → 공통 규정", () => {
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
    const picks: Record<string, { id: string; stage: 1 | 2 | 3 }[]> = {};
    // 통과: a2(line) · a6(rule) · a3(line) · b2(공통 규정) · a7(오답 유도 — 후보 아님) · b4(거부 — 후보 아님) · b3(데이터 문항 — 다른 설계사 칩에 들어가지 않는다)
    const d = buildExamples([...cases, mk("b5", 2, "limit"), mk("b6", 2, "deferral")], ["a2", "a6", "a3", "b2", "a7", "b4", "b3"], undefined, picks);
    expect(picks["1"]).toEqual([
      { id: "a2", stage: 1 },
      { id: "a4", stage: 1 },
      { id: "a6", stage: 1 },
      { id: "a3", stage: 2 },
      { id: "b2", stage: 2 },
      { id: "a1", stage: 3 },
    ]);
    expect(d.agents["1"]!.items.map((x) => x.id)).toEqual(["a1", "a2", "a3", "a4", "a6", "b2"]);
    expect(picks["2"]!.map((x) => x.id).sort()).toEqual(["a6", "b1", "b2", "b3", "b5", "b6"]); // b3 통과(1차 line) · b2 통과(1차 rule) · a6 공통 통과(2차) · 남은 자리는 3차
    // b5·b6이 없으면 데모 2는 본인 후보 b1·b2·b3 + 공통 규정 a5·a6 = 5건 → 지어내지 않고 실패
    expect(() => buildExamples(cases, ["a2", "a6", "a3", "b2"])).toThrow(/데모 설계사 2: 칩 후보 5건\(본인 3 \+ 공통 규정 2\)/);
  });

  it("골든에 없는 id가 참조에 있으면 던진다(다른 골든에서 온 목록)", () => {
    expect(() => buildExamples([mk("a1", 1, "line")], ["Z-99"], 1)).toThrow(/골든에 없는 id: Z-99/);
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
