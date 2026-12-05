// D1 접근의 유일한 통로(CLAUDE.md 규약 3, 설계서 v0.1.12 §5.1·§7, PHASES Phase 2 항목 2).
// - ScopedQuery: 생성자에서 tenant_id·agent_id·활성 스트림(슬롯)을 받고, 모든 SQL에 `tenant_id = ? AND agent_id = ?`를 붙여 바인딩한다.
//   agent_id 열이 없는 표(policy_limit_history)는 소유 원장 부분 질의로 같은 두 조건을 건다(설계서 v0.1.12 §7).
// - 읽기 모델 8표는 A/B 슬롯 두 벌이다. 슬롯 표 이름은 이 파일의 slotTable()만 만든다 — 다른 코드에는 슬롯 접미 리터럴이 없다(아키텍처 테스트).
// - 활성 슬롯은 stream_meta(전역 표, 테넌트 열 없음)의 active=1 한 행. 요청마다 읽는다 — 슬롯을 캐시하면 전환 뒤에도 옛 슬롯을 읽는다.
//   isolate 캐시는 stream_hash를 키로 한 파생 값만(cachedForStream).
// 식별자(표·열·정렬)는 허용 목록·패턴으로 막고, 값은 전부 바인딩한다. 금액 계산은 하지 않는다(규약 2 — DerivedNumbers).

/** 데모 테넌트(gen/world/rules/tables.ts TENANT와 같은 값 — worker는 gen을 import하지 않는다). */
export const DEMO_TENANT = "T1";

export type Slot = "a" | "b";

export interface ActiveStream {
  streamHash: string;
  slot: Slot;
}

/** stream_meta 활성 행(설계서 v0.1.11 — line_count는 적재기 ⑤ 재검사 값). */
export interface StreamMeta extends ActiveStream {
  generatedAt: string;
  lineCount: number | null;
}

/** 읽기 모델 8표(설계서 §5.1). */
export const READ_MODEL = [
  "agent_profile",
  "earnings_line",
  "earnings_month",
  "policy_limit",
  "policy_limit_history",
  "deferral_item",
  "clawback_item",
  "policy_flag",
] as const;
export type ReadModelTable = (typeof READ_MODEL)[number];

/** agent_id 열이 없는 표 → 소유 표와 잇는 키. */
const OWNED_VIA: Partial<Record<ReadModelTable, { key: string; owner: ReadModelTable }>> = {
  policy_limit_history: { key: "ledger_id", owner: "policy_limit" },
};

export const EXPLANATION_KINDS = ["LINE", "LIMIT", "MONTH_DIFF"] as const;
export type ExplanationKind = (typeof EXPLANATION_KINDS)[number];

/** explanation 표 행(설계서 §5.1). */
export interface ExplanationRow {
  text: string;
  cited_fields: string;
  numbers_used: string;
  grounding_status: string;
  prompt_version: string;
  model: string;
}

/** answer_log 행(설계서 §5.1 — JSON 열은 문자열로). */
export interface AnswerLogRow {
  answerId: string;
  question: string;
  normalizedQuestion: string;
  promptVersion: string;
  provider: string;
  model: string;
  fallbackDepth: number;
  retrievedChunks: string;
  toolCalls: string;
  answer: string | null;
  numbersUsed: string | null;
  citations: string | null;
  refused: boolean;
  refuseReason: string | null;
  groundingStatus: "PASS" | "FAIL" | "NONE";
  latencyMs: number;
  cacheHit: boolean;
  createdAt: string;
  /** 0006(설계서 v0.1.25): JSON {g4Missing[], g5Unknown[], g6Words[]} — 거부·PASS 모두. */
  violations: string;
}

export const SIM_STUB_KINDS = ["POLICY_EVENT"] as const;
export type SimStubKind = (typeof SIM_STUB_KINDS)[number];

/** sim_stub 표 행(설계서 §5.1 — response는 상위 §4.3 policy-event 응답 JSON 문자열). */
export interface SimStubRow {
  policy_no: string;
  kind: SimStubKind;
  response: string;
  rule_snapshot_id: string;
}

