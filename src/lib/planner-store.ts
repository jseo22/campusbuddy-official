import {trackPlanner,storedBasicProfile} from './engagement';
import {preparationPlan,preparationPreview,validateSelection,planWindow,type PreparationMeta,type PreparationSelection} from './smart-planner';
import {validDate} from './calendar-utils';
import {resolveSource,sourceSnapshot,officialUrl,type SourceRef,type OfficialPlanSource} from './official-calendar';
export const TASKS_KEY='campusbuddy.official.tasks.v1';
export const TASKS_EVENT='campusbuddy:tasks-change';
export type Task={id:string;title:string;done:boolean;topic:string;startDate?:string;endDate?:string;official?:boolean;officialKind?:SourceRef['officialKind'];officialEventId?:string;sourceUrl?:string;applicableSemester?:string|null;category?:string;addedAt?:string;sourceSnapshot?:string;officialSnapshotVersion?:1;startTime?:string|null;endTime?:string|null;preparation?:PreparationMeta};
export type TaskStorage=Pick<Storage,'getItem'|'setItem'>;
function validTask(t:unknown):t is Task {
 if(!t||typeof t!=='object')return false;
 const r=t as Task;
 if(typeof r.id!=='string'||typeof r.title!=='string'||typeof r.done!=='boolean'||typeof r.topic!=='string')return false;
 if(r.startDate!==undefined&&!validDate(r.startDate)||r.endDate!==undefined&&!validDate(r.endDate)||r.startDate&&r.endDate&&r.startDate>r.endDate)return false;
 if(r.preparation!==undefined&&!validPreparation(r.preparation))return false;
 if(r.official===undefined||r.official===false)return true;
 return r.official===true&&['academic','scholarship'].includes(r.officialKind??'')&&typeof r.officialEventId==='string'&&officialUrl(r.sourceUrl)&&!!r.startDate&&!!r.endDate&&typeof r.category==='string'&&typeof r.addedAt==='string'&&Number.isFinite(Date.parse(r.addedAt))&&typeof r.sourceSnapshot==='string'&&r.officialSnapshotVersion===1;
}
function validPreparation(m:PreparationMeta){
 const date=(d:unknown)=>d===null||typeof d==='object'&&!!d&&validDate((d as {date?:unknown}).date)&&((d as {time?:unknown}).time===null||typeof (d as {time?:unknown}).time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String((d as {time?:unknown}).time)));
 return !!m&&m.schemaVersion===1&&typeof m.groupId==='string'&&typeof m.planId==='string'&&typeof m.itemId==='string'&&typeof m.groupTitle==='string'&&typeof m.documentId==='string'&&officialUrl(m.sourceUrl)&&['check','document','writing','request','procedure','submission','custom','official-window'].includes(m.type)&&['required','conditional','recommended'].includes(m.requirement)&&['suggested','user','official','none'].includes(m.dateOrigin)&&[m.recommendedDate,m.userDate].every(d=>d===null||validDate(d))&&[m.officialStart,m.officialDeadline,m.groupDeadline].every(date)&&Array.isArray(m.dependsOn)&&m.dependsOn.every(d=>typeof d==='string')&&Array.isArray(m.sourceEvidence)&&m.sourceEvidence.every(e=>typeof e.quote==='string'&&officialUrl(e.sourceUrl))&&['source_matched','personal'].includes(m.sourceStatus)&&(m.link===null||officialUrl(m.link))&&(m.condition===null||typeof m.condition==='string')&&(m.sourceStatus==='personal'?m.type==='custom':m.sourceEvidence.length>0);
}
export function readTasks(storage:TaskStorage):{status:'ok'|'empty'|'invalid'|'unavailable';tasks:Task[]} {
 let raw:string|null;
 try{raw=storage.getItem(TASKS_KEY);}catch{return {status:'unavailable',tasks:[]};}
 if(raw===null)return {status:'empty',tasks:[]};
 try{const data:unknown=JSON.parse(raw);if(!Array.isArray(data)||!data.every(validTask)||new Set(data.map(t=>t.id)).size!==data.length)return {status:'invalid',tasks:[]};return {status:'ok',tasks:data};}catch{return {status:'invalid',tasks:[]};}
}
export function mutateTasks(storage:TaskStorage,change:(tasks:Task[])=>Task[]) {
 const saved=readTasks(storage);if(!['ok','empty'].includes(saved.status))throw Error('저장된 플래너를 안전하게 읽을 수 없어 원본을 보존했습니다.');
 const next=change(saved.tasks);if(!next.every(validTask)||new Set(next.map(t=>t.id)).size!==next.length)throw Error('일정 형식을 확인해 주세요.');
 for(const t of next){const m=t.preparation;if(!m||!t.endDate||m.type==='official-window')continue;const limit=m.officialDeadline??m.groupDeadline;if(m.type==='submission'&&m.officialStart&&t.endDate<m.officialStart.date)throw Error('제출일은 공식 시작일 이후로 정해 주세요.');if(limit&&t.endDate>limit.date&&m.type!=='custom')throw Error('준비일은 공식 마감일 이전으로 정해 주세요.');for(const before of next.filter(p=>p.preparation?.groupId===m.groupId&&m.dependsOn.includes(p.preparation.itemId))){if(before.endDate&&before.endDate>t.endDate)throw Error('선행 준비를 신청·제출보다 먼저 배치해 주세요.');}}
 storage.setItem(TASKS_KEY,JSON.stringify(next));trackPlanner(storage,saved.tasks,next,storedBasicProfile(storage));return next;
}
export function addPersonalTasks(storage:TaskStorage,items:Task[]){return mutateTasks(storage,current=>[...current,...items.filter(item=>!current.some(t=>t.id===item.id))]);}
export function hasOfficialTask(tasks:Task[],ref:SourceRef){return tasks.some(t=>t.official&&t.officialKind===ref.officialKind&&t.officialEventId===ref.officialEventId);}
export function addOfficialTask(storage:TaskStorage,ref:SourceRef,now=new Date()) {
 const source=resolveSource(ref);if(!source)throw Error('검토·날짜·출처가 확인된 일정만 추가할 수 있습니다.');
 let added=false;
 const tasks=mutateTasks(storage,current=>{
  if(hasOfficialTask(current,source))return current;
  added=true;
  return [...current,{id:`official:${source.officialKind}:${source.officialEventId}`,title:source.title,done:false,topic:source.category,startDate:source.startDate,endDate:source.endDate,official:true,officialKind:source.officialKind,officialEventId:source.officialEventId,sourceUrl:source.sourceUrl,applicableSemester:source.applicableSemester,category:source.category,addedAt:now.toISOString(),sourceSnapshot:sourceSnapshot(source),officialSnapshotVersion:1,startTime:source.startTime,endTime:source.endTime}];
 });return {tasks,added};
}
// Apply only edits/deletions relative to this view; retain tasks added in other views.
export function applyTaskChanges(storage:TaskStorage,base:Task[],next:Task[]) {
 return mutateTasks(storage,current=>current.filter(t=>!base.some(b=>b.id===t.id)||next.some(n=>n.id===t.id)).map(t=>{
  const before=base.find(b=>b.id===t.id),after=next.find(n=>n.id===t.id);if(!before||!after)return t;
  const updated={...t};if(before.done!==after.done)updated.done=after.done;
  if(!t.official){if(before.startDate!==after.startDate)updated.startDate=after.startDate;if(before.endDate!==after.endDate)updated.endDate=after.endDate;}
  if(t.preparation&&!t.official&&(before.startDate!==after.startDate||before.endDate!==after.endDate)){const date=after.endDate??after.startDate??null;updated.preparation={...t.preparation,userDate:date,dateOrigin:date?'user':'none'};const limit=t.preparation.officialDeadline??t.preparation.groupDeadline;if(date&&limit&&date>limit.date&&t.preparation.type!=='custom')throw Error('준비일은 공식 마감일 이전으로 정해 주세요.');}
  return updated;
 }));
}
export function savedSourceState(task:Task,current:OfficialPlanSource|null=task.officialKind&&task.officialEventId?resolveSource({officialKind:task.officialKind,officialEventId:task.officialEventId}):null) {
 if(!task.official)return 'personal';
 if(!current)return 'unavailable';
 return task.sourceSnapshot===sourceSnapshot(current)&&task.title===current.title&&task.startDate===current.startDate&&task.endDate===current.endDate&&task.sourceUrl===current.sourceUrl&&(task.startTime??null)===current.startTime&&(task.endTime??null)===current.endTime?'current':'changed';
}

