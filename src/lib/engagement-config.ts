export const XP={profile:10,task:10,group:30,early:20,official:10,goal:50,plan:0} as const;
export const BUDDY_LEVELS=[{level:1,min:0,name:'새내기 버디'},{level:2,min:50,name:'준비하는 버디'},{level:3,min:150,name:'든든한 버디'},{level:4,min:300,name:'캠퍼스 마스터 버디'}] as const;
export const BADGES=[
 {id:'first',icon:'🌱',name:'첫걸음',description:'기본 프로필 첫 등록',kind:'profile',count:1},
 {id:'plan',icon:'🗂️',name:'계획의 시작',description:'첫 준비 목록 등록',kind:'plan',count:1},
 {id:'five',icon:'🌷',name:'차근차근',description:'준비 항목 5개 완료',kind:'task',count:5},
 {id:'fifteen',icon:'📚',name:'계획의 달인',description:'준비 항목 15개 완료',kind:'task',count:15},
 {id:'early',icon:'⏳',name:'마감 지킴이',description:'확인된 공식 마감 전에 준비 그룹 완료',kind:'early',count:1},
 {id:'groups',icon:'🧸',name:'함께 성장',description:'서로 다른 준비 그룹 3개 완료',kind:'group',count:3},
 {id:'goal',icon:'⭐',name:'학기 마스터',description:'직접 설정한 학기 준비 목표 달성',kind:'goal',count:1},
] as const;
