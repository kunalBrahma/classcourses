import { LibraryIcon } from "lucide-react";
import { BookIcon } from "@/components/kit/class-tile";
import { RowCard } from "@/components/kit/row-card";
import { SectionTitle } from "@/components/kit/section-title";
import { catalogHref } from "@/lib/catalog";
import { MORE_TITLE } from "@/lib/class-groups";

// Collections that aren't classes ("মহৎ লোকৰ বাণী"), below the class tiles.
// Nothing at all when there are none.
export function MoreToExplore({ medium, items }: { medium: string; items: { id: string; name: string; nativeName: string | null; slug: string }[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-7" aria-label={MORE_TITLE}>
      <SectionTitle icon={LibraryIcon}>{MORE_TITLE}</SectionTitle>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c, i) => (
          <li key={c.id}>
            <RowCard href={catalogHref(medium, c.slug)} title={c.name} nativeTitle={c.nativeName} leading={<BookIcon index={12 + i} className="size-8 shrink-0" />} />
          </li>
        ))}
      </ul>
    </section>
  );
}
