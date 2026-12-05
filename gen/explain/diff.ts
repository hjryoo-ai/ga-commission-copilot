// 스트림이 바뀔 때 바뀐 설명 대상 판정과 이월(설계서 v0.1.53 §4.1(b) "스트림이 바뀔 때", PHASES Phase 7 항목 2).
// - 판정: 설명 대상(설계사·종류·subject)마다 설명 생성이 쓰는 컨텍스트 빌더(context.ts contextOf)로 옛·새 스트림 컨텍스트를 만들고,
//   키를 정렬한 JSON(정규화)이 같으면 SAME, 다르면 CHANGED, 새 스트림에만 있으면 ADDED, 옛 스트림에만 있으면 REMOVED. 필드를 빼지 않는다.
// - 이월(--carry): SAME 대상의 옛 설명 레코드(활성 프롬프트 버전 · PASS)를 새 컨텍스트로 G4·G5·G6 다시 돌려 PASS인 것만 새 해시 저장소로 옮긴다.
//   LLM 호출 없음 — 검증기를 우회하지 않는다(CLAUDE.md 규약 1). 옮긴 뒤 설명 배치(--batch)는 캐시에 있는 대상을 건너뛰므로 CHANGED·ADDED만 생성 대상이 된다.
//   pnpm --dir gen run explain:diff -- --from <old> --to <new> [--stream-dir <dir>] [--explain-dir <dir>] [--carry [--carry-dir <dir>]] [--json]
import { gateExplanation, type Json } from "@copilot/grounding";
import { openStub, type VcrFile } from "../providers/cassette.ts";
import { DATA_DIR, readMeta, viewsOf } from "../load/views.ts";
import { type AgentRows, contextOf, type Kind } from "./context.ts";
import { explainRequest, labelOf, promptVersionOf, type Subject } from "./generate.ts";
import { agentRowsOf, allSubjects, type Cassette, GATED_CASSETTES, GROQ_CASSETTE } from "./run.ts";
import { DATA_EXPLAIN, type ExplanationRecord, ExplanationStore, KINDS } from "./store.ts";

export type Change = "SAME" | "CHANGED" | "ADDED" | "REMOVED";
export const CHANGES: readonly Change[] = ["SAME", "CHANGED", "ADDED", "REMOVED"];

export interface SubjectDiff {
  agentId: string;
  kind: Kind;
  subjectId: string;
  change: Change;
  /** CHANGED일 때 값이 다른 잎 경로(배열 첨자는 [] — 예 line.amount, history[].accumAfter). */
  paths?: string[];
}

export interface StreamRows {
  hash: string;
  rows: AgentRows[];
}

/** 키를 정렬한 JSON(정규화). 배열 순서는 컨텍스트 빌더가 정한 결정론 순서라 그대로 둔다. */
export function canonicalJson(v: Json | undefined): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map((x: Json) => canonicalJson(x)).join(",")}]`;
  const o = v as { readonly [k: string]: Json | undefined };
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
    .join(",")}}`;
}

/** 두 값이 다른 잎 경로(정렬·중복 제거). 한쪽에만 있는 키·길이가 다른 배열의 남는 원소도 경로로 센다. */
export function diffPaths(a: Json | undefined, b: Json | undefined, at = ""): string[] {
  const isObj = (x: Json | undefined): x is { readonly [k: string]: Json | undefined } => x !== null && typeof x === "object" && !Array.isArray(x);
  const out = new Set<string>();
  const walk = (x: Json | undefined, y: Json | undefined, p: string) => {
    if (Array.isArray(x) && Array.isArray(y)) {
      if (x.length !== y.length) out.add(`${p}.length`);
      for (let i = 0; i < Math.max(x.length, y.length); i++) walk(x[i], y[i], `${p}[]`);
      return;
    }
    if (isObj(x) && isObj(y)) {
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p ? `${p}.${k}` : k);
      return;
    }
    if (canonicalJson(x) !== canonicalJson(y)) out.add(p || "(root)");
  };
  walk(a, b, at);
  return [...out].sort();
}

const keyOf = (s: Pick<Subject, "agentId" | "kind" | "subjectId">) => `${s.agentId}\u001f${s.kind}\u001f${s.subjectId}`;

