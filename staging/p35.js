/* p35.js — Settings > Notifications (Baruch approved 12/30, pictures N1–N3): every person switches each KIND of notification on or off.
   The switch is enforced on the SERVER (sql/nf_1230.sql): every notification is a row in records/'inbox'; a trigger writes its kind
   into data.nk and, when the receiver switched that kind off (and it is not locked for his role), data.off = true + data.read = true —
   no pop-up is sent and the app leaves the row out of the bell. This file is the page, the tile on Settings, and the same rule for
   the two messages a phone shows to its own user before the server has seen them.
   Data: D.nfset = [{id:<emp id>, off:{<kind key>:true,…}, ts}]   one record per person, id = his emp id; a person writes only his own.
         inbox rows get  nk:<kind key>  and, when switched off,  off:true, read:true   (set by the server; old app versions ignore both).
   Registry: sql/nf_kinds.json is the ONE list of kinds (name EN+ES, group, who gets it, who cannot switch it off, how a message is
   recognised). The server keeps it in server_config 'nf_kinds'; the copy below must be the same text (ideas/nset/built/t_same.js checks).
   A message no kind matches is 'other' → the row "Other notifications", so a new kind of message is on the page the first time it comes.
   No polling: the page is built when opened and removed when closed. Off switch: window.EX_P35_OFF. */
