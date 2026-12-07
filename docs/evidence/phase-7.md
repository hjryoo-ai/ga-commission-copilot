# Phase 7 — 주간 배치·재구축·관측 증거(완료 기준 세 줄 충족 — 운영자 판정 대기)

- 수행일: 2026-11-20(항목 3·4 선행분, 로컬 브랜치 `phase-7/rebuild` · `phase-7/observability`) · 2026-12-04(새 기준 `b02a539` 위로 올려 `phase-7/integration`으로 합침) · 2026-12-04(항목 2, 로컬 브랜치 `phase-7/stream-switch` — `phase-7/integration` 끝 `2ea89cf`에서) · 2026-12-04(항목 1, 로컬 브랜치 `phase-7/weekly` — `phase-7/stream-switch` 끝 `cb70b63`에서) · 2026-12-06(본 실행 기록, 로컬 브랜치 `phase-7/close` — main `d8e60f7`에서)
- 기준 문서: 설계서 v0.1.54 §3.4-1 · §4.1 머리 · §6.2(평가 배치 예약) · §7(/budget) · §10.4 · §11 CI/CD · §12 Phase 7 · v0.1.53 §4.1(b)(스트림이 바뀔 때) · §5.4(기본 스트림) · v0.1.52 §5.4(재구축) · §7("운영 로그") · §11(관측 · CI/CD) · §14.1-6 · §14.1-10, PHASES.md Phase 7, DECISIONS 2026-12-04(§14.1-6 · §14.1-10)
- 도구 버전: node v25.5.0, pnpm 10.28.2, wrangler 4.153.0, openjdk 25.0.5
- 상태: 항목 1(weekly-generate.yml — 워크플로·체인 스크립트·예약 런타임) · 항목 2(스트림 교체 — 로컬 통합 시험) · 항목 3(재구축) · 항목 4(운영 로그) 완료. **완료 기준 1(배치 1회 완주 로그)은 2026-12-06 운영자 본 실행(런 47637808864 — 체인 7단계 ok · 예약 60 · 평가 60문항 성공 · 원격 적재, 요약 제목 "주간 배치 — 완주")으로 통과** — 아래 "항목 1 본 실행(2026-12-06) — 완주". 완료 기준 2 · 3은 로컬 시험으로 통과. Phase 7 판정은 운영자 몫(판정 대기). 본 실행에서 활성 answer=v3의 60문항 런이 절대 관문값 두 축에 미달했다 — 아래 "본 실행에서 드러난 것". Phase 6 종료 전 선행(운영자 일임 2026-11-20, 승인 2026-12-04). 2026-12-05 운영자 예행 1회(평가 건너뜀)와 주간 요약 제목 고침 — 아래 "주간 워크플로 예행".

## 완료 기준 대조

| # | 완료 기준(PHASES.md 원문) | 결과 | 증거 |
|---|---|---|---|
| 1 | 배치 1회 완주 로그(각 단계 소요·LLM 호출 수) | **통과**(운영 — GitHub Actions 런 47637808864, 2026-12-06) | 운영자 본 실행(`workflow_dispatch`, 기본 입력, main `d8e60f7`) 10:19:16 → 10:46:00 UTC 성공 — 체인 7단계 ok(단계별 소요 · LLM 호출 0) · 예약 60 · 평가 60문항 success 22분 35초(LLM 호출 Groq 46 · Workers AI 48) · 원격 `eval_run` 자동 적재, 요약 제목 `주간 배치 — 완주`. 아래 "항목 1 본 실행(2026-12-06) — 완주", 로그 `docs/evidence/logs/phase-7-weekly-run-47637808864/`(`summary.md` · `summary.json` · `chain.log` · `chain.json` · `run.log` · `gate.md` · `eval-summary.json` · `weekly-20261206-report.md`). 그 전: 예행(런 47474193942, 평가 건너뜀 — 완주 아님) · 로컬 체인 실행 · run 블록 리허설 |
| 2 | 새 해시 전환 후 화면 정상·구 설명 미노출 | 통과(로컬 통합 시험 — 운영 전환은 하지 않았다) | 아래 "항목 2". DECISIONS 2026-12-04 §14.1-6 (c)대로 운영 스트림(`fca1971c…`)은 바꾸지 않고 시험용 스트림 B1·B2(커밋된 플랜을 계약 하나만 바꿔 전개 — LLM 호출 0)로 증명. gen `test/stream-switch.test.ts`(node:sqlite: A 적재 → B1 비활성 슬롯 적재·재검사 → 이월 설명 591건 → `UPDATE` 한 문장 전환 → 활성 1행·활성 슬롯 = B1 뷰·설명 표에 두 해시·설명 전수 재검증 위반 0 → `--rollback` A, 첫 활성화 뒤 모든 문장 직후 활성 행 정확히 1개) · worker `test/stream-switch.test.ts`(설명 API 세 곳이 활성 해시 설명만, 새 해시에 없는 대상은 null — 구 해시 것을 대신 내지 않음, 전환 뒤 같은 쿠키로 200·슬롯 b 값·ETag 바뀜, 되돌리면 반대). "화면"은 API 응답(계약 스키마 검증)으로 봤다 — 브라우저 캡처·원격 D1 전환은 하지 않았다 |
| 3 | rebuild 결정론 테스트 통과 | 통과(로컬) | 아래 "항목 3" — `gen/test/rebuild.test.ts` 9건, 로컬 D1 재구축 6회(11-20 5회 + 12-04 통합 1회) 전체 체크섬 모두 `a3399ed9…` |

## 실행 명령과 출력

### 항목 1 — 주간 배치 `weekly-generate.yml`(12-04, `phase-7/weekly`)

DECISIONS 2026-12-04 §14.1-6 (c) · 운영자 2026-12-04("추천해서 진행해줘 크론은 주석으로 둬"): 플랜은 프롬프트·규칙·강제 케이스가 바뀔 때만 다시 만든다 — 주간 체인은 **녹화 재생(LLM 호출 0)** → 평가 60문항. 스트림 자동 교체 없음(운영 재플랜 = `docs/RUNBOOK-replan.md` 수동 절차).

**체인 단계**(`gen/weekly/chain.ts`, `pnpm --dir gen run weekly -- [--remote-verify] [--summary <json>] [--markdown <md>]`): 단계마다 `ok | fail | skipped` · 이유 · 소요 · LLM 호출 수(체인 동안 `fetch`를 막고 시도를 센다 — LLM 공급자 호출은 모두 fetch). 실패하면 뒤 단계는 skipped, 종료 코드 1. 새 스트림·사규집은 OS 임시 폴더에만(`data/**` 그대로 — 시험이 스냅숏으로 확인).

| # | 단계 | 실패 조건 · 안내 |
|---|---|---|
| 1 | 플랜 재생(`vcr/plan.json`) | 녹화에 없는 요청·요청 해시 불일치 → "플랜 입력이 바뀌었다 … 수동 재플랜 절차(docs/RUNBOOK-replan.md)", 녹화 없음(수기 픽스처 폴백) → 실패. 실호출 경로는 이 스크립트에 없다 |
| 2 | 전개 | `world/expand.ts` 그대로 |
| 3 | 검증 G1 · G2 · G3 | 하나라도 FAIL |
| 4 | 해시 대조 | 스트림 해시 ≠ `data/stream/ACTIVE` → 플랜 sha256이 커밋 meta와 다르면 "플랜이 바뀌었다(강제 케이스·규칙 표)", 같으면 "같은 플랜인데 스트림 해시가 달라졌다(전개기·규칙이 바뀌었다)" |
| 5 | 사규집 재생 대조(`vcr/rulebook.json`) | 버전 ≠ 커밋된 `data/rulebook/<버전>` 또는 파일이 다름(조항 레코드는 `provider` 칸만 빼고 — 재생은 "vcr", 녹화는 "groq" · 청크는 바이트 그대로) |
| 6 | 설명 대상 대조 | 실패 없음 — 활성 버전 PASS 레코드가 없는 대상은 경고와 건수(목록 20개) |
| 7 | 원격 읽기 전용 확인(`--remote-verify`, 워크플로만) | 원격 `stream_meta` 활성 ≠ ACTIVE, 또는 설명 전수 재검증(`recheckExplanations` — `verify:explain --remote`와 같은 함수) 위반 > 0. 실행기는 `SELECT`만 통과, `apply`(쓰기)는 던진다 |

```bash
$ NO_COLOR=1 pnpm --dir gen run -s weekly -- --summary <tmp>/chain-local.json
```
```
| 단계 | 결과 | 소요 | LLM 호출 | 비고 |
|---|---|---|---|---|
| 플랜 재생(녹화) | ok | 0.0s | 0 | vcr · 계약 426 |
| 전개 | ok | 0.1s | 0 | 이벤트 9439 |
| 검증 G1·G2·G3 | ok | 1.0s | 0 | 데모 A-1001·A-1002·A-1003 |
| 해시 대조(ACTIVE) | ok | 0.0s | 0 | = ACTIVE |
| 사규집 재생 대조 | ok | 0.0s | 0 | 0453f7d205db · 조항 40 · 청크 40 |
| 설명 대상 대조 | ok | 0.9s | 0 | 대상 591 = 활성 PASS 591 |
| 원격 읽기 전용 확인 | skipped | — | 0 | --remote-verify 없음(로컬 실행) |
전체 2.0s(ms: plan 31 · expand 57 · verify 977 · hash 0 · rulebook 21 · explain 940) · 재생 스트림 = ACTIVE fca1971cdbce… · LLM 호출 합 0 · exit 0
```
로그: `docs/evidence/logs/phase-7-weekly-chain.log`(stdout + `--summary` JSON 원문)

**예약(런타임 — 설계서 v0.1.54 §6.2)**: `budget_counter`(PK `(scope, day)` — `0001_init.sql` 확인, 스키마 변경 없음)에 예약 행 scope `reserve:provider:workers-ai`, day = UTC 날, used = 예약 호출 수. 런타임 실효 상한 = max(0, `BUDGET_WORKERS_AI` − 그날 예약), 전역 질문 상한도 실효 공급자 상한 합으로 다시 min(예약 0이면 설정 상한 그대로 — 기존 예산 시험 전부 그대로 통과). `/ask`는 이미 읽던 예산 조회(`usageOn` → `budgetRows`)에 `reserve:provider:%`를 더해 실효 상한을 구하고, 질문·공급자 차감은 지금의 한 문장 `UPDATE … WHERE used < ?`에 실효 상한을 넣는다. 사용 카운터는 건드리지 않는다. 예약을 쓰는 것은 워크플로뿐(런타임 쓰기 경로 없음):

