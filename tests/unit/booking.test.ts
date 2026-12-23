/** Room booking form rules (plan Task 10). */
import { describe, expect, it } from 'vitest';
import { confirmationText, parseBooking, staffEmail, torontoToUtc } from '../../src/lib/booking';

const CLUB = '11111111-2222-4333-8444-555555555555';

function form(over: Record<string, string | string[] | null> = {}): FormData {
  const base: Record<string, string | string[] | null> = {
    request_type: 'new', requester_name: 'Sample Student', event_title: 'Sample talk', starts_at: '2027-01-10T10:00',
    ends_at: '2027-01-10T11:00', years_targeted: ['1', '2'], event_type: 'in_person', campus: 'london',
    london_room: 'MSB 146', attendees_london: '40', online_link: 'no', link_campuses: 'no', ...over,
  };
  const f = new FormData();
  for (const [k, v] of Object.entries(base)) {
    if (v === null) continue;
    for (const one of Array.isArray(v) ? v : [v]) f.append(k, one);
  }
  return f;
}

describe('torontoToUtc', () => {
  it('handles the day daylight saving time starts', () => {
    expect(torontoToUtc('2027-03-14T10:00')).toBe('2027-03-14T14:00:00.000Z');
  });
  it('uses standard time in winter', () => {
    expect(torontoToUtc('2027-01-10T10:00')).toBe('2027-01-10T15:00:00.000Z');
  });
  it('uses daylight time in summer and handles the fall change', () => {
    expect(torontoToUtc('2027-07-01T09:30')).toBe('2027-07-01T13:30:00.000Z');
    expect(torontoToUtc('2027-11-07T12:00')).toBe('2027-11-07T17:00:00.000Z');
  });
  it('refuses text that is not a date and time', () => {
    expect(torontoToUtc('2027-02-30T10:00')).toBeNull();
    expect(torontoToUtc('tomorrow')).toBeNull();
  });
});

describe('parseBooking', () => {
  it('accepts a valid London booking', () => {
    const { errors, row } = parseBooking(form());
    expect(errors).toEqual({});
    expect(row).toMatchObject({
      campus: 'london', starts_at: '2027-01-10T15:00:00.000Z', ends_at: '2027-01-10T16:00:00.000Z', london_room: 'MSB 146',
      windsor_room: null, attendees_london: 40, attendees_windsor: null, years_targeted: [1, 2], original_date: null, club_id: null,
    });
  });
  it('refuses an end before the start', () => {
    expect(parseBooking(form({ ends_at: '2027-01-10T09:00' })).errors.ends_at).toBe('End time must be after start time');
  });
  it('refuses a Windsor room that is not on the list', () => {
    expect(parseBooking(form({ campus: 'windsor', windsor_room: 'MEB 9999', attendees_windsor: '10' })).errors.windsor_room).toBeTruthy();
  });
  it('needs a London room for both campuses', () => {
    const r = parseBooking(form({ campus: 'both', london_room: '', windsor_room: 'MEB 1115 (holds 47)', attendees_windsor: '10' }));
    expect(r.errors.london_room).toBe('Enter the London room');
  });
  it('needs the Zoom link when people join online', () => {
    expect(parseBooking(form({ online_link: 'yes', zoom_link: '' })).errors.zoom_link).toBeTruthy();
    expect(parseBooking(form({ online_link: 'yes', zoom_link: 'https://zoom.us/j/1' })).row?.zoom_link).toBe('https://zoom.us/j/1');
  });
  it('needs a public description when listed on the calendar', () => {
    expect(parseBooking(form({ list_on_calendar: 'on' })).errors.public_description).toBeTruthy();
    expect(parseBooking(form({ list_on_calendar: 'on', public_description: 'Come along' })).row?.list_on_calendar).toBe(true);
  });
  it('needs the original booking date for a reschedule or cancellation', () => {
    expect(parseBooking(form({ request_type: 'reschedule' })).errors.original_date).toBe('Enter the date of the original booking');
    const { row } = parseBooking(form({ request_type: 'cancellation', original_date: '2027-01-05', original_time: '11:30', original_room: 'MSB 148' }));
    expect(row).toMatchObject({ request_type: 'cancellation', original_date: '2027-01-05', original_time: '11:30', original_room: 'MSB 148', original_booking_id: null });
  });
  it('drops original booking fields on a new booking', () => {
    expect(parseBooking(form({ original_date: '2027-01-05' })).row?.original_date).toBeNull();
  });
  it('only links the campuses for bookings at both', () => {
    expect(parseBooking(form({ link_campuses: 'yes' })).row?.link_campuses).toBe(false);
  });
  it('accepts only a club from the list', () => {
    expect(parseBooking(form({ club_id: CLUB }), new Set([CLUB])).row?.club_id).toBe(CLUB);
    expect(parseBooking(form({ club_id: CLUB }), new Set()).errors.club_id).toBeTruthy();
  });
  it('needs at least one attendee on each chosen campus', () => {
    expect(parseBooking(form({ attendees_london: '0' })).errors.attendees_london).toBeTruthy();
  });
  it('writes a confirmation that repeats the details', () => {
    const { input, row } = parseBooking(form({ request_type: 'reschedule', original_date: '2027-01-05' }));
    const text = confirmationText(input, row!);
    expect(text).toContain('Sample talk');
    expect(text).toContain('Original booking date: 2027-01-05');
    expect(text).toContain('MSB 146');
  });
  it('gives Facilities Assistance every entry and Approve / Decline buttons', () => {
    const { input, row } = parseBooking(form({ private_notes: 'Need <a> projector' }));
    const mail = staffEmail(input, row!, { email: 'student@uwo.ca', club: null }, 'https://uwomeds.com/admin/bookings/abc/');
    expect(mail.subject).toContain('[Room booking] New request: Sample talk');
    expect(mail.text).toContain('Email: student@uwo.ca');
    expect(mail.text).toContain('Private notes for the booking and calendar managers: Need <a> projector');
    expect(mail.html).toContain('href="https://uwomeds.com/admin/bookings/abc/#confirm-h"');
    expect(mail.html).toContain('>Decline</a>');
    expect(mail.html).toContain('Need &lt;a&gt; projector');
  });
});
