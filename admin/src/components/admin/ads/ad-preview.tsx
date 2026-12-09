"use client";

import { AD_FRAME_SANDBOX, buildAdDoc, isAdsenseCode } from "@/lib/ad-frame";
import type { AdSize } from "@/lib/ad-slots";

// Live preview of one ad at its true slot size, as the site shows it (same
// "Advertisement" label, same sealed box for code). AdSense never renders in the
// admin: it shows a box saying it appears after Google approves the site.

export type AdKind = "CODE" | "IMAGE" | "TEXT";
export interface AdDraft {
  enabled: boolean;
  kind: AdKind;
  code: string;
  imageUrl: string;
  imageWidth: number | null;
  imageHeight: number | null;
  linkUrl: string;
  sponsorName: string;
  heading: string;
  description: string;
}

export function AdPreview({ draft, size }: { draft: AdDraft; size: AdSize }) {
  const empty =
    (draft.kind === "CODE" && !draft.code.trim()) || (draft.kind === "IMAGE" && !draft.imageUrl.trim()) || (draft.kind === "TEXT" && !draft.heading.trim());
  return (
    <div className="overflow-x-auto rounded-xl border bg-[#fff7e8] p-3 dark:bg-black/20">
      <div style={{ width: size.width, maxWidth: "100%" }}>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Advertisement</p>
        {empty ? (
          <Box size={size}>Nothing to show yet</Box>
        ) : draft.kind === "IMAGE" ? (
          <figure className="m-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- remote ad picture, any host */}
            <img src={draft.imageUrl} alt={draft.sponsorName || "Advertisement"} className="block h-auto w-full rounded-lg" />
            {draft.sponsorName && <figcaption className="mt-1 text-[11px] text-muted-foreground">Sponsored by {draft.sponsorName}</figcaption>}
          </figure>
        ) : draft.kind === "TEXT" ? (
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="font-heading text-base font-bold">{draft.heading}</p>
            {draft.description && <p className="mt-1 text-sm text-muted-foreground">{draft.description}</p>}
            {draft.sponsorName && <p className="mt-2 text-[11px] text-muted-foreground">Sponsored by {draft.sponsorName}</p>}
          </div>
        ) : isAdsenseCode(draft.code) ? (
          <Box size={size}>
            <span className="font-semibold">Google AdSense ad</span>
            <span>Google approval ke baad dikhega (shows after Google approves the site, never in the admin)</span>
          </Box>
        ) : (
          <>
          <iframe
            key={draft.code}
            srcDoc={buildAdDoc(draft.code, size.width, size.height)}
            sandbox={AD_FRAME_SANDBOX}
            referrerPolicy="no-referrer-when-downgrade"
            title="Ad preview"
            width={size.width}
            height={size.height}
            className="block max-w-full border-0 bg-white"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            Ad networks like Adsterra often stay blank in this preview. After saving, the site shows them in their own frame.
          </p>
          </>
        )}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Slot size {size.width}×{size.height}
        {draft.kind === "IMAGE" && draft.imageWidth && draft.imageHeight ? ` · picture ${draft.imageWidth}×${draft.imageHeight}` : ""}
      </p>
    </div>
  );
}

function Box({ size, children }: { size: AdSize; children: React.ReactNode }) {
  return (
    <div
      className="grid max-w-full place-content-center gap-1 rounded-lg border-2 border-dashed border-muted-foreground/30 bg-muted/40 p-2 text-center text-xs text-muted-foreground"
      style={{ width: size.width, height: size.height }}
    >
      {children}
    </div>
  );
}
