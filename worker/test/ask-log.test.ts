import { createExecutionContext, env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { type AnswerOutput, normalizeQuestion } from "../src/llm/answer";
import { budgetCaps, rateScope, userScope } from "../src/llm/budget";
import { WORKERS_AI_MODEL } from "../src/llm/providers";
import { ASK_OUTCOMES, LOG_EVENTS } from "../src/obs/log";
import { captureConsole, eventsOf } from "./console";
import { HASH, login, seed } from "./fixture";

// PHASES Phase 7 항목 4 — /ask 운영 로그(설계서 v0.1.51 §7 "운영 로그"). 가짜 Groq(fetch)·가짜 AI 바인딩·가짜 Vectorize, D1은 로컬. LLM·외부 호출 없음.
// 경로마다: ask 줄이 정확히 하나, 필드 = answer_log 행·응답, llm 줄은 공급자 시도마다 하나, 어느 줄에도 질문(정규화 전·후)·답 본문·IP·쿠키·시크릿·툴 인자·4xx 메시지가 없다.
const IP = "203.0.113.77";
const CHUNK_ID = "rb-0123456789ab-a12-1";
const today = () => new Date().toISOString().slice(0, 10);
const out = (o: Partial<AnswerOutput>): AnswerOutput => ({ refused: false, reason: null, text: "", numbersUsed: [], citations: [], toolCalls: [], ...o });
const groqOk = (o: AnswerOutput) => new Response(JSON.stringify({ model: "openai/gpt-oss-120b", choices: [{ message: { content: JSON.stringify(o) } }], usage: null }), { status: 200, headers: { "content-type": "application/json" } });
const groq429 = () => new Response(JSON.stringify({ error: { message: "Rate limit reached for model in organization org_SECRET429 on tokens per day" } }), { status: 429, headers: { "content-type": "application/json", "retry-after": "7" } });
const SCHEMA_MSG = "Generated JSON does not match the expected schema. Please adjust your prompt.";
const FAILED_GEN = '{"text":"생성문 9,876,543원"}';
const groq400Schema = () => new Response(JSON.stringify({ error: { message: SCHEMA_MSG, type: "invalid_request_error", code: "json_validate_failed", failed_generation: FAILED_GEN } }), { status: 400, headers: { "content-type": "application/json" } });

/** Groq 자리 가짜 fetch — 순서대로 응답, 받은 요청 본문을 남긴다. Groq 밖 URL은 실패. */
function groqQueue(replies: Response[]) {
  const seen: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://api.groq.com/")) throw new Error(`예상 밖 외부 호출 ${url}`);
    seen.push(String(init?.body ?? ""));
    const r = replies.shift();
    if (!r) throw new Error("가짜 Groq 응답 없음");
    return r;
  });
  return seen;
}

/** AI 바인딩: 임베딩은 rules가 true면 성공(1024차원), 아니면 4006. Workers AI 답은 wai(객체면 답, Error면 던짐, 없으면 5006). 게이트웨이는 늘 던진다 → 직접 1회. */
const fakeAi = (o: { rules?: boolean; wai?: object | Error } = {}) => ({
  run: async (model: string) => {
    if (model === WORKERS_AI_MODEL) {
      if (o.wai instanceof Error) throw o.wai;
      if (o.wai) return { response: o.wai };
      throw new Error("5006: Error: oneOf at '/' not met (test)");
    }
    if (o.rules) return { data: [Array.from({ length: 1024 }, () => 0.01)] };
    throw new Error("4006: neurons (test)");
  },
  gateway: () => ({ run: async () => Promise.reject(new Error("AiGateway (test)")) }),
});
const fakeVectorize = { query: async () => ({ matches: [{ id: CHUNK_ID, score: 0.9 }] }) };

async function ask(cookie: string | null, body: unknown, envOver: Record<string, unknown> = {}): Promise<Response> {
  return worker.fetch(
    new Request("https://example.com/api/v1/me/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": IP, ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
    }),
    { ...env, AI: fakeAi(), BUDGET_WORKERS_AI: "80", ...envOver } as unknown as Env,
    createExecutionContext(),
  );
}

