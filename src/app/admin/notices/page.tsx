import { requireAdmin, whenIST } from "@/lib/admin";
import { accountsPool } from "@/lib/accounts-db";
import { getJobCanonicalPath } from "@/data/jobs";
import { AdminNav, Section, Table } from "@/components/admin/AdminUI";
import { NoticeQueue, type QueueRow } from "@/components/admin/NoticeQueue";

// Admin · Notices (8 Dec 2026): approve / reject held notices and withdraw live ones. The buttons only queue a
// request (admin_actions); the agent's telegram-poll carries it out as the Telegram buttons do (channel post,
// Google, site refresh).
export const dynamic = "force-dynamic";

interface NoticeRow {
  discovered_item_id: number;
  title: string;
  short_title: string | null;
  organisation: string;
  state_slug: string;
  slug: string;
  posts: string | null;
  apply_last_date: string | null;
  source_pdf_url: string;
  review_reasons: string | null;
  in_progress: string | null;
  created_at: Date;
  published_at: Date | null;
}

/** "30 Nov 2026" for a YYYY-MM-DD day */
function formatDay(day: string): string {
  return new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" });
}

function reasons(raw: string | null): string {
  if (!raw) return "";
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.join("; ") : String(list);
  } catch {
    return raw;
  }
}

const COLS = `discovered_item_id, title, short_title, organisation, state_slug, slug, posts, apply_last_date,
  source_pdf_url, review_reasons, in_progress, created_at, published_at`;

export default async function AdminNotices({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const db = accountsPool();
  const [pending, live, recent, open] = await Promise.all([
    db.query<NoticeRow>(`SELECT ${COLS} FROM admin_notices WHERE status = 'pending' AND discovered_item_id IS NOT NULL
        ORDER BY created_at DESC LIMIT 200`),
    db.query<NoticeRow>(q
      ? `SELECT ${COLS} FROM admin_notices WHERE status = 'published' AND discovered_item_id IS NOT NULL
          AND (title ILIKE $1 OR organisation ILIKE $1 OR slug ILIKE $1 OR coalesce(advt_no, '') ILIKE $1
               OR discovered_item_id::text = $2) ORDER BY published_at DESC NULLS LAST LIMIT 40`
      : `SELECT ${COLS} FROM admin_notices WHERE status = 'published' AND discovered_item_id IS NOT NULL
          ORDER BY published_at DESC NULLS LAST LIMIT 20`,
      q ? [`%${q.replace(/[\\%_]/g, "\\$&")}%`, q] : []),
    db.query(`SELECT id, action, item_ids, requested_by, requested_at, status, result, done_at FROM admin_actions
        ORDER BY id DESC LIMIT 20`),
    db.query(`SELECT item_ids FROM admin_actions WHERE status IN ('queued', 'running')`),
  ]);
  const queued = new Set<number>(open.rows.flatMap((r) => { try { return JSON.parse(r.item_ids); } catch { return []; } }));
  const toRow = (n: NoticeRow, live: boolean): QueueRow => ({
    item: n.discovered_item_id,
    title: n.short_title || n.title,
    organisation: n.organisation,
    state: n.state_slug,
    posts: n.posts,
    lastDate: n.apply_last_date ? formatDay(n.apply_last_date) : null,
    pdf: n.source_pdf_url,
    page: live ? getJobCanonicalPath({ isCentral: n.state_slug === "central", stateSlug: n.state_slug, slug: n.slug }) : null,
    note: live ? "" : [n.in_progress === "true" ? "Recruitment under way" : "", reasons(n.review_reasons)].filter(Boolean).join(" · "),
    when: live ? `live ${whenIST(n.published_at)}` : `held ${whenIST(n.created_at)}`,
    queued: queued.has(n.discovered_item_id),
  });

  return (
    <>
      <div className="space-y-3">
        <h1 className="font-serif text-3xl font-bold text-ink tracking-tight">Notices</h1>
        <AdminNav here="notices" />
      </div>

      <Section title={`Waiting for approval (${pending.rowCount})`}
        note="Approve puts a notice live (and on the channel, unless it is a recruitment under way); Reject keeps it off the site. Done by the agent within about two minutes.">
        <NoticeQueue mode="pending" rows={pending.rows.map((n) => toRow(n, false))} />
      </Section>

      <Section title="Take a live notice down"
        note={q ? `Live notices matching “${q}”.` : "The 20 most recently published. Search by title, body, advert number, page address or item number."}>
        <form method="get" className="flex gap-2">
          <label htmlFor="admin-q" className="sr-only">Search live notices</label>
          <input id="admin-q" name="q" defaultValue={q} placeholder="e.g. KEA FDA, 76296"
            className="min-h-[44px] w-full max-w-md rounded-lg border border-line bg-surface px-3 text-base text-ink focus:border-navy" />
          <button type="submit" className="min-h-[44px] px-4 rounded-lg bg-navy-solid text-white font-bold hover:bg-navy-strong">Search</button>
        </form>
        <NoticeQueue mode="published" rows={live.rows.map((n) => toRow(n, true))} />
      </Section>

      <Section title="Recent actions" note="Requests from this page, newest first.">
        <Table head={["Asked", "Action", "Items", "By", "Status", "Result"]}
          rows={recent.rows.map((r) => [whenIST(r.requested_at), r.action, <span key="i" className="break-all">{(() => {
            try { return (JSON.parse(r.item_ids) as number[]).join(", "); } catch { return r.item_ids; }
          })()}</span>, r.requested_by || "–", r.status === "done" ? "done" : r.status === "failed" ? <b key="s" className="text-danger">failed</b> : `${r.status}…`,
          <span key="r" className="text-[13px] text-ink-2">{r.result || "–"}</span>])}
          empty="No requests yet." />
      </Section>
    </>
  );
}
