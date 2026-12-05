// 자유 질문·답변 재현 API(설계서 §4.3·§4.4·§7, PHASES Phase 4 항목 4).
//   POST /api/v1/me/ask {question}  → 답변 파이프라인(llm/answer.ts). 예산(설계서 v0.1.27 §6.2 — llm/budget.ts): 사용자(ip 솔트 해시)·전역 1씩,
//                                     공급자는 폴백 체인(groq → workers-ai → openrouter)이 호출마다 1씩. 저하 모드 ①②③은 아래.
//   GET  /api/v1/answers/{id}       → 이 설계사의 answer_log 한 행(화면 7 답변 재현). LLM을 부르지 않는다 —
//                                     툴은 저장된 인자로 다시 실행해(읽기 전용·결정론) 결과와 resultHash 일치 여부를, 검색 청크는 본문을 붙인다.
// 저하 ①: 예산 소진(사용자·전역·시도할 공급자 전부) → LLM 없이 429 + BUDGET 고정 문구 + retryAfterSeconds(다음 00:00 UTC) — 거부도 answer_log에 남는다(§4.4).
// 순서(설계서 v0.1.29): 사람 확인(Turnstile 쿠키) → 레이트 리밋(분당 3) → 답 단위 재사용(24시간 같은 키 — LLM·임베딩·예산 0) → 예산 → LLM(AI Gateway 경유).
// 저하 ②: 시도한 공급자가 모두 429·5xx·타임아웃 → 503. 저하 ③: 규정 검색 불가 → 툴만으로 답하고 rulesUnavailable·dataStatus DEGRADED.
// 운영 로그(설계서 v0.1.51): askLogging이 /ask 요청 하나가 끝날 때 `ask` 한 줄 — postAsk는 c.var.askTrace에 결과 분류만 적는다. 질문·답 본문은 싣지 않는다.
import type { Context } from "hono";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { rulebookChunks, type ScopedQuery } from "../db/ScopedQuery";
import { type AnswerResult, answerQuestion, cloudflareDeps, hash16, otherAgentIds, refuseWithoutLlm, reuseAnswer } from "../llm/answer";
import { anyProviderLeft, budgetCaps, countStat, effectiveCaps, questionsLeft, reserveProvider, reserveQuestion, reserveRate, usageOn, userScope, utcDay, withKeys } from "../llm/budget";
import { activePrompt } from "../llm/promptRegistry";
import { fallbackChain, type GatewayRunner, groq, groq429Stub, openrouter, type Provider, ProviderError, ProvidersExhausted, ProvidersFailed, traced, workersAi } from "../llm/providers";
import { type AskLogFields, type AskOutcome, type LogLevel, logEvent } from "../obs/log";
import { type AppEnv, common, DISCLAIMER, invalidRequest, notFound, problem } from "./http";
import { InvalidToolCall, parseToolCall, runTool, serialize } from "../tools";
import { requireSession } from "./session";
import { humanVerified } from "./turnstile";
/** 설계서 v0.1.36 §6.3: Workers AI 폴백의 schema_hint 활성 버전(PROMPT_VERSIONS — 없으면 v1). */
const schemaHintOf = (env: { PROMPT_VERSIONS?: string }) => {
  const p = activePrompt(env, "schema_hint");
  return { body: p.body, version: p.version };
};

const QUESTION_MAX = 500;
const ANSWER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** 답변 응답은 질문마다 다르다 — 캐시하지 않는다(no-store). 공통 필드·고정 문구는 읽기 API와 같다. degraded면 dataStatus DEGRADED(저하 ③). */
function answerJson(c: Context<AppEnv>, body: object, status: 200 | 429 = 200, degraded = false): Response {
  return c.json({ ...common(c.get("scope")), ...(degraded ? { dataStatus: "DEGRADED" } : {}), ...body, disclaimer: DISCLAIMER }, status, { "Cache-Control": "no-store", Vary: "Cookie" });
}

/** 요청자 IP(Cloudflare가 붙이는 헤더). 없으면(로컬·시험) 한 묶음으로 센다. 원문은 userScope 안에서 해시만 남는다. */
export const clientIp = (c: Context<AppEnv>) => c.req.header("CF-Connecting-IP") ?? "local";

/** 다음 00:00 UTC까지 초(예산 카운터의 날 경계). */
export function secondsToUtcMidnight(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.ceil((next - now.getTime()) / 1000);
}

