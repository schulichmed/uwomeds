// Guided cursor tours (2026-12-22). A tour walks the real pages: on each step a cursor points at
// the element to use, with a short tip beside it, and the tour moves on when that element is used.
// The engine is src/scripts/guide-tour.ts; /guide/ (council and clubs) and /help/ (students) list
// the tours. Each tour belongs to one area, and the pages show only the areas the person's roles
// can open (src/lib/guide.ts).
//
// A step's `page` is a path; `*` stands for any part of it ("/admin/bookings/*" is one request).
// `at` is a CSS selector; with `text`, only an element whose text starts with it. When several
// match, the first one on screen is used. The words are code, not editable content: change them
// when the pages change.

export type GuideArea =
  | 'it' | 'pages' | 'elections' | 'research' | 'calendar' | 'budgets'
  | 'community' | 'bookings' | 'records' | 'clubs' | 'clubPrimary' | 'students';

/** `info`: a step to read, not to use: the person presses Next (or the element) to go on.
 *  `open`: the tip to show when the person is on another page and the cursor points at a link here. */
export interface TourStep { page: string; at: string; text?: string; tip: string; info?: boolean; open?: string }
export interface Tour { id: string; area?: GuideArea; title: string; steps: TourStep[] }

const PEOPLE = '/admin/people/';
const BOOKING = '/admin/bookings/*';
const EDIT_PAGE = '/edit/page/*';
const DASH = '/clubs/*/dashboard/';

