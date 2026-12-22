/**
 * Room booking form (plan Task 10): validation, Toronto time conversion and the row the form
 * inserts. Facilities Assistance asked (2026-12-22) for the original booking's date on
 * reschedules and cancellations, since the person asking is often not the original booker.
 */
import { WINDSOR_ROOMS } from '../data/rooms';
import type { BookingCampus } from './types';

export const TIME_ZONE = 'America/Toronto';
const LOCAL_DT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Milliseconds Toronto is ahead of UTC at instant `t` (negative: -4 or -5 hours). */
function torontoOffset(t: number): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(t)).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(t / 1000) * 1000;
}

/** "2027-03-14T10:00" Toronto time as an ISO UTC string, or null if it isn't a date and time. */
export function torontoToUtc(local: string): string | null {
  const m = LOCAL_DT.exec(local);
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(wall) || new Date(wall).getUTCDate() !== +m[3]) return null;
  let t = wall - torontoOffset(wall);
  t = wall - torontoOffset(t);
  return new Date(t).toISOString();
}

/** An instant from the database as "Wed, Nov 18, 2026, 5:30 p.m." in Toronto time. */
export function formatInstant(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(d);
}

export type RequestType = 'new' | 'reschedule' | 'cancellation';

/** The form as typed, kept to show it again with its errors. */
export interface BookingForm {
  request_type: string;
  requester_name: string;
  event_title: string;
  club_id: string;
  promo_description: string;
  starts_at: string;
  ends_at: string;
  years_targeted: number[];
  event_type: string;
  campus: string;
  link_campuses: boolean;
  online_link: boolean;
  zoom_link: string;
  london_room: string;
  windsor_room: string;
  attendees_london: string;
  attendees_windsor: string;
  list_on_calendar: boolean;
  public_description: string;
  private_notes: string;
  original_date: string;
  original_time: string;
  original_room: string;
  original_booking_id: string;
}

export type BookingErrors = Partial<Record<keyof BookingForm, string>>;

/** The columns the form inserts (user_id and requester_email are added by the page). */
export interface BookingRow {
  requester_name: string;
  request_type: RequestType;
  original_booking_id: string | null;
  original_date: string | null;
  original_time: string | null;
  original_room: string | null;
  club_id: string | null;
  event_title: string;
  promo_description: string | null;
  public_description: string | null;
  list_on_calendar: boolean;
  starts_at: string;
  ends_at: string;
  years_targeted: number[];
  event_type: 'in_person' | 'zoom_only';
  campus: BookingCampus;
  link_campuses: boolean;
  online_link: boolean;
  zoom_link: string | null;
  london_room: string | null;
  windsor_room: string | null;
  attendees_london: number | null;
  attendees_windsor: number | null;
  private_notes: string | null;
}

export const EMPTY_FORM: BookingForm = {
  request_type: 'new', requester_name: '', event_title: '', club_id: '', promo_description: '', starts_at: '', ends_at: '',
  years_targeted: [], event_type: 'in_person', campus: 'london', link_campuses: false, online_link: false, zoom_link: '',
  london_room: '', windsor_room: '', attendees_london: '', attendees_windsor: '', list_on_calendar: false,
  public_description: '', private_notes: '', original_date: '', original_time: '', original_room: '', original_booking_id: '',
};

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

