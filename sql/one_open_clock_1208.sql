-- ONE CLOCK PER MAN (Baruch 12/8, after Pato Co u10 had two clocks running 3:38 PM – 7:22 PM and ~4 hours counted twice).
--
-- What went wrong: a man's phone and the server (tracker) each kept their own chain of punches. The punch guard
-- (public.guard_punch) checks WHO may write and WHEN (late entry), but never looked at the man's other punches, and it
-- does not run at all for the server's own writes — so nothing stopped a second open clock.
--
-- The rule now (Baruch 12/8 11 PM: "if the phone has the correct ones and the tracker didn't … the phone is the right one"):
--   one clock per man, built by MERGING the two views. Not "the server always wins".
--   1. Never lose worked time: what is kept covers everything either side said (earliest start, latest end).
--   2. Both say the SAME job for a stretch (overlapping / within 2 minutes) → one punch. No flag.
--   3. They say DIFFERENT jobs for the same stretch → the stronger evidence gets the stretch:
--        a. a punch the man made himself on his phone (no `auto`) beats an automatic one (`auto`: 'phone' / 'back');
--           the tail of a punch that an automatic switch closed counts as automatic too;
--        b. two automatic ones → the job the tracker readings (private.ot_reads) put him INSIDE during that stretch;
--        c. still unclear → the one that was saved first stays.
--      A later punch that starts while an earlier clock is still OPEN is a normal switch: the earlier clock ends there.
--   4. Nothing is thrown away silently: the kept punch's `hist` gets a line with both versions; the incoming copy of a
--      duplicate stays in the table as a removed row (`deleted`, `dupOf`, `dupWhy`) and in records_history. When the two
--      sides disagreed on the JOB for more than 10 minutes in one day the kept punch gets `jobCheck` → Payroll › To fix.
--   5. Only today's clocks are ever changed: a punch that started more than 20 hours ago, or before this pay week's
--      Sunday, is never modified — the incoming punch is fitted around it instead.
--   Owner / Payroll edits (a reason is required by guard_punch) are left alone — they may be fixing things.
--   Fingercheck imports (src = 'fingercheck') are never looked at and never changed.
--
-- Runs AFTER records_ab_punch_minute and records_guard_punch (trigger names fire in alphabetical order), so times are
-- whole minutes and late entries are already marked `pending`. SECURITY DEFINER: its own corrections to the man's other
-- punches are server writes (updated_by 'server'), not the phone's.
--
-- Applied to STAGING 12/8. NOT applied to live.
-- Rollback: drop trigger records_guard_punch_one on public.records; drop trigger records_ac_punch_dup on public.records;

create or replace function private.oc_live(d jsonb) returns boolean language sql immutable set search_path to 'public' as $$
  select jsonb_typeof(d) = 'object' and coalesce(jsonb_typeof(d->'voided'), 'null') in ('null', 'false')
     and coalesce(d->>'rejected', '') <> 'true' and coalesce(d->>'src', '') <> 'fingercheck'
     and public._num(d->>'in') is not null and coalesce(d->>'who', '') <> '' $$;

-- which job a punch is at: the job id, or the typed name of a "job not in the app"
create or replace function private.oc_key(d jsonb, pid text) returns text language sql immutable set search_path to 'public' as $$
  select coalesce(nullif(d->>'site', ''), 'nj:' || coalesce(nullif(lower(trim(d->'newJob'->>'text')), ''), '#' || pid)) $$;

-- how many good tracker readings put him INSIDE this job's fence between two times (evidence for rule 3b)
create or replace function private.oc_reads(p_who text, p_site text, p_from bigint, p_to bigint) returns int
language sql stable security definer set search_path to 'public' as $$
  select count(*)::int from private.ot_reads r
   where r.who = p_who and r.at >= to_timestamp(p_from / 1000.0) - interval '5 minutes' and r.at <= to_timestamp(p_to / 1000.0) + interval '5 minutes'
     and coalesce(r.acc, 9999) <= 150
     and ((r.open_site = p_site and r.open_m <= coalesce(r.open_fence, 100) + least(coalesce(r.acc, 0), 150))
       or (r.near_site = p_site and r.near_m <= greatest(100, coalesce((select public._num(s.data->>'rad') * 0.3048 from public.records s
              where s.coll = 'sites' and s.id = p_site), 100)) + least(coalesce(r.acc, 0), 150))) $$;
