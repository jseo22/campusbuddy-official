export type Provider = "documents" | "ollama" | "openai";

export function providerConfig(env: NodeJS.ProcessEnv = process.env): { provider: Provider; valid: boolean; paidAllowed: boolean } {
  const value = env.AI_PROVIDER || "documents";
  const valid = ["documents", "ollama", "openai"].includes(value);
  return { provider: valid ? value as Provider : "documents", valid, paidAllowed: env.ALLOW_PAID_AI === "true" };
}

export function ollamaConfig(env: NodeJS.ProcessEnv = process.env) {
  const url = new URL(env.OLLAMA_BASE_URL || "http://127.0.0.1:11434");
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error("Only local Ollama is supported");
  const model = env.OLLAMA_MODEL || "qwen3:1.7b";
  if (!/^[a-z0-9._-]+:[a-z0-9._-]+$/i.test(model) || /cloud/i.test(model)) throw new Error("A local model tag is required");
  return { baseUrl: url.origin, model };
}
