# STEP 21-C 공식 신청 조건·학사 일정 구조화

## 1. 작업 브랜치와 기존 자료 보존

- 브랜치: **feat/official-data-expansion**. 기존 main의 b6b309c와 STEP21-B a5d956b 포함 상태를 확인하고 fast-forward하여 같은 파일 상태로 맞춘 뒤 원격 작업 브랜치에 푸시했다. STEP21-B는 이미 커밋·원격 저장되어 있어 중복 커밋을 만들지 않았다.
- 이번 STEP21-C 변경은 아직 커밋하지 않았으며 main에는 병합하지 않았다.
- 기존 official-documents.json의 **27개 문서 / 67개 문단 / 첨부 메타데이터47개**와 기존 수집·검증 문서·서비스·회귀 테스트는 변경하지 않았다. 새 구조화/추출 결과는 별도 파일이다.
- 소스 스냅샷 정규 JSON SHA-256: `b920428ae2debac199c3edf880cf9197de5a2117be99b395a8006be4d2653f2c`. JSON.stringify로 정규화한 해시이며 Git의 LF/Windows CRLF 차이와 무관하다. 현재 원본 파일 바이트 SHA-256은 `c7ca9f58389dbd2ba40270b73ce941d01855181bda7d090130193abbd8ad9443`다. 앞선 보고서의 LF 바이트 해시와 다르지만 Git diff 및 정규 데이터는 변경되지 않았다.
- 공식 페이지 대조 17건 모두 제목·문단 일치. 개별 대조 시각과 해시는 official-structure-source-checks.json에 있다. 마지막 수집 시각: 2026-12-05T16:32:42.752Z (UTC), 시간대 해석은 Asia/Seoul.
- 이 단계의 대상은 데이터·스키마·검사·타입이며 **프로필 UI·실제 자격 엔진·구조화 데이터의 자동 플래너 추가는 만들지 않았다.**

## 2. 실제 생성 파일과 역할

| 파일 | 실제 내용 |
| --- | --- |
| src/data/scholarships.json | 장학 관련10개 구조화 레코드, 조건 논리·기간·제출서류·원문 근거·검토/완전성 상태 |
| src/data/academic-events.json | 일정67개, 별도 미확정 이슈3개 |
| src/data/official-attachment-extracts.json | 기존47개 참조, 선택9개 다운로드/형식/해시/추출 결과, 나머지38개 not_selected |
| src/data/official-structure-source-checks.json | 실제 공개 공식 페이지17건 대조 기록과 입력 스냅샷 해시 |
| src/data/profile-field-requirements.json | 실제 조건에서 도출한 프로필18필드의 형식·이용 공고·민감도·누락 처리; 사용자 값 없음 |
| schemas/administrative-data.schema.json | Draft07 JSON Schema, 조건 트리·날짜·원문 근거·장학/일정 데이터셋 |
| src/lib/administrative-data.ts | 대응 TypeScript 타입·데이터 로더·기간 상태 함수. 자격 판단 엔진 아님 |
| scripts/collect-structure-evidence.mjs | 공개 원문 대조와 선정 첨부 다운로드. 기존 원본 JSON을 덮어쓰지 않음 |
| scripts/extract-official-attachments.py | PDF/DOCX/HWPX/HWP5 추출. 암호/배포용 보호 해제·OCR 없음 |
| scripts/requirements-official-extraction.txt | pdfplumber0.11.9, olefile0.47 |
| scripts/structure-official-data.mjs | 인용문을 고른 명시적 큐레이션 및 달력 후보 생성. 범용 자격 자동 추출기가 아님 |
| scripts/validate-structured-data.mjs | Ajv 스키마 검사 + 인용문/URL/수치·평점 단위·달력 문맥 등 의미 관련 보조 검사 |
| tests/structured-data.test.mjs | 신규13개 검사 |
| package.json / package-lock.json | docs:structure, test:structured 명령 및 기존 설치 버전 Ajv6.15.0의 명시적 개발 의존성 |

임시 바이너리·원문 HTML·렌더링 이미지는 gitignore 대상 .test-browser/structure에만 보관한다. 바이너리 자체를 저장 데이터로 재배포하지 않고 원본 URL과 해시, 추출 텍스트만 보관했다. 유료 API·외부 LLM을 사용하지 않았다.

## 3. 장학금 문서10개 실제 분석 및 구조화 현황

**‘장학금10개’는 모집 공고10개를 뜻하지 않는다.** 모집6개 + 멘토 모집1개 + 제도 안내1개 + 정책 변경1개 + 기존 수혜자의 지급요청1개로 구분했다. 일반 안내에서는 연세장학금 항목 하나만 구조화했으며, 안내 표의 모든 장학제도를 각각 확보했다고 주장하지 않는다.

