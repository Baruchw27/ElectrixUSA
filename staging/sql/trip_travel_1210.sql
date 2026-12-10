-- 12/10 (Baruch: "fix everything")
--  1. A drive time set by hand (sites data.trip with setBy) is never replaced: the database refuses any change to it
--     unless the new value also carries setBy (phones, the geo function, anything). The geo-jobs timer no longer
--     wakes up for such jobs.
--  2. Travel already paid is never recounted: travel_leg leaves a travel record that has fcSent exactly as it is
--     (no change, no delete, nothing added for that leg), and touches nothing at all in a week whose payroll was
--     already processed (an fcpay row with a check date whose periodBegin..periodBegin+6 holds the day).
-- Safe to run more than once.

-- ───────────── 1. set drive time: refuse a change without setBy ─────────────
create or replace function private.trip_set_keep()
returns trigger language plpgsql set search_path = public as $$
begin
  if jsonb_typeof(old.data) = 'object' and jsonb_typeof(old.data->'trip') = 'object'
     and coalesce(old.data->'trip'->>'setBy', '') <> ''
     and (jsonb_typeof(new.data) <> 'object' or new.data->'trip' is distinct from old.data->'trip')
     and not (jsonb_typeof(new.data) = 'object' and jsonb_typeof(new.data->'trip') = 'object'
              and coalesce(new.data->'trip'->>'setBy', '') <> '') then
    raise exception 'this drive time was set by hand — only a drive time set by hand can replace it' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.trip_set_keep() from public, anon, authenticated;

create or replace trigger records_ad_trip_set before update on public.records
  for each row when (new.coll = 'sites') execute function private.trip_set_keep();

-- geo-jobs timer: a job whose drive time was set by hand never needs the map again
select cron.schedule('geo-jobs', '*/3 * * * *', $cmd$select net.http_post(url:=(select v from server_config where k='functions_url')||'/geo', body:='{"max":15}'::jsonb, headers:=jsonb_build_object('Content-Type','application/json','x-push-secret',(select v from server_config where k='secret')), timeout_milliseconds:=140000)
 where exists (select 1 from records s where s.coll='sites' and not s.deleted and (
   (s.data->>'lat' is null and not coalesce((s.data->>'geoServer')::boolean,false) and coalesce(s.data->>'stage','') <> 'done')
   or (s.data->>'lat' is not null and coalesce(s.data->'trip'->>'setBy','') = '' and exists (select 1 from records b where b.coll='base' and b.id='lat' and jsonb_typeof(b.data)='number')
       and (s.data->'trip' is null or not coalesce((s.data->'trip'->>'road')::boolean,false)
            or (s.data->'trip'->>'fromLat')::numeric is distinct from (select (b.data #>> '{}')::numeric from records b where b.coll='base' and b.id='lat')))))$cmd$);

-- ───────────── 2. paid travel stays as it was paid ─────────────
-- a week is closed when Fingercheck has a paycheck (with a check date) for the pay period that holds the day
create or replace function private.travel_week_paid(p_date text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.records r
                  where r.coll = 'fcpay' and not r.deleted and jsonb_typeof(r.data) = 'object'
                    and coalesce(r.data->>'checkDate', '') ~ '^\d{4}-\d{2}-\d{2}$'
                    and coalesce(r.data->>'periodBegin', '') ~ '^\d{4}-\d{2}-\d{2}$'
                    and p_date ~ '^\d{4}-\d{2}-\d{2}$'
                    and p_date::date between (r.data->>'periodBegin')::date and (r.data->>'periodBegin')::date + 6)
$$;
revoke all on function private.travel_week_paid(text) from public, anon, authenticated;

create or replace function private.travel_leg(p_who text, p_date text, p_kind text, p_site text, p_on boolean)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare rid text := 'tv' || p_kind || '_' || p_who || '_' || replace(p_date, '-', '');
        s jsonb; mi numeric; one numeric; thr numeric; rate numeric; blat numeric; blng numeric; dist numeric; n jsonb; nm text;
begin
  -- 12/10: payroll for this week was already processed → travel for it is never touched again
  if private.travel_week_paid(p_date) then return; end if;
  -- 12/10: this leg was already sent to Fingercheck (paid) → leave it exactly as it is (no change, no delete, nothing new)
  if exists (select 1 from public.records r where r.coll = 'travel' and r.id = rid and jsonb_typeof(r.data) = 'object' and r.data ? 'fcSent') then return; end if;
  if p_on and p_site is not null then
    select r.data into s from public.records r where r.coll = 'sites' and r.id = p_site and not r.deleted;
  end if;
  if s is not null and jsonb_typeof(s) = 'object' then
    if jsonb_typeof(s->'trip') = 'object' and public._num(s->'trip'->>'mi') is not null and public._num(s->'trip'->>'min') is not null then
      mi := public._num(s->'trip'->>'mi'); one := round(public._num(s->'trip'->>'min'));
    elsif public._num(s->>'lat') is not null and public._num(s->>'lng') is not null then
      select public._num(data #>> '{}') into blat from public.records where coll = 'base' and id = 'lat' and not deleted;
      select public._num(data #>> '{}') into blng from public.records where coll = 'base' and id = 'lng' and not deleted;
      if blat is not null and blng is not null then
        dist := 3958.8 * 2 * asin(sqrt(power(sin(radians(public._num(s->>'lat') - blat) / 2), 2)
                + cos(radians(blat)) * cos(radians(public._num(s->>'lat'))) * power(sin(radians(public._num(s->>'lng') - blng) / 2), 2)));
        mi := dist * 1.25; one := round(mi / 0.55);
      end if;
    end if;
  end if;
  thr := coalesce((select coalesce(public._num(r.data->>'v'), public._num(r.data #>> '{}')) from public.records r
                   where r.coll = '_' and r.id = 'travelMi' and not r.deleted), 15);
  if mi is null or mi <= thr or one is null or one <= 0 then
    update public.records set deleted = true, updated_by = 'server', updated_at = now()
     where coll = 'travel' and id = rid and not deleted and not (jsonb_typeof(data) = 'object' and data ? 'fcSent');
    return;
  end if;
  rate := (select public._num(r.data->>'rate') from public.records r where r.coll = 'rates' and r.id = p_who and not r.deleted);
  nm := coalesce(nullif(s->>'name', ''), p_site);
  n := jsonb_build_object('id', rid, 'who', p_who, 'site', p_site, 'date', p_date, 'kind', p_kind, 'auto', true, 'srv', true,
         'from', case when p_kind = 'to' then 'Office' else nm end, 'to', case when p_kind = 'to' then nm else 'Office' end,
         'miles', round(mi, 1)::float8, 'oneWay', one::float8,
         'minutes', round(one * (60 + case when p_date >= '2026-11-15' then 3.5 else 0 end) / 60, 2)::float8,
         'extraSec', case when p_date >= '2026-11-15' then 3.5 else 0 end,
         'pay', case when rate is null then null else round(rate * one * (60 + case when p_date >= '2026-11-15' then 3.5 else 0 end) / 3600, 2)::float8 end,
         'status', case when rate is null then 'norate' else 'approved' end);
  insert into public.records (coll, id, data, deleted, updated_by, updated_at) values ('travel', rid, n, false, 'server', now())
  on conflict (coll, id) do update set data = excluded.data, deleted = false, updated_by = 'server', updated_at = now()
   where (public.records.data is distinct from excluded.data or public.records.deleted)
     and not (jsonb_typeof(public.records.data) = 'object' and public.records.data ? 'fcSent');
end $function$;
