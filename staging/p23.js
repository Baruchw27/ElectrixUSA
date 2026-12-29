/* p23 — Schedule page cleanup (Baruch 11/18, ideas he picked out of 40)
   Top:   one sticky box — month + Hebrew month, a holiday line ("Thanksgiving" / "Chanukah in 17 days"), a date strip you swipe
          like an iPhone (Hebrew day, plain weather icon + temperature, a thin line that fills with how many crews are booked),
          a small "‹ 18" arrow to jump back to today once you swiped away, and one ⋯ (Copy the whole day / Same as yesterday).
          Long-press a day → make it a day off (Settings → Days off). A day off shows "No work" — no booking, no reminders.
   Crews: a crew with no job first, outlined, with "+ Book a job". Each crew: job (tap it → small box with photos, notes,
          files, tasks, "Open full job"), a plain repeat icon for an ongoing job, a grey "Day 3" tag, hours only when they are
          not the normal day, the day as a line when the crew moves mid-day, men sent elsewhere inside the crew, warnings,
          "Changed by Yossi · 9:12 AM", and one ⋯ (Send to another job · Split the crew · Copy · Change job).
          Stay late = swipe the crew left, then confirm. "3/4 in" only for crews on the app clock; the others say Fingercheck.
          Past days are read-only and show each man's hours. On a computer: 2 columns, and drag a man onto another crew.
          After a change: "Undo" for 10 seconds. */
(function(){
if(typeof D==='undefined'||typeof renderDayBoard!=='function'||window.P23)return;
const T=s=>{try{return t(s);}catch(e){return s;}};const E=s=>esc(s==null?'':String(s));
const DAY_START=480,DAY_END=1140,FRI_END=795;
const isFri=k=>new Date(k+'T12:00').getDay()===5;const endOf=k=>isFri(k)?FRI_END:DAY_END;
const addD=(k,n)=>{const d=new Date(k+'T12:00');d.setDate(d.getDate()+n);return dkey(d);};
const todayK=()=>dkey(new Date());const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes();};
const selK=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+boardDay);return dkey(d);};
const real=list=>(list||[]).filter(a=>a&&a.site&&a.start!=null);
const fine=()=>{try{return matchMedia('(pointer:fine)').matches;}catch(e){return false;}};
const wide=()=>window.innerWidth>=900;
const satB=k=>{try{return typeof satBooked==='function'?satBooked(k):D.crews.some(c=>slotHasAny(c.id+'|'+k))||loansForDay(k).length>0;}catch(e){return false;}};

/* ───────── Spanish ───────── */
Object.assign(ES,{'After 8:00 PM the Schedule opens on tomorrow':'Después de las 8:00 PM el Horario abre en mañana','After 8:00 PM the Schedule opens on the next work day':'Después de las 8:00 PM el Horario abre en el próximo día de trabajo','This is today,':'Esto es hoy,','not tomorrow.':'no mañana.','not the next work day.':'no el próximo día de trabajo.','Open until done':'Abierto hasta terminar','Not saved yet — tap Save, or ✕ to take it off':'Todavía no está guardado — toque Guardar, o ✕ para quitarlo','Not saved yet — tap Save first':'Todavía no está guardado — toque Guardar primero','%1 is not after the start (%2).':'%1 no es después del inicio (%2).','Nothing was changed.':'No se cambió nada.','Send somewhere else':'Mandar a otro trabajo','Done, back to':'Terminado, volver a','Done':'Terminado','Copy the whole day':'Copiar todo el día','Same as yesterday':'Igual que ayer','No job yet':'Todavía sin trabajo','+ Book a job':'+ Reservar un trabajo',
 'Open full job':'Abrir el trabajo','open tasks':'tareas abiertas','open task':'tarea abierta','files':'archivos','file':'archivo','No photos yet':'Todavía no hay fotos',
 'Day':'Día','Changed by':'Cambiado por','Fingercheck':'Fingercheck','in':'adentro','Stay late':'Quedarse tarde','Send home':'Mandar a casa',
 'Keep this crew late today?':'¿Dejar esta cuadrilla más tarde hoy?','Send this crew home?':'¿Mandar esta cuadrilla a casa?','They get a message.':'Reciben un mensaje.',
 'Change job':'Cambiar trabajo','Undo':'Deshacer','Undone':'Deshecho','Changed':'Cambiado','No work':'No se trabaja','No bookings · no punch-in reminders':'Sin reservas · sin recordatorios de entrada',
 'Day off':'Día libre','Days off':'Días libres','Make it a day off':'Hacerlo día libre','It is a work day':'Es día de trabajo','Turn on the days the company does not work.':'Active los días que la compañía no trabaja.',
 'Add a day off':'Agregar un día libre','Name (optional)':'Nombre (opcional)','Add':'Agregar','Upcoming holidays':'Próximos feriados','Your days off':'Sus días libres',
 'in':'en','days':'días','day':'día','Tomorrow':'Mañana','Today':'Hoy','crews booked':'cuadrillas reservadas','of':'de','No GPS fence — punch-in won\'t work':'Sin cerca GPS — no se puede marcar entrada',
 'with':'con', 'All day here':'Todo el día aquí','Back to the crew when done':'De vuelta con la cuadrilla al terminar','Stays at':'Se queda en','Follows':'Sigue a','all day':'todo el día','When done → back to':'Al terminar → de vuelta a','then back':'luego de vuelta','Back to':'De vuelta a','is there too':'también está ahí','are there too':'también están ahí','Stop after today':'Parar después de hoy','Stop from this day':'Parar desde este día','Stop it':'Parar','repeats every workday':'se repite cada día laboral',
 'Now':'Ahora','Everyone':'Todos','not on the plan':'no estaba en el plan','Then with your crew':'Luego con su cuadrilla','After a job':'Después de un trabajo','After':'Después de','After which job':'Después de cuál trabajo','after':'después de','only you':'solo usted','Back with your crew':'Vuelve con su cuadrilla','Tomorrow':'Mañana','No job scheduled':'Sin trabajo programado','With':'Con','now at':'ahora en','Pick the men who go with that crew':'Escoge los hombres que van con esa cuadrilla','Repeat':'Repetir','This day':'Este día','This week':'Esta semana','Every workday':'Cada día laboral','this week':'esta semana','every workday':'cada día laboral','nothing booked for this day':'nada reservado para este día','New':'Nuevo','Not saved yet':'Sin guardar','Save':'Guardar','till':'hasta','Up':'Subir','At a time':'A una hora','From the morning':'Desde la mañana','From':'Desde','Until':'Hasta','until':'hasta las','At':'A las','back with the crew':'vuelve con la cuadrilla','Empty = by the order · till done':'Vacío = por el orden · hasta terminar','Note for the men…':'Nota para los hombres…','Going':'En camino','sent':'enviado','Time':'Hora','Men':'Hombres','When done → back with the crew':'Al terminar → vuelve con la cuadrilla','Own day':'Día aparte','Back to crew':'Volver a la cuadrilla','Move up':'Subir','Go home':'Se van a casa','Start':'Empieza','since':'desde las','Later':'Después','Then':'Luego','First':'Primero','at':'a las','Add job':'Agregar trabajo','Search a job…':'Buscar un trabajo…','Type to search':'Escriba para buscar','Go now':'Ir ahora','Set a time':'Poner hora','Pick men':'Escoger hombres','Remove':'Quitar','Ongoing':'Continuo','there since':'aquí desde las','Done':'Terminado','Next':'Sigue','nobody punched in here':'nadie marcó aquí','Move':'Mover','to':'a','for the rest of today':'por el resto del día','for this day':'por este día','is off this day':'tiene libre este día','Staying late':'Se quedan más tarde','from':'desde',
 'This day is a day off.':'Este día es día libre.','More':'Más','When done':'Al terminar','Whole crew':'Toda la cuadrilla','then':'luego','All day here':'Todo el día aquí','Saving…':'Guardando…','Saved':'Guardado','Not saved':'No se guardó','and':'y','will be notified':'recibirá un mensaje','will be told when the day opens (7:00 AM)':'recibirá un mensaje cuando abra el día (7:00 AM)','crew leader':'líder de cuadrilla','Not sent yet — will send when online':'Todavía no se envió — se enviará cuando haya conexión','Someone else changed this day first. Open it again and try once more.':'Otra persona cambió este día primero. Ábralo otra vez e intente de nuevo.','The server did not accept this change.':'El servidor no aceptó este cambio.','Start of day':'Inicio del día','Until done':'Hasta terminar','Until a time':'Hasta una hora','All day':'Todo el día','Later':'Después','Weather':'Clima','Only the owner can change days off.':'Solo el dueño puede cambiar los días libres.'});

