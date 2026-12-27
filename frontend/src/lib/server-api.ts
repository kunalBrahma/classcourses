import "server-only";
import type { Figure } from "@/lib/figure";
import { cacheLife, cacheTag } from "next/cache";

// Server-side reads of public backend data, cached with Cache Components.
// Tags let a future revalidate hook refresh exactly what an admin changed.
// On API errors we fall back to safe defaults rather than failing the page
// (and the fallback is only cached briefly).

// Inside Docker/production the frontend can reach the API on a private URL.
const API = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
// Every render comes from this server's one IP, so it identifies itself to skip
// the API's per-IP backstop (backend INTERNAL_API_KEY). Never sent to browsers.
const HEADERS: Record<string, string> = { Accept: "application/json" };
if (process.env.INTERNAL_API_KEY) HEADERS["X-Internal-Key"] = process.env.INTERNAL_API_KEY;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

// For pages: 404 → null (the page calls notFound()); any other failure throws,
// so an API outage shows the error page instead of a wrong "not found".
async function getJsonOrNull<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API}${path}`, { headers: HEADERS });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

const seg = encodeURIComponent;

export interface SocialLinks {
  youtube: string | null;
  facebook: string | null;
  instagram: string | null;
  twitter: string | null;
  linkedin: string | null;
}

export interface PublicSettings {
  site: { name: string; frontendUrl: string };
  // WhatsApp (27 Nov 2026): number = digits with country code, null = hidden.
  // telegramUrl = full t.me link, null = hidden; whatsappFloating = the round support button
  contact: { email: string; whatsappNumber?: string | null; whatsappMessage?: string; telegramUrl?: string | null; whatsappFloating?: boolean };
  social: SocialLinks;
  quiz: { questionsPerQuiz: number; secondsPerQuestion: number; passMark: number; dailyLimit: number };
  // validityDays: coins expire this many days after they're earned (client: 90)
  coins: { perPass: number; coinValuePaise: number; maxDiscountPercent: number; awardRule?: "firstPassPerChapter" | "firstPassPerChapterPerDay" | "everyPass"; validityDays?: number };
  // Who runs the site and the Grievance Officer (footer, About, Helpline)
  operator: OperatorDetails;
  // Refer and Earn (Phase 15); missing on an older API = off
  referral?: { enabled: boolean; coinsPerReferral: number; friendCoins: number };
  // Google AdSense (Ads Manager, 1 Dec 2026): head tags + /ads.txt
  adsense?: AdsenseSettings;
}

export interface AdsenseSettings {
  publisherId: string;
  adsTxt: string;
  verification: boolean;
  showNotice: boolean;
}

export interface OperatorDetails {
  operatorLine: string;
  address: string;
  grievanceName: string;
  grievanceDesignation: string;
  grievanceEmail: string;
  replyWithinHours: number;
  resolveWithinDays: number;
}

const FALLBACK_SETTINGS: PublicSettings = {
  site: { name: "Class Course", frontendUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100" },
  contact: { email: "about.classcourse@gmail.com", whatsappNumber: null },
  social: { youtube: null, facebook: null, instagram: null, twitter: null, linkedin: null },
  quiz: { questionsPerQuiz: 10, secondsPerQuestion: 10, passMark: 7, dailyLimit: 10 },
  coins: { perPass: 10, coinValuePaise: 10, maxDiscountPercent: 50, awardRule: "firstPassPerChapter", validityDays: 90 },
  operator: {
    operatorLine: "Class Course, managed by Mr. Ajaharul Ahmed, Founder",
    address: "Rangaloo, Nagaon, Assam, 782427",
    grievanceName: "Mr. Ajaharul Ahmed",
    grievanceDesignation: "Founder, Class Course",
    grievanceEmail: "mrajaharulahmed.business@gmail.com",
    replyWithinHours: 48,
    resolveWithinDays: 7,
  },
  adsense: {
    publisherId: "ca-pub-9825411629751712",
    adsTxt: "google.com, pub-9825411629751712, DIRECT, f08c47fec0942fa0",
    verification: true,
    showNotice: true,
  },
};

export async function getSiteSettings(): Promise<PublicSettings> {
  "use cache";
  cacheTag("settings");
  try {
    const { settings } = await getJson<{ settings: PublicSettings }>("/api/settings/public");
    cacheLife("minutes");
    // An older API (before a group existed) still renders with the defaults.
    return { ...FALLBACK_SETTINGS, ...settings };
  } catch {
    cacheLife("seconds");
    return FALLBACK_SETTINGS;
  }
}

export interface PageLink {
  slug: string;
  title: string;
  updatedAt: string;
}

// Published static pages, in footer order (About, Contact, Privacy, Terms, Refund).
export async function getPublishedPages(): Promise<PageLink[]> {
  "use cache";
  cacheTag("pages");
  try {
    const { pages } = await getJson<{ pages: PageLink[] }>("/api/content/pages");
    cacheLife("minutes");
    return pages;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

export interface Medium {
  id: string;
  name: string;
  nativeName: string | null;
  slug: string;
}

export async function getMediums(): Promise<Medium[]> {
  "use cache";
  cacheTag("catalog");
  try {
    const { mediums } = await getJson<{ mediums: Medium[] }>("/api/catalog/mediums");
    cacheLife("minutes");
    return mediums;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

// ---- Static pages & FAQ (published only; {{tokens}} already filled in) -----

export interface SitePage {
  slug: string;
  title: string;
  bodyHtml: string;
  updatedAt: string;
}

export async function getPage(slug: string): Promise<SitePage | null> {
  "use cache";
  cacheTag("pages");
  cacheLife("minutes");
  const data = await getJsonOrNull<{ page: SitePage }>(`/api/content/pages/${seg(slug)}`);
  return data?.page ?? null;
}

export interface FaqItem {
  id: string;
  question: string;
  answerHtml: string;
}

// Header, footer and sitemap: an API error just hides the FAQ link for a moment.
export async function getFaq(): Promise<FaqItem[]> {
  "use cache";
  cacheTag("pages");
  try {
    const { items } = await getJson<{ items: FaqItem[] }>("/api/content/faq");
    cacheLife("minutes");
    return items;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

// The /faq page itself: no fallback, because the page calls notFound() for an
// empty list. An API error throws (error page, not cached) instead of a wrong 404.
export async function getFaqPage(): Promise<FaqItem[]> {
  "use cache";
  cacheTag("pages");
  cacheLife("minutes");
  const { items } = await getJson<{ items: FaqItem[] }>("/api/content/faq");
  return items;
}

// ---- Catalog (Medium → Class → Subject → Chapter) -------------------------
// Cached for minutes and tagged "catalog"; a missing/hidden item is null.

export interface ClassLevel {
  id: string;
  name: string;
  nativeName: string | null;
  slug: string;
}

export interface ChapterLink {
  id: string;
  number: number;
  title: string;
  slug: string;
}

/** Chapters in reading order; `part: null` = chapters outside any part (first). */
export interface ChapterGroup {
  part: { id: string; title: string } | null;
  chapters: ChapterLink[];
}

export interface MediumClasses {
  medium: Medium;
  // isCollection: extra reading (quotes…), not a class; see lib/class-groups.ts
  classes: (ClassLevel & { subjectCount: number; isCollection?: boolean })[];
}

export async function getMediumClasses(medium: string): Promise<MediumClasses | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife("minutes");
  return getJsonOrNull<MediumClasses>(`/api/catalog/mediums/${seg(medium)}`);
}

export interface ClassSubjects {
  medium: Medium;
  classLevel: ClassLevel;
  subjects: { id: string; name: string; nativeName: string | null; slug: string; chapterCount: number; groups: ChapterGroup[] }[];
}

export async function getClassSubjects(medium: string, classSlug: string): Promise<ClassSubjects | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife("minutes");
  return getJsonOrNull<ClassSubjects>(`/api/catalog/mediums/${seg(medium)}/classes/${seg(classSlug)}`);
}

export interface SubjectDetail {
  id: string;
  name: string;
  nativeName: string | null;
  slug: string;
  medium: Medium;
  classLevel: ClassLevel;
  chapterCount: number;
  groups: ChapterGroup[];
}

export async function getSubject(medium: string, classSlug: string, subject: string): Promise<SubjectDetail | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife("minutes");
  const data = await getJsonOrNull<{ subject: SubjectDetail }>(
    `/api/catalog/mediums/${seg(medium)}/classes/${seg(classSlug)}/subjects/${seg(subject)}`
  );
  return data?.subject ?? null;
}

export interface NeighbourChapter {
  number: number;
  title: string;
  slug: string;
  partTitle: string | null;
}

export type Difficulty = "EASY" | "MEDIUM" | "HARD" | null;

/** Rich text is HTML, already sanitised by the backend (sanitizeHtml.ts). */
export interface QaItem {
  id: string;
  question: string;
  answer: string;
  difficulty: Difficulty;
  // Interactive HTML figure: only ever shown through <QuestionFigure> (sandboxed)
  figure?: Figure | null;
}

/** No correct answer here: practice checks via POST /api/catalog/questions/:id/check. */
export interface McqItem {
  id: string;
  question: string;
  options: string[];
  difficulty: Difficulty;
  figure?: Figure | null;
}

export interface ChapterContent {
  textbook: { qa: QaItem[]; mcq: McqItem[] };
  extra: { qa: QaItem[]; mcq: McqItem[] };
}

export interface ChapterPage {
  chapter: { id: string; number: number; title: string; slug: string; aboutHtml: string | null; part: { id: string; title: string } | null; updatedAt: string };
  content: ChapterContent;
  subject: { id: string; name: string; nativeName: string | null; slug: string };
  medium: Medium;
  classLevel: ClassLevel;
  videos: { id: string; youtubeId: string; format: "LANDSCAPE" | "SHORT"; title: string }[];
  /** This chapter's notes + whole-subject notes. */
  notes: { id: string; title: string; description: string | null; pricePaise: number; isFree: boolean; scope: "chapter" | "subject" }[];
  /** null on the first / last chapter → that button is disabled. */
  prev: NeighbourChapter | null;
  next: NeighbourChapter | null;
  position: { index: number; total: number };
}

export async function getChapter(medium: string, classSlug: string, subject: string, chapter: string): Promise<ChapterPage | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife("minutes");
  return getJsonOrNull<ChapterPage>(
    `/api/catalog/mediums/${seg(medium)}/classes/${seg(classSlug)}/subjects/${seg(subject)}/chapters/${seg(chapter)}`
  );
}

// Quizzes a guest can see on a chapter page (public list; the signed-in
// student's attempts are fetched in the browser).
export interface PublicQuiz {
  id: string;
  kind: "CHAPTER" | "CUSTOM";
  title: string;
  description: string | null;
  questions: number;
  secondsPerQuestion: number;
  passMark: number;
  coinsPerPass: number;
}

export async function getChapterQuizzes(chapterId: string): Promise<PublicQuiz[]> {
  "use cache";
  cacheTag("catalog");
  try {
    const { quizzes } = await getJson<{ quizzes: PublicQuiz[] }>(`/api/catalog/quizzes?chapterId=${seg(chapterId)}`);
    cacheLife("minutes");
    return quizzes;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

// ---- Notes (public store list; ownership is checked in the browser) --------

export interface StoreNote {
  id: string;
  title: string;
  description: string | null;
  pricePaise: number;
  isFree: boolean;
  place: {
    medium: { name: string; slug: string };
    classLevel: { name: string; slug: string };
    subject: { name: string; nativeName: string | null; slug: string };
    chapter: { number: number; title: string; slug: string } | null;
    href: string;
  } | null;
}

export async function getStoreNotes(): Promise<StoreNote[]> {
  "use cache";
  cacheTag("catalog");
  try {
    const { notes } = await getJson<{ notes: StoreNote[] }>("/api/notes");
    cacheLife("minutes");
    return notes;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

// ---- Home page rows ---------------------------------------------------------

export interface FeaturedVideo {
  id: string;
  youtubeId: string;
  format: "LANDSCAPE" | "SHORT";
  title: string;
  createdAt: string;
  chapter: { title: string; number: number; href: string };
  subject: { name: string; nativeName: string | null };
  classLevel: { name: string; slug: string };
}

export interface VideoPage {
  videos: FeaturedVideo[];
  total: number;
  page: number;
  totalPages: number;
  classes: { name: string; slug: string }[];
  // Once a medium and class are chosen: that class's subjects with videos
  // (missing from an older API)
  subjects?: { name: string; nativeName: string | null; slug: string }[];
}

export const EMPTY_VIDEO_PAGE: VideoPage = { videos: [], total: 0, page: 1, totalPages: 1, classes: [], subjects: [] };

// First page of /videos (all mediums and classes); the page filters further in the browser.
export async function getVideoPage(format: "LANDSCAPE" | "SHORT"): Promise<VideoPage> {
  "use cache";
  cacheTag("catalog");
  try {
    const page = await getJson<VideoPage>(`/api/catalog/videos?format=${format}`);
    cacheLife("minutes");
    return page;
  } catch {
    cacheLife("seconds");
    return EMPTY_VIDEO_PAGE;
  }
}

export async function getFeaturedVideos(): Promise<FeaturedVideo[]> {
  "use cache";
  cacheTag("catalog");
  try {
    const { videos } = await getJson<{ videos: FeaturedVideo[] }>("/api/catalog/videos/featured");
    cacheLife("minutes");
    return videos;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

export interface CatalogStats {
  classes: number;
  subjects: number;
  chapters: number;
  qa: number;
  mcq: number;
  videos: number;
}

// Totals for the About page (visible content only).
export async function getCatalogStats(): Promise<CatalogStats | null> {
  "use cache";
  cacheTag("catalog");
  try {
    const { stats } = await getJson<{ stats: CatalogStats }>("/api/catalog/stats");
    cacheLife("minutes");
    return stats;
  } catch {
    cacheLife("seconds");
    return null;
  }
}

export interface NewsLink {
  id: string;
  source: string;
  title: string;
  url: string;
  imageUrl?: string | null;
}

export async function getNews(): Promise<NewsLink[]> {
  "use cache";
  cacheTag("pages");
  try {
    const { items } = await getJson<{ items: NewsLink[] }>("/api/content/news");
    cacheLife("minutes");
    return items;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

export interface Banner {
  id: string;
  altText: string;
  imageUrl: string;
  imageSmallUrl: string;
  width: number;
  height: number;
  mobileImageUrl: string | null;
  mobileWidth: number | null;
  mobileHeight: number | null;
  link: string | null;
}

export async function getBanners(): Promise<Banner[]> {
  "use cache";
  cacheTag("pages");
  try {
    const { items } = await getJson<{ items: Banner[] }>("/api/content/banners");
    cacheLife("minutes");
    return items;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

// ---- Blog (Phase 14) ----
export interface BlogCard {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  coverAlt: string;
  publishedAt: string;
  readMinutes: number;
  category: { name: string; slug: string } | null;
}
export interface BlogList {
  posts: BlogCard[];
  total: number;
  page: number;
  totalPages: number;
  categories: { name: string; slug: string }[];
}
export interface BlogPost extends BlogCard {
  bodyHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
}

export const EMPTY_BLOG: BlogList = { posts: [], total: 0, page: 1, totalPages: 1, categories: [] };

export async function getBlogList(category: string | null, page: number): Promise<BlogList> {
  "use cache";
  cacheTag("blog");
  const q = new URLSearchParams({ page: String(page) });
  if (category) q.set("category", category);
  try {
    const data = await getJson<BlogList>(`/api/content/blog?${q}`);
    cacheLife("minutes");
    return data;
  } catch {
    cacheLife("seconds");
    return EMPTY_BLOG;
  }
}

export async function getBlogPost(slug: string): Promise<{ post: BlogPost; related: BlogCard[] } | null> {
  "use cache";
  cacheTag("blog");
  cacheLife("minutes");
  return getJsonOrNull<{ post: BlogPost; related: BlogCard[] }>(`/api/content/blog/${seg(slug)}`);
}

export async function getBlogSlugs(): Promise<{ slug: string; updatedAt: string }[]> {
  "use cache";
  cacheTag("blog");
  try {
    const { posts } = await getJson<{ posts: { slug: string; updatedAt: string }[] }>("/api/content/blog-slugs");
    cacheLife("minutes");
    return posts;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

// ---- Announcements (Phase 14): the "everyone" ones; students' own load in the browser ----
export interface Announcement {
  id: string;
  title: string;
  bodyHtml: string;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  link: string | null;
  linkLabel: string | null;
  createdAt: string;
}

export async function getAnnouncements(): Promise<Announcement[]> {
  "use cache";
  cacheTag("pages");
  try {
    const { items } = await getJson<{ items: Announcement[] }>("/api/content/announcements");
    cacheLife("minutes");
    return items;
  } catch {
    cacheLife("seconds");
    return [];
  }
}

// Reading the clock during prerender must be cached under Cache Components.
export async function getCurrentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

// ---- Ads Manager (1 Dec 2026) ----
// Enabled ads only, keyed "<slot>:DESKTOP|MOBILE". Rules: backend ads.service.ts.
export type PublicAd =
  | { kind: "ADSENSE"; width: number; height: number; adsense: { client: string; slot: string; format: string | null; fullWidth: boolean } }
  // `frame`: a path on the API (its ad document); the raw code never reaches the page
  | { kind: "CODE"; width: number; height: number; frame: string }
  | { kind: "IMAGE"; width: number; height: number; imageUrl: string; imageWidth: number | null; imageHeight: number | null; linkUrl: string | null; sponsorName: string | null }
  | { kind: "TEXT"; width: number; height: number; heading: string; description: string | null; linkUrl: string | null; sponsorName: string | null };

export async function getAds(): Promise<Record<string, PublicAd>> {
  "use cache";
  cacheTag("ads");
  try {
    const { ads } = await getJson<{ ads: Record<string, PublicAd> }>("/api/content/ads");
    cacheLife("minutes");
    return ads;
  } catch {
    // No ads beats a broken page
    cacheLife("seconds");
    return {};
  }
}

/** Home page "From our blog": posts the admin marked for the homepage. */
export async function getHomeBlog(): Promise<BlogCard[]> {
  "use cache";
  cacheTag("blog");
  try {
    const { posts } = await getJson<{ posts: BlogCard[] }>("/api/content/blog-home");
    cacheLife("minutes");
    return posts;
  } catch {
    cacheLife("seconds");
    return [];
  }
}
