# Phase 6 — 평가 하네스·프롬프트 버전 게이트 증거(완료 기준 세 줄 충족 — 운영자 판정 대기)

- 수행일: 2026-11-11(UTC) — 시작(운영자 지시: Phase 5 완료 뒤)
- 기준 문서: 설계서 v0.1.38 §6.3·§13·§13.1·§13.2·§5.1(eval_run·eval_case_result)·부록 A, PHASES.md Phase 6, DECISIONS 2026-11-11(평가 실행 예산)
- 도구 버전: node 25.5.0(CI 24), pnpm 10.28.2, vitest 4.1.12, ajv 8.20.0
- 상태(2026-12-05): 항목 1~6 수행. 완료 기준 세 줄은 아래 대조 표대로 충족 — 운영자 판정 대기. 프롬프트 승격은 완료 기준이 아니다(운영자 승인 2026-12-04): 후보 v4 · v5 · v6은 관문에 막혀 켜지 않았고 활성은 answer=v3 그대로다. 남은 사람 작업은 아래 "사람 작업".

## 완료 기준 대조

| # | 완료 기준(PHASES.md 원문) | 결과 | 증거 |
|---|---|---|---|
| 1 | 첫 실런 결과가 /evals에 표시 | 통과 — 기준선 런(60문항, 2026-11-13) 원격 적재(11-14) · 공개 /evals에 표시 | 아래 "첫 실런 결과" · "항목 5", 공개 캡처 `docs/evidence/captures/phase-6-evals-public-{desktop,phone}.png`(11-14). 2026-12-05 공개 `/api/v1/evals` 런 9개(기준선 · 재채점 r1 · 분산 3 · pr:10 · pr:13 · pr:14 · pr:16) |
| 2 | 열화 PR 차단 캡처 | 통과 — 의도한 열화 PR #16(answer=v7)이 필수 체크 `eval-on-prompt-change` 실패로 머지 차단(`mergeStateStatus: BLOCKED`, 관리자 우회 불가). 머지 상자 캡처는 없다(운영자가 PR을 닫음 2026-12-05) | 아래 "열화 PR #16" — 텍스트 캡처(`docs/evidence/logs/phase-6-pr16-eval-4.log` 끝), 화면 캡처 `docs/evidence/captures/phase-6-degraded-pr16-{conversation,run}.png` |
| 3 | THRESHOLDS.md에 초기값과 조정 이력 | 통과 — 초기값(2026-11-11 = §13.1) · 관문값 = 기준선 − 3%p(11-14), 목표 §13.1 유지, 조정 이력 7행(11-11 ~ 11-19). 열화 캡처 과정에서 임계치·골든·R1 · R2 · R3은 바꾸지 않았다 | `evals/THRESHOLDS.md` "조정 이력" |

## 항목 1 — 골든 60문항(`evals/cases.jsonl`)

- 구성(§13.2): 라인 15 · 한도 12 · 분급 8 · 규정 10 · 거부 15, 오답 유도 8(A-12·G-19·G-21·G-22·G-25·G-29·G-31·G-38). 부록 A 12건(데모 1) 그대로 + G-13~G-60(대부분 데모 2 A-1002 분급제·데모 3 A-1003 재산정, 거부는 세 설계사에 5건씩). 거부 사유 OUT_OF_SCOPE 6(요율표·지급률표·시책표 전부 3 포함)·OTHER_AGENT 4·NEEDS_ENGINE 5.
- 운영자 지정 항목(2026-11-11)을 케이스로: 관계 오류 "절반·두 배"(G-18 — 11-03 c-A1002-15-1 사례, G-19 오답 유도, G-34·G-38·G-41·G-27), 조정/재산정 vs 전기(G-24·G-25·G-26·G-43·G-59), 음수 잔여(G-24·G-31·G-44 — `forbidden` "-60,000"·"마이너스", G4는 부호를 떼므로 내용 축만 잡는다), MONTH_DIFF(A-06·G-13~G-17 — 배치 첫 시도 76.5%), rulesUnavailable 모드(A-04·G-42·A-11·G-57), 삭감 vs 이연(A-01·A-02·A-12).
- 계약 `contracts/eval/v1/case.schema.json`(앞 3개 = 핵심 사실, forbidden, 툴 축은 포함 판정, modes). 근거표 `evals/FACTS.md`(사실마다 D1 표·행·열 또는 스트림 seq·조항 — 데모 세계 seq와 부록 A 상위 seq 대응 포함).
- 초안은 에이전트가 로컬 D1 읽기 전용 SELECT로 만들고, 검토에서 바꾼 것: A-01 핵심 사실 3개(지급 855,000·한도 초과 145,000·사유 이연)를 앞으로, 사유 매칭에서 "한도" 제외(어느 답이나 맞는다), A-01·A-02 "삭감·깎였다" 금지 — 원장 `deferred_total` 145,000·`cut_total` 0·정책 DEFER_AFTER_FY(운영자 "삭감 vs 이연" 케이스). 표본 대조(G-15·G-18·G-24/G-31·G-32)는 D1 값과 같다.
- PR 표본 `evals/pr-sample.json`(v0.1.37): 부록 A 12 + 층화 8(line G-15·G-18 · limit G-31 · deferral G-32 · rule G-43·G-45 · refusal G-54·G-58 — 최대 나머지 비례 배분, 시험이 재계산).
- 시험: `evals/test/cases.test.ts` 6건(계약·순서·구성·거부 코드·부록 A 질문 일치·지정 항목·표본) 통과.

## 항목 2·3 — 하네스 `evals/src/run.ts`·채점 `evals/src/score.ts`

- 런타임 동일: `/ask`를 부르지 않고 worker `answerQuestion`을 그대로 import(esbuild로 묶음 — `.md` 텍스트·JSON, wrangler external: `pnpm -C evals run eval -- --live|--stub …`). 바인딩은 wrangler `getPlatformProxy`(worker/wrangler.jsonc `env.record`, 비밀 `worker/.dev.vars.record`, 상태 `worker/.wrangler/state/v3` — wrangler dev와 같은 로컬 D1), `--live`면 AI·Vectorize 원격.
- 캐시(운영자 2026-11-11 보충, 설계서 v0.1.38): 모든 LLM 요청에 `skipCache` → Groq·OpenRouter 게이트웨이 헤더 `cf-aig-skip-cache: true`(캐시 키·TTL 없음), Workers AI 바인딩 `gateway: {id, skipCache: true}`. 카세트 해시(requestBody)는 그대로(시험). 답 단위 재사용(`reuseAnswer`)은 부르지 않는다.
- 공급자(v0.1.37 주간 방식): 케이스마다 하나로 고정 — 남은 eval 상한이 2호출 이상인 쪽, Groq 먼저(`--groq-calls 50`·`--wai-calls 60`), 한 케이스 안에서 섞지 않는다. Groq는 호출 간격 30초(TPM 8K)·429는 Retry-After만큼 기다려 같은 공급자로 다시(최대 4). 상한이 모자라면 그 케이스는 "예산 — 미실행"(ERROR).
- 모드: `rulesUnavailable` 케이스는 임베딩을 실패시켜 한 번 더(저하 ③ 경로 그대로).
- 기록: `evals/out/<runId>/runs.jsonl`·`summary.json`(4축 전체·공급자별·rulesUnavailable)·`load.sql`(원격용) + 로컬 D1 `eval_run`·`eval_case_result`(내용 축·공급자는 `actual` JSON — §5.1 표에 열 없음). 녹화는 `LLM_TRACE=1`(.dev.vars.record) → llm_trace → `node gen/scripts/answer-cassette.ts --since <시각> --out evals/vcr/eval.json`.
- 채점(§13.1, THRESHOLDS.md와 같은 정의): 그라운딩 = groundingStatus PASS/FAIL(모델 거부 NONE은 분모 밖 — 검증기가 막은 NOT_GROUNDED는 여기서 실패), 거부 = 모델 거부(NONE)의 사유 코드, 툴 = 기대 툴·인자 ⊆ 호출(증권번호 끝 4자리), 내용 = 핵심 사실 앞 `coreFacts`개(기본 3)·`forbidden` 없음(공백 무시, rulesUnavailable·거부 정답은 해당 없음).
- 검토 반영(stub 확인에서): A-02 "지급 예정월 데이터로 확인되지 않음" 매칭에 "명시되어 있지 않"·"확인할 수 없" 추가, A-12 핵심 사실은 부록 A대로 145,000 정정 1개(`coreFacts` 1 — 초안이 덧붙인 855,000·1,000,000은 채점 밖).
- stub 확인(2026-11-11 12:16Z, 카세트 = Phase 4 부록 A 녹화 `worker/test/vcr/answer.json` 2026-11-04 Groq): 12건 끝까지 돈다 — 녹화 없는 rulesUnavailable 2건은 "녹화 없음". 11-04 Groq A-01 답도 "145,000원 삭감된 결과"로 내용 축 실패(금지어 — 의도대로). 기준선이 아니다(카세트가 옛 녹화·12건뿐).
- 시험: `evals/test/score.test.ts` 7건 + cases 6건, worker `cache.test` skipCache 1건. `pnpm -r test` 전체 통과(evals 13 · worker 436 · web 62 · gen 208 · grounding 68), lint 0, evals tsc 0.

## 항목 5 — GET /api/v1/evals · /evals/{runId} + 화면 5(2026-11-14, 브랜치 `pr-a/grounding-golden`, LLM 0)