/** Reads and checks the posted form. `row` is set only when there are no errors. */
export function parseBooking(f: FormData, clubIds?: ReadonlySet<string>): { input: BookingForm; errors: BookingErrors; row: BookingRow | null } {
  const input: BookingForm = {
    request_type: text(f, 'request_type'),
    requester_name: text(f, 'requester_name'),
    event_title: text(f, 'event_title'),
    club_id: text(f, 'club_id'),
    promo_description: text(f, 'promo_description'),
    starts_at: text(f, 'starts_at'),
    ends_at: text(f, 'ends_at'),
    years_targeted: [...new Set(f.getAll('years_targeted').map((v) => Number(v)).filter((n) => [1, 2, 3, 4].includes(n)))].sort(),
    event_type: text(f, 'event_type'),
    campus: text(f, 'campus'),
    link_campuses: text(f, 'link_campuses') === 'yes',
    online_link: text(f, 'online_link') === 'yes',
    zoom_link: text(f, 'zoom_link'),
    london_room: text(f, 'london_room'),
    windsor_room: text(f, 'windsor_room'),
    attendees_london: text(f, 'attendees_london'),
    attendees_windsor: text(f, 'attendees_windsor'),
    list_on_calendar: f.get('list_on_calendar') != null,
    public_description: text(f, 'public_description'),
    private_notes: text(f, 'private_notes'),
    original_date: text(f, 'original_date'),
    original_time: text(f, 'original_time'),
    original_room: text(f, 'original_room'),
    original_booking_id: text(f, 'original_booking_id'),
  };
  const e: BookingErrors = {};
  const tooLong = (k: keyof BookingForm, max: number, label: string) => {
    if (String(input[k]).length > max) e[k] = `${label} must be at most ${max} characters`;
  };

  const type = input.request_type as RequestType;
  if (!['new', 'reschedule', 'cancellation'].includes(type)) e.request_type = 'Choose a request type';
  if (!input.requester_name) e.requester_name = 'Enter your name';
  tooLong('requester_name', 200, 'Your name');
  if (!input.event_title) e.event_title = 'Enter the event title';
  tooLong('event_title', 200, 'The event title');
  if (input.club_id && (!UUID.test(input.club_id) || (clubIds && !clubIds.has(input.club_id)))) e.club_id = 'Choose a club from the list';
  tooLong('promo_description', 5000, 'Event details');

  const starts = torontoToUtc(input.starts_at);
  const ends = torontoToUtc(input.ends_at);
  if (!starts) e.starts_at = 'Enter a start date and time';
  if (!ends) e.ends_at = 'Enter an end date and time';
  else if (starts && ends <= starts) e.ends_at = 'End time must be after start time';
  if (!input.years_targeted.length) e.years_targeted = 'Choose at least one year';
  if (!['in_person', 'zoom_only'].includes(input.event_type)) e.event_type = 'Choose in person or Zoom only';

  const campus = input.campus as BookingCampus;
  if (!['london', 'windsor', 'both'].includes(campus)) e.campus = 'Choose a campus';
  const london = campus === 'london' || campus === 'both';
  const windsor = campus === 'windsor' || campus === 'both';
  if (input.online_link && !/^https:\/\/\S+$/.test(input.zoom_link)) e.zoom_link = 'Add the Zoom link (starting with https://)';
  tooLong('zoom_link', 2000, 'The Zoom link');
  if (london && !input.london_room) e.london_room = 'Enter the London room';
  tooLong('london_room', 500, 'The London room');
  if (windsor && !(WINDSOR_ROOMS as readonly string[]).includes(input.windsor_room)) e.windsor_room = 'Choose a Windsor room from the list';
  const count = (v: string) => (/^\d{1,5}$/.test(v) ? Number(v) : 0);
  if (london && count(input.attendees_london) < 1) e.attendees_london = 'Expected attendees in London must be at least 1';
  if (windsor && count(input.attendees_windsor) < 1) e.attendees_windsor = 'Expected attendees in Windsor must be at least 1';
  if (input.list_on_calendar && !input.public_description) e.public_description = 'Add a public calendar description, or untick "List this on the student events calendar"';
  tooLong('public_description', 5000, 'The public description');
  tooLong('private_notes', 5000, 'Private notes');

  const changing = type === 'reschedule' || type === 'cancellation';
  if (changing) {
    if (!DATE.test(input.original_date) || !torontoToUtc(`${input.original_date}T12:00`)) e.original_date = 'Enter the date of the original booking';
    if (input.original_time && !TIME.test(input.original_time)) e.original_time = 'Enter the original start time, or leave it blank';
    tooLong('original_room', 500, 'The original room');
    if (input.original_booking_id && !UUID.test(input.original_booking_id)) e.original_booking_id = 'Choose one of your bookings, or leave it blank';
  }

  if (Object.keys(e).length) return { input, errors: e, row: null };
  const orNull = (v: string) => v || null;
  return {
    input,
    errors: e,
    row: {
      requester_name: input.requester_name,
      request_type: type,
      original_booking_id: changing ? orNull(input.original_booking_id) : null,
      original_date: changing ? input.original_date : null,
      original_time: changing ? orNull(input.original_time) : null,
      original_room: changing ? orNull(input.original_room) : null,
      club_id: orNull(input.club_id),
      event_title: input.event_title,
      promo_description: orNull(input.promo_description),
      public_description: input.list_on_calendar ? input.public_description : orNull(input.public_description),
      list_on_calendar: input.list_on_calendar,
      starts_at: starts!,
      ends_at: ends!,
      years_targeted: input.years_targeted,
      event_type: input.event_type as BookingRow['event_type'],
      campus,
      link_campuses: campus === 'both' && input.link_campuses,
      online_link: input.online_link,
      zoom_link: input.online_link ? input.zoom_link : null,
      london_room: london ? input.london_room : null,
      windsor_room: windsor ? input.windsor_room : null,
      attendees_london: london ? count(input.attendees_london) : null,
      attendees_windsor: windsor ? count(input.attendees_windsor) : null,
      private_notes: orNull(input.private_notes),
    },
  };
}

