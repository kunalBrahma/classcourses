// Ads Manager: the document an ad CODE slot (Adsterra, any non-AdSense HTML/JS)
// runs in. It is served from the API's own origin (GET /api/ad-frame/...) and
// framed by the site, because ad networks like Adsterra need a real origin:
// their scripts use localStorage/sessionStorage, which throw in an opaque-origin
// srcdoc sandbox, so they loaded but never drew anything (found 9 Dec 2026).
//
// SAFETY: the API origin holds nothing to steal (no cookies: sign-in tokens are
// bearer tokens in the SITE's localStorage, a different origin), so ad code here
// is still walled off from students' sessions. Never serve this document from the
// site's or the admin's own origin, and never set cookies on the API origin.

/** Content-Security-Policy for the ad document. Ads need the internet (scripts,
 * pictures, click tracking), so https is allowed; forms, plain http and being
 * framed by anyone but our own apps are not. */
export const adFrameCsp = (ancestors: string[] | "*") =>
  [
    "default-src https: data: blob:",
    "script-src https: 'unsafe-inline' 'unsafe-eval'",
    "style-src https: 'unsafe-inline'",
    "img-src https: data: blob:",
    "media-src https: data: blob:",
    "frame-src https:",
    "connect-src https:",
    "form-action 'none'",
    "base-uri 'none'",
    `frame-ancestors ${ancestors === "*" ? "*" : ancestors.join(" ")}`,
  ].join("; ");

// Tells the page when the ad has actually drawn something, so the site shows the
// slot only then and an empty or blocked ad leaves no blank box. "Something" is a
// visible picture, frame, video or text of at least 40×20 px. Not counted: see-through
// layers (a Popunder code covers the slot with an invisible click link) and floating
// (fixed) layers (a Social Bar pins itself to a screen corner): those formats aren't
// banners and must not open a slot. Sends the drawn height (the frame grows to fit,
// within limits) and nothing else. White page: ad text is dark, also in dark mode.
const REPORTER =
  "<script>(function(){var n=0;" +
  "function hidden(e){for(;e&&e!==document.body;e=e.parentElement){var c=getComputedStyle(e);if(+c.opacity<0.1||c.visibility==='hidden'||c.position==='fixed')return true}return false}" +
  "function drawn(e){if(/^(IMG|IFRAME|VIDEO|CANVAS|svg|OBJECT|EMBED)$/.test(e.tagName))return true;if(getComputedStyle(e).backgroundImage!=='none')return true;" +
  "for(var c=e.firstChild;c;c=c.nextSibling)if(c.nodeType===3&&c.nodeValue.trim())return true;return false}" +
  // The lowest edge of anything drawn (0 = nothing yet): the page grows the frame to fit
  "function bottom(){var b=document.body,m=0;if(!b)return 0;var a=b.getElementsByTagName('*');" +
  "for(var i=0;i<a.length;i++){var e=a[i];if(/^(SCRIPT|STYLE|NOSCRIPT|LINK|META|BR)$/.test(e.tagName))continue;var r=e.getBoundingClientRect();" +
  "if(r.width>=40&&r.height>=20&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight+150&&drawn(e)&&!hidden(e))m=Math.max(m,Math.ceil(r.bottom))}return m}" +
  // Keeps watching for a minute: pictures and text below them can arrive late
  "var last=0,t=setInterval(function(){n++;var h=bottom();if(h&&h!==last){last=h;parent.postMessage({ccAd:'filled',h:h},'*')}if(n>=120)clearInterval(t)},500)})()</script>";

/** The ad document: no margins, banners centred, links open in a new tab, our reporter first. */
export const buildAdDoc = (html: string, width: number, height: number) =>
  "<!DOCTYPE html>" +
  '<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<meta name="robots" content="noindex"><base target="_blank">' +
  `<style>html,body{margin:0;padding:0;overflow:hidden;width:${width}px;min-height:${height}px;background:#fff;color:#111;text-align:center}</style>` +
  "</head><body>" +
  REPORTER +
  html.replace(/^\s*<!doctype[^>]*>/i, "") +
  "</body></html>";
