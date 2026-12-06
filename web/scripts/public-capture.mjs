// 공개 URL 7화면 캡처(PHASES Phase 8 완료 기준 1 "새 브라우저에서 URL만으로 7개 화면 전부 데이터 표시"). 배포 뒤 감독 세션이 돌린다 — 저장소 시험은 로컬 서버로만.
//   node web/scripts/public-capture.mjs --base <URL> --out <폴더> [--ask] [--pace-ms 2500]
// 새 브라우저 컨텍스트(쿠키 · 저장소 없음, Playwright가 설치한 Chromium, 모바일 Pixel 7)로 URL만 주고 화면을 차례로 연다.
// 기본(LLM 호출 0): 화면 1(카드 3장) → 데모 설계사 1 · 2 · 3마다 화면 2(최근 달 명세 · 라인 상세 1건) · 화면 3(한도 · 원장 상세 1건) · 화면 4(입력창 · 칩 6개 — 누르지 않는다)
//   → 화면 5 /evals · 화면 6 /budget. 화면마다 "데이터가 보인다"(비어 있지 않고 오류 문구가 아님 + 같은 세션의 API 응답과 화면 값 대조)를 보고
//   <out>/phase-8-public-*.png, 끝에 결과 표 <out>/public-capture.json · public-capture.md.
// --ask(명시했을 때만 — 실제 LLM 질문 최대 1건): 데모 1의 칩 중 안정 통과 문항(참조 런 전부에서 통과 — web/scripts/examples.reference.json, 설계서 §8-4 v0.1.59) 하나를 눌러 답 카드 → "이 답변 재현 보기" → 화면 7.
//   사람 확인(Turnstile)이 필요하면 질문을 보내지 않고 "사람 확인에 막힘 — 사람 작업"으로 적는다(실패로 치지 않는다). 재시도는 없다.
// 화면 사이에는 사람 속도로 쉰다(--pace-ms, 기본 2.5초). /api/v1/me/ask POST 수를 세어 표에 적는다.
// 끝 코드: 확인 실패가 하나라도 있으면 1, 아니면 0(사람 확인에 막힌 것은 0).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stablePassed } from "./examples.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
export const CHIPS_FILE = join(HERE, "../src/examples.json");
export const REFERENCE_FILE = join(HERE, "examples.reference.json");
export const ERROR_TEXT = "잠시 후 다시 시도하세요";
const WON = new Intl.NumberFormat("ko-KR");
export const won = (n) => `${WON.format(n)}원`;

/** 인자 → { base, out, ask, paceMs }. 잘못되면 던진다. */
export function parseArgs(argv) {
  const get = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  const base = get("--base");
  const out = get("--out");
  if (!base || !/^https?:\/\/[^/]+/.test(base)) throw new Error("--base <http(s)://호스트[:포트]>가 필요하다");
  if (!out) throw new Error("--out <폴더>가 필요하다");
  const paceMs = Number(get("--pace-ms") ?? 2500);
  if (!Number.isFinite(paceMs) || paceMs < 0) throw new Error("--pace-ms는 0 이상의 숫자");
  return { base: base.replace(/\/+$/, ""), out: resolve(out), ask: argv.includes("--ask"), paceMs };
}

/** --ask에서 누를 칩: 데모 1 칩 중 안정 통과 문항(참조 런 전부에서 통과)이면서 데모 1 본인 문항(A-…)인 첫 칩 → 없으면 안정 통과 문항인 첫 칩. */
export function pickAskChip(chips, reference, demoNo = 1) {
  const items = chips.agents[String(demoNo)]?.items ?? [];
  const passed = stablePassed(reference);
  return items.find((x) => passed.has(x.id) && x.id.startsWith("A-")) ?? items.find((x) => passed.has(x.id)) ?? null;
}

