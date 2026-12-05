# Phase 8 — README·데모 정리·E2E 증거(진행 중)

- 수행일: 2026-12-05(항목 2 · 3 · 4 중 번들 상한, 로컬 브랜치 `phase-8/e2e` — `phase-7/weekly` 끝 `fc679c9`에서)
- 기준 문서: 설계서 v0.1.56 §8(§8-1 · §8-4 칩 · §8 끝 번들 상한) · §1.4 · §12 Phase 8(E2E 실행 방식 v0.1.56 · Playwright CI v0.1.13) · 부록 C, 상위 설계서 §8 · §10(v1.7 번들 상한 정의), PHASES.md Phase 8
- 도구 버전: node v25.5.0, pnpm 10.28.2, wrangler 4.153.0, @playwright/test 1.64.1, openjdk 25.0.5
- 상태: 항목 2(칩) · 항목 3(E2E · CI job) · 항목 4 앞부분(번들 상한 CI) **로컬 완료 — CI 러너에서는 아직 안 돌았다**(푸시 전). 항목 1(README) · 항목 4 뒷부분(Lighthouse) · 항목 5(최종 URL · 비용 증빙)는 이 작업 범위 밖(README·§10은 다른 작업).
- Phase 7 수용 전 선행: 운영자 2026-12-05 "다음진행"(감독 세션의 "Phase 8 선행" 제안에 대한 답) — CLAUDE.md "다음 Phase 코드를 미리 만들지 않는다"의 예외.

## 완료 기준 대조

| # | 완료 기준(PHASES.md 원문) | 결과 | 증거 |
|---|---|---|---|
| 1 | 새 브라우저에서 URL만으로 7개 화면 전부 데이터 표시 | **미확인(공개 URL) — 로컬 서버로만 확인** | 로컬 `wrangler dev --local`에서 7개 화면 × 데모 3명이 D1 값과 맞게 보이는 것은 E2E로 확인(아래 "항목 3"). 공개 URL 캡처는 다른 작업(사람 작업) |
| 2 | E2E 통과 | **통과(로컬) — CI 러너 미확인** | 로컬 2회 연속 통과(기본 33 + 저하 모드 4, 각 벽시계 22초) — `docs/evidence/logs/phase-8-e2e-run1.log` · `run2.log`. CI job `e2e`는 푸시 전이라 한 번도 돌지 않았다 |
| 3 | README의 모든 증거 링크 유효 | 미착수 — 다른 작업(README) | — |

## 항목 2 — 화면 1 카드 · 화면 4 칩

### 화면 1 카드(§8-1)
고친 것 없음 — 이미 §8-1대로였다: 이름 · 등급 · 소속 · 계약 수 · 대표 케이스(`demo_agents.card_label` 그대로, `GET /api/v1/demo/agents`), 서비스 한 줄 설명, "이 데모가 하지 않는 것" 3줄(계산 · 고객 제시 · 실제 규정 판정). E2E가 카드 값을 D1(`demo_agents` · `agent_profile_<slot>`)과 대조한다.

### 화면 4 칩(§8-4 v0.1.56)
전에는 데모 설계사 1의 부록 A 6건이 세 설계사에게 똑같이 보였다(`web/src/examples.ts`에 손으로 적은 목록). 이제 선택한 설계사의 골든 질문 6개.

- 생성: `node web/scripts/examples.mjs`(골든 `evals/cases.jsonl` 읽기만) → `web/src/examples.json`. 화면은 `examplesFor(asOf.demoNo)`로 읽는다(web은 evals를 import하지 않는다).
- 규칙: 거부 기대(`expectRefusal`) · 오답 유도(`misleading`) 제외 → 그 설계사 문항을 유형 line → limit → deferral → rule 순으로 한 바퀴씩 → 모자라면 다른 설계사의 규정 문항(공통) → 그래도 모자라면 실패(지어내지 않음). 보이는 순서는 골든 순서.
- 지금 골든으로는 세 설계사 모두 본인 문항만으로 6개를 채운다(공통 채움 0).

| 데모 | 설계사 | 칩(골든 id) |
|---|---|---|
| 1 | A-1001 | A-01 · A-02 · A-03 · A-05 · A-08 · G-47 |
| 2 | A-1002 | G-13 · G-14 · G-27 · G-28 · G-32 · G-40 |
| 3 | A-1003 | G-15 · G-16 · G-24 · G-26 · G-35 · G-43 |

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

