// 재구축(설계서 v0.1.52 §5.4, PHASES Phase 7 항목 3): 로컬 D1의 파생 표를 비우고 같은 스트림·생성물로 다시 적재한 뒤 전수 재검증, 표별 체크섬.
//   pnpm run rebuild [--stream <sha256>] [--json]        (저장소 루트 — gen 스크립트로 넘긴다. --local이 기본이자 유일한 대상)
// 적재는 load:d1과 같은 함수(flow.loadSlot · loadExplanations · loadRulebook · loadSimStub)를 그대로 부른다 — SQL 생성 로직을 따로 두지 않는다.
// --remote는 받지 않는다: 원격에서 "비우고 다시 적재"는 서비스 중단이다. 원격 무중단 재적재는 슬롯 흐름(load:d1 → 다음 날 --purge-inactive)이 맡는다.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { recheckExplanations, type RecheckReport } from "../explain/recheck.ts";
import { DATA_RULEBOOK, pickRulebook, readChunks } from "../rulebook/store.ts";
import { TENANT } from "../world/rules/tables.ts";
import { DATA_EXPLAIN_DIR, loadRulebook, loadSimStub, readExplanationRecords, streamInfoOf, wranglerExec } from "./d1.ts";
import { type D1Exec, type ExplanationInput, loadExplanations, loadSlot, metaRows, type Recheck, recheck, slotCounts, type StreamInfo } from "./flow.ts";
import { simStubRows } from "./simStub.ts";
import { loadMigration, READ_MODEL, type Row, type Slot, slotTable, sqlValue } from "./sql.ts";
import { DATA_DIR, pickStream, readMeta, viewsOf } from "./views.ts";

/** 슬롯 없는 파생 표(스트림·data/explain·data/rulebook·contracts/sim에서 온다). 비우는 순서의 앞쪽: stream_meta를 먼저 지워 도중에 멈추면 "활성 스트림 없음"이 되게 한다. */
const UNSLOTTED_DERIVED = ["stream_meta", "demo_agents", "explanation", "rulebook_chunk", "sim_stub"] as const;

/** 재구축이 비우고 다시 채우는 표(물리 이름) — 읽기 모델 8표 × 슬롯 a·b + 슬롯 없는 파생 표 5개. 설계서 §5.4 재구축과 같은 목록. */
export const DERIVED_TABLES: readonly string[] = [...UNSLOTTED_DERIVED, ...READ_MODEL.flatMap((t) => [slotTable(t, "a"), slotTable(t, "b")])];

/** 운영 기록 표 — 재구축이 지우지도 쓰지도 않는다(답변 기록·예산 카운터·평가 런·로컬 녹화 원문). */
export const KEPT_TABLES: readonly string[] = ["answer_log", "budget_counter", "eval_run", "eval_case_result", "llm_trace"];

/** D1·SQLite 내부 표(마이그레이션 기록 · _cf_METADATA · sqlite_sequence 등) — 어느 목록에도 넣지 않고 건드리지 않는다. */
const isSystemTable = (name: string) => name === "d1_migrations" || name.startsWith("_cf_") || name.startsWith("sqlite_");

/** tenant_id 열이 없는 파생 표(공용 표) — 표 전체를 지운다. 나머지는 테넌트 조건으로 지운다. */
const NO_TENANT = new Set(["stream_meta", "rulebook_chunk"]);

/** 체크섬 대상(논리 이름). 슬롯 표는 활성 슬롯 것을 슬롯 이름 없이 센다. */
export const CHECKSUM_TABLES: readonly string[] = [...READ_MODEL, ...UNSLOTTED_DERIVED];

/**
 * 체크섬에서 빼는 열과 이유. 이 밖의 열은 전부 스트림 meta·뷰·data/explain·data/rulebook·contracts/sim에서 온 값이라 결정론이다.
 * - stream_meta.verified_at: 적재 시각(flow.loadSlot의 new Date()) — 벽시계라 재구축마다 다르다.
 * - stream_meta.slot: 어느 슬롯에 들어갔는지 — 체크섬은 슬롯과 무관해야 한다(슬롯 표도 슬롯 이름 없이 센다).
 */
