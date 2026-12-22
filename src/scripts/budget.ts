/** The club budget form (src/pages/clubs/[slug]/budget.astro): "Add another" shows the next
 *  hidden event, cost line or request, and the totals add up as you type. Without this script
 *  the "Add another" buttons post the form and the page comes back with one more row. */
import { formatMoney, parseMoney, sumMoney } from '../lib/budget';

const form = document.getElementById('budget-form');

function amount(input: HTMLInputElement): number | null {
  const n = parseMoney(input.value);
  return n === null || Number.isNaN(n) ? null : n;
}

function recompute(root: HTMLElement): void {
  const eventTotals = [...root.querySelectorAll<HTMLElement>('[data-event]')].map((ev) => {
    const total = sumMoney([...ev.querySelectorAll<HTMLInputElement>('[data-total]')].map(amount));
    const out = ev.querySelector('[data-event-total]');
    if (out) out.textContent = formatMoney(total);
    return total;
  });
  const misc = sumMoney([...root.querySelectorAll<HTMLInputElement>('[data-misc] [data-total]')].map(amount));
  const miscOut = root.querySelector('[data-misc-total]');
  if (miscOut) miscOut.textContent = formatMoney(misc);
  const grand = root.querySelector('#budget-grand');
  if (grand) grand.textContent = formatMoney(sumMoney([...eventTotals, misc]));
}

/** Show the first hidden row in `rows`; hide the button when none are left. */
function showNext(rows: HTMLElement[], button: HTMLElement): void {
  const next = rows.find((r) => r.hidden);
  if (!next) return;
  next.hidden = false;
  next.querySelector<HTMLInputElement>('input')?.focus();
  if (!rows.some((r) => r.hidden)) button.hidden = true;
}

if (form) {
  form.querySelectorAll<HTMLButtonElement>('[data-add-event], [data-add-line], [data-add-misc]').forEach((b) => {
    b.type = 'button';
  });
  form.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-add-event], [data-add-line], [data-add-misc]');
    if (!btn) return;
    e.preventDefault();
    if (btn.hasAttribute('data-add-event')) {
      showNext([...form.querySelectorAll<HTMLElement>('[data-event]')], btn);
    } else if (btn.hasAttribute('data-add-misc')) {
      showNext([...form.querySelectorAll<HTMLElement>('[data-misc]')], btn);
    } else {
      const ev = btn.closest<HTMLElement>('[data-event]');
      if (ev) showNext([...ev.querySelectorAll<HTMLElement>('[data-line]')], btn);
    }
  });
  form.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).matches('[data-total]')) recompute(form);
  });
  document.getElementById('form-errors')?.focus();
}
