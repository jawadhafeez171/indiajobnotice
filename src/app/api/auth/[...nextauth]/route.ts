import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { accountsPool } from "@/lib/accounts-db";
import { HINT } from "@/lib/account-hint";

// Auth.js, with limits (8 Dec 2026): a 6-digit code can be guessed and every email sent counts against the mail
// plan (Resend free: 100 a day), so codes sent and wrong codes are counted per address and per IP.
// A sign-in or sign-out also sets/clears `ijn_acct`, a readable hint cookie: pages ask for the account only when
// it is there, so visitors who never sign in cost no request.

const SEND = { perEmail: [3, 15], perIp: [10, 60], perDay: 90 } as const; // [count, minutes]
const WRONG = { perEmail: [5, 15], perIp: [30, 60] } as const;


type Limit = readonly [number, number];

async function over(kind: string, key: string, [max, minutes]: Limit): Promise<boolean> {
  const { rows } = await accountsPool().query(
    "SELECT count(*)::int AS n FROM auth_attempts WHERE kind = $1 AND key = $2 AND at > now() - make_interval(mins => $3)",
    [kind, key, minutes],
  );
  return rows[0].n >= max;
}

async function record(kind: string, keys: string[]) {
  const db = accountsPool();
  await db.query("INSERT INTO auth_attempts (kind, key) SELECT $1, unnest($2::text[])", [kind, keys]);
  if (Math.random() < 0.05) await db.query("DELETE FROM auth_attempts WHERE at < now() - interval '1 day'");
}

const ipOf = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

function tooMany(req: NextRequest, json: boolean) {
  const url = new URL("/signin?error=TooMany", req.nextUrl.origin).toString();
  return json ? Response.json({ url }, { status: 429 }) : Response.redirect(url, 303);
}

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
  const path = req.nextUrl.pathname;
  if (path.endsWith("/callback/resend")) {
    const email = (req.nextUrl.searchParams.get("email") || "").trim().toLowerCase();
    const ip = ipOf(req);
    if (await over("wrong", email, WRONG.perEmail) || await over("wrong-ip", ip, WRONG.perIp)) return tooMany(req, false);
    const res = await handlers.GET(req);
    if (signedIn(res)) return withHint(res, true);
    await record("wrong", [email]);
    await record("wrong-ip", [ip]);
    return res;
  }
  const res = await handlers.GET(req);
  return path.includes("/callback/") && signedIn(res) ? withHint(res, true) : res;
}

export async function POST(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path.endsWith("/signin/resend")) {
    const form = await req.clone().formData().catch(() => null);
    const email = String(form?.get("email") || "").trim().toLowerCase();
    const ip = ipOf(req);
    if (await over("send", email, SEND.perEmail) || await over("send-ip", ip, SEND.perIp)
      || await over("send-all", "all", [SEND.perDay, 24 * 60])) return tooMany(req, true);
    const res = await handlers.POST(req);
    if (res.ok) {
      await record("send", [email]);
      await record("send-ip", [ip]);
      await record("send-all", ["all"]);
    }
    return res;
  }
  const res = await handlers.POST(req);
  if (path.endsWith("/signout")) return withHint(res, false);
  return path.includes("/callback/") && signedIn(res) ? withHint(res, true) : res;
}
