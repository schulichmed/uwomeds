-- Plan Task 13: the contact form is public, so it reads its own list through this function
-- (the recipients table is readable only by booking admins and the IT Director). It returns
-- only the "contact" list, which holds council role addresses; the form falls back to
-- hippoit@uwo.ca when the list is empty.
create function public.contact_recipients() returns setof text
language sql stable security definer set search_path = ''
as $$ select email from public.notification_recipients where list = 'contact' order by added_at $$;

revoke execute on function public.contact_recipients() from public;
grant execute on function public.contact_recipients() to anon, authenticated;

notify pgrst, 'reload schema';
