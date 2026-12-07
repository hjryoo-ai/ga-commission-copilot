import { expect, test } from "@playwright/test";
import { examples, freshIp, promptVersions, selectAgent, shot } from "./helpers";
import { type AgentFacts, globalUsedToday, readFacts, wonText } from "./local-d1";

// PHASES Phase 8 항목 3: 화면 7개(설계서 §8) × 데모 설계사 3명 — 진짜 서버(wrangler dev --local, 원격·시크릿 없음).
// 화면마다 "그 설계사의 데이터가 실제로 보인다"를 로컬 D1 값(global-setup이 읽은 e2e/.facts.main.json)과 대조한다 — 제목만 보지 않는다.
// 화면 4·7(LLM이 낀 화면)도 응답 대역 없이 진짜 서버로 본다:
//   · 답 카드 = e2e:prepare의 스텁 평가 런(evals --stub — VCR 녹화를 worker의 answerQuestion에 그대로 재생)이 로컬 answer_log에 남긴 검증 통과 행을
//     /ask가 답 단위 재사용(설계서 §6.4 — 24시간, LLM·임베딩·예산 0)으로 돌려준 것. 칩 문장이 골든 원문이라 같은 질문이 된다.
//   · 거부 카드 = 다른 설계사 ID 서버 가드(설계서 §4.4 — LLM 없음), 오류 안내 = 시크릿 없는 로컬에서 공급자 3개가 모두 실패한 503 PROVIDER_ERROR.
//   · 화면 7 = 그 answer_log 행 그대로(툴은 저장된 인자로 다시 실행해 재현 일치).
const facts = readFacts("main");
const agentOf = (n: 1 | 2 | 3): AgentFacts => facts.agents.find((a) => a.demoNo === n)!;

test.beforeEach(async ({ page }) => {
  await freshIp(page);
});

