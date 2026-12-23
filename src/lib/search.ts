/**
 * Site search (the header's search icon, /search/). One list of entries: a fixed part written
 * here (menu pages, help sections, council positions, quick links) and a live part read from
 * Supabase when someone searches (council pages, members, documents, clubs,
 * the current election and upcoming events). MedFriend is left out entirely: no MedFriend page
 * is listed and the word never matches.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { QUICK_LINKS, SITE_MENU } from '../data/site-menu.mjs';
import { listClubs } from './clubs';
import { CATEGORY_LABEL as EVENT_CATEGORY, EVENT_COLUMNS, torontoDate, type CalEvent } from './calendar';
import { listCollection } from './content';
import { loadCouncilMailboxes, type CouncilMailbox } from './council-mailboxes';
import { positionFor } from './council-positions';
import { ELECTION_COLUMNS, POSITION_COLUMNS } from './elections';
import { formatInstant } from './booking';

export type SearchKind = 'page' | 'council' | 'club' | 'event' | 'election' | 'document' | 'help' | 'link';

/** Result groups, in the order the page shows them. */
export const KIND_LABEL: Record<SearchKind, string> = {
  page: 'Pages',
  council: 'Council',
  club: 'Clubs',
  election: 'Elections',
  event: 'Events',
  document: 'Documents',
  help: 'Help',
  link: 'Links',
};
export const KIND_ORDER = Object.keys(KIND_LABEL) as SearchKind[];

export interface SearchEntry {
  kind: SearchKind;
  title: string;
  /** A site path ("/wellness/") or a full outbound URL. */
  url: string;
  /** Words that should find it but aren't shown. */
  keywords?: string;
  /** Plain text the snippet comes from. */
  text?: string;
  /** A short line under the title, e.g. an event's date. */
  meta?: string;
  /** Entries with the same key are merged into one result; defaults to the url. */
  key?: string;
}

export interface SearchHit extends SearchEntry {
  score: number;
  snippet: string;
}

export const MAX_QUERY = 100;
const MAX_WORDS = 8;
const MAX_HITS = 60;

/** Lowercase, accents off, anything that isn't a letter or digit becomes a space. */
export function normalize(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The query's words, at most eight, each once. */
export function queryWords(q: string): string[] {
  return [...new Set(normalize(q.slice(0, MAX_QUERY)).split(' ').filter(Boolean))].slice(0, MAX_WORDS);
}

const MEDFRIEND = /med\s*friend/i;
/** MedFriend's own pages (the site's /medfriend/ section and the carry-over page). */
export const isMedFriend = (e: Pick<SearchEntry, 'url' | 'title'>) => MEDFRIEND.test(e.url) || MEDFRIEND.test(e.title);

/** Markdown to plain text: link labels kept, marks and headings dropped. */
export function plainText(md: string): string {
  return md
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|[-*+]|\d+\.|>)\s+/gm, '')
    .replace(/[*_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A short piece of the text around the first query word, or its start. */
export function snippet(text: string, words: string[], size = 160): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= size) return t;
  const lower = t.toLowerCase();
  const at = words.map((w) => lower.search(new RegExp(`\\b${w.replace(/[^a-z0-9]/g, '')}`))).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  let start = Math.max(0, at - 40);
  if (start > 0) start = t.indexOf(' ', start) + 1 || start;
  let end = Math.min(t.length, start + size);
  if (end < t.length) end = t.lastIndexOf(' ', end) > start ? t.lastIndexOf(' ', end) : end;
  return `${start > 0 ? '... ' : ''}${t.slice(start, end)}${end < t.length ? ' ...' : ''}`;
}

const wordsOf = (s: string) => normalize(s.replace(/med\s*friend\w*/gi, ' ')).split(' ').filter(Boolean);

/** How well one entry matches; 0 when some query word is missing. Words match by prefix. */
export function scoreEntry(e: SearchEntry, words: string[]): number {
  if (!words.length || isMedFriend(e)) return 0;
  const title = wordsOf(e.title);
  const keys = wordsOf(e.keywords ?? '');
  const text = wordsOf(`${e.meta ?? ''} ${e.text ?? ''}`);
  let score = 0;
  for (const w of words) {
    const starts = (list: string[]) => list.some((x) => x.startsWith(w));
    if (title.includes(w)) score += 10;
    else if (starts(title)) score += 6;
    else if (keys.includes(w)) score += 5;
    else if (starts(keys)) score += 3;
    else if (starts(text)) score += 1;
    else return 0;
  }
  const whole = words.join(' ');
  const t = title.join(' ');
  if (t === whole) score += 30;
  else if (` ${t} `.includes(` ${whole}`)) score += 8;
  return score;
}

