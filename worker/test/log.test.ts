import { createExecutionContext, env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { scheduled } from "../src/index";
import { errMsg, LOG_EVENTS, logEvent, logLine } from "../src/obs/log";
import { captureConsole } from "./console";
import { login, seed } from "./fixture";

// PHASES Phase 7 항목 4 — 운영 로그 도우미(설계서 v0.1.51 §7 "운영 로그"): 한 호출 = console.<level> 한 번 = 객체 한 개, 닫힌 이벤트 목록.
const sources = import.meta.glob<string>("../src/**/*.ts", { query: "?raw", import: "default", eager: true });
const files = Object.entries(sources).map(([p, text]) => ({ path: p.replace(/^\.\.\//, ""), text }));

afterEach(() => vi.restoreAllMocks());

describe("logEvent", () => {
  it("한 호출 = console.<level> 한 번, 인자는 객체 하나 — JSON으로 다시 읽으면 같다, event가 맨 앞이고 fields가 덮지 못한다", () => {
    const calls = captureConsole();
    logEvent("warn", "gateway_direct", { provider: "groq", cause: "status", httpStatus: 404, msg: null });
    logEvent("info", "cron_purge", { rlRowsPurged: 3 });
    logEvent("error", "unhandled", { method: "POST", route: "/api/v1/me/ask", name: "Error", msg: "x", event: "llm" } as never);
    expect(calls.map((c) => [c.level, c.args.length])).toEqual([
      ["warn", 1],
      ["info", 1],
      ["error", 1],
    ]);
    for (const { args } of calls) {
      const line = args[0] as Record<string, unknown>;
      expect(typeof line).toBe("object");
      expect(JSON.parse(JSON.stringify(line))).toEqual(line);
      expect(Object.keys(line)[0]).toBe("event");
    }
    expect(calls[0]!.args[0]).toEqual({ event: "gateway_direct", provider: "groq", cause: "status", httpStatus: 404, msg: null });
    expect((calls[2]!.args[0] as { event: string }).event).toBe("unhandled");
  });

  it("JSON으로 못 읽는 값(undefined·NaN·Infinity)은 null, 배열·중첩 객체 안까지", () => {
    const line = logLine("llm", { provider: "groq", model: "m", depth: 0, ok: false, httpStatus: undefined, kind: null, ms: Number.NaN, retryAfterS: Number.POSITIVE_INFINITY, gatewayCache: null, shape: null, viaGateway: null, msg: null } as never);
    expect(line).toMatchObject({ httpStatus: null, ms: null, retryAfterS: null });
    expect(logLine("ask", { tools: [undefined], violations: { g1: undefined } } as never)).toMatchObject({ tools: [null], violations: { g1: null } });
    expect(JSON.parse(JSON.stringify(line))).toEqual(line);
  });

  it("errMsg: 길이 상한에서 자른다(기본 200), Error가 아니어도 문자열", () => {
    expect(errMsg(new Error("x".repeat(500)))).toHaveLength(200);
    expect(errMsg(new Error("x".repeat(500)), 120)).toHaveLength(120);
    expect(errMsg("plain")).toBe("plain");
  });
});

describe("아키텍처: 운영 로그는 도우미 한 곳", () => {
  it("worker/src/** 에서 console을 직접 부르는 곳은 obs/log.ts 하나", () => {
    const direct = files.filter((f) => /\bconsole\s*(\.|\[)/.test(f.text.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""))).map((f) => f.path);
    expect(direct).toEqual(["src/obs/log.ts"]);
  });

  it("logEvent 이벤트 이름은 닫힌 목록 안의 문자열 리터럴이고, 목록의 이벤트는 모두 쓰인다", () => {
    const used = files.flatMap((f) => [...f.text.matchAll(/\blogEvent\(\s*[^,]+,\s*([^,]+),/g)].map((m) => ({ path: f.path, arg: m[1]!.trim() }))).filter((u) => u.path !== "src/obs/log.ts");
    expect(used.length).toBeGreaterThan(0);
    for (const u of used) expect(u.arg, u.path).toMatch(/^"[a-z_]+"$/);
    const names = new Set(used.map((u) => JSON.parse(u.arg) as string));
    expect([...names].every((n) => (LOG_EVENTS as readonly string[]).includes(n))).toBe(true);
    expect([...names].sort()).toEqual([...LOG_EVENTS].sort());
  });
});

describe("나머지 이벤트(설계서 v0.1.51 — 텍스트 로그 대체)", () => {
  it("cron_purge: 지운 rl: 행 수 한 줄", async () => {
    await env.DB.prepare("DELETE FROM budget_counter").run();
    await env.DB.prepare("INSERT INTO budget_counter (scope, day, used) VALUES ('rl:ip:aaaaaaaaaaaaaaaa:202611040101', '2026-11-04', 1)").run();
    const calls = captureConsole();
    await scheduled({ scheduledTime: Date.parse("2026-11-06T00:17:00Z"), cron: "17 0 * * *", noRetry() {} } as ScheduledController, env);
    expect(calls).toEqual([{ level: "info", args: [{ event: "cron_purge", rlRowsPurged: 1 }] }]);
  });

  it("turnstile: 거부는 error-codes만, Siteverify 실패는 잘린 메시지만 — 토큰·비밀·IP·쿠키는 없다", async () => {
    await seed();
    const withSecret = { ...env, TURNSTILE_SECRET: "test-turnstile-secret" } as Env;
    const session = await login({ fetch: (r: Request) => worker.fetch(r, env, createExecutionContext()) } as never, 1);
    const verify = () =>
      worker.fetch(
        new Request("https://example.com/api/v1/me/turnstile", { method: "POST", headers: { "Content-Type": "application/json", Cookie: session, "CF-Connecting-IP": "203.0.113.7" }, body: JSON.stringify({ token: "tok-secret-123" }) }),
        withSecret,
        createExecutionContext(),
      );
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }))).mockRejectedValueOnce(new TypeError("network down"));
    const calls = captureConsole();
    expect((await verify()).status).toBe(403);
    expect((await verify()).status).toBe(503);
    expect(calls).toEqual([
      { level: "warn", args: [{ event: "turnstile", result: "rejected", reason: "invalid-input-response", msg: null }] },
      { level: "warn", args: [{ event: "turnstile", result: "siteverify_error", reason: null, msg: "network down" }] },
    ]);
    const all = JSON.stringify(calls);
    for (const leak of ["tok-secret-123", "test-turnstile-secret", "203.0.113.7", session.split("=")[1]!.slice(0, 20)]) expect(all).not.toContain(leak);
  });
});
