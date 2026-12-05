// 주간 체인(설계서 v0.1.54 §4.1 머리·§11 CI/CD, PHASES Phase 7 항목 1 — DECISIONS 2026-12-04 §14.1-6 (c)).
// 플랜은 프롬프트·규칙·강제 케이스가 바뀔 때만 다시 만든다 — 주간 체인은 **녹화 재생(LLM 호출 0)** 으로 지금 커밋된 산출물이 그대로 다시 나오는지 확인한다.
// 스트림 자동 교체는 없다(운영 재플랜은 docs/RUNBOOK-replan.md의 수동 절차). 새 스트림·사규집 파일은 임시 폴더에만 쓴다 — data/**를 건드리지 않는다.
//   ① 플랜 재생(vcr/plan.json — 녹화에 없는 요청이면 실패) → ② 전개 → ③ 검증 G1·G2·G3 → ④ 해시 대조(= data/stream/ACTIVE)
//   → ⑤ 사규집 재생(vcr/rulebook.json) = 커밋된 data/rulebook/<버전> → ⑥ 설명 대상 대조(빠진 대상은 경고) → ⑦ (--remote-verify) 원격 읽기 전용 확인
// 단계마다 소요 시간과 LLM 호출 수(이 프로세스의 fetch 시도 — 체인은 네트워크를 쓰지 않으므로 시도하면 막고 센다)를 잰다. 실패하면 뒤 단계는 skipped.
//   pnpm --dir gen run weekly -- [--remote-verify [--local-d1]] [--summary <json>] [--markdown <md — 덧붙임, $GITHUB_STEP_SUMMARY>] [--keep-tmp]
//   --local-d1은 ⑦을 로컬 D1에 돌리는 리허설(워크플로 run 블록을 로컬에서 떼어 돌릴 때) — 워크플로는 쓰지 않는다.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { type RecheckReport, recheckExplanations } from "../explain/recheck.ts";
import { streamRows } from "../explain/diff.ts";
import { labelOf, promptVersionOf } from "../explain/generate.ts";
import { allSubjects } from "../explain/run.ts";
import { DATA_EXPLAIN, ExplanationStore } from "../explain/store.ts";
import type { D1Exec } from "../load/flow.ts";
import { DATA_DIR, pickStream, readMeta } from "../load/views.ts";
import { openStub, type StubSource } from "../providers/cassette.ts";
import { build, runRulebookStub, writeRulebook } from "../rulebook/run.ts";
import { ARTICLES } from "../rulebook/articles.ts";
import { DATA_RULEBOOK } from "../rulebook/store.ts";
import { replayNoBuild } from "../scripts/stream-variant.ts";
import type { CliRunner } from "../verify/g2.ts";
import { verify } from "../verify/index.ts";
import { expand, sha256, toJsonl } from "../world/expand.ts";
import { buildPlan, PROMPT } from "../world/plan.ts";
import type { Plan } from "../world/plan-types.ts";

export type StepId = "plan" | "expand" | "verify" | "hash" | "rulebook" | "explain" | "remote";
export type StepStatus = "ok" | "fail" | "skipped";

export const STEP_TITLES: Readonly<Record<StepId, string>> = {
  plan: "플랜 재생(녹화)",
  expand: "전개",
  verify: "검증 G1·G2·G3",
  hash: "해시 대조(ACTIVE)",
  rulebook: "사규집 재생 대조",
  explain: "설명 대상 대조",
  remote: "원격 읽기 전용 확인",
};

export const RUNBOOK = "docs/RUNBOOK-replan.md";

export interface StepResult {
  id: StepId;
  title: string;
  status: StepStatus;
  reason: string;
  durationMs: number;
  /** 이 단계에서 시도한 외부 호출(fetch) 수 — LLM 호출은 모두 fetch라 0이어야 한다. 시도하면 막는다. */
  llmCalls: number;
  warnings: string[];
  detail: Record<string, unknown>;
}

export interface ChainSummary {
  kind: "weekly-chain";
  version: 1;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  ok: boolean;
  /** data/stream/ACTIVE의 해시(대조 기준). */
  activeStream: string | null;
  /** 이번에 재생으로 나온 스트림 해시. */
  streamHash: string | null;
  steps: StepResult[];
  llmCalls: { total: number };
}

