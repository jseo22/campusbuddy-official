const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isOfficialUrl, parseSearchResponse } = require('../.test-build/ai-contract.js');
const { createSearchRequest, searchYonsei, ProviderError } = require('../.test-build/ai-search.js');

const date = '2026-11-17T01:00:00.000Z';
const source = 'https://www.yonsei.ac.kr/sc/376/subview.do';
const response = (url = source) => ({
  status: 'completed',
  output: [
    { type: 'web_search_call', status: 'completed' },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '공식 안내입니다.[1]', annotations: [{ type: 'url_citation', url, title: '휴학 안내', start_index: 9, end_index: 12 }] }] },
  ],
});

test('only exact university domains and genuine subdomains are accepted', () => {
  for (const url of [source, 'https://mirae.yonsei.ac.kr/', 'https://www.yonsei.kr/']) assert.equal(isOfficialUrl(url), true);
  for (const url of ['https://yonsei.ac.kr.evil.test/', 'https://evilyonsei.ac.kr/', 'javascript:alert(1)', 'http://www.yonsei.ac.kr/', 'https://x@www.yonsei.ac.kr/', 'https://yonsei.ac.kr:444/']) assert.equal(isOfficialUrl(url), false);
});

test('completed official citations survive with indices and source provenance', () => {
  const answer = parseSearchResponse(response(), date);
  assert.equal(answer.status, 'answered');
  assert.equal(answer.sources[0].url, source);
  assert.equal(answer.blocks[0].citations[0].start, 9);
  assert.equal(answer.searchedAt, date);
});

test('unsearched, uncited, partial, nonofficial and malformed results fail closed', () => {
  const missingSearch = response(); missingSearch.output.shift();
  const uncited = response(); uncited.output[1].content[0].annotations = [];
  const partial = response(); partial.status = 'incomplete';
  const invalid = response(); invalid.output[1].content[0].annotations[0].end_index = 9999;
  const overlap = response(); overlap.output[1].content[0].annotations.push({ ...overlap.output[1].content[0].annotations[0], start_index: 10 });
  for (const value of [null, {}, missingSearch, uncited, partial, invalid, overlap, response('https://example.com')]) {
    const answer = parseSearchResponse(value, date);
    assert.equal(answer.status, 'no_evidence');
    assert.deepEqual(answer.blocks, []);
  }
});

test('request requires official-domain search, disables response storage and includes context', () => {
  const request = createSearchRequest('복학 절차?', '미래', '2026-11-17');
  assert.equal(request.store, false);
  assert.equal(request.tool_choice, 'required');
  assert.deepEqual(request.tools[0].filters.allowed_domains, ['yonsei.ac.kr', 'yonsei.kr']);
  assert.match(request.instructions, /미래/);
  assert.match(request.instructions, /2026-11-17/);
  assert.equal(request.input, '복학 절차?');
});

test('provider transport sends the key only in server authorization and parses citations', async () => {
  const original = global.fetch;
  try {
    global.fetch = async (url, init) => {
      assert.equal(url, 'https://api.openai.com/v1/responses');
      assert.equal(init.headers.Authorization, 'Bearer test-key-not-real');
      assert.equal(init.body.includes('test-key-not-real'), false);
      return Response.json(response());
    };
    assert.equal((await searchYonsei('휴학?', '신촌·국제', 'test-key-not-real')).status, 'answered');
    global.fetch = async () => new Response('private provider detail', { status: 429 });
    await assert.rejects(searchYonsei('휴학?', '신촌·국제', 'test-key-not-real'), error => error instanceof ProviderError && error.status === 429 && !error.message.includes('private'));
  } finally { global.fetch = original; }
});
