/**
 * MedFriend's visit counter on uwomeds.com. Each MedFriend page sends the random device id it
 * keeps in localStorage (public/medfriend-presence.js, added by scripts/prepare-medfriend.mjs),
 * and the hub shows how many devices have opened MedFriend.
 *   POST { visitor }   200 { total }  (401 signed out, 403 blocked or another site, 400 a bad id)
 * The table keeps the ids only, never the account; see supabase/migrations/*_medfriend_visits.sql.
 */
import type { APIRoute } from 'astro';
import { createServerClient } from '../../../lib/supabase';

export const prerender = false;

/**
 * Added to the stored count before it is shown. The counter on schulichmed.github.io counted in a
 * Cloudflare Worker that no longer answers (2026-12-23), so its total could not be read. Noor
 * recalls it was a little over 3,200; this starts the new count there, as the old Worker started
 * from the 220 visits recorded before it existed.
 */
export const VISITOR_BASELINE = 3200;
const ID = /^[a-z0-9]{8,40}$/;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });

export const POST: APIRoute = async (ctx) => {
  const { request, locals } = ctx;
  const supabase = createServerClient(ctx);
  if (!supabase || !locals.user) return json({ error: 'Sign in first.' }, 401);
  if (!locals.role) return json({ error: 'This account is blocked.' }, 403);

  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin || !/^application\/json\b/.test(request.headers.get('content-type') ?? ''))
    return json({ error: 'Not allowed.' }, 403);

  let visitor: unknown = null;
  try {
    const text = await request.text();
    if (text.length <= 200) visitor = JSON.parse(text)?.visitor;
  } catch {
    visitor = null;
  }
  if (typeof visitor !== 'string' || !ID.test(visitor)) return json({ error: 'bad visitor' }, 400);

  const { data, error } = await supabase.rpc('medfriend_visit', { visitor });
  if (error || data === null || data === undefined) return json({ error: 'Could not count the visit.' }, 502);
  return json({ total: Number(data) + VISITOR_BASELINE });
};

export const ALL: APIRoute = () => json({ error: 'Not allowed.' }, 405);
