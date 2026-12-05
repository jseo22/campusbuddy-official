import { ragPrompt } from "../browser-rag";
import { MODEL_ID, MODES, type Mode, type WorkerRequest, type WorkerResponse } from "./protocol";
import type { TextGenerationPipeline } from "@huggingface/transformers";

type Adapter = { features: { has(name: string): boolean } };
type GPUNavigator = { gpu?: { requestAdapter(): Promise<Adapter | null> } };
let generator: TextGenerationPipeline | null = null;
let mode: Mode | null = null;
let busy = false;
let loadMs = 0;
let fileBytes = 0;
const send = (message: WorkerResponse) => self.postMessage(message);

self.addEventListener("message", async (event: MessageEvent<WorkerRequest>) => {
  if (busy) return;
  const request = event.data;
  busy = true;
  try {
    if (request.type === "dispose") {
      if (generator) await generator.dispose();
      generator = null; mode = null;
      send({ type: "disposed" });
    } else if (request.type === "load") {
      if (!(request.mode in MODES)) throw new Error("지원하지 않는 실행 방식입니다.");
      if (generator) await generator.dispose();
      generator = null; mode = request.mode;
      const start = performance.now();
      const option = MODES[mode];
      if (option.device === "webgpu") {
        const gpu = (navigator as unknown as GPUNavigator).gpu;
        if (!gpu) throw new Error("Worker에서 navigator.gpu를 사용할 수 없습니다. WASM + Q8로 돌아가세요.");
        const adapter = await gpu.requestAdapter();
        if (!adapter) throw new Error("사용 가능한 WebGPU adapter가 없습니다.");
        if (option.dtype === "q4f16" && !adapter.features.has("shader-f16")) throw new Error("Q4F16에 필요한 shader-f16이 지원되지 않습니다.");
      }
      const { pipeline, env } = await import("@huggingface/transformers");
      env.allowLocalModels = false; env.useBrowserCache = true;
      if (env.backends.onnx.wasm) {
        env.backends.onnx.wasm.numThreads = 1;
        // CPU build contains GatherBlockQuantized; WebGPU needs its JSEP build.
        if (option.device === "wasm") {
          const version = env.backends.onnx.versions?.web;
          if (!version) throw new Error("ONNX Runtime 버전을 확인하지 못했습니다.");
          const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${version}/dist/`;
          env.backends.onnx.wasm.wasmPaths = { mjs: `${base}ort-wasm-simd-threaded.mjs`, wasm: `${base}ort-wasm-simd-threaded.wasm` };
        }
      }
      const sizes = new Map<string, number>();
      type Options = { device: "wasm" | "webgpu"; dtype: "q8" | "q4" | "q4f16"; progress_callback: (e: { status: string; file: string; loaded?: number; total?: number }) => void };
      const create = pipeline as unknown as (task: "text-generation", model: string, options: Options) => Promise<TextGenerationPipeline>;
      generator = await create("text-generation", MODEL_ID, {
        device: option.device, dtype: option.dtype,
        progress_callback: e => {
          if (e.status === "progress") {
            sizes.set(e.file, Math.max(sizes.get(e.file) || 0, e.total || e.loaded || 0));
            send({ type: "progress", file: e.file, loaded: e.loaded || 0, total: e.total || 0, done: false });
          } else if (e.status === "done") send({ type: "progress", file: e.file, loaded: 0, total: 0, done: true });
          else if (e.status === "initiate") send({ type: "status", message: `${e.file} 준비 중…` });
        },
      });
      loadMs = performance.now() - start;
      fileBytes = [...sizes.values()].reduce((a, b) => a + b, 0);
      send({ type: "ready", mode, loadMs, fileBytes });
    } else if ((request.type === "generate" || request.type === "generate-rag")) {
      if (!generator || !mode) throw new Error("먼저 모델을 불러와 주세요.");
      const question = request.question.trim();
      if (!question || question.length > (request.type === "generate-rag" ? 1000 : 500)) throw new Error("질문을 1~500자로 입력해 주세요.");
      const { TextStreamer } = await import("@huggingface/transformers");
      const start = performance.now();
      let ttftMs: number | null = null;
      const streamer = new TextStreamer(generator.tokenizer, {
        skip_prompt: true,
        token_callback_function: () => { if (ttftMs === null) { ttftMs = performance.now() - start; send({ type: "stream", text: "", ttftMs }); } },
        callback_function: text => send({ type: "stream", text, ttftMs }),
      });
      const content = request.type === "generate-rag" ? ragPrompt(question, request.chunks) : question;
      const prompt = generator.tokenizer.apply_chat_template([{ role: "user", content }], { tokenize: false, add_generation_prompt: true });
      if (typeof prompt !== "string") throw new Error("Chat Template 오류");
      const tokens = generator.tokenizer.encode(prompt, { add_special_tokens: false });
      if (request.type === "generate-rag" && tokens.length > 768) throw new Error("공식 자료와 질문이 문맥 예산(768토큰)을 초과했습니다. 질문을 줄여 주세요.");
      const output = await generator(prompt, { max_new_tokens: request.type === "generate-rag" ? 16 : 64, do_sample: false, return_full_text: false, add_special_tokens: false, streamer });
      const first = output[0];
      if (!("generated_text" in first) || typeof first.generated_text !== "string") throw new Error("응답 형식 오류");
      send({ type: "answer", result: { question, text: first.generated_text, mode, loadMs, fileBytes, ttftMs, inputTokens: tokens.length, elapsedMs: performance.now() - start } });
    }
  } catch (error) {
    send({ type: "error", phase: request.type, mode, message: (error instanceof Error ? error.message : String(error)).slice(0, 1600) });
  } finally { busy = false; }
});
