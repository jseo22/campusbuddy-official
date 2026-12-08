import type {Consultation} from './consultation';
const scholarshipGuide={url:'https://www.yonsei.ac.kr/sc/292/subview.do',title:'연세대학교 장학금 안내'};
// Reviewed 2026-12-09; dates are Korea time, scoped to the published round.
export const nationalRounds=[{semester:'2027-1',round:1,start:'2026-11-24T09:00:00+09:00',end:'2027-01-07T18:00:00+09:00',documentsEnd:'2027-01-14T18:00:00+09:00',source:{title:'한국장학재단 2027-1 국가장학금 1차 공고',url:'https://www.kosaf.go.kr/ko/notice.do?ctgrId1=0000000002&ctgrId2=&mode=view&page=1&searchStr=&searchType=&seqNo=21508'}}];
export const nationalPolicy={semester:'2027-1',source:{title:'한국장학재단 국가장학금 I유형 지원 기준',url:'https://www.kosaf.go.kr/ko/scholar.do?pg=scholarship05_12_01_01&tab=1'},conditions:['대한민국 국적의 국내 대학생, 학자금 지원구간 라 구간 이하','일반 재학생: 직전 학기 12학점 및 100점 만점 기준 80점 이상','기초·차상위: 12학점 및 70점 이상','신입·편입·재입학생 첫 학기와 장애인 등은 별도 예외 적용','졸업·초과학기 학생은 이수학점 기준 제외; 수혜횟수 등 추가 심사']};
export function nationalScholarshipAnswer(s:Consultation,now:Date){
 const q=s.root;const links=[{title:'한국장학재단',url:'https://www.kosaf.go.kr/'},scholarshipGuide];
 const explicit=s.semester&&s.semester!=='undecided'?s.semester:null;
 const active=nationalRounds.find(r=>now.getTime()>=Date.parse(r.start)&&now.getTime()<=Date.parse(r.end));
 const semester=explicit??active?.semester;
 const round=nationalRounds.find(r=>r.semester===semester&&(!/2\s*차/.test(q)));
 const dates=round?['1차 신청: 2026.11.24 09:00 ~ 2027.01.07 18:00','서류 제출·가구원 동의: 2027.01.14 18:00까지']:[];
 const period=/언제|기간|마감|일정|날짜|지금|현재|놓쳤|지났/.test(q);
 const criteria=/성적|평점|조건|자격|기준|나도|지원구간|소득|백분위/.test(q);
 const otherType=/[ⅡⅢ]|II|2\s*유형|다자녀/.test(q);
 const prepare=/준비|도와줘|신청하고 싶/.test(q);
 const result=(lead:string,lines:string[],next:string|null,extra=links)=>({lead,lines,next,links:extra});
 if(period){if(!round)return result((explicit?explicit+' ':'')+'국가장학금 해당 모집 일정을 확인하지 못했어요.',[],'다른 학기나 차수의 날짜를 대신 안내하지 않아요. 최신 공고를 확인해 주세요.');
 const status=now.getTime()<Date.parse(round.start)?'신청 기간 전':now.getTime()>Date.parse(round.end)?'1차 신청 종료':'신청 기간 중';
 return result(round.semester+' 국가장학금 · '+status,dates,'재학생은 1차 신청이 원칙이에요. 국가근로장학금과는 별도 일정이에요.',[round.source,...links]);}
 if(criteria){if(otherType||semester&&semester!==nationalPolicy.semester)return result('해당 유형·학기의 세부 지원 기준은 확인이 필요해요.',[],'최신 공식 기준을 확인해 주세요. I유형 기준을 다른 유형에 적용하지 않아요.');
 return result('2027-1 국가장학금 I유형 지원 기준',nationalPolicy.conditions,'백분위와 4.3 만점 평점은 달라요. 최종 자격은 재단 심사에서 결정돼요.',[nationalPolicy.source,...links]);}
 if(prepare&&round)return result(round.semester+' 국가장학금 신청 준비', [...dates,'재단 홈페이지 또는 앱에서 신청','가구원 동의 및 해당자 서류 제출, 신청 완료 여부 확인'],'재학생은 1차 신청이 원칙이에요.',[round.source,...links]);
 return result('국가장학금은 한국장학재단에서 신청해요.',['온라인 신청 → 가구원 동의 → 해당자 서류 제출 → 신청 완료 확인'],'신청 기간과 유형별 자격은 해당 학기 공고에서 확인해 주세요.',round?[round.source,...links]:links);
}
