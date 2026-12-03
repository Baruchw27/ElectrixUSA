-- Baruch 12/3 11:24 AM (John and Pato, 25 Edgebrook → 14 Ibeck):
--  1. A switch to the next job counts from the time he LEFT the last job (the app's rule). That start can be more than 30 min
--     back, and the server was treating it as a "late entry" that needs Payroll approval. A switch whose start is the
--     recorded left time (not earlier than his last seen / left time on the job he came from, at most 65 min back) is NOT
--     a late entry.
--  2. The "left the job" time is kept at the FIRST time he was seen leaving: a later write from his own phone's app
--     (which had not heard the server yet) no longer replaces an earlier one while that clock is open.
do $do$
declare s text; o text;
begin
  select pg_get_functiondef(p.oid) into s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'guard_punch';
  if position('switchFromLeft' in s) > 0 then return; end if;
  o := $a$    late := coalesce(public._num(n->>'in'), nowms) < nowms - LATE_MS;$a$;
  if position(o in s) = 0 then raise exception 'guard_punch: anchor 1'; end if;
  s := replace(s, o, o || $a$
    -- switchFromLeft: a switch that starts at the time he left his last job is not a late entry
    if late and coalesce((n->'transfer') = 'true'::jsonb, false) and public._num(n->>'in') >= nowms - 65 * 60000
       and exists (select 1 from public.records q where q.coll = 'punches' and not q.deleted and q.id <> new.id
                     and q.data->>'who' = n->>'who' and q.data->>'voided' is null
                     and public._num(q.data->>'in') < public._num(n->>'in')
                     and coalesce(public._num(q.data->>'away'), public._num(q.data->>'out')) is not null
                     and public._num(n->>'in') >= coalesce(public._num(q.data->>'away'), public._num(q.data->>'out')) - 60000
                     and public._num(n->>'in') >= coalesce(public._num(q.data->>'seen'), 0) - 60000
                     and public._num(q.data->>'in') > nowms - 16 * 3600000) then
      late := false;
    end if;$a$);
  o := $a$  -- A5b close:$a$;
  if position(o in s) = 0 then raise exception 'guard_punch: anchor 2'; end if;
  s := replace(s, o, $a$  -- keep the FIRST "left the job" time while the clock is open (switchFromLeft, Baruch 12/3)
  if coalesce(o->'out','null'::jsonb) = 'null'::jsonb and public._num(o->>'away') is not null and public._num(n->>'away') is not null
     and public._num(n->>'away') > public._num(o->>'away') then
    n := n || jsonb_build_object('away', o->'away');
  end if;
$a$ || o);
  execute s;
end $do$;