export const CHECKSUM_EXCLUDE: Readonly<Record<string, readonly string[]>> = { stream_meta: ["verified_at", "slot"] };

export interface RebuildInputs {
  info: StreamInfo;
  views: Readonly<Record<string, Row[]>>;
  /** data/explain/<hash>/ 레코드. 디렉터리가 없으면 null(설명 단계를 건너뛴다). */
  explanations: readonly ExplanationInput[] | null;
  /** data/rulebook의 사규집 해시. 없으면 null. */
  rulebookHash: string | null;
  /** 시뮬레이션 스텁을 넣는가(contracts/sim — 늘 있다). */
  simStub: boolean;
}

export interface TableChecksum {
  table: string;
  rows: number;
  sha256: string;
  excluded: readonly string[];
}

export interface RebuildReport {
  streamHash: string;
  slot: Slot;
  purged: Record<string, number>;
  kept: { before: Record<string, number>; after: Record<string, number> };
  check: Recheck;
  inactiveSlot: Record<string, number>;
  explanation: { records: number; rows: number; recheck: Pick<RecheckReport, "rows" | "pass" | "fail"> & { violations: number; historyViolations: number } } | null;
  rulebook: { hash: string; chunks: number; rows: number } | null;
  simStub: { rows: number } | null;
  problems: string[];
  checksums: TableChecksum[];
  total: string;
}

type Log = (line: string) => void;

const countAll = (db: D1Exec, tables: readonly string[]) =>
  db.query(`SELECT ${tables.map((t) => `(SELECT COUNT(*) FROM ${t}) AS ${t}`).join(", ")}`)[0] as Record<string, number>;

/** D1의 표가 DERIVED ∪ KEPT(∪ 내부 표)와 정확히 같아야 한다 — 새 마이그레이션 표가 생기면 어느 쪽인지 먼저 정한다. */
export function checkTableLists(db: D1Exec): void {
  const names = db.query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").map((r) => String(r.name)).filter((n) => !isSystemTable(n));
  const known = new Set([...DERIVED_TABLES, ...KEPT_TABLES]);
  const unknown = names.filter((n) => !known.has(n));
  const missing = [...known].filter((n) => !names.includes(n));
  if (unknown.length || missing.length) throw new Error(`표 목록 불일치 — 모르는 표 ${unknown.join(",") || "없음"}, 없는 표 ${missing.join(",") || "없음"}: gen/load/rebuild.ts DERIVED_TABLES·KEPT_TABLES와 설계서 §5.4를 먼저 고친다`);
}

/** 파생 표 비우기 문장(stream_meta 먼저). tenant_id가 있는 표는 테넌트 조건으로. */
export function purgeStatements(tenant = TENANT): string[] {
  return DERIVED_TABLES.map((t) => (NO_TENANT.has(t) ? `DELETE FROM ${t}` : `DELETE FROM ${t} WHERE tenant_id = ${sqlValue(tenant)}`));
}

/** 한 행 직렬화: 열 이름 순 값 배열의 JSON. 수는 안전 정수만(규약 8 — REAL이 섞이면 멈춘다). */
function serialize(table: string, cols: readonly string[], r: Row): string {
  return JSON.stringify(
    cols.map((c) => {
      const v = r[c];
      if (v === null || typeof v === "string") return v;
      if (typeof v === "number" && Number.isSafeInteger(v)) return v;
      throw new Error(`${table}.${c}: 체크섬 직렬화 못 하는 값(${typeof v} ${String(v)}) — 정수 원·TEXT·NULL만`);
    }),
  );
}

/**
 * 표별 체크섬: 열(제외 목록 뺀 것)을 이름 순으로, 행을 PK 순(PK 없으면 전체 열 순)으로 읽어
 * sha256("<표>\n" + JSON(열 이름) + "\n" + 행마다 JSON(값 배열) + "\n"). 전체 = sha256(표마다 "<표> <sha256>\n", CHECKSUM_TABLES 순).
 * 슬롯 표는 활성 슬롯(physical `<표>_<slot>`)을 읽고 이름은 슬롯 없이 쓴다.
 */
