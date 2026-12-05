// 시험용 두 번째 스트림(설계서 v0.1.53 §4.1(b) "스트림이 바뀔 때", PHASES Phase 7 항목 2 — DECISIONS 2026-12-04 §14.1-6 (c)).
// LLM 호출 없음: 커밋된 플랜(VCR 재생 = 활성 스트림의 플랜)을 계약 하나만 바꿔 기존 전개기(world/expand.ts)로 전개하고 G1~G3를 돌린다.
// 금액은 계산하지 않는다 — 플랜의 입력값(월납 보험료)만 바꾸고 금액은 전개기·규칙(world/rules)이 만든다.
// 산출은 data/stream이 아니라 지정한 폴더(시험은 임시 폴더) — 운영 스트림을 바꾸지 않는다.
//   node scripts/stream-variant.ts B1|B2 --out <dir>     <dir>/<sha256>.jsonl + .meta.json, 요약 한 줄(JSON)
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type CliRunner, REPLAY_BIN } from "../verify/g2.ts";
import { type Report, streamMeta, verify } from "../verify/index.ts";
import { DEMO_AGENTS } from "../world/agents.ts";
import { addMonths, ymOf } from "../world/calendar.ts";
import { expand, sha256, toJsonl } from "../world/expand.ts";
import { planProblems, buildPlan, PROMPT, REPAIR_PROMPT } from "../world/plan.ts";
import type { Plan, PlanContract } from "../world/plan-types.ts";
import { PRODUCTS } from "../world/rules/tables.ts";

export type VariantId = "B1" | "B2";

/** 메타의 생성 시각(결정론 — 같은 변형은 바이트 동일 meta). */
export const VARIANT_GENERATED_AT = "2026-12-04T00:00:00.000Z";
/** 월납 보험료 변경 폭(천 원 단위 — plan-check 규칙). 상품 상한을 넘으면 같은 폭만큼 내린다. */
const PREMIUM_STEP = 10_000;

export interface VariantSpec {
  id: VariantId;
  title: string;
  /** 바꿀 계약을 고르는 규칙(결정론). */
  pick: (plan: Plan) => PlanContract;
  /** 계약 입력값만 바꾼다(금액 계산 없음). */
  edit: (c: PlanContract) => PlanContract;
}

/** 월납 보험료 ± PREMIUM_STEP(상품 상한을 넘으면 내린다 — 천 원 단위·상품 범위는 plan-check가 다시 본다). */
function premiumStep(c: PlanContract): PlanContract {
  const product = PRODUCTS.find((p) => p.key === c.productKey)!;
  return { ...c, monthlyPremium: c.monthlyPremium + PREMIUM_STEP <= product.premiumMax ? c.monthlyPremium + PREMIUM_STEP : c.monthlyPremium - PREMIUM_STEP };
}

/** 체결 4회차 달에 해약(CANCEL) 한 건 추가 — 이벤트가 늘고(해약·환수) 줄어(이후 유지 수수료 없음) 그 뒤 모든 설계사 이벤트의 전역 seq가 밀린다. */
function cancelAt4th(c: PlanContract): PlanContract {
  return { ...c, lifecycle: [{ ym: addMonths(ymOf(c.contractDate), 3), event: "CANCEL" }] };
}

/** 강제 주입·경계 표식이 없고 계약 이벤트가 없는 계약 중 체결일·증권번호 순 첫 건. */
function firstPlain(plan: Plan, agentId: string): PlanContract {
  const c = plan.contracts
    .filter((x) => x.agentId === agentId && !x.forcedCase && x.lifecycle.length === 0)
    .sort((x, y) => x.contractDate.localeCompare(y.contractDate) || x.policyNo.localeCompare(y.policyNo))[0];
  if (!c) throw new Error(`${agentId}: 강제 케이스·계약 이벤트가 없는 계약이 없다`);
  return c;
}

/** 강제 케이스가 붙은 계약이 없는 설계사(데모 3명 제외) 중 번호 순 첫 명. */
function firstUntouchedAgent(plan: Plan): string {
  const forcedAgents = new Set(plan.contracts.filter((c) => c.forcedCase).map((c) => c.agentId));
  const a = [...new Set(plan.contracts.map((c) => c.agentId))].sort().find((x) => !(DEMO_AGENTS as readonly string[]).includes(x) && !forcedAgents.has(x));
  if (!a) throw new Error("강제 케이스 없는 비데모 설계사가 없다");
  return a;
}

export const VARIANTS: Readonly<Record<VariantId, VariantSpec>> = {
  // 월납만 바꾸면 이벤트 수가 같아 전역 seq가 그대로다 — "내용은 같은데 seq만 밀린" 경우를 시험하려고 해약을 넣는다
  B1: { id: "B1", title: "데모 설계사와 무관한 변경 — 강제 케이스 없는 비데모 설계사의 첫 계약에 4회차 해약 추가(전역 seq가 밀린다)", pick: (plan) => firstPlain(plan, firstUntouchedAgent(plan)), edit: cancelAt4th },
  // A-1002(데모 2): A-1001은 A-1 정본 월 합계 제약이 있고, A-1003은 LLM 계약(l-A1003-13)으로 선정됐다 — 그 둘을 피한다
  B2: { id: "B2", title: "데모 설계사의 (강제 주입이 아닌) 계약 변경 — A-1002의 첫 계약 월납 보험료 +10,000", pick: (plan) => firstPlain(plan, "A-1002"), edit: premiumStep },
};

