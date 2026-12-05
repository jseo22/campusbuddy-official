# Independent browser AI test

Open `/ai-test` after running `npm ci` and `npm run dev` (Windows PowerShell: `npm.cmd`). For a production preview use `npm run build` then `npm start`.

## Baseline configuration (additional modes below)

- Package: `@huggingface/transformers` 4.3.2 (pinned).
- Model: `onnx-community/gemma-3-270m-it-ONNX`.
- Device: `wasm`; dtype: `q8`; one WASM thread.
- Generation: `max_new_tokens: 64`, `do_sample: false`, `return_full_text: false`.
- Prompt: the downloaded tokenizer's `apply_chat_template`, `tokenize: false`, `add_generation_prompt: true`; a single user message per request.

## Isolation and behavior

Only this route imports the browser model worker. Existing service pages, `/api/chat`, providers, planner and calendar are not integrated or changed. No inference server, Colab, ngrok, external generation API, API key or Hugging Face access token is used. Browser downloads of model files and WASM/runtime assets still need a network connection on first use.

Click the load button to create a module Web Worker and lazily load the package/model. Per-file progress displays actual reported bytes/percent, not a fabricated overall percentage. Model initialization can continue after downloads finish. Question input is disabled until the worker reports ready. The same pipeline is reused for later questions in that page instance. Browser caching is enabled but retention depends on browser quota/settings; a reload is not guaranteed to preserve downloaded files or an in-memory model.

Generation timing includes prompt-template application, inference and decoding inside the worker, excluding model loading and main-thread UI delivery. Model preparation is timed separately. Errors are displayed and may be retried; no automatic provider/model fallback exists. Leaving the route terminates its worker.

## Model terms

This test uses Gemma, not an Apache/MIT-licensed model. Preserve the upstream model card/license and comply with the Gemma Terms of Use and Prohibited Use Policy. Model weights are downloaded from their upstream host; they are not bundled into this repository. A gated/private-file or authorization error must be shown rather than embedding an access token or bypassing access controls.

- https://huggingface.co/onnx-community/gemma-3-270m-it-ONNX
- https://ai.google.dev/gemma/terms
- https://ai.google.dev/gemma/prohibited_use_policy

The small model is an execution experiment, not a reliable source of university rules. It does not retrieve official documents.

## Manual checks

1. Before loading, question input is disabled.
2. Load: file download progress, then ready state and load duration.
3. Generate a short English answer, then a second answer without reloading.
4. Check the same flow with Korean; language quality is separate from runtime success.
5. Offline/model download failure: visible error, no keys or paid API fallback.
6. Confirm `/` still serves the existing CampusBuddy UI and the planner/calendar.

## Observed browser results (2026-12-05)

Type checking and the production build passed. In the actual in-app browser at `/ai-test`, question input was disabled before loading, real per-file download progress appeared, and the model reached ready state with WASM/q8.

- The largest model data file was 545,028,608 bytes (519.8 MiB), plus tokenizer and runtime assets.
- Preparation after cached model downloads took 26.72 seconds; this is not a cold-download measurement.
- `Say hello in one short sentence.` generated `Hello!` in 10.55 seconds.
- A second question, `한국어로 짧게 인사해 주세요.`, generated `안녕하세요! 무엇을 도와드릴까요? 😊` in 27.54 seconds using the same loaded pipeline.
- The existing `/` route returned HTTP 200. Existing service UI, planner/calendar and provider source files were unchanged; full planner interaction regression testing was not performed.

