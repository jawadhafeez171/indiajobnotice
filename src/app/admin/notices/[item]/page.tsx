import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin, whenIST } from "@/lib/admin";
import { accountsPool } from "@/lib/accounts-db";
import { getJobCanonicalPath } from "@/data/jobs";
import { AdminNav, Section, Table } from "@/components/admin/AdminUI";
import { EditFacts, type FactField } from "@/components/admin/EditFacts";

// Admin · edit one notice's facts (8 Dec 2026). The page only queues the change; the agent applies it and keeps
// it when it rewrites the notice later (notices.admin_edits + trigger, agent/admin_queue.py).
export const dynamic = "force-dynamic";

const FIELDS: [key: string, label: string, kind: FactField["kind"], column: string][] = [
  ["title", "Title (as on the notice)", "long", "title"],
  ["shortTitle", "Short title (lists and headings)", "text", "short_title"],
  ["applicationStartDate", "Applications open", "date", "start_date"],
  ["applicationEndDate", "Last date", "date", "end_date"],
  ["feeLastDate", "Last date for the fee", "date", "fee_last_date"],
  ["examDate", "Exam date", "date", "exam_date"],
  ["totalVacancies", "Posts", "number", "posts"],
  ["officialPdfUrl", "Official notification (address)", "url", "official_pdf"],
  ["applyOnlineUrl", "Apply online (address)", "url", "apply_url"],
];

const show = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export default async function EditNotice({ params }: { params: Promise<{ item: string }> }) {
  await requireAdmin();
  const item = Number((await params).item);
  if (!Number.isInteger(item) || item <= 0) notFound();
  const db = accountsPool();
  const [found, actions] = await Promise.all([
    db.query(`SELECT * FROM admin_notices WHERE discovered_item_id = $1`, [item]),
    db.query(`SELECT action, requested_at, status, result, payload FROM admin_actions
        WHERE item_ids = $1 ORDER BY id DESC LIMIT 10`, [JSON.stringify([item])]),
  ]);
  if (!found.rowCount) notFound();
  const n = found.rows[0];
  const edits: Record<string, { value: unknown; was: unknown; at: string; by: string | null; agent?: unknown; agent_at?: string }> =
    n.admin_edits ? JSON.parse(n.admin_edits) : {};
  const fields: FactField[] = FIELDS.map(([key, label, kind, column]) => {
    const e = edits[key];
    return {
      key, label, kind,
      value: key === "title" ? show(n.title) : show(n[column]),
      edit: e ? {
        was: show(e.was), at: whenIST(e.at), by: e.by,
        ...(e.agent !== undefined ? { agent: show(e.agent), agentAt: e.agent_at ? whenIST(e.agent_at) : undefined } : {}),
      } : undefined,
    };
  });
  const queued = actions.rows.some((a) => a.status === "queued" || a.status === "running");
  const page = n.status === "published"
    ? getJobCanonicalPath({ isCentral: n.state_slug === "central", stateSlug: n.state_slug, slug: n.slug }) : null;

  return (
    <>
      <div className="space-y-3">
        <p className="text-sm"><Link prefetch={false} href="/admin/notices" className="text-navy underline">← Notices</Link></p>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink tracking-tight">{n.short_title || n.title}</h1>
        <p className="text-sm text-ink-2">
          {n.organisation} · {n.state_slug} · <b>{n.status}</b> · item {item}
          {" · "}<a href={n.source_pdf_url} target="_blank" rel="noopener noreferrer" className="text-navy underline">Official notice</a>
          {page && <>{" · "}<a href={page} target="_blank" rel="noopener noreferrer" className="text-navy underline">Job page</a></>}
        </p>
        <AdminNav here="notices" />
      </div>

      <Section title="Facts" note="Change only what is wrong. Your values stay even when the agent reads the notice again; if it later finds a different value (a corrigendum), it is shown here for you to take.">
        <EditFacts item={item} fields={fields} queued={queued} />
      </Section>

      <Section title="Requests for this notice">
        <Table head={["Asked", "Action", "Status", "Result"]}
          rows={actions.rows.map((a) => [whenIST(a.requested_at), a.action, a.status,
            <span key="r" className="text-[13px] text-ink-2">{a.result || "–"}</span>])}
          empty="None yet." />
      </Section>
    </>
  );
}
