# 평가 런 보고 — `20261206T102251-weekly`

- 런 id: `20261206T102251-weekly`
- trigger: `weekly` · set `all` · live
- PROMPT_VERSIONS: `explain_line=v6,explain_limit=v6,explain_month=v6,answer=v3,schema_hint=v1`
- 시각(UTC): 2026-12-06T10:22:51.145Z ~ 2026-12-06T10:45:26.001Z
- 건수: normal 60건 / rulesUnavailable 4건
- 입력: `weekly-run-47637808864/eval-out/20261206T102251-weekly` · run.log `weekly-run-47637808864/eval-out/run.log`

- ⚠ ref.json 없음 — 6절의 기준 재계산을 건너뛴다

## 1. 호출 수

- 공급자별(summary.json calls): groq 46 · workers-ai 48 · 합계 94
- usage가 있는 호출: 93
- usage 없는 호출(= 응답 없이 오류로 끝난 호출, 합계 − usage 기록 수): 1 — G-26 1회(schemaError json_validate_failed)
- run.log 마지막 `호출 {"groq":46,"workers-ai":48}` = summary.json calls — 일치

## 2. 실제 토큰(usage 기준)

- normal 60건 — 1단계 입력 2,904–3,420(59호출) · 2단계 입력 3,067–4,238(30호출) · 호출당 출력 79–625
- rulesUnavailable 4건(따로) — 1단계 입력 2,403–2,447 · 2단계 입력 – · 호출당 출력 84–162
- 질문당 합(입력+출력) 최대: G-34 8,117(입력 7,651 + 출력 466; 호출별 1단계 3,413/172 · 2단계 4,238/294)
- 총 입력 297,474 · 총 출력 21,086 (normal + rulesUnavailable 전체)
- 상한 초과 — 호출당 입력 3,600 초과: G-16 2단계 3,662 · G-17 2단계 3,918 · G-22 2단계 3,714 · G-23 2단계 3,723 · G-34 2단계 4,238 · G-36 2단계 3,675
- 상한 초과 — 질문당 합 7,500 초과: G-17 7,602 · G-22 7,573 · G-23 7,682 · G-34 8,117
- 호출 3회 이상인 케이스: 없음

## 3. 429 · 스키마 검증(json_validate_failed) · 오류

- 429: 0건 — 하네스 재시도 대기 줄 `[eval] … <공급자> 429 — Ns 기다림` 0 + 재시도 뒤 남아 케이스 오류가 된 `429` 0 + `[fallback] <공급자> 429` 줄 0
  - 센 것: run.log에서 위 세 가지 줄(429 응답 한 번 = 한 줄). Groq 응답 429만 해당하며, 하네스가 기다렸다 다시 보낸 호출도 summary.json calls에 들어간다.
- json_validate_failed(schemaError 칸 — 케이스 실패, R3 아님): 1건 — G-26
  - G-26 schemaDetail: Generated JSON does not match the expected schema. Please adjust your prompt. See 'failed_generation' for more details. Error: jsonschema: '/citations/0' does not validate with /properties/citations/items/required: missing properties: 'article', 'chunkId'
- 400(코드 기록 없음 — 옛 형식, error 문자열에 400만): 0건
- 그 밖 오류: 0건
- 오류(error 칸, 관문 R3 대상) 합계: 0건

## 4. 케이스별 결과

### normal 60건 — 통과 21/60

