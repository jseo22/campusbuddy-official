const { test } = require('node:test');
const assert = require('node:assert/strict');
const { searchOfficialDocuments } = require('../.test-local/lib/local-search.js');
test('real leave guidance includes application method and official source', () => {
  const result = searchOfficialDocuments('휴학 신청 방법', '신촌·국제');
  assert.equal(result.status, 'answered');
  assert.equal(result.mode, 'documents');
  assert.match(result.excerpts[0].text, /연세포탈/);
  assert.match(result.excerpts[0].url, /376/);
  assert.ok(Date.parse(result.excerpts[0].fetchedAt));
});
test('reinstatement retrieves reinstatement rather than leave', () => {
  const result = searchOfficialDocuments('복학 신청 절차', '신촌·국제');
  assert.equal(result.status, 'answered');
  assert.ok(result.excerpts.every(e => e.url.includes('/377/')));
});
test('unsupported campus, graduate rules and unrelated topics do not borrow undergraduate guidance', () => {
  for (const [q,c] of [['휴학','미래'],['대학원 휴학','신촌·국제'],['오늘 점심','신촌·국제'],['미래캠퍼스 복학','아직 선택하지 않음']]) {
    assert.equal(searchOfficialDocuments(q,c).status, 'no_evidence');
  }
});
const {requestedSemester,searchCoverage}=require('../.test-local/lib/local-search.js');
const {browserEvidence,validateBrowserAnswer}=require('../.test-local/lib/browser-rag.js');
const now=new Date('2026-12-06T01:00:00+09:00');
test('all saved documents, paragraphs and attachments are indexed',()=>{const docs=require('../src/data/official-documents.json');assert.deepEqual(searchCoverage,{documents:docs.length,sections:docs.reduce((n,d)=>n+d.sections.length,0),attachments:docs.reduce((n,d)=>n+(d.attachments?.length||0),0)});assert.ok(docs.length>=41);});
test('seven categories return real source material',()=>{
 for(const [q,c]of [['장학금 종류','장학금'],['2027학년도 1학기 학사 일정','학사일정'],['복학 신청 방법','휴학·복학'],['수강신청 변경 방법','수강신청'],['졸업과 수료의 차이','졸업'],['복수전공 신청 방법','전공 신청'],['등록금 납부 방법','등록금']]){
 const a=searchOfficialDocuments(q,'신촌·국제',now);assert.equal(a.status,'answered',q);assert.ok(a.excerpts.some(e=>e.category===c),q);
 }
});
test('semester dates use official calendars and missing years fail closed',()=>{
 const a=searchOfficialDocuments('2026학년도 2학기 기말고사 기간은 언제야?','신촌·국제',now);assert.equal(a.retrieval.status,'available');assert.ok(a.excerpts.some(e=>/15.*21/.test(e.text)&&/12월/.test(e.heading)));
 for(const [q,term]of [['다음 학기 수강신청 기간은 언제야?','수강신청'],['다음 학기 등록금 납부 기간은 언제야?','등록'],['2027학년도 1학기 휴학 신청 기간은 언제야?','휴학']]){const a=searchOfficialDocuments(q,'신촌·국제',now);assert.equal(a.retrieval.status,'available',q);assert.ok(a.excerpts.some(e=>e.text.includes(term)),q);}
 const missing=searchOfficialDocuments('2030학년도 1학기 수강신청 기간','신촌·국제',now);assert.equal(missing.retrieval.status,'insufficient');assert.equal(missing.excerpts.length,0);
 assert.equal(requestedSemester('다음 학기',now),'2027-1');assert.equal(requestedSemester('이번 학기',now),'2026-2');
});
test('unknown current scholarship periods and changing rules cannot be asserted or sent to AI',()=>{
 for(const q of ['현재 신청할 수 있는 장학금을 알려줘','이미 마감된 장학금','연세장학금 신청 조건']){const a=searchOfficialDocuments(q,'신촌·국제',now);assert.equal(a.retrieval.status,'insufficient');assert.equal(browserEvidence(a).length,0);assert.ok(a.excerpts.length);}
});
test('minor and double major are not treated as interchangeable',()=>{
 const a=searchOfficialDocuments('부전공 신청 방법','신촌·국제',now);assert.equal(a.retrieval.status,'insufficient');assert.ok(a.excerpts.every(e=>!e.title.includes('복수전공')));
});
test('new category evidence remains extractive with trusted URLs and attachment metadata',()=>{
 const a=searchOfficialDocuments('복수전공 신청 방법','신촌·국제',now);const chunks=browserEvidence(a,'복수전공 신청 방법');assert.ok(chunks.length);
 const checked=validateBrowserAnswer('L1',chunks,'복수전공 신청 방법');assert.ok(a.excerpts.some(e=>e.text.includes(checked.lines[0].text)&&e.url===checked.lines[0].url));
 assert.equal(validateBrowserAnswer('2030년 1월 1일까지 https://example.com',chunks),null);
 for(const e of a.excerpts)for(const f of e.attachments){assert.equal(f.extractionStatus,'not_extracted');assert.equal(f.text,null);assert.ok(f.url.startsWith('https://www.yonsei.ac.kr/'));}
});

test('application RAG cannot select cancellation instead of application',()=>{
 const question='복수전공을 신청하려면 어떻게 해야 해?';const a=searchOfficialDocuments(question,'신촌·국제',now);const chunks=browserEvidence(a,question);
 assert.ok(chunks.flatMap(c=>c.lines).some(l=>/연세포탈서비스/.test(l)));assert.ok(chunks.flatMap(c=>c.lines).every(l=>!/취소/.test(l)));
 const bad=[{...chunks[0],lines:['복수전공 취소신청에서 신청해야함'],text:'복수전공 취소신청에서 신청해야함'}];assert.equal(validateBrowserAnswer('L1',bad,question),null);
});
test('every saved document can be retrieved by its exact official title, with unchanged attachment metadata',()=>{
 const documents=require('../src/data/official-documents.json');let attachments=0;
 for(const d of documents){const a=searchOfficialDocuments(d.title,'신촌·국제',now);const e=a.excerpts.find(e=>e.documentId===d.id);assert.ok(e,d.id);assert.deepEqual(e.attachments,d.attachments||[]);attachments+=e.attachments.length;}
 assert.equal(attachments,55);
});

test('period RAG offers only dated official lines and rejects a method-only selection',()=>{const q='2026학년도 2학기 캠퍼스내 복수전공 신청 기간은 지났나?';const r=searchOfficialDocuments(q,'신촌',now),chunks=browserEvidence(r,q);assert.ok(chunks.flatMap(c=>c.lines).some(t=>/2026.6.23/.test(t)));assert.ok(chunks.flatMap(c=>c.lines).every(t=>!/포탈서비스/.test(t)));const sample=chunks[0];assert.equal(validateBrowserAnswer('L1',[{...sample,text:'연세포탈서비스에서 신청합니다',lines:['연세포탈서비스에서 신청합니다']}],q),null);});
