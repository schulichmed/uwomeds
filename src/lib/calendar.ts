/**
 * The events calendar (plan Task 11): filters, the month grid, the subscription feed (RFC 5545)
 * and the emails a booking decision sends. Times are stored in UTC and shown in Toronto time.
 */
import { CLUB_CATEGORIES } from '../data/club-categories';
import { CAMPUS_LABEL, TIME_ZONE, formatInstant, torontoToUtc } from './booking';
import type { BookingCampus, Campus } from './types';

export interface CalEvent {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string;
  campuses: Campus[];
  categories: string[];
  status: 'scheduled' | 'cancelled';
  sequence: number;
  updated_at: string;
  booking_id?: string | null;
  edited_by_hand?: boolean;
  series_id?: string | null;
  repeats?: Repeats | null;
  repeat_until?: string | null;
  meeting_url?: string;
}

export const EVENT_COLUMNS =
  'id, title, description, starts_at, ends_at, location, campuses, categories, status, sequence, updated_at, booking_id, edited_by_hand, series_id, repeats, repeat_until, meeting_url';

export type Repeats = 'daily' | 'weekly' | 'biweekly' | 'monthly';

/** The "Repeats" choices, in order. */
export const REPEAT_LABEL: Record<Repeats, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  monthly: 'Monthly',
};