export const TOURS: Tour[] = [
  // Site admin (IT Director)
  { id: 'give-role', area: 'it', title: 'Give someone a role', steps: [
    { page: PEOPLE, at: '#q', tip: 'Type their email here' },
    { page: PEOPLE, at: 'button', text: 'Find', tip: 'Press Find' },
    { page: PEOPLE, at: 'select[id^="role-"]', tip: 'Pick the new role' },
    { page: PEOPLE, at: 'button[aria-label^="Save role for"]', tip: 'Press Save. It works on their next page.' },
  ] },
  { id: 'approve-email', area: 'it', title: 'Let someone in before they sign in', steps: [
    { page: PEOPLE, at: '#allow-email', tip: 'Type their email. Use this for someone outside Western.' },
    { page: PEOPLE, at: '#allow-role', tip: 'Pick their role' },
    { page: PEOPLE, at: 'button', text: 'Approve', tip: 'Press Approve' },
  ] },
  { id: 'block-account', area: 'it', title: 'Block or remove an account', steps: [
    { page: PEOPLE, at: '#q', tip: 'Type their email here' },
    { page: PEOPLE, at: 'button', text: 'Find', tip: 'Press Find' },
    { page: PEOPLE, at: 'button[aria-label^="Block "], button[aria-label^="Unblock "]', tip: 'Press Block to stop them signing in' },
    { page: PEOPLE, at: 'details summary', text: 'Remove account', tip: 'Asked to delete their account? Open this and type their email to confirm.' },
  ] },
  { id: 'add-recipient', area: 'it', title: 'Add an email recipient', steps: [
    { page: '/admin/recipients/', at: 'input[type="email"]', tip: 'Type the address under the list it belongs to' },
    { page: '/admin/recipients/', at: 'button', text: 'Add', tip: 'Press Add. An empty booking list emails nobody.' },
  ] },

  { id: 'clear-records', area: 'it', title: 'Clear old records', steps: [
    { page: '/admin/export/', at: 'button', text: 'Clear these records', tip: 'Once everyone has saved theirs, tick the box and press this' },
  ] },

  // Page editor
  { id: 'edit-page', area: 'pages', title: 'Edit a council page', steps: [
    { page: '/edit/', at: 'section[aria-labelledby="pages-h"] a[href^="/edit/page/"]', tip: 'Pick the page to change' },
    { page: EDIT_PAGE, at: 'textarea', tip: 'Change the text. The buttons above add headings, bold and links.' },
    { page: EDIT_PAGE, at: '#preview', tip: 'Check how it looks here' },
    { page: EDIT_PAGE, at: '#content-form button[type="submit"]', tip: 'Press Save. It shows on the site straight away.' },
  ] },
  { id: 'restore-page', area: 'pages', title: 'Undo a change to a page', steps: [
    { page: '/edit/', at: 'section[aria-labelledby="pages-h"] a[href^="/edit/page/"]', tip: 'Pick the page' },
    { page: EDIT_PAGE, at: 'section[aria-labelledby="history-h"] summary', tip: 'Open an earlier version to check it' },
    { page: EDIT_PAGE, at: 'button[aria-label^="Restore"]', tip: 'Press Restore to bring it back' },
  ] },
  { id: 'edit-council', area: 'pages', title: 'Change the council members list', steps: [
    { page: '/edit/', at: 'a[href="/edit/council/"]', tip: 'Open Council members' },
    { page: '/edit/council/', at: 'ul a[href^="/edit/council/"]', tip: 'Pick a person to change, or add one at the bottom' },
    { page: '/edit/council/*', at: '#content-form button[type="submit"]', tip: 'Make your changes, then press Save' },
  ] },

  // Elections
  { id: 'create-election', area: 'elections', title: 'Set up an election', steps: [
    { page: '/admin/elections/', at: '#new-title', tip: 'Type the election title' },
    { page: '/admin/elections/', at: 'button', text: 'Create election', tip: 'Press Create election' },
    { page: '/admin/elections/', at: 'input[name="published"]', tip: 'Fill in the timeline and text below. Tick this when it is ready for students.' },
    { page: '/admin/elections/', at: 'button', text: 'Save election', tip: 'Press Save election' },
    { page: '/admin/elections/', at: '#new-pos', tip: 'Now add each position' },
    { page: '/admin/elections/', at: 'button', text: 'Add position', tip: 'Press Add position. Repeat for each one.' },
  ] },
  { id: 'remove-nomination', area: 'elections', title: 'Take a nomination down', steps: [
    { page: '/admin/elections/', at: '#nominations-h', tip: 'Nominations are listed here, even before they are public' },
    { page: '/admin/elections/', at: 'button', text: 'Remove nomination', tip: 'Give a reason if you like, then press Remove nomination' },
  ] },

  // Research
  { id: 'approve-research', area: 'research', title: 'Approve a research study', steps: [
    { page: '/admin/research/', at: '#pending-h', tip: 'New studies wait here' },
    { page: '/admin/research/', at: 'a', text: 'Edit before approving', tip: 'Need to fix the wording? Press Edit before approving.' },
    { page: '/admin/research/', at: 'button', text: 'Approve', tip: 'Press Approve. The researcher gets an email.' },
  ] },
  { id: 'take-down-research', area: 'research', title: 'Take a study down', steps: [
    { page: '/admin/research/', at: 'button[aria-label^="Take down"]', tip: 'Press Take down. Put back up brings it back.' },
  ] },

  // Events calendar
  { id: 'add-event', area: 'calendar', title: 'Add an event', steps: [
    { page: '/admin/calendar/', at: '#title', tip: 'Type the event title' },
    { page: '/admin/calendar/', at: '#starts_at', tip: 'Set the start, then the end' },
    { page: '/admin/calendar/', at: '#location', tip: 'Add the location, campus and category' },
    { page: '/admin/calendar/', at: 'button', text: 'Add event', tip: 'Press Add event. It is on the calendar straight away.' },
  ] },
  { id: 'fix-event', area: 'calendar', title: 'Fix or cancel an event', steps: [
    { page: '/admin/calendar/', at: 'a[aria-label^="Edit "]', tip: 'Press Edit next to the event. To call it off, press Cancel instead.' },
    { page: '/admin/calendar/', at: 'button', text: 'Save event', tip: 'Make the change, then press Save event' },
  ] },

  // Club budgets
  { id: 'budget-decision', area: 'budgets', title: 'Decide on a club budget', steps: [
    { page: '/admin/budgets/', at: '#year', tip: 'Pick the academic year' },
    { page: '/admin/budgets/', at: 'th a[href*="club="]', tip: 'Pick a club to read its budget' },
    { page: '/admin/budgets/', at: '#status', tip: 'Choose Allocated or Not funded' },
    { page: '/admin/budgets/', at: '#allocated', tip: 'Enter the amount, and a note if you like' },
    { page: '/admin/budgets/', at: 'button', text: 'Save decision', tip: 'Press Save decision. The club sees it on its budget page.' },
  ] },
  { id: 'budget-csv', area: 'budgets', title: 'Download budgets for finance', steps: [
    { page: '/admin/budgets/', at: 'a[href^="/admin/budgets/export/"]', tip: 'Download a CSV: one row per club, or every cost line' },
  ] },

  // Clubs (community admin)
  { id: 'apply-transition', area: 'community', title: "Give clubs next year's execs", steps: [
    { page: '/admin/club-forms/', at: '#trans-h', tip: "Each club names its incoming execs and webpage manager in its transition report" },
    { page: '/admin/club-forms/', at: 'button', text: "Make these next year's execs", tip: 'At the handover, press this for each club, or Apply all' },
  ] },
  { id: 'upload-roster', area: 'community', title: 'Upload a club sheet (only without transition reports)', steps: [
    { page: '/admin/clubs/', at: '#roster', tip: 'Choose the club sheet, saved as CSV' },
    { page: '/admin/clubs/', at: 'button', text: 'Preview', tip: 'Press Preview' },
    { page: '/admin/clubs/', at: 'button', text: 'Apply', tip: 'Check who is added and removed, then press Apply' },
  ] },
  { id: 'club-proposal', area: 'community', title: 'Approve a new club', steps: [
    { page: '/admin/club-forms/', at: 'button', text: 'Approve and create the club', tip: 'Read the proposal, then press this. Or Decline with a note.' },
  ] },
  { id: 'add-club', area: 'community', title: 'Add or archive a club', steps: [
    { page: '/admin/clubs/', at: '#name', tip: 'Type the club name and fill in the rest' },
    { page: '/admin/clubs/', at: 'button', text: 'Add club', tip: 'Press Add club' },
    { page: '/admin/clubs/', at: 'button[aria-label^="Archive "]', tip: 'Press Archive to hide a club that has stopped' },
  ] },

  // Room bookings
  { id: 'confirm-booking', area: 'bookings', title: 'Approve a room booking', steps: [
    { page: '/admin/bookings/', at: 'td a[href^="/admin/bookings/"]', tip: 'Open a waiting request' },
    { page: BOOKING, at: '#rooms', tip: 'Book the room in Outlook, then type the rooms here' },
    { page: BOOKING, at: 'button.ok', tip: 'Press Confirm. The student gets an email.' },
  ] },
  { id: 'decline-booking', area: 'bookings', title: 'Decline a room booking', steps: [
    { page: '/admin/bookings/', at: 'td a[href^="/admin/bookings/"]', tip: 'Open a waiting request' },
    { page: BOOKING, at: '#decline-note', tip: 'Give the student a reason' },
    { page: BOOKING, at: 'button.danger', text: 'Decline', tip: 'Press Decline' },
  ] },

  // Saving each year's records
  { id: 'export-year', area: 'records', title: "Save a year's records", steps: [
    { page: '/admin/export/', at: '#year', tip: 'Pick the academic year' },
    { page: '/admin/export/', at: 'a.button, button[data-files]', text: 'Download', tip: "Download each set, then save it to the council's Google Drive" },
  ] },

  // Club execs and members
  { id: 'club-dashboard', area: 'clubs', title: 'Use your club dashboard', steps: [
    { page: '/clubs/mine/', at: 'a.button', text: 'Dashboard', tip: 'Open your club dashboard' },
    { page: DASH, at: '.cb-tick', tip: 'Each step of the club year is here. Press this when one is done.' },
    { page: DASH, at: '#board', tip: 'Your task board is here. The next tours show how to use it.', info: true },
  ] },
  { id: 'board-initiative', area: 'clubs', title: 'Add an initiative to the task board', steps: [
    { page: '/clubs/mine/', at: 'a.button', text: 'Dashboard', tip: 'Open your club dashboard' },
    { page: DASH, at: '#initBox summary', tip: 'An initiative is an event or project. Open Add an initiative.' },
    { page: DASH, at: '#initBox input[name="name"]', tip: 'Name it, like Suturing workshop' },
    { page: DASH, at: '#initBox input[name="when"]', tip: 'When and where, if you know (optional)' },
    { page: DASH, at: '#initBox button[type="submit"]', tip: 'Press Add initiative. Its tasks group under it.' },
  ] },
  { id: 'board-task', area: 'clubs', title: 'Add a task and give it to someone', steps: [
    { page: '/clubs/mine/', at: 'a.button', text: 'Dashboard', tip: 'Open your club dashboard' },
    { page: DASH, at: '#add summary', tip: 'Open Add a task' },
    { page: DASH, at: '#add input[name="title"]', tip: 'Type what needs doing' },
    { page: DASH, at: '#add select[name="initiative"]', tip: 'Pick its initiative' },
    { page: DASH, at: '#add input[name="due"]', tip: 'Set a due date' },
    { page: DASH, at: '#add .picker', tip: 'Tick who does it, or type someone else' },
    { page: DASH, at: '#add button[type="submit"]', tip: 'Press Add task' },
  ] },
  { id: 'board-update', area: 'clubs', title: 'Reassign a task or update its status', steps: [
    { page: '/clubs/mine/', at: 'a.button', text: 'Dashboard', tip: 'Open your club dashboard' },
    { page: DASH, at: '#listView select[name="status"]', tip: 'Change the status as the task moves along' },
    { page: DASH, at: 'a.btnlink[aria-label^="Edit "]', tip: 'To give it to someone else, press Edit' },
    { page: DASH, at: 'form.edit .picker', tip: 'Tick who does it now' },
    { page: DASH, at: 'form.edit button[type="submit"]', tip: 'Press Save' },
  ] },
  { id: 'club-page', area: 'clubPrimary', title: 'Edit your club page', steps: [
    { page: '/clubs/mine/', at: 'a', text: 'Edit the club page', tip: 'Open Edit the club page' },
    { page: '/clubs/*/edit/', at: 'button[type="submit"]', text: 'Save', tip: 'Change the description, logo, socials and execs, then press Save' },
  ] },
  { id: 'club-budget', area: 'clubPrimary', title: "Send your club's budget", steps: [
    { page: '/clubs/mine/', at: 'a.button', text: 'Dashboard', tip: 'Open your club dashboard' },
    { page: DASH, at: 'a', text: 'Budget form', tip: 'Open the budget form' },
    { page: '/clubs/*/budget/', at: 'button[value="submit"]', tip: 'Save drafts as often as you like. Submit once, when it is final.' },
  ] },

  // Students (/help/)
  { id: 'find-club', area: 'students', title: 'Find a club', steps: [
    { page: '/clubs/', at: '#club-search', tip: 'Type a club name' },
    { page: '/clubs/', at: 'input[name="campus"]', tip: 'Or pick a campus' },
  ] },
  { id: 'book-room', area: 'students', title: 'Book a room', steps: [
    { page: '/room-booking/', at: '#event_title', tip: 'Read the notes at the top, then fill in your event' },
    { page: '/room-booking/', at: '#starts_at', tip: 'Pick the start and end' },
    { page: '/room-booking/', at: 'button', text: 'Send booking request', tip: 'Press Send. You get an email when it is booked.' },
  ] },
  { id: 'contact', area: 'students', title: 'Contact the council', steps: [
    { page: '/contact/', at: '#message', tip: 'Fill in your name, email and message' },
    { page: '/contact/', at: 'button', text: 'Send message', tip: 'Press Send message' },
  ] },
];

