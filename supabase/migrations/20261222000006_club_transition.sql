-- Club transition reports (Noor, 2026-12-21): replaces the council's Google Form "Schulich
-- Meds Hippo Clubs Transition Form". Each spring an outgoing exec of every club sends the
-- form with the club's transition document, from the club dashboard. Any signed-in user may
-- submit (as on the Google Form). Community admins (the Community Relations Directors) and
-- the IT Director read all of them; a club's own execs and the person who sent one read
-- their club's. Every submission is kept for the council's records; the admin page shows the latest
-- one per club and academic year.

-- The unused club event report list goes (same as 20261222000003, so either order works),
-- and the new "transition" list arrives.
delete from public.notification_recipients where list = 'club_event';
alter table public.notification_recipients drop constraint notification_recipients_list_check;
alter table public.notification_recipients add constraint notification_recipients_list_check
  check (list in ('booking_london', 'booking_windsor', 'contact', 'research', 'transition', 'proposal'));

-- The academic year a moment falls in, Toronto time, starting September 1: '2026-27'.
create function public.academic_year(at timestamptz default now()) returns text
language sql stable set search_path = ''
as $$
  select case when extract(month from at at time zone 'America/Toronto') >= 9
    then to_char(at at time zone 'America/Toronto', 'YYYY') || '-' ||
         lpad(((extract(year from at at time zone 'America/Toronto')::int + 1) % 100)::text, 2, '0')
    else (extract(year from at at time zone 'America/Toronto')::int - 1)::text || '-' ||
         lpad((extract(year from at at time zone 'America/Toronto')::int % 100)::text, 2, '0')
  end
$$;

create table public.club_transition_reports (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete restrict,
  academic_year text not null check (academic_year ~ '^\d{4}-\d{2}$'),
  continuing boolean not null,
  campus text not null check (campus in ('london', 'windsor', 'both')),
  current_execs jsonb not null check (jsonb_typeof(current_execs) = 'array' and jsonb_array_length(current_execs) between 1 and 60),
  incoming_execs jsonb not null check (jsonb_typeof(incoming_execs) = 'array' and jsonb_array_length(incoming_execs) between 0 and 60),
  maintainer_name text not null default '' check (length(maintainer_name) <= 200),
  maintainer_email text not null default '' check (maintainer_email = '' or (maintainer_email = public.normalise_email(maintainer_email) and maintainer_email like '%@%')),
  members int not null check (members between 0 and 100000),
  has_advisor boolean not null,
  advisor text check (length(advisor) <= 300),
  events_held int not null check (events_held between 0 and 10),
  first_event text not null check (length(trim(first_event)) between 1 and 500),
  second_event text not null check (length(trim(second_event)) between 1 and 500),
  allocated_budget text not null check (length(trim(allocated_budget)) between 1 and 200),
  money_spent text not null check (length(trim(money_spent)) between 1 and 200),
  document_path text not null check (length(document_path) <= 300),
  submitted_by uuid references auth.users (id) on delete set null,
  submitter_email text not null,
  submitted_at timestamptz not null default now(),
  late boolean not null default false,
  constraint club_transition_advisor check (not has_advisor or length(trim(coalesce(advisor, ''))) > 0),
  -- A continuing club names its incoming execs and webpage manager; an ending one need not.
  constraint club_transition_incoming check (not continuing or (jsonb_array_length(incoming_execs) > 0 and maintainer_email <> ''))
);
create index club_transition_reports_year on public.club_transition_reports (academic_year, club_id, submitted_at desc);

-- Where club reimbursements go: the finance team's own form (Noor, 2026-12-21: receipts,
-- phone numbers and addresses stay off this site). Community admins set the link.
insert into public.site_settings (key, value) values ('reimbursement_form_url', '""')
on conflict (key) do nothing;

-- The deadline, as an ISO date. Community admins change it on /admin/transitions/.
insert into public.site_settings (key, value) values ('transition_deadline', '"2027-05-25"')
on conflict (key) do nothing;

