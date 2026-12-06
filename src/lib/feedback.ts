export const feedbackQuestions=[['searchSatisfaction','학교 행정 정보를 찾는 데 도움이 되었나요?'],['scholarshipSatisfaction','장학금 조건 확인 기능이 유용했나요?'],['plannerSatisfaction','준비 목록 및 플래너 기능이 유용했나요?'],['safetyConfidence','중요한 행정 일정이나 신청 기회를 놓칠 불안이 줄어들 것 같나요?'],['growthMotivation','준비 완료와 버디 성장이 대학생활 관리에 동기부여가 되나요?'],['reuseIntention','준비 상태와 버디 성장을 확인하러 다시 방문하고 싶나요?']] as const;
export const preferredFeatures=['행정 정보 검색 및 상담','장학금 조건 확인','공식 학사 일정 확인','신청 준비 목록 및 플래너'] as const;
export type Rating=1|2|3|4|5|'not_used'|null;
export type Feedback={feedbackId:string;searchSatisfaction:Rating;scholarshipSatisfaction:Rating;plannerSatisfaction:Rating;reuseIntention:Rating;surveyVersion?:2;safetyConfidence?:Rating;growthMotivation?:Rating;preferredFeatures:string[];freeText:string};
export function emptyFeedback(feedbackId:string):Feedback{return {feedbackId,searchSatisfaction:null,scholarshipSatisfaction:null,plannerSatisfaction:null,reuseIntention:null,preferredFeatures:[],freeText:''};}
export function parseFeedback(input:unknown):Feedback{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('응답 내용을 확인해 주세요.');
 const r=input as Record<string,unknown>,keys=['feedbackId',...feedbackQuestions.map(([key])=>key),'preferredFeatures','freeText','surveyVersion'];
 if(Object.keys(r).some(k=>!keys.includes(k)))throw Error('설문 응답만 보낼 수 있어요.');
 if(typeof r.feedbackId!=='string'||!/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(r.feedbackId))throw Error('제출을 다시 시작해 주세요.');
 if(r.surveyVersion!==undefined&&r.surveyVersion!==2)throw Error('설문 버전을 확인해 주세요.');
 for(const [key] of feedbackQuestions){const value=r[key];if(['safetyConfidence','growthMotivation'].includes(key)&&value===undefined)continue;if(value!==null&&!(typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=5)&&!((key!=='reuseIntention'||r.surveyVersion===2)&&value==='not_used'))throw Error('문항의 응답을 확인해 주세요.');}
 if(!Array.isArray(r.preferredFeatures)||r.preferredFeatures.length>4||new Set(r.preferredFeatures).size!==r.preferredFeatures.length||r.preferredFeatures.some(v=>typeof v!=='string'||!(preferredFeatures as readonly string[]).includes(v)))throw Error('선택한 기능을 확인해 주세요.');
 if(typeof r.freeText!=='string'||r.freeText.length>1500||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(r.freeText))throw Error('의견은 1,500자 이내로 작성해 주세요.');
 if(feedbackQuestions.every(([key])=>r[key]===null||r[key]===undefined)&&!r.preferredFeatures.length&&!r.freeText.trim())throw Error('답변이나 의견을 하나 이상 남겨주세요.');
 return {...r,freeText:r.freeText.trim()} as Feedback;
}
// Text export must remain literal even if pasted into a spreadsheet.
export function spreadsheetText(value:string){return /^[\s\uFEFF]*[=+\-@]/.test(value)?"'"+value:value;}
