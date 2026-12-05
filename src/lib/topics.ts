export type Topic = { id: string; icon: string; title: string; question: string; description: string; tasks: string[] };
// Preparation tasks are separate from official requirements and eligibility decisions.
export const topics: Topic[] = [
  { id:'leave',icon:'↗',title:'휴학 · 복학',question:'복학 신청은 어디에서 해야 해?',description:'휴학 한도와 학기별 신청 안내를 확인해요.',tasks:['내 캠퍼스와 학적 상태 확인하기','해당 학기 공식 휴학·복학 안내 찾기','공식 안내에서 신청 기간과 절차 확인하기'] },
  { id:'scholarship',icon:'✦',title:'장학금',question:'연세대학교 학부생이 받을 수 있는 장학금에는 어떤 것이 있어?',description:'장학제도와 모집 공고의 조건을 살펴봐요.',tasks:['관심 있는 장학금의 공식 공고 찾기','공고에 명시된 지원 대상과 조건 확인하기','제출 서류와 마감일을 원문에서 확인하기'] },
  { id:'calendar',icon:'▦',title:'학사 일정',question:'2027학년도 1학기 학사 일정을 알려줘.',description:'시험·개강·방학 일정을 학기별로 찾아요.',tasks:['원하는 학기의 공식 학사일정 확인하기','내 수업에 해당하는 일정 확인하기','확인한 일정을 플래너에 직접 입력하기'] },
  { id:'course',icon:'≡',title:'수강신청',question:'수강신청을 변경하려면 어떻게 해야 해?',description:'수강신청과 정정 절차를 구분해 확인해요.',tasks:['해당 학기의 수강신청 안내 확인하기','신청 대상과 변경 기간 확인하기','신청 결과를 학사포탈에서 확인하기'] },
  { id:'graduation',icon:'✓',title:'졸업 준비',question:'졸업과 수료의 차이는 뭐야?',description:'졸업·수료 안내와 신청 절차를 확인해요.',tasks:['학번·전공·이수 과정 정리하기','내 학번에 적용되는 공식 졸업 안내 찾기','이수 내역과 요건을 비교하고 학과에 문의하기'] },
  { id:'major',icon:'◇',title:'전공 신청',question:'복수전공을 신청하려면 어떻게 해야 해?',description:'복수전공과 다른 전공 제도를 구분해요.',tasks:['희망 전공 제도의 공식 공지 확인하기','지원 가능 전공과 제출 항목 확인하기','해당 학기 신청 기간과 결과 확인하기'] },
  { id:'tuition',icon:'₩',title:'등록금',question:'다음 학기 등록금 납부 기간은 언제야?',description:'등록 일정과 납부 방법을 확인해요.',tasks:['해당 학기 공식 등록 안내 확인하기','등록 대상과 납부 기간 확인하기','공식 학사포탈에서 납부 내역 확인하기'] },
];
export function findTopic(question:string):Topic|undefined {
  const matches=[/휴학|복학|학적/,/장학|학비\s*지원/,/학사\s*일정|기말|중간고사|방학/,/수강/,/졸업|수료/,/복수전공|이중전공|부전공|전공\s*신청/,/등록금|납부|등록\s*기간/];
  return topics.find((_,i)=>matches[i].test(question));
}
