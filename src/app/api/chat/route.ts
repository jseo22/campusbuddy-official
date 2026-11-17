import { ProviderError, searchYonsei } from "@/lib/ai-search";
import { searchOfficialDocuments } from "@/lib/local-search";

export const maxDuration = 90;

// Pilot-only, process-local budget. Production needs a shared gateway limit.
let windowStart = Date.now();
let requests = 0;
let active = 0;
const campuses = ["신촌·국제", "미래", "아직 선택하지 않음"];
const headers = { "Cache-Control": "no-store" };
const fail = (status: number, code: string, message: string) => Response.json({ code, message }, { status, headers });

export async function GET() {
  const local = process.env.AI_PROVIDER !== "openai";
  return Response.json({ configured: local || Boolean(process.env.OPENAI_API_KEY?.trim()), mode: local ? "documents" : "openai" }, { headers });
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
  const { question, campus } = payload as Record<string, unknown>;
  if (typeof question !== "string" || !question.trim() || question.length > 1000) return fail(400, "QUESTION", "질문을 1~1,000자 이내로 입력해 주세요.");
  if (typeof campus !== "string" || !campuses.includes(campus)) return fail(400, "CAMPUS", "캠퍼스를 다시 선택해 주세요.");
  if (process.env.AI_PROVIDER !== "openai") return Response.json(searchOfficialDocuments(question.trim(), campus), { headers });
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return fail(503, "NOT_CONFIGURED", "AI 연결 설정이 아직 완료되지 않았어요. 준비 목록은 아래에서 계속 사용할 수 있어요.");
  if (Date.now() - windowStart > 3_600_000) { windowStart = Date.now(); requests = 0; }
  if (requests >= 30 || active >= 2) return fail(429, "BUSY", "지금은 질문이 많아요. 잠시 후 다시 시도해 주세요.");
  requests++; active++;
  try {
    return Response.json(await searchYonsei(question.trim(), campus, key), { headers });
  } catch (error) {
    if (error instanceof ProviderError && (error.errorType === "insufficient_quota" || ["insufficient_quota", "credit_balance_exhausted"].includes(error.code || ""))) return fail(503, "BILLING_REQUIRED", "AI 서비스의 API 크레딧이 부족해요. 관리자가 결제·사용 한도를 확인해야 합니다.");
    if (error instanceof ProviderError && [401, 403].includes(error.status)) return fail(503, "AUTH", "AI 연결 설정을 확인해야 해요. 관리자에게 알려 주세요.");
    if (error instanceof ProviderError && error.status === 429) return fail(429, "PROVIDER_LIMIT", "AI 사용 한도에 도달했어요. 잠시 후 다시 시도해 주세요.");
    return fail(502, "SEARCH_FAILED", "공식 자료를 검색하지 못했어요. 잠시 후 다시 시도해 주세요.");
  } finally { active--; }
}
