-- New club proposals (Noor, 2026-12-21): replaces the "New Club Proposal Form" document that
-- students emailed to the Community Relations Director. Any signed-in student proposes a club;
-- community admins (the Community Relations Directors) and the IT Director approve or decline.
-- Approving creates the club page in one step: the mission becomes its description, the
-- proposed execs are shown on it, and the webpage managers go on the exec roster so they can
-- edit it from their first sign-in. Proposers see their own proposals and the decision.

create table public.club_proposals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 200),
  campus text not null check (campus in ('london', 'windsor', 'both')),
  -- [{ name, email, campus }], at least two.
  execs jsonb not null check (jsonb_typeof(execs) = 'array' and jsonb_array_length(execs) between 2 and 30),
  mandate text not null check (length(btrim(mandate)) between 1 and 5000),
  planned_events text not null check (length(btrim(planned_events)) between 1 and 5000),
  edid text not null check (length(btrim(edid)) between 1 and 5000),
  collects_fees boolean not null,
  fee_details text check (length(fee_details) <= 2000),
  short_description text not null check (length(btrim(short_description)) between 1 and 150),
  mission text not null check (length(btrim(mission)) between 1 and 1500),
  -- [{ name, email }], at least one; they get editing rights when the club is approved.
  managers jsonb not null check (jsonb_typeof(managers) = 'array' and jsonb_array_length(managers) between 1 and 10),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decision_note text check (length(decision_note) <= 2000),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  club_id uuid references public.clubs (id) on delete set null,
  submitted_by uuid references auth.users (id) on delete set null,
  submitter_email text not null default '',
  submitted_at timestamptz not null default now(),
  constraint club_proposal_fees check (not collects_fees or length(btrim(coalesce(fee_details, ''))) > 0)
);
create index club_proposals_status on public.club_proposals (status, submitted_at);
create index club_proposals_submitter on public.club_proposals (submitted_by, submitted_at desc);

-- The database decides who sent it and when, and keeps it pending; at most 3 a day each.
create function public.club_proposal_before_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.club_proposals
      where submitted_by = auth.uid() and submitted_at > now() - interval '1 day') >= 3 then
    raise exception 'too many proposals today' using errcode = 'P0001', hint = 'rate_limit';
  end if;
  new.submitted_by := auth.uid();
  new.submitted_at := now();
  new.submitter_email := coalesce((select p.email from public.profiles p where p.id = auth.uid()), '');
  new.status := 'pending';
  new.decision_note := null; new.decided_by := null; new.decided_at := null; new.club_id := null;
  if not new.collects_fees then new.fee_details := null; end if;
  return new;
end
$$;
create trigger club_proposal_before_insert before insert on public.club_proposals
for each row execute function public.club_proposal_before_insert();
revoke execute on function public.club_proposal_before_insert() from public, anon, authenticated;

alter table public.club_proposals enable row level security;
create policy club_proposals_insert on public.club_proposals for insert to authenticated
  with check (public.current_app_role() is not null);
create policy club_proposals_select on public.club_proposals for select to authenticated
  using (submitted_by = auth.uid() or public.is_club_admin());
create policy club_proposals_delete on public.club_proposals for delete to authenticated
  using (public.is_club_admin());
revoke all on public.club_proposals from anon;
revoke update on public.club_proposals from authenticated;

-- Approve: create the club, show the proposed execs, roster the webpage managers, and mark
-- the proposal approved, all or nothing. Returns the new club's slug.
create function public.approve_club_proposal(p_id uuid, p_slug text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  r public.club_proposals;
  new_club uuid;
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can approve clubs' using errcode = '42501';
  end if;
  select * into r from public.club_proposals where id = p_id and status = 'pending' for update;
  if not found then
    raise exception 'this proposal was already decided' using errcode = 'P0002';
  end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'the web address can only use lowercase letters, numbers and dashes' using errcode = '22023';
  end if;
  if exists (select 1 from public.clubs where slug = p_slug) then
    raise exception 'another club already uses that web address' using errcode = '23505';
  end if;

  insert into public.clubs (slug, name, description, campuses)
  values (p_slug, btrim(r.name), btrim(r.mission),
    case r.campus when 'both' then array['london', 'windsor']::public.campus[]
                  else array[r.campus]::public.campus[] end)
  returning id into new_club;

  insert into public.club_execs (club_id, position, name, role_title, email, show_contact)
  select new_club, ord::int, btrim(e->>'name'), '', nullif(public.normalise_email(coalesce(e->>'email', '')), ''), true
  from jsonb_array_elements(r.execs) with ordinality as x(e, ord)
  where length(btrim(coalesce(e->>'name', ''))) > 0;

  insert into public.club_roster (club_id, email, exec_name, role_title)
  select distinct on (public.normalise_email(m->>'email')) new_club, public.normalise_email(m->>'email'), btrim(coalesce(m->>'name', '')), 'Webpage manager'
  from jsonb_array_elements(r.managers) m
  where coalesce(m->>'email', '') like '%@%'
  on conflict do nothing;

  update public.club_proposals
  set status = 'approved', club_id = new_club, decided_by = auth.uid(), decided_at = now()
  where id = p_id;
  return p_slug;
end
$$;

create function public.decline_club_proposal(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can decline clubs' using errcode = '42501';
  end if;
  update public.club_proposals
  set status = 'declined', decision_note = nullif(btrim(coalesce(p_note, '')), ''), decided_by = auth.uid(), decided_at = now()
  where id = p_id and status = 'pending';
  if not found then
    raise exception 'this proposal was already decided' using errcode = 'P0002';
  end if;
end
$$;

-- The form reads its notice list through this (the recipients table is admin-only).
create function public.proposal_recipients() returns setof text
language sql stable security definer set search_path = ''
as $$ select email from public.notification_recipients where list = 'proposal' order by added_at $$;

revoke execute on function public.approve_club_proposal(uuid, text), public.decline_club_proposal(uuid, text),
  public.proposal_recipients() from public, anon;
grant execute on function public.approve_club_proposal(uuid, text), public.decline_club_proposal(uuid, text),
  public.proposal_recipients() to authenticated;

notify pgrst, 'reload schema';