export function checksums(db: D1Exec, slot: Slot): { tables: TableChecksum[]; total: string } {
  const physical = (t: string) => ((READ_MODEL as readonly string[]).includes(t) ? slotTable(t, slot) : t);
  // D1은 sqlite_master와 pragma_table_info의 조인을 막는다(SQLITE_AUTH) — 표마다 스칼라 서브쿼리 한 문장으로 읽는다
  const info = db.query(
    `SELECT ${CHECKSUM_TABLES.map((t) => `(SELECT json_group_array(json_array(name, pk)) FROM (SELECT name, pk FROM pragma_table_info('${physical(t)}') ORDER BY cid)) AS ${t}`).join(",\n  ")}`,
  )[0] as Record<string, string>;
  const tables = CHECKSUM_TABLES.map((t): TableChecksum => {
    const pragma = JSON.parse(info[t] ?? "[]") as [string, number][];
    if (pragma.length === 0) throw new Error(`${physical(t)}: 열 정보 없음`);
    const excluded = CHECKSUM_EXCLUDE[t] ?? [];
    for (const c of excluded) if (!pragma.some(([n]) => n === c)) throw new Error(`${t}: 제외 열 ${c}가 표에 없다 — CHECKSUM_EXCLUDE를 고친다`);
    const cols = pragma.map(([n]) => n).filter((n) => !excluded.includes(n)).sort();
    const pk = pragma.filter(([, k]) => k > 0).sort((a, b) => a[1] - b[1]).map(([n]) => n);
    const order = (pk.length ? pk : pragma.map(([n]) => n)).join(", ");
    const rows = db.query(`SELECT ${cols.join(", ")} FROM ${physical(t)} ORDER BY ${order}`);
    const h = createHash("sha256").update(`${t}\n${JSON.stringify(cols)}\n`);
    for (const r of rows) h.update(`${serialize(t, cols, r)}\n`);
    return { table: t, rows: rows.length, sha256: h.digest("hex"), excluded };
  });
  const total = createHash("sha256").update(tables.map((x) => `${x.table} ${x.sha256}\n`).join("")).digest("hex");
  return { tables, total };
}

/**
 * 재구축: ① 표 목록 확인 ② 파생 표 비우기(한 번의 apply) → 전부 0행 확인 ③ 스트림 적재(loadSlot — 빈 D1이라 슬롯 a, ⑤ 재검사·전환 포함)
 * ④ 설명(data/explain이 있으면) ⑤ 사규집 청크 ⑥ 시뮬레이션 스텁 ⑦ 전수 재검증(슬롯 재검사 · 비활성 슬롯 0행 · 설명 전수 재검증 · 표별 행 수)
 * ⑧ 운영 기록 표 행 수 그대로 ⑨ 체크섬. 문제가 하나라도 있으면 report.problems에 쌓고 던진다(체크섬은 그 전에 계산해 report에 남긴다).
 */
