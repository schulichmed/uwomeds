/**
 * Purpose: copy MedFriend (a checkout of schulichmed/medfriend) into the built site at
 *          dist/medfriend/, so it is part of uwomeds.com instead of an embed (plan Task 25).
 *          schulichmed/medfriend itself is never changed.
 * Usage:   node scripts/prepare-medfriend.mjs <medfriend-checkout> dist/medfriend
 * Copies:  everything except Anki decks (any .apkg), tools/, .github/ and dotfiles. Fails on
 *          any other file over Cloudflare Pages' 25 MiB limit.
 * Rewrites each .html page:
 *   - adds the uwomeds.com bar (logo and the site header's menu, src/data/site-menu.mjs) at the
 *     top of the page;
 *   - links to schulichmed.github.io/preclerkship/ point to /medfriend/ (og:url and canonical
 *     to https://uwomeds.com/medfriend/);
 *   - Anki deck links point to /medfriend/<path>.apkg, which the gate serves from the
 *     medfriend-decks R2 bucket (plan Task 0B; the MedFriend repo's "Source zip and decks"
 *     workflow uploads them); their paths and SHA-256 are returned for checking;
 *   - the Cloudflare Web Analytics beacon is removed (the site has no analytics);
 *   - progress syncs to the uwomeds.com account (public/medfriend-account.js) instead of
 *     Firebase, whose config is removed (plan Task 27);
 *   - the Report button posts to /api/medfriend/report/ (signed in, never names the reader)
 *     instead of MedFriend's public report Worker, the presence counter, which pinged a Worker
 *     on a personal account, is replaced by public/medfriend-presence.js, which counts through
 *     /api/medfriend/presence/, and the hub gets a "Download the source" link (plan Task 28).
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEARCH_LINK, SITE_MENU } from '../src/data/site-menu.mjs';
import { iconSvg } from '../src/data/icon-paths.mjs';

const MAX_BYTES = 25 * 1024 * 1024;
const OLD_ORIGIN = 'https://schulichmed.github.io/preclerkship/';
const PUBLIC_URL = 'https://uwomeds.com/medfriend/';

// The same menu as the site header (src/data/site-menu.mjs), drawn with the same dropdowns,
// icons and search icon. MedFriend is the current section on every MedFriend page.
const SECTION_IDS = ['council', 'resources', 'involvement', 'medfriend'];
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const glyph = (name, size) => (name ? `<span class="uwomeds-bar-icon">${iconSvg(name, size)}</span>` : '');

function menuItem(group) {
  const id = SECTION_IDS.find((s) => s === group.label.toLowerCase());
  const attrs = `${id ? ` data-section="${id}"` : ''}${id === 'medfriend' ? ' data-current' : ''}`;
  if (!group.items) {
    const current = id === 'medfriend' ? ' aria-current="page"' : '';
    return `<li${attrs}><a class="uwomeds-bar-top" href="${esc(group.url ?? '/')}"${current}>${glyph(group.icon, 18)}${esc(group.label)}</a></li>`;
  }
  const items = group.items.map((i) => `<li><a href="${esc(i.url)}">${glyph(i.icon, 16)}${esc(i.label)}</a></li>`).join('');
  return `<li${attrs}><details><summary>${glyph(group.icon, 18)}${esc(group.label)}</summary><ul class="uwomeds-bar-sub">${items}</ul></details></li>`;
}

const SEARCH_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

export const SITE_BAR = `<header class="uwomeds-bar"><a class="uwomeds-bar-home" href="/"><img src="/hippo-logo.png" alt="Hippocratic Council" width="142" height="43"></a><button type="button" class="uwomeds-bar-toggle" aria-expanded="false" aria-controls="uwomeds-bar-nav">Menu</button><nav id="uwomeds-bar-nav" class="uwomeds-bar-nav" aria-label="uwomeds.com"><ul class="uwomeds-bar-menu">${SITE_MENU.map(menuItem).join('')}</ul><a class="uwomeds-bar-search" href="${esc(SEARCH_LINK.url)}" aria-label="${esc(SEARCH_LINK.label)}" title="${esc(SEARCH_LINK.label)}">${SEARCH_ICON}</a></nav></header>`;
// Each site file carries a hash of its content, so a new deploy never runs against a copy
// the browser kept from the last one (the site serves them with a 4-hour cache).
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
export const versioned = (name) =>
  `/${name}?v=${createHash('sha256').update(readFileSync(join(PUBLIC_DIR, name))).digest('hex').slice(0, 8)}`;
const BAR_CSS = `<link rel="stylesheet" href="${versioned('medfriend-bar.css')}">\n<script src="${versioned('medfriend-bar.js')}" defer></script>`;
const ACCOUNT_JS = `<script src="${versioned('medfriend-account.js')}"></script>`;
const PRESENCE_JS = `<script src="${versioned('medfriend-presence.js')}" defer></script>\n`;
const OLD_REPORT = /"report":\s*"https:\/\/preclerkship-report\.[a-z0-9-]+\.workers\.dev\/?"/g;
export const REPORT_PATH = '/api/medfriend/report/';
export const SOURCE_LINK =
  '<p class="uwomeds-source"><a href="/medfriend/source.zip" download>Download the source</a> (code and content, without the Anki decks).</p>';
const PRESENCE = /<script>(?:(?!<\/script>)[\s\S])*preclerkship-presence\.[a-z0-9-]+\.workers\.dev(?:(?!<\/script>)[\s\S])*<\/script>\s*/g;

