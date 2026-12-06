import Link from "next/link";
import { getJobCanonicalPath, isOpenOrOpening, JobNotification } from "@/data/jobs";
import { formatDateShort } from "@/lib/utils";

export interface LinkGroup {
  label: string;
  jobs: JobNotification[];
}

/**
 * Every open notice as a plain link in the page's HTML. The interactive list shows ~20 rows and loads the
 * rest in the browser, so Google saw links to only 20 job pages from the homepage (9 Nov). Folded away
 * for visitors; read by crawlers all the same.
 * `more`: further groups (6 Dec, owner's choice: state pages). The state page's tabs for exams, admit cards and
 * results load in the browser, so since 21 Nov its HTML linked none of those recruitments; the old page had
 * "Exams coming up" and "Latest results" sections (227 links on Karnataka's page, 155 after).
 */
export function OpenJobLinks({ jobs, heading = "All open notifications", more = [] }: {
  jobs: JobNotification[];
  heading?: string;
  more?: LinkGroup[];
}) {
  const open = jobs
    .filter(isOpenOrOpening)
    .sort((a, b) => (a.applicationEndDate || "9999").localeCompare(b.applicationEndDate || "9999"));
  const seen = new Set(open.map((j) => j.id));
  const groups = more
    .map((g) => ({ label: g.label, jobs: g.jobs.filter((j) => !seen.has(j.id) && (seen.add(j.id), true)) }))
    .filter((g) => g.jobs.length);
  const total = open.length + groups.reduce((n, g) => n + g.jobs.length, 0);
  if (!total) return null;
  const item = (j: JobNotification, date: boolean) => (
    <li key={j.id} className="leading-snug">
      <Link href={getJobCanonicalPath(j)} className="text-navy hover:underline">
        {j.shortTitle || j.title}
      </Link>
      {date && j.applicationEndDate && (
        <span className="text-muted"> · last date {formatDateShort(j.applicationEndDate)}</span>
      )}
    </li>
  );
  return (
    <details className="rounded-xl border border-line bg-surface px-4 py-3 text-sm">
      <summary className="cursor-pointer font-bold text-ink min-h-[44px] flex items-center">
        {heading} ({total}) · plain list
      </summary>
      {open.length > 0 && (
        <ul className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">{open.map((j) => item(j, true))}</ul>
      )}
      {groups.map((g) => (
        <div key={g.label} className="mt-4">
          <p className="font-semibold text-ink">{g.label} ({g.jobs.length})</p>
          <ul className="mt-1.5 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">{g.jobs.map((j) => item(j, false))}</ul>
        </div>
      ))}
    </details>
  );
}
