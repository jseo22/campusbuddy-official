import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { validateStructuredDatasets } from '../scripts/validate-structured-data.mjs';
const require=createRequire(import.meta.url);
const {applicationWindowStatus}=require('../.test-local/lib/administrative-data.js');
const read=name=>JSON.parse(readFileSync(new URL('../src/data/'+name,import.meta.url),'utf8'));
const allDocuments=read('official-documents.json'); const documents=allDocuments.slice(0,41); const attachments=read('official-attachment-extracts.json');
const scholarships=read('scholarships.json'),events=read('academic-events.json'),profile=read('profile-field-requirements.json');
const context={documents,attachments};
const cloned=()=>structuredClone([scholarships,events]);
const record=id=>scholarships.records.find(r=>r.documentId===id);
function nodes(node){if(!node)return[];return[node,...(node.children||[]).flatMap(nodes),...nodes(node.when),...nodes(node.override)];}
test('JSON Schema and every quote/source reference validate against the frozen data',()=>{
 assert.deepEqual(validateStructuredDatasets(scholarships,events,context),{scholarships:10,events:74});
 assert.equal(documents.length,41);assert.equal(documents.reduce((n,d)=>n+d.sections.length,0),179);assert.equal(documents.reduce((n,d)=>n+(d.attachments?.length||0),0),55);
 assert.equal(scholarships.sourceDatasetSha256,createHash('sha256').update(JSON.stringify(documents)).digest('hex'));
});
test('forged quote, URL, unsupported numeric threshold and unknown field fail validation',()=>{
 for(const mutation of [
  s=>{s.records[2].sourceEvidence[0].quote+='임의 내용';},
  s=>{s.records[2].sourceEvidence[0].sourceUrl='https://example.com';},
  s=>{nodes(s.records[2].eligibilityConditions).find(n=>n.profileField==='cumulativeGpa').value=4.99;},
  s=>{nodes(s.records[2].eligibilityConditions).find(n=>n.profileField==='cumulativeGpa').profileField='studentNumber';}
 ]){const[s,e]=cloned();mutation(s);assert.throws(()=>validateStructuredDatasets(s,e,context));}
});
test('SeAH initial cumulative/continuing semester GPA and planned credits stay separate',()=>{
 const r=record('notice-944731'),initial=nodes(r.eligibilityConditions),continuing=nodes(r.continuationConditions);
 const g=initial.find(n=>n.profileField==='cumulativeGpa');assert.deepEqual([g.value,g.gpaScale,g.period.kind,g.period.semester],[3.5,4.5,'cumulative_through','2026-1']);
 const p=continuing.find(n=>n.profileField==='semesterGpa');assert.equal(p.phase,'continuation');assert.equal(p.period.kind,'previous_semester');
 const c=initial.find(n=>n.profileField==='plannedSemesterCredits');assert.equal(c.period.kind,'future_semester');assert.equal(c.period.semester,'2027-1');assert.equal(c.value,12);
 const[s,e]=cloned();nodes(s.records[2].eligibilityConditions).find(n=>n.profileField==='cumulativeGpa').period.kind='previous_semester';assert.throws(()=>validateStructuredDatasets(s,e,context),/GPA mixed/);
});
test('Love scholarship uses GPA-scale OR and keeps returning-student exception manual',()=>{
 const tree=record('notice-944799').eligibilityConditions;
 const alternatives=tree.children.find(n=>n.kind==='group'&&n.operator==='OR');
 assert.deepEqual(alternatives.children.map(c=>[c.value,c.gpaScale,c.period.semester]),[[3.8,4.5,'2026-1'],[3.6,4.3,'2026-1']]);
 const exception=tree.children.find(n=>n.kind==='exception');assert.equal(exception.machineComparable,false);assert.equal(exception.override.operator,'OR');assert.ok(nodes(exception).filter(n=>n.kind==='condition').every(n=>!n.machineComparable));
});
test('missing GPA scale never enables numeric automatic comparison; percentile is not GPA',()=>{
 const g=nodes(record('scholarship-guide').eligibilityConditions).find(n=>n.profileField==='semesterGpa');assert.equal(g.gpaScale,null);assert.equal(g.machineComparable,false);
 const p=nodes(record('notice-944768').eligibilityConditions).find(n=>n.profileField==='semesterPercentile');assert.equal(p.value,70);assert.equal(p.gpaScale,null);assert.equal(p.unit,'백분위 점수');
 const[s,e]=cloned();nodes(s.records[0].eligibilityConditions).find(n=>n.profileField==='semesterGpa').machineComparable=true;assert.throws(()=>validateStructuredDatasets(s,e,context),/Unknown GPA scale/);
});
test('HWP-only GPA tables remain unreviewed and cannot be automatic conditions',()=>{
 const grades=nodes(record('notice-944761').eligibilityConditions).filter(n=>n.profileField==='semesterGpa');
 assert.deepEqual(grades.map(n=>[n.value,n.gpaScale]),[[4,4.5],[3.82,4.3],[3.56,4]]);
 assert.ok(grades.every(n=>n.verificationStatus==='extracted_unreviewed'&&!n.machineComparable));
 assert.equal(attachments.find(a=>a.id==='attachment-1015777').format,'hwp5');
});
test('missing conditions/unread attachments cannot yield complete positive eligibility',()=>{
 for(const r of scholarships.records){assert.equal(r.completenessStatus,'partial');assert.equal(r.decisionPolicy.allowPositiveDecision,false);assert.equal(r.decisionPolicy.missingFieldResult,'unknown');assert.ok(r.missingInformation.length);}
 const[s,e]=cloned();s.records[2].completenessStatus='complete';assert.throws(()=>validateStructuredDatasets(s,e,context),/Incomplete/);
});
test('selected attachment signatures and extraction failures are recorded separately',()=>{
 assert.equal(attachments.length,48);assert.equal(attachments.filter(a=>a.downloadStatus==='downloaded').length,12);
 assert.equal(attachments.filter(a=>a.extractionStatus==='extracted').length,9);assert.equal(attachments.filter(a=>a.extractionStatus==='no_readable_text').length,3);
 const unread=attachments.find(a=>a.id==='attachment-1015830');assert.ok(unread.parts.every(p=>!p.text));assert.equal(unread.verificationStatus,'unreviewed');
 const[s,e]=cloned();s.records[1].sourceEvidence[0]={...s.records[1].sourceEvidence[0],sourceType:'attachment',sourceUrl:unread.sourceUrl,partId:'page-1',pageNumber:1};assert.throws(()=>validateStructuredDatasets(s,e,context),/Unread attachment/);
});
test('calendar year/semester, cross-month periods and date-only precision match sources',()=>{
 const jan=events.records.find(e=>e.title==='2027-1학기 복학 접수 시작');assert.equal(jan.startDate,'2027-01-11');assert.equal(jan.applicableSemester,'2027-1');assert.equal(jan.startTime,null);
 const cross=events.records.find(e=>e.title==='2027-1학기 캠퍼스내 소속변경 신청');assert.equal(cross.startDate,'2026-10-27');assert.equal(cross.endDate,'2026-11-02');assert.ok(cross.sourceEvidence.length>=2);
 const future=events.records.find(e=>e.title==='2027-2학기 등록');assert.equal(future.applicableSemester,'2027-2');assert.equal(future.startDate,'2027-08-20');
 const[s,e]=cloned();e.records.find(v=>v.title==='학기말 시험').endDate='2030-12-21';assert.throws(()=>validateStructuredDatasets(s,e,context),/Calendar date/);
});
test('publication dates, unknown semesters and related deadlines are not substituted',()=>{
 const work=record('notice-944772');assert.equal(work.applicationDeadline.date,'2027-01-07');
 const consent=events.records.find(e=>e.title.includes('서류제출·가구원'));assert.equal(consent.endDate,'2027-01-14');
 const graduation=events.records.find(e=>e.documentId==='notice-943876');assert.equal(graduation.applicableSemester,null);assert.equal(graduation.startDate,'2026-09-01');assert.notEqual(graduation.startDate,documents.find(d=>d.id===graduation.documentId).publishedAt);
 assert.equal(record('notice-944800').applicationStart,null);assert.equal(record('notice-944780').applicationDeadline,null);
});
test('unreviewed/cancelled events never become ready planner entries',()=>{
 assert.equal(events.records.filter(e=>e.readyForPlanner).length,29);
 assert.ok(events.records.filter(e=>e.verificationStatus!=='reviewed_against_source').every(e=>!e.readyForPlanner));
 const[s,e]=cloned();e.records[0].readyForPlanner=true;assert.throws(()=>validateStructuredDatasets(s,e,context),/Unreviewed/);
 const[s2,e2]=cloned();const active=e2.records.find(e=>e.readyForPlanner);active.status='cancelled';assert.throws(()=>validateStructuredDatasets(s2,e2,context),/cancelled/);
});
test('STEP 22 date-only reviews retain provenance and do not enable planner automation',()=>{
 const audit=JSON.parse(readFileSync(new URL('../src/data/personalization-data-review.json',import.meta.url),'utf8'));
 assert.equal(audit.previouslyReviewedReconfirmed,22);
 assert.equal(audit.additionalDateReviews.length,20);
 assert.equal(events.records.filter(e=>e.verificationStatus==='reviewed_against_source').length,49);
 for(const checked of audit.additionalDateReviews){const event=events.records.find(e=>e.id===checked.eventId);assert.equal(event.startDate,checked.startDate);assert.equal(event.endDate,checked.endDate);assert.equal(event.readyForPlanner,false);assert.ok(event.sourceEvidence.length);}
 assert.equal(audit.scholarshipReviews.length,3);
 assert.ok(audit.scholarshipReviews.every(s=>s.completenessStatus==='partial'&&s.remaining.length));
});
test('closed/upcoming/date-only deadline are temporal states, never eligibility or selection',()=>{
 const now=new Date('2026-12-06T12:00:00+09:00');
 assert.equal(applicationWindowStatus(record('notice-944768'),now),'closed');assert.equal(applicationWindowStatus(record('notice-944799'),now),'upcoming');
 assert.equal(applicationWindowStatus(record('notice-944731'),now),'deadline_day_time_unknown');
 assert.equal(applicationWindowStatus(record('notice-944772'),now),'within_window');assert.equal(record('notice-944772').decisionPolicy.allowPositiveDecision,false);
 assert.equal(applicationWindowStatus(record('notice-944780'),now),'unknown');
 const invalid=structuredClone(record('notice-944772'));invalid.applicationDeadline.date='2027-02-30';assert.equal(applicationWindowStatus(invalid,now),'unknown');
});
test('needed profile fields are tied to real conditions and do not require personal identifiers',()=>{
 const fields=new Set(profile.fields.map(f=>f.field));
 for(const r of scholarships.records)for(const n of [...nodes(r.eligibilityConditions),...nodes(r.continuationConditions)])if(n.kind==='condition')assert.ok(fields.has(n.profileField));
 for(const name of ['studentNumber','name','phone','birthDate','bankAccount'])assert.equal(fields.has(name),false);
 assert.ok(profile.fields.every(f=>f.usedBy.length&&f.missingBehavior.includes('unknown')));
});
