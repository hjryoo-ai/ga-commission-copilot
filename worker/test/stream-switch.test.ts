import { env } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { validate } from "./contract";
import { explanationRow, HASH, login, OTHER_HASH, seed, seedExplanations } from "./fixture";

// PHASES Phase 7 항목 2 · 완료 기준 2("새 해시 전환 후 화면 정상 · 구 설명 미노출", 설계서 v0.1.53 §4.1(b)):
// 두 스트림 해시의 설명 행이 함께 있을 때 설명을 내는 API 세 곳(라인 상세 · 한도 상세 · 월 비교)이 활성 해시의 설명만 내고,
// 활성 해시에 설명이 없는 대상은 "설명 없음"(null — 구 해시 것을 대신 내지 않는다)이며, 활성을 바꾸면 반대가 되는지.
// 전환·되돌리기 SQL은 적재기(gen/load/flow.ts switchTo · rollback)와 같은 문장이다. 활성이 아닌 행 하나(c6)만 보는 기존 시험은 api.test.ts "활성 프롬프트 버전·활성 스트림이 아닌 행은 null".
const app = exports.default;
const get = (path: string, cookie: string, headers: Record<string, string> = {}) => app.fetch(new Request(`https://example.com${path}`, { headers: { Cookie: cookie, ...headers } }));

