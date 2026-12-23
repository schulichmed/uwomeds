/**
 * The VP Finance's view of club budgets (/admin/budgets/ and its CSV export): every listed club
 * with this year's budget, if any. Reads run as the signed-in user, so RLS decides (finance
 * admins and the IT Director see every club's).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { STATUS_LABEL, budgetTotals, formatMoney, fromRow, type BudgetData, type BudgetStatus } from './budget';

export interface BudgetRow {
  id: string;
  status: BudgetStatus;
  total_requested: number;
  allocated: number | null;
  finance_note: string;
  submitted_at: string | null;
  submitter_email: string;
  updated_at: string;
  reviewed_at: string | null;
  data: BudgetData;
}

export interface ClubBudget {
  club: { id: string; slug: string; name: string; archived: boolean };
  budget: BudgetRow | null;
}

/** Waiting for review first, then decided, then drafts, then clubs that have not started. */
const ORDER: Record<BudgetStatus | 'none', number> = { submitted: 0, allocated: 1, declined: 2, draft: 3, none: 4 };

export function statusText(b: BudgetRow | null): string {
  return b ? STATUS_LABEL[b.status] : 'Not started';
}

export async function loadBudgets(client: SupabaseClient, year: string): Promise<ClubBudget[]> {
  const [clubs, budgets] = await Promise.all([
    client.from('clubs').select('id, slug, name, archived'),
    client.from('club_budgets').select('*').eq('academic_year', year),
  ]);
  if (clubs.error) throw new Error(`clubs: ${clubs.error.message}`);
  if (budgets.error) throw new Error(`budgets: ${budgets.error.message}`);
  const byClub = new Map<string, BudgetRow>();
  for (const r of (budgets.data ?? []) as Record<string, unknown>[]) {
    byClub.set(String(r.club_id), {
      id: String(r.id),
      status: r.status as BudgetStatus,
      total_requested: Number(r.total_requested ?? 0),
      allocated: r.allocated === null || r.allocated === undefined ? null : Number(r.allocated),
      finance_note: String(r.finance_note ?? ''),
      submitted_at: (r.submitted_at as string | null) ?? null,
      submitter_email: String(r.submitter_email ?? ''),
      updated_at: String(r.updated_at ?? ''),
      reviewed_at: (r.reviewed_at as string | null) ?? null,
      data: fromRow(r),
    });
  }
  return ((clubs.data ?? []) as ClubBudget['club'][])
    // An archived club shows only if it has a budget for the year.
    .filter((c) => !c.archived || byClub.has(c.id))
    .map((club) => ({ club, budget: byClub.get(club.id) ?? null }))
    .sort((a, b) => ORDER[a.budget?.status ?? 'none'] - ORDER[b.budget?.status ?? 'none'] || a.club.name.localeCompare(b.club.name, 'en', { sensitivity: 'base' }));
}

export interface Summary { clubs: number; sent: number; requested: number; allocated: number; waiting: number }

/** Counts and sums over sent budgets (drafts don't count until they're sent). */
export function summarise(rows: readonly ClubBudget[]): Summary {
  const sent = rows.filter((r) => r.budget && r.budget.status !== 'draft');
  const cents = (n: number) => Math.round(n * 100);
  return {
    clubs: rows.length,
    sent: sent.length,
    waiting: sent.filter((r) => r.budget!.status === 'submitted').length,
    requested: sent.reduce((a, r) => a + cents(r.budget!.total_requested), 0) / 100,
    allocated: sent.reduce((a, r) => a + (r.budget!.status === 'allocated' ? cents(r.budget!.allocated ?? 0) : 0), 0) / 100,
  };
}

const day = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)) : '';

/** One row per club, for finance's spreadsheet. */
export function summaryCsvRows(rows: readonly ClubBudget[], year: string): (string | number | null)[][] {
  const out: (string | number | null)[][] = [[
    'Club', 'Academic year', 'Status', 'Events', 'Event costs', 'Other requests', 'Total requested', 'Allocated', 'Club fees', 'Sent on', 'Sent by', 'Note to the club',
  ]];
  for (const { club, budget } of rows) {
    if (!budget) {
      out.push([club.name, year, statusText(null), null, null, null, null, null, null, null, null, null]);
      continue;
    }
    const t = budgetTotals(budget.data);
    const eventCosts = t.events.reduce((a, n) => a + Math.round(n * 100), 0) / 100;
    out.push([
      club.name, year, statusText(budget), budget.data.events.length, eventCosts, t.misc, budget.total_requested,
      budget.status === 'allocated' ? budget.allocated : null, budget.data.club_fees, day(budget.submitted_at), budget.submitter_email, budget.finance_note,
    ]);
  }
  return out;
}

