'use client';
import {usePathname} from 'next/navigation';
export function ServiceNav(){
 const path=usePathname();
 const links=[['/','홈·행정 상담'],['/#topics-heading','7개 행정 분야'],['/scholarships','장학 조건'],['/calendar','공식 학사 일정'],['/planner','내 플래너'],['/profile','내 프로필']];
 return <header className="service-nav"><a className="brand" href="/" aria-label="CampusBuddy 홈"><span className="brand-icon">b<span>✦</span></span>CampusBuddy<span className="beta">베타</span></a><nav aria-label="주 메뉴">{links.map(([url,label])=><a key={url} href={url} aria-current={url===path?'page':undefined}>{label}</a>)}</nav></header>;
}
