import { env } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { scheduled } from "../src/index";
import { anyProviderLeft, BUDGET_DEFAULTS, budgetCaps, budgetReport, countStat, effectiveCaps, questionsLeft, rateScope, reserveProvider, reserveQuestion, reserveRate, usageOn, userScope, withKeys } from "../src/llm/budget";
import { validate } from "./contract";

// PHASES Phase 5 항목 1·7 — 예산(설계서 v0.1.27 §6.2). 카운터는 D1(규약 5), 갱신은 UPDATE … WHERE used < ? 한 문장.
const DAY = "2026-11-06";

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM budget_counter").run();
});

describe("상한(env)", () => {
  it("기본값 = PHASES 항목 1, 0~9999 정수만, 전역(질문) = min(BUDGET_GLOBAL, floor(공급자 호출 합 ÷ 2)) — 설계서 v0.1.33", () => {
    // 11-08 뒤: 호출 55+80+15 = 150 → 질문 75
    expect(budgetCaps({})).toEqual({ global: 75, user: 10, providers: { groq: 55, "workers-ai": 80, openrouter: 15 } });
    expect(BUDGET_DEFAULTS.global).toBe(150);
    // 설명 배치 중(v0.1.27): Workers AI 0 → floor((55+0+15)/2) = 35
    expect(budgetCaps({ BUDGET_WORKERS_AI: "0" }).global).toBe(35);
    expect(budgetCaps({ BUDGET_WORKERS_AI: "0", BUDGET_OPENROUTER: "16" }).global).toBe(35); // 71 ÷ 2 내림
    expect(budgetCaps({ BUDGET_GLOBAL: "20" }).global).toBe(20);
    // 형식이 틀리면 기본값(무제한·음수가 되지 않게)
    expect(budgetCaps({ BUDGET_USER: "-1", BUDGET_GROQ: "abc", BUDGET_OPENROUTER: "99999" })).toMatchObject({ user: 10, providers: { groq: 55, openrouter: 15 } });
  });

  it("키 없는 공급자는 상한 0(시도·카운터를 쓰지 않는다), 전역도 다시 min", () => {
    const caps = budgetCaps({ BUDGET_WORKERS_AI: "0" });
    expect(withKeys(caps, { GROQ_API_KEY: "k" })).toMatchObject({ global: 27, providers: { groq: 55, "workers-ai": 0, openrouter: 0 } });
    expect(withKeys(caps, { GROQ_API_KEY: "k", OPENROUTER_API_KEY: "o" }).global).toBe(35);
    expect(withKeys(caps, {}).global).toBe(0);
  });

  it("배포 설정(wrangler.jsonc vars): 배치 591/591(11-09) 뒤 Workers AI 80, 전역 질문 75(호출 150의 절반)", () => {
    const caps = budgetCaps(env);
    expect(caps.providers["workers-ai"]).toBe(80);
    expect(caps.global).toBe(75);
  });
});

describe("사용자 키(ip 일일 솔트 해시)", () => {
  it("같은 날·같은 IP는 같은 키, 날이 바뀌거나 IP가 다르면 다른 키, 원문 IP는 키에 없다", async () => {
    const a = await userScope("s3cret", "203.0.113.7", DAY);
    expect(a).toMatch(/^ip:[0-9a-f]{16}$/);
    expect(a).not.toContain("203");
    expect(await userScope("s3cret", "203.0.113.7", DAY)).toBe(a);
    expect(await userScope("s3cret", "203.0.113.7", "2026-11-07")).not.toBe(a);
    expect(await userScope("s3cret", "203.0.113.8", DAY)).not.toBe(a);
    expect(await userScope("other", "203.0.113.7", DAY)).not.toBe(a);
    await expect(userScope(undefined, "203.0.113.7", DAY)).rejects.toThrow(/SESSION_SECRET/);
  });
});

