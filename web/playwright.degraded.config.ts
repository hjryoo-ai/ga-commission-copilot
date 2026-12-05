// 저하 모드 E2E(PHASES Phase 8 항목 3 "예산 0으로 env 설정"): 같은 로컬 D1에 예산 상한 5개를 모두 0으로 준 시험 서버(--var — worker/wrangler.jsonc는 그대로).
// 기본 설정(playwright.config.ts) 다음에 따로 돈다 — 두 wrangler dev가 같은 로컬 D1 파일을 동시에 열지 않게. web package.json e2e가 둘을 이어 부른다.
import { defineConfig } from "@playwright/test";
import { shared, testServer } from "./playwright.config";

const PORT = 8789;
export const ZERO_BUDGET = ["BUDGET_GLOBAL", "BUDGET_USER", "BUDGET_GROQ", "BUDGET_WORKERS_AI", "BUDGET_OPENROUTER"];

export default defineConfig({
  ...shared,
  testMatch: "**/degraded.e2e.ts",
  metadata: { facts: "degraded" },
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure", actionTimeout: 15_000, navigationTimeout: 30_000 },
  webServer: testServer(
    PORT,
    ZERO_BUDGET.map((k) => `--var ${k}:0`),
  ),
});
