// The site's ad slots (client's Ads Manager request, 1 Dec 2026). Fixed in code:
// the site has a place for each; the admin only fills them. Copies of this list
// live in admin/src/lib/ad-slots.ts and frontend/src/lib/ad-slots.ts — keep all
// three identical.

export type AdDevice = "DESKTOP" | "MOBILE";

export interface AdSize {
  width: number;
  height: number;
}

export interface AdSlotDef {
  key: string;
  // The number the client uses for it (1–12)
  number: number;
  category: "Every page" | "Home" | "Class & Subject" | "Chapter" | "Blog" | "News" | "Mobile";
  label: string;
  where: string;
  // null = this slot has no version for that device
  desktop: AdSize | null;
  mobile: AdSize | null;
}

const s = (width: number, height: number): AdSize => ({ width, height });

export const AD_SLOTS: AdSlotDef[] = [
  { key: "header_below", number: 1, category: "Every page", label: "Below the header", where: "Every page, under the top bar", desktop: s(970, 90), mobile: s(320, 50) },
  { key: "footer_above", number: 11, category: "Every page", label: "Above the footer", where: "Every page, before the footer", desktop: s(970, 90), mobile: s(320, 50) },
  { key: "home_between", number: 2, category: "Home", label: "Between home sections", where: "Home page, between the sections", desktop: s(728, 90), mobile: s(320, 100) },
  { key: "class_title", number: 3, category: "Class & Subject", label: "Class page, under the title", where: "Every class page", desktop: s(728, 90), mobile: s(320, 100) },
  { key: "subject_title", number: 4, category: "Class & Subject", label: "Subject page, under the title", where: "Every subject page", desktop: s(728, 90), mobile: s(320, 100) },
  { key: "subject_cards", number: 4, category: "Class & Subject", label: "Between chapter cards", where: "Subject page, after every 6 chapters", desktop: s(300, 250), mobile: s(300, 250) },
  { key: "chapter_title", number: 5, category: "Chapter", label: "Chapter page, under the title", where: "Every chapter page", desktop: s(728, 90), mobile: s(320, 100) },
  { key: "qa_every10", number: 6, category: "Chapter", label: "Between questions", where: "Chapter page, after every 10 questions (Q&A and MCQs)", desktop: s(336, 280), mobile: s(300, 250) },
  { key: "chapter_sections", number: 7, category: "Chapter", label: "Between chapter sections", where: "Chapter page, between Textbook / Extra / MCQ sections", desktop: s(728, 90), mobile: s(320, 100) },
  { key: "blog_list", number: 8, category: "Blog", label: "Between blog cards", where: "Blog page, after every 6 posts", desktop: s(300, 250), mobile: s(300, 250) },
  { key: "blog_below_cover", number: 9, category: "Blog", label: "Blog post, under the photo", where: "Every blog post, under its photo", desktop: s(728, 90), mobile: s(320, 100) },
  { key: "blog_in_article", number: 9, category: "Blog", label: "Blog post, middle of the article", where: "Every blog post, halfway through the text", desktop: s(336, 280), mobile: s(300, 250) },
  { key: "news_cards", number: 10, category: "News", label: "Between news cards", where: "News page, after every 6 cards", desktop: s(300, 250), mobile: s(300, 250) },
  { key: "mobile_sticky", number: 12, category: "Mobile", label: "Sticky bar at the bottom", where: "Phones only, fixed to the bottom of the screen", desktop: null, mobile: s(320, 50) },
];

export const AD_SLOT_KEYS = AD_SLOTS.map((x) => x.key);
export const adSlot = (key: string) => AD_SLOTS.find((x) => x.key === key) ?? null;
export const slotSize = (key: string, device: AdDevice): AdSize | null => {
  const slot = adSlot(key);
  return slot ? (device === "DESKTOP" ? slot.desktop : slot.mobile) : null;
};
