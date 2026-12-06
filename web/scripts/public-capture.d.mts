// public-capture.mjs의 형(시험이 TypeScript에서 순수 함수만 부른다 — Playwright는 실행할 때만 싣는다).
export interface CaptureOptions {
  base: string;
  out: string;
  ask: boolean;
  paceMs: number;
}
export interface CaptureRow {
  screen: string;
  agent: string;
  checked: string;
  result: "통과" | "실패" | "사람 작업";
  file: string;
}
export interface CaptureMeta {
  base: string;
  startedAt: string;
  endedAt: string;
  browser: string;
  device: string;
  ask: boolean;
  askPosts: number;
  apiRequests: number;
  paceMs: number;
}
export const CHIPS_FILE: string;
export const REFERENCE_FILE: string;
export const ERROR_TEXT: string;
export function won(n: number): string;
export function parseArgs(argv: readonly string[]): CaptureOptions;
export function pickAskChip(
  chips: { agents: Record<string, { items: { id: string; question: string }[] }> },
  reference: { runs: { passed: string[] }[] },
  demoNo?: number,
): { id: string; question: string } | null;
export function renderMarkdown(meta: CaptureMeta, rows: readonly CaptureRow[]): string;
