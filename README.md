# 🧸 CampusBuddy — 캠퍼스 버디 (Beta)

연세대학교 신촌·국제캠퍼스 학부생을 위한 대학생활 통합 행정비서입니다. 분산된 학교 공지의 탐색 부담을 줄이고, 정보 확인에서 신청 준비까지 연결합니다. **연세대학교 공식 서비스가 아닙니다.**

- 서비스: https://campusbuddy-official.netlify.app
- 소스: https://github.com/jseo22/campusbuddy-official
- 핵심 기능은 유료 AI API, 계정, 별도 데이터베이스 서버 없이 실행할 수 있습니다.

## 1. 빠른 실행 (평가자용, 인증키 불필요)

Node.js 20.9 이상 및 npm, Git을 준비합니다. Node.js 22 계열 권장. Windows에서는 Git Bash 또는 PowerShell을 사용할 수 있습니다(실행 정책에 막히면 `npm.cmd` 사용).

```bash
git clone https://github.com/jseo22/campusbuddy-official.git
cd campusbuddy-official
npm ci
cp .env.example .env.local
npm run dev -- --port 3010
```

PowerShell에서는 `cp` 대신 `Copy-Item .env.example .env.local`도 사용할 수 있습니다. http://localhost:3010 에 접속합니다. 포트가 사용 중이면 다른 포트를 지정하세요. 기본 예시 설정은 `AI_PROVIDER=documents`, `ALLOW_PAID_AI=false`, `FEEDBACK_BACKEND=local`, `FEEDBACK_DATASET=test`, `ANALYTICS_ENABLED=false`입니다. 개발용 피드백은 `.local-data/feedback-test.jsonl`에 기록되며 Git에 포함되지 않습니다. 분석은 기본적으로 비활성화됩니다. 운영 환경의 로컬 피드백 저장은 차단됩니다.

```bash
npm run lint
npm run typecheck
npm run build
npm run start -- --port 3010
```

개발 서버를 종료한 뒤 프로덕션 미리보기를 실행하세요. 프로덕션에서 설문 저장까지 시험하려면 아래 Google 연동이 필요합니다.

## 2. 주요 기능과 시연 시나리오

| 기능 | 경로 | 시연 |
|---|---|---|
| 공식 자료 검색·행정 상담 | `/` | 신촌·국제 선택 → 복수전공 신청 기간 질문 → 학기·유형 선택 → 공식 출처 확인 |
| 장학금 | `/scholarships` | 공고 상세 및 조건 조회 → 프로필 입력 후 확인 가능한 조건 비교 |
| 학사 일정 | `/calendar` | 일정 유형 필터 → 공식 안내 확인 → 플래너에 추가 |
| 스마트 플래너 | `/planner` | 신청 준비 목록 선택 또는 개인 일정 추가 → 완료 체크 |
| 개인 프로필 | `/profile` | 필요한 정보만 선택 입력·저장·삭제 |
| 버디 성장 | `/buddy` | 실제 준비 완료에 따른 XP·배지·주간 브리핑 확인 |
| 사용자 의견 | `/feedback` | 선택형 설문 및 자유 의견 제출 |
| 개인정보 및 문의 | `/privacy`, `/contact` | 데이터 처리 안내 및 운영 문의 확인 |

일정이 지난 경우 날짜가 달라지거나 신청이 종료될 수 있습니다. 공식 공지에서 최신 적용 대상과 날짜를 확인하세요. 장학금 조건 비교는 최종 자격 판정이 아닙니다.

## 3. 기술 스택 및 시스템 구조

- Frontend: Next.js App Router, React, TypeScript, CSS
- Backend: Next.js Route Handlers (Node.js), 공식 자료 기반 키워드 검색 및 규칙 기반 상담 상태 관리
- 선택형 AI: Transformers.js, Gemma 3 270M IT ONNX, Web Worker, WebGPU 또는 WASM
- 데이터: 저장소 내 JSON 공식 문서·일정·장학금·준비 계획, 브라우저 localStorage/sessionStorage
- 운영: Netlify, Google Apps Script, Google Sheets

