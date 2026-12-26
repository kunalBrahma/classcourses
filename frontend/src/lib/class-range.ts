import { splitClasses } from "@/lib/class-groups";
import { getMediumClasses, getMediums } from "@/lib/server-api";

// Grade-like classes: a number in the name ("Class 5", "BA 1st Year", "শ্ৰেণী ৫",
// any script's digits) or a pre-school name. Admin-made collections in the class
// list (e.g. "মহৎ লোকৰ বাণী") are not grades and must not end the range.
const isGrade = (name: string) => /\p{Nd}/u.test(name) || /^(nursery|pre-?k|pre-?school|lkg|ukg|kg)\b/i.test(name.trim());

// The first and last class any medium lists ("Class 1", "Class 12"). Each
// medium's list is already in class order; merging keeps that order. Only
// grade-like classes count, unless there are none.
export async function classBounds(): Promise<{ first: string; last: string } | null> {
  const lists = (await Promise.all((await getMediums()).map((m) => getMediumClasses(m.slug).catch(() => null))))
    .map((m) => splitClasses(m?.classes ?? []).classes.map((c) => c.name))
    .filter((l) => l.length);
  const merged: string[] = [];
  for (const list of lists) {
    let at = -1;
    for (const name of list) {
      const found = merged.indexOf(name);
      if (found >= 0) at = found;
      else merged.splice(++at, 0, name);
    }
  }
  const grades = merged.filter(isGrade);
  const list = grades.length ? grades : merged;
  return list.length ? { first: list[0], last: list[list.length - 1] } : null;
}

// "from Class 1 to 12" (home page about box); "Class" is said once when both have it.
export async function classRange() {
  const b = await classBounds();
  if (!b) return "";
  if (b.first === b.last) return `in ${b.first}`;
  const shared = /^class\s+/i;
  return `from ${b.first} to ${shared.test(b.first) && shared.test(b.last) ? b.last.replace(shared, "") : b.last}`;
}