describe("차감(D1 단일 UPDATE)", () => {
  const caps = { global: 3, user: 2, providers: { groq: 2, "workers-ai": 0, openrouter: 1 } };

  it("질문: 사용자 → 전역 순서, 사용자에 막히면 전역은 그대로", async () => {
    const u = "ip:aaaaaaaaaaaaaaaa";
    expect(await reserveQuestion(env.DB, caps, u, DAY)).toEqual({ ok: true });
    expect(await reserveQuestion(env.DB, caps, u, DAY)).toEqual({ ok: true });
    expect(await reserveQuestion(env.DB, caps, u, DAY)).toEqual({ ok: false, exhausted: "user" });
    expect((await usageOn(env.DB, caps, DAY)).global.used).toBe(2);
    expect(await reserveQuestion(env.DB, caps, "ip:bbbbbbbbbbbbbbbb", DAY)).toEqual({ ok: true });
    expect(await reserveQuestion(env.DB, caps, "ip:cccccccccccccccc", DAY)).toEqual({ ok: false, exhausted: "global" });
  });

  it("공급자: 상한 0이면 D1에 쓰지 않고 바로 소진, 남은 공급자 판정은 읽기만", async () => {
    expect(await reserveProvider(env.DB, caps, "workers-ai", DAY)).toBe(false);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM budget_counter WHERE scope = 'provider:workers-ai'").first("n")).toBe(0);
    expect(await reserveProvider(env.DB, caps, "openrouter", DAY)).toBe(true);
    expect(await reserveProvider(env.DB, caps, "openrouter", DAY)).toBe(false);
    expect(anyProviderLeft(await usageOn(env.DB, caps, DAY))).toBe(true); // groq 0/2
    await reserveProvider(env.DB, caps, "groq", DAY);
    await reserveProvider(env.DB, caps, "groq", DAY);
    expect(anyProviderLeft(await usageOn(env.DB, caps, DAY))).toBe(false);
  });

  it("오늘 남은 질문(/me·/ask 응답 — v0.1.33): 질문 1건을 세면 전역·사용자가 1씩 준다, 공급자 호출은 질문 수를 바꾸지 않는다", async () => {
    const u = "ip:aaaaaaaaaaaaaaaa";
    expect(await questionsLeft(env.DB, caps, u, DAY)).toEqual({ remainingToday: 3, userRemaining: 2 });
    await reserveQuestion(env.DB, caps, u, DAY);
    expect(await questionsLeft(env.DB, caps, u, DAY)).toEqual({ remainingToday: 2, userRemaining: 1 });
    await reserveProvider(env.DB, caps, "groq", DAY);
    await reserveProvider(env.DB, caps, "groq", DAY);
    expect(await questionsLeft(env.DB, caps, u, DAY)).toEqual({ remainingToday: 2, userRemaining: 1 });
    expect(await questionsLeft(env.DB, caps, "ip:bbbbbbbbbbbbbbbb", DAY)).toEqual({ remainingToday: 2, userRemaining: 2 });
  });

  it("동시 50요청(PHASES 항목 7): 상한 30이면 정확히 30만 통과, 카운터 30", async () => {
    const c = { ...caps, global: 30, user: 100 };
    const results = await Promise.all(Array.from({ length: 50 }, (_, i) => reserveQuestion(env.DB, c, `ip:${String(i).padStart(16, "0")}`, DAY)));
    expect(results.filter((r) => r.ok)).toHaveLength(30);
    expect(results.filter((r) => !r.ok && r.exhausted === "global")).toHaveLength(20);
    expect(await env.DB.prepare("SELECT used FROM budget_counter WHERE scope = 'global' AND day = ?").bind(DAY).first("used")).toBe(30);
  });
});

