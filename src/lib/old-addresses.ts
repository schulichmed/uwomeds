/**
 * Old WordPress addresses people may have saved or found in search results, and where they
 * go now. Taken from the old site's own sitemap (wp-sitemap.xml, read 2026-12-22).
 */

/** One-segment addresses, handled by src/pages/[slug].astro before it looks for a page. */
export const OLD_ADDRESSES: Record<string, string> = {
  'council-2': '/documents/',
  home: '/',
  register: '/login/',
  'room-booking-copy': '/',
  'hello-world': '/',
  'unpacking-our-design-and-development-process': '/',
  'wp-admin': '/login/',
};

/**
 * Old addresses that look like files. Astro's trailing-slash rule never routes these to
 * [slug].astro, so src/worker.ts redirects them before Astro runs.
 */
export const OLD_FILE_ADDRESSES: Record<string, string> = {
  '/wp-login.php': '/login/',
};

export function oldFileAddress(pathname: string): string | null {
  return Object.hasOwn(OLD_FILE_ADDRESSES, pathname) ? OLD_FILE_ADDRESSES[pathname] : null;
}

/**
 * The club slug in an old club address (`/clubs_directory/<slug>/`), or null for the old
 * directory itself or anything that isn't a plain slug.
 */
export function oldClubSlug(rest: string | undefined): string | null {
  const slug = (rest ?? '').replace(/^\/+|\/+$/g, '').toLowerCase();
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? slug : null;
}
