"use client";

import {PreparationGroup} from "./preparation-group";
import { useState } from "react";
import {dateKey,validDate,todayKst} from '@/lib/calendar-utils';
import {savedSourceState,type Task} from '@/lib/planner-store';
export {dateKey,validDate} from '@/lib/calendar-utils';
export type {Task} from '@/lib/planner-store';

function OfficialTaskInfo({task}:{task:Task}){
 if(!task.official)return null;
 const state=savedSourceState(task);
 return <div className="official-source">{state!=='current'&&<p role="alert">원본이 변경되었거나 확인이 필요해요. 저장한 일정은 유지했어요.</p>}<details><summary>공식 출처·일정 정보</summary><p>{task.applicableSemester??'학기 확인 필요'} · {task.startDate} ~ {task.endDate}</p><a href={task.sourceUrl} target="_blank" rel="noreferrer">공식 출처 ↗</a><p>자동 갱신·알림은 제공하지 않아요. 완료 체크는 실제 신청 완료와 별개예요.</p></details></div>;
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
  const markerMap=new Map<string,Task & {marker?:boolean}>();
  for(const task of tasks){const meta=task.preparation;if(!meta)continue;for(const due of [meta.groupDeadline,meta.officialDeadline]){if(!due)continue;const key=meta.groupId+':'+due.date;markerMap.set(key,{id:'deadline:'+key,title:meta.groupTitle+(due.date===meta.groupDeadline?.date?' · 공식 신청 마감':' · 공식 서류 마감'),done:false,topic:task.topic,startDate:due.date,endDate:due.date,sourceUrl:meta.sourceUrl,marker:true});}}
  const calendarTasks:(Task & {marker?:boolean})[]=[...tasks,...markerMap.values()];
  const scheduled=calendarTasks.filter(task=>task.startDate||task.endDate);
  const groups=[...new Set(tasks.flatMap(t=>t.preparation?[t.preparation.groupId]:[]))].map(id=>tasks.filter(t=>t.preparation?.groupId===id));
  const onDay = (task: Task, day: string) => day >= (task.startDate || task.endDate!) && day <= (task.endDate || task.startDate!);
  const selectedTasks = scheduled.filter(task => onDay(task, selected));

  function changeDate(task: Task, field: "startDate" | "endDate", value: string) {
    if(task.official)return;
    if (value && !validDate(value)) { setError("올바른 날짜를 입력해 주세요."); return; }
    const next = task.preparation?{...task,startDate:value||undefined,endDate:value||undefined}:{ ...task, [field]: value || undefined };
    if(task.preparation&&value){const meta=task.preparation,limit=meta.officialDeadline??meta.groupDeadline;if(limit&&value>limit.date&&meta.type!=='custom'){setError('준비일은 공식 마감일 이전으로 정해 주세요.');return;}const earliest=meta.officialStart?.date;if(earliest&&value<earliest&&meta.type==='submission'){setError('제출일은 공식 시작일 이후로 정해 주세요.');return;}
    for(const other of tasks.filter(t=>t.preparation?.groupId===meta.groupId)){if(meta.dependsOn.includes(other.preparation!.itemId)&&other.endDate&&other.endDate>value||other.preparation!.dependsOn.includes(meta.itemId)&&other.endDate&&value>other.endDate){setError('선행 준비를 신청·제출보다 먼저 배치해 주세요.');return;}}}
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

  const renderTask=(task:Task)=><article className={`scheduled-task${task.done ? " task-completed" : ""}`} key={task.id}><div className="task-row"><label><input type="checkbox" checked={task.done} onChange={() => onChange(tasks.map(item => item.id === task.id ? { ...item, done: !item.done } : item))} /><span className={task.done ? "done" : ""}>{task.title}</span></label><button className="remove" aria-label={`${task.title} 삭제`} onClick={() => onChange(tasks.filter(item => item.id !== task.id))}>×</button></div><span className="task-topic">{task.topic}</span><OfficialTaskInfo task={task}/>{task.preparation&&task.preparation.type!=='official-window'&&<div className="prep-task-info"><small>{task.preparation.type==='custom'?'내가 추가한 할 일':task.preparation.requirement==='conditional'?'해당하는 경우':task.preparation.requirement==='recommended'?'버디 추천':'공고의 준비 항목'}{task.preparation.condition?' · '+task.preparation.condition:''}</small>{task.preparation.officialDeadline&&<p>공식 기한 {task.preparation.officialDeadline.date}{task.preparation.officialDeadline.time?' '+task.preparation.officialDeadline.time:''}</p>}{task.preparation.dateOrigin==='suggested'&&task.preparation.recommendedDate&&<p>권장 준비일 {task.preparation.recommendedDate} · 변경할 수 있어요</p>}{task.preparation.detail&&<details><summary>신청 방법</summary><p>{task.preparation.detail}</p></details>}{task.preparation.link&&<a href={task.preparation.link} target="_blank" rel="noreferrer">공식 안내 ↗</a>}</div>}{task.preparation&&!task.official?<div className="date-inputs"><label>내 준비일<input aria-label={task.title+' 준비일'} type="date" value={task.endDate||task.startDate||''} onInput={e=>changeDate(task,'endDate',e.currentTarget.value)}/></label></div>:<div className="date-inputs"><label>시작일<input aria-label={`${task.title} 시작일`} type="date" disabled={task.official} value={task.startDate || ""} max={task.endDate || "9999-12-31"} onInput={event => changeDate(task, "startDate", event.currentTarget.value)} /></label><span>→</span><label>마감일<input aria-label={`${task.title} 마감일`} type="date" disabled={task.official} value={task.endDate || ""} min={task.startDate} max="9999-12-31" onInput={event => changeDate(task, "endDate", event.currentTarget.value)} /></label></div>}{!task.startDate && !task.endDate && <p className="unscheduled-note">날짜를 정하면 캘린더에 나타나요.</p>}{!!task.startDate !== !!task.endDate && <p className="unscheduled-note">날짜 하나만 설정하면 해당 날짜에만 표시해요.</p>}</article>;

  return <div className="planner-calendar-layout">
    <section className="calendar-panel" aria-label="할 일 월간 캘린더">
      <div className="calendar-heading"><div><h2>{year}년 {monthIndex + 1}월</h2></div><div className="calendar-controls"><button aria-label="이전 달" onClick={() => moveMonth(-1)}>‹</button><button onClick={() => { const now = new Date(todayKst()+"T12:00:00"); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelected(todayKst()); }}>오늘</button><button aria-label="다음 달" onClick={() => moveMonth(1)}>›</button></div></div>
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
            <span className="calendar-bars">{items.slice(0, 2).map(task => <span key={task.id} className={`calendar-bar${task.marker?" official-marker":task.official?" official-period":task.preparation?" preparation-date":" personal-date"}${task.done ? " completed" : ""}${task.endDate === key ? " deadline" : ""}`} title={task.title}>{task.marker?"공식 · ":task.done?"✓ ":task.official?"공식 · ":task.preparation?"준비 · ":"내 일정 · "}{task.title}</span>)}{items.length > 2 && <span className="calendar-more">+{items.length - 2}개</span>}</span>
          </button>;
        })}
      </div>
      <div className="calendar-legend"><span>● 공식 기간·기한</span><span>● 준비 일정</span><span>● 내 일정·완료</span></div>
      <section className="day-agenda" aria-label="선택한 날짜의 할 일"><h3>{Number(selected.slice(5, 7))}월 {Number(selected.slice(8))}일 <span>{selectedTasks.length}개</span></h3>{selectedTasks.length ? selectedTasks.map(task => <div className="agenda-item" key={task.id}><span className={task.done ? "done" : ""}>{task.title}</span><small>{task.preparation?.groupTitle??task.topic} · {task.marker?"공식 기한":task.done?"완료":task.official?"공식 일정":task.preparation?"준비 일정":"내 일정"}</small></div>) : <p>이날 예정된 할 일이 없어요.</p>}</section>
    </section>
    <section className="scheduled-tasks" aria-label="할 일 기간 설정"><div className="task-list-heading"><h2>나의 할 일</h2><span>날짜 미설정 {tasks.filter(t=>!t.startDate&&!t.endDate).length}개</span></div><p className="calendar-help">완료한 일은 체크해 주세요.</p>
      {error && <p className="date-error" role="alert">{error}</p>}
      {!tasks.length && <p className="calendar-help">질문에서 준비 목록을 추가하면 여기서 일정을 정할 수 있어요.</p>}
      {tasks.filter(t=>!t.preparation).map(renderTask)}
      {groups.map(group=><PreparationGroup key={group[0].preparation!.groupId} tasks={group}>{group.map(renderTask)}</PreparationGroup>)}

    </section>
  </div>;
}
