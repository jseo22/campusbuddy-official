'use client';
import {useState} from 'react';
import Link from 'next/link';
import type {Consultation} from '@/lib/consultation';
import type {SearchAnswer} from '@/lib/ai-contract';
import {preparationSummary} from '@/lib/consultation-preparation';
import {PreparationButton} from './preparation-button';
import {useLocalPlanner} from './use-local-planner';
export function ConsultationPreparation({state,result}:{state:Consultation;result:SearchAnswer}){
 const summary=preparationSummary(state,result),planner=useLocalPlanner();const [message,setMessage]=useState('');
 if(!summary)return null;
 const {current,historical,plan,oldPlan,procedure,semester}=summary;
 const format=(e:NonNullable<typeof current>)=>`${e.startDate}${e.startTime?' '+e.startTime:''} ~ ${e.endDate}${e.endTime?' '+e.endTime:''}`;
 const materials=plan?.items.filter(i=>i.type==='document'||i.type==='writing')??[];
 const methods=plan?.items.filter(i=>i.type==='submission'||i.type==='procedure')??[];
 const referenceMaterials=oldPlan?.items.filter(i=>i.type==='document'||i.type==='writing')??[];
 const reminderId=`consultation-check:${semester}:${procedure}`;
 const saved=planner.tasks.some(t=>t.id===reminderId);
 return <div className="consultation-overview"><h3>{procedure}을 함께 준비해 봐요!</h3><p className="consultation-note">{semester.replace(/^(\d{4})-([12])$/,'$1학년도 $2학기')} · {procedure}</p><div><strong>신청 기간</strong><p>{current?format(current):'해당 학기의 확정 일정을 확보한 자료에서 확인하지 못했어요.'}</p>{current&&!summary.canAddOfficial&&<p>해당 신청 기간은 종료되었어요.</p>}{current&&<a href={current.sourceEvidence[0].sourceUrl} target="_blank" rel="noreferrer">공식 일정 ↗</a>}{historical&&<><p><strong>지난해 동일 학기 참고 일정 (현재 확정 일정 아님)</strong></p><p>{format(historical)}</p><a href={historical.sourceEvidence[0].sourceUrl} target="_blank" rel="noreferrer">과거 공식 공지 ↗</a></>}</div><div><strong>필요 서류·작성 항목</strong>{materials.length?<ul>{materials.map(i=><li key={i.id}>{i.title} ({i.requirement==='conditional'?'조건부: '+(i.condition??'공고 확인'):i.requirement==='required'?'공고 명시':'권장'})</li>)}</ul>:<p>확인된 서류 목록이 부족해요. 학과별 추가 서류와 예외는 공식 공고에서 확인해 주세요.</p>}{referenceMaterials.length>0&&<p>과거 공지 참고 (올해 필수 아님): {referenceMaterials.map(i=>i.title).join(', ')}</p>}</div><div><strong>신청 방법</strong>{methods.length?<ul>{methods.map(i=><li key={i.id}>{i.title}</li>)}</ul>:<p>해당 학기의 신청 방법은 공식 공고에서 확인해 주세요.</p>}</div>{plan?.partial&&<p className="consultation-note">확보한 공고의 일부 항목이에요. 학과별 추가 조건과 서류를 확인해 주세요.</p>}{plan&&<a href={plan.sourceUrl} target="_blank" rel="noreferrer">준비 항목 출처 ↗</a>}{plan&&summary.canAddPlan&&<PreparationButton planId={plan.id}/>}{current&&summary.canAddOfficial&&<button type="button" className="prepare-button" disabled={!planner.ready||!planner.writable||planner.tasks.some(t=>t.officialEventId===current.id)} onClick={()=>{const value=planner.addOfficial({officialKind:'academic',officialEventId:current.id});if(value)setMessage('공식 일정을 플래너에 추가했어요.');}}>공식 일정 플래너·캘린더에 추가</button>}{(!current||!plan)&&<button type="button" className="prepare-button" disabled={!planner.ready||!planner.writable||saved} onClick={()=>{const day=summary.reminderDate;const value=planner.addPersonal([{id:reminderId,title:`[확인 권장] ${semester} ${procedure} 최신 공지·서류 확인`,topic:'전공 신청',done:false,startDate:day,endDate:day}]);if(value)setMessage('공식 마감일이 아닌 개인 준비 할 일을 추가했어요.');}}>{saved?'확인 할 일 추가됨':'최신 공지·서류 확인 할 일 추가 ('+summary.reminderDate+' 권장)'}</button>}<p className="consultation-note">권장 준비일과 과거 일정은 공식 마감일이 아니에요.</p>{(message||planner.error)&&<p role="status">{message||planner.error}</p>}<Link href="/planner">내 플래너 보기 →</Link></div>;
}
