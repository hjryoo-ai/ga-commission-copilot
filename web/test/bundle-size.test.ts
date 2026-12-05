import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COUNTED, gzipSize, initialAssets, LIMIT_BYTES, measure, report } from "../scripts/bundle-size.mjs";

// PHASES Phase 8 항목 4: web dist gzip ≤ 250KB. 실제 dist가 아니라 임시 디렉터리로 규칙을 본다(빌드 없이 돈다).
function fakeDist(files: Record<string, string | Uint8Array>): string {
  const dir = mkdtempSync(join(tmpdir(), "bundle-size-"));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(join(dir, p, ".."), { recursive: true });
    writeFileSync(join(dir, p), body);
  }
  return dir;
}

const html = '<!doctype html><html><head><script type="module" crossorigin src="/assets/index-a.js"></script><link rel="stylesheet" crossorigin href="/assets/index-b.css"></head><body></body></html>';

describe("bundle-size(web dist gzip 상한)", () => {
  it("상한은 250KB = 250,000바이트, 세는 확장자는 html·js·mjs·css", () => {
    expect(LIMIT_BYTES).toBe(250_000);
    expect(COUNTED).toEqual([".html", ".js", ".mjs", ".css"]);
  });

  it("dist의 html·js·css를 파일마다 gzip -9로 재 합한다 · 지연 청크도 total에 · 이미지 등은 세지 않고 이름만", () => {
    const js = "export const a = 1;\n".repeat(200);
    const lazy = "export const lazy = 2;\n".repeat(50);
    const css = "body{margin:0}\n".repeat(100);
    const dir = fakeDist({ "index.html": html, "assets/index-a.js": js, "assets/lazy-c.js": lazy, "assets/index-b.css": css, "logo.png": new Uint8Array([1, 2, 3]) });
    const m = measure(dir);
    const g = (s: string) => gzipSize(Buffer.from(s));
    expect(m.files.map((f) => f.path)).toEqual(["assets/index-a.js", "assets/index-b.css", "assets/lazy-c.js", "index.html"]);
    expect(m.total).toBe(g(js) + g(lazy) + g(css) + g(html));
    expect(m.initial).toBe(g(js) + g(css) + g(html)); // 지연 청크는 초기 로드에서 빠진다
    expect(m.ignored).toEqual(["logo.png"]);
    expect(m.ok).toBe(true);
    expect(report(m)).toMatch(/gzip -9 합 \d+ B\(.+KB\) \/ 상한 250000 B\(250\.0KB\) — 통과/);
  });

  it("합이 상한을 넘으면 ok=false, CLI는 exit 1", () => {
    const dir = fakeDist({ "index.html": html, "assets/index-a.js": "x" });
    const m = measure(dir, 10);
    expect(m.ok).toBe(false);
    expect(report(m)).toContain("초과");
  });

  it("index.html이 없으면(빌드 전) 던진다", () => {
    expect(() => measure(fakeDist({ "assets/a.js": "1" }))).toThrow(/index\.html 없음/);
  });

  it("initialAssets: script src · link href 중 셀 확장자만", () => {
    expect(initialAssets(`${html}<link rel="icon" href="/favicon.png">`)).toEqual(["assets/index-a.js", "assets/index-b.css"]);
  });

  it("CLI: 상한 안이면 exit 0, 넘으면 exit 1(CI 단계가 실패한다)", () => {
    const script = join(import.meta.dirname, "../scripts/bundle-size.mjs");
    const dir = fakeDist({ "index.html": html, "assets/index-a.js": "y".repeat(5000) });
    const run = (...extra: string[]) => spawnSync(process.execPath, [script, "--dist", dir, ...extra], { encoding: "utf8" });
    const ok = run();
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain("통과");
    const over = run("--limit", "1");
    expect(over.status).toBe(1);
    expect(over.stdout).toContain("초과");
  });
});
