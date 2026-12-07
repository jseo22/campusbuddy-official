import { load } from 'cheerio';

const normalize = text => text.replace(/\s+/g, ' ').trim();
export function plain(html) {
  const $ = load(html || '');
  $('script,style,noscript').remove();
  $('br').replaceWith('\n');
  $('td,th').append(' | ');
  $('p,div,li,tr,h1,h2,h3,h4,h5,h6,dt,dd').append('\n');
  return $.text().split('\n').map(normalize).filter(Boolean).join('\n');
}

export function extractDocument(source, html, fetchedAt) {
  const $ = load(html);
  const article = $('.viewCont > .txt').first();
  const calendar = $('#timeTableList').first();
  const root = article.length ? article : $('#_contentBuilder').first();
  const title = article.length ? normalize($('.viewCont > .title > strong').first().text()) : source.title;
  if (!title) throw Error('Missing official title');
  const sections = [];
  if (source.kind === 'academic-calendar') {
    if (!calendar.length) throw Error('Calendar layout not found');
    const label = normalize($('.year-title-only').text());
    if (!label.includes(source.applicableSemester.replace('-', '년 ') + '학기')) throw Error(`Unexpected calendar semester: ${label}`);
    calendar.find('.box-sch').each((_, box) => {
      const heading = normalize($(box).find('.num h3').text());
      const lines = $(box).find('dl').map((_, dl) => `${normalize($(dl).find('dt').text())} : ${normalize($(dl).find('dd').text())}`).get();
      if (lines.length) sections.push({ heading: `${label} · ${heading}`, text: lines.join('\n') });
    });
  } else {
    if (!root.length) throw Error('Official content container not found');
    let heading = title, parent = title, buffer = [];
    const flush = () => { const text = plain(buffer.join('')); if (text.length > 20) sections.push({ heading, text }); buffer = []; };
    // Preserve entire source tables, without inferring eligibility from rowspan.
    for (const part of (root.html() || '').split(/(<h[34]\b[^>]*>[\s\S]*?<\/h[34]>)/gi)) {
      if (/^<h[34]\b/i.test(part)) { flush(); if (/^<h3\b/i.test(part)) parent = plain(part); heading = /^<h3\b/i.test(part) ? parent : `${parent} · ${plain(part)}`; }
      else buffer.push(part);
    }
    flush();
  }
  if (!sections.length || sections.every(s => s.text.length < 80)) throw Error('No meaningful readable HTML body (image/attachment-only pages rejected)');
  const area = article.length ? $('.viewCont') : root;
  const attachments = area.find('a[href]').map((_, a) => {
    const href = $(a).attr('href');
    if (!/\/download\.do|\.(pdf|hwpx?|docx?|xlsx?|zip|png|jpe?g)(?:$|\?)/i.test(href)) return null;
    return { name: normalize($(a).attr('title') || $(a).text()).replace(/\s*다운로드$/, ''), url: new URL(href, source.url).href, extractionStatus: 'not_extracted', text: null };
  }).get();
  const uniqueAttachments = [...new Map(attachments.map(a => [a.url, a])).values()];
  const images = (article.length ? article : root).find('img[src]').map((_, img) => ({ url: new URL($(img).attr('src'), source.url).href, alt: $(img).attr('alt') || null, extractionStatus: 'not_extracted' })).get();
  const dateText = $('.viewCont .detail li').filter((_, el) => $(el).find('span').first().text().trim() === '작성일').text();
  const publishedAt = dateText.match(/20\d{2}\.\d{2}\.\d{2}/)?.[0].replaceAll('.', '-') ?? null;
  return {
    id: source.id, title, category: source.category, url: source.url,
    campus: source.campus, degree: '학부', kind: source.kind,
    publishedAt, updatedAt: null, fetchedAt, applicableSemester: source.applicableSemester ?? null,
    sections, attachments: uniqueAttachments, images,
    contentStatus: uniqueAttachments.length || images.length ? 'html_only_supplements_unread' : 'html_collected',
    collectionMethod: 'semi-automatic-curated-source-html',
    collectionRequest: { method: source.method || 'GET', parameters: source.parameters || null },
    discoveryUrl: source.discoveryUrl, scopeNote: source.scopeNote || null,
    warnings: [
      ...(source.warnings || []),
      ...(uniqueAttachments.length ? ['첨부파일 본문 미추출: 첨부자료에서만 확인되는 조건은 원문 확인 필요'] : []),
      ...(images.length ? ['이미지 본문 미추출: 이미지에만 있는 조건은 원문 확인 필요'] : []),
      ...(source.kind === 'academic-calendar' ? ['공식 학기 화면의 인접 학기 일정 및 월 경계 중복 표기를 그대로 보존. 날짜 자동 정규화 안 함'] : []),
    ],
  };
}

export function validateDocuments(documents) {
  if (!Array.isArray(documents) || documents.length < 2) throw Error('Invalid document array');
  const ids = new Set(), sources = new Set();
  for (const doc of documents) {
    if (typeof doc.id !== 'string' || ids.has(doc.id)) throw Error('Duplicate/missing document ID');
    ids.add(doc.id);
    const url = new URL(doc.url);
    if (url.protocol !== 'https:' || !['www.yonsei.ac.kr','yonsei.ac.kr','oia.yonsei.ac.kr','uc.yonsei.ac.kr','dorm.yonsei.ac.kr','cs.yonsei.ac.kr'].includes(url.hostname)) throw Error('Non-official source');
    const key = `${doc.url}|${JSON.stringify(doc.collectionRequest || null)}`;
    if (sources.has(key)) throw Error('Duplicate source/view');
    sources.add(key);
    if (!doc.title || !doc.campus || doc.degree !== '학부' || !Number.isFinite(Date.parse(doc.fetchedAt))) throw Error(`Invalid metadata: ${doc.id}`);
    if (!Array.isArray(doc.sections) || !doc.sections.length || doc.sections.some(s => typeof s.heading !== 'string' || !s.heading.trim() || typeof s.text !== 'string' || !s.text.trim())) throw Error(`Invalid body: ${doc.id}`);
    if (['leave', 'return'].includes(doc.id)) continue; // Exact legacy shape is retained.
    if (!['휴학·복학','장학금','학사일정','수강신청','졸업','전공 신청','등록금','교환학생','성적·학점','학점인정','증명서','기숙사','출석·공결','학생 지원'].includes(doc.category)) throw Error(`Invalid category: ${doc.id}`);
    if (doc.applicableSemester !== null && !/^20\d{2}-(?:1|2|겨울|여름)$/.test(doc.applicableSemester)) throw Error(`Invalid semester: ${doc.id}`);
    for (const field of ['publishedAt','updatedAt']) if (doc[field] !== null && !/^20\d{2}-\d{2}-\d{2}$/.test(doc[field] || '')) throw Error(`Invalid ${field}`);
    if (!doc.collectionMethod || !Array.isArray(doc.attachments) || !Array.isArray(doc.warnings)) throw Error(`Missing collection metadata: ${doc.id}`);
    for (const a of doc.attachments) if (!a.name || !new URL(a.url).hostname.endsWith('.yonsei.ac.kr') || new URL(a.url).protocol!=='https:' || a.extractionStatus !== 'not_extracted' || a.text !== null) throw Error(`Invalid attachment: ${doc.id}`);
  }
  return true;
}