/** "Repeats weekly until Apr 30, 2027" for a repeating event, else ''. */
export function repeatText(e: Pick<CalEvent, 'repeats' | 'repeat_until'>): string {
  if (!e.repeats) return '';
  const what = e.repeats === 'biweekly' ? 'every 2 weeks' : e.repeats;
  if (!e.repeat_until) return `Repeats ${what}`;
  const until = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${e.repeat_until}T12:00:00Z`));
  return `Repeats ${what} until ${until}`;
}

export interface Filter {
  campus?: Campus;
  categories?: string[];
}

/** ?campus=london|windsor&category=a,b from a URL. Anything else is ignored. */
export function parseFilter(params: URLSearchParams): Filter {
  const c = params.get('campus');
  const campus = c === 'london' || c === 'windsor' ? c : undefined;
  const categories = (params.get('category') ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[a-z_]{1,40}$/.test(s));
  return { campus, categories: categories.length ? categories : undefined };
}

/** A both-campus event shows in each campus's view; a category filter keeps matching events. */
export function filterEvents<T extends Pick<CalEvent, 'campuses' | 'categories'>>(events: T[], f: Filter): T[] {
  return events.filter(
    (e) => (!f.campus || e.campuses.includes(f.campus)) && (!f.categories || e.categories.some((c) => f.categories!.includes(c))),
  );
}

/** Wall-clock parts of an instant in Toronto. */
export function torontoParts(iso: string): { y: number; m: number; d: number; hh: number; mm: number; ss: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return { y: +p.year, m: +p.month, d: +p.day, hh: +p.hour, mm: +p.minute, ss: +p.second };
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** "2027-03-14" for an instant, in Toronto. */
export function torontoDate(iso: string): string {
  const t = torontoParts(iso);
  return `${t.y}-${pad(t.m)}-${pad(t.d)}`;
}

/** An instant as "YYYY-MM-DDTHH:mm" Toronto time, for a datetime-local input. */
export function torontoLocal(iso: string): string {
  const t = torontoParts(iso);
  return `${t.y}-${pad(t.m)}-${pad(t.d)}T${pad(t.hh)}:${pad(t.mm)}`;
}

/** "5:30 p.m." for an instant, in Toronto. */
export function torontoTime(iso: string): string {
  const t = torontoParts(iso);
  return `${t.hh % 12 || 12}:${pad(t.mm)} ${t.hh < 12 ? 'a.m.' : 'p.m.'}`;
}

/** Calendar categories: the council, or the club types from the club directory. */
export const CATEGORY_LABEL: Record<string, string> = {
  council: 'Council',
  club: 'Club',
  ...Object.fromEntries(CLUB_CATEGORIES.map((c) => [c.id, c.label])),
};

export function campusLabel(campuses: Campus[]): string {
  return campuses.length > 1 ? 'Both campuses' : campuses.map((c) => CAMPUS_LABEL[c]).join('');
}

// ---------- Month grid ----------

export interface Day { date: string; day: number; inMonth: boolean; events: CalEvent[] }

/** "2027-03" (or anything else: the month of `today`) as year and month (1 to 12). */
export function parseMonth(raw: string | null, today: string): { y: number; m: number } {
  const hit = /^(\d{4})-(\d{2})$/.exec(raw ?? '');
  if (hit && +hit[2] >= 1 && +hit[2] <= 12 && +hit[1] >= 2000 && +hit[1] <= 2100) return { y: +hit[1], m: +hit[2] };
  return { y: +today.slice(0, 4), m: +today.slice(5, 7) };
}

export function shiftMonth(y: number, m: number, by: number): string {
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Weeks (Sunday first) covering the month, each day with its events (by Toronto start date). */
export function monthGrid(y: number, m: number, events: CalEvent[]): Day[][] {
  const byDate = new Map<string, CalEvent[]>();
  for (const e of [...events].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const k = torontoDate(e.starts_at);
    byDate.set(k, [...(byDate.get(k) ?? []), e]);
  }
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - first.getUTCDay());
  const weeks: Day[][] = [];
  const cur = new Date(start);
  do {
    const week: Day[] = [];
    for (let i = 0; i < 7; i++) {
      const date = `${cur.getUTCFullYear()}-${pad(cur.getUTCMonth() + 1)}-${pad(cur.getUTCDate())}`;
      week.push({ date, day: cur.getUTCDate(), inMonth: cur.getUTCMonth() === m - 1, events: byDate.get(date) ?? [] });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    weeks.push(week);
  } while (cur.getUTCMonth() === m - 1);
  return weeks;
}

/** The month's range as UTC instants, with a day's margin for time zones. */
export function monthRange(y: number, m: number): { from: string; to: string } {
  return {
    from: new Date(Date.UTC(y, m - 1, 1) - 7 * 86400e3).toISOString(),
    to: new Date(Date.UTC(y, m, 1) + 7 * 86400e3).toISOString(),
  };
}

// ---------- iCalendar feed ----------

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:America/Toronto',
  'X-LIC-LOCATION:America/Toronto',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0400',
  'TZNAME:EDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0400',
  'TZOFFSETTO:-0500',
  'TZNAME:EST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

/** Escapes a TEXT value: backslash, semicolon, comma and newlines. */
export function icsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

/** Folds a content line at 75 octets, never inside a UTF-8 character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length ? 74 : 75; // continuation lines start with a space
    if (bytes + n > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function localStamp(iso: string): string {
  const t = torontoParts(iso);
  return `${t.y}${pad(t.m)}${pad(t.d)}T${pad(t.hh)}${pad(t.mm)}${pad(t.ss)}`;
}

function utcStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export function toIcs(events: CalEvent[], opts: { name: string; url?: string }): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hippocratic Council//uwomeds.com events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(opts.name)}`,
    'X-WR-TIMEZONE:America/Toronto',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
    ...VTIMEZONE,
  ];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@uwomeds.com`,
      `DTSTAMP:${utcStamp(e.updated_at)}`,
      `LAST-MODIFIED:${utcStamp(e.updated_at)}`,
      `SEQUENCE:${e.sequence}`,
      `DTSTART;TZID=America/Toronto:${localStamp(e.starts_at)}`,
      `DTEND;TZID=America/Toronto:${localStamp(e.ends_at)}`,
      `SUMMARY:${icsText(e.title)}`,
    );
    const meeting = e.meeting_url ? `Join the meeting: ${e.meeting_url}` : '';
    const description = [e.description, meeting].filter(Boolean).join('\n\n');
    if (description) lines.push(`DESCRIPTION:${icsText(description)}`);
    const location = e.location || (e.meeting_url ? 'Online' : '');
    if (location) lines.push(`LOCATION:${icsText(location)}`);
    if (e.meeting_url) lines.push(`CONFERENCE;VALUE=URI;FEATURE=VIDEO;LABEL=Join the meeting:${e.meeting_url}`);
    lines.push(`CATEGORIES:${[campusLabel(e.campuses), ...e.categories.map((c) => CATEGORY_LABEL[c] ?? c)].map(icsText).join(',')}`);
    if (opts.url) lines.push(`URL:${opts.url}`);
    lines.push(`STATUS:${e.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** The feed's address for a filter. */
export function feedPath(f: Filter): string {
  const q = new URLSearchParams();
  if (f.campus) q.set('campus', f.campus);
  if (f.categories?.length) q.set('category', f.categories.join(','));
  const s = q.toString();
  return `/calendar.ics${s ? `?${s}` : ''}`;
}

/** Subscribe links: webcal:// for Apple and Outlook, Google's add-by-URL page. */
export function subscribeLinks(origin: string, f: Filter): { https: string; webcal: string; google: string; outlook: string } {
  const https = `${origin}${feedPath(f)}`;
  const webcal = https.replace(/^https?:/, 'webcal:');
  return {
    https,
    webcal,
    google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.office.com/calendar/addcalendar?url=${encodeURIComponent(https)}&name=${encodeURIComponent('Schulich student events')}`,
  };
}

// ---------- Event form (calendar editor) ----------

export interface EventInput {
  title: string; description: string; starts_at: string; ends_at: string; location: string; meeting_url: string; campus: string; category: string;
  repeats: string; repeat_until: string;
}
export type EventErrors = Partial<Record<keyof EventInput, string>>;

/** The longest a new series can run, and the most occurrences it can have. */
export const SERIES_MAX_DAYS = 366;
export const SERIES_MAX = 400;

/** An https link (a meeting on Zoom, Teams, Google Meet or another service), or null. */
export function httpsUrl(raw: string): string | null {
  if (!raw || raw.length > 500 || /\s/.test(raw)) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && u.hostname ? u.href : null;
  } catch {
    return null;
  }
}

const isRepeats = (s: string): s is Repeats => s in REPEAT_LABEL;

/** Days between two "YYYY-MM-DD" dates. */
const dayNumber = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86400e3;

/**
 * The start dates ("YYYY-MM-DD", Toronto) of a series from `first` to `until`, inclusive.
 * Monthly keeps the day of the month and skips months without it (the 31st, say).
 */
export function seriesDates(first: string, repeats: Repeats, until: string): string[] {
  const out: string[] = [];
  const [y, m, d] = [+first.slice(0, 4), +first.slice(5, 7), +first.slice(8, 10)];
  const end = dayNumber(until);
  for (let i = 0; out.length < SERIES_MAX; i++) {
    const t = repeats === 'monthly'
      ? new Date(Date.UTC(y, m - 1 + i, d))
      : new Date(Date.UTC(y, m - 1, d + i * (repeats === 'daily' ? 1 : repeats === 'weekly' ? 7 : 14)));
    const date = t.toISOString().slice(0, 10);
    if (dayNumber(date) > end) break;
    if (repeats === 'monthly' && t.getUTCDate() !== d) continue;
    out.push(date);
  }
  return out;
}

export function parseEventForm(f: FormData, opts: { series?: boolean } = {}): { input: EventInput; errors: EventErrors; row: Record<string, unknown> | null; rows: Record<string, unknown>[] } {
  const s = (k: string) => String(f.get(k) ?? '').trim();
  const input: EventInput = {
    title: s('title').slice(0, 200), description: s('description').slice(0, 5000), starts_at: s('starts_at'), ends_at: s('ends_at'),
    location: s('location').slice(0, 500), meeting_url: s('meeting_url'), campus: s('campus'), category: s('category'),
    repeats: s('repeats') || 'none', repeat_until: s('repeat_until'),
  };
  const errors: EventErrors = {};
  if (!input.title) errors.title = 'Enter a title';
  const starts = torontoToUtc(input.starts_at);
  const ends = torontoToUtc(input.ends_at);
  if (!starts) errors.starts_at = 'Enter the start date and time';
  if (!ends) errors.ends_at = 'Enter the end date and time';
  else if (starts && ends <= starts) errors.ends_at = 'End time must be after start time';
  const meeting = input.meeting_url ? httpsUrl(input.meeting_url) : '';
  if (meeting === null) errors.meeting_url = 'Enter a link that starts with https://';
  if (!['london', 'windsor', 'both'].includes(input.campus)) errors.campus = 'Choose a campus';
  if (!(input.category in CATEGORY_LABEL)) errors.category = 'Choose a category';
  const repeats = opts.series && isRepeats(input.repeats) ? input.repeats : null;
  if (opts.series && input.repeats !== 'none' && !repeats) errors.repeats = 'Choose how often it repeats';
  if (repeats && starts) {
    const first = input.starts_at.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.repeat_until)) errors.repeat_until = 'Enter the date of the last one';
    else if (input.repeat_until < first) errors.repeat_until = 'The last date must be on or after the start date';
    else if (dayNumber(input.repeat_until) - dayNumber(first) > SERIES_MAX_DAYS) errors.repeat_until = 'A series can run for a year at most';
  }
  if (Object.keys(errors).length) return { input, errors, row: null, rows: [] };
  const row: Record<string, unknown> = {
    title: input.title, description: input.description, starts_at: starts, ends_at: ends, location: input.location, meeting_url: meeting ?? '',
    campuses: input.campus === 'both' ? ['london', 'windsor'] : [input.campus], categories: [input.category],
  };
  if (!repeats) return { input, errors, row, rows: [row] };
  const series_id = crypto.randomUUID();
  const clock = (local: string) => local.slice(10); // "THH:mm"
  const lengthDays = dayNumber(input.ends_at.slice(0, 10)) - dayNumber(input.starts_at.slice(0, 10));
  const dates = seriesDates(input.starts_at.slice(0, 10), repeats, input.repeat_until);
  const last = dates[dates.length - 1];
  const rows = dates.map((date) => {
    const endDate = new Date((dayNumber(date) + lengthDays) * 86400e3).toISOString().slice(0, 10);
    return {
      ...row, series_id, repeats, repeat_until: last,
      starts_at: torontoToUtc(`${date}${clock(input.starts_at)}`), ends_at: torontoToUtc(`${endDate}${clock(input.ends_at)}`),
    };
  });
  return { input, errors, row, rows };
}

// ---------- Emails to the requester ----------

export interface DecidedBooking {
  request_type: 'new' | 'reschedule' | 'cancellation';
  event_title: string;
  starts_at: string;
  ends_at: string;
  campus: BookingCampus;
  link_campuses: boolean;
  list_on_calendar: boolean;
  confirmed_rooms: string | null;
  decision_note: string | null;
  requester_email: string;
}

export const WINDSOR_VC_CC = 'schulichmedicine@uwindsor.ca';

export type Decision = 'confirmed' | 'declined' | 'cancelled' | 'moved';

/** The requester's email for a decision. The requester's own email may repeat their details. */
export function decisionEmail(d: Decision, b: DecidedBooking, origin: string, note = ''): { to: string[]; cc: string[]; subject: string; text: string } {
  const one = (s: string) => s.replace(/[\r\n]+/g, ' ');
  const title = one(b.event_title);
  const when = `${formatInstant(b.starts_at)} to ${formatInstant(b.ends_at)} (Toronto time)`;
  const kind = b.request_type === 'new' ? 'booking' : b.request_type === 'reschedule' ? 'reschedule request' : 'cancellation request';
  const head: Record<Decision, string> = {
    confirmed: b.request_type === 'cancellation'
      ? `Western's Facilities Assistance confirmed your cancellation of "${title}". The room is released.`
      : `Western's Facilities Assistance confirmed your ${kind} for "${title}".`,
    declined: `Western's Facilities Assistance declined your ${kind} for "${title}".`,
    cancelled: `Western's Facilities Assistance cancelled your booking for "${title}". The room is no longer booked for you.`,
    moved: `Western's Facilities Assistance moved your booking for "${title}" to a new time.`,
  };
  const subject: Record<Decision, string> = {
    confirmed: `Room booking confirmed: ${title}`,
    declined: `Room booking declined: ${title}`,
    cancelled: `Room booking cancelled: ${title}`,
    moved: `Room booking moved: ${title}`,
  };
  const lines = [head[d], ''];
  if (d !== 'declined' && b.request_type !== 'cancellation') {
    lines.push(`When: ${when}`, `Campus: ${CAMPUS_LABEL[b.campus]}`);
    if (b.confirmed_rooms) lines.push(`Rooms: ${one(b.confirmed_rooms)}`);
  }
  if (note.trim()) lines.push(`Note from Facilities Assistance: ${one(note.trim())}`);
  if (d === 'confirmed' && b.list_on_calendar && b.request_type !== 'cancellation') lines.push('', `It's on the events calendar: ${origin}/calendar/`);
  if (d === 'cancelled' || d === 'declined') lines.push('', `To ask for another room or time, use the booking form: ${origin}/room-booking/`);
  lines.push('', 'Hippocratic Council, uwomeds.com');
  const cc = (d === 'confirmed' || d === 'moved') && b.link_campuses && b.campus !== 'london' ? [WINDSOR_VC_CC] : [];
  return { to: [b.requester_email], cc, subject: one(subject[d]).slice(0, 200), text: lines.join('\n') };
}
