import { z } from "zod";
import { MOST_STORES } from "@/lib/plans";
import { tooManyTries } from "@/lib/server/brake";
import { fromHere } from "@/lib/server/from-here";
import { getMember } from "@/lib/server/member";
import { confirmPayment, findPayments, startPayment } from "@/lib/server/plan-payments";

const refuse = (status: number) => new Response(null, { status });
const order = z.object({ plan: z.enum(["pro", "max"]), stores: z.int().min(1).max(MOST_STORES) });
const id = z.string().regex(/^[a-z]+_[A-Za-z0-9]{6,40}$/);
const answer = z.object({ orderId: id, paymentId: id, signature: z.string().regex(/^[0-9a-f]{64}$/) });
const MOST = 30;

/** Paying for a plan: `order` asks for an amount, `confirm` follows Razorpay's answer, `check` looks for money that came later. Owners only. */
export async function POST(request: Request, { params }: RouteContext<"/api/plan/[step]">) {
  if (!fromHere(request)) return refuse(403);
  const member = await getMember();
  if (!member) return refuse(401);
  if (member.role !== "owner") return refuse(403);
  const { step } = await params;
  if (tooManyTries(`plan:${step}:${member.wid}`, MOST)) return refuse(429);
  const body: unknown = await request.json().catch(() => null);
  try {
    if (step === "check") return Response.json({ started: await findPayments(member.wid) });
    if (step === "order") {
      const sent = order.safeParse(body);
      if (!sent.success) return refuse(400);
      const start = await startPayment(member.wid, member.name, sent.data.plan, sent.data.stores);
      return Response.json(start, { status: start.ok ? 200 : 409 });
    }
    if (step === "confirm") {
      const sent = answer.safeParse(body);
      if (!sent.success) return refuse(400);
      return Response.json({ started: await confirmPayment(member.wid, sent.data) });
    }
    return refuse(404);
  } catch (error) {
    console.error("Plan payment:", step, error instanceof Error ? error.message.slice(0, 80) : "unknown");
    return refuse(502);
  }
}
