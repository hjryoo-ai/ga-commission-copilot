import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// Phase 8 마무리 — Lighthouse 예비 측정(공개 URL `/`, 2026-12-05) SEO 82의 감점 두 개: meta description 없음, robots.txt 없음(SPA 폴백 HTML이 나갔다).
// web/public/robots.txt는 vite가 dist 맨 위로 복사하고, Workers Static Assets는 있는 파일을 SPA 폴백보다 먼저 낸다(worker/wrangler.jsonc assets).
const ROBOTS = readFileSync(join(import.meta.dirname, "../public/robots.txt"), "utf8");

test("GET /robots.txt — text/plain · 저장소 파일 그대로(SPA 폴백 HTML 아님) · /api/ 크롤링 막음", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toMatch(/^text\/plain/);
  const body = await res.text();
  expect(body).toBe(ROBOTS);
  expect(body).not.toContain("<!doctype");
  expect(body).toMatch(/^User-agent: \*$/m);
  expect(body).toMatch(/^Disallow: \/api\/$/m);
});

test("화면 1 HTML에 meta description(한국어 한 문장 — 가상 데이터 데모임을 밝힘)", async ({ page }) => {
  await page.goto("/");
  const d = await page.locator('meta[name="description"]').getAttribute("content");
  expect(d).toBeTruthy();
  expect(d).toContain("가상");
  expect(d).toContain("데모");
  for (const w of ["확정", "보장", "고객에게 안내"]) expect(d).not.toContain(w);
});
