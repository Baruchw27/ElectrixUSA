-- 12/23 (Baruch: "is he getting logged out when I make him inactive" -> yes, make it automatic).
-- When an employee is made inactive: remove all of that person's sign-ins and block the login.
-- When made active again: the login is unblocked (same password as before).
-- The owner is never touched. A problem in here must never stop the employee from being saved.
create or replace function private.emp_inactive_signout() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare was boolean; isn boolean; em text; uid uuid;
begin
  if new.coll <> 'emps' then return new; end if;
  was := tg_op = 'UPDATE' and (coalesce((old.data->>'inactive')::boolean, false) or old.deleted);
  isn := coalesce((new.data->>'inactive')::boolean, false) or new.deleted;
  if was = isn or coalesce(new.data->>'role','') = 'owner' then return new; end if;
  em := lower(coalesce(nullif(new.data->>'authEmail',''), case when new.data->>'email' ~ '@' then new.data->>'email' else new.id || '@electrixusa.app' end));
  select u.id into uid from auth.users u where lower(u.email) = em limit 1;
  if uid is null then return new; end if;
  if isn then
    delete from auth.sessions where user_id = uid;
    update auth.users set banned_until = timestamptz '2999-01-01 00:00:00+00' where id = uid;
  else
    update auth.users set banned_until = null where id = uid;
  end if;
  return new;
exception when others then
  raise warning 'emp_inactive_signout: %', sqlerrm;
  return new;
end $f$;
revoke all on function private.emp_inactive_signout() from public, anon, authenticated;
drop trigger if exists records_zz_emp_inactive_signout on public.records;
create trigger records_zz_emp_inactive_signout after insert or update on public.records
  for each row when (new.coll = 'emps') execute function private.emp_inactive_signout();
