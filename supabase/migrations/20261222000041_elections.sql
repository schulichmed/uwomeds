-- Elections (Noor, 2026-12-21): Hippocratic Council elections on the site instead of an email
-- notice, a Google Form and a public Google Sheet. Voting stays where it is today (Noor's
-- call): the site holds the notice, nominations, platforms and recorded speeches.
--
-- The President, or the Chief Returning Officer if the by-law names one (elections_manager),
-- sets up each election (Noor, 2026-12-21: not the IT Director, who only assigns the role):
-- its positions and terms, timeline, rules and resources. Builder call: these are their own
-- tables, not content_items, because the dates decide when the forms open and close, and the
-- CRO should not get page editor rights over every council page.
--
-- Who sees what (Noor, 2026-12-21: counts until nominations close, names after):
--   before nominations close  the public sees how many nominations each position has;
--   after nominations close   the public sees the candidates' names;
--   after platforms are due   the public sees platforms and speeches (the candidates page).
-- The elections_manager role sees everything at any time. A candidate sees their own rows.
-- Word limits: VP positions 500 words and a 3-minute speech, others 300 words and 2 minutes.

create table public.elections (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  intro_md text not null default '' check (length(intro_md) <= 20000),
  rules_md text not null default '' check (length(rules_md) <= 20000),
  resources_md text not null default '' check (length(resources_md) <= 20000),
  results_md text not null default '' check (length(results_md) <= 20000),
  notice_at timestamptz,
  recommend_open timestamptz,
  recommend_close timestamptz,
  nominations_open timestamptz,
  nominations_close timestamptz,
  platforms_due timestamptz,
  voting_open timestamptz,
  voting_close timestamptz,
  voting_url text check (voting_url ~ '^https://[^\s]+$' and length(voting_url) <= 1000),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  check (nominations_close is null or nominations_open is null or nominations_close > nominations_open),
  check (recommend_close is null or recommend_open is null or recommend_close > recommend_open),
  check (voting_close is null or voting_open is null or voting_close > voting_open)
);

create table public.election_positions (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 200),
  term text not null default '' check (length(term) <= 100),
  kind text not null default 'other' check (kind in ('vp', 'other')),
  details text not null default '' check (length(details) <= 2000),
  position int not null default 0
);
create index election_positions_election on public.election_positions (election_id, position);

create table public.election_nominations (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections (id) on delete cascade,
  position_id uuid not null references public.election_positions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null check (email = public.normalise_email(email)),
  candidate_name text not null check (length(btrim(candidate_name)) between 1 and 200),
  status text not null default 'active' check (status in ('active', 'withdrawn', 'removed')),
  removed_note text check (length(removed_note) <= 1000),
  platform text not null default '' check (length(platform) <= 10000),
  platform_words int not null default 0,
  platform_updated_at timestamptz,
  speech_path text check (length(speech_path) <= 300),
  speech_uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One nomination per position per student (a student may run for several positions).
create unique index election_nominations_one_each on public.election_nominations (position_id, user_id)
  where status = 'active';
create index election_nominations_election on public.election_nominations (election_id, position_id);

-- Helpers. plpgsql, so the new enum value is only looked up when it runs.
create function public.can_run_elections() returns boolean
language plpgsql stable security definer set search_path = ''
as $$ begin return public.has_role('elections_manager'); end $$;

create function public.election_word_count(t text) returns int
language sql immutable set search_path = ''
as $$ select case when btrim(coalesce(t, '')) = '' then 0
                  else coalesce(array_length(regexp_split_to_array(btrim(t), '\s+'), 1), 0) end $$;

create function public.election_word_limit(k text) returns int
language sql immutable set search_path = ''
as $$ select case when k = 'vp' then 500 else 300 end $$;

-- Names are public once nominations have closed; platforms and speeches once both
-- nominations have closed and platforms are due.
create function public.election_names_public(e public.elections) returns boolean
language sql stable set search_path = ''
as $$ select e.published and e.nominations_close is not null and e.nominations_close <= now() $$;

create function public.election_candidates_public(e public.elections) returns boolean
language sql stable set search_path = ''
as $$ select public.election_names_public(e) and e.platforms_due is not null and e.platforms_due <= now() $$;

create function public.elections_touch() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); new.updated_by := coalesce(auth.uid(), new.updated_by); return new; end $$;
create trigger elections_touch before update on public.elections
for each row execute function public.elections_touch();

create function public.election_nominations_touch() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;
create trigger election_nominations_touch before update on public.election_nominations
for each row execute function public.election_nominations_touch();

alter table public.elections enable row level security;
alter table public.election_positions enable row level security;
alter table public.election_nominations enable row level security;

create policy elections_select on public.elections for select to anon, authenticated
  using (published or public.can_run_elections());
