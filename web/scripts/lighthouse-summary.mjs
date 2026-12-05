// Lighthouse JSON 보고서 → 마크다운 표(PHASES Phase 8 항목 4 "Lighthouse 모바일 ≥ 80 캡처"의 수치 기록용). 의존성 없음.
// lighthouse는 저장소 의존성으로 넣지 않는다 — 측정은 `pnpm dlx lighthouse@<버전> <URL> --output json --output-path <파일>`(docs/evidence/phase-8.md).
//   node web/scripts/lighthouse-summary.mjs <report.json> [<report.json> …]   표를 표준 출력으로
// 표 한 줄 = 보고서 하나: 대상 URL · 측정 시각 · lighthouse 버전 · formFactor · 스로틀 방식 · 범주 점수 4개(0~100) · FCP · LCP · TBT · CLS · Speed Index.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const CATEGORIES = [
  ["performance", "성능"],
  ["accessibility", "접근성"],
  ["best-practices", "권장 사항"],
  ["seo", "SEO"],
];

export const METRICS = [
  ["first-contentful-paint", "FCP", "s"],
  ["largest-contentful-paint", "LCP", "s"],
  ["total-blocking-time", "TBT", "ms"],
  ["cumulative-layout-shift", "CLS", ""],
  ["speed-index", "Speed Index", "s"],
];

/** 점수 0~1 → 0~100 정수(없으면 null). */
const score100 = (s) => (typeof s === "number" ? Math.round(s * 100) : null);

/** 지표 값(numericValue): 초 단위는 소수 1자리, ms는 정수, CLS는 소수 3자리. */
export function metricText(numericValue, unit) {
  if (typeof numericValue !== "number" || !Number.isFinite(numericValue)) return "—";
  if (unit === "s") return `${(numericValue / 1000).toFixed(1)} s`;
  if (unit === "ms") return `${Math.round(numericValue)} ms`;
  return numericValue.toFixed(3);
}

/** Lighthouse 결과(lhr) 하나 → 요약. lhr 모양이 아니면 던진다. */
export function summarize(lhr) {
  if (!lhr || typeof lhr !== "object" || typeof lhr.lighthouseVersion !== "string" || !lhr.categories || !lhr.audits) throw new Error("Lighthouse JSON 보고서(lhr)가 아니다 — lighthouseVersion · categories · audits가 필요하다");
  const cs = lhr.configSettings ?? {};
  return {
    url: lhr.finalDisplayedUrl ?? lhr.finalUrl ?? lhr.requestedUrl ?? "—",
    fetchTime: lhr.fetchTime ?? "—",
    version: lhr.lighthouseVersion,
    formFactor: cs.formFactor ?? "—",
    throttling: cs.throttlingMethod ?? "—",
    scores: Object.fromEntries(CATEGORIES.map(([k]) => [k, score100(lhr.categories[k]?.score)])),
    metrics: Object.fromEntries(METRICS.map(([k, , unit]) => [k, metricText(lhr.audits[k]?.numericValue, unit)])),
  };
}

/** 요약 여러 개 → 마크다운 표(머리 + 한 줄씩). */
export function render(rows) {
  const head = ["대상 URL", "측정 시각", "버전", "formFactor", "스로틀", ...CATEGORIES.map(([, l]) => l), ...METRICS.map(([, l]) => l)];
  const line = (cells) => `| ${cells.join(" | ")} |`;
  const out = [line(head), line(head.map(() => "---"))];
  for (const r of rows) {
    out.push(line([r.url, r.fetchTime, r.version, r.formFactor, r.throttling, ...CATEGORIES.map(([k]) => (r.scores[k] === null ? "—" : String(r.scores[k]))), ...METRICS.map(([k]) => r.metrics[k])]));
  }
  return `${out.join("\n")}\n`;
}

function main(files) {
  if (files.length === 0) {
    console.error("사용: node web/scripts/lighthouse-summary.mjs <report.json> [<report.json> …]");
    process.exit(2);
  }
  process.stdout.write(render(files.map((f) => summarize(JSON.parse(readFileSync(f, "utf8"))))));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
