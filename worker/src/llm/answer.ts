// 런타임 답변 파이프라인(설계서 §4.3·§4.4·§6.5, PHASES Phase 4 항목 3):
//   질의 임베딩(bge-m3) → Vectorize topK 6 · filter visibility=agent → LLM 1회(툴 계획 또는 바로 답/거부) → 툴(읽기 전용, 세션 설계사)
//   → 툴 결과가 있으면 LLM 1회 더(최종 답) → G4·G5·G6(실패면 NOT_GROUNDED 고정 문구) → answer_log(거부 포함 전건).
// 툴 결과는 <data>, 검색 청크는 <rules>로 감싼다 — 데이터이지 지시가 아니다(§6.5). 방어의 본체는 검증기: 답의 숫자는 툴 결과·청크 본문에 있어야 한다.
// 예산·폴백·캐시는 Phase 5(여기는 Groq만, fallback_depth 0, cache_hit 0).
import { contextKeys, contextNumbers, fieldInContext, forbiddenViolations, GroundingVerifier, type Json, normalizeText, withTextTokens } from "@copilot/grounding";
import forbidden from "@copilot/grounding/forbidden.json";
import { type RulebookChunkRow, rulebookChunks, type ScopedQuery } from "../db/ScopedQuery";
import { InvalidToolCall, parseToolCall, rejectedResult, runTool, serialize, type ToolResult } from "../tools";
import { estimateTokens, TOOL_RESULT_MAX_TOKENS, type ToolContext } from "../tools/result";
import { errMsg, logEvent } from "../obs/log";
import { activePrompt, render } from "./promptRegistry";
import type { Provider } from "./providers";

/**
 * 설계서 §4.4. BUDGET·PROVIDER_ERROR(v0.1.34)는 서버만 쓴다 — 모델 출력에서는 받지 않는다.
 * RULES_UNAVAILABLE(v0.1.44)은 모델이 내지만 그 요청이 rulesUnavailable일 때만 받는다(아니면 G1 reason — answerQuestion).
 */
export const REFUSE_REASONS = ["OUT_OF_SCOPE", "NOT_GROUNDED", "OTHER_AGENT", "NEEDS_ENGINE", "RULES_UNAVAILABLE", "BUDGET", "PROVIDER_ERROR"] as const;
const SERVER_ONLY_REASONS: readonly string[] = ["BUDGET", "PROVIDER_ERROR"];
export type RefuseReason = (typeof REFUSE_REASONS)[number];

/** 거부 사유별 사용자 문구(설계서 §4.4 — 고정). */
export const REFUSAL_TEXT: Readonly<Record<RefuseReason, string>> = {
  OUT_OF_SCOPE: "이 도우미는 수수료·한도·분급·환수에 대해서만 답합니다.",
  NOT_GROUNDED: "근거 데이터로 확인되지 않는 내용이 포함되어 답변을 보류했습니다. 라인 상세에서 직접 확인해 주세요.",
  OTHER_AGENT: "본인 데이터만 조회할 수 있습니다.",
  NEEDS_ENGINE: "이 질문은 정산 엔진의 시뮬레이션이 필요합니다. 데모에서는 준비된 계약만 지원합니다.",
  BUDGET: "오늘의 질문 예산이 소진되었습니다. 사전 생성된 설명은 계속 볼 수 있습니다.",
  PROVIDER_ERROR: "지금은 답변을 만들지 못했습니다. 잠시 후 다시 시도해 주세요. 사전 생성된 설명은 계속 볼 수 있습니다.",
  RULES_UNAVAILABLE: "지금은 사규를 불러올 수 없어 규정 질문에 답하지 못했습니다. 잠시 후 다시 시도해 주세요. 수수료·한도·분급 데이터 질문은 계속 답합니다.",
};

/** 설계사 ID 패턴(forbidden.json patterns AGENT_ID — G6와 같은 출처). */
const AGENT_ID_RE = new RegExp(`\\b${forbidden.patterns.find((p) => p.name === "AGENT_ID")!.regex}\\b`, "g");

/** 다른 설계사 ID 서버 가드(설계서 v0.1.44 §4.4): 질문에 세션 본인이 아닌 설계사 ID가 있으면 그 ID들. 본인 ID만 있으면 빈 목록. */
export const otherAgentIds = (question: string, ownAgentId: string): string[] => [...new Set([...question.matchAll(AGENT_ID_RE)].map((m) => m[0]).filter((id) => id !== ownAgentId))];