const IDENT = /^[a-z][a-z0-9_]*$/;
type Scalar = string | number;
type Value = Scalar | null;
type Op = "=" | "<" | "<=" | ">" | ">=";

/** 조건: 값(=), [비교 연산자, 값], ["IN", 값 목록], ["BETWEEN", 하한, 상한], ["IS NULL"] / ["IS NOT NULL"]. */
export type Cond =
  | Value
  | readonly [Op, Value]
  | readonly ["IN", readonly Scalar[]]
  | readonly ["BETWEEN", Scalar, Scalar]
  | readonly ["IS NULL"]
  | readonly ["IS NOT NULL"];

export interface WhereOptions {
  /** 열 → 조건. tenant_id·agent_id는 넣지 않는다(생성자 값이 붙는다). */
  where?: Readonly<Record<string, Cond>>;
}

export interface SelectOptions extends WhereOptions {
  columns: readonly string[];
  distinct?: boolean;
  /** "열" 또는 "열 DESC"를 쉼표로. */
  orderBy?: string;
  limit?: number;
  offset?: number;
}

const COMPARE: readonly string[] = ["=", "<", "<=", ">", ">="];
/** IN 목록 상한 — D1 바인딩 변수 수 제한(100) 안에서 범위 조건 몫을 남긴다. */
const IN_MAX = 90;

function slotTable(table: ReadModelTable, slot: Slot): string {
  if (!(READ_MODEL as readonly string[]).includes(table)) throw new Error("unknown read-model table");
  if (slot !== "a" && slot !== "b") throw new Error("invalid slot");
  return `${table}_${slot}`;
}

function ident(name: string): string {
  if (!IDENT.test(name)) throw new Error(`invalid identifier ${JSON.stringify(name)}`);
  return name;
}

function orderBy(spec: string): string {
  return spec
    .split(",")
    .map((part) => {
      const m = part.trim().match(/^([a-z][a-z0-9_]*)(?:\s+(ASC|DESC))?$/i);
      if (!m) throw new Error(`invalid order by ${JSON.stringify(spec)}`);
      return m[2] ? `${m[1]} ${m[2].toUpperCase()}` : m[1]!;
    })
    .join(", ");
}

function bound(n: number | undefined, name: string, min: number): string {
  if (n === undefined) return "";
  if (!Number.isSafeInteger(n) || n < min) throw new Error(`invalid ${name}`);
  return ` ${name.toUpperCase()} ${n}`;
}

/** 조건 하나 → SQL 조각과 바인딩 값. */
function condition(col: string, c: Cond, params: Value[]): string {
  const name = ident(col);
  if (!Array.isArray(c)) {
    params.push(c as Value);
    return `${name} = ?`;
  }
  const [op, ...rest] = c as readonly [string, ...unknown[]];
  if (COMPARE.includes(op) && rest.length === 1) {
    params.push(rest[0] as Value);
    return `${name} ${op} ?`;
  }
  if (op === "IN" && rest.length === 1 && Array.isArray(rest[0])) {
    const list = rest[0] as readonly Scalar[];
    if (list.length === 0 || list.length > IN_MAX) throw new Error(`IN 목록 크기 ${list.length}`);
    params.push(...list);
    return `${name} IN (${list.map(() => "?").join(", ")})`;
  }
  if (op === "BETWEEN" && rest.length === 2) {
    params.push(rest[0] as Scalar, rest[1] as Scalar);
    return `${name} BETWEEN ? AND ?`;
  }
  if ((op === "IS NULL" || op === "IS NOT NULL") && rest.length === 0) return `${name} ${op}`;
  throw new Error(`invalid operator ${op}`);
}

export class ScopedQuery {
  readonly tenantId: string;
  readonly agentId: string;
  readonly stream: ActiveStream;
  private readonly db: D1Database;

  constructor(db: D1Database, scope: { tenantId: string; agentId: string; stream: ActiveStream }) {
    if (!scope.tenantId || !scope.agentId) throw new Error("tenantId·agentId 필수");
    slotTable("earnings_line", scope.stream.slot); // 슬롯 값 검사
    this.db = db;
    this.tenantId = scope.tenantId;
    this.agentId = scope.agentId;
    this.stream = scope.stream;
  }

