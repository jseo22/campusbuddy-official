"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MODEL_ID, type WorkerRequest, type WorkerResponse } from "./protocol";
import styles from "./test.module.css";

type FileProgress = { loaded: number; total: number; done: boolean };
const bytes = (value: number) => `${(value / 1024 / 1024).toFixed(1)} MiB`;

export default function BrowserAITest() {
  const workerRef = useRef<Worker | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "ready" | "generating" | "failed">("idle");
  const [status, setStatus] = useState("모델 불러오기를 누르면 브라우저로 다운로드합니다.");
  const [files, setFiles] = useState<Record<string, FileProgress>>({});
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loadMs, setLoadMs] = useState<number | null>(null);
  const [responseMs, setResponseMs] = useState<number | null>(null);

  useEffect(() => () => { workerRef.current?.terminate(); workerRef.current = null; }, []);

  function getWorker() {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(new URL("./model.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.type === "status") setStatus(data.message);
      else if (data.type === "progress") setFiles(current => {
        const prior = current[data.file];
        return { ...current, [data.file]: data.done ? { loaded: prior?.total || prior?.loaded || 0, total: prior?.total || 0, done: true } : { loaded: data.loaded, total: data.total, done: false } };
      });
      else if (data.type === "ready") { setPhase("ready"); setLoadMs(data.loadMs); setStatus("모델 로딩 완료 · 질문을 입력할 수 있어요."); }
      else if (data.type === "answer") { setPhase("ready"); setAnswer(data.text || "생성된 텍스트가 비어 있습니다."); setResponseMs(data.elapsedMs); setStatus("답변 생성 완료 · 같은 모델을 다음 질문에도 재사용합니다."); }
      else if (data.type === "error") { setError(data.message); setPhase(data.phase === "load" ? "failed" : "ready"); setStatus(data.phase === "load" ? "모델을 불러오지 못했습니다. 다시 시도할 수 있어요." : "생성에 실패했습니다. 모델은 유지됩니다."); }
    };
    worker.onerror = event => {
      setError(event.message || "브라우저 Worker를 실행하지 못했습니다.");
      setPhase("failed"); setStatus("실행 환경 오류 · 모델을 다시 불러와 주세요.");
      worker.terminate(); workerRef.current = null;
    };
    workerRef.current = worker;
    return worker;
  }

  function send(message: WorkerRequest) {
    try { getWorker().postMessage(message); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); setPhase("failed"); }
  }

  function load() {
    setError(""); setFiles({}); setPhase("loading"); setStatus("모델 다운로드 요청 중…");
    send({ type: "load" });
  }

  function generate(event: FormEvent) {
    event.preventDefault();
    if (phase !== "ready" || !question.trim()) return;
    setError(""); setAnswer(""); setResponseMs(null); setPhase("generating"); setStatus("WASM으로 답변 생성 중…");
    send({ type: "generate", question });
  }

  const busy = phase === "loading" || phase === "generating";
  return <main className={styles.page}>
    <a className={styles.back} href="/">← CampusBuddy 홈</a>
    <p className={styles.kicker}>INDEPENDENT BROWSER EXPERIMENT</p>
    <h1>브라우저 AI 실행 테스트</h1>
    <p className={styles.intro}>서버 AI와 연결하지 않은 독립 테스트입니다. 모델을 다운로드한 뒤 이 브라우저의 CPU에서 실행합니다. 질문은 AI 서버로 전송하지 않습니다. 초기 모델·실행 파일 다운로드에는 인터넷이 필요합니다.</p>
    <dl className={styles.settings}><div><dt>모델</dt><dd>{MODEL_ID}</dd></div><div><dt>라이브러리</dt><dd>@huggingface/transformers 4.3.2</dd></div><div><dt>실행 설정</dt><dd>device: wasm · dtype: q8 · max_new_tokens: 64 · do_sample: false</dd></div></dl>
    <section className={styles.panel} aria-label="모델 불러오기">
      <h2>1. 모델 준비</h2>
      <p>최초 다운로드는 수백 MB의 데이터와 추가 메모리를 사용할 수 있어요. 다운로드된 파일은 브라우저 캐시에 저장될 수 있습니다. 로딩 이후 같은 페이지의 질문은 하나의 모델을 재사용합니다.</p>
      <button onClick={load} disabled={busy || phase === "ready"}>{phase === "loading" ? "모델 불러오는 중…" : phase === "ready" || phase === "generating" ? "모델 준비 완료" : phase === "failed" ? "모델 다시 불러오기" : "모델 불러오기"}</button>
      <p role="status" className={styles.status}>{status}</p>
      {loadMs !== null && <p className={styles.timing}>모델 준비 시간: {(loadMs / 1000).toFixed(2)}초</p>}
      <ul className={styles.files}>{Object.entries(files).map(([name, f]) => <li key={name}><div><span>{name}</span><strong>{f.done ? "완료" : f.total > 0 ? `${Math.min(100, f.loaded / f.total * 100).toFixed(1)}%` : "다운로드 중"}</strong></div><progress aria-label={`${name} 다운로드 진행률`} max={f.total || 1} value={f.done ? f.total || 1 : f.total ? f.loaded : undefined} /><small>{bytes(f.loaded)}{f.total > 0 ? ` / ${bytes(f.total)}` : " · 전체 용량 확인 중"}</small></li>)}</ul>
      {phase === "loading" && <p className={styles.note}>파일 다운로드가 끝나도 WASM 모델 초기화에 시간이 더 걸릴 수 있어요.</p>}
    </section>
    <section className={styles.panel} aria-label="질문 및 답변">
      <h2>2. 질문하기</h2>
      <form onSubmit={generate}><label htmlFor="browser-question">테스트 질문</label><textarea id="browser-question" value={question} onChange={e => setQuestion(e.target.value)} disabled={phase !== "ready"} maxLength={500} rows={3} placeholder="예: Explain what a university is in one sentence." /><button type="submit" disabled={phase !== "ready" || !question.trim()}>{phase === "generating" ? "답변 생성 중…" : "답변 생성"}</button></form>
      <p className={styles.note}>매 질문은 독립된 대화입니다. 이 소형 모델의 답변은 공식 학사 정보나 RAG 검색 결과가 아닙니다.</p>
      {responseMs !== null && <p className={styles.timing}>응답 시간: {(responseMs / 1000).toFixed(2)}초 <small>Chat Template 적용부터 생성·디코딩까지 · 모델 다운로드 제외</small></p>}
      {answer && <div className={styles.answer} aria-label="AI 답변" aria-live="polite">{answer}</div>}
      {error && <div role="alert" className={styles.error}><strong>다운로드 또는 실행 오류</strong><p>{error}</p><p>인터넷 연결, 브라우저 메모리, 모델 파일 접근 권한을 확인하세요. 인증이 필요해도 토큰을 코드에 넣지 않습니다.</p></div>}
    </section>
    <footer className={styles.license}>Gemma 모델은 <a href="https://ai.google.dev/gemma/terms" target="_blank" rel="noreferrer">Gemma 이용 조건</a> 및 <a href="https://ai.google.dev/gemma/prohibited_use_policy" target="_blank" rel="noreferrer">사용 제한</a>의 적용을 받습니다. <a href={`https://huggingface.co/${MODEL_ID}`} target="_blank" rel="noreferrer">원본 모델 카드·라이선스</a>를 확인하세요. 모델 파일과 사용 조건을 변경하거나 프로젝트에 재배포하지 않습니다.</footer>
  </main>;
}
