import type { ListName } from "@/lib/business/changes";

/**
 * The columns of each business table. They have the same names as the fields of the types in lib/inventory, so a row
 * is read and written without translating it. Change them together with prisma/schema.prisma. Every query filters by wid.
 */
type Table = { table: string; columns: string[]; /** Times, read as 2026-12-17T05:30:00.000Z. */ times: string[] };
const table = (name: string, columns: string, times: string[] = []): Table => ({ table: name, columns: columns.split(" "), times });

export const TABLES: Record<ListName, Table> = {
  shops: table("shops", "id name city state code slug live paused tagline hours address phone pickup delivery area fee freeFrom minimum hidden look"),
  products: table("products", "id name category brand unit gst hsn photos about lowAt batch expiry"),
  entries: table("stock_entries", "id at by shopId variantId kind change reason", ["at"]),
  sales: table("sales", "id number at by shopId lines discount fee total paid customerId orderId returnOf cancelled reason", ["at"]),
  customers: table("customers", "id name phone address note opening"),
  customerPayments: table("customer_payments", "id customerId shopId at by amount mode note cancelled", ["at"]),
  webOrders: table("web_orders", "id number shopId at way name phone address note payment paid lines fee total status reason steps", ["at"]),
  transfers: table("transfers", "id number fromId toId at by note status lines loss reason ended", ["at"]),
  vendors: table("vendors", "id name contact phone gstin address city productIds termDays opening upi account ifsc note"),
  orders: table("purchase_orders", "id number vendorId shopId at by expected note lines stage reason", ["at"]),
  bills: table("purchase_bills", "id kind number vendorId shopId orderId date due at by gstMode lines charges discount roundOff total photo note cancelled", ["at"]),
  payments: table("vendor_payments", "id vendorId billId date at by amount mode reference cancelled", ["at"]),
  // The owner is not in here: people with a login are in "members".
  members: table("staff", "id name phone role shopIds seesCost"),
};
export const VARIANTS = table("variants", "id productId position label sku barcode mrp price cost");
export const PAY_ACCOUNTS = table("pay_accounts", "id position name upi photo shopIds");

/** Rows as a JSON list. `$1` is the wid. */
export function selectRows({ table: name, columns, times }: Table, where = "true"): string {
  const fields = columns.map((column) => (times.includes(column) ? `to_char("${column}" at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "${column}"` : `"${column}"`));
  return `(select coalesce(json_agg(r), '[]'::json) from (select ${fields.join(", ")} from "${name}" where "wid" = $1::int and (${where})) r)`;
}

/** Adds rows or changes them. `$1` is the wid, `$2` the rows as JSON. */
export function writeRows({ table: name, columns }: Table): string {
  const list = columns.map((column) => `"${column}"`).join(", ");
  const update = columns.filter((column) => column !== "id").map((column) => `"${column}" = excluded."${column}"`);
  return `insert into "${name}" ("wid", ${list}) select $1::int, ${list} from jsonb_populate_recordset(null::"${name}", $2::text::jsonb) on conflict ("wid", "id") do update set ${update.join(", ")}`;
}

/** `$1` is the wid, `$2` the ids. */
export const deleteRows = ({ table: name }: Table) => `delete from "${name}" where "wid" = $1::int and "id" = any($2::text[])`;
