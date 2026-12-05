import { ProviderError, searchYonsei } from "../../../lib/ai-search";
import { searchOfficialDocuments } from "../../../lib/local-search";
import { providerConfig } from "../../../lib/provider-config";
import { canonicalQuestion, evidenceChunks, generateLocalAnswer, needsGeneration, ollamaHealth } from "../../../lib/ollama-rag";

export const maxDuration = 90;

// Pilot-only, process-local budget. Production needs a shared gateway limit.
let windowStart = Date.now();
let requests = 0;
let active = 0;
const campuses = ["신촌·국제", "미래", "아직 선택하지 않음"];
const headers = { "Cache-Control": "no-store" };
const fail = (status: number, code: string, message: string) => Response.json({ code, message }, { status, headers });

export async function GET() {
  const config = providerConfig();
  const generationReady = config.valid && (config.provider === "ollama" ? await ollamaHealth() : config.provider === "openai" && config.paidAllowed && Boolean(process.env.OPENAI_API_KEY?.trim()));
  return Response.json({ configured: true, mode: config.provider, generationReady, configurationValid: config.valid, retrievalAvailable: true }, { headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return fail(403, "ORIGIN", "이 사이트에서 다시 질문해 주세요.");
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415, "FORMAT", "질문 형식을 확인해 주세요.");
  let payload: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return fail(400, "EMPTY", "질문을 입력해 주세요.");
    const chunks: Uint8Array[] = []; let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 8192) { await reader.cancel(); return fail(413, "TOO_LONG", "질문은 1,000자 이내로 입력해 주세요."); }
      chunks.push(value);
    }
    payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return fail(400, "INVALID", "질문 형식을 확인해 주세요."); }
  if (!payload || typeof payload !== "object") return fail(400, "INVALID", "질문을 입력해 주세요.");
  const { question, campus, action } = payload as Record<string, unknown>;
  if (typeof question !== "string" || !question.trim() || question.length > 1000) return fail(400, "QUESTION", "질문을 1~1,000자 이내로 입력해 주세요.");
  if (typeof campus !== "string" || !campuses.includes(campus)) return fail(400, "CAMPUS", "캠퍼스를 다시 선택해 주세요.");
  if (action !== undefined && action !== "auto" && action !== "summarize" && action !== "retrieve") return fail(400, "ACTION", "요청 방식을 확인해 주세요.");
  const retrieved = searchOfficialDocuments(question.trim(), campus);
  // Retrieval must return before configuration, health probes or any generation.
  if (action === "retrieve") return Response.json(retrieved, { headers });
  const config = providerConfig();
  if (!config.valid) return Response.json({ ...retrieved, fallbackReason: "configuration" }, { headers });
  if (config.provider === "documents" || retrieved.status !== "answered" || !needsGeneration(question, action === "summarize")) return Response.json(retrieved, { headers });
  if (config.provider === "ollama") return Response.json(await generateLocalAnswer(retrieved, request.signal), { headers });
  if (!config.paidAllowed) return Response.json({ ...retrieved, fallbackReason: "configuration" }, { headers });
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return Response.json({ ...retrieved, fallbackReason: "configuration" }, { headers });
  if (Date.now() - windowStart > 3_600_000) { windowStart = Date.now(); requests = 0; }
  if (requests >= 30 || active >= 2) return Response.json({ ...retrieved, fallbackReason: active >= 2 ? "busy" : "limit" }, { headers });
  requests++; active++;
  try {
    // External models receive only a canonical public topic, never the raw question.
    return Response.json(await searchYonsei(canonicalQuestion(evidenceChunks(retrieved)), campus, key), { headers });
  } catch (error) {
    const reason = error instanceof ProviderError && error.status === 429 ? "limit" : error instanceof ProviderError && [401, 403].includes(error.status) ? "configuration" : "unavailable";
    return Response.json({ ...retrieved, fallbackReason: reason }, { headers });
  } finally { active--; }
}
