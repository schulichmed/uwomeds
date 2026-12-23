// The guided cursor tour (2026-12-22), after the guide cursor in the MSK X-ray trainer. A cursor
// points at the next thing to use on the real page, with a tip beside it, and moves on when that
// thing is used. The tour and step live in sessionStorage, so the tour carries on across pages
// and ends when the tab closes. The bar at the bottom has the Guide toggle (hide or show the
// cursor), Next (skip a step) and End. Tours are in src/data/guide-tours.ts.
import '../styles/guide-tour.css';
import { ROLE_TOUR_ID, pageMatches, roleTour, tourById, tourStart, type Tour, type TourStep } from '../data/guide-tours';
import { currentPath, href } from '../lib/paths';

const KEY = 'hippo-guide-tour';
interface State { id: string; i: number; off?: boolean; position?: string; areas?: string[] }

/** The tour a state is on: one of TOURS, or the tour of the person's own role. */
function getTour(s: State): Tour | undefined {
  return s.id === ROLE_TOUR_ID ? roleTour(s.position, s.areas ?? []) : tourById(s.id);
}

function load(): State | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as State | null;
    return s && typeof s.i === 'number' && getTour(s) ? s : null;
  } catch { return null; }
}
function save(s: State | null): void {
  try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch { /* storage off */ }
}

const OURS = '#gt-bar, #gc, [data-tour-start]';
/** On the page and not hidden: closed menus are often only see-through or clipped. */
function shown(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  if ('checkVisibility' in el) return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  return getComputedStyle(el).visibility !== 'hidden';
}

/** Every element on this page that a step points at, visible ones only. */
function matches(step: TourStep): HTMLElement[] {
  let els: HTMLElement[];
  try { els = [...document.querySelectorAll<HTMLElement>(step.at)]; } catch { return []; }
  return els.filter((e) => (!step.text || (e.textContent ?? '').trim().startsWith(step.text)) && !e.closest(OURS) && shown(e));
}
/** The one to point at: the first on screen, else the first on the page. */
function pick(els: HTMLElement[]): HTMLElement | null {
  return els.find((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }) ?? els[0] ?? null;
}
function linkTo(page: string): HTMLElement | null {
  if (page.includes('*')) return null;
  const want = [href(page), page];
  return pick([...document.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((a) => want.includes(a.getAttribute('href') ?? '') && !a.closest(OURS) && shown(a)));
}

interface View { tour: Tour; i: number; el: HTMLElement | null; tip: string; done?: boolean; go?: string }

/** What to show for the tour on this page. Moves the step forward when the person is already ahead. */
function resolve(st: State): View {
  const tour = getTour(st)!;
  const n = tour.steps.length;
  if (st.i >= n) return { tour, i: n, el: null, tip: "Done. That's the whole tour.", done: true };
  const path = currentPath();
  const here = (j: number) => pageMatches(tour.steps[j].page, path);
  // Ahead of the tour (a later step is on this page and can be seen): jump to it.
  for (let j = st.i; j < n; j++) {
    // A step for any page ("*") is never jumped to: it would skip everything before it.
    if (!here(j) || (j > st.i && tour.steps[j].page === '*')) continue;
    const el = pick(matches(tour.steps[j]));
    if (el || j === st.i) {
      if (j !== st.i) { st.i = j; save(st); }
      if (el) return { tour, i: j, el, tip: tour.steps[j].tip };
    }
  }
  const step = tour.steps[st.i];
  if (here(st.i)) return { tour, i: st.i, el: null, tip: `${step.tip}. There's none on this page right now.`.replace('..', '.') };
  // A link on this page to the step's page.
  const link = linkTo(step.page);
  if (link) return { tour, i: st.i, el: link, tip: step.open ?? `Open ${(link.textContent ?? '').trim() || 'this'}` };
  // Came back a page (the step's page is one of many, like a booking): point at that page's
  // step again, without moving the tour back. Not for steps that are only read.
  for (let j = st.i - 1; j >= 0; j--) {
    if (!here(j) || tour.steps[j].info) continue;
    const el = pick(matches(tour.steps[j]));
    if (el) return { tour, i: j, el, tip: tour.steps[j].tip };
  }
  if (step.page.includes('*')) return { tour, i: st.i, el: null, tip: 'Go back to the page you were on' };
  return { tour, i: st.i, el: null, tip: step.open ?? step.tip, go: step.page };
}

// ---------- the cursor and the bar ----------
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let gc: HTMLElement | null = null;
let bar: HTMLElement | null = null;
let target: HTMLElement | null = null;
let scrolledFor = '';

function build(): void {
  if (gc) return;
  gc = document.createElement('div');
  gc.id = 'gc';
  gc.setAttribute('aria-hidden', 'true');
  gc.innerHTML = '<div class="bob"><svg class="ptr" width="30" height="34" viewBox="0 0 30 34"><path d="M3 2 L3 26 L9.5 20.5 L14 31 L19 29 L14.5 18.5 L23 18.5 Z" fill="#fff" stroke="#241d31" stroke-width="2" stroke-linejoin="round"/></svg><span class="tip"></span></div>';
  bar = document.createElement('div');
  bar.id = 'gt-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Guide tour');
  bar.innerHTML = '<button type="button" class="gt-tog" aria-pressed="true" title="Show or hide the guide cursor">&#9757; Guide</button>'
    + '<p class="gt-msg" aria-live="polite"><strong class="gt-title"></strong> <span class="gt-count"></span><br /><span class="gt-tip"></span></p>'
    + '<a class="gt-go" hidden>Take me there</a><button type="button" class="gt-next">Next</button><button type="button" class="gt-end">End tour</button>';
  document.body.append(gc, bar);
  bar.querySelector('.gt-tog')!.addEventListener('click', () => {
    const st = load(); if (!st) return;
    st.off = !st.off; save(st); update();
  });
  bar.querySelector('.gt-next')!.addEventListener('click', () => {
    const st = load(); if (!st) return;
    st.i = resolve(st).i + 1; save(st); update();
  });
  bar.querySelector('.gt-end')!.addEventListener('click', () => { save(null); update(); });
}

