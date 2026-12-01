// Ad slot 9b: split stored article HTML into two halves at the top-level block
// (paragraph, heading, list, figure…) whose end is nearest the middle, so an ad
// can sit halfway through the text. Never splits inside an element. Returns
// null for a body too short to split (fewer than 4 top-level blocks).
const VOID = new Set(["br", "img", "hr", "wbr", "source", "col", "area", "input", "meta", "link"]);

export function splitHtmlInHalf(html: string): [string, string] | null {
  const ends: number[] = [];
  let depth = 0;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g)) {
    const tag = m[2].toLowerCase();
    if (VOID.has(tag) || m[3] === "/") {
      if (depth === 0) ends.push(m.index! + m[0].length);
      continue;
    }
    depth += m[1] ? -1 : 1;
    if (depth < 0) return null; // broken markup: leave it alone
    if (depth === 0 && m[1]) ends.push(m.index! + m[0].length);
  }
  if (ends.length < 4) return null;
  const mid = html.length / 2;
  const cut = ends.slice(0, -1).reduce((best, e) => (Math.abs(e - mid) < Math.abs(best - mid) ? e : best), ends[0]);
  return [html.slice(0, cut), html.slice(cut)];
}