describe("레이트 리밋(설계서 v0.1.29 §7 — 분당 3회, D1)", () => {
  const u = "ip:aaaaaaaaaaaaaaaa";

  it("분 키 rl:<사용자 키>:<yyyymmddHHMM>(UTC), 같은 분 3회까지, 4번째는 다음 분까지 초, 다음 분은 새로", async () => {
    const t = new Date("2026-11-06T13:45:12.345Z");
    expect(rateScope(u, t)).toBe("rl:ip:aaaaaaaaaaaaaaaa:202611061345");
    for (let i = 0; i < 3; i++) expect(await reserveRate(env.DB, u, t)).toEqual({ ok: true });
    expect(await reserveRate(env.DB, u, t)).toEqual({ ok: false, retryAfterSeconds: 48 });
    expect(await reserveRate(env.DB, u, new Date("2026-11-06T13:46:00Z"))).toEqual({ ok: true });
    expect(await reserveRate(env.DB, "ip:bbbbbbbbbbbbbbbb", t)).toEqual({ ok: true });
    // 예산 범위는 건드리지 않는다
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM budget_counter WHERE scope NOT LIKE 'rl:%'").first("n")).toBe(0);
  });

  it("동시 10요청이 같은 분이면 정확히 3만 통과(같은 단일 UPDATE)", async () => {
    const t = new Date("2026-11-06T13:45:00Z");
    const r = await Promise.all(Array.from({ length: 10 }, () => reserveRate(env.DB, u, t)));
    expect(r.filter((x) => x.ok)).toHaveLength(3);
  });

  it("Cron scheduled(): 전날 이전 rl: 행만 지우고 오늘 rl:·예산·통계 카운터는 남긴다", async () => {
    for (const [scope, day] of [
      ["rl:ip:aaaaaaaaaaaaaaaa:202611052359", "2026-11-05"],
      ["rl:ip:aaaaaaaaaaaaaaaa:202611040101", "2026-11-04"],
      ["rl:ip:aaaaaaaaaaaaaaaa:202611060001", "2026-11-06"],
      ["global", "2026-11-05"],
      ["ip:aaaaaaaaaaaaaaaa", "2026-11-05"],
      ["stat:depth:0", "2026-11-04"],
    ] as const)
      await env.DB.prepare("INSERT INTO budget_counter (scope, day, used) VALUES (?, ?, 1)").bind(scope, day).run();
    await scheduled({ scheduledTime: Date.parse("2026-11-06T00:17:00Z"), cron: "17 0 * * *", noRetry() {} } as ScheduledController, env);
    const left = (await env.DB.prepare("SELECT scope FROM budget_counter ORDER BY scope").all<{ scope: string }>()).results.map((r) => r.scope);
    expect(left).toEqual(["global", "ip:aaaaaaaaaaaaaaaa", "rl:ip:aaaaaaaaaaaaaaaa:202611060001", "stat:depth:0"]);
  });

  it("wrangler.jsonc 최상위에 Cron 하나(무료 5개/계정 — 설계서 §10.1)", async () => {
    const { default: raw } = await import("../wrangler.jsonc?raw");
    expect(raw).toMatch(/"triggers": \{ "crons": \["17 0 \* \* \*"\] \}/);
  });
});

