// Playwright globalSetup(시험 서버가 뜬 뒤 한 번): 로컬 D1에서 대조 사실을 읽어 e2e/.facts.<프로젝트>.json에 쓴다.
// 준비가 안 됐으면(활성 스트림 · 평가 런 · 스텁 평가 답 없음) 시험을 돌리지 않고 이유를 찍는다 — pnpm run e2e:prepare.
import type { FullConfig } from "@playwright/test";
import { loadFacts, writeFacts } from "./local-d1";

export default function globalSetup(config: FullConfig): void {
  const name = String(config.metadata.facts ?? "main");
  const f = loadFacts();
  if (!f.latestEval) throw new Error("로컬 D1에 eval_run이 없다(화면 5) — 먼저 pnpm run e2e:prepare");
  for (const a of f.agents) {
    if (a.passAnswers.length === 0) throw new Error(`데모 설계사 ${a.demoNo}: 24시간 안 스텁 평가 답(검증 통과) 없음(화면 4·7) — pnpm run e2e:prepare를 다시`);
  }
  writeFacts(name, f);
}
