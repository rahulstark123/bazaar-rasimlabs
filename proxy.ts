import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Renews the login and keeps visitors out of the owner app. The real check, with the wid, is in lib/server/member.ts. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, httpOnly: true });
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const inside = Boolean(data?.claims);
  const { pathname } = request.nextUrl;
  const forGuests = pathname === "/login" || pathname === "/signup";
  // Forms post to the page they are on, so only opening a page is redirected.
  if (request.method !== "GET" || inside !== forGuests) return response;
  const away = NextResponse.redirect(new URL(inside ? "/dashboard" : "/login", request.url));
  for (const cookie of response.cookies.getAll()) away.cookies.set(cookie);
  return away;
}

export const config = { matcher: ["/dashboard/:path*", "/login", "/signup/:path*", "/new-password", "/api/ai", "/api/business/:path*", "/api/photos/:path*", "/api/plan/:path*"] };
