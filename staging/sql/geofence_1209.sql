-- Geofence 12/9 (Baruch: Highview Estates Building 1 / Building 2 ~170 ft apart, Greens At Chester houses ~80 ft apart).
-- The fence rules themselves live in ONE place: staging/geofence.js (app + owntracks function). The database never recomputes
-- a fence from a position (positions are never stored): the owntracks function writes what geofence.js decided for every
-- reading into private.ot_reads, and the SQL below reads those columns.
--   in_site  = the job this one reading is deepest inside (closest wins; paused fences never)
--   pick     = the job by the rules (next-door jobs: recent readings vote / 10-minute switch rule) — tracker_here answers this
--   open_out = metres outside the catch zone of the job he is clocked in at (negative = inside) — away_confirmed uses it
--   nb       = {job id: metres from that fence's edge, + inside} for the jobs near the reading (read back for the 10-minute rule)
-- New on sites.data: fence = {shape:'rect', w, l, angle} (feet, degrees) and fencePause = {by, at, until|null}.
-- Safe to run twice. Works with the old owntracks function still deployed (it keeps calling ot_read; the new one calls
-- ot_read2 and falls back to ot_read when this file is not applied yet).

alter table private.ot_reads add column if not exists in_site text;
alter table private.ot_reads add column if not exists pick text;
alter table private.ot_reads add column if not exists open_out integer;
alter table private.ot_reads add column if not exists nb jsonb;
alter table private.app_seen add column if not exists since bigint;

create or replace function public.ot_read2(p_who text, p_at bigint, p_acc integer, p_open text, p_open_m integer, p_open_fence integer,
  p_near text, p_near_m integer, p_note text, p_in text, p_pick text, p_open_out integer, p_nb jsonb)
returns void language plpgsql security definer set search_path to 'public', 'private' as $function$
begin
  insert into private.ot_reads(who, at, acc, open_site, open_m, open_fence, near_site, near_m, note, in_site, pick, open_out, nb)
  values (p_who, to_timestamp(p_at/1000.0), p_acc, p_open, p_open_m, p_open_fence, p_near, p_near_m, left(p_note, 200), p_in, p_pick, p_open_out,
          case when jsonb_typeof(p_nb) = 'object' then p_nb else null end);
  if random() < 0.02 then delete from private.ot_reads where at < now() - interval '14 days'; end if;
end $function$;
revoke all on function public.ot_read2(text, bigint, integer, text, integer, integer, text, integer, text, text, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.ot_read2(text, bigint, integer, text, integer, integer, text, integer, text, text, text, integer, jsonb) to service_role;

-- the man's recent readings (what each was near — never a position) for the 10-minute next-door rule
create or replace function public.ot_recent(p_who text, p_since bigint)
returns jsonb language sql stable security definer set search_path to 'public', 'private' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('at', (extract(epoch from r.at) * 1000)::bigint, 'acc', r.acc, 'nb', r.nb, 'open_site', r.open_site) order by r.at), '[]'::jsonb)
    from private.ot_reads r where r.who = p_who and r.at >= to_timestamp(p_since / 1000.0) and r.nb is not null;
$function$;
revoke all on function public.ot_recent(text, bigint) from public, anon, authenticated;
grant execute on function public.ot_recent(text, bigint) to service_role;

-- is a job's fence paused right now? (fencePause.until null = until someone turns it back on)
create or replace function private.fence_paused(p_site text) returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select jsonb_typeof(r.data->'fencePause') = 'object'
                          and (public._num(r.data->'fencePause'->>'until') is null or public._num(r.data->'fencePause'->>'until') <= 0
                               or public._num(r.data->'fencePause'->>'until') > extract(epoch from now()) * 1000)
                     from public.records r where r.coll = 'sites' and r.id = p_site), false);
$function$;

-- the same "next-door" test as geofence.js neighbors(): fences (covering circle + the server's catch zone) within 400 ft.
-- Kept in step with geofence.js by the node test /tmp/gf/node/sql_mirror.mjs (compares both on every job pair).
create or replace function private.fence_reach_m(d jsonb) returns numeric language sql immutable as $function$
  select case when jsonb_typeof(d->'fence') = 'object' and d->'fence'->>'shape' = 'rect' and public._num(d->'fence'->>'w') > 0 and public._num(d->'fence'->>'l') > 0
              then sqrt(power(public._num(d->'fence'->>'w') / 2, 2) + power(public._num(d->'fence'->>'l') / 2, 2)) * 0.3048
              when coalesce(nullif(public._num(d->>'rad'), 0), 300) < 150 then coalesce(nullif(public._num(d->>'rad'), 0), 300) * 0.3048
              else greatest(100, coalesce(nullif(public._num(d->>'rad'), 0), 300) * 0.3048) end;
$function$;
create or replace function private.fence_nb(p_a text, p_b text) returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select 6371000 * 2 * asin(sqrt(power(sin(radians(public._num(b.data->>'lat') - public._num(a.data->>'lat')) / 2), 2)
                     + cos(radians(public._num(a.data->>'lat'))) * cos(radians(public._num(b.data->>'lat'))) * power(sin(radians(public._num(b.data->>'lng') - public._num(a.data->>'lng')) / 2), 2)))
                     - private.fence_reach_m(a.data) - private.fence_reach_m(b.data) <= 400 * 0.3048
                     from public.records a, public.records b
                    where a.coll = 'sites' and a.id = p_a and b.coll = 'sites' and b.id = p_b and p_a <> p_b
                      and public._num(a.data->>'lat') is not null and public._num(b.data->>'lat') is not null), false);
