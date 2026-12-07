import {procedureOf, officialFragments} from './administrative-scope';
import {normalizeQuestion} from './question-normalization';
import {searchExpanded} from './expanded-search';
import {bm25Scores} from './lexical-ranking';
import documents from "../data/official-documents.json";
import type { SearchAnswer, OfficialExcerpt } from "./ai-contract";

type Doc = { id: string; title: string; url: string; campus: string; degree: string; kind: string; fetchedAt: string; sections: { heading: string; text: string }[]; category?: string; applicableSemester?: string | null; publishedAt?: string | null; updatedAt?: string | null; attachments?: { name: string; url: string; extractionStatus: string; text: null }[]; warnings?: string[]; scopeNote?: string | null; collectionRequest?: { method: string; parameters: Record<string,string> | null } };
const allDocuments: Doc[] = documents;
export const searchCoverage = { documents: allDocuments.length, sections: allDocuments.reduce((n,d)=>n+d.sections.length,0), attachments: allDocuments.reduce((n,d)=>n+(d.attachments?.length||0),0) };
const categoryOf = (d: Doc) => d.category || "휴학·복학";
const patterns = [
  ["장학금", /장학|학비\s*지원|학자금\s*지원/],
  ["휴학·복학", /휴학|복학|복교|학업.{0,5}(쉬|중단)|학교.{0,5}(쉬|돌아|복귀)/],
  ["수강신청", /수강\s*(신청|정정|변경|철회)|과목.{0,5}(신청|변경)/],
  ["전공 신청", /복수\s*전공|이중\s*전공|부전공|전공\s*(신청|승인|변경)|소속\s*변경|융복합|융합심화/],
  ["졸업", /졸업|수료/],
  ["등록금", /등록금|등록\s*기간|납부|등록\s*일정|추가\s*등록/],
  ["학사일정", /학사\s*일정|학사\s*달력|기말|학기말\s*시험|중간\s*(고사|시험)|개강|종강|방학/],
] as const;
export function requestedSemester(question: string, now = new Date()): string | null {
  const explicit = /\b(20\d{2})\s*(?:학년도|년도|년)?\s*[-·]?\s*([12])\s*학기/.exec(question);
  if (explicit) return `${explicit[1]}-${explicit[2]}`;
  const vacation=/(20\d{2})\s*(?:학년도|년도|년)\s*(겨울|여름)\s*방학/.exec(question);
  if(vacation)return `${vacation[1]}-${vacation[2]==='겨울'?2:1}`;
  if (!/다음\s*학기|이번\s*학기/.test(question)) return null;
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric'}).formatToParts(now);
  const year = Number(parts.find(p=>p.type==='year')!.value), month = Number(parts.find(p=>p.type==='month')!.value);
  const current = month <= 2 ? [year-1,2] : month <= 8 ? [year,1] : [year,2];
  return /다음\s*학기/.test(question) ? `${current[1]===2?current[0]+1:current[0]}-${current[1]===2?1:2}` : `${current[0]}-${current[1]}`;
}
export function searchOfficialDocuments(question: string, campus: string, now = new Date()): SearchAnswer {
  question=normalizeQuestion(question);
  const base: SearchAnswer = { status:"no_evidence",mode:"documents",blocks:[],sources:[],searchedAt:now.toISOString(),excerpts:[],coverage:searchCoverage };
  const finishEmpty = (status: "unsupported"|"not_found"|"insufficient",message:string): SearchAnswer => ({...base,retrieval:{status,message}});
  const exactDocument=allDocuments.filter(d=>question===d.title).sort((a,b)=>b.title.length-a.title.length)[0];
  if (campus === "미래" || /대학원|석사|박사|미래\s*캠퍼스/.test(question) && !(exactDocument?.degree==='학부')) return finishEmpty("unsupported","현재 지원 범위는 신촌·국제캠퍼스 학부입니다. 미래캠퍼스·대학원 별도 자료는 지원하지 않습니다.");
  const extended=searchExpanded(question,requestedSemester(question,now),base);
  if(extended)return extended;
  const category = exactDocument ? categoryOf(exactDocument) : patterns.find(([,pattern])=>pattern.test(question))?.[0];
  if (!category) return finishEmpty("not_found","질문에 관련된 공식 자료를 찾지 못했습니다. 휴학·복학, 장학금, 학사일정, 수강신청, 졸업, 전공 신청, 등록금을 검색할 수 있어요.");
  const scholarshipName=category==='장학금' ? /(?:^|\s)([가-힣A-Za-z]{2,10})장학(?:금|생)/.exec(question)?.[1] : undefined;
  if(scholarshipName && !allDocuments.some(d=>categoryOf(d)==='장학금' && `${d.title} ${d.sections.map(s=>s.text).join(' ')}`.includes(scholarshipName))) return finishEmpty('not_found','해당 이름의 장학금에 관한 공식 자료를 확보하지 못했습니다. 다른 장학금의 조건을 대신 적용하지 않습니다.');
  const semester = requestedSemester(question,now) || exactDocument?.applicableSemester || null;
  const procedure=procedureOf(question);
  const dateQuestion = /기간|언제|마감|지났|날짜|일정|기말|중간|개강|종강|방학/.test(question);
  const currentOffer = /현재|지금|오늘|신청\s*가능|마감된|종료된/.test(question) && category === "장학금";
  const tokens = question.match(/[가-힣a-z0-9]{2,}/gi)||[];
  const returnOnly = /복학|복교|돌아|복귀/.test(question) && !/휴학/.test(question);
  const military = /입대|군대|군휴학|전역/.test(question);
  const max = /최대|몇\s*학기/.test(question) && category === "휴학·복학";
  const method = /어디|방법|어떻게|절차/.test(question);
  const wanted: RegExp = category === "수강신청" ? /수강신청|수강.*변경/ : category === "등록금" ? /등록|납부/ : category === "휴학·복학" ? returnOnly ? /복학/ : /휴학/ : category==='전공 신청' ? /전공|소속변경/ : category==='졸업' ? /졸업\s*신청|수료\s*신청/  : /./;
  const exam = /기말|학기말/.test(question) ? /학기말\s*시험/ : /중간/.test(question) ? /중간시험/ : /개강/.test(question)?/[:：]\s*개강\s*$/:/종강/.test(question)?/[:：]\s*종강\s*$/:/방학/.test(question)?/[:：]\s*(?:겨울|여름)방학\s*시작/:null;
  const pool: { doc: Doc; heading:string; text:string; score:number }[]=[];
  for(const doc of allDocuments) for(const section of doc.sections.flatMap(s=>officialFragments(s.heading,s.text))) {
    if(exactDocument && doc.id!==exactDocument.id) continue;
    const own = categoryOf(doc)===category;
    const calendar = doc.kind === "academic-calendar";
    const minor = category === "전공 신청" && /부전공/.test(question) && doc.id==='graduation-guide';
    if (!own && !minor && !(calendar && dateQuestion && semester)) continue;
    if(procedure && !calendar && procedureOf(doc.title)!==procedure) continue;
    if(scholarshipName && !`${doc.title} ${section.text}`.includes(scholarshipName)) continue;
    if (category==='전공 신청' && /부전공/.test(question) && !minor && doc.id!=='minor-guide') continue;
    if (own && category==='휴학·복학') {
      if (method && !semester && !dateQuestion && doc.kind==='notice') continue;
      if (returnOnly && doc.id==='leave' || !returnOnly && doc.id==='return') continue;
      if (!military && /입대|군복무/.test(section.heading)) continue;
    }
    if (max && !/최대학기/.test(section.heading)) continue;
    let text=section.text;
    let heading=section.heading;
    if(calendar) {
      if(semester && doc.applicableSemester!==semester && !section.text.includes(`${semester}학기`)) continue;
      const lines=section.text.split('\n').filter(line=> {
        if(semester && /20\d{2}-[12]학기/.test(line) && !line.includes(`${semester}학기`)) return false;
        if(procedure && procedureOf(line)!==procedure) return false;
        if(category==='졸업'&&!/조기/.test(question)&&/조기졸업/.test(line))return false;
        return category === '학사일정' ? !exam || exam.test(line) : wanted.test(line) && !(category==='등록금' && /휴학/.test(line));
      });
      if(!lines.length) continue;
      text=lines.join('\n');
      // The official 2nd-semester view spans Aug-Feb. Label the year of Jan/Feb explicitly.
      const month=/·\s*(\d+)월/.exec(heading)?.[1];
      if(month && doc.applicableSemester?.endsWith('-2') && Number(month)<=2) heading=`${Number(doc.applicableSemester.slice(0,4))+1}년 ${month}월 · ${doc.applicableSemester} 학기 화면`;
    } else if(semester && doc.applicableSemester && doc.applicableSemester!==semester) continue;
    if(dateQuestion && semester && !calendar && doc.kind==='general-guidance') continue;
    const hay=`${doc.title} ${heading} ${text}`;
    let score=tokens.filter(t=>hay.includes(t)).length;
    if(own) score+=5;
    if(calendar && dateQuestion) score+=semester?15:3;
    if(procedure && !calendar && procedureOf(doc.title)===procedure) score+=35;
    if(dateQuestion && !calendar && /신청|전형|일정|기간/.test(heading)) score+=20;
    if(/서류|준비물/.test(question) && /서류|제출|신청방법|신청 방법/.test(heading))score+=25;
    if(/조건|자격/.test(question) && /지원자격|지원 자격|모집학과|승인기준/.test(heading))score+=25;
    if(semester && doc.applicableSemester===semester) score+=15;
    if(method && /신청방법|신청 방법|신청.*절차/.test(heading)) score+=20;
    if(method && !semester && ['leave','return'].includes(doc.id)) score+=15;
    if(max) score+=50;
    if(/첫\s*학기/.test(question) && /첫 학기/.test(heading)) score+=35;
    if(/차이/.test(question) && doc.id==='graduation-guide') score+=30;
    if(category==='졸업' && !semester && doc.id==='graduation-guide') score+=15;
    if(category==='졸업' && method && doc.kind==='notice') score+=30;
    if(category==='장학금' && /종류|어떤|받을\s*수/.test(question) && doc.id==='scholarship-guide') score+=20;
    if(/연세장학금/.test(question)) score+=doc.id==='notice-944800'?25:doc.id==='scholarship-guide'?15:-30;

    if(category==='수강신청' && /정정|변경/.test(question) && doc.id==='course-guide') score+=15;
    if(score>0) pool.push({doc,heading,text,score});
  }
  // Specific dates require a known semester; never substitute publication or fetch dates.
  const unscopedYear = /20\d{2}/.test(question) && !semester && dateQuestion;
  const relevantPool=category==='학사일정' && semester && pool.some(p=>p.doc.applicableSemester===semester) ? pool.filter(p=>p.doc.applicableSemester===semester) : pool;
  const lexical=bm25Scores(question,relevantPool.map(p=>p.doc.title+' '+p.heading+' '+p.text));
  const ranked=relevantPool.map((p,i)=>({...p,score:p.score+lexical[i]})).sort((a,b)=>b.score-a.score || (b.doc.publishedAt||'').localeCompare(a.doc.publishedAt||'')).slice(0,category==='학사일정' && !exam?7:4);
  if(unscopedYear && !exactDocument || semester && dateQuestion && !ranked.some(p=>p.doc.applicableSemester===semester || p.doc.kind==='academic-calendar' && p.text.includes(`${semester}학기`))) return finishEmpty('insufficient',`해당 학기의 확정 기간을 확인할 공식 근거가 없습니다${semester?` (${semester})`:''}. 다른 학기의 날짜로 대신 안내하지 않습니다.`);
  if(!ranked.length) return finishEmpty('insufficient','관련 제도의 상세 자료가 부족합니다. 다른 전공 제도나 다른 학기 규정을 대신 적용하지 않습니다.');
  const maximum=ranked.find(p=>/최대학기/.test(p.heading));
  const labels=maximum?.text.split('\n').flatMap(line=>line.split(/[:：]/)[0].split(',').map(v=>v.replace(/\s/g,'')))||[];
  const needsScope=max && !!maximum && labels.filter(label=>question.replace(/\s/g,'').includes(label)).length!==1;
  const conflict=ranked.some(p=>(p.doc.warnings||[]).some(w=>/불일치|충돌/.test(w))) || /연세장학금/.test(question) && !semester;
  const insufficient=currentOffer || needsScope || conflict || category==='졸업' && method || /자격/.test(question) || !dateQuestion && /할\s*수\s*있|가능한가|가능해|되나요|될까요/.test(question) || category==='전공 신청' && /부전공/.test(question) || dateQuestion && !semester && /마감|다음|현재/.test(question);
  const message=currentOffer ? '확인 필요: 검토된 신청 기간 정보가 부족해 현재 신청 가능·마감 여부를 확정하지 않습니다. 아래 공고는 참고 자료이며 추천 목록이 아닙니다. 원문 기간과 대상 조건을 확인하세요.' : needsScope ? '최대 휴학 학기는 입학 유형에 따라 다릅니다. 당초입학자·편입생 등 적용 대상을 확인해 주세요.' : conflict ? '추가 확인 필요: 일반 안내와 학기별 변경 공지 또는 원문 불일치가 있습니다. 적용 학기와 담당 부서의 최신 안내를 함께 확인하세요.' : insufficient ? '추가 확인 필요: 개인 신청 자격이나 불명확한 조건·기간을 확정하지 않습니다. 아래 공식 자료와 담당 부서 안내를 확인하세요.' : `관련 공식 자료를 찾았습니다${semester?` · 조회 학기 ${semester}`:''}. 수집일은 시행일·신청 마감일이 아니며 첨부자료와 변경 공지를 확인하세요.`;
  const excerpts: OfficialExcerpt[]=ranked.map(({doc,heading,text})=>({documentId:doc.id,title:doc.title,heading,text,url:doc.url,fetchedAt:doc.fetchedAt,category:categoryOf(doc),kind:doc.kind,applicableSemester:doc.applicableSemester??null,publishedAt:doc.publishedAt??null,updatedAt:doc.updatedAt??null,attachments:doc.attachments||[],warnings:doc.warnings||[],scopeNote:doc.scopeNote??null,periodStatus:'unknown',collectionRequest:doc.collectionRequest}));
  return {...base,status:'answered',retrieval:{status:insufficient?'insufficient':'available',message},excerpts,sources:[...new Map(excerpts.map(e=>[e.url,{url:e.url,title:e.title}])).values()]};
}
