"use client";

import React, { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { JobNotification, TodayKind, todayCounts, updatesDay } from "@/data/jobs";

const NOUN: Record<TodayKind, [string, string]> = {
  new: ["new notice", "new notices"],
  admit_card: ["admit card", "admit cards"],
  answer_key: ["answer key", "answer keys"],
  result: ["result", "results"],
  schedule: ["exam schedule", "exam schedules"],
  dates: ["date change", "date changes"],
};
const plural = (kind: TodayKind, n: number) => `${n} ${NOUN[kind][n === 1 ? 0 : 1]}`;

/**
 * One line under the search: what changed today, opening the Today list. "Today" runs from one
 * day's first check to the next day's (updatesDay), so the line keeps the day's changes overnight
 * instead of emptying at midnight. The server draws it with the day the page was built; the browser
 * redraws it if its own day differs (a page cached across the switch). Nothing new: no line
 * (11 Nov, owner's choice; the hero already says when the list was updated).
 */
const noSubscribe = () => () => {};

/** Phones (under sm): the counts stay on one line and run as a ticker when they don't fit (26 Dec, owner's choice). */
const PHONE = "(max-width: 639px)";
const SPEED = 40; // px a second

export function TodaySummary({ jobs, serverToday }: { jobs: JobNotification[]; serverToday: string }) {
  const today = useSyncExternalStore(noSubscribe, updatesDay, () => serverToday);
  const counts = useMemo(() => todayCounts(jobs, today), [jobs, today]);
  const total = counts.reduce((n, c) => n + c.count, 0);
  const viewport = useRef<HTMLSpanElement>(null);
  const content = useRef<HTMLSpanElement>(null);
  const [run, setRun] = useState(0); // seconds for one loop; 0 = fits, stays still

  useLayoutEffect(() => {
    const v = viewport.current, c = content.current;
    if (!v || !c) return;
    const phone = window.matchMedia(PHONE);
    const measure = () => {
      const w = c.scrollWidth; // one copy, including its gap
      setRun(phone.matches && w - 32 > v.clientWidth ? Math.round(w / SPEED) : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    phone.addEventListener("change", measure);
    return () => { ro.disconnect(); phone.removeEventListener("change", measure); };
  }, [counts]);

  if (!total) return null;
  const items = counts.map((c, i) => (
    <span key={c.kind}>
      {i > 0 && <span className="text-faint" aria-hidden> · </span>}
      <b className="font-semibold">{plural(c.kind, c.count)}</b>
    </span>
  ));
  return (
    <div className="border-b border-line bg-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <a href="#today" className="group flex items-center gap-2 min-h-[52px] py-2 text-[13px] sm:text-sm text-ink">
          <span className="shrink-0 px-2 py-0.5 rounded bg-today-solid text-white text-[11px] sm:text-[12px] font-bold">Today</span>
          <span ref={viewport} className={cn("min-w-0 flex-1 overflow-hidden sm:overflow-visible", run > 0 && "ticker-mask")}>
            <span className={cn("flex w-max sm:block sm:w-auto", run > 0 && "ticker-run")}
              style={run > 0 ? ({ "--ticker-s": `${run}s` } as React.CSSProperties) : undefined}>
              {/* the gap after each copy (pr-8) keeps the loop even; the copy is for the eye only */}
              <span ref={content} className="whitespace-nowrap pr-8 sm:whitespace-normal sm:pr-0">{items}</span>
              {run > 0 && <span className="whitespace-nowrap pr-8" aria-hidden>{items}</span>}
            </span>
          </span>
          <ArrowRight className="w-4 h-4 shrink-0 text-navy transition-transform group-hover:translate-x-0.5" aria-hidden />
        </a>
      </div>
    </div>
  );
}
