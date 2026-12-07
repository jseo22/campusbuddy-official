// No free text, URLs, profile values, query strings, or feedback IDs are accepted.
export const usagePages=['/','/profile','/scholarships','/planner','/calendar','/buddy','/share','/feedback','/ai-test','other'] as const;
export const usageNames=['session_start','page_view','chat_submit','chat_followup','chat_response','chat_error','chat_clarification','source_click','browser_ai_activate','browser_ai_ready','browser_ai_error','profile_save','scholarship_details','eligibility_check','calendar_filter','preparation_view','planner_add','planner_complete','planner_delete','buddy_view','goal_set','share_success','feedback_submit'] as const;
export const usageSources=['direct','club_kakao','kakao','everytime','instagram','email','qr','friends','class','other'] as const;
export const usageReferrers=['direct','internal','kakao','everytime','instagram','google','naver','other'] as const;
export const usageDevices=['mobile','desktop','tablet','other'] as const;
export type UsageName=typeof usageNames[number];
export type UsagePage=typeof usagePages[number];
export type UsageEvent={event_id:string;visitor_id:string;session_id:string;time_stamp:string;event_name:UsageName;page:UsagePage;utm_source:typeof usageSources[number];referrer_domain:typeof usageReferrers[number];device:typeof usageDevices[number];is_returning:boolean};
const keys=['event_id','visitor_id','session_id','time_stamp','event_name','page','utm_source','referrer_domain','device','is_returning'];
export const usageUuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
export function usagePage(v:string):UsagePage{return usagePages.find(p=>p===v)??'other';}
export function parseUsage(input:unknown,now=Date.now()):UsageEvent[]{
 if(!Array.isArray(input)||input.length<1||input.length>25)throw Error('Invalid batch');
 const seen=new Set<string>();
 for(const item of input){
  if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(item,k)))throw Error('Invalid fields');
  if(!usageUuid(item.event_id)||!usageUuid(item.visitor_id)||!usageUuid(item.session_id)||seen.has(item.event_id))throw Error('Invalid ID');seen.add(item.event_id);
  if(typeof item.time_stamp!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(item.time_stamp)||!Number.isFinite(Date.parse(item.time_stamp))||Math.abs(now-Date.parse(item.time_stamp))>86400000)throw Error('Invalid time');
  if(!usageNames.includes(item.event_name)||!usagePages.includes(item.page)||!usageSources.includes(item.utm_source)||!usageReferrers.includes(item.referrer_domain)||!usageDevices.includes(item.device)||typeof item.is_returning!=='boolean')throw Error('Invalid metadata');
 }
 return input as UsageEvent[];
}

// A basic visit ID is a one-time deduplication token, never a browser or session identifier.
export type BasicVisit={visit_id:string;landing_page:UsagePage;utm_source:UsageEvent['utm_source'];referrer_domain:UsageEvent['referrer_domain'];device:UsageEvent['device']};
export function parseBasicVisit(input:unknown):BasicVisit{
 const fields=['visit_id','landing_page','utm_source','referrer_domain','device'];
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(input,k)))throw Error('Invalid visit fields');
 const v=input as BasicVisit;
 if(!usageUuid(v.visit_id)||!usagePages.includes(v.landing_page)||!usageSources.includes(v.utm_source)||!usageReferrers.includes(v.referrer_domain)||!usageDevices.includes(v.device))throw Error('Invalid visit metadata');
 return v;
}