```sql
INSERT INTO budget_counter (scope, day, used) VALUES ('reserve:provider:workers-ai', '<UTC 날>', <수>) ON CONFLICT(scope, day) DO UPDATE SET used = MAX(used, excluded.used)
```

사전 점검(`gen/weekly/reserve.ts --precheck`, 원격 읽기 한 문장 결과): 그날 최악 뉴런 = max(런타임 사용, 예약 뒤 실효 상한) × 110 + 배치 사용 × 98 + 기존 예약 × 110 + 평가 × 110 > 9,500 → 평가 Workers AI 0(Groq만), UTC 23시 이후 시작 · 예약 날 ≠ 지금 UTC 날도 0. 평소(사용 0, 상한 80, 요청 60) = 20 × 110 + 6,600 = 8,800 → 예약 60, 런타임 실효 상한 20 · 질문 45.

**평가 재사용**: `eval-on-prompt-change.yml`에 `workflow_call`(입력 set · trigger · groq_calls · wai_calls · load_remote — `workflow_dispatch`와 같은 이름)만 더하고 주간 워크플로가 `uses:`로 같은 잡을 부른다(`secrets: inherit`). pull_request 분기는 그대로 — plan 단계 run 블록은 바꾸지 않았고 `evals/test/should-eval*.test.ts` 30건이 손대지 않은 채 통과(`docs/evidence/logs/phase-7-weekly-should-eval.log`). 바꾼 조건은 원격 적재 하나: `github.event_name == 'workflow_dispatch'` → `!= 'pull_request'`(pull_request에서 거짓 그대로, schedule로 불릴 때 load_remote가 먹는다). 관문 표시·채점 그대로.

**cron 주석**: `on:`은 `workflow_dispatch`(wai_calls 60 · groq_calls 50 · load_remote true · skip_eval false)뿐이고 `# schedule:` / `#   - cron: "0 18 * * 6"  # 일 03:00 KST — 첫 수동 완주 뒤 켠다(운영자 2026-12-04)`. 배포 단계 없음(코드·데이터가 바뀌지 않는다 — 워크플로 머리 주석).

**워크플로 확인(로컬)**:
- YAML 파싱 · 구조(PyYAML — 새 의존성 없음): 6개 워크플로 모두 파싱, weekly 입력 기본값 · cron 주석 원문 · 권한 `contents: read` · concurrency `weekly-generate` · 잡 의존 · `uses`/`secrets: inherit` · 서드파티 액션 SHA 고정, eval `on` = pull_request · workflow_call · workflow_dispatch · 입력 이름 같음 · concurrency `eval-live` — `docs/evidence/logs/phase-7-weekly-yaml.log`. actionlint는 이 기계에 없어 **미실행**.
- run 블록 리허설: 워크플로 YAML에서 ⓐ chain · ⓑ reserve · ⓓ summary의 run 블록을 그대로 떼어 bash `-eo pipefail`로 돌렸다. 치환은 둘뿐 — `copilot --remote` → `copilot --local`, `--remote-verify` → `--remote-verify --local-d1`(⑦을 로컬 D1에 — 로컬 D1은 마이그레이션 → `load:d1 --local` → `--explain`으로 준비). ⓑ는 skip_eval=true(예약 없음 — `wai=0`)와 wai_calls=60(로컬 D1에 예약 한 문장 → `reserve:provider:workers-ai` 60행 확인) 두 번, ⓓ는 평가 skipped. 체인 7단계 모두 ok(⑦ 로컬 D1: 활성 = ACTIVE · 재검증 607행 위반 0, 16.0s), 호출 0 — `docs/evidence/logs/phase-7-weekly-rehearsal.log`. 원격 D1은 읽지도 않았다.

시험(`pnpm -r test`에 포함 — `docs/evidence/logs/phase-7-weekly-tests.log`):
- `gen/test/weekly-chain.test.ts` 10건 — 정상 경로(6단계 ok · 원격 skipped · 단계마다 호출 0 · 해시 = ACTIVE · 대상 591 = 활성 PASS 591 · `data/stream` 그대로) · 요약 JSON 꼴(키 · 왕복 · 표 7줄, 가짜 원격 ok) · 플랜 녹화 누락 → 실패(안내 · 뒤 skipped) · 요청 해시 불일치 · 수기 픽스처 → 실패 · 플랜을 바꾼 사본(B2) → 해시 실패("플랜이 바뀌었다", 해시 = phase-7 항목 2의 B2) · ACTIVE가 다른 해시(같은 플랜) → "같은 플랜인데 스트림 해시가 달라졌다" · 가짜 원격: 활성 불일치 · 위반 1건 → 실패 · 단계 안 fetch 시도 → 막고 1회로 셈 → 실패 · 읽기 전용 실행기(쓰기·비 SELECT 거부) · 활성 해시 질의
- `gen/test/weekly-reserve.test.ts` 12건 — 예약 문장 원문 · 형식 검사 · node:sqlite(마이그레이션 전부)에서 멱등 MAX · 다른 날·사용 카운터 그대로 · 읽기 문장 · wrangler 출력 파싱 · 배포 BUDGET_WORKERS_AI 80 · 상수 근거 · 사전 점검 경우(평소 8,800 · 런타임 25/30회 · 배치 90/6회 · 앞선 예약 · 요청 0 · UTC 23시 · 날 불일치) · 점검 표 · 주간 한 표(eval-out 최신 런 calls·소요 · 평가 skipped · 체인 없음)
- `worker/test/budget.test.ts` +5 — effectiveCaps(0 · 60 · 80 · 넘침 · BUDGET_GLOBAL min) · usageOn(예약 · 다른 날 무시 · 사용 카운터 그대로) · 예약 < 상한(20까지만, 21번째 거절) · 예약 = 상한(D1에 쓰지 않고 거절 · 남은 질문 35) · `/api/v1/budget`(today.reserved · 실효 상한 Workers AI 20 · 호출 90 · 질문 45 · caps는 설정 80 · 7일 표는 사용 그대로 · 계약 `BudgetResponse` 통과, reserved 없거나 음수면 거부)
- `worker/test/ask.test.ts` +1 — 예약 80 = 상한: Groq 400 json_validate_failed → Workers AI는 예산 거절로 건너뛰고 OpenRouter가 답(fallback_depth 2), Workers AI 모델 호출 0 · `provider:workers-ai` 행 없음, 응답 budget 34(실효 질문 상한 35 − 1)
- `web/test/budget.test.tsx` +1 — "평가 배치 예약 N"(Workers AI 줄 옆, 예약 = 상한이어도 배치 안내 대신 예약 수), 예약 0 · 칸 없음이면 안 보임

```bash
$ NO_COLOR=1 pnpm -r test ; pnpm lint ; worker · gen · evals · packages/grounding · web typecheck
```
```
packages/grounding  Tests  86 passed (86)
web                 Tests  74 passed (74)    ← 73 + 예약 표시 1
evals               Tests  86 passed (86)    (should-eval 30건 포함 — 파일 변경 없음)
worker              Tests 545 passed (545)   ← 539 + 예약 5(budget) + 1(ask)
gen                 Tests 265 passed (265)   ← 243 + 주간 체인 10 + 예약·한 표 12
pnpm -r test exit=0 · pnpm lint exit=0 · typecheck worker · gen · evals · packages/grounding · web exit=0
```
로그: `docs/evidence/logs/phase-7-weekly-test.log`(`pnpm -r test`), `phase-7-weekly-lint.log`, `phase-7-weekly-tests.log`(새 시험 이름별), `phase-7-weekly-should-eval.log`, `phase-7-weekly-yaml.log`, `phase-7-weekly-chain.log`, `phase-7-weekly-rehearsal.log`

### 항목 2 — 스트림 교체: 바뀐 subject 판정 · 이월 · 해시 전환(12-04, `phase-7/stream-switch`)

**먼저 확인한 사실(설계서 v0.1.53 §4.1(b))**: 설명 컨텍스트(`gen/explain/context.ts`)에는 전역 seq·eventId·적재 시각이 없다 — `source_seq`는 라인·이력 정렬에만 쓰이고 값으로 들어가지 않는다(날짜는 `occurred_at`의 날짜 부분만). 실측: B1(다른 설계사 계약에 해약을 넣어 이벤트 9,439 → 9,417, 데모 설계사 선정 근거 seq가 HELD 6734 → 6718 · 재산정 3041 → 3036으로 밀림)에서 데모 3명 대상 591건이 **전부 그대로**였다. 판정 규칙은 느슨하게 하지 않았다(필드 제외 없음, 키 정렬 JSON 전체 비교).

시험용 스트림(커밋된 플랜 = VCR 재생 → 계약 하나만 바꿈 → `world/expand.ts` → G1~G3, `gen/scripts/stream-variant.ts`, 금액은 전개기·규칙이 만든다):

| 변형 | 바꾼 것 | 스트림 해시 | 이벤트 | G1 · G2 · G3 | 데모 설계사 |
|---|---|---|---|---|---|
| A(운영) | — | `fca1971cdbce563820f4eb0bfeed714e693b7e70728a7cc9784006ce2696e62c` | 9,439 | PASS · PASS · PASS | A-1001 · A-1002 · A-1003 |
| B1 | A-1011(비데모 · 강제 케이스 없음)의 첫 계약 `POL-2025-11001`(2025-07-05)에 202510 해약 추가 | `93c202960feddffca73467f0915bef66ab94aaf0bff4c72ffeb96c199af97fb7` | 9,417 | PASS · PASS · PASS | 그대로(선정 근거 seq만 밀림) |
| B2 | A-1002(데모 2)의 강제 주입 아닌 첫 계약 `POL-2025-02001`(2025-07-05) 월납 120,000 → 130,000 | `4bd9f33e3a737a630b3562123e8c6bc519fc6b0fc6e8133dc28201289b31ebfc` | 9,439 | PASS · PASS · PASS | 그대로(근거 값까지 같음) |

```bash
$ pnpm --dir gen run stream:variant -- B1|B2 --out out/stream-switch/stream      # 같은 변형 2회 → 같은 해시(결정론)
$ pnpm --dir gen run explain:diff -- --from <A> --to <B> --to-dir out/stream-switch/stream --carry --carry-dir out/stream-switch/explain
```

판정 결과(설명 대상마다 지금 설명 생성이 쓰는 컨텍스트 빌더로 옛·새 컨텍스트 → 키 정렬 JSON 동일 여부):