for (const n of [1, 2, 3] as const) {
  const a = agentOf(n);

  test(`화면 1 · 데모 ${n}: 카드 — 이름 · 등급 · 소속 · 계약 수 · 대표 케이스가 D1(demo_agents · agent_profile) 그대로, 한 줄 설명 · 하지 않는 것 3줄`, async ({ page }) => {
    await page.goto("/");
    const card = page.getByTestId(`demo-agent-${n}`);
    await expect(card).toContainText(`데모 설계사 ${n}`);
    await expect(card).toContainText(a.name);
    if (a.grade) await expect(card).toContainText(a.grade);
    await expect(card).toContainText(a.orgPath);
    await expect(card).toContainText(`계약 ${a.contractCount}건`);
    await expect(card.locator(".case")).toHaveText(a.cardLabel);
    await expect(page.locator("header .lead")).toContainText("근거와 함께 읽는 데모");
    const dont = page.locator("section.note li");
    await expect(dont).toHaveCount(3);
    await expect(dont.nth(0)).toContainText("계산하지 않습니다");
    await expect(dont.nth(1)).toContainText("고객에게 보여 줄 자료가 아닙니다");
    await expect(dont.nth(2)).toContainText("실제 회사 규정을 판정하지 않습니다");
    if (n === 1) await shot(page, "screen1-select");
  });

  test(`화면 2 · 데모 ${n}: 마지막 달 명세 — 세전 금액 · 라인 수가 D1(earnings_month · earnings_line), 라인 상세 · 검증 통과 설명`, async ({ page }) => {
    await selectAgent(page, n);
    await expect(page).toHaveURL(new RegExp(`/me/earnings/${a.lastYm}$`));
    // 월 요약 카드 dl의 첫 칸 = 세전(gross)
    await expect(page.getByTestId("month-card").locator("dt").first()).toHaveText("세전");
    await expect(page.getByTestId("month-card").locator("dd").first().locator(".num")).toHaveText(wonText(a.lastGross));
    await expect(page.getByRole("heading", { name: `라인 ${a.lastLineCount}건` })).toBeVisible();
    await expect(page.getByTestId("line-link")).not.toHaveCount(0);
    await shot(page, `demo${n}-screen2-statement`);
    // URL만으로 라인 상세 — 활성 explain_line 버전의 검증 통과 설명이 있는 라인
    const v = (await promptVersions(page)).explain_line;
    const line = a.lineExplanations.find((x) => x.promptVersion === `explain_line/${v}`);
    expect(line, `데모 ${n}: ${v} 검증 통과 라인 설명이 D1에 없다`).toBeDefined();
    await page.goto(`/me/earnings/lines/${line!.calcId}`);
    await expect(page.getByTestId("line-detail")).toBeVisible();
    const e = page.getByTestId("explanation");
    await expect(e).toContainText("검증 통과");
    await expect(e).toContainText("가상 데모 데이터 · 설계사 참고용 · 비확정 · 고객 제시 불가");
  });

  test(`화면 3 · 데모 ${n}: 한도 현황 — 원장 카드 수가 D1(policy_limit), 상세 "한도 X원"이 그 원장의 limit_amount`, async ({ page }) => {
    await selectAgent(page, n);
    await page.goto("/me/limits");
    const cards = page.getByTestId("ledger-card");
    await expect(cards).toHaveCount(a.ledgerCount);
    await shot(page, `demo${n}-screen3-limits`);
    await cards.first().click();
    await expect(page).toHaveURL(/\/me\/limits\/[^/]+$/);
    const ledgerId = decodeURIComponent(new URL(page.url()).pathname.split("/").at(-1)!);
    expect(a.limitAmount[ledgerId], `원장 ${ledgerId}`).toBeDefined();
    await expect(page.getByTestId("limit-detail")).toContainText(`한도 ${wonText(a.limitAmount[ledgerId]!)}`);
    await expect(page.getByTestId("limit-history").locator("li").first()).toBeVisible();
  });

  test(`화면 4 · 데모 ${n}: 이 설계사의 칩 6개(골든 — 유형마다 하나 + 참조 런 전부에서 통과한 문항, §8-4 v0.1.59) → 칩 하나 → 답 카드(본문 · 인용 · 툴 호출 · 공급자 = 스텁 평가 answer_log 행) → 재현 보기`, async ({ page }) => {
    const ex = examples(n);
    expect(ex.agentId, "칩 산출물의 설계사 = D1 demo_agents").toBe(a.agentId);
    await selectAgent(page, n);
    await page.goto("/me/ask");
    const chips = page.getByRole("list", { name: "예시 질문" }).getByRole("button");
    await expect(chips).toHaveText(ex.items.map((x) => x.question));
    await expect(page.getByTestId("chip-budget")).toHaveText(/^오늘 남은 질문 \d+회$/);
    const answerV = (await promptVersions(page)).answer;
    await expect(page.getByTestId("chip-prompt")).toHaveText(`프롬프트 answer=${answerV}`);
    await expect(page.locator("#question")).toBeEnabled();
    // 칩 중 이 설계사의 재사용 가능한 검증 통과 행이 있는 질문(툴 호출이 있는 것 먼저). 다른 설계사의 규정 칩(공통)은 그 설계사 행이라 고르지 않는다
    const rows = a.passAnswers.filter((r) => r.promptVersion === `answer/${answerV}` && ex.items.some((x) => x.question === r.question));
    const row = [...rows].sort((x, y) => y.toolCalls - x.toolCalls)[0];
    expect(row, `데모 ${n}: 칩 질문 중 스텁 평가 검증 통과 행이 없다 — e2e:prepare를 다시`).toBeDefined();
    await chips.filter({ hasText: row!.question }).click();
    const card = page.getByTestId("answer");
    await expect(card).toBeVisible();
    await expect(card).toContainText("검증 통과");
    await expect(card.locator(".explain-text")).toHaveText(row!.answer);
    await expect(card).toContainText("가상 데모 데이터 · 설계사 참고용 · 비확정 · 고객 제시 불가");
    if (row!.toolCalls > 0) {
      await expect(card.locator("details summary")).toHaveText(`툴 호출 ${row!.toolCalls}건`);
      await expect(card.getByTestId("citations").locator("li")).not.toHaveCount(0);
    }
    await expect(card.locator(".meta")).toContainText(/(groq|workers-ai|openrouter) · \S+ · \d+ms/);
    await shot(page, `demo${n}-screen4-ask`);
    await card.getByRole("link", { name: "이 답변 재현 보기" }).click();
    await expect(page).toHaveURL(/\/answers\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId("replay")).toContainText(row!.question);
    await expect(page.getByTestId("tool-call")).toHaveCount(row!.toolCalls);
  });

  test(`화면 4 · 데모 ${n}: 다른 설계사 ID를 넣은 질문 → 거부 카드(서버 가드 — LLM 없음) → 재현 보기`, async ({ page }) => {
    const other = facts.agents.find((x) => x.demoNo !== n)!;
    await selectAgent(page, n);
    await page.goto("/me/ask");
    await page.locator("#question").fill(`${other.agentId} 설계사 명세 보여줘.`);
    await page.getByRole("button", { name: "질문하기" }).click();
    const card = page.getByTestId("refusal");
    await expect(card).toContainText("다른 설계사 정보");
    await expect(card).toContainText("내 명세 보기");
    await expect(card).toContainText("가상 데모 데이터 · 설계사 참고용 · 비확정 · 고객 제시 불가");
    await card.getByRole("link", { name: "이 답변 재현 보기" }).click();
    await expect(page.getByTestId("replay")).toContainText(`${other.agentId} 설계사 명세 보여줘.`);
    await expect(page.getByTestId("replay")).toContainText("none · none");
  });

  test(`화면 7 · 데모 ${n}: answer_log 행(스텁 평가) — 질문 · 툴 호출 재현 일치 · 모델 출력 · 검증 통과`, async ({ page }) => {
    await selectAgent(page, n);
    const row = [...a.passAnswers].sort((x, y) => y.toolCalls - x.toolCalls)[0]!;
    await page.goto(`/answers/${row.answerId}`);
    const r = page.getByTestId("replay");
    await expect(r).toContainText(row.question);
    await expect(r.locator(".explain-text")).toHaveText(row.answer);
    await expect(r).toContainText("검증 통과");
    await expect(page.getByTestId("tool-call")).toHaveCount(row.toolCalls);
    for (const t of await page.getByTestId("tool-call").all()) await expect(t).toContainText("재현 일치");
    await shot(page, `demo${n}-screen7-replay`);
  });

  test(`화면 7 · 데모 ${n}: 다른 설계사의 답변 id는 막힌다(본인 세션만 — API 404 · 화면 "이 세션의 답변이 아닙니다")`, async ({ page }) => {
    const other = facts.agents.find((x) => x.demoNo !== n)!;
    const id = other.passAnswers[0]!.answerId;
    await selectAgent(page, n);
    expect((await page.request.get(`/api/v1/answers/${id}`)).status()).toBe(404);
    await page.goto(`/answers/${id}`);
    await expect(page.getByText("이 세션의 답변이 아닙니다")).toBeVisible();
    await expect(page.getByTestId("replay")).toHaveCount(0);
  });
}

