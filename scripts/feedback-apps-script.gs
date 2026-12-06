// Deploy as a NEW Apps Script web app. Configure Script Properties, never browser code:
// FEEDBACK_SPREADSHEET_ID, FEEDBACK_SHARED_SECRET (a new random server-only secret).
function doPost(e) {
  const json = value => ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
  const props = PropertiesService.getScriptProperties();
  let lock;
  try {
    if (!e || !e.postData || e.postData.contents.length > 16000) return json({ok:false});
    const payload = JSON.parse(e.postData.contents);
    if (!props.getProperty('FEEDBACK_SHARED_SECRET') || payload.secret !== props.getProperty('FEEDBACK_SHARED_SECRET')) return json({ok:false});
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
