/** Council role mailboxes, read from the database (anyone may read them), with the built-in
 *  list when it can't be read. See src/data/council-mailboxes.ts. */
import type { SupabaseClient } from '@supabase/supabase-js';
import { APP_ROLES, type AppRole } from './auth';
import { COUNCIL_MAILBOXES, type CouncilMailbox } from '../data/council-mailboxes';

export { COUNCIL_MAILBOXES, mailboxForRole, type CouncilMailbox } from '../data/council-mailboxes';

const isRole = (r: unknown): r is AppRole => typeof r === 'string' && (APP_ROLES as readonly string[]).includes(r);

export async function loadCouncilMailboxes(client: SupabaseClient | null): Promise<CouncilMailbox[]> {
  if (!client) return COUNCIL_MAILBOXES;
  const { data, error } = await client.from('council_mailboxes').select('position, email, slug, roles').order('sort');
  if (error || !data?.length) {
    if (error) console.error('council mailboxes', error.code, error.message);
    return COUNCIL_MAILBOXES;
  }
  return (data as { position: string; email: string; slug: string | null; roles: unknown[] | null }[]).map((r) => ({
    position: r.position, email: r.email, slug: r.slug ?? COUNCIL_MAILBOXES.find((m) => m.email === r.email)?.slug ?? '',
    roles: (r.roles ?? []).filter(isRole),
  })).filter((m) => m.slug);
}

const TIER = /\b(senior|sr|intermediate|junior|jr)\b\.?/i;
const tierRank = (role: string) => {
  const t = role.match(TIER)?.[1].toLowerCase();
  return t === 'intermediate' ? 1 : t === 'junior' || t === 'jr' ? 2 : 0;
};
const tierGroup = (role: string) => role.replace(TIER, '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Keeps the list's order, but puts the holders of one role together where the role first appears,
 * Senior (or the plain role) first, then Intermediate, then Junior (Noor, 2026-12-22: "always put Sr
 * role first then Jr").
 */
export function seniorFirst<T>(items: T[], roleOf: (item: T) => string): T[] {
  const firstAt = new Map<string, number>();
  items.forEach((it, i) => {
    const g = tierGroup(roleOf(it));
    if (!firstAt.has(g)) firstAt.set(g, i);
  });
  return items
    .map((it, i) => ({ it, i, g: firstAt.get(tierGroup(roleOf(it)))!, r: tierRank(roleOf(it)) }))
    .sort((a, b) => a.g - b.g || a.r - b.r || a.i - b.i)
    .map((x) => x.it);
}
