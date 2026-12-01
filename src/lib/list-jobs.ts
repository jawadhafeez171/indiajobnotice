import { engagementLabel, qualificationLabel, rowTitle } from "@/components/jobs/JobListCard";
import { getListingJobs, getExamsInProgress, type JobNotification, type JobStage } from "@/data/jobs";

// Indic scripts (Devanagari to Sinhala): a stage's English summary is shown only for such titles (stageText)
const NOT_ENGLISH = /[ऀ-෿]/;

function stageForList(s: JobStage): JobStage {
  const title = s.title.length > 160 ? `${s.title.slice(0, 157)}…` : s.title;
  return {
    kind: s.kind, title, date: s.date, url: s.url, examDates: s.examDates, shortlist: s.shortlist, found: s.found,
    summary: s.summary && NOT_ENGLISH.test(s.title) ? s.summary.slice(0, 200) : undefined,
    copyName: s.copyName, event: s.event, dateSpan: s.dateSpan,
  };
}

/**
 * What a job list needs of a job. List pages send every listed job to the browser and the page is
 * stored whole on each refresh (Vercel counts ISR writes by size, 9 Nov: 419K of 200K free), so the
 * long texts only the job page shows stay behind: wording, tables, stage summaries, pay, syllabus.
 */
export function forList(j: JobNotification): JobNotification {
  return dropUndefined({
    ...j,
    // the fuller read's tables (fees, dates, syllabus...): job page only (1 Dec: 860 KB of the home page's 4.3 MB)
    details: undefined,
    salary: "", ageRelaxation: "", syllabusSummary: "", selectionProcess: [],
    howToApply: undefined, ageLimitText: undefined, applicationFeeText: undefined, reservation: undefined,
    ageLimits: undefined, feeLastDate: undefined, ageAsOn: undefined, lastVerifiedDate: undefined,
    // only the date changes' days (the Today tab), not their text
    updates: j.updates?.filter((u) => u.found).map((u) => ({ date: u.date, text: "", url: "", found: u.found })),
    districtWiseVacancies: undefined, verificationSource: undefined,
    posts: j.posts?.map((p) => ({ postName: p.postName, vacancies: 0, qualification: p.qualification, ageLimit: "", pay: "" })),
    copyKey: undefined,
    stages: j.stages?.map((s) => dropUndefined(stageForList(s))),
  });
}

/** A key set to undefined still travels to the browser ("key":"$undefined"): leave it out instead. */
function dropUndefined<T extends object>(o: T): T {
  for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k];
  return o;
}

/** The home page's list: listed jobs plus recruitments under way, each once, trimmed for a list. */
export function homeListJobs(allJobs: JobNotification[]): JobNotification[] {
  const listed = getListingJobs(allJobs);
  const ids = new Set(listed.map((j) => j.id));
  return [...listed, ...getExamsInProgress(allJobs).filter((j) => !ids.has(j.id))].map(forList);
}

/**
 * A home-page first-tab row (1 Dec): what the row draws, its qualification level worked out here. The long texts
 * that only searches and filters read (qualifications, highlights, the posts) stay behind: a
 * search or filter loads the whole list first.
 */
export function forFirstView(j: JobNotification): JobNotification {
  return {
    ...j,
    listText: { title: rowTitle(j), qual: qualificationLabel(j), engagement: engagementLabel(j) },
    qualifications: [],
    keyHighlights: [],
    posts: undefined,
  };
}
