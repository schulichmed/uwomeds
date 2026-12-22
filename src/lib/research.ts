/** Research opportunities (plan Task 31): the submission form's checks, the public list's
 *  filters and order, and the private manage link's token. */

export type Participation = 'in_person' | 'online' | 'both';
export type Campus = 'london' | 'windsor';

export interface ResearchInput {
  title: string;
  description: string;
  time_commitment: string;
  participation: Participation;
  campuses: Campus[];
  compensated: boolean;
  compensation_details: string;
  link: string;
  contact_name: string;
  contact_email: string;
  deadline: string;
  additional_info: string;
}

export interface Research extends Omit<ResearchInput, 'time_commitment' | 'compensation_details' | 'link' | 'deadline' | 'additional_info'> {
  id: string;
  time_commitment: string | null;
  compensation_details: string | null;
  link: string | null;
  deadline: string | null;
  additional_info: string | null;
  status: 'pending' | 'approved' | 'declined' | 'withdrawn';
  decision_note: string | null;
  decided_at: string | null;
  created_at: string;
}

/** Columns a page may select (the token hash is never readable). */
export const RESEARCH_COLUMNS =
  'id, title, description, time_commitment, participation, campuses, compensated, compensation_details, link, contact_name, contact_email, deadline, additional_info, status, decision_note, decided_at, created_at';

export const PARTICIPATION_LABEL: Record<Participation, string> = {
  in_person: 'In person',
  online: 'Online',
  both: 'In person or online',
};
export const CAMPUS_LABEL: Record<Campus, string> = { london: 'London', windsor: 'Windsor' };

export const LIMITS = { title: 300, description: 5000, time_commitment: 500, compensation_details: 500, link: 1000, contact_name: 200, additional_info: 3000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Today's date in Toronto, as YYYY-MM-DD. */
export function torontoToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export type FieldErrors = Partial<Record<keyof ResearchInput, string>>;

/** Reads and checks the form. Errors are keyed by field, in plain words. */
export function parseResearch(form: FormData, today = torontoToday()): { input: ResearchInput; errors: FieldErrors } {
  const s = (k: string, max = 5000) => String(form.get(k) ?? '').replace(/\r\n/g, '\n').trim().slice(0, max + 1);
  const participation = s('participation') as Participation;
  const input: ResearchInput = {
    title: s('title', LIMITS.title),
    description: s('description', LIMITS.description),
    time_commitment: s('time_commitment', LIMITS.time_commitment),
    participation,
    campuses: form.getAll('campuses').map(String).filter((c): c is Campus => c === 'london' || c === 'windsor'),
    compensated: s('compensated') === 'yes',
    compensation_details: s('compensation_details', LIMITS.compensation_details),
    link: s('link', LIMITS.link),
    contact_name: s('contact_name', LIMITS.contact_name),
    contact_email: s('contact_email', 254).replace(/\s+/g, '').toLowerCase(),
    deadline: s('deadline', 10),
    additional_info: s('additional_info', LIMITS.additional_info),
  };
  input.campuses = [...new Set(input.campuses)];
  if (input.participation === 'online') input.campuses = [];
  if (!input.compensated) input.compensation_details = '';

  const errors: FieldErrors = {};
  const tooLong = (k: keyof typeof LIMITS) => (input[k] as string).length > LIMITS[k];
  if (!input.title) errors.title = 'Enter the study title.';
  else if (tooLong('title')) errors.title = `Keep the title to ${LIMITS.title} characters.`;
  if (!input.description) errors.description = 'Describe the study.';
  else if (tooLong('description')) errors.description = `Keep the description to ${LIMITS.description} characters.`;
  if (tooLong('time_commitment')) errors.time_commitment = `Keep this to ${LIMITS.time_commitment} characters.`;
  if (!['in_person', 'online', 'both'].includes(participation)) errors.participation = 'Choose how people take part.';
  else if (participation !== 'online' && !input.campuses.length) errors.campuses = 'Choose the campus for in-person participation.';
  if (tooLong('compensation_details')) errors.compensation_details = `Keep this to ${LIMITS.compensation_details} characters.`;
  if (input.link && (!/^https?:\/\/\S+$/i.test(input.link) || tooLong('link'))) errors.link = 'Enter a web address starting with https://.';
  if (!input.contact_name) errors.contact_name = 'Enter a contact name.';
  else if (tooLong('contact_name')) errors.contact_name = `Keep the name to ${LIMITS.contact_name} characters.`;
  if (!EMAIL.test(input.contact_email)) errors.contact_email = 'Enter a contact email, like name@uwo.ca.';
  if (input.deadline) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.deadline) || Number.isNaN(Date.parse(input.deadline))) errors.deadline = 'Enter the deadline as a date.';
    else if (input.deadline < today) errors.deadline = 'The deadline has already passed.';
  }
  if (tooLong('additional_info')) errors.additional_info = `Keep this to ${LIMITS.additional_info} characters.`;
  return { input, errors };
}

/** The form's values as the JSON the database functions take. */
export function toPayload(input: ResearchInput): Record<string, unknown> {
  return { ...input, deadline: input.deadline || null };
}

export interface ResearchFilters { campus?: Campus; mode?: 'in_person' | 'online'; paid?: boolean; q?: string }

type Searchable = Pick<Research, 'title' | 'description' | 'contact_name' | 'additional_info'>;

/** The text a search looks in, lower-cased: title, description, contact name, additional info.
 *  The list's script (src/scripts/research-filter.ts) matches the same text as you type. */
export function searchText(r: Searchable): string {
  return [r.title, r.description, r.contact_name, r.additional_info ?? ''].join('\n').toLowerCase();
}

export function readFilters(params: URLSearchParams): ResearchFilters {
  const campus = params.get('campus');
  const mode = params.get('mode');
  return {
    campus: campus === 'london' || campus === 'windsor' ? campus : undefined,
    mode: mode === 'in_person' || mode === 'online' ? mode : undefined,
    paid: params.get('paid') === '1' || undefined,
    q: (params.get('q') ?? '').trim().slice(0, 100).toLowerCase() || undefined,
  };
}

/** Current approved studies matching the filters (q: case-insensitive text search), soonest deadline first, no deadline last. */
export function visibleStudies<T extends Pick<Research, 'status' | 'deadline' | 'participation' | 'campuses' | 'compensated' | 'title' | 'description' | 'contact_name' | 'additional_info'>>(
  rows: T[],
  filters: ResearchFilters = {},
  today = torontoToday(),
): T[] {
  return rows
    .filter((r) => r.status === 'approved' && (!r.deadline || r.deadline >= today))
    .filter((r) => !filters.campus || r.campuses.includes(filters.campus))
    .filter((r) => !filters.mode || r.participation === filters.mode || r.participation === 'both')
    .filter((r) => !filters.paid || r.compensated)
    .filter((r) => !filters.q || searchText(r).includes(filters.q))
    .sort((a, b) => (a.deadline ?? '9999-99-99').localeCompare(b.deadline ?? '9999-99-99') || a.title.localeCompare(b.title));
}

/** A new manage token (sent once by email) and its SHA-256 hash (stored). */
export async function newManageToken(): Promise<{ token: string; hash: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { token, hash: await hashToken(token) };
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const isTokenShape = (t: string) => /^[A-Za-z0-9_-]{43}$/.test(t);

export function formatDeadline(d: string | null): string {
  if (!d) return 'No deadline';
  return new Date(`${d}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', dateStyle: 'long' });
}
