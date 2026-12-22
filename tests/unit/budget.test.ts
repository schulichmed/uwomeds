import { describe, expect, it } from 'vitest';
import {
  budgetTotals, csvCell, field, formTotals, formatMoney, fromRow, padForm, parseExecs, parseMoney, readBudget, shortFrom,
  shownCounts, sumMoney, toCsv, toForm,
} from '../../src/lib/budget';
import { budgetStatusLine, linesCsvRows, summarise, summaryCsvRows, yearParam, type ClubBudget } from '../../src/lib/budget-admin';

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe('parseMoney', () => {
  it('reads plain dollar amounts', () => {
    expect(parseMoney('2000')).toBe(2000);
    expect(parseMoney(' $1,100.50 ')).toBe(1100.5);
    expect(parseMoney('60.5')).toBe(60.5);
    expect(parseMoney('')).toBeNull();
  });
  it('refuses ranges, words, a third decimal and huge amounts', () => {
    for (const t of ['20-25', 'abc', '10.555', '-5', '2000000']) expect(parseMoney(t)).toBeNaN();
  });
});

describe('totals', () => {
  it('adds money without drifting', () => {
    expect(sumMoney([0.1, 0.2, null, Number.NaN])).toBe(0.3);
  });
  it('is every event line plus the other requests', () => {
    const t = budgetTotals({
      events: [{ name: 'A', date: '', location: '', london: '', windsor: '', description: '', lines: [{ item: 'Food', cost: '20-25', total: 2000 }, { item: 'Room', cost: '', total: 200 }] }],
      misc: [{ item: 'Bursaries', quantity: '3', cost: '300-500', justification: '', total: 1100 }, { item: 'Website', quantity: '1', cost: '60', justification: '', total: 60 }],
    });
    expect(t).toEqual({ events: [2200], misc: 1160, total: 3360 });
  });
  it('formats dollars', () => {
    expect(formatMoney(3360)).toBe('$3,360');
    expect(formatMoney(99.5)).toBe('$99.50');
  });
});

describe('readBudget', () => {
  const base = {
    club_name: 'Fake Surgery Club',
    execs: 'Sample President, student1@meds.uwo.ca\nSample Treasurer <STUDENT2@meds.uwo.ca>',
    [field.event(1, 'name')]: 'Suture night',
    [field.line(1, 1, 'item')]: 'Food',
    [field.line(1, 1, 'cost')]: '20-25',
    [field.line(1, 1, 'total')]: '$250',
    [field.misc(1, 'item')]: 'Website',
    [field.misc(1, 'total')]: '60',
  };

  it('keeps filled rows, drops empty ones, and adds up', () => {
    const { data, errors } = readBudget(form(base), true);
    expect(errors).toEqual({});
    expect(data.execs).toEqual([
      { name: 'Sample President', email: 'student1@meds.uwo.ca' },
      { name: 'Sample Treasurer', email: 'student2@meds.uwo.ca' },
    ]);
    expect(data.events).toHaveLength(1);
    expect(data.events[0].lines).toEqual([{ item: 'Food', cost: '20-25', total: 250 }]);
    expect(budgetTotals(data).total).toBe(310);
  });

  it('a draft can be half done, but submitting needs names and totals', () => {
    const half = { ...base, [field.event(1, 'name')]: '', [field.line(1, 2, 'item')]: 'Room' };
    expect(readBudget(form(half), false).errors).toEqual({});
    const { errors } = readBudget(form(half), true);
    expect(errors[field.event(1, 'name')]).toMatch(/name/);
    expect(errors[field.line(1, 2, 'total')]).toMatch(/total/);
  });

  it('explains a range typed as a total, even in a draft', () => {
    const { errors } = readBudget(form({ ...base, [field.line(1, 1, 'total')]: '20-25' }), false);
    expect(errors[field.line(1, 1, 'total')]).toMatch(/cost per item/);
  });

  it('submitting needs at least one request and one exec', () => {
    const { errors } = readBudget(form({ club_name: 'Fake Club' }), true);
    expect(errors.requests).toBeTruthy();
    expect(errors.execs).toBeTruthy();
  });

  it('a line with no email is reported by number', () => {
    expect(parseExecs('Sample One, one@meds.uwo.ca\nNo Email').bad).toEqual([2]);
  });
});

