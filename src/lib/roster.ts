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

/* ------------------------------------------------------------------------------------------
 * The council's own sheet (Noor, 2026-12-21): one row per club, with the columns
 *   Club Name | Club Type | Campus (B, W or L) | 2026/27 Execs (name, email, campus) |
 *   Primary Exec Contact for editing webpage
 * Only the primary contact can edit the club's page; every exec in the execs column is
 * listed on it. The execs cell holds one exec per line (or separated by ";"), each as
 * "name, email, campus". A row with a blank club name continues the club above it, and a
 * club on several rows is merged. Club Type and Campus, when filled in, update the club.
 * ---------------------------------------------------------------------------------------- */

export interface SheetExec {
  name: string;
  email: string;
}

export interface SheetClub {
  clubId: string;
  clubName: string;
  campuses: ('london' | 'windsor')[] | null;
  categories: string[] | null;
  execs: SheetExec[];
  editors: SheetExec[];
}

export interface SheetResult {
  clubs: SheetClub[];
  errors: RosterError[];
  /** Clubs with no primary contact: nobody can edit them until one is added. */
  noEditor: string[];
}

/** Lowercase letters and digits only, so "Women’s Health" matches "Women's Health". */
export const looseKey = (s: string): string =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');

const findCol = (header: string[], test: (h: string) => boolean) => header.findIndex(test);

/** Is this the council's sheet layout (rather than club, name, email, role)? */
export function isSheetLayout(csv: string): boolean {
  const first = splitCsv(csv.replace(/^\uFEFF/, ''))[0];
  if (!first) return false;
  const header = first.fields.map((h) => h.trim().toLowerCase());
  return header.some((h) => h.includes('exec') && !h.includes('primary')) && header.some((h) => h.includes('primary'));
}

