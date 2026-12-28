import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "../src/config/prisma";
import { seedCatalog } from "../prisma/seed";
import { siteOnlySwitch } from "../src/middleware/siteOnly";
import { api } from "./helpers";

const KEY = process.env.INTERNAL_API_KEY!;

describe("the API is for the website only", () => {
  beforeAll(async () => {
    await seedCatalog(prisma);
    siteOnlySwitch.enabled = true;
  });
  afterAll(() => {
    siteOnlySwitch.enabled = false;
  });

  it("gives the study content only to the site's server", async () => {
    const chapter = await prisma.chapter.findFirstOrThrow({
      where: { isPublished: true, subject: { isActive: true } },
      include: { subject: { include: { medium: true, classLevel: true } } },
    });
    const cls = `/api/catalog/mediums/${chapter.subject.medium.slug}/classes/${chapter.subject.classLevel.slug}`;
    const subject = `${cls}/subjects/${chapter.subject.slug}`;
    for (const path of [cls, subject, `${subject}/chapters/${chapter.slug}`]) {
      const outside = await api().get(path);
      expect(outside.status).toBe(403);
      expect(Object.keys(outside.body)).toEqual(["error"]);
      expect((await api().get(path).set("X-Internal-Key", KEY.replace(/.$/, "x"))).status).toBe(403);
      expect((await api().get(path).set("X-Internal-Key", KEY)).status).toBe(200);
    }
  });

  it("keeps what the browser itself calls working", async () => {
    for (const path of ["/api/catalog/mediums", "/api/catalog/mediums/assamese-medium", "/api/catalog/search?q=class", "/api/catalog/videos", "/api/catalog/quiz-picker?medium=assamese-medium&classSlug=class-1", "/api/settings/public", "/api/auth/profile-options", "/api/notes"]) {
      expect((await api().get(path)).status, path).toBe(200);
    }
  });

  it("stays out of Google, and its address opens the site", async () => {
    for (const path of ["/", "/api/catalog/mediums", "/health", "/nothing-here"]) {
      expect((await api().get(path)).headers["x-robots-tag"], path).toBe("noindex, nofollow");
    }
    const root = await api().get("/").redirects(0);
    expect(root.status).toBe(301);
    expect(root.headers.location).toMatch(/^https?:\/\//);
  });
});
