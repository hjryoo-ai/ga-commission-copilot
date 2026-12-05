// bundle-size.mjs의 형(시험이 TypeScript에서 부른다).
export interface Measured {
  files: { path: string; raw: number; gzip: number }[];
  total: number;
  initial: number;
  ignored: string[];
  limit: number;
  ok: boolean;
}
export const LIMIT_BYTES: number;
export const COUNTED: string[];
export const DIST: string;
export function gzipSize(buf: Uint8Array): number;
export function initialAssets(html: string): string[];
export function measure(dist?: string, limit?: number): Measured;
export function report(m: Measured): string;
