"use client";

import { isOfficialUrl } from "@/lib/ai-contract";
import { conciseAnswer } from "@/lib/concise-answer";
import { Fragment } from "react";
import type { AnswerBlock, SearchAnswer, OfficialExcerpt } from "@/lib/ai-contract";

function OfficialSourceList({excerpts}:{excerpts:OfficialExcerpt[]}) {
  const groups=new Map<string,OfficialExcerpt[]>();
  for(const e of excerpts){if(isOfficialUrl(e.url))groups.set(e.url,[...(groups.get(e.url)??[]),e]);}
  if(!groups.size)return null;
  return <details className="source-details tidy-sources"><summary>관련 공식 자료 ({groups.size}개)</summary><ul className="source-link-list">{[...groups].map(([url,items])=>{
    const first=items[0];
    const attachments=[...new Map(items.flatMap(e=>e.attachments??[]).filter(a=>isOfficialUrl(a.url)).map(a=>[a.url,a])).values()];
    const meta=[first.applicableSemester,first.publishedAt].filter(Boolean).join(' · ');
    return <li key={url}><a className="source-document-link" href={url} target="_blank" rel="noreferrer">{first.title} <span aria-hidden="true">↗</span></a>{meta&&<small>{meta}</small>}{first.collectionRequest?.method==='POST'&&<small>학사 일정 화면에서 해당 학기를 선택해 주세요.</small>}{first.scopeNote&&<small>{first.scopeNote}</small>}{attachments.length>0&&<details className="source-attachments"><summary>첨부자료 ({attachments.length}개)</summary><ul>{attachments.map(a=><li key={a.url}><a href={a.url} target="_blank" rel="noreferrer">{a.name} ↗</a></li>)}</ul></details>}</li>;
  })}</ul></details>;
}

function CitedText({ block }: { block: AnswerBlock }) {
  const parts = block.citations.map((citation, index) => {
    const before = block.text.slice(index === 0 ? 0 : block.citations[index - 1].end, citation.start);
    return <Fragment key={`${citation.start}-${index}`}>{before}<a className="inline-citation" href={citation.url} target="_blank" rel="noreferrer" title={citation.title}>[원문]</a></Fragment>;
  });
  return <p className="ai-answer-text">{parts}{block.text.slice(block.citations[block.citations.length - 1]?.end ?? 0)}</p>;
}

export function SearchAnswerView({ result, question = "", onlySources=false }: { result: SearchAnswer; question?: string;onlySources?:boolean }) {
  if(onlySources)return !!result.excerpts?.length&&<OfficialSourceList excerpts={result.excerpts}/>;
  const reasons = { unavailable: "AI에 연결하지 못했어요. 공식 원문을 보여드릴게요.", invalid_answer: "AI 답변의 근거를 확인하지 못해 공식 원문으로 대체했어요.", busy: "다른 답변을 생성 중이에요. 먼저 공식 원문을 확인해 주세요.", limit: "베타 AI 사용 한도에 도달했어요. 원문 검색은 계속 이용할 수 있어요.", configuration: "AI 설정을 확인해야 해요. 공식 원문 검색으로 안내합니다." };
  if (result.mode === "ollama") return <div className="search-result"><span className="search-label">공식 문서 기반 AI 요약 · 베타</span>{result.blocks.map((block, i) => <CitedText key={i} block={block} />)}<p className="source-note">공개된 일반 안내를 AI가 정리했어요. 개인의 신청 자격을 판정한 결과가 아닙니다. 특정 학기의 마감일은 해당 공지에서 확인해 주세요.</p><details className="rag-evidence"><summary>답변 근거와 공식 원문 확인</summary>{result.generation?.evidence.map((e, i) => <blockquote key={i}>{e.quote}</blockquote>)}<OfficialSourceList excerpts={result.excerpts??[]}/></details></div>;
  if (result.mode === "documents") {
    const lines=conciseAnswer(result,question);
    const applicationUrl=lines.flatMap(line=>line.text.match(/https:\/\/[^\s)<>]+/g)??[]).find(isOfficialUrl);
    return <div className="search-result">{lines.length?<div className="core-answer"><h3>핵심 안내</h3>{lines.map((line,i)=><div key={i}><small>{line.heading}</small><p>{line.text}</p><a href={line.url} target="_blank" rel="noreferrer">{line.title} · 공식 출처 ↗</a></div>)}{applicationUrl&&<a className="text-button" href={applicationUrl} target="_blank" rel="noreferrer">신청 사이트 열기 ↗</a>}</div>:<div className="search-empty"><h3>확인할 정보가 부족해요.</h3><p>{result.retrieval?.status==='available'?'찾은 자료만으로 질문의 핵심을 확인하기 어려워요. 아래 공식 자료를 확인해 주세요.':result.retrieval?.message?.replaceAll('검토된 ','')||'학기와 제도를 구체적으로 알려 주세요.'}</p></div>}{result.fallbackReason&&<p role="status">{reasons[result.fallbackReason]}</p>}{!!result.excerpts?.length&&<OfficialSourceList excerpts={result.excerpts}/>}</div>;
  }
  return <div className="search-result">
    {result.status === "answered" ? <>
      <span className="search-label">연세대학교 공식 자료 검색 결과</span>
      {result.blocks.map((block, index) => <CitedText key={index} block={block} />)}
      <div className="official-sources"><h3>답변에 인용한 공식 자료</h3>{result.sources.map(source => <a href={source.url} target="_blank" rel="noreferrer" key={source.url}><strong>{source.title} ↗</strong><span>{new URL(source.url).hostname}</span></a>)}</div>
      <p className="source-note">AI가 정리한 내용은 오류가 있을 수 있어요. 신청 전 원문에서 적용 대상과 최신 공지를 확인해 주세요.</p>
    </> : <div className="search-empty"><h3>답변을 뒷받침할 공식 근거를 확보하지 못했어요.</h3><p>캠퍼스, 학부·대학원, 해당 학기를 포함해 다시 질문해 주세요. 확인되지 않은 규정이나 날짜는 안내하지 않습니다.</p></div>}

  </div>;
}
