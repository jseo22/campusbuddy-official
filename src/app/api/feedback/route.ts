import {parseFeedback} from '../../../lib/feedback';
import {allowFeedback,persistFeedback} from '../../../lib/feedback-store';
const headers={'Cache-Control':'no-store'};
const fail=(status:number,message:string)=>Response.json({ok:false,message},{status,headers});
export async function POST(request:Request){
 const origin=request.headers.get('origin');if(!origin||origin!==new URL(request.url).origin)return fail(403,'사이트에서 의견을 다시 보내주세요.');
 if(!request.headers.get('content-type')?.startsWith('application/json'))return fail(415,'응답 형식을 확인해 주세요.');
 // Do not trust user-controlled forwarded IP headers as a per-person identity.
 const address=process.env.FEEDBACK_TRUST_PROXY==='true'?(request.headers.get('x-forwarded-for')?.split(',')[0].trim()??'anonymous'):'anonymous';
 if(!allowFeedback(address))return fail(429,'잠시 쉬었다가 다시 보내주세요.');
 let input;try{const reader=request.body?.getReader();if(!reader)return fail(400,'의견을 입력해 주세요.');let bytes=0;const chunks:Uint8Array[]=[];while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>12000){await reader.cancel();return fail(413,'응답이 너무 길어요. 의견은 1,500자 이내로 작성해 주세요.');}chunks.push(value);}input=parseFeedback(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch(error){return fail(400,error instanceof Error&&!(error instanceof SyntaxError)?error.message:'응답 형식을 확인해 주세요.');}
 try{const saved=await persistFeedback(input);return Response.json({ok:true,feedbackId:saved.feedbackId,submittedAt:saved.submittedAt,isTest:saved.isTest},{headers});}
 catch{return fail(503,'의견을 저장하지 못했어요. 입력 내용은 유지했으니 잠시 후 다시 시도해 주세요.');}
}