$function$;

-- tracker_here: the job the rules picked for his newest reading (pick). Rows written before this change → the old rule.
create or replace function public.tracker_here()
returns jsonb language plpgsql stable security definer set search_path to 'public', 'private' as $function$
declare me jsonb := public.my_emp_data(); v_who text := me->>'id'; r private.ot_reads; f numeric;
begin
  if v_who is null then return null; end if;
  if not exists (select 1 from public.records e where e.coll = 'emps' and e.id = v_who and not e.deleted
                   and e.data->'appClock' = 'true'::jsonb and coalesce(e.data->'inactive' = 'true'::jsonb, false) = false) then
    return null; end if;
  select * into r from private.ot_reads x where x.who = v_who order by x.at desc, x.got_at desc limit 1;
  if not found then return null; end if;
  if r.at < now() - interval '10 minutes' or r.at > now() + interval '1 minute' or r.got_at < now() - interval '10 minutes' then return null; end if;
  if coalesce(r.acc, 0) > 150 then return null; end if;
  if r.nb is not null then   -- written by the 12/9 function: its decision, nothing else
    if r.pick is null or private.fence_paused(r.pick) then return null; end if;
    if not exists (select 1 from public.records s where s.coll = 'sites' and s.id = r.pick and not s.deleted) then return null; end if;
    return jsonb_build_object('site', r.pick, 'at', (extract(epoch from r.at) * 1000)::bigint);
  end if;
  if r.near_site is null or r.near_m is null or private.fence_paused(r.near_site) then return null; end if;
  f := private.site_fence_m(r.near_site);
  if f is null or r.near_m > f + least(coalesce(r.acc, 0), 150) then return null; end if;
  return jsonb_build_object('site', r.near_site, 'at', (extract(epoch from r.at) * 1000)::bigint);
end $function$;

-- away_confirmed: a reading ≥ 1 h after he left, surely outside his job's catch zone (rectangles / small fences exact: open_out)
create or replace function private.away_confirmed(p_who text, p_site text, p_aw bigint)
returns boolean language sql stable security definer set search_path to 'public', 'private' as $function$
  select exists (select 1 from private.ot_reads r
                  where r.who = p_who and r.at >= to_timestamp((p_aw + 3600000) / 1000.0)
                    and r.open_site is not distinct from p_site and r.open_m is not null
                    and case when r.open_out is not null then r.open_out - coalesce(r.acc, 0) > 0
                             else r.open_m - coalesce(r.acc, 0) > greatest(coalesce(r.open_fence, 100), 100) end
                    and (r.near_site is null or r.near_site = p_site or r.near_m - coalesce(r.acc, 0) > 152)
                    and (r.nb is null or r.pick is null or r.pick = p_site))
      or exists (select 1 from private.app_seen a where a.who = p_who and a.at >= p_aw + 3600000 and a.site is null);
$function$;

-- pend_sweep: a job whose fence was paused after the arrival started waiting is never switched to
create or replace function private.pend_sweep(p_now timestamp with time zone default now())
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare r record; n int := 0; s text; nowms bigint := (extract(epoch from p_now)*1000)::bigint; d text;
begin
  for r in select p.who, p.site, p.at from private.ot_pending p
      where coalesce(p.site,'*') <> '*' and p.at is not null and p.at >= nowms - 2*3600000 and p.at <= nowms
        and coalesce((select (data->>'appClock')::boolean from records where coll='emps' and id = p.who), false) loop
    if private.fence_paused(r.site) then continue; end if;
    d := to_char(to_timestamp(r.at/1000.0) at time zone 'America/New_York','YYYY-MM-DD');
    if private.on_sched(r.who, r.site, d) then
      s := private.app_switch(r.who, r.site, r.at);
      if s <> '' then n := n + 1; end if;
    end if;
  end loop;
  return n;
end $function$;

-- app_here2: the app's sighting. New (12/9): a paused job is only recorded; and while he is clocked in at a NEXT-DOOR job the
-- sighting switches him only after the app saw him at the new job for 10 minutes in a row (app_seen.since) — one look at the
-- phone never moves him between two buildings / houses. Everything else unchanged.
create or replace function public.app_here2(p_site text, p_at bigint, p_open boolean default null, p_sched boolean default false)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare me jsonb := public.my_emp_data(); v_who text := me->>'id'; nowms bigint := (extract(epoch from now())*1000)::bigint; h int; r text := '';
        cur text; since bigint;
