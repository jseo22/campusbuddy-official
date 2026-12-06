// Explicit source curation, not a general extractor or an eligibility engine.
// Automatic calendar candidates remain unreviewed unless listed in reviewedCalendarKeys.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { validateStructuredDatasets } from './validate-structured-data.mjs';
const data=new URL('../src/data/',import.meta.url);
const read=async name=>JSON.parse(await readFile(new URL(name,data),'utf8'));
const docs=await read('official-documents.json'), attachments=await read('official-attachment-extracts.json'), checks=await read('official-structure-source-checks.json');
const hash=value=>createHash('sha256').update(value).digest('hex');
const canonicalHash=hash(JSON.stringify(docs));
if(checks.sourceDatasetSha256!==canonicalHash)throw Error('Source-check snapshot is stale; recheck public sources first');
for(const checked of checks.documents)if(checked.sectionsMatch&&checked.sectionsSha256!==hash(JSON.stringify(docs.find(d=>d.id===checked.documentId)?.sections)))throw Error('Checked sections changed: '+checked.documentId);
const reviewed='reviewed_against_source', unreviewed='extracted_unreviewed';
const byId=id=>{const d=docs.find(d=>d.id===id);if(!d)throw Error('Missing document '+id);return d;};
let sequence=0;
function evidence(id,needle,{title=false,status=reviewed}={}) {
  const file=attachments.find(a=>a.id===id);
  const doc=file?byId(file.documentId):byId(id);
  const parts=file?file.parts:doc.sections;
  const index=title?-1:parts.findIndex(p=>p.text.includes(needle));
  if(!title && index<0)throw Error('Source quote missing: '+id+' / '+needle);
  const text=title?doc.title:parts[index].text;
  const quote=title?text:needle.includes('\n')?needle:text.split('\n').find(line=>line.includes(needle));
  if(!quote || !text.includes(quote))throw Error('Invalid quote');
  const check=checks.documents.find(d=>d.documentId===id);
  if(!file && (!check?.sectionsMatch||title&&!check?.titleMatches))status='needs_review';
  return {documentId:doc.id,sourceUrl:file?file.sourceUrl:doc.url,sourceType:title?'title':file?'attachment':'document',sectionIndex:file||title?null:index,partId:file?parts[index].id:null,pageNumber:file?parts[index].pageNumber:null,quote,quoteSha256:hash(quote),verificationStatus:status};
}
const period=(kind='unspecified',semester=null,asOf=null)=>({kind,semester,asOf});
function condition(field,operator,value,ev,{unit=null,applies=period(),gpaScale=null,scheme=null,required=true,phase='application',comparable=true,notes=[]}={}){
  return {id:'condition-'+(++sequence),kind:'condition',profileField:field,operator,value,unit,period:applies,gpaScale,scheme,required,phase,machineComparable:comparable&&ev.verificationStatus===reviewed&&(!/Gpa$/.test(field)||gpaScale!==null),sourceEvidence:[ev],verificationStatus:ev.verificationStatus,notes};
}
function manual(ev,notes=[],phase='application'){
  return {id:'manual-'+(++sequence),kind:'manual',profileField:null,operator:'manual_review',value:ev.quote,unit:null,period:period(),gpaScale:null,scheme:null,required:true,phase,machineComparable:false,sourceEvidence:[ev],verificationStatus:ev.verificationStatus,notes};
}
function group(operator,children,ev=children.flatMap(c=>c.sourceEvidence)){
  return {id:'group-'+(++sequence),kind:'group',operator,children,sourceEvidence:ev,verificationStatus:children.every(c=>c.verificationStatus===reviewed)?reviewed:'partially_reviewed'};
}
function exception(when,override,ev,notes){return {id:'exception-'+(++sequence),kind:'exception',when,override,machineComparable:false,sourceEvidence:[ev],verificationStatus:'needs_review',notes};}
function point(date,time,ev){return {date,time,timeZone:'Asia/Seoul',precision:time===null?'date':'minute',verificationStatus:ev.verificationStatus,sourceEvidence:[ev]};}
const requiredDoc=(name,ev,{required=true,conditionNote=null}={})=>({name,required,conditionNote,sourceEvidence:[ev],verificationStatus:ev.verificationStatus});
function scholarship(id,name,recordType){
 const d=byId(id);return {id:'scholarship-'+id,documentId:id,scholarshipName:name,recordType,campus:d.campus,degreeLevel:'학부',applicableSemester:d.applicableSemester??null,applicationStart:null,applicationDeadline:null,applicationMethod:null,eligibilityConditions:null,continuationConditions:null,requiredDocuments:[],sourceEvidence:[evidence(id,d.sections[0].text.split('\n')[0])],verificationStatus:'partially_reviewed',completenessStatus:'partial',missingInformation:[],attachmentIds:attachments.filter(a=>a.documentId===id).map(a=>a.id),notes:[],decisionPolicy:{allowPositiveDecision:false,missingFieldResult:'unknown',requiresAllMandatoryConditions:true,requiresConfirmedWindow:true,selectionNotGuaranteed:true}};
}
const method=(ev)=>({text:ev.quote,sourceEvidence:[ev],verificationStatus:ev.verificationStatus});
const scholarships=[];

