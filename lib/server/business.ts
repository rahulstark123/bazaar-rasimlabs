import "server-only";
import type { z } from "zod";
import { LISTS, changesBetween, type Changes, type ListName } from "@/lib/business/changes";
import type { Command, Focus } from "@/lib/business/commands";
import type { ErrorCode, Member, Product, Shop, State, Variant } from "@/lib/inventory/model";
import { newLook } from "@/lib/online/look";
import { newPaySettings, type PayAccount } from "@/lib/payments";
import { canUse, currentPlan, outgrown } from "@/lib/plans";
import { db } from "@/lib/server/db";
import { isPhotoOf } from "@/lib/server/photos";
import { PAY_ACCOUNTS, TABLES, VARIANTS, deleteRows, selectRows, writeRows } from "@/lib/server/tables";

/**
 * Reads and changes the data of one business. The wid always comes from the login (or, for customers, from the shop's
 * own address), never from what was sent.
 */

type Db = Pick<typeof db, "$queryRawUnsafe" | "$executeRawUnsafe">;
export type Business = { version: number; name: string; state: State };

const OWNER_ID = "owner";
/** The newest of a kind is always read too, because the next number follows from it. */
const newest = (name: string, where = "true") => `"id" = (select "id" from "${name}" where "wid" = $1::int and ${where} order by "at" desc limit 1)`;
const theCustomer = `$4::text, (select "customerId" from "sales" where "wid" = $1::int and "id" = $3::text), (select "customerId" from "customer_payments" where "wid" = $1::int and "id" = $5::text)`;
const buying = "$2::bool or $7::bool";

/**
 * One question for everything, so the database is asked once. The parts of `Focus` are $2 to $9.
 * The ledger grows with every sale, so only its sums are read unless $10 is true.
 */
const READ = `select
  w."version", w."name", w."nextId", w."plan", w."planStores", w."planUntil", w."timeZone", w."pay",
  (select json_build_object('name', m."name", 'phone', coalesce(m."phone", '')) from "members" m where m."wid" = w."wid" and m."role" = 'owner' order by m."id" limit 1) as "owner",
  ${selectRows(TABLES.shops)} as "shops",
  ${selectRows(TABLES.products)} as "products",
  ${selectRows(VARIANTS)} as "variants",
  ${selectRows(TABLES.members)} as "members",
  ${selectRows(PAY_ACCOUNTS)} as "accounts",
  case when $10::bool then ${selectRows(TABLES.entries)}
    else (select coalesce(json_agg(r), '[]'::json) from (select "variantId", "shopId", sum("change") as "change" from "stock_entries" where "wid" = $1::int group by 1, 2) r) end as "entries",
  ${selectRows(TABLES.sales, `$2::bool or "id" = $3::text or "returnOf" = $3::text or "customerId" in (${theCustomer}) or ${newest("sales", `"returnOf" is null and "orderId" is null`)} or ${newest("sales", `"returnOf" is not null`)}`)} as "sales",
  ${selectRows(TABLES.customers, `$2::bool or $6::bool or "id" in (${theCustomer})`)} as "customers",
  ${selectRows(TABLES.customerPayments, `$2::bool or "id" = $5::text or "customerId" in (${theCustomer})`)} as "customerPayments",
  ${selectRows(TABLES.webOrders, `$2::bool or "id" = $8::text or "status" in ('new', 'accepted', 'packed', 'ready') or ${newest("web_orders")}`)} as "webOrders",
  ${selectRows(TABLES.transfers, `$2::bool or "id" = $9::text or "status" = 'sent' or ${newest("transfers")}`)} as "transfers",
  ${selectRows(TABLES.vendors, buying)} as "vendors",
  ${selectRows(TABLES.orders, buying)} as "orders",
  ${selectRows(TABLES.bills, buying)} as "bills",
  ${selectRows(TABLES.payments, buying)} as "payments",
  (select "resultId" from "saved_requests" where "wid" = $1::int and "key" = $11::uuid) as "done"
from "workspaces" w where w."wid" = $1::int`;

type Found = Omit<State, "shops" | "products" | "pay" | "planUntil"> & {
  planUntil: Date | null;
  version: number;
  name: string;
  done: string | null;
  owner: { name: string; phone: string } | null;
  pay: Omit<State["pay"], "accounts"> | null;
  accounts: (PayAccount & { position: number })[];
  shops: (Pick<Shop, "id" | "name" | "city" | "state"> & Omit<Shop["online"], "look"> & { look: Shop["online"]["look"] | null })[];
  products: Omit<Product, "variants">[];
  variants: (Variant & { productId: string; position: number })[];
};

