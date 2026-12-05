import { MODEL_ID, type WorkerRequest, type WorkerResponse } from "./protocol";
import type { TextGenerationPipeline } from "@huggingface/transformers";

let generator: TextGenerationPipeline | null = null;
let loading: Promise<TextGenerationPipeline> | null = null;
let busy = false;
const send = (message: WorkerResponse) => self.postMessage(message);

async function loadModel() {
  if (generator) return generator;
  if (!loading) loading = (async () => {
    send({ type: "status", message: "Transformers.js와 WASM 실행 환경 준비 중…" });
    const { pipeline, env } = await import("@huggingface/transformers");
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    // One WASM thread works without COOP/COEP and limits memory use. No WebGPU.
    if (env.backends.onnx.wasm) {
      env.backends.onnx.wasm.numThreads = 1;
      // The default WebGPU/Asyncify runtime omits the WASM GatherBlockQuantized
      // kernel used by this model's q8 embeddings. Use the matching CPU build.
      const runtimeVersion = env.backends.onnx.versions?.web;
      if (!runtimeVersion) throw new Error("ONNX Runtime 버전을 확인하지 못했습니다.");
      const runtime = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${runtimeVersion}/dist/`;
      env.backends.onnx.wasm.wasmPaths = {
        mjs: `${runtime}ort-wasm-simd-threaded.mjs`,
        wasm: `${runtime}ort-wasm-simd-threaded.wasm`,
      };
    }
    // Narrow the library's very large task union to the one task used here.
    const createGenerator = pipeline as unknown as (task: "text-generation", model: string, options: { device: "wasm"; dtype: "q8"; progress_callback: (event: { status: string; file: string; loaded: number; total: number }) => void }) => Promise<TextGenerationPipeline>;
    return await createGenerator("text-generation", MODEL_ID, {
      device: "wasm", dtype: "q8",
      progress_callback: (event) => {
        if (event.status === "progress") send({ type: "progress", file: event.file, loaded: event.loaded, total: event.total, done: false });
        else if (event.status === "done") send({ type: "progress", file: event.file, loaded: 0, total: 0, done: true });
        else if (event.status === "initiate") send({ type: "status", message: `${event.file} 준비 중…` });
      },
    });
  })();
  try { generator = await loading; return generator; }
  catch (error) { loading = null; throw error; }
}

self.addEventListener("message", async (event: MessageEvent<WorkerRequest>) => {
  if (busy) return;
  const request = event.data;
  if (request.type !== "load" && request.type !== "generate") return;
  busy = true;
  const start = performance.now();
  try {
    if (request.type === "load") {
      await loadModel();
      send({ type: "ready", loadMs: performance.now() - start });
    } else {
      if (!generator) throw new Error("먼저 모델을 불러와 주세요.");
      const question = request.question.trim();
      if (!question || question.length > 500) throw new Error("질문을 1~500자로 입력해 주세요.");
      // Use the model tokenizer's actual Gemma chat template, not a handmade prompt.
      const prompt = generator.tokenizer.apply_chat_template([{ role: "user", content: question }], { tokenize: false, add_generation_prompt: true });
      if (typeof prompt !== "string") throw new Error("Gemma Chat Template에서 문자열을 생성하지 못했습니다.");
      const output = await generator(prompt, { max_new_tokens: 64, do_sample: false, return_full_text: false, add_special_tokens: false });
      const first = output[0];
      if (!("generated_text" in first) || typeof first.generated_text !== "string") throw new Error("모델 응답 형식을 확인할 수 없습니다.");
      send({ type: "answer", text: first.generated_text, elapsedMs: performance.now() - start });
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    send({ type: "error", phase: request.type, message: detail.slice(0, 1600) });
  } finally { busy = false; }
});
