/**
 * The club dashboard and task board (Noor, 2026-12-21). One board per club and academic year,
 * modelled on the OSM task board. The club-year timeline steps are tasks with a `step` key,
 * added the first time the dashboard opens that year. RLS (club_tasks, club_board_links,
 * club_board_members) limits the tables to the club's board members: every exec in the club
 * sheet, helpers the execs add, and club admins. The checks here are for the form's messages.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { DOMAIN_ERROR, isAllowedEmail, normaliseEmail } from './email-domain';

export type TaskStatus = 'todo' | 'doing' | 'done';
export type StepKey = 'proposal' | 'training' | 'budget' | 'page' | 'reimbursement' | 'booking' | 'transition';

export const STATUSES: readonly TaskStatus[] = ['todo', 'doing', 'done'];
export const STATUS_LABEL: Record<TaskStatus, string> = { todo: 'To do', doing: 'In progress', done: 'Done' };

export const MAX_TITLE = 200;
export const MAX_OWNER = 100;
export const MAX_NOTES = 2000;
export const MAX_BOARD_LINKS = 12;
/** Helpers per club (club_board_members_limit). */
export const MAX_HELPERS = 15;
/** The group the timeline steps sit in on the board. */
export const CLUB_YEAR = 'Club year';

/** Owner suggestions for the board's owner field. */
export const OWNER_SUGGESTIONS = ['Club execs', 'President', 'VP Finance', 'Community Relations Director'] as const;

/** Shortcut slots shown as "Add ..." buttons until the club fills them. */
export const LINK_SLOTS: readonly { label: string; phrase: string }[] = [
  { label: 'Google Drive folder', phrase: 'Google Drive folder' },
  { label: 'Meeting notes', phrase: 'meeting notes' },
  { label: 'Budget sheet', phrase: 'budget sheet' },
  { label: 'Group chat', phrase: 'group chat' },
];

export interface Step {
  key: StepKey;
  /** Short month label on the timeline. */
  when: string;
  title: string;
  owner: string;
  /** Plain-words line under the step. */
  about: string;
  /** Default due date as month and day, in the academic year's calendar (Sep to Dec = first year). */
  due: [month: number, day: number] | null;
}

/** The club year, September to May (Noor's sketch). */
export const STEPS: readonly Step[] = [
  { key: 'proposal', when: 'Sep', title: 'New club proposal form', owner: 'Club execs', about: 'New clubs only: propose the club to the council.', due: [9, 30] },
  { key: 'training', when: 'Sep', title: 'Clubs training and slides', owner: 'Club execs', about: 'Go to the clubs training and read the slides.', due: [10, 15] },
  { key: 'budget', when: 'Oct', title: 'Club budget', owner: 'VP Finance', about: "Send your year's budget to the VP Finance.", due: [10, 31] },
  { key: 'page', when: 'Oct', title: 'Club page update', owner: 'Club execs', about: 'Check your description, execs, logo and socials.', due: [10, 31] },
  { key: 'reimbursement', when: 'All year', title: 'Club reimbursement form', owner: 'VP Finance', about: "Claim club spending on the finance team's form.", due: null },
  { key: 'booking', when: 'All year', title: 'Event booking', owner: 'Club execs', about: 'Book rooms for your events.', due: null },
  { key: 'transition', when: 'May', title: 'Transition report', owner: 'Community Relations Director (Senior)', about: "Hand over to next year's execs and name their point of contact.", due: [5, 15] },
];

export const STEP_BY_KEY = Object.fromEntries(STEPS.map((s) => [s.key, s])) as Record<StepKey, Step>;

