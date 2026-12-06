'use client';
import {BuddyGrowth} from './buddy-growth';
import {OfficialEvents} from './official-events';
export function HomeServices(){return <><BuddyGrowth/><section className="shortcut-grid" aria-label="바로가기"><a href="/scholarships"><strong>나의 장학금 →</strong><span>내 정보로 조건을 확인해요</span></a><a href="/planner"><strong>나의 플래너 →</strong><span>학교 일정과 할 일을 한곳에</span></a></section><OfficialEvents compact/></>;}
