import { getSiteSettings } from "@/lib/server-api";
import { whatsappHref } from "@/lib/whatsapp";
import { SupportMenu } from "@/components/site/support-menu";

// The round support button in the bottom corner of every page (Admin →
// Settings → General → Contact: WhatsApp and/or Telegram set, and "Show the
// round support button" on). Hidden during a quiz (globals.css: leaving the
// page would forfeit the question on screen).
export async function SupportButton() {
  const { contact } = await getSiteSettings();
  const whatsapp = whatsappHref(contact);
  const telegram = contact.telegramUrl ?? null;
  if ((!whatsapp && !telegram) || contact.whatsappFloating === false) return null;
  return <SupportMenu whatsapp={whatsapp} telegram={telegram} />;
}