(function(){
'use strict';
if(window.EX_P35_OFF)return;
const KINDS=
/* NF_KINDS_BEGIN */
[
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
]
/* NF_KINDS_END */
;
const $=id=>document.getElementById(id);
const M=()=>{try{return me()}catch(e){return null}};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ES_ON=()=>{try{return lang()==='es'}catch(e){return false}};
const S_ES={
'Notifications':'Notificaciones','Choose what the app sends to your phone.':'Elija lo que la app manda a su teléfono.',
'on':'activadas','off':'apagadas','Always on':'Siempre activa','About':'Como','a week':'por semana','Less than 1 a week':'Menos de 1 por semana',
'Switched off = no pop-up on your phone and nothing in the bell for that kind. You can switch it back on any time.':'Apagada = no sale aviso en su teléfono ni aparece en la campana. Puede volver a activarla cuando quiera.',
'The ones marked "Always on" are set by the office and cannot be switched off.':'Las que dicen "Siempre activa" las decide la oficina y no se pueden apagar.',
'Not saved — check your connection and try again.':'No se guardó — revise su conexión e intente otra vez.',
'Nothing has been sent to you in the last 60 days.':'No se le ha mandado nada en los últimos 60 días.',
'This phone':'Este teléfono','Pop-ups on this phone':'Avisos en este teléfono','On':'Activados','Off — you only see new things when you open the app.':'Apagados — solo ve lo nuevo cuando abre la app.',
'Turn on':'Activar','Notifications are on for this phone':'Notificaciones activadas en este teléfono','Could not turn on notifications':'No se pudieron activar las notificaciones',
'Blocked. Open the phone Settings → Notifications → Electrix → Allow Notifications.':'Bloqueados. Abra Ajustes del teléfono → Notificaciones → Electrix → Permitir notificaciones.',
'Blocked. Tap the lock next to the address (or the app\'s settings) → Notifications → Allow.':'Bloqueados. Toque el candado junto a la dirección (o los ajustes de la app) → Notificaciones → Permitir.',
'On iPhone: open this app in Safari, tap Share → Add to Home Screen, then open it from the new icon and turn them on here.':'En iPhone: abra esta app en Safari, toque Compartir → Agregar a inicio, ábrala desde el nuevo icono y actívelos aquí.',
'This phone or browser cannot show them.':'Este teléfono o navegador no puede mostrarlos.',
'The company':'La empresa','Who doesn\'t get notifications':'Quién no recibe notificaciones','people':'personas','Selfie at punch in':'Selfie al marcar entrada','For everyone. The office sees the photo next to the punch.':'Para todos. La oficina ve la foto junto a la marca.',
'Back':'Atrás','Material':'Material','My day':'Mi día','The crews':'Las cuadrillas','My work day':'Mi día de trabajo','My clock':'Mi reloj','Other':'Otros'};
const T=s=>ES_ON()&&S_ES[s]?S_ES[s]:s;
const GROUPS=['Material','My day','The crews','My work day','My clock','Other'];     // order on the page; a field man sees My work day · My clock · Other
const BY={};KINDS.forEach(k=>{BY[k.key]=k;try{k._re=k.re?new RegExp(k.re,'s'):null;}catch(e){k._re=/$^/;}});
const roleOf=m=>(m&&m.role)||'worker';                                               // no role on file = a field man (the server does the same)
const isWorker=m=>roleOf(m)==='worker';

/* ───────── the classifier: same tests, same order as private.nf_kind_cfg ───────── */
function kindOf(msg,kind,link){const s=String(msg==null?'':msg).slice(0,600),l=link&&typeof link==='object'&&!Array.isArray(link)?link:{};
  for(const k of KINDS){if(k.key==='other')continue;
    if(k.kindIs&&k.kindIs!==kind)continue;if(k.linkHas&&!(k.linkHas in l))continue;if(k.linkTab&&k.linkTab!==l.tab)continue;
    if(k._re&&!k._re.test(s))continue;return k.key;}
  return 'other';}
const locked=(k,m)=>!!k&&(k.lockRoles||[]).indexOf(roleOf(m))>=0;
const canGet=(k,m)=>!!k&&!k.hidden&&(k.key==='other'||(k.roles||[]).indexOf(roleOf(m))>=0);

/* ───────── the person's own switches ───────── */
function myRec(m){return m&&Array.isArray(D.nfset)?D.nfset.find(x=>x&&x.id===m.id)||null:null;}
function offMap(m){const r=myRec(m);return r&&r.off&&typeof r.off==='object'?r.off:{};}
// is this kind really off for him: in his off-list, not locked for his role, not hidden (the server's rule, word for word)
function isOff(key,m){const k=BY[key];return !!k&&!k.hidden&&!locked(k,m)&&offMap(m)[key]===true;}

/* ───────── what he gets: counts + newest message per kind ───────── */
const CK=m=>'p35c_'+m.id;
function cacheGet(m){try{const o=JSON.parse(localStorage.getItem(CK(m))||'null');return o&&Array.isArray(o.rows)&&Date.now()-o.at<60*864e5?o:null;}catch(e){return null;}}
function cachePut(m,rows){try{localStorage.setItem(CK(m),JSON.stringify({at:Date.now(),rows}));}catch(e){}}
// from the rows the phone holds: all of the last 60 days, or only those newer than `after`
function localCounts(m,after){const now=Date.now(),o={};(D.inbox||[]).forEach(x=>{if(!x||x.to!==m.id||!x.ts||x.ts<now-60*864e5||(after&&x.ts<=after))return;
    const key=x.nk&&BY[x.nk]?x.nk:kindOf(x.msg,x.kind,x.link);const r=o[key]||(o[key]={kind:key,n28:0,n60:0,msg:'',ts:0});r.n60++;if(x.ts>=now-28*864e5)r.n28++;if(x.ts>r.ts){r.ts=x.ts;r.msg=String(x.msg||'');}});
  return Object.keys(o).map(k=>o[k]);}
// the server's answer (kept on the phone) + anything that came since; no answer yet → what the phone has
function counts(m){const c=cacheGet(m);if(!c)return localCounts(m,0);const o={};c.rows.forEach(r=>{if(r&&r.kind)o[r.kind]={kind:r.kind,n28:+r.n28||0,n60:+r.n60||0,msg:String(r.msg||''),ts:+r.ts||0};});
  localCounts(m,c.at).forEach(r=>{const a=o[r.kind];if(!a)o[r.kind]=r;else{a.n28+=r.n28;a.n60+=r.n60;if(r.ts>a.ts){a.ts=r.ts;a.msg=r.msg;}}});
  return Object.keys(o).map(k=>o[k]);}
// the rows of the page: the kinds he really gets + the kinds he switched off − hidden − kinds his role cannot get
function rows(m){const got={};counts(m).forEach(r=>{got[BY[r.kind]?r.kind:'other']=r;});const off=offMap(m);
  Object.keys(off).forEach(k=>{if(off[k]===true&&BY[k]&&!got[k])got[k]={kind:k,n28:0,n60:0,msg:'',ts:0};});
  return Object.keys(got).map(key=>({k:BY[key],c:got[key]})).filter(r=>canGet(r.k,m)).sort((a,b)=>(a.k.pos||0)-(b.k.pos||0));}
function tally(m){const R=rows(m);const off=R.filter(r=>isOff(r.k.key,m)).length;return {on:R.length-off,off,n:R.length};}

/* ───────── the page ───────── */
const groupOf=(k,m)=>isWorker(m)&&k.group!=='My work day'&&k.group!=='My clock'?'Other':(GROUPS.indexOf(k.group)>=0?k.group:'Other');
const nameOf_=(k,m)=>{const w=isWorker(m);return ES_ON()?(w&&k.esW)||k.es:(w&&k.enW)||k.en;};
const perWeek=c=>{const n=Math.round((c.n28||0)/4);return (c.n28||0)/4<1||n<1?T('Less than 1 a week'):T('About')+' '+n+' '+T('a week');};
// the example: the newest message, one line, without the picture it starts with
const sample=s=>String(s||'').replace(/\s+/g,' ').replace(/^[^\p{L}\p{N}"“¿¡(#$]+/u,'').trim();
function rowHtml(r,m){const k=r.k,lk=locked(k,m),off=!lk&&isOff(k.key,m),ex=sample(r.c.msg),nm=nameOf_(k,m);
  return '<div class="p35r" data-k="'+E(k.key)+'"><span class="p35i" aria-hidden="true">'+E(k.icon||'🔔')+'</span><div class="p35t"><b>'+E(nm)+'</b><small>'+E(perWeek(r.c))+'</small>'
    +(ex?'<small class="p35x">“'+E(ex)+'”</small>':'')+'</div>'
    +(lk?'<span class="p35l">🔒 '+E(T('Always on'))+'</span>'
        :'<button type="button" class="p35b" role="switch" aria-checked="'+(off?'false':'true')+'" aria-label="'+E(nm)+'" onclick="P35.flip(\''+E(k.key)+'\')"><span class="p35s'+(off?' p35o':'')+'"></span></button>')+'</div>';}
/* 12/30 Baruch: ONE Notifications button. What the old "Phone notifications" button did (pop-ups on this phone) is the first card here; the owner's
   "Who doesn't get notifications" row and his "Selfie at punch in" switch, which sat on Settings under an old "Notifications" title, are the last card.
   The other three switches of that old section were never connected to anything, so they are not shown any more. */
let phSt=null;     // this phone's own answer (async): 'nosub' when it is allowed but this phone is not signed up
const isIos=()=>/iPhone|iPad|iPod/.test(navigator.userAgent);
function phState(){let st='unsupported';try{st=window.P15&&P15.pushState?P15.pushState():'unsupported';}catch(e){}return (st==='on'||st==='nosub')&&phSt?phSt:st;}
async function phCheck(){phSt=null;try{if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)||Notification.permission!=='granted')return;
    const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&reg.pushManager?await reg.pushManager.getSubscription():null;const v=sub?'on':'nosub';if(v!==phSt){phSt=v;paint();}}catch(e){}}
function phoneHtml(){if(!window.EX_REAL)return '';const st=phState();
  const tx=st==='on'?'On':st==='default'||st==='nosub'?'Off — you only see new things when you open the app.':st==='denied'?(isIos()?'Blocked. Open the phone Settings → Notifications → Electrix → Allow Notifications.':'Blocked. Tap the lock next to the address (or the app\'s settings) → Notifications → Allow.')
    :st==='install'?'On iPhone: open this app in Safari, tap Share → Add to Home Screen, then open it from the new icon and turn them on here.':'This phone or browser cannot show them.';
  const go=st==='default'||st==='nosub';
  return '<div class="p35g">'+E(T('This phone'))+'</div><div class="p35c"><div class="p35r p35ph" data-st="'+E(st)+'"'+(st==='on'?' onclick="P35.phoneOn()"':'')+'><span class="p35i" aria-hidden="true">🔔</span><div class="p35t"><b>'+E(T('Pop-ups on this phone'))+'</b><small class="p35w">'+(st==='on'?'✓ ':'')+E(T(tx))+'</small></div>'
    +(go?'<button type="button" class="p35go" onclick="P35.phoneOn()">'+E(T('Turn on'))+'</button>':'')+'</div></div>';}
async function phoneOn(){let r='error';try{r=await EX_pushOn(true);}catch(e){}
  if(r==='granted'){phSt='on';toast('🔔 '+T('Notifications are on for this phone'),'green');}else if(r!=='denied'&&r!=='unsupported'&&r!=='default')toast(T('Could not turn on notifications'));paint();}
function companyHtml(m){const own=roleOf(m)==='owner';if(!own&&!m.all)return '';let n=0;
  if(own){const has=new Set((D.push||[]).filter(x=>x&&x.who).map(x=>x.who));n=(D.emps||[]).filter(e=>e&&!e.inactive&&!has.has(e.id)).length;}
  return '<div class="p35g">'+E(T('The company'))+'</div><div class="p35c">'
    +(own?'<button type="button" class="p35r p35n" onclick="P35.who()"><span class="p35i" aria-hidden="true">🔕</span><div class="p35t"><b>'+E(T('Who doesn\'t get notifications'))+'</b><small>'+n+' '+E(T('people'))+'</small></div><span class="p35ch">›</span></button>':'')
    +'<div class="p35r" data-k="_selfie"><span class="p35i" aria-hidden="true">📷</span><div class="p35t"><b>'+E(T('Selfie at punch in'))+'</b><small class="p35w">'+E(T('For everyone. The office sees the photo next to the punch.'))+'</small></div>'
    +'<button type="button" class="p35b" role="switch" aria-checked="'+(D.selfie?'true':'false')+'" aria-label="'+E(T('Selfie at punch in'))+'" onclick="P35.selfie()"><span class="p35s'+(D.selfie?'':' p35o')+'"></span></button></div></div>';}
function selfie(){const m=M();if(!m||(roleOf(m)!=='owner'&&!m.all))return;D.selfie=!D.selfie;try{save();}catch(e){}const w=$('selfieSw');if(w)w.className='sw'+(D.selfie?' on':'');paint();}
// the list opens over this page; its own height is put back when it closes
function who(){try{P15.whoNoPush();const e=$('m-p15l');if(!e)return;const z=e.style.zIndex;e.style.zIndex='950';const mo=new MutationObserver(()=>{if(e.classList.contains('hid')){mo.disconnect();e.style.zIndex=z;}});mo.observe(e,{attributes:true,attributeFilter:['class']});}catch(e){}}
function bodyHtml(m){const R=rows(m);let h=phoneHtml();
  GROUPS.forEach(g=>{const L=R.filter(r=>groupOf(r.k,m)===g);if(!L.length)return;h+='<div class="p35g">'+E(T(g))+'</div><div class="p35c">'+L.map(r=>rowHtml(r,m)).join('')+'</div>';});
  if(!R.length)h+='<div class="p35e">'+E(T('Nothing has been sent to you in the last 60 days.'))+'</div>';
  const anyLock=R.some(r=>locked(r.k,m));
  h+='<div class="p35f">'+(R.length?'<p>'+E(T('Switched off = no pop-up on your phone and nothing in the bell for that kind. You can switch it back on any time.'))+'</p>':'')
    +(anyLock?'<p>'+E(T('The ones marked "Always on" are set by the office and cannot be switched off.'))+'</p>':'')+'</div>';
  const co=companyHtml(m);if(co)h=h.replace('<div class="p35f">',()=>co+'<div class="p35f">');
  return h;}
function paint(){const el=$('p35pg'),m=M();if(!el||!m)return;const b=el.querySelector('.p35body');if(b){const y=el.scrollTop;b.innerHTML=bodyHtml(m);el.scrollTop=y;}}
let seq=0;
async function refresh(){const m=M();if(!m)return;const my=++seq;let r=null;
  try{if(typeof P35._rpc==='function')r=await P35._rpc();
      else if(window.EX_REAL&&(typeof navigator==='undefined'||navigator.onLine!==false)){
        if(typeof otRpc==='function')r=await otRpc('nf_my_counts',{});else if(window.EX_sb)r=await window.EX_sb.rpc('nf_my_counts',{});}}catch(e){r=null;}
  if(!r||r.error||!Array.isArray(r.data))return;                       // offline / not there yet: what the phone has stays, no error box
  const cur=M();if(!cur||cur.id!==m.id)return;cachePut(m,r.data);if(my===seq)paint();}
function open(){const m=M();if(!m)return;close(true);
  const el=document.createElement('div');el.id='p35pg';el.setAttribute('role','dialog');el.setAttribute('aria-label',T('Notifications'));
  el.innerHTML='<div class="p35h"><button type="button" class="p35k" aria-label="'+E(T('Back'))+'" onclick="P35.back()"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><b>'+E(T('Notifications'))+'</b></div>'
    +'<div class="p35u">'+E(T('Choose what the app sends to your phone.'))+'</div><div class="p35body">'+bodyHtml(m)+'</div>';
  document.body.appendChild(el);
  el.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});      // a sideways swipe here must not change the tab underneath
  // Back (the arrow, the phone's back button, Esc) goes through the app's own back list; it hides the page, and a hidden page is removed
  try{navPush({m:'p35pg'});}catch(e){}
  try{const mo=new MutationObserver(()=>{if(el.classList.contains('hid')){mo.disconnect();el.remove();tile();}});mo.observe(el,{attributes:true,attributeFilter:['class']});}catch(e){}
  refresh();phCheck();}
