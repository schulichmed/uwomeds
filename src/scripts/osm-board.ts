/**
 * The club task board's instant behaviour, as on the OSM board: filters and the List/Timeline
 * switch apply at once (remembered in this browser), a status menu saves when changed, Edit
 * opens the row's form in place, Delete asks "Delete? Yes No" in the row, and "+ New
 * initiative…" reveals a name box. Without this script the page does the same with plain links
 * and forms. Bundled by Astro, so the strict CSP holds (no inline scripts).
 */
const PREFS = ['init', 'owner', 'status', 'view'] as const;
type Pref = (typeof PREFS)[number];

function pref(k: Pref, v?: string): string | null {
  try {
    if (v === undefined) return localStorage.getItem(`clubboard.${k}`);
    localStorage.setItem(`clubboard.${k}`, v);
  } catch {
    /* private mode: filters still work for this page */
  }
  return null;
}

export function startBoard(): void {
  const root = document.querySelector<HTMLElement>('.osm');
  if (!root) return;
  root.classList.add('js');
  document.getElementById('form-errors')?.focus();

  const fInit = document.getElementById('fInit') as HTMLSelectElement;
  const fOwner = document.getElementById('fOwner') as HTMLSelectElement;
  const fStat = document.getElementById('fStat') as HTMLSelectElement;
  const vList = document.getElementById('vList') as HTMLButtonElement;
  const vTl = document.getElementById('vTl') as HTMLButtonElement;
  const listView = document.getElementById('listView') as HTMLElement;
  const tlView = document.getElementById('tlView') as HTMLElement;
  const msg = document.getElementById('msg') as HTMLElement;
  const fromUrl = new URLSearchParams(location.search);

  // Remembered filters, unless the address names its own.
  const restore = (sel: HTMLSelectElement, k: Pref) => {
    const saved = pref(k);
    if (!fromUrl.has(k) && saved && [...sel.options].some((o) => o.value === saved)) sel.value = saved;
  };
  restore(fInit, 'init');
  restore(fOwner, 'owner');
  restore(fStat, 'status');
  let view = fromUrl.get('view') ?? pref('view') ?? 'list';

  const statusOk = (s: string) => !fStat.value || (fStat.value === 'open' ? s !== 'done' : s === fStat.value);
  const rowOk = (el: HTMLElement) =>
    (!fOwner.value || (el.dataset.owners ?? '').split('|').includes(fOwner.value)) && statusOk(el.dataset.status ?? '');

  function apply(): void {
    const narrowed = !!(fOwner.value || fStat.value);
    listView.querySelectorAll<HTMLElement>('section.init').forEach((sec) => {
      const rows = [...sec.querySelectorAll<HTMLElement>('li.orow')];
      let shown = 0;
      for (const r of rows) {
        r.hidden = !rowOk(r);
        if (!r.hidden) shown++;
      }
      const none = sec.querySelector<HTMLElement>('[data-none]');
      if (none) none.hidden = shown > 0;
      sec.hidden = (!!fInit.value && fInit.value !== sec.dataset.group) || (narrowed && rows.length > 0 && shown === 0) || (narrowed && rows.length === 0);
    });
    tlView.querySelectorAll<HTMLElement>('[data-group]').forEach((el) => {
      const groupOff = !!fInit.value && fInit.value !== el.dataset.group;
      el.hidden = groupOff || (el.dataset.status !== undefined && !rowOk(el));
    });
    listView.hidden = view === 'tl';
    tlView.hidden = view !== 'tl';
    vList.setAttribute('aria-pressed', String(view === 'list'));
    vTl.setAttribute('aria-pressed', String(view === 'tl'));
    const u = new URL(location.href);
    for (const [k, v] of [['init', fInit.value], ['owner', fOwner.value], ['status', fStat.value], ['view', view === 'tl' ? 'tl' : '']] as const) {
      if (v) u.searchParams.set(k, v);
      else u.searchParams.delete(k);
    }
    u.searchParams.delete('ok');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }

  fInit.addEventListener('change', () => { pref('init', fInit.value); apply(); });
  fOwner.addEventListener('change', () => { pref('owner', fOwner.value); apply(); });
  fStat.addEventListener('change', () => { pref('status', fStat.value); apply(); });
  const setView = (v: string) => (ev: Event) => {
    ev.preventDefault();
    view = v;
    pref('view', v);
    apply();
    if (v === 'tl') tlView.scrollLeft = Math.max(0, Number(tlView.dataset.todayX ?? 0) - 120);
  };
  vList.addEventListener('click', setView('list'));
  vTl.addEventListener('click', setView('tl'));
  apply();
  if (view === 'tl') tlView.scrollLeft = Math.max(0, Number(tlView.dataset.todayX ?? 0) - 120);

  // A status menu saves as soon as it changes.
  root.querySelectorAll<HTMLSelectElement>('select[data-autosubmit]').forEach((sel) => {
    sel.addEventListener('change', () => {
      sel.className = `pill ${sel.value}`;
      msg.textContent = 'Saving…';
      sel.form?.requestSubmit();
    });
  });

  // Edit and Cancel open and close the row's form in place.
  root.querySelectorAll<HTMLAnchorElement>('a[data-toggle]').forEach((a) => {
    a.addEventListener('click', (ev) => {
      const target = document.getElementById(a.dataset.toggle ?? '');
      if (!target) return;
      ev.preventDefault();
      target.hidden = !target.hidden;
      if (!target.hidden) target.querySelector<HTMLElement>('input:not([type=hidden]), textarea')?.focus();
    });
  });

  // Delete asks in the row: "Delete? Yes No".
  root.querySelectorAll<HTMLAnchorElement>('a[data-ask-delete]').forEach((a) => {
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      const acts = a.closest('.acts') as HTMLElement;
      const row = a.closest('li.orow') as HTMLElement;
      const id = row.id.replace(/^task-/, '');
      const title = row.querySelector('.title')?.textContent ?? '';
      const before = [...acts.childNodes];
      const ask = document.createElement('span');
      ask.className = 'ask';
      ask.textContent = 'Delete?';
      const form = document.createElement('form');
      form.method = 'post';
      form.className = 'inline-form';
      for (const [n, v] of [['action', 'delete'], ['id', id]]) {
        const i = document.createElement('input');
        i.type = 'hidden';
        i.name = n;
        i.value = v;
        form.append(i);
      }
      const yes = document.createElement('button');
      yes.type = 'submit';
      yes.textContent = 'Yes';
      yes.setAttribute('aria-label', `Yes, delete ${title}`);
      form.append(yes);
      const no = document.createElement('button');
      no.type = 'button';
      no.textContent = 'No';
      no.addEventListener('click', () => acts.replaceChildren(...before));
      acts.replaceChildren(ask, form, no);
      yes.focus();
    });
  });

  // An initiative with tasks can't be removed: say so instead of asking.
  root.querySelectorAll<HTMLAnchorElement>('a[data-remove-init]').forEach((a) => {
    const blocked = a.dataset.removeInit;
    if (!blocked) return;
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      say(blocked);
    });
  });

  // "+ New initiative…" reveals the name box.
  root.querySelectorAll<HTMLElement>('[data-initpick]').forEach((wrap) => {
    const sel = wrap.querySelector('select') as HTMLSelectElement;
    const inp = wrap.querySelector('input') as HTMLInputElement;
    const sync = () => {
      inp.hidden = sel.value !== '__new';
      inp.required = !inp.hidden;
    };
    sel.addEventListener('change', () => { sync(); if (!inp.hidden) inp.focus(); });
    sync();
  });

  // Notes the script shows fade after a few seconds, as on the OSM board. The note after a
  // save (from the server) stays until the next change.
  let timer = 0;
  function say(text: string): void {
    msg.textContent = text;
    clearTimeout(timer);
    timer = window.setTimeout(() => { msg.textContent = ''; }, 4000);
  }
}
