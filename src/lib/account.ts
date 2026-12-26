"use client";

import { useSyncExternalStore } from "react";
import { clearPendingSave, getStoredWatchlistIds, pendingSave, saveWatchlistIds } from "@/lib/watchlist";
import { clearAccountHint, hasAccountHint } from "@/lib/account-hint";

// The signed-in account in the browser (8 Dec 2026). Nothing is asked unless the hint cookie says this browser
// signed in. Then the account's saved jobs are loaded once per page: the first time on a device, the phone's own
// list and the account's are joined; after that the account's list is the one kept, and every change made here
// is sent back (whole list, a moment after the last change).

const WATCHLIST_EVENT = "indiajobnotice_watchlist_changed";
const SYNCED = "ijn_synced_account"; // which account this device's list was last joined with

export interface AccountUser { name: string | null; email: string | null; image: string | null }
type State = { status: "out" } | { status: "loading" } | { status: "in"; user: AccountUser };

let state: State = { status: "out" };
let started = false;
let lastSent = "";
let applying = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function readSynced(): string | null {
  try { return localStorage.getItem(SYNCED); } catch { return null; }
}
function writeSynced(v: string | null) {
  try { if (v) localStorage.setItem(SYNCED, v); else localStorage.removeItem(SYNCED); } catch { /* private mode */ }
}

async function push(ids: string[]) {
  const body = JSON.stringify({ ids });
  if (body === lastSent) return;
  const res = await fetch("/api/account/saved", { method: "PUT", headers: { "Content-Type": "application/json" }, body });
  if (res.ok) {
    lastSent = body;
    if (ids.includes(pendingSave() || "")) clearPendingSave();
  }
  else if (res.status === 401) signedOutHere();
}

function signedOutHere() {
  clearAccountHint();
  writeSynced(null);
  set({ status: "out" });
}

function onLocalChange() {
  if (applying || state.status !== "in") return;
  clearTimeout(timer);
  timer = setTimeout(() => void push(getStoredWatchlistIds()), 800);
}

async function load() {
  set({ status: "loading" });
  const before = JSON.stringify(getStoredWatchlistIds());
  try {
    const res = await fetch("/api/account/saved", { cache: "no-store" });
    if (res.status === 401) return signedOutHere();
    if (!res.ok) return set({ status: "out" });
    const { user, ids } = (await res.json()) as { user: AccountUser; ids: string[] };
    const who = (user.email || "").toLowerCase();
    const local = getStoredWatchlistIds();
    // a job saved or removed here while the account's list was loading: this latest change wins
    const changedMeanwhile = JSON.stringify(local) !== before;
    const joined = changedMeanwhile ? local
      : readSynced() === who ? ids : [...ids, ...local.filter((id) => !ids.includes(id))];
    // the job whose Save button sent this visitor to sign in (watchlist.ts PENDING_SAVE); kept until the account has it
    const pending = pendingSave();
    if (pending && ids.includes(pending)) clearPendingSave();
    else if (pending && !joined.includes(pending)) joined.push(pending);
    lastSent = JSON.stringify({ ids });
    applying = true;
    saveWatchlistIds(joined);
    applying = false;
    writeSynced(who);
    set({ status: "in", user });
    window.addEventListener(WATCHLIST_EVENT, onLocalChange);
    if (JSON.stringify(joined) !== JSON.stringify(ids)) await push(joined);
  } catch {
    set({ status: "out" });
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (!started && hasAccountHint()) {
    started = true;
    void load();
  }
  return () => listeners.delete(l);
}

const OUT: State = { status: "out" };

/** The account as this page knows it: "out" for anyone who never signed in on this browser (no request made). */
export function useAccount(): State {
  return useSyncExternalStore(subscribe, () => state, () => OUT);
}

/** After sign-out or deleting the account: forget the account here; the phone's saved list stays. */
export function forgetAccount() {
  window.removeEventListener(WATCHLIST_EVENT, onLocalChange);
  signedOutHere();
}
