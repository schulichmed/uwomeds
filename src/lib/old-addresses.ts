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
  'wp-login.php': '/login/',
  'wp-admin': '/login/',
};

/**
 * The club slug in an old club address (`/clubs_directory/<slug>/`), or null for the old
 * directory itself or anything that isn't a plain slug.
 */
export function oldClubSlug(rest: string | undefined): string | null {
  const slug = (rest ?? '').replace(/^\/+|\/+$/g, '').toLowerCase();
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? slug : null;
}
