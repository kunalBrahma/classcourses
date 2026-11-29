// The mock's round white header buttons (search, medium). 40 px circles inside
// a 44 px row: big enough for small fingers without crowding a 360 px phone.
// Header buttons are 40 px in pixels, not rem: with a large Android font size a
// rem size grew to 52 px and pushed the menu button off small screens.
export const headerIconButton =
  "grid size-[40px] shrink-0 place-items-center rounded-full bg-white text-brand-ink shadow-[0_3px_8px_rgb(0_0_0/0.18)] transition hover:scale-105 active:scale-95 dark:bg-white/10 dark:text-brand-cream";