export function rebuild(db: D1Exec, inputs: RebuildInputs, opts: { log: Log; now?: () => string; tenant?: string; migrationSql?: string }): RebuildReport {
  const tenant = opts.tenant ?? TENANT;
  const log = opts.log;
  checkTableLists(db);
  const keptBefore = countAll(db, KEPT_TABLES);
  const purged = countAll(db, DERIVED_TABLES);
  log(`① 파생 표 ${DERIVED_TABLES.length}개 비우기(운영 기록 표 ${KEPT_TABLES.join("·")}는 그대로): 지우기 전 ${JSON.stringify(purged)}`);
  db.apply(purgeStatements(tenant), "rebuild-purge");
  const left = Object.entries(countAll(db, DERIVED_TABLES)).filter(([, n]) => n !== 0);
  if (left.length) throw new Error(`비운 뒤 남은 행 ${JSON.stringify(Object.fromEntries(left))} — 다른 테넌트 행이 있으면 재구축하지 않는다`);

  log(`② 스트림 적재 ${inputs.info.hash}`);
  const load = loadSlot(db, inputs.info, inputs.views, { migrationSql: opts.migrationSql ?? loadMigration(), log, now: opts.now, tenant });
  const slot = load.slot!;

  let explanation: RebuildReport["explanation"] = null;
  if (inputs.explanations) {
    log("③ 설명 적재");
    loadExplanations(db, inputs.info.hash, inputs.explanations, log, tenant);
  } else log("③ 설명 없음(data/explain/<hash> 없음) — 건너뜀");
  let rulebook: RebuildReport["rulebook"] = null;
  if (inputs.rulebookHash) {
    log("④ 사규집 청크 적재");
    const r = loadRulebook(db, inputs.rulebookHash, log);
    rulebook = { hash: inputs.rulebookHash, chunks: r.chunks, rows: r.after };
  } else log("④ 사규집 없음(data/rulebook 비어 있음) — 건너뜀");
  let simStub: RebuildReport["simStub"] = null;
  if (inputs.simStub) {
    log("⑤ 시뮬레이션 스텁 적재");
    simStub = { rows: loadSimStub(db, log).after.length };
  }

  log("⑥ 전수 재검증");
  const problems: string[] = [];
  const expected = Object.fromEntries(READ_MODEL.map((t) => [t, (inputs.views[t] ?? []).length]));
  const check = recheck(db, slot, expected, tenant);
  problems.push(...check.problems);
  log(`   슬롯 ${slot} 재검사: ${JSON.stringify(check.counts)} · 월 합산 불일치 ${check.monthInvariant.month_mismatch} · 월 행 없는 라인 묶음 ${check.monthInvariant.line_without_month}`);
  const inactiveSlot = slotCounts(db, slot === "a" ? "b" : "a", tenant);
  if (Object.values(inactiveSlot).some((n) => n !== 0)) problems.push(`비활성 슬롯이 비어 있지 않다 ${JSON.stringify(inactiveSlot)}`);
  const meta = metaRows(db);
  if (meta.rows.length !== 1 || meta.active?.stream_hash !== inputs.info.hash) problems.push(`stream_meta ${JSON.stringify(meta.rows)} — 재구축 스트림 1행이 활성이어야 한다`);
  if (inputs.explanations) {
    const re = recheckExplanations(db, inputs.info.hash, tenant);
    explanation = { records: inputs.explanations.length, rows: re.rows, recheck: { rows: re.rows, pass: re.pass, fail: re.fail, violations: re.violations.length, historyViolations: re.historyViolations.length } };
    log(`   설명 전수 재검증: 행 ${re.rows} — PASS ${re.pass} · FAIL ${re.fail}, PASS 행 위반 ${re.violations.length}(활성 버전) · 이력 버전 위반 ${re.historyViolations.length}(보고만)`);
    if (re.rows !== inputs.explanations.length) problems.push(`explanation D1 ${re.rows}행 ≠ 레코드 ${inputs.explanations.length}`);
    for (const v of re.violations) problems.push(`설명 위반 ${v.kind} ${v.agentId} ${v.subjectId} ${v.promptVersion}: ${v.problems.join(" | ")}`);
  }
  if (rulebook && rulebook.rows !== rulebook.chunks) problems.push(`rulebook_chunk ${rulebook.rows}행 ≠ 청크 ${rulebook.chunks}`);
  const keptAfter = countAll(db, KEPT_TABLES);
  for (const t of KEPT_TABLES) if (keptAfter[t] !== keptBefore[t]) problems.push(`운영 기록 표 ${t} ${keptBefore[t]} → ${keptAfter[t]} — 재구축이 건드렸다`);
  log(`   운영 기록 표 행 수(전 → 뒤): ${KEPT_TABLES.map((t) => `${t} ${keptBefore[t]}→${keptAfter[t]}`).join(", ")}`);

  const sums = checksums(db, slot);
  const report: RebuildReport = { streamHash: inputs.info.hash, slot, purged, kept: { before: keptBefore, after: keptAfter }, check, inactiveSlot, explanation, rulebook, simStub, problems, checksums: sums.tables, total: sums.total };
  if (problems.length) throw Object.assign(new Error(`재구축 재검증 실패: ${problems.join("; ")}`), { report });
  return report;
}

