-- nf_1230.sql      NOT APPLIED — for review first.      (undo: sql/nf_1230_undo.sql)
-- Settings > Notifications (Baruch 12/30): every person can switch each kind of notification on or off.
-- ONE choke point: every notification is a row in public.records with coll = 'inbox'. A BEFORE trigger on that row
--   1. writes the kind into data.nk (private.nf_kind, from the registry sql/nf_kinds.json), and
--   2. if the receiver switched that kind off (his record in coll 'nfset') and the kind is not locked for his role
--      and not hidden: data.off = true and data.read = true. The row is kept; public.on_record_change() sends no
--      pop-up for it; the app leaves it out of the bell.
-- Safe to run twice (create or replace / if not exists / drop trigger if exists). No UPDATE of existing inbox rows.
-- Order: 1 registry · 2 nf_kind · 3 trigger · 4 on_record_change · 5 can_see2 · 6 nfset write guard · 7 nf_my_counts · 8 nf_unmatched
--
-- WHERE THE REGISTRY LIVES: public.server_config, row k = 'nf_kinds' (the same place private.finish_tasks reads its list).
--   server_config is read only by the server (it also holds the push secret), so a phone can never change who is locked.
--   A row in records/'config' would travel to every phone through sync and could be written from a phone.
--   The phones carry their own copy of the same JSON inside staging/p35.js; ideas/nset/built/t_same.js fails when
--   sql/nf_kinds.json, the block below and the block in p35.js are not the same.
-- TO CHANGE THE REGISTRY LATER: edit sql/nf_kinds.json, copy the whole file between the two NF_KINDS marker lines
--   below (and into p35.js between its two marker lines), run statement 1 again, then
--   select * from private.nf_unmatched(14);   -- must come back empty

