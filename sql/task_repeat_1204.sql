-- task_repeat_1204.sql — repeating tasks that really stop, and never pop back.   NOT APPLIED — the reviewer runs it on the STAGING database.
--
-- Found on live data ("Process Payroll", rep 'w', to o1): every time a task was marked done a server process
-- (records.updated_by = 'repeat') created the next occurrence at once, so the chain ran 11/25 → 12/2 → 12/9 → … and a
-- cancelled occurrence still got a new one (with the cancel flags copied onto it).
-- That process is NOT in this repository (no repOf / repNext anywhere in sql/, staging/sql/, functions/). Before applying, find it:
--   select t.tgname, p.proname from pg_trigger t join pg_proc p on p.oid = t.tgfoid
--    where t.tgrelid = 'public.records'::regclass and not t.tgisinternal and pg_get_functiondef(p.oid) ~* 'repOf|repNext';
--   select jobid, jobname, schedule, command from cron.job where command ~* 'repOf|repNext|repeat';
-- Part 1 below switches off whatever it finds (it only lists names; nothing is dropped, so it can be turned back on with
-- "alter table public.records enable trigger <name>"). Parts 2–4 install the replacement.
--
-- What this changes
--   1. the old repeat process is disabled (trigger on public.records and/or cron job that mentions repOf/repNext);
--   2. private.rep_next(...) = the next due date from the SCHEDULE (the previous due date), never from the day it was done;
--   3. trigger records_zz_task_repeat: when a task goes open → done it creates ONE next occurrence — unless the task is
--      cancelled (cancel:true), the chain was stopped (repStop:true / no rep), or the chain already has an open occurrence;
--      it never copies cancel / done / chat / receipt fields forward; if the next date is already past it moves on to the first
--      scheduled date from today (a late "done" never makes a stack of overdue copies);
--   4. private.pri_tick (hourly priority reminders) skips an occurrence that is not due yet (dueDate in the future).
-- rep values understood (same as the app): d  every day · wd  every workday (Mon–Fri) · w  every week · w2  every 2 weeks ·
--   w4  every 4 weeks (w, w2, w4 use repDays = [0..6] weekdays, Sunday = 0, default the due date's weekday) · m  every month
--   (repDay = day of month to keep, e.g. 31 → 28/29 in February, 30 in April; default the day of the first due date).
-- Old apps only know d / w / m and ignore any other value (they show no "Repeat" tag and do nothing else).
begin;

-- 1. switch off the old process (names are printed as notices)
do $$ declare r record; begin
  for r in select t.tgname from pg_trigger t join pg_proc p on p.oid = t.tgfoid
            where t.tgrelid = 'public.records'::regclass and not t.tgisinternal and t.tgname <> 'records_zz_task_repeat'
              and pg_get_functiondef(p.oid) ~* 'repOf|repNext' loop
    execute format('alter table public.records disable trigger %I', r.tgname);
    raise notice 'task_repeat_1204: disabled old repeat trigger %', r.tgname;
  end loop;
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    for r in execute 'select jobid, jobname from cron.job where command ~* ''repOf|repNext''' loop
      perform cron.unschedule(r.jobid);
      raise notice 'task_repeat_1204: unscheduled old repeat cron job %', r.jobname;
    end loop;
  end if;
end $$;

-- 2. next due date from the schedule
create or replace function private.rep_next(p_rep text, p_prev date, p_days int[] default null, p_mday int default null)
 returns date language plpgsql immutable set search_path to 'public' as $$
declare dw int := extract(dow from p_prev)::int; step int; nx date; d int[]; later int; first int; ms date; ld int;
begin
  if p_rep = 'd' then return p_prev + 1; end if;
  if p_rep = 'wd' then nx := p_prev + 1; while extract(dow from nx) in (0, 6) loop nx := nx + 1; end loop; return nx; end if;
  if p_rep in ('w', 'w2', 'w4') then
    step := case p_rep when 'w' then 1 when 'w2' then 2 else 4 end;
    select coalesce(array_agg(distinct x order by x), array[dw]) into d from unnest(coalesce(nullif(p_days, '{}'), array[dw])) x where x between 0 and 6;
    select min(x) into later from unnest(d) x where x > dw;
    if later is not null then return p_prev + (later - dw); end if;      -- another chosen weekday still ahead in the same (Sun–Sat) week
    first := d[1];
    return (p_prev - dw) + 7 * step + first;                              -- first chosen weekday, step weeks later
  end if;
  if p_rep = 'm' then
    ms := (date_trunc('month', p_prev) + interval '1 month')::date;
    ld := extract(day from (ms + interval '1 month' - interval '1 day'))::int;
    return ms + (least(coalesce(nullif(p_mday, 0), extract(day from p_prev)::int), ld) - 1);   -- keeps "the 31st" → last day of a short month
  end if;
  return null;
end $$;

-- an open occurrence of a repeating chain whose due date has not come yet (New York calendar day)
create or replace function private.rep_future(d jsonb) returns boolean language sql stable set search_path to 'public' as $$
  select coalesce(d->>'repOf', '') <> '' and coalesce(d->>'status', '') <> 'done' and coalesce(d->>'dueDate', '') ~ '^\d{4}-\d{2}-\d{2}$'
         and (d->>'dueDate')::date > (now() at time zone 'America/New_York')::date
$$;

-- 3. one next occurrence, only when the chain is alive
create or replace function private.task_repeat() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare d jsonb := new.data; root text; prev date; nx date; today date := (now() at time zone 'America/New_York')::date; nid text; nd jsonb;
        days int[]; mday int; nowms bigint := (extract(epoch from now()) * 1000)::bigint; ndue timestamp;
begin
  if pg_trigger_depth() > 1 or new.coll <> 'jobs' or new.deleted or jsonb_typeof(d) <> 'object' then return new; end if;
  if coalesce(d->>'status', '') <> 'done' or coalesce(old.data->>'status', '') = 'done' then return new; end if;     -- only the moment it turns done
  if coalesce(d->>'rep', '') not in ('d', 'wd', 'w', 'w2', 'w4', 'm') then return new; end if;
  if coalesce((d->>'cancel')::boolean, false) or coalesce((d->>'repStop')::boolean, false) then return new; end if;    -- cancelled / stopped chain: nothing more
  if coalesce(d->>'repNext', '') <> '' then return new; end if;
  root := coalesce(nullif(d->>'repOf', ''), new.id);
  if exists (select 1 from public.records r where r.coll = 'jobs' and not r.deleted and r.id <> new.id and jsonb_typeof(r.data) = 'object'
               and (r.id = root or r.data->>'repOf' = root) and coalesce(r.data->>'status', '') <> 'done'
               and not coalesce((r.data->>'cancel')::boolean, false)) then return new; end if;                           -- never two open ones
  prev := case when coalesce(d->>'dueDate', '') ~ '^\d{4}-\d{2}-\d{2}$' then (d->>'dueDate')::date
               else (to_timestamp(coalesce(nullif(d->>'ts', '')::bigint, nowms) / 1000.0) at time zone 'America/New_York')::date end;
  select array_agg(x::int) into days from jsonb_array_elements_text(case when jsonb_typeof(d->'repDays') = 'array' then d->'repDays' else '[]'::jsonb end) x;
  mday := nullif(d->>'repDay', '')::int;
  nx := private.rep_next(d->>'rep', prev, days, mday);
  while nx is not null and nx < today loop nx := private.rep_next(d->>'rep', nx, days, mday); end loop;                    -- never a stack of overdue copies
  if nx is null then return new; end if;
  nid := 'j' || substr(md5(random()::text || new.id || clock_timestamp()::text), 1, 12);
  nd := (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(d) e(k, v)
          where k not in ('status', 'doneAt', 'doneBy', 'cancel', 'cancelAt', 'cancelBy', 'cancelWhy', 'repNext', 'repStop', 'repStopBy', 'repStopAt',
                          'chk', 'photos', 'photo', 'media', 'park', 'parkBy', 'nudgeAt', 'nudgeBy', 'top', 'cov', 'dueAt', 'rev', 'id')
            and k !~ '^(done_|got_|seen_|snz_|m_|li_)');
  nd := nd || jsonb_build_object('id', nid, 'ts', nowms, 'status', 'open', 'repOf', root, 'dueDate', to_char(nx, 'YYYY-MM-DD'), 'due', '');
  if coalesce(d->>'dueAt', '') ~ '^\d+$' then          -- keep the time of day of an exact due
    ndue := (to_timestamp((d->>'dueAt')::bigint / 1000.0) at time zone 'America/New_York');
    nd := nd || jsonb_build_object('dueAt', (extract(epoch from ((nx + ndue::time)::timestamp at time zone 'America/New_York')) * 1000)::bigint);
  end if;
  insert into public.records (coll, id, data, deleted, updated_by, updated_at) values ('jobs', nid, nd, false, 'repeat', now());
  update public.records set data = data || jsonb_build_object('repNext', nid) where coll = 'jobs' and id = new.id;
  return new;
end $$;
revoke all on function private.task_repeat() from public, anon, authenticated;
drop trigger if exists records_zz_task_repeat on public.records;
create trigger records_zz_task_repeat after update on public.records
  for each row when (new.coll = 'jobs') execute function private.task_repeat();

-- 4. hourly priority reminders skip an occurrence that is not due yet (patched in place, so the rest of pri_tick stays as it is live)
do $$ declare src text; fixed text; begin
  select pg_get_functiondef(p.oid) into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'pri_tick' limit 1;
  if src is null then raise notice 'task_repeat_1204: private.pri_tick not found — skipped'; return; end if;
  if src like '%rep_future%' then return; end if;
  fixed := replace(src, 'and coalesce(j.data->>''status'','''') <> ''done''', 'and coalesce(j.data->>''status'','''') <> ''done'' and not private.rep_future(j.data)');
  if fixed = src then raise notice 'task_repeat_1204: pri_tick text differs — add "and not private.rep_future(j.data)" to its where clause by hand'; return; end if;
  execute fixed;
end $$;

commit;
