import {seniorAnswer} from './senior-consultation';
import {scholarshipDirect} from './scholarship-consultation';
import {resolveKnowledge,type KnowledgeField} from './administrative-knowledge';
import documents from '../data/official-documents.json';
import {academicEventData,applicationWindowStatus,type AcademicEvent,type DatePoint} from './administrative-data';
import {academicSource} from './official-calendar';
import {procedureOf,officialFragments} from './administrative-scope';
import type {Consultation} from './consultation';
import type {SearchAnswer} from './ai-contract';
import {isOfficialUrl} from './ai-contract';
import {expandedLines,officialHelp} from './expanded-search';
import {expandedCategory} from './question-normalization';
export const questionAspect=(q:string)=>/언제|기간|마감|지났|일정|기말|중간|개강|종강|방학|날짜/.test(q)?'period':/서류|준비물/.test(q)?'documents':/조건|자격|나도|할 수/.test(q)?'eligibility':/어디|방법|어떻게|절차/.test(q)?'method':/준비/.test(q)?'preparation':'overview';
export function eventWindow(event:AcademicEvent,now=new Date()){
 if(!academicSource(event))return 'unknown';
 const point=(end:boolean):DatePoint=>({date:end?event.endDate:event.startDate,time:end?event.endTime:event.startTime,timeZone:'Asia/Seoul',precision:(end?event.endTime:event.startTime)?'minute':'date',verificationStatus:'reviewed_against_source',sourceEvidence:event.sourceEvidence});
 return applicationWindowStatus({applicationStart:/마감|종료/.test(event.title)&&event.startDate===event.endDate?null:point(false),applicationDeadline:/시작/.test(event.title)&&event.startDate===event.endDate?null:point(true)},now);
}
export type DirectAnswer={lead:string;lines:string[];links:{url:string;title:string}[];next:string|null;officialEventIds?:string[]};
export function directConsultationAnswer(s:Consultation,result:SearchAnswer,now=new Date()):DirectAnswer|null{
 if(result.retrieval?.status==='unsupported')return null;
 const senior=seniorAnswer(s);if(senior)return senior;
 const scholarship=scholarshipDirect(s,now);if(scholarship)return scholarship;
 if(expandedCategory(s.root)||['exchange','credit','grade','certificate','dorm','attendance','support'].includes(s.intent??'')){
  const query=[s.subtype??'',s.intent==='exchange'?'교환학생':s.intent==='credit'?'학점인정':s.intent==='certificate'?'증명서':s.intent==='dorm'?'기숙사':s.intent==='grade'?'성적':s.intent==='attendance'?'출석 인정':'',s.root].join(' ');
  const rows=expandedLines(result,query),period=questionAspect(s.root)==='period';
  const missing=period&&!!s.semester;
  if(s.intent==='dorm'&&/국제\s*캠퍼스|송도/.test(query))return {lead:'확보한 생활관 자료는 신촌캠퍼스 대상이에요. 국제캠퍼스 기숙사의 일정과 조건은 확인하지 못했어요.',lines:[],links:[],next:'국제캠퍼스 생활관의 해당 학기 공고를 확인해 주세요.'};
  if(s.intent==='support'&&/취업|진로|장애학생|심리\s*상담|시설/.test(query)){
   const ids=/시설/.test(query)?['facility-guide']:['student-support'];
   const d=documents.find(d=>ids.includes(d.id));
   const center=/장애학생/.test(query)?'장애학생지원센터':/심리\s*상담/.test(query)?'심리상담센터':null;
   const section=center&&d?.sections.find(sec=>sec.text.includes(center));
   return {lead:section?`공식 조직 안내에서 ${center}를 확인했어요.`:'질문에 해당하는 구체적인 지원·예약 방법은 확보한 자료에서 확인하지 못했어요.',lines:[],links:d?[{url:d.url,title:d.title}]:[],next:'이용 방법과 문의처는 공식 부서 안내를 확인해 주세요.'};
  }
  if(s.intent==='credit'&&!/교환|파견|편입/.test(query))return {lead:'어떤 학점인정 절차가 필요한가요?',lines:[],links:officialHelp(query),next:'편입학점인지 해외파견 학점인지 알려주세요. 서로 다른 규정을 대신 적용하지 않을게요.'};
  return {lead:missing?`${s.semester} ${s.intent==='exchange'?'파견 학기의 확정 모집 일정':'학기의 확정 기간'}은 확보한 공식 자료에서 확인하지 못했어요.`:rows.length?'공식 안내에서 확인한 내용이에요.':'질문에 직접 답하는 공식 본문은 아직 확보하지 못했어요.',lines:missing?[]:rows.map(r=>r.text),links:rows.length?[...new Map(rows.map(r=>[r.url,{url:r.url,title:r.title}])).values()]:officialHelp(query),next:missing?'아래 공식 부서에서 해당 학기 모집 공고를 확인해 주세요. 일반 안내의 통상 시기를 확정 마감일로 대신 안내하지 않을게요.':/나도|가능|자격|조건/.test(s.root)?'개인별 최종 자격은 해당 공고의 전체 조건과 예외를 확인해 주세요.':rows.length?null:'관련 공식 부서에서 모집 공고·신청 안내를 확인해 주세요.'};
 }
 const aspect=questionAspect(s.root),procedure=procedureOf(s.subtype??s.root);
 const knowledgeProcedure=s.intent==='leave'&&s.subtype==='질병휴학'?'질병휴학':s.intent==='major'&&procedure==='졸업예정자 복수전공'?procedure:null;
 if(knowledgeProcedure&&s.stage==='ready'&&!/대학원|석사|박사|미래\s*캠퍼스|취소|철회|변경|반환/.test(s.root)){
  const field:KnowledgeField|null=aspect==='documents'?'documents':aspect==='method'?'method':aspect==='eligibility'?'eligibility':aspect==='period'&&knowledgeProcedure==='졸업예정자 복수전공'?'period':null;
  const facts=resolveKnowledge(knowledgeProcedure,s.semester==='undecided'?null:s.semester,s.campus);
  const entry=field?facts[field]:null;
  if(entry){const f=entry.fact;return {lead:entry.status==='historical'?`해당 학기의 ${aspect==='period'?'확정 일정':'확정 정보'}은 확인하지 못했어요. ${f.semester} 공지의 과거 참고 정보예요.`:entry.status==='general'?'학교 공식 일반 안내에서 확인한 내용이에요. 최신 적용 여부는 공지를 확인해 주세요.':`${f.semester} 해당 학기 공지에서 확인한 내용이에요.`,lines:[f.value],links:[{url:f.source.url,title:f.source.title}],next:entry.status==='historical'?'과거 공지이므로 현재 신청 조건이나 마감일로 확정할 수 없어요.':'신촌·국제 학부 기준이며, 세부 조건과 예외는 공식 공지를 확인해 주세요.'};}
 }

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
 if(aspect==='documents'&&s.intent==='leave'&&s.subtype!=='질병휴학'){
 const rows=(result.excerpts??[]).filter(e=>e.documentId==='leave'&&/신청방법/.test(e.heading));
 if(rows.length)return {lead:s.subtype==='입대휴학'?'입대휴학은 입영통지서 첫 장 등 입영 근거서류 제출이 필요해요.':'일반휴학의 별도 필수 제출서류 목록은 확보한 일반 안내에서 확인하지 못했어요.',lines:rows.map(e=>e.text),links:rows.map(e=>({url:e.url,title:e.title})),next:'해당 학기 휴·복학 공고와 개인별 추가 서류를 확인해 주세요.'};
 }
 if(s.intent==='leave'&&s.subtype==='질병휴학'&&aspect==='period'){
  const rows=academicEventData.records.filter(e=>e.applicableSemester===s.semester&&/질병\s*휴학/.test(e.title)&&e.campus==='신촌·국제'&&e.degreeLevel==='학부'&&e.verificationStatus==='reviewed_against_source'&&e.status==='needs_confirmation'&&e.sourceEvidence.some(p=>p.verificationStatus==='reviewed_against_source'&&p.quote.includes('질병휴학')&&isOfficialUrl(p.sourceUrl))).sort((a,b)=>a.startDate.localeCompare(b.startDate));
  return {lead:rows.length?'학교 학사 일정에서 질병휴학 접수 날짜를 확인했어요.':'해당 학기의 질병휴학 확정 기간을 확인하지 못했어요.',lines:rows.map(e=>`${e.title}: ${e.startDate}`),links:[...new Map(rows.map(e=>[e.sourceEvidence[0].sourceUrl,{url:e.sourceEvidence[0].sourceUrl,title:'공식 학사 일정'}])).values()],next:'개인별 적용 대상과 마감 시각은 공식 공지에서 확인해 주세요. 일반휴학 일정과 구분해 안내해요.'};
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
  return {lead:exam?'공식 학사 일정에서 확인한 시험 기간이에요.':labels[status],lines,links:[...new Map(links.map(l=>[l.url,l])).values()],next,officialEventIds:s.campus==='미래'||/대학원|석사|박사|미래\s*캠퍼스/.test(s.root)?[]:windows.filter(e=>e.campus==='신촌·국제'&&e.degreeLevel==='학부'&&eventWindow(e,now)!=='closed').map(e=>e.id)};
 }
 if(specific&&specific.length&&['method','documents','eligibility','preparation'].includes(aspect)){
  const notices=specific.filter(d=>d.kind==='notice');
  const selected=notices.length?notices:specific;
  const pattern=aspect==='eligibility'?/지원자격|지원 자격|모집학과|승인 기준|승인기준|신청자격|신청 자격|불가대상/:/신청\s*방법|신청.*절차|제출\s*서류|구비\s*서류/;
  const fragments=selected.flatMap(d=>d.sections.flatMap(sec=>officialFragments(sec.heading,sec.text)).filter(p=>pattern.test(p.heading)).map(p=>({d,text:p.text})));
  if(fragments.length){
   const patternLine=aspect==='eligibility'?/자격|대상|학기|학점|제한|불가/:aspect==='documents'?/서류|작성|제출|첨부/:/포탈|포털|로그인|신청.*→|제출|접속/;
   const lines=[...new Set(fragments.flatMap(f=>f.text.split(/\r?\n/).map(t=>t.trim()).filter(t=>t.length>=8&&t.length<=280&&patternLine.test(t)&&!/^\|+$/.test(t))))].slice(0,4);
   if(!lines.length)return null;
   return {lead:aspect==='eligibility'?'공고에서 확인한 신청 조건이에요. 개인별 최종 자격은 공고의 예외·제한도 확인해야 해요.':aspect==='documents'?'공고의 신청 방법에 명시된 작성·제출 항목이에요. 별도 서류가 없다고 단정하지는 않아요.':'공식 공고의 신청 방법이에요.',lines,links:[...new Map(fragments.map(f=>[f.d.url,{url:f.d.url,title:f.d.title}])).values()],next:aspect==='preparation'?'아래 준비 목록이 있으면 확인한 항목만 플래너에 추가할 수 있어요.':null};
  }
 }
 // For narrow questions use exact sections of the stored official guides, not arbitrary ranked snippets.
 const guideAnswer=(id:string,heading:RegExp,select:(text:string)=>string[]=text=>text.split('\n'),lead='공식 일반 안내에서 확인한 내용이에요.',next:string|null=null):DirectAnswer|null=>{
  const d=documents.find(d=>d.id===id);const section=d?.sections.find(sec=>heading.test(sec.heading));
  if(!d||!section||!isOfficialUrl(d.url))return null;
  const lines=select(section.text).filter(Boolean);return lines.length?{lead,lines,links:[{url:d.url,title:d.title}],next}:null;
 };
 if(aspect==='period'&&s.intent==='calendar'&&/개강|종강|방학/.test(s.root)){
  const pattern=/개강/.test(s.root)?/[:：]\s*개강\s*$/:/종강/.test(s.root)?/[:：]\s*종강\s*$/:/[:：]\s*(?:겨울|여름)방학\s*시작/;
  const d=documents.find(d=>d.id===`calendar-${s.semester}`);
  const lines=d?.sections.flatMap(sec=>sec.text.split('\n').filter(l=>pattern.test(l)).map(l=>`${sec.heading} — ${l}`))??[];
  if(d&&lines.length)return {lead:'공식 학사일정 원문에서 찾은 참고 일정이에요.',lines,links:[{url:d.url,title:d.title}],next:'아직 별도 검토가 완료되지 않은 일정이므로 원문에서 최종 확인해 주세요.'};
 }
 if(aspect==='period'&&s.semester&&s.semester!=='undecided')return {lead:`${s.semester} 학기의 질문에 해당하는 확정 일정을 확인하지 못했어요.`,lines:[],links:helpLinks(s,result),next:'다른 학기나 다른 신청 절차의 일정을 대신 안내하지 않을게요.'};
 if(s.intent==='leave'&&/최대|몇\s*학기/.test(s.root)&&s.general){const rows=(result.excerpts??[]).filter(e=>/최대학기/.test(e.heading));if(rows.length)return {lead:'입학 유형에 따라 달라요. 해당하는 기준을 확인해 주세요.',lines:rows.map(e=>e.text),links:rows.map(e=>({url:e.url,title:e.title})),next:null};}
 if(s.intent==='tuition'&&/반환\s*기준/.test(s.root)){
  if(/입학포기/.test(s.root))return guideAnswer('tuition-guide',/등록금 반환 · 입학포기반환/,t=>t.split('\n').slice(0,1),'입학포기 반환 기준이에요.');
  if(/휴학|자퇴/.test(s.root))return guideAnswer('tuition-guide',/등록금 반환 · 휴학반환/,t=>t.split('\n').slice(0,6),'휴학·자퇴 반환 기준 참고 안내예요.','입학포기와 등록 상태별 예외는 별도로 확인해 주세요.');
  return {lead:'등록금 반환은 사유에 따라 기준이 달라요.',lines:[],links:helpLinks(s,result),next:'휴학, 자퇴, 입학포기, 장학금 차액 중 어떤 반환인지 알려주세요.'};
 }
 if(s.intent==='tuition'&&aspect==='method'&&!s.subtype&&!/반환|환불|자퇴|고지서|납부\s*확인|자율경비|추가\s*등록|초과|분할|분납|연체/.test(s.root))return guideAnswer('tuition-guide',/^납부방법/,t=>t.split('\n').slice(0,4));
 if(s.intent==='major'&&s.subtype==='부전공'&&aspect==='method')return guideAnswer('minor-guide',/부전공/,t=>t.split('\n').filter(l=>/미리 신청하지|졸업사정 시|허용되지/.test(l)),undefined,'전공별 이수요건과 제한 학과는 원문을 확인해 주세요.');
 if(s.intent==='graduation'&&/조기졸업/.test(s.root)&&aspect==='eligibility')return guideAnswer('graduation-guide',/^조기졸업$/,t=>t.split('\n'));
 if(s.intent==='graduation'&&aspect==='method'&&!/조기|연기|취소|변경/.test(s.root)&&s.subtype!=='학사학위수료자'&&(!s.semester||s.semester==='2026-2'))return guideAnswer('notice-944360',/졸업신청 확인 및 변경/,t=>t.split('\n').filter(l=>/^2\. 신청 방법/.test(l)||(/수료/.test(s.root)?/^■ 수료 신청:/:/^■ 졸업 신청:/).test(l)),'2027년 2월 학부 졸업신청 확인 및 변경 공고의 신청 경로예요.','해당 학기의 재학생 대상 공고를 확인해 주세요. 이 안내는 현재 접수 중이라는 뜻이 아니에요.');
 if(s.intent==='scholarship'&&/학비\s*지원.*(?:뭐야|무엇|종류)/.test(s.root))return guideAnswer('scholarship-guide',/장학금 안내/,t=>t.split('\n').slice(1,4),'장학금과 학자금 대출 안내를 확인할 수 있어요.','지원 대상과 신청 기간은 장학금별로 달라요. 나의 장학금 메뉴에서 공고를 살펴보세요.');
 if(s.intent==='major'&&s.subtype==='졸업예정자 복수전공'&&aspect==='overview'&&(!s.semester||s.semester==='2027-1'))return guideAnswer('notice-944804',/졸업예정자 복수전공/,t=>t.split('\n').filter(l=>/본 대학교 2027년 2월 졸업예정자|수료예정자, 기 수료자|재학생 신분|최소 3학기 이상|학위증서는 복수전공/.test(l)),'2027학년도 1학기 졸업예정자 복수전공 공고의 주요 내용이에요.','다른 학기에는 해당 학기의 공고를 확인해 주세요.');
 if(s.intent==='course'&&/철회|취소/.test(s.root+' '+s.subtype))return {lead:'수강신청 취소와 수강철회는 절차가 다를 수 있어요.',lines:[],links:helpLinks(s,result),next:'수강변경 기간의 취소인지, 학기 중 수강철회인지 확인해 주세요.'};
 if(s.intent==='course'&&aspect==='method')return {lead:'수강신청 안내에서 질문에 해당하는 구체적인 조작 절차는 확인하지 못했어요.',lines:[],links:helpLinks(s,result),next:'해당 학기 학부 수강신청 및 변경 공고와 수강편람을 확인해 주세요.'};
 // A known start date is not an invented full application window. General procedures remain visible.
 return null;
}

function helpLinks(s:Consultation,result:SearchAnswer){
 const ids:Record<string,string[]>={leave:['leave'],return:['return'],scholarship:['scholarship-guide'],course:['course-guide'],graduation:['graduation-guide'],major:s.subtype==='부전공'?['minor-guide']:s.subtype==='캠퍼스내 복수전공'?['intra-major-guide']:[],tuition:['tuition-guide'],calendar:['calendar-2026-2','calendar-2027-1']};
 const links=[...result.sources,...documents.filter(d=>(ids[s.intent??'']??[]).includes(d.id)).map(d=>({url:d.url,title:d.title}))];
 return [...new Map(links.filter(l=>isOfficialUrl(l.url)).map(l=>[l.url,l])).values()];
}