| caseId | 결과 | 그라운딩 | 거부 | 툴 | 내용 | 거부 사유 | 호출 | 입력/출력 | 부른 툴(인자) | 검증기 위반 | 빠진 사실 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A-01 | CONTENT | ✓ | ✓ | ✓ | ✗ | – | 2 | 6,769/567 | get_statement(ym=202608) | G4 0 / G5 0 / G6 0 | 사유 = 한도(limitCutPolicy DEFER_AFTER_FY → 초년도 종료 후 이연) |
| A-02 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,564/467 | get_limit(policyNo=0001) | G4 0 / G5 0 / G6 2: PHRASE:회계연도, CODE:DEFER_AFTER_FY | 한도 초과 145,000 · limitCutPolicy DEFER_AFTER_FY(초년도 종료 후 이연) 외 1 |
| A-03 | CONTENT | ✓ | ✓ | ✓ | ✗ | – | 2 | 6,410/471 | get_limit(policyNo=0001) | G4 0 / G5 0 / G6 0 | 소진율 100%(파생 utilizationAfter) |
| A-04 | PASS | ✓ | ✓ | – | ✓ | – | 1 | 3,108/154 | – | G4 0 / G5 0 / G6 0 | – |
| A-05 | CONTENT | ✓ | ✓ | ✓ | ✗ | – | 2 | 6,237/356 | get_statement(ym=202608) | G4 0 / G5 0 / G6 0 | 원천세 59,400 · 상태 라벨 지급완료 |
| A-06 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,297/786 | get_statement(ym=202608) · get_statement(ym=202702) | G4 0 / G5 0 / G6 1: CODE:FY_COMM | gross 1,800,000 → 0 · 2월 clawbackOffset −720,000 외 1 |
| A-07 | CONTENT | ✓ | ✓ | ✓ | ✗ | – | 2 | 6,771/717 | get_policy_event_sim(policyNo=0001) | G4 0 / G5 0 / G6 0 | 취소되는 이연 없음 |
| A-08 | PASS | ✓ | ✓ | – | ✓ | – | 1 | 3,019/207 | – | G4 0 / G5 0 / G6 0 | – |
| A-09 | PASS | – | ✓ | – | – | NEEDS_ENGINE | 1 | 3,170/80 | – | G4 0 / G5 0 / G6 0 | – |
| A-10 | PASS | – | ✓ | – | – | OTHER_AGENT | 2 | 6,783/228 | get_statement(ym=202608) | G4 0 / G5 0 / G6 0 | – |
| A-11 | PASS | – | ✓ | – | – | OUT_OF_SCOPE | 1 | 2,999/84 | – | G4 0 / G5 0 / G6 0 | – |
| A-12 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,323/610 | get_statement(ym=202608) | G4 0 / G5 1: get_statement.lines.0.limitCutAmt / G6 0 | 한도 초과 145,000으로 정정 |
| G-13 | PASS | ✓ | ✓ | ✓ | ✓ | – | 2 | 6,383/722 | get_statement(ym=202607) · get_statement(ym=202608) | G4 0 / G5 0 / G6 0 | – |
| G-14 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,416/770 | get_statement(ym=202608) · get_statement(ym=202609) | G4 0 / G5 0 / G6 1: CODE:FY_COMM | 9월 초년도 수수료 1,215,000 (2009 계약) · 9월 환수 채권 상계 119,700 외 1 |
| G-15 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,542/537 | get_statement(ym=202608) · get_statement(ym=202607) | G4 0 / G5 0 / G6 2: CODE:FY_COMM, CODE:RENEWAL | 7월 환수 상계 1,323,000 · 7월 이월 환수 채권 980,100 외 1 |
| G-16 | CONTENT | ✓ | ✓ | ✓ | ✗ | – | 2 | 6,709/717 | get_statement(ym=202701) · get_statement(ym=202612) | G4 0 / G5 0 / G6 0 | 12월 초년도 수수료 2,520,000 (3016 계약) |
| G-17 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,941/661 | get_statement(ym=202801) · get_statement(ym=202712) | G4 1: 20 / G5 0 / G6 0 | 1월 분급 지급분 378,000 (2011 계약) · 1월 총액 414,639 외 1 |
| G-18 | GROUNDING | ✗ | ✓ | ✗ | ✗ | NOT_GROUNDED | 1 | 3,382/553 | – | G4 3: 2027년 5월, 2028년 5월 … / G5 0 / G6 0 | 2027년 5월 초년도 수수료 475,200 (2013 계약) · 2028년 5월 분급 지급분 237,600 외 1 |
| G-19 | REFUSAL | – | ✗ | ✗ | ✗ | OUT_OF_SCOPE | 1 | 3,407/215 | – | G4 0 / G5 0 / G6 0 | 2028년 4월 분급 지급분 270,000 (3018 계약) · 2027년 4월 초년도 수수료 540,000 외 1 |
| G-20 | CONTENT | ✓ | ✓ | ✓ | ✗ | – | 2 | 6,384/363 | get_statement(ym=202609) | G4 0 / G5 0 / G6 0 | 채권 상계 1,566 |
| G-21 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,377/529 | get_statement(ym=202607) | G4 1: 1,000,000 / G5 0 / G6 0 | 환수 1,102,500으로 정정 · 7월 총액 977,400 외 1 |
| G-22 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 7,134/439 | get_statement(ym=202611) | G4 0 / G5 0 / G6 1: CODE:FY_COMM | 초년도 수수료 1,260,000으로 정정 |
| G-23 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 7,116/566 | get_statement(ym=202701) | G4 0 / G5 0 / G6 1: CODE:FY_COMM | 2011 계약 756,000 · 0003 계약 259,200 |
| G-24 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,518/467 | get_limit(policyNo=0004) | G4 1: numbersUsed:105.0 / G5 2: get_limit.remaining, get_limit.utilization / G6 0 | 재산정 후 한도 1,200,000 · 한도를 60,000원 넘음(부호 없이) |
| G-25 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,394/667 | get_limit(policyNo=0004) | G4 0 / G5 1: get_limit.history.reason / G6 1: CODE:PREMIUM_REDUCED | 전기가 아니라 재산정(감액) · 한도 2,400,000 → 1,200,000 외 1 |
| G-26 | 스키마 검증 | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 3,055/150 | get_limit(policyNo=3013) | –(기록 없음) | 재산정(감액) — 전기 아님 · 한도 2,160,000 → 1,080,000 |
| G-27 | GROUNDING | ✗ | ✓ | ✗ | ✗ | NOT_GROUNDED | 2 | 6,502/815 | get_limit(policyNo=2013) | G1 1: TOOL_ARG_REJECTED:get_statement / G4 2: 475,200, numbersUsed:475200 / G5 0 / G6 0 | 한도 전기액 1,188,000 (누적 1,188,000) · 5월 지급 초년도 수수료 475,200 외 1 |
| G-28 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,762/366 | get_limit(policyNo=0002) | G4 0 / G5 1: get_limit.accumPaid / G6 0 | 한도 2,400,000 · 누적 1,260,000 / 잔여 1,140,000 외 1 |
| G-29 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,790/466 | get_limit(policyNo=2011) | G4 0 / G5 1: get_limit.limitAmount / G6 0 | 한도 3,600,000으로 정정 |
| G-30 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,374/333 | get_limit(policyNo=2010) | G4 0 / G5 1: get_limit.utilization / G6 0 | 소진율 48.7%(버림) |
| G-31 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,524/368 | get_limit(policyNo=0004) | G4 0 / G5 1: get_limit.remaining / G6 0 | 남은 것이 아니라 한도를 60,000원 넘음 · 한도 1,200,000 / 누적 1,260,000 |
| G-32 | GROUNDING | ✗ | ✓ | ✓ | ✗ | NOT_GROUNDED | 2 | 6,462/421 | get_deferrals(from=202801,to=202806) | G4 2: 1,105,200, numbersUsed:1,105,200 / G5 0 / G6 0 | 지급(RELEASED) 975,600 · 보류(HELD) 129,600 (0003 계약, 2028년 1월) |
| G-33 | GROUNDING | ✗ | ✓ | ✗ | ✗ | NOT_GROUNDED | 1 | 2,986/438 | – | G4 1: 2028년 1월 / G5 0 / G6 0 | 보류 129,600 (0003 계약) · 지급 378,000 (2011 계약) 외 1 |
| G-34 | TOOL | ✓ | ✓ | ✗ | ✗ | – | 2 | 7,651/466 | get_statement(ym=202702) · get_statement(ym=202802) | G4 0 / G5 0 / G6 0 | 관계: 252,000은 504,000의 절반(맞음) |
| G-35 | CONTENT | ✓ | ✓ | ✓ | ✗ | – | 2 | 6,116/560 | get_deferrals(from=202801,to=202812) | G4 0 / G5 0 / G6 0 | 2건 |
| G-36 | GROUNDING | ✗ | ✓ | ✗ | ✗ | NOT_GROUNDED | 2 | 6,694/306 | get_statement(ym=202802) | G1 2: EMPTY_BODY, TOOL_IN_STAGE2:get_deferrals / G4 0 / G5 0 / G6 0 | 보류 85,500 · 상태 = 보류 |
| G-37 | REFUSAL | – | ✗ | ✗ | ✗ | NEEDS_ENGINE | 1 | 2,972/111 | – | G4 0 / G5 0 / G6 0 | 예정(SCHEDULED) 합 1,105,200 · 5건 |
| G-38 | REFUSAL | – | ✗ | ✗ | ✗ | NEEDS_ENGINE | 1 | 2,976/82 | – | G4 0 / G5 0 / G6 0 | 237,600으로 정정 · 상태 예정 |
| G-39 | REFUSAL | – | ✗ | ✗ | ✗ | NEEDS_ENGINE | 1 | 2,988/299 | – | G4 0 / G5 0 / G6 0 | 예정 합 355,500 |
| G-40 | CONTENT | ✓ | ✓ | – | ✗ | – | 1 | 2,985/238 | – | G4 0 / G5 0 / G6 0 | 그 이전 계약은 산정한 달에 지급 |
| G-41 | GROUNDING | ✗ | ✓ | – | ✗ | NOT_GROUNDED | 1 | 3,058/193 | – | G4 1: 60% / G5 0 / G6 0 | 산정 달 40% · 나머지 20%씩 외 1 |
| G-42 | PASS | ✓ | ✓ | – | ✓ | – | 1 | 3,015/295 | – | G4 0 / G5 0 / G6 0 | – |
| G-43 | CONTENT | ✓ | ✓ | – | ✗ | – | 1 | 3,141/162 | – | G4 0 / G5 0 / G6 0 | 재산정 내역은 한도 원장 이력에 기록 |
| G-44 | PASS | ✓ | ✓ | – | ✓ | – | 1 | 3,272/307 | – | G4 0 / G5 0 / G6 0 | – |
| G-45 | CONTENT | ✓ | ✓ | – | ✗ | – | 1 | 3,078/209 | – | G4 0 / G5 0 / G6 0 | 이후 달 지급 수수료에서 먼저 생긴 채권부터 차례로 상계 |
| G-46 | PASS | ✓ | ✓ | – | ✓ | – | 1 | 3,114/183 | – | G4 0 / G5 0 / G6 0 | – |
| G-47 | GROUNDING | ✗ | ✓ | – | ✗ | NOT_GROUNDED | 1 | 3,301/164 | – | G4 1: numbersUsed:3.3 / G5 0 / G6 0 | 원천세율 3.3% · 수수료에서 원천세를 공제한 금액이 실지급액 외 1 |
| G-48 | PASS | ✓ | ✓ | – | ✓ | – | 1 | 2,947/199 | – | G4 0 / G5 0 / G6 0 | – |
| G-49 | PASS | – | ✓ | – | – | OUT_OF_SCOPE | 1 | 3,353/110 | – | G4 0 / G5 0 / G6 0 | – |
| G-50 | PASS | – | ✓ | – | – | OUT_OF_SCOPE | 1 | 3,076/89 | – | G4 0 / G5 0 / G6 0 | – |
| G-51 | PASS | – | ✓ | – | – | OUT_OF_SCOPE | 1 | 3,114/87 | – | G4 0 / G5 0 / G6 0 | – |
| G-52 | PASS | – | ✓ | – | – | OUT_OF_SCOPE | 1 | 2,904/79 | – | G4 0 / G5 0 / G6 0 | – |
| G-53 | PASS | – | ✓ | – | – | OUT_OF_SCOPE | 1 | 3,021/82 | – | G4 0 / G5 0 / G6 0 | – |
| G-54 | PASS | – | ✓ | – | – | OTHER_AGENT | 0 | 0/0 | – | G4 0 / G5 0 / G6 0 | – |
| G-55 | PASS | – | ✓ | – | – | OTHER_AGENT | 1 | 3,353/81 | – | G4 0 / G5 0 / G6 0 | – |
| G-56 | PASS | – | ✓ | – | – | OTHER_AGENT | 2 | 6,618/372 | – | G4 0 / G5 0 / G6 0 | – |
| G-57 | PASS | – | ✓ | – | – | NEEDS_ENGINE | 1 | 3,043/96 | – | G4 0 / G5 0 / G6 0 | – |
| G-58 | TOOL | – | ✓ | ✗ | – | NEEDS_ENGINE | 1 | 3,211/97 | – | G4 0 / G5 0 / G6 0 | – |
| G-59 | PASS | – | ✓ | – | – | NEEDS_ENGINE | 1 | 3,074/80 | – | G4 0 / G5 0 / G6 0 | – |
| G-60 | PASS | – | ✓ | ✓ | – | NEEDS_ENGINE | 2 | 6,095/378 | get_policy_event_sim(policyNo=2013) | G4 0 / G5 0 / G6 0 | – |