// General guidance: an award type, not a current recruitment notice.
{
 const id='scholarship-guide',r=scholarship(id,'연세장학금 (소득분위별 장학금)','general_guidance');
 const ev=evidence(id,'국가장학금 성적기준 준용');
 r.eligibilityConditions=group('AND',[
  condition('semesterGpa','gte',2.36,ev,{unit:'평점',applies:period('previous_semester'),gpaScale:null,comparable:false,notes:['원문에 평점 만점이 명시되지 않음. 4.3 또는 4.5로 추정하지 않음']}),
  condition('semesterCredits','gte',12,ev,{unit:'학점',applies:period('previous_semester')}),
  manual(evidence(id,'한국장학재단의 국가장학금 성적기준을 충족한 일정 소득분위 이하인 자'),['소득구간 수치·별도 사업 기준 미확보']),
  manual(evidence(id,'글로벌인재대학 학생은 소속대학에 확인'))
 ]);
 r.missingInformation=['적용 학기·모집 기간','평점 만점','세부 소득구간·예외 기준','2027학년도 변경 공지와 개인별 적용 관계'];
 r.notes=['제도 안내이며 신청 가능 공고 아님','2027-1 변경 정책은 별도 레코드로 보관하며 자동 덮어쓰기하지 않음'];scholarships.push(r);
}
{
 const id='notice-944800',r=scholarship(id,'연세장학금 2027-1 지원구간 변경','policy_update');
 r.verificationStatus='needs_review';r.missingInformation=['이미지형 첨부의 기계 판독 본문','전액/부분 지급 조건을 신청 자격으로 해석할 수 없음','별도 모집 공고의 확정 신청 기간'];
 r.notes=['본문의 2026-12-22~2027-01-15는 대학배정장학금(자유)의 예정 기간으로, 연세장학금 신청 기간이 아님','2027 named 구간과 종전 숫자 소득분위를 동일한 값으로 자동 비교하지 않음'];
 r.sourceEvidence.push(evidence(id,'2027학년도 1학기부터'),evidence(id,'- 신청 기간:'));scholarships.push(r);
}
{
 const id='notice-944731',r=scholarship(id,'2027년도 제35기 세아해암장학생','recruitment');
 const target=evidence(id,'2027-1학기 기준 3학년');
 r.eligibilityConditions=group('AND',[
  condition('campus','eq','신촌',evidence(id,'',{title:true})),
  condition('degreeLevel','eq','학부',target,{applies:period('semester','2027-1')}),
  condition('enrollmentStatus','eq','재학',target,{applies:period('semester','2027-1')}),
  condition('yearLevel','eq',3,target,{unit:'학년',applies:period('semester','2027-1')}),
  condition('college','in',['이과대학','공과대학','인공지능융합대학','생명시스템대학'],target,{applies:period('semester','2027-1')}),
  condition('cumulativeGpa','gte',3.5,evidence(id,'2026-1학기까지 전체 성적'),{unit:'평점',gpaScale:4.5,applies:period('cumulative_through','2026-1')}),
  condition('financialAidBracket','lte',8,evidence(id,'2026-2학기 기준 소득분위'),{unit:'구간',scheme:'legacy_numeric_0_10',applies:period('semester','2026-2')}),
  condition('plannedSemesterCredits','gte',12,evidence(id,'2027년도 1학기 12학점'),{unit:'학점',applies:period('future_semester','2027-1')}),
  manual(evidence(id,'재단의 장학생 네트워크 활동')),manual(evidence(id,'명확한 과학자 비전')),manual(evidence(id,'취업을 목표로 수학 중인 학생 제외')),
  manual(evidence('attachment-1015737','공식 프로그램에 반드시 참석하겠습니다.'),['PDF 1쪽 시각 대조. 프로그램 참석·정당한 사유 판단은 수동'])
 ]);
 r.continuationConditions=group('AND',[
  condition('semesterGpa','gte',3.5,evidence(id,'직전학기 성적 3.5/4.5 미만'),{unit:'평점',gpaScale:4.5,applies:period('previous_semester'),phase:'continuation',comparable:false,notes:['기준 미달 1회 중단/2회 누적 상실을 단순 불합격으로 바꾸지 않음']}),
  exception(manual(evidence(id,'졸업학기 수강자는 적용 예외'),'졸업학기 예외 확인'.split('|'),'continuation'),null,evidence(id,'장학금 지원 학기 12학점 미만'),['12학점 기준은 계속지원 학기 기준이며 최초 신청의 예정 학점과 별도']),
  manual(evidence(id,'계속지원 중 휴학하는 경우'),'학적 변동 검토'.split('|'),'continuation')
 ]);
 r.applicationDeadline=point('2026-12-06',null,evidence(id,'7. 지원방법:'));r.applicationMethod=method(evidence(id,'7. 지원방법:'));
 for(const [needle,name]of [['가. 자기소개서','자기소개서'],['나. 포토에세이','포토에세이'],['다. 과학탐구활동','과학탐구활동 실행 이력서'],['라. 재단 공식','재단 공식 프로그램 참석 확약서'],['마. 개인정보','개인정보 제공 및 사용 동의서']])r.requiredDocuments.push(requiredDoc(name,evidence(id,needle)));
 r.missingInformation=['신청 시작일 및 마감 시각','나머지 첨부 서식 4개 미확인','주관적 추천·비전·계속지원 예외의 해석'];
 r.notes=['타 재단 미수혜자 우선은 추천 우선순위이며 필수 지원 자격으로 추가하지 않음'];scholarships.push(r);
}
{
 const id='notice-944799',file='attachment-1015826',r=scholarship(id,'바로바로론 사랑나눔 장학금 (2026 하반기)','recruitment');
 const g45=evidence(id,'3.8/4.5점 이상'),g43=evidence(id,'3.6/4.3점 이상'),economic=evidence(id,'기초생활수급자/ 차상위복지급여수급자');
 r.eligibilityConditions=group('AND',[
  condition('enrollmentStatus','eq','재학',g45,{applies:period('as_of',null,'2026-12-09')}),
  group('OR',[
   condition('semesterGpa','gte',3.8,g45,{unit:'평점',gpaScale:4.5,applies:period('semester','2026-1')}),
   condition('semesterGpa','gte',3.6,g43,{unit:'평점',gpaScale:4.3,applies:period('semester','2026-1')})
  ]),
  condition('economicSupportCategory','in',['기초생활수급자','차상위복지급여수급자'],economic),
  exception(manual(evidence(id,'복학생인 경우')),group('OR',[
   condition('semesterGpa','gte',3.8,g45,{unit:'평점',gpaScale:4.5,applies:period('previous_enrolled_semester'),comparable:false}),
   condition('semesterGpa','gte',3.6,g43,{unit:'평점',gpaScale:4.3,applies:period('previous_enrolled_semester'),comparable:false})
  ]),evidence(id,'복학생인 경우'),['복학생의 마지막 재학 학기 및 만점별 대안을 수동 검토. 3.8만 강제 적용하지 않음']),
  manual(evidence(id,'정규학기 내 재학생만 지원 가능'),['건축학과 등 예외는 자동 판단하지 않음']),
  manual(evidence(file,'국내 4년제 대학교 재학생')),manual(evidence(file,'중복 수혜 불가'))
 ]);
 const date=evidence(id,'2026.12.09');r.applicationStart=point('2026-12-09',null,date);r.applicationDeadline=point('2026-12-12',null,date);
 r.applicationMethod=method(evidence(file,'PDF 형태로 변환 후 하나의 파일로 압축하여 이메일 제출'));
 for(const [needle,name]of [['① 자기소개서','자기소개서'],['② 개인정보','개인정보 수집·이용 동의서'],['③ 재학증명서','재학증명서'],['④ 성적증명서','성적증명서'],['⑤ 자격요건','자격요건 증빙서류']])r.requiredDocuments.push(requiredDoc(name,evidence(file,needle)));
 r.requiredDocuments.push(requiredDoc('가족관계증명서 또는 주민등록등본',evidence(file,'부모님 명의로 발급될 경우'),{required:null,conditionNote:'부모님 명의 증빙인 경우'}));
 r.missingInformation=['이미지형 포스터 및 미확인 첨부 서식 2개','복학생·건축학과 등 예외 적용','시작·마감 시각 미명시'];
 r.notes=['학교 게시글 제목의 하로바로본과 실제 DOCX의 바로바로론 명칭을 함께 확인','성적 두 기준은 AND가 아닌 만점별 OR','학적 상태의 기준일은 신청 시점으로 해석이 필요하므로 자동 확정하지 않음'];
 // No explicit reference date for enrollment in source: do not invent one.
 r.eligibilityConditions.children[0].period=period();scholarships.push(r);
}
{
 const id='notice-944798',r=scholarship(id,'IDH 제4차 북한배경대학생 어학교육지원','recruitment');
 const target=evidence(id,'학부생, 휴학생, 졸업유예생 포함');
 r.eligibilityConditions=group('AND',[
  group('OR',[
   manual(evidence(id,'북한 출생 북한이탈주민 대학생'),['민감한 출생/이탈 배경은 별도 수동 확인']),
   manual(evidence(id,'제3국 출생 등 북한배경'),['다른 지원 경로. 첫 경로와 동시에 충족하도록 강제하지 않음'])
  ]),
  condition('specialProgramTargetConfirmed','eq',true,target,{comparable:false,notes:['대상 배경의 세부 개인정보를 수집하지 않고 별도 확인 필요']}),
  condition('enrollmentStatus','in',['학부생','휴학','졸업유예'],target,{comparable:false,notes:['학부생은 학위 범위와 학적 상태가 혼합된 원문으로 정규화 추가 검토']}),
  manual(evidence(id,'전체 오리엔테이션:')),manual(evidence(id,'방학기간 필수 수강'))
 ]);
 const ev=evidence(id,'3. 신청기간:');r.applicationStart=point('2026-12-01',null,ev);r.applicationDeadline=point('2026-12-15',null,ev);r.applicationMethod=method(evidence(id,'4. 신청방법:'));
 r.missingInformation=['이미지 포스터 QR 신청 경로 및 추가 조건','제출 서류 전체','시작·마감 시각'];r.notes=['2027 연간 활동 기간을 2027-1 신청 학기로 추정하지 않음','민감한 출생/이탈 배경을 필수 프로필로 요구하지 않음'];scholarships.push(r);
}
{
 const id='notice-944780',r=scholarship(id,'2026-2 주거안정장학금 지급요청','payment_request');
 r.verificationStatus='needs_review';r.applicationMethod=method(evidence(id,'한국장학재단 홈페이지에서 작성'));
 r.missingInformation=['신규 선발 공고가 아닌 지급요청 안내','1월8일·18일 복수 제출기한 및 요일 불일치','기존 수혜 상태와 월별 지급 요청 조건'];
 r.notes=['원문의 2027.1.18.(금), 1.19.(토)는 실제 월·화요일과 달라 확정 일정으로 등록하지 않음','2027년 미운영 예정 문구를 모든 장학금에 적용하지 않음'];scholarships.push(r);
}
{
 const id='notice-944779',r=scholarship(id,'2027 삼성드림클래스 대학생 멘토','mentorship_recruitment');
 r.eligibilityConditions=group('AND',[
  condition('expectedGraduationMonth','neq','2027-08',evidence(id,'2027년 8월 졸업예정자 지원 불가'),{unit:'연월'}),
  manual(evidence(id,'약정기간 2028년 2월까지')),manual(evidence(id,'입학예정자 지원 가능'))
 ]);
 const ev=evidence(id,'2026.12.01.');r.applicationStart=point('2026-12-01','08:00',ev);r.applicationDeadline=point('2026-12-21','22:00',ev);
 r.missingInformation=['이미지형 선발공고 미추출','재단 홈페이지의 전체 조건·신청방법·제출서류'];r.notes=['학년무관·전공무관은 제한 없음으로 유지하며 가상의 학년/전공 범위를 만들지 않음','학부생 부분만 지원; 대학원 자격 판단은 범위 밖'];scholarships.push(r);
}
{
 const id='notice-944772',r=scholarship(id,'2027-1 1차 국가근로장학금 신청','recruitment');
 const ev=evidence(id,'1. 학생신청기간:');r.applicationStart=point('2026-11-24','09:00',ev);r.applicationDeadline=point('2027-01-07','18:00',ev);r.applicationMethod=method(evidence(id,'3. 신청방법:'));
 r.missingInformation=['이미지형 PDF 신청 안내 본문 미추출','성적·지원구간·개별 대상자 조건','제출 서류 상세'];
 r.notes=['가구원 동의/서류 마감 2027-01-14 18:00은 학생 신청 마감 2027-01-07과 분리해 일정으로 저장'];scholarships.push(r);
}
{
 const id='notice-944768',r=scholarship(id,'2026 겨울 국가근로 희망근로지 1차 신청','recruitment');
 const ev=evidence(id,'1. 신청대상:');
 r.eligibilityConditions=group('AND',[
  condition('nationalWorkApplied','eq',true,ev,{applies:period('semester','2026-2')}),
  condition('semesterPercentile','gte',70,ev,{unit:'백분위 점수',applies:period('previous_semester'),notes:['70점은 평점 70이 아님']}),
  condition('financialAidBracket','between',[0,9],ev,{unit:'구간',scheme:'legacy_numeric_0_10',applies:period('semester','2026-2')}),
  condition('workCampusAvailability','contains_any',['신촌','국제'],ev,{notes:['학생 소속 캠퍼스가 아니라 근로 가능 캠퍼스 조건']}),
  condition('enrollmentStatus','not_in',['휴학','학기수료'],evidence(id,'단, 휴학생 및 소득분위 없는 학생')),
  condition('receivedWorkInvitation','eq',true,evidence(id,'문자 안내를 받은 경우에만')),
  manual(evidence(id,'국가근로 또는 기타 교내근로와 중복 불가')),manual(evidence(id,'근무 시간과 수업 시간표'))
 ]);
 const date=evidence(id,'2. 신청기간:');r.applicationStart=point('2026-12-02','15:00',date);r.applicationDeadline=point('2026-12-03','14:00',date);r.applicationMethod=method(evidence(id,'3. 신청방법:'));
 r.requiredDocuments=[requiredDoc('별도 신청서 제출 불필요',evidence(id,'신청서 별도 제출 불필요'),{required:false})];
 r.missingInformation=['국가근로 선행 신청 자격 상세와 학적 상태 확인','개인 시간표·근로 중복·예외 및 최종 부서 배정'];r.notes=['조건 일부 충족은 선발 보장이 아님','계속근로자도 반드시 신청해야 함'];scholarships.push(r);
}
{
 const id='notice-944761',file='attachment-1015777',r=scholarship(id,'2027년도 제14기 운해장학생','recruitment');
 const grades=evidence(file,'4.5 만점\n4.3 만점\n4.0 만점\n평점평균 기준\n4.0 이상\n3.82 이상\n3.56 이상',{status:unreviewed});
 const target=evidence(id,'2026년 12월 현재 기준 재학중인');
 r.eligibilityConditions=group('AND',[
  condition('enrollmentStatus','eq','재학',target,{applies:period('as_of',null,'2026-12-01'),comparable:false,notes:['12월 현재를 특정 날짜로 고정하지 않음']}),
  condition('yearLevel','in',[1,2,3],target,{unit:'학년',comparable:false,notes:['5·6년제의 4학년 예외가 있으므로 단독 판단 불가']}),
  condition('ageOnReferenceDate','lt',27,evidence(id,'2026년 12월 31일 기준 만 27세 미만'),{unit:'만 나이',applies:period('as_of',null,'2026-12-31')}),
  group('OR',[[4.5,4.0],[4.3,3.82],[4.0,3.56]].map(([gpaScale,value])=>condition('semesterGpa','gte',value,grades,{unit:'평점',gpaScale,applies:period('semester','2026-1'),comparable:false,notes:['HWP 표의 열 배치 시각 대조 미완료']}))),
  exception(manual(evidence(id,'5년제 또는 6년제')),null,evidence(id,'5년제 또는 6년제'),['4학년 예외를 정규 4년제에게 적용하지 않음']),
  manual(evidence(id,'성적증명서 및 2학기 등록서류를 제출할 수 없는 경우')),
  group('OR',[manual(evidence(id,'이공계 전문 학생')),manual(evidence(id,'가정형편 때문에 학업에 곤란함'))])
 ]);
 r.eligibilityConditions.children[0].period=period();
 const ev=evidence(id,'5. 신청기간:');r.applicationStart=point('2026-11-30',null,ev);r.applicationDeadline=point('2026-12-28',null,ev);r.applicationMethod=method(evidence(id,'우체국 소인까지 유효'));
 for(const [needle,name,optional]of [
  ['(1) 장학금 신청지원서','장학금 신청지원서',false],['(2) 자기소개서','자기소개서 및 학업계획서',false],['(3) 성적증명서','2026-1 성적증명서',false],['(4) 기초생활수급자','해당자 증명서',true],['(5) 부모 및 학비','지방세 세목별 과세증명서',false],['(6) 주민등록등본','주민등록등본 또는 가족관계증명서',false],['(7) 대학교 총장','총장 추천/직인',false],['(8) 개인정보','개인정보 수집 및 이용 동의서',false]])r.requiredDocuments.push(requiredDoc(name,evidence(file,needle,{status:unreviewed}),{required:optional?null:true,conditionNote:optional?'해당 학생에 한함':null}));
 r.missingInformation=['HWP 표 배치 및 전체 예외의 추가 검토','정량 기준 이외 추천·학업 곤란 판단','우편 마감 시각 미명시'];r.notes=['지원서의 평점 입력란 4.5 표기는 선발요강의 다른 만점 지원자 기준을 없애는 근거가 아님','양식의 신상 입력칸은 CampusBuddy 프로필 필수 항목으로 복제하지 않음'];scholarships.push(r);
}

