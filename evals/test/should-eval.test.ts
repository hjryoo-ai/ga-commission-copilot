// 설계서 v0.1.50 §6.3 — eval-on-prompt-change 실행 조건(evals/scripts/should-eval.mjs). LLM 호출 없음.
// 기준 wrangler.jsonc = main 9d79e15(answer=v3 활성) 그대로(fixtures/should-eval/wrangler-main-9d79e15.jsonc).
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { activePromptFiles, cli, decide, parseChanges, readPromptVersions, stripJsonc } from "../scripts/should-eval.mjs";

const MAIN = readFileSync(join(import.meta.dirname, "fixtures/should-eval/wrangler-main-9d79e15.jsonc"), "utf8");
const PV_MAIN = "explain_line=v6,explain_limit=v6,explain_month=v6,answer=v3,schema_hint=v1";

/** n번째(1부터) PROMPT_VERSIONS 값만 바꾼 본문. */
function withPv(text: string, nth: number, value: string): string {
  let i = 0;
  return text.replace(/"PROMPT_VERSIONS": *"[^"]*"/g, (m) => (++i === nth ? `"PROMPT_VERSIONS": "${value}"` : m));
}
const both = (text: string, from: string, to: string) => text.replaceAll(`"PROMPT_VERSIONS": "${PV_MAIN}"`, `"PROMPT_VERSIONS": "${PV_MAIN.replace(from, to)}"`);

