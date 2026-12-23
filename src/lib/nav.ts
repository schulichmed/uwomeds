/** The header's "My club" and "Admin" links for a real sign-in (plan Task 6). */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AstroCookies } from 'astro';
import type { AppRole } from './auth';
import { myClubs } from './clubs';
import { setNavCookie } from './supabase';
import { guideAreas } from './guide';
import { loadCouncilMailboxes } from './council-mailboxes';

interface Ctx {
  request: Request;
  cookies: AstroCookies;
  locals: App.Locals;
}

/** Roles that see the Admin link. */
export const ADMIN_ROLES: readonly AppRole[] = ['page_editor', 'booking_admin', 'community_admin', 'research_editor', 'elections_manager', 'finance_admin', 'calendar_editor', 'site_admin'];

/** Also the guide areas and the council position, for the tour of your role (src/data/guide-tours.ts). */
export async function refreshNav(ctx: Ctx, client: SupabaseClient, roles: readonly AppRole[] | null, email = ctx.locals.user?.email): Promise<void> {
  const [clubs, mailboxes] = await Promise.all([myClubs(client), loadCouncilMailboxes(client)]);
  const mine = roles ?? [];
  const areas = guideAreas((...r) => r.some((x) => mine.includes(x)), clubs.length, clubs.filter((c) => c.canEdit).length);
  const position = email ? mailboxes.find((m) => m.email.toLowerCase() === email.toLowerCase())?.position : undefined;
  setNavCookie(ctx, {
    clubs: clubs.slice(0, 5).map(({ slug, name }) => ({ slug, name })),
    admin: mine.some((r) => ADMIN_ROLES.includes(r)),
    areas: Object.entries(areas).filter(([, v]) => v).map(([k]) => k),
    ...(position ? { position } : {}),
  });
}
