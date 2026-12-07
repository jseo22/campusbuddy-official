"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MODEL_ID, MODES, QUESTIONS, type Mode, type Result, type WorkerRequest, type WorkerResponse } from "./protocol";
import styles from "./test.module.css";

type GPU = { requestAdapter(): Promise<{ features: { has(name: string): boolean }; info?: { vendor?: string; architecture?: string } } | null> };
type FileProgress = { loaded: number; total: number; done: boolean };
const bytes = (n: number) => `${(n / 1048576).toFixed(1)} MiB`;
const seconds = (n: number | null) => n === null ? "—" : `${(n / 1000).toFixed(2)}초`;

export default function BrowserAITest() {
  const workerRef = useRef<Worker | null>(null);
  const mountedRef = useRef(true);
  const lifecycleRef = useRef(0);
  const disposeRef = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<Mode>("wasm-q8");
  const [actual, setActual] = useState<Mode | null>(null);
  const [gpu, setGpu] = useState({ checked: false, adapter: false, f16: false, message: "GPU 확인 중…" });
  const [phase, setPhase] = useState("idle");
  const [status, setStatus] = useState("실행 방식을 선택하고 모델을 불러오세요.");
  const [files, setFiles] = useState<Record<string, FileProgress>>({});
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loadMs, setLoadMs] = useState<number | null>(null);
  const [fileBytes, setFileBytes] = useState(0);
  const [ttftMs, setTtftMs] = useState<number | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [failures, setFailures] = useState<{ mode: Mode; message: string }[]>([]);
  const queue = useRef<string[]>([]);
  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    (async () => {
      try {
        const api = (navigator as unknown as { gpu?: GPU }).gpu;
        const adapter = await api?.requestAdapter();
        if (active) setGpu({ checked: true, adapter: !!adapter, f16: !!adapter?.features.has("shader-f16"), message: !api ? "navigator.gpu 없음" : !adapter ? "navigator.gpu 있음 · adapter 없음" : `adapter 있음 · shader-f16: ${adapter.features.has("shader-f16")} · ${adapter.info?.vendor || ""} ${adapter.info?.architecture || ""}` });
      } catch (e) { if (active) setGpu({ checked: true, adapter: false, f16: false, message: String(e) }); }
    })();
    return () => { active = false; mountedRef.current = false; lifecycleRef.current++; workerRef.current?.terminate(); workerRef.current = null; disposeRef.current?.(); disposeRef.current = null; };
  }, []);

  async function release() {
    const old = workerRef.current;
    if (!old) return;
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, 5000);
      disposeRef.current = () => { clearTimeout(timer); resolve(); };
      old.postMessage({ type: "dispose" } satisfies WorkerRequest);
    });
    disposeRef.current = null;
    old.terminate(); // Also releases a failed/partially-created session's worker realm.
    if (workerRef.current === old) workerRef.current = null;
  }

  function getWorker(target = actual || mode) {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(new URL("./model.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (workerRef.current !== worker) return;
      if (data.type === "disposed") disposeRef.current?.();
      else if (data.type === "status") setStatus(data.message);
      else if (data.type === "progress") setFiles(current => {
        const prior = current[data.file];
        return { ...current, [data.file]: data.done ? { loaded: prior?.total || prior?.loaded || 0, total: prior?.total || 0, done: true } : { loaded: data.loaded, total: data.total, done: false } };
      });
      else if (data.type === "ready") { setPhase("ready"); setActual(data.mode); setLoadMs(data.loadMs); setFileBytes(data.fileBytes); setStatus("모델 준비 완료"); }
      else if (data.type === "stream") { setAnswer(text => text + data.text); setTtftMs(data.ttftMs); }
      else if (data.type === "answer") {
        setAnswer(data.result.text); setTtftMs(data.result.ttftMs); setResults(rows => [...rows, data.result]);
        const next = queue.current.shift();
        if (next) { setQuestion(next); setAnswer(""); setTtftMs(null); worker.postMessage({ type: "generate", question: next } satisfies WorkerRequest); }
        else { setPhase("ready"); setStatus("답변 생성 완료 · 모델 재사용 가능"); }
      } else if (data.type === "error") {
        queue.current = []; setError(data.message); setPhase(data.phase === "generate" ? "ready" : "failed");
        if (data.mode) setFailures(rows => [...rows, { mode: data.mode!, message: data.message }]);
        setStatus("실행 실패 · 아래 오류를 확인하거나 WASM + Q8로 돌아가세요.");
      }
    };
    worker.onerror = event => { queue.current = []; const message = event.message || "Worker 실행 오류"; setError(message); setFailures(rows => [...rows, { mode: target, message }]); setPhase("failed"); worker.terminate(); workerRef.current = null; };
    workerRef.current = worker;
    return worker;
  }

  async function load(target = mode) {
    const lifecycle = ++lifecycleRef.current;
    setPhase("loading"); setError(""); setStatus("이전 모델 해제 후 로딩…");
    try {
      await release();
      if (!mountedRef.current || lifecycle !== lifecycleRef.current) return;
      setFiles({}); setLoadMs(null); setFileBytes(0); setActual(null); setAnswer(""); setTtftMs(null);
      setMode(target); getWorker(target).postMessage({ type: "load", mode: target } satisfies WorkerRequest);
    } catch (e) { setError(String(e)); setPhase("failed"); }
  }
  function start(text: string) {
    setQuestion(text); setAnswer(""); setError(""); setTtftMs(null); setPhase("generating"); setStatus("답변 스트리밍 중…");
    getWorker().postMessage({ type: "generate", question: text } satisfies WorkerRequest);
  }
  function generate(event: FormEvent) { event.preventDefault(); if (phase === "ready" && question.trim()) start(question); }
  function stop() {
    lifecycleRef.current++;
    queue.current = [];
    workerRef.current?.terminate(); workerRef.current = null;
    disposeRef.current?.(); disposeRef.current = null;
    setActual(null); setLoadMs(null); setFileBytes(0); setFiles({}); setTtftMs(null); setPhase("idle"); setStatus("실행 중단 · Worker 메모리를 해제했습니다. 모델을 다시 불러오세요.");
  }
  function exportResults() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ capturedAt: new Date().toISOString(), model: MODEL_ID, gpu, results, failures, note: "fileBytes includes cache reads; timing is a single run, not a controlled benchmark" }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "campusbuddy-browser-ai-results.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const busy = phase === "loading" || phase === "generating";
  const unsupported = MODES[mode].device === "webgpu" && (!gpu.checked || !gpu.adapter || (mode === "webgpu-q4f16" && !gpu.f16));
  return <main className={styles.page}>
    <Link className={styles.back} href="/">← CampusBuddy 홈</Link>
    <p className={styles.kicker}>INDEPENDENT BROWSER EXPERIMENT</p><h1>브라우저 AI 성능 비교</h1>
    <p className={styles.intro}>CPU 또는 WebGPU에서 직접 실행합니다. 질문은 AI 서버로 전송하지 않습니다. 최초 모델·런타임 다운로드에는 인터넷이 필요합니다.</p>
    <dl className={styles.settings}><div><dt>모델</dt><dd>{MODEL_ID}</dd></div><div><dt>생성 설정</dt><dd>Transformers.js 4.3.2 · Chat Template · max_new_tokens: 64 · do_sample: false</dd></div><div><dt>GPU 확인</dt><dd>{gpu.message}</dd></div><div><dt>실제 실행</dt><dd>{actual ? MODES[actual].label : "모델 미로딩"}</dd></div></dl>
    <section className={styles.panel} aria-label="모델 불러오기"><h2>1. 실행 방식 선택</h2>
      <label htmlFor="execution-mode">실행 방식 </label><select id="execution-mode" value={mode} disabled={busy} onChange={e => setMode(e.target.value as Mode)}>{Object.entries(MODES).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select>
      <p>선택 변경 후 불러오기를 누르면 이전 모델을 dispose하고 Worker를 종료한 뒤 새 Worker로 교체합니다. 캐시는 유지합니다. 실행 실패를 다른 방식의 성공으로 기록하지 않습니다.</p>
      {unsupported && <p role="alert">선택한 WebGPU 환경을 사용할 수 없습니다. {mode === "webgpu-q4f16" ? "adapter 및 shader-f16이 필요합니다." : "실제 GPU adapter가 필요합니다."}</p>}
      <button onClick={() => void load()} disabled={busy || unsupported}>선택한 모델 불러오기</button>{" "}<button onClick={() => void load("wasm-q8")} disabled={busy}>WASM + Q8로 돌아가기</button>
      {busy && <> <button onClick={stop}>실행 중단 및 메모리 해제</button></>}
      <p role="status" className={styles.status}>{status}</p>
      {loadMs !== null && <p className={styles.timing}>로딩 {seconds(loadMs)} · 모델 관련 파일 {bytes(fileBytes)}</p>}
      <p className={styles.note}>용량은 진행 이벤트의 파일 바이트 합계이며 캐시 읽기도 포함합니다. 실제 네트워크 전송량·런타임 파일 크기가 아닙니다. 로딩 시간은 다운로드/캐시 읽기와 초기화를 포함합니다.</p>
      <ul className={styles.files}>{Object.entries(files).map(([name, f]) => <li key={name}><div><span>{name}</span><strong>{f.done ? "완료" : f.total ? `${Math.min(100, f.loaded / f.total * 100).toFixed(1)}%` : "다운로드 중"}</strong></div><progress aria-label={`${name} 다운로드 진행률`} max={f.total || 1} value={f.done ? f.total || 1 : f.total ? f.loaded : undefined}/><small>{bytes(f.loaded)} / {bytes(f.total)}</small></li>)}</ul>
    </section>
    <section className={styles.panel} aria-label="질문 및 답변"><h2>2. 스트리밍 및 질문 비교</h2>
      <form onSubmit={generate}><label htmlFor="browser-question">테스트 질문</label><textarea id="browser-question" value={question} onChange={e => setQuestion(e.target.value)} disabled={phase !== "ready"} maxLength={500} rows={3}/><button disabled={phase !== "ready" || !question.trim()}>답변 생성</button></form>
      <button disabled={phase !== "ready"} onClick={() => { queue.current = QUESTIONS.slice(1); start(QUESTIONS[0]); }}>5개 테스트 질문 실행</button>
      <p className={styles.timing}>TTFT: {seconds(ttftMs)}</p><p className={styles.note}>TTFT는 프롬프트 처리 시작부터 첫 생성 토큰 콜백까지입니다. 텍스트 스트림은 단어 단위로 지연될 수 있습니다. 모델 로딩은 제외합니다.</p>
      {answer && <div className={styles.answer} aria-label="AI 답변" aria-live="polite">{answer}</div>}
      {error && <div role="alert" className={styles.error}><strong>실행 오류</strong><p>{error}</p></div>}
    </section>
    <section className={styles.panel} aria-label="성능 비교 기록"><h2>3. 이 페이지의 실측 기록</h2><p>자동 정확도 판정은 하지 않습니다. 정답 기준: 서울 / 2 / 12월 20일 / 가능 / 불가. 각 답변을 기준과 직접 비교하세요. 페이지를 새로고침하면 기록은 초기화됩니다.</p>
      <button onClick={exportResults} disabled={!results.length && !failures.length}>측정 기록 JSON 저장</button>
      <div className={styles.tableWrap}><table><caption>실행 방식별 성능과 실제 답변 (단일 실행, 캐시 상태 통제 안 됨)</caption><thead><tr><th>실행 방식</th><th>파일 용량</th><th>로딩</th><th>TTFT</th><th>전체 생성</th><th>질문 / 실제 답변</th></tr></thead><tbody>{results.map((r, i) => <tr key={i}><td>{MODES[r.mode].label}</td><td>{bytes(r.fileBytes)}</td><td>{seconds(r.loadMs)}</td><td>{seconds(r.ttftMs)}</td><td>{seconds(r.elapsedMs)}</td><td>{r.question}<hr/>{r.text || "(빈 답변)"}</td></tr>)}</tbody></table></div>
      {failures.map((f, i) => <p key={i} className={styles.error}>{MODES[f.mode].label} 실패: {f.message}</p>)}
    </section>
    <footer className={styles.license}>소형 모델 실행 실험이며 공식 문서 검색/RAG가 아닙니다. <a href="https://ai.google.dev/gemma/terms">Gemma 이용 조건</a> · <a href="https://ai.google.dev/gemma/prohibited_use_policy">사용 제한</a> · <a href={`https://huggingface.co/${MODEL_ID}`}>원본 모델 카드·라이선스</a>. 모델 파일은 재배포하지 않습니다.</footer>
  </main>;
}
