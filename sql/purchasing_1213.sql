-- Purchasing (p31, Baruch 12/13): the three purchasing collections hold prices, so only the owner, Shia (o1) and Menachem (o2) may read them.
-- psup = suppliers, pq = quotes, po = orders (with their invoice). Everyone else's phone never receives these rows.
-- Written as an in-place edit of can_see2 so every other rule stays exactly as it is. Safe to run twice.
do $$
declare d text; d0 text;
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'can_see2' and pronamespace = 'public'::regnamespace;
  if d is null then raise exception 'can_see2 not found'; end if;
  if position('''psup''' in d) > 0 then return; end if;
  d0 := d;
  d := replace(d, '''qbexp'') then true', '''qbexp'',''psup'',''pq'',''po'') then true');
  if d = d0 then raise exception 'can_see2: the list of guarded collections was not found'; end if;
  d0 := d;
  d := replace(d, E'    else true end;', E'    when c in (''psup'',''pq'',''po'') then me->>''role'' = ''owner'' or me->>''id'' in (''o1'',''o2'')\n    else true end;');
  if d = d0 then raise exception 'can_see2: the closing line was not found'; end if;
  execute d;
end $$;

-- the first suppliers, put in once (the app never creates them by itself on the real server)
insert into public.records (coll, id, data, updated_by)
select 'psup', x.id, jsonb_build_object('id', x.id, 'name', x.name, 'via', x.via, 'email', '', 'phone', '', 'rep', '', 'acct', '', 'cut', '', 'sameDay', '', 'note', '', 'ts', (extract(epoch from now())*1000)::bigint), 'purchasing-setup'
from (values ('ps1','Aura Electrical Supply','email'),('ps2','Light N'' Grid','wa'),('ps3','Kandel Brothers','phone'),('ps4','Green Mountain Electric Supply','email'),('ps5','Hello Lighting','email'),('ps6','SupplyHouse','web')) as x(id,name,via)
on conflict (coll, id) do nothing;
