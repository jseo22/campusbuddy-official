"use client";
import { useEffect, useRef, useState } from "react";
import { BrowserModel, probeWebGPU, type ModelPhase, type WorkerPort } from "@/lib/browser-ai/client";
import { MODES, type Result } from "@/lib/browser-ai/protocol";
import { browserEvidence, validateBrowserAnswer, type BrowserEvidence, type CheckedBrowserAnswer } from "@/lib/browser-rag";
import type { SearchAnswer } from "@/lib/ai-contract";
import styles from "./browser-assistant.module.css";

type FileProgress = { loaded: number; total: number; done: boolean };
const sec = (n: number | null) => n === null ? "—" : `${(n / 1000).toFixed(2)}초`;
export function BrowserAssistant({ question, result }: { question: string; result: SearchAnswer | null }) {
  const modelRef = useRef<BrowserModel | null>(null);
  const alive = useRef(false);
  const context = useRef<{ result: SearchAnswer; chunks: BrowserEvidence[] } | null>(null);
  const last = useRef<SearchAnswer | null>(null);
  const [phase, setPhase] = useState<ModelPhase>("idle");
  const [enabled, setEnabled] = useState(false);
  const [gpu, setGpu] = useState<boolean | null>(null);
  const [mode, setMode] = useState<"webgpu-q8" | "wasm-q8">("webgpu-q8");
  const [status, setStatus] = useState("AI를 켜지 않아도 공식 자료 검색과 플래너를 사용할 수 있어요.");
  const [files, setFiles] = useState<Record<string, FileProgress>>({});
  const [draft, setDraft] = useState("");
  const [checked, setChecked] = useState<CheckedBrowserAnswer | null>(null);
  const [checkedFor, setCheckedFor] = useState<SearchAnswer | null>(null);
  const [metrics, setMetrics] = useState<Result | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    alive.current = true;
    const model = new BrowserModel(() => new Worker(new URL("../lib/browser-ai/model.worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerPort, event => {
      if (!alive.current) return;
      if (event.type === "state") {
        setPhase(event.phase);
        if (event.phase === "generating") { setDraft(""); setError(""); setMetrics(null); setChecked(null); setStatus("공식 자료 기반 AI 초안 생성 중…"); }
      }
      else if (event.type === "status") setStatus(event.message);
      else if (event.type === "progress") setFiles(current => ({ ...current, [event.file]: event.done ? { loaded: current[event.file]?.total || current[event.file]?.loaded || 0, total: current[event.file]?.total || 0, done: true } : { loaded: event.loaded, total: event.total, done: false } }));
      else if (event.type === "ready") setStatus("모델 준비 완료 · 관련 공식 자료로 AI 안내를 만들 수 있어요.");
      else if (event.type === "stream") setDraft(text => text + event.text);
      else if (event.type === "answer") {
        const snapshot = context.current;
        const validated = snapshot ? validateBrowserAnswer(event.result.text, snapshot.chunks, event.result.question) : null;
        setDraft(""); setMetrics(event.result); setChecked(validated); setCheckedFor(snapshot?.result || null);
        setStatus(validated ? "원문 문장·숫자·출처 대조를 통과했습니다. 적용 맥락은 원문에서 확인하세요." : "AI 초안을 원문과 대조하지 못해 폐기했습니다. 아래 공식 검색 결과를 확인하세요.");
      } else if (event.type === "error") { setDraft(""); setChecked(null); setError(event.message); setStatus("AI 실행 실패 · 공식 자료 검색은 계속 사용할 수 있어요."); }
      else if (event.type === "cancelled") { setDraft(""); setStatus("AI 실행을 취소하고 모델 메모리를 해제했어요. 공식 검색 결과는 유지됩니다."); }
    });
    modelRef.current = model;
    const api = (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    void probeWebGPU(api).then(value => { if (alive.current) setGpu(value); });
    return () => { alive.current = false; void model.close(); if (modelRef.current === model) modelRef.current = null; };
  }, []);
  useEffect(() => {
    if (modelRef.current?.phase === "generating") modelRef.current.cancel();
    context.current = null; last.current = null;
  }, [result, question]);
  useEffect(() => {
    if (!enabled || phase !== "ready" || !result || last.current === result) return;
    const chunks = browserEvidence(result, question);
    last.current = result;
    if (!chunks.length) return;
    context.current = { result, chunks };
    modelRef.current?.generate(question, chunks);
  }, [enabled, phase, result, question]);
  function load(target: "webgpu-q8" | "wasm-q8") {
    setEnabled(true); setMode(target); setFiles({}); setError(""); setChecked(null); setDraft(""); setMetrics(null); setStatus("모델을 준비하고 있습니다…"); last.current = null;
    void modelRef.current?.load(target);
  }
  function cancel() { last.current = result; modelRef.current?.cancel(); }
  const busy = phase === "loading" || phase === "generating";
  return <section className={styles.panel} aria-label="브라우저 AI 안내">
    <div className={styles.heading}><strong>선택형 브라우저 AI · 베타</strong><span>{MODES[mode].label}</span></div>
    <p>공식 자료를 먼저 검색하고, AI는 관련 원문 문장을 골라 안내합니다. 개인 신청 자격은 판단하지 않아요. 활성화하면 모델 관련 파일 약 539MiB를 내려받을 수 있으며 캐시가 유지되면 재사용합니다.</p>
    <div className={styles.actions}>
      <button className="text-button" disabled={busy || gpu !== true || (enabled && phase === "ready" && mode === "webgpu-q8")} onClick={() => load("webgpu-q8")}>브라우저 AI 켜기 (WebGPU)</button>
      <button className="text-button" disabled={busy || (enabled && phase === "ready" && mode === "wasm-q8")} onClick={() => load("wasm-q8")}>CPU 대체 사용 (WASM·Q8)</button>
      {(enabled || busy) && <button className="text-button" onClick={() => { cancel(); setEnabled(false); }}>AI 끄기·메모리 해제</button>}
      {busy && <button className="text-button" onClick={cancel}>AI 실행 취소</button>}
    </div>
    <p className={styles.note}>GPU adapter: {gpu === null ? "확인 중" : gpu ? "사용 가능" : "사용 불가 · WASM 대체 가능"}. WASM은 답변에 수십 초~수분이 걸릴 수 있어요. 모델을 받지 않아도 기본 검색은 동작합니다.</p>
    <p role="status">{enabled && result && !browserEvidence(result).length ? result.retrieval?.message || "질문에 답할 공식 근거가 없어 AI를 호출하지 않습니다." : status}</p>
    {phase === "loading" && <ul className={styles.files}>{Object.entries(files).map(([name, file]) => <li key={name}><span>{name} · {file.done ? "완료" : file.total ? `${(file.loaded / file.total * 100).toFixed(0)}%` : "준비 중"}</span><progress aria-label={`${name} 다운로드`} max={file.total || 1} value={file.done ? file.total || 1 : file.total ? file.loaded : undefined}/></li>)}</ul>}
    {phase === "generating" && <div className={styles.draft}><strong>AI 초안 · 검증 전</strong><p aria-live="polite">{draft || "첫 토큰을 기다리는 중…"}</p><small>관련 문장 ID를 선택하는 중입니다. 완료 후 원문 문장과 출처를 조립하며, 확인하지 못한 초안은 폐기합니다.</small></div>}
    {checked && checkedFor === result && <div className={styles.answer} aria-label="원문 대조를 통과한 AI 안내"><strong>공식 원문 문장으로 구성한 AI 안내</strong>{checked.lines.map((line, i) => <article key={i}><p>{line.text}</p><a href={line.url} target="_blank" rel="noreferrer">{line.title} · {line.heading} · 원문 ↗</a><small>자료 수집: {new Date(line.fetchedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</small></article>)}<p>원문 일치는 질문 적합성·최신성·모든 예외 조건의 확인을 보장하지 않습니다. 일반 안내이며 해당 학기 공지를 확인하세요.</p></div>}
    {metrics && checkedFor === result && <p className={styles.note}>실제 실행: {MODES[metrics.mode].label} · 로딩 {sec(metrics.loadMs)} · TTFT {sec(metrics.ttftMs)} · 생성 {sec(metrics.elapsedMs)} · 입력 {metrics.inputTokens ?? "—"}토큰</p>}
    {error && <p role="alert" className={styles.error}>{error} WebGPU가 실패하면 CPU 대체 사용을 선택할 수 있어요.</p>}
    <p className={styles.note}><a href="https://ai.google.dev/gemma/terms">Gemma 이용 조건</a> · <a href="https://ai.google.dev/gemma/prohibited_use_policy">사용 제한</a>. 질문과 근거는 브라우저 모델에서 처리하며 유료 AI API를 호출하지 않습니다.</p>
  </section>;
}
