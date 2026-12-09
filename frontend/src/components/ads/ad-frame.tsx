"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { AD_FRAME_SANDBOX, API_ORIGIN, DEVICE_QUERY, adFrameUrl, type AdDevice } from "@/lib/ad-frame";

// A CODE ad (Adsterra…): the API's ad document in an iframe (see lib/ad-frame.ts).
// - Only the screen's own device version is framed (no hidden copy loading ads).
// - The slot stays collapsed (1 px, invisible, no margins, no label) until the
//   frame reports the ad drew something, so an empty, blocked or slow ad never
//   leaves a white box or a gap. It is not display:none, because ad scripts wait
//   for their frame to be on screen before they draw.
// - The ad is laid out at its slot size and scaled down on narrower screens.

const useMatches = (query: string) =>
  useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false
  );

export function AdFrame({
  frame,
  width,
  height,
  device,
  className,
  label,
}: {
  frame: string;
  width: number;
  height: number;
  device?: AdDevice;
  className?: string;
  label: React.ReactNode;
}) {
  const onDevice = useMatches(device ? DEVICE_QUERY[device] : "all");
  const box = useRef<HTMLDivElement>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const [filled, setFilled] = useState(false);
  const src = onDevice ? adFrameUrl(frame) : null;

  useEffect(() => {
    if (!src) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin === API_ORIGIN && e.source === iframe.current?.contentWindow && (e.data as { ccAd?: string } | null)?.ccAd === "filled") setFilled(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [src]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / width) || 1);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, src]);

  if (!src) return null;
  return (
    <aside
      aria-label={filled ? "Advertisement" : undefined}
      aria-hidden={filled ? undefined : true}
      data-ad-pending={filled ? undefined : ""}
      data-ad-ready={filled ? "" : undefined}
      className={cn("mx-auto w-full", filled ? className : "pointer-events-none !m-0 h-px overflow-hidden opacity-0")}
      style={{ maxWidth: width }}
    >
      {label}
      <div ref={box} className="w-full overflow-hidden" style={{ height: Math.ceil(height * scale) }}>
        <iframe
          ref={iframe}
          src={src}
          sandbox={AD_FRAME_SANDBOX}
          title="Advertisement"
          width={width}
          height={height}
          loading="lazy"
          tabIndex={filled ? undefined : -1}
          className="block origin-top-left border-0"
          style={{ transform: scale < 1 ? `scale(${scale})` : undefined, colorScheme: "light" }}
        />
      </div>
    </aside>
  );
}