describe("GET /api/v1/budget(PHASES Phase 5 항목 6 — 공개)", () => {
  it("세션 없이 200·no-store, 오늘·7일·분포, 사용자 키(ip:…)는 내보내지 않는다", async () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const [scope, used] of [["global", 4], ["provider:groq", 5], ["ip:0123456789abcdef", 3], ["stat:depth:0", 3], ["stat:depth:1", 1], ["stat:refuse:budget", 2], ["stat:cache:miss", 4]] as const)
      await env.DB.prepare("INSERT INTO budget_counter (scope, day, used) VALUES (?, ?, ?)").bind(scope, today, used).run();
    const res = await exports.default.fetch(new Request("https://example.com/api/v1/budget"));
    expect([res.status, res.headers.get("Cache-Control")]).toEqual([200, "no-store"]);
    const text = await res.text();
    expect(text).not.toContain("ip:");
    const b = JSON.parse(text) as Awaited<ReturnType<typeof budgetReport>> & { caps: { global: number } };
    expect(b.days).toHaveLength(7);
    // 질문(전역)과 호출(공급자 합)은 단위가 달라 따로(설계서 v0.1.33)
    expect(b.days.at(-1)).toEqual({ day: today, questions: 4, calls: 5, providers: { groq: 5, "workers-ai": 0, openrouter: 0 } });
    expect(b.today.providers.groq.used).toBe(5);
    expect([b.today.global, b.today.calls]).toEqual([{ used: 4, cap: 75 }, { used: 5, cap: 150 }]);
    expect([b.fallbackDepth, b.refusals, b.cache]).toEqual([{ "0": 3, "1": 1, "2": 0 }, { BUDGET: 2 }, { hit: 0, miss: 4 }]);
  });

  it("7일 창: 오늘 포함 거슬러 7일, 그 밖의 날은 빠진다", async () => {
    await countStat(env.DB, "depth:2", "2026-10-30"); // 창 밖
    await countStat(env.DB, "depth:2", "2026-10-31");
    await countStat(env.DB, "depth:2", "2026-11-06");
    const r = await budgetReport(env.DB, budgetCaps({}), new Date("2026-11-06T12:00:00Z"));
    expect([r.days[0]!.day, r.days.at(-1)!.day, r.fallbackDepth["2"]]).toEqual(["2026-10-31", "2026-11-06", 2]);
  });
});

