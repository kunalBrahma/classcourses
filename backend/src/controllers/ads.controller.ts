import { Request, Response } from "express";
import { AdDevice } from "@prisma/client";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";
import { AdminRequest } from "../middleware/role.middleware";
import { noteActivity } from "../middleware/adminActivity";
import { adFrameCode, applyBrandBanner, listAdSlotsAdmin, publicAds, saveAdPlacement } from "../services/ads.service";
import { adFrameCsp, buildAdDoc } from "../utils/adFrame";
import { env } from "../config/env";

// Ads Manager (Super Admin) and the site's public list of ads to show.

export const listAdsAdmin = asyncHandler(async (_req: Request, res: Response) => {
  res.json({ slots: await listAdSlotsAdmin() });
});

const deviceOf = (v: string): AdDevice => {
  const d = v.toUpperCase();
  if (d !== "DESKTOP" && d !== "MOBILE") throw new AppError(400, "Device must be desktop or mobile");
  return d;
};

export const saveAdAdmin = asyncHandler(async (req: AdminRequest, res: Response) => {
  const device = deviceOf(req.params.device);
  const { placement, before } = await saveAdPlacement(req.params.slot, device, req.body, req.admin!.id);
  noteActivity(res, {
    action: "ads.save",
    targetType: "ad_slot",
    targetId: `${req.params.slot}:${device}`,
    summary: `${req.params.slot} (${device.toLowerCase()}): ${placement.enabled ? `on, ${placement.kind.toLowerCase()}` : "off"}`,
    before: before ? { enabled: before.enabled, kind: before.kind } : null,
    after: { enabled: placement.enabled, kind: placement.kind },
  });
  res.json({ placement });
});

export const brandBannerAdmin = asyncHandler(async (req: AdminRequest, res: Response) => {
  const { targets, ...input } = req.body;
  const count = await applyBrandBanner(input, targets, req.admin!.id);
  noteActivity(res, { action: "ads.brand_banner", targetType: "ad_slot", summary: `Brand banner${input.sponsorName ? ` (${input.sponsorName})` : ""} put in ${count} slot(s)` });
  res.json({ applied: count });
});

// Public: what the site shows (enabled ads only, nothing else)
export const getPublicAds = asyncHandler(async (_req: Request, res: Response) => {
  res.json({ ads: await publicAds() });
});

// Public: the document one CODE ad runs in, framed by the site (see utils/adFrame.ts).
// Registered in app.ts before the /api backstop limiter: pages frame a few of these
// per view and the code is cached in memory, so it is cheap.
export const getAdFrame = asyncHandler(async (req: Request, res: Response) => {
  const device = req.params.device;
  const ad = device === "DESKTOP" || device === "MOBILE" ? await adFrameCode(req.params.slot, device as AdDevice) : null;
  // Helmet's defaults forbid framing; this one document is meant to be framed by our apps only.
  res.removeHeader("X-Frame-Options");
  res.setHeader("Content-Security-Policy", adFrameCsp(env.CORS_ORIGIN));
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  // Ad networks check where their ad is shown; they see only this API origin, no path.
  res.setHeader("Referrer-Policy", "strict-origin");
  res.setHeader("X-Robots-Tag", "noindex");
  if (!ad) {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).type("html").send("<!DOCTYPE html><title>No ad</title>");
    return;
  }
  // The site's link carries the ad's version (?v=), so a short browser cache is safe.
  res.setHeader("Cache-Control", "public, max-age=300");
  res.type("html").send(buildAdDoc(ad.code, ad.width, ad.height));
});
