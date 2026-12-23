/**
 * MedFriend's Western-only sets on uwomeds.com: the Course Modules questions and the class
 * ECGs. Called by public/medfriend-account.js, which gives MedFriend's sync.js its gated().
 *   GET ?block=B   the block's rows, as uploaded: a JSON array
 *                  401 signed out, 403 blocked or not a Western account,
 *                  404 not uploaded yet (the page then shows the public questions only),
 *                  400 not a block name, 502 Storage failed
 * The files sit in the private Storage bucket `medfriend-gated`; the reader's own session
 * reads them, so the bucket's policy decides. Never cached.
 */
import type { APIRoute } from 'astro';
import { createServerClient } from '../../../lib/supabase';
import { canReadGated, GATED_BUCKET, gatedFile, isGatedBlock } from '../../../lib/medfriend-gated';

export const prerender = false;

const NO_STORE = 'private, no-store';
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': NO_STORE },
  });

export const GET: APIRoute = async (ctx) => {
  const { locals, url } = ctx;
  const supabase = createServerClient(ctx);
  if (!supabase || !locals.user) return json({ error: 'Sign in first.' }, 401);
  if (!canReadGated(locals.user, locals.role)) return json({ error: 'Course material needs a Western account.' }, 403);

  const block = url.searchParams.get('block') ?? '';
  if (!isGatedBlock(block)) return json({ error: 'Unknown block.' }, 400);

  const { data, error } = await supabase.storage.from(GATED_BUCKET).download(gatedFile(block));
  if (error || !data) {
    const status = String((error as { statusCode?: string | number } | null)?.statusCode ?? '');
    if (status === '404' || status === '400' || /not found/i.test(error?.message ?? '')) return json({ error: 'Not uploaded.' }, 404);
    return json({ error: 'Could not read the set.' }, 502);
  }
  // Passed through as uploaded: parsing a 6 MB file would only cost the Worker time.
  return new Response(data.stream(), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': NO_STORE },
  });
};
