import { PHOTO_KINDS, isPhotoKind } from "@/lib/photo-kinds";
import { getMember } from "@/lib/server/member";
import { readPrivatePhoto } from "@/lib/server/photos";

/** Private photos, such as a supplier's bill. The folder comes from the login, so another business's photo can never be opened. */
export async function GET(_request: Request, { params }: RouteContext<"/api/photos/[...path]">) {
  const member = await getMember();
  if (!member || member.role === "staff") return new Response(null, { status: 404 });
  const [kind, name, ...more] = (await params).path;
  if (more.length || !name || !isPhotoKind(kind) || PHOTO_KINDS[kind].open) return new Response(null, { status: 404 });
  const photo = await readPrivatePhoto(member.wid, kind, name);
  if (!photo) return new Response(null, { status: 404 });
  // Not kept by the browser: on a shared phone, the next person to log in must not see it.
  return new Response(photo, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
