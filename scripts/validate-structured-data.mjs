import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const Ajv=require('ajv');
const schema=JSON.parse(await readFile(new URL('../schemas/administrative-data.schema.json',import.meta.url),'utf8'));
const validate=new Ajv({allErrors:true,jsonPointers:true}).compile(schema);
const digest=s=>createHash('sha256').update(s).digest('hex');
const validDate=s=>/^20\d{2}-\d{2}-\d{2}$/.test(s)&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
export function validateStructuredDatasets(scholarships,events,{documents,attachments}){
 for(const dataset of [scholarships,events]){
  if(!validate(dataset))throw Error('Schema: '+JSON.stringify(validate.errors));
  if(dataset.sourceDatasetSha256!==digest(JSON.stringify(documents)))throw Error('Source snapshot changed');
 }
 const all=scholarships.records.concat(events.records),ids=new Set();
 for(const item of all){if(ids.has(item.id))throw Error('Duplicate record ID');ids.add(item.id);if(!documents.some(d=>d.id===item.documentId))throw Error('Unknown document');}
 function verifyEvidence(e){
  const doc=documents.find(d=>d.id===e.documentId);if(!doc)throw Error('Unknown evidence document');
  let text;
  if(e.sourceType==='attachment'){
   const file=attachments.find(a=>a.sourceUrl===e.sourceUrl&&a.documentId===e.documentId);
   const part=file?.parts.find(p=>p.id===e.partId);
   if(file?.extractionStatus!=='extracted'||!part||part.pageNumber!==e.pageNumber)throw Error('Unread attachment evidence');
   text=part.text;
  }else{
   if(e.sourceUrl!==doc.url)throw Error('Forged source URL');
   text=e.sourceType==='title'?doc.title:doc.sections[e.sectionIndex]?.text;
  }
  if(!text?.includes(e.quote)||digest(e.quote)!==e.quoteSha256)throw Error('Evidence quote mismatch');
 }
 function visit(value){
  if(!value||typeof value!=='object')return;
  if(value.sourceEvidence)for(const e of value.sourceEvidence)verifyEvidence(e);
  if(value.kind==='condition'){
   if(value.machineComparable && value.verificationStatus!=='reviewed_against_source')throw Error('Unreviewed automatic condition');
   const source=value.sourceEvidence.map(e=>e.quote).join('\n');
   const numbers=(source.match(/\d+(?:\.\d+)?/g)||[]).map(Number);
   if(typeof value.value==='number' && !numbers.includes(value.value))throw Error('Unsupported numeric condition: '+value.id);
   if(Array.isArray(value.value)&&value.value.some(v=>typeof v==='number'&&!numbers.includes(v)))throw Error('Unsupported numeric range');
   if(/Gpa$/.test(value.profileField)){
    if(value.machineComparable&&value.gpaScale===null)throw Error('Unknown GPA scale');
    if(value.gpaScale!==null&&!numbers.includes(value.gpaScale))throw Error('GPA scale not in evidence');
    if(value.machineComparable){
     const pairs=[...source.matchAll(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g)];
     if(!pairs.some(p=>Number(p[1])===value.value&&Number(p[2])===value.gpaScale)||value.operator!=='gte'||!source.includes('이상'))throw Error('GPA threshold/scale/operator differs from explicit source pair');
    }
    if(value.profileField==='cumulativeGpa'&&value.period.kind!=='cumulative_through')throw Error('Cumulative/semester GPA mixed');
    if(value.profileField==='semesterGpa'&&value.period.kind==='cumulative_through')throw Error('Cumulative/semester GPA mixed');
   }
   if(value.profileField==='plannedSemesterCredits'&&value.period.kind!=='future_semester')throw Error('Planned/earned credits mixed');
   if(value.profileField==='semesterPercentile'&&(value.gpaScale!==null||value.unit!=='백분위 점수'))throw Error('Percentile/GPA mixed');
  }
  for(const v of Object.values(value))if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object')visit(v);
 }
 for(const dataset of [scholarships,events])visit(dataset);
 for(const r of scholarships.records){
  for(const p of [r.applicationStart,r.applicationDeadline].filter(Boolean)){
   if(!validDate(p.date)||p.time===null&&p.precision!=='date'||p.time!==null&&p.precision!=='minute')throw Error('Invalid scholarship date precision');
   const quote=p.sourceEvidence.map(e=>e.quote).join('\n');
   if(!quote.includes(p.date.slice(0,4)))throw Error('Year not stated in application period evidence');
  }
  if(r.applicationStart&&r.applicationDeadline&&r.applicationStart.date>r.applicationDeadline.date)throw Error('Reversed scholarship period');
  if(r.completenessStatus==='complete'&&(r.verificationStatus!=='reviewed_against_source'||r.missingInformation.length||r.attachmentIds.some(id=>attachments.find(a=>a.id===id)?.extractionStatus!=='extracted')))throw Error('Incomplete scholarship marked complete');
  if(r.recordType!=='recruitment'&&r.recordType!=='mentorship_recruitment'&&r.applicationStart)throw Error('General guidance/policy/payment used as recruitment');
 }
 for(const e of events.records){
  if(!validDate(e.startDate)||!validDate(e.endDate)||e.startDate>e.endDate)throw Error('Invalid academic date');
  if(e.readyForPlanner&&(e.verificationStatus!=='reviewed_against_source'||!['scheduled','amended'].includes(e.status)))throw Error('Unreviewed/cancelled planner event');
  const calendar=e.sourceEvidence.find(v=>documents.find(d=>d.id===v.documentId)?.kind==='academic-calendar');
  if(calendar){
   const doc=documents.find(d=>d.id===calendar.documentId);
   const indices=doc.sections.map((s,i)=>s.text.split('\n').includes(calendar.quote)?i:-1).filter(i=>i>=0);
   const months=indices.map(i=>Number(/·\s*(\d+)월/.exec(doc.sections[i].heading)[1]));
   const m=/^(\d+) \(\w+\)(?: ~ (\d+) \(\w+\))? :/.exec(calendar.quote);
   if(!m)throw Error('Invalid calendar evidence');
   const first=Number(m[1]),last=Number(m[2]||m[1]);
   if(last<first&&months.length!==2)throw Error('Ambiguous cross-month calendar period');
   const sm=months[0],em=last<first?months[1]:sm;
   const y=month=>Number(doc.applicableSemester.slice(0,4))+(doc.applicableSemester.endsWith('-2')&&month<=2?1:0);
   const date=(month,day)=>`${y(month)}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
   if(e.startDate!==date(sm,first)||e.endDate!==date(em,last)||e.startTime!==null||e.endTime!==null)throw Error('Calendar date/time differs from official month context');
  }
 }
 return {scholarships:scholarships.records.length,events:events.records.length};
}
