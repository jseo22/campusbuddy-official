// Explicitly curated date review, not automatic promotion of every extracted event.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateStructuredDatasets} from './validate-structured-data.mjs';
const read=async p=>JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const docs=await read('src/data/official-documents.json'), events=await read('src/data/academic-events.json');
const checks=await read('src/data/official-structure-source-checks.json');
const attachments=await read('src/data/official-attachment-extracts.json');
const downloads=await read('.test-browser/structure/downloads.json');
if(checks.sourceDatasetSha256!==hash(docs))throw Error('Source snapshot changed');
const verified=id=>checks.documents.some(c=>c.documentId===id&&c.status==='checked'&&c.titleMatches&&c.sectionsMatch&&c.sectionsSha256===hash(docs.find(d=>d.id===id).sections));
const baseline=events.records.filter(e=>e.verificationStatus==='reviewed_against_source');
if(baseline.some(e=>!verified(e.documentId)))throw Error('Previously reviewed event source changed');
// Dates reviewed with their official month headings; cross-month entries deliberately omitted.
const curated=[
 ['event-5ae4f8e56f44bb38','2026-08-25','2026-08-25'],
 ['event-f82d2999b3f8d09f','2026-08-27','2026-08-27'],
 ['event-565b747bd8274ee5','2026-09-03','2026-09-07'],
 ['event-da6e25dcca16dba1','2026-09-14','2026-09-14'],
 ['event-5cbd13332afb99b1','2026-09-14','2026-09-18'],
 ['event-155c02063a6d8c5e','2026-10-13','2026-10-15'],
 ['event-802530512a7ac09c','2026-11-13','2026-11-13'],
 ['event-0b744bce9f164b90','2026-11-16','2026-11-16'],
 ['event-422be449ea76064e','2027-02-15','2027-02-26'],
 ['event-79a2a67018a02393','2027-02-22','2027-02-22'],
 ['event-251b527995f819a2','2027-02-23','2027-02-23'],
 ['event-8927fd52f49092f7','2027-02-25','2027-02-25'],
 ['event-e676960ee506ce83','2027-03-10','2027-03-12'],
 ['event-a5e50e32f6881e0d','2027-03-15','2027-03-15'],
 ['event-a0d8fc71f2616c23','2027-03-15','2027-03-19'],
 ['event-7bb20293b4ec1617','2027-04-13','2027-04-15'],
 ['event-5f323c28461632e8','2027-05-14','2027-05-14'],
 ['event-cf9197fda04ce7d5','2027-05-17','2027-05-17'],
 ['event-c8df4e046ebf97bb','2027-06-01','2027-06-01'],
 ['event-4a2b8901eec8c990','2027-08-20','2027-08-26'],
];
const reviewed=[];
for(const [id,start,end] of curated){
 const e=events.records.find(e=>e.id===id);
 if(!e||!verified(e.documentId)||e.startDate!==start||e.endDate!==end)throw Error('Curated date mismatch '+id);
 for(const evidence of e.sourceEvidence){const doc=docs.find(d=>d.id===evidence.documentId);if(!verified(evidence.documentId)||!doc?.sections[evidence.sectionIndex]?.text.includes(evidence.quote))throw Error('Quote missing '+id);}
 e.verificationStatus='reviewed_against_source';
 e.sourceEvidence.forEach(x=>x.verificationStatus='reviewed_against_source');
 // Date verified does not resolve personal applicability or trigger planner creation.
 const note='STEP 22: 공식 월 제목·연도·시작/종료일 재대조. 개인 적용 대상 미판단, 자동 플래너 등록 없음.';
 if(!e.notes.includes(note))e.notes.push(note);
 reviewed.push({eventId:id,startDate:start,endDate:end,sourceEvidence:e.sourceEvidence});
}
const scholarshipReviews=[];
for(const [id,remaining] of [
 ['notice-944731',['자기소개서·포토에세이·활동 이력·동의서 등 4개 첨부 미확인','주관적 추천 및 계속지원 예외','신청 시작일·마감 시각 미명시']],
 ['notice-944799',['이미지 포스터 본문 및 추가 서식 2개 미확인','복학생 직전 재학학기·건축학과 정규학기 예외','시작·마감 시각 미명시']],
 ['notice-944761',['HWP 평점 표 열 배치 시각 대조 미완료','총장 추천·학업 곤란 등 정성 판단','우편 접수 마감 시각 미명시']],
]){
 if(!verified(id))throw Error('Scholarship source changed '+id);
 const selected=attachments.filter(a=>a.documentId===id&&a.downloadStatus==='downloaded');
 for(const a of selected){const fresh=downloads.find(d=>d.id===a.id);if(!fresh||fresh.downloadStatus!=='downloaded'||fresh.sha256!==a.sha256)throw Error('Attachment changed '+a.id);}
 scholarshipReviews.push({documentId:id,sourceUrl:docs.find(d=>d.id===id).url,bodyReconfirmed:true,attachmentsReconfirmed:selected.map(a=>({id:a.id,sourceUrl:a.sourceUrl,sha256:a.sha256,extractionStatus:a.extractionStatus})),verificationStatus:'partially_reviewed',completenessStatus:'partial',remaining});
}
const audit={schemaVersion:1,checkedAt:checks.checkedAt,sourceDatasetSha256:hash(docs),previouslyReviewedReconfirmed:22,additionalDateReviews:reviewed,scholarshipReviews,reviewedEventCount:events.records.filter(e=>e.verificationStatus==='reviewed_against_source').length,fullyReviewedScholarships:0,notes:['원본 27개 문서·67개 문단·47개 첨부 메타데이터 보존','미확인 자료를 검토 완료로 승격하지 않음']};
validateStructuredDatasets(await read('src/data/scholarships.json'),events,{documents:docs,attachments});
await writeFile(new URL('../src/data/academic-events.json',import.meta.url),JSON.stringify(events,null,2)+'\n');
await writeFile(new URL('../src/data/personalization-data-review.json',import.meta.url),JSON.stringify(audit,null,2)+'\n');
console.log(JSON.stringify({reviewedEvents:audit.reviewedEventCount,unreviewed:67-audit.reviewedEventCount,fullyReviewedScholarships:0,scholarshipPackets:3}));
