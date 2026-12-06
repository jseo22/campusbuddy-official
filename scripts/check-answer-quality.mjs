// Run `npm run test:quality` first, then start the local Next.js server.
import {createRequire} from 'node:module';
import fs from 'node:fs';
const require=createRequire(import.meta.url);
const c=require('../.test-experience/lib/consultation.js'),a=require('../.test-experience/lib/consultation-evidence.js');
const origin=process.env.QUALITY_TEST_ORIGIN||'http://127.0.0.1:3010';
if(!/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin))throw Error('Local test origin required');
let state=null;
const questions=['캠퍼스내 복수전공','2026-2 학기 신청 기간은 지났나?','다음 학기에는 언제 신청할 수 있어?','복수전공 신청에 필요한 조건은 뭐야?','복수전공 신청은 어디서 해?','필요한 서류가 뭐야?','나도 신청할 수 있어?','지금 준비해야 할 게 뭐야?','2027학년도 1학기에 휴학하고 싶어.','일반휴학','휴학 신청 기간은 언제야?','휴학 신청에 필요한 서류는 뭐야?','다음 학기 수강신청은 언제야?','2027학년도 1학기','등록금 분할 납부는 어떻게 해?','이번 학기 기말고사 기간은 언제야?','2026학년도 2학기','졸업 신청은 언제까지 해야 해?','2026학년도 2학기','재학생','학사학위수료자'];
const results=[];
for(const question of questions){
 const checkedAt=new Date();state=c.advanceConsultation(state,question,'신촌·국제',checkedAt);
 if(state.stage!=='ready'){results.push({question,state,prompt:c.followup(state,checkedAt)});continue;}
 const query=c.consultationQuery(state),start=performance.now();
 const response=await fetch(origin+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:query,campus:'신촌·국제',action:'retrieve'})});
 if(!response.ok)throw Error('API '+response.status);
 const raw=await response.json(),result=c.scopeResult(raw,state);
 results.push({question,checkedAt:checkedAt.toISOString(),state,query,httpStatus:response.status,apiMs:Math.round(performance.now()-start),retrieval:result.retrieval,excerpts:result.excerpts,directAnswer:a.directConsultationAnswer(state,result,checkedAt)});
}
fs.writeFileSync('docs/evidence/answer-quality-api.json',JSON.stringify({origin,executedAt:new Date().toISOString(),timeZone:'Asia/Seoul',results},null,2)+'\n');
console.log(results.map(r=>({question:r.question,prompt:r.prompt?.text,answer:r.directAnswer?.lead,status:r.retrieval?.status})));
