'use client';
import {recordUsage} from '@/lib/usage-client';
import {FeatureIcon} from './feature-icon';
import { useEffect, useState, type FormEvent } from 'react';
import { deleteProfile, emptyProfile, interestOptions, loadProfile, parseProfile, profileFields, saveProfile, type Profile } from '@/lib/profile';

import {trackProfile} from '@/lib/engagement';
import {readTasks} from '@/lib/planner-store';
import {studentFieldLabel} from '@/lib/student-presentation';
export function ProfileEditor() {
 const [profile,setProfile]=useState<Profile>(emptyProfile),[ready,setReady]=useState(false),[blocked,setBlocked]=useState(false),[notice,setNotice]=useState(''),[errors,setErrors]=useState<Record<string,string>>({}),[revision,setRevision]=useState(0),[confirmDelete,setConfirmDelete]=useState(false);
 // Browser storage is unavailable during SSR; initialize after mounting.
 // eslint-disable-next-line react-hooks/set-state-in-effect
 useEffect(()=>{try {const loaded=loadProfile(localStorage);setProfile(loaded.profile);setBlocked(!['empty','valid'].includes(loaded.status));if(!['empty','valid'].includes(loaded.status))setNotice('저장한 정보를 읽을 수 없어요. 기존 정보는 유지했어요. 다시 입력하려면 프로필을 삭제해 주세요.');}catch{setBlocked(true);setNotice('브라우저 저장소에 접근할 수 없습니다.');}setReady(true);},[]);
 function submit(e:FormEvent<HTMLFormElement>) {
  e.preventDefault();const form=new FormData(e.currentTarget);const parsed=parseProfile(Object.fromEntries(form),form.getAll('interests'));setErrors(parsed.errors);
  if(Object.keys(parsed.errors).length){setNotice('표시된 입력값을 확인해 주세요.');return;}
  try {const before=loadProfile(localStorage).profile;saveProfile(localStorage,parsed.profile);trackProfile(localStorage,readTasks(localStorage).tasks,before,parsed.profile);window.dispatchEvent(new Event('campusbuddy:profile-change'));setProfile(parsed.profile);setNotice('프로필을 이 브라우저에 저장했어요.');recordUsage('profile_save');}catch(e){setNotice(e instanceof Error?e.message:'저장하지 못했어요.');}
 }
 function remove(){try{deleteProfile(localStorage);window.dispatchEvent(new Event('campusbuddy:profile-change'));setProfile(emptyProfile());setRevision(n=>n+1);setBlocked(false);setErrors({});setConfirmDelete(false);setNotice('저장된 프로필을 삭제했어요. 플래너 일정은 유지됩니다.');}catch{setNotice('삭제하지 못했어요. 브라우저 저장소 설정을 확인해 주세요.');}}
 return <div className="profile-shell"><main><h1 className="feature-title"><FeatureIcon kind="profile"/>내 프로필</h1><a href="/buddy" className="text-button">나의 버디·성장 기록 →</a><p>필요한 정보만 입력해 주세요.</p><div className="profile-overview"><FeatureIcon kind="profile"/><div><strong>{profile.values.major||'나의 학교생활 정보'}</strong><p>{[profile.values.campus,profile.values.yearLevel?profile.values.yearLevel+'학년':null,profile.values.enrollmentStatus].filter(Boolean).join(' · ')||'필요한 정보만 선택해서 저장해 보세요.'}</p></div></div><aside>입력한 정보는 이 기기에만 저장돼요. 검색 서버나 외부 AI로 보내지 않으며, 언제든 삭제할 수 있어요.</aside><p role="status" aria-live="polite">{notice}</p>{ready&&<form key={revision} onSubmit={submit} noValidate>
 {(['basic','academic','additional'] as const).map((group,index)=>{
  const content=<div className="profile-grid">{profileFields.filter(f=>group==='basic'?['campus','major','yearLevel','enrollmentStatus'].includes(f.key):group==='academic'?f.group==='academic'||(f.group==='basic'&&!['campus','major','yearLevel','enrollmentStatus'].includes(f.key)):f.group===group).map(f=><label key={f.key}>{studentFieldLabel(f.key)}{f.options?<select name={f.key} aria-label={studentFieldLabel(f.key)} defaultValue={profile.values[f.key]===true?'예':profile.values[f.key]===false?'아니요':String(profile.values[f.key]??'')} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key]?f.key+'-error':undefined}><option value="">선택하지 않음</option>{f.options.map(v=><option key={v}>{v}</option>)}</select>:<input name={f.key} aria-label={studentFieldLabel(f.key)} type={f.min!==undefined?'number':f.format==='month'?'month':f.format==='date'?'date':'text'} step={f.integer?'1':'any'} defaultValue={String(profile.values[f.key]??'')} list={f.format==='semester'?'semester-options':undefined} placeholder={f.format==='semester'?'학기 선택 또는 입력':''} maxLength={60} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key]?f.key+'-error':undefined}/ >}{errors[f.key]&&<span id={f.key+'-error'} role="alert">{errors[f.key]}</span>}</label>)}</div>;
  return index===0?<section key={group}><h2>기본 정보</h2>{content}</section>:<details key={group}><summary>{index===1?'학업 정보 (선택)':'추가 확인 정보 (선택·민감 정보 포함)'}</summary><p>{index===1?'직전 학기와 누적 평점을 구분하고 각 만점 및 대상 학기를 입력해 주세요. 평점 만점과 기준 학기도 함께 선택해 주세요.':'특정 공고에 필요한 정보만 선택적으로 입력하세요. 지원구간은 해당 학기의 안내와 같은 기준으로 입력해 주세요.'}</p>{content}</details>;
 })}
 <details><summary>관심 분야</summary><div className="profile-interests">{interestOptions.map(i=><label key={i}><input type="checkbox" name="interests" value={i} defaultChecked={profile.interests.includes(i)}/>{i}</label>)}</div></details>
 <datalist id="semester-options">{["2026-1","2026-2","2027-1","2027-2"].map(s=><option key={s} value={s}/>)}</datalist><button type="submit" disabled={blocked}>프로필 저장</button></form>}
 <section><h2>프로필 삭제</h2>{confirmDelete?<><p>이 브라우저에 저장한 학사 정보를 모두 삭제할까요?</p><button onClick={remove}>삭제 확인</button> <button onClick={()=>setConfirmDelete(false)}>취소</button></>:<button onClick={()=>setConfirmDelete(true)}>전체 프로필 삭제</button>}</section></main></div>;
}