revoke all on function private.oc_reads(text, text, bigint, bigint) from public, anon, authenticated;

-- the trigger's own correction of another punch of the same man (never re-checked by the trigger itself)
create or replace function private.oc_fix(p_id text, p_set jsonb, p_unset text[], p_hist jsonb) returns void
language plpgsql security definer set search_path to 'public' as $$
declare h jsonb;
begin
  select case when jsonb_typeof(data->'hist') = 'array' then data->'hist' else '[]'::jsonb end into h
    from public.records where coll = 'punches' and id = p_id for update;
  if not found then return; end if;
  -- a retried save must not write the same line twice
  if p_hist is not null and not exists (select 1 from jsonb_array_elements(h) x
        where x->>'act' = p_hist->>'act' and x->>'other' is not distinct from p_hist->>'other') then
    h := h || jsonb_build_array(p_hist);
  end if;
  perform set_config('ex.one_clock', 'off', true);
  update public.records set data = ((data - coalesce(p_unset, '{}'::text[])) || coalesce(p_set, '{}'::jsonb)) || jsonb_build_object('hist', h),
         updated_by = 'server', updated_at = now()
   where coll = 'punches' and id = p_id;
  perform set_config('ex.one_clock', '', true);
end $$;
revoke all on function private.oc_fix(text, jsonb, text[], jsonb) from public, anon, authenticated;

create or replace function private.punch_one_clock() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare
  TOL constant bigint := 120000;            -- 2 minutes: same job this close together is one punch
  WIN constant bigint := 20 * 3600000;      -- "today": clocks that started in the last 20 hours
  FLAG_MIN constant numeric := 10;          -- disagreement on the job, minutes per day, before Payroll is asked
  n jsonb := new.data; n0 jsonb := new.data; o jsonb; who text; me jsonb := '{}'::jsonb; office boolean := false; byapp boolean := false;
  nowms bigint := (extract(epoch from now()) * 1000)::bigint; wk0 bigint; lim bigint;
  a bigint; b bigint; a0 bigint; b0 bigint; J text; nman boolean; npend boolean; nseen bigint; fN bigint;
  e record; es bigint; et bigint; eman boolean; emod boolean; same boolean; w text; lo bigint; hi bigint;
  dis bigint := 0; touched boolean := false; nh jsonb := '[]'::jsonb; dup_id text; dup_why text; last_id text; src text;
  x bigint; y bigint; day text; tot numeric; oth jsonb; rn int; re int; i int;
