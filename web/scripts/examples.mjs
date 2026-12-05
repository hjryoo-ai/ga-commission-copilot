// 화면 4 예시 질문 칩(설계서 §8-4 v0.1.56, PHASES Phase 8 항목 2): 골든(evals/cases.jsonl — 읽기만)에서 데모 설계사마다 6개를 뽑아
// web/src/examples.json으로 쓴다. web은 evals를 import하지 않는다 — 이 스크립트가 파일로 읽고, 화면은 산출물 JSON만 읽는다.
//   node web/scripts/examples.mjs           산출물을 다시 쓴다
//   node web/scripts/examples.mjs --check   산출물이 지금 골든으로 만든 것과 같은지만(다르면 exit 1)
// 규칙:
//   1. 후보 = 거부를 기대하지 않고(expectRefusal false) 오답 유도가 아닌(misleading false) 문항. 거부·오답 유도 문항은 입력창에 직접 써 볼 수 있다.
//   2. 그 설계사(demoAgent)의 후보를 유형(bucket) line → limit → deferral → rule 순서로 한 바퀴씩 돌며 하나씩(유형 안은 골든 순서) — 칩 6개가
//      한 유형에 몰리지 않게.
//   3. 6개가 안 되면 다른 설계사의 규정 문항(bucket rule — 설계사 데이터와 무관, 공통)을 골든 순서로 채운다. 그래도 모자라면 지어내지 않고 실패한다.
//   4. 화면에 보이는 순서는 골든 순서.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "../..");
export const CASES = join(ROOT, "evals/cases.jsonl");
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

export const eligible = (c) => c.expectRefusal === false && c.misleading === false;

/** 골든 → { agents: { "<demoNo>": { agentId, items: [{id, question}] } } }. 모자라면 던진다(건수를 메시지에). */
export function buildExamples(cases, perAgent = PER_AGENT) {
  const demos = [...new Set(cases.map((c) => c.demoAgent))].sort((a, b) => a - b);
  const agents = {};
  for (const demo of demos) {
    const agentIds = [...new Set(cases.filter((c) => c.demoAgent === demo).map((c) => c.agentId))];
    if (agentIds.length !== 1) throw new Error(`데모 설계사 ${demo}의 agentId가 하나가 아니다: ${agentIds.join(",")}`);
    const own = cases.filter((c) => c.demoAgent === demo && eligible(c));
    const groups = BUCKET_ORDER.map((b) => own.filter((c) => c.bucket === b));
    const picked = [];
    for (let round = 0; picked.length < perAgent && groups.some((g) => g.length > round); round++) {
      for (const g of groups) if (g[round] && picked.length < perAgent) picked.push(g[round]);
    }
    const ownCount = picked.length;
    for (const c of cases) {
      if (picked.length >= perAgent) break;
      if (c.demoAgent !== demo && c.bucket === COMMON_BUCKET && eligible(c) && !picked.includes(c)) picked.push(c);
    }
    if (picked.length < perAgent) throw new Error(`데모 설계사 ${demo}: 칩 후보 ${picked.length}건(본인 ${ownCount} + 공통 규정 ${picked.length - ownCount}) — ${perAgent}건 미만, 지어내지 않는다`);
    const order = (c) => cases.indexOf(c);
    agents[String(demo)] = { agentId: agentIds[0], items: picked.sort((a, b) => order(a) - order(b)).map((c) => ({ id: c.id, question: c.question })) };
  }
  return {
    $comment:
      "생성물 — 손으로 고치지 않는다. node web/scripts/examples.mjs(골든 evals/cases.jsonl에서). 규칙: 거부 기대·오답 유도 제외, 본인 문항을 유형 line→limit→deferral→rule 순으로 한 바퀴씩, 모자라면 다른 설계사의 규정 문항(공통), 보이는 순서는 골든 순서. 설계서 §8-4.",
    source: "evals/cases.jsonl",
    perAgent,
    agents,
  };
}

export const render = (data) => `${JSON.stringify(data, null, 2)}\n`;

function main(args) {
  const want = render(buildExamples(parseCases(readFileSync(CASES, "utf8"))));
  if (args.includes("--check")) {
    const have = readFileSync(OUT, "utf8");
    if (have !== want) {
      console.error("web/src/examples.json이 지금 골든으로 만든 것과 다르다 — node web/scripts/examples.mjs");
      process.exit(1);
    }
    console.log("examples.json = 지금 골든으로 만든 것");
    return;
  }
  writeFileSync(OUT, want);
  console.log(`web/src/examples.json 씀`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
