"use client";

import { useEffect, useRef, useState } from "react";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Slot 12: a bar fixed to the bottom of phones. While it shows, the WhatsApp
// button and the footer move up by its height (globals.css, [data-sticky-ad]).
// The student can close it until the next page load. It stays invisible (and the
// page doesn't make room) until its ad has drawn (AdFrame's data-ad-ready or AdSense's "filled"
// is set), and goes for good if AdSense couldn't fill it.
export function StickyAd({ children, waitForFill }: { children: React.ReactNode; waitForFill: boolean }) {
  const [closed, setClosed] = useState(false);
  const [state, setState] = useState<"pending" | "shown" | "empty">(waitForFill ? "pending" : "shown");
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el || !waitForFill) return;
    const check = () => {
      if (el.querySelector('ins[data-ad-status="unfilled"]')) setState("empty");
      else if (el.querySelector('[data-ad-ready], ins[data-ad-status="filled"]')) setState("shown");
    };
    const mo = new MutationObserver(check);
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-ad-ready", "data-ad-status"] });
    return () => mo.disconnect();
  }, [closed, waitForFill]);
  // Its real height (text ads can be taller than 50 px) → --sticky-ad-h
  useEffect(() => {
    const el = bar.current;
    if (!el || state !== "shown") return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--sticky-ad-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--sticky-ad-h");
    };
  }, [closed, state]);
  if (closed || state === "empty") return null;
  return (
    <div
      ref={bar}
      data-sticky-ad={state === "shown" ? "" : undefined}
      aria-hidden={state === "shown" ? undefined : true}
      className={cn(state !== "shown" && "invisible", "fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-[0_-6px_16px_rgb(0_0_0/0.12)] backdrop-blur md:hidden")}
    >
      <button
        type="button"
        onClick={() => setClosed(true)}
        aria-label="Close advertisement"
        className="absolute -top-7 right-2 grid size-7 place-items-center rounded-t-lg border border-b-0 bg-background text-muted-foreground"
      >
        <XIcon className="size-4" />
      </button>
      {children}
    </div>
  );
}
