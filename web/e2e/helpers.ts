// E2E 공용 도우미(Phase 8 항목 3).
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

/** 증거 캡처(로컬 서버 화면 — 파일 이름에 local). E2E_CAPTURE=1일 때만 쓴다(CI·평소 실행은 저장소 파일을 바꾸지 않는다). */
export const CAPTURES = join(import.meta.dirname, "../../docs/evidence/captures");
export async function shot(page: Page, name: string): Promise<void> {
  if (process.env.E2E_CAPTURE === "1") await page.screenshot({ path: join(CAPTURES, `phase-8-local-${name}.png`), fullPage: true });
}

/**
 * 시험마다 다른 요청 IP(CF-Connecting-IP — 로컬 wrangler dev는 이 헤더를 그대로 넘긴다). /ask 분당 3회 레이트 리밋·사용자 예산이 IP 단위라
 * 한 실행 안의 시험들이 서로의 몫을 먹지 않게 한다. 문서용 IPv6 대역(2001:db8::/32), 실행마다 무작위 한 칸.
 */
const RUN = randomBytes(2).toString("hex");
let seq = 0;
export async function freshIp(page: Page): Promise<Record<string, string>> {
  seq += 1;
  const headers = { "CF-Connecting-IP": `2001:db8:${RUN}::${seq.toString(16)}` };
  await page.context().setExtraHTTPHeaders(headers);
  return headers;
}

/** 화면 1에서 데모 설계사 n을 골라 세션을 받는다(→ 화면 2 마지막 달). */
export async function selectAgent(page: Page, n: 1 | 2 | 3): Promise<void> {
  await page.goto("/");
  await page.getByTestId(`demo-agent-${n}`).click();
  await expect(page).toHaveURL(/\/me\/earnings\/\d{6}$/);
  await expect(page.getByTestId("chip-data")).toContainText(`데모 설계사 ${n}`);
}

/** 화면 4 칩 산출물(web/src/examples.json — 골든에서 생성). */
export function examples(n: 1 | 2 | 3): { agentId: string; items: { id: string; question: string }[] } {
  const data = JSON.parse(readFileSync(join(import.meta.dirname, "../src/examples.json"), "utf8")) as { agents: Record<string, { agentId: string; items: { id: string; question: string }[] }> };
  return data.agents[String(n)]!;
}

/** 지금 서버의 활성 프롬프트 버전(/me — 세션 필요). */
export async function promptVersions(page: Page): Promise<Record<string, string>> {
  const r = await page.request.get("/api/v1/me");
  expect(r.status()).toBe(200);
  return ((await r.json()) as { promptVersions: Record<string, string> }).promptVersions;
}