시험 목록(새 파일 2개 + 기존 `screens.e2e.ts` 11건 그대로):
- `web/e2e/all-screens.e2e.ts` — 데모 1 · 2 · 3마다 7건: 화면 1 카드(D1) · 화면 2 세전 금액 · 라인 수(D1) + 검증 통과 라인 설명 · 화면 3 원장 수 · "한도 X원"(D1) · 화면 4 칩 6개 → 답 카드 → 재현 · 화면 4 OTHER_AGENT 거부 카드 → 재현 · 화면 7 행(툴 재현 일치) · 화면 7 다른 설계사 차단. 공통 4건: 화면 4 503 오류 안내(데모 1) · 화면 7 세션 없음 401 · 화면 5 공개(최근 런 id · 통과 수 = D1) · 화면 6 공개(오늘 전체 질문 사용량 = D1).
- `web/e2e/degraded.e2e.ts` — 데모마다: 입력창 · 칩 비활성 + "n시간 m분 뒤", 예산 칩 0회, 서버 429 BUDGET, 명세 · 한도 · 설명 정상(D1). 공개 /budget 상한 0.
- 대조 사실: `web/e2e/global-setup.ts` → `local-d1.ts`(`wrangler d1 execute --local`, 모든 설계사 질의에 tenant_id · agent_id 조건) → `e2e/.facts.<main|degraded>.json`(.gitignore).
- 레이트 리밋(IP당 분당 3회): 시험마다 다른 `CF-Connecting-IP`(문서용 IPv6 `2001:db8:<실행>::<n>`) — 로컬 wrangler dev는 이 헤더를 그대로 넘긴다(2026-12-05 curl 확인).
- 시간 제한: webServer 300초 · 시험 120초 · expect 15초 · action 15초 · navigation 30초, workers 1, retries 0.

### 캡처(로컬 서버 — 공개 URL 아님, 파일 이름 `phase-8-local-*`)
`docs/evidence/captures/`: `phase-8-local-screen1-select.png` · `phase-8-local-demo{1,2,3}-screen2-statement.png` · `…-screen3-limits.png` · `…-screen4-ask.png` · `…-screen7-replay.png` · `phase-8-local-screen5-evals.png` · `phase-8-local-screen6-budget.png` · `phase-8-local-degraded-demo1-screen4-ask.png`(16장). `E2E_CAPTURE=1`일 때만 쓴다.

## 항목 3 뒷부분 · 항목 4 앞부분 — CI

- `.github/workflows/ci.yml`에 job `e2e`(job `test`는 그대로, 머리 주석 두 줄만): checkout → pnpm · node · java 25 → `pnpm install --frozen-lockfile` → web 빌드 + `bundle:size` → `pnpm run e2e:prepare` → `playwright install --with-deps chromium` → `pnpm --filter @copilot/web run e2e` → 실패 시 `web/test-results/` · `web/playwright-report/` artifact(`e2e-trace`, 14일). 액션 버전은 ci.yml job `test`와 같은 태그(시크릿 · 쓰기 권한이 없는 워크플로라 SHA 고정 대상 아님 — capture-local 등의 관례), 워크플로 `permissions: contents: read` 그대로, `timeout-minutes: 40`. 필수 체크 아님(보호 규칙은 운영자 영역 — 바꾸지 않았다).
- YAML 파싱: Ruby 표준 YAML(Psych)로 jobs `[test, e2e]` · e2e 단계 10개 확인. actionlint: **미실행**(설치돼 있지 않음).
- run 블록 로컬 리허설: 빌드 + bundle:size · `e2e:prepare` · `pnpm --filter @copilot/web run e2e`를 그대로 돌렸다(위 로그). `playwright install --with-deps chromium`은 미실행(로컬에 브라우저가 이미 있고 `--with-deps`는 리눅스 apt 단계).

### 번들 상한
- 정의(설계서 §8 끝 v0.1.56): web dist의 .html · .js · .mjs · .css를 파일마다 gzip -9로 잰 합 ≤ 250,000 B. 상위 설계서 §8 · §10(v1.7)의 "초기 로드(HTML + 진입 JS + 정적 import + CSS) gzip"보다 크거나 같은 값이라 둘 다 만족(지금은 지연 청크가 없어 두 값이 같다).
- 스크립트 `web/scripts/bundle-size.mjs`(의존성 없음, 넘으면 exit 1) · 시험 `web/test/bundle-size.test.ts`(6건).
```
bundle-size: dist .html·.js·.mjs·.css gzip -9 합 89120 B(89.1KB) / 상한 250000 B(250.0KB) — 통과
bundle-size: 참고 초기 로드(index.html + 직접 부르는 자산) 89120 B(89.1KB)
```
전체 로그: `docs/evidence/logs/phase-8-e2e-bundle-size.log`. 칩 JSON은 이름 있는 가져오기로 `$comment`를 번들에서 뺐다(vite 보고 JS gzip: 칩 바꾸기 전 86.90 kB → 뒤 87.51 kB).

## 시험 · 검사
| 검사 | 결과 |
|---|---|
| `pnpm -r test` | worker 545 · gen 265 · evals 86 · grounding 86 · web 93(74 → 93) — 전부 통과, `docs/evidence/logs/phase-8-e2e-pnpm-r-test.log` |
| `pnpm lint` | 통과 |
| web `tsc --noEmit` · worker `pnpm run typecheck` | 통과 |
| `pnpm --filter @copilot/web run build` | 통과 |
| E2E 2회 | 통과(위) |

