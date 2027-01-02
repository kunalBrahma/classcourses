"use client";

import { useEffect, useState } from "react";
import { picture, WIDE } from "@/lib/images";
import Link from "next/link";
import { ArrowRightIcon, MegaphoneIcon } from "lucide-react";
import { useSignedIn } from "@/components/site/account-menu";
import { apiJson } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Announcement } from "@/lib/server-api";

// Home page announcements (client requirements of 6 Nov 2026). The server
// renders the ones for everyone; a signed-in student's own (their class,
// students only) are added in the browser. Nothing shows when there are none.
// The picture is big, above the text, and never cropped (client, 2 Jan 2027: it is
// usually a poster with writing on it). One announcement takes the full width.
export function Announcements({ initial }: { initial: Announcement[] }) {
  const signedIn = useSignedIn();
  const [mine, setMine] = useState<Announcement[] | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    apiJson<{ items: Announcement[] }>("/api/content/announcements")
      .then((r) => !cancelled && setMine(r.items))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  const items = signedIn && mine ? mine : initial;
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="announcements-title" className="grid gap-3">
      <h2 id="announcements-title" className="flex items-center gap-2 font-heading text-xl font-extrabold">
        <MegaphoneIcon className="size-5 text-brand-amber-text" aria-hidden="true" /> Announcements
      </h2>
      <ul className={cn("grid items-start gap-4", items.length > 1 && "lg:grid-cols-2")}>
        {items.map((a) => {
          const external = a.link && !a.link.startsWith("/");
          return (
            <li key={a.id} className="card-3d overflow-hidden rounded-xl border-l-4 border-l-brand-amber">
              {a.imageUrl && (
                // Whole picture at its own shape; a tall one stops at 85% (68% on a computer) of the
                // screen's height and sits in the middle.
                <div className="bg-accent/60">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin upload, resized by picture() */}
                  <img
                    {...picture(a.imageUrl, WIDE)}
                    sizes={items.length > 1 ? "(min-width: 1280px) 600px, (min-width: 1024px) 48vw, 94vw" : "(min-width: 1280px) 1216px, 94vw"}
                    alt=""
                    width={a.imageWidth ?? undefined}
                    height={a.imageHeight ?? undefined}
                    loading="lazy"
                    className="mx-auto h-auto max-h-[85svh] w-auto max-w-full lg:max-h-[68svh]"
                  />
                </div>
              )}
              <div className="p-4 sm:p-5">
                <p className="font-heading text-xl font-bold leading-snug" lang="as">{a.title}</p>
                {/* Sanitised by the backend on save (sanitizeHtml.ts allowlist). */}
                {a.bodyHtml && <div className="rich mt-1 text-[15px]" lang="as" dangerouslySetInnerHTML={{ __html: a.bodyHtml }} />}
                {a.link && (
                  <Link
                    href={a.link}
                    {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
                    className="mt-1 inline-flex min-h-11 items-center gap-1 font-semibold text-brand-amber-text hover:underline"
                  >
                    {a.linkLabel || "Read more"} <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
