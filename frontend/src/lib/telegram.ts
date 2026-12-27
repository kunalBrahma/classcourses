/** "@classcourse" for a public name; "" for an invite link, which has no name to show. */
export const telegramLabel = (url: string): string => {
  const name = /^https:\/\/t\.me\/([a-z]\w+)$/i.exec(url)?.[1];
  return name ? `@${name}` : "";
};
