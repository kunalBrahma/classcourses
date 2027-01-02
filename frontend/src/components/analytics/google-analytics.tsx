"use client";

import { useEffect } from "react";
import { startAnalytics } from "@/lib/analytics";

// Google Analytics on every page (root layout). Loads after React has taken over
// the page, so it never holds up the first paint. Rules: src/lib/analytics.ts.
export function GoogleAnalytics() {
  useEffect(() => startAnalytics(), []);
  return null;
}
