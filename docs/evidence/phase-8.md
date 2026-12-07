# Phase 8 — README·데모 정리·E2E 증거(완료 기준 2 · 3 통과, 1은 사람 작업 대기 — 운영자 판정 대기)

- 수행일: 2026-12-05(항목 1, 로컬 브랜치 `phase-8/readme` · 항목 2 · 3 · 4 중 번들 상한, 로컬 브랜치 `phase-8/e2e` — 둘 다 `phase-7/weekly` 끝 `fc679c9`에서) · 2026-12-05(통합 — 두 브랜치를 main `75ccd3b` 위 `phase-8/integration`으로 cherry-pick, 보완 5가지) · 2026-12-05(마무리 — PR #19 머지 · 배포 뒤 공개 URL 캡처 · Lighthouse 본 측정은 감독 세션이 실행, 증거 정리 · 총 LLM 호출 수 집계는 main `7d7f2f9` 위 로컬 브랜치 `phase-8/final`) · 2026-12-06(주간 본 실행 반영 — 칩 재선정 · 총 호출 수 · README, main `d8e60f7` 위 로컬 브랜치 `phase-7/close`)
- 기준 문서: 설계서 v0.1.59(§8-4 칩 — 60문항 런 전부에서 통과한 문항 먼저) · v0.1.58(§14.0 — DECISIONS 2026-12-04 두 결정 옮김, 본문 규칙 변경 없음) · v0.1.57(§8-4 칩 규칙 보완) · v0.1.56 §8(§8-1 · §8-4 칩 · §8 끝 번들 상한) · §1.4 · §12 Phase 8(E2E 실행 방식 v0.1.56 · Playwright CI v0.1.13) · 부록 C, 상위 설계서 §8 · §10(v1.7 번들 상한 정의), PHASES.md Phase 8
- 도구 버전: node v25.5.0, pnpm 10.28.2, wrangler 4.153.0, @playwright/test 1.64.1, openjdk 25.0.5
- 상태: 항목 1 ~ 4 완료, 항목 5는 총 LLM 호출 수 집계까지(아래 "총 LLM 호출 수 · 비용") — 비용 대시보드 캡처는 사람 작업. PR #19는 세 번 푸시(러너 job `e2e` 실패 1회 → 상단 칩 수정) 뒤 운영자가 머지(2026-12-05 04:23:06 UTC, main `7d7f2f9`) · 배포 · 운영 확인까지 끝났다(아래 "PR #19 경과"). 배포 뒤 공개 URL 캡처 18/18(LLM 호출 0)과 Lighthouse 본 측정(공개 `/` 모바일 3회 모두 100 · 100 · 100 · 100)은 감독 세션이 돌렸다. 화면 4 답 카드 · 화면 7은 공개 배포의 사람 확인(Turnstile) 뒤에만 열려 자동으로 캡처하지 않았다 — 완료 기준 1은 그 두 장(사람 작업)이 남았다. Phase 8 완료 판정은 운영자 몫(판정 대기). 2026-12-06: PR #20 머지 · 배포 뒤 주간 배치 본 실행(`phase-7.md`)을 반영 — 총 LLM 호출 수 25행(94) · 합계 1,501, 예시 칩 재선정(설계서 v0.1.59 — 안정 통과 11/18), README 평가 표에 주간 런 열. 2026-12-07: PR #21 머지 · 배포 뒤 공개 URL 재확인 18/18(새 칩 · `/evals`의 주간 런 미달 표시), 달라진 캡처 8장 교체. 운영자 결정 — 관문값 미달 처리(설계서 v0.1.60) · cron 주석 유지 · 판정 보류(`phase-7.md` "PR #21 경과 · 운영자 결정").
- Phase 7 수용 전 선행: 운영자 2026-12-05 "다음진행"(감독 세션의 "Phase 8 선행" 제안에 대한 답) — CLAUDE.md "다음 Phase 코드를 미리 만들지 않는다"의 예외.

## 완료 기준 대조

| # | 완료 기준(PHASES.md 원문) | 결과 | 증거 |
|---|---|---|---|
| 1 | 새 브라우저에서 URL만으로 7개 화면 전부 데이터 표시 | **부분 — 사람 작업 대기** | 공개 URL에서 새 컨텍스트(쿠키 없음)로 화면 1 · 2 · 3 · 5 · 6과 화면 4의 입력창 · 칩을 확인 — **18/18 통과, LLM 호출 0**(아래 "공개 URL 확인", 캡처 `docs/evidence/captures/phase-8-public-*.png` 18장, 기록 `docs/evidence/logs/phase-8-public-capture.md`). 화면 4의 답 카드와 화면 7(답변 재현)은 공개 배포의 사람 확인(Turnstile, `required: true`) 뒤에만 열려 자동 캡처하지 않았다 — 운영자가 브라우저에서 질문 1건 뒤 두 장 캡처(아래 "사람 작업" ①). 로컬 서버에서는 7개 화면 × 데모 3명을 E2E로 D1과 대조했다(아래 "항목 3") |
| 2 | E2E 통과 | **통과 — 로컬 + CI 러너** | PR #19의 마지막 커밋 53c9115: pull_request 런 47477989500 · push 런 47477984512 job `e2e` 성공 — 기본 53 passed(55.7s) + 저하 모드 4 passed(7.3s), job 2분 16초(감독 세션 확인 — 아래 "PR #19 경과"). 로컬: 같은 시험 기본 53 + 저하 모드 4, 2회 연속 통과 — `docs/evidence/logs/phase-8-wrapup-chips2-e2e-run1.log` · `run2.log`. 중간 재푸시 58297b8은 러너에서 1건 실패(런 47475837777 — 상단 칩 줄바꿈) → 고친 뒤 위 런에서 통과 |
| 3 | README의 모든 증거 링크 유효 | **통과(시험)** | `gen/test/readme-links.test.ts`(`pnpm -r test`에 포함) — README 갱신 뒤(E2E · 공개 캡처 · Lighthouse · 총 호출 수 링크 추가 — 통합 때 98개) 상대 링크 111개 전부 유효 · pending 0, 시험 8건 통과, 출력 `docs/evidence/logs/phase-8-final-readme-links.log`. 2026-12-06 README 갱신(주간 런 · 예약 · 칩) 뒤 122개 전부 유효 — `docs/evidence/logs/phase-7-close-readme-links.log`. 외부 URL 4개(`/` · `/evals` · `/budget` · `/api/v1/health`)는 이 작업에서 부르지 않았다 — 마지막 확인은 2026-12-05 02:29Z 1회 200(`docs/evidence/logs/phase-8-readme-external.log`)과 감독 세션의 배포 뒤 확인(04:24 UTC — `/api/v1/health` ok, 공개 캡처 · Lighthouse가 `/` · `/evals` · `/budget`을 열었다) |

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

### 화면 4 칩(§8-4 v0.1.56 → 통합 때 v0.1.57로 보완 — 아래 "칩 규칙 보완" → 2026-12-06 v0.1.59 — 아래 "칩 재선정")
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

- (v0.1.56 때) 시험 `web/test/examples.test.ts`(8건): 산출물 = 지금 골든으로 만든 것 · 설계사마다 정확히 6개 · 칩 문장 ⊂ 골든(원문 그대로, id 일치) · 케이스의 설계사 = 보여 주는 설계사(규정만 공통) · 거부 기대 · 오답 유도 없음 · 공통 채움 0 · 고르는 규칙 · 채움과 실패(건수 메시지). `web/test/ask.test.tsx`의 칩 시험은 `ExampleChips`로 바꿨다(설계사를 알기 전에는 칩 없음, 누르면 바로 전송은 그대로).

(위 v0.1.57 표는 2026-12-05 결과 — 지금 칩은 아래 "칩 재선정"의 표.)

### 칩 재선정(설계서 v0.1.59 — 2026-12-06 주간 본 실행 뒤, 감독 세션 결정 · 운영자 일임 2026-11-20 · 2026-12-05, 로컬 브랜치 `phase-7/close`)
- 왜: v0.1.57 칩 18개는 r1 통과 **13/18**이었지만, 다음 60문항 런인 주간 본 실행 `20261206T102251-weekly`(answer=v3, 21/60 — `phase-7.md` "항목 1 본 실행")에서 통과한 것은 **5/18**(데모 1: A-04 · A-08 · G-42, 데모 2: G-42, 데모 3: G-44)뿐이었다. r1 통과 26건 중 8건이 주간 런에서 실패 — 런 하나의 통과는 안정의 근거가 못 된다.
- 새 규칙: 참조 = **활성 answer 버전의 60문항 런 전부**(지금 r1 · 주간 2개), 문항마다 통과한 런 수, **안정 통과 = 참조 런 전부에서 통과**. ① 유형마다 하나(안정 통과 → 통과 런 수 → 골든 순서) ② 남은 자리는 안정 통과 문항만(본인 → 다른 설계사의 규정, 골든 순서) ③ 통과 런 수가 많은 순(본인 → 공통 규정) ④ v0.1.56 규칙, 그래도 모자라면 지어내지 않는다. 참조 런이 하나면 v0.1.57과 같은 결과.
- 참조 파일 `web/scripts/examples.reference.json`을 런 여러 개를 담는 꼴로: 활성 `promptVersions.answer` v3 + `runs[]`(런마다 `runId` · `trigger` · `promptVersions.answer` · `source` 공개 `/api/v1/evals/<runId>` · `fetchedAt` · `passed`) — r1 26건(조회 2026-12-05) · 주간 21건(조회 2026-12-06, 감독 세션이 모은 `passed-lists.json`을 옮겼고 공개 응답 사본의 normal 통과 목록과 같음을 확인). 다른 answer 버전의 런 · 같은 런 두 번이면 생성기가 멈춘다. **60문항 런이 원격에 적재될 때마다 손으로 런을 하나 더하고 `node web/scripts/examples.mjs`**(README "알려진 한계"에 한 줄).
- 결과 — 안정 통과 **11/18**(감독 세션 손 계산과 같다). r1 13/18 → 주간 런 5/18 → 새 규칙의 안정 통과 11/18. 3 · 4차까지 간 설계사는 없다.

| 데모 | 칩(골든 순서) — id 유형 · r1 / 주간 통과 · 단계 |
|---|---|
| 1(A-1001) | A-01 line ✗/✗ 1차 · A-04 limit ✓/✓ 1차 · A-08 rule ✓/✓ 1차 · G-42 rule(데모 2, 공통) ✓/✓ 2차 · G-44 rule(데모 3, 공통) ✓/✓ 2차 · G-46 rule(데모 3, 공통) ✓/✓ 2차 — 안정 5/6 |
| 2(A-1002) | A-08 rule(데모 1, 공통) ✓/✓ 2차 · G-13 line ✗/✓ 1차 · G-27 limit ✗/✗ 1차 · G-32 deferral ✗/✗ 1차 · G-42 rule ✓/✓ 1차 · G-48 rule ✓/✓ 2차 — 안정 3/6 |
| 3(A-1003) | A-08 rule(데모 1, 공통) ✓/✓ 2차 · G-15 line ✗/✗ 1차 · G-24 limit ✗/✗ 1차 · G-36 deferral ✓/✗ 1차 · G-44 rule ✓/✓ 1차 · G-46 rule ✓/✓ 2차 — 안정 3/6 |

  데모 2 line은 안정 통과가 없어 통과 런 1개인 G-13(주간) · G-17(r1) · G-23(r1) 중 골든 첫째 G-13, 데모 3 deferral은 통과 런 1개인 G-36(r1). 데모 1은 deferral 후보가 없어 1차가 3개. 안정 통과 문항 중 칩 후보(거부 기대 · 오답 유도 제외)는 6개(A-04 · A-08 · G-42 · G-44 · G-46 · G-48)뿐이라, 데모 2 · 3은 본인 데이터 유형(line · limit · deferral)에 안정 통과가 없다.
- E2E 화면 4(칩 → 답 카드)는 칩 중 이 설계사의 스텁 평가 검증 통과 행이 있는 질문을 고른다 — 데모 1 · 2 · 3 모두 r1 통과 본인 문항(데모 1 A-04 · A-08, 데모 2 G-42 · G-48, 데모 3 G-36 · G-44 · G-46)이 칩에 있어 그대로 돈다(아래 "시험 · 검사").
- `web/scripts/public-capture.mjs --ask`가 누를 칩도 "기준 런 통과"에서 "안정 통과(참조 런 전부)"로 — 지금 칩이면 그대로 A-04.
- 시험 `web/test/examples.test.ts` 15 → 19건: 참조 파일(활성 버전 · 런 2개 · 런마다 출처 · id ⊂ 골든 · 안정 통과 18) · 모양 검사(다른 answer 버전 · 같은 런 두 번 · 칸 빠짐은 던지고 런 0개는 받음) · `passStats`(런 0개면 안정 통과 없음) · 지금 칩 id 고정 · 1차(안정 → 통과 런 수 → 골든) · 2차 = 안정 통과(3 · 4차 없음) · 11/18(r1 단독이면 13/18, 그 18개의 주간 통과 5 · v0.1.56이면 4) · 빈 참조 = v0.1.56 결과 · 런 하나 = v0.1.57(기존 합성 시험 — 차수 번호만 3 → 4) · 런 여러 개 합성 시험(1 · 2 · 3 · 4차) · 골든에 없는 id. `web/test/public-capture.test.ts`의 `--ask` 칩 시험에 안정 통과 경우 2건을 더했다(3건 그대로).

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
- 재현 방법과 한계: 러너 글꼴을 로컬에 그대로 가져올 수 없어(웹폰트 · 글꼴 파일 추가 없음) **첫 그리기 전에 `* { font-family: monospace !important; letter-spacing: <n>em !important; }`를 주입**해(Playwright `addInitScript` — `addStyleTag`는 그린 뒤라 글꼴 바뀜 자체가 밀림으로 잡힌다) 넓은 글꼴 기기를 흉내 냈다. 줄이 접히는 문턱은 글꼴마다 달라 자간을 0 · 0.05 · 0.1 · 0.15 · 0.2 · 0.25em 여섯 단계로 돌린다. 글꼴 자체(맥의 monospace + 한글 대체)는 러너와 다르다 — 러너 확인은 다시 푸시한 뒤. → 확인됨: 53c9115 런 47477989500에서 기본 글꼴 0.0000(칩 줄 68.375 → 68.375px) · 넓은 글꼴 0.0000(61.21875 → 61.21875px, 아래 "PR #19 경과").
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

## PR #19 경과 · 머지 · 배포 · 운영 확인(2026-12-05 — 감독 세션이 확인한 사실)

| 커밋(푸시 — 운영자, UTC) | CI 런 | 결과 |
|---|---|---|
| 420fe63(03:36) | push 47474187250 · pull_request 47474245710 | job `test` · `e2e` 성공(e2e 2분 35초 / 2분 7초), 러너 번들 89,271 B |
| 58297b8(03:55) | pull_request 47475837777 | job `e2e` **실패** — `layout-shift.e2e.ts:33` 밀림 합 0.2918(출처 `main` · `p.lead` · `h1` · `li.chip placeholder` ×2 — 러너 한글 대체 글꼴에서 상단 칩 줄이 1줄 → 2줄), job `test` 성공 |
| 53c9115(04:18) | pull_request 47477989500 · push 47477984512 | job `test` · `e2e` 성공. PR 런 e2e: 기본 53 passed(55.7s) + 저하 모드 4 passed(7.3s), job 04:19:04 → 04:21:20(2분 16초). 러너 측정: 화면 1 기본 글꼴 밀림 합 0.0000 · 칩 줄 68.375 → 68.375, 넓은 글꼴(monospace 자간 0 ~ 0.2em — 로그로 확인한 범위) 0.0000 · 61.21875 → 61.21875. 러너 번들 89,697 B / 250,000 B |

- PR #19 생성 Claude(03:37:02 UTC, `gh pr create`), 본문 갱신 Claude 2회(`gh pr edit`). `eval-on-prompt-change`는 세 번 모두 실호출 없이 통과(`run=false`).
- 58297b8 실패의 원인 · 수정은 위 "상단 칩 줄 높이 고정"(e962d34 한 줄 + 가로 스크롤 → 철회 → 7aa9cee 줄바꿈 유지 + 값 꼴 자리 표시). 세 번째 푸시(53c9115)에 두 커밋과 증거 커밋이 함께 들어갔고, 러너 글꼴에서의 확인이 위 53c9115 런이다.
- 머지: 운영자 2026-12-05 04:23:06 UTC(`gh pr merge` — 운영자 직접), main 75ccd3b → 7d7f2f9.
- 배포: deploy 런 47478364273 성공(04:23:09 → 04:23:40 UTC), 버전 생성 04:23:34 UTC.
- 운영 확인(04:24 UTC, 공개 URL): `/api/v1/health` ok(스트림 `fca1971c…`, 라인 5,200) · `/robots.txt` 200 `text/plain`(`User-agent: *` / `Allow: /` / `Disallow: /api/`) · `index.html`에 meta description · `/api/v1/me` promptVersions.answer = v3, budget remainingToday 75 · userRemaining 10, turnstile required true · verified false.

## PR #20 경과 · 머지 · 배포(2026-12-06 — 감독 세션이 확인한 사실)

- `phase-8/final`(50c6518 — 공개 캡처 · Lighthouse · 총 호출 수 증거, 설계서 v0.1.58, 주간 요약 제목) 푸시 운영자 2026-12-05 05:18 UTC → PR #20 생성 Claude 2026-12-06 10:11:12 UTC(`gh pr create`).
- 체크 5개 통과: `eval-on-prompt-change`(실호출 없이) · `ci` test · e2e — push 런 47483181778, pull_request 런 47637080846 / 47637080830.
- 머지 운영자 2026-12-06 10:14:37 UTC(main `7d7f2f9` → `d8e60f7`). deploy 런 47637395203 성공 · main ci 47637395426 성공.
- 이 머지 뒤 main `d8e60f7`에서 주간 배치 본 실행(런 47637808864)이 돌았다 — `phase-7.md` "항목 1 본 실행(2026-12-06) — 완주".

## PR #21 경과 · 머지 · 배포 · 공개 URL 재확인(2026-12-07 — 감독 세션이 확인한 사실)

- `phase-7/close`(47907e7) 푸시 운영자 2026-12-07 11:40 UTC → PR #21 생성 Claude 11:41:30 UTC. 체크 5개 통과 — push ci 런 47812463847, pull_request ci 런 47812592756(러너 job `e2e`: 53 passed 1.1m + 저하 모드 4 passed 11.7s — 칩 재선정 뒤 러너 첫 통과, 러너 번들 89,664 B / 250,000 B), `eval-on-prompt-change` 런 47812592787(13초, 실호출 없음).
- 머지 운영자 2026-12-07 11:52:45 UTC(main `d8e60f7` → `cce6223`). deploy 런 47814419917 성공 · main ci 47814419848 성공.

### 공개 URL 재확인(2026-12-07)

```bash
$ node web/scripts/public-capture.mjs --base https://ga-commission-copilot.ga-copilot-demo.workers.dev --out <폴더>    # 기본 모드(LLM 0)
```

- 실행 조건: 2026-12-07T11:54:45Z → 11:56:45Z(UTC), PR #21 배포(11:53:31 UTC) 뒤. 새 컨텍스트 · Playwright chromium 156.0.8078.4 · Pixel 7.
- 결과: **통과 18 · 실패 0 · 사람 작업 0**, `/api/v1/me/ask` POST 0건, `/api` 요청 51건. 기록 원문 `docs/evidence/logs/phase-8-public-capture-20261207.md` · `.json`.
- 2026-12-05와 달라진 것: 화면 4 칩 6개가 새 목록(설계서 v0.1.59 — 스크립트가 `web/src/examples.json`과 대조, 데모 1 · 2 · 3 통과) · 화면 5 최근 런이 `20261206T102251-weekly` 21/60(런 10개, 그 행에 "관문값 미달 — 그라운딩 43.9% < 52.2% · 내용 15.56% < 25.8%" 표시, 4축 추이 점 2개) · 화면 6 "전체 질문 0/75". 화면 1 · 2 · 3의 값은 2026-12-05와 같다.
- **캡처 `docs/evidence/captures/phase-8-public-*.png`를 이번 캡처로 바꿨다**(파일 이름 그대로 — 지금 배포의 화면). 18장 중 8장이 달라졌고(화면 4 ×3 · 화면 2 월별 명세 ×3 · 화면 5 · 화면 6) 나머지 10장은 바이트까지 같다. 2026-12-05 캡처는 git 이력(PR #20, `50c6518`)에 있다. 감독 세션이 화면 4(데모 2) · 화면 5 · 화면 2 월별 명세(데모 1) 캡처를 직접 봤다 — 칩 6개 다 보이고 넘침 없음, 미달 표시가 보이고, 명세 화면의 값은 2026-12-05 표와 같다(세전 39,330원 · 라인 8건).
- 화면 4 답 카드 · 화면 7은 그대로 사람 작업(아래 "사람 작업" ①).

## 공개 URL 확인(2026-12-05 — 완료 기준 1, 감독 세션 실행)

```bash
$ node web/scripts/public-capture.mjs --base https://ga-commission-copilot.ga-copilot-demo.workers.dev --out <폴더>    # 기본 모드(LLM 0), --pace-ms 기본 2500
```

- 실행 조건: 2026-12-05T04:24:26Z → 04:25:56Z(UTC), 배포(04:23:34 UTC 버전) 뒤. 새 컨텍스트(쿠키 없음) · Playwright chromium 156.0.8078.4 · Pixel 7.
- 결과: **통과 18 · 실패 0 · 사람 작업 0**, `/api/v1/me/ask` POST 0건, `/api` 요청 51건. 기록 원문 `docs/evidence/logs/phase-8-public-capture.md` · `.json`, 캡처 `docs/evidence/captures/phase-8-public-*.png` 18장(파일 이름 그대로 — 2026-12-07 재확인 때 8장이 같은 이름으로 바뀌었다. 이날의 캡처는 git 이력 `50c6518`에 있다. 위 "공개 URL 재확인(2026-12-07)").
- `--ask`는 돌리지 않았다: 공개 배포는 사람 확인(Turnstile) `required: true` — 스크립트는 그 경우 질문을 보내지 않는다. 화면 4 캡처에는 사람 확인 안내("질문하기 전에 사람 확인을 한 번 마치세요")와 비활성 칩 6개가 보인다. **화면 4 답 카드와 화면 7(답변 재현)은 사람 작업**(운영자가 자기 브라우저에서 질문 1건 — 아래 "사람 작업" ①).

| 화면 | 설계사 | 확인한 것(같은 세션의 API 응답과 대조) | 결과 | 캡처 |
|---|---|---|---|---|
| 1 설계사 선택 | — | 카드 3장 · 이름 · 계약 수 = `/api/v1/demo/agents`(1: 9건 · 2: 15건 · 3: 19건) | 통과 | `phase-8-public-screen1-select.png` |
| 2 월별 명세 | 데모 1 · 2 · 3 | 202806 세전 39,330원 · 56,799원 · 92,349원 = API, 라인 링크 8 · 11 · 14개 | 통과 ×3 | `phase-8-public-demo{1,2,3}-screen2-statement.png` |
| 2 라인 상세 | 데모 1 · 2 · 3 | 라인 상세 금액 표시 · 설명 블록(검증 통과) | 통과 ×3 | `phase-8-public-demo{1,2,3}-screen2-line.png` |
| 3 한도 현황 | 데모 1 · 2 · 3 | 원장 카드 5 · 8 · 8장 = `/api/v1/me/limits` | 통과 ×3 | `phase-8-public-demo{1,2,3}-screen3-limits.png` |
| 3 원장 상세 | 데모 1 · 2 · 3 | "한도 1,800,000원" · "2,160,000원" · "900,000원" = API | 통과 ×3 | `phase-8-public-demo{1,2,3}-screen3-limit-detail.png` |
| 4 자유 질문(누르지 않음) | 데모 1 · 2 · 3 | 입력창 · 칩 6개 = `web/src/examples.json` · 오늘 남은 질문 10회 | 통과 ×3 | `phase-8-public-demo{1,2,3}-screen4-ask.png` |
| 5 평가 리포트 | 공개 | 최근 런 `20261205T014647-pr-16` 7/20 = `/api/v1/evals` · 런 9개 | 통과 | `phase-8-public-screen5-evals.png` |
| 6 예산 · 관측 | 공개 | "전체 질문 0/75"(상한 75 = `/api/v1/budget`) · 날별 표 | 통과 | `phase-8-public-screen6-budget.png` |
| 4 답 카드 · 7 답변 재현 | — | 사람 확인 뒤에만 열린다 — 자동 캡처하지 않음 | **사람 작업** | (예정) `phase-8-public-demo1-screen4-answer.png` · `phase-8-public-demo1-screen7-replay.png` |

## 항목 4 — Lighthouse 모바일(본 측정, 2026-12-05 — 감독 세션 실행)

```bash
$ CHROME_PATH=<Playwright Chromium> pnpm dlx lighthouse@13.7.0 <URL> --quiet --chrome-flags="--headless=new --no-sandbox" --output=json --output=html --output-path=…
$ node web/scripts/lighthouse-summary.mjs <report.json> …     # 아래 표
```

lighthouse 13.7.0, 모바일(formFactor mobile) · simulate 스로틀, Playwright Chromium headless. 첫 줄은 수정 전 예비 측정, 나머지는 배포(04:23:34 UTC 버전) 뒤 본 측정.

| 대상 | 측정 시각(UTC) | 성능 | 접근성 | 권장 사항 | SEO | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|---|---|---|---|---|
| `/`(예비 — 수정 전) | 03:37:38 | 88 | 100 | 100 | 82 | 1.1 s | 1.1 s | 0 ms | 0.241 | 2.1 s |
| `/` 1회 | 04:26:11 | **100** | 100 | 100 | **100** | 1.0 s | 1.0 s | 0 ms | 0.000 | 1.7 s |
| `/` 2회 | 04:26:23 | **100** | 100 | 100 | **100** | 0.9 s | 0.9 s | 0 ms | 0.000 | 1.5 s |
| `/` 3회 | 04:26:35 | **100** | 100 | 100 | **100** | 0.9 s | 0.9 s | 0 ms | 0.000 | 1.6 s |
| `/evals` | 04:26:47 | 100 | 100 | 100 | 100 | 0.9 s | 1.5 s | 0 ms | 0.036 | 1.9 s |
| `/budget` | 04:27:00 | 100 | 100 | 100 | 100 | 0.9 s | 1.5 s | 0 ms | 0.036 | 1.5 s |

- PHASES 기준 "Lighthouse 모바일 ≥ 80": 공개 `/` 3회 모두 성능 100(수정 전 88 · SEO 82 · CLS 0.241 → 100 · 100 · CLS 0.000).
- 표 원문 `docs/evidence/logs/phase-8-lighthouse-summary.md`, HTML 보고서 1개(`/` 1회) `docs/evidence/logs/phase-8-lighthouse-root-1.report.html`(외부 자원 없이 열린다 — 아래 캡처를 네트워크를 막고 이 파일로 떴다). 원본 JSON 6개(예비 1 · `/` 3 · `/evals` 1 · `/budget` 1)는 각 약 0.5MB라 저장소에 넣지 않았다.
- 캡처 `docs/evidence/captures/phase-8-lighthouse-mobile-root.png`(점수 4개 · 성능 지표 — `/` 1회 보고서). 만점이면 보고서가 점수 줄에 축하 불꽃(`.lh-scores-container`의 `lh-score100` 클래스 — CSS 애니메이션이 끝없이 반복)을 띄워 3.5초를 기다려도 사라지지 않았다 — 찍는 브라우저 안에서만 그 클래스를 떼고 찍었다(파일 · 점수는 그대로, Playwright 오프라인 컨텍스트 · 막힌 요청 0건). 감독 세션의 첫 캡처는 불꽃이 점수 위에 겹쳐 있어 바꿨다.
- HTML 보고서 안의 32자리 16진 문자열 1개(네트워크 요청 체인 키 — Chrome이 매기는 요청 ID, 계정 ID 아님)는 공개 문서 규칙대로 `<account>`로 가렸다.
- 한계: `/`는 3회, `/evals` · `/budget`은 1회씩 — 측정마다 FCP · Speed Index가 0.1 ~ 0.2 s 흔들린다. simulate 스로틀(실제 느린 망 · 기기가 아니라 계산 값). 설계사 화면(2 · 3 · 4 · 7)은 세션 쿠키가 있어야 해서 재지 않았다. `/evals` · `/budget`의 CLS 0.036은 "불러오는 중" 한 줄 뒤 데이터가 그려지며 생기는 밀림(남은 이슈 6 — 한도 0.1 안).

## 총 LLM 호출 수 · 비용(PHASES Phase 8 항목 5 — 2026-12-05 집계, 2026-12-06 주간 본 실행 행 갱신)

집계 기준: 원격 D1 `budget_counter` · `answer_log` · `llm_trace` · `eval_run` 조회(2026-12-05 **04:28:05 UTC**, SELECT만 — 감독 세션, 결과 사본 `docs/evidence/logs/phase-8-final-d1/`)와 Phase 1 ~ 7 증거 문서. 원격 카운터 밖의 호출(로컬 녹화 · 평가 하네스 — 로컬 D1에 센다)은 증거 문서의 수를 옮겼다. **출처에서 수를 찾지 못한 행은 "기록 없음"이고 추정하지 않았다.** "합계에"가 "dev 안"인 행은 8행(dev)에 이미 들어 있어 따로 더하지 않는다.

| # | 갈래 · 무엇 | 공급자 · 모델 | 호출 수 | 토큰 / 뉴런(증거에 있을 때만) | 출처 | 합계에 |
|---|---|---|---|---|---|---|
| 1 | 오프라인 · 데모 세계 플랜 녹화(2026-10-27) | Groq `gpt-oss-120b` | 48 | 66,547 토큰 | `phase-1.md` "2. 플랜 생성"(64행) — dev 예산 카운터 48. 녹화 `gen/providers/vcr/plan.json` 30항목. 지금 스트림은 녹화 재생(`data/stream/*.meta.json` `plan.liveCalls` 0) | dev 안 |
| 2 | 오프라인 · 설명 관문 녹화 v1 ~ v6(10-30 ~ 11-01) | Groq · Workers AI `gpt-oss-20b` · `gpt-oss-120b` | 150 = 10-30 39 + 10-31 95 + 11-01 16 | 일부만: v5 Groq 17회 입력 42,785 · 출력 8,750 / v6 Groq 16회 42,825 · 8,158 / 120b 17회 1,828.1뉴런 / 20b 16회 882.3뉴런 / Workers AI 사전 확인 1회 45.8뉴런 | `phase-3.md` 28 · 34 · 144행(dev 카운터 날짜별), 32 · 106 · 112 · 146 · 253행 | dev 안 |
| 3 | 오프라인 · 설명 사전 생성 배치(11-01 ~ 11-11, 591건) | Workers AI `gpt-oss-120b` | **669** | 배치 표 성공 호출 뉴런 합 64,900.0(단건 재생성 6회분 제외) | D1 `batch:explain:workers-ai` 9행 합 669 = `phase-3.md` 배치 표(266 ~ 275행) 호출 합 663 + 단건 재생성 6(11-02 1 · 11-03 1 · 11-04 3 · 11-11 1). `batch:explain:groq` 행 없음 | 넣음 |
| 4 | 오프라인 · 가상 사규집 40조항(11-01) | Groq `gpt-oss-120b` | 22 = 본 녹화 21 + 제40조 재녹화 1 | 본 녹화 21회 입력 21,932 · 출력 3,739. 녹화 42항목 입력 45,506 · 출력 8,958 | `phase-4.md` 17 · 18행, `logs/phase-4-rulebook-record.log` 45 · 46 · 49행. 시험 녹화 2회(조항 3개씩)와 1차 시도(7403으로 멈춤)의 호출 수는 **기록 없음** | dev 안 |
| 5 | 오프라인 · 사규집 임베딩(11-02) | Workers AI `bge-m3` | 1(청크 40을 한 요청) | 3,507 토큰 · 대시보드 9.93뉴런 | `phase-4.md` 21행, `phase-3.md` 293행. 11-01 1차 시도 1회는 4006으로 거부 | dev 안 |
| 6 | 녹화 · 부록 A 답변(로컬 `wrangler dev --env record`) | Groq `gpt-oss-120b` | 57 = v1 19(11-03) + v2 18 + v3 20(11-04) | 기록 없음 | `phase-4.md` 95 · 162 · 195행(`llm_trace` 행 수). v2의 A-02 2단계 1회는 공급자 오류로 `llm_trace`에 없어 빠졌다 | 넣음 |
| 7 | 녹화 · 같은 녹화의 질문 임베딩 | Workers AI `bge-m3` | 48 = v1 12 + v2 1차 12(4006 거부) + v2 12 + v3 12 | — | `phase-4.md` 52 · 155 · 160 · 194행(질문 12건씩) | 넣음(임베딩) |
| 8 | 개발 · 원격 `dev` 카운터 전체(10-27 ~ 11-18, 6행) | Groq · Workers AI | **256** | — | D1 `dev`. 출처로 나눈 것: 1 · 2 · 4 · 5행 221 + Groq 400 로컬 재현 8(11-18, `phase-6.md` 383행) = 229. 나머지 27은 **출처에서 찾지 못함**(4행의 시험 녹화 · 1차 시도, 5행의 1차 시도처럼 호출 수가 적히지 않은 dev 사용이 있다) | 넣음 |
| 9 | 개발 · 원격 `ask:dev` 12(11-06) | — | 기록 없음(카운터는 질문 수) | — | Phase 4의 `/me/ask` 개발 상한 `ASK_DAILY_CAP`(`phase-4.md` 245행)이 센 **질문** 12건 = 11-06 공개 URL 캡처(`capture-public.yml` run 42208306714, 부록 A 12건, 공급자 groq — `phase-4.md` 214 ~ 216행). 그날은 공급자 호출 카운터가 없어 Groq · 임베딩 호출 수는 기록 없음 | 넣지 않음 |
| 10 | 공개 런타임 · `/me/ask` LLM 호출(11-07 ~ 11-11) | Groq 31 · OpenRouter 3 · Workers AI 3 | **37** | 기록 없음 | D1 `provider:groq` · `provider:openrouter` · `provider:workers-ai`(HTTP 호출마다 1 — 실패 포함: OpenRouter 3/3 실패 11-08, Workers AI 3/3 실패 11-11 — `phase-5.md` 120 · 128행). 11-12부터 조회 시각까지 공급자 카운터 행 없음 | 넣음 |
| 11 | 공개 런타임 · 질문 수 | — | `global` 18(11-07 ~ 11-11) · `answer_log` 28행(11-06 ~ 11-11) | — | 아래 "행 수와 질문 수" | 넣지 않음(질문 수) |
| 12 | 공개 런타임 · 질문 임베딩 | Workers AI `bge-m3` | 기록 없음 | — | 임베딩은 공급자 예산 카운터를 거치지 않는다(`worker/src/llm/answer.ts` `embed` — `fallbackChain`의 `reserveProvider` 밖) | — |
| 13 | 평가 · 기준선 60문항(2026-11-13, 하네스 — 로컬 D1) | Groq 50 · Workers AI 43 | **93** | Groq 175,216 토큰(164,219 / 10,997) · Workers AI 136,754 토큰(128,769 / 7,985) · 4,641.6뉴런 | `phase-6.md` "공급자별 호출·사용량"(416 ~ 423행). 녹화 `evals/vcr/eval.json` 92항목 = 이 런의 `llm_trace`(새 호출 아님) | 넣음 |
| 14 | 평가 · 기준선 질문 임베딩 | Workers AI `bge-m3` | 60 | — | `phase-6.md` 424행 | 넣음(임베딩) |
| 15 | 평가 · 재채점 r1(11-14) | — | 0 | — | `phase-6.md` "PR-A"(LLM 호출 0) | 0 |
| 16 | 평가 · 부록 A n=3(11-16 a · b, 11-17 — GitHub Actions) | Groq | **63** = 22 + 20 + 21 | 입력 토큰은 추정값만(추정이라 옮기지 않음) | `phase-6.md` 194 ~ 196행 | 넣음 |
| 17 | 평가 · PR 관문 pr:10(11-18, answer=v4) | Groq | **29** | usage 있는 25호출 입력 70,270 · 출력 5,979(400 4호출은 usage 없음) | `phase-6.md` 226행 | 넣음 |
| 18 | 평가 · PR 관문 pr:13(11-26, v5) | Groq | **32** | usage 있는 31호출 입력 92,450 · 출력 10,001 | `phase-6.md` 286행 | 넣음 |
| 19 | 평가 · PR 관문 pr:14(12-04, v6) | Groq | **30** | 입력 85,493 · 출력 8,196 | `phase-6.md` 303행 | 넣음 |
| 20 | 평가 · 열화 PR pr:16(12-05, v7) | Groq | **33** | 입력 104,808 · 출력 7,084 | `phase-6.md` 330행 | 넣음 |
| 21 | 평가 · n=3 · PR 런의 질문 임베딩 | Workers AI `bge-m3` | 기록 없음 | — | 하네스 요약에 임베딩 수가 없다 | — |
| 22 | 평가 · 실호출 없이 끝난 `eval-on-prompt-change`(PR #7 · #15 · #17 · #18 · #19 · #20 — `run=false` 또는 프롬프트 변경 없음) | — | 0 | — | `phase-6.md` 45 · 321 · 346행, `phase-7.md` "PR #18 머지 · 배포 확인", 위 "PR #19 경과" · 아래 "PR #20 경과" | 0 |
| 23 | 개발 · Phase 5 Workers AI 폴백 로컬 재현 · REST 대조(11-11) | Workers AI | 기록 없음 | 기록 없음(`phase-6.md` 402행에 "약 4,000뉴런(로컬 재현 · REST 대조 · 재생성)"이라는 계획 메모뿐) | `phase-5.md` 135 ~ 160행(차례 6개 — 호출 수 표 없음) | — |
| 24 | 주간 배치 · 예행(12-05 03:36 UTC, 런 47474193942 — 평가 건너뜀) | — | 0 | — | `phase-7.md` "주간 워크플로 예행", `docs/evidence/logs/phase-7-weekly-rehearsal-47474193942/summary.md` | 0 |
| 25 | 주간 배치 · 본 실행(2026-12-06 10:19 ~ 10:46 UTC, 런 47637808864 — 체인 0 · 평가 60문항 + rulesUnavailable 4, 하네스 — 러너의 로컬 D1) | Groq 46 · Workers AI 48 `gpt-oss-120b` | **94** | Groq usage 있는 45호출 입력 143,876 · 출력 9,152(json_validate_failed 1호출은 usage 없음) · Workers AI 48호출 입력 153,598 · 출력 11,934 | `phase-7.md` "항목 1 본 실행(2026-12-06) — 완주", `docs/evidence/logs/phase-7-weekly-run-47637808864/summary.md`(한 표 — 체인 단계 호출 0 · 평가 46 · 48) · `eval-summary.json`(`calls` · `tokens`) · `run.log` 마지막 누계 `{"groq":46,"workers-ai":48}` | 넣음 |
| 26 | Phase 7 · 8 로컬 체인 · E2E · 스텁 평가 · 공개 캡처 · Lighthouse | — | 0 | — | `phase-7.md` 항목 1(체인 호출 0), 위 "항목 3" · "공개 URL 확인"(`/ask` POST 0) | 0 |
| 27 | 주간 배치 · 본 실행의 질문 임베딩 | Workers AI `bge-m3` | 기록 없음 | — | `run.log` · `eval-summary.json`에 임베딩 수가 없다(21행과 같다) | — |

**합계(기록이 있는 행의 합 — 원격 D1 조회 2026-12-05 04:28 UTC + 주간 본 실행 2026-12-06 10:46 UTC 끝까지)**
- 생성 모델 호출: 8행 dev 256 + 3행 669 + 6행 57 + 10행 37 + 13행 93 + 16행 63 + 17 ~ 20행 124 + 25행 94 = **1,393**(dev 안의 임베딩 1회 포함). 직전 집계 1,299 + 25행 94 = 1,393. 공급자별로 나눌 수 있는 것: Workers AI 배치 669 · 런타임 Groq 31 · OpenRouter 3 · Workers AI 3 · 평가 Groq 50 + 63 + 124 + 46 = 283 · 평가 Workers AI 43 + 48 = 91 · 녹화 Groq 57(dev 256은 Groq · Workers AI가 섞여 나누지 않았다).
- 임베딩 호출(dev 밖): 7행 48 + 14행 60 = **108**(27행은 기록 없음).
- 모두 합쳐 1,393 + 108 = **1,501**(직전 1,407 + 94). "기록 없음" 행(4행 일부 · 9 · 12 · 21 · 23 · 27행)과 8행 중 출처를 못 찾은 27의 내역은 따로 더하지 않았다 — 실제 호출 수는 이보다 크거나 같다.
- 2026-12-05 04:28 UTC 뒤 ~ 2026-12-06 사이 공개 런타임(`/me/ask`) 호출은 다시 조회하지 않았다 — 2026-12-06 10:21:58 UTC 공개 `/api/v1/budget`의 그날 사용은 0이었다(`phase-7.md` 예약 확인). 2026-12-05 04:28 UTC 뒤 그날의 런타임 사용은 이 표에 없다.

겹쳐 세는 것(합계에는 한 번만):
- 원격 `dev` 256 ⊃ 1 · 2 · 4 · 5행과 Groq 400 재현 8 — 합계에는 8행만 넣었다.
- 25행(주간 본 실행 평가)은 러너의 로컬 D1에 센다 — 원격 `budget_counter`에는 그날 예약 행(`reserve:provider:workers-ai` 60 — 호출 수가 아니라 예약)만 있어 10행과 겹치지 않는다.
- 녹화(카세트) `plan.json` 30 · `explain.json` 17 · `explain.wai-gpt-oss-120b.json` 17 · `rulebook.json` 42 · `worker/test/vcr/answer.json` 20 · `evals/vcr/eval.json` 92항목은 위 실호출의 응답을 저장한 것 — 재생은 호출이 아니다.
- `data/explain`의 591건(배치 생성 575 + 녹화 16)은 3행 · 2행의 결과다.
- `answer_log` 28 · `global` 18 · `ask:dev` 12는 **질문 수**라 호출 수와 단위가 다르다(답 1건 = LLM 1 ~ 2회 + 임베딩 1회, 재사용 · 가드 · 예산 거부는 0회).

행 수와 질문 수: `answer_log`(28행)는 질문 한 건마다 한 행이다 — 거부 · 답 단위 재사용(`cache_hit=1`) · 다른 설계사 ID 가드도 남긴다(`worker/src/llm/answer.ts` `logAnswer`). `global`(18)은 `reserveQuestion`을 지난 질문만 센다 — 재사용 · 가드는 차감하지 않는다(`worker/src/api/ask.ts`). 또 11-06의 12행(Phase 4 공개 캡처)은 `global`이 생기기 전이라 `ask:dev`로 셌고, v0.1.34 전(11-08 · 11-11)의 503(저하 ②)은 질문을 차감하고도 행을 남기지 않았다(`phase-5.md` 120 · 128행). 날짜별 행 수는 조회하지 않아 둘을 1:1로 맞추지는 않았다. 원격 `llm_trace`는 0행 — 로컬 녹화 전용이라 맞다.

### 비용

- 쓰는 서비스는 모두 무료 플랜이다(근거 — 설계서 §10 "무료 한도 수치 확정표", 확인일 2026-12-05, 대조 기록 `docs/limits-check.md` "2026-12-05 재확인"): Cloudflare Workers Free(카드 불필요 — §10.1. Workers AI는 Free에서 한도를 넘으면 과금이 아니라 실패, 결제 수단이 필요한 모델은 쓰지 않음 — 쓰는 모델은 `gpt-oss-120b` · `bge-m3`), D1 · Vectorize · AI Gateway · Turnstile · Workers Logs 무료 한도, Groq Free(과금 없음, 초과는 429 — §10.2), OpenRouter `:free`(카드 없이), GitHub Actions 공개 저장소 표준 러너(무료). Gemini는 부르지 않았다(gen · worker · evals에 Gemini 공급자 코드 없음).
- 런타임 상한: `worker/wrangler.jsonc` vars `BUDGET_GLOBAL` 150 · `BUDGET_USER` 10 · `BUDGET_GROQ` 55 · `BUDGET_WORKERS_AI` 80 · `BUDGET_OPENROUTER` 15 — 공급자 무료 한도 안에서 하루 호출을 끊는다(넘으면 LLM 없이 429 `BUDGET`). 오프라인 배치는 `batch:explain:workers-ai` 하루 90, 개발 실호출은 `dev` 카운터.
- 위 근거는 "과금되는 리소스를 쓰지 않는다"까지다. **"청구 0원"은 청구 · 사용량 화면으로만 확인된다 — 대시보드 캡처는 사람 작업(운영자, 아래 ②)**이고 이 문서는 0원을 단정하지 않는다.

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
| 최종 정리(`phase-8/final`, main 7d7f2f9 + 설계서 v0.1.58 + 주간 요약 제목) `pnpm -r test` | worker 545 · gen 276(273 + 주간 요약 제목 3) · evals 86 · grounding 86 · web 109 — 전부 통과, `phase-8-final-pnpm-r-test.log` |
| 같은 때 `pnpm lint` · tsc(web · worker · gen · grounding · evals) | 통과 — `phase-8-final-lint.log` · `phase-8-final-typecheck.log` |
| 같은 때 web 빌드 · `bundle:size` | 통과 · 89,515 B / 250,000 B(web 코드 변경 없음 — 7aa9cee 때와 같다) — `phase-8-final-web-build.log` · `phase-8-final-bundle-size.log` |
| 같은 때 README 링크 | 상대 링크 111/111 유효 · pending 0, `readme-links.test.ts` 8건 통과 — `phase-8-final-readme-links.log`(README 갱신 뒤 다시 뜬 것) |
| E2E | 최종 정리는 web 코드(`web/src/**` · `web/e2e/**`)를 건드리지 않아 다시 돌리지 않았다 — 마지막 실행은 53c9115의 로컬 2회 · 러너(위 완료 기준 2) |
| 칩 재선정(2026-12-06, `phase-7/close`) `pnpm -r test` | worker 545 · gen 276 · evals 86 · grounding 86 · web 113(109 + 칩 4) — 전부 통과, `phase-7-close-pnpm-r-test.log` |
| 같은 때 `pnpm lint` · tsc(web · worker · gen · grounding · evals) | 통과 — `phase-7-close-lint.log` · `phase-7-close-typecheck.log` |
| 같은 때 web 빌드 · `bundle:size` | 통과 · 89,482 B / 250,000 B(칩 JSON이 바뀌어 89,515 → 89,482) — `phase-7-close-web-build.log` · `phase-7-close-bundle-size.log` |
| 같은 때 `pnpm run e2e:prepare` → E2E 1회 | 기본 53 passed(42.9s) + 저하 모드 4 passed(4.9s) — 화면 4 칩 시험 데모 1 · 2 · 3 통과(새 칩 = `web/src/examples.json`), 캡처 변경 없음 — `phase-7-close-e2e-prepare.log` · `phase-7-close-e2e.log` |
| 같은 때 README 링크 | 상대 링크 122/122 유효 · pending 0, `readme-links.test.ts` 8건 통과(`pnpm -r test`에 포함) — `phase-7-close-readme-links.log` |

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
- 최종 정리(`phase-8/final`): `docs/evidence/captures/phase-8-public-*.png` 18장 · `docs/evidence/captures/phase-8-lighthouse-mobile-root.png`(다시 뜸), `docs/evidence/logs/phase-8-public-capture.{md,json}` · `phase-8-lighthouse-summary.md` · `phase-8-lighthouse-root-1.report.html` · `phase-8-final-d1/`(원격 D1 조회 결과 6개) · `phase-8-final-*.log`, 설계서 v0.1.58(§14.0), `gen/weekly/summary.ts`(제목 — `phase-7.md`)
- 칩 재선정(2026-12-06, `phase-7/close`): `web/scripts/examples.mjs`(`passStats` · `stablePassed` · 1 ~ 4차) · `examples.d.mts` · `examples.reference.json`(런 2개) · `web/src/examples.json` · `web/src/examples.ts`(주석) · `web/test/examples.test.ts` · `web/scripts/public-capture.mjs` · `public-capture.d.mts` · `web/test/public-capture.test.ts` · `web/e2e/all-screens.e2e.ts`(시험 이름), 설계서 v0.1.59(§8-4), `README.md`(주간 런 열 · 칩 · 호출 수), `docs/evidence/logs/phase-7-close-*.log`

## 결정 · 편차
- **최종 정리의 입력**: PR #19 경과 · 머지 · 배포 · 운영 확인 · 공개 URL 캡처 · Lighthouse · 원격 D1 조회는 감독 세션이 직접 모은 사실과 파일을 옮겼다 — 이 작업은 원격 · 공개 URL · LLM을 부르지 않았다(Lighthouse 캡처만 저장소 안 HTML을 오프라인으로 다시 떴다).
- **Lighthouse 캡처의 불꽃**: 지시는 "애니메이션이 끝난 뒤"였지만 만점 불꽃은 CSS 무한 반복이라 끝나지 않는다 — 찍는 브라우저에서만 `lh-score100` 클래스를 뗐다(위 "항목 4"). HTML 보고서의 요청 ID 1개는 규칙대로 `<account>`로 가렸다(계정 ID는 아니다).
- **총 LLM 호출 수의 단위**: 생성 모델 호출과 임베딩 호출을 나눠 합했다 — 원격 `dev` 카운터만 둘이 섞여 있다(사규집 임베딩 1회). 질문 수 카운터(`global` · `ask:dev` · `answer_log`)는 호출 수가 아니라 합계에 넣지 않았다.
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
지난 항목(완료):
- [x] 브랜치 `phase-8/integration` 푸시 · PR #19 — 운영자(420fe63 03:36 · 58297b8 03:55 · 53c9115 04:18 UTC, 2026-12-05)
- [x] 칩 줄 수정 커밋 푸시 → 러너 job `e2e` 통과 확인 — 53c9115 런 47477989500 · 47477984512(감독 세션 확인)
- [x] CI job `e2e` 첫 러너 실행 확인 — PR #19 런 47474187250 · 47474245710 모두 성공(감독 세션 확인)
- [x] PR #19 머지(운영자 04:23:06 UTC) · 배포(런 47478364273) · 운영 확인(감독 세션 04:24 UTC)
- [x] 배포 뒤 공개 URL 캡처 — 18/18, LLM 0(감독 세션 04:24 ~ 04:25 UTC, 위 "공개 URL 확인")
- [x] 배포 뒤 Lighthouse 본 측정 — `/` 3회 100 · 100 · 100 · 100(감독 세션 04:26 ~ 04:27 UTC, 위 "항목 4")
- [x] 총 LLM 호출 수 집계 — 위 "총 LLM 호출 수 · 비용"(기록이 있는 행의 합, 원격 D1 조회 04:28 UTC)

남은 것(운영자):
- [ ] ① 화면 4 답 카드 · 화면 7 캡처(완료 기준 1의 남은 두 장) — 자기 브라우저로 공개 URL → 데모 설계사 1 → 화면 4에서 사람 확인 → 칩 질문 1건(기준 런 통과 본인 문항 A-04 "한도 산식이 뭔가요?" 권장) → 답 카드 캡처 → "이 답변 재현 보기" → 화면 7 캡처. 저장 `docs/evidence/captures/phase-8-public-demo1-screen4-answer.png` · `docs/evidence/captures/phase-8-public-demo1-screen7-replay.png`. 질문 1건 = LLM 1 ~ 2회(공개 예산 안)
- [ ] ② 비용 대시보드 캡처(항목 5) — Cloudflare Workers · D1 · Workers AI 사용량 / 청구 화면, Groq 사용량 화면. 저장 `docs/evidence/captures/phase-8-dashboard-*.png`. **계정 ID · 이메일이 보이면 가린 뒤 커밋**
- [ ] ③ `docs/limits-check.md` 미확인 2건 — #42 Gemini 모델별 Free 한도(AI Studio 콘솔 전용) · #47 Vercel Hobby "비상업" 조건의 공식 페이지
- [ ] ④ Phase 8 완료 판정(완료 기준 1은 ① 뒤) — **운영자 2026-12-07 "일단 보류"**(Phase 6 · 7 판정과 함께)

## 남은 이슈
1. ~~기존 `web/e2e/screens.e2e.ts`가 돌 때마다 phase-2 · 3 캡처를 덮어쓴다~~ → 통합 때 `E2E_CAPTURE=1`일 때만 쓰게 고쳤다(위 "옛 증거 캡처 덮어쓰기 수정").
2. ~~CI 러너 실행 시간 미확인~~ → PR #19에서 job `e2e` 2분 7초 ~ 2분 35초(제한 40분).
3. 화면 4 답 카드는 스텁 평가 런의 녹화(`evals/vcr/eval.json`)에 기대므로, 녹화가 바뀌어 칩 질문 중 검증 통과 행이 하나도 없는 설계사가 생기면 그 시험이 실패한다(메시지로 알린다).
4. ~~Lighthouse 본 측정 · 공개 URL 캡처 · 총 LLM 호출 수가 남았다~~ → 2026-12-05 끝(위 세 절). 남은 것은 사람 작업 ① · ②. ~~주간 배치 본 실행 뒤 총 LLM 호출 수 표의 25행과 합계 갱신~~ → 2026-12-06 갱신(25행 94 — 합계 1,501).
6. 다른 화면의 같은 꼴(데이터가 뒤늦게 그려지며 아래를 민다)은 고치지 않았다 — 화면 2 · 3 · 5 · 6은 `Status`("불러오는 중…" 한 줄) 다음에 데이터를 그리고 그 아래에는 바닥글(footer)만 있다. 바닥글이 화면 안에 보이는 짧은 페이지면 같은 밀림이 잡힐 수 있다(화면 2는 월 요약과 라인 목록을 따로 불러와 두 번 그린다). 본 측정에서 `/evals` · `/budget` CLS 0.036으로 나타났다(한도 0.1 안, 성능 100). 설계사 화면 2 · 3은 재지 않았다.
7. 러너 번들 값과 로컬 값이 다르다(420fe63 러너 89,271 B / 로컬 89,085 B, 53c9115 러너 89,697 B / 로컬 89,515 B — 둘 다 러너가 182 B 크다). 원인은 보지 않았다(상한까지 여유 크다).
8. 상단 칩 자리 모양의 남는 위험: 실제 값이 자리 모양보다 길어지면(남은 질문 100회 이상 — 사용자 예산을 100 이상으로 올릴 때, 프롬프트 버전 세 자리 이상, 데모 설계사 10번 이상) 그 칩이 값 뒤에 넓어져 줄 경계에 걸리면 칩 줄이 한 줄 높이만큼 밀릴 수 있다. 자리 모양은 지금 흔한 값 중 가장 긴 꼴(`00회` · `v00`)로 잡았다.
5. 칩 참조 목록(`web/scripts/examples.reference.json`)은 활성 answer 버전의 60문항 런이 원격에 적재될 때마다(주간 배치) 손으로 런을 더해 다시 뽑아야 한다(설계서 v0.1.59) — 시험은 "id ⊂ 골든 · 런은 모두 활성 answer 버전"만 보고 원격 런과의 일치는 보지 않는다. 주간 배치가 자동으로 돌기 시작하면(cron) 참조 파일이 뒤처질 수 있다 — 자동화는 하지 않았다.
9. 칩 안정 통과 11/18은 런 2개 기준이다. 데모 2 · 3은 본인 데이터 유형(line · limit · deferral)에 안정 통과 문항이 없어 그 유형 칩은 통과하지 못할 가능성이 크다(유형마다 하나 보이는 규칙 — 설계서 §8-4). 런이 쌓이면 안정 통과 집합이 더 줄 수 있다.
