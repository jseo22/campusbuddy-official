"use client";

import { useState } from "react";
import {dateKey,validDate,todayKst} from '@/lib/calendar-utils';
import {savedSourceState,type Task} from '@/lib/planner-store';
export {dateKey,validDate} from '@/lib/calendar-utils';
export type {Task} from '@/lib/planner-store';

function OfficialTaskInfo({task}:{task:Task}){
 if(!task.official)return null;
 const state=savedSourceState(task);
 return <div className="official-source"><strong>공식 일정 · {task.applicableSemester??'학기 명시 없음'}</strong><p>저장한 기간: {task.startDate} {task.startTime??''} → {task.endDate} {task.endTime??''} (Asia/Seoul)</p><a href={task.sourceUrl} target="_blank" rel="noreferrer">저장 당시 공식 출처 ↗</a><p>추가일: {task.addedAt?new Date(task.addedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'미확인'}</p>{state!=='current'&&<p role="alert">{state==='changed'?'공식 원본이 저장한 내용과 달라졌습니다.':'현재 공식 원본의 검토·변경·취소 상태를 다시 확인해야 합니다.'} 저장한 일정을 자동 변경하지 않았습니다.</p>}<p>개인 적용 대상은 원문에서 확인하세요. 자동 갱신·알림은 없으며 일정 추가·완료 체크는 실제 행정 신청 완료가 아닙니다.</p></div>;
}

export function PlannerCalendar({ tasks, onChange }: { tasks: Task[]; onChange: (tasks: Task[]) => void }) {
  const [month, setMonth] = useState(() => {const now=new Date(todayKst()+'T12:00:00');return new Date(now.getFullYear(),now.getMonth(),1);});
  const [selected, setSelected] = useState(() => todayKst());
  const [error, setError] = useState("");
  const today = todayKst();
  const year = month.getFullYear(), monthIndex = month.getMonth();
  const offset = new Date(year, monthIndex, 1).getDay();
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cellCount = Math.ceil((offset + days) / 7) * 7;
  const scheduled = tasks.filter(task => task.startDate || task.endDate);
  const onDay = (task: Task, day: string) => day >= (task.startDate || task.endDate!) && day <= (task.endDate || task.startDate!);
  const selectedTasks = scheduled.filter(task => onDay(task, selected));

  function changeDate(task: Task, field: "startDate" | "endDate", value: string) {
    if(task.official)return;
    if (value && !validDate(value)) { setError("올바른 날짜를 입력해 주세요."); return; }
    const next = { ...task, [field]: value || undefined };
    if (next.startDate && next.endDate && next.startDate > next.endDate) { setError("마감일은 시작일과 같거나 이후여야 해요."); return; }
    setError("");
    onChange(tasks.map(item => item.id === task.id ? next : item));
    if (value) {
      setSelected(value);
      const target = new Date(`${value}T12:00:00`);
      setMonth(new Date(target.getFullYear(), target.getMonth(), 1));
    }
  }

  function moveMonth(delta: number) {
    const next = new Date(year, monthIndex + delta, 1);
    setMonth(next); setSelected(dateKey(next));
  }

  return <div className="planner-calendar-layout">
    <section className="calendar-panel" aria-label="할 일 월간 캘린더">
      <div className="calendar-heading"><div><p className="section-kicker">MY CALENDAR</p><h2>{year}년 {monthIndex + 1}월</h2></div><div className="calendar-controls"><button aria-label="이전 달" onClick={() => moveMonth(-1)}>‹</button><button onClick={() => { const now = new Date(todayKst()+"T12:00:00"); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelected(todayKst()); }}>오늘</button><button aria-label="다음 달" onClick={() => moveMonth(1)}>›</button></div></div>
      <p className="calendar-help">할 일에 시작일과 마감일을 입력하면 기간 전체가 표시돼요.</p>
      <div className="calendar-grid" role="group" aria-label={`${year}년 ${monthIndex + 1}월 날짜 선택`}>
        {["일", "월", "화", "수", "목", "금", "토"].map(day => <span className="calendar-weekday" key={day}>{day}</span>)}
        {Array.from({ length: cellCount }, (_, i) => {
          const day = i - offset + 1;
          if (day < 1 || day > days) return <div className="calendar-blank" key={i} />;
          const key = dateKey(new Date(year, monthIndex, day));
          const items = scheduled.filter(task => onDay(task, key));
          return <button className={`calendar-cell${key === today ? " is-today" : ""}${selected === key ? " is-selected" : ""}`} key={key} onClick={() => setSelected(key)} aria-pressed={selected === key} aria-label={`${monthIndex + 1}월 ${day}일, 할 일 ${items.length}개${key === today ? ", 오늘" : ""}`}>
            <span className="day-number">{day}</span>
            <span className="calendar-bars">{items.slice(0, 2).map(task => <span key={task.id} className={`calendar-bar${task.done ? " completed" : ""}${task.endDate === key ? " deadline" : ""}`} title={task.title}>{task.done ? "✓ " : task.endDate === key ? "마감 · " : ""}{task.title}</span>)}{items.length > 2 && <span className="calendar-more">+{items.length - 2}개</span>}</span>
          </button>;
        })}
      </div>
      <div className="calendar-legend"><span>● 준비 기간</span><span>● 마감일</span><span>● 완료</span></div>
      <section className="day-agenda" aria-label="선택한 날짜의 할 일"><h3>{Number(selected.slice(5, 7))}월 {Number(selected.slice(8))}일 <span>{selectedTasks.length}개</span></h3>{selectedTasks.length ? selectedTasks.map(task => <div className="agenda-item" key={task.id}><span className={task.done ? "done" : ""}>{task.title}</span><small>{task.topic} · {task.done ? "완료" : task.endDate === selected ? "마감일" : "준비 기간"}</small></div>) : <p>이날 예정된 할 일이 없어요.</p>}</section>
    </section>
    <section className="scheduled-tasks" aria-label="할 일 기간 설정"><div className="task-list-heading"><h2>나의 할 일</h2><span>날짜 미설정 {tasks.length - scheduled.length}개</span></div><p className="calendar-help">내가 정한 준비 일정과 직접 추가한 공식 일정입니다. 개인별 적용 대상과 실제 신청은 원문에서 확인하세요.</p>
      {error && <p className="date-error" role="alert">{error}</p>}
      {!tasks.length && <p className="calendar-help">질문에서 준비 목록을 추가하면 여기서 일정을 정할 수 있어요.</p>}
      {tasks.map(task => <article className={`scheduled-task${task.done ? " task-completed" : ""}`} key={task.id}><div className="task-row"><label><input type="checkbox" checked={task.done} onChange={() => onChange(tasks.map(item => item.id === task.id ? { ...item, done: !item.done } : item))} /><span className={task.done ? "done" : ""}>{task.title}</span></label><button className="remove" aria-label={`${task.title} 삭제`} onClick={() => onChange(tasks.filter(item => item.id !== task.id))}>×</button></div><span className="task-topic">{task.topic}</span><OfficialTaskInfo task={task}/><div className="date-inputs"><label>시작일<input aria-label={`${task.title} 시작일`} type="date" disabled={task.official} value={task.startDate || ""} max={task.endDate || "9999-12-31"} onInput={event => changeDate(task, "startDate", event.currentTarget.value)} /></label><span>→</span><label>마감일<input aria-label={`${task.title} 마감일`} type="date" disabled={task.official} value={task.endDate || ""} min={task.startDate} max="9999-12-31" onInput={event => changeDate(task, "endDate", event.currentTarget.value)} /></label></div>{!task.startDate && !task.endDate && <p className="unscheduled-note">날짜를 정하면 캘린더에 나타나요.</p>}{!!task.startDate !== !!task.endDate && <p className="unscheduled-note">날짜 하나만 설정하면 해당 날짜에만 표시해요.</p>}</article>)}
    </section>
  </div>;
}