```mermaid
flowchart TD
 U[사용자 브라우저] --> F[Next.js UI]
 F --> C[POST /api/chat: retrieve]
 C --> D[공식 자료 JSON 검색]
 D --> F
 F --> B[선택형 브라우저 AI: 원문 ID 선택]
 F --> L[로컬 프로필 / 플래너 / 성장]
 F --> A[방문 / 선택 이벤트 / 피드백 API]
 A --> G[Google Apps Script: 서버 인증]
 G --> S[비공개 Google Sheets]
```

상담 내역은 브라우저 LocalStorage에 대화별로 자동 저장됩니다. 상담 화면에서 새 상담, 이전 상담 선택, 제목 수정, 개별·전체 삭제를 할 수 있습니다. 질문·공식 검색 결과와 학기·유형 등의 상담 문맥을 저장하며 계정 동기화는 제공하지 않습니다. 선택형 브라우저 AI의 추가 출력은 저장하지 않습니다. 공용 기기에서는 상담 기록을 삭제하세요.

기본 상담은 질문과 캠퍼스를 `/api/chat`에 `action: retrieve`로 전송합니다. 상담 단계에서 학기 및 유형을 명확히 하고, 검색 결과와 공식 출처를 보여줍니다. 문서가 부족하면 확인이 필요하다고 안내합니다. 선택형 브라우저 AI는 모델이 공식 문장 ID를 선택하고 UI가 원문을 조립하는 제한적 RAG입니다. 자유로운 생성형 답변이나 검증된 사실 정확도를 보장하지 않습니다. 첫 모델 다운로드와 GPU/CPU 환경에 따라 지연이 발생할 수 있으며, AI를 켜지 않아도 검색과 플래너는 동작합니다. 기존 Ollama/OpenAI 선택 경로는 기본 UI에서 사용하지 않습니다.

현재 제출 스냅샷: 공식 문서 54개, 학사 일정 74개, 장학금 기록 10개, 준비 계획 14개. 문서별 수집일·적용 학기·검토 상태가 다르며 최신성이나 모든 조건의 충족을 보장하지 않습니다. 미래캠퍼스·대학원 및 일부 학기별 공고는 지원이 제한됩니다.

## 4. 디렉터리 구조

```text
src/app/           페이지, API, CSS
src/components/    상담, 장학금, 플래너, 프로필, 분석 UI
src/lib/           검색, 상담 상태, 자격 비교, 로컬 저장, 분석 검증
src/data/          공식 자료와 구조화된 데이터 JSON
scripts/           자료 수집·구조화 및 Apps Script
schemas/           데이터 스키마
tests/             회귀 테스트
.env.example       환경변수 예시 (비밀값 없음)
```

## 5. 환경변수

| 변수 | 평가용 로컬 | 실제 운영 |
|---|---|---|
| AI_PROVIDER | documents | documents |
| ALLOW_PAID_AI | false | false |
| FEEDBACK_BACKEND | local | google |
| FEEDBACK_DATASET | test | live |
| ANALYTICS_ENABLED | false | true (운영 정책 확인 후) |
| FEEDBACK_APPS_SCRIPT_URL | 비워둠 | 배포된 Apps Script /exec URL |
| FEEDBACK_SHARED_SECRET | 비워둠 | 서버 전용 비밀값 |
| SUPPORT_EMAIL | 비워둠 | 실제 운영 문의 이메일 |
| NEXT_PUBLIC_SITE_URL | 선택 | https://campusbuddy-official.netlify.app |
| FEEDBACK_TRUST_PROXY | false | false (신뢰 프록시 검증 전) |

`.env.local`과 비밀값은 커밋하지 않습니다. 비밀값은 `NEXT_PUBLIC_` 접두어를 사용하지 마세요. OpenAI 및 Ollama 옵션은 기본 실행에 필요하지 않습니다.

## 6. Google Sheets 연동 (선택)

