/**
 * Club budgets (Noor, 2026-12-21): the council's "Clubs Budget and Update Requests" spreadsheet
 * as a form. Up to 5 events, each with up to 15 cost lines, plus up to 15 other ("miscellaneous")
 * requests. Cost per item stays free text, as on the spreadsheet ("20-25"); each line's total is
 * a dollar amount, and the total requested is every line total added up (club fees are not part
 * of it, as on the spreadsheet). The database checks and adds up everything again
 * (save_club_budget); the checks here are for the form's messages.
 *
 * Pure functions only: the browser script (src/scripts/budget.ts) uses them too.
 */

export const MAX_EVENTS = 5;
export const MAX_LINES = 15;
export const MAX_MISC = 15;
export const MAX_EXECS = 60;
export const MAX_MONEY = 1_000_000;

export type BudgetStatus = 'draft' | 'submitted' | 'allocated' | 'declined';
export const STATUS_LABEL: Record<BudgetStatus, string> = {
  draft: 'Draft, not sent',
  submitted: 'Sent, waiting for the VP Finance',
  allocated: 'Allocated',
  declined: 'Not funded',
};

export interface CostLine { item: string; cost: string; total: number | null }
export interface BudgetEvent {
  name: string;
  date: string;
  location: string;
  london: string;
  windsor: string;
  description: string;
  lines: CostLine[];
}
export interface MiscLine { item: string; quantity: string; cost: string; justification: string; total: number | null }
export interface BudgetExec { name: string; email: string }
export interface BudgetData {
  club_name: string;
  short_description: string;
  long_description: string;
  execs: BudgetExec[];
  events: BudgetEvent[];
  misc: MiscLine[];
  club_fees: string;
}

/** What the form shows: like BudgetData, but totals are the text as typed. */
export interface FormLine { item: string; cost: string; total: string }
export interface FormEvent extends Omit<BudgetEvent, 'lines'> { lines: FormLine[] }
export interface FormMisc extends Omit<MiscLine, 'total'> { total: string }
export interface BudgetForm {
  club_name: string;
  short_description: string;
  long_description: string;
  execs: string;
  events: FormEvent[];
  misc: FormMisc[];
  club_fees: string;
}

export type Errors = Record<string, string>;

/**
 * A dollar amount as typed: "$1,100", "1100.5", " 60 ". Blank is null; anything else that isn't
 * a plain amount (a range like "20-25", "abc", a third decimal) is NaN.
 */
export function parseMoney(text: string): number | null {
  const t = text.trim().replace(/^\$\s*/, '').replace(/,(?=\d{3}(\D|$))/g, '');
  if (!t) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return Number.NaN;
  const n = Number(t);
  return n > MAX_MONEY ? Number.NaN : n;
}

/** Cents, so adding money never drifts ("0.1 + 0.2"). */
const cents = (n: number) => Math.round(n * 100);

export function sumMoney(values: readonly (number | null)[]): number {
  return values.reduce<number>((acc, v) => acc + (v !== null && Number.isFinite(v) ? cents(v) : 0), 0) / 100;
}

/** "$1,234.50", or "$1,234" for a whole amount. */
export function formatMoney(n: number): string {
  const whole = Number.isInteger(n);
  return n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
}

export interface Totals { events: number[]; misc: number; total: number }

export function budgetTotals(data: Pick<BudgetData, 'events' | 'misc'>): Totals {
  const events = data.events.map((e) => sumMoney(e.lines.map((l) => l.total)));
  const misc = sumMoney(data.misc.map((m) => m.total));
  return { events, misc, total: sumMoney([...events, misc]) };
}

/** The totals of the form as typed; amounts that don't read as dollars count as 0. */
export function formTotals(form: Pick<BudgetForm, 'events' | 'misc'>): Totals {
  const m = (t: string) => {
    const n = parseMoney(t);
    return n === null || Number.isNaN(n) ? null : n;
  };
  return budgetTotals({
    events: form.events.map((e) => ({ ...e, lines: e.lines.map((l) => ({ item: l.item, cost: l.cost, total: m(l.total) })) })),
    misc: form.misc.map((x) => ({ ...x, total: m(x.total) })),
  });
}

// ---- Field names: one place, so the page, the parser and the script agree. ----

export const field = {
  event: (i: number, k: keyof Omit<FormEvent, 'lines'>) => `ev${i}_${k}`,
  line: (i: number, j: number, k: keyof FormLine) => `ev${i}_l${j}_${k}`,
  misc: (j: number, k: keyof FormMisc) => `m${j}_${k}`,
};

const EVENT_TEXT: readonly [keyof Omit<FormEvent, 'lines'>, number, string][] = [
  ['name', 200, 'Event name'],
  ['date', 100, 'Event date'],
  ['location', 200, 'Location'],
  ['london', 50, 'London attendance'],
  ['windsor', 50, 'Windsor attendance'],
  ['description', 3000, 'Event description'],
];
const MISC_TEXT: readonly [keyof Omit<FormMisc, 'total'>, number, string][] = [
  ['item', 200, 'Item'],
  ['quantity', 50, 'Number needed'],
  ['cost', 100, 'Cost per item'],
  ['justification', 2000, 'Justification'],
];

