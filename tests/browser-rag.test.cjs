const { test } = require('node:test');
const assert = require('node:assert/strict');
const { searchOfficialDocuments } = require('../.test-browser/lib/local-search.js');
const { browserEvidence, ragPrompt, validateBrowserAnswer } = require('../.test-browser/lib/browser-rag.js');
const { BrowserModel, probeWebGPU } = require('../.test-browser/lib/browser-ai/client.js');
const { POST } = require('../.test-browser/app/api/chat/route.js');
const request = (question, campus='신촌·국제', action='retrieve') => new Request('http://localhost/api/chat', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({question,campus,action}) });
const retrieved = searchOfficialDocuments('휴학 신청 방법','신촌·국제');
const chunks = browserEvidence(retrieved);
test('method questions exclude period lines even when period mentions portal',()=>{
 const q='복학 신청은 어디에서 해야 해?';
 const result=searchOfficialDocuments(q,'신촌·국제');
 const old=browserEvidence(result,'');
 const period=old.flatMap(c=>c.lines.map(line=>({c,line}))).find(x=>/^신청기간/.test(x.line));
 assert.ok(period,'reproduces formerly accepted irrelevant period candidate');
 assert.equal(validateBrowserAnswer('L1',[{...period.c,lines:[period.line],text:period.line}],q),null);
 const fixed=browserEvidence(result,q);
 assert.ok(fixed.some(c=>c.lines.some(l=>/^신청방법/.test(l))));
 assert.ok(!fixed.some(c=>c.lines.some(l=>/^신청기간/.test(l))));
 assert.ok(browserEvidence(result,'복학 신청기간은 언제야?').some(c=>c.lines.some(l=>/^신청기간/.test(l))));
});

