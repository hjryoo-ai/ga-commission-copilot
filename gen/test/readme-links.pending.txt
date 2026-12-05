# README 링크 중 "통합 뒤 유효해지는" 대상(gen/test/readme-links.test.ts가 읽는다).
# 한 줄에 저장소 기준 경로 하나, '#'부터 줄 끝은 주석.
#
# 아래 셋은 Phase 6 열화 PR #16 증거로, 브랜치 docs/phase-6-close(커밋 7f40389, PR #17)에만 있다.
# 그 브랜치가 main에 들어가면 파일이 생긴다. 그때 이 줄들을 지운다(시험이 "이제 있는 파일"을 경고로 알려 준다).
# docs/evidence/phase-6.md 자체는 이미 있어 여기 없다. 다만 README가 가리키는 "열화 PR #16 4차 관문 실행" 절은 같은 통합 뒤에 생긴다.
docs/evidence/captures/phase-6-degraded-pr16-conversation.png   # PR 화면 캡처(필수 체크 실패, 4축 표 코멘트)
docs/evidence/captures/phase-6-degraded-pr16-run.png            # Actions 실행 화면 캡처(Status Failure)
docs/evidence/logs/phase-6-pr16-eval-4.log                      # 4차 관문 실행 출력과 머지 차단 상태 조회(텍스트 캡처)
