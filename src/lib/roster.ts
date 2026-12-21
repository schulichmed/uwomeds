/**
 * The exec spreadsheet (plan Task 7). The Community Relations Director exports it from Excel
 * or Google Sheets as CSV, with the columns club, name, email, role (any order). The plan's
 * names exec_name and exec_email work too. Being on it is what lets an exec edit their club.
 */
import { isAllowedEmail, normaliseEmail } from './email-domain';

export interface RosterClub {
  id: string;
  name: string;
  slug: string;
}

export interface RosterRow {
  clubId: string;
  clubName: string;
  name: string;
  email: string;
  role: string;
}

export interface RosterError {
  line: number;
  message: string;
}

const COLUMN_NAMES: Record<'club' | 'name' | 'email' | 'role', string[]> = {
  club: ['club', 'club name'],
  name: ['name', 'exec_name', 'exec name'],
  email: ['email', 'exec_email', 'exec email'],
  role: ['role', 'role_title', 'position'],
};

/** Split CSV text into records, honouring "quoted, fields" and doubled quotes. Keeps each
 *  record's line number in the file. */
export function splitCsv(text: string): { line: number; fields: string[] }[] {
  const records: { line: number; fields: string[] }[] = [];
  let field = '';
  let record: string[] = [];
  let quoted = false;
  let line = 1;
  let start = 1;
  const push = () => {
    record.push(field);
    if (record.some((f) => f.trim())) records.push({ line: start, fields: record });
    record = [];
    field = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else {
        if (ch === '\n') line++;
        field += ch;
      }
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      record.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      push();
      line++;
      start = line;
    } else field += ch;
  }
  if (field || record.length) push();
  return records;
}

export function parseRoster(
  csv: string,
  clubs: RosterClub[],
  allowed: string[] = [],
): { rows: RosterRow[]; errors: RosterError[] } {
  const records = splitCsv(csv.replace(/^\uFEFF/, ''));
  if (!records.length) return { rows: [], errors: [{ line: 1, message: 'Line 1: the file is empty' }] };

  const header = records[0].fields.map((h) => h.trim().toLowerCase());
  const col = Object.fromEntries(
    Object.entries(COLUMN_NAMES).map(([key, names]) => [key, header.findIndex((h) => names.includes(h))]),
  ) as Record<keyof typeof COLUMN_NAMES, number>;
  const missing = (['club', 'name', 'email'] as const).filter((k) => col[k] < 0);
  if (missing.length) {
    return {
      rows: [],
      errors: [{ line: records[0].line, message: `Line ${records[0].line}: the first line must name the columns club, name, email and role` }],
    };
  }

  const byKey = new Map<string, RosterClub>();
  clubs.forEach((c) => {
    byKey.set(c.slug.toLowerCase(), c);
    byKey.set(c.name.trim().toLowerCase(), c);
  });
  const extra = new Set(allowed.map(normaliseEmail));

  const rows: RosterRow[] = [];
  const errors: RosterError[] = [];
  const seen = new Set<string>();
  for (const { line, fields } of records.slice(1)) {
    const get = (k: keyof typeof COLUMN_NAMES) => (col[k] >= 0 ? (fields[col[k]] ?? '').trim() : '');
    const clubName = get('club');
    const club = byKey.get(clubName.toLowerCase());
    const email = normaliseEmail(get('email'));
    const name = get('name');
    let ok = true;
    if (!club) {
      errors.push({ line, message: `Line ${line}: club '${clubName}' not found` });
      ok = false;
    }
    if (!isAllowedEmail(email) && !extra.has(email)) {
      errors.push({ line, message: `Line ${line}: email must be a Western address (@uwo.ca or @meds.uwo.ca)` });
      ok = false;
    }
    if (!name) {
      errors.push({ line, message: `Line ${line}: name is missing` });
      ok = false;
    }
    if (club && ok) {
      const key = `${club.id} ${email}`;
      if (seen.has(key)) {
        errors.push({ line, message: `Line ${line}: duplicate exec for this club` });
        continue;
      }
      seen.add(key);
      rows.push({ clubId: club.id, clubName: club.name, name, email, role: get('role') });
    }
  }
  if (!rows.length && !errors.length) errors.push({ line: 2, message: 'Line 2: the file has a header but no exec rows' });
  return { rows, errors };
}

/** What applying `next` would change, counted by club and email. */
export function rosterDiff(
  current: { clubId: string; email: string }[],
  next: { clubId: string; email: string }[],
): { added: number; removed: number; unchanged: number } {
  const key = (r: { clubId: string; email: string }) => `${r.clubId} ${r.email}`;
  const before = new Set(current.map(key));
  const after = new Set(next.map(key));
  let unchanged = 0;
  after.forEach((k) => {
    if (before.has(k)) unchanged++;
  });
  return { added: after.size - unchanged, removed: before.size - unchanged, unchanged };
}

/** A URL-safe slug for a new club's address. */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}
