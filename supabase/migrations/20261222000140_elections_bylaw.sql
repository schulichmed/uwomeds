-- Elections by the By-law (By-law #1, approved by council 2024-02-07), so the President runs an
-- election start to finish without the IT Director (Noor, 2026-12-22):
--   - President positions: platforms up to 700 words, speeches up to 4 minutes (VP 500 and 3,
--     others 300 and 2).
--   - A nomination names a nominator and a seconder (name and email), as the By-law asks.
--   - The elections role uploads election documents (the By-law, terms of reference, templates)
--     to site-media under elections/, and keeps the "elections" notice list itself.

-- ---------- President positions ----------

alter table public.election_positions drop constraint election_positions_kind_check;
alter table public.election_positions add constraint election_positions_kind_check
  check (kind in ('president', 'vp', 'other'));

create or replace function public.election_word_limit(k text) returns int
language sql immutable set search_path = ''
as $$ select case k when 'president' then 700 when 'vp' then 500 else 300 end $$;

-- ---------- Nominator and seconder ----------

alter table public.election_nominations
  add column nominator_name text check (length(btrim(nominator_name)) between 1 and 200),
  add column nominator_email text check (nominator_email = public.normalise_email(nominator_email)),
  add column seconder_name text check (length(btrim(seconder_name)) between 1 and 200),
  add column seconder_email text check (seconder_email = public.normalise_email(seconder_email));

-- Nominate yourself, with a nominator and a seconder: two other students with a Western
-- address (meds.uwo.ca or uwo.ca), different from each other. The two-argument version stays
-- for the live site until it is updated; it records no nominator.
create function public.election_nominate(
  p_position uuid, p_name text, p_nominator_name text, p_nominator_email text, p_seconder_name text, p_seconder_email text
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  e public.elections;
  me text;
  nom text := public.normalise_email(coalesce(p_nominator_email, ''));
  sec text := public.normalise_email(coalesce(p_seconder_email, ''));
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
  if btrim(coalesce(p_nominator_name, '')) = '' or btrim(coalesce(p_seconder_name, '')) = ''
     or nom !~ '^[^@\s]+@(meds\.)?uwo\.ca$' or sec !~ '^[^@\s]+@(meds\.)?uwo\.ca$' then
    raise exception 'a nominator and a seconder with Western emails are needed' using errcode = '22023', hint = 'nominators';
  end if;
  if nom = sec or nom = me or sec = me then
    raise exception 'the nominator and seconder must be two other students' using errcode = '22023', hint = 'nominators';
  end if;
  insert into public.election_nominations
    (election_id, position_id, user_id, email, candidate_name, nominator_name, nominator_email, seconder_name, seconder_email)
  values (e.id, p_position, auth.uid(), me, btrim(p_name), btrim(p_nominator_name), nom, btrim(p_seconder_name), sec)
  returning id into new_id;
  return jsonb_build_object('id', new_id, 'recipients',
    coalesce((select jsonb_agg(email order by added_at) from public.notification_recipients where list = 'elections'), '[]'::jsonb));
end
$$;

revoke execute on function public.election_nominate(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.election_nominate(uuid, text, text, text, text, text) to authenticated;

-- ---------- Election documents ----------

create policy site_media_elections_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and name like 'elections/%' and public.can_run_elections());
create policy site_media_elections_update on storage.objects for update to authenticated
  using (bucket_id = 'site-media' and name like 'elections/%' and public.can_run_elections())
  with check (bucket_id = 'site-media' and name like 'elections/%' and public.can_run_elections());
create policy site_media_elections_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and name like 'elections/%' and public.can_run_elections());

-- ---------- The "elections" notice list ----------

create policy notification_recipients_elections_select on public.notification_recipients for select to authenticated
  using (list = 'elections' and public.can_run_elections());
create policy notification_recipients_elections_insert on public.notification_recipients for insert to authenticated
  with check (list = 'elections' and public.can_run_elections());
create policy notification_recipients_elections_delete on public.notification_recipients for delete to authenticated
  using (list = 'elections' and public.can_run_elections());

notify pgrst, 'reload schema';
