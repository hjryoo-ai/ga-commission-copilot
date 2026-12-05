// e2e-prepare.mjs의 형(시험이 TypeScript에서 부른다).
export const ROOT: string;
export const E2E_ENV_FILE: string;
export const STEPS: { name: string; cmd: string[]; cwd: string }[];
export function childEnv(env?: Record<string, string | undefined>): Record<string, string | undefined>;
export function ensureDevVars(path: string, rand?: () => string): "created" | "exists";
