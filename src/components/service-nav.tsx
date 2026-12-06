'use client';
import {usePathname} from 'next/navigation';
export function ServiceNav(){
 const path=usePathname();
 const links=[['/','홈'],['/scholarships','나의 장학금'],['/planner','나의 플래너'],['/profile','내 프로필']];
 return <header className="service-nav"><a className="brand" href="/" aria-label="CampusBuddy 홈"><span className="brand-icon">b<span>✦</span></span>CampusBuddy<span className="beta">베타</span></a><nav aria-label="주 메뉴">{links.map(([url,label])=><a key={url} href={url} aria-current={(url===path||(url==='/planner'&&path==='/calendar'))?'page':undefined}>{label}</a>)}</nav></header>;
}