create policy elections_insert on public.elections for insert to authenticated
  with check (public.can_run_elections());
create policy elections_update on public.elections for update to authenticated
  using (public.can_run_elections()) with check (public.can_run_elections());
create policy elections_delete on public.elections for delete to authenticated
  using (public.can_run_elections());

create policy election_positions_select on public.election_positions for select to anon, authenticated
  using (public.can_run_elections()
    or exists (select 1 from public.elections e where e.id = election_id and e.published));
create policy election_positions_insert on public.election_positions for insert to authenticated
  with check (public.can_run_elections());
create policy election_positions_update on public.election_positions for update to authenticated
  using (public.can_run_elections()) with check (public.can_run_elections());
create policy election_positions_delete on public.election_positions for delete to authenticated
  using (public.can_run_elections());

-- Candidates read their own; the elections role reads all and may remove one (with a note).
-- Everything else goes through the functions below.
create policy election_nominations_select on public.election_nominations for select to authenticated
  using (user_id = (select auth.uid()) or public.can_run_elections());
create policy election_nominations_update on public.election_nominations for update to authenticated
  using (public.can_run_elections()) with check (public.can_run_elections());

revoke all on public.elections, public.election_positions from anon;
grant select on public.elections, public.election_positions to anon;
revoke all on public.election_nominations from anon, authenticated;
grant select on public.election_nominations to authenticated;
grant update (status, removed_note) on public.election_nominations to authenticated;

-- The elections recipient list: a link-only notice for each new nomination.
alter table public.notification_recipients drop constraint notification_recipients_list_check;
alter table public.notification_recipients add constraint notification_recipients_list_check
  check (list in ('booking_london', 'booking_windsor', 'contact', 'research', 'transition', 'proposal', 'elections'));

-- Public counts: active nominations per position of a published election.
create function public.election_counts(p_election uuid)
returns table (position_id uuid, nominations int)
language sql stable security definer set search_path = ''
as $$
  select p.id, (select count(*)::int from public.election_nominations n where n.position_id = p.id and n.status = 'active')
  from public.election_positions p join public.elections e on e.id = p.election_id
  where e.id = p_election and (e.published or public.can_run_elections())
$$;

-- Public candidates: names after nominations close; platforms and speeches once platforms
-- are due. Nothing before. The speech is played through a signed link (private bucket).
create function public.election_candidates(p_election uuid)
returns table (nomination_id uuid, position_id uuid, candidate_name text, platform text, speech_path text)
language sql stable security definer set search_path = ''
as $$
  select n.id, n.position_id, n.candidate_name,
    case when public.election_candidates_public(e) then n.platform end,
    case when public.election_candidates_public(e) then n.speech_path end
  from public.election_nominations n join public.elections e on e.id = n.election_id
  where e.id = p_election and n.status = 'active' and public.election_names_public(e)
  order by n.candidate_name, n.id
$$;