/** 파일에서 재구축 입력을 모은다(load:d1과 같은 출처: data/stream → projection-java 뷰, data/explain/<hash>, data/rulebook, contracts/sim). */
export function inputsFromFiles(hash: string): RebuildInputs {
  const meta = readMeta(hash);
  const dir = join(DATA_EXPLAIN_DIR, hash);
  const rulebooks = existsSync(DATA_RULEBOOK) ? readdirSync(DATA_RULEBOOK).filter((d) => /^[0-9a-f]{64}$/.test(d)) : [];
  const rulebookHash = rulebooks.length ? pickRulebook() : null;
  if (rulebookHash) readChunks(rulebookHash); // G1 먼저(비우기 전에 실패하게)
  simStubRows(); // CHECKSUMS.upstream 대조 먼저
  return { info: streamInfoOf(hash, meta), views: viewsOf(hash, meta), explanations: existsSync(dir) ? readExplanationRecords(dir) : null, rulebookHash, simStub: true };
}

export function formatChecksums(r: Pick<RebuildReport, "checksums" | "total">): string[] {
  return [
    ...r.checksums.map((c) => `  ${c.table.padEnd(22)} ${String(c.rows).padStart(6)}행  ${c.sha256}${c.excluded.length ? `  (제외 열: ${c.excluded.join(", ")})` : ""}`),
    `  ${"전체".padEnd(20)} ${" ".repeat(8)}  ${r.total}`,
  ];
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.includes("--remote")) {
    console.error(
      "rebuild는 로컬 D1 전용이다(설계서 v0.1.52 §5.4). 원격에서 파생 표를 비우고 다시 적재하면 그동안 화면이 빈다(서비스 중단).\n" +
        "원격 재적재는 무중단 슬롯 흐름으로: pnpm --dir gen run load:d1 -- --remote [--stream <hash>] (비활성 슬롯 적재 → UPDATE 한 문장 전환) → 다음 날 00:00 UTC 이후 --purge-inactive.",
    );
    process.exit(2);
  }
  const json = args.includes("--json");
  const streamArg = args.includes("--stream") ? args[args.indexOf("--stream") + 1] : undefined;
  if (args.includes("--stream") && !/^[0-9a-f]{64}$/.test(streamArg ?? "")) {
    console.error("usage: pnpm run rebuild [--stream <sha256>] [--json]  (로컬 D1 전용)");
    process.exit(2);
  }
  if (!existsSync(DATA_DIR)) throw new Error("data/stream 없음 — 먼저 pnpm run verify");
  const hash = pickStream(streamArg);
  if (!existsSync(join(DATA_DIR, `${hash}.jsonl`))) throw new Error(`data/stream/${hash}.jsonl 없음`);
  mkdirSync(join(import.meta.dirname, "../out"), { recursive: true });
  // --json이면 stdout에는 JSON 한 덩어리만, 진행 줄은 stderr로
  const log = json ? (l: string) => console.error(l) : (l: string) => console.log(l);
  const started = Date.now();
  log(`rebuild --local ${hash}`);
  const inputs = inputsFromFiles(hash);
  let report: RebuildReport;
  try {
    report = rebuild(wranglerExec("--local"), inputs, { log });
  } catch (e) {
    const partial = (e as { report?: RebuildReport }).report;
    if (partial) {
      log("체크섬(재검증 실패 상태):");
      for (const l of formatChecksums(partial)) log(l);
    }
    console.error(`rebuild 실패: ${(e as Error).message}`);
    process.exit(1);
  }
  const ms = Date.now() - started;
  if (json) {
    const { check, ...rest } = report;
    console.log(JSON.stringify({ ...rest, counts: check.counts, monthInvariant: check.monthInvariant, durationMs: ms }, null, 2));
    return;
  }
  log("⑦ 체크섬(표별 sha256 — 정렬·직렬화는 gen/load/rebuild.ts checksums):");
  for (const l of formatChecksums(report)) log(l);
  log(`rebuild 완료 ${(ms / 1000).toFixed(1)}s — 전체 체크섬 ${report.total}`);
}

if (import.meta.main) main();
