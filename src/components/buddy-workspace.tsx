"use client";
import Link from "next/link";
import {FeatureIcon} from './feature-icon';

import { useRef, useState, type FormEvent } from "react";
import { topics } from "@/lib/topics";

import {ConsultationChat,type ConsultationHandle} from './consultation-chat';
import { PlannerCalendar } from "@/components/planner-calendar";
import {useLocalPlanner} from '@/components/use-local-planner';
import {OfficialEvents} from './official-events';
import {HomeServices} from '@/components/home-services';
import {useProfileInterests} from '@/components/use-profile-interests';
import {categoryKey} from '@/lib/calendar-utils';
import type { SearchAnswer } from "@/lib/ai-contract";

export function BuddyWorkspace({initialTab='assistant'}:{initialTab?:'assistant'|'planner'|'school'}) {
  const chat=useRef<ConsultationHandle>(null);
  const [chatActive,setChatActive]=useState(false);
  const [question, setQuestion] = useState("");
  const {tasks,ready,writable,error:storageError,addPersonal,changeTasks}=useLocalPlanner();
  const {interests}=useProfileInterests();
  const [notice, setNotice] = useState("");
  const [adding,setAdding]=useState(false);
  const [taskTitle,setTaskTitle]=useState("");
  const [taskStart,setTaskStart]=useState("");
  const [taskEnd,setTaskEnd]=useState("");
  const [tab] = useState<"assistant" | "planner" | "school">(initialTab);
  const [campus, setCampus] = useState("아직 선택하지 않음");

function ask(text:string){chat.current?.ask(text);setQuestion('');}
  async function retrieve(clean:string,signal:AbortSignal):Promise<SearchAnswer>{
    const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ question: clean, campus, action: "retrieve" }),signal});
    const data=await response.json();if(!response.ok)throw Error('공식 자료를 불러오지 못했어요.');return data as SearchAnswer;
  }

  function submit(event: FormEvent) { event.preventDefault(); ask(question); }

  function addTask(event:FormEvent){event.preventDefault();if(!taskTitle.trim())return;if(taskStart&&taskEnd&&taskEnd<taskStart){setNotice("마감일은 시작일 이후로 정해 주세요.");return;}const saved=addPersonal([{id:'personal-'+crypto.randomUUID(),title:taskTitle.trim(),done:false,topic:'내 일정',...(taskStart?{startDate:taskStart}:{}),...(taskEnd?{endDate:taskEnd}:{})}]);if(saved){setTaskTitle("");setTaskStart("");setTaskEnd("");setAdding(false);setNotice("할 일을 추가했어요.");}}
  const orderedTopics=[...topics].sort((a,b)=>Number(interests.some(i=>categoryKey(i)===categoryKey(b.id === "graduation" ? "졸업" : b.title))) - Number(interests.some(i=>categoryKey(i)===categoryKey(a.id === "graduation" ? "졸업" : a.title))));
  return (
    <div className="app-shell">
      <main id="main">
        {tab === "assistant" ? <>
          <section className={chatActive?"hero chatting":"hero"}>
            <p className="eyebrow">✨ 대학생활, 조금 더 가볍게</p>
            <h1>{chatActive?<>버디에게 물어봐! <span aria-hidden="true">🧸</span></>:<>복잡한 학교 공지,<br /><span>버디에게 물어봐!</span></>}</h1>
            <p className="intro">학교 공식 자료를 찾고, 필요한 일정을 챙겨요.</p>
            <form className="question-box" onSubmit={submit} hidden={chatActive}>
              <label className="sr-only" htmlFor="question">궁금한 학교 행정 질문</label>
              <textarea id="question" value={question} onChange={e => setQuestion(e.target.value)} placeholder="지금, 어떤 도움이 필요한가요?" maxLength={1000} rows={2} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(question); } }} />
              <div className="composer-bottom"><label className="campus-select">캠퍼스<select value={campus} onChange={event => setCampus(event.target.value)}><option>아직 선택하지 않음</option><option>신촌·국제</option><option>미래</option></select></label><button className="send" type="submit" disabled={!question.trim()} aria-label="질문 보내기">↑</button></div>
            </form>
            <div className="topic-buttons" aria-label="행정 주제">{orderedTopics.map(topic=><button key={topic.id} onClick={()=>ask(topic.question)}><span aria-hidden="true">{topic.icon}</span> {topic.title}</button>)}</div>
            <p className="availability">신촌·국제캠퍼스 학부 안내</p>
          </section>

          <ConsultationChat ref={chat} campus={campus} retrieve={retrieve} onActiveChange={setChatActive}/>

          <HomeServices/><section className="buddy-growth"><span aria-hidden="true">💌</span><div><h2>버디는 여러분과 함께 성장해요.</h2><p>더 편리한 대학생활을 위해 학교 정보와 새로운 기능을 계속 업데이트할 예정이에요. 여러분의 소중한 의견을 들려주세요!</p></div><a className="primary" href="/feedback">의견 남기기</a></section>
        </> : <section className="planner-section planner-with-calendar"><h1 className="feature-title"><FeatureIcon kind="planner"/>나의 플래너</h1><p className="intro">내 일정과 학교 일정을 함께 챙겨요.</p><nav className="planner-tabs" aria-label="일정 선택"><a href="/planner" aria-current={tab==='planner'?'page':undefined}>내 일정</a><a href="/calendar" aria-current={tab==='school'?'page':undefined}>학교 일정</a></nav>{tab==='school'?<OfficialEvents/>:<>{!ready?<p role="status">저장한 일정을 불러오고 있어요.</p>:<><div className="planner-add-toolbar"><button className="primary" disabled={!writable} onClick={()=>setAdding(!adding)}>{adding?"닫기":"할 일 추가 +"}</button></div>{adding&&<form className="personal-task-form" onSubmit={addTask}><label>할 일<input aria-label="새 할 일" required maxLength={180} value={taskTitle} onChange={e=>setTaskTitle(e.target.value)}/></label><label>시작일<input type="date" aria-label="새 할 일 시작일" value={taskStart} onInput={e=>setTaskStart(e.currentTarget.value)}/></label><label>마감일<input type="date" aria-label="새 할 일 마감일" value={taskEnd} onInput={e=>setTaskEnd(e.currentTarget.value)}/></label><button className="primary" type="submit">추가</button></form>}<p className="success" role="status">{notice}</p><PlannerCalendar tasks={tasks} onChange={changeTasks}/>{!tasks.length&&<div className="calendar-empty-action"><a className="primary" href="/calendar">학교 일정 추가하기</a></div>}</>}<p className="source-note">일정은 이 기기에 저장돼요. 자동 갱신과 알림은 제공하지 않아요. 준비 체크는 실제 신청 완료와 별개예요.</p></>}</section>}

        {storageError && <p className="storage-warning" role="alert">{storageError}</p>}
      </main>
      <footer><Link className="footer-brand" href="/">🧸 캠퍼스 버디</Link><p>연세대 학생의 학교생활을 조금 더 가볍게.</p><span>연세대학교 공식 서비스는 아닙니다.</span></footer>
    </div>
  );
}