| 전환 | 종류 | 그대로 | 바뀜 | 새로 생김 | 없어짐 |
|---|---|---|---|---|---|
| A → B1 | LINE | 482 | 0 | 0 | 0 |
| | LIMIT | 21 | 0 | 0 | 0 |
| | MONTH_DIFF | 88 | 0 | 0 | 0 |
| A → B2 | LINE | 456 | 26 | 0 | 0 |
| | LIMIT | 21 | 0 | 0 | 0 |
| | MONTH_DIFF | 64 | 24 | 0 | 0 |

- B2 바뀜 50건은 모두 A-1002. 라인 26 = 바꾼 계약의 라인 25(`line.amount` · `policySummary.monthlyPremium`) + 환수 채권 금액(`receivable.amount` — 월 합계에서 온다)이 바뀐 다른 계약 라인 1(`c-A1002-06-2`). 원장 없음(2025-07 체결 — 한도 시행 전)이라 LIMIT 0. 월비교 24 = 그 계약 라인이 있는 달과 그 다음 달(전월 비교).

이월(`--carry` — 그대로인 대상의 활성 버전 PASS 레코드를 새 컨텍스트로 G4·G5·G6 재검증, LLM 호출 0):

| 전환 | 그대로 | 옮김 | 재검증 탈락 | 이력 버전(옮기지 않음) | 생성 대상(캐시 없음) | 카세트로 재생 가능 | 실호출이 필요한 건수 |
|---|---|---|---|---|---|---|---|
| A → B1 | 591 | 591 | 0 | 16 | 0 | 0 | **0** |
| A → B2 | 541 | 541 | 0 | 12 | 50(바뀜 50 — LINE 26 · MONTH_DIFF 24) | 0(`explain` · `explain.wai-gpt-oss-120b`) | **50** |

- 실제 재생성 호출은 하지 않았다. 생성 대상 50건 목록은 로그에 있다.
- 쓴 곳은 `gen/out/stream-switch/`(커밋 안 함) — `data/stream`·`data/explain`은 그대로(`git status --short data/` = `?? data/stream/ACTIVE`뿐, 로그 끝).

시험(`pnpm -r test`에 포함):
- `gen/test/stream-switch.test.ts` 12건 — B1·B2 생성·G1~G3·데모 설계사·seq 밀림 · 결정론(같은 변형 → 같은 해시) · 판정 표(위 수치 고정) · 정규화(키 순서 무시, 값·배열 순서·한쪽 키는 차이) · 1원 차이 → 바뀜 / 라인 삭제·추가 → 없어짐·새로 생김 · 이월 591 / 541 · 생성 대상 50 = 바뀜 전부 · 실호출 50 · 재검증에 걸리는 레코드(본문에 987,654,321원)는 옮기지 않음 · 멱등(다시 돌리면 이미 있음 591) · **해시 전환(node:sqlite, 마이그레이션 전부)** A → B1(`--no-switch` 적재·재검사 → 이월 설명 591 → 같은 적재 명령 재개 → `switch` 라벨 문장 하나 `UPDATE stream_meta SET active = CASE …`, `SET active` 문장은 그것뿐) → 확인(활성 1행 = B1 slot b · slot b 표 행 수 = B1 뷰 ≠ A 뷰 · slot a = A 뷰 · 설명 표 A 607 + B1 591 · `verify:explain` 경로 재검증 B1 591행 위반 0 · demo_agents 3명) → `rollback` A(재검증 607행 위반 0) · 첫 활성화 뒤 **모든 문장 직후 활성 행 = 1** · A → B2(B1 거쳐 비우기 `purgeInactive`가 B1 이월 설명도 지움 → B2 이월 541 → 전환 → 재검증 위반 0, 바뀜 50건은 B2 해시 행 0 · A 해시 행은 남음).
- `worker/test/stream-switch.test.ts` 4건 — 슬롯 b에 새 해시(OTHER_HASH) 스트림을 두고 두 해시 설명이 함께 있을 때: 전환 전 라인 상세 · 한도 상세 · 월 비교가 구 해시 설명만(새 해시에만 있는 라인 c7은 null) → `UPDATE` 한 문장 전환 뒤 새 해시 설명만(새 해시에 없는 월비교 202609는 구 해시 행이 있어도 null) · 같은 쿠키로 200 · `/api/v1/me` 이름이 슬롯 b 값 · `asOf.streamHash` 새 해시 · 옛 ETag로 물어도 304가 아니라 200(새 ETag) · 공개 카드 `streamHash` 새 해시 → 되돌리기(다시 넣기 — 활성 그대로 — + 같은 UPDATE) 뒤 구 해시 설명만 · 활성 해시 행이 FAIL이면 구 해시 PASS 행을 대신 내지 않음. 활성이 아닌 해시 행 하나(c6)만 보는 기존 시험은 `worker/test/api.test.ts` "활성 프롬프트 버전·활성 스트림이 아닌 행은 null" — 중복하지 않고 전환 전/후 · 세 API만 더했다.
- `gen/test/pick-stream.test.ts` 10건 — 아래 "기본 스트림".

**기본 스트림 `data/stream/ACTIVE`**(설계서 v0.1.53 §5.4, `gen/load/views.ts` `pickStream`): `--stream` → ACTIVE(64자 해시 한 줄, 그 스트림의 `.jsonl`·`.meta.json`이 없으면 오류) → 스트림 1개면 그것 → 그 밖 오류(ACTIVE 안내). ACTIVE = `fca1971cdbce563820f4eb0bfeed714e693b7e70728a7cc9784006ce2696e62c` 커밋. 시험: `--stream` 우선 · 1개(ACTIVE 없음/있음) · 여러 개 + ACTIVE · 여러 개 + ACTIVE 없음 → 오류 · 0개 → 오류 · ACTIVE가 없는 해시(여러 개/1개) → 오류 · meta만 있고 `.jsonl` 없음 → 오류 · 형식 오류 · 커밋된 ACTIVE = 지금 고르는 스트림. 적재기·verify는 ACTIVE를 고치지 않는다(운영 재플랜 커밋에서 사람이 고친다).

```bash
$ NO_COLOR=1 pnpm -r test ; pnpm lint ; worker·gen·evals·packages/grounding typecheck
```
```
packages/grounding  Tests  86 passed (86)
web                 Tests  73 passed (73)
evals               Tests  86 passed (86)
worker              Tests 539 passed (539)   ← 535 + 스트림 전환 4(stream-switch.test.ts)
gen                 Tests 243 passed (243)   ← 221 + 스트림 교체 12(stream-switch.test.ts) + 기본 스트림 10(pick-stream.test.ts)
pnpm -r test exit=0 · pnpm lint exit=0 · typecheck exit=0
gen vitest 벽시계 2.6s(새 시험 제외, 같은 기계 2회) → 7.4~7.9s(+약 5s — 변형 스트림 2개 생성·G2 리플레이·뷰 3개), worker 4.3s → 4.9s
```
로그: `docs/evidence/logs/phase-7-stream-switch-variants.log`(B1·B2 생성 · 결정론 · meta 요약), `phase-7-stream-switch-diff.log`(판정 · 이월 · 생성 대상 목록), `phase-7-stream-switch-integration.log`(새 시험 이름별), `phase-7-stream-switch-test.log`(`pnpm -r test`), `phase-7-stream-switch-lint.log`


### 통합 검증(12-04, `phase-7/integration`)

```bash
$ pnpm install --frozen-lockfile && pnpm run build:replay
$ NO_COLOR=1 pnpm -r test ; pnpm lint ; pnpm --dir worker run typecheck ; pnpm --dir gen run typecheck ; pnpm --dir evals exec tsc --noEmit -p . ; pnpm --dir packages/grounding run typecheck
```
```
packages/grounding  Tests  86 passed (86)
web                 Tests  73 passed (73)
evals               Tests  86 passed (86)
worker              Tests 535 passed (535)   ← 기준 514 + 운영 로그 21(log.test.ts · ask-log.test.ts)
gen                 Tests 221 passed (221)   ← 기준 212 + 재구축 9(rebuild.test.ts)
pnpm -r test exit=0 · pnpm lint exit=0 · typecheck worker·gen·evals·packages/grounding exit=0
```
전체 로그: `docs/evidence/logs/phase-7-integration-test.log`

### 항목 3 — 재구축 `pnpm run rebuild --stream <hash>`

- 명령: `pnpm run rebuild [--stream <hash>] [--json]`(루트 → `gen/load/rebuild.ts`). `--stream` 생략 시 `load:d1`과 같은 규칙(`data/stream`의 유일한 스트림). **로컬 D1 전용** — `--remote`는 이유를 찍고 exit 2(원격은 슬롯 흐름: 비활성 슬롯 적재 → `UPDATE` 한 문장 전환 → 다음 날 `--purge-inactive`).
- 비우는 표(파생 21개, `DERIVED_TABLES`): `stream_meta` · `demo_agents` · `explanation` · `rulebook_chunk` · `sim_stub` + 읽기 모델 8표 × 슬롯 a·b. `stream_meta`를 맨 앞에 지워 도중에 멈추면 "활성 스트림 없음"이 된다. `tenant_id` 열이 있는 표는 테넌트 조건으로 지운다.
- 남기는 표(운영 기록 5개, `KEPT_TABLES`): `answer_log` · `budget_counter` · `eval_run` · `eval_case_result` · `llm_trace`. D1의 표(`d1_migrations` · `_cf_*` · `sqlite_*` 제외)가 두 목록의 합과 다르면 지우기 전에 멈춘다.
- 다시 적재: `load:d1`과 같은 함수(`loadSlot` · `loadExplanations` · `loadRulebook` · `loadSimStub`) — 스트림 → 설명 → 사규집 청크 → 시뮬레이션 스텁. 이어서 전수 재검증(슬롯 재검사 · 비활성 슬롯 0행 · `stream_meta` 활성 1행 · 설명 전수 재검증 · 사규집 행 수 · 운영 기록 표 행 수 그대로).
- 체크섬 정의(`CHECKSUM_TABLES` · `CHECKSUM_EXCLUDE`): 표마다 열(제외 열 뺀 것)을 이름 순, 행을 PK 순(PK 없으면 전체 열 순)으로 읽어 sha256(`<표>\n` + 열 이름 JSON + 행마다 값 배열 JSON 한 줄). 전체 = 표별 값(`<표> <sha256>` 줄, 고정 순서)의 sha256. 슬롯 표는 활성 슬롯 것을 슬롯 이름 없이 센다. 제외 열은 `stream_meta.verified_at`(적재 시각) · `stream_meta.slot` 둘뿐.

