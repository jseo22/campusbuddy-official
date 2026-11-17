# Official-source AI search

## Enable locally

1. Copy `.env.example` to `.env.local` (do not overwrite an existing file).
2. Set `OPENAI_API_KEY` in `.env.local`. Keep it server-side; do not paste it into chat, source files, or `NEXT_PUBLIC_` variables.
3. `OPENAI_MODEL` defaults to `gpt-5-mini`. The account/project must have access to the model and Responses web search, with API usage available.
4. Restart the server: `npm run dev`, or rebuild and restart for `npm start`.
5. Ask a question including campus, degree level, and semester. Follow each citation to review the original notice.

API use is separately metered. No live paid API call was made during initial implementation because no API key was configured.

## Implementation

- `POST /api/chat`: input validation, 8 KiB body limit, 1,000-character question limit, origin check, server-only credentials, 75-second provider timeout, no-store responses.
- Responses API `web_search`, required tool use, domains restricted to `yonsei.ac.kr`, `yonsei.kr` and subdomains. This retrieves indexed public documents, not a complete crawler or private portal integration.
- Prompt distinguishes campus, undergraduate/graduate programs, academic year and semester, unannounced future deadlines, and unread PDF attachments.
- Parser requires a completed response, completed search call, and valid inline URL citations to approved HTTPS domains. Source-less, partial or nonofficial-cited responses are withheld.
- Citations are clickable beside the claims and also listed below. Raw HTML and model Markdown are never executed.
- The search time is a request completion timestamp, not the original document's publication/modification/effective date.
- Generic preparation templates remain explicitly separate from the AI answer. Search results do not automatically create dates or decide eligibility.
- Questions are sent to OpenAI; response storage is disabled with `store: false`. This does not assert zero provider retention. The app does not log question bodies or provider error bodies.

## Verification

`npm run test:ai` compiles the isolated server modules and runs domain-spoofing, source provenance, absent search/citations, incomplete responses, malformed citations, request-policy and mocked transport tests. Fixtures and test credentials are synthetic and never reach OpenAI.

After setting a real key, manually verify: general leave rules; current-semester reinstatement period; an unpublished future semester; Mirae-specific rules; department-specific graduation questions; unread attachments; no relevant evidence. Open the citations and compare every consequential date and requirement with the original.

## Before public deployment

The pilot endpoint has an intentionally small process-local limit of 30 requests/hour and 2 concurrent calls. It resets on process restart and is not a shared or per-user limit across serverless instances. Configure shared rate limiting and provider project spending/usage controls before opening the endpoint broadly. No public deployment has been performed.

Citation presence and official domains do not guarantee answer accuracy or applicability. Live answer evaluation is still required; if citation-free clarification is returned, the current conservative parser shows the no-evidence message instead of the model text.

## References checked

- https://developers.openai.com/api/docs/guides/tools-web-search
- https://developers.openai.com/api/docs/models/gpt-5-mini
- https://www.yonsei.ac.kr/sc/376/subview.do (leave guidance entry point)
- https://www.yonsei.ac.kr/sc/377/subview.do (reinstatement guidance entry point)
