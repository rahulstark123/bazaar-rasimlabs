import { z } from "zod";
import { tooManyTries } from "@/lib/server/brake";
import { fromHere } from "@/lib/server/from-here";
import { placeOrderAt } from "@/lib/server/shop-page";

const MAX_LENGTH = 20_000;
/** In ten minutes. Many phones share one internet address in India, so that limit is wide. */
const MOST = { address: 40, phone: 6, shop: 300 };
const envelope = z.looseObject({ key: z.uuid(), phone: z.string().max(20) });
const refuse = (status: number) => new Response(null, { status });

/** A customer's order from a shop's page. Nobody has to log in for this, so it is checked and slowed down here. */
export async function POST(request: Request, { params }: RouteContext<"/api/shop/[code]/orders">) {
  if (!fromHere(request)) return refuse(403);
  const { code } = await params;
  const body = await request.text();
  if (body.length > MAX_LENGTH) return refuse(413);
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return refuse(400);
  }
  const sent = envelope.safeParse(json);
  if (!sent.success) return refuse(400);
  const { key, ...typed } = sent.data;
  const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  if (tooManyTries(`order:${address}`, MOST.address) || tooManyTries(`order:${code}:${typed.phone}`, MOST.phone) || tooManyTries(`order:${code}`, MOST.shop)) return refuse(429);
  try {
    const reply = await placeOrderAt(code, typed, key);
    return reply ? Response.json(reply, { status: reply.ok ? 200 : 409 }) : refuse(400);
  } catch (error) {
    console.error("An online order was not saved:", error instanceof Error ? error.name : "unknown", (error as { code?: string }).code ?? "");
    return refuse(500);
  }
}
