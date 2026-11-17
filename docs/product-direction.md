# CampusBuddy official: first implementation

Audience: Yonsei University students. This is an independent student service.

## Context reviewed

- Existing `jseo22/campus-buddy` main branch: introduction → chat → eligibility form → automatic planner navigation; preset fictional notices and dates.
- Previous chats: “새 Repository 개발 시작” and “AI 행정비서 구현 시작”. Prior analysis reported 69 visitor IDs, 51 without a recorded core-feature page visit, and 3 email registrations. These figures were reported in the conversation, not independently recalculated from raw analytics. They suggest a discovery problem but do not prove the cause of abandonment.
- Latest user decision: focus on the real product; do not spend time rebuilding the fake door.

## First-use decisions

- Put the question input and four topic starters on the home page.
- No login or profile form before the first useful preparation list.
- Keep the answer on the same page. Saving a preparation list is explicit and does not redirect.
- Give the planner a useful empty state, persistent local checkboxes, and item deletion.
- Preserve topic context between answer and planner; repeated saves do not duplicate tasks.

## Current boundaries

The interface now includes a personal calendar and a Responses API official-domain search integration. Real AI search requires a server API key; the initial implementation was tested with synthetic provider responses and no live AI request. See `ai-search.md`. It does not provide eligibility decisions, verified deadline auto-import, user accounts or cloud persistence. The preparation prompts remain generic check-before-applying reminders, explicitly separate from AI answers.

## Next implementation milestone

1. Collect and verify official Yonsei leave/return guidance with campus, applicability, retrieval date, source URL, and effective semester.
2. Implement server-side document retrieval and grounded answers. Missing evidence must produce an explicit unknown response.
3. Link source-backed tasks and verified deadlines to planner/calendar, distinguishing personal target dates from official deadlines.
4. Add anonymous funnel events (question submitted, answer delivered, source opened, plan saved, task completed) with a deliberate storage/retention design. Current UI does not send analytics or reuse the fake-door IP tracker.
5. Add authentication and database persistence only when the core guest journey works.

## Validation

Production build and TypeScript check; browser checks for mobile/desktop, topic selection → answer → save → planner, duplicate saves, reload persistence, checkbox updates, deletion, unsupported questions, and unavailable browser storage.
