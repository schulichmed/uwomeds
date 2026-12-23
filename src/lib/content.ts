/** Council content (plan Task 15): pages, council members, documents, sponsors and updates,
 *  stored in Supabase `content_items`, which page editors change on the site (Task 16).
 *  Without Supabase, or before a row exists, the built-in text in src/data is used. */
import type { SupabaseClient } from '@supabase/supabase-js';
import { COUNCIL } from '../data/council';
import { COUNCIL_PAGES, DOCUMENTS } from '../data/pages';
import { POLICY_PAGES } from '../data/policies';

export type Collection = 'page' | 'update' | 'document' | 'sponsor' | 'council' | 'position';

export interface PageData { title: string; body_md: string }
export interface CouncilData { name: string; role: string; photo_path?: string }
export interface DocumentData { title: string; category?: string; file_path?: string; url?: string }
export interface SponsorData { name: string; logo_path?: string; url?: string; tier?: string }
export interface UpdateData { title: string; date: string; body_md: string; attachment_path?: string }
/** A council position's page (src/lib/council-positions.ts): what the role does, how to get involved. */
export interface PositionData { about_md?: string; involved_md?: string }

interface DataFor {
  page: PageData;
  council: CouncilData;
  document: DocumentData;
  sponsor: SponsorData;
  update: UpdateData;
  position: PositionData;
}

export interface Item<C extends Collection> {
  id: string | null;
  slug: string;
  position: number;
  data: DataFor[C];
  updatedAt: string | null;
}

const MAX_TEXT = 100_000;
const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const opt = (v: unknown, max = 500) => str(v, max) || undefined;
const webOrSite = (v: unknown) => {
  const s = str(v, 2000);
  return /^https?:\/\//i.test(s) || /^\/[^/\\]/.test(s) ? s : undefined;
};

/** Checks a row's data for its collection; null when it can't be shown. */
export function checkData<C extends Collection>(collection: C, raw: unknown): DataFor[C] | null {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  let out: unknown = null;
  switch (collection) {
    case 'page': {
      const title = str(d.title, 200);
      out = title ? { title, body_md: str(d.body_md, MAX_TEXT) } : null;
      break;
    }
    case 'council': {
      const name = str(d.name, 200);
      const role = str(d.role, 200);
      out = name && role ? { name, role, photo_path: opt(d.photo_path) } : null;
      break;
    }
    case 'document': {
      const title = str(d.title, 300);
      const url = webOrSite(d.url);
      const file_path = opt(d.file_path);
      out = title && (url || file_path) ? { title, category: opt(d.category, 100), url, file_path } : null;
      break;
    }
    case 'sponsor': {
      const name = str(d.name, 200);
      out = name ? { name, url: webOrSite(d.url), logo_path: opt(d.logo_path), tier: opt(d.tier, 50) } : null;
      break;
    }
    case 'update': {
      const title = str(d.title, 300);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(str(d.date, 10)) ? str(d.date, 10) : '';
      out = title && date ? { title, date, body_md: str(d.body_md, MAX_TEXT), attachment_path: opt(d.attachment_path) } : null;
      break;
    }
    case 'position': {
      out = { about_md: opt(d.about_md, MAX_TEXT), involved_md: opt(d.involved_md, MAX_TEXT) };
      break;
    }
  }
  return out as DataFor[C] | null;
}

/** The built-in content, used without Supabase and as the first load (scripts/content-to-sql.mjs). */
export function builtIn<C extends Collection>(collection: C): Item<C>[] {
  const make = (slug: string, position: number, data: unknown) => ({ id: null, slug, position, data, updatedAt: null }) as Item<C>;
  switch (collection) {
    case 'page':
      return [...COUNCIL_PAGES, ...POLICY_PAGES].map((p, i) => make(p.slug, i, { title: p.title, body_md: p.body }));
    case 'council':
      return COUNCIL.map((m, i) => make(`member-${i + 1}`, i, { name: m.name, role: m.role }));
    case 'document':
      return DOCUMENTS.map((d, i) => make(d.slug, i, { title: d.title, url: d.url }));
    default:
      return [];
  }
}

interface Row { id: string; slug: string; position: number; data: unknown; updated_at: string }

/** Every shown item of a collection, in order. Null client or a failed read: the built-in list. */
export async function listCollection<C extends Collection>(client: SupabaseClient | null, collection: C): Promise<Item<C>[]> {
  if (!client) return builtIn(collection);
  const { data, error } = await client
    .from('content_items')
    .select('id, slug, position, data, updated_at')
    .eq('collection', collection)
    .order('position')
    .order('slug');
  if (error) {
    console.error('content', collection, error.code, error.message);
    return builtIn(collection);
  }
  const rows = (data ?? []) as Row[];
  if (!rows.length) return builtIn(collection);
  return rows.flatMap((r) => {
    const d = checkData(collection, r.data);
    return d ? [{ id: r.id, slug: r.slug, position: r.position, data: d, updatedAt: r.updated_at }] : [];
  });
}

/** One item by slug; falls back to the built-in item when there's no row. */
export async function getItem<C extends Collection>(client: SupabaseClient | null, collection: C, slug: string): Promise<Item<C> | null> {
  const fallback = () => builtIn(collection).find((i) => i.slug === slug) ?? null;
  if (!client) return fallback();
  const { data, error } = await client
    .from('content_items')
    .select('id, slug, position, data, updated_at')
    .eq('collection', collection)
    .eq('slug', slug)
    .maybeSingle();
  if (error) {
    console.error('content', collection, slug, error.code, error.message);
    return fallback();
  }
  if (!data) return fallback();
  const r = data as Row;
  const d = checkData(collection, r.data);
  return d ? { id: r.id, slug: r.slug, position: r.position, data: d, updatedAt: r.updated_at } : fallback();
}

/** A public address for an uploaded file in the site-media bucket, or a site/web link as is. */
export function mediaUrl(supabaseUrl: string | undefined, path: string | undefined): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
  return supabaseUrl ? `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/site-media/${path.split('/').map(encodeURIComponent).join('/')}` : undefined;
}
