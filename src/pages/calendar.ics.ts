/** The events calendar as a subscription feed (plan Task 11): GET /calendar.ics, optionally
 *  ?campus=london|windsor and ?category=a,b. Events from 60 days ago onward, cancelled ones
 *  included for 30 days so subscribed apps remove them. */
import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import { EVENT_COLUMNS, filterEvents, parseFilter, toIcs, type CalEvent } from '../lib/calendar';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  const env = ctx.locals.runtime?.env;
  if (!env?.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return new Response('Not set up', { status: 503 });
  // Signed out on purpose: everyone gets the same public feed, so it can be cached.
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const filter = parseFilter(ctx.url.searchParams);
  const since = new Date(Date.now() - 60 * 86400e3).toISOString();
  const { data, error } = await supabase.from('events').select(EVENT_COLUMNS).gte('starts_at', since).order('starts_at').limit(2000);
  if (error) {
    console.error('calendar feed', error.code, error.message);
    return new Response('The calendar could not be loaded. Try again later.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  const name = filter.campus === 'london' ? 'Schulich events (London)' : filter.campus === 'windsor' ? 'Schulich events (Windsor)' : 'Schulich student events';
  const body = toIcs(filterEvents((data ?? []) as CalEvent[], filter), { name, url: `${ctx.url.origin}/calendar/` });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="uwomeds-events.ics"',
      'Cache-Control': 'public, max-age=900',
    },
  });
};
