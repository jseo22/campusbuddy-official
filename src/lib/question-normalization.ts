// Only explicit spelling/abbreviation mappings. Different administrative schemes stay distinct.
export function normalizeQuestion(q:string){return q.normalize('NFKC').replace(/교환학샹/g,'교환학생').replace(/복전/g,'복수전공').replace(/분납/g,'분할 납부').replace(/성적표/g,'성적증명서').replace(/뽑는\s*법|뽑아/g,'발급 방법').replace(/학점\s*인정/g,'학점인정').replace(/재\s*수강/g,'재수강').replace(/공결/g,'출석 인정').replace(/기숙사(?!\s*생활관)/g,'기숙사 생활관').replace(/\s+/g,' ').trim();}
export const expandedPatterns=[
 ['학점인정',/학점인정|학점\s*인정/],
 ['교환학생',/교환학생|해외\s*파견|방문학생|해외\s*연수|단기\s*파견|어학\s*요건/],
 ['증명서',/증명서|증명\s*발급/],
 ['기숙사',/기숙사|생활관/],
 ['출석·공결',/출석|공결|병결|결석/],
 ['성적·학점',/재수강|성적|평량|평점|학점\s*(상한|이월)/],
 ['학생 지원',/학생\s*지원|진로|취업\s*지원|경력|시설|체육|심리\s*상담|장애학생/],
] as const;
export const expandedCategory=(q:string)=>{q=normalizeQuestion(q);const early=expandedPatterns.slice(0,4).find(([,r])=>r.test(q))?.[0];if(early)return early;if(/장학|휴학|복학|수강신청|졸업|수료|전공|등록금|분할\s*납부/.test(q))return undefined;return expandedPatterns.slice(4).find(([,r])=>r.test(q))?.[0];};
