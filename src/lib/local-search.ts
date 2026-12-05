import documents from "../data/official-documents.json";
import type { SearchAnswer } from "./ai-contract";

export function searchOfficialDocuments(question: string, campus: string): SearchAnswer {
  const base: SearchAnswer = { status: "no_evidence", mode: "documents", blocks: [], sources: [], searchedAt: new Date().toISOString(), excerpts: [] };
  if (campus === "미래" || /대학원|석사|박사|미래\s*캠퍼스/.test(question)) return { ...base, retrieval: { status: "unsupported", message: "현재 자료는 신촌·국제캠퍼스 학부 일반 안내입니다. 선택한 범위의 공식 자료는 아직 없습니다." } };
  const topicIds: string[] = [];
  if (/휴학|학업.{0,5}(쉬|중단)|학교.{0,5}쉬/.test(question)) topicIds.push('leave');
  if (/복학|복교|학교.{0,5}(돌아|복귀)/.test(question)) topicIds.push('return');
  if (!topicIds.length) return { ...base, retrieval: { status: "not_found", message: "현재 수집한 휴학·복학 자료에서 관련 공식 정보를 찾지 못했습니다." } };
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
  if (!ranked.length) return { ...base, retrieval: { status: "not_found", message: "질문에 답할 공식 문단을 찾지 못했습니다." } };
  const specificDate = /마감/.test(question) || (/20\d{2}|오늘|내일|올해|이번|다음|내년|금년|정확한|구체적인/.test(question) && /기간|날짜|언제|마감/.test(question));
  const eligibility = /자격|할\s*수\s*있|가능한가|가능해|되나요|될까요/.test(question);
  // A generic maximum-duration question cannot select one admission category.
  const maximum = ranked.find(item => /최대학기/.test(item.section.heading));
  const labels = maximum?.section.text.split(/\r?\n/).flatMap(line => line.split(/[:：]/)[0].split(",").map(label => label.replace(/\s/g, ""))) || [];
  const needsScope = Boolean(maximum && /최대|몇.*학기/.test(question) && labels.filter(label => question.replace(/\s/g, "").includes(label)).length !== 1);
  return {
    ...base, status: "answered",
    retrieval: specificDate || eligibility || needsScope
      ? { status: "insufficient", message: specificDate ? "현재 자료에는 해당 학기의 확정 마감일이 없습니다. 아래 일반 안내와 해당 학기 공식 공지를 확인하세요." : needsScope ? "최대 휴학 학기는 입학 유형에 따라 다릅니다. 아래 원문에서 당초입학자·편입생 등의 적용 대상을 확인한 뒤 질문해 주세요." : "일반 안내만으로 개인 신청 자격을 판단하지 않습니다. 해당 조건과 학적을 담당 부서에 확인하세요." }
      : { status: "available", message: "관련 공식 일반 안내를 찾았습니다. 수집일은 시행일이나 최신성 보장이 아닙니다." },
    excerpts: ranked.map(({ doc, section }) => ({ title: doc.title, heading: section.heading, text: section.text, url: doc.url, fetchedAt: doc.fetchedAt })),
    sources: [...new Map(ranked.map(({ doc }) => [doc.url, { title: doc.title, url: doc.url }])).values()],
  };
}
