const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
// Fired on sign-in/out so every component reading auth state updates at once.
export const AUTH_EVENT = "cc-auth";

// Some browsers refuse storage outright (cookies fully blocked, some in-app
// browsers): touching localStorage then THROWS, which crashed the page (Sentry
// CLASSCOURSE-FRONTEND-2). There the tokens live in memory instead: the visitor
// browses as a guest, and a sign-in lasts until the tab is closed.
const memory = new Map<string, string>();
const read = (key: string) => {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    if (value === null) memory.delete(key);
    else memory.set(key, value);
  }
};

export const getAccessToken = () => read(ACCESS_TOKEN_KEY);

export const getRefreshToken = () => read(REFRESH_TOKEN_KEY);

export const setTokens = (accessToken: string, refreshToken: string) => {
  write(ACCESS_TOKEN_KEY, accessToken);
  write(REFRESH_TOKEN_KEY, refreshToken);
  window.dispatchEvent(new Event(AUTH_EVENT));
};

export const clearTokens = () => {
  write(ACCESS_TOKEN_KEY, null);
  write(REFRESH_TOKEN_KEY, null);
  window.dispatchEvent(new Event(AUTH_EVENT));
};

// For useSyncExternalStore: re-read on our event and on other tabs' storage changes.
export const subscribeAuth = (onChange: () => void) => {
  window.addEventListener(AUTH_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(AUTH_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};
