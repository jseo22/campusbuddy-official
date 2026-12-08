'use client';
import {recordUsage} from '@/lib/usage-client';
import {FeatureIcon} from './feature-icon';
import {ShareTools} from './share-tools';
import {useEffect,useMemo,useState} from 'react';
import {scholarshipData,type Scholarship} from '@/lib/administrative-data';
import {PROFILE_KEY,loadProfile,type Profile} from '@/lib/profile';
import {evaluateScholarship} from '@/lib/scholarship-eligibility';
import {StatusBadge} from './ui';
import {studentConditions,studentComparisons,studentMissingFields,scholarshipLinks,hasStudentInformation} from '@/lib/student-presentation';
import {PreparationButton} from './preparation-button';
import {planForDocument} from '@/lib/smart-planner';
import {AddOfficialButton} from './official-events';
import {scholarshipSource} from '@/lib/official-calendar';

const types:Record<Scholarship['recordType'],string>={recruitment:'개별 모집 공고',mentorship_recruitment:'멘토 모집 공고',general_guidance:'일반 제도 안내',policy_update:'정책 변경 안내',payment_request:'기존 수혜자 지급 요청'};
const periodLabels={upcoming:'신청 예정',open:'신청 기간 중',closed:'신청 마감',unknown:'확인 필요'};
export function ScholarshipChecker() {
 const [profile,setProfile]=useState<Profile|null>(null),[status,setStatus]=useState('loading'),[now,setNow]=useState<Date|null>(null);
 useEffect(()=>{
  const refresh=()=>{try{const loaded=loadProfile(localStorage);setProfile(loaded.status==='valid'?loaded.profile:null);setStatus(loaded.status);}catch{setProfile(null);setStatus('unavailable');}setNow(new Date());};
  const storage=(event:StorageEvent)=>{if(event.key===PROFILE_KEY||event.key===null)refresh();};
  refresh();window.addEventListener('storage',storage);window.addEventListener('focus',refresh);window.addEventListener('campusbuddy:profile-change',refresh);document.addEventListener('visibilitychange',refresh);
  const timer=window.setInterval(refresh,60000);
  return()=>{window.removeEventListener('storage',storage);window.removeEventListener('focus',refresh);window.removeEventListener('campusbuddy:profile-change',refresh);document.removeEventListener('visibilitychange',refresh);window.clearInterval(timer);};
 },[]);
 const results=useMemo(()=>now?scholarshipData.records.map(record=>({record,result:evaluateScholarship(record,profile,now)})):[],[now,profile]);
 const hasInfo=hasStudentInformation(profile);
 return <div className="scholarship-shell"><main><h1 className="feature-title"><FeatureIcon kind="scholarship"/>나의 장학금</h1><p>필요한 장학금 정보를 찾고, 내 조건을 확인해 보세요.</p><p className="scholarship-note">최종 자격과 예외, 첨부 서류는 공식 공고에서 확인해 주세요.</p><p role="status">{status==='loading'?'프로필을 확인하고 있어요.':hasInfo?'':'프로필을 등록하면 내 조건도 비교할 수 있어요. '}<a href="/profile">{hasInfo?'프로필 수정':'프로필 등록'} →</a></p>
 {(['recruitment','support','information'] as const).map(group=>{
 const isSupport=(r:Scholarship)=>r.recordType==='mentorship_recruitment'||/IDH|어학교육|지원사업/.test(r.scholarshipName);
 const rows=results.filter(({record:r})=>group==='support'?isSupport(r):group==='recruitment'?r.recordType==='recruitment'&&!isSupport(r):!['recruitment','mentorship_recruitment'].includes(r.recordType)&&!isSupport(r));
 return <section key={group}><h2>{group==='recruitment'?'장학금 공고':group==='support'?'기타 지원사업':'장학 제도 안내'}</h2>{rows.map(({record:r,result})=>{
 const comparison=hasInfo?studentComparisons(result.conditions):[];
 const missing=hasInfo?studentMissingFields(result.conditions):[];
 const conditions=studentConditions(r.eligibilityConditions);
 const links=scholarshipLinks(r);
 return <article key={r.id} className="scholarship-card" aria-label={r.scholarshipName}><div className="scholarship-card-header"><FeatureIcon kind="scholarship"/><h3>{r.scholarshipName}</h3><ShareTools kind="scholarship" id={r.id}/></div>{group!=='information'&&<p className="period-chip" data-period={result.period.status}><StatusBadge tone={result.period.status==='open'?'success':result.period.status==='unknown'?'warning':'neutral'}>{periodLabels[result.period.status]}</StatusBadge>{r.applicationStart?.date||r.applicationDeadline?.date?`  ${r.applicationStart?.date??'시작일 확인 필요'} ~ ${r.applicationDeadline?.date??'마감일 확인 필요'}`:''}</p>}
 {!!comparison.length&&<p className="scholarship-comparison">{comparison.some(c=>c.status==='unsatisfied')?'맞지 않는 항목이 있어요':'입력한 항목은 조건에 맞아요'} · 최종 자격 확인 필요</p>}
 <div className="scholarship-card-actions">{!r.id.startsWith('national-scholarship-')&&<AddOfficialButton source={scholarshipSource(r)}/>}{planForDocument(r.documentId)&&<PreparationButton planId={planForDocument(r.documentId)!.id} newTab={r.id.startsWith('national-scholarship-')}/>}</div><details className="scholarship-details" onToggle={e=>{if(e.currentTarget.open){recordUsage('scholarship_details');if(comparison.length)recordUsage('eligibility_check');}}}><summary>상세 정보 보기</summary><p>{types[r.recordType]}{r.applicableSemester?' · '+r.applicableSemester:''}</p>
 {conditions.length>0&&<section className="student-conditions"><h4>지원 대상·신청 조건</h4>{conditions.map((block,i)=><div key={i}>{block.heading&&<p className="condition-heading">{block.heading}</p>}<ul>{block.lines.map((line,j)=><li key={j}>{line}</li>)}</ul></div>)}</section>}
 {r.applicationMethod?.text&&<section><h4>신청 방법</h4><p>{r.applicationMethod.text}</p></section>}
 {!!r.requiredDocuments.length&&<section><h4>제출 서류</h4><ul>{r.requiredDocuments.map((d,i)=><li key={i}>{d.name}{d.conditionNote?' — '+d.conditionNote:''}</li>)}</ul></section>}
 {!!comparison.length&&<section><h4>내 조건 확인</h4><ul className="student-comparisons">{comparison.map((c,i)=><li key={i}><span>{c.label}</span><strong data-status={c.status}>{c.status==='satisfied'?'충족':'미충족'}</strong></li>)}</ul></section>}
 {!!missing.length&&<p className="profile-needed">추가로 입력할 정보: {missing.join(', ')} <a href="/profile">입력하기 →</a></p>}
 {!conditions.length&&!r.applicationMethod?.text&&!r.requiredDocuments.length&&<p>자세한 대상과 신청 안내는 공식 공고를 확인해 주세요.</p>}
 <div className="scholarship-links">{links.map((link,i)=><a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.attachment?'공식 첨부자료':i===0?'공식 공고 보기':'관련 공식 안내'} ↗</a>)}</div></details></article>;
 })}</section>;
 })}</main></div>;
}
