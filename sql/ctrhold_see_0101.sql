-- ctrhold_see_0101.sql — applied on LIVE 1/1/2027 (Baruch approved). Made from live's own can_see2 read the same minute.
-- Fixed the same night (migration ctrhold_see_removed_0101): first version hid removed rows from their maker, so Cancel / Send could not remove the order (found in the live test).
-- Only change: collection 'ctrhold' (unsent counter orders, p17.js) is seen only by d.who.
CREATE OR REPLACE FUNCTION public.can_see2(c text, d jsonb, me jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case
    when c not in ('keep','inbox','push','meets','punches','timeoff','goHomeLog','travel','exps','emphr','stockLog','rejq',
                   'incidents','msgs','apps','invites','fixes','ptask','jobs','bcol','orr','rates','fcpay','qbexp','psup','pq','po',
                   'estlists','nfset','ctrhold') then true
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
    when c = 'estlists' then true   -- 12/30: the item list is for everyone; the app hides the walk and the changes page from field workers
    when c = 'nfset' then d->>'id' = me->>'id' or me->>'role' = 'owner'   -- 12/30: notification switches
    when c = 'ctrhold' then d->>'who' = me->>'id' or not (d ? 'who')   -- 1/1/2027: an unsent counter order is seen only by the person who made it; a removed row is empty (no who) and must pass, or the server refuses the removal
    else true end;
$function$;