```bash
$ pnpm run rebuild --stream fca1971cdbce563820f4eb0bfeed714e693b7e70728a7cc9784006ce2696e62c
```
```
11-20(phase-7/rebuild, 로컬 D1 5회)
  1회차  rebuild 완료 53.2s — 전체 체크섬 a3399ed941f6ae455cab8e3bad6e0dd2159cf504c3cdf4e7cc68c06eabea6e58
  2회차  rebuild 완료 53.7s — 전체 체크섬 a3399ed941f6…
  3·4회차 --json  total a3399ed941f6… · problems 0 · durationMs 55970 / 58424
  5회차  --stream 생략 --json  total a3399ed941f6… · problems 0 · durationMs 55333
  운영 기록 시험 행(answer_log 1 · budget_counter 1) 5회 뒤 그대로 · --remote → exit 2
12-04(phase-7/integration, 로컬 D1 1회 — CI '로컬 D1 준비' 순서로 새로 만든 D1, 지우기 전 explanation 0행)
  rebuild 완료 52.6s — 전체 체크섬 a3399ed941f6ae455cab8e3bad6e0dd2159cf504c3cdf4e7cc68c06eabea6e58 · exit=0
  표별 체크섬 14개(읽기 모델 8 · stream_meta · demo_agents · explanation 607행 · rulebook_chunk 40행 · sim_stub 1행)가 11-20 로그와 모두 같다
```
전체 로그: `docs/evidence/logs/phase-7-rebuild.log`(11-20, 5회 · `--remote` 거부), `docs/evidence/logs/phase-7-integration-rebuild.log`(12-04)

시험 `gen/test/rebuild.test.ts`(node:sqlite + 마이그레이션 0001~0007 + 실제 스트림·설명·사규집·스텁, 9건): 2회 재구축 → 표별·전체 체크섬 동일(적재 시각이 달라도) · 슬롯 흐름으로 b에 적재한 같은 스트림과 체크섬 동일 · 라인 금액 1원 차이면 체크섬이 다름 · 운영 기록 표 보존 · 비우기 21표(stream_meta 맨 앞, 테넌트 조건) · 목록 밖 표가 있으면 지우기 전에 멈춤 · 스트림 적재/설명 적재 도중 실패 시 남는 상태와 재실행 시 같은 체크섬 · 재검증 실패 시 던짐. 로그 `docs/evidence/logs/phase-7-rebuild-test.log`(11-20), 통합 뒤 `phase-7-integration-test.log`.

### 항목 4 — 운영 로그(Workers Logs 구조화 JSON)

- 형식: `worker/src/obs/log.ts`의 `logEvent(level, event, fields)` 한 곳 — 한 호출 = `console.<level>` 한 번 = 객체 한 개. `worker/src/**`에서 `console`을 직접 부르는 곳은 이 파일 하나(아키텍처 시험).
- 이벤트(닫힌 목록 7개, `LOG_EVENTS`): `ask`(/ask 한 건 한 줄 — 세션 검사 앞 미들웨어 `askLogging`, 모든 종료 경로에서 정확히 한 줄, `GET`은 없음) · `llm`(공급자 시도 한 줄 — 예전 `[llm] ok` · `[fallback]` 텍스트 줄 대체) · `gateway_direct` · `rules_unavailable` · `turnstile` · `cron_purge` · `unhandled`.
- `ask` 필드: `status` · `outcome`(닫힌 값 12개, `ASK_OUTCOMES`) · answer_log 행과 같은 값(`refused` · `reason` · `groundingStatus` · `provider` · `model` · `fallbackDepth` · `answerId`) · `llmCalls` · `cacheHit` · `latencyMs` · `promptVersion`(지금 `answer/v3`) · `streamHash`(앞 12자) · `rulesUnavailable` · `tools`(이름만) · `violations`(개수만 `{g1, g4, g5, g6}`).
- 싣지 않는 것(시험으로 고정 — `worker/test/ask-log.test.ts` · `log.test.ts`): 질문 본문(정규화 전·후), 답 본문, 툴 인자·결과 값, 위반 토큰 값, IP·쿠키·세션 값, Turnstile 토큰, 시크릿, 공급자 4xx 응답 메시지·생성문. 오류 `msg`는 잘라서(게이트웨이·Turnstile 120자, 규정 검색·LLM·예외 200자).
- 로그량(시험에서 잰 줄 크기, 설계서 §7): `ask` 321~426B · `llm` 201~266B · 질문당 최악 10줄 약 3.2KB, 보통 3줄 약 0.8KB. 질문 하루 상한 150 × 3.2KB ≈ 0.48MB/일, 호출 로그 포함 약 6MB/일 — 수집 0.5GB/일의 약 1.2%.
- `/budget` 7일 집계: 기존 그대로(설계서 v0.1.28 — 이번 변경 없음).
- 응답·상태 코드·예산·answer_log·카운터·캐시 키는 그대로(기존 worker 시험 전부 통과).

```bash
$ cd worker && NO_COLOR=1 pnpm exec vitest run test/log.test.ts test/ask-log.test.ts
```
```
 Test Files  2 passed (2)
      Tests  21 passed (21)
```
전체 로그: `docs/evidence/logs/phase-7-observability-test.log`(11-20, 옛 기준 — 당시 출력 그대로), `docs/evidence/logs/phase-7-integration-test.log`(12-04)

## PR #18 머지 · 배포 확인(2026-12-05)

(이 절의 시점 — 2026-12-05: 머지와 배포까지 끝났고 워크플로 첫 실행은 운영자 몫이었다. 완료 기준 1은 2026-12-06 본 실행으로 통과 — 아래 "항목 1 본 실행(2026-12-06) — 완주".)

- 경과: 첫 푸시 운영자(2026-12-04 05:39 UTC) → `ci` 실패(런 47275433535 — 위 "결정·편차"의 시간 제한) → 수정 fc679c9 → 재푸시 운영자(2026-12-05 02:10 UTC) → PR #18 생성 Claude(02:11 UTC) → 체크: `ci` 통과(러너 gen 17파일 265건, 벽시계 55.38초 — 시간 제한 수정이 러너에서 확인됨), `eval-on-prompt-change` 실호출 없이 통과(`run=false`, 13초) → 머지 운영자(02:22:26 UTC, main 75ccd3b) → 배포 실행 47467141365 성공(버전 `1f813a16…`, 02:23:27 UTC).
- 운영 확인(02:37 UTC, 공개 URL): `/api/v1/health` ok(스트림 `fca1971c…`, 라인 5,200) · `/api/v1/me` promptVersions answer=v3 · `/api/v1/budget` `today.reserved` = groq 0 · workers-ai 0 · openrouter 0(칸이 생김), 상한 groq 55 · workers-ai 80 · openrouter 15 · 질문 75 — 예약 행이 없어 예산 동작은 머지 전과 같다. GitHub가 `weekly-generate`를 active 워크플로로 인식.
- 첫 실행 전 검토(감독): `skip_eval=true`면 WAI=0이라 예약 쓰기가 없고 LLM 호출 0 · 원격은 SELECT만(워크플로 reserve 단계). `actions/download-artifact@v7` 태그는 있다(v7 · v7.0.0). Claude의 예행 실행 시도(`gh workflow run weekly-generate.yml --ref main -f skip_eval=true -f wai_calls=0`)는 세션 권한 분류기가 거부했다(우회하지 않음) — 워크플로 실행은 운영자가 직접 한다.

## 주간 워크플로 예행(2026-12-05 — 평가 건너뜀)

예행은 평가 60문항을 건너뛴 실행이라 "배치 1회 완주"가 아니었다(완료 기준 1은 다음 날 본 실행으로 통과 — 아래). 아래는 운영자가 돌린 예행의 사실(감독 세션이 확인)과 산출물 사본이다.

- 런 47474193942, `workflow_dispatch`(`skip_eval=true` · `wai_calls=0`), 운영자 실행, 2026-12-05 03:36:31 → 03:38:47 UTC, 성공. 잡: chain 03:36:34 → 03:37:53 · reserve 03:37:56 → 03:38:34 · eval **skipped** · summary 03:38:35 → 03:38:47.
- 체인 7단계 모두 ok(39.1s, **LLM 호출 0**): 플랜 재생(계약 426) · 전개(이벤트 9,439) · G1·G2·G3 · 해시 = ACTIVE `fca1971cdbce` · 사규집 `0453f7d205db`(조항 40 · 청크 40) · 설명 대상 591 = 활성 PASS 591 · 원격 읽기 전용 확인 34.0s(원격 활성 = ACTIVE · 재검증 607행 위반 0).
- reserve: 요청 0 → 예약 없음(예약 쓰기 없음), 런타임 실효 상한 80. summary: 한 표 생성 — `actions/download-artifact@v7`이 동작했다(아래 "결정·편차"에서 첫 실행으로 미뤄 둔 확인).
- 흠: summary.md 제목이 평가를 건너뛰었는데도 "주간 배치 — 완주"였다. → 고침(`gen/weekly/summary.ts`, 아래).
- 예행으로 확인되지 **않은** 것: 예약 쓰기(`reserve:provider:workers-ai`) · `workflow_call`로 부르는 평가 60문항 · 원격 `eval_run` 적재 · `/api/v1/budget` today.reserved.workers-ai = 60 → 넷 모두 본 실행에서 확인(아래).
- 산출물 사본(artifact `weekly-chain` · `weekly-summary` 원문 그대로): `docs/evidence/logs/phase-7-weekly-rehearsal-47474193942/`(`chain.log` · `chain.json` · `summary.md` · `summary.json`).

### 주간 요약 제목 고침(2026-12-05, `gen/weekly/summary.ts`)

- 전: 제목 = `ok ? "완주" : "미완주"`, `ok`는 "체인 ok + 예약 · 평가가 success 또는 skipped" — 평가를 건너뛰어도 "완주". 실패가 있으면 "미완주"만 나오고 무엇이 실패했는지는 제목에 없었다. 체인 요약(`chain.json`)이 ok인데 chain 잡이 실패한 경우는 실패로 세지 않았다.
- 뒤: summary.json에 `status`(`complete` · `chain-only` · `incomplete`)와 `failed`(실패한 잡) 칸, 제목은 셋 중 하나 — `ok`의 뜻(실패 없음)은 그대로.

| 경우 | 제목 |
|---|---|
| 체인 ok + 평가 success(또는 잡 결과 없이 평가 산출물 있음) | `주간 배치 — 완주` |
| 실패 없음 + 평가 skipped(예행 47474193942) | `주간 배치 — 체인만(평가 건너뜀)` |
| 체인 · 예약 · 평가 중 실패(failure · cancelled 등) | `주간 배치 — 미완주(실패: 체인 · 예약(failure) · 평가(cancelled))`처럼 실패한 잡을 모두 |

