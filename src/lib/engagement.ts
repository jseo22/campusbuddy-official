import {XP,BUDDY_LEVELS,BADGES} from './engagement-config';
import type {Task} from './planner-store';
import {loadProfile,type Profile} from './profile';
import {preparationPlan,shiftDay} from './smart-planner';
import {todayKst,validDate} from './calendar-utils';
export const ENGAGEMENT_KEY='campusbuddy.engagement.v1',ENGAGEMENT_EVENT='campusbuddy:engagement-change';
type Store=Pick<Storage,'getItem'|'setItem'>;
export type Reward={id:string;kind:keyof typeof XP;xp:number;at:string;semester:string|null};
export type Growth={schemaVersion:1;enabled:boolean;startedAt:string;claims:string[];cohorts:Record<string,string[]>;rewards:Reward[];goals:Record<string,{target:number;baseline:number}>};
const term=(s:unknown):s is string=>typeof s==='string'&&/^20\d{2}-[12]$/.test(s);
// Local deduplication token, not an identity or security credential. Never store task titles here.
export function token(value:string){let h=BigInt('0xcbf29ce484222325');for(const c of value){h^=BigInt(c.codePointAt(0)!);h=BigInt.asUintN(64,h*BigInt('0x100000001b3'));}return h.toString(16);}
export function taskToken(t:Task){return token(t.preparation&&t.preparation.type!=='custom'?`plan:${t.preparation.planId}:${t.preparation.itemId}`:t.official?`official:${t.officialKind}:${t.officialEventId}`:`personal:${t.preparation?.planId??''}:${t.title.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase()}`);}
export function storedBasicProfile(storage:Store){const p=loadProfile({...storage,getItem:k=>storage.getItem(k),setItem:(k,v)=>storage.setItem(k,v),removeItem:()=>{}});return p.status==='valid'&&basicProfile(p.profile);}
const groupKey=(t:Task)=>t.preparation?.planId;
const usable=(t:Task)=>!t.official&&t.preparation?.type!=='official-window';
const semesterOf=(t:Task)=>term(t.applicableSemester)?t.applicableSemester:t.preparation?preparationPlan(t.preparation.planId)?.applicableSemester??null:null;
export const basicProfile=(p:Profile)=>['campus','enrollmentStatus','yearLevel','major','college'].some(k=>p.values[k]!==null&&p.values[k]!==undefined&&p.values[k]!=='');
export function readGrowth(storage:Store):{status:'empty'|'ok'|'invalid';data:Growth|null}{
 try{const raw=storage.getItem(ENGAGEMENT_KEY);if(raw===null)return {status:'empty',data:null};if(raw.length>2500000)throw Error();const d=JSON.parse(raw) as Growth;
 if(d.schemaVersion!==1||typeof d.enabled!=='boolean'||typeof d.startedAt!=='string'||!Number.isFinite(Date.parse(d.startedAt))||!Array.isArray(d.claims)||d.claims.length>20000||d.claims.some(x=>typeof x!=='string'||x.length>120)||new Set(d.claims).size!==d.claims.length||!Array.isArray(d.rewards)||d.rewards.length>20000||!d.cohorts||typeof d.cohorts!=='object'||Array.isArray(d.cohorts)||!d.goals||typeof d.goals!=='object'||Array.isArray(d.goals))throw Error();
 if(d.rewards.some(r=>!r||typeof r.id!=='string'||!d.claims.includes(r.id)||!(r.kind in XP)||r.xp!==XP[r.kind]||!Number.isFinite(Date.parse(r.at))||r.semester!==null&&!term(r.semester))||new Set(d.rewards.map(r=>r.id)).size!==d.rewards.length)throw Error();
 if(Object.values(d.cohorts).some(v=>!Array.isArray(v)||v.some(x=>typeof x!=='string'))||Object.entries(d.goals).some(([k,g])=>!term(k)||!g||!Number.isInteger(g.target)||g.target<1||g.target>100||!Number.isInteger(g.baseline)||g.baseline<0))throw Error();
 return {status:'ok',data:d};}catch{return {status:'invalid',data:null};}
}
const claim=(g:Growth,id:string)=>{if(g.claims.includes(id))return false;g.claims.push(id);return true;};
function collectCohorts(g:Growth,tasks:Task[]){for(const t of tasks){const id=groupKey(t);if(!id||!usable(t)||g.claims.includes('group:'+token(id)))continue;const list=g.cohorts[id]??=[];const key=taskToken(t);if(!list.includes(key))list.push(key);}}
export function seedGrowth(tasks:Task[],hasProfile:boolean,now=new Date()):Growth{
 const g:Growth={schemaVersion:1,enabled:true,startedAt:now.toISOString(),claims:[],cohorts:{},rewards:[],goals:{}};
 if(hasProfile)claim(g,'profile:first');if(tasks.some(t=>t.official))claim(g,'official:first');
 collectCohorts(g,tasks);for(const t of tasks){if(usable(t)&&t.done)claim(g,'task:'+taskToken(t));if(groupKey(t))claim(g,'plan:'+token(groupKey(t)!));}
 for(const [id,keys]of Object.entries(g.cohorts))if(keys.length&&keys.every(k=>tasks.some(t=>usable(t)&&taskToken(t)===k&&t.done))){claim(g,'group:'+token(id));claim(g,'early:'+token(id));}
 return g;
}
function write(storage:Store,g:Growth,gained=0){const previous=readGrowth(storage).data;const levelUp=!!previous&&buddyLevel(g).level>buddyLevel(previous).level;const raw=JSON.stringify(g);if(raw.length>2500000||g.claims.length>20000)throw Error('성장 기록의 저장 공간이 부족해요.');storage.setItem(ENGAGEMENT_KEY,raw);if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(ENGAGEMENT_EVENT,{detail:{gained,levelUp}}));return g;}
export function initializeGrowth(storage:Store,tasks:Task[],hasProfile:boolean,now=new Date()){
 const loaded=readGrowth(storage);if(loaded.status==='invalid')throw Error('성장 기록을 읽지 못했어요. 원래 기록은 유지했어요.');return loaded.data??write(storage,seedGrowth(tasks,hasProfile,now));
}
const grant=(g:Growth,id:string,kind:Reward['kind'],semester:string|null,now:Date)=>{if(!claim(g,id))return;g.rewards.push({id,kind,xp:XP[kind],at:now.toISOString(),semester:term(semester)?semester:null});};
export const totalXp=(g:Growth)=>g.rewards.reduce((n,r)=>n+r.xp,0);
export function buddyLevel(g:Growth){const xp=totalXp(g),current=[...BUDDY_LEVELS].reverse().find(l=>xp>=l.min)!;const next=BUDDY_LEVELS.find(l=>l.level===current.level+1);return {...current,xp,remaining:next?next.min-xp:0,next};}
export function earnedBadges(g:Growth){return BADGES.map(b=>{const rewards=g.rewards.filter(r=>r.kind===b.kind),progress=Math.min(b.count,rewards.length);return {...b,progress,earnedAt:progress===b.count?rewards[b.count-1].at:null};});}
const countTerm=(g:Growth,s:string)=>g.rewards.filter(r=>r.kind==='task'&&r.semester===s).length;
function goals(g:Growth,now:Date){for(const [s,goal]of Object.entries(g.goals))if(countTerm(g,s)-goal.baseline>=goal.target)grant(g,'goal:'+s,'goal',s,now);}
export function plannerRewards(growth:Growth,before:Task[],after:Task[],now=new Date()):Growth{
 const g=structuredClone(growth);collectCohorts(g,after);
 for(const t of after){if(t.official&&!before.some(b=>b.id===t.id))grant(g,'official:first','official',semesterOf(t),now);
 if(groupKey(t)&&!before.some(b=>groupKey(b)===groupKey(t)))grant(g,'plan:'+token(groupKey(t)!),'plan',semesterOf(t),now);
 if(usable(t)&&t.done&&before.some(b=>b.id===t.id&&!b.done))grant(g,'task:'+taskToken(t),'task',semesterOf(t),now);}
 for(const [id,cohort]of Object.entries(g.cohorts)){
  if(growth.claims.includes('group:'+token(id)))continue;
  if(!cohort.length||!cohort.every(key=>after.some(t=>usable(t)&&taskToken(t)===key&&t.done)))continue;
  if(!after.some(t=>groupKey(t)===id&&usable(t)&&t.done&&before.some(b=>b.id===t.id&&!b.done)))continue;
  const plan=preparationPlan(id);if(!plan)continue;
  grant(g,'group:'+token(id),'group',plan.applicableSemester,now);
  const end=plan.officialDeadline;
  if(end&&end.verificationStatus==='reviewed_against_source'&&validDate(end.date)&&end.sourceEvidence.length&&end.sourceEvidence.every(e=>e.verificationStatus==='reviewed_against_source')&&(todayKst(now)<end.date||!!end.time&&now.getTime()<Date.parse(end.date+'T'+end.time+':00+09:00')))grant(g,'early:'+token(id),'early',plan.applicableSemester,now);
 }
 goals(g,now);return g;
}
// Tracking failure must never roll back a successfully saved planner or profile.
export function trackPlanner(storage:Store,before:Task[],after:Task[],hasProfile=false,now=new Date()){
 try{const g=initializeGrowth(storage,before,hasProfile,now),next=plannerRewards(g,before,after,now);if(JSON.stringify(g)!==JSON.stringify(next))write(storage,next,totalXp(next)-totalXp(g));return next;}catch{return null;}
}
export function trackProfile(storage:Store,tasks:Task[],before:Profile,after:Profile,now=new Date()){
 try{const g=initializeGrowth(storage,tasks,basicProfile(before),now),next=structuredClone(g);if(basicProfile(after))grant(next,'profile:first','profile',null,now);if(JSON.stringify(g)!==JSON.stringify(next))write(storage,next,totalXp(next)-totalXp(g));return next;}catch{return null;}
}
export function saveGoal(storage:Store,semester:string,target:number){const loaded=readGrowth(storage);if(!loaded.data||!term(semester)||!Number.isInteger(target)||target<1||target>100)throw Error('학기와 목표 개수를 확인해 주세요.');const g=loaded.data;if(!g.goals[semester])g.goals[semester]={target,baseline:countTerm(g,semester)};else g.goals[semester].target=target;goals(g,new Date());return write(storage,g);}
export function setGrowthVisible(storage:Store,enabled:boolean){const g=readGrowth(storage).data;if(!g)throw Error('성장 기록을 먼저 확인해 주세요.');g.enabled=enabled;return write(storage,g);}
export function resetGrowth(storage:Store,tasks:Task[],hasProfile:boolean,now=new Date()){
 const loaded=readGrowth(storage);if(loaded.status==='invalid')throw Error('손상된 기록은 자동으로 초기화하지 않아요. 브라우저의 사이트 저장 데이터 설정을 확인해 주세요.');
 const g=loaded.data??seedGrowth(tasks,hasProfile,now);const baseline=seedGrowth(tasks,hasProfile,now);
 return write(storage,{...baseline,enabled:g.enabled,claims:[...new Set([...g.claims,...baseline.claims])],cohorts:g.cohorts,rewards:[],goals:{}});
}
export function weekKst(now=new Date()){const today=todayKst(now),weekday=new Date(today+'T12:00:00+09:00').getUTCDay();const start=shiftDay(today,-((weekday+6)%7));return {today,start,end:shiftDay(start,6)};}
export function preparationSummary(tasks:Task[],now=new Date()){
 const {today,start,end}=weekKst(now),done=tasks.filter(t=>t.done).length,pending=tasks.filter(t=>!t.done),dated=pending.filter(t=>validDate(t.endDate));
 const ordered=[...dated].sort((a,b)=>a.endDate!.localeCompare(b.endDate!));
 return {total:tasks.length,done,remaining:pending.length,percent:tasks.length?Math.round(done/tasks.length*100):null,next:ordered[0]??pending[0]??null,week:dated.filter(t=>t.endDate!>=start&&t.endDate!<=end).sort((a,b)=>a.endDate!.localeCompare(b.endDate!)),overdue:dated.filter(t=>t.endDate!<today),start,end};
}