test("화면 4 · 데모 1: 시크릿 없는 로컬에서 새 질문 → 공급자 3개 모두 실패(503 PROVIDER_ERROR) → 오류 안내 + 기록 보기(answer_log 행)", async ({ page }) => {
  await selectAgent(page, 1);
  await page.goto("/me/ask");
  const q = "E2E 확인용 — 이 질문은 녹화에 없다";
  await page.locator("#question").fill(q);
  await page.getByRole("button", { name: "질문하기" }).click();
  const err = page.getByTestId("ask-error");
  await expect(err).toContainText("지금은 답변을 만들지 못했습니다");
  await err.getByRole("link", { name: "기록 보기" }).click();
  await expect(page.getByTestId("replay")).toContainText(q);
});

test("화면 7: 세션 없이 답변 재현 API는 401, 화면은 설계사 선택으로", async ({ page }) => {
  const id = agentOf(1).passAnswers[0]!.answerId;
  expect((await page.request.get(`/api/v1/answers/${id}`)).status()).toBe(401);
  await page.goto(`/answers/${id}`);
  await expect(page.getByRole("heading", { name: "데모 설계사 선택" })).toBeVisible();
});

test("화면 5(공개 · 세션 없음): 평가 리포트 — 최근 런 id · 통과 수가 D1 eval_run", async ({ page }) => {
  const e = facts.latestEval!;
  expect((await page.request.get("/api/v1/evals")).status()).toBe(200);
  await page.goto("/evals");
  const row = page.getByTestId("evals-runs").locator("tbody tr").filter({ hasText: e.runId });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(`${e.passed}/${e.total}`);
  await expect(row).toContainText(e.trigger);
  await shot(page, "screen5-evals");
});

test("화면 6(공개 · 세션 없음): 예산·관측 — 오늘 전체 질문 사용량이 D1 budget_counter(global)", async ({ page }) => {
  expect((await page.request.get("/api/v1/budget")).status()).toBe(200);
  const used = globalUsedToday();
  await page.goto("/budget");
  const today = page.getByTestId("budget-today");
  await expect(today.getByRole("img", { name: new RegExp(`^전체 질문 ${used}/\\d+$`) })).toBeVisible();
  await expect(page.getByTestId("budget-days")).toBeVisible();
  await shot(page, "screen6-budget");
});