begin
  if jsonb_typeof(n) <> 'object' or new.deleted then return new; end if;
  if coalesce(current_setting('ex.one_clock', true), '') = 'off' then return new; end if;
  if coalesce(n->>'src', '') = 'fingercheck' then return new; end if;
  o := case when tg_op = 'UPDATE' and jsonb_typeof(old.data) = 'object' then old.data end;
  -- test hook: a fixed "now" — only for a direct database session (the app's connection is never session user postgres)
  if session_user = 'postgres' and coalesce(current_setting('ex.oc_now', true), '') ~ '^[0-9]+$' then nowms := current_setting('ex.oc_now', true)::bigint; end if;
  if auth.uid() is not null and coalesce(auth.role(), '') = 'authenticated' then
    me := public.my_emp_data(); byapp := true;
    office := me->>'role' = 'owner' or (me->>'role' = 'office' and me->>'title' = 'Payroll');
  end if;
  src := case when byapp then 'phone' else 'server' end;

  -- a duplicate that was merged away stays removed when the phone sends it again (only the office can bring it back)
  if tg_op = 'UPDATE' and old.deleted and o ? 'dupOf' and not office then
    new.data := o; new.deleted := true; return new;
  end if;

  who := n->>'who'; a := public._num(n->>'in')::bigint; b := public._num(n->>'out')::bigint;
  if coalesce(who, '') = '' or a is null or not private.oc_live(n) then return new; end if;
  if b is not null and b < a then return new; end if;
  wk0 := (extract(epoch from (date_trunc('week', (to_timestamp(nowms / 1000.0) at time zone 'America/New_York') + interval '1 day') - interval '1 day')
            at time zone 'America/New_York') * 1000)::bigint;                 -- Sunday 00:00 New York of this pay week
  lim := greatest(nowms - WIN, wk0);                                          -- nothing that started before this is ever changed

  -- ───────── (c) a change to a punch that already exists ─────────
  if tg_op = 'UPDATE' and not old.deleted then
    if office then return new; end if;                                        -- owner / Payroll edit (reason required by guard_punch)
    a0 := public._num(o->>'in')::bigint; b0 := public._num(o->>'out')::bigint;
    if a is not distinct from a0 and b is not distinct from b0 then return new; end if;
    if not private.oc_live(o) then return new; end if;
    perform pg_advisory_xact_lock(hashtextextended('punch1:' || who, 0));
    if a < a0 then                                                            -- start moved earlier: not into another clock
      select max(public._num(r.data->>'out'))::bigint into x from public.records r
       where r.coll = 'punches' and not r.deleted and r.id <> new.id and r.data->>'who' = who and private.oc_live(r.data)
         and public._num(r.data->>'in') >= a - WIN and public._num(r.data->>'in') < a0
         and public._num(r.data->>'out') > a and public._num(r.data->>'out') <= a0;
      if x is not null then a := x; end if;
    end if;
    if b is distinct from b0 then                                             -- closing, re-opening or a longer end: not over a later clock
      select min(public._num(r.data->>'in'))::bigint into x from public.records r
       where r.coll = 'punches' and not r.deleted and r.id <> new.id and r.data->>'who' = who and private.oc_live(r.data)
         and public._num(r.data->>'in') > a and public._num(r.data->>'in') < a + 2 * WIN
         and (b is null or public._num(r.data->>'in') < b);
      if x is not null then b := case when b0 is not null and b0 <= x then b0 else x end; end if;
    end if;
    if a is distinct from public._num(n->>'in')::bigint or b is distinct from public._num(n->>'out')::bigint then
      n := n || jsonb_build_object('in', a, 'out', b, 'ocAdj', jsonb_build_object('at', nowms, 'in0', n->'in', 'out0', n->'out', 'why', 'overlap'));
      n := jsonb_set(n, '{hist}', (case when jsonb_typeof(n->'hist') = 'array' then n->'hist' else '[]'::jsonb end)
             || jsonb_build_array(jsonb_build_object('act', 'trimmed', 'by', 'server', 'at', nowms, 'src', src,
                  'from', jsonb_build_object('in', n0->'in', 'out', n0->'out'), 'to', jsonb_build_object('in', a, 'out', b),
                  'why', 'would have overlapped another clock of his')));
      new.data := n;
    end if;
    return new;
  end if;

  -- ───────── (a)(b) a NEW punch (insert, or a removed one coming back) ─────────
  if office and (who is distinct from me->>'id' or tg_op = 'UPDATE') then return new; end if;   -- the office adding / restoring hours
  perform pg_advisory_xact_lock(hashtextextended('punch1:' || who, 0));      -- phone and server in the same second: one at a time
  a0 := a; b0 := b; J := private.oc_key(n, new.id);
  nman := n->>'auto' is null and not n ? 'backFrom';
  npend := coalesce(n->'pending' = 'true'::jsonb, false);
  nseen := case when public._num(n->>'seen') is not null then least(public._num(n->>'seen')::bigint, nowms) end;

  <<others>>
  for e in
    select r.id, r.data d, public._num(r.data->>'in')::bigint s, public._num(r.data->>'out')::bigint t
      from public.records r
     where r.coll = 'punches' and not r.deleted and r.id <> new.id
       and public._num(r.data->>'in') >= a0 - WIN and public._num(r.data->>'in') <= coalesce(b0, greatest(a0, nowms)) + WIN
       and r.data->>'who' = who and private.oc_live(r.data)
       and not (public._num(r.data->>'out') is null and public._num(r.data->>'in') < nowms - WIN)   -- a forgotten open clock from another day
     order by 3, r.id
  loop
    es := e.s; et := e.t;
    if b is not null and b - a < 60000 and touched then exit others; end if;                -- nothing of the new punch is left
    if (et is not null and et <= a) or (b is not null and es >= b) then continue; end if;   -- they do not meet
    if et is not null and et <= es then continue; end if;                                    -- an empty punch
    same := private.oc_key(e.d, e.id) = J;
    eman := e.d->>'auto' is null and not e.d ? 'backFrom';
    emod := es >= lim;
    last_id := e.id;

    if same then
      -- (a) the same job
      if a >= es - TOL and (et is null or (b is not null and b <= et + TOL)) then
        -- the new punch is inside the one we have: a duplicate. His own punch-out on it closes the running clock.
        if et is null and b is not null and b > es and nman and emod then
          perform private.oc_fix(e.id, jsonb_build_object('out', b) || case when n ? 'check' then jsonb_build_object('check', n->'check') else '{}'::jsonb end
                    || jsonb_build_object('outBy', 'dup'), array['away','awayBy'],
                  jsonb_build_object('act', 'closed', 'by', 'server', 'at', nowms, 'other', new.id, 'to', jsonb_build_object('in', es, 'out', b),
                    'why', 'his own punch-out came on a duplicate of this clock (from his ' || src || ')'));
        end if;
        dup_id := e.id; dup_why := 'same job, same time'; exit others;
      end if;
      touched := true;
      if a >= es then                       -- starts inside it and runs on: the rest continues after it
        a := et;
      elsif emod and npend = coalesce(e.d->'pending' = 'true'::jsonb, false) then
        -- starts earlier: the punch we have now starts there (earliest start stays)
        perform private.oc_fix(e.id, jsonb_build_object('in', a), null,
                jsonb_build_object('act', 'merged', 'by', 'server', 'at', nowms, 'other', new.id, 'from', jsonb_build_object('in', es, 'out', et),
                  'to', jsonb_build_object('in', a, 'out', et), 'dup', jsonb_build_object('in', a0, 'out', b0, 'by', src),
                  'why', 'merged a duplicate from his ' || src || ' (earlier start kept)'));
        if et is null or (b is not null and b <= et + TOL) then dup_id := e.id; dup_why := 'same job, merged (earlier start kept)'; exit others; end if;
        a := et;
      else
        b := es;                            -- cannot be joined (waiting for approval / not today): it keeps the part before
      end if;
      continue;
    end if;

    -- (b) a different job
    if et is null and a > es then
      -- starts while the earlier clock is still running: a switch — the earlier clock ends where this one starts
      if emod then
        -- one side is his own tap, the other automatic, and the earlier clock was still SEEN at its job after this one
        -- started: the two disagreed on the job for that long (counted for Payroll's check; the switch itself stands)
        x := least(coalesce(public._num(e.d->>'seen')::bigint, 0), coalesce(b, nowms));
        if x > a and nman <> eman then dis := dis + (x - a); oth := jsonb_build_object('id', e.id, 'site', e.d->'site', 'in', es, 'out', a, 'auto', e.d->'auto'); end if;
        perform private.oc_fix(e.id, jsonb_build_object('out', a, 'outBy', 'switch'), array['away','awayBy'],
                jsonb_build_object('act', 'closed', 'by', 'server', 'at', nowms, 'other', new.id, 'to', jsonb_build_object('in', es, 'out', a),
                  'why', 'switched to another job (' || src || ')'));
      end if;
      continue;
    end if;
    -- how far the new punch really vouches for its job: to its end; an open one the man made himself, to the last time
    -- his phone saw him there; an open automatic one only to its start (whatever starts later takes over)
    fN := case when b is not null then b when nman then greatest(a, coalesce(nseen, a)) else a end;
    if fN <= es then b := es; touched := true; continue; end if;       -- the later punch simply takes over (no disagreement)
    touched := true;
    lo := greatest(a, es);
    hi := case when a > es then least(coalesce(b, et), et) else least(fN, coalesce(et, fN)) end;   -- a start inside the other: its whole tail is in question
    -- who gets [lo, hi)?
    if nman and (not eman or (a > es and et is not null and (e.d ? 'switchedBy' or e.d ? 'autoClosed' or e.d ? 'autoOut' or e.d->>'outBy' = 'switch'
           or exists (select 1 from public.records q where q.coll = 'punches' and not q.deleted and q.id <> e.id and q.id <> new.id
                        and q.data->>'who' = who and q.data->>'auto' is not null and public._num(q.data->>'in') = et)))) then
      w := 'N';                                                        -- 3a: his own tap beats an automatic punch / automatic end
    elsif eman and not nman then w := 'E';                             -- 3a
    elsif not eman and not nman then                                   -- 3b: tracker readings inside the fence
      rn := private.oc_reads(who, n->>'site', lo, hi); re := private.oc_reads(who, e.d->>'site', lo, hi);
      w := case when rn > re then 'N' else 'E' end;                    -- 3c: unclear → the one saved first
    else w := 'E'; end if;                                             -- 3c
    if a > es and et is not null and b is not null and b < et then w := 'E'; end if;   -- wholly inside the other: no splitting (time after it would be lost)
    if a < es and et is not null and (b is null or b > et) and (b is not null or fN >= et) then w := 'N'; end if;   -- wholly around the other
    if w = 'N' and not emod then w := 'E'; end if;                     -- rule 5: older clocks are never changed
    dis := dis + greatest(hi - lo, 0);
    oth := jsonb_build_object('id', e.id, 'site', e.d->'site', 'in', es, 'out', et, 'auto', e.d->'auto');
    if w = 'N' then
      if a > es then
        perform private.oc_fix(e.id, jsonb_build_object('out', a, 'outBy', 'oneClock'), array['away','awayBy'],
                jsonb_build_object('act', 'trimmed', 'by', 'server', 'at', nowms, 'other', new.id, 'from', jsonb_build_object('in', es, 'out', et),
                  'to', jsonb_build_object('in', es, 'out', a), 'why', 'his own punch at another job covers the rest (from his ' || src || ')'));
      elsif et is not null and fN >= et then
        perform private.oc_fix(e.id, jsonb_build_object('voided', jsonb_build_object('at', nowms, 'by', 'server', 'other', new.id,
                  'why', 'One clock: his own punch at another job covers this time')), null,
                jsonb_build_object('act', 'voided', 'by', 'server', 'at', nowms, 'other', new.id, 'from', jsonb_build_object('in', es, 'out', et),
                  'to', null, 'why', 'his own punch at another job covers this whole time (from his ' || src || ')'));
      else
        perform private.oc_fix(e.id, jsonb_build_object('in', fN), null,
                jsonb_build_object('act', 'trimmed', 'by', 'server', 'at', nowms, 'other', new.id, 'from', jsonb_build_object('in', es, 'out', et),
                  'to', jsonb_build_object('in', fN, 'out', et), 'why', 'his own punch at another job covers the start (from his ' || src || ')'));
        if b is null then b := fN; end if;
      end if;
      nh := nh || jsonb_build_array(jsonb_build_object('act', 'kept', 'by', 'server', 'at', nowms, 'other', oth,
              'why', case when nman and not eman then 'his own punch kept over an automatic one' when nman then 'his own punch kept over an automatic switch'
                          else 'tracker readings put him at this job' end, 'min', round(greatest(hi - lo, 0) / 60000.0)));
    else
      if a >= es then a := coalesce(et, a); if et is null then b := a; end if;
      else b := es; end if;
      perform private.oc_fix(e.id, null, null,
              jsonb_build_object('act', 'kept', 'by', 'server', 'at', nowms, 'other', new.id,
                'to', jsonb_build_object('site', n->'site', 'in', a0, 'out', b0, 'auto', n->'auto', 'by', src),
                'why', case when eman and not nman then 'his own punch kept over an automatic one' when not eman and not nman then 'kept over another automatic switch (tracker readings / saved first)'
                            else 'saved first — kept over a later copy for another job' end, 'min', round(greatest(hi - lo, 0) / 60000.0)));
    end if;
  end loop others;

  -- the day's total disagreement on the job → Payroll › To fix (rule 4)
  if dis > 0 then
    day := to_char(to_timestamp(a0 / 1000.0) at time zone 'America/New_York', 'YYYY-MM-DD');
    select coalesce(sum(public._num(r.data->>'ocDis')), 0) into tot from public.records r
     where r.coll = 'punches' and not r.deleted and r.id <> new.id and r.data->>'who' = who
       and public._num(r.data->>'in') >= a0 - WIN and public._num(r.data->>'in') <= a0 + WIN
       and to_char(to_timestamp(public._num(r.data->>'in') / 1000.0) at time zone 'America/New_York', 'YYYY-MM-DD') = day;
    tot := tot + round(dis / 60000.0);
  end if;

  if dup_id is null and b is not null and b - a < 60000 and touched then dup_id := last_id; dup_why := 'another clock already covers this time'; end if;

  -- what is left touches a punch for the same job → one punch (rule 2)
  if dup_id is null and touched and b is not null then
    select r.id, r.data d, public._num(r.data->>'in')::bigint s, public._num(r.data->>'out')::bigint t into e from public.records r
     where r.coll = 'punches' and not r.deleted and r.id <> new.id and r.data->>'who' = who and private.oc_live(r.data)
       and public._num(r.data->>'in') >= greatest(lim, a - WIN) and public._num(r.data->>'in') <= b
       and private.oc_key(r.data, r.id) = J and coalesce(r.data->'pending' = 'true'::jsonb, false) = npend
       and (public._num(r.data->>'out') = a or public._num(r.data->>'in') = b)
     order by 3 limit 1;
    if found then
      perform private.oc_fix(e.id, case when e.t = a then jsonb_build_object('out', b) || case when n ? 'check' then jsonb_build_object('check', n->'check') else '{}'::jsonb end
                                        else jsonb_build_object('in', a) end, null,
              jsonb_build_object('act', 'merged', 'by', 'server', 'at', nowms, 'other', new.id, 'from', jsonb_build_object('in', e.s, 'out', e.t),
                'to', case when e.t = a then jsonb_build_object('in', e.s, 'out', b) else jsonb_build_object('in', a, 'out', e.t) end,
                'dup', jsonb_build_object('in', a0, 'out', b0, 'by', src), 'why', 'merged a duplicate from his ' || src));
      dup_id := e.id; dup_why := 'same job, merged';
    end if;
  end if;

  if dup_id is not null then
    -- the incoming copy is not counted: kept as a removed row that says where it went
    perform private.oc_fix(dup_id, case when dis > 0 then jsonb_build_object('ocDis', coalesce((select public._num(data->>'ocDis') from public.records where coll = 'punches' and id = dup_id), 0) + round(dis / 60000.0))
                                     || case when tot > FLAG_MIN then jsonb_build_object('jobCheck', jsonb_build_object('at', nowms, 'min', tot,
                                          'other', jsonb_build_object('site', n->'site', 'in', a0, 'out', b0, 'by', src))) else '{}'::jsonb end end, null,
            case when dup_why like 'same job%' then jsonb_build_object('act', 'merged', 'by', 'server', 'at', nowms, 'other', new.id,
                   'dup', jsonb_build_object('in', a0, 'out', b0, 'by', src), 'why', 'merged a duplicate from his ' || src) end);
    new.deleted := true;
    new.data := n0 || jsonb_build_object('dupOf', dup_id, 'dupAt', nowms, 'dupWhy', dup_why);
    return new;
  end if;

  if a is distinct from a0 or b is distinct from b0 then
    n := n || jsonb_build_object('in', a, 'out', b, 'ocAdj', jsonb_build_object('at', nowms, 'in0', a0, 'out0', b0, 'why', 'overlap'));
    nh := nh || jsonb_build_array(jsonb_build_object('act', 'trimmed', 'by', 'server', 'at', nowms, 'src', src,
            'from', jsonb_build_object('in', a0, 'out', b0), 'to', jsonb_build_object('in', a, 'out', b), 'why', 'fitted around his other clocks (no time counted twice)'));
  end if;
  if dis > 0 then
    n := n || jsonb_build_object('ocDis', round(dis / 60000.0));
    if tot > FLAG_MIN then n := n || jsonb_build_object('jobCheck', jsonb_build_object('at', nowms, 'min', tot, 'other', oth)); end if;
  end if;
  if jsonb_array_length(nh) > 0 then
    n := jsonb_set(n, '{hist}', (case when jsonb_typeof(n->'hist') = 'array' then n->'hist' else '[]'::jsonb end) || nh);
  end if;
  new.data := n;
  return new;
end $f$;
revoke all on function private.punch_one_clock() from public, anon, authenticated;

create or replace trigger records_guard_punch_one before insert or update on public.records
  for each row when (new.coll = 'punches') execute function private.punch_one_clock();

-- A phone that has not heard yet that its punch was merged away may still send a punch-OUT for it (an older app, or the
-- few seconds before it syncs). That punch-out is the man's own and must not be lost (rule 1): it goes to the punch his
-- duplicate was merged into — closes it if it is still running, or moves its end LATER (never earlier) when nothing of
-- his starts in between. The removed row itself stays removed. Fires BEFORE records_guard and records_guard_punch (name
-- order), because those guards refuse such a save (it only carries the changed fields, so it has no `who`).
create or replace function private.punch_dup_patch() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare o jsonb := old.data; n jsonb := new.data; me jsonb; nowms bigint := (extract(epoch from now()) * 1000)::bigint;
  nout bigint; sid text; s record; i int := 0; lim bigint; wk0 bigint;
begin
  if not old.deleted or new.deleted or jsonb_typeof(o) <> 'object' or not o ? 'dupOf' or jsonb_typeof(n) <> 'object' then return new; end if;
  if coalesce(current_setting('ex.one_clock', true), '') = 'off' then return new; end if;
  if session_user = 'postgres' and coalesce(current_setting('ex.oc_now', true), '') ~ '^[0-9]+$' then nowms := current_setting('ex.oc_now', true)::bigint; end if;
  if auth.uid() is not null and coalesce(auth.role(), '') = 'authenticated' then
    me := public.my_emp_data();
    if me->>'role' = 'owner' or (me->>'role' = 'office' and me->>'title' = 'Payroll') then return new; end if;   -- the office restoring it: guard_punch decides
    if me->>'id' is distinct from o->>'who' then return new; end if;                                               -- not his own: guard_punch refuses it
  end if;
  nout := public._num(n->>'out')::bigint;
  if nout is not null and nout <= nowms + 300000 then
    perform pg_advisory_xact_lock(hashtextextended('punch1:' || (o->>'who'), 0));
    wk0 := (extract(epoch from (date_trunc('week', (to_timestamp(nowms / 1000.0) at time zone 'America/New_York') + interval '1 day') - interval '1 day')
              at time zone 'America/New_York') * 1000)::bigint;
    lim := greatest(nowms - 20 * 3600000, wk0);
    sid := o->>'dupOf';
    loop
      select r.id, r.deleted, r.data d, public._num(r.data->>'in')::bigint si, public._num(r.data->>'out')::bigint so into s
        from public.records r where r.coll = 'punches' and r.id = sid;
      exit when not found or not s.deleted or not s.d ? 'dupOf' or i >= 3;
      sid := s.d->>'dupOf'; i := i + 1;
    end loop;
    if s.id is not null and not s.deleted and private.oc_live(s.d) and s.d->>'who' = o->>'who' and s.si >= lim and nout > s.si
       and (s.so is null or nout > s.so)
       and not exists (select 1 from public.records q where q.coll = 'punches' and not q.deleted and q.id <> s.id and q.data->>'who' = o->>'who'
                         and private.oc_live(q.data) and public._num(q.data->>'in') >= coalesce(s.so, s.si) and public._num(q.data->>'in') < nout) then
      perform private.oc_fix(s.id, jsonb_build_object('out', nout, 'outBy', 'dup') || case when n ? 'check' then jsonb_build_object('check', n->'check') else '{}'::jsonb end,
              array['away','awayBy'],
              jsonb_build_object('act', case when s.so is null then 'closed' else 'extended' end, 'by', 'server', 'at', nowms, 'other', new.id || '@' || nout,
                'from', jsonb_build_object('in', s.si, 'out', s.so), 'to', jsonb_build_object('in', s.si, 'out', nout),
                'why', 'his own punch-out came on a duplicate of this clock (from his phone)'));
    end if;
  end if;
  return null;   -- the removed row itself is left exactly as it is (no later guard runs, nothing is refused or rolled back)
end $f$;
create or replace trigger records_ac_punch_dup before update on public.records
  for each row when (new.coll = 'punches' and old.deleted and not new.deleted) execute function private.punch_dup_patch();

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- READ ONLY — for the office: clocks that are counted twice today / in a range. Nothing here changes anything.
-- Change the two dates. One line per pair of punches of the same man that cover the same minutes.
/*
with p as (
  select r.id, r.data->>'who' who, r.data->>'site' site, public._num(r.data->>'in') i,
         coalesce(public._num(r.data->>'out'), public._num(r.data->>'away'), (extract(epoch from now()) * 1000)) o,
         r.data->>'out' is null as still_open, r.data->>'auto' auto, r.updated_by
    from public.records r
   where r.coll = 'punches' and not r.deleted and private.oc_live(r.data)
     and coalesce(r.data->>'pending', '') <> 'true'
     and public._num(r.data->>'in') >= (extract(epoch from timestamptz '2026-12-08 00:00 America/New_York') * 1000)
     and public._num(r.data->>'in') <  (extract(epoch from timestamptz '2026-12-09 00:00 America/New_York') * 1000)
)
select to_char(to_timestamp(a.i / 1000.0) at time zone 'America/New_York', 'Dy MM/DD') as day,
       coalesce((select e.data->>'name' from public.records e where e.coll = 'emps' and e.id = a.who), a.who) as man,
       split_part(coalesce((select s.data->>'name' from public.records s where s.coll = 'sites' and s.id = a.site), a.site, '?'), ',', 1) as job_1,
       to_char(to_timestamp(a.i / 1000.0) at time zone 'America/New_York', 'HH12:MI AM') || ' – ' ||
         case when a.still_open then 'open' else to_char(to_timestamp(a.o / 1000.0) at time zone 'America/New_York', 'HH12:MI AM') end as clock_1,
       case when a.auto is null then 'his phone' else 'automatic' end as made_by_1,
       split_part(coalesce((select s.data->>'name' from public.records s where s.coll = 'sites' and s.id = b.site), b.site, '?'), ',', 1) as job_2,
       to_char(to_timestamp(b.i / 1000.0) at time zone 'America/New_York', 'HH12:MI AM') || ' – ' ||
         case when b.still_open then 'open' else to_char(to_timestamp(b.o / 1000.0) at time zone 'America/New_York', 'HH12:MI AM') end as clock_2,
       case when b.auto is null then 'his phone' else 'automatic' end as made_by_2,
       round((least(a.o, b.o) - greatest(a.i, b.i)) / 60000.0) as minutes_counted_twice,
       a.id as id_1, b.id as id_2
  from p a join p b on a.who = b.who and (a.i < b.i or (a.i = b.i and a.id < b.id)) and b.i < a.o and a.i < b.o
 where least(a.o, b.o) - greatest(a.i, b.i) >= 60000
 order by a.who, a.i, b.i;
*/
