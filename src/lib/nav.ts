/** The header's "My club" and "Admin" links for a real sign-in (plan Task 6). */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AstroCookies } from 'astro';
import type { AppRole } from './auth';
import { myClubs } from './clubs';
import { setNavCookie } from './supabase';

interface Ctx {
  request: Request;
  cookies: AstroCookies;
  locals: App.Locals;
}

/** Roles that see the Admin link. */
export const ADMIN_ROLES: readonly AppRole[] = ['page_editor', 'booking_admin', 'community_admin', 'research_editor', 'elections_manager', 'finance_admin', 'calendar_editor', 'site_admin'];

export async function refreshNav(ctx: Ctx, client: SupabaseClient, roles: readonly AppRole[] | null): Promise<void> {
  const clubs = await myClubs(client);
  setNavCookie(ctx, { clubs: clubs.slice(0, 5).map(({ slug, name }) => ({ slug, name })), admin: (roles ?? []).some((r) => ADMIN_ROLES.includes(r)) });
}