function place(): void {
  raf = 0;
  if (target) target.classList.remove('gt-target');
  target = null;
  const st = load();
  if (!st) { gc?.remove(); bar?.remove(); gc = bar = null; return; }
  build();
  const v = resolve(st);
  const n = v.tour.steps.length;
  bar!.querySelector('.gt-title')!.textContent = v.tour.title;
  bar!.querySelector('.gt-count')!.textContent = v.done ? '' : `(step ${v.i + 1} of ${n})`;
  bar!.querySelector('.gt-tip')!.textContent = st.off ? 'The guide cursor is off.' : v.tip;
  const tog = bar!.querySelector('.gt-tog')!;
  tog.setAttribute('aria-pressed', String(!st.off));
  (bar!.querySelector('.gt-next') as HTMLElement).hidden = !!v.done || !!st.off;
  // The tour of your role opens by itself at first sign-in: its first step is a prompt, Start or Dismiss.
  const prompt = st.id === ROLE_TOUR_ID && v.i === 0 && !v.done;
  bar!.querySelector('.gt-end')!.textContent = v.done ? 'Close' : prompt ? 'Dismiss' : 'End tour';
  bar!.querySelector('.gt-next')!.textContent = prompt ? 'Start the tour' : 'Next';
  bar!.classList.toggle('prompt', prompt);
  const go = bar!.querySelector<HTMLAnchorElement>('.gt-go')!;
  go.hidden = !v.go || !!st.off;
  if (v.go) go.href = href(v.go);
  bar!.classList.toggle('done', !!v.done);
  const c = gc!;
  if (st.off || !v.el) { c.classList.remove('on'); return; }
  const el = v.el;
  target = el;
  el.classList.add('gt-target');
  const key = `${v.tour.id}/${v.i}/${location.pathname}`;
  if (key !== scrolledFor) {
    scrolledFor = key;
    const r0 = el.getBoundingClientRect();
    if (r0.top < 40 || r0.bottom > innerHeight - 110) {
      el.scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' });
    }
  }
  const r = el.getBoundingClientRect();
  const W = innerWidth, H = innerHeight;
  const barTop = bar!.getBoundingClientRect().top || H;
  let x = r.left + Math.min(r.width * 0.5, r.width - 14, 120);
  const vt = Math.max(r.top, 8), vb = Math.min(r.bottom, barTop - 10);
  let y: number;
  let label = v.tip;
  if (vb - vt >= 12) y = r.height > 160 ? vt + Math.min(60, (vb - vt) / 2) : vt + (vb - vt) * 0.6;
  else if (r.bottom <= 8) { label = `Scroll up: ${v.tip}`; y = 16; }
  else { label = `Scroll down: ${v.tip}`; y = barTop - 90; }
  x = Math.max(6, Math.min(W - 36, x));
  const tp = c.querySelector<HTMLElement>('.tip')!;
  tp.textContent = label;
  const tw = tp.offsetWidth;
  tp.style.left = `${Math.max(8 - x, Math.min(30, W - 8 - x - tw))}px`;
  c.classList.toggle('up', y > barTop - 130);
  c.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  c.classList.add('on');
}

