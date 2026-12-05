"use client";

import { Fragment } from "react";
import type { AnswerBlock, SearchAnswer } from "@/lib/ai-contract";

function CitedText({ block }: { block: AnswerBlock }) {
  let offset = 0;
  const parts = block.citations.map((citation, index) => {
    const before = block.text.slice(offset, citation.start);
    offset = citation.end;
    return <Fragment key={`${citation.start}-${index}`}>{before}<a className="inline-citation" href={citation.url} target="_blank" rel="noreferrer" title={citation.title}>[원문]</a></Fragment>;
  });
  return <p className="ai-answer-text">{parts}{block.text.slice(offset)}</p>;
}

export function SearchAnswerView({ result }: { result: SearchAnswer }) {
  const reasons = { unavailable: "로컬 AI에 연결하지 못했어요. 공식 원문을 보여드릴게요.", invalid_answer: "AI 답변의 근거를 확인하지 못해 공식 원문으로 대체했어요.", busy: "다른 답변을 생성 중이에요. 먼저 공식 원문을 확인해 주세요.", limit: "베타 AI 사용 한도에 도달했어요. 원문 검색은 계속 이용할 수 있어요.", configuration: "AI 설정을 확인해야 해요. 공식 원문 검색으로 안내합니다." };
  if (result.mode === "ollama") return <div className="search-result"><span className="search-label">공식 문서 기반 AI 요약 · 베타</span>{result.blocks.map((block, i) => <CitedText key={i} block={block} />)}<p className="source-note">공개된 일반 안내를 AI가 정리했어요. 개인의 신청 자격을 판정한 결과가 아닙니다. 특정 학기의 마감일은 해당 공지에서 확인해 주세요.</p><details className="rag-evidence"><summary>답변 근거와 공식 원문 확인</summary>{result.generation?.evidence.map((e, i) => <blockquote key={i}>{e.quote}</blockquote>)}{result.excerpts?.map((e, i) => <article className="official-excerpt" key={i}><h3>{e.heading}</h3><p>{e.text}</p><a href={e.url} target="_blank" rel="noreferrer">{e.title} · 원문 보기 ↗</a><small>자료 수집: {new Date(e.fetchedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} · 시행일·최신성 보장 아님</small></article>)}</details><p className="search-time">로컬 모델: {result.generation?.model} · AI 요약은 오류가 있을 수 있어요.</p></div>;
  if (result.mode === "documents") return <div className="search-result">{result.retrieval && <p role="status" className="source-note">{result.retrieval.message}</p>}{result.fallbackReason && <p className="search-error" role="status">{reasons[result.fallbackReason]}</p>}<span className="search-label">공식 자료 검색 · 원문 발췌</span><p className="source-note">현재 수집 범위는 신촌·국제캠퍼스 학부 휴학·복학 일반 안내입니다. AI 생성 답변이 아니라 저장된 공식 안내의 관련 문단을 보여드려요. 특정 학기 신청 마감일과 최신 변경사항은 원문·해당 학기 공지에서 확인해 주세요.</p>{result.status === "answered" ? result.excerpts?.map((excerpt, i) => <article className="official-excerpt" key={`${excerpt.url}-${i}`}><h3>{excerpt.heading}</h3><p>{excerpt.text}</p><a href={excerpt.url} target="_blank" rel="noreferrer">{excerpt.title} · 원문 보기 ↗</a><small>자료 수집: {new Date(excerpt.fetchedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} · 원문 수정일 아님</small></article>) : <div className="search-empty"><h3>현재 수집한 자료에서 찾지 못했어요.</h3><p>지금은 신촌·국제캠퍼스 학부의 휴학·복학 일반 안내만 검색할 수 있어요. 미래캠퍼스·대학원·장학금 등의 자료는 아직 수집하지 않았습니다.</p></div>}<p className="search-time">저장 문서 검색 시각: {new Date(result.searchedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</p></div>;
  return <div className="search-result">
    {result.status === "answered" ? <>
      <span className="search-label">연세대학교 공식 자료 검색 결과</span>
      {result.blocks.map((block, index) => <CitedText key={index} block={block} />)}
      <div className="official-sources"><h3>답변에 인용한 공식 자료</h3>{result.sources.map(source => <a href={source.url} target="_blank" rel="noreferrer" key={source.url}><strong>{source.title} ↗</strong><span>{new URL(source.url).hostname}</span></a>)}</div>
      <p className="source-note">AI가 정리한 내용은 오류가 있을 수 있어요. 신청 전 원문에서 적용 대상과 최신 공지를 확인해 주세요.</p>
    </> : <div className="search-empty"><h3>답변을 뒷받침할 공식 근거를 확보하지 못했어요.</h3><p>캠퍼스, 학부·대학원, 해당 학기를 포함해 다시 질문해 주세요. 확인되지 않은 규정이나 날짜는 안내하지 않습니다.</p></div>}
    <p className="search-time">검색 시각: {new Date(result.searchedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} (한국 시간) · 원문 수정일과 다를 수 있어요.</p>
  </div>;
}