/** One row per cost line and other request, for finance's spreadsheet. */
export function linesCsvRows(rows: readonly ClubBudget[], year: string): (string | number | null)[][] {
  const out: (string | number | null)[][] = [[
    'Club', 'Academic year', 'Status', 'Section', 'Event', 'Event date', 'Location', 'London attendance', 'Windsor attendance',
    'Item', 'Number needed', 'Cost per item', 'Total', 'Justification',
  ]];
  for (const { club, budget } of rows) {
    if (!budget) continue;
    const status = statusText(budget);
    budget.data.events.forEach((e, i) => {
      for (const l of e.lines) {
        out.push([club.name, year, status, `Event ${i + 1}`, e.name, e.date, e.location, e.london, e.windsor, l.item, null, l.cost, l.total, null]);
      }
    });
    for (const m of budget.data.misc) {
      out.push([club.name, year, status, 'Other request', null, null, null, null, null, m.item, m.quantity, m.cost, m.total, m.justification]);
    }
  }
  return out;
}

/** "2026-27" from ?year=, else the given default. */
export function yearParam(value: string | null, fallback: string): string {
  return value && /^\d{4}-\d{2}$/.test(value) && (Number(value.slice(0, 4)) + 1) % 100 === Number(value.slice(5)) ? value : fallback;
}

/** A club's budget for the year in one line, for its dashboard and transition report:
 *  "Sent Oct 30, requested $250", "Requested $250, allocated $200", "Requested $250, not
 *  funded", "Draft saved", or null when not started.
 *  Null too when the reader can't see it (RLS). */
export async function clubBudgetStatus(
  client: SupabaseClient, clubId: string, year: string,
): Promise<{ status: BudgetStatus; requested: number; allocated: number | null; submittedAt: string | null } | null> {
  const { data, error } = await client
    .from('club_budgets').select('status, total_requested, allocated, submitted_at').eq('club_id', clubId).eq('academic_year', year).maybeSingle();
  if (error || !data) return null;
  const r = data as { status: BudgetStatus; total_requested: number | string; allocated: number | string | null; submitted_at: string | null };
  return { status: r.status, requested: Number(r.total_requested ?? 0), allocated: r.allocated === null ? null : Number(r.allocated), submittedAt: r.submitted_at };
}

export function budgetStatusLine(b: Awaited<ReturnType<typeof clubBudgetStatus>>, today: string): string | null {
  if (!b) return null;
  const asked = `Requested ${formatMoney(b.requested)}`;
  if (b.status === 'allocated' && b.allocated !== null) return `${asked}, allocated ${formatMoney(b.allocated)}`;
  if (b.status === 'declined') return `${asked}, not funded`;
  if (b.status === 'submitted' && b.submittedAt) {
    const d = new Date(b.submittedAt);
    const sameYear = today.slice(0, 4) === String(d.getFullYear());
    return `Sent ${d.toLocaleDateString('en-CA', { timeZone: 'America/Toronto', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })}, requested ${formatMoney(b.requested)}`;
  }
  return b.status === 'draft' ? 'Draft saved, not sent yet' : null;
}

/** The email a club gets when the VP Finance decides on its budget (Noor, 2026-12-23): to whoever
 *  sent it, copying the execs listed on it. Link-only beyond the outcome; the note stays on the
 *  budget page. Null when nothing the club needs to hear changed (same status and amount, or the
 *  budget was put back to "sent, not decided"). */
export function budgetDecisionMail(
  before: unknown,
  status: BudgetStatus,
  allocated: number | null,
  origin: string,
): { to: string[]; cc: string[]; subject: string; text: string } | null {
  if (!before || typeof before !== 'object') return null;
  const b = before as {
    status?: string; allocated?: number | string | null; submitter_email?: string | null; execs?: unknown;
    clubs?: { name?: string; slug?: string } | { name?: string; slug?: string }[] | null;
  };
  if (status === 'submitted') return null;
  const was = b.allocated === null || b.allocated === undefined ? null : Number(b.allocated);
  if (b.status === status && (status !== 'allocated' || was === allocated)) return null;
  const club = Array.isArray(b.clubs) ? b.clubs[0] : b.clubs;
  if (!club?.slug) return null;
  const name = (club.name ?? 'Your club').replace(/[\r\n]+/g, ' ');
  const execs = Array.isArray(b.execs)
    ? b.execs.map((e) => String((e as { email?: unknown })?.email ?? '')).filter((e) => e.includes('@'))
    : [];
  const to = b.submitter_email ? [b.submitter_email] : execs.slice(0, 1);
  if (!to.length) return null;
  const outcome =
    status === 'allocated' && allocated !== null
      ? `The VP Finance allocated ${formatMoney(allocated)} to ${name}'s budget.`
      : status === 'declined'
        ? `The VP Finance decided not to fund ${name}'s budget this year.`
        : `The VP Finance opened ${name}'s budget again so you can change it and send it back.`;
  return {
    to,
    cc: execs,
    subject: `Club budget decision: ${name}`,
    text: `${outcome}\n\nSee the budget and any note from the VP Finance: ${origin}/clubs/${club.slug}/budget/\n`,
  };
}