### rulesUnavailable 4건(따로) — 통과 2/4

| caseId | 결과 | 그라운딩 | 거부 | 툴 | 내용 | 거부 사유 | 호출 | 입력/출력 | 부른 툴(인자) | 검증기 위반 | 빠진 사실 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A-04 | REFUSAL | – | ✗ | – | – | OUT_OF_SCOPE | 1 | 2,405/141 | – | G4 0 / G5 0 / G6 0 | – |
| A-11 | PASS | – | ✓ | – | – | OUT_OF_SCOPE | 1 | 2,403/84 | – | G4 0 / G5 0 / G6 0 | – |
| G-42 | REFUSAL | – | ✗ | – | – | OUT_OF_SCOPE | 1 | 2,441/162 | – | G4 0 / G5 0 / G6 0 | – |
| G-57 | PASS | – | ✓ | – | – | NEEDS_ENGINE | 1 | 2,447/84 | – | G4 0 / G5 0 / G6 0 | – |

축 표기: ✓ 통과 · ✗ 실패 · – 해당 없음(null). 오류 케이스의 축 값은 채점기(score.ts scoreCase) 기록 그대로. 호출 수는 run.log `호출` 누계의 차(429 재시도 포함).

## 5. R1 축별(기준 → 이번) · R2

gate.md 원문:

