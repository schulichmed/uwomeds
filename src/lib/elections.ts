/**
 * Hippocratic Council elections (Noor, 2026-12-21). The site holds the notice, nominations,
 * platforms and recorded speeches; voting stays where it is today (Noor's call). The database
 * (supabase/migrations/20261222000041_elections.sql) is the authority on dates and limits;
 * these helpers mirror it so the pages can say what's open and check forms before saving.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { TIME_ZONE, formatInstant, torontoToUtc } from './booking';

export type PositionKind = 'vp' | 'other';

export interface Election {
  id: string;
  title: string;
  intro_md: string;
  rules_md: string;
  resources_md: string;
  results_md: string;
  notice_at: string | null;
  recommend_open: string | null;
  recommend_close: string | null;
  nominations_open: string | null;
  nominations_close: string | null;
  platforms_due: string | null;
  voting_open: string | null;
  voting_close: string | null;
  voting_url: string | null;
  published: boolean;
  created_at: string;
}

export interface Position {
  id: string;
  election_id: string;
  title: string;
  term: string;
  kind: PositionKind;
  details: string;
  position: number;
}

export interface Nomination {
  id: string;
  election_id: string;
  position_id: string;
  email: string;
  candidate_name: string;
  status: 'active' | 'withdrawn' | 'removed';
  removed_note: string | null;
  platform: string;
  platform_words: number;
  platform_updated_at: string | null;
  speech_path: string | null;
  speech_uploaded_at: string | null;
  created_at: string;
}

export const ELECTION_COLUMNS =
  'id, title, intro_md, rules_md, resources_md, results_md, notice_at, recommend_open, recommend_close, nominations_open, nominations_close, platforms_due, voting_open, voting_close, voting_url, published, created_at';
export const POSITION_COLUMNS = 'id, election_id, title, term, kind, details, position';
export const NOMINATION_COLUMNS =
  'id, election_id, position_id, email, candidate_name, status, removed_note, platform, platform_words, platform_updated_at, speech_path, speech_uploaded_at, created_at';

/** From the notice: VP positions get 500 words and up to 3 minutes, others 300 and 2. */
export const LIMITS: Record<PositionKind, { words: number; minutes: number }> = {
  vp: { words: 500, minutes: 3 },
  other: { words: 300, minutes: 2 },
};
export const KIND_LABEL: Record<PositionKind, string> = { vp: 'VP position', other: 'Other position' };

export { wordCount } from './word-count';

/** The timeline's dates, in order, with the label the Elections page shows. */
export const TIMELINE: readonly { key: keyof Election; label: string }[] = [
  { key: 'notice_at', label: 'Notice of election' },
  { key: 'recommend_open', label: 'Recommend-to-Run campaign opens' },
  { key: 'recommend_close', label: 'Recommend-to-Run campaign closes' },
  { key: 'nominations_open', label: 'Nominations open' },
  { key: 'nominations_close', label: 'Nominations close' },
  { key: 'platforms_due', label: 'Platforms and speeches due' },
  { key: 'voting_open', label: 'Voting opens' },
  { key: 'voting_close', label: 'Voting closes' },
];
export type DateKey = 'notice_at' | 'recommend_open' | 'recommend_close' | 'nominations_open' | 'nominations_close' | 'platforms_due' | 'voting_open' | 'voting_close';
export const DATE_KEYS = TIMELINE.map((t) => t.key) as DateKey[];

const before = (iso: string | null, now: number) => !!iso && now < Date.parse(iso);
const reached = (iso: string | null, now: number) => !!iso && now >= Date.parse(iso);

/** What's open right now. Mirrors the database's rules. */
export function phase(e: Pick<Election, 'published' | DateKey>, now = Date.now()) {
  const nominationsOpen = e.published && reached(e.nominations_open, now) && before(e.nominations_close, now);
  const namesPublic = e.published && reached(e.nominations_close, now);
  const candidatesPublic = namesPublic && reached(e.platforms_due, now);
  const platformsOpen = !e.platforms_due || before(e.platforms_due, now);
  const votingOpen = e.published && reached(e.voting_open, now) && before(e.voting_close, now);
  const canWithdraw = !e.voting_open || before(e.voting_open, now);
  return { nominationsOpen, namesPublic, candidatesPublic, platformsOpen, votingOpen, canWithdraw };
}

/** A database instant as the value of a datetime-local input, in Toronto time. */
export function utcToTorontoLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export const formatWhen = (iso: string | null) => (iso ? formatInstant(iso) : 'To be announced');

export type Errors = Record<string, string>;

