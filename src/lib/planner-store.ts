import {validDate} from './calendar-utils';
import {resolveSource,sourceSnapshot,officialUrl,type SourceRef,type OfficialPlanSource} from './official-calendar';
export const TASKS_KEY='campusbuddy.official.tasks.v1';
export const TASKS_EVENT='campusbuddy:tasks-change';
export type Task={id:string;title:string;done:boolean;topic:string;startDate?:string;endDate?:string;official?:boolean;officialKind?:SourceRef['officialKind'];officialEventId?:string;sourceUrl?:string;applicableSemester?:string|null;category?:string;addedAt?:string;sourceSnapshot?:string;officialSnapshotVersion?:1;startTime?:string|null;endTime?:string|null};
export type TaskStorage=Pick<Storage,'getItem'|'setItem'>;
function validTask(t:unknown):t is Task {
 if(!t||typeof t!=='object')return false;
 const r=t as Task;
 if(typeof r.id!=='string'||typeof r.title!=='string'||typeof r.done!=='boolean'||typeof r.topic!=='string')return false;
 if(r.startDate!==undefined&&!validDate(r.startDate)||r.endDate!==undefined&&!validDate(r.endDate)||r.startDate&&r.endDate&&r.startDate>r.endDate)return false;
 if(r.official===undefined||r.official===false)return true;
 return r.official===true&&['academic','scholarship'].includes(r.officialKind??'')&&typeof r.officialEventId==='string'&&officialUrl(r.sourceUrl)&&!!r.startDate&&!!r.endDate&&typeof r.category==='string'&&typeof r.addedAt==='string'&&Number.isFinite(Date.parse(r.addedAt))&&typeof r.sourceSnapshot==='string'&&r.officialSnapshotVersion===1;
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
 storage.setItem(TASKS_KEY,JSON.stringify(next));return next;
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
  return updated;
 }));
}
export function savedSourceState(task:Task,current:OfficialPlanSource|null=task.officialKind&&task.officialEventId?resolveSource({officialKind:task.officialKind,officialEventId:task.officialEventId}):null) {
 if(!task.official)return 'personal';
 if(!current)return 'unavailable';
 return task.sourceSnapshot===sourceSnapshot(current)&&task.title===current.title&&task.startDate===current.startDate&&task.endDate===current.endDate&&task.sourceUrl===current.sourceUrl&&(task.startTime??null)===current.startTime&&(task.endTime??null)===current.endTime?'current':'changed';
}
