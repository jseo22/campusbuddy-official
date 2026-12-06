import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
const documents=read('src/data/official-documents.json');
const events=read('src/data/academic-events.json');
const definitions=[
 ['943397','2026-2 캠퍼스내 복수전공 신청','2026-2','2026-06-23','2026-06-29','09:00','17:00','2026.6.23.(화) 09:00 ~ 6.29.(월) 17:00','전공 신청'],
 ['944804','2027-1 졸업예정자 복수전공 신청','2027-1','2026-12-22','2026-12-28','09:00','17:00','2026. 12. 22.(화) 09:00 ~ 12. 28.(월) 17:00','전공 신청'],
 ['944304','2027-1 캠퍼스내 소속변경 신청','2027-1','2026-10-27','2026-11-02','09:00','17:00','1) 신청기간: 2026. 10. 27.(화) 09:00 ~ 11. 2.(월) 17:00까지','전공 신청'],
 ['944702','2027-1 전공 신청 및 진입 확인','2027-1','2026-12-08','2026-12-28','09:00','23:59','1) 전공 신청 및 전공 진입 확인 기간: 2026. 12. 8.(화) 09시 ~ 12. 28.(월) 23시 59분','전공 신청'],
 ['944702','2027-1 전공신청 내역 확인 및 변경','2027-1','2026-12-31','2027-01-05','09:00','23:59','2) 전공신청 내역 확인 및 변경 기간: 2026. 12. 31.(목) 09시 ~ 2027. 1. 5.(화) 23시 59분','전공 신청'],
 ['943470','2026-2 등록금 분할납부 신청','2026-2','2026-06-22','2026-08-07',null,null,'▶ 2026. 6. 22.(월) ~ 2026. 8. 7.(금) (기간 종료 후 신청 불가)','등록금'],
 ['944085','2026-2 추가등록 및 학기초과생 등록','2026-2','2026-09-10','2026-09-14','09:30','17:00','2026. 9. 10.(목) 09:30 ~ 9. 14.(월) 17:00','등록금'],
];
for(const [notice,title,semester,start,end,st,et,quote,category] of definitions){
 const d=documents.find(d=>d.id==='notice-'+notice),index=d.sections.findIndex(s=>s.text.includes(quote));
 if(index<0)throw Error('Official quote changed: '+title);
 const id='event-quality-'+hash(title).slice(0,16);
 if(events.records.some(e=>e.id===id))continue;
 events.records.push({id,documentId:d.id,title,category,campus:'신촌·국제',degreeLevel:'학부',applicableSemester:semester,startDate:start,endDate:end,startTime:st,endTime:et,timeZone:'Asia/Seoul',targetStudents:'공고의 해당 신청 대상 학부생',sourceEvidence:[{documentId:d.id,sourceUrl:d.url,sourceType:'document',sectionIndex:index,partId:null,pageNumber:null,quote,quoteSha256:hash(quote),verificationStatus:'reviewed_against_source'}],verificationStatus:'reviewed_against_source',status:'scheduled',supersedes:null,readyForPlanner:true,notes:['공고 본문의 실제 신청 기간을 대조함. 신청 자격 충족 여부와 별도이며 최신 변경 공고는 원문에서 확인.']});
}
for(const [p,data] of [['academic-events',events],['scholarships',read('src/data/scholarships.json')]]){
 data.sourceDatasetSha256=hash(JSON.stringify(documents));
 fs.writeFileSync('src/data/'+p+'.json',JSON.stringify(data,null,2)+'\n');
}
console.log({documents:documents.length,sections:documents.reduce((n,d)=>n+d.sections.length,0),events:events.records.length});