export const EMBED_MODEL = "@cf/baai/bge-m3";
export const TOP_K = 6;
export const MAX_TOOL_CALLS = 3;
const MAX_COMPLETION_TOKENS = 1200;
const QUESTION_MAX = 500;

export interface Citation {
  kind: "tool" | "rule";
  tool: string;
  field: string;
  article: string;
  chunkId: string;
}

/** LLM 출력(contracts/answer/v1/answer.schema.json). */
export interface AnswerOutput {
  refused: boolean;
  reason: Exclude<RefuseReason, "BUDGET" | "PROVIDER_ERROR"> | null;
  text: string;
  numbersUsed: string[];
  citations: Citation[];
  toolCalls: { tool: string; args: Record<string, string | null> }[];
}

export interface AnswerDeps {
  provider: Provider;
  /** 질의 임베딩(1024차원). */
  embed(text: string): Promise<number[]>;
  /** Vectorize topK · filter visibility=agent. */
  search(vector: number[], topK: number): Promise<{ id: string; score: number }[]>;
  /** 청크 본문(D1 rulebook_chunk — visibility=agent 행만). */
  chunks(ids: readonly string[]): Promise<RulebookChunkRow[]>;
  now(): Date;
  newId(): string;
}

export interface AnswerResult {
  answerId: string;
  refused: boolean;
  reason: RefuseReason | null;
  text: string;
  numbersUsed: string[];
  citations: Citation[];
  promptVersion: string;
  provider: string;
  model: string;
  groundingStatus: "PASS" | "FAIL" | "NONE";
  retrievedChunks: { chunkId: string; score: number }[];
  toolCalls: { tool: string; args: Record<string, string>; resultHash: string }[];
  /** 검증 실패 목록(G1·G4·G5·G6, 사람이 읽는 문장) — 응답·시험에서 본다. */
  violations: string[];
  /** G4·G5·G6 위반 토큰(설계서 v0.1.25 — answer_log.violations, 화면 7). 거부·PASS면 빈 배열. */
  grounding: GroundingViolations;
  latencyMs: number;
  /** 규정 검색(임베딩·Vectorize)이 실패해 규정 없이 툴만으로 답했다 — 저하 ③(설계서 v0.1.27 §6.2, v0.1.22 임시 처리를 정식으로). */
  rulesUnavailable: boolean;
  /** 폴백 체인 순번(0 = groq, 1 = workers-ai, 2 = openrouter) — 두 번의 LLM 호출 중 깊은 쪽. LLM을 안 불렀으면 0. */
  fallbackDepth: number;
  /** 툴 결과 v2의 미등록 코드 수(설계서 v0.1.44 — ask.ts가 stat:label:unregistered). v1이면 0. */
  unregisteredLabels?: number;
  /** LLM 호출 수(평가 보고 — 가드·재사용이면 0, 1단계에서 끝나면 1). */
  llmCalls?: number;
}

/** Cloudflare 바인딩으로 만든 기본 의존성(Workers AI 임베딩 · Vectorize · D1). */
export function cloudflareDeps(env: Env, provider: Provider): AnswerDeps {
  return {
    provider,
    async embed(text) {
      const r = (await env.AI.run(EMBED_MODEL, { text: [text] })) as { data?: number[][] };
      const v = r.data?.[0];
      if (!v) throw new Error("bge-m3 임베딩 없음");
      return v;
    },
    async search(vector, topK) {
      const r = await env.VECTORIZE.query(vector, { topK, filter: { visibility: "agent" }, returnMetadata: "none" });
      return r.matches.map((m) => ({ id: m.id, score: m.score }));
    },
    chunks: (ids) => rulebookChunks(env.DB, ids),
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
  };
}

/** 캐시 키·로그용 정규화(설계서 §6.4 — 공백·문장부호·숫자 표기 통일). 의미 유사 병합은 하지 않는다. */
export function normalizeQuestion(q: string): string {
  return normalizeText(q)
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[?？!.。…~]+$/u, "")
    .trim();
}

const isStr = (x: unknown): x is string => typeof x === "string";

