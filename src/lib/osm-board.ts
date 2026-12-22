/**
 * The club task board's layout, after the OSM task board (Noor, 2026-12-21): a summary strip,
 * then one section per initiative with dense task rows, or a timeline (Gantt) of the dated
 * tasks. Pure functions, so the page and its tests share them.
 */
import { CLUB_YEAR, STEPS, type Initiative, type Task, type TaskStatus } from './club-board';

export const STATUS_PILL: Record<TaskStatus, string> = { todo: 'To do', doing: 'In progress', done: 'Done' };

export interface Group {
  /** Stable key for filters: "year", "i:<name lowercased>" or "other". */
  key: string;
  name: string;
  when: string;
  ideas: string[];
  /** The initiatives table row, when the group has one (it can then be edited or removed). */
  initiativeId: string | null;
  kind: 'year' | 'initiative' | 'other';
  tasks: Task[];
}

const dayMs = 86_400_000;
const days = (iso: string) => Math.round(Date.parse(`${iso}T12:00:00Z`) / dayMs);

/** Each task's owners: "Sam & Alex" is two owners; none is "Unassigned". */
export function ownersOf(t: Pick<Task, 'owner'>): string[] {
  const list = (t.owner || '').split(/\s*&\s*/).map((s) => s.trim()).filter(Boolean);
  return list.length ? list : ['Unassigned'];
}

export const groupKey = (name: string) => `i:${name.trim().toLowerCase()}`;

/** Board order inside a group: open before done, then by due date (undated last), then title. */
export function rowOrder(a: Task, b: Task): number {
  return (
    Number(a.status === 'done') - Number(b.status === 'done') ||
    (a.due ?? '9999').localeCompare(b.due ?? '9999') ||
    a.title.localeCompare(b.title)
  );
}

/** The club year first (its steps in timeline order), then the initiatives in the order they
 *  were added, then any initiative only named on a task (A to Z), then "Other". */
export function groupTasks(tasks: Task[], initiatives: Initiative[]): Group[] {
  const stepIndex = (t: Task) => STEPS.findIndex((s) => s.key === t.step);
  const year: Group = {
    key: 'year',
    name: CLUB_YEAR,
    when: 'September to May',
    ideas: [],
    initiativeId: null,
    kind: 'year',
    tasks: tasks.filter((t) => t.step).sort((a, b) => stepIndex(a) - stepIndex(b)),
  };
  const byKey = new Map<string, Group>();
  for (const i of initiatives) {
    byKey.set(groupKey(i.name), { key: groupKey(i.name), name: i.name, when: i.when, ideas: i.ideas, initiativeId: i.id, kind: 'initiative', tasks: [] });
  }
  const named: Group[] = [];
  const other: Group = { key: 'other', name: 'Other', when: '', ideas: [], initiativeId: null, kind: 'other', tasks: [] };
  for (const t of tasks) {
    if (t.step) continue;
    if (!t.initiative) {
      other.tasks.push(t);
      continue;
    }
    const k = groupKey(t.initiative);
    let g = byKey.get(k);
    if (!g) {
      g = { key: k, name: t.initiative, when: '', ideas: [], initiativeId: null, kind: 'initiative', tasks: [] };
      byKey.set(k, g);
      named.push(g);
    }
    g.tasks.push(t);
  }
  named.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  const fromTable = initiatives.map((i) => byKey.get(groupKey(i.name))!);
  for (const g of [...fromTable, ...named, other]) g.tasks.sort(rowOrder);
  return [year, ...fromTable, ...named, ...(other.tasks.length ? [other] : [])];
}

