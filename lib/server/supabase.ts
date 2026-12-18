import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Supabase for the person who made this request. It holds the login only; business data goes through lib/server/db.ts. */
export async function supabase() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, httpOnly: true });
        } catch {
          // Pages cannot set cookies. proxy.ts renews the login before a page opens.
        }
      },
    },
  });
}
