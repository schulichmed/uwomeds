-- Club budgets (Noor, 2026-12-21): the council's "Clubs Budget and Update Requests" spreadsheet
-- as a form on the site. Each fall a club's execs fill in one budget for the academic year (up
-- to 5 events with their cost lines, plus other requests), save drafts, then submit. The VP
-- Finance (finance_admin) and the IT Director read every club's budget, set the allocated
-- amount and a status, and leave a note for the club. A club's own execs and club admins read
-- their club's. Reimbursements stay in the finance team's Microsoft Form (receipts and
-- addresses stay off this site); a budget holds no personal financial data.
--
-- Cost per item stays free text, as on the spreadsheet ("20-25", "300-500"); each line's total
-- is a number, and the database adds them up: the total requested is every event's lines plus
-- the other requests (club fees are not part of it, as on the spreadsheet).
--
-- Writes go only through save_club_budget (execs) and review_club_budget (finance), so an exec
-- can't set a status or an allocated amount, and a sent budget can't change.

create function public.is_finance_admin() returns boolean
language plpgsql stable security definer set search_path = ''
as $$ begin return public.has_role('finance_admin', 'site_admin'); end $$;
revoke execute on function public.is_finance_admin() from public, anon;
grant execute on function public.is_finance_admin() to authenticated;

