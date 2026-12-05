const { test } = require('node:test');
const assert = require('node:assert/strict');
const { providerConfig, ollamaConfig } = require('../.test-local/lib/provider-config.js');
const { searchOfficialDocuments } = require('../.test-local/lib/local-search.js');
const { needsGeneration, evidenceChunks, canonicalQuestion, createOllamaRequest, validateOllamaAnswer, generateLocalAnswer } = require('../.test-local/lib/ollama-rag.js');

const retrieved = searchOfficialDocuments('휴학 신청 방법', '신촌·국제');
const chunks = evidenceChunks(retrieved);
const quote = chunks[0].text.split('\n')[0];
const valid = () => ({ statements: [{ text: '공식 안내의 신청 방법을 확인하세요.', sourceId: 'S1', quote }] });

test('unknown provider fails safe and paid calls require a second explicit flag', () => {
  assert.equal(providerConfig({}).provider, 'documents');
  assert.equal(providerConfig({ AI_PROVIDER: 'typo' }).valid, false);
  assert.equal(providerConfig({ AI_PROVIDER: 'openai' }).paidAllowed, false);
  assert.equal(providerConfig({ AI_PROVIDER: 'openai', ALLOW_PAID_AI: 'true' }).paidAllowed, true);
});
test('only loopback HTTP endpoints and local model tags are accepted', () => {
  assert.equal(ollamaConfig({}).baseUrl, 'http://127.0.0.1:11434');
  for (const url of ['https://api.example.com', 'http://127.0.0.1.evil.test', 'http://user@localhost:11434', 'http://localhost:11434/path', 'http://localhost:11434/?x=1']) assert.throws(() => ollamaConfig({ OLLAMA_BASE_URL: url }));
  assert.throws(() => ollamaConfig({ OLLAMA_MODEL: 'qwen3:cloud' }));
});
test('simple lookups skip generation and explicit summaries request it', () => {
  assert.equal(needsGeneration('휴학 원문 검색'), false);
  assert.equal(needsGeneration('복학 마감일 언제'), false);
  assert.equal(needsGeneration('휴학 신청 절차를 설명해줘'), true);
  assert.equal(needsGeneration('휴학', true), true);
});
test('payload has bounded public context and never includes a raw personal question', () => {
  const personal = '제 학번은 2024123456이고 이메일은 me@example.com입니다. 휴학 신청 방법';
  const data = searchOfficialDocuments(personal, '신촌·국제');
  const request = createOllamaRequest(evidenceChunks(data), 'qwen3:1.7b');
  const encoded = JSON.stringify(request);
  assert.equal(encoded.includes('2024123456'), false);
  assert.equal(encoded.includes('me@example.com'), false);
  assert.equal(request.stream, false);
  assert.equal(request.keep_alive, '0');
  assert.ok(chunks.length <= 3 && chunks.every(c => c.text.length <= 1000));
  assert.match(canonicalQuestion(chunks), /공식 안내/);
});
test('valid summaries receive server-built clickable citations and original excerpts', () => {
  const answer = validateOllamaAnswer(valid(), retrieved, chunks, 'qwen3:1.7b');
  assert.equal(answer.mode, 'ollama');
  assert.deepEqual(answer.excerpts, retrieved.excerpts);
  const c = answer.blocks[0].citations[0];
  assert.equal(answer.blocks[0].text.slice(c.start,c.end), '[S1]');
  assert.equal(c.url, chunks[0].url);
});
test('unknown citations, invented quotes, unsupported numbers and links are rejected', () => {
  const cases = [
    { statements: [] },
    { statements: [{ ...valid().statements[0], sourceId: 'S99' }] },
    { statements: [{ ...valid().statements[0], quote: '공식 문서에 존재하지 않는 인용문입니다.' }] },
    { statements: [{ ...valid().statements[0], text: '2099년 12월 31일까지 신청하세요.' }] },
    { statements: [{ ...valid().statements[0], text: 'https://evil.test 로 이동하세요.' }] },
  ];
  for (const value of cases) assert.equal(validateOllamaAnswer(value,retrieved,chunks,'qwen3:1.7b'),null);
});
test('Ollama transport uses local inference and safely falls back on outage or invalid answer', async () => {
  const original = global.fetch;
  try {
    global.fetch = async (url, init) => {
      assert.match(url, /^http:\/\/127\.0\.0\.1:11434\/api\/chat$/);
      assert.equal(init.redirect, 'error');
      return Response.json({ done: true, message: { content: JSON.stringify(valid()) } });
    };
    assert.equal((await generateLocalAnswer(retrieved)).mode,'ollama');
    global.fetch = async () => { throw new Error('connection refused'); };
    assert.equal((await generateLocalAnswer(retrieved)).fallbackReason,'unavailable');
    global.fetch = async () => Response.json({ done: true, message: { content: '{invalid JSON' } });
    assert.equal((await generateLocalAnswer(retrieved)).fallbackReason,'invalid_answer');
    global.fetch = async () => Response.json({ done: false, message: { content: JSON.stringify(valid()) } });
    assert.equal((await generateLocalAnswer(retrieved)).fallbackReason,'invalid_answer');
  } finally { global.fetch = original; }
});
test('no-evidence results do not call any LLM', async () => {
  const original = global.fetch;
  try {
    global.fetch = async () => { throw new Error('must not be called'); };
    const result = await generateLocalAnswer(searchOfficialDocuments('오늘 점심 메뉴','신촌·국제'));
    assert.equal(result.status,'no_evidence');
    assert.equal(result.fallbackReason, undefined);
  } finally { global.fetch = original; }
});
test('concurrent generation falls back without making a second request', async () => {
  const original = global.fetch;
  let finish;
  let calls = 0;
  try {
    global.fetch = () => { calls++; return new Promise(resolve => { finish = resolve; }); };
    const first = generateLocalAnswer(retrieved);
    const second = await generateLocalAnswer(retrieved);
    assert.equal(second.fallbackReason, 'busy');
    assert.equal(calls, 1);
    finish(Response.json({ done: true, message: { content: JSON.stringify(valid()) } }));
    await first;
  } finally { global.fetch = original; }
});
test('attempt budget stops requests rather than switching to a paid provider', async () => {
  const original = global.fetch;
  let calls = 0;
  try {
    global.fetch = async url => {
      assert.match(url, /^http:\/\/127\.0\.0\.1:11434/);
      calls++;
      return new Response('', { status: 503 });
    };
    let result;
    for (let i = 0; i < 31; i++) {
      result = await generateLocalAnswer(retrieved);
      if (result.fallbackReason === 'limit') break;
    }
    assert.equal(result.fallbackReason, 'limit');
    const before = calls;
    assert.equal((await generateLocalAnswer(retrieved)).fallbackReason, 'limit');
    assert.equal(calls, before);
  } finally { global.fetch = original; }
});
