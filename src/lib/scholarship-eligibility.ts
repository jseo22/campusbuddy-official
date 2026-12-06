import { applicationWindowStatus, type Condition, type ConditionTree, type Evidence, type Scholarship } from './administrative-data';
import { parseProfile, profileFields, type Profile } from './profile';

export type Verdict = 'satisfied' | 'unsatisfied' | 'unknown';
export type ConditionResult = {
 id: string; kind: ConditionTree['kind']; description: string; criterion: unknown; input: unknown;
 status: Verdict; reason: string; evidence: Evidence[]; missingFields: string[];
 children: ConditionResult[]; comparable: boolean;
};
export type EligibilityRecord = Omit<Scholarship,'decisionPolicy'> & {
 decisionPolicy: Omit<Scholarship['decisionPolicy'],'allowPositiveDecision'> & {allowPositiveDecision:boolean};
};
export const verdictLabels: Record<Verdict,string> = {satisfied:'충족',unsatisfied:'미충족',unknown:'추가 확인 필요'};
export const fieldLabel = (key:string) => profileFields.find(f=>f.key===key)?.label ?? key;
const temporalFields = ['enrollmentStatus','yearLevel','college','major','degreeLevel'];
const semesterFields = ['semesterGpa','cumulativeGpa','semesterCredits','plannedSemesterCredits','semesterPercentile','financialAidBracket','nationalWorkApplied'];
const units: Record<string,string|null> = {campus:null,degreeLevel:null,enrollmentStatus:null,yearLevel:'학년',college:null,semesterGpa:'평점',cumulativeGpa:'평점',semesterCredits:'학점',plannedSemesterCredits:'학점',semesterPercentile:'백분위 점수',financialAidBracket:'구간',economicSupportCategory:null,nationalWorkApplied:null,workCampusAvailability:null,receivedWorkInvitation:null,expectedGraduationMonth:'연월',ageOnReferenceDate:'만 나이'};
const absent = (v:unknown) => v===null || v===undefined || v==='' || v==='unknown';
function combine(operator:'AND'|'OR', values:Verdict[]):Verdict {
 if(!values.length)return 'unknown';
 if(operator==='AND')return values.includes('unsatisfied')?'unsatisfied':values.includes('unknown')?'unknown':'satisfied';
 return values.includes('satisfied')?'satisfied':values.includes('unknown')?'unknown':'unsatisfied';
}
function compare(op:Condition['operator'], input:unknown, target:Condition['value']):boolean|null {
 const scalar=(v:unknown)=>typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
 if(op==='eq'||op==='neq')return scalar(input)&&scalar(target)&&typeof input===typeof target ? (op==='eq'?input===target:input!==target) : null;
 if(op==='gte'||op==='lte'||op==='lt')return typeof input==='number'&&Number.isFinite(input)&&typeof target==='number'&&Number.isFinite(target)?op==='gte'?input>=target:op==='lte'?input<=target:input<target:null;
 if(op==='in'||op==='not_in')return scalar(input)&&Array.isArray(target)&&target.length>0&&target.every(v=>typeof v===typeof input)?op==='in'?target.includes(input as never):!target.includes(input as never):null;
 if(op==='between')return typeof input==='number'&&Array.isArray(target)&&target.length===2&&target.every(v=>typeof v==='number'&&Number.isFinite(v))&&target[0]<=target[1]?input>=Number(target[0])&&input<=Number(target[1]):null;
 if(op==='contains_any')return Array.isArray(input)&&input.length>0&&Array.isArray(target)&&target.length>0&&input.every(v=>typeof v==='string')&&target.every(v=>typeof v==='string')?input.some(v=>target.includes(v as never)):null;
 return null;
}
function leaf(n:Condition, profile:Profile|null, record:Pick<EligibilityRecord,'applicableSemester'>):ConditionResult {
 const key=n.profileField, v=profile?.values ?? {};
 const result:ConditionResult={id:n.id,kind:n.kind,description:key?fieldLabel(key):'원문·담당 부서 확인 조건',criterion:{operator:n.operator,value:n.value,unit:n.unit,period:n.period,gpaScale:n.gpaScale,scheme:n.scheme},input:key?{value:v[key]??null}:null,status:'unknown',reason:'수동 확인 또는 미지원 조건입니다.',evidence:n.sourceEvidence,missingFields:[],children:[],comparable:n.kind==='condition'&&n.machineComparable};
 const unknown=(reason:string,missingFields:string[]=[])=>({...result,reason,missingFields});
 if(n.phase!=='application')return unknown('계속지원 조건은 최초 신청 자격과 별도로 확인합니다.');
 if(!result.comparable||!key)return unknown('정성 판단·예외 해석 또는 기계 비교 미승인 조건입니다.');
 if(n.verificationStatus!=='reviewed_against_source'||!n.sourceEvidence.length||n.sourceEvidence.some(e=>e.verificationStatus!=='reviewed_against_source'))return unknown('공식 근거 검토가 완료되지 않았습니다.');
 if(!(key in units)||units[key]!==n.unit)return unknown('프로필 항목 또는 공식 기준의 단위를 지원하지 않습니다.');
 if(absent(v[key]))return unknown('비교할 프로필 정보가 없습니다.',[key]);
 let input:unknown=v[key];
 if(key==='workCampusAvailability')input=v[key]==='신촌·국제'?['신촌','국제']:[v[key]];
 const p=n.period;
 const allowedPeriods:Record<string,string[]>={semesterGpa:['semester','previous_semester','previous_enrolled_semester'],cumulativeGpa:['cumulative_through'],semesterCredits:['semester','previous_semester'],plannedSemesterCredits:['future_semester','semester'],semesterPercentile:['semester','previous_semester'],financialAidBracket:['semester'],nationalWorkApplied:['semester']};
 if(allowedPeriods[key]&&!allowedPeriods[key].includes(p.kind))return unknown('이 프로필 항목과 공식 조건의 기간 유형이 맞지 않습니다.');
 const semesterKey:string|null=semesterFields.includes(key)?key+'Semester':temporalFields.includes(key)?'referenceSemester':null;
 if(semesterKey){
  const semester=v[semesterKey];
  result.input={value:input,semester:semester??null};
  // Relative semesters without an explicit official year/term cannot be inferred.
  if(temporalFields.includes(key)&&!['semester','unspecified'].includes(p.kind))return unknown('학적·소속 정보의 기준 시점을 비교할 수 없습니다.');
  const expected=p.semester ?? (p.kind==='unspecified'&&temporalFields.includes(key)?record.applicableSemester:null);
  if(!expected)return unknown('공식 조건의 적용 학기를 확정할 수 없습니다.');
  if(absent(semester))return unknown('입력값의 대상 학기가 필요합니다.',[semesterKey]);
  if(semester!==expected)return unknown(`대상 학기가 다릅니다. 공식 기준: ${expected}, 입력: ${semester}.`,[semesterKey]);
  if(key==='cumulativeGpa'&&p.kind!=='cumulative_through'||key==='semesterGpa'&&p.kind==='cumulative_through')return unknown('누적·학기 평점의 적용 기간 유형이 다릅니다.');
 } else if(p.kind!=='unspecified' && key!=='ageOnReferenceDate')return unknown('이 항목의 적용 기간 비교를 지원하지 않습니다.');
 if(key==='semesterGpa'||key==='cumulativeGpa'){
  const scaleKey=key+'Scale', scale=v[scaleKey];result.input={value:input,semester:v[key+'Semester']??null,scale:scale??null};
  if(n.gpaScale===null)return unknown('공식 평점 만점이 확인되지 않았습니다.');
  if(absent(scale))return unknown('평점 만점이 필요합니다.',[scaleKey]);
  if(Number(scale)!==n.gpaScale)return unknown('평점 만점이 달라 환산하지 않습니다.',[scaleKey]);
 }
 if(key==='financialAidBracket'&&n.scheme!=='legacy_numeric_0_10')return unknown('지원구간 체계가 달라 자동 비교하지 않습니다.');
 if(key==='ageOnReferenceDate'){
  result.input={value:input,referenceDate:v.ageReferenceDate??null};
  if(p.kind!=='as_of'||!p.asOf)return unknown('공식 나이 기준일이 확인되지 않았습니다.');
  if(v.ageReferenceDate!==p.asOf)return unknown('공식 기준일과 같은 날의 만 나이가 필요합니다.',['ageReferenceDate']);
 }
 if(key==='enrollmentStatus'&&v[key]==='수료'&&Array.isArray(n.value)&&n.value.some(x=>x==='학기수료'))return unknown('수료와 학기수료의 적용 범위는 원문 확인이 필요합니다.');
 if(key==='enrollmentStatus'&&['졸업예정','입학예정'].includes(String(v[key]))&&n.value!==v[key])return unknown('입학·졸업 예정 정보만으로 실제 재학 상태를 확정하지 않습니다.',['enrollmentStatus']);
 const checked=compare(n.operator,input,n.value);
 if(checked===null)return unknown('연산자와 입력값·공식 기준값의 자료형이 호환되지 않습니다.');
 return {...result,status:checked?'satisfied':'unsatisfied',reason:checked?'같은 단위·적용 기준에서 비교한 조건을 충족합니다.':'같은 단위·적용 기준에서 비교한 조건을 충족하지 않습니다.'};
}
export function evaluateCondition(tree:ConditionTree, profile:Profile|null, record:Pick<EligibilityRecord,'applicableSemester'>={applicableSemester:null}):ConditionResult {
 if(tree.kind==='group'){
  const children=tree.children.map(n=>evaluateCondition(n,profile,record));
  return {id:tree.id,kind:tree.kind,description:tree.operator==='AND'?'모두 필요한 조건 (AND)':'대체 가능한 조건 (OR)',criterion:tree.operator,input:null,status:combine(tree.operator,children.map(c=>c.status)),reason:'개별 조건의 3상태 논리 조합입니다. 전체 자격 확정과 다릅니다.',evidence:tree.sourceEvidence,missingFields:[...new Set(children.flatMap(c=>c.missingFields))],children,comparable:false};
 }
 if(tree.kind==='exception')return {id:tree.id,kind:tree.kind,description:'예외 조건 (담당 부서 확인)',criterion:'예외 적용 및 대체 조건',input:null,status:'unknown',reason:'현재 예외 스키마는 수동 검토 전용입니다. 자동 적용하거나 없는 것으로 가정하지 않습니다.',evidence:tree.sourceEvidence,missingFields:[],children:[evaluateCondition(tree.when,profile,record),...(tree.override?[evaluateCondition(tree.override,profile,record)]:[])],comparable:false};
 return leaf(tree,profile,record);
}
// Summarize only machine-approved comparisons, preserving OR alternatives.
function comparison(result:ConditionResult):Verdict|null {
 if(result.kind==='exception'||result.kind==='manual')return null;
 if(result.kind==='group'){
  const values=result.children.map(comparison).filter((v):v is Verdict=>v!==null);
  return values.length?combine(result.criterion as 'AND'|'OR',values):null;
 }
 return result.comparable?result.status:null;
}
function resolved(result:ConditionResult):boolean {
 if(result.kind==='group'&&result.criterion==='OR'&&result.children.some(c=>c.status==='satisfied'&&resolved(c)))return true;
 return result.status!=='unknown'&&result.children.every(resolved);
}
function reviewed(tree:ConditionTree):boolean {
 if(tree.verificationStatus!=='reviewed_against_source')return false;
 if(tree.kind==='exception')return false;
 return tree.kind==='group'?tree.children.length>0&&tree.children.every(reviewed):true;
}
export type PeriodResult={status:'upcoming'|'open'|'closed'|'unknown';reason:string};
export function scholarshipPeriod(record:EligibilityRecord, now=new Date()):PeriodResult {
 if(!['recruitment','mentorship_recruitment'].includes(record.recordType))return {status:'unknown',reason:'일반 안내·정책·지급 요청은 개별 모집 기간으로 분류하지 않습니다.'};
 const points=[record.applicationStart,record.applicationDeadline];
 if(points.some(p=>!p||p.timeZone!=='Asia/Seoul'||p.verificationStatus!=='reviewed_against_source'||!p.sourceEvidence.length||p.sourceEvidence.some(e=>e.verificationStatus!=='reviewed_against_source')))return {status:'unknown',reason:'시작일·마감일 또는 공식 날짜 근거가 충분히 검토되지 않았습니다.'};
 const start=record.applicationStart!,end=record.applicationDeadline!;
 if(start.date===end.date&&start.time&&end.time&&start.time>end.time)return {status:'unknown',reason:'시작·마감 시각이 충돌합니다.'};
 const state=applicationWindowStatus(record,now);
 if(state==='upcoming')return {status:'upcoming',reason:'확인된 신청 시작 전입니다. 자격 충족을 의미하지 않습니다.'};
 if(state==='closed')return {status:'closed',reason:'확인된 마감이 지났습니다.'};
 if(state==='within_window')return {status:'open',reason:'확인된 기간 사이입니다. 신청 자격·선발 여부와 별개입니다.'};
 return {status:'unknown',reason:'시작일·마감일 당일 시각이 없거나 날짜를 확정할 수 없습니다. 임의의 시각을 만들지 않습니다.'};
}
export function evaluateScholarship(record:EligibilityRecord, inputProfile:Profile|null, now=new Date()) {
 const parsed=inputProfile?parseProfile(inputProfile.values,inputProfile.interests):null;
 const profile=parsed&&!Object.keys(parsed.errors).length?parsed.profile:null;
 const conditions=record.eligibilityConditions?evaluateCondition(record.eligibilityConditions,profile,record):null;
 const isRecruitment=['recruitment','mentorship_recruitment'].includes(record.recordType);
 const complete=record.verificationStatus==='reviewed_against_source'&&record.completenessStatus==='complete'&&!record.missingInformation.length&&!!record.eligibilityConditions&&reviewed(record.eligibilityConditions)&&record.requiredDocuments.every(d=>d.verificationStatus==='reviewed_against_source');
 let overall:Verdict='unknown';
 if(profile&&isRecruitment&&complete&&conditions&&resolved(conditions)){
  if(conditions.status==='unsatisfied')overall='unsatisfied';
  if(conditions.status==='satisfied'&&record.decisionPolicy.allowPositiveDecision)overall='satisfied';
 }
 return {id:record.id,conditions,comparison:profile&&conditions?comparison(conditions)??'unknown':'unknown',overall,
  overallReason:overall==='unknown'?'전체 조건·예외·프로필 정보의 추가 확인이 필요합니다. 개별 비교 결과로 신청 자격을 확정하지 않습니다.':'검토 완료된 전체 조건의 비교 결과입니다. 기간·서류 확인 및 최종 선발은 별개입니다.',
  period:scholarshipPeriod(record,now),profileLinked:!!profile,
  missingFields:conditions?.missingFields??[],selectionGuaranteed:false as const};
}
