import { ask } from "@/lib/ai/groq";
import { giveAiUseBack, takeAiUse } from "@/lib/server/ai-uses";
import { fromHere } from "@/lib/server/from-here";
import { getMember } from "@/lib/server/member";
import { requestSchema, type AiError } from "@/lib/ai/tasks";

const MAX_BYTES = 40_000;
const MINUTE_MS = 60_000;
/** For each business, and for everyone together, in one minute. */
const LIMIT = { one: 10, all: 25 };
const seen: { at: number; who: string }[] = [];

const STATUS: Record<AiError, number> = { notSet: 503, busy: 429, failed: 502, offline: 503, tooMuch: 400, plan: 403, used: 429 };
const fail = (error: AiError) => Response.json({ ok: false, error }, { status: STATUS[error] });

/** A small brake for each business, kept in this server's memory. */
function tooMany(who: string, now = Date.now()) {
  while (seen.length && seen[0].at < now - MINUTE_MS) seen.shift();
  if (seen.length >= LIMIT.all || seen.filter((item) => item.who === who).length >= LIMIT.one) return true;
  seen.push({ at: now, who });
  return false;
}

export async function POST(request: Request) {
  if (!fromHere(request)) return new Response(null, { status: 403 });
  const member = await getMember();
  if (!member) return new Response(null, { status: 401 });
  const body = await request.text();
  if (body.length > MAX_BYTES) return fail("tooMuch");
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return fail("tooMuch");
  }
  const input = requestSchema.safeParse(json);
  if (!input.success) return fail("tooMuch");
  if (tooMany(String(member.wid))) return fail("busy");
  const use = await takeAiUse(member.wid);
  if (!use.ok) return fail(use.why);
  const result = await ask(input.data);
  if (!result.ok) await giveAiUseBack(member.wid, use.day);
  return result.ok ? Response.json(result) : fail(result.error);
}
