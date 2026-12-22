-- Plan Task 31: research opportunities. Researchers (often outside Western) submit through a
-- public form; the VP Academic (research_editor), page editors or the IT Director approve; the
-- public sees approved studies until the day after their deadline. Submitters manage their
-- listing through a private link whose token is stored only as a SHA-256 hash.

create table public.research_opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 300),
  description text not null check (length(btrim(description)) between 1 and 5000),
  time_commitment text check (length(time_commitment) <= 500),
  participation text not null check (participation in ('in_person', 'online', 'both')),
  campuses public.campus[] not null default '{}',
  compensated boolean not null default false,
  compensation_details text check (length(compensation_details) <= 500),
  link text check (link ~ '^https?://[^\s]+$' and length(link) <= 1000),
  contact_name text not null check (length(btrim(contact_name)) between 1 and 200),
  contact_email text not null check (contact_email = public.normalise_email(contact_email)
    and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(contact_email) <= 254),
  deadline date,
  additional_info text check (length(additional_info) <= 3000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'withdrawn')),
  decision_note text check (length(decision_note) <= 1000),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  manage_token_hash text unique check (manage_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (participation = 'online' or cardinality(campuses) > 0)
);
create index research_opportunities_email_created on public.research_opportunities (contact_email, created_at);

-- plpgsql, so the new enum value is only looked up when it runs (it may share a transaction
-- with the migration that added it).
create function public.can_edit_research() returns boolean
language plpgsql stable security definer set search_path = ''
as $$ begin return public.has_role('research_editor', 'page_editor', 'site_admin'); end $$;

create function public.research_touch() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;
create trigger research_touch before update on public.research_opportunities
for each row execute function public.research_touch();

alter table public.research_opportunities enable row level security;

-- Today in Toronto: a study shows through its deadline day and drops off the day after.
create policy research_select on public.research_opportunities for select to anon, authenticated
  using (
    (status = 'approved' and (deadline is null or deadline >= (now() at time zone 'America/Toronto')::date))
    or public.can_edit_research()
  );
create policy research_update on public.research_opportunities for update to authenticated
  using (public.can_edit_research()) with check (public.can_edit_research());

-- Nobody inserts or deletes directly, and the token hash is never readable.
revoke all on public.research_opportunities from anon, authenticated;
grant select (id, title, description, time_commitment, participation, campuses, compensated, compensation_details,
  link, contact_name, contact_email, deadline, additional_info, status, decision_note, decided_at, created_at, updated_at)
  on public.research_opportunities to anon, authenticated;
grant update (title, description, time_commitment, participation, campuses, compensated, compensation_details,
  link, contact_name, contact_email, deadline, additional_info, status, decision_note, decided_by, decided_at, manage_token_hash)
  on public.research_opportunities to authenticated;

-- The public form. At most 5 submissions a day per contact email. Returns the new id and the
-- "research" list, so the site can send the link-only notice.
create function public.research_submit(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  e text := public.normalise_email(coalesce(p->>'contact_email', ''));
  new_id uuid;
begin
  if (select count(*) from public.research_opportunities
      where contact_email = e and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many submissions today' using errcode = 'P0001', hint = 'rate_limit';
  end if;
  if nullif(p->>'deadline', '')::date < (now() at time zone 'America/Toronto')::date then
    raise exception 'deadline in the past' using errcode = '22023';
  end if;
  insert into public.research_opportunities (title, description, time_commitment, participation, campuses,
    compensated, compensation_details, link, contact_name, contact_email, deadline, additional_info)
  values (
    btrim(p->>'title'), btrim(p->>'description'), nullif(btrim(p->>'time_commitment'), ''), p->>'participation',
    coalesce((select array_agg(c::public.campus) from jsonb_array_elements_text(coalesce(p->'campuses', '[]'::jsonb)) c), '{}'),
    coalesce((p->>'compensated')::boolean, false), nullif(btrim(p->>'compensation_details'), ''),
    nullif(btrim(p->>'link'), ''), btrim(p->>'contact_name'), e, nullif(p->>'deadline', '')::date,
    nullif(btrim(p->>'additional_info'), '')
  ) returning id into new_id;
  return jsonb_build_object('id', new_id, 'recipients',
    coalesce((select jsonb_agg(email order by added_at) from public.notification_recipients where list = 'research'), '[]'::jsonb));
end
$$;

-- The submitter's private link: read, withdraw, or change (which goes back to pending).
create function public.research_manage_get(p_hash text) returns setof public.research_opportunities
language sql stable security definer set search_path = ''
as $$ select * from public.research_opportunities
      where manage_token_hash = p_hash and status in ('pending', 'approved') $$;

create function public.research_manage_withdraw(p_hash text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.research_opportunities set status = 'withdrawn'
  where manage_token_hash = p_hash and status in ('pending', 'approved');
  return found;
end
$$;

create function public.research_manage_update(p_hash text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare r public.research_opportunities;
begin
  if nullif(p->>'deadline', '')::date < (now() at time zone 'America/Toronto')::date then
    raise exception 'deadline in the past' using errcode = '22023';
  end if;
  update public.research_opportunities set
    title = btrim(p->>'title'), description = btrim(p->>'description'),
    time_commitment = nullif(btrim(p->>'time_commitment'), ''), participation = p->>'participation',
    campuses = coalesce((select array_agg(c::public.campus) from jsonb_array_elements_text(coalesce(p->'campuses', '[]'::jsonb)) c), '{}'),
    compensated = coalesce((p->>'compensated')::boolean, false),
    compensation_details = nullif(btrim(p->>'compensation_details'), ''), link = nullif(btrim(p->>'link'), ''),
    contact_name = btrim(p->>'contact_name'), deadline = nullif(p->>'deadline', '')::date,
    additional_info = nullif(btrim(p->>'additional_info'), ''),
    status = 'pending', decided_by = null, decided_at = null
  where manage_token_hash = p_hash and status in ('pending', 'approved')
  returning * into r;
  if not found then return null; end if;
  return jsonb_build_object('id', r.id, 'recipients',
    coalesce((select jsonb_agg(email order by added_at) from public.notification_recipients where list = 'research'), '[]'::jsonb));
end
$$;

revoke execute on function public.research_submit(jsonb), public.research_manage_get(text),
  public.research_manage_withdraw(text), public.research_manage_update(text, jsonb) from public;
grant execute on function public.research_submit(jsonb), public.research_manage_get(text),
  public.research_manage_withdraw(text), public.research_manage_update(text, jsonb) to anon, authenticated;
grant execute on function public.can_edit_research() to anon, authenticated;
revoke execute on function public.research_touch() from public, anon, authenticated;

notify pgrst, 'reload schema';
