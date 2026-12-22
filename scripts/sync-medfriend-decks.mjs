/**
 * Purpose: put MedFriend's Anki decks in the R2 bucket medfriend-decks, where the gate
 *          (src/lib/medfriend.ts, binding MEDFRIEND_DECKS) serves them at /medfriend/<path>
 *          to signed-in readers.
 * Usage:   node scripts/sync-medfriend-decks.mjs <medfriend-checkout> <decks.json>
 *          (decks.json is written by prepare-medfriend.mjs)
 * Needs:   CLOUDFLARE_API_TOKEN (can edit R2) and CLOUDFLARE_ACCOUNT_ID in the environment.
 * Only decks whose SHA-256 changed are uploaded; the last uploaded hashes are kept in the
 * bucket as _decks-manifest.json. Without the credentials or the bucket it warns and exits 0,
 * so a missing bucket never blocks a deploy. Run by .github/workflows/deploy.yml on main.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUCKET = 'medfriend-decks';
const MANIFEST_KEY = '_decks-manifest.json';

/** Decks to upload: those not in `known` with the same hash. */
export function changedDecks(decks, known) {
  return decks.filter((d) => known[d.path] !== d.sha256);
}

function wrangler(args) {
  return spawnSync('pnpm', ['exec', 'wrangler', ...args], { encoding: 'utf8', shell: process.platform === 'win32' });
}

function main() {
  const [src, listFile] = process.argv.slice(2);
  if (!src || !listFile) {
    console.error('Usage: node scripts/sync-medfriend-decks.mjs <medfriend-checkout> <decks.json>');
    process.exit(2);
  }
  if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID) {
    console.log('::warning::Deck sync skipped: no Cloudflare credentials.');
    return;
  }
  const decks = JSON.parse(readFileSync(listFile, 'utf8'));
  const tmp = mkdtempSync(join(tmpdir(), 'decks-'));
  const manifestFile = join(tmp, MANIFEST_KEY);
  let known = {};
  const got = wrangler(['r2', 'object', 'get', `${BUCKET}/${MANIFEST_KEY}`, '--file', manifestFile, '--remote']);
  if (got.status === 0 && existsSync(manifestFile)) {
    try { known = JSON.parse(readFileSync(manifestFile, 'utf8')); } catch { known = {}; }
  } else if (/bucket.*(not exist|not found)|10006/i.test(`${got.stdout}${got.stderr}`)) {
    console.log(`::warning::Deck sync skipped: the R2 bucket ${BUCKET} does not exist yet.`);
    return;
  }
  const todo = changedDecks(decks, known);
  let failed = 0;
  for (const d of todo) {
    const r = wrangler(['r2', 'object', 'put', `${BUCKET}/${d.path}`, '--file', join(src, d.path), '--content-type', 'application/octet-stream', '--remote']);
    if (r.status === 0) {
      known[d.path] = d.sha256;
      console.log(`uploaded ${d.path}`);
    } else {
      failed++;
      console.log(`::warning::Could not upload ${d.path}: ${(r.stderr || r.stdout).trim().split('\n').pop()}`);
    }
  }
  // Keep only decks that still exist, then record what the bucket now holds.
  const current = new Set(decks.map((d) => d.path));
  for (const k of Object.keys(known)) if (!current.has(k)) delete known[k];
  if (todo.length) {
    writeFileSync(manifestFile, JSON.stringify(known, null, 2));
    wrangler(['r2', 'object', 'put', `${BUCKET}/${MANIFEST_KEY}`, '--file', manifestFile, '--content-type', 'application/json', '--remote']);
  }
  console.log(`MedFriend decks: ${decks.length} total, ${todo.length - failed} uploaded, ${decks.length - todo.length} unchanged, ${failed} failed.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
