import { requireAdmin, whenIST, dayLabel, todayIST } from "@/lib/admin";
import { accountsPool } from "@/lib/accounts-db";
import { getAllJobs } from "@/lib/jobs-store";
import { getJobCanonicalPath } from "@/data/jobs";
import { AdminNav, Bar, Section, Stat, Table } from "@/components/admin/AdminUI";

// Admin · Users (8 Dec 2026): who signed up, what they save, and the site's notices at a glance.
export const dynamic = "force-dynamic";

export default async function AdminUsers() {
  await requireAdmin();
  const db = accountsPool();
  const today = todayIST();
  const [totals, perDay, latest, savedTotals, topSaved, notices] = await Promise.all([
    db.query(`SELECT count(*)::int AS all,
        count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS week,
        count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS month FROM users`),
    db.query(`SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date::text AS day, count(*)::int AS n FROM users
        WHERE created_at > now() - interval '30 days' GROUP BY 1 ORDER BY 1 DESC`),
    db.query(`SELECT u.name, u.email, u.created_at, count(s.job_id)::int AS saved FROM users u
        LEFT JOIN saved_jobs s ON s.user_id = u.id GROUP BY u.id ORDER BY u.created_at DESC LIMIT 15`),
    db.query(`SELECT count(*)::int AS saves, count(DISTINCT user_id)::int AS savers FROM saved_jobs`),
    db.query(`SELECT job_id, count(*)::int AS n FROM saved_jobs GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 15`),
    db.query(`SELECT count(*) FILTER (WHERE status = 'published')::int AS published,
        count(*) FILTER (WHERE status = 'published' AND apply_last_date >= $1)::int AS open,
        count(*) FILTER (WHERE status = 'pending')::int AS pending,
        count(*) FILTER (WHERE status = 'published' AND published_at > now() - interval '7 days')::int AS week
        FROM admin_notices`, [today]),
  ]);
  const t = totals.rows[0];
  const s = savedTotals.rows[0];
  const n = notices.rows[0];
  const jobs = topSaved.rowCount ? await getAllJobs() : [];
  const byId = new Map(jobs.flatMap((j) => [[j.id, j], [j.slug, j]] as const));
  const maxDay = Math.max(0, ...perDay.rows.map((r) => r.n));
  const maxSaved = Math.max(0, ...topSaved.rows.map((r) => r.n));

  return (
    <>
      <div className="space-y-3">
        <h1 className="font-serif text-3xl font-bold text-ink tracking-tight">Admin</h1>
        <AdminNav here="users" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Accounts" value={t.all} note={`${t.week} this week · ${t.month} in 30 days`} />
        <Stat label="Saved jobs" value={s.saves} note={`by ${s.savers} account${s.savers === 1 ? "" : "s"}`} />
        <Stat label="Open notices" value={n.open} note={`${n.published} published in all`} />
        <Stat label="Waiting for approval" value={n.pending} note={`${n.week} published this week`} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Sign-ups by day" note="Last 30 days, India time.">
          <Table head={["Day", "Accounts", ""]} right={[1]}
            rows={perDay.rows.map((r) => [dayLabel(r.day), r.n, <Bar key="b" value={r.n} max={maxDay} />])}
            empty="No sign-ups in the last 30 days." />
        </Section>
        <Section title="Most saved jobs">
          <Table head={["Job", "Saves"]} right={[1]}
            rows={topSaved.rows.map((r) => {
              const job = byId.get(r.job_id);
              return [
                job ? <a key="j" href={getJobCanonicalPath(job)} className="text-navy hover:underline">{job.shortTitle || job.title}</a>
                  : <span key="j" className="text-muted">{r.job_id} (no longer listed)</span>,
                r.n,
              ];
            })}
            empty="Nobody has saved a job with an account yet." />
          {maxSaved > 0 && <p className="text-[13px] text-muted">Counts only jobs saved while signed in.</p>}
        </Section>
      </div>

      <Section title="Latest accounts">
        <Table head={["Name", "Email", "Joined", "Saved"]} right={[3]}
          rows={latest.rows.map((r) => [r.name || "–", r.email, whenIST(r.created_at), r.saved])}
          empty="No accounts yet." />
      </Section>
    </>
  );
}
