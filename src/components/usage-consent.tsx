'use client';
import {useEffect,useSyncExternalStore} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {chooseUsageConsent,flushUsage,recordUsage,recordBasicVisit,subscribeUsageConsent,usageConsent} from '@/lib/usage-client';
import './usage-consent.css';
export function UsageConsent(){
 const consent=useSyncExternalStore(subscribeUsageConsent,usageConsent,()=> 'unset');
 const path=usePathname();
 useEffect(()=>{recordBasicVisit();},[]);
 useEffect(()=>{recordUsage('page_view');},[path,consent]);
 useEffect(()=>{if(path==='/buddy')recordUsage('buddy_view');},[path]);
 useEffect(()=>{
  const click=(e:MouseEvent)=>{if(!(e.target instanceof Element))return;const a=e.target.closest('a[href]');if(!a)return;try{const h=new URL(a.getAttribute('href')??'',location.origin).hostname;if(h==='yonsei.ac.kr'||h.endsWith('.yonsei.ac.kr'))recordUsage('source_click');}catch{/* ignore */}};
  const hide=()=>{void flushUsage();};
  const flush=()=>{if(document.visibilityState==='hidden')hide();};
  document.addEventListener('click',click);document.addEventListener('visibilitychange',flush);window.addEventListener('pagehide',hide);
  return()=>{document.removeEventListener('click',click);document.removeEventListener('visibilitychange',flush);window.removeEventListener('pagehide',hide);};
 },[]);
 return <footer className="service-footer"><aside className="usage-settings" aria-label="개인정보 및 이용 분석">
  <nav className="policy-links" aria-label="서비스 안내"><Link href="/privacy">개인정보 처리방침</Link><Link href="/contact">서비스 문의</Link></nav>
  <p>기본 방문 정보는 서비스 개선을 위해 기록돼요. 상세 기능 이용 분석은 선택 사항이에요.</p>
  <details><summary>개인정보 및 이용 분석 설정</summary>
   <p>서비스 개선을 위해 접속 시 방문 시간, 최초 접속 페이지, 제한된 유입 채널과 기기 유형을 기록해요. 방문마다 새로 생성하는 중복 방지 번호만 사용하며, 기본 방문 기록에는 지속적인 브라우저 ID, IP 주소 또는 기능 이용 기록을 저장하지 않아요.</p>
   <p>선택적으로 상세 분석에 동의하면 무작위 브라우저·세션 ID, 방문 시간, 페이지, 유입 채널, 기기 유형, 기능 이용 기록을 Google Sheets에 저장해요. 이름, 학번, 학점, 상담 및 설문 내용은 분석에 포함하지 않아요. 동의하지 않아도 모든 기능을 이용할 수 있어요.</p>
   <p>기록은 서비스 개선에 필요한 기간 동안 비공개로 관리해요. 상세 분석은 언제든 철회할 수 있어요. 철회하면 이후 상세 수집을 중단하며 이전 기록은 자동 삭제되지 않아요. 기본 방문 기록은 계속 수집돼요.</p>
   <p>현재 상세 분석: {consent==='allowed'?'동의함':'수집 안 함'}</p>
   <div className="usage-actions"><button type="button" onClick={()=>chooseUsageConsent(true)}>상세 분석 동의</button><button type="button" onClick={()=>chooseUsageConsent(false)}>동의하지 않음 / 철회</button></div>
  </details>
 </aside>
 <div className="service-footer-branding"><Link className="footer-brand" href="/">🧸 캠퍼스 버디</Link><p>연세대학교 공식 서비스는 아닙니다.</p></div>
 </footer>;
}
