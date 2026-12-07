import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { accountsPool } from "@/lib/accounts-db";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { AccountActions } from "@/components/account/AccountActions";
import { adminEmail } from "@/lib/admin";

// Your account (8 Dec 2026): what is kept, sign out, delete. Not for search.
export const metadata = { title: "Your account", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const dateIST = (d: Date) =>
  d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function AccountPage() {
  const session = await auth();
  const id = Number(session?.user?.id);
  if (!Number.isInteger(id) || id <= 0) redirect("/signin");
  const db = accountsPool();
  const [user, saved] = await Promise.all([
    db.query("SELECT name, email, created_at FROM users WHERE id = $1", [id]),
    db.query("SELECT count(*)::int AS n FROM saved_jobs WHERE user_id = $1", [id]),
  ]);
  if (!user.rowCount) redirect("/signin");
  const u = user.rows[0] as { name: string | null; email: string; created_at: Date };
  const rows: [string, string][] = [
    ["Email", u.email],
    ...(u.name ? [["Name", u.name] as [string, string]] : []),
    ["Signs in with", "Google"],
    ["Saved jobs", String(saved.rows[0].n)],
    ["Account made", dateIST(new Date(u.created_at))],
  ];
  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar currentStateSlug="central" />
      <main id="main-content" className="max-w-md mx-auto px-4 sm:px-6 py-10 flex-1 w-full">
        <h1 className="font-serif text-3xl font-bold text-ink tracking-tight">Your account</h1>
        <dl className="mt-6 rounded-xl border border-line bg-surface divide-y divide-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-4 px-4 py-3">
              <dt className="w-28 shrink-0 text-muted">{k}</dt>
              <dd className="min-w-0 break-words font-semibold text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-ink-2">
          Jobs you save on any phone or computer where you are signed in are kept here.{" "}
          <a href="/my-jobs" className="text-navy underline">Open My jobs</a>
        </p>
        {(await adminEmail()) && (
          <p className="mt-4 text-sm">
            <a href="/admin" className="font-bold text-navy underline">Admin pages</a>
          </p>
        )}
        <AccountActions />
      </main>
      <Footer />
    </div>
  );
}
