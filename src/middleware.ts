/** Sets Astro.locals.user, Astro.locals.role and Astro.locals.roles on server routes from the Supabase session,
 *  and adds the security headers to every server-rendered response (plan Task 30). */
import { defineMiddleware } from 'astro:middleware';
import { clearWhoCookie, createServerClient, NAV_COOKIE, WHO_COOKIE } from './lib/supabase';
import { refreshNav } from './lib/nav';
import type { AppRole } from './lib/auth';
import { applyHeaders, isIndexableHost, NOINDEX_HEADERS, SITE_HEADERS } from './lib/security-headers';

export const onRequest = defineMiddleware(async (ctx, next) => {
  ctx.locals.user = null;
  ctx.locals.role = null;
  ctx.locals.roles = [];
  if (ctx.isPrerendered) return next();

  const supabase = createServerClient(ctx);
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    if (data.user?.email) {
      ctx.locals.user = { id: data.user.id, email: data.user.email };
      const { data: roles } = await supabase.rpc('current_app_roles');
      ctx.locals.roles = (roles as AppRole[] | null) ?? [];
      ctx.locals.role = ctx.locals.roles[0] ?? null;
      // The header's "My club" and "Admin" links, when the display cookie has expired.
      // Also when it is from before the tour of your role (no "areas" in it).
      if (!ctx.cookies.get(NAV_COOKIE)?.value.includes('areas')) await refreshNav(ctx, supabase, ctx.locals.roles);
    }
  }
  // Keep the display cookie honest: drop it when there's no session.
  if (!ctx.locals.user && ctx.cookies.has(WHO_COOKIE)) clearWhoCookie(ctx);
  const res = await next();
  // Only uwomeds.com is indexed; the beta and every other address say noindex.
  const headers = isIndexableHost(ctx.url.hostname) ? SITE_HEADERS : { ...SITE_HEADERS, ...NOINDEX_HEADERS };
  try {
    applyHeaders(res, headers);
    return res;
  } catch {
    // Some responses (e.g. Response.redirect) have immutable headers: copy, then add.
    const copy = new Response(res.body, res);
    applyHeaders(copy, headers);
    return copy;
  }
});
