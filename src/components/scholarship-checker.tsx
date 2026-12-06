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
 return <div className="scholarship-shell"><main><h1>장학금 조건 확인</h1><p>확보한 공식 자료와 내가 입력한 정보를 이 브라우저에서 비교해요. AI를 켜거나 모델을 다운로드할 필요가 없습니다.</p>
 <aside><strong>현재 전체 조건 검토 완료 공고는 {scholarshipData.records.filter(r=>r.verificationStatus==='reviewed_against_source'&&r.completenessStatus==='complete').length}개입니다.</strong><p>확인된 일부 조건의 비교 결과이며 전체 신청 자격·실제 신청 가능 여부·최종 선발을 보장하지 않습니다. 예외와 미확인 서류는 공식 원문 또는 담당 부서에서 확인하세요.</p></aside>
 <p role="status" aria-live="polite">{status==='loading'?'프로필을 확인하고 있어요.':profile?'저장된 프로필 연결됨 · 개인 입력값과 결과는 브라우저에서만 처리합니다.':status==='empty'?'저장된 프로필이 없습니다. 프로필 삭제 후 개인별 비교 결과는 초기화됩니다.':'저장된 프로필을 안전하게 읽을 수 없습니다. 개인별 결과를 초기화했습니다.'} <a href="/profile">프로필 입력·수정 →</a></p>
 {profile&&<label className="scholarship-filter">확인된 조건 비교 결과 <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">전체 보기</option><option value="satisfied">확인된 비교 기준 충족</option><option value="unsatisfied">일부 비교 조건 미충족</option><option value="unknown">조건 추가 확인 필요</option></select></label>}
 {profile&&<p>비교 요약은 원문 대조와 기계 비교가 승인된 조건만 대상으로 합니다. OR 조건은 한 대안으로 충족될 수 있습니다. 수동 검토 조건과 예외가 남아 있으면 전체 신청 자격은 확정하지 않습니다.</p>}
 {(['recruitment','information'] as const).map(group=>{
  const rows=results.filter(({record,result})=>(['recruitment','mentorship_recruitment'].includes(record.recordType))===(group==='recruitment')&&(!profile||filter==='all'||result.comparison===filter));
  return <section key={group} aria-label={group==='recruitment'?'개별 모집 공고':'제도·정책·지급 안내'}><h2>{group==='recruitment'?'개별 모집 공고':'제도·정책·지급 안내'} ({rows.length})</h2>{!rows.length&&status!=='loading'&&<p>이 분류에 해당하는 항목이 없습니다.</p>}{rows.map(({record:r,result})=><article key={r.id} className="scholarship-card" aria-labelledby={r.id}><p>{types[r.recordType]} · {r.campus} · {r.degreeLevel}</p><h3 id={r.id}>{r.scholarshipName}</h3><p>적용 학기: {r.applicableSemester??'명시 없음'} · 검토: {r.verificationStatus==='needs_review'?'추가 검토 필요':r.verificationStatus==='reviewed_against_source'?'원문 대조 완료':'부분 검토'} · 완전성: {r.completenessStatus==='partial'?'부분 확인':r.completenessStatus}</p>
  <p><strong>전체 신청 자격: {result.overall==='satisfied'?'조건 충족':result.overall==='unsatisfied'?'조건 미충족':'추가 확인 필요'}</strong></p><p>{result.overallReason}</p>
  <p className="scholarship-comparison" data-status={result.comparison}>{profile?comparisonLabels[result.comparison]:'프로필 입력 후 개별 조건 비교'}</p>
  <p>신청 기간: <strong>{periodLabels[result.period.status]}</strong> (Asia/Seoul)<br/>{display(r.applicationStart?.date)} {r.applicationStart?.time??''} → {display(r.applicationDeadline?.date)} {r.applicationDeadline?.time??''}</p><p>{result.period.reason}</p>
  <a href={r.sourceEvidence[0]?.sourceUrl??result.conditions?.evidence[0]?.sourceUrl} target="_blank" rel="noreferrer">공식 공고·안내 원문 ↗</a>
  <AddOfficialButton source={scholarshipSource(r)}/>
  <p>일정 등록은 신청 자격 충족·장학금 신청 완료·최종 선발과 별개입니다.</p>
  {r.missingInformation.length>0&&<p>아직 확인할 사항: {r.missingInformation.join(' / ')}</p>}
  {profile&&result.conditions&&<details><summary>개별 조건과 판단 이유 보기</summary><ul><ConditionView result={result.conditions}/></ul></details>}
  {profile&&!result.conditions&&<p>비교할 신청 조건이 충분히 구조화되지 않았습니다. 원문 확인이 필요합니다.</p>}
  </article>)}</section>;
 })}
 <p>입력값이 없거나 적용 기간·평점 만점이 다르면 추가 확인이 필요합니다. 조건 충족 수를 선발 확률로 사용하지 않습니다. 프로필은 외부 AI·검색 API로 전송하지 않으며, 이 페이지에 판단 결과를 저장하지 않습니다.</p></main></div>;
}
