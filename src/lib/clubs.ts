/**
 * Club queries (plan Task 5). Server pages read clubs from Supabase. Anonymous visitors see
 * exec emails only through club_execs_public, so these queries never read club_execs.
 * With no Supabase set up (local development without Docker), they fall back to the
 * built-in list in src/data/clubs.ts, so the pages still render.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { CLUBS } from '../data/clubs';
import { CATEGORIES_BY_SLUG, CATEGORY_LABEL, type ClubCategory } from '../data/club-categories';
import type { Campus, Club } from './types';

export interface ClubDetail extends Club {
  id: string | null;
  announcements: string;
  logoUrl: string | null;
}

export interface ListOptions {
  campus?: Campus;
  q?: string;
}

interface ClubRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  campuses: Campus[];
  categories: ClubCategory[];
  announcements: string;
  logo_path: string | null;
  no_logo: boolean;
  club_links?: { position: number; url: string }[];
}

interface ExecRow {
  name: string;
  role_title: string;
  email: string | null;
  is_president: boolean;
  position: number;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

function matches(club: Club, opts: ListOptions): boolean {
  if (opts.campus && !club.campuses.includes(opts.campus)) return false;
  const q = opts.q?.trim().toLowerCase();
  return !q || club.name.toLowerCase().includes(q);
}

function fallback(slug: string): ClubDetail | null {
  const club = CLUBS.find((c) => c.slug === slug);
  if (!club) return null;
  return { ...club, categories: club.categories ?? CATEGORIES_BY_SLUG[club.slug] ?? [], id: null, announcements: '', logoUrl: null };
}

/** Every listed (not archived) club, by name. */
export async function listClubs(client: SupabaseClient | null, opts: ListOptions = {}): Promise<Club[]> {
  if (!client) return CLUBS.filter((c) => matches(c, opts)).sort(byName);
  // Admins can read archived clubs too (RLS), but the directory never lists them.
  let query = client.from('clubs').select('slug, name, description, campuses, categories, club_links(position, url)').eq('archived', false);
  if (opts.campus) query = query.contains('campuses', [opts.campus]);
  const { data, error } = await query;
  if (error) throw new Error(`clubs: ${error.message}`);
  return (data as ClubRow[])
    .map((r) => ({
      slug: r.slug,
      name: r.name,
      description: r.description,
      campuses: r.campuses,
      categories: r.categories,
      links: (r.club_links ?? []).sort((a, b) => a.position - b.position).map((l) => l.url),
      execs: [],
    }))
    .filter((c) => matches(c, opts))
    .sort(byName);
}

/** One club with its links and public exec details, or null when there's no such club. */
export async function getClub(client: SupabaseClient | null, slug: string, supabaseUrl?: string): Promise<ClubDetail | null> {
  if (!client) return fallback(slug);
  const { data, error } = await client
    .from('clubs')
    .select('id, slug, name, description, campuses, categories, announcements, logo_path, no_logo, club_links(position, url)')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw new Error(`club: ${error.message}`);
  if (!data) return null;
  const club = data as ClubRow;
  const { data: execs, error: execError } = await client
    .from('club_execs_public')
    .select('name, role_title, email, is_president, position')
    .eq('club_id', club.id)
    .order('position');
  if (execError) throw new Error(`club execs: ${execError.message}`);
  const people = (execs as ExecRow[]).sort((a, b) => Number(b.is_president) - Number(a.is_president) || a.position - b.position);
  return {
    id: club.id,
    slug: club.slug,
    name: club.name,
    description: club.description,
    campuses: club.campuses,
    categories: club.categories,
    announcements: club.announcements,
    logoUrl:
      club.logo_path && !club.no_logo && supabaseUrl
        ? `${supabaseUrl}/storage/v1/object/public/club-media/${club.logo_path.split('/').map(encodeURIComponent).join('/')}`
        : null,
    links: (club.club_links ?? []).sort((a, b) => a.position - b.position).map((l) => l.url),
    execs: people.map((e) => ({ name: e.name, role: e.role_title, email: e.email ?? '', showEmail: !!e.email })),
  };
}

/** Is the signed-in user one of this club's editors (on its roster) or a club admin?
 *  Editing the public club page only; the dashboard and task board use boardAccess. */
export async function canEditClub(client: SupabaseClient | null, clubId: string | null): Promise<boolean> {
  if (!client || !clubId) return false;
  const [{ data: editor }, { data: admin }] = await Promise.all([
    client.rpc('is_club_editor', { club: clubId }),
    client.rpc('is_club_admin'),
  ]);
  return editor === true || admin === true;
}

/** What the signed-in user may do on a club's dashboard and task board: use it at all (any
 *  exec in the club sheet, a helper, or a club admin), add and remove helpers (execs and club
 *  admins), and edit the public club page (roster editors and club admins). RLS decides again. */
