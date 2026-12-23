// Event cards on the month grid (src/components/CalendarGrid.astro): a click opens the event's
// <dialog> next to the event; Escape, the close button or a click outside closes it.
const GAP = 8;

function place(dlg: HTMLDialogElement, from: HTMLElement) {
  const r = from.getBoundingClientRect();
  const w = dlg.offsetWidth;
  const h = dlg.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  // Beside the event (right if it fits, else left), lined up with its top, kept on screen.
  let left = r.right + GAP + w <= vw - GAP ? r.right + GAP : r.left - GAP - w;
  left = Math.max(GAP, Math.min(left, vw - w - GAP));
  const top = Math.max(GAP, Math.min(r.top, vh - h - GAP));
  dlg.style.left = `${left}px`;
  dlg.style.top = `${top}px`;
}

document.addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement;
  const opener = t.closest<HTMLElement>('[data-cal-open]');
  if (opener) {
    const dlg = document.getElementById(opener.dataset.calOpen ?? '') as HTMLDialogElement | null;
    if (!dlg) return;
    document.querySelectorAll<HTMLDialogElement>('dialog.cal-pop[open]').forEach((d) => d.close());
    dlg.showModal();
    place(dlg, opener);
    return;
  }
  if (t.closest('[data-cal-close]')) {
    t.closest('dialog')?.close();
    return;
  }
  // A click on the backdrop lands on the dialog itself, outside its box.
  if (t instanceof HTMLDialogElement && t.classList.contains('cal-pop')) {
    const r = t.getBoundingClientRect();
    const { clientX: x, clientY: y } = ev as MouseEvent;
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) t.close();
  }
});

window.addEventListener('resize', () => document.querySelectorAll<HTMLDialogElement>('dialog.cal-pop[open]').forEach((d) => d.close()));
