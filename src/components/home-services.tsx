'use client';
import {FeatureIcon} from './feature-icon';
import {BuddyGrowth} from './buddy-growth';
import {OfficialEvents} from './official-events';
export function HomeServices(){return <><section className="shortcut-grid" aria-label="바로가기"><a href="/scholarships"><FeatureIcon kind="scholarship"/><div><strong>나의 장학금 →</strong><span>내 정보로 조건을 확인해요</span></div></a><a href="/planner"><FeatureIcon kind="planner"/><div><strong>나의 플래너 →</strong><span>학교 일정과 할 일을 한곳에</span></div></a></section><div className="home-dashboard"><OfficialEvents compact/><aside className="home-sidebar" aria-label="버디와 서비스 개선"><BuddyGrowth/><section className="buddy-growth"><span aria-hidden="true">💌</span><div><h2>버디는 여러분과 함께 성장해요.</h2><p>더 편리한 대학생활을 위해 여러분의 소중한 의견을 들려주세요!</p></div><a className="primary" href="/feedback">의견 남기기</a></section></aside></div></>;}
