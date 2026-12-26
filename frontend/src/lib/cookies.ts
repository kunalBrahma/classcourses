// document.cookie, for browsers that refuse it: with cookies fully blocked (some
// in-app browsers, sandboxed frames) even reading it THROWS, which crashed the
// page (Sentry CLASSCOURSE-FRONTEND-6). There we act as if there were no cookies.
export const readCookies = (): string => {
  if (typeof document === "undefined") return "";
  try {
    return document.cookie;
  } catch {
    return "";
  }
};

export const writeCookie = (cookie: string) => {
  try {
    document.cookie = cookie;
  } catch {
    /* not remembered */
  }
};
