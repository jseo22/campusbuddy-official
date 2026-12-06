"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { findTopic, topics, type Topic } from "@/lib/topics";

import { PlannerCalendar } from "@/components/planner-calendar";
import {useLocalPlanner} from '@/components/use-local-planner';
import {OfficialEvents} from './official-events';
import {HomeServices} from '@/components/home-services';
import {useProfileInterests} from '@/components/use-profile-interests';
import {categoryKey} from '@/lib/calendar-utils';
import { BrowserAssistant } from "@/components/browser-assistant";
import { SearchAnswerView } from "@/components/search-answer";
import type { SearchAnswer } from "@/lib/ai-contract";
type Answer = { question: string; topic?: Topic };

export function BuddyWorkspace({initialTab='assistant'}:{initialTab?:'assistant'|'planner'|'school'}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const {tasks,ready,writable,error:storageError,addPersonal,changeTasks}=useLocalPlanner();
  const {interests}=useProfileInterests();
  const [notice, setNotice] = useState("");
  const [adding,setAdding]=useState(false);
  const [taskTitle,setTaskTitle]=useState("");
  const [taskStart,setTaskStart]=useState("");
  const [taskEnd,setTaskEnd]=useState("");
  const [tab, setTab] = useState<"assistant" | "planner" | "school">(initialTab);
  const [campus, setCampus] = useState("아직 선택하지 않음");
  const [loading, setLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<SearchAnswer | null>(null);
  const [searchError, setSearchError] = useState("");
  const requestRef = useRef<AbortController | null>(null);
  const answerRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => requestRef.current?.abort();
  }, []);

  async function ask(text: string) {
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
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: clean, campus, action: "retrieve" }), signal: controller.signal });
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
    const result=addPersonal(topic.tasks.map((title,i)=>({id:`${topic.id}-${i}`,title,done:false,topic:topic.title})));
    if(result)setNotice("준비 목록을 내 플래너에 추가했어요. 위쪽 ‘내 플래너’에서 확인하세요.");
  }


  function addTask(event:FormEvent){event.preventDefault();if(!taskTitle.trim())return;if(taskStart&&taskEnd&&taskEnd<taskStart){setNotice("마감일은 시작일 이후로 정해 주세요.");return;}const saved=addPersonal([{id:'personal-'+crypto.randomUUID(),title:taskTitle.trim(),done:false,topic:'내 일정',...(taskStart?{startDate:taskStart}:{}),...(taskEnd?{endDate:taskEnd}:{})}]);if(saved){setTaskTitle("");setTaskStart("");setTaskEnd("");setAdding(false);setNotice("할 일을 추가했어요.");}}
  const orderedTopics=[...topics].sort((a,b)=>Number(interests.some(i=>categoryKey(i)===categoryKey(b.id === "graduation" ? "졸업" : b.title))) - Number(interests.some(i=>categoryKey(i)===categoryKey(a.id === "graduation" ? "졸업" : a.title))));
  return (
    <div className="app-shell">
      <main id="main">
        {tab === "assistant" ? <>
          <section className="hero">
            <p className="eyebrow">연세대생의 학교생활을 가볍게</p>
            <h1>궁금한 학교 일,<br /><span>버디에게 물어보세요.</span></h1>
            <p className="intro">학교 공식 자료를 찾고, 필요한 일정을 챙겨요.</p>
            <form className="question-box" onSubmit={submit}>
              <label className="sr-only" htmlFor="question">궁금한 학교 행정 질문</label>
              <textarea id="question" ref={inputRef} value={question} onChange={e => setQuestion(e.target.value)} placeholder="지금, 어떤 도움이 필요한가요?" maxLength={1000} rows={2} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(question); } }} />
              <div className="composer-bottom"><label className="campus-select">캠퍼스<select value={campus} onChange={event => setCampus(event.target.value)}><option>아직 선택하지 않음</option><option>신촌·국제</option><option>미래</option></select></label><button className="send" type="submit" disabled={!question.trim()} aria-label="질문 보내기">↑</button></div>
            </form>
            <div className="topic-buttons" aria-label="행정 주제">{orderedTopics.map(topic=><button key={topic.id} onClick={()=>ask(topic.question)}>{topic.title}</button>)}</div>
            <p className="availability">신촌·국제캠퍼스 학부 안내</p>
          </section>

          {answer && <section className="answer-panel" ref={answerRef} tabIndex={-1} aria-label="질문에 따른 준비 안내">
            <h2>{answer.question}</h2>
            {loading && <div className="search-loading" role="status"><span className="search-spinner" />공식 자료에서 관련 내용을 찾고 있어요.</div>}
            {searchError && <div className="search-error" role="alert"><p>{searchError}</p><button className="text-button" onClick={() => ask(answer.question)}>다시 검색하기 →</button></div>}
            {searchResult && <SearchAnswerView result={searchResult} question={answer.question} />}
            <BrowserAssistant question={answer.question} result={searchResult} />
            {!loading && searchResult?.retrieval?.status==='available' && answer.topic && <details className="preparation"><summary>준비 목록</summary><p>신청 전 확인할 일을 정리해요. 필요한 항목만 이용하세요.</p><ol className="steps">{answer.topic.tasks.map(task=><li key={task}>{task}</li>)}</ol><button className="primary" disabled={!ready||!writable} onClick={()=>saveTopic(answer.topic!)}>플래너에 준비 목록 추가</button></details>}<p className="success" role="status">{notice}</p>
          </section>}

          <HomeServices/>
        </> : <section className="planner-section planner-with-calendar"><h1>나의 플래너</h1><p className="intro">내 일정과 학교 일정을 함께 챙겨요.</p><nav className="planner-tabs" aria-label="일정 선택"><a href="/planner" aria-current={tab==='planner'?'page':undefined}>내 일정</a><a href="/calendar" aria-current={tab==='school'?'page':undefined}>학교 일정</a></nav>{tab==='school'?<OfficialEvents/>:<>{!ready?<p role="status">저장한 일정을 불러오고 있어요.</p>:<><div className="planner-add-toolbar"><button className="primary" disabled={!writable} onClick={()=>setAdding(!adding)}>{adding?"닫기":"할 일 추가 +"}</button></div>{adding&&<form className="personal-task-form" onSubmit={addTask}><label>할 일<input aria-label="새 할 일" required maxLength={180} value={taskTitle} onChange={e=>setTaskTitle(e.target.value)}/></label><label>시작일<input type="date" aria-label="새 할 일 시작일" value={taskStart} onInput={e=>setTaskStart(e.currentTarget.value)}/></label><label>마감일<input type="date" aria-label="새 할 일 마감일" value={taskEnd} onInput={e=>setTaskEnd(e.currentTarget.value)}/></label><button className="primary" type="submit">추가</button></form>}<p className="success" role="status">{notice}</p><PlannerCalendar tasks={tasks} onChange={changeTasks}/>{!tasks.length&&<div className="calendar-empty-action"><a className="primary" href="/calendar">학교 일정 추가하기</a></div>}</>}<p className="source-note">일정은 이 기기에 저장돼요. 자동 갱신과 알림은 제공하지 않아요.</p></>}</section>}

        {storageError && <p className="storage-warning" role="alert">{storageError}</p>}
      </main>
      <footer><a className="footer-brand" href="/">CampusBuddy</a><p>연세대 학생의 학교생활을 조금 더 가볍게.</p><span>연세대학교 공식 서비스는 아닙니다.</span></footer>
    </div>
  );
}