- 시험 `gen/test/weekly-reserve.test.ts` +3(12 → 15): 평가 skipped(예행과 같은 입력) → 체인만 · 제목에 "완주" 없음, 평가 성공 → 완주(잡 결과 없이 산출물만 있어도), 실패 7가지(체인 ok=false · 체인 요약 없음 + failure · 요약 없음 + success · chain.json ok인데 잡 failure · 예약 failure · 평가 failure · 평가 cancelled, 셋 다 실패면 셋 모두 제목에). 워크플로 YAML은 그대로(같은 인자).
- 예행 산출물 `chain.json`으로 고친 스크립트를 다시 돌리면(예약 요청 0 · 평가 skipped) 제목이 `## 주간 배치 — 체인만(평가 건너뜀)`이다(로컬, LLM 0). 사본의 `summary.md`는 예행 당시 출력 그대로 둔다.
- `pnpm -r test` gen 273 → 276, 전부 통과(`docs/evidence/logs/phase-8-final-pnpm-r-test.log`).

## 항목 1 본 실행(2026-12-06) — 완주

완료 기준 1의 증거다. 아래 사실은 감독 세션이 직접 확인한 것(GitHub Actions 런 · 공개 URL · 원격 D1 조회)과 이 작업이 artifact 사본에서 직접 읽은 값이다 — 이 작업은 원격 · 공개 URL · LLM을 부르지 않았다.

