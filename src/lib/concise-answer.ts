import type {SearchAnswer,OfficialExcerpt} from './ai-contract';
import {isOfficialUrl} from './ai-contract';
import {browserEvidence,validateBrowserAnswer} from './browser-rag';
import {expandedLines} from './expanded-search';
export type ConciseAnswer={text:string;title:string;heading:string;url:string};
const from=(e:OfficialExcerpt,text:string):ConciseAnswer=>({text,title:e.title,heading:e.heading,url:e.url});
// Extract source text only. Relevance and source context matter as well as literal matching.
export function conciseAnswer(result:SearchAnswer,question:string):ConciseAnswer[]{
 if(result.status!=='answered'||result.retrieval&&result.retrieval.status!=='available')return [];
 const excerpts=(result.excerpts??[]).filter(e=>isOfficialUrl(e.url));
 const expanded=expandedLines(result,question);if(expanded.length)return expanded;
 if(/졸업/.test(question)&&/수료/.test(question)&&/차이|다르/.test(question)){
  const rows=['졸업','수료'].map(heading=>excerpts.find(e=>e.heading===heading));
  return rows.every(Boolean)?rows.map(e=>from(e!,e!.text)):[];
 }
 if(/장학/.test(question)&&/종류|어떤|무엇/.test(question)){
  const e=excerpts.find(e=>e.documentId==='scholarship-guide'&&e.text.includes('장학금 안내'));
  if(e){const names=e.text.split(/\r?\n/).filter(l=>/장학금\s*\|$/.test(l)&&l.length<60).slice(0,6).map(l=>l.replace(/\s*\|$/,''));if(names.length)return [from(e,names.join('\n'))];}
 }
 if(/학사\s*일정/.test(question)&&!/시험|고사|수강|등록|휴학|복학|졸업|개강|방학|언제|마감/.test(question)){
  return excerpts.filter(e=>e.kind==='academic-calendar').flatMap(e=>e.text.split(/\r?\n/).filter(line=>/\d.*:/.test(line)&&line.length<250).map(line=>from(e,line))).slice(0,3);
 }
 const chunks=browserEvidence(result,question);
 const first=chunks.flatMap(c=>c.lines).map((_,i)=>validateBrowserAnswer(`L${i+1}`,chunks,question)).find(Boolean);
 if(!first)return [];
 const line=first.lines[0];
 if(/어디|방법|어떻게|절차/.test(question)&&!/기간|언제|마감|취소/.test(question)&&!/포탈|포털|접속|로그인|신청방법|신청 방법|제출|신청하여|신청해야/.test(line.text))return [];
 return isOfficialUrl(line.url)?[{text:line.text,title:line.title,heading:line.heading,url:line.url}]:[];
}
