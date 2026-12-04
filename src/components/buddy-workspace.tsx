"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { findTopic, topics, type Topic } from "@/lib/topics";

import { PlannerCalendar, validDate, type Task } from "@/components/planner-calendar";
import { SearchAnswerView } from "@/components/search-answer";
import type { SearchAnswer } from "@/lib/ai-contract";
type Answer = { question: string; topic?: Topic };
const storageKey = "campusbuddy.official.tasks.v1";

export function BuddyWorkspace() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"assistant" | "planner">("assistant");
  const [storageError, setStorageError] = useState(false);
  const [campus, setCampus] = useState("아직 선택하지 않음");
  const [searchMode, setSearchMode] = useState("documents");
  const [generationReady, setGenerationReady] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<SearchAnswer | null>(null);
  const [searchError, setSearchError] = useState("");
  const requestRef = useRef<AbortController | null>(null);
  const answerRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/chat").then(response => response.json()).then(data => { setConfigured(data.configured === true); setSearchMode(data.mode || "documents"); setGenerationReady(data.generationReady === true); }).catch(() => setConfigured(false));
    return () => requestRef.current?.abort();
  }, []);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) setTasks(saved.filter((t): t is Task => !!t && typeof t === "object" && typeof t.id === "string" && typeof t.title === "string" && typeof t.done === "boolean" && typeof t.topic === "string").map(t => {
        const startDate = validDate(t.startDate) ? t.startDate : undefined;
        const endDate = validDate(t.endDate) ? t.endDate : undefined;
        return { ...t, startDate, endDate: startDate && endDate && startDate > endDate ? undefined : endDate };
      }));
    } catch { setStorageError(true); }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(tasks)); }
    catch { setStorageError(true); }
  }, [tasks, ready]);

  async function ask(text: string, summarize = false) {
    const clean = text.trim();
    if (!clean) return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setAnswer({ question: clean, topic: findTopic(clean) });
    setLoading(true); setSearchResult(null); setSearchError("");
    setQuestion(""); setNotice(""); setTab("assistant");
    requestAnimationFrame(() => answerRef.current?.focus());
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: clean, campus, action: summarize ? "summarize" : "auto" }), signal: controller.signal });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) { setSearchError(data.message || "검색에 실패했어요. 다시 시도해 주세요."); return; }
      setSearchResult(data as SearchAnswer);
    } catch {
      if (!controller.signal.aborted) setSearchError("검색 서버에 연결하지 못했어요. 다시 시도해 주세요.");
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }

  function submit(event: FormEvent) { event.preventDefault(); ask(question); }

  function saveTopic(topic: Topic) {
    setTasks(current => [...current, ...topic.tasks.map((title, i) => ({ id: `${topic.id}-${i}`, title, done: false, topic: topic.title })).filter(item => !current.some(t => t.id === item.id))]);
    setNotice("준비 목록을 내 플래너에 추가했어요. 위쪽 ‘내 플래너’에서 확인하세요.");
  }

  const completed = tasks.filter(t => t.done).length;
  return (
    <div className="app-shell">
      <header className="header">
        <a className="brand" href="/" aria-label="CampusBuddy 홈"><span className="brand-icon">b<span>✦</span></span>CampusBuddy<span className="beta">개발 중</span></a>
        <nav aria-label="주 메뉴">
          <button className={tab === "assistant" ? "nav-active" : ""} onClick={() => setTab("assistant")}>버디에게 질문</button>
          <button className={tab === "planner" ? "nav-active" : ""} onClick={() => setTab("planner")}>내 플래너{tasks.length > 0 && <span className="nav-count">{tasks.length - completed}</span>}</button>
        </nav>
        <span className="campus"><span />연세대학교 학생을 위한 공간</span>
      </header>

      <main id="main">
        {tab === "assistant" ? <>
          <section className="hero">
            <p className="eyebrow"><span /> YONSEI, MEET YOUR BUDDY</p>
            <h1>학교생활의 복잡한 일,<br /><span>다음 한 걸음은 가볍게.</span></h1>
            <p className="intro">어디서 찾아야 할지 막막했던 학사 정보.<br className="mobile-break" /> 질문하고, 확인하고, 준비할 일까지 한곳에서.</p>
            <form className="question-box" onSubmit={submit}>
              <label className="sr-only" htmlFor="question">궁금한 학교 행정 질문</label>
              <textarea id="question" ref={inputRef} value={question} onChange={e => setQuestion(e.target.value)} placeholder="지금, 어떤 도움이 필요한가요?" maxLength={1000} rows={2} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(question); } }} />
              <div className="composer-bottom"><label className="campus-select">캠퍼스<select value={campus} onChange={event => setCampus(event.target.value)}><option>아직 선택하지 않음</option><option>신촌·국제</option><option>미래</option></select></label><button className="send" type="submit" disabled={!question.trim()} aria-label="질문 보내기">↑</button></div>
            </form>
            <p className="availability">{configured === null ? "연결 상태 확인 중…" : configured ? "공식 자료 검색 · 신촌·국제 학부 휴학·복학 안내부터 제공해요." : "검색 서버 연결을 확인해 주세요."}<br />{searchMode === "ollama" ? generationReady ? "로컬 AI 연결됨 · 질문 원문과 개인 프로필은 모델에 전달하지 않아요." : "로컬 AI 연결 대기 · 공식 원문 검색은 계속 사용할 수 있어요." : searchMode === "documents" ? "무료 문서 검색 모드 · 질문을 외부 AI로 보내지 않아요." : "상용 AI는 명시적으로 허용한 경우에만 공개 주제로 호출해요."}</p>
          </section>

          {answer && <section className="answer-panel" ref={answerRef} tabIndex={-1} aria-label="질문에 따른 준비 안내">
            <p className="section-kicker">YOUR NEXT STEP</p><h2>{answer.question}</h2>
            {loading && <div className="search-loading" role="status"><span className="search-spinner" />공식 자료에서 관련 내용을 찾고 있어요.</div>}
            {searchError && <div className="search-error" role="alert"><p>{searchError}</p><button className="text-button" onClick={() => ask(answer.question)}>다시 검색하기 →</button></div>}
            {searchResult && <SearchAnswerView result={searchResult} />}
            {!loading && searchResult?.mode === "documents" && searchResult.status === "answered" && searchMode !== "documents" && <button className="text-button" onClick={() => ask(answer.question, true)}>이 자료를 AI로 정리하기 →</button>}
            {!loading && <><div className="answer-label">별도로 사용할 수 있는 일반 준비 목록 · AI 검색 결과와 다를 수 있어요</div>
            {answer.topic ? <><p>먼저 아래 내용을 확인해 보세요. 실제 신청 자격·서류·마감일은 해당 학기의 공식 안내에서 확인해야 해요.</p><ol className="steps">{answer.topic.tasks.map(task => <li key={task}>{task}</li>)}</ol><p className="source-note">이 목록은 준비를 돕기 위한 안내이며, 연세대학교 공식 규정이나 자격 판정 결과가 아닙니다. 확인하지 않은 날짜는 일정으로 만들지 않아요.</p><div className="answer-actions"><button className="primary" disabled={!ready} onClick={() => saveTopic(answer.topic!)}>내 플래너에 준비 목록 추가 +</button><a href="https://www.yonsei.ac.kr/" target="_blank" rel="noreferrer">연세대학교 홈페이지 ↗</a></div></> : <><p>이 질문에 맞는 일반 준비 목록은 아직 없어요. 위의 검색 결과를 참고하거나 휴학·복학, 장학금, 교환학생, 졸업 준비 주제를 선택해 주세요.</p><button className="text-button" onClick={() => { inputRef.current?.focus(); }}>다른 질문 입력하기 →</button></>}
            </>}<p className="success" role="status">{notice}</p>
          </section>}

          <section className="topics-section" aria-labelledby="topics-heading"><div className="section-heading"><div><p className="section-kicker">START WITH WHAT MATTERS</p><h2 id="topics-heading">무엇부터 시작할까요?</h2></div><span>궁금한 주제를 눌러 바로 시작해요</span></div><div className="topic-grid">{topics.map((topic, i) => <button className="topic-card" key={topic.id} onClick={() => ask(topic.question)}><span className={`topic-icon icon-${i}`}>{topic.icon}</span><h3>{topic.title}</h3><p>{topic.description}</p><span className="card-link">준비할 내용 확인하기 <span>↗</span></span></button>)}</div></section>
          <section className="journey"><div className="journey-mark">✳</div><div><h2>질문에서 끝나지 않도록.</h2><p>확인한 정보는 해야 할 일로, 준비한 일은 완료로.<br />버디가 여러분의 다음 행동을 함께 정리해요.</p></div><div className="journey-steps"><span>01 질문하기</span><i>→</i><span>02 정보 확인</span><i>→</i><span>03 준비하기</span></div></section>
        </> : <section className="planner-section planner-with-calendar"><p className="section-kicker">MY NEXT STEPS</p><h1>해야 할 일과 준비 기간,<br /><span>한눈에 가볍게.</span></h1><p className="intro">할 일마다 시작일과 마감일을 정하고, 캘린더에서 준비 기간을 확인하세요.</p><div className="planner-summary"><strong>{completed} / {tasks.length}</strong><span>준비 완료</span><progress value={completed} max={tasks.length || 1} /></div>{!ready ? <p role="status">저장한 목록을 불러오는 중이에요.</p> : <><PlannerCalendar tasks={tasks} onChange={setTasks} />{!tasks.length && <div className="calendar-empty-action"><button className="primary" onClick={() => { setTab("assistant"); requestAnimationFrame(() => inputRef.current?.focus()); }}>첫 준비 목록 만들기 →</button></div>}</>}<p className="source-note">내가 설정한 일정은 이 브라우저에 저장돼요. 다른 기기와 자동으로 동기화되지는 않아요.</p></section>}

        {storageError && <p className="storage-warning" role="alert">브라우저 저장소를 사용할 수 없어 새로고침 후 목록이 유지되지 않을 수 있어요.</p>}
      </main>
      <footer><a className="footer-brand" href="/">CampusBuddy</a><p>연세대 학생의 학교생활을 조금 더 가볍게.</p><span>연세대학교 공식 서비스가 아닙니다.<br />공식 자료 검색 · 개인 캘린더 · 로컬 AI 연결 준비 중</span></footer>
    </div>
  );
}
