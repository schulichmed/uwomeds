/** Who gets each kind of site email (plan Task 8). Booking requests go to Western's
 *  Facilities Assistance for the campus, never to the IT Director: an empty list means no
 *  email at all (the request is still saved and listed on /admin/bookings). */

export type RecipientList = 'booking_london' | 'booking_windsor' | 'contact' | 'research' | 'proposal' | 'transition' | 'elections' | 'budget';
export type BookingCampus = 'london' | 'windsor' | 'both';

export interface RecipientRow {
  list: RecipientList;
  email: string;
}

/** The lists, in the order /admin/recipients shows them. */
export const RECIPIENT_LISTS: readonly { id: RecipientList; label: string; hint: string }[] = [
  { id: 'booking_london', label: 'Room bookings: London', hint: "London Facilities Assistance. Gets a link to each new London booking request, never its details. The first address is also the privacy contact on the booking form." },
  { id: 'booking_windsor', label: 'Room bookings: Windsor', hint: "Windsor Facilities Assistance. Gets a link to each new Windsor booking request, never its details. The first address is also the privacy contact on the booking form." },
  { id: 'contact', label: 'Contact form', hint: 'Messages sent from the Contact page.' },
  { id: 'research', label: 'Research opportunities', hint: 'New research opportunity submissions waiting for approval.' },
  { id: 'proposal', label: 'New club proposals', hint: 'The Community Relations Directors. Gets a link to each new club proposal.' },
  { id: 'transition', label: 'Club transition reports', hint: 'The Community Relations Director Senior. Gets a link when a club sends its transition report.' },
  { id: 'elections', label: 'Elections', hint: 'The President, and the Chief Returning Officer if there is one. Gets a link for each new nomination, never its details.' },
  { id: 'budget', label: 'Club budgets', hint: 'The VP Finance. Gets a link when a club sends its budget, never its details.' },
];

export const BOOKING_LISTS: readonly RecipientList[] = ['booking_london', 'booking_windsor'];

/** The addresses for a booking on `campus`. "both" gets each address once. */
export function resolveRecipients(rows: readonly RecipientRow[], campus: BookingCampus): { to: string[]; missing: boolean } {
  const wanted = new Set<RecipientList>(
    campus === 'both' ? ['booking_london', 'booking_windsor'] : [campus === 'london' ? 'booking_london' : 'booking_windsor'],
  );
  const to = [...new Set(rows.filter((r) => wanted.has(r.list)).map((r) => r.email.trim().toLowerCase()).filter(Boolean))];
  return { to, missing: to.length === 0 };
}

/** Booking lists with no address, for the admin pages' red warning. */
export function emptyBookingLists(rows: readonly RecipientRow[]): RecipientList[] {
  return BOOKING_LISTS.filter((l) => !rows.some((r) => r.list === l));
}
