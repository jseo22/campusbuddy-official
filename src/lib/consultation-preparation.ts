import type {Consultation} from './consultation';
import type {SearchAnswer} from './ai-contract';
import {academicEventData} from './administrative-data';
import {academicSource} from './official-calendar';
import {procedureOf} from './administrative-scope';
import {preparationPlans,planWindow,shiftDay} from './smart-planner';
import {todayKst} from './calendar-utils';
export function preparationSummary(s:Consultation,result:SearchAnswer,now=new Date()){
 if(result.retrieval?.status==='unsupported'||s.stage!=='ready'||s.campus==='미래'||/대학원|석사|박사|미래\s*캠퍼스/.test(s.root)||!/준비|신청하고 싶|신청할래|신청하려/.test(s.root)||s.subtype==='unsure')return null;
 // Only reviewed exact-scheme windows and existing curated plans are eligible.
 const procedure=procedureOf(s.subtype??s.root);
 if(s.intent!=='major'||!procedure||!s.semester||!/^20\d{2}-[12]$/.test(s.semester))return null;
 const semester=s.semester;
 const matches=academicEventData.records.filter(e=>procedureOf(e.title)===procedure&&academicSource(e)&&!/취소|변경|결과|발표/.test(e.title));
 const select=(term:string)=>{const rows=matches.filter(e=>e.applicableSemester===term);const notices=rows.filter(e=>e.documentId.startsWith('notice-'));const candidates=notices.length?notices:rows;const unique=new Set(candidates.map(e=>[e.startDate,e.endDate,e.startTime,e.endTime].join('|')));return unique.size===1?candidates[0]:null;};
 const current=select(semester);
 const priorTerm=`${Number(semester.slice(0,4))-1}-${semester.slice(-1)}`;
 const historical=!matches.some(e=>e.applicableSemester===semester)?select(priorTerm):null;
 const plan=preparationPlans.find(p=>p.applicableSemester===semester&&procedureOf(p.title)===procedure&&(!current||p.documentId===current.documentId));
 const oldPlan=historical?preparationPlans.find(p=>p.documentId===historical.documentId&&p.applicableSemester===priorTerm):undefined;
 const today=todayKst(now);
 // A projected date is used only to propose a reminder, never as an official deadline.
 let reminderDate=today;
 if(historical){const projected=new Date(historical.startDate+'T12:00:00+09:00');projected.setUTCFullYear(projected.getUTCFullYear()+1);const recommended=shiftDay(todayKst(projected),-14);if(recommended>today)reminderDate=recommended;}
 return {procedure,semester,current,historical,plan,oldPlan,reminderDate,canAddOfficial:!!current&&current.endDate>=today,canAddPlan:!!plan&&(!plan.officialDeadline||plan.officialDeadline.date>=today),planIncludesWindow:!!plan&&!!planWindow(plan)};
}
