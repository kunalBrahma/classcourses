// Google Analytics 4 (owner's request, 2 Jan 2027). Everything about it lives
// here: startAnalytics() runs once from the root layout, track() sends an event.
//
// How this property behaves (tested against the real tag):
// - It ignores the options of gtag("config", …) ("ignore duplicate on-page
//   configuration" is on), so `send_page_view: false` or a cleaned address there
//   do nothing. Consent settings do work.
// - Page views are automatic: the first one, and one for each in-app navigation
//   (Enhanced measurement → browser history events). Never send page_view by hand:
//   every page would count twice. Outbound clicks (WhatsApp, Telegram, news),
//   scrolls and form starts are automatic too.
//
// Students are children: never send a name, email, phone, date of birth, gender,
// user id, or anything saying someone is under 18. Ads storage and personalisation
// stay denied.

const GA_ID = "G-JBBVX85SDZ";
// Only the live site: not `next dev`, a local production build or a test server.
const LIVE_HOST = /^(www\.)?myclasscourse\.in$/;
// The parent's consent link is a one-time secret in the address, and Analytics
// records addresses (and the previous one on the next page), so a visit that
// starts there is never measured.
const NEVER_FROM = /^\/consent\//;

type Params = Record<string, string | number | boolean | undefined>;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const startAnalytics = () => {
  if (window.gtag || !LIVE_HOST.test(window.location.hostname) || NEVER_FROM.test(window.location.pathname)) return;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag() {
    // Google's script only understands the `arguments` object, not an array
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("js", new Date());
  window.gtag("config", GA_ID);

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
};

/** Sends an event; does nothing where Analytics isn't running. Never throws. */
export const track = (event: string, params: Params = {}) => {
  try {
    window.gtag?.("event", event, params);
  } catch {
    // Measuring must never break the page
  }
};

// ---- Events that need more than a line

interface SoldNote {
  id: string;
  title?: string;
}
const noteItems = (note: SoldNote, paise: number) => [{ item_id: note.id, item_name: note.title, item_category: "Premium notes", price: paise / 100, quantity: 1 }];

const trackSale = (event: "begin_checkout" | "purchase", note: SoldNote, paise: number, extra: Params = {}) => {
  try {
    window.gtag?.("event", event, { currency: "INR", value: paise / 100, items: noteItems(note, paise), ...extra });
  } catch {
    // see track()
  }
};

export const trackCheckout = (note: SoldNote, pricePaise: number) => trackSale("begin_checkout", note, pricePaise);

/** Once the SERVER says the order is paid. Google drops a repeated transaction_id. */
export const trackPurchase = (order: { id: string; amountPaise: number; coinsUsed: number }, note: SoldNote) => {
  // A note paid for entirely with coins isn't a sale
  if (order.amountPaise > 0) trackSale("purchase", note, order.amountPaise, { transaction_id: order.id });
  if (order.coinsUsed > 0) track("spend_virtual_currency", { virtual_currency_name: "coins", value: order.coinsUsed, item_name: note.title });
};

/** Skipped when it looks like an email or a phone number typed into the box. */
export const trackSearch = (term: string, results: number) => {
  if (/@|\d{6}/.test(term.replace(/[\s-]/g, ""))) return;
  track("search", { search_term: term.toLowerCase(), results });
};