/** 원격 읽기 전용 확인(주입 가능 — 시험은 가짜). 기본은 wrangler d1 execute --remote(SELECT만). */
export interface RemoteRunner {
  /** stream_meta의 active = 1 행 해시(없으면 null). */
  activeStream(): string | null;
  /** 활성 스트림 설명 전수 재검증(gen/explain/recheck.ts — verify:explain --remote와 같은 함수). */
  recheck(): Pick<RecheckReport, "streamHash" | "rows" | "pass" | "fail" | "violations">;
}

/** D1 실행기를 읽기 전용으로 — apply(쓰기)는 부르면 던진다. */
export function readOnly(db: D1Exec): D1Exec {
  return {
    query: (sql) => {
      if (!/^\s*(SELECT|WITH)\b/i.test(sql)) throw new Error(`읽기 전용 — SELECT만: ${sql.slice(0, 60)}`);
      return db.query(sql);
    },
    apply: () => {
      throw new Error("주간 체인의 원격 확인은 읽기 전용이다 — 쓰기 문장을 보내지 않는다");
    },
  };
}

export function remoteRunnerOf(db: D1Exec): RemoteRunner {
  const ro = readOnly(db);
  return {
    activeStream: () => {
      const rows = ro.query("SELECT stream_hash FROM stream_meta WHERE active = 1") as { stream_hash: string }[];
      if (rows.length > 1) throw new Error(`stream_meta active = 1이 ${rows.length}행`);
      return rows[0]?.stream_hash ?? null;
    },
    recheck: () => recheckExplanations(ro),
  };
}

export interface ChainOptions {
  /** 플랜 재생 원본(기본 vcr/plan.json). */
  planStub?: StubSource;
  /** 재생한 플랜을 바꾼다(시험 — "같은 녹화인데 플랜·규칙이 바뀐" 경우). */
  editPlan?: (plan: Plan) => Plan;
  streamDir?: string;
  explainDir?: string;
  rulebookDir?: string;
  replay?: CliRunner;
  /** 있으면 ⑦을 돈다. 없으면 skipped. */
  remote?: RemoteRunner | null;
  /** 임시 폴더를 남긴다(디버깅). */
  keepTmp?: boolean;
  log?: (line: string) => void;
}

/** 체인 동안 fetch를 막고 시도를 센다(LLM 공급자 호출은 모두 fetch — gen/providers/groq.ts). */
function guardFetch(): { take: () => number; restore: () => void } {
  const original = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0]) => {
    n++;
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    throw new Error(`주간 체인은 네트워크(LLM)를 쓰지 않는다 — 막은 호출: ${url.split("?")[0]}`);
  }) as typeof fetch;
  return {
    take: () => {
      const v = n;
      n = 0;
      return v;
    },
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).split("\n").slice(0, 3).join(" | ").slice(0, 600);

/** 바이트 비교(같으면 null, 다르면 첫 다른 줄 번호). */
function firstDiffLine(a: string, b: string): number | null {
  if (a === b) return null;
  const x = a.split("\n");
  const y = b.split("\n");
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) return i + 1;
  return 0;
}

