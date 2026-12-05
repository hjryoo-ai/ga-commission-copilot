# 운영 재플랜 절차(수동)

설계서 v0.1.54 §4.1 머리 · v0.1.53 §4.1(b) "스트림이 바뀔 때" · §5.4, DECISIONS 2026-12-04 §14.1-6 (c). 주간 배치(`weekly-generate.yml`)는 녹화 재생으로 지금 산출물이 그대로 나오는지만 본다 — 스트림을 바꾸는 일은 이 절차로 사람이 한다.

## 언제 하는가

- 주간 체인이 이렇게 실패했을 때만:
  - **플랜 재생 실패**: "플랜 입력이 바뀌었다(녹화에 없는 요청)" — 플랜 프롬프트(`prompts/plan/*`)·`world/rules/tables.ts`의 상품 표·설계사 제약이 바뀜
  - **해시 대조 실패**: "플랜이 바뀌었다"(강제 케이스 `world/forced.ts`) 또는 "같은 플랜인데 스트림 해시가 달라졌다"(전개기 `world/expand.ts`·규칙 `world/rules/`)
  - **사규집 재생 대조 실패**: 조항 계획·청크 규칙 변경 → `pnpm --dir gen run rulebook -- --record`로 다시 녹화하고 `data/rulebook`을 같은 커밋으로(이 문서의 스트림 절차는 필요 없다)
- 일부러 바꾸는 것이 아니면 재플랜하지 말고 원인 커밋을 되돌린다.

## 비용(실호출 — 미리 적고 시작)

| 항목 | 비용 |
|---|---|
| 플랜 녹화 `world:plan --record` | Groq 30~45호출(설계사 30명 × 1회 + 의미 검사 재질문, 20초 간격 — 약 15분), dev 예산(`budget_counter` scope `dev`) |
| 설명 재생성 | `explain:diff --carry` 뒤 남은 생성 대상 건수 ÷ 하루 약 86건(daily-explain 배치 Workers AI 90회 — 재시도 포함). 새 플랜이면 거의 전부라 591건 ≈ 7일 |
| 골든 60문항 | 기대 사실(`evals/cases.jsonl` · `evals/FACTS.md`)이 활성 스트림 값에 묶여 있다 — 새 스트림에서 다시 도출·검토(사람), 그 뒤 기준선 60문항 런 |
| 같은 날 금지 | 평가 60문항(Workers AI 약 6,600뉴런)과 설명 배치(약 8,820뉴런)는 한날에 못 돈다(합 > 10,000). 설명 배치 기간에는 주간 배치를 `skip_eval=true`로 돌리거나 미룬다 |

## 순서

```bash
# 0) 시작 전: 원격 활성 해시를 적어 둔다(되돌리기용) — <old>
# 1) 플랜 녹화(실호출) → 전개 → 검증. verify가 data/stream/<new>.jsonl + .meta.json을 쓴다
pnpm --dir gen run world:plan -- --record
pnpm --dir gen run world:expand
pnpm --dir gen run verify                       # G1 · G2 · G3 PASS여야 한다
# 2) data/stream/ACTIVE를 <new>로 — 새 스트림 파일 · 플랜 카세트(gen/providers/vcr/plan.json)와 같은 커밋
#    (ACTIVE를 안 고치면 --stream 없는 명령·워크플로가 계속 옛 스트림을 쓴다)
# 3) 바뀐 설명 대상 판정 + 이월(LLM 호출 0 — 그대로인 대상의 PASS 레코드를 새 컨텍스트로 G4~G6 재검증해 data/explain/<new>/로)
pnpm --dir gen run explain:diff -- --from <old> --to <new> --carry
#    data/explain/<new>/ 를 커밋. 여기까지 PR → main(배포는 되지만 원격 활성 스트림은 그대로 <old>)
# 4) 원격 비활성 슬롯에 적재 · 재검사만(전환하지 않음 — rows written 약 2.5만, §14.1-10)
pnpm --dir gen run load:d1 -- --remote --no-switch
# 5) 설명 배치: daily-explain(수동 실행, batch=true)을 날마다 — 생성 대상이 0이 될 때까지(bot/daily-explain → main 머지는 운영자)
# 6) 설명 적재 → 같은 적재 명령으로 재개 = UPDATE 한 문장 전환 → 재검증
pnpm --dir gen run load:d1 -- --remote --explain
pnpm --dir gen run load:d1 -- --remote
pnpm --dir gen run verify:explain -- --remote   # 활성 = <new>, 위반 0
# 7) 다음 날 00:00 UTC 뒤 옛 슬롯 비우기(약 7천 rows written — 전환 날과 나눈다)
pnpm --dir gen run load:d1 -- --remote --purge-inactive
# 8) 골든 기대 사실 재도출(사람) → 기준선 60문항 런(weekly-generate 수동 실행, 설명 배치가 없는 날)
```

## 되돌리기

- 전환 뒤 문제가 보이면(7 전까지 — 옛 슬롯이 남아 있을 때): `pnpm --dir gen run load:d1 -- --remote --rollback <old>`(재적재 없음, `UPDATE` 한 문장). 그다음 `data/stream/ACTIVE`를 `<old>`로 되돌리는 커밋.
- 7(비우기) 뒤에는 `--rollback`이 안 된다 — `<old>` 스트림으로 4~6을 다시 한다.
- 4~5 도중에 그만두면 원격 활성은 `<old>` 그대로다(비활성 슬롯만 찼다). ACTIVE만 되돌리면 된다.

## 사람 작업

- 실호출 비용 확인(위 표)과 날짜 잡기 — 평가 60문항 날과 설명 배치 날을 겹치지 않게
- 2·3의 커밋 · PR 머지, 5의 bot 브랜치 머지
- 4·6·7의 원격 명령(원격 변경은 건별 지시)
- 8 골든 기대 사실 재도출·검토와 기준선 런 승인