type ContractFacts = Pick<PlanContract, "monthlyPremium" | "lifecycle">;

export interface VariantPlan {
  plan: Plan;
  changed: { policyNo: string; agentId: string; productKey: string; contractDate: string; from: ContractFacts; to: ContractFacts };
}

/** 플랜 → 변형 플랜(계약 하나의 입력값만 바꾼다). 플랜 검사(G1 + 의미)를 다시 통과해야 한다. */
export function applyVariant(plan: Plan, id: VariantId): VariantPlan {
  const target = VARIANTS[id].pick(plan);
  const edited = VARIANTS[id].edit(target);
  const next: Plan = { contracts: plan.contracts.map((c) => (c.policyNo === target.policyNo ? edited : c)) };
  const problems = planProblems(next);
  if (problems.length) throw new Error(`변형 ${id} 플랜 검사 실패: ${problems.slice(0, 5).join(" | ")}`);
  const facts = (c: PlanContract): ContractFacts => ({ monthlyPremium: c.monthlyPremium, lifecycle: c.lifecycle });
  return { plan: next, changed: { policyNo: target.policyNo, agentId: target.agentId, productKey: target.productKey, contractDate: target.contractDate, from: facts(target), to: facts(edited) } };
}

/** 빌드하지 않는 리플레이 실행기(시험 — 산출물은 pnpm run build:replay가 미리 만든다, gen/load/views.ts 주석). */
export const replayNoBuild: CliRunner = (streamPath) => {
  const r = spawnSync(REPLAY_BIN, ["replay", streamPath], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? String(r.error) : "") };
};

export interface VariantStream {
  id: VariantId;
  hash: string;
  events: number;
  changed: VariantPlan["changed"];
  report: Report;
}

/** 변형 스트림을 만들어 G1~G3를 돌리고, 통과하면 <dir>/<sha256>.jsonl + .meta.json(verify와 같은 모양)을 쓴다. 실패하면 던진다. */
export async function buildVariantStream(id: VariantId, dir: string, run: CliRunner = replayNoBuild): Promise<VariantStream> {
  const { plan: base, source } = await buildPlan("stub");
  const { plan, changed } = applyVariant(base, id);
  const planText = `${JSON.stringify(plan, null, 2)}\n`;
  const jsonl = toJsonl(expand(plan));
  const hash = sha256(jsonl);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${hash}.jsonl`);
  writeFileSync(path, jsonl);
  const report = verify(path, run);
  if (!report.ok) {
    const failed = report.gates.G3.cases.filter((c) => c.status === "FAIL").map((c) => `${c.id}: ${c.detail}`);
    throw new Error(`변형 ${id} 검증 실패 G1 ${report.gates.G1.status} · G2 ${report.gates.G2.status} · G3 ${report.gates.G3.status} ${failed.join(" | ")}`);
  }
  const planMeta = { prompt: `${PROMPT.name}/${PROMPT.version}`, repairPrompt: `${REPAIR_PROMPT.name}/${REPAIR_PROMPT.version}`, mode: "stub", source: `${source}+variant:${id}`, liveCalls: 0 };
  writeFileSync(join(dir, `${hash}.meta.json`), `${JSON.stringify(streamMeta(report, planMeta, sha256(planText), VARIANT_GENERATED_AT), null, 2)}\n`);
  return { id, hash, events: report.stream.events, changed, report };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const id = args.find((a) => a in VARIANTS) as VariantId; // pnpm run이 넘기는 "--"는 건너뛴다
  const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : undefined;
  if (!(id in VARIANTS) || !out) {
    console.error("usage: stream:variant -- B1|B2 --out <dir>   (data/stream에는 쓰지 않는다)");
    process.exit(2);
  }
  const v = await buildVariantStream(id, out);
  const g = v.report.gates;
  console.log(`${id}: ${VARIANTS[id].title}`);
  console.log(`  바꾼 계약 ${v.changed.policyNo}(${v.changed.agentId} ${v.changed.productKey} ${v.changed.contractDate}) ${JSON.stringify(v.changed.from)} → ${JSON.stringify(v.changed.to)}`);
  console.log(`  stream ${v.hash} (${v.events}건) G1 ${g.G1.status} · G2 ${g.G2.status} · G3 ${g.G3.status}`);
  console.log(`  데모 설계사 ${g.G3.demoAgents.map((d) => `${d.demoNo}=${d.agentId}(${Object.values(d.basis).join(" ")})`).join(" · ")}`);
  console.log(`  → ${join(out, v.hash)}.jsonl + .meta.json`);
}

if (import.meta.main) await main();
