import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { childEnv, E2E_ENV_FILE, ensureDevVars, STEPS } from "../scripts/e2e-prepare.mjs";

// PHASES Phase 8 항목 3: E2E 로컬 D1 준비(pnpm run e2e:prepare). 실제 단계는 돌리지 않는다 — 순서·비밀 파일 규칙·자식 환경만.
describe("e2e:prepare", () => {
  it("순서: projection-java 빌드 → 마이그레이션 → 스트림 → 설명 → 사규집 → 시뮬레이션 스텁 → 스텁 평가 런, 전부 --local(원격 없음)", () => {
    expect(STEPS.map((s) => s.cmd.join(" "))).toEqual([
      "pnpm run build:replay",
      "pnpm --dir worker exec wrangler d1 migrations apply copilot --local",
      "pnpm run load:d1 -- --local",
      "pnpm run load:d1 -- --local --explain",
      "pnpm run load:d1 -- --local --rulebook",
      "pnpm run load:d1 -- --local --sim-stub",
      "pnpm run eval -- --stub --set all --trigger manual",
    ]);
    for (const s of STEPS) {
      expect(s.cmd.join(" ")).not.toMatch(/--remote|--live|deploy/);
    }
  });

  it("비밀 파일은 .dev.vars가 아니라 .dev.vars.e2e(시험 서버가 --env-file로 이것만 읽는다)", () => {
    expect(E2E_ENV_FILE).toBe(".dev.vars.e2e");
    const cfg = readFileSync(join(import.meta.dirname, "../playwright.config.ts"), "utf8");
    expect(cfg).toContain("--env-file ${E2E_ENV_FILE}");
  });

  it("없으면 SESSION_SECRET·POLICY_KEY_SECRET(서로 다른 무작위)으로 만들고 0600 · 있으면 열지도 덮어쓰지도 않는다", () => {
    const dir = mkdtempSync(join(tmpdir(), "e2e-prepare-"));
    const p = join(dir, ".dev.vars.e2e");
    let n = 0;
    expect(ensureDevVars(p, () => `v${++n}`)).toBe("created");
    const body = readFileSync(p, "utf8");
    expect(body).toMatch(/^SESSION_SECRET=v1$/m);
    expect(body).toMatch(/^POLICY_KEY_SECRET=v2$/m);
    expect(body).not.toMatch(/GROQ|OPENROUTER|TURNSTILE/);
    expect(statSync(p).mode & 0o777).toBe(0o600);
    writeFileSync(p, "KEEP=1\n");
    expect(ensureDevVars(p, () => "x")).toBe("exists");
    expect(readFileSync(p, "utf8")).toBe("KEEP=1\n");
  });

  it("기본 생성 값은 32바이트 hex, 두 값이 다르다", () => {
    const p = join(mkdtempSync(join(tmpdir(), "e2e-prepare-")), "v");
    ensureDevVars(p);
    const [s, k] = ["SESSION_SECRET", "POLICY_KEY_SECRET"].map((key) => readFileSync(p, "utf8").match(new RegExp(`^${key}=([0-9a-f]+)$`, "m"))?.[1]);
    expect(s).toMatch(/^[0-9a-f]{64}$/);
    expect(k).toMatch(/^[0-9a-f]{64}$/);
    expect(s).not.toBe(k);
    expect(existsSync(p)).toBe(true);
  });

  it("자식 환경: Cloudflare 자격 증명을 빼고 wrangler 원격 측정을 끈다", () => {
    const env = childEnv({ PATH: "/bin", CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ACCOUNT_ID: "a" });
    expect(env.CLOUDFLARE_API_TOKEN).toBeUndefined();
    expect(env.CLOUDFLARE_ACCOUNT_ID).toBeUndefined();
    expect(env.WRANGLER_SEND_METRICS).toBe("false");
    expect(env.PATH).toBe("/bin");
  });
});