function close(quiet){const el=$('p35pg');if(!el)return;el.remove();try{for(let i=navStack.length-1;i>=0;i--){if(navStack[i].m==='p35pg'){navStack.splice(i,1);break;}}}catch(e){}if(!quiet)tile();}
function back(){const el=$('p35pg');if(!el)return;let top=null;try{top=navStack[navStack.length-1];}catch(e){}
  if(top&&top.m==='p35pg'&&typeof navBack==='function'){try{navBack();}catch(e){close();}setTimeout(()=>{if($('p35pg')&&$('p35pg').classList.contains('hid'))close();},0);}else close();}

/* ───────── a switch ───────── */
async function flip(key){const m=M(),k=BY[key];if(!m||!k||k.hidden||locked(k,m))return;
  if(!Array.isArray(D.nfset))D.nfset=[];let r=myRec(m);if(!r){r={id:m.id,off:{},ts:0};D.nfset.push(r);}
  if(!r.off||typeof r.off!=='object'||Array.isArray(r.off))r.off={};
  const was=r.off[key]===true;if(was)delete r.off[key];else r.off[key]=true;r.ts=Date.now();
  // at once on the screen; then saved
  const row=document.querySelector('#p35pg .p35r[data-k="'+key+'"]');if(row){const b=row.querySelector('.p35b'),s=row.querySelector('.p35s');if(s)s.classList.toggle('p35o',!was);if(b)b.setAttribute('aria-checked',was?'true':'false');}
  try{save();}catch(e){}
  try{if(window.EX_REAL&&typeof window.EX_saveNow==='function'){const res=await window.EX_saveNow({keys:[['nfset',m.id]],waitMs:12000});
      if(res&&res.rejected&&res.rejected.length){toast('⚠ '+T('Not saved — check your connection and try again.'),'red');}}}catch(e){}}

