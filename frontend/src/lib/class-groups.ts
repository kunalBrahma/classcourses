// "Choose your class" shows Class 1 to Class 12 only, whatever the admin adds
// (owner's rule, 27 Dec 2026). Every other entry of the class list (a collection
// of quotes, extra reading…) goes to "More to Explore", below the classes.
export const MORE_TITLE = "More to Explore";

// By link part, so a renamed class stays; by name, in case its link was changed.
// ("মহৎ লোকৰ বাণী" has the automatic link class-13, so the number is checked.)
const isStandardClass = (c: { slug: string; name: string }) => /^class-([1-9]|1[0-2])$/.test(c.slug) || /^class\s+([1-9]|1[0-2])$/i.test(c.name.trim());

export const splitClasses = <T extends { slug: string; name: string; isCollection?: boolean }>(list: T[]) => {
  const isClass = (c: T) => !c.isCollection && isStandardClass(c);
  return { classes: list.filter(isClass), collections: list.filter((c) => !isClass(c)) };
};
