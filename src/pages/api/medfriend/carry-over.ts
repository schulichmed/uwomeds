/**
 * The first half of the progress carry-over (plan Task 29). The moved notice on the old
 * MedFriend address posts the reader's localStorage progress here, signed out and without
 * cookies; the site keeps it for an hour and returns a one-time token. The carry-over page
 * (/medfriend-carry-over/?t=) then merges it into the signed-in account.
 *   POST { "<key>": "<JSON text>", ... }   200 { token }
 * CORS: only the old MedFriend origin, never with credentials.
 */
import type { APIRoute } from 'astro';
import { createServerClient } from '../../../lib/supabase';
import { allowedOrigins, cleanPayload, MAX_PAYLOAD_CHARS } from '../../../lib/carry-over';

export const prerender = false;

function corsFor(request: Request, extra?: string): Record<string, string> | null {
  const origin = request.headers.get('origin');
  if (!origin || !allowedOrigins(extra).includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

const json = (body: unknown, status: number, cors: Record<string, string> | null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(cors ?? {}) },
  });

export const OPTIONS: APIRoute = ({ request, locals }) => {
  const cors = corsFor(request, locals.runtime?.env?.MEDFRIEND_OLD_ORIGIN);
  return new Response(null, { status: cors ? 204 : 403, headers: cors ?? {} });
};

export const POST: APIRoute = async (ctx) => {
  const { request, locals } = ctx;
  const cors = corsFor(request, locals.runtime?.env?.MEDFRIEND_OLD_ORIGIN);
  if (!cors) return json({ error: 'Not allowed.' }, 403, null);
  if (!/^application\/json\b/.test(request.headers.get('content-type') ?? '')) return json({ error: 'Bad request.' }, 400, cors);

  const text = await request.text();
  if (text.length > MAX_PAYLOAD_CHARS) return json({ error: 'Too large.' }, 413, cors);
  let payload: Record<string, unknown> | null = null;
  try {
    payload = cleanPayload(JSON.parse(text));
  } catch {
    payload = null;
  }
  if (!payload) return json({ error: 'No progress to carry.' }, 400, cors);

  const supabase = createServerClient(ctx);
  if (!supabase) return json({ error: 'Not set up.' }, 503, cors);
  const { data, error } = await supabase.rpc('medfriend_carryover_put', { entry_payload: payload });
  if (error || typeof data !== 'string') return json({ error: 'Could not keep your progress.' }, 502, cors);
  return json({ token: data }, 200, cors);
};

export const ALL: APIRoute = ({ request, locals }) =>
  json({ error: 'Not allowed.' }, 405, corsFor(request, locals.runtime?.env?.MEDFRIEND_OLD_ORIGIN));
