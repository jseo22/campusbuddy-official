// Bounded, explicitly selected public evidence. Does not rewrite official-documents.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extractDocument } from './official-document-parser.mjs';
const docs=JSON.parse(await readFile(new URL('../src/data/official-documents.json',import.meta.url),'utf8'));
const sources=JSON.parse(await readFile(new URL('./official-sources.json',import.meta.url),'utf8'));
const cache=new URL('../.test-browser/structure/',import.meta.url);await mkdir(cache,{recursive:true});
const digest=s=>createHash('sha256').update(s).digest('hex');
const selected=new Set(['1015830','1015737','1015826','1015829','1015785','1015776','1015777','1013718','1013719']);
let last=0, count=0, disallows=[];
async function request(url,options={},redirects=0){
  const u=new URL(url);if(u.hostname!=='www.yonsei.ac.kr'||u.protocol!=='https:'||disallows.some(p=>u.pathname.startsWith(p))||/login|auth/i.test(u.pathname))throw Error('Public collection policy rejected URL');
  if(++count>40||redirects>3)throw Error('Request budget exceeded');
  const delay=1600-(Date.now()-last);if(delay>0)await new Promise(r=>setTimeout(r,delay));last=Date.now();
  const r=await fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(30000),headers:{'User-Agent':'CampusBuddy-StructuredEvidence/1.0 (selected public academic sources)'}});
  if([301,302,303,307,308].includes(r.status))return request(new URL(r.headers.get('location'),url).href,r.status===303?{}:options,redirects+1);
  if(!r.ok)throw Error('HTTP '+r.status);return r;
}
const robots=await(await request('https://www.yonsei.ac.kr/robots.txt')).text();
if([...robots.matchAll(/^User-agent:\s*(.+)$/gmi)].some(m=>m[1].trim()!=='*')||/^Allow:/mi.test(robots))throw Error('Robots policy requires manual review');
disallows=[...robots.matchAll(/^Disallow:\s*(\S+)/gmi)].map(m=>m[1]);
const checks=[];
for(const doc of docs.filter(d=>d.category==='장학금'||d.kind==='academic-calendar'||['notice-943527','notice-944806','notice-943747','notice-944360','notice-943876'].includes(d.id))){
 try{
  const source=sources.find(s=>s.id===doc.id);const r=await request(doc.url,source.method==='POST'?{method:'POST',body:new URLSearchParams(source.parameters)}:{});const html=await r.text();
  const current=extractDocument(source,html,new Date().toISOString());
  checks.push({documentId:doc.id,sourceUrl:doc.url,checkedAt:current.fetchedAt,status:'checked',titleMatches:current.title===doc.title,sectionsMatch:JSON.stringify(current.sections)===JSON.stringify(doc.sections),sectionsSha256:digest(JSON.stringify(current.sections))});
  await writeFile(new URL(doc.id+'.html',cache),html);console.log('Checked '+doc.id);
 }catch(e){checks.push({documentId:doc.id,sourceUrl:doc.url,checkedAt:new Date().toISOString(),status:'failed',error:e.message});console.log('Source failure '+doc.id+': '+e.message);}
}
const attachments=[];
for(const doc of docs)for(const a of doc.attachments||[]){
 const number=/\/(\d+)\/download.do/.exec(a.url)?.[1];const id='attachment-'+number;
 const item={id,documentId:doc.id,name:a.name,sourceUrl:a.url,downloadStatus:'not_selected',downloadedAt:null,contentType:null,format:null,sha256:null,byteLength:null,error:null};
 if(selected.has(number))try{
  const r=await request(a.url);const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length>20*1024*1024)throw Error('File exceeds 20MiB budget');
  const format=bytes.subarray(0,5).toString()==='%PDF-'?'pdf':bytes.subarray(0,2).toString()==='PK'?'zip-container':bytes.subarray(0,8).toString('hex')==='d0cf11e0a1b11ae1'?'ole-container':'unknown';
  Object.assign(item,{downloadStatus:'downloaded',downloadedAt:new Date().toISOString(),contentType:r.headers.get('content-type'),format,sha256:digest(bytes),byteLength:bytes.length});
  await writeFile(new URL(id+'.bin',cache),bytes);console.log('Downloaded '+id+' '+format+' '+bytes.length);
 }catch(e){item.downloadStatus='failed';item.error=e.message;console.log('Attachment failure '+id+': '+e.message);}
 attachments.push(item);
}
await writeFile(new URL('downloads.json',cache),JSON.stringify(attachments,null,2)+'\n');
await writeFile(new URL('../src/data/official-structure-source-checks.json',import.meta.url),JSON.stringify({checkedAt:new Date().toISOString(),sourceDatasetSha256:digest(JSON.stringify(docs)),robotsUrl:'https://www.yonsei.ac.kr/robots.txt',minimumIntervalMs:1600,requestCount:count,documents:checks},null,2)+'\n');
console.log(JSON.stringify({checked:checks.length,selected:attachments.filter(a=>a.downloadStatus!=='not_selected').length,downloaded:attachments.filter(a=>a.downloadStatus==='downloaded').length}));