// Academic events are generated below. No scholarship eligibility is decided here.
const events=[],unresolvedItems=[];
const reviewedCalendarKeys=new Set([
 '2026-2학기 수강신청|2026-08-10|2026-08-14',
 '2026-2학기 등록|2026-08-21|2026-08-27',
 '2026-2학기 복학 접수 마감|2026-08-24|2026-08-24',
 '학기말 시험|2026-12-15|2026-12-21',
 '2027-1학기 복학 접수 시작|2027-01-11|2027-01-11',
 '2027-1학기 휴학 접수 시작|2027-02-01|2027-02-01',
 '2027-1학기 수강신청|2027-02-15|2027-02-19',
 '2027-1학기 등록|2027-02-22|2027-02-26',
 '수강신청 확인 및 변경|2027-03-04|2027-03-08',
 '학기말 시험|2027-06-15|2027-06-21',
]);
const eventMap=new Map();
function addEvent({docId,title,startDate,endDate,startTime=null,endTime=null,semester=null,target='신촌·국제캠퍼스 학부: 개인별 적용 대상 추가 확인',ev,verified=false,notes=[]}){
 const d=byId(docId);const key=[title.replace(/\s/g,''),startDate,endDate,startTime,endTime,semester].join('|');
 const old=eventMap.get(key);
 if(old){if(!old.sourceEvidence.some(e=>e.quoteSha256===ev.quoteSha256&&e.documentId===ev.documentId))old.sourceEvidence.push(ev);return old;}
 const status=verified&&ev.verificationStatus===reviewed?reviewed:unreviewed;
 const e={id:'event-'+hash(key).slice(0,16),documentId:docId,title,category:/장학|국가근로/.test(title)?'장학금':/전공|소속변경/.test(title)?'전공 신청':/수강/.test(title)?'수강신청':/휴학|복학/.test(title)?'휴학·복학':/졸업|학위/.test(title)?'졸업':/등록|납부/.test(title)?'등록금':'학사일정',campus:d.campus,degreeLevel:'학부',applicableSemester:semester,startDate,endDate,startTime,endTime,timeZone:'Asia/Seoul',targetStudents:target,sourceEvidence:[ev],verificationStatus:status,status:status===reviewed?'scheduled':'needs_confirmation',supersedes:null,readyForPlanner:status===reviewed,notes};
 events.push(e);eventMap.set(key,e);return e;
}
const dateString=(year,month,day)=>`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
const week=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const calendarYear=(doc,month)=>Number(doc.applicableSemester.slice(0,4))+(doc.applicableSemester.endsWith('-2')&&month<=2?1:0);
for(const d of docs.filter(d=>d.kind==='academic-calendar')){
 const rows=d.sections.flatMap((s,index)=>s.text.split('\n').map(line=>({line,index,month:Number(/·\s*(\d+)월/.exec(s.heading)?.[1])})));
 const done=new Set();
 for(const row of rows){
  const m=/^(\d{2}) \((\w{3})\)(?: ~ (\d{2}) \((\w{3})\))? : (.+)$/.exec(row.line);
  if(!m||!/휴학|복학|수강|등록|졸업|전공|소속변경|시험|개강|방학|학위수여/.test(m[5]))continue;
  if(done.has(row.line))continue;done.add(row.line);
  const startDay=Number(m[1]),endDay=Number(m[3]||m[1]);let sm=row.month,em=row.month;
  const copies=rows.filter(r=>r.line===row.line);
  if(endDay<startDay){
   // Cross-month dates need BOTH adjacent official month headings, not a guess.
   if(copies.length!==2||copies[1].month!==copies[0].month%12+1){unresolvedItems.push({id:'unresolved-'+hash(d.id+row.line).slice(0,12),documentId:d.id,reason:'월 경계 기간의 두 공식 월 문맥을 확보하지 못함',sourceEvidence:[evidence(d.id,row.line,{status:unreviewed})]});continue;}
   sm=copies[0].month;em=copies[1].month;
  }
  const startDate=dateString(calendarYear(d,sm),sm,startDay),endDate=dateString(calendarYear(d,em),em,endDay);
  if(week[new Date(startDate+'T12:00:00+09:00').getUTCDay()]!==m[2]||week[new Date(endDate+'T12:00:00+09:00').getUTCDay()]!==(m[4]||m[2])){
   unresolvedItems.push({id:'unresolved-'+hash(d.id+row.line).slice(0,12),documentId:d.id,reason:'원문 요일과 정규화된 날짜 불일치: 확정 일정 미등록',sourceEvidence:[evidence(d.id,row.line,{status:unreviewed})]});continue;
  }
  const verified=reviewedCalendarKeys.has([m[5],startDate,endDate].join('|'));
  const ev=evidence(d.id,row.line,{status:verified?reviewed:unreviewed});
  const explicit=/\b(20\d{2})-([12])학기/.exec(m[5]);
  const semester=/학위수여|졸업예배/.test(m[5])||/20\d{2}학년도/.test(m[5])&&!explicit?null:explicit?`${explicit[1]}-${explicit[2]}`:d.applicableSemester;
  const e=addEvent({docId:d.id,title:m[5],startDate,endDate,semester,ev,verified,notes:[`공식 월 제목: ${d.sections[row.index].heading}`,'날짜 정규화는 공식 학기 화면의 월/연도 문맥 기준. 시각은 원문에 없어 null','적용 대상 세부 조건을 확인한 뒤 플래너에서 수동 선택 필요']});
  if(copies.length===2)for(const duplicate of copies.slice(1)){
   const second={...ev,sectionIndex:duplicate.index};if(!e.sourceEvidence.some(v=>v.documentId===second.documentId&&v.sectionIndex===second.sectionIndex&&v.quote===second.quote))e.sourceEvidence.push(second);
  }
 }
}
// Explicit notice periods: dates are curated with their own scope, never publication dates.
for(const r of scholarships){
 if(r.applicationStart&&r.applicationDeadline&&['recruitment','mentorship_recruitment'].includes(r.recordType))addEvent({docId:r.documentId,title:r.scholarshipName+(/신청$/.test(r.scholarshipName)?'':' 신청'),startDate:r.applicationStart.date,endDate:r.applicationDeadline.date,startTime:r.applicationStart.time,endTime:r.applicationDeadline.time,semester:r.applicableSemester,target:'공고의 지원 자격·대상 확인 필요. 기간 내라는 사실은 신청 자격/선발을 보장하지 않음',ev:r.applicationStart.sourceEvidence[0],verified:true,notes:r.missingInformation});
 if(r.documentId==='notice-944731')addEvent({docId:r.documentId,title:r.scholarshipName+' 제출 마감',startDate:r.applicationDeadline.date,endDate:r.applicationDeadline.date,semester:r.applicableSemester,ev:r.applicationDeadline.sourceEvidence[0],verified:true,notes:['시작일·마감 시각 미명시. 마감 당일 신청 가능으로 단정하지 않음']});
}
addEvent({docId:'notice-944772',title:'2027-1 1차 국가근로 서류제출·가구원 동의',startDate:'2026-11-24',endDate:'2027-01-14',startTime:'09:00',endTime:'18:00',semester:'2027-1',ev:evidence('notice-944772','2. 서류제출 및 가구원 동의기간:'),verified:true,notes:['학생 신청 마감 1월7일과 다른 절차']});
addEvent({docId:'notice-943876',title:'2027년 2월 졸업 신청 (학사학위수료자)',startDate:'2026-09-01',endDate:'2027-01-31',startTime:'09:00',endTime:'17:00',ev:evidence('notice-943876','2. 신청 기간:'),target:'학사학위수료자',verified:true,notes:['졸업 연도와 신청 학기를 동일시하지 않아 applicableSemester:null']});
addEvent({docId:'notice-944360',title:'2027년 2월 학부 졸업 신청·변경 (2차)',startDate:'2026-10-27',endDate:'2026-11-02',startTime:'09:00',endTime:'17:00',ev:evidence('notice-944360','1. 졸업 신청 및 변경 기간(2차)'),verified:true});
addEvent({docId:'notice-944806',title:'2027-1 캠퍼스내 복수전공 신청',startDate:'2026-12-22',endDate:'2026-12-28',startTime:'09:00',endTime:'17:00',semester:'2027-1',ev:evidence('notice-944806','2026.12.22.(화) 09:00'),verified:true,notes:['학사일정의 세 전공 통합 일정과 별도 절차. 서로 다른 제도로 통합하지 않음']});
// The rendered PDF table was inspected. The first period applies regardless of tuition payment.
const pdf='attachment-1013719';
addEvent({docId:'notice-943527',title:'2026-2 일반휴학 신청·승인 (등록금 납부 여부 무관)',startDate:'2026-08-03',endDate:'2026-09-14',startTime:'10:00',endTime:'17:00',semester:'2026-2',ev:evidence(pdf,'2026. 8. 3.(월) 10:00 ~ 등록금 납부 여부와 관계없이\n수업료 전액\n9. 14.(월) 17:00 휴학 신청 가능'),verified:true,notes:['PDF 1쪽의 첫 표 행을 시각 대조. 다른 등록 상태·질병 예외 기간으로 확장하지 않음']});
// Preserve explicit discrepancies separately; do not publish a confirmed date from them.
unresolvedItems.push({id:'housing-weekday-conflict',documentId:'notice-944780',reason:'2027.1.18.(금)/1.19.(토)의 요일 불일치 및 지급 절차별 복수 기한. 확정 일정 등록 보류',sourceEvidence:[evidence('notice-944780','2027.1.18.',{status:'needs_review'}),evidence('notice-944780','2027.1.19.',{status:'needs_review'})]});
unresolvedItems.push({id:'return-tuition-scope-conflict',documentId:'notice-943527',reason:'복학 PDF의 초과학기 등록 9월8~10일과 공통 학사일정 추가등록 9월10~14일은 대상별 차이 또는 충돌 가능. 일반 납부 기간으로 자동 대체하지 않음',sourceEvidence:[evidence('attachment-1013718','추가 등록기간(2026. 9.8.'),evidence('calendar-2026-2','10 (Thu) ~ 14 (Mon) : 2026-2학기 추가등록')]});
unresolvedItems.push({id:'policy-tentative-window',documentId:'notice-944800',reason:'대학배정장학금 자유의 기간은 예정이며 연세장학금 모집 기간이 아님. 확정 일정 등록 안 함',sourceEvidence:[evidence('notice-944800','- 신청 기간:')]});
const meta={schemaVersion:1,generatedAt:checks.checkedAt,sourceDatasetSha256:canonicalHash};
const scholarshipData={...meta,datasetType:'scholarships',records:scholarships};
const eventData={...meta,datasetType:'academic-events',records:events,unresolvedItems};
await validateStructuredDatasets(scholarshipData,eventData,{documents:docs,attachments});
await writeFile(new URL('scholarships.json',data),JSON.stringify(scholarshipData,null,2)+'\n');
await writeFile(new URL('academic-events.json',data),JSON.stringify(eventData,null,2)+'\n');
const labels={
 campus:['캠퍼스','신촌 | 국제 | 미래','low'],degreeLevel:['학위 구분','학부 | 대학원','low'],enrollmentStatus:['학적 상태','학기별 재학/휴학/수료/입학예정 등; 원문 혼합 표기는 수동 확인','academic'],yearLevel:['학년','{semester, year: integer}','academic'],college:['소속 단과대학','{semester, value: string}','academic'],
 semesterGpa:['학기 평점','{semester, value: number, scale: number}','academic'],cumulativeGpa:['누적 평점','{throughSemester, value: number, scale: number}','academic'],semesterPercentile:['직전 학기 백분위','{semester, value: number(0..100)}','academic'],semesterCredits:['직전 학기 이수 학점','{semester, earned: number}','academic'],plannedSemesterCredits:['수강 예정 학점','{semester, planned: number}','academic'],
 financialAidBracket:['학자금 지원구간','{semester, scheme: legacy_numeric_0_10, value: integer}','sensitive_financial'],economicSupportCategory:['경제적 지원 유형','선택형: 기초생활수급자 | 차상위복지급여수급자 | 해당없음 | 응답안함','sensitive_financial'],nationalWorkApplied:['국가근로 선행 신청 여부','{semester, value: boolean}','academic'],workCampusAvailability:['근로 가능 캠퍼스','array<신촌 | 국제>','low'],receivedWorkInvitation:['학생지원팀 신청 안내 수신 여부','boolean (전화번호 자체 수집 안 함)','academic'],expectedGraduationMonth:['졸업 예정 연월','YYYY-MM | unknown','academic'],ageOnReferenceDate:['기준일 만 나이','{referenceDate, age: integer}; 생년월일 대신 선택 입력','personal'],specialProgramTargetConfirmed:['특수 장학사업 대상 확인 여부','boolean | unknown; 세부 출생/이탈 이력 저장 안 함','highly_sensitive_optional']
};
const uses=new Map();
function gather(node,record){if(!node)return;if(node.kind==='condition'&&node.profileField){const v=uses.get(node.profileField)||new Set();v.add(record.id);uses.set(node.profileField,v);}if(node.children)node.children.forEach(c=>gather(c,record));if(node.when)gather(node.when,record);if(node.override)gather(node.override,record);}
for(const r of scholarships){gather(r.eligibilityConditions,r);gather(r.continuationConditions,r);}
const profileFields=[...uses.entries()].map(([field,ids])=>({field,label:labels[field][0],dataType:labels[field][1],inputRequirement:'선택 입력; 해당 공고를 검토할 때만 필요한 필드 요청',usedBy:[...ids],sensitivity:labels[field][2],missingBehavior:'unknown; 충족으로 간주하지 않음',notes:/Gpa/.test(field)?['평점과 만점을 같은 학기/누적 기준으로 묶어 입력','단순 비례 환산 금지']:field==='financialAidBracket'?['2027 가·나·다·라·마 구간을 종전 숫자 구간으로 자동 변환하지 않음']:[]}));
await writeFile(new URL('profile-field-requirements.json',data),JSON.stringify({schemaVersion:1,scope:'설계 메타데이터만 제공. 사용자 프로필·증빙파일을 수집/저장하지 않음',fields:profileFields,notRequested:['학번','이름','전화번호','정확한 생년월일','주소','계좌번호','가족 실명','증빙 서류 업로드'],notYetNeeded:['누적 이수 학점: 현재 정량 조건 없음','학과/전공: 현재 단과대학 또는 수동 예외만 확인됨','2027 지원구간: 정책 변경 안내이며 자격 조건 확정 안 됨']},null,2)+'\n');
console.log(JSON.stringify({scholarships:scholarships.length,events:events.length,reviewedEvents:events.filter(e=>e.verificationStatus===reviewed).length,unresolved:unresolvedItems.length}));