/** 결과 → 마크다운 표. */
export function renderMarkdown(meta, rows) {
  const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const head = [
    `# 공개 URL 화면 캡처 — ${esc(meta.base)}`,
    "",
    `- 시각: ${meta.startedAt} → ${meta.endedAt}(UTC) · 브라우저: 새 컨텍스트, ${esc(meta.browser)} · 기기: ${esc(meta.device)}`,
    `- 모드: ${meta.ask ? "--ask(LLM 질문 최대 1건)" : "기본(LLM 호출 0)"} · /api/v1/me/ask POST ${meta.askPosts}건 · /api 요청 ${meta.apiRequests}건 · 화면 간 대기 ${meta.paceMs}ms`,
    `- 결과: 통과 ${rows.filter((r) => r.result === "통과").length} · 실패 ${rows.filter((r) => r.result === "실패").length} · 사람 작업 ${rows.filter((r) => r.result === "사람 작업").length}`,
    "",
    "| 화면 | 설계사 | 확인한 것 | 결과 | 파일 |",
    "|---|---|---|---|---|",
  ];
  return `${[...head, ...rows.map((r) => `| ${esc(r.screen)} | ${esc(r.agent)} | ${esc(r.checked)} | ${esc(r.result)} | ${esc(r.file)} |`)].join("\n")}\n`;
}

