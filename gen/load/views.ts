// data/stream/<hash>의 meta와 projection-java 리플레이 뷰(설계서 §5.1·§5.4 적재 ①). load:d1과 설명 생성(gen/explain)이 같이 쓴다.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "../providers/prompt.ts";
import type { DemoAgent } from "../verify/g3.ts";
import { REPLAY_BIN } from "../verify/g2.ts";
import { READ_MODEL, type Row } from "./sql.ts";

const OUT_DIR = join(import.meta.dirname, "../out");
export const DATA_DIR = join(REPO_ROOT, "data/stream");

export interface StreamMeta {
  generatedAt: string;
  eventCount: number;
  plan: { prompt: string };
  replay: { viewsSha256: string };
  demoAgents?: DemoAgent[];
}

/** 스트림이 여러 개일 때의 기본 스트림을 적는 파일(한 줄 — 스트림 해시, 설계서 v0.1.53 §5.4). 적재기는 고치지 않는다 — 재플랜 커밋에서 사람이 고친다. */
export const ACTIVE_FILE = "ACTIVE";

/**
 * 기본 스트림 고르기(설계서 v0.1.53 §5.4): `--stream`이 있으면 그것 → ACTIVE 파일이 있으면 그 해시(그 스트림 파일이 없으면 오류)
 * → 스트림이 정확히 1개면 그것 → 그 밖은 오류. ACTIVE가 없고 스트림이 1개면 예전과 같다.
 */
export function pickStream(arg: string | undefined, dir = DATA_DIR): string {
  if (arg) return arg;
  const hashes = readdirSync(dir).filter((f) => f.endsWith(".meta.json")).map((f) => f.slice(0, -".meta.json".length));
  const activePath = join(dir, ACTIVE_FILE);
  if (existsSync(activePath)) {
    const active = readFileSync(activePath, "utf8").trim();
    if (!/^[0-9a-f]{64}$/.test(active)) throw new Error(`${activePath}: 스트림 해시(64자 16진) 한 줄이어야 한다 — 지금 ${JSON.stringify(active.slice(0, 80))}`);
    if (!hashes.includes(active) || !existsSync(join(dir, `${active}.jsonl`))) {
      throw new Error(`${activePath}가 가리키는 ${active} 스트림이 없다(${active}.jsonl · .meta.json) — ACTIVE를 고치거나 --stream <sha256>로 고른다`);
    }
    return active;
  }
  if (hashes.length === 1) return hashes[0]!;
  throw new Error(`${dir}에 스트림이 ${hashes.length}개이고 ${ACTIVE_FILE} 파일이 없다 — ${ACTIVE_FILE}에 기본 스트림 해시를 한 줄로 적거나 --stream <sha256>로 고른다`);
}

/**
 * ① projection-java로 뷰를 다시 만들고 meta의 뷰 해시와 대조.
 * 빌드하지 않는다 — 산출물(`installDist`)은 시험·CLI 전에 한 번 만든다(`pnpm run build:replay`, CI는 별도 스텝).
 * 병렬 시험 파일이 각자 installDist를 돌려 서로의 bin을 다시 쓰던 경쟁(2026-11-02~05 CI 실패 — 빈 출력을 JSON으로 파싱) 때문.
 * 뷰 폴더: viewsDir를 주지 않으면 부를 때마다 gen/out 아래 새 임시 폴더를 만들고 읽은 뒤 지운다 — 예전처럼 해시별 고정 폴더
 * (gen/out/views-<hash 12자>)를 쓰면 같은 스트림을 리플레이하는 병렬 시험 파일이 서로 쓰는 중인 파일을 읽는다(2026-12-04 — 잘린 JSON 줄).
 */
export function viewsOf(hash: string, meta: StreamMeta, dir = DATA_DIR, viewsDir?: string): Record<string, Row[]> {
  if (!existsSync(REPLAY_BIN)) throw new Error(`projection-java 빌드 산출물 없음(${REPLAY_BIN}) — 먼저 pnpm run build:replay(저장소 루트)`);
  if (viewsDir) mkdirSync(viewsDir, { recursive: true });
  else mkdirSync(OUT_DIR, { recursive: true });
  const target = viewsDir ?? mkdtempSync(join(OUT_DIR, `views-${hash.slice(0, 12)}-`));
  try {
    const r = spawnSync(REPLAY_BIN, ["replay", join(dir, `${hash}.jsonl`), "--views", target], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`replay exit ${r.status}${r.error ? ` (${r.error.message})` : ""}: ${(r.stderr ?? "").slice(0, 1000)}`);
    const last = (r.stdout ?? "").trim().split("\n").at(-1) ?? "";
    if (!last) throw new Error(`replay 출력 없음(exit 0) — 요약 JSON이 없다. stderr: ${(r.stderr ?? "").slice(0, 1000)}`);
    const summary = JSON.parse(last) as { viewsSha256: string };
    if (summary.viewsSha256 !== meta.replay.viewsSha256) throw new Error(`뷰 해시 ${summary.viewsSha256} ≠ meta ${meta.replay.viewsSha256}`);
    const out: Record<string, Row[]> = {};
    for (const t of READ_MODEL) {
      out[t] = readFileSync(join(target, `${t}.jsonl`), "utf8")
        .split("\n")
        .filter((l) => l.trim() !== "")
        .map((l) => JSON.parse(l) as Row);
    }
    return out;
  } finally {
    if (!viewsDir) rmSync(target, { recursive: true, force: true });
  }
}

export function readMeta(hash: string, dir = DATA_DIR): StreamMeta {
  return JSON.parse(readFileSync(join(dir, `${hash}.meta.json`), "utf8")) as StreamMeta;
}