const EMAIL = /[^\s<>(),;]+@[^\s<>(),;]+\.[^\s<>(),;]+/;

/** Execs typed one per line as "Name, email". */
export function parseExecs(text: string): { execs: BudgetExec[]; bad: number[] } {
  const execs: BudgetExec[] = [];
  const bad: number[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = line.match(EMAIL);
    const name = (m ? line.slice(0, m.index) + ' ' + line.slice((m.index ?? 0) + m[0].length) : line)
      .replace(/[<>(),;]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!m || !name) { bad.push(i + 1); return; }
    execs.push({ name: name.slice(0, 200), email: m[0].toLowerCase().slice(0, 254) });
  });
  return { execs, bad };
}

export function execsText(execs: readonly BudgetExec[]): string {
  return execs.map((e) => `${e.name}, ${e.email}`).join('\n');
}

/** The saved budget as the form shows it. */
export function toForm(data: BudgetData): BudgetForm {
  const money = (n: number | null) => (n === null ? '' : String(n));
  return {
    club_name: data.club_name,
    short_description: data.short_description,
    long_description: data.long_description,
    execs: execsText(data.execs),
    events: data.events.map((e) => ({ ...e, lines: e.lines.map((l) => ({ item: l.item, cost: l.cost, total: money(l.total) })) })),
    misc: data.misc.map((m) => ({ ...m, total: money(m.total) })),
    club_fees: data.club_fees,
  };
}

const lineBlank = (l: FormLine) => !l.item && !l.cost && !l.total;
const eventBlank = (e: FormEvent) => !e.name && !e.date && !e.location && !e.london && !e.windsor && !e.description && e.lines.every(lineBlank);
const miscBlank = (m: FormMisc) => !m.item && !m.quantity && !m.cost && !m.justification && !m.total;

/**
 * Read the posted form. Returns what to show again (form, with every slot as typed), what to
 * save (data, empty rows dropped), and the errors. A draft only needs readable amounts and
 * lengths; submitting also needs a club name, an exec, a named event, and an item and a total
 * on every cost line.
 */
export function readBudget(f: FormData, submit: boolean): { form: BudgetForm; data: BudgetData; errors: Errors } {
  const s = (k: string) => String(f.get(k) ?? '').trim();
  const errors: Errors = {};
  const tooLong = (k: string, v: string, max: number, label: string) => {
    if (v.length > max) errors[k] = `${label} can be at most ${max} characters (now ${v.length}).`;
  };
  const money = (k: string, v: string, label: string): number | null => {
    const n = parseMoney(v);
    if (n !== null && Number.isNaN(n)) {
      errors[k] = `${label}: write one amount in dollars, like 250 or 99.50. Put a range like "20-25" in the cost per item.`;
      return null;
    }
    return n;
  };

  const form: BudgetForm = {
    club_name: s('club_name'),
    short_description: s('short_description'),
    long_description: s('long_description'),
    execs: s('execs'),
    club_fees: s('club_fees'),
    events: [],
    misc: [],
  };
  tooLong('club_name', form.club_name, 200, 'The club name');
  tooLong('short_description', form.short_description, 300, 'The short description');
  tooLong('long_description', form.long_description, 5000, 'The long description');
  tooLong('club_fees', form.club_fees, 200, 'Club fees');
  const { execs, bad } = parseExecs(form.execs);
  if (bad.length) errors.execs = `Line ${bad.join(', ')} needs a name and an email.`;
  else if (execs.length > MAX_EXECS) errors.execs = `List at most ${MAX_EXECS} execs.`;

  const data: BudgetData = {
    club_name: form.club_name,
    short_description: form.short_description,
    long_description: form.long_description,
    execs,
    events: [],
    misc: [],
    club_fees: form.club_fees,
  };

  for (let i = 1; i <= MAX_EVENTS; i++) {
    const ev = Object.fromEntries(EVENT_TEXT.map(([k]) => [k, s(field.event(i, k))])) as Omit<FormEvent, 'lines'>;
    const formEvent: FormEvent = { ...ev, lines: [] };
    for (let j = 1; j <= MAX_LINES; j++) {
      formEvent.lines.push({ item: s(field.line(i, j, 'item')), cost: s(field.line(i, j, 'cost')), total: s(field.line(i, j, 'total')) });
    }
    form.events.push(formEvent);
    if (eventBlank(formEvent)) continue;
    EVENT_TEXT.forEach(([k, max, label]) => tooLong(field.event(i, k), ev[k], max, `Event ${i}: ${label.toLowerCase()}`));
    if (submit && !ev.name) errors[field.event(i, 'name')] = `Event ${i}: give the event a name.`;
    const lines: CostLine[] = [];
    formEvent.lines.forEach((l, jj) => {
      const j = jj + 1;
      if (lineBlank(l)) return;
      tooLong(field.line(i, j, 'item'), l.item, 200, 'Item');
      tooLong(field.line(i, j, 'cost'), l.cost, 100, 'Cost per item');
      const total = money(field.line(i, j, 'total'), l.total, `Event ${i}, line ${j} total`);
      if (submit && !l.item) errors[field.line(i, j, 'item')] = `Event ${i}, line ${j}: say what the money is for.`;
      if (submit && !l.total) errors[field.line(i, j, 'total')] = `Event ${i}, line ${j}: give a total.`;
      lines.push({ item: l.item, cost: l.cost, total });
    });
    data.events.push({ ...ev, lines });
  }

  for (let j = 1; j <= MAX_MISC; j++) {
    const m = Object.fromEntries(MISC_TEXT.map(([k]) => [k, s(field.misc(j, k))])) as Omit<FormMisc, 'total'>;
    const formMisc: FormMisc = { ...m, total: s(field.misc(j, 'total')) };
    form.misc.push(formMisc);
    if (miscBlank(formMisc)) continue;
    MISC_TEXT.forEach(([k, max, label]) => tooLong(field.misc(j, k), m[k], max, `Other request ${j}: ${label.toLowerCase()}`));
    const total = money(field.misc(j, 'total'), formMisc.total, `Other request ${j} total`);
    if (submit && !m.item) errors[field.misc(j, 'item')] = `Other request ${j}: name the item.`;
    if (submit && !formMisc.total) errors[field.misc(j, 'total')] = `Other request ${j}: give a total.`;
    data.misc.push({ ...m, total });
  }

  if (submit) {
    if (!data.club_name) errors.club_name = 'Please give the club name.';
    if (!errors.execs && !execs.length) errors.execs = 'List at least one exec with their email.';
    if (!data.events.length && !data.misc.length) errors.requests = 'Add at least one event or other request.';
  }
  return { form, data, errors };
}

