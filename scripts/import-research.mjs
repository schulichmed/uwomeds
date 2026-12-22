/**
 * Purpose: load the current research opportunities sheet (plan Task 31) into the hosted
 *          database once, as approved listings. The IT Director runs it; the CSV and the SQL
 *          it prints hold researchers' contact details, so neither goes into git.
 * Usage:   node scripts/import-research.mjs research.csv > research.sql
 *          then paste research.sql into the Supabase SQL editor and run it.
 * Columns: matched loosely by header: title, description, time commitment, participation
 *          (in person / online / both), campus (London / Windsor / both), compensation
 *          (yes/no or details), link, contact name, contact email, deadline, additional info.
 * Rows with a deadline already passed are skipped. Problems are printed by row number only.
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/import-research.mjs <file.csv>'); process.exit(1); }

function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const [header, ...body] = parseCsv(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const key = (h) => h.toLowerCase().replace(/[^a-z]/g, '');
const find = (...words) => header.findIndex((h) => words.some((w) => key(h).includes(w)));
const col = {
  title: find('title', 'studyname'), description: find('description'), time: find('time'), participation: find('participation', 'nature'),
  campus: find('campus'), compensation: find('compensat', 'paid'), link: find('link', 'url'), name: find('contactname', 'name'),
  email: find('email'), deadline: find('deadline'), extra: find('additional', 'other'),
};
const q = (s) => (s === null || s === undefined || s === '' ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());
const get = (r, i) => (i >= 0 ? (r[i] ?? '').trim() : '');

const values = [];
body.forEach((r, n) => {
  const line = n + 2;
  const title = get(r, col.title); const description = get(r, col.description); const email = get(r, col.email).toLowerCase();
  if (!title || !description || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error(`row ${line}: missing title, description or a valid contact email; skipped`); return; }
  const p = get(r, col.participation).toLowerCase();
  const participation = /both|either|hybrid/.test(p) || (/person/.test(p) && /online|virtual/.test(p)) ? 'both' : /online|virtual|remote/.test(p) ? 'online' : 'in_person';
  const c = get(r, col.campus).toLowerCase();
  const campuses = participation === 'online' ? [] : [...(/london|both/.test(c) ? ['london'] : []), ...(/windsor|both/.test(c) ? ['windsor'] : [])];
  if (participation !== 'online' && !campuses.length) campuses.push('london');
  const comp = get(r, col.compensation);
  const compensated = !!comp && !/^(no|none|n\/a|unpaid)\b/i.test(comp);
  let deadline = get(r, col.deadline);
  const parsed = deadline ? new Date(deadline) : null;
  deadline = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : '';
  if (deadline && deadline < today) { console.error(`row ${line}: deadline passed; skipped`); return; }
  const link = /^https?:\/\/\S+$/i.test(get(r, col.link)) ? get(r, col.link) : '';
  values.push(`(${[q(title.slice(0, 300)), q(description.slice(0, 5000)), q(get(r, col.time).slice(0, 500)), q(participation),
    `'{${campuses.join(',')}}'::public.campus[]`, compensated, q(compensated && !/^yes$/i.test(comp) ? comp.slice(0, 500) : ''),
    q(link), q((get(r, col.name) || 'Research team').slice(0, 200)), q(email), deadline ? q(deadline) : 'null',
    q(get(r, col.extra).slice(0, 3000)), "'approved'", 'now()'].join(', ')})`);
});

if (!values.length) { console.error('No rows to load.'); process.exit(1); }
console.log(`-- ${values.length} research opportunities from the sheet, loaded as approved.
insert into public.research_opportunities (title, description, time_commitment, participation, campuses, compensated,
  compensation_details, link, contact_name, contact_email, deadline, additional_info, status, decided_at) values
  ${values.join(',\n  ')};`);
console.error(`${values.length} rows ready.`);