| 원문 ID / 장학명 | 유형 | 본문의 비교 조건 | 신청 기간 | 학기 | 원문 대조 | 완전성 |
| --- | --- | --- | --- | --- | --- | --- |
| scholarship-guide / 연세장학금 (소득분위별 장학금) | general_guidance | 일부 있음 | 시작일 미확인 ~ 마감일 미확인 | null | partially_reviewed | partial |
| notice-944800 / 연세장학금 2027-1 지원구간 변경 | policy_update | 상세 신청 자격 없음/해당 없음 | 시작일 미확인 ~ 마감일 미확인 | 2027-1 | needs_review | partial |
| notice-944731 / 2027년도 제35기 세아해암장학생 | recruitment | 일부 있음 | 시작일 미확인 ~ 2026-12-06 | 2027-1 | partially_reviewed | partial |
| notice-944799 / 바로바로론 사랑나눔 장학금 (2026 하반기) | recruitment | 일부 있음 | 2026-12-09 ~ 2026-12-12 | null | partially_reviewed | partial |
| notice-944798 / IDH 제4차 북한배경대학생 어학교육지원 | recruitment | 일부 있음 | 2026-12-01 ~ 2026-12-15 | null | partially_reviewed | partial |
| notice-944780 / 2026-2 주거안정장학금 지급요청 | payment_request | 상세 신청 자격 없음/해당 없음 | 시작일 미확인 ~ 마감일 미확인 | 2026-2 | needs_review | partial |
| notice-944779 / 2027 삼성드림클래스 대학생 멘토 | mentorship_recruitment | 일부 있음 | 2026-12-01 ~ 2026-12-21 | null | partially_reviewed | partial |
| notice-944772 / 2027-1 1차 국가근로장학금 신청 | recruitment | 상세 신청 자격 없음/해당 없음 | 2026-11-24 ~ 2027-01-07 | 2027-1 | partially_reviewed | partial |
| notice-944768 / 2026 겨울 국가근로 희망근로지 1차 신청 | recruitment | 일부 있음 | 2026-12-02 ~ 2026-12-03 | 2026-겨울 | partially_reviewed | partial |
| notice-944761 / 2027년도 제14기 운해장학생 | recruitment | 일부 있음 | 2026-11-30 ~ 2026-12-28 | null | partially_reviewed | partial |

- 레코드 전체 검토 완료(reviewed_against_source): **0개**. 일부 대조(partially_reviewed): **8개**. 추가 검토 필요(needs_review): **2개**.
- 자료 완전성 complete: **0개**, partial: **10개**. 원문 문장을 일부 대조했어도 서식/이미지/예외/외부 사업 기준이 남으면 전체 자격을 확정하지 않는다.
- 비교 조건 노드 **32개** 중 원문 대조29개, HWP 표 추가 검토3개. 이 수는 정량 기준만이 아니라 캠퍼스·학적·초대 수신 등 비교 필드를 포함한다. 수동 검토 노드24개, AND/OR 그룹13개, 예외 노드3개를 별도로 저장했다. 기계비교형 표시 21개는 향후 표현 형식이며, 현재 판정 엔진이나 합격 가능 판정은 없다.
- 모든 레코드의 decisionPolicy.allowPositiveDecision=false, missingFieldResult=unknown, requiresAllMandatoryConditions=true, requiresConfirmedWindow=true, selectionNotGuaranteed=true다. 필수 조건이 누락된 상태를 충족으로 간주하지 않는다.

### 실제 조건의 주요 구분

