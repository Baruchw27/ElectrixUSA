-- Dec 17 2026 (Baruch approved): a punch with no job (empty site) put NULL into the "done" list in
-- private.sched_compose, and `site = any(done)` then returned NULL, so that man got no "go now"
-- schedule messages for the rest of the day (Melvin, Dec 17). Ignore no-job punches in that list.
do $$ declare d text := pg_get_functiondef('private.sched_compose'::regproc);
  a text := 'coalesce(array_agg(distinct p.data->>''site''), ''{}'')';
  b text := 'coalesce(array_agg(distinct p.data->>''site'') filter (where coalesce(p.data->>''site'','''') <> ''''), ''{}'')';
begin if (length(d)-length(replace(d,a,'')))/length(a) <> 1 then raise exception 'pattern not found once'; end if; execute replace(d,a,b); end $$;
