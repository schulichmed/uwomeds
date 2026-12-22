/**
 * HTML for club cards and club pages, rendered on the server from the clubs database
 * (plan Task 5). Every value is escaped here.
 */
import { esc } from './escape';
import { href } from './paths';
import { detectNetwork, instagramHandle, networkIcon, NETWORK_LABEL } from './socials';
import { CATEGORIES_BY_SLUG, CATEGORY_LABEL, type ClubCategory } from '../data/club-categories';
import type { Club } from './types';

const CAMPUS_NAME = { london: 'London', windsor: 'Windsor' } as const;

export function categoriesOf(club: Club): ClubCategory[] {
  return club.categories ?? CATEGORIES_BY_SLUG[club.slug] ?? [];
}

function categoryBadge(club: Club): string {
  return categoriesOf(club)
    .map((cat) => `<span class="badge badge-category">${esc(CATEGORY_LABEL[cat])}</span>`)
    .join(' ');
}

export function campusBadges(club: Club): string {
  if (!club.campuses.length) return '<span class="badge badge-none">Campus not listed</span>';
  return club.campuses.map((c) => `<span class="badge badge-${c}">${CAMPUS_NAME[c]}</span>`).join(' ');
}

function paragraphs(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function clubCardHtml(club: Club): string {
  const summary = club.description.trim().split(/\n/)[0] ?? '';
  return `<li class="club-card" data-campuses="${esc(club.campuses.join(' '))}" data-categories="${esc(categoriesOf(club).join(' '))}" data-name="${esc(club.name.toLowerCase())}">
  <h2><a href="${href(`/clubs/${club.slug}/`)}">${esc(club.name)}</a></h2>
  <p class="badges">${campusBadges(club)} ${categoryBadge(club)}</p>
  ${summary ? `<p class="summary">${esc(summary.length > 140 ? `${summary.slice(0, 137)}...` : summary)}</p>` : ''}
</li>`;
}

export interface ClubPageOptions {
  /** The signed-in user edits this club (on its roster) or is a club admin. */
  isOwnExec: boolean;
  /** site_settings.instagram_embed_enabled */
  instagramEmbed: boolean;
}

/** An Instagram profile card. With `embed` (site_settings.instagram_embed_enabled), the
 *  account's recent posts load with the page (Noor, 2026-12-22), full width so they are
 *  readable. Used on club pages and the home page. */
export function instagramCardHtml(handle: string, embed: boolean): string {
  const panel = embed
    ? `<div id="ig-panel" class="ig-panel"><iframe src="https://www.instagram.com/${esc(handle)}/embed/" title="${esc(`Recent Instagram posts from @${handle}`)}" loading="lazy"></iframe></div>`
    : '';
  return `<div class="ig-card${panel ? ' ig-card-wide' : ''}">
  <div class="ig-head">${networkIcon('instagram')}<div><strong>@${esc(handle)}</strong><br><a href="https://www.instagram.com/${esc(handle)}/" rel="noopener">Open on Instagram</a></div></div>
  ${panel}
</div>`;
}

/** One icon link per club link, and an Instagram profile card that shows recent posts when
 *  the embed is switched on. */
function socialsHtml(club: Club, opts: ClubPageOptions): string {
  const links = club.links.filter(Boolean);
  if (!links.length) {
    return opts.isOwnExec
      ? `<section class="club-socials" aria-labelledby="socials-h"><h2 id="socials-h">Find us online</h2><p class="notice"><a href="${href(`/clubs/${club.slug}/edit/`)}">Add your club's socials</a></p></section>`
      : '';
  }
  const icons = links
    .map((url) => {
      const network = detectNetwork(url);
      return `<li><a class="social-link" href="${esc(url)}" rel="noopener" aria-label="${esc(`${club.name} on ${NETWORK_LABEL[network]}`)}">${networkIcon(network)}<span>${NETWORK_LABEL[network]}</span></a></li>`;
    })
    .join('');
  const handle = links.map(instagramHandle).find((h): h is string => !!h);
  const card = handle ? instagramCardHtml(handle, opts.instagramEmbed) : '';
  return `<section class="club-socials" aria-labelledby="socials-h"><h2 id="socials-h">Find us online</h2><ul class="social-list">${icons}</ul>${card}</section>`;
}

/** The exec team as a short list: "Name, Role" with the email underneath (Noor, 2026-12-21). */
function execsHtml(club: Club): string {
  if (!club.execs.length) return '';
  const items = club.execs
    .map((e) => {
      const email = e.showEmail && e.email ? `<br><a href="mailto:${esc(e.email)}">${esc(e.email)}</a>` : '';
      return `<li class="exec-line"><strong>${esc(e.name)}</strong>${e.role.trim() ? `, ${esc(e.role.trim())}` : ''}${email}</li>`;
    })
    .join('');
  return `<section aria-labelledby="execs-h"><h2 id="execs-h">Executive team</h2><ul class="exec-grid exec-list">${items}</ul></section>`;
}

/** The body of a club page: logo, description, socials, execs, announcements. */
export function clubPageHtml(club: Club & { announcements?: string; logoUrl?: string | null }, opts: ClubPageOptions): string {
  const editUrl = href(`/clubs/${club.slug}/edit/`);
  const nudge =
    opts.isOwnExec && !club.description.trim()
      ? `<div class="notice"><a href="${editUrl}">Add your club's description</a></div>`
      : '';
  const edit = opts.isOwnExec
    ? `<p class="button-row"><a class="button" href="${editUrl}">Edit this club</a> <a class="button secondary" href="${href(`/clubs/${club.slug}/dashboard/`)}">Club dashboard</a></p>`
    : '';
  const logo = club.logoUrl ? `<img class="club-logo" src="${esc(club.logoUrl)}" alt="${esc(club.name)} logo" width="120" height="120">` : '';
  const news = club.announcements?.trim()
    ? `<section class="club-announcements" aria-labelledby="news-h"><h2 id="news-h">Announcements</h2>${paragraphs(club.announcements)}</section>`
    : '';
  // Description and announcements on the left, the exec team beside them on the right
  // (stacked on phones); socials, with the wide Instagram card, run full width below.
  const execs = execsHtml(club);
  const main = `${club.description.trim() ? `<section class="club-description">${paragraphs(club.description)}</section>` : ''}${news}`;
  const body = execs
    ? `<div class="club-layout"><div class="club-main">${main}</div><aside class="club-aside">${execs}</aside></div>`
    : main;
  return `${logo}<p class="badges">${campusBadges(club)} ${categoryBadge(club)}</p>
${edit}${nudge}
${body}
${socialsHtml(club, opts)}`;
}
