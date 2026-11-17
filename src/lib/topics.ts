export type Topic = {
  id: string;
  icon: string;
  title: string;
  question: string;
  description: string;
  tasks: string[];
};

// These are preparation prompts, not school requirements or eligibility decisions.
export const topics: Topic[] = [
  { id: "leave", icon: "↗", title: "휴학 · 복학", question: "다음 학기 휴학이나 복학, 무엇부터 확인할까?", description: "학적 변경 전 확인할 내용을 정리해요.", tasks: ["내 캠퍼스와 학적 상태 확인하기", "해당 학기 공식 휴학·복학 안내 찾기", "공식 안내에서 신청 기간과 절차 확인하기"] },
  { id: "scholarship", icon: "✦", title: "장학금", question: "장학금 신청을 준비하려면 무엇을 확인해야 해?", description: "공고를 찾고 지원 조건을 확인해요.", tasks: ["관심 있는 장학금의 공식 공고 찾기", "공고에 명시된 지원 대상과 조건 확인하기", "제출 서류와 마감일을 원문에서 확인하기"] },
  { id: "exchange", icon: "↗", title: "교환학생", question: "교환학생 준비, 어디서부터 시작하면 좋을까?", description: "모집 안내부터 준비 순서를 살펴봐요.", tasks: ["희망 파견 학기 정하기", "해당 학기의 공식 교환학생 모집 안내 찾기", "지원 요건과 제출 서류를 원문에서 확인하기"] },
  { id: "graduation", icon: "✓", title: "졸업 준비", question: "졸업 준비할 때 어떤 정보를 확인해야 해?", description: "내 학번과 전공에 맞는 안내를 찾아요.", tasks: ["학번·전공·이수 과정 정리하기", "내 학번에 적용되는 공식 졸업 안내 찾기", "이수 내역과 요건을 비교하고 학과에 문의하기"] },
];

export function findTopic(question: string): Topic | undefined {
  if (/휴학|복학|학적/.test(question)) return topics[0];
  if (/장학|등록금|지원금/.test(question)) return topics[1];
  if (/교환|파견|해외/.test(question)) return topics[2];
  if (/졸업|학점|이수/.test(question)) return topics[3];
}