export async function boardAccess(
  client: SupabaseClient | null,
  clubId: string | null,
): Promise<{ member: boolean; manageHelpers: boolean; editPage: boolean }> {
  const none = { member: false, manageHelpers: false, editPage: false };
  if (!client || !clubId) return none;
  const [{ data: member }, { data: exec }, { data: editor }, { data: admin }] = await Promise.all([
    client.rpc('is_club_member', { club: clubId }),
    client.rpc('is_club_exec', { club: clubId }),
    client.rpc('is_club_editor', { club: clubId }),
    client.rpc('is_club_admin'),
  ]);
  const isAdmin = admin === true;
  if (member !== true) return none;
  return { member: true, manageHelpers: exec === true || isAdmin, editPage: editor === true || isAdmin };
}

/** The Instagram embed switch in site_settings (on unless a site admin turned it off). */
export async function instagramEmbedEnabled(client: SupabaseClient | null): Promise<boolean> {
  if (!client) return true;
  const { data } = await client.from('site_settings').select('value').eq('key', 'instagram_embed_enabled').maybeSingle();
  return data?.value !== false;
}

/** Club pages are public and change rarely: browsers keep them 5 minutes. A signed-in
 *  page can carry an exec's edit links, so it is never stored. */
export function setClubPageCache(headers: Headers, signedIn: boolean): void {
  headers.set('Cache-Control', signedIn ? 'private, no-store' : 'public, max-age=300');
  headers.set('Vary', 'Cookie');
}

// ---------------------------------------------------------------------------------------
// Editing (plan Task 6). The checks here are for the form's messages; the database (RLS,
// column checks, save_club) has the last word.

export const MAX_DESCRIPTION = 5000;
export const MAX_LINKS = 6;
export const MAX_EXECS = 30;
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
export const LOGO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export interface ExecInput {
  name: string;
  role: string;
  email: string;
  showEmail: boolean;
}

export interface ClubUpdate {
  description: string;
  announcements: string;
  clubEmail: string;
  campuses: Campus[];
  categories: ClubCategory[];
  links: string[];
  execs: ExecInput[];
}

export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const CAMPUSES: readonly Campus[] = ['london', 'windsor'];
const CATEGORY_IDS = new Set<string>(Object.keys(CATEGORY_LABEL));
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function webLink(url: string): boolean {
  if (url.length > 500 || /\s/.test(url)) return false;
  try {
    const u = new URL(url);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !!u.hostname;
  } catch {
    return false;
  }
}

/** Check an exec's edit (blank links and blank exec rows are dropped first). */
export function checkClubUpdate(input: ClubUpdate): Checked<ClubUpdate> {
  const errors: string[] = [];
  const description = input.description.replace(/\r\n/g, '\n').trim();
  const announcements = input.announcements.replace(/\r\n/g, '\n').trim();
  const clubEmail = input.clubEmail.trim().toLowerCase();
  const links = input.links.map((l) => l.trim()).filter(Boolean);
  const execs = input.execs
    .map((e) => ({ name: e.name.trim(), role: e.role.trim(), email: e.email.replace(/\s+/g, '').toLowerCase(), showEmail: e.showEmail }))
    .filter((e) => e.name || e.role || e.email);

  if (description.length > MAX_DESCRIPTION) errors.push(`Keep the description to ${MAX_DESCRIPTION} characters or fewer.`);
  if (announcements.length > MAX_DESCRIPTION) errors.push(`Keep the announcements to ${MAX_DESCRIPTION} characters or fewer.`);
  if (clubEmail && !EMAIL.test(clubEmail)) errors.push('Check the club email address.');
  if (!input.categories.length) errors.push('Choose a category.');
  if (new Set(input.categories).size > 1) errors.push('Choose one category.');
  if (input.categories.some((c) => !CATEGORY_IDS.has(c))) errors.push('Choose categories from the list.');
  if (!input.campuses.length) errors.push("Choose your club's campus: London, Windsor or both.");
  if (input.campuses.some((c) => !CAMPUSES.includes(c))) errors.push('Choose London, Windsor or both.');
  if (links.length > MAX_LINKS) errors.push(`Add at most ${MAX_LINKS} social links.`);
  links.forEach((l) => {
    if (!webLink(l)) errors.push(`"${l.slice(0, 80)}" isn't a web link. Links must start with https:// or http://.`);
  });
  if (execs.length > MAX_EXECS) errors.push(`List at most ${MAX_EXECS} execs.`);
  execs.forEach((e, i) => {
    if (!e.name) errors.push(`Exec ${i + 1}: add a name.`);
    if (e.name.length > 200 || e.role.length > 200) errors.push(`Exec ${i + 1}: keep the name and role under 200 characters.`);
    if (e.email && !EMAIL.test(e.email)) errors.push(`Exec ${i + 1}: check the email address.`);
    if (e.showEmail && !e.email) errors.push(`Exec ${i + 1}: add an email to show it on the club page.`);
  });

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      description,
      announcements,
      clubEmail,
      campuses: CAMPUSES.filter((c) => input.campuses.includes(c)),
      categories: [...new Set(input.categories)],
      links,
      execs,
    },
  };
}

