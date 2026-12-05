import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PENDING_PATH,
  PUBLIC_PATHS,
  README_PATH,
  REPO_ROOT,
  checkReadme,
  externalTargets,
  extractLinks,
  parsePending,
  toRepoPath,
} from "../scripts/readme-links.ts";

// PHASES Phase 8 항목 1 · 완료 기준 "README의 모든 증거 링크 유효": README 상대 링크(파일·폴더, #앵커는 파일까지만)가 저장소에 있는지.
// 외부 URL은 부르지 않는다 — 수동 점검은 `node gen/scripts/readme-links.ts --external`.
const readme = readFileSync(README_PATH, "utf8");
const pending = parsePending(readFileSync(PENDING_PATH, "utf8"));

describe("README 증거 링크", () => {
  const result = checkReadme(readme, REPO_ROOT, pending);

  it("상대 링크가 하나 이상 있고, pending을 뺀 모든 대상이 저장소에 있다", () => {
    expect(result.checked.length).toBeGreaterThan(30);
    expect(result.missing).toEqual([]);
  });

  it("pending 목록의 모든 항목을 README가 실제로 쓴다(남은 줄 없음)", () => {
    expect(result.pendingUnused).toEqual([]);
  });

  it("pending 항목이 생겼으면 알린다(통합 뒤 목록에서 지울 것 — 실패시키지 않음)", () => {
    if (result.pendingPresent.length) console.warn(`readme-links.pending.txt에서 지울 것: ${result.pendingPresent.join(", ")}`);
    expect(Array.isArray(result.pendingPresent)).toBe(true);
  });

  it("부록 C 6항목 절이 모두 있고 절마다 증거 링크가 있다", () => {
    const parts = readme.split(/^### /m);
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const part = parts.find((p) => p.startsWith(`${n}. `));
      expect(part, `부록 C ${n}`).toBeDefined();
      expect(extractLinks(part!).length, `부록 C ${n} 링크`).toBeGreaterThan(0);
    }
  });

  it("공개 문서라 내부 경로·세션 URL이 없다", () => {
    expect(readme).not.toMatch(/\/Users\/|\/private\/tmp\/|claude\.ai\/code\/session/);
  });
});

describe("링크 추출 규칙", () => {
  it("펜스·인라인 코드 안은 링크가 아니고, 앵커·./·끝 슬래시를 떼며, 한글 경로를 디코드한다", () => {
    const md = ["[a](docs/x.md#절)", "```", "[b](nope.md)", "```", "`[c](nope2.md)`", "[d](./gen/verify/)", "[e](https://example.com)", "[f](#앵커)", "[g](docs/%ED%95%9C.md)"].join("\n");
    const targets = extractLinks(md).map((l) => l.target);
    expect(targets).toEqual(["docs/x.md#절", "./gen/verify/", "https://example.com", "#앵커", "docs/%ED%95%9C.md"]);
    expect(targets.map(toRepoPath)).toEqual(["docs/x.md", "gen/verify", "https://example.com", null, "docs/한.md"]);
  });

  it("없는 파일은 missing, pending에 있으면 빠진다, 쓰지 않는 pending은 따로 센다", () => {
    const root = mkdtempSync(join(tmpdir(), "readme-links-"));
    mkdirSync(join(root, "docs"));
    writeFileSync(join(root, "docs/a.md"), "");
    const r = checkReadme("[a](docs/a.md) [b](docs/b.md) [c](docs/c.md) [x](https://x.example)", root, ["docs/c.md", "docs/z.md"]);
    expect(r.missing.map((m) => m.path)).toEqual(["docs/b.md"]);
    expect(r.checked.filter((c) => c.pending).map((c) => c.path)).toEqual(["docs/c.md"]);
    expect(r.pendingUnused).toEqual(["docs/z.md"]);
  });

  it("외부 점검 대상은 공개 경로 네 개를 포함하고 /api/v1/ask는 넣지 않는다", () => {
    const urls = externalTargets(`${readme}\nhttps://ga-commission-copilot.ga-copilot-demo.workers.dev/api/v1/ask`);
    for (const p of PUBLIC_PATHS) expect(urls).toContain(`https://ga-commission-copilot.ga-copilot-demo.workers.dev${p}`);
    expect(urls.some((u) => u.includes("/api/v1/ask"))).toBe(false);
    expect(urls).not.toContain("https://ga-commission-copilot.ga-copilot-demo.workers.dev"); // "/"와 같은 경로 — 중복 GET 없음
    expect(new Set(urls).size).toBe(urls.length);
  });
});
