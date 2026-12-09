import type { PublicAd } from "@/lib/server-api";
import type { AdDevice } from "@/lib/ad-frame";
import { cn } from "@/lib/utils";
import { AdFrame } from "./ad-frame";
import { AdsenseUnit } from "./adsense-unit";

// One ad as the site shows it, under a small "Advertisement" label. Never wider
// than its slot or the screen; pictures keep their shape (height follows width).
// AdSense renders natively (tagged for children); other code only in AdFrame.
// Neither leaves an empty box: AdFrame stays collapsed until its ad draws, and an
// AdSense unit Google couldn't fill (data-ad-status="unfilled") hides its slot.

const isExternal = (href: string) => /^https?:\/\//i.test(href);

function AdLink({ href, className, children }: { href: string | null; className?: string; children: React.ReactNode }) {
  if (!href) return <div className={className}>{children}</div>;
  return isExternal(href) ? (
    <a href={href} target="_blank" rel="sponsored noopener noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <a href={href} rel="sponsored" className={className}>
      {children}
    </a>
  );
}

const label = (
  <p translate="no" className="notranslate mb-1 text-[10px] font-semibold uppercase leading-none tracking-wider text-muted-foreground">
    Advertisement
  </p>
);

export function AdView({ ad, className, device }: { ad: PublicAd; className?: string; device?: AdDevice }) {
  if (ad.kind === "CODE") return <AdFrame frame={ad.frame} width={ad.width} height={ad.height} device={device} className={className} label={label} />;
  return (
    <aside
      aria-label="Advertisement"
      className={cn("mx-auto w-full has-[ins[data-ad-status=unfilled]]:hidden", className)}
      style={{ maxWidth: ad.width }}
    >
      {label}
      {ad.kind === "IMAGE" ? (
        <AdLink href={ad.linkUrl} className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- ad picture from the admin, any host, already sized 2× */}
          <img
            src={ad.imageUrl}
            alt={ad.sponsorName ? `Advertisement: ${ad.sponsorName}` : "Advertisement"}
            width={ad.imageWidth ?? ad.width}
            height={ad.imageHeight ?? ad.height}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full rounded-lg"
          />
          {ad.sponsorName && <span className="mt-1 block text-[11px] text-muted-foreground">Sponsored by {ad.sponsorName}</span>}
        </AdLink>
      ) : ad.kind === "TEXT" ? (
        <AdLink href={ad.linkUrl} className={cn("card-3d block rounded-xl p-4", ad.linkUrl && "lift")}>
          <span className="block font-heading text-base font-bold [overflow-wrap:anywhere]">{ad.heading}</span>
          {ad.description && <span className="mt-1 block text-sm text-muted-foreground [overflow-wrap:anywhere]">{ad.description}</span>}
          {ad.sponsorName && <span className="mt-2 block text-[11px] text-muted-foreground">Sponsored by {ad.sponsorName}</span>}
        </AdLink>
      ) : (
        <AdsenseUnit unit={ad.adsense} width={ad.width} height={ad.height} />
      )}
    </aside>
  );
}
