// 설계서 v0.1.50 — eval-on-prompt-change.yml "무엇을 돌릴지" 단계(id: plan)의 run 블록을 떼어 실제 bash로 돌린다(GitHub의 shell: bash = bash --noprofile --norc -eo pipefail).
// 임시 git 저장소(기준 = main 9d79e15의 wrangler.jsonc)에 인프라 · 열화 브랜치 꼴의 커밋을 만들어 BASE_SHA · HEAD_SHA로 넘긴다. LLM 호출 없음.
// fail-closed 확인: 판정 스크립트가 없거나 · 아무것도 출력하지 않고 0으로 끝나거나 · 0이 아닌 코드로 끝나거나 · run 줄이 둘이면 run=true.
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const MAIN = readFileSync(join(import.meta.dirname, "fixtures/should-eval/wrangler-main-9d79e15.jsonc"), "utf8");
const PV_MAIN = "explain_line=v6,explain_limit=v6,explain_month=v6,answer=v3,schema_hint=v1";
const FALLBACK = "reason=판정 스크립트 실패·출력 없음 — 돌린다";

/** 워크플로에서 id: plan 단계의 `run: |` 블록(들여쓰기를 걷어 낸 본문). */
function planBlock(yml: string): string {
  const lines = yml.split("\n");
  const id = lines.findIndex((l) => /^\s*id: plan\s*$/.test(l));
  if (id < 0) throw new Error("id: plan 없음");
  let i = id + 1;
  let m: RegExpMatchArray | null = null;
  for (; i < lines.length; i++) if ((m = lines[i]!.match(/^(\s*)run: \|\s*$/))) break;
  if (!m) throw new Error("plan 단계 run: | 없음");
  const keyIndent = m[1]!.length;
  const body: string[] = [];
  for (i++; i < lines.length; i++) {
    const l = lines[i]!;
    if (l.trim() !== "" && l.length - l.trimStart().length <= keyIndent) break;
    body.push(l);
  }
  while (body.length && body.at(-1)!.trim() === "") body.pop();
  const indent = Math.min(...body.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length));
  return body.map((l) => l.slice(indent)).join("\n") + "\n";
}

const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, env: gitEnv, encoding: "utf8" }).trim();
const put = (cwd: string, path: string, text: string) => {
  mkdirSync(join(cwd, path, ".."), { recursive: true });
  writeFileSync(join(cwd, path), text);
};

let repo = "";
let block = "";
const sha = { base: "", infra: "", degraded: "" };

beforeAll(() => {
  block = planBlock(readFileSync(join(ROOT, ".github/workflows/eval-on-prompt-change.yml"), "utf8"));
  repo = mkdtempSync(join(tmpdir(), "should-eval-step-"));
  git(repo, "init", "-q");
  put(repo, "worker/wrangler.jsonc", MAIN);
  put(repo, "prompts/answer/v3.md", "---\nversion: v3\n---\nv3\n");
  put(repo, "prompts/answer/CHANGELOG.md", "# c\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "base");
  sha.base = git(repo, "rev-parse", "HEAD");
  // 인프라 브랜치 꼴: 비활성 v5 · v6 추가, CHANGELOG, 코드 — PROMPT_VERSIONS 그대로
  put(repo, "prompts/answer/v5.md", "v5\n");
  put(repo, "prompts/answer/v6.md", "v6\n");
  put(repo, "prompts/answer/CHANGELOG.md", "# c\n- v5 v6\n");
  put(repo, "worker/src/llm/answer.ts", "export {};\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "infra");
  sha.infra = git(repo, "rev-parse", "HEAD");
  // 열화 브랜치 꼴: v7 추가 + answer=v3 → v7(두 곳)
  put(repo, "prompts/answer/v7.md", "v7\n");
  put(repo, "worker/wrangler.jsonc", MAIN.replaceAll("answer=v3,", "answer=v7,"));
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "degraded");
  sha.degraded = git(repo, "rev-parse", "HEAD");
});

/** 판정 스크립트 자리(evals/scripts/should-eval.mjs)를 real · 없음 · 가짜 본문으로 두고 단계를 돌린다. */
function runStep(head: string, script: "real" | "missing" | string) {
  const target = join(repo, "evals/scripts/should-eval.mjs");
  rmSync(target, { force: true });
  mkdirSync(join(repo, "evals/scripts"), { recursive: true });
  if (script === "real") copyFileSync(join(ROOT, "evals/scripts/should-eval.mjs"), target);
  else if (script !== "missing") writeFileSync(target, script);
  const dir = mkdtempSync(join(tmpdir(), "should-eval-out-"));
  const out = join(dir, "output");
  const envFile = join(dir, "env");
  writeFileSync(out, "");
  writeFileSync(envFile, "");
  writeFileSync(join(dir, "step.sh"), block);
  const r = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", join(dir, "step.sh")], {
    cwd: repo,
    encoding: "utf8",
    env: { ...gitEnv, EVENT: "pull_request", BASE_SHA: sha.base, HEAD_SHA: head, PR: "99", SET: "", TRIGGER: "", GROQ_CALLS: "", WAI_CALLS: "", GITHUB_OUTPUT: out, GITHUB_ENV: envFile },
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, output: readFileSync(out, "utf8").trimEnd().split("\n"), env: readFileSync(envFile, "utf8") };
}

