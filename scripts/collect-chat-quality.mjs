import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {plain,validateDocuments} from './official-document-parser.mjs';
import {robotsAllows} from './robots-policy.mjs';
const sources=JSON.parse(await readFile('scripts/chat-quality-sources.json','utf8'));
const cache='.cache/chat-quality';await mkdir(cache,{recursive:true});
const allowed=new Set(sources.map(s=>new URL(s.url).origin));
const report={checkedAt:new Date().toISOString(),minimumIntervalMs:1600,robots:[],documents:[]};
let count=0,last=0;
async function get(url,robots=false,redirects=0){
 const u=new URL(url);if(!allowed.has(u.origin)||u.protocol!=='https:'||u.username||u.password||u.port||/login|auth|logout|delete/i.test(u.pathname)||redirects>2||++count>45)throw Error('Public source allowlist/request limit');
 if(!robots&&!sources.some(s=>s.url===url))throw Error('Uncurated path/redirect');
 if(process.argv.includes('--cached'))return readFile(robots?cache+'/'+u.hostname+'-robots.txt':cache+'/'+sources.find(s=>s.url===url).id+'.html','utf8');
 const wait=1600-(Date.now()-last);if(wait>0)await new Promise(r=>setTimeout(r,wait));last=Date.now();
 const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':'CampusBuddy-PublicEvidence/1.0'}});
 if([301,302,303,307,308].includes(r.status))return get(new URL(r.headers.get('location'),url).href,robots,redirects+1);
 if(robots&&r.status===404)return '';
 if(!r.ok)throw Error('HTTP '+r.status);
 if(!/text\/(html|plain)/i.test(r.headers.get('content-type')??''))throw Error('Unexpected content type');
 const reader=r.body.getReader();let bytes=0,parts=[];while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>3000000){await reader.cancel();throw Error('3MB limit');}parts.push(value);}
 return Buffer.concat(parts).toString('utf8');
}
// Conservative robots handling: all Disallow rules, even for other agents, restrict this collector.
const policies=new Map();for(const origin of allowed){try{const text=await get(origin+'/robots.txt',true);await writeFile(cache+'/'+new URL(origin).hostname+'-robots.txt',text);if(/^Crawl-delay:/mi.test(text))throw Error('Crawl-delay requires manual review');policies.set(origin,text);report.robots.push({origin,status:text?'reviewed':'not_found_404',policy:text});}catch(e){report.robots.push({origin,status:'blocked',error:e.message});}}
const original=JSON.parse(await readFile('src/data/official-documents.json','utf8'));const merged=new Map(original.map(d=>[d.id,d]));
const candidates=[];
for(const s of sources){try{
 const u=new URL(s.url),policy=policies.get(u.origin);if(policy===undefined)throw Error('Robots unavailable');
 if(!robotsAllows(policy,u.pathname+u.search))throw Error('Robots disallow');
 const html=await get(s.url);await writeFile(cache+'/'+s.id+'.html',html);
 if(process.argv.includes('--inspect')){const $=load(html);console.log(s.id,JSON.stringify($('[id]').map((_,e)=>$(e).attr('id')).get().slice(-35)));continue;}
 const $=load(html),root=$(s.selector).first();if(!root.length)throw Error('Content selector not found: '+s.selector);
 root.find('script,style,nav,header,footer,input,button,.breadcrumb,.widgetInfo').remove();root.find('form').each((_,e)=>$(e).replaceWith($(e).contents()));
 root.find('.wrap-org-fac .box').each((_,e)=>{const heading=$(e).find('.tit-box strong').first();if(heading.length)heading.replaceWith('<h3>'+heading.text()+'</h3>');});
 // Preserve the Korean source, omitting explicitly marked English duplicates only.
 if(u.hostname==='oia.yonsei.ac.kr'){
  root.find('.txtGray,.txtGrayEng').remove();
  root.find('p[style]').filter((_,e)=>/font-size:\s*1\.2em/.test($(e).attr('style')??'')&&/font-weight:\s*bold/.test($(e).attr('style')??'')).each((_,e)=>$(e).replaceWith('<h3>'+$(e).html()+'</h3>'));
  root.find('.qheader').each((_,e)=>{const q=$(e).find('.q_text').first().text();const answer=$(e).find('.itemans').first().html();$(e).replaceWith('<h3>'+q+'</h3><div>'+answer+'</div>');});
 }
 root.find('table').each((_,table)=>{const rows=$(table).find('tr').map((_,tr)=>'<p>'+$(tr).find('th,td').map((_,td)=>$(td).text().replace(/\s+/g,' ').trim()).get().join(' | ')+'</p>').get().join('');$(table).replaceWith('<div>'+rows+'</div>');});
 const sections=[];let heading=s.title,buffer=[];const flush=()=>{const text=plain(buffer.join(''));if(text.length>=35)sections.push({heading,text});buffer=[];};
 for(const part of (root.html()??'').split(/(<h[2-5]\b[^>]*>[\s\S]*?<\/h[2-5]>)/gi)){if(/^<h[2-5]/i.test(part)){flush();heading=plain(part)||s.title;}else buffer.push(part);}flush();
 if(!sections.some(p=>p.text.length>=80)&&sections.reduce((n,s)=>n+s.text.length,0)>=100){sections.splice(0,sections.length,{heading:s.title,text:sections.map(s=>s.heading+'\n'+s.text).join('\n')});}
 if(!sections.some(p=>p.text.length>=80))throw Error('No substantive body');
 const attachments=root.find('a[href]').map((_,a)=>{const href=$(a).attr('href');if(!/download|\.(pdf|hwpx?)(?:$|\?)/i.test(href))return null;const url=new URL(href,s.url);if(!url.hostname.endsWith('.yonsei.ac.kr'))return null;const name=$(a).text().trim()||$(a).attr('title');return name?{name,url:url.href,extractionStatus:'not_extracted',text:null}:null;}).get();
 const d={id:s.id,title:s.title,category:s.category,url:s.url,campus:s.campus,degree:'학부',kind:s.kind??'general-guidance',publishedAt:s.publishedAt??null,updatedAt:null,fetchedAt:new Date().toISOString(),applicableSemester:s.applicableSemester??null,sections,attachments:[...new Map(attachments.map(a=>[a.url,a])).values()],contentStatus:attachments.length?'html_only_supplements_unread':'html_collected',collectionMethod:'curated-department-html',collectionRequest:{method:'GET',parameters:null},discoveryUrl:s.discoveryUrl,scopeNote:s.scopeNote??'일반 안내입니다. 학기별 모집 공고·학과별 예외를 별도로 확인하세요.',warnings:attachments.length?['첨부파일 본문 미추출: 공식 첨부자료 확인 필요']:[]};
 const old=merged.get(d.id);if(!old){merged.set(d.id,d);}else if(JSON.stringify(old.sections)!==JSON.stringify(d.sections)){candidates.push(d);}
 report.documents.push({id:d.id,url:d.url,status:old?'existing_preserved':'collected',sections:sections.length,bodySha256:createHash('sha256').update(JSON.stringify(sections)).digest('hex')});
 }catch(e){report.documents.push({id:s.id,url:s.url,status:'failed',error:e.message});}console.log(report.documents.at(-1));}
if(!process.argv.includes('--inspect')){const docs=[...merged.values()];validateDocuments(docs);await writeFile('src/data/official-documents.json.tmp',JSON.stringify(docs,null,2)+'\n');await rename('src/data/official-documents.json.tmp','src/data/official-documents.json');await mkdir('docs/chat-quality',{recursive:true});await writeFile('docs/chat-quality/collection.json',JSON.stringify({...report,requestCount:count,originalDocuments:original.length,totalDocuments:docs.length},null,2)+'\n');await writeFile(cache+'/changed-candidates.json',JSON.stringify(candidates,null,2));}
