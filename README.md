# CampusBuddy official

연세대학교 학생을 위한 공식 문서 검색, 선택형 브라우저 AI, 개인 플래너·캘린더 MVP입니다. 연세대학교 공식 서비스는 아닙니다.

## 실행

Node.js 20.9 이상에서 `npm ci`, `npm run dev`를 실행하고 http://localhost:3000 에 접속합니다. Windows PowerShell에서는 `npm.cmd`를 사용하세요. 프로덕션 미리보기는 `npm run build` 후 `npm start`입니다.

서비스에서 질문하면 항상 `/api/chat`에 `action: "retrieve"`를 보내 공식 자료를 먼저 표시합니다. AI를 켜지 않아도 검색과 플래너를 이용할 수 있습니다. 기본 서비스에 API 키, Ollama, Colab, ngrok은 필요하지 않습니다. Next.js 검색 서버는 유지됩니다.

검색 결과 아래에서 브라우저 AI를 켜면 모델을 준비합니다. 실제 GPU adapter가 있으면 WebGPU/Q8을 기본으로 제공하며, 실패·미지원 환경에는 WASM/Q8 선택 버튼을 제공합니다. WASM은 수십 초~수분 걸릴 수 있습니다. 최초 모델 관련 파일은 약 539MiB이며 모델 다운로드·캐시는 브라우저 환경에 따라 달라집니다. 다운로드 전에도 기본 서비스는 동작합니다.

## 브라우저 RAG의 범위

`onnx-community/gemma-3-270m-it-ONNX`, Transformers.js 4.3.2, Web Worker를 사용합니다. 모델은 질문에 맞는 공식 문장의 ID를 선택하며, 화면은 해당 원문·출처를 조립합니다. 자유로운 의역이나 개인 자격 판단은 제공하지 않습니다. 숫자·조건을 모델이 새로 작성하지 않게 제한한 보수적 문장 선택형 RAG입니다. 원문 일치는 관련성, 최신성, 예외 조건까지 보장하지 않습니다.

입력은 토크나이저 기준 최대 768토큰, 가장 관련된 문단 하나의 완전한 문장/줄 최대 600자입니다. RAG 출력은 최대 16토큰의 문장 ID이며, 알 수 없는 ID·불명확한 결과는 폐기합니다. `/ai-test`의 기존 자유 생성 비교는 64토큰 설정을 유지합니다. 모델·런타임은 최초 외부 다운로드가 필요하지만 질문을 외부 AI 추론 서버로 전송하지 않습니다. Gemma 이용 조건과 사용 제한은 계속 적용됩니다.

현재 공식 데이터는 2026-11-17에 수집한 신촌·국제 학부 휴학·복학 일반 안내 2개 문서입니다. 장학금 공고, 미래캠퍼스·대학원, 학기별 확정 마감일은 지원하지 않습니다. 수집일은 시행일이나 원문 수정일이 아닙니다. 데이터 확장, 프로필, 신청 자격 판정은 이번 통합 범위에 포함하지 않습니다.

## 기존 서버 API 호환성

`action: "retrieve"`는 `AI_PROVIDER`와 무관하게 모델 호출 없이 문단·URL·수집일과 `retrieval.status`를 반환합니다. 상태는 `available`, `insufficient`, `unsupported`, `not_found`입니다. `status: answered/no_evidence`는 기존 응답 호환성을 위해 유지합니다.

기존 `auto`/`summarize` 요청과 documents/ollama/openai Provider는 유지합니다. Ollama는 별도 서버가 필요한 기존 선택 경로입니다. OpenAI는 `AI_PROVIDER=openai`와 `ALLOW_PAID_AI=true` 모두 명시해야 합니다. 현재 서비스 UI는 이 생성 경로를 사용하지 않습니다. `.env.example`을 참고하고 비밀 키를 `NEXT_PUBLIC_` 변수나 코드에 넣지 마세요. Supabase·계정·결제는 연결하지 않았습니다.

## 플래너 및 검증

기존 할 일 형식과 `campusbuddy.official.tasks.v1` 저장 키를 유지합니다. 시작일·마감일·완료·삭제·월간 기간 표시와 로컬 저장을 지원하며 클라우드 동기화·공식 일정 자동 등록은 없습니다.

검증 명령: `npm run typecheck`, `npm run test:local`, `npm run test:rag`, `npm run test:ai`, `npm run test:browser`, `npm run build`. API 테스트는 외부 AI 응답을 모의하며 실제 모델 품질 검증과 구분합니다. 실측·오류·제한 사항은 [브라우저 AI 테스트 기록](docs/browser-ai-test.md)을 참고하세요. 독립 비교 페이지 `/ai-test`도 유지합니다.

표준 Next.js 호스팅으로 배포할 수 있지만 이번 작업에서는 배포·main 병합을 수행하지 않습니다. 실제 사용자 브라우저의 GPU·메모리·네트워크·캐시 상태와 공식 자료 최신성을 추가 검증해야 합니다.
