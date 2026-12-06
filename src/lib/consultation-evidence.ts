import documents from '../data/official-documents.json';
import {academicEventData,applicationWindowStatus,type AcademicEvent,type DatePoint} from './administrative-data';
import {academicSource} from './official-calendar';
import {procedureOf,officialFragments} from './administrative-scope';
import type {Consultation} from './consultation';
import type {SearchAnswer} from './ai-contract';
export const questionAspect=(q:string)=>/언제|기간|마감|지났|일정|기말|중간/.test(q)?'period':/서류|준비물/.test(q)?'documents':/조건|자격|나도|할 수/.test(q)?'eligibility':/어디|방법|어떻게|절차/.test(q)?'method':/준비/.test(q)?'preparation':'overview';
export function eventWindow(event:AcademicEvent,now=new Date()){
 if(!academicSource(event))return 'unknown';
 const point=(end:boolean):DatePoint=>({date:end?event.endDate:event.startDate,time:end?event.endTime:event.startTime,timeZone:'Asia/Seoul',precision:(end?event.endTime:event.startTime)?'minute':'date',verificationStatus:'reviewed_against_source',sourceEvidence:event.sourceEvidence});
 return applicationWindowStatus({applicationStart:/마감|종료/.test(event.title)&&event.startDate===event.endDate?null:point(false),applicationDeadline:/시작/.test(event.title)&&event.startDate===event.endDate?null:point(true)},now);
}
export type DirectAnswer={lead:string;lines:string[];links:{url:string;title:string}[];next:string|null};
export function directConsultationAnswer(s:Consultation,result:SearchAnswer,now=new Date()):DirectAnswer|null{
 if(result.retrieval?.status==='unsupported')return null;
 const aspect=questionAspect(s.root),procedure=procedureOf(s.subtype??s.root);
 if(aspect==='period'&&s.intent==='graduation'){
  const guide=documents.find(d=>d.id==='graduation-guide')!;
  const line=guide.sections.find(sec=>sec.heading==='개요')!.text;
  const completed=academicEventData.records.find(e=>e.documentId==='notice-943876'&&academicSource(e));
  if(s.subtype==='학사학위수료자'&&s.semester==='2026-2'&&completed)return {lead:eventWindow(completed,now)==='closed'?'학사학위수료자의 해당 졸업 신청 기간이 종료되었어요.':'학사학위수료자의 2027년 2월 졸업 신청 마감일은 2027-01-31이에요.',lines:[`${completed.startDate} ~ ${completed.endDate}. 재학생에게 적용되는 기간은 아니에요.`],links:[{url:completed.sourceEvidence[0].sourceUrl,title:completed.title}],next:'마감 시각과 개인별 처리 상태는 공식 공고·포탈에서 확인해 주세요.'};
  if(s.subtype==='재학생')return {lead:'재학생의 해당 학기 확정 졸업 신청 마감일은 확보한 자료에서 확인하지 못했어요.',lines:[line],links:[{url:guide.url,title:guide.title}],next:'소속 대학의 졸업 신청 공지를 확인해 주세요. 수료자의 마감일을 대신 적용하지 않을게요.'};
  const lines=[`재학생: ${line}`],links=[{url:guide.url,title:guide.title}];
  if(s.semester==='2026-2'&&completed){lines.push(`학사학위수료자만 해당 — 2027년 2월 졸업 신청: ${completed.startDate} ~ ${completed.endDate}. 마감 시각은 별도 확인해 주세요.`);links.push({url:completed.sourceEvidence[0].sourceUrl,title:completed.title});}
  return {lead:'졸업 신청 기한은 재학생과 학사학위수료자가 달라요.',lines,links,next:'재학생인지 학사학위수료자인지 알려주세요. 확보한 자료에 없는 재학생의 확정 마감일은 다른 대상의 날짜로 대신 안내하지 않을게요.'};
 }
 if(aspect==='documents'&&s.intent==='leave'){
 const rows=(result.excerpts??[]).filter(e=>e.documentId==='leave'&&/신청방법/.test(e.heading));
 if(rows.length)return {lead:s.subtype==='입대휴학'?'입대휴학은 입영통지서 첫 장 등 입영 근거서류 제출이 필요해요.':'일반휴학의 별도 필수 제출서류 목록은 확보한 일반 안내에서 확인하지 못했어요.',lines:rows.map(e=>e.text),links:rows.map(e=>({url:e.url,title:e.title})),next:'해당 학기 휴·복학 공고와 개인별 추가 서류를 확인해 주세요.'};
 }
 const specific=procedure&&documents.filter(d=>procedureOf(d.title)===procedure&&(!s.semester||s.semester==='undecided'||!d.applicableSemester||d.applicableSemester===s.semester));
 const candidates=academicEventData.records.filter(e=>academicSource(e)&&e.applicableSemester===s.semester&&(
  procedure?procedureOf(e.title)===procedure&&(procedure!=='전공 신청'||/변경/.test(s.root)===/변경/.test(e.title)):
  s.intent==='calendar'?(/기말|학기말/.test(s.root)?/학기말.*시험|기말/.test(e.title):/중간/.test(s.root)?/중간.*시험/.test(e.title):false):
  s.intent==='course'?/수강신청/.test(e.title)&&(/변경|정정/.test((s.subtype??'')+' '+s.root)?/변경|정정/.test(e.title):!/변경|철회|교환|영문/.test(e.title)):
  s.intent==='leave'?/휴학/.test(e.title)&&(/입대/.test(s.subtype??'')?/입대/.test(e.title):!/입대|질병/.test(e.title)):
  s.intent==='return'?/복학/.test(e.title):s.intent==='tuition'?/등록/.test(e.title)&&!/휴학/.test(e.title):false));
 if(aspect==='period'&&candidates.length){
  // Different target groups/windows are not collapsed into one universal deadline.
  const windows=[...new Map(candidates.map(e=>[e.title+'|'+e.startDate+'|'+e.endDate,e])).values()];
  const states=windows.map(e=>eventWindow(e,now));
  const unique=new Set(states);
  const status=unique.size===1?states[0]:'unknown';
  const labels:Record<string,string>={closed:'신청 기간이 종료되었어요.',upcoming:'아직 신청 기간 전이에요.',within_window:'현재 신청 기간 중이에요.',deadline_day_time_unknown:'오늘이 마감일이에요. 마감 시각은 공식 공고에서 확인해 주세요.',start_day_time_unknown:'오늘부터 시작하는 일정이에요. 시작 시각은 공식 공고에서 확인해 주세요.',unknown:'확인된 일정은 다음과 같아요. 대상별 정확한 종료일은 추가 확인이 필요해요.'};
  const exam=s.intent==='calendar';
  const lines=windows.map(e=>`${e.title}: ${e.startDate}${e.startTime?' '+e.startTime:''}${e.endDate!==e.startDate||e.endTime?' ~ '+e.endDate+(e.endTime?' '+e.endTime:''):''}`);
  let next:string|null=windows.some(e=>/시작/.test(e.title)&&e.startDate===e.endDate)?'접수 시작일만 확인했어요. 정확한 마감일과 대상별 세부 기간은 해당 학기 공고를 확인해 주세요.':null;const links=windows.map(e=>({url:e.sourceEvidence[0].sourceUrl,title:e.title}));
  if(status==='closed'&&procedure&&s.semester){
   const [y,t]=s.semester.split('-').map(Number),semester=t===2?(y+1)+'-1':y+'-2';
   const later=academicEventData.records.find(e=>academicSource(e)&&e.applicableSemester===semester&&procedureOf(e.title)===procedure);
   next=later?`다음 ${semester}학기 신청 일정은 ${later.startDate}${later.startTime?' '+later.startTime:''} ~ ${later.endDate}${later.endTime?' '+later.endTime:''}예요. 공고에서 대상과 준비 항목을 확인해 주세요.`:'다음 학기의 정확한 신청 일정은 아직 확보한 공식 자료에서 확인하지 못했어요.';
   if(later)links.push({url:later.sourceEvidence[0].sourceUrl,title:later.title});
  }
  return {lead:exam?'공식 학사 일정에서 확인한 시험 기간이에요.':labels[status],lines,links:[...new Map(links.map(l=>[l.url,l])).values()],next};
 }
 if(specific&&specific.length&&['method','documents','eligibility','preparation'].includes(aspect)){
  const notices=specific.filter(d=>d.kind==='notice');
  const selected=notices.length?notices:specific;
  const pattern=aspect==='eligibility'?/지원자격|지원 자격|모집학과|승인 기준|승인기준|신청자격|신청 자격|불가대상/:/신청\s*방법|신청.*절차|제출\s*서류|구비\s*서류/;
  const fragments=selected.flatMap(d=>d.sections.flatMap(sec=>officialFragments(sec.heading,sec.text)).filter(p=>pattern.test(p.heading)).map(p=>({d,text:p.text})));
  if(fragments.length){
   const lines=fragments.slice(0,3).map(f=>f.text);
   return {lead:aspect==='eligibility'?'공고에서 확인한 신청 조건이에요. 개인별 최종 자격은 공고의 예외·제한도 확인해야 해요.':aspect==='documents'?'공고의 신청 방법에 명시된 작성·제출 항목이에요. 별도 서류가 없다고 단정하지는 않아요.':'공식 공고의 신청 방법이에요.',lines,links:[...new Map(fragments.map(f=>[f.d.url,{url:f.d.url,title:f.d.title}])).values()],next:aspect==='preparation'?'아래 준비 목록이 있으면 확인한 항목만 플래너에 추가할 수 있어요.':null};
  }
 }
 // A known start date is not an invented full application window. General procedures remain visible.
 return null;
}
