'use client';
import {FeatureIcon} from './feature-icon';
import {BuddyGrowth} from './buddy-growth';
import {OfficialEvents} from './official-events';
export function HomeServices(){return <><section className="shortcut-grid" aria-label="바로가기"><a href="/scholarships"><FeatureIcon kind="scholarship"/><div><strong>나의 장학금 →</strong><span>내 정보로 조건을 확인해요</span></div></a><a href="/planner"><FeatureIcon kind="planner"/><div><strong>나의 플래너 →</strong><span>학교 일정과 할 일을 한곳에</span></div></a></section><div className="home-dashboard"><OfficialEvents compact/><BuddyGrowth/></div></>;}