const numberOf = ({ id }: { id: string }) => Number(id.slice(1));
const newestFirst = <T extends { id: string }>(rows: T[]) => rows.sort((a, b) => numberOf(b) - numberOf(a));
const oldestFirst = <T extends { id: string }>(rows: T[]) => rows.sort((a, b) => numberOf(a) - numberOf(b));
const inPlace = <T extends { position: number }>(rows: T[]) => rows.sort((a, b) => a.position - b.position);

async function read(from: Db, wid: number, focus: Focus, { ledger = false, key = null }: { ledger?: boolean; key?: string | null } = {}) {
  const { all = false, sale = null, customer = null, taken = null, people = false, buying: vendors = false, webOrder = null, transfer = null } = focus;
  const [found] = await from.$queryRawUnsafe<Found[]>(READ, wid, all, sale, customer, taken, people, vendors, webOrder, transfer, ledger, key);
  if (!found) throw new Error("No such workspace");
  const shops = oldestFirst(found.shops).map<Shop>(({ id, name, city, state: region, ...online }) => ({ id, name, city, state: region, online: { ...online, look: { ...newLook(), ...online.look } } }));
  const options = Map.groupBy(inPlace(found.variants), (variant) => variant.productId);
  const owner: Member[] = found.owner ? [{ ...found.owner, id: OWNER_ID, role: "owner", shopIds: shops.map((shop) => shop.id), seesCost: true }] : [];
  const state: State = {
    nextId: found.nextId,
    plan: found.plan,
    planStores: found.planStores,
    planUntil: found.planUntil?.toISOString() ?? null,
    timeZone: found.timeZone,
    shops,
    products: newestFirst(found.products).map((product) => ({
      ...product,
      variants: (options.get(product.id) ?? []).map(({ id, label, sku, barcode, mrp, price, cost }) => ({ id, label, sku, barcode, mrp, price, cost })),
    })),
    // The sums are only added up again, never saved, so their other fields do not matter.
    entries: ledger ? newestFirst(found.entries) : found.entries.map((sum, position) => ({ ...sum, id: `sum${position}`, at: "", by: "", kind: "opening", reason: "" })),
    sales: newestFirst(found.sales),
    customers: oldestFirst(found.customers),
    customerPayments: newestFirst(found.customerPayments),
    webOrders: newestFirst(found.webOrders),
    transfers: newestFirst(found.transfers),
    vendors: oldestFirst(found.vendors),
    orders: newestFirst(found.orders),
    bills: newestFirst(found.bills),
    payments: newestFirst(found.payments),
    members: [...owner, ...oldestFirst(found.members)],
    pay: { ...newPaySettings(), ...found.pay, accounts: inPlace(found.accounts).map(({ id, name, upi, photo, shopIds }) => ({ id, name, upi, photo, shopIds })) },
  };
  return { version: found.version, name: found.name, state, done: found.done };
}

/** Everything the owner app shows. */
export async function readBusiness(wid: number): Promise<Business> {
  const { version, name, state } = await read(db, wid, { all: true }, { ledger: true });
  return { version, name, state };
}

/** What a customer's page is made from. It still has private things in it: pick what may be shown. */
export async function readForCustomers(wid: number, focus: Focus = {}): Promise<{ name: string; state: State }> {
  const { name, state } = await read(db, wid, focus);
  return { name, state };
}

export const versionOf = async (wid: number) => (await db.workspace.findUnique({ where: { wid }, select: { version: true } }))?.version ?? null;

/** Rows that others point to are written first and taken away last. */
const FIRST: ListName[] = ["shops", "products", "customers", "vendors"];
const WRITE_ORDER = [...FIRST, ...LISTS.filter((list) => !FIRST.includes(list))];

