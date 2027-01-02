import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { WelcomeForm } from "@/components/auth/welcome-form";

export const metadata: Metadata = { title: "Your details", robots: { index: false } };

// "Complete your profile": Google sign-ups and accounts from before 6 Nov 2026
// check their name and add their class, district, date of birth, gender and mobile
// number here (ProfileGate sends them). Also where a student changes them later.
export default function WelcomePage() {
  return (
    <AuthShell title="Your details" subtitle="Your name, class and contact details. We use your class to show you the right chapters.">
      <Suspense>
        <WelcomeForm />
      </Suspense>
    </AuthShell>
  );
}