test('retrieve bypasses all providers, including paid-enabled and invalid configuration', async () => {
  const before = {...process.env}, fetch = global.fetch;
  try {
    global.fetch = async () => { throw new Error('retrieval must never call a model'); };
    for (const provider of ['documents','ollama','openai','invalid']) {
      process.env.AI_PROVIDER=provider; process.env.ALLOW_PAID_AI='true'; process.env.OPENAI_API_KEY='not-a-real-key';
      const response=await POST(request('휴학 신청 방법을 설명해줘'));
      assert.equal(response.status,200);
      const result=await response.json(); assert.equal(result.mode,'documents'); assert.equal(result.retrieval.status,'available');
      assert.ok(result.excerpts.length); assert.ok(result.excerpts[0].fetchedAt); assert.equal(result.blocks.length,0);
    }
  } finally { process.env=before; global.fetch=fetch; }
});
test('unsupported scope, missing scholarships and semester deadlines have explicit statuses', async () => {
  for (const [q,c,status] of [['2027년 복학 마감일','신촌·국제','insufficient'],['2030학년도 1학기 수강신청 기간','신촌·국제','insufficient'],['휴학 신청','미래','unsupported'],['미래 캠퍼스 복학','아직 선택하지 않음','unsupported']]) {
    const data=await (await POST(request(q,c))).json(); assert.equal(data.retrieval.status,status); assert.equal(browserEvidence(data).length,0);
  }
});
test('retrieve keeps validation and legacy action compatibility', async () => {
  assert.equal((await POST(request('휴학','신촌·국제','bad'))).status,400);
  assert.equal((await POST(request('휴학','unknown'))).status,400);
  assert.equal((await POST(request('x'.repeat(1001)))).status,400);
  const prev=process.env.AI_PROVIDER; process.env.AI_PROVIDER='documents';
  try { for (const action of ['auto','summarize']) assert.equal((await POST(request('휴학 신청','신촌·국제',action))).status,200); }
  finally { if(prev === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER=prev; }
});
test('RAG prompt receives bounded public evidence, not invented URLs', () => {
  assert.ok(chunks.length && chunks.length<=2);
  assert.ok(chunks.every(c=>c.text.length<=1000 && c.lines.every(l=>retrieved.excerpts.some(e=>e.text.includes(l)))));
  const prompt=ragPrompt('휴학 신청 방법',chunks);
  assert.match(prompt,/Question/); assert.match(prompt,/numbers/); assert.equal(prompt.includes('api.openai.com'),false);
  assert.throws(()=>ragPrompt('질문',[]));
});
test('only whole source lines survive; invented dates, reversed conditions and altered documents fail closed', () => {
  const line=chunks[0].lines[0]; const checked=validateBrowserAnswer(line,chunks);
  assert.equal(checked.lines[0].url,chunks[0].url); assert.equal(checked.lines[0].text,line);
  for (const text of ['2099년 12월 31일까지 신청하세요.','신청할 수 있습니다.','확인 불가',line+' 제출 서류는 없습니다.',line.slice(0,12),'<script>'+line+'</script>']) assert.equal(validateBrowserAnswer(text,chunks),null);
  const condition=browserEvidence(searchOfficialDocuments('입학 후 첫 학기 일반휴학','신촌·국제'));
  assert.equal(validateBrowserAnswer('신입생은 첫 학기 일반휴학이 가능합니다.',condition),null);
});
class FakeWorker {
  onmessage=null; onerror=null; terminated=false; messages=[];
  postMessage(m) { this.messages.push(m); if(m.type==='dispose') this.send({type:'disposed'}); }
  send(data) { this.onmessage?.({data}); }
  terminate() { this.terminated=true; }
}
test('model is lazy, reuses a loaded worker, cancels generation and ignores late output', async () => {
  const workers=[], events=[]; const model=new BrowserModel(()=>{const w=new FakeWorker();workers.push(w);return w;},e=>events.push(e));
  assert.equal(workers.length,0);
  await model.load(); const w=workers[0]; assert.equal(w.messages[0].mode,'webgpu-q8');
  w.send({type:'ready',mode:'webgpu-q8',loadMs:1,fileBytes:1});
  assert.equal(model.generate('휴학',chunks),true);
  w.send({type:'answer',result:{text:chunks[0].lines[0],question:'휴학',mode:'webgpu-q8',loadMs:1,fileBytes:1,ttftMs:1,elapsedMs:2}});
  assert.equal(model.generate('복학',chunks),true); assert.equal(workers.length,1);
  model.cancel(); const count=events.length; w.send({type:'stream',text:'late',ttftMs:1});
  assert.equal(w.terminated,true); assert.equal(events.length,count); assert.equal(model.phase,'idle');
  await model.close();
});
test('load failure can be retried with WASM and ready models are disposed on replacement', async () => {
  const workers=[]; const model=new BrowserModel(()=>{const w=new FakeWorker();workers.push(w);return w;},()=>{});
  await model.load(); workers[0].send({type:'error',phase:'load',mode:'webgpu-q8',message:'no adapter'});
  assert.equal(model.phase,'failed'); assert.equal(workers[0].terminated,true);
  await model.load('wasm-q8'); workers[1].send({type:'ready',mode:'wasm-q8',loadMs:1,fileBytes:1});
  await model.load('webgpu-q8'); assert.ok(workers[1].messages.some(m=>m.type==='dispose')); assert.equal(workers[1].terminated,true);
  await model.close();
});
test('unavailable/rejected GPU adapters are detected without creating a worker', async () => {
  assert.equal(await probeWebGPU(),false); assert.equal(await probeWebGPU({requestAdapter:async()=>null}),false);
  assert.equal(await probeWebGPU({requestAdapter:async()=>{throw new Error('blocked');}}),false);
  assert.equal(await probeWebGPU({requestAdapter:async()=>({})}),true);
});
test('healthy download progress refreshes the inactivity timeout; stalled loading fails safely', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const workers=[],events=[]; const model=new BrowserModel(()=>{const w=new FakeWorker();workers.push(w);return w;},e=>events.push(e));
  await model.load(); t.mock.timers.tick(90_000);
  workers[0].send({type:'progress',file:'weights',loaded:10,total:100,done:false});
  t.mock.timers.tick(90_000); assert.equal(model.phase,'loading');
  t.mock.timers.tick(30_001); assert.equal(model.phase,'failed'); assert.equal(workers[0].terminated,true);
  assert.ok(events.some(e=>e.type==='error' && e.phase==='load')); await model.close();
});
test('cancel during asynchronous replacement cannot create a later worker', async () => {
  const workers=[]; const model=new BrowserModel(()=>{const w=new FakeWorker();workers.push(w);return w;},()=>{});
  const loading=model.load(); model.cancel(); await loading; assert.equal(workers.length,0); assert.equal(model.phase,'idle');
});
test('production ID selection assembles exact source facts and rejects arbitrary IDs or claims', () => {
  const checked=validateBrowserAnswer('L1',chunks);
  assert.equal(checked.lines[0].text,chunks[0].lines[0]); assert.equal(checked.lines[0].url,chunks[0].url);
  for(const raw of ['L99','L0','NONE','L1 조건을 면제합니다','L1 https://evil.test','1','L1\nL2']) assert.equal(validateBrowserAnswer(raw,chunks),null);
});
test('ambiguous admission scope requests clarification and mismatched category selections are rejected', () => {
  const ambiguous=searchOfficialDocuments('일반휴학 최대 학기는 몇 학기인가요?','신촌·국제');
  assert.equal(ambiguous.retrieval.status,'insufficient'); assert.equal(browserEvidence(ambiguous).length,0);
  const question='당초입학자의 일반휴학 최대 학기는 몇 학기인가요?';
  const scoped=browserEvidence(searchOfficialDocuments(question,'신촌·국제'));
  assert.ok(validateBrowserAnswer('L1',scoped,question)); assert.equal(validateBrowserAnswer('L4',scoped,question),null);
});
