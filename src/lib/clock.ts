/**
 * The time every "today" / "N days left" / status helper reads (todayIST, getDaysRemaining, updatesDay...).
 *
 * Pages are cached (ISR) and a job page is re-rendered only when its notice changes, so the HTML a visitor
 * gets can be from an earlier day. The browser then worked out "today" from its own clock while taking over
 * that HTML, the texts differed, and React threw error #418 (seen 30 Nov on every page: no notice was published
 * 27-30 Nov, so nothing refreshed). While the page hydrates, the helpers use the time the HTML was made
 * (ClockPin pins it); right after, the real time, with one re-render when the day has changed.
 * The server never pins: it always renders with the real time.
 */
let pinned: number | null = null;

export function nowMs(): number {
  return pinned ?? Date.now();
}

export function pinClock(ms: number | null): void {
  pinned = ms;
}

/** The calendar day in India (YYYY-MM-DD) of a moment. */
export function istDay(ms: number): string {
  return new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

/** The moment the server makes a page's HTML (root layout), handed to ClockPin. */
export function renderedNow(): number {
  return Date.now();
}
