// Which guide areas a signed-in person sees (2026-12-22): the same role checks as the admin
// home's tiles (src/pages/admin/index.astro) and "My clubs". Used by /guide/ and the admin home.
import type { AppRole } from './auth';
import type { GuideArea } from '../data/guide-tours';
import { EXPORT_ROLES } from './export';

export const GUIDE_ORDER: GuideArea[] = ['it', 'pages', 'elections', 'research', 'calendar', 'budgets', 'community', 'bookings', 'records', 'clubs'];

/** `has` is can(Astro.locals, ...roles); `clubs` and `primary` count the person's clubs. */
export function guideAreas(has: (...r: AppRole[]) => boolean, clubs = 0, primary = 0): Record<Exclude<GuideArea, 'students'>, boolean> {
  return {
    it: has('site_admin'),
    pages: has('page_editor', 'site_admin'),
    elections: has('elections_manager'),
    research: has('research_editor', 'page_editor', 'site_admin'),
    calendar: has('calendar_editor', 'page_editor', 'site_admin'),
    budgets: has('finance_admin', 'site_admin'),
    community: has('community_admin', 'site_admin'),
    bookings: has('booking_admin', 'site_admin'),
    records: has(...EXPORT_ROLES),
    clubs: clubs > 0,
    clubPrimary: primary > 0,
  };
}
