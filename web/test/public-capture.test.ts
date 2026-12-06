import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHIPS_FILE, parseArgs, pickAskChip, REFERENCE_FILE, renderMarkdown, won } from "../scripts/public-capture.mjs";

// Phase 8 마무리: 공개 URL 캡처 스크립트의 순수 부분(인자 · --ask 칩 고르기 · 결과 표). 브라우저 실행은 로컬 서버로 따로 확인했다(docs/evidence/phase-8.md).
describe("public-capture", () => {
  it("인자: --base · --out 필수, 끝 슬래시 제거, --ask는 명시했을 때만, --pace-ms 기본 2500", () => {
    const o = parseArgs(["--base", "https://example.workers.dev/", "--out", "tmp/x"]);
    expect(o.base).toBe("https://example.workers.dev");
    expect(o.ask).toBe(false);
    expect(o.paceMs).toBe(2500);
    expect(o.out.endsWith("tmp/x")).toBe(true);
    expect(parseArgs(["--base", "http://localhost:8788", "--out", "o", "--ask", "--pace-ms", "0"])).toMatchObject({ ask: true, paceMs: 0 });
    expect(() => parseArgs(["--out", "o"])).toThrow(/--base/);
    expect(() => parseArgs(["--base", "example.com", "--out", "o"])).toThrow(/--base/);
    expect(() => parseArgs(["--base", "http://a"])).toThrow(/--out/);
    expect(() => parseArgs(["--base", "http://a", "--out", "o", "--pace-ms", "-1"])).toThrow(/--pace-ms/);
  });

  it("--ask 칩: 데모 1 칩 중 안정 통과 문항(참조 런 전부에서 통과)이면서 데모 1 본인 문항(A-…) — 지금 저장소 칩이면 A-04", () => {
    const chips = JSON.parse(readFileSync(CHIPS_FILE, "utf8")) as { agents: Record<string, { items: { id: string; question: string }[] }> };
    const reference = JSON.parse(readFileSync(REFERENCE_FILE, "utf8")) as { runs: { passed: string[] }[] };
    expect(pickAskChip(chips, reference)?.id).toBe("A-04");
    const fake = { agents: { "1": { items: [{ id: "A-01", question: "a" }, { id: "G-40", question: "g" }] } } };
    expect(pickAskChip(fake, { runs: [{ passed: ["G-40"] }] })?.id).toBe("G-40");
    expect(pickAskChip(fake, { runs: [{ passed: ["G-40"] }, { passed: ["A-01"] }] })).toBeNull(); // 런마다 통과가 다르면 안정 통과 없음
    expect(pickAskChip(fake, { runs: [{ passed: ["A-01", "G-40"] }, { passed: ["G-40", "A-01"] }] })?.id).toBe("A-01");
    expect(pickAskChip(fake, { runs: [] })).toBeNull();
  });

  it("결과 표: 머리(모드 · ask POST 수 · 통과/실패/사람 작업 수) + 화면마다 한 줄, | 이스케이프", () => {
    const md = renderMarkdown(
      { base: "http://localhost:8788", startedAt: "2026-12-05T04:00:00Z", endedAt: "2026-12-05T04:01:00Z", browser: "chromium 1", device: "Pixel 7", ask: true, askPosts: 1, apiRequests: 40, paceMs: 0 },
      [
        { screen: "1 설계사 선택", agent: "—", checked: "카드 3장 | API", result: "통과", file: "phase-8-public-screen1-select.png" },
        { screen: "4 자유 질문(--ask, 1건)", agent: "데모 1", checked: "사람 확인에 막힘 — 사람 작업", result: "사람 작업", file: "x.png" },
      ],
    );
    expect(md).toContain("--ask(LLM 질문 최대 1건) · /api/v1/me/ask POST 1건");
    expect(md).toContain("통과 1 · 실패 0 · 사람 작업 1");
    expect(md).toContain("| 1 설계사 선택 | — | 카드 3장 \\| API | 통과 | phase-8-public-screen1-select.png |");
    expect(won(1800000)).toBe("1,800,000원");
  });
});