/* ───────── the tile on Settings (right after the language tile) ───────── */
function tile(){const g=$('moreGrid'),m=M();const old=$('p35tile');if(old)old.remove();if(!g||!m)return;
  const d=document.createElement('div');d.className='mg';d.id='p35tile';d.setAttribute('onclick','P35.open()');
  let sub='';try{const c=tally(m);if(c.n)sub='<div style="font-size:11px;color:var(--g4)">'+c.on+' '+E(T('on'))+' · '+c.off+' '+E(T('off'))+'</div>';}catch(e){}
  d.innerHTML='<b style="display:flex;justify-content:center;color:var(--blue-mid)"><svg width="26" height="26" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/></svg></b>'+E(T('Notifications'))+sub;
  const lg=[...g.children].find(x=>(x.getAttribute('onclick')||'')==='toggleLang()');
  if(lg)g.insertBefore(d,lg.nextSibling);else g.appendChild(d);}
// the old pieces leave Settings: the "Phone notifications" button, the old "Notifications" section, the "Who doesn't get notifications" row
function tidy(){const g=$('moreGrid');if(g)[...g.children].forEach(x=>{if((x.getAttribute('onclick')||'')==='exNotif()')x.remove();});}   // the other two are hidden by the style below: other files put them back when the page is drawn again
if(typeof window.renderMore==='function'){const _rm=window.renderMore;window.renderMore=function(){const r=_rm.apply(this,arguments);try{tidy();tile();}catch(e){}return r;};try{renderMore=window.renderMore;}catch(e){}}
// a tapped notification, or a jump to another page, shows its target: this page gets out of the way
['nGo','goTab'].forEach(n=>{try{const f=window[n];if(typeof f!=='function')return;const w=function(){try{if($('p35pg'))close(true);}catch(e){}return f.apply(this,arguments);};window[n]=w;
  try{if(n==='nGo')nGo=w;else goTab=w;}catch(e){}}catch(e){}});

