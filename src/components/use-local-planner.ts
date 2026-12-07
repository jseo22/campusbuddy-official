'use client';
import {recordUsage} from '@/lib/usage-client';
import {useCallback,useEffect,useState} from 'react';
import {TASKS_KEY,TASKS_EVENT,readTasks,addPersonalTasks,addOfficialTask,applyTaskChanges,addPreparationTasks,removePreparationGroup,addGroupPersonalTask,type Task} from '@/lib/planner-store';
import type {PreparationSelection} from '@/lib/smart-planner';
import type {SourceRef} from '@/lib/official-calendar';
export function useLocalPlanner(){
 const [tasks,setTasks]=useState<Task[]>([]),[ready,setReady]=useState(false),[error,setError]=useState(''),[writable,setWritable]=useState(false);
 const refresh=useCallback(()=>{try{const saved=readTasks(localStorage);setTasks(saved.tasks);const ok=['ok','empty'].includes(saved.status);setWritable(ok);if(!ok)setError('저장된 플래너를 안전하게 읽을 수 없어 원본을 보존했습니다.');}catch{setWritable(false);setError('브라우저 저장소에 접근할 수 없습니다.');}setReady(true);},[]);
 // Initialize from browser storage after mounting, then subscribe to storage events.
 // eslint-disable-next-line react-hooks/set-state-in-effect
 useEffect(()=>{refresh();const storage=(e:StorageEvent)=>{if(e.key===TASKS_KEY||e.key===null)refresh();};window.addEventListener('storage',storage);window.addEventListener(TASKS_EVENT,refresh);window.addEventListener('focus',refresh);return()=>{window.removeEventListener('storage',storage);window.removeEventListener(TASKS_EVENT,refresh);window.removeEventListener('focus',refresh);};},[refresh]);
 const run=<T,>(operation:()=>T):T|null=>{try{const before=readTasks(localStorage).tasks;const result=operation();const after=readTasks(localStorage).tasks;if(after.some(t=>!before.some(b=>b.id===t.id)))recordUsage('planner_add');if(after.some(t=>t.done&&before.some(b=>b.id===t.id&&!b.done)))recordUsage('planner_complete');if(before.some(t=>!after.some(a=>a.id===t.id)))recordUsage('planner_delete');setError('');window.dispatchEvent(new Event(TASKS_EVENT));return result;}catch(e){setError(e instanceof Error?e.message:'일정을 저장하지 못했습니다.');return null;}};
 return {tasks,ready,writable,error,addPreparation:(id:string,selection:PreparationSelection[],window:boolean)=>run(()=>addPreparationTasks(localStorage,id,selection,window)),removeGroup:(id:string)=>run(()=>removePreparationGroup(localStorage,id)),addGroupTask:(group:string,title:string)=>run(()=>addGroupPersonalTask(localStorage,group,title,crypto.randomUUID())),addPersonal:(items:Task[])=>run(()=>addPersonalTasks(localStorage,items)),addOfficial:(ref:SourceRef)=>run(()=>addOfficialTask(localStorage,ref)),changeTasks:(next:Task[])=>run(()=>applyTaskChanges(localStorage,tasks,next))};
}
