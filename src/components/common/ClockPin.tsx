"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { istDay, pinClock } from "@/lib/clock";

let hydrated = false;

/**
 * First in <body>: while the browser takes over the cached HTML, dates are worked out from the moment that HTML
 * was made (renderedAt), so the texts match and React has nothing to throw (#418). Afterwards the real time;
 * when the day has changed since, the page re-renders once so "today" and "N days left" are current.
 */
export function ClockPin({ renderedAt }: { renderedAt: number }) {
  const router = useRouter();
  // during the hydrating render only: this runs before the components that follow it in the page
  if (typeof window !== "undefined" && !hydrated) pinClock(renderedAt);
  useEffect(() => {
    hydrated = true;
    if (istDay(renderedAt) === istDay(Date.now())) {
      pinClock(null);
      return;
    }
    // a later day: let parts that hydrate a little later (suspense) finish on the pinned time, then update
    const t = window.setTimeout(() => {
      pinClock(null);
      router.refresh();
    }, 1500);
    // never leave the clock pinned (strict mode runs this effect twice in development)
    return () => {
      window.clearTimeout(t);
      pinClock(null);
    };
  }, [renderedAt, router]);
  return null;
}
