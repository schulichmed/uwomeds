/** Roles, matching the database enum `public.app_role` (supabase/migrations). */
export type AppRole = 'student' | 'page_editor' | 'booking_admin' | 'community_admin' | 'research_editor' | 'elections_manager' | 'finance_admin' | 'calendar_editor' | 'site_admin';

export const APP_ROLES: readonly AppRole[] = ['student', 'page_editor', 'booking_admin', 'community_admin', 'research_editor', 'elections_manager', 'finance_admin', 'calendar_editor', 'site_admin'];

/** How each role is named on the admin pages. */
export const ROLE_LABEL: Record<AppRole, string> = {
  student: 'Student',
  page_editor: 'Page editor',
  booking_admin: 'Booking admin',
  community_admin: 'Community admin',
  research_editor: 'Research editor (VP Academic)',
  elections_manager: 'Elections (President or CRO)',
  finance_admin: 'Finance (VP Finance)',
  calendar_editor: 'Calendar editor',
  site_admin: 'Site admin (IT Director)',
};

interface GuardCtx {
  url: URL;
  locals: App.Locals;
  redirect: (path: string, status?: 301 | 302 | 303 | 307 | 308) => Response;
}

/** Signed out: redirect to sign-in, then back. Signed in: null (carry on). */
export function requireUser(ctx: GuardCtx): Response | null {
  if (ctx.locals.user) return null;
  const next = ctx.url.pathname + ctx.url.search;
  return ctx.redirect(`/login/?next=${encodeURIComponent(next)}`, 303);
}

/** Whether the signed-in user holds any of `roles`: their own role or one from their council
 *  mailbox (supabase/migrations/*_council_mailboxes.sql). False when signed out or blocked. */
export function can(locals: Pick<App.Locals, 'roles'>, ...roles: AppRole[]): boolean {
  return (locals.roles ?? []).some((r) => roles.includes(r));
}

/** Signed out: as requireUser. Signed in with none of `roles`: 403. */
export function requireRole(ctx: GuardCtx, ...roles: AppRole[]): Response | null {
  const signedOut = requireUser(ctx);
  if (signedOut) return signedOut;
  if (can(ctx.locals, ...roles)) return null;
  return new Response('Not allowed', { status: 403 });
}
