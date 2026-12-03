-- Baruch 12/2 (crew 5 worked past 7 PM, nobody tapped Stay late, the server closed them at 8:00):
--  • 45 min after a man's day end (7:45 PM; Friday 2:00 PM; or his "Go home at" + 45) and he is still on the clock at a job →
--    ONE message + popup to Baruch, Shia and Yossi (server_config late_ask_to): "Staying late?"
--  • Approved (a normal Stay late, goHomeLog kind 'late') → clocks keep running, as with Stay late.
--  • Not approved (goHomeLog kind 'deny') → clock closes at day end + 30 min (7:30 PM; Friday 1:45 PM), or when he left if earlier.
--  • Nobody answered → the clock stays open (the 1-hour close-out waits, the tracker keeps working); when he is out,
--    Payroll (clock_check_to) is told it is a late punch-out. Next day → the normal close-out applies again.
--  • A clock the day-end close-out already closed ('seen' / 'end' / 'notApproved') starts again from the phone once the
--    man is kept late (before, only a clock closed because he LEFT could start again).
create or replace function private.late_ask_hold(p_who text, p_day text) returns boolean
language sql stable security definer set search_path = public as $f$
  select p_day = to_char(now() at time zone 'America/New_York','YYYY-MM-DD') and coalesce((select (v::jsonb->>'day') = p_day and (v::jsonb->'asks') ? p_who and not ((v::jsonb->'asks'->p_who) ? 'done')
                   from server_config where k = 'late_ask'), false) $f$;

