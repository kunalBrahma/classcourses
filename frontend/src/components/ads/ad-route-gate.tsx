"use client";

import { usePathname } from "next/navigation";

// Pages that never show the site-wide ads: quizzes, sign-in and sign-up steps,
// checkout and parental consent (client rule: no ads near quiz / Pay buttons).
const NO_ADS = ["/quiz", "/login", "/register", "/forgot-password", "/reset-password", "/welcome", "/checkout", "/consent", "/parent-consent", "/kit"];

export const adsAllowedOn = (path: string) => !NO_ADS.some((p) => path === p || path.startsWith(`${p}/`));

export function AdRouteGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return adsAllowedOn(path) ? <>{children}</> : null;
}