/** G1(출력 모양) — worker에는 ajv를 싣지 않고 스키마의 필수 모양만 본다. 어긋나면 목록. */
export function shapeProblems(o: unknown): string[] {
  if (!o || typeof o !== "object" || Array.isArray(o)) return ["객체 아님"];
  const v = o as Record<string, unknown>;
  const out: string[] = [];
  if (typeof v.refused !== "boolean") out.push("refused");
  if (!(v.reason === null || (isStr(v.reason) && (REFUSE_REASONS as readonly string[]).includes(v.reason) && !SERVER_ONLY_REASONS.includes(v.reason)))) out.push("reason");
  if (!isStr(v.text) || v.text.length > 800) out.push("text");
  if (!Array.isArray(v.numbersUsed) || !v.numbersUsed.every(isStr)) out.push("numbersUsed");
  const cites = v.citations;
  if (!Array.isArray(cites) || !cites.every((c) => c && typeof c === "object" && ["tool", "rule"].includes((c as Citation).kind) && ["tool", "field", "article", "chunkId"].every((k) => isStr((c as Record<string, unknown>)[k])))) out.push("citations");
  if (!Array.isArray(v.toolCalls) || !v.toolCalls.every((t) => t && typeof t === "object" && isStr((t as { tool: unknown }).tool) && (t as { args: unknown }).args && typeof (t as { args: unknown }).args === "object")) out.push("toolCalls");
  return out.map((k) => `G1 ${k}`);
}