const SCHEMA_OF: [RegExp, string][] = [
  [/^\/api\/v1\/me$/, "MeResponse"],
  [/^\/api\/v1\/me\/earnings\/lines\//, "LineDetailResponse"],
  [/^\/api\/v1\/me\/earnings\/\d{6}\/diff$/, "MonthDiffResponse"],
  [/^\/api\/v1\/me\/limits\//, "LimitDetailResponse"],
];

async function ok(path: string, cookie: string): Promise<Record<string, any>> {
  const res = await get(path, cookie);
  const body = (await res.json()) as Record<string, any>;
  expect(res.status, `${path} ${JSON.stringify(body)}`).toBe(200);
  expect(validate(SCHEMA_OF.find(([re]) => re.test(path))![1], body), path).toEqual([]);
  return body;
}

const SLOT_TABLES = ["agent_profile", "earnings_line", "earnings_month", "policy_limit", "policy_limit_history", "deferral_item", "clawback_item", "policy_flag"];
const SWITCH = "UPDATE stream_meta SET active = CASE WHEN stream_hash = ? THEN 1 ELSE 0 END";
const REINSERT =
  "INSERT OR REPLACE INTO stream_meta (stream_hash, generated_at, event_count, plan_prompt_version, verified_at, active, slot, line_count) SELECT stream_hash, generated_at, event_count, plan_prompt_version, verified_at, 0, slot, line_count FROM stream_meta WHERE stream_hash = ? AND active = 0";

async function insertExplanation(row: Record<string, string | number | null>): Promise<void> {
  const cols = Object.keys(row);
  await env.DB.prepare(`INSERT INTO explanation (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
    .bind(...Object.values(row))
    .run();
}

/**
 * 새 스트림(OTHER_HASH)을 비활성 슬롯 b에 둔다: 슬롯 a 행을 b로 복사(설계사 이름만 다르게 — 슬롯이 바뀌었는지 보는 표식), stream_meta 비활성 행, 같은 데모 설계사 3명.
 * 새 해시 설명: 라인 1 · 원장 1(같은 대상, 다른 본문) · 라인 c7(새 해시에만). 월비교 202609는 새 해시에 없다(구 해시에만).
 */
async function stageOther(): Promise<void> {
  for (const t of SLOT_TABLES) {
    await env.DB.prepare(`DELETE FROM ${t}_b`).run(); // fixture seed()는 슬롯 a만 비운다
    const cols = (await env.DB.prepare(`SELECT name FROM pragma_table_info('${t}_a') ORDER BY cid`).all<{ name: string }>()).results.map((c) => c.name).join(", ");
    await env.DB.prepare(`INSERT INTO ${t}_b (${cols}) SELECT ${cols} FROM ${t}_a`).run();
  }
  await env.DB.prepare("UPDATE agent_profile_b SET name = name || 'B' WHERE agent_id = 'A-1001'").run();
  await env.DB.prepare(
    "INSERT INTO stream_meta (stream_hash, generated_at, event_count, plan_prompt_version, verified_at, active, slot, line_count) SELECT ?, generated_at, event_count, plan_prompt_version, verified_at, 0, 'b', line_count FROM stream_meta WHERE stream_hash = ?",
  )
    .bind(OTHER_HASH, HASH)
    .run();
  await env.DB.prepare("INSERT INTO demo_agents (stream_hash, demo_no, tenant_id, agent_id, scenario, card_label, contract_count, basis) SELECT ?, demo_no, tenant_id, agent_id, scenario, card_label, contract_count, basis FROM demo_agents WHERE stream_hash = ?")
    .bind(OTHER_HASH, HASH)
    .run();
  await insertExplanation(explanationRow("A-1001", "LINE", "1", "새 스트림: 2026년 8월 FY 수수료 1,000,000원입니다.", { stream_hash: OTHER_HASH }));
  await insertExplanation(explanationRow("A-1001", "LIMIT", "1", "새 스트림: 한도 1,800,000원을 모두 썼습니다.", { stream_hash: OTHER_HASH }));
  await insertExplanation(explanationRow("A-1001", "LINE", "c7", "새 스트림: 환수 100,000원입니다.", { stream_hash: OTHER_HASH }));
}

const activeRows = async () => (await env.DB.prepare("SELECT stream_hash, slot FROM stream_meta WHERE active = 1").all<{ stream_hash: string; slot: string }>()).results;
const textOf = (e: Record<string, any> | null) => (e ? (e.text ?? `(${e.groundingStatus})`) : null);

/** 설명 API 세 곳의 본문(설명이 없으면 null). */
async function explanations(cookie: string) {
  return {
    line1: textOf((await ok("/api/v1/me/earnings/lines/1", cookie)).explanation),
    lineC7: textOf((await ok("/api/v1/me/earnings/lines/c7", cookie)).explanation),
    lineC6: textOf((await ok("/api/v1/me/earnings/lines/c6", cookie)).explanation),
    limit1: textOf((await ok("/api/v1/me/limits/1", cookie)).explanation),
    month202609: textOf((await ok("/api/v1/me/earnings/202609/diff", cookie)).explanation),
  };
}

const OLD = {
  line1: "2026년 8월 FY 수수료 1,000,000원이 지급되었습니다.",
  lineC7: null, // 새 해시에만 있다
  lineC6: null, // fixture: 다른 스트림(OTHER_HASH) 행만 있다
  limit1: "한도 1,800,000원에 누적 1,800,000원이 닿았습니다.",
  month202609: "전월보다 총액이 줄었습니다.",
};
const NEW = {
  line1: "새 스트림: 2026년 8월 FY 수수료 1,000,000원입니다.",
  lineC7: "새 스트림: 환수 100,000원입니다.",
  lineC6: "다른 스트림 설명",
  limit1: "새 스트림: 한도 1,800,000원을 모두 썼습니다.",
  month202609: null, // 새 해시에 없다 — 구 해시 설명을 대신 내지 않는다
};

let one: string;
beforeEach(async () => {
  await seed();
  await seedExplanations();
  await stageOther();
  one = await login(app, 1);
});

describe("해시 전환과 설명 API(라인 상세 · 한도 상세 · 월 비교)", () => {
  it("전환 전: 활성(구) 해시 설명만 — 새 해시에만 있는 대상은 null, 설명 표에는 두 해시가 함께", async () => {
    expect(await activeRows()).toEqual([{ stream_hash: HASH, slot: "a" }]);
    const n = (await env.DB.prepare("SELECT stream_hash, COUNT(*) AS n FROM explanation GROUP BY stream_hash ORDER BY stream_hash").all<{ stream_hash: string; n: number }>()).results;
    expect(n.map((r) => r.stream_hash)).toEqual([HASH, OTHER_HASH]);
    expect(await explanations(one)).toEqual(OLD);
  });

  it("UPDATE 한 문장으로 전환한 뒤: 새 해시 설명만, 새 해시에 없는 대상은 null(구 해시 것을 내지 않음), 같은 쿠키로 화면 정상, ETag가 바뀐다", async () => {
    const before = await get("/api/v1/me/earnings/lines/1", one);
    const oldEtag = before.headers.get("ETag")!;
    expect(oldEtag).toBe(`W/"${HASH}.1"`);

    await env.DB.prepare(SWITCH).bind(OTHER_HASH).run();
    expect(await activeRows()).toEqual([{ stream_hash: OTHER_HASH, slot: "b" }]);

    expect(await explanations(one)).toEqual(NEW);
    // 화면 정상: 같은 데모 설계사라 같은 쿠키로 계속, 읽기는 슬롯 b(표식 이름), 공통 필드는 새 해시
    const me = await ok("/api/v1/me", one);
    expect(me.agentName).toBe("허구설계사01B");
    expect(me.asOf).toMatchObject({ streamHash: OTHER_HASH, demoNo: 1 });
    // 브라우저가 옛 ETag로 물어도 304가 아니라 새 본문(약한 ETag에 스트림 해시)
    const after = await get("/api/v1/me/earnings/lines/1", one, { "If-None-Match": oldEtag });
    expect(after.status).toBe(200);
    expect(after.headers.get("ETag")).toBe(`W/"${OTHER_HASH}.1"`);
    const demo = (await (await app.fetch(new Request("https://example.com/api/v1/demo/agents"))).json()) as { streamHash: string };
    expect(demo.streamHash).toBe(OTHER_HASH);
  });

  it("되돌리면(rollback: 다시 넣기 + 같은 UPDATE) 다시 구 해시 설명만", async () => {
    await env.DB.prepare(SWITCH).bind(OTHER_HASH).run();
    expect(await explanations(one)).toEqual(NEW);
    await env.DB.prepare(REINSERT).bind(HASH).run();
    expect(await activeRows()).toEqual([{ stream_hash: OTHER_HASH, slot: "b" }]); // 다시 넣기는 활성을 바꾸지 않는다
    await env.DB.prepare(SWITCH).bind(HASH).run();
    expect(await activeRows()).toEqual([{ stream_hash: HASH, slot: "a" }]);
    expect(await explanations(one)).toEqual(OLD);
    expect((await ok("/api/v1/me", one)).agentName).toBe("허구설계사01");
  });

  it("활성 해시 행이 FAIL이면 구 해시의 PASS 행이 있어도 본문 없이 FAIL(대신 내지 않는다)", async () => {
    await env.DB.prepare("UPDATE explanation SET grounding_status = 'FAIL' WHERE stream_hash = ? AND kind = 'LIMIT' AND subject_id = '1'").bind(OTHER_HASH).run();
    await env.DB.prepare(SWITCH).bind(OTHER_HASH).run();
    expect((await ok("/api/v1/me/limits/1", one)).explanation).toEqual({ groundingStatus: "FAIL", promptVersion: "explain_limit/v6" });
  });
});