create or replace function private.late_ask_tick(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare loc timestamp := p_now at time zone 'America/New_York'; d text := to_char(p_now at time zone 'America/New_York','YYYY-MM-DD');
  dow int := extract(dow from (p_now at time zone 'America/New_York'))::int; hm int; nowms bigint := (extract(epoch from p_now)*1000)::bigint;
  st jsonb; asks jsonb; e record; p record; hasp boolean; a jsonb; gk text; endm int; aend int; cl bigint; aw bigint; pin bigint;
  men jsonb := '[]'::jsonb; lst text := ''; closehm text; x text; to_ids jsonb; n int := 0; closed int := 0; sn text; res text;
begin
  if dow = 6 or private.day_off(d) then return '{}'::jsonb; end if;
  hm := extract(hour from loc)::int * 60 + extract(minute from loc)::int;
  select v::jsonb into st from server_config where k = 'late_ask';
  if st is null or st->>'day' is distinct from d then st := jsonb_build_object('day', d, 'asks', '{}'::jsonb); end if;
  asks := coalesce(st->'asks', '{}'::jsonb);
  for e in select r.id, r.data from records r where r.coll = 'emps' and not r.deleted and coalesce((r.data->>'appClock')::boolean,false)
      and not coalesce((r.data->>'inactive')::boolean,false) and coalesce(r.data->>'role','') not in ('office','owner') loop
    endm := private.man_sched_end(e.id, e.data->>'crew', d);
    select r.id, r.data into p from records r where r.coll = 'punches' and not r.deleted and r.data->>'who' = e.id
        and coalesce(r.data->'out','null'::jsonb) = 'null'::jsonb and r.data->>'voided' is null and coalesce(r.data->>'rejected','') <> 'true'
        and coalesce(r.data->>'src','') <> 'fingercheck'
        and to_char(to_timestamp(public._num(r.data->>'in')/1000.0) at time zone 'America/New_York','YYYY-MM-DD') = d
      order by public._num(r.data->>'in') desc limit 1;
    hasp := found;
    if asks ? e.id then
      a := asks->e.id; if a ? 'done' then continue; end if;
      aend := (a->>'endm')::int;
      gk := (select coalesce(g.data->>'kind','home') from records g where g.coll = 'goHomeLog' and not g.deleted and g.data->>'who' = e.id
               and public._num(g.data->>'ts') > public._num(a->>'ts') order by public._num(g.data->>'ts') desc limit 1);
      if gk = 'late' then res := 'approved';
      elsif gk = 'deny' then
        res := 'denied';
        if hasp then
          pin := public._num(p.data->>'in'); aw := public._num(p.data->>'away');
          cl := (extract(epoch from ((d::date + make_interval(mins => aend + 30))::timestamp at time zone 'America/New_York'))*1000)::bigint;
          if aw is not null and aw > pin then cl := least(cl, aw); end if;
          cl := least(nowms, greatest(cl, pin));
          update records set data = (data - 'away' - 'awayBy') || jsonb_build_object('out', cl, 'autoClosed', jsonb_build_object('at', nowms, 'how', 'notApproved', 'why', res)),
            updated_at = now(), updated_by = 'server' where coll = 'punches' and id = p.id;
          closehm := to_char(to_timestamp(cl/1000.0) at time zone 'America/New_York','FMHH12:MI AM');
          perform private.notify_now(e.id, '🕒 Staying late was not approved — your clock was closed at ' || closehm || '. Tell the office if that is wrong.',
            '🕒 Quedarse tarde no fue aprobado — su reloj se cerró a las ' || closehm || '. Avise a la oficina si está mal.', 'warn', jsonb_build_object('tab','punch'), null);
          closed := closed + 1; closehm := null;
        end if;
      elsif gk is not null then res := 'home';
      elsif not hasp then
        -- Baruch 12/2 night: nobody answered → the clock was left open; now he is out → tell Payroll it is a late punch-out
        res := 'left';
        select r.data into p from records r where r.coll = 'punches' and not r.deleted and r.data->>'who' = e.id and r.data->>'voided' is null
            and jsonb_typeof(r.data->'out') = 'number'
            and to_char(to_timestamp(public._num(r.data->>'in')/1000.0) at time zone 'America/New_York','YYYY-MM-DD') = d
          order by public._num(r.data->>'out') desc limit 1;
        if found then
          closehm := to_char(to_timestamp(public._num(p.data->>'out')/1000.0) at time zone 'America/New_York','FMHH12:MI AM');
          sn := split_part(coalesce((select data->>'name' from records where coll = 'sites' and id = p.data->>'site'), p.data->'newJob'->>'text', 'a job'), ',', 1);
          for x in select jsonb_array_elements_text(coalesce((select v::jsonb from server_config where k = 'clock_check_to'), '["o1"]'::jsonb)) loop
            perform private.notify_now(x,
              '🕒 Late punch-out: ' || coalesce(e.data->>'name', e.id) || ' was on the clock until ' || closehm || ' (' || sn || '). Nobody approved staying late — please check his hours.',
              '🕒 Salida tarde: ' || coalesce(e.data->>'name', e.id) || ' estuvo marcando hasta las ' || closehm || ' (' || sn || '). Nadie aprobó quedarse tarde — revise sus horas.',
              'warn', jsonb_build_object('tab','hours'), null);
          end loop;
          closehm := null;
        end if;
      else res := null; end if;
      if res is not null then asks := jsonb_set(asks, array[e.id, 'done'], to_jsonb(res)); end if;
      continue;
    end if;
    if hasp and hm >= endm + 45 and hm < endm + 90 and not private.kept_late(e.id, d) and public._num(p.data->>'away') is null
       and not exists (select 1 from records g where g.coll = 'goHomeLog' and not g.deleted and g.data->>'who' = e.id
             and public._num(g.data->>'ts') >= (extract(epoch from ((d::date + make_interval(mins => endm))::timestamp at time zone 'America/New_York'))*1000)::bigint) then
      asks := asks || jsonb_build_object(e.id, jsonb_build_object('ts', nowms, 'endm', endm));
      men := men || to_jsonb(e.id);
      sn := split_part(coalesce((select data->>'name' from records where coll = 'sites' and id = p.data->>'site'), p.data->'newJob'->>'text', 'a job'), ',', 1);
      lst := lst || case when lst = '' then '' else ', ' end || split_part(coalesce(e.data->>'name', e.id), ' ', 1) || ' (' || sn || ')';
      if closehm is null then closehm := to_char(d::date + make_interval(mins => endm + 30), 'FMHH12:MI AM'); end if;
    end if;
  end loop;
  if jsonb_array_length(men) > 0 then
    select coalesce((select v::jsonb from server_config where k = 'late_ask_to'), '["u1","o1","u2"]'::jsonb) into to_ids;
    for x in select jsonb_array_elements_text(to_ids) loop
      perform private.notify_now(x,
        '🕒 Still on site after hours: ' || lst || '. Staying late? Open the app to answer. Not approved → their clocks close at ' || closehm || '.',
        '🕒 Siguen en el trabajo después de la hora: ' || lst || '. ¿Se quedan tarde? Abra la app para contestar. Si no se aprueba, sus relojes se cierran a las ' || closehm || '.',
        'warn', jsonb_build_object('tab','hours','lateAsk', jsonb_build_object('day', d, 'ts', nowms, 'men', men, 'close', closehm)), null);
      n := n + 1;
    end loop;
  end if;
  st := jsonb_build_object('day', d, 'asks', asks);
  update server_config set v = st::text where k = 'late_ask'; if not found then insert into server_config(k,v) values ('late_ask', st::text); end if;
  return jsonb_build_object('asked', jsonb_array_length(men), 'told', n, 'closed', closed);
end $f$;
revoke all on function private.late_ask_tick(timestamptz) from public, anon, authenticated;
revoke all on function private.late_ask_hold(text,text) from public, anon, authenticated;
grant execute on function private.late_ask_tick(timestamptz) to service_role;
grant execute on function private.late_ask_hold(text,text) to service_role;

-- patch the three existing functions in place (same text on staging and live)
do $do$
declare s text; o text; nn text;
begin
  select pg_get_functiondef(p.oid) into s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'clock_tick';
  if position('late_ask_tick' in s) = 0 then
    o := 'perform private.back_sweep(p_now);';
    if position(o in s) = 0 then raise exception 'clock_tick: anchor 1 not found'; end if;
    s := replace(s, o, o || E'\n  begin perform private.late_ask_tick(p_now); exception when others then null; end;   -- Baruch 12/2: "still on site — staying late?"');
    o := '    elsif p_now < due then continue;';
    if position(o in s) = 0 then raise exception 'clock_tick: anchor 2 not found'; end if;
    s := replace(s, o, o || E'\n    elsif private.late_ask_hold(p.data->>''who'', to_char(pin,''YYYY-MM-DD'')) then continue;   -- waiting for the stay-late answer');
    execute s;
  end if;
  o := 'if not (coalesce(c.data->''autoClosed''->>''how'','''') = ''left'' or coalesce((c.data->>''autoOut'')::boolean,false)) then return ''''; end if;';
  nn := 'if not (coalesce(c.data->''autoClosed''->>''how'','''') = ''left'' or coalesce((c.data->>''autoOut'')::boolean,false) or (coalesce(c.data->''autoClosed''->>''how'','''') in (''seen'',''end'',''notApproved'') and private.kept_late(p_who, d))) then return ''''; end if;';
  for s in select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname in ('back_on_job','app_switch') loop
    if position('notApproved' in s) = 0 then
      if position(o in s) = 0 then raise exception 'back_on_job/app_switch: anchor not found'; end if;
      execute replace(s, o, nn);
    end if;
  end loop;
end $do$;
