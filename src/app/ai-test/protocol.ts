export const MODEL_ID = "onnx-community/gemma-3-270m-it-ONNX";
export type WorkerRequest = { type: "load" } | { type: "generate"; question: string };
export type WorkerResponse =
  | { type: "status"; message: string }
  | { type: "progress"; file: string; loaded: number; total: number; done: boolean }
  | { type: "ready"; loadMs: number }
  | { type: "answer"; text: string; elapsedMs: number }
  | { type: "error"; phase: "load" | "generate"; message: string };