  /** FROM … WHERE tenant_id = ? AND agent_id = ? [AND …] — 범위 조건을 맨 앞에 둔다. */
  private from(table: ReadModelTable, opts: WhereOptions): { from: string; params: Value[] } {
    const params: Value[] = [];
    const owned = OWNED_VIA[table];
    const conds = owned
      ? [`tenant_id = ?`, `${owned.key} IN (SELECT ${owned.key} FROM ${slotTable(owned.owner, this.stream.slot)} WHERE tenant_id = ? AND agent_id = ?)`]
      : ["tenant_id = ?", "agent_id = ?"];
    params.push(...(owned ? [this.tenantId, this.tenantId, this.agentId] : [this.tenantId, this.agentId]));
    for (const [col, c] of Object.entries(opts.where ?? {})) {
      if (col === "tenant_id" || col === "agent_id") throw new Error("tenant_id·agent_id는 생성자 값만 쓴다");
      conds.push(condition(col, c, params));
    }
    return { from: `FROM ${slotTable(table, this.stream.slot)} WHERE ${conds.join(" AND ")}`, params };
  }

  /** SELECT [DISTINCT] … FROM <표>_<슬롯> WHERE tenant_id = ? AND agent_id = ? [AND …] [ORDER BY …] [LIMIT n [OFFSET m]] — 문장과 바인딩 값. */
  build(table: ReadModelTable, opts: SelectOptions): { sql: string; params: Value[] } {
    if (opts.columns.length === 0) throw new Error("columns 비어 있음");
    if (opts.offset !== undefined && opts.limit === undefined) throw new Error("offset은 limit과 함께");
    const { from, params } = this.from(table, opts);
    let sql = `SELECT ${opts.distinct ? "DISTINCT " : ""}${opts.columns.map(ident).join(", ")} ${from}`;
    if (opts.orderBy) sql += ` ORDER BY ${orderBy(opts.orderBy)}`;
    sql += bound(opts.limit, "limit", 1) + bound(opts.offset, "offset", 0);
    return { sql, params };
  }

  async all<T>(table: ReadModelTable, opts: SelectOptions): Promise<T[]> {
    const { sql, params } = this.build(table, opts);
    return (await this.db.prepare(sql).bind(...params).all<T>()).results;
  }

  async first<T>(table: ReadModelTable, opts: SelectOptions): Promise<T | null> {
    const { sql, params } = this.build(table, { ...opts, limit: 1 });
    return this.db.prepare(sql).bind(...params).first<T>();
  }

  /**
   * 사전 생성 설명 한 행(설계서 v0.1.14 §4.1(b)·§7). explanation은 슬롯 표가 아니라 stream_hash 열로 스트림을 가른다 —
   * 활성 스트림·이 설계사·그 프롬프트 버전 행만(PK (tenant_id, kind, subject_id, stream_hash, prompt_version) 조회).
   */
  async explanation(kind: ExplanationKind, subjectId: string, promptVersion: string): Promise<ExplanationRow | null> {
    if (!EXPLANATION_KINDS.includes(kind)) throw new Error("invalid explanation kind");
    return this.db
      .prepare(
        "SELECT text, cited_fields, numbers_used, grounding_status, prompt_version, model FROM explanation WHERE tenant_id = ? AND agent_id = ? AND stream_hash = ? AND kind = ? AND subject_id = ? AND prompt_version = ?",
      )
      .bind(this.tenantId, this.agentId, this.stream.streamHash, kind, subjectId, promptVersion)
      .first<ExplanationRow>();
  }

