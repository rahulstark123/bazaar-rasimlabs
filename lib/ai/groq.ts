import { z } from "zod";
import { messagesFor } from "@/lib/ai/prompts";
import { answerSchemas, type AiRequest, type AiResult, type Task } from "@/lib/ai/tasks";

/** Server only. The keys are read here and never leave this file. */
const URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const TIMEOUT_MS = 20_000;
const MAX_TOKENS = 2500;

const replySchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1) });

async function once(key: string, input: AiRequest) {
  const { $schema, ...schema } = z.toJSONSchema(answerSchemas[input.task]);
  void $schema;
  return fetch(URL, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || DEFAULT_MODEL,
      messages: messagesFor(input),
      temperature: input.task === "line" ? 0.8 : 0.2,
      reasoning_effort: input.task === "ask" || input.task === "tips" ? "medium" : "low",
      max_completion_tokens: MAX_TOKENS,
      response_format: { type: "json_schema", json_schema: { name: input.task, strict: true, schema } },
    }),
  });
}

/** Asks with the first key, then with the second when the first is busy or fails. */
export async function ask(input: AiRequest): Promise<AiResult<Task>> {
  const keys = [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_FALLBACK].filter((key) => key !== undefined && key !== "") as string[];
  if (keys.length === 0) return { ok: false, error: "notSet" };
  let busy = false;
  for (const key of keys) {
    try {
      const response = await once(key, input);
      if (!response.ok) {
        busy ||= response.status === 429;
        // Only the status is written down: the body can repeat what the owner typed.
        console.error(`AI: ${input.task} failed with status ${response.status}`);
        continue;
      }
      const content = replySchema.parse(await response.json()).choices[0].message.content ?? "";
      return { ok: true, answer: answerSchemas[input.task].parse(JSON.parse(content)) };
    } catch (error) {
      console.error(`AI: ${input.task} failed, ${error instanceof Error ? error.name : "unknown"}`);
    }
  }
  return { ok: false, error: busy ? "busy" : "failed" };
}
