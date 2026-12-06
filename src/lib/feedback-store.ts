// Server only: never import this module in a Client Component.
import {appendFile,mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {parseFeedback,spreadsheetText,type Feedback} from './feedback';
export type FeedbackRecord=Feedback&{submittedAt:string;isTest:boolean};
let queue:Promise<unknown>=Promise.resolve();
export async function saveLocalFeedback(record:FeedbackRecord,directory:string){
 const work=queue.catch(()=>{}).then(async()=>{
  await mkdir(directory,{recursive:true});const file=join(directory,record.isTest?'feedback-test.jsonl':'feedback-live.jsonl');
  let text='';try{text=await readFile(file,'utf8');}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  // Refuse to silently append to damaged storage.
  const rows=text.split('\n').filter(Boolean).map(line=>JSON.parse(line) as FeedbackRecord);
  const previous=rows.find(r=>r.feedbackId===record.feedbackId);
  if(previous){if(JSON.stringify(parseFeedback(Object.fromEntries(Object.entries(previous).filter(([key])=>!['submittedAt','isTest'].includes(key)))))!==JSON.stringify(parseFeedback(Object.fromEntries(Object.entries(record).filter(([key])=>!['submittedAt','isTest'].includes(key))))))throw Error('동일 제출 번호의 응답이 달라요. 새 의견으로 다시 제출해 주세요.');return previous;}
  await appendFile(file,JSON.stringify(record)+'\n',{encoding:'utf8',mode:0o600});return record;
 });queue=work;return work;
}
export async function persistFeedback(input:Feedback,env:NodeJS.ProcessEnv=process.env){
 const mode=env.FEEDBACK_BACKEND??(env.NODE_ENV==='development'?'local':'disabled');
 const isTest=env.FEEDBACK_DATASET!=='live';
 const record:FeedbackRecord={...input,submittedAt:new Date().toISOString(),isTest};
 if(mode==='local'){
  if(env.NODE_ENV==='production')throw Error('운영용 피드백 저장 연결이 필요해요.');
  return saveLocalFeedback(record,env.FEEDBACK_LOCAL_DIR??join(process.cwd(),'.local-data'));
 }
 if(mode!=='google'||!env.FEEDBACK_APPS_SCRIPT_URL||!env.FEEDBACK_SHARED_SECRET)throw Error('의견 저장 연결을 준비 중이에요. 입력 내용은 유지되니 잠시 후 다시 시도해 주세요.');
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(env.FEEDBACK_APPS_SCRIPT_URL))throw Error('의견 저장 연결을 확인해야 해요.');
 const response=await fetch(env.FEEDBACK_APPS_SCRIPT_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.FEEDBACK_SHARED_SECRET,record:{...record,freeText:spreadsheetText(record.freeText)}}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('의견을 저장하지 못했어요. 다시 시도해 주세요.');
 const result=await response.json();if(result?.ok!==true||result.feedbackId!==record.feedbackId||typeof result.submittedAt!=='string'||!Number.isFinite(Date.parse(result.submittedAt)))throw Error('저장 완료를 확인하지 못했어요. 다시 시도해 주세요.');
 return {...record,submittedAt:result.submittedAt};
}
// A small single-process beta guard; hashes exist in memory only and are not stored with feedback.
const limits=new Map<string,{start:number;count:number}>();let globalStart=Date.now(),globalCount=0;
export function allowFeedback(address:string,now=Date.now()){
 if(now-globalStart>3600000){globalStart=now;globalCount=0;limits.clear();}
 const key=createHash('sha256').update(address).digest('hex'),previous=limits.get(key);
 const item=previous&&now-previous.start<600000?previous:{start:now,count:0};
 if(item.count>=5||globalCount>=100)return false;
 item.count++;globalCount++;limits.set(key,item);return true;
}