let raf = 0;
function update(): void {
  if (raf) return;
  raf = requestAnimationFrame(place);
  // Background tabs don't run animation frames.
  setTimeout(() => { if (raf) { cancelAnimationFrame(raf); place(); } }, 150);
}

// ---------- moving on when the step's element is used ----------
const FIELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), select, textarea';

/** The step whose element holds `node`: this step and later ones first, then earlier ones. */
function stepAt(st: State, node: Element): number {
  const tour = getTour(st)!;
  const n = tour.steps.length;
  const order = [...Array.from({ length: n - st.i }, (_, k) => st.i + k), ...Array.from({ length: st.i }, (_, k) => st.i - 1 - k)];
  const path = currentPath();
  for (const j of order) {
    const step = tour.steps[j];
    if (j !== st.i && step.page === '*') continue;
    if (pageMatches(step.page, path) && matches(step).some((el) => el.contains(node))) return j;
  }
  return -1;
}

function advance(node: Element, kind: 'click' | 'change'): void {
  const st = load();
  if (!st || st.off || node.closest(OURS)) return;
  const j = stepAt(st, node);
  if (j < 0) return;
  const el = matches(getTour(st)!.steps[j]).find((e) => e.contains(node))!;
  const field = el.matches(FIELD);
  if (kind === 'click' && field) return; // typing and picking move on when the value changes
  if (kind === 'change' && !field) return;
  const submit = el.closest('button, input[type="submit"]') as HTMLButtonElement | null;
  if (submit && submit.type === 'submit' && submit.form && !submit.form.checkValidity()) return;
  st.i = j + 1;
  save(st);
  update();
}

document.addEventListener('click', (e) => {
  const t = e.target as Element | null;
  if (!t) return;
  const start = t.closest<HTMLElement>('[data-tour-start]');
  if (start) {
    const id = start.dataset.tourStart ?? '';
    const st: State = id === ROLE_TOUR_ID ? { id, i: 0, ...mine(start) } : { id, i: 0 };
    const tour = getTour(st);
    if (!tour) return;
    e.preventDefault();
    save(st);
    const first = tourStart(tour);
    if (first && !pageMatches(first, currentPath())) location.href = href(first);
    else update();
    return;
  }
  advance(t, 'click');
}, true);
document.addEventListener('change', (e) => { if (e.target instanceof Element) advance(e.target, 'change'); }, true);

// ---------- the tour of your role, started by itself the first time someone signs in ----------
interface Nav { areas?: string[]; position?: string }
function navCookie(): Nav {
  try {
    const m = /(?:^|;\s*)uwomeds_nav=([^;]*)/.exec(document.cookie);
    const nav = m ? JSON.parse(decodeURIComponent(m[1])) : null;
    return { areas: Array.isArray(nav?.areas) ? nav.areas.filter((a: unknown) => typeof a === 'string') : [], position: typeof nav?.position === 'string' ? nav.position : undefined };
  } catch { return {}; }
}
/** The person's position and areas: from the button the server drew, else the sign-in cookie. */
function mine(el?: HTMLElement): Nav {
  if (el?.dataset.areas) {
    try { return { areas: JSON.parse(el.dataset.areas), position: el.dataset.position || undefined }; } catch { /* fall through */ }
  }
  return navCookie();
}
const SEEN = 'hippo-role-tour-seen';
function autoStart(): void {
  if (load()) return;
  const nav = navCookie();
  if (!nav.areas?.length) return;
  const key = `${nav.position ?? ''}|${nav.areas.join(',')}`;
  try {
    // Browser tests skip it unless they ask for it, so the bar doesn't cover what they click.
    if (navigator.webdriver && localStorage.getItem('hippo-tour-auto') !== '1') return;
    if (localStorage.getItem(SEEN) === key) return;
    localStorage.setItem(SEEN, key);
  } catch { return; }
  save({ id: ROLE_TOUR_ID, i: 0, ...nav });
}
autoStart();

let scrollTimer = 0;
addEventListener('scroll', () => {
  gc?.classList.add('snap');
  clearTimeout(scrollTimer);
  scrollTimer = window.setTimeout(() => gc?.classList.remove('snap'), 150);
  update();
}, { passive: true });
addEventListener('resize', update);
addEventListener('pageshow', update);
const main = document.getElementById('main');
if (main) new MutationObserver(update).observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'aria-expanded', 'disabled'] });
update();
