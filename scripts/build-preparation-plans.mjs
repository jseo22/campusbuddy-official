import fs from 'node:fs';
import crypto from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const docs=read('src/data/official-documents.json'),scholarships=read('src/data/scholarships.json').records,events=read('src/data/academic-events.json').records;
const plans=[];
const point=p=>p?.verificationStatus==='reviewed_against_source'&&p.sourceEvidence.every(e=>e.verificationStatus==='reviewed_against_source')?p:null;
const evidence=(doc,quote,sectionIndex=0)=>({documentId:doc.id,sourceUrl:doc.url,sourceType:'document',sectionIndex,partId:null,pageNumber:null,quote,quoteSha256:crypto.createHash('sha256').update(quote).digest('hex'),verificationStatus:'partially_reviewed'});
const item=(id,title,type,requirement,sourceEvidence,extra={})=>({id,title,type,requirement,condition:null,sourceEvidence,sourceStatus:'source_matched',officialStart:null,officialDeadline:null,leadDays:type==='request'?7:type==='writing'?4:type==='document'?3:type==='submission'?1:5,dependsOn:[],link:null,...extra});
for(const r of scholarships){
 const entries=[];
 function conditionQuotes(n){if(!n)return [];if(n.kind==='group')return n.children.flatMap(conditionQuotes);if(n.kind==='exception')return [];return n.sourceEvidence.filter(e=>e.verificationStatus==='reviewed_against_source');}
 const criteria=conditionQuotes(r.eligibilityConditions);
 const documents=r.requiredDocuments.filter(d=>d.required!==false&&d.verificationStatus==='reviewed_against_source'&&d.sourceEvidence.every(e=>e.verificationStatus==='reviewed_against_source'));
 const method=r.applicationMethod?.verificationStatus==='reviewed_against_source'?r.applicationMethod:null;
 if(!documents.length&&!method)continue;
 if(criteria.length)entries.push(item('eligibility','공고의 지원 대상 확인','check','recommended',[criteria[0]]));
 documents.forEach((d,i)=>entries.push(item('document-'+i,d.name+(/소개서|계획서|신청서|동의서|확약서|이력서|에세이/.test(d.name)?' 작성':' 준비'),/추천서|추천\/직인/.test(d.name)?'request':/소개서|계획서|신청서|에세이|이력서/.test(d.name)?'writing':'document',d.required===true&&!d.conditionNote?'required':'conditional',d.sourceEvidence,{condition:d.conditionNote,link:d.sourceEvidence[0].sourceUrl})));
 if(method){const title=/QR/.test(method.text)?'포스터 QR코드로 온라인 신청서 작성':/우편/.test(method.text)?'우편으로 신청 서류 제출':/이메일/.test(method.text)?'신청 서류를 스캔·압축하여 이메일 제출':r.recordType==='payment_request'?'장학생 서약서·지급요청서 작성':'안내된 방법으로 신청';entries.push(item('submit',title,'submission','required',method.sourceEvidence,{dependsOn:entries.map(i=>i.id),link:method.sourceEvidence[0].sourceUrl,officialDeadline:point(r.applicationDeadline),officialStart:point(r.applicationStart),detail:method.text}));}
 const additional=events.filter(e=>e.documentId===r.documentId&&/서류제출.*동의/.test(e.title)&&e.readyForPlanner&&e.verificationStatus==='reviewed_against_source');
 for(const e of additional){const date={date:e.endDate,time:e.endTime,timeZone:'Asia/Seoul',precision:e.endTime?'minute':'date',verificationStatus:'reviewed_against_source',sourceEvidence:e.sourceEvidence};entries.push(item('additional-documents','서류 제출·가구원 동의 대상 확인','check','recommended',e.sourceEvidence,{condition:null,officialDeadline:date,dependsOn:[],detail:e.sourceEvidence[0].quote,link:e.sourceEvidence[0].sourceUrl}));}
 plans.push({id:'prep-'+r.documentId,documentId:r.documentId,scholarshipId:r.id,title:r.scholarshipName,category:'장학금',sourceUrl:r.sourceEvidence[0]?.sourceUrl??method.sourceEvidence[0].sourceUrl,applicableSemester:r.applicableSemester,officialStart:point(r.applicationStart),officialDeadline:point(r.applicationDeadline),partial:true,items:entries});
}
function general(id,title,category,selections){const doc=docs.find(d=>d.id===id);if(!doc)throw Error(id);const entries=selections.map(([key,label,type,requirement,pattern,extra={}])=>{const section=doc.sections.find(s=>s.text.split('\n').some(l=>l.includes(pattern)));const line=section?.text.split('\n').find(l=>l.includes(pattern));if(!line)throw Error(id+': '+pattern);return item(key,label,type,requirement,[evidence(doc,line,doc.sections.indexOf(section))],{link:doc.url,...extra});});plans.push({id:'prep-'+id,documentId:id,scholarshipId:null,title,category,sourceUrl:doc.url,applicableSemester:doc.applicableSemester??null,officialStart:null,officialDeadline:null,partial:true,items:entries});}

