import Link from "next/link";
import type { ReactNode } from "react";

// Plain building blocks for the admin pages: a stat, a section and a bordered table (the site's own tokens).

export function AdminNav({ here }: { here: "users" | "notices" | "health" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link prefetch={false} href={href} aria-current={on ? "page" : undefined}
      className={`px-3.5 min-h-[40px] flex items-center rounded-lg text-sm font-bold ${on ? "bg-navy-solid text-white" : "border border-line bg-surface text-ink hover:border-navy"}`}>
      {label}
    </Link>
  );
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Admin pages">
      {tab("/admin", "Users", here === "users")}
      {tab("/admin/notices", "Notices", here === "notices")}
      {tab("/admin/health", "Agent health", here === "health")}
    </nav>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-2xl font-bold text-ink tabular-nums">{value}</div>
      {note && <div className="mt-0.5 text-[13px] text-ink-2">{note}</div>}
    </div>
  );
}

export function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-serif text-xl font-bold text-ink">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-ink-2">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export function Table({ head, rows, empty = "Nothing to show.", right = [] }: {
  head: string[];
  rows: ReactNode[][];
  empty?: string;
  /** columns aligned right (numbers) */
  right?: number[];
}) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  const align = (i: number) => (right.includes(i) ? "text-right tabular-nums" : "text-left");
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full text-sm">
        <thead className="bg-subtle text-[12px] uppercase tracking-wide text-muted">
          <tr>{head.map((h, i) => <th key={h} scope="col" className={`px-3 py-2 font-semibold whitespace-nowrap ${align(i)}`}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, j) => (
            <tr key={j} className="align-top">
              {r.map((c, i) => <td key={i} className={`px-3 py-2 text-ink ${align(i)}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** a thin bar for a value out of the largest in its column */
export function Bar({ value, max }: { value: number; max: number }) {
  const w = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <span className="inline-block h-2 w-24 rounded-full bg-subtle align-middle" aria-hidden>
      <span className="block h-2 rounded-full bg-navy-solid" style={{ width: `${w}%` }} />
    </span>
  );
}
