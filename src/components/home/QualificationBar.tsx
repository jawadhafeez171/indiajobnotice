"use client";

import React, { useEffect, useState } from "react";
import { Backpack, BookOpen, Wrench, GraduationCap, Presentation, Stethoscope, HeartPulse, Monitor } from "lucide-react";

/**
 * Home page: one strip under the hero with the list's qualification filters and how many open jobs each has
 * (10 Dec, owner's choice: option B). A press filters the list already on the page, like the hero search:
 * the address gets ?qual=..., the list hears "ijn:query" and opens its Open tab; pressing the chosen one clears it.
 */
const CHIPS = [
  { value: "10th", label: "10th pass", Icon: Backpack },
  { value: "12th", label: "12th pass", Icon: BookOpen },
  { value: "tech", label: "ITI / Diploma / Engg", Icon: Wrench },
  { value: "graduate", label: "Graduate", Icon: GraduationCap },
  { value: "teaching", label: "Teaching", Icon: Presentation },
  // 31 Dec (owner's choice): doctors and nurses apart, and IT (src/lib/job-type.ts); ?qual=medical still works
  { value: "doctors", label: "Doctors", Icon: Stethoscope },
  { value: "nursing", label: "Nursing", Icon: HeartPulse },
  { value: "it", label: "IT / Computer", Icon: Monitor },
] as const;

export function QualificationBar({ counts }: { counts: Record<string, number> }) {
  const [current, setCurrent] = useState("");
  useEffect(() => {
    const look = () => setCurrent(new URLSearchParams(window.location.search).get("qual") || "");
    look();
    for (const e of ["ijn:query", "ijn:filters", "popstate"]) window.addEventListener(e, look);
    return () => {
      for (const e of ["ijn:query", "ijn:filters", "popstate"]) window.removeEventListener(e, look);
    };
  }, []);

  const choose = (value: string) => {
    const u = new URLSearchParams(window.location.search);
    if (value === current) u.delete("qual");
    else u.set("qual", value);
    const qs = u.toString();
    window.history.pushState(null, "", qs ? `/?${qs}#major-recruitments` : "/#major-recruitments");
    window.dispatchEvent(new Event("ijn:query"));
  };

  return (
    <nav aria-label="Open jobs by qualification" data-nosnippet className="bg-surface border-b border-line">
      {/* phones: one line that scrolls sideways; wide screens: one row */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <span className="shrink-0 text-[12px] font-semibold text-muted mr-1">By qualification</span>
        {CHIPS.map(({ value, label, Icon }) => {
          const on = current === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              onClick={() => choose(value)}
              className={`group shrink-0 inline-flex items-center gap-2 min-h-[38px] pl-1.5 pr-3 rounded-[10px] border text-[13px] font-semibold whitespace-nowrap transition-colors ${
                on ? "bg-navy-solid border-navy-solid text-white" : "bg-canvas/60 border-line text-navy hover:border-navy/40 hover:bg-white"
              }`}
            >
              <span className={`grid place-items-center w-[26px] h-[26px] rounded-md ${on ? "bg-white/15" : "bg-[#EEF3FB] group-hover:bg-[#E3ECF9]"}`}>
                <Icon className="w-[15px] h-[15px]" strokeWidth={1.9} aria-hidden />
              </span>
              {label}
              <span className={`text-[12px] font-medium tabular-nums ${on ? "text-[#C9D9F2]" : "text-muted"}`}>{counts[value] ?? 0}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