export function addPreparationTasks(storage:TaskStorage,planId:string,selections:PreparationSelection[],includeWindow=true,now=new Date()){
 const plan=preparationPlan(planId);if(!plan||!selections.length)throw Error('추가할 준비 항목을 선택해 주세요.');validateSelection(plan,selections);
 const preview=preparationPreview(plan,now),groupId='preparation:'+plan.id;
 let added=0;
 const tasks=mutateTasks(storage,current=>{
  const next=[...current];
  for(const choice of selections){const item=plan.items.find(i=>i.id===choice.itemId)!;const id=groupId+':'+item.id;if(next.some(t=>t.id===id))continue;
   const suggested=preview.items.find(i=>i.id===item.id)!.suggestedDate;
   const meta:PreparationMeta={schemaVersion:1,groupId,planId:plan.id,itemId:item.id,groupTitle:plan.title,documentId:plan.documentId,sourceUrl:plan.sourceUrl,type:item.type,requirement:item.requirement,condition:item.condition,officialStart:item.officialStart??(item.type==='submission'?plan.officialStart:null),officialDeadline:item.officialDeadline,groupDeadline:plan.officialDeadline,recommendedDate:suggested,userDate:choice.date!==suggested?choice.date:null,dateOrigin:choice.date===null?'none':choice.date===suggested?'suggested':'user',sourceEvidence:item.sourceEvidence,sourceStatus:item.sourceStatus,dependsOn:item.dependsOn,link:item.link,detail:item.detail};
   next.push({id,title:item.title,done:false,topic:plan.category,...(choice.date?{startDate:choice.date,endDate:choice.date}:{}),preparation:meta});added++;
  }
  const source=includeWindow?planWindow(plan):null;
  if(source&&!hasOfficialTask(next,source))next.push({id:'official:'+source.officialKind+':'+source.officialEventId,title:source.title,done:false,topic:source.category,startDate:source.startDate,endDate:source.endDate,official:true,officialKind:source.officialKind,officialEventId:source.officialEventId,sourceUrl:source.sourceUrl,applicableSemester:source.applicableSemester,category:source.category,addedAt:now.toISOString(),sourceSnapshot:sourceSnapshot(source),officialSnapshotVersion:1,startTime:source.startTime,endTime:source.endTime,preparation:{schemaVersion:1,groupId,planId:plan.id,itemId:'official-window',groupTitle:plan.title,documentId:plan.documentId,sourceUrl:plan.sourceUrl,type:'official-window',requirement:'required',condition:null,officialStart:plan.officialStart,officialDeadline:plan.officialDeadline,groupDeadline:plan.officialDeadline,recommendedDate:null,userDate:null,dateOrigin:'official',sourceEvidence:plan.officialDeadline?.sourceEvidence??[],sourceStatus:'source_matched',dependsOn:[],link:plan.sourceUrl}});
  return next;
 });return {tasks,added,groupId};
}
export function removePreparationGroup(storage:TaskStorage,groupId:string){return mutateTasks(storage,current=>current.filter(t=>t.preparation?.groupId!==groupId));}
export function addGroupPersonalTask(storage:TaskStorage,groupId:string,title:string,id:string){if(!title.trim()||title.length>180)throw Error('할 일 제목을 확인해 주세요.');return mutateTasks(storage,current=>{const original=current.find(t=>t.preparation?.groupId===groupId);if(!original?.preparation)throw Error('준비 목록을 다시 열어 주세요.');if(current.some(t=>t.id===id))return current;return [...current,{id,title:title.trim(),topic:original.topic,done:false,preparation:{...original.preparation,itemId:id,type:'custom',requirement:'recommended',condition:null,officialStart:null,officialDeadline:null,recommendedDate:null,userDate:null,dateOrigin:'none',sourceEvidence:[],sourceStatus:'personal',dependsOn:[],detail:undefined,link:null}}];});}
