import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { metricText, render, summarize } from "../scripts/lighthouse-summary.mjs";

// Phase 8 마무리: Lighthouse JSON → 마크다운 표(측정은 pnpm dlx lighthouse — 저장소 의존성 아님). 실제 보고서 대신 같은 모양의 작은 객체로 본다.
const lhr = (over: Record<string, unknown> = {}) => ({
  lighthouseVersion: "13.7.0",
  requestedUrl: "http://localhost:8787/",
  finalDisplayedUrl: "http://localhost:8787/",
  fetchTime: "2026-12-05T03:37:00.000Z",
  configSettings: { formFactor: "mobile", throttlingMethod: "simulate" },
  categories: { performance: { score: 0.88 }, accessibility: { score: 1 }, "best-practices": { score: 1 }, seo: { score: 0.82 } },
  audits: {
    "first-contentful-paint": { numericValue: 1104.2 },
    "largest-contentful-paint": { numericValue: 1149.9 },
    "total-blocking-time": { numericValue: 0 },
    "cumulative-layout-shift": { numericValue: 0.2409 },
    "speed-index": { numericValue: 2061 },
  },
  ...over,
});

describe("lighthouse-summary", () => {
  it("범주 점수 0~100 · 지표(초 소수 1자리 · ms 정수 · CLS 소수 3자리) · 버전 · formFactor · 스로틀 · URL · 시각", () => {
    expect(summarize(lhr())).toEqual({
      url: "http://localhost:8787/",
      fetchTime: "2026-12-05T03:37:00.000Z",
      version: "13.7.0",
      formFactor: "mobile",
      throttling: "simulate",
      scores: { performance: 88, accessibility: 100, "best-practices": 100, seo: 82 },
      metrics: { "first-contentful-paint": "1.1 s", "largest-contentful-paint": "1.1 s", "total-blocking-time": "0 ms", "cumulative-layout-shift": "0.241", "speed-index": "2.1 s" },
    });
  });

  it("없는 범주 · 지표는 —, 점수 null(오류 범주)도 —", () => {
    const s = summarize(lhr({ categories: { performance: { score: null } }, audits: {} }));
    expect(s.scores).toEqual({ performance: null, accessibility: null, "best-practices": null, seo: null });
    expect(Object.values(s.metrics)).toEqual(["—", "—", "—", "—", "—"]);
    expect(render([s])).toContain("| — | — | — | — |");
    expect(metricText(Number.NaN, "s")).toBe("—");
  });

  it("마크다운 표: 머리 + 구분 + 보고서마다 한 줄(열 수 같음)", () => {
    const t = render([summarize(lhr()), summarize(lhr({ fetchTime: "2026-12-06T00:00:00.000Z" }))]).trimEnd().split("\n");
    expect(t).toHaveLength(4);
    expect(t[0]).toBe("| 대상 URL | 측정 시각 | 버전 | formFactor | 스로틀 | 성능 | 접근성 | 권장 사항 | SEO | FCP | LCP | TBT | CLS | Speed Index |");
    expect(t[2]).toBe("| http://localhost:8787/ | 2026-12-05T03:37:00.000Z | 13.7.0 | mobile | simulate | 88 | 100 | 100 | 82 | 1.1 s | 1.1 s | 0 ms | 0.241 | 2.1 s |");
    const cols = (l: string) => l.split("|").length;
    expect(new Set(t.map(cols)).size).toBe(1);
  });

  it("lhr가 아니면 던진다", () => {
    expect(() => summarize({ foo: 1 })).toThrow(/Lighthouse JSON/);
    expect(() => summarize(null)).toThrow(/Lighthouse JSON/);
  });

  it("CLI: 파일 둘 → 표, 인자 없으면 exit 2", () => {
    const dir = mkdtempSync(join(tmpdir(), "lh-"));
    writeFileSync(join(dir, "a.json"), JSON.stringify(lhr()));
    writeFileSync(join(dir, "b.json"), JSON.stringify(lhr()));
    const script = join(import.meta.dirname, "../scripts/lighthouse-summary.mjs");
    const ok = spawnSync(process.execPath, [script, join(dir, "a.json"), join(dir, "b.json")], { encoding: "utf8" });
    expect(ok.status).toBe(0);
    expect(ok.stdout.trimEnd().split("\n")).toHaveLength(4);
    const none = spawnSync(process.execPath, [script], { encoding: "utf8" });
    expect(none.status).toBe(2);
  });
});