const EMAIL_IN = /[^\s,;<>()"']+@[^\s,;<>()"']+/;
const CAMPUS_WORD: Record<string, 'london' | 'windsor' | 'both'> = {
  l: 'london', london: 'london', w: 'windsor', windsor: 'windsor', b: 'both', both: 'both',
};

/** "Name, email, campus" entries from one cell; one per line or separated by ";". */
function splitPeople(cell: string): { name: string; email: string; raw: string }[] {
  return cell
    .split(/\r?\n|;/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((raw) => {
      const email = normaliseEmail(EMAIL_IN.exec(raw)?.[0] ?? '');
      const parts = raw
        .replace(EMAIL_IN, ' ')
        .split(/,|\t|\s-\s|\|/)
        .map((p) => p.replace(/[()<>]/g, ' ').trim())
        .filter((p) => p && !(p.toLowerCase() in CAMPUS_WORD));
      return { name: parts.join(' ').replace(/\s+/g, ' ').trim(), email, raw };
    });
}

export function parseSheet(
  csv: string,
  clubs: RosterClub[],
  categories: readonly { id: string; label: string }[],
  allowed: string[] = [],
): SheetResult {
  const records = splitCsv(csv.replace(/^\uFEFF/, ''));
  const errors: RosterError[] = [];
  if (!records.length) return { clubs: [], errors: [{ line: 1, message: 'Line 1: the file is empty' }], noEditor: [] };
  const header = records[0].fields.map((h) => h.trim().toLowerCase().replace(/\s+/g, ' '));
  const col = {
    club: findCol(header, (h) => h.startsWith('club') && h.includes('name')),
    type: findCol(header, (h) => h.includes('type')),
    campus: findCol(header, (h) => h.startsWith('campus')),
    execs: findCol(header, (h) => h.includes('exec') && !h.includes('primary')),
    primary: findCol(header, (h) => h.includes('primary')),
  };
  if (col.club < 0 || col.execs < 0 || col.primary < 0) {
    return {
      clubs: [],
      errors: [{ line: records[0].line, message: `Line ${records[0].line}: the first line must name the columns Club Name, Club Type, Campus, Execs and Primary Exec Contact` }],
      noEditor: [],
    };
  }

  const byKey = new Map<string, RosterClub>();
  clubs.forEach((c) => {
    byKey.set(looseKey(c.slug), c);
    byKey.set(looseKey(c.name), c);
  });
  const typeByKey = new Map<string, string>();
  categories.forEach((c) => {
    typeByKey.set(looseKey(c.label), c.id);
    typeByKey.set(looseKey(c.id), c.id);
  });
  const extra = new Set(allowed.map(normaliseEmail));
  const westernOk = (e: string) => isAllowedEmail(e) || extra.has(e);

  const out = new Map<string, SheetClub>();
  let current: SheetClub | null = null;
  for (const { line, fields } of records.slice(1)) {
    const get = (i: number) => (i >= 0 ? (fields[i] ?? '').trim() : '');
    const clubName = get(col.club);
    if (clubName) {
      const club = byKey.get(looseKey(clubName));
      if (!club) {
        errors.push({ line, message: `Line ${line}: club '${clubName}' not found` });
        current = null;
        continue;
      }
      current = out.get(club.id) ?? { clubId: club.id, clubName: club.name, campuses: null, categories: null, execs: [], editors: [] };
      out.set(club.id, current);
    } else if (!current) {
      if (get(col.execs) || get(col.primary)) errors.push({ line, message: `Line ${line}: club name is missing` });
      continue;
    }

    const type = get(col.type);
    if (type) {
      const id = typeByKey.get(looseKey(type));
      if (!id) errors.push({ line, message: `Line ${line}: club type '${type}' isn't one of the five types` });
      else if (current.categories && current.categories[0] !== id) errors.push({ line, message: `Line ${line}: a club has one type, and ${current.clubName} already has another` });
      else current.categories = [id];
    }
    const campus = get(col.campus).toLowerCase();
    if (campus) {
      const word = campus.replace(/[^a-z]/g, '');
      const c = CAMPUS_WORD[word] ?? CAMPUS_WORD[word[0] ?? ''];
      if (!c) errors.push({ line, message: `Line ${line}: campus must be B, W or L` });
      else current.campuses = c === 'both' ? ['london', 'windsor'] : [c];
    }

    let n = 0;
    for (const p of splitPeople(get(col.execs))) {
      n++;
      if (!p.email) errors.push({ line, message: `Line ${line}: exec ${n} for ${current.clubName} has no email` });
      else if (!westernOk(p.email)) errors.push({ line, message: `Line ${line}: exec ${n} for ${current.clubName}: email must be a Western address (@uwo.ca or @meds.uwo.ca)` });
      else if (!p.name) errors.push({ line, message: `Line ${line}: exec ${n} for ${current.clubName} has no name` });
      else if (!current.execs.some((e) => e.email === p.email)) current.execs.push({ name: p.name.slice(0, 200), email: p.email });
    }

    for (const p of splitPeople(get(col.primary))) {
      let found: SheetExec | undefined;
      if (p.email) {
        if (!westernOk(p.email)) {
          errors.push({ line, message: `Line ${line}: primary contact for ${current.clubName}: email must be a Western address (@uwo.ca or @meds.uwo.ca)` });
          continue;
        }
        found = current.execs.find((e) => e.email === p.email);
        if (!found) {
          if (!p.name) {
            errors.push({ line, message: `Line ${line}: primary contact for ${current.clubName} needs a name, or must also be in the execs column` });
            continue;
          }
          found = { name: p.name.slice(0, 200), email: p.email };
          current.execs.push(found);
        }
      } else {
        const matches = current.execs.filter((e) => looseKey(e.name) === looseKey(p.name));
        if (matches.length !== 1) {
          errors.push({
            line,
            message: `Line ${line}: primary contact for ${current.clubName} ${matches.length ? 'matches more than one exec; add their email' : "isn't in the execs column; add their email"}`,
          });
          continue;
        }
        found = matches[0];
      }
      if (!current.editors.some((e) => e.email === found!.email)) current.editors.push(found);
    }
  }

  const list = [...out.values()];
  // Primary contacts first on the club page, in the order given.
  list.forEach((c) => {
    const ed = new Set(c.editors.map((e) => e.email));
    c.execs = [...c.execs.filter((e) => ed.has(e.email)), ...c.execs.filter((e) => !ed.has(e.email))];
  });
  if (!list.length && !errors.length) errors.push({ line: 2, message: 'Line 2: the file has a header but no club rows' });
  return { clubs: list, errors, noEditor: list.filter((c) => !c.editors.length).map((c) => c.clubName) };
}
