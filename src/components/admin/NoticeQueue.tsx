"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Pending notices (approve / reject, one or many) and live ones (withdraw), 8 Dec 2026. A press only queues the
// request; the agent carries it out within about two minutes and the page shows the result under Recent actions.

export interface QueueRow {
  item: number;
  title: string;
  organisation: string;
  state: string;
  posts: string | null;
  lastDate: string | null;
  pdf: string;
  page: string | null;
  note: string;
  when: string;
  queued: boolean;
}

type Action = "approve" | "reject" | "withdraw";
const WORD: Record<Action, string> = { approve: "Approve", reject: "Reject", withdraw: "Withdraw" };

const small = "min-h-[36px] px-3 rounded-lg text-[13px] font-bold disabled:opacity-50";
const STYLE: Record<Action, string> = {
  approve: `${small} bg-navy-solid text-white hover:bg-navy-strong`,
  reject: `${small} border border-line bg-surface text-ink hover:border-danger hover:text-danger`,
  withdraw: `${small} border border-danger text-danger hover:bg-danger-tint`,
};

export function NoticeQueue({ rows, mode }: { rows: QueueRow[]; mode: "pending" | "published" }) {
  const router = useRouter();
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const actions: Action[] = mode === "pending" ? ["approve", "reject"] : ["withdraw"];
  const free = rows.filter((r) => !r.queued);

  async function send(action: Action, ids: number[]) {
    if (!ids.length) return;
    if (action !== "approve" && !window.confirm(`${WORD[action]} ${ids.length} notice${ids.length === 1 ? "" : "s"}?`)) return;
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ids }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMessage("The request could not be sent. Please try again.");
    setPicked([]);
    setMessage(`${WORD[action]}: ${ids.length} queued. The agent carries it out within about two minutes; see Recent actions.`);
    router.refresh();
  }

  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const allPicked = free.length > 0 && free.every((r) => picked.includes(r.item));

  if (!rows.length) return <p className="text-sm text-muted">{mode === "pending" ? "Nothing is waiting." : "No notices found."}</p>;
  return (
    <div className="space-y-3">
      {message && <p role="status" className="rounded-lg border border-line bg-subtle px-3 py-2.5 text-sm text-ink">{message}</p>}
      {mode === "pending" && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink min-h-[36px]">
            <input type="checkbox" className="h-5 w-5 accent-navy" checked={allPicked}
              onChange={() => setPicked(allPicked ? [] : free.map((r) => r.item))} />
            Select all ({free.length})
          </label>
          {actions.map((a) => (
            <button key={a} type="button" disabled={busy || !picked.length} onClick={() => send(a, picked)} className={STYLE[a]}>
              {WORD[a]} selected ({picked.length})
            </button>
          ))}
        </div>
      )}
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {rows.map((r) => (
          <li key={r.item} className="flex gap-3 px-3 py-3">
            {mode === "pending" && (
              <input type="checkbox" aria-label={`Select ${r.title}`} className="mt-1 h-5 w-5 shrink-0 accent-navy"
                disabled={r.queued} checked={picked.includes(r.item)} onChange={() => toggle(r.item)} />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-bold text-ink leading-snug">{r.title}</div>
              <div className="text-[13px] text-ink-2">
                {r.organisation} · {r.state}
                {r.posts && r.posts !== "0" ? ` · ${r.posts} posts` : ""}
                {r.lastDate ? ` · last date ${r.lastDate}` : ""} · {r.when} · item {r.item}
              </div>
              {r.note && <div className="text-[13px] text-muted">{r.note}</div>}
              <div className="flex flex-wrap gap-x-4 text-[13px]">
                <a href={r.pdf} target="_blank" rel="noopener noreferrer" className="text-navy underline">Official notice</a>
                {r.page && <a href={r.page} target="_blank" rel="noopener noreferrer" className="text-navy underline">Job page</a>}
                <a href={`/admin/notices/${r.item}`} className="text-navy underline font-semibold">Edit facts</a>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-1.5">
              {r.queued ? (
                <span className="rounded-full bg-subtle px-2.5 py-1 text-[12px] font-bold text-ink-2">Queued</span>
              ) : (
                actions.map((a) => (
                  <button key={a} type="button" disabled={busy} onClick={() => send(a, [r.item])} className={STYLE[a]}>
                    {WORD[a]}
                  </button>
                ))
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
