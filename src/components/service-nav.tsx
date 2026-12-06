'use client';
import {usePathname} from 'next/navigation';
export function ServiceNav(){
 const path=usePathname();
 const links=[['/','홈'],['/scholarships','나의 장학금'],['/planner','나의 플래너'],['/profile','내 프로필']];
 return <header className="service-nav"><a className="brand" href="/" aria-label="캠퍼스 버디 홈"><span className="brand-icon" aria-hidden="true">🧸</span>캠퍼스 버디</a><nav aria-label="주 메뉴">{links.map(([url,label])=><a key={url} href={url} aria-current={(url===path||(url==='/planner'&&path==='/calendar'))?'page':undefined}>{label}</a>)}</nav><a className="feedback-nav" href="/feedback"><span aria-hidden="true">✉</span> 의견 남겨주세요</a></header>;
}
