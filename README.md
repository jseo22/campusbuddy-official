# CampusBuddy official

Ollama RAG 베타 구현은 `feat/ollama-rag`에서 진행합니다. 제품 기준은 [MVP 전략](docs/product-strategy.md), 로컬 연결·검증 범위는 [Ollama RAG](docs/ollama-rag.md)를 참고하세요. 기존 플래너와 캘린더 저장 형식은 유지합니다.

현재 기본 모드는 **무료 공식 문서 검색**입니다. 외부 AI API를 호출하지 않고 수집한 휴학·복학 일반 안내의 원문 발췌와 출처를 보여줍니다. `AI_PROVIDER=openai`를 명시할 때만 기존 유료 검색을 사용합니다. [무료 개발 경로](docs/local-development.md)

연세대학교 학생을 위한 학사·행정 도우미. 첫 방문에서 질문 → 준비 안내 → 플래너 저장까지 이어지는 초기 구현입니다.

## 실행

Node.js 20.9 이상을 사용합니다.

```sh
npm ci
npm run dev
```

Windows PowerShell에서 실행 정책으로 차단되면 `npm.cmd`를 사용하세요. 개발 서버는 http://localhost:3000 에서 열립니다.

```sh
npm run typecheck
npm run build
npm start
```

## 구현 상태

- Next.js App Router, TypeScript, Tailwind CSS
- 첫 화면 질문 입력 및 휴복학·장학금·교환학생·졸업 준비 버튼
- 일반 준비 목록을 명시적으로 플래너에 추가, 중복 방지
- 브라우저에 저장되는 완료 체크 및 삭제
- 개인 월간 캘린더: 할 일별 시작일·마감일 설정, 기간 표시, 날짜별 할 일 조회
- 모바일 대응 및 빈 플래너 안내

연세대학교 공식 도메인을 검색하고 출처를 인용하는 AI 서버와 화면을 구현했습니다. 실제 검색에는 `.env.local`의 `OPENAI_API_KEY` 설정이 필요합니다. 데이터베이스, 계정, 공식 학사 일정 자동 수집은 아직 연결하지 않았습니다. 일반 준비 목록은 AI 답변과 구분합니다.

## 환경변수

화면·개인 플래너는 키 없이 실행할 수 있습니다. 실제 AI 검색을 사용하려면 `.env.example`을 참고해 `.env.local`의 `OPENAI_API_KEY`를 설정하고 서버를 다시 실행하세요. 기본 모델은 `gpt-5-mini`이며 `OPENAI_MODEL`로 변경할 수 있습니다. 실제 키를 커밋하거나 채팅에 보내지 마세요. 설정과 검증 범위는 [docs/ai-search.md](docs/ai-search.md)를 참고하세요.

```sh
npm run test:ai
```

공개 배포 전에는 공유 요청 제한과 API 사용 한도를 설정하고 실제 답변과 원문의 일치 여부를 검증해야 합니다.

## 배포 준비

표준 Next.js 프로젝트입니다. Vercel에서 저장소를 연결할 경우 프로젝트 루트를 이 저장소로 지정하고 기본 Next.js 빌드 설정을 사용할 수 있습니다. 현재 운영 배포는 수행하지 않았습니다.

제품 방향과 후속 작업은 [docs/product-direction.md](docs/product-direction.md)를 참고하세요. 기존 fake-door 저장소 및 배포는 수정하지 않습니다.
