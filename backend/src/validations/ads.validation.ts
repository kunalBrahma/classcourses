import { z } from "zod";

// Shape checks only; the rules (what each kind needs, sizes, links) are in
// src/services/ads.service.ts.
const text = (max: number) => z.string().max(max).nullable().optional();
const size = z.number().int().min(1).max(10000).nullable().optional();

export const adDeviceSchema = z.enum(["DESKTOP", "MOBILE"]);

export const saveAdSchema = z.object({
  enabled: z.boolean(),
  kind: z.enum(["CODE", "IMAGE", "TEXT"]),
  code: text(60_000),
  imageUrl: text(2000),
  imageWidth: size,
  imageHeight: size,
  linkUrl: text(2000),
  sponsorName: text(200),
  heading: text(200),
  description: text(500),
});

export const brandBannerSchema = z.object({
  imageUrl: z.string().max(2000),
  imageWidth: size,
  imageHeight: size,
  linkUrl: text(2000),
  sponsorName: text(200),
  targets: z.array(z.object({ slotKey: z.string().max(60), device: adDeviceSchema })).min(1, "Tick at least one slot").max(40),
});
