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
