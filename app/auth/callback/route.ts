import { NextResponse, type NextRequest } from "next/server";
import { supabase } from "@/lib/server/supabase";

/** Links in our emails come here. Only these pages can be next, so the link cannot send anyone to another website. */
const NEXT = ["/new-password", "/signup/shop"];

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const wanted = request.nextUrl.searchParams.get("next") ?? "";
  const next = NEXT.includes(wanted) ? wanted : "/dashboard";
  if (code) {
    const { error } = await (await supabase()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  // An old link, or one opened in another browser. A new email address is confirmed all the same.
  return NextResponse.redirect(new URL(next === "/new-password" ? "/login?note=old-link" : "/login?note=log-in", request.url));
}
