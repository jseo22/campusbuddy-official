'use client';
import {recordUsage} from '@/lib/usage-client';
import {forwardRef,useEffect,useImperativeHandle,useMemo,useRef,useState} from 'react';
import {advanceConsultation,consultationQuery,followup,generalQuery,scopeNotice,scopeResult,semesterLabel,safeConversationEvidence,type Consultation,type Followup} from '@/lib/consultation';
import type {SearchAnswer} from '@/lib/ai-contract';
import {ConsultationAnswer} from './consultation-answer';
import {directConsultationAnswer,questionAspect} from '@/lib/consultation-evidence';
import {BrowserAssistant} from './browser-assistant';
import {PreparationButton} from './preparation-button';
import {plansForSearch} from '@/lib/smart-planner';
import {preparationSummary} from '@/lib/consultation-preparation';
import {ConsultationPreparation} from './consultation-preparation';
type Turn={id:number;user?:string;prompt?:Followup|null;state:Consultation;result?:SearchAnswer;query?:string;notice?:string;error?:string};
export type ConsultationHandle={ask:(text:string)=>void};
export const ConsultationChat=forwardRef<ConsultationHandle,{campus:string;retrieve:(question:string,signal:AbortSignal)=>Promise<SearchAnswer>;onActiveChange:(active:boolean)=>void}>(function ConsultationChat({campus,retrieve,onActiveChange},ref){
 const [turns,setTurns]=useState<Turn[]>([]),[draft,setDraft]=useState(''),[loading,setLoading]=useState(false);
 const state=useRef<Consultation|null>(null),request=useRef<AbortController|null>(null),sequence=useRef(0),composer=useRef<HTMLInputElement>(null),lastTurn=useRef<HTMLDivElement>(null);
 const latest=turns[turns.length-1];
 const aiResult=useMemo(()=>latest?.result&&(directConsultationAnswer(latest.state,latest.result)||questionAspect(latest.state.root)==='period')?null:safeConversationEvidence(latest?.result??null),[latest]);
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{if(turns.length)lastTurn.current?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});},[turns,loading]);
 async function run(next:Consultation,user?:string){
  request.current?.abort();setLoading(false);const id=++sequence.current;state.current=next;onActiveChange(true);const prompt=followup(next);
  setTurns(t=>[...t.map(turn=>!turn.prompt&&!turn.result&&!turn.error?{...turn,notice:turn.notice??'새 질문으로 이어갈게요.'}:turn),{id,user,state:next,prompt}]);if(prompt){recordUsage('chat_clarification');return;}
  const controller=new AbortController();request.current=controller;setLoading(true);
  const query=consultationQuery(next);
  try{
   let result=scopeResult(await retrieve(query,controller.signal),next);
   if(controller.signal.aborted)return;
   if(!next.general&&next.intent&&result.retrieval?.status!=='unsupported'){
    // A semester without a notice can still have a general procedure. Never reuse another semester's notice.
    const general=scopeResult(await retrieve(generalQuery(next),controller.signal),next,true);
    if(general.excerpts?.length){
     if(!result.excerpts?.length)result=general;
     else {const excerpts=[...(result.excerpts??[]),...(general.excerpts??[])].filter((e,i,all)=>all.findIndex(x=>x.url===e.url&&x.heading===e.heading)===i);result={...result,excerpts,sources:[...new Map(excerpts.map(e=>[e.url,{url:e.url,title:e.title}])).values()]};}
    }
   }
   if(controller.signal.aborted)return;
   const note=scopeNotice(next,result);
   const effective=query;recordUsage('chat_response');
   setTurns(t=>t.map(turn=>turn.id===id?{...turn,result,query:effective,notice:note}:turn));
  }catch{if(!controller.signal.aborted)recordUsage('chat_error');if(!controller.signal.aborted)setTurns(t=>t.map(turn=>turn.id===id?{...turn,error:'공식 자료를 불러오지 못했어요. 입력한 상담 내용은 그대로예요.'}:turn));}
  finally{if(!controller.signal.aborted)setLoading(false);}
 }
 function ask(text:string){const clean=text.trim();if(!clean||clean.length>1000)return;if(clean==='직접 입력'){composer.current?.focus();return;}recordUsage(state.current?'chat_followup':'chat_submit');setDraft('');void run(advanceConsultation(state.current,clean,campus),clean);}
 useImperativeHandle(ref,()=>({ask}));
 function restart(){request.current?.abort();sequence.current++;state.current=null;setTurns([]);setDraft('');setLoading(false);onActiveChange(false);}
 function edit(field:'semester'|'type'){if(!state.current)return;const s={...state.current,stage:field,general:false,relative:false};if(field==='semester')s.semester=null;else s.subtype=null;void run(s);}
 if(!turns.length)return null;
 return <section className="consultation-chat" aria-label="버디와 행정 상담"><div className="chat-heading"><span className="buddy-avatar" aria-hidden="true">🧸</span><strong>버디와 함께 차근차근</strong><button className="text-button" onClick={restart}>새로운 상담</button></div>
 <div className="chat-history">{turns.map((turn,index)=><div key={turn.id} className="chat-turn" ref={index===turns.length-1?lastTurn:undefined}>{turn.user&&<div className="chat-user"><span className="sr-only">나: </span>{turn.user}</div>}<div className="chat-buddy"><span className="buddy-face" aria-hidden="true">🧸</span><div className="buddy-response">
 {turn.prompt&&<><p>{turn.prompt.text}</p>{index===turns.length-1&&<div className="reply-choices">{turn.prompt.choices.map(choice=><button key={choice} type="button" onClick={()=>ask(choice)}>{choice}</button>)}</div>}</>}
 {turn.notice&&<p className="consultation-note">{turn.notice}</p>}
 {turn.result&&preparationSummary(turn.state,turn.result)?<ConsultationPreparation state={turn.state} result={turn.result}/>:turn.result&&<><ConsultationAnswer result={turn.result} state={turn.state} query={turn.query??''}/><p className="beta-answer-note">{turn.result.retrieval?.status==='unsupported'?'현재 지원 범위 밖의 질문이에요.':turn.result.retrieval?.status==='not_found'||turn.result.retrieval?.status==='insufficient'?'확인 가능한 근거가 부족할 수 있어요.':'검색한 공식 자료가 질문의 모든 조건을 보장하지는 않아요.'} 신청 전 최신 공식 공지에서 대상과 기한을 확인해 주세요.</p>{turn.state.subtype!=='unsure'&&!(questionAspect(turn.state.root)==='period'&&directConsultationAnswer(turn.state,turn.result)?.lines.length===0)&&plansForSearch(turn.result,turn.query??'').filter(plan=>turn.state.intent!=='major'||!!turn.state.subtype&&plan.title.includes(turn.state.subtype)&&(!plan.applicableSemester||plan.applicableSemester===turn.state.semester)).map(plan=><PreparationButton key={plan.id} planId={plan.id}/>)}</>}
 {turn.error&&<div role="alert"><p>{turn.error}</p>{index===turns.length-1&&<button className="text-button" onClick={()=>void run(turn.state)}>다시 불러오기</button>}</div>}
 {!turn.prompt&&!turn.result&&!turn.error&&index===turns.length-1&&loading&&<p role="status">관련 공식 안내를 찾고 있어요…</p>}
 </div></div></div>)}</div>
 {latest?.state.semester&&<div className="consultation-selections"><span>{semesterLabel(latest.state.semester)}{latest.state.subtype&&latest.state.subtype!=='unsure'?' · '+latest.state.subtype:''}</span><button className="text-button" onClick={()=>edit('semester')}>학기 바꾸기</button>{['leave','major'].includes(latest.state.intent??'')&&<button className="text-button" onClick={()=>edit('type')}>유형 바꾸기</button>}</div>}
 <BrowserAssistant question={latest?.query??''} result={aiResult}/>
 <form className="chat-composer" onSubmit={e=>{e.preventDefault();ask(draft);}}><label className="sr-only" htmlFor="chat-reply">버디에게 답장</label><input id="chat-reply" ref={composer} value={draft} maxLength={1000} placeholder="답변하거나 다른 질문을 해보세요" onChange={e=>setDraft(e.target.value)}/><button className="primary" type="submit" disabled={!draft.trim()}>보내기</button></form>
 </section>;
});
