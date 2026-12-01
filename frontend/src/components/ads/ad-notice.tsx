"use client";

import { useSyncExternalStore, useState } from "react";
import Link from "next/link";

// A one-time note that the site shows non-personalised ads (children's privacy).
// Remembered in localStorage only; no cookies of our own.
const KEY = "cc_ads_notice_seen";
const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
};

export function AdNotice() {
  const seen = useSyncExternalStore(
    () => () => undefined,
    read,
    () => true
  );
  const [dismissed, setDismissed] = useState(false);
  if (seen || dismissed) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setDismissed(true);
  };
  return (
    <div className="mx-auto my-4 flex w-full max-w-3xl flex-wrap items-center gap-3 rounded-xl border bg-muted/50 px-4 py-3 text-sm">
      <p className="min-w-0 flex-1">
        We show non-personalised ads to keep Class Course free. We never use your details for ads.{" "}
        <Link href="/privacy" className="font-semibold text-brand-amber-text underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
      </p>
      <button type="button" onClick={close} className="press-3d h-11 rounded-[12px] px-4 text-sm font-semibold">
        OK
      </button>
    </div>
  );
}
