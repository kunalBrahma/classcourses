// Ads Manager: the sealed box for ad CODE that isn't AdSense (Adsterra, any
// HTML/JS). SAFETY: raw third-party code. It must only run as the srcdoc of an
// <iframe sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox
// allow-top-navigation-by-user-activation"> — NEVER with allow-same-origin
// (the admin's sign-in tokens are in localStorage). Preview only: the student site
// frames the API's own ad document instead (backend src/utils/adFrame.ts), because
// ad networks need a real origin and draw nothing in this sealed box.
//
// Unlike question figures, ads need the internet (their scripts, images and
// click tracking), so https is allowed; forms and plain http are not.

const CSP = [
  "default-src https: data: blob:",
  "script-src https: 'unsafe-inline' 'unsafe-eval'",
  "style-src https: 'unsafe-inline'",
  "img-src https: data: blob:",
  "media-src https: data: blob:",
  "frame-src https:",
  "connect-src https:",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

/** The iframe document: our CSP first, links open in a new tab, no margins. */
export const buildAdDoc = (html: string, width: number, height: number) =>
  "<!DOCTYPE html>" +
  `<meta http-equiv="Content-Security-Policy" content="${CSP}">` +
  '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<base target="_blank">' +
  `<style>html,body{margin:0;padding:0;overflow:hidden;width:${width}px;height:${height}px}</style>` +
  html.replace(/^\s*<!doctype[^>]*>/i, "");

export const AD_FRAME_SANDBOX = "allow-scripts allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation";

/** True when the pasted code is a Google AdSense unit (rendered natively, not in the box). */
export const isAdsenseCode = (code: string) =>
  /class=["'][^"']*\badsbygoogle\b/.test(code) && /data-ad-client=["']ca-pub-\d{10,20}["']/.test(code) && /data-ad-slot=["']\d{5,20}["']/.test(code);