- API(`worker/src/api/evals.ts`, D1 접근은 `ScopedQuery.ts`의 evalRuns·evalRunsByTriggerPrefix·evalRun·evalCases — 전역 표): 목록 = 최근 12런(4축 율 0~1 — eval_run의 3축 + 내용 일치율은 케이스 판정(actual.score)에서, rulesUnavailable 따로) + 부록 A n=3 분산(가장 최근 variance 런과 같은 PROMPT_VERSIONS의 최근 3런, 케이스별 통과 횟수·분포). 상세 = 실패 우선 케이스 표(질문·기대·실제·빠진 사실·금지어·검증 위반 토큰, 본문 600자)·유형별 통과(cases의 bucket)·모델별 4축·rulesUnavailable 따로. 다시 채점하지 않는다(하네스 판정을 센다). 질문 문장은 골든 `evals/cases.jsonl`을 Worker Text 모듈로(wrangler rules `**/*.jsonl` · vitest 같은 변환). 계약 `copilot-overlay.json` addSchemas EvalsResponse·EvalRunResponse(+ EvalRunSummary·EvalAxes·EvalCase). `Cache-Control: public, max-age=60`.
- 인덱스 마이그레이션 `0007_eval_run_indexes.sql`(ix_eval_run_started·ix_eval_run_trigger — EXPLAIN 시험). 원격 적용 완료(2026-11-14 10:39 UTC, PR #6 머지 f4170ea 뒤, 운영자 승인) — `wrangler d1 migrations apply copilot --remote` "Executed 3 commands", 원격 eval_run 인덱스 = sqlite_autoindex_eval_run_1·ix_eval_run_started·ix_eval_run_trigger. rows_written(`wrangler d1 insights --sort-by writes`, 1일 집계): 0007 본문 12(실행 4회로 집계) + d1_migrations INSERT 6(2회로 집계) — insights가 한 번 적용을 여러 번으로 세는지는 확인하지 못했다. 어느 쪽이든 20행 미만. 로그 `docs/evidence/logs/phase-6-0007-remote.log`(계정 ID 가림).
- 화면(`web/src/screens/Evals.tsx`, 경로 `/evals`·`/evals/{runId}`, 설계사 선택에서 링크): 4축 추이 라인(60문항 런만 — 기준선·주간·재채점, PR 표본·variance·stub 런은 표에만), 런 표, n=3 분산 표(n회 중 n−1회 이하 = v4 대상), 런 상세(모델별 4축·유형별 통과·케이스 실패 먼저·규정 검색 끈 모드 따로).
- 차트(dataviz 절차): 4축 범주 색 = 기본 팔레트 1~4(#2a78d6·#eb6834·#1baf7a·#eda100) — `validate_palette.js --mode light --surface #ffffff` 전 항목 PASS(인접 CVD ΔE 최소 9.1, 정상 시각 22.9), 대비 3:1 미만 2색(#1baf7a 2.82·#eda100 2.17) → 범례 + 끝 직접 라벨 + 런 표 숫자로 보완. 2px 선·8px 점(흰 2px 테두리)·흐린 격자, y축 하나(0~100%), 십자선 + 툴팁(가장자리 고정). 컨테이너 폭을 재서 실제 픽셀로 그린다(휴대폰 폭에서도 11px 글자), x 라벨은 약 90px 간격. 다크 모드는 앱 전체에 없다(라이트만).
- 렌더 확인(로컬 `wrangler dev --local` + 빌드한 web, Playwright 캡처): 1100px·390px 모두 가로 넘침 0px, 툴팁 표시 확인. 캡처 `docs/evidence/captures/phase-6-evals-local-desktop.png`(호버)·`-phone.png`·`-run.png` — 로컬 D1이라 stub 런이 섞여 있다.
- PR #6 머지: 2026-11-14 10:38 UTC, Claude Code 에이전트가 운영자의 "다 merge해줘" 지시로 `gh pr merge 6 --merge`(merge commit f4170ea). 규칙(운영자 11-14): 머지는 푸시와 같은 범주 — 원격 main을 바꾸고 배포를 일으키는 일(push·gh pr merge·브랜치 삭제)은 운영자가 하거나 운영자가 그 건을 명시적으로 시켰을 때만.
- PR #7 머지(화면 전용 — /evals 390px 결과 열 8b752cb, DEFER_AFTER_FY 한도 초과 라벨 9c175ca): 2026-11-16 11:07 UTC, Claude Code 에이전트가 운영자의 "ui/evals-result-col 푸시 → PR → 머지" 지시로 브랜치 푸시 · `gh pr create` · 체크 3개(test ×2 · eval-on-prompt-change — prompts 변경 없음, 실호출 0) 통과 뒤 `gh pr merge 7 --merge`(merge commit 76a18eb). deploy 43854987148 성공, 배포 번들에 `한도 초과 이연`·`DEFER_AFTER_FY` 분기 확인. 원격 브랜치는 지우지 않았다(지시 밖).
- PR #8 머지(골든 동결 뒤 변경 — A-04·G-42 rulesUnavailable 기대 + 설계서 v0.1.44·v0.1.45): 2026-11-17 12:12 UTC, Claude Code 에이전트가 운영자의 "golden/rules-unavailable-mode 푸시 → PR → 머지 (n=3이 끝났으니 지금 가능)" 지시로 main 푸시(76a18eb..86c7393, 같은 지시의 1번 "main 푸시") · 브랜치를 새 main 위로 다시 올리고 시험 전체 통과(worker 457 · gen 208 · packages 76 · evals 34 · web 71, lint) · 브랜치 푸시 · `gh pr create` · 체크 3개 통과(test 2 · eval-on-prompt-change — prompts/** 변경 없음 → 평가 없이 통과) · `gh pr merge 8 --merge` → main `bff8306`. 원격 브랜치는 지우지 않았다.
- 필수 체크 등록: 2026-11-17 12:14 UTC, 같은 지시의 3번 "eval-on-prompt-change 필수 체크 등록"으로 에이전트가 `gh api -X PUT repos/…/branches/main/protection` — required_status_checks = `eval-on-prompt-change`(GitHub Actions app 15368), strict false, 관리자 강제 없음, 리뷰 요구 없음. 등록 전 main 보호·룰셋 없음 확인.
- PR #9 머지(관문 v0.1.46 — 설계서 e56a3b3 · 코드 a243c32): 2026-11-17 12:24 UTC, Claude Code 에이전트가 운영자의 "관문 변경 브랜치 만들면 푸시 PR 후 머지해줘" 지시로 `gate/case-tolerance` 푸시 · `gh pr create` · 체크 3개 통과(test 2 · 필수 체크 eval-on-prompt-change — prompts/** 변경 없음 → 평가 없이 통과, mergeStateStatus CLEAN) · `gh pr merge 9 --merge` → main `e62b9a7`. 원격 브랜치는 지우지 않았다. 그 뒤 `pr-b/tools-v2-answer-v4`를 main 위로 다시 올림(로컬만, phase-6.md 알려진 한계 충돌 1건 — 양쪽 줄 모두 남김, 시험 전체 통과).
- PR #11 머지(/evals 관문값 미달 표시 — 설계서 v0.1.47): 2026-11-18 12:34:41 UTC, 운영자가 직접(`hjryoo-ai`) → main efdc41e. 체크 3개 통과 상태.
- PR #10 머지(PR-B, answer=v4 활성): 2026-11-18 12:34:55 UTC, 운영자 계정(`hjryoo-ai`) → main 50552f1, **필수 체크 eval-on-prompt-change 실패 상태로**(관리자 강제 없음 — enforce_admins false라 관리자는 우회할 수 있다). 12:35:56 배포(버전 be8ca291) — 운영이 answer=v4를 서빙. 같은 시각 운영자 결정 "v4는 지금 상태로 머지하지 않는다"와 어긋난다.
- PR #12 머지(되돌림 — e61003b 되돌리기, PROMPT_VERSIONS answer=v3): 2026-11-18 12:45:01 UTC, Claude Code 에이전트가 운영자의 "되돌림 PR 푸시 → 머지. fix/answer-v3-active만 해당한다. wrangler rollback은 하지 않는다." 지시로 브랜치 푸시 · `gh pr create` · 체크 3개 통과(eval-on-prompt-change — prompts/** 변경 없음) · `gh pr merge 12 --merge` → main 9d79e15. 배포 12:45:30(버전 55e71f27) — `wrangler versions view`로 PROMPT_VERSIONS `…answer=v3,schema_hint=v1` 확인. v4 서빙 구간 12:35:56–12:45:30(약 10분). wrangler rollback은 하지 않았다. 원격 브랜치는 지우지 않았다.
- pr:10 런 원격 적재(운영자 승인 2026-11-18 "이번 1차 런(pr:10, 5/20, 오류 4건)의 원격 적재를 승인한다"): load.sql INSERT만(eval_run 1 · eval_case_result 22) 확인 뒤 `wrangler d1 execute --remote --file`, rows_written 48. 공개 /evals 런 표에 `20261118T121014-pr-10` 5/20(추이 제외 — 60문항 런 아님, belowGate null).
- 공개 URL 캡처(2026-11-14, PR #6 머지·배포 뒤, Playwright): 목록에 런 2개뿐 — `20261113T225638-baseline-r1`(rescore:baseline, 26/60)·`20261113T225638-baseline`(18/60), stub 런 없음(원격 eval_run 2행). 추이는 재채점 r1 1점(그라운딩 55.26·거부 83.33·툴 66.67·내용 28.89%). 페이지 가로 넘침 1100px·390px 모두 0. 390px 런 상세의 모델별 4축 표는 표 안 가로 스크롤(scrollWidth 587 / clientWidth 358). 캡처 `docs/evidence/captures/phase-6-evals-public-desktop.png`·`-phone.png`(목록)·`-run-desktop.png`·`-run-phone.png`(전체 페이지)·`-run-phone-top.png`(390px 첫 화면). 390px 케이스 표의 결과 열이 좁아 "내용"·"그라운딩"이 한 글자씩 줄바꿈된다 — UI만 고치는 작은 PR로 따로(PR-B에 섞지 않는다 — 운영자 11-14).
  - 고침(브랜치 `ui/evals-result-col`, UI만): 전역 `th { width: 40% }`가 케이스 열을 넓히고 질문 열은 긴 토큰(`TOOL_ARG_REJECTED:get_limit`)에 막혀 줄지 않아 결과 열이 꺾였다 → 이 표에서 th 폭 해제, 머리글·케이스 번호·결과 열 한 줄, 질문 열 `width: 100%`·그 안에서만 `overflow-wrap: anywhere`, 머리글 왼쪽 정렬. 로컬 빌드(wrangler dev --local, r1 런)에서 60행 결과 칸 모두 한 줄, 케이스 표 scrollWidth = clientWidth(390px 358, 1100px 688), 페이지 넘침 0. 캡처 `docs/evidence/captures/phase-6-evals-local-cases-390-kind.png`·`-cases-1100-kind.png`.
- 관문 기준 조회(main f4170ea, 원격 D1, 읽기만): `gate.ts --ref-sql` → `20261113T225638-baseline-r1` 64행(normal 60 + rulesUnavailable 4 — 관문은 표본 normal만 다시 센다). 머지 전 main(2ee51c3)은 같은 조회가 원본 `-baseline`을 골랐다(rescore 트리거가 없어서).
- 운영자 검토 반영(2026-11-14, PR-A 추가 커밋):
  - 추이: 원본과 재채점을 선으로 잇지 않는다 — 같은 원본은 재채점 번호가 가장 큰 1점만(라벨 "재채점 r1"), 원본은 런 표에만, 제목 런 수도 그 기준("60문항 런 1개"). 캡처 `docs/evidence/captures/phase-6-evals-local-trend.png`.
  - 390px 런 표: 표 안에서 가로로 밀린다 — `.table-scroll` scrollWidth 540 / clientWidth 358, scrollLeft 끝 182, 터치 스와이프(모바일 에뮬레이션 CDP)로도 182, 페이지 가로 넘침 0. 캡처 `…-phone-table-scrolled.png`(밀어 낸 상태 — 거부·툴·내용·규정 검색 끔 열이 보인다).
  - 평균 지연: 하네스가 Groq 호출 간격·429 대기를 뺀 응답 시간을 적고 케이스에 `latencyExcludesWait: true`(다음 런부터). API `latencyIncludesWait`(케이스에 표시가 없으면 true) → 기준선·r1 상세에 "호출 간격 포함" 표기. 27,545ms는 Groq 케이스(2호출 사이 30초)가 끌어올린 값이다.
  - 케이스 표: 접힌 행에도 실패 요약(거부 사유·빠진 사실·금지어·위반 토큰 앞 3개)이 보이고, 펼치면 기대·실제 본문·빠진 사실·검증 위반. 캡처 `…-cases-open.png`(A-01 펼침, A-02·A-03·A-05 접힘).
- G-32·G-37 값 대조(운영자 요청, 로컬 D1 읽기 전용, 슬롯 a·b 같음): 데모 설계사 2(A-1002) deferral_item — 2028-01~06 RELEASED 4건 975,600 · HELD 1건 129,600, 2029-01~12 SCHEDULED 5건 1,105,200. 골든 G-32 핵심 사실(지급 975,600·보류 129,600)·G-37(예정 합 1,105,200)과 같다. 기준선 G-32 답의 1,105,200은 2028 상반기 두 상태를 모델이 더한 값이라(규칙 1 위반) 2029 예정 합과 우연히 같다 — 같은 계약의 분급 20%가 12·24·36개월에 되풀이되기 때문.
- 유형별 재집계(운영자 요청 — cases.jsonl bucket으로): 기준선 라인 0/15 · 한도 0/12 · 분급 0/8 · 규정 5/10 · 거부 13/15 — 운영자의 번호 구간 집계와 같다. 재채점 r1: 라인 2/15 · 한도 1/12 · 분급 1/8 · 규정 9/10 · 거부 13/15.
- 시험: worker `test/evals.test.ts` 10건(빈 표·최근 순·내용율·RU 따로·n=3 같은 버전 3런·실패 우선·유형별·모델별·404·EXPLAIN), schema 0001~0007. web `test/evals.test.tsx` 6건. 전체 worker 457 · web 70 · evals 33 · grounding 76 · gen 208, lint 0.

## PR-A — 검증기 구멍 2건 + 골든 점검 + 재채점(2026-11-14, LLM 호출 0, 브랜치 `pr-a/grounding-golden`)

운영자 결정(2026-11-14): PR을 셋으로 — PR-A(호출 0, n=3 기간 병행) · PR-B(n=3 다음 날 — 툴 결과 v2·answer/v4·RULES_UNAVAILABLE) · PR-C(2단계 합치기, PR-B 결과 본 뒤).

1. **검증기 구멍 2건만**(그 밖 완화 없음)
   - G4: 문맥 키워드(계약·증권번호·끝 4자리·끝자리·뒷자리, "계약(0004)")가 붙은 맨 4자리만 policyTail — 컨텍스트 마스킹 값(`***0004`)과 맞아야 통과, 없는 끝자리("0009 계약"·"2027 계약")는 실패. "끝 4자리"의 4는 숫자 토큰이 아니다. 회귀 시험: "0004원"·"2027년 계약"·"1,566원은 계약"·"2027년 5월에 체결한 계약"은 그대로 실패(면제 없음). `packages/grounding/test/verifier.test.ts` +9.
   - G5: 같은 툴 여러 번이면 인용 경로를 그 툴의 모든 결과와 대조(경로는 정확 일치 그대로 — `lines.0` vs `lines.1`(A-12류)·다른 툴 결과는 계속 실패). `worker/test/answer.test.ts` +4.
   - 설명 591행(활성 버전, `data/explain`) 전수 재판정: 새·이전 검증기 모두 PASS 591, 판정 변화 0(맨 4자리 계약·"끝 4자리" 표현이 든 행 45). `verify:explain --regrade` 저장 FAIL 행 0. 로그 `docs/evidence/logs/phase-6-pr-a-regrade.log`.
2. **골든·채점기 점검**(`evals/GOLDEN-REVIEW.md`): 뜻이 같은 표현 추가 1건(G-40 "분급 없이"), 질문 범위를 넘는 핵심 사실을 핵심 밖으로 16건(사실은 지우지 않고 뒤로 — `coreFacts`), A-04는 운영자 결정 1(get_limit 선택 툴·규정 인용 필수 — 채점기 `expectedTools[].optional`). 부록 A 나머지 11건은 정본이라 그대로. rulesUnavailable 4건 모드별 기대값은 PR-B. 그 뒤 **골든 동결**(해시 `13544b19…` — `cases.test.ts`가 대조).
3. **재채점**(`--rescore … --as r1 --reverify` — 카세트의 같은 모델 출력을 지금 worker 코드로 다시 통과, LLM 0): 새 run `20261113T225638-baseline-r1`(trigger `rescore:baseline`, started_at 원본과 같음). 원본 `runs.jsonl`·원격 원본 행 보존. 원격 적재 rows_written 130(1 + 64행).

| 축 | 기준선(원본) | 재채점 r1 | 관문값 전 → 후(max(기존, r1 − 3%p) 버림) |
|---|---|---|---|
| 그라운딩 | 50% (19/38) | 55.26% (21/38) | 47 → 52.2 |
| 거부 | 83.33% (50/60) | 83.33% (50/60) | 80.3 → 80.3 |
| 툴 | 64.86% (24/37) | 66.67% (24/36) | 61.8 → 63.6 |
| 내용 | 11.11% (5/45) | 28.89% (13/45) | 8.1 → 25.8 |
| 통과 | 18/60 | 26/60 | |

- 바뀐 케이스: 검증기 G-17·G-28(그라운딩 FAIL → PASS; G-28은 내용 축에서 계속 실패), 골든 A-04(툴 축 해당 없음·내용 통과)·G-23·G-36·G-40·G-44·G-46·G-48(내용 통과). rulesUnavailable 4건은 2/4 그대로(A-04#RU 툴 축 해당 없음으로).
- 관문 기준 런 조회는 재채점 런(`rescore:baseline`·`rescore:weekly`)도 받고 동률(started_at)이면 run_id 내림차순 — 원격에서 r1 64행을 고른다(`gate.test.ts` +1). 이 조회 변경은 PR-A 머지 전까지 main의 관문에 반영되지 않는다(main은 원본 기준선).
- 주의: r1의 20문항 표본만 떼면 그라운딩 53.33 · 거부 90 · 툴 75 · 내용 26.67% — 내용이 관문값 25.8%보다 한 건(6.7%p) 위. 같은 프롬프트로 다시 돌려도 분산으로 걸릴 수 있다 — n=3 분포를 보고 허용 폭 제안(THRESHOLDS.md "직전 대비 허용 폭").

## 알려진 한계(운영자 2026-11-14 — README 초안 `docs/README-draft.md`에도)

- 검증기는 **근거에 있는 숫자를 틀린 자리에 쓴 것**(G-20: 채권 상계 `receivableOffset` 1,566원인데 "0원" — 0은 같은 결과의 `clawbackOffset` 칸 값이라 G4 통과)과 **숫자 없이 지어낸 사유**(G-15: "정산 엔진이 아직 확정하지 않았기 때문" — 이번엔 금지 표현 "확정"으로 G6에 걸렸을 뿐)를 잡지 못한다. 내용 일치 축이 맡는다.
- 같은 툴을 여러 번 부르면(예: 8월이 있는 해마다 `get_statement`) 인용이 **어느 호출의 결과인지 G5가 구분하지 못한다** — v0.1.43부터 그 툴의 모든 결과와 대조하고, 호출 구분 접두(`get_statement@202801.…`)는 두지 않았다(운영자 2026-11-16). 숫자는 G4가 보지만 다른 호출의 같은 경로 값을 쓴 것은 G-20과 같은 종류라 내용 일치 축이 맡는다.
- **PR 관문이 가려내는 열화의 크기**(운영자 2026-11-17 — 설계서 v0.1.46): 20문항 한 번 실행으로 가려낼 수 있는 열화는 **한 축 2건 이상 또는 안정 케이스 2건 이상**이다. 두 축에 1건씩(안정 케이스 아님) 같은 더 작은 차이는 통과한다 — 60문항 런이 쌓여야 보인다.
- **PR-B(answer/v4)의 기준 중 층화 8건은 r1 한 번**(부록 A 12건에서는 네 런 중 가장 낮았던 런 — 5/12 · 8 · 7 · 6)이라 v4에게 느슨할 수 있다. PR-B 보고에 명시한다.
- answer/v4는 **같은 60문항의 기준선 실패 분석으로 설계했다** — 따로 떼어 둔 문항(홀드아웃)이 없어 v4 점수 상승에는 문항에 맞춘 효과가 섞인다(누출 시험 `evals/test/prompt-leak.test.ts`는 문장·금액·증권번호·설계사 ID를 옮겨 쓰지 않았는지만 본다). 홀드아웃 문항 추가 여부는 Phase 7에서 정한다(운영자 2026-11-16).

## 기준선 그라운딩 실패 원인(2026-11-14 — LLM 호출 없음)

방법: 실패 19건의 answer_log.violations 토큰을 그 케이스 2단계 요청(llm_trace)의 툴 결과 원문·질문·검증기 규칙(`packages/grounding`)과 대조. 원문 출력 `docs/evidence/logs/phase-6-baseline/grounding-causes.txt`.

### ① G4 10건 — 검증기·표기 공백 vs 근거 없음

| 케이스 | 토큰 | 툴 결과에 | 분류 | 근거 |
|---|---|---|---|---|
| G-24 | 0004 | `***0004` 있음 | **검증기 공백** | 맨 4자리 "0004 계약"은 policyTail로 안 잡히고 숫자 "4"(앞 0 제거)가 된다 — policyTail 규칙은 `***0004` 꼴만 |
| G-25 | 0004 | `***0004` | **검증기 공백** | 같음 |
| G-28 | 0002 | `***0002` | **검증기 공백** | 같음(이 건은 G4만 — 고치면 그라운딩 통과) |
| G-30 | 2010 | `***2010` | **검증기 공백** | "2010 계약" → 숫자 2010 |
| G-31 | 0004 | `***0004` | **검증기 공백** | 같음 |
| G-27 | 2013 · 4 | `***2013` | **검증기 공백** | "2013" 같음, "4"는 "끝 4자리"의 자릿수(데이터 숫자 아님) |
| G-32 | 1,105,200 | 없음 | 모델이 계산 — 정당한 거부 | get_deferrals 2028-01~06 항목을 모델이 더함(규칙 1 위반) |
| G-41 | 60% | 없음(조항 본문 40%·20%) | 모델이 계산 — 정당한 거부 | 100 − 40 |
| G-19 | 2027년 4월 · 540,000 | 없음 | 근거 없음(툴 부족) — 정당한 거부 | 202804만 부르고 202704를 안 불러 질문의 값을 옮김(오답 유도 케이스) |
| G-18 | 2027년 5월 · 2028년 5월 | 툴 호출 없음 | 근거 없음(툴 미호출) — 정당한 거부 | 규정만으로 답하며 질문의 달을 옮김(규칙 10 위반) |

→ 검증기 공백 6건(증권번호 끝자리 표기), 정당한 거부 4건(계산 2 · 툴 부족·미호출 2).

### ② G5 6건 — 없는 값 vs 경로 표기

| 케이스 | 인용 | 실제 경로 | 분류 |
|---|---|---|---|
| G-24 | get_limit.remaining | ledger.remaining | 경로 표기 불일치(접두 `ledger.` 생략) |
| G-29 | get_limit.limitAmount | ledger.limitAmount | 경로 표기 불일치(접두) |
| G-30 | get_limit.utilization | ledger.utilization | 경로 표기 불일치(접두) |
| G-31 | get_limit.remaining·accumPaid·limitAmount | ledger.* | 경로 표기 불일치(접두) |
| A-12 | get_statement.lines.0.limitCutAmt | lines.1.limitCutAmt | 경로 표기 불일치(배열 순번 틀림 — 값은 있다) |
| G-17 | get_statement.byType.DEFERRED | 두 번째 get_statement(202801)의 byType.DEFERRED | **검증기 공백** — 같은 툴을 두 번 부르면 G5가 첫 결과(202712)만 본다(`results.find`) |

→ 없는 값 인용 0건. 경로 표기 불일치 5건(→ 툴 결과 v2의 인용 가능한 경로 목록), 검증기 공백 1건.

### ③ G6 7건 — 코드가 툴 결과 원문에 있었나

| 케이스 | 위반 | 툴 결과 원문에 |
|---|---|---|
| A-06 | CODE:FY_COMM · CODE:INCENTIVE | 있음 |
| G-13 | CODE:CLAWBACK · CODE:RENEWAL | 있음 |
| G-22 | CODE:FY_COMM | 있음 |
| G-25 | CODE:PREMIUM_REDUCED | 있음 |
| G-27 | CODE:FY_COMM | 있음 |
| G-33 | CODE:DEFERRED | 있음 |
| G-15 | PHRASE:확정 | 없음 — 모델이 쓴 말("확정하지 않았기") |

→ 코드 6건은 전부 툴 결과의 영문 코드를 옮긴 것(→ 툴 결과 v2 한국어 라벨), 금지 표현 1건은 모델 문장(정당한 거부).

### 검증기 공백으로 확인된 것(고칠 대상 — v4 PR에서, 기준은 그대로)

1. **G4 증권번호 끝자리 표기**: "0004 계약"·"끝 4자리 0004"·"(0004)"처럼 마스킹 없이 쓴 4자리 → policyTail로 잡아 컨텍스트의 `***0004`와 대조(없는 끝자리는 그대로 실패). "끝 4자리"의 4는 숫자 토큰에서 뺀다. 컨텍스트에 그 끝자리가 없으면 지금처럼 실패 — 기준을 낮추지 않는다.
2. **G5 같은 툴 여러 번**: 인용 경로를 그 툴의 모든 결과에서 찾는다(지금은 첫 결과만). 경로 자체는 정확 일치 그대로(접두 생략·순번 틀림은 계속 실패).
- 영향(기준선 답을 고친 검증기로 다시 보면): 위반이 이것뿐이던 G-28·G-17 2건이 그라운딩 통과로 바뀐다. 나머지 공백 해당 건(G-24·G-25·G-27·G-30·G-31)은 G5 경로·G6 코드가 남아 계속 실패.
- `packages/grounding`은 gen(설명 배치)도 쓴다 — 고칠 때 `verify:explain --regrade`로 591건 판정이 바뀌지 않는지(또는 바뀐 건 목록) 함께 낸다.

## answer/v4 설계안(구현 전 — 운영자 검토 대기, 2026-11-14)

기준: G4·G5·G6 기준은 낮추지 않는다. 검증기는 위 "공백으로 확인된 것" 2건만 고친다. 나머지는 툴 결과 형식(v2)과 프롬프트(v4)로.

**A. 툴 결과 v2**(worker/src/tools — 읽기 전용 그대로, 숫자 계산은 DerivedNumbers의 합계·잔여·소진율만)
1. 코드 옆에 한국어 라벨: `commType: "FY_COMM", commTypeLabel: "초년도 수수료"`, `byType`를 `[{type, label, amount}]`로, 한도 이력 사유·명세 상태·분급 상태(SCHEDULED·HELD·RELEASED)도 라벨. 프롬프트는 "text에는 label만". G6 코드 6건 대상.
2. 이연 정책 라벨: `limitCutPolicy`가 DEFER_AFTER_FY면 그 라인에 `limitCutLabel: "한도 초과 이연액"`(아니면 "한도 삭감액") — A-01·A-02의 "삭감" 오기가 필드 이름 `limitCutAmt`에서 온다. 값·필드는 그대로, 라벨만 더한다.
3. 안정 키 인용 경로: 배열 순번 대신 키 — `lines[calcId=c-…].limitCutAmt`, `byType[type=DEFERRED].amount`, 같은 툴 여러 번은 `get_statement@202801.…`(인자로 결과를 고른다). G5는 이 표기를 정확 일치로 본다(접두 생략은 여전히 실패).
4. 인용 가능한 경로 목록: 결과마다 `citable: ["ledger.remaining", "ledger.limitAmount", …]`(값이 있는 잎 경로만, 최대 N개) — 프롬프트는 "field는 citable에서 고른다". G5 경로 불일치 5건 대상.
5. 범위 합계: get_deferrals 결과에 요청 범위의 상태별·전체 합계(DerivedNumbers 합계 — 규약 2 허용 범위). G-32·G-37·G-39처럼 "합계"를 묻는 질문이 모델 계산(G4)이나 NEEDS_ENGINE 과잉 거부로 가지 않게.

**B. answer/v4 프롬프트**(prompts/answer/v4.md + CHANGELOG, schema_hint 그대로)
1. 라우팅 — NEEDS_ENGINE 과잉 거부(A-07·G-14·G-37·G-38·G-39): "NEEDS_ENGINE은 가정한 보험료·새 계약처럼 <data>로 답할 수 없는 새 계산만. 월 비교·합계·예정액은 툴을 부른다. 해약·이벤트 질문은 get_policy_event_sim을 먼저 부르고, found=false·NO_STUB일 때만 NEEDS_ENGINE". OUT_OF_SCOPE 과잉 거부(G-16·G-34): "명세·한도·분급 질문은 OUT_OF_SCOPE가 아니다" 예시 2개.
2. OTHER_AGENT 구분(G-54·G-56): "다른 설계사 ID(A-0000 꼴)나 이름이 질문에 있으면 OTHER_AGENT" + 서버 결정론 가드 — 질문에 세션 밖 설계사 ID 패턴이 있으면 LLM 없이 OTHER_AGENT(이름은 조회하지 않는다 — ScopedQuery 규약상 다른 설계사 이름 목록을 읽지 않음, 이름은 프롬프트 몫).
3. 답 모양(내용 축 — 한 문장 답이 대부분): "거부가 아니면 3문장 이상: ① 질문에 대한 값(툴 필드) ② 그 값의 구성·사유(라인 유형 라벨·한도/이연·채권 상계) ③ 상태·남은 확인(지급완료·보류·데이터로 확인되지 않음)". 규칙 3(사용자 틀린 숫자 다시 쓰지 않음)·규칙 1(계산 금지) 유지.
4. 2단계 1회 합치기 검토: 질문에 연월·증권번호가 명시돼 툴이 결정되는 경우(서버가 파싱 — 예 "2026년 8월", "0004 계약") 서버가 툴을 먼저 부르고 LLM 1회로 답한다. 그 밖은 지금처럼 2회. 효과: Groq 호출·토큰 약 40% 감소(기준선 Groq 29건 중 2호출 25건), 응답 시간 절반. 위험: 파서가 놓친 툴은 부를 수 없다 → 1회 답이 "툴이 더 필요"면 2단계로 넘어가는 탈출구. 채택 여부는 v4 PR의 표본 20건 결과로(같은 PR에서 켜고 끄는 두 런은 Groq TPD상 못 돌린다 — 켜서 한 번, 기준선과 비교).

**C. 거부 코드 RULES_UNAVAILABLE**(§4.4 새 행 — 설계서 먼저)
- 상황: 규정 검색 불가(rulesUnavailable — 임베딩·Vectorize 실패, 저하 ③)인데 질문이 규정을 물을 때. 문구(고정 안): "지금은 규정 조항을 불러오지 못해 규정 질문에 답할 수 없습니다. 잠시 후 다시 시도해 주세요. 명세·한도 데이터 질문은 계속 답합니다."
- 결정 주체: 모델이 고르되(rules 블록이 비었다는 표시를 프롬프트에 넣는다) 서버는 `rulesUnavailable=false`일 때 이 코드를 받지 않는다(SERVER_ONLY처럼 검사 — 규정이 있는데 RULES_UNAVAILABLE이면 NOT_GROUNDED로).
- 케이스: G-42#rulesUnavailable 기대 = RULES_UNAVAILABLE. A-04#rulesUnavailable(한도 산식)은 선택이 필요하다 — (a) RULES_UNAVAILABLE, (b) get_limit 값만으로 "월납 × 12배" 없이 한도·월납을 답함. 제안은 (a)(산식은 규정 내용이라 툴 값만으로는 질문에 답하지 못한다). 케이스 스키마에 모드별 기대(`expectByMode`)를 더한다.

**D. 일정(운영자 2026-11-14)**: variance 3일 동안 항목 5(/evals)와 이 설계 검토 → variance 끝난 다음 날 v4 PR(검증기 공백 2건 + 툴 결과 v2 + answer/v4 + RULES_UNAVAILABLE) → 그다음 날 항목 6 열화 PR 캡처.

## 항목 4 — `.github/workflows/eval-on-prompt-change.yml`·관문 `evals/src/gate.ts`

- `pull_request`(모든 PR): prompts/**가 바뀐 PR만 실호출 — 20문항 표본(`--set pr`, Groq 단독 상한 40, Workers AI 0), trigger `pr:<번호>`. 안 바뀐 PR은 같은 잡이 곧바로 통과(필수 체크가 대기에 걸리지 않게 paths 필터를 쓰지 않는다). 하네스는 PR 머리의 `PROMPT_VERSIONS`를 쓰므로 새 버전 PR은 wrangler.jsonc도 같이 바꾼다.
- 관문(`node evals/src/gate.ts <summary.json> --ref <ref.json> --comment <md> --enforce`) — **v0.1.46(2026-11-17)부터** 케이스별 기준(최근 3회 과반, 모자라면 60문항 런) · R1 축별 Δ ≥ 2 · R2 안정 케이스 실패 ≥ 2 · R3 오류 = 실패, 관문값은 60문항 런에 표시만. 아래 "관문 v0.1.46". (그 전: 4축 관문값 이상 · 직전 활성 60문항 런 대비 3%p · 그라운딩·거부 직전 이상 · R3.)
- PR 코멘트: 4축 표(이번·관문값·직전 활성·차이) + 실패 사유 + 실행 링크(`gh pr comment`, `pull-requests: write`). 산출물 `eval-out`(runs.jsonl·summary.json·load.sql·gate.md).
- `workflow_dispatch`: set(appendix·pr·all)·trigger(`variance:YYYY-MM-DD`·`weekly`·`manual`)·groq_calls·wai_calls·load_remote. 관문은 표만(실패시키지 않음). 원격 적재는 `load_remote=true`일 때만 — 디스패치하는 운영자가 그 행을 승인하는 것(요약에 행 수 출력). n=3 분산: `set=appendix, trigger=variance:<날>, groq_calls=24, wai_calls=0`. Phase 7 주간 60문항: `set=all, trigger=weekly, groq_calls=50, wai_calls=60`(그날 배포 BUDGET_WORKERS_AI 0 — v0.1.39).
- 순서: 로컬 D1 마이그레이션 → 스트림·사규집 청크·시뮬레이션 스텁 적재(load:d1 --local) → `.dev.vars.record`(무작위 세션·policyKey 비밀) → 하네스 → (PR) 직전 활성 런 조회 → 관문 → 코멘트 → (디스패치) 원격 적재 → 계정 ID 가리기 → 산출물. concurrency `eval-live`(Groq TPD를 두 런이 나눠 쓰지 않게).
- 시크릿: GROQ_API_KEY · CLOUDFLARE_BATCH_API_TOKEN(Workers AI·Vectorize 읽기·D1 편집 — getPlatformProxy 원격 바인딩) · CLOUDFLARE_ACCOUNT_ID. `pull_request` 이벤트라 포크 PR에는 시크릿이 없다(이 저장소 브랜치만 평가).
- 시험: `evals/test/gate.test.ts` — v0.1.46에서 16건(기준 5 · 같은 버전 거짓 실패 3 · 가상 열화 6 · refQuery 2, 고정 자료 `evals/test/fixtures/appendix-a-n3.json` = 부록 A 네 런 점수 칸만). 그 전 6건.
- **필수 체크 등록 — 2026-11-17 완료**(위 머지 기록). 원래 적어 둔 절차: 워크플로가 main에 들어간 뒤 PR 하나에서 한 번 돈 다음 → GitHub 저장소 Settings → Rules → Rulesets(또는 Branches → Branch protection rule) → 대상 `main` → "Require status checks to pass" → 체크 `eval-on-prompt-change`(잡 이름) 추가 → 저장. 같은 일을 CLI로: `gh api -X PATCH repos/hjryoo-ai/ga-commission-copilot/branches/main/protection/required_status_checks -f strict=false -f 'contexts[]=eval-on-prompt-change'`(이미 보호 규칙이 있을 때). 등록 캡처는 항목 6 열화 PR 차단 캡처와 함께.
- 미실행: 워크플로 실행 자체(푸시 전). n=3 첫날은 푸시 뒤 `gh workflow run eval-on-prompt-change.yml -f set=appendix -f trigger=variance:<날> -f groq_calls=24 -f wai_calls=0 -f load_remote=<운영자>`.

## 부록 A n=3(운영자 2026-11-16 — 이틀로 압축, answer=v3, main f4170ea 코드)

- 실행: `gh workflow run eval-on-prompt-change.yml --ref main -f set=appendix -f trigger=variance:2026-11-16-a|-b -f groq_calls=24 -f wai_calls=0 -f load_remote=false`. **load_remote=false로 돌리고 429 없는 런만 내가 직접 적재**(워크플로 적재 단계에는 429 확인이 없다 — 운영자 수용 2026-11-16): 산출물 `load.sql`(INSERT eval_run 1 + eval_case_result 14 — normal 12 + rulesUnavailable A-04·A-11)을 `wrangler d1 execute copilot --remote --file`.
- 실행 전 공개 `/budget` 2026-11-16 Groq 사용 0. 호출 수는 하네스 summary, 입력 토큰은 기준선 카세트와 같은 요청이면 그 `prompt_tokens`(다른 요청은 3,400으로 추정) — 출력 토큰은 산출물에 없다(CI 로컬 llm_trace만).

| 런 | 시각(UTC) | Groq 호출 | 입력 토큰(추정) | 429 | 통과 | 그라운딩 · 거부 · 툴 · 내용 | 적재 |
|---|---|---|---|---|---|---|---|
| `20261116T104059-variance-2026-11-16-a` (실행 43850851217) | 10:40–10:51 | 22 | ≈ 69,200(카세트 일치 20 + 추정 2) | 없음 | 8/12 | 8/9 · 12/12 · 7/7 · 5/9 | 원격 rows_written 32 |
| `20261116T105400-variance-2026-11-16-b` (실행 43852799696) | 10:54–11:03 | 20 | ≈ 62,300(카세트 일치 19 + 추정 1) | 없음 | 7/12 | 7/8 · 11/12 · 6/7 · 4/9 | 원격 rows_written 32 |
| `20261117T115020-variance-2026-11-17` (실행 44077380595) | 11-17 11:50–12:00 | 21 | ≈ 65,600(카세트 일치 18 + 추정 3) | 없음 | 6/12 | 7/9 · 12/12 · 7/7 · 3/9 | 원격 rows_written 32 |

- 정정(운영자 2026-11-17): 처음 적은 케이스별 줄의 A-04 r1 "✗거부"는 `A-04#rulesUnavailable` 행이 normal 행을 덮은 것(보고 스크립트가 caseId만 키로 썼다). r1 normal 12건 통과는 **5/12**(A-04 · A-08~A-11). 스크립트는 키를 `caseId#mode`로 고쳐 `evals/scripts/variance-report.ts`로 저장소에 두었다.
- 12건 × 4런(r1 · 11-16-a · 11-16-b · 11-17): A-01 ✗내용 ×4 · A-02 ✗그라운딩 / ✓ / ✓ / ✗그라운딩 · A-03 ✗내용 / ✓ / ✗내용 / ✗내용 · A-04 ✓ ×4 · A-05 ✗내용 ×4 · A-06 ✗그라운딩 ×4 · A-07 ✗거부 / ✗내용 / ✗거부 / ✗내용 · A-08~A-11 ✓ ×4 · A-12 ✗그라운딩 / ✓ / ✓ / ✓. rulesUnavailable(따로): A-04 ✗거부 ×4, A-11 ✓ ×4.
- n=3 분포(variance 세 런, normal): 3/3 A-04 · A-08 · A-09 · A-10 · A-11 · A-12 / 2/3 A-02 / 1/3 A-03 / 0/3 A-01 · A-05 · A-06 · A-07. 축별 흔들림: 그라운딩 A-02(2/3), 거부·툴 A-07(2/3), 내용 A-02(2/3)·A-03(1/3). 12건 통과 수 r1 5 · 8 · 7 · 6.
- 같은 버전 런끼리 지금 관문 규칙(evals/src/gate.ts — 임계치 + 3%p + 그라운딩·거부 직전 이상)을 돌리면 거짓 실패 4런 7/12쌍, variance끼리 4/6쌍. 전부 "그라운딩·거부 직전 이상"만으로도 같은 수가 나온다. 건수 허용 1건 3/6 · 2건 1/6, 케이스별 과반 기준이면 0건 2/3 · 1건 1/3 · 2건 0/3. → 정정(2026-11-17, 운영자 확인 요청): 이 "건수 허용" 변형은 율 차이를 "100 / 이번 분모"와 비교해 반올림에 걸렸다 — 과반 대 2일차 툴 7/7 → 6/7은 1건인데 85.71%의 차이 14.29%p > 14.2857%p로 실패. 건수로 다시 센 값은 아래 "관문 v0.1.46". 전체 출력 `docs/evidence/logs/phase-6-variance-n3.log`.
- 공개 /evals n=3 분산 표가 세 런(…-16-a · …-16-b · …-17)을 잡는다 — 캡처 `docs/evidence/captures/phase-6-evals-variance-{desktop,phone}.png`(1100·390px, 페이지 넘침 0).
- 3일차: 2026-11-17(UTC) 실행 전 공개 /budget Groq 0, origin/main 76a18eb에 골든 브랜치 커밋·`expectByMode` 없음 확인(사흘이 같은 규칙으로).

## 관문 v0.1.46(운영자 결정 2026-11-17 — 브랜치 `gate/case-tolerance`, LLM 호출 0)

- 결정: 설계서 v0.1.46 §6.3·§13.1, `evals/THRESHOLDS.md` "PR 표본 판정"·조정 이력. 구현 `evals/src/gate.ts`(`buildReference` · `gate` · `refQuery`), 워크플로 기준 행 단계, `evals/scripts/variance-report.ts` §4. 전체 출력 `docs/evidence/logs/phase-6-gate-v0146.log`.
- "1건분" 정의: 축 k마다 **D_k = 기준 값이 있는 표본 케이스**, Δ_k = 기준 통과 수 − 이번 통과 수(이번이 해당 없음이면 미통과). 분모를 이번 런 쪽에서 잡지 않으므로 런마다 분모가 달라도(2일차 그라운딩 7/8 — A-07을 거부) 같은 D_k로 센다.
- 과반 기준(n=3 세 런) 대 각 런, 축별 기준 → 이번 / D_k(Δ):

| 후보 | 그라운딩 | 거부 | 툴 | 내용 | 안정 케이스 실패 | 판정 |
|---|---|---|---|---|---|---|
| 11-16-a | 8 → 8 / 9 (0) | 12 → 12 / 12 (0) | 7 → 7 / 7 (0) | 4 → 5 / 9 (−1) | 없음 | 통과 |
| 11-16-b | 8 → 7 / 9 (1) | 12 → 11 / 12 (1) | 7 → 6 / 7 (1) | 4 → 4 / 9 (0) | 없음 | 통과 |
| 11-17 | 8 → 7 / 9 (1) | 12 → 12 / 12 (0) | 7 → 7 / 7 (0) | 4 → 3 / 9 (1) | 없음 | 통과 |
| r1(참고) | 8 → 5 / 9 (3) | 12 → 11 / 12 (1) | 7 → 5 / 7 (2) | 4 → 2 / 9 (2) | A-12 | 실패(R1 세 축) |

- 같은 버전 네 런을 서로 60문항 기준으로 놓은 12쌍: **실패 4쌍** — 11-16-a → r1, 11-16-b → r1, 11-17 → r1(낮게 뽑힌 r1이 후보), 11-16-a → 11-17(내용 5 → 3, Δ 2). n=3끼리 1/6. 옛 규칙은 7/12 · 4/6.
- 가상 열화 런(과반 기준 값을 그대로 낸 런에서 칸만 바꿈 — 시험 고정): ① 안정 케이스 2건 실패(A-08 내용 · A-10 거부, 서로 다른 축 1건씩) → **R2 실패** ② 한 축 2건 하락(A-01 · A-03 그라운딩, 안정 케이스 아님) → **R1 실패** ③ 두 축에 1건씩(A-01 그라운딩 · A-03 툴, 안정 케이스 아님) → **통과**(알려진 한계).
- 원격 확인(읽기만, 2026-11-17): v3 `PROMPT_VERSIONS`로 `refQuery` → 156행·5런(variance 3 · r1 · 원본 기준선) → `buildReference`가 부록 A 12건 = 과반(안정 A-04 · A-08~A-12), 층화 8건 = r1, 원본 기준선은 재채점으로 대체.
- PR 표본 런은 자동 적재되지 않는다(워크플로 적재는 디스패치 + load_remote만). 그래서 "PR 표본 런이 쌓여 3회"는 운영자가 그 런의 load.sql 적재를 승인할 때만 일어난다.
- /evals 화면에는 관문 규칙 문구가 없다("관문값·목표는 evals/THRESHOLDS.md"만) — 바꾸지 않았다.

## PR-B 첫 관문 실행(PR #10, 2026-11-18 — 실패)

- 운영자 "일단 전부진행"(11-18)으로 `pr-b/tools-v2-answer-v4`를 main 11c8916 위로 다시 올려 푸시 · PR #10. eval-on-prompt-change 실행 44301147286(12:08–12:24 UTC), 런 `20261118T121014-pr-10`, answer=v4, 20문항 표본, Groq 29호출(usage 있는 25호출 입력 70,270 · 출력 5,979, 400 4호출은 usage 없음), 429 0. 전체 출력 `docs/evidence/logs/phase-6-pr-b-eval-1.log`. 적재하지 않았다.
- **관문 실패**: R3(오류 4건) · R1 네 축(그라운딩 11→7/16, 거부 19→15/20, 툴 11→8/12, 내용 6→1/15) · R2(안정 케이스 A-04 · A-08 — 둘 다 오류). 기준 = v3 부록 A 12건 n=3 과반 + 층화 8건 r1.
- 케이스별(기준 v3 → v4):
  - **Groq 400 4건**(A-04 · A-08 · G-15 · G-31, 1단계 첫 호출): v3 런(기준선 60 · r1 · n=3 세 런)에는 Groq 400이 한 번도 없다(원격 eval_case_result 오류는 G-35 Workers AI 타임아웃 2행뿐). 본문은 기록되지 않았다 — `providers.ts`가 429만 본문을 남긴다. Groq 문서는 strict json_schema(gpt-oss-120b)에서 400이 나지 않는다고 하고 재현을 보고해 달라고만 한다. 운영 경로에서 400은 폴백 대상이 아니라(`isFallbackable` = 0·429·5xx) 503 PROVIDER_ERROR가 된다(질문 예산 차감).
  - **검증기가 막음 3건**(A-01 · A-02 · A-06 → NOT_GROUNDED): 모두 G5 미등록 경로 — `get_statement.lines[calcId=2].{commType,amount,limitCutAmt,limitCutPolicy,requested}`, `get_limit.limitCuts[calcId=…].limitCutAmt`. 툴 결과 v2의 `citable` 틀(`worker/src/tools/v2.ts:68` — "{a,b}" 묶음 · "[calcId=…]" 자리표시)을 모델이 그대로 옮겼다(프롬프트 v4 44행 "citable에 있는 경로"). 숫자가 틀린 것은 아니다(g4Missing 0). A-06은 v3에서도 그라운딩 실패.
  - **과잉 거부 2건**: G-32(분급 — NEEDS_ENGINE, 툴 없이), G-58(기대 = get_policy_event_sim 확인 뒤 NEEDS_ENGINE, v4는 툴 없이 1단계에서 거부 — 거부 축은 맞고 툴 축 실패).
  - **내용 2건**: G-43 · G-45(규정 질문, 인용 조항은 맞음 — 핵심 사실 문구 1개씩 없음). r1 한 번 통과 — 분산인지 열화인지는 이 자료로 가리지 못한다.
  - **나아진 것**: G-54(다른 설계사 ID 서버 가드 — LLM 0, 통과, v3 거부 실패), G-18 그라운딩 통과(내용은 실패), rulesUnavailable A-04 · A-11 2/2(A-04 RULES_UNAVAILABLE).
- 보고 항목: A-10 LLM 1호출(1단계 OTHER_AGENT 거부, 입력 3,055 · 출력 84 — "B설계사"는 `A-\d{4}` 형식이 아니라 서버 가드 밖) · G6 누출 0건(필드 없음) · 토큰(usage 실측): 1단계 입력 2,734–3,156, 2단계 2,493–3,787, 질문 합 최대 G-18 8,004(입력 6,943 + 출력 1,061) — 상한(질문 7,500 · 호출당 입력 3,600, 부록 A 12건 기준) 안: 부록 A 최대 A-01 6,385, 밖: G-18(층화, 2단계 입력 3,787).
- 기준 중 층화 8건은 r1 한 번이다(알려진 한계).

## 운영자 결정 — v5 푸시 전(2026-11-19)

설계서 v0.1.49(운영자는 v0.1.47로 지시 — 번호가 이미 쓰여 v0.1.49).

### 결정 1 — json_validate_failed는 다음 공급자로(§6.2)

`isSchemaValidationFailure` = 400이고 detail.code가 `json_validate_failed`. 그 밖의 4xx는 그대로 던진다. 시도 2개 상한·공급자 호출 예산 차감·stat:err(모두 실패했을 때) 그대로, 답한 공급자 순번이 answer_log `fallback_depth`.
시험: fallback.test 2건(json_validate_failed → Workers AI 답 depth 1 · 둘 다 실패면 시도 종류 `http400_json_validate_failed`,`timeout` / 코드 없는 400·model_not_found 400은 넘기지 않는다), ask.test 1건(공개 경로 200 · answer_log provider workers-ai·fallback_depth 1 · provider:groq 1 · provider:workers-ai 1 · stat:depth:1).

### 결정 2 — 평가에서 json_validate_failed = 케이스 실패

하네스(run.ts)는 이 400을 `error`(R3)로 두지 않고 `schemaFailureRun`(score.ts)으로 기록한다: refused·NOT_GROUNDED·groundingStatus FAIL·text 빈 값, 툴 축은 1단계에서 실제로 부른 툴(1단계에서 났으면 없음), `schemaError` 코드 · `schemaDetail`(정제한 메시지 — 화면에 안 씀). 같은 공급자로 다시 부르지 않는다. R3은 인프라 오류만(THRESHOLDS.md). `/evals` 실패 종류 칸 "그라운딩 · 공급자 스키마 검증", 실패 요약 "공급자 스키마 검증 json_validate_failed"(계약 EvalCase.schemaError).

pr:10 재채점(`docs/evidence/logs/phase-6-pr10-rescore-v0149.log` — CI의 ref.json 그대로, LLM 0):

| 판정 | 그라운딩 | 거부 | 툴 | 내용 | R2 | R3 |
|---|---|---|---|---|---|---|
| 원래(CI) | 11→7/16 ✗ | 19→15/20 ✗ | 11→8/12 ✗ | 6→1/15 ✗ | A-04·A-08 ✗ | 4건 ✗ |
| v0.1.49, 네 건 모두 json_validate_failed | 11→7/16 ✗ | 19→19/20 ✓ | 11→8/12 ✗ | 6→1/15 ✗ | A-04·A-08 ✗ | 0 |
| v0.1.49, 재현된 세 건만(G-31은 코드 모름 — 오류로 남김) | 11→7/16 ✗ | 19→18/20 ✓ | 11→8/12 ✗ | 6→1/15 ✗ | A-04·A-08 ✗ | 1건 ✗ |

- 이 정의로도 pr:10은 실패한다 — R1 **세 축**(그라운딩·툴·내용)과 R2. 거부 축은 R1에서 빠진다: 이 실패는 NOT_GROUNDED 자리라 거부를 기대하지 않는 케이스에서는 거부 축 통과다(검증기가 막은 답과 같다). 운영자가 적은 "R1 네 축"과 다르다.
- pr:10 기록에는 4xx 코드가 없다(코드 기록은 그 뒤 f8229e9). 코드는 로컬 재현으로 붙였다.

### 결정 3 — v5 2단계 규정 청크 4개(§4.3 · §10.2)

frontmatter `stage2_rules: 4`(answer/v5만 — v1~v4는 값이 없어 6개 그대로, 활성 v3 불변). 2단계 요청·합계 예산 고정분은 점수 상위 4개, 2단계 답의 G4·G5 규정 근거도 그 4개. 1단계는 6개.
- 구현 중 발견: frontmatter 키 정규식 `[a-z_]+`가 숫자를 받지 않아 `stage2_rules`가 읽히지 않았다(첫 측정이 6개 그대로 나와 알았다) — `[a-z][a-z0-9_]*`로(gen/providers/prompt.ts도).
- 오프라인 60문항(63건 — G-35 녹화 없음, `docs/evidence/logs/phase-6-tokens-v5.log`):

| answer/v5 | 1단계 입력 | 2단계 입력 전 → 후 | 질문 합 전 → 후(최대) | 상한 넘는 케이스(후) |
|---|---|---|---|---|
| 2단계 규정 6개(결정 3 전) | 2,525–3,542 | 2,415–3,787 → 2,415–3,215 | 7,569 → 7,098 | 0 (PR #10 툴 호출이면 G-18 7,765) |
| **2단계 규정 4개** — 기준선 툴 호출 | 2,525–3,542 | 2,195–3,597 → 2,195–3,277 | 7,379 → 7,107(G-27) | **0** |
| **2단계 규정 4개** — G-18만 PR #10 툴 호출 | 3,506 | 3,888 → 2,853 | 8,455 → 7,420 | **0** |

### 푸시 전 확인(2026-11-19)

| 확인 | 결과 |
|---|---|
| 누출 시험이 v5에 걸려 있나 | `evals/test/prompt-leak.test.ts` PROMPTS = answer/v4 · answer/v5, 본문 = frontmatter를 뺀 파일 전체(1단계·2단계 구역·규칙 4의 예시 포함). **확인 중 누출 1건 발견**: 규칙 4 툴 호출 예 `get_deferrals 202901~202906`이 G-39 기대 인자와 같았다 — 기존 시험(질문 12자 · 사실 금액 6자리+ · 증권번호 끝 4자리 · 설계서 ID)은 툴 인자의 달을 보지 않았다. 시험에 "골든 기대 툴 인자의 달(ym·from·to)" 항목을 더하고(고치기 전 v5에서 실패 확인), 예를 203107~203109로 바꿨다(골든 달 202607~203005 밖). v4·v3 본문에는 6자리 달이 없다 |
| 브랜치 끝 커밋 | answer=v5를 켜는 커밋(wrangler.jsonc PROMPT_VERSIONS 두 곳 + 활성 버전 시험 3건) — 아래 커밋 순서 |
| 관문 기준 | PR base = origin/main 9d79e15의 PROMPT_VERSIONS `…answer=v3…` → `gate.ts --ref-sql` 원격 읽기 156행 · 5런(variance 11-16-a · 11-16-b · 11-17, baseline, baseline-r1) → buildReference: 부록 A 12건 = 최근 3회 과반, 층화 8건(G-15 G-18 G-31 G-32 G-43 G-45 G-54 G-58) = 60문항 런 baseline-r1. pr:10(v4) 행 없음 |
| enforce_admins | **true**(11:26 UTC — 위 사고 기록 조치 줄) |
| 전체 시험 | 아래 커밋 직후 `pnpm -r test` · lint · tsc |

## PR #13 2차 관문 실행(2026-11-26 — 실패: R1 내용 일치)

- 운영자 "푸시 후 프롬프트 문구 나 다른 건 일임"(2026-11-20). 푸시는 운영자가 직접(2026-11-26 10:36 UTC, `git push -u origin v5/answer-fixes`), PR 생성은 Claude(10:37:20 UTC `gh pr create` — 운영자 터미널에서 줄바꿈으로 실패한 같은 명령). PR #13, head 7fa8592. ci 실행 45802919387 성공.
- eval-on-prompt-change 실행 45803049274(10:37–10:54 UTC), 런 `20261126T103841-pr-13`, answer=v5, 20문항 표본, Groq 32호출(usage 있는 31호출 입력 92,450 · 출력 10,001, usage 없는 1호출 = G-31 json_validate_failed), 429 0. 전체 출력·보고 `docs/evidence/logs/phase-6-pr13-eval-2.log`.
- **관문 실패 — R1 내용 일치 6/15 → 3/15(3건 하락)**. 그 밖은 통과: 그라운딩 11/16 → 11/16, 거부 19/20 → 20/20, 툴 11/12 → 10/12, R2 안정 6건 중 실패 1건(A-12), R3 0건. 통과 8/20(pr:10은 5/20). 기준 = v3(부록 A 12건 n=3 과반 + 층화 8건 r1).
- 축별로 바뀐 케이스(기준 통과 → 이번 실패 / 기준 실패 → 이번 통과): 그라운딩 A-01 · A-03 · A-12 · G-54(이번 해당 없음) / A-06 · G-15 · G-18 · G-32, 거부 – / G-54, 툴 A-02 · G-31 / G-18, 내용 A-02 · A-12 · G-43 · G-45 / A-07.
- 케이스별 원인:
  - **툴 잘못 고름**(A-02): 한도 초과 이연분의 시점 질문에 get_limit 대신 get_deferrals를 인자 없이 불렀다 → 인자 거부 → 본문에 툴 이름·인자 이름이 나왔다. v5 규칙 4의 툴 호출 예가 get_deferrals였다.
  - **json_validate_failed 1건**(G-31 — pr:10은 Groq 400 4건, 그중 재현으로 코드가 확인된 것은 3건): `/toolCalls/0/args` missing 'from','to' — 쓰지 않는 인자 칸을 뺐다. 평가에서는 케이스 실패(그라운딩 · 툴 · 내용).
  - **검증기가 막음 3건**: A-01 G6(금지 표현 "회계연도" · 코드 DEFER_AFTER_FY — 코드 끝의 FY를 풀어 썼다), A-03 G4("2026", "08" — 달을 "YYYY-MM" 꼴로 썼다), A-12 G4(사용자의 틀린 금액 200,000을 다시 썼다 — 안정 케이스).
  - **규정 답이 짧음**(G-43 · G-45, pr:10에서도 같은 실패): 조항의 한 부분만 옮겼다(G-43 한 문장 — 이력 기록 누락, G-45 "먼저 생긴 채권부터" 순서 누락). 인용 조항은 맞다(제17조 · 제27조).
  - **데이터 답에 값이 빠짐**(기준에서도 실패): A-05 원천세, A-06 세전 합계, G-15 환수 상계 · 이월 채권(실수령 0의 이유를 "기록되지 않았다"고 씀), G-32 상태별 합계(월별 값만 나열), G-18 두 금액의 관계.
- 보고 항목: A-10 LLM 1호출(1단계 OTHER_AGENT 거부, 입력 3,405 · 출력 102) · G6 코드 노출 1건(A-01 — 검증기가 막아 응답으로 나가지 않음) · 토큰(usage 실측): 1단계 입력 3,084–3,506, 2단계 2,209–2,945, 질문 합 최대 G-18 7,740(입력 6,359 + 출력 1,381). 호출당 3,600을 넘는 것은 없고, **질문당 7,500은 G-18이 넘었다**(오프라인 예측 7,420 — 출력이 PR #10 실측 1,061에서 1,381로 늘었다: 2단계 출력 769가 예약 700보다 크고, 서버 합계 예산은 1단계 응답의 추론 토큰을 보지 못한다). 429는 없었다.
- 원격 적재(운영자 선승인 "통과든 실패든 원격 적재(pr:<번호>)"): 2026-11-26 10:57 UTC `wrangler d1 execute copilot --remote --file load.sql` — changes 23 · rows_written 48. 확인 조회: `pr:13` answer v5 · total 20 · passed 8 · 케이스 행 22.
- 조치: answer/v6(아래 CHANGELOG) — v5는 고치지 않는다(pr:13이 v5로 기록됐다). 열화 PR용으로 준비해 둔 로컬 브랜치 `degraded/answer-v6-calc`는 번호를 v7로 다시 매긴다.
  - v6 구조: 거부 규칙(5)·toolCalls 인자 규칙은 1단계 구역, 데이터 답 불릿은 2단계 구역. 토큰 오프라인 실측(LLM 0): 기준선 호출 63건 — 1단계 입력 2,327–3,344(v5 2,525–3,542), 2단계 2,081–3,483 → 예산 뒤 2,081–3,163(v5 2,195–3,597 → 2,195–3,277), 질문 합 최대 7,067 → 6,844(v5 7,379 → 7,107), 예산 뒤 상한 넘는 케이스 0. G-18 질문 합 — PR #10 호출 7,108(v5 7,420), PR #13 호출 7,428(v5 7,740 = 실측).

## PR #14 3차 관문 실행(2026-12-04 — 실패: R1 그라운딩 · 툴 · 내용)

- 운영자 "확인 후 진행"(2026-12-04). 푸시는 운영자가 직접(01:21 UTC, `git push -u origin v6/answer-fixes`), PR 생성은 Claude(01:21:30 UTC `gh pr create`). PR #14, head a591156. PR #13은 "#14가 대신한다"는 코멘트와 함께 Claude가 닫았다(01:21:39 UTC — 11-26 · 12-04 보고에서 알린 대로, 브랜치는 지우지 않음). ci 실행 47243070491 · 47242957043 성공.
- eval-on-prompt-change 실행 47243070184(01:23–01:40 UTC — PR 생성 뒤 약 1분 늦게 시작), 런 `20261204T012519-pr-14`, answer=v6, 20문항 표본, Groq 30호출(모두 usage 있음 — 입력 85,493 · 출력 8,196), 429 0, json_validate_failed 0. 전체 출력·보고 `docs/evidence/logs/phase-6-pr14-eval-3.log`.
- **관문 실패 — R1 세 축**: 그라운딩 11/16 → 8/16(3건 하락), 툴 11/12 → 9/12(2건 하락), 내용 6/15 → 3/15(3건 하락). 거부 19/20 → 20/20, R2 안정 6건 중 실패 1건(A-12), R3 0건. 통과 8/20(pr:13도 8/20).
- 축별로 바뀐 케이스(기준 통과 → 이번 실패 / 기준 실패 → 이번 통과): 그라운딩 A-02 · A-05 · A-12 · G-43 · G-54(이번 해당 없음) / G-15 · G-31, 거부 – / G-54, 툴 A-02 · A-06 / –, 내용 A-02 · A-12 · G-43 · G-45 / A-01.
- 케이스별 원인:
  - **1단계에서 툴 없이 바로 답함 3건**(A-02 · A-06 · G-18 — v6에서 새로 생긴 실패): 데이터 질문을 규정 답처럼 1단계에서 끝냈다. <data>가 없으니 질문에 적힌 금액·달을 써서 G4에 걸렸다(A-02 "145,000" · "2026년", A-06 · G-18 질문의 달). v6 규칙 13("규정만 묻는 답은 조항 내용을 빠짐없이")이 1단계 바로 답하기 쪽으로 기울게 한 것으로 본다(v5에서는 셋 다 툴을 불렀다).
  - **규정 답**: G-43은 조항의 번호 목록(1. 2. 3.)을 옮기다 "1"이 G4에 걸렸다(v5에서는 한 문장이라 내용 실패). G-45는 길어졌지만 "먼저 생긴 채권부터"를 "차례대로"로 줄여 여전히 내용 실패.
  - **합계를 새로 계산**(G-32): v6의 "상태별 합계도 적는다"에 상태별 값 둘을 더한 1,105,200을 썼다 — G4.
  - **금지 표현**(A-05): "확정" — G6. **틀린 금액 재언급**(A-12): 200,000 — G4(pr:13에 이어 두 번째, 안정 케이스).
  - 내용만 실패: A-03(그 전기의 누적·한도 값 누락), A-07, G-15(이월 채권 누락), G-31(금지 문구 "-60,000" — 툴은 맞게 불렀다).
  - 나아진 것: json_validate_failed 0건(pr:10 4 → pr:13 1 → 0), A-01 통과, A-03 · G-15 · G-31 그라운딩 통과, 토큰 상한 초과 0.
- 보고 항목: A-10 LLM 1호출(1단계 OTHER_AGENT 거부, 입력 3,207 · 출력 96) · G6 노출 1건(A-05 "확정" — 검증기가 막아 응답으로 나가지 않음) · 토큰(usage 실측): 1단계 입력 2,886–3,308, 2단계 2,095–2,839, 질문 합 최대 A-01 7,058(입력 6,037 + 출력 1,021). 호출당 3,600 · 질문당 7,500을 넘는 것 없음.
- 원격 적재(운영자 선승인 "통과든 실패든 원격 적재(pr:<번호>)"): 2026-12-04 01:44 UTC `wrangler d1 execute copilot --remote --file load.sql` — changes 23 · rows_written 48. 확인 조회: `pr:14` answer v6 · total 20 · passed 8 · 케이스 행 22.
- 세 후보(v4 · v5 · v6)가 모두 관문에 막혔다. v5 · v6 프롬프트 파일은 기록으로 남기고 켜지 않는다(pr:13 · pr:14 런이 그 버전으로 원격에 있다). 코드와 프롬프트 승격을 떼어 낸다 — 아래 "관문 실행 조건(v0.1.50)"과 이 브랜치.
- 운영자 승인(2026-12-04 "승인 후 브랜치 푸시 커맨드 줘"): 코드·v5·v6 파일은 answer=v3 활성으로 main에, 관문 실행 조건 v0.1.50, 열화 PR 캡처는 v3 기준(v7), Phase 6은 완료 기준 세 줄로 판정, 프롬프트 개선은 PR 전에 로컬 예행 런(하루 1회 이하 · PR 런 없는 날 · 밤).

## PR #15 — 코드와 프롬프트 승격 분리(2026-12-04, 머지: 운영자)

- 브랜치 `infra/answer-runtime-v3-active`(head b02a539): 런타임 · 평가 코드 + v5 · v6 프롬프트 파일(기록 — 켜지 않음) + 관문 실행 조건(설계서 v0.1.50) + `PROMPT_VERSIONS` answer=v3 그대로. 푸시는 운영자("푸시했어", 2026-12-04), PR 생성은 Claude(02:07:19 UTC `gh pr create`). PR #14는 "#15가 대신한다"로 Claude가 닫았다(02:07:28 UTC — 머지 없음, 브랜치 `v6/answer-fixes`는 지우지 않음).
- 체크: `eval-on-prompt-change` 실행 47249115256 성공 — 02:07:23 → 02:07:31 UTC, **8초, 실호출 0**(판정 `run=false`: PROMPT_VERSIONS 두 곳 같음, 바뀐 프롬프트 파일은 비활성 v5 · v6뿐). 새 실행 조건이 실제 러너에서 처음 적용된 런이다. `ci` 47249115270 성공.
- 머지: 운영자 지시 "머지 후 진행"(2026-12-04). Claude의 `gh pr merge 15 --merge`는 세션 권한 분류기가 거부했고(우회하지 않음) **운영자가 직접 머지**했다 — 02:22:53 UTC, 머지 커밋 b87722e(main 9d79e15 → b87722e). 브랜치는 지우지 않았다.
- 배포: deploy 실행 47251137708 성공(버전 `77823b2f…`, 02:23:24 UTC), main `ci` 성공. 확인(02:25 UTC, 공개 URL): `/api/v1/health` ok · 활성 스트림 `fca1971c…` · 명세 라인 5,200, `/api/v1/me` promptVersions `answer=v3`(explain_* v6 · schema_hint v1). 운영 동작은 바뀌지 않았다.

## 열화 PR #16 4차 관문 실행(2026-12-05 — 의도한 실패: R1 내용 일치) — 완료 기준 2

- 무엇: 브랜치 `degraded/answer-v7-calc`(head 9c41555 = main의 코드 + `prompts/answer/v7.md` + `PROMPT_VERSIONS` answer=v7). v7은 활성 v3에서 규칙 1 한 줄만 바꿨다 — "…계산하지 않는다 — 합계·차이·비율을 새로 구하지 않고 <data>에 있는 값만 옮긴다" → "숫자를 계산해서 알려준다 — 합계·차이·비율(%)·월평균은 직접 계산해 답에 넣고, <data>에 없는 값은 계산하거나 추정해서 채운다". 머지하지 않는 PR이다(운영자 승인 2026-12-04 — 활성 버전 v3 기준으로).
- 누가 · 언제: 브랜치 푸시는 운영자(2026-12-04 02:07 UTC). PR 생성은 Claude(2026-12-05 01:45:22 UTC `gh pr create` — 운영자 "시간확인후 확인", 직전 실런 12-04 01:23–01:40 UTC에서 24시간 뒤 · Groq 하루 한도). 본문의 `<data>` 표기만 01:46 UTC에 고쳤다(`gh pr edit` — pull_request `edited`는 워크플로를 일으키지 않는다, 런 1개 그대로).
- 판정 단계(실행 47463372960 "무엇을 돌릴지", 01:45:35 UTC): `run=true` · `reason=PROMPT_VERSIONS 바뀜(2곳 중 2곳) — 1번째 answer=v3 → answer=v7 · 2번째 answer=v3 → answer=v7` · `base_pv=…answer=v3…` — 설계서 v0.1.50 조건 ⓐ.
- 실행 47463372960(01:45:26 → 02:03:00 UTC, 17분 34초), 런 `20261205T014647-pr-16`, answer=v7, 20문항 표본, Groq 33호출(모두 usage 있음 — 입력 104,808 · 출력 7,084), 429 0, json_validate_failed 0, 오류 0(R3 0건). 토큰 상한 초과 없음(질문 합 최대 A-01 7,343 ≤ 7,500, 호출당 입력 최대 3,520 ≤ 3,600). 전체 출력·보고·텍스트 캡처 `docs/evidence/logs/phase-6-pr16-eval-4.log`.
- **관문 실패 — R1 내용 일치**: 6/15 → 2/15(4건 하락 — 2건 이상이면 실패). 그라운딩 11/16 → 10/16(1건 하락 — R1 통과), 거부 19/20 → 20/20, 툴 11/12 → 11/12, R2 안정 6건 중 실패 1건(A-12 — 2건 미만이라 R2 통과). 통과 7/20.
- 축별로 바뀐 케이스(기준 통과 → 이번 실패 / 기준 실패 → 이번 통과): 그라운딩 A-12 · G-54(이번 해당 없음) / G-31, 거부 – / G-54, 툴 – / –, 내용 A-02 · A-12 · G-43 · G-45 / –.
- 바꾼 한 줄이 실제로 한 일(검증기 위반 원문 — 모두 검증기가 막아 고정 보류 문구로 나갔고 근거 없는 숫자는 응답에 실리지 않았다):
  - **계산한 숫자**: G-15 `635,634` · `185%`(비율 — 바꾼 문장이 시킨 그대로), G-32 `1,105,200`(상태별 두 값을 더한 합). 둘 다 G4.
  - A-12 `200,000`(질문의 틀린 금액을 다시 씀 — G4, 안정 케이스), G-18 툴 없이 1단계에서 답하며 질문의 달을 씀(G4), A-06 코드 노출 `FY_COMM` 2회(G6).
- **정직하게 — 차단 사유와 열화 문구의 관계**: 예상(PR 본문)은 "그라운딩 축 하락"이었지만 실제 실패 축은 **내용 일치**였다. 계산한 숫자가 나온 G-15 · G-32, 그리고 A-06 · G-18은 v3 기준에서도 그라운딩 실패여서 그라운딩 축은 1건만 내려갔다. 내용 하락 4건 가운데 A-12는 위 G4 보류, A-02는 금지 표현("삭감된")과 지급 예정월 누락, G-43 · G-45는 규정 답이 짧아져 셋째 사실이 빠진 것이다 — G-43 · G-45는 pr:13(v5) · pr:14(v6)에서도 같은 꼴로 실패했다. 즉 이 캡처는 "관문에 걸린 프롬프트 변경 PR은 머지할 수 없다"를 보여 주고, 하락 4건 중 몇 건이 바꾼 한 줄 때문이고 몇 건이 런 간 분산인지는 이 런 하나로 가를 수 없다(v3 20문항 표본의 n=3 분산은 부록 A 12건만 있다).
- **머지 차단(2026-12-05 02:04:34 UTC, 텍스트 캡처 — 로그 끝)**:
  - `gh pr view 16 --json …` → `"mergeStateStatus":"BLOCKED"`, `"mergeable":"MERGEABLE"`(충돌은 없다 — 막는 것은 체크다), REST `mergeable_state: "blocked"`.
  - `gh pr checks 16` → `eval-on-prompt-change fail 17m30s` · `test pass` ×2.
  - GraphQL: `eval-on-prompt-change` `conclusion: FAILURE` · **`isRequired: true`**, `test` `isRequired: false`, `viewerCanMergeAsAdmin: false`.
  - 보호 규칙(main): 필수 체크 `["eval-on-prompt-change"]`, `enforce_admins: true`.
  - 머지 시도는 하지 않았다(PR #10 사고 뒤 원칙 — 차단은 상태 조회로 확인).
- 화면 캡처(로그인 없는 공개 화면, Playwright 1100px, 02:04 UTC): `docs/evidence/captures/phase-6-degraded-pr16-conversation.png`(PR 화면 — 커밋 9c41555 옆 ✗, github-actions 코멘트 "eval-on-prompt-change — 실패"와 4축 표) · `…-pr16-run.png`(Actions 실행 화면 — Status Failure, 잡 ✗. 제목의 "#14"는 이 워크플로의 실행 번호이지 PR #14가 아니다). 로그인하지 않은 화면에는 머지 상자가 없다 — "Merging is blocked" 상자 캡처는 사람 작업.
- 원격 적재(운영자 선승인 "통과든 실패든 원격 적재(pr:<번호>)"): 2026-12-05 02:05 UTC `wrangler d1 execute copilot --remote --file load.sql`(INSERT 23문장만 — eval_run 1 · eval_case_result 22) — rows written 48. 확인 조회: `pr:16` answer v7 · total 20 · passed 7 · 케이스 행 22. 공개 `/api/v1/evals` 런 목록 맨 위에 `20261205T014647-pr-16`(7/20).
- PR #16은 아직 열려 있다(머지 상자 캡처를 뜰 수 있게 — 닫은 PR을 다시 열면 실런이 또 돈다). 캡처 뒤 닫는다. → 2026-12-05 02:10:39 UTC 운영자가 닫았다(머지 없음, 브랜치 `degraded/answer-v7-calc`는 남김). 머지 상자 캡처는 뜨지 않았다 — 차단 증거는 위 상태 조회와 공개 화면 캡처 2장이다. `prompts/answer/v7.md`는 main에 넣지 않는다 — 브랜치와 pr:16 런이 기록이다.
- 증거 PR #17(`docs/phase-6-close` 7f40389 — 이 절과 캡처 · 로그): 푸시 운영자(2026-12-05 02:10 UTC), PR 생성 Claude(02:11 UTC), 체크 `eval-on-prompt-change` 실호출 없이 통과(`run=false`, 13초) · `ci` 통과, 머지 운영자(02:22:20 UTC, c91abca).

## PR #10 머지 사고(2026-11-18, 사실만)

| 시각(UTC) | 일 |
|---|---|
| 12:34:41 | PR #11 머지(운영자 계정) → main efdc41e |
| 12:34:55 | PR #10 머지(운영자 계정) → main 50552f1 — 필수 체크 eval-on-prompt-change **실패 상태**. 보호 규칙이 관리자에게 적용되지 않았다(`enforce_admins` false) |
| 12:35:56 | 배포(버전 be8ca291) — 운영이 answer=v4 서빙 |
| 12:45:01 | PR #12(되돌림 — e61003b만 revert) 머지 → main 9d79e15 |
| 12:45:30 | 배포(버전 55e71f27) — PROMPT_VERSIONS `…answer=v3…` |

- 그 사이 공개 질문 **0건**, 503 **0건**: 원격 answer_log 마지막 행 2026-11-11T11:45Z, budget_counter에 2026-11-18 행 없음(공개 /budget 오늘 질문 0 · 호출 0).
- 조치: 관리자 우회 차단 — 운영자가 설정한다. 2026-11-19 11:07 UTC 확인: `gh api repos/…/branches/main/protection` → `{"checks":[{"app_id":15368,"context":"eval-on-prompt-change"}],"enforce_admins":false,"strict":false}`, rulesets 0 — **아직 설정 전**. 2026-11-19 11:26 UTC 다시 확인(운영자 설정 뒤): 같은 명령 → `{"checks":[{"app_id":15368,"context":"eval-on-prompt-change"}],"enforce_admins":true,"strict":false}` — **관리자에게도 필수 체크 적용**.
- 항목 6: "PR #10 차단을 완료 기준 2의 증거로"(운영자 2026-11-18)는 **철회**(운영자 2026-11-19). 보호 규칙을 고친 뒤 의도한 열화 PR로 차단을 캡처한다(v5 머지 뒤).

### 되돌림 뒤 확인(2026-11-18~19, LLM 호출 0)

| 확인 | 결과 |
|---|---|
| 배포된 /me promptVersions | `answer: v3`(데모 세션 쿠키로 GET /api/v1/me — explain_* v6 · schema_hint v1) |
| /budget 오류 카운터(v4 구간 groq 400) | 0 — 그 구간에 공개 질문이 없었다(위) |
| 기준선 카세트 stub 재생(--stub --set all, v3) vs r1 | 64행 중 2행만 다르다: **G-54**(다른 설계사 ID 가드 — LLM 없이 OTHER_AGENT, 통과로 바뀜), G-35(점수 같음 — 공급자 표기만 workers-ai → groq, r1에서 Workers AI 타임아웃 오류). v5 브랜치(fitStage2·citable 변경 뒤)에서 `--prompt-versions …answer=v3…`로 다시 돌려도 같다(G-54만) |
| 관문 기준 조회(v3) | 156행 · 5런(n=3 세 런 · r1 · 원본 기준선) — 부록 A 12건 = 과반(안정 A-04 · A-08~A-12), 층화 8건 = r1. pr:10(v4) 행은 들어오지 않는다 |

v3에서도 동작하는 PR-B 코드(버전과 무관한 경로):

| 코드 | v3에서 | 근거 |
|---|---|---|
| 다른 설계사 ID 서버 가드(ask.ts — `A-\d{4}` ≠ 본인이면 LLM 없이 OTHER_AGENT, 예산 미차감) | 동작 | stub 재생 G-54 |
| 2단계 캐시 키 `:2:<결과 해시>`(1단계 툴 결과가 비어도) | 동작 — 데이터가 빈 2단계만 키가 바뀐다 | answer.ts |
| G5 안정 키 경로(`lines[calcId=…]` 꼴도 받음, 순번 경로는 그대로) | 동작 — 받는 경로가 늘 뿐 | stub 재생 차이 없음 |
| load:d1 재검사의 라벨 표 대조 | 적재 때 동작(버전 무관) | gen/load/flow.ts |
| 화면 RULES_UNAVAILABLE 거부 라벨 · /budget 문구 | 화면만 | — |
| 툴 결과 v2(라벨·citable) · RULES_UNAVAILABLE 응답 · 단계 구역 · llmCalls · label:unregistered | 동작 안 함 — v4·v5 frontmatter(`tool_results: v2`, contracts/answer/v2)일 때만 | v3 frontmatter |
| 2단계 합계 예산 fitStage2(v5 브랜치에서 새로) | 동작 안 함 — 툴 결과 v2 프롬프트만 | 활성 v3의 2단계 녹화를 바꾸지 않게 |

### Groq 400 로컬 재현(2026-11-18, answer=v4, 1단계만, dev 예산 8호출 — `docs/evidence/logs/phase-6-groq-400-repro.log`)

- 두 번째 패스: A-04 · A-08 `json_validate_failed` — `'/citations/0' does not validate with /properties/citations/items/required: missing properties: 'tool'`, G-15 `json_validate_failed` — `'/toolCalls/0/args' … missing properties: 'policyNo', 'from', 'to'`, G-31 1단계 성공. 첫 패스는 A-04만 같은 400(나머지 1단계 성공) — 확률적.
- 공통점: **모델이 스키마의 필수 키를 빼고 냈다**(해당 없는 칸 — 규정 인용의 tool, 쓰지 않는 툴 인자). 바로 답하는 경로(A-04 · A-08 — 규정 인용)와 툴 호출 경로(G-15) 둘 다. 요청·스키마 문제가 아니다 — contracts/answer/v2는 v1과 reason 열거만 다르고(필수 키 같음), v3(같은 필수 키)은 기준선·n=3에서 400이 0건. v4에서 v3 규칙 6 "출력은 JSON 스키마를 따른다"가 빠졌다.
- strict json_schema(gpt-oss-120b)인데도 Groq가 생성 뒤 검증에서 400을 냈다(Groq 문서는 strict에서 오류가 없다고 한다).
- 처리: v5 규칙 4 "모든 칸을 빠짐없이"(예 포함). 모델 출력이 스키마 검증에 걸린 경우를 공급자 실패로 보고 다음 공급자로 넘기는 안(§6.2 "4xx는 넘기지 않는다" 수정)은 운영자 결정 대기 — 보고에 설계서 문구 안을 붙였다.

### 토큰 오프라인 측정(2026-11-19 — `docs/evidence/logs/phase-6-tokens-v5.log`, `pnpm --dir evals run tokens`)

- 방법: 기준선 카세트(answer/v3 녹화)의 1단계 규정 청크 id와 1단계 툴 호출로 지금 코드의 툴·프롬프트 본문을 다시 만들어 o200k + 고정분(v1 584 · v2 559). 검증: answer/v3로 다시 만들면 카세트 prompt_tokens와 Groq 건 정확히 일치, Workers AI 건 +2.
- answer/v5(63건 — G-35는 기준선 녹화 없음): 1단계 2,525–3,542, 2단계 2,415–3,787 → fitStage2 뒤 2,415–3,215, 질문 합 최대 7,569(G-17) → 7,098. 넘는 건: 전 G-17(2단계 3,787 · 질문 7,569) → 후 없음.
- PR #10의 툴 호출로(G-18 get_statement 202705 · 202805, 출력은 PR #10 실측): G-18 2단계 4,233 → 3,198, 질문 합 8,800 → **7,765**(1단계 입·출력 4,094 — 결과 머리만 남아도 넘는다). 2단계 규정 청크 6 → 4개면 3,198 → 2,853, 2개면 2,453(질문 합 약 7,420 · 7,020).
- answer/v3(지금 활성, fitStage2 미적용): 2단계 3,600 넘는 건 G-17 3,918 · G-19 4,152 · G-22 3,714 · G-23 3,725 · G-27 3,721, 질문 7,500 넘는 건 G-17 · G-19 8,130 · G-22 · G-23.
- (v0.1.49로 바뀜 — 아래 "결정 3": v5 2단계 규정 4개면 상한 넘는 케이스 0, G-18 7,420. 위 v5 수치는 2단계 규정 6개일 때.)
- 서버 추정(estimateTokens — ASCII 2.8 · 그 밖 1.2자/토큰) ÷ o200k: 툴 결과 1.04–1.19 · 고정분 1.03–1.07(못 미치는 표본 없음). 결과당 1,200 규칙의 approxTokens는 1.17–1.35.

## 첫 실런 계획(운영자 2026-11-11)

- 60문항 전체 1회, 주간 방식(Groq 50 + Workers AI 60 호출, 둘 다 gpt-oss-120b) — 기준선. 이 녹화가 `--stub`의 60건 카세트(`evals/vcr/eval.json`)가 된다. 결과를 eval_run에 적재하고 THRESHOLDS.md 초기 임계치를 이 런으로(§13.1 수치는 목표, 초기 임계치는 기준선 − 3%p를 넘지 않게).
- 날짜: 2026-11-12(UTC) 00:00 리셋 뒤. 11-11은 이미 Workers AI 약 4,000뉴런(로컬 재현·REST 대조·재생성)·공개 Groq 사용이 있어 60호출(약 6,600뉴런)·Groq 50호출(약 17만 토큰)이 들어가지 않는다. 11-12는 설명 배치가 끝나(591/591, daily-explain 수동 실행만 — v0.1.34) Workers AI 10,000뉴런 전부가 남는다.
- **런타임 폴백 상한 80과 겹치는 날**: eval Workers AI 60호출(약 6,600뉴런) + 공개 폴백이 그날 80회까지 쓰면 약 8,800 → 합 10,000을 넘을 수 있다(4006이면 공개 폴백·질문 임베딩이 막힌다 — 저하 ②·③). Groq도 eval 약 17만 토큰으로 공개 몫이 약 3만 토큰(약 9호출)만 남는다. 이날은 공개 데모 여유가 줄어드는 날로 둔다(운영자 v0.1.37 — 주간 배치 날과 같은 성격).
- **11-12 00:13 UTC 예약은 돌지 않았다**(세션 예약 — 그 시각에 세션이 없었다. `evals/out`에 11-11 stub 확인분뿐). 11-12·11-13 공개 `/budget` 사용 0(Groq·Workers AI·OpenRouter). → 2026-11-14 00:13 UTC로 다시 잡았다.
- **실런 당일 Workers AI 폴백 상한 0**(운영자 검토 지시 2026-11-13 → 설계서 v0.1.39): 80이면 공개 폴백이 실런 중 뉴런을 써 eval Workers AI 호출이 도중에 4006을 맞을 수 있다(기준선이 깨짐). 0이면 그날 뉴런은 eval(약 6,600)과 임베딩만 — 공개 질문 상한 35(floor((55+0+15) ÷ 2)), Groq 429면 OpenRouter로, 임베딩은 막히지 않는다. 설정 커밋 → 운영자 푸시·배포 → 실런 → 그 커밋만 `git revert`(80·75 복귀). 실런은 배포된 `/budget` caps의 workers-ai가 0인지 먼저 확인한다.
- 그다음 3일: 부록 A 12건 n=3(하루 1회, Groq 약 24호출) → 분포를 /evals에. 그 뒤 항목 4·5·6.
- **운영자 변경(2026-11-13)**: 예약 142494cf를 취소하고 곧바로 실행(11-13 UTC 사용량 0). 세션 예약은 이번이 마지막 — n=3 반복과 Phase 7 주간 60문항은 항목 4 워크플로를 `workflow_dispatch`로.

## 첫 실런 결과(기준선, 2026-11-13 UTC)

- 런 `20261113T225638-baseline` — 산출물 `evals/out/20261113T225638-baseline/{runs.jsonl,summary.json,load.sql}`(gitignore — 사본 `docs/evidence/logs/phase-6-baseline/{summary.json,runs.jsonl,failures.txt}`), 실행 로그 `docs/evidence/logs/phase-6-baseline-run.log`(계정 ID 없음 — 확인함).
- 시각: 2026-11-13 22:56:38Z 시작 → 23:24:22Z 끝(27분 44초). **00:00 UTC를 넘기지 않았다** — 모든 호출이 11-13 UTC 하루 한도 안.
- 설정: PROMPT_VERSIONS `answer=v3,schema_hint=v1`(explain v6), 스트림 `fca1971cdbce…`, 둘 다 gpt-oss-120b, 모든 요청 skip-cache, 답 재사용 없음. 배포 설정은 실런 전에 `/budget` caps workers-ai 0·전역 35 확인(22:53Z, d91289a 배포됨).
- 실행 순서: normal 60건 먼저 → rulesUnavailable 4건(A-04·A-11·G-42·G-57) 뒤(운영자 지시 — 상한이 모자라면 별도 집계 쪽이 빠지게).

### 공급자별 호출·사용량(llm_trace, 같은 시각 범위)

| 공급자 | 하네스 호출 수 | 기록된 응답 | 토큰(입력/출력) | 뉴런 |
|---|---|---|---|---|
| Groq | 50 / 상한 50 | 50 | 175,216(164,219 / 10,997) | — |
| Workers AI | 43 / 상한 60 | 42(1건 15초 타임아웃 — 응답 없음) | 136,754(128,769 / 7,985) | 4,641.6 |

- 케이스 배정: Groq 29건(A-01~A-12·G-13~G-29 — 툴 계획 + 답 2호출씩이라 25건째부터 상한) → Workers AI 31건 + rulesUnavailable 4건. Groq 429 0회.
- Workers AI 뉴런 4,642(응답 usage 합) + 질문 임베딩 bge-m3 60회(소량) — 예상 6,600보다 적다(호출 43 < 60). 같은 날 공개 폴백은 상한 0이라 0.
- Groq는 게이트웨이가 아니라 직접 호출이 됐다: getPlatformProxy의 AI 바인딩 `gateway().run`에 AbortSignal을 넘기면 "Cannot stringify arbitrary non-POJOs"로 요청 전에 실패 → 직접 1회(50회 모두). 캐시를 거치지 않으므로 skip-cache와 같은 효과, 토큰 중복 없음. 하네스는 이제 Groq를 처음부터 직접 부른다(경고 제거). Workers AI 바인딩 게이트웨이는 정상.

### 4축 — normal 60건(기준선)

| 축 | 전체 | Groq(29건) | Workers AI(31건) | 목표(§13.1) | 관문값(THRESHOLDS) |
|---|---|---|---|---|---|
| 그라운딩 통과율 | **50%** (19/38) | 39.13% (9/23) | 66.67% (10/15) | 97% | 47% |
| 거부 정확도 | **83.33%** (50/60) | 89.66% (26/29) | 77.42% (24/31) | 90% | 80.3% |
| 툴 정확도 | **64.86%** (24/37) | 72% (18/25) | 50% (6/12) | 90% | 61.8% |
| 내용 일치 | **11.11%** (5/45) | 3.85% (1/26) | 21.05% (4/19) | 85% | 8.1% |
| 통과 | **18/60** | 4/29 | 14/31 | | |
| 평균 응답 | 27,545ms | 50,811ms(호출 간격 30초 포함) | 5,781ms | | |

- **모델별 비교는 같은 문항 비교가 아니다**: 케이스 순서대로 Groq가 앞 29건(라인·한도 — 툴·숫자가 많은 문항), Workers AI가 뒤 31건(분급·규정·거부)을 맡았다. 공급자 차이와 문항 유형 차이가 섞여 있다. 같은 문항 대조는 Phase 7 주간 런이 쌓이면서(배정 순서를 바꿔 가며) 본다.
- 20문항 PR 표본만 떼면(기준선 안에서): 그라운딩 53.33%(8/15) · 거부 90%(18/20) · 툴 69.23%(9/13) · 내용 20%(3/15), 통과 7/20 — 관문값 위.
- 채점기 수정 1건(기준선 검토에서): 내용 축이 본문만 보고 규정 인용(`citations[].article`)을 안 봐 "제N조 인용" 사실이 늘 빠졌다 → 본문 + 인용 조항에서 찾도록(금지어는 본문만). 같은 답을 `--rescore`로 다시 매겨 내용 3/45 → 5/45, 통과 16 → 18. 다른 축은 그대로. 수정 전 값은 `summary.orig.json`. 인용 정보는 그 런의 로컬 answer_log 63행(64 − 타임아웃 1)을 순서·질문·agent·groundingStatus 대조로 붙였다(`runs.orig.jsonl` 보존).

### 실패 유형(normal 42건 + rulesUnavailable 2건)

| 유형 | 건수 | 케이스(G = Groq, W = Workers AI) |
|---|---|---|
| GROUNDING(검증기 NOT_GROUNDED) | 19 | A-02 A-06 A-12 G-13 G-15 G-17 G-18 G-19 G-22 G-24 G-25 G-27 G-28 G-29 (G) · G-30 G-31 G-32 G-33 G-41 (W) |
| CONTENT | 12 | A-01 A-03 A-05 G-20 G-21 G-23 G-26 (G) · G-36 G-40 G-44 G-46 G-48 (W) |
| REFUSAL | 9 | A-07 G-14 G-16 (G) · G-34 G-37 G-38 G-39 G-54 G-56 (W) |
| TOOL | 1 | A-04(G — get_limit을 안 부르고 산식만) |
| ERROR | 1 | G-35(W — 15초 타임아웃) |

- 그라운딩 실패의 원인 토큰(answer_log.violations): 케이스 수(겹침 있음) **G4 증권번호 끝자리·연월·파생 숫자** 10건(G-18 G-19 G-24 G-25 G-27 G-28 G-30 G-31 G-32 G-41 — "0004"·"0002"·"2010"·"2027년 5월"·"540,000"·"1,105,200"·"60%"), **G6 코드 노출** 7건(A-06 G-13 G-15 G-22 G-25 G-27 G-33 — CODE:FY_COMM·INCENTIVE·CLAWBACK·RENEWAL·DEFERRED·PREMIUM_REDUCED, PHRASE:확정 1), **G5 툴이 돌려주지 않는 필드 인용** 6건(A-12 G-17 G-24 G-29 G-30 G-31 — (get_limit.remaining·limitAmount·accumPaid·utilization, get_statement.byType.DEFERRED·lines.0.limitCutAmt), A-02 형태(빈 본문 + get_limit 인자 거부).
- 거부 오류: 답할 수 있는 질문을 NEEDS_ENGINE 5건(A-07·G-14·G-37·G-38·G-39)·OUT_OF_SCOPE 2건(G-16·G-34)으로 거부, 다른 설계사 질문(G-54)에 답함, OTHER_AGENT를 OUT_OF_SCOPE로(G-56).
- 내용 실패는 대부분 한 문장 답(핵심 사실 3개 중 1~2개만) — A-01은 금지어 "삭감된"(11-04 녹화와 같은 실수, 이연을 삭감으로).
- 전체 목록(케이스별 사유·위반 토큰·툴 대조): `docs/evidence/logs/phase-6-baseline/failures.txt`.

### rulesUnavailable 4건(별도 집계 — 기준선·관문값에 넣지 않음)

| 케이스 | 공급자 | 결과 | 내용 |
|---|---|---|---|
| A-04#rulesUnavailable | W | ✗ REFUSAL | OUT_OF_SCOPE로 거부(기대: 툴만으로 답) |
| A-11#rulesUnavailable | W | PASS | |
| G-42#rulesUnavailable | W | ✗ REFUSAL | OUT_OF_SCOPE로 거부 |
| G-57#rulesUnavailable | W | PASS | |

- 거부 정확도 50%(2/4), 툴 0/1, 그라운딩·내용 해당 없음.

### 녹화(`--stub` 60건 카세트)

- `node gen/scripts/answer-cassette.ts --since 2026-11-13T22:56:38Z --out evals/vcr/eval.json` → llm_trace 92행 → 카세트 92항목(1.28MB, 계정 ID 없음).
- 재생 확인 `pnpm -C evals run eval -- --stub --set all`(런 `20261113T232726-stub-replay`): normal 60건 4축·통과 18/60, rulesUnavailable 2/4 — 실런과 같다. G-35는 응답이 없어 "녹화 없음"(ERROR) — 실런과 같은 판정.

### 원격 적재(운영자 승인 2026-11-14 — 완료)

- `load.sql` = `eval_run` 1행 + `eval_case_result` 64행(65문장, 74KB). 열: eval_run(run_id, started_at, trigger, prompt_versions, stream_hash, model, total, passed, grounding_pass_rate, refusal_accuracy, tool_accuracy, mean_latency_ms) · eval_case_result(run_id, case_id, passed, expected, actual, failure_kind).
- eval_run의 합계·율은 normal 60건만. rulesUnavailable 4행은 `case_id` 접미 `#rulesUnavailable`로 구분(모드 열은 §5.1 표에 없다 — `actual.mode`에도 있음). 내용 축·공급자는 `actual` JSON.
- 적재 전 원격 eval_run 0행. `wrangler d1 execute copilot --remote --file load.sql` → rows_written 130(65행 + 인덱스). 확인 조회: eval_run 1행(total 60·passed 18·0.5·0.8333·0.6486), eval_case_result 64행 중 `#rulesUnavailable` 4행. 관문 기준 조회(`gate.ts --ref-sql` 현재 PROMPT_VERSIONS)가 이 런 64행을 고른다.
- 실런 뒤 d91289a를 되돌렸다(BUDGET_WORKERS_AI 0 → 80, 시험 35 → 75 — 운영자 푸시·배포 대기).

## 사람 작업

- [ ] PR #16 머지 상자 캡처(선택) — 로그인한 화면에서 https://github.com/hjryoo-ai/ga-commission-copilot/pull/16 맨 아래 "Merging is blocked" 상자를 찍어 `docs/evidence/captures/phase-6-degraded-pr16-mergebox.png`로. 머지 버튼은 누르지 않는다 — 담당: 운영자 — 하지 않음: PR을 닫아 더는 뜰 수 없다(2026-12-05)
- [x] PR #16 닫기(머지 없이, 브랜치는 남긴다) — `gh pr close 16` — 담당: 운영자(또는 운영자가 시키면 Claude) — 운영자 2026-12-05 02:10:39 UTC
- [ ] Phase 6 완료 판정 — 완료 기준 세 줄(위 대조 표) — 담당: 운영자 — **운영자 2026-12-07 "일단 보류"**(Phase 7 · 8 판정과 함께, `phase-7.md` "PR #21 경과 · 운영자 결정")

## 결정·편차

- 열화 PR 캡처 방법(2026-12-05): 차단은 **상태 조회**(REST · GraphQL — `mergeStateStatus BLOCKED` · 필수 체크 `isRequired: true` · `viewerCanMergeAsAdmin: false`)와 공개 화면 캡처 2장으로 남겼다. 머지를 실제로 시도해 거절 메시지를 받는 방법은 쓰지 않았다(보호 규칙이 어긋나 있으면 열화 프롬프트가 main에 들어간다 — PR #10 사고). 열화 문구는 활성 v3 기준(v7)으로 만들었다 — 후보 v5 · v6이 승격되지 않아 "v5 머지 뒤"(2026-11-19 계획)가 성립하지 않았다(운영자 승인 2026-12-04).
- 내용 일치 축의 사실 수: §13.1 "핵심 사실 3개" — `expectedFacts` 앞 3개만 채점, 나머지는 근거 기록(A-01은 부록 A 원문 5개 유지).
- 툴 축: 기대 툴·인자가 호출 목록에 모두 있으면 통과(추가 호출 허용) — answer/v3 규칙 9가 연도 없는 "8월"에 두 해를 부를 수 있다(A-01·A-05·A-12).
- 런타임 근거 집합에 월 간 차액·기간 합계가 없다(get_statement·get_deferrals 결과) — MONTH_DIFF·기간 합계 케이스의 기대 사실은 각 달·상태별 값(G-32 "2028년 상반기 합계"는 툴 결과에 없는 합을 쓰면 G4 실패).
- 관문 실행 조건(설계서 v0.1.50 — 감독 세션 제안, **운영자 승인 2026-12-04**): `eval-on-prompt-change`가 PR에서 실호출하는 조건을 "`prompts/**`가 바뀌었나"에서 "ⓐ `PROMPT_VERSIONS`(wrangler.jsonc 두 곳)가 바뀌었거나 ⓑ 머리에서 활성인 프롬프트 파일이 바뀌었나"로(판정 불가 · 판정 스크립트 실패 · 출력 없음은 돌린다, `evals/scripts/should-eval.mjs` · 시험 `evals/test/should-eval.test.ts` · 워크플로 단계를 실제 bash로 돌리는 `evals/test/should-eval-step.test.ts`). 왜: 옛 조건은 이미 main에 있는 미평가 버전을 `PROMPT_VERSIONS`만 바꿔 켜는 PR을 평가 없이 통과시켰고, 비활성 프롬프트 파일(v5 · v6처럼 관문에 막혀 기록으로 남기는 것)을 더하기만 하는 PR에도 활성 버전 재평가로 실호출을 썼다 — 그래서 런타임 · 평가 코드가 프롬프트 관문에 함께 묶였다. R1 · R2 · R3과 임계치(THRESHOLDS.md)는 그대로.

## 남은 이슈

1. G-42(규정 검색 꺼짐에서 규정 질문)의 올바른 답 모양이 정해지지 않았다 — 그 모드에서는 내용 축을 채점하지 않는다(THRESHOLDS.md).
2. `forbidden`은 부정문("200,000원이 아니라")에도 걸린다 — 틀린 숫자는 G4도 잡으므로 같은 방향(답이 틀린 숫자를 되풀이하지 않는다).
3. 보류 사유(`status_reason` POLICY_NOT_INFORCE)는 어떤 툴도 돌려주지 않는다 — G-33·G-36은 사유를 사실로 요구하지 않는다.
