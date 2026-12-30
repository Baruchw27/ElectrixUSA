-- estlists_hide_from_workers_1230.sql      NOT APPLIED — for review first.
-- Item list (staging/p34.js): the collection 'estlists' must be invisible to field workers (crew leaders are workers too).
-- Built from STAGING's own definition of public.can_see2(text,jsonb,jsonb), read on 2026-12-30 with
--   select pg_get_functiondef('public.can_see2(text,jsonb,jsonb)'::regprocedure)     (project rkkxykdkjgdsgkujanau; the only can_see2 there)
-- Only two things differ from that definition (both marked "-- 12/30"):
--   1. 'estlists' is added to the list of collections that have a rule;
--   2. one new line: estlists is seen only by role owner / manager / office.
--      (An allow-list, so a person with any other role, or no role, does not get it either. me->>'all' does NOT open it for a worker.)
-- Before applying anywhere else (live), read THAT project's current can_see2 again and re-make this patch from it:
-- if live's function differs from staging's, running this file as it is would overwrite live's rules with staging's.
-- This covers what people can READ. It does not add a write rule; if writes to 'estlists' also need to be office-only on the server, that is a separate policy.
CREATE OR REPLACE FUNCTION public.can_see2(c text, d jsonb, me jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case
    when c not in ('keep','inbox','push','meets','punches','timeoff','goHomeLog','travel','exps','emphr','stockLog','rejq',
                   'incidents','msgs','apps','invites','fixes','ptask','jobs','bcol','orr','rates','fcpay','qbexp','psup','pq','po',
                   'estlists') then true   -- 12/30
    when c = 'keep' then d->>'owner' = me->>'id' or coalesce(d->'collab','[]'::jsonb) ? (me->>'id')
                         or (jsonb_typeof(d->'assign') = 'array' and d->'assign' ? (me->>'id'))
    when c = 'jobs' then me->>'role' = 'owner' or (coalesce((me->>'viewAs')::boolean,false) and me->>'role'='office') or d->>'from' = me->>'id' or (case jsonb_typeof(d->'to') when 'array' then d->'to' when 'string' then jsonb_build_array(d->'to') else '[]'::jsonb end) ?| array[me->>'id', coalesce(nullif(me->>'crew',''), '~')]
    when c = 'bcol' then d->>'owner' = me->>'id' or me->>'role' = 'owner' or (coalesce((me->>'viewAs')::boolean,false) and me->>'role'='office')
    when c = 'ptask' then d->>'owner' = me->>'id' or me->>'role' = 'owner' or (coalesce((me->>'viewAs')::boolean,false) and me->>'role'='office')
    when c = 'inbox' then d->>'to' = me->>'id'
    when c = 'push' then d->>'who' = me->>'id'
    when c = 'meets' then me->>'role' = 'owner' or (coalesce((me->>'viewAs')::boolean,false) and me->>'role'='office') or d->>'by' = me->>'id' or coalesce(d->'with','[]'::jsonb) ? (me->>'id')
    when c = 'emphr' then d->>'who' = me->>'id' or me->>'role' in ('owner','manager','office') or (me->>'all')::boolean
    when c in ('rates','fcpay','qbexp') then me->>'role' = 'owner' or (me->>'role' = 'office' and me->>'title' = 'Payroll')
    when c = 'travel' then me->>'role' = 'owner' or (me->>'role' = 'office' and me->>'title' = 'Payroll') or d->>'who' = me->>'id'
    when c in ('punches','timeoff','goHomeLog') then
         me->>'role' in ('owner','manager','office') or (me->>'all')::boolean or d->>'who' = me->>'id'
    when c in ('fixes','incidents') then
         me->>'role' in ('owner','manager','office') or coalesce((me->>'all')::boolean,false) or d->>'who' = me->>'id' or d->>'by' = me->>'id'
    when c in ('stockLog','rejq') then
         me->>'role' in ('owner','manager','office') or coalesce((me->>'all')::boolean,false) or d->>'by' = me->>'id'
    when c = 'exps' then
         me->>'role' in ('owner','manager') or (me->>'all')::boolean
      or (me->>'role' = 'office' and me->>'title' in ('Payroll','Bookkeeper')) or d->>'who' = me->>'id'
    when c = 'msgs' then me->>'role' = 'owner' or d->>'from' = me->>'id' or d->>'to' = me->>'id' or coalesce(d->>'k','') like 'g:%'
    when c in ('apps','invites') then me->>'role' in ('owner','manager','office') or coalesce((me->>'all')::boolean,false)
    when c = 'orr' then me->>'role' in ('owner','manager') or coalesce((me->>'all')::boolean,false) or (me->>'role' = 'office' and coalesce(me->>'title','') <> 'Accountant')
    when c in ('psup','pq','po') then me->>'role' = 'owner' or me->>'id' in ('o1','o2')
    when c = 'estlists' then coalesce(me->>'role','') in ('owner','manager','office')   -- 12/30: never a worker
    else true end;
$function$
;
