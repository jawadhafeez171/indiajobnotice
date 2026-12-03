"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, CalendarPlus, Check, CircleHelp, X } from "lucide-react";
import { STATES_REGISTRY } from "@/config/states";
import { rowTitle } from "@/components/jobs/JobListCard";
import { nextExamDate, stageSummary, todayIST, getJobCanonicalPath } from "@/data/jobs";
import { useWatchlist } from "@/lib/watchlist";
import { downloadCombinedIcsFile, type CalendarEventParams } from "@/lib/calendar";
import {
  daysLeft, feeFor, fmt, judge,
  type Category, type DashJob, type Profile, type QualLevel, type Reason, type Verdict,
} from "@/lib/my-jobs-rules";

// "My jobs" (3 Dec, owner's plan, phase 1): the visitor's profile stays in this browser only; every open notice
// is checked against its own printed facts. Nothing leaves the phone.

const PROFILE_KEY = "ijn_profile_v1";
const VISIT_KEY = "ijn_myjobs_visit_v1";
const EMPTY: Profile = { dob: "", category: "", state: "", qual: "", woman: false, pwbd: false, exServiceman: false, scope: "mine" };

const CATEGORIES: [Category, string][] = [
  ["general", "General (UR)"], ["ews", "EWS"], ["obc", "OBC / BC (incl. 2A, 2B, 3A, 3B)"], ["cat1", "Category-1 (Karnataka)"],
  ["sc", "SC"], ["st", "ST"],
];
const QUALS: QualLevel[] = ["8th", "10th", "ITI", "12th", "Diploma", "Graduate", "B.E./B.Tech", "MBBS", "Nursing", "Law degree", "Postgraduate", "PhD"];

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function writeStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private mode or storage blocked: the page still works for this visit
  }
}

type Tab = "eligible" | "check" | "no" | "saved";
const MARK: Record<Verdict, { icon: React.ReactNode; cls: string; label: string }> = {
  eligible: { icon: <Check className="h-4 w-4" aria-hidden />, cls: "text-green", label: "Fits" },
  check: { icon: <CircleHelp className="h-4 w-4" aria-hidden />, cls: "text-saffron", label: "Check" },
  no: { icon: <X className="h-4 w-4" aria-hidden />, cls: "text-danger", label: "Does not fit" },
};

