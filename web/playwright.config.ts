// Playwright E2E(Phase 2 항목 6 → Phase 8 항목 3: 화면 7개 × 데모 설계사 3명). wrangler dev --local(로컬 D1 + web/dist 정적 자산)을 띄워 같은 출처로 돈다.
// 사용: pnpm run e2e:prepare(저장소 루트 — 로컬 D1 준비) → pnpm --filter @copilot/web run e2e(vite build → 이 설정 → 저하 모드 설정 playwright.degraded.config.ts).
// 시험 서버는 원격·시크릿 없이: --local(원격 바인딩 끔 — AI·Vectorize는 "not supported"), --env-file .dev.vars.e2e(시험용 SESSION_SECRET·POLICY_KEY_SECRET만 —
// wrangler는 --env-file이 있으면 worker/.dev.vars를 읽지 않으므로 개발자의 실키가 시험 서버에 들어가지 않는다), Cloudflare 자격 증명 비움, 원격 측정 끔.
// 시간 제한은 명시한다 — GitHub 러너는 로컬보다 7~8배 느리다(2026-12-05 실측).
import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";
import { E2E_ENV_FILE } from "./scripts/e2e-prepare.mjs";

const CI = Boolean(process.env.CI);

/** wrangler dev --local 시험 서버 하나(port, 덧붙일 --var 등). */
export function testServer(port: number, extra: readonly string[] = []): NonNullable<PlaywrightTestConfig["webServer"]> {
  return {
    // cwd = worker: `pnpm --dir ../worker exec … --env-file`이면 pnpm이 --env-file을 node 옵션으로 먹는다(2026-12-05 확인 — "node: .dev.vars.e2e: not found")
    command: [`pnpm exec wrangler dev --port ${port} --local --env-file ${E2E_ENV_FILE}`, ...extra].join(" "),
    cwd: "../worker",
    url: `http://localhost:${port}/api/v1/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: { WRANGLER_SEND_METRICS: "false", CLOUDFLARE_API_TOKEN: "", CLOUDFLARE_ACCOUNT_ID: "", NO_COLOR: "1" },
    // 서버 로그(구조화 운영 로그가 stderr로 나온다)는 CI·E2E_SERVER_LOG=1일 때만 보인다 — 로컬 증거 로그가 시험 결과만 담게
    stdout: "ignore",
    stderr: CI || process.env.E2E_SERVER_LOG === "1" ? "pipe" : "ignore",
  };
}

/** 두 설정(기본 · 저하 모드)이 같이 쓰는 값. */
export const shared = {
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  globalSetup: "./e2e/global-setup.ts",
  reporter: CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : [["list"]],
  projects: [{ name: "mobile-chromium", use: { ...devices["Pixel 7"] } }],
} satisfies PlaywrightTestConfig;

const PORT = 8788;

export default defineConfig({
  ...shared,
  testMatch: "**/*.e2e.ts",
  testIgnore: "**/degraded.e2e.ts",
  metadata: { facts: "main" },
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure", actionTimeout: 15_000, navigationTimeout: 30_000 },
  webServer: testServer(PORT),
});