async function write(to: Db, wid: number, { put, gone, pay }: Changes, before: State) {
  const save = (target: Parameters<typeof writeRows>[0], rows: unknown[]) => to.$executeRawUnsafe(writeRows(target), wid, JSON.stringify(rows));
  for (const list of WRITE_ORDER) {
    if (!put[list]) continue;
    switch (list) {
      case "shops":
        await save(TABLES.shops, put.shops!.map(({ online, ...shop }) => ({ ...shop, ...online })));
        break;
      case "products":
        await save(TABLES.products, put.products!);
        await save(VARIANTS, put.products!.flatMap(({ id: productId, variants }) => variants.map((variant, position) => ({ ...variant, productId, position }))));
        break;
      case "members":
        await save(TABLES.members, put.members!.filter((member) => member.role !== "owner"));
        break;
      default:
        await save(TABLES[list], put[list]);
    }
  }
  if (pay) {
    const { accounts, ...settings } = pay;
    const removed = before.pay.accounts.map(({ id }) => id).filter((id) => !accounts.some((account) => account.id === id));
    if (removed.length) await to.$executeRawUnsafe(deleteRows(PAY_ACCOUNTS), wid, removed);
    await save(PAY_ACCOUNTS, accounts.map((account, position) => ({ ...account, position })));
    await to.$executeRawUnsafe(`update "workspaces" set "pay" = $2::text::jsonb where "wid" = $1::int`, wid, JSON.stringify(settings));
  }
  for (const list of WRITE_ORDER.toReversed()) {
    const ids = gone[list];
    // Entries are only ever read as sums here. Those of a deleted shop go away with the shop, in the database.
    if (ids && list !== "entries") await to.$executeRawUnsafe(deleteRows(TABLES[list]), wid, ids);
  }
}

export type Reply =
  | { ok: true; id: string; version: number; /** Null when the screen must read everything again. */ changes: Changes | null }
  | { ok: false; error: ErrorCode; variantId?: string };

const NO_ROOM = { stores: "planStores", products: "planProducts", staff: "planStaff" } as const;

/** The code of a new shop can already be in use by another business. Then all of it is tried again, with a new code. */
const CODE_TRIES = 3;
const isCodeTaken = (error: unknown) => error instanceof Error && /23505|shops_code_key/.test(`${error.message} ${JSON.stringify((error as { meta?: unknown }).meta ?? "")}`);

/**
 * Makes one change. The workspace is locked while the rules run, so two phones can never sell the last piece twice or
 * use the same bill number. Either all of it is saved or nothing. The same `key` sent again is not saved again.
 */
export async function runCommand<In extends z.ZodType>(wid: number, by: string, command: Command<In>, input: z.output<In>, key: string): Promise<Reply> {
  if (command.photos?.(input).some(([kind, url]) => url && !isPhotoOf(wid, kind, url))) return { ok: false, error: "unknown" };
  const focus = command.focus?.(input) ?? {};
  const attempt = () =>
    db.$transaction(
      async (tx): Promise<Reply> => {
        await tx.$queryRawUnsafe(`select 1 as "locked" from "workspaces" where "wid" = $1::int for update`, wid);
        const { state, version, done } = await read(tx, wid, focus, { key });
        if (done !== null) return { ok: true, id: done, version, changes: null };
        const needed = command.needs?.(input);
        if (needed && !canUse(currentPlan(state), needed)) return { ok: false, error: "planFeature" };
        const outcome = command.run(state, input, { by, at: new Date().toISOString() });
        if (!outcome.ok) return { ok: false, error: outcome.error, variantId: outcome.variantId };
        const over = outgrown(state, outcome.state);
        if (over) return { ok: false, error: NO_ROOM[over] };
        const changes = changesBetween(state, outcome.state);
        await write(tx, wid, changes, state);
        await tx.$executeRawUnsafe(`update "workspaces" set "nextId" = $2::int, "timeZone" = $3, "version" = "version" + 1 where "wid" = $1::int`, wid, outcome.state.nextId, outcome.state.timeZone);
        await tx.$executeRawUnsafe(
          `with "old" as (delete from "saved_requests" where "wid" = $1::int and "createdAt" < now() - interval '2 days') insert into "saved_requests" ("wid", "key", "resultId") values ($1::int, $2::uuid, $3::text)`,
          wid,
          key,
          outcome.id,
        );
        return { ok: true, id: outcome.id, version: version + 1, changes: changes.gone.shops ? null : changes };
      },
      { maxWait: 8_000, timeout: 20_000 },
    );
  for (let left = CODE_TRIES; ; left--) {
    try {
      return await attempt();
    } catch (error) {
      if (!isCodeTaken(error) || left === 1) throw error;
    }
  }
}
