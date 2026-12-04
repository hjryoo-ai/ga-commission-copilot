# Phase 7 — 주간 배치·재구축·관측 증거(진행 중)

- 수행일: 2026-11-20(항목 3·4 선행분, 로컬 브랜치 `phase-7/rebuild` · `phase-7/observability`) · 2026-12-04(새 기준 `b02a539` 위로 올려 `phase-7/integration`으로 합침)
- 기준 문서: 설계서 v0.1.52 §5.4(재구축) · §7("운영 로그") · §11(관측 · CI/CD) · §14.1-6 · §14.1-10, PHASES.md Phase 7, DECISIONS 2026-12-04(§14.1-6 · §14.1-10)
- 도구 버전: node v25.5.0, pnpm 10.28.2, wrangler 4.153.0, openjdk 25.0.5
- 상태: 항목 3(재구축) · 항목 4(운영 로그) 로컬 완료. 항목 1(weekly-generate.yml) · 항목 2(변경 subject만 재생성 · 구 해시 설명 제외) 미착수. Phase 6 종료 전 선행(운영자 일임 2026-11-20, 승인 2026-12-04).

## 완료 기준 대조

| # | 완료 기준(PHASES.md 원문) | 결과 | 증거 |
|---|---|---|---|
| 1 | 배치 1회 완주 로그(각 단계 소요·LLM 호출 수) | 미착수 | 항목 1(weekly-generate.yml) 미착수 |
| 2 | 새 해시 전환 후 화면 정상·구 설명 미노출 | 미착수 | 항목 2 미착수. 방법은 DECISIONS 2026-12-04 §14.1-6 (c) — 로컬 두 번째 시험용 스트림으로 통합 시험 |
| 3 | rebuild 결정론 테스트 통과 | 통과(로컬) | 아래 "항목 3" — `gen/test/rebuild.test.ts` 9건, 로컬 D1 재구축 6회(11-20 5회 + 12-04 통합 1회) 전체 체크섬 모두 `a3399ed9…` |

## 실행 명령과 출력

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

## 산출물

- `gen/load/rebuild.ts`, `gen/load/d1.ts`(설명 레코드 읽기·사규집·스텁 적재를 함수로 분리), `gen/test/rebuild.test.ts`, 루트·gen `package.json`의 `rebuild` 스크립트
- `worker/src/obs/log.ts`, `worker/src/api/ask.ts`(askLogging), `worker/src/llm/providers.ts` · `answer.ts` · `api/http.ts` · `me.ts` · `turnstile.ts` · `index.ts`(텍스트 로그 → `logEvent`), `worker/test/log.test.ts` · `ask-log.test.ts` · `console.ts`
- 설계서 v0.1.51(운영 로그) · v0.1.52(재구축 · §14.1-6 결정), `docs/DECISIONS.md` 2026-12-04 두 행, `docs/PHASES.md` Phase 7 cron 요일

## 결정·편차

- 재구축은 **로컬 D1 전용**(설계서 v0.1.52 §5.4). PHASES 항목 3의 "D1 비우고 다시 적재"를 원격에서 하면 그동안 화면이 비므로, 원격 재적재는 기존 슬롯 흐름이 맡는다.
- Phase 6 종료 전에 Phase 7 항목 3·4를 선행했다 — 운영자 일임(2026-11-20 "프롬프트 문구나 다른 건 일임"), 승인(2026-12-04).
- §14.1-6 스트림 교체 주기 = **(c)** 플랜은 프롬프트·규칙·강제 케이스가 바뀔 때만 다시 만들고, 주간 체인은 녹화 재생(호출 0) → verify → 평가 60문항 → 배포(DECISIONS 2026-12-04, 감독 세션 권고 · 운영자 일임). 완료 기준 2는 로컬 두 번째 시험용 스트림으로 증명하고 운영 재플랜은 수동 작업으로 남긴다.
- §14.1-10 재적재 쓰기 예산 = 기본안 확정(전환 다음 날 00:00 UTC 이후 `--purge-inactive`) — 실측 적재 24,824 · 다음 날 비우기 7,014(`phase-3.md` 원격 표, DECISIONS 2026-12-04).
- 두 브랜치는 answer=v5가 활성이던 때 만들었다. 새 기준은 answer=v3 — `ask-log.test.ts`의 `promptVersion` 기대값과 설계서 §7 `ask` 표 예시, `rebuild.test.ts`의 운영 기록 시험 행 `prompt_version`을 `answer/v3`로 맞췄다. `llmCalls`는 프롬프트 버전과 무관하게 `answerQuestion`이 세므로 시험 내용은 그대로다.
- 설계서 번호: 운영 로그는 v0.1.50 → **v0.1.51**, 재구축은 v0.1.51 → **v0.1.52**로 다시 매겼다(v0.1.50은 관문 실행 조건). 11-20 로그 파일 안의 옛 번호는 당시 출력이라 고치지 않았다.
- PHASES.md Phase 7 항목 1 cron "매주 월" → "매주 일 03:00 KST"(설계서 §11 `weekly-generate.yml(cron 일 03:00 KST)`이 정본).

## 사람 작업

- [ ] 운영 재플랜(§14.1-6 (c)의 수동 작업 — 실호출 비용을 적고 실행, 필요할 때만) — 담당: 운영자

## 남은 이슈

- 항목 1(weekly-generate.yml) · 항목 2(변경 subject만 재생성 · 구 해시 설명 API 제외 · 다중 스트림) 미착수 — 완료 기준 1 · 2 미충족.
- 평가 하네스(`evals/src/run.ts`)가 worker 공급자 코드(`worker/src/llm/*`)를 Node에서 돌리므로, 운영 로그 변경 뒤 평가 실행 로그의 공급자 시도 줄이 `[llm] ok` · `[fallback]` 텍스트에서 JSON `llm` 줄로 바뀐다. 저장소 안에서 그 텍스트 줄을 읽는 코드는 없다(검색 확인) — 다음 평가 런 로그를 읽을 때 모양이 다르다는 점만 유의.
