import { daysUntil, nextExamDate, todayChange, type JobNotification, type JobStage } from "@/data/jobs";
import { getDaysRemaining } from "@/lib/utils";

/**
 * The list's stage tabs and which jobs each holds. Kept out of the list component (a client file) so the server
 * can work them out too: the home page sends only the first tab's jobs with the page and the tab counts, and the
 * full list loads when a visitor needs it (1 Dec: the page carried all ~1,140 jobs, 4.3 MB).
 */
export type StatusCategoryKey =
  | "TODAY"
  | "ALL"
  | "APPLY_OPEN"
  | "CLOSING_SOON"
  | "ADMIT_CARD"
  | "EXAM_DATES"
  | "RESULT"
  | "UNDER_WAY"
  | "OPENING_SOON"
  | "ADMIT_KEYS";

const ADMIT_KEY_DAYS = 30;
/** Admit cards and answer keys that matter now: an admit card whose exam is still ahead, a key of the last 30 days. */
export function admitKeyDocs(job: JobNotification): JobStage[] {
  return (job.stages || []).filter((s) => {
    if (s.kind === "admit_card") return job.status === "ADMIT_CARD_OUT" || (s.examDates || []).some((d) => daysUntil(d) >= 0);
    if (s.kind === "answer_key") return daysUntil((s.found || s.date || "").slice(0, 10) || "1970-01-01") >= -ADMIT_KEY_DAYS;
    return false;
  }).sort((a, b) => (a.found || a.date || "").localeCompare(b.found || b.date || ""));
}

/** Whether a job belongs in a stage tab. */
export function matchesStatus(job: JobNotification, cat: StatusCategoryKey): boolean {
  switch (cat) {
    case "TODAY":
      return todayChange(job) !== null;
    case "APPLY_OPEN":
      // applications open now; notices not open yet are in Opening soon (1 Dec)
      return job.status === "APPLY_OPEN" || job.status === "LAST_DATE_NEAR";
    case "OPENING_SOON":
      return job.status === "UPCOMING";
    case "ADMIT_KEYS":
      return job.status === "ADMIT_CARD_OUT" || admitKeyDocs(job).length > 0;
    case "CLOSING_SOON": {
      if (job.status === "LAST_DATE_NEAR") return true;
      // the last day itself counts (0 = closes today)
      const days = getDaysRemaining(job.applicationEndDate);
      return days >= 0 && days <= 7;
    }
    case "ADMIT_CARD":
      return job.status === "ADMIT_CARD_OUT";
    case "RESULT":
      return job.status === "RESULT_OUT";
    case "EXAM_DATES":
      return job.status === "ADMIT_CARD_OUT" || nextExamDate(job) !== null;
    case "UNDER_WAY":
      return !!job.inProgress;
    case "ALL":
    default:
      return true;
  }
}

export const ALL_TABS: StatusCategoryKey[] = [
  "TODAY", "ALL", "APPLY_OPEN", "CLOSING_SOON", "ADMIT_CARD", "EXAM_DATES", "RESULT", "UNDER_WAY", "OPENING_SOON", "ADMIT_KEYS",
];

/** Each tab's count with no filter chosen (what the list shows before a visitor filters). */
export function tabCounts(jobs: JobNotification[]): Record<StatusCategoryKey, number> {
  const counts = Object.fromEntries(ALL_TABS.map((k) => [k, 0])) as Record<StatusCategoryKey, number>;
  for (const j of jobs) for (const k of ALL_TABS) if (matchesStatus(j, k)) counts[k] += 1;
  return counts;
}

/** The tabs whose jobs the home page sends with the page; the others load when opened. */
export const FIRST_TABS: StatusCategoryKey[] = ["TODAY", "APPLY_OPEN", "CLOSING_SOON"];
