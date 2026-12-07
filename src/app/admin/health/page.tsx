import Link from "next/link";
import { requireAdmin, whenIST, dayLabel, todayIST, usd } from "@/lib/admin";
import { accountsPool } from "@/lib/accounts-db";
import { AdminNav, Bar, Section, Stat, Table } from "@/components/admin/AdminUI";

// Admin · Agent health (8 Dec 2026): the Telegram report's facts on one page, read from the agent's admin_* views
// (agent/db.py ADMIN_VIEWS). Read-only.
export const dynamic = "force-dynamic";

// the agent's monthly limit for model spend (EXTRACT_MONTHLY_CAP_USD on the server)
const CAP = Number(process.env.ADMIN_SPEND_CAP || 20);

/** review_reasons is stored as a JSON list of sentences */
function reasons(raw: string | null): string {
  if (!raw) return "–";
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.join("; ") : String(list);
  } catch {
    return raw;
  }
}

const mins = (a: Date, b: Date | null) => (b ? `${Math.round((+new Date(b) - +new Date(a)) / 60000)} min` : "running");

export default async function AdminHealth() {
  await requireAdmin();
  const db = accountsPool();
  const today = todayIST();
  const monthStart = `${today.slice(0, 8)}01`;
  const [runs, spend, readings, srcTotals, failing, pending, published, indexing, pendingCount] = await Promise.all([
    db.query(`SELECT * FROM admin_runs ORDER BY started_at DESC LIMIT 12`),
    db.query(`SELECT day::text AS day, part, usd, calls FROM admin_spend_daily WHERE day >= $1::date - 45 ORDER BY day DESC`, [today]),
    db.query(`SELECT status, sum(n)::int AS n, sum(flagged)::int AS flagged FROM admin_extractions_daily
        WHERE day > $1::date - 7 GROUP BY 1 ORDER BY 2 DESC`, [today]),
    db.query(`SELECT count(*)::int AS active,
        count(*) FILTER (WHERE last_success_at > now() - interval '26 hours')::int AS ok_day,
        count(*) FILTER (WHERE consecutive_failures >= 3)::int AS failing,
        count(*) FILTER (WHERE last_status = 'ok_no_links')::int AS no_links FROM admin_sources`),
    db.query(`SELECT slug, name, state, category, last_status, last_error, consecutive_failures, last_success_at
        FROM admin_sources WHERE consecutive_failures >= 3 ORDER BY consecutive_failures DESC, slug LIMIT 30`),
    db.query(`SELECT id, discovered_item_id, title, organisation, state_slug, review_reasons, created_at
        FROM admin_notices WHERE status = 'pending' ORDER BY created_at DESC LIMIT 30`),
    db.query(`SELECT (published_at AT TIME ZONE 'Asia/Kolkata')::date::text AS day, count(*)::int AS n FROM admin_notices
        WHERE status = 'published' AND published_at > now() - interval '14 days' GROUP BY 1 ORDER BY 1 DESC`),
    db.query(`SELECT count(*) FILTER (WHERE (indexed_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date)::int AS today,
        count(*) FILTER (WHERE status = 'published' AND apply_last_date >= $1::text AND indexed_at IS NULL)::int AS waiting,
        count(*) FILTER (WHERE indexed_at IS NOT NULL)::int AS ever FROM admin_notices`, [today]),
    db.query(`SELECT count(*)::int AS n FROM admin_notices WHERE status = 'pending'`),
  ]);
  const waiting: number = pendingCount.rows[0].n;

  // spend: this month by part, and the last 14 days
  const month = spend.rows.filter((r) => r.day >= monthStart);
  const monthTotal = month.reduce((a, r) => a + r.usd, 0);
  const parts = [...new Set(month.map((r) => r.part as string))]
    .map((p) => ({ part: p, usd: month.filter((r) => r.part === p).reduce((a, r) => a + r.usd, 0) }))
    .sort((a, b) => b.usd - a.usd);
  const days = new Map<string, number>();
  for (const r of spend.rows) days.set(r.day, (days.get(r.day) || 0) + r.usd);
  const last14 = [...days.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14);
  const dayOfMonth = Number(today.slice(8, 10));
  const daysInMonth = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
  const projected = dayOfMonth > 0 ? (monthTotal / dayOfMonth) * daysInMonth : 0;
  const maxDay = Math.max(0, ...last14.map(([, v]) => v));
  const maxPub = Math.max(0, ...published.rows.map((r) => r.n));
  const lastRun = runs.rows[0];
  const s = srcTotals.rows[0];
  const ix = indexing.rows[0];

  return (
    <>
      <div className="space-y-3">
        <h1 className="font-serif text-3xl font-bold text-ink tracking-tight">Agent health</h1>
        <AdminNav here="health" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Last check" value={lastRun ? whenIST(lastRun.started_at) : "–"}
          note={lastRun ? `${lastRun.sources_checked} sources · ${lastRun.new_items} new · ${mins(lastRun.started_at, lastRun.finished_at)}` : undefined} />
        <Stat label="Model spend this month" value={usd(monthTotal)}
          note={<span className={projected > CAP ? "text-danger font-semibold" : undefined}>of {usd(CAP)} · on course for {usd(projected)}</span>} />
        <Stat label="Sources failing" value={s.failing} note={`${s.ok_day} of ${s.active} read in the last 26 h`} />
        <Stat label="Waiting for approval" value={waiting} note={`${ix.today} sent to Google today · ${ix.waiting} open not yet sent`} />
      </div>

      <Section title="Check runs" note="Cron runs at 11:17, 17:47 and 20:17 India time.">
        <Table head={["Started", "Took", "Trigger", "Sources", "Failed", "New items"]} right={[3, 4, 5]}
          rows={runs.rows.map((r) => [whenIST(r.started_at), mins(r.started_at, r.finished_at), r.trigger || "–",
            r.sources_checked, r.sources_failed, r.new_items])} />
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Model spend by day" note="Last 14 days with any spend, India time.">
          <Table head={["Day", "Spend", ""]} right={[1]}
            rows={last14.map(([d, v]) => [dayLabel(d), usd(v), <Bar key="b" value={v} max={maxDay} />])} />
        </Section>
        <div className="space-y-8">
          <Section title="This month by step">
            <Table head={["Step", "Spend"]} right={[1]} rows={parts.map((p) => [p.part, usd(p.usd)])} />
          </Section>
          <Section title="Notice readings, last 7 days">
            <Table head={["Result", "Readings", "Flagged for review"]} right={[1, 2]}
              rows={readings.rows.map((r) => [r.status, r.n, r.flagged])} />
          </Section>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Published by day" note="Last 14 days.">
          <Table head={["Day", "Notices", ""]} right={[1]}
            rows={published.rows.map((r) => [dayLabel(r.day), r.n, <Bar key="b" value={r.n} max={maxPub} />])} />
        </Section>
        <Section title="Google indexing">
          <Table head={["", "Pages"]} right={[1]} rows={[
            ["Sent today", ix.today],
            ["Open, not yet sent", ix.waiting],
            ["Sent ever", ix.ever],
          ]} />
        </Section>
      </div>

      <Section title="Waiting for approval" note={<>{waiting > pending.rowCount! ? `The newest ${pending.rowCount} of ${waiting}. ` : ""}Approve or reject them on <Link prefetch={false} href="/admin/notices" className="text-navy underline">Notices</Link> or in Telegram.</>}>
        <Table head={["Item", "Notice", "State", "Why held", "Made"]}
          rows={pending.rows.map((r) => [r.discovered_item_id ?? r.id, <span key="t"><b>{r.title}</b><br /><span className="text-muted">{r.organisation}</span></span>,
            r.state_slug, <span key="w" className="text-[13px] text-ink-2">{reasons(r.review_reasons)}</span>, whenIST(r.created_at)])}
          empty="Nothing is waiting." />
      </Section>

      <Section title="Failing sources" note={`Three or more failed checks in a row. ${s.no_links} more load but show no job links.`}>
        <Table head={["Source", "State", "Fails", "Last good", "Last error"]} right={[2]}
          rows={failing.rows.map((r) => [<span key="s"><b>{r.slug}</b><br /><span className="text-muted">{r.name}</span></span>,
            r.state || "central", r.consecutive_failures, whenIST(r.last_success_at),
            <span key="e" className="text-[13px] text-ink-2 break-words">{r.last_status}{r.last_error ? `: ${r.last_error}` : ""}</span>])}
          empty="No source is failing." />
      </Section>
    </>
  );
}
