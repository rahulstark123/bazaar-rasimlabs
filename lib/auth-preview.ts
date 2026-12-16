import { content } from "@/data/content";

/**
 * Stand-ins for the account server. They wait a moment, so loading states can be seen, and send or save nothing.
 * TODO: replace each one with a real server call. The forms need no other change.
 */
export type Result = { ok: true } | { ok: false; error: string };

const { errors } = content.auth;
const WAIT_MS = 700;

/** Type this code to see the wrong code message. */
export const WRONG_CODE = "000000";

async function send(result: Result = { ok: true }): Promise<Result> {
  if (!navigator.onLine) return { ok: false, error: errors.offline };
  await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
  return result;
}

export const requestCode = () => send();
export const verifyCode = (code: string) => send(code === WRONG_CODE ? { ok: false, error: errors.wrongCode } : undefined);
export const createShop = () => send();
export const continueWithGoogle = () => send({ ok: false, error: errors.google });
