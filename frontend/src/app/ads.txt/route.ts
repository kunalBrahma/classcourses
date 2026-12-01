import { getSiteSettings } from "@/lib/server-api";

// AdSense ads.txt (client, 1 Dec 2026): myclasscourse.in/ads.txt, exactly the
// line(s) from the admin's AdSense settings (cached under "settings").
export async function GET() {
  const { adsense } = await getSiteSettings();
  return new Response(`${(adsense?.adsTxt ?? "").trim()}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