- 런 **47637808864**, `workflow_dispatch`(`gh workflow run weekly-generate.yml --ref main`, 기본 입력 — wai_calls 60 · groq_calls 50 · load_remote true · skip_eval false), head `d8e60f7`(PR #20 머지 뒤), **운영자 실행**, 2026-12-06 10:19:16 → 10:46:00 UTC(26분 44초), **성공**.
- 잡(UTC):

| 잡 | 시작 → 끝 | 결과 |
|---|---|---|
| chain | 10:19:20 → 10:20:47 | 성공 |
| reserve | 10:20:50 → 10:21:27 | 성공 |
| eval(`eval-on-prompt-change`, `workflow_call`) | 10:21:29 → 10:45:47 | 성공 |
| summary | 10:45:50 → 10:46:00 | 성공 |

- 한 표(artifact `weekly-summary`의 `summary.md` 원문 그대로):

```markdown
## 주간 배치 — 완주

LLM 호출: 플랜 0 · 설명 0 · 사규집 0(생성 합 0 — 녹화 재생) · 평가 Groq 46 · Workers AI 48

| 단계 | 결과 | 소요 | LLM 호출(Groq · Workers AI) | 비고 |
|---|---|---|---|---|
| 체인 · 플랜 재생(녹화) | ok | 0.1s | 0 · 0 |  |
| 체인 · 전개 | ok | 0.2s | 0 · 0 |  |
| 체인 · 검증 G1·G2·G3 | ok | 2.9s | 0 · 0 |  |
| 체인 · 해시 대조(ACTIVE) | ok | 0.0s | 0 · 0 |  |
| 체인 · 사규집 재생 대조 | ok | 0.0s | 0 · 0 |  |
| 체인 · 설명 대상 대조 | ok | 2.7s | 0 · 0 |  |
| 체인 · 원격 읽기 전용 확인 | ok | 35.6s | 0 · 0 |  |
| 예약(사전 점검 → 예약 한 문장) | 예약 60 | — | 0 · 0 | 최악 8,800뉴런 ≤ 9,500 — 예약 60, 런타임 실효 상한 20 · 런타임 실효 상한 20 |
| 평가 60문항(eval-on-prompt-change 재사용) | success | 22m 35s | 46 · 48 | 20261206T102251-weekly · trigger weekly · set all |

배포 단계 없음 — 주간 체인은 코드·데이터를 바꾸지 않는다(스트림 자동 교체 없음, DECISIONS 2026-12-04 §14.1-6 (c)).
```

- 체인 세부(`chain.json`): 시작 10:20:02.650Z · 소요 41.6s · 계약 426 · 이벤트 9,439 · G1 · G2 · G3 PASS(데모 A-1001 · A-1002 · A-1003) · 스트림 = ACTIVE `fca1971cdbce` · 플랜 sha256 = 커밋본 · 사규집 `0453f7d205db`(조항 40 · 청크 40) · 설명 대상 591 = 활성 PASS 591(LINE 482 · LIMIT 21 · MONTH_DIFF 88) · 원격 활성 = ACTIVE · 재검증 607행 위반 0 · 체인 LLM 호출 합 0.
- 예약 확인(감독 세션, 10:21:58 UTC 공개 URL): `/api/v1/budget` today.reserved workers-ai 60 · providers workers-ai {used 0, cap 20} · global {used 0, cap 45} · calls {used 0, cap 90}, `/api/v1/me` budget remainingToday 45. 원격 D1 `budget_counter`의 2026-12-06 행은 `reserve:provider:workers-ai` = 60 하나뿐(10:46 UTC 조회 — 평가 하네스 호출은 러너의 로컬 D1에 센다).
- 평가 런 `20261206T102251-weekly`(answer=v3 · `PROMPT_VERSIONS explain_line=v6,explain_limit=v6,explain_month=v6,answer=v3,schema_hint=v1` · set all · trigger weekly, 10:22:51 → 10:45:26 UTC):

| 축 | 주간 런(normal 60건) | 관문값(60문항 런) | 판정 |
|---|---|---|---|
| 그라운딩 통과율 | 43.9% (18/41) | 52.2% | **미달** |
| 거부 정확도 | 93.33% (56/60) | 80.3% | 이상 |
| 툴 정확도 | 72.22% (26/36) | 63.6% | 이상 |
| 내용 일치 | 15.56% (7/45) | 25.8% | **미달** |
| 통과 문항 | 21/60 | | |

  - 평균 지연 4,283ms. rulesUnavailable 4건은 따로 통과 2/4(A-11 · G-57 통과, A-04 · G-42는 RULES_UNAVAILABLE 대신 OUT_OF_SCOPE로 거부).
  - 호출: Groq 46(usage 있는 45호출 — 입력 143,876 · 출력 9,152) · Workers AI 48(입력 153,598 · 출력 11,934), 합 94. 공급자별 문항 groq 28 · workers-ai 31 · none 1(G-54 — 서버 가드가 LLM 없이 거부), `assignOffset` 1. **429 0건**. **json_validate_failed 1건**(G-26 — Groq, 규정 인용 칸 `article` · `chunkId` 누락, 케이스 실패로 채점). 그 밖 오류 0(R3 대상 0).
  - gate.md 판정 "통과" — 기준 행이 없어 R1 · R2는 비교할 것이 없었다(네 축 0/0, 아래 "본 실행에서 드러난 것" 3), 절대 관문값 미달 표시 두 축.
  - 케이스별 결과는 산출물 `runs.jsonl` · `load.sql`에 있지만 저장소에 넣지 않았다 — 같은 내용이 원격 `eval_case_result`(64행)와 공개 `/evals`(런 상세 `GET /api/v1/evals/20261206T102251-weekly`)에 있고, 케이스 표는 보고서 사본 `weekly-20261206-report.md` 4절에 있다.
- 원격 적재(워크플로 자동 — `load_remote` 기본 true): 10:46 UTC 조회 `eval_run` 맨 위 = `20261206T102251-weekly` · trigger weekly · answer v3 · total 60 · passed 21 · grounding 0.439 · refusal 0.9333 · tool 0.7222 · model `groq+none+workers-ai` · 케이스 행 64. 공개 `/api/v1/evals` 런 목록 맨 위에 21/60.
- **이번 실행으로 처음 확인된 것**(예행 · 로컬 리허설에서 못 본 것): ① 예약 쓰기(원격 `reserve:provider:workers-ai` 60 → 런타임 실효 상한 Workers AI 20 · 질문 45가 공개 `/budget` · `/me`에 반영) ② `workflow_call`로 부른 평가 60문항(Groq · Workers AI 실호출, 22분 35초) ③ 원격 `eval_run` 자동 적재(`github.event_name != 'pull_request'` 조건 — workflow_dispatch에서 참) ④ eval-out artifact로 만든 한 표(평가 행의 호출 수 · 소요가 `summary.json`과 같다).
- 산출물 사본(artifact 원문 그대로 — 32자리 16진 문자열 · 이메일 · 시크릿 모양 없음 확인, 64자리 해시는 스트림 · 플랜 · 뷰 해시): `docs/evidence/logs/phase-7-weekly-run-47637808864/` — `chain.log` · `chain.json`(artifact `weekly-chain`), `summary.md` · `summary.json`(`weekly-summary`), `run.log` · `gate.md` · `eval-summary.json`(`eval-out`의 `summary.json` — 이름이 겹쳐 바꿈), `weekly-20261206-report.md`(감독 세션이 `pr-report.ts`로 만든 평가 런 보고 — 호출 · 토큰 · 429 · 케이스 표).

## 본 실행에서 드러난 것

1. **활성 answer=v3의 두 번째 60문항 런이 절대 관문값 두 축 미달**: 그라운딩 43.9% < 52.2%, 내용 일치 15.56% < 25.8%(거부 93.33 ≥ 80.3 · 툴 72.22 ≥ 63.6). 관문값은 첫 60문항 런(재채점 r1)에서 3%p 뺀 값이라 r1은 넘었다 — 미달은 이번이 처음이다. `evals/THRESHOLDS.md` 규칙 원문: "관문값 열은 **60문항 런(승격·주간)에만** 쓴다(운영자 2026-11-17 — 60문항 율로 정한 값이라 PR 표본 20건에는 적용하지 않는다). 미달이면 `/evals`·관문 표에 표시하고, 다음 60문항 런에서도 미달이면 그 버전을 되돌리는 PR." 이번 미달은 관문 표(gate.md)에 표시됐다. **answer=v3은 60문항 평가를 받은 가장 앞 버전이라 되돌릴 버전이 없다** — 파일로는 v1 · v2가 있지만 Phase 4 부록 A 녹화 때의 버전으로 60문항 런이 없고, v4 · v5 · v6은 관문을 통과하지 못했다(`prompts/answer/CHANGELOG.md` — v4는 머지 사고로 2026-11-18 약 10분 배포됐다가 되돌려졌고, v5 · v6은 켜지 않았다). 다음 60문항 런에서도 미달일 때의 처리는 규칙에 없다 — **운영자 결정 필요**. 관문값 · THRESHOLDS.md는 고치지 않았다. → 운영자 결정 2026-12-07(아래 "PR #21 경과 · 운영자 결정" — 수치 그대로, 되돌릴 버전이 없으면 표시 + 원인 조사, 주간 런 3회 뒤 규칙을 다시 정한다).
2. **r1(관문 기준 런)과의 비교**(공개 `/api/v1/evals/<runId>` 케이스 결과 — 감독 세션 조회): 통과 26 → 21, 둘 다 통과 18(A-04 · A-08 · A-09 · A-10 · A-11 · G-42 · G-44 · G-46 · G-48 · G-49 · G-50 · G-51 · G-52 · G-53 · G-55 · G-57 · G-59 · G-60).
   - r1 통과 → 주간 실패 8: G-17(groq → groq, GROUNDING) · G-23(groq → workers-ai, GROUNDING) · G-36(workers-ai → groq, GROUNDING) · G-40(workers-ai → workers-ai, CONTENT) · G-43(workers-ai → groq, CONTENT) · G-45(workers-ai → groq, CONTENT) · G-47(workers-ai → groq, GROUNDING) · G-58(workers-ai → workers-ai, TOOL). r1 실패 → 주간 통과 3: G-13 · G-54 · G-56.
   - 유형별 통과(주간 / r1): line 1/15 · 2/15, limit 1/12 · 1/12, deferral 0/8 · 1/8, rule 5/10 · 9/10, refusal 14/15 · 13/15.
   - 실패 종류(주간): GROUNDING 23 · CONTENT 10 · REFUSAL 4 · TOOL 2(r1: GROUNDING 17 · CONTENT 7 · REFUSAL 9 · ERROR 1).
   - 같은 공급자가 맡은 문항은 60건 중 32건뿐이다(공급자 배정이 런마다 다르다 — 같은 조건 비교가 아니다).
   - 런 하나의 통과 여부는 다음 런을 잘 예측하지 못한다(r1 통과 26건 중 8건이 뒤집혔다). 원인(모델 쪽 변화 · 공급자 배정 · 실행 간 분산)은 이 두 런으로 가를 수 없다. 예시 질문 칩이 r1 통과 문항 위주였던 규칙(v0.1.57)은 이 비교로 바꿨다 — 설계서 v0.1.59(`phase-8.md` "칩 재선정").
3. **주간 런의 gate.md는 "기준 없음 60건"으로 R1 · R2를 비교하지 않았다** — 이유(코드 근거): `.github/workflows/eval-on-prompt-change.yml`의 "기준 행(원격 읽기 …)" 단계가 `if: steps.plan.outputs.run == 'true' && github.event_name == 'pull_request'`라, `workflow_call`로 불린 주간 평가(이벤트 = 호출한 쪽의 `workflow_dispatch`)에서는 건너뛰어 `ref.json`이 생기지 않는다. 관문 단계는 `ref.json`이 없으면 `--ref` 없이 `evals/src/gate.ts`를 부르고(`ref=(); [ -f "$DIR/ref.json" ] && ref=(…)`), `gate.ts`는 빈 행으로 `buildReference`를 불러 60건 모두 기준 없음 → 네 축 0/0 · 안정 케이스 0건이 된다. 디스패치 · 주간 경로는 `enforce`가 빈 값이라 실패여도 잡을 실패시키지 않고, 60문항 런에는 절대 관문값 미달만 표시한다(`gate.ts` `belowThresholds` — `total >= 60`일 때만, 실패로 세지 않음). R1 · R2는 설계서 §6.3 v0.1.46의 "PR 표본 20건 판정"이고 THRESHOLDS.md는 "60문항 쪽 허용 폭은 주간 런 3회가 쌓인 뒤 다시 본다" — 60문항 런끼리 비교하는 규칙은 아직 없으므로 **설계대로의 동작**으로 본다. **확인 필요** 한 가지: 관문값 두 축 미달인 런인데 gate.md 제목이 "eval-on-prompt-change — 통과"다(`ok`는 R1 · R2 · R3만 본다 — 설계대로). 주간 요약 제목도 평가 잡 결과(success)만 보고 "완주"라, 두 제목만 보면 미달이 보이지 않는다. 고치지 않았다.
4. **주간 런이 원격에 적재되면서 PR 표본 관문의 케이스별 기준이 바뀐다.** 규칙(`gate.ts` `buildReference` · 설계서 §6.3 v0.1.46): 같은 `PROMPT_VERSIONS`(주간 런과 r1은 같다 — 공개 응답 `promptVersions`로 확인)의 baseline · weekly · rescore:* · variance:* · pr:* 런에서 그 케이스의 normal 행(재채점이 있으면 원본과 옛 재채점은 빼고, 오류 행 제외 — G-26의 json_validate_failed는 `error`가 아니라 실패 행으로 든다)을 최근 순으로 세어 3회 이상이면 최근 3회 과반 · 안정 케이스(R2) = 그 3회 모두 통과, 3회 미만이면 그 버전의 최신 60문항 런 값.
   - 부록 A 12건(고정): 전 = variance 2026-11-17 · 11-16-b · 11-16-a 세 런 과반(r1은 네 번째라 빠진다) → 후 = **주간 · variance 11-17 · 11-16-b** 과반(11-16-a가 빠진다).
   - 층화 8건(G-15 · G-18 · G-31 · G-32 · G-43 · G-45 · G-54 · G-58): 전 = r1 하나 → 후 = 행이 2개(주간 · r1)라 여전히 과반이 아니고 "최신 60문항 런"이 **주간 런**으로 바뀐다(started_at 2026-12-06 > 2026-11-13). 셀 수 있는 것(공개 응답 · 보고서 표): 기준 통과 **r1 3건(G-43 · G-45 · G-58) → 주간 1건(G-54)**, 주간 런 축별(이 8건) 그라운딩 2/6 · 거부 8/8 · 툴 3/5 · 내용 0/6. 층화 쪽 기준이 낮아져 다음 PR 표본에서 이 8건으로는 하락이 잡히기 어려워진다.
   - 부록 A 12건의 새 기준은 저장소 고정 자료 `evals/test/fixtures/appendix-a-n3.json`(r1과 n=3 세 런의 점수 — 운영자 2026-11-17 관문 결정 때 원격 행에서 옮긴 것)과 주간 보고서 표로 셌다. 감독 세션이 원격을 읽기 전용으로 대조했다(2026-12-06 — `eval_run`에 answer=v3 런은 baseline · r1 · variance 세 런 · 주간뿐이고, `eval_case_result`의 부록 A 12건 × 다섯 런 통과 값으로 센 과반 통과 · 안정 케이스가 아래와 같다. 축별 수는 고정 자료 기준이고 원격과 대조하지 않았다): 과반 통과 7(A-02 · A-04 · A-08 · A-09 · A-10 · A-11 · A-12) → 6(A-02 빠짐), 안정 케이스 6(A-04 · A-08 · A-09 · A-10 · A-11 · A-12) → 5(A-12 빠짐 — 주간 실패), 축별 기준 통과 그라운딩 8/9 → 7/9 · 거부 12/12 → 12/12 · 툴 7/7 → 7/7 · 내용 4/9 → 3/9.
5. **answer=v3의 토큰**(v4 이후의 2단계 예산 맞춤이 없다): 호출당 입력 3,600 초과 6건 — G-16 · G-17 · G-22 · G-23 · G-34 · G-36의 2단계(최대 G-34 4,238), 질문당 합 7,500 초과 4건 — G-17 7,602 · G-22 7,573 · G-23 7,682 · G-34 8,117. 이번에는 429 0건이었다. 평가 중 Groq 입력 합 143,876 + 출력 9,152 = 153,028토큰 — Groq TPD 200K의 약 77%.

## PR #21 경과 · 운영자 결정(2026-12-07 — 감독 세션이 확인한 사실)

- `phase-7/close`(47907e7 — 본 실행 기록 · 칩 재선정 · 총 호출 수 · README) 푸시 운영자 2026-12-07 11:40 UTC(push ci 런 47812463847이 11:40:45에 시작) → PR #21 생성 Claude 11:41:30 UTC(`gh pr create`).
- 체크 5개 통과: `ci` test · e2e — push 런 47812463847, pull_request 런 47812592756(러너 E2E 53 passed 1.1m + 저하 모드 4 passed 11.7s, 러너 번들 89,664 B) · `eval-on-prompt-change` 런 47812592787(11:41:32 → 11:41:45, 13초 — 실호출 없음: 프롬프트 · `PROMPT_VERSIONS` 변경 없음).
- 머지 운영자 2026-12-07 11:52:45 UTC(main `d8e60f7` → `cce6223`). deploy 런 47814419917 성공(11:52:48 → 11:53:31) · main ci 47814419848 성공.
- 배포 뒤 공개 URL 재확인(감독 세션 11:54:45 → 11:56:45 UTC, 기본 모드 — `/api/v1/me/ask` POST 0건): 18/18 통과. 화면 4 칩이 새 목록(`web/src/examples.json`)이고 화면 5 `/evals` 맨 위가 `20261206T102251-weekly` 21/60 · "관문값 미달" 표시다 — `phase-8.md` "공개 URL 재확인(2026-12-07)".
- **운영자 결정(2026-12-07 — 원문 "1. 다시처리 2. 주석유지 3. 일단 보류 4. 마무리해줘", 감독 세션이 물은 세 가지에 대한 답)**:
  1. answer=v3 관문값 미달 처리 = "다시처리" — 감독 권고("관문값은 그대로 두고 주간 런 3회가 쌓인 뒤 다시 정한다")대로로 읽었다(이 읽기는 감독 세션의 해석이다): 관문값 수치 그대로 · 되돌릴 버전이 없으면 되돌리는 PR 대신 표시 + 원인 조사 · 60문항 판정 규칙은 주간 런 3회(지금 1회)가 쌓인 뒤 분포를 보고 다시 정한다. 설계서 v0.1.60 §13.1 · `evals/THRESHOLDS.md` 조정 이력 · `docs/DECISIONS.md` 2026-12-07. 관문값 수치 · 골든 · R1 · R2 · R3 · 프롬프트는 바꾸지 않았다.
  2. 주간 워크플로 cron = "주석유지" — `.github/workflows/weekly-generate.yml`의 `# schedule:` 그대로, 실행은 수동.
  3. Phase 6 · 7 · 8 판정 = "일단 보류".
- 다음 주간 런(수동)이 돌면: 관문 표의 미달 표시 확인 · r1 / 주간 런과 케이스별 비교(원인 조사 자료) · 칩 참조 파일에 런 추가(`web/scripts/examples.reference.json` → `node web/scripts/examples.mjs`, 설계서 v0.1.59) · 총 LLM 호출 수 표 갱신.

## 산출물

- 본 실행 산출물 사본 `docs/evidence/logs/phase-7-weekly-run-47637808864/`(2026-12-06 — `runs.jsonl` · `load.sql`은 넣지 않음, 케이스별 결과는 원격 · 공개 `/evals`), 이 기록의 시험 로그 `docs/evidence/logs/phase-7-close-*.log`
- 예행 산출물 사본 `docs/evidence/logs/phase-7-weekly-rehearsal-47474193942/`, 제목 고침 `gen/weekly/summary.ts` · `gen/test/weekly-reserve.test.ts`(2026-12-05)
- 항목 1: `.github/workflows/weekly-generate.yml`, `.github/workflows/eval-on-prompt-change.yml`(`workflow_call` · 원격 적재 조건), `gen/weekly/chain.ts`(`weekly`) · `reserve.ts`(`weekly:reserve`) · `summary.ts`(`weekly:summary`), `gen/world/plan.ts`(`buildPlan`에 재생 원본 인자), `gen/test/weekly-chain.test.ts` · `weekly-reserve.test.ts`, `worker/src/llm/budget.ts`(`effectiveCaps` · `usageOn` 예약) · `worker/src/db/ScopedQuery.ts`(`budgetRows`에 예약 행) · `worker/src/api/ask.ts`(실효 상한), `contracts/api/v1/copilot-overlay.json`(`BudgetUsage` · `BudgetResponse`), `web/src/api.ts` · `web/src/screens/Budget.tsx`, 시험(worker budget · ask, web budget), `docs/RUNBOOK-replan.md`, 설계서 v0.1.54
- 항목 2: `gen/explain/diff.ts`(`explain:diff` — 판정 · `--carry` · 생성 대상), `gen/scripts/stream-variant.ts`(`stream:variant` — 시험용 스트림 B1·B2), `gen/load/views.ts`(`pickStream` ACTIVE 규칙 · 스트림 폴더 인자 · 뷰 임시 폴더), `gen/load/flow.ts` · `d1.ts`(`--no-switch`), `data/stream/ACTIVE`, `gen/test/stream-switch.test.ts` · `pick-stream.test.ts`, `worker/test/stream-switch.test.ts`, 설계서 v0.1.53
- `gen/load/rebuild.ts`, `gen/load/d1.ts`(설명 레코드 읽기·사규집·스텁 적재를 함수로 분리), `gen/test/rebuild.test.ts`, 루트·gen `package.json`의 `rebuild` 스크립트
- `worker/src/obs/log.ts`, `worker/src/api/ask.ts`(askLogging), `worker/src/llm/providers.ts` · `answer.ts` · `api/http.ts` · `me.ts` · `turnstile.ts` · `index.ts`(텍스트 로그 → `logEvent`), `worker/test/log.test.ts` · `ask-log.test.ts` · `console.ts`
- 설계서 v0.1.51(운영 로그) · v0.1.52(재구축 · §14.1-6 결정), `docs/DECISIONS.md` 2026-12-04 두 행, `docs/PHASES.md` Phase 7 cron 요일

## 결정·편차

- **본 실행 기록의 입력**(2026-12-06, `phase-7/close`): 런 · 잡 시간 · 예약 확인 · 원격 적재 · r1 비교는 감독 세션이 직접 확인한 사실을 옮겼고, 단계별 소요 · 호출 · 토큰 · 축 값은 artifact 사본에서 직접 읽었다. 이 작업은 원격 · 공개 URL · LLM · `gh`를 부르지 않았다. 관문값 미달의 처리 · cron 켜기 · Phase 7 판정은 운영자 몫으로 남겼다(관문값 · `evals/THRESHOLDS.md` · 워크플로 그대로).
- 지시는 "v3은 가장 앞 버전이라 되돌릴 버전이 없다"였다 — 파일로는 `prompts/answer/v1.md` · `v2.md`가 있어서 "60문항 평가를 받은 가장 앞 버전"으로 적었다(v1 · v2는 Phase 4 부록 A 녹화 때의 버전, 60문항 런 없음).
- 감독 세션 검토에서 고친 것(2026-12-06): ① 본 실행 사본 폴더의 `chain.log` · `run.log`가 `.gitignore`의 `*.log`에 걸려 커밋에서 빠져 있었다(예외가 `docs/evidence/logs/*.log` 한 층뿐) — 예외에 `docs/evidence/logs/**/*.log`를 더하고 두 파일을 넣었다(러너 경로 말고 계정 · 시크릿 모양 없음 확인). ② "v4 · v5 · v6은 켜지지 않았다"는 v4가 2026-11-18 머지 사고로 약 10분 배포된 사실과 어긋나 고쳤다. ③ "본 실행에서 드러난 것" 4의 부록 A 12건 수치는 가정 대신 원격 읽기 전용 조회(`eval_run` · `eval_case_result`)로 대조했다. ④ (2026-12-07) 같은 이유로 예행 사본 폴더 `phase-7-weekly-rehearsal-47474193942/`의 `chain.log`도 PR #20 커밋에서 빠져 있었다(문서는 있다고 적었다) — artifact 원문과 같은 파일을 넣었다.

- 항목 1 체인은 **PHASES 원문(world:plan 실호출 → stream 커밋 → D1 재적재 → explain → rulebook → evals → deploy)과 다르다** — DECISIONS 2026-12-04 §14.1-6 (c)대로 녹화 재생(호출 0) → 전개 → G1~G3 → 해시 = ACTIVE → 사규집 = 커밋본 → 설명 대상 대조 → 원격 읽기 전용 확인 → 예약 → 평가 60문항 → 한 표. 스트림을 바꾸지 않으니 커밋·재적재·설명 재생성·배포가 없다(설계서 v0.1.54 §12에 한 문장). 운영 재플랜은 `docs/RUNBOOK-replan.md`.
- 평가 날 Workers AI는 v0.1.39의 "설정 커밋 → 배포 → 되돌림(BUDGET_WORKERS_AI 0)" 대신 **예약 행**(`reserve:provider:workers-ai`)으로 막는다(운영자 2026-12-04). 기본 예약 = 평가 Workers AI 호출 수 60 → 런타임 실효 상한 20(질문 45) — 런타임 + 평가가 설정 상한 80회 안에 든다(최악 8,800뉴런). v0.1.39와 같은 0을 원하면 `wai_calls`와 무관하게 예약을 80으로 하면 된다(지금은 그렇게 하지 않았다).
- 사전 점검 수식은 지시("사용 × 98 + 배치 + 평가 × 110")에서 둘을 바꿨다: ① 런타임 사용 단가 98 → **110** — 런타임 폴백은 평가 하네스와 같은 답변 경로이고 그 실측이 4,641.6 ÷ 42 = 110.5(phase-6.md 기준선)라서(98은 설명 배치 실측 — 배치 사용에만 98). ② 런타임 항을 "지금까지 사용"이 아니라 **max(사용, 예약 뒤 실효 상한)** 로 — 예약 뒤에도 런타임이 실효 상한까지 더 쓸 수 있어서. 그리고 그날 앞선 예약(평가 하네스 호출은 로컬 D1에 세어 원격 카운터에 없다)을 더하고, UTC 23시 이후 시작은 0으로 했다.
- 예약 0이면 `effectiveCaps`가 설정 상한 객체를 그대로 돌려준다 — 전역을 다시 계산하면 손으로 만든 상한(시험의 `{global: 3, …}`)에서 값이 달라져 "예약 0 = 지금과 같은 동작"이 깨졌다(첫 실행에서 budget 시험 1건 실패 → 고침).
- 사규집 대조는 조항 레코드의 `provider` 칸만 뺀다 — 재생은 "vcr", 커밋본(녹화)은 "groq"라 바이트 비교가 첫 줄에서 깨졌다(나머지 칸 · 청크는 같다 — 확인).
- 주간 한 표의 평가 수치는 `eval-out` artifact(호출된 잡이 올린 것)의 `summary.json` `calls`에서 읽는다 — 평가 잡에 출력(outputs)을 더하지 않으려고(pull_request 분기를 건드리지 않게). 이를 위해 `actions/download-artifact@v7`을 처음 쓴다(1st party — 버전은 오프라인이라 확인 못 함, 첫 실행에서 확인).
- 호출하는 쪽 eval 잡에 `pull-requests: write`를 준다 — 호출되는 잡이 그 권한을 선언하고 있어 호출하는 쪽이 더 좁으면 워크플로가 시작되지 않는다(PR 코멘트 단계는 pull_request가 아니면 건너뛴다). 워크플로 최상위는 `contents: read`.
- `/budget` 응답 계약이 없어서(`copilot-overlay.json`에 `BudgetResponse`가 없었다) 이번에 `BudgetUsage` · `BudgetResponse`를 더했다. `today.reserved`는 계약에서 필수, `web/src/api.ts`에서는 선택(예약 칸이 없던 배포와 함께 돌 때).
- 체인 CLI의 `--local-d1`은 워크플로 run 블록 리허설용(⑦을 로컬 D1에) — 워크플로는 쓰지 않는다.
- 첫 푸시 CI 실패(2026-12-05, ci 런 47275433535): gen `stream-switch.test.ts` "같은 변형은 같은 해시(결정론)"가 러너에서 6,707ms(기본 제한 5초). 러너는 로컬보다 약 7~8배 느리다(gen 벽시계 60.4s). 고친 것: CI에서 1초를 넘긴 시험과 그 훅에 러너 실측 5배 이상(하한 30초) 제한을 명시 — stream-switch 3건(60s · 30s · 30s), rebuild `beforeAll` 120s(리플레이, 기본 10초였다) · `beforeEach` 30s · 시험 5건 30s. weekly-chain 10건은 처음부터 120s(최대 19,258ms의 6.2배), answer-fixture · stream-switch `beforeAll`은 이미 600s. gen 전역 기본값은 올리지 않았다, 단언·시험 수(265) 그대로. 체인 실행 공유는 하지 않았다 — weekly-chain의 전체 체인 실행 4번(원격 없음 · 가짜 원격 ok · 활성 불일치 · 위반)은 결과가 서로 달라 하나로 합칠 수 없고, stream-switch는 B1·B2 생성을 이미 `beforeAll`에서 나눠 쓰며 "같은 변형" 시험은 다시 생성해야 결정론을 본다. 러너 실측(파일별 초): weekly-chain 57.1 · stream-switch 48.7 · rebuild 18.3 · explain-stream 6.9 · answer-fixture 6.4 · verify 2.7 · expand 1.7 · contracts 1.1. 로컬 CPU 부하 2회(약 3.5배 느림) 모두 통과 — 러너 속도 그대로는 CI에서만 확인 가능. 로그 `docs/evidence/logs/phase-7-weekly-ci-timeout.log`.

- 항목 2의 "라인 diff"는 **컨텍스트 diff**로 했다 — 설명 대상마다 설명 생성이 쓰는 컨텍스트 빌더로 옛·새 컨텍스트를 만들어 키 정렬 JSON이 같은지 본다(설명 본문이 기대는 값 전부가 대상, 감독 세션 설계).
- B1은 지시 예시(월납 보험료) 대신 **해약 추가**로 했다 — 월납만 바꾸면 이벤트 수가 같아 전역 seq가 그대로라(첫 시도 `b926701d…` 9,439건, 데모 설계사 근거 seq 동일) "내용은 같은데 seq만 밀린" 경우를 시험할 수 없다. 해약 추가는 이벤트 수를 바꿔(9,417) 그 뒤 모든 설계사의 seq를 민다. 월납 변경은 B2에서 쓴다.
- 시험용 스트림은 **커밋하지 않고 시험이 임시 폴더에 그때그때 만든다** — 스트림 하나 4.9MB(2개면 약 10MB), 생성은 플랜 재생 30ms · 전개 40ms · G1~G3 약 3s로 짧다. 플랜·규칙이 바뀌면 시험이 따라온다.
- 이월 대상은 **활성 프롬프트 버전 · PASS 레코드만** — FAIL 레코드(지금 0건)와 이력 버전(v4 16건)은 옮기지 않는다. 그래서 새 해시에서는 옛 FAIL 대상이 생성 대상이 된다(옛 해시에서는 FAIL 레코드도 캐시라 배치가 건너뛰었다).
- "실호출이 필요한 건수" = 생성 대상 중 카세트(`explain` · `explain.wai-gpt-oss-120b`)에 라벨이 있고 요청 해시가 지금 컨텍스트로 만든 해시와 같은 것을 뺀 수. 바뀐 대상은 컨텍스트가 달라 요청 해시도 달라서 카세트로 재생되지 않는다.
- 적재 순서를 위해 `load:d1 --no-switch`를 더했다(재검사까지 하고 전환하지 않음 → 설명 적재 → 같은 명령 재개 → 전환). 기본 동작은 그대로.
- `pickStream`: ACTIVE가 있으면 스트림이 1개여도 ACTIVE를 본다 — ACTIVE가 없는 해시를 가리키면 스트림이 1개여도 오류(지시의 "ACTIVE가 가리키는 해시의 스트림 파일이 없으면 오류"를 개수와 관계없이 적용 — 옛 스트림을 지우고 ACTIVE를 안 고친 커밋을 조용히 넘기지 않게).
- `viewsOf`의 뷰 폴더를 부를 때마다 임시 폴더로 바꿨다 — 첫 전체 시험에서 `answer-fixture.test.ts` 1건이 `SyntaxError: Unterminated string in JSON`으로 실패(같은 스트림을 리플레이하는 시험 파일 셋이 `gen/out/views-fca1971cdbce`를 같이 써서 쓰는 중인 파일을 읽음 — 새 시험이 병렬 부하를 늘려 드러남). 고친 뒤 gen 3회 + 전체 2회 통과.

- 재구축은 **로컬 D1 전용**(설계서 v0.1.52 §5.4). PHASES 항목 3의 "D1 비우고 다시 적재"를 원격에서 하면 그동안 화면이 비므로, 원격 재적재는 기존 슬롯 흐름이 맡는다.
- Phase 6 종료 전에 Phase 7 항목 3·4를 선행했다 — 운영자 일임(2026-11-20 "프롬프트 문구나 다른 건 일임"), 승인(2026-12-04).
- §14.1-6 스트림 교체 주기 = **(c)** 플랜은 프롬프트·규칙·강제 케이스가 바뀔 때만 다시 만들고, 주간 체인은 녹화 재생(호출 0) → verify → 평가 60문항 → 배포(DECISIONS 2026-12-04, 감독 세션 권고 · 운영자 일임). 완료 기준 2는 로컬 두 번째 시험용 스트림으로 증명하고 운영 재플랜은 수동 작업으로 남긴다.
- §14.1-10 재적재 쓰기 예산 = 기본안 확정(전환 다음 날 00:00 UTC 이후 `--purge-inactive`) — 실측 적재 24,824 · 다음 날 비우기 7,014(`phase-3.md` 원격 표, DECISIONS 2026-12-04).
- 두 브랜치는 answer=v5가 활성이던 때 만들었다. 새 기준은 answer=v3 — `ask-log.test.ts`의 `promptVersion` 기대값과 설계서 §7 `ask` 표 예시, `rebuild.test.ts`의 운영 기록 시험 행 `prompt_version`을 `answer/v3`로 맞췄다. `llmCalls`는 프롬프트 버전과 무관하게 `answerQuestion`이 세므로 시험 내용은 그대로다.
- 설계서 번호: 운영 로그는 v0.1.50 → **v0.1.51**, 재구축은 v0.1.51 → **v0.1.52**로 다시 매겼다(v0.1.50은 관문 실행 조건). 11-20 로그 파일 안의 옛 번호는 당시 출력이라 고치지 않았다.
- PHASES.md Phase 7 항목 1 cron "매주 월" → "매주 일 03:00 KST"(설계서 §11 `weekly-generate.yml(cron 일 03:00 KST)`이 정본).

## 사람 작업

- [x] 예행(선택) `gh workflow run weekly-generate.yml --ref main -f skip_eval=true -f wai_calls=0` — 운영자 2026-12-05 03:36 UTC(런 47474193942, 아래 "주간 워크플로 예행" — 평가 건너뜀, 완주 아님) — LLM 호출 0 · 예약 쓰기 없음 · 원격 SELECT만(위 "PR #18 머지 · 배포 확인") — 담당: 운영자
- [x] 항목 1 첫 수동 실행(`gh workflow run weekly-generate.yml --ref main`, 기본 입력) — **운영자 2026-12-06 10:19 UTC**(런 47637808864 — 10:46:00 성공, 위 "항목 1 본 실행(2026-12-06) — 완주"). artifact `weekly-summary` 한 표와 실행 로그 사본 `docs/evidence/logs/phase-7-weekly-run-47637808864/` — 완료 기준 1 — 담당: 운영자
- [x] 첫 실행에서 확인(감독 세션): `/api/v1/budget` today.reserved.workers-ai = **60** · Workers AI cap **20** · 질문 cap 45(10:21:58 UTC), `actions/download-artifact@v7` 동작(예행에서 확인 · 본 실행에서도 한 표 생성), 원격 `eval_run` 적재 행 = `20261206T102251-weekly`(total 60 · passed 21 · 케이스 행 64, 10:46 UTC), 원격 `budget_counter` 2026-12-06 = `reserve:provider:workers-ai` 60 한 행 — 담당: 운영자
- [x] 첫 수동 완주 뒤 cron 켜기(`# schedule:` 두 줄 주석 해제 커밋) — **운영자 결정 2026-12-07 "주석유지"**: 켜지 않는다. 워크플로의 schedule은 주석 그대로이고 주간 실행은 수동(`gh workflow run weekly-generate.yml --ref main`)이다 — 담당: 운영자
- [ ] Phase 7 판정(완료 기준 세 줄 충족 — 위 "완료 기준 대조") — **운영자 2026-12-07 "일단 보류"**(Phase 6 · 8 판정과 함께) — 담당: 운영자
- [x] answer=v3의 60문항 런이 관문값 두 축 미달 — 다음 60문항 런에서도 미달일 때의 처리(위 "본 실행에서 드러난 것" 1 — 되돌릴 버전이 없다) — **운영자 결정 2026-12-07**(아래 "PR #21 경과 · 운영자 결정"): 관문값 수치 그대로 · 되돌릴 버전이 없으면 표시 + 원인 조사 · 60문항 판정 규칙은 주간 런 3회가 쌓인 뒤 다시 정한다(설계서 v0.1.60 §13.1, `evals/THRESHOLDS.md` 조정 이력, `docs/DECISIONS.md` 2026-12-07) — 담당: 운영자
- [ ] 운영 재플랜(§14.1-6 (c)의 수동 작업 — 실호출 비용을 적고 실행, 필요할 때만) — 담당: 운영자

## 남은 이슈

- 항목 1 워크플로는 예행 1회(평가 건너뜀)와 본 실행 1회(2026-12-06, 완주)가 돌았다. `phase-8.md` "총 LLM 호출 수" 표의 주간 배치 행과 합계는 본 실행 값으로 갱신했다. 본 실행에서 드러난 다섯 가지(관문값 두 축 미달 · r1 대비 분산 · gate.md 기준 없음 · PR 표본 기준 변화 · 토큰)는 위 "본 실행에서 드러난 것". 스트림 교체 단계(`explain:diff --carry` → 설명 배치 → `load:d1 --no-switch` → `--explain` → 전환)는 주간 체인에 넣지 않고 `docs/RUNBOOK-replan.md`에 적었다.
- 평가 잡이 `eval-live` 줄에서 PR 관문 실런을 기다리면 예약 날(UTC)을 넘길 수 있다 — 사전 점검은 예약 잡 시점만 본다. 그 경우 평가의 Workers AI 호출이 예약 없는 다음 날에 걸린다(그날 런타임 상한 80과 겹침). 첫 실행은 PR 실런이 없는 시간에.
- 같은 UTC 날에 주간 배치를 다시 돌리면 앞선 예약 60이 있어 사전 점검이 평가 Workers AI를 0으로 한다(보수적 — 앞선 평가의 호출이 원격 카운터에 없어서).
- 완료 기준 2는 로컬 통합 시험으로만 확인했다 — 원격 D1 전환·브라우저 화면 캡처는 하지 않았다(운영 재플랜은 수동 작업, DECISIONS 2026-12-04 §14.1-6 (c)). 운영 재플랜 비용: 새 플랜이면 설명 거의 전부(591건 — 강제 주입 계약에서 온 것만 남을 가능성) ÷ 하루 90회 ≈ 7일, 골든 60문항 기대 사실 재도출.
- 운영 재플랜 커밋에서 `data/stream/ACTIVE`를 새 해시로 같은 커밋에 고쳐야 한다 — 고치지 않으면 `--stream` 없는 워크플로(eval-on-prompt-change · daily-explain · capture-local)가 계속 옛 스트림을 쓴다.
- 평가 하네스(`evals/src/run.ts`)가 worker 공급자 코드(`worker/src/llm/*`)를 Node에서 돌리므로, 운영 로그 변경 뒤 평가 실행 로그의 공급자 시도 줄이 `[llm] ok` · `[fallback]` 텍스트에서 JSON `llm` 줄로 바뀐다. 저장소 안에서 그 텍스트 줄을 읽는 코드는 없다(검색 확인) — 다음 평가 런 로그를 읽을 때 모양이 다르다는 점만 유의.
