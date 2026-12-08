import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { robotsAllows } from './robots-policy.mjs';
const read = async p => JSON.parse(await readFile(p,'utf8'));
const sources = await read('scripts/knowledge-review-sources.json');
const original = await read('src/data/official-documents.json');
const host = 'https://www.yonsei.ac.kr';
const agent = 'CampusBuddy-PublicEvidence';
const ids = new Set(), urls = new Set();
for (const s of sources) {
  const u = new URL(s.url);
  if (u.origin !== host || !/^\/bbs\/(sc|wj)\/\d+\/\d+\/artclView\.do$/.test(u.pathname) || u.search || u.hash || ids.has(s.id) || urls.has(s.url)) throw Error('Invalid curated source: '+s.id);
  if (!['target-candidate','comparison-only'].includes(s.reviewScope) || (u.pathname.includes('/wj/') && (s.campus !== '미래' || s.reviewScope !== 'comparison-only'))) throw Error('Unsafe campus scope: '+s.id);
  ids.add(s.id); urls.add(s.url);
}
const known = new Set(original.map(d=>d.url));
if (process.argv.includes('--dry-run')) {
  console.table(sources.map(s=>({id:s.id,campus:s.campus,semester:s.applicableSemester,scope:s.reviewScope,existing:known.has(s.url)})));
  console.log('No network or runtime data changes.');
} else {
  const {extractDocument,validateDocuments} = await import('./official-document-parser.mjs');
  const dir='.cache/knowledge-review'; await mkdir(dir,{recursive:true});
  let last=0;
  async function get(url) {
    await new Promise(r=>setTimeout(r,Math.max(0,1600-(Date.now()-last))));last=Date.now();
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000),headers:{'User-Agent':agent+'/1.0'}});
    if (!response.ok) throw Error('HTTP '+response.status);
    if (!/text\/(html|plain)/i.test(response.headers.get('content-type')??'')) throw Error('Unexpected content type');
    const parts=[];let size=0;for await(const chunk of response.body){size+=chunk.length;if(size>3000000)throw Error('3MB limit');parts.push(chunk);}
    return Buffer.concat(parts).toString('utf8');
  }
  const robots=await get(host+'/robots.txt');
  if (/^\s*Crawl-delay:/mi.test(robots)) throw Error('Crawl-delay requires manual review');
  const candidates=[], report=[];
  for (const s of sources) {
    try {
      if(known.has(s.url)){report.push({id:s.id,status:'already-present'});continue;}
      if(!robotsAllows(robots,new URL(s.url).pathname,agent))throw Error('Robots disallow');
      const html=await get(s.url);
      const d=extractDocument(s,html,new Date().toISOString());
      if(!d.title.includes(s.expectedTitle))throw Error('Unexpected title: '+d.title);
      if(s.applicableSemester){const [year,term]=s.applicableSemester.split('-');if(!new RegExp(year+'\\s*학년도\\s*'+term+'\\s*학기').test(d.title))throw Error('Unexpected semester');}
      validateDocuments([...original,d]);
      candidates.push({reviewScope:s.reviewScope,reviewStatus:'pending',document:d});
      report.push({id:s.id,status:'pending-review',scope:s.reviewScope,title:d.title,sections:d.sections.length,attachments:d.attachments.length,sha256:createHash('sha256').update(html).digest('hex')});
    } catch(e){report.push({id:s.id,status:'failed',error:String(e.message)});}
  }
  await writeFile(dir+'/candidates.json',JSON.stringify(candidates,null,2)+'\n');
  await writeFile(dir+'/report.json',JSON.stringify({checkedAt:new Date().toISOString(),report},null,2)+'\n');
  console.table(report);console.log('Review only: runtime data unchanged. '+dir);
  if(report.some(x=>x.status==='failed'))process.exitCode=1;
}
