# 공개 URL 화면 캡처 — https://ga-commission-copilot.ga-copilot-demo.workers.dev

- 시각: 2026-12-07T11:54:45.104Z → 2026-12-07T11:56:45.083Z(UTC) · 브라우저: 새 컨텍스트, chromium 156.0.8078.4 · 기기: Pixel 7
- 모드: 기본(LLM 호출 0) · /api/v1/me/ask POST 0건 · /api 요청 51건 · 화면 간 대기 2500ms
- 결과: 통과 18 · 실패 0 · 사람 작업 0

| 화면 | 설계사 | 확인한 것 | 결과 | 파일 |
|---|---|---|---|---|
| 1 설계사 선택 | — | 카드 3장 · 이름 · 계약 수 = /api/v1/demo/agents(1:9건 2:15건 3:19건) | 통과 | phase-8-public-screen1-select.png |
| 2 월별 명세 | 데모 1 | 202806 세전 39,330원 = API · 라인 링크 8개 | 통과 | phase-8-public-demo1-screen2-statement.png |
| 2 라인 상세 | 데모 1 | 라인 상세 금액 표시 · 설명 블록(검증 통과) | 통과 | phase-8-public-demo1-screen2-line.png |
| 3 한도 현황 | 데모 1 | 원장 카드 5장 = /api/v1/me/limits | 통과 | phase-8-public-demo1-screen3-limits.png |
| 3 원장 상세 | 데모 1 | 원장 상세 "한도 1,800,000원" = API | 통과 | phase-8-public-demo1-screen3-limit-detail.png |
| 4 자유 질문(누르지 않음) | 데모 1 | 입력창 · 칩 6개 = web/src/examples.json · 오늘 남은 질문 10회 | 통과 | phase-8-public-demo1-screen4-ask.png |
| 2 월별 명세 | 데모 2 | 202806 세전 56,799원 = API · 라인 링크 11개 | 통과 | phase-8-public-demo2-screen2-statement.png |
| 2 라인 상세 | 데모 2 | 라인 상세 금액 표시 · 설명 블록(검증 통과) | 통과 | phase-8-public-demo2-screen2-line.png |
| 3 한도 현황 | 데모 2 | 원장 카드 8장 = /api/v1/me/limits | 통과 | phase-8-public-demo2-screen3-limits.png |
| 3 원장 상세 | 데모 2 | 원장 상세 "한도 2,160,000원" = API | 통과 | phase-8-public-demo2-screen3-limit-detail.png |
| 4 자유 질문(누르지 않음) | 데모 2 | 입력창 · 칩 6개 = web/src/examples.json · 오늘 남은 질문 10회 | 통과 | phase-8-public-demo2-screen4-ask.png |
| 2 월별 명세 | 데모 3 | 202806 세전 92,349원 = API · 라인 링크 14개 | 통과 | phase-8-public-demo3-screen2-statement.png |
| 2 라인 상세 | 데모 3 | 라인 상세 금액 표시 · 설명 블록(검증 통과) | 통과 | phase-8-public-demo3-screen2-line.png |
| 3 한도 현황 | 데모 3 | 원장 카드 8장 = /api/v1/me/limits | 통과 | phase-8-public-demo3-screen3-limits.png |
| 3 원장 상세 | 데모 3 | 원장 상세 "한도 900,000원" = API | 통과 | phase-8-public-demo3-screen3-limit-detail.png |
| 4 자유 질문(누르지 않음) | 데모 3 | 입력창 · 칩 6개 = web/src/examples.json · 오늘 남은 질문 10회 | 통과 | phase-8-public-demo3-screen4-ask.png |
| 5 평가 리포트 | 공개 | 최근 런 20261206T102251-weekly 21/60 = /api/v1/evals · 런 10개 | 통과 | phase-8-public-screen5-evals.png |
| 6 예산·관측 | 공개 | 오늘 전체 질문 "전체 질문 0/75"(상한 75 = /api/v1/budget) · 날별 표 | 통과 | phase-8-public-screen6-budget.png |
