import {academicSource} from './official-calendar';
import {preparationPlan} from './smart-planner';
import {academicEventData,scholarshipData} from './administrative-data';
export type ShareKind='plan'|'event'|'scholarship';
// Only public, bundled records are accepted. No profile, tasks or comparison result arguments.
export function publicItem(kind:ShareKind,id:string){
 if(kind==='plan'){const p=preparationPlan(id);return p?{title:p.title,sourceUrl:p.sourceUrl,text:[p.title,...(p.officialDeadline?['공식 마감: '+p.officialDeadline.date+(p.officialDeadline.time?' '+p.officialDeadline.time:'')]:[]),...p.items.map(i=>`□ ${i.title}${i.requirement==='conditional'?' (해당하는 경우'+(i.condition?': '+i.condition:'')+')':i.requirement==='recommended'?' (버디 추천)':''}`),'추가 서류·예외는 공식 공고에서 확인하세요.',p.sourceUrl].join('\n')}:null;}
 if(kind==='event'){const e=academicEventData.records.find(e=>e.id===id);return e?{title:e.title,sourceUrl:e.sourceEvidence[0]?.sourceUrl,text:[e.title,e.startDate+(e.startTime?' '+e.startTime:'')+' ~ '+e.endDate+(e.endTime?' '+e.endTime:'')+(academicSource(e)?'':' · 날짜·대상 확인 필요'),'개인별 적용 대상과 변경 사항은 공식 안내에서 확인하세요.',e.sourceEvidence[0]?.sourceUrl].join('\n')}:null;}
 const r=scholarshipData.records.find(r=>r.id===id);return r?{title:r.scholarshipName,sourceUrl:r.sourceEvidence[0]?.sourceUrl,text:[r.scholarshipName,...(r.applicationDeadline?['공식 신청 마감: '+r.applicationDeadline.date+(r.applicationDeadline.time?' '+r.applicationDeadline.time:'')]:[]),r.applicationMethod?.text,...r.requiredDocuments.map(d=>'□ '+d.name+(d.conditionNote?' (해당 조건: '+d.conditionNote+')':'')),'개인별 최종 자격과 기간은 공식 공고에서 확인하세요.',r.sourceEvidence[0]?.sourceUrl].filter(Boolean).join('\n')}:null;
}
export function publicOrigin(value:string){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||/localhost|\.local$|\.test$|\.internal$|^\d+(?:\.\d+){3}$|:/.test(u.hostname))return null;return u.origin;}catch{return null;}}
export function sharePayload(kind:ShareKind,id:string,origin:string,configured=''){
 const item=publicItem(kind,id);if(!item?.sourceUrl)return null;const base=publicOrigin(configured)||publicOrigin(origin);
 const path='/share#'+kind+'='+encodeURIComponent(id);
 return {title:item.title,text:item.text,url:base?base+path:item.sourceUrl,preview:path,development:!base};
}
export async function deliverPublicShare(payload:NonNullable<ReturnType<typeof sharePayload>>,mode:'link'|'text'|'share',adapter:{copy:(text:string)=>Promise<void>;share?:(value:{title:string;text:string;url:string})=>Promise<void>}){
 if(mode==='share'&&adapter.share){await adapter.share({title:payload.title,text:payload.text,url:payload.url});return 'shared';}
 const text=mode==='link'?payload.url:payload.text.includes(payload.url)?payload.text:payload.text+'\n'+payload.url;
 await adapter.copy(text);return mode==='link'?'link':'text';
}
