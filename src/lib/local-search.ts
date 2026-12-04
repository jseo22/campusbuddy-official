import documents from "../data/official-documents.json";
import type { SearchAnswer } from "./ai-contract";

export function searchOfficialDocuments(question: string, campus: string): SearchAnswer {
  const base: SearchAnswer = { status: "no_evidence", mode: "documents", blocks: [], sources: [], searchedAt: new Date().toISOString(), excerpts: [] };
  if (campus === "미래" || /대학원|석사|박사|미래캠퍼스/.test(question)) return base;
  const topicIds: string[] = [];
  if (/휴학|학업.{0,5}(쉬|중단)|학교.{0,5}쉬/.test(question)) topicIds.push('leave');
  if (/복학|복교|학교.{0,5}(돌아|복귀)/.test(question)) topicIds.push('return');
  if (!topicIds.length) return base;
  const tokens = question.match(/[가-힣a-z0-9]{2,}/gi) || [];
  const intents = [
    { match: /방법|어떻게|절차|신청/, terms: ['신청방법', '신청기간'] },
    { match: /기간|언제|마감|날짜|학기/, terms: ['신청기간', '학기'] },
    { match: /최대|몇|가능|제한/, terms: ['최대', '불가', '유의'] },
    { match: /입대|군대|군휴학/, terms: ['입대', '전역'] },
    { match: /취소/, terms: ['취소'] },
  ].filter(intent => intent.match.test(question)).flatMap(intent => intent.terms);
  const military = /입대|군대|군휴학|전역/.test(question);
  const ranked = documents.filter(doc => topicIds.includes(doc.id)).flatMap(doc => doc.sections.filter(section => military || !/입대|군복무/.test(section.heading)).map((section, index) => ({
    doc, section, index,
    score: tokens.filter(token => `${section.heading} ${section.text}`.includes(token)).length + intents.filter(term => section.heading.includes(term)).length * 5,
  }))).filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 4);
  if (!ranked.length) return base;
  return {
    ...base, status: "answered",
    excerpts: ranked.map(({ doc, section }) => ({ title: doc.title, heading: section.heading, text: section.text, url: doc.url, fetchedAt: doc.fetchedAt })),
    sources: [...new Map(ranked.map(({ doc }) => [doc.url, { title: doc.title, url: doc.url }])).values()],
  };
}
