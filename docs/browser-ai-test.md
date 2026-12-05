# Independent browser AI test

Open `/ai-test` after running `npm ci` and `npm run dev` (Windows PowerShell: `npm.cmd`). For a production preview use `npm run build` then `npm start`.

## Fixed configuration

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
