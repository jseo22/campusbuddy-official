'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { deleteProfile, emptyProfile, interestOptions, loadProfile, parseProfile, profileFields, saveProfile, type Profile } from '@/lib/profile';
import './profile-editor.css';
export function ProfileEditor() {
 const [profile,setProfile]=useState<Profile>(emptyProfile),[ready,setReady]=useState(false),[blocked,setBlocked]=useState(false),[notice,setNotice]=useState(''),[errors,setErrors]=useState<Record<string,string>>({}),[revision,setRevision]=useState(0),[confirmDelete,setConfirmDelete]=useState(false);
 useEffect(()=>{try {const loaded=loadProfile(localStorage);setProfile(loaded.profile);setBlocked(!['empty','valid'].includes(loaded.status));if(!['empty','valid'].includes(loaded.status))setNotice('저장된 프로필이 손상되었거나 지원하지 않는 버전입니다. 원본은 보존했습니다. 삭제 후 다시 입력해 주세요.');}catch{setBlocked(true);setNotice('브라우저 저장소에 접근할 수 없습니다.');}setReady(true);},[]);
 function submit(e:FormEvent<HTMLFormElement>) {
  e.preventDefault();const form=new FormData(e.currentTarget);const parsed=parseProfile(Object.fromEntries(form),form.getAll('interests'));setErrors(parsed.errors);
  if(Object.keys(parsed.errors).length){setNotice('표시된 입력값을 확인해 주세요.');return;}
  try {saveProfile(localStorage,parsed.profile);window.dispatchEvent(new Event('campusbuddy:profile-change'));setProfile(parsed.profile);setNotice('프로필을 이 브라우저에 저장했어요.');}catch(e){setNotice(e instanceof Error?e.message:'저장하지 못했어요.');}
 }
 function remove(){try{deleteProfile(localStorage);window.dispatchEvent(new Event('campusbuddy:profile-change'));setProfile(emptyProfile());setRevision(n=>n+1);setBlocked(false);setErrors({});setConfirmDelete(false);setNotice('저장된 프로필을 삭제했어요. 플래너 일정은 유지됩니다.');}catch{setNotice('삭제하지 못했어요. 브라우저 저장소 설정을 확인해 주세요.');}}
 return <div className="profile-shell"><header><a href="/">← CampusBuddy</a></header><main><h1>내 프로필</h1><p>기본 정보만 입력해도 저장할 수 있어요. 모든 항목은 선택 사항입니다.</p><aside>이 브라우저의 localStorage에만 저장합니다. 장학 조건 확인에서 일부 조건을 비교하며 전체 신청 자격은 확정하지 않습니다. 검색 서버나 외부 AI로 자동 전송하지 않습니다. 공용 PC에서는 사용 후 삭제해 주세요.</aside><p role="status" aria-live="polite">{notice}</p>{ready&&<form key={revision} onSubmit={submit} noValidate>
 {(['basic','academic','additional'] as const).map((group,index)=>{
  const content=<div className="profile-grid">{profileFields.filter(f=>f.group===group).map(f=><label key={f.key}>{f.label}{f.options?<select name={f.key} aria-label={f.label} defaultValue={profile.values[f.key]===true?'예':profile.values[f.key]===false?'아니요':String(profile.values[f.key]??'')} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key]?f.key+'-error':undefined}><option value="">선택하지 않음</option>{f.options.map(v=><option key={v}>{v}</option>)}</select>:<input name={f.key} aria-label={f.label} type={f.min!==undefined?'number':f.format==='month'?'month':f.format==='date'?'date':'text'} step={f.integer?'1':'any'} defaultValue={String(profile.values[f.key]??'')} placeholder={f.format==='semester'?'예: 2026-2':''} maxLength={60} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key]?f.key+'-error':undefined}/ >}{errors[f.key]&&<span id={f.key+'-error'} role="alert">{errors[f.key]}</span>}</label>)}</div>;
  return index===0?<section key={group}><h2>기본 정보</h2><p>학적 상태·학년·소속은 기본 정보 기준 학기를 함께 적어 주세요. 현재 서비스는 신촌·국제 학부 자료를 지원합니다.</p>{content}</section>:<details key={group}><summary>{index===1?'학업 정보 (선택)':'추가 확인 정보 (선택·민감 정보 포함)'}</summary><p>{index===1?'직전 학기와 누적 평점을 구분하고 각 만점 및 대상 학기를 입력해 주세요. 값이 없으면 미확인으로 저장하며 평점 환산은 하지 않습니다.':'특정 공고에 필요한 정보만 선택적으로 입력하세요. 2027년 새 지원구간을 종전 숫자 구간으로 환산하지 않습니다. 세부 출생 이력이나 증빙은 수집하지 않습니다.'}</p>{content}</details>;
 })}
 <section><h2>관심 행정 분야</h2><div className="profile-interests">{interestOptions.map(i=><label key={i}><input type="checkbox" name="interests" value={i} defaultChecked={profile.interests.includes(i)}/>{i}</label>)}</div></section>
 <button type="submit" disabled={blocked}>프로필 저장</button></form>}
 <section><h2>프로필 삭제</h2>{confirmDelete?<><p>이 브라우저에 저장한 학사 정보를 모두 삭제할까요?</p><button onClick={remove}>삭제 확인</button> <button onClick={()=>setConfirmDelete(false)}>취소</button></>:<button onClick={()=>setConfirmDelete(true)}>전체 프로필 삭제</button>}</section></main></div>;
}