/** Everything the student filled in, as label and value, in the form's order (Noor, 2026-12-22:
 *  both emails carry every entry). Blank optional answers read "Not given". */
export function bookingFields(
  f: BookingForm,
  row: BookingRow,
  who: { email: string; club: string | null },
): { label: string; value: string }[] {
  const none = 'Not given';
  const yn = (v: boolean) => (v ? 'Yes' : 'No');
  const out: [string, string][] = [['Request type', REQUEST_LABEL[row.request_type]]];
  if (row.request_type !== 'new') {
    out.push(['Original booking date', row.original_date ?? none]);
    out.push(['Original start time', row.original_time ?? none]);
    out.push(['Original room', row.original_room ?? none]);
  }
  out.push(
    ['Name', row.requester_name],
    ['Email', who.email],
    ['Club', who.club ?? 'None (council or other)'],
    ['Event title', row.event_title],
    ['Event details for Facilities Assistance', row.promo_description ?? none],
    ['Start', `${formatLocal(f.starts_at)} (Toronto time)`],
    ['End', `${formatLocal(f.ends_at)} (Toronto time)`],
    ['Years targeted', row.years_targeted.length ? row.years_targeted.map((y) => `Year ${y}`).join(', ') : none],
    ['Event type', row.event_type === 'zoom_only' ? 'Zoom only' : 'In person'],
    ['Campus', CAMPUS_LABEL[row.campus]],
  );
  if (row.campus === 'both') out.push(['Connect the London and Windsor rooms by video', yn(row.link_campuses)]);
  out.push(['Zoom link needed for people online', yn(row.online_link)]);
  if (row.online_link || row.event_type === 'zoom_only') out.push(['Zoom link', row.zoom_link ?? none]);
  if (row.campus !== 'windsor') {
    out.push(['London room', row.london_room ?? none]);
    out.push(['Expected attendees in London', row.attendees_london != null ? String(row.attendees_london) : none]);
  }
  if (row.campus !== 'london') {
    out.push(['Windsor room', row.windsor_room ?? none]);
    out.push(['Expected attendees in Windsor', row.attendees_windsor != null ? String(row.attendees_windsor) : none]);
  }
  out.push(['List on the student events calendar', yn(row.list_on_calendar)]);
  if (row.list_on_calendar) out.push(['Public calendar description', row.public_description ?? none]);
  out.push(['Private notes for the booking and calendar managers', row.private_notes ?? none]);
  return out.map(([label, value]) => ({ label, value: String(value) }));
}

const escHtml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fieldsText(fields: { label: string; value: string }[]): string {
  return fields.map((x) => `${x.label}: ${x.value.replace(/\s*[\r\n]+\s*/g, ' / ')}`).join('\n');
}

