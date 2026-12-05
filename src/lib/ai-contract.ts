export type Citation = { start: number; end: number; url: string; title: string };
export type AnswerBlock = { text: string; citations: Citation[] };
export type OfficialExcerpt = { title: string; heading: string; text: string; url: string; fetchedAt: string; documentId?: string; category?: string; kind?: string; applicableSemester?: string | null; publishedAt?: string | null; updatedAt?: string | null; attachments?: { name: string; url: string; extractionStatus: string; text: null }[]; warnings?: string[]; scopeNote?: string | null; periodStatus?: "unknown"; collectionRequest?: {method:string;parameters:Record<string,string>|null} };
export type SearchAnswer = {
  coverage?: { documents: number; sections: number; attachments: number };
  retrieval?: { status: "available" | "insufficient" | "unsupported" | "not_found"; message: string };
  mode?: "documents" | "ollama" | "openai";
  fallbackReason?: "unavailable" | "invalid_answer" | "busy" | "limit" | "configuration";
  generation?: { model: string; evidence: { sourceId: string; quote: string }[] };
  excerpts?: OfficialExcerpt[];
  status: "answered" | "no_evidence";
  blocks: AnswerBlock[];
  sources: { url: string; title: string }[];
  searchedAt: string;
};

export function isOfficialUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      ["yonsei.ac.kr", "yonsei.kr"].some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
  } catch { return false; }
}

// Responses are untrusted input. A search call and usable official citations are
// mandatory; source-less completions must never appear as verified answers.
export function parseSearchResponse(value: unknown, searchedAt: string): SearchAnswer {
  const empty: SearchAnswer = { status: "no_evidence", blocks: [], sources: [], searchedAt };
  if (!value || typeof value !== "object") return empty;
  const response = value as Record<string, unknown>;
  if (response.status !== "completed" || !Array.isArray(response.output)) return empty;
  if (!response.output.some(item => item?.type === "web_search_call" && item.status === "completed")) return empty;
  const blocks: AnswerBlock[] = [];
  const sources = new Map<string, { url: string; title: string }>();
  for (const item of response.output) {
    if (item?.type !== "message" || item.role !== "assistant" || !Array.isArray(item.content)) continue;
    for (const content of item.content) {
      if (content?.type !== "output_text" || typeof content.text !== "string") continue;
      const citations: Citation[] = [];
      for (const annotation of Array.isArray(content.annotations) ? content.annotations : []) {
        if (annotation?.type !== "url_citation") continue;
        if (typeof annotation.url !== "string" || !isOfficialUrl(annotation.url)) return empty;
        const { start_index: start, end_index: end } = annotation;
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > content.text.length) return empty;
        const title = typeof annotation.title === "string" ? annotation.title : "연세대학교 공식 자료";
        citations.push({ start, end, url: annotation.url, title });
        sources.set(annotation.url, { url: annotation.url, title });
      }
      citations.sort((a, b) => a.start - b.start || a.end - b.end);
      if (citations.some((citation, index) => index > 0 && citation.start < citations[index - 1].end)) return empty;
      blocks.push({ text: content.text, citations });
    }
  }
  if (!sources.size || !blocks.some(block => block.text.trim())) return empty;
  return { status: "answered", blocks, sources: [...sources.values()], searchedAt };
}
