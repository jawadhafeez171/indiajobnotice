import React from "react";
import { applyAction, applyModesText, howToApplyText, isEmail } from "@/lib/apply-mode";
import Link from "next/link";
import { ChevronDown, ExternalLink } from "lucide-react";
import { QuickAnswers } from "./QuickAnswers";
import { JobNotification, ageText, formatFee, getJobCanonicalPath, isJobApplicationClosed, payText, qualificationsOf, selectionOf } from "@/data/jobs";
import { cn, formatDate } from "@/lib/utils";
import { getJobPostBreakdown } from "@/lib/exam-details";
import { getStateBySlug } from "@/config/states";
import { AgeCheck } from "./AgeCheck";
import { qualificationLabel } from "./JobListCard";
import { CopyLink, Linked, datesHeading, datesOf, documentOnly, hasEligibility, hasFeeSection, opensLater } from "./JobFactSections";
import { PageRef, SyllabusCopy } from "./NoticeTables";
import { PrintedTable, ReservationTable } from "./ReservationTable";
import { hasPostsCard, hasSelection } from "./ExecutiveNotificationDigest";
import { sectionLead } from "@/lib/job-summary";
import { PhoneFold, ShowMore } from "./JobPageIslands";
import { FactGrid, GridCol, GridRow } from "./FactGrid";

// The whole job as one table of two columns: what the fact is, and the fact (owner's choice, 20 Nov: the layout
// candidates know from notice boards). Heading rows across both columns split it into the page's sections and
// carry the ids the "On this page" links jump to. Several values of one fact share a row ("40 marks · 2 h 30 min").
// Only what the notice states; nothing is shown as 0 or blank.

const FIRST = 8;

/** strong: a row that decides whether to apply (the last date), set apart from the rest */
/** stack: on phones the label runs across the table with the value under it (post names are too long for a third) */
type Row = { label: React.ReactNode; value: React.ReactNode; key: string; sub?: boolean; strong?: boolean; stack?: boolean; info?: boolean;
  /** the value across both columns, no label (a table of its own: vacancies by category, 28 Dec) */
  wide?: boolean;
  /** phones only (11 Dec, owner's choice): the row is folded until its group's button is pressed (always shown from sm) */
  fold?: string;
  /** phones only: the button row that opens a fold group (label on the left, the button as the value) */
  toggle?: { group: string; open: string; also?: string; controls?: string; teaser?: boolean } };
/** rows after the first ones open with "Show all N <noun>" */
type Group = { rows: Row[]; more?: Row[]; noun?: string; moreLabel?: string;
  /** phones: show only the first `keep` rows; one button opens the rest, the "Show all" rows included */
  phoneKeep?: number };
/** more: rows behind "Show N more"; after: rows shown after that button (a section's own sub-tables) */
type Section = { id: string; title: string; rows: Row[]; more?: Row[]; noun?: string; moreLabel?: string; phoneKeep?: number; after?: Group[] };

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Phones only: rows folded behind one button row ("Show the 9 physical standards"); from sm up they are all shown and
 * the button row is not. The rows stay in the HTML (search engines read them).
 */
function phoneFolded(group: string, rows: Row[], open: string, title: React.ReactNode = ""): Row[] {
  const controls = rows.map((r) => foldId(group, r.key)).join(" ");
  // the teaser (or the label the rows carry) above, hidden once open; the button under the rows, so "Show fewer"
  // follows what it closes (11 Dec critique)
  return [
    ...(title ? [{ key: `tt-${group}`, label: title, value: null, toggle: { group, open, teaser: true } }] : []),
    ...rows.map((r) => ({ ...r, fold: group })),
    { key: `tg-${group}`, label: "", value: null, toggle: { group, open, controls } },
  ];
}

/** The id of a row a phone fold or "Show all" opens (aria-controls names them). */
const foldId = (group: string, key: string) => `f-${group}-${key}`.replace(/[^\w-]/g, "_");

/** Printed post text ready for its row: no "Qualification:" the row already says, no vacancy count it already shows. */
function tidyOther(text: string, vacancies?: number | string): string {
  let t = text.replace(/^\s*(educational\s+)?qualifications?\s*[:\-–]\s*/i, "");
  const m = t.match(/[.;,]?\s*(?:no\.?\s+of\s+)?vacanc(?:y|ies)\s*[:\-–]?\s*(\d+)\s*\.?\s*$/i);
  if (m && vacancies !== undefined && Number(m[1]) === Number(vacancies)) t = t.slice(0, m.index).trim();
  return t;
}

/** A heading row inside a section (an exam's stage, "Vacancies by category"). */
const subhead = (key: string, text: string): Row => ({ key, label: text, value: null, sub: true });

