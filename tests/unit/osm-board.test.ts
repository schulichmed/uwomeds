import { describe, expect, it } from 'vitest';
import { initiativeFromForm, ownerFromForm, type Task } from '../../src/lib/club-board';
import { dueLabel, groupTasks, ownersOf, summarise, timeline } from '../../src/lib/osm-board';

const task = (over: Partial<Task>): Task => ({
  id: over.title ?? 'x', step: null, title: 'Task', owner: '', due: null, status: 'todo', notes: '', linkUrl: null, position: 0, initiative: '', ...over,
});

describe('groupTasks', () => {
  const tasks = [
    task({ title: 'Budget', step: 'budget' }),
    task({ title: 'Proposal', step: 'proposal' }),
    task({ title: 'Book room', initiative: 'Fall Workshop', due: '2026-11-03' }),
    task({ title: 'Posters', initiative: 'Fall Workshop', status: 'done', due: '2026-10-01' }),
    task({ title: 'Snacks', initiative: 'Zeta Social' }),
    task({ title: 'Loose end' }),
  ];
  const groups = groupTasks(tasks, [{ id: 'i1', name: 'Fall workshop', when: 'Nov 3', ideas: ['Live demo'] }, { id: 'i2', name: 'Empty one', when: '', ideas: [] }]);
  it('puts the club year first, in step order, then initiatives, task-only names and Other', () => {
    expect(groups.map((g) => g.name)).toEqual(['Club year', 'Fall workshop', 'Empty one', 'Zeta Social', 'Other']);
    expect(groups[0].tasks.map((t) => t.title)).toEqual(['Proposal', 'Budget']);
  });
  it('matches task initiatives to saved ones ignoring case, open tasks first', () => {
    expect(groups[1].tasks.map((t) => t.title)).toEqual(['Book room', 'Posters']);
    expect(groups[1].initiativeId).toBe('i1');
    expect(groups[3].initiativeId).toBeNull();
  });
});

describe('dueLabel and summarise', () => {
  it('labels overdue, soon and today as on the OSM board', () => {
    expect(dueLabel('2026-12-20', 'todo', '2026-12-21')).toEqual({ text: 'Sun, Dec 20 · overdue', state: 'over' });
    expect(dueLabel('2026-12-24', 'doing', '2026-12-21')).toEqual({ text: 'Thu, Dec 24 · in 3d', state: 'soon' });
    expect(dueLabel('2026-12-21', 'todo', '2026-12-21').text).toContain('today');
    expect(dueLabel('2026-12-20', 'done', '2026-12-21').state).toBe('');
    expect(dueLabel(null, 'todo', '2026-12-21').text).toBe('No date');
  });
  it('counts overdue, this week, in progress and done', () => {
    const s = summarise([task({ due: '2026-12-01' }), task({ due: '2026-12-25', status: 'doing' }), task({ status: 'done', due: '2026-01-01' })], '2026-12-21');
    expect(s).toEqual({ overdue: 1, week: 1, doing: 1, done: 1, total: 3 });
  });
});

describe('owners', () => {
  it('splits "A & B" and treats none as Unassigned', () => {
    expect(ownersOf({ owner: 'Sam & Alex' })).toEqual(['Sam', 'Alex']);
    expect(ownersOf({ owner: '' })).toEqual(['Unassigned']);
  });
  it('joins ticked owners and a typed one', () => {
    const f = new FormData();
    f.append('owner', 'Sam');
    f.append('owner', 'Alex');
    f.append('owner_other', ' Jo & Kim ');
    expect(ownerFromForm(f)).toBe('Sam & Alex & Jo and Kim');
  });
  it('reads the initiative menu or the new name', () => {
    const f = new FormData();
    f.set('initiative', '__new');
    f.set('initiative_new', '  Winter   Social ');
    expect(initiativeFromForm(f)).toBe('Winter Social');
    f.set('initiative', '_other');
    expect(initiativeFromForm(f)).toBe('');
    f.set('initiative', 'Fall Workshop');
    expect(initiativeFromForm(f)).toBe('Fall Workshop');
  });
});

describe('timeline', () => {
  it('spans whole months and places bars and diamonds 6px a day', () => {
    const groups = groupTasks([task({ title: 'A', initiative: 'X', due: '2026-11-03' }), task({ title: 'B', initiative: 'X', due: '2026-11-13' }), task({ title: 'C' })], []);
    const tl = timeline(groups, '2026-10-15')!;
    expect(tl.months.map((m) => m.label)).toEqual(['Oct 26', 'Nov 26']);
    expect(tl.today).toBe(14 * 6);
    expect(tl.rows[0].bar).toMatchObject({ left: 33 * 6, width: 10 * 6 });
    expect(tl.undated).toBe(1);
  });
  it('is empty without dated tasks', () => {
    expect(timeline(groupTasks([task({})], []), '2026-12-21')).toBeNull();
  });
});
