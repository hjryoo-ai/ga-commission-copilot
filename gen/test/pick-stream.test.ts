import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACTIVE_FILE, DATA_DIR, pickStream } from "../load/views.ts";

// 스트림이 여러 개일 때의 기본 스트림(설계서 v0.1.53 §5.4): --stream → ACTIVE(실재해야) → 유일한 스트림 → 오류.
const H = (c: string) => c.repeat(64);

function streamDir(hashes: readonly string[], active?: string): string {
  const dir = mkdtempSync(join(tmpdir(), "pick-stream-"));
  for (const h of hashes) {
    writeFileSync(join(dir, `${h}.jsonl`), "");
    writeFileSync(join(dir, `${h}.meta.json`), "{}");
  }
  if (active !== undefined) writeFileSync(join(dir, ACTIVE_FILE), active);
  return dir;
}

describe("pickStream", () => {
  it("--stream이 있으면 그것(ACTIVE·개수와 무관)", () => {
    expect(pickStream(H("c"), streamDir([H("a"), H("b")], `${H("a")}\n`))).toBe(H("c"));
  });

  it("스트림 1개 · ACTIVE 없음 → 그 스트림(예전 동작)", () => {
    expect(pickStream(undefined, streamDir([H("a")]))).toBe(H("a"));
  });

  it("스트림 1개 · ACTIVE가 그것을 가리킴 → 그 스트림", () => {
    expect(pickStream(undefined, streamDir([H("a")], `${H("a")}\n`))).toBe(H("a"));
  });

  it("여러 개 · ACTIVE → ACTIVE가 가리키는 스트림(앞뒤 공백·줄바꿈 무시)", () => {
    expect(pickStream(undefined, streamDir([H("a"), H("b")], `  ${H("b")}\n`))).toBe(H("b"));
    expect(pickStream(undefined, streamDir([H("a"), H("b")], H("a")))).toBe(H("a"));
  });

  it("여러 개 · ACTIVE 없음 → 오류(ACTIVE 안내)", () => {
    expect(() => pickStream(undefined, streamDir([H("a"), H("b")]))).toThrow(/스트림이 2개이고 ACTIVE 파일이 없다 — ACTIVE에 기본 스트림 해시를/);
  });

  it("스트림 0개 · ACTIVE 없음 → 오류", () => {
    expect(() => pickStream(undefined, streamDir([]))).toThrow(/스트림이 0개/);
  });

  it("ACTIVE가 없는 해시를 가리키면 오류(스트림이 여러 개여도 1개여도)", () => {
    expect(() => pickStream(undefined, streamDir([H("a"), H("b")], H("c")))).toThrow(new RegExp(`가리키는 ${H("c")} 스트림이 없다`));
    expect(() => pickStream(undefined, streamDir([H("a")], H("c")))).toThrow(/스트림이 없다/);
  });

  it("ACTIVE가 meta만 있고 .jsonl이 없는 해시를 가리키면 오류", () => {
    const dir = streamDir([H("a"), H("b")], H("b"));
    writeFileSync(join(dir, `${H("d")}.meta.json`), "{}");
    writeFileSync(join(dir, ACTIVE_FILE), H("d"));
    expect(() => pickStream(undefined, dir)).toThrow(/스트림이 없다/);
  });

  it("ACTIVE 형식이 해시가 아니면 오류", () => {
    expect(() => pickStream(undefined, streamDir([H("a"), H("b")], "fca1971c…"))).toThrow(/64자 16진/);
  });

  it("커밋된 data/stream/ACTIVE는 커밋된 활성 스트림을 가리킨다", () => {
    const active = readFileSync(join(DATA_DIR, ACTIVE_FILE), "utf8");
    expect(active).toMatch(/^[0-9a-f]{64}\n$/);
    expect(pickStream(undefined)).toBe(active.trim());
  });
});
