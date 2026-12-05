// examples.mjs의 형(시험이 TypeScript에서 부른다 — 스크립트는 node로 바로 돌아야 해서 .mjs, evals/scripts/should-eval.d.mts와 같은 방식).
export interface GoldenCase {
  id: string;
  demoAgent: number;
  agentId: string;
  bucket: string;
  question: string;
  expectRefusal: boolean;
  misleading: boolean;
}
export interface ExamplesFile {
  $comment: string;
  source: string;
  perAgent: number;
  agents: Record<string, { agentId: string; items: { id: string; question: string }[] }>;
}
export const ROOT: string;
export const CASES: string;
export const OUT: string;
export const PER_AGENT: number;
export const BUCKET_ORDER: string[];
export const COMMON_BUCKET: string;
export function parseCases(text: string): GoldenCase[];
export function eligible(c: GoldenCase): boolean;
export function buildExamples(cases: readonly GoldenCase[], perAgent?: number): ExamplesFile;
export function render(data: ExamplesFile): string;
