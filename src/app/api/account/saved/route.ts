import { auth } from "@/auth";
import { accountsPool, cleanIds } from "@/lib/accounts-db";

// Saved jobs of the signed-in user (8 Dec 2026). The browser keeps its own list as before; when signed in,
// components/account/AccountSync sends the whole list here after each change and takes it from here on load.
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

async function userId(): Promise<number | null> {
  const session = await auth();
  const id = Number(session?.user?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET() {
  const id = await userId();
  if (!id) return Response.json({ error: "signed out" }, { status: 401, headers: noStore });
  const db = accountsPool();
  const user = await db.query("SELECT name, email, image FROM users WHERE id = $1", [id]);
  if (!user.rowCount) return Response.json({ error: "no account" }, { status: 401, headers: noStore });
  const saved = await db.query("SELECT job_id FROM saved_jobs WHERE user_id = $1 ORDER BY saved_at", [id]);
  return Response.json({ user: user.rows[0], ids: saved.rows.map((r) => r.job_id) }, { headers: noStore });
}

export async function PUT(req: Request) {
  const id = await userId();
  if (!id) return Response.json({ error: "signed out" }, { status: 401, headers: noStore });
  const ids = cleanIds((await req.json().catch(() => null))?.ids);
  if (!ids) return Response.json({ error: "bad list" }, { status: 400, headers: noStore });
  const client = await accountsPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM saved_jobs WHERE user_id = $1 AND NOT (job_id = ANY($2::text[]))", [id, ids]);
    await client.query(
      "INSERT INTO saved_jobs (user_id, job_id) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING", [id, ids]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    // the account was deleted on another device
    if ((e as { code?: string }).code === "23503") return Response.json({ error: "no account" }, { status: 401, headers: noStore });
    throw e;
  } finally {
    client.release();
  }
  return Response.json({ ok: true, count: ids.length }, { headers: noStore });
}
