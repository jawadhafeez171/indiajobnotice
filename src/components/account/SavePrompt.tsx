"use client";

import { useEffect, useState, type ComponentType } from "react";
import { SAVE_PROMPT_EVENT, type SignInAsk } from "@/lib/watchlist";

// Saving jobs needs an account (26 Dec 2026, owner's choice): Save or the header's saved jobs, pressed by a visitor
// who is not signed in, opens this Google sign-in dialog. The dialog (and next-auth's client) loads only when first
// needed, so no page carries it up front.

type DialogProps = { ask: SignInAsk; onClose: () => void };

export function SavePrompt() {
  const [Dialog, setDialog] = useState<ComponentType<DialogProps> | null>(null);
  const [ask, setAsk] = useState<SignInAsk>({ from: "save" });

  useEffect(() => {
    const show = (e: Event) => {
      setAsk((e as CustomEvent<SignInAsk>).detail || { from: "save" });
      void import("./SavePromptDialog").then((m) => setDialog(() => m.SavePromptDialog));
    };
    window.addEventListener(SAVE_PROMPT_EVENT, show);
    return () => window.removeEventListener(SAVE_PROMPT_EVENT, show);
  }, []);

  if (!Dialog) return null;
  return <Dialog ask={ask} onClose={() => setDialog(null)} />;
}
