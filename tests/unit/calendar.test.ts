import { describe, expect, it } from 'vitest';
import {
  decisionEmail, filterEvents, foldLine, httpsUrl, icsText, monthGrid, parseEventForm, parseFilter, repeatText, seriesDates, subscribeLinks, toIcs,
  torontoLocal,
  WINDSOR_VC_CC, type CalEvent, type DecidedBooking,
} from '../../src/lib/calendar';

const ev = (over: Partial<CalEvent> = {}): CalEvent => ({
  id: '00000000-0000-4000-8000-000000000001', title: 'Fake talk', description: '', starts_at: '2027-03-14T14:00:00.000Z',
  ends_at: '2027-03-14T15:00:00.000Z', location: 'MSB 146', campuses: ['london'], categories: ['council'], status: 'scheduled',
  sequence: 0, updated_at: '2027-03-01T12:00:00.000Z', ...over,
});

describe('toIcs', () => {
  it('keeps local Toronto times across DST', () => {
    const ics = toIcs([ev()], { name: 'Test' });
    expect(ics).toContain('DTSTART;TZID=America/Toronto:20270314T100000');
    expect(ics).toContain('DTEND;TZID=America/Toronto:20270314T110000');
    const winter = toIcs([ev({ starts_at: '2027-01-10T15:00:00.000Z', ends_at: '2027-01-10T16:00:00.000Z' })], { name: 'Test' });
    expect(winter).toContain('DTSTART;TZID=America/Toronto:20270110T100000');
    expect(ics).toContain('BEGIN:VTIMEZONE');
    expect(ics).toContain(`UID:${ev().id}@uwomeds.com`);
    expect(ics).toContain('X-WR-CALNAME:Test');
    expect(ics).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT1H');
    expect(ics).toContain('X-PUBLISHED-TTL:PT1H');
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });

  it('marks a cancelled event with its bumped sequence', () => {
    const ics = toIcs([ev({ status: 'cancelled', sequence: 3 })], { name: 'Test' });
    expect(ics).toContain('STATUS:CANCELLED');
    expect(ics).toContain('SEQUENCE:3');
  });

  it('escapes and folds long descriptions', () => {
    expect(icsText('a, b; c\nd\\e')).toBe('a\\, b\\; c\\nd\\\\e');
    const long = 'é'.repeat(100);
    const folded = foldLine(`DESCRIPTION:${long}`);
    const lines = folded.split('\r\n');
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(lines.every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(lines.map((l, i) => (i ? l.slice(1) : l)).join('')).toBe(`DESCRIPTION:${long}`);
  });
});

describe('filters', () => {
  const london = ev({ campuses: ['london'] });
  const windsor = ev({ campuses: ['windsor'], categories: ['specialty'] });
  const both = ev({ campuses: ['london', 'windsor'] });
  it('keeps both-campus events in the Windsor view and drops London-only ones', () => {
    expect(filterEvents([london, windsor, both], { campus: 'windsor' })).toEqual([windsor, both]);
  });
  it('keeps only matching categories', () => {
    expect(filterEvents([london, windsor, both], { categories: ['specialty'] })).toEqual([windsor]);
  });
  it('reads filters from the address, ignoring junk', () => {
    expect(parseFilter(new URLSearchParams('campus=windsor&category=council,specialty'))).toEqual({ campus: 'windsor', categories: ['council', 'specialty'] });
    expect(parseFilter(new URLSearchParams('campus=mars&category=<x>'))).toEqual({ campus: undefined, categories: undefined });
  });
  it('builds subscribe links for the chosen campus', () => {
    const s = subscribeLinks('https://uwomeds.com', { campus: 'london' });
    expect(s.https).toBe('https://uwomeds.com/calendar.ics?campus=london');
    expect(s.webcal).toBe('webcal://uwomeds.com/calendar.ics?campus=london');
    expect(s.google).toContain(encodeURIComponent('webcal://uwomeds.com/calendar.ics?campus=london'));
  });
});

describe('month grid', () => {
  it('places events on their Toronto date', () => {
    // 11:30 p.m. Toronto on March 1 is March 2 in UTC.
    const late = ev({ starts_at: '2027-03-02T04:30:00.000Z', ends_at: '2027-03-02T05:00:00.000Z' });
    const weeks = monthGrid(2027, 3, [late]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    const days = weeks.flat();
    expect(days.find((d) => d.date === '2027-03-01')?.events).toEqual([late]);
    expect(days.find((d) => d.date === '2027-03-02')?.events).toEqual([]);
    expect(days[0].date).toBe('2027-02-28');
  });
  it('round-trips a datetime for the edit form', () => {
    expect(torontoLocal('2027-03-14T14:00:00.000Z')).toBe('2027-03-14T10:00');
  });
});

describe('event form', () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ title: 'Fake social', starts_at: '2027-04-01T18:00', ends_at: '2027-04-01T20:00', campus: 'windsor', category: 'council', ...o })) f.set(k, v);
    return f;
  };
  it('accepts a valid event', () => {
    const r = parseEventForm(form({}));
    expect(r.row).toMatchObject({ campuses: ['windsor'], categories: ['council'], starts_at: '2027-04-01T22:00:00.000Z' });
  });
  it('refuses an end before the start', () => {
    expect(parseEventForm(form({ ends_at: '2027-04-01T17:00' })).errors.ends_at).toBe('End time must be after start time');
  });
  it('takes an https meeting link and refuses anything else', () => {
    expect(parseEventForm(form({ meeting_url: 'https://zoom.us/j/123?pwd=x' })).row).toMatchObject({ meeting_url: 'https://zoom.us/j/123?pwd=x', location: '' });
    expect(parseEventForm(form({ meeting_url: 'http://zoom.us/j/123' })).errors.meeting_url).toBeTruthy();
    expect(parseEventForm(form({ meeting_url: 'javascript:alert(1)' })).errors.meeting_url).toBeTruthy();
    expect(httpsUrl('https://zoom.us/j/1 x')).toBeNull();
    expect(httpsUrl('https://teams.microsoft.com/l/meetup-join/abc')).toBe('https://teams.microsoft.com/l/meetup-join/abc');
    expect(httpsUrl('https://meet.google.com/abc-defg-hij')).toBe('https://meet.google.com/abc-defg-hij');
  });
  it('expands a weekly series at the same Toronto time across the clock change', () => {
    const r = parseEventForm(form({ starts_at: '2027-03-02T18:00', ends_at: '2027-03-02T19:00', repeats: 'weekly', repeat_until: '2027-03-23' }), { series: true });
    expect(r.rows.map((x) => x.starts_at)).toEqual([
      '2027-03-02T23:00:00.000Z', '2027-03-09T23:00:00.000Z', '2027-03-16T22:00:00.000Z', '2027-03-23T22:00:00.000Z',
    ]);
    expect(new Set(r.rows.map((x) => x.series_id)).size).toBe(1);
    expect(r.rows[0]).toMatchObject({ repeats: 'weekly', repeat_until: '2027-03-23' });
  });
  it('ignores repeats when editing, and needs an until date', () => {
    expect(parseEventForm(form({ repeats: 'daily', repeat_until: '2027-04-05' })).rows).toHaveLength(1);
    expect(parseEventForm(form({ repeats: 'daily' }), { series: true }).errors.repeat_until).toBe('Enter the date of the last one');
    expect(parseEventForm(form({ repeats: 'daily', repeat_until: '2028-06-01' }), { series: true }).errors.repeat_until).toBe('A series can run for a year at most');
  });
  it('lists series dates', () => {
    expect(seriesDates('2027-01-31', 'monthly', '2027-05-31')).toEqual(['2027-01-31', '2027-03-31', '2027-05-31']);
    expect(seriesDates('2027-01-04', 'biweekly', '2027-02-01')).toEqual(['2027-01-04', '2027-01-18', '2027-02-01']);
    expect(seriesDates('2027-01-04', 'daily', '2027-01-06')).toEqual(['2027-01-04', '2027-01-05', '2027-01-06']);
  });
  it('describes a series and puts the meeting link in the feed', () => {
    expect(repeatText({ repeats: 'biweekly', repeat_until: '2027-04-30' })).toBe('Repeats every 2 weeks until Apr 30, 2027');
    const ics = toIcs([ev({ location: '', meeting_url: 'https://zoom.us/j/123' })], { name: 'Test' });
    expect(ics).toContain('LOCATION:Online');
    expect(ics).toContain('Join the meeting: https://zoom.us/j/123');
  });
});

