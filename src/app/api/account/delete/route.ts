import { auth } from "@/auth";
import { accountsPool } from "@/lib/accounts-db";

// "Delete my account" (8 Dec 2026): the user row goes, and with it linked Google accounts and saved jobs
// (ON DELETE CASCADE). The page then signs out; jobs saved on the phone itself stay there.
export const dynamic = "force-dynamic";

export async function POST() {
  const session = await auth();
  const id = Number(session?.user?.id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "signed out" }, { status: 401 });
  await accountsPool().query("DELETE FROM users WHERE id = $1", [id]);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
