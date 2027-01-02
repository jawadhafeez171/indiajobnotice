"use client";

import React, { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScrollToTop() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Shown while scrolling back up (past 300px), hidden while reading down: on phones it sat over list rows
    // the whole time (30 Nov critique round 3). Small movements (under 8px) change nothing.
    let last = window.scrollY;
    const handleScroll = () => {
      const y = window.scrollY;
      if (y <= 300) setIsVisible(false);
      else if (y < last - 8) setIsVisible(true);
      else if (y > last + 8) setIsVisible(false);
      if (Math.abs(y - last) > 8) last = y;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    // Check initial position on mount
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top of page"
      title="Scroll to top"
      className={cn(
        // bottom right; the channel buttons have the left corner on phones and the corner itself on wider screens,
        // where this one moves above them (2 Jan, owner's choice; FloatingChannels, globals.css)
        "fixed bottom-5 right-4 md:bottom-6 md:right-6 z-40",
        // moves above a job page's Apply bar on phones (globals.css, data-apply-bar)
        "scroll-top-btn",
        "flex items-center justify-center w-11 h-11 rounded-full",
        "bg-surface/90 hover:bg-surface text-navy hover:text-navy",
        "border border-line hover:border-navy/40",
        "shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0",
        "backdrop-blur-xs transition-all duration-200 ease-out",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40",
        isVisible
          ? "opacity-100 scale-100 pointer-events-auto"
          : "opacity-0 scale-90 pointer-events-none"
      )}
    >
      <ArrowUp className="w-4 h-4 stroke-[2.25]" />
    </button>
  );
}