/** /ask 한 건의 운영 로그 재료(설계서 v0.1.51) — postAsk가 채우고 askLogging이 한 줄로 낸다. 본문은 담지 않는다(AnswerResult에서 필드만 뽑는다). */
export interface AskTrace {
  outcome: AskOutcome | null;
  result: AnswerResult | null;
  cacheHit: boolean | null;
  /** LLM 단계 호출 수(공급자 체인에 들어가 답이나 ProviderError로 끝난 호출 — 시도 수는 llm 줄). 체인을 만들기 전에 끝났으면 null. */
  calls: { n: number } | null;
}

const newTrace = (): AskTrace => ({ outcome: null, result: null, cacheHit: null, calls: null });

/** 체인 호출을 센다(동작은 그대로 — 결과·오류를 그대로 넘긴다). ProvidersExhausted(시도 0)는 세지 않는다. */
function counting(p: Provider, calls: { n: number }): Provider {
  return {
    name: p.name,
    async structured(req) {
      try {
        const r = await p.structured(req);
        calls.n++;
        return r;
      } catch (e) {
        if (e instanceof ProviderError) calls.n++;
        throw e;
      }
    },
  };
}

const answerVersion = (env: { PROMPT_VERSIONS?: string }): string | null => {
  try {
    const p = activePrompt(env, "answer");
    return `${p.name}/${p.version}`;
  } catch {
    return null;
  }
};

/** 응답 상태 → 로그 수준. 저하 ②(503)는 예정된 저하라 warn, 처리 안 된 예외(500)만 error. */
const levelOf = (status: number): LogLevel => (status < 400 ? "info" : status >= 500 && status !== 503 ? "error" : "warn");

/** `ask` 한 줄의 필드(설계서 v0.1.51 표). 결과가 없으면(입력 오류·사람 확인·분당 제한·세션 없음) 결과 필드는 null. */
export function askFields(t: AskTrace, o: { status: number; errored: boolean; latencyMs: number; streamHash: string | null; promptVersion: string | null }): AskLogFields {
  const r = t.result;
  const g = r?.grounding;
  const outcome: AskOutcome = o.errored ? "error" : (t.outcome ?? (o.status === 401 ? "unauthenticated" : o.status === 400 ? "bad_request" : "error"));
  return {
    status: o.status,
    outcome,
    refused: r ? r.refused : null,
    reason: r?.reason ?? null,
    groundingStatus: r?.groundingStatus ?? null,
    provider: r?.provider ?? null,
    model: r?.model ?? null,
    fallbackDepth: r ? r.fallbackDepth : null,
    llmCalls: t.calls ? t.calls.n : null,
    cacheHit: t.cacheHit,
    latencyMs: o.latencyMs,
    promptVersion: r?.promptVersion ?? o.promptVersion,
    streamHash: o.streamHash ? o.streamHash.slice(0, 12) : null,
    rulesUnavailable: r ? r.rulesUnavailable : null,
    tools: r ? r.toolCalls.map((x) => String(x.tool)) : null,
    violations: g ? { g1: g.g1Shape.length, g4: g.g4Missing.length, g5: g.g5Unknown.length, g6: g.g6Words.length } : null,
    answerId: r?.answerId ?? null,
  };
}

/**
 * POST /me/ask 운영 로그(설계서 v0.1.51): 세션 미들웨어보다 앞에 붙여 모든 종료 경로(401·400·403·429·503·200·처리 안 된 예외)에서 정확히 한 줄.
 * latencyMs = 이 미들웨어가 잰 요청 처리 시간(answer_log.latency_ms는 답변 파이프라인 시간 — 그보다 작거나 같다). 로그가 실패해도 응답은 그대로.
 */
export const askLogging = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.method !== "POST") return next();
  const t0 = Date.now();
  const trace = newTrace();
  c.set("askTrace", trace);
  let errored = false;
  try {
    await next();
  } catch (e) {
    errored = true;
    throw e;
  } finally {
    try {
      const status = errored ? 500 : c.res.status;
      const fields = askFields(trace, { status, errored: errored || Boolean(c.error), latencyMs: Date.now() - t0, streamHash: c.get("scope")?.stream.streamHash ?? null, promptVersion: answerVersion(c.env) });
      logEvent(levelOf(status), "ask", fields);
    } catch {
      // 운영 로그 실패는 응답을 바꾸지 않는다
    }
  }
});