describe("PROMPT_VERSIONS 읽기(JSONC)", () => {
  it("main 9d79e15: 두 곳 모두 읽고 주석 안의 글자는 무시한다", () => {
    expect(readPromptVersions(MAIN)).toEqual({ values: [PV_MAIN, PV_MAIN] });
    const commented = `// "PROMPT_VERSIONS": "answer=v9"\n/* "PROMPT_VERSIONS": "answer=v8" */\n${MAIN}`;
    expect(readPromptVersions(commented)).toEqual({ values: [PV_MAIN, PV_MAIN] });
  });

  it("문자열 안의 // 와 끝 쉼표(뒤에 주석이 있어도)는 JSONC 그대로 다룬다", () => {
    const s = stripJsonc('{ "a": "http://x//y", "b": [1, 2, // c\n ], /* d */ }');
    expect(JSON.parse(s!)).toEqual({ a: "http://x//y", b: [1, 2] });
  });

  it("못 읽음: 빈 본문 · 형식 오류 · PROMPT_VERSIONS 없음 · 값 형식 오류", () => {
    expect(readPromptVersions(null).error).toMatch(/없음/);
    expect(readPromptVersions("{ \"vars\": { ").error).toMatch(/형식 오류/);
    expect(readPromptVersions('{ "vars": {} }').error).toBe("PROMPT_VERSIONS 없음");
    expect(readPromptVersions(withPv(MAIN, 2, "answer=v3,schema_hint")).error).toMatch(/형식 오류\("schema_hint"/);
    expect(readPromptVersions(withPv(MAIN, 1, "")).error).toMatch(/형식 오류/);
  });

  it("활성 파일 = 모든 값의 합집합", () => {
    expect([...activePromptFiles(["answer=v3,schema_hint=v1", "answer=v7"])].sort()).toEqual(["prompts/answer/v3.md", "prompts/answer/v7.md", "prompts/schema_hint/v1.md"]);
  });

  it("git diff --name-status: 이름 변경은 두 경로, 경로만 있는 줄도 받는다", () => {
    expect(parseChanges("R087\tprompts/answer/v3.md\tprompts/answer/v3-old.md\nM\tREADME.md\nprompts/x.md\n")).toEqual([
      { status: "R087", paths: ["prompts/answer/v3.md", "prompts/answer/v3-old.md"] },
      { status: "M", paths: ["README.md"] },
      { status: "?", paths: ["prompts/x.md"] },
    ]);
  });
});

describe("판정(ⓐ PROMPT_VERSIONS 변경 · ⓑ 활성 프롬프트 파일 변경 → 돌림, 그 밖 통과, 판정 불가 → 돌림)", () => {
  const run = (headConfig: string | null, changes: string | null, baseConfig: string | null = MAIN) => decide({ baseConfig, headConfig, changes });

  it("버전만 바뀜(이미 main에 있는 파일을 켬 — 옛 조건의 구멍) → 돌림", () => {
    const r = run(both(MAIN, "answer=v3", "answer=v5"), "M\tworker/wrangler.jsonc\n");
    expect(r.run).toBe(true);
    expect(r.reason).toContain("answer=v3 → answer=v5");
    expect(r.basePv).toBe(PV_MAIN);
  });

  it("두 번째 PROMPT_VERSIONS(env.record)만 바뀜 → 돌림", () => {
    const r = run(withPv(MAIN, 2, PV_MAIN.replace("answer=v3", "answer=v6")), "M\tworker/wrangler.jsonc\n");
    expect(r).toMatchObject({ run: true });
    expect(r.reason).toMatch(/2곳 중 1곳\) — 2번째 answer=v3 → answer=v6/);
  });

  it("PROMPT_VERSIONS 개수가 바뀜 → 돌림", () => {
    const one = MAIN.replace(/"PROMPT_VERSIONS": *"[^"]*",\n(\s*"BUDGET_GLOBAL": "150",\n\s*"BUDGET_USER": "10",\n\s*"BUDGET_GROQ": "55",\n\s*"BUDGET_WORKERS_AI": "80",\n\s*"BUDGET_OPENROUTER": "15",\n\s*"AI_GATEWAY_ID": "copilot",\n\s*"TURNSTILE_SITE_KEY": "[^"]*",\n\s*\/\/)/, "$1");
    expect(readPromptVersions(one).values).toHaveLength(1);
    expect(run(one, "M\tworker/wrangler.jsonc\n").reason).toBe("PROMPT_VERSIONS 바뀜 — 값 개수 2 → 1");
  });

  it("비활성 프롬프트 파일 추가만 → 안 돌림", () => {
    const r = run(MAIN, "A\tprompts/answer/v7.md\n");
    expect(r.run).toBe(false);
    expect(r.reason).toContain("비활성 프롬프트 파일만 바뀜(A prompts/answer/v7.md)");
  });

  it("활성 파일 수정 → 돌림", () => {
    expect(run(MAIN, "M\tprompts/answer/v3.md\n")).toMatchObject({ run: true, reason: "활성 프롬프트 파일 바뀜 — M prompts/answer/v3.md" });
  });

  it("활성 파일 이름 변경(옛 경로가 활성) · 다른 파일을 활성 경로로 옮김 · 삭제 → 돌림", () => {
    expect(run(MAIN, "R100\tprompts/answer/v3.md\tprompts/answer/v3-old.md\n").run).toBe(true);
    expect(run(MAIN, "R095\tprompts/answer/draft.md\tprompts/answer/v3.md\n").run).toBe(true);
    expect(run(MAIN, "D\tprompts/answer/v3.md\n")).toMatchObject({ run: true, reason: "활성 프롬프트 파일 바뀜 — D prompts/answer/v3.md" });
  });

  it("schema_hint 활성 파일 수정 → 돌림, 설명 프롬프트(explain_line=v6) 활성 파일 수정 → 돌림", () => {
    expect(run(MAIN, "M\tprompts/schema_hint/v1.md\n").run).toBe(true);
    expect(run(MAIN, "M\tprompts/explain_line/v6.md\n").run).toBe(true);
    expect(run(MAIN, "M\tprompts/explain_line/v5.md\n").run).toBe(false);
  });

  it("CHANGELOG만 → 안 돌림", () => {
    expect(run(MAIN, "M\tprompts/answer/CHANGELOG.md\n")).toMatchObject({ run: false });
  });

  it("코드만 → 안 돌림(이유에 파일 수)", () => {
    const r = run(MAIN, "M\tworker/src/llm/answer.ts\nM\tevals/src/run.ts\n");
    expect(r.run).toBe(false);
    expect(r.reason).toMatch(/프롬프트 파일 변경 없음, 그 밖 2개 파일/);
  });

  it("PROMPT_VERSIONS를 못 읽음(머리 · 기준 · 파일 없음) → 돌림", () => {
    expect(run(withPv(MAIN, 1, "answer=v3,,schema_hint=v1"), "M\tworker/wrangler.jsonc\n")).toMatchObject({ run: true });
    expect(run(withPv(MAIN, 1, "answer=v3,,schema_hint=v1"), "M\tworker/wrangler.jsonc\n").reason).toMatch(/^판정 불가 — 머리 PROMPT_VERSIONS 형식 오류/);
    expect(run(MAIN.replace('"vars": {', '"vars": {{'), "M\tdocs/a.md\n").reason).toMatch(/^판정 불가 — 머리 JSONC 형식 오류/);
    const noBase = run(MAIN, "M\tdocs/a.md\n", null);
    expect(noBase).toMatchObject({ run: true, basePv: "" });
    expect(noBase.reason).toBe("판정 불가 — 기준 wrangler.jsonc 없음 → 돌린다");
    expect(run(null, "D\tworker/wrangler.jsonc\n").run).toBe(true);
  });

  it("바뀐 파일 목록이 없음 → 돌림", () => {
    expect(run(MAIN, null)).toMatchObject({ run: true, reason: "판정 불가 — 바뀐 파일 목록 없음 → 돌린다" });
  });

  // 실제 저장소 상태 — main 9d79e15 대비. 목록은 `git diff --name-status 9d79e15 <브랜치 끝>`의 프롬프트 쪽 그대로 + 코드 일부.
  const INFRA = [
    "M\tcontracts/api/v1/copilot-overlay.json",
    "M\tdocs/evidence/phase-6.md",
    "A\tevals/scripts/should-eval.mjs",
    "M\tevals/src/run.ts",
    "M\tprompts/answer/CHANGELOG.md",
    "A\tprompts/answer/v5.md",
    "A\tprompts/answer/v6.md",
    "M\tworker/src/llm/answer.ts",
    "M\tworker/src/llm/promptRegistry.ts",
    "M\tworker/test/ask.test.ts",
  ].join("\n");

  it("인프라 브랜치(infra/answer-runtime-v3-active): v5.md · v6.md 추가 + PROMPT_VERSIONS 같음(answer=v3) → 안 돌림", () => {
    const r = run(MAIN, INFRA);
    expect(r.run).toBe(false);
    expect(r.reason).toContain("비활성 프롬프트 파일만 바뀜(M prompts/answer/CHANGELOG.md · A prompts/answer/v5.md · A prompts/answer/v6.md)");
  });

  it("열화 브랜치(degraded/answer-v7-calc): v7.md 추가 + answer=v3 → v7(두 곳) → 돌림", () => {
    const head = both(MAIN, "answer=v3", "answer=v7");
    const r = run(head, `${INFRA}\nA\tprompts/answer/v7.md\nM\tworker/wrangler.jsonc`);
    expect(r.run).toBe(true);
    expect(r.reason).toBe("PROMPT_VERSIONS 바뀜(2곳 중 2곳) — 1번째 answer=v3 → answer=v7 · 2번째 answer=v3 → answer=v7");
  });
});

