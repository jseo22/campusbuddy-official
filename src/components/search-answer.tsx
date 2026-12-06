"use client";

import { isOfficialUrl } from "@/lib/ai-contract";
import { conciseAnswer } from "@/lib/concise-answer";
import { Fragment } from "react";
import type { AnswerBlock, SearchAnswer, OfficialExcerpt } from "@/lib/ai-contract";

function ExcerptCard({ excerpt: e }: { excerpt: OfficialExcerpt }) {
  return <article className="official-excerpt">
    <strong>{e.title}</strong><h3>{e.heading}</h3>
    <small>{e.category} · {e.kind === "academic-calendar" ? "공식 학사일정" : e.kind === "notice" ? "개별 공지" : "일반 안내"} · 적용 학기: {e.applicableSemester || "명시 없음"} · 게시일: {e.publishedAt || "명시 없음"}</small>
    <p>{e.text}</p><a href={e.url} target="_blank" rel="noreferrer">공식 원문 보기 ↗</a>
    {e.collectionRequest?.method === "POST" && <p className="source-note">학사일정 원문은 <a href="https://www.yonsei.ac.kr/sc/373/subview.do" target="_blank" rel="noreferrer">학사일정 화면</a>에서 {e.applicableSemester} 학기를 선택해 확인하세요.</p>}
    <small>자료 수집: {new Date(e.fetchedAt).toLocaleString("ko-KR", {timeZone:"Asia/Seoul"})} · 게시일·신청 마감일과 다름</small>
    {e.scopeNote && <p className="source-note">{e.scopeNote}</p>}
    {e.warnings?.map((warning,i)=><p className="source-note" key={i}>{warning}</p>)}
    {!!e.attachments?.length && <details><summary>첨부파일 {e.attachments.length}개 · 본문 미추출, 첨부자료 확인 필요</summary><ul>{e.attachments.map(a=><li key={a.url}><a href={a.url} target="_blank" rel="noreferrer">{a.name} ↗</a> · 내용 미확인</li>)}</ul><a href={e.url} target="_blank" rel="noreferrer">공식 게시글에서 첨부 확인 ↗</a></details>}
  </article>;
}

function CitedText({ block }: { block: AnswerBlock }) {
  let offset = 0;
  const parts = block.citations.map((citation, index) => {
    const before = block.text.slice(offset, citation.start);
    offset = citation.end;
    return <Fragment key={`${citation.start}-${index}`}>{before}<a className="inline-citation" href={citation.url} target="_blank" rel="noreferrer" title={citation.title}>[원문]</a></Fragment>;
  });
  return <p className="ai-answer-text">{parts}{block.text.slice(offset)}</p>;
}

export function SearchAnswerView({ result, question = "" }: { result: SearchAnswer; question?: string }) {
  const reasons = { unavailable: "로컬 AI에 연결하지 못했어요. 공식 원문을 보여드릴게요.", invalid_answer: "AI 답변의 근거를 확인하지 못해 공식 원문으로 대체했어요.", busy: "다른 답변을 생성 중이에요. 먼저 공식 원문을 확인해 주세요.", limit: "베타 AI 사용 한도에 도달했어요. 원문 검색은 계속 이용할 수 있어요.", configuration: "AI 설정을 확인해야 해요. 공식 원문 검색으로 안내합니다." };
  if (result.mode === "ollama") return <div className="search-result"><span className="search-label">공식 문서 기반 AI 요약 · 베타</span>{result.blocks.map((block, i) => <CitedText key={i} block={block} />)}<p className="source-note">공개된 일반 안내를 AI가 정리했어요. 개인의 신청 자격을 판정한 결과가 아닙니다. 특정 학기의 마감일은 해당 공지에서 확인해 주세요.</p><details className="rag-evidence"><summary>답변 근거와 공식 원문 확인</summary>{result.generation?.evidence.map((e, i) => <blockquote key={i}>{e.quote}</blockquote>)}{result.excerpts?.map((e, i) => <article className="official-excerpt" key={i}><h3>{e.heading}</h3><p>{e.text}</p><a href={e.url} target="_blank" rel="noreferrer">{e.title} · 원문 보기 ↗</a><small>자료 수집: {new Date(e.fetchedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} · 시행일·최신성 보장 아님</small></article>)}</details><p className="search-time">로컬 모델: {result.generation?.model} · AI 요약은 오류가 있을 수 있어요.</p></div>;
  if (result.mode === "documents") {
    const lines=conciseAnswer(result,question);
    const applicationUrl=lines.flatMap(line=>line.text.match(/https:\/\/[^\s)<>]+/g)??[]).find(isOfficialUrl);
    return <div className="search-result">{lines.length?<div className="core-answer"><h3>핵심 안내</h3>{lines.map((line,i)=><div key={i}><small>{line.heading}</small><p>{line.text}</p><a href={line.url} target="_blank" rel="noreferrer">{line.title} · 공식 출처 ↗</a></div>)}{applicationUrl&&<a className="text-button" href={applicationUrl} target="_blank" rel="noreferrer">신청 사이트 열기 ↗</a>}</div>:<div className="search-empty"><h3>확인할 정보가 부족해요.</h3><p>{result.retrieval?.status==='available'?'찾은 자료만으로 질문의 핵심을 확인하기 어려워요. 아래 공식 자료를 확인해 주세요.':result.retrieval?.message||'학기와 제도를 구체적으로 알려 주세요.'}</p></div>}{result.fallbackReason&&<p role="status">{reasons[result.fallbackReason]}</p>}{!!result.excerpts?.length&&<details className="source-details"><summary>공식 자료와 상세 근거</summary>{result.excerpts.map((e,i)=><ExcerptCard key={i} excerpt={e}/>)}</details>}</div>;
  }
  return <div className="search-result">
    {result.status === "answered" ? <>
      <span className="search-label">연세대학교 공식 자료 검색 결과</span>
      {result.blocks.map((block, index) => <CitedText key={index} block={block} />)}
      <div className="official-sources"><h3>답변에 인용한 공식 자료</h3>{result.sources.map(source => <a href={source.url} target="_blank" rel="noreferrer" key={source.url}><strong>{source.title} ↗</strong><span>{new URL(source.url).hostname}</span></a>)}</div>
      <p className="source-note">AI가 정리한 내용은 오류가 있을 수 있어요. 신청 전 원문에서 적용 대상과 최신 공지를 확인해 주세요.</p>
    </> : <div className="search-empty"><h3>답변을 뒷받침할 공식 근거를 확보하지 못했어요.</h3><p>캠퍼스, 학부·대학원, 해당 학기를 포함해 다시 질문해 주세요. 확인되지 않은 규정이나 날짜는 안내하지 않습니다.</p></div>}
    <p className="search-time" hidden>검색 시각: {new Date(result.searchedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} (한국 시간) · 원문 수정일과 다를 수 있어요.</p>
  </div>;
}
