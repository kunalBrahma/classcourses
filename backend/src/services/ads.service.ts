import { AdDevice, AdKind, AdPlacement } from "@prisma/client";
import prisma from "../config/prisma";
import { AD_SLOTS, adSlot, slotSize } from "../config/adSlots";
import { AppError } from "../utils/AppError";

// Ads Manager rules (client, 1 Dec 2026). Every rule about what an ad slot may
// hold lives here; the admin routes and the public list both use it.
//
// SAFETY: ad CODE is stored raw. The site never puts it into the page: AdSense
// snippets are read for their ids (parseAdsenseCode) and rendered natively with
// the children's tags; any other code only runs in the ad frame document the API
// serves from its own origin (utils/adFrame.ts, GET /api/ad-frame/:slot/:device),
// framed by the site. Never sanitise it into, or render it as, HTML on the site.

export const AD_CODE_MAX_BYTES = 50 * 1024;

export interface AdInput {
  enabled: boolean;
  kind: AdKind;
  code?: string | null;
  imageUrl?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  linkUrl?: string | null;
  sponsorName?: string | null;
  heading?: string | null;
  description?: string | null;
}

export interface AdsenseUnit {
  client: string;
  slot: string;
  format: string | null;
  fullWidth: boolean;
}

/** The ids in a pasted AdSense ad unit, or null when the code isn't one. */
export const parseAdsenseCode = (code: string): AdsenseUnit | null => {
  if (!/class=["'][^"']*\badsbygoogle\b/.test(code)) return null;
  const attr = (name: string) => new RegExp(`${name}=["']([^"']+)["']`).exec(code)?.[1]?.trim() ?? null;
  const client = attr("data-ad-client");
  const slot = attr("data-ad-slot");
  if (!client || !/^ca-pub-\d{10,20}$/.test(client) || !slot || !/^\d{5,20}$/.test(slot)) return null;
  const format = attr("data-ad-format");
  return { client, slot, format: format && /^[a-z,-]{1,40}$/.test(format) ? format : null, fullWidth: attr("data-full-width-responsive") === "true" };
};

const isHttpUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};
// A click link: a full http(s) URL, or a path on the site ("/notes")
const isLink = (v: string) => isHttpUrl(v) || (v.startsWith("/") && !v.startsWith("//"));
const clean = (v: string | null | undefined, max: number) => {
  const t = v?.trim() ?? "";
  return t ? t.slice(0, max) : null;
};

/** DB-ready data for one slot + device, or the problems in plain words. */
export const normalizeAd = (input: AdInput): { data: Omit<AdPlacement, "id" | "slotKey" | "device" | "updatedById" | "createdAt" | "updatedAt">; errors: [] } | { data: null; errors: string[] } => {
  const errors: string[] = [];
  const data = {
    enabled: input.enabled,
    kind: input.kind,
    code: null as string | null,
    imageUrl: null as string | null,
    imageWidth: null as number | null,
    imageHeight: null as number | null,
    linkUrl: null as string | null,
    sponsorName: null as string | null,
    heading: null as string | null,
    description: null as string | null,
  };
  const link = clean(input.linkUrl, 2000);
  if (link && !isLink(link)) errors.push("The click link must be a full web address (https://…) or a page on the site (/notes)");

  if (input.kind === "CODE") {
    const code = input.code?.trim() ?? "";
    if (input.enabled && !code) errors.push("Paste the ad code");
    if (Buffer.byteLength(code, "utf8") > AD_CODE_MAX_BYTES) errors.push(`The ad code is too big (max ${AD_CODE_MAX_BYTES / 1024} KB)`);
    if (code && !/<[a-z!][\s\S]*>/i.test(code)) errors.push("The ad code must be HTML (for example the AdSense <ins> code or a <script>)");
    data.code = code || null;
  } else if (input.kind === "IMAGE") {
    const url = clean(input.imageUrl, 2000);
    if (input.enabled && !url) errors.push("Upload a picture or paste its link");
    if (url && !isHttpUrl(url)) errors.push("The picture link must start with https://");
    const w = input.imageWidth ?? null;
    const h = input.imageHeight ?? null;
    data.imageUrl = url;
    data.imageWidth = w && w > 0 && w <= 10000 ? Math.round(w) : null;
    data.imageHeight = h && h > 0 && h <= 10000 ? Math.round(h) : null;
    data.linkUrl = link;
    data.sponsorName = clean(input.sponsorName, 80);
  } else {
    const heading = clean(input.heading, 80);
    if (input.enabled && !heading) errors.push("Write a heading for the text ad");
    data.heading = heading;
    data.description = clean(input.description, 200);
    data.linkUrl = link;
    data.sponsorName = clean(input.sponsorName, 80);
  }
  return errors.length ? { data: null, errors } : { data, errors: [] };
};

const requireSlot = (slotKey: string, device: AdDevice) => {
  if (!adSlot(slotKey)) throw new AppError(404, "Unknown ad slot");
  if (!slotSize(slotKey, device)) throw new AppError(400, device === "DESKTOP" ? "This slot is for phones only" : "This slot has no phone version");
};

/** Admin: every slot with its two placements (or null when never set). */
export const listAdSlotsAdmin = async () => {
  const rows = await prisma.adPlacement.findMany();
  const find = (key: string, device: AdDevice) => rows.find((r) => r.slotKey === key && r.device === device) ?? null;
  return AD_SLOTS.map((slot) => ({
    ...slot,
    placements: {
      DESKTOP: slot.desktop ? find(slot.key, "DESKTOP") : null,
      MOBILE: slot.mobile ? find(slot.key, "MOBILE") : null,
    },
  }));
};

export const saveAdPlacement = async (slotKey: string, device: AdDevice, input: AdInput, actorId: string) => {
  requireSlot(slotKey, device);
  const result = normalizeAd(input);
  if (!result.data) throw new AppError(400, result.errors.join(". "));
  const before = await prisma.adPlacement.findUnique({ where: { slotKey_device: { slotKey, device } } });
  const placement = await prisma.adPlacement.upsert({
    where: { slotKey_device: { slotKey, device } },
    create: { slotKey, device, ...result.data, updatedById: actorId },
    update: { ...result.data, updatedById: actorId },
  });
  frameCache.clear();
  return { placement, before };
};

/** "+ New Brand Banner / Poster": one picture into several slots at once (turned on). */
export const applyBrandBanner = async (
  input: { imageUrl: string; imageWidth?: number | null; imageHeight?: number | null; linkUrl?: string | null; sponsorName?: string | null },
  targets: { slotKey: string; device: AdDevice }[],
  actorId: string
) => {
  if (targets.length === 0) throw new AppError(400, "Tick at least one slot");
  targets.forEach((t) => requireSlot(t.slotKey, t.device));
  const result = normalizeAd({ enabled: true, kind: "IMAGE", ...input });
  if (!result.data) throw new AppError(400, result.errors.join(". "));
  const data = result.data;
  await prisma.$transaction(
    targets.map((t) =>
      prisma.adPlacement.upsert({
        where: { slotKey_device: { slotKey: t.slotKey, device: t.device } },
        create: { slotKey: t.slotKey, device: t.device, ...data, updatedById: actorId },
        update: { ...data, updatedById: actorId },
      })
    )
  );
  frameCache.clear();
  return targets.length;
};

// ---- Public ---------------------------------------------------------------

export type PublicAd =
  | { kind: "ADSENSE"; width: number; height: number; adsense: AdsenseUnit }
  // The code itself never goes to the page: the site frames `frame` (a path on this API)
  | { kind: "CODE"; width: number; height: number; frame: string }
  | { kind: "IMAGE"; width: number; height: number; imageUrl: string; imageWidth: number | null; imageHeight: number | null; linkUrl: string | null; sponsorName: string | null }
  | { kind: "TEXT"; width: number; height: number; heading: string; description: string | null; linkUrl: string | null; sponsorName: string | null };

/** What the site shows: enabled, complete placements only, keyed "slot:DEVICE". */
export const publicAds = async (): Promise<Record<string, PublicAd>> => {
  const rows = await prisma.adPlacement.findMany({ where: { enabled: true } });
  const out: Record<string, PublicAd> = {};
  for (const r of rows) {
    const size = slotSize(r.slotKey, r.device);
    if (!size) continue;
    const key = `${r.slotKey}:${r.device}`;
    if (r.kind === "CODE" && r.code) {
      const adsense = parseAdsenseCode(r.code);
      out[key] = adsense ? { kind: "ADSENSE", ...size, adsense } : { kind: "CODE", ...size, frame: `/api/ad-frame/${r.slotKey}/${r.device}?v=${r.updatedAt.getTime()}` };
    } else if (r.kind === "IMAGE" && r.imageUrl) {
      out[key] = { kind: "IMAGE", ...size, imageUrl: r.imageUrl, imageWidth: r.imageWidth, imageHeight: r.imageHeight, linkUrl: r.linkUrl, sponsorName: r.sponsorName };
    } else if (r.kind === "TEXT" && r.heading) {
      out[key] = { kind: "TEXT", ...size, heading: r.heading, description: r.description, linkUrl: r.linkUrl, sponsorName: r.sponsorName };
    }
  }
  return out;
};

// ---- Ad frame (CODE ads that aren't AdSense) ---------------------------------

// Each page view frames up to a few of these, so the code is kept in memory for
// 30 s instead of a database read per frame. A save shows within that time (and
// the site's frame link carries the ad's version, so browsers never reuse old code).
const FRAME_TTL_MS = 30_000;
const frameCache = new Map<string, { at: number; code: string | null }>();

/** The raw code a slot's ad frame runs, or null (off, empty, AdSense or another kind). */
export const adFrameCode = async (slotKey: string, device: AdDevice): Promise<{ code: string; width: number; height: number } | null> => {
  const size = slotSize(slotKey, device);
  if (!size) return null;
  const key = `${slotKey}:${device}`;
  let hit = frameCache.get(key);
  if (!hit || Date.now() - hit.at > FRAME_TTL_MS) {
    const row = await prisma.adPlacement.findFirst({ where: { slotKey, device, enabled: true, kind: "CODE" }, select: { code: true } });
    const code = row?.code && !parseAdsenseCode(row.code) ? row.code : null;
    hit = { at: Date.now(), code };
    frameCache.set(key, hit);
  }
  return hit.code ? { code: hit.code, ...size } : null;
};
