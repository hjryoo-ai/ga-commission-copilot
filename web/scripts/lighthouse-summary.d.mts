// lighthouse-summary.mjs의 형(시험이 TypeScript에서 부른다).
export interface Summary {
  url: string;
  fetchTime: string;
  version: string;
  formFactor: string;
  throttling: string;
  scores: Record<string, number | null>;
  metrics: Record<string, string>;
}
export const CATEGORIES: [string, string][];
export const METRICS: [string, string, string][];
export function metricText(numericValue: unknown, unit: string): string;
export function summarize(lhr: unknown): Summary;
export function render(rows: readonly Summary[]): string;
