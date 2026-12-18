import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const make = () =>
  new PrismaClient({
    // The connection is encrypted. Supabase signs it with its own certificate, which Node does not know, so the signer is not checked.
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 5 }),
  });

// `next dev` loads this file again after each edit. One client is kept, so connections do not pile up.
// After `prisma generate` the class is a new one, and then a new client is made.
const kept = globalThis as unknown as { bazaarDb?: ReturnType<typeof make>; bazaarClient?: unknown };
if (kept.bazaarClient !== PrismaClient) {
  void kept.bazaarDb?.$disconnect();
  Object.assign(kept, { bazaarDb: make(), bazaarClient: PrismaClient });
}
export const db = kept.bazaarDb!;

/** True when a value that must be the only one, such as a phone number, is already used. */
export const isTaken = (error: unknown) => typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";