describe('decision emails', () => {
  const b: DecidedBooking = {
    request_type: 'new', event_title: 'Fake talk', starts_at: '2027-03-14T14:00:00.000Z', ends_at: '2027-03-14T15:00:00.000Z',
    campus: 'both', link_campuses: true, list_on_calendar: true, confirmed_rooms: 'MSB 146; MEB 1115', decision_note: null,
    requester_email: 'student1@meds.uwo.ca',
  };
  it('confirms with the details and copies Windsor for linked rooms', () => {
    const m = decisionEmail('confirmed', b, 'https://uwomeds.com');
    expect(m.to).toEqual(['student1@meds.uwo.ca']);
    expect(m.cc).toEqual([WINDSOR_VC_CC]);
    expect(m.text).toContain('MSB 146; MEB 1115');
    expect(m.text).toContain('https://uwomeds.com/calendar/');
  });
  it('does not copy Windsor for a London booking', () => {
    expect(decisionEmail('confirmed', { ...b, campus: 'london' }, 'https://uwomeds.com').cc).toEqual([]);
  });
  it('declines with the note', () => {
    const m = decisionEmail('declined', b, 'https://uwomeds.com', 'Room taken by curriculum');
    expect(m.subject).toBe('Room booking declined: Fake talk');
    expect(m.text).toContain('Room taken by curriculum');
    expect(m.cc).toEqual([]);
  });
});