/** The election form on /admin/elections/. Dates are typed in Toronto time. */
export function parseElection(form: FormData): { row: Record<string, unknown>; errors: Errors } {
  const s = (k: string, max: number) => String(form.get(k) ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
  const errors: Errors = {};
  const row: Record<string, unknown> = {
    title: s('title', 200),
    intro_md: s('intro_md', 20000),
    rules_md: s('rules_md', 20000),
    resources_md: s('resources_md', 20000),
    results_md: s('results_md', 20000),
    published: form.get('published') === 'on',
  };
  if (!row.title) errors.title = 'Give the election a title, for example "Fall 2027 elections".';
  const url = s('voting_url', 1000);
  if (url && !/^https:\/\/\S+$/i.test(url)) errors.voting_url = 'Use a full link starting with https://.';
  row.voting_url = url || null;
  for (const k of DATE_KEYS) {
    const raw = s(k, 20);
    if (!raw) { row[k] = null; continue; }
    const utc = torontoToUtc(raw);
    if (!utc) errors[k] = 'Enter a date and time.';
    row[k] = utc;
  }
  const after = (a: DateKey, b: DateKey, msg: string) => {
    if (row[a] && row[b] && Date.parse(String(row[b])) <= Date.parse(String(row[a]))) errors[b] = msg;
  };
  after('nominations_open', 'nominations_close', 'Nominations must close after they open.');
  after('recommend_open', 'recommend_close', 'The campaign must close after it opens.');
  after('voting_open', 'voting_close', 'Voting must close after it opens.');
  if (row.published && (!row.nominations_open || !row.nominations_close)) {
    errors.nominations_close ??= 'Set when nominations open and close before publishing.';
  }
  return { row, errors };
}

/** One position on /admin/elections/. */
export function parsePosition(form: FormData): { row: { title: string; term: string; kind: PositionKind; details: string; position: number }; errors: Errors } {
  const s = (k: string, max: number) => String(form.get(k) ?? '').trim().slice(0, max);
  const kind: PositionKind = form.get('kind') === 'vp' ? 'vp' : 'other';
  const pos = Number.parseInt(s('position', 6), 10);
  const row = { title: s('title', 200), term: s('term', 100), kind, details: s('details', 2000), position: Number.isFinite(pos) ? pos : 0 };
  const errors: Errors = {};
  if (!row.title) errors.title = 'Name the position, for example "VP Finance Jr."';
  return { row, errors };
}

/** Recorded speeches: audio files up to 25 MB, stored as speech-<time>.<ext>. */
export const SPEECH_MAX_BYTES = 25 * 1024 * 1024;
export const SPEECH_TYPES: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
};
export const SPEECH_ACCEPT = '.mp3,.m4a,.aac,.wav,.webm,.ogg,audio/*';

export function checkSpeech(file: { size: number; type: string } | null): string | null {
  if (!file) return 'Choose an audio file.';
  if (!SPEECH_TYPES[file.type]) return 'Use an MP3, M4A, AAC, WAV, WebM or OGG audio file.';
  if (file.size > SPEECH_MAX_BYTES) return 'The file is over 25 MB. Export it at a lower quality and try again.';
  return null;
}

export function speechPath(electionId: string, nominationId: string, type: string, now = Date.now()): string {
  return `${electionId}/${nominationId}/speech-${now}.${SPEECH_TYPES[type]}`;
}

/** The nomination form: a position from this election and the name to show. */
export function parseNomination(form: FormData, positionIds: ReadonlySet<string>): { position: string; name: string; errors: Errors } {
  const position = String(form.get('position') ?? '');
  const name = String(form.get('candidate_name') ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const errors: Errors = {};
  if (!positionIds.has(position)) errors.position = 'Choose a position.';
  if (!name) errors.candidate_name = 'Enter your name as it should appear to voters.';
  if (form.get('bylaw') !== 'on') errors.bylaw = 'Every candidate must read the Elections By-Law first.';
  return { position, name, errors };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string | null | undefined): s is string => !!s && UUID.test(s);

/** The election the public pages show: the newest published one. The elections role may
 *  preview an unpublished one by id. Null when there is none or the read fails. */
export async function loadElection(
  client: SupabaseClient,
  opts: { previewId?: string | null; canRun?: boolean } = {},
): Promise<{ election: Election | null; positions: Position[]; failed: boolean }> {
  let q = client.from('elections').select(ELECTION_COLUMNS);
  if (opts.canRun && isUuid(opts.previewId)) q = q.eq('id', opts.previewId);
  else q = q.eq('published', true).order('created_at', { ascending: false }).limit(1);
  const { data, error } = await q;
  if (error) {
    console.error('elections load', error.code, error.message);
    return { election: null, positions: [], failed: true };
  }
  const election = ((data ?? [])[0] as Election | undefined) ?? null;
  if (!election) return { election: null, positions: [], failed: false };
  const { data: pos, error: posError } = await client.from('election_positions').select(POSITION_COLUMNS)
    .eq('election_id', election.id).order('position').order('title');
  if (posError) console.error('election positions', posError.code, posError.message);
  return { election, positions: (pos ?? []) as Position[], failed: !!posError };
}
