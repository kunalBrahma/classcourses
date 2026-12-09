import { getAds } from "@/lib/server-api";
import { cn } from "@/lib/utils";
import { AdView } from "./ad-view";

// One of the fixed ad slots (src/lib/ad-slots.ts). Renders NOTHING (no box,
// gap or label) for a device whose ad is off or empty. Phones (< 768 px) get the
// mobile ad, wider screens the desktop one. `className` (spacing) goes on each
// shown ad, so an empty slot leaves no gap.
export async function AdSlot({ slot, className }: { slot: string; className?: string }) {
  const ads = await getAds();
  const desktop = ads[`${slot}:DESKTOP`];
  const mobile = ads[`${slot}:MOBILE`];
  if (!desktop && !mobile) return null;
  return (
    <>
      {desktop && <AdView ad={desktop} device="DESKTOP" className={cn("max-md:hidden", className)} />}
      {mobile && <AdView ad={mobile} device="MOBILE" className={cn("md:hidden", className)} />}
    </>
  );
}
