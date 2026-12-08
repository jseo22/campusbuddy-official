import type {SearchAnswer} from './ai-contract';
import data from '../data/preparation-plans.json';
import {nationalPreparationPlans} from './national-scholarship-integration';
import type {DatePoint,Evidence} from './administrative-data';
import {academicEventData,scholarshipData} from './administrative-data';
import {academicSource,scholarshipSource,type OfficialPlanSource} from './official-calendar';
import {todayKst,validDate} from './calendar-utils';
export type PreparationItem={id:string;title:string;type:'check'|'document'|'writing'|'request'|'procedure'|'submission';requirement:'required'|'conditional'|'recommended';condition:string|null;sourceEvidence:Evidence[];sourceStatus:'source_matched';officialStart:DatePoint|null;officialDeadline:DatePoint|null;leadDays:number;dependsOn:string[];link:string|null;detail?:string};
export type PreparationPlan={id:string;documentId:string;scholarshipId:string|null;title:string;category:string;sourceUrl:string;applicableSemester:string|null;officialStart:DatePoint|null;officialDeadline:DatePoint|null;partial:boolean;items:PreparationItem[]};
const storedPlans=data.plans as unknown as PreparationPlan[];
export const preparationPlans=[...storedPlans,...nationalPreparationPlans.filter(p=>!storedPlans.some(s=>s.id===p.id))];
export const preparationPlan=(id:string)=>preparationPlans.find(p=>p.id===id);
export const planForDocument=(id:string)=>preparationPlans.find(p=>p.documentId===id);
export function planForEvent(eventId:string){const e=academicEventData.records.find(e=>e.id===eventId);return e?planForDocument(e.documentId):undefined;}
export function planWindow(plan:PreparationPlan):OfficialPlanSource|null {
 if(plan.scholarshipId){const r=scholarshipData.records.find(r=>r.id===plan.scholarshipId);return r?scholarshipSource(r):null;}
 const e=academicEventData.records.find(e=>e.documentId===plan.documentId&&e.startDate===plan.officialStart?.date&&e.endDate===plan.officialDeadline?.date);return e?academicSource(e):null;
}
export function shiftDay(day:string,days:number){const d=new Date(day+'T12:00:00+09:00');d.setUTCDate(d.getUTCDate()+days);return todayKst(d);}
export function preparationPreview(plan:PreparationPlan,now=new Date()){
 const today=todayKst(now);
 const expired=(p:DatePoint|null)=>!!p&&(p.date<today||!!p.time&&Date.parse(`${p.date}T${p.time}:00+09:00`)<now.getTime());
 const deadline=plan.officialDeadline;
 const closed=expired(deadline);
 const dates=new Map<string,string|null>();
 const items=plan.items.map(item=>{
  const limit=item.officialDeadline??deadline;
  let suggestedDate:string|null=null;
  if(limit&&!expired(limit)){
   suggestedDate=shiftDay(limit.date,-item.leadDays);
   // For major applications, aim to finish preparatory work before opening.
   // Preserve any item-specific official dates and separate submission windows.
   if(plan.category==='전공 신청'&&plan.officialStart&&!item.officialStart&&!item.officialDeadline&&['check','document','writing','request'].includes(item.type)){
    const beforeOpening=shiftDay(plan.officialStart.date,-Math.max(1,item.leadDays));
    if(beforeOpening<suggestedDate)suggestedDate=beforeOpening;
   }
   if(plan.category==='전공 신청'&&plan.officialStart&&item.type==='submission'){
    const early=shiftDay(item.officialStart?.date??plan.officialStart.date,1);
    if(early<suggestedDate)suggestedDate=early;
   }
   if(suggestedDate<today)suggestedDate=today;
   const earliest=item.officialStart?.date??(item.type==='submission'?plan.officialStart?.date:null);
   if(earliest&&suggestedDate<earliest)suggestedDate=earliest;
   for(const id of item.dependsOn){const predecessor=dates.get(id);if(predecessor&&predecessor>suggestedDate)suggestedDate=predecessor;}
   if(suggestedDate>limit.date)suggestedDate=null;
  }
  dates.set(item.id,suggestedDate);
  return {...item,suggestedDate,expired:expired(limit)};
 });
 const urgent=!!deadline&&!closed&&deadline.date<=shiftDay(today,3);
 return {items,closed,urgent,message:closed?'공식 마감이 지났어요. 확인용 목록으로 이용할 수 있어요.':urgent?'마감이 가까워 충분한 준비 시간이 없을 수 있어요.':!deadline?'공식 마감일을 확인하지 못했어요. 날짜는 직접 정할 수 있어요.':''};
}
export type PreparationMeta={schemaVersion:1;groupId:string;planId:string;itemId:string;groupTitle:string;documentId:string;sourceUrl:string;type:PreparationItem['type']|'custom'|'official-window';requirement:PreparationItem['requirement'];condition:string|null;officialStart:DatePoint|null;officialDeadline:DatePoint|null;groupDeadline:DatePoint|null;recommendedDate:string|null;userDate:string|null;dateOrigin:'suggested'|'user'|'official'|'none';sourceEvidence:Evidence[];sourceStatus:'source_matched'|'personal';dependsOn:string[];link:string|null;detail?:string};
export type PreparationSelection={itemId:string;date:string|null};
export function validateSelection(plan:PreparationPlan,selections:PreparationSelection[]){
 const ids=new Set<string>();const selected=new Map(selections.map(s=>[s.itemId,s.date]));
 for(const choice of selections){const item=plan.items.find(i=>i.id===choice.itemId);if(!item||ids.has(choice.itemId))throw Error('선택한 준비 항목을 다시 확인해 주세요.');ids.add(choice.itemId);if(choice.date!==null&&!validDate(choice.date))throw Error('올바른 날짜를 입력해 주세요.');const limit=item.officialDeadline??plan.officialDeadline;if(choice.date&&limit&&choice.date>limit.date)throw Error('준비일은 해당 항목의 공식 마감일 이전으로 정해 주세요.');const start=item.officialStart?.date??(item.type==='submission'?plan.officialStart?.date:null);if(choice.date&&start&&choice.date<start)throw Error('신청·제출일은 공식 시작일 이후로 정해 주세요.');for(const dependency of item.dependsOn){const before=selected.get(dependency);if(choice.date&&before&&before>choice.date)throw Error('선행 준비 항목을 신청·제출보다 먼저 배치해 주세요.');}}
}

export function plansForSearch(result:SearchAnswer,question:string){
 if(result.retrieval?.status!=='available'||/취소/.test(question))return [];
 return [...new Set(result.excerpts?.map(e=>e.documentId).filter((id):id is string=>!!id))].flatMap(id=>{
  if(id==='course-guide'&&/변경|정정|철회/.test(question)||['leave','return'].includes(id)&&/입대|전역|제대|질병/.test(question)||id==='tuition-guide'&&/반환|환불|자퇴/.test(question))return [];
  const plan=planForDocument(id);return plan?[plan]:[];
 }).slice(0,3);
}
