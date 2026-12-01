"use client";

import { useEffect, useRef, useState } from "react";
import { AD_FRAME_SANDBOX, buildAdDoc } from "@/lib/ad-frame";

// Sealed box for ad code that isn't AdSense. SAFETY: never add allow-same-origin
// to the sandbox (sign-in tokens live in localStorage). The ad is laid out at its
// slot size and scaled down when the screen is narrower, never wider.
export function AdFrame({ html, width, height }: { html: string; width: number; height: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / width) || 1);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className="w-full overflow-hidden" style={{ height: Math.ceil(height * scale) }}>
      <iframe
        srcDoc={buildAdDoc(html, width, height)}
        sandbox={AD_FRAME_SANDBOX}
        title="Advertisement"
        width={width}
        height={height}
        loading="lazy"
        className="block origin-top-left border-0"
        style={{ transform: scale < 1 ? `scale(${scale})` : undefined }}
      />
    </div>
  );
}