function fieldsHtml(fields: { label: string; value: string }[]): string {
  const rows = fields
    .map((x) => `<tr><th style="text-align:left;vertical-align:top;padding:6px 12px 6px 0;color:#555;font-weight:600;width:38%">${escHtml(x.label)}</th><td style="padding:6px 0;vertical-align:top">${escHtml(x.value).replace(/\r?\n/g, '<br>')}</td></tr>`)
    .join('');
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="border-collapse:collapse;width:100%;max-width:640px;font-size:15px;line-height:1.45">${rows}</table>`;
}

const wrapHtml = (body: string) =>
  `<!doctype html><html><body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#1a1a2e;background:#fff">${body}<p style="margin-top:28px;color:#666;font-size:13px">Hippocratic Council, uwomeds.com</p></body></html>`;

const button = (href: string, label: string, bg: string) =>
  `<a href="${escHtml(href)}" style="display:inline-block;padding:12px 22px;margin:0 10px 10px 0;border-radius:8px;background:${bg};color:#fff;font-weight:700;text-decoration:none">${escHtml(label)}</a>`;

/** The email Facilities Assistance gets for a new request: every entry, plus Approve and Decline
 *  buttons. The buttons open the request's page at that choice; the choice is made there with one
 *  more press (a POST), because Western's email scanner opens every link in an email. */
export function staffEmail(f: BookingForm, row: BookingRow, who: { email: string; club: string | null }, link: string) {
  const fields = bookingFields(f, row, who);
  const when = formatLocal(f.starts_at);
  const subject = `[Room booking] New request: ${row.event_title}, ${when} (${CAMPUS_LABEL[row.campus]})`.replace(/[\r\n]+/g, ' ');
  const text = [
    `A new room booking request is waiting for you.`,
    '',
    fieldsText(fields),
    '',
    `Approve: ${link}#confirm-h`,
    `Decline: ${link}#decline-h`,
  ].join('\n');
  const html = wrapHtml(
    `<h1 style="font-size:20px;margin:0 0 6px">New room booking request</h1>` +
      `<p style="margin:0 0 18px;color:#444">${escHtml(row.event_title)}, ${escHtml(when)} (Toronto time)</p>` +
      `<p style="margin:0 0 18px">${button(`${link}#confirm-h`, 'Approve', '#1e7a46')}${button(`${link}#decline-h`, 'Decline', '#b3261e')}</p>` +
      fieldsHtml(fields) +
      `<p style="margin-top:18px;color:#555;font-size:13px">Each button opens the request on uwomeds.com, where you confirm your choice with one more press. Book the room in Outlook before approving.</p>`,
  );
  return { subject, text, html };
}

/** The student's confirmation email: everything they sent. */
export function confirmationEmail(f: BookingForm, row: BookingRow, who: { email: string; club: string | null }) {
  const intro = `Thanks. We received your room booking request. Western's Facilities Assistance will approve or decline it, and you'll get an email either way.`;
  const fields = bookingFields(f, row, who);
  return {
    subject: `We received your room booking request: ${row.event_title}`.replace(/[\r\n]+/g, ' '),
    text: [intro, '', fieldsText(fields)].join('\n') + '\n\nHippocratic Council, uwomeds.com',
    html: wrapHtml(`<p style="margin:0 0 18px">${escHtml(intro)}</p><h2 style="font-size:17px;margin:0 0 8px">Your request</h2>${fieldsHtml(fields)}`),
  };
}

/** Plain-text version of the student's confirmation (kept for tests and callers that want text). */
export function confirmationText(f: BookingForm, row: BookingRow, who: { email: string; club: string | null } = { email: '', club: null }): string {
  return confirmationEmail(f, row, who).text;
}

export const CAMPUS_LABEL: Record<BookingCampus, string> = { london: 'London', windsor: 'Windsor', both: 'Both campuses' };
export const REQUEST_LABEL = { new: 'New booking', reschedule: 'Reschedule', cancellation: 'Cancellation' } as const;

/** "2026-11-18T17:30" as "Wed, Nov 18, 2026, 5:30 p.m." (Toronto local time). */
export function formatLocal(dt: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(dt);
  if (!m) return dt;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function formatTime(dt: string): string {
  const m = /T(\d{2}):(\d{2})$/.exec(dt);
  if (!m) return '';
  const h = +m[1];
  const suffix = h < 12 ? 'a.m.' : 'p.m.';
  return `${h % 12 || 12}:${m[2]} ${suffix}`;
}
