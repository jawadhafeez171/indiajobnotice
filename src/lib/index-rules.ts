import { getJobsByDistrict, getStages, isOpenOrOpening, JobNotification, StageKind, todayIST } from "@/data/jobs";

// Which pages are offered to Google (sitemap) and which ask not to be indexed (9 Nov). Search Console
// showed 400+ pages "Discovered – currently not indexed": a young site listing 1,035 addresses, many of
// them thin, gets crawled slowly everywhere. Only pages with something of their own are offered.

const DAY = 86400000;
const daysAgo = (day: string | undefined, today: string) =>
  day ? Math.floor((Date.parse(today) - Date.parse(day.slice(0, 10))) / DAY) : Infinity;

/** A stage document (admit card, answer key, result) counts as news this long. */
export const STAGE_NEWS_DAYS = 30;
/** A notice dated this recently is offered even when it is no longer open (its own date, not the day we listed it). */
const NEW_NOTICE_DAYS = 21;

/** The newest document of this kind is recent enough for its own page to be indexed. */
export function stagePageIndexable(job: JobNotification, kind: StageKind, today = todayIST()): boolean {
  if (isDocumentOnly(job)) return false;          // its job page is kept out of search too (16 Dec)
  const days = getStages(job, kind).map((s) => s.date || s.found || "").filter(Boolean).sort();
  return days.length > 0 && daysAgo(days[days.length - 1], today) <= STAGE_NEWS_DAYS;
}

/** Built from a recruitment's later documents only (results, admit cards): no advertisement, no job facts. */
export function isDocumentOnly(job: Pick<JobNotification, "inProgress" | "posts" | "totalVacancies">): boolean {
  return Boolean(job.inProgress) && !(job.posts || []).length && !job.totalVacancies;
}

/** Days after the last date a closed job page stays in search with no later document (admit card, result). */
export const CLOSED_INDEX_DAYS = 30;

/**
 * May search engines index this job page (16 Dec)? Since the Nov 2026 core update Google showed the site ~40x less
 * and stopped crawling new pages; 1,089 of 1,767 pages were document-only, many one per subject of one recruitment,
 * and open pages often said "See notification" for every fact. Kept out (noindex, follow; not in the sitemaps; no
 * JobPosting): document-only pages and closed jobs more than CLOSED_INDEX_DAYS past their last date with no document
 * since. The pages stay for readers. A job notice is indexed whatever facts we could not read (22 Dec, owner's
 * choice; pages with neither a qualification nor an age limit were kept out from 16 Dec). Same rule as the agent's
 * indexing.indexable.
 */
export function jobIndexable(job: JobNotification, today = todayIST()): boolean {
  if (isDocumentOnly(job)) return false;
  const end = (job.applicationEndDate || "").slice(0, 10);
  if (end && daysAgo(end, today) > CLOSED_INDEX_DAYS) {
    return (job.stages || []).some((s) => (s.date || s.found || "").slice(0, 10) > end);
  }
  return true;
}

/** A job page worth offering in the sitemap: open or opening, newly published, or a recent stage document. */
export function jobInSitemap(job: JobNotification, today = todayIST()): boolean {
  if (!jobIndexable(job, today)) return false;
  if (isOpenOrOpening(job)) return true;
  if (daysAgo(job.notificationDate || job.applicationStartDate, today) <= NEW_NOTICE_DAYS) return true;
  const latest = (job.stages || []).map((s) => s.date || s.found || "").filter((d) => d && d <= today).sort().pop();
  return daysAgo(latest, today) <= STAGE_NEWS_DAYS;
}

/** Open or opening jobs of its own a state page needs to be offered to search (22 Dec). */
export const STATE_MIN_OPEN = 3;

/**
 * A state page has enough of its own: STATE_MIN_OPEN open or opening jobs of that state (22 Dec, owner's choice;
 * since 11 Nov one open job or one recruitment under way was enough, and 19 of 36 state pages in search had two or
 * fewer open jobs: thin pages that mostly repeat central jobs). Below that it is kept out of search (noindex, follow;
 * not in the sitemap) and comes back by itself once it has them.
 */
export function stateHasListings(jobs: JobNotification[], stateSlug: string): boolean {
  return jobs.filter((j) => !j.isCentral && j.stateSlug === stateSlug && isOpenOrOpening(j)).length >= STATE_MIN_OPEN;
}

/** A district page has jobs of its own (district posts or a district quota), not only its state's list. */
export function districtHasOwnJobs(jobs: JobNotification[], stateSlug: string, districtSlug: string): boolean {
  return getJobsByDistrict(jobs, stateSlug, districtSlug, false).length > 0;
}
