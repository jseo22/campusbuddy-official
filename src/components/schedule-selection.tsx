'use client';
import {useState} from 'react';
import {Modal} from './modal';
import {PreparationDetails} from './preparation-details';
import {useLocalPlanner} from './use-local-planner';
import {hasOfficialTask} from '@/lib/planner-store';
import {todayKst,validDate} from '@/lib/calendar-utils';
import type {OfficialPlanSource} from '@/lib/official-calendar';
import './scholarship-consultation.css';
const suggestions=[{id:'eligibility',title:'지원 자격 확인'},{id:'documents',title:'공식 공고에서 필요 서류 확인'},{id:'method',title:'신청 방법 및 마감 확인'}];
export function ScheduleSelection({title,identity,source,scholarship=false,url,allowPast=false}:{title:string;identity:string;source:OfficialPlanSource|null;scholarship?:boolean;url?:string;allowPast?:boolean}){
 const planner=useLocalPlanner();
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<Record<string,boolean>>({}),[dates,setDates]=useState<Record<string,string>>({}),[official,setOfficial]=useState(true),[message,setMessage]=useState('');
 const available=source&&(allowPast||source.endDate>=todayKst())?source:null;
 const saved=!!available&&hasOfficialTask(planner.tasks,available);
 const items=scholarship?suggestions:[];
 const taskId=(id:string)=>`chat-preparation:${identity}:${id}`;
 const exists=(id:string)=>planner.tasks.some(t=>t.id===taskId(id));
 const choices=items.filter(i=>selected[i.id]&&!exists(i.id));
 const invalid=choices.some(i=>dates[i.id]&&(!validDate(dates[i.id])||!!available&&dates[i.id]>available.endDate));
 const addWindow=!!available&&official&&!saved;
 function show(){setSelected(Object.fromEntries(items.map(i=>[i.id,true])));setDates({});setOfficial(true);setMessage('');setOpen(true);}
 function save(){let count=0;let windowAdded=false;if(choices.length){const result=planner.addPersonal(choices.map(i=>({id:taskId(i.id),title:`[버디 추천] ${title} · ${i.title}`,topic:'장학금',done:false,...(dates[i.id]?{startDate:dates[i.id],endDate:dates[i.id]}:{})})));if(!result)return;count=choices.length;}if(addWindow&&available){const result=planner.addOfficial(available);if(!result){setMessage(count?`${count}개 준비 항목을 저장했어요. 공식 일정 추가는 다시 시도해 주세요.`:'');return;}windowAdded=result.added;}setMessage([count?`준비 항목 ${count}개`:'',windowAdded?'공식 일정':''].filter(Boolean).join(' · ')+' 추가했어요.');}
 if(!available&&!scholarship)return null;
 return <><button type="button" className="prepare-button" onClick={show}>{scholarship?'신청 준비하기':saved?'등록한 일정 확인':'일정 추가'}</button>{open&&<Modal label={title+' 준비 목록'} onClose={()=>setOpen(false)}><section className="preparation-preview"><h4>{title}{scholarship?' 준비 목록':''}</h4><p className="prep-hint">필요한 항목을 선택하세요. 날짜를 정한 준비 항목은 내 캘린더에도 표시돼요.</p>{available&&<div className="chat-window-choice"><label className="prep-choice"><input type="checkbox" checked={saved||official} disabled={saved} onChange={e=>setOfficial(e.target.checked)}/><span>공식 일정{saved&&<small>이미 추가됨</small>}</span></label><p>{available.startDate}{available.startTime?' '+available.startTime:''}{available.endDate!==available.startDate||available.endTime!==available.startTime?' ~ '+available.endDate+(available.endTime?' '+available.endTime:''):''}</p><a href={available.sourceUrl} target="_blank" rel="noreferrer">공식 일정 출처 ↗</a></div>}{scholarship&&<><p className="prep-hint">아래 항목은 버디의 확인 권장이며 공식 필수 서류 목록이 아니에요.</p><div className="prep-choices">{items.map(i=><article key={i.id}><label className="prep-choice"><input type="checkbox" checked={exists(i.id)||!!selected[i.id]} disabled={exists(i.id)} onChange={e=>setSelected(s=>({...s,[i.id]:e.target.checked}))}/><span>{i.title}{exists(i.id)&&<small>이미 추가됨</small>}</span></label><PreparationDetails recommended link={url}><input type="date" aria-label={i.title+' 준비일'} value={dates[i.id]??''} disabled={exists(i.id)||!selected[i.id]} max={available?.endDate} onChange={e=>setDates(d=>({...d,[i.id]:e.target.value}))}/></PreparationDetails></article>)}</div></>}{invalid&&<p role="alert">준비일은 올바른 날짜로, 공식 마감일 이전에 설정해 주세요.</p>}{message&&<p role="status">{message}</p>}{planner.error&&<p role="alert">{planner.error}</p>}<div className="prep-actions"><button type="button" className="primary" disabled={!planner.ready||!planner.writable||invalid||(!choices.length&&!addWindow)} onClick={save}>선택한 항목 추가</button><a href="/planner" target="_blank" rel="noopener noreferrer">내 플래너·캘린더 보기 ↗</a><a href="/calendar" target="_blank" rel="noopener noreferrer">학교 일정 보기 ↗</a><button type="button" className="text-button" onClick={()=>setOpen(false)}>닫기</button></div></section></Modal>}</>;
}
