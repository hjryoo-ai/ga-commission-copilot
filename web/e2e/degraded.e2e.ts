import { expect, test } from "@playwright/test";
import { examples, freshIp, promptVersions, selectAgent, shot } from "./helpers";
import { readFacts, wonText } from "./local-d1";

// PHASES Phase 8 항목 3 저하 모드: 예산 상한 5개를 0으로 준 시험 서버(playwright.degraded.config.ts — wrangler dev --var, 설정 파일은 그대로).
// 설계서 §8-4 "예산 소진 시 입력창 비활성 + 남은 시간", §6.2 저하 ① — 사전 생성 설명·명세·한도는 계속 보인다(Phase 5 완료 기준과 같은 뜻).
const facts = readFacts("degraded");

for (const n of [1, 2, 3] as const) {
  const a = facts.agents.find((x) => x.demoNo === n)!;

  test(`저하 모드 · 데모 ${n}: 예산 0 — 화면 4 입력창 · 칩 비활성 + 남은 시간 / 명세 · 한도 · 설명은 정상(D1 값)`, async ({ page }) => {
    const headers = await freshIp(page);
    await selectAgent(page, n);

    // 화면 4: 불러올 때 이미 남은 질문 0 → 처음부터 비활성 + 다음 00:00 UTC까지 남은 시간
    await page.goto("/me/ask");
    await expect(page.getByTestId("chip-budget")).toHaveText("오늘 남은 질문 0회");
    await expect(page.getByTestId("chip-budget")).toHaveClass(/warn/);
    await expect(page.locator("#question")).toBeDisabled();
    const chips = page.getByRole("list", { name: "예시 질문" }).getByRole("button");
    await expect(chips).toHaveText(examples(n).items.map((x) => x.question));
    for (const c of await chips.all()) await expect(c).toBeDisabled();
    await expect(page.getByTestId("budget-out")).toHaveText(/오늘 질문 예산이 소진되었습니다 — (\d+시간 )?\d+분 뒤 다시 질문할 수 있습니다/);
    if (n === 1) await shot(page, "degraded-demo1-screen4-ask");

    // 서버도 LLM 없이 429 BUDGET(거부 행 + 고정 문구 + retryAfterSeconds) — 녹화에 없는 새 질문(재사용 대상이 아닌 것)
    const res = await page.request.post("/api/v1/me/ask", { data: { question: "E2E 저하 모드 확인용 질문" }, headers });
    expect(res.status()).toBe(429);
    const body = (await res.json()) as { refused: boolean; reason: string; retryAfterSeconds: number; budget: { remainingToday: number } };
    expect(body.refused).toBe(true);
    expect(body.reason).toBe("BUDGET");
    expect(body.retryAfterSeconds).toBeGreaterThan(0);
    expect(body.budget.remainingToday).toBe(0);

    // 화면 2 · 3 · 설명: 예산과 무관하게 정상
    await page.goto(`/me/earnings/${a.lastYm}`);
    await expect(page.getByTestId("month-card").locator("dd").first().locator(".num")).toHaveText(wonText(a.lastGross));
    await page.goto("/me/limits");
    await expect(page.getByTestId("ledger-card")).toHaveCount(a.ledgerCount);
    const v = (await promptVersions(page)).explain_line;
    const line = a.lineExplanations.find((x) => x.promptVersion === `explain_line/${v}`)!;
    await page.goto(`/me/earnings/lines/${line.calcId}`);
    await expect(page.getByTestId("explanation")).toContainText("검증 통과");
  });
}

test("저하 모드(공개): 예산·관측 — 오늘 전체 질문 상한 0", async ({ page }) => {
  await page.goto("/budget");
  await expect(page.getByTestId("budget-today").getByRole("img", { name: /^전체 질문 \d+\/0$/ })).toBeVisible();
});