const loginApp = { fetch: async (r: Request) => worker.fetch(r, env, createExecutionContext()) };

const row = (answerId: string) =>
  env.DB.prepare("SELECT answer_id, refused, refuse_reason, grounding_status, provider, model, fallback_depth, prompt_version, cache_hit, stream_hash, tool_calls, violations, latency_ms FROM answer_log WHERE answer_id = ?")
    .bind(answerId)
    .first<Record<string, unknown>>();

type Line = Record<string, unknown>;
const ASK_KEYS = ["event", "status", "outcome", "refused", "reason", "groundingStatus", "provider", "model", "fallbackDepth", "llmCalls", "cacheHit", "latencyMs", "promptVersion", "streamHash", "rulesUnavailable", "tools", "violations", "answerId"];

/** ask 줄 = answer_log 행(그리고 200이면 응답 본문). latencyMs는 요청 처리 시간 — 파이프라인 시간(행)보다 작지 않다. */
async function expectMatchesRow(line: Line, res: Response, body: Record<string, unknown>) {
  expect(Object.keys(line)).toEqual(ASK_KEYS);
  const r = (await row(String(line.answerId)))!;
  expect(r, "answer_log 행").toBeTruthy();
  const v = JSON.parse(String(r.violations)) as Record<string, string[]>;
  expect(line).toMatchObject({
    status: res.status,
    answerId: r.answer_id,
    refused: r.refused === 1,
    reason: r.refuse_reason,
    groundingStatus: r.grounding_status,
    provider: r.provider,
    model: r.model,
    fallbackDepth: r.fallback_depth,
    promptVersion: r.prompt_version,
    cacheHit: r.cache_hit === 1,
    streamHash: String(r.stream_hash).slice(0, 12),
    tools: (JSON.parse(String(r.tool_calls)) as { tool: string }[]).map((t) => t.tool),
    violations: { g1: v.g1Shape!.length, g4: v.g4Missing!.length, g5: v.g5Unknown!.length, g6: v.g6Words!.length },
  });
  expect(line.latencyMs as number).toBeGreaterThanOrEqual(r.latency_ms as number);
  expect(body.answerId).toBe(r.answer_id);
  if (res.status === 200) {
    expect(line).toMatchObject({ refused: body.refused, reason: body.reason, provider: body.provider, model: body.model, fallbackDepth: body.fallbackDepth, cacheHit: body.cacheHit, groundingStatus: body.groundingStatus, promptVersion: body.promptVersion, rulesUnavailable: body.rulesUnavailable ?? false });
  }
}

/** 어느 줄에도 질문(정규화 전·후)·답 본문·IP·쿠키 값·시크릿·4xx 메시지가 없다. */
function expectNoLeak(calls: ReturnType<typeof captureConsole>, extra: string[]) {
  const all = JSON.stringify(calls.map((c) => c.args));
  const cookieValue = (c: string) => c.split("=").slice(1).join("=").slice(0, 24);
  const secrets = [env.SESSION_SECRET, env.POLICY_KEY_SECRET, env.GROQ_API_KEY, env.OPENROUTER_API_KEY].filter((x): x is string => typeof x === "string" && x.length > 0);
  expect(secrets).toHaveLength(4);
  for (const leak of [IP, ...secrets, SCHEMA_MSG, FAILED_GEN, "org_SECRET429", ...extra.map(cookieValue).filter((x) => x.length > 8), ...extra]) {
    expect(all, `로그에 ${leak.slice(0, 40)}`).not.toContain(leak);
  }
}

let cookie: string;
let calls: ReturnType<typeof captureConsole>;
beforeEach(async () => {
  await seed();
  for (const t of ["answer_log", "budget_counter", "rulebook_chunk"]) await env.DB.prepare(`DELETE FROM ${t}`).run();
  await env.DB.prepare("INSERT INTO rulebook_chunk (chunk_id, article, title, body, visibility, version, token_count) VALUES (?, '제12조', '수수료 한도의 산정', '제12조(수수료 한도의 산정) — 가상 규정 · 예시값', 'agent', '0123456789ab', 50)")
    .bind(CHUNK_ID)
    .run();
  cookie = await login(loginApp, 1);
  calls = captureConsole();
});
afterEach(() => vi.restoreAllMocks());

