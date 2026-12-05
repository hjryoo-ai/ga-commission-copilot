import { expect, type Page, test } from "@playwright/test";
import { selectAgent, shot } from "./helpers";

// Phase 8 마무리 — Lighthouse 예비 측정(공개 URL `/`, 2026-12-05 03:37 UTC)에서 CLS 0.241: 화면 1의 데모 설계사 카드가 API 응답 뒤에 그려지며
// 아래 "이 데모가 하지 않는 것" 상자(section.note)를 밀었다. 응답을 그대로 통과시키되 1초 늦춰(내용은 바꾸지 않는다) 레이아웃 밀림 합을 잰다.
// 측정: PerformanceObserver layout-shift(buffered) — 사용자 입력 직후(hadRecentInput)는 빼고 value를 더한다(CLS와 같은 항목, 세션 창 나누기 없음 = 더 엄격).
// 넓은 글꼴: 재푸시 런 47475837777(ubuntu 러너)에서 한글 대체 글꼴이 넓어 상단 칩이 값을 받는 순간 한 줄 → 두 줄로 접혀 아래가 전부 밀렸다(합 0.2918).
// 러너 글꼴을 그대로 가져올 수는 없어 문서 시작 전에 monospace + 자간(여러 단계)을 강제해 "글꼴이 넓은 기기"를 흉내 낸다(글꼴 자체는 러너와 다르다).
const LIMIT = 0.1;
const DELAY_MS = 1_000;
// 줄이 접히는 문턱은 글꼴 폭마다 다르므로 자간을 몇 단계로 바꿔 가며 본다 — 어느 폭에서든 값 오기 전 · 뒤 칩 줄 높이가 같아야 한다.
const WIDE_SPACINGS = [0, 0.05, 0.1, 0.15, 0.2, 0.25];
const FONTS: { name: string; css: string | null }[] = [
  { name: "기본 글꼴", css: null },
  ...WIDE_SPACINGS.map((em) => ({ name: `넓은 글꼴(monospace · 자간 ${em}em)`, css: `* { font-family: monospace !important; letter-spacing: ${em}em !important; }` })),
];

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

/** 첫 그리기 전에 글꼴을 강제한다(addStyleTag는 그린 뒤라 글꼴 바뀜 자체가 밀림으로 잡힌다). */
async function forceFont(page: Page, css: string | null): Promise<void> {
  if (!css) return;
  await page.addInitScript((text) => {
    const add = () => {
      const s = document.createElement("style");
      s.textContent = text;
      (document.head ?? document.documentElement).appendChild(s);
    };
    if (document.documentElement) add();
    else document.addEventListener("readystatechange", add, { once: true });
  }, css);
}

async function shiftTotal(page: Page): Promise<{ total: number; shifts: { value: number; sources: string[] }[] }> {
  // 마지막 그리기 뒤 관찰자 콜백이 돌 시간
  await page.waitForTimeout(500);
  return page.evaluate(() => {
    const w = window as unknown as { __shift: number; __shifts: { value: number; sources: string[] }[] };
    return { total: w.__shift, shifts: w.__shifts };
  });
}

const chipRow = (page: Page) => page.locator('ul.chips[aria-label="데이터 상태"]');
const rowHeight = (page: Page) => chipRow(page).evaluate((el) => el.getBoundingClientRect().height);

/** url 패턴 응답을 그대로 통과시키되 DELAY_MS 늦춘다(내용은 바꾸지 않는다). */
async function delay(page: Page, pattern: string): Promise<void> {
  await page.route(pattern, async (route) => {
    const res = await route.fetch();
    await new Promise((r) => setTimeout(r, DELAY_MS));
    await route.fulfill({ response: res });
  });
}