  /**
   * 데모 시뮬레이션 고정 응답(설계서 §4.3·§5.1 sim_stub — get_policy_event_sim). 이 설계사·그 증권번호 행만. 없으면 null(→ NEEDS_ENGINE).
   * 증권번호는 호출자가 이 설계사의 원장·라인에서 찾은 원문이다(LLM 인자를 그대로 넣지 않는다).
   */
  /** 이 설계사의 시뮬레이션 스텁이 있는 증권번호(답변 프롬프트 <session> — 운영자 2026-11-03 answer/v2). */
  async simStubPolicies(kind: SimStubKind): Promise<string[]> {
    if (!SIM_STUB_KINDS.includes(kind)) throw new Error("invalid sim_stub kind");
    const r = await this.db
      .prepare("SELECT policy_no FROM sim_stub WHERE tenant_id = ? AND agent_id = ? AND kind = ? ORDER BY policy_no")
      .bind(this.tenantId, this.agentId, kind)
      .all<{ policy_no: string }>();
    return r.results.map((x) => x.policy_no);
  }

  async simStub(policyNo: string, kind: SimStubKind): Promise<SimStubRow | null> {
    if (!SIM_STUB_KINDS.includes(kind)) throw new Error("invalid sim_stub kind");
    return this.db
      .prepare("SELECT policy_no, kind, response, rule_snapshot_id FROM sim_stub WHERE tenant_id = ? AND agent_id = ? AND policy_no = ? AND kind = ?")
      .bind(this.tenantId, this.agentId, policyNo, kind)
      .first<SimStubRow>();
  }

  /**
   * 답변 로그 한 행(설계서 §4.3·§5.1 answer_log — 거부 포함 전건). tenant_id·agent_id·stream_hash는 생성자 값.
   * 툴(worker/src/tools)이 아니라 답변 파이프라인(llm/answer.ts)만 부른다(규약 4 — 툴은 읽기 전용).
   */
  async insertAnswerLog(row: AnswerLogRow): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO answer_log (answer_id, tenant_id, agent_id, question, normalized_question, stream_hash, prompt_version, provider, model, fallback_depth, retrieved_chunks, tool_calls, answer, numbers_used, citations, refused, refuse_reason, grounding_status, latency_ms, cache_hit, created_at, violations) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(
        row.answerId,
        this.tenantId,
        this.agentId,
        row.question,
        row.normalizedQuestion,
        this.stream.streamHash,
        row.promptVersion,
        row.provider,
        row.model,
        row.fallbackDepth,
        row.retrievedChunks,
        row.toolCalls,
        row.answer,
        row.numbersUsed,
        row.citations,
        row.refused ? 1 : 0,
        row.refuseReason,
        row.groundingStatus,
        row.latencyMs,
        row.cacheHit ? 1 : 0,
        row.createdAt,
        row.violations,
      )
      .run();
  }

  /**
   * 답 단위 재사용 후보(설계서 v0.1.29 §6.4): 이 설계사·활성 스트림·같은 프롬프트·같은 정규화 질문의 since 이후 원래 답(cache_hit 0) 중 최신.
   * PASS, 또는 모델 거부 중 범위 밖·다른 설계사·엔진 필요만 — FAIL·BUDGET은 다시 묻게 둔다. 규정 검색 없이 답한 행(retrieved_chunks '[]' — 저하 ③)도 뺀다.
   * 조회는 ix_ans_created(created_at 범위 — 하루 질문 수로 묶인다)를 탄다.
   */
  async reusableAnswer(normalizedQuestion: string, promptVersion: string, since: string): Promise<Record<string, unknown> | null> {
    return this.db
      .prepare(
        "SELECT * FROM answer_log WHERE created_at >= ? AND tenant_id = ? AND agent_id = ? AND stream_hash = ? AND prompt_version = ? AND normalized_question = ? AND cache_hit = 0 AND retrieved_chunks <> '[]' AND (grounding_status = 'PASS' OR (refused = 1 AND refuse_reason IN ('OUT_OF_SCOPE', 'OTHER_AGENT', 'NEEDS_ENGINE'))) ORDER BY created_at DESC LIMIT 1",
      )
      .bind(since, this.tenantId, this.agentId, this.stream.streamHash, promptVersion, normalizedQuestion)
      .first<Record<string, unknown>>();
  }

  /** 답변 로그 한 행(GET /answers/{id} — 이 설계사 행만). */
  async answerLog(answerId: string): Promise<Record<string, unknown> | null> {
    return this.db.prepare("SELECT * FROM answer_log WHERE tenant_id = ? AND agent_id = ? AND answer_id = ?").bind(this.tenantId, this.agentId, answerId).first<Record<string, unknown>>();
  }

  /** 행 수(라인 목록 total). 금액이 아니라 행을 센다. */
  async count(table: ReadModelTable, opts: WhereOptions = {}): Promise<number> {
    const { from, params } = this.from(table, opts);
    return (await this.db.prepare(`SELECT COUNT(*) AS n ${from}`).bind(...params).first<{ n: number }>())?.n ?? 0;
  }
}

