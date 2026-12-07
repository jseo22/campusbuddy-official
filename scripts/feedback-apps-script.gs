// Deploy as a NEW Apps Script web app. Configure Script Properties, never browser code:
// FEEDBACK_SPREADSHEET_ID, FEEDBACK_SHARED_SECRET (a new random server-only secret).
function doPost(e) {
  const json = value => ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
  const props = PropertiesService.getScriptProperties();
  let lock;
  try {
    if (!e || !e.postData || e.postData.contents.length > 30000) return json({ok:false});
    const payload = JSON.parse(e.postData.contents);
    if (!props.getProperty('FEEDBACK_SHARED_SECRET') || payload.secret !== props.getProperty('FEEDBACK_SHARED_SECRET')) return json({ok:false});
    if (payload.kind === 'visit') return json(storeBasicVisit(payload, props));
    if (payload.kind === 'analytics') return json(storeUsage(payload, props));
    const r = payload.record;
    const legacy = ['feedbackId','submittedAt','searchSatisfaction','scholarshipSatisfaction','plannerSatisfaction','reuseIntention','preferredFeatures','freeText','isTest'];
    const columns = [...legacy,'surveyVersion','safetyConfidence','growthMotivation'];
    if (!r || Object.keys(r).some(k => !columns.includes(k)) || legacy.some(k => !(k in r))) return json({ok:false});
    if(r.surveyVersion!==undefined && r.surveyVersion!==2)return json({ok:false});
    if (!/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(r.feedbackId) || !Number.isFinite(Date.parse(r.submittedAt)) || typeof r.isTest !== 'boolean') return json({ok:false});
    for (const key of columns.slice(2,6)) {
      const value=r[key]; if (value !== null && !(Number.isInteger(value) && value>=1 && value<=5) && !((key!=='reuseIntention'||r.surveyVersion===2) && value==='not_used')) return json({ok:false});
    }
    for(const key of ['safetyConfidence','growthMotivation']){const value=r[key];if(value!==undefined&&value!==null&&value!=='not_used'&&!(Number.isInteger(value)&&value>=1&&value<=5))return json({ok:false});}
    const features=['행정 정보 검색 및 상담','장학금 조건 확인','공식 학사 일정 확인','신청 준비 목록 및 플래너'];
    if (!Array.isArray(r.preferredFeatures) || r.preferredFeatures.length>4 || new Set(r.preferredFeatures).size!==r.preferredFeatures.length || r.preferredFeatures.some(f=>!features.includes(f)) || typeof r.freeText!=='string' || r.freeText.length>1501) return json({ok:false});
    if ([...columns.slice(2,6),'safetyConfidence','growthMotivation'].every(k=>r[k]==null) && !r.preferredFeatures.length && !r.freeText.trim()) return json({ok:false});
    lock=LockService.getScriptLock();lock.waitLock(10000);
    const book=SpreadsheetApp.openById(props.getProperty('FEEDBACK_SPREADSHEET_ID'));
    const name=r.isTest?'feedback_test':'feedback_live';
    const sheet=book.getSheetByName(name)||book.insertSheet(name);
    if (!sheet.getLastRow()) sheet.appendRow(columns);
    else {const head=sheet.getRange(1,1,1,Math.max(sheet.getLastColumn(),columns.length)).getValues()[0];if(legacy.some((key,i)=>head[i]!==key))return json({ok:false});if(head.slice(9,12).every(v=>!v))sheet.getRange(1,10,1,3).setValues([columns.slice(9)]);else if(columns.some((key,i)=>head[i]!==key))return json({ok:false});}
    const safe = value => typeof value==='string' && /^[\s\uFEFF]*[=+\-@]/.test(value) ? "'"+value : value;
    const values=columns.map(k=>r[k]==null?'':k==='preferredFeatures'?JSON.stringify(r[k]):safe(r[k]));
    // A retry with the same ID must not produce a second row or silently change content.
    const found=sheet.getRange(1,1,sheet.getLastRow(),1).createTextFinder(r.feedbackId).matchEntireCell(true).findNext();
    if(found){const old=sheet.getRange(found.getRow(),1,1,columns.length).getValues()[0];if(values.some((v,i)=>i!==1&&String(old[i]).replace(/^'/,'')!==String(v).replace(/^'/,'')))return json({ok:false});return json({ok:true,feedbackId:r.feedbackId,submittedAt:String(old[1])});}
    sheet.getRange(sheet.getLastRow()+1,1,1,columns.length).setNumberFormat('@').setValues([values]);
    SpreadsheetApp.flush();
    return json({ok:true,feedbackId:r.feedbackId,submittedAt:r.submittedAt});
  } catch (_) { return json({ok:false}); }
  finally { if(lock && lock.hasLock())lock.releaseLock(); }
}

