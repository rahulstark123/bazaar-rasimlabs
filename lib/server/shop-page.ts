import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { placeOrder } from "@/lib/business/commands";
import { publicOrder, publicShop, type PublicOrder, type PublicShop } from "@/lib/online/page";
import { readForCustomers, runCommand, type Reply } from "@/lib/server/business";
import { db } from "@/lib/server/db";
import { getMember } from "@/lib/server/member";
import { isShopCode } from "@/lib/slug";

/** The business behind a shop's address. This is the only place where a wid does not come from a login. */
const findShop = async (code: string) => (isShopCode(code) ? db.shop.findUnique({ where: { code }, select: { wid: true, id: true, live: true } }) : null);

/** The page of a shop for its customers. Null when there is no such shop. Read once for each visit. */
export const readShopPage = cache(async (code: string): Promise<PublicShop | { closed: true; shop: null } | null> => {
  await connection();
  const found = await findShop(code);
  if (!found) return null;
  // A closed page is shown to nobody but its owner, who sees it inside the design screen.
  if (!found.live && (await getMember())?.wid !== found.wid) return { closed: true, shop: null };
  const { name, state } = await readForCustomers(found.wid);
  const shop = state.shops.find((item) => item.id === found.id);
  return shop ? publicShop(name, state, shop) : null;
});

const fromPage = placeOrder.input;
export type OrderReply = { ok: true; token: string } | Extract<Reply, { ok: false }>;

/** Takes an order from a shop's page. Prices and stock are worked out again here, never taken from the browser. */
export async function placeOrderAt(code: string, typed: object, key: string): Promise<OrderReply | null> {
  const found = await findShop(code);
  if (!found?.live) return { ok: false, error: "shopPaused" };
  const input = fromPage.safeParse({ ...typed, shopId: found.id });
  if (!input.success) return null;
  const reply = await runCommand(found.wid, "", placeOrder, input.data, key);
  if (!reply.ok) return reply;
  const { token } = await db.webOrder.findUniqueOrThrow({ where: { wid_id: { wid: found.wid, id: reply.id } }, select: { token: true } });
  return { ok: true, token };
}

/** The order behind the secret link a customer got. `code` makes sure that it is opened on the page of the right shop. */
export async function readOrder(token: string, code?: string): Promise<PublicOrder | null> {
  if (!z.uuid().safeParse(token).success) return null;
  const found = await db.webOrder.findUnique({ where: { token }, select: { wid: true, id: true, shop: { select: { code: true } } } });
  if (!found || (code !== undefined && found.shop.code !== code)) return null;
  const { state } = await readForCustomers(found.wid, { webOrder: found.id });
  const order = state.webOrders.find((item) => item.id === found.id);
  return order ? publicOrder(state, order) : null;
}
