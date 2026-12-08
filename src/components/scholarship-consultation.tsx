"use client";
import {useEffect,useState} from 'react';
import {loadProfile,type Profile} from '@/lib/profile';
import {scholarshipRows,scholarshipMode,scholarshipRecordLink,scholarshipMissing,scholarshipGuide} from '@/lib/scholarship-consultation';
import type {Consultation} from '@/lib/consultation';
import {hasStudentInformation} from '@/lib/student-presentation';
import {PreparationButton} from './preparation-button';
import {preparationPlans} from '@/lib/smart-planner';
import {ScheduleSelection} from './schedule-selection';
import './scholarship-consultation.css';
import {scholarshipSource} from '@/lib/official-calendar';
export function ScholarshipConsultation({state}:{state:Consultation}){
 const [snapshot,setSnapshot]=useState<{profile:Profile|null;now:Date}|null>(null);
 useEffect(()=>{const refresh=()=>{let profile:Profile|null=null;try{const p=loadProfile(localStorage);if(p.status==='valid')profile=p.profile;}catch{}setSnapshot({profile,now:new Date()});};refresh();window.addEventListener('focus',refresh);window.addEventListener('campusbuddy:profile-change',refresh);window.addEventListener('storage',refresh);const timer=window.setInterval(refresh,60000);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('campusbuddy:profile-change',refresh);window.removeEventListener('storage',refresh);window.clearInterval(timer);};},[]);
 if(!snapshot)return <p>저장된 장학금 정보를 확인하고 있어요.</p>;
 const personal=scholarshipMode(state)==='personal',profile=snapshot.profile,rows=scholarshipRows(state,personal?profile:null,snapshot.now),missing=scholarshipMissing(profile,rows);
 return <div className="consultation-overview sch-chat-overview"><p><strong>{personal?'내 조건과 비교할 장학금':'현재 신청 기간이 확인된 장학금'} ({rows.length}개)</strong></p>{personal&&!hasStudentInformation(profile)&&<p>프로필을 입력하면 확인된 조건을 비교할 수 있어요.</p>}{personal&&(profile?.values.campus==='미래'||profile?.values.degreeLevel==='대학원')&&<p>현재 개인화 상담은 신촌·국제 학부 자료만 지원해요.</p>}{!rows.length&&<p>현재 확보한 자료에서 해당하는 공고를 확인하지 못했어요.</p>}<div className="sch-chat-list">{rows.map(({record:r,result})=>{const url=scholarshipRecordLink(r),plan=preparationPlans.find(p=>p.scholarshipId===r.id),source=scholarshipSource(r);const status=result.period.status;return <article className="sch-chat-card" key={r.id}><h4>{r.scholarshipName}</h4><div className="sch-chat-meta"><span className="sch-chat-status" data-open={status==='open'}>{status==='open'?'신청 기간 중':status==='upcoming'?'신청 예정':'기간 확인 필요'}</span>{r.applicationDeadline&&status!=='unknown'&&<span>마감 {r.applicationDeadline.date}</span>}</div>{personal&&<small>{result.overall==='satisfied'?'검토된 전체 조건 충족':result.overall==='unsatisfied'?'검토된 전체 조건 미충족':result.comparison==='satisfied'?'일부 비교 조건 충족 · 추가 확인 필요':'추가 확인 필요'}</small>}<div className="sch-chat-actions">{url&&<a href={url} target="_blank" rel="noreferrer">공식 공고 ↗</a>}{(status==='open'||status==='upcoming')&&plan?<PreparationButton planId={plan.id} newTab/>:<ScheduleSelection key={r.id} title={r.scholarshipName} identity={r.id} source={status==='open'||status==='upcoming'?source:null} scholarship url={url}/>}</div></article>;})}</div>{personal&&missing.length>0&&<small>추가 입력 필요: {missing.join(', ')}</small>}<div className="sch-chat-footer">{personal&&<a href="/profile">내 프로필 확인 →</a>}<a href="/scholarships">나의 장학금 전체 보기 →</a><a href={scholarshipGuide.url} target="_blank" rel="noreferrer">공식 장학금 안내 ↗</a></div><small>저장된 공고 기준 · 최종 자격과 선발은 별도 확인</small></div>;
}