for (const f of FONTS) {
  test(`화면 1 · ${f.name}: 카드 API 응답이 ${DELAY_MS}ms 늦어도 레이아웃 밀림 합 < ${LIMIT}(카드 자리 표시) · 상단 칩 줄 높이 그대로`, async ({ page }) => {
    await observeShifts(page);
    await forceFont(page, f.css);
    await delay(page, "**/api/v1/demo/agents");
    await page.goto("/");
    await expect(page.getByTestId("demo-agent-placeholder")).toHaveCount(3);
    await expect(page.getByTestId("chip-data")).toHaveText("기준 데이터 확인 중");
    const before = await rowHeight(page);
    await expect(page.locator("[data-testid^=demo-agent-]:not([data-testid=demo-agent-placeholder])")).toHaveCount(3);
    await expect(page.getByTestId("chip-data")).toHaveText(/^기준 데이터 \d{2}-\d{2} 생성$/);
    await expect(page.locator("section.note")).toBeVisible();
    const after = await rowHeight(page);
    const r = await shiftTotal(page);
    console.log(`[layout-shift] 화면 1 · ${f.name} · 지연 ${DELAY_MS}ms: 합 ${r.total.toFixed(4)} · 칩 줄 높이 ${before} → ${after} ${JSON.stringify(r.shifts)}`);
    expect(after, "상단 칩 줄 높이(값 오기 전 → 뒤)").toBe(before);
    expect(r.total, JSON.stringify(r.shifts)).toBeLessThan(LIMIT);
  });

  test(`화면 3 · ${f.name}: /me(칩 값)가 ${DELAY_MS}ms 늦어도 상단 칩 줄 높이 그대로(자리 표시 → 값)`, async ({ page }) => {
    await forceFont(page, f.css);
    await selectAgent(page, 1);
    await delay(page, "**/api/v1/me");
    await page.goto("/me/limits");
    await expect(chipRow(page).locator("li.placeholder")).toHaveCount(2);
    const before = await rowHeight(page);
    await expect(page.getByTestId("chip-budget")).toBeVisible();
    await expect(page.getByTestId("chip-prompt")).toBeVisible();
    await expect(page.getByTestId("chip-data")).toContainText("데모 설계사 1");
    const after = await rowHeight(page);
    console.log(`[layout-shift] 화면 3 · ${f.name} · /me 지연 ${DELAY_MS}ms: 칩 줄 높이 ${before} → ${after}`);
    expect(after, "상단 칩 줄 높이(값 오기 전 → 뒤)").toBe(before);
  });
}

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

for (const [label, css, file] of [
  ["기본 글꼴", null, "chips-390"],
  ["넓은 글꼴(자간 0.25em)", FONTS.at(-1)!.css, "chips-390-wide"],
] as const) {
  test(`390px · ${label}: 상단 칩 3개(문구 · 순서 그대로)가 한 줄, 잘려 안 보이는 칩 없이 가로 스크롤로 모두 닿는다 · 목록 역할 · 라벨`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await forceFont(page, css);
    await selectAgent(page, 1);
    await page.goto("/me/limits");
    const row = chipRow(page);
    await expect(page.getByTestId("chip-budget")).toBeVisible();
    await expect(page.getByTestId("chip-prompt")).toBeVisible();
    await expect(row).toHaveAttribute("aria-label", "데이터 상태");
    await expect(row.getByRole("listitem")).toHaveCount(3);
    await expect(row.getByRole("listitem").nth(0)).toHaveText(/^기준 데이터 \d{2}-\d{2} 생성 · 데모 설계사 1$/);
    await expect(row.getByRole("listitem").nth(1)).toHaveText(/^오늘 남은 질문 \d+회$/);
    await expect(row.getByRole("listitem").nth(2)).toHaveText(/^프롬프트 answer=v\d+$/);
    const m = await row.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, lines: new Set([...el.children].map((c) => Math.round(c.getBoundingClientRect().top))).size }));
    console.log(`[layout-shift] 390px · ${label}: 칩 줄 scrollWidth ${m.scrollWidth} / clientWidth ${m.clientWidth} · 줄 ${m.lines}`);
    expect(m.lines, "한 줄").toBe(1);
    await shot(page, file);
    // 칩마다 스크롤해서 칩 전체가 줄 안에 들어오는지(글자가 잘려 닿을 수 없는 칩이 없다)
    for (let i = 0; i < 3; i++) {
      const chip = row.getByRole("listitem").nth(i);
      await chip.evaluate((el) => el.scrollIntoView({ inline: "nearest", block: "nearest" }));
      const fits = await chip.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const p = el.parentElement!.getBoundingClientRect();
        return r.left >= p.left - 0.5 && r.right <= p.right + 0.5 && el.scrollWidth <= el.clientWidth;
      });
      expect(fits, `칩 ${i + 1}이 스크롤로 다 보인다`).toBe(true);
    }
    if (m.scrollWidth > m.clientWidth) await shot(page, `${file}-scrolled`);
  });
}
