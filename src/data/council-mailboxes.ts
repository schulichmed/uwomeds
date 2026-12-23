/**
 * Council role mailboxes (Noor, 2026-12-22): each council position's shared Western address and
 * the site roles whoever signs in with it gets. The database copy is the authority
 * (supabase/migrations/*_council_mailboxes.sql); this copy is for showing the list when the
 * database can't be read, and a unit test keeps the two the same.
 */
import type { AppRole } from '../lib/auth';

export interface CouncilMailbox {
  position: string;
  email: string;
  /** The position page's address, /council/<slug>/ (fixed; set in *_council_positions.sql). */
  slug: string;
  roles: AppRole[];
}

export const COUNCIL_MAILBOXES: CouncilMailbox[] = [
  { position: 'President', email: 'hippo.president@uwo.ca', slug: 'president', roles: ['page_editor', 'elections_manager'] },
  { position: 'VP Academic', email: 'hippo.academic@uwo.ca', slug: 'vp-academic', roles: ['research_editor', 'page_editor'] },
  { position: 'VP External', email: 'hippo.external@uwo.ca', slug: 'vp-external', roles: [] },
  { position: 'VP Internal', email: 'hippo.internal@uwo.ca', slug: 'vp-internal', roles: ['calendar_editor', 'page_editor'] },
  { position: 'VP Finance', email: 'hippo.finance@uwo.ca', slug: 'vp-finance', roles: ['finance_admin'] },
  { position: 'VP Communications', email: 'hippo.comms@uwo.ca', slug: 'vp-communications', roles: ['page_editor', 'calendar_editor'] },
  { position: 'VP Events', email: 'hippo.events@uwo.ca', slug: 'vp-events', roles: ['calendar_editor'] },
  { position: 'VP Windsor', email: 'hippo.windsor@uwo.ca', slug: 'vp-windsor', roles: ['calendar_editor'] },
  { position: 'IT Director', email: 'hippo.it@uwo.ca', slug: 'it-director', roles: ['site_admin'] },
  { position: 'Community Relations', email: 'hippo.clubs@uwo.ca', slug: 'community-relations', roles: ['community_admin', 'calendar_editor'] },
  { position: 'Athletic Director', email: 'hippo.athletics@uwo.ca', slug: 'athletics', roles: ['calendar_editor'] },
  { position: 'Global Health', email: 'hippo.ghl@uwo.ca', slug: 'global-health', roles: [] },
  { position: 'Equity, Diversity and Inclusion', email: 'hippo.edi@uwo.ca', slug: 'edi', roles: [] },
  { position: 'USC Rep', email: 'hippo.usc@uwo.ca', slug: 'usc-rep', roles: [] },
  { position: 'OWeek Coordinators', email: 'hippo.oweek@uwo.ca', slug: 'oweek', roles: ['calendar_editor'] },
  { position: 'Tachycardia', email: 'hippo.tachy@uwo.ca', slug: 'tachycardia', roles: [] },
];

/** Words that tie a council member's role (as page editors type it) to a mailbox. First match wins. */
const MATCHERS: [RegExp, string][] = [
  [/\bacademic\b/i, 'hippo.academic@uwo.ca'],
  [/\bexternal\b/i, 'hippo.external@uwo.ca'],
  [/\binternal\b/i, 'hippo.internal@uwo.ca'],
  [/\bfinance\b/i, 'hippo.finance@uwo.ca'],
  [/\bcomm(unication)?s\b/i, 'hippo.comms@uwo.ca'],
  [/\bevents?\b/i, 'hippo.events@uwo.ca'],
  [/\bwindsor\b/i, 'hippo.windsor@uwo.ca'],
  [/\bIT Director\b|\binformation technology\b/i, 'hippo.it@uwo.ca'],
  [/\bcommunity relations\b/i, 'hippo.clubs@uwo.ca'],
  [/\bathletic/i, 'hippo.athletics@uwo.ca'],
  [/\bglobal health\b/i, 'hippo.ghl@uwo.ca'],
  [/\bEDI\b|\bequity\b/i, 'hippo.edi@uwo.ca'],
  [/\bUSC\b/i, 'hippo.usc@uwo.ca'],
  [/\bo-?week\b|\borientation\b/i, 'hippo.oweek@uwo.ca'],
  [/\btachy/i, 'hippo.tachy@uwo.ca'],
  // Last, so "Vice President Finance" finds Finance first.
  [/\bpresident\b/i, 'hippo.president@uwo.ca'],
];

/** The mailbox for a council member's role, e.g. "VP Finance Jr" -> hippo.finance@uwo.ca. */
export function mailboxForRole(role: string): string | null {
  return MATCHERS.find(([re]) => re.test(role))?.[1] ?? null;
}
