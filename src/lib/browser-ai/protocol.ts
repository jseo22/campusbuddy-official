import type { BrowserEvidence } from "../browser-rag";
export const MODEL_ID = "onnx-community/gemma-3-270m-it-ONNX";
export const MODES = {
  "wasm-q8": { device: "wasm", dtype: "q8", label: "WASM + Q8 (기준)" },
  "wasm-q4": { device: "wasm", dtype: "q4", label: "WASM + Q4" },
  "webgpu-q8": { device: "webgpu", dtype: "q8", label: "WebGPU + Q8" },
  "webgpu-q4f16": { device: "webgpu", dtype: "q4f16", label: "WebGPU + Q4F16" },
} as const;
export type Mode = keyof typeof MODES;
export const QUESTIONS = [
  "대한민국의 수도는 어디인가요?",
  "1 더하기 1은 얼마인가요?",
  "신청 마감일은 12월 20일입니다. 신청 마감일은 언제인가요?",
  "장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. 평균 학점이 3.5인 재학생은 신청할 수 있나요?",
  "장학금 신청 조건은 재학생이며 평균 학점 3.0 이상입니다. 평균 학점이 2.5인 재학생은 신청할 수 있나요?",
];
export type Metrics = { mode: Mode; loadMs: number; fileBytes: number; ttftMs: number | null; elapsedMs: number; inputTokens?: number };
export type Result = Metrics & { question: string; text: string };
export type WorkerRequest = { type: "load"; mode: Mode } | { type: "generate"; question: string } | { type: "generate-rag"; question: string; chunks: BrowserEvidence[] } | { type: "dispose" };
export type WorkerResponse =
  | { type: "status"; message: string }
  | { type: "progress"; file: string; loaded: number; total: number; done: boolean }
  | { type: "ready"; mode: Mode; loadMs: number; fileBytes: number }
  | { type: "stream"; text: string; ttftMs: number | null }
  | { type: "answer"; result: Result }
  | { type: "disposed" }
  | { type: "error"; phase: "load" | "generate" | "generate-rag" | "dispose"; message: string; mode: Mode | null };
