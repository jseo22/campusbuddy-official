import type { SearchAnswer } from "./ai-contract";
import { isOfficialUrl } from "./ai-contract";
export type EvidenceChunk = NonNullable<SearchAnswer["excerpts"]>[number] & { sourceId: string };
export function evidenceChunks(result: SearchAnswer): EvidenceChunk[] {
  return (result.excerpts || []).filter(e => isOfficialUrl(e.url)).slice(0, 3).map((e, i) => ({ ...e, text: e.text.slice(0, 1000), sourceId: `S${i + 1}` }));
}
export function hasUnsupportedNumbers(text: string, quote: string) {
  const numbers: string[] = quote.match(/\d+(?:\.\d+)?/g) || [];
  return (text.match(/\d+(?:\.\d+)?/g) || []).some(n => !numbers.includes(n));
}
