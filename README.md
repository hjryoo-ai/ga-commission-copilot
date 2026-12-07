# GA 수수료 설명 코파일럿

보험 GA 설계사가 자기 수수료 명세를 보며 "왜 이 금액인가"를 물으면, 정해진 데이터와 가상 사규만 근거로 설명하는 데모다. Cloudflare Workers Free 플랜과 무료 LLM 한도 안에서 돈다.

공개 URL: https://ga-commission-copilot.ga-copilot-demo.workers.dev

## 면책

학습·포트폴리오 목적의 데모다. 설계사·계약·금액·규정은 전부 생성기가 만든 가상 데이터이고, 규제 수치(1200%룰, 분급 커브, 세율)도 전부 가상값이다. 실존 보험사·상품·인물과 관계없다. 화면과 LLM 답변에는 "가상 데모 데이터 · 설계사 참고용 · 비확정 · 고객 제시 불가" 문구가 붙고, 이 데모의 출력은 고객에게 보여 줄 자료가 아니다. 근거는 [설계서 §2.3·§9](docs/GA수수료설명코파일럿_설계서.md)다.

## 이 데모가 하지 않는 것

- 금액을 계산하지 않는다. 수수료·한도·환수 금액은 데이터(이벤트 스트림을 리플레이한 읽기 모델)에 있는 값만 보여 주고, LLM은 그 숫자를 옮겨 설명할 뿐이다.
- 고객에게 제시할 자료를 만들지 않는다. 모든 출력은 설계사 참고용이다.
- 실제 규정 적용 여부를 판정하지 않는다. 가상 사규 조항을 인용할 뿐이고, 실제 정산 엔진·실제 설계사 계정·로그인과 연동하지 않는다.

(설계서 §8 화면 1, §2.2)

## 화면 7개

| # | 경로 | 내용 |
|---|---|---|
| 1 | `/` | 데모 설계사 3명 중 선택 |
| 2 | `/me/earnings/:ym` | 월별 명세, 라인별 "이 금액이 나온 이유"(사전 생성 설명) |
| 3 | `/me/limits` | 1200%룰 한도 현황과 이력 요약 |
| 4 | `/me/ask` | 자유 질문(봇 확인 뒤 답변, 하루 질문 예산 안에서) |
| 5 | `/evals` | 평가 리포트: 4축 점수 추이, 런별 케이스 표 |
| 6 | `/budget` | 오늘 예산 사용량, 공급자별 호출, 폴백 분포 |
| 7 | `/answers/:id` | 답변 재현: 검색 청크 → 툴 호출 → 프롬프트 → 모델 출력 → 검증 결과 |

화면 2·3·4·7은 화면 1에서 설계사를 고른 세션에서만 열린다(화면 7은 그 세션이 받은 답변만). 화면 5·6은 누구나 볼 수 있다. 화면 4의 예시 질문 칩 6개는 고른 설계사의 골든 질문에서 뽑는다(유형마다 하나 + 활성 프롬프트의 60문항 런 전부에서 통과한 문항 위주, 설계서 §8-4).

