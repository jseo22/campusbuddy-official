import {ScholarshipConsultation} from './scholarship-consultation';
import {PreparationButton} from './preparation-button';
import {nationalPlanForConsultation} from '@/lib/national-scholarship-integration';
import {scholarshipMode} from '@/lib/scholarship-consultation';
import {directConsultationAnswer} from '@/lib/consultation-evidence';
import type {SearchAnswer} from '@/lib/ai-contract';
import {conciseAnswer} from '@/lib/concise-answer';
import {confirmedCalendarLine,generalQuery,type Consultation} from '@/lib/consultation';
import {SearchAnswerView} from './search-answer';
import {ScheduleSelection} from './schedule-selection';
import {resolveSource} from '@/lib/official-calendar';
export function ConsultationAnswer({result,state,query}:{result:SearchAnswer;state:Consultation;query:string}){
 const mode=scholarshipMode(state);
 if(result.retrieval?.status!=='unsupported'&&(mode==='open'||mode==='personal'))return <ScholarshipConsultation state={state}/>;
 const direct=directConsultationAnswer(state,result);
 const nationalPlan=mode==='national'&&result.retrieval?.status!=='unsupported'?nationalPlanForConsultation(state):null;
 if(direct)return <div className="consultation-overview"><p><strong>{direct.lead}</strong></p>{direct.lines.map((line,i)=><p key={i} style={{whiteSpace:'pre-line'}}>{line}</p>)}{direct.next&&<p>{direct.next}</p>}<div className="event-links">{direct.links.map(link=><a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.title} ↗</a>)}</div>{direct.officialEventIds?.map(id=>{const source=resolveSource({officialKind:"academic",officialEventId:id});return source&&<div className="chat-schedule-action" key={id}><ScheduleSelection title={source.title} identity={source.officialKind+':'+source.officialEventId} source={source}/></div>;})}{nationalPlan&&direct.links.some(l=>l.url===nationalPlan.sourceUrl)&&<PreparationButton planId={nationalPlan.id} newTab/>}{!mode&&<SearchAnswerView result={result} question={query} onlySources/>}</div>;
 const excerpts=result.excerpts??[];
 const maximum=state.general&&/최대|몇\s*학기/.test(state.root)?excerpts.filter(e=>/최대학기/.test(e.heading)):[];
 if(maximum.length)return <div className="general-rule"><p>입학 유형에 따라 달라요. 해당하는 기준을 확인해 주세요.</p>{maximum.map(e=><div key={e.url+e.heading}><p>{e.text}</p><a href={e.url} target="_blank" rel="noreferrer">공식 안내 ↗</a></div>)}</div>;
 if(state.general)return <SearchAnswerView result={result} question={query}/>;
 const general={...result,excerpts:excerpts.filter(e=>e.kind==='general-guidance')};
 const method=conciseAnswer(general,generalQuery(state));
 const dates=excerpts.filter(e=>e.kind==='academic-calendar'&&e.applicableSemester===state.semester).flatMap(e=>e.text.split('\n').filter(line=>line.includes(':')).map(text=>({text,heading:e.heading,url:e.url,confirmed:confirmedCalendarLine(e.documentId,text)}))).slice(0,4);
 if(!method.length&&!dates.length)return <SearchAnswerView result={result} question={query}/>;
 return <div className="consultation-overview">{method.length>0&&<><h3>신청 방법</h3>{method.map((line,i)=><div key={i}><p>{line.text}</p><a href={line.url} target="_blank" rel="noreferrer">공식 안내 ↗</a></div>)}</>}{dates.length>0&&<><h3>학교 일정에서 확인한 기간</h3><p className="consultation-note">신청 대상에 따라 기간이 다를 수 있어요. 해당하는 항목을 확인해 주세요.</p>{dates.map((line,i)=><div key={i}><small>{line.heading}{!line.confirmed?' · 날짜·대상 확인 필요':''}</small><p>{line.text}</p><a href={line.url} target="_blank" rel="noreferrer">공식 학사일정 ↗</a></div>)}</>}<SearchAnswerView result={result} question={query} onlySources/></div>;
}
