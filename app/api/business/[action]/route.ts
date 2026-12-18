import { z } from "zod";
import { commands, isCommand, type Command } from "@/lib/business/commands";
import { runCommand } from "@/lib/server/business";
import { fromHere } from "@/lib/server/from-here";
import { getMember } from "@/lib/server/member";

const MAX_LENGTH = 200_000;
/** `key` is made by the browser for each press of a button, so a change sent twice is saved once. */
const envelope = z.object({ key: z.uuid(), input: z.unknown() });

/** Makes one change, such as POST /api/business/sell. The list of actions is in lib/business/commands.ts. */
export async function POST(request: Request, { params }: RouteContext<"/api/business/[action]">) {
  if (!fromHere(request)) return new Response(null, { status: 403 });
  const member = await getMember();
  if (!member) return new Response(null, { status: 401 });
  if (member.role !== "owner") return new Response(null, { status: 403 });
  const { action } = await params;
  if (!isCommand(action)) return new Response(null, { status: 404 });
  const body = await request.text();
  if (body.length > MAX_LENGTH) return new Response(null, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }
  const sent = envelope.safeParse(json);
  const command = commands[action] as Command;
  const input = command.input.safeParse(sent.data?.input);
  if (!sent.success || !input.success) {
    // Only where the problem is, never what was typed.
    console.error("Refused:", action, input.error?.issues.map((issue) => issue.path.join(".") || issue.code).join(", "));
    return new Response(null, { status: 400 });
  }
  try {
    const reply = await runCommand(member.wid, member.name, command, input.data, sent.data.key);
    return Response.json(reply, { status: reply.ok ? 200 : 409 });
  } catch (error) {
    console.error("Saving failed:", action, error instanceof Error ? error.name : "unknown", (error as { code?: string }).code ?? "");
    return new Response(null, { status: 500 });
  }
}
