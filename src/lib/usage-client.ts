'use client';
import {usagePage,usageSources,usageUuid,type UsageEvent,type UsageName,type BasicVisit} from './usage-contract';
const consentKey='campusbuddy.usage.consent.v3',visitorKey='campusbuddy.usage.visitor.v3',sessionKey='campusbuddy.usage.session.v3';
export const usageConsentEvent='campusbuddy:usage-consent';
let pending:UsageEvent[]=[],timer:ReturnType<typeof setTimeout>|undefined,busy=false,lastPage='',lastSession='',failures=0;
export function usageConsent():string{try{return localStorage.getItem(consentKey)??'unset';}catch{return 'denied';}}
export function subscribeUsageConsent(fn:()=>void){window.addEventListener(usageConsentEvent,fn);window.addEventListener('storage',fn);return()=>{window.removeEventListener(usageConsentEvent,fn);window.removeEventListener('storage',fn);};}
export function chooseUsageConsent(allowed:boolean){try{localStorage.setItem(consentKey,allowed?'allowed':'denied');localStorage.removeItem('campusbuddy.usage.consent.v1');localStorage.removeItem('campusbuddy.usage.consent.v2');localStorage.removeItem('campusbuddy.usage.visitor.v2');sessionStorage.removeItem('campusbuddy.usage.session.v2');localStorage.removeItem('campusbuddy.usage.visitor.v1');sessionStorage.removeItem('campusbuddy.usage.session.v1');if(!allowed){localStorage.removeItem(visitorKey);sessionStorage.removeItem(sessionKey);pending=[];lastPage='';lastSession='';clearTimeout(timer);}window.dispatchEvent(new Event(usageConsentEvent));}catch{/* Storage unavailable: no tracking. */}}
function source(){const v=new URLSearchParams(location.search).get('utm_source')?.toLowerCase();return usageSources.find(x=>x===v)??(v?'other':'direct');}
function referrer():UsageEvent['referrer_domain']{try{if(!document.referrer)return 'direct';const u=new URL(document.referrer);if(u.origin===location.origin)return 'internal';const h=u.hostname;const match=(d:string)=>h===d||h.endsWith('.'+d);if(match('kakao.com')||match('kakao.link'))return 'kakao';if(match('everytime.kr'))return 'everytime';if(match('instagram.com'))return 'instagram';if(match('google.com')||match('google.co.kr'))return 'google';if(match('naver.com'))return 'naver';return 'other';}catch{return 'other';}}
function device():UsageEvent['device']{const ua=navigator.userAgent;if(/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1))return 'tablet';return /Mobile|iPhone|Android/i.test(ua)?'mobile':'desktop';}
function identity(){
 const now=Date.now();let visitor=localStorage.getItem(visitorKey);const existed=usageUuid(visitor);if(!existed){visitor=crypto.randomUUID();localStorage.setItem(visitorKey,visitor);}
 if(!visitor)throw Error('No visitor');
 let saved:{id:string;visitor:string;last:number;returning:boolean;utm:UsageEvent['utm_source'];ref:UsageEvent['referrer_domain']}|null=null;
 try{saved=JSON.parse(sessionStorage.getItem(sessionKey)??'null');}catch{/* new session */}
 const fresh=!saved||!usageUuid(saved.id)||saved.visitor!==visitor||now-saved.last>30*60*1000||now<saved.last;
 if(fresh||!saved)saved={id:crypto.randomUUID(),visitor,last:now,returning:existed,utm:source(),ref:referrer()};
 saved.last=now;sessionStorage.setItem(sessionKey,JSON.stringify(saved));
 return {visitor_id:visitor,session_id:saved.id,utm_source:saved.utm,referrer_domain:saved.ref,device:device(),is_returning:saved.returning,fresh};
}
function schedule(delay=1200){clearTimeout(timer);timer=setTimeout(()=>void flushUsage(),delay);}
export async function flushUsage(){
 if(usageConsent()!=='allowed'){pending=[];return;}
 if(busy||!pending.length)return;
 busy=true;const batch=pending.splice(0,25);
 try{const res=await fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(batch),keepalive:true});if(!res.ok)throw Error('Analytics unavailable');failures=0;}
 catch{if(usageConsent()==='allowed'&&++failures<=2)pending=[...batch,...pending].slice(0,100);}
 finally{busy=false;if(pending.length)schedule(failures?5000:200);}
}
export function recordUsage(name:UsageName){
 try{if(usageConsent()!=='allowed')return;const {fresh,...identityFields}=identity();const page=usagePage(location.pathname);
 const push=(event_name:UsageName)=>{if(pending.length<100)pending.push({...identityFields,event_id:crypto.randomUUID(),time_stamp:new Date().toISOString(),event_name,page});};
 if(fresh)push('session_start');
 if(name==='page_view'){if(lastSession===identityFields.session_id&&lastPage===page)return;lastSession=identityFields.session_id;lastPage=page;}
 push(name);schedule();if(pending.length>=20)void flushUsage();
 }catch{/* analytics must never interrupt a feature */}
}

// One record per document load; no cookies, localStorage, sessionStorage or persistent identifier.
let basicVisit:BasicVisit|undefined;
let basicStarted=false;
export function recordBasicVisit(){
 if(basicStarted)return;
 basicStarted=true;
 try{
  basicVisit={visit_id:crypto.randomUUID(),landing_page:usagePage(location.pathname),utm_source:source(),referrer_domain:referrer(),device:device()};
  const body=JSON.stringify(basicVisit);
  const send=()=>fetch('/api/analytics/visit',{method:'POST',headers:{'Content-Type':'application/json'},body,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true});
  void send().then(r=>{if(!r.ok&&r.status>=500)return send();}).catch(()=>{void send().catch(()=>{});});
 }catch{/* basic statistics must never interrupt the service */}
}
