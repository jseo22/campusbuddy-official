"use client";
import { useEffect, useRef, useState } from "react";
import { BrowserModel, probeWebGPU, type ModelPhase, type WorkerPort } from "@/lib/browser-ai/client";
import { MODES, type Result } from "@/lib/browser-ai/protocol";
import { browserEvidence, validateBrowserAnswer, type BrowserEvidence, type CheckedBrowserAnswer } from "@/lib/browser-rag";
import type { SearchAnswer } from "@/lib/ai-contract";
import "./browser-assistant.css";
import {ExecutionPolicy} from "@/lib/browser-ai/execution-policy";

type FileProgress = { loaded: number; total: number; done: boolean };
const sec = (n: number | null) => n === null ? "—" : `${(n / 1000).toFixed(2)}초`;
export function BrowserAssistant({ question, result }: { question: string; result: SearchAnswer | null }) {
  const modelRef = useRef<BrowserModel | null>(null);
  const alive = useRef(false);
  const execution=useRef(new ExecutionPolicy());
  const [confirm,setConfirm]=useState(false);
  const [automatic,setAutomatic]=useState(true);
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
      } else if (event.type === "error") { setDraft(""); setChecked(null); setError(event.message); setStatus("AI를 실행하지 못했어요. 공식 검색 결과는 그대로 이용할 수 있어요."); const fallback=execution.current.failed(event.mode??""); if(fallback)queueMicrotask(()=>{if(alive.current&&execution.current.active)load(fallback);}); }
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
  function cancel() { execution.current.cancel(); last.current = result; modelRef.current?.cancel(); }
  const busy = phase === "loading" || phase === "generating";
  const loaded=Object.values(files).reduce((n,f)=>n+f.loaded,0);
  const total=Object.values(files).reduce((n,f)=>n+f.total,0);
  const message=!enabled?'필요할 때 AI가 관련 공식 문장을 찾아드려요.':phase==='loading'?'AI를 준비하고 있어요.':phase==='generating'?'공식 자료에서 답변을 확인하고 있어요.':phase==='failed'?'AI를 실행하지 못했어요. 기본 검색을 이용해 주세요.':checked&&checkedFor===result?'공식 자료에서 찾은 안내예요.':phase==='ready'?'AI가 준비됐어요.': 'AI 실행을 멈췄어요.';
  function start(){setConfirm(false);load(execution.current.begin(automatic,gpu,mode));}
  return <section className="browser-assistant" aria-label="브라우저 AI 안내"><div className="ai-toolbar"><strong>AI로 확인하기</strong>{!busy&&<button className="text-button" onClick={()=>enabled?start():setConfirm(true)}>{enabled?'다시 확인':'AI 사용'}</button>}{busy&&<button className="text-button" onClick={cancel}>AI 실행 취소</button>}{enabled&&<button className="text-button" onClick={()=>{cancel();setEnabled(false);}}>AI 끄기</button>}</div><p role="status">{message}</p>
  {confirm&&<div className="ai-consent"><p>처음에는 약 540MB를 다운로드해요. 기기에 따라 답변에 수십 초 이상 걸릴 수 있어요. 다운로드한 모델은 다음에도 재사용해요.</p><button className="primary" disabled={automatic&&gpu===null} onClick={start}>다운로드하고 시작</button> <button className="text-button" onClick={()=>setConfirm(false)}>취소</button></div>}
  {phase==='loading'&&<div><progress aria-label="AI 준비 진행률" max={total||1} value={total?loaded:undefined}/><span>{total?Math.min(100,Math.round(loaded/total*100))+'%':'다운로드 준비 중'}</span></div>}
  {checked&&checkedFor===result&&<div className="ai-checked" aria-label="원문 대조를 통과한 AI 안내">{checked.lines.map((line,i)=><article key={i}><p>{line.text}</p><a href={line.url} target="_blank" rel="noreferrer">공식 출처 ↗</a></article>)}</div>}
  {error&&phase==='failed'&&<p role="alert">AI를 사용할 수 없어 공식 검색 결과로 안내해요. 다시 시도하거나 고급 설정에서 실행 방식을 바꿔 주세요.</p>}
  <details><summary>고급 설정</summary><label>실행 방식 <select disabled={busy} value={automatic?'auto':mode} onChange={e=>{setAutomatic(e.target.value==='auto');if(e.target.value!=='auto')setMode(e.target.value as 'webgpu-q8'|'wasm-q8');}}><option value="auto">자동 선택</option><option value="webgpu-q8" disabled={gpu!==true}>WebGPU · Q8</option><option value="wasm-q8">WASM · Q8</option></select></label><p>GPU adapter: {gpu===null?'확인 중':gpu?'사용 가능':'미지원'}. 자동 선택은 GPU 실패 시 CPU로 다시 시도해요. CPU 실행은 수분이 걸릴 수 있어요.</p><p>{status}</p>{phase==='generating'&&<p>검증 전 선택 결과: {draft||'생성 중'}</p>}{metrics&&checkedFor===result&&<p>{MODES[metrics.mode].label} · 로딩 {sec(metrics.loadMs)} · 첫 응답 {sec(metrics.ttftMs)} · 생성 {sec(metrics.elapsedMs)}</p>}{error&&<p>{error}</p>}<ul>{Object.entries(files).map(([name,file])=><li key={name}>{name}: {file.done?'완료':file.total?Math.round(file.loaded/file.total*100)+'%':'준비 중'}</li>)}</ul><p>AI는 원문 문장을 선택해요. 원문 일치만으로 모든 조건과 최신성을 보장하지는 않아요. 질문과 공식 근거는 이 기기에서 처리해요.</p><p><a href="https://ai.google.dev/gemma/terms">Gemma 이용 조건</a> · <a href="https://ai.google.dev/gemma/prohibited_use_policy">사용 제한</a></p></details></section>;
}