describe("CLI(워크플로가 부르는 꼴 — 러너 기본 node)", () => {
  it("파일 셋을 받아 GITHUB_OUTPUT 꼴 세 줄을 낸다", () => {
    const dir = mkdtempSync(join(tmpdir(), "should-eval-"));
    writeFileSync(join(dir, "base.jsonc"), MAIN);
    writeFileSync(join(dir, "head.jsonc"), MAIN);
    writeFileSync(join(dir, "changes.txt"), "A\tprompts/answer/v7.md\n");
    const out = execFileSync(process.execPath, [join(import.meta.dirname, "../scripts/should-eval.mjs"), join(dir, "base.jsonc"), join(dir, "head.jsonc"), join(dir, "changes.txt")], { encoding: "utf8" });
    const lines = out.trimEnd().split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("run=false");
    expect(lines[1]).toMatch(/^reason=평가 대상 구성 그대로/);
    expect(lines[2]).toBe(`base_pv=${PV_MAIN}`);
    const missing = execFileSync(process.execPath, [join(import.meta.dirname, "../scripts/should-eval.mjs"), join(dir, "base.jsonc"), join(dir, "nope.jsonc"), join(dir, "changes.txt")], { encoding: "utf8" });
    expect(missing.split("\n")[0]).toBe("run=true");
  });

  // 감독 검토 2026-12-04: 진입 판정이 import.meta.url(링크를 푼 실제 경로) === argv[1](부른 경로)이라 링크 경로로 부르면 출력 0줄 · exit 0이었다.
  it("링크가 낀 경로로 불러도 세 줄을 낸다 — 파일 링크 · 폴더 링크 · 임시 폴더에 복사(macOS /var → /private/var)", () => {
    const dir = mkdtempSync(join(tmpdir(), "should-eval-link-"));
    writeFileSync(join(dir, "base.jsonc"), MAIN);
    writeFileSync(join(dir, "head.jsonc"), MAIN);
    writeFileSync(join(dir, "changes.txt"), "A\tprompts/answer/v7.md\n");
    const real = join(import.meta.dirname, "../scripts/should-eval.mjs");
    symlinkSync(real, join(dir, "file-link.mjs"));
    symlinkSync(dirname(real), join(dir, "dir-link"));
    copyFileSync(real, join(dir, "copy.mjs"));
    for (const script of [join(dir, "file-link.mjs"), join(dir, "dir-link/should-eval.mjs"), join(dir, "copy.mjs")]) {
      const out = execFileSync(process.execPath, [script, join(dir, "base.jsonc"), join(dir, "head.jsonc"), join(dir, "changes.txt")], { encoding: "utf8" });
      expect(out.trimEnd().split("\n"), script).toEqual(["run=false", expect.stringMatching(/^reason=평가 대상 구성 그대로/), `base_pv=${PV_MAIN}`]);
    }
  });

  it("인자 부족 → run=true 세 줄 · exit 0(사용법은 stderr)", () => {
    const real = join(import.meta.dirname, "../scripts/should-eval.mjs");
    const r = spawnSync(process.execPath, [real], { encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(r.stdout.trimEnd().split("\n")).toEqual(["run=true", "reason=판정 불가 — 인자 부족(기준 wrangler.jsonc · 머리 wrangler.jsonc · 바뀐 파일 목록) → 돌린다", "base_pv="]);
    expect(r.stderr).toMatch(/^사용:/);
  });

  it("cli(): 인자 부족 · 읽을 수 없는 파일(셋 다 · 목록만) → run=true, 기준을 읽었으면 base_pv는 그 값", () => {
    const dir = mkdtempSync(join(tmpdir(), "should-eval-cli-"));
    writeFileSync(join(dir, "base.jsonc"), MAIN);
    expect(cli([])).toBe("run=true\nreason=판정 불가 — 인자 부족(기준 wrangler.jsonc · 머리 wrangler.jsonc · 바뀐 파일 목록) → 돌린다\nbase_pv=\n");
    expect(cli([join(dir, "base.jsonc")])).toMatch(new RegExp(`^run=true\\nreason=판정 불가 — 인자 부족.*\\nbase_pv=${PV_MAIN}\\n$`));
    expect(cli([join(dir, "x"), join(dir, "y"), join(dir, "z")])).toBe("run=true\nreason=판정 불가 — 기준 wrangler.jsonc 없음 → 돌린다\nbase_pv=\n");
    expect(cli([join(dir, "base.jsonc"), join(dir, "base.jsonc"), join(dir, "z")])).toBe(`run=true\nreason=판정 불가 — 바뀐 파일 목록 없음 → 돌린다\nbase_pv=${PV_MAIN}\n`);
    expect(cli([dir, dir, dir]).split("\n")[0]).toBe("run=true"); // 폴더 — 읽기 실패
  });
});