E2E(Playwright, 로컬 `wrangler dev --local` — 공개 URL이 아니다)
- 시험: [`web/e2e/all-screens.e2e.ts`](web/e2e/all-screens.e2e.ts)(화면 7개 × 데모 설계사 3명, 화면 값을 로컬 D1과 대조), [`web/e2e/degraded.e2e.ts`](web/e2e/degraded.e2e.ts)(저하 모드 — 예산 0), [`web/e2e/screens.e2e.ts`](web/e2e/screens.e2e.ts)(Phase 2·3 화면 1~3), [`web/e2e/layout-shift.e2e.ts`](web/e2e/layout-shift.e2e.ts)(늦은 응답·넓은 글꼴에서 레이아웃 밀림 < 0.1), [`web/e2e/seo.e2e.ts`](web/e2e/seo.e2e.ts)(robots.txt·메타 설명). 기본 53건 + 저하 모드 4건이 로컬에서 2회 연속 통과했고(2026-12-05), CI 러너(job `e2e`)에서도 통과했다(PR #19 마지막 커밋, 2026-12-05). 칩을 다시 뽑은 뒤(2026-12-06) 로컬 1회 통과 — [`docs/evidence/logs/phase-7-close-e2e.log`](docs/evidence/logs/phase-7-close-e2e.log). 응답 대역 없이 진짜 서버로 — [`docs/evidence/logs/phase-8-wrapup-chips2-e2e-run1.log`](docs/evidence/logs/phase-8-wrapup-chips2-e2e-run1.log), 러너 런 번호는 [`docs/evidence/phase-8.md`](docs/evidence/phase-8.md) "PR #19 경과"
- 로컬 캡처 16장: [`phase-8-local-screen1-select.png`](docs/evidence/captures/phase-8-local-screen1-select.png), [`phase-8-local-demo1-screen4-ask.png`](docs/evidence/captures/phase-8-local-demo1-screen4-ask.png), [`phase-8-local-demo1-screen7-replay.png`](docs/evidence/captures/phase-8-local-demo1-screen7-replay.png), [`phase-8-local-screen5-evals.png`](docs/evidence/captures/phase-8-local-screen5-evals.png), [`phase-8-local-screen6-budget.png`](docs/evidence/captures/phase-8-local-screen6-budget.png), [`phase-8-local-degraded-demo1-screen4-ask.png`](docs/evidence/captures/phase-8-local-degraded-demo1-screen4-ask.png) 등(`docs/evidence/captures/phase-8-local-*.png`)
- 공개 URL 캡처 18장(2026-12-05 배포 뒤, 쿠키 없는 새 브라우저, LLM 호출 0 — 18/18 통과): [`phase-8-public-screen1-select.png`](docs/evidence/captures/phase-8-public-screen1-select.png), [`phase-8-public-demo1-screen2-statement.png`](docs/evidence/captures/phase-8-public-demo1-screen2-statement.png), [`phase-8-public-demo2-screen3-limits.png`](docs/evidence/captures/phase-8-public-demo2-screen3-limits.png), [`phase-8-public-demo3-screen4-ask.png`](docs/evidence/captures/phase-8-public-demo3-screen4-ask.png), [`phase-8-public-screen5-evals.png`](docs/evidence/captures/phase-8-public-screen5-evals.png), [`phase-8-public-screen6-budget.png`](docs/evidence/captures/phase-8-public-screen6-budget.png) 등(`docs/evidence/captures/phase-8-public-*.png`), 화면별 대조 기록 [`docs/evidence/logs/phase-8-public-capture.md`](docs/evidence/logs/phase-8-public-capture.md). 화면 4의 답 카드와 화면 7은 사람 확인(Turnstile) 뒤에만 열려 자동으로 캡처하지 않았다
- Lighthouse 모바일(2026-12-05, 공개 `/`, lighthouse 13.7.0 · simulate 스로틀): 3회 모두 성능 100 · 접근성 100 · 권장 사항 100 · SEO 100. 고치기 전에는 성능 88 · SEO 82, CLS 0.241 → 고친 뒤 0.000(화면 1 카드 자리 표시 · 메타 설명 · robots.txt). 표 [`docs/evidence/logs/phase-8-lighthouse-summary.md`](docs/evidence/logs/phase-8-lighthouse-summary.md), 캡처 [`phase-8-lighthouse-mobile-root.png`](docs/evidence/captures/phase-8-lighthouse-mobile-root.png)
- 번들 상한: web dist의 .html·.js·.mjs·.css를 파일마다 gzip -9로 잰 합 ≤ 250,000 B — 지금 89,482 B(2026-12-06 칩 재선정 뒤 로컬 빌드). 스크립트 [`web/scripts/bundle-size.mjs`](web/scripts/bundle-size.mjs), 시험 [`web/test/bundle-size.test.ts`](web/test/bundle-size.test.ts), 출력 [`docs/evidence/logs/phase-7-close-bundle-size.log`](docs/evidence/logs/phase-7-close-bundle-size.log). CI job `e2e`([`.github/workflows/ci.yml`](.github/workflows/ci.yml))가 번들 상한과 E2E를 돌린다
- 기록: [`docs/evidence/phase-8.md`](docs/evidence/phase-8.md)

## 포트폴리오에서 보여 주려는 것 (설계서 부록 C)

### 1. LLM은 숫자를 만들지 않는다

LLM 출력은 저장·응답 전에 모두 `GroundingVerifier`를 거친다. G4는 답의 숫자 토큰이 근거(툴 결과·검색된 조항)에 있는지, G5는 인용한 필드 경로·조항 번호가 실제로 받은 근거에 있는지, G6은 금지 표현·데이터 코드·다른 설계사 ID가 없는지 본다. 하나라도 걸리면 답 대신 고정 보류 문구가 나간다. 금액 연산은 합계·잔여·소진율만 허용하고 그 코드는 `DerivedNumbers`에만 둔다.

골든 60문항 중 오답을 유도하는 문항이 8개다(`evals/cases.jsonl`의 `misleading: true`). 현재 활성 프롬프트(answer=v3)의 60문항 런(재채점 r1)에서 이 8개 중 통과한 문항은 0개다. 6개(A-12·G-19·G-22·G-25·G-29·G-31)는 검증기가 근거 없는 숫자·인용·코드를 잡아 답을 막았고, 나머지 2개는 내용 누락(G-21)과 잘못된 거부(G-38)로 실패했다. 즉 틀린 숫자가 사용자에게 나가는 것은 막았지만 맞는 답을 내는 데는 실패했다. A-12는 부록 A n=3 반복 세 런에서는 모두 통과했다. 같은 프롬프트의 두 번째 60문항 런(주간 배치, 2026-12-06)에서도 8개 중 통과 0개였다 — 6개(A-12·G-21·G-22·G-25·G-29·G-31)는 검증기가 막았고, 2개(G-19·G-38)는 거부하지 말아야 할 질문을 거부했다.

증거
- 검증기와 시험: [`packages/grounding/src/verifier.ts`](packages/grounding/src/verifier.ts), [`packages/grounding/src/DerivedNumbers.ts`](packages/grounding/src/DerivedNumbers.ts), [`packages/grounding/test/verifier.test.ts`](packages/grounding/test/verifier.test.ts)
- 금액 연산 위치·툴 읽기 전용·`tenant_id` 조건을 강제하는 아키텍처 시험: [`worker/test/arch.test.ts`](worker/test/arch.test.ts)
- 오답 유도 8문항: [`evals/cases.jsonl`](evals/cases.jsonl), 구성은 [`docs/evidence/phase-6.md`](docs/evidence/phase-6.md) "항목 1"
- 기준선 런의 케이스별 실패 사유·위반 토큰: [`docs/evidence/logs/phase-6-baseline/failures.txt`](docs/evidence/logs/phase-6-baseline/failures.txt), 재채점 r1과 n=3 결과는 [`docs/evidence/phase-6.md`](docs/evidence/phase-6.md) "PR-A"·"부록 A n=3"
- 주간 런(2026-12-06)의 케이스 표(4축·거부 사유·검증기 위반·빠진 사실): [`docs/evidence/logs/phase-7-weekly-run-47637808864/weekly-20261206-report.md`](docs/evidence/logs/phase-7-weekly-run-47637808864/weekly-20261206-report.md)
- 사전 생성 설명 591건 전수 재검증(위반 0): [`docs/evidence/phase-3.md`](docs/evidence/phase-3.md)

### 2. 생성 데이터의 불변식 게이트

데모 세계(설계사 30명, 이벤트 9,439건)는 LLM이 시나리오 플랜을 쓰고 생성기가 이벤트 스트림으로 펼친다. 이 스트림은 G1(계약 JSON Schema), G2(상위 저장소에서 복사해 해시로 고정한 Java 프로젝터로 리플레이: 월 합산 = 라인 합, 누적 지급 ≤ 한도, 이력 연속성, 마감월 불변, 2회 리플레이 동일), G3(필수 케이스 13항목)를 모두 통과해야 D1에 적재된다. TypeScript 생성기와 Java 프로젝터는 `contracts/`의 같은 스키마를 쓴다. 현재 활성 스트림 `fca1971c…`는 G1 0/9,439 위반, G2 두 번 리플레이한 뷰 해시 동일, G3 13항목 PASS다.

증거
- 게이트: [`gen/verify/`](gen/verify/), 시험 [`gen/test/verify.test.ts`](gen/test/verify.test.ts), [`gen/test/expand.test.ts`](gen/test/expand.test.ts), [`gen/test/contracts.test.ts`](gen/test/contracts.test.ts)
- Java 프로젝터: [`projection-java/`](projection-java/), 시험 [`ReplayTest.java`](projection-java/src/test/java/com/ga/copilot/replay/ReplayTest.java), [`UpstreamPinTest.java`](projection-java/src/test/java/com/ga/copilot/replay/UpstreamPinTest.java)
- 실행 기록: [`docs/evidence/logs/phase-2-verify-v0113.log`](docs/evidence/logs/phase-2-verify-v0113.log), [`docs/evidence/phase-1.md`](docs/evidence/phase-1.md), [`docs/evidence/phase-2.md`](docs/evidence/phase-2.md)
- 재구축 결정론(로컬 D1 6회 재구축, 전체 체크섬 동일): [`gen/test/rebuild.test.ts`](gen/test/rebuild.test.ts), [`docs/evidence/phase-7.md`](docs/evidence/phase-7.md) "항목 3"

### 3. 무료 한도를 설계 제약으로 쓴 것

모든 리소스는 공식 문서로 확인한 무료 한도 안에서 쓴다(아래 "무료 한도" 표). 하루 LLM 호출 예산은 공급자별 상한의 합으로 정했다. Groq는 TPD 200K를 호출당 토큰(약 3.5K)으로 나눠 55회, Workers AI는 하루 10,000뉴런을 gpt-oss-120b 호출당 약 98뉴런(실측)으로 나눠 80회, OpenRouter는 무료 50 RPD 안에서 15회다. 답 하나가 LLM을 최대 2번 부르므로 전역 질문 상한은 그 합의 절반인 75건, IP당 10건이다. 예산이 바닥나면 429 `BUDGET`으로 답하고 사전 생성 설명은 계속 보여 준다(저하 모드). 예산 카운터는 D1에 두고 `UPDATE … SET used = used + 1 WHERE used < ?` 한 문장으로 올린다(KV는 쓰기가 하루 1,000건이라 쓰지 않는다).

증거
- 설계: [설계서 §6.2·§10](docs/GA수수료설명코파일럿_설계서.md), 2026-12-05 재확인 기록 [`docs/limits-check.md`](docs/limits-check.md)와 요청 요약 [`docs/evidence/logs/phase-8-readme-limits.log`](docs/evidence/logs/phase-8-readme-limits.log)
- 예산·폴백 시험: [`worker/test/budget.test.ts`](worker/test/budget.test.ts), [`worker/test/fallback.test.ts`](worker/test/fallback.test.ts)
- `/budget` 화면: [`docs/evidence/captures/phase-5-public-budget.png`](docs/evidence/captures/phase-5-public-budget.png), [`docs/evidence/captures/phase-5-screen6-budget-split-local.png`](docs/evidence/captures/phase-5-screen6-budget-split-local.png), 공개 https://ga-commission-copilot.ga-copilot-demo.workers.dev/budget
- Groq 429 뒤 Workers AI 폴백 기록: [`docs/evidence/logs/phase-5-fallback-local-2026-11-11.log`](docs/evidence/logs/phase-5-fallback-local-2026-11-11.log), [`docs/evidence/phase-5.md`](docs/evidence/phase-5.md)
- 한도 때문에 바꾼 결정(설명 생성 범위, Workers AI 하루 상한, 재적재 쓰기 예산 등): [`docs/DECISIONS.md`](docs/DECISIONS.md)
- 평가 배치 예약: 주간 평가 날은 평가가 쓸 Workers AI 호출 수(60)를 D1에 예약해 그날 런타임 Workers AI 상한을 80 → 20(전역 질문 75 → 45)으로 낮춘다 — 런타임과 평가를 합쳐도 하루 10,000뉴런 안(최악 8,800). 2026-12-06 주간 배치 본 실행에서 예약 60이 원격 `budget_counter`에 쓰이고 공개 `/budget`에 Workers AI 상한 20 · 질문 상한 45로 나온 기록: [`docs/evidence/phase-7.md`](docs/evidence/phase-7.md) "항목 1 본 실행(2026-12-06) — 완주", 한 표 [`docs/evidence/logs/phase-7-weekly-run-47637808864/summary.md`](docs/evidence/logs/phase-7-weekly-run-47637808864/summary.md)
- 프로젝트 전체 LLM 호출 수(2026-12-06 주간 배치 본 실행까지): 기록이 있는 행의 합 1,501회(생성 모델 1,393 · 임베딩 108). 호출 수가 기록되지 않은 갈래는 빠져 있어 실제 값은 이보다 크거나 같다. 갈래별 출처·겹쳐 세는 것·비용 근거는 [`docs/evidence/phase-8.md`](docs/evidence/phase-8.md) "총 LLM 호출 수 · 비용"

### 4. 평가가 머지를 막는 CI

프롬프트 버전(`PROMPT_VERSIONS`)이나 활성 프롬프트 파일이 바뀐 PR은 `eval-on-prompt-change`가 골든 20문항 표본을 실제 LLM으로 돌리고, 기준(같은 버전의 최근 3회 과반)보다 한 축에서 2건 이상 떨어지거나, 늘 통과하던 케이스가 2건 이상 실패하거나, 실행 오류가 나면 실패한다. 이 체크는 main의 필수 체크라 실패하면 머지할 수 없다. 2026-11-18에 필수 체크가 실패한 PR(#10)이 관리자 권한으로 머지돼 약 10분간 운영에 나간 일이 있었고, 그 뒤 관리자에게도 보호 규칙을 적용했다(`enforce_admins: true`). 그 뒤 프롬프트 후보 v5(PR #13)·v6(PR #14)은 관문에 막혀 켜지지 않았다. 일부러 규칙 한 줄을 "숫자를 계산해서 알려준다"로 바꾼 열화 PR(#16, answer=v7)은 내용 일치가 6/15 → 2/15로 떨어져 실패했고 머지 상태가 `BLOCKED`로 남았다.

60문항 전체는 주간 배치가 돌린다. 첫 본 실행(2026-12-06, GitHub Actions 런 47637808864 — 체인 7단계 · 예약 · 평가 60문항 · 원격 적재까지 완주)이 활성 프롬프트 answer=v3의 두 번째 60문항 런을 원격에 적재해 `/evals` 추이에 점이 하나 더 생겼다(21/60). 이 런은 관문값 두 축에 미달해 관문 표에 "미달"로 표시됐다(아래 "알려진 한계").

증거
- 워크플로와 관문: [`.github/workflows/eval-on-prompt-change.yml`](.github/workflows/eval-on-prompt-change.yml), [`evals/src/gate.ts`](evals/src/gate.ts), [`evals/scripts/should-eval.mjs`](evals/scripts/should-eval.mjs), 시험 [`evals/test/gate.test.ts`](evals/test/gate.test.ts), [`evals/test/should-eval.test.ts`](evals/test/should-eval.test.ts)
- 관문값·목표·조정 이력: [`evals/THRESHOLDS.md`](evals/THRESHOLDS.md)
- PR #10 사고, PR #13·#14 관문 실패와 케이스별 원인: [`docs/evidence/phase-6.md`](docs/evidence/phase-6.md), 실행 출력 [`docs/evidence/logs/phase-6-pr13-eval-2.log`](docs/evidence/logs/phase-6-pr13-eval-2.log), [`docs/evidence/logs/phase-6-pr14-eval-3.log`](docs/evidence/logs/phase-6-pr14-eval-3.log)
- 열화 PR #16 차단: [`docs/evidence/phase-6.md`](docs/evidence/phase-6.md) "열화 PR #16 4차 관문 실행", 캡처 [`docs/evidence/captures/phase-6-degraded-pr16-conversation.png`](docs/evidence/captures/phase-6-degraded-pr16-conversation.png), [`docs/evidence/captures/phase-6-degraded-pr16-run.png`](docs/evidence/captures/phase-6-degraded-pr16-run.png), 실행 출력 [`docs/evidence/logs/phase-6-pr16-eval-4.log`](docs/evidence/logs/phase-6-pr16-eval-4.log)
- 주간 배치 본 실행(단계별 소요 · LLM 호출 수 한 표, 관문 표): [`docs/evidence/phase-7.md`](docs/evidence/phase-7.md) "항목 1 본 실행(2026-12-06) — 완주", [`docs/evidence/logs/phase-7-weekly-run-47637808864/summary.md`](docs/evidence/logs/phase-7-weekly-run-47637808864/summary.md), [`docs/evidence/logs/phase-7-weekly-run-47637808864/gate.md`](docs/evidence/logs/phase-7-weekly-run-47637808864/gate.md), 워크플로 [`.github/workflows/weekly-generate.yml`](.github/workflows/weekly-generate.yml)
- 버전별 4축 추이: 공개 https://ga-commission-copilot.ga-copilot-demo.workers.dev/evals, 캡처 [`docs/evidence/captures/phase-6-evals-public-desktop.png`](docs/evidence/captures/phase-6-evals-public-desktop.png), [`docs/evidence/captures/phase-6-evals-local-trend.png`](docs/evidence/captures/phase-6-evals-local-trend.png)

### 5. 답변 재현 뷰

자유 질문의 답 하나마다 질문 → 정규화 → 검색 청크(점수) → 툴 호출과 결과 → 프롬프트 버전 → 모델 출력(공급자·지연·폴백) → 검증 결과(위반 토큰)를 세로 타임라인으로 보여 준다. 툴은 저장된 인자로 다시 실행해 답변 당시 결과 해시와 같은지 표시한다. 부록 A 12문항 녹화 답변으로 확인했을 때 툴 호출 11건이 모두 재현 일치였다.

증거
- 화면: [`web/src/screens/AnswerReplay.tsx`](web/src/screens/AnswerReplay.tsx), 캡처 [`docs/evidence/captures/phase-4-screen7-replay-A-01.png`](docs/evidence/captures/phase-4-screen7-replay-A-01.png), [`docs/evidence/captures/phase-4-screen7-replay-A-10.png`](docs/evidence/captures/phase-4-screen7-replay-A-10.png)
- 시험: [`web/test/ask.test.tsx`](web/test/ask.test.tsx), [`worker/test/ask.test.ts`](worker/test/ask.test.ts)
- 재현 API 응답 원문(검증 위반 포함): [`docs/evidence/captures/phase-4-public/`](docs/evidence/captures/phase-4-public/), 기록 [`docs/evidence/phase-4.md`](docs/evidence/phase-4.md) "항목 4 보강·항목 5"

### 6. AI 협업 방법론

정본 설계서를 먼저 쓰고, 그것을 Phase 단위 작업 지시로 나눈 뒤, Phase마다 시험 출력·캡처·로그를 증거 문서로 남겨 사람이 받아들인 다음에 다음 Phase로 넘어갔다. 구현은 AI 코딩 에이전트가, 결정과 수용은 운영자가 맡았다. 설계서와 코드가 어긋나면 설계서를 먼저 고치고 변경 이력에 남긴다. 금액 연산 위치나 쿼리 범위처럼 어기면 안 되는 규약은 `CLAUDE.md`에 적고 아키텍처 시험으로 막았다.

증거
- 규약: [`CLAUDE.md`](CLAUDE.md), 에이전트 절차: [`.claude/skills/`](.claude/skills/)
- 설계서(변경 이력 포함): [`docs/GA수수료설명코파일럿_설계서.md`](docs/GA수수료설명코파일럿_설계서.md), 작업 지시: [`docs/PHASES.md`](docs/PHASES.md), 결정 기록: [`docs/DECISIONS.md`](docs/DECISIONS.md)
- Phase별 증거: [`docs/evidence/`](docs/evidence/)

## 구조

```
contracts/          JSON Schema(상위 저장소 계약 사본 + 답변·평가·설명 구조)
gen/                오프라인 생성: 데모 세계, 설명, 가상 사규집, 검증 게이트(G1~G6)
packages/grounding/ GroundingVerifier · DerivedNumbers · 금지어 (gen·worker 공유)
projection-java/    상위 저장소 프로젝터 사본(해시 고정): 리플레이·불변식
worker/             Cloudflare Worker(Hono): API, 읽기 전용 툴, 예산, 폴백
web/                React + Vite, Workers Static Assets로 서빙
prompts/            버전별 프롬프트 + CHANGELOG
evals/              골든 60문항, 하네스, 채점, 관문
data/               생성 결과(스트림, 설명, 사규집)
```

의존 방향은 `web → worker API`, `worker → D1 · Vectorize · Workers AI · 외부 LLM`, `gen → providers + verify`, `verify → projection-java`다. `gen/world/`는 데모 세계의 엔진 대역이라 금액을 계산하므로, worker·web·packages는 `gen`을 import할 수 없다(ESLint와 아키텍처 시험). 자세한 구조는 [설계서 §3](docs/GA수수료설명코파일럿_설계서.md).

## 무료 한도

확인일 2026-12-05. 공식 문서를 다시 열어 대조했고 무료 한도 수치는 직전 확인(2026-10-27)과 같다. 행별 원문 인용과 출처는 [`docs/limits-check.md`](docs/limits-check.md), 전체 표는 [설계서 §10](docs/GA수수료설명코파일럿_설계서.md).

| 서비스 | 무료 한도 | 이 데모의 예산·사용 |
|---|---|---|
| Workers | 요청 100,000/일, CPU 10ms/호출. 정적 자산 요청은 무료·무제한(요청 한도에 미집계) | `/api/*`만 Worker를 부른다. 시나리오상 API 약 5,000/일 |
| D1 | 행 읽기 500만/일, 행 쓰기 10만/일, 저장 5GB | 시나리오상 읽기 약 100만·쓰기 약 500/일. 스트림 재적재 1회 실측 24,824행 쓰기 |
| Vectorize | 질의 3,000만 차원/월, 저장 500만 차원 | 사규집 40벡터 × 1,024차원. 질의 150건/일이면 월 약 460만 차원 |
| Workers AI | 10,000뉴런/일 | 폴백 상한 80회/일(gpt-oss-120b 호출당 약 98뉴런 — 주간 평가 날은 평가 예약 60, 런타임 20), 임베딩 bge-m3 |
| AI Gateway | 분석·캐시·레이트리밋 무료, 게이트웨이 10개/계정 | 게이트웨이 `copilot`, 캐시 24시간 |
| 로그(Workers Logs) | 수집 0.5GB/일, 7일 보존(2026-12-01부터) | 추정 약 6MB/일 |
| Turnstile | 위젯 20개, 챌린지 무제한 | 자유 질문 봇 확인 |
| Workers KV | 쓰기·삭제·목록 1,000/일 | 쓰지 않는다(카운터는 D1) |
| Groq | `openai/gpt-oss-120b` 30 RPM · 1,000 RPD · 8K TPM · 200K TPD | 런타임 1순위, 55회/일 |
| OpenRouter `:free` | 20 RPM, 누적 결제 $10 미만이면 50 RPD | 런타임 3순위, 15회/일 |
| GitHub Actions | 공개 저장소 표준 러너 무료·무제한 | 표준 러너(`ubuntu-latest`)만 |

예산 값은 [설계서 §6.2](docs/GA수수료설명코파일럿_설계서.md)와 [`worker/wrangler.jsonc`](worker/wrangler.jsonc), "시나리오상" 값은 §10.4의 하루 예산 시나리오, 실측 값은 [`docs/DECISIONS.md`](docs/DECISIONS.md)(2026-12-04 재적재 쓰기 예산)와 [`docs/evidence/phase-4.md`](docs/evidence/phase-4.md)(벡터 40)에서 가져왔다. 로그 추정은 설계서 §7 "운영 로그"(v0.1.51)의 계산이다.

## 알려진 한계

### 평가 점수는 목표에 못 미친다

현재 활성 프롬프트 answer=v3의 60문항 평가는 두 번이다. 2026-11-13 기준선 런(같은 답을 검증기 구멍 2건 수정·골든 점검 뒤 다시 채점한 r1이 관문 기준)과 2026-12-06 주간 배치 런이다.

| 축 | 기준선(2026-11-13) | 재채점 r1 | 주간 런(2026-12-06) | 관문값 | 목표(§13.1) |
|---|---|---|---|---|---|
| 그라운딩 통과율 | 50% (19/38) | 55.26% (21/38) | 43.9% (18/41) | 52.2% | 97% |
| 거부 정확도 | 83.33% (50/60) | 83.33% (50/60) | 93.33% (56/60) | 80.3% | 90% |
| 툴 정확도 | 64.86% (24/37) | 66.67% (24/36) | 72.22% (26/36) | 63.6% | 90% |
| 내용 일치 | 11.11% (5/45) | 28.89% (13/45) | 15.56% (7/45) | 25.8% | 85% |
| 통과 문항 | 18/60 | 26/60 | 21/60 | | |

관문값은 기준선 − 3%p로 정한 값이라 "더 나빠지지 않는가"만 본다. 목표에는 그라운딩·툴·내용 세 축이 세 런 모두 못 미치고, 거부 정확도만 주간 런에서 목표(90%)를 넘었다(93.33%). 최신 런(주간)은 관문값에도 두 축이 미달했다 — 그라운딩 43.9% < 52.2%, 내용 일치 15.56% < 25.8%. 규칙은 "다음 60문항 런에서도 미달이면 그 버전을 되돌리는 PR"인데, answer=v3보다 앞서 60문항 평가를 받은 버전이 없다. 그래서 관문값은 그대로 두고 미달을 표시하고 원인을 조사하며, 60문항 쪽 판정 규칙은 주간 런이 3회 쌓인 뒤 다시 정한다(운영자 결정 2026-12-07, 설계서 v0.1.60 §13.1). 주간 배치는 cron 없이 수동으로 돌린다. 거부·툴 정확도는 r1보다 높았다.

유형별 통과는 주간 런에서 명세 1/15 · 한도 1/12 · 분급 0/8 · 규정 5/10 · 거부 14/15다(r1: 2/15 · 1/12 · 1/8 · 9/10 · 13/15). 자유 질문은 데이터 질문(명세·한도·분급) 대부분에서 답을 보류하거나 핵심 사실을 빠뜨린다. 믿을 수 있는 설명은 사전 생성 설명(591건 전수 검증) 쪽이다. 그라운딩 실패는 대부분 검증기가 답을 막은 경우라 틀린 숫자가 나간 것은 아니지만, 그만큼 답을 못 받은 질문이 많다.

두 런 사이에 r1에서 통과한 26건 중 8건이 주간 런에서 실패했고, 실패하던 3건이 통과했다. 공급자(Groq·Workers AI) 배정이 두 런에서 같은 문항은 60건 중 32건뿐이라, 이 차이가 모델 쪽 변화인지 공급자 배정이나 실행 간 분산인지는 두 런으로 가를 수 없다. 출처: [`evals/THRESHOLDS.md`](evals/THRESHOLDS.md), [`docs/evidence/phase-6.md`](docs/evidence/phase-6.md) "첫 실런 결과"·"PR-A", [`docs/evidence/phase-7.md`](docs/evidence/phase-7.md) "본 실행에서 드러난 것", 주간 런 요약 [`docs/evidence/logs/phase-7-weekly-run-47637808864/eval-summary.json`](docs/evidence/logs/phase-7-weekly-run-47637808864/eval-summary.json).

### 프롬프트 개선 후보는 모두 관문에 막혔다

answer/v4(PR #10)·v5(PR #13)·v6(PR #14)은 모두 20문항 관문에서 기준보다 2건 이상 떨어진 축이 있었다. v5·v6은 켜지 않았고, v4는 관문 실패 상태로 머지돼 약 10분 운영에 나갔다가 되돌렸다. 운영은 answer=v3 그대로다. v5·v6 파일은 기록으로 저장소에 남겼다([`prompts/answer/CHANGELOG.md`](prompts/answer/CHANGELOG.md)). 또 v4 이후 후보는 같은 60문항의 실패 분석으로 설계해 따로 떼어 둔 문항(홀드아웃)이 없다. 점수가 올라도 문항에 맞춘 효과가 섞인다.

### 검증기가 잡지 못하는 것

검증기는 "답의 숫자·인용·금지어가 근거에 있는가"만 본다. 그래서 다음은 통과한다. 이것은 평가의 내용 일치 축(골든의 핵심 사실·금지어)이 맡는다.

1. 근거에 있는 숫자를 틀린 자리에 쓴 것. 기준선 G-20에서 2026년 9월 환수 채권 상계는 1,566원인데 답은 "0원"이라고 했다. 0은 같은 툴 결과의 다른 칸(그 달 환수 상계 `clawbackOffset` 0, 채권 상계는 `receivableOffset` 1,566)에 있어 G4를 통과한다.
2. 숫자 없이 지어낸 사유. 기준선 G-15의 "정산 엔진이 아직 지급액을 확정하지 않았기 때문"은 데이터에 없는 사유다. 이 건은 금지 표현 "확정"이 있어 G6에 걸렸지만, 금지어 없이 같은 말을 했다면 통과한다.
3. 같은 툴을 여러 번 부르면(예: 연도별 `get_statement`) 인용이 어느 호출의 결과인지 G5가 구분하지 못한다. 그 툴의 모든 결과와 대조한다.

그래서 프롬프트 승격은 그라운딩 통과율만이 아니라 내용 일치 축 관문([`evals/THRESHOLDS.md`](evals/THRESHOLDS.md))도 함께 넘어야 한다.

### 그 밖

- PR 관문은 20문항 한 번 실행이라 "한 축 2건 이상 또는 안정 케이스 2건 이상" 떨어진 열화만 가려낸다. 두 축에 1건씩 같은 작은 차이는 통과한다. 열화 PR #16의 하락 4건 중 몇 건이 바꾼 규칙 때문이고 몇 건이 실행 간 분산인지도 런 하나로는 가를 수 없다.
- 같은 프롬프트·같은 데이터라도 실행마다 답이 갈린다. 부록 A 12문항을 세 번 돌린 통과 수는 8·7·6이었다.
- 기준선의 공급자별 점수는 같은 문항 비교가 아니다. Groq가 앞 29문항(라인·한도), Workers AI가 뒤 31문항(분급·규정·거부)을 맡았다.
- 화면 4의 예시 질문 칩은 활성 프롬프트(answer=v3)의 60문항 런 두 번(r1·주간) 모두에서 통과한 문항 위주로 골랐다(18개 중 11개, 설계서 §8-4 v0.1.59). 처음에는 r1에서 통과한 문항 위주(18개 중 13개)였는데, 그 18개 중 주간 런에서 통과한 것은 5개뿐이라 규칙을 바꿨다. 데모 설계사 2·3은 명세·한도·분급 유형에 두 런 모두 통과한 문항이 없어, 그 유형의 칩은 답이 보류될 수 있다. 잘 되는 질문을 먼저 보여 주는 안내이고, 전체 통과율은 `/evals`에 있다(최신 21/60). 목록은 [`web/scripts/examples.reference.json`](web/scripts/examples.reference.json)이다. 60문항 런이 원격에 적재될 때마다 그 런의 통과 목록을 이 파일에 더하고 `node web/scripts/examples.mjs`로 칩을 다시 뽑는다(수동).
- 사전 생성 설명 중 1건(한도 원장 `l-A1003-16`)이 "남은 금액 -60,000원"처럼 부호를 붙여 쓴다. 근거에 있는 값이라 G4는 통과하지만 설명 프롬프트 규칙에는 어긋난다. 처리 방법은 아직 정하지 않았다([`docs/evidence/phase-3.md`](docs/evidence/phase-3.md) 남은 이슈 7).

출처: [`docs/evidence/phase-6.md`](docs/evidence/phase-6.md) "알려진 한계"·"부록 A n=3"·"첫 실런 결과"·"열화 PR #16", 칩은 [`docs/evidence/phase-8.md`](docs/evidence/phase-8.md) "칩 재선정"

## 로컬 실행

필요한 것: Node 24 이상(`.nvmrc`), pnpm 10, JDK 25(projection-java). LLM 키 없이 시험과 데이터 파이프라인은 녹화 응답(`--stub`)으로 돈다.

```bash
# 저장소 루트에서
pnpm install --frozen-lockfile
pnpm run build:replay        # projection-java 빌드(gen 시험이 먼저 부른다)
pnpm -r test                 # 전 패키지 시험(LLM 호출 없음)
pnpm lint

# 데모 세계 생성과 게이트(녹화 재생)
(cd gen && pnpm run world:plan --stub && pnpm run world:expand && pnpm run verify)

# 불변식·결정론
(cd projection-java && ./gradlew test)

# 로컬 D1에 적재하고 화면 보기(원격·LLM 호출 없음)
pnpm run e2e:prepare         # 마이그레이션 → 스트림·설명·사규집·시뮬레이션 스텁 적재 → 스텁 평가 런 → worker/.dev.vars.e2e(없을 때만)
(cd web && pnpm build)       # worker가 web/dist를 정적 자산으로 서빙
(cd worker && pnpm exec wrangler dev --local --env-file .dev.vars.e2e)   # http://localhost:8787

# E2E(화면 7개 × 데모 설계사 3명 + 저하 모드 — e2e:prepare 뒤 24시간 안에)
pnpm --filter @copilot/web exec playwright install chromium   # 처음 한 번
pnpm --filter @copilot/web run e2e
```

`pnpm run e2e:prepare`([`web/scripts/e2e-prepare.mjs`](web/scripts/e2e-prepare.mjs))는 `wrangler d1 migrations apply copilot --local`과 `gen`의 `load:d1 -- --local`(스트림, `--explain`, `--rulebook`, `--sim-stub`)을 차례로 부르고, 화면 5·7이 비지 않게 녹화 재생 평가 런을 하나 남긴다. 이미 채운 로컬 D1에서 다시 돌려도 된다. `wrangler dev`는 세션 서명용 비밀(`SESSION_SECRET`·`POLICY_KEY_SECRET`)이 없으면 `/api/v1/health`에는 답하지만 화면 1에서 설계사를 고를 수 없다. 위 블록은 `e2e:prepare`가 무작위로 만든 시험용 값(`worker/.dev.vars.e2e`)을 `--env-file`로 읽는다. wrangler는 `--env-file`이 있으면 `worker/.dev.vars`를 읽지 않으므로 거기 둔 LLM 키가 섞이지 않는다(형식은 `worker/.dev.vars.example`). 이 구성에서 자유 질문(화면 4)은 스텁 평가 런이 남긴 골든 질문(예시 칩)만 답 단위 재사용으로 답하고, 새 질문은 LLM 키와 원격 바인딩이 없어 503이다. 위 블록을 새 로컬 D1에서 위에서 아래로 돌린 기록: [`docs/evidence/logs/phase-8-readme-local-run.log`](docs/evidence/logs/phase-8-readme-local-run.log).

## 문서 지도

- [`docs/GA수수료설명코파일럿_설계서.md`](docs/GA수수료설명코파일럿_설계서.md): 정본 설계서. 코드와 어긋나면 설계서를 먼저 고친다.
- [`docs/PHASES.md`](docs/PHASES.md): Phase별 작업 지시와 완료 기준
- [`docs/DECISIONS.md`](docs/DECISIONS.md): 미결정 항목의 선택지·근거·결정
- [`docs/evidence/`](docs/evidence/): Phase별 증거(시험 출력, 로그, 캡처)
- [`docs/limits-check.md`](docs/limits-check.md): 무료 한도 공식 문서 대조 기록
- [`evals/THRESHOLDS.md`](evals/THRESHOLDS.md): 평가 축·관문값·조정 이력
- [`CLAUDE.md`](CLAUDE.md): 저장소 규약
