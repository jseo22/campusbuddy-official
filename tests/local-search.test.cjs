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
  for (const [q,c] of [['휴학','미래'],['대학원 휴학','신촌·국제'],['장학금 신청','신촌·국제'],['오늘 점심','신촌·국제'],['미래캠퍼스 복학','아직 선택하지 않음']]) {
    assert.equal(searchOfficialDocuments(q,c).status, 'no_evidence');
  }
});
