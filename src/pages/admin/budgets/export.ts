/** Club budgets as CSV for finance's spreadsheet: one row per club, or with ?lines=1 one row
 *  per cost line and other request. Finance admins and the IT Director only. */
import type { APIRoute } from 'astro';
import { requireRole } from '../../../lib/auth';
import { toCsv } from '../../../lib/budget';
import { linesCsvRows, loadBudgets, summaryCsvRows, yearParam } from '../../../lib/budget-admin';
import { academicYear } from '../../../lib/club-forms';
import { createServerClient } from '../../../lib/supabase';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  const denied = requireRole(ctx, 'finance_admin', 'site_admin');
  if (denied) return denied;
  const supabase = createServerClient(ctx);
  if (!supabase) return new Response('Not set up', { status: 503 });
  const year = yearParam(ctx.url.searchParams.get('year'), academicYear());
  const lines = ctx.url.searchParams.get('lines') === '1';
  let csv: string;
  try {
    const rows = await loadBudgets(supabase, year);
    csv = toCsv(lines ? linesCsvRows(rows, year) : summaryCsvRows(rows, year));
  } catch (err) {
    console.error(err);
    return new Response("The budgets couldn't load. Please try again in a minute.", { status: 503 });
  }
  return new Response('\uFEFF' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="club-budgets-${year}${lines ? '-lines' : ''}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
};
