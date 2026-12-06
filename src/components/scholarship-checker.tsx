'use client';
import {useEffect,useMemo,useState} from 'react';
import {scholarshipData,type Scholarship} from '@/lib/administrative-data';
import {PROFILE_KEY,loadProfile,type Profile} from '@/lib/profile';
import {evaluateScholarship,fieldLabel,verdictLabels,type ConditionResult} from '@/lib/scholarship-eligibility';
import './scholarship-checker.css';
import {AddOfficialButton} from './official-events';
import {scholarshipSource} from '@/lib/official-calendar';

const types:Record<Scholarship['recordType'],string>={recruitment:'개별 모집 공고',mentorship_recruitment:'멘토 모집 공고',general_guidance:'일반 제도 안내',policy_update:'정책 변경 안내',payment_request:'기존 수혜자 지급 요청'};
const periodLabels={upcoming:'신청 예정',open:'신청 기간 중',closed:'신청 마감',unknown:'확인 필요'};
const comparisonLabels={satisfied:'확인된 비교 기준 충족',unsatisfied:'일부 비교 조건 미충족',unknown:'조건 추가 확인 필요'};
const words:Record<string,string>={value:'값',semester:'대상 학기',scale:'평점 만점',referenceDate:'기준일',operator:'비교 방식',unit:'단위',period:'적용 기간',gpaScale:'평점 만점',scheme:'구간 체계',kind:'기준',asOf:'기준일',eq:'같음',neq:'다름',gte:'이상',lte:'이하',lt:'미만',in:'목록 중 하나',not_in:'목록에 없어야 함',between:'범위 포함',contains_any:'하나 이상 포함',manual_review:'원문 해석 필요',previous_semester:'직전 학기',previous_enrolled_semester:'직전 재학 학기',cumulative_through:'해당 학기까지 누적',future_semester:'향후 학기',unspecified:'명시 없음',as_of:'기준일 현재',legacy_numeric_0_10:'종전 숫자 구간 0–10'};
const display=(v:unknown):string=>v===null||v===undefined?'미입력·미확인':Array.isArray(v)?v.map(display).join(', '):typeof v==='object'?Object.entries(v).filter(([k,x])=>k==='value'||x!==null&&x!==undefined).map(([k,x])=>`${words[k]??k}: ${display(x)}`).join(' · ')||'명시 없음':v===true?'예':v===false?'아니요':words[String(v)]??String(v);
function ConditionView({result}:{result:ConditionResult}) {
 return <li className="scholarship-condition"><strong>{result.description}</strong> <span data-status={result.status}>{verdictLabels[result.status]}</span><p>{result.reason}</p>
 {result.kind==='condition'||result.kind==='manual'?<dl><dt>공식 기준</dt><dd>{display(result.criterion)}</dd><dt>사용자 입력</dt><dd>{display(result.input)}</dd></dl>:null}
 {result.missingFields.length>0&&<p>추가 입력·확인: {result.missingFields.map(fieldLabel).join(', ')}</p>}
 {result.evidence.length>0&&<details><summary>공식 근거 · {result.id}</summary>{result.evidence.map((e,i)=><blockquote key={i}>{e.quote}<br/><a href={e.sourceUrl} target="_blank" rel="noreferrer">공식 근거 원문 ↗</a></blockquote>)}</details>}
 {result.children.length>0&&<ul>{result.children.map(child=><ConditionView key={child.id} result={child}/>)}</ul>}</li>;
}
export function ScholarshipChecker() {
 const [profile,setProfile]=useState<Profile|null>(null),[status,setStatus]=useState('loading'),[now,setNow]=useState<Date|null>(null),[filter,setFilter]=useState('all');
 useEffect(()=>{
  const refresh=()=>{try{const loaded=loadProfile(localStorage);setProfile(loaded.status==='valid'?loaded.profile:null);setStatus(loaded.status);}catch{setProfile(null);setStatus('unavailable');}setNow(new Date());};
  const storage=(event:StorageEvent)=>{if(event.key===PROFILE_KEY||event.key===null)refresh();};
  refresh();window.addEventListener('storage',storage);window.addEventListener('focus',refresh);window.addEventListener('campusbuddy:profile-change',refresh);document.addEventListener('visibilitychange',refresh);
  const timer=window.setInterval(refresh,60000);
  return()=>{window.removeEventListener('storage',storage);window.removeEventListener('focus',refresh);window.removeEventListener('campusbuddy:profile-change',refresh);document.removeEventListener('visibilitychange',refresh);window.clearInterval(timer);};
 },[]);
 const results=useMemo(()=>now?scholarshipData.records.map(record=>({record,result:evaluateScholarship(record,profile,now)})):[],[now,profile]);
 return <div className="scholarship-shell"><main><h1>나의 장학금</h1><p>내 정보와 장학금 조건을 비교해 보세요.</p><aside>확인된 조건을 비교한 안내예요. 최종 신청 자격은 공식 공고에서 확인해 주세요.</aside>
 <p role="status" aria-live="polite">{status==='loading'?'프로필을 확인하고 있어요.':profile?'내 프로필로 비교하고 있어요.':'프로필을 등록하면 내 조건을 비교할 수 있어요.'} <a href="/profile">{profile?'프로필 수정':'프로필 등록'} →</a></p>
 {profile&&<details><summary>비교 결과로 보기</summary><label className="scholarship-filter">조건 비교 <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">전체</option><option value="satisfied">확인된 기준 충족</option><option value="unsatisfied">일부 조건 미충족</option><option value="unknown">추가 확인 필요</option></select></label></details>}
 {(['recruitment','information'] as const).map(group=>{
 const rows=results.filter(({record,result})=>(['recruitment','mentorship_recruitment'].includes(record.recordType))===(group==='recruitment')&&(!profile||filter==='all'||result.comparison===filter));
 return <section key={group}><h2>{group==='recruitment'?'장학금 공고':'장학 제도 안내'}</h2>{!rows.length&&status!=='loading'&&<p>해당하는 항목이 없어요.</p>}{rows.map(({record:r,result})=><article key={r.id} className="scholarship-card" aria-labelledby={r.id}><h3 id={r.id}>{r.scholarshipName}</h3><p className="period-chip" data-period={result.period.status}>{periodLabels[result.period.status]}{r.applicationStart?.date||r.applicationDeadline?.date?` · ${r.applicationStart?.date??'시작일 확인 필요'} ~ ${r.applicationDeadline?.date??'마감일 확인 필요'}`:''}</p><p className="scholarship-comparison" data-status={result.comparison}>{profile?comparisonLabels[result.comparison]:'프로필 등록 후 조건 비교'}</p>
 <AddOfficialButton source={scholarshipSource(r)}/><details><summary>상세 정보 보기</summary><p>{types[r.recordType]} · {r.campus} · {r.degreeLevel} · {r.applicableSemester??'학기 확인 필요'}</p><p><strong>최종 자격: {result.overall==='satisfied'?'조건 충족':result.overall==='unsatisfied'?'조건 미충족':'추가 확인 필요'}</strong></p><p>{result.overallReason}</p><p>{result.period.reason}</p><a href={r.sourceEvidence[0]?.sourceUrl??result.conditions?.evidence[0]?.sourceUrl} target="_blank" rel="noreferrer">공식 공고 보기 ↗</a><p>일정 추가는 신청 완료를 뜻하지 않아요.</p>{r.missingInformation.length>0&&<p>확인할 사항: {r.missingInformation.join(' / ')}</p>}{profile&&result.conditions&&<ul><ConditionView result={result.conditions}/></ul>}{profile&&!result.conditions&&<p>비교할 조건이 충분하지 않아 원문 확인이 필요해요.</p>}</details></article>)}</section>;
 })}</main></div>;
}