export async function runChain(opts: ChainOptions = {}): Promise<ChainSummary> {
  const streamDir = opts.streamDir ?? DATA_DIR;
  const explainDir = opts.explainDir ?? DATA_EXPLAIN;
  const rulebookDir = opts.rulebookDir ?? DATA_RULEBOOK;
  const replay = opts.replay ?? replayNoBuild;
  const log = opts.log ?? (() => {});
  const startedAt = new Date();
  const t0 = performance.now();
  const tmp = mkdtempSync(join(tmpdir(), "weekly-chain-"));
  const steps: StepResult[] = [];
  const guard = guardFetch();
  const state: { plan?: Plan; planText?: string; jsonl?: string; streamPath?: string; streamHash?: string; active?: string | null } = {};
  let failed = false;

  const step = async (id: StepId, fn: (r: StepResult) => Promise<void> | void, skip?: string): Promise<void> => {
    const r: StepResult = { id, title: STEP_TITLES[id], status: "ok", reason: "", durationMs: 0, llmCalls: 0, warnings: [], detail: {} };
    if (failed || skip) {
      r.status = "skipped";
      r.reason = failed ? "앞 단계 실패" : skip!;
      steps.push(r);
      log(`[weekly] ${r.title}: skipped — ${r.reason}`);
      return;
    }
    const s = performance.now();
    try {
      await fn(r);
    } catch (e) {
      r.status = "fail";
      r.reason ||= errText(e);
    }
    r.durationMs = Math.round(performance.now() - s);
    r.llmCalls = guard.take();
    if (r.llmCalls > 0 && r.status === "ok") {
      r.status = "fail";
      r.reason = `외부 호출 ${r.llmCalls}회를 시도했다 — 주간 체인은 호출 0이어야 한다`;
    }
    if (r.status === "fail") failed = true;
    steps.push(r);
    log(`[weekly] ${r.title}: ${r.status} ${(r.durationMs / 1000).toFixed(1)}s 호출 ${r.llmCalls}${r.reason ? ` — ${r.reason}` : ""}${r.warnings.length ? ` (경고 ${r.warnings.length})` : ""}`);
  };

  try {
    try {
      state.active = pickStream(undefined, streamDir);
    } catch (e) {
      state.active = null;
      log(`[weekly] ACTIVE 확인 실패: ${errText(e)}`);
    }

    await step("plan", async (r) => {
      const src = opts.planStub ?? openStub(PROMPT.name);
      if (src.kind !== "vcr") {
        r.reason = `녹화 카세트 vcr/${PROMPT.name}.json이 없다(수기 픽스처 폴백은 받지 않는다) — 수동 재플랜 절차(${RUNBOOK})`;
        throw new Error(r.reason);
      }
      let built: Awaited<ReturnType<typeof buildPlan>>;
      try {
        built = await buildPlan("stub", src);
      } catch (e) {
        r.reason = `플랜 입력이 바뀌었다(녹화에 없는 요청 — 플랜 프롬프트·규칙 표·강제 케이스) — 수동 재플랜 절차(${RUNBOOK}): ${errText(e)}`;
        throw e;
      }
      const plan = opts.editPlan ? opts.editPlan(built.plan) : built.plan;
      state.plan = plan;
      state.planText = `${JSON.stringify(plan, null, 2)}\n`;
      r.detail = { source: built.source, contracts: plan.contracts.length, planSha256: sha256(state.planText), recordedLabels: Object.keys(src.file.entries).length };
    });

    await step("expand", (r) => {
      state.jsonl = toJsonl(expand(state.plan!));
      state.streamHash = sha256(state.jsonl);
      state.streamPath = join(tmp, `${state.streamHash}.jsonl`);
      writeFileSync(state.streamPath, state.jsonl);
      r.detail = { streamHash: state.streamHash, events: state.jsonl.split("\n").filter((l) => l !== "").length, bytes: Buffer.byteLength(state.jsonl) };
    });

    await step("verify", (r) => {
      const report = verify(state.streamPath!, replay);
      const g = report.gates;
      const g2 = g.G2.status === "SKIPPED" ? null : g.G2;
      r.detail = { G1: g.G1.status, G2: g.G2.status, G3: g.G3.status, viewsSha256: g2?.summary?.viewsSha256 ?? null, demoAgents: g.G3.demoAgents.map((d) => d.agentId) };
      if (!report.ok) {
        const failedCases = g.G3.cases.filter((c) => c.status === "FAIL").map((c) => c.id);
        r.reason = `G1 ${g.G1.status} · G2 ${g.G2.status} · G3 ${g.G3.status}${failedCases.length ? ` (${failedCases.join(", ")})` : ""}`;
        throw new Error(r.reason);
      }
    });

    await step("hash", (r) => {
      if (!state.active) {
        r.reason = `data/stream/ACTIVE를 읽지 못했다(pickStream) — 대조할 기준이 없다`;
        throw new Error(r.reason);
      }
      const meta = readMeta(state.active, streamDir) as ReturnType<typeof readMeta> & { plan: { sha256?: string | null } };
      const planSha = sha256(state.planText!);
      r.detail = { active: state.active, produced: state.streamHash, planSha256: planSha, committedPlanSha256: meta.plan.sha256 ?? null };
      if (state.streamHash === state.active) return;
      r.reason =
        meta.plan.sha256 && meta.plan.sha256 !== planSha
          ? `플랜이 바뀌었다(녹화 응답은 같고 플랜 sha256 ${planSha.slice(0, 12)} ≠ 커밋 ${meta.plan.sha256.slice(0, 12)} — 강제 케이스·규칙 표) → 스트림 ${state.streamHash!.slice(0, 12)} ≠ ACTIVE ${state.active.slice(0, 12)} — 수동 재플랜 절차(${RUNBOOK})`
          : `같은 플랜인데 스트림 해시가 달라졌다(전개기·규칙이 바뀌었다) ${state.streamHash!.slice(0, 12)} ≠ ACTIVE ${state.active.slice(0, 12)} — 수동 재플랜 절차(${RUNBOOK})`;
      throw new Error(r.reason);
    });

    await step("rulebook", async (r) => {
      const records = await runRulebookStub(ARTICLES);
      const fails = records.filter((x) => x.groundingStatus === "FAIL");
      if (fails.length) {
        r.reason = `재생한 조항 ${fails.length}건이 FAIL(${fails.map((f) => f.article).join(", ")}) — 검증기·조항 계획이 바뀌었다`;
        throw new Error(r.reason);
      }
      const { hash, version, chunks } = build(records);
      const committed = existsSync(rulebookDir) ? (await import("node:fs")).readdirSync(rulebookDir).filter((d) => /^[0-9a-f]{64}$/.test(d)) : [];
      r.detail = { version, articles: records.length, chunks: chunks.length, committed: committed.map((d) => d.slice(0, 12)) };
      if (committed.length !== 1) {
        r.reason = `data/rulebook에 사규집이 ${committed.length}개 — 하나여야 대조할 수 있다`;
        throw new Error(r.reason);
      }
      if (committed[0] !== hash) {
        r.reason = `사규집 재생 결과 ${version} ≠ 커밋 ${committed[0]!.slice(0, 12)} — 조항 계획·청크 규칙·카세트가 바뀌었다(rulebook --record로 다시 녹화하고 같은 커밋에 data/rulebook을 바꾼다)`;
        throw new Error(r.reason);
      }
      const out = writeRulebook(join(tmp, "rulebook"), hash, records, chunks);
      // 조항 레코드의 provider는 재생이 "vcr"로 적는다(녹화 때는 "groq") — 그 칸만 빼고 비교. 청크는 바이트 그대로
      const sansProvider = (text: string) =>
        text
          .split("\n")
          .map((l) => (l.trim() ? JSON.stringify({ ...(JSON.parse(l) as Record<string, unknown>), provider: undefined }) : l))
          .join("\n");
      for (const f of ["articles.jsonl", "chunks.jsonl"]) {
        const norm = f === "articles.jsonl" ? sansProvider : (t: string) => t;
        const line = firstDiffLine(norm(readFileSync(join(out, f), "utf8")), norm(readFileSync(join(rulebookDir, hash, f), "utf8")));
        if (line !== null) {
          r.reason = `사규집 ${f}가 커밋본과 다르다(${line}째 줄) — 같은 버전 해시인데 파일이 다르다`;
          throw new Error(r.reason);
        }
      }
    });

    await step("explain", (r) => {
      const hash = state.active!;
      const rows = streamRows(hash, streamDir).rows;
      const subjects = allSubjects(rows);
      const store = new ExplanationStore(explainDir, hash);
      const records = store.all();
      const active = records.filter((x) => x.promptVersion === promptVersionOf(x.kind));
      const pass = active.filter((x) => x.groundingStatus === "PASS");
      const passKeys = new Set(pass.map((x) => labelOf(x)));
      const subjectKeys = new Set(subjects.map((s) => labelOf(s)));
      const missing = subjects.filter((s) => !passKeys.has(labelOf(s))).map((s) => labelOf(s));
      const orphan = pass.filter((x) => !subjectKeys.has(labelOf(x))).map((x) => labelOf(x));
      const byKind = (xs: readonly { kind: string }[]) => Object.fromEntries(["LINE", "LIMIT", "MONTH_DIFF"].map((k) => [k, xs.filter((x) => x.kind === k).length]));
      r.detail = {
        stream: hash,
        subjects: subjects.length,
        subjectsByKind: byKind(subjects),
        activePass: pass.length,
        activeFail: active.length - pass.length,
        historyRecords: records.length - active.length,
        missing: missing.length,
        missingLabels: missing.slice(0, 20),
        orphanPass: orphan.length,
      };
      if (missing.length) r.warnings.push(`설명 대상 ${subjects.length}건 중 활성 버전 PASS 레코드가 없는 대상 ${missing.length}건(실패 아님 — daily-explain 배치·재생성 대상)`);
      if (orphan.length) r.warnings.push(`활성 스트림 설명 대상이 아닌 PASS 레코드 ${orphan.length}건`);
    });

    await step(
      "remote",
      (r) => {
        const remote = opts.remote!;
        const active = remote.activeStream();
        r.detail = { remoteActive: active };
        if (active !== state.active) {
          r.reason = `원격 stream_meta 활성 ${active ? active.slice(0, 12) : "없음"} ≠ ACTIVE ${state.active!.slice(0, 12)} — 운영 전환과 저장소 ACTIVE가 어긋났다`;
          throw new Error(r.reason);
        }
        const rep = remote.recheck();
        r.detail = { ...r.detail, recheckStream: rep.streamHash, rows: rep.rows, pass: rep.pass, fail: rep.fail, violations: rep.violations.length };
        if (rep.streamHash !== state.active) {
          r.reason = `재검증한 스트림 ${rep.streamHash.slice(0, 12)} ≠ ACTIVE`;
          throw new Error(r.reason);
        }
        if (rep.violations.length) {
          r.reason = `원격 설명 전수 재검증 위반 ${rep.violations.length}건(활성 버전 PASS 행)`;
          throw new Error(r.reason);
        }
      },
      opts.remote ? undefined : "--remote-verify 없음(로컬 실행)",
    );
  } finally {
    guard.restore();
    if (!opts.keepTmp) rmSync(tmp, { recursive: true, force: true });
  }

  const finishedAt = new Date();
  return {
    kind: "weekly-chain",
    version: 1,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: Math.round(performance.now() - t0),
    ok: !failed,
    activeStream: state.active ?? null,
    streamHash: state.streamHash ?? null,
    steps,
    llmCalls: { total: steps.reduce((n, s) => n + s.llmCalls, 0) },
  };
}

