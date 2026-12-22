/** Sets Astro.locals.user and Astro.locals.role on server routes from the Supabase session,
 *  and adds the security headers to every server-rendered response (plan Task 30). */
import { defineMiddleware } from 'astro:middleware';
import { clearWhoCookie, createServerClient, NAV_COOKIE, WHO_COOKIE } from './lib/supabase';
import { refreshNav } from './lib/nav';
import type { AppRole } from './lib/auth';
import { applyHeaders, isIndexableHost, NOINDEX_HEADERS, SITE_HEADERS } from './lib/security-headers';

export const onRequest = defineMiddleware(async (ctx, next) => {
  ctx.locals.user = null;
  ctx.locals.role = null;
  if (ctx.isPrerendered) return next();

  const supabase = createServerClient(ctx);
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    if (data.user?.email) {
      ctx.locals.user = { id: data.user.id, email: data.user.email };
      const { data: role } = await supabase.rpc('current_app_role');
      ctx.locals.role = (role as AppRole | null) ?? null;
      // The header's "My club" and "Admin" links, when the display cookie has expired.
      if (!ctx.cookies.has(NAV_COOKIE)) await refreshNav(ctx, supabase, ctx.locals.role);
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
