/**
 * Purpose: copy MedFriend (a checkout of schulichmed/medfriend) into the built site at
 *          dist/medfriend/, so it is part of uwomeds.com instead of an embed (plan Task 25).
 *          The MedFriend repo itself is never changed.
 * Usage:   node scripts/prepare-medfriend.mjs <medfriend-checkout> dist/medfriend [decks.json]
 *          (decks.json, optional: the list of decks with their SHA-256, for sync-medfriend-decks.mjs)
 * Copies:  everything except Anki decks (any .apkg), tools/, .github/ and dotfiles. Fails on
 *          any other file over Cloudflare Pages' 25 MiB limit.
 * Rewrites each .html page:
 *   - adds the uwomeds.com bar (logo and menu) at the top of the page;
 *   - links to schulichmed.github.io/preclerkship/ point to /medfriend/ (og:url and canonical
 *     to https://uwomeds.com/medfriend/);
 *   - Anki deck links point to /medfriend/<path>, which the gate serves from the R2 bucket
 *     medfriend-decks (plan Task 0B); their paths and SHA-256 are returned for the sync;
 *   - the Cloudflare Web Analytics beacon is removed (the site has no analytics);
 *   - progress syncs to the uwomeds.com account (public/medfriend-account.js) instead of
 *     Firebase, whose config is removed (plan Task 27);
 *   - the Report button posts to /api/medfriend/report/ (signed in, never names the reader)
 *     instead of MedFriend's public report Worker, and the presence counter, which pinged a
 *     Worker on a personal account, is removed, and the hub gets a "Download the source" link
 *     (plan Task 28).
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 25 * 1024 * 1024;
const OLD_ORIGIN = 'https://schulichmed.github.io/preclerkship/';
const PUBLIC_URL = 'https://uwomeds.com/medfriend/';

const MENU = [
  ['Council', '/council/'],
  ['Club Directory', '/clubs/'],
  ['Room Booking', '/room-booking/'],
  ['MedFriend', '/medfriend/'],
  ['Contact', '/contact/'],
];

export const SITE_BAR = `<nav class="uwomeds-bar" aria-label="uwomeds.com"><a class="uwomeds-bar-home" href="/"><img src="/hippo-logo.png" alt="Hippocratic Council" width="106" height="32"></a><ul>${MENU.map(
  ([label, url]) => `<li><a href="${url}"${label === 'MedFriend' ? ' aria-current="page"' : ''}>${label}</a></li>`,
).join('')}</ul></nav>`;
const BAR_CSS = '<link rel="stylesheet" href="/medfriend-bar.css">';
const ACCOUNT_JS = '<script src="/medfriend-account.js"></script>';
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
    // No analytics, and no presence counter.
    .replace(/<script[^>]*static\.cloudflareinsights\.com[^>]*><\/script>\s*/g, '')
    .replace(PRESENCE, '')
    // Reports go through the site, signed in.
    .replace(OLD_REPORT, `"report": "${REPORT_PATH}"`)
    // Decks are served by the gate from R2 at /medfriend/<path>.
    .replace(/(href=["'])([^"'#?]+\.apkg)(["'])/g, (_m, a, href, b) => {
      if (/^https?:/.test(href) || href.startsWith('/medfriend/')) return `${a}${href}${b}`;
      const target = href.startsWith('/') ? href.slice(1) : posix.normalize(posix.join(dir, href));
      return `${a}/medfriend/${target}${b}`;
    });
  // Progress syncs to the uwomeds.com account, not Firebase (plan Task 27): drop the Firebase
  // config and load the account storage before sync.js.
  out = out.replace(/(<script>\s*window\.PORTAL_SYNC_CFG\s*=\s*\{)\s*"firebase"\s*:\s*\{[^{}]*\}\s*,?\s*/, '$1');
  out = out.replace(/<script>\s*window\.PORTAL_SYNC_CFG\s*=/, `${ACCOUNT_JS}\n$&`);
  // The hub offers the source download (plan Task 28), served by the gate to signed-in readers.
  if (relPath === 'index.html' && out.includes('</footer>')) out = out.replace('</footer>', `${SOURCE_LINK}\n</footer>`);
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
  const [src, dest, manifest] = process.argv.slice(2);
  if (!src || !dest) {
    console.error('Usage: node scripts/prepare-medfriend.mjs <medfriend-checkout> <dest>');
    process.exit(2);
  }
  const { copied, decks } = prepareMedfriend(src, dest);
  if (manifest) writeFileSync(manifest, JSON.stringify(decks, null, 2));
  console.log(`MedFriend: copied ${copied} files to ${dest}; ${decks.length} Anki decks go to R2.`);
}
