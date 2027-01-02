// Pictures the admin uploads live in the public R2 bucket, at full size and with
// no cache time. The site's own image service (/_next/image) hands them out
// instead: resized for the screen, as WebP, cacheable, and over the connection the
// page already has (a second host cost the first picture about a second on phones).
//
// next.config.ts allows only these hosts; a picture from anywhere else (say, an ad)
// is used as it is. A new bucket address needs its host added here.
export const IMAGE_HOSTS = ["pub-74faff1304ff4f418cb18505e04f197d.r2.dev", "images.myclasscourse.in"];

// Must be widths and a quality next.config.ts allows (Next's default lists)
export const QUALITY = 75;
/** Full-width pictures: banners, a blog post's cover */
export const WIDE = [640, 750, 828, 1080, 1200, 1920];
/** Cards in a row or grid */
export const CARD = [384, 640, 828];

const canResize = (url: string) => {
  try {
    const u = new URL(url);
    // Animated GIFs would be passed through anyway
    return u.protocol === "https:" && IMAGE_HOSTS.includes(u.hostname) && u.pathname.startsWith("/images/") && !u.pathname.endsWith(".gif");
  } catch {
    return false;
  }
};

const at = (url: string, width: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=${QUALITY}`;

/** `src` and `srcSet` for an <img>; always pass `sizes` beside it. Never crops. */
export const picture = (url: string, widths: number[]): { src: string; srcSet?: string } =>
  canResize(url) ? { src: at(url, widths[widths.length - 1]), srcSet: widths.map((w) => `${at(url, w)} ${w}w`).join(", ") } : { src: url };
