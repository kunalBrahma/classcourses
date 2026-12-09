import { API_URL } from "@/lib/api";

// Ads Manager: ad CODE that isn't AdSense (Adsterra, any HTML/JS) runs in a
// document the API serves from ITS OWN origin (backend src/utils/adFrame.ts),
// framed here. Ad networks need a real origin (their scripts use localStorage);
// in the old srcdoc sandbox (opaque origin) they loaded but drew nothing.
//
// SAFETY: allow-same-origin here grants the API's origin, never the site's, so the
// students' sign-in tokens (the site's localStorage) stay out of reach. Never frame
// ad code from the site's own origin: adFrameUrl refuses it.

export const AD_FRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation";

export const API_ORIGIN = new URL(API_URL).origin;

/** The full link to a slot's ad frame, or null if it would share the site's origin. */
export const adFrameUrl = (frame: string) => {
  if (typeof window !== "undefined" && window.location.origin === API_ORIGIN) return null;
  return `${API_ORIGIN}${frame}`;
};

/** Phones are < 768 px (the slots' MOBILE ads), wider screens DESKTOP. */
export const DEVICE_QUERY = { DESKTOP: "(min-width: 768px)", MOBILE: "(max-width: 767.98px)" } as const;
export type AdDevice = keyof typeof DEVICE_QUERY;
