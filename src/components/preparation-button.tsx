'use client';
import {recordUsage} from '@/lib/usage-client';
import {ShareTools} from './share-tools';
import {Modal} from './modal';
import {PreparationDetails} from './preparation-details';
import {useState} from 'react';
import {preparationPlan,preparationPreview,planWindow,validateSelection,type PreparationSelection} from '@/lib/smart-planner';
import {useLocalPlanner} from './use-local-planner';
import {hasOfficialTask} from '@/lib/planner-store';
export function PreparationButton({planId,newTab=false}:{planId:string;newTab?:boolean}){
 const plan=preparationPlan(planId),planner=useLocalPlanner();
 const [open,setOpen]=useState(false),[selection,setSelection]=useState<Record<string,{checked:boolean;date:string|null}>>({}),[includeWindow,setIncludeWindow]=useState(true),[message,setMessage]=useState('');
 if(!plan)return null;
 const preview=open?preparationPreview(plan):{items:[],message:''}; const groupId='preparation:'+plan.id;
 const existing=planner.tasks.filter(t=>t.preparation?.groupId===groupId);
 const windowSource=planWindow(plan),windowSaved=!!windowSource&&hasOfficialTask(planner.tasks,windowSource);
 const windowOnly=newTab&&includeWindow&&!!windowSource&&!windowSaved;
 const navigation=newTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 const choices:PreparationSelection[]=plan.items.filter(i=>selection[i.id]?.checked&&!existing.some(t=>t.preparation?.itemId===i.id)).map(i=>({itemId:i.id,date:selection[i.id].date}));
 let error='';try{validateSelection(plan,choices);}catch(e){error=e instanceof Error?e.message:'날짜를 확인해 주세요.';}
 function show(){if(!plan)return;if(!open)recordUsage('preparation_view');const fresh=preparationPreview(plan);setSelection(Object.fromEntries(fresh.items.map(i=>[i.id,{checked:i.requirement!=='conditional',date:i.suggestedDate}])));setMessage('');setOpen(!open);}
 return <div className="preparation-entry"><button type="button" className="prepare-button" aria-expanded={open} onClick={show}>신청 준비하기</button>{open&&<Modal label={plan.title+' 준비 목록'} onClose={()=>setOpen(false)}><section className="preparation-preview" aria-label={plan.title+' 준비 목록 미리보기'}><h4>{plan.title}</h4><ShareTools kind="plan" id={plan.id}/>{plan.officialDeadline&&<p><strong>공식 마감 {plan.officialDeadline.date}{plan.officialDeadline.time?' '+plan.officialDeadline.time:''}</strong></p>}{preview.message&&<p className="preparation-notice">{preview.message}</p>}<p className="prep-hint">권장 준비일은 버디의 제안이에요. 필요한 항목만 선택하고 날짜를 바꿔 보세요.</p><div className="prep-choices">{preview.items.map(item=>{
 const saved=existing.some(t=>t.preparation?.itemId===item.id);
 return <article key={item.id}><label className="prep-choice"><input type="checkbox" aria-label={item.title+' 선택'} disabled={saved} checked={saved||selection[item.id]?.checked||false} onChange={e=>{const checked=e.target.checked;setSelection(s=>({...s,[item.id]:{...s[item.id],checked}}));}}/><span>{item.title}{saved&&<small>이미 추가됨</small>}</span></label>
 <PreparationDetails condition={item.condition} conditional={item.requirement==='conditional'} detail={item.detail} deadline={item.officialDeadline} recommended={item.requirement==='recommended'} link={item.link??item.sourceEvidence[0]?.sourceUrl??plan.sourceUrl} dateLabel={selection[item.id]?.date===item.suggestedDate&&item.suggestedDate?'권장 준비일':'내 준비일'}><input type="date" aria-label={item.title+' 준비일'} disabled={saved} value={selection[item.id]?.date??''} onInput={e=>{const date=e.currentTarget.value||null;setSelection(s=>({...s,[item.id]:{...s[item.id],date}}));}}/></PreparationDetails></article>;
 })}</div>{planWindow(plan)&&<label className="include-window"><input type="checkbox" checked={windowSaved||includeWindow} disabled={windowSaved} onChange={e=>setIncludeWindow(e.target.checked)}/>공식 신청 기간도 캘린더에 표시{windowSaved?' (이미 추가됨)':''}</label>}<p className="prep-hint">첨부자료의 추가 조건·예외는 공고에서 확인해 주세요.</p>{(error||message||planner.error)&&<p role="status">{error||message||planner.error}</p>}<div className="prep-actions"><button className="primary" disabled={!planner.ready||!planner.writable||(!choices.length&&!windowOnly)||!!error} onClick={()=>{if(!choices.length&&windowOnly&&windowSource){const saved=planner.addOfficial(windowSource);if(saved)setMessage('공식 일정을 플래너에 추가했어요.');return;}const saved=planner.addPreparation(plan.id,choices,includeWindow);if(saved)setMessage(saved.added+'개 할 일을 플래너에 추가했어요.');}}>선택한 항목 플래너에 추가</button><a href="/planner" {...navigation}>내 플래너·캘린더 보기 →</a>{message&&<a href="/calendar" {...navigation}>학교 일정 보기 →</a>}<button className="text-button" onClick={()=>setOpen(false)}>닫기</button></div></section></Modal>}</div>;
}

