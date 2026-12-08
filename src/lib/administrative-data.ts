import scholarships from '../data/scholarships.json';
import events from '../data/academic-events.json';
import {nationalScholarshipRecords} from './national-scholarship-integration';

export type ReviewStatus = 'extracted_unreviewed' | 'partially_reviewed' | 'reviewed_against_source' | 'needs_review';
export type Evidence = {
  documentId: string; sourceUrl: string; sourceType: 'document' | 'attachment' | 'title';
  sectionIndex: number | null; partId: string | null; pageNumber: number | null;
  quote: string; quoteSha256: string; verificationStatus: ReviewStatus;
};
export type Period = { kind: 'semester' | 'cumulative_through' | 'previous_semester' | 'previous_enrolled_semester' | 'as_of' | 'future_semester' | 'unspecified'; semester: string | null; asOf: string | null };
export type ProfileField = 'campus' | 'degreeLevel' | 'enrollmentStatus' | 'yearLevel' | 'college' | 'major' | 'semesterGpa' | 'cumulativeGpa' | 'semesterPercentile' | 'semesterCredits' | 'cumulativeCredits' | 'plannedSemesterCredits' | 'financialAidBracket' | 'financialAidBracketCategory' | 'economicSupportCategory' | 'nationalWorkApplied' | 'workCampusAvailability' | 'receivedWorkInvitation' | 'expectedGraduationMonth' | 'ageOnReferenceDate' | 'specialProgramTargetConfirmed';
export type Condition = {
  id: string; kind: 'condition' | 'manual'; profileField: ProfileField | null;
  operator: 'eq' | 'neq' | 'gte' | 'lte' | 'lt' | 'in' | 'not_in' | 'between' | 'contains_any' | 'manual_review';
  value: string | number | boolean | string[] | number[] | null; unit: string | null;
  period: Period; gpaScale: number | null; scheme: string | null;
  required: boolean; phase: 'application' | 'continuation'; machineComparable: boolean;
  sourceEvidence: Evidence[]; verificationStatus: ReviewStatus; notes: string[];
};
export type ConditionTree = Condition | { id: string; kind: 'group'; operator: 'AND' | 'OR'; children: ConditionTree[]; sourceEvidence: Evidence[]; verificationStatus: ReviewStatus } | { id: string; kind: 'exception'; when: ConditionTree; override: ConditionTree | null; machineComparable: false; sourceEvidence: Evidence[]; verificationStatus: ReviewStatus; notes: string[] };
export type DatePoint = { date: string; time: string | null; timeZone: 'Asia/Seoul'; precision: 'date' | 'minute'; verificationStatus: ReviewStatus; sourceEvidence: Evidence[] };
export type RequiredDocument = { name: string; required: boolean | null; conditionNote: string | null; sourceEvidence: Evidence[]; verificationStatus: ReviewStatus };
export type Scholarship = {
  id: string; documentId: string; scholarshipName: string; recordType: 'general_guidance' | 'policy_update' | 'recruitment' | 'payment_request' | 'mentorship_recruitment';
  campus: string; degreeLevel: '학부'; applicableSemester: string | null;
  applicationStart: DatePoint | null; applicationDeadline: DatePoint | null;
  applicationMethod: { text: string; sourceEvidence: Evidence[]; verificationStatus: ReviewStatus } | null;
  eligibilityConditions: ConditionTree | null; continuationConditions: ConditionTree | null;
  requiredDocuments: RequiredDocument[]; sourceEvidence: Evidence[];
  verificationStatus: ReviewStatus; completenessStatus: 'partial' | 'complete' | 'not_applicable' | 'unknown';
  missingInformation: string[]; attachmentIds: string[]; notes: string[];
  decisionPolicy: { allowPositiveDecision: false; missingFieldResult: 'unknown'; requiresAllMandatoryConditions: true; requiresConfirmedWindow: true; selectionNotGuaranteed: true };
};
export type AcademicEvent = {
  id: string; documentId: string; title: string; category: string; campus: string; degreeLevel: '학부'; applicableSemester: string | null;
  startDate: string; endDate: string; startTime: string | null; endTime: string | null; timeZone: 'Asia/Seoul';
  targetStudents: string; sourceEvidence: Evidence[]; verificationStatus: ReviewStatus;
  status: 'scheduled' | 'amended' | 'cancelled' | 'needs_confirmation'; supersedes: string | null;
  readyForPlanner: boolean; notes: string[];
};
export type Dataset<T> = { schemaVersion: 1; generatedAt: string; sourceDatasetSha256: string; records: T[] };
// Public datasets validated by test:structured. Personal comparisons run in the browser.
const storedScholarships = scholarships as unknown as Dataset<Scholarship>;
export const scholarshipData:Dataset<Scholarship> = {...storedScholarships,records:[...storedScholarships.records,...nationalScholarshipRecords.filter(r=>!storedScholarships.records.some(s=>s.id===r.id))]};
export const academicEventData = events as unknown as Dataset<AcademicEvent>;

export type WindowStatus = 'unknown' | 'upcoming' | 'within_window' | 'closed' | 'start_day_time_unknown' | 'deadline_day_time_unknown';
// Temporal classification only: within_window never means eligible or selected.
export function applicationWindowStatus(record: Pick<Scholarship,'applicationStart'|'applicationDeadline'>, now=new Date()): WindowStatus {
  const start=record.applicationStart, end=record.applicationDeadline;
  const valid=(p: DatePoint | null)=>!p || /^20\d{2}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date+'T12:00:00Z')) && new Date(p.date+'T12:00:00Z').toISOString().slice(0,10)===p.date && (p.time===null?p.precision==='date':/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p.time)&&p.precision==='minute');
  if(!Number.isFinite(now.getTime())||!valid(start)||!valid(end)||start&&end&&start.date>end.date) return 'unknown';
  const known=(p: DatePoint | null)=>p?.verificationStatus==='reviewed_against_source';
  const kst = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  if(known(end) && end) {
    if(kst>end.date || end.time && now.getTime()>Date.parse(`${end.date}T${end.time}:00+09:00`)) return 'closed';
    if(kst===end.date && end.time===null) return 'deadline_day_time_unknown';
  }
  if(known(start) && start) {
    if(kst<start.date || start.time && now.getTime()<Date.parse(`${start.date}T${start.time}:00+09:00`)) return 'upcoming';
    if(kst===start.date && start.time===null) return 'start_day_time_unknown';
  }
  return known(start)&&known(end) ? 'within_window' : 'unknown';
}
