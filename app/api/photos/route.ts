import { MAX_UPLOAD_BYTES, isPhotoKind } from "@/lib/photo-kinds";
import { tooManyTries } from "@/lib/server/brake";
import { fromHere } from "@/lib/server/from-here";
import { getMember } from "@/lib/server/member";
import { compress, storePhoto } from "@/lib/server/photos";

/** Photos one workspace can add in ten minutes. */
const MOST = 150;
const refuse = (status: number) => new Response(null, { status });

/**
 * Compresses a photo and keeps it in storage, in the folder of the logged-in person's workspace.
 * TODO: when products and bills are in the database, also delete photos nothing uses any more.
 */
export async function POST(request: Request) {
  if (!fromHere(request)) return refuse(403);
  const member = await getMember();
  if (!member) return refuse(401);
  const kind = new URL(request.url).searchParams.get("kind") ?? "";
  if (!isPhotoKind(kind)) return refuse(400);
  // TODO: with staff logins, let the owner choose who can change these.
  if (member.role === "staff" && kind !== "product") return refuse(403);
  if (Number(request.headers.get("content-length")) > MAX_UPLOAD_BYTES) return refuse(413);
  if (tooManyTries(`photos:${member.wid}`, MOST)) return refuse(429);
  const file = new Uint8Array(await request.arrayBuffer());
  if (file.byteLength > MAX_UPLOAD_BYTES) return refuse(413);
  const photo = await compress(file, kind);
  if (!photo) return refuse(415);
  try {
    return Response.json({ url: await storePhoto(member.wid, kind, photo) });
  } catch (error) {
    console.error("Photo was not stored:", error instanceof Error ? error.name : "unknown");
    return refuse(502);
  }
}