/** "Fri, Oct 30 · overdue", "Mon, Nov 2 · in 3d", "Tue, Dec 1 · today", or the date alone. */
export function dueLabel(due: string | null, status: TaskStatus, today: string): { text: string; state: 'over' | 'soon' | '' } {
  if (!due) return { text: 'No date', state: '' };
  const text = new Date(`${due}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
  if (status === 'done') return { text, state: '' };
  const n = days(due) - days(today);
  if (n < 0) return { text: `${text} · overdue`, state: 'over' };
  if (n <= 7) return { text: `${text} · ${n === 0 ? 'today' : `in ${n}d`}`, state: 'soon' };
  return { text, state: '' };
}

export interface Summary {
  overdue: number;
  week: number;
  doing: number;
  done: number;
  total: number;
}

export function summarise(tasks: Task[], today: string): Summary {
  const open = tasks.filter((t) => t.status !== 'done');
  const until = (t: Task) => days(t.due as string) - days(today);
  return {
    overdue: open.filter((t) => t.due && until(t) < 0).length,
    week: open.filter((t) => t.due && until(t) >= 0 && until(t) <= 7).length,
    doing: tasks.filter((t) => t.status === 'doing').length,
    done: tasks.filter((t) => t.status === 'done').length,
    total: tasks.length,
  };
}

// ---------------------------------------------------------------------------------------
// Timeline (Gantt): whole months from the earlier of today and the first due date to the
// last due date; each group is a bar from its first to its last due date, each task a
// diamond on its due date. Positions are in pixels, 6 a day, as on the OSM board.

export const PX_DAY = 6;

export interface TimelineRow {
  group: Group;
  bar: { left: number; width: number; title: string };
  dots: { task: Task; left: number; cls: 'todo' | 'doing' | 'done' | 'over'; title: string }[];
}

export interface Timeline {
  width: number;
  months: { left: number; width: number; label: string }[];
  today: number;
  rows: TimelineRow[];
  undated: number;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const monthStart = (y: number, m: number) => new Date(Date.UTC(y, m, 1, 12));

export function timeline(groups: Group[], today: string): Timeline | null {
  const dated = groups.map((g) => ({ g, list: g.tasks.filter((t) => t.due).sort((a, b) => (a.due as string).localeCompare(b.due as string)) }));
  const undated = groups.reduce((n, g) => n + g.tasks.filter((t) => !t.due).length, 0);
  const all = dated.flatMap(({ list }) => list.map((t) => days(t.due as string)));
  if (!all.length) return null;
  const t0 = days(today);
  const s = new Date(Math.min(t0, ...all) * dayMs);
  const e = new Date(Math.max(t0, ...all) * dayMs);
  const first = monthStart(s.getUTCFullYear(), s.getUTCMonth());
  const end = monthStart(e.getUTCFullYear(), e.getUTCMonth() + 1);
  const start = days(iso(first));
  const x = (d: number) => (d - start) * PX_DAY;
  const months: Timeline['months'] = [];
  for (let m = first; m < end; m = monthStart(m.getUTCFullYear(), m.getUTCMonth() + 1)) {
    const next = monthStart(m.getUTCFullYear(), m.getUTCMonth() + 1);
    months.push({
      left: x(days(iso(m))),
      width: (days(iso(next)) - days(iso(m))) * PX_DAY,
      label: m.toLocaleDateString('en-CA', { timeZone: 'UTC', month: 'short', year: '2-digit' }),
    });
  }
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
  const rows: TimelineRow[] = dated
    .filter(({ list }) => list.length)
    .map(({ g, list }) => {
      const a = days(list[0].due as string);
      const b = days(list[list.length - 1].due as string);
      return {
        group: g,
        bar: { left: x(a), width: Math.max(b - a, 1) * PX_DAY, title: `${g.name}: ${fmt(list[0].due as string)} to ${fmt(list[list.length - 1].due as string)}` },
        dots: list.map((t) => ({
          task: t,
          left: x(days(t.due as string)),
          cls: t.status === 'done' ? 'done' : days(t.due as string) < t0 ? 'over' : t.status,
          title: `${t.title}\n${t.owner || 'Unassigned'} · ${fmt(t.due as string)} · ${STATUS_PILL[t.status]}`,
        })),
      };
    });
  return { width: x(days(iso(end))), months, today: x(t0), rows, undated };
}
