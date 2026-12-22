/** One export for one academic year: a CSV, or for a file set the list of its files with
 *  10-minute links (the page's script fetches them and builds the zip in the browser). */
import type { APIRoute } from 'astro';
import { requireUser } from '../../../lib/auth';
import { yearParam } from '../../../lib/budget-admin';
import { academicYear } from '../../../lib/club-forms';
import { loadSet, rowsToCsv, setsFor, signedFiles } from '../../../lib/export';
import { createServerClient } from '../../../lib/supabase';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  const signedOut = requireUser(ctx);
  if (signedOut) return signedOut;
  const set = setsFor(ctx.locals.roles).find((s) => s.id === ctx.url.searchParams.get('set'));
  if (!set) return new Response('Not allowed', { status: 403 });
  const supabase = createServerClient(ctx);
  if (!supabase) return new Response('Not set up', { status: 503 });
  const year = yearParam(ctx.url.searchParams.get('year'), academicYear());
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    if (set.files) {
      const files = await signedFiles(supabase, set, year);
      return new Response(JSON.stringify({ files, zip: `uwomeds-${set.id}-${year}.zip` }), {
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    const csv = rowsToCsv(await loadSet(supabase, set, year));
    return new Response('\uFEFF' + csv, {
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="uwomeds-${set.id}-${year}.csv"`,
      },
    });
  } catch (err) {
    console.error(err);
    return new Response("The export couldn't load. Please try again in a minute.", { status: 503 });
  }
};