describe("plan 단계 run 블록(실제 bash -eo pipefail)", () => {
  it("블록을 떼어 냈고 bash -n을 통과한다", () => {
    expect(block).toMatch(/^if \[ "\$EVENT" = pull_request \]; then\n/);
    expect(block).toContain("node evals/scripts/should-eval.mjs");
    expect(spawnSync("bash", ["-n"], { input: block }).status).toBe(0);
  });

  it("ⓐ 정상 — 인프라 꼴(비활성 v5 · v6 추가, PROMPT_VERSIONS 같음) → run=false, 뒤 단계 값 없음", () => {
    const r = runStep(sha.infra, "real");
    expect(r.status).toBe(0);
    expect(r.output).toEqual(["run=false", expect.stringMatching(/^reason=평가 대상 구성 그대로 — PROMPT_VERSIONS 2곳 같음.*비활성 프롬프트 파일만 바뀜\(M prompts\/answer\/CHANGELOG.md · A prompts\/answer\/v5.md · A prompts\/answer\/v6.md\)/), `base_pv=${PV_MAIN}`]);
    expect(r.env).toBe("");
  });

  it("ⓐ 정상 — 열화 꼴(v7 추가 + answer=v3 → v7) → run=true, set=pr · trigger · 상한 · enforce, DAY", () => {
    const r = runStep(sha.degraded, "real");
    expect(r.status).toBe(0);
    expect(r.output).toEqual(["run=true", "reason=PROMPT_VERSIONS 바뀜(2곳 중 2곳) — 1번째 answer=v3 → answer=v7 · 2번째 answer=v3 → answer=v7", `base_pv=${PV_MAIN}`, "set=pr", "trigger=pr:99", "groq=40", "wai=0", "enforce=--enforce"]);
    expect(r.env).toMatch(/^DAY=\d{4}-\d{2}-\d{2}\n$/);
  });

  const fallback = ["run=true", FALLBACK, `base_pv=${PV_MAIN}`, "set=pr", "trigger=pr:99", "groq=40", "wai=0", "enforce=--enforce"];

  it("ⓑ 판정 스크립트 파일이 없음(node exit 1) → run=true · 옛 grep base_pv", () => {
    const r = runStep(sha.infra, "missing");
    expect(r.status).toBe(0);
    expect(r.output).toEqual(fallback);
    expect(r.stdout).toMatch(/판정 스크립트 실패\(exit 1\)/);
  });

  it("ⓒ 판정 스크립트가 아무것도 출력하지 않고 exit 0 → run=true", () => {
    const r = runStep(sha.infra, "// 가짜 — 출력 없음\n");
    expect(r.status).toBe(0);
    expect(r.output).toEqual(fallback);
    expect(r.stdout).toMatch(/판정 스크립트 실패\(exit 0\) 또는 run 줄 0개/);
  });

  it("run=false를 찍고 0이 아닌 코드로 끝남 → run=true", () => {
    expect(runStep(sha.infra, 'process.stdout.write("run=false\\nreason=x\\nbase_pv=y\\n"); process.exit(3);\n').output).toEqual(fallback);
  });

  it("run 줄이 둘(run=false 두 번) · run 값이 다른 꼴(run=False) → run=true", () => {
    expect(runStep(sha.infra, 'process.stdout.write("run=false\\nrun=false\\n");\n').output).toEqual(fallback);
    expect(runStep(sha.infra, 'process.stdout.write("run=False\\nreason=x\\n");\n').output).toEqual(fallback);
  });

  it("HEAD_SHA를 풀 수 없음(git show · diff 실패) → 스크립트가 판정 불가로 run=true", () => {
    const r = runStep("0".repeat(40), "real");
    expect(r.status).toBe(0);
    expect(r.output.slice(0, 3)).toEqual(["run=true", "reason=판정 불가 — 머리 wrangler.jsonc 없음 → 돌린다", `base_pv=${PV_MAIN}`]);
  });
});
