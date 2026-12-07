import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { HINT } from "@/lib/account-hint";

// Auth.js (8 Dec 2026). A sign-in or sign-out also sets/clears `ijn_acct`, a readable hint cookie: pages ask for
// the account only when it is there, so visitors who never sign in cost no request.

function withHint(res: Response, on: boolean): Response {
  const out = new Response(res.body, res);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  out.headers.append("Set-Cookie", on
    ? `${HINT}=1; Path=/; Max-Age=${60 * 24 * 60 * 60}; SameSite=Lax${secure}`
    : `${HINT}=; Path=/; Max-Age=0; SameSite=Lax${secure}`);
  return out;
}

const signedIn = (res: Response) =>
  res.headers.getSetCookie().some((c) => /authjs\.session-token=[^;]+/.test(c))
  && !(res.headers.get("location") || "").includes("error=");

export async function GET(req: NextRequest) {
  const res = await handlers.GET(req);
  return req.nextUrl.pathname.includes("/callback/") && signedIn(res) ? withHint(res, true) : res;
}

export async function POST(req: NextRequest) {
  const res = await handlers.POST(req);
  return req.nextUrl.pathname.endsWith("/signout") ? withHint(res, false) : res;
}