function skip(rel) {
  const parts = rel.split('/');
  return (
    rel.endsWith('.apkg') ||
    parts[0] === 'tools' ||
    parts[0] === '.github' ||
    parts.some((p) => p.startsWith('.'))
  );
}

/**
 * Pages MedFriend frames inside its own pages: every animation, in the lecture notes
 * (pom2/guides/s/) and on the Imaging page (pom2/xray/anim/). MedFriend marks each one with
 * data-embed on its <body>, so an animation kept in a new folder is covered too.
 */
export const isEmbed = (relPath, html = '') =>
  /^pom2\/(guides\/s|xray\/anim)\//.test(relPath) || /<body\b[^>]*\sdata-embed\b/.test(html);

/** Rewrite one MedFriend HTML page (relPath is its path inside MedFriend, with /). */

export function rewriteHtml(html, relPath) {
  const dir = posix.dirname(relPath);
  let out = html
    // Absolute links to the meta tags that must stay absolute.
    .replace(/(<meta\s+property="og:(?:url|image)"\s+content=")https:\/\/schulichmed\.github\.io\/preclerkship\//g, `$1${PUBLIC_URL}`)
    .replace(/(<link\s+rel="canonical"\s+href=")https:\/\/schulichmed\.github\.io\/preclerkship\//g, `$1${PUBLIC_URL}`)
    // Everything else becomes a site path.
    .split(OLD_ORIGIN)
    .join('/medfriend/')
    // No MedFriend analytics beacon, and the counter goes through the site.
    .replace(/<script[^>]*static\.cloudflareinsights\.com[^>]*><\/script>\s*/g, '')
    .replace(PRESENCE, () => PRESENCE_JS)
    // Reports go through the site, signed in.
    .replace(OLD_REPORT, `"report": "${REPORT_PATH}"`)
    // Decks are served from the R2 bucket, behind the gate, at their path in the repo.
    .replace(/(href=["'])([^"'#?]+\.apkg)(["'])/g, (_m, a, href, b) => {
      if (/^https?:/.test(href)) return `${a}${href}${b}`;
      const target = href.startsWith('/medfriend/') ? href.slice('/medfriend/'.length) : posix.normalize(posix.join(dir, href));
      return `${a}/medfriend/${target}${b}`;
    });
  // Progress syncs to the uwomeds.com account, not Firebase (plan Task 27): drop the Firebase
  // config and load the account storage before sync.js.
  out = out.replace(/(<script>\s*window\.PORTAL_SYNC_CFG\s*=\s*\{)\s*"firebase"\s*:\s*\{[^{}]*\}\s*,?\s*/, '$1');
  out = out.replace(/<script>\s*window\.PORTAL_SYNC_CFG\s*=/, `${ACCOUNT_JS}\n$&`);
  // The hub offers the source download (plan Task 28), served by the gate to signed-in readers.
  if (relPath === 'index.html' && out.includes('</footer>')) out = out.replace('</footer>', `${SOURCE_LINK}\n</footer>`);
  // An animation shown inside another page is a frame, not a page: no bar.
  if (isEmbed(relPath, html)) return out;
  out = out.includes('</head>') ? out.replace('</head>', `${BAR_CSS}\n</head>`) : out;
  out = out.replace(/<body([^>]*)>/, `<body$1>\n${SITE_BAR}`);
  return out;
}

export function prepareMedfriend(src, dest) {
  const decks = [];
  let copied = 0;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const abs = join(dir, name);
      const rel = relative(src, abs).split(sep).join('/');
      const st = statSync(abs);
      if (st.isDirectory()) {
        if (!skip(`${rel}/`)) walk(abs);
        continue;
      }
      if (rel.endsWith('.apkg')) {
        decks.push({ path: rel, sha256: createHash('sha256').update(readFileSync(abs)).digest('hex') });
        continue;
      }
      if (skip(rel)) continue;
      if (st.size > MAX_BYTES) throw new Error(`file over 25 MiB: ${rel}`);
      const out = join(dest, rel);
      mkdirSync(dirname(out), { recursive: true });
      if (rel.endsWith('.html')) writeFileSync(out, rewriteHtml(readFileSync(abs, 'utf8'), rel));
      else copyFileSync(abs, out);
      copied++;
    }
  };
  walk(src);
  return { copied, decks };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [src, dest] = process.argv.slice(2);
  if (!src || !dest) {
    console.error('Usage: node scripts/prepare-medfriend.mjs <medfriend-checkout> <dest>');
    process.exit(2);
  }
  const { copied, decks } = prepareMedfriend(src, dest);
  console.log(`MedFriend: copied ${copied} files to ${dest}; ${decks.length} Anki decks are served from R2.`);
}
