import {resolveKnowledge,knowledgeRecommendations} from './administrative-knowledge';
import type {Consultation} from './consultation';
import type {SearchAnswer} from './ai-contract';
import {academicEventData} from './administrative-data';
import {academicSource} from './official-calendar';
import {procedureOf} from './administrative-scope';
import {preparationPlans,planWindow,shiftDay} from './smart-planner';
import {todayKst} from './calendar-utils';
export function isPreparationRequest(q:string){
 return /준비|신청\s*(?:좀\s*)?(?:도와|해\s*줘|해줘|하고\s*싶|할래|하려|계획|할\s*거)|(?:도와\s*줘|도움)/.test(q)&&!/취소|철회|포기|변경\s*신청|차이|종류|개념|뜻/.test(q)&&(!/언제|기간|마감|서류|준비물|조건|자격|어디|방법|절차/.test(q)||/준비\s*(?:할래|하고\s*싶|해\s*줘)|신청\s*(?:좀\s*)?도와|뭐부터/.test(q));
}
export function preparationSummary(s:Consultation,result:SearchAnswer,now=new Date()){
 if(result.retrieval?.status==='unsupported'||s.stage!=='ready'||s.campus==='미래'||/대학원|석사|박사|미래\s*캠퍼스/.test(s.root)||(!isPreparationRequest(s.root)&&!(s.intent==='leave'&&s.subtype==='질병휴학'&&/하고\s*싶|할래|하려|도와/.test(s.root)&&!/취소|철회|포기|차이/.test(s.root)))||s.subtype==='unsure')return null;
 // Only reviewed exact-scheme windows and existing curated plans are eligible.
 const illness=s.intent==='leave'&&s.subtype==='질병휴학';
 const procedure=illness?'질병휴학':procedureOf(s.subtype??s.root);
 if((s.intent!=='major'&&!illness)||!procedure||(!illness&&(!s.semester||!/^20\d{2}-[12]$/.test(s.semester))))return null;
 const semester=s.semester&&/^20\d{2}-[12]$/.test(s.semester)?s.semester:'';
 const facts=resolveKnowledge(procedure,semester||null,s.campus);
 const recommendations=knowledgeRecommendations(procedure,facts);
 const illnessDates=illness&&semester?academicEventData.records.filter(e=>e.applicableSemester===semester&&/질병\s*휴학/.test(e.title)&&e.verificationStatus==='reviewed_against_source'&&e.campus==='신촌·국제'&&e.degreeLevel==='학부'&&e.status==='needs_confirmation'&&e.sourceEvidence.some(proof=>proof.verificationStatus==='reviewed_against_source'&&proof.quote.includes('질병휴학')&&proof.sourceUrl.startsWith('https://www.yonsei.ac.kr/'))).sort((a,b)=>a.startDate.localeCompare(b.startDate)):[];
 const matches=academicEventData.records.filter(e=>!illness&&procedureOf(e.title)===procedure&&academicSource(e)&&!/취소|변경|결과|발표/.test(e.title));
 const select=(term:string)=>{const rows=matches.filter(e=>e.applicableSemester===term);const notices=rows.filter(e=>e.documentId.startsWith('notice-'));const candidates=notices.length?notices:rows;const unique=new Set(candidates.map(e=>[e.startDate,e.endDate,e.startTime,e.endTime].join('|')));return unique.size===1?candidates[0]:null;};
 const current=select(semester);
 const priorTerm=`${Number(semester.slice(0,4))-1}-${semester.slice(-1)}`;
 const historical=!matches.some(e=>e.applicableSemester===semester)?select(priorTerm):null;
 const plan=current?preparationPlans.find(p=>p.applicableSemester===semester&&procedureOf(p.title)===procedure&&p.documentId===current.documentId):undefined;
 const oldPlan=historical?preparationPlans.find(p=>p.documentId===historical.documentId&&p.applicableSemester===priorTerm):undefined;
 const today=todayKst(now);
 // A projected date is used only to propose a reminder, never as an official deadline.
 let reminderDate=today;
 if(!historical&&facts.period?.status==='historical'&&facts.period.fact.semester?.slice(-1)===semester.slice(-1)){const start=facts.period.fact.value.slice(0,10);const projected=new Date(start+'T12:00:00+09:00');if(Number.isFinite(projected.getTime())){projected.setUTCFullYear(projected.getUTCFullYear()+Number(semester.slice(0,4))-Number(facts.period.fact.semester.slice(0,4)));const recommended=shiftDay(todayKst(projected),-14);if(recommended>today)reminderDate=recommended;}}
 if(historical){const projected=new Date(historical.startDate+'T12:00:00+09:00');projected.setUTCFullYear(projected.getUTCFullYear()+1);const recommended=shiftDay(todayKst(projected),-14);if(recommended>today)reminderDate=recommended;}
 const nowTime=todayKst(now);
 const open=!!current&&(current.endDate>nowTime||current.endDate===nowTime&&(!current.endTime||Date.parse(`${current.endDate}T${current.endTime}:00+09:00`)>now.getTime()));
 return {procedure,semester,current,historical,plan,oldPlan,facts,recommendations,illnessDates,reminderDate,canAddOfficial:open,canAddPlan:!!plan&&open,planIncludesWindow:!!plan&&!!planWindow(plan)};
}
