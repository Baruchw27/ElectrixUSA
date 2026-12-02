-- Baruch 12/1 (STAGING ONLY so far) — the automatic clock follows the new crew card.
-- The clock already switches a man the moment his phone sees him at ANY job on his day (private.on_sched looks at the whole
-- list, not at times), so "move on by arrival" needs no times. Three gaps are closed here:
--  1. on_sched: a man who works "with crew N" for the day is on schedule at every job on THAT crew's list.
--  2. man_sched_site (the job named in the morning "Time to punch in — you are scheduled at …"): the first job of his day in
--     order — his own booking only if it really is first (a job for Later / At a time no longer replaces the crew's first job).
--  3. man_sched_end + the "Time to go" reminder: an EMPTY own-booking record (left behind after he came back to the crew)
--     no longer counts as "he has his own bookings", so the crew's go-home time applies to him again.
create or replace function private.on_sched(p_who text, p_site text, p_day text) returns boolean language sql stable security definer set search_path to 'public' as $function$
  select p_site is not null and (
    exists (select 1 from records l, jsonb_array_elements(case when jsonb_typeof(l.data->'assignments')='array' then l.data->'assignments' else '[]'::jsonb end) a
            where l.coll='sched' and not l.deleted and l.id = 'L:' || p_who || '|' || p_day and a->>'site' = p_site)
    or exists (select 1 from records e, records c, jsonb_array_elements(case when jsonb_typeof(c.data->'assignments')='array' then c.data->'assignments' else '[]'::jsonb end) a
            where e.coll='emps' and e.id = p_who and c.coll='sched' and not c.deleted and c.id = (e.data->>'crew') || '|' || p_day and a->>'site' = p_site)
    or exists (select 1 from records l, jsonb_array_elements(case when jsonb_typeof(l.data->'assignments')='array' then l.data->'assignments' else '[]'::jsonb end) w,
                              records c, jsonb_array_elements(case when jsonb_typeof(c.data->'assignments')='array' then c.data->'assignments' else '[]'::jsonb end) a
            where l.coll='sched' and not l.deleted and l.id = 'L:' || p_who || '|' || p_day and coalesce(w->>'with','') <> ''
              and c.coll='sched' and not c.deleted and c.id = (w->>'with') || '|' || p_day and a->>'site' = p_site)
    or private.man_sched_site(p_who, (select data->>'crew' from records where coll='emps' and id = p_who), p_day) = p_site) $function$;

do $$ declare d0 text; d2 text; begin
  d0 := pg_get_functiondef('private.man_sched_site(text,text,text)'::regprocedure);
  if position('plan_now' in d0) = 0 then
    d2 := replace(d0, $a$  select coalesce(
    (select a->>'site' from public.records l,$a$, $b$  select coalesce(
    (select y->>'site' from jsonb_array_elements(private.plan_now(p_emp, p_day)->'items') with ordinality t(y, ord)
      where exists (select 1 from public.records l where l.coll='sched' and not l.deleted and l.id = 'L:' || p_emp || '|' || p_day
                      and jsonb_typeof(l.data->'assignments') = 'array' and jsonb_array_length(l.data->'assignments') > 0)
      order by ord limit 1),
    (select a->>'site' from public.records l,$b$);
    if d2 = d0 then raise exception 'man_sched_site anchor not found'; end if;
    execute d2;
  end if;
  d0 := pg_get_functiondef('private.man_sched_end(text,text,text)'::regprocedure);
  if position('jsonb_array_length(l.data->''assignments'') > 0' in d0) = 0 then
    d2 := replace(d0, $a$and not exists (select 1 from public.records l where l.coll='sched' and not l.deleted and l.id = 'L:' || p_emp || '|' || p_day)$a$,
                      $b$and not exists (select 1 from public.records l where l.coll='sched' and not l.deleted and l.id = 'L:' || p_emp || '|' || p_day and jsonb_typeof(l.data->'assignments') = 'array' and jsonb_array_length(l.data->'assignments') > 0)$b$);
    if d2 = d0 then raise exception 'man_sched_end anchor not found'; end if;
    execute d2;
  end if;
  d0 := pg_get_functiondef('private.sched_goto_tick()'::regprocedure);
  if position('jsonb_array_length(l.data->''assignments'') > 0' in d0) = 0 then
    d2 := replace(d0, $a$l.id = 'L:' || who || '|' || tdy) then continue; end if;$a$,
                      $b$l.id = 'L:' || who || '|' || tdy and jsonb_typeof(l.data->'assignments') = 'array' and jsonb_array_length(l.data->'assignments') > 0) then continue; end if;$b$);
    if d2 = d0 then raise exception 'sched_goto_tick anchor not found'; end if;
    execute d2;
  end if;
end $$;
