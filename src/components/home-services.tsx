'use client';
import {useProfileInterests} from './use-profile-interests';
import {OfficialEvents} from './official-events';
export function HomeServices(){
 const {registered,interests}=useProfileInterests();
 return <><section className="service-shortcuts" aria-label="CampusBuddy 주요 기능"><div><h2>내 정보 확인부터 준비 일정까지</h2><p>{registered?'프로필이 등록되어 있어요. '+(interests.length?'관심 주제를 먼저 보여드려요.':'필요할 때 선택 정보를 추가해 보세요.'):'프로필 없이도 공식 검색과 일정 조회를 사용할 수 있어요.'}</p></div><div className="shortcut-grid"><a href="/profile"><strong>{registered?'내 프로필 수정':'프로필 등록'}</strong><span>내 기기에만 저장하는 선택 정보</span></a><a href="/scholarships"><strong>장학금 조건 확인</strong><span>확인된 조건 비교 · 전체 자격 추가 확인</span></a><a href="/planner"><strong>내 플래너·캘린더</strong><span>내가 선택한 일정과 해야 할 일</span></a></div></section><OfficialEvents compact/></>;
}
