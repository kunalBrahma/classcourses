"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// "Jump to" chips under the header, so a long chapter is easy to move around.
// The chip of the section being read is highlighted (amber, like every other
// selected chip on the site), following the scroll and taps.
export function JumpBar({ links }: { links: { id: string; label: string; count?: number }[] }) {
  const [active, setActive] = useState<string | null>(null);
  const chips = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (links.length < 2) return;
    // The section whose top has passed the sticky bars (~9 rem) is the one being read.
    const pick = () => {
      const line = 150;
      let current: string | null = null;
      for (const l of links) {
        const el = document.getElementById(l.id);
        if (el && el.getBoundingClientRect().top <= line) current = l.id;
      }
      // At the very bottom the last section counts even if its top never reaches the line
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = links[links.length - 1].id;
      setActive(current ?? links[0].id);
    };
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(pick);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [links]);

  // Keep the highlighted chip in view in the sideways-scrolling row (phones)
  useEffect(() => {
    const row = chips.current;
    const chip = active ? row?.querySelector<HTMLElement>(`[data-jump="${CSS.escape(active)}"]`) : null;
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  if (links.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-16 z-30 -mx-4 mb-6 border-b bg-background/90 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-3">
      <ul ref={chips} className="scroll-row gap-2 pb-1 sm:flex-wrap">
        {links.map((l) => {
          const on = l.id === active;
          return (
            <li key={l.id}>
              <a
                href={`#${l.id}`}
                data-jump={l.id}
                aria-current={on ? "location" : undefined}
                onClick={() => setActive(l.id)}
                className={cn(
                  "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition",
                  on ? "press-3d border-transparent" : "border-border bg-accent hover:bg-secondary"
                )}
              >
                {l.label}
                {l.count !== undefined && <span className={cn("tabular-nums", on ? "text-brand-ink/75" : "text-muted-foreground")}>{l.count}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