general('exchange-application','정규학기 교환학생 지원 준비','교환학생',[
 ['notice','해당 파견 학기 모집 공고·안내책자 확인','check','recommended','학기별 전형 일정과 배정가능 대학 명단은'],
 ['english','영어권 지원용 온라인 지원서·TOEFL 성적표 준비','document','conditional','온라인 지원서, TOEFL 성적표 1부',{condition:'영어권 전형 지원자',dependsOn:['notice']}],
 ['language','비영어권 공인어학증명서 준비','document','conditional','온라인 지원서, 해당 언어의 공인어학증명서 1부',{condition:'비영어권 전형 지원자',dependsOn:['notice']}],
 ['apply','연세포탈에서 해외파견프로그램 신청','submission','required','연세포탈서비스 → 로그인 → 학사정보시스템 → 학사행정 → 국제학생교류',{dependsOn:['notice','english','language']}],
]);
general('leave','일반휴학 준비','휴학·복학',[
 ['check','내 휴학 가능 학기 조회','check','recommended','본인의 최대 휴학가능 학기 및 사용학기는'],
 ['return','반납할 장학금·도서 확인','procedure','conditional','장학금과 미납도서 반납 후',{condition:'반납할 장학금이나 미납도서가 있는 경우'}],
 ['submit','포탈에서 일반휴학 신청','submission','required','신청방법 : 연세포탈서비스',{dependsOn:['check','return']}]
]);
general('return','복학 신청 준비','휴학·복학',[
 ['check','해당 학기 복학·수강신청 일정 확인','check','recommended','복학 일자에 따라 수강신청 및 등록기간'],
 ['submit','포탈에서 복학 신청','submission','required','신청방법 : 연세포탈서비스',{dependsOn:['check']}]
]);
general('course-guide','수강신청 준비','수강신청',[
 ['check','마일리지와 대기순번 방식 확인','check','recommended','마일리지 수강신청과,'],
 ['choose','희망 과목별 마일리지 배분','procedure','conditional','수강을 희망하는 정도 만큼 과목별로 마일리지를 배분',{condition:'마일리지 선택제로 수강신청하는 경우'}],
 ['result','수강신청 결과 조회','procedure','recommended','별도의 신청결과 조회 시간을 두어',{dependsOn:['choose']}]
]);
general('graduation-guide','졸업·수료 신청 준비','졸업',[
 ['choose','졸업·수료·졸업연기 중 신청 유형 확인','check','recommended','8학기 이상 등록한 재학생은'],
 ['major','함께 인정받을 부전공·추가 전공 확인','procedure','conditional','부전공, 3전공, 마이크로 전공, 심화전공 이수자는',{condition:'해당 전공을 이수한 경우'}],
 ['submit','수강신청 전 졸업·수료 유형 신청','submission','conditional','8학기 이상 등록한 재학생은',{condition:'8학기 이상 등록한 재학생',dependsOn:['choose','major']}]
]);
general('notice-944806','2027-1 캠퍼스내 복수전공 준비','전공 신청',[
 ['check','지원 전공명과 지원 대상 확인','check','recommended','지원하는 전공(학과)명을 반드시 확인'],
 ['write','지원동기·진로희망·학업계획서 작성','writing','required','지원동기 및 진로희망, 학업계획서 작성'],
 ['submit','포탈에서 지원 전공 선택 후 신청','submission','required','지원동기 및 진로희망, 학업계획서 작성',{dependsOn:['check','write']}]
]);
const major=plans.find(p=>p.documentId==='notice-944806'),majorEvent=events.find(e=>e.documentId==='notice-944806'&&e.readyForPlanner&&e.verificationStatus==='reviewed_against_source');if(majorEvent){const date=(d,t)=>({date:d,time:t,timeZone:'Asia/Seoul',precision:t?'minute':'date',verificationStatus:'reviewed_against_source',sourceEvidence:majorEvent.sourceEvidence});major.officialStart=date(majorEvent.startDate,majorEvent.startTime);major.officialDeadline=date(majorEvent.endDate,majorEvent.endTime);major.items.at(-1).officialStart=major.officialStart;major.items.at(-1).officialDeadline=major.officialDeadline;}
general('tuition-guide','등록금 납부 준비','등록금',[
 ['account','포탈에서 가상계좌·등록금액 확인','check','required','가상계좌 및 등록금액을 확인하여'],
 ['limit','내 일일 이체 한도 확인','check','required','반드시 미리 본인의 일일 이체 한도를 확인'],
 ['pay','확인한 계좌로 등록금 전액 납부','submission','required','등록금 총액을 정확하게 전액 입금',{dependsOn:['account','limit']}],
 ['receipt','포탈에서 등록금 납부 내역 확인','procedure','recommended','등록금납부확인서 출력',{dependsOn:['pay']}]
]);
fs.writeFileSync('src/data/preparation-plans.json',JSON.stringify({schemaVersion:1,source:'curated-stored-official-evidence',plans},null,2)+'\n');
console.log(plans.map(p=>`${p.title}: ${p.items.length}`).join('\n'));