e2e 파일(`web/e2e/**`, Playwright 설정)은 tsc 대상 밖(기존과 같음 — web에 @types/node 없음, Playwright가 변환만 한다).

## 산출물
- `web/scripts/examples.mjs` · `examples.d.mts` · `web/src/examples.json` · `web/src/examples.ts` · `web/src/screens/Ask.tsx`(ExampleChips) · `web/test/examples.test.ts` · `web/test/ask.test.tsx`
- `web/scripts/e2e-prepare.mjs` · `e2e-prepare.d.mts` · `web/test/e2e-prepare.test.ts` · 루트 `package.json` `e2e:prepare`
- `web/playwright.config.ts` · `web/playwright.degraded.config.ts` · `web/e2e/{global-setup,local-d1,helpers,all-screens.e2e,degraded.e2e}.ts`
- `web/scripts/bundle-size.mjs` · `bundle-size.d.mts` · `web/test/bundle-size.test.ts` · `.github/workflows/ci.yml` job `e2e`
- 설계서 v0.1.56(§8-4 · §8 끝 · §12 Phase 8)

## 결정 · 편차
- Phase 7 수용 전 선행(운영자 2026-12-05 "다음진행").
- **`.dev.vars` 대신 `.dev.vars.e2e`**: PHASES 원문 "시험용 SESSION_SECRET · POLICY_KEY_SECRET을 .dev.vars로 생성"과 다르다. 개발자 `worker/.dev.vars`에 GROQ 등 실키가 있으면 시험 서버의 /ask가 실호출한다(게이트웨이가 로컬에서 실패하면 직접 호출로 넘어간다). wrangler는 `--env-file`이 있으면 `.dev.vars`를 읽지 않으므로 시험 서버는 시험용 두 값만 본다. `.dev.vars`는 만들지도 읽지도 않는다. 설계서 §12 Phase 8 v0.1.56에 적었다.
- **응답 대역 0건**: 답 카드를 답 단위 재사용으로 진짜 서버에서 볼 수 있어 page.route · ajv 계약 검증은 쓰지 않았다. 대신 준비(스텁 평가 런) 뒤 24시간 안에 돌려야 한다(global-setup이 확인하고 안 되면 "e2e:prepare를 다시").
- **칩 고르기 규칙**: 지시는 "골든에서 6개"까지 — 유형별 한 바퀴씩(데모 2가 골든 순서로는 라인 질문 5개에 몰린다) · 골든 순서 표시는 이번에 정했다(설계서 §8-4 v0.1.56). 데모 1 칩이 A-07(시뮬레이션 스텁)에서 G-47(원천세율 규정)로 바뀌었다.
- 번들 상한 KB = 1,000(엄격한 쪽).
- 저하 모드는 예산 5개 모두 0(`BUDGET_GLOBAL · USER · GROQ · WORKERS_AI · OPENROUTER`). 기본 설정과 별도 실행 — 두 wrangler dev가 같은 로컬 D1 파일을 동시에 열지 않게.
- webServer `cwd: ../worker`: `pnpm --dir ../worker exec … --env-file …`이면 pnpm이 `--env-file`을 node 옵션으로 먹는다("node: .dev.vars.e2e: not found", 2026-12-05).

## 사람 작업
- [ ] 브랜치 푸시 · PR — 담당: 운영자(이 작업은 푸시하지 않았다)
- [ ] CI job `e2e` 첫 러너 실행 확인(시간 · 통과) — 담당: 운영자(PR 뒤)
- [ ] 공개 URL에서 7개 화면 캡처(완료 기준 1) · Lighthouse 모바일 ≥ 80 캡처(항목 4) — 담당: 운영자
- [ ] README(항목 1) · 최종 URL · 비용 0원 증빙(항목 5) — 다른 작업

## 남은 이슈
1. 기존 `web/e2e/screens.e2e.ts`가 돌 때마다 `docs/evidence/captures/phase-2-*` · `phase-3-*` 캡처 11장을 덮어쓴다(이번 실행 뒤 `git checkout`으로 되돌렸다). 새 시험처럼 `E2E_CAPTURE=1`일 때만 쓰게 할지 — 운영자 판단(기존 시험이라 고치지 않았다).
2. CI 러너 실행 시간 미확인 — 로컬 준비 25초 + E2E 22초. 러너가 7~8배 느리면 수 분, job 제한 40분.
3. 화면 4 답 카드는 스텁 평가 런의 녹화(`evals/vcr/eval.json`)에 기대므로, 녹화가 바뀌어 칩 질문 중 검증 통과 행이 하나도 없는 설계사가 생기면 그 시험이 실패한다(메시지로 알린다).
4. Lighthouse · 공개 URL 캡처 · README는 다른 작업.