/** The edit form's fields, as posted. Exec rows are keyed by `exec_key` so rows added in the
 *  browser keep their checkboxes straight. */
export function clubUpdateFromForm(form: FormData): ClubUpdate {
  const text = (name: string) => String(form.get(name) ?? '');
  const all = (name: string) => form.getAll(name).map(String);
  return {
    description: text('description'),
    announcements: text('announcements'),
    clubEmail: text('club_email'),
    campuses: all('campus') as Campus[],
    categories: all('category') as ClubCategory[],
    links: all('link'),
    execs: all('exec_key')
      .filter((k) => /^\d{1,4}$/.test(k))
      .map((k) => ({
        name: text(`exec_name_${k}`),
        role: text(`exec_role_${k}`),
        email: text(`exec_email_${k}`),
        showEmail: form.get(`exec_show_${k}`) === 'on',
      })),
  };
}

/** A logo upload's problem, or null when it's fine (or there is none). */
export function checkLogo(file: File | null): string | null {
  if (!file || file.size === 0) return null;
  if (!LOGO_TYPES[file.type]) return 'The logo must be a PNG, JPG or WebP image.';
  if (file.size > MAX_LOGO_BYTES) return 'The logo must be 2 MB or smaller.';
  return null;
}

export interface ClubForEdit extends ClubDetail {
  id: string;
  clubEmail: string;
  editExecs: ExecInput[];
}

/** A club with its full exec rows (emails included), which RLS shows only to its editors
 *  and club admins. Null when there's no such club or the reader can't see it. */
export async function getClubForEdit(client: SupabaseClient, slug: string, supabaseUrl?: string): Promise<ClubForEdit | null> {
  const club = await getClub(client, slug, supabaseUrl);
  if (!club?.id) return null;
  const [{ data: row, error }, { data: execs, error: execError }] = await Promise.all([
    client.from('clubs').select('club_email').eq('id', club.id).maybeSingle(),
    client.from('club_execs').select('name, role_title, email, show_contact, position').eq('club_id', club.id).order('position'),
  ]);
  if (error) throw new Error(`club: ${error.message}`);
  if (execError) throw new Error(`club execs: ${execError.message}`);
  return {
    ...club,
    id: club.id,
    clubEmail: (row as { club_email: string | null } | null)?.club_email ?? '',
    editExecs: ((execs ?? []) as { name: string; role_title: string; email: string | null; show_contact: boolean }[]).map((e) => ({
      name: e.name,
      role: e.role_title,
      email: e.email ?? '',
      showEmail: e.show_contact,
    })),
  };
}

/** Save an exec's checked edit in one database step, as the signed-in user (RLS decides). */
export async function saveClub(
  client: SupabaseClient,
  clubId: string,
  input: ClubUpdate,
  logoPath?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const fields: Record<string, unknown> = {
    description: input.description,
    announcements: input.announcements,
    club_email: input.clubEmail,
    campuses: input.campuses,
    categories: input.categories,
    links: input.links,
    execs: input.execs.map((e) => ({ name: e.name, role_title: e.role, email: e.email, show_contact: e.showEmail })),
  };
  if (logoPath !== undefined) fields.logo_path = logoPath;
  const { error } = await client.rpc('save_club', { club: clubId, fields });
  if (!error) return { ok: true };
  console.error('save_club', error.code, error.message);
  if (error.code === '42501') return { ok: false, error: "You can only edit your own club's page." };
  if (error.code === '23514') return { ok: false, error: 'Something in the form was refused. Check the links and email addresses, then save again.' };
  return { ok: false, error: "Couldn't save. Please try again in a minute." };
}

export interface MyClub {
  slug: string;
  name: string;
  /** On the club's roster, so they edit its public page too. */
  canEdit: boolean;
}

/** The clubs the signed-in user is an exec of or helps with, for "My clubs". */
export async function myClubs(client: SupabaseClient): Promise<MyClub[]> {
  const { data, error } = await client.rpc('my_clubs');
  if (error) return [];
  return ((data ?? []) as { slug: string; name: string; can_edit?: boolean }[]).map((c) => ({ slug: c.slug, name: c.name, canEdit: c.can_edit === true }));
}