-- ───────────── 1. registry ─────────────
do $nf_load$
declare j jsonb; kd jsonb; seen text[] := '{}';
begin
  j := (
-- NF_KINDS_BEGIN
$nfk$[
{"key": "self", "pos": 0, "group": "Other", "en": "My own reminders", "es": "Mis propios recordatorios", "icon": "⏰", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": true, "re": "^⏰", "linkTab": "notes"},
{"key": "punchin", "pos": 110, "group": "My work day", "en": "Time to punch in", "es": "Hora de marcar entrada", "icon": "⏰", "roles": ["owner", "office", "manager", "worker"], "lockRoles": ["worker"], "hidden": false, "re": "^(⏰ (Time to punch in|Hora de marcar entrada)|📍 (You are at|Está en) .*(punch in|marque entrada))"},
{"key": "packup", "pos": 120, "group": "My work day", "en": "Pack up and go home", "es": "Recoger e irse a casa", "icon": "🏠", "roles": ["owner", "office", "manager", "worker"], "lockRoles": ["worker"], "hidden": false, "re": "^(🏠|⏰ ([0-9]+ minutes left|Quedan [0-9]+ minutos))"},
{"key": "staylate", "pos": 130, "group": "My work day", "en": "Stay later today", "es": "Hoy se quedan más tarde", "icon": "🕖", "roles": ["owner", "office", "manager", "worker"], "lockRoles": ["worker"], "hidden": false, "re": "^🕖"},
{"key": "ot", "pos": 230, "group": "My clock", "en": "OwnTracks reminders", "es": "Recordatorios de OwnTracks", "icon": "🛰", "roles": ["owner", "office", "manager", "worker"], "lockRoles": ["worker"], "hidden": false, "re": "^🛰"},
{"key": "fc", "pos": 380, "group": "The crews", "en": "Fingercheck problems", "es": "Problemas con Fingercheck", "icon": "⚠", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^(⚠.?|🕒|🚗|🏗) ?(Fingercheck|Missing punch-out in Fingercheck|Added to Fingercheck)"},
{"key": "left", "pos": 200, "group": "My clock", "en": "You left the job", "es": "Salió del trabajo", "icon": "🚗", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^🚗 (You left|Salió de) "},
{"key": "closed", "pos": 210, "group": "My clock", "en": "My clock was closed", "es": "Mi reloj se cerró", "icon": "🕒", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^🕒 (You left the job and did not come back|Salió del trabajo y no volvió|You forgot to punch out|Se olvidó de marcar salida|Staying late was not approved|Quedarse tarde no fue aprobado)"},
{"key": "switched", "pos": 220, "group": "My clock", "en": "Clock switched to another job", "es": "El reloj cambió a otro trabajo", "icon": "↔", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^↔ (You are at|Está en) "},
{"key": "back", "pos": 225, "group": "My clock", "en": "Back at the job, new clock", "es": "De vuelta en el trabajo, reloj nuevo", "icon": "✅", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^✅ (You are back at|You were back at|Está de vuelta en|Volvió a) "},
{"key": "fixreq", "pos": 350, "group": "The crews", "en": "Punch fix requests", "es": "Solicitudes de corrección de marcaje", "icon": "🕒", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^🕒 (Punch fix request from|Solicitud de corrección de) "},
{"key": "hours", "pos": 240, "group": "My clock", "en": "My hours were changed", "es": "Mis horas fueron cambiadas", "icon": "🕒", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(🕒 (Your hours were changed by|Tus horas fueron cambiadas por|Hours added by|Horas agregadas por|Your open clock entry was removed|La oficina quitó su marca abierta|Punch fix |Corrección de marcaje )|(✅|✗) (Your late clock entry|Su marca tardía|The office clocked you in|La oficina te marcó|The office did not approve your clock-in|La oficina no aprobó tu entrada|Fence fixed|Geocerca arreglada|Fixed — you can punch in|Arreglado — ya puedes marcar|Checked — try punching in|Revisado — intenta marcar))"},
{"key": "goto", "pos": 140, "group": "My work day", "en": "Go to another job now", "es": "Ir ahora a otro trabajo", "icon": "➔", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(➔|⏰ (Time to go|Es hora|At [0-9]|A las [0-9]))"},
{"key": "week", "pos": 430, "group": "Other", "en": "My weekly hours", "es": "Mis horas de la semana", "icon": "📊", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^📊 (This week|Esta semana)"},
{"key": "weekco", "pos": 385, "group": "The crews", "en": "Company hours this week", "es": "Horas de la empresa esta semana", "icon": "📊", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^📊"},
{"key": "toffreq", "pos": 355, "group": "The crews", "en": "Time off requests", "es": "Solicitudes de día libre", "icon": "🏖", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^🏖 (Time off request|Solicitud de día libre)"},
{"key": "toff", "pos": 440, "group": "Other", "en": "Time off answers", "es": "Respuestas de día libre", "icon": "🏖", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^🏖"},
{"key": "files", "pos": 450, "group": "Other", "en": "Plans and files for my jobs", "es": "Planos y archivos de mis trabajos", "icon": "📁", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(📁|🔗|📎 .*(shared a file with you|compartió un archivo contigo))"},
{"key": "nojob", "pos": 300, "group": "The crews", "en": "Tomorrow has no job yet", "es": "Mañana todavía no tiene trabajo", "icon": "📅", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^📅 .*(no job yet|todavía sin trabajo)"},
{"key": "meet", "pos": 460, "group": "Other", "en": "Meetings and reminders", "es": "Reuniones y recordatorios", "icon": "⏰", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(⏰ [0-9]{1,2}:[0-9]{2} [AP]M \\((in|en) [0-9]+ min\\)|⏰ (In 20 minutes|En 20 minutos)|📅 (Meeting booked by|Reunión agendada por|From your email|De tu correo)|📅 .*(added you to a meeting|te agregó a una reunión)|↔ .* (moved to|movido a) )"},
{"key": "insp", "pos": 470, "group": "Other", "en": "Inspections", "es": "Inspecciones", "icon": "🏛", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(🏛|⏰ (Tomorrow|Today|Mañana|Hoy)|📅 .* (booked|agendad[oa]): |(✓|✗) .* (PASSED|FAILED|PASÓ|FALLÓ) — )"},
{"key": "orr", "pos": 480, "group": "Other", "en": "O&R follow-ups and daily check", "es": "Seguimiento de O&R y revisión diaria", "icon": "⚡", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^(⚡|🔌|❓|📅 O&R|✏.? ?Correction to today's O&R|Correction to today's O&R|O&R )"},
{"key": "matprice", "pos": 40, "group": "Material", "en": "Price needed", "es": "Se necesita precio", "icon": "💬", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^💬 (Price needed|Se necesita precio)"},
{"key": "matme", "pos": 50, "group": "Material", "en": "Material for me", "es": "Material para mí", "icon": "📦", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(📦 (Your material order is ready|Tu pedido de material está listo)|The price is ready for|El precio está listo para|Material for you|Material para usted)"},
{"key": "mathere", "pos": 20, "group": "Material", "en": "Material arrived", "es": "El material llegó", "icon": "🚚", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(Material arrived at|El material llegó a|New picture of the material at|Nueva foto del material en|✅ (All here at|Todo llegó en)|⚠ (Something missing at|Falta algo en)|📦 .*: (material ordered|material delivered|material pedido|material entregado) )"},
{"key": "matchg", "pos": 30, "group": "Material", "en": "Request cancelled or changed", "es": "Pedido cancelado o cambiado", "icon": "❌", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(❌ (Material request cancelled|Pedido de material cancelado)|✏.? ?.* (changed a material request|cambió un pedido de material)|↩ .* (undid the change|deshizo el cambio))"},
{"key": "matupd", "pos": 35, "group": "Material", "en": "Work on a material request", "es": "Avances en un pedido de material", "icon": "📦", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^📦 (Materials|Materiales)( ·|:)"},
{"key": "matnew", "pos": 10, "group": "Material", "en": "New material requests", "es": "Nuevos pedidos de material", "icon": "📦", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^📦 "},
{"key": "stock", "pos": 60, "group": "Material", "en": "Stock (running low, taken, returned)", "es": "Inventario (queda poco, sacado, devuelto)", "icon": "📤", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^(📤|📥|⚠ (Running low|Quedando poco))"},
{"key": "brief", "pos": 100, "group": "My day", "en": "Good morning summary", "es": "Resumen de buenos días", "icon": "☀️", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^☀.? ?(Good morning|Buenos días)"},
{"key": "eod", "pos": 105, "group": "My day", "en": "Tasks still open in the evening", "es": "Tareas que siguen abiertas en la tarde", "icon": "🌇", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^🌇"},
{"key": "wrongjob", "pos": 310, "group": "The crews", "en": "Punched in at another job", "es": "Marcó entrada en otro trabajo", "icon": "📍", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^📍 .* (punched in at|marcó entrada en) "},
{"key": "notin", "pos": 320, "group": "The crews", "en": "Not punched in yet", "es": "Todavía no marcaron entrada", "icon": "⏰", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^(⏰ [0-9:]+ — |📍 .* (has been at|can't punch in at|no puede marcar en) |⏳ )"},
{"key": "late", "pos": 330, "group": "The crews", "en": "Still on site after hours", "es": "Siguen en el trabajo después de la hora", "icon": "🕒", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^🕒 (Still on site after hours|Siguen en el trabajo después de la hora)"},
{"key": "lateout", "pos": 335, "group": "The crews", "en": "Clocks left open", "es": "Relojes que quedaron abiertos", "icon": "🌙", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^(🕒 (Late punch-out|Salida tarde)|🌙|☀.? ?(Closed automatically|Cerrados automáticamente))"},
{"key": "away", "pos": 340, "group": "The crews", "en": "A man left the job (time not paid)", "es": "Un trabajador salió del trabajo (tiempo sin pagar)", "icon": "📵", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^(📵|🕒 .* (was back at|volvió a|is at|está en) )"},
{"key": "punchflag", "pos": 345, "group": "The crews", "en": "Punched out away from the job", "es": "Marcó salida fuera del trabajo", "icon": "⚠", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^⚠ .* (punched out away from the job|marcó salida fuera del trabajo|says they were told to skip|dice que le dijeron|punched in without a selfie|marcó entrada sin selfie)"},
{"key": "injury", "pos": 360, "group": "The crews", "en": "Injury reported", "es": "Lesión reportada", "icon": "🚑", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^🚑"},
{"key": "geo", "pos": 370, "group": "The crews", "en": "Job location (map point, GPS fence)", "es": "Ubicación del trabajo (punto en el mapa, cerca GPS)", "icon": "📍", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^📍 (No map point for|.* (set the GPS fence for|fijó la cerca GPS para) |(Fence set by|Cerca marcada por) )"},
{"key": "sys", "pos": 490, "group": "Other", "en": "App and server problems", "es": "Problemas de la app y del servidor", "icon": "🛢", "roles": ["owner"], "lockRoles": [], "hidden": false, "re": "^(⚠ (App problems|Problemas en la app|Nightly backup)|🛢)"},
{"key": "jobs", "pos": 390, "group": "The crews", "en": "Job news (new for me, moved to another step)", "es": "Novedades de trabajos (nuevo para mí, pasó a otra etapa)", "icon": "🏗", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^(↔ .+: .+ → |🏗|🚧)"},
{"key": "lists", "pos": 415, "group": "My day", "en": "Punch lists", "es": "Listas de pendientes", "icon": "📋", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(📋 [^:]*: [^:]+: |✅ .* (punch list complete|lista de pendientes completa))", "linkHas": "keep"},
{"key": "tasks", "pos": 410, "group": "My day", "en": "Tasks given to me, and done", "es": "Tareas que me dan, y las terminadas", "icon": "✅", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^((🔴 (PRIORITY|PRIORIDAD)( — |: ))?(New task|New job from|Moved to you by|Nueva tarea|Nuevo trabajo de|Te lo pasó|Taken off your list|Quitado de tu lista|Reminder from|Recordatorio de|You are covering for|Estás cubriendo a)|🔴|🔧|📋|✓|✕|↩|✅ .* (finished|terminó): |✗ (Not done right|No quedó bien)|👥 .* (shared a to-do|compartió un pendiente))", "enW": "Tasks given to me", "esW": "Tareas que me dan"},
{"key": "msgs", "pos": 420, "group": "My day", "en": "Messages and comments", "es": "Mensajes y comentarios", "icon": "💬", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(💬|🎙|🎥|📷|🗒|👥|📎|📝 .* (shared a note|compartió una nota))"},
{"key": "money", "pos": 395, "group": "The crews", "en": "Receipts, travel pay and estimates", "es": "Recibos, pago de viaje y presupuestos", "icon": "💵", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(💵|👤|🧾|📐|💲|(Travel|Viaje) )"},
{"key": "team", "pos": 397, "group": "The crews", "en": "New job applications", "es": "Nuevas solicitudes de empleo", "icon": "📝", "roles": ["owner", "office", "manager"], "lockRoles": [], "hidden": false, "re": "^📝"},
{"key": "sched", "pos": 90, "group": "My work day", "en": "My schedule", "es": "Mi horario", "icon": "📅", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": "^(📅|👷)"},
{"key": "other", "pos": 900, "group": "Other", "en": "Other notifications", "es": "Otras notificaciones", "icon": "🔔", "roles": ["owner", "office", "manager", "worker"], "lockRoles": [], "hidden": false, "re": ""}
]$nfk$
-- NF_KINDS_END
  )::jsonb;
  if jsonb_typeof(j) <> 'array' or jsonb_array_length(j) = 0 then raise exception 'nf_kinds: empty list'; end if;
  for kd in select value from jsonb_array_elements(j) loop
    if coalesce(kd->>'key','') = '' or coalesce(kd->>'en','') = '' or coalesce(kd->>'es','') = '' or coalesce(kd->>'group','') = '' then
      raise exception 'nf_kinds: a kind needs key, en, es and group: %', kd; end if;
    if (kd->>'key') = any(seen) then raise exception 'nf_kinds: key used twice: %', kd->>'key'; end if;
    seen := seen || (kd->>'key');
    if jsonb_typeof(kd->'roles') <> 'array' or jsonb_typeof(kd->'lockRoles') <> 'array' then raise exception 'nf_kinds: roles / lockRoles must be lists: %', kd->>'key'; end if;
    perform 'x' ~ coalesce(kd->>'re','');          -- a pattern Postgres cannot read stops the load here, not at 7 AM in the trigger
  end loop;
  if not ('other' = any(seen)) then raise exception 'nf_kinds: the kind "other" is missing'; end if;
  insert into public.server_config (k, v) values ('nf_kinds', j::text) on conflict (k) do update set v = excluded.v;
end $nf_load$;

-- ───────────── 2. the classifier ─────────────
-- One kind key for a message. First kind in the list whose tests all pass; no match, or any error → 'other'.
--   re       regular expression on the first 600 characters of the message (the text is in the receiver's language,
--            so each pattern holds the English and the Spanish words)
--   kindIs   the row's data.kind must be this            linkHas  data.link must have this key
--   linkTab  data.link.tab must be this
create or replace function private.nf_kind_cfg(cfg jsonb, msg text, kind text, link jsonb)
 returns text language plpgsql immutable set search_path to 'public' as $function$
declare k jsonb; m text := left(coalesce(msg, ''), 600); l jsonb := case when jsonb_typeof(link) = 'object' then link else '{}'::jsonb end;
begin
  if cfg is null or jsonb_typeof(cfg) <> 'array' then return 'other'; end if;
  for k in select value from jsonb_array_elements(cfg) loop
    continue when k->>'key' = 'other';
    continue when coalesce(k->>'kindIs', '') <> '' and k->>'kindIs' is distinct from kind;
    continue when coalesce(k->>'linkHas', '') <> '' and not (l ? (k->>'linkHas'));
    continue when coalesce(k->>'linkTab', '') <> '' and k->>'linkTab' is distinct from l->>'tab';
    continue when coalesce(k->>'re', '') <> '' and m !~ (k->>'re');
    return k->>'key';
  end loop;
  return 'other';
exception when others then return 'other';
end $function$;

create or replace function private.nf_cfg() returns jsonb language sql stable set search_path to 'public' as $function$
  select v::jsonb from public.server_config where k = 'nf_kinds' $function$;

create or replace function private.nf_kind(msg text, kind text, link jsonb)
 returns text language sql stable set search_path to 'public' as $function$
  select private.nf_kind_cfg(private.nf_cfg(), msg, kind, link) $function$;

-- ───────────── 3. the trigger: kind + off, on every new inbox row ─────────────
-- Never drops a row and never raises: on any error the row goes through exactly as it came.
create or replace function private.nf_stamp()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare d0 jsonb := new.data; d jsonb; cfg jsonb; kk text; kd jsonb; who text; role text; offs jsonb;
begin
  begin
    if new.coll <> 'inbox' or new.deleted or jsonb_typeof(new.data) <> 'object' then return new; end if;
    if tg_op = 'UPDATE' then
      -- a phone sending the row again (mark read, or a resend of its own older copy) must not lose what was decided here
      if jsonb_typeof(old.data) = 'object' then
        if old.data ? 'nk' and not (new.data ? 'nk') then new.data := new.data || jsonb_build_object('nk', old.data->'nk'); end if;
        if old.data->'off' = 'true'::jsonb then new.data := new.data || '{"off":true,"read":true}'::jsonb; end if;
      end if;
      return new;
    end if;
    -- a save of a row that is already there arrives as INSERT … ON CONFLICT: that is the UPDATE above, not a new message
    if exists (select 1 from public.records r where r.coll = 'inbox' and r.id = new.id) then return new; end if;
    d := new.data - 'off' - 'nk';                       -- only the server says what kind it is and whether it is off
    cfg := private.nf_cfg();
    kk := private.nf_kind_cfg(cfg, d->>'msg', d->>'kind', d->'link');
    d := d || jsonb_build_object('nk', kk);
    who := d->>'to';
    if coalesce(who, '') <> '' then
      select r.data->'off' into offs from public.records r where r.coll = 'nfset' and r.id = who and not r.deleted;
      if jsonb_typeof(offs) = 'object' and offs->kk = 'true'::jsonb then
        select x into kd from jsonb_array_elements(cfg) x where x->>'key' = kk limit 1;
        role := coalesce(nullif(private.emp_row(who)->>'role', ''), 'worker');     -- no role on file = treated as a field man (locks apply)
        if kd is not null and not coalesce((kd->>'hidden')::boolean, false)
           and not (jsonb_typeof(kd->'lockRoles') = 'array' and kd->'lockRoles' ? role) then
          d := d || '{"off":true,"read":true}'::jsonb;
        end if;
      end if;
    end if;
    new.data := d;
  exception when others then
    new.data := d0;
    raise warning 'nf_stamp %: %', new.id, sqlerrm;
  end;
  return new;
end $function$;

-- BEFORE triggers on records run in name order: records_guard (adds data.from) … records_nf_kind … records_stamp.
-- The pop-up is sent by records_change, an AFTER trigger, so it always sees data.off.
drop trigger if exists records_nf_kind on public.records;
create trigger records_nf_kind before insert or update on public.records
  for each row when (new.coll = 'inbox') execute function private.nf_stamp();

-- ───────────── 4. on_record_change: no pop-up for a switched-off row ─────────────
-- Built from the live definition (read 12/30). ONE line added, marked "-- 12/30"; nothing else changed.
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
  if new.coll = 'inbox' and jsonb_typeof(new.data) = 'object' and new.data->'off' = 'true'::jsonb then return new; end if;   -- 12/30: the receiver switched this kind off (private.nf_stamp)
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

-- ───────────── 5. can_see2: a person reads his own switches; the owner reads everyone's ─────────────
-- A targeted change of THIS database's own current definition (live and staging differ in other lines, so the
-- function is not replaced with a copy). Two edits: 'nfset' joins the list of collections that have a rule, and one
-- "when c = 'nfset'" line goes in before the last "else true end". If either place is not found nothing is changed
-- and the file stops here with an error.
do $nf_see$
declare def text; d2 text;
begin
  def := pg_get_functiondef('public.can_see2(text,jsonb,jsonb)'::regprocedure);
  if def like '%''nfset''%' then raise notice 'can_see2 already has the nfset rule'; return; end if;
  d2 := regexp_replace(def, '(c not in \([^)]*)\)', '\1,''nfset'')');
  if d2 = def then raise exception 'can_see2: the list "c not in (…)" was not found — nothing changed'; end if;
  def := d2;
  d2 := regexp_replace(def, '([ \t]*)else true end', '\1when c = ''nfset'' then d->>''id'' = me->>''id'' or me->>''role'' = ''owner''   -- 12/30: notification switches' || E'\n' || '\1else true end');
  if d2 = def then raise exception 'can_see2: the last "else true end" was not found — nothing changed'; end if;
  execute d2;
end $nf_see$;

-- ───────────── 6. writing: only your own record ─────────────
-- coll 'nfset', id = the person's emp id, data {id, off:{<kind>:true,…}, ts}. The server itself (cron, SQL editor) is not checked.
create or replace function public.guard_nfset()
 returns trigger language plpgsql set search_path to 'public' as $function$
declare me jsonb;
begin
  if current_user not in ('authenticated','anon') or auth.uid() is null then return new; end if;
  me := public.my_emp_data();
  if coalesce(me->>'id', '') = '' or new.id is distinct from me->>'id' then
    raise exception 'not allowed' using errcode = '42501'; end if;
  if not new.deleted then
    if jsonb_typeof(new.data) <> 'object' then raise exception 'not allowed' using errcode = '42501'; end if;
    new.data := new.data || jsonb_build_object('id', new.id);       -- can_see2 reads data.id
    if new.data ? 'off' and jsonb_typeof(new.data->'off') <> 'object' then new.data := new.data - 'off'; end if;
  end if;
  return new;
end $function$;

drop trigger if exists records_guard_nfset on public.records;
create trigger records_guard_nfset before insert or update on public.records
  for each row when (new.coll = 'nfset') execute function public.guard_nfset();

-- ───────────── 7. what the Notifications page shows ─────────────
-- For the caller only: per kind, how many came in the last 28 days and in the last 60, and the newest message.
-- Classified now, with today's registry (rows from before this file have no data.nk).
create or replace function public.nf_my_counts()
 returns table (kind text, n28 integer, n60 integer, msg text, ts bigint)
 language plpgsql stable security definer set search_path to 'public' as $function$
declare who text := public.my_emp_data()->>'id'; cfg jsonb := private.nf_cfg();
        nowms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if coalesce(who, '') = '' then return; end if;
  return query
    with mine as (
      select private.nf_kind_cfg(cfg, r.data->>'msg', r.data->>'kind', r.data->'link') as k,
             r.data->>'msg' as m, (r.data->>'ts')::bigint as t
        from public.records r
       where r.coll = 'inbox' and not r.deleted and r.data->>'to' = who
         and (r.data->>'ts') ~ '^[0-9]+$' and (r.data->>'ts')::bigint >= nowms - 60 * 86400000::bigint)
    select x.k, (count(*) filter (where x.t >= nowms - 28 * 86400000::bigint))::integer, count(*)::integer,
           left((array_agg(x.m order by x.t desc))[1], 300), max(x.t)
      from mine x group by x.k;
end $function$;
revoke execute on function public.nf_my_counts() from public, anon;
grant execute on function public.nf_my_counts() to authenticated;

-- ───────────── 8. the check for "every notification has a row" ─────────────
-- Message shapes of the last N days that no kind matched. Must come back empty (CLAUDE.md).
create or replace function private.nf_unmatched(days integer default 14)
 returns table (shape text, n integer, people integer, example text)
 language sql stable set search_path to 'public' as $function$
  with cfg as (select private.nf_cfg() c),
       rows as (select r.data->>'msg' m, r.data->>'to' p
                  from public.records r, cfg
                 where r.coll = 'inbox' and not r.deleted and r.updated_at >= now() - make_interval(days => greatest(coalesce(days, 14), 1) + 1)
                   and (r.data->>'ts') ~ '^[0-9]+$'
                   and (r.data->>'ts')::bigint >= (extract(epoch from now()) * 1000)::bigint - greatest(coalesce(days, 14), 1) * 86400000::bigint
                   and private.nf_kind_cfg(cfg.c, r.data->>'msg', r.data->>'kind', r.data->'link') = 'other')
  select regexp_replace(left(coalesce(m, ''), 40), '[0-9]+', '#', 'g'), count(*)::integer, count(distinct p)::integer, left(min(m), 200)
    from rows group by 1 order by 2 desc, 1 $function$;
revoke execute on function private.nf_unmatched(integer) from public, anon, authenticated;
revoke execute on function private.nf_kind(text, text, jsonb), private.nf_kind_cfg(jsonb, text, text, jsonb), private.nf_cfg(), private.nf_stamp() from public, anon, authenticated;