1. 비공개 Google Spreadsheet를 생성하고 스프레드시트 ID를 확인합니다.
2. Google Apps Script 프로젝트에 `scripts/feedback-apps-script.gs` 내용을 복사합니다.
3. 프로젝트 설정 → 스크립트 속성에 `FEEDBACK_SPREADSHEET_ID` 및 `FEEDBACK_SHARED_SECRET`을 등록합니다. 비밀값은 `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`로 생성할 수 있습니다. 터미널 출력이나 키를 공개하지 마세요.
4. 웹 앱으로 배포(실행 사용자: 본인, 서버 호출이 가능한 접근 설정)하고 `/exec` URL을 복사합니다. 기존 배포를 변경할 때는 배포 관리에서 새 버전으로 업데이트하여 URL을 유지합니다. 웹 앱 접근 가능 설정과 시트 공개 설정은 별개이며 시트는 비공개로 유지합니다.
5. 로컬 `.env.local`에 `FEEDBACK_BACKEND=google`, `FEEDBACK_DATASET=test`, `ANALYTICS_ENABLED=true`, 웹 앱 URL과 동일 비밀값을 입력하고 개발 서버를 재시작합니다.
6. 방문 기록은 `visitors_test`, 상세 동의 후 이용 이벤트는 `events_test`, 설문은 `feedback_test`에 누적되는지 확인합니다. 미동의 상태에서는 상세 이벤트가 증가하지 않아야 합니다.
7. 실제 Netlify 운영에서는 Functions에 환경변수를 설정하고 `FEEDBACK_DATASET=live`를 사용합니다. 운영 탭은 `visitors`, `events`, `feedback_live`입니다. 테스트와 운영 데이터는 분리합니다.

## 7. 테스트

```bash
npm run test:history
npm run test:usage
npm run test:browser
npm run test:profile
npm run test:eligibility
npm run test:service
npm run test:ux
npm run test:presentation
npm run test:smart
npm run test:experience
npm run test:quality
npm run test:engagement
npm run test:design
npm run test:documents
npm run test:structured
npm run test:local
npm run test:rag
npm run test:ai
```

테스트는 데이터 검증, 검색 및 상담 회귀, 출처 보존, 자격 비교, 일정 관리, 피드백, 분석 필드 제한 등을 확인합니다. 모의 API 테스트는 실제 운영 환경 저장이나 답변 정확도 평가를 대신하지 않습니다. 자료 갱신 스크립트(`docs:sync`, `docs:structure`, `plans:build`)는 기본 실행에 필요하지 않으며 갱신 후에는 데이터와 출처를 재검토해야 합니다.

## 8. 개인정보 및 운영

기본 방문 기록은 일회용 중복 방지 번호로 집계하며 고유 사용자나 재방문을 식별하지 않습니다. 상세 이벤트는 선택 동의 후 별도 브라우저·세션 ID로 수집하고 철회 후 중단합니다. 설문과 상세 기록은 직접 연결하지 않습니다. 분석 시트에는 IP·질문 원문·프로필 값이 저장되지 않습니다. 인프라 로그는 별도입니다. 기존 기록은 철회 시 자동 삭제되지 않습니다.

공개 홍보 전 운영자 연락처(`SUPPORT_EMAIL`), 개인정보 처리 근거·외부 처리 및 국외 이전 관련 사항, 보관 기간과 실제 삭제 절차를 확정해야 합니다. 제안 기준은 방문/이벤트 90일이며, 확정 전에는 기간이 보장된다고 표시하지 않습니다. `OPERATIONS.md`에 운영 체크리스트를 정리했습니다. 평가용 공개 자료는 원본 로그 대신 집계 통계만 별도 문서로 공개합니다.

## 9. 한계와 향후 계획

- 검색 결과의 관련성, 학기별 공지의 최신성, 예외 규정 및 장학금의 모든 조건은 보장하지 않습니다.
- 브라우저 AI는 기기 성능 및 외부 모델 다운로드에 영향을 받습니다.
- 개인 데이터는 브라우저에만 저장되어 기기 간 동기화되지 않습니다.
- 분석은 네트워크 오류 등으로 일부 누락될 수 있으며, 기본 방문 기록과 상세 이벤트는 직접 연결되지 않습니다.
- 향후 공식 자료 갱신·검색 품질 개선, 질문 유형별 정확도 평가, 사용자 피드백 기반 개선을 진행할 예정입니다.
