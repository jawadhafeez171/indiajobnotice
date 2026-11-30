"use client";

import React, { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScrollToTop() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      // Show button after scrolling down 300px
      if (window.scrollY > 300) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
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
        // phones: bottom left, clear of the save buttons at the end of every list row (30 Nov re-critique)
        "fixed bottom-5 left-4 sm:left-auto sm:bottom-6 sm:right-6 z-40",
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