describe('the form round trip', () => {
  it('saved data shows again as typed, padded to every slot', () => {
    const data = fromRow({
      club_name: 'Fake', execs: [{ name: 'A', email: 'a@meds.uwo.ca' }],
      events: [{ name: 'E', lines: [{ item: 'Food', cost: '5', total: '12.5' }, { item: 'x', total: 'oops' }] }],
      misc: 'not a list',
    });
    expect(data.events[0].lines.map((l) => l.total)).toEqual([12.5, null]);
    expect(data.misc).toEqual([]);
    const padded = padForm(toForm(data));
    expect(padded.events).toHaveLength(5);
    expect(padded.events[0].lines).toHaveLength(15);
    expect(padded.misc).toHaveLength(15);
    expect(shownCounts(padded)).toMatchObject({ events: 1, misc: 1 });
    expect(shownCounts(padded).lines[0]).toBe(2);
    expect(formTotals(padded).total).toBe(12.5);
  });
  it('a short description from a long one', () => {
    expect(shortFrom('One. Two.')).toBe('One. Two.');
    expect(shortFrom(`First sentence here. ${'x'.repeat(400)}`)).toBe('First sentence here.');
  });
});

describe('finance CSV', () => {
  it('quotes and defuses formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell(12.5)).toBe('12.5');
    expect(csvCell(null)).toBe('');
    expect(toCsv([['a', 1], ['b', null]])).toBe('a,1\r\nb,\r\n');
  });

  const rows: ClubBudget[] = [
    {
      club: { id: '1', slug: 'fake-a', name: 'Fake A', archived: false },
      budget: {
        id: 'b1', status: 'allocated', total_requested: 310, allocated: 200, finance_note: 'Fund the night.', submitted_at: '2026-10-30T16:00:00Z',
        submitter_email: 'student1@meds.uwo.ca', updated_at: '', reviewed_at: null,
        data: fromRow({ club_name: 'Fake A', events: [{ name: 'Night', lines: [{ item: 'Food', cost: '20-25', total: 250 }] }], misc: [{ item: 'Website', total: 60 }] }),
      },
    },
    { club: { id: '2', slug: 'fake-b', name: 'Fake B', archived: false }, budget: null },
  ];

  it('one row per club, those without a budget too', () => {
    const csv = summaryCsvRows(rows, '2026-27');
    expect(csv).toHaveLength(3);
    expect(csv[1]).toEqual(['Fake A', '2026-27', 'Allocated', 1, 250, 60, 310, 200, '', '2026-10-30', 'student1@meds.uwo.ca', 'Fund the night.']);
    expect(csv[2].slice(0, 3)).toEqual(['Fake B', '2026-27', 'Not started']);
  });
  it('one row per cost line', () => {
    const csv = linesCsvRows(rows, '2026-27');
    expect(csv.map((r) => r[9])).toEqual(['Item', 'Food', 'Website']);
  });
  it('sums only sent budgets', () => {
    expect(summarise(rows)).toEqual({ clubs: 2, sent: 1, waiting: 0, requested: 310, allocated: 200 });
  });
});

describe('dashboard line and year', () => {
  it('says sent or allocated', () => {
    expect(budgetStatusLine({ status: 'allocated', requested: 250, allocated: 200, submittedAt: null }, '2026-12-21')).toBe('Requested $250, allocated $200');
    expect(budgetStatusLine({ status: 'declined', requested: 250, allocated: null, submittedAt: null }, '2026-12-21')).toBe('Requested $250, not funded');
    expect(budgetStatusLine({ status: 'submitted', requested: 250, allocated: null, submittedAt: '2026-10-30T16:00:00Z' }, '2026-12-21')).toBe('Sent Oct 30, requested $250');
    expect(budgetStatusLine(null, '2026-12-21')).toBeNull();
  });
  it('reads ?year= only when it is a real academic year', () => {
    expect(yearParam('2025-26', '2026-27')).toBe('2025-26');
    expect(yearParam('2025-27', '2026-27')).toBe('2026-27');
    expect(yearParam(null, '2026-27')).toBe('2026-27');
  });
});
