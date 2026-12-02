-- Baruch 12/2 (STAGING ONLY so far): a man's own job can be "after <a crew job>" (assignment.after = that job's site).
-- The messages say it: "After 25 Edgebrook Ln you go to 43 Rockwood Ln" instead of "After this job you go to …".
do $$ declare d0 text; d2 text; begin
  d0 := pg_get_functiondef('private.plan_build(text,text,text,jsonb,jsonb,jsonb)'::regprocedure);
  if position('''after''' in d0) = 0 then
    d2 := replace(d0, $a$'own', true, 'with', nullif(x->>'with',''))$a$, $b$'own', true, 'with', nullif(x->>'with',''), 'after', nullif(x->>'after',''))$b$);
    if d2 = d0 then raise exception 'plan_build anchor 1 not found'; end if;
    d0 := d2;
    d2 := replace(d0, $a$coalesce(y->>'with','') || '~' || (y->>'own')$a$, $b$coalesce(y->>'with','') || coalesce('>' || (y->>'after'), '') || '~' || (y->>'own')$b$);
    if d2 = d0 then raise exception 'plan_build anchor 2 not found'; end if;
    execute d2;
  end if;
  d0 := pg_get_functiondef('private.sched_compose(text,date,jsonb,boolean)'::regprocedure);
  if position('''after''' in d0) = 0 then
    d2 := replace(d0, $a$      pe := pe || (dl_en || ': you go to ' || private.plan_item_label(y, 'en', true) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || (dl_es || ': va a ' || private.plan_item_label(y, 'es', true) || coalesce(' · ' || left(y->>'note_es', 80), ''));$a$,
    $b$      pe := pe || (dl_en || ': ' || coalesce('after ' || private.short_site(y->>'after') || ' ', '') || 'you go to ' || private.plan_item_label(y, 'en', true) || coalesce(' · ' || left(y->>'note_en', 80), ''));
      ps := ps || (dl_es || ': ' || coalesce('después de ' || private.short_site(y->>'after') || ' ', '') || 'va a ' || private.plan_item_label(y, 'es', true) || coalesce(' · ' || left(y->>'note_es', 80), ''));$b$);
    if d2 = d0 then raise exception 'sched_compose anchor 1 not found'; end if;
    d0 := d2;
    d2 := replace(d0, $a$      pe := pe || ('After this job you go to ' || $a$, $b$      pe := pe || (coalesce('After ' || private.short_site(y->>'after'), 'After this job') || ' you go to ' || $b$);
    if d2 = d0 then raise exception 'sched_compose anchor 2 not found'; end if;
    d0 := d2;
    d2 := replace(d0, $a$      ps := ps || ('Después de este trabajo va a ' || $a$, $b$      ps := ps || (coalesce('Después de ' || private.short_site(y->>'after'), 'Después de este trabajo') || ' va a ' || $b$);
    if d2 = d0 then raise exception 'sched_compose anchor 3 not found'; end if;
    execute d2;
  end if;
end $$;
