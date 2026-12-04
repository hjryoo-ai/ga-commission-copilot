// 설계서 v0.1.50 §6.3 — eval-on-prompt-change가 PR에서 실호출 평가를 돌릴지 정한다("평가 대상 구성이 바뀌었나").
//   ⓐ 기준과 머리의 PROMPT_VERSIONS(worker/wrangler.jsonc 안의 모든 값 — 지금 두 곳)를 순서대로 비교해 하나라도 다르면 돌린다.
//   ⓑ 머리에서 활성인 프롬프트 파일(prompts/<이름>/<버전>.md 중 머리 PROMPT_VERSIONS 값들의 합집합)이 추가·수정·삭제·이름 변경됐으면 돌린다.
//   그 밖(비활성 프롬프트 파일 추가, CHANGELOG, 코드만)은 돌리지 않는다 — 비활성 파일은 그 버전을 켜는 PR(ⓐ)에서 평가된다.
//   판정을 못 하면(wrangler.jsonc가 없음·JSONC 형식 오류·PROMPT_VERSIONS 없음·값 형식 오류, 바뀐 파일 목록 없음, 인자 부족, 판정 중 예외) 돌린다(안전한 쪽).
//   이 스크립트가 실패하거나 출력이 없을 때도 돌린다 — 그건 워크플로 쪽이 맡는다(run=false는 정상 종료 + run=false 한 줄일 때만).
// 워크플로의 "무엇을 돌릴지" 단계는 setup-node 전에 돈다 — 러너 기본 node로 돌게 의존성 없는 순수 ESM(TypeScript 문법 없음).
// 사용: node evals/scripts/should-eval.mjs <기준 wrangler.jsonc> <머리 wrangler.jsonc> <바뀐 파일 목록(git diff --name-status BASE HEAD 출력)>
// 출력(stdout, GITHUB_OUTPUT 꼴): run=true|false · reason=<한 줄> · base_pv=<기준의 첫 PROMPT_VERSIONS — 옛 단계의 grep | head -1과 같은 값>
import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ENTRY = /^[a-z][a-z0-9_]*=v[0-9]+$/;

/** JSONC → JSON 텍스트: 문자열 밖의 // · /* *\/ 주석과 끝 쉼표를 뺀다. 닫히지 않은 문자열·주석은 null. */
export function stripJsonc(text) {
  let out = "";
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < n && text[j] !== '"') {
        if (text[j] === "\\") j++;
        if (text[j] === "\n") return null;
        j++;
      }
      if (j >= n) return null;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < n && text[i] !== "\n") i++;
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return null;
      i = end + 2;
    } else if (ch === ",") {
      let j = i + 1;
      while (j < n && /\s/.test(text[j])) j++;
      // 끝 쉼표 뒤에 주석이 올 수 있다 — 주석을 건너뛰고 닫는 괄호인지 본다
      let k = j;
      for (;;) {
        if (text[k] === "/" && text[k + 1] === "/") {
          while (k < n && text[k] !== "\n") k++;
        } else if (text[k] === "/" && text[k + 1] === "*") {
          const end = text.indexOf("*/", k + 2);
          if (end < 0) return null;
          k = end + 2;
        } else break;
        while (k < n && /\s/.test(text[k])) k++;
      }
      if (text[k] !== "}" && text[k] !== "]") out += ch;
      i++;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

/** 객체 안 모든 PROMPT_VERSIONS 값(문서 순서 — 깊이 우선). */
function collect(node, acc) {
  if (Array.isArray(node)) {
    for (const x of node) collect(x, acc);
  } else if (node !== null && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "PROMPT_VERSIONS") acc.push(v);
      else collect(v, acc);
    }
  }
  return acc;
}

/**
 * wrangler.jsonc 본문 → PROMPT_VERSIONS 값 목록. 판정 불가면 { error }.
 * @param {string | null | undefined} text
 */
