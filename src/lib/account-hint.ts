/** Readable hint cookie set on sign-in and cleared on sign-out (api/auth route): pages ask for the account only
 * when it is there, so visitors who never sign in cost no request. Not a credential. */
export const HINT = "ijn_acct";

export function hasAccountHint(): boolean {
  return typeof document !== "undefined" && document.cookie.split("; ").some((c) => c === `${HINT}=1`);
}

export function clearAccountHint() {
  if (typeof document !== "undefined") document.cookie = `${HINT}=; Path=/; Max-Age=0; SameSite=Lax`;
}