/** 옛 → 새 스트림의 설명 대상 판정(대상 순서: 새 스트림 allSubjects 순, 그다음 REMOVED). */
export function diffSubjects(from: StreamRows, to: StreamRows): SubjectDiff[] {
  const oldBy = new Map(from.rows.map((r) => [r.agentId, r]));
  const newBy = new Map(to.rows.map((r) => [r.agentId, r]));
  const oldSubjects = allSubjects(from.rows);
  const newSubjects = allSubjects(to.rows);
  const oldKeys = new Set(oldSubjects.map(keyOf));
  const newKeys = new Set(newSubjects.map(keyOf));
  const out: SubjectDiff[] = [];
  for (const s of newSubjects) {
    const base = { agentId: s.agentId, kind: s.kind, subjectId: s.subjectId };
    if (!oldKeys.has(keyOf(s))) {
      out.push({ ...base, change: "ADDED" });
      continue;
    }
    const a = contextOf(oldBy.get(s.agentId)!, s.kind, s.subjectId);
    const b = contextOf(newBy.get(s.agentId)!, s.kind, s.subjectId);
    if (canonicalJson(a) === canonicalJson(b)) out.push({ ...base, change: "SAME" });
    else out.push({ ...base, change: "CHANGED", paths: diffPaths(a, b) });
  }
  for (const s of oldSubjects) if (!newKeys.has(keyOf(s))) out.push({ agentId: s.agentId, kind: s.kind, subjectId: s.subjectId, change: "REMOVED" });
  return out;
}

export type Tally = Record<Kind, Record<Change, number>>;

export function tally(diff: readonly SubjectDiff[]): Tally {
  const t = Object.fromEntries(KINDS.map((k) => [k, Object.fromEntries(CHANGES.map((c) => [c, 0]))])) as Tally;
  for (const d of diff) t[d.kind][d.change]++;
  return t;
}