/** The academic year a date falls in, Toronto time, starting September 1: "2026-27". */
export function academicYear(at = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: 'numeric' }).formatToParts(at);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const start = month >= 9 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** Today in Toronto as YYYY-MM-DD. */
export function todayISO(at = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

/** A step's default due date in a given academic year, or null. */
export function stepDue(step: Step, year: string): string | null {
  if (!step.due) return null;
  const start = Number(year.slice(0, 4));
  const [m, d] = step.due;
  return `${m >= 9 ? start : start + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export type DueState = 'over' | 'soon' | 'later' | 'none';

/** Overdue, due within a week, later, or no date. Done tasks are never overdue. */
export function dueState(due: string | null, status: TaskStatus, today: string): DueState {
  if (!due) return 'none';
  if (status === 'done') return 'later';
  const days = Math.round((Date.parse(`${due}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
  if (days < 0) return 'over';
  return days <= 7 ? 'soon' : 'later';
}

/** "Oct 31" or "May 15, 2027" (the year only when it isn't this calendar year). */
export function formatDue(due: string, today: string): string {
  const d = new Date(`${due}T12:00:00Z`);
  const sameYear = due.slice(0, 4) === today.slice(0, 4);
  return d.toLocaleDateString('en-CA', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

export interface Task {
  id: string;
  step: StepKey | null;
  title: string;
  owner: string;
  due: string | null;
  status: TaskStatus;
  notes: string;
  linkUrl: string | null;
  position: number;
  /** The initiative (group) the task sits in; '' for none. Timeline steps have none. */
  initiative: string;
}

export interface Initiative {
  id: string;
  name: string;
  when: string;
  ideas: string[];
}

export interface BoardLink {
  id: string;
  label: string;
  url: string;
}

interface TaskRow {
  id: string;
  step: StepKey | null;
  title: string;
  owner: string;
  due: string | null;
  status: TaskStatus;
  notes: string;
  link_url: string | null;
  position: number;
  initiative?: string;
}

const toTask = (r: TaskRow): Task => ({
  id: r.id,
  step: r.step,
  title: r.title,
  owner: r.owner,
  due: r.due,
  status: r.status,
  notes: r.notes,
  linkUrl: r.link_url,
  position: r.position,
  initiative: r.initiative ?? '',
});

/** Board order: by due date (undated last), then timeline order, then title. */
export function sortTasks(tasks: Task[]): Task[] {
  const stepIndex = (t: Task) => (t.step ? STEPS.findIndex((s) => s.key === t.step) : STEPS.length);
  return [...tasks].sort(
    (a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || stepIndex(a) - stepIndex(b) || a.title.localeCompare(b.title),
  );
}

/** Add this year's timeline steps the club doesn't have yet. Already-added steps are left alone. */
export async function ensureSteps(client: SupabaseClient, clubId: string, year: string): Promise<void> {
  const rows = STEPS.map((s, i) => ({ club_id: clubId, academic_year: year, step: s.key, title: s.title, owner: s.owner, due: stepDue(s, year), position: i }));
  const { error } = await client.from('club_tasks').upsert(rows, { onConflict: 'club_id,academic_year,step', ignoreDuplicates: true });
  if (error) throw new Error(`club steps: ${error.message}`);
}

/** The club's tasks for the year, its board links and its initiatives. */
export async function loadBoard(
  client: SupabaseClient,
  clubId: string,
  year: string,
): Promise<{ tasks: Task[]; links: BoardLink[]; initiatives: Initiative[] }> {
  const [{ data: tasks, error }, { data: links, error: linkError }, { data: inits, error: initError }] = await Promise.all([
    client
      .from('club_tasks')
      .select('id, step, title, owner, due, status, notes, link_url, position, initiative')
      .eq('club_id', clubId)
      .eq('academic_year', year),
    client.from('club_board_links').select('id, label, url, position').eq('club_id', clubId).order('position').order('created_at'),
    client.from('club_board_initiatives').select('id, name, when_line, ideas').eq('club_id', clubId).order('created_at'),
  ]);
  if (error) throw new Error(`club tasks: ${error.message}`);
  if (linkError) throw new Error(`club board links: ${linkError.message}`);
  if (initError) throw new Error(`club initiatives: ${initError.message}`);
  return {
    tasks: sortTasks(((tasks ?? []) as TaskRow[]).map(toTask)),
    links: ((links ?? []) as { id: string; label: string; url: string }[]).map((l) => ({ id: l.id, label: l.label, url: l.url })),
    initiatives: ((inits ?? []) as { id: string; name: string; when_line: string; ideas: string }[]).map((i) => ({
      id: i.id,
      name: i.name,
      when: i.when_line,
      ideas: splitIdeas(i.ideas),
    })),
  };
}

/** Notes and ideas are saved one per line. */
export function splitIdeas(text: string): string[] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean);
}

/** Done steps per club for the year, for the "My clubs" cards and the admin overview. */
export async function stepProgress(client: SupabaseClient, clubIds: string[], year: string): Promise<Map<string, Set<StepKey>>> {
  const done = new Map<string, Set<StepKey>>();
  if (!clubIds.length) return done;
  const { data, error } = await client
    .from('club_tasks')
    .select('club_id, step')
    .in('club_id', clubIds)
    .eq('academic_year', year)
    .eq('status', 'done')
    .not('step', 'is', null);
  if (error) throw new Error(`club progress: ${error.message}`);
  for (const r of (data ?? []) as { club_id: string; step: StepKey }[]) {
    if (!done.has(r.club_id)) done.set(r.club_id, new Set());
    done.get(r.club_id)!.add(r.step);
  }
  return done;
}

// ---------------------------------------------------------------------------------------
// Checking what the forms post.

export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export function isWebLink(url: string): boolean {
  if (url.length > 500 || /\s/.test(url)) return false;
  try {
    const u = new URL(url);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !!u.hostname;
  } catch {
    return false;
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface TaskInput {
  title: string;
  owner: string;
  due: string;
  notes: string;
  link: string;
  status: string;
  initiative?: string;
}

export const MAX_INITIATIVE = 80;

export interface TaskFields {
  title: string;
  owner: string;
  due: string | null;
  notes: string;
  link_url: string | null;
  status: TaskStatus;
  initiative: string;
}

/** Check an added or edited task. A step's title isn't posted, so `keepTitle` stands in. */
export function checkTask(input: TaskInput, keepTitle?: string): Checked<TaskFields> {
  const errors: string[] = [];
  const title = (keepTitle ?? input.title).trim();
  const owner = input.owner.trim();
  const due = input.due.trim();
  const notes = input.notes.replace(/\r\n/g, '\n').trim();
  const link = input.link.trim();
  const status = (STATUSES as readonly string[]).includes(input.status) ? (input.status as TaskStatus) : 'todo';
  const initiative = keepTitle !== undefined ? '' : (input.initiative ?? '').replace(/\s+/g, ' ').trim();
  if (initiative.length > MAX_INITIATIVE) errors.push(`Keep the initiative name to ${MAX_INITIATIVE} characters or fewer.`);
  if (!title) errors.push('Say what needs doing.');
  if (title.length > MAX_TITLE) errors.push(`Keep the task to ${MAX_TITLE} characters or fewer.`);
  if (owner.length > MAX_OWNER) errors.push(`Keep the owner to ${MAX_OWNER} characters or fewer.`);
  if (due && (!ISO_DATE.test(due) || Number.isNaN(Date.parse(`${due}T12:00:00Z`)))) errors.push('Check the due date.');
  if (notes.length > MAX_NOTES) errors.push(`Keep the notes to ${MAX_NOTES} characters or fewer.`);
  if (link && !isWebLink(link)) errors.push('The link must start with https:// or http://.');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { title, owner, due: due || null, notes, link_url: link || null, status, initiative } };
}

export function checkBoardLink(label: string, url: string): Checked<{ label: string; url: string }> {
  const errors: string[] = [];
  const l = label.trim();
  const u = url.trim();
  if (!l) errors.push('Give the link a name.');
  if (l.length > 80) errors.push('Keep the link name to 80 characters or fewer.');
  if (!isWebLink(u)) errors.push('The link must start with https:// or http://.');
  return errors.length ? { ok: false, errors } : { ok: true, value: { label: l, url: u } };
}

/** The site's link for a step, or null when it has none yet. */
export function stepLink(key: StepKey, slug: string, reimbursementUrl: string | null): { href: string; label: string; external?: boolean } | null {
  const club = encodeURIComponent(slug);
  switch (key) {
    case 'proposal':
      return { href: '/clubs/propose/', label: 'Proposal form' };
    case 'page':
      return { href: `/clubs/${club}/edit/`, label: 'Edit the club page' };
    case 'reimbursement':
      return reimbursementUrl ? { href: reimbursementUrl, label: 'Reimbursement form', external: true } : null;
    case 'booking':
      return { href: '/room-booking/', label: 'Book a room' };
    case 'transition':
      return { href: `/clubs/${club}/transition/`, label: 'Transition report' };
    default:
      return null;
  }
}

/** The finance team's reimbursement form link from site settings (empty until set). */
export async function reimbursementFormUrl(client: SupabaseClient): Promise<string | null> {
  const { data } = await client.from('site_settings').select('value').eq('key', 'reimbursement_form_url').maybeSingle();
  const v = data?.value;
  return typeof v === 'string' && isWebLink(v) ? v : null;
}

/** When the club's transition report for the year was sent, if the reports table exists yet. */
export async function transitionSentAt(client: SupabaseClient, clubId: string, year: string): Promise<string | null> {
  const { data, error } = await client
    .from('club_transition_reports')
    .select('submitted_at')
    .eq('club_id', clubId)
    .eq('academic_year', year)
    .order('submitted_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return (data as { submitted_at: string } | null)?.submitted_at ?? null;
}

// ---------------------------------------------------------------------------------------
// The dashboard's and board's form posts. Every write runs as the signed-in user, so RLS has
// the last word; a write RLS refuses changes no rows and reads as "couldn't save".

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ActionResult {
  errors: string[];
}

/** What the page says after a redirect with ?ok=<action>. */
export const DONE_MESSAGE: Record<string, string> = {
  status: 'Updated.',
  add: 'Task added.',
  update: 'Task saved.',
  delete: 'Task removed.',
  'link-add': 'Link added.',
  'link-remove': 'Link removed.',
  'helper-add': "Helper added. They'll find the board under My clubs when they sign in with that email.",
  'helper-remove': 'Helper removed.',
  'init-add': 'Initiative added.',
  'init-update': 'Saved.',
  'init-remove': 'Initiative removed.',
};

function taskInput(form: FormData): TaskInput {
  const text = (name: string) => String(form.get(name) ?? '');
  return {
    title: text('title'),
    owner: ownerFromForm(form),
    due: text('due'),
    notes: text('notes'),
    link: text('link'),
    status: text('status'),
    initiative: initiativeFromForm(form),
  };
}

/** Owners as the board shows them: tick boxes ("owner", several) plus an optional typed name,
 *  joined "Sam & Alex", as on the OSM board. A plain "owner" text field works too. */
export function ownerFromForm(form: FormData): string {
  const names = [...form.getAll('owner'), form.get('owner_other') ?? '']
    .map((v) => String(v).replace(/\s*&\s*/g, ' and ').replace(/\s+/g, ' ').trim())
    .filter((n) => n && n !== 'Unassigned');
  return [...new Set(names)].join(' & ');
}

/** The initiative menu's choice, or the new initiative typed under it. */
export function initiativeFromForm(form: FormData): string {
  const picked = String(form.get('initiative') ?? '');
  const typed = String(form.get('initiative_new') ?? '').replace(/\s+/g, ' ').trim();
  if (picked === '__new' || (!picked && typed)) return typed;
  return picked === '_other' ? '' : picked.trim();
}

const failed = (what: string, error: { message: string; code?: string } | null): ActionResult => {
  if (error) console.error(what, error.code, error.message);
  return { errors: error?.code === '23514' ? ['Something in the form was refused. Check it and try again.'] : ["Couldn't save. Please try again in a minute."] };
};

/** Apply one posted action (`action` field) to the club's board for the year. */
export async function applyBoardAction(client: SupabaseClient, clubId: string, year: string, form: FormData): Promise<ActionResult> {
  const action = String(form.get('action') ?? '');
  const id = String(form.get('id') ?? '');
  if (['status', 'update', 'delete', 'link-remove'].includes(action) && !UUID.test(id)) return { errors: ['That item is no longer there. Reload the page.'] };

  if (action === 'status') {
    const status = String(form.get('status') ?? '');
    if (!(STATUSES as readonly string[]).includes(status)) return { errors: ['Choose a status from the list.'] };
    const { data, error } = await client.from('club_tasks').update({ status }).eq('id', id).eq('club_id', clubId).select('title');
    if (error || !data?.length) return failed('club task status', error);
    return { errors: [] };
  }

  if (action === 'add') {
    const checked = checkTask({ ...taskInput(form), status: String(form.get('status') ?? 'todo') });
    if (!checked.ok) return { errors: checked.errors };
    const { error } = await client.from('club_tasks').insert({ club_id: clubId, academic_year: year, ...checked.value, position: 100 });
    if (error) return failed('club task add', error);
    return { errors: [] };
  }

  if (action === 'update') {
    const { data: row } = await client.from('club_tasks').select('step, title').eq('id', id).eq('club_id', clubId).maybeSingle();
    if (!row) return { errors: ['That task is no longer there. Reload the page.'] };
    const step = (row as { step: StepKey | null; title: string }).step;
    const checked = checkTask(taskInput(form), step ? (row as { title: string }).title : undefined);
    if (!checked.ok) return { errors: checked.errors };
    const { data, error } = await client.from('club_tasks').update(checked.value).eq('id', id).eq('club_id', clubId).select('id');
    if (error || !data?.length) return failed('club task update', error);
    return { errors: [] };
  }

  if (action === 'delete') {
    const { data, error } = await client.from('club_tasks').delete().eq('id', id).eq('club_id', clubId).is('step', null).select('title');
    if (error || !data?.length) return failed('club task delete', error);
    return { errors: [] };
  }

  if (action === 'link-add') {
    const checked = checkBoardLink(String(form.get('label') ?? ''), String(form.get('url') ?? ''));
    if (!checked.ok) return { errors: checked.errors };
    const { error } = await client.from('club_board_links').insert({ club_id: clubId, ...checked.value });
    if (error) return error.code === '23514' ? { errors: [`A club has at most ${MAX_BOARD_LINKS} links. Remove one first.`] } : failed('club board link add', error);
    return { errors: [] };
  }

  if (action === 'link-remove') {
    const { data, error } = await client.from('club_board_links').delete().eq('id', id).eq('club_id', clubId).select('label');
    if (error || !data?.length) return failed('club board link remove', error);
    return { errors: [] };
  }

  if (action === 'init-add' || action === 'init-update') {
    const name = String(form.get('name') ?? '').replace(/\s+/g, ' ').trim();
    const when = String(form.get('when') ?? '').trim();
    const ideas = splitIdeas(String(form.get('ideas') ?? '').replace(/\r\n/g, '\n')).join('\n');
    if (action === 'init-add') {
      if (!name) return { errors: ['Give the initiative a name.'] };
      if (name.length > MAX_INITIATIVE) return { errors: [`Keep the initiative name to ${MAX_INITIATIVE} characters or fewer.`] };
      if (name.toLowerCase() === CLUB_YEAR.toLowerCase() || name.toLowerCase() === 'other') return { errors: [`${name} is already on the board.`] };
      const { error } = await client.from('club_board_initiatives').insert({ club_id: clubId, name, when_line: when, ideas });
      if (error?.code === '23505') return { errors: [`${name} is already on the board.`] };
      if (error) return error.code === '23514' ? { errors: ['Check the date line and ideas, or remove an initiative first (a club has at most 30).'] } : failed('club initiative add', error);
      return { errors: [] };
    }
    if (!UUID.test(id)) return { errors: ['That initiative is no longer there. Reload the page.'] };
    const { data, error } = await client.from('club_board_initiatives').update({ when_line: when, ideas }).eq('id', id).eq('club_id', clubId).select('id');
    if (error || !data?.length) return failed('club initiative update', error);
    return { errors: [] };
  }

  if (action === 'init-remove') {
    if (!UUID.test(id)) return { errors: ['That initiative is no longer there. Reload the page.'] };
    const { data: row } = await client.from('club_board_initiatives').select('name').eq('id', id).eq('club_id', clubId).maybeSingle();
    if (!row) return { errors: ['That initiative is no longer there. Reload the page.'] };
    const name = (row as { name: string }).name;
    const { count } = await client.from('club_tasks').select('id', { count: 'exact', head: true }).eq('club_id', clubId).eq('academic_year', year).eq('initiative', name);
    if (count) return { errors: [`Move or delete its ${count} task${count > 1 ? 's' : ''} first.`] };
    const { data, error } = await client.from('club_board_initiatives').delete().eq('id', id).eq('club_id', clubId).select('id');
    if (error || !data?.length) return failed('club initiative remove', error);
    return { errors: [] };
  }

  if (action === 'helper-add') {
    const people = await loadBoardPeople(client, clubId);
    const checked = checkHelperEmail(String(form.get('email') ?? ''), people);
    if (!checked.ok) return { errors: checked.errors };
    const { error } = await client.from('club_board_members').insert({ club_id: clubId, email: checked.value });
    if (!error) return { errors: [] };
    if (error.code === '23505') return { errors: ['That person is already a helper.'] };
    if (error.code === '23514') return { errors: [`A club has at most ${MAX_HELPERS} helpers. Remove one first.`] };
    if (error.code === '42501') return { errors: ["Only the club's execs can add helpers."] };
    return failed('club helper add', error);
  }

  if (action === 'helper-remove') {
    const email = normaliseEmail(String(form.get('email') ?? ''));
    if (!isAllowedEmail(email)) return { errors: ['That helper is no longer there. Reload the page.'] };
    const { data, error } = await client.from('club_board_members').delete().eq('club_id', clubId).eq('email', email).select('email');
    if (error) return failed('club helper remove', error);
    if (!data?.length) return { errors: ["That helper is no longer there, or only the club's execs can remove helpers."] };
    return { errors: [] };
  }

  return { errors: ['Something went wrong with that button. Reload the page and try again.'] };
}

// ---------------------------------------------------------------------------------------
// Who can see a club's board: execs from the club sheet and helpers the execs add.

export interface BoardPeople {
  execs: { name: string; role: string; editsPage: boolean }[];
  helpers: { email: string; addedAt: string }[];
}

/** Everyone on the club's board (empty unless the reader is on it; club_board_people). */
export async function loadBoardPeople(client: SupabaseClient, clubId: string): Promise<BoardPeople> {
  const { data, error } = await client.rpc('club_board_people', { club: clubId });
  if (error) throw new Error(`club board people: ${error.message}`);
  const rows = (data ?? []) as { kind: string; name: string; role_title: string; email: string | null; edits_page: boolean; added_at: string | null }[];
  return {
    execs: rows.filter((r) => r.kind === 'exec').map((r) => ({ name: r.name, role: r.role_title, editsPage: r.edits_page })),
    helpers: rows
      .filter((r) => r.kind === 'helper' && r.email)
      .map((r) => ({ email: r.email as string, addedAt: r.added_at ?? '' }))
      .sort((a, b) => a.email.localeCompare(b.email)),
  };
}

/** A helper's email as typed: a Western address, not already a helper, room for one more. */
export function checkHelperEmail(raw: string, people: Pick<BoardPeople, 'helpers'>): Checked<string> {
  const email = normaliseEmail(raw);
  if (!email) return { ok: false, errors: ["Enter the helper's Western email."] };
  if (!isAllowedEmail(email)) return { ok: false, errors: [DOMAIN_ERROR + '.'] };
  if (people.helpers.some((h) => h.email === email)) return { ok: false, errors: ['That person is already a helper.'] };
  if (people.helpers.length >= MAX_HELPERS) return { ok: false, errors: [`A club has at most ${MAX_HELPERS} helpers. Remove one first.`] };
  return { ok: true, value: email };
}
