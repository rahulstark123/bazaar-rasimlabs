import { readBusiness, versionOf } from "@/lib/server/business";
import { getMember } from "@/lib/server/member";

/** All data of the logged-in person's business. With ?version=12, an empty 204 when nothing changed since then. */
export async function GET(request: Request) {
  const member = await getMember();
  if (!member) return new Response(null, { status: 401 });
  // Managers and staff get a login later, together with the rules for their shops and for cost prices. Until then only owners read this.
  if (member.role !== "owner") return new Response(null, { status: 403 });
  const headers = { "cache-control": "private, no-store" };
  const known = new URL(request.url).searchParams.get("version");
  if (known !== null && known === String(await versionOf(member.wid))) return new Response(null, { status: 204, headers });
  return Response.json(await readBusiness(member.wid), { headers });
}