/** How many events, lines and other requests to show: the filled ones, and at least one. */
export function shownCounts(form: BudgetForm): { events: number; lines: number[]; misc: number } {
  const lastFilled = <T>(rows: T[], blank: (r: T) => boolean) => {
    for (let k = rows.length - 1; k >= 0; k--) if (!blank(rows[k])) return k + 1;
    return 0;
  };
  return {
    events: Math.max(1, lastFilled(form.events, eventBlank)),
    lines: form.events.map((e) => Math.max(1, lastFilled(e.lines, lineBlank))),
    misc: Math.max(1, lastFilled(form.misc, miscBlank)),
  };
}

/** An empty form with MAX slots, for padding saved data out to every slot. */
export function padForm(form: BudgetForm): BudgetForm {
  const blankLine = (): FormLine => ({ item: '', cost: '', total: '' });
  const events = Array.from({ length: MAX_EVENTS }, (_, i) => {
    const e = form.events[i];
    const lines = Array.from({ length: MAX_LINES }, (_, j) => e?.lines[j] ?? blankLine());
    return e ? { ...e, lines } : { name: '', date: '', location: '', london: '', windsor: '', description: '', lines };
  });
  const misc = Array.from({ length: MAX_MISC }, (_, j) => form.misc[j] ?? { item: '', quantity: '', cost: '', justification: '', total: '' });
  return { ...form, events, misc };
}

/** A short description from a longer one: the whole text if short, else its first sentence. */
export function shortFrom(description: string, max = 300): string {
  const d = description.trim().replace(/\s+/g, ' ');
  if (d.length <= max) return d;
  const first = d.match(/^.+?[.!?](\s|$)/)?.[0].trim() ?? '';
  return first.length <= max ? first : '';
}

/** Saved jsonb back into BudgetData, tolerating anything odd. */
export function fromRow(row: Partial<Record<keyof BudgetData, unknown>>): BudgetData {
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
  const arr = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]).filter((x) => x && typeof x === 'object') : []);
  return {
    club_name: str(row.club_name),
    short_description: str(row.short_description),
    long_description: str(row.long_description),
    club_fees: str(row.club_fees),
    execs: arr(row.execs).map((x) => ({ name: str(x.name), email: str(x.email) })),
    events: arr(row.events).map((e) => ({
      name: str(e.name), date: str(e.date), location: str(e.location), london: str(e.london), windsor: str(e.windsor), description: str(e.description),
      lines: arr(e.lines).map((l) => ({ item: str(l.item), cost: str(l.cost), total: num(l.total) })),
    })),
    misc: arr(row.misc).map((m) => ({
      item: str(m.item), quantity: str(m.quantity), cost: str(m.cost), justification: str(m.justification), total: num(m.total),
    })),
  };
}

// ---- CSV for finance ----

/** One spreadsheet cell. Text a spreadsheet would run as a formula (=, +, -, @) gets a leading '. */
export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v);
  const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

export function toCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
