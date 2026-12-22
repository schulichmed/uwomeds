/**
 * Year-by-year exports for the council's own Google Drive (2026-12-22): the site keeps only
 * recent records (see supabase/migrations/*_retention.sql), so before the yearly cleanup each
 * area downloads its year. Each role sees only its own areas, as on the admin pages; reads run
 * as the signed-in user, so RLS has the last word.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppRole } from './auth';
import { toCsv } from './budget';

type YearFilter = { kind: 'academic'; column: string } | { kind: 'range'; column: string };

export interface ExportSet {
  id: string;
  label: string;
  about: string;
  roles: readonly AppRole[];
  table: string;
  select: string;
  year: YearFilter;
  /** For file sets: the bucket, and the zip name and storage path of each row's file. */
  files?: { bucket: string; path: (row: Row) => string | null; name: (row: Row) => string };
}

type Row = Record<string, unknown>;

const CLUBS: readonly AppRole[] = ['community_admin', 'site_admin'];
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const nested = (row: Row, key: string, field: string) => str((row[key] as Row | null)?.[field]);
const ext = (path: string) => path.match(/\.([a-z0-9]{2,4})$/i)?.[1] ?? 'bin';

export const EXPORT_SETS: readonly ExportSet[] = [
  {
    id: 'budgets', label: 'Club budgets', about: 'Every club budget, its events and cost lines, the allocation and the note.',
    roles: ['finance_admin', 'site_admin'], table: 'club_budgets', select: '*, clubs(name)', year: { kind: 'academic', column: 'academic_year' },
  },
  {
    id: 'transition', label: 'Transition reports', about: 'Each club\'s yearly transition report, without the documents.',
    roles: CLUBS, table: 'club_transition_reports', select: '*, clubs(name)', year: { kind: 'academic', column: 'academic_year' },
  },
  {
    id: 'transition-docs', label: 'Transition documents', about: 'The documents clubs attached to their transition reports, one folder per club.',
    roles: CLUBS, table: 'club_transition_reports', select: 'document_path, submitted_at, clubs(name)', year: { kind: 'academic', column: 'academic_year' },
    files: {
      bucket: 'transition-reports',
      path: (r) => str(r.document_path) || null,
      name: (r) => `${nested(r, 'clubs', 'name') || 'Club'}/${str(r.submitted_at).slice(0, 10)} transition document.${ext(str(r.document_path))}`,
    },
  },
  {
    id: 'proposals', label: 'New club proposals', about: 'Every proposal sent in the year, approved or not.',
    roles: CLUBS, table: 'club_proposals', select: '*', year: { kind: 'range', column: 'submitted_at' },
  },
  {
    id: 'tasks', label: 'Club task boards', about: 'Every club\'s timeline steps and tasks for the year.',
    roles: CLUBS, table: 'club_tasks', select: '*, clubs(name)', year: { kind: 'academic', column: 'academic_year' },
  },
  {
    id: 'bookings', label: 'Room bookings', about: 'Booking requests for events in the year, with their decisions.',
    roles: ['booking_admin', 'site_admin'], table: 'bookings', select: '*, clubs(name)', year: { kind: 'range', column: 'starts_at' },
  },
  {
    id: 'nominations', label: 'Election nominations and platforms', about: 'Every nomination made in the year, with its platform.',
    roles: ['elections_manager'], table: 'election_nominations', select: '*, elections(title), election_positions(title)', year: { kind: 'range', column: 'created_at' },
  },
  {
    id: 'speeches', label: 'Election speech recordings', about: 'The recorded speeches, one folder per election.',
    roles: ['elections_manager'], table: 'election_nominations', select: 'speech_path, candidate_name, elections(title), election_positions(title)',
    year: { kind: 'range', column: 'created_at' },
    files: {
      bucket: 'election-speeches',
      path: (r) => str(r.speech_path) || null,
      name: (r) => `${nested(r, 'elections', 'title') || 'Election'}/${nested(r, 'election_positions', 'title') || 'Position'} - ${str(r.candidate_name)}.${ext(str(r.speech_path))}`,
    },
  },
];

/** The roles that have something to export (for the admin menu). */
export const EXPORT_ROLES: readonly AppRole[] = [...new Set(EXPORT_SETS.flatMap((s) => s.roles))];

export function setsFor(roles: readonly AppRole[] | null | undefined): ExportSet[] {
  return EXPORT_SETS.filter((s) => (roles ?? []).some((r) => s.roles.includes(r)));
}

/** An academic year's span, Toronto time: "2026-27" is Sept 1, 2026 up to Sept 1, 2027. */
export function yearSpan(year: string): { from: string; to: string } {
  const y = Number(year.slice(0, 4));
  return { from: `${y}-09-01T00:00:00-04:00`, to: `${y + 1}-09-01T00:00:00-04:00` };
}

/** This academic year and the three before it, newest first. */
export function recentYears(current: string, count = 4): string[] {
  const y = Number(current.slice(0, 4));
  return Array.from({ length: count }, (_, k) => `${y - k}-${String((y - k + 1) % 100).padStart(2, '0')}`);
}

const PAGE = 1000;

/** Every row of a set for a year, a page at a time. */
export async function loadSet(client: SupabaseClient, set: ExportSet, year: string): Promise<Row[]> {
  const rows: Row[] = [];
  const span = yearSpan(year);
  for (let from = 0; from < 50_000; from += PAGE) {
    let q = client.from(set.table).select(set.select);
    q = set.year.kind === 'academic' ? q.eq(set.year.column, year) : q.gte(set.year.column, span.from).lt(set.year.column, span.to);
    const { data, error } = await q.order('id', { ascending: true }).range(from, from + PAGE - 1);
    if (error) throw new Error(`${set.id}: ${error.message}`);
    rows.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

/** Rows as a spreadsheet: one column per field; a joined record becomes "clubs.name"; lists
 *  and objects are written as JSON. */
export function rowsToCsv(rows: readonly Row[]): string {
  const flat = rows.map((r) => {
    const out: Record<string, string | number | null> = {};
    for (const [k, v] of Object.entries(r)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        for (const [k2, v2] of Object.entries(v as Row)) out[`${k}.${k2}`] = cell(v2);
      } else out[k] = cell(v);
    }
    return out;
  });
  const columns = [...new Set(flat.flatMap((r) => Object.keys(r)))];
  if (!columns.length) return toCsv([['No records for this year']]);
  return toCsv([columns, ...flat.map((r) => columns.map((c) => r[c] ?? null))]);
}

function cell(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}

/** A file set's files for a year, each with a link that works for 10 minutes. */
export async function signedFiles(client: SupabaseClient, set: ExportSet, year: string): Promise<{ name: string; url: string }[]> {
  if (!set.files) return [];
  const rows = (await loadSet(client, set, year)).filter((r) => set.files!.path(r));
  if (!rows.length) return [];
  const paths = rows.map((r) => set.files!.path(r)!);
  const { data, error } = await client.storage.from(set.files.bucket).createSignedUrls(paths, 600);
  if (error) throw new Error(`${set.id} files: ${error.message}`);
  const urls = new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl]));
  return rows.flatMap((r) => {
    const url = urls.get(set.files!.path(r)!);
    return url ? [{ name: set.files!.name(r), url }] : [];
  });
}
