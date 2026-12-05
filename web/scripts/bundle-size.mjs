// 번들 상한(PHASES Phase 8 항목 4 "web dist gzip ≤ 250KB", 설계서 §8 끝 "상위 설계서 §8 공통 규약(… 번들 상한)"). 의존성 없음(node:zlib).
//   pnpm --filter @copilot/web run build && pnpm --filter @copilot/web run bundle:size [-- --json <파일>]   (--dist · --limit은 시험용)
// 무엇을 세나: web/dist 안의 .html·.js·.mjs·.css 파일 전부(브라우저가 받는 코드·스타일)를 파일마다 gzip -9로 압축한 크기의 합(total).
//   상위 설계서 §8·§10(v1.7)의 정의는 "초기 로드(HTML + 진입 JS + 정적 import + CSS) gzip"이다. total은 지연 청크까지 넣어 그보다 크거나 같으므로
//   total ≤ 상한이면 두 정의를 다 만족한다(PHASES 원문 "dist gzip"에 맞춰 dist 전체로 잰다). 초기 로드(index.html이 직접 부르는 파일 + HTML)는 참고로 같이 찍는다.
//   그 밖의 파일(이미지·폰트·맵 등)은 세지 않고 이름만 보인다 — 지금 dist에는 없다.
// 상한 250KB = 250,000바이트(KB를 1,000으로 — KiB(256,000)보다 엄격한 쪽). 넘으면 exit 1.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { constants, gzipSync } from "node:zlib";

export const LIMIT_BYTES = 250_000;
export const COUNTED = [".html", ".js", ".mjs", ".css"];
export const DIST = join(fileURLToPath(new URL(".", import.meta.url)), "../dist");

const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

export const gzipSize = (buf) => gzipSync(buf, { level: constants.Z_BEST_COMPRESSION }).length;

/** index.html이 직접 부르는 자산 경로(script src · link href) — 초기 로드 참고값. */
export function initialAssets(html) {
  return [...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)="([^"]+)"/g)].map((m) => m[1].replace(/^\//, "")).filter((p) => COUNTED.includes(extname(p)));
}

/** dist를 재서 { files, total, initial, ignored, limit, ok }. dist가 없거나 index.html이 없으면 던진다. */
export function measure(dist = DIST, limit = LIMIT_BYTES) {
  const all = walk(dist).map((p) => relative(dist, p).split("\\").join("/")).sort();
  if (!all.includes("index.html")) throw new Error(`${dist}/index.html 없음 — 먼저 web 빌드`);
  const files = all.filter((p) => COUNTED.includes(extname(p))).map((p) => {
    const buf = readFileSync(join(dist, p));
    return { path: p, raw: buf.length, gzip: gzipSize(buf) };
  });
  const ignored = all.filter((p) => !COUNTED.includes(extname(p)));
  const total = files.reduce((s, f) => s + f.gzip, 0);
  const first = new Set(["index.html", ...initialAssets(readFileSync(join(dist, "index.html"), "utf8"))]);
  const initial = files.filter((f) => first.has(f.path)).reduce((s, f) => s + f.gzip, 0);
  return { files, total, initial, ignored, limit, ok: total <= limit };
}

export function report(m) {
  const kb = (n) => `${(n / 1000).toFixed(1)}KB`;
  return [
    ...m.files.map((f) => `  ${f.path}  raw ${f.raw} B  gzip ${f.gzip} B`),
    ...(m.ignored.length ? [`  (세지 않음: ${m.ignored.join(", ")})`] : []),
    `bundle-size: dist .html·.js·.mjs·.css gzip -9 합 ${m.total} B(${kb(m.total)}) / 상한 ${m.limit} B(${kb(m.limit)}) — ${m.ok ? "통과" : "초과"}`,
    `bundle-size: 참고 초기 로드(index.html + 직접 부르는 자산) ${m.initial} B(${kb(m.initial)})`,
  ].join("\n");
}

function main(args) {
  const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const m = measure(arg("--dist") ?? DIST, arg("--limit") === undefined ? LIMIT_BYTES : Number(arg("--limit")));
  console.log(report(m));
  const json = arg("--json");
  if (json) writeFileSync(json, `${JSON.stringify(m, null, 2)}\n`);
  if (!m.ok) process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
