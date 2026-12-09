import { Suspense } from "react";
import { Container } from "@/components/site/container";
import { getAds, getSiteSettings } from "@/lib/server-api";
import { AdNotice } from "./ad-notice";
import { AdRouteGate } from "./ad-route-gate";
import { AdSlot } from "./ad-slot";
import { AdView } from "./ad-view";
import { StickyAd } from "./sticky-ad";

// The site-wide ad slots from the root layout (1 header, 11 footer, 12 sticky).
// AdRouteGate keeps them off quizzes, sign-in, checkout and consent pages.

export function HeaderAd() {
  return (
    <Suspense fallback={null}>
      <AdRouteGate>
        <Container>
          <AdSlot slot="header_below" className="mt-3" />
        </Container>
      </AdRouteGate>
    </Suspense>
  );
}

export function FooterAd() {
  return (
    <Suspense fallback={null}>
      <FooterAdInner />
    </Suspense>
  );
}

async function FooterAdInner() {
  const [ads, settings] = await Promise.all([getAds(), getSiteSettings()]);
  const anyAds = Object.keys(ads).length > 0;
  return (
    <AdRouteGate>
      <Container>
        {/* Space above keeps it clear of the page's own buttons (Prev/Next, Download, Pay) */}
        <AdSlot slot="footer_above" className="mt-10 mb-4" />
        {anyAds && settings.adsense?.showNotice !== false && <AdNotice />}
      </Container>
    </AdRouteGate>
  );
}

export function MobileStickyAd() {
  return (
    <Suspense fallback={null}>
      <StickyInner />
    </Suspense>
  );
}

async function StickyInner() {
  const ad = (await getAds())["mobile_sticky:MOBILE"];
  if (!ad) return null;
  return (
    <AdRouteGate>
      <StickyAd waitForFill={ad.kind === "CODE" || ad.kind === "ADSENSE"}>
        <AdView ad={ad} device="MOBILE" />
      </StickyAd>
    </AdRouteGate>
  );
}
