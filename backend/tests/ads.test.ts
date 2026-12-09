import { beforeAll, describe, expect, it } from "vitest";
import prisma from "../src/config/prisma";
import { parseAdsenseCode } from "../src/services/ads.service";
import { api, createUserAndLogin } from "./helpers";

// Ads Manager (client, 1 Dec 2026): Super Admin fills fixed slots per device with
// code, an image or text; the site's public list holds only what is switched on.

let admin: string;
const ADSENSE = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9825411629751712" crossorigin="anonymous"></script>
<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-9825411629751712" data-ad-slot="1234567890" data-ad-format="auto" data-full-width-responsive="true"></ins>
<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`;

beforeAll(async () => {
  admin = (await createUserAndLogin("ADMIN")).auth;
});
const put = (slot: string, device: string, body: object, who = admin) => api().put(`/api/admin/ads/${slot}/${device}`).set("Authorization", who).send(body);
const publicAds = async () => (await api().get("/api/content/ads")).body.ads;

describe("ads manager", () => {
  it("lists every slot with its sizes; unknown slots and missing devices are refused", async () => {
    const list = await api().get("/api/admin/ads").set("Authorization", admin);
    expect(list.status).toBe(200);
    expect(list.body.slots.find((s: { key: string }) => s.key === "header_below")).toMatchObject({ number: 1, desktop: { width: 970, height: 90 }, mobile: { width: 320, height: 50 } });
    expect((await put("nope", "desktop", { enabled: true, kind: "TEXT", heading: "x" })).status).toBe(404);
    expect((await put("mobile_sticky", "desktop", { enabled: true, kind: "TEXT", heading: "x" })).status).toBe(400);
  });

  it("checks each kind; an empty or switched-off slot is not on the site", async () => {
    expect((await put("class_title", "desktop", { enabled: true, kind: "IMAGE" })).body.error).toMatch(/picture/);
    expect((await put("class_title", "desktop", { enabled: true, kind: "IMAGE", imageUrl: "javascript:alert(1)" })).status).toBe(400);
    expect((await put("class_title", "desktop", { enabled: true, kind: "IMAGE", imageUrl: "https://cdn.example.com/a.png", linkUrl: "javascript:x" })).body.error).toMatch(/click link/);
    expect((await put("class_title", "desktop", { enabled: true, kind: "TEXT" })).body.error).toMatch(/heading/);
    expect((await put("class_title", "desktop", { enabled: true, kind: "CODE", code: "just words" })).body.error).toMatch(/must be HTML/);

    const img = await put("class_title", "desktop", { enabled: true, kind: "IMAGE", imageUrl: "https://cdn.example.com/a.png", imageWidth: 1456, imageHeight: 180, linkUrl: "/notes", sponsorName: "Acme Books" });
    expect(img.status).toBe(200);
    // A switched-off slot may be saved half-filled, and never reaches the site
    expect((await put("class_title", "mobile", { enabled: false, kind: "TEXT" })).status).toBe(200);
    const ads = await publicAds();
    expect(ads["class_title:DESKTOP"]).toEqual({ kind: "IMAGE", width: 728, height: 90, imageUrl: "https://cdn.example.com/a.png", imageWidth: 1456, imageHeight: 180, linkUrl: "/notes", sponsorName: "Acme Books" });
    expect(ads["class_title:MOBILE"]).toBeUndefined();

    // Off again: gone from the site at once
    await put("class_title", "desktop", { enabled: false, kind: "IMAGE", imageUrl: "https://cdn.example.com/a.png" });
    expect((await publicAds())["class_title:DESKTOP"]).toBeUndefined();
  });

  it("AdSense code is read for its ids (shown natively); other code runs in the API's ad frame", async () => {
    expect(parseAdsenseCode(ADSENSE)).toEqual({ client: "ca-pub-9825411629751712", slot: "1234567890", format: "auto", fullWidth: true });
    expect(parseAdsenseCode('<script src="https://ads.example.com/x.js"></script>')).toBeNull();
    await put("footer_above", "desktop", { enabled: true, kind: "CODE", code: ADSENSE });
    const other = '<div id="ad"></div><script src="https://ads.example.com/x.js"></script>';
    await put("footer_above", "mobile", { enabled: true, kind: "CODE", code: other });
    const ads = await publicAds();
    expect(ads["footer_above:DESKTOP"]).toEqual({ kind: "ADSENSE", width: 970, height: 90, adsense: { client: "ca-pub-9825411629751712", slot: "1234567890", format: "auto", fullWidth: true } });
    // The raw code never goes to the page, only the frame's link (with the ad's version)
    expect(ads["footer_above:MOBILE"]).toMatchObject({ kind: "CODE", width: 320, height: 50 });
    expect(ads["footer_above:MOBILE"].frame).toMatch(/^\/api\/ad-frame\/footer_above\/MOBILE\?v=\d+$/);
    expect(JSON.stringify(ads)).not.toMatch(/updatedById|ads\.example/);

    const frame = await api().get(ads["footer_above:MOBILE"].frame);
    expect(frame.status).toBe(200);
    expect(frame.type).toBe("text/html");
    expect(frame.text).toContain(other);
    expect(frame.text).toContain("ccAd"); // the "filled" reporter
    expect(frame.text).toContain("width:320px;min-height:50px");
    // Framable by our own apps only; no Helmet "deny framing"
    expect(frame.headers["x-frame-options"]).toBeUndefined();
    expect(frame.headers["content-security-policy"]).toMatch(/frame-ancestors /);
    expect(frame.headers["content-security-policy"]).toMatch(/form-action 'none'/);
    expect(frame.headers["set-cookie"]).toBeUndefined();

    // AdSense, unknown slots/devices and switched-off ads have no frame
    expect((await api().get("/api/ad-frame/footer_above/DESKTOP")).status).toBe(404);
    expect((await api().get("/api/ad-frame/nope/MOBILE")).status).toBe(404);
    expect((await api().get("/api/ad-frame/footer_above/TABLET")).status).toBe(404);
    await put("footer_above", "mobile", { enabled: false, kind: "CODE", code: other });
    expect((await api().get("/api/ad-frame/footer_above/MOBILE")).status).toBe(404);
  });

  it("a brand banner fills several slots at once", async () => {
    const res = await api()
      .post("/api/admin/ads/brand-banner")
      .set("Authorization", admin)
      .send({ imageUrl: "https://cdn.example.com/brand.png", linkUrl: "https://brand.example.com", sponsorName: "Brand", targets: [{ slotKey: "news_cards", device: "DESKTOP" }, { slotKey: "news_cards", device: "MOBILE" }] });
    expect(res.body).toEqual({ applied: 2 });
    const ads = await publicAds();
    expect(ads["news_cards:DESKTOP"]).toMatchObject({ kind: "IMAGE", sponsorName: "Brand" });
    expect(ads["news_cards:MOBILE"]).toMatchObject({ kind: "IMAGE", sponsorName: "Brand" });
  });

  it("is Super Admin only", async () => {
    const helperEmail = `ads-helper-${Date.now()}@test.local`;
    await api().post("/api/admin/team").set("Authorization", admin).send({ email: helperEmail, password: "HelperPassword123!", permissions: ["content", "users", "support"] });
    const helper = `Bearer ${(await api().post("/api/auth/login").send({ email: helperEmail, password: "HelperPassword123!" })).body.accessToken}`;
    expect((await api().get("/api/admin/ads").set("Authorization", helper)).status).toBe(403);
    expect((await put("class_title", "desktop", { enabled: true, kind: "TEXT", heading: "x" }, helper)).status).toBe(403);
  });

  it("AdSense settings are public with the client's ids by default", async () => {
    const s = (await api().get("/api/settings/public")).body.settings.adsense;
    expect(s).toEqual({ publisherId: "ca-pub-9825411629751712", adsTxt: "google.com, pub-9825411629751712, DIRECT, f08c47fec0942fa0", verification: true, showNotice: true });
  });
});

describe("blog: show on the homepage", () => {
  it("only posts marked for the homepage are in the home list", async () => {
    const mk = (title: string, showOnHome: boolean) =>
      api().post("/api/admin/blog/posts").set("Authorization", admin).send({ title, bodyHtml: "<p>Hello there</p>", status: "PUBLISHED", showOnHome });
    const home = await mk("Home post", true);
    await mk("Blog only post", false);
    expect(home.status).toBe(201);
    const list = (await api().get("/api/content/blog-home")).body.posts.map((p: { title: string }) => p.title);
    expect(list).toEqual(["Home post"]);
    // Changed later from the admin
    await api().patch(`/api/admin/blog/posts/${home.body.post.id}`).set("Authorization", admin).send({ showOnHome: false });
    expect((await api().get("/api/content/blog-home")).body.posts).toEqual([]);
    expect(await prisma.blogPost.count()).toBe(2);
  });
});
