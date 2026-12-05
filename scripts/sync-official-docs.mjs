import { readFile, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extractDocument, validateDocuments } from './official-document-parser.mjs';

const output = new URL('../src/data/official-documents.json', import.meta.url);
const old = JSON.parse(await readFile(output, 'utf8'));
validateDocuments(old);
const original = new Map(old.filter(d => ['leave','return'].includes(d.id)).map(d => [d.id, JSON.stringify(d)]));
if (original.size !== 2) throw Error('Required legacy leave/return documents missing');
const sources = JSON.parse(await readFile(new URL('./official-sources.json', import.meta.url), 'utf8'));
const only = process.argv.indexOf('--only');
const selected = only < 0 ? sources : sources.filter(source => (process.argv[only + 1] || '').split(',').includes(source.id));
if (!selected.length) throw Error('No matching curated source');
const documents = new Map(old.map(d => [d.id,d]));
const results = [];
let lastRequest = 0, requests = 0, disallows = [];
const request = async (url, options = {}, redirects = 0) => {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.yonsei.ac.kr' || disallows.some(path => parsed.pathname.startsWith(path))) throw Error('Source not allowed by collection policy');
  if (++requests > 45 || redirects > 3) throw Error('Request limit exceeded');
  const delay = Math.max(0, 1600 - (Date.now() - lastRequest));
  if (delay) await new Promise(resolve => setTimeout(resolve, delay));
  lastRequest = Date.now();
  const response = await fetch(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(25000), headers: {'User-Agent':'CampusBuddy-OfficialDocs/1.0 (bounded public academic document collection)', ...options.headers} });
  if (response.status >= 300 && response.status < 400) {
    if (![301,302,303,307,308].includes(response.status) || !response.headers.get('location')) throw Error('Unsupported redirect');
    const next = new URL(response.headers.get('location'), url);
    if (/login|auth/i.test(next.pathname)) throw Error('Authentication required');
    return request(next.href, response.status === 303 ? {} : options, redirects + 1);
  }
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  return response;
};
const robots = await (await request('https://www.yonsei.ac.kr/robots.txt')).text();
// Current official robots.txt contains only a wildcard group. Fail closed if its structure changes.
if ([...robots.matchAll(/^User-agent:\s*(.+)$/gmi)].some(m => m[1].trim() !== '*') || /^Allow:/mi.test(robots)) throw Error('Robots policy changed; manual review needed');
disallows = [...robots.matchAll(/^Disallow:\s*(\S+)/gmi)].map(m => m[1]);
for (const source of selected) {
  try {
    const response = await request(source.url, source.method === 'POST' ? {method:'POST',body:new URLSearchParams(source.parameters)} : {});
    const doc = extractDocument(source, await response.text(), new Date().toISOString());
    validateDocuments([...documents.values()].filter(d => d.id !== doc.id).concat(doc));
    documents.set(doc.id, doc);
    results.push({id:doc.id,url:doc.url,status:'collected',fetchedAt:doc.fetchedAt,sections:doc.sections.length,attachments:doc.attachments.length});
    console.log(`${doc.id}: ${doc.sections.length} sections, ${doc.attachments.length} unread attachments`);
  } catch (error) {
    results.push({id:source.id,url:source.url,status:documents.has(source.id)?'previous_preserved':'failed',error:String(error.message)});
    console.error(`${source.id}: ${error.message} (previous data preserved)`);
  }
}
const merged = [...documents.values()];
validateDocuments(merged);
for (const [id, snapshot] of original) if (JSON.stringify(documents.get(id)) !== snapshot) throw Error('Legacy document changed');
if (!results.some(r => r.status === 'collected')) throw Error('No documents collected; snapshot not written');
const serialized = JSON.stringify(merged,null,2) + '\n';
const temporary = new URL('../src/data/official-documents.json.tmp',import.meta.url);
await writeFile(temporary,serialized);
await rename(temporary,output);
const logPath = new URL('../src/data/official-collection-log.json',import.meta.url);
let previousResults = [];
if (only >= 0) { try { previousResults = JSON.parse(await readFile(logPath,'utf8')).results; } catch (error) { if (error.code !== 'ENOENT') throw error; } }
const mergedResults = new Map(previousResults.map(result => [result.id,result]));
for (const result of results) mergedResults.set(result.id,result);
await writeFile(logPath,JSON.stringify({
  completedAt:new Date().toISOString(),timeZone:'Asia/Seoul',collectionMode:'bounded curated sources; no recurring automation',
  robotsUrl:'https://www.yonsei.ac.kr/robots.txt',requests,minimumIntervalMs:1600,
  legacyPreserved:[...original.keys()],datasetSha256:createHash('sha256').update(serialized).digest('hex'),results:[...mergedResults.values()],lastRunResults:results,
},null,2)+'\n');
console.log(`Saved ${merged.length} documents / ${merged.reduce((n,d)=>n+d.sections.length,0)} sections`);
if(results.some(r=>r.status!=='collected')) process.exitCode=1;
