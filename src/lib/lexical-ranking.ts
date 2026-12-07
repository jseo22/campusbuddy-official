import {normalizeQuestion} from './question-normalization';
const stop=new Set(['알려','알려줘','어떻게','어디서','무엇','뭐야','언제','신청','방법','학교','연세대학교','필요한','기간','학년도']);
export function queryTerms(text:string){
 const words=normalizeQuestion(text).toLowerCase().match(/[가-힣a-z0-9]+/g)??[];
 return [...new Set(words.flatMap(w=>{const stem=w.replace(/(?:으로|에서|에는|은|는|이|가|을|를|에|도|만|야|요)$/,'');return [w,stem];}).filter(w=>w.length>=2&&!stop.has(w)))];
}
// Small-corpus BM25: term occurrence, inverse document frequency and length normalization.
// No model downloads, network requests, embeddings or student data.
export function bm25Scores(query:string,documents:string[]){
 const terms=queryTerms(query),lengths=documents.map(d=>Math.max(1,d.length/3)),avg=lengths.reduce((a,b)=>a+b,0)/(documents.length||1);
 return documents.map((doc,i)=>terms.reduce((score,term)=>{
  const tf=doc.toLowerCase().split(term).length-1;if(!tf)return score;
  const df=documents.filter(d=>d.toLowerCase().includes(term)).length,idf=Math.log(1+(documents.length-df+.5)/(df+.5));
  return score+idf*(tf*2.2)/(tf+1.2*(.25+.75*lengths[i]/avg));
 },0));
}
