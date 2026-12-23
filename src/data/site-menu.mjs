/**
 * The site's primary menu, in one place. Plain JavaScript so that both the Astro header
 * (src/components/Header.astro) and the MedFriend copy step (scripts/prepare-medfriend.mjs),
 * which runs under plain Node, read the same list and the two bars never drift apart.
 * MedFriend is its own top-level item: the one new menu entry (Noor, 2026-11-06).
 */

/** The live site's Links menu (uwomeds.com, 2026-11-05). Outbound only. */
export const QUICK_LINKS = [
  { id: 'elentra', label: 'Elentra', url: 'https://elentra.schulich.uwo.ca/', what: 'Course schedules and curriculum' },
  { id: 'owl', label: 'OWL Portal', url: 'https://owl.uwo.ca/portal', what: "Western's learning platform" },
  { id: 'western-email', label: 'Western Email', url: 'https://portal.office.com/', what: 'Your @uwo.ca and @meds.uwo.ca mail' },
  { id: 'schulich-hub', label: 'Schulich Hub', url: 'https://hub.schulich.uwo.ca/login', what: 'School news and services' },
  { id: 'western-libraries', label: 'Western Libraries', url: 'https://www.lib.uwo.ca/', what: 'Library search and databases' },
];

/**
 * @typedef {{ label: string, url: string, icon?: string }} MenuItem
 * @typedef {{ label: string, url?: string, icon?: string, items?: MenuItem[] }} MenuGroup
 */

/** @type {MenuGroup[]} Site paths are without the base; outbound links are full URLs. `icon`
 *  names an icon in src/components/icons.ts (the header draws them; the MedFriend bar doesn't). */
export const SITE_MENU = [
  {
    label: 'Council',
    icon: 'landmark',
    items: [
      { label: 'Members', url: '/council/', icon: 'landmark' },
      { label: 'Documents', url: '/documents/' },
      { label: 'Meetings and Updates', url: '/meetings-and-updates/' },
      { label: 'Sponsors', url: '/sponsors/' },
      { label: 'Elections', url: '/elections/' },
    ],
  },
  {
    label: 'Resources',
    icon: 'folder',
    items: [
      { label: 'Academic & Research Opportunities', url: '/academic/' },
      { label: 'Extracurricular', url: '/extracurricular/' },
      { label: 'Educational', url: '/educational/' },
      { label: 'Wellness', url: '/wellness/', icon: 'heartPulse' },
      { label: 'Health and Dental Plan', url: '/health-and-dental-plan/' },
      { label: 'Research From Home', url: '/research-from-home/' },
    ],
  },
  {
    label: 'Involvement',
    icon: 'users',
    items: [
      { label: 'Club Directory', url: '/clubs/', icon: 'users' },
      { label: 'Calendar', url: '/calendar/', icon: 'calendar' },
      { label: 'Event & Room Booking', url: '/room-booking/', icon: 'door' },
    ],
  },
  { label: 'MedFriend', url: '/medfriend/', icon: 'book' },
  {
    label: 'Links',
    icon: 'link',
    items: QUICK_LINKS.map((l) => ({ label: `${l.label} \u2197`, url: l.url })),
  },
  { label: 'Contact', url: '/contact/', icon: 'mail' },
];

/** Where the search icon goes, and what it says. */
export const SEARCH_LINK = { url: '/clubs/#club-search', label: 'Search the club directory' };
