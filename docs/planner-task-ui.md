# 플래너 준비 항목 UI 개선

2026-12-07, feat/design-polish. 서비스 기능·데이터·저장 모듈은 수정하지 않았다.

## 변경

- 그룹에 파스텔 아이콘, 이름, 공통 카테고리와 실제 공식 마감일, 완료 개수, 진행률 및 관리 메뉴를 모았다.
- 개별 항목은 체크박스·제목·준비일·상세 버튼·삭제 버튼만 먼저 표시한다.
- 펼친 상세는 조건/설명, 라벤더 날짜 설정 영역, 추천 표시/공식 링크로 나눈다. 실제 정보가 없는 영역은 생략한다.
- PreparationDetails를 저장된 항목과 준비 미리보기에서 공유한다.
- 캘린더와 목록의 시작 위치 및 표면 스타일을 맞추고 모바일에서는 1열로 표시한다.

## 변경 파일

- src/components/planner-calendar.tsx
- src/components/preparation-group.tsx
- src/components/preparation-button.tsx
- src/components/preparation-details.tsx (신규)
- src/components/preparation-details.css (신규)

## 실제 브라우저 검증

localhost:3010의 기존 일반휴학 준비 3개는 수정하지 않고 전후 화면을 비교했다. 별도 저장 영역인 planner-test.localhost:3010에서 실제 prep-leave 준비 목록을 등록하여 다음을 확인했다.

- 조건부 항목 기본 미선택 및 선택 후 3개 일괄 등록
- 기본 접힘, 개별 펼침, 날짜 미설정 표시, 조건부 설명, 추천/공식 링크 간격
- 준비 날짜 12월 9일·10일 설정, 완료 1/3 및 진행률, 캘린더 반영
- 새로고침 후 날짜/완료 유지, 상세는 기본 접힘
- 재진입 시 이미 추가된 항목과 일괄 등록 버튼 비활성화
- 그룹 내 직접 할 일 추가 및 개별 삭제, 그룹 삭제
- 데스크톱 1440px 2열 및 모바일 390px 1열 화면 확인

일반휴학 자료에는 공식 마감일이 없으므로 임의 날짜를 추가하지 않았다. 테스트용 항목과 그룹은 별도 주소에서 삭제했다. 사용자 주소의 날짜·완료·경험치는 변경하지 않았다.

스크린샷: docs/design-polish/planner/before.jpg, after.jpg, after-desktop.jpg, after-mobile.jpg. 데스크톱/모바일 상태 예시는 별도 테스트 주소의 사용자 설정 날짜이며 공식 기한이 아니다.

## 검사

- 타입 검사 통과
- test:smart 20/20, test:service 17/17, test:engagement 27/27 통과 (합계 64)
- git diff --check 통과 (Windows 줄바꿈 경고만 존재)
- 이번 UI 작업에서 전체 테스트 및 프로덕션 빌드는 재실행하지 않았다.
- 검색·브라우저 AI·프로필 화면의 전체 수동 회귀는 이번 범위에서 미실행이다. 관련 로직 및 데이터는 변경하지 않았다.

로컬 확인: http://localhost:3010/planner. main 병합 및 배포는 진행하지 않았다.