/** 한 경로: 질문 하나를 묻고 ask 줄 하나·llm 줄을 돌려준다. */
async function run(question: string, envOver: Record<string, unknown> = {}) {
  const before = calls.length;
  const res = await ask(cookie, { question }, envOver);
  const body = (await res.json()) as Record<string, unknown>;
  const mine = eventsOf(calls.slice(before) as never);
  const asks = mine.filter((l) => l.event === "ask");
  expect(asks, "ask 줄은 정확히 하나").toHaveLength(1);
  return { res, body, line: asks[0]!, llm: mine.filter((l) => l.event === "llm"), lines: mine };
}

describe("ask 줄 — 경로마다 정확히 한 줄, 값은 answer_log·응답과 같다", () => {
  it("정상 답(answered): 1단계 툴 → 2단계 답 PASS, 규정 검색 됨 — tools 이름만, llmCalls 2, llm 줄 2(groq ok depth 0)", async () => {
    const Q = "8월 시책 라인이 왜 줄었는지 알려줘?";
    const A = "8월 명세의 라인 구성을 정리했습니다. 라인 상세에서 직접 확인해 보세요.";
    groqQueue([groqOk(out({ toolCalls: [{ tool: "get_statement", args: { ym: "202608", policyNo: null, from: null, to: null } as never }] })), groqOk(out({ text: A }))]);
    const { res, body, line, llm, lines } = await run(Q, { AI: fakeAi({ rules: true }), VECTORIZE: fakeVectorize });
    expect([res.status, body.text, body.groundingStatus]).toEqual([200, A, "PASS"]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "answered", refused: false, reason: null, llmCalls: 2, cacheHit: false, rulesUnavailable: false, tools: ["get_statement"], violations: { g1: 0, g4: 0, g5: 0, g6: 0 }, promptVersion: "answer/v3", streamHash: HASH.slice(0, 12) });
    expect(calls.find((c) => (c.args[0] as Line).event === "ask")!.level).toBe("info");
    expect(llm).toEqual([0, 1].map(() => ({ event: "llm", provider: "groq", model: "openai/gpt-oss-120b", depth: 0, ok: true, httpStatus: null, kind: null, ms: expect.any(Number), retryAfterS: null, gatewayCache: null, shape: null, viaGateway: null, msg: null })));
    // 게이트웨이(AI_GATEWAY_ID copilot)가 던져 직접 1회 — 호출마다 한 줄
    expect(lines.filter((l) => l.event === "gateway_direct")).toEqual([0, 1].map(() => ({ event: "gateway_direct", provider: "groq", cause: "threw", httpStatus: null, msg: "AiGateway (test)" })));
    expectNoLeak(calls, [Q, normalizeQuestion(Q), A, cookie, "202608"]);
  });

  it("검증기 거부(grounding_fail): 근거 없는 숫자 → NOT_GROUNDED·FAIL, violations는 개수만(g4 ≥ 1)", async () => {
    const Q = "이번 달 실수령 얼마인지 바로 말해줘";
    const A = "이번 달 실수령은 1,234,567원입니다.";
    groqQueue([groqOk(out({ text: A, numbersUsed: ["1,234,567원"] }))]);
    const { res, body, line } = await run(Q);
    expect([res.status, body.reason]).toEqual([200, "NOT_GROUNDED"]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "grounding_fail", refused: true, groundingStatus: "FAIL", llmCalls: 1, rulesUnavailable: true, tools: [], violations: { g1: 0, g5: 0, g6: 0 } });
    // G4 위반 토큰 수 = answer_log.violations.g4Missing 길이(위 대조) — 토큰 값은 싣지 않는다
    expect((line.violations as { g4: number }).g4).toBeGreaterThan(0);
    // 규정 검색 실패(저하 ③) 한 줄 — 메시지만
    expect(eventsOf(calls, "rules_unavailable")).toEqual([{ event: "rules_unavailable", msg: "4006: neurons (test)" }]);
    expectNoLeak(calls, [Q, normalizeQuestion(Q), A, "1,234,567", String(body.text), cookie]);
  });

  it("모델 거부(refused): OUT_OF_SCOPE 고정 문구", async () => {
    const Q = "주말에 볼 만한 영화 추천해 줘요!";
    groqQueue([groqOk(out({ refused: true, reason: "OUT_OF_SCOPE", text: "영화는 모델이 쓴 거부 문장" }))]);
    const { res, body, line } = await run(Q);
    expect([res.status, body.reason]).toEqual([200, "OUT_OF_SCOPE"]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "refused", refused: true, reason: "OUT_OF_SCOPE", groundingStatus: "NONE", llmCalls: 1 });
    expectNoLeak(calls, [Q, normalizeQuestion(Q), String(body.text), "영화는 모델이 쓴 거부 문장"]);
  });

  it("예산 소진 429(budget): LLM 없이 BUDGET — provider none, llmCalls 0, llm 줄 없음, warn", async () => {
    const Q = "예산 다 쓴 뒤 8월 합계 질문";
    await env.DB.prepare("INSERT INTO budget_counter (scope, day, used) VALUES (?, ?, ?)").bind(await userScope(env.SESSION_SECRET, IP, today()), today(), budgetCaps(env).user).run();
    const { res, body, line, llm } = await run(Q);
    expect([res.status, body.reason]).toEqual([429, "BUDGET"]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "budget", refused: true, reason: "BUDGET", provider: "none", llmCalls: 0, cacheHit: false });
    expect(llm).toEqual([]);
    expect(calls.find((c) => (c.args[0] as Line).event === "ask")!.level).toBe("warn");
    expectNoLeak(calls, [Q, normalizeQuestion(Q), String(body.text)]);
  });

  it("공급자 둘 다 실패 503(provider_error): Groq 429 → Workers AI 5006 — llm 줄 2(실패 종류·상태), ask는 마지막 시도", async () => {
    const Q = "두 공급자가 모두 실패하는 질문입니다";
    groqQueue([groq429()]);
    const { res, body, line, llm } = await run(Q);
    expect([res.status, body.code]).toEqual([503, "PROVIDER_ERROR"]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "provider_error", refused: true, reason: "PROVIDER_ERROR", provider: "workers-ai", model: WORKERS_AI_MODEL, fallbackDepth: 1, llmCalls: 1 });
    expect(llm).toEqual([
      { event: "llm", provider: "groq", model: "openai/gpt-oss-120b", depth: 0, ok: false, httpStatus: 429, kind: "rate_limit", ms: expect.any(Number), retryAfterS: 7, gatewayCache: null, shape: null, viaGateway: null, msg: "groq 429" },
      { event: "llm", provider: "workers-ai", model: WORKERS_AI_MODEL, depth: 1, ok: false, httpStatus: 502, kind: "ai_5006", ms: expect.any(Number), retryAfterS: null, gatewayCache: null, shape: null, viaGateway: null, msg: "workers-ai: 5006: Error: oneOf at '/' not met (test)" },
    ]);
    expect(calls.find((c) => (c.args[0] as Line).event === "ask")!.level).toBe("warn");
    expectNoLeak(calls, [Q, normalizeQuestion(Q)]);
  });

  it("폴백 depth 1(Groq 429 → Workers AI 답): llm 줄 groq 실패 + workers-ai 성공(shape), ask fallbackDepth 1", async () => {
    const Q = "폴백으로 답이 오는 질문";
    const A = "명세 화면에서 라인별 내역을 볼 수 있습니다.";
    groqQueue([groq429()]);
    const { res, body, line, llm } = await run(Q, { AI: fakeAi({ wai: out({ text: A }) }) });
    expect([res.status, body.provider, body.text]).toEqual([200, "workers-ai", A]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "answered", provider: "workers-ai", fallbackDepth: 1, llmCalls: 1 });
    expect(llm.map((l) => [l.provider, l.depth, l.ok, l.httpStatus, l.kind, l.shape, l.viaGateway])).toEqual([
      ["groq", 0, false, 429, "rate_limit", null, null],
      ["workers-ai", 1, true, null, null, "response:object", false],
    ]);
    expectNoLeak(calls, [Q, normalizeQuestion(Q), A]);
  });

  it("json_validate_failed → 다음 공급자: llm 줄 groq 400 kind http400_json_validate_failed, 4xx 메시지·생성문은 싣지 않는다", async () => {
    const Q = "스키마 검증에 걸리는 질문";
    groqQueue([groq400Schema()]);
    const { res, body, line, llm } = await run(Q, { AI: fakeAi({ wai: out({ refused: true, reason: "OUT_OF_SCOPE" }) }) });
    expect([res.status, body.reason]).toEqual([200, "OUT_OF_SCOPE"]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "refused", provider: "workers-ai", fallbackDepth: 1, llmCalls: 1 });
    expect(llm[0]).toMatchObject({ provider: "groq", ok: false, httpStatus: 400, kind: "http400_json_validate_failed", msg: "groq 400 json_validate_failed" });
    expect(llm[1]).toMatchObject({ provider: "workers-ai", ok: true, depth: 1 });
    expectNoLeak(calls, [Q, normalizeQuestion(Q), "생성문", "9,876,543"]);
  });

  it("답 단위 재사용(cache_hit): 같은 정규화 질문 두 번째는 LLM 0 — 요청마다 ask 한 줄, 두 번째 cacheHit true", async () => {
    const Q1 = "8월 명세 설명해 줘?";
    const Q2 = "8월 명세 설명해 줘";
    const A = "이 달 명세는 기본 수수료만 있습니다.";
    groqQueue([groqOk(out({ text: A }))]);
    const rules = { AI: fakeAi({ rules: true }), VECTORIZE: fakeVectorize };
    const first = await run(Q1, rules);
    expect(first.line).toMatchObject({ outcome: "answered", cacheHit: false, llmCalls: 1 });
    const second = await run(Q2, rules);
    expect([second.res.status, second.body.cacheHit, second.body.text]).toEqual([200, true, A]);
    await expectMatchesRow(second.line, second.res, second.body);
    expect(second.line).toMatchObject({ outcome: "cache_hit", cacheHit: true, llmCalls: 0, refused: false, groundingStatus: "PASS", provider: "groq" });
    expect(second.llm).toEqual([]);
    expect(eventsOf(calls, "ask")).toHaveLength(2);
    expectNoLeak(calls, [Q1, Q2, normalizeQuestion(Q1), A]);
  });

  it("다른 설계사 ID 가드(guard): LLM 없이 OTHER_AGENT, llmCalls 0 — 질문 속 설계사 ID도 싣지 않는다", async () => {
    const Q = "A-1009 설계사 8월 수수료 보여줘";
    const { res, body, line, llm } = await run(Q);
    expect([res.status, body.reason]).toEqual([200, "OTHER_AGENT"]);
    await expectMatchesRow(line, res, body);
    expect(line).toMatchObject({ outcome: "guard", refused: true, reason: "OTHER_AGENT", provider: "none", llmCalls: 0 });
    expect(llm).toEqual([]);
    expectNoLeak(calls, [Q, normalizeQuestion(Q), "A-1009", String(body.text)]);
  });
});