/* ───────── the two messages a phone shows its own user before the server has seen them (index.html: pushTo, onLeave) ───────── */
// stamp(row): a row this phone writes to its own user gets the kind and, when he switched that kind off, off + read — as the server will do
function stamp(row){try{const m=M();if(!m||!row||row.to!==m.id)return row;const key=kindOf(row.msg,row.kind,row.link);row.nk=key;if(isOff(key,m)){row.off=true;row.read=true;}}catch(e){}return row;}
// muted(msg,kind,link): true = he switched this kind off → no pop-up on this phone
function muted(msg,kind,link){try{const m=M();return !!m&&isOff(kindOf(msg,kind,link),m);}catch(e){return false;}}

/* ───────── look (the approved pictures N1–N3) ───────── */
const st=document.createElement('style');st.id='p35css';st.textContent=`
#p35pg{position:fixed;inset:0;z-index:940;background:#f2f2f7;color:#111;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;font-family:inherit;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);box-sizing:border-box}
#p35pg.hid{display:none}
#p35pg *{box-sizing:border-box}
#p35pg .p35h{display:flex;align-items:center;gap:4px;padding:8px 16px 0 6px}
#p35pg .p35h b{font-size:22px;font-weight:800;line-height:1.2;letter-spacing:-.01em}
#p35pg .p35k{flex:none;width:44px;height:44px;border:0;background:transparent;color:#007aff;display:flex;align-items:center;justify-content:center;padding:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
#p35pg .p35u{padding:2px 18px 8px;font-size:14px;color:#6b7280;line-height:1.4}
#p35pg .p35g{padding:14px 20px 6px;font-size:12.5px;font-weight:700;letter-spacing:.04em;color:#6b7280;text-transform:uppercase}
#p35pg .p35c{margin:0 12px;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.05)}
#p35pg .p35r{display:flex;align-items:center;gap:12px;padding:10px 8px 10px 14px;border-top:1px solid rgba(0,0,0,.07);min-height:64px}
#p35pg .p35r:first-child{border-top:0}
#p35pg .p35i{flex:none;width:28px;text-align:center;font-size:20px;line-height:1;color:#111}
#p35pg .p35t{flex:1;min-width:0}
#p35pg .p35t b{display:block;font-size:15.5px;font-weight:650;line-height:1.25;overflow-wrap:anywhere}
#p35pg .p35t small{display:block;font-size:12.5px;color:#6b7280;margin-top:2px;line-height:1.35}
#p35pg .p35t small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#p35pg .p35t small.p35x{font-style:italic}
#p35pg .p35b{flex:none;width:62px;height:44px;border:0;background:transparent;padding:0;margin:0;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
#p35pg .p35s{display:block;width:50px;height:30px;border-radius:15px;background:#34c759;position:relative;transition:background .15s}
#p35pg .p35s:after{content:'';position:absolute;top:2px;left:22px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:left .15s}
#p35pg .p35s.p35o{background:#d1d5db}#p35pg .p35s.p35o:after{left:2px}
#p35pg .p35b:focus-visible .p35s{outline:2px solid #007aff;outline-offset:2px}
#p35pg .p35l{flex:none;margin-right:6px;font-size:12px;font-weight:700;color:#6b7280;background:rgba(0,0,0,.06);border-radius:8px;padding:6px 9px;white-space:nowrap;display:inline-flex;align-items:center;gap:1px}
#p7notif,#p15np{display:none!important}
#p35pg .p35t small.p35w{white-space:normal}
#p35pg button.p35r{width:100%;border:0;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer;margin:0}
#p35pg button.p35r+.p35r{border-top:1px solid rgba(0,0,0,.07)}html[data-theme=dark] #p35pg button.p35r+.p35r{border-color:rgba(255,255,255,.1)}
#p35pg .p35ch{flex:none;width:32px;text-align:center;color:#b5b8be;font-size:20px}
#p35pg .p35go{flex:none;min-height:44px;padding:0 18px;margin:0 6px 0 0;border:0;border-radius:12px;background:#007aff;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
#p35pg .p35f{padding:14px 20px 40px;font-size:13px;color:#6b7280;line-height:1.45}
#p35pg .p35f p{margin:0 0 8px}
#p35pg .p35e{margin:20px 12px 0;padding:22px 16px;background:#fff;border-radius:14px;text-align:center;font-size:14px;color:#6b7280}
@media (max-width:350px){#p35pg .p35r{gap:9px;padding-left:11px}#p35pg .p35i{width:24px}#p35pg .p35t b{font-size:15px}#p35pg .p35l{font-size:11px;padding:6px 6px;margin-right:3px}#p35pg .p35t small{font-size:12px}#p35pg .p35b{width:56px}#p35pg .p35h b{font-size:21px}}
html[data-theme=dark] #p35pg{background:#000;color:#f2f2f7}
html[data-theme=dark] #p35pg .p35c,html[data-theme=dark] #p35pg .p35e{background:#1c1c1e;box-shadow:none}
html[data-theme=dark] #p35pg .p35r{border-color:rgba(255,255,255,.1)}
html[data-theme=dark] #p35pg .p35i{color:#f2f2f7}
html[data-theme=dark] #p35pg .p35k{color:#0a84ff}
html[data-theme=dark] #p35pg .p35u,html[data-theme=dark] #p35pg .p35g,html[data-theme=dark] #p35pg .p35t small,html[data-theme=dark] #p35pg .p35f,html[data-theme=dark] #p35pg .p35e,html[data-theme=dark] #p35pg .p35l{color:#98989f}
html[data-theme=dark] #p35pg .p35l{background:rgba(255,255,255,.1)}
html[data-theme=dark] #p35pg .p35s{background:#30d158}html[data-theme=dark] #p35pg .p35s.p35o{background:#39393d}
@media (prefers-reduced-motion:reduce){#p35pg .p35s,#p35pg .p35s:after{transition:none}}
`;
document.head.appendChild(st);

window.P35={phoneOn,who,selfie,open,close,back,flip,tile,stamp,muted,isOff:key=>isOff(key,M()),kindOf,rows:()=>{const m=M();return m?rows(m).map(r=>({key:r.k.key,n28:r.c.n28,msg:r.c.msg,off:isOff(r.k.key,m),locked:locked(r.k,m)})):[];},KINDS,refresh,_rpc:null};
try{if($('moreGrid')&&M()){tidy();tile();}}catch(e){}
})();
