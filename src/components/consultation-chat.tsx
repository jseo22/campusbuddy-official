'use client';
import {recordUsage} from '@/lib/usage-client';
import {forwardRef,useEffect,useImperativeHandle,useMemo,useRef,useState} from 'react';
import {advanceConsultation,consultationQuery,followup,generalQuery,scopeNotice,scopeResult,semesterLabel,safeConversationEvidence,type Consultation} from '@/lib/consultation';
import type {SearchAnswer} from '@/lib/ai-contract';
import {conciseAnswer} from '@/lib/concise-answer';
import {OfficialHelp} from './official-help';
import {scholarshipMode} from '@/lib/scholarship-consultation';
import {ConsultationAnswer} from './consultation-answer';
import {directConsultationAnswer,questionAspect} from '@/lib/consultation-evidence';
import {BrowserAssistant} from './browser-assistant';
import {PreparationButton} from './preparation-button';
import {plansForSearch} from '@/lib/smart-planner';
import {preparationSummary} from '@/lib/consultation-preparation';
import {ConsultationPreparation} from './consultation-preparation';
import {HISTORY_KEY,emptyHistory,parseHistory,saveHistory,interrupted,updateConversation,type History,type Turn} from '@/lib/consultation-history';
export type ConsultationHandle={ask:(text:string)=>void};
export const ConsultationChat=forwardRef<ConsultationHandle,{campus:string;onCampusChange:(campus:string)=>void;retrieve:(question:string,signal:AbortSignal,campus?:string)=>Promise<SearchAnswer>;onActiveChange:(active:boolean)=>void}>(function ConsultationChat({campus,onCampusChange,retrieve,onActiveChange},ref){
 const [turns,setTurns]=useState<Turn[]>([]),[draft,setDraft]=useState(''),[loading,setLoading]=useState(false);
 const state=useRef<Consultation|null>(null),request=useRef<AbortController|null>(null),sequence=useRef(0),composer=useRef<HTMLInputElement>(null),scrollArea=useRef<HTMLDivElement>(null);
 const [history,setHistory]=useState<History>(emptyHistory),[storageError,setStorageError]=useState(''),[sidebar,setSidebar]=useState(false);
 const [menuId,setMenuId]=useState<string|null>(null),[action,setAction]=useState<'rename'|'delete'|null>(null),[titleDraft,setTitleDraft]=useState('');
 function closeMenu(){setMenuId(null);setAction(null);setTitleDraft('');}
 const historyRef=useRef<History>(emptyHistory()),turnsRef=useRef<Turn[]>([]),rawRef=useRef<string|null>(null),loaded=useRef(false),writable=useRef(true);
 function persist(next:History){historyRef.current=next;setHistory(next);if(!writable.current)return;try{rawRef.current=saveHistory(window.localStorage,rawRef.current,next);setStorageError('');}catch{writable.current=false;setStorageError('상담 기록을 저장하지 못했어요. 현재 화면에서만 유지돼요. 기존 저장 기록은 덮어쓰지 않았어요. 다른 탭에서 변경했다면 새로고침해 주세요.');}}
 function replaceTurns(next:Turn[]){turnsRef.current=next;setTurns(next);}
 function updateTurns(fn:(old:Turn[])=>Turn[]){const next=fn(turnsRef.current);replaceTurns(next);const id=historyRef.current.active??crypto.randomUUID();persist(updateConversation(historyRef.current,id,next));}
 useEffect(()=>{if(loaded.current)return;loaded.current=true;try{rawRef.current=window.localStorage.getItem(HISTORY_KEY);const h=parseHistory(rawRef.current);historyRef.current=h;const old=h.conversations.find(c=>c.id===h.active);const restored=interrupted(old?.turns??[]);turnsRef.current=restored;state.current=restored.at(-1)?.state??null;sequence.current=Math.max(0,...restored.map(t=>t.id));
 // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only restoration after hydration
 setHistory(h);setTurns(restored);setSidebar(window.matchMedia('(min-width: 851px)').matches);onActiveChange(restored.length>0);}catch{writable.current=false;setStorageError('기존 상담 기록을 읽을 수 없어요. 기존 데이터는 보존하고 현재 상담만 표시해요.');}},[onActiveChange]);
 const latest=turns[turns.length-1];
 const aiResult=useMemo(()=>latest?.result&&(preparationSummary(latest.state,latest.result)||directConsultationAnswer(latest.state,latest.result)||questionAspect(latest.state.root)==='period')?null:safeConversationEvidence(latest?.result??null),[latest]);
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{const area=scrollArea.current;if(area&&turns.length){const last=area.querySelector('.chat-turn:last-of-type')??Array.from(area.querySelectorAll('.chat-turn')).at(-1);if(last)area.scrollTop+=last.getBoundingClientRect().top-area.getBoundingClientRect().top-16;}},[turns,loading]);
 async function run(next:Consultation,user?:string){
  request.current?.abort();setLoading(false);const id=++sequence.current;state.current=next;onActiveChange(true);const prompt=followup(next);
  updateTurns(t=>[...t.map(turn=>!turn.prompt&&!turn.result&&!turn.error?{...turn,notice:turn.notice??'새 질문으로 이어갈게요.'}:turn),{id,user,state:next,prompt}]);if(prompt){recordUsage('chat_clarification');return;}
  const controller=new AbortController();request.current=controller;setLoading(true);
  const query=consultationQuery(next);
  try{
   let result=scopeResult(await retrieve(query,controller.signal,next.campus),next);
   if(controller.signal.aborted)return;
   if(!next.general&&next.intent&&result.retrieval?.status!=='unsupported'){
    // A semester without a notice can still have a general procedure. Never reuse another semester's notice.
    const general=scopeResult(await retrieve(generalQuery(next),controller.signal,next.campus),next,true);
    if(general.excerpts?.length){
     if(!result.excerpts?.length)result=general;
     else {const excerpts=[...(result.excerpts??[]),...(general.excerpts??[])].filter((e,i,all)=>all.findIndex(x=>x.url===e.url&&x.heading===e.heading)===i);result={...result,excerpts,sources:[...new Map(excerpts.map(e=>[e.url,{url:e.url,title:e.title}])).values()]};}
    }
   }
   if(controller.signal.aborted)return;
   const note=scopeNotice(next,result);
   const effective=query;recordUsage('chat_response');
   updateTurns(t=>t.map(turn=>turn.id===id?{...turn,result,query:effective,notice:note}:turn));
  }catch{if(!controller.signal.aborted)recordUsage('chat_error');if(!controller.signal.aborted)updateTurns(t=>t.map(turn=>turn.id===id?{...turn,error:'공식 자료를 불러오지 못했어요. 입력한 상담 내용은 그대로예요.'}:turn));}
  finally{if(!controller.signal.aborted)setLoading(false);}
 }
 function ask(text:string){const clean=text.trim();if(!loaded.current||!clean||clean.length>1000)return;if(clean==='직접 입력'){composer.current?.focus();return;}recordUsage(state.current?'chat_followup':'chat_submit');setDraft('');void run(advanceConsultation(state.current,clean,state.current?.campus??campus),clean);}
 useImperativeHandle(ref,()=>({ask}));
 function selectConversation(id:string|null){closeMenu();if(window.matchMedia('(max-width: 850px)').matches)setSidebar(false);request.current?.abort();sequence.current++;const h=historyRef.current;const next={...h,active:id,conversations:h.conversations.map(c=>c.id===h.active?{...c,turns:interrupted(turnsRef.current)}:c)};const chosen=next.conversations.find(c=>c.id===id);const restored=interrupted(chosen?.turns??[]);state.current=restored.at(-1)?.state??null;sequence.current=Math.max(sequence.current,...restored.map(t=>t.id));replaceTurns(restored);setDraft('');setLoading(false);persist(next);onActiveChange(restored.length>0);}
 function restart(){selectConversation(null);}
 function rename(id:string){const title=titleDraft.trim().slice(0,80);if(!title)return;persist({...historyRef.current,conversations:historyRef.current.conversations.map(x=>x.id===id?{...x,title}:x)});closeMenu();}
 function remove(id:string){if(historyRef.current.active===id)restart();persist({...historyRef.current,conversations:historyRef.current.conversations.filter(x=>x.id!==id)});closeMenu();}
 function clearAll(){if(!window.confirm('이 브라우저의 모든 상담 기록을 삭제할까요? 플래너는 유지돼요.'))return;request.current?.abort();sequence.current++;state.current=null;replaceTurns([]);setDraft('');setLoading(false);onActiveChange(false);try{window.localStorage.removeItem(HISTORY_KEY);rawRef.current=null;writable.current=true;historyRef.current=emptyHistory();setHistory(historyRef.current);setStorageError('');}catch{setStorageError('기록 삭제에 실패했어요. 브라우저의 사이트 데이터 설정에서 삭제할 수 있어요.');}}
 const historyPanel=<aside id="consultation-sidebar" className="consultation-sidebar" aria-label="상담 내역"><div className="history-toolbar"><button type="button" className="text-button" onClick={()=>{closeMenu();setSidebar(v=>!v);}} aria-expanded={sidebar}>{sidebar?'상담 내역 접기':'상담 내역 열기'}</button><button type="button" className="primary" onClick={restart}>+ 새 상담</button></div>{sidebar&&<><div className="history-list">{history.conversations.map(c=><div key={c.id} className="history-item" data-active={history.active===c.id}><button type="button" className="history-title" title={c.title} aria-current={history.active===c.id?'true':undefined} onClick={()=>selectConversation(c.id)}>{c.title}</button><button type="button" className="history-more" aria-label={`${c.title} 관리 메뉴`} aria-expanded={menuId===c.id} aria-controls={`history-actions-${c.id}`} onClick={()=>{if(menuId===c.id)closeMenu();else{setMenuId(c.id);setAction(null);setTitleDraft(c.title);}}}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg></button>{menuId===c.id&&<div id={`history-actions-${c.id}`} className="history-actions" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();closeMenu();}}}>{action==='rename'?<form onSubmit={e=>{e.preventDefault();rename(c.id);}}><label htmlFor={`history-name-${c.id}`}>상담 제목</label><input id={`history-name-${c.id}`} value={titleDraft} maxLength={80} onChange={e=>setTitleDraft(e.target.value)} autoFocus/><div className="history-action-row"><button type="submit" disabled={!titleDraft.trim()}>저장</button><button type="button" onClick={closeMenu}>취소</button></div></form>:action==='delete'?<><p>이 상담을 삭제할까요?</p><div className="history-action-row"><button type="button" className="history-danger" onClick={()=>remove(c.id)}>삭제</button><button type="button" onClick={closeMenu}>취소</button></div></>:<><button type="button" onClick={()=>setAction('rename')}>제목 변경</button><button type="button" className="history-danger" onClick={()=>setAction('delete')}>삭제</button></>}</div>}</div>)}{!history.conversations.length&&<p>저장된 상담이 없어요.</p>}</div><p className="history-note">상담은 이 브라우저에 자동 저장돼요. 다른 기기와 동기화되지 않아요. 공용 기기에서는 이용 후 삭제해 주세요.</p><button type="button" className="text-button" onClick={clearAll}>전체 상담 삭제</button></>}{storageError&&<p role="alert" className="storage-warning">{storageError}</p>}</aside>;

 function edit(field:'semester'|'type'){if(!state.current)return;const s={...state.current,stage:field,general:false,relative:false};if(field==='semester')s.semester=null;else s.subtype=null;void run(s);}
 
 return <div className="consultation-layout" data-sidebar={sidebar} onKeyDown={e=>{if(e.key==='Escape'&&sidebar&&window.matchMedia('(max-width: 850px)').matches){closeMenu();setSidebar(false);}}}>{sidebar&&<button className="history-backdrop" aria-label="상담 내역 닫기" onClick={()=>{closeMenu();setSidebar(false);}}/>}{sidebar&&historyPanel}<section className="consultation-chat" aria-label="버디와 행정 상담"><div className="chat-heading"><button type="button" className="text-button history-toggle" aria-expanded={sidebar} onClick={()=>{closeMenu();setSidebar(v=>!v);}} aria-label={sidebar?"상담 내역 닫기":"상담 내역 열기"} aria-controls={sidebar?"consultation-sidebar":undefined}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><span className="buddy-avatar" aria-hidden="true">🧸</span><strong>{history.conversations.find(c=>c.id===history.active)?.title??'버디와 함께 차근차근'}</strong><button className="text-button" onClick={restart}>새로운 상담</button></div>
 <div className="chat-history" ref={scrollArea} tabIndex={0} aria-label="상담 메시지">{!turns.length&&<p className="chat-empty-note">새 상담을 시작하거나 상담 내역에서 이전 대화를 선택해 주세요.</p>}{turns.map((turn,index)=><div key={turn.id} className="chat-turn">{turn.user&&<div className="chat-user"><span className="sr-only">나: </span>{turn.user}</div>}<div className="chat-buddy"><span className="buddy-face" aria-hidden="true">🧸</span><div className="buddy-response">
 {turn.prompt&&<><p>{turn.prompt.text}</p>{index===turns.length-1&&<div className="reply-choices">{turn.prompt.choices.map(choice=><button key={choice} type="button" onClick={()=>ask(choice)}>{choice}</button>)}</div>}</>}
 {turn.notice&&<p className="consultation-note">{turn.notice}</p>}
 {turn.result&&preparationSummary(turn.state,turn.result)?<ConsultationPreparation state={turn.state} result={turn.result}/>:turn.result&&<><ConsultationAnswer result={turn.result} state={turn.state} query={turn.query??''}/>{!(turn.result.retrieval?.status!=='unsupported'&&['open','personal'].includes(scholarshipMode(turn.state)??''))&&(turn.result.retrieval?.status!=='available'||(directConsultationAnswer(turn.state,turn.result)?.lines.length??conciseAnswer(turn.result,turn.query??'').length)===0)&&<OfficialHelp state={turn.state}/>}{turn.state.intent!=='scholarship'&&turn.state.subtype!=='unsure'&&questionAspect(turn.state.root)!=='period'&&plansForSearch(turn.result,turn.query??'').filter(plan=>turn.state.intent!=='major'||!!turn.state.subtype&&plan.title.includes(turn.state.subtype)&&(!plan.applicableSemester||plan.applicableSemester===turn.state.semester)).map(plan=><PreparationButton key={plan.id} planId={plan.id}/>)}</>}
 {turn.error&&<div role="alert"><p>{turn.error}</p>{index===turns.length-1&&<button className="text-button" onClick={()=>void run(turn.state)}>다시 불러오기</button>}</div>}
 {!turn.prompt&&!turn.result&&!turn.error&&index===turns.length-1&&loading&&<p role="status">관련 공식 안내를 찾고 있어요…</p>}
 </div></div></div>)}
 {latest?.state.semester&&<div className="consultation-selections"><span>{semesterLabel(latest.state.semester)}{latest.state.subtype&&latest.state.subtype!=='unsure'?' · '+latest.state.subtype:''}</span><button className="text-button" onClick={()=>edit('semester')}>학기 바꾸기</button>{['leave','major'].includes(latest.state.intent??'')&&<button className="text-button" onClick={()=>edit('type')}>유형 바꾸기</button>}</div>}
 <BrowserAssistant key={history.active??'new'} question={latest?.query??''} result={aiResult}/></div>
 <form className="chat-composer" onSubmit={e=>{e.preventDefault();ask(draft);}}><label className="chat-campus-picker"><span className="sr-only">캠퍼스 선택</span><select aria-label="캠퍼스 선택" title={turns.length?"현재 상담의 캠퍼스입니다. 변경하려면 새 상담을 시작하세요.":"캠퍼스 선택"} value={latest?.state.campus??campus} disabled={turns.length>0} onChange={e=>onCampusChange(e.target.value)}><option value="아직 선택하지 않음">캠퍼스</option><option value="신촌·국제">신촌·국제</option><option value="미래">미래</option></select></label><label className="sr-only" htmlFor="chat-reply">버디에게 답장</label><input id="chat-reply" ref={composer} value={draft} maxLength={1000} placeholder="답변하거나 다른 질문을 해보세요" onChange={e=>setDraft(e.target.value)}/><button className="primary" type="submit" disabled={!draft.trim()}>보내기</button></form>
 </section></div>;
});
