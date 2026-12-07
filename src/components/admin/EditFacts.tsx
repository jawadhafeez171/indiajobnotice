"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Change a notice's facts by hand (8 Dec 2026). Only fields that differ are sent; the agent checks them, applies
// them within about two minutes and keeps them even when it rewrites the notice later. "Undo" gives a field back
// to the agent (its newer reading when it has one, else what the notice said before).

export interface FactField {
  key: string;
  label: string;
  kind: "text" | "long" | "date" | "number" | "url";
  value: string;
  edit?: { was: string; at: string; by: string | null; agent?: string; agentAt?: string };
}

const field = "mt-1 block w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 text-base text-ink focus:border-navy";

export function EditFacts({ item, fields, queued }: { item: number; fields: FactField[]; queued: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, f.value])));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const changed = fields.filter((f) => (values[f.key] ?? "").trim() !== f.value);

  async function send(set: Record<string, string | number>, clear: string[]) {
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "edit", ids: [item], set, clear }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMessage("The change could not be sent. Please try again.");
    setMessage("Queued. The agent applies it within about two minutes and the job page follows; the result shows below.");
    router.refresh();
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const set: Record<string, string | number> = {};
    for (const f of changed) {
      const v = (values[f.key] ?? "").trim();
      if (f.kind === "number") {
        if (!/^\d+$/.test(v)) return setMessage(`${f.label}: a whole number.`);
        set[f.key] = Number(v);
      } else if (f.kind === "url" && v && !/^https?:\/\/\S+$/.test(v)) {
        return setMessage(`${f.label}: a web address starting with https://`);
      } else if ((f.key === "title" || f.key === "shortTitle") && !v) {
        return setMessage(`${f.label} cannot be empty.`);
      } else {
        set[f.key] = v;
      }
    }
    void send(set, []);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      {message && <p role="status" className="rounded-lg border border-line bg-subtle px-3 py-2.5 text-sm text-ink">{message}</p>}
      {queued && <p className="text-sm font-semibold text-ink-2">A change to this notice is waiting to be applied.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.key} className={f.kind === "long" || f.kind === "url" ? "sm:col-span-2" : undefined}>
            <label htmlFor={`f-${f.key}`} className="block text-sm font-semibold text-ink">
              {f.label}
              {f.kind === "long" ? (
                <textarea id={`f-${f.key}`} rows={3} value={values[f.key]} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  className={`${field} py-2`} />
              ) : (
                <input id={`f-${f.key}`} type={f.kind === "date" ? "date" : f.kind === "number" ? "number" : f.kind === "url" ? "url" : "text"}
                  min={f.kind === "number" ? 0 : undefined} value={values[f.key]}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} className={field} />
              )}
            </label>
            {f.edit && (
              <div className="mt-1.5 space-y-1 text-[13px] text-ink-2">
                <p>
                  Changed by hand {f.edit.at}{f.edit.by ? ` (${f.edit.by})` : ""}. The notice said: <b>{f.edit.was || "nothing"}</b>.{" "}
                  {!f.edit.agent && (
                    <button type="button" disabled={busy} onClick={() => send({}, [f.key])} className="text-navy underline">Undo</button>
                  )}
                </p>
                {f.edit.agent !== undefined && (
                  <p className="rounded-md bg-saffron-tint px-2 py-1 text-ink">
                    The agent has since read <b>{f.edit.agent || "nothing"}</b>{f.edit.agentAt ? ` (${f.edit.agentAt})` : ""}, perhaps from a
                    corrigendum.{" "}
                    <button type="button" disabled={busy} onClick={() => send({}, [f.key])} className="text-navy underline font-semibold">
                      Use the agent&apos;s
                    </button>
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <button type="submit" disabled={busy || !changed.length}
        className="min-h-[48px] px-5 rounded-lg bg-navy-solid hover:bg-navy-strong text-white font-bold disabled:opacity-50">
        {busy ? "Sending…" : changed.length ? `Save ${changed.length} change${changed.length === 1 ? "" : "s"}` : "No changes"}
      </button>
    </form>
  );
}
