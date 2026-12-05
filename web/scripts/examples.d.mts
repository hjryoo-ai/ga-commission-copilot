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
export interface ExamplesReference {
  runId: string;
  promptVersions: { answer: string };
  source: string;
  fetchedAt: string;
  passed: string[];
}
export interface ExamplesFile {
  $comment: string;
  source: string;
  reference: string;
  perAgent: number;
  agents: Record<string, { agentId: string; items: { id: string; question: string }[] }>;
}
export const ROOT: string;
export const CASES: string;
export const REFERENCE: string;
export const OUT: string;
export const PER_AGENT: number;
export const BUCKET_ORDER: string[];
export const COMMON_BUCKET: string;
export function parseCases(text: string): GoldenCase[];
export function parseReference(text: string): ExamplesReference;
export function eligible(c: GoldenCase): boolean;
/** picks를 주면 설계사마다 [{id, stage}]를 채운다(1 = 유형마다 하나, 2 = 기준 런 통과 문항, 3 = v0.1.56 규칙). */
export function buildExamples(cases: readonly GoldenCase[], passed?: Iterable<string>, perAgent?: number, picks?: Record<string, { id: string; stage: 1 | 2 | 3 }[]>): ExamplesFile;
export function render(data: ExamplesFile): string;
