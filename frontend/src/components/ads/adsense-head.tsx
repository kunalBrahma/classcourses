import type { AdsenseSettings } from "@/lib/server-api";

// AdSense site verification (client, 1 Dec 2026): the adsbygoogle script (React
// hoists an async script into <head>) plus, before any ad unit pushes, the
// request for NON-PERSONALISED ads (children). The meta tag is in the root
// layout's metadata. Ads.txt: app/ads.txt/route.ts.
export function AdsenseHead({ adsense }: { adsense: AdsenseSettings | undefined }) {
  if (!adsense?.verification) return null;
  return (
    <>
      <script
        // Runs while the page is parsed, before any <ins> unit is pushed
        dangerouslySetInnerHTML={{ __html: "(window.adsbygoogle=window.adsbygoogle||[]).requestNonPersonalizedAds=1;" }}
      />
      <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsense.publisherId}`} crossOrigin="anonymous" />
    </>
  );
}
