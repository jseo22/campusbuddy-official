'use client';
import {ShareTools} from './share-tools';
import {useEffect,useState} from 'react';
import {academicEventData,type AcademicEvent} from '@/lib/administrative-data';
import {academicSource,eventPhase,filterEvents,homeUpcomingEvents,type OfficialPlanSource} from '@/lib/official-calendar';
import {scheduleCategories,studentScheduleOrder} from '@/lib/student-presentation';
import {planForDocument} from '@/lib/smart-planner';
import {PreparationButton} from './preparation-button';
import {todayKst} from '@/lib/calendar-utils';
import {hasOfficialTask} from '@/lib/planner-store';
import {useLocalPlanner} from './use-local-planner';
import {useProfileInterests} from './use-profile-interests';

export function AddOfficialButton({source}:{source:OfficialPlanSource|null}){
 const planner=useLocalPlanner(),[notice,setNotice]=useState('');
 const exists=!!source&&hasOfficialTask(planner.tasks,source);
 if(!source)return null;
 return <div className="official-add">{source?<button type="button" disabled={!planner.ready||!planner.writable||exists} onClick={()=>{const result=planner.addOfficial(source);if(result)setNotice(result.added?'플래너에 추가했어요.':'이미 추가된 일정입니다.');}}>{exists?'추가됨':'일정 추가'}</button>:null}<span role="status">{notice||planner.error}</span>{exists&&<a href="/planner">캘린더에서 확인 →</a>}</div>;
}
function EventCard({event,day}:{event:AcademicEvent;day:string}){
 const phase=eventPhase(event,day),source=academicSource(event);
 return <article className="official-event" aria-label={event.title}><div className="event-main"><div><h3>{event.title}</h3><p><time>{event.startDate}</time>{event.endDate!==event.startDate&&<> ~ <time>{event.endDate}</time></>} · {event.status==='cancelled'?'취소':source?(phase==='past'?'마감':phase==='ongoing'?'진행 중':'예정'):'날짜·대상 확인 필요'}</p></div><AddOfficialButton source={source}/></div><div className="event-links"><ShareTools kind="event" id={event.id}/>{event.sourceEvidence[0]&&<a href={event.sourceEvidence[0].sourceUrl} target="_blank" rel="noreferrer">공식 안내 ↗</a>}</div>{planForDocument(event.documentId)&&<PreparationButton planId={planForDocument(event.documentId)!.id}/>}</article>;
}
export function OfficialEvents({compact=false}:{compact?:boolean}){
 const [day,setDay]=useState(''),[category,setCategory]=useState('all'),[semester,setSemester]=useState('all'),[period,setPeriod]=useState('future'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[interestsOnly,setInterestsOnly]=useState(false);
 const {interests}=useProfileInterests();
 useEffect(()=>{const refresh=()=>setDay(todayKst());refresh();const timer=setInterval(refresh,60000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[]);
 const all=academicEventData.records;
 const rows=day?(compact?homeUpcomingEvents(all,day):studentScheduleOrder(filterEvents(all,{category,semester,period,from,to,interestsOnly,interests},day),day)):[];
 return <section className="official-events" aria-label={compact?'다가오는 공식 학사 일정':'공식 학사 일정 조회'}><div className="section-heading"><div><h2>{compact?'다가오는 학사 일정':'학교 일정'}</h2></div>{compact&&<a href="/calendar">전체 보기 →</a>}</div>
 {!compact&&<><div className="schedule-categories" role="group" aria-label="학교 일정 카테고리">{scheduleCategories.map(label=><button type="button" key={label} aria-pressed={(category==='all'?'전체':category)===label} onClick={()=>setCategory(label==='전체'?'all':label)}>{label}</button>)}</div><details className="filter-details"><summary>학기·기간 선택</summary><div className="event-filters"><label>적용 학기<select aria-label="적용 학기" value={semester} onChange={e=>setSemester(e.target.value)}><option value="all">전체 학기</option>{[...new Set(all.map(e=>e.applicableSemester).filter((s):s is string=>!!s))].sort().map(s=><option key={s}>{s}</option>)}<option value="unknown">학기 명시 없음</option></select></label><label>일정 구분<select aria-label="일정 구분" value={period} onChange={e=>setPeriod(e.target.value)}><option value="future">오늘 이후·기간 진행 중</option><option value="upcoming">다가오는 일정</option><option value="ongoing">오늘 포함 기간</option><option value="past">지난 일정</option><option value="all">전체 기간</option></select></label><label>조회 시작일<input type="date" value={from} onInput={e=>setFrom(e.currentTarget.value)}/></label><label>조회 종료일<input type="date" value={to} onInput={e=>setTo(e.currentTarget.value)}/></label><label className="interest-filter"><input type="checkbox" checked={interestsOnly} onChange={e=>setInterestsOnly(e.target.checked)}/>내 관심 분야만</label></div></details>{interestsOnly&&!interests.length&&<p>설정한 관심 분야가 없어요. <a href="/profile">프로필에서 선택하기 →</a></p>}{from&&to&&from>to&&<p role="alert">조회 종료일은 시작일 이후여야 합니다.</p>}</>}
 {!day?<p role="status">공식 일정을 불러오는 중이에요.</p>:!rows.length?<p>선택한 조건에 해당하는 일정이 없습니다.</p>:<div className={compact?'event-grid':''}>{rows.map(event=><EventCard key={event.id} event={event} day={day}/>)}</div>}

 </section>;
}
