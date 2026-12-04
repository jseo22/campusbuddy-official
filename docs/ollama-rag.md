# Local Ollama RAG milestone

Branch: `feat/ollama-rag`. Existing planner schema, item IDs and `campusbuddy.official.tasks.v1` storage are preserved.

## Provider settings

`AI_PROVIDER=documents` remains the default. Local development can select `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=qwen3:1.7b`. The adapter accepts loopback HTTP only, refuses redirects and cloud-tagged/namespaced model tags. No server/model is installed or pulled by the app.

`openai` requires BOTH `AI_PROVIDER=openai` and `ALLOW_PAID_AI=true`; errors never switch to it automatically. Other commercial adapters can later implement the common answer contract but are not implemented here.

Ollama generation requires a running server and an already downloaded local model. `/api/chat` GET probes `/api/tags` without loading a model. The original documents mode stays usable when generation is unavailable. Switching provider requires restarting the server.

Install prerequisites (manual, not performed by this change): official Windows installer at https://ollama.com/download/windows; then `ollama pull qwen3:1.7b` with sufficient disk space and available RAM. The app never downloads models on a visitor request. Do not infer that a 1.4 GB download requires only 1.4 GB RAM. The runtime and context need additional memory. Current inspection during development found roughly 1.4–1.8 GiB free; live inference was deferred rather than forcing a model load into that limited memory.

## Chain

Input validation → local official retrieval → deterministic lookup or requested summary → bounded public excerpts → Ollama structured output → citation/quote/number checks → answer plus original evidence. No LangChain dependency or Python service is required for this first HTTP integration; the system prompt lives in `src/lib/ollama-rag.ts`.

Only a canonical public topic and up to 3 public excerpts of 1,000 characters each are sent to a model. Raw questions, personal profiles, chat history and planner contents are not forwarded. This reduces personalization intentionally. Existing optional paid search also receives the canonical public topic. Colab/remote inference is not enabled by this adapter.

Simple search/deadline lookups and unsupported topics skip generation. The user can explicitly request a summary of a retrieved result. AI does not create dates, change tasks or decide eligibility.

## Resource controls and fallback

One active generation per process; 30 attempts/hour per process; 60-second timeout; no automatic retries; bounded context/output; zero keep-alive to unload after generation. Health check timeout is 1.5 seconds. These are beta engineering limits, not persisted per-account Freemium entitlements or shared deployment limits. Request cancellation is propagated but actual runtime cancellation/unloading must be measured with a real server.

Fallback to original excerpts on missing model, outage, malformed output, invalid evidence, concurrency limit, or attempt limit. No fake AI answer is shown. JSON schema, quoted substrings, approved source IDs and number checks do not prove semantic entailment; human evaluation remains necessary for negation, omitted conditions and applicability. Numeric-free hallucinations remain a risk, so generated summaries are labeled beta and original evidence remains visible.

## Validation and rollout

Baseline AI/retrieval tests plus mocked Ollama tests cover provider opt-in, loopback restrictions, lookup routing, privacy payloads, citation construction, unsupported evidence, outages and partial output. Production build and browser fallback/planner smoke checks are required. Mocked responses must never be represented as real model quality validation.

Live evaluation remains pending until Ollama is installed and sufficient memory is available. Last inspected PC: i5-1335U, 16 GB RAM, about 1 GB free, Intel Iris Xe. Close unnecessary applications before a small quantized model benchmark; do not run 8B by default. Verify Korean summaries against real source passages. Colab can compare prompts/models interactively using public test data; it is not a persistent production serving dependency.

Source snapshots currently date to 2026-11-17. Re-collect and review official changes before public beta. Semester-specific deadlines and scholarship eligibility remain future work.