export const AREA_LABEL: Record<GuideArea, string> = {
  it: 'Site admin (IT Director)',
  pages: 'Page editor',
  elections: 'Elections',
  research: 'Research opportunities',
  calendar: 'Events calendar',
  budgets: 'Club budgets (finance)',
  community: 'Clubs (community admin)',
  bookings: 'Room bookings',
  records: "Saving each year's records",
  clubs: 'Your clubs',
  clubPrimary: 'Your clubs',
  students: 'Students',
};

export const toursFor = (area: GuideArea): Tour[] => TOURS.filter((t) => t.area === area);
export const tourById = (id: string): Tour | undefined => TOURS.find((t) => t.id === id);

/** Does a path ("/admin/bookings/12/") match a step's page ("/admin/bookings/*")? Query and hash are ignored. */
export function pageMatches(pattern: string, path: string): boolean {
  const re = new RegExp('^' + pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^?#]+') + '$');
  return re.test(path.replace(/[?#].*$/, ''));
}

/** Where a tour starts: its first step's page, or null when that page has a `*`. */
export const tourStart = (t: Tour): string | null => (t.steps[0].page.includes('*') ? null : t.steps[0].page);

// ---------- the tour of your role ----------
// Started by itself the first time someone signs in (src/scripts/guide-tour.ts), and from the
// Guide. It walks each area the person's roles open, in GUIDE order, pointing out where things
// are. The position comes from the council mailbox they signed in with.

export const ROLE_TOUR_ID = 'my-role';

const info = (page: string, at: string, tip: string, extra: Partial<TourStep> = {}): TourStep => ({ page, at, tip, info: true, ...extra });

const AREA_WALK: Record<Exclude<GuideArea, 'students'>, TourStep[]> = {
  it: [
    info(PEOPLE, '#q', 'Find any account here to change its role, block it or remove it', { open: 'Open People: who can sign in and what they can do' }),
    info(PEOPLE, '#allow-email', 'Let someone in before they sign in, like a new Facilities contact'),
    info(PEOPLE, '#mailboxes-h', 'The council mailboxes and their roles. They change only by a pull request.'),
    info('/admin/recipients/', 'input[type="email"]', 'Choose who the site emails for each list', { open: 'Open Email recipients' }),
  ],
  pages: [
    info('/edit/', 'section[aria-labelledby="pages-h"] a[href^="/edit/page/"]', 'Every council page is here. Pick one to edit it.', { open: 'Open Edit the site: the council pages and lists' }),
    info('/edit/', 'a[href="/edit/council/"]', 'The council members list'),
    info('/edit/', 'a[href="/edit/document/"]', "The council's documents"),
  ],
  elections: [
    info('/admin/elections/', '#new-title', 'Start each election here, then add its positions and timeline', { open: 'Open Elections: you run council elections' }),
    info('/admin/elections/', '#all-h', 'Every election. Tick Published when one is ready for students.'),
  ],
  research: [
    info('/admin/research/', '#pending-h', 'New studies wait here for you to approve', { open: 'Open Research opportunities' }),
    info('/admin/research/', '#listed-h', 'Studies students can see now. Take one down here.'),
  ],
  calendar: [
    info('/admin/calendar/', '#form-h', 'Add an event here', { open: 'Open Events calendar: you keep it up to date' }),
    info('/admin/calendar/', '#list-h', 'Every event. Confirmed room bookings show up on their own. Edit or cancel any one.'),
  ],
  budgets: [
    info('/admin/budgets/', '#year', 'Pick the academic year', { open: "Open Club budgets: you decide each club's budget" }),
    info('/admin/budgets/', 'th a[href*="club="]', 'Pick a club to read its budget and set what it gets'),
    info('/admin/budgets/', 'a[href^="/admin/budgets/export/"]', 'Download a CSV for finance records'),
  ],
  community: [
    info('/admin/clubs/', '#list-h', 'Every club. Archive one that has stopped.', { open: 'Open Clubs: you keep the club list' }),
    info('/admin/club-forms/', '#prop-h', 'New club proposals wait here', { open: 'Open Club forms: proposals and transition reports' }),
    info('/admin/club-forms/', '#trans-h', "Transition reports come in each May. At the handover, apply each one to give the club next year's execs. No spreadsheet needed."),
  ],
  bookings: [
    info('/admin/bookings/', 'h1', 'Room requests come here. Book the room in Outlook, then confirm it.', { open: 'Open Bookings: room requests for your campus' }),
    info('/admin/bookings/', 'td a[href^="/admin/bookings/"]', 'Open a request to confirm, decline, move or cancel it'),
  ],
  records: [
    info('/admin/export/', '#year', "Each spring, download your records here and save them to the council's Google Drive", { open: "Open Export: saving each year's records" }),
  ],
  clubs: [
    info('/clubs/mine/', 'a.button', "Your club's dashboard", { text: 'Dashboard', open: 'Open My clubs: your clubs live here' }),
    info(DASH, '#timeline-h', 'Each step of the club year, with its due date. Mark each one done.', { open: 'Open your club dashboard' }),
    info(DASH, '#board', 'Your task board: every task, who does it and when it is due'),
    info(DASH, '#initBox summary', 'Add an initiative for each event or project'),
    info(DASH, '#add summary', 'Add a task, pick its initiative, and tick who does it'),
    info(DASH, '#listView select[name="status"]', 'Change a task status here. Press Edit on a task to reassign it.'),
  ],
  clubPrimary: [
    info('/clubs/mine/', 'a', 'As primary contact you edit the club page and send the budget', { text: 'Edit the club page', open: 'Open My clubs' }),
  ],
};

/** The tour of one person's role: a welcome, each of their areas, then where the Guide is. */
export function roleTour(position: string | null | undefined, areas: readonly string[]): Tour {
  const mine = (Object.keys(AREA_WALK) as (keyof typeof AREA_WALK)[]).filter((a) => areas.includes(a));
  const admin = mine.some((a) => a !== 'clubs' && a !== 'clubPrimary');
  const who = position ? `the ${position}` : 'your role';
  const home = admin ? '/admin/' : '/clubs/mine/';
  const steps: TourStep[] = [
    info(home, 'h1', `Welcome! Here is a quick tour of what ${who} looks after. Start it, or dismiss it.`, { open: admin ? `Welcome! Let's tour what ${who} looks after. Open Admin.` : 'Welcome! Open My clubs to start.' }),
    ...mine.flatMap((a) => AREA_WALK[a]),
    info('*', '#auth-area a[href$="/guide/"]', "That's it. The Guide has step-by-step help for each task. You can replay this tour there."),
  ];
  return { id: ROLE_TOUR_ID, title: position ? `Your role: ${position}` : 'Your roles', steps };
}