-- The database decides who sent it, when, for which year, and whether it was late; the
-- document must sit in this club's folder for this year.
create function public.club_transition_before_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  deadline date;
begin
  new.submitted_by := auth.uid();
  new.submitted_at := now();
  new.academic_year := public.academic_year(now());
  new.submitter_email := coalesce((select p.email from public.profiles p where p.id = auth.uid()), new.submitter_email, '');
  begin
    deadline := (select (s.value #>> '{}')::date from public.site_settings s where s.key = 'transition_deadline');
  exception when others then
    deadline := null;
  end;
  new.late := deadline is not null and (now() at time zone 'America/Toronto')::date > deadline;
  if new.document_path not like 'transition/' || new.academic_year || '/' || new.club_id::text || '/%' then
    raise exception 'the document must be in this club''s folder for this year' using errcode = '22023';
  end if;
  if not new.has_advisor then new.advisor := null; end if;
  return new;
end
$$;
create trigger club_transition_before_insert before insert on public.club_transition_reports
for each row execute function public.club_transition_before_insert();
revoke execute on function public.club_transition_before_insert() from public, anon, authenticated;

alter table public.club_transition_reports enable row level security;
create policy club_transition_insert on public.club_transition_reports for insert to authenticated
  with check (submitted_by = auth.uid() and public.current_app_role() is not null
    and exists (select 1 from public.clubs c where c.id = club_id and not c.archived));
create policy club_transition_select on public.club_transition_reports for select to authenticated
  using (public.is_club_admin() or submitted_by = auth.uid() or public.is_club_editor(club_id));
create policy club_transition_delete on public.club_transition_reports for delete to authenticated
  using (public.is_club_admin());
revoke all on public.club_transition_reports from anon;

-- The form reads its notice list through this (the recipients table is admin-only).
create function public.transition_recipients() returns setof text
language sql stable security definer set search_path = ''
as $$ select email from public.notification_recipients where list = 'transition' order by added_at $$;
revoke execute on function public.transition_recipients() from public, anon;
grant execute on function public.transition_recipients() to authenticated;

-- Community admins (not only the IT Director) set the deadline.
create function public.set_transition_deadline(p_deadline date) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can change the deadline' using errcode = '42501';
  end if;
  insert into public.site_settings (key, value) values ('transition_deadline', to_jsonb(p_deadline::text))
  on conflict (key) do update set value = excluded.value;
end
$$;
revoke execute on function public.set_transition_deadline(date) from public, anon;
grant execute on function public.set_transition_deadline(date) to authenticated;

create function public.set_reimbursement_form_url(p_url text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can change the reimbursement link' using errcode = '42501';
  end if;
  if coalesce(p_url, '') <> '' and p_url !~ '^https://[^\s]+$' then
    raise exception 'the link must start with https://' using errcode = '22023';
  end if;
  insert into public.site_settings (key, value) values ('reimbursement_form_url', to_jsonb(coalesce(p_url, '')))
  on conflict (key) do update set value = excluded.value;
end
$$;
revoke execute on function public.set_reimbursement_form_url(text) from public, anon;
grant execute on function public.set_reimbursement_form_url(text) to authenticated;

-- Storage: private. Anyone signed in uploads into transition/<year>/<club id>/; the uploader
-- and community admins read; community admins delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('transition-reports', 'transition-reports', false, 10485760, array[
  'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

create function public.transition_upload_ok(object_name text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare parts text[] := storage.foldername(object_name);
begin
  return parts[1] = 'transition'
    and parts[2] = public.academic_year(now())
    and parts[3] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (select 1 from public.clubs c where c.id = parts[3]::uuid and not c.archived)
    and public.current_app_role() is not null;
end
$$;

create policy transition_reports_insert on storage.objects for insert to authenticated
with check (bucket_id = 'transition-reports' and public.transition_upload_ok(name));
create policy transition_reports_select on storage.objects for select to authenticated
using (bucket_id = 'transition-reports' and (owner_id = auth.uid()::text or public.is_club_admin()
  or ((storage.foldername(name))[3] ~ '^[0-9a-f-]{36}$' and public.is_club_editor(((storage.foldername(name))[3])::uuid))));
create policy transition_reports_delete on storage.objects for delete to authenticated
using (bucket_id = 'transition-reports' and public.is_club_admin());

notify pgrst, 'reload schema';
