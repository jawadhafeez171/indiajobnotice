"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";

const FORMAT = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

/** The footer's "Last check" line, loaded after the page (see src/app/last-check/route.ts). Nothing shown when unknown. */
export function LastCheck() {
  const [checked, setChecked] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/last-check").then((r) => (r.ok ? r.json() : null))
      .then((d: { checked?: string | null } | null) => { if (live && d?.checked && !Number.isNaN(new Date(d.checked).getTime())) setChecked(d.checked); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  if (!checked) return null;
  return (
    <p className="text-xs text-on-navy">
      We check the official sites three times a day. Last check: <time dateTime={checked} className="whitespace-nowrap font-semibold text-white">{FORMAT.format(new Date(checked))} IST</time>.{" "}
      <Link prefetch={false} href="/editorial-policy" className="inline-flex min-h-[44px] items-center font-semibold text-saffron-light underline underline-offset-2 hover:text-white md:min-h-0">How we check notices</Link>
    </p>
  );
}