describe("ask 줄 — 결과 없이 끝나는 경로(입력 오류·사람 확인·분당 제한·세션 없음·처리 안 된 예외)도 한 줄, 결과 필드는 null", () => {
  const NULLS = { refused: null, reason: null, groundingStatus: null, provider: null, model: null, fallbackDepth: null, cacheHit: null, rulesUnavailable: null, tools: null, violations: null, answerId: null };

  it.each([
    ["bad_request", 400, { question: "질문과 함께 보낸 다른 키", agentId: "A-1009" }, {}],
    ["turnstile", 403, { question: "사람 확인 없이 보낸 질문" }, { TURNSTILE_SECRET: "test-turnstile-secret" }],
  ] as [string, number, { question: string }, Record<string, unknown>][])("%s → %i", async (outcome, status, body, envOver) => {
    const res = await ask(cookie, body, envOver);
    expect(res.status).toBe(status);
    const asks = eventsOf(calls, "ask");
    expect(asks).toHaveLength(1);
    expect(asks[0]).toEqual({ event: "ask", status, outcome, ...NULLS, llmCalls: null, latencyMs: expect.any(Number), promptVersion: "answer/v3", streamHash: HASH.slice(0, 12) });
    expectNoLeak(calls, [body.question, cookie, "A-1009", "test-turnstile-secret"]);
  });

  it("rate_limited → 429, 세션 없음 → 401(unauthenticated, streamHash null)", async () => {
    const user = await userScope(env.SESSION_SECRET, IP, today());
    for (const t of [Date.now(), Date.now() + 60_000]) await env.DB.prepare("INSERT OR REPLACE INTO budget_counter (scope, day, used) VALUES (?, ?, 3)").bind(rateScope(user, new Date(t)), new Date(t).toISOString().slice(0, 10)).run();
    expect((await ask(cookie, { question: "분당 제한에 걸리는 질문" })).status).toBe(429);
    expect((await ask(null, { question: "세션 없이 보낸 질문" })).status).toBe(401);
    const asks = eventsOf(calls, "ask");
    expect(asks).toEqual([
      { event: "ask", status: 429, outcome: "rate_limited", ...NULLS, llmCalls: null, latencyMs: expect.any(Number), promptVersion: "answer/v3", streamHash: HASH.slice(0, 12) },
      { event: "ask", status: 401, outcome: "unauthenticated", ...NULLS, llmCalls: null, latencyMs: expect.any(Number), promptVersion: "answer/v3", streamHash: null },
    ]);
    expectNoLeak(calls, ["분당 제한에 걸리는 질문", "세션 없이 보낸 질문"]);
  });

  it("처리 안 된 예외 → 500: ask 줄 outcome error(level error) + unhandled 줄(메시지만), GET /me/ask에는 ask 줄이 없다", async () => {
    const Q = "없는 프롬프트 버전에서 보낸 질문";
    const res = await ask(cookie, { question: Q }, { PROMPT_VERSIONS: "answer=v99" });
    expect(res.status).toBe(500);
    const asks = eventsOf(calls, "ask");
    expect(asks).toHaveLength(1);
    expect(asks[0]).toMatchObject({ status: 500, outcome: "error", promptVersion: null, llmCalls: 0 });
    expect(calls.find((c) => (c.args[0] as Line).event === "ask")!.level).toBe("error");
    const un = eventsOf(calls, "unhandled");
    expect(un).toHaveLength(1);
    expect(un[0]).toMatchObject({ event: "unhandled", method: "POST", name: expect.any(String), msg: expect.any(String) });
    expect(Object.keys(un[0]!)).toEqual(["event", "method", "route", "name", "msg"]);
    const get = await worker.fetch(new Request("https://example.com/api/v1/me/ask", { headers: { Cookie: cookie } }), env, createExecutionContext());
    expect(get.status).toBe(404);
    expect(eventsOf(calls, "ask")).toHaveLength(1);
    expectNoLeak(calls, [Q, normalizeQuestion(Q)]);
  });
});

describe("닫힌 목록", () => {
  it("outcome·event 목록(설계서 v0.1.51 표와 같다)", () => {
    expect(ASK_OUTCOMES).toEqual(["answered", "refused", "grounding_fail", "cache_hit", "guard", "budget", "rate_limited", "provider_error", "turnstile", "bad_request", "unauthenticated", "error"]);
    expect(LOG_EVENTS).toEqual(["ask", "llm", "gateway_direct", "rules_unavailable", "turnstile", "cron_purge", "unhandled"]);
  });
});
