import data from '../data/administrative-knowledge.json';
import {isOfficialUrl} from './ai-contract';
export const knowledgeFields=['period','eligibility','documents','method','selection'] as const;
export type KnowledgeField=typeof knowledgeFields[number];
export type KnowledgeFact={id:string;procedure:string;semester:string|null;campus:string;degree:string;field:string;value:string;evidence:string;source:{id:string;title:string;url:string;publishedAt:string|null}};
export type ResolvedFact={fact:KnowledgeFact;status:'exact'|'general'|'historical'};
export function resolveKnowledge(procedure:string,semester:string|null,campus:string,records:readonly KnowledgeFact[]=data):Partial<Record<KnowledgeField,ResolvedFact>>{
 if(!['신촌','국제','신촌·국제','아직 선택하지 않음'].includes(campus)||semester!==null&&!/^20\d{2}-[12]$/.test(semester))return {};
 const rows=records.filter(r=>r.procedure===procedure&&r.campus==='신촌·국제'&&r.degree==='학부'&&isOfficialUrl(r.source.url)&&!!r.evidence.trim()&&!!r.value.trim());
 const output:Partial<Record<KnowledgeField,ResolvedFact>>={};
 for(const field of knowledgeFields){
  const subset=rows.filter(r=>r.field===field);
  const exact=semester?subset.filter(r=>r.semester===semester):[];
  const general=field==='period'?[]:subset.filter(r=>r.semester===null);
  const previous=semester?`${Number(semester.slice(0,4))-1}-${semester.slice(-1)}`:null;
  const prior=previous?subset.filter(r=>r.semester===previous):[];
  const recent=semester?subset.filter(r=>r.semester!==null&&r.semester<semester).sort((a,b)=>b.semester!.localeCompare(a.semester!)):[];
  const latest=recent.filter(r=>r.semester===recent[0]?.semester);
  const group=exact.length?exact:general.length?general:prior.length?prior:latest;
  // Conflicting facts at the same priority require review; do not silently choose one.
  if(!group.length||new Set(group.map(r=>r.value)).size!==1)continue;
  output[field]={fact:group[0],status:exact.length?'exact':general.length?'general':'historical'};
 }
 return output;
}
export function knowledgeRecommendations(procedure:string,facts:Partial<Record<KnowledgeField,ResolvedFact>>){
 if(!Object.keys(facts).length)return [];
 const tasks:{id:string;title:string}[]=[];
 if(facts.eligibility)tasks.push({id:'eligibility',title:procedure==='질병휴학'?'휴학연한 및 행정실 문의 필요 여부 확인':'최신 지원 자격 및 희망 전공 확인'});
 if(facts.documents)tasks.push({id:'documents',title:procedure==='질병휴학'?'진단서 및 건강센터 확인서 발급 기준 확인':'최신 작성 항목 및 졸업예정증명서 요구 여부 확인'});
 if(facts.method)tasks.push({id:'method',title:'최신 포털 신청 절차 확인'});
 tasks.push({id:'notice',title:'최신 공식 공지 및 신청 기간 확인'});
 return tasks;
}
