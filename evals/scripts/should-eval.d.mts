// should-eval.mjs의 형(시험이 TypeScript에서 부른다 — 스크립트는 setup-node 전에 러너 기본 node로 돌아야 해서 .mjs).
export function stripJsonc(text: string): string | null;
export function readPromptVersions(text: string | null | undefined): { values: string[]; error?: undefined } | { error: string; values?: undefined };
export function activePromptFiles(values: readonly string[]): Set<string>;
export function parseChanges(text: string): { status: string; paths: string[] }[];
export function cli(args: readonly string[]): string;
export function decide(input: { baseConfig: string | null; headConfig: string | null; changes: string | null }): { run: boolean; reason: string; basePv: string };