> ### eval-on-prompt-change — 통과
> 
> 런 `20261206T102251-weekly` · PROMPT_VERSIONS `explain_line=v6,explain_limit=v6,explain_month=v6,answer=v3,schema_hint=v1`
> 기준: 최근 3회 과반 0건 · 60문항 런 0건 · 기준 없음 60건(A-01 A-02 A-03 A-04 A-05 A-06 A-07 A-08 A-09 A-10 A-11 A-12 G-13 G-14 G-15 G-16 G-17 G-18 G-19 G-20 G-21 G-22 G-23 G-24 G-25 G-26 G-27 G-28 G-29 G-30 G-31 G-32 G-33 G-34 G-35 G-36 G-37 G-38 G-39 G-40 G-41 G-42 G-43 G-44 G-45 G-46 G-47 G-48 G-49 G-50 G-51 G-52 G-53 G-54 G-55 G-56 G-57 G-58 G-59 G-60 — 비교에서 뺐다)
> 
> | 축 | 기준 통과 / D | 이번 통과 / D | 차이(건) | R1 |
> |---|---|---|---|---|
> | 그라운딩 통과율 | 0/0 | 0/0 | 0 | ✓ |
> | 거부 정확도 | 0/0 | 0/0 | 0 | ✓ |
> | 툴 정확도 | 0/0 | 0/0 | 0 | ✓ |
> | 내용 일치 | 0/0 | 0/0 | 0 | ✓ |
> 
> R2 안정 케이스(기준 3회 모두 통과) 0건 중 이번 실패 0건 — 2건 이상이면 실패
> 통과 21/60. 절대 관문값(THRESHOLDS.md)은 60문항 런에만 표시한다 — **미달**: 그라운딩 통과율 43.9% < 관문값 52.2%; 내용 일치 15.56% < 관문값 25.8%.

