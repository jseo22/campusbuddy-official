import documents from '../data/official-documents.json';
import type {Consultation} from './consultation';
import type {DirectAnswer} from './consultation-evidence';
// Reviewed summaries of the existing official document snapshots, not live notices.
export function seniorTopic(q:string,intent:Consultation['intent']):string|null {
 if(/언제|기간|마감|날짜|일정|지났|취소|대학원|석사|박사|미래\s*캠퍼스/.test(q))return null;
 if(intent==='course'){
 if(/수강\s*철회/.test(q))return 'withdraw';
 if(/마일리지/.test(q))return 'mileage';
 if(/대기\s*(?:순번|번호)/.test(q))return 'queue';
 if(/학점/.test(q)&&/초과|최대|몇|가능|제한|얼마/.test(q))return 'credits';
 if(/변경|정정/.test(q)&&/방법|어떻게|어디/.test(q))return 'change';
 if(/방법|어떻게|어디|절차|준비|도와/.test(q)&&!/계절|재수강|철회/.test(q))return 'course';
 }
 if(intent==='tuition'&&/초과\s*학기|학기\s*초과/.test(q)&&!/분납|분할|반환|환불/.test(q))return 'extra';
 if(intent==='graduation'&&!/복수전공|조기졸업/.test(q)){
 if(/졸업\s*연기|졸업\s*유예|졸업.*수료.*차이|수료.*졸업.*차이/.test(q)&&!/방법|어디|신청.*어떻게/.test(q))return 'defer';
 if(/졸업.*(?:요건|학점|조건|할 수|가능|준비)|학점.*(?:모자라|부족|미달)/.test(q))return 'graduate';
 }
 if(intent==='leave'&&/졸업.*휴학|휴학.*졸업/.test(q))return 'leavegrad';
 return null;
}
export function seniorAnswer(s:Consultation):DirectAnswer|null {
 if(!['신촌·국제','아직 선택하지 않음',''].includes(s.campus)||s.stage!=='ready'||/대학원|석사|박사|미래\s*캠퍼스/.test(s.root))return null;
 const q=s.root, topic=seniorTopic(q,s.intent);if(!topic)return null;
 const make=(id:string,lead:string,lines:string[],next:string|null=null):DirectAnswer|null=>{const d=documents.find(d=>d.id===id);return d?{lead,lines,links:[{url:d.url,title:d.title}],next:['신촌·국제캠퍼스 학부 기준이에요.',next].filter(Boolean).join(' ')}:null;};
 const old='2026학년도 2학기 자료 기준이며, 다른 학기는 해당 학기 공고를 확인해 주세요.';
 switch(topic){
 case 'mileage':return make('course-guide','마일리지는 희망 과목에 배분하는 방식이에요.',['총량: 학기당 수강 가능 학점의 4배','과목당 최대 36점 (두 과목 이상에 36점 사용 불가)','동점 시 전공 일치 여부, 신청 과목 수, 졸업·수료 신청 여부 등으로 순위 결정']);
 case 'queue':return make('course-guide','정원 초과 과목은 대기번호 순서로 수강이 확정돼요.',['초기 대기번호는 마일리지 및 동점자 우선순위에 따라 부여','신규 신청자는 후순위로 배정','각 해당 기간 시작 전 대기목록 초기화에 유의']);
 case 'credits':return make('course-guide','수강 가능 학점은 전공과 졸업이수학점에 따라 달라요.',['졸업요건 126학점 전 학년 및 130학점 3·4학년: 일반적으로 18학점','135~140학점 과정 등: 일반적으로 19학점','직전 학기 평량평균 3.75 이상이면 3학점 초과수강 가능 (직전 학기 철회자 제외)','졸업예정자 중 졸업학점 1학점 미달자는 1학점 추가 가능'],'의·치·약학 및 일부 공학·연계과정 등 예외가 있어요. 소속 전공 기준을 확인해 주세요.');
 case 'course':return make('course-guide','2학년 이상 수강신청은 다음 순서로 진행돼요.',['희망 과목별 마일리지 배분 → 배정 결과 확인 → 추가 수강신청(대기순번제) → 수강변경'],'연세포탈에서 수강편람과 해당 학기 공고를 확인해 주세요.');
 case 'change':return make('notice-943624','수강변경은 지정된 기간에 진행해요.',['기존 신청과목 취소 및 희망 과목 신청','정원 초과 과목은 대기순번제 안내 확인'],old);
 case 'withdraw':return make('extracted-attachment-1013898','지정된 수강철회 기간에 연세포탈에서 철회해요.',['철회 후 수강내역에서 처리 여부 확인','최소 1과목은 남겨야 하며 다른 과목으로 대체 불가','철회하면 다음 학기 성적우수 초과수강 제한'],old);
 case 'extra':return make('notice-944085','학부 초과학기 등록금은 수강학점에 따라 달라져요.',['1~3학점: 등록금의 1/6','4~6학점: 1/3','7~9학점: 1/2','10학점 이상: 전액','수강변경 종료 후 확정된 학점 기준'],old+' 채플만 수강하는 경우 별도 기준이 있어요.');
 case 'defer':return make('graduation-guide','수료와 졸업연기는 달라요.',['수료: 졸업요건을 모두 충족하고 학위 취득을 미룸. 추가 수강 불가.','졸업연기: 졸업심사 대상에서 제외되며 이후 재학 상태 유지.','졸업연기 후에는 등록하거나 휴학해야 해요.']);
 case 'graduate':return make('graduation-guide','졸업 가능 여부는 전공별 요건을 확인해야 해요.',['총 이수학점과 전공·교양 필수과목 확인','졸업신청 및 전공별 추가 요건 확인','8학기 이상 등록한 재학생은 수강신청 전 졸업·수료·졸업연기 신청 필요'],'소속 전공 및 입학 연도별 요건과 포탈의 졸업사정 결과를 확인해 주세요.');
 case 'leavegrad':return make('leave','졸업학기에도 휴학을 고려할 수 있어요.',['졸업 또는 수료 신청자는 졸업연기로 변경 후 휴학 신청'], '개인별 휴학 가능 학기 및 신청 기간은 행정팀에서 확인해 주세요.');
 }return null;
}
