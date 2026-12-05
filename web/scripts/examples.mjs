// 화면 4 예시 질문 칩(설계서 §8-4 v0.1.57, PHASES Phase 8 항목 2): 골든(evals/cases.jsonl — 읽기만)과 기준 런 통과 목록(web/scripts/examples.reference.json)에서
// 데모 설계사마다 6개를 뽑아 web/src/examples.json으로 쓴다. web은 evals를 import하지 않는다 — 이 스크립트가 파일로 읽고, 화면은 산출물 JSON만 읽는다.
//   node web/scripts/examples.mjs           산출물을 다시 쓴다
//   node web/scripts/examples.mjs --check   산출물이 지금 골든 + 참조 파일로 만든 것과 같은지만(다르면 exit 1)
// 규칙(v0.1.57 — v0.1.56 규칙으로 고른 18개 중 관문 기준 런 통과가 4개뿐이라 보완):
//   0. 후보 = 거부를 기대하지 않고(expectRefusal false) 오답 유도가 아닌(misleading false) 문항. 거부·오답 유도 문항은 입력창에 직접 써 볼 수 있다.
//   1. 1차 — 그 설계사(demoAgent) 후보에서 유형(bucket) line → limit → deferral → rule마다 하나: 같은 유형 안에서는 기준 런 통과 문항 먼저(골든 순서),
//      없으면 골든 순서의 첫 문항(통과하지 못한 문항이어도 그 설계사의 대표 유형은 하나씩 보인다).
//   2. 2차 — 남은 자리를 기준 런 통과 문항으로: 그 설계사 후보 먼저(골든 순서), 다음 다른 설계사의 규정 문항(bucket rule — 설계사 데이터와 무관, 공통, 골든 순서).
//   3. 3차 — 그래도 6개가 안 되면 v0.1.56 규칙: 그 설계사 후보를 유형 순으로 한 바퀴씩(유형 안은 골든 순서) → 다른 설계사의 규정 문항(골든 순서).
//      그래도 모자라면 지어내지 않고 실패한다. 참조 목록이 비면(새 프롬프트 버전 직후) 1차 = 유형마다 골든 첫 문항, 2차 = 없음, 3차가 채워 v0.1.56 결과와 같다.
//   4. 화면에 보이는 순서는 골든 순서.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "../..");
export const CASES = join(ROOT, "evals/cases.jsonl");
export const REFERENCE = join(ROOT, "web/scripts/examples.reference.json");
export const OUT = join(ROOT, "web/src/examples.json");
export const PER_AGENT = 6;
export const BUCKET_ORDER = ["line", "limit", "deferral", "rule"];
/** 설계사와 무관한 규정 문항(다른 설계사 칩을 채울 수 있다). */
export const COMMON_BUCKET = "rule";

export const parseCases = (text) =>
  text
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l) => JSON.parse(l));

/** 참조 파일(기준 런 통과 목록). 모양이 틀리면 던진다. */
export function parseReference(text) {
  const r = JSON.parse(text);
  if (typeof r.runId !== "string" || typeof r.source !== "string" || typeof r.fetchedAt !== "string" || typeof r.promptVersions?.answer !== "string") throw new Error("examples.reference.json: runId · promptVersions.answer · source · fetchedAt가 필요하다");
  if (!Array.isArray(r.passed) || !r.passed.every((x) => typeof x === "string")) throw new Error("examples.reference.json: passed는 문항 id 배열");
  return r;
}

export const eligible = (c) => c.expectRefusal === false && c.misleading === false;

/**
 * 골든 + 통과 목록 → { agents: { "<demoNo>": { agentId, items: [{id, question}] } } }. 모자라면 던진다(건수를 메시지에).
 * passed: 기준 런 통과 문항 id(배열 · Set). 골든에 없는 id가 있으면 던진다(참조 파일이 다른 골든에서 왔다는 뜻).
 * picks(선택): 설계사마다 [{id, stage: 1|2|3}]를 채운다(시험이 2차 자리를 본다).
 */
