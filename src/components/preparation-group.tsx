'use client';
import {ShareTools} from './share-tools';
import {useState,type ReactNode} from 'react';
import type {Task} from '@/lib/planner-store';
import {useLocalPlanner} from './use-local-planner';
export function PreparationGroup({tasks,children}:{tasks:Task[];children:ReactNode}){
 const planner=useLocalPlanner(),[confirm,setConfirm]=useState(false),[title,setTitle]=useState(''),[adding,setAdding]=useState(false);
 const group=tasks[0].preparation!,items=tasks.filter(t=>t.preparation?.type!=='official-window'),done=items.filter(t=>t.done).length;
 return <details className="preparation-group" open><summary><strong>{group.groupTitle}</strong><span>{done} / {items.length}개 준비</span></summary><div className="prep-group-summary">{group.groupDeadline&&<p>공식 마감 {group.groupDeadline.date}{group.groupDeadline.time?' '+group.groupDeadline.time:''}</p>}<progress aria-label={group.groupTitle+' 준비 진행률'} value={done} max={items.length||1}/><a href={group.sourceUrl} target="_blank" rel="noreferrer">공식 공고 ↗</a></div>{children}<div className="prep-group-actions"><ShareTools kind="plan" id={group.planId}/><button className="text-button" onClick={()=>setAdding(!adding)}>직접 할 일 추가 +</button><button className="text-button" onClick={()=>setConfirm(!confirm)}>그룹 삭제</button></div>{adding&&<form onSubmit={e=>{e.preventDefault();if(planner.addGroupTask(group.groupId,title)){setTitle('');setAdding(false);}}}><label>할 일<input aria-label={group.groupTitle+' 새 할 일'} value={title} maxLength={180} onChange={e=>setTitle(e.target.value)} required/></label><button type="submit" className="primary">그룹에 추가</button></form>}{confirm&&<div><p>이 준비 목록과 안의 할 일을 삭제할까요?</p><button className="text-button" onClick={()=>planner.removeGroup(group.groupId)}>그룹 삭제 확인</button> <button className="text-button" onClick={()=>setConfirm(false)}>취소</button></div>}{planner.error&&<p role="alert">{planner.error}</p>}</details>;
}
