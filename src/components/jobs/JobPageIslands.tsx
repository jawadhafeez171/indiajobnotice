"use client";

/**
 * The parts of a job page that need the browser (9 Dec, owner: "fix the hydration blocking time with client islands").
 * The page itself is made on the server; only these small pieces run in the browser.
 *
 * Time: a job page's HTML can be from an earlier day (it is rebuilt when its notice changes, and at midnight when
 * it closes or opens). While the page hydrates these render with the time the HTML was made (nowMs, pinned by
 * ClockPin), so the text matches; right after, they work out the counts again from the real time.
 */
import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Bookmark, ExternalLink, FileText, ChevronDown } from "lucide-react";
import { nowMs } from "@/lib/clock";
import { useWatchlist } from "@/lib/watchlist";
import { JobStatus } from "@/data/jobs";
import { JobStatusBadge } from "./JobStatusBadge";

const cn = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(" ");

/** The day in India of a moment, YYYY-MM-DD. */
function istDay(ms: number): string {
  return new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Days from a day (India) to a date; negative once it has passed. */
function daysTo(date: string, today: string): number {
  return Math.round((Date.parse(date.slice(0, 10)) - Date.parse(today)) / 86400000);
}

const noSubscribe = () => () => {};

/** Today in India: the HTML's own day while hydrating (so the text matches), the real day right after. */
function useToday(): string {
  return useSyncExternalStore(noSubscribe, () => istDay(Date.now()), () => istDay(nowMs()));
}

/** "13 days left" / "Closes today" / "Closed", coloured by how close the date is. */
export function DaysLeft({ date, className = "", block = false }: { date: string; className?: string; block?: boolean }) {
  const left = daysTo(date, useToday());
  if (left < 0) return <span className={cn(block && "block", "font-normal text-muted", className)}>Closed</span>;
  return (
    <span className={cn(block && "block", "font-semibold", left <= 7 ? "text-saffron" : "text-green", className)}>
      {left === 0 ? "Closes today" : `${left} day${left === 1 ? "" : "s"} left`}
    </span>
  );
}

/** " · in 3 days" before applications open; nothing on the day itself or after. */
export function OpensIn({ date }: { date: string }) {
  const left = daysTo(date, useToday());
  return left > 0 ? <>{` · in ${left} day${left === 1 ? "" : "s"}`}</> : null;
}

/** The status badge, "Closing soon" from seven days before the last date. */
export function LiveStatusBadge({ status, end, start, className, walkIn }: { status: JobStatus; end?: string; start?: string; className?: string; walkIn?: boolean }) {
  const today = useToday();
  // a walk-in has no applications to be open: the chip gives the day to come (11 Dec critique, NAMO)
  if (walkIn && end && end.slice(0, 10) >= today) {
    const left = daysTo(end, today);
    const day = new Date(`${end.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
    return <JobStatusBadge className={className} status={left <= 7 ? "LAST_DATE_NEAR" : "APPLY_OPEN"} label={left === 0 ? "Walk-in today" : `Walk-in on ${day}`} />;
  }
  let shown = status;
  if (status === "APPLY_OPEN" || status === "LAST_DATE_NEAR" || status === "UPCOMING") {
    if (end && end.slice(0, 10) < today) shown = "APPLICATIONS_CLOSED";
    else if (start && start.slice(0, 10) > today) shown = "UPCOMING";
    else if (end) shown = daysTo(end, today) <= 7 ? "LAST_DATE_NEAR" : "APPLY_OPEN";
    else if (status === "UPCOMING" && start) shown = "APPLY_OPEN";
  }
  return <JobStatusBadge className={className} status={shown} />;
}

/**
 * When the page was made before applications closed or opened and has not been rebuilt yet (the midnight rebuild
 * missed it), a line says how things stand now. Nothing otherwise.
 */
export function PhaseCheck({ closed, opens, end, start, walkIn }: { closed: boolean; opens: string; end?: string; start?: string; walkIn?: boolean }) {
  const today = useToday();
  const fmt = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  let text = "";
  if (!closed && end && end.slice(0, 10) < today) text = `${walkIn ? "The walk-in date" : "The last date to apply"} (${fmt(end)}) has passed.`;
  else if (opens && start && start.slice(0, 10) <= today) text = `Applications opened on ${fmt(start)}.`;
  if (!text) return null;
  return <p role="status" className="rounded-lg border border-saffron-line bg-saffron-tint px-4 py-3 text-sm font-semibold text-ink">{text}</p>;
}

/** Save to the account (signed-in visitors; others are asked to sign in, watchlist.ts). */
export function SaveJobButton({ jobId }: { jobId: string }) {
  const { isSaved, toggleSave, isLoaded } = useWatchlist();
  const saved = isLoaded ? isSaved(jobId) : false;
  return (
    <button
      type="button"
      onClick={() => toggleSave(jobId)}
      aria-pressed={saved}
      aria-label={saved ? "Saved. Remove from saved jobs" : "Save this job"}
      className={cn(
        "ml-auto shrink-0 w-11 h-11 sm:w-auto sm:h-10 sm:px-3 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center gap-1.5 print:hidden",
        saved ? "bg-saffron-tint text-saffron border-saffron-line" : "bg-surface text-muted border-line hover:border-navy hover:text-navy"
      )}
    >
      <Bookmark className={cn("w-4 h-4", saved && "fill-saffron-bright")} aria-hidden />
      <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
    </button>
  );
}

interface BarProps {
  /** id of the panel whose buttons this bar stands in for */
  targetId: string;
  opens: string;
  opensLabel: string;
  end?: string;
  endLabel?: string;
  walkIn?: boolean;
  shortTitle: string;
  applyUrl: string;
  pdfUrl: string;
  /** the main button's words: "Apply online", "Official website", "Apply by post" (lib/apply-mode) */
  applyLabel?: string;
  offline?: boolean;
}

/** Phones: the last date and Apply (or when applications open), once the panel's buttons have scrolled away. */
export function PhoneApplyBar({ targetId, opens, opensLabel, end, endLabel, walkIn, shortTitle, applyUrl, pdfUrl, applyLabel = "Apply online", offline = false }: BarProps) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setGone(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [targetId]);
  // the back-to-top button moves up while the bar shows (ScrollToTop)
  useEffect(() => {
    document.body.dataset.applyBar = gone ? "1" : "";
    return () => {
      delete document.body.dataset.applyBar;
    };
  }, [gone]);
  return (
    <div
      aria-hidden={!gone}
      data-nosnippet
      className={cn(
        "md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-sm px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.08)] transition-transform duration-200 ease-out print:hidden",
        gone ? "translate-y-0" : "translate-y-full"
      )}
    >
      <div className="flex items-center gap-3">
        <p className="flex-1 min-w-0 text-xs text-muted leading-tight">
          {/* the date opens Important dates (12 Dec critique, round 11) */}
          {opens ? (
            <a href="#dates" tabIndex={gone ? 0 : -1} className="flex min-h-[44px] flex-col justify-center">
              <span className="block font-bold text-sm text-ink underline decoration-line underline-offset-2">Opens {opensLabel}</span>
              {end && `Last date ${endLabel}`}
            </a>
          ) : end ? (
            <a href="#dates" tabIndex={gone ? 0 : -1} className="flex min-h-[44px] flex-col justify-center">
              <span className="block font-bold text-sm text-ink underline decoration-line underline-offset-2">
                {walkIn ? "Walk-in" : "Last date"} {endLabel}
              </span>
              <DaysLeft date={end} className="text-xs" />
            </a>
          ) : (
            <span className="block font-bold text-sm text-ink truncate">{shortTitle}</span>
          )}
        </p>
        {walkIn && !opens ? (
          // a walk-in: the notice (date, venue, documents), not an online form (11 Dec critique)
          <a href={pdfUrl} target="_blank" rel="noreferrer" tabIndex={gone ? 0 : -1}
            className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-lg bg-saffron-solid hover:bg-saffron-strong text-white font-bold text-sm">
            <FileText className="w-4 h-4" aria-hidden />
            Walk-in notice
          </a>
        ) : opens ? (
          <a href={pdfUrl} target="_blank" rel="noreferrer" tabIndex={gone ? 0 : -1}
            className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg border-2 border-navy bg-surface text-navy font-bold text-sm">
            <FileText className="w-4 h-4" aria-hidden />
            Notification
          </a>
        ) : (
          <a href={applyUrl} target="_blank" rel="noreferrer" tabIndex={gone ? 0 : -1}
            className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-lg bg-saffron-solid hover:bg-saffron-strong text-white font-bold text-sm">
            {offline ? <FileText className="w-4 h-4" aria-hidden /> : <ExternalLink className="w-4 h-4" aria-hidden />}
            {applyLabel}
          </a>
        )}
      </div>
    </div>
  );
}

/**
 * "Show all 12 rows": the extra rows or list items are in the HTML already (marked data-more=<group>, hidden), so
 * search engines see them; this button only shows and hides them.
 */
export function ShowMore({ group, more, controls, less = "Show fewer" }: { group: string; more: string; controls?: string; less?: string }) {
  const [open, setOpen] = useState(false);
  const toggle = () => {
    const next = !open;
    document.querySelectorAll<HTMLElement>(`[data-more="${CSS.escape(group)}"]`).forEach((el) => {
      el.hidden = !next;
    });
    setOpen(next);
  };
  return (
    <button type="button" onClick={toggle} aria-expanded={open} aria-controls={controls || undefined}
      className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-navy hover:text-saffron">
      <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
      {open ? less : more}
    </button>
  );
}

/**
 * Phones only (11 Dec critique, owner's choice "fold on phones only"): rows marked data-fold=<group> are hidden on
 * phones until this button is pressed (globals.css); `also` opens a "Show all" group too, so one press shows the lot.
 * From sm up the rows are always shown and this button's row is not.
 */
/**
 * The "On this page" bar: the section being read is marked (aria-current), kept in view inside the bar, and a fade
 * at the bar's edge says more links lie beyond it (11 Dec critique, round 9). The age-check link moves focus there.
 */
export function JumpNavWatch() {
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>("[data-jump-nav]");
    const list = nav?.querySelector<HTMLElement>("ul");
    if (!nav || !list) return;
    const links = [...nav.querySelectorAll<HTMLAnchorElement>("a[href^='#']")];
    const heads = links.map((a) => document.getElementById(a.hash.slice(1))).filter((h): h is HTMLElement => !!h);
    const edge = () => list.toggleAttribute("data-more", list.scrollLeft + list.clientWidth < list.scrollWidth - 4);
    let current = "";
    const mark = () => {
      // a heading in the top part of the screen is the one being read (jumps land it ~80 px under the bar)
      const line = nav.getBoundingClientRect().bottom + 120;
      let id = "";
      for (const h of heads) if (h.getBoundingClientRect().top <= line) id = h.id;
      if (id === current) return;
      current = id;
      for (const a of links) {
        if (a.hash === `#${id}`) {
          a.setAttribute("aria-current", "true");
          const left = a.offsetLeft - list.offsetLeft;
          if (left < list.scrollLeft || left + a.offsetWidth > list.scrollLeft + list.clientWidth)
            list.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
        } else a.removeAttribute("aria-current");
      }
    };
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; mark(); edge(); });
    };
    const onAge = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href='#age-check']");
      if (a) setTimeout(() => document.getElementById("age-check")?.focus({ preventScroll: true }), 0);
    };
    edge();
    mark();
    // the bar's width is known only once the web font has loaded
    void document.fonts?.ready.then(edge);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", edge);
    list.addEventListener("scroll", edge, { passive: true });
    document.addEventListener("click", onAge);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", edge);
      list.removeEventListener("scroll", edge);
      document.removeEventListener("click", onAge);
    };
  }, []);
  return null;
}

export function PhoneFold({ group, open: openLabel, also, controls, less = "Show fewer" }: { group: string; open: string; also?: string; controls?: string; less?: string }) {
  const [open, setOpen] = useState(false);
  const toggle = () => {
    const next = !open;
    document.querySelectorAll<HTMLElement>(`[data-fold="${CSS.escape(group)}"], [data-fold-teaser="${CSS.escape(group)}"]`).forEach((el) => {
      if (next) el.setAttribute("data-fold-open", "");
      else el.removeAttribute("data-fold-open");
    });
    if (also) document.querySelectorAll<HTMLElement>(`[data-more="${CSS.escape(also)}"]`).forEach((el) => { el.hidden = !next; });
    setOpen(next);
  };
  return (
    <button type="button" onClick={toggle} aria-expanded={open} aria-controls={controls || undefined}
      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-navy hover:text-saffron">
      <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
      {open ? less : openLabel}
    </button>
  );
}
