import {academicCategory} from './official-calendar';
import {isReviewedNationalNotice} from './national-scholarship-integration';
import type {Scholarship,ConditionTree,Evidence,AcademicEvent} from './administrative-data';
import type {ConditionResult} from './scholarship-eligibility';
import {profileFields,type Profile} from './profile';
import {isOfficialUrl} from './ai-contract';
import {categoryKey} from './calendar-utils';
export const hasStudentInformation=(profile:Profile|null)=>!!profile&&Object.values(profile.values).some(v=>v!==null&&v!==undefined&&v!==''&&v!=='unknown');
export const scheduleCategories=['전체','장학금','학사 일정','수강신청','휴학·복학','졸업','전공 신청','등록금'] as const;
export const studentFieldLabel=(key:string)=>profileFields.find(f=>f.key===key)?.label.replace(/\s*\([^)]*\)/g,'').trim();
const unique=(lines:string[])=>[...new Set(lines.filter(Boolean))];
function quotes(node:ConditionTree):string[]{
 if(node.kind==='group')return unique(node.children.flatMap(quotes));
 if(node.kind==='exception')return unique([...quotes(node.when),...(node.override?quotes(node.override):[])]);
 return unique(node.sourceEvidence.filter(e=>e.verificationStatus==='reviewed_against_source').map(e=>e.quote));
}
export type StudentConditions={heading:string;lines:string[]}[];
export function studentConditions(tree:ConditionTree|null):StudentConditions{
 if(!tree)return [];
 if(tree.kind==='group'&&tree.operator==='AND'){
  const seen=new Set<string>();return tree.children.flatMap(studentConditions).map(block=>({...block,lines:block.lines.filter(line=>{if(seen.has(line))return false;seen.add(line);return true;})})).filter(block=>block.lines.length);
 }
 const lines=quotes(tree);
 return lines.length?[{heading:tree.kind==='exception'?'예외·제한':tree.kind==='group'?'다음 기준 중 해당하는 경우':'',lines}]:[];
}
export function studentComparisons(result:ConditionResult|null){
 const rows:{label:string;status:'satisfied'|'unsatisfied'}[]=[];
 function walk(n:ConditionResult){
  if(n.kind==='exception')return;
  if(n.kind==='group'){n.children.forEach(walk);return;}
  const input=n.input as {value?:unknown}|null;
  if(!n.comparable||n.status==='unknown'||!input||input.value===null||input.value===undefined||input.value==='')return;
  const label=n.description.replace(/\s*\([^)]*\)/g,'').trim();
  if(!rows.some(r=>r.label===label&&r.status===n.status))rows.push({label,status:n.status});
 }
 if(result)walk(result);return rows;
}
export function studentMissingFields(result:ConditionResult|null){return unique((result?.missingFields??[]).map(studentFieldLabel).filter((s):s is string=>!!s));}
export function scholarshipLinks(record:Scholarship){
 const items:Evidence[]=[...record.sourceEvidence,...record.requiredDocuments.flatMap(d=>d.sourceEvidence),...(record.applicationMethod?.sourceEvidence??[])];
 function walk(n:ConditionTree|null){if(!n)return;items.push(...n.sourceEvidence);if(n.kind==='group')n.children.forEach(walk);if(n.kind==='exception'){walk(n.when);walk(n.override);}}
 walk(record.eligibilityConditions);
 return [...new Map(items.filter(e=>isOfficialUrl(e.sourceUrl)||isReviewedNationalNotice(e.sourceUrl)).map(e=>[e.sourceUrl,{url:e.sourceUrl,attachment:e.sourceType==='attachment'}])).values()];
}
// Presentation order only: ongoing first by nearest end; upcoming by actual start; past newest first.
export function studentScheduleOrder(events:AcademicEvent[],day:string){
 const bucket=(e:AcademicEvent)=>e.startDate<=day&&e.endDate>=day?0:e.startDate>day?1:2;
 return [...events].sort((a,b)=>bucket(a)-bucket(b)||(bucket(a)===0?a.endDate.localeCompare(b.endDate):bucket(a)===2?b.endDate.localeCompare(a.endDate):a.startDate.localeCompare(b.startDate))||a.id.localeCompare(b.id));
}
export const scheduleCategoryMatches=(event:AcademicEvent,label:string)=>label==='전체'||categoryKey(academicCategory(event))===categoryKey(label);
