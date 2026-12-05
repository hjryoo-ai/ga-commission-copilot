import { expect, type Page, test } from "@playwright/test";

// Phase 8 마무리 — Lighthouse 예비 측정(공개 URL `/`, 2026-12-05 03:37 UTC)에서 CLS 0.241: 화면 1의 데모 설계사 카드가 API 응답 뒤에 그려지며
// 아래 "이 데모가 하지 않는 것" 상자(section.note)를 밀었다. 응답을 그대로 통과시키되 1초 늦춰(내용은 바꾸지 않는다) 레이아웃 밀림 합을 잰다.
// 측정: PerformanceObserver layout-shift(buffered) — 사용자 입력 직후(hadRecentInput)는 빼고 value를 더한다(CLS와 같은 항목, 세션 창 나누기 없음 = 더 엄격).
const LIMIT = 0.1;
const DELAY_MS = 1_000;

async function observeShifts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __shift: number; __shifts: { value: number; sources: string[] }[] };
    w.__shift = 0;
    w.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources?: { node?: Node | null }[] }[]) {
        if (e.hadRecentInput) continue;
        w.__shift += e.value;
        w.__shifts.push({ value: e.value, sources: (e.sources ?? []).map((s) => (s.node instanceof Element ? `${s.node.tagName.toLowerCase()}.${s.node.className}` : String(s.node?.nodeName ?? ""))) });
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

async function shiftTotal(page: Page): Promise<{ total: number; shifts: { value: number; sources: string[] }[] }> {
  // 마지막 그리기 뒤 관찰자 콜백이 돌 시간
  await page.waitForTimeout(500);
  return page.evaluate(() => {
    const w = window as unknown as { __shift: number; __shifts: { value: number; sources: string[] }[] };
    return { total: w.__shift, shifts: w.__shifts };
  });
}

test(`화면 1: 카드 API 응답이 ${DELAY_MS}ms 늦어도 레이아웃 밀림 합 < ${LIMIT}(카드 자리 표시)`, async ({ page }) => {
  await observeShifts(page);
  await page.route("**/api/v1/demo/agents", async (route) => {
    const res = await route.fetch();
    await new Promise((r) => setTimeout(r, DELAY_MS));
    await route.fulfill({ response: res });
  });
  await page.goto("/");
  await expect(page.locator("[data-testid^=demo-agent-]:not([data-testid=demo-agent-placeholder])")).toHaveCount(3);
  await expect(page.locator("section.note")).toBeVisible();
  const r = await shiftTotal(page);
  console.log(`[layout-shift] 화면 1 지연 ${DELAY_MS}ms: 합 ${r.total.toFixed(4)} ${JSON.stringify(r.shifts)}`);
  expect(r.total, JSON.stringify(r.shifts)).toBeLessThan(LIMIT);
});

test(`화면 1: 카드 API가 실패해도(${DELAY_MS}ms 뒤 503) 레이아웃 밀림 합 < ${LIMIT} · 안내 문구`, async ({ page }) => {
  await observeShifts(page);
  await page.route("**/api/v1/demo/agents", async (route) => {
    await new Promise((r) => setTimeout(r, DELAY_MS));
    await route.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ type: "about:blank", title: "INTERNAL_ERROR", status: 503 }) });
  });
  await page.goto("/");
  await expect(page.getByText("잠시 후 다시 시도하세요")).toBeVisible();
  await expect(page.locator("section.note")).toBeVisible();
  const r = await shiftTotal(page);
  console.log(`[layout-shift] 화면 1 실패(503): 합 ${r.total.toFixed(4)} ${JSON.stringify(r.shifts)}`);
  expect(r.total, JSON.stringify(r.shifts)).toBeLessThan(LIMIT);
});
