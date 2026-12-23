/** /sitemap.xml (and robots.txt's pointer to it): the public pages search engines may list.
 *  Admin, sign-in, API and MedFriend pages are left out; MedFriend is behind Western sign-in. */
import { SITE_MENU } from '../data/site-menu.mjs';
import { COUNCIL_MAILBOXES } from '../data/council-mailboxes';
import { esc } from './escape';

/** Site pages that are not in the menu. */
const EXTRA = ['/', '/help/', '/privacy/', '/terms/', '/report-a-problem/'];
/** Never listed, even if a menu entry points there. */
const PRIVATE = /^\/(admin|api|login|logout|edit|medfriend|guide)(\/|$)/;

/** Every internal path in the menu, plus the extras, each once, in a stable order. */
export function staticPaths(): string[] {
  const menu = SITE_MENU.flatMap((g) => [g.url, ...(g.items ?? []).map((i) => i.url)]).filter(
    (u): u is string => typeof u === 'string' && u.startsWith('/'),
  );
  return [...new Set([...EXTRA, ...menu])].filter((p) => !PRIVATE.test(p));
}

export function sitemapPaths(clubSlugs: string[]): string[] {
  const council = COUNCIL_MAILBOXES.map((m) => `/council/${m.slug}/`);
  const clubs = [...new Set(clubSlugs)].sort().map((s) => `/clubs/${encodeURIComponent(s)}/`);
  return [...new Set([...staticPaths(), ...council, ...clubs])];
}

export function sitemapXml(origin: string, paths: string[]): string {
  const base = origin.replace(/\/$/, '');
  const urls = paths.map((p) => `  <url><loc>${esc(base + p)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
