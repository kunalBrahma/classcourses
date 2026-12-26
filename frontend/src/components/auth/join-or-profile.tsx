"use client";

import Link from "next/link";
import { useSignedIn } from "@/components/site/account-menu";

// "Join free" for guests; a signed-in student gets "My profile" instead.
export function JoinOrProfile({ className }: { className?: string }) {
  const signedIn = useSignedIn();
  // key: a new element when the words change, so Google Translate picks them up.
  return signedIn ? (
    <Link key="in" href="/profile" className={className}>
      My profile
    </Link>
  ) : (
    <Link key="out" href="/register" className={className}>
      Join free
    </Link>
  );
}
