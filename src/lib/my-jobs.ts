import "server-only";
import { getStateBySlug } from "@/config/states";
import { getJobCanonicalPath, isOpenOrOpening, type JobNotification } from "@/data/jobs";
import { qualificationLabel, rowTitle } from "@/components/jobs/JobListCard";
import type { DashJob } from "@/lib/my-jobs-rules";

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

/** An open notice as the "My jobs" dashboard reads it: its own printed facts only, nothing filled in. */
export function forDashboard(j: JobNotification, today: string): DashJob {
  const state = j.isCentral ? null : getStateBySlug(j.stateSlug);
  const f = j.details?.facts || {};
  return {
    id: j.id,
    href: getJobCanonicalPath(j),
    code: (j.orgShortCode || "").split(" · ")[0],
    title: rowTitle(j),
    place: state ? state.name : "Central",
    placeSlug: state ? state.slug : "central",
    posts: j.totalVacancies || 0,
    lastDate: j.applicationEndDate || "",
    opens: j.applicationStartDate && j.applicationStartDate > today ? j.applicationStartDate : "",
    feeLastDate: j.feeLastDate || "",
    walkIn: Boolean(j.isWalkIn),
    publishedAt: j.publishedAt || "",
    asOn: j.ageAsOn || "",
    limits: (j.ageLimits || []).filter((l) => l.max > 0).map((l) => ({ category: l.category, min: l.min, max: l.max })),
    minAge: j.minAge || 0,
    maxAge: j.maxAge || 0,
    ageKnown: j.ageKnown !== false,
    relaxations: (j.details?.ageRelaxations || []).map((r) => ({ category: r.category, years: r.years })),
    qual: qualificationLabel(j),
    fees: (j.details?.fees || []).map((x) => ({ category: x.category, amount: x.amount })),
    feeText: j.applicationFeeText ? clip(j.applicationFeeText, 160) : "",
    domicile: f.domicile?.value ? clip(f.domicile.value, 160) : "",
    language: f.language?.value ? clip(f.language.value, 120) : "",
    exams: (j.exams || []).filter((e) => e.date).map((e) => ({ stage: e.stage, date: e.date, tentative: e.tentative })),
  };
}

/** Every notice still taking (or about to take) applications. */
export function dashboardJobs(all: JobNotification[], today: string): DashJob[] {
  return all
    .filter((j) => !j.inProgress && isOpenOrOpening(j))
    .map((j) => forDashboard(j, today))
    .sort((a, b) => (a.lastDate || "9999").localeCompare(b.lastDate || "9999"));
}
