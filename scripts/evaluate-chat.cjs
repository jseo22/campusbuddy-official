const fs=require('node:fs'),{performance}=require('node:perf_hooks');
const {searchOfficialDocuments,searchCoverage}=require('../.test-chat/lib/local-search.js');
const c=require('../.test-chat/lib/consultation.js');
const {conciseAnswer}=require('../.test-chat/lib/concise-answer.js');
const {directConsultationAnswer}=require('../.test-chat/lib/consultation-evidence.js');
const fixture=JSON.parse(fs.readFileSync('tests/fixtures/chat-evaluation.json','utf8'));
const now=new Date('2026-12-07T12:00:00+09:00');
const rows=fixture.records.map(test=>{let state=null,result=null,query='',prompt=null;const start=performance.now();
 for(const input of test.turns){state=c.advanceConsultation(state,input,'신촌·국제',now);prompt=c.followup(state,now);if(prompt)continue;query=c.consultationQuery(state);result=c.scopeResult(searchOfficialDocuments(query,'신촌·국제',now),state);if(!state.general&&state.intent&&result.retrieval?.status!=='unsupported'){const general=c.scopeResult(searchOfficialDocuments(c.generalQuery(state),'신촌·국제',now),state,true);if(general.excerpts?.length){if(!result.excerpts?.length)result=general;else result={...result,excerpts:[...(result.excerpts??[]),...general.excerpts]};}}}
 const direct=!prompt&&result?directConsultationAnswer(state,result,now):null;
 const answer=prompt?prompt.text:direct?[direct.lead,...direct.lines,direct.next].filter(Boolean).join('\n'):result?conciseAnswer(result,query).map(l=>l.text).join('\n'):'';
 const ids=[...new Set(result?.excerpts?.map(e=>e.documentId)||[])];
 return {id:test.id,split:test.split,category:test.category,turns:test.turns,query,state,prompt,answer,documentIds:ids,sources:direct?.links??result?.sources??[],retrieval:result?.retrieval??null,expectedDocumentHit:ids.some(id=>test.expected.documentIds.includes(id)),clarification:!!prompt,answerPresent:!!answer,ms:performance.now()-start,semanticAccuracy:'not_automatically_scored'};
});
const summary={coverage:searchCoverage,total:rows.length,documentHit:rows.filter(r=>r.expectedDocumentHit).length,clarification:rows.filter(r=>r.clarification).length,answerPresent:rows.filter(r=>r.answerPresent).length,meanMs:rows.reduce((n,r)=>n+r.ms,0)/rows.length,modelEnabled:false};
const output=process.argv[2];if(!output)throw Error('Output path required');fs.mkdirSync(require('node:path').dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify({evaluatedAt:new Date().toISOString(),fixedNow:now.toISOString(),summary,rows},null,2)+'\n');console.log(summary);