// ─── 설계사 범위 밖의 접근(전역 표·데모 설정·연결 확인) — 설계사 행을 내주지 않는 것만 둔다 ─────────────────

/** 활성 스트림. 첫 적재 전이면 null. stream_meta는 테넌트 열이 없는 전역 표다. */
export async function activeStream(db: D1Database): Promise<StreamMeta | null> {
  const row = await db
    .prepare("SELECT stream_hash, slot, generated_at, line_count FROM stream_meta WHERE active = 1")
    .first<{ stream_hash: string; slot: Slot; generated_at: string; line_count: number | null }>();
  return row ? { streamHash: row.stream_hash, slot: row.slot, generatedAt: row.generated_at, lineCount: row.line_count } : null;
}

/** D1 연결 확인(SELECT 1). */
export async function ping(db: D1Database): Promise<number | null> {
  return (await db.prepare("SELECT 1 AS one").first<{ one: number }>())?.one ?? null;
}

export interface DemoAgentRow {
  demo_no: 1 | 2 | 3;
  agent_id: string;
  card_label: string;
  contract_count: number;
}

const DEMO_COLUMNS = "demo_no, agent_id, card_label, contract_count";

/** 활성 스트림의 데모 설계사 3명(설계서 v0.1.11 §5.1 demo_agents — 공개 카드·세션 발급의 출처). */
export async function demoAgents(db: D1Database, tenantId: string, stream: ActiveStream): Promise<DemoAgentRow[]> {
  const r = await db
    .prepare(`SELECT ${DEMO_COLUMNS} FROM demo_agents WHERE tenant_id = ? AND stream_hash = ? ORDER BY demo_no`)
    .bind(tenantId, stream.streamHash)
    .all<DemoAgentRow>();
  return r.results;
}

/** 데모 번호 하나(세션 발급·요청마다 쿠키 대조). */
export async function demoAgent(db: D1Database, tenantId: string, stream: ActiveStream, demoNo: number): Promise<DemoAgentRow | null> {
  return db
    .prepare(`SELECT ${DEMO_COLUMNS} FROM demo_agents WHERE tenant_id = ? AND stream_hash = ? AND demo_no = ?`)
    .bind(tenantId, stream.streamHash, demoNo)
    .first<DemoAgentRow>();
}

export interface RulebookChunkRow {
  chunk_id: string;
  article: string;
  title: string;
  body: string;
  visibility: string;
  version: string;
}

/**
 * 검색된 사규 청크 본문(설계서 §4.1(c)·§4.3 — rulebook_chunk는 테넌트 열이 없는 전역 표, Vectorize에는 벡터·메타만).
 * visibility=agent 행만 — Vectorize 필터와 별개로 한 번 더 막는다(internal 요율표 조항은 런타임에 나가지 않는다, §2.3).
 */
export async function rulebookChunks(db: D1Database, chunkIds: readonly string[]): Promise<RulebookChunkRow[]> {
  if (chunkIds.length === 0) return [];
  if (chunkIds.length > IN_MAX) throw new Error(`chunk id ${chunkIds.length}개`);
  const r = await db
    .prepare(`SELECT chunk_id, article, title, body, visibility, version FROM rulebook_chunk WHERE visibility = 'agent' AND chunk_id IN (${chunkIds.map(() => "?").join(", ")})`)
    .bind(...chunkIds)
    .all<RulebookChunkRow>();
  return r.results;
}

export interface LlmTraceRow {
  traceId: string;
  requestHash: string;
  provider: string;
  model: string;
  request: string;
  response: string;
  createdAt: string;
}

