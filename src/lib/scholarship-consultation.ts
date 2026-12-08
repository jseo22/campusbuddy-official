import {scholarshipData,type Scholarship} from './administrative-data';
import {scholarshipPeriod,evaluateScholarship} from './scholarship-eligibility';
import {scholarshipLinks,studentMissingFields,hasStudentInformation} from './student-presentation';
import type {Profile} from './profile';
import {scholarshipScopeText,type Consultation} from './consultation';
export const scholarshipGuide={url:'https://www.yonsei.ac.kr/sc/292/subview.do',title:'연세대학교 장학금 안내'};
export function scholarshipMode(s:Consultation){
 if(s.intent!=='scholarship'||s.campus==='미래'||/대학원|석사|박사|미래\s*캠퍼스/.test(s.root))return null;
 const q=scholarshipScopeText(s.root);
 if(/성적\s*우수|진리\s*장학금/.test(q)||s.subtype==='성적우수장학금')return 'merit';
 if(!/국가\s*근로/.test(q)&&( /국가\s*장학금|국장/.test(q)||s.subtype==='국가장학금'))return 'national';
 if(!/연세\s*장학금|국가\s*근로|국가장학금|주거안정|한마음/.test(q)&&/지금|현재|오늘|모집\s*중/.test(q)&&/신청|모집|받을|장학/.test(q)&&!/놓쳤|지났/.test(q))return 'open';
 if(/나한테|나에게|내게|나도|내가|맞는|적합|추천|지원\s*받고\s*싶/.test(q)&&!/연세장학금|국가\s*근로|국가장학금|주거안정/.test(q))return 'personal';
 if((/연세\s*장학금/.test(q)||s.subtype==='연세장학금')&&/조건|자격|평점|성적|기준|지원구간/.test(q))return 'yonsei';
 if(!/연세\s*장학금|국가\s*근로|국가장학금|주거안정|한마음|교외|성적우수/.test(q)&&/평점|성적|신청\s*방법|어디서\s*신청/.test(q)&&!/언제|기간|마감/.test(q))return 'choose';
 return null;
}
export function scholarshipRows(s:Consultation,profile:Profile|null,now=new Date()){
 const mode=scholarshipMode(s);const campus=profile?.values.campus;
 const scopedCampus=s.campus==='신촌·국제'&&(campus==='신촌'||campus==='국제')?campus:s.campus;
 if(profile?.values.degreeLevel==='대학원'||campus==='미래'||s.campus==='미래')return [];
 const excluded=s.root.match(/(?:국가\s*근로\s*장학금|국가\s*장학금|국장|성적\s*우수\s*장학금|진리\s*장학금|연세\s*장학금|주거안정\s*장학금|한마음\s*장학금)(?:\s*(?:은|는|을|를))?\s*(?:말고|제외하고|제외한|빼고|이외에?)/g)??[];
 const omitted=(name:string)=>excluded.some(term=>{const t=term.replace(/\s/g,'');const n=name.replace(/\s/g,'');if(/국가근로/.test(t))return /국가근로/.test(n);if(/국가장학금|국장/.test(t))return /국가장학금/.test(n);if(/진리|성적우수/.test(t))return /진리|성적우수/.test(n);return ['연세장학금','주거안정장학금','한마음장학금'].some(k=>t.includes(k)&&n.includes(k));});
 return scholarshipData.records.filter(r=>!omitted(r.scholarshipName)&&r.recordType==='recruitment'&&!/IDH|어학교육|지원사업/.test(r.scholarshipName)&&r.degreeLevel==='학부'&&(r.campus==='신촌·국제'||r.campus===scopedCampus)&&(!s.semester||s.semester==='undecided'||r.applicableSemester===s.semester)).map(record=>({record,result:evaluateScholarship(record,profile,now)})).filter(x=>mode==='open'?x.result.period.status==='open':x.result.period.status!=='closed').sort((a,b)=>Number(b.result.period.status==='open')-Number(a.result.period.status==='open')||Number(b.result.overall==='satisfied')-Number(a.result.overall==='satisfied')||Number(a.result.overall==='unsatisfied')-Number(b.result.overall==='unsatisfied')||(a.record.applicationDeadline?.date??'9999').localeCompare(b.record.applicationDeadline?.date??'9999'));
}
export function scholarshipRecordLink(r:Scholarship){return scholarshipLinks(r).find(x=>!x.attachment)?.url;}
export function scholarshipMissing(profile:Profile|null, rows:ReturnType<typeof scholarshipRows>){return hasStudentInformation(profile)?[...new Set(rows.flatMap(x=>studentMissingFields(x.result.conditions)))].slice(0,5):[];}
export function scholarshipDirect(s:Consultation,now=new Date()){
 const mode=scholarshipMode(s);if(!mode)return null;
 const base={links:[scholarshipGuide],next:null as string|null};
 if(mode==='open'||mode==='personal'){
  const rows=scholarshipRows(s,null,now);
  return {...base,lead:mode==='open'?'확보한 공고 중 현재 신청 기간이 확인된 장학금이에요.':'내 프로필로 지원 조건을 비교해 볼 수 있어요.',lines:rows.map(({record,result})=>record.scholarshipName+' · '+(result.period.status==='open'?'신청 기간 중':result.period.status==='upcoming'?'신청 예정':'기간 확인 필요')+(record.applicationDeadline&&result.period.status==='open'?' · 마감 '+record.applicationDeadline.date:'')),links:[...rows.flatMap(({record})=>{const url=scholarshipRecordLink(record);return url?[{url,title:record.scholarshipName}]:[];}),scholarshipGuide],next:'저장된 공고 기준이며 전체 모집 현황이나 지원 자격을 보장하지 않아요.'};
 }
 if(mode==='merit')return {...base,lead:'재학생 성적우수 장학금은 진리장학금을 확인해 보세요.',lines:['학교 일반 안내 기준: 직전 학기 12학점 이상, 평량평균 2.50 이상.','1학년 2학기부터 신청 가능하며 단과대학별 추천·선발 기준이 적용돼요.'],next:'최소 기준이며 실제 선발 성적은 소속 대학 공지를 확인해 주세요. 입학성적우수 장학금과는 별도예요.'};
 if(mode==='national'){
  const links=[{title:'한국장학재단 국가장학금 신청·공지',url:'https://www.kosaf.go.kr/'},scholarshipGuide];
  if(/언제|기간|마감|일정|날짜|지금|현재/.test(s.root))return {...base,lead:(s.semester&&s.semester!=='undecided'?s.semester+' ':'')+'국가장학금 확정 신청 기간은 확보한 자료에서 확인하지 못했어요.',lines:[],links,next:'한국장학재단에서 해당 학기 국가장학금 모집 공고를 확인해 주세요. 국가근로장학금 일정과는 달라요.'};
  if(/성적|평점|조건|자격|기준|나도/.test(s.root))return {...base,lead:'국가장학금 지원 조건은 유형과 학기에 따라 달라요.',lines:['학교 일반 안내 기준: 다음 학기 재학 예정인 대한민국 국적 학생이 신청 대상이에요.'],links,next:'소득구간·성적·이수학점 및 예외 기준은 한국장학재단의 해당 학기 사업 안내를 확인해 주세요.'};
  return {...base,lead:'국가장학금은 한국장학재단에서 신청해요.',lines:['온라인 신청 → 가구원 동의 → 해당자 서류 제출'],links,next:'신청 기간과 유형별 자격은 해당 학기 공고에서 확인해 주세요.'};
 }
 if(mode==='choose')return {...base,lead:'장학금마다 성적 기준과 신청 방법이 달라요.',lines:['국가장학금 · 연세장학금 · 국가근로장학금 중 어떤 장학금이 궁금한가요?'],next:'장학금 이름을 알려주면 해당 공고를 찾아볼게요.'};
 const update=scholarshipData.records.find(r=>r.documentId==='notice-944800');
 const general=scholarshipData.records.find(r=>r.documentId==='scholarship-guide');
 const links=[...([update,general].flatMap(r=>{if(!r)return [];const url=scholarshipRecordLink(r);return url?[{url,title:r.scholarshipName}]:[];}))];
 return {...base,lead:'연세장학금 지급 기준은 2027학년도 1학기부터 일부 변경돼요.',lines:['2027학년도 1학기 이후 지원구간별 기준은 변경 공지를 확인해 주세요. 기존 기준을 그대로 적용하지 않아요.'],links,next:'정확한 적용 학기와 개인별 조건은 공식 공지에서 확인해 주세요.'};
}