const sec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const cell = (s: string) => s.replaceAll("|", "\\|").replaceAll("\n", " ");

/** 사람이 읽는 표(마크다운 — stdout · $GITHUB_STEP_SUMMARY). */
export function chainMarkdown(s: ChainSummary): string {
  const out = [
    `### 주간 체인 — ${s.ok ? "통과" : "실패"} (녹화 재생, LLM 호출 ${s.llmCalls.total})`,
    "",
    `- 시작 ${s.startedAt} · 소요 ${sec(s.durationMs)} · ACTIVE \`${s.activeStream ? s.activeStream.slice(0, 12) : "없음"}\` · 재생 스트림 \`${s.streamHash ? s.streamHash.slice(0, 12) : "—"}\``,
    "",
    "| 단계 | 결과 | 소요 | LLM 호출 | 비고 |",
    "|---|---|---|---|---|",
    ...s.steps.map((x) => `| ${x.title} | ${x.status} | ${x.status === "skipped" ? "—" : sec(x.durationMs)} | ${x.llmCalls} | ${cell([x.reason, ...x.warnings].filter(Boolean).join(" · ") || noteOf(x))} |`),
    "",
  ];
  return out.join("\n");
}

function noteOf(x: StepResult): string {
  const d = x.detail as Record<string, unknown>;
  switch (x.id) {
    case "plan":
      return `${d.source} · 계약 ${d.contracts}`;
    case "expand":
      return `이벤트 ${d.events}`;
    case "verify":
      return `데모 ${(d.demoAgents as string[] | undefined)?.join("·") ?? ""}`;
    case "hash":
      return `= ACTIVE`;
    case "rulebook":
      return `${d.version} · 조항 ${d.articles} · 청크 ${d.chunks}`;
    case "explain":
      return `대상 ${d.subjects} = 활성 PASS ${d.activePass}`;
    case "remote":
      return `원격 활성 = ACTIVE · 재검증 ${d.rows}행 위반 0`;
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  let remote: RemoteRunner | null = null;
  if (args.includes("--remote-verify")) {
    // --local-d1: 같은 단계를 로컬 D1(wrangler --local)에 — 워크플로 run 블록 리허설용. 워크플로는 쓰지 않는다
    const target = args.includes("--local-d1") ? "--local" : "--remote";
    if (target === "--local") console.log("[weekly] 원격 확인 대상 = 로컬 D1(--local-d1 리허설)");
    const { wranglerExec } = await import("../load/d1.ts");
    remote = remoteRunnerOf(wranglerExec(target));
  }
  const summary = await runChain({ remote, keepTmp: args.includes("--keep-tmp"), log: (l) => console.log(l) });
  const md = chainMarkdown(summary);
  console.log("");
  console.log(md);
  const out = arg("--summary");
  if (out) writeFileSync(out, `${JSON.stringify(summary, null, 2)}\n`);
  const mdOut = arg("--markdown");
  if (mdOut) appendFileSync(mdOut, `${md}\n`);
  process.exit(summary.ok ? 0 : 1);
}

if (import.meta.main) await main();