export function readPromptVersions(text) {
  if (text === null || text === undefined || text.trim() === "") return { error: "wrangler.jsonc 없음" };
  const json = stripJsonc(text);
  if (json === null) return { error: "JSONC 형식 오류(닫히지 않은 문자열·주석)" };
  let doc;
  try {
    doc = JSON.parse(json);
  } catch (e) {
    return { error: `JSONC 형식 오류(${e instanceof Error ? e.message.split("\n")[0] : String(e)})` };
  }
  const values = collect(doc, []);
  if (values.length === 0) return { error: "PROMPT_VERSIONS 없음" };
  for (const v of values) {
    if (typeof v !== "string") return { error: `PROMPT_VERSIONS 값이 문자열이 아님(${JSON.stringify(v)})` };
    const entries = v.split(",").map((e) => e.trim());
    const bad = entries.find((e) => !ENTRY.test(e));
    if (bad !== undefined) return { error: `PROMPT_VERSIONS 형식 오류("${bad}" — 이름=v<N>)` };
  }
  return { values };
}

/** 활성 프롬프트 파일 경로(prompts/<이름>/<버전>.md) — 모든 PROMPT_VERSIONS 값의 합집합. */
export function activePromptFiles(values) {
  const files = new Set();
  for (const v of values) {
    for (const e of v.split(",")) {
      const [name, version] = e.trim().split("=");
      files.add(`prompts/${name}/${version}.md`);
    }
  }
  return files;
}

/**
 * 바뀐 파일 목록. `git diff --name-status` 꼴(상태\t경로, 이름 변경·복사는 상태\t옛 경로\t새 경로)과 경로만 있는 줄을 받는다.
 * @param {string} text
 * @returns {{ status: string, paths: string[] }[]}
 */
export function parseChanges(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line === "") continue;
    const parts = line.split("\t");
    if (parts.length >= 2 && /^[ACDMRTUXB][0-9]*$/.test(parts[0])) out.push({ status: parts[0], paths: parts.slice(1) });
    else out.push({ status: "?", paths: [line] });
  }
  return out;
}

/**
 * 판정.
 * @param {{ baseConfig: string | null, headConfig: string | null, changes: string | null }} input
 * @returns {{ run: boolean, reason: string, basePv: string }}
 */
export function decide({ baseConfig, headConfig, changes }) {
  const base = readPromptVersions(baseConfig);
  const head = readPromptVersions(headConfig);
  const basePv = base.values ? base.values[0] : firstByGrep(baseConfig);
  if (base.error) return { run: true, reason: `판정 불가 — 기준 ${base.error} → 돌린다`, basePv };
  if (head.error) return { run: true, reason: `판정 불가 — 머리 ${head.error} → 돌린다`, basePv };
  const bv = base.values;
  const hv = head.values;
  if (bv.length !== hv.length) return { run: true, reason: `PROMPT_VERSIONS 바뀜 — 값 개수 ${bv.length} → ${hv.length}`, basePv };
  const diffs = [];
  for (let i = 0; i < bv.length; i++) if (bv[i] !== hv[i]) diffs.push(`${i + 1}번째 ${entryDiff(bv[i], hv[i])}`);
  if (diffs.length > 0) return { run: true, reason: `PROMPT_VERSIONS 바뀜(${bv.length}곳 중 ${diffs.length}곳) — ${diffs.join(" · ")}`, basePv };
  if (changes === null || changes === undefined) return { run: true, reason: "판정 불가 — 바뀐 파일 목록 없음 → 돌린다", basePv };
  const active = activePromptFiles(hv);
  const list = parseChanges(changes);
  const hit = list.filter((c) => c.paths.some((p) => active.has(p)));
  if (hit.length > 0) return { run: true, reason: `활성 프롬프트 파일 바뀜 — ${hit.map(fmt).join(" · ")}`, basePv };
  const promptChanges = list.filter((c) => c.paths.some((p) => p.startsWith("prompts/")));
  const rest = list.length - promptChanges.length;
  const what = promptChanges.length > 0 ? `비활성 프롬프트 파일만 바뀜(${promptChanges.map(fmt).join(" · ")})` : "프롬프트 파일 변경 없음";
  return { run: false, reason: `평가 대상 구성 그대로 — PROMPT_VERSIONS ${bv.length}곳 같음(${hv[0]}), ${what}, 그 밖 ${rest}개 파일 → 평가하지 않고 통과`, basePv };
}

