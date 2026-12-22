// Turns a task board export (the OSM/CMWIM Apps Script JSON: tasks, initiatives) into SQL that
// copies it onto a club's board on uwomeds.com. Run by .github/workflows/club-board-import.yml.
// The data is fetched at run time and never committed: it names club members.
// Usage: node scripts/club-board-import-sql.mjs <export.json> <club-slug> <academic-year> > import.sql
import { readFileSync } from 'node:fs';

const [file, slug, year] = process.argv.slice(2);
if (!file || !/^[a-z0-9-]+$/.test(slug ?? '') || !/^\d{4}-\d{2}$/.test(year ?? '')) {
  console.error('usage: club-board-import-sql.mjs <export.json> <club-slug> <YYYY-YY>');
  process.exit(2);
}
const data = JSON.parse(readFileSync(file, 'utf8'));
const tasks = Array.isArray(data.tasks) ? data.tasks : [];
const inits = Array.isArray(data.initiatives) ? data.initiatives.filter((i) => i && !i.removed) : [];

const q = (s, max) => `'${String(s ?? '').trim().slice(0, max).replace(/'/g, "''")}'`;
const STATUS = { 'to do': 'todo', 'in progress': 'doing', done: 'done' };
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''));

// Initiatives in board order: first by where their tasks appear, then any with no tasks.
const order = [];
for (const t of tasks) { const n = String(t.initiative ?? '').trim().slice(0, 80); if (n && !order.includes(n)) order.push(n); }
for (const i of inits) { const n = String(i.name ?? '').trim().slice(0, 80); if (n && !order.includes(n)) order.push(n); }
const meta = Object.fromEntries(inits.map((i) => [String(i.name ?? '').trim().slice(0, 80), i]));

const out = ['begin;', `create temp table _club as select id from public.clubs where slug = ${q(slug, 100)};`,
  `do $$ begin if (select count(*) from _club) <> 1 then raise exception 'club not found'; end if; end $$;`];

// Initiatives: add the missing ones; fill an empty date line or ideas, never overwrite text.
order.forEach((n) => {
  const m = meta[n] ?? {};
  out.push(`insert into public.club_board_initiatives (club_id, name, when_line, ideas)
select (select id from _club), ${q(n, 80)}, ${q(m.when, 200)}, ${q(m.ideas, 4000)}
on conflict (club_id, lower(name)) do update set
  when_line = case when public.club_board_initiatives.when_line = '' then excluded.when_line else public.club_board_initiatives.when_line end,
  ideas = case when public.club_board_initiatives.ideas = '' then excluded.ideas else public.club_board_initiatives.ideas end;`);
});

// Tasks: add each one not already on the board (same initiative and title), keeping its order.
tasks.forEach((t, i) => {
  const title = String(t.title ?? '').trim();
  if (!title) return;
  const status = STATUS[String(t.status ?? '').trim().toLowerCase()] ?? 'todo';
  out.push(`insert into public.club_tasks (club_id, academic_year, title, owner, due, status, notes, initiative, position)
select (select id from _club), ${q(year, 7)}, ${q(title, 200)}, ${q(t.owner, 100)}, ${isDate(t.due) ? q(t.due, 10) + '::date' : 'null'},
       ${q(status, 5)}, ${q(t.notes, 2000)}, ${q(t.initiative, 80)}, ${100 + i}
where not exists (select 1 from public.club_tasks x where x.club_id = (select id from _club) and x.academic_year = ${q(year, 7)}
  and x.step is null and lower(x.title) = lower(${q(title, 200)}) and x.initiative = ${q(t.initiative, 80)});`);
});
out.push(`select (select count(*) from public.club_tasks where club_id = (select id from _club) and academic_year = ${q(year, 7)} and step is null) as tasks,
       (select count(*) from public.club_board_initiatives where club_id = (select id from _club)) as initiatives;`);
out.push('commit;');
console.log(out.join('\n'));
console.error(`initiatives: ${order.length}, tasks in export: ${tasks.length}`);
