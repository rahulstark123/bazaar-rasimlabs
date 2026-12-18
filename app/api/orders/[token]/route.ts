import { readOrder } from "@/lib/server/shop-page";

/** What happened to an order, for the customer who has its link. */
export async function GET(_request: Request, { params }: RouteContext<"/api/orders/[token]">) {
  const order = await readOrder((await params).token);
  return order ? Response.json(order, { headers: { "cache-control": "private, no-store" } }) : new Response(null, { status: 404 });
}
