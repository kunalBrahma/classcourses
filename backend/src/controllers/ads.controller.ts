import { Request, Response } from "express";
import { AdDevice } from "@prisma/client";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";
import { AdminRequest } from "../middleware/role.middleware";
import { noteActivity } from "../middleware/adminActivity";
import { applyBrandBanner, listAdSlotsAdmin, publicAds, saveAdPlacement } from "../services/ads.service";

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