async function run({ base, out, ask, paceMs }) {
  // 시험(vitest)이 이 파일의 순수 함수만 불러도 Playwright를 싣지 않게 — 실행할 때만
  const { chromium, devices } = await import("@playwright/test");
  mkdirSync(out, { recursive: true });
  const chips = JSON.parse(readFileSync(CHIPS_FILE, "utf8"));
  const reference = JSON.parse(readFileSync(REFERENCE_FILE, "utf8"));
  const startedAt = new Date().toISOString();
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices["Pixel 7"], baseURL: base, locale: "ko-KR" });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  let apiRequests = 0;
  let askPosts = 0;
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) apiRequests++;
    if (u.pathname === "/api/v1/me/ask" && r.method() === "POST") askPosts++;
  });
  const rows = [];
  const pace = () => page.waitForTimeout(paceMs);
  const shot = async (name) => {
    const file = `phase-8-public-${name}.png`;
    await page.screenshot({ path: join(out, file), fullPage: true });
    return file;
  };
  const api = async (path) => {
    const res = await page.request.get(path);
    if (!res.ok()) throw new Error(`${path} → HTTP ${res.status()}`);
    return res.json();
  };
  const noError = async () => {
    if ((await page.getByText(ERROR_TEXT).count()) > 0) throw new Error(`화면에 "${ERROR_TEXT}"`);
  };
  /** 한 화면 확인: fn은 { checked, name }을 돌려준다(name이 있으면 캡처). 실패해도 캡처를 남기고 다음 화면으로. */
  const step = async (screen, agent, name, fn) => {
    try {
      const checked = await fn();
      await noError();
      rows.push({ screen, agent, checked, result: "통과", file: await shot(name) });
    } catch (e) {
      let file = "";
      try {
        file = await shot(`${name}-FAILED`);
      } catch {
        /* 캡처도 못 하면 빈 칸 */
      }
      rows.push({ screen, agent, checked: `실패: ${String(e?.message ?? e).split("\n")[0].slice(0, 240)}`, result: "실패", file });
    }
    await pace();
  };
  const cards = page.locator("[data-testid^=demo-agent-]:not([data-testid=demo-agent-placeholder])");
  const selectAgent = async (n) => {
    await page.goto("/");
    await cards.nth(0).waitFor();
    await page.getByTestId(`demo-agent-${n}`).click();
    await page.waitForURL(/\/me\/earnings\/\d{6}$/);
  };

  // 화면 1
  await step("1 설계사 선택", "—", "screen1-select", async () => {
    await page.goto("/");
    const want = await api("/api/v1/demo/agents");
    await cards.nth(2).waitFor();
    const n = await cards.count();
    if (n !== 3) throw new Error(`카드 ${n}장`);
    for (const c of want.items) {
      const t = await page.getByTestId(`demo-agent-${c.demoNo}`).innerText();
      if (!t.includes(c.agentName ?? "") || !t.includes(`계약 ${c.contractCount}건`)) throw new Error(`데모 ${c.demoNo} 카드가 API와 다르다`);
    }
    return `카드 3장 · 이름 · 계약 수 = /api/v1/demo/agents(${want.items.map((c) => `${c.demoNo}:${c.contractCount}건`).join(" ")})`;
  });

  for (const n of [1, 2, 3]) {
    const who = `데모 ${n}`;
    await step("2 월별 명세", who, `demo${n}-screen2-statement`, async () => {
      await selectAgent(n);
      const ym = new URL(page.url()).pathname.split("/").at(-1);
      const m = await api(`/api/v1/me/earnings/${ym}`);
      const card = page.getByTestId("month-card");
      await card.waitFor();
      const shown = (await card.locator("dd").first().locator(".num").innerText()).trim();
      if (shown !== won(m.gross)) throw new Error(`세전 화면 ${shown} ≠ API ${won(m.gross)}`);
      await page.getByTestId("line-link").first().waitFor(); // 라인 목록은 월 요약과 따로 불러온다
      const lines = await page.getByTestId("line-link").count();
      if (lines === 0) throw new Error("라인 0건");
      return `${ym} 세전 ${shown} = API · 라인 링크 ${lines}개`;
    });
    await step("2 라인 상세", who, `demo${n}-screen2-line`, async () => {
      await page.getByTestId("line-link").first().click();
      await page.waitForURL(/\/me\/earnings\/lines\//);
      const d = page.getByTestId("line-detail");
      await d.waitFor();
      await page.getByTestId("explanation").waitFor();
      const t = (await d.innerText()).trim();
      if (!/\d[\d,]*원/.test(t)) throw new Error("금액 꼴 없음");
      return `라인 상세 금액 표시 · 설명 블록(${(await page.getByTestId("explanation").innerText()).includes("검증 통과") ? "검증 통과" : "설명 없음 배지"})`;
    });
    await step("3 한도 현황", who, `demo${n}-screen3-limits`, async () => {
      await page.goto("/me/limits");
      const l = await api("/api/v1/me/limits");
      const c = page.getByTestId("ledger-card");
      if (l.items.length > 0) await c.first().waitFor();
      const k = await c.count();
      if (k !== l.items.length) throw new Error(`원장 카드 ${k} ≠ API ${l.items.length}`);
      if (k === 0) throw new Error("원장 0건");
      return `원장 카드 ${k}장 = /api/v1/me/limits`;
    });
    await step("3 원장 상세", who, `demo${n}-screen3-limit-detail`, async () => {
      await page.getByTestId("ledger-card").first().click();
      await page.waitForURL(/\/me\/limits\/[^/]+$/);
      const id = decodeURIComponent(new URL(page.url()).pathname.split("/").at(-1));
      const d = await api(`/api/v1/me/limits/${encodeURIComponent(id)}`);
      const limitAmount = d.ledger?.limitAmount ?? d.limitAmount;
      await page.getByTestId("limit-detail").waitFor();
      const t = await page.getByTestId("limit-detail").innerText();
      if (typeof limitAmount === "number" && !t.includes(`한도 ${won(limitAmount)}`)) throw new Error(`"한도 ${won(limitAmount)}" 없음`);
      return `원장 상세 "한도 ${typeof limitAmount === "number" ? won(limitAmount) : "?"}" = API`;
    });
    await step("4 자유 질문(누르지 않음)", who, `demo${n}-screen4-ask`, async () => {
      await page.goto("/me/ask");
      const chipButtons = page.getByRole("list", { name: "예시 질문" }).getByRole("button");
      await chipButtons.first().waitFor();
      const texts = await chipButtons.allInnerTexts();
      const want = chips.agents[String(n)].items.map((x) => x.question);
      if (texts.length !== 6 || texts.some((t, i) => t.trim() !== want[i])) throw new Error(`칩 ${texts.length}개 — 배포 칩과 저장소 칩(web/src/examples.json)이 다르다`);
      await page.locator("#question").waitFor();
      const left = (await page.getByTestId("chip-budget").innerText()).trim();
      return `입력창 · 칩 6개 = web/src/examples.json · ${left}`;
    });
  }

  await step("5 평가 리포트", "공개", "screen5-evals", async () => {
    await page.goto("/evals");
    const e = await api("/api/v1/evals");
    const r = e.runs[0];
    if (!r) throw new Error("런 0개");
    const row = page.getByTestId("evals-runs").locator("tbody tr").filter({ hasText: r.runId });
    await row.first().waitFor();
    const t = await row.first().innerText();
    if (!t.includes(`${r.passed}/${r.total}`)) throw new Error(`최근 런 ${r.runId} 통과 수 ${r.passed}/${r.total}가 화면에 없다`);
    return `최근 런 ${r.runId} ${r.passed}/${r.total} = /api/v1/evals · 런 ${e.runs.length}개`;
  });

  await step("6 예산·관측", "공개", "screen6-budget", async () => {
    await page.goto("/budget");
    const b = await api("/api/v1/budget");
    const img = page.getByTestId("budget-today").getByRole("img", { name: new RegExp(`^전체 질문 \\d+/${b.today.global.cap}$`) });
    await img.waitFor();
    return `오늘 전체 질문 "${await img.getAttribute("aria-label")}"(상한 ${b.today.global.cap} = /api/v1/budget) · 날별 표`;
  });

  if (ask) {
    const chip = pickAskChip(chips, reference, 1);
    let blocked = false;
    await step("4 자유 질문(--ask, 1건)", "데모 1", "demo1-screen4-answer", async () => {
      if (!chip) throw new Error("데모 1 칩 중 안정 통과 문항 없음");
      await selectAgent(1);
      await page.goto("/me/ask");
      const me = await api("/api/v1/me");
      if (me.turnstile?.required && !me.turnstile?.verified) {
        blocked = true;
        return `사람 확인(Turnstile) 필요 — 질문을 보내지 않음(칩 ${chip.id})`;
      }
      await page.getByRole("list", { name: "예시 질문" }).getByRole("button", { name: chip.question }).click();
      const card = page.getByTestId("answer");
      await card.waitFor({ timeout: 120_000 });
      const t = await card.innerText();
      return `칩 ${chip.id} → 답 카드(${t.includes("검증 통과") ? "검증 통과" : "검증 통과 아님"}) · ${(await card.locator(".meta").innerText().catch(() => "")).trim()}`;
    });
    if (blocked) {
      const last = rows.at(-1);
      last.result = "사람 작업";
      last.checked = `사람 확인에 막힘 — 사람 작업(${last.checked})`;
    } else if (rows.at(-1).result === "통과") {
      await step("7 답변 재현", "데모 1", "demo1-screen7-replay", async () => {
        await page.getByTestId("answer").getByRole("link", { name: "이 답변 재현 보기" }).click();
        await page.waitForURL(/\/answers\/[0-9a-f-]{36}$/);
        const r = page.getByTestId("replay");
        await r.waitFor();
        if (!(await r.innerText()).includes(chip.question)) throw new Error("재현 타임라인에 질문 없음");
        return `재현 타임라인(질문 · 툴 호출 ${await page.getByTestId("tool-call").count()}건)`;
      });
    }
  }

  const meta = { base, startedAt, endedAt: new Date().toISOString(), browser: `chromium ${browser.version()}`, device: "Pixel 7", ask, askPosts, apiRequests, paceMs };
  await browser.close();
  writeFileSync(join(out, "public-capture.json"), `${JSON.stringify({ meta, rows }, null, 2)}\n`);
  writeFileSync(join(out, "public-capture.md"), renderMarkdown(meta, rows));
  process.stdout.write(renderMarkdown(meta, rows));
  return rows.some((r) => r.result === "실패") ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`${e.message}\n사용: node web/scripts/public-capture.mjs --base <URL> --out <폴더> [--ask] [--pace-ms 2500]`);
    process.exit(2);
  }
  run(opts).then(
    (code) => process.exit(code),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
}
