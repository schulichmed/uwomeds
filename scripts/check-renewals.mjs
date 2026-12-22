/**
 * Purpose: list the renewals and deadlines that need a reminder today (plan Task 17).
 * Usage:   node scripts/check-renewals.mjs [docs/overview/renewals.yml] [YYYY-MM-DD]
 * Output:  one JSON line per due item ({ name, due_on, remind_on, cost_cad, action }), which
 *          renewals.yml turns into GitHub issues. Exits 1 on a bad date, naming the item.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DAY = 24 * 60 * 60 * 1000;

/** @param {unknown} value @param {string} name @param {string} field */
function toDate(value, name, field) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''))) throw new Error(`${name}: ${field} must be YYYY-MM-DD`);
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw new Error(`${name}: ${field} is not a real date`);
  return d;
}

/** @typedef {{ name: string, due_on: string, remind_on?: string, cost_cad?: number, action?: string }} Renewal */

/** Reads the file's plain subset of YAML: a list of "- key: value" items.
 *  @param {string} text
 *  @returns {Renewal[]} */
export function parseRenewals(text) {
  /** @type {Record<string, string>[]} */
  const items = [];
  /** @type {Record<string, string> | null} */
  let item = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, '').trimEnd();
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = /^(\s*-\s+|\s+)([a-z_]+):\s*(.*)$/.exec(line);
    if (!m) throw new Error(`can't read line: ${raw.trim()}`);
    if (m[1].includes('-')) {
      item = {};
      items.push(item);
    } else if (!item) throw new Error(`can't read line: ${raw.trim()}`);
    let v = m[3].trim();
    if (/^".*"$/.test(v)) v = v.slice(1, -1);
    item[m[2]] = v;
  }
  return items.map((i) => /** @type {Renewal} */ ({ ...i, cost_cad: i.cost_cad ? Number(i.cost_cad) : undefined }));
}

/** Items whose reminder window (remind_on, default due_on minus 30 days, to due_on) holds today.
 *  @param {Renewal[]} items
 *  @param {Date} today
 *  @returns {Renewal[]} */
export function remindersDue(items, today) {
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return items
    .map((i) => {
      if (!i.name) throw new Error('an item has no name');
      const due = toDate(i.due_on, i.name, 'due_on');
      const remind = i.remind_on ? toDate(i.remind_on, i.name, 'remind_on') : new Date(due.getTime() - 30 * DAY);
      return { ...i, remind_on: remind.toISOString().slice(0, 10), _r: remind.getTime(), _d: due.getTime() };
    })
    .filter((i) => t >= i._r && t <= i._d)
    .map(({ _r, _d, ...i }) => i);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = process.argv[2] ?? fileURLToPath(new URL('../docs/overview/renewals.yml', import.meta.url));
  const today = process.argv[3] ? new Date(`${process.argv[3]}T00:00:00Z`) : new Date();
  try {
    for (const i of remindersDue(parseRenewals(readFileSync(file, 'utf8')), today)) console.log(JSON.stringify(i));
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
