// This module has no network dependencies. Profile values stay on this device.
export const PROFILE_KEY = 'campusbuddy.official.profile.v1';
export type Field = { key: string; label: string; group: 'basic' | 'academic' | 'additional'; options?: string[]; min?: number; max?: number; integer?: boolean; format?: 'semester' | 'month' | 'date' };
const period = (key: string, label: string, group: Field['group']): Field => ({key, label, group, format:'semester'});
export const profileFields: Field[] = [
 {key:'campus',label:'캠퍼스',group:'basic',options:['신촌','국제','미래']},
 {key:'degreeLevel',label:'학위 구분',group:'basic',options:['학부','대학원']},
 period('referenceSemester','기본 정보 기준 학기','basic'),
 {key:'enrollmentStatus',label:'학적 상태',group:'basic',options:['재학','휴학','수료','입학예정','졸업예정']},
 {key:'yearLevel',label:'학년',group:'basic',min:1,max:6,integer:true},
 {key:'college',label:'소속 단과대학',group:'basic'},
 {key:'major',label:'학과·전공 (선택, 자동 비교에 사용하지 않음)',group:'basic'},
 ...['semesterGpa','cumulativeGpa'].flatMap(key => [
  {key,label:key==='semesterGpa'?'직전 학기 평점':'누적 평점',group:'academic' as const,min:0,max:4.5},
  {key:key+'Scale',label:(key==='semesterGpa'?'직전 학기':'누적')+' 평점 만점',group:'academic' as const,options:['4.0','4.3','4.5']},
  period(key+'Semester',key==='semesterGpa'?'평점 대상 학기':'누적 평점 집계 종료 학기','academic')]),
 ...[['semesterCredits','직전 학기 이수 학점'],['plannedSemesterCredits','수강 예정 학점'],['semesterPercentile','직전 학기 백분위']].flatMap(([key,label])=>[
  {key,label,group:'academic' as const,min:0,max:key==='semesterPercentile'?100:40},period(key+'Semester',label+' 대상 학기','academic')]),
 {key:'expectedGraduationMonth',label:'졸업 예정 연월',group:'additional',format:'month'},
 {key:'financialAidBracket',label:'학자금 지원구간 (종전 숫자 체계 0–10)',group:'additional',min:0,max:10,integer:true},
 period('financialAidBracketSemester','지원구간 적용 학기','additional'),
 {key:'economicSupportCategory',label:'경제적 지원 유형',group:'additional',options:['기초생활수급자','차상위복지급여수급자','해당없음']},
 ...[['nationalWorkApplied','국가근로 선행 신청 여부'],['receivedWorkInvitation','학생지원팀 신청 안내 수신 여부'],['specialProgramTargetConfirmed','특수 장학사업 대상 확인 여부 (민감 정보, 선택)']].map(([key,label])=>({key,label,group:'additional' as const,options:['예','아니요']})),
 period('nationalWorkAppliedSemester','국가근로 신청 대상 학기','additional'),
 {key:'workCampusAvailability',label:'근로 가능 캠퍼스',group:'additional',options:['신촌','국제','신촌·국제']},
 {key:'ageOnReferenceDate',label:'기준일 만 나이 (생년월일 수집 안 함)',group:'additional',min:0,max:120,integer:true},
 {key:'ageReferenceDate',label:'만 나이 기준일',group:'additional',format:'date'},
];
export const interestOptions = ['휴학·복학','장학금','학사 일정','수강신청','졸업','전공 신청','등록금'];
export type Profile = { values: Record<string, string | number | boolean | null>; interests: string[] };
export type SavedProfile = { schemaVersion: 1; updatedAt: string; profile: Profile };
export const emptyProfile = (): Profile => ({values:Object.fromEntries(profileFields.map(f=>[f.key,null])),interests:[]});
export function parseProfile(input: Record<string, unknown>, interests: unknown = []) {
 const profile=emptyProfile(), errors: Record<string,string>={};
 for (const f of profileFields) {
  const raw=input[f.key]; if(raw===null || raw===undefined || raw==='') continue;
  if(!['string','number','boolean'].includes(typeof raw)){errors[f.key]='입력 형식을 확인해 주세요.';continue;}
  const s=String(raw).trim(); if(!s) continue;
  if(f.options) {
   const v=typeof raw==='boolean'?(raw?'예':'아니요'):s;
   if(!f.options.includes(v)) errors[f.key]='목록에서 선택해 주세요.';
   else profile.values[f.key]=v==='예'?true:v==='아니요'?false:v;
  } else if(f.min!==undefined) {
   const n=Number(s); if(!Number.isFinite(n)||n<f.min||n>f.max!||(f.integer&&!Number.isInteger(n))) errors[f.key]=`${f.min}–${f.max} 범위${f.integer?'의 정수':''}로 입력해 주세요.`;
   else profile.values[f.key]=n;
  } else {
   const valid=f.format==='semester'?/^20\d{2}-(1|2|여름|겨울)$/.test(s):f.format==='month'?/^20\d{2}-(0[1-9]|1[0-2])$/.test(s):f.format==='date'?/^20\d{2}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s:s.length<=60;
   if(!valid) errors[f.key]='형식 또는 입력 길이를 확인해 주세요.'; else profile.values[f.key]=s;
  }
 }
 for(const key of ['semesterGpa','cumulativeGpa']) {
  const v=profile.values[key], scale=profile.values[key+'Scale'];
  if(typeof v==='number' && scale!==null && v>Number(scale)) errors[key]='평점은 선택한 만점을 초과할 수 없습니다.';
 }
 if(!Array.isArray(interests)||interests.some(i=>!interestOptions.includes(i))) errors.interests='관심 분야를 확인해 주세요.';
 else profile.interests=[...new Set(interests)];
 return {profile,errors};
}
export type ProfileStorage = Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export function loadProfile(storage: ProfileStorage): {status:'empty'|'valid'|'corrupt'|'unsupported'|'unavailable';profile:Profile} {
 try {
  const raw=storage.getItem(PROFILE_KEY); if(raw===null) return {status:'empty',profile:emptyProfile()};
  if(raw.length>30000) return {status:'corrupt',profile:emptyProfile()};
  const data=JSON.parse(raw); if(!data||typeof data!=='object') throw Error();
  if(data.schemaVersion!==1) return {status:'unsupported',profile:emptyProfile()};
  if(!data.profile?.values||typeof data.profile.values!=='object'||Array.isArray(data.profile.values)||!Array.isArray(data.profile.interests)||typeof data.updatedAt!=='string'||Number.isNaN(Date.parse(data.updatedAt))) throw Error();
  if(Object.keys(data.profile.values).some(k=>!profileFields.some(f=>f.key===k))) throw Error();
  const parsed=parseProfile(data.profile.values,data.profile.interests);
  if(Object.keys(parsed.errors).length) throw Error();
  return {status:'valid',profile:parsed.profile};
 } catch {return {status:'corrupt',profile:emptyProfile()};}
}
export function saveProfile(storage:ProfileStorage, profile:Profile) {
 const parsed=parseProfile(profile.values,profile.interests); if(Object.keys(parsed.errors).length) throw Error('입력값을 확인해 주세요.');
 const previous=loadProfile(storage); if(previous.status==='corrupt'||previous.status==='unsupported') throw Error('기존 데이터를 먼저 삭제해 주세요.');
 const saved:SavedProfile={schemaVersion:1,updatedAt:new Date().toISOString(),profile:parsed.profile};
 storage.setItem(PROFILE_KEY,JSON.stringify(saved)); return saved;
}
export function deleteProfile(storage:ProfileStorage) { storage.removeItem(PROFILE_KEY); }
