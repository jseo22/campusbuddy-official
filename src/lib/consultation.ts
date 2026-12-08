import {seniorTopic} from './senior-consultation';
import {resolveKnowledge} from './administrative-knowledge';
import {procedureOf} from './administrative-scope';
import {expandedCategory,normalizeQuestion} from './question-normalization';
import events from '../data/academic-events.json';
import documents from '../data/official-documents.json';
import {requestedSemester} from './local-search';
import type {SearchAnswer} from './ai-contract';
import {academicSource} from './official-calendar';

export type Intent='leave'|'return'|'scholarship'|'course'|'graduation'|'major'|'tuition'|'calendar'|'exchange'|'credit'|'grade'|'certificate'|'dorm'|'attendance'|'support';
export type Consultation={intent:Intent|null;semester:string|null;subtype:string|null;major:string|null;root:string;stage:'semester'|'type'|'major'|'ready';general:boolean;relative:boolean;campus:string};
export type Followup={text:string;choices:string[]};
const labels:Record<Intent,string>={leave:'휴학',return:'복학',scholarship:'장학금',course:'수강신청',graduation:'졸업',major:'전공 신청',tuition:'등록금',calendar:'학사 일정',exchange:'교환학생',credit:'학점인정',grade:'성적·학점',certificate:'증명서',dorm:'기숙사',attendance:'출석 인정',support:'학생 지원'};
export const semesterLabel=(s:string)=>s==='undecided'?'아직 정하지 않았어요':s.replace(/^(\d{4})-([12])$/,'$1학년도 $2학기');
export function intentOf(q:string):Intent|null{
 q=normalizeQuestion(q);
 const extra=expandedCategory(q);const map:Record<string,Intent>={'교환학생':'exchange','학점인정':'credit','성적·학점':'grade','증명서':'certificate','기숙사':'dorm','출석·공결':'attendance','학생 지원':'support'};
 if(extra)return map[extra];
 if(/등록금|등록\s*기간|추가\s*등록|납부/.test(q))return 'tuition';
 if(/복학|복교|학교.{0,4}(돌아|복귀)/.test(q))return 'return';
 if(/휴학|학업.{0,4}(쉬|중단)/.test(q))return 'leave';
 if(/장학|학비\s*지원|국장/.test(q))return 'scholarship';
 if(/수강|과목.{0,4}신청/.test(q))return 'course';
 if(/마일리지|대기\s*(?:순번|번호)|초과\s*수강/.test(q))return 'course';
 if(/복수\s*전공|이중\s*전공|부전공|연계전공|융합심화전공|전공\s*(신청|변경)|소속\s*변경/.test(q))return 'major';
 if(/졸업|수료/.test(q))return 'graduation';
 if(/학사\s*일정|기말|중간고사|개강|종강|방학/.test(q))return 'calendar';
 return null;
}
export function semesterChoices(now=new Date()){
 const current=requestedSemester('이번 학기',now)!;
 const serial=(s:string)=>Number(s.slice(0,4))*2+Number(s.slice(-1))-1;
 const from=(n:number)=>`${Math.floor(n/2)}-${n%2+1}`;
 const center=serial(current);
 const actual=events.records.map(e=>e.applicableSemester).filter((s):s is string=>!!s&&/^20\d{2}-[12]$/.test(s));
 return [...new Set([current,from(center+1),from(center+2),...actual.filter(s=>serial(s)>=center-1&&serial(s)<=center+2)])].sort().map(semesterLabel);
}
// Offer only types literally present in our official guidance.
const leaveTypes=['일반휴학','입대휴학','질병휴학'].filter(t=>documents.some(d=>d.id==='leave'&&d.sections.some(s=>s.heading.includes(t))||d.kind==='academic-calendar'&&d.sections.some(s=>s.text.includes(t))));
function explicitType(q:string,intent:Intent|null){
 if(intent==='scholarship')return /국가\s*근로/.test(q)?'국가근로장학금':/국가\s*장학금|국장/.test(q)?'국가장학금':/성적\s*우수|진리\s*장학금/.test(q)?'성적우수장학금':/연세\s*장학금/.test(q)?'연세장학금':null;
 if(intent==='exchange')return /방문학생/.test(q)?'방문학생':/단기|여름|겨울|방학/.test(q)?'단기 해외파견':/정규|교환학생/.test(q)?'정규학기 교환학생':null;
 if(intent==='leave')return /입대|군휴학|군대/.test(q)?'입대휴학':/질병\s*휴학/.test(q)?'질병휴학':/일반\s*휴학/.test(q)?'일반휴학':null;
 if(intent==='graduation')return /수료자/.test(q)?'학사학위수료자':/재학생/.test(q)?'재학생':null;
 if(intent==='return')return /전역|제대/.test(q)?'전역 예정자 복학':null;
 if(intent==='major'||intent==='tuition')return procedureOf(q);
 if(intent==='credit')return /교환|파견/.test(q)?'교환학생 학점인정':/편입/.test(q)?'편입 학점인정':null;
 if(intent==='dorm')return /국제\s*캠퍼스|송도/.test(q)?'국제캠퍼스 기숙사':/신촌/.test(q)?'신촌 기숙사':null;
 if(intent==='certificate')return /창구|대리|방문/.test(q)?'창구 발급':/인터넷|온라인/.test(q)?'인터넷 발급':null;
 if(intent==='course')return /철회|취소/.test(q)?'수강철회':/변경|정정/.test(q)?'수강신청 변경':/수강신청/.test(q)?'수강신청':null;
 return null;
}
// A broad scholarship request is a new scope, not a continuation of a named award.
export function scholarshipScopeText(q:string){return q.replace(/(?:국가\s*근로\s*장학금|국가\s*장학금|국장|성적\s*우수\s*장학금|진리\s*장학금|연세\s*장학금|주거안정\s*장학금|한마음\s*장학금)(?:\s*(?:은|는|을|를))?\s*(?:말고|제외하고|제외한|빼고|이외에?)/g,' ');}
export function advanceConsultation(previous:Consultation|null,input:string,campus:string,now=new Date()):Consultation{
 const normalized=normalizeQuestion(input);
 const q=normalized.replace(/국장(?=\s|은|이|을|도|신청|기간|언제|마감|$)/g,'국가장학금'),detected=intentOf(q);
 // A new named topic starts a new scope. Plain follow-up text belongs to the pending question.
 const scholarshipText=scholarshipScopeText(q);
 const namedScholarship=explicitType(scholarshipText,'scholarship');
 const broadScholarship=detected==='scholarship'&&!namedScholarship&&(/장학|국장/.test(scholarshipText))&&(/추천|맞는|적합|나한테|나에게|내게|내가|나도|아무|전체|다른|어떤|종류|지금|현재|모집\s*중/.test(scholarshipText)||scholarshipText!==q);
 const continuing=!!previous&&(!detected||detected===previous.intent)&&!broadScholarship;
 const state:Consultation=continuing?{...previous,campus}:{intent:detected,semester:null,subtype:null,major:null,root:q,stage:'ready',general:false,relative:false,campus};
 if(campus==='미래'||/대학원|석사|박사|미래\s*캠퍼스/.test(q)){state.general=true;state.root=q;state.stage='ready';return state;}
 const answering=continuing&&previous.stage!=='ready'&&!(detected==='scholarship'&&/추천|맞는|적합|신청\s*방법|조건|자격|기준|서류|기간|마감|언제|지금|현재/.test(scholarshipText));
 const general=/최대|몇\s*학기|차이|종류|어떤\s*것|개념|뜻|반환\s*기준/.test(q)&&!/언제|기간|마감/.test(q)||/뭐야|무엇/.test(q)&&!/조건|서류|준비|신청|언제|기간|마감/.test(q)&&!state.semester||state.intent==='major'&&/졸업예정자 복수전공이 뭐야/.test(q)&&!state.semester||['credit','grade','certificate','attendance','support'].includes(state.intent??'')&&!/20\d{2}|언제|기간|마감/.test(q)||state.intent==='exchange'&&/요건|IELTS|토플|TOEFL|가능|지원할 수/.test(q)&&!/언제|기간|마감|일정/.test(q);
 const scholarshipSemesterOnly=continuing&&state.intent==='scholarship'&&/^(?:20\d{2}\s*(?:학년도|년)?\s*[12]\s*학기|20\d{2}\s*[-./]\s*[12]|이번\s*학기|다음\s*학기)[?.!\s]*$/.test(q);
 if(!scholarshipSemesterOnly&&(!answering||/언제|지났|마감|기간|어디|서류|조건|준비/.test(q))){state.root=q;state.general=general;}
 const shorthand=/^(20\d{2})\s*[-./]\s*([12])$/.exec(q);
 let semester=requestedSemester(q,now)||(shorthand?shorthand[1]+'-'+shorthand[2]:null);
 if(continuing&&previous.stage==='ready'&&!previous.relative&&previous.semester&&previous.semester!=='undecided'&&/다음\s*학기/.test(q)){
 const [y,t]=previous.semester.split('-').map(Number);semester=t===2?(y+1)+'-1':y+'-2';
 }
 if(semester){state.semester=semester;state.relative=/다음\s*학기|이번\s*학기/.test(q)&&!continuing;}
 if(/아직 정하지|학기.*모르|학기 미정/.test(q)){state.semester='undecided';state.relative=false;}
 const subtype=answering&&previous.stage==='type'&&state.intent==='leave'&&q==='일반'?'일반휴학':explicitType(state.intent==='scholarship'?scholarshipText:q,state.intent);if(subtype)state.subtype=subtype;
 if(broadScholarship)state.subtype=null;
 if(seniorTopic(q,state.intent)){state.root=q;state.stage='ready';state.relative=false;state.general=!state.semester;return state;}
 if(continuing&&state.intent==='graduation'&&subtype&&q.length<20&&!/언제|기간|마감/.test(q))state.root=previous.root;
 if(answering&&previous.stage==='type'&&/잘 모르/.test(q))state.subtype='unsure';
 if(answering&&previous.stage==='major'&&!detected&&q.length<=80)state.major=q;
 if(answering&&previous.stage==='semester'&&semester&&!/다음\s*학기|이번\s*학기/.test(q))state.relative=false;
 if(state.intent==='major'&&/준비|신청|기간|언제|서류|조건|자격|어떻게|방법/.test(state.root)&&!/차이|종류|개념|뜻/.test(state.root)&&(/복수\s*전공|이중\s*전공/.test(state.root)||state.subtype?.includes('복수전공'))){
  state.general=false;
  if(!state.subtype){state.stage='type';return state;}
  if(!state.semester||state.relative){state.stage='semester';return state;}
  state.stage='ready';return state;
 }
 if(broadScholarship){state.general=!state.semester;state.relative=false;state.stage='ready';return state;}
 if(state.intent==='scholarship'&&state.subtype&&/^(국가장학금|성적우수장학금)$/.test(state.subtype)&&!/언제|기간|마감|일정|날짜|놓쳤|지났/.test(state.root)){state.general=!state.semester;state.relative=false;state.stage='ready';return state;}
 if(state.intent==='scholarship'&&(/지금|현재|오늘|모집\s*중|나한테|나에게|내게|나도|내가|맞는|추천|지원\s*받고\s*싶|평점|성적/.test(state.root)&&!/언제|기간|마감|놓쳤|지났/.test(state.root))){state.general=!state.semester;state.relative=false;state.stage='ready';return state;}
 if(state.general){state.semester=null;state.relative=false;state.stage='ready';return state;}
 if(/어디|방법|어떻게|서류|조건|자격|준비/.test(q)&&!state.semester&&!/언제|기간|마감|일정/.test(q))state.general=true;
 if(state.general){state.stage='ready';return state;}
 if(state.intent&&(!state.semester||state.relative))state.stage='semester';
 else if(state.intent==='leave'&&!state.subtype||state.intent==='major'&&!state.subtype||state.intent==='exchange'&&!state.subtype)state.stage='type';

 else state.stage='ready';
 return state;
}
export function followup(s:Consultation,now=new Date()):Followup|null{
 if(s.stage==='semester')return {text:s.relative&&s.semester?`${semesterLabel(s.semester)}를 말씀하신 걸까요?`:s.intent==='exchange'?'어느 학기에 해외 파견을 희망하나요?':s.intent==='leave'?'어느 학기에 휴학할 예정인가요?':s.intent==='major'&&s.subtype?.includes('복수전공')?'어느 학기의 복수전공을 준비하고 있나요?':`어느 학기의 ${s.intent?labels[s.intent]:'학교 행정'} 안내가 필요한가요?`,choices:[...new Set([...(s.relative&&s.semester?[semesterLabel(s.semester)]:[]),...semesterChoices(now)]),'아직 정하지 않았어요','직접 입력']};
 if(s.stage==='type'&&s.intent==='major'&&/복수\s*전공|이중\s*전공/.test(s.root))return {text:'어떤 복수전공을 준비하고 있나요?',choices:['캠퍼스내 복수전공','캠퍼스간 복수전공','졸업예정자 복수전공','잘 모르겠어요']};
 if(s.stage==='type')return s.intent==='exchange'?{text:'정규학기 교환학생인가요, 단기 해외파견인가요?',choices:['정규학기 교환학생','단기 해외파견']}:s.intent==='leave'?{text:'어떤 휴학을 생각하고 있나요?',choices:[...leaveTypes,'잘 모르겠어요']}:{text:'어떤 전공 신청 제도인가요?',choices:['캠퍼스내 복수전공','캠퍼스간 복수전공','졸업예정자 복수전공','부전공','캠퍼스내 소속변경','잘 모르겠어요']};
 if(s.stage==='major')return {text:'지원하려는 학과나 전공을 알려주세요. 아직 정하지 않았다면 그렇게 적어도 괜찮아요.',choices:[]};
 return null;
}
export function consultationQuery(s:Consultation){
 if(!s.intent||s.general&&!s.semester&&/최대|몇\s*학기|차이|종류|개념|뜻/.test(s.root))return s.root;
 const semester=s.semester&&s.semester!=='undecided'?semesterLabel(s.semester):'';
 return `${semester} ${s.intent==='certificate'?labels[s.intent]+' '+(s.subtype??''):s.subtype&&s.subtype!=='unsure'?s.subtype:labels[s.intent]} ${s.major??''} ${s.root.slice(0,650)}`.trim();
}
export function generalQuery(s:Consultation){return `${s.subtype&&s.subtype!=='unsure'?s.subtype:s.intent?labels[s.intent]:''} 신청 방법`;} 
export function scopeResult(result:SearchAnswer,s:Consultation,generalOnly=false):SearchAnswer{
 if(result.retrieval?.status==='unsupported')return result;
 const calendarTerms:Record<Intent,RegExp>={leave:/휴학/,return:/복학/,scholarship:/장학/,course:/수강/,graduation:/졸업|수료/,major:/전공/,tuition:/등록|납부/,calendar:/./,exchange:/교환|파견/,credit:/학점인정/,grade:/성적/,certificate:/증명/,dorm:/기숙사/,attendance:/출석/,support:/학생 지원/};
 const excerpts=(result.excerpts??[]).map(e=>{
  if(e.kind!=='academic-calendar'||!s.intent)return e;
  const lines=e.text.split('\n').filter(line=>{
   if(!calendarTerms[s.intent!].test(line))return false;
   if(s.intent==='leave'&&s.subtype==='일반휴학'&&/입대|군휴학|질병/.test(line))return false;
   if(s.intent==='leave'&&s.subtype==='질병휴학'&&!/질병휴학/.test(line))return false;
   if(s.intent==='leave'&&s.subtype==='입대휴학'&&!/입대|군휴학/.test(line))return false;
   if(s.intent==='return'&&s.subtype==='전역 예정자 복학'&&!/전역|제대/.test(line))return false;
   return !(s.intent==='tuition'&&/휴학/.test(line));
  });return {...e,text:lines.join('\n')};
 }).filter(e=>{
  if(!e.text?.trim())return false;
  if(s.intent==='major'&&s.subtype&&s.subtype!=='unsure'&&procedureOf(s.subtype)&&procedureOf(e.title??'')!==procedureOf(s.subtype))return false;
  if(s.intent==='major'&&(!s.subtype||s.subtype==='unsure')&&/복수\s*전공/.test(s.root)&&procedureOf(e.title??'')==='전공 신청')return false;
  if(!s.general&&(!s.semester||s.semester==='undecided')&&e.kind!=='general-guidance')return false;
  if(s.intent==='leave'&&s.subtype==='unsure'&&e.kind!=='general-guidance')return false;
  if(generalOnly&&e.kind!=='general-guidance')return false;
  if(s.semester&&s.semester!=='undecided'&&e.applicableSemester&&e.applicableSemester!==s.semester&&!(e.kind==='academic-calendar'&&e.text.includes(s.semester+'학기')))return false;
  if(s.intent==='leave'&&e.documentId==='return'||s.intent==='return'&&e.documentId==='leave')return false;
  if(s.intent==='leave'&&s.subtype==='입대휴학'&&e.documentId==='leave'&&!e.heading.includes('입대휴학'))return false;
  if(s.intent==='leave'&&s.subtype==='일반휴학'&&e.documentId==='leave'&&!e.heading.includes('일반휴학'))return false;
  if(s.intent==='leave'&&s.subtype==='질병휴학'&&e.documentId==='leave'&&!e.heading.includes('질병휴학'))return false;
  return true;
 });
 if(!excerpts.length)return {...result,status:'no_evidence',excerpts:[],sources:[],blocks:[],retrieval:{status:'insufficient',message:'선택한 상황에 맞는 공식 자료를 확인하지 못했어요. 다른 학기나 제도로 대신 안내하지 않을게요.'}};
 return {...result,excerpts,sources:[...new Map(excerpts.map(e=>[e.url,{url:e.url,title:e.title}])).values()]};
}
export function scopeNotice(s:Consultation,result:SearchAnswer){
 if(s.general||!s.intent||s.intent==='graduation'||!/기간|언제|마감|지났/.test(s.root))return '';
 if(result.retrieval?.status!=='unsupported'&&s.intent==='major'&&s.subtype==='졸업예정자 복수전공'&&s.semester&&resolveKnowledge(s.subtype,s.semester,s.campus).period?.status==='exact')return '';
 const exact=s.semester&&s.semester!=='undecided'&&(result.excerpts??[]).some(e=>e.applicableSemester===s.semester||e.kind==='academic-calendar'&&e.text.includes(s.semester+'학기'));
 if(!exact)return `${s.semester&&s.semester!=='undecided'?semesterLabel(s.semester)+'의 ':''}확정 신청 기간은 확인하지 못했어요. 일반 안내를 참고하고 서류와 세부 일정은 공식 공고에서 확인해 주세요.`;
 return '';
}
export function confirmedCalendarLine(documentId:string|undefined,line:string){
 const normalized=(s:string)=>s.replace(/\s+/g,' ').trim();
 const matching=events.records.filter(e=>e.documentId===documentId&&e.sourceEvidence.some(proof=>normalized(proof.quote).includes(normalized(line))));
 return matching.length>0&&matching.every(e=>academicSource(e as Parameters<typeof academicSource>[0])!==null);
}
export function safeConversationEvidence(result:SearchAnswer|null):SearchAnswer|null{
 if(!result)return null;
 const excerpts=(result.excerpts??[]).map(e=>e.kind==='academic-calendar'?{...e,text:e.text.split('\n').filter(line=>confirmedCalendarLine(e.documentId,line)).join('\n')}:e).filter(e=>e.text.trim());
 return {...result,excerpts,sources:[...new Map(excerpts.map(e=>[e.url,{url:e.url,title:e.title}])).values()]};
}
