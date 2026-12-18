import { AI_ERRORS, answerSchemas, type AiError, type AiRequest, type AiResult, type Answer } from "@/lib/ai/tasks";

/** Asks this app's own server, which holds the keys. */
export async function askAi<R extends AiRequest>(request: R): Promise<AiResult<R["task"]>> {
  try {
    const response = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) });
    const reply = (await response.json()) as { ok: boolean; answer?: unknown; error?: AiError };
    if (!reply.ok) return { ok: false, error: reply.error && AI_ERRORS.includes(reply.error) ? reply.error : "failed" };
    return { ok: true, answer: answerSchemas[request.task].parse(reply.answer) as Answer<R["task"]> };
  } catch {
    return { ok: false, error: navigator.onLine ? "failed" : "offline" };
  }
}