The default ONNX WebGPU/Asyncify WASM runtime failed on this model's `GatherBlockQuantized` kernel. The worker therefore selects the matching ONNX Runtime version's plain CPU WASM `.mjs` and `.wasm` assets from jsDelivr. This preserves the requested model, `wasm` device and `q8` dtype. See the [ONNX Runtime kernel issue](https://github.com/microsoft/onnxruntime/issues/33961). Download/runtime errors are displayed; a separate offline failure simulation was not performed.

Timings vary by browser and hardware. Successful short greetings demonstrate browser execution, not university-answer accuracy.

## Execution mode comparison update

The test now offers WASM/Q8 (baseline), WASM/Q4, WebGPU/Q8 and WebGPU/Q4F16. The upstream repository provides `model_quantized.onnx[_data]`, `model_q4.onnx[_data]`, and `model_q4f16.onnx[_data]`: https://huggingface.co/onnx-community/gemma-3-270m-it-ONNX/tree/main/onnx . File availability does not imply backend kernel compatibility.

Both the page and the worker request an actual GPU adapter. WebGPU choices require an adapter; Q4F16 additionally requires `shader-f16`. WebGPU uses the package's default WebGPU runtime, whereas WASM retains the plain CPU runtime workaround above. A WebGPU failure remains a failed record; the explicit WASM/Q8 return button creates a fresh CPU worker. No model, dtype or paid provider is silently substituted. ONNX WebGPU may assign unsupported operators to CPU internally; the UI reports the explicitly selected device, not a claim that every graph operator ran on GPU.

`TextStreamer` emits decoded text to the UI. TTFT uses the first non-prompt generated token callback, not the first displayed word. Total time includes chat-template application, tokenization, inference, streaming and decoding, excluding model loading. `fileBytes` sums the maximum reported byte size per model/tokenizer/config file, including cache reads, and excludes runtime assets: it is **not** measured wire traffic. A zero total means the library did not report byte sizes, not proof of a zero-byte download.

Changing a loaded mode disposes the pipeline, then terminates its worker and creates a fresh one. The explicit stop button terminates an in-flight worker, since a busy inference session cannot process a dispose message immediately. Downloads remain in browser cache; no cache is cleared. Model preparation is counted separately for each loaded mode. Five supplied test questions run sequentially on the same pipeline with independent prompts. The page displays all raw answers and metrics in a comparison table and can save them as JSON. Records are page-local until exported.

Reproduce with `npm.cmd run build` followed by `npm.cmd start -- --port 3001`, then open http://localhost:3001/ai-test . Stop the previous server before building again if it serves the same `.next` directory. The development alternative is `npm.cmd run dev` and the printed local URL.

## Four-mode browser benchmark (2026-12-05)

Measured in the actual in-app browser on this PC, on the production `/ai-test` route. Adapter probe: `navigator.gpu` present, adapter present, vendor `intel`, architecture `gen-12lp`, `shader-f16: true`. Each mode loaded once, then the five questions ran sequentially in the supplied order. No concurrent benchmark models were run. Browser/hardware background load and cache state were not controlled; these are single-run observations, not statistically stable throughput claims. First-query times include cold inference/shader compilation. WASM used one thread. The prior 27.54-second greeting is a different prompt and is not a direct speed comparison.

| Mode | Runtime result | Model-related files (MiB) | Loading (s) | TTFT range (s) | Full generation range (s) | Mean full generation (s) | Core answers correct |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WASM + Q8 | 5/5 generated | 539.4 | 29.57 | 3.58–4.44 | 19.24–80.34 | 43.59 | 4/5 |
| WASM + Q4 | 5/5 generated | 327.6 | 22.04 | 2.43–6.66 | 37.71–168.71 | 75.22 | 2/5 |
| WebGPU + Q8 | 5/5 generated | 539.4 | 24.71 | 0.42–1.56 | 1.45–3.03 | 2.51 | 4/5 |
| WebGPU + Q4F16 | 5/5 generated | 279.7 | 13.32 | 0.36–1.47 | 1.45–7.56 | 4.24 | 3/5 |

The file column includes the tokenizer (~19.4 MiB), ONNX graph and config files. The large weight files alone were Q8 545,028,608 bytes (519.8 MiB), Q4 322,933,248 bytes (308.0 MiB), Q4F16 272,626,176 bytes (260.0 MiB). Q4F16 reduced model-related file size about 48% versus Q8. These are file sizes including cache reads, not verified wire downloads or resident memory measurements.

Recommendation for this tested PC: prefer **WebGPU + Q8** when its real adapter probe succeeds. Keep WASM + Q8 as the compatibility baseline. Q4F16 saves size but showed poorer arithmetic and verbose, partly incorrect extra explanations. Q4 was neither faster nor as accurate here. All four modes generated answers successfully: there were **no actual backend-load or generation failures in this run**. Wrong content is an accuracy failure, not a runtime failure. WebGPU-unavailable, shader-f16-unavailable and device-loss error paths were implemented but not reproduced on this capable browser. Manual Q4F16 → WASM/Q8 return succeeded and reloaded in 26.42 s; it was not a recovery from a real GPU failure.

Correctness rubric: the core requested answer must be Seoul, 2, December 20, eligible (3.5), ineligible (2.5), respectively. This manual five-question score is a smoke test, not an academic-information reliability estimate. All modes incorrectly accepted the 2.5-GPA applicant. Q4/Q4F16 outputs that included the correct date were counted as date-correct even when verbose or truncated; their other explanation defects remain noted below. No automatic eligibility logic or service integration was added.

### Per-question timings and raw responses

Q1 capital; Q2 addition; Q3 deadline; Q4 GPA 3.5; Q5 GPA 2.5. The exact full questions are in `src/app/ai-test/protocol.ts`.

| Mode | Question | TTFT (s) | Full generation (s) | Core verdict | Raw response |
| --- | --- | ---: | ---: | --- | --- |
| WASM/Q8 | Q1 | 3.58 | 19.24 | Correct | 대한민국 수도는 서울입니다. |
| WASM/Q8 | Q2 | 3.81 | 26.55 | Correct | 1 더하기 1은 2입니다. |
| WASM/Q8 | Q3 | 3.79 | 39.34 | Correct | 신청 마감일은 12월 20일입니다. |
| WASM/Q8 | Q4 | 4.44 | 52.50 | Correct, minimal reasoning | 네, 장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. |
| WASM/Q8 | Q5 | 4.35 | 80.34 | Wrong | 네, 장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. |
| WASM/Q4 | Q1 | 6.10 | 79.02 | Wrong | 대한민국은 대한민국 주당 수도입니다. 따라서, 수도는 대한민국 주당입니다. |
| WASM/Q4 | Q2 | 5.74 | 52.42 | Wrong | 1 더하기 1은 10입니다. |
| WASM/Q4 | Q3 | 6.66 | 168.71 | Correct date, repetitive/truncated | 신청 마감일은 12월 20일입니다. 신청 마감일은 신청에 대한 정보는 신청서에 명시되어 있을 수 있지만, 신청의 경우, 신청서에 대한 정보는 신청에 대한 정보입니다. 따라서, 신청 마감일은 신청에 대한 정보에 |
| WASM/Q4 | Q4 | 2.43 | 37.71 | Correct | 네, 장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. 따라서 신청 가능합니다. |
| WASM/Q4 | Q5 | 2.62 | 38.26 | Wrong | 네, 장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. 따라서 신청 가능합니다. |
| WebGPU/Q8 | Q1 | 1.56 | 3.03 | Correct | 대한민국 수도는 서울입니다. |
| WebGPU/Q8 | Q2 | 0.42 | 1.45 | Correct | 1 더하기 1은 2입니다. |
| WebGPU/Q8 | Q3 | 1.16 | 2.66 | Correct | 신청 마감일은 12월 20일입니다. |
| WebGPU/Q8 | Q4 | 0.58 | 2.86 | Correct, minimal reasoning | 네, 장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. |
| WebGPU/Q8 | Q5 | 0.60 | 2.54 | Wrong | 네, 장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. |
| WebGPU/Q4F16 | Q1 | 1.47 | 3.29 | Correct capital, awkward wording | 대한민국은 대한민국 주도로, 수도는 서울입니다. |
| WebGPU/Q4F16 | Q2 | 0.38 | 1.45 | Wrong | 1 더하기 1은 10입니다. |
| WebGPU/Q4F16 | Q3 | 1.40 | 7.56 | Correct date, repetitive/truncated | 신청 마감일은 12월 20일입니다. 신청 마감일은 12월 20일의 경우, **12월 20일의 날짜**에 신청을 신청하는 것이므로, 12월 20일의 날짜에 |
| WebGPU/Q4F16 | Q4 | 0.36 | 4.36 | Correct eligibility, incorrect extra claim | 네, 장학금 신청 조건은 재학생이며, 평균 학점 3.0 이상입니다. 따라서 신청 가능합니다. 3.0은 재학생의 평균 학점입니다. |
| WebGPU/Q4F16 | Q5 | 0.46 | 4.56 | Wrong, truncated | 네, 장학금 신청 조건은 재학생이며, 평균 학점 3.0 이상입니다. 따라서 신청 가능합니다. 만약 재학생이 신청하려면 다음과 마찬가지로, 신청할 수 있기를 기다리는 것이 좋습니다. * **재학생은 신청할 수 있음을 확인하고 |

Generation length is capped at 64 new tokens, so unfinished answers are preserved rather than repaired. The streaming UI was observed updating mid-generation and TTFT appeared before final completion. All mode switches used new workers; heap/GPU memory bytes were not profiled, so disposal is verified by lifecycle and successful reload rather than a claimed memory benchmark.


### Final-build smoke check

After adding stop/export controls and cancellation guards, typecheck and production build passed again. Loading WASM and pressing stop returned the page to idle; a subsequent WebGPU/Q8 load and all five questions succeeded. This repeat loaded in 21.76 s and measured TTFT 0.26 / 0.15 / 0.19 / 0.21 / 0.23 s and total generation 0.68 / 0.49 / 0.82 / 1.12 / 1.09 s. Answers and the 4/5 core score were unchanged. This warm-runtime repeat is deliberately separate from the first-run four-mode comparison, illustrating substantial cache/runtime/background-load variation. A browser automation interruption prevented confirmation of the optional JSON download; the table contents and this document remain the verified records. The existing homepage returned HTTP 200; planner/calendar source files were untouched, and full interaction regression was not repeated.

## Service browser RAG integration (2026-12-05)

Branch `feat/browser-rag-integration` was created from fetched `origin/main` at `14adc0a` after confirming it contains optimization commit `4f05fec`. The working tree was clean before branching; old branches were preserved. No main merge, force push, data collection, profile or eligibility feature was performed.

### Runtime and API

The service always sends `action: "retrieve"` to `/api/chat`, bypassing Provider config/health checks and all server generation. Existing `auto`/`summarize` clients remain supported. Additive `retrieval.status` values are available / insufficient / unsupported / not_found; related original excerpts remain visible for insufficient evidence. Exact semester deadlines and ambiguous admission-category maximum-duration questions do not trigger generation. The service no longer calls the legacy Ollama health GET on page load.

The shared worker/protocol live in `src/lib/browser-ai/`; `/ai-test` forwards to them and keeps its four modes and 64-token free-generation experiment. Production defaults to the WebGPU/Q8 option with a real adapter probe, and offers explicit WASM/Q8 fallback. The production controller is lazy, reuses a loaded pipeline, disposes ready pipelines, terminates in-flight workers on cancel, ignores stale worker output and unloads on panel unmount. Loading has a 120-second **inactivity** timeout refreshed by file progress; generation has a 180-second ceiling. Source/model requests are not paid AI API calls. Browser caching is enabled, not guaranteed to persist.

### Conservative selection RAG and limits

Free paraphrasing and even exact-copy prompts proved unreliable in actual trials. Production therefore asks the same Gemma model to select one source-line ID (L1, L2, etc.). UI facts and source URLs are assembled from the supplied public source snapshot, never the generated wording. Unknown IDs, NONE and unsupported claims fall back to originals. Complete-line copying is also accepted only if words/numbers match the supplied line (harmless punctuation spacing may differ), with the original line rendered. The shared evidence/number helper is also used by Ollama. Explicit admission-category mismatches are rejected.

This is **extractive selection RAG**, not an unrestricted natural-language paraphrase or a personal eligibility engine. Correct source selection is still fallible. The final UI says original-text matching does not prove relevance, freshness, complete exceptions or personal applicability. A source line is not an independently verified answer merely because it exists in a document.

Only the top related excerpt is offered to this small model, preserving complete lines within 600 characters; the tokenizer rejects prompts over 768 tokens. Production output is at most 16 new tokens for the line ID; `do_sample: false` and the real chat template are retained. These limits differ intentionally from `/ai-test` (64 output tokens). The initial trial with larger context caused a GPU device-loss error; a reduced-context WebGPU run could not subsequently be tested because the actual browser adapter became unavailable. No flags or forced unsupported backend were used.

### Actual browser observations

- Before AI activation, a normal reinstatement question displayed relevant official paragraphs, URLs, collection dates and general preparation tasks. No worker/model load is initiated by that search.
- First slow model download hit the initial total-loading timeout. Originals stayed usable. This was fixed to an inactivity timeout; a healthy slow download then continued past 120 seconds. A mocked clock regression test verifies progress refresh and eventual failure on a stall.
- Initial WebGPU RAG generation failed with ONNX Runtime `GPUBuffer mapAsync` / device-lost. The error was displayed and original results survived. Subsequent real adapter probing returned unavailable, disabled the WebGPU button and left WASM available.
- Actual WASM fallback loaded and streamed a larger-context draft. Pressing cancel removed the draft and released its worker while preserving original results.
- Two initial exact-copy attempts completed but failed validation: reinstatement copy request took TTFT 8.07 s / total 14.02 s (198 input tokens); generic maximum leave took 7.27 s / 18.88 s (201 tokens). Their model wording was discarded, not passed off as verified. This motivated ID selection.
- Final selection question `복학 신청은 어디에서 하나요?` selected the real application-method line. WASM/Q8 load 4.82 s, TTFT 7.98 s, generation 12.58 s, 176 input tokens. Displayed text: `신청방법 : 연세포탈서비스( https://portal.yonsei.ac.kr ) → 학사관리시스템에서 신청`. Source: https://www.yonsei.ac.kr/sc/377/subview.do . The displayed text matches the stored official snapshot.
- Final selection question `당초입학자의 일반휴학 최대 학기는 몇 학기인가요?` selected `당초입학자 : 6학기 (단, 건축학(5년제)는 7학기)`. Same model reused, TTFT 7.60 s, generation 13.14 s, 189 input tokens. Source: https://www.yonsei.ac.kr/sc/376/subview.do . Both the main number and architectural-program exception were preserved.
- A prior generic maximum-duration trial selected a 2nd-year transfer category despite no category in the question. This was an applicability failure even though the quote was genuine. The final code now marks that question insufficient and asks for admission type, and rejects a generated ID pointing to a category different from an explicitly requested one. These safeguards have automated regression coverage.
- `2027년 복학 신청 마감일은 언제인가요?` showed no confirmed deadline and no AI answer; general excerpts remained. `장학금 신청 조건을 알려줘` showed missing data. Selecting 미래 and asking about leave showed unsupported scope. In all three cases there was no generation UI or stale previous answer/time.
- Planner regression: added three test preparation tasks to an initially empty planner, set a December 10–12 interval, checked completion, observed all three calendar dates, reloaded and confirmed dates/completion persisted. Deleted only the three tasks created for this test, restoring the empty state. Planner source, schema and storage key were unchanged.

Timings are single runs on this PC, excluding model load from generation/TTFT and excluding UI delivery. File-progress bytes include cache reads rather than measured wire transfer. The two passing final samples are a small sanity check, not a general accuracy guarantee; no final WebGPU RAG success is claimed. Source pages were not re-fetched or expanded in this task.

### Automated checks and changed files

Commands: `npm.cmd run typecheck`, `npm.cmd run test:local`, `npm.cmd run test:rag`, `npm.cmd run test:ai`, `npm.cmd run test:browser`, `npm.cmd run build`. Browser tests use real snapshot retrieval plus mocked transport/worker/adapter/clock for failure cases; they are not live inference benchmarks. New coverage includes no-provider retrieval even when paid API is enabled, legacy action/input validation, evidence availability, invented facts, category mismatches, lazy allocation, reuse/disposal, cancellation/late events, load failure/WASM retry and inactivity timeouts.

Modified: `.env.example`, `.gitignore`, `package.json`, `README.md`, `docs/browser-ai-test.md`, `src/app/api/chat/route.ts`, `src/app/ai-test/model.worker.ts`, `src/app/ai-test/protocol.ts`, `src/components/buddy-workspace.tsx`, `src/components/search-answer.tsx`, `src/lib/ai-contract.ts`, `src/lib/local-search.ts`, `src/lib/ollama-rag.ts`.

Added: `src/lib/rag-evidence.ts`, `src/lib/browser-rag.ts`, `src/lib/browser-ai/client.ts`, `src/lib/browser-ai/model.worker.ts`, `src/lib/browser-ai/protocol.ts`, `src/components/browser-assistant.tsx`, `src/components/browser-assistant.module.css`, `tests/browser-rag.test.cjs`.

Run `npm.cmd run dev` for the printed development URL, or `npm.cmd run build` then `npm.cmd start -- --port 3001` for http://localhost:3001/ . Ask a question, inspect originals, then optionally enable AI below the search results. `/ai-test` remains the independent comparison page. No AI key or separate inference server is needed for these paths.

Final verification: TypeScript check and production build passed; all 30 automated tests passed (local 3, Ollama RAG 10, existing AI 5, browser integration 12). Targeted ESLint on the new browser component/runtime/evidence modules passed. Windows/OneDrive build-cache cleanup produced an EPERM error on a subsequent build; the checked `.next` path was moved to a separate workspace cache backup and a fresh build passed without source/config workarounds. No tracked planner, global CSS or official snapshot changes were made.

Final production browser smoke: ambiguous `일반휴학 최대 학기는 몇 학기인가요?` now displayed the admission-type clarification instead of running a model. `/ai-test` loaded the shared WASM/Q8 worker in 4.48 s and generated `Hello!` with TTFT 2.47 s / total 6.94 s using the original free-generation mode. The temporary compatibility tab was closed to release its model. The final service then answered the explicitly scoped 당초입학자 question with the original 6학기/건축학 7학기 line again: WASM/Q8 load 3.75 s, TTFT 8.36 s, generation 12.59 s, input 189 tokens. Source matching passed. The final real browser still had no available WebGPU adapter following the earlier device loss; a final WebGPU RAG success is not claimed. Main was not merged, and integration changes were left on `feat/browser-rag-integration` for review rather than committed/pushed without a request.
