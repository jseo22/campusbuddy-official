import documents from '../data/official-documents.json';
import {expandedCategory,normalizeQuestion} from './question-normalization';
import {bm25Scores,queryTerms} from './lexical-ranking';
import type {SearchAnswer,OfficialExcerpt} from './ai-contract';
export function searchExpanded(question:string,semester:string|null,base:SearchAnswer):SearchAnswer|null{
 const exact=documents.find(d=>normalizeQuestion(d.title)===normalizeQuestion(question));
 const category=exact&&['교환학생','성적·학점','학점인정','증명서','기숙사','출석·공결','학생 지원'].includes(exact.category??'')?exact.category:expandedCategory(question);if(!category)return null;
 const q=normalizeQuestion(question),date=/언제|기간|마감|일정|지났/.test(q);
 const own=exact?[exact]:documents.filter(d=>d.category===category||category==='출석·공결'&&d.id==='grade-guide');
 // International campus residence has its own office. Never apply Sinchon dorm rules there.
 const scopeMismatch=category==='기숙사'&&/국제|송도/.test(q);
 const pieces=scopeMismatch?[]:own.flatMap(d=>d.sections.map(s=>({d,s})));
 const scores=bm25Scores(q,pieces.map(p=>p.s.heading+' '+p.s.text));
 const ranked=pieces.map((p,i)=>({...p,score:(exact?1:0)+scores[i]+sectionPriority(q,p.d.id,p.s.heading)})).filter(p=>p.score>0&&(!p.d.applicableSemester||!semester||p.d.applicableSemester===semester)).sort((a,b)=>b.score-a.score).slice(0,4);
 const exactPeriod=ranked.some(p=>p.d.applicableSemester===semester&&p.d.kind==='notice');
 const needsDate=date&&!!semester&&!exactPeriod;
 const excerpts:OfficialExcerpt[]=ranked.map(({d,s})=>({documentId:d.id,title:d.title,heading:s.heading,text:s.text,url:d.url,fetchedAt:d.fetchedAt,category:d.category,kind:d.kind,applicableSemester:d.applicableSemester??null,publishedAt:d.publishedAt??null,attachments:d.attachments??[],scopeNote:d.scopeNote??null}));
 const message=scopeMismatch?'확보한 생활관 자료는 신촌 대상입니다. 국제캠퍼스 생활관의 해당 학기 공고를 확인해 주세요.':needsDate?`${semester} ${category==='교환학생'?'파견 학기의 확정 모집 기간':'학기의 확정 기간'}은 확보한 자료에서 확인하지 못했어요. 일반 안내와 해당 학기 공고를 구분해 확인해 주세요.`:!excerpts.length?'질문에 직접 답하는 본문을 찾지 못했어요. 관련 공식 부서에서 해당 공지를 확인해 주세요.':'질문에 관련된 공식 안내입니다. 학기별 공고와 대상별 예외를 확인해 주세요.';
 return {...base,status:excerpts.length?'answered':'no_evidence',excerpts,sources:[...new Map(excerpts.map(e=>[e.url,{url:e.url,title:e.title}])).values()],retrieval:{status:excerpts.length&&!needsDate?'available':'insufficient',message}};
}
export function expandedLines(result:SearchAnswer,question:string){
 const category=expandedCategory(question);if(!category)return [];
 const q=normalizeQuestion(question),terms=queryTerms(q);
 let excerpts=result.excerpts??[];
 const priorities=excerpts.map(e=>sectionPriority(q,e.documentId??'',e.heading));
 const highest=Math.max(0,...priorities);
 if(highest>=30)excerpts=excerpts.filter((_,i)=>priorities[i]===highest);
 // A request for an absent policy (e.g. grade appeal) must not get a nearby grading rule.
 if(/이의|정정/.test(q)&&!excerpts.some(e=>/이의|정정/.test(e.text)))return [];
 if(/병결/.test(q)&&!excerpts.some(e=>/병결|질병/.test(e.text)))return [];
 const method=/어디|방법|어떻게|절차/.test(q)&&!/기간|언제|마감/.test(q);
 if(highest>=30){
  const e=excerpts[0];if(!e)return [];
  let lines=e.text.split('\n').map(l=>l.trim()).filter(l=>l&&!/^STEP\.|^fnctId=/.test(l));
  if(category==='교환학생'&&/IELTS/i.test(q)){
   lines=lines.filter(l=>/IELTS/i.test(l));
  }else if(category==='교환학생'&&/조건|자격/.test(q)){
   const start=lines.findIndex(l=>/^학부생/.test(l)),end=lines.findIndex((l,i)=>i>start&&/대학원생/.test(l));
   if(start>=0)lines=lines.slice(start,end<0?start+9:end);
  }else if(category==='출석·공결'){
   if(/조기\s*취업/.test(q))lines=lines.filter(l=>/출성인정 신청|조기취업|재직|건강보험|학기말 평가/.test(l));
   else if(/결석.*F|몇.*결석/.test(q))lines=lines.filter(l=>/3분의 1|F 또는 NP/.test(l));
   else lines=lines.filter(l=>/정당한 사유|7일 이내/.test(l));
  }else if(category==='증명서'&&/대리/.test(q)){
   const start=lines.findIndex(l=>/대리인/.test(l));lines=start<0?[]:lines.slice(start,start+4);
  }else if(category==='증명서'&&method)lines=lines.filter(l=>!/ID :|비밀번호/.test(l));
  if(/최고|상한|횟수|몇 번/.test(q)&&/재수강/.test(q)&&!/20\d{2}.*입학/.test(q)){
   const relevant=excerpts.filter(e=>/학년도 입학자/.test(e.heading));
   return relevant.slice(0,3).map(e=>({text:e.heading+' 기준: '+e.text.split('\n').filter(l=>/최고|6회|횟수/.test(l)).slice(0,2).join('\n'),title:e.title,heading:e.heading,url:e.url}));
  }
  lines=lines.filter(l=>!/^편입생\s*·\s*대학원생|^대학원생/.test(l));
  let size=0;const selected=[...new Set(lines)].filter(l=>{if(size+l.length>900)return false;size+=l.length;return true;}).slice(0,method?7:6);
  if(selected.length)return [{text:selected.join('\n'),title:e.title,heading:e.heading,url:e.url}];
  return [];
 }
 const rows=excerpts.flatMap(e=>e.text.split('\n').map(text=>({e,text:text.trim()}))).filter(p=>p.text.length>=20&&p.text.length<=550&&/[가-힣]/.test(p.text)&&!/^\[Outbound\]|^fnctId=/.test(p.text));
 const scores=bm25Scores(q,rows.map(p=>p.e.heading+' '+p.text));
 return rows.map((p,i)=>({...p,score:scores[i]+terms.filter(t=>p.text.includes(t)).length*2})).filter(p=>terms.some(t=>p.text.includes(t))&&p.score>0&&!/대학원생|석사과정|박사과정/.test(p.text)).sort((a,b)=>b.score-a.score).filter((p,i,all)=>all.findIndex(x=>x.text===p.text)===i).slice(0,3).map(p=>({text:p.text,title:p.e.title,heading:p.e.heading,url:p.e.url}));
}
function sectionPriority(q:string,id:string,heading:string){
 const exchange=/교환학생|해외파견|어학/.test(q),method=/어디|방법|어떻게|절차|서류/.test(q)&&!/기간|언제|마감/.test(q);
 if(exchange&&!/학점인정/.test(q)){
  if(/단기|여름|겨울|방학/.test(q))return id==='uc-exchange'&&/여름|겨울/.test(heading)?60:-20;
  if(/어학|IELTS|토플|TOEFL/.test(q))return id==='exchange-application'&&/어학 요건/.test(heading)?80:0;
  if(/조건|자격|나도|지원할 수/.test(q))return id==='exchange-application'&&/지원 자격/.test(heading)?80:0;
  if(method)return id==='exchange-application'&&/지원서 제출/.test(heading)?80:0;
 }
 if(/학점인정/.test(q)&&method)return /교환|파견/.test(q)?id==='exchange-credit'&&/학점인정 처리 순서/.test(heading)?90:id==='exchange-credit'&&/세 가지/.test(heading)?70:0:id==='credit-guide'?40:0;
 if(/재수강/.test(q)){
  if(/뭐야|개념|무엇/.test(q))return id==='retake-guide'&&heading==='재수강'?80:0;
  if(/최고|상한|횟수|몇 번/.test(q))return id==='retake-guide'&&/학년도 입학자/.test(heading)?70:0;
  if(/이전 성적|F도/.test(q))return id==='retake-guide'&&/2013학년도/.test(heading)?70:0;
 }
 if(/증명서/.test(q)){
  if(/창구|대리/.test(q))return id==='certificate-counter'&&/신청방법/.test(heading)?80:0;
  if(/수수료|얼마|무료/.test(q))return /수수료/.test(heading)?70:0;
  if(method)return id==='certificate-online'&&/인터넷 즉시 발급 방법/.test(heading)?80:0;
 }
 if(/출석|공결|병결|결석/.test(q))return id==='grade-guide'&&/출석 의무/.test(heading)?80:-50;
 return 0;
}
export function officialHelp(question:string){
 const category=expandedCategory(question);
 const ids:Record<string,string[]>={'교환학생':['exchange-application','exchange-overview'],'학점인정':['credit-guide','exchange-credit'],'증명서':['certificate-online','certificate-counter'],'성적·학점':['retake-guide','grade-guide'],'출석·공결':['grade-guide'],'기숙사':['dorm-guide'],'학생 지원':['student-support','facility-guide']};
 return (ids[category??'']??[]).flatMap(id=>{const d=documents.find(d=>d.id===id);return d?[{title:d.title,url:d.url}]:[];});
}
