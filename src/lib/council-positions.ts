/** Council position pages (Noor, 2026-12-22): /council/<slug>/ for each council mailbox, with
 *  the members holding it, the shared email, and two short texts written once a year at
 *  handover: what the role does and how to get involved. The texts are a content_items row
 *  tagged with the mailbox (supabase/migrations/*_council_positions.sql), so every save keeps a
 *  version. Who edits: the position's own mailbox account, page editors and the IT Director.
 *  The database enforces it; the checks here only decide what to show. */
import type { SupabaseClient } from '@supabase/supabase-js';
import { can } from './auth';
import { checkData, type CouncilData, type Item } from './content';
import { mailboxForRole, type CouncilMailbox } from './council-mailboxes';

/** The council members whose role belongs to this mailbox, in council-list order. */
export function membersFor<T extends { data: CouncilData }>(members: T[], email: string): T[] {
  return members.filter((m) => mailboxForRole(m.data.role) === email);
}

/** The position page for a council member's role, or null (no mailbox, e.g. Social Media). */
export function positionFor(role: string, mailboxes: CouncilMailbox[]): CouncilMailbox | null {
  const email = mailboxForRole(role);
  return (email && mailboxes.find((m) => m.email === email)) || null;
}

/** Whether the signed-in user may edit this position's page. Blocked accounts hold no roles. */
export function canEditPosition(locals: Pick<App.Locals, 'user' | 'roles'>, email: string): boolean {
  if (!locals.user) return false;
  if (can(locals, 'page_editor', 'site_admin')) return true;
  return (locals.roles ?? []).length > 0 && locals.user.email?.trim().toLowerCase() === email;
}

/** The position's texts. Null client, no row or a failed read: null (an empty page). */
export async function loadPosition(client: SupabaseClient | null, email: string): Promise<Item<'position'> | null> {
  if (!client) return null;
  const { data, error } = await client
    .from('content_items')
    .select('id, slug, position, data, updated_at')
    .eq('collection', 'position')
    .eq('mailbox', email)
    .maybeSingle();
  if (error) {
    console.error('position', error.code, error.message);
    return null;
  }
  if (!data) return null;
  const r = data as { id: string; slug: string; position: number; data: unknown; updated_at: string };
  const d = checkData('position', r.data);
  return d ? { id: r.id, slug: r.slug, position: r.position, data: d, updatedAt: r.updated_at } : null;
}
