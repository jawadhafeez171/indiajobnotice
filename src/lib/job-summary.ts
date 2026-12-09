// Short sentences that say what a job page's facts add up to (owner's job-page plan, phase 2, 9 Dec 2026: "section
// blocks" with an intro paragraph). Built only from the notice's stored facts, never from a model, and a sentence is
// left out when its fact is missing: nothing here may say more than the tables under it.

import { JobNotification, isJobApplicationClosed, qualificationsOf, selectionOf, todayIST } from "@/data/jobs";
import { formatDate } from "@/lib/utils";
import { getJobPostBreakdown } from "@/lib/exam-details";
import { ageSummary, feeSummary, opensLater } from "@/components/jobs/JobFactSections";
import { qualificationLabel } from "@/components/jobs/JobListCard";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const lowerFirst = (t: string) => (/^[A-Z][a-z]/.test(t) && !/^[A-Z][a-z]+[A-Z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const stop = (t: string) => (/[.!?)]$/.test(t) ? t : `${t}.`);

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
  if (names.length === 1) return n === 1 ? `one ${names[0]} post` : `${count} ${names[0]} posts`;
  if (names.length >= 2 && names.length <= 3) return `${count} post${n === 1 ? "" : "s"} of ${list(names)}`;
  if (names.length > 3) return `${count} posts, including ${list(names.slice(0, 2))}`;
  return `${count} post${n === 1 ? "" : "s"}`;
}

/** "the Karnataka Examinations Authority (KEA)" when the notice was posted by another body than the employer. */
function postedBy(job: JobNotification): string {
  const board = job.boardName?.trim();
  const words = (t: string) => new Set(t.toLowerCase().match(/[a-z]{3,}/g) || []);
  const org = words(job.organization);
  if (!board || job.organization.toLowerCase().startsWith(board.toLowerCase()) || [...words(board)].every((w) => org.has(w))) return "";
  const code = job.orgShortCode && !board.includes(job.orgShortCode) && job.orgShortCode.length <= 8 ? ` (${job.orgShortCode})` : "";
  return `the ${board}${code}`;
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
  if (!label || label === "Varies by post") return posts.length > 1 ? "the qualification differs by post" : "";
  if (posts.length <= 1) return `the minimum qualification is ${label.split("–")[0]}`;
  return label.includes("–") ? `the qualification differs by post (${label})` : `the minimum qualification is ${label}`;
}

/**
 * Two to four sentences under the heading: who recruits, how many posts and through which body, the application
 * window, and while applications are open, the qualification, age limit and fee.
 */
export function jobIntro(job: JobNotification): string {
  const by = postedBy(job);
  const out = [`${job.organization} has notified ${postsPhrase(job)}${by ? `, recruited through ${by}` : ""}.`];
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
    if (end && !closed && !job.isWalkIn) {
      out.push(job.feeLastDate && job.feeLastDate !== end
        ? `Apply by ${formatDate(end)}; the fee can be paid until ${formatDate(job.feeLastDate)}.`
        : `Apply by ${formatDate(end)}.`);
    }
    const today = todayIST();
    const next = (job.exams || []).filter((e) => e.precision === "day" && e.date >= today && !/\bage\b|reckon/i.test(e.stage || ""))
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    if (next) {
      const st = (next.stage || "").trim();
      const name = !st ? "The exam" : /exam|test|interview|viva|cbt/i.test(st) ? `The ${lowerFirst(st)}` : `The ${st} exam`;
      out.push(`${name} is on ${formatDate(next.date)}${next.tentative ? " (tentative)" : ""}.`);
    }
    const later = (d.dates || []).filter((x) => !x.date && x.event).map((x) => x.event);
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
    const rel = (d.ageRelaxations || []).filter((r) => r.category && r.years > 0);
    if (rel.length) out.push(`The notice relaxes the upper age limit for ${list(rel.slice(0, 3).map((r) => r.category))}${rel.length > 3 ? " and others" : ""}.`);
    if (d.physical?.length) out.push("Physical standards apply; they are listed below with the notice's page for each.");
    return out.join(" ");
  }
  if (id === "fee") {
    const fee = feeSummary(job);
    const mode = d.facts?.feePaymentMode?.value;
    if (!fee || /^see /i.test(fee)) return "";
    const base = /^no application fee$/i.test(fee) ? "There is no application fee" : `The fee is ${fee.replace(/; some exempt$/, ", with some candidates exempt")}`;
    return `${base}${mode && /^online/i.test(mode) && !/^no /i.test(fee) ? ", paid online" : ""}.`;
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