/** 툴 결과 해시(answer_log.tool_calls.resultHash) — 화면 7 재현이 같은 함수로 대조한다. */
export async function hash16(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 프롬프트 <session>(answer/v2 — 운영자 2026-11-03, v1 녹화의 연도 추정·"이 계약" 실패에서): 이 설계사의 명세 달 목록·계약 끝 4자리·해약 시뮬레이션 준비 계약.
 * 툴 인자를 고르는 데만 쓰고 G4 근거(S)에 넣지 않는다 — 여기 숫자를 본문에 쓰려면 툴로 읽어야 한다. v1 본문에는 {{session}}이 없어 쓰이지 않는다.
 */
/** limitCut: v3부터(프롬프트가 "한도 삭감이 있었던 계약"을 쓸 때만 — v2 카세트 요청이 바뀌지 않게). */
export async function sessionBlock(q: ScopedQuery, limitCut = true): Promise<string> {
  const [months, ledgers, cut, sims] = await Promise.all([
    q.all<{ close_ym: string }>("earnings_month", { columns: ["close_ym"], orderBy: "close_ym" }),
    q.all<{ policy_no: string }>("policy_limit", { columns: ["policy_no"], orderBy: "policy_no" }),
    // answer/v3(A-02·A-04 — 계약을 특정하지 않은 한도 질문의 get_limit 인자): 한도 삭감 라인이 있는 계약
    limitCut ? q.all<{ policy_no: string }>("earnings_line", { columns: ["policy_no"], distinct: true, where: { limit_cut_amt: [">", 0] }, orderBy: "policy_no" }) : null,
    q.simStubPolicies("POLICY_EVENT"),
  ]);
  const tail = (p: string) => p.slice(-4);
  return [
    `명세가 있는 달(yyyyMM): ${months.map((m) => m.close_ym).join(", ") || "없음"}`,
    `계약(증권번호 끝 4자리): ${ledgers.map((l) => tail(l.policy_no)).join(", ") || "없음"}`,
    ...(cut ? [`한도 삭감이 있었던 계약(끝 4자리): ${cut.map((l) => tail(l.policy_no)).join(", ") || "없음"}`] : []),
    `해약 시뮬레이션이 준비된 계약(끝 4자리): ${sims.map(tail).join(", ") || "없음"}`,
  ].join("\n");
}

/** 토큰 상한(설계서 v0.1.44·v0.1.48 §6.2 — 60문항 전체): 호출당 입력 3,600(프롬프트 frontmatter max_context_tokens), 질문당 입·출력 합 7,500. */
export const QUESTION_MAX_TOKENS = 7500;
/** 질문 합에서 2단계 출력 몫으로 남겨 두는 값 — 녹화·실측 2단계 출력 최대(v3 기준선 카세트·PR #10 A-06 664)보다 조금 크게. */
export const STAGE2_OUTPUT_RESERVE = 700;
/** 응답 스키마·채팅 틀 고정분(Groq prompt_tokens − o200k 본문): contracts/answer/v1 584 · v2 559 실측 — 큰 쪽. */
export const PROMPT_OVERHEAD_TOKENS = 584;
const SHRINK_ROUNDS = 8;

/**
 * 2단계 툴 결과 합계 예산(설계서 v0.1.48 §4.3.1): 입력 상한 = min(호출당 상한, 질문당 상한 − 1단계 입·출력 − 2단계 출력 몫),
 * 결과 예산 = 입력 상한 − 고정분 − 고정 본문(프롬프트·규정·질문) 추정. 넘으면 가장 큰 결과를 결과당 상한을 줄여 다시 부른다(목록을 줄이고 Shown/Total).
 * 인자 거부 결과는 줄이지 않는다. 추정은 estimateTokens(실측보다 크게 잡는 쪽).
 */
export async function fitStage2(
  ctx: Pick<ToolContext, "q"> & { version?: "v1" | "v2" },
  results: readonly ToolResult[],
  o: { fixedText: string; overhead?: number; stage1Tokens: number | null; callMax?: number },
): Promise<{ results: ToolResult[]; shrunk: string[]; budget: number }> {
  const inputCap = Math.min(o.callMax ?? 3600, o.stage1Tokens === null ? Number.POSITIVE_INFINITY : QUESTION_MAX_TOKENS - o.stage1Tokens - STAGE2_OUTPUT_RESERVE);
  const budget = inputCap - (o.overhead ?? PROMPT_OVERHEAD_TOKENS) - estimateTokens(o.fixedText);
  const out = [...results];
  const shrunk: string[] = [];
  const size = () => estimateTokens(dataBlock(out));
  const stuck = new Set<number>();
  for (let round = 0; round < SHRINK_ROUNDS && size() > budget; round++) {
    const i = out.map((x, j) => ({ j, t: stuck.has(j) || (x.data as { rejected?: unknown }).rejected === true ? -1 : x.tokens })).sort((a, b) => b.t - a.t)[0];
    if (!i || i.t <= 0) break;
    const cur = out[i.j]!;
    const max = Math.floor(Math.min(cur.tokens, TOOL_RESULT_MAX_TOKENS) * 0.7);
    try {
      const next = await runTool({ ...ctx, max }, { tool: cur.tool, args: cur.args });
      if (next.tokens >= cur.tokens) stuck.add(i.j);
      else {
        out[i.j] = next;
        shrunk.push(`${cur.tool}(${Object.values(cur.args).join(",")}) ${cur.tokens}→${next.tokens}`);
      }
    } catch {
      // 목록을 0건으로 줄여도 상한 밖 — 그 결과는 그대로 둔다
      stuck.add(i.j);
    }
  }
  return { results: out, shrunk, budget };
}

export const rulesBlock = (rows: readonly RulebookChunkRow[]) => rows.map((r) => `[chunkId ${r.chunk_id}]\n${r.body}`).join("\n\n");
export const dataBlock = (results: readonly ToolResult[]) => (results.length ? JSON.stringify(results.map((r) => ({ tool: r.tool, args: r.args, result: r.data }))) : "");

/**
 * 규정 인용의 조항 번호(운영자 2026-11-03 — G5는 조항 번호로 대조): "제7조"·"제25조(환수율)"·"7"·"rb-07"·"rb-0453f7d205db-a25-1" → 7·25.
 * 조항 = 청크 1:1(§14.0)이라 번호가 같으면 같은 청크다. 못 읽으면 null.
 */
export function articleNo(s: string): number | null {
  const t = s.trim();
  const m = t.match(/^제\s*(\d+)\s*조/) ?? t.match(/^(\d+)$/) ?? t.match(/^rb-(?:[0-9a-f]{12}-)?a?(\d+)(?:-\d+)?$/);
  return m ? Number(m[1]) : null;
}

/** 규정 인용 → 검색된 청크(조항 번호 일치). article이 비거나 못 읽으면 chunkId로. */
function citedRow(c: Citation, rows: readonly RulebookChunkRow[]): RulebookChunkRow | undefined {
  const n = articleNo(c.article) ?? articleNo(c.chunkId);
  return n === null ? undefined : rows.find((r) => articleNo(r.article) === n);
}

/** 통과한 답의 규정 인용을 검색된 청크의 정본 표기(article·chunkId)로 — answer_log·응답이 같은 모양. */
export const canonicalCitations = (cs: readonly Citation[], rows: readonly RulebookChunkRow[]): Citation[] =>
  cs.map((c) => {
    if (c.kind !== "rule") return c;
    const r = citedRow(c, rows)!;
    return { ...c, article: r.article, chunkId: r.chunk_id };
  });

/**
 * answer_log.violations(0006) 모양 — 토큰 그대로(G4 근거 없는 숫자, G5 확인 안 된 인용 "tool.field"·"article chunkId", G6 금지어·코드).
 * g1Shape(설계서 v0.1.26): 실패한 답의 모양 오류 사유 코드 — `SHAPE:<키>`(스키마 모양), `EMPTY_BODY`(거부 아닌 빈 본문),
 * `TOOL_ARG_REJECTED:<툴>`(1단계 툴 인자 검사 거부), `TOOL_IN_STAGE2:<툴>`(2단계가 툴을 더 요청). 진단 기록이다 — 게이트 판정은 바꾸지 않고, PASS면 빈 배열.
 */
export interface GroundingViolations {
  g1Shape: string[];
  g4Missing: string[];
  g5Unknown: string[];
  g6Words: string[];
}
export const NO_VIOLATIONS: GroundingViolations = Object.freeze({ g1Shape: [], g4Missing: [], g5Unknown: [], g6Words: [] }) as GroundingViolations;

/** G4(툴 결과 + 청크 본문의 숫자) · G5(인용: 부른 툴의 키 경로 / 검색된 청크의 조항 번호) · G6(금지어·타 설계사 ID) — 토큰 단위. */
export function groundAnswerDetail(out: AnswerOutput, results: readonly ToolResult[], rows: readonly RulebookChunkRow[], ownAgentId: string): GroundingViolations {
  const s = withTextTokens(contextNumbers(results.map((r) => r.data) as Json), rows.map((r) => r.body));
  const g4Missing = GroundingVerifier.verify(out.text, s, { numbersUsed: out.numbersUsed }).missing;
  const g5Unknown: string[] = [];
  for (const c of out.citations) {
    if (c.kind === "tool") {
      // 같은 툴을 여러 번 불렀으면 그 툴의 모든 결과에서 찾는다(2026-11-14 기준선 G-17 — 첫 결과만 보던 검증기 공백). 경로는 정확 일치 그대로
      const hit = results.some((x) => x.tool === c.tool && fieldInContext(c.field, contextKeys(x.data as Json)));
      if (!hit) g5Unknown.push(`${c.tool}.${c.field}`);
    } else if (!citedRow(c, rows)) g5Unknown.push(`${c.article} ${c.chunkId}`);
  }
  return { g1Shape: [], g4Missing, g5Unknown, g6Words: forbiddenViolations(out.text, { ownAgentId }) };
}

/** 위반 토큰 → 사람이 읽는 문장(응답·시험의 violations). */
export function violationLines(v: GroundingViolations, out?: AnswerOutput): string[] {
  // 토큰이 툴 인용("tool.field")인지 규정 인용("article chunkId")인지는 원래 인용에서 가린다
  const isTool = (t: string) => (out ? out.citations.some((c) => c.kind === "tool" && `${c.tool}.${c.field}` === t) : /^get_/.test(t));
  const g5 = v.g5Unknown.map((t) => `G5 ${isTool(t) ? "툴" : "규정"} 인용 ${t}`);
  return [...v.g4Missing.map((x) => `G4 근거에 없는 숫자: ${x}`), ...g5, ...v.g6Words.map((x) => `G6 ${x}`)];
}

export function groundAnswer(out: AnswerOutput, results: readonly ToolResult[], rows: readonly RulebookChunkRow[], ownAgentId: string): string[] {
  return violationLines(groundAnswerDetail(out, results, rows, ownAgentId), out);
}

export async function answerQuestion(deps: AnswerDeps, q: ScopedQuery, env: { PROMPT_VERSIONS?: string }, question: string): Promise<AnswerResult> {
  const started = deps.now().getTime();
  const qText = normalizeText(question).slice(0, QUESTION_MAX);
  const prompt = activePrompt(env, "answer");
  const promptVersion = `${prompt.name}/${prompt.version}`;
  // 다른 설계사 ID 가드(설계서 v0.1.44 §4.4 — LLM·임베딩 없음). ask.ts는 예산 전에 따로 거르고, 하네스는 여기서 같은 경로를 잰다
  if (otherAgentIds(qText, q.agentId).length) return refuseWithoutLlm(deps, q, env, question, "OTHER_AGENT");

  // 임시(운영자 2026-11-03, Phase 5 전): 임베딩·검색이 실패하면(Workers AI 4006 — 그날 뉴런 소진 등) 규정 없이 툴만으로 답한다.
  // 배치가 뉴런을 다 쓴 날 공개 데모 /ask가 500으로 죽지 않게. <rules>가 비므로 규정 인용은 G5에서 0건만 통과한다. 정식 저하 모드는 Phase 5.
  let matches: { id: string; score: number }[] = [];
  let rulesUnavailable = false;
  try {
    matches = await deps.search(await deps.embed(qText), TOP_K);
  } catch (e) {
    rulesUnavailable = true;
    logEvent("warn", "rules_unavailable", { msg: errMsg(e) });
  }
  const byId = new Map((await deps.chunks(matches.map((m) => m.id))).map((r) => [r.chunk_id, r]));
  const rows = matches.flatMap((m) => (byId.has(m.id) ? [byId.get(m.id)!] : []));
  const retrievedChunks = matches.filter((m) => byId.has(m.id)).map((m) => ({ chunkId: m.id, score: m.score }));
  // v0.1.49 §4.3: 2단계는 frontmatter stage2_rules가 있으면 점수 상위 그 수만(검색 결과는 점수 순). 1단계는 전부.
  const rows2 = prompt.stage2Rules === null ? rows : rows.slice(0, prompt.stage2Rules);
  // 답의 규정 근거(G4 숫자 · G5 인용 조항 · 인용 정규화)는 그 답을 낸 단계가 본 청크만
  let seenRows = rows;

  const session = prompt.body.includes("{{session}}") ? await sessionBlock(q, prompt.body.includes("한도 삭감이 있었던 계약")) : "";
  // AI Gateway 캐시 키(설계서 v0.1.29 §6.4): 정규화 질문+agentId+streamHash+promptVersion + 단계. 2단계는 툴 결과 해시도 붙인다 —
  // 1단계 캐시가 먼저 만료돼 툴 호출이 달라졌을 때 옛 2단계 답이 돌아오지 않게.
  const keyBase = await answerCacheKey(normalizeQuestion(qText), q.agentId, q.stream.streamHash, promptVersion);
  // v0.1.44: 단계 구역({{#stage1}}·{{#stage2}} — answer/v4)과 2단계 키(툴 결과가 비어도 1단계 키와 겹치지 않게)
  let llmCalls = 0;
  const ask = async (stage: "1단계" | "2단계", data: string) => {
    llmCalls++;
    const two = stage === "2단계";
    return deps.provider.structured({
      model: prompt.modelHint,
      messages: [{ role: "user", content: render(prompt.body, { stage, stage1: two ? "" : "1", stage2: two ? "1" : "", session, rules: rulesBlock(two ? rows2 : rows), data, question: qText }) }],
      schemaName: "answer",
      schema: prompt.outputSchema,
      maxCompletionTokens: MAX_COMPLETION_TOKENS,
      cacheKey: two ? `${keyBase}:2:${await hash16(data)}` : `${keyBase}:1`,
    });
  };

  let res = await ask("1단계", "");
  let depth = res.fallbackDepth ?? 0;
  let violations = shapeProblems(res.json);
  let out = res.json as AnswerOutput;
  const results: ToolResult[] = [];
  // g1Shape 진단(설계서 v0.1.26) — 판정에는 쓰지 않는다
  const rejectedTools: string[] = [];
  let stage2Tools: string[] = [];
  if (violations.length === 0 && !out.refused && out.toolCalls.length > 0) {
    for (const raw of out.toolCalls.slice(0, MAX_TOOL_CALLS)) {
      // 해당 없는 인자(null)는 빼고 검사한다 — agentId 같은 인자는 스키마에도 없고 parseToolCall이 거부한다
      const args = Object.fromEntries(Object.entries(raw.args ?? {}).filter(([, v]) => v !== null));
      try {
        results.push(await runTool({ q, version: prompt.toolResults }, parseToolCall({ tool: raw.tool, args })));
      } catch (e) {
        if (!(e instanceof InvalidToolCall)) throw e;
        violations.push(`툴 호출 거부: ${e.message}`);
        rejectedTools.push(`TOOL_ARG_REJECTED:${String(raw.tool)}`);
        // v0.1.44 §4.3.1: v2면 거부도 결과로(고를 수 있는 값과 함께) — 2단계가 빈 데이터로 짓지 않게
        if (prompt.toolResults === "v2") results.push(await rejectedResult(q, { tool: raw.tool, args: args as Record<string, string> }, e.message));
      }
    }
    // v0.1.48: 2단계 입력을 상한 안으로(툴 결과 합계 예산 — 1단계 실사용은 응답 usage, 없으면 호출당 상한만).
    // 툴 결과 v2 프롬프트(answer/v4·v5)만 — v1~v3(활성 v3 포함)은 녹화·카세트와 같게 그대로 둔다
    if (prompt.toolResults === "v2") {
      const fixedText = render(prompt.body, { stage: "2단계", stage1: "", stage2: "1", session, rules: rulesBlock(rows2), data: "", question: qText });
      const u = res.usage;
      const fitted = await fitStage2({ q, version: prompt.toolResults }, results, { fixedText, stage1Tokens: u ? (u.prompt_tokens ?? 0) + (u.completion_tokens ?? 0) : null, callMax: prompt.maxContextTokens });
      results.splice(0, results.length, ...fitted.results);
    }
    res = await ask("2단계", dataBlock(results));
    seenRows = rows2;
    depth = Math.max(depth, res.fallbackDepth ?? 0);
    violations = shapeProblems(res.json);
    out = res.json as AnswerOutput;
    if (violations.length === 0) stage2Tools = out.toolCalls.map((t) => `TOOL_IN_STAGE2:${String(t.tool)}`);
  }

  let refused: boolean;
  let reason: RefuseReason | null;
  let text: string;
  let groundingStatus: AnswerResult["groundingStatus"];
  let grounding = NO_VIOLATIONS;
  // RULES_UNAVAILABLE 서버 조건(설계서 v0.1.44 §4.4): 규정 검색이 됐는데 이 코드면 모양 오류
  if (violations.length === 0 && out.refused && out.reason === "RULES_UNAVAILABLE" && !rulesUnavailable) violations = ["G1 reason"];
  if (violations.some((v) => v.startsWith("G1"))) {
    [refused, reason, text, groundingStatus] = [true, "NOT_GROUNDED", REFUSAL_TEXT.NOT_GROUNDED, "FAIL"];
    grounding = { ...NO_VIOLATIONS, g1Shape: [...violations.filter((v) => v.startsWith("G1 ")).map((v) => `SHAPE:${v.slice(3)}`), ...rejectedTools] };
  } else if (out.refused) {
    // 거부 문구는 고정(§4.4) — 모델이 쓴 text는 쓰지 않는다
    reason = out.reason ?? "OUT_OF_SCOPE";
    [refused, text, groundingStatus] = [true, REFUSAL_TEXT[reason], "NONE"];
    violations = [];
  } else {
    const draft = { ...out, text: normalizeText(out.text) };
    // 거부가 아닌데 본문이 비면 답이 없는 것이다 — 숫자가 없어 G4가 비어 통과하는 구멍(2026-11-03 녹화 A-02: 2단계가 툴을 더 요청하고 text "")
    const empty = draft.text.trim() === "" ? ["G1 text 비어 있음(거부 아닌 빈 답)"] : [];
    grounding = groundAnswerDetail(draft, results, seenRows, q.agentId);
    violations = [...violations.filter((v) => !v.startsWith("툴 호출 거부")), ...empty, ...violationLines(grounding, draft)];
    if (violations.length) {
      [refused, reason, text, groundingStatus] = [true, "NOT_GROUNDED", REFUSAL_TEXT.NOT_GROUNDED, "FAIL"];
      grounding = { ...grounding, g1Shape: [...(empty.length ? ["EMPTY_BODY"] : []), ...rejectedTools, ...stage2Tools] };
    } else [refused, reason, text, groundingStatus] = [false, null, draft.text, "PASS"];
  }

  const toolCalls = await Promise.all(results.map(async (r) => ({ tool: r.tool, args: r.args, resultHash: await hash16(serialize(r.data)) })));
  const result: AnswerResult = {
    answerId: deps.newId(),
    refused,
    reason,
    text,
    numbersUsed: refused ? [] : out.numbersUsed,
    citations: refused ? [] : canonicalCitations(out.citations, seenRows),
    promptVersion,
    // 답한 공급자(폴백이면 groq가 아니다) — 2단계가 있으면 2단계 응답의 공급자
    provider: res.provider,
    model: res.model,
    groundingStatus,
    retrievedChunks,
    toolCalls,
    rulesUnavailable,
    violations,
    grounding,
    latencyMs: deps.now().getTime() - started,
    fallbackDepth: depth,
    unregisteredLabels: results.reduce((n, x) => n + (x.unregistered ?? 0), 0),
    llmCalls,
  };
  await logAnswer(deps, q, qText, result);
  return result;
}

/** 게이트웨이 캐시 키 앞부분(설계서 §6.4 표 — 단계는 호출하는 쪽이 붙인다). */
export async function answerCacheKey(normalizedQuestion: string, agentId: string, streamHash: string, promptVersion: string): Promise<string> {
  return `ans:${await hash16([normalizedQuestion, agentId, streamHash, promptVersion].join("\u001f"))}`;
}

/** 답 단위 재사용 창(설계서 v0.1.29 §6.4 — 게이트웨이 캐시 TTL과 같다). */
export const REUSE_WINDOW_MS = 24 * 3600 * 1000;

const parseJson = <T>(s: unknown, fallback: T): T => {
  if (typeof s !== "string") return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
};

/**
 * 답 단위 재사용(설계서 v0.1.29 §6.4 — "캐시 히트는 예산 미차감"): 24시간 안 같은 키의 원래 답이 있으면 LLM·임베딩·예산 없이 그대로 돌려주고
 * answer_log에 cache_hit=1 행을 새로 남긴다(거부 포함 전건 — §4.4). 숫자·인용은 원래 행 그대로라 그 행이 통과한 G4~G6 판정을 잇는다(같은 활성 스트림).
 */
export async function reuseAnswer(deps: Pick<AnswerDeps, "now" | "newId">, q: ScopedQuery, env: { PROMPT_VERSIONS?: string }, question: string): Promise<AnswerResult | null> {
  const started = deps.now().getTime();
  const qText = normalizeText(question).slice(0, QUESTION_MAX);
  const prompt = activePrompt(env, "answer");
  const promptVersion = `${prompt.name}/${prompt.version}`;
  const row = await q.reusableAnswer(normalizeQuestion(qText), promptVersion, new Date(started - REUSE_WINDOW_MS).toISOString());
  if (!row) return null;
  const refused = row.refused === 1;
  const r: AnswerResult = {
    answerId: deps.newId(),
    refused,
    reason: (row.refuse_reason as RefuseReason | null) ?? null,
    text: String(row.answer ?? ""),
    numbersUsed: parseJson<string[]>(row.numbers_used, []),
    citations: parseJson<Citation[]>(row.citations, []),
    promptVersion,
    provider: String(row.provider),
    model: String(row.model),
    groundingStatus: row.grounding_status as AnswerResult["groundingStatus"],
    retrievedChunks: parseJson<[string, number][]>(row.retrieved_chunks, []).map(([chunkId, score]) => ({ chunkId, score })),
    toolCalls: parseJson<AnswerResult["toolCalls"]>(row.tool_calls, []),
    violations: [],
    grounding: parseJson<GroundingViolations>(row.violations, NO_VIOLATIONS),
    latencyMs: 0,
    rulesUnavailable: false,
    fallbackDepth: Number(row.fallback_depth),
  };
  r.latencyMs = deps.now().getTime() - started;
  await logAnswer(deps, q, qText, r, true);
  return r;
}

/** answer_log 한 행(거부 포함 전건 — §4.4). */
async function logAnswer(deps: Pick<AnswerDeps, "now">, q: ScopedQuery, question: string, r: AnswerResult, cacheHit = false): Promise<void> {
  await q.insertAnswerLog({
    answerId: r.answerId,
    question,
    normalizedQuestion: normalizeQuestion(question),
    promptVersion: r.promptVersion,
    provider: r.provider,
    model: r.model,
    fallbackDepth: r.fallbackDepth,
    retrievedChunks: JSON.stringify(r.retrievedChunks.map((c) => [c.chunkId, c.score])),
    toolCalls: JSON.stringify(r.toolCalls),
    answer: r.text,
    numbersUsed: JSON.stringify(r.numbersUsed),
    citations: JSON.stringify(r.citations),
    refused: r.refused,
    refuseReason: r.reason,
    groundingStatus: r.groundingStatus,
    latencyMs: r.latencyMs,
    cacheHit,
    createdAt: deps.now().toISOString(),
    violations: JSON.stringify(r.grounding),
  });
}

/**
 * 모델 답 없이 끝난 거부(§4.4·§6.2) — 고정 문구로 answer_log에 남긴다. 예산 소진 BUDGET·다른 설계사 ID 가드 OTHER_AGENT(v0.1.44)는 provider·model "none",
 * 공급자 실패 PROVIDER_ERROR(v0.1.34)는 마지막으로 시도한 공급자·모델·체인 순번(from).
 */
export async function refuseWithoutLlm(
  deps: Pick<AnswerDeps, "now" | "newId">,
  q: ScopedQuery,
  env: { PROMPT_VERSIONS?: string },
  question: string,
  reason: "BUDGET" | "PROVIDER_ERROR" | "OTHER_AGENT",
  from?: { provider: string; model: string; fallbackDepth: number },
): Promise<AnswerResult> {
  const qText = normalizeText(question).slice(0, QUESTION_MAX);
  const prompt = activePrompt(env, "answer");
  const r: AnswerResult = {
    answerId: deps.newId(),
    refused: true,
    reason,
    text: REFUSAL_TEXT[reason],
    numbersUsed: [],
    citations: [],
    promptVersion: `${prompt.name}/${prompt.version}`,
    provider: from?.provider ?? "none",
    model: from?.model ?? "none",
    groundingStatus: "NONE",
    retrievedChunks: [],
    toolCalls: [],
    violations: [],
    grounding: NO_VIOLATIONS,
    latencyMs: 0,
    rulesUnavailable: false,
    fallbackDepth: from?.fallbackDepth ?? 0,
  };
  await logAnswer(deps, q, qText, r);
  return r;
}
