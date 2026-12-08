import {nationalRounds} from './national-scholarship-knowledge';
import type {Scholarship, DatePoint, Evidence} from './administrative-data';
import type {PreparationPlan, PreparationItem} from './smart-planner';
import type {Consultation} from './consultation';
// Reviewed notice, 2026-12-09. Only explicitly reviewed rounds are eligible for registration.
const reviewed = {'2027-1:1': {application: "학생 신청: '26. 11. 24.(화) 9시 ~ '27. 1. 7.(목) 18시까지", applicationHash: '0975fc275491c426277501d2847a9a4204eecc9af88728a580f7be2ecf391ec3', documents: "서류제출 및 가구원 동의: '26. 11. 24.(화) 9시 ~ '27. 1. 14.(목) 18시까지", documentsHash: '573fdc006a07c5daa33037c8a95b10f49972d6319082c4fc8bb0495b48d70599'}} as const;
const entries = nationalRounds.filter(r=>r.semester==='2027-1'&&r.round===1).map(r=>{
 const id='national-scholarship-'+r.semester+'-round-'+r.round;
 const proof=reviewed['2027-1:1'];
 const evidence=(quote:string,quoteSha256:string):Evidence=>({documentId:id,sourceUrl:r.source.url,sourceType:'document',sectionIndex:null,partId:null,pageNumber:null,quote,quoteSha256,verificationStatus:'reviewed_against_source'});
 const application=evidence(proof.application,proof.applicationHash),documents=evidence(proof.documents,proof.documentsHash);
 const point=(iso:string,ev:Evidence):DatePoint=>({date:iso.slice(0,10),time:iso.slice(11,16),timeZone:'Asia/Seoul',precision:'minute',verificationStatus:'reviewed_against_source',sourceEvidence:[ev]});
 const start=point(r.start,application),end=point(r.end,application),docsEnd=point(r.documentsEnd,documents);
 const record:Scholarship={id,documentId:id,scholarshipName:r.semester+' 국가장학금 '+r.round+'차',recordType:'recruitment',campus:'신촌·국제',degreeLevel:'학부',applicableSemester:r.semester,applicationStart:start,applicationDeadline:end,applicationMethod:{text:'한국장학재단 홈페이지 또는 앱에서 통합 신청',sourceEvidence:[application],verificationStatus:'reviewed_against_source'},eligibilityConditions:null,continuationConditions:null,requiredDocuments:[{name:'재단에서 요구하는 서류',required:null,conditionNote:'서류 제출 대상자만 해당 · '+docsEnd.date+' '+docsEnd.time+'까지',sourceEvidence:[documents],verificationStatus:'reviewed_against_source'}],sourceEvidence:[application,documents],verificationStatus:'reviewed_against_source',completenessStatus:'partial',missingInformation:['유형별 개인 자격과 예외, 수혜 횟수, 지원구간 심사'],attachmentIds:[],notes:['모집 기간과 지원 자격은 별개입니다. 유형별 조건은 재단 확인 필요.'],decisionPolicy:{allowPositiveDecision:false,missingFieldResult:'unknown',requiresAllMandatoryConditions:true,requiresConfirmedWindow:true,selectionNotGuaranteed:true}};
 const item=(itemId:string,title:string,type:PreparationItem['type'],requirement:PreparationItem['requirement'],deadline:DatePoint,condition:string|null=null):PreparationItem=>({id:itemId,title,type,requirement,condition,sourceEvidence:deadline.sourceEvidence,sourceStatus:'source_matched',officialStart:start,officialDeadline:deadline,leadDays:3,dependsOn:[],link:r.source.url});
 const plan:PreparationPlan={id:'prep-'+id,documentId:id,scholarshipId:id,title:record.scholarshipName+' 신청 준비',category:'장학금',sourceUrl:r.source.url,applicableSemester:r.semester,officialStart:start,officialDeadline:end,partial:true,items:[item('apply','한국장학재단 통합 신청 및 신청 완료 확인','submission','required',end),item('consent','가구원 정보제공 동의 완료 여부 확인','procedure','required',docsEnd),item('documents','해당자 서류 제출','document','conditional',docsEnd,'재단에서 서류 제출을 요청한 경우')]};
 return {record,plan,round:r};
});
export const nationalScholarshipRecords=entries.map(e=>e.record);
export const nationalPreparationPlans=entries.map(e=>e.plan);
export const isReviewedNationalNotice=(value:unknown):value is string=>typeof value==='string'&&entries.some(e=>e.round.source.url===value);
export function nationalPlanForConsultation(s:Consultation,now=new Date()){
 if(/2\s*차|[ⅡⅢ]|II|2\s*유형|다자녀|국가\s*근로|취소|포기/.test(s.root)||!/신청|준비|기간|마감|언제|일정/.test(s.root)||/조건|자격|성적|평점|기준|소득/.test(s.root))return null;
 const semester=s.semester&&s.semester!=='undecided'?s.semester:null;
 return entries.find(e=>(semester===e.round.semester||!semester&&now.getTime()>=Date.parse(e.round.start))&&now.getTime()<=Date.parse(e.round.end))?.plan??null;
}
