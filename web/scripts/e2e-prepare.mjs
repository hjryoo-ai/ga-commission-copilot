// E2E용 로컬 D1 준비(PHASES Phase 8 항목 3, 설계서 v0.1.13 §12 Phase 8 Playwright CI). 원격·시크릿·LLM 호출 없음.
//   pnpm run e2e:prepare            (저장소 루트) — CI job e2e와 로컬이 같은 명령
// 순서: projection-java installDist → D1 마이그레이션(--local) → 스트림 적재(load:d1 — 리플레이 포함) → 설명 → 사규집 청크 → 시뮬레이션 스텁
//       → 화면 5·7용 스텁 평가 런(evals --stub: VCR 재생, 로컬 D1 eval_run·answer_log에 쓴다) → worker/.dev.vars.e2e(없을 때만).
// 시험 서버는 `wrangler dev --local --env-file .dev.vars.e2e`로 이 파일만 읽는다 — wrangler는 --env-file이 있으면 .dev.vars를 읽지 않는다.
// 그래서 개발자의 worker/.dev.vars(GROQ_API_KEY 등 실키가 있을 수 있다)는 시험 서버에 들어가지 않고(키가 있으면 /ask가 실호출한다),
// 이 스크립트는 그 파일을 읽지도 만들지도 않는다. .dev.vars.e2e도 이미 있으면 열지 않는다(존재 여부만). 새로 만들 때 값은 무작위이고 출력하지 않는다.
// 자식 프로세스에서 CLOUDFLARE_API_TOKEN·CLOUDFLARE_ACCOUNT_ID를 빼고 wrangler 원격 측정도 끈다 — 모든 명령이 --local이지만 한 번 더 막는다.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "../..");

/** 실행 단계(이름 · 명령 · 작업 디렉터리). 시험이 순서를 본다. */
export const STEPS = [
  { name: "projection-java installDist", cmd: ["pnpm", "run", "build:replay"], cwd: "." },
  { name: "D1 마이그레이션(--local)", cmd: ["pnpm", "--dir", "worker", "exec", "wrangler", "d1", "migrations", "apply", "copilot", "--local"], cwd: "." },
  { name: "스트림 적재(load:d1 --local — projection-java 리플레이 포함)", cmd: ["pnpm", "run", "load:d1", "--", "--local"], cwd: "gen" },
  { name: "설명 적재(--explain)", cmd: ["pnpm", "run", "load:d1", "--", "--local", "--explain"], cwd: "gen" },
  { name: "사규집 청크 적재(--rulebook)", cmd: ["pnpm", "run", "load:d1", "--", "--local", "--rulebook"], cwd: "gen" },
  { name: "시뮬레이션 스텁 적재(--sim-stub)", cmd: ["pnpm", "run", "load:d1", "--", "--local", "--sim-stub"], cwd: "gen" },
  { name: "스텁 평가 런(evals --stub — VCR 재생, LLM 0)", cmd: ["pnpm", "run", "eval", "--", "--stub", "--set", "all", "--trigger", "manual"], cwd: "evals" },
];

/** 자식 프로세스 환경 — Cloudflare 자격 증명을 빼고 원격 측정을 끈다. */
export function childEnv(env = process.env) {
  const out = { ...env, WRANGLER_SEND_METRICS: "false", NO_COLOR: "1" };
  delete out.CLOUDFLARE_API_TOKEN;
  delete out.CLOUDFLARE_ACCOUNT_ID;
  return out;
}

/** 시험 서버가 읽는 비밀 파일(worker 기준 상대 경로 — playwright.config.ts의 --env-file과 같은 값). */
export const E2E_ENV_FILE = ".dev.vars.e2e";

/**
 * path(worker/.dev.vars.e2e)가 없을 때만 시험용 SESSION_SECRET·POLICY_KEY_SECRET(각 32바이트 무작위 hex, 서로 다른 값)으로 만든다.
 * 있으면 열지 않는다. 'wx'(배타 생성)라 그 사이에 생긴 파일도 덮어쓰지 않는다. 값은 돌려주지 않는다.
 * @returns {"created" | "exists"}
 */
export function ensureDevVars(path, rand = () => randomBytes(32).toString("hex")) {
  if (existsSync(path)) return "exists";
  const body = `# e2e:prepare가 만든 시험용 값(로컬 E2E 서버 전용 — 커밋하지 않는다, .gitignore의 .dev.vars.*)\nSESSION_SECRET=${rand()}\nPOLICY_KEY_SECRET=${rand()}\n`;
  try {
    writeFileSync(path, body, { flag: "wx", mode: 0o600 });
  } catch (e) {
    if (e && e.code === "EEXIST") return "exists";
    throw e;
  }
  return "created";
}

function main() {
  const env = childEnv();
  for (const [i, s] of STEPS.entries()) {
    const t0 = Date.now();
    console.log(`[e2e:prepare] ${i + 1}/${STEPS.length + 1} ${s.name}`);
    const r = spawnSync(s.cmd[0], s.cmd.slice(1), { cwd: join(ROOT, s.cwd), env, stdio: "inherit" });
    if (r.status !== 0) {
      console.error(`[e2e:prepare] 실패: ${s.name} (exit ${r.status ?? r.signal})`);
      process.exit(1);
    }
    console.log(`[e2e:prepare]   ok ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  const state = ensureDevVars(join(ROOT, "worker", E2E_ENV_FILE));
  console.log(`[e2e:prepare] ${STEPS.length + 1}/${STEPS.length + 1} worker/${E2E_ENV_FILE}: ${state === "created" ? "새로 만듦(SESSION_SECRET·POLICY_KEY_SECRET 무작위 — 값은 출력하지 않는다)" : "이미 있음 — 열지 않고 그대로 둔다"}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