/** POST /me/ask — me 라우터(세션 미들웨어 뒤)에 붙인다. */
export async function postAsk(c: Context<AppEnv>): Promise<Response> {
  const trace = c.get("askTrace") ?? newTrace();
  const done = (outcome: AskOutcome, res: Response, result: AnswerResult | null = null, cacheHit: boolean | null = null) => {
    Object.assign(trace, { outcome, result, cacheHit });
    return res;
  };
  const { q } = c.get("scope");
  const body = (await c.req.json().catch(() => null)) as { question?: unknown } | null;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question || question.length > QUESTION_MAX || Object.keys(body ?? {}).some((k) => k !== "question")) return done("bad_request", invalidRequest(c));

  // Turnstile(설계서 v0.1.29 §9): TURNSTILE_SECRET이 있는 환경이면 24시간 사람 확인 쿠키가 있어야 한다
  if (!(await humanVerified(c))) return done("turnstile", problem(c, 403, "TURNSTILE_REQUIRED"));
  const now = new Date();
  const day = utcDay(now);
  const user = await userScope(c.env.SESSION_SECRET, clientIp(c), day);
  // 설정 상한(env·키). 차감에 쓰는 상한은 아래 예산 조회 뒤 평가 배치 예약을 뺀 실효 상한으로 바꾼다(설계서 v0.1.54 §6.2)
  const configured = withKeys(budgetCaps(c.env), c.env);
  let caps = configured;
  // 응답마다 붙이는 오늘 남은 질문(설계서 v0.1.33 — 그 요청을 센 뒤 값, 화면 4 칩). questionsLeft가 예약을 직접 읽어 실효 상한으로 센다(설정 상한을 넘긴다)
  const left = () => questionsLeft(c.env.DB, configured, user, day);
  // 레이트 리밋(설계서 v0.1.29 §7 — 예산과 별도, 맨 앞): IP당 분당 3회. 넘으면 answer_log 없이 429 RATE_LIMITED + Retry-After(다음 분까지)
  const rate = await reserveRate(c.env.DB, user, now);
  if (!rate.ok) return done("rate_limited", problem(c, 429, "RATE_LIMITED", { "Retry-After": String(rate.retryAfterSeconds) }, { budget: await left() }));
  // AI Gateway(설계서 v0.1.29 §6.4): AI_GATEWAY_ID가 있을 때만 — 바인딩 gateway()는 실제로 부를 때 만든다
  const gwId = c.env.AI_GATEWAY_ID || null;
  const gw: GatewayRunner | null = gwId ? () => c.env.AI.gateway(gwId) : null;
  // 설계서 v0.1.35 로컬 재현: env.record의 FAKE_GROQ_429=1이면 Groq 자리에 429 스텁 — 배포(TURNSTILE_SECRET 있음)에서는 무시
  const fakeGroq429 = c.env.FAKE_GROQ_429 === "1" && !c.env.TURNSTILE_SECRET;
  const providers = [fakeGroq429 ? groq429Stub() : groq(c.env, fetch, undefined, gw), workersAi(c.env.AI, gwId, schemaHintOf(c.env)), openrouter(c.env, fetch, undefined, gw)];
  // 공급자 차감은 부를 때의 caps(실효 상한 — LLM은 아래 예산 조회 뒤에만 부른다)
  const chain = fallbackChain(providers, (name) => reserveProvider(c.env.DB, caps, name, day));
  trace.calls = { n: 0 };
  const deps = cloudflareDeps(c.env, counting(traced(chain, c.env, c.env.DB), trace.calls));
  const budgetRefusal = async () => {
    const b = await refuseWithoutLlm(deps, q, c.env, question, "BUDGET");
    await countStat(c.env.DB, "refuse:BUDGET", day);
    return done("budget", answerJson(c, { answerId: b.answerId, refused: true, reason: "BUDGET", text: b.text, retryAfterSeconds: secondsToUtcMidnight(now), promptVersion: b.promptVersion, budget: await left() }, 429), b, false);
  };
  // 다른 설계사 ID 가드(설계서 v0.1.44 §4.4·§6.2) — LLM·임베딩 없이 OTHER_AGENT. 질문 예산은 차감하지 않는다(분당 제한은 위에서 이미 셌다)
  if (otherAgentIds(question, q.agentId).length) {
    const g = await refuseWithoutLlm(deps, q, c.env, question, "OTHER_AGENT");
    await countStat(c.env.DB, "refuse:OTHER_AGENT", day);
    return done("guard", answerJson(c, { ...answerBody(g, false), budget: await left() }), g, false);
  }
  // 답 단위 재사용 — 예산 검사보다 먼저(캐시 히트는 예산 미차감). 소진된 날에도 같은 질문의 원래 답은 돌려준다
  const reused = await reuseAnswer(deps, q, c.env, question);
  if (reused) {
    await countStat(c.env.DB, "cache:hit", day);
    return done("cache_hit", answerJson(c, { ...answerBody(reused, true), budget: await left() }), reused, true);
  }
  // 저하 ① — 시도할 공급자가 하나도 없으면 임베딩도 부르지 않는다(읽기만, 차감 없음 — 경합으로 그 뒤 소진되면 체인이 ProvidersExhausted)
  const usage = await usageOn(c.env.DB, configured, day);
  if (!anyProviderLeft(usage)) return budgetRefusal();
  // 평가 배치 예약(v0.1.54): 같은 조회에 든 예약 행으로 실효 상한 — 이 뒤 질문·공급자 차감은 그 상한으로(한 문장 UPDATE 그대로).
  // 예약이 이 조회 뒤에 들어오면 이 요청은 옛 상한으로 끝난다(진행 중인 요청 1건까지 허용 — 설계서 §6.2)
  caps = effectiveCaps(configured, usage.reserved);
  // 저하 ① — 사용자·전역(질문 1건에 1)
  if (!(await reserveQuestion(c.env.DB, caps, user, day)).ok) return budgetRefusal();
  let r: AnswerResult;
  try {
    r = await answerQuestion(deps, q, c.env, question);
  } catch (e) {
    // 저하 ① — 시도할 공급자가 모두 오늘 상한(Workers AI는 설명 배치 중 0)
    if (e instanceof ProvidersExhausted) return budgetRefusal();
    if (e instanceof ProviderError) {
      // 저하 ② — 시도한 공급자가 모두 실패(시도마다 llm 줄, 이 요청은 ask 줄 outcome provider_error — 키·본문 없음). v0.1.34: answer_log 거부 행 PROVIDER_ERROR(마지막 시도) +
      // 공개 분포 stat:refuse:provider_error + 시도마다 stat:err:<공급자>:<종류>(D1로 진단). 질문 예산은 이미 1 차감(되돌리지 않는다)
      const attempts = e instanceof ProvidersFailed ? e.attempts : [];
      const last = attempts.at(-1);
      const b = await refuseWithoutLlm(deps, q, c.env, question, "PROVIDER_ERROR", last && { provider: last.provider, model: last.model, fallbackDepth: last.depth });
      await Promise.all([countStat(c.env.DB, "refuse:PROVIDER_ERROR", day), ...attempts.map((a) => countStat(c.env.DB, `err:${a.provider}:${a.kind}`, day))]);
      return done("provider_error", problem(c, 503, "PROVIDER_ERROR", {}, { answerId: b.answerId, budget: await left() }), b, false);
    }
    throw e;
  }
  // 공개 /budget 분포(설계서 v0.1.28): 답한 공급자의 체인 순번·거부 사유·캐시(답 단위 — LLM을 불렀으면 miss)·저하 ③
  await Promise.all([
    countStat(c.env.DB, `depth:${Math.min(2, r.fallbackDepth) as 0 | 1 | 2}`, day),
    countStat(c.env.DB, "cache:miss", day),
    ...(r.refused && r.reason ? [countStat(c.env.DB, `refuse:${r.reason}`, day)] : []),
    ...(r.rulesUnavailable ? [countStat(c.env.DB, "degraded:rules", day)] : []),
    // 툴 결과 v2의 미등록 코드(설계서 v0.1.44 §4.3.2) — 답 하나에 1
    ...(r.unregisteredLabels ? [countStat(c.env.DB, "label:unregistered", day)] : []),
  ]);
  const outcome: AskOutcome = !r.refused ? "answered" : r.groundingStatus === "FAIL" ? "grounding_fail" : "refused";
  return done(outcome, answerJson(c, { ...answerBody(r, false), budget: await left() }, 200, r.rulesUnavailable), r, false);
}

