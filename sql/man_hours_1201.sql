-- Baruch 12/1 (STAGING ONLY so far): hours for only some of the men (Schedule card → tap the hours → pick men). Kept beside the
-- crew's day in sched record 'H:<day>:<crew>' = {men:{<emp>:{st,en}}}. That man's own go-home time / early start wins over the crew's.
do $$ declare d0 text; d2 text; begin
  d0 := pg_get_functiondef('private.man_sched_end(text,text,text)'::regprocedure);
  if position('''H:''' in d0) = 0 then
    d2 := replace(d0, $a$  select coalesce(
    (select max((a->>'end')::numeric)::int from public.records l,$a$,
    $b$  select coalesce(
    (select (h.data->'men'->p_emp->>'en')::int from public.records h where coalesce(p_crew,'') <> '' and h.coll='sched' and not h.deleted and h.id = 'H:' || p_day || ':' || p_crew and h.data->'men'->p_emp->>'en' ~ '^[0-9]+$'),
    (select max((a->>'end')::numeric)::int from public.records l,$b$);
    if d2 = d0 then raise exception 'man_sched_end anchor not found'; end if;
    execute d2;
  end if;
  d0 := pg_get_functiondef('private.man_sched_start(text,text,text)'::regprocedure);
  if position('''H:''' in d0) = 0 then
    d2 := replace(d0, $a$  select least(480, coalesce(
    (select min((a->>'start')::numeric)::int from public.records l,$a$,
    $b$  select least(480, coalesce(
    (select (h.data->'men'->p_emp->>'st')::int from public.records h where coalesce(p_crew,'') <> '' and h.coll='sched' and not h.deleted and h.id = 'H:' || p_day || ':' || p_crew and h.data->'men'->p_emp->>'st' ~ '^[0-9]+$'),
    (select min((a->>'start')::numeric)::int from public.records l,$b$);
    if d2 = d0 then raise exception 'man_sched_start anchor not found'; end if;
    execute d2;
  end if;
end $$;
