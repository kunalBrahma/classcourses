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
    // Once per unit; a hidden unit (other device, no-ads page) has no width and is skipped
    if (!el || el.dataset.adsbygoogleStatus || el.offsetWidth === 0) return;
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
