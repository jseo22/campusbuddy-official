import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {extractDocument,validateDocuments} from './official-document-parser.mjs';
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const original=await read('src/data/official-documents.json');validateDocuments(original);
const allSources=await read('scripts/answer-quality-sources.json');
const only=process.argv.indexOf('--only');
const sources=only<0?allSources:allSources.filter(s=>process.argv[only+1]?.split(',').includes(s.id));
const existingSources=await read('scripts/official-sources.json');
const cache='.cache/answer-quality';await mkdir(cache,{recursive:true});
const previous=only<0?null:await read('src/data/answer-quality-collection.json').catch(()=>null);
const log=[...(previous?.documents??[])],downloads=[...(previous?.downloads??[])];let last=0,count=0,disallowed=[];
const sha=value=>createHash('sha256').update(value).digest('hex');
async function request(url,options={},redirects=0){
 const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='www.yonsei.ac.kr'||disallowed.some(p=>u.pathname.startsWith(p))||/login|auth/i.test(u.pathname)||++count>50||redirects>3)throw Error('Public collection policy/limit');
 const delay=1600-(Date.now()-last);if(delay>0)await new Promise(r=>setTimeout(r,delay));last=Date.now();
 const r=await fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(30000),headers:{'User-Agent':'CampusBuddy-AnswerQuality/1.0 (bounded public official evidence)'}});
 if([301,302,303,307,308].includes(r.status))return request(new URL(r.headers.get('location'),url).href,r.status===303?{}:options,redirects+1);
 if(!r.ok)throw Error('HTTP '+r.status);return r;
}
const robots=await(await request('https://www.yonsei.ac.kr/robots.txt')).text();await writeFile(cache+'/robots.txt',robots);
if([...robots.matchAll(/^User-agent:\s*(.+)$/gmi)].some(m=>m[1].trim()!=='*')||/^Allow:/mi.test(robots))throw Error('Robots policy requires manual review');
disallowed=[...robots.matchAll(/^Disallow:\s*(\S+)/gmi)].map(m=>m[1]);
const merged=new Map(original.map(d=>[d.id,d]));
// Read selected existing pages again for comparison without changing their stored snapshots.
for(const source of [...sources,...existingSources.filter(s=>only<0&&['notice-944806','notice-943624','notice-943527','notice-944360','calendar-2026-2','calendar-2027-1'].includes(s.id))]){
 try{
  const r=await request(source.url,source.method==='POST'?{method:'POST',body:new URLSearchParams(source.parameters)}:{});const html=await r.text();if(html.length>3000000)throw Error('HTML size budget');
  await writeFile(cache+'/'+source.id+'.html',html);
  const doc=extractDocument(source,html,new Date().toISOString());
  if(!merged.has(doc.id)){validateDocuments([...merged.values(),doc]);merged.set(doc.id,doc);}
  const item={id:doc.id,url:doc.url,status:original.some(d=>d.id===doc.id)?'rechecked_snapshot_preserved':'collected',fetchedAt:doc.fetchedAt,sections:doc.sections.length,bodySha256:sha(JSON.stringify(doc.sections)),attachments:doc.attachments};log.push(item);console.log(doc.id+': '+item.status);
  if(['notice-943624','notice-943397'].includes(doc.id))for(const a of doc.attachments.slice(0,3)){
   try{const response=await request(a.url),bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>20000000)throw Error('20MiB attachment limit');const id='quality-attachment-'+/\/(\d+)\/download.do/.exec(a.url)?.[1];await writeFile(cache+'/'+id+'.bin',bytes);downloads.push({id,documentId:doc.id,name:a.name,sourceUrl:a.url,downloadStatus:'downloaded',downloadedAt:new Date().toISOString(),byteLength:bytes.length,sha256:sha(bytes),contentType:response.headers.get('content-type'),format:bytes.subarray(0,5).toString()==='%PDF-'?'pdf':'unknown',file:cache+'/'+id+'.bin'});}catch(e){downloads.push({documentId:doc.id,name:a.name,sourceUrl:a.url,downloadStatus:'failed',error:e.message});}
  }
 }catch(e){log.push({id:source.id,url:source.url,status:'failed',error:e.message});console.log(source.id+': FAILED '+e.message);}
}
const docs=[...merged.values()];validateDocuments(docs);
for(const old of original)if(JSON.stringify(merged.get(old.id))!==JSON.stringify(old))throw Error('Existing snapshot changed');
await writeFile('src/data/official-documents.json.tmp',JSON.stringify(docs,null,2)+'\n');await rename('src/data/official-documents.json.tmp','src/data/official-documents.json');
await writeFile('src/data/answer-quality-collection.json',JSON.stringify({checkedAt:new Date().toISOString(),minimumIntervalMs:1600,requestCount:count,robotsUrl:'https://www.yonsei.ac.kr/robots.txt',originalDocuments:original.length,documents:log,downloads},null,2)+'\n');
await writeFile(cache+'/downloads.json',JSON.stringify(downloads,null,2));console.log('Saved '+docs.length+' documents');