function linkOut(href: string, text: string, extra = "") {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1 ${extra} font-semibold text-navy underline underline-offset-2 hover:text-saffron break-all`}>
      {text} <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
    </a>
  );
}

function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

// --- the sections --------------------------------------------------------------------------------------

function overview(job: JobNotification): Section {
  const f = job.details?.facts || {};
  // the body links to its page here, with every notice it has posted (21 Nov)
  // a notice posted by another body (KEA for the Fire Services) names both: the link goes where it was posted
  const own = job.boardName && job.organization.toLowerCase().startsWith(job.boardName.toLowerCase());
  const boardLink = "-my-3 inline-block py-3 font-semibold text-navy underline underline-offset-2 hover:text-saffron";
  const rows: Row[] = [{ key: "org", label: "Organisation", value: !job.boardHref ? job.organization : own
    ? <Link href={job.boardHref} className={boardLink}>{job.organization}</Link>
    : <>{job.organization}<span className="mt-1 block text-sm text-ink-2">Notice posted by <Link href={job.boardHref} className={boardLink}>{job.boardName}</Link></span></> }];
  if (job.advtNo) rows.push({ key: "advt", label: "Advt. No.", value: job.advtNo });
  // the number of posts is in At a glance and in Posts and vacancies (11 Dec critique: said four times)
  rows.push({ key: "where", label: "Job location", value: f.postingPlace?.value ? <>{f.postingPlace.value} <PageRef job={job} page={f.postingPlace.page} /></> : job.isCentral ? "Central government (All India)"
    : [job.districtName, getStateBySlug(job.stateSlug)?.name].filter(Boolean).join(", ") || "State government" });
  for (const [k, label] of [["employmentType", "Type of job"], ["contractPeriod", "Contract period"], ["probation", "Probation"], ["bond", "Bond"]] as const) {
    const v = f[k];
    if (v?.value) rows.push({ key: k, label, value: <>{v.value.charAt(0).toUpperCase() + v.value.slice(1)} <PageRef job={job} page={v.page} /></> });
  }
  if (job.isWalkIn) rows.push({ key: "walkin", label: "Selection by", value: "Walk-in interview" });
  // "Details", the same word as its tab (12 Dec critique, round 11)
  return { id: "overview", title: "Details", rows };
}

const LIST_MEANING: Record<string, string> = {
  "Eligibility list": "Candidates whose forms and certificates are checked next. Being on it is not final selection.",
  "Rejected list": "Candidates the recruiting body has found not eligible or disqualified.",
};

function dates(job: JobNotification): Section {
  const { steps, update } = datesOf(job);
  const rows: Row[] = [];
  // a walk-in: where and when to come, as the notice prints them (read since 11 Dec); else a pointer to the notice
  const venue = job.details?.facts?.walkInVenue;
  const time = job.details?.facts?.reportingTime;
  const walkInRow: Row | null = !job.isWalkIn || isJobApplicationClosed(job) ? null
    : venue || time ? { key: "walkin-where", label: venue && time ? "Venue and reporting time" : venue ? "Venue" : "Reporting time", value: (
      <>
        {venue && <span className="block">{venue.value} <PageRef job={job} page={venue.page} /></span>}
        {time && <span className={cn("block", venue && "mt-1 font-semibold text-ink")}>{venue ? "Report: " : ""}{time.value}{venue?.page === time.page ? null : <> <PageRef job={job} page={time.page} /></>}</span>}
        {!venue && <span className="mt-1 block text-ink-2">Venue: as printed in the {linkOut(job.officialPdfUrl, "official notification", "min-h-[44px]")}</span>}
      </>
    ) }
    : { key: "walkin-where", label: "Venue and reporting time", value: <>As printed in the {linkOut(job.officialPdfUrl, "official notification", "min-h-[44px]")}</> };
  if (update) {
    rows.push({ key: "update", label: <span className="text-saffron">Update{update.date ? ` (${formatDate(update.date)})` : ""}</span>, value: update.text });
  }
  for (const s of steps) {
    rows.push({
      key: s.key,
      strong: s.key === "end" && s.when === "now",
      label: s.label,
      value: (
        <>
          <span className={s.when === "now" ? "font-bold text-ink" : s.when === "next" ? "text-ink-2" : "font-semibold text-ink"}>{s.value}</span>
          {s.doc && (
            <span className="mt-1 block text-sm text-ink-2">
              {/* the row already gives the date: a summary starting with it ("16/10/2026 Result…") drops it */}
              {s.doc.summary.replace(/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\s*[-–:]?\s*/, "")}
              {s.doc.datesText && <span className="block font-semibold text-ink">{s.doc.datesText}</span>}
              {/* what these lists mean for the reader, in general terms (the document itself has the detail) */}
              {LIST_MEANING[String(s.label)] && <span className="mt-1 block text-muted">{LIST_MEANING[String(s.label)]}</span>}
              <span className="mt-1 flex flex-wrap gap-x-4">
                {s.doc.copyName && <CopyLink name={s.doc.copyName} />}
                {linkOut(s.doc.url, "Official document", "min-h-[44px]")}
                {s.doc.page && <a href={s.doc.page} className="inline-flex min-h-[44px] items-center font-semibold text-navy underline underline-offset-2 hover:text-saffron">Details<span className="sr-only">: {typeof s.label === "string" ? s.label.toLowerCase() : "document"}, {s.value}</span></a>}
              </span>
            </span>
          )}
        </>
      ),
    });
  }
  // right under the walk-in date
  if (walkInRow) {
    const at = rows.findIndex((r) => r.key === "end");
    rows.splice(at >= 0 ? at + 1 : rows.length, 0, walkInRow);
  }
  return { id: "dates", title: datesHeading(job), rows };
}

/** The value most posts share, when at least 3 posts and half of them share it, else "". */
function common(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) if (v && v !== "See notification") counts.set(v, (counts.get(v) || 0) + 1);
  const [v, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || ["", 0];
  return n >= 3 && n >= values.length / 2 ? v : "";
}

const nameWords = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) || []);
/** The fuller read's post (postDetails) that is this listed post, by the words of their names. */
function samePost(a: string, b: string): boolean {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (norm(a) === norm(b)) return true;
  const wa = nameWords(a), wb = nameWords(b);
  const [small, big] = wa.size <= wb.size ? [wa, wb] : [wb, wa];
  return small.size > 0 && [...small].every((x) => big.has(x));
}

/** The one fuller-read post that is this post; none when two could be (no guessing). */
function onlyMatch<T extends { post: string }>(items: T[], name: string): T | undefined {
  const hits = items.filter((x) => samePost(x.post, name));
  return hits.length === 1 ? hits[0] : undefined;
}

const STOP = new Set(["with", "and", "the", "for", "from", "any", "its", "his", "her", "who", "has", "have", "that", "this", "are", "was", "not", "all"]);
const textWords = (t: string) => new Set((t.toLowerCase().match(/[a-z0-9][a-z0-9.]*[a-z0-9]|[a-z0-9]/g) || [])
  .map((w) => w.replace(/\./g, "")).filter((w) => w.length >= 2 && !STOP.has(w) && w !== "or"));
/** Most of a's words are already in b ("Also needed" restating the qualification). */
function restates(a: string, b: string): boolean {
  const wa = textWords(a), wb = textWords(b);
  if (!wa.size || !wb.size) return false;
  return [...wa].filter((x) => wb.has(x)).length / wa.size >= 0.6;
}

/** "As per rule 16.2 (post-wise qualifications)" says nothing a reader can use: treated as not stated. */
const vague = (q: string) => !q || q === "See notification" || /^(as per|see)\b|post-?wise/i.test(q.trim());
/** The read's fuller printed text for a post, when it holds the post's qualification: the Posts section prints it. */
function fullerOf(job: JobNotification, p: { postName: string; qualification: string }) {
  const o = onlyMatch((job.details?.postDetails || []).filter((x) => x.other), p.postName);
  return o && !vague(p.qualification) && restates(p.qualification, o.other) ? o : null;
}
const TOTAL_IN_NAME = /\s*\(\s*total\s+no\.?\s+of\s+posts?\s*[–-]\s*\d+\s*\)/i;

/** A part every post name ends with (" - Government/ZPP/MP"), when there are 2+ posts, else "". */
function sharedSuffix(names: string[]): string {
  if (names.length < 2) return "";
  const tails = names.map((n) => { const i = n.lastIndexOf(" - "); return i > 0 ? n.slice(i + 3).trim() : ""; });
  return tails[0] && tails.every((t) => t === tails[0]) ? tails[0] : "";
}

/** Rows past `keep` fold when a sub-table runs longer than `over`. */
function fold(rows: Row[], noun: string, over = 6, keep = 3): Group {
  return rows.length > over ? { rows: rows.slice(0, keep), more: rows.slice(keep), noun } : { rows };
}

/** A pay scale printed without a currency sign ("Pay scale 27,000-650-…") gets ₹ before its first amount. */
const rupee = (t: string) => (/₹|rs\.?\s?\d/i.test(t) ? t : t.replace(/(^|[\s:])(\d{1,3}(?:,\d{2,3})+)/, "$1₹$2"));

type PostParts = { count: React.ReactNode; pay: string; payAll: string; qual: React.ReactNode; also: React.ReactNode; sameQual: boolean };

/**
 * Three or more posts as one grid (29 Dec, owner's choice): Post | Posts | Pay | Qualification, a column only when some
 * post has it. Phones keep Post | Posts | Pay and show the qualification under the post's name. The first 8 posts show
 * (4 on phones), the rest behind "Show all N posts", as before.
 */
function postGrid(job: JobNotification, list: { postName: string; vacancies: number | string }[], parts: PostParts[],
  nameOf: (n: string) => string, tailOf: ((n: string) => string) | null) {
  // a pay column only when pay differs between posts; each cell then gives the post's own pay, shared or not
  const hasPay = new Set(parts.map((x) => x.payAll)).size > 1 && parts.some((x) => x.payAll);
  const hasQual = parts.some((x) => x.qual);
  const shown = (x: PostParts) => x.qual || x.also || x.sameQual;
  const hasAlso = parts.some((x) => x.also);
  const qualHead = hasQual ? "Qualification" : "Also needed";
  const extra = (x: PostParts) => (
    <>
      {x.qual || (x.sameQual && <span className="text-muted">As above</span>)}
      {x.also && <span className={x.qual ? "mt-1 block" : ""}>{(hasQual) && <span className="text-muted">Also needed: </span>}{x.also}</span>}
    </>
  );
  const cols: GridCol[] = [
    { head: "Post", min: "min-w-[8.5rem] sm:min-w-[11rem]" },
    { head: "Posts", num: true },
    ...(hasPay ? [{ head: "Pay", min: "min-w-[8rem]" }] : []),
    ...(hasQual || hasAlso ? [{ head: qualHead, phone: false, min: "min-w-[13rem]" }] : []),
  ];
  const nums = list.map((p) => (/^\s*\d[\d,]*\s*$/.test(String(p.vacancies)) ? Number(String(p.vacancies).replace(/,/g, "")) : NaN));
  const sum = nums.reduce((a, b) => a + b, 0);
  const total = nums.every((n) => !isNaN(n)) && sum === job.totalVacancies && sum > 0 ? ["Total", sum.toLocaleString("en-IN")] : undefined;
  const fold = (n: number) => n >= FIRST
    ? { "data-more": "rows-posts", hidden: true, ...(n >= 4 ? { "data-fold": "ph-posts" } : {}), id: foldId("rows-posts", `p${n}`) }
    : n >= 4 ? { "data-fold": "ph-posts", id: foldId("ph-posts", `p${n}`) } : {};
  const rows: GridRow[] = [];
  const order = tailOf ? [...new Set(list.map((p) => tailOf(p.postName)))].flatMap((t) => list.map((p, i) => [p, i] as const).filter(([p]) => tailOf(p.postName) === t)) : list.map((p, i) => [p, i] as const);
  let n = 0;
  let lastTail: string | null = null;
  for (const [p, i] of order) {
    const x = parts[i];
    if (tailOf && tailOf(p.postName) !== lastTail) {
      lastTail = tailOf(p.postName);
      const noId: Record<string, unknown> = { ...fold(n) };
      delete noId.id;
      rows.push({ key: `t-${lastTail}`, sub: lastTail, cells: [], attrs: noId });
    }
    const count = /\d/.test(String(p.vacancies)) ? String(p.vacancies) : <span className="font-normal text-muted">In the notice</span>;
    rows.push({ key: `p${i}`, attrs: fold(n), note: (hasQual || hasAlso) && (x.qual || x.also) ? extra(x) : undefined, cells: [
      nameOf(p.postName),
      <b key="c" className="text-ink">{count}</b>,
      ...(hasPay ? [x.payAll || <span key="pn" className="text-muted">In the notice</span>] : []),
      ...(hasQual || hasAlso ? [shown(x) ? extra(x) : null] : []),
    ] });
    n++;
  }
  const hidden = (from: number, prefix: string) => list.slice(from).map((_, k) => foldId(prefix, `p${from + k}`));
  return (
    <>
      <FactGrid cols={cols} rows={rows} total={total} />
      {list.length > FIRST && (
        <div className="print:hidden max-sm:hidden">
          <ShowMore group="rows-posts" controls={hidden(FIRST, "rows-posts").join(" ")} more={`Show all ${list.length} posts`} />
        </div>
      )}
      {list.length > 4 && (
        <div className="print:hidden sm:hidden">
          <PhoneFold group="ph-posts" also={list.length > FIRST ? "rows-posts" : undefined}
            controls={[...hidden(4, "ph-posts").slice(0, Math.max(0, FIRST - 4)), ...hidden(FIRST, "rows-posts")].join(" ")} open={`Show all ${list.length} posts`} />
        </div>
      )}
    </>
  );
}

function posts(job: JobNotification): Section | null {
  if (!hasPostsCard(job)) return null;
  const d = job.details || {};
  const list = getJobPostBreakdown(job).map((p) => ({ ...p, qualification: vague(p.qualification) ? "See notification" : p.qualification }));
  const suffix = sharedSuffix(list.map((p) => p.postName));
  const tailOf = (n: string) => { const i = n.lastIndexOf(" - "); return i > 0 ? n.slice(i + 3).trim() : ""; };
  // no single suffix, but a few that each cover 2+ posts: the posts sit under a small heading per suffix
  const tails = new Map<string, number>();
  for (const p of list) tails.set(tailOf(p.postName), (tails.get(tailOf(p.postName)) || 0) + 1);
  const grouped = !suffix && tails.size > 1 && tails.size <= 4 && [...tails].every(([t, n]) => t && n >= 2);
  const nameOf = (n: string) => (suffix || grouped ? n.slice(0, n.lastIndexOf(" - ")) : n).replace(TOTAL_IN_NAME, "").trim();
  const quals = new Set(list.map((p) => p.qualification));
  const pays = new Set(list.map((p) => p.payLevel));
  const sharedQual = quals.size > 1 ? common(list.map((p) => p.qualification)) : "";
  const unstated = list.filter((p) => quals.size > 1 && p.qualification === "See notification"
    && !onlyMatch((d.postDetails || []).filter((x) => x.other), p.postName)).length;
  const qualAbove = !sharedQual && unstated >= 3;
  // the fuller printed qualification, when it is word for word the same for every post: said once above the posts
  // (11 Dec critique: UKSSSC repeated "Intermediate examination of Uttarakhand Board…" under all 11 posts)
  const fullers = list.map((p) => fullerOf(job, p));
  const oneFuller = list.length > 1 && fullers.every(Boolean)
    && new Set(fullers.map((o) => tidyOther(o!.other).toLowerCase().replace(/\s+/g, " "))).size === 1 ? fullers[0] : null;
  const sharedPay = pays.size > 1 ? common(list.map((p) => p.payLevel)) : "";
  // each post's facts in parts: the grid gives each its column, the short list stacks them under the name
  const partsOf = (p: (typeof list)[number]) => {
    const count = /\d/.test(String(p.vacancies))
      ? <b className="text-sm text-ink tabular-nums">{`${p.vacancies} post${String(p.vacancies) === "1" ? "" : "s"}`}</b>
      : <span className="text-muted">Number in the notice</span>;
    const pay = pays.size > 1 && p.payLevel !== "See notification" && p.payLevel !== sharedPay
      ? payText(p.payLevel).replace(/^pay\s*(?=[₹\d])/i, "") : "";
    const o = onlyMatch((d.postDetails || []).filter((x) => x.other), p.postName);
    let qual: React.ReactNode = null;
    // the fuller printed text already holds the qualification: it is shown once, as the qualification
    const fuller = !oneFuller && o && p.qualification !== "See notification" && restates(p.qualification, o.other);
    const showQual = quals.size > 1 && p.qualification !== "See notification" && p.qualification !== sharedQual;
    if (quals.size > 1 && p.qualification === "See notification" && o) qual = <>{tidyOther(o.other, p.vacancies)} <PageRef job={job} page={o.page} /></>;
    else if (quals.size > 1 && p.qualification === "See notification" && !fuller) qual = qualAbove ? null : "see the official notification";
    else if (showQual || fuller) qual = <>{fuller ? tidyOther(o!.other, p.vacancies) : p.qualification}{fuller && <> <PageRef job={job} page={o!.page} /></>}</>;
    // what else this post asks for (marks, TET...), with its qualification instead of a separate list
    const also = o && p.qualification !== "See notification" && !restates(o.other, p.qualification) && !restates(p.qualification, o.other)
      ? <>{tidyOther(o.other, p.vacancies)} <PageRef job={job} page={o.page} /></> : null;
    const payAll = p.payLevel !== "See notification" ? payText(p.payLevel).replace(/^pay\s*(?=[₹\d])/i, "") : "";
    return { count, pay, payAll, qual, also, sameQual: !!sharedQual && p.qualification === sharedQual };
  };
  const parts = list.map(partsOf);
  const all: Row[] = list.map((p, i) => {
    const { count, pay, qual, also } = parts[i];
    return {
      key: `p${i}`,
      stack: true,
      label: nameOf(p.postName),
      value: (
        <>
          {count}
          {pay && <span className="mt-1 block"><span className="text-muted">Pay: </span>{pay}</span>}
          {qual && <span className="mt-1 block"><span className="text-muted">Qualification: </span>{qual}</span>}
          {also && <span className="mt-1 block"><span className="text-muted">Also needed: </span>{also}</span>}
        </>
      ),
    };
  });
  const rows: Row[] = [];
  if (suffix) rows.push({ info: true, key: "under", label: list.length > 2 ? "All posts are in" : "Both posts are in", value: suffix });
  if (pays.size === 1 && list.length && [...pays][0] !== "See notification") {
    rows.push({ info: true, key: "pay", label: list.length > 1 ? "Pay (all posts)" : "Pay", value: rupee(payText([...pays][0])) });
  } else if (sharedPay && list.length < 3) {
    rows.push({ info: true, key: "pay", label: "Pay (unless shown below)", value: rupee(payText(sharedPay)) });
  } else if (!list.length && job.salary) {
    rows.push({ key: "pay", label: "Pay", value: rupee(payText(job.salary)) });
  }
  if (oneFuller) rows.push({ info: true, key: "qual", label: "Qualification (all posts)", value: <>{tidyOther(oneFuller.other)} <PageRef job={job} page={oneFuller.page} /></> });
  else if (sharedQual) rows.push({ info: true, key: "qual", label: "Qualification (unless shown below)", value: sharedQual });
  if (!list.length && job.totalVacancies > 0) rows.push({ key: "n", label: "Posts", value: job.totalVacancies.toLocaleString("en-IN") });
  let postRows = all;
  if (grouped) {
    postRows = [];
    for (const tail of tails.keys()) {
      postRows.push(subhead(`tail-${tail}`, tail));
      list.forEach((p, i) => { if (tailOf(p.postName) === tail) postRows.push(all[i]); });
    }
  }
  let more: Row[] = [];
  if (list.length >= 3) rows.push({ key: "post-grid", wide: true, label: "", value: postGrid(job, list, parts, nameOf, grouped ? tailOf : null) });
  else {
    const cut = grouped ? postRows.findIndex((_, i) => postRows.slice(0, i + 1).filter((r) => !r.sub).length > FIRST) : FIRST;
    rows.push(...(cut > 0 ? postRows.slice(0, cut) : postRows));
    more = cut > 0 ? postRows.slice(cut) : [];
  }

  const after: Group[] = [];
  // vacancies by category as a real grid (28 Dec, owner's choice; it was a "GM 8 · SC 2 · Total 16" line per post)
  if (job.reservationTables?.length) {
    // one table per post, the caption once above them (30 Dec: KEA's classification files list several posts)
    const ts = job.reservationTables;
    after.push({ rows: [subhead("res", "Vacancies by category"), { key: "res-printed", wide: true, label: "", value: (
      <div className="space-y-6">
        {ts.map((t, i) => {
          // a legend printed under every table (KEA's disability kinds) is said once
          const before = new Set(ts.slice(0, i).flatMap((x) => x.notes || []));
          return <PrintedTable key={i} t={{ ...t, notes: (t.notes || []).filter((n) => !before.has(n)) }} caption={i === 0} title={t.post} />;
        })}
      </div>
    ) }] });
  } else if (job.reservationTable?.rows.length) {
    after.push({ rows: [subhead("res", "Vacancies by category"), { key: "res-printed", wide: true, label: "", value: <PrintedTable t={job.reservationTable} /> }] });
  } else if (job.reservation?.rows.length) {
    after.push({ rows: [subhead("res", "Vacancies by category"), { key: "res-table", wide: true, label: "", value: <ReservationTable job={job} /> }] });
  }
  if (d.regionVacancies?.length) {
    const byPost = [...new Set(d.regionVacancies.map((r) => r.post))];
    for (const post of byPost) {
      const regs = d.regionVacancies.filter((x) => x.post === post).map((r): Row => (
        { key: `reg-${post}-${r.region}`, label: r.region, value: <b className="text-ink tabular-nums">{r.count.toLocaleString("en-IN")}</b> }));
      const g = fold(regs, "districts", 10, 6);
      after.push({ ...g, rows: [subhead(`reg-${post}`, `Vacancies by district / region${post && byPost.length > 1 ? `: ${nameOf(post)}` : ""}`), ...g.rows] });
    }
  }
  const req = (d.postDetails || []).filter((p) => p.experience);
  if (req.length) {
    const exp = req.map((p): Row => ({ key: `exp-${p.post}`, stack: true, label: nameOf(p.post), value: <>{p.experience} <PageRef job={job} page={p.page} /></> }));
    const g = fold(exp, "entries");
    after.push({ ...g, rows: [subhead("exp", "Experience required"), ...g.rows] });
  }
  // phones: the first 4 posts, then one button for the rest (11 Dec critique); wider screens keep 8 and "Show all"
  const fourth = rows.reduce((at, r, i) => (at < 0 && rows.slice(0, i + 1).filter((x) => !x.sub && !x.info).length === 4 ? i : at), -1);
  const phoneKeep = fourth >= 0 && (fourth < rows.length - 1 || more.length) ? fourth + 1 : undefined;
  return { id: "posts", title: "Posts and vacancies", rows, more: more.length ? more : undefined, noun: "posts", phoneKeep, after };
}

type Limit = NonNullable<JobNotification["ageLimits"]>[number];

/**
 * One stored post that names several ("वन आरक्षी, स्पेशल टाइगर गार्ड्स"): each on its own line. Split at commas outside
 * brackets only, and not before a grade or class ("Assistant, Grade II" is one post) (12 Dec critique, round 11).
 */
function postsIn(post: string): string[] {
  const parts: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < post.length; i++) {
    const c = post[i];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (c === "," && depth === 0) { parts.push(post.slice(from, i).trim()); from = i + 1; }
  }
  parts.push(post.slice(from).trim());
  const ok = parts.length > 1 && parts.every((x) => x && !/^(grade|gr\.?|class|group|cat(egory)?|post|level)\b/i.test(x));
  return ok ? parts : [post];
}

/**
 * The printed age limits said once. Several posts: a small heading per post (or set of posts sharing limits), then one
 * row per category. A category with no minimum of its own keeps its post's minimum ("21 to 33", not "Up to 33").
 */
function ageRows(limits: Limit[]): Row[] {
  const allPosts = [...new Set(limits.map((l) => l.post).filter(Boolean))];
  const cats = new Set(limits.map((l) => l.category));
  const groups = new Map<string, { min?: number; max: number; category: string; posts: string[] }>();
  for (const l of limits) {
    const key = `${l.category}|${l.min || 0}|${l.max}`;
    const g = groups.get(key) || { min: l.min || undefined, max: l.max, category: l.category, posts: [] };
    if (l.post && !g.posts.includes(l.post)) g.posts.push(l.post);
    groups.set(key, g);
  }
  const byPosts = new Map<string, { posts: string[]; items: { min?: number; max: number; category: string }[] }>();
  for (const g of groups.values()) {
    const k = allPosts.length > 1 ? (g.posts.length === allPosts.length ? "" : g.posts.join("; ")) : "";
    const b = byPosts.get(k) || { posts: g.posts, items: [] };
    b.items.push(g);
    byPosts.set(k, b);
  }
  const rows: Row[] = [];
  let n = 0;
  // one limit per set of posts and no categories (UKSSSC: 7 posts, 4 limits): the limit first, its posts under it, one
  // to a line (12 Dec critique, round 10: one cell ran the posts and limits together)
  if (byPosts.size > 1 && cats.size === 1 && ![...byPosts.keys()].includes("")) {
    rows.push(subhead("agep", "Age limit by post"));
    for (const b of byPosts.values()) {
      const g = b.items[0];
      rows.push({ key: `age${n++}`, label: <b className="text-ink tabular-nums">{g.min ? `${g.min} to ${g.max}` : `Up to ${g.max}`} years</b>, value: (
        <>{b.posts.flatMap(postsIn).map((p, i) => <span key={i} className="block">{p}</span>)}</>
      ) });
    }
    return rows;
  }
  // the same categories for every post (EIBI: MT and Manager): one row per category, each post's limit in it
  const lists = [...byPosts.values()].map((b) => b.items.map((x) => x.category).join("|"));
  if (byPosts.size > 1 && byPosts.size <= 4 && ![...byPosts.keys()].includes("") && lists.every((l) => l === lists[0])) {
    const posts = [...byPosts.entries()];
    rows.push(subhead("agep", "Age limit by post"));
    posts[0][1].items.forEach((first, i) => {
      rows.push({ key: `age${i}`, label: first.category || "General / others", value: (
        <>{posts.map(([k, b]) => {
          const mins = new Set(b.items.map((x) => x.min).filter(Boolean));
          const g = b.items[i];
          const min = g.min || (mins.size === 1 ? [...mins][0] : undefined);
          return <span key={k} className="block"><span className="text-ink-2">{k}: </span><b className="whitespace-nowrap text-ink tabular-nums">{min ? `${min} to ${g.max}` : `Up to ${g.max}`} years</b></span>;
        })}</>
      ) });
    });
    return rows;
  }
  for (const [k, b] of byPosts) {
    const mins = new Set(b.items.map((x) => x.min).filter(Boolean));
    const postMin = mins.size === 1 ? [...mins][0] : undefined;
    if (byPosts.size > 1) rows.push(subhead(`agep${n}`, `Age limit: ${k || "all posts"}`));
    for (const g of b.items) {
      const min = g.min || postMin;
      const label = byPosts.size > 1 ? (cats.size > 1 ? g.category || "General / others" : "All candidates")
        : cats.size > 1 && g.category ? `Age limit (${g.category})` : "Age limit";
      rows.push({ key: `age${n++}`, label, value: <b className="text-ink tabular-nums">{min ? `${min} to ${g.max}` : `Up to ${g.max}`} years</b> });
    }
  }
  return rows;
}

const capFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/**
 * Age limits as a table (29 Dec, owner's choice). Three layouts, from the notice's own facts only:
 * 1/2. by category: Category | Age limit | Relaxation. Categories with the same limits share a row; a relaxation goes on
 *      its category's row, else on a row of its own ("as for General / others" or "their category's limit"): the
 *      relaxation is never added to a limit, as some notices cap or date it differently.
 * 3.   by post and category: posts down the side, categories across, the upper age in each cell (the minimum said once
 *      above when every post shares it); by post alone: Post | Age limit.
 * Returns null when none fits (the rows of ageRows are shown then).
 */
type AgeLine = { cat: string; min?: number; max: number; post?: string };
type Relax = { category: string; years: number; page?: number };
const span = (min: number | undefined, max: number) => (min ? `${min} to ${max} years` : `Up to ${max} years`);
const catKey = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, "");

function ageTable(job: JobNotification, lines: AgeLine[], rel: Relax[]): React.ReactNode | null {
  // every post with the same limits (CSIR: three posts, 35 each): one limit, said once
  const sig = (l: AgeLine) => `${l.cat}|${l.min || 0}|${l.max}`;
  if (new Set(lines.map((l) => l.post || "")).size > 1) {
    const by = new Map<string, string[]>();
    for (const l of lines) by.set(l.post || "", [...(by.get(l.post || "") || []), sig(l)]);
    const sets = [...by.values()].map((v) => [...new Set(v)].sort().join(","));
    if (sets.every((x) => x === sets[0])) lines = lines.filter((l, i) => lines.findIndex((m) => sig(m) === sig(l)) === i).map((l) => ({ ...l, post: undefined }));
  }
  const posts = [...new Set(lines.map((l) => l.post || ""))];
  const cats = [...new Set(lines.map((l) => l.cat))];
  const relCell = (r: Relax) => <>{`+${r.years} year${r.years === 1 ? "" : "s"}`} <PageRef job={job} page={r.page} /></>;
  const relGrid = rel.length ? (
    <div className="mt-4">
      <p className="mb-1 text-[13px] font-semibold text-ink">Upper age relaxation</p>
      <FactGrid cols={[{ head: "Category", min: "min-w-[9rem]" }, { head: "Relaxation", min: "min-w-[6rem]" }]}
        rows={rel.map((r, i) => ({ key: `r${i}`, cells: [r.category, relCell(r)] }))} />
    </div>
  ) : null;
  // 3. by post (and category)
  if (posts.length > 1 && posts.every(Boolean)) {
    const mins = new Set(lines.map((l) => l.min || 0));
    const oneMin = mins.size === 1 ? [...mins][0] : 0;
    const cell = (l?: AgeLine) => (!l ? null : oneMin || !l.min ? String(l.max) : `${l.min}–${l.max}`);
    if (cats.length === 1) {
      const rows = posts.map((p, i) => {
        const l = lines.find((x) => x.post === p)!;
        return { key: `p${i}`, cells: [<React.Fragment key="n">{postsIn(p).map((x, j) => <span key={j} className="block">{x}</span>)}</React.Fragment>, <b key="a" className="tabular-nums">{span(l.min, l.max)}</b>] };
      });
      return <><FactGrid cols={[{ head: "Post", min: "min-w-[10rem]" }, { head: cats[0] ? `Age limit (${cats[0]})` : "Age limit", min: "min-w-[7.5rem]" }]} rows={rows} />{relGrid}</>;
    }
    if (cats.length > 8 || cats.some((c) => !c)) return null;
    const rows = posts.map((p, i) => ({ key: `p${i}`, cells: [p, ...cats.map((c) => cell(lines.find((l) => l.post === p && l.cat === c)))] }));
    return (
      <>
        <p className="mb-1 text-[13px] text-muted">
          Upper age in years{oneMin ? `; minimum ${oneMin} for all posts` : ""}. A dash: no limit printed for that category.
          {cats.length > 3 && <span className="sm:hidden"> Swipe the table sideways for every column.</span>}
        </p>
        <FactGrid cols={[{ head: "Post", min: "min-w-[9rem] sm:min-w-[13rem]" }, ...cats.map((c) => ({ head: c, num: true }))]} rows={rows} />
        {relGrid}
      </>
    );
  }
  if (posts.length > 1) return null;          // some limits name a post, others not: shown as printed rows
  // 1/2. by category
  if (cats.length < 2 && !rel.length) return null;
  const groups: { cats: string[]; min?: number; max: number }[] = [];
  for (const l of lines) {
    const g = groups.find((x) => (x.min || 0) === (l.min || 0) && x.max === l.max);
    if (g) { if (!g.cats.includes(l.cat)) g.cats.push(l.cat); } else groups.push({ cats: [l.cat], min: l.min, max: l.max });
  }
  const label = (c: string) => c || (cats.length > 1 || rel.length ? "General / others" : "All candidates");
  const onRow = new Map<number, Relax>();
  const own: Relax[] = [];
  for (const r of rel) {
    const i = groups.findIndex((g) => g.cats.length === 1 && g.cats[0] && catKey(g.cats[0]) === catKey(r.category));
    if (i >= 0 && !onRow.has(i)) onRow.set(i, r); else own.push(r);
  }
  const base = groups.length === 1 ? `as for ${groups[0].cats.map(label).join(", ")}` : "their category's limit";
  const withRel = rel.length > 0;
  const rows: GridRow[] = [
    ...groups.map((g, i) => ({ key: `g${i}`, cells: [g.cats.map(label).join(", "), <b key="a" className="tabular-nums">{span(g.min, g.max)}</b>,
      ...(withRel ? [onRow.has(i) ? relCell(onRow.get(i)!) : null] : [])] })),
    ...own.map((r, i) => ({ key: `r${i}`, cells: [r.category, <span key="b" className="text-ink-2">{base}</span>, relCell(r)] })),
  ];
  return <FactGrid cols={[{ head: "Category", min: "min-w-[8rem]" }, { head: "Age limit", min: "min-w-[7rem]" }, ...(withRel ? [{ head: "Relaxation", min: "min-w-[5.5rem]" }] : [])]} rows={rows} />;
}


/**
 * Older readings keep the age as one printed sentence. When it lists one limit per category ("General 40 years;
 * 2A/2B 43 years", "maximum 40 years (general), 43 years (Cat 2A)"), the rows it states; else null (shown as printed).
 */
function ageFromText(text: string): { min?: number; rows: { cat: string; max: number }[] } | null {
  let t = text.trim();
  const m = t.match(/\bmin(?:imum)?(?:\s*age)?\s*:?\s*(\d{2})\s*years?\s*[;,]?/i);
  const min = m ? Number(m[1]) : undefined;
  if (m) t = t.replace(m[0], " ");
  t = t.replace(/\b(?:upper\s*)?max(?:imum)?(?:\s*age(?:\s*limit)?)?\s*:?/gi, " ").trim();
  const rows: { cat: string; max: number }[] = [];
  const bracketed = /(\d{2})\s*years?\s*\(([^)]+)\)/gi;
  const hits = [...t.matchAll(bracketed)];
  if (hits.length >= 2 && t.replace(bracketed, "").replace(/[\s,;.]/g, "") === "") {
    for (const h of hits) rows.push({ cat: h[2].trim(), max: Number(h[1]) });
  } else {
    for (const part of t.split(";").map((p) => p.trim().replace(/[.,]$/, "")).filter(Boolean)) {
      const p = part.match(/^(.+?)\s+(\d{2})\s*years?$/i);
      if (!p) return null;
      rows.push({ cat: p[1].replace(/\bcandidates?\b/i, "").trim(), max: Number(p[2]) });
    }
  }
  return rows.length >= 2 && rows.every((r) => r.cat && r.max >= 18 && r.max <= 65) ? { min, rows } : null;
}

/** The same for an older reading's fee sentence ("Rs 750 (general); Rs 500 (SC, ST); PwBD exempt"); else null. */
function feeFromText(text: string): { rows: { cat: string; amount: number }[]; notes: string[] } | null {
  const rows: { cat: string; amount: number }[] = [];
  const notes: string[] = [];
  for (const part of text.split(";").map((p) => p.trim().replace(/\.$/, "")).filter(Boolean)) {
    const a = part.match(/^(?:rs\.?|₹)\s*([\d,]+)(?:\/-)?\s*(?:\((.+)\)|for\s+(.+))$/i);
    if (a) { rows.push({ cat: (a[2] || a[3]).trim(), amount: Number(a[1].replace(/,/g, "")) }); continue; }
    const e = part.match(/^(.+?)\s+(?:are\s+|is\s+)?(?:exempt(?:ed)?|nil|no fee)$/i);
    if (e) { rows.push({ cat: e[1].trim(), amount: 0 }); continue; }
    if (/\d/.test(part)) return null;
    notes.push(part);
  }
  return rows.length >= 2 ? { rows, notes } : null;
}

function eligibility(job: JobNotification): Section | null {
  if (!hasEligibility(job)) return null;
  const d = job.details || {};
  const limits = job.ageLimits || [];
  // "See notification" (no age read) counts as no wording: no row then (16 Dec)
  const wording = /^see notification/i.test(ageText(job).trim()) ? "" : ageText(job).trim();
  const printed = !limits.length && wording ? ageFromText(wording) : null;
  const rows: Row[] = [];
  const rel: Relax[] = (d.ageRelaxations || []).map((r) => ({ category: r.category, years: r.years, page: r.page }));
  const lines: AgeLine[] = limits.length
    ? limits.map((l) => ({ cat: (l.category || "").trim(), min: l.min || undefined, max: l.max, post: l.post || undefined }))
    : printed ? printed.rows.map((r) => ({ cat: capFirst(r.cat), min: printed.min, max: r.max })) : [];
  const table = lines.length ? ageTable(job, lines, rel) : null;
  if (table) {
    rows.push(subhead("agep", "Age limit"), { key: "age-table", wide: true, label: "", value: table });
  } else if (limits.length) {
    rows.push(...ageRows(limits));
  } else if (printed) {
    printed.rows.forEach((r, i) => rows.push({ key: `age${i}`, label: `Age limit (${capFirst(r.cat)})`,
      value: <b className="text-ink tabular-nums">{printed.min ? `${printed.min} to ${r.max}` : `Up to ${r.max}`} years</b> }));
  } else if (wording) {
    rows.push({ key: "age", label: "Age limit", value: wording });
  }   // no age given: no row (16 Dec: "See the official notification" rows made pages look empty)
  if (job.ageAsOn || ((limits.length || printed) && wording)) {
    rows.push({ key: "asOn", label: job.ageAsOn ? "Age counted as on" : "Age rule as printed", value: (
      <>
        {job.ageAsOn && formatDate(job.ageAsOn)}
        {(limits.length > 0 || printed) && wording && (
          job.ageAsOn || printed || table ? (
            <details className="group mt-1">
              <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-navy hover:text-saffron [&::-webkit-details-marker]:hidden">
                <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />{job.ageAsOn ? "The age rule in full" : "Show the age rule in full"}
              </summary>
              <span className="block pb-1 text-ink-2">{wording.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => formatDate(d))}</span>
            </details>
          ) : wording
        )}
      </>
    ) });
  }
  const relRows: Row[] = table ? [] : (d.ageRelaxations || []).map((r) => ({ key: `rel-${r.category}`, label: `Relaxation: ${r.category}`,
    value: <>{`+${r.years} year${r.years === 1 ? "" : "s"}`} <PageRef job={job} page={r.page} /></> }));
  // phones: the first two, the rest behind a button (11 Dec critique: five or more full rows)
  rows.push(...(relRows.length > 3 ? [...relRows.slice(0, 2), ...phoneFolded("rel", relRows.slice(2), `Show all ${relRows.length} relaxations`)] : relRows));
  const relaxations = (d.ageRelaxations || []).map((r) => ({ category: r.category, years: r.years }));
  if (job.ageAsOn && limits.length) {
    // phones: the checker right under the age facts it uses, open (11 Dec critique: the box at the top only links
    // here); wide screens keep it folded beside the facts
    const inline = !isJobApplicationClosed(job);
    rows.push({ key: "ageCheck", label: "Check your age", value: (
      <>
      {inline && (
        <div id="age-check" tabIndex={-1} className="scroll-mt-40 outline-none lg:hidden"><AgeCheck asOn={job.ageAsOn} limits={limits} relaxations={relaxations} heading={false} /></div>
      )}
      <details className={cn("group", inline && "max-lg:hidden")}>
        <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 font-semibold text-navy hover:text-saffron [&::-webkit-details-marker]:hidden">
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />Enter your date of birth
        </summary>
        <div className="pt-2"><AgeCheck asOn={job.ageAsOn} limits={limits} relaxations={relaxations} /></div>
      </details>
      </>
    ) });
  }
  // a stored text cut short ("…suitable experience may be…"): the post's full printed text when it continues it,
  // else said to continue in the notice (11 Dec critique, NAMO)
  const quals = qualificationsOf(job).map((q) => {
    if (!/(…|\.\.\.)$/.test(q)) return q;
    const head = q.replace(/\s*(…|\.\.\.)$/, "").toLowerCase().replace(/\s+/g, " ");
    const full = (job.posts || []).map((p) => p.qualification.trim()).find((t) => t.toLowerCase().replace(/\s+/g, " ").startsWith(head.slice(0, Math.min(head.length, 60))) && t.length > head.length);
    return full || `${q.replace(/\s*(…|\.\.\.)$/, "")}… (see the notification)`;
  });
  const postQuals = new Set((job.posts || []).map((p) => p.qualification.trim()).filter(Boolean));
  // every post asks for the same and the Posts section does not print it (it does only from the fuller read): printed
  // here in full (2 Jan: single-post pages said "Graduate: as printed under Posts and vacancies", where nothing was)
  const listedPosts = getJobPostBreakdown(job);
  const unprinted = listedPosts.length > 0 && !vague(listedPosts[0].qualification)
    && listedPosts.every((p) => p.qualification === listedPosts[0].qualification) && !listedPosts.some((p) => fullerOf(job, p));
  // one post: its own wording, or the notice's one overall wording when that says the same with more detail; several
  // posts: the notice's overall wordings (below), as their shared text can be a stub ("MBBS", "Clause 1 criteria")
  const own = unprinted && (listedPosts.length === 1 || !quals.length) ? listedPosts[0].qualification.trim() : "";
  const same = (own && quals.length === 1 && quals[0].length > own.length && restates(own, quals[0]) ? quals[0] : own).replace(/[.;]+$/, "");
  // one requirement in two wordings is said once, in the longer
  const said = unprinted ? quals.filter((q) => !quals.some((o) => o.length > q.length && restates(q, o))) : quals;
  const varies = !unprinted && (postQuals.size > 1 || quals.length > 1) && (job.posts || []).length > 1;
  // one post whose row in Posts prints the qualification: pointed to, not said again in other words (11 Dec
  // critique, NAMO: three versions of one qualification)
  const inPosts = !unprinted && listedPosts.length === 1 && !vague(listedPosts[0].qualification);
  if (same || inPosts || varies || quals.length) rows.push({ key: "qual", label: "Qualification", value: same
    ? /(…|\.\.\.)$/.test(same) ? `${same.replace(/\s*(…|\.\.\.)$/, "")}… (see the notification)` : same
    : inPosts
    ? <>{qualificationLabel(job) && qualificationLabel(job) !== "Varies by post" ? `${qualificationLabel(job)}: ` : ""}as printed under <a href="#posts" className="-my-3 inline-block py-3 font-semibold text-navy underline underline-offset-2">Posts and vacancies</a></>
    : varies
    ? <>Differs by post{qualificationLabel(job) && qualificationLabel(job) !== "Varies by post" ? ` (${qualificationLabel(job)})` : ""}: see <a href="#posts" className="-my-3 inline-block py-3 font-semibold text-navy underline underline-offset-2">Posts and vacancies</a></>
    : [...new Set(said.map((q) => q.trim().replace(/[.;]+$/, "")))].join("; ") });
  for (const [k, label] of [["nationality", "Nationality"], ["domicile", "Domicile"], ["language", "Language"]] as const) {
    const v = d.facts?.[k];
    // a language rule the qualification already prints ("Desirable: knowledge of local language") is not a row of its own
    if (k === "language" && v?.value && [...(job.posts || []).map((p) => p.qualification), ...quals].some((q) => /\blanguage\b/i.test(q))) continue;
    if (v?.value) rows.push({ key: k, label, value: <>{v.value} <PageRef job={job} page={v.page} /></> });
  }
  // shown on the post's own row when the post is listed; here only for a notice without a post list
  const other = listedPosts.length ? [] : (d.postDetails || []).filter((p) => p.other);
  if (other.length && other.length <= 3) {
    for (const p of other) {
      const t = tidyOther(p.other, job.totalVacancies);
      // "Qualification: 1. MBBS..." is the qualification, not something else needed (NAMO, 11 Dec critique)
      const isQual = /^\s*(educational\s+)?qualifications?\s*[:\-–]/i.test(p.other);
      rows.push({ key: `oth-${p.post}`, label: isQual ? (other.length > 1 ? `Qualification: ${p.post}` : "Qualification (as printed)") : other.length > 1 ? `Also needed: ${p.post}` : "Also needed", value: <>{t} <PageRef job={job} page={p.page} /></> });
    }
  }
  if (d.physical?.length) {
    // one note for every measure ("Armed Police posts") goes in the heading, not under each row (11 Dec critique)
    const counts = new Map<string, number>();
    for (const r of d.physical) if (r.note.trim()) counts.set(r.note.trim(), (counts.get(r.note.trim()) || 0) + 1);
    const top = [...counts].sort((a, b) => b[1] - a[1])[0];
    // the note most measures share; the others keep their own ("Only for women candidates")
    const oneNote = top && top[1] >= 2 && top[1] >= d.physical.length * 0.6 ? top[0] : "";
    rows.push(subhead("phys", oneNote ? `Physical standards (${oneNote})` : "Physical standards"));
    // a grid, Measure | Men | Women (29 Dec, owner's choice); one value for everyone: Measure | Standard
    const both = d.physical.some((r) => r.women);
    const cols: GridCol[] = both
      ? [{ head: "Measure", min: "min-w-[7rem]" }, { head: "Men", min: "min-w-[6rem]" }, { head: "Women", min: "min-w-[6rem]" }]
      : [{ head: "Measure", min: "min-w-[7rem]" }, { head: "Standard", min: "min-w-[8rem]" }];
    const bands = (t: string) => /…/.test(t) ? <span className="block text-[13px] text-muted">Bands in between: in the notification</span> : null;
    const grid: GridRow[] = d.physical.map((r, i) => ({ key: `ph${i}`, cells: [
      <React.Fragment key="t">
        {r.test} <PageRef job={job} page={r.page} />
        {r.note && r.note.trim() !== oneNote && <span className="block text-[13px] font-normal text-ink-2">{r.note}</span>}
      </React.Fragment>,
      ...(both ? [r.men ? <React.Fragment key="m">{r.men}{bands(r.men)}</React.Fragment> : null, r.women ? <React.Fragment key="w">{r.women}{bands(r.women)}</React.Fragment> : null]
        : [r.men ? <React.Fragment key="m">{r.men}{bands(r.men)}</React.Fragment> : null]),
    ] }));
    const gridRow: Row = { key: "phys-grid", wide: true, label: "", value: <FactGrid cols={cols} rows={grid} /> };
    // phones: one line naming the measures, the table behind a button (11 Dec, owner's choice)
    const names = [...new Set(d.physical.map((r) => r.test.toLowerCase()))];
    rows.push(...(d.physical.length > 2
      ? phoneFolded("phys", [gridRow], `Show all ${d.physical.length} standards`, <span className="text-ink-2">{capFirst(names.slice(0, 3).join(", "))}{names.length > 3 ? " and more" : ""}</span>)
      : [gridRow]));
  }
  return rows.length ? { id: "eligibility", title: "Who can apply", rows } : null;
}

/** What a printed fee says besides its amount: "Rs.1,000/- for each post" -> "for each post". */
function feeNote(text: string): string {
  return text
    .replace(/(?:₹|rs\.?)\s*[\d,]+(?:\.\d+)?\s*(?:\/-?)?/gi, " ")
    .replace(/[()]/g, " ")
    .replace(/\bnon-?refundable\b/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:+-]+|[\s,;:+-]+$/g, "")
    .trim();
}

function fee(job: JobNotification): Section | null {
  if (!hasFeeSection(job)) return null;
  const d = job.details || {};
  const facts = d.facts || {};
  const rows: Row[] = [];
  if (d.fees?.length) {
    rows.push(subhead("fee", "Application fee"));
    for (const [i, f] of d.fees.entries()) {
      const extra = f.text && f.text.replace(/\.00?(?!\d)/g, "").replace(/[₹\s,/-]|rs\.?|\(?non-refundable\)?|only/gi, "") !== String(f.amount ?? "");
      rows.push({ key: `fee-${i}-${f.category}`, label: f.category, value: (
        <>{f.amount === 0 ? <b className="text-green">No fee</b> : f.amount ? <b className="text-[15px] text-ink tabular-nums">{rupees(f.amount)}</b> : f.text}
          {extra && f.amount !== null && feeNote(f.text) && !restates(feeNote(f.text), f.category) && <> <span className="text-sm text-ink-2">({feeNote(f.text)})</span></>} <PageRef job={job} page={f.page} /></>
      ) });
    }
  } else {
    const printed = feeFromText(formatFee(job));
    if (printed) {
      rows.push(subhead("fee", "Application fee"));
      printed.rows.forEach((f, i) => rows.push({ key: `fee${i}`, label: capFirst(f.cat), value: f.amount === 0
        ? <b className="text-green">No fee</b> : <b className="text-[15px] text-ink tabular-nums">{rupees(f.amount)}</b> }));
      if (printed.notes.length) rows.push({ key: "feeNote", label: "Note", value: capFirst(printed.notes.join("; ")) });
    } else if (!/^see notification/i.test(formatFee(job))) {
      // no fee read: no row (16 Dec); the notice is linked from this page
      rows.push({ key: "fee", label: "Application fee", value: formatFee(job).replace(/\bRs\.?\s*/gi, "₹") });
    }
  }
  if (facts.feePaymentMode?.value) rows.push({ key: "pay", label: "How to pay", value: <>{facts.feePaymentMode.value} <PageRef job={job} page={facts.feePaymentMode.page} /></> });

  if (d.applySteps?.length) {
    const steps: Row = { key: "steps", label: "How to apply", value: <Numbered id="steps" job={job} items={d.applySteps.map((x) => ({ text: x.step, page: x.page }))} /> };
    rows.push(...(d.applySteps.length > 2 ? phoneFolded("steps", [steps], `Show the ${d.applySteps.length} steps`, "How to apply") : [steps]));
  } else {
    // a walk-in has no online form unless the notice says so (11 Dec critique: NAMO said "apply on the official website")
    rows.push({ key: "apply", label: "How to apply", value: <Linked text={job.howToApply?.trim() || (job.isWalkIn
      ? job.details?.facts?.walkInVenue
        ? "Attend on the walk-in date at the venue above, with the documents the notice asks for. Any form is in the official notification."
        : "Attend on the walk-in date with the documents the notice asks for. The venue, reporting time and any form are in the official notification."
      : howToApplyText(job))} /> });
  }
  const docs = d.documents || [];
  if (docs.length) {
    const docRow: Row = { key: "docs", label: "Documents to keep ready", value: <Numbered id="docs" job={job} items={docs.map((x) => ({ text: x.document, page: x.page }))} /> };
    rows.push(...(docs.length > 2 ? phoneFolded("docs", [docRow], `Show the ${docs.length} documents`, "Documents to keep ready") : [docRow]));
  }
  const help: Row[] = [];
  if (facts.helplinePhone?.value) {
    const v = facts.helplinePhone.value;
    const nums = v.match(/\+?\d[\d\s-]{6,}\d/g) || [];
    help.push({ key: "phone", label: "Help desk phone", value: nums.length ? (
      <span className="flex flex-wrap gap-x-4">
        {nums.map((n) => <a key={n} href={`tel:${n.replace(/[\s-]/g, "")}`} className="inline-flex min-h-[44px] items-center font-semibold text-navy underline underline-offset-2">{n.trim()}</a>)}
      </span>
    ) : v });
  }
  if (facts.helplineEmail?.value) {
    const emails = facts.helplineEmail.value.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || [];
    help.push({ key: "mail", label: "Help desk email", value: emails.length
      ? <span className="break-all">{emails.map((e, i) => <React.Fragment key={e}>{i > 0 && ", "}<a href={`mailto:${e}`} className="-my-3 inline-block py-3 text-navy underline underline-offset-2">{e}</a></React.Fragment>)}</span>
      : facts.helplineEmail.value });
  }
  return { id: "fee", title: "Fee and how to apply", rows: [...rows, ...help] };
}

function selection(job: JobNotification): Section | null {
  if (!hasSelection(job)) return null;
  const d = job.details || {};
  const own = (d.selectionStages || []).map((s) => s.stage);
  const stages = selectionOf(job).map((t) => t.trim().replace(/[,;:.]+$/, "")).filter(Boolean)
    // older notices were stored cut at 120 characters, sometimes mid-word: say it continues in the notice
    .map((t) => {
      if (t.length < 118 || /[.)…]$/.test(t)) return t;
      const at = Math.max(t.lastIndexOf(", "), t.lastIndexOf("; "), t.lastIndexOf(" then "));
      return `${at > 40 ? t.slice(0, at) : t.replace(/\s+\S{0,3}$/, "")}… (see the notification)`;
    });
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const rows: Row[] = !stages.length ? [] : stages.length === 1
    ? [{ key: "s0", label: "Selection", value: cap(stages[0]) }]
    : [{ key: "stages", label: "Selection stages", value: <Numbered id="stages" job={job} items={stages.map((t) => ({ text: cap(t), page: 0 }))} /> }];
  const pattern = d.examPattern || [];
  const more: Row[] = [];
  let groupCount = 0;
  if (pattern.length) {
    rows.push(subhead("pat", "Exam pattern"));
    const groups: { stage: string; rows: typeof pattern }[] = [];
    for (const p of pattern) {
      if (!groups.length || groups[groups.length - 1].stage !== p.stage) groups.push({ stage: p.stage, rows: [] });
      groups[groups.length - 1].rows.push(p);
    }
    const spaced = (t: string) => {
      const hm = (t || "").trim().match(/^(\d{1,2}):(\d{2})\s*hrs?\.?$/i);
      if (hm) return `${Number(hm[1])} hour${hm[1] === "01" || hm[1] === "1" ? "" : "s"}${Number(hm[2]) ? ` ${Number(hm[2])} minutes` : ""}`;
      return (t || "").replace(/(\d)([A-Za-z])/g, "$1 $2");
    };
    groupCount = groups.length;
    // one grid for the whole pattern, Paper | Questions | Marks | Time (29 Dec, owner's choice); a heading row per stage;
    // a column only when some paper has it. A long pattern of several stages shows its first stage, the rest behind a button
    const foldRest = groups.length > 1 && pattern.length > 12;
    const isTotal = (p: (typeof pattern)[number]) => /^total$/i.test((p.paper || "").trim());
    const shared = groups.map((g) => {
      const times = new Set(g.rows.map((p) => spaced(p.time)));
      const pages = new Set(g.rows.map((p) => p.page || 0));
      return { time: g.rows.length > 1 && times.size === 1 ? [...times][0] : "", page: g.rows.length > 1 && pages.size === 1 ? [...pages][0] : 0 };
    });
    const withQ = pattern.some((p) => p.questions);
    const withM = pattern.some((p) => p.marks);
    const withT = groups.some((g, gi) => !shared[gi].time && g.rows.some((p) => p.time));
    const cols: GridCol[] = [{ head: "Paper", min: "min-w-[8rem] sm:min-w-[12rem]" },
      ...(withQ ? [{ head: "Questions", num: true }] : []), ...(withM ? [{ head: "Marks", num: true }] : []),
      ...(withT ? [{ head: "Time", min: "min-w-[4.5rem]" }] : [])];
    const grid: GridRow[] = [];
    const hiddenIds: string[] = [];
    groups.forEach((g, gi) => {
      const { time: sharedTime, page: sharedPage } = shared[gi];
      const attrs = (key: string) => {
        if (!(foldRest && gi > 0)) return {};
        hiddenIds.push(foldId("rows-selection", key));
        return { "data-more": "rows-selection", hidden: true, id: foldId("rows-selection", key) };
      };
      if (groups.length > 1 && g.stage || sharedTime) {
        const head = [groups.length > 1 ? g.stage : "", sharedTime && `Time: ${sharedTime}`].filter(Boolean).join(" · ");
        grid.push({ key: `ps${gi}`, cells: [], attrs: attrs(`ps${gi}`),
          sub: <><span className="text-navy">{head || "From the notice"}</span>{sharedPage ? <> <PageRef job={job} page={sharedPage} /></> : null}</> });
      }
      g.rows.forEach((p, i) => {
        const total = isTotal(p);
        const name = total ? "Total" : p.paper || p.stage || "Paper";
        const b = (v: React.ReactNode) => (total && v ? <b>{v}</b> : v);
        grid.push({ key: `p${gi}-${i}`, attrs: attrs(`p${gi}-${i}`), cells: [
          <React.Fragment key="p">{total ? <b>{name}</b> : name}{sharedPage || total ? null : <> <PageRef job={job} page={p.page} /></>}</React.Fragment>,
          ...(withQ ? [b(p.questions)] : []), ...(withM ? [b(p.marks)] : []), ...(withT ? [sharedTime ? "" : b(spaced(p.time))] : []),
        ] });
      });
    });
    rows.push({ key: "pat-grid", wide: true, label: "", value: (
      <>
        {/* one stage with no heading of its own: its page said once above the grid */}
        {groups.length === 1 && shared[0].page && !shared[0].time
          ? <p className="mb-1 text-[13px] text-muted">As printed in the notification <PageRef job={job} page={shared[0].page} /></p> : null}
        <FactGrid cols={cols} rows={grid} />
        {foldRest && (
          <div className="print:hidden">
            <ShowMore group="rows-selection" controls={hiddenIds.join(" ")} more={`Show ${groupCount - 1} more exam pattern${groupCount - 1 === 1 ? "" : "s"}`} />
          </div>
        )}
      </>
    ) });
  }
  const tailStart = rows.length;
  const neg = d.facts?.negativeMarking;
  if (neg?.value) rows.push({ key: "neg", label: "Negative marking", value: <>{neg.value} <PageRef job={job} page={neg.page} /></> });
  if (d.syllabus?.length) {
    rows.push(subhead("syl", "Syllabus (as printed in the notice)"));
    d.syllabus.forEach((p, i) => {
      const title = [p.stage, p.paper].filter(Boolean).join(" · ") || `Paper ${i + 1}`;
      const list = (
        <ul className="space-y-1">
          {p.topics.map((t, j) => <li key={j} className={t.sub ? "pl-4 text-ink-2" : "text-ink"}>{t.sub ? "– " : ""}{t.text}</li>)}
        </ul>
      );
      rows.push({ key: `syl${i}`, label: title, value: (
        <>
          {p.topics.length > 6 ? (
            <details className="group">
              <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center font-semibold text-navy hover:text-saffron [&::-webkit-details-marker]:hidden">
                Show {p.topics.length} topics
              </summary>
              <div className="pt-2">{list}</div>
            </details>
          ) : list}
          <span className="mt-1 block text-[12px] text-muted">
            {!p.pageFrom && d.syllabusCopy ? <SyllabusCopy job={job} /> : <>From the notice, <PageRef job={job} page={p.pageFrom} /></>}
          </span>
        </>
      ) });
    });
  } else if (d.syllabusNote) {
    rows.push({ key: "sylnote", label: "Syllabus", value: d.syllabusNote });
  }
  // the folded exam patterns open under the first; negative marking and the syllabus follow the button
  const tail = more.length ? rows.splice(tailStart) : [];
  return { id: "selection", title: own.length || pattern.length ? "Selection and exam" : "Selection process", rows,
    more: more.length ? more : undefined, moreLabel: `Show ${groupCount - 1} more exam pattern${groupCount - 1 === 1 ? "" : "s"}`,
    after: tail.length ? [{ rows: tail }] : undefined };
}

/** "Email a correction": the email opens with this page's link and title filled in (the reader is on the page). */
function ReportLink({ job, text }: { job: JobNotification; text: string }) {
  const pageUrl = `https://www.indiajobnotice.com${getJobCanonicalPath(job)}`;
  const mail = `mailto:indiajobnotice@gmail.com?subject=${encodeURIComponent(`Correction: ${job.shortTitle || job.title}`.slice(0, 150))}&body=${encodeURIComponent(
    `Job page link: ${pageUrl}\n\nWhat is wrong on the page:\n\nWhat the official notice says (page number if you know it):\n`)}`;
  return (
    <a href={mail} className="inline-flex min-h-[44px] items-center font-semibold text-navy underline underline-offset-2 hover:text-saffron">
      {text}
    </a>
  );
}

