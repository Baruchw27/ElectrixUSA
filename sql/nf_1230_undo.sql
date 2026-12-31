-- nf_1230_undo.sql      NOT APPLIED — removes everything sql/nf_1230.sql added. Safe to run twice.
-- After this: no kind / off is written on new inbox rows, every row sends its pop-up again, nobody's switches are read.
-- Rows already marked stay as they are (data.nk, data.off are simply ignored by the server; an app that still has
-- p35.js keeps hiding rows with off = true — to show them again run the last statement, which is left commented).

-- 1. triggers
drop trigger if exists records_nf_kind on public.records;
drop trigger if exists records_guard_nfset on public.records;

-- 2. on_record_change back to the definition it had before (live, read 12/30)
CREATE OR REPLACE FUNCTION public.on_record_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare base text; secret text;
begin
  if new.deleted or new.coll not in ('inbox','sites') then return new; end if;
  if new.coll = 'inbox' and tg_op <> 'INSERT' then return new; end if;
  if new.coll = 'sites' and (tg_op <> 'UPDATE' or coalesce(new.data->>'stage','') = coalesce(old.data->>'stage','') or coalesce(new.data->>'trello','') = '') then return new; end if;
  select v into base from public.server_config where k = 'functions_url';
  select v into secret from public.server_config where k = 'secret';
  if base is null or secret is null then return new; end if;
  if new.coll = 'inbox' then
    perform net.http_post(url := base || '/notify',
      body := jsonb_build_object('to', new.data->>'to', 'msg', new.data->>'msg', 'id', new.id,
                                 'ts', case when (new.data->>'ts') ~ '^[0-9]+$' then (new.data->>'ts')::bigint end),
      headers := jsonb_build_object('Content-Type','application/json','x-push-secret', secret));
  else
    perform net.http_post(url := base || '/trello',
      body := jsonb_build_object('card', new.data->>'trello', 'stage', new.data->>'stage', 'phase', new.data->>'phase'),
      headers := jsonb_build_object('Content-Type','application/json','x-push-secret', secret));
  end if;
  return new;
end $function$;

-- 3. can_see2: take the two nfset edits out of this database's own current definition
do $nf_unsee$
declare def text; d2 text;
begin
  def := pg_get_functiondef('public.can_see2(text,jsonb,jsonb)'::regprocedure);
  if def not like '%''nfset''%' then raise notice 'can_see2 has no nfset rule'; return; end if;
  d2 := regexp_replace(def, '[ \t]*when c = ''nfset'' then [^\n]*\n', '');
  d2 := replace(d2, ',''nfset'')', ')');
  if d2 like '%''nfset''%' then raise exception 'can_see2: could not take the nfset rule out — nothing changed'; end if;
  execute d2;
end $nf_unsee$;

-- 4. functions and the registry
drop function if exists public.nf_my_counts();
drop function if exists private.nf_unmatched(integer);
drop function if exists public.guard_nfset();
drop function if exists private.nf_stamp();
drop function if exists private.nf_kind(text, text, jsonb);
drop function if exists private.nf_kind_cfg(jsonb, text, text, jsonb);
drop function if exists private.nf_cfg();
delete from public.server_config where k = 'nf_kinds';

-- 5. NOT run by itself (it rewrites rows; the database is on a small plan — do it only if wanted, and in small pieces):
-- update public.records set data = data - 'off' where coll = 'inbox' and data->'off' = 'true'::jsonb;
-- People's switches stay in coll 'nfset' (harmless). To remove them: update public.records set deleted = true where coll = 'nfset';
