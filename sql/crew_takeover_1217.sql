-- Baruch 12/17 (22 E Concord Dr, crew 4, 6:05 PM): a crew job added for NOW must take over for every man of the crew,
-- also for a man who had his own booking for the day. The app (staging p26.js) now ends the men's own jobs at the crew
-- job's start with an Until. Here: an own job whose Until has already come is over — it does not keep the man "away"
-- from his crew (so the crew's "➔ Vayan ahora a ..." message is sent), and no message is made about it. His own job set for a
-- LATER time (not started yet) does not keep him away either — until then he is with the crew.
-- STAGING ONLY (rkkxykdkjgdsgkujanau). Live's sched_compose is an older body (crew list compare incl. start): port the
-- two marked changes onto live's own body when this goes live.
CREATE OR REPLACE FUNCTION private.sched_compose(p_emp text, p_day date, b jsonb, p_held boolean, OUT en text, OUT es text, OUT lead_crew text)
 RETURNS record
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a jsonb := private.plan_now(p_emp, p_day::text); tdy date := (now() at time zone 'America/New_York')::date; ist boolean := p_day = tdy;
        loc timestamp := now() at time zone 'America/New_York'; nm numeric := extract(hour from loc) * 60 + extract(minute from loc);
        day0 bigint := (extract(epoch from (p_day::timestamp at time zone 'America/New_York')) * 1000)::bigint;
        dl_en text; dl_es text; cur text; done text[]; pe text[] := '{}'; ps text[] := '{}';
        y jsonb; yb jsonb; ob jsonb; oa jsonb; cb jsonb; ca jsonb; rb jsonb; ra jsonb; nxa jsonb; nxb jsonb; curit jsonb;
        away boolean := false; digest boolean := false; lst_en text; lst_es text; cname text;
begin
  en := null; es := null; lead_crew := null;
  if coalesce(b->>'sig','') = coalesce(a->>'sig','') then return; end if;
  dl_en := case when ist then 'Today' else private.day_label(p_day, 'en') end;
  dl_es := case when ist then 'Hoy' else private.day_label(p_day, 'es') end;
  if ist then
    select p.data->>'site' into cur from public.records p where p.coll='punches' and not p.deleted and p.data->>'who' = p_emp
      and coalesce(p.data->>'out','') = '' and public._num(p.data->>'in') >= day0 order by public._num(p.data->>'in') desc limit 1;
    select coalesce(array_agg(distinct p.data->>'site') filter (where coalesce(p.data->>'site','') <> ''), '{}') into done from public.records p where p.coll='punches' and not p.deleted
      and p.data->>'who' = p_emp and coalesce(p.data->>'out','') <> '' and public._num(p.data->>'in') >= day0 and p.data->>'site' is distinct from cur;
  end if;
  done := coalesce(done, '{}');
  select coalesce(jsonb_agg(x order by ord) filter (where (x->>'own')::boolean), '[]'::jsonb), coalesce(jsonb_agg(x order by ord) filter (where not (x->>'own')::boolean), '[]'::jsonb)
    into ob, cb from jsonb_array_elements(coalesce(b->'items','[]'::jsonb)) with ordinality t(x, ord);
  select coalesce(jsonb_agg(x order by ord) filter (where (x->>'own')::boolean), '[]'::jsonb), coalesce(jsonb_agg(x order by ord) filter (where not (x->>'own')::boolean), '[]'::jsonb)
    into oa, ca from jsonb_array_elements(coalesce(a->'items','[]'::jsonb)) with ordinality t(x, ord);

  for y in select x from jsonb_array_elements(oa) x loop
    yb := null;
    -- Baruch 12/17 (22 E Concord, crew 4): his own job whose Until has come (the crew's job took over now) is over — nothing to tell about it
    if ist and public._num(y->>'until') is not null and public._num(y->>'until') <= nm + 1 then continue; end if;
    select x into yb from jsonb_array_elements(ob) x where x->>'site' = y->>'site' and coalesce(x->>'with','') = coalesce(y->>'with','') limit 1;
    if yb is not null and coalesce(yb->>'until','') = coalesce(y->>'until','') and coalesce(yb->>'note','') = coalesce(y->>'note','')
       and (yb->>'timed') = (y->>'timed') and (yb->>'seq') = (y->>'seq') and (not (y->>'timed')::boolean or yb->>'start' = y->>'start') then continue; end if;
    if y->>'with' is not null then
      cname := private.crew_name(y->>'with');
      pe := pe || (dl_en || ' you work with ' || cname || ' — ' || case when ist then 'now at ' else '' end || private.short_site(y->>'site') || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || (dl_es || ' trabaja con ' || cname || ' — ' || case when ist then 'ahora en ' else '' end || private.short_site(y->>'site') || coalesce(' · ' || left(y->>'note_es', 80), ''));
      if yb is null then lead_crew := y->>'with'; end if;
    elsif not ist or p_held then
      pe := pe || (dl_en || ': ' || coalesce('after ' || private.short_site(y->>'after') || ' ', '') || 'you go to ' || private.plan_item_label(y, 'en', true) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || (dl_es || ': ' || coalesce('después de ' || private.short_site(y->>'after') || ' ', '') || 'va a ' || private.plan_item_label(y, 'es', true) || coalesce(' · ' || left(y->>'note_es', 80), ''));
    elsif (y->>'timed')::boolean and (y->>'start')::numeric > nm + 2 then
      pe := pe || ('At ' || private.min_label(y->>'start') || ' you go to ' || private.plan_item_label(y, 'en', false) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || ('A las ' || private.min_label(y->>'start') || ' va a ' || private.plan_item_label(y, 'es', false) || coalesce(' · ' || left(y->>'note_es', 80), ''));
    elsif (y->>'seq')::boolean then
      pe := pe || (coalesce('After ' || private.short_site(y->>'after'), 'After this job') || ' you go to ' || private.plan_item_label(y, 'en', false) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || (coalesce('Después de ' || private.short_site(y->>'after'), 'Después de este trabajo') || ' va a ' || private.plan_item_label(y, 'es', false) || coalesce(' · ' || left(y->>'note_es', 80), ''));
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

  -- he is away from his crew only while one of his own jobs is on: not done, its Until has not come yet, and not a job set for a later time
  away := ist and exists (select 1 from jsonb_array_elements(oa) x where not (x->>'site' = any(done))
                            and not (public._num(x->>'until') is not null and public._num(x->>'until') <= nm + 1)
                            and not (coalesce((x->>'timed')::boolean, false) and public._num(x->>'start') > nm + 1));
  if not away
     and (select coalesce(string_agg((x - 'start')::text || case when (x->>'timed')::boolean then x->>'start' else '' end, ','), '') from jsonb_array_elements(cb) x)
         is distinct from (select coalesce(string_agg((x - 'start')::text || case when (x->>'timed')::boolean then x->>'start' else '' end, ','), '') from jsonb_array_elements(ca) x) then
    if jsonb_array_length(ca) = 0 then
      pe := pe || (dl_en || ': no job booked for your crew'); ps := ps || (dl_es || ': no hay trabajo para tu cuadrilla');
    elsif not ist or p_held then
      select string_agg(private.plan_item_label(x, 'en', true), ', then ' order by ord), string_agg(private.plan_item_label(x, 'es', true), ', luego ' order by ord)
        into lst_en, lst_es from jsonb_array_elements(ca) with ordinality t(x, ord) where ord <= 5 and not (ist and x->>'site' = any(done));
      if lst_en is not null then
        pe := pe || (dl_en || ': ' || lst_en || ' · till ' || private.min_label(a->>'en')); ps := ps || (dl_es || ': ' || lst_es || ' · hasta las ' || private.min_label(a->>'en')); digest := true;
      end if;
    else
      select coalesce(jsonb_agg(x order by ord), '[]'::jsonb) into ra from jsonb_array_elements(ca) with ordinality t(x, ord) where not (x->>'site' = any(done)) and x->>'site' is distinct from cur;
      select coalesce(jsonb_agg(x order by ord), '[]'::jsonb) into rb from jsonb_array_elements(cb) with ordinality t(x, ord) where not (x->>'site' = any(done)) and x->>'site' is distinct from cur;
      curit := null;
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
        for y in select x from jsonb_array_elements(ra) x where (x->>'timed')::boolean
                   and not exists (select 1 from jsonb_array_elements(rb) z where z->>'site' = x->>'site' and (z->>'timed')::boolean and z->>'start' = x->>'start') loop
          pe := pe || ('At ' || private.min_label(y->>'start') || ': ' || private.plan_item_label(y, 'en', false));
          ps := ps || ('A las ' || private.min_label(y->>'start') || ': ' || private.plan_item_label(y, 'es', false));
        end loop;
      end if;
    end if;
  end if;

  if not digest and (a->>'en') is distinct from (b->>'en') then
    pe := pe || (dl_en || ' you go home at ' || private.min_label(a->>'en')); ps := ps || (dl_es || ' se va a casa a las ' || private.min_label(a->>'en'));
  end if;
  if (a->>'st') is distinct from (b->>'st') and a->>'st' is not null then
    pe := pe || (dl_en || ' you start at ' || private.min_label(a->>'st')); ps := ps || (dl_es || ' empieza a las ' || private.min_label(a->>'st'));
  end if;
  if array_length(pe, 1) is null then return; end if;
  en := case when pe[1] like '➔%' then '' else '📅 ' end || array_to_string(pe, ' · ');
  es := case when ps[1] like '➔%' then '' else '📅 ' end || array_to_string(ps, ' · ');
end $function$;