begin
  if v_who is null or p_at is null then return ''; end if;
  if p_at > nowms + 60000 or p_at < nowms - 15*60000 then return ''; end if;
  h := extract(hour from to_timestamp(p_at/1000.0) at time zone 'America/New_York')::int;
  if h < 6 or h >= 21 then return ''; end if;
  if p_site is not null and not exists (select 1 from records where coll='sites' and id = p_site and not deleted) then p_site := null; end if;
  insert into private.app_seen(who, site, at, open, updated, since) values (v_who, p_site, p_at, p_open, now(), p_at)
    on conflict (who) do update set site = excluded.site, at = excluded.at, open = excluded.open, updated = now(),
      since = case when private.app_seen.site is not distinct from excluded.site then coalesce(private.app_seen.since, private.app_seen.at) else excluded.at end
    where private.app_seen.at <= excluded.at;
  if p_site is not null then
    select x.data->>'site' into cur from records x where x.coll = 'punches' and not x.deleted and x.data->>'who' = v_who
       and (x.data->'out' is null or x.data->'out' = 'null'::jsonb) and coalesce((x.data->>'voided')::boolean, false) = false
       and coalesce((x.data->>'rejected')::boolean, false) = false and coalesce(x.data->>'src', '') <> 'fingercheck'
       and public._num(x.data->>'in') >= nowms - 20*3600000 order by public._num(x.data->>'in') desc limit 1;
    if private.fence_paused(p_site) and cur is distinct from p_site then return 'fence paused — recorded only'; end if;
    if cur is not null and cur <> p_site and private.fence_nb(cur, p_site) then
      select a.since into since from private.app_seen a where a.who = v_who and a.site = p_site;
      if since is null or p_at - since < 9*60000 then return 'next-door job — waits 10 minutes'; end if;
    end if;
    r := private.back_on_job(v_who, p_site, p_at, 'his phone');
    if coalesce(r,'') = '' and coalesce(p_sched,false) and coalesce((select (data->>'appClock')::boolean from records where coll='emps' and id = v_who),false) then r := private.app_switch(v_who, p_site, p_at); end if;
  end if;
  return coalesce(r, '');
end $function$;

-- oc_reads (one clock per man, sql/one_open_clock_1208.sql — only where it exists): readings written by the 12/9 function
-- count for the job the rules picked; older rows → the old test
do $do$ begin
  if to_regprocedure('private.oc_reads(text, text, bigint, bigint)') is not null then
    execute $f$
create or replace function private.oc_reads(p_who text, p_site text, p_from bigint, p_to bigint)
returns integer language sql stable security definer set search_path to 'public' as $q$
  select count(*)::int from private.ot_reads r
   where r.who = p_who and r.at >= to_timestamp(p_from / 1000.0) - interval '5 minutes' and r.at <= to_timestamp(p_to / 1000.0) + interval '5 minutes'
     and coalesce(r.acc, 9999) <= 150
     and case when r.nb is not null then r.pick = p_site else
       ((r.open_site = p_site and r.open_m <= coalesce(r.open_fence, 100) + least(coalesce(r.acc, 0), 150))
       or (r.near_site = p_site and r.near_m <= greatest(100, coalesce((select public._num(s.data->>'rad') * 0.3048 from public.records s
              where s.coll = 'sites' and s.id = p_site), 100)) + least(coalesce(r.acc, 0), 150))) end $q$;
$f$;
  end if;
end $do$;

-- guard_record: the new fence fields (shape / pause) may be changed only by the people who may change the pin today
-- (boss or office — Baruch, Shia, Miriam). One line added to the sites check; the rest of the function is untouched.
do $do$ declare src text; old_line text := 'or n->''lat'' is distinct from o->''lat'' or n->''lng'' is distinct from o->''lng'' or n->''rad'' is distinct from o->''rad''';
begin
  src := pg_get_functiondef('public.guard_record()'::regprocedure);
  if position('fencePause' in src) > 0 then return; end if;
  if position(old_line in src) = 0 then raise exception 'guard_record: sites line not found — apply by hand'; end if;
  src := replace(src, old_line, old_line || ' or n->''fence'' is distinct from o->''fence'' or n->''fencePause'' is distinct from o->''fencePause''');
  execute src;
end $do$;

-- ── read-only check after applying ──────────────────────────────────────────────────────────────────────────────────────
-- select private.fence_nb('t15','t41') as belz_next_door, private.fence_paused('t15') as t15_paused;
-- select who, at, acc, in_site, pick, open_out, nb, note from private.ot_reads where nb is not null order by at desc limit 20;
