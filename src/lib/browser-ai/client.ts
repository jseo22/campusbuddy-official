import type { WorkerRequest, WorkerResponse, Mode } from "./protocol";
export type ModelPhase = "idle" | "loading" | "ready" | "generating" | "failed";
export type ModelEvent = WorkerResponse | { type: "state"; phase: ModelPhase } | { type: "cancelled" };
export type WorkerPort = { postMessage(message: WorkerRequest): void; terminate(): void; onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null; onerror: ((event: { message: string }) => void) | null };
export class BrowserModel {
  phase: ModelPhase = "idle";
  private worker: WorkerPort | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed: (() => void) | null = null;
  private epoch = 0;
  private mode: Mode = "webgpu-q8";
  constructor(private create: () => WorkerPort, private emit: (event: ModelEvent) => void) {}
  private state(phase: ModelPhase) { this.phase = phase; this.emit({ type: "state", phase }); }
  private clearTimer() { if (this.timer) clearTimeout(this.timer); this.timer = null; }
  private timeout(phase: "load" | "generate-rag", ms: number) {
    this.clearTimer();
    this.timer = setTimeout(() => { this.worker?.terminate(); this.worker = null; this.state("failed"); this.emit({ type: "error", phase, mode: this.mode, message: "실행 시간이 초과됐습니다. 공식 검색 결과는 계속 이용할 수 있습니다." }); }, ms);
  }
  private async release() {
    this.clearTimer();
    const old = this.worker;
    if (!old) return;
    if (this.phase === "ready") {
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 1000);
        this.disposed = () => { clearTimeout(timer); resolve(); };
        try { old.postMessage({ type: "dispose" }); } catch { this.disposed(); }
      });
    }
    old.terminate(); if (this.worker === old) this.worker = null;
    this.disposed = null;
  }
  async load(mode: "webgpu-q8" | "wasm-q8" = "webgpu-q8") {
    const epoch = ++this.epoch;
    await this.release();
    if (epoch !== this.epoch) return;
    this.mode = mode; this.state("loading");
    try {
      const worker = this.create(); this.worker = worker;
      worker.onmessage = ({ data }) => {
        if (worker !== this.worker) return;
        if (data.type === "disposed") { this.disposed?.(); return; }
        // Bound stalled downloads/initialization, not a healthy slow first download.
        if (this.phase === "loading" && data.type === "progress") this.timeout("load", 120_000);
        if (data.type === "ready" || data.type === "answer") { this.clearTimer(); this.state("ready"); }
        if (data.type === "error") { this.clearTimer(); worker.terminate(); this.worker = null; this.state("failed"); }
        this.emit(data);
      };
      worker.onerror = event => {
        if (this.worker !== worker) return;
        this.clearTimer(); worker.terminate(); this.worker = null; this.state("failed");
        this.emit({ type: "error", phase: "load", mode: this.mode, message: event.message || "Worker 실행에 실패했습니다." });
      };
      this.timeout("load", 120_000); worker.postMessage({ type: "load", mode });
    } catch (error) { this.clearTimer(); this.state("failed"); this.emit({ type: "error", phase: "load", mode, message: String(error) }); }
  }
  generate(question: string, chunks: Extract<WorkerRequest, { type: "generate-rag" }>["chunks"]) {
    if (this.phase !== "ready" || !this.worker) return false;
    this.state("generating"); this.timeout("generate-rag", 180_000);
    this.worker.postMessage({ type: "generate-rag", question, chunks }); return true;
  }
  cancel() {
    ++this.epoch; this.clearTimer(); this.disposed?.(); this.disposed = null;
    this.worker?.terminate(); this.worker = null; this.state("idle"); this.emit({ type: "cancelled" });
  }
  close() { ++this.epoch; return this.release(); }
}
export async function probeWebGPU(api?: { requestAdapter(): Promise<unknown> }): Promise<boolean> {
  try { return Boolean(api && await api.requestAdapter()); } catch { return false; }
}
