# Phase 8 — README·데모 정리·E2E 증거(진행 중 — 통합 완료, 공개 URL · Lighthouse · 비용 증빙 남음)

- 수행일: 2026-12-05(항목 1, 로컬 브랜치 `phase-8/readme` · 항목 2 · 3 · 4 중 번들 상한, 로컬 브랜치 `phase-8/e2e` — 둘 다 `phase-7/weekly` 끝 `fc679c9`에서) · 2026-12-05(통합 — 두 브랜치를 main `75ccd3b` 위 `phase-8/integration`으로 cherry-pick, 보완 5가지)
- 기준 문서: 설계서 v0.1.57(§8-4 칩 규칙 보완) · v0.1.56 §8(§8-1 · §8-4 칩 · §8 끝 번들 상한) · §1.4 · §12 Phase 8(E2E 실행 방식 v0.1.56 · Playwright CI v0.1.13) · 부록 C, 상위 설계서 §8 · §10(v1.7 번들 상한 정의), PHASES.md Phase 8
- 도구 버전: node v25.5.0, pnpm 10.28.2, wrangler 4.153.0, @playwright/test 1.64.1, openjdk 25.0.5
- 상태: 항목 1(README · 무료 한도 재확인) · 항목 2(칩 — v0.1.57 보완) · 항목 3(E2E · CI job) · 항목 4 앞부분(번들 상한 CI) 완료 — **CI 러너에서도 통과**(PR #19 420fe63, 2026-12-05). 재푸시 58297b8은 러너 job `e2e` 실패(새 밀림 시험 — 상단 칩 줄바꿈, 러너 글꼴) → 칩 줄 수정 커밋은 러너 미확인(푸시 전). 마무리(같은 날): Lighthouse 예비 측정에서 나온 화면 1 레이아웃 밀림 · SEO 감점 수정, 배포 뒤 측정 · 캡처 스크립트 둘. 남은 것: 배포 뒤 공개 URL 7화면 캡처(완료 기준 1) · Lighthouse 본 측정(항목 4) · 총 LLM 호출 수 · 비용 0원 증빙(항목 5).
- Phase 7 수용 전 선행: 운영자 2026-12-05 "다음진행"(감독 세션의 "Phase 8 선행" 제안에 대한 답) — CLAUDE.md "다음 Phase 코드를 미리 만들지 않는다"의 예외.

## 완료 기준 대조

| # | 완료 기준(PHASES.md 원문) | 결과 | 증거 |
|---|---|---|---|
| 1 | 새 브라우저에서 URL만으로 7개 화면 전부 데이터 표시 | **미확인(공개 URL) — 로컬 서버로만 확인** | 로컬 `wrangler dev --local`에서 7개 화면 × 데모 3명이 D1 값과 맞게 보이는 것은 E2E로 확인(아래 "항목 3"). 공개 URL 캡처는 다른 작업(사람 작업) |
| 2 | E2E 통과 | **통과(로컬) — 수정 커밋은 CI 러너 미확인** | 420fe63: CI 러너 첫 실행 통과(PR #19 push 런 47474187250 job `e2e` 2분 35초 · pull_request 런 47474245710 2분 7초 — 감독 세션 확인). **58297b8(재푸시): 러너 실패** — 런 47475837777(pull_request, 푸시 런도 같음) job `e2e`에서 `layout-shift.e2e.ts` 화면 1 지연 시험만 밀림 합 0.2918로 실패(나머지 36 + 저하 모드 통과, job `test` 통과). 원인 = 상단 칩 줄바꿈(러너 글꼴) → 수정(아래 "상단 칩 줄 높이 고정"). 수정 뒤(7aa9cee — 줄바꿈 유지 + 값 꼴 자리 표시) 로컬 2회 연속 통과: 기본 53(42.5s · 42.8s) + 저하 모드 4(4.9s), 벽시계 각 48초 — `docs/evidence/logs/phase-8-wrapup-chips2-e2e-run1.log` · `run2.log`. 수정 커밋은 푸시 전이라 러너에서 돌지 않았다 |
| 3 | README의 모든 증거 링크 유효 | **통과(상대 링크) · 외부 URL은 1회 확인** | 상대 링크 98개 전부 유효 · pending 0 — 시험 `gen/test/readme-links.test.ts` 8건(`pnpm -r test`에 포함), 출력 `docs/evidence/logs/phase-8-integration-readme-links.log`. 외부 URL 4개(`/` · `/evals` · `/budget` · `/api/v1/health`)는 2026-12-05 02:29Z 1회 200(`docs/evidence/logs/phase-8-readme-external.log`) — 통합 뒤 다시 부르지 않았다 |

## 항목 1 — README.md · 무료 한도 재확인(2026-12-05, 브랜치 `phase-8/readme` → 통합, LLM 호출 0)

- 무료 한도 재확인(limits-check 절차): 공식 페이지 34개를 GET 1회씩 받아 원문 문장을 그대로 대조 — **수치 변경 0건**. 문구·목록·출처 변경 5건(Workers AI 결제 수단 필요 모델에 `inkling-2-small`, Turnstile 토큰 재사용 탐지는 최종 일관, Groq 무료 조건 출처 → Billing FAQ, Gemini 문서 주소·"일부 프로젝트는 확인 필요", Vercel "비상업" 문구를 공식 페이지에서 찾지 못함)과 비어 있던 GitHub Actions 행 채움. §6.2 예산 · 설계 제약 영향 없음, 코드 변경 없음. 설계서 v0.1.55(§10 · 변경 이력), 기록 `docs/limits-check.md` "2026-12-05 재확인", 요청 요약 `docs/evidence/logs/phase-8-readme-limits.log`. 미확인(사람 작업): Gemini 모델별 수치(콘솔 전용), Vercel 비상업 조건.
- README.md(루트, 한국어): 소개·공개 URL → 면책(§9) → 이 데모가 하지 않는 것 3줄(§8-1 · §2.2) → 화면 7개(통합 때 E2E 시험 · 로컬 캡처 · 번들 상한 · 이 문서 링크를 더함) → 부록 C 6항목(항목마다 증거 링크) → 구조(§3.3) → 무료 한도 표(확인일 2026-12-05) → 알려진 한계(통합 때 "예시 칩은 기준 런 통과 문항 위주" 한 줄) → 로컬 실행 → 문서 지도. 수치는 저장소 안 출처에서 직접 확인한 값만, 목표 미달은 그대로(r1 그라운딩 55.26% / 목표 97%, 거부 83.33 / 90, 툴 66.67 / 90, 내용 28.89 / 85, 오답 유도 8문항 0/8 — 6건은 검증기가 막음).
- 링크 시험: `gen/test/readme-links.test.ts` 8건(`pnpm -r test`에 포함). 통합 뒤 상대 링크 98개 전부 유효 · pending 0 — `gen/test/readme-links.pending.txt`의 세 줄(PR #16 캡처 2장 · 4차 관문 로그)은 PR #17이 main에 들어와 지웠다(파일과 예외 장치는 주석과 함께 남김). 출력 `docs/evidence/logs/phase-8-integration-readme-links.log`(통합 전 `phase-8-readme-links.log` · `phase-8-readme-test.log`).
- 외부 URL 수동 점검(`node gen/scripts/readme-links.ts --external`, 2026-12-05 02:29Z, `/api/v1/ask` 제외): `/` · `/evals` · `/budget` 200(HTML), `/api/v1/health` 200(streamHash `fca1971c…`, earningsLines 5200). 루트를 끝 슬래시 유무로 두 번 불러 중복 제거를 고쳤다(재실행 안 함). `docs/evidence/logs/phase-8-readme-external.log`. 통합 뒤에는 부르지 않았다.
- "로컬 실행" 블록 실행 확인(통합 뒤, 새 로컬 D1 — 이 worktree에 `worker/.wrangler`가 없는 상태에서 시작, Cloudflare 자격 증명 비움, `worker/.dev.vars` 없음): 원문 블록은 위에서 아래로 모두 exit 0(`pnpm -r test` 전부 통과 · lint · world:plan/expand/verify — `data/` 변경 없음 · gradlew test · 마이그레이션 · 적재 · web 빌드 · `wrangler dev --local` → `/api/v1/health` 200, `earningsLines` 5200). 틀린 곳 둘을 고쳤다 — ① 적재 줄에 `--explain`이 없어 화면 2 · 3 설명이 빠진다 ② `.dev.vars` 없이는 세션 발급이 500(`SESSION_SECRET` 없음 — `worker/src/api/session.ts`)이라 화면 1에서 설계사를 못 고른다. 고친 블록 = `pnpm run e2e:prepare` → web 빌드 → `wrangler dev --local --env-file .dev.vars.e2e`(→ health 200, 바인딩 표에 `SESSION_SECRET` · `POLICY_KEY_SECRET` "(hidden)") + E2E 두 줄(`playwright install chromium` · `pnpm --filter @copilot/web run e2e`). 고친 블록도 같은 D1에서 돌렸다. `docs/evidence/logs/phase-8-readme-local-run.log`.
- `docs/README-draft.md`: 본문을 지우고 "README.md로 옮겼다" 안내만 남겼다(`docs/evidence/phase-6.md`가 이 파일을 가리킨다).

## 항목 2 — 화면 1 카드 · 화면 4 칩

### 화면 1 카드(§8-1)
고친 것 없음 — 이미 §8-1대로였다: 이름 · 등급 · 소속 · 계약 수 · 대표 케이스(`demo_agents.card_label` 그대로, `GET /api/v1/demo/agents`), 서비스 한 줄 설명, "이 데모가 하지 않는 것" 3줄(계산 · 고객 제시 · 실제 규정 판정). E2E가 카드 값을 D1(`demo_agents` · `agent_profile_<slot>`)과 대조한다.

### 화면 4 칩(§8-4 v0.1.56 → 통합 때 v0.1.57로 보완 — 아래 "칩 규칙 보완")
전에는 데모 설계사 1의 부록 A 6건이 세 설계사에게 똑같이 보였다(`web/src/examples.ts`에 손으로 적은 목록). 이제 선택한 설계사의 골든 질문 6개.

- 생성: `node web/scripts/examples.mjs`(골든 `evals/cases.jsonl` 읽기만) → `web/src/examples.json`. 화면은 `examplesFor(asOf.demoNo)`로 읽는다(web은 evals를 import하지 않는다).
- 규칙: 거부 기대(`expectRefusal`) · 오답 유도(`misleading`) 제외 → 그 설계사 문항을 유형 line → limit → deferral → rule 순으로 한 바퀴씩 → 모자라면 다른 설계사의 규정 문항(공통) → 그래도 모자라면 실패(지어내지 않음). 보이는 순서는 골든 순서.
- 지금 골든으로는 세 설계사 모두 본인 문항만으로 6개를 채운다(공통 채움 0).

| 데모 | 설계사 | 칩(골든 id) |
|---|---|---|
| 1 | A-1001 | A-01 · A-02 · A-03 · A-05 · A-08 · G-47 |
| 2 | A-1002 | G-13 · G-14 · G-27 · G-28 · G-32 · G-40 |
| 3 | A-1003 | G-15 · G-16 · G-24 · G-26 · G-35 · G-43 |

(위 표는 v0.1.56 규칙의 결과 — 지금 칩은 아래 "칩 규칙 보완"의 표.)

### 칩 규칙 보완(설계서 v0.1.57 — 통합, 감독 세션 결정 · 운영자 일임 2026-11-20)
- 왜: v0.1.56 규칙으로 고른 18개 중 관문 기준 런 `20261113T225638-baseline-r1`(answer=v3)에서 통과한 문항은 **4개**(A-08 · G-47 · G-40 · G-43 — 모두 규정)뿐이었다. 방문자가 칩을 누르면 대부분 보류 문구나 빠진 답을 받는다.
- 새 규칙: ① 유형 line → limit → deferral → rule마다 하나(같은 유형 안에서는 기준 런 통과 문항 먼저, 없으면 골든 첫 문항) ② 남은 자리는 기준 런 통과 문항(본인 → 다른 설계사의 규정, 골든 순서) ③ 모자라면 v0.1.56 규칙, 그래도 모자라면 실패. 보이는 순서는 골든 순서.
- 기준 런 통과 목록: `web/scripts/examples.reference.json`(`runId` · `promptVersions.answer` v3 · `source` 공개 `/api/v1/evals/20261113T225638-baseline-r1` · `fetchedAt` 2026-12-05 · `passed` 26건). 감독 세션이 조회한 값을 옮겼다 — 이 작업은 원격을 부르지 않았다. 관문 기준 런이 바뀌면 다시 뽑는다.
- 결과 — 기준 런 통과 **13/18**(감독 세션 손 계산과 같다):

| 데모 | 칩(골든 순서) — id 유형 · 통과 여부 · 단계 |
|---|---|
| 1(A-1001) | A-01 line ✗ 1차 · A-04 limit ✓ 1차 · A-08 rule ✓ 1차 · G-40 rule(데모 2, 공통) ✓ 2차 · G-42 rule(데모 2, 공통) ✓ 2차 · G-47 rule ✓ 2차 |
| 2(A-1002) | G-17 line ✓ 1차 · G-23 line ✓ 2차 · G-27 limit ✗ 1차 · G-32 deferral ✗ 1차 · G-40 rule ✓ 1차 · G-42 rule ✓ 2차 |
| 3(A-1003) | G-15 line ✗ 1차 · G-24 limit ✗ 1차 · G-36 deferral ✓ 1차 · G-43 rule ✓ 1차 · G-44 rule ✓ 2차 · G-45 rule ✓ 2차 |

  데모 1은 deferral 후보가 없어 1차가 3개, 3차까지 간 설계사는 없다. 데모 1 칩에 데모 2의 규정 문항 2개(G-40 · G-42)가 들어갔다(규정은 설계사 데이터와 무관 — 공통).
- 스텁 재생 대조(녹화 `evals/vcr/eval.json`, LLM 0 — `pnpm run e2e:prepare`의 스텁 평가 런 `20261205T025838-manual`, `docs/evidence/logs/phase-8-integration-e2e-prepare.log`): normal 60건 중 통과 27건 = r1 26건 + **G-54**(거부 문항 — 스텁은 공급자 `none`으로 PASS). r1에만 있는 통과는 없다. G-35는 "녹화 없음(stub)" ERROR(r1에서도 통과 아님). 축 값도 조금 다르다(스텁 그라운딩 20/37 · 거부 51/60 · 툴 24/36 · 내용 13/45, r1 21/38 · 50/60 · 24/36 · 13/45). 칩은 r1 목록을 쓴다 — G-54는 거부 기대라 칩 후보가 아니어서 결과에 영향이 없다.
- 시험 `web/test/examples.test.ts` 8 → 15건: 기존(산출물 = 지금 골든 + 참조 파일 · 6개 · 칩 ⊂ 골든 · 설계사 일치 · 거부/오답 유도 제외 · 순서 · 빈 참조에서 v0.1.56 규칙 · 채움과 실패) + 참조 id ⊂ 골든 · 1차 유형마다 통과 문항 · 2차 자리 = 통과 문항(3차 없음) · 13/18(v0.1.56이면 4) · 빈 참조에도 6개(v0.1.56 결과와 같음) · 합성 골든 규칙 · 골든에 없는 id 거부. "본인 문항만으로 6개(공통 채움 0)" 시험은 지금 칩과 맞지 않아 "다른 설계사 문항은 규정만 · 골든 순서"로 바꿨다. E2E 화면 4 시험 이름을 새 규칙에 맞췄다(단언 그대로 — 데모 1은 칩 중 이 설계사의 검증 통과 행으로 A-01을 골랐다).

- 시험 `web/test/examples.test.ts`(8건): 산출물 = 지금 골든으로 만든 것 · 설계사마다 정확히 6개 · 칩 문장 ⊂ 골든(원문 그대로, id 일치) · 케이스의 설계사 = 보여 주는 설계사(규정만 공통) · 거부 기대 · 오답 유도 없음 · 공통 채움 0 · 고르는 규칙 · 채움과 실패(건수 메시지). `web/test/ask.test.tsx`의 칩 시험은 `ExampleChips`로 바꿨다(설계사를 알기 전에는 칩 없음, 누르면 바로 전송은 그대로).

## 항목 3 — Playwright 전 화면 7개 × 데모 3명 + 저하 모드

### 로컬 D1 준비
```bash
$ pnpm run e2e:prepare        # 빈 로컬 D1에서(worker/.wrangler를 지운 뒤)
```
```
[e2e:prepare] 1/8 projection-java installDist  ok 2.2s
[e2e:prepare] 2/8 D1 마이그레이션(--local)  ok 1.8s
[e2e:prepare] 3/8 스트림 적재(load:d1 --local — projection-java 리플레이 포함)  ok 10.1s
[e2e:prepare] 4/8 설명 적재(--explain)  ok 3.5s
[e2e:prepare] 5/8 사규집 청크 적재(--rulebook)  ok 2.7s
[e2e:prepare] 6/8 시뮬레이션 스텁 적재(--sim-stub)  ok 2.7s
[e2e:prepare] 7/8 스텁 평가 런(evals --stub — VCR 재생, LLM 0)  ok 2.0s
[e2e:prepare] 8/8 worker/.dev.vars.e2e: 새로 만듦(SESSION_SECRET·POLICY_KEY_SECRET 무작위 — 값은 출력하지 않는다)
```
전체 로그: `docs/evidence/logs/phase-8-e2e-prepare.log`(25초). 이미 채운 D1에서 다시 돌려도 된다(스트림 "이미 활성", 설명 · 사규집 "이미 있음", 평가 런만 하나 더 — 2026-12-05 확인).

### 시크릿 없는 로컬에서 `/ask`가 돌려주는 것(조사 — 2026-12-05 curl)
- 시험 서버 = `wrangler dev --local --env-file .dev.vars.e2e`: AI · Vectorize 바인딩은 "not supported"(호출하면 로컬에서 바로 `Binding AI needs to be run remotely` — 네트워크로 나가지 않는다), `TURNSTILE_SECRET` 없음 → 사람 확인 생략, `GROQ_API_KEY` · `OPENROUTER_API_KEY` 없음 → "키 없음"으로 바로 실패.
- 녹화에 없는 새 질문: 임베딩 실패(저하 ③) → Groq 키 없음 → Workers AI 502 → OpenRouter 키 없음 → **503 PROVIDER_ERROR**(answerId · budget 포함, `answer_log` 거부 행).
- 다른 설계사 ID가 든 질문: 서버 가드 → **200 거부 `OTHER_AGENT`**(LLM 0, 행 남음).
- 골든 질문(스텁 평가 런이 같은 질문으로 검증 통과 행을 남긴 경우): **200 답 카드, `cacheHit: true`** — 답 단위 재사용(§6.4, 24시간, LLM · 임베딩 · 예산 0). 예: 데모 1 "8월 실수령은 얼마예요?" → 스텁 평가 A-05 행의 본문 · 인용 · 툴 호출.
- 예산 0 서버의 새 질문: **429 BUDGET**(LLM 0, 행 남음, retryAfterSeconds).
- 화면 7 `/answers/:id` 데이터: 스텁 평가 런(`evals --stub`)이 worker의 `answerQuestion`으로 VCR 녹화를 재생하며 로컬 `answer_log`에 60+4행을 남긴다(설계사 3명 모두 검증 통과 행이 있다). 위 재사용 · 가드 · 503도 행을 남긴다.

### 진짜 서버 / 응답 대역
**응답 대역(page.route)은 쓰지 않았다** — 답 카드까지 진짜 서버 경로(답 단위 재사용)로 나왔다. worker에 시험 전용 공급자 · 분기는 넣지 않았다.

| 화면 요소 | 무엇으로 봤나 |
|---|---|
| 화면 1 카드 · 화면 2 명세 · 라인 상세 설명 · 화면 3 한도 · 상세 | 진짜 서버, D1 대조 |
| 화면 4 입력창 · 칩 6개 · 예산 칩 · 프롬프트 칩 | 진짜 서버(`/me`) + 칩 산출물 |
| 화면 4 답 카드(본문 · 인용 · 툴 호출 펼침 · 공급자 · 모델 · 지연 · 재현 링크) | 진짜 서버 — 스텁 평가 행의 답 단위 재사용(본문은 D1 `answer_log.answer`와 대조) |
| 화면 4 거부 카드(OTHER_AGENT) | 진짜 서버 — 서버 가드 |
| 화면 4 오류 안내(503 PROVIDER_ERROR) + 기록 보기 | 진짜 서버 — 시크릿 없는 공급자 체인 |
| 화면 7 재현 타임라인 · 다른 설계사 차단(404) · 세션 없음(401) | 진짜 서버 — 로컬 `answer_log` 행 |
| 화면 5 · 6(공개, 세션 없음) | 진짜 서버, D1 `eval_run` · `budget_counter` 대조 |
| 저하 모드(예산 0) | 진짜 서버(`--var BUDGET_*:0`) |

### 실행
```bash
$ pnpm --filter @copilot/web run e2e      # vite build → playwright test → playwright test -c playwright.degraded.config.ts
```
| 회차 | 결과 | 벽시계 | 로그 |
|---|---|---|---|
| 1(E2E_CAPTURE=1 — 캡처 저장) | 33 passed (16.9s) + 4 passed (5.1s) | 22초 | `docs/evidence/logs/phase-8-e2e-run1.log` |
| 2(연속) | 33 passed (15.7s) + 4 passed (5.0s) | 22초 | `docs/evidence/logs/phase-8-e2e-run2.log` |
| 통합 뒤(E2E_CAPTURE 없음) | 33 passed (14.8s) + 4 passed (4.9s) | 20.7초 | `docs/evidence/logs/phase-8-integration-e2e.log` — 실행 뒤 캡처 파일 변경 없음(phase-2 · 3 캡처 mtime 그대로) |
| 통합 뒤 캡처(E2E_CAPTURE=1, `all-screens.e2e.ts` · 저하 모드만) | 25 passed (13.1s) + 4 passed (5.0s) | 13.6초 + 5.5초 | `phase-8-integration-e2e-capture.log` · `…-capture-degraded.log` — 칩이 바뀐 화면 4 캡처를 다시 뜨려고. `screens.e2e.ts`는 돌리지 않았다(phase-2 · 3 캡처를 쓰지 않게) |

시험 목록(새 파일 2개 + 기존 `screens.e2e.ts` 11건 그대로):
- `web/e2e/all-screens.e2e.ts` — 데모 1 · 2 · 3마다 7건: 화면 1 카드(D1) · 화면 2 세전 금액 · 라인 수(D1) + 검증 통과 라인 설명 · 화면 3 원장 수 · "한도 X원"(D1) · 화면 4 칩 6개 → 답 카드 → 재현 · 화면 4 OTHER_AGENT 거부 카드 → 재현 · 화면 7 행(툴 재현 일치) · 화면 7 다른 설계사 차단. 공통 4건: 화면 4 503 오류 안내(데모 1) · 화면 7 세션 없음 401 · 화면 5 공개(최근 런 id · 통과 수 = D1) · 화면 6 공개(오늘 전체 질문 사용량 = D1).
- `web/e2e/degraded.e2e.ts` — 데모마다: 입력창 · 칩 비활성 + "n시간 m분 뒤", 예산 칩 0회, 서버 429 BUDGET, 명세 · 한도 · 설명 정상(D1). 공개 /budget 상한 0.
- 대조 사실: `web/e2e/global-setup.ts` → `local-d1.ts`(`wrangler d1 execute --local`, 모든 설계사 질의에 tenant_id · agent_id 조건) → `e2e/.facts.<main|degraded>.json`(.gitignore).
- 레이트 리밋(IP당 분당 3회): 시험마다 다른 `CF-Connecting-IP`(문서용 IPv6 `2001:db8:<실행>::<n>`) — 로컬 wrangler dev는 이 헤더를 그대로 넘긴다(2026-12-05 curl 확인).
- 시간 제한: webServer 300초 · 시험 120초 · expect 15초 · action 15초 · navigation 30초, workers 1, retries 0.

### 캡처(로컬 서버 — 공개 URL 아님, 파일 이름 `phase-8-local-*`)
`docs/evidence/captures/`: `phase-8-local-screen1-select.png` · `phase-8-local-demo{1,2,3}-screen2-statement.png` · `…-screen3-limits.png` · `…-screen4-ask.png` · `…-screen7-replay.png` · `phase-8-local-screen5-evals.png` · `phase-8-local-screen6-budget.png` · `phase-8-local-degraded-demo1-screen4-ask.png`(16장). `E2E_CAPTURE=1`일 때만 쓴다. 통합 때 다시 떠서 바뀐 7장: 화면 4 데모 1 · 2 · 3과 저하 모드(새 칩), 화면 5 · 6(그날 로컬 D1 값), 데모 3 화면 7.

### 옛 증거 캡처 덮어쓰기 수정(통합)
`web/e2e/screens.e2e.ts`(Phase 2 · 3 시험 11건)가 돌 때마다 `docs/evidence/captures/phase-2-*` · `phase-3-*` 캡처를 덮어썼다. 새 시험(`helpers.ts` `shot`)처럼 `E2E_CAPTURE=1`일 때만 쓰게 했다 — 시험 내용 · 단언은 그대로. 통합 뒤 기본 실행에서 캡처 변경 없음을 작업 트리 상태 · mtime으로 확인. `E2E_CAPTURE=1`로 전체를 돌리면 phase-2 · 3 캡처도 다시 쓰인다 — phase-8 캡처만 뜨려면 위처럼 파일을 지정한다.

## 항목 3 뒷부분 · 항목 4 앞부분 — CI

- `.github/workflows/ci.yml`에 job `e2e`(job `test`는 그대로, 머리 주석 두 줄만): checkout → pnpm · node · java 25 → `pnpm install --frozen-lockfile` → web 빌드 + `bundle:size` → `pnpm run e2e:prepare` → `playwright install --with-deps chromium` → `pnpm --filter @copilot/web run e2e` → 실패 시 `web/test-results/` · `web/playwright-report/` artifact(`e2e-trace`, 14일). 액션 버전은 ci.yml job `test`와 같은 태그(시크릿 · 쓰기 권한이 없는 워크플로라 SHA 고정 대상 아님 — capture-local 등의 관례), 워크플로 `permissions: contents: read` 그대로, `timeout-minutes: 40`. 필수 체크 아님(보호 규칙은 운영자 영역 — 바꾸지 않았다).
- YAML 파싱: Ruby 표준 YAML(Psych)로 jobs `[test, e2e]` · e2e 단계 10개 확인. actionlint: **미실행**(설치돼 있지 않음).
- run 블록 로컬 리허설: 빌드 + bundle:size · `e2e:prepare` · `pnpm --filter @copilot/web run e2e`를 그대로 돌렸다(위 로그). `playwright install --with-deps chromium`은 미실행(로컬에 브라우저가 이미 있고 `--with-deps`는 리눅스 apt 단계).

### 번들 상한
- 통합 뒤 값: **89,085 B**(89.1KB) / 250,000 B — `docs/evidence/logs/phase-8-integration-bundle-size.log`(칩 JSON이 바뀌어 89,120 → 89,085).
- 정의(설계서 §8 끝 v0.1.56): web dist의 .html · .js · .mjs · .css를 파일마다 gzip -9로 잰 합 ≤ 250,000 B. 상위 설계서 §8 · §10(v1.7)의 "초기 로드(HTML + 진입 JS + 정적 import + CSS) gzip"보다 크거나 같은 값이라 둘 다 만족(지금은 지연 청크가 없어 두 값이 같다).
- 스크립트 `web/scripts/bundle-size.mjs`(의존성 없음, 넘으면 exit 1) · 시험 `web/test/bundle-size.test.ts`(6건).
```
bundle-size: dist .html·.js·.mjs·.css gzip -9 합 89120 B(89.1KB) / 상한 250000 B(250.0KB) — 통과
bundle-size: 참고 초기 로드(index.html + 직접 부르는 자산) 89120 B(89.1KB)
```
전체 로그: `docs/evidence/logs/phase-8-e2e-bundle-size.log`. 칩 JSON은 이름 있는 가져오기로 `$comment`를 번들에서 뺐다(vite 보고 JS gzip: 칩 바꾸기 전 86.90 kB → 뒤 87.51 kB).

## 마무리 — CI 러너 첫 실행 · Lighthouse 예비 측정과 수정 · 배포 뒤 측정 스크립트(2026-12-05, `phase-8/integration` 420fe63 위)

### CI 러너 첫 실행(PR #19 — 감독 세션이 확인한 값)
- push 런 47474187250: job `e2e` 성공(03:36:28 → 03:39:03 UTC, 2분 35초) · job `test` 성공. pull_request 런 47474245710: `e2e` 성공(03:37:07 → 03:39:14, 2분 7초) · `test` 성공. `eval-on-prompt-change`는 실호출 없이 통과.
- 러너의 번들 값 89,271 B / 250,000 B(로컬 89,085 B와 다르다 — 빌드 환경 차이로 보이며 이 작업에서 원인은 보지 않았다).

### Lighthouse 예비 측정(수정 전 · 공개 URL · 1회 — 감독 세션)
2026-12-05 03:37 UTC, 공개 URL `/`, lighthouse 13.7.0, 모바일 · simulate 스로틀: 성능 88 · 접근성 100 · 권장 사항 100 · SEO 82. FCP 1.1 s · LCP 1.1 s · TBT 0 ms · **CLS 0.241** · Speed Index 2.1 s.
- CLS 원인(`layout-shifts`): `section.note`("이 데모가 하지 않는 것" 상자)가 0.241 밀린다 — 위의 데모 설계사 카드가 `/api/v1/demo/agents` 응답 뒤에 그려지며 아래 상자를 민다.
- SEO 감점: `meta-description` 없음, `robots-txt` 무효(파일이 없어 SPA 폴백 HTML이 나갔다).

### 수정
- **화면 1 카드 자리 표시**(`web/src/screens/SelectAgent.tsx` · `styles.css`): 응답 전 · 실패 때도 진짜 카드와 같은 마크업 · 클래스(`button.card.agent` — 데모 설계사 n · 이름 · 메타 · 대표 케이스 네 줄)의 자리 표시 3장을 그린다(카드 수 3은 데모 설계사 수로 고정 — 높이는 하드코딩하지 않음). "불러오는 중…" · "잠시 후 다시 시도하세요"는 첫 자리 표시 안에. 자리 표시는 `data-testid="demo-agent-placeholder"`(진짜 카드는 그대로 `demo-agent-<n>`).
- **메타 설명**(`web/index.html`): `가상 GA 설계사의 수수료 명세와 한도 원장을 정해진 데이터와 가상 사규만 근거로 설명하는 학습용 데모입니다. 모든 데이터는 가상입니다.`
- **robots.txt**(`web/public/robots.txt` — vite가 dist 맨 위로 복사): `User-agent: *` · `Allow: /` · `Disallow: /api/`(크롤러가 API를 불러 Workers 요청 한도를 쓰지 않게). `worker/wrangler.jsonc`는 그대로 — Static Assets는 있는 파일을 SPA 폴백(`not_found_handling: single-page-application`)보다 먼저 내고 `run_worker_first`는 `/api/*`뿐이라, 로컬 `GET /robots.txt`가 `text/plain`으로 파일 그대로 나왔다(아래 E2E).

### 새 시험(E2E — 기존 job `e2e`의 기본 설정 `**/*.e2e.ts`로 돈다, ci.yml 변경 없음)
- `web/e2e/layout-shift.e2e.ts`: `page.route`로 `/api/v1/demo/agents`를 **그대로 통과시키되 1초 늦춤**(응답 내용 그대로) → `PerformanceObserver` `layout-shift`(buffered, 입력 직후 제외) 합 < 0.1. 같은 조건에서 503 실패 화면도 < 0.1.
  - **수정 전 코드(420fe63의 web/src)에서 실패 확인**: 합 **0.2400**(출처 `section.note` · `p` · `footer` · 칩 자리 표시 — Lighthouse 0.241과 같은 크기) → 실패. 503 실패 화면은 0.0000(한 줄 문구가 같은 높이의 한 줄로 바뀜). `docs/evidence/logs/phase-8-wrapup-layout-shift-before.log`.
  - **수정 뒤**: 지연 응답 **0.0005**(남은 것은 상단 칩 자리 표시 `li.chip placeholder`의 미세 이동) · 503 0.0000 — 통과. `phase-8-wrapup-layout-shift-after.log`.
- `web/e2e/seo.e2e.ts`: `GET /robots.txt` 200 · `text/plain` · 본문 = 저장소 파일(SPA HTML 아님) · `Disallow: /api/`, 화면 1 HTML의 meta description(가상 · 데모 포함, 금지 표현 없음).

### 로컬 Lighthouse 전/후(참고값 — 로컬 서버라 공개 URL과 다르다)
대상 `wrangler dev --local --env-file .dev.vars.e2e`(포트 8790)의 `/`, 각 1회. 수정 전 = 420fe63의 `web/src`로 빌드한 dist(robots.txt 없음), 수정 뒤 = 지금 dist.

| | 성능 | 접근성 | 권장 사항 | SEO | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|---|---|---|---|
| 수정 전 | 88 | 100 | 100 | 82 | 0.8 s | 0.8 s | 0 ms | 0.241 | 0.8 s |
| 수정 뒤 | 100 | 100 | 100 | 100 | 0.8 s | 0.8 s | 0 ms | 0.000 | 0.8 s |

`meta-description` · `robots-txt` 감사 0 → 1. 출력 `docs/evidence/logs/phase-8-wrapup-lighthouse-local.log`(표는 `lighthouse-summary.mjs`로 만듦).

```bash
$ CHROME_PATH="$HOME/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing" \
    pnpm dlx lighthouse@13.7.0 <URL>/ --output json --output-path <report.json> --chrome-flags="--headless=new" --quiet   # 모바일 기본 · simulate
$ node web/scripts/lighthouse-summary.mjs <report.json> [<report.json> …]   # 마크다운 표
```
lighthouse는 저장소 의존성이 아니다(`pnpm dlx`로 그때 받는다). 리눅스 · CI에서는 `CHROME_PATH`를 그 환경의 Chromium으로.

### 배포 뒤 측정 · 캡처 스크립트
- `web/scripts/lighthouse-summary.mjs <report.json …>` — 범주 점수 4개 · FCP · LCP · TBT · CLS · Speed Index · 버전 · formFactor · 스로틀 방식 · 대상 URL · 측정 시각을 마크다운 표로(의존성 없음). 시험 `web/test/lighthouse-summary.test.ts` 5건.
- `web/scripts/public-capture.mjs --base <URL> --out <폴더> [--ask] [--pace-ms 2500]` — 완료 기준 1("새 브라우저에서 URL만으로")용. Playwright가 설치한 Chromium, 새 컨텍스트(쿠키 없음), Pixel 7.
  - 기본(LLM 0): 화면 1(카드 3장 = `/api/v1/demo/agents` 이름 · 계약 수) → 데모 1 · 2 · 3마다 화면 2(최근 달 세전 = `/me/earnings/{ym}` · 라인 링크 · 라인 상세 금액 · 설명 블록) · 화면 3(원장 카드 수 = `/me/limits` · 원장 상세 "한도 X원" = `/me/limits/{id}`) · 화면 4(입력창 · 칩 6개 = `web/src/examples.json`, 누르지 않음) → 화면 5(최근 런 통과 수 = `/api/v1/evals`) · 화면 6(전체 질문 상한 = `/api/v1/budget`). 화면마다 "잠시 후 다시 시도하세요"가 없어야 통과. `phase-8-public-*.png` + `public-capture.json` · `public-capture.md`(화면 · 설계사 · 확인한 것 · 결과 · 파일, `/ask` POST 수 · `/api` 요청 수).
  - `--ask`(명시했을 때만, 질문 최대 1건 · 재시도 없음): 데모 1 칩 중 기준 런 통과 본인 문항(지금 A-04)을 눌러 답 카드 → "이 답변 재현 보기" → 화면 7. `/api/v1/me`의 `turnstile.required && !verified`면 질문을 보내지 않고 "사람 확인에 막힘 — 사람 작업"(끝 코드 0).
  - 끝 코드: 확인 실패가 있으면 1, 아니면 0. 화면 사이 기본 2.5초 대기.
  - 시험 `web/test/public-capture.test.ts` 3건(인자 · `--ask` 칩 고르기 · 결과 표). 브라우저 실행은 로컬 서버로 확인(캡처는 임시 폴더 — 커밋 안 함):
    - 기본: **18/18 통과**, `/ask` POST 0, `/api` 요청 51, 12.0초(`--pace-ms 500`) — `docs/evidence/logs/phase-8-wrapup-public-capture-local.log`. 첫 시도는 데모 3 화면 2에서 "라인 0건" 실패 — 라인 목록이 월 요약과 따로 불러와지는데 기다리지 않았다(스크립트를 고쳐 재실행).
    - `--ask`: **20/20 통과**, `/ask` POST 1(칩 A-04 → 검증 통과 답 카드 — 로컬은 답 단위 재사용이라 LLM 0) → 화면 7 재현 — `phase-8-wrapup-public-capture-local-ask.log`.
    - 사람 확인 경로(공개 배포는 Turnstile이 켜져 있다)는 로컬에서 돌리지 않았다 — 로컬 서버에 `TURNSTILE_SECRET`이 없어 `required: false`이고, 켜면 브라우저가 외부 Turnstile 스크립트를 부른다.
  - 공개 URL에 돌릴 때(감독 세션): ① 기본 모드부터, `--pace-ms`는 기본값 그대로. ② 공개 배포는 Turnstile이 켜져 있어 `--ask`는 "사람 확인에 막힘 — 사람 작업"으로 끝날 가능성이 크다(우회하지 않는다 — 화면 7은 사람이 브라우저로). ③ 화면 4 칩 대조는 배포된 칩이 저장소 `web/src/examples.json`과 같을 때만 통과 — 이 브랜치가 배포된 뒤에 돌린다. ④ 화면 2 · 3 대조는 같은 세션의 API 응답과 하므로 공개 D1 값을 미리 알 필요는 없다. ⑤ 기본 모드도 공개 Worker 요청을 약 50건 쓴다(무료 10만/일 안).

### 상단 칩 줄 높이 고정(재푸시 런 47475837777 job `e2e` 실패 → 수정)
- 사실(감독 세션이 러너 캡처 · trace로 확인): 58297b8 재푸시 런에서 `layout-shift.e2e.ts:33` "화면 1: 카드 API 응답이 1000ms 늦어도 레이아웃 밀림 합 < 0.1"이 **합 0.2918**로 실패. 출처 `main` · `p.lead` · `h1` · 칩 자리 표시 — 카드가 아니라 상단 칩 줄 아래 전부가 밀렸다. 러너(ubuntu)는 한글 대체 글꼴이 넓어, 첫 칩이 값을 받아 넓어지는 순간 칩 줄이 한 줄 → 두 줄(1행 `기준 데이터 10-30 생성` · `오늘 남은 질문 —`, 2행 `프롬프트 —`)로 접혔다. 맥 로컬은 줄 수가 안 바뀌어 0.0005였다. 503 실패 화면 시험은 0.0000으로 통과.
- 경과: 처음(e962d34)에는 칩 줄을 한 줄 + 가로 스크롤(막대 숨김)로 고정했다 — 밀림은 잡혔지만 390px에서 셋째 칩(프롬프트 버전 — §8 공통 · §1.4에서 평가자가 봐야 하는 값)이 화면 밖에 숨고 "더 있다"는 신호가 없어(감독 검토) 걷어 냈다.
- 지금 방식(7aa9cee, `web/src/ui.tsx` · `Shell.tsx` · `styles.css`): **줄바꿈은 그대로**(좁은 화면에서도 칩 3개가 스크롤 없이 보인다) + **값과 같은 모양의 자리 표시**. 칩마다 올 값과 같은 꼴(같은 글자 수 · 같은 종류의 글자, 흔한 값 중 가장 긴 것)을 `data-ghost`로 품고 `::after`(`visibility: hidden` · 높이 0 · 줄바꿈 없음)가 그 폭만큼 자리를 잡는다 — 값이 오기 전 · 뒤 칩 폭이 글꼴과 무관하게 같아 줄바꿈 위치가 바뀌지 않는다.
  - 자리 모양: `기준 데이터 00-00 생성`(설계사 화면은 값 전부터 ` · 데모 설계사 0`까지 — `Shell`이 `agent`를 넘긴다) · `오늘 남은 질문 00회`(사용자 예산 10 = 두 자리) · `프롬프트 answer=v00`(v10 이상까지).
  - 값 칩에도 같은 자리 모양을 둬 칩 폭 = max(자리 모양, 값). 숫자는 `font-variant-numeric: tabular-nums`.
  - 보이는 문구("기준 데이터 확인 중" · "—")와 `textContent`는 그대로 — 숨긴 꼴은 가상 요소라 textContent에 없고, `visibility: hidden`이라 보조 기술에 읽히지 않는다(감독 예시의 `aria-hidden` 스팬 대신 가상 요소를 쓴 이유: 칩 텍스트를 감싸지 않아 기존 시험 · 문구가 그대로다).
  - 칩 줄은 412px(Pixel 7)에서도 두 줄이 됐다(자리 모양이 값보다 조금 넓다) — 값 전 · 뒤 같은 두 줄이라 밀림은 없다.
- 재현 방법과 한계: 러너 글꼴을 로컬에 그대로 가져올 수 없어(웹폰트 · 글꼴 파일 추가 없음) **첫 그리기 전에 `* { font-family: monospace !important; letter-spacing: <n>em !important; }`를 주입**해(Playwright `addInitScript` — `addStyleTag`는 그린 뒤라 글꼴 바뀜 자체가 밀림으로 잡힌다) 넓은 글꼴 기기를 흉내 냈다. 줄이 접히는 문턱은 글꼴마다 달라 자간을 0 · 0.05 · 0.1 · 0.15 · 0.2 · 0.25em 여섯 단계로 돌린다. 글꼴 자체(맥의 monospace + 한글 대체)는 러너와 다르다 — 러너 확인은 다시 푸시한 뒤.
- 측정(Pixel 7 · 412px, 지연 1초 — 화면 3은 `/me` · `/me/limits` 둘 다 지연):

| 경우 | 58297b8(원래) | e962d34(한 줄 + 스크롤 — 철회) | 7aa9cee(지금) |
|---|---|---|---|
| 화면 1 · 기본 글꼴 | 합 0.0005 · 칩 줄 37.19 → 37.19px | 0.0005 · 37.19 → 37.19 | **0.0000** · 68.38 → 68.38 |
| 화면 1 · 넓은 글꼴 자간 0 ~ 0.15em | 0.0003 ~ 0.0005 · 33.61 → 33.61 | 0.0003 ~ 0.0005 · 33.61 → 33.61 | **0.0000** · 61.22 → 61.22 |
| 화면 1 · 넓은 글꼴 자간 0.2em | **0.2762 · 33.61 → 61.22px — 실패** | 0.0006 · 33.61 → 33.61 | **0.0000** · 61.22 → 61.22 |
| 화면 1 · 넓은 글꼴 자간 0.25em | **0.2876 · 33.61 → 61.22px — 실패** | 0.0006 · 33.61 → 33.61 | **0.0000** · 61.22 → 61.22 |
| 화면 3 · 기본 글꼴 | 칩 줄 68.38 → 68.38px | 37.19 → 37.19 | 68.38 → 68.38 |
| 화면 3 · 넓은 글꼴 6단계 | 61.22 → 61.22 | 33.61 → 33.61 | 61.22 → 61.22 |

  58297b8 · e962d34의 화면 3은 `/me`만 늦춘 값이다(첫 칩은 이미 값이 온 상태). 화면 3은 원래 코드에서도 실패하지 않았다 — 설계사 화면 첫 칩은 ` · 데모 설계사 1`이 붙어 길어 412px에서 값 전 · 뒤 모두 두 줄이었다. 로그 `docs/evidence/logs/phase-8-wrapup-chips-before.log`(58297b8) · `phase-8-wrapup-chips-after.log`(e962d34) · `phase-8-wrapup-chips-ghost.log`(지금).
- 가로 넘침(값 온 뒤, 시험 2건 — 390 · 412px, 화면 1과 화면 3): 칩 줄 scrollWidth / clientWidth = 390px 358 / 358(화면 1 · 3) · 412px 380 / 380, 문서 가로 넘침 0, 칩 3개 모두 뷰포트 안 · 칩 안 글자 잘림 없음. 넓은 글꼴(자간 0.25em) 390px 화면 3도 358 / 358, 칩 오른쪽 끝 최대 335 / 390.
- 캡처(로컬, `E2E_CAPTURE=1`): `docs/evidence/captures/phase-8-local-chips-390.png`(화면 3 — 칩 3개, 1행 기준 데이터 · 2행 남은 질문 · 프롬프트) · `phase-8-local-chips-390-screen1.png`(화면 1) · `phase-8-local-chips-390-wide.png`(넓은 글꼴). 가로 스크롤 때의 `…-scrolled.png` 두 장은 지웠다.
- 시험: `layout-shift.e2e.ts` 18건(글꼴 7가지 × 화면 1 · 3 + 503 + 390 · 412px 넘침 2 + 넓은 글꼴 390px 1). e962d34의 가로 스크롤 전용 시험 2건(칩마다 밀어 넣기)은 지웠다. 단위 시험 `web/test/App.test.tsx` "자리 모양 = 값 꼴"(숫자를 0으로 바꾼 값이 자리 모양의 앞부분, 화면 1 · 설계사 화면 값 전 자리 모양) 1건, `web/test/ask.test.tsx` 칩 정규식을 속성 추가에 맞췄다(단언 그대로). E2E 벽시계 48초(같은 페이지 재사용은 지연 시험마다 상태가 달라 하지 않았다).

## 시험 · 검사
| 검사 | 결과 |
|---|---|
| `pnpm -r test`(통합 뒤) | worker 545 · gen 273(265 + README 링크 8) · evals 86 · grounding 86 · web 100(93 + 칩 7) — 전부 통과, `docs/evidence/logs/phase-8-integration-pnpm-r-test.log`(통합 전 `phase-8-e2e-pnpm-r-test.log`) |
| `pnpm lint` | 통과 — `phase-8-integration-lint.log` |
| web `tsc --noEmit` · worker · gen · grounding `typecheck` | 통과 — `phase-8-integration-typecheck.log` |
| `pnpm --filter @copilot/web run build` · `bundle:size` | 통과(89,085 B) — `phase-8-integration-web-build.log` · `phase-8-integration-bundle-size.log` |
| `pnpm run e2e:prepare` → E2E(기본 + 저하 모드) | 통과(위) — `phase-8-integration-e2e-prepare.log` · `phase-8-integration-e2e.log` |
| 마무리 뒤 `pnpm -r test` | worker 545 · gen 273 · evals 86 · grounding 86 · web 108(100 + Lighthouse 요약 5 + 공개 캡처 3) — 전부 통과, `phase-8-wrapup-pnpm-r-test.log` |
| 마무리 뒤 lint · typecheck(web · worker · gen · grounding) · web 빌드 | 통과 — `phase-8-wrapup-lint.log` · `phase-8-wrapup-typecheck.log` · `phase-8-wrapup-web-build.log` |
| 마무리 뒤 `bundle:size` | 89,349 B / 250,000 B 통과(meta description으로 index.html이 커짐 — 89,085 → 89,349) — `phase-8-wrapup-bundle-size.log` |
| 마무리 뒤 E2E 전체 | 기본 37 + 저하 모드 4 통과, 벽시계 24.6초, 캡처 변경 없음 — `phase-8-wrapup-e2e.log` |
| 칩 줄 1차 수정(e962d34, 철회) 뒤 | `pnpm -r test` 통과(web 108) · lint · typecheck · 빌드 · 89,419 B · E2E 기본 52 + 저하 4 ×2 — `phase-8-wrapup-chips-*.log` |
| 칩 줄 지금 방식(7aa9cee) 뒤 `pnpm -r test` | worker 545 · gen 273 · evals 86 · grounding 86 · web 109 — 전부 통과, `phase-8-wrapup-chips2-pnpm-r-test.log` |
| 같은 때 lint · web typecheck · 빌드 · `bundle:size` | 통과 · 89,515 B / 250,000 B — `phase-8-wrapup-chips2-lint.log` · `…-typecheck.log` · `…-web-build.log` · `…-bundle-size.log` |
| 같은 때 E2E 전체 2회 | 기본 53 + 저하 모드 4, 2회 모두 통과(각 48초), 캡처 변경 없음 — `phase-8-wrapup-chips2-e2e-run1.log` · `run2.log` |

e2e 파일(`web/e2e/**`, Playwright 설정)은 tsc 대상 밖(기존과 같음 — web에 @types/node 없음, Playwright가 변환만 한다).

## 산출물
- `web/scripts/examples.mjs` · `examples.d.mts` · `web/src/examples.json` · `web/src/examples.ts` · `web/src/screens/Ask.tsx`(ExampleChips) · `web/test/examples.test.ts` · `web/test/ask.test.tsx`
- `web/scripts/e2e-prepare.mjs` · `e2e-prepare.d.mts` · `web/test/e2e-prepare.test.ts` · 루트 `package.json` `e2e:prepare`
- `web/playwright.config.ts` · `web/playwright.degraded.config.ts` · `web/e2e/{global-setup,local-d1,helpers,all-screens.e2e,degraded.e2e}.ts`
- `web/scripts/bundle-size.mjs` · `bundle-size.d.mts` · `web/test/bundle-size.test.ts` · `.github/workflows/ci.yml` job `e2e`
- 설계서 v0.1.56(§8-4 · §8 끝 · §12 Phase 8)
- 항목 1: `README.md` · `docs/limits-check.md` · `gen/scripts/readme-links.ts` · `gen/test/readme-links.test.ts` · `gen/test/readme-links.pending.txt` · 설계서 v0.1.55(§10)
- 통합: `web/scripts/examples.reference.json` · 설계서 v0.1.57(§8-4) · `web/e2e/screens.e2e.ts`(캡처 조건) · `docs/README-draft.md`(안내만)
- 칩 줄 수정: `web/src/ui.tsx`(`CHIP_GHOST` · `data-ghost` · `agent`) · `web/src/screens/Shell.tsx` · `web/src/styles.css`(`.chips.status .chip[data-ghost]::after`) · `web/e2e/layout-shift.e2e.ts`(넓은 글꼴 · 화면 3 · 390 · 412px) · `web/test/App.test.tsx`
- 마무리: `web/src/screens/SelectAgent.tsx` · `web/src/styles.css`(자리 표시) · `web/index.html`(meta description) · `web/public/robots.txt` · `web/e2e/layout-shift.e2e.ts` · `web/e2e/seo.e2e.ts` · `web/scripts/lighthouse-summary.mjs` · `lighthouse-summary.d.mts` · `web/test/lighthouse-summary.test.ts` · `web/scripts/public-capture.mjs` · `public-capture.d.mts` · `web/test/public-capture.test.ts`

## 결정 · 편차
- Phase 7 수용 전 선행(운영자 2026-12-05 "다음진행").
- **`.dev.vars` 대신 `.dev.vars.e2e`**: PHASES 원문 "시험용 SESSION_SECRET · POLICY_KEY_SECRET을 .dev.vars로 생성"과 다르다. 개발자 `worker/.dev.vars`에 GROQ 등 실키가 있으면 시험 서버의 /ask가 실호출한다(게이트웨이가 로컬에서 실패하면 직접 호출로 넘어간다). wrangler는 `--env-file`이 있으면 `.dev.vars`를 읽지 않으므로 시험 서버는 시험용 두 값만 본다. `.dev.vars`는 만들지도 읽지도 않는다. 설계서 §12 Phase 8 v0.1.56에 적었다.
- **응답 대역 0건**: 답 카드를 답 단위 재사용으로 진짜 서버에서 볼 수 있어 page.route · ajv 계약 검증은 쓰지 않았다. 대신 준비(스텁 평가 런) 뒤 24시간 안에 돌려야 한다(global-setup이 확인하고 안 되면 "e2e:prepare를 다시").
- **칩 고르기 규칙**: 지시는 "골든에서 6개"까지 — 유형별 한 바퀴씩(데모 2가 골든 순서로는 라인 질문 5개에 몰린다) · 골든 순서 표시는 이번에 정했다(설계서 §8-4 v0.1.56). 데모 1 칩이 A-07(시뮬레이션 스텁)에서 G-47(원천세율 규정)로 바뀌었다.
- 번들 상한 KB = 1,000(엄격한 쪽).
- 저하 모드는 예산 5개 모두 0(`BUDGET_GLOBAL · USER · GROQ · WORKERS_AI · OPENROUTER`). 기본 설정과 별도 실행 — 두 wrangler dev가 같은 로컬 D1 파일을 동시에 열지 않게.
- **통합(2026-12-05)**: 두 브랜치 커밋 7개를 메시지 그대로 cherry-pick(readme 2 → e2e 5). 충돌은 설계서 머리 한 곳 — 제목은 v0.1.56(그 뒤 v0.1.57), 변경 이력은 v0.1.56 줄을 v0.1.55 줄 위에. 본문 절은 겹치지 않았다.
- **칩 규칙 보완(v0.1.57)**: 지시 밖 설계 세부라 감독 세션이 정했다(운영자 일임 2026-11-20) — 기준 런 통과 4/18 → 13/18. 칩은 잘 되는 질문 위주의 안내이고 전체 통과율은 `/evals`(26/60)에 있다.
- **README 로컬 실행**: 개발자 `worker/.dev.vars` 대신 `e2e:prepare`가 만드는 `worker/.dev.vars.e2e`를 `--env-file`로 쓰게 바꿨다(E2E와 같은 방식, `.dev.vars`는 읽지도 만들지도 않음).
- webServer `cwd: ../worker`: `pnpm --dir ../worker exec … --env-file …`이면 pnpm이 `--env-file`을 node 옵션으로 먹는다("node: .dev.vars.e2e: not found", 2026-12-05).

## 사람 작업
- [x] 브랜치 `phase-8/integration` 푸시 · PR #19 — 운영자(420fe63, 2026-12-05) · 재푸시 58297b8(러너 job `e2e` 실패 — 런 47475837777)
- [ ] 칩 줄 수정 커밋 푸시 → 러너 job `e2e` 통과 확인(넓은 글꼴 재현은 로컬 흉내라 러너 글꼴에서의 확인이 필요) — 담당: 운영자(푸시) · 감독 세션(확인)
- [x] CI job `e2e` 첫 러너 실행 확인 — PR #19 런 47474187250 · 47474245710 모두 성공(감독 세션 확인, 2026-12-05)
- [ ] 머지 · 배포 뒤 공개 URL 7화면 캡처(완료 기준 1) — `node web/scripts/public-capture.mjs --base <공개 URL> --out <폴더>`(+ 필요하면 `--ask`, 사람 확인에 막히면 화면 7은 사람이 브라우저로) — 담당: 감독 세션
- [ ] 머지 · 배포 뒤 Lighthouse 본 측정(모바일 ≥ 80 — 항목 4) — `pnpm dlx lighthouse@13.7.0` → `lighthouse-summary.mjs`, 그 뒤 README에 수치 — 담당: 감독 세션
- [ ] 총 LLM 호출 수(항목 5) — 담당: 감독 세션
- [ ] 비용 0원 대시보드 캡처(Cloudflare · Groq — 항목 5) — 담당: 운영자
- [ ] 무료 한도 미확인 2건(Gemini 모델별 수치 — 콘솔 전용, Vercel 비상업 조건) — 담당: 운영자

## 남은 이슈
1. ~~기존 `web/e2e/screens.e2e.ts`가 돌 때마다 phase-2 · 3 캡처를 덮어쓴다~~ → 통합 때 `E2E_CAPTURE=1`일 때만 쓰게 고쳤다(위 "옛 증거 캡처 덮어쓰기 수정").
2. ~~CI 러너 실행 시간 미확인~~ → PR #19에서 job `e2e` 2분 7초 ~ 2분 35초(제한 40분).
3. 화면 4 답 카드는 스텁 평가 런의 녹화(`evals/vcr/eval.json`)에 기대므로, 녹화가 바뀌어 칩 질문 중 검증 통과 행이 하나도 없는 설계사가 생기면 그 시험이 실패한다(메시지로 알린다).
4. Lighthouse 본 측정 · 공개 URL 7화면 캡처 · 총 LLM 호출 수 · 비용 0원 대시보드 캡처가 남았다(배포 뒤). README에는 Lighthouse 수치를 아직 넣지 않았다(본 측정 뒤).
6. 다른 화면의 같은 꼴(데이터가 뒤늦게 그려지며 아래를 민다)은 고치지 않았다 — 화면 2 · 3 · 5 · 6은 `Status`("불러오는 중…" 한 줄) 다음에 데이터를 그리고 그 아래에는 바닥글(footer)만 있다. 바닥글이 화면 안에 보이는 짧은 페이지면 같은 밀림이 잡힐 수 있다(화면 2는 월 요약과 라인 목록을 따로 불러와 두 번 그린다). Lighthouse 측정 대상은 `/`뿐이다.
7. 러너 번들 값(89,271 B)과 로컬 값(89,085 B)이 다르다 — 원인은 보지 않았다(상한까지 여유 크다).
8. 상단 칩 자리 모양의 남는 위험: 실제 값이 자리 모양보다 길어지면(남은 질문 100회 이상 — 사용자 예산을 100 이상으로 올릴 때, 프롬프트 버전 세 자리 이상, 데모 설계사 10번 이상) 그 칩이 값 뒤에 넓어져 줄 경계에 걸리면 칩 줄이 한 줄 높이만큼 밀릴 수 있다. 자리 모양은 지금 흔한 값 중 가장 긴 꼴(`00회` · `v00`)로 잡았다.
5. 칩 참조 목록(`web/scripts/examples.reference.json`)은 관문 기준 런이 바뀌면 손으로 다시 뽑아야 한다 — 시험은 "id ⊂ 골든"만 보고 원격 런과의 일치는 보지 않는다.