/* ───────── Hebrew calendar ───────── */
const HF=(()=>{try{return new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric'});}catch(e){return null;}})();
const hebCache={};
function heb(k){if(hebCache[k])return hebCache[k];let o=null;try{const p=HF.formatToParts(new Date(k+'T12:00'));const g=x=>(p.find(q=>q.type===x)||{}).value;o={d:+g('day'),m:g('month'),y:+String(g('year')).replace(/\D/g,'')};}catch(e){}return hebCache[k]=o;}
function gem(n){if(n===15)return 'ט״ו';if(n===16)return 'ט״ז';const tens=['','י','כ','ל'][Math.floor(n/10)]||'';const ones=['','א','ב','ג','ד','ה','ו','ז','ח','ט'][n%10]||'';const s=tens+ones;return s.length>1?s.slice(0,-1)+'״'+s.slice(-1):s+'׳';}
const HMHE={Tishri:'תשרי',Heshvan:'חשון',Kislev:'כסלו',Tevet:'טבת',Shevat:'שבט',Adar:'אדר','Adar I':'אדר א׳','Adar II':'אדר ב׳',Nisan:'ניסן',Iyar:'אייר',Sivan:'סיון',Tamuz:'תמוז',Av:'אב',Elul:'אלול'};
const HMEN={Tishri:'Tishrei',Heshvan:'Cheshvan',Kislev:'Kislev',Tevet:'Teves',Shevat:'Shevat',Adar:'Adar','Adar I':'Adar I','Adar II':'Adar II',Nisan:'Nisan',Iyar:'Iyar',Sivan:'Sivan',Tamuz:'Tammuz',Av:'Av',Elul:'Elul'};
/* holidays — Jewish (diaspora) and US. off:true = normally a day off (Yom Tov); the owner decides in Settings → Days off */
function jewishOn(k){const h=heb(k);if(!h)return null;const m=h.m,d=h.d;const adar=(m==='Adar'||m==='Adar II');
  if(m==='Tishri'){if(d===1||d===2)return {n:'Rosh Hashanah',off:1};if(d===10)return {n:'Yom Kippur',off:1};if(d===15||d===16)return {n:'Sukkos',off:1};if(d>=17&&d<=21)return {n:'Chol Hamoed Sukkos'};if(d===22)return {n:'Shemini Atzeres',off:1};if(d===23)return {n:'Simchas Torah',off:1};}
  if(m==='Kislev'&&d>=25)return {n:'Chanukah'};if(m==='Tevet'&&d<=2)return {n:'Chanukah'};
  if(m==='Kislev'&&d===24)return null;
  if(adar&&d===14)return {n:'Purim'};
  if(m==='Nisan'){if(d===14)return {n:'Erev Pesach'};if(d===15||d===16)return {n:'Pesach',off:1};if(d>=17&&d<=20)return {n:'Chol Hamoed Pesach'};if(d===21||d===22)return {n:'Pesach',off:1};}
  if(m==='Sivan'&&(d===6||d===7))return {n:'Shavuos',off:1};
  if(m==='Av'&&d===9)return {n:'Tisha B\'Av'};
  return null;}
function usOn(k){const d=new Date(k+'T12:00'),y=d.getFullYear(),mo=d.getMonth(),dt=d.getDate(),wd=d.getDay();
  if(mo===0&&dt===1)return {n:'New Year\'s Day'};if(mo===6&&dt===4)return {n:'Independence Day'};if(mo===11&&dt===25)return {n:'Christmas'};
  if(mo===4&&wd===1&&dt+7>31)return {n:'Memorial Day'};if(mo===8&&wd===1&&dt<=7)return {n:'Labor Day'};if(mo===10&&wd===4&&dt>=22&&dt<=28)return {n:'Thanksgiving'};return null;}
function holiday(k){return jewishOn(k)||usOn(k);}
/* the company's days off: D.daysOff = [{id:'YYYY-MM-DD', off:true|false, name}] — a record wins; no record = a work day */
// the server keeps days off by id (D.daysOff = {'2026-11-26':{...}}); a phone that made one before the first sync may hold a list
const offList=()=>{const o=D.daysOff;if(!o)return [];if(Array.isArray(o))return o.filter(Boolean);return Object.keys(o).map(k=>Object.assign({id:k},o[k]||{}));};
function dayOffRec(k){return offList().find(x=>x&&x.id===k&&!x.deleted);}
function isOff(k){const r=dayOffRec(k);return !!(r&&r.off);}
function offName(k){const r=dayOffRec(k);const h=holiday(k);return (r&&r.name)||(h&&h.n)||T('Day off');}
window.EX_isDayOff=isOff;
function nextHoliday(k){for(let i=1;i<120;i++){const x=addD(k,i);const h=holiday(x);if(h&&(h.off||/Chanukah|Purim|Thanksgiving|Christmas|Pesach|Sukkos|Shavuos|Rosh/.test(h.n))&&!(i>1&&holiday(addD(x,-1))&&holiday(addD(x,-1)).n===h.n))return {k:x,n:h.n,i};}return null;}

/* ───────── weather (open-meteo, free, no key) — Suffern office ───────── */
let WX=null;try{WX=JSON.parse(localStorage.getItem('p23wx')||'null');}catch(e){}
function wxLoad(){if(WX&&Date.now()-WX.at<3*36e5)return;if(wxLoad.busy)return;wxLoad.busy=1;
  fetch('https://api.open-meteo.com/v1/forecast?latitude=41.115&longitude=-74.149&daily=weathercode,temperature_2m_max&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=16')
   .then(r=>r.json()).then(j=>{const o={at:Date.now(),d:{}};(j.daily.time||[]).forEach((k,i)=>{o.d[k]={c:j.daily.weathercode[i],t:Math.round(j.daily.temperature_2m_max[i])};});WX=o;try{localStorage.setItem('p23wx',JSON.stringify(o));}catch(e){}
     if(document.getElementById('p23strip'))renderSched();}).catch(()=>{}).finally(()=>{wxLoad.busy=0;});}
const SVG=(p,w)=>'<svg width="'+(w||15)+'" height="'+(w||15)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const IC={sun:SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  cloud:SVG('<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/>'),
  rain:SVG('<path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>'),
  snow:SVG('<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>'),
  storm:SVG('<path d="M7 13h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 13z"/><path d="M12 14l-2 4h4l-2 4"/>'),
  rep:SVG('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',14),
  off:SVG('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M9.5 13.5l5 5M14.5 13.5l-5 5"/>',26),
  offS:SVG('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M9.5 13.5l5 5M14.5 13.5l-5 5"/>',12),
  clock:SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',20),home:SVG('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',20),
  more:SVG('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',22),warn:SVG('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',13)};
function wxIcon(c){if(c==null)return '';if(c<=1)return IC.sun;if(c<=3||c===45||c===48)return IC.cloud;if((c>=71&&c<=77)||c===85||c===86)return IC.snow;if(c>=95)return IC.storm;return IC.rain;}

/* ───────── CSS ───────── */
(function css(){const st=document.createElement('style');st.id='p23css';st.textContent=
 '.p23top{position:sticky;z-index:20;background:var(--bg,#f2f2f7);padding:6px 0 4px;margin:0 -2px}'
+'.p23box{background:var(--card,#fff);border-radius:14px;padding:8px 6px 6px;box-shadow:0 1px 2px rgba(0,0,0,.05)}'
+'html[data-theme=dark] .p23box{background:#1c1c1e}html[data-theme=dark] .p23top{background:#000}'
+'.p23hd{display:flex;align-items:center;gap:8px;padding:0 8px 2px;font-size:13px;color:var(--g4)}.p23hd b{color:inherit;font-weight:700}.p23hd .sp{flex:1}'
+'.p23hol{font-size:12.5px;color:var(--g4);padding:0 8px 4px}.p23hol b{color:var(--text,inherit);font-weight:600}'
+'.p23more{background:none;border:0;color:var(--g4);padding:2px 4px;cursor:pointer;line-height:0}'
+'.p23sw{position:relative}.p23strip{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:2px 0}.p23strip::-webkit-scrollbar{display:none}'
+'.p23d{flex:0 0 calc(100%/7);scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;gap:1px;background:none;border:0;padding:3px 0;color:inherit;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'
+'.p23d .w{font-size:11.5px;color:var(--g4)}.p23d .n{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700}'
+'.p23d.td .n{color:#d93025}.p23d.on .n{background:#d93025;color:#fff}.p23d.off .n{color:var(--g3);text-decoration:line-through}.p23d.on.off .n{background:var(--g3);color:#fff;text-decoration:none}'
+'.p23d .h{font-size:10.5px;color:var(--g3);height:13px;direction:rtl}.p23d .hn{font-size:9px;line-height:10px;color:var(--g4);height:20px;max-width:100%;overflow:hidden;text-align:center;padding:0 1px;font-weight:600}.p23d .x{height:16px;color:var(--g4);display:flex;align-items:center;gap:2px;font-size:10.5px}'
+'.p23d .l{width:24px;height:3px;border-radius:2px;background:var(--g2);overflow:hidden;margin-top:2px}.p23d .l i{display:block;height:3px;background:#5a6bd8}.p23d .l.gap i{background:#c0392b}'
+'.sc-rel.ev{background:#1f2130;color:#fff}html[data-theme=dark] .sc-rel.ev{background:#e9e9ee;color:#1c1c1e}.p23eve{font-size:13px;color:var(--g4);margin:0 2px 8px}'
+'.p23evt{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px;padding:10px 12px;border-radius:14px;background:#fdf1d6;border:1.5px solid #e9b949;font-size:14px;line-height:1.3;color:#6b4a00}.p23evt button{flex:0 0 auto;background:#1f2130;color:#fff;font-weight:700;font-size:14px;border:0;border-radius:11px;padding:10px 13px;min-height:44px;white-space:nowrap;cursor:pointer}html[data-theme=dark] .p23evt{background:#3a2f12;border-color:#8a6a1c;color:#f4dca0}html[data-theme=dark] .p23evt button{background:#e9e9ee;color:#1c1c1e}'
+'.p23back{background:var(--card,#fff);border:1.5px solid #f0c2bd;color:#d93025;font-weight:700;font-size:13px;border-radius:10px;padding:3px 8px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.12)}'
+'html[data-theme=dark] .p23back{background:#1c1c1e}.p23back.l{left:2px}.p23back.r{right:2px}'
+'.p23sum{font-size:13px;color:var(--g4);margin:8px 4px 8px}'
+'.p23list{display:grid;grid-template-columns:1fr;gap:10px}@media(min-width:900px){.p23list{grid-template-columns:1fr 1fr}}'
+'.p23c{position:relative;border-radius:14px;overflow:hidden;background:#c0392b}.p23c.home{background:#1a8a4a}'
+'.p23c .act{position:absolute;right:0;top:0;bottom:0;width:104px;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-weight:700;font-size:13px;cursor:pointer}'
+'.p23dn{margin:8px 0 2px;padding:9px 10px;border-radius:12px;background:#e6f6ec}.p23dn .t{font-size:12px;font-weight:700;color:#1a6b3a;margin:0 2px 6px}.p23dn .b{display:flex;gap:8px;flex-wrap:wrap}.p23dn button{flex:1 1 100%;border:1px solid #bfe3cb;background:#fff;color:#1a6b3a;border-radius:10px;padding:11px 8px;font-size:14px;font-weight:700;cursor:pointer}.p23dn button.ok{background:#1a8a4a;border-color:#1a8a4a;color:#fff}html[data-theme=dark] .p23dn{background:#17301f}html[data-theme=dark] .p23dn button{background:#1c1c1e;color:#7fd69c;border-color:#2e5a3c}'
+'.p23card{position:relative;background:var(--card,#fff);display:flex;gap:12px;padding:13px 12px 12px 12px;transition:transform .18s;touch-action:pan-y;min-height:100%}'
+'html[data-theme=dark] .p23card{background:#1c1c1e}.p23c.nolate{background:none}'
+'.p23rt{flex:0 0 46px;display:flex;flex-direction:column;align-items:center;gap:2px}.p23rt .sc-ring{flex:none;width:40px;height:40px}.p23rt .sc-type{font-size:8.5px;letter-spacing:.02em;line-height:1}.p23card .sc-ring{flex:0 0 40px;width:40px;height:40px}.p23w{flex:1;min-width:0}'
+'.p23a{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.p23a .ad{font-size:16.5px;font-weight:700;cursor:pointer}.p23a .rp{color:var(--g4);line-height:0}'
+'.p23tag{font-size:11px;font-weight:700;color:var(--g4);background:var(--g1);border-radius:7px;padding:2px 7px}'
+'.p23t{font-size:13px;color:var(--g4);margin-top:1px}.p23half{margin-top:12px}.p23sub{margin-left:-2px;border-radius:10px}.p23subcard{padding:4px 2px 6px 2px!important;gap:0!important}.p23sub.p23half{margin-top:12px}.p23sub.p23half .p23subcard{border-top:1px solid var(--g2);padding-top:10px!important}.p23hr{font-size:12.5px;color:var(--g4);margin-top:2px}'
+'.p23r{display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex:0 0 auto}.p23in{font-size:13px;font-weight:700}.p23in.fc{font-size:11.5px;font-weight:600;color:var(--g3)}'
+'.p23by{font-size:11.5px;color:var(--g3);margin-top:6px}.p23warn{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;color:#a3261b;background:#fdecea;border-radius:8px;padding:3px 8px;margin-top:6px}'
+'html[data-theme=dark] .p23warn{background:#4a1d19;color:#ffb4ab}'
+'.p23late{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;color:#7a4a00;background:#fff4d6;border-radius:7px;padding:2px 8px;margin-top:6px}html[data-theme=dark] .p23late{background:#4a3a10;color:#f5c26b}'
+'.p23line{margin-top:8px}.p23bar{position:relative;height:20px;border-radius:6px;background:var(--g1);overflow:hidden}.p23bar i{position:absolute;top:0;bottom:0;color:#fff;font-size:10.5px;font-weight:700;font-style:normal;padding:3px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-right:2px solid var(--card,#fff)}'
+'.p23jr .s u{display:inline-block;text-decoration:none;font-size:15px;font-weight:600;line-height:1;color:#3b82f6;margin-left:10px;padding:2px 2px 2px 6px;vertical-align:-1px;cursor:pointer}.p23jm i.br{flex-basis:100%;height:0}.p23jm input[type=time]{font:inherit;font-size:13px;font-weight:600;color:#3b82f6;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;width:auto!important;height:auto!important;color-scheme:dark}.p23jr .a q{display:block;quotes:none;font-size:10.5px;line-height:1.35;color:var(--g4);margin-top:5px;padding-left:7px;border-left:1.5px solid var(--g3);white-space:normal}.p23jr .a q:before,.p23jr .a q:after{content:none}.p23jr .s{text-align:right}.p23jr .s small{display:block;font-size:9px;font-weight:600;letter-spacing:0;text-transform:none;color:#e0a33a;margin-top:3px}.p23jr .s small.at{color:#8fb4f5}.p23jr.nw .s{color:#3b82f6}.p23jo span.on{color:#fff}.p23sv{display:flex;justify-content:space-between;align-items:center;padding:2px 0 10px;font-size:11px;color:var(--g3)}.p23sv a{font-size:13px;font-weight:700;color:#fff;background:#2563c9;border-radius:999px;padding:5px 16px;cursor:pointer}.p23jr.nj{cursor:default;border-top:0;padding-top:1px}.p23jr.nj .s.rd{color:#d93025!important}.p23jr.nj .a b{font-weight:500}.p23jr .s.rd{color:#d93025;font-size:9px}.p23sg{display:flex;border:1px solid var(--g3);border-radius:9px;overflow:hidden;margin:0 0 10px}.p23sg span{flex:1;text-align:center;font-size:12px;font-weight:600;color:var(--g4);padding:6px 4px;white-space:nowrap;cursor:pointer}.p23sg span+span{border-left:1px solid var(--g3)}.p23sg span.on{background:rgba(59,130,246,.22);color:#fff}.p23jp.wc b{font-weight:600;color:#8f8ff5}.p23gs{margin-left:9px!important;position:relative;overflow:visible!important}.p23gs:after{content:attr(data-n);position:absolute;right:-6px;top:-5px;min-width:13px;height:13px;border-radius:7px;background:#3a3a55;color:#d7d7ff;font-size:8.5px;font-weight:700;line-height:13px;text-align:center;border:1.5px solid #1c1c1e;box-sizing:content-box}.p23md{padding:12px 14px!important}.p23md-h{font-size:10.5px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--g4);margin-bottom:8px}.p23md-n{color:var(--g3);font-size:14px}.p23md-l{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--g4);border-top:1px solid var(--g2);padding:10px 0 4px;margin-top:4px}.p23md-l+.p23jl>.p23jr:first-child{padding-top:1px}.p23md-f{font-size:12px;color:var(--g4);text-align:right;margin-top:10px}.p23md-f b{color:#e0a33a;font-weight:600}.p23jr.up .a b{font-weight:500}.p23jr .a i.oy{color:#b08cff;font-weight:600;font-size:11px;letter-spacing:.02em}.p23jr.bk .a b{font-weight:500;color:var(--g5,var(--g4))}.p23jm span.aj{font-size:12px}.p23jr.up .a i{white-space:normal;overflow:visible}.p23tp{margin-top:0}.p23tp div:first-child{border-top:0;padding-top:2px}.p23tp+.p23jm em{font-size:11px;font-weight:500;color:var(--g3)}.p23nt{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:13px;color:var(--g5);background:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:0 0 9px!important;margin:0!important;outline:0}.p23nt::placeholder{color:var(--g4)}.p23g{border-radius:14px;overflow:hidden;display:flex;flex-direction:column;gap:1px;background:#000}html:not([data-theme=dark]) .p23g{background:var(--g2)}.p23g>.p23c{border-radius:0;margin:0}.p23prt .p23card{padding-top:13px;padding-bottom:12px}.p23prt .p23card{background:#19191b!important}html:not([data-theme=dark]) .p23prt .p23card{background:#fafafa!important}.p23jr.go .s{color:#3b82f6}.p23bn{font-size:12px;color:var(--g4);padding:8px 0 0}.p23nj{font-size:15px;font-weight:600;color:#d93025;padding:1px 0 9px}.p23nj+.p23jl>.p23ja{border-top:0;padding-top:0}.p23ft span.t u{text-decoration:none;color:#3b82f6;margin-left:5px}.p23ft em{font-style:normal;font-size:11px;font-weight:600;color:var(--g3);margin:0 8px 0 10px;flex:1 1 0;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.p23ft span.t{flex:none;white-space:nowrap}.p23ft .sc-avs{flex:none}.p23jo{gap:6px 10px!important;flex-wrap:wrap!important;white-space:nowrap}.p23jo .r{margin-left:auto;padding:0 2px 0 8px}.p23jo span{display:inline-flex;align-items:center;gap:4px;cursor:pointer}.p23jo svg{flex:none}.p23jo .r svg{width:14px;height:14px}.p23oh{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--g2);margin-top:12px;padding:12px 0 2px}.p23oh span{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#3b82f6}.p23oh a{font-size:12px;font-weight:600;color:var(--g4);cursor:pointer}.p23oh+.p23jr{border-top:0}.p23ft span.t{cursor:pointer}.p23f2{font-size:12px;color:var(--g4);text-align:right;margin-top:4px}.p23f2 b{font-weight:600;color:#e0a33a}.p23jm em,.p23fo em{font-style:normal;font-size:12px;font-weight:600;color:var(--g4);margin-right:2px}.p23fo{margin-top:10px}.p23hp{margin-top:10px}.p23hp div{display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-top:1px solid var(--g2);font-size:15px;font-weight:500;color:var(--g5)}.p23hp div span{white-space:nowrap}.p23hp input{font:inherit;font-size:15px;font-weight:600;color:#3b82f6;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;width:auto!important;min-width:0;height:auto!important;text-align:right;color-scheme:dark}.p23hp+.p23jm{padding-top:8px}'
+'.p23jr .a i em{font-style:normal;font-weight:600;color:#3b82f6}.p23jr .a i em.q{color:var(--g5)}.p23jm{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:0 0 10px}.p23jm span{font-size:13px;font-weight:600;color:var(--g4);border:1px solid var(--g3);border-radius:999px;padding:5px 10px;cursor:pointer}.p23jm span.on{color:#fff;border-color:#3b82f6;background:rgba(59,130,246,.22)}.p23jm a{margin-left:auto;padding:2px 0 0 8px;font-size:13px;font-weight:600;color:#3b82f6;cursor:pointer}'
+'.p23jr{display:flex;align-items:baseline;gap:10px;padding:9px 0;border-top:1px solid var(--g2);cursor:pointer}.p23jl>.p23jr:first-child{border-top:0;padding-top:1px}.p23jr .a{flex:1;min-width:0}.p23jr .a b{display:block;font-size:15px;font-weight:600;letter-spacing:-.01em;color:var(--g5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p23jr .a i{display:block;font-style:normal;font-size:12px;color:var(--g4);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p23jr .s{flex:none;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--g4)}.p23jr.dn .s,.p23jr.now .s{color:#30b96f}.p23jr.dn .a b{color:var(--g4);font-weight:500}.p23jr.dn{cursor:default}.p23ja{padding:8px 0 0;border-top:1px solid var(--g2);font-size:12px;font-weight:400;color:#8e8e93;cursor:pointer;letter-spacing:.01em}.p23ja u{text-decoration:none;color:inherit;font-weight:400}.p23jl{position:relative;z-index:2}.p23jo{display:flex;gap:13px;padding:0 0 9px;font-size:12.5px;font-weight:600;color:#3b82f6}.p23jo span{cursor:pointer;white-space:nowrap}.p23jo .r{color:#e0584b;margin-left:auto}.p23jo input{font:inherit;font-size:15px;padding:6px 8px;border:1px solid var(--g2);border-radius:8px;background:transparent;color:var(--g5)}.p23jq{border-top:1px solid var(--g2);padding-top:9px}.p23jq input{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:9px 11px;border:1px solid var(--g3);border-radius:10px;background:transparent;color:var(--g5)}.p23jp{font-size:15px;font-weight:500;color:var(--g5);padding:9px 0;border-top:1px solid var(--g2);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#p23al>.p23jp:first-child{border-top:0}.p23jp span{font-size:12px;color:var(--g4);margin-left:6px;font-weight:400}.p23jp.none{color:var(--g4);font-size:13px;cursor:default}.p23ft{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}.p23ft .sc-avs{margin:0}.p23ft>span{font-size:12px;color:var(--g4);white-space:nowrap}'
+'.p23ax{display:flex;justify-content:space-between;font-size:10px;color:var(--g3);margin-top:2px}'
+'.p23pv{margin-top:10px;border:1px solid var(--g2);border-radius:12px;padding:10px;background:var(--g1);cursor:default}.p23ph{display:flex;gap:6px;overflow:hidden}.p23ph img{width:64px;height:48px;object-fit:cover;border-radius:7px;flex:none}'
+'.p23pv .nt{font-size:13px;margin-top:8px;line-height:1.4;color:var(--text,inherit)}.p23pv .mt{font-size:12.5px;color:var(--g4);margin-top:6px}.p23pv .go{display:block;text-align:right;margin-top:8px;font-weight:700;color:var(--blue-mid,#2f6fde);background:none;border:0;width:100%;cursor:pointer;font-size:14px}'
+'.p23none{border:2px solid #d93025;border-radius:14px;background:var(--card,#fff);display:flex;gap:12px;padding:13px 12px}html[data-theme=dark] .p23none{background:#1c1c1e}'
+'.p23none .ad{font-size:16.5px;font-weight:700;color:#d93025}.p23bk{display:block;width:100%;margin-top:10px;background:#d93025;color:#fff;border:0;border-radius:10px;padding:11px;font-weight:700;font-size:15px;cursor:pointer}'
+'.p23dayoff{text-align:center;padding:26px 16px;background:var(--card,#fff);border-radius:14px;color:var(--g4)}html[data-theme=dark] .p23dayoff{background:#1c1c1e}.p23dayoff b{display:block;color:var(--text,inherit);font-size:18px;margin:6px 0 2px}'
+'.p23undo{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:9999;background:#1d1d24;color:#fff;border-radius:12px;padding:11px 14px;display:flex;gap:18px;align-items:center;font-size:14.5px;box-shadow:0 6px 20px rgba(0,0,0,.3);max-width:92vw}'
+'.p23undo button{background:none;border:0;color:#7fb2ff;font-weight:800;font-size:14.5px;cursor:pointer}'
+'.p23av[draggable=true]{cursor:grab}.p23c.drop .p23card{outline:3px dashed var(--blue,#2f6fde);outline-offset:-3px}'
+'.p23hrs{font-size:13.5px;color:var(--g4);margin-top:6px;line-height:1.5}.p23hrs b{color:var(--text,inherit);font-weight:600}'
+'.p23offl{max-height:60vh;overflow:auto}.p23o{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 2px;border-top:1px solid var(--g2);font-size:14.5px}.p23o small{display:block;color:var(--g4);font-size:12px}'
+'.p23none{border:1px solid var(--g2);border-radius:14px;padding:11px 12px;gap:10px}.p23none .ad{font-size:15px;font-weight:600;color:#b4382c}.p23bk{margin-top:8px;background:#fdeceb;color:#b4382c;border:1px solid #f3c9c5;border-radius:10px;padding:9px;font-size:14px;font-weight:600}html[data-theme=dark] .p23bk{background:#3a1f1d;color:#ff9a90;border-color:#5a2c28}'
+'.p23card{padding:10px 12px 10px 10px;gap:10px}.p23a .ad{font-size:15.5px}.p23rt .sc-ring{width:34px;height:34px}.p23c{border-radius:14px}'
+'.p23tg{flex:none;width:44px;height:26px;border-radius:13px;background:var(--g2);position:relative;border:0;cursor:pointer}.p23tg::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .15s}.p23tg.on{background:#1a8a4a}.p23tg.on::after{left:21px}'
+'.p23pn{margin:2px 0 10px;border:1px solid var(--g2);border-radius:12px;padding:2px 10px 8px;background:var(--g1)}.p23pr{padding:9px 0 2px;border-top:1px solid var(--g2)}.p23pr:first-child{border-top:0}.p23pl{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--g4);margin-bottom:6px}.p23pl .r{margin-left:auto;color:#e0584b;cursor:pointer;padding:4px 6px;line-height:0}.p23pl .r svg{width:15px;height:15px}'
+'.p23pc{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:8px}.p23pc span{display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:600;color:var(--g5);border:1px solid var(--g3);border-radius:999px;padding:6px 11px;cursor:pointer;max-width:100%;box-sizing:border-box}.p23pc span.on{color:#1d4ed8;border-color:#3b82f6;background:rgba(59,130,246,.14)}html[data-theme=dark] .p23pc span.on{color:#cfe0ff;background:rgba(59,130,246,.28)}.p23pc em{font-style:normal;font-size:12px;font-weight:600;color:var(--g4);display:inline-flex;align-items:center;gap:4px;margin-right:2px}.p23pc svg{flex:none}'
+'.p23pi{margin:0 0 8px}.p23pi input{font:inherit;font-size:15px;font-weight:600;color:var(--g5);background:transparent;border:1px solid var(--g3);border-radius:9px;padding:6px 10px;width:150px;min-width:0;max-width:100%;height:40px;line-height:26px;text-align:left;box-sizing:border-box;-webkit-appearance:none;appearance:none;display:block}.p23pi input::-webkit-date-and-time-value{text-align:left;min-width:0}.p23pi{max-width:100%;overflow:hidden}.p23sm i{font-style:normal}html[data-theme=dark] .p23pi input{color-scheme:dark}.p23pn .p23nt{border:1px solid var(--g3)!important;border-radius:9px!important;padding:7px 10px!important;margin:0 0 8px!important;background:transparent!important}.p23ps{padding:0 0 9px;font-size:13px;font-weight:500;color:#d93025;cursor:pointer}.p23pf{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid var(--g2);padding-top:9px;font-size:11px;color:var(--g3)}.p23pb{font:inherit;font-size:14px;font-weight:700;color:#fff;background:#2563c9;border:0;border-radius:999px;padding:8px 26px;cursor:pointer}'
+'.p23cf{display:flex;align-items:center;gap:6px;margin:2px 0 6px;padding:6px 9px;border-radius:9px;font-size:12.5px;font-weight:600;line-height:1.3}.p23cf svg{flex:none}.p23cf.ok{color:#1a8a4a;background:rgba(26,138,74,.14)}html[data-theme=dark] .p23cf.ok{color:#6fe09a;background:rgba(26,138,74,.25)}html[data-theme=dark] .p23cf.fail{color:#ff9a90}.p23cf.wait{color:var(--g4);background:var(--g1)}.p23cf.fail{color:#d93025;background:rgba(217,48,37,.12)}.p23pb.off{background:var(--g2);color:var(--g4);cursor:default}'
+'.p23pn{margin:2px 0 8px;padding:0;border:0;background:none}.p23sm{font-size:12px;color:var(--g4);margin:0 0 5px}.p23pj{padding:0 0 6px!important;gap:4px 1px!important;font-size:12px!important;flex-wrap:nowrap!important}.p23pj span{border-radius:999px;padding:4px 5px;gap:3px!important;border:1px solid transparent;color:#3b82f6}.p23pj span.on{color:#1d4ed8;border-color:#3b82f6;background:rgba(59,130,246,.14)}html[data-theme=dark] .p23pj span.on{color:#cfe0ff;background:rgba(59,130,246,.28)}.p23pj span.set:after{content:"";width:6px;height:6px;border-radius:50%;background:#3b82f6}.p23pj .r{border-color:transparent!important;background:none!important;padding:4px 0 4px 3px!important;margin-left:auto;flex:none;color:#e0584b!important}.p23po{border-top:1px solid var(--g2);padding-top:8px}.p23pf{margin-top:2px}.p23pf span.nag{color:var(--red);font-size:12.5px;font-weight:600;line-height:1.35}'
+'.p23sec{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--g4);margin:12px 2px 2px}';
document.head.appendChild(st);})();

/* ───────── small helpers ───────── */
const crewGuys=c=>D.emps.filter(e=>e.crew===c.id&&e.active!==false&&!e.inactive).sort((a,b)=>(b.lead?1:0)-(a.lead?1:0));
const appClockCrew=c=>crewGuys(c).some(e=>e.appClock&&String(e.clock)!=='false');
const crewNum=c=>String(c.name||'').replace(/\D+/g,'')||String(c.name||'?')[0];
function ruleFor(cid,k){try{return (rulesForCrew(cid)||[]).filter(r=>(r.from||'')<=k&&(!r.to||r.to>=k)).sort((a,b)=>String(b.from||'').localeCompare(String(a.from||'')))[0]||null;}catch(e){return null;}}
function changedBy(cid,k){let r=D.sched[cid+'|'+k];if(!r||!r.by){const ru=ruleFor(cid,k);if(ru)r=D.sched['ONG:'+cid+':'+ru.ruleId];}
  if(!r||!r.by||!r.at)return '';const d=new Date(r.at);const when=dkey(d)===todayK()?fmtT(r.at):d.toLocaleDateString(LOC(),{month:'short',day:'numeric'})+' '+fmtT(r.at);
  return T('Changed by')+' '+String(nameOf(r.by)||'').split(' ')[0]+' · '+when;}
// Baruch 11/22: Day 1, 2, 3… keeps counting across weekends — a day the crew wasn't booked anywhere (Sunday, Saturday, a day off)
// is skipped; only a day at a DIFFERENT job starts the count again (it used to restart every Monday once Sunday wasn't booked)
function dayCount(cid,k,site){let n=1,x=k;for(let i=0;i<120;i++){x=addD(x,-1);if(isOff(x))continue;
  const L=real(effectiveAsgs(cid,x));if(L.some(a=>a.site===site))n++;else if(!L.length)continue;else break;}return n;}
const fullDay=(a,k)=>a.start<=DAY_START&&(a.end==null||a.end>=endOf(k));
function lateIds(cid){const t0=new Date().toDateString();const last={};(D.goHomeLog||[]).filter(x=>x&&new Date(x.ts).toDateString()===t0).sort((a,b)=>a.ts-b.ts).forEach(x=>{last[x.who]=x;});return crewGuys({id:cid}).map(e=>e.id).filter(id=>last[id]&&last[id].kind==='late');}
function dayHours(id,k){return (D.punches||[]).filter(p=>p&&p.who===id&&p.in!=null&&dkey(new Date(p.in))===k&&!p.voided&&!p.rejected&&(typeof payCounts!=='function'||payCounts(p))&&(p.out||p.away)).reduce((s,p)=>s+punchDur(p),0);}
function sitePhotos(s){const L=[];(s.files||[]).forEach(f=>{if(f&&f.kind==='img'&&(f.d||f.url))L.push({src:f.d||f.url,ts:f.ts||0});});(s.notes||[]).forEach(n=>{if(n&&n.photo)L.push({src:n.photo,ts:n.ts||0});});
  (D.jobs||[]).forEach(j=>{if(j.site!==s.id)return;(j.photos||[]).forEach(p=>{const src=typeof p==='string'?p:(p&&(p.d||p.url));if(src)L.push({src,ts:(p&&p.ts)||j.ts||0});});});return L.sort((a,b)=>b.ts-a.ts);}
const COLS=['#4a5bd8','#8e57d6','#1a8a6a','#c27a12','#2a7fb8'];

/* ───────── state ───────── */
const P={pv:null,swiped:null,stripX:null,jo:null,jt:false,add:null,aqv:'',pm:false,pmSel:[],mn:null,hr:null,hrS:null,hrE:null,lt:null,tF:null,tU:null,pmW:'now',pmT:null,draft:null,rp2:false,pt:false,pu:false,jx:null,ctx:null,pe:null,sav:false,conf:null,po:null};
const shut=()=>{P.jo=null;P.ja=false;P.jt=false;P.pm=false;P.pmSel=[];P.add=null;P.aqv='';P.mn=null;P.hr=null;P.hrS=null;P.hrE=null;P.lt=null;P.tF=null;P.tU=null;P.pmW='now';P.pmT=null;P.draft=null;P.rp2=false;P.pt=false;P.pu=false;P.jx=null;P.ctx=null;P.pe=null;P.sav=false;P.po=null;P.nag=null;};

/* ───────── top box ───────── */
function stripDays(k){const out=[];const t0=todayK();const from=addD(k<t0?k:t0,-21);const to=addD(k>t0?k:t0,60);for(let x=from;x<=to;x=addD(x,1)){const wd=new Date(x+'T12:00').getDay();if(wd===6&&!satB(x)&&x!==k)continue;out.push(x);}return out;}
/* Baruch 12/29: "every night when I do the schedule for tomorrow it still gives me today till 12" — Sunday–Thursday from 8:00 PM the
   Schedule opens on the next work day (for the people who make the schedule). Going to another day by hand stays free; on today a
   yellow strip says so. Friday and Saturday nothing changes. After midnight everything is as always. */
const EVE_H=20;
const eveOn=()=>{try{const d=new Date();return d.getDay()<=4&&d.getHours()>=EVE_H&&schedCanEdit();}catch(e){return false;}};
const eveNext=()=>{let k=addD(todayK(),1);for(let i=0;i<10&&(isOff(k)||(new Date(k+'T12:00').getDay()===6&&!satB(k)));i++)k=addD(k,1);return k;};
const offOf=k=>{const a=new Date();a.setHours(12,0,0,0);return Math.round((new Date(k+'T12:00')-a)/864e5);};
let eveSet=null;   // {day: the evening it was opened on, k: the day it opened}
function eveOpen(){try{if(!eveOn())return;const k=eveNext();boardDay=offOf(k);P.stripX=null;eveSet={day:todayK(),k:k};}catch(e){}}
function eveMidnight(){try{if(eveSet&&eveSet.day!==todayK()){if(selK()===addD(eveSet.k,1))boardDay=0;eveSet=null;}}catch(e){}}   // the page stayed open past midnight: the day it showed is now "today"
function eveBar(k,t0,ed){if(!ed||!eveOn())return '';const nx=eveNext();const tm=nx===addD(t0,1);
  if(k===nx&&eveSet&&eveSet.k===k)return '<div class="p23eve">'+E(T(tm?'After 8:00 PM the Schedule opens on tomorrow':'After 8:00 PM the Schedule opens on the next work day'))+'</div>';
  if(k===t0)return '<div class="p23evt"><span><b>'+E(T('This is today,'))+'</b> '+E(T(tm?'not tomorrow.':'not the next work day.'))+'</span><button type="button" onclick="boardPick(\''+nx+'\')">'+E(tm?T('Tomorrow'):new Date(nx+'T12:00').toLocaleDateString(LOC(),{weekday:'short',day:'numeric'}))+' ›</button></div>';
  return '';}
function topBox(k){const t0=todayK();const d=new Date(k+'T12:00');const h=heb(k);const N=D.crews.length||1;
  const rel=k===t0?T('Today'):k===addD(t0,1)?T('Tomorrow'):k===addD(t0,-1)?T('Yesterday'):'';
  const cell=x=>{const dd=new Date(x+'T12:00');const hh=heb(x);const off=isOff(x);const n=D.crews.filter(c=>slotHasAny(c.id+'|'+x)).length;const w=WX&&WX.d&&WX.d[x];const hol=holiday(x);
    return '<button type="button" class="p23d'+(x===k?' on':'')+(x===t0?' td':'')+(off?' off':'')+'" data-k="'+x+'"><span class="w">'+E(T(DN[dd.getDay()]).slice(0,3))+'</span><span class="n">'+dd.getDate()+'</span>'
      +'<span class="h">'+(hh?gem(hh.d):'')+'</span><span class="hn">'+(hol?E(hol.n):'')+'</span><span class="x">'+(off?IC.offS:(w?wxIcon(w.c)+'<span>'+w.t+'°</span>':''))+'</span>'
      +(off||dd.getDay()===6?'<span class="l" style="visibility:hidden"></span>':'<span class="l'+(n<N&&x>=t0?' gap':'')+'"><i style="width:'+Math.round(n/N*100)+'%"></i></span>')+'</button>';};
  const ed=schedCanEdit();
  return '<div class="p23top" id="p23top"><div class="sc-head" style="margin-bottom:6px"><div><div class="sc-wd">'+E(d.toLocaleDateString(LOC(),{weekday:'long'}))+(h?' · <span dir="rtl">'+gem(h.d)+' '+(HMHE[h.m]||'')+'</span>':'')+'</div><div class="sc-md">'+E(d.toLocaleDateString(LOC(),{month:'long',day:'numeric'}))+(rel?'<span class="sc-rel'+(k===t0?' td':(ed&&eveOn()&&k===eveNext()?' ev':''))+'">'+E(rel)+'</span>':'')+'</div></div>'
    +'<div style="margin-left:auto;display:flex;align-items:center;gap:8px"><button type="button" class="p23back" style="display:none" id="p23back" onclick="P23.today()"></button>'+(ed&&k>=t0&&!isOff(k)?'<button type="button" class="p23more" aria-label="More" onclick="P23.dayMenu(\''+k+'\')">'+IC.more+'</button>':'')+'</div></div>'+eveBar(k,t0,ed)
    +'<div class="p23box"><div class="p23sw"><div class="p23strip" id="p23strip">'+stripDays(k).map(cell).join('')+'</div></div></div></div>';}

/* ───────── crew cards ───────── */
const ringT=(c,html)=>'<div class="p23rt">'+html+'<span class="sc-type '+(c.type==='finish'?'f':'r')+'">'+E(T(c.type==='finish'?'Finishing':'Rough'))+'</span></div>';
function avs(guys,k,isT,today,dragOk,tap){return '<div class="sc-avs">'+guys.map(g=>{const st=scDayState(g,isT,today,k);return '<span class="sc-av p23av '+st.k+'" title="'+E(g.name)+'"'+(dragOk?' draggable="true" data-emp="'+E(g.id)+'"':'')+(tap?' onclick="'+tap(g)+'"':'')+'>'+scInit(g.name)+'</span>';}).join('')+'</div>';}
function lineBar(list,k){// Baruch 11/18: the bar runs past the end of the day when a job does (a move at 6:47 PM must show)
  const L=list.slice().sort((a,b)=>a.start-b.start);const endB=Math.max(endOf(k),...L.map(a=>a.end!=null?a.end:a.start+60));const span=endB-DAY_START;let i=0;
  const segs=L.map((a,j)=>{const nx=L[j+1];const s=Math.max(a.start,DAY_START),e=Math.min(a.end!=null?a.end:(nx?nx.start:endB),endB);const l=(s-DAY_START)/span*100,w=Math.max(4,(e-s)/span*100);
    return '<i style="left:'+l.toFixed(1)+'%;width:'+w.toFixed(1)+'%;background:'+COLS[(i++)%COLS.length]+'" title="'+E(siteName(a.site))+' · '+E(slotAsgLabel(a,k))+'">'+scAddr(a.site).a+'</i>';}).join('');
  const mid=endB>endOf(k)?endOf(k):Math.round((DAY_START+endB)/2);return '<div class="p23line"><div class="p23bar">'+segs+'</div><div class="p23ax"><span>'+fMin(DAY_START)+'</span><span>'+fMin(mid)+'</span><span>'+fMin(endB)+'</span></div></div>';}
// Baruch 11/18: on today, the crew's job is where they should be NOW — the latest booking that has started (a move later in the
// day takes over the card); before the first start, the first one. Other days: the first booking, as before.
// Baruch 12/1 (the picture he OK'd): the crew card IS the day's list of jobs. Every job the same size, no numbers; the word on
// the right says where it stands (Done · Now · Next · Later) — from the men's own punches. One quiet line under the name: the
// real times when done, "since" while there, else the town. "+ Add job" opens a search on the card; tapping a job opens its
// few choices under it (Go now · Set a time · Pick men · Remove).
const fnm=g=>String(g.name||'').split(' ')[0];
// the small row of names: Everyone, or tap who (used by Pick men, Stay late and the hours)
function chipRow(guys,allFn,doneFn,lab,mid){const sel=new Set(P.pmSel||[]);const allOn=!sel.size||sel.size===guys.length;
  return '<div class="p23jm" onclick="event.stopPropagation()">'+(lab?'<em>'+E(lab)+'</em>':'')+'<span class="'+(allOn?'on':'')+'" onclick="'+allFn+'">'+E(T('Everyone'))+'</span>'+guys.map(g=>'<span class="'+(!allOn&&sel.has(g.id)?'on':'')+'" onclick="P23.pmT(\''+jsq(g.id)+'\','+guys.length+')">'+E(fnm(g))+'</span>').join('')+(mid&&!allOn?mid:'')+'<a onclick="'+doneFn+'">'+E(T('Done'))+'</a></div>';}
const hh0=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
// Baruch 12/1 (S15): a small sign before each choice — arrow = Go now, up arrow, clock, person; Remove is a red ✕
const JI=(d)=>'<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const JIC={aft:JI('<path d="M3.5 3v5.5h8.5M9 5.2 12.3 8.5 9 11.8"/>'),rep:JI('<path d="M12.6 8a4.6 4.6 0 1 1-1.5-3.4"/><path d="M11.6 2.4v2.6H9"/>'),go:JI('<path d="M2.5 8h10M9 4.2 12.8 8 9 11.8"/>'),up:JI('<path d="M8 13.5v-10M4.2 7 8 3.2 11.8 7"/>'),time:JI('<circle cx="8" cy="8" r="5.6"/><path d="M8 4.9V8l2.1 1.4"/>'),men:JI('<circle cx="8" cy="5.4" r="2.5"/><path d="M3.2 13.4c.5-2.6 2.4-4 4.8-4s4.3 1.4 4.8 4"/>'),x:JI('<path d="M4 4l8 8M12 4l-8 8"/>')};
// Baruch 12/2: one man's day as ONE list in the order he does it — the crew's jobs, with his own jobs put where they belong:
// a job "after <crew job>" right after it, a job at a time by its time, a job with no time right after his previous own job
// Baruch 12/3 9:23 AM (Luis at 110 E Willow all day, his Home said "Then: 9 Summit"): a man's own job that starts with the day, has no
// "Until" and is the last thing on his list IS his day — he does not go back to his crew, so the crew's jobs are not on his list.
// A job that starts later (John at 1 PM) or has an Until still ends with "back with the crew".
function allDayOwn(cid,own,k){try{if(!own||!own.length)return false;const L=own.slice().sort((a,b)=>a.start-b.start);const a=L[L.length-1];const st0=P26.crewHours(cid,k).st;
  if(a.with)return false;if(a.stay===true)return true;if(a.stay===false)return false;   // Baruch 12/3 9:29 AM: his own choice on the job wins (All day here / Back to the crew when done); the rule below is only the starting guess
  return !a.seq&&!a.after&&!a.until&&!a.home&&L[0].start<=st0&&(L.length===1||L.slice(0,-1).every(x=>x.end!=null));}catch(e){return false;}}
function dayMerge(asgs,own){const M=asgs.map(a=>Object.assign({},a));let last=-1;own.forEach(o=>{const x=Object.assign({},o,{_own:true});let at=-1;
    const ai=o.after?M.findIndex(a=>!a._own&&a.site===o.after):-1;
    if(ai>=0){at=ai+1;while(at<M.length&&M[at]._own)at++;}else if(o.seq&&last>=0)at=last+1;else{at=0;M.forEach((a,i)=>{if(a.start<o.start||(a.start===o.start&&a._own))at=i+1;});}
    M.splice(at,0,x);last=at;});return M;}
// Baruch 12/3 (ONE panel): adding a job and tapping a booked job open the SAME panel — four rows, always visible, the current answer lit:
// Time · Men · When done · More (note, repeat, up). Closed rows keep their grey line. Changes to a booked job apply in place (same P26 functions as before);
// a new job is saved once with Save.
// a man's job keeps its panel open after a change even though its id (site + start) changed: found again by site + first man
const pnSame=(cid,k,a,gm)=>{const j=P.jx;return !!(P.jo&&j&&j.cid===cid&&j.k===k&&j.site===a.site&&(j.gm?(gm&&gm.some(g=>g.id===j.m)):(!gm&&a.id===j.id)));};
const pnChip=(l,on,fn)=>'<span'+(on?' class="on"':'')+' onclick="'+fn+'">'+l+'</span>';
const pnRow=(ic,lab,chips,more,right)=>'<div class="p23pr"><div class="p23pl">'+ic+E(T(lab))+(right||'')+'</div><div class="p23pc">'+chips+'</div>'+(more||'')+'</div>';
const pnIn=(v,fn,warn)=>{const f=fn.replace(/this\.value\)$/,"this.value,'~')");return '<div class="p23pi"><input type="time" value="'+E(v)+'" oninput="'+f+'" onchange="'+f+'" onblur="P23.pnB()"></div>'+(warn||'');};
// Baruch 12/7: which crew / day / man the open panel is about (a new job = the draft, a booked job = P.ctx) — for the time check under the "At a time" input
const chkOf=()=>{const d=P.draft,x=P.ctx;if(d)return {cid:d.cid,k:d.k,man:d.sec&&String(d.sec).split(',').length===1?String(d.sec):null};return x?{cid:x.cid,k:x.k,man:x.man||null}:null;};
const twOf=v=>{try{const c=chkOf();return c?P26.twHtml(c.cid,c.k,c.man,v,"P23.pn('f','%v')"):'';}catch(e){return '';}};
const twBad=v=>{try{const c=chkOf();return !!(c&&P26.atBlock(c.cid,c.k,c.man,v));}catch(e){return false;}};
// Baruch 12/9: an Until that is not after the start cannot be saved — said under the Until time itself (it used to be dropped without a word, or shown as a passing toast)
const hmOf=v=>{const q=/^(\d\d):(\d\d)$/.exec(v||'');return q?(+q[1])*60+(+q[2]):null;};
// when the open panel's job starts, if that is a real time (At a time · Start of day); null = its turn in the order, no clock time to compare with
const stOf=()=>{try{const d=P.draft,x=P.ctx,pe=P.pe||{};if(d){if(d.tm==='at')return hmOf(d.from);if(d.tm==='start'){const c=chkOf();const sel=d.sel||[];return P26.winOf(c.cid,c.k,c.man||(sel.length===1?sel[0]:null)).st;}return null;}
  if(!x)return null;if(pe.t)return pe.t.kind==='at'?hmOf(pe.t.at):null;return x.cur.tm==='at'?x.cur.st:null;}catch(e){return null;}};
const unOf=()=>{const d=P.draft,x=P.ctx,pe=P.pe||{};if(d)return d.until?hmOf(d.until):null;if(!x)return null;if(pe.d)return pe.d.mode==='until'?hmOf(pe.d.at):null;return pe.t&&x.cur.dv==='until'?hmOf(x.cur.untilVal):null;};
const uwBad=()=>{const st=stOf(),u=unOf();return st!=null&&u!=null&&u<=st?{st,u}:null;};
const uwHtml=()=>{const b=uwBad();if(!b)return '';try{P26.twCss();}catch(e){}return '<div class="p26tw blk" data-uw role="alert" onclick="event.stopPropagation()"><span>'+E(T('%1 is not after the start (%2).').replace('%1',fMin(b.u)).replace('%2',fMin(b.st)))+'</span></div>';};
// where a new Until starts: an hour after the job starts (inside the day), not "now + 30 minutes" (2:30 AM when the day is planned at night)
const unDef=(cid,k,man,st,fallback)=>{try{const w=P26.winOf(cid,k,man);const s0=st!=null?st:(k===todayK()&&nowMin()>w.st&&nowMin()<w.en?nowMin():w.st);const v=Math.ceil((s0+60)/15)*15;return hh0(Math.min(v,Math.max(w.en,s0+15),23*60+45));}catch(e){return fallback;}};
const unsaved=()=>!!(P.draft||(P.pe&&Object.keys(P.pe).length));
// a tap somewhere else on the board while a job is not saved yet: the job stays, and its panel says what to do (it used to disappear without a word)
const hold=()=>{if(!unsaved()||P.sav||!document.querySelector('#todayBoard .p23pn .p23pf'))return false;   // only a job whose panel is on the screen (another day's forgotten draft holds nothing)
  P.nag=T(P.draft?'Not saved yet — tap Save, or ✕ to take it off':'Not saved yet — tap Save first');renderSched();try{const f=document.querySelector('#todayBoard .p23pf');if(f)f.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}return true;};
function pnPanel(X){const open=P.po||'';const tm=X.tm,V=X.d;const tt=v=>{const m=/^(\d\d):(\d\d)$/.exec(v||'');return m?fMin((+m[1])*60+(+m[2])):'';};const ad=s=>scAddr(s).a.replace(/&amp;/g,'&');
  // 1 · Time choices
  let c1='';if(X.tStart)c1+=pnChip(E(T('Start of day')),tm==='start',"P23.pn('t','start')");
  if(X.tNow)c1+=pnChip(E(T('Now')),tm==='now',"P23.pn('t','now')");
  if(X.tLater)c1+=pnChip(E(T('Later')),tm==='later',"P23.pn('t','later')");
  (X.afters||[]).forEach(s=>{c1+=pnChip(E(T('After'))+' '+scAddr(s).a,tm==='after'&&X.afterOn===s,"P23.pn('t','after','"+jsq(s)+"')");});
  c1+=pnChip(E(T('At a time')),tm==='at',"P23.pn('t','at')");
  const o1='<div class="p23pc">'+c1+'</div>'+(tm==='at'?pnIn(X.atVal,"P23.pn('f',this.value)",twOf(X.atVal)):'');
  // 2 · Men
  let o2='';if(X.mShow){let m=X.noAll?'':pnChip(E(T('Whole crew')),X.mAll,"P23.pn('m','')");X.guys.forEach(g=>{m+=pnChip(E(fnm(g)),!X.mAll&&X.mSel.has(g.id),"P23.pn('m','"+jsq(g.id)+"')");});o2='<div class="p23pc">'+m+'</div>';}
  // 3 · When done
  let c3=V.all?'':pnChip(E(V.next?T('Until done')+' → '+scAddr(V.next).a:T('All day')),V.cur==='done',"P23.pn('d','done')");   // last job of the day = they are there all day; a later job = until done, then that one
  if(V.all)c3+=pnChip(E(T('All day')),V.cur==='all',"P23.pn('d','all')");   // men-only part, no later job: "All day" and "Back to crew" are the two answers (the default chip is not drawn)
  c3+=pnChip(E(T('Until a time')),V.cur==='until',"P23.pn('d','until')");
  V.earlier.forEach(s=>{c3+=pnChip(E(T('Back to'))+' '+scAddr(s).a,V.cur==='back'&&V.ret===s,"P23.pn('d','back','"+jsq(s)+"')");});
  if(V.crewBack)c3+=pnChip(E(T('Back to crew')),V.cur==='crew',"P23.pn('d','crew')");
  if(V.wcr)c3+=pnChip(E(T('Follows'))+' '+E(V.wcr.name),V.cur==='follows',"P23.pn('d','follows','"+jsq(V.wcr.id)+"')");
  const o3='<div class="p23pc">'+c3+'</div>'+(V.cur==='until'?pnIn(V.untilVal,"P23.pn('u',this.value)",uwHtml()):'');
  // 4 · More: note, repeat, up
  let o4='<input class="p23nt" onclick="event.stopPropagation()" placeholder="'+E(T('Note for the men…'))+'" value="'+E(X.note||'')+'" maxlength="200" onchange="P23.pn(\'n\',this.value)">';
  if(X.rep)o4+='<div class="p23pc"><em>'+JIC.rep+E(T('Repeat'))+'</em>'+[['day','This day'],['week','This week'],['ong','Every workday']].map(y=>pnChip(E(T(y[1])),X.rep.cur===y[0],"P23.pn('r','"+y[0]+"')")).join('')+'</div>'+(X.rep.stop?'<div class="p23ps" onclick="event.stopPropagation();P26.stopAt('+X.rep.A+','+(X.rep.isT?1:0)+')">'+E(T(X.rep.isT?'Stop after today':'Stop from this day'))+'</div>':'');
  if(X.canUp||X.upN)o4+='<div class="p23pc">'+(X.canUp?'<span aria-label="'+E(T('Move up'))+'" onclick="P23.pn(\'up\')">'+JIC.up+E(T('Up'))+'</span>':'')+(X.upN?'<em>'+E(T('Up'))+' ×'+X.upN+'</em>':'')+'</div>';
  // the grey line: the current answers in words (updates as choices are staged)
  const sm=[];if(X.mShow)sm.push(X.mAll?T('Whole crew'):X.guys.filter(g=>X.mSel.has(g.id)).map(fnm).join(', '));
  sm.push(tm==='start'?T('Start of day').toLowerCase()+(X.stReal!=null?' ('+fMin(X.stReal)+')':''):tm==='now'?T('Now').toLowerCase():tm==='later'?T('Later').toLowerCase():tm==='at'?T('at')+' <i data-ta>'+tt(X.atVal)+'</i>':T('after')+' '+(X.afterOn?ad(X.afterOn):''));
  sm.push(V.cur==='done'?(V.next?T('Until done').toLowerCase()+', '+T('then')+' '+ad(V.next):T('All day').toLowerCase()):V.cur==='stays'?T('Stays at')+' '+ad(V.site):V.cur==='all'?T('All day').toLowerCase():V.cur==='until'?T('until')+' <i data-ua>'+tt(V.untilVal)+'</i>':V.cur==='back'?T('Back to')+' '+(V.ret?ad(V.ret):''):V.cur==='crew'?T('Back to crew').toLowerCase():T('with')+' '+(V.wcr?E(V.wcr.name):''));
  if(X.rep&&X.rep.cur==='week')sm.push(T('this week'));if(X.rep&&X.rep.cur==='ong')sm.push(T('every workday'));if(X.upN)sm.push(T('Up')+' ×'+X.upN);
  // which chips carry an answer that is not the default (a small dot)
  const set={t:tm==='at'||tm==='now'||tm==='later'||(tm==='after'&&!!X.tExpl),m:X.mSet!=null?X.mSet:X.mShow&&!X.mAll,d:V.cur!==(V.dflt||'done')&&V.cur!=='stays',o:!!(X.note||X.upN||(X.rep&&X.rep.cur!=='day'))};
  const cp=(k,ic,lab,sub)=>'<span class="'+(open===k?'on':'')+(set[k]&&open!==k?' set':'')+'" onclick="event.stopPropagation();P23.pn(\'o\',\''+k+'\')">'+ic+E(T(lab))+'</span>';
  let h='<div class="p23pn" onclick="event.stopPropagation()"><div class="p23sm">'+sm.filter(Boolean).map(z=>/<i data-[tu]a>/.test(z)?z.replace(/^(.*?)(<i data-[tu]a>.*<\/i>)$/,(m,a,b)=>E(a)+b):E(z)).join(' · ')+'</div><div class="p23jo p23pj">'+cp('t',JIC.time,'Time')+(X.mShow?cp('m',JIC.men,'Men'):'')+cp('d',JIC.aft,'When done')+cp('o','','More')
    +'<span class="r" role="button" aria-label="'+E(T('Remove'))+'" onclick="event.stopPropagation();'+X.rm+'">'+JIC.x+'</span></div>';
  if(open==='t')h+='<div class="p23po">'+o1+'</div>';else if(open==='m'&&X.mShow)h+='<div class="p23po">'+o2+'</div>';else if(open==='d')h+='<div class="p23po">'+o3+'</div>';else if(open==='o')h+='<div class="p23po">'+o4+'</div>';
  const sv=X.sv;if(sv.on)h+='<div class="p23pf"><span'+(P.nag?' class="nag" role="alert"':'')+'>'+E(P.nag||T('Not saved yet'))+'</span><button type="button" class="p23pb'+(sv.saving?' off':'')+'"'+(sv.saving?' disabled':'')+' onclick="event.stopPropagation();'+sv.fn+'">'+E(sv.saving?T('Saving…'):T('Save'))+'</button></div>';
  return h+'</div>';}
const cfHtml=cf=>'<div class="p23cf '+cf.kind+'" onclick="event.stopPropagation()">'+(cf.kind==='ok'?SVG('<path d="M5 12.5l4.5 4.5L19 7"/>',15):cf.kind==='fail'?IC.warn:'')+'<span>'+E(cf.kind==='wait'&&!cf.text?T('Saving…'):cf.text)+'</span></div>';
const cfMatch=(cid,k,a,sec)=>{const cf=P.conf;return !!(cf&&!cf.shown&&cf.cid===cid&&cf.k===k&&cf.site===a.site);};
function jobList(c,asgs,k,ed,extra,GR,sec){const cfRow=(cid,k,a,sc)=>{if(!cfMatch(cid,k,a,sc))return '';P.conf.shown=true;return cfHtml(P.conf);};const t0=todayK(),isT=k===t0,past=k<t0;const guys=crewGuys(c);const ids=new Set(guys.map(g=>g.id));const dayS=new Date(k+'T12:00').toDateString();
  const Pn=(isT||past)?(D.punches||[]).filter(p=>p&&!p.deleted&&!p.voided&&ids.has(p.who)&&new Date(p.in).toDateString()===dayS):[];
  const tm=ms=>new Date(ms).toLocaleTimeString((()=>{try{return LOC();}catch(e){return 'en-US';}})(),{hour:'numeric',minute:'2-digit'});const hm=ms=>{const m=Math.round(ms/60000);return (m>=60?Math.floor(m/60)+'h ':'')+(m%60)+'m';};
  // Baruch 12/1: a job for only some of the men stays on the same list, in its place, with their names — no second block.
  // A man with his "own day" gets his own short list (own = that man), same rows.
  const items=sec?asgs.map(a=>({a,men:sec.men})):asgs.map(a=>({a})).concat((GR||[]).map(G=>({a:G.a,men:G.men}))).sort((x,y)=>(x.a.start-y.a.start)||((x.men?0:1)-(y.men?0:1)));
  const dS=new Date(k+'T12:00');dS.setHours(0,0,0,0);const nm=nowMin();
  let nextSet=false,first=true;const A="'"+jsq(c.id)+"','"+k+"'";
  const info=items.map((it,i)=>{const a=it.a,gm=it.men;const gid=gm?new Set(gm.map(g=>g.id)):null;const wS=a.with?new Set(real(slotAsgs(a.with+'|'+k)).map(x=>x.site).concat([a.site])):null;const ps=Pn.filter(p=>(wS?wS.has(p.site):p.site===a.site)&&(!gid||gid.has(p.who))&&(!sec||(sec.one&&!a._own)||p.in>=dS.getTime()+(a.start-30)*60000));const open=ps.filter(p=>!p.out);const ad=scAddr(a.site);let st='',cls='',sub='';
    if(open.length){st=T('Now');cls='now';sub=P.ro?ad.b.replace(/&amp;/g,'&'):T('since')+' '+tm(Math.min(...ps.map(p=>p.in)));}
    else if(ps.length){st=T('Done');cls='dn';const a1=Math.min(...ps.map(p=>p.in)),b1=Math.max(...ps.map(p=>p.out));sub=P.ro?ad.b.replace(/&amp;/g,'&'):tm(a1)+' – '+tm(b1)+' · '+hm(b1-a1);}
    else{if(past){cls='dn';st='';}else if(isT){st=nextSet?T('Later'):T('Next');nextSet=true;}else st=i?T('Then'):T('First');
      sub=a.after&&!P.ro?T('after')+' '+scAddr(a.after).a.replace(/&amp;/g,'&'):[ad.b.replace(/&amp;/g,'&'),(!a.timed&&!gm&&!a.seq&&i>0?T('from')+' '+fMin(a.start):'')].filter(Boolean).join(' · ');}
    if(!gm&&first&&extra){sub+=(sub?' · ':'')+extra;}if(!gm)first=false;
    // Baruch 12/3: a man put on a job STAYS at that job; when another crew is booked there too the row says so by itself ("with Crew 3")
    let wOC=false;
    if(gm&&!a.with&&cls!=='done'){try{const oc=D.crews.filter(x=>x.id!==c.id&&real(slotAsgs(x.id+'|'+k)).some(y=>y.site===a.site));if(oc.length){sub+=(sub?' · ':'')+T('with')+' '+oc.map(x=>x.name).join(', ');wOC=true;}}catch(e){}}
    if(a.with){const wc=D.crews.find(x=>x.id===a.with);if(wc){const A2=real(slotAsgs(a.with+'|'+k)).sort((x,y)=>x.start-y.start);const cur=open.length?{site:open[open.length-1].site}:curAsg(A2,k);ad.a=E(T('With')+' '+wc.name);const at=cur?scAddr(cur.site).a.replace(/&amp;/g,'&'):'';sub=cls==='now'?[T('now at')+' '+at,sub].filter(Boolean).join(' · '):at;}}
    return {it,a,gm,ad,st,cls,sub,open};});
  // a man who was sent and has not clocked in there yet is "Going" (not Next / Later)
  if(sec&&isT){let gi=-1;info.forEach((x,i)=>{if(!x.cls&&!x.a.seq&&x.a.start<=nm&&(!sec.one||x.a._own))gi=i;});if(gi>=0&&!info.some(x=>x.cls==='now')){const x=info[gi];x.st=T('Going');x.cls='go';x.sub=P.ro?x.ad.b.replace(/&amp;/g,'&'):T('sent')+' '+fMin(x.a.start);let n=0;info.forEach(y=>{if(!y.cls){y.st=n++?T('Later'):T('Next');}});}}
  // Baruch 12/3: in a man's part the rows stay in time order; a job he has not been to that comes BEFORE the one he is at (or is going to) is not "Next" — it just sits there grey, no label
  if(sec&&isT){const ix=info.findIndex(x=>x.cls==='now'||x.cls==='go');if(ix>0){let n=0;info.forEach((y,j)=>{if(y.cls&&y.cls!=='dn skip')return;if(j<ix){y.cls='dn skip';y.st='';}else{y.cls='';y.st=n++?T('Later'):T('Next');}});}}
  const whenMid=(exS)=>{const at=P.pmW==='at';const CJ=real(slotAsgs(c.id+'|'+k)).filter(a=>!a.with&&a.site!==exS).sort((a,b)=>a.start-b.start);const af=P.pmW==='after';if(af&&CJ.length&&!CJ.some(a=>a.site===P.pmA))P.pmA=CJ[CJ.length-1].site;const dflt=hh0(Math.min(Math.ceil((nm+30)/30)*30,23*60+30));/* Baruch 12/3 (Luis booked at 12:16 AM got "Later" = a 9:00 place in the order): before 5 AM the day has not started — planning it is "From the morning", there is no Now / Later yet */const live=isT&&nm>=300;if(!live&&P.pmW==='later')P.pmW='now';return '<i class="br"></i><span class="'+(P.pmW==='now'?'on':'')+'" onclick="P23.pmW(\'now\')">'+E(T(live?'Now':'From the morning'))+'</span>'+(live?'<span class="'+(P.pmW==='later'?'on':'')+'" onclick="P23.pmW(\'later\')">'+E(T('Later'))+'</span>':'')+'<span class="'+(at?'on':'')+'" onclick="P23.pmW(\'at\',\''+dflt+'\')">'+E(T('At a time'))+'</span>'+(at?'<input type="time" value="'+E(P.pmT||dflt)+'" onchange="P23.pmTm(this.value)">':'')+(af&&CJ.length?'<i class="br"></i>'+CJ.map(a=>'<span class="aj'+(P.pmA===a.site?' on':'')+'" onclick="P23.pmA(\''+jsq(a.site)+'\')">'+scAddr(a.site).a+'</span>').join(''):'');};
  const exPanel=(x,i,canUp,canRep,isOng)=>{const a=x.a,gm=x.gm,cls=x.cls;const ref=gm?'g:'+a.site+':'+a.start:a.id;
    const st0=(()=>{try{return P26.crewHours(c.id,k).st;}catch(e){return DAY_START;}})();const live=isT&&nm>=st0;const dflt=isT?hh0(Math.min(Math.ceil((nm+30)/30)*30,23*60+30)):'13:00';
    const CJ=real(slotAsgs(c.id+'|'+k)).filter(y=>!y.with&&y.site!==a.site).sort((p,q)=>p.start-q.start);const cs=[...new Set(CJ.map(y=>y.site))];
    const pvS=i>0&&!info[i-1].gm&&info[i-1].a.site!==a.site?info[i-1].a.site:'';const pe=P.pe||{};
    const nowLike=live&&!a.timed&&!a.seq&&!a.after&&a.start>st0&&a.start<=nm+1;
    // what the booking says now (saved): at a time · after a job · now · later (old) · start of day
    const tm0=a.timed?'at':a.after?'after':nowLike?'now':a.seq?(gm?'later':(i>0?'after':'start')):(a.start>st0?'at':'start');
    const ids0=gm?gm.map(g=>g.id):[];const msel=new Set(pe.men?pe.men:ids0);const toPart=!gm&&!!pe.men&&pe.men.length>0&&pe.men.length<guys.length;
    const ownB=sec?[...new Set(info.slice(0,i).map(y=>y.a.site).filter(z=>z!==a.site))].reverse():[];const secL=sec?[...new Set(ownB.concat(cs))]:[];   // a man's own part: his own earlier jobs first (latest first), then the crew job
    const afters=sec?secL:(gm||toPart)?cs:(pvS?[pvS]:[]);const afterOn0=a.after||(!gm&&tm0==='after'?pvS:'');
    const manX=gm?(gm.length===1?gm[0].id:null):(sec&&sec.men.length===1?sec.men[0].id:null);const atVal0=((a.seq||a.after)&&!a.timed)?hh0((()=>{try{return P26.atStart(c.id,k,manX,a.id);}catch(e){return 13*60;}})()):hh0(a.start);   // 12/7: a saved job shows its own time (the placeholder start of a 'then' job does not count)
    const wcr=gm?(a.with?D.crews.find(y=>y.id===a.with):D.crews.find(y=>y.id!==c.id&&real(slotAsgs(y.id+'|'+k)).some(z=>z.site===a.site))):null;
    const dvS=a.with?'follows':a.stay===true?'all':a.ret?'back':(a.until&&a.end!=null)?'until':a.stay===false?'crew':'done';
    const lastG=!!gm&&i===info.length-1;const dfD=lastG?(allDayOwn(c.id,real(loansFor(gm[0].id,k)),k)?'all':'crew'):'done';
    const dv0=dvS==='done'?dfD:dvS;   // nothing stored on a men-only last job: light what the card already does (allDayOwn)
    const untilVal0=a.until&&a.end!=null?hh0(a.end):unDef(c.id,k,manX,(a.timed||tm0==='start'||tm0==='at')?a.start:null,dflt);
    // the staged choices (not saved until Save) lie over the saved answers
    let tm=tm0,afterOn=afterOn0,atVal=atVal0;if(pe.t){tm=pe.t.kind;afterOn=pe.t.arg||'';if(pe.t.at)atVal=pe.t.at;}
    let dv=dv0,ret=a.ret||'',untilVal=untilVal0;if(pe.d){dv=pe.d.mode;ret=pe.d.mode==='back'?pe.d.arg:'';if(pe.d.mode==='until')untilVal=pe.d.at||untilVal0;}
    const earlier=sec?secL.slice(0,3):gm?cs.slice():[...new Set(info.slice(0,i).filter(y=>!y.gm&&y.a.site!==a.site).map(y=>y.a.site))];if(a.ret&&!earlier.includes(a.ret))earlier.push(a.ret);
    let upN=0;if(canUp){for(let j=i-1;j>=0&&!info[j].cls&&(sec||(!gm&&!info[j].gm));j--)upN++;}const upDone=pe.up||0;
    const note0=a.note||'';const rep0=isOng?'ong':'day';
    P.ctx={cid:c.id,k,man:manX,ref,gm:!!gm,sec:!!sec,ids:ids0,site:a.site,isOng,upMax:upN,cur:{st:a.start,tm:tm0,afterOn:afterOn0,atVal:atVal0,dv:dv0,ret:a.ret||'',untilVal:untilVal0,note:note0,rep:rep0,dflt}};
    const dirty=!!(pe.t||pe.men||pe.d||pe.note!=null||pe.rep||pe.up);
    return pnPanel({stReal:(tm==='start'&&tm0==='start'&&a.start!==DAY_START)?a.start:null,tExpl:!!(a.after||pe.t),tStart:!!gm||i===0||toPart,tNow:live&&((cls!=='now'&&cls!=='go')||tm==='now'),tLater:tm==='later'&&!pe.t,afters,tm,afterOn,atVal,rm:'P26.rm('+A+",'"+jsq(ref)+"')",
      mShow:guys.length>1,mAll:!sec&&(!msel.size||msel.size===guys.length),noAll:!!sec,mSet:sec?!!pe.men:null,mSel:msel,guys,
      d:{cur:dv,dflt:dfD,wcr,site:a.site,next:info[i+1]?info[i+1].a.site:'',all:!!gm&&i===info.length-1,earlier,ret,crewBack:!!gm,untilVal},
      note:pe.note!=null?pe.note:note0,rep:canRep?{cur:pe.rep||rep0,stop:isOng&&!(ruleFor(c.id,k)||{}).to,A,isT}:null,canUp:upN>upDone,upN:upDone,sv:{on:dirty,saving:P.sav,fn:"P23.pn('s')"}});};
  let rows=info.map((x,i)=>{const {it,a,gm,ad,st,cls,sub,open}=x;
    let who='';if(gm&&!sec)who='<em>'+E(gm.map(fnm).join(', '))+'</em>';else if(sec&&!sec.hideNames)who=E(gm.map(fnm).join(', '));
    const ref=gm?'g:'+a.site+':'+a.start:a.id;const key=c.id+'|'+k+'|'+ref;const op=ed&&(P.jo===key||pnSame(c.id,k,a,gm));const can=ed&&cls!=='dn';const R=A+",'"+jsq(ref)+"'";
    const isOng=!sec&&!gm&&(()=>{try{return !!ruleFor(c.id,k)&&!D.sched[c.id+'|'+k];}catch(e){return false;}})();const canRep=!sec&&!gm&&asgs.length===1&&!(GR&&GR.length);
    const pv=info[i-1];const canUp=!!pv&&!cls&&!pv.cls&&(!!sec||(!gm&&!pv.gm));
    let o='';if(op){P.jx={cid:c.id,k,site:a.site,id:a.id,m:gm?gm[0].id:null,gm:!!gm};P.jo=key;P.ctx={cid:c.id,k,ref,gm:!!gm,sec:!!sec,ids:gm?gm.map(g=>g.id):[],site:a.site};o=exPanel(x,i,canUp,canRep,isOng);}
    return '<div class="p23jr '+cls+'"'+(can?' onclick="event.stopPropagation();P23.jo(\''+jsq(key)+'\')"':(P.ro?' onclick="openFolder(\''+jsq(a.site)+'\')"':''))+'><span class="a"><b>'+ad.a+'</b><i>'+who+(who&&sub?' · ':'')+E(sub)+'</i>'+(sec&&sec.one&&a._own&&!/ (with|con) [^·]*$/.test(sub)?'<i class="oy">'+E(((sec.oth&&sec.oth(a))||[]).join(', ')||T('only you'))+'</i>':'')+(a.note?'<q>'+E(noteT(a))+'</q>':'')+'</span><span class="s">'+E(st)+(cls!=='dn'&&cls!=='now'&&a.timed?'<small class="at">'+E(T('at')+' '+fMin(a.start))+'</small>':'')+(cls!=='dn'&&a.until&&a.end!=null?'<small>'+E(T('till')+' '+fMin(a.end))+'</small>':'')+'</span></div>'+cfRow(c.id,k,a,sec)+o;});
  // Baruch 12/1: the list follows the day as it really goes — a job the men clocked in at that was never planned shows by
  // itself (grey "not on the plan"), in the place where it happened
  if(!sec&&(isT||past)&&!P.ro){try{const known=new Set(items.map(it=>it.a.site));guys.forEach(g=>real(loansFor(g.id,k)).forEach(a=>known.add(a.site)));
    const U={};Pn.forEach(p=>{if(!p.site||known.has(p.site))return;(U[p.site]=U[p.site]||[]).push(p);});
    const extra=Object.keys(U).map(site=>{const ps=U[site];const open=ps.filter(p=>!p.out);const ad=scAddr(site);const a1=Math.min(...ps.map(p=>p.in));let st,cls,sub;
      if(open.length){st=T('Now');cls='now';sub=T('since')+' '+tm(a1);}else{st=T('Done');cls='dn';const b1=Math.max(...ps.map(p=>p.out));sub=tm(a1)+' – '+tm(b1)+' · '+hm(b1-a1);}
      const who=ps.length&&new Set(ps.map(p=>p.who)).size<guys.length?[...new Set(ps.map(p=>p.who))].map(id=>{const g=guys.find(x=>x.id===id);return g?fnm(g):'';}).filter(Boolean).join(', ')+' · ':'';
      return {t:a1,cls,h:'<div class="p23jr up '+cls+'"><span class="a"><b>'+ad.a+'</b><i>'+E(who+sub)+' · <em class="q">'+E(T('not on the plan'))+'</em></i></span><span class="s">'+E(st)+'</span></div>'};}).sort((x,y)=>x.t-y.t);
    if(extra.length){let at=info.findIndex(x=>!x.cls||x.cls==='go');if(at<0)at=rows.length;const nowAt=info.findIndex(x=>x.cls==='now');const dn=extra.filter(x=>x.cls==='dn'),nw=extra.filter(x=>x.cls!=='dn');
      rows.splice(at,0,...nw.map(x=>x.h));if(dn.length)rows.splice(nowAt>=0&&nowAt<at?nowAt:at,0,...dn.map(x=>x.h));}}catch(e){console.warn(e);}}
  // Baruch 12/1: a NEW job is not saved the moment you pick it — it opens with the same choices as any job (go now, up, time,
  // men, note); play with them, then Save sends it once
  let drafting=false;
  const secKey=sec?sec.men.map(g=>g.id).join(','):'';
  if(ed&&P.draft&&P.draft.cid===c.id&&P.draft.k===k&&(P.draft.sec||'')===secKey){drafting=true;const d=P.draft;let mu=0;for(let i=info.length-1;i>=0&&!info[i].cls&&(sec||!info[i].gm);i--)mu++;d.maxUp=mu;const up=Math.min(d.up||0,mu);
    const ad=scAddr(d.site);if(sec&&!(d.sel||[]).length)d.sel=sec.men.map(g=>g.id);const sel=d.sel||[];const part=!sec&&sel.length>0&&sel.length<guys.length;const tt=v=>{const m=/^(\d\d):(\d\d)$/.exec(v||'');return m?fMin((+m[1])*60+(+m[2])):'';};
    const empty=!sec&&!info.length;const rp=empty?(d.rep||'day'):'day';d.hasJobs=!empty;
    const st0=(()=>{try{return P26.crewHours(c.id,k).st;}catch(e){return DAY_START;}})();const live=isT&&nm>=st0;const dflt=isT?hh0(Math.min(Math.ceil((nm+30)/30)*30,23*60+30)):'13:00';
    const CJ=real(slotAsgs(c.id+'|'+k)).filter(y=>!y.with&&y.site!==d.site).sort((p,q)=>p.start-q.start);let cs=[...new Set(CJ.map(y=>y.site))];
    if(sec)cs=[...new Set(info.map(y=>y.a.site).filter(z=>z!==d.site).reverse().concat(cs))];   // a man's own part: his own jobs first (latest first), then the crew job
    // "After X" on a whole-crew job = it goes up past every job that comes after X (the same Up as before)
    d.upFor={};if(!sec){const L=info.filter(y=>!y.gm);L.forEach((y,j)=>{d.upFor[y.a.site]=Math.min(L.length-1-j,mu);});}
    if(!d.tm){if(sec&&live){d.tm='now';d.go=true;d.w='now';}else{d.tm=(sec||!empty)?'after':'start';if(d.tm==='start')d.w='start';}}   // a man's part while the day runs: Now
    const afterOn=d.tm==='after'?(d.af||(sec?cs[0]:cs[cs.length-1])||''):'';
    const wc0=d.with&&D.crews.find(x=>x.id===d.with);const wcrD=sec?null:(wc0||(part?D.crews.find(x=>x.id!==c.id&&real(slotAsgs(x.id+'|'+k)).some(z=>z.site===d.site)):null))||null;
    const dfD=((part||!!sec)&&!up)?(d.tm==='start'?'all':'crew'):'done';   // a new men-only job saved as Start of day = their whole day (allDayOwn), any other time = back to the crew
    const dv=d.pu?'until':d.wf?'follows':d.done==='all'?'all':d.done==='back'?'back':d.done==='crew'?'crew':d.until?'until':dfD;
    const earlier=sec?cs.slice(0,3):cs.slice(0,Math.max(0,cs.length-up));
    const timeTxt=d.tm==='at'?T('at')+' '+tt(d.from):d.tm==='after'&&afterOn&&!(empty)&&(d.af||sec||part)?T('after')+' '+scAddr(afterOn).a.replace(/&amp;/g,'&'):d.tm==='now'?T('Now'):d.tm==='start'&&!empty?T('Start of day'):'';
    const sub=[ad.b.replace(/&amp;/g,'&'),rp==='week'?T('this week'):rp==='ong'?T('every workday'):'',part?guys.filter(g=>sel.includes(g.id)).map(fnm).join(', '):'',timeTxt].filter(Boolean).join(' · ');
    const wc=d.wf?wc0:null;let h='<div class="p23jr nw"><span class="a"><b>'+(wc?E(T('With')+' '+wc.name):ad.a)+'</b><i>'+E((sec?guys.filter(g=>sel.includes(g.id)).map(fnm).join(', ')+' · ':'')+(wc?ad.a.replace(/&amp;/g,'&')+' · ':'')+sub)+'</i>'+(d.note?'<q>'+E(d.note)+'</q>':'')+'</span><span class="s">'+E(T('New'))+(d.from?'<small class="at">'+E(T('at')+' '+tt(d.from))+'</small>':'')+(d.until?'<small>'+E(T('till')+' '+tt(d.until))+'</small>':'')+'</span></div>';
    h+=pnPanel({tExpl:!!d.af,tStart:true,tNow:live,afters:cs,tm:d.tm,afterOn,atVal:d.from||(()=>{try{return hh0(P26.atStart(c.id,k,chkOf().man));}catch(e){return dflt;}})(),rm:'P23.dX()',mShow:guys.length>1,mAll:!sec&&(!sel.length||sel.length===guys.length),noAll:!!sec,mSet:sec?!(sel.length===sec.men.length&&sec.men.every(g=>sel.includes(g.id))):null,mSel:new Set(sel),guys,
      d:{cur:dv,dflt:dfD,wcr:wcrD,site:d.site,next:up>0&&info[info.length-up]?info[info.length-up].a.site:'',all:(part||!!sec)&&!up,earlier,ret:d.ret||'',crewBack:part||!!sec,untilVal:d.until||unDef(c.id,k,sec&&sec.men.length===1?sec.men[0].id:(part&&sel.length===1?sel[0]:null),d.tm==='at'?hmOf(d.from):null,dflt)},
      note:d.note||'',rep:empty?{cur:rp}:null,canUp:mu>up&&!d.with,upN:up,sv:{on:true,saving:P.sav,fn:'P23.dSave()'}});
    rows.splice(rows.length-up,0,h);}
  rows=rows.join('');
  let add='';if(ed&&!drafting){const ak=c.id+'|'+k+(sec?'|'+sec.men.map(g=>g.id).join(','):'');if(P.add===ak)add='<div class="p23jq" onclick="event.stopPropagation()"><input id="p23aq" placeholder="'+E(T('Search a job…'))+'" autocomplete="off" oninput="P23.aq(this.value)" value="'+E(P.aqv||'')+'"><div id="p23al">'+addPicks(c.id,k,sec&&sec.men.map(g=>g.id).join(','))+'</div></div>';
    else add='<div class="p23ja" onclick="event.stopPropagation();P23.add(\''+jsq(ak)+'\')"><u>＋</u> '+E(T('Add job'))+'</div>';}
  return '<div class="p23jl">'+rows+add+'</div>';}
function addPicks(cid,k,emp){const qv=String(P.aqv||'').trim().toLowerCase();let L;try{L=qv?P26.find(qv):P26.recent(cid,k);}catch(e){L=[];}
  const have=new Set((emp?real(loansFor(emp.split(',')[0],k)):real(slotAsgs(cid+'|'+k))).map(a=>a.site));L=L.filter(s=>s&&(qv||!have.has(s.id))).slice(0,qv?8:5);
  // Baruch 12/1: "With crew N" — a man works together with another crew for the day
  // Baruch 12/3: go to another job and come back — the earlier jobs of the day are offered first as "Back to …"
  let B='';if(!emp&&!qv){try{const A0=real(slotAsgs(cid+'|'+k)).sort((a,b)=>a.start-b.start);if(A0.length>1){const lastS=A0[A0.length-1].site;const seen=new Set();B=A0.slice(0,-1).filter(a=>a.site!==lastS&&!seen.has(a.site)&&seen.add(a.site)).reverse().map(a=>'<div class="p23jp" onclick="event.stopPropagation();P23.dNew(\''+jsq(cid)+'\',\''+k+'\',\''+jsq(a.site)+'\')"><b style="font-weight:500;color:var(--g5)">'+E(T('Back to'))+'</b> '+scAddr(a.site).a+'</div>').join('');}}catch(e){}}
  // Baruch 12/3 1:25 AM: "With crew N" stays on the list; after picking it the card asks, right there: he stays at that job, or he follows that crew all day
  let W='';if(!emp){try{const cc=D.crews.find(x=>x.id===cid);if(cc&&crewGuys(cc).length>1)W=D.crews.filter(x=>x.id!==cid).sort((a,b)=>(+crewNum(a)||0)-(+crewNum(b)||0)).map(x=>{const A=real(slotAsgs(x.id+'|'+k)).sort((a,b)=>a.start-b.start);const cur=curAsg(A,k);if(!cur)return '';const nm=T('With')+' '+x.name;if(qv&&nm.toLowerCase().indexOf(qv)<0)return '';
      return '<div class="p23jp wc" onclick="event.stopPropagation();P23.dNew(\''+jsq(cid)+'\',\''+k+'\',\''+jsq(cur.site)+'\',\'\',\''+jsq(x.id)+'\')"><b>'+E(nm)+'</b><span>'+scAddr(cur.site).a+'</span></div>';}).join('');}catch(e){}}
  if(!L.length&&!W&&!B)return '<div class="p23jp none">'+E(T(qv?'No jobs found':'Type to search'))+'</div>';
  return B+W+L.map(s=>{const p=String(s.name||'').split(',');return '<div class="p23jp" onclick="event.stopPropagation();'+(emp?'P23.dNew(\''+jsq(cid)+'\',\''+k+'\',\''+jsq(s.id)+'\',\''+jsq(emp)+'\')':'P23.dNew(\''+jsq(cid)+'\',\''+k+'\',\''+jsq(s.id)+'\')')+'">'+E(p[0].trim())+'<span>'+E((p[1]||'').trim())+'</span></div>';}).join('');}
// Baruch 11/18: on today, the crew's job is where they should be NOW — the latest booking that has started (a move later in the
// day takes over the card); before the first start, the first one. Other days: the first booking, as before.
// Baruch 12/1: the day's jobs as a list in order (1, 2, 3) — done / here now / next come from the men's own punches, with the
// real times; the planned time shows small only for a job they have not reached yet
function curAsg(asgs,k){if(!asgs.length)return null;if(k!==todayK())return asgs[0];const nm=nowMin();const st=asgs.filter(a=>a.start<=nm);return st.length?st[st.length-1]:asgs[0];}
function preview(siteId){const s=D.sites.find(x=>x.id===siteId);if(!s)return '';const ph=sitePhotos(s).slice(0,5);const notes=(s.notes||[]).filter(n=>n&&(n.text||n.txt)).sort((a,b)=>(b.ts||0)-(a.ts||0));
  const files=(s.files||[]).filter(f=>f&&f.kind!=='img').length+((s.links||[]).length||0);const tasks=(D.jobs||[]).filter(j=>j&&j.site===s.id&&!exFut(j)&&j.status!=='done'&&!j.deleted).length;
  return '<div class="p23pv" onclick="event.stopPropagation()">'+(ph.length?'<div class="p23ph">'+ph.map(p=>'<img loading="lazy" src="'+E(safeSrc?safeSrc(p.src):p.src)+'" alt="">').join('')+'</div>':'<div class="mt">'+E(T('No photos yet'))+'</div>')
   +(notes[0]?'<div class="nt">📝 '+E(String(notes[0].text||notes[0].txt).slice(0,160))+'</div>':'')
   +'<div class="mt">'+[files?files+' '+E(T(files===1?'file':'files')):'',tasks?tasks+' '+E(T(tasks===1?'open task':'open tasks')):''].filter(Boolean).join(' · ')+'</div>'
   +'<button type="button" class="go" onclick="event.stopPropagation();openFolder(\''+jsq(s.id)+'\')">'+E(T('Open full job'))+' ›</button></div>';}
function crewCard(c,k){const t0=todayK();const isT=k===t0,past=k<t0;const today=new Date().toDateString();const ed=schedCanEdit()&&!past;const guys=crewGuys(c);
  const asgs=real(slotAsgs(c.id+'|'+k)).sort((a,b)=>a.start-b.start);let a0=curAsg(asgs,k);
  // Baruch 12/1: with several jobs today, the card's title is the job the men are punched in at now (not the one the clock time says)
  if(isT&&asgs.length>1){const ids=new Set(guys.map(g=>g.id));const op=(D.punches||[]).filter(p=>p&&!p.deleted&&!p.out&&ids.has(p.who)&&new Date(p.in).toDateString()===today).sort((x,y)=>y.in-x.in)[0];const hit=op&&asgs.find(x=>x.site===op.site);if(hit)a0=hit;}
  const aPrev=a0&&asgs.indexOf(a0)>0?asgs[asgs.indexOf(a0)-1]:null;const app=appClockCrew(c);
  const st=guys.map(g=>scDayState(g,isT,today,k));const on=st.filter(x=>x.k==='in').length;
  const s0=a0&&D.sites.find(x=>x.id===a0.site);const ad=a0?scAddr(a0.site):{a:'',b:''};
  const days=a0?dayCount(c.id,k,a0.site):1;const ong=a0&&(a0.ongoing||!!ruleFor(c.id,k)&&!D.sched[c.id+'|'+k]);
  let h='';   // Baruch 12/1: no big title — the card is the list of the day's jobs (the first job no longer shows twice)
  // Baruch 12/1 (noon): the card DIVIDES by itself. A man sent to another job gets his own part of the card — his job(s), his
  // circle, his hours — until he is done there (clocked in and out); then he is back with the crew and the card is one again.
  const dayS0=new Date(k+'T12:00');dayS0.setHours(0,0,0,0);const cids=new Set(guys.map(g=>g.id));
  const PT=(isT||past)?(D.punches||[]).filter(p=>p&&!p.deleted&&!p.voided&&cids.has(p.who)&&new Date(p.in).toDateString()===new Date(k+'T12:00').toDateString()):[];
  const doneAt=(g,a)=>{if(past)return true;if(!isT)return false;if(a.with)return !!(a.until&&a.end!=null&&nowMin()>=a.end);const from=dayS0.getTime()+(a.start-30)*60000;const ps=PT.filter(p=>p.who===g.id&&p.site===a.site&&p.in>=from);if(a.until&&a.end!=null&&nowMin()>=a.end&&!ps.some(p=>!p.out))return true;return ps.length>0&&!ps.some(p=>!p.out);};
  const LN={};guys.forEach(g=>{LN[g.id]=real(loansFor(g.id,k)).slice().sort((a,b)=>a.start-b.start);});
  const away=g=>!past&&LN[g.id].some(a=>!doneAt(g,a));
  const SM={};guys.filter(away).forEach(g=>{const sg=LN[g.id].map(a=>a.site+'@'+a.start).join(',');(SM[sg]=SM[sg]||{L:LN[g.id],men:[]}).men.push(g);});
  const secs=Object.values(SM).sort((x,y)=>x.L[0].start-y.L[0].start);
  const top=guys.filter(g=>!away(g));const topIds=new Set(top.map(g=>g.id));
  // Baruch 12/3: a man booked to leave LATER (at a time, or after a job) is still with his crew until then — his circle stays
  // in the crew's row with a small line ("John, Gabriel · 43 Rockwood at 1:00 PM, then back"); his own part stays below.
  const notYet=g=>{if(past||!away(g))return false;const a=LN[g.id].find(x=>!doneAt(g,x));if(!a||a.with)return false;if(PT.some(p=>p.who===g.id&&p.site===a.site))return false;
    if(a.seq||a.after)return true;const st0=(()=>{try{return P26.crewHours(c.id,k).st;}catch(e){return DAY_START;}})();return a.start>st0&&(!isT||a.start>nowMin());};
  const soon=asgs.length?guys.filter(notYet):[];
  // jobs of men who are back with the crew (or a past day) stay on the crew's list as a line with their names
  const main=new Set(asgs.map(a=>a.site));const moved={};top.forEach(g=>{LN[g.id].filter(a=>!main.has(a.site)).forEach(a=>{const gk=a.site+'|'+a.start+'|'+(a.end==null?'':a.end);(moved[gk]=moved[gk]||{a,men:[]}).men.push(g);});});
  // Baruch 12/1: a crew with no job is the same calm card — one grey line and Add job (no red button, no separate Book screen)
  if(!asgs.length&&!past&&!(P.draft&&P.draft.cid===c.id&&P.draft.k===k&&!P.draft.sec))h+='<div class="p23jr dn nj"><span class="a"><b>'+E(T('No job yet'))+'</b><i>'+E(T('nothing booked for this day'))+'</i></span><span class="s rd">●</span></div>';
  h+=jobList(c,asgs,k,ed,[ong?T('Ongoing'):'',days>1?T('Day')+' '+days:''].filter(Boolean).join(' · '),Object.values(moved));
  if(past){const hrs=guys.map(g=>({g,h:dayHours(g.id,k)})).filter(x=>x.h>0);const tot=hrs.reduce((s,x)=>s+x.h,0);
    h+='<div class="p23hrs">'+(hrs.length?hrs.map(x=>'<b>'+E(x.g.name.split(' ')[0])+(x.g.lead?' ★':'')+'</b> '+x.h.toFixed(1)+' h').join(' · '):E(T('No hours')))+'</div>';
    return {html:'<div class="p23c nolate" data-crew="'+E(c.id)+'"><div class="p23card">'+ringT(c,scRing(c,0,0,false))+'<div class="p23w">'+h+'</div><div class="p23r"><span class="p23in">'+(tot?tot.toFixed(1)+' h':'')+'</span></div></div></div>'};}
  const inTxt0=isT?(app?(nowMin()>=420&&nowMin()<=endOf(k)+120?on+'/'+guys.length+' '+(lang()==='es'?'adentro':'in'):''):'Fingercheck'):'';
  const MH=(()=>{try{return P26.manHours(c.id,k);}catch(e){return {};}})();const CH=(()=>{try{return P26.crewHours(c.id,k);}catch(e){return {st:480,en:endOf(k)};}})();
  const hh=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  // the bottom line of a part: its men and its hours (tap the hours › to change them)
  const footH=(men,hk,isSec)=>{let o='';const same=men.length&&men.every(g=>MH[g.id]&&MH[g.id].st===MH[men[0].id].st&&MH[g.id].en===MH[men[0].id].en);const x=isSec&&men[0]&&MH[men[0].id]?MH[men[0].id]:(secs.length&&same?MH[men[0].id]:CH);const dh=fMin(x.st)+' – '+fMin(x.en);
    const gst=isSec?'':(()=>{try{return D.emps.filter(e=>e&&!e.inactive&&e.crew!==c.id&&real(loansFor(e.id,k)).some(a=>a.with===c.id&&!(a.until&&a.end!=null&&isT&&nowMin()>=a.end))).map(e=>{const hc=D.crews.find(x=>x.id===e.crew);return '<span class="sc-av p23av p23gs '+scDayState(e,isT,today,k).k+'" data-n="'+E(hc?crewNum(hc):'')+'" title="'+E(e.name)+'">'+scInit(e.name)+'</span>';}).join('');}catch(e){return '';}})();
    o+='<div class="p23ft">'+avs(men,k,isT,today,ed&&fine()&&wide()).replace(/<\/div>$/,gst+'</div>')+(!isSec&&inTxt0&&inTxt0!=='Fingercheck'&&!wide()?'<em>'+E(inTxt0)+'</em>':'')+'<span'+(ed?' class="t" onclick="event.stopPropagation();P23.hr(\''+jsq(hk)+'\')"':'')+'>'+E(dh)+(ed?'<u>›</u>':'')+'</span></div>';
    if(!isSec){const G={};men.forEach(g=>{const y=MH[g.id];if(y)(G[y.st+'-'+y.en]=G[y.st+'-'+y.en]||{y,men:[]}).men.push(g);});
      Object.values(G).filter(q=>x===CH||q.y!==x&&!(q.y.st===x.st&&q.y.en===x.en)).forEach(q=>{o+='<div class="p23f2">'+E(q.men.map(fnm).join(', '))+' <b>'+E(q.y.st===CH.st?(lang()==='es'?'hasta las':'till')+' '+fMin(q.y.en):fMin(q.y.st)+' – '+fMin(q.y.en))+'</b></div>';});}
    if(ed&&P.hr===hk){o+='<div class="p23hp" onclick="event.stopPropagation()"><div><span>'+E(T('Start'))+'</span><input type="time" value="'+hh(P.hrS==null?x.st:P.hrS)+'" onchange="P23.hrV(\'s\',this.value)"></div><div><span>'+E(T('Go home'))+'</span><input type="time" value="'+hh(P.hrE==null?x.en:P.hrE)+'" onchange="P23.hrV(\'e\',this.value)"></div></div>'
        +(!isSec&&men.length>1?chipRow(men,'P23.pmNone()','P23.hrGo()'):'<div class="p23jm" onclick="event.stopPropagation()"><a onclick="P23.hrGo()">'+E(T('Done'))+'</a></div>');}
    return o;};
  const fk=c.id+'|'+k;
  if(top.length||asgs.length){h+=footH(top.concat(soon),fk+'|'+(secs.length?top.map(g=>g.id).join('+'):''),false);
    const SG={};soon.forEach(g=>{const a=LN[g.id].find(x=>!doneAt(g,x));const gk=a.site+'|'+a.start+'|'+(a.after||'');(SG[gk]=SG[gk]||{a,men:[]}).men.push(g);});
    Object.values(SG).forEach(q=>{const a=q.a;const nm=scAddr(a.site).a.replace(/&amp;/g,'&');const back=LN[q.men[0].id].filter(x=>!doneAt(q.men[0],x)).length===1;h+='<div class="p23f2" style="text-align:left;font-size:12px;color:#8e8e93!important">'+E(q.men.map(fnm).join(', '))+' · <b style="font-weight:400;color:#8e8e93!important">'+E(nm+(a.after?' '+T('after')+' '+scAddr(a.after).a.replace(/&amp;/g,'&'):a.timed||!a.seq?' '+T('at')+' '+fMin(a.start):'')+(back?', '+T('then back'):''))+'</b></div>';});}
  if(ed&&isT&&P.lt===c.id&&!secs.length)h+=chipRow(guys,'P23.pmNone()','P23.lateGo()',T('Stay late'));
  const late=(isT?lateIds(c.id):[]).filter(id=>topIds.has(id));if(late.length)h+='<div class="p23late">'+IC.clock.replace('width="20" height="20"','width="13" height="13"')+' '+E(T('Staying late'))+(()=>{try{const t0=new Date().toDateString();const u=late.map(id=>{const L=(D.goHomeLog||[]).filter(x=>x&&x.who===id&&new Date(x.ts).toDateString()===t0).sort((a,b)=>b.ts-a.ts)[0];return L&&L.until!=null?+L.until:null;}).filter(x=>x!=null);return u.length?' · '+E(lang()==='es'?'hasta las':'till')+' '+E(fMin(Math.max(...u))):'';}catch(e){return '';}})()+(late.length<top.length?' · '+late.map(id=>String(nameOf(id)).split(' ')[0]).join(', '):'')+'</div>';
  // Baruch 12/3: the green "Open until done" box is gone. The only way to close an open job is the quiet grey "Done" on its row (nothing else — tracker, clock or server — closes it)
  // warnings
  const w=[];try{if(crewHasConflict(c.id,k))w.push(...crewConflictMsgs(c.id,k));}catch(e){}
  if(app&&a0){asgs.forEach(a=>{const s=D.sites.find(x=>x.id===a.site);if(s&&(s.lat==null||s.lng==null))w.push(scAddr(a.site).a.replace(/&amp;/g,'&')+': '+T('No GPS fence — punch-in won\'t work'));});}
  guys.forEach(g=>{try{if(D.timeoff.find(r=>r.who===g.id&&r.status==='approved'&&r.from<=k&&r.to>=k))w.push(g.name.split(' ')[0]+' '+T('is off this day'));}catch(e){}});
  w.forEach(x=>{h+='<div class="p23warn">'+IC.warn+E(x)+'</div><br>';});if(w.length)h=h.replace(/<br>$/,'');
  if(schExp.has(c.id)&&isT)h+='<div class="sc-more">'+guys.map((g,i)=>'<div class="sc-p"><span class="sc-av '+st[i].k+'">'+scInit(g.name)+'</span><span class="sc-pn">'+E(g.name)+(g.lead?' <em>'+E(T('Lead'))+'</em>':'')+'</span><span class="sc-ps '+st[i].k+'">'+E(st[i].txt)+'</span></div>').join('')+'</div>';
  if(P.pv===c.id&&a0)h+=preview(a0.site);
  const by=changedBy(c.id,k);if(by)h+='<div class="p23by">'+E(by)+'</div>';
  const right=wide()?'<div class="p23r">'+(inTxt0?'<span class="p23in'+(inTxt0==='Fingercheck'?' fc':'')+'">'+E(inTxt0)+'</span>':'')+(ed?'<button type="button" class="p23more" aria-label="More" onclick="event.stopPropagation();P23.crewMenu(\''+jsq(c.id)+'\',\''+k+'\')">'+IC.more+'</button>':'')+'</div>':'';
  const lateAll=isT?lateIds(c.id):[];
  const canLate=ed&&isT&&window.P9L&&top.length>0&&(asgs.length>0||secs.length>0);const home=late.length>0;
  const act=canLate?'<div class="act" onclick="event.stopPropagation();'+(secs.length?'P23.lateHalf('+E(JSON.stringify(top.map(g=>g.id)))+','+(home?1:0)+')':'P23.late(\''+jsq(c.id)+'\')')+'">'+(home?IC.home:IC.clock)+'<span>'+E(T(home?'Send home':'Stay late'))+'</span></div>':'';
  const subs=secs.map((S,gi)=>{const ids=S.men.map(g=>g.id);const csv=ids.join(',');const lateH=ids.every(id=>lateAll.includes(id));const canH=isT&&ed&&window.P9L;const hk=c.id+'#'+gi;
    const pend=S.L.filter(a=>!doneAt(S.men[0],a));let hs=jobList(c,S.L,k,ed,'',null,{men:S.men});
    if(pend.length===1&&!pend[0].with&&!allDayOwn(c.id,S.L,k)&&P.add!==fk+'|'+csv&&!(P.draft&&P.draft.sec===csv))hs+='<div class="p23bn">'+E(pend[0].until&&pend[0].end!=null?T('At')+' '+fMin(pend[0].end)+' → '+T('back with the crew'):(()=>{const bj=pend[0].ret?scAddr(pend[0].ret).a.replace(/&amp;/g,'&'):asgs.length?scAddr((curAsg(asgs,k)||asgs[asgs.length-1]).site).a.replace(/&amp;/g,'&'):'';return bj?T('When done → back to')+' '+bj:T('When done → back with the crew');})())+'</div>';
    hs+=footH(S.men,fk+'|'+ids.join('+')+'|s',true);
    if(lateH)hs+='<div class="p23late">'+IC.clock.replace('width="20" height="20"','width="13" height="13"')+' '+E(T('Staying late'))+'</div>';
    return '<div class="p23c p23sub p23prt'+(lateH?' home':'')+(canH?'':' nolate')+'" data-crew="'+E(hk)+'">'+(canH?'<div class="act" onclick="event.stopPropagation();P23.lateHalf('+E(JSON.stringify(ids))+','+(lateH?1:0)+')">'+(lateH?IC.home:IC.clock)+'<span>'+E(T(lateH?'Send home':'Stay late'))+'</span></div>':'')
      +'<div class="p23card p23sc" data-crew="'+E(hk)+'"><div class="p23rt"></div><div class="p23w">'+hs+'</div></div></div>';}).join('');
  {const cf=P.conf;if(cf&&!cf.shown&&cf.cid===c.id&&cf.k===k&&cf.kind!=='ok'){cf.shown=true;h+=cfHtml(cf);}}   // Baruch 12/9: a save that did not go through is always said on the card, also when its job is not on it
  const topC='<div class="p23c'+(home?' home':'')+(canLate?'':' nolate')+'" data-crew="'+E(c.id)+'">'+act+'<div class="p23card" data-crew="'+E(c.id)+'" onclick="P23.tap(\''+jsq(c.id)+'\')">'+(!asgs.length&&!secs.length?ringT(c,scRing(c,0,0,false).replace(/fill="var\(--sc-(fin|rgh)\)"/g,'fill="#d93025"')):ringT(c,scRing(c,on,guys.length,isT&&app)))+'<div class="p23w">'+h+'</div>'+right+'</div></div>';
  if(!secs.length)return {html:topC};
  return {html:'<div class="p23g">'+topC+subs+'</div>'};}
function noneCard(c,k){const guys=crewGuys(c);const ed=schedCanEdit()&&k>=todayK();
  return '<div class="p23none" data-crew="'+E(c.id)+'">'+ringT(c,scRing(c,0,0,false).replace(/fill="var\(--sc-(fin|rgh)\)"/g,'fill="#d93025"'))+'<div class="p23w"><div class="ad">'+E(T('No job yet'))+'</div><div class="sc-avs" style="margin-top:6px">'+guys.map(g=>'<span class="sc-av" title="'+E(g.name)+'">'+scInit(g.name)+'</span>').join('')+'</div>'
    +(ed?'<button type="button" class="p23bk" onclick="P21.book(\''+jsq(c.id)+'\',\''+k+'\')">'+E(T('+ Book a job'))+'</button>':'')+'</div></div>';}

/* ───────── the page ───────── */
renderDayBoard=function(){if(P.conf)P.conf.shown=false;const m=me();const el=document.getElementById('todayBoard');if(!el)return;const k=selK();const t0=todayK();const isT=k===t0;
  if(P.lastK!==k){P.pv=null;P.lastK=k;}
  wxLoad();
  const crews=D.crews.slice().sort((a,b)=>(+crewNum(a)||0)-(+crewNum(b)||0));
  const off=isOff(k);const anyMoved=c=>crewGuys(c).some(g=>real(loansFor(g.id,k)).length);   // Baruch 11/18: men booked one by one ("Pick people") count — the card shows them
  const booked=c=>(off?!!(D.sched[c.id+'|'+k]&&real(slotAsgs(c.id+'|'+k)).length):slotHasAny(c.id+'|'+k))||anyMoved(c);
  const work=crews.filter(booked),free=crews.filter(c=>!booked(c)&&crewGuys(c).length);
  let body='';
  if(off){body='<div class="p23dayoff">'+IC.off+'<b>'+E(offName(k))+' — '+E(T('No work'))+'</b>'+E(T('No bookings · no punch-in reminders'))+'</div>'+(work.length?'<div class="p23list" style="margin-top:10px">'+work.map(c=>crewCard(c,k).html).join('')+'</div>':'');}
  else{
    const wd=new Date(k+'T12:00').getDay();
    let sum=work.length+' '+T('of')+' '+crews.length+' '+T('crews booked');
    const appC=work.filter(appClockCrew);if(isT&&appC.length&&nowMin()>=420){appC.forEach(c=>{const g=crewGuys(c);const on=g.filter(x=>scDayState(x,true,new Date().toDateString(),k).k==='in').length;sum+=' · '+c.name+': '+on+' '+T('of')+' '+g.length+' '+(lang()==='es'?'adentro':'in');});}
    body='<p class="p23sum">'+E(sum)+(isOff(k)?' · '+E(offName(k)):'')+'</p>';
    const cards=(k>=t0&&wd!==6?free.map(c=>crewCard(c,k).html):[]).concat(work.map(c=>crewCard(c,k).html));
    body+='<div class="p23list">'+cards.join('')+'</div>';
    if(k<t0&&free.length)body+='<p class="p23sum" style="margin-top:10px">'+E(T('Not booked'))+': '+free.map(c=>E(c.name)).join(', ')+'</p>';}
  el.innerHTML=timeOffQueue()+'<div class="sc p23">'+topBox(k)+body+'</div>';
  const gb=document.getElementById('goHomeBox2');if(gb){gb.innerHTML='';gb.style.display='none';}
  wire(k);};

/* sticky top under the app's top bar; strip: swipe, tap, long-press; back arrow; swipe-left on crews; drag men */
function wire(k){const top=document.getElementById('p23top');try{const tb=document.querySelector('.top');const cs=tb&&getComputedStyle(tb);const h=tb&&(cs.position==='fixed'||cs.position==='sticky')?tb.getBoundingClientRect().height:0;if(top)top.style.top=h+'px';}catch(e){}
  const sp=document.getElementById('p23strip');if(sp){const cells=[...sp.querySelectorAll('.p23d')];const on=cells.find(b=>b.dataset.k===k);
    const cw=cells[0]?cells[0].getBoundingClientRect().width:48;
    if(P.stripX!=null&&P.stripK===k)sp.scrollLeft=P.stripX;else if(on){const i=cells.indexOf(on);sp.scrollLeft=Math.max(0,(i-Math.floor(i>=0?new Date(k+'T12:00').getDay():3))*cw);}
    const back=()=>{const b=document.getElementById('p23back');if(!b)return;const t=cells.find(x=>x.dataset.k===todayK());if(!t){b.style.display='none';return;}
      const L=t.offsetLeft-sp.scrollLeft,W=sp.clientWidth;const away=L<-cw/3||L>W-cw*2/3;
      if(!away){b.style.display='none';return;}const left=L<0;b.className='p23back';b.textContent=left?'‹ '+new Date().getDate():new Date().getDate()+' ›';b.style.display='';};
    sp.addEventListener('scroll',()=>{P.stripX=sp.scrollLeft;P.stripK=k;back();},{passive:true});back();requestAnimationFrame(back);setTimeout(back,300);
    cells.forEach(b=>{let tm=null,long=false;const x=b.dataset.k;
      const start=()=>{long=false;tm=setTimeout(()=>{long=true;try{navigator.vibrate&&navigator.vibrate(30);}catch(e){}P23.offMenu(x);},550);};const stop=()=>{clearTimeout(tm);};
      b.addEventListener('touchstart',start,{passive:true});b.addEventListener('touchend',stop);b.addEventListener('touchmove',stop,{passive:true});
      b.addEventListener('mousedown',start);b.addEventListener('mouseup',stop);b.addEventListener('mouseleave',stop);
      b.addEventListener('contextmenu',e=>{e.preventDefault();});
      b.addEventListener('click',e=>{if(long){e.preventDefault();long=false;return;}P.stripX=sp.scrollLeft;P.stripK=x;boardPick(x);});});}
  // swipe a crew left → Stay late / Send home (then confirm)
  document.querySelectorAll('#todayBoard .p23c:not(.nolate) .p23card').forEach(card=>{let x0=null,y0=null,dx=0,drag=false;const cid=card.dataset.crew;
    if(P.swiped===cid)card.style.transform='translateX(-104px)';
    card.addEventListener('touchstart',e=>{const p=e.touches[0];x0=p.clientX;y0=p.clientY;dx=0;drag=false;card.style.transition='none';},{passive:true});
    card.addEventListener('touchmove',e=>{if(x0==null)return;const p=e.touches[0];const mx=p.clientX-x0,my=p.clientY-y0;if(!drag&&Math.abs(mx)>10&&Math.abs(mx)>Math.abs(my)*1.3)drag=true;
      if(drag){dx=Math.max(-130,Math.min(0,mx+(P.swiped===cid?-104:0)));card.style.transform='translateX('+dx+'px)';}},{passive:true});
    card.addEventListener('touchend',()=>{card.style.transition='';if(drag){const openIt=dx<-55;P.swiped=openIt?cid:null;card.style.transform=openIt?'translateX(-104px)':'';
        document.querySelectorAll('#todayBoard .p23card').forEach(o=>{if(o!==card)o.style.transform='';});card.__noTap=Date.now();}x0=null;});});
  // computer: drag a man onto another crew
  document.querySelectorAll('#todayBoard .p23av[draggable=true]').forEach(av=>{av.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',av.dataset.emp);e.dataTransfer.effectAllowed='move';});});
  document.querySelectorAll('#todayBoard .p23c:not(.p23sub)').forEach(box=>{const cid=box.dataset.crew;
    box.addEventListener('dragover',e=>{e.preventDefault();box.classList.add('drop');});box.addEventListener('dragleave',()=>box.classList.remove('drop'));
    box.addEventListener('drop',e=>{e.preventDefault();box.classList.remove('drop');const emp=e.dataTransfer.getData('text/plain');if(emp)P23.moveMan(emp,cid,k);});});}

/* ───────── undo: remember the schedule as it was drawn; a save of schedule rows can be taken back for 10 s ───────── */
let SNAP={};function snap(){try{SNAP=JSON.parse(JSON.stringify(D.sched||{}));}catch(e){SNAP={};}}
try{document.addEventListener('pointerdown',()=>{window._p23ptr=Date.now();},true);}catch(e){}
const _rs=renderSched;renderSched=function(){eveMidnight();const r=_rs.apply(this,arguments);try{const cp=document.querySelector('#todayBoard .p21copy');if(cp)cp.remove();}catch(e){}snap();return r;};
let undoing=false;
if(typeof window.EX_saveNow==='function'){const _sn=window.EX_saveNow;window.EX_saveNow=async function(o){const keys=(o&&o.keys||[]).filter(x=>x&&x[0]==='sched').map(x=>x[1]);
  const before={};keys.forEach(k=>{before[k]=Object.prototype.hasOwnProperty.call(SNAP,k)?SNAP[k]:undefined;});
  const r=await _sn.apply(this,arguments);if(!undoing&&keys.length&&r&&r.ok&&schedCanEdit())undoBar(before);return r;};}
function undoBar(before){const old=document.getElementById('p23undo');if(old)old.remove();const b=document.createElement('div');b.className='p23undo';b.id='p23undo';
  b.innerHTML='<span>'+E(T('Changed'))+'</span><button type="button">'+E(T('Undo'))+'</button>';document.body.appendChild(b);
  const tm=setTimeout(()=>b.remove(),10000);
  b.querySelector('button').onclick=async()=>{clearTimeout(tm);b.remove();undoing=true;try{const keys=Object.keys(before);
      keys.forEach(k=>{const cur=D.sched[k];const rv=((cur&&cur.rev)||0)+1;if(before[k]===undefined)delete D.sched[k];else D.sched[k]=Object.assign({},before[k],{rev:rv,by:me().id,at:Date.now()});});
      save();const r=await EX_saveNow({keys:keys.map(k=>['sched',k]),waitMs:15000});renderSched();toast(r&&r.ok?'↩ '+T('Undone'):'⏳ '+T('Saved on this phone — it will be sent automatically'),r&&r.ok?'green':'blue');}
    catch(e){console.warn(e);}finally{undoing=false;}};}

/* ───────── menus ───────── */
function sheet(title,rows){ask(title,'<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">'+rows.map(r=>'<button class="btn sec2" type="button" style="text-align:left'+(r.red?';color:#c0392b':'')+'" onclick="hide(\'m-ask\');'+r.on+'">'+r.l+(r.s?'<div style="font-size:12px;font-weight:400;color:var(--g4)">'+r.s+'</div>':'')+'</button>').join('')+'</div>',null);
  const ok=document.getElementById('askOk');if(ok&&ok.parentNode)ok.parentNode.style.display='none';}
window.P23={
  tap:cid=>{const c=document.querySelector('#todayBoard .p23card[data-crew="'+cid+'"]');if(c&&c.__noTap&&Date.now()-c.__noTap<400)return;if([...document.querySelectorAll('#todayBoard .p23subcard')].some(x=>x.__noTap&&Date.now()-x.__noTap<400))return;   // a half was just swiped
    if(P.swiped){P.swiped=null;renderSched();return;}scToggle(cid);},
  pv:cid=>{P.pv=P.pv===cid?null:cid;renderSched();},
  jo:key=>{if(P.draft&&hold())return;const v=P.jo===key?null:key;shut();P.jo=v;renderSched();},jt:()=>{P.jt=!P.jt;P.rp2=false;P.ja=false;P.tF=null;P.tU=null;renderSched();},rp2:()=>{P.rp2=!P.rp2;P.jt=false;P.pm=false;renderSched();},ja:()=>{P.ja=!P.ja;P.jt=false;P.pm=false;renderSched();},dAp:()=>{const d=P.draft;if(!d)return;d.ap=!d.ap;d.tp=false;renderSched();},dA:s=>{const d=P.draft;if(!d)return;d.af=d.af===s?'':s;if(d.af)d.go=false;renderSched();},tV:(w,v)=>{if(w==='f')P.tF=v||'';else P.tU=v||'';},tGo:x=>{P26.setTimes(x[0],x[1],x[2],P.tF==null?undefined:P.tF,P.tU==null?undefined:P.tU);},
  pm:sel=>{P.pm=true;P.jt=false;P.pmSel=(sel||[]).slice();renderSched();},pmT:(id,n)=>{if(P.pmSel.length===n)P.pmSel=[];const i=P.pmSel.indexOf(id);if(i<0)P.pmSel.push(id);else P.pmSel.splice(i,1);renderSched();},
  openMen:key=>{shut();P.jo=key;P.pm=true;renderSched();},pmNone:()=>{P.pmSel=[];renderSched();},
  dNew:(cid,k,site,sec,wth)=>{shut();P.draft={cid,k,site,sec:sec||'',with:wth||'',mp:false,up:0,go:false,tp:false,from:'',until:'',note:'',sel:[],w:'now',t:null,tm:'',done:'',ret:'',pu:false};if(wth){P.draft.wf=false;}renderSched();},
  dT:w=>{const d=P.draft;if(!d)return;const keepMen=()=>{if(d.mp){d.sel=P.pmSel.slice();d.w=P.pmW;d.t=P.pmT;d.a=P.pmA;d.mp=false;P.pm=false;}};
    if(w==='rp'){keepMen();d.rp=!d.rp;d.tp=false;}else if(w==='go'){const n=crewGuys(D.crews.find(x=>x.id===d.cid)||{id:d.cid}).length;const sel=d.mp?P.pmSel:d.sel;if(!d.sec&&sel.length>0&&sel.length<n){/* some men picked: Go now = the 'Now' of the when line; the choices stay where they are */if(d.mp)P.pmW='now';else d.w='now';}else{keepMen();d.go=!d.go;}}else if(w==='up'){keepMen();d.up=Math.min((d.up||0)+1,d.maxUp||0);}else if(w==='tp'){keepMen();d.tp=!d.tp;d.rp=false;}
    else if(w==='mp'){if(d.mp)keepMen();else{P.pmSel=(d.sel||[]).slice();P.pmW=d.w||'now';P.pmT=d.t;P.pmA=d.a||'';d.mp=true;d.tp=false;d.rp=false;}}renderSched();},
  // Baruch 12/3 (one panel): every tap in the panel. A new job (P.draft) only changes the draft; a booked job changes in place (P26.*) and the panel stays open.
  pn:(w,a,b)=>{const d=P.draft,x=P.ctx;const nm=nowMin();if(w!=='s')P.nag=null;const stg=b==='~'&&(w==='f'||w==='u');if(stg&&!a)return;if(stg)b=undefined;const rs=()=>{if(stg)P23.pnSum(w);else renderSched();};
    if(w==='o'){P.po=P.po===a?null:a;renderSched();return;}
    if(d){const n=crewGuys(D.crews.find(y=>y.id===d.cid)||{id:d.cid}).length;const dflt=d.k===todayK()?hh0(Math.min(Math.ceil((nm+30)/30)*30,23*60+30)):'13:00';
      if(w==='t'){d.pu=false;if(a==='start'){d.tm='start';d.go=false;d.from='';d.t='';d.af='';d.w='start';d.up=(!d.sec&&d.hasJobs)?(d.maxUp||0):0;}
        else if(a==='now'){d.tm='now';d.go=true;d.from='';d.t='';d.af='';d.w='now';d.up=0;}
        else if(a==='after'){d.tm='after';d.af=b;d.go=false;d.from='';d.t='';d.w='after';d.a=b;d.up=d.sec?0:Math.min((d.upFor||{})[b]||0,d.maxUp||0);}
        else if(a==='at'){d.tm='at';d.go=false;d.af='';d.w='at';if(!d.from)d.from=(()=>{try{return hh0(P26.atStart(d.cid,d.k,chkOf().man));}catch(e){return dflt;}})();d.t=d.from;d.up=0;}}
      else if(w==='f'){d.from=a||'';d.t=a||'';}
      else if(w==='m'){if(d.sec){if(a!==''){d.sel=(d.sel||[]).slice();const i=d.sel.indexOf(a);if(i<0)d.sel.push(a);else if(d.sel.length>1)d.sel.splice(i,1);}}else if(a==='')d.sel=[];else{d.sel=(d.sel||[]).slice();const i=d.sel.indexOf(a);if(i<0)d.sel.push(a);else d.sel.splice(i,1);if(d.sel.length===n)d.sel=[];}}
      else if(w==='d'){if(a==='until'){d.pu=true;if(!d.until){const sel=d.sel||[];const c0=chkOf();d.until=unDef(d.cid,d.k,c0.man||(sel.length===1?sel[0]:null),d.tm==='at'?hmOf(d.from):null,dflt);}d.done='';d.ret='';}else{d.pu=false;d.until='';d.ret='';d.done='';
          if(a==='stays')d.wf=false;else if(a==='follows'){d.with=b;d.wf=true;}else{d.wf=false;if(a==='all'||a==='crew')d.done=a;else if(a==='back'){d.done='back';d.ret=b;}}}}
      else if(w==='u'){d.pu=stg;d.until=a||'';if(d.until){d.done='';d.ret='';}}
      else if(w==='n'){d.note=a||'';return;}
      else if(w==='r'){d.rep=a;if(a!=='day'){d.sel=[];d.go=false;}}
      else if(w==='up'){d.up=Math.min((d.up||0)+1,d.maxUp||0);d.af='';}
      else if(w==='s'){P23.dSave();return;}
      rs();return;}
    if(!x)return;const cu=x.cur,pe=P.pe=P.pe||{};const sameSet=(p,q)=>p.length===q.length&&p.every(z=>q.includes(z));const tidy=()=>{if(pe.t&&pe.t.kind===cu.tm&&(pe.t.arg||'')===(cu.tm==='after'?cu.afterOn:'')&&(pe.t.kind!=='at'||pe.t.at===cu.atVal))delete pe.t;
        if(pe.d&&pe.d.mode===cu.dv&&(pe.d.mode!=='back'||pe.d.arg===cu.ret)&&(pe.d.mode!=='until'||pe.d.at===cu.untilVal))delete pe.d;if(pe.men&&sameSet(pe.men,x.ids))delete pe.men;if(pe.note!=null&&pe.note===cu.note)delete pe.note;if(pe.rep&&pe.rep===cu.rep)delete pe.rep;if(!pe.up)delete pe.up;};
    if(w==='t'){if(a==='later'){return;}pe.t={kind:a,arg:a==='after'?b:'',at:a==='at'?((pe.t&&pe.t.at)||cu.atVal):''};tidy();renderSched();return;}
    if(w==='f'){pe.t={kind:'at',arg:'',at:a||cu.atVal};tidy();rs();return;}
    if(w==='m'){const n=crewGuys(D.crews.find(y=>y.id===x.cid)||{id:x.cid}).length;let sel=(pe.men?pe.men:x.ids).slice();
      if(x.sec){if(a==='')return;const i=sel.indexOf(a);if(i<0)sel.push(a);else if(sel.length>1)sel.splice(i,1);else return;}else if(a==='')sel=[];else{const i=sel.indexOf(a);if(i<0)sel.push(a);else sel.splice(i,1);if(sel.length===n)sel=[];}pe.men=sel;tidy();renderSched();return;}
    if(w==='d'){if(a==='until'){pe.d={mode:'until',at:(pe.d&&pe.d.at)||cu.untilVal};}
      else if(a==='done'&&cu.dv==='stays'||a==='stays'&&cu.dv==='done'){delete pe.d;}else pe.d={mode:a,arg:b||''};tidy();renderSched();return;}
    if(w==='u'){pe.d={mode:'until',at:a||cu.untilVal};tidy();rs();return;}
    if(w==='n'){pe.note=a||'';tidy();renderSched();return;}
    if(w==='r'){if(a==='day'&&x.isOng)return P26.repeat(x.cid,x.k,x.ref,'day');pe.rep=a;tidy();renderSched();return;}   // stopping a running "every workday" asks first, as before
    if(w==='up'){pe.up=Math.min((pe.up||0)+1,x.upMax||0);tidy();renderSched();return;}
    if(w==='s'){const ch={};if(pe.t)ch.t=pe.t;if(pe.d)ch.d=pe.d;if(pe.note!=null)ch.note=pe.note;if(pe.up)ch.up=pe.up;if(pe.rep)ch.rep=pe.rep;if(pe.men)ch.men=pe.men;if(!Object.keys(ch).length)return;
      if(ch.t&&ch.t.kind==='at'&&twBad(ch.t.at)){P.po='t';renderSched();return;}   // 12/7: a time outside the day is asked about, not saved
      if(uwBad()){P.po='d';if(!pe.d)pe.d={mode:'until',at:cu.untilVal};renderSched();return;}
      return P23.pnRun(x.cid,x.k,x.site,()=>P26.saveEdit(x.cid,x.k,x.ref,ch));}},
  pnSum:w=>{const pn=document.querySelector('.p23pn');if(!pn)return;const d=P.draft,pe=P.pe||{};
    const tt=m=>fMin(m);const hm=v=>{const q=/^(\d\d):(\d\d)$/.exec(v||'');return q?(+q[1])*60+(+q[2]):null;};
    let v=null;if(d)v=w==='f'?d.from:d.until;else v=w==='f'?(pe.t&&pe.t.at):(pe.d&&pe.d.at);
    if(v==null&&!d&&P.ctx)v=w==='f'?P.ctx.cur.atVal:P.ctx.cur.untilVal;
    const el=pn.querySelector(w==='f'?'i[data-ta]':'i[data-ua]');if(el&&hm(v)!=null)el.textContent=tt(hm(v));
    if(w==='f'&&d&&hm(v)!=null){try{const row=document.querySelector('#todayBoard .p23jr.nw');if(row){const at=T('at')+' '+tt(hm(v));const sm=row.querySelector('small.at');if(sm)sm.textContent=at;const i=row.querySelector('.a i');if(i){const pp=i.textContent.split(' · ');if(pp.length&&pp[pp.length-1].indexOf(T('at')+' ')===0){pp[pp.length-1]=at;i.textContent=pp.join(' · ');}}}}catch(e){}}   // 12/7: the card's own "at …" follows the time being typed
    {const old=pn.querySelector('[data-uw]');if(old)old.remove();const h=uwHtml();const ui=pn.querySelector('.p23po .p23pi');if(h&&ui&&(P.po==='d'))ui.insertAdjacentHTML('afterend',h);}
    if(w==='f'){const old=pn.querySelector('[data-tw]');if(old)old.remove();const pi=pn.querySelector('.p23pi');const h=hm(v)!=null?twOf(v):'';if(h&&pi)pi.insertAdjacentHTML('afterend',h);}
    const dirty=d?true:Object.keys(pe).length>0;let pf=pn.querySelector('.p23pf');
    if(dirty&&!pf){pf=document.createElement('div');pf.className='p23pf';pf.innerHTML='<span>'+E(T('Not saved yet'))+'</span><button type="button" class="p23pb" onclick="event.stopPropagation();P23.pn(\'s\')">'+E(T('Save'))+'</button>';pn.appendChild(pf);}
    else if(!dirty&&pf&&!d)pf.remove();},
  pnB:()=>{setTimeout(()=>{try{const a=document.activeElement;if(a&&a.tagName==='INPUT'&&a.closest&&a.closest('.p23pn'))return;if(Date.now()-(window._p23ptr||0)<700)return;renderSched();}catch(e){}},400);},
  pnRun:async(cid,k,site,fn)=>{if(P.sav)return;P.sav=true;const cf={cid,k,site,kind:'wait'};P.conf=cf;renderSched();let r;try{r=await fn();}catch(e){console.warn(e);r={st:'queued'};}
    P.sav=false;if(r&&r.keep){P.conf=null;P.nag=T('Not saved')+' — '+(r.why||T('Nothing was changed.'));renderSched();return;}   // 12/9: refused before anything was written — the choices stay, the reason is on the card
    const w=(r&&r.who)||{names:[],leaders:[]};const nm=arr=>arr.length<=1?arr.join(''):arr.slice(0,-1).join(', ')+' '+T('and')+' '+arr[arr.length-1];
    cf.kind=!r||r.st==='ok'?'ok':r.st==='fail'?'fail':'wait';
    cf.text=cf.kind==='ok'?T('Saved')+(w.names&&w.names.length?' · '+nm(w.names)+' '+T(w.held?'will be told when the day opens (7:00 AM)':'will be notified')+(w.leaders&&w.leaders.length?' · '+nm(w.leaders)+' ('+T('crew leader')+') '+T('will be notified'):''):''):cf.kind==='fail'?T('Not saved')+' — '+T(r.stale?'Someone else changed this day first. Open it again and try once more.':'The server did not accept this change.'):T('Not sent yet — will send when online');
    cf.shown=false;shut();P.conf=cf;renderSched();setTimeout(()=>{if(P.conf===cf){P.conf=null;const a=document.activeElement;if(!(a&&a.tagName==='INPUT'&&a.closest&&a.closest('.p23pn')))renderSched();}},cf.kind==='ok'?6000:10000);},
  dV:(f,v,draw)=>{if(P.draft){P.draft[f]=v||'';if(draw)renderSched();}},dX:()=>{P.draft=null;P.pmSel=[];renderSched();},dR:v=>{const d=P.draft;if(!d)return;d.rep=v;if(v!=='day'){d.sel=[];d.go=false;}renderSched();},
  dW:v=>{if(P.draft){P.draft.wf=!!v;renderSched();}},
  dSave:()=>{const d=P.draft;if(!d)return;if(d.with&&!d.wf)d.with='';if(d.mp){d.sel=P.pmSel.slice();d.w=P.pmW;d.t=P.pmT;d.a=P.pmA;}if(d.with){const c=D.crews.find(x=>x.id===d.cid);const n=crewGuys(c||{id:d.cid}).length;if(!d.sel.length||d.sel.length>=n){toast(T('Pick the men who go with that crew'));return;}}{const tv=d.mp?(d.w==='at'?d.t:null):(d.tm==='at'?d.from:null);if(tv&&twBad(tv)){P.po='t';renderSched();return;}if(uwBad()){d.pu=true;P.po='d';renderSched();return;}}   // 12/7: a time outside the day is asked about, not dropped
    const el=document.querySelector('#todayBoard .p23nt');if(el&&!d.tp&&!d.mp)d.note=el.value||'';P23.pnRun(d.cid,d.k,d.site,()=>P26.addDraft(d));},pmW:(w,d)=>{P.pmW=w;if(w==='at'&&!P.pmT)P.pmT=d;if(w==='after'&&!P.pmA)P.pmA=d;renderSched();},pmA:s=>{P.pmA=s;renderSched();},pmTm:v=>{P.pmT=v;},pmAt:()=>P.pmW==='at'?P.pmT:(P.pmW==='later'?'later':(P.pmW==='after'&&P.pmA?'after:'+P.pmA:null)),
  man:key=>{if(hold())return;const v=P.mn===key?null:key;shut();P.mn=v;renderSched();},
  hr:fk=>{if(hold())return;const v=P.hr===fk?null:fk;shut();P.hr=v;renderSched();},hrV:(w,v)=>{const m=/^(\d\d):(\d\d)$/.exec(v||'');if(!m)return;const t=(+m[1])*60+(+m[2]);if(w==='s')P.hrS=t;else P.hrE=t;},
  hrGo:()=>{if(!P.hr)return;const x=P.hr.split('|');const own=(x[2]||'').split(/[,+]/).filter(Boolean);const c=D.crews.find(y=>y.id===x[0]);const n=crewGuys(c||{id:x[0]}).length;P26.setHours(x[0],x[1],P.hrS,P.hrE,x[3]==='s'&&own.length<n?own:(P.pmSel.length?P.pmSel.slice():(own.length&&own.length<n?own:[])));},
  lateGo:()=>{const cid=P.lt;if(!cid)return;const c=D.crews.find(x=>x.id===cid);const n=crewGuys(c||{id:cid}).length;const sel=P.pmSel.slice();shut();renderSched();if(!sel.length||sel.length===n)P21.late(cid);else P9L.lateIds(sel);setTimeout(renderSched,300);},pmSel:()=>P.pmSel.slice(),
  add:ak=>{if(P.draft&&hold())return;const v=P.add===ak?null:ak;shut();P.add=v;renderSched();setTimeout(()=>{const i=document.getElementById('p23aq');if(i)try{i.focus();}catch(e){}},50);},
  aq:v=>{P.aqv=v;const b=document.getElementById('p23al');if(b&&P.add){const x=P.add.split('|');b.innerHTML=addPicks(x[0],x[1],x[2]);}},closeJob:()=>{shut();},
  today:()=>{P.stripX=null;boardDay=0;renderSched();},
  lateHalf:(ids,isLate)=>{P.swiped=null;if(isLate)P9L.home(null,ids);else P9L.lateIds(ids);setTimeout(renderSched,300);},
  // Baruch 11/22: one box, not two — Stay late opens "Till when?" right away; Send home opens its own "Send them home now?"
  late:cid=>{const late=lateIds(cid).length>0;P.swiped=null;document.querySelectorAll('#todayBoard .p23card').forEach(o=>{o.style.transform='';});if(late){P9L.home(cid);return;}const c=D.crews.find(x=>x.id===cid);if(crewGuys(c||{id:cid}).length>1){shut();P.lt=cid;renderSched();}else P21.late(cid);},
  crewMenu:(cid,k)=>{const c=D.crews.find(x=>x.id===cid);const own=real(slotAsgs(cid+'|'+k));const halves=[...new Set(crewGuys(c||{id:cid}).flatMap(g=>real(loansFor(g.id,k)).map(a=>a.site)))];const rows=[
      {l:E(T('Copy')),on:"P21.copy('"+jsq(cid)+"','"+k+"')"}];   // Baruch 12/1: "Change job" (the old editor) is gone — jobs are changed on the card   // Baruch 11/19: a crew split by people changes its jobs man by man
    if(k===todayK()&&window.P9L&&(fine()||wide())){const late=lateIds(cid).length>0;rows.push({l:'🕖 '+E(T(late?'Send home':'Stay late')),on:"P23.late('"+jsq(cid)+"')",red:!late});}
    sheet((c?c.name:'')+' · '+(own.length?scAddr(own[0].site).a:halves.map(x=>scAddr(x).a).join(' + ')).replace(/&amp;/g,'&'),rows);},
  // Baruch 12/1: the man's own Schedule page — his day in order (his own jobs first, then the crew's), read only, notes in his language
  dayList:(m,k)=>{const c=D.crews.find(x=>x.id===m.crew);if(!c||isOff(k))return null;const asgs=real(slotAsgs(c.id+'|'+k)).slice().sort((a,b)=>a.start-b.start);const own=real(loansFor(m.id,k)).slice().sort((a,b)=>a.start-b.start);return own.length?(allDayOwn(c.id,own,k)?own.map(a=>Object.assign({},a,{_own:true})):dayMerge(asgs,own)):asgs;},
  myDay:(m,off)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+off);const k=dkey(d);const c=D.crews.find(x=>x.id===m.crew);
    const head='<div class="p23md-h">'+E(T(off?'Tomorrow':'Today'))+' · '+E(d.toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric'}))+'</div>';
    const none='<div class="card p23md" style="opacity:.65">'+head+'<span class="p23md-n">'+E(T('No job scheduled'))+'</span></div>';
    if(!c)return none;const asgs=real(slotAsgs(c.id+'|'+k)).slice().sort((a,b)=>a.start-b.start);const own=real(loansFor(m.id,k)).slice().sort((a,b)=>a.start-b.start);
    if(!asgs.length&&!own.length||isOff(k))return none;let h='';P.ro=true;try{
    if(own.length){const AD=allDayOwn(c.id,own,k);const M=AD?own.map(a=>Object.assign({},a,{_own:true})):dayMerge(asgs,own);h+=jobList(c,M,k,false,'',null,{men:[m],hideNames:true,one:true,oth:a=>{try{return jobMates(m.id,k,a.site,a.start,a.end).filter(e=>e.id!==m.id).map(e=>String(e.name||'').split(' ')[0]);}catch(e){return [];}}});
      if(!AD&&asgs.length&&M[M.length-1]._own&&!M[M.length-1].home)h+='<div class="p23jr bk"><span class="a"><b>'+E(M[M.length-1].open&&M[M.length-1].ret?T('Back to')+' '+scAddr(M[M.length-1].ret).a.replace(/&amp;/g,'&'):T('Back with your crew'))+'</b></span><span class="s"></span></div>';}
    else if(asgs.length)h+=jobList(c,asgs,k,false,'',[]);}finally{P.ro=false;}
    let hrs='';try{const x=manHrs(m.id,k)||P26.crewHours(c.id,k);hrs=fMin(x.st)+' – '+fMin(x.en);}catch(e){}
    const late=k===todayK()&&lateIds(c.id).includes(m.id);
    return '<div class="card p23md">'+head+h+'<div class="p23md-f">'+E(hrs)+(late?' · <b>'+E(T('Staying late'))+'</b>':'')+'</div></div>';},
  dayMenu:k=>{const y=addD(k,-1);sheet(new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'long',month:'short',day:'numeric'}),[
      {l:E(T('Same as yesterday')),s:E(new Date(y+'T12:00').toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric'}))+' → '+E(new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric'})),on:"EX_sameAsPrev('"+k+"')"},
      {l:E(T('Copy the whole day')),on:"EX_copyWholeDay('"+k+"')"}]);},
  // long-press a day → day off
  offMenu:k=>{const m=me();if(!(m.role==='owner'||m.all)){toast(T('Only the owner can change days off.'));return;}const off=isOff(k);const h=holiday(k);
    sheet(new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'long',month:'long',day:'numeric'})+(h?' · '+h.n:''),[
      off?{l:E(T('It is a work day')),on:"P23.setOff('"+k+"',false)"}:{l:E(T('Make it a day off')),on:"P23.setOff('"+k+"',true)",red:true},
      {l:E(T('Days off'))+' ›',on:"P23.offSettings()"}]);},
  setOff:async(k,on,name)=>{const m=me();if(!(m.role==='owner'||m.all))return;if(!D.daysOff||Array.isArray(D.daysOff)){const o={};(D.daysOff||[]).forEach(x=>{if(x&&x.id)o[x.id]=x;});D.daysOff=o;}const h=holiday(k);let r=D.daysOff[k];
    if(!r){r={id:k};D.daysOff[k]=r;}r.off=!!on;r.name=name||r.name||(h?h.n:'');r.by=m.id;r.at=Date.now();delete r.deleted;save();
    try{if(window.EX_saveNow)await EX_saveNow({keys:[['daysOff',k]],waitMs:15000});}catch(e){}renderSched();if(document.getElementById('p23off'))P23.offSettings();
    toast('✓ '+new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric'})+' — '+T(on?'Day off':'It is a work day'),'green');},
  offSettings:()=>{const m=me();const can=m.role==='owner'||m.all;const t0=todayK();const L=[];const seen=new Set();
    for(let i=0;i<400;i++){const k=addD(t0,i);const h=holiday(k);if(!h)continue;if(!h.off&&!/Thanksgiving|Christmas|New Year|Memorial|Independence|Labor|Purim|Erev Pesach|Tisha/.test(h.n))continue;
      const prev=holiday(addD(k,-1));const grp=h.n+'|'+(prev&&prev.n===h.n?'':k);L.push({k,h,cont:prev&&prev.n===h.n});}
    const own=offList().filter(x=>x&&!x.deleted&&x.off&&x.id>=t0&&!holiday(x.id)).sort((a,b)=>a.id.localeCompare(b.id));
    const row=(k,n)=>{const on=isOff(k);return '<div class="p23o"><span>'+E(n)+'<small>'+E(new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric',year:'numeric'}))+(heb(k)?' · <span dir="rtl">'+gem(heb(k).d)+' '+(HMHE[heb(k).m]||'')+'</span>':'')+'</small></span>'+(can?'<button type="button" class="p23tg'+(on?' on':'')+'" onclick="P23.setOff(\''+k+'\','+(!on)+')" aria-label="'+E(T('Day off'))+'"></button>':'<span>'+(on?'✓':'')+'</span>')+'</div>';};
    ask(T('Days off'),'<div id="p23off"><div class="p23s" style="font-size:13px;color:var(--g4)">'+E(T('Turn on the days the company does not work.'))+'</div>'
      +(can?'<div style="display:flex;gap:6px;margin:10px 0 4px"><input type="date" id="p23od" min="'+t0+'" style="flex:1;font-size:15px;padding:8px;border-radius:9px;border:1px solid var(--g2);background:var(--g1);color:inherit"><input id="p23on" placeholder="'+E(T('Name (optional)'))+'" style="flex:1;font-size:15px;padding:8px;border-radius:9px;border:1px solid var(--g2);background:var(--g1);color:inherit"><button class="btn" style="width:auto;padding:8px 12px" onclick="const d=document.getElementById(\'p23od\').value;if(d)P23.setOff(d,true,document.getElementById(\'p23on\').value.trim())">'+E(T('Add'))+'</button></div>':'')
      +'<div class="p23offl">'+(own.length?'<div class="p23sec">'+E(T('Your days off'))+'</div>'+own.map(x=>row(x.id,x.name||T('Day off'))).join(''):'')
      +'<div class="p23sec">'+E(T('Upcoming holidays'))+'</div>'+L.map(x=>row(x.k,x.h.n)).join('')+'</div></div>',null);
    const ok=document.getElementById('askOk');if(ok&&ok.parentNode)ok.parentNode.style.display='none';},
  moveMan:(emp,cid,k)=>{const e=D.emps.find(x=>x.id===emp);if(!e||e.crew===cid&&!loansFor(emp,k).length)return;const a=real(slotAsgs(cid+'|'+k))[0];const c=D.crews.find(x=>x.id===cid);
    if(!a){toast(T('No job yet'));return;}const isT=k===todayK();const st=isT?Math.max(DAY_START,Math.floor(nowMin()/5)*5):DAY_START;
    askConfirm(T('Move')+' '+e.name.split(' ')[0]+' '+T('to')+' '+(c?c.name:'')+' ('+scAddr(a.site).a.replace(/&amp;/g,'&')+') '+T(isT?'for the rest of today':'for this day')+'?',async()=>{
      const key=loanKey(emp,k);const keep=real(loansFor(emp,k)).filter(x=>x.start<st).map(x=>Object.assign({},x,{end:(x.end==null||x.end>st)?st:x.end,remind:false}));
      const back=e.crew===cid;const list=back?keep:keep.concat([{id:newAsgId(),site:a.site,start:st,end:endOf(k),note:'',remind:false}]);
      if(list.length)D.sched[key]={emp,assignments:list.map(x=>({id:x.id||newAsgId(),site:x.site,start:x.start,end:x.end==null?null:x.end,note:x.note||''})),rev:rowRev(key)+1,by:me().id,at:Date.now()};else delete D.sched[key];
      save();let r=null;try{r=await EX_saveNow({keys:[['sched',key]],waitMs:15000});}catch(err){}renderSched();if(r&&r.ok)toast('✓ '+e.name.split(' ')[0]+' → '+(c?c.name:''),'green');},T('Move'));}};

/* a day off can't be booked */
if(window.P21){const _b=P21.book;P21.book=function(cid,k){if(isOff(k)){toast(T('This day is a day off.'));return;}return _b.apply(this,arguments);};}

/* Settings → Days off (owner + all-access) */
if(typeof window.renderMore==='function'){const _rm=window.renderMore;window.renderMore=function(){const r=_rm.apply(this,arguments);try{const m=me();const pg=document.getElementById('pg-more');
  if(pg&&(m.role==='owner'||m.all||m.role==='manager')&&!document.getElementById('p23set')){const b=document.createElement('div');b.id='p23set';b.className='card';b.style.cssText='padding:12px 14px;margin:10px 0;cursor:pointer;display:flex;align-items:center;gap:10px';
    b.innerHTML='<span style="color:var(--g4);line-height:0">'+IC.offS.replace(/width="12" height="12"/,'width="20" height="20"')+'</span><span style="flex:1"><b>'+E(T('Days off'))+'</b><div style="font-size:12.5px;color:var(--g4)">'+E(T('Turn on the days the company does not work.'))+'</div></span><span style="color:var(--g3)">›</span>';
    b.onclick=()=>P23.offSettings();const g=document.getElementById('moreGrid');if(g)pg.insertBefore(b,g);else pg.appendChild(b);}}catch(e){console.warn(e);}return r;};}
/* 12/29: opening the Schedule page Sunday–Thursday from 8:00 PM lands on the next work day (eveOpen) */
if(typeof window.tab==='function'){const _tabE=window.tab;window.tab=function(n){if(n==='sched')eveOpen();return _tabE.apply(this,arguments);};}
})();
