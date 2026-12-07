'use client';
import Link from "next/link";
import {usePathname} from 'next/navigation';
import {FeatureIcon} from './feature-icon';
export function ServiceNav(){
 const path=usePathname();
 const links=[{url:'/scholarships',label:'나의 장학금',kind:'scholarship'},{url:'/planner',label:'나의 플래너',kind:'planner'},{url:'/profile',label:'내 프로필',kind:'profile'}] as const;
 return <header className="service-header"><div className="service-nav"><Link className="brand" href="/" aria-label="캠퍼스 버디 홈"><span className="brand-icon" aria-hidden="true">🧸</span>캠퍼스 버디<span className="release-beta">BETA</span></Link><nav aria-label="주 메뉴">{links.map(({url,label,kind})=><a key={url} href={url} aria-current={(url===path||(url==='/planner'&&path==='/calendar'))?'page':undefined}><span className="nav-content"><FeatureIcon kind={kind}/><span>{label}</span></span></a>)}</nav><a className="feedback-nav" href="/feedback"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M21 11.5a8 8 0 0 1-8 8H7l-4 3v-7a8 8 0 1 1 18-4Z"/><path d="M8 10h8m-8 4h5"/></svg> 의견 남겨주세요</a></div></header>;
}