describe("평가 배치 예약(설계서 v0.1.54 §6.2 — reserve:provider:workers-ai, 실효 상한 = max(0, 설정 상한 − 그날 예약))", () => {
  const configured = budgetCaps({}); // 55 · 80 · 15 → 질문 75
  const reserve = (n: number, day = DAY) => env.DB.prepare("INSERT INTO budget_counter (scope, day, used) VALUES ('reserve:provider:workers-ai', ?, ?)").bind(day, n).run();

  it("effectiveCaps: 예약 0이면 설정 상한 그대로, 60이면 Workers AI 20 · 질문 min(75, floor(90/2)) = 45, 80이면 0 · 35, 넘치면 0(음수 없음)", () => {
    const r = (w: number) => ({ groq: 0, "workers-ai": w, openrouter: 0 });
    expect(effectiveCaps(configured, r(0))).toEqual(configured);
    expect(effectiveCaps(configured, r(60))).toEqual({ global: 45, user: 10, providers: { groq: 55, "workers-ai": 20, openrouter: 15 } });
    expect(effectiveCaps(configured, r(80))).toMatchObject({ global: 35, providers: { "workers-ai": 0 } });
    expect(effectiveCaps(configured, r(500)).providers["workers-ai"]).toBe(0);
    // BUDGET_GLOBAL이 더 작으면 그대로(min)
    expect(effectiveCaps(budgetCaps({ BUDGET_GLOBAL: "20" }), r(60)).global).toBe(20);
  });

  it("usageOn: 그날 예약 행을 같은 조회로 읽어 실효 상한·reserved를 싣고, 다른 날의 예약은 무시한다. 사용 카운터는 건드리지 않는다", async () => {
    expect((await usageOn(env.DB, configured, DAY)).reserved).toEqual({ groq: 0, "workers-ai": 0, openrouter: 0 });
    await reserve(80, "2026-11-05"); // 어제 예약 — 오늘은 무시
    await reserve(80, "2026-11-07"); // 내일 예약 — 오늘은 무시
    let u = await usageOn(env.DB, configured, DAY);
    expect([u.providers["workers-ai"], u.global.cap, u.reserved["workers-ai"]]).toEqual([{ used: 0, cap: 80 }, 75, 0]);
    await reserve(60);
    u = await usageOn(env.DB, configured, DAY);
    expect([u.providers["workers-ai"], u.global, u.reserved]).toEqual([{ used: 0, cap: 20 }, { used: 0, cap: 45 }, { groq: 0, "workers-ai": 60, openrouter: 0 }]);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM budget_counter WHERE scope = 'provider:workers-ai'").first("n")).toBe(0);
  });

  it("예약 < 상한(60/80): Workers AI 차감은 실효 상한 20까지만 — 21번째는 거절(같은 한 문장 UPDATE), 사용 카운터는 20", async () => {
    await reserve(60);
    const caps = effectiveCaps(configured, (await usageOn(env.DB, configured, DAY)).reserved);
    const got: boolean[] = [];
    for (let i = 0; i < 21; i++) got.push(await reserveProvider(env.DB, caps, "workers-ai", DAY));
    expect([got.filter(Boolean).length, got.at(-1)]).toEqual([20, false]);
    expect(await env.DB.prepare("SELECT used FROM budget_counter WHERE scope = 'provider:workers-ai' AND day = ?").bind(DAY).first("used")).toBe(20);
    expect(await env.DB.prepare("SELECT used FROM budget_counter WHERE scope = 'reserve:provider:workers-ai' AND day = ?").bind(DAY).first("used")).toBe(60);
  });

  it("예약 = 상한(80/80): Workers AI는 D1에 쓰지 않고 바로 거절(폴백 체인은 다음 공급자로), 남은 공급자 판정·남은 질문은 실효 상한으로", async () => {
    await reserve(80);
    const u = await usageOn(env.DB, configured, DAY);
    const caps = effectiveCaps(configured, u.reserved);
    expect(await reserveProvider(env.DB, caps, "workers-ai", DAY)).toBe(false);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM budget_counter WHERE scope = 'provider:workers-ai'").first("n")).toBe(0);
    expect(anyProviderLeft(u)).toBe(true); // Groq·OpenRouter
    // /me·/ask 응답의 남은 질문: 질문 상한 35(floor((55+0+15)/2)) — questionsLeft는 설정 상한을 받아 예약을 직접 읽는다
    expect(await questionsLeft(env.DB, configured, "ip:aaaaaaaaaaaaaaaa", DAY)).toEqual({ remainingToday: 35, userRemaining: 10 });
  });

  it("GET /api/v1/budget: today.reserved · 실효 상한(Workers AI 20 · 호출 90 · 질문 45), caps는 설정 상한, 계약 BudgetResponse 통과(예약 없을 때도)", async () => {
    const day = new Date().toISOString().slice(0, 10);
    const before = (await (await exports.default.fetch(new Request("https://example.com/api/v1/budget"))).json()) as BudgetReportJson;
    expect(validate("BudgetResponse", before)).toEqual([]);
    expect(before.today.reserved).toEqual({ groq: 0, "workers-ai": 0, openrouter: 0 });
    await reserve(60, day);
    await env.DB.prepare("INSERT INTO budget_counter (scope, day, used) VALUES ('provider:workers-ai', ?, 3)").bind(day).run();
    const text = await (await exports.default.fetch(new Request("https://example.com/api/v1/budget"))).text();
    const b = JSON.parse(text) as BudgetReportJson;
    expect(validate("BudgetResponse", b)).toEqual([]);
    expect(b.today.reserved).toEqual({ groq: 0, "workers-ai": 60, openrouter: 0 });
    expect([b.today.providers["workers-ai"], b.today.calls, b.today.global]).toEqual([{ used: 3, cap: 20 }, { used: 3, cap: 90 }, { used: 0, cap: 45 }]);
    expect(b.caps.providers["workers-ai"]).toBe(80);
    // 7일 표의 공급자 사용은 사용 카운터 그대로(예약은 사용이 아니다), 예약 범위 이름은 내보내지 않는다
    expect(b.days.at(-1)!.providers["workers-ai"]).toBe(3);
    expect(text).not.toContain("reserve:");
    // 계약: reserved 칸이 없거나 음수면 거부
    const { reserved: _r, ...todayWithout } = b.today;
    expect(validate("BudgetResponse", { ...b, today: todayWithout })).not.toEqual([]);
    expect(validate("BudgetResponse", { ...b, today: { ...b.today, reserved: { ...b.today.reserved, "workers-ai": -1 } } })).not.toEqual([]);
  });
});

type BudgetReportJson = Awaited<ReturnType<typeof budgetReport>> & { caps: { providers: Record<string, number> } };
