import { adminEmail } from "@/lib/admin";
import { accountsPool } from "@/lib/accounts-db";

// The admin buttons (8 Dec 2026): a request is only added to the agent's queue (admin_actions); telegram-poll
// carries it out within about two minutes with the code the Telegram buttons use. The site cannot change notices.
export const dynamic = "force-dynamic";

const ACTIONS = new Set(["approve", "reject", "withdraw"]);
const notFound = () => new Response("Not found", { status: 404 });

export async function POST(req: Request) {
  const email = await adminEmail();
  if (!email) return notFound();
  // only from our own pages (the session cookie is SameSite=Lax as well)
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) return notFound();
  const body = await req.json().catch(() => null);
  const action = body?.action;
  const ids: unknown = body?.ids;
  if (!ACTIONS.has(action) || !Array.isArray(ids) || !ids.length || ids.length > 200
    || !ids.every((i) => Number.isInteger(i) && i > 0)) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const { rows } = await accountsPool().query(
    `INSERT INTO admin_actions (action, item_ids, requested_by, requested_at, status)
     VALUES ($1, $2, $3, now(), 'queued') RETURNING id`,
    [action, JSON.stringify([...new Set(ids as number[])]), email],
  );
  return Response.json({ ok: true, id: rows[0].id }, { headers: { "Cache-Control": "private, no-store" } });
}
