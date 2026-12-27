"use client";

import { useEffect, useId, useRef, useState } from "react";
import { HeadsetIcon, XIcon } from "lucide-react";
import { TelegramIcon } from "@/components/site/telegram-icon";
import { WhatsAppIcon } from "@/components/site/whatsapp-icon";
import { cn } from "@/lib/utils";

const round =
  "grid size-12 place-items-center rounded-full text-white shadow-[0_6px_16px_rgb(0_0_0/0.28),inset_0_-3px_0_rgb(0_0_0/0.12)] transition hover:scale-105 focus-visible:outline-none focus-visible:ring-4 active:scale-95 motion-reduce:transition-none sm:size-14";
const green = "bg-[#25d366] hover:bg-[#1fbe5a] focus-visible:ring-[#25d366]/40";
const blue = "bg-[#2aabee] hover:bg-[#1c9ad9] focus-visible:ring-[#2aabee]/40";

// One tap shows a WhatsApp and a Telegram button; the student picks one. With
// only one of them set, the round button opens it directly. Below dialogs
// (z-40 < their z-50), so it never covers the buy window or the payment popup.
export function SupportMenu({ whatsapp, telegram }: { whatsapp: string | null; telegram: string | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();

  // Closes on a tap elsewhere and on Escape
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const apps = [
    { name: "WhatsApp", href: whatsapp, Icon: WhatsAppIcon, colour: green },
    { name: "Telegram", href: telegram, Icon: TelegramIcon, colour: blue },
  ].flatMap((a) => (a.href ? [{ ...a, href: a.href }] : []));
  const only = apps.length === 1 ? apps[0] : null;

  return (
    <div
      ref={box}
      data-support-button
      translate="no"
      className="notranslate fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-3 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6"
    >
      {only ? (
        <a href={only.href} target="_blank" rel="noopener noreferrer" aria-label={`Chat with us on ${only.name} (opens ${only.name})`} title={`Chat with us on ${only.name}`} className={cn(round, only.colour)}>
          <only.Icon className="size-7 sm:size-8" />
        </a>
      ) : (
        <>
          {open && (
            <ul id={id} aria-label="Choose how to get help" className="grid justify-items-end gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
              {apps.map(({ name, href, Icon, colour }) => (
                <li key={name}>
                  <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} aria-label={`Chat with us on ${name} (opens ${name})`} className="group flex items-center gap-2.5 rounded-full focus-visible:outline-none">
                    <span className="rounded-full border bg-card px-4 py-2 text-[15px] font-bold text-foreground shadow-[0_4px_12px_rgb(0_0_0/0.2)] group-focus-visible:ring-3 group-focus-visible:ring-ring">{name}</span>
                    <span className={cn(round, colour)}>
                      <Icon className="size-7 sm:size-8" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            aria-label={open ? "Close support" : "Get support on WhatsApp or Telegram"}
            title={open ? undefined : "Get support"}
            onClick={() => setOpen((o) => !o)}
            className={cn(round, "cursor-pointer", green)}
          >
            {open ? <XIcon className="size-7" aria-hidden="true" /> : <HeadsetIcon className="size-7 sm:size-8" aria-hidden="true" />}
          </button>
        </>
      )}
    </div>
  );
}