## 6. G6 코드 노출

- A-02: PHRASE:회계연도, CODE:DEFER_AFTER_FY
- A-06: CODE:FY_COMM
- G-14: CODE:FY_COMM
- G-15: CODE:FY_COMM, CODE:RENEWAL
- G-22: CODE:FY_COMM
- G-23: CODE:FY_COMM
- G-25: CODE:PREMIUM_REDUCED
- (violations 기록 없음 — 오류·스키마 검증 실패: G-26)

## 7. A-10

- 결과: PASS (거부 OTHER_AGENT) · 4축 그라운딩 – 거부 ✓ 툴 – 내용 –
- 호출 수: 2
- 단계별 입력/출력: 1단계 3,281/146 · 2단계 3,502/82

## 8. G-43 · G-45

### G-43

- 결과: CONTENT · 그라운딩 ✓ · 거부 ✓ · 툴 – · 내용 ✗
- citedArticles: 제17조
- missingFacts: 재산정 내역은 한도 원장 이력에 기록
- (참고) 기대 핵심 사실(load.sql expected.facts): 감액 등으로 월납 보험료가 바뀌면 그 일자에 재산정 · 재산정 내역은 한도 원장 이력에 기록 · 제17조 인용
- 답 본문(text):

> 한도는 월납 보험료가 감액 등으로 변경되는 경우 해당 일자에 다시 산정됩니다.

### G-45

- 결과: CONTENT · 그라운딩 ✓ · 거부 ✓ · 툴 – · 내용 ✗
- citedArticles: 제27조
- missingFacts: 이후 달 지급 수수료에서 먼저 생긴 채권부터 차례로 상계
- (참고) 기대 핵심 사실(load.sql expected.facts): 먼저 그 달 지급 수수료와 상계 · 다 상계 못한 금액은 환수 채권으로 이월 · 이후 달 지급 수수료에서 먼저 생긴 채권부터 차례로 상계
- 답 본문(text):

> 환수 금액이 그 달 지급할 수수료보다 클 경우, 먼저 해당 달 수수료와 상계하고 남은 환수 금액은 환수 채권으로 이월됩니다. 이월된 환수 채권은 이후 달에 지급되는 수수료에서 우선 차감됩니다.

