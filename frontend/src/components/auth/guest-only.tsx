"use client";

import { Suspense, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRightIcon, LogOutIcon } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { StudentAvatar, useMe } from "@/components/site/account-menu";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/api";
import { AUTH_EVENT, getAccessToken } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

// Told about a sign-out here and any change in another tab, but NOT about a
// sign-in in this tab: that comes from the form inside, which is already on its
// way to the next page. Swapping it for the card would flash in between.
const subscribe = (onChange: () => void) => {
  const onAuth = () => {
    if (!getAccessToken()) onChange();
  };
  window.addEventListener(AUTH_EVENT, onAuth);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(AUTH_EVENT, onAuth);
    window.removeEventListener("storage", onChange);
  };
};

// Around the sign-up and sign-in pages: someone already signed in sees who they
// are and where to go, not a form.
export function GuestOnly({ children }: { children: React.ReactNode }) {
  const signedIn = useSyncExternalStore(subscribe, () => Boolean(getAccessToken()), () => false);
  if (!signedIn) return children;
  return (
    <Suspense>
      <AlreadySignedIn />
    </Suspense>
  );
}

function AlreadySignedIn() {
  const me = useMe();
  const next = safeNext(useSearchParams().get("next"));
  return (
    <AuthShell title="You're signed in" subtitle="You already have a Class Course account.">
      <div className="grid gap-5">
        <div className="flex items-center gap-3 rounded-2xl border bg-accent p-4">
          <StudentAvatar me={me} className="size-12 rounded-xl" />
          <span className="min-w-0">
            <span translate="no" className="notranslate block truncate font-semibold">{me ? me.name || "Student" : "…"}</span>
            <span translate="no" className="notranslate block truncate text-sm text-muted-foreground">{me?.email}</span>
          </span>
        </div>
        <Link href={next === "/" ? "/#classes" : next} className="press-3d inline-flex h-12 items-center justify-center gap-2 rounded-xl text-base font-bold">
          Continue learning <ArrowRightIcon className="size-5" aria-hidden="true" />
        </Link>
        <Button asChild variant="outline" className="h-12 rounded-xl text-base font-semibold">
          <Link href="/profile">My profile</Link>
        </Button>
        <Button type="button" variant="ghost" className="h-11 text-muted-foreground" onClick={() => void logout()}>
          <LogOutIcon /> Not you? Sign out
        </Button>
      </div>
    </AuthShell>
  );
}
