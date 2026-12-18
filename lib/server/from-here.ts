import "server-only";

/** Browsers always send Origin with a POST, so another website cannot use our addresses in a logged-in person's browser. */
export function fromHere(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}