/** Matching entries, best first, at most sixty. Entries for the same address are merged first. */
export function search(entries: SearchEntry[], q: string): SearchHit[] {
  const words = queryWords(q);
  if (!words.length) return [];
  return mergeByUrl(entries)
    .map((e) => ({ ...e, score: scoreEntry(e, words), snippet: snippet(e.text ?? '', words) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.title.localeCompare(b.title))
    .slice(0, MAX_HITS);
}

/** Hits grouped by kind, groups in KIND_ORDER, empty groups left out. */
export function groupHits(hits: SearchHit[]): { kind: SearchKind; label: string; hits: SearchHit[] }[] {
  return KIND_ORDER.map((kind) => ({ kind, label: KIND_LABEL[kind], hits: hits.filter((h) => h.kind === kind) })).filter((g) => g.hits.length);
}

/** One entry per key (the address unless set): the first one's title and kind, everyone's words. */
export function mergeByUrl(entries: SearchEntry[]): SearchEntry[] {
  const out = new Map<string, SearchEntry>();
  for (const e of entries) {
    if (isMedFriend(e)) continue;
    const key = e.key ?? e.url;
    const had = out.get(key);
    if (!had) out.set(key, { ...e });
    else {
      had.keywords = [had.keywords, e.title, e.keywords].filter(Boolean).join(' ');
      had.text = [had.text, e.text].filter(Boolean).join(' ');
      had.meta ??= e.meta;
    }
  }
  return [...out.values()];
}

/** Extra words for menu and site pages, by address. */
const PAGE_WORDS: Record<string, string> = {
  '/council/': 'council members executive exec team who',
  '/documents/': 'constitution terms of reference bylaws policy',
  '/meetings-and-updates/': 'minutes meeting news announcements',
  '/sponsors/': 'sponsor sponsorship partners',
  '/elections/': 'election vote voting nominate nomination candidates bylaw by-law',
  '/academic/': 'academic research notes anki study',
  '/extracurricular/': 'extracurricular club proposal international observership electives',
  '/educational/': 'education curriculum',
  '/wellness/': 'wellness mental health support mistreatment',
  '/health-and-dental-plan/': 'health dental insurance plan benefits purplecare usc opt out',
  '/research-from-home/': 'research remote',
  '/clubs/': 'clubs directory interest groups',
  '/calendar/': 'calendar events schedule subscribe ics',
  '/room-booking/': 'room booking book space event request facilities windsor london',
  '/contact/': 'contact email message question',
};

/** Site pages that aren't in the menu. */
const EXTRA_PAGES: SearchEntry[] = [
  { kind: 'page', title: 'Home', url: '/', keywords: 'home start' },
  { kind: 'page', title: 'Links', url: '/links/', keywords: 'quick links elentra owl email libraries' },
  { kind: 'page', title: 'Report a problem', url: '/report-a-problem/', keywords: 'bug broken website issue feedback' },
  { kind: 'page', title: 'Privacy', url: '/privacy/', keywords: 'privacy personal information data' },
  { kind: 'page', title: 'Terms of use', url: '/terms/', keywords: 'terms conditions rules' },
  { kind: 'page', title: 'Propose a new club', url: '/clubs/propose/', keywords: 'new club start proposal' },
  { kind: 'page', title: 'Request research participants', url: '/research/submit/', keywords: 'research study participants recruit' },
  { kind: 'election', title: 'Nominate yourself', url: '/elections/nominate/', keywords: 'election nomination run' },
  { kind: 'election', title: 'Candidates', url: '/elections/candidates/', keywords: 'election candidates platform speech' },
  { kind: 'help', title: 'Help', url: '/help/', keywords: 'help how to faq' },
];

/** The help page's sections (src/pages/help.astro), MedFriend's left out. */
const HELP_SECTIONS: SearchEntry[] = [
  ['sign-in', 'Signing in', 'login sign in account email code'],
  ['clubs', 'Clubs', 'club directory edit club page execs'],
  ['calendar', 'The calendar', 'calendar events subscribe'],
  ['research', 'Research', 'research opportunities studies'],
  ['booking', 'Booking a room', 'room booking'],
  ['resources', 'Resources and the health plan', 'resources health dental plan'],
  ['council', 'Council and its emails', 'council email mailbox'],
  ['elections', 'Elections', 'elections vote nominate'],
  ['contact', 'Contacting the council', 'contact message'],
  ['new-club', 'Starting a new club', 'new club proposal start'],
].map(([id, title, keywords]) => ({ kind: 'help' as const, title: `Help: ${title}`, url: `/help/#${id}`, keywords }));

/** The part of the index that doesn't need the database. */
export function staticEntries(mailboxes: CouncilMailbox[]): SearchEntry[] {
  const menu: SearchEntry[] = SITE_MENU.flatMap((g) => [
    ...(g.url ? [{ label: g.label, url: g.url }] : []),
    ...(g.items ?? []).filter(() => g.label !== 'Links'),
  ])
    .filter((i) => i.url.startsWith('/'))
    .map((i) => ({
      kind: i.url.startsWith('/elections/') ? ('election' as const) : ('page' as const),
      title: i.label,
      url: i.url,
      keywords: PAGE_WORDS[i.url],
    }));
  const links: SearchEntry[] = QUICK_LINKS.map((l) => ({ kind: 'link', title: l.label, url: l.url, text: l.what }));
  const positions: SearchEntry[] = mailboxes.map((m) => ({
    kind: 'council',
    title: m.position,
    url: `/council/${m.slug}/`,
    keywords: `council position role ${m.email}`,
    meta: m.email,
  }));
  return [...menu, ...EXTRA_PAGES, ...positions, ...HELP_SECTIONS, ...links].filter((e) => !isMedFriend(e));
}

/** The live part. Each source fails on its own: what can't be read is left out, never an error. */
export async function liveEntries(client: SupabaseClient | null, mailboxes: CouncilMailbox[], now = new Date()): Promise<SearchEntry[]> {
  const safe = <T>(label: string, p: Promise<T[]>): Promise<T[]> =>
    p.catch((err: unknown) => {
      console.error('search', label, err instanceof Error ? err.message : err);
      return [];
    });

  const pages = safe('pages', listCollection(client, 'page').then((items) =>
    items.map((i): SearchEntry => ({ kind: 'page', title: i.data.title, url: `/${i.slug}/`, text: plainText(i.data.body_md) })),
  ));
  const members = safe('council', listCollection(client, 'council').then((items) =>
    items.map((i): SearchEntry => {
      const pos = positionFor(i.data.role, mailboxes);
      return { kind: 'council', title: i.data.name, url: pos ? `/council/${pos.slug}/` : '/council/', key: `member:${i.slug}`, meta: i.data.role, keywords: i.data.role };
    }),
  ));
  const documents = safe('documents', listCollection(client, 'document').then((items) =>
    items.map((i): SearchEntry => ({ kind: 'document', title: i.data.title, url: i.data.url ?? '/documents/', keywords: i.data.category })),
  ));
  const clubs = safe('clubs', listClubs(client).then((list) =>
    list.map((c): SearchEntry => ({ kind: 'club', title: c.name, url: `/clubs/${encodeURIComponent(c.slug)}/`, text: c.description, keywords: 'club' })),
  ));
  if (!client) return (await Promise.all([pages, members, documents, clubs])).flat();

  const positions = safe('positions', (async () => {
    const { data, error } = await client.from('content_items').select('mailbox, data').eq('collection', 'position');
    if (error) throw new Error(error.message);
    return ((data ?? []) as { mailbox: string | null; data: { about_md?: unknown; involved_md?: unknown } | null }[]).flatMap((r): SearchEntry[] => {
      const m = mailboxes.find((x) => x.email === r.mailbox);
      const text = [r.data?.about_md, r.data?.involved_md].filter((s): s is string => typeof s === 'string').map(plainText).join(' ');
      return m && text ? [{ kind: 'council', title: m.position, url: `/council/${m.slug}/`, text }] : [];
    });
  })());
  const election = safe('election', (async () => {
    const { data, error } = await client.from('elections').select(ELECTION_COLUMNS).eq('published', true).order('created_at', { ascending: false }).limit(1);
    if (error) throw new Error(error.message);
    const e = (data ?? [])[0] as { id: string; title: string } | undefined;
    if (!e) return [];
    const { data: pos } = await client.from('election_positions').select(POSITION_COLUMNS).eq('election_id', e.id);
    const titles = ((pos ?? []) as { title: string }[]).map((p) => p.title).join(', ');
    return [{ kind: 'election', title: e.title, url: '/elections/', text: titles ? `Positions: ${titles}` : '' } satisfies SearchEntry];
  })());
  const events = safe('events', (async () => {
    const from = new Date(now.getTime() - 7 * 86_400_000).toISOString();
    const to = new Date(now.getTime() + 366 * 86_400_000).toISOString();
    const { data, error } = await client.from('events').select(EVENT_COLUMNS).eq('status', 'scheduled')
      .gte('starts_at', from).lt('starts_at', to).order('starts_at').limit(300);
    if (error) throw new Error(error.message);
    return ((data ?? []) as CalEvent[]).map((ev): SearchEntry => ({
      kind: 'event',
      title: ev.title,
      url: `/calendar/?month=${torontoDate(ev.starts_at).slice(0, 7)}`,
      meta: formatInstant(ev.starts_at),
      text: [ev.location, ev.description].filter(Boolean).join('. '),
      keywords: ev.categories.map((c) => EVENT_CATEGORY[c] ?? c).join(' '),
    }));
  })());
  return (await Promise.all([pages, members, documents, clubs, positions, election, events])).flat();
}

/** Everything to search: fixed entries first, so menu names win when addresses repeat. */
export async function loadSearchEntries(client: SupabaseClient | null, now = new Date()): Promise<SearchEntry[]> {
  const mailboxes = await loadCouncilMailboxes(client);
  return [...staticEntries(mailboxes), ...(await liveEntries(client, mailboxes, now))];
}
