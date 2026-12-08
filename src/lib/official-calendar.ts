import documents from '../data/official-documents.json';
import {isReviewedNationalNotice} from './national-scholarship-integration';
import {academicEventData,scholarshipData,type AcademicEvent,type Scholarship,type Evidence} from './administrative-data';
import {validDate,todayKst,categoryKey} from './calendar-utils';
export type SourceRef={officialKind:'academic'|'scholarship';officialEventId:string};
export type OfficialPlanSource=SourceRef & {documentId:string;title:string;startDate:string;endDate:string;startTime:string|null;endTime:string|null;sourceUrl:string;applicableSemester:string|null;category:string;evidenceRevision:string};
export const officialUrl=(value:unknown):value is string=>typeof value==='string'&&(/^https:\/\/www\.yonsei\.ac\.kr\//.test(value)||isReviewedNationalNotice(value));
const evidenceReady=(items:Evidence[])=>items.length>0&&items.every(e=>e.verificationStatus==='reviewed_against_source'&&officialUrl(e.sourceUrl)&&!!e.quote.trim());
const timeValid=(time:string|null)=>time===null||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
type Unresolved={documentId:string;reason:string;sourceEvidence:Evidence[]};
export const unresolvedItems=(academicEventData as typeof academicEventData & {unresolvedItems:Unresolved[]}).unresolvedItems??[];
export function eventWarning(event:AcademicEvent) {
 const issue=unresolvedItems.find(item=>item.sourceEvidence.some(e=>event.sourceEvidence.some(s=>s.documentId===e.documentId&&s.quote===e.quote)));
 if(issue)return issue.reason;
 if(event.status==='cancelled')return '취소된 일정입니다.';
 if(event.status==='needs_confirmation'||!event.readyForPlanner)return '변경 여부 또는 개인별 적용 범위를 추가 확인해야 합니다.';
 if(event.status==='amended'&&!event.supersedes)return '수정된 원본 일정과의 관계를 확인해야 합니다.';
 return '';
}
export function academicSource(event:AcademicEvent):OfficialPlanSource|null {
 if(event.verificationStatus!=='reviewed_against_source'||!event.readyForPlanner||!['scheduled','amended'].includes(event.status)||eventWarning(event)||!validDate(event.startDate)||!validDate(event.endDate)||event.startDate>event.endDate||!timeValid(event.startTime)||!timeValid(event.endTime)||event.startDate===event.endDate&&event.startTime&&event.endTime&&event.startTime>event.endTime||event.timeZone!=='Asia/Seoul'||!evidenceReady(event.sourceEvidence))return null;
 return {officialKind:'academic',officialEventId:event.id,documentId:event.documentId,title:event.title,startDate:event.startDate,endDate:event.endDate,startTime:event.startTime,endTime:event.endTime,sourceUrl:event.sourceEvidence[0].sourceUrl,applicableSemester:event.applicableSemester,category:event.category,evidenceRevision:JSON.stringify({status:event.status,supersedes:event.supersedes,scope:[event.campus,event.degreeLevel,event.targetStudents],quotes:event.sourceEvidence.map(e=>e.quoteSha256)})};
}
// Calendar registration requires dates, not a complete personal eligibility review.
export function scholarshipSource(record:Scholarship):OfficialPlanSource|null {
 if(!['recruitment','mentorship_recruitment'].includes(record.recordType))return null;
 const a=record.applicationStart,b=record.applicationDeadline;
 if(!a||!b||a.verificationStatus!=='reviewed_against_source'||b.verificationStatus!=='reviewed_against_source'||a.timeZone!=='Asia/Seoul'||b.timeZone!=='Asia/Seoul'||!evidenceReady(a.sourceEvidence)||!evidenceReady(b.sourceEvidence)||!validDate(a.date)||!validDate(b.date)||a.date>b.date)return null;
 if(!timeValid(a.time)||!timeValid(b.time)||a.date===b.date&&a.time&&b.time&&a.time>b.time)return null;
 // Use the same official event identity in both screens; do not duplicate an application window.
 const match=academicEventData.records.find(e=>e.documentId===record.documentId&&e.startDate===a.date&&e.endDate===b.date);
 if(match)return academicSource(match);
 return {officialKind:'scholarship',officialEventId:record.id,documentId:record.documentId,title:record.scholarshipName+' 신청',startDate:a.date,endDate:b.date,startTime:a.time,endTime:b.time,sourceUrl:a.sourceEvidence[0].sourceUrl,applicableSemester:record.applicableSemester,category:'장학금',evidenceRevision:[...a.sourceEvidence,...b.sourceEvidence].map(e=>e.quoteSha256).join(':')};
}
export function resolveSource(ref:SourceRef):OfficialPlanSource|null {
 if(ref.officialKind==='academic'){const e=academicEventData.records.find(e=>e.id===ref.officialEventId);return e?academicSource(e):null;}
 const r=scholarshipData.records.find(r=>r.id===ref.officialEventId);return r?scholarshipSource(r):null;
}
export const sourceSnapshot=(source:OfficialPlanSource)=>JSON.stringify(source);
export function eventPhase(event:Pick<AcademicEvent,'startDate'|'endDate'>,day=todayKst()) {
 return event.endDate<day?'past':event.startDate>day?'upcoming':'ongoing';
}
export function academicCategory(event:AcademicEvent){
 const doc=documents.find(d=>d.id===event.documentId);
 return doc?.category==='장학금'||/장학|국가근로|외부.*재단|멘토|어학.*지원|지원사업|IDH/.test(event.title)?'장학금':event.category;
}
export function isCoreAcademicEvent(event:AcademicEvent){return academicCategory(event)!=='장학금'&&/개강|종강|시험|고사|수강|휴학|복학|전공|소속변경|등록|납부|졸업|수료/.test(event.title);}
export function homeUpcomingEvents(events:AcademicEvent[],day=todayKst()){
 const nextDate=(e:AcademicEvent)=>e.startDate<day?e.endDate:e.startDate;
 return events.filter(e=>isCoreAcademicEvent(e)&&!!academicSource(e)&&e.endDate>=day).sort((a,b)=>nextDate(a).localeCompare(nextDate(b))||a.id.localeCompare(b.id)).slice(0,4);
}
export type CalendarFilter={category?:string;semester?:string;period?:string;from?:string;to?:string;interestsOnly?:boolean;interests?:string[]};
export function filterEvents(events:AcademicEvent[],filter:CalendarFilter,day=todayKst()) {
 if(filter.from&&!validDate(filter.from)||filter.to&&!validDate(filter.to)||filter.from&&filter.to&&filter.from>filter.to)return [];
 const periodMatches=(e:AcademicEvent)=>!filter.period||filter.period==='all'||(filter.period==='future'?e.endDate>=day:eventPhase(e,day)===filter.period);
 return events.filter(e=>(!filter.category||filter.category==='all'||categoryKey(academicCategory(e))===categoryKey(filter.category))&&(!filter.semester||filter.semester==='all'||(e.applicableSemester??'unknown')===filter.semester)&&(!filter.from||e.endDate>=filter.from)&&(!filter.to||e.startDate<=filter.to)&&(!filter.interestsOnly||filter.interests?.some(i=>categoryKey(i)===categoryKey(e.category)))&&periodMatches(e)).sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.id.localeCompare(b.id));
}