/**
 * 로컬 녹화 전용 LLM 원문(마이그레이션 0005 llm_trace). llm/providers.ts traced()의 LLM_TRACE === "1" 분기에서만 부른다(아키텍처 시험).
 * 원격에는 LLM_TRACE env가 없다.
 */
export async function insertLlmTrace(db: D1Database, row: LlmTraceRow): Promise<void> {
  await db
    .prepare("INSERT INTO llm_trace (trace_id, request_hash, provider, model, request, response, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(row.traceId, row.requestHash, row.provider, row.model, row.request, row.response, row.createdAt)
    .run();
}

/**
 * 하루 상한 차감 1회(CLAUDE.md 규약 5 — 갱신은 `UPDATE … SET used = used + 1 WHERE used < ?` 한 문장, 행이 없을 때만 INSERT OR IGNORE로 0을 만든다).
 * 차감했으면 true, 상한에 닿았으면 false. budget_counter는 테넌트 열이 없는 전역 표(§5.1).
 */
export async function reserveBudget(db: D1Database, scope: string, day: string, cap: number): Promise<boolean> {
  if (!/^[a-z][a-z0-9:_-]{0,63}$/.test(scope) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isSafeInteger(cap) || cap < 0) throw new Error("invalid budget scope·day·cap");
  const [, upd] = await db.batch([
    db.prepare("INSERT OR IGNORE INTO budget_counter (scope, day, used) VALUES (?, ?, 0)").bind(scope, day),
    db.prepare("UPDATE budget_counter SET used = used + 1 WHERE scope = ? AND day = ? AND used < ?").bind(scope, day, cap),
  ]);
  return (upd?.meta.changes ?? 0) === 1;
}

/**
 * 예산 카운터 하루치(설계서 v0.1.27 §6.2 — /me 남은 횟수·/budget)와 평가 배치 예약 행(v0.1.54 `reserve:provider:<이름>` — 워크플로가 쓴다, 여기서는 읽기만).
 * budget_counter는 테넌트 열이 없는 운영 표 — 설계사 행이 아니다.
 */
export async function budgetRows(db: D1Database, day: string): Promise<{ scope: string; used: number }[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("invalid budget day");
  return (
    await db
      .prepare("SELECT scope, used FROM budget_counter WHERE day = ? AND (scope = 'global' OR scope LIKE 'provider:%' OR scope LIKE 'reserve:provider:%')")
      .bind(day)
      .all<{ scope: string; used: number }>()
  ).results;
}

/** 기간의 예산·통계 카운터(공개 /budget — 설계서 v0.1.28 §7). 사용자 키(ip:…)는 내보내지 않는다. */
export async function budgetRowsBetween(db: D1Database, from: string, to: string): Promise<{ scope: string; day: string; used: number }[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new Error("invalid budget day");
  return (
    await db
      .prepare("SELECT scope, day, used FROM budget_counter WHERE day BETWEEN ? AND ? AND (scope = 'global' OR scope LIKE 'provider:%' OR scope LIKE 'stat:%') ORDER BY day")
      .bind(from, to)
      .all<{ scope: string; day: string; used: number }>()
  ).results;
}

/**
 * 지난 날의 분 단위 레이트 리밋 행 삭제(설계서 v0.1.29 §7 — Worker Cron이 매일 부른다). `rl:` 범위만, day < before(UTC 날).
 * 분 키는 그 분이 지나면 다시 읽히지 않는다 — 전날 이전 행은 지워도 판정이 바뀌지 않는다. 지운 행 수를 돌려준다.
 */
export async function purgeRateLimitRows(db: D1Database, before: string): Promise<number> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(before)) throw new Error("invalid budget day");
  // PK(scope, day) 범위 검색이 되도록 LIKE 대신 접두 구간('rl:' ≤ scope < 'rl;')
  const r = await db.prepare("DELETE FROM budget_counter WHERE scope >= 'rl:' AND scope < 'rl;' AND day < ?").bind(before).run();
  return r.meta.changes ?? 0;
}

