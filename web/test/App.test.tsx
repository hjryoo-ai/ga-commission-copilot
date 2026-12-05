import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import { match } from "../src/router";
import { CHIP_GHOST, Chips } from "../src/ui";

describe("화면 틀", () => {
  it("/ 는 설계사 선택: 제목·하지 않는 것 3줄·고정 문구 푸터(설계서 §2.3·§8-1)", () => {
    const html = renderToStaticMarkup(<App path="/" />);
    expect(html).toContain("<h1>GA 수수료 설명 코파일럿</h1>");
    expect(html).toContain("이 데모가 하지 않는 것");
    expect(html).toContain("<footer>가상 데모 데이터 · 설계사 참고용 · 비확정 · 고객 제시 불가</footer>");
  });

  it("상단 칩 3개 중 기준 데이터만 실제, 나머지는 자리만", () => {
    const html = renderToStaticMarkup(<App path="/me/limits" />);
    expect(html).toContain('data-testid="chip-data"');
    expect(html.match(/chip placeholder/g)).toHaveLength(2);
  });

  it("칩(설계서 v0.1.27): /me budget이 오면 오늘 남은 질문 = min(전역, 사용자), 0이면 경고, 프롬프트 answer 버전", () => {
    const asOf = { streamHash: "f".repeat(64), generatedAt: "2026-10-30T12:19:15Z", demoNo: 1 as const };
    const me = { asOf, dataStatus: "OK" as const, disclaimer: "", agentId: "A-1001", promptVersions: { answer: "v3" }, budget: { remainingToday: 52, userRemaining: 7, resetsAt: "2026-11-07T00:00:00.000Z" } };
    const html = renderToStaticMarkup(<Chips asOf={asOf} me={me} />);
    expect(html).toContain("오늘 남은 질문 7회");
    expect(html).toContain("프롬프트 answer=v3");
    expect(html).not.toContain("placeholder");
    const out = renderToStaticMarkup(<Chips asOf={asOf} me={{ ...me, budget: { ...me.budget, remainingToday: 0 } }} />);
    expect(out).toContain('class="chip warn"');
    expect(out).toContain("오늘 남은 질문 0회");
  });

  it("상단 칩 자리 모양(data-ghost) = 올 값과 같은 꼴 — 값 전 · 뒤 같은 자리, 숫자를 0으로 바꾼 값이 자리 모양보다 길지 않다, 설계사 화면은 값 전부터 ' · 데모 설계사 N' 자리", () => {
    const ghosts = (html: string) => [...html.matchAll(/data-ghost="([^"]*)"/g)].map((m) => m[1]);
    const texts = (html: string) => [...html.matchAll(/<li class="chip[^"]*"[^>]*>([^<]*)<\/li>/g)].map((m) => m[1]!.replace(/<!-- -->/g, ""));
    // 값 전: 화면 1(설계사 없음) · 설계사 화면(Shell)
    expect(ghosts(renderToStaticMarkup(<App path="/" />))).toEqual([CHIP_GHOST.data, CHIP_GHOST.budget, CHIP_GHOST.prompt]);
    expect(ghosts(renderToStaticMarkup(<App path="/me/limits" />))).toEqual([CHIP_GHOST.data + CHIP_GHOST.agent, CHIP_GHOST.budget, CHIP_GHOST.prompt]);
    // 값 뒤: 같은 자리 모양, 숫자를 0으로 바꾼 값은 자리 모양 이하(같은 글자 꼴)
    const asOf = { streamHash: "f".repeat(64), generatedAt: "2026-10-30T12:19:15Z", demoNo: 3 as const };
    const me = { asOf, dataStatus: "OK" as const, disclaimer: "", agentId: "A-1003", promptVersions: { answer: "v3" }, budget: { remainingToday: 52, userRemaining: 10, resetsAt: "2026-11-07T00:00:00.000Z" } };
    const html = renderToStaticMarkup(<Chips agent asOf={asOf} me={me} />);
    const g = ghosts(html);
    expect(g).toEqual([CHIP_GHOST.data + CHIP_GHOST.agent, CHIP_GHOST.budget, CHIP_GHOST.prompt]);
    const t = texts(html);
    expect(t).toEqual(["기준 데이터 10-30 생성 · 데모 설계사 3", "오늘 남은 질문 10회", "프롬프트 answer=v3"]);
    t.forEach((x, i) => {
      const z = x.replace(/\d/g, "0");
      expect(g[i]!.startsWith(z), `${x} ↔ ${g[i]} — 숫자만 0으로 바꾼 값이 자리 모양의 앞부분`).toBe(true);
      expect(z.length, `${x} ↔ ${g[i]}`).toBeLessThanOrEqual(g[i]!.length);
    });
    expect(t[0]!.replace(/\d/g, "0")).toBe(g[0]);
    expect(t[1]!.replace(/\d/g, "0")).toBe(g[1]);
  });

  it("경로는 닫힌 목록", () => {
    expect(match("/")).toEqual({ name: "select" });
    expect(match("/me/earnings/202608")).toEqual({ name: "statement", ym: "202608" });
    expect(match("/me/earnings/lines/c-POL-2026-0001-1")).toEqual({ name: "line", calcId: "c-POL-2026-0001-1" });
    expect(match("/me/limits/l%2F1")).toEqual({ name: "limit", ledgerId: "l/1" });
    expect(match("/me/earnings/2026-08")).toEqual({ name: "notFound" });
    expect(match("/admin")).toEqual({ name: "notFound" });
  });
});