/** CHANGED 대상에서 달라진 경로별 대상 수(종류:경로 → 건수, 많은 순). */
export function pathCounts(diff: readonly SubjectDiff[]): [string, number][] {
  const m = new Map<string, number>();
  for (const d of diff) for (const p of d.paths ?? []) m.set(`${d.kind}:${p}`, (m.get(`${d.kind}:${p}`) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export interface CarryReport {
  from: string;
  to: string;
  /** SAME 대상 수. */
  same: number;
  /** 새 해시 저장소로 옮긴 레코드(활성 버전 · PASS · 새 컨텍스트로 G4~G6 재검증 PASS). */
  carried: number;
  /** 새 저장소에 이미 같은 키가 있어 건너뛴 수(다시 돌려도 같은 결과 — 멱등). */
  alreadyPresent: number;
  /** SAME인데 옛 저장소에 활성 버전 레코드가 없던 대상. */
  noRecord: number;
  /** 활성 버전이지만 FAIL인 옛 레코드(옮기지 않는다 — 새 해시에서는 생성 대상). */
  failRecords: number;
  /** 옛 저장소의 비활성 버전 레코드(이력 — 화면에 나가지 않는다, 옮기지 않는다). */
  historyRecords: number;
  /** 새 컨텍스트 재검증에 걸려 옮기지 않은 레코드. */
  rejected: { label: string; g4: string[]; g5: string[]; g6: string[] }[];
}

/**
 * 이월: SAME 대상의 옛 레코드를 새 해시 저장소로. 레코드는 streamHash만 바꾸고 본문·인용·사용 숫자·createdAt은 그대로다.
 * 옮기기 전에 새 스트림의 컨텍스트로 G4·G5·G6을 다시 돌린다(규약 1 — 검증기 우회 금지). 저장 시 G1(레코드 스키마)은 store.put이 본다.
 */
export function carry(diff: readonly SubjectDiff[], to: StreamRows, oldStore: ExplanationStore, newStore: ExplanationStore): CarryReport {
  if (newStore.hash !== to.hash) throw new Error(`새 저장소 해시 ${newStore.hash.slice(0, 12)} ≠ 새 스트림 ${to.hash.slice(0, 12)}`);
  const newBy = new Map(to.rows.map((r) => [r.agentId, r]));
  const same = new Set(diff.filter((d) => d.change === "SAME").map(keyOf));
  const report: CarryReport = { from: oldStore.hash, to: to.hash, same: same.size, carried: 0, alreadyPresent: 0, noRecord: 0, failRecords: 0, historyRecords: 0, rejected: [] };
  const withActive = new Set<string>();
  for (const r of oldStore.all()) {
    if (!same.has(keyOf(r))) continue;
    if (r.promptVersion !== promptVersionOf(r.kind)) {
      report.historyRecords++;
      continue;
    }
    withActive.add(keyOf(r));
    if (r.groundingStatus !== "PASS") {
      report.failRecords++;
      continue;
    }
    if (newStore.has(r)) {
      report.alreadyPresent++;
      continue;
    }
    const ctx = contextOf(newBy.get(r.agentId)!, r.kind, r.subjectId);
    if (!ctx) throw new Error(`${labelOf(r)}: 새 스트림 컨텍스트 없음(SAME 판정과 모순)`);
    const g = gateExplanation({ text: r.text, citedFields: r.citedFields, numbersUsed: r.numbersUsed }, ctx, { ownAgentId: r.agentId });
    if (g.status !== "PASS") {
      report.rejected.push({ label: labelOf(r), g4: g.g4, g5: g.g5, g6: g.g6 });
      continue;
    }
    const moved: ExplanationRecord = { ...r, streamHash: to.hash };
    newStore.put(moved);
    report.carried++;
  }
  report.noRecord = [...same].filter((k) => !withActive.has(k)).length;
  return report;
}

export interface PendingReport {
  /** 새 스트림 대상 중 새 저장소에 활성 버전 레코드가 없는 것(= 설명 배치가 생성할 것). */
  pending: (SubjectDiff & { label: string; replayable: string[] })[];
  byChange: Record<Change, number>;
  byKind: Record<Kind, number>;
  /** 카세트별 재생 가능한 건수(라벨이 있고 요청 해시가 지금 컨텍스트로 만든 해시와 같다). */
  replayable: Record<string, number>;
  /** 어느 카세트로도 재생할 수 없는 건수 = 실호출이 필요한 건수. */
  needsLive: number;
}

/** 생성 대상(캐시 없음) 목록과 카세트 재생 가능 여부. 실제 생성 호출은 하지 않는다. */
export function pendingAfterCarry(diff: readonly SubjectDiff[], to: StreamRows, newStore: ExplanationStore, cassettes: readonly Cassette[] = [GROQ_CASSETTE, ...GATED_CASSETTES]): PendingReport {
  const newBy = new Map(to.rows.map((r) => [r.agentId, r]));
  const files = cassettes.map((c) => {
    try {
      const src = openStub(c.name);
      return { c, file: src.kind === "vcr" ? (src.file as VcrFile) : null };
    } catch {
      return { c, file: null };
    }
  });
  const pending: PendingReport["pending"] = [];
  for (const d of diff) {
    if (d.change === "REMOVED") continue;
    if (newStore.has({ ...d, promptVersion: promptVersionOf(d.kind) })) continue;
    const label = labelOf(d);
    const ctx = contextOf(newBy.get(d.agentId)!, d.kind, d.subjectId)!;
    const replayable = files.filter(({ c, file }) => file?.entries[label]?.requestHash === explainRequest(d.kind, ctx, c.model).hash).map(({ c }) => c.name);
    pending.push({ ...d, label, replayable });
  }
  const byChange = Object.fromEntries(CHANGES.map((c) => [c, pending.filter((p) => p.change === c).length])) as Record<Change, number>;
  const byKind = Object.fromEntries(KINDS.map((k) => [k, pending.filter((p) => p.kind === k).length])) as Record<Kind, number>;
  const replayable = Object.fromEntries(cassettes.map((c) => [c.name, pending.filter((p) => p.replayable.includes(c.name)).length]));
  return { pending, byChange, byKind, replayable, needsLive: pending.filter((p) => p.replayable.length === 0).length };
}

/** 스트림 폴더의 meta(데모 설계사 3명)와 projection-java 뷰 → 데모 설계사 행. */
export function streamRows(hash: string, dir = DATA_DIR, viewsDir?: string): StreamRows {
  const meta = readMeta(hash, dir);
  if (!meta.demoAgents || meta.demoAgents.length !== 3) throw new Error(`${hash.slice(0, 12)}: meta.demoAgents 3명 없음 — pnpm run verify`);
  return { hash, rows: agentRowsOf(viewsOf(hash, meta, dir, viewsDir), meta.demoAgents.map((d) => d.agentId)) };
}

function main(): void {
  const args = process.argv.slice(2);
  const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const from = arg("--from");
  const to = arg("--to");
  if (!from || !to || !/^[0-9a-f]{64}$/.test(from) || !/^[0-9a-f]{64}$/.test(to)) {
    console.error("usage: explain:diff -- --from <old sha256> --to <new sha256> [--stream-dir <dir>] [--from-dir <dir>] [--to-dir <dir>] [--explain-dir <dir>] [--carry [--carry-dir <dir>]] [--json]");
    process.exit(2);
  }
  const streamDir = arg("--stream-dir") ?? DATA_DIR;
  const a = streamRows(from, arg("--from-dir") ?? streamDir);
  const b = streamRows(to, arg("--to-dir") ?? streamDir);
  const diff = diffSubjects(a, b);
  const t = tally(diff);
  const paths = pathCounts(diff);
  let carried: CarryReport | undefined;
  let pending: PendingReport | undefined;
  if (args.includes("--carry")) {
    const explainDir = arg("--explain-dir") ?? DATA_EXPLAIN;
    const newStore = new ExplanationStore(arg("--carry-dir") ?? explainDir, to);
    carried = carry(diff, b, new ExplanationStore(explainDir, from), newStore);
    pending = pendingAfterCarry(diff, b, newStore);
  }
  if (args.includes("--json")) {
    console.log(JSON.stringify({ from, to, tally: t, changedPaths: Object.fromEntries(paths), subjects: diff.filter((d) => d.change !== "SAME"), carry: carried, pending }, null, 2));
    return;
  }
  console.log(`explain:diff ${from.slice(0, 12)} → ${to.slice(0, 12)} (데모 ${a.rows.map((r) => r.agentId).join("·")} → ${b.rows.map((r) => r.agentId).join("·")})`);
  console.log(`  ${"kind".padEnd(11)} ${CHANGES.map((c) => c.padStart(8)).join(" ")}`);
  for (const k of KINDS) console.log(`  ${k.padEnd(11)} ${CHANGES.map((c) => String(t[k][c]).padStart(8)).join(" ")}`);
  console.log(`  ${"합계".padEnd(10)} ${CHANGES.map((c) => String(KINDS.reduce((n, k) => n + t[k][c], 0)).padStart(8)).join(" ")}`);
  if (paths.length) console.log(`  달라진 경로(대상 수): ${paths.map(([p, n]) => `${p} ${n}`).join(" · ")}`);
  for (const d of diff.filter((x) => x.change !== "SAME")) console.log(`  ${d.change.padEnd(7)} ${labelOf(d)}${d.paths ? `  [${d.paths.join(", ")}]` : ""}`);
  if (carried && pending) {
    console.log(
      `carry → ${to.slice(0, 12)}: SAME ${carried.same} · 옮김 ${carried.carried} · 이미 있음 ${carried.alreadyPresent} · 재검증 탈락 ${carried.rejected.length} · 레코드 없음 ${carried.noRecord} · FAIL 레코드 ${carried.failRecords} · 이력 버전(옮기지 않음) ${carried.historyRecords}`,
    );
    for (const r of carried.rejected) console.log(`  탈락 ${r.label} ${JSON.stringify({ g4: r.g4, g5: r.g5, g6: r.g6 })}`);
    console.log(
      `생성 대상(캐시 없음) ${pending.pending.length} — ${CHANGES.filter((c) => pending!.byChange[c]).map((c) => `${c} ${pending!.byChange[c]}`).join(" · ") || "없음"} · ${KINDS.map((k) => `${k} ${pending!.byKind[k]}`).join(" · ")}`,
    );
    console.log(`  카세트 재생 가능: ${Object.entries(pending.replayable).map(([c, n]) => `${c} ${n}`).join(" · ")} → 실호출이 필요한 건수 ${pending.needsLive}`);
    for (const p of pending.pending) console.log(`  생성 ${p.change.padEnd(7)} ${p.label}${p.replayable.length ? `  (재생 가능: ${p.replayable.join(", ")})` : ""}`);
  }
}

if (import.meta.main) main();