// Fixed sheet names; independent from feedback. Never accept user-provided sheet names.
function storeUsage(payload, props) {
 const keys=['event_id','visitor_id','session_id','time_stamp','event_name','page','utm_source','referrer_domain','device','is_returning'];
 const names=['session_start','page_view','chat_submit','chat_followup','chat_response','chat_error','chat_clarification','source_click','browser_ai_activate','browser_ai_ready','browser_ai_error','profile_save','scholarship_details','eligibility_check','calendar_filter','preparation_view','planner_add','planner_complete','planner_delete','buddy_view','goal_set','share_success','feedback_submit'],pages=['/','/profile','/scholarships','/planner','/calendar','/buddy','/share','/feedback','/ai-test','other'],sources=['direct','club_kakao','kakao','everytime','instagram','email','qr','friends','class','other'],refs=['direct','internal','kakao','everytime','instagram','google','naver','other'],devices=['mobile','desktop','tablet','other'];
 const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
 const events=payload.events,seen=new Set();
 if(typeof payload.isTest!=='boolean'||!Array.isArray(events)||events.length<1||events.length>25)return {ok:false};
 for(const e of events){if(!e||typeof e!=='object'||Object.keys(e).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(e,k))||!uuid(e.event_id)||!uuid(e.visitor_id)||!uuid(e.session_id)||seen.has(e.event_id)||typeof e.time_stamp!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(e.time_stamp)||!Number.isFinite(Date.parse(e.time_stamp))||Math.abs(Date.now()-Date.parse(e.time_stamp))>86400000||!names.includes(e.event_name)||!pages.includes(e.page)||!sources.includes(e.utm_source)||!refs.includes(e.referrer_domain)||!devices.includes(e.device)||typeof e.is_returning!=='boolean'||e.visitor_id!==events[0].visitor_id)return {ok:false};seen.add(e.event_id);}
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  const book=SpreadsheetApp.openById(props.getProperty('FEEDBACK_SPREADSHEET_ID'));
  const suffix=payload.isTest?'_test':'';
  const get=(name,columns)=>{const sheet=book.getSheetByName(name)||book.insertSheet(name);if(!sheet.getLastRow())sheet.appendRow(columns);else if(sheet.getLastColumn()!==columns.length||sheet.getRange(1,1,1,columns.length).getValues()[0].some((v,i)=>v!==columns[i]))throw Error('Unexpected headers');return sheet;};
  const eventSheet=get('events'+suffix,keys);
  const eventIds=new Set(eventSheet.getLastRow()>1?eventSheet.getRange(2,1,eventSheet.getLastRow()-1,1).getValues().map(r=>String(r[0])):[]),eventRows=[];
  for(const e of events){if(!eventIds.has(e.event_id)){eventRows.push(keys.map(k=>e[k]));eventIds.add(e.event_id);}}
  if(eventRows.length)eventSheet.getRange(eventSheet.getLastRow()+1,1,eventRows.length,keys.length).setNumberFormat('@').setValues(eventRows);
  SpreadsheetApp.flush();return {ok:true,accepted:events.length};
 }finally{if(lock.hasLock())lock.releaseLock();}
}

// Preserve existing visitor tabs and historical rows. The first column is the legacy
// session_id header; for new basic visits it holds only a one-time visit token.
function storeBasicVisit(payload,props){
 const v=payload.visit,fields=['visit_id','landing_page','utm_source','referrer_domain','device'];
 const pages=['/','/profile','/scholarships','/planner','/calendar','/buddy','/share','/feedback','/ai-test','other'],sources=['direct','club_kakao','kakao','everytime','instagram','email','qr','friends','class','other'],refs=['direct','internal','kakao','everytime','instagram','google','naver','other'],devices=['mobile','desktop','tablet','other'];
 if(typeof payload.isTest!=='boolean'||!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(v,k))||typeof v.visit_id!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v.visit_id)||!pages.includes(v.landing_page)||!sources.includes(v.utm_source)||!refs.includes(v.referrer_domain)||!devices.includes(v.device))return {ok:false};
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  const book=SpreadsheetApp.openById(props.getProperty('FEEDBACK_SPREADSHEET_ID'));
  const name=payload.isTest?'visitors_test':'visitors';
  const sheet=book.getSheetByName(name)||book.insertSheet(name);
  const columns=['session_id','visitor_id','time_stamp','landing_page','utm_source','referrer_domain','device','is_returning'];
  if(!sheet.getLastRow())sheet.appendRow(columns);
  else if(sheet.getLastColumn()!==columns.length||sheet.getRange(1,1,1,columns.length).getValues()[0].some((x,i)=>x!==columns[i]))return {ok:false};
  const found=sheet.getRange(1,1,sheet.getLastRow(),1).createTextFinder(v.visit_id).matchEntireCell(true).findNext();
  if(!found)sheet.getRange(sheet.getLastRow()+1,1,1,columns.length).setNumberFormat('@').setValues([[v.visit_id,'',new Date().toISOString(),v.landing_page,v.utm_source,v.referrer_domain,v.device,'']]);
  SpreadsheetApp.flush();return {ok:true,accepted:1};
 }finally{if(lock.hasLock())lock.releaseLock();}
}