- 세아해암: 2027-1 재학생/3학년/지정4개 단과대학, **2026-1까지 누적 3.5/4.5**, **2026-2 소득구간8 이하**, **2027-1 예정 수강12학점 이상**을 분리했다. 직전 학기3.5/4.5는 계속 지원 단계에 따로 보관했다. 타 재단 미수혜자 ‘우선’은 필수 자격으로 바꾸지 않았다. 과학자 비전·프로그램 참석·졸업학기 예외 등은 수동이다.
- 사랑나눔: 2026-1 평점 **3.8/4.5 또는3.6/4.3**이며 두 조건을 동시에 요구하지 않는다. 복학생은 마지막 재학 학기 성적을 확인해야 하고, 건축학과 등 예외도 있으므로 예외 트리는 자동 비교하지 않는다. 기초생활/차상위는 선택적 민감 범주로만 설계했다.
- 운해: HWP에서 **4.5만점→4.0 이상 / 4.3만점→3.82 이상 / 4.0만점→3.56 이상**을 확보했다. 2026-1 성적이다. 본문 추출은 성공했지만 표 배치의 시각 대조는 못 해 **extracted_unreviewed·machineComparable=false**로 유지한다. 4년제의1~3학년과5/6년제4학년 예외는 별도다. 이공계 우수/경제적 곤란 추천은 OR이고 두 유형을 AND로 강제하지 않는다.
- 겨울 국가근로: 직전 학기 **70점은 백분위**이며 GPA70이 아니다. 2026-2 국가근로 신청 여부·소득0~9·근로 가능 캠퍼스·휴학/수료 제외·학생지원팀 안내 수신을 구분했다. 학생 소속 캠퍼스와 근로 가능 장소도 다르다.
- 학과/전공·누적 이수 학점은 스키마가 표현할 수 있지만 이번에 확정한 정량 값이 없다. 임의 기준을 만들지 않았고 현재 프로필 필수 항목으로 요구하지 않는다.
- 연세장학금 정책의 ‘가 구간 전액’은 지급액 정책이며 모든 신청 자격으로 바꾸지 않았다. 대학배정 자유장학금의 예정 기간을 연세장학금 마감으로 복사하지 않았다.
- 주거안정 지급요청은 신규 선발 공고가 아니다. 복수 제출기한과 요일 불일치 때문에 확정 신청 기간을 넣지 않았다.

### 실제 JSON 예시: 누적 평점 조건

```json
{
  "id": "condition-11",
  "kind": "condition",
  "profileField": "cumulativeGpa",
  "operator": "gte",
  "value": 3.5,
  "unit": "평점",
  "period": {
    "kind": "cumulative_through",
    "semester": "2026-1",
    "asOf": null
  },
  "gpaScale": 4.5,
  "scheme": null,
  "required": true,
  "phase": "application",
  "machineComparable": true,
  "sourceEvidence": [
    {
      "documentId": "notice-944731",
      "sourceUrl": "https://www.yonsei.ac.kr/bbs/sc/58/944731/artclView.do",
      "sourceType": "document",
      "sectionIndex": 0,
      "partId": null,
      "pageNumber": null,
      "quote": "나. 2026-1학기까지 전체 성적이 3.5/4.5 이상인 학생",
      "quoteSha256": "3b933530a57b9135657a1db721dd6fb9deaf84fa7fafc8bb62d203729e812ac4",
      "verificationStatus": "reviewed_against_source"
    }
  ],
  "verificationStatus": "reviewed_against_source",
  "notes": []
}
```

### 실제 JSON 예시: 만점별 대안

```json
{
  "id": "group-27",
  "kind": "group",
  "operator": "OR",
  "children": [
    {
      "id": "condition-25",
      "kind": "condition",
      "profileField": "semesterGpa",
      "operator": "gte",
      "value": 3.8,
      "unit": "평점",
      "period": {
        "kind": "semester",
        "semester": "2026-1",
        "asOf": null
      },
      "gpaScale": 4.5,
      "scheme": null,
      "required": true,
      "phase": "application",
      "machineComparable": true,
      "sourceEvidence": [
        {
          "documentId": "notice-944799",
          "sourceUrl": "https://www.yonsei.ac.kr/bbs/sc/58/944799/artclView.do",
          "sourceType": "document",
          "sectionIndex": 0,
          "partId": null,
          "pageNumber": null,
          "quote": "- 국내 4년제 대학교 재학생으로서, 26-1학기 성적의 평균이 3.8/4.5점 이상",
          "quoteSha256": "e95a920bdda0af1bb4821e0767777bd3c42e517e6cf860c5f851e6cd5fce3270",
          "verificationStatus": "reviewed_against_source"
        }
      ],
      "verificationStatus": "reviewed_against_source",
      "notes": []
    },
    {
      "id": "condition-26",
      "kind": "condition",
      "profileField": "semesterGpa",
      "operator": "gte",
      "value": 3.6,
      "unit": "평점",
      "period": {
        "kind": "semester",
        "semester": "2026-1",
        "asOf": null
      },
      "gpaScale": 4.3,
      "scheme": null,
      "required": true,
      "phase": "application",
      "machineComparable": true,
      "sourceEvidence": [
        {
          "documentId": "notice-944799",
          "sourceUrl": "https://www.yonsei.ac.kr/bbs/sc/58/944799/artclView.do",
          "sourceType": "document",
          "sectionIndex": 0,
          "partId": null,
          "pageNumber": null,
          "quote": "- 만점이 4.3점인 경우, 3.6/4.3점 이상",
          "quoteSha256": "396e6e2c631c3a96c35c0504ccfabad4c19c5de47ca2d8337f0d091a001a32a7",
          "verificationStatus": "reviewed_against_source"
        }
      ],
      "verificationStatus": "reviewed_against_source",
      "notes": []
    }
  ],
  "sourceEvidence": [
    {
      "documentId": "notice-944799",
      "sourceUrl": "https://www.yonsei.ac.kr/bbs/sc/58/944799/artclView.do",
      "sourceType": "document",
      "sectionIndex": 0,
      "partId": null,
      "pageNumber": null,
      "quote": "- 국내 4년제 대학교 재학생으로서, 26-1학기 성적의 평균이 3.8/4.5점 이상",
      "quoteSha256": "e95a920bdda0af1bb4821e0767777bd3c42e517e6cf860c5f851e6cd5fce3270",
      "verificationStatus": "reviewed_against_source"
    },
    {
      "documentId": "notice-944799",
      "sourceUrl": "https://www.yonsei.ac.kr/bbs/sc/58/944799/artclView.do",
      "sourceType": "document",
      "sectionIndex": 0,
      "partId": null,
      "pageNumber": null,
      "quote": "- 만점이 4.3점인 경우, 3.6/4.3점 이상",
      "quoteSha256": "396e6e2c631c3a96c35c0504ccfabad4c19c5de47ca2d8337f0d091a001a32a7",
      "verificationStatus": "reviewed_against_source"
    }
  ],
  "verificationStatus": "reviewed_against_source"
}
```