create table public.club_budgets (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete restrict,
  academic_year text not null check (academic_year ~ '^\d{4}-\d{2}$'),
  club_name text not null default '' check (length(club_name) <= 200),
  short_description text not null default '' check (length(short_description) <= 300),
  long_description text not null default '' check (length(long_description) <= 5000),
  execs jsonb not null default '[]' check (jsonb_typeof(execs) = 'array' and jsonb_array_length(execs) <= 60),
  events jsonb not null default '[]' check (jsonb_typeof(events) = 'array' and jsonb_array_length(events) <= 5),
  misc jsonb not null default '[]' check (jsonb_typeof(misc) = 'array' and jsonb_array_length(misc) <= 15),
  club_fees text not null default '' check (length(club_fees) <= 200),
  total_requested numeric(12, 2) not null default 0,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'allocated', 'declined')),
  allocated numeric(12, 2) check (allocated between 0 and 1000000),
  finance_note text not null default '' check (length(finance_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz,
  submitted_by uuid references auth.users (id) on delete set null,
  submitter_email text not null default '',
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  unique (club_id, academic_year),
  constraint club_budgets_allocated check (status <> 'allocated' or allocated is not null),
  constraint club_budgets_sent check (status = 'draft' or submitted_at is not null)
);
create index club_budgets_year on public.club_budgets (academic_year);

-- One text answer from the form: trimmed, at most max_len characters.
create function public.club_budget_text(obj jsonb, key text, max_len int, label text) returns text
language plpgsql immutable set search_path = ''
as $$
declare v jsonb := obj -> key; t text;
begin
  if v is null or jsonb_typeof(v) = 'null' then return ''; end if;
  if jsonb_typeof(v) <> 'string' then raise exception '% must be text', label using errcode = '22023'; end if;
  t := btrim(v #>> '{}');
  if length(t) > max_len then raise exception '% can be at most % characters', label, max_len using errcode = '22023'; end if;
  return t;
end
$$;

-- A dollar amount: null when blank, else 0 to 1,000,000 with at most two decimals.
create function public.club_budget_money(obj jsonb, key text, label text) returns numeric
language plpgsql immutable set search_path = ''
as $$
declare v jsonb := obj -> key; n numeric;
begin
  if v is null or jsonb_typeof(v) = 'null' then return null; end if;
  if jsonb_typeof(v) <> 'number' then raise exception '% must be a number', label using errcode = '22023'; end if;
  n := (v #>> '{}')::numeric;
  if n < 0 or n > 1000000 or n <> round(n, 2) then
    raise exception '% must be a dollar amount from 0 to 1,000,000', label using errcode = '22023';
  end if;
  return n;
end
$$;

-- The total requested: every event's cost lines plus the other requests.
create function public.club_budget_total(events jsonb, misc jsonb) returns numeric
language sql immutable set search_path = ''
as $$
  select coalesce((select sum((l ->> 'total')::numeric)
      from jsonb_array_elements(coalesce(events, '[]')) e, jsonb_array_elements(coalesce(e -> 'lines', '[]')) l
      where jsonb_typeof(l -> 'total') = 'number'), 0)
    + coalesce((select sum((m ->> 'total')::numeric) from jsonb_array_elements(coalesce(misc, '[]')) m
      where jsonb_typeof(m -> 'total') = 'number'), 0)
$$;

-- The form's answers, checked and rebuilt with only the known fields. Empty rows are dropped.
-- Submitting needs more than a draft: a club name, an exec, at least one request, and every
-- cost line with an item and a total.
create function public.club_budget_clean(p jsonb, p_submit boolean) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  x jsonb; ev jsonb; ln jsonb;
  execs jsonb := '[]'; events jsonb := '[]'; misc jsonb := '[]'; lines jsonb;
  n int := 0;
  nm text; em text; item text; cost text; total numeric; e_obj jsonb; m_obj jsonb;
  club_name text; short_d text; long_d text; fees text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'the budget must be an object' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p -> 'execs', '[]')) <> 'array' or jsonb_typeof(coalesce(p -> 'events', '[]')) <> 'array'
     or jsonb_typeof(coalesce(p -> 'misc', '[]')) <> 'array' then
    raise exception 'execs, events and misc must be lists' using errcode = '22023';
  end if;
  club_name := public.club_budget_text(p, 'club_name', 200, 'The club name');
  short_d := public.club_budget_text(p, 'short_description', 300, 'The short description');
  long_d := public.club_budget_text(p, 'long_description', 5000, 'The long description');
  fees := public.club_budget_text(p, 'club_fees', 200, 'Club fees');

  for x in select value from jsonb_array_elements(coalesce(p -> 'execs', '[]')) loop
    if jsonb_typeof(x) <> 'object' then raise exception 'each exec must be an object' using errcode = '22023'; end if;
    nm := public.club_budget_text(x, 'name', 200, 'An exec''s name');
    em := lower(public.club_budget_text(x, 'email', 254, 'An exec''s email'));
    continue when nm = '' and em = '';
    if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'each exec needs an email address' using errcode = '22023'; end if;
    execs := execs || jsonb_build_array(jsonb_build_object('name', nm, 'email', em));
  end loop;
  if jsonb_array_length(execs) > 60 then raise exception 'list at most 60 execs' using errcode = '22023'; end if;

  for ev in select value from jsonb_array_elements(coalesce(p -> 'events', '[]')) loop
    if jsonb_typeof(ev) <> 'object' or jsonb_typeof(coalesce(ev -> 'lines', '[]')) <> 'array' then
      raise exception 'each event must be an object with a list of cost lines' using errcode = '22023';
    end if;
    n := n + 1;
    lines := '[]';
    for ln in select value from jsonb_array_elements(coalesce(ev -> 'lines', '[]')) loop
      if jsonb_typeof(ln) <> 'object' then raise exception 'each cost line must be an object' using errcode = '22023'; end if;
      item := public.club_budget_text(ln, 'item', 200, 'An item');
      cost := public.club_budget_text(ln, 'cost', 100, 'A cost per item');
      total := public.club_budget_money(ln, 'total', 'A line total');
      continue when item = '' and cost = '' and total is null;
      if p_submit and (item = '' or total is null) then
        raise exception 'event %: each cost line needs an item and a total', n using errcode = '22023';
      end if;
      lines := lines || jsonb_build_array(jsonb_build_object('item', item, 'cost', cost, 'total', total));
    end loop;
    if jsonb_array_length(lines) > 15 then raise exception 'event %: at most 15 cost lines', n using errcode = '22023'; end if;
    e_obj := jsonb_build_object(
      'name', public.club_budget_text(ev, 'name', 200, 'An event name'),
      'date', public.club_budget_text(ev, 'date', 100, 'An event date'),
      'location', public.club_budget_text(ev, 'location', 200, 'An event location'),
      'london', public.club_budget_text(ev, 'london', 50, 'London attendance'),
      'windsor', public.club_budget_text(ev, 'windsor', 50, 'Windsor attendance'),
      'description', public.club_budget_text(ev, 'description', 3000, 'An event description'),
      'lines', lines);
    continue when e_obj ->> 'name' = '' and e_obj ->> 'date' = '' and e_obj ->> 'location' = '' and e_obj ->> 'london' = ''
      and e_obj ->> 'windsor' = '' and e_obj ->> 'description' = '' and jsonb_array_length(lines) = 0;
    if p_submit and e_obj ->> 'name' = '' then raise exception 'event %: give the event a name', n using errcode = '22023'; end if;
    events := events || jsonb_build_array(e_obj);
  end loop;
  if jsonb_array_length(events) > 5 then raise exception 'at most 5 events' using errcode = '22023'; end if;

  for x in select value from jsonb_array_elements(coalesce(p -> 'misc', '[]')) loop
    if jsonb_typeof(x) <> 'object' then raise exception 'each other request must be an object' using errcode = '22023'; end if;
    m_obj := jsonb_build_object(
      'item', public.club_budget_text(x, 'item', 200, 'An item'),
      'quantity', public.club_budget_text(x, 'quantity', 50, 'A number needed'),
      'cost', public.club_budget_text(x, 'cost', 100, 'A cost per item'),
      'justification', public.club_budget_text(x, 'justification', 2000, 'A justification'),
      'total', public.club_budget_money(x, 'total', 'A total'));
    continue when m_obj ->> 'item' = '' and m_obj ->> 'quantity' = '' and m_obj ->> 'cost' = ''
      and m_obj ->> 'justification' = '' and jsonb_typeof(m_obj -> 'total') = 'null';
    if p_submit and (m_obj ->> 'item' = '' or jsonb_typeof(m_obj -> 'total') = 'null') then
      raise exception 'each other request needs an item and a total' using errcode = '22023';
    end if;
    misc := misc || jsonb_build_array(m_obj);
  end loop;
  if jsonb_array_length(misc) > 15 then raise exception 'at most 15 other requests' using errcode = '22023'; end if;

  if p_submit then
    if club_name = '' then raise exception 'give the club name' using errcode = '22023'; end if;
    if jsonb_array_length(execs) = 0 then raise exception 'list at least one exec' using errcode = '22023'; end if;
    if jsonb_array_length(events) = 0 and jsonb_array_length(misc) = 0 then
      raise exception 'add at least one event or other request' using errcode = '22023';
    end if;
  end if;
  return jsonb_build_object('club_name', club_name, 'short_description', short_d, 'long_description', long_d,
    'execs', execs, 'events', events, 'misc', misc, 'club_fees', fees);
end
$$;

-- The database adds up the total, whatever the page sent.
create function public.club_budgets_total() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.total_requested := public.club_budget_total(new.events, new.misc);
  return new;
end
$$;
create trigger club_budgets_total before insert or update on public.club_budgets
for each row execute function public.club_budgets_total();

alter table public.club_budgets enable row level security;
-- No insert, update or delete policies: writes go through the two functions below.
create policy club_budgets_select on public.club_budgets for select to authenticated
  using (public.is_finance_admin() or public.is_club_admin() or public.is_club_editor(club_id));
revoke all on public.club_budgets from anon;
revoke insert, update, delete, truncate on public.club_budgets from authenticated;
grant select on public.club_budgets to authenticated;

-- An exec (or club admin) saves this year's budget for their club, as a draft or sent.
-- Returns the id, status and total; once sent, also the "budget" list for the link-only notice.
create function public.save_club_budget(p_club uuid, p_data jsonb, p_submit boolean default false) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  yr text := public.academic_year(now());
  clean jsonb;
  row_id uuid;
  st text;
  tot numeric;
  submit boolean := coalesce(p_submit, false);
begin
  if auth.uid() is null or public.current_app_role() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if not (public.is_club_editor(p_club) or public.is_club_admin()) then
    raise exception 'only this club''s execs can send its budget' using errcode = '42501';
  end if;
  if not exists (select 1 from public.clubs c where c.id = p_club and not c.archived) then
    raise exception 'no such club' using errcode = 'P0002';
  end if;
  select b.status into st from public.club_budgets b where b.club_id = p_club and b.academic_year = yr for update;
  if st is not null and st <> 'draft' then
    raise exception 'this year''s budget was already sent' using errcode = '55000';
  end if;
  clean := public.club_budget_clean(p_data, submit);

  insert into public.club_budgets as b (club_id, academic_year, club_name, short_description, long_description,
    execs, events, misc, club_fees, updated_by)
  values (p_club, yr, clean ->> 'club_name', clean ->> 'short_description', clean ->> 'long_description',
    clean -> 'execs', clean -> 'events', clean -> 'misc', clean ->> 'club_fees', auth.uid())
  on conflict (club_id, academic_year) do update set
    club_name = excluded.club_name, short_description = excluded.short_description,
    long_description = excluded.long_description, execs = excluded.execs, events = excluded.events,
    misc = excluded.misc, club_fees = excluded.club_fees, updated_at = now(), updated_by = auth.uid()
    where b.status = 'draft'
  returning b.id into row_id;
  if row_id is null then
    raise exception 'this year''s budget was already sent' using errcode = '55000';
  end if;

  if submit then
    update public.club_budgets set status = 'submitted', submitted_at = now(), submitted_by = auth.uid(),
      submitter_email = coalesce((select p.email from public.profiles p where p.id = auth.uid()), '')
    where id = row_id;
  end if;
  select b.status, b.total_requested into st, tot from public.club_budgets b where b.id = row_id;
  return jsonb_build_object('id', row_id, 'status', st, 'total', tot, 'recipients',
    case when submit then coalesce((select jsonb_agg(r.email order by r.added_at) from public.notification_recipients r
      where r.list = 'budget'), '[]'::jsonb) else '[]'::jsonb end);
end
$$;
revoke execute on function public.save_club_budget(uuid, jsonb, boolean) from public, anon;
grant execute on function public.save_club_budget(uuid, jsonb, boolean) to authenticated;

-- The VP Finance (or the IT Director) reviews a sent budget: its status, the allocated amount
-- and a note to the club. "draft" opens it again for the club to change and send again.
create function public.review_club_budget(p_id uuid, p_status text, p_allocated numeric, p_note text) returns void
language plpgsql security definer set search_path = ''
as $$
declare st text;
begin
  if not public.is_finance_admin() then
    raise exception 'only the VP Finance can review budgets' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('draft', 'submitted', 'allocated', 'declined') then
    raise exception 'choose a status' using errcode = '22023';
  end if;
  if p_allocated is not null and (p_allocated < 0 or p_allocated > 1000000) then
    raise exception 'the allocated amount must be from 0 to 1,000,000' using errcode = '22023';
  end if;
  if p_status = 'allocated' and p_allocated is null then
    raise exception 'give the allocated amount' using errcode = '22023';
  end if;
  if length(coalesce(p_note, '')) > 2000 then
    raise exception 'the note can be at most 2000 characters' using errcode = '22023';
  end if;
  select b.status into st from public.club_budgets b where b.id = p_id for update;
  if st is null then raise exception 'no such budget' using errcode = 'P0002'; end if;
  if st = 'draft' then raise exception 'this budget hasn''t been sent yet' using errcode = '55000'; end if;
  update public.club_budgets set status = p_status, allocated = round(p_allocated, 2),
    finance_note = btrim(coalesce(p_note, '')), reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_id;
end
$$;
revoke execute on function public.review_club_budget(uuid, text, numeric, text) from public, anon;
grant execute on function public.review_club_budget(uuid, text, numeric, text) to authenticated;

revoke execute on function public.club_budgets_total() from public, anon, authenticated;

-- The "budget" recipient list (the VP Finance): a link-only notice for each sent budget.
alter table public.notification_recipients drop constraint notification_recipients_list_check;
alter table public.notification_recipients add constraint notification_recipients_list_check
  check (list in ('booking_london', 'booking_windsor', 'contact', 'research', 'transition', 'proposal', 'elections', 'budget'));

notify pgrst, 'reload schema';