function fmt(c) {
  return `${c.status} ${c.paths.join(" → ")}`;
}

/** "a=v1,b=v2" 두 값의 다른 항목만. 항목 수·순서가 다르면 통째로. */
function entryDiff(a, b) {
  const ea = a.split(",").map((e) => e.trim());
  const eb = b.split(",").map((e) => e.trim());
  if (ea.length !== eb.length) return `${a} → ${b}`;
  const d = [];
  for (let i = 0; i < ea.length; i++) if (ea[i] !== eb[i]) d.push(`${ea[i]} → ${eb[i]}`);
  return d.join(", ");
}

/** 판정 불가일 때도 base_pv는 옛 단계(grep -o … | head -1)와 같은 값을 낸다. */
function firstByGrep(text) {
  if (!text) return "";
  const m = text.match(/"PROMPT_VERSIONS": *"([^"]*)"/);
  return m ? m[1] : "";
}

function readOrNull(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

/** GITHUB_OUTPUT 꼴 세 줄. */
function format(r) {
  const oneLine = (s) => String(s).replace(/[\r\n]+/g, " ");
  return `run=${r.run}\nreason=${oneLine(r.reason)}\nbase_pv=${oneLine(r.basePv)}\n`;
}

/**
 * CLI 본체 — 인자 셋(기준·머리 wrangler.jsonc, 바뀐 파일 목록 경로) → 출력 세 줄. 예외를 던지지 않는다:
 * 인자 부족·판정 중 예외는 run=true(판정 불가는 돌린다 — 설계서 v0.1.50). 읽을 수 없는 파일은 decide가 판정 불가로 본다.
 * @param {readonly string[]} args
 * @returns {string}
 */
export function cli(args) {
  let basePv = "";
  try {
    const [basePath, headPath, changesPath] = args;
    const baseConfig = basePath ? readOrNull(basePath) : null;
    basePv = firstByGrep(baseConfig);
    if (!basePath || !headPath || !changesPath) return format({ run: true, reason: "판정 불가 — 인자 부족(기준 wrangler.jsonc · 머리 wrangler.jsonc · 바뀐 파일 목록) → 돌린다", basePv });
    return format(decide({ baseConfig, headConfig: readOrNull(headPath), changes: readOrNull(changesPath) }));
  } catch (e) {
    return format({ run: true, reason: `판정 불가 — 판정 중 예외(${e instanceof Error ? e.message : String(e)}) → 돌린다`, basePv });
  }
}

/** 두 경로가 같은 파일인가 — 심볼릭 링크(macOS /var → /private/var 등)를 풀어 비교한다. 풀 수 없으면 절대 경로끼리. */
function samePath(a, b) {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return resolve(a) === resolve(b);
  }
}

// 직접 실행일 때만 CLI(시험은 import한다). import.meta.url은 링크를 푼 실제 경로이고 argv[1]은 부른 경로 그대로라 둘 다 풀어서 비교한다.
// 출력을 냈으면 늘 exit 0 — 판정 불가도 run=true 세 줄로 알린다. 0이 아닌 종료(문법 오류·node 없음 등)와 출력 없음은 워크플로가 run=true로 받는다.
if (process.argv[1] !== undefined && samePath(process.argv[1], fileURLToPath(import.meta.url))) {
  if (process.argv.length < 5) console.error("사용: node evals/scripts/should-eval.mjs <기준 wrangler.jsonc> <머리 wrangler.jsonc> <git diff --name-status 출력>");
  process.stdout.write(cli(process.argv.slice(2)));
}