## 4. 첨부파일 실제 다운로드·형식·추출 결과

17개 본문과 선택한9개 첨부에 공개 요청을 보냈다. robots.txt를 먼저 확인했고 최소1.6초 간격/실행당40요청 제한/외부 호스트·로그인 리다이렉트 금지를 적용했다. 모든9개 공개 다운로드 성공. 파일 확장자/Content-Type만 믿지 않고 PDF, ZIP, OLE 시그니처와 ZIP/문서 내부 구조를 확인했다. HWP의 MIME이 application/x-msdownload여도 실행하지 않고 HWP5 헤더/텍스트 스트림만 읽었다.

| 첨부 ID / 원문 파일명 | 실제 형식 | 텍스트 추출 | 문자 수 | 공식 URL |
| --- | --- | --- | ---: | --- |
| attachment-1013718 / 1. 2026학년도 2학기 복학 안내문.pdf | pdf | extracted | 2846 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1013718/download.do) |
| attachment-1013719 / 2. 2026학년도 2학기 일반휴학 안내문.pdf | pdf | extracted | 5285 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1013719/download.do) |
| attachment-1015830 / 한국장학재단 학자금 지원구간 개편 홍보.pdf | pdf | no_readable_text | 0 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1015830/download.do) |
| attachment-1015737 / (서식) 공식 프로그램 참석 확약서.pdf | pdf | extracted | 617 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1015737/download.do) |
| attachment-1015826 / 2. 2026년 하반기 바로바로론 사랑나눔 장학생 모집 공고.docx | docx | extracted | 1682 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1015826/download.do) |
| attachment-1015829 / 1. 2026년 하반기 바로바로론 사랑나눔 장학생 모집 포스터_최종.pdf | pdf | no_readable_text | 0 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1015829/download.do) |
| attachment-1015785 / 붙임 2. 2027년 1학기 1차 국가근로장학금 학생신청 방법 (홈페이지).pdf | pdf | no_readable_text | 0 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1015785/download.do) |
| attachment-1015776 / 운해장학금 신청지원서 (수정).hwp | hwp5 | extracted | 1306 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1015776/download.do) |
| attachment-1015777 / 2027년도 제14기 운해장학생 선발요강 및 신청안내문 (1).hwp | hwp5 | extracted | 2006 | [공식 첨부](https://www.yonsei.ac.kr/bbs/sc/58/1015777/download.do) |

- **추출 성공6개**: PDF3, DOCX1, HWP5 2. **미추출3개**: 이미지형 PDF3(no_readable_text). 다운로드 실패0. 선정하지 않은38개는 실패가 아닌 not_selected다.
- HWPX는 지원 코드는 있으나 실제 선정 샘플0개이므로 실자료 추출은 **미검증**이다. 이미지 OCR은 하지 않았다. 표 기반 HWP 기준은 텍스트가 있어도 자동으로 검토 완료가 되지 않는다.
- PDF 시각 대조: 일반휴학1쪽의 기간 표, 복학1쪽의 등록 표·초과학기 각주, 세아해암 확약서1쪽을 렌더링해 읽었다. 지원구간 개편 홍보 및 사랑나눔 포스터1쪽도 이미지로 확인했지만 OCR 텍스트와 인용 근거로 승격하지 않았다. 이미지/다른 페이지의 모든 조건을 확보한 것으로 세지 않는다.
- 공식 문서의 원래 attachments47개는 그대로 not_extracted 스냅샷이다. 추출 여부는 새 sidecar 파일에 기록했다. 아직 검색 UI/RAG에 추출 본문을 자동으로 합치지 않았으므로 기존 첨부 안내 표시는 원래 스냅샷 기준이다.
- sourceEvidence는 첨부 URL·문서 ID·partId·PDF 쪽 번호·직접 인용문·인용 해시를 연결한다. DOCX/HWP는 실제 페이지 경계를 보장할 수 없어 pageNumber=null이다.
- 성공한 추출 파일도 전체 검토 상태는 unreviewed로 두고, 실제 대조한 개별 인용 부분만 조건에서 reviewed_against_source로 표시했다. 양식에 있는 이름/학번/전화번호 빈 칸을 사용자 프로필 필수 항목으로 복제하지 않았다.

## 5. 구조화한 학사 일정

- **67개 일정** 중 개별 대조22개, 자동 추출 후 미검토45개다. 원본 문단67개와 같은 숫자이지만 서로 다른 집계다. 이 중 공식 학사일정 화면에서 얻은 일정은 55개이고 나머지는 개별 공지·검토한 PDF에서 얻었다.
- 대상: 학사일정2개 화면, 명시된 모집/신청 기간, 학부 졸업 공지, 복수전공 공지, 일반휴학 PDF의 특정 대상 기간.
- 학기별: 2026-2 18개, unknown 11개, 2027-1 27개, 2027-2 10개, 2026-겨울 1개. 2027-2 일정은 2027-1 공식 화면에 미리 실린 것이며 별도2027-2 달력을 수집했다고 주장하지 않는다. 연간 사업/졸업일 등 명시 학기를 확정하지 못하면 null이다.
- 모든 시간대는 Asia/Seoul. 날짜만 있으면 startTime/endTime=null이며00:00·23:59를 만들지 않는다. 게시일·수집일을 기간으로 쓰지 않는다.
- 2학기 화면의1~2월은 실제 다음 연도 문맥으로 정규화한다. 월 경계 기간은 동일 일정이 두 인접 월 제목에 함께 있을 때만 이어 붙이고 원문 근거 두 개를 보관했다. 날짜/요일 검사를 통과하지 않으면 확정 일정으로 등록하지 않는다.
- 같은 두 학기 화면에 겹쳐 실린 동일 일정은 중복을 합치고 근거를 여러 개 보존했다. 졸업예배/학위수여처럼 달력 연도만 명확한 행사는 모집 학기를 추정하지 않는다.
- scheduled/amended/cancelled/needs_confirmation 및 supersedes 필드를 지원한다. 현재 수정·취소가 공식 근거로 확인되어 등록된 일정은0개다. 일정 변경 자동 탐지 기능은 구현하지 않았다.
- readyForPlanner=true22개는 **날짜 근거 확인된 수동 선택 후보**이며 해당 학생의 자격 확인이나 자동 일정 등록을 뜻하지 않는다. 나머지45개는 false다. 기존 PlannerCalendar의 startDate/endDate 형식과 호환되며 실제 연결 UI는 이번 범위가 아니다.

### 실제 일정 JSON 예시

```json
{
  "id": "event-b71592c5cf520d06",
  "documentId": "calendar-2026-2",
  "title": "2027-1학기 수강신청",
  "category": "수강신청",
  "campus": "신촌·국제",
  "degreeLevel": "학부",
  "applicableSemester": "2027-1",
  "startDate": "2027-02-15",
  "endDate": "2027-02-19",
  "startTime": null,
  "endTime": null,
  "timeZone": "Asia/Seoul",
  "targetStudents": "신촌·국제캠퍼스 학부: 개인별 적용 대상 추가 확인",
  "sourceEvidence": [
    {
      "documentId": "calendar-2026-2",
      "sourceUrl": "https://www.yonsei.ac.kr/schdulMng/sc/28/halfSchdul.do",
      "sourceType": "document",
      "sectionIndex": 6,
      "partId": null,
      "pageNumber": null,
      "quote": "15 (Mon) ~ 19 (Fri) : 2027-1학기 수강신청",
      "quoteSha256": "e7b7285d19082369049d79365bcf1e2985f3587f77d8830526c9676d624f3e27",
      "verificationStatus": "reviewed_against_source"
    },
    {
      "documentId": "calendar-2027-1",
      "sourceUrl": "https://www.yonsei.ac.kr/schdulMng/sc/28/halfSchdul.do",
      "sourceType": "document",
      "sectionIndex": 0,
      "partId": null,
      "pageNumber": null,
      "quote": "15 (Mon) ~ 19 (Fri) : 2027-1학기 수강신청",
      "quoteSha256": "e7b7285d19082369049d79365bcf1e2985f3587f77d8830526c9676d624f3e27",
      "verificationStatus": "reviewed_against_source"
    }
  ],
  "verificationStatus": "reviewed_against_source",
  "status": "scheduled",
  "supersedes": null,
  "readyForPlanner": true,
  "notes": [
    "공식 월 제목: 2026년 2학기 · 2월February",
    "날짜 정규화는 공식 학기 화면의 월/연도 문맥 기준. 시각은 원문에 없어 null",
    "적용 대상 세부 조건을 확인한 뒤 플래너에서 수동 선택 필요"
  ]
}
```

### 확정 일정으로 등록하지 않은 항목

- **housing-weekday-conflict**: 2027.1.18.(금)/1.19.(토)의 요일 불일치 및 지급 절차별 복수 기한. 확정 일정 등록 보류
- **return-tuition-scope-conflict**: 복학 PDF의 초과학기 등록 9월8~10일과 공통 학사일정 추가등록 9월10~14일은 대상별 차이 또는 충돌 가능. 일반 납부 기간으로 자동 대체하지 않음
- **policy-tentative-window**: 대학배정장학금 자유의 기간은 예정이며 연세장학금 모집 기간이 아님. 확정 일정 등록 안 함

## 6. 검토 상태·완전성·기간·선발의 구분

- verificationStatus는 자료를 어떤 수준으로 대조했는지다. reviewed_against_source는 **에이전트가 지정한 원문 문장 대조**이며 학교 담당자나 사람의 최종 검수 인증이 아니다.
- completenessStatus는 공고 전체의 필수 정보 확보 여부다. 조건 일부를 대조해도 미확인 서식/예외/외부 기준이 남으면 partial이다. 모든 장학 레코드가 partial이고 긍정 자격 결론은 금지했다.
- AND/OR/exception을 별개 노드로 보존했다. manual·exception·미검토 수치·만점 미명시 GPA는 자동 비교 대상이 아니다. 조건 입력 누락은 unknown이며 false/충족으로 자동 변환하지 않는다.
- applicationWindowStatus는 시간 상태만 계산하며 자격 판단 함수가 아니다. within_window도 적격/추천/선발을 의미하지 않는다. 검토된 기간이 없으면 unknown, 마감일이 날짜만 있고 당일이면 deadline_day_time_unknown이다.
- KST2026-12-06 기준 테스트: 겨울 국가근로는 closed, 사랑나눔은 upcoming, 세아해암은 마감 시각 미확인, 국가근로1차는 within_window지만 자격 상세 미확인이라 긍정 자격 판정은 불가하다. 주거안정 지급요청은 unknown이다.
- 소득 구간 숫자와2027 named 구간, 직전/누적 평점, 만점, 취득/예정 학점, 최초 신청/계속지원 조건을 교차 적용하지 않는다. 자격을 만족해도 선발은 재단/학교 결정이고 소득·성적 우선순위나 면접 결과를 합격으로 바꾸지 않는다.

## 7. 실제 조건에 필요한 프로필 설계 메타데이터

개인 값·프로필 입력 화면·저장 기능은 생성하지 않았다. 아래 항목 모두 기본적으로 선택 입력이며, 해당 공고를 검토하려고 할 때만 필요한 항목을 요청하는 설계다. 민감한 경제/특수사업 대상 여부는 응답을 거절할 수 있고 누락 시 확인 필요다.

| 필드 / 이름 | 데이터 형식 | 입력 여부 | 실제 사용 레코드 | 민감도 | 누락 처리 |
| --- | --- | --- | --- | --- | --- |
| semesterGpa / 학기 평점 | {semester, value: number, scale: number} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 연세장학금 (소득분위별 장학금); 2027년도 제35기 세아해암장학생; 바로바로론 사랑나눔 장학금 (2026 하반기); 2027년도 제14기 운해장학생 | academic | unknown; 충족으로 간주하지 않음 |
| semesterCredits / 직전 학기 이수 학점 | {semester, earned: number} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 연세장학금 (소득분위별 장학금) | academic | unknown; 충족으로 간주하지 않음 |
| campus / 캠퍼스 | 신촌 / 국제 / 미래 | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생 | low | unknown; 충족으로 간주하지 않음 |
| degreeLevel / 학위 구분 | 학부 / 대학원 | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생 | low | unknown; 충족으로 간주하지 않음 |
| enrollmentStatus / 학적 상태 | 학기별 재학/휴학/수료/입학예정 등; 원문 혼합 표기는 수동 확인 | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생; 바로바로론 사랑나눔 장학금 (2026 하반기); IDH 제4차 북한배경대학생 어학교육지원; 2026 겨울 국가근로 희망근로지 1차 신청; 2027년도 제14기 운해장학생 | academic | unknown; 충족으로 간주하지 않음 |
| yearLevel / 학년 | {semester, year: integer} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생; 2027년도 제14기 운해장학생 | academic | unknown; 충족으로 간주하지 않음 |
| college / 소속 단과대학 | {semester, value: string} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생 | academic | unknown; 충족으로 간주하지 않음 |
| cumulativeGpa / 누적 평점 | {throughSemester, value: number, scale: number} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생 | academic | unknown; 충족으로 간주하지 않음 |
| financialAidBracket / 학자금 지원구간 | {semester, scheme: legacy_numeric_0_10, value: integer} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생; 2026 겨울 국가근로 희망근로지 1차 신청 | sensitive_financial | unknown; 충족으로 간주하지 않음 |
| plannedSemesterCredits / 수강 예정 학점 | {semester, planned: number} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제35기 세아해암장학생 | academic | unknown; 충족으로 간주하지 않음 |
| economicSupportCategory / 경제적 지원 유형 | 선택형: 기초생활수급자 / 차상위복지급여수급자 / 해당없음 / 응답안함 | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 바로바로론 사랑나눔 장학금 (2026 하반기) | sensitive_financial | unknown; 충족으로 간주하지 않음 |
| specialProgramTargetConfirmed / 특수 장학사업 대상 확인 여부 | boolean / unknown; 세부 출생/이탈 이력 저장 안 함 | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | IDH 제4차 북한배경대학생 어학교육지원 | highly_sensitive_optional | unknown; 충족으로 간주하지 않음 |
| expectedGraduationMonth / 졸업 예정 연월 | YYYY-MM / unknown | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027 삼성드림클래스 대학생 멘토 | academic | unknown; 충족으로 간주하지 않음 |
| nationalWorkApplied / 국가근로 선행 신청 여부 | {semester, value: boolean} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2026 겨울 국가근로 희망근로지 1차 신청 | academic | unknown; 충족으로 간주하지 않음 |
| semesterPercentile / 직전 학기 백분위 | {semester, value: number(0..100)} | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2026 겨울 국가근로 희망근로지 1차 신청 | academic | unknown; 충족으로 간주하지 않음 |
| workCampusAvailability / 근로 가능 캠퍼스 | array<신촌 / 국제> | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2026 겨울 국가근로 희망근로지 1차 신청 | low | unknown; 충족으로 간주하지 않음 |
| receivedWorkInvitation / 학생지원팀 신청 안내 수신 여부 | boolean (전화번호 자체 수집 안 함) | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2026 겨울 국가근로 희망근로지 1차 신청 | academic | unknown; 충족으로 간주하지 않음 |
| ageOnReferenceDate / 기준일 만 나이 | {referenceDate, age: integer}; 생년월일 대신 선택 입력 | 선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청 | 2027년도 제14기 운해장학생 | personal | unknown; 충족으로 간주하지 않음 |

평점은 값·만점·학기를 묶어야 하며 누적 평점은 기준 학기까지를 따로 지정한다. 학년 역시2027-1의3학년을 현재 학년에서 임의로 추정하지 않는다. 기준일 나이는 나이/기준일로만 선택 입력하고 정확한 생년월일은 요구하지 않는다.

요구하지 않는 정보: 학번, 이름, 전화번호, 정확한 생년월일, 주소, 계좌번호, 가족 실명, 증빙 서류 업로드. 제출서류 목록은 공식 공고의 준비 안내이며 CampusBuddy에 해당 증빙을 업로드하라는 요구가 아니다. 누적 이수 학점: 현재 정량 조건 없음; 학과/전공: 현재 단과대학 또는 수동 예외만 확인됨; 2027 지원구간: 정책 변경 안내이며 자격 조건 확정 안 됨.

## 8. 데이터 검증·자동 테스트

### 스키마 검증

Ajv Draft07 검사 및 인용문/URL·출처스냅샷·중복ID·기간 순서·날짜 유효성 검사를 통과했다. JSON Schema 파일과 대응 TypeScript 타입을 저장했다. 입력 source-checks 스냅샷이 바뀌면 큐레이션 스크립트가 재대조를 요구하고 중단한다. 자료를 읽지 못한 경우 인용을 구성하지 않는다.

### 공식 원문과 조건 일치

모든 sourceEvidence를 저장 공식 본문/제목 또는 성공한 첨부 part의 정확한 문자열과 대조했다. 정량 값·만점이 근거에 존재하는지 확인하고, 기계비교형 GPA는 명시된 분수와 이상(gte) 관계도 검사한다. 이 검사가 모든 자연어 의미를 증명하는 것은 아니므로 복잡한 예외는 수동으로 남겼다.

### 공식 원문과 날짜 일치

달력의 월 제목·학기 문맥·실제 날짜·시각null을 독립 검사하고, 신청일/게시일/서류제출일을 구분했다. 2030 등 다른 연도 날짜를 주입하면 실패한다. 원문 요일 불일치는 미확정 이슈로 보관했다.

### 최소 평점·학기·누락 및 첨부 상태

세아해암 누적/직전/예정학점, 사랑나눔 OR/복학생 예외, HWP 표 미검토, 만점null, 백분위70, 미추출 첨부, complete 위조와 취소 일정의 플래너 준비 표시를 검사했다. sourceEvidence를 위조하거나, 없는 프로필 필드/숫자/URL을 넣으면 실패한다.

### 타입 검사

- npm.cmd run typecheck: 통과.

### 자동 테스트

- test:structured **13/13**, 기존 local11/browser12/rag10/ai5/documents7 = **전체58/58 통과**. 기존 테스트 파일은 변경하지 않았다.

### 프로덕션 빌드

- npm.cmd run build: 통과, 종료0. 기존 /, /ai-test, /api/chat 유지.
- npm.cmd run docs:structure: 실제 파일 재생성 및 검증 통과. 완전 자동 크롤링/자격 엔진을 수행하는 명령은 아니다.

## 9. 실제 API·브라우저 회귀 및 남은 문제

- http://localhost:3003/ 에 새 프로덕션 빌드를 실행했다. 기존3002 탭의 저장소와 상태는 건드리지 않았다.
- 실제 API: 장학 종류·복학 신청 위치·2027-1 학사일정은 available, 현재 신청가능 장학금은 여전히 insufficient. 모두 HTTP200 및 coverage27/67/47을 확인했다. 새 구조화 레코드를 기존 ‘현재 신청가능’ 검색 판정에 자동 주입하지 않았다.
- 실제 플래너: 빈 테스트 저장소에 준비목록3건 추가, 첫 일정2026-12-10~12-12 입력·완료, 11일 칸의 완료 표시와 새로고침 후 날짜/체크 유지 확인. 생성한3건만 삭제해 빈 상태로 복원했다.
- 실제 WebGPU/Q8 RAG: 복수전공 신청 경로는 원문 문장과 질문에 맞게 반환. 로딩3.79초/TTFT1.43초/생성1.81초/230토큰. 모델을 끄고 임시 테스트 탭을 닫았다.
- **기존 RAG 의미 적합성 문제1건 발견:** ‘복학 신청은 어디에서 해야 해?’에 포탈 경로 대신 일반 신청기간 문장을 선택했다. 로딩25.46초/TTFT2.72초/생성3.90초/352토큰. 문장·출처 일치는 통과했지만 질문 적합성은 실패이므로 RAG 회귀를 완전 통과로 표시하지 않는다. 이번에 RAG 코드를 변경하지 않아 별도 기존 문제로 기록한다. 신청 방법 후보 필터가 포탈이라는 단어가 들어간 기간 문장도 후보로 남기는 한계가 있다.
- 실제 WASM 전환·취소·다운로드 장애·GPU 장애와 ai-test의 모델 생성은 이번 단계에서 다시 실행하지 않았다. 기존 자동 회귀 테스트 통과와 구분해 **실제 환경 미검증**이다.
- 사용자 프로필 UI·실제 자격 엔진·자동 플래너 등록·신규 첨부의 검색/RAG 합치기·조건 전체 검수·HWP 표 시각 대조·이미지 OCR은 미구현/미확인이다. 자동 판정 가능한 장학금이 완성됐다는 전제로 서비스에 노출하면 안 된다.

## 10. 재현 명령

1. 공개 근거 갱신: node scripts/collect-structure-evidence.mjs. 네트워크 필요, 선정9개만 요청. 기존27/67/47 원본 JSON 보존.
2. 추출 의존성은 Python 환경에서 scripts/requirements-official-extraction.txt 사용. 이번에는 번들 pdfplumber0.11.9와 임시 폴더 olefile0.47을 사용했으며 전역 설치하지 않았다.
3. 추출: python scripts/extract-official-attachments.py. 임시 module-dir 설치라면 --module-dir .test-browser/structure/python-deps 추가. HWP 보호 문서는 우회하지 않는다.
4. 구조화: npm.cmd run docs:structure. 선택한 근거가 없거나 스키마/인용 검증이 실패하면 새 구조화 JSON 쓰기 전에 중단한다. 원본 문서를 갱신한 경우 공개 대조부터 다시 해야 한다.
5. 검사: npm.cmd run test:structured, 기존 테스트5종, npm.cmd run typecheck, npm.cmd run build.

현재 데이터는 자격 판단을 위한 검토 가능한 기반이다. 불명확한 조건을 충족으로 바꾸거나 부분 확인 공고로 적격을 확정하지 않는다.
