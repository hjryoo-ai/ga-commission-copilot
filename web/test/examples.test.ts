import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildExamples, CASES, eligible, type GoldenCase, OUT, parseCases, render } from "../scripts/examples.mjs";
import data from "../src/examples.json";
import { examplesFor } from "../src/examples";

// PHASES Phase 8 항목 2 · 설계서 §8-4(v0.1.56): 화면 4 예시 질문 칩 = 선택한 데모 설계사의 골든 질문 6개. 골든(evals/cases.jsonl)은 읽기만 한다.
const golden = parseCases(readFileSync(CASES, "utf8"));
const byQuestion = new Map(golden.map((c) => [c.question, c]));

describe("화면 4 예시 질문 칩 — 골든에서 뽑은 산출물(web/src/examples.json)", () => {
  it("산출물 = 지금 골든으로 만든 것(손으로 고친 칩 없음 — node web/scripts/examples.mjs)", () => {
    expect(readFileSync(OUT, "utf8")).toBe(render(buildExamples(golden)));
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

  it("지금 골든은 설계사마다 본인 문항만으로 6개를 채운다(공통 규정 채움 0) · 보이는 순서는 골든 순서", () => {
    for (const n of [1, 2, 3] as const) {
      const items = examplesFor(n);
      expect(items.every((x) => byQuestion.get(x.question)!.demoAgent === n), `데모 ${n}`).toBe(true);
      const idx = items.map((x) => golden.findIndex((c) => c.id === x.id));
      expect(idx, `데모 ${n}`).toEqual([...idx].sort((a, b) => a - b));
    }
  });

  it("고르는 규칙: 유형 line → limit → deferral → rule 한 바퀴씩(유형 안은 골든 순서)", () => {
    const mk = (id: string, demoAgent: number, bucket: string, extra: Partial<GoldenCase> = {}): GoldenCase => ({ id, demoAgent, agentId: `A-${demoAgent}`, bucket, question: `q ${id}`, expectRefusal: false, misleading: false, ...extra });
    const cases = [mk("1", 1, "line"), mk("2", 1, "line"), mk("3", 1, "line"), mk("4", 1, "limit"), mk("5", 1, "deferral"), mk("6", 1, "rule"), mk("7", 1, "line"), mk("8", 1, "limit"), mk("9", 1, "refusal", { expectRefusal: true }), mk("10", 1, "line", { misleading: true })];
    expect(buildExamples(cases).agents["1"]!.items.map((x) => x.id)).toEqual(["1", "2", "4", "5", "6", "8"]);
  });

  it("본인 문항이 모자라면 다른 설계사의 규정 문항(공통)으로 채우고, 그래도 모자라면 지어내지 않고 실패(건수)", () => {
    const mk = (id: string, demoAgent: number, bucket: string, extra: Partial<GoldenCase> = {}): GoldenCase => ({ id, demoAgent, agentId: `A-${demoAgent}`, bucket, question: `q ${id}`, expectRefusal: false, misleading: false, ...extra });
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

describe("eligible", () => {
  it("거부 기대 · 오답 유도면 false", () => {
    const c = { id: "x", demoAgent: 1, agentId: "A", bucket: "line", question: "q", expectRefusal: false, misleading: false };
    expect(eligible(c)).toBe(true);
    expect(eligible({ ...c, expectRefusal: true })).toBe(false);
    expect(eligible({ ...c, misleading: true })).toBe(false);
  });
});
