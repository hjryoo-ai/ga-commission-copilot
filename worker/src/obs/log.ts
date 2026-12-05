// 운영 로그(설계서 v0.1.51 §7 "운영 로그", PHASES Phase 7 항목 4): Workers Logs가 필드를 색인하도록 객체 하나를 console에 그대로 넘긴다
// (공식 문서 workers-logs "Logging structured JSON objects" — 예시가 모두 console.log({…})). 한 호출 = console.<level> 한 번 = 객체 한 개.
// 이벤트 이름은 닫힌 목록(LOG_EVENTS). 싣지 않는 것: 질문·답 본문(정규화 전·후), 툴 인자·결과 값, IP·쿠키·세션 값, 시크릿, 공급자 4xx 메시지.
// 값은 JSON으로 다시 읽히는 것만(undefined·NaN은 null로) — 숫자·문자열·불리언·null과 그 배열·객체.

export const LOG_EVENTS = ["ask", "llm", "gateway_direct", "rules_unavailable", "turnstile", "cron_purge", "unhandled"] as const;
export type LogEventName = (typeof LOG_EVENTS)[number];
export type LogLevel = "info" | "warn" | "error";

/** 오류 메시지 길이 상한(지금까지의 텍스트 로그와 같게 — 게이트웨이·Turnstile 120, 규정 검색·처리 안 된 예외 200). */
export const MSG_MAX = { short: 120, long: 200 } as const;

type Scalar = string | number | boolean | null;
export type LogValue = Scalar | readonly LogValue[] | { readonly [k: string]: LogValue };

/** /ask 결과 분류(닫힌 값 — 설계서 v0.1.51). 응답 상태와 1:1이 아니다(200 안에 answered·refused·grounding_fail·cache_hit·guard). */
export const ASK_OUTCOMES = ["answered", "refused", "grounding_fail", "cache_hit", "guard", "budget", "rate_limited", "provider_error", "turnstile", "bad_request", "unauthenticated", "error"] as const;
export type AskOutcome = (typeof ASK_OUTCOMES)[number];

/** `ask` — /ask 요청 하나가 끝날 때 한 줄. 값이 없으면 null. */
export interface AskLogFields {
  status: number;
  outcome: AskOutcome;
  refused: boolean | null;
  reason: string | null;
  groundingStatus: string | null;
  provider: string | null;
  model: string | null;
  fallbackDepth: number | null;
  llmCalls: number | null;
  cacheHit: boolean | null;
  latencyMs: number;
  promptVersion: string | null;
  streamHash: string | null;
  rulesUnavailable: boolean | null;
  tools: string[] | null;
  violations: { g1: number; g4: number; g5: number; g6: number } | null;
  answerId: string | null;
}

/** `llm` — 공급자 시도 하나당 한 줄(폴백 체인). 실패 메시지는 ProviderError.message(공급자·상태·코드 — 4xx 본문 없음). */
export interface LlmLogFields {
  provider: string;
  model: string;
  depth: number;
  ok: boolean;
  httpStatus: number | null;
  kind: string | null;
  ms: number;
  retryAfterS: number | null;
  gatewayCache: string | null;
  shape: string | null;
  viaGateway: boolean | null;
  msg: string | null;
}

interface EventFields {
  ask: AskLogFields;
  llm: LlmLogFields;
  /** 게이트웨이 자체 오류로 공급자를 직접 한 번 더(threw = 바인딩이 던짐, status = 404·게이트웨이 형식 오류 본문). */
  gateway_direct: { provider: string; cause: "threw" | "status"; httpStatus: number | null; msg: string | null };
  /** 질의 임베딩·Vectorize 실패 — 규정 없이 툴만으로(저하 ③). */
  rules_unavailable: { msg: string };
  /** POST /me/turnstile 실패(siteverify_error = 503, rejected = 403). reason은 Siteverify error-codes 또는 hostname. */
  turnstile: { result: "siteverify_error" | "rejected"; reason: string | null; msg: string | null };
  cron_purge: { rlRowsPurged: number };
  unhandled: { method: string; route: string; name: string; msg: string };
}
export type LogFields<E extends LogEventName> = EventFields[E];

const clean = (v: unknown): LogValue => {
  if (v === undefined || v === null) return null;
  if (typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (Array.isArray(v)) return v.map(clean);
  if (typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, clean(x)]));
  return String(v);
};

/** 한 줄 = { event, ...fields }. event 키는 fields가 덮지 못한다. */
export function logLine<E extends LogEventName>(event: E, fields: LogFields<E>): Record<string, LogValue> {
  const rest = clean(fields) as Record<string, LogValue>;
  delete rest.event;
  return { event, ...rest };
}

export function logEvent<E extends LogEventName>(level: LogLevel, event: E, fields: LogFields<E>): void {
  console[level](logLine(event, fields));
}

/** 오류 메시지(잘라서). Error가 아니면 String. */
export const errMsg = (e: unknown, max: number = MSG_MAX.long): string => String(e instanceof Error ? e.message : e).slice(0, max);
