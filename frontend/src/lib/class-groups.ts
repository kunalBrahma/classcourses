// The admin can mark an entry of the class list "not a class" (a collection of
// quotes, extra reading…). Those are never offered as a class: the site shows
// them in their own "More to Explore" section, below the classes.
export const MORE_TITLE = "More to Explore";

export const splitClasses = <T extends { isCollection?: boolean }>(list: T[]) => ({
  classes: list.filter((c) => !c.isCollection),
  collections: list.filter((c) => c.isCollection),
});
