// README 링크 점검(PHASES Phase 8 항목 1 · 완료 기준 "README의 모든 증거 링크 유효").
//   node gen/scripts/readme-links.ts             상대 링크가 저장소에 있는지(시험 gen/test/readme-links.test.ts와 같은 함수)
//   node gen/scripts/readme-links.ts --external  README의 외부 URL과 공개 URL 네 경로를 GET 1회씩(수동 점검 — 시험에서는 부르지 않는다)
// 통합 전이라 아직 없는 증거 파일은 gen/test/readme-links.pending.txt에 이유와 함께 둔다.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const REPO_ROOT = join(import.meta.dirname, "../..");
export const README_PATH = join(REPO_ROOT, "README.md");
export const PENDING_PATH = join(REPO_ROOT, "gen/test/readme-links.pending.txt");

export const PUBLIC_BASE = "https://ga-commission-copilot.ga-copilot-demo.workers.dev";
/** 수동 점검에서 부르는 공개 경로. /api/v1/ask는 예산을 쓰므로 넣지 않는다. */
export const PUBLIC_PATHS = ["/", "/evals", "/budget", "/api/v1/health"] as const;

export interface Link {
  line: number;
  target: string;
}

/** 마크다운 인라인 링크 `[글](대상)`의 대상. 펜스 코드 블록과 인라인 코드 안은 링크가 아니다. */
export function extractLinks(markdown: string): Link[] {
  const out: Link[] = [];
  let fenced = false;
  markdown.split("\n").forEach((raw, i) => {
    if (/^\s*```/.test(raw)) {
      fenced = !fenced;
      return;
    }
    if (fenced) return;
    const text = raw.replace(/`[^`]*`/g, (m) => " ".repeat(m.length)); // [`경로`](경로)의 글 부분만 지워진다
    for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) out.push({ line: i + 1, target: m[1]! });
  });
  return out;
}

/** 본문에 맨 URL로 적은 외부 주소(링크 문법 밖 포함). */
export function extractUrls(markdown: string): string[] {
  return [...new Set([...markdown.matchAll(/https?:\/\/[^\s)<>`"'|]+/g)].map((m) => m[0].replace(/[.,;:]+$/, "")))];
}

export const isExternal = (target: string) => /^[a-z][a-z0-9+.-]*:/i.test(target);

/** 상대 링크 → 저장소 기준 경로(앵커는 떼고 파일까지만). 앵커만 있는 링크는 null. */
export function toRepoPath(target: string): string | null {
  const path = decodeURIComponent(target.split("#")[0]!.split("?")[0]!);
  if (path === "") return null;
  return path.replace(/^\.\//, "").replace(/\/$/, "");
}

/** pending 목록: 한 줄에 경로 하나, `#`부터 줄 끝은 주석. */
export function parsePending(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/#.*$/, "").trim())
    .filter((l) => l !== "");
}

export interface CheckResult {
  checked: { line: number; target: string; path: string; ok: boolean; pending: boolean }[];
  missing: { line: number; target: string; path: string }[];
  pendingPresent: string[];
  pendingUnused: string[];
}

export function checkReadme(markdown: string, root = REPO_ROOT, pending: readonly string[] = []): CheckResult {
  const pend = new Set(pending);
  const checked: CheckResult["checked"] = [];
  for (const { line, target } of extractLinks(markdown)) {
    if (isExternal(target)) continue;
    const path = toRepoPath(target);
    if (path === null) continue;
    const ok = existsSync(join(root, path));
    checked.push({ line, target, path, ok, pending: !ok && pend.has(path) });
  }
  const used = new Set(checked.map((c) => c.path));
  return {
    checked,
    missing: checked.filter((c) => !c.ok && !c.pending).map(({ line, target, path }) => ({ line, target, path })),
    pendingPresent: [...pend].filter((p) => existsSync(join(root, p))),
    pendingUnused: [...pend].filter((p) => !used.has(p)),
  };
}

export function externalTargets(markdown: string): string[] {
  // 끝 슬래시 없는 공개 주소는 "/"와 같은 경로라 한 번만 부른다
  const urls = new Set(extractUrls(markdown).map((u) => (u === PUBLIC_BASE ? `${PUBLIC_BASE}/` : u)));
  for (const p of PUBLIC_PATHS) urls.add(PUBLIC_BASE + p);
  return [...urls].filter((u) => !u.includes("/api/v1/ask"));
}

async function checkExternal(markdown: string): Promise<number> {
  let bad = 0;
  console.log(`external check ${new Date().toISOString()} — GET 1회씩, /api/v1/ask 제외`);
  for (const url of externalTargets(markdown)) {
    try {
      const res = await fetch(url, { redirect: "follow", headers: { "user-agent": "readme-link-check" }, signal: AbortSignal.timeout(20_000) });
      const body = await res.text();
      const type = res.headers.get("content-type") ?? "";
      const note = url.endsWith("/api/v1/health") ? ` body=${body.slice(0, 300)}` : "";
      console.log(`${res.ok ? "ok  " : "FAIL"} ${res.status} ${url} type=${type.split(";")[0]} bytes=${Buffer.byteLength(body)}${note}`);
      if (!res.ok) bad++;
    } catch (e) {
      console.log(`FAIL ---  ${url} ${(e as Error).message}`);
      bad++;
    }
  }
  console.log(`external: ${bad === 0 ? "all ok" : `${bad} failed`}`);
  return bad;
}

async function main(): Promise<void> {
  const markdown = readFileSync(README_PATH, "utf8");
  if (process.argv.includes("--external")) {
    process.exitCode = (await checkExternal(markdown)) === 0 ? 0 : 1;
    return;
  }
  const r = checkReadme(markdown, REPO_ROOT, parsePending(readFileSync(PENDING_PATH, "utf8")));
  for (const c of r.checked) console.log(`${c.ok ? "ok     " : c.pending ? "pending" : "MISSING"} README.md:${c.line} ${c.path}`);
  console.log(`relative links: ${r.checked.length} checked, ${r.checked.filter((c) => c.ok).length} ok, ${r.checked.filter((c) => c.pending).length} pending, ${r.missing.length} missing`);
  if (r.pendingPresent.length) console.log(`pending 목록에 있지만 이제 있는 파일(목록에서 지울 것): ${r.pendingPresent.join(", ")}`);
  if (r.pendingUnused.length) console.log(`README가 쓰지 않는 pending 항목: ${r.pendingUnused.join(", ")}`);
  process.exitCode = r.missing.length || r.pendingUnused.length ? 1 : 0;
}

if (import.meta.main) await main();
