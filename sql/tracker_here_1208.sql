-- Baruch 12/8 (Christian Morales, crew 3, iPhone, 13 Andover Rd): his tracker (OwnTracks) reported him 16 m from the job's pin,
-- inside the fence, every 5 minutes — but the phone refused to give the Electrix web app its location ("permission denied"),
-- so the Punch page said "You are not at any job right now" and Punch in answered "You need to be at the job site".
-- Baruch: "The app doesn't have the location, the tracker has the location. If the tracker has the location, why shouldn't
-- he be able to punch in?"
--
-- public.tracker_here(): the job where the caller's TRACKER last saw him, for the app to use when the phone itself gives
-- no position (or one outside the fence). It answers ONLY {site, at} — a job id and the reading's phone time. Never a
-- position (none is stored: private.ot_reads keeps only distances).
--
-- The rule, from private.ot_reads (one line per NEW tracker reading, written by the owntracks function):
--   1. his NEWEST reading only (order by at desc) — an older "inside" reading never counts once a newer one exists
--   2. fresh: phone time `at` within the last 10 minutes (and not in the future) AND `got_at` (server received) within the
--      last 10 minutes
--   3. a good reading: `acc` (the phone's own accuracy, meters) not worse than 150 m — the same limit the owntracks function
--      uses before it lets a reading place a man at a job (rough readings never do)
--   4. inside the fence of `near_site` (the nearest job in the app at that reading): near_m <= fence + least(acc, 150)
--      — the owntracks function's own inside rule (dm <= radM(J) + slack). fence = private.site_fence_m(site) =
--      greatest(100, rad_feet * 0.3048), rad missing/0 → 300 ft: the same formula as radM() in functions/owntracks/index.ts.
--      (That helper lives in the Edge Function (TypeScript); there was no SQL copy to reuse, so this is its one SQL twin.)
--   5. the job still exists (not deleted) and has a GPS point
--   6. only people with appClock on (and not inactive). Everyone else always gets null.
-- Anything else → null. The function only reads; it never punches anyone in — the tracker still never starts a man's day.
--
-- Punch save check (public.guard_punch, read on staging 12/8): a NEW punch is accepted as a normal punch when its `in` is
-- within the last 30 minutes; lat/lng are not looked at, and unknown fields (via) are kept. So a punch saved with
-- via:'tracker' and no lat/lng is a normal punch — no server change is needed for it.
-- BEFORE LIVE: confirm live guard_punch has no fence check either:
--   select position('no GPS point sent' in pg_get_functiondef('public.guard_punch'::regproc));   -- must be 0

create or replace function private.site_fence_m(p_site text) returns numeric
language sql stable security definer set search_path to 'public' as $f$
  select greatest(100, coalesce(nullif(public._num(r.data->>'rad'), 0), 300) * 0.3048)
    from public.records r where r.coll = 'sites' and r.id = p_site and not r.deleted
     and public._num(r.data->>'lat') is not null and public._num(r.data->>'lng') is not null;
$f$;
revoke all on function private.site_fence_m(text) from public, anon, authenticated;

create or replace function public.tracker_here() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'private' as $f$
declare me jsonb := public.my_emp_data(); v_who text := me->>'id'; r private.ot_reads; f numeric;
begin
  if v_who is null then return null; end if;
  if not exists (select 1 from public.records e where e.coll = 'emps' and e.id = v_who and not e.deleted
                   and e.data->'appClock' = 'true'::jsonb and coalesce(e.data->'inactive' = 'true'::jsonb, false) = false) then
    return null; end if;
  select * into r from private.ot_reads x where x.who = v_who order by x.at desc, x.got_at desc limit 1;
  if not found then return null; end if;
  if r.at < now() - interval '10 minutes' or r.at > now() + interval '1 minute' or r.got_at < now() - interval '10 minutes' then return null; end if;
  if r.near_site is null or r.near_m is null or coalesce(r.acc, 0) > 150 then return null; end if;
  f := private.site_fence_m(r.near_site);
  if f is null or r.near_m > f + least(coalesce(r.acc, 0), 150) then return null; end if;
  return jsonb_build_object('site', r.near_site, 'at', (extract(epoch from r.at) * 1000)::bigint);
end $f$;
revoke all on function public.tracker_here() from public, anon;
grant execute on function public.tracker_here() to authenticated;
