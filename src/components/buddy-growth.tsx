'use client';
import {recordUsage} from '@/lib/usage-client';
import {useEffect,useState} from 'react';
import {initializeGrowth,readGrowth,taskToken,storedBasicProfile,ENGAGEMENT_EVENT,ENGAGEMENT_KEY,preparationSummary,buddyLevel,earnedBadges,saveGoal,resetGrowth,setGrowthVisible,type Growth} from '@/lib/engagement';
import {readTasks,TASKS_EVENT,TASKS_KEY,type Task} from '@/lib/planner-store';
import {loadProfile,PROFILE_KEY} from '@/lib/profile';
import {academicEventData} from '@/lib/administrative-data';
import {academicCategory,academicSource,eventPhase} from '@/lib/official-calendar';
import {requestedSemester} from '@/lib/local-search';
import {categoryKey,todayKst} from '@/lib/calendar-utils';
function useGrowth(){
 const [data,setData]=useState<Growth|null>(null),[tasks,setTasks]=useState<Task[]>([]),[interests,setInterests]=useState<string[]>([]),[error,setError]=useState(''),[now,setNow]=useState<Date|null>(null);
 useEffect(()=>{const refresh=()=>{try{const saved=readTasks(localStorage);if(!['ok','empty'].includes(saved.status))throw Error('저장한 준비 목록을 먼저 확인해 주세요.');setTasks(saved.tasks);setInterests(loadProfile(localStorage).profile.interests);setData(initializeGrowth(localStorage,saved.tasks,storedBasicProfile(localStorage)));setError('');setNow(new Date());}catch(e){setError(e instanceof Error?e.message:'버디 기록을 불러오지 못했어요.');}};refresh();const storage=(e:StorageEvent)=>{if([null,ENGAGEMENT_KEY,TASKS_KEY,PROFILE_KEY].includes(e.key))refresh();};window.addEventListener('storage',storage);for(const e of [ENGAGEMENT_EVENT,TASKS_EVENT,'campusbuddy:profile-change','focus'])window.addEventListener(e,refresh);const timer=setInterval(refresh,60000);return()=>{clearInterval(timer);window.removeEventListener('storage',storage);for(const e of [ENGAGEMENT_EVENT,TASKS_EVENT,'campusbuddy:profile-change','focus'])window.removeEventListener(e,refresh);};},[]);
 return {data,tasks,interests,error,now};
}
export function BuddyPortrait({level}:{level:number}){
 return <span className={'g-buddy g-level-'+level} role="img" aria-label={['','새내기 곰인형 버디','가방을 든 준비하는 버디','플래너와 함께하는 든든한 버디','별과 함께하는 캠퍼스 마스터 버디'][level]}><span aria-hidden="true">🧸</span>{level>1&&<span className="g-accessory" aria-hidden="true">{level===2?'🎒':level===3?'📔':'⭐'}</span>}</span>;
}
export function BuddyGrowth({detail=false}:{detail?:boolean}){
 const {data,tasks,interests,error,now}=useGrowth(),[semester,setSemester]=useState(''),[target,setTarget]=useState(5),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(false);
 const activeSemester=semester||(now?requestedSemester('이번 학기',now)!:'');
 const goalTarget=data?.goals[activeSemester]?.target;
 const [previousGoal,setPreviousGoal]=useState({semester:activeSemester,target:goalTarget});
 if(previousGoal.semester!==activeSemester||previousGoal.target!==goalTarget){
  setPreviousGoal({semester:activeSemester,target:goalTarget});
  setTarget(goalTarget??5);
 }
 if(error)return <section className="g-panel"><p>{error}</p><a href="/planner">내 플래너 확인 →</a></section>;
 if(!data||!now)return null;
 const level=buddyLevel(data),summary=preparationSummary(tasks,now),badges=earnedBadges(data),s=semester||requestedSemester('이번 학기',now)!;
 const records=data.rewards.filter(r=>r.semester===s),completed=records.filter(r=>r.kind==='task'),groups=records.filter(r=>r.kind==='group');
 const terms=[...new Set([s,requestedSemester('이번 학기',now)!,requestedSemester('다음 학기',now)!,...data.rewards.map(r=>r.semester).filter((s):s is string=>!!s),...Object.keys(data.goals)])].sort();
 const action=(fn:()=>unknown)=>{try{fn();setNotice('저장했어요.');}catch(e){setNotice(e instanceof Error?e.message:'저장하지 못했어요.');}};
 if(!detail&&!data.enabled)return <p className="g-hidden"><a href="/buddy">버디 표시 설정</a></p>;
 const recent=data.rewards.filter(r=>r.kind==='task').slice(-3).reverse().flatMap(r=>{const t=tasks.find(t=>t.done&&'task:'+taskToken(t)===r.id);return t?[t]:[];}).slice(0,1);
 const upcoming=academicEventData.records.filter(e=>e.sourceEvidence.some(s=>s.sourceUrl.includes('/bbs/'))&&academicSource(e)&&eventPhase(e,todayKst(now))!=='past'&&interests.some(i=>categoryKey(i)===categoryKey(academicCategory(e)))).sort((a,b)=>a.endDate.localeCompare(b.endDate)).slice(0,1);
 return <section className={'g-panel '+(detail?'g-detail':'g-compact')} aria-label="나의 준비와 버디"><div className="g-top"><a className="g-character-link" href="/buddy"><BuddyPortrait level={level.level}/><span><strong>Lv.{level.level} {level.name}</strong><small>{level.next?`다음 성장까지 ${level.remaining} XP`:'차근차근 쌓아온 준비 기록이에요.'}</small><progress className="g-xp" aria-label="버디 성장 경험치" value={level.next?level.xp-level.min:1} max={level.next?level.next.min-level.min:1}/></span></a>{(detail||summary.total>0)&&<a className="text-button" href="/planner">준비 챙기기 →</a>}</div>
 {summary.total?<><div className="g-preparation"><strong>내가 등록한 준비 {summary.percent}%</strong><span>전체 {summary.total}개 · 완료 {summary.done}개 · 남은 {summary.remaining}개</span><progress aria-label="내가 등록한 전체 준비 진행률" value={summary.done} max={summary.total}/></div>{summary.next&&<p className="g-next">다음 준비: <a href="/planner">{summary.next.title}</a>{summary.next.endDate&&<time> · {summary.next.endDate}</time>}</p>}</>:<div className="g-first-preparation"><p>버디와 함께 첫 준비를 시작해 볼까요?</p><a className="primary" href="/planner">준비할 일정 추가 →</a></div>}
 <div className="g-week"><h3>이번 주 버디 브리핑</h3>{summary.week.length?<ul>{summary.week.slice(0,3).map(t=><li key={t.id}><time>{t.endDate}</time> <a href="/planner">{t.title}</a></li>)}</ul>:<p>이번 주에 등록된 마감 일정이 없어요.</p>}{summary.overdue.length>0&&<a href="/planner">날짜가 지난 미완료 항목 {summary.overdue.length}개 확인 →</a>}{data.rewards.some(r=>r.kind==='task'&&todayKst(new Date(r.at))>=summary.start&&todayKst(new Date(r.at))<=summary.end)&&<p>이번 주에 한 걸음 준비를 마쳤어요. 잘했어요!</p>}{recent.length>0&&<p>최근 완료: {recent[0].title}</p>}{upcoming.length>0&&<p>관심 분야 · <a href={academicCategory(upcoming[0])==='장학금'?'/scholarships':'/calendar'}>{upcoming[0].title} →</a></p>}</div>
 {detail&&<><p className="g-help">등록한 준비 항목의 기록이에요. 학교 신청 완료나 선발을 뜻하지 않아요. 이 기기에만 저장되며 기기 간 동기화는 지원하지 않아요.</p><details open><summary>나의 업적</summary><div className="g-badges">{badges.map(b=><article key={b.id} className={b.earnedAt?'earned':''}><span aria-hidden="true">{b.icon}</span><strong>{b.name}</strong><p>{b.description}</p><small>{b.earnedAt?'획득 '+todayKst(new Date(b.earnedAt)):`${b.progress} / ${b.count}`}</small></article>)}</div></details>
 <details open><summary>학기별 준비 기록·목표</summary><label>기록할 학기<select value={s} onChange={e=>setSemester(e.target.value)}>{terms.map(t=><option key={t}>{t}</option>)}</select></label><p>해당 학기가 확인된 준비 항목 {completed.length}개 · 준비 그룹 {groups.length}개 완료</p><p className="g-help">학기가 확인되지 않은 개인 할 일은 학기별 집계에서 제외해요. 기존 완료 항목은 소급 보상하지 않아요.</p>{data.goals[s]&&<p>나의 목표: 새 준비 {data.goals[s].target}개 · 현재 {Math.min(data.goals[s].target,Math.max(0,completed.length-data.goals[s].baseline))}개{data.rewards.some(r=>r.id==='goal:'+s)?' · 목표 달성!':''}</p>}<form onSubmit={e=>{e.preventDefault();action(()=>{const saved=saveGoal(localStorage,s,target);recordUsage('goal_set');return saved;});}}><label>앞으로 완료할 준비 목표 (선택)<input type="number" min={1} max={100} value={target} onChange={e=>setTarget(Number(e.target.value))}/></label><button type="submit">목표 저장</button></form></details>
 <details><summary>버디 성장 기록</summary><p>함께 쌓은 경험치 {level.xp} XP</p>{data.rewards.length?<ul>{data.rewards.slice(-12).reverse().map(r=><li key={r.id}>{todayKst(new Date(r.at))} · {({task:'준비 항목 완료',group:'준비 그룹 완료',early:'공식 마감 전 준비',profile:'첫 기본 프로필',official:'첫 공식 일정',plan:'첫 준비 목록',goal:'학기 목표 달성'} as const)[r.kind]} {r.xp>0?`+${r.xp} XP`:''}</li>)}</ul>:<p>앞으로 완료하는 준비부터 함께 기록해요.</p>}</details>
 <details><summary>표시·기록 설정</summary><label><input type="checkbox" checked={data.enabled} onChange={e=>action(()=>setGrowthVisible(localStorage,e.target.checked))}/>홈에서 버디 성장 표시</label><p>방문하지 않아도 경험치가 줄거나 버디가 슬퍼하지 않아요.</p>{confirm?<><p>경험치·업적·목표만 초기화할까요? 프로필과 플래너는 유지해요. 같은 행동의 반복 보상을 막는 기록은 남아요.</p><button onClick={()=>{action(()=>resetGrowth(localStorage,tasks,storedBasicProfile(localStorage)));setConfirm(false);}}>성장 기록 초기화 확인</button><button onClick={()=>setConfirm(false)}>취소</button></>:<button onClick={()=>setConfirm(true)}>성장 기록 초기화</button>}</details><p role="status">{notice}</p></>}
 </section>;
}
export function GrowthToast(){const [text,setText]=useState('');useEffect(()=>{let timer:ReturnType<typeof setTimeout>;const show=(e:Event)=>{const gained=(e as CustomEvent).detail?.gained;if(!(gained>0)||readGrowth(localStorage).data?.enabled===false)return;setText((e as CustomEvent).detail?.levelUp?`버디가 새로운 레벨에 도달했어요! +${gained} XP`:`잘했어요! +${gained} XP · 버디도 함께 성장했어요.`);clearTimeout(timer);timer=setTimeout(()=>setText(''),4500);};window.addEventListener(ENGAGEMENT_EVENT,show);return()=>{window.removeEventListener(ENGAGEMENT_EVENT,show);clearTimeout(timer);};},[]);return <div className={'g-toast '+(text?'visible':'')} role="status" aria-live="polite">{text}</div>;}
