"use client";

import { useEffect, useRef } from "react";

// A Google AdSense unit, shown natively (Google doesn't allow it in an iframe).
// Children's rules (most students are under 18): every unit carries
// data-tag-for-age-treatment="1", and the page asks for non-personalised ads
// before any push (AdsenseHead). Keep AdSense Auto ads OFF in the AdSense account.
declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdsenseUnit({ unit, width, height }: { unit: { client: string; slot: string; format: string | null; fullWidth: boolean }; width: number; height: number }) {
  const ref = useRef<HTMLModElement>(null);
  useEffect(() => {
    const el = ref.current;
    // Once per unit; a hidden unit (other device, no-ads page) has no width and is skipped.
    // Our own mark goes on the element BEFORE the push: Google sets its status only
    // after its script runs, so a second effect run (React's dev double-run, or a
    // screen Next kept hidden and shows again) would otherwise push a second time
    // for the same <ins> → "All 'ins' elements … already have ads in them".
    if (!el || el.dataset.ccPushed || el.dataset.adsbygoogleStatus || el.offsetWidth === 0) return;
    el.dataset.ccPushed = "1";
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // AdSense not approved yet or blocked: the box just stays empty
    }
  }, []);
  return (
    <div className="w-full overflow-hidden" style={{ minHeight: unit.format ? undefined : height }}>
      <ins
        ref={ref}
        className="adsbygoogle"
        style={unit.format ? { display: "block" } : { display: "inline-block", width: "100%", maxWidth: width, height }}
        data-ad-client={unit.client}
        data-ad-slot={unit.slot}
        data-ad-format={unit.format ?? undefined}
        data-full-width-responsive={unit.fullWidth ? "true" : undefined}
        data-tag-for-age-treatment="1"
      />
    </div>
  );
}
