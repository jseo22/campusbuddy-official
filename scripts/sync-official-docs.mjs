import { writeFile, mkdir } from 'node:fs/promises';

const sources = [
  { id: 'leave', title: '연세대학교 학사행정 · 휴학', url: 'https://www.yonsei.ac.kr/sc/376/subview.do' },
  { id: 'return', title: '연세대학교 학사행정 · 복학', url: 'https://www.yonsei.ac.kr/sc/377/subview.do' },
];
const decode = text => text.replace(/&#(x[\da-f]+|\d+);/gi, (_, n) => String.fromCodePoint(n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const plain = text => decode(text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<\/(?:li|p|h[1-6]|tr|div)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
const documents = [];
for (const source of sources) {
  const response = await fetch(source.url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error(`Download failed: ${source.id} (${response.status})`);
  const html = await response.text();
  const body = html.match(/<article\b[^>]*id="_contentBuilder"[^>]*>([\s\S]*?)<\/article>/i)?.[1];
  if (!body) throw new Error(`Official page layout changed: ${source.id}`);
  const sections = [];
  let heading = source.title, parentHeading = source.title, buffer = [];
  const flush = () => { const text = plain(buffer.join('')); if (text.length > 20) sections.push({ heading, text }); buffer = []; };
  for (const part of body.split(/(<h[34]\b[^>]*>[\s\S]*?<\/h[34]>)/gi)) {
    if (/^<h[34]\b/i.test(part)) { flush(); if (/^<h3\b/i.test(part)) { parentHeading = plain(part); heading = parentHeading; } else heading = `${parentHeading} · ${plain(part)}`; }
    else buffer.push(part);
  }
  flush();
  if (sections.length < 2) throw new Error(`Insufficient content: ${source.id}`);
  documents.push({ ...source, campus: '신촌·국제', degree: '학부', kind: 'general-guidance', fetchedAt: new Date().toISOString(), sections });
  console.log(`${source.id}: ${sections.length} sections collected`);
}
// Write only after every page succeeds, preserving the previous snapshot on failure.
const output = new URL('../src/data/official-documents.json', import.meta.url);
await mkdir(new URL('../src/data/', import.meta.url), { recursive: true });
await writeFile(output, JSON.stringify(documents, null, 2) + '\n');