function answerBody(r: AnswerResult, cacheHit: boolean) {
  return {
    answerId: r.answerId,
    refused: r.refused,
    reason: r.reason,
    text: r.text,
    numbersUsed: r.numbersUsed,
    citations: r.citations,
    toolCalls: r.toolCalls,
    provider: r.provider,
    model: r.model,
    promptVersion: r.promptVersion,
    groundingStatus: r.groundingStatus,
    cacheHit,
    latencyMs: r.latencyMs,
    fallbackDepth: r.fallbackDepth,
    // 저하 ③(설계서 v0.1.27): 규정 없이 툴만으로 답했다
    ...(r.rulesUnavailable ? { rulesUnavailable: true } : {}),
  };
}

const parseList = (s: unknown): unknown[] => {
  if (typeof s !== "string") return [];
  try {
    const v = JSON.parse(s) as unknown;
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/** answer_log.violations → {g1Shape, g4Missing, g5Unknown, g6Words}(문자열 배열만), 없거나 모양이 다르면 null. g1Shape가 없는 행(v0.1.26 이전)은 []. */
function parseViolations(s: unknown): { g1Shape: string[]; g4Missing: string[]; g5Unknown: string[]; g6Words: string[] } | null {
  if (typeof s !== "string") return null;
  try {
    const v = JSON.parse(s) as Record<string, unknown>;
    const arr = (x: unknown) => (Array.isArray(x) && x.every((t) => typeof t === "string") ? (x as string[]) : null);
    const [g1Shape, g4Missing, g5Unknown, g6Words] = [v.g1Shape === undefined ? [] : arr(v.g1Shape), arr(v.g4Missing), arr(v.g5Unknown), arr(v.g6Words)];
    return g1Shape && g4Missing && g5Unknown && g6Words ? { g1Shape, g4Missing, g5Unknown, g6Words } : null;
  } catch {
    return null;
  }
}

interface LoggedToolCall {
  tool?: unknown;
  args?: unknown;
  resultHash?: unknown;
}

/**
 * 화면 7 재현(설계서 §7 "툴 결과"): 저장된 인자로 툴을 다시 실행한다 — 툴은 읽기 전용이고 같은 활성 스트림이면 결과가 같다.
 * reproduced = 지금 결과의 해시가 답변 때 resultHash와 같은가. 인자가 지금 검사를 통과하지 못하면 결과 없이 reproduced false.
 */
async function replayTools(q: ScopedQuery, logged: readonly unknown[]) {
  const out = [];
  for (const raw of logged) {
    const t = (raw ?? {}) as LoggedToolCall;
    const base = { tool: t.tool, args: t.args, resultHash: t.resultHash };
    try {
      const r = await runTool({ q }, parseToolCall({ tool: t.tool, args: t.args }));
      const now = await hash16(serialize(r.data));
      out.push({ ...base, result: r.data, truncated: r.truncated, reproduced: now === t.resultHash });
    } catch (e) {
      if (!(e instanceof InvalidToolCall)) throw e;
      out.push({ ...base, reproduced: false });
    }
  }
  return out;
}

/** GET /answers/{id} — 이 설계사 행만(남의 답변은 404). */
export const answers = new Hono<AppEnv>();
answers.use("*", requireSession);
answers.get("/:answerId", async (c) => {
  const id = c.req.param("answerId");
  if (!ANSWER_ID.test(id)) return notFound(c);
  const row = await c.get("scope").q.answerLog(id);
  if (!row) return notFound(c);
  const retrieved = parseList(row.retrieved_chunks).flatMap((x) => (Array.isArray(x) && typeof x[0] === "string" ? [{ chunkId: x[0], score: x[1] as unknown }] : []));
  // 본문은 visibility=agent 행만(rulebookChunks) — internal 청크는 재현 화면에도 나가지 않는다
  const bodies = new Map((await rulebookChunks(c.env.DB, retrieved.map((r) => r.chunkId))).map((r) => [r.chunk_id, r]));
  return answerJson(c, {
    answerId: row.answer_id,
    question: row.question,
    normalizedQuestion: row.normalized_question,
    answer: row.answer,
    refused: row.refused === 1,
    reason: row.refuse_reason,
    groundingStatus: row.grounding_status,
    numbersUsed: parseList(row.numbers_used),
    // 0006(설계서 v0.1.25): 위반 토큰 — 0006 이전 행은 null
    violations: parseViolations(row.violations),
    citations: parseList(row.citations),
    retrievedChunks: retrieved.map((r) => {
      const b = bodies.get(r.chunkId);
      return b ? { ...r, article: b.article, title: b.title, body: b.body, version: b.version } : r;
    }),
    toolCalls: await replayTools(c.get("scope").q, parseList(row.tool_calls)),
    promptVersion: row.prompt_version,
    provider: row.provider,
    model: row.model,
    fallbackDepth: row.fallback_depth,
    latencyMs: row.latency_ms,
    createdAt: row.created_at,
  });
});
