// Short sentences that say what a job page's facts add up to (owner's job-page plan, phase 2, 9 Dec 2026: "section
// blocks" with an intro paragraph). Built only from the notice's stored facts, never from a model, and a sentence is
// left out when its fact is missing: nothing here may say more than the tables under it.

import { JobNotification, formatFee, isJobApplicationClosed, qualificationsOf, selectionOf, stageSummary, todayIST } from "@/data/jobs";
import { formatDate } from "@/lib/utils";
import { getJobPostBreakdown } from "@/lib/exam-details";
import { ageSummary, feeSummary, opensLater } from "@/components/jobs/JobFactSections";
import { qualificationLabel } from "@/components/jobs/JobListCard";
import { jobHeading } from "@/lib/seo";
import { offlineOnly } from "@/lib/apply-mode";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
// names that keep their capital inside a sentence ("the Kannada language test", not "the kannada")
const PROPER = /^(Kannada|Hindi|English|Tamil|Telugu|Malayalam|Marathi|Bengali|Bangla|Gujarati|Punjabi|Odia|Oriya|Urdu|Assamese|Konkani|Sanskrit|Nepali|Manipuri|Mizo|Khasi|Garo|Bodo|Sindhi|Dogri|Kashmiri|Indian|India|Karnataka|Kerala|Kalyana)\b/;
// a name in title case stays as it is ("Physical Standard Test"); "Compulsory Kannada language test" may lower its first word
const titleCase = (t: string) => { const w = t.split(/\s+/)[1] || ""; return /^[A-Z][a-z]/.test(w) && !PROPER.test(w); };
const lowerFirst = (t: string) =>
  (/^[A-Z][a-z]/.test(t) && !/^[A-Z][a-z]+[A-Z]/.test(t) && !PROPER.test(t) && !titleCase(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const stop = (t: string) => (/[.!?]\)?$/.test(t) ? t : `${t}.`);

/** Post names fit for a sentence: English, short, without a shared " - Government" tail. */
function postNames(job: JobNotification): string[] {
  return getJobPostBreakdown(job).map((p) => p.postName.replace(/\s+-\s+[^-]+$/, "").trim())
    .filter((n, i, all) => n && n.length <= 50 && !/[ऀ-෿]/.test(n) && all.indexOf(n) === i);
}

/** "460 Fire Fighter posts", "2 posts of Assistant Engineer and Surveyor", "1,167 posts, including Constable and Head Constable" */
function postsPhrase(job: JobNotification): string {
  const n = job.totalVacancies;
  const names = postNames(job);
  const count = n > 0 ? n.toLocaleString("en-IN") : "";
  if (!count) return names.length && names.length <= 3 ? `posts of ${list(names)}` : "posts";
  // a name already plural ("Medical Officers"): "5 posts of Medical Officers", not "5 Medical Officers posts" (12 Dec critique)
  if (names.length === 1) return n === 1 ? `one ${names[0]} post` : /[a-z][^s]s$/.test(names[0]) ? `${count} posts of ${names[0]}` : `${count} ${names[0]} posts`;
  if (n === 1 && !names.length) return "one post";
  if (names.length >= 2 && names.length <= 3) return `${count} post${n === 1 ? "" : "s"} of ${list(names)}`;
  if (names.length > 3) return `${count} posts, including ${list(names.slice(0, 2))}`;
  return `${count} post${n === 1 ? "" : "s"}`;
}

/** "the Karnataka Examinations Authority (KEA)" when the notice was posted by another body than the employer. */
function postedBy(job: JobNotification): string {
  const board = job.boardName?.trim();
  // only a body that runs recruitments for others (KEA, a PSC, a selection board); not the courts of a state, a
  // state portal or the employer's own site under another name ("District courts in Assam", "Govt of Meghalaya")
  if (!board || !/\b(commission|examinations? authority|selection board|recruitment board|services board|recruitment cell)\b/i.test(board)) return "";
  const words = (t: string) => new Set(t.toLowerCase().match(/[a-z]{3,}/g) || []);
  const org = words(job.organization);
  if (!board || job.organization.toLowerCase().startsWith(board.toLowerCase()) || [...words(board)].every((w) => org.has(w))) return "";
  // the short code is the employer's as a rule (KLDBL for the Livestock Board, posted by Kerala PSC): it goes after
  // the board only when its letters are the board's (21 Dec: "Kerala Public Service Commission (KLDBL)")
  const code = shortCode(job) && codeFits(shortCode(job), board) ? ` (${shortCode(job)})` : "";
  return `the ${board}${code}`;
}

function shortCode(job: JobNotification): string {
  const c = job.orgShortCode?.trim() || "";
  return c.length <= 8 && !/\s/.test(c) ? c : "";
}

/** Whether a short code is made from a name's words: its letters in order among the words' first letters
 * ("KLDBL" ~ Kerala Livestock Development Board Limited; "KPSC" ~ Kerala Public Service Commission). */
export function codeFits(code: string, name: string): boolean {
  const letters = code.toUpperCase().replace(/[^A-Z]/g, "");
  const initials = (name.match(/[A-Za-z]+/g) || []).filter((w) => !/^(of|and|the|for|in|&)$/i.test(w)).map((w) => w[0].toUpperCase()).join("");
  if (letters.length < 2 || name.includes(code)) return false;
  let i = 0;
  for (const ch of initials) if (ch === letters[i]) i++;
  return i === letters.length && initials[0] === letters[0];
}

/** The employer's name with its short code when the code is its own and the name does not already carry it. */
function orgWithCode(job: JobNotification): string {
  const c = shortCode(job);
  return c && codeFits(c, job.organization) ? `${job.organization} (${c})` : job.organization;
}

function datesSentence(job: JobNotification): string {
  const end = job.applicationEndDate;
  if (!end) return "";
  if (job.isWalkIn) {
    // Interviews held trade by trade over several days: give the whole span, not only the first day.
    const later = (job.details?.dates ?? [])
      .filter((d) => /walk.?in|interview/i.test(d.event) && /^\d{4}-\d{2}-\d{2}$/.test(d.date ?? "") && d.date! > end)
      .map((d) => d.date!)
      .sort();
    const last = later[later.length - 1];
    return last
      ? `Walk-in interviews run from ${formatDate(end)} to ${formatDate(last)}; the day depends on the post.`
      : `The walk-in interview is on ${formatDate(end)}.`;
  }
  if (isJobApplicationClosed(job)) return `Applications closed on ${formatDate(end)}.`;
  const opens = opensLater(job);
  if (opens) return `Applications open on ${formatDate(opens)} and close on ${formatDate(end)}.`;
  if (job.applicationStartDate) return `Applications are open from ${formatDate(job.applicationStartDate)} to ${formatDate(end)}.`;
  return `The last date to apply is ${formatDate(end)}.`;
}

/** "the age limit is 18 to 31 years for general candidates, higher for some categories" */
function agePhrase(job: JobNotification): string {
  const a = ageSummary(job);
  if (!a || /see notification/i.test(a)) return "";
  if (/^differs by post$/i.test(a)) return "the age limit differs by post";
  const on = job.ageAsOn ? ` on ${formatDate(job.ageAsOn)}` : "";
  const m = a.match(/^(.*?years)(?:\s*\((General; more for some|varies)\))?(.*)$/);
  if (!m) return "";
  if (/^at least/i.test(m[1])) return `the minimum age is ${m[1].replace(/^at least\s*/i, "")}${on ? `, counted${on}` : ""}`;
  const range = lowerFirst(m[1]) + m[3];
  const tail = m[2] === "General; more for some" ? " for general candidates, higher for some categories"
    : m[2] === "varies" ? ", depending on category" : "";
  return `the age limit is ${range}${tail}${on ? `, counted${on}` : ""}`;
}

function qualificationPhrase(job: JobNotification): string {
  const quals = qualificationsOf(job);
  const posts = getJobPostBreakdown(job);
  if (quals.length === 1 && quals[0].length <= 110 && posts.length <= 1 && !/^see notification/i.test(quals[0])) {
    return `candidates need ${lowerFirst(quals[0].replace(/[.;]+$/, ""))}`;
  }
  const label = qualificationLabel(job);
  if (label === "Varies by post") return posts.length > 1 ? "the qualification differs by post" : "";
  if (!label) {
    // no level recognised: "differs" only when the posts' own wordings do (2 Jan: 4 court posts, all for retired staff)
    const own = posts.map((p) => p.qualification.replace(/\s+/g, " ").trim().replace(/[.;]+$/, "")).filter((q) => q && !/^see notification/i.test(q));
    const kinds = new Set(own.map((q) => q.toLowerCase()));
    if (kinds.size > 1) return "the qualification differs by post";
    if (posts.length < 2 || own.length < posts.length) return "";
    // one wording that only points to rules ("as per NMC guidelines") can still mean another qualification for each post
    if (/\b(as per|according to|as prescribed|guidelines|norms|rules|regulations)\b/i.test(own[0])) return "";
    return `the qualification is the same for every post${own[0].length <= 110 ? `: ${lowerFirst(own[0])}` : ""}`;
  }
  if (posts.length <= 1) return `the minimum qualification is ${label.split("–")[0]}`;
  return label.includes("–") ? `the qualification differs by post (${label})` : `the minimum qualification is ${label}`;
}

/**
 * Two to four sentences under the heading: who recruits, how many posts and through which body, the application
 * window, and while applications are open, the qualification, age limit and fee.
 */
/** The notice's name without the body in front of it: "Sr. Teacher (Sec. Edu.) Comp. Exam - 2025 (English)". */
function noticeName(job: JobNotification): string {
  const m = job.title.match(/^(.*?)\s+[–—:-]\s+(.+)$/);
  return m && job.organization.toLowerCase().startsWith(m[1].toLowerCase().slice(0, 12)) ? m[2].trim() : job.title.trim();
}

/** The intro split for phones (11 Dec critique): the first sentence (who recruits, for what), then the rest, which
 * At a glance already says on a phone; an open notice only (a closed or followed one keeps it all). */
export function jobIntroParts(job: JobNotification): { lead: string; rest: string } {
  const full = jobIntro(job);
  if (isJobApplicationClosed(job) || job.inProgress) return { lead: full, rest: "" };
  const m = full.match(/^(.+?\.)\s+(?=[A-Z])/);
  return m ? { lead: m[1], rest: full.slice(m[0].length) } : { lead: full, rest: "" };
}

export function jobIntro(job: JobNotification): string {
  const by = postedBy(job);
  const out: string[] = [];
  if (job.totalVacancies > 0 || postNames(job).length) {
    out.push(`${by ? orgWithCode(job) : job.organization} has notified ${postsPhrase(job)}${by ? `, recruited through ${by}` : ""}.`);
  } else {
    // a recruitment followed for its later documents (admit cards, results), or a notice that gives no posts
    out.push(job.inProgress
      ? stop(`This page follows ${job.organization}'s recruitment for ${noticeName(job)}`)
      : stop(`${job.organization} has published a recruitment notice: ${noticeName(job)}`));
    // the same words as the status chip (stageSummary), not the stored line: they said "schedule" and "shortlist" for
    // one document (11 Dec critique, Kerala PSC)
    const stands = stageSummary(job) || job.currentStage;
    if (job.inProgress && stands) out.push(stop(`Where it stands: ${lowerFirst(stands.replace(/\s*·\s*/g, ", "))}`));
  }
  out.push(datesSentence(job));
  if (!isJobApplicationClosed(job)) {
    const who = [qualificationPhrase(job), agePhrase(job)].filter(Boolean);
    if (who.length) {
      const s = who.join("; ");
      out.push(stop(s.charAt(0).toUpperCase() + s.slice(1)));
    }
  }
  return out.filter(Boolean).join(" ");
}

/** A sentence or two above a section's table; "" when the table says it all. */
export function sectionLead(job: JobNotification, id: string): string {
  const d = job.details || {};
  const closed = isJobApplicationClosed(job);
  if (id === "dates") {
    const out: string[] = [];
    const end = job.applicationEndDate;
    // the last date is in At a glance and highlighted in the table: said here only with the fee date beside it
    if (end && !closed && !job.isWalkIn && job.feeLastDate && job.feeLastDate !== end) {
      out.push(`Apply by ${formatDate(end)}; the fee can be paid until ${formatDate(job.feeLastDate)}.`);
    }
    const today = todayIST();
    const next = (job.exams || []).filter((e) => e.precision === "day" && e.date >= today && !/\bage\b|reckon/i.test(e.stage || ""))
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    if (next) {
      // a stage printed in Hindi or another script: the English the notice gives in brackets, else "the exam"
      const raw = (next.stage || "").trim();
      const st = /[\u0900-\u0dff]/.test(raw) ? ((raw.match(/\(([^()\u0900-\u0dff]{3,})\)/) || [])[1] || "").trim() : raw;
      const name = !st ? "The exam" : /exam|test|interview|viva|cbt/i.test(st) ? `The ${lowerFirst(st)}` : `The ${st} exam`;
      const examLine = `${name} is on ${formatDate(next.date)}${next.tentative ? " (tentative)" : ""}.`;
      // open: the deadline comes first, not the exam months away (11 Dec critique, UKSSSC)
      out.push(end && !closed && !job.isWalkIn && !out.length ? `Apply by ${formatDate(end)}. ${examLine}` : examLine);
    }
    // events still to be dated, named briefly ("Physical Standard Test"); a sentence copied as an event is left out
    const later = (d.dates || []).filter((x) => !x.date && x.event && x.event.length <= 60 && !/\b(within|from the date|days|to be sent)\b/i.test(x.event))
      .map((x) => lowerFirst(x.event.replace(/\s+dates?\b(?=\s*(\(|$))/i, "")));
    if (later.length) out.push(`The notice does not yet give dates for the ${list(later.slice(0, 2))}.`);
    return out.join(" ");
  }
  if (id === "posts") {
    const posts = getJobPostBreakdown(job);
    const tables = [job.reservation?.rows.length ? "by category" : "", d.regionVacancies?.length ? "by district or region" : ""].filter(Boolean);
    const out: string[] = [];
    if (postNames(job).length > 1 && postNames(job).length === posts.length && job.totalVacancies > 0) out.push(`${job.totalVacancies.toLocaleString("en-IN")} vacancies across ${posts.length} posts.`);
    if (tables.length) out.push(`Vacancies ${list(tables)} are in the tables below, as the notice prints them.`);
    return out.join(" ");
  }
  if (id === "eligibility") {
    const out: string[] = [];
    if (job.ageAsOn) out.push(`Age is counted on ${formatDate(job.ageAsOn)}.`);
    // categories only: "One-time relaxation in upper age limit" names a relaxation, not who gets it
    const rel = (d.ageRelaxations || []).filter((r) => r.category && r.years > 0 && !/relaxation|age limit|one.time/i.test(r.category));
    if (rel.length) out.push(`The notice relaxes the upper age limit for ${list(rel.slice(0, 3).map((r) => r.category))}${rel.length > 3 ? " and others" : ""}.`);
    if (d.physical?.length) out.push("Physical standards apply; they are listed below with the notice's page for each.");
    return out.join(" ");
  }
  if (id === "fee") {
    // the amounts are in At a glance and the table: the sentence only adds who pays nothing and how it is paid
    const fee = feeSummary(job);
    const mode = d.facts?.feePaymentMode?.value;
    if (!fee || /^see /i.test(fee) || /^no application fee$/i.test(fee)) return "";
    const out: string[] = [];
    if (/some exempt$/.test(fee)) out.push("Some candidates pay no fee; the table below shows who.");
    if (mode && /^online/i.test(mode)) out.push("The fee is paid online.");
    return out.join(" ");
  }
  if (id === "selection") {
    const stages = selectionOf(job);
    const out: string[] = [];
    if (stages.length >= 2) out.push(`Selection is in ${stages.length} stages, in the order below.`);
    if (d.facts?.negativeMarking?.value) out.push(`Negative marking: ${stop(lowerFirst(d.facts.negativeMarking.value))}`);
    if (d.syllabus?.length) out.push("The syllabus printed in the notice is at the end of this section.");
    return out.join(" ");
  }
  return "";
}

/**
 * Quick answers (21 Dec, owner's choice, for answer engines and AI search): the questions people ask about a notice,
 * each answered in one or two sentences from the same facts as the tables. A question whose fact is missing is left
 * out; fewer than two answers and the block is not shown.
 */
export function quickAnswers(job: JobNotification): { q: string; a: string }[] {
  // a short title cut off with "…" (734 pages, 29 Dec) made questions search engines and AI tools quote half-said:
  // the page's heading names the recruitment in full
  const short = (job.shortTitle || job.title).replace(/\s*\(\d[\d,]*\s+posts?\)\s*$/i, "").trim();
  const name = /…|\.\.\.$/.test(short) ? jobHeading(job) : short;
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const out: { q: string; a: string }[] = [];
  const host = job.applyOnlineUrl ? (() => { try { return new URL(job.applyOnlineUrl).hostname.replace(/^www\./, ""); } catch { return ""; } })() : "";
  const closed = isJobApplicationClosed(job);
  if (job.applicationEndDate && job.isWalkIn) {
    const venue = job.details?.facts?.walkInVenue?.value?.trim();
    const time = job.details?.facts?.reportingTime?.value?.trim();
    const at = [venue && `Venue: ${stop(venue)}`, time && `Reporting time: ${stop(time)}`].filter(Boolean).join(" ");
    out.push({ q: `When is the ${name} walk-in interview?`, a: [datesSentence(job), at].filter(Boolean).join(" ") });
  } else if (job.applicationEndDate) {
    const where = !closed && host && !offlineOnly(job) ? ` Applications are made on ${host}.` : "";
    out.push({ q: `What is the last date to apply for ${name}?`, a: datesSentence(job) + where });
  }
  if (job.totalVacancies > 0) {
    out.push({ q: `How many posts are there in ${name}?`, a: `${orgWithCode(job)} has notified ${postsPhrase(job)}.` });
  }
  const who = [qualificationPhrase(job), agePhrase(job)].filter(Boolean);
  if (who.length) out.push({ q: `Who can apply for ${name}?`, a: stop(cap(who.join("; "))) });
  const fee = job.feeKnown === false ? "" : feeSummary(job);
  // "No application fee is required", "Nil", "No fee": nobody pays (no amount, no category named as paying or exempt)
  const printed = formatFee(job).trim();
  const noFee = /^(no|nil|free|not applicable)\b/i.test(printed) && /\b(fee|nil|free|charges?|applicable)\b/i.test(printed)
    && !/[₹\d]|\b(for|except|exempt\w*|only|other|rest)\b/i.test(printed.replace(/^\s*no\s+(application\s+)?fee\b/i, ""));
  if (noFee || (fee && !/^see /i.test(fee))) {
    const a = noFee || /^no application fee$/i.test(fee) || /^(nil|₹0|free)$/i.test(fee) ? "There is no application fee."
      : /; some exempt$/.test(fee) ? `The fee is ${fee.replace(/; some exempt$/, "")}; some candidates pay no fee.`
      : `The fee is ${fee}.`;
    out.push({ q: `What is the application fee for ${name}?`, a });
  }
  const stages = selectionOf(job).filter((s) => s.length <= 60);
  if (stages.length && stages.length <= 5) {
    out.push({ q: `How is the selection made for ${name}?`, a: `Selection is by ${list(stages.map(lowerFirst))}${stages.length > 1 ? ", in that order" : ""}.` });
  }
  // a long name is said once, in the first question; the later ones say "this recruitment" (the Navy's cadet entry
  // name four times over read as padding)
  if (name.length > 45) out.forEach((x, i) => { if (i) x.q = x.q.replace(name, "this recruitment"); });
  return out.length >= 2 ? out : [];
}