-- Nominate yourself for one position. Signed in, not blocked, while nominations are open.
-- Returns the new id and the "elections" list for the link-only notice.
create function public.election_nominate(p_position uuid, p_name text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  e public.elections;
  me text;
  new_id uuid;
begin
  if public.current_app_role() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  select el.* into e from public.elections el join public.election_positions p on p.election_id = el.id
  where p.id = p_position;
  if not found or not e.published then
    raise exception 'no such position' using errcode = 'P0002';
  end if;
  if e.nominations_open is null or e.nominations_close is null
     or now() < e.nominations_open or now() >= e.nominations_close then
    raise exception 'nominations are not open' using errcode = 'P0001', hint = 'closed';
  end if;
  select email into me from public.profiles where id = auth.uid();
  insert into public.election_nominations (election_id, position_id, user_id, email, candidate_name)
  values (e.id, p_position, auth.uid(), me, btrim(p_name))
  returning id into new_id;
  return jsonb_build_object('id', new_id, 'recipients',
    coalesce((select jsonb_agg(email order by added_at) from public.notification_recipients where list = 'elections'), '[]'::jsonb));
end
$$;

-- Withdraw your own nomination, any time before voting opens.
create function public.election_withdraw(p_nomination uuid) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.election_nominations n set status = 'withdrawn'
  from public.elections e
  where n.id = p_nomination and n.user_id = auth.uid() and n.status = 'active' and e.id = n.election_id
    and (e.voting_open is null or now() < e.voting_open);
  return found;
end
$$;

-- The nomination's election, if the caller may still change its platform or speech:
-- their own, active, and before platforms are due. No late submissions.
create function public.election_own_open(p_nomination uuid) returns public.elections
language plpgsql stable security definer set search_path = ''
as $$
declare e public.elections;
begin
  select el.* into e from public.election_nominations n join public.elections el on el.id = n.election_id
  where n.id = p_nomination and n.user_id = auth.uid() and n.status = 'active';
  if not found or public.current_app_role() is null then
    raise exception 'not your nomination' using errcode = '42501';
  end if;
  if e.platforms_due is not null and now() >= e.platforms_due then
    raise exception 'platforms are closed' using errcode = 'P0001', hint = 'late';
  end if;
  return e;
end
$$;

create function public.election_save_platform(p_nomination uuid, p_text text) returns int
language plpgsql volatile security definer set search_path = ''
as $$
declare
  t text := btrim(coalesce(p_text, ''));
  words int := public.election_word_count(t);
  lim int;
begin
  perform public.election_own_open(p_nomination);
  select public.election_word_limit(p.kind) into lim
  from public.election_nominations n join public.election_positions p on p.id = n.position_id
  where n.id = p_nomination;
  if words > lim then
    raise exception 'platform is % words; the limit is %', words, lim using errcode = '22023', hint = 'too_long';
  end if;
  update public.election_nominations set platform = t, platform_words = words, platform_updated_at = now()
  where id = p_nomination;
  return words;
end
$$;

-- Record an uploaded speech (the file is already in storage under this nomination's folder).
-- Returns the previous path, so the site can remove the old file.
create function public.election_set_speech(p_nomination uuid, p_path text) returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  e public.elections := public.election_own_open(p_nomination);
  old text;
begin
  if p_path is null or p_path !~ ('^' || e.id::text || '/' || p_nomination::text || '/speech-[0-9]+\.[a-z0-9]{2,4}$') then
    raise exception 'bad speech path' using errcode = '22023';
  end if;
  select speech_path into old from public.election_nominations where id = p_nomination;
  update public.election_nominations set speech_path = p_path, speech_uploaded_at = now() where id = p_nomination;
  return old;
end
$$;

-- Speeches: private bucket, audio only, 25 MB. Paths are <election id>/<nomination id>/speech-<n>.<ext>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('election-speeches', 'election-speeches', false, 26214400,
  array['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg'])
on conflict (id) do nothing;

-- May the caller write this object? Their own active nomination, before platforms are due.
create function public.election_speech_writable(p_name text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  parts text[] := string_to_array(p_name, '/');
begin
  if cardinality(parts) <> 3 or parts[2] !~ '^[0-9a-f-]{36}$' then return false; end if;
  return exists (
    select 1 from public.election_nominations n join public.elections e on e.id = n.election_id
    where n.id = parts[2]::uuid and n.election_id::text = parts[1] and n.user_id = auth.uid()
      and n.status = 'active' and public.current_app_role() is not null
      and (e.platforms_due is null or now() < e.platforms_due));
end
$$;

-- May the caller read this object? The elections role; the candidate; or anyone once
-- the candidates page is public and this is the nomination's current speech.
create function public.election_speech_readable(p_name text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  parts text[] := string_to_array(p_name, '/');
begin
  if cardinality(parts) <> 3 or parts[2] !~ '^[0-9a-f-]{36}$' then return false; end if;
  if public.can_run_elections() then return true; end if;
  return exists (
    select 1 from public.election_nominations n join public.elections e on e.id = n.election_id
    where n.id = parts[2]::uuid and n.election_id::text = parts[1]
      and (n.user_id = auth.uid()
        or (n.status = 'active' and n.speech_path = p_name and public.election_candidates_public(e))));
end
$$;

create policy election_speeches_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'election-speeches' and public.election_speech_writable(name));
create policy election_speeches_delete on storage.objects for delete to authenticated
  using (bucket_id = 'election-speeches' and (public.election_speech_writable(name) or public.can_run_elections()));
create policy election_speeches_select on storage.objects for select to anon, authenticated
  using (bucket_id = 'election-speeches' and public.election_speech_readable(name));

revoke execute on function public.election_nominate(uuid, text), public.election_withdraw(uuid),
  public.election_own_open(uuid), public.election_save_platform(uuid, text), public.election_set_speech(uuid, text),
  public.election_counts(uuid), public.election_candidates(uuid), public.can_run_elections(),
  public.election_speech_writable(text), public.election_speech_readable(text) from public;
grant execute on function public.election_counts(uuid), public.election_candidates(uuid), public.can_run_elections(),
  public.election_speech_readable(text) to anon, authenticated;
grant execute on function public.election_nominate(uuid, text), public.election_withdraw(uuid),
  public.election_own_open(uuid), public.election_save_platform(uuid, text), public.election_set_speech(uuid, text),
  public.election_speech_writable(text) to authenticated;
revoke execute on function public.elections_touch(), public.election_nominations_touch() from public, anon, authenticated;

notify pgrst, 'reload schema';
