import {parseBasicVisit} from '../../../../lib/usage-contract';
const headers={'Cache-Control':'no-store'};
const fail=(status:number)=>Response.json({ok:false},{status,headers});
let start=Date.now(),count=0;
export async function POST(request:Request){
 if(process.env.ANALYTICS_ENABLED!=='true')return fail(503);
 if(request.headers.get('origin')!==new URL(request.url).origin)return fail(403);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return fail(415);
 let visit;try{const reader=request.body?.getReader();if(!reader)return fail(400);const decoder=new TextDecoder();let bytes=0,text='';while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>24000){await reader.cancel();return fail(413);}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();visit=parseBasicVisit(JSON.parse(text));}catch{return fail(400);}
 const now=Date.now();if(now-start>=60000){start=now;count=0;}if(count+1>1500)return fail(429);count+=1;
 const url=process.env.FEEDBACK_APPS_SCRIPT_URL,secret=process.env.FEEDBACK_SHARED_SECRET,dataset=process.env.FEEDBACK_DATASET;
 if(!url||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)||!secret||!['test','live'].includes(dataset??''))return fail(503);
 try{const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,kind:'visit',isTest:dataset==='test',visit}),signal:AbortSignal.timeout(15000)});const ack=await res.json();if(!res.ok||ack?.ok!==true||ack.accepted!==1)return fail(503);return Response.json({ok:true},{headers});}catch{return fail(503);}
}
