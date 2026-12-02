-- Baruch 12/1 (STAGING ONLY so far) — schedule messages for the new crew card (N1–N8).
-- Old rule: every schedule save re-sent the whole day, with every job's time (also the made-up placeholder times), to the
-- whole crew. New rule: the server keeps, per man and day, what his plan was BEFORE the change; 40 quiet seconds later it
-- compares that with his plan NOW and writes one short message about what changed FOR HIM:
--   N1 only what is new, in order, no times nobody set          N2 only the men it changes for
--   N3 Now = "Go now", Later = "After this job…", At a time = heads-up (+ the existing "Time to go" at the time)
--   N4 a heads-up 15 minutes before an Until                    N5 nothing at night — one message when the day opens (7:00 AM)
--   N6 own hours are told                                       N7 "you work with crew N" (+ that crew's leader)
--   N8 a change two or more jobs away sends nothing
create table if not exists private.sched_dirty (
  emp text not null, day date not null, before jsonb, actor text,
  created timestamptz not null default now(), touched timestamptz not null default now(), primary key (emp, day));
create table if not exists private.sched_until_sent (k text primary key, at timestamptz not null default now());
alter table private.sched_dirty enable row level security;
alter table private.sched_until_sent enable row level security;

-- messages go out 7:00 AM – 8:00 PM New York time, never on Saturday
create or replace function private.sched_hours_open(t timestamptz) returns boolean language sql immutable as $$
  select extract(dow from (t at time zone 'America/New_York')) <> 6
     and (t at time zone 'America/New_York')::time >= time '07:00' and (t at time zone 'America/New_York')::time < time '20:00' $$;

-- one man's day from the three records that make it: his crew's day (c), his own bookings (l), own hours (h)
create or replace function private.plan_build(p_emp text, p_crew text, p_day text, c jsonb, l jsonb, h jsonb)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare items jsonb := '[]'::jsonb; ong text; en int; st int; sig text;
        endd int := case when extract(dow from p_day::date) = 5 then 795 else 1140 end;
begin
  if c is not null and jsonb_typeof(c->'assignments') = 'array' and exists (select 1 from jsonb_array_elements(c->'assignments') x where coalesce(x->>'site','') <> '') then
    select coalesce(jsonb_agg(z.j order by z.s, z.o), '[]'::jsonb) into items from (
      select public._num(x->>'start') s, 1 o, jsonb_build_object('site', x->>'site', 'start', public._num(x->>'start'),
               'timed', coalesce((x->>'timed')::boolean, false), 'seq', coalesce((x->>'seq')::boolean, false),
               'until', case when coalesce((x->>'until')::boolean, false) then public._num(x->>'end') end,
               'note', nullif(btrim(coalesce(x->>'note','')), ''), 'note_en', nullif(btrim(case when x->>'noteLang' = 'es' then coalesce(nullif(x->>'noteTr',''), x->>'note', '') else coalesce(x->>'note','') end), ''), 'note_es', nullif(btrim(case when x->>'noteLang' = 'es' then coalesce(x->>'note','') else coalesce(nullif(x->>'noteTr',''), x->>'note', '') end), ''), 'own', false) j
        from jsonb_array_elements(c->'assignments') x where coalesce(x->>'site','') <> '') z;
  elsif coalesce(p_crew,'') <> '' and (c is null or not (coalesce(c->'cancel','[]'::jsonb) @> '["ONG"]'::jsonb)) then
    ong := private.clock_sched_site_ong(p_crew, p_day);
    if ong is not null then items := jsonb_build_array(jsonb_build_object('site', ong, 'start', 480, 'timed', false, 'seq', false, 'own', false)); end if;
  end if;
  if l is not null and jsonb_typeof(l->'assignments') = 'array' then
    select coalesce(jsonb_agg(z.j order by z.s, z.o), '[]'::jsonb) into items from (
      select (y->>'start')::numeric s, case when (y->>'own')::boolean then 0 else 1 end o, y j from jsonb_array_elements(items) y
      union all
      select public._num(x->>'start'), 0, jsonb_build_object('site', x->>'site', 'start', public._num(x->>'start'),
               'timed', coalesce((x->>'timed')::boolean, false), 'seq', coalesce((x->>'seq')::boolean, false),
               'until', case when coalesce((x->>'until')::boolean, false) then public._num(x->>'end') end,
               'note', nullif(btrim(coalesce(x->>'note','')), ''), 'note_en', nullif(btrim(case when x->>'noteLang' = 'es' then coalesce(nullif(x->>'noteTr',''), x->>'note', '') else coalesce(x->>'note','') end), ''), 'note_es', nullif(btrim(case when x->>'noteLang' = 'es' then coalesce(x->>'note','') else coalesce(nullif(x->>'noteTr',''), x->>'note', '') end), ''), 'own', true, 'with', nullif(x->>'with',''))
        from jsonb_array_elements(l->'assignments') x where coalesce(x->>'site','') <> '') z;
  end if;
  en := coalesce(
    case when h->'men'->p_emp->>'en' ~ '^[0-9]+$' then (h->'men'->p_emp->>'en')::int end,
    (select max(public._num(x->>'end'))::int from jsonb_array_elements(case when jsonb_typeof(l->'assignments')='array' then l->'assignments' else '[]'::jsonb end) x where x->>'home' = 'true'),
    case when l is null or jsonb_typeof(l->'assignments') <> 'array' or jsonb_array_length(l->'assignments') = 0 then
      (select max(public._num(x->>'end'))::int from jsonb_array_elements(case when jsonb_typeof(c->'assignments')='array' then c->'assignments' else '[]'::jsonb end) x where x->>'home' = 'true') end,
    endd);
  st := case when h->'men'->p_emp->>'st' ~ '^[0-9]+$' then (h->'men'->p_emp->>'st')::int end;
  -- what counts as "the same plan": the jobs in order, whose they are, a time only when somebody set one, until, note, hours
  select coalesce(string_agg(coalesce(y->>'site','') || '~' || coalesce(y->>'with','') || '~' || (y->>'own') || '~'
           || case when (y->>'timed')::boolean then y->>'start' when (y->>'own')::boolean and not (y->>'seq')::boolean then 'now' else '' end
           || '~' || coalesce(y->>'until','') || '~' || coalesce(y->>'note',''), ',' order by ord), '') into sig
    from jsonb_array_elements(items) with ordinality t(y, ord);
  return jsonb_build_object('items', items, 'en', en, 'st', st, 'crew', p_crew, 'sig', sig || '|' || en || '|' || coalesce(st::text,''));
end $$;

create or replace function private.plan_now(p_emp text, p_day text) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select private.plan_build(p_emp, e.crew, p_day,
    (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = e.crew || '|' || p_day),
    (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = 'L:' || p_emp || '|' || p_day),
    (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = 'H:' || p_day || ':' || e.crew))
  from (select coalesce(private.emp_row(p_emp)->>'crew','') crew) e $$;

-- a schedule record changed: remember each affected man's plan as it was before (only the first time in a burst)
create or replace function private.sched_mark(k text, o jsonb, n jsonb, p_actor text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare d text; crew text; who text; tdy date := (now() at time zone 'America/New_York')::date; b jsonb;
        oo jsonb := case when o is null or o = '{}'::jsonb then null else o end;
begin
  if k ~ '^L:' then
    who := substr(split_part(k, '|', 1), 3); d := split_part(k, '|', 2);
    if d !~ '^\d{4}-\d{2}-\d{2}$' or d::date < tdy or d::date > tdy + 21 then return; end if;
    crew := coalesce(private.emp_row(who)->>'crew', '');
    b := private.plan_build(who, crew, d,
      (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = crew || '|' || d), oo,
      (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = 'H:' || d || ':' || crew));
    insert into private.sched_dirty (emp, day, before, actor) values (who, d::date, b, p_actor)
      on conflict (emp, day) do update set touched = now(), actor = excluded.actor;
  elsif k ~ '^H:' then
    d := split_part(k, ':', 2); crew := split_part(k, ':', 3);
    if d !~ '^\d{4}-\d{2}-\d{2}$' or d::date < tdy or d::date > tdy + 21 then return; end if;
    for who in select jsonb_object_keys(coalesce(oo->'men','{}'::jsonb)) union select jsonb_object_keys(coalesce(n->'men','{}'::jsonb)) loop
      b := private.plan_build(who, crew, d,
        (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = crew || '|' || d),
        (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = 'L:' || who || '|' || d), oo);
      insert into private.sched_dirty (emp, day, before, actor) values (who, d::date, b, p_actor)
        on conflict (emp, day) do update set touched = now(), actor = excluded.actor;
    end loop;
  else
    crew := split_part(k, '|', 1); d := split_part(k, '|', 2);
    if d !~ '^\d{4}-\d{2}-\d{2}$' or d::date < tdy or d::date > tdy + 21 then return; end if;
    for who in select x from private.expand_people(jsonb_build_array(crew)) x loop
      b := private.plan_build(who, crew, d, oo,
        (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = 'L:' || who || '|' || d),
        (select r.data from public.records r where r.coll='sched' and not r.deleted and r.id = 'H:' || d || ':' || crew));
      insert into private.sched_dirty (emp, day, before, actor) values (who, d::date, b, p_actor)
        on conflict (emp, day) do update set touched = now(), actor = excluded.actor;
    end loop;
  end if;
end $$;

-- one job as words: "16 Fairway Oval", "… at 3:00 PM", "… until 5:00 PM"
create or replace function private.plan_item_label(y jsonb, l text, with_time boolean) returns text language sql stable security definer set search_path to 'public' as $$
  select private.short_site(y->>'site')
    || case when with_time and (y->>'timed')::boolean then case when l = 'es' then ' a las ' else ' at ' end || private.min_label(y->>'start') else '' end
    || case when y->>'until' is not null then case when l = 'es' then ' hasta las ' else ' until ' end || private.min_label(y->>'until') else '' end $$;

-- the message for one man and one day: what changed between his plan before and now
create or replace function private.sched_compose(p_emp text, p_day date, b jsonb, p_held boolean, out en text, out es text, out lead_crew text)
language plpgsql security definer set search_path to 'public' as $$
declare a jsonb := private.plan_now(p_emp, p_day::text); tdy date := (now() at time zone 'America/New_York')::date; ist boolean := p_day = tdy;
        loc timestamp := now() at time zone 'America/New_York'; nm numeric := extract(hour from loc) * 60 + extract(minute from loc);
        day0 bigint := (extract(epoch from (p_day::timestamp at time zone 'America/New_York')) * 1000)::bigint;
        dl_en text; dl_es text; cur text; done text[]; pe text[] := '{}'; ps text[] := '{}';
        y jsonb; yb jsonb; ob jsonb; oa jsonb; cb jsonb; ca jsonb; rb jsonb; ra jsonb; nxa jsonb; nxb jsonb; curit jsonb;
        away boolean := false; digest boolean := false; t_en text; t_es text; lst_en text; lst_es text; i int; cname text;
begin
  en := null; es := null; lead_crew := null;
  if coalesce(b->>'sig','') = coalesce(a->>'sig','') then return; end if;
  dl_en := case when ist then 'Today' else private.day_label(p_day, 'en') end;
  dl_es := case when ist then 'Hoy' else private.day_label(p_day, 'es') end;
  if ist then
    select p.data->>'site' into cur from public.records p where p.coll='punches' and not p.deleted and p.data->>'who' = p_emp
      and coalesce(p.data->>'out','') = '' and public._num(p.data->>'in') >= day0 order by public._num(p.data->>'in') desc limit 1;
    select coalesce(array_agg(distinct p.data->>'site'), '{}') into done from public.records p where p.coll='punches' and not p.deleted
      and p.data->>'who' = p_emp and coalesce(p.data->>'out','') <> '' and public._num(p.data->>'in') >= day0 and p.data->>'site' is distinct from cur;
  end if;
  done := coalesce(done, '{}');
  select coalesce(jsonb_agg(x order by ord) filter (where (x->>'own')::boolean), '[]'::jsonb), coalesce(jsonb_agg(x order by ord) filter (where not (x->>'own')::boolean), '[]'::jsonb)
    into ob, cb from jsonb_array_elements(coalesce(b->'items','[]'::jsonb)) with ordinality t(x, ord);
  select coalesce(jsonb_agg(x order by ord) filter (where (x->>'own')::boolean), '[]'::jsonb), coalesce(jsonb_agg(x order by ord) filter (where not (x->>'own')::boolean), '[]'::jsonb)
    into oa, ca from jsonb_array_elements(coalesce(a->'items','[]'::jsonb)) with ordinality t(x, ord);

  -- 1 · his own jobs (he was sent somewhere / works with another crew)
  for y in select x from jsonb_array_elements(oa) x loop
    select x into yb from jsonb_array_elements(ob) x where x->>'site' = y->>'site' and coalesce(x->>'with','') = coalesce(y->>'with','') limit 1;
    if yb is not null and coalesce(yb->>'until','') = coalesce(y->>'until','') and coalesce(yb->>'note','') = coalesce(y->>'note','')
       and (yb->>'timed') = (y->>'timed') and (yb->>'seq') = (y->>'seq') and (not (y->>'timed')::boolean or yb->>'start' = y->>'start') then continue; end if;
    if y->>'with' is not null then
      cname := private.crew_name(y->>'with');
      pe := pe || (dl_en || ' you work with ' || cname || ' — ' || case when ist then 'now at ' else '' end || private.short_site(y->>'site') || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || (dl_es || ' trabaja con ' || cname || ' — ' || case when ist then 'ahora en ' else '' end || private.short_site(y->>'site') || coalesce(' · ' || left(y->>'note_es', 80), ''));
      if yb is null then lead_crew := y->>'with'; end if;
    elsif not ist or p_held then
      pe := pe || (dl_en || ': you go to ' || private.plan_item_label(y, 'en', true) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || (dl_es || ': va a ' || private.plan_item_label(y, 'es', true) || coalesce(' · ' || left(y->>'note_es', 80), ''));
    elsif (y->>'timed')::boolean and (y->>'start')::numeric > nm + 2 then
      pe := pe || ('At ' || private.min_label(y->>'start') || ' you go to ' || private.plan_item_label(y, 'en', false) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || ('A las ' || private.min_label(y->>'start') || ' va a ' || private.plan_item_label(y, 'es', false) || coalesce(' · ' || left(y->>'note_es', 80), ''));
    elsif (y->>'seq')::boolean then
      pe := pe || ('After this job you go to ' || private.plan_item_label(y, 'en', false) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || ('Después de este trabajo va a ' || private.plan_item_label(y, 'es', false) || coalesce(' · ' || left(y->>'note_es', 80), ''));
    else
      pe := pe || ('➔ Go now to ' || private.plan_item_label(y, 'en', false) || coalesce(' · ' || left(y->>'note_en', 80), '')
             || case when y = oa->(jsonb_array_length(oa) - 1) and y->>'until' is null then '. When done, back with the crew.' else '' end);
      ps := ps || ('➔ Vaya ahora a ' || private.plan_item_label(y, 'es', false) || coalesce(' · ' || left(y->>'note_es', 80), '')
             || case when y = oa->(jsonb_array_length(oa) - 1) and y->>'until' is null then '. Al terminar, vuelva con la cuadrilla.' else '' end);
    end if;
  end loop;
  if jsonb_array_length(ob) > 0 and jsonb_array_length(oa) = 0 then
    pe := pe || (case when ist then 'You are back with your crew' else dl_en || ': you are back with your crew' end); ps := ps || (case when ist then 'Vuelve con su cuadrilla' else dl_es || ': vuelve con su cuadrilla' end);
  end if;

  -- 2 · the crew's list. A man who is away on his own job today is not told about it.
  away := ist and exists (select 1 from jsonb_array_elements(oa) x where not (x->>'site' = any(done)));
  if not away and (select coalesce(string_agg(x::text, ','), '') from jsonb_array_elements(cb) x) is distinct from (select coalesce(string_agg(x::text, ','), '') from jsonb_array_elements(ca) x)
     and (select coalesce(string_agg((x - 'start')::text || case when (x->>'timed')::boolean then x->>'start' else '' end, ','), '') from jsonb_array_elements(cb) x)
         is distinct from (select coalesce(string_agg((x - 'start')::text || case when (x->>'timed')::boolean then x->>'start' else '' end, ','), '') from jsonb_array_elements(ca) x) then
    if jsonb_array_length(ca) = 0 then
      pe := pe || (dl_en || ': no job booked for your crew'); ps := ps || (dl_es || ': no hay trabajo para tu cuadrilla');
    elsif not ist or p_held then
      -- the day in order (another day, or a plan made after hours → told once when the day opens)
      select string_agg(private.plan_item_label(x, 'en', true), ', then ' order by ord), string_agg(private.plan_item_label(x, 'es', true), ', luego ' order by ord)
        into lst_en, lst_es from jsonb_array_elements(ca) with ordinality t(x, ord) where ord <= 5 and not (ist and x->>'site' = any(done));
      if lst_en is not null then
        pe := pe || (dl_en || ': ' || lst_en || ' · till ' || private.min_label(a->>'en')); ps := ps || (dl_es || ': ' || lst_es || ' · hasta las ' || private.min_label(a->>'en')); digest := true;
      end if;
    else
      -- today, during the day: where they are now, and what comes right after
      select coalesce(jsonb_agg(x order by ord), '[]'::jsonb) into ra from jsonb_array_elements(ca) with ordinality t(x, ord) where not (x->>'site' = any(done)) and x->>'site' is distinct from cur;
      select coalesce(jsonb_agg(x order by ord), '[]'::jsonb) into rb from jsonb_array_elements(cb) with ordinality t(x, ord) where not (x->>'site' = any(done)) and x->>'site' is distinct from cur;
      select x into curit from jsonb_array_elements(ca) x where x->>'site' = cur limit 1;
      nxa := ra->0; nxb := rb->0;
      if nxa is not null and not (nxa->>'seq')::boolean and (nxa->>'start')::numeric <= nm + 1 and (nxa->>'start')::numeric >= nm - 30
         and (nxb is null or nxb->>'site' <> nxa->>'site' or (nxb->>'seq')::boolean or (nxb->>'start')::numeric < nm - 30) then
        pe := pe || ('➔ Go now to ' || private.plan_item_label(nxa, 'en', false) || coalesce(' · ' || left(nxa->>'note_en', 80), ''));
        ps := ps || ('➔ Vayan ahora a ' || private.plan_item_label(nxa, 'es', false) || coalesce(' · ' || left(nxa->>'note_es', 80), ''));
      elsif nxa is not null and (nxb is null or (nxb - 'start' - 'seq') is distinct from (nxa - 'start' - 'seq') or ((nxa->>'timed')::boolean and nxa->>'start' <> nxb->>'start')) then
        select string_agg(private.plan_item_label(x, 'en', true), ', then ' order by ord), string_agg(private.plan_item_label(x, 'es', true), ', luego ' order by ord)
          into lst_en, lst_es from jsonb_array_elements(ra) with ordinality t(x, ord) where ord <= 4;
        pe := pe || (case when curit is not null then 'After ' || private.short_site(cur) || ': ' else 'Next: ' end || lst_en || coalesce(' · ' || left(nxa->>'note_en', 80), ''));
        ps := ps || (case when curit is not null then 'Después de ' || private.short_site(cur) || ': ' else 'Sigue: ' end || lst_es || coalesce(' · ' || left(nxa->>'note_es', 80), ''));
      elsif curit is not null and exists (select 1 from jsonb_array_elements(cb) x where x->>'site' = cur and (coalesce(x->>'until','') <> coalesce(curit->>'until','') or coalesce(x->>'note','') <> coalesce(curit->>'note',''))) then
        pe := pe || (private.plan_item_label(curit, 'en', false) || coalesce(' · ' || left(curit->>'note_en', 80), '') || coalesce(', then ' || private.short_site(nxa->>'site'), ''));
        ps := ps || (private.plan_item_label(curit, 'es', false) || coalesce(' · ' || left(curit->>'note_es', 80), '') || coalesce(', luego ' || private.short_site(nxa->>'site'), ''));
      else
        -- N8: only a job further down changed. A job that got a set time is still worth one line.
        for y in select x from jsonb_array_elements(ra) x where (x->>'timed')::boolean
                   and not exists (select 1 from jsonb_array_elements(rb) z where z->>'site' = x->>'site' and (z->>'timed')::boolean and z->>'start' = x->>'start') loop
          pe := pe || ('At ' || private.min_label(y->>'start') || ': ' || private.plan_item_label(y, 'en', false));
          ps := ps || ('A las ' || private.min_label(y->>'start') || ': ' || private.plan_item_label(y, 'es', false));
        end loop;
      end if;
    end if;
  end if;

  -- 3 · his hours
  if not digest and (a->>'en') is distinct from (b->>'en') then
    pe := pe || (dl_en || ' you go home at ' || private.min_label(a->>'en')); ps := ps || (dl_es || ' se va a casa a las ' || private.min_label(a->>'en'));
  end if;
  if (a->>'st') is distinct from (b->>'st') and a->>'st' is not null then
    pe := pe || (dl_en || ' you start at ' || private.min_label(a->>'st')); ps := ps || (dl_es || ' empieza a las ' || private.min_label(a->>'st'));
  end if;
  if array_length(pe, 1) is null then return; end if;
  en := case when pe[1] like '➔%' then '' else '📅 ' end || array_to_string(pe, ' · ');
  es := case when ps[1] like '➔%' then '' else '📅 ' end || array_to_string(ps, ' · ');
end $$;

create or replace function private.sched_flush() returns integer language plpgsql security definer set search_path to 'public' as $$
declare r record; m record; n int := 0; who text; nm text; tdy date := (now() at time zone 'America/New_York')::date;
begin
  delete from private.sched_dirty where day < tdy;
  if not private.sched_hours_open(now()) then return 0; end if;          -- N5: nothing at night; told when the day opens
  for r in select * from private.sched_dirty where touched < now() - interval '40 seconds' order by created loop
    begin
      select * into m from private.sched_compose(r.emp, r.day, r.before, not private.sched_hours_open(r.created));
      if m.en is not null then
        perform private.notify_now(r.emp, left(m.en, 400), left(m.es, 400), 'info', jsonb_build_object('tab', 'sched'), r.actor); n := n + 1;
        if m.lead_crew is not null then                                   -- N7: that crew's leader hears he is coming
          nm := coalesce(nullif(private.emp_row(r.emp)->>'name', ''), '');
          for who in select e.id from public.records e where e.coll='emps' and not e.deleted and e.data->>'crew' = m.lead_crew and coalesce(e.data->>'lead','') = 'true' loop
            perform private.notify_now(who, '👷 ' || nm || ' works with your crew ' || case when r.day = tdy then 'today' else private.day_label(r.day, 'en') end,
                                            '👷 ' || nm || ' trabaja con su cuadrilla ' || case when r.day = tdy then 'hoy' else private.day_label(r.day, 'es') end,
                                            'info', jsonb_build_object('tab', 'sched'), r.actor);
          end loop;
        end if;
      end if;
    exception when others then raise warning 'sched_flush % %: %', r.emp, r.day, sqlerrm; end;
    delete from private.sched_dirty where emp = r.emp and day = r.day;
  end loop;
  return n;
end $$;

-- N4: 15 minutes before an Until — where they go next
create or replace function private.sched_until_tick() returns integer language plpgsql security definer set search_path to 'public' as $$
declare loc timestamp := now() at time zone 'America/New_York'; tdy text := to_char(loc::date, 'YYYY-MM-DD');
        nm numeric := extract(hour from loc) * 60 + extract(minute from loc); r record; a jsonb; nx jsonb; who text; kk text; n int := 0; en text; es text; t text;
begin
  if not private.sched_hours_open(now()) then return 0; end if;
  for r in select id, data from public.records where coll = 'sched' and not deleted and split_part(id, '|', 2) = tdy loop
    for a in select x from jsonb_array_elements(case when jsonb_typeof(r.data->'assignments') = 'array' then r.data->'assignments' else '[]'::jsonb end) x loop
      if coalesce((a->>'until')::boolean, false) and public._num(a->>'end') is not null and public._num(a->>'end') - 15 <= nm and public._num(a->>'end') > nm then
        kk := r.id || '#' || coalesce(a->>'site','') || '@' || (a->>'end');
        if exists (select 1 from private.sched_until_sent s where s.k = kk) then continue; end if;
        insert into private.sched_until_sent (k) values (kk);
        select x into nx from jsonb_array_elements(r.data->'assignments') x where coalesce(x->>'site','') <> '' and public._num(x->>'start') >= public._num(a->>'end') - 1 and x->>'site' <> a->>'site'
          order by public._num(x->>'start') limit 1;
        t := private.min_label(a->>'end');
        if r.id ~ '^L:' then
          en := '⏰ At ' || t || case when nx is not null then ' move on to ' || private.short_site(nx->>'site') else ' go back to your crew' end;
          es := '⏰ A las ' || t || case when nx is not null then ' pase a ' || private.short_site(nx->>'site') else ' vuelva con su cuadrilla' end;
          perform private.notify_now(substr(split_part(r.id, '|', 1), 3), en, es, 'info', jsonb_build_object('tab', 'sched'), null); n := n + 1;
        elsif nx is not null then                                        -- the last job of the day has its own go-home reminders
          en := '⏰ At ' || t || ' move on to ' || private.short_site(nx->>'site'); es := '⏰ A las ' || t || ' pasen a ' || private.short_site(nx->>'site');
          for who in select x from private.expand_people(jsonb_build_array(split_part(r.id, '|', 1))) x loop
            if exists (select 1 from public.records l where l.coll = 'sched' and not l.deleted and l.id = 'L:' || who || '|' || tdy
                         and jsonb_typeof(l.data->'assignments') = 'array' and jsonb_array_length(l.data->'assignments') > 0) then continue; end if;
            perform private.notify_now(who, en, es, 'info', jsonb_build_object('tab', 'sched'), null); n := n + 1;
          end loop;
        end if;
      end if;
    end loop;
  end loop;
  delete from private.sched_until_sent where at < now() - interval '3 days';
  return n;
end $$;

-- hook 1: the schedule trigger hands every day / own-booking / own-hours change to sched_mark (the "every workday" rule keeps its message)
do $$ declare d0 text; d2 text; begin
  d0 := pg_get_functiondef('public.notify_assign()'::regprocedure);
  if position('private.sched_mark' in d0) = 0 then
    d2 := replace(d0, $a$    elsif new.coll = 'sched' then
      sig_o := private.sched_sig(o); sig_n := private.sched_sig(n);$a$,
    $b$    elsif new.coll = 'sched' then
      if new.id !~ '^ONG:' then perform private.sched_mark(new.id, o, n, actor); return null; end if;   -- Baruch 12/1: per-man messages (sql/sched_notify_1201.sql)
      sig_o := private.sched_sig(o); sig_n := private.sched_sig(n);$b$);
    if d2 = d0 then raise exception 'notify_assign anchor not found'; end if;
    execute d2;
  end if;
  -- hook 2: the every-minute flush also sends these and the Until heads-ups
  d0 := pg_get_functiondef('public.notify_flush()'::regprocedure);
  if position('private.sched_flush' in d0) = 0 then
    d2 := replace(d0, 'return n + private.list_flush();', 'return n + private.list_flush() + private.sched_flush() + private.sched_until_tick();');
    if d2 = d0 then raise exception 'notify_flush anchor not found'; end if;
    execute d2;
  end if;
end $$;
