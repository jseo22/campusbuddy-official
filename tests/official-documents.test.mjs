import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { extractDocument, validateDocuments } from '../scripts/official-document-parser.mjs';

const documents = JSON.parse(readFileSync(new URL('../src/data/official-documents.json',import.meta.url),'utf8'));
test('original two documents and ten sections are unchanged', () => {
  const original=documents.filter(d=>['leave','return'].includes(d.id));
  assert.equal(original.length,2);
  assert.equal(original.reduce((n,d)=>n+d.sections.length,0),10);
  // Canonical hash of the two objects in the pre-expansion d20d1d8 snapshot.
  assert.equal(createHash('sha256').update(JSON.stringify(original)).digest('hex'),'cf0f045619b50d023a1642021d0d7e252c5b36d7678c93d28eb199ab48dd9a2a');
});
test('saved dataset passes schema validation and contains real new bodies', () => {
  assert.equal(validateDocuments(documents),true);
  assert.ok(documents.length > 2);
  for(const doc of documents.filter(d=>!['leave','return'].includes(d.id))) {
    assert.ok(doc.sections.some(s=>s.text.length>=80),doc.id);
    assert.ok(['www.yonsei.ac.kr','oia.yonsei.ac.kr','uc.yonsei.ac.kr','dorm.yonsei.ac.kr'].includes(new URL(doc.discoveryUrl).hostname));
  }
});
test('both semester calendar views exist and are not copies', () => {
  const calendars=documents.filter(d=>d.category==='학사일정');
  assert.deepEqual(calendars.map(d=>d.applicableSemester).sort(),['2026-1','2026-2','2027-1','2027-2']);
  assert.notDeepEqual(calendars[0].sections,calendars[1].sections);
  for(const d of calendars) assert.ok(d.sections.every(s=>s.heading.includes(d.applicableSemester.replace('-','년 ')+'학기')));
});
test('duplicate IDs, duplicate source views, foreign URLs and empty bodies are rejected', () => {
  assert.throws(()=>validateDocuments([...documents,documents[0]]),/Duplicate/);
  assert.throws(()=>validateDocuments([...documents,{...documents[0],id:'different-id'}]),/Duplicate source/);
  assert.throws(()=>validateDocuments([{...documents[0],url:'https://example.com/a'},documents[1]]),/Non-official/);
  assert.throws(()=>validateDocuments([{...documents[0],sections:[]},documents[1]]),/Invalid body/);
});
test('unread attachments are never represented as extracted content', () => {
  const withAttachments=documents.filter(d=>d.attachments?.length);
  assert.ok(withAttachments.length>0);
  for(const doc of withAttachments){
    assert.equal(doc.contentStatus,'html_only_supplements_unread');
    assert.ok(doc.warnings.some(w=>w.includes('미추출')));
    for(const file of doc.attachments){assert.equal(file.text,null);assert.equal(file.extractionStatus,'not_extracted');}
  }
});
const source={id:'fixture',url:'https://www.yonsei.ac.kr/bbs/sc/58/1/artclView.do',category:'장학금',kind:'notice',campus:'신촌·국제',applicableSemester:null,discoveryUrl:'https://www.yonsei.ac.kr/sc/254/subview.do'};
test('image-only notices and error/login pages are not accepted as collected documents', () => {
  assert.throws(()=>extractDocument(source,'<div class="viewCont"><div class="title"><strong>공지</strong></div><div class="txt"><img src="/poster.png"></div></div>',new Date().toISOString()),/No meaningful/);
  assert.throws(()=>extractDocument(source,'<h1>Login required</h1>',new Date().toISOString()),/Missing official title/);
});
test('publication date comes from metadata, never application dates in the body', () => {
  const html='<div class="viewCont"><div class="title"><strong>장학 안내</strong><ul class="detail"><li><span>작성일</span>2026.12.01</li></ul></div><div class="txt"><p>'+('신청기간 2027.01.07까지. '.repeat(10))+'</p></div></div>';
  const d=extractDocument(source,html,new Date().toISOString());
  assert.equal(d.publishedAt,'2026-12-01');assert.equal(d.updatedAt,null);assert.equal(d.applicableSemester,null);
});