export function buildExamples(cases, passed = [], perAgent = PER_AGENT, picks = undefined) {
  const pass = new Set(passed);
  const unknown = [...pass].filter((id) => !cases.some((c) => c.id === id));
  if (unknown.length > 0) throw new Error(`참조 통과 목록에 골든에 없는 id: ${unknown.join(",")}`);
  const demos = [...new Set(cases.map((c) => c.demoAgent))].sort((a, b) => a - b);
  const agents = {};
  for (const demo of demos) {
    const agentIds = [...new Set(cases.filter((c) => c.demoAgent === demo).map((c) => c.agentId))];
    if (agentIds.length !== 1) throw new Error(`데모 설계사 ${demo}의 agentId가 하나가 아니다: ${agentIds.join(",")}`);
    const own = cases.filter((c) => c.demoAgent === demo && eligible(c));
    const common = cases.filter((c) => c.demoAgent !== demo && c.bucket === COMMON_BUCKET && eligible(c));
    const groups = BUCKET_ORDER.map((b) => own.filter((c) => c.bucket === b));
    const picked = [];
    const stages = [];
    const take = (c, stage) => {
      if (picked.length < perAgent && !picked.includes(c)) {
        picked.push(c);
        stages.push({ id: c.id, stage });
      }
    };
    // 1차: 유형마다 하나(통과 문항 먼저)
    for (const g of groups) if (g.length > 0) take(g.find((c) => pass.has(c.id)) ?? g[0], 1);
    // 2차: 통과 문항 — 본인 먼저, 다음 공통 규정
    for (const c of own) if (pass.has(c.id)) take(c, 2);
    for (const c of common) if (pass.has(c.id)) take(c, 2);
    // 3차: v0.1.56 규칙 — 본인 유형 한 바퀴씩, 다음 공통 규정
    for (let round = 0; picked.length < perAgent && groups.some((g) => g.length > round); round++) {
      for (const g of groups) if (g[round]) take(g[round], 3);
    }
    const ownCount = picked.filter((c) => c.demoAgent === demo).length;
    for (const c of common) take(c, 3);
    if (picked.length < perAgent) throw new Error(`데모 설계사 ${demo}: 칩 후보 ${picked.length}건(본인 ${ownCount} + 공통 규정 ${picked.length - ownCount}) — ${perAgent}건 미만, 지어내지 않는다`);
    const order = (c) => cases.indexOf(c);
    agents[String(demo)] = { agentId: agentIds[0], items: picked.sort((a, b) => order(a) - order(b)).map((c) => ({ id: c.id, question: c.question })) };
    if (picks) picks[String(demo)] = stages;
  }
  return {
    $comment:
      "생성물 — 손으로 고치지 않는다. node web/scripts/examples.mjs(골든 evals/cases.jsonl + 기준 런 통과 목록 web/scripts/examples.reference.json에서). 규칙: 거부 기대·오답 유도 제외, ① 본인 문항에서 유형 line→limit→deferral→rule마다 하나(기준 런 통과 문항 먼저) ② 남은 자리는 기준 런 통과 문항(본인 → 다른 설계사의 규정) ③ 모자라면 유형 한 바퀴씩 → 공통 규정, 보이는 순서는 골든 순서. 설계서 §8-4 v0.1.57.",
    source: "evals/cases.jsonl",
    reference: "web/scripts/examples.reference.json",
    perAgent,
    agents,
  };
}

export const render = (data) => `${JSON.stringify(data, null, 2)}\n`;

function main(args) {
  const want = render(buildExamples(parseCases(readFileSync(CASES, "utf8")), parseReference(readFileSync(REFERENCE, "utf8")).passed));
  if (args.includes("--check")) {
    const have = readFileSync(OUT, "utf8");
    if (have !== want) {
      console.error("web/src/examples.json이 지금 골든 + 참조 파일로 만든 것과 다르다 — node web/scripts/examples.mjs");
      process.exit(1);
    }
    console.log("examples.json = 지금 골든 + 참조 파일로 만든 것");
    return;
  }
  writeFileSync(OUT, want);
  console.log(`web/src/examples.json 씀`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