function links(job: JobNotification): Section {
  const closed = isJobApplicationClosed(job);
  const rows: Row[] = [];
  const opens = opensLater(job);
  // a walk-in has no online form: its link is the body's website (11 Dec critique, NAMO)
  const action = applyAction(job);
  const how = applyModesText(job);
  // how the notice says to apply (30 Dec): its ways, its form, where offline applications go
  if (!closed && how && !job.isWalkIn) rows.push({ key: "how", label: "How to apply", value: how });
  if (!closed && job.applyOnlineUrl) {
    const site = job.isWalkIn || action.kind !== "form";
    const url = action.kind === "form" ? action.href : job.applyOnlineUrl;
    rows.push({ key: "apply", label: site ? "Official website" : opens ? `Apply online (opens ${formatDate(opens)})` : "Apply online",
                value: linkOut(url, hostOf(url), "min-h-[44px]") });
  }
  if (!closed && job.applyTo && action.kind === "offline") {
    rows.push({ key: "send", label: isEmail(job.applyTo) ? "Send by email to" : "Send the application to",
                value: isEmail(job.applyTo)
                  ? <a href={`mailto:${job.applyTo}`} className="inline-flex min-h-[44px] items-center font-semibold text-navy underline underline-offset-2 hover:text-saffron break-all">{job.applyTo}</a>
                  : <span className="whitespace-pre-line">{job.applyTo}</span> });
  }
  if (!documentOnly(job)) rows.push({ key: "pdf", label: "Official notification", value: linkOut(job.officialPdfUrl, /\.pdf($|[?#])/i.test(job.officialPdfUrl) ? "Notification (PDF)" : `Notification · ${hostOf(job.officialPdfUrl)}`, "min-h-[44px]") });
  if (job.copyName) rows.push({ key: "copy", label: "Our copy", value: <CopyLink name={job.copyName} /> });
  // the last row of the page's table (11 Dec, owner's choice; it was under the dates); a section of its own only
  // with real links beside it, else a line under the tables (JobFactBlocks)
  if (rows.length) rows.push({ key: "report", label: "Something wrong?", value: <ReportLink job={job} text="Email a correction" /> });
  return { id: "links", title: "Important links", rows };
}

// --- the table -----------------------------------------------------------------------------------------

/** Steps, documents or stages: one row, the list in the value cell; more than 8 open on a tap. */
function Numbered({ id, job, items }: { id: string; job: JobNotification; items: { text: string; page: number }[] }) {
  return (
    <>
      <ol className="list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-navy">
        {items.map((x, i) => (
          <li key={i} className="pl-0.5" {...(i >= FIRST ? { "data-more": `list-${id}`, hidden: true } : {})}>
            {x.text} <PageRef job={job} page={x.page} />
          </li>
        ))}
      </ol>
      {items.length > FIRST && <ShowMore group={`list-${id}`} more={`Show all ${items.length}`} />}
    </>
  );
}

/** "SC/ST/BC/EWS" may break after a slash, not mid-word (<wbr>: nothing extra when copied) */
const slashes = (v: React.ReactNode) =>
  typeof v === "string" && v.includes("/")
    ? v.split("/").map((part, i) => <React.Fragment key={i}>{i > 0 && <>/<wbr /></>}{part}</React.Fragment>)
    : v;

// Labels that were H3 headings before the page became one table (20 Nov): the first of each kind is a heading again,
// looking exactly like the other labels (5 Dec, owner's choice). Searches ask for them: "fire station officer
// qualification in karnataka" was the site's most-shown search.
const HEADING_KINDS: [string, RegExp][] = [
  ["age", /^Age limit\b/], ["qual", /^Qualification\b/], ["fee", /^Application fee$/], ["apply", /^How to apply$/],
];

/** blocks: the section-block layout (phase 2): on phones each row is its label above its value, said once */
function Rows({ rows, blocks = false, more }: { rows: Row[]; blocks?: boolean; more?: string }) {
  // rows past the first few: in the HTML, hidden until "Show all" (ShowMore)
  const hide = more ? { "data-more": more, hidden: true } : {};
  const th = `px-2.5 sm:px-3 py-2.5 text-left text-sm [overflow-wrap:break-word] ${blocks ? "max-sm:block max-sm:w-auto max-sm:px-3 max-sm:pt-2 max-sm:pb-0.5" : ""}`;
  const td = `px-2.5 sm:px-3 py-2.5 text-[15px] leading-snug [overflow-wrap:break-word] ${blocks ? "max-sm:block max-sm:px-3 max-sm:pt-0 max-sm:pb-2" : ""}`;
  const used = new Set<string>();
  const heading = (r: Row) => {
    if (typeof r.label !== "string" || r.stack) return false;
    const kind = HEADING_KINDS.find(([, re]) => re.test(r.label as string))?.[0];
    if (!kind || used.has(kind)) return false;
    used.add(kind);
    return true;
  };
  // an H3 that looks like the label around it
  const label = (r: Row, text: React.ReactNode) =>
    heading(r) ? <h3 className="m-0 inline [font:inherit] [color:inherit]">{text}</h3> : text;
  // a folded row keeps its own attributes; data-fold hides it on phones until opened (globals.css)
  const folded = (r: Row) => (r.fold ? { "data-fold": r.fold, id: foldId(r.fold, r.key) } : more ? { id: foldId(more, r.key) } : {});
  return (
    <>
      {rows.map((r) => r.toggle?.teaser ? (
        // the whole row goes once open (its border too: a hidden cell left a doubled rule, 11 Dec critique)
        <tr key={r.key} data-fold-teaser={r.toggle.group} className={`align-top sm:hidden !border-b-0 ${blocks ? "max-sm:block max-sm:pt-1.5" : ""}`}>
          <th colSpan={2} scope="row" className={`${th} font-normal text-ink-2`}>{r.label}</th>
        </tr>
      ) : r.toggle ? (
        <tr key={r.key} className={`align-top sm:hidden ${blocks ? "max-sm:block" : ""}`}>
          {/* the teaser / label goes once the rows are open: the rows say it themselves (globals.css) */}
          {r.label ? <th scope="row" data-fold-teaser={r.toggle.group} className={`${th} font-normal text-ink-2`}>{r.label}</th> : null}
          <td colSpan={r.label ? 1 : 2} className={td}>
            <PhoneFold group={r.toggle.group} open={r.toggle.open} also={r.toggle.also} controls={r.toggle.controls} />
          </td>
        </tr>
      ) : r.sub ? (
        <tr key={r.key} {...hide} {...folded(r)}>
          <th colSpan={2} scope="colgroup" className="bg-subtle px-3 py-2 text-left text-sm font-bold text-ink">{label(r, r.label)}</th>
        </tr>
      ) : r.wide ? (
        <tr key={r.key} {...hide} {...folded(r)} className={blocks ? "max-sm:block" : ""}>
          <td colSpan={2} className={`px-2.5 sm:px-3 py-3 ${blocks ? "max-sm:block max-sm:px-3" : ""}`}>{r.value}</td>
        </tr>
      ) : r.value === null ? (
        <tr key={r.key} {...hide} {...folded(r)}><th colSpan={2} scope="colgroup" className="px-3 pt-3 pb-1 text-left text-sm">{label(r, r.label)}</th></tr>
      ) : (
        <React.Fragment key={r.key}>
          {r.stack && !blocks && (
            // phones: the post name across the table, its facts under it
            <tr className="align-top sm:hidden" {...hide} {...(r.fold ? { "data-fold": r.fold } : {})}>
              <th scope="row" colSpan={2} lang="en" className={`${th} font-normal`}>
                <span className="block text-[15px] font-semibold text-ink">{slashes(r.label)}</span>
                <span className="mt-1 block text-[15px] text-ink">{r.value}</span>
              </th>
            </tr>
          )}
          <tr {...hide} {...folded(r)} className={`align-top ${r.stack && !blocks ? "hidden sm:table-row" : ""} ${blocks ? "max-sm:block" : ""} ${r.strong ? "bg-saffron-tint" : ""}`}>
            <th scope="row" lang="en" className={`${th} hyphens-auto ${r.strong ? "font-bold text-ink" : "font-normal text-ink-2"} ${blocks && r.stack ? "max-sm:font-semibold max-sm:text-ink max-sm:text-[15px]" : ""}`}>{label(r, slashes(r.label))}</th>
            <td className={`${td} ${r.strong ? "text-[15px] font-semibold text-ink" : "text-ink"}`}>{r.value}</td>
          </tr>
        </React.Fragment>
      ))}
    </>
  );
}

function GroupRows({ g, id, blocks = false }: { g: Group; id: string; blocks?: boolean }) {
  const total = [...g.rows, ...(g.more || [])].filter((r) => !r.sub && !r.info).length;
  const keep = g.phoneKeep;
  const shown = keep === undefined ? g.rows : [...g.rows.slice(0, keep), ...g.rows.slice(keep).map((r) => ({ ...r, fold: `ph-${id}` }))];
  const controls = keep === undefined ? "" : [...g.rows.slice(keep).map((r) => foldId(`ph-${id}`, r.key)), ...(g.more || []).map((r) => foldId(`rows-${id}`, r.key))].join(" ");
  return (
    <>
      <Rows rows={shown} blocks={blocks} />
      {g.more && <Rows rows={g.more} blocks={blocks} more={`rows-${id}`} />}
      {/* phones: one button opens every folded row, those behind "Show all" included */}
      {keep !== undefined && (
        <tr className={`sm:hidden print:hidden ${blocks ? "max-sm:block" : ""}`}>
          <td colSpan={2} className={`px-3 py-0.5 ${blocks ? "max-sm:block" : ""}`}>
            <PhoneFold group={`ph-${id}`} also={g.more ? `rows-${id}` : undefined} controls={controls} open={`Show all ${total} ${g.noun || "rows"}`} />
          </td>
        </tr>
      )}
      {g.more && (
        // phones use the button above instead (data-phone-hide: globals.css, past the phone table's display:block)
        <tr className="print:hidden" {...(keep !== undefined ? { "data-phone-hide": "" } : {})}>
          <td colSpan={2} className="px-3 py-0.5">
            <ShowMore group={`rows-${id}`} controls={(g.more || []).map((r) => foldId(`rows-${id}`, r.key)).join(" ")} more={g.moreLabel || `Show all ${total} ${g.noun || "rows"}`} />
          </td>
        </tr>
      )}
    </>
  );
}

function SectionBody({ s }: { s: Section }) {
  return (
    <tbody className="[&>tr>*]:border-b [&>tr>*]:border-line">
      <tr>
        {/* stays under the site header while its rows scroll (64 px on phones; with the state bar from md) */}
        <th id={s.id} colSpan={2} scope="colgroup" className="sticky top-16 md:top-[105px] z-10 scroll-mt-[124px] md:scroll-mt-36 bg-navy-tint px-3 py-2.5 text-left">
          <h2 className="font-serif text-lg font-bold text-navy">{s.title}</h2>
        </th>
      </tr>
      <GroupRows id={s.id} g={{ rows: s.rows, more: s.more, noun: s.noun, moreLabel: s.moreLabel, phoneKeep: s.phoneKeep }} />
      {(s.after || []).map((g, i) => <GroupRows key={i} id={`${s.id}-${i}`} g={g} />)}
    </tbody>
  );
}

function sectionsOf(job: JobNotification): Section[] {
  // Overview (organisation, advert no, place) after the facts a candidate checks, just before the links, in the page
  // itself and not only on screen (12 Dec critique, round 10: screen readers heard it second, phones showed it near the end)
  const list = [dates(job), posts(job), eligibility(job), fee(job), selection(job), overview(job), links(job)]
    .filter((s): s is Section => Boolean(s && s.rows.length));
  if (!job.isWalkIn) return list;
  // walk-ins: a one-row selection ("Walk-in interview") joins the fee section, and Overview no longer repeats it
  // (11 Dec critique, round 8: two one-row sections and the same fact three times)
  const si = list.findIndex((s) => s.id === "selection");
  const fi = list.findIndex((s) => s.id === "fee");
  const oi = list.findIndex((s) => s.id === "overview");
  if (si >= 0 && oi >= 0) list[oi] = { ...list[oi], rows: list[oi].rows.filter((r) => r.key !== "walkin") };
  const sel = list[si];
  if (si < 0 || fi < 0 || sel.rows.length !== 1 || sel.more || sel.after) return list;
  const f = list[fi];
  const at = f.rows.findIndex((r) => r.key === "apply");
  const rows = at < 0 ? [...f.rows, ...sel.rows] : [...f.rows.slice(0, at), ...sel.rows, ...f.rows.slice(at)];
  list[fi] = { ...f, title: "Fee and walk-in", rows };
  return list.filter((s) => s !== sel);
}

/** The sections a page shows, for the "On this page" links: the H2's own words, and a short form for phones. */
const SHORT: Record<string, string> = { dates: "Dates", posts: "Posts", eligibility: "Who can apply", fee: "Fee", selection: "Selection", overview: "Details", links: "Links" };
export function jumpSections(job: JobNotification): { id: string; label: string; short?: string }[] {
  // every section has its tab, Overview too (12 Dec critique: reading it, the bar still said "Selection"); a walk-in's
  // merged section is "Fee, walk-in", not "Fee" for a heading that says how to attend
  return sectionsOf(job)
    .map((s) => {
      const short = s.id === "fee" && s.title === "Fee and walk-in" ? "Fee, walk-in" : SHORT[s.id];
      return { id: s.id, label: s.title, short: short && short !== s.title ? short : undefined };
    });
}

/**
 * Section blocks (owner's choice, 9 Dec, phase 2; pages in config/job-page-v2): each section a real H2, a sentence
 * or two of what its facts add up to (lib/job-summary, from the facts alone), then its own two-column table.
 */
export function JobFactBlocks({ job }: { job: JobNotification }) {
  const sections = sectionsOf(job);
  return (
    <div className="flex flex-col gap-9">
      {sections.map((s) => {
        const lead = sectionLead(job, s.id);
        return (
          <React.Fragment key={s.id}>
          {/* the questions people ask, answered from these facts, just before the links (21 Dec, owner's choice) */}
          {s.id === "links" && <QuickAnswers job={job} />}
          <section aria-labelledby={s.id} className="scroll-mt-[124px] md:scroll-mt-36">
            <h2 id={s.id} className="scroll-mt-[124px] md:scroll-mt-36 font-serif text-lg sm:text-xl font-bold text-ink">{s.title}</h2>
            {lead && <p className="mt-1.5 max-w-prose text-[15px] leading-relaxed text-ink-2">{lead}</p>}
            <div className="mt-3 overflow-clip rounded-xl border border-line">
              {/* phones: the table lays out as blocks, each row its label above its value across the full width */}
              {/* named by the section's H2 (a caption repeated the heading to screen readers, 11 Dec critique) */}
              <table aria-labelledby={s.id} className="w-full table-fixed border-collapse bg-surface text-sm max-sm:block">
                <colgroup className="max-sm:hidden">
                  <col className="w-[34%] sm:w-[28%]" />
                  <col />
                </colgroup>
                <tbody className="max-sm:block [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-b-0 max-sm:[&>tr]:block max-sm:[&>tr>*]:block">
                  <GroupRows blocks id={s.id} g={{ rows: s.rows, more: s.more, noun: s.noun, moreLabel: s.moreLabel, phoneKeep: s.phoneKeep }} />
                  {(s.after || []).map((g, i) => <GroupRows blocks key={i} id={`${s.id}-${i}`} g={g} />)}
                </tbody>
              </table>
            </div>
          </section>
          </React.Fragment>
        );
      })}
      {!sections.some((s) => s.id === "links") && <QuickAnswers job={job} />}
      {/* no links section (only the correction link would be in it): the link on a line of its own */}
      {!sections.some((s) => s.id === "links") && (
        <p className="text-sm text-ink-2">Something wrong on this page? <ReportLink job={job} text="Email a correction" /></p>
      )}
    </div>
  );
}

export function JobFactsTable({ job }: { job: JobNotification }) {
  const sections = sectionsOf(job);
  return (
    // overflow-clip, not hidden: rounded corners without breaking the sticky section headings
    <div className="overflow-clip rounded-xl border border-line">
      <table className="w-full table-fixed border-collapse bg-surface text-sm [&_tbody:last-child>tr:last-child>*]:border-b-0">
        <caption className="sr-only">The notice in a table</caption>
        {/* fixed layout takes widths from the first row, a heading across both columns: the widths go here */}
        <colgroup>
          <col className="w-[34%] sm:w-[28%]" />
          <col />
        </colgroup>
        {sections.map((s) => <SectionBody key={s.id} s={s} />)}
      </table>
    </div>
  );
}
