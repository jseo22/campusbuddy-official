// Distinct administrative schemes must never borrow each other's dates or requirements.
export function procedureOf(text:string):string|null {
 text=text.replace(/복수\s+전공/g,'복수전공').replace(/이중\s+전공/g,'이중전공');
 if(/졸업\s*예정자\s*복수전공/.test(text))return '졸업예정자 복수전공';
 if(/캠퍼스\s*간.*복수전공/.test(text))return '캠퍼스간 복수전공';
 if(/연계전공/.test(text))return '연계전공';
 if(/부전공/.test(text))return '부전공';
 if(/소속\s*변경|전공\s*변경/.test(text))return '캠퍼스내 소속변경';
 if(/캠퍼스\s*내\s*복수전공|이중전공/.test(text))return '캠퍼스내 복수전공';
 if(/학석사|학·석사|학ㆍ석사/.test(text))return '학석사 연계';
 if(/융합심화/.test(text))return '융합심화전공';
 if(!/복수전공|부전공/.test(text)&&/전공\s*신청|전공.*진입/.test(text))return '전공 신청';
 if(/분할\s*납부/.test(text))return '등록금 분할납부';
 if(/추가\s*등록|학기\s*초과/.test(text))return '추가등록';
 return null;
}
export function procedureMatches(wanted:string|null,text:string){
 if(!wanted)return true;
 const actual=procedureOf(text);
 return actual===wanted;
}
// Split literal official text for ranking; never rewrite or fabricate evidence.
export function officialFragments(heading:string,text:string){
 const pieces=text.split(/\n(?=(?:\d{1,2}\.\s+[가-힣]|\[[가-힣][^\]\n]{1,45}\]))/);
 return pieces.map((part,i)=>({heading:pieces.length>1?part.split('\n')[0]:heading,text:part.trim(),index:i})).filter(s=>s.text);
}