export function MyJobsDashboard() {
  const id = useId();
  const today = todayIST();
  const [profile, setProfile] = useState<Profile>(EMPTY);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [lastVisit, setLastVisit] = useState("");
  const [jobs, setJobs] = useState<DashJob[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("eligible");
  const [shown, setShown] = useState(30);
  const { savedIds, savedJobs, isSaved, toggleSave } = useWatchlist({ withJobs: true });

  // the profile and the last visit, from this browser (after the first render, so the server page matches)
  useEffect(() => {
    const p = readStore(PROFILE_KEY, EMPTY);
    const visit = readStore<{ at: string; prev: string }>(VISIT_KEY, { at: "", prev: "" });
    // a visit counts as new after 30 minutes: reloading the page keeps the same "new since" line
    const now = new Date().toISOString();
    const fresh = !visit.at || Date.parse(now) - Date.parse(visit.at) > 30 * 60_000;
    const prev = fresh ? visit.at : visit.prev;
    writeStore(VISIT_KEY, { at: now, prev });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is read once, after hydration
    setProfile(p);
    setLastVisit(prev);
    setEditing(!p.dob && !p.qual && !p.category);
    setReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/my-jobs/data")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: DashJob[]) => { if (!cancelled) setJobs(d); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  const save = (p: Profile) => {
    setProfile(p);
    writeStore(PROFILE_KEY, p);
  };

  const judged = useMemo(() => (jobs || [])
    .filter((j) => profile.scope === "all" || !profile.state || j.placeSlug === "central" || j.placeSlug === profile.state)
    .map((j) => ({ j, ...judge(j, profile), fee: feeFor(j, profile), isNew: Boolean(lastVisit && j.publishedAt && toIso(j.publishedAt) > lastVisit) })),
  [jobs, profile, lastVisit]);

  const by = (v: Verdict) => judged.filter((x) => x.verdict === v);
  const eligible = by("eligible"), check = by("check"), no = by("no");
  const closing = [...eligible, ...check].filter((x) => x.j.lastDate && daysLeft(x.j.lastDate, today) <= 7).length;
  const fresh = judged.filter((x) => x.isNew && x.verdict !== "no").length;
  const list = tab === "eligible" ? eligible : tab === "check" ? check : tab === "no" ? no : [];

  const field = "mt-1 block w-full min-h-[48px] rounded-lg border border-line bg-surface px-3 text-base text-ink focus:border-navy";
  const complete = Boolean(profile.dob && profile.category && profile.qual);

  return (
    <div className="space-y-6">
      {/* profile */}
      <section aria-labelledby={`${id}-p`} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={`${id}-p`} className="text-lg font-bold text-ink">Your profile</h2>
          {ready && !editing && (
            <button type="button" onClick={() => setEditing(true)} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-navy underline underline-offset-2">
              Change
            </button>
          )}
        </div>
        {!ready ? (
          <p className="mt-2 text-sm text-ink-2">Loading…</p>
        ) : editing ? (
          <form
            className="mt-3 grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => { e.preventDefault(); setEditing(false); }}
          >
            <label htmlFor={`${id}-dob`} className="text-sm font-semibold text-ink">
              Date of birth
              <input id={`${id}-dob`} type="date" value={profile.dob} max={today} onChange={(e) => save({ ...profile, dob: e.target.value })} className={field} />
              <span className="mt-1 block text-[12px] font-normal text-muted">As on your 10th certificate</span>
            </label>
            <label htmlFor={`${id}-cat`} className="text-sm font-semibold text-ink">
              Category
              <select id={`${id}-cat`} value={profile.category} onChange={(e) => save({ ...profile, category: e.target.value as Category })} className={field}>
                <option value="">Choose</option>
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label htmlFor={`${id}-q`} className="text-sm font-semibold text-ink">
              Highest qualification
              <select id={`${id}-q`} value={profile.qual} onChange={(e) => save({ ...profile, qual: e.target.value as QualLevel })} className={field}>
                <option value="">Choose</option>
                {QUALS.map((q) => <option key={q} value={q}>{q === "8th" || q === "10th" || q === "12th" ? `${q} pass` : q}</option>)}
              </select>
            </label>
            <label htmlFor={`${id}-st`} className="text-sm font-semibold text-ink">
              Your state
              <select id={`${id}-st`} value={profile.state} onChange={(e) => save({ ...profile, state: e.target.value })} className={field}>
                <option value="">Choose</option>
                {[...STATES_REGISTRY].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
              </select>
            </label>
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-semibold text-ink">Also applies to me</legend>
              <div className="mt-1 flex flex-wrap gap-x-5">
                {([["woman", "Woman"], ["pwbd", "Person with disability (PwBD)"], ["exServiceman", "Ex-serviceman"]] as const).map(([k, l]) => (
                  <label key={k} className="inline-flex min-h-[44px] items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={profile[k]} onChange={(e) => save({ ...profile, [k]: e.target.checked })} className="h-5 w-5 accent-navy" />
                    {l}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-semibold text-ink">Show jobs from</legend>
              <div className="mt-1 flex flex-wrap gap-x-5">
                {([["mine", "My state and central"], ["all", "All of India"]] as const).map(([v, l]) => (
                  <label key={v} className="inline-flex min-h-[44px] items-center gap-2 text-sm text-ink">
                    <input type="radio" name={`${id}-scope`} checked={profile.scope === v} onChange={() => save({ ...profile, scope: v })} className="h-5 w-5 accent-navy" />
                    {l}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <button type="submit" className="inline-flex min-h-[48px] items-center rounded-lg bg-navy px-5 text-base font-semibold text-white">
                Show my jobs
              </button>
              <span className="text-[13px] text-muted">Saved on this phone only. Nothing is sent to us.</span>
            </div>
          </form>
        ) : (
          <p className="mt-2 text-sm text-ink-2">
            {[
              profile.dob && `Born ${fmt(profile.dob)}`,
              CATEGORIES.find(([v]) => v === profile.category)?.[1].split(" (")[0],
              profile.qual,
              STATES_REGISTRY.find((s) => s.slug === profile.state)?.name,
              profile.woman && "Woman", profile.pwbd && "PwBD", profile.exServiceman && "Ex-serviceman",
            ].filter(Boolean).join(" · ") || "Not filled in yet"}
            {" · "}{profile.scope === "all" ? "All of India" : "My state and central"}
          </p>
        )}
      </section>

      {/* summary */}
      {jobs && ready && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile n={eligible.length} label="Fit your profile" onClick={() => setTab("eligible")} tone="green" />
          <Tile n={check.length} label="To check in the notice" onClick={() => setTab("check")} tone="saffron" />
          <Tile n={closing} label="Close within 7 days" />
          <Tile n={fresh} label={lastVisit ? "New since your last visit" : "New since your last visit (from next time)"} />
        </div>
      )}
      {!complete && ready && !editing && (
        <p className="rounded-lg border border-saffron-line bg-saffron-tint px-4 py-3 text-sm text-ink">
          Add your date of birth, category and qualification for a full check. Until then most jobs say “Check”.
        </p>
      )}

      {/* lists */}
      <section aria-label="Jobs">
        <div role="tablist" aria-label="Which jobs" className="flex flex-wrap gap-2">
          {([["eligible", `Fit (${eligible.length})`], ["check", `Check (${check.length})`], ["no", `Don't fit (${no.length})`], ["saved", `Saved (${savedIds.length})`]] as const).map(([t, l]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setShown(30); }}
              className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${tab === t ? "border-navy bg-navy text-white" : "border-line bg-surface text-ink hover:border-navy"}`}>
              {l}
            </button>
          ))}
        </div>

        {tab === "saved" ? (
          <Saved jobs={savedJobs} count={savedIds.length} today={today} onRemove={toggleSave} />
        ) : failed ? (
          <p className="mt-4 text-sm text-danger">The job list did not load. Check your connection and reload the page.</p>
        ) : !jobs ? (
          <p className="mt-4 text-sm text-ink-2">Loading open jobs…</p>
        ) : (
          <>
            <p className="mt-3 text-sm text-ink-2">
              {tab === "eligible" && "Your age, category and qualification fit what these notices print. Check the subject and other conditions in the notice before you apply."}
              {tab === "check" && "The notice does not settle it from your profile (a limit for your category, a subject, a residence rule). Open it and check."}
              {tab === "no" && "By what these notices print, your age or qualification does not fit."}
              {" "}Soonest last date first.
            </p>
            <ul className="mt-2 divide-y divide-line-soft rounded-xl border border-line bg-surface">
              {list.slice(0, shown).map(({ j, reasons, fee, isNew }) => (
                <Row key={j.id} j={j} reasons={reasons} fee={fee} isNew={isNew} today={today} saved={isSaved(j.id)} onSave={() => toggleSave(j.id)} />
              ))}
              {!list.length && <li className="px-4 py-6 text-sm text-ink-2">Nothing here{profile.scope === "mine" ? ". Try “All of India” in your profile." : "."}</li>}
            </ul>
            {list.length > shown && (
              <button type="button" onClick={() => setShown(shown + 30)} className="mt-3 inline-flex min-h-[48px] items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-navy">
                Show more ({list.length - shown} left)
              </button>
            )}
          </>
        )}
      </section>

      <p className="max-w-[68ch] text-sm text-ink-2">
        Each job is checked against what its notice prints: age limits by category on the date it counts age from,
        the qualification level, and the residence or language rule. When a notice does not state something, it says
        “Check”, never yes or no. Always confirm in the official notification before you apply.
      </p>
    </div>
  );
}

function toIso(s: string): string {
  return s.includes("T") ? s : `${s.replace(" ", "T").replace(/\+00$/, "")}Z`.replace(/ZZ$/, "Z");
}

function Tile({ n, label, onClick, tone }: { n: number; label: string; onClick?: () => void; tone?: "green" | "saffron" }) {
  const body = (
    <>
      <span className={`block text-3xl font-bold tabular-nums ${tone === "green" ? "text-green" : tone === "saffron" ? "text-saffron" : "text-ink"}`}>{n}</span>
      <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">{label}</span>
    </>
  );
  const cls = "rounded-xl border border-line bg-surface p-3 text-left";
  return onClick ? <button type="button" onClick={onClick} className={`${cls} hover:border-navy`}>{body}</button> : <div className={cls}>{body}</div>;
}

function Row({ j, reasons, fee, isNew, today, saved, onSave }: {
  j: DashJob; reasons: Reason[]; fee: string | null; isNew: boolean; today: string; saved: boolean; onSave: () => void;
}) {
  const left = j.lastDate ? daysLeft(j.lastDate, today) : null;
  const exam = j.exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <li className="px-4 py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link href={j.href} className="block font-semibold leading-snug text-ink hover:text-navy">
            {isNew && <span className="mr-1.5 rounded bg-green-tint px-1.5 py-0.5 align-middle text-[11px] font-bold uppercase tracking-wide text-green">New</span>}
            <span className="font-bold text-navy">{j.code}</span> {j.title}
          </Link>
          <p className="mt-0.5 text-[13px] text-muted">
            {j.place}{j.posts ? ` · ${j.posts.toLocaleString("en-IN")} post${j.posts === 1 ? "" : "s"}` : ""}
            {j.opens ? ` · opens ${fmt(j.opens)}` : ""}
            {j.lastDate ? <> · {j.walkIn ? "walk-in" : "last date"} {fmt(j.lastDate)}{left !== null && left >= 0 && (
              <b className={left <= 3 ? " text-danger" : " text-ink-2"}> ({left === 0 ? "today" : `${left} day${left === 1 ? "" : "s"} left`})</b>
            )}</> : ""}
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {reasons.map((r, i) => (
              <li key={i} className={`flex gap-1.5 text-[13px] leading-snug ${MARK[r.verdict].cls}`}>
                <span className="mt-0.5 shrink-0">{MARK[r.verdict].icon}</span>
                <span className="text-ink-2"><span className="sr-only">{MARK[r.verdict].label}: </span>{r.text}</span>
              </li>
            ))}
          </ul>
          {(fee || j.feeText || exam || j.feeLastDate) && (
            <p className="mt-1.5 text-[13px] text-ink-2">
              {fee ? <><b className="text-ink">Your fee:</b> {fee}</> : j.feeText ? <><b className="text-ink">Fee as printed:</b> {j.feeText}</> : null}
              {j.feeLastDate && j.feeLastDate !== j.lastDate ? <>{fee || j.feeText ? " · " : ""}pay by {fmt(j.feeLastDate)}</> : null}
              {exam ? <>{fee || j.feeText || j.feeLastDate ? " · " : ""}<b className="text-ink">{exam.stage || "Exam"}:</b> {fmt(exam.date)}{exam.tentative ? " (tentative)" : ""}</> : null}
            </p>
          )}
        </div>
        <button type="button" onClick={onSave} aria-pressed={saved} aria-label={saved ? "Remove from saved jobs" : "Save this job"}
          className={`-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${saved ? "text-navy" : "text-muted hover:text-navy"}`}>
          {saved ? <BookmarkCheck className="h-5 w-5" aria-hidden /> : <Bookmark className="h-5 w-5" aria-hidden />}
        </button>
      </div>
    </li>
  );
}

function Saved({ jobs, count, today, onRemove }: {
  jobs: ReturnType<typeof useWatchlist>["savedJobs"]; count: number; today: string; onRemove: (id: string) => void;
}) {
  if (!count) {
    return <p className="mt-4 text-sm text-ink-2">No saved jobs yet. Tap the bookmark on a job to follow its last date, admit card, exam and result here.</p>;
  }
  const events: CalendarEventParams[] = [];
  for (const j of jobs) {
    const url = `https://www.indiajobnotice.com${getJobCanonicalPath(j)}`;
    if (j.applicationEndDate && j.applicationEndDate >= today) {
      events.push({ title: `Last date: ${j.shortTitle || j.title}`, description: `${j.organization}\n${url}`, startDate: j.applicationEndDate, url });
    }
    const exam = nextExamDate(j, today);
    if (exam) events.push({ title: `Exam: ${j.shortTitle || j.title}`, description: `${j.organization}\n${url}`, startDate: exam.date, url });
  }
  return (
    <div className="mt-3 space-y-3">
      {events.length > 0 && (
        <button type="button" onClick={() => downloadCombinedIcsFile(events, "my-government-jobs.ics")}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-navy">
          <CalendarPlus className="h-5 w-5" aria-hidden /> Add {events.length} date{events.length === 1 ? "" : "s"} to my calendar
        </button>
      )}
      <ul className="divide-y divide-line-soft rounded-xl border border-line bg-surface">
        {jobs.map((j) => {
          const stage = stageSummary(j, today);
          const exam = nextExamDate(j, today);
          const latest = (j.stages || []).at(-1);
          const closed = j.applicationEndDate && j.applicationEndDate < today;
          return (
            <li key={j.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link href={getJobCanonicalPath(j)} className="block font-semibold leading-snug text-ink hover:text-navy">
                  <span className="font-bold text-navy">{(j.orgShortCode || "").split(" · ")[0]}</span> {rowTitle(j)}
                </Link>
                <p className="mt-0.5 text-[13px] text-ink-2">
                  {stage ? <b className="text-ink">{stage}</b> : closed ? "Applications closed · next stage awaited" : j.applicationEndDate ? `Last date ${fmt(j.applicationEndDate)}` : "See the notice"}
                  {exam && !stage?.includes(fmt(exam.date).slice(0, 6)) ? ` · exam ${fmt(exam.date)}` : ""}
                </p>
                {latest && (
                  <a href={latest.copyName ? `/pdf/${latest.copyName}` : latest.url} target="_blank" rel="noopener noreferrer"
                    className="mt-1 inline-flex min-h-[44px] items-center text-[13px] font-semibold text-navy underline underline-offset-2">
                    Latest: {latest.summary || latest.title}{latest.date ? ` (${fmt(latest.date)})` : ""}
                  </a>
                )}
              </div>
              <button type="button" onClick={() => onRemove(j.id)} aria-label="Remove from saved jobs"
                className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-navy">
                <BookmarkCheck className="h-5 w-5" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {jobs.length > 0 && jobs.length < count && <p className="text-[13px] text-muted">{count - jobs.length} saved job{count - jobs.length === 1 ? " is" : "s are"} no longer listed.</p>}
    </div>
  );
}
