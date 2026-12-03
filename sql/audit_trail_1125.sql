-- 2026-11-25  Complete, append-only audit trail for public.records.
-- Before: records_log fired on INSERT/UPDATE only, so a permanent DELETE left no trace; TRUNCATE was possible;
--         records_history could be edited or erased by service_role (every server function) and by postgres.
-- After:  every INSERT / UPDATE / DELETE is written to history (who, which database role, what it was);
--         TRUNCATE of records is refused; history rows cannot be changed or removed, except by the documented
--         archive procedure, which must switch on electrix.history_maintenance inside its own transaction.
-- Nothing users see changes: list_history (keep / mats) keeps returning the same columns.

alter table public.records_history add column if not exists actor text;   -- database role / signed-in user that made the change
comment on column public.records_history.actor is 'Who really made the change: signed-in user id (auth.uid) or database role. by_who stays records.updated_by.';

create or replace function public.log_record()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare who text := coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                             nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
                             nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
                             session_user::text);
begin
  if tg_op = 'DELETE' then
    insert into public.records_history (coll, id, op, by_who, old_data, new_data, old_deleted, new_deleted, actor)
    values (old.coll, old.id, 'delete', coalesce(nullif(current_setting('electrix.actor', true), ''), old.updated_by),
            old.data, null, old.deleted, null, who);
    return null;
  end if;
  if tg_op = 'UPDATE' and new.data is not distinct from old.data and new.deleted = old.deleted then return null; end if;
  insert into public.records_history (coll, id, op, by_who, old_data, new_data, old_deleted, new_deleted, actor)
  values (new.coll, new.id, lower(tg_op), new.updated_by,
          case when tg_op = 'UPDATE' then old.data end, new.data,
          case when tg_op = 'UPDATE' then old.deleted end, new.deleted, who);
  return null;
end $function$;

drop trigger if exists records_log on public.records;
create trigger records_log after insert or update or delete on public.records
  for each row execute function public.log_record();

-- No wiping the whole table.
create or replace function private.refuse_truncate()
 returns trigger language plpgsql as $function$
begin
  raise exception 'TRUNCATE of %.% is not allowed (it would bypass the audit trail)', tg_table_schema, tg_table_name
    using errcode = '42501';
end $function$;
drop trigger if exists records_no_truncate on public.records;
create trigger records_no_truncate before truncate on public.records
  for each statement execute function private.refuse_truncate();

-- History is append-only.
create or replace function private.history_append_only()
 returns trigger language plpgsql as $function$
begin
  if coalesce(current_setting('electrix.history_maintenance', true), '') = 'on' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'records_history is append-only (% refused)', tg_op using errcode = '42501';
end $function$;
drop trigger if exists history_append_only on public.records_history;
create trigger history_append_only before update or delete on public.records_history
  for each row execute function private.history_append_only();
drop trigger if exists history_no_truncate on public.records_history;
create trigger history_no_truncate before truncate on public.records_history
  for each statement execute function private.refuse_truncate();
revoke update, delete, truncate on public.records_history from service_role, anon, authenticated;