/** 한 범위의 하루 사용량(사용자 키 `ip:…`의 남은 횟수). */
export async function budgetUsed(db: D1Database, scope: string, day: string): Promise<number> {
  return (await db.prepare("SELECT used FROM budget_counter WHERE scope = ? AND day = ?").bind(scope, day).first<number>("used")) ?? 0;
}

/** eval_run 한 행(설계서 §5.1 — 전역 운영 표, 테넌트 열 없음. 율은 0~1 REAL). */
export interface EvalRunRow {
  run_id: string;
  started_at: string;
  trigger: string;
  prompt_versions: string;
  stream_hash: string;
  model: string;
  total: number | null;
  passed: number | null;
  grounding_pass_rate: number | null;
  refusal_accuracy: number | null;
  tool_accuracy: number | null;
  mean_latency_ms: number | null;
}

const EVAL_RUN_COLUMNS = "run_id, started_at, trigger, prompt_versions, stream_hash, model, total, passed, grounding_pass_rate, refusal_accuracy, tool_accuracy, mean_latency_ms";
const RUN_ID = /^[0-9]{8}T[0-9]{6}-[a-z0-9-]{1,60}$/;

/** 최근 평가 런(공개 /evals — PHASES Phase 6 항목 5). ix_eval_run_started. */
export async function evalRuns(db: D1Database, limit: number): Promise<EvalRunRow[]> {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw new Error("invalid eval limit");
  return (await db.prepare(`SELECT ${EVAL_RUN_COLUMNS} FROM eval_run ORDER BY started_at DESC, run_id DESC LIMIT ?`).bind(limit).all<EvalRunRow>()).results;
}

/** trigger 접두(예 "variance:")의 최근 런 — 'variance:' ≤ trigger < 'variance;' 구간(ix_eval_run_trigger). */
export async function evalRunsByTriggerPrefix(db: D1Database, prefix: string, limit: number): Promise<EvalRunRow[]> {
  if (!/^[a-z]+:$/.test(prefix) || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw new Error("invalid eval trigger prefix");
  const upper = `${prefix.slice(0, -1)};`;
  return (await db.prepare(`SELECT ${EVAL_RUN_COLUMNS} FROM eval_run WHERE trigger >= ? AND trigger < ? ORDER BY trigger DESC, started_at DESC LIMIT ?`).bind(prefix, upper, limit).all<EvalRunRow>()).results;
}

export async function evalRun(db: D1Database, runId: string): Promise<EvalRunRow | null> {
  if (!RUN_ID.test(runId)) return null;
  return db.prepare(`SELECT ${EVAL_RUN_COLUMNS} FROM eval_run WHERE run_id = ?`).bind(runId).first<EvalRunRow>();
}

export interface EvalCaseRow {
  run_id: string;
  case_id: string;
  passed: number;
  expected: string;
  actual: string;
  failure_kind: string | null;
}

/** 런들의 케이스 행(PK run_id 앞부분 — 런 하나 64행 남짓). */
export async function evalCases(db: D1Database, runIds: readonly string[]): Promise<EvalCaseRow[]> {
  if (runIds.length === 0) return [];
  if (runIds.length > 20 || !runIds.every((r) => RUN_ID.test(r))) throw new Error("invalid eval run ids");
  return (
    await db
      .prepare(`SELECT run_id, case_id, passed, expected, actual, failure_kind FROM eval_case_result WHERE run_id IN (${runIds.map(() => "?").join(", ")}) ORDER BY run_id, case_id`)
      .bind(...runIds)
      .all<EvalCaseRow>()
  ).results;
}

const perStream = new Map<string, unknown>();

/** isolate 단위 캐시: 같은 스트림이면 한 번만 계산한다. 키에 stream_hash가 들어가므로 전환되면 새로 계산된다. */
export async function cachedForStream<T>(stream: ActiveStream, key: string, load: () => Promise<T>): Promise<T> {
  const k = `${stream.streamHash}:${key}`;
  if (perStream.has(k)) return perStream.get(k) as T;
  const value = await load();
  perStream.set(k, value);
  return value;
}
