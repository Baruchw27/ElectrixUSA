/* p33.js — Dispatch, step 1: "Needs a day" (Baruch 12/21).
   The Schedule page gets a switch  Schedule | Needs a day.  "Needs a day" is the list of every visit that has no day yet:
   a new job start, a service call, a go-back, a small job — added in two taps ("+ Needs a visit"), or sent back from the
   schedule when a job is taken off a day (the ✕ now asks: still needs a day · the customer isn't ready · another day · not needed).
   A visit waiting on the customer carries a check-back date and comes back to the top of the list on that day.

   Data: D.visits = [{id, site|'' , name, addr, kind:'new'|'svc'|'back'|'small'|'', what, dur:'2h'|'half'|'full'|'more'|'',
                      st:'open'|'hold'|'sched'|'closed', want (day), wantCrew, chk (day), sDay, sCrew, back:true?, fromDay, fromCrew, why,
                      by, ts, upd, updBy,  h_<ts>_<who>:{a, d, c, w, d0, ts, by}}]      (flat fields, history append-only → two phones merge)
   The schedule itself is NEVER written here: a visit goes on a day through P26.addDraft (the same call as "+ Add job"),
   and comes off through P26.rm / P26.x (the same calls as the ✕). The link is kept on the visit only (site + sDay + sCrew).
   Only people who can edit the schedule (schedCanEdit) get any of this. The men see nothing new.
   Off switch: window.EX_P33_OFF. */
(function(){
'use strict';
if(window.EX_P33_OFF||window.P33)return;
if(typeof D==='undefined'||typeof renderSched!=='function'||typeof schedCanEdit!=='function'||typeof effectiveAsgs!=='function')return;
const NOTE_TO_CREW=true;   // "what needs to be done" rides along as the job's note on the schedule (the existing note field)
const $=id=>document.getElementById(id);
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const J=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_.:|-]/g,'');
const M=()=>{try{return me()||{};}catch(e){return {};}};
const ES_ON=()=>{try{return lang()==='es';}catch(e){return false;}};
const S_ES={
'Schedule':'Horario','Needs a day':'Falta día','need a day':'necesitan día','needs a day':'necesita día','over a week':'más de una semana','to check back':'por confirmar',
'Needs a visit':'Falta una visita','Put on a day':'Poner en un día','Edit':'Editar','Save':'Guardar','Close':'Cerrar','Cancel':'Cancelar',
'Check back today':'Confirmar hoy','Ready to schedule':'Listos para agendar',"Didn't happen":'No se hizo','Waiting on the customer':'Esperando al cliente',
'Nothing is waiting for a day':'Nada espera un día','When a job, a service call or a go-back needs a visit and there is no day for it yet, put it here so it is not forgotten.':'Cuando un trabajo, un servicio o un regreso necesita una visita y todavía no tiene día, ponlo aquí para que no se olvide.',
'Search…':'Buscar…','Nothing found':'No se encontró nada',
'New job start':'Trabajo nuevo','Service call':'Servicio','Change or go back':'Cambio o regreso','Small job':'Trabajo chico','Scheduled job':'Trabajo agendado',
'today':'hoy','1 day':'1 día','days':'días','Today':'Hoy','Tomorrow':'Mañana',
'1–2 hours':'1–2 horas','Half a day':'Medio día','Full day':'Día completo','More':'Más','More than a day':'Más de un día','1–2 hrs':'1–2 h','Half day':'Medio día','2+ days':'2+ días',
'Ready?':'¿Listos?',"They're ready":'Ya están listos',
'Wanted for':'Pedido para','Was on':'Estaba','Check back':'Confirmar','Check back was':'Había que confirmar','On the schedule':'En el horario',
'Customer not ready':'Cliente no listo','We were booked':'Estábamos llenos','Weather':'Clima','Other':'Otro',
'Job or customer':'Trabajo o cliente','Search a job, or type a name':'Busca un trabajo o escribe un nombre','New customer':'Cliente nuevo','Address':'Dirección','Address (if you have it)':'Dirección (si la tienes)','Change':'Cambiar',
'What is it?':'¿Qué es?','What needs to be done?':'¿Qué hay que hacer?','Optional':'Opcional','For example: add 2 outlets':'Por ejemplo: agregar 2 enchufes',
'When?':'¿Cuándo?','No day yet':'Sin día todavía','Pick a day':'Elegir un día','How long?':'¿Cuánto tarda?','Crew':'Cuadrilla','Decide later':'Decidir después',
'Free':'Libre','1 job':'1 trabajo','jobs':'trabajos','Day off':'Día libre',
'is already on':'ya está en','that day. This one goes after.':'ese día. Este va después.','is free that day.':'está libre ese día.',
'Add to the list':'Agregar a la lista','Keep on the list':'Dejar en la lista','Put on':'Poner','Save for':'Guardar para','no crew yet':'sin cuadrilla todavía',
'Pick a job or type a name first.':'Primero elige un trabajo o escribe un nombre.','Pick a crew to put it on a day.':'Elige una cuadrilla para ponerlo en un día.',
'Added to Needs a day':'Agregado a Falta día','Saved':'Guardado','On':'Puesto','It stays on the list.':'Se queda en la lista.','That day is a day off.':'Ese día es día libre.','That day has passed.':'Ese día ya pasó.',
'It could not be put on that day.':'No se pudo poner en ese día.','Saved on this phone. It will be sent when the phone is online.':'Guardado en este teléfono. Se enviará cuando haya señal.',
'This customer has no job in the app yet. Create the job, then it goes on the day.':'Este cliente todavía no tiene trabajo en la app. Crea el trabajo y luego se pone en el día.',
'Only the office can add jobs.':'Solo la oficina puede agregar trabajos.','No job in the app yet':'Todavía sin trabajo en la app',
'Take':'¿Quitar','off':'de','Still needs a day':'Todavía necesita día','It goes on the Needs a day list.':'Va a la lista de Falta día.',
"The customer isn't ready":'El cliente no está listo','It waits, and the app reminds you to check back.':'Queda en espera y la app te recuerda confirmar.',
'Move it to another day':'Moverlo a otro día','Same crew, another day.':'La misma cuadrilla, otro día.','Not needed anymore':'Ya no se necesita','It just comes off.':'Solo se quita.',
'Check back in':'Confirmar en','3 days':'3 días','1 week':'1 semana','2 weeks':'2 semanas','Which day?':'¿Qué día?','Why? (optional)':'¿Por qué? (opcional)',
'Take it off':'Quitarlo','Move it':'Moverlo','Pick the day to move it to.':'Elige el día al que se mueve.',
'is on every workday for this crew. Only':'está todos los días de trabajo con esta cuadrilla. Solo se quita','comes off. The other days stay.':'Los demás días se quedan.',
'Are they ready for us?':'¿Ya están listos para nosotros?','Yes, put it on a day':'Sí, ponerlo en un día','Not yet':'Todavía no','Ask me again in':'Pregúntame otra vez en',
'Waiting on the customer · check back':'Esperando al cliente · confirmar','When should we check back?':'¿Cuándo confirmamos?',
'History':'Historial','Added':'Agregado','Put on a day:':'Puesto en un día:','Taken off:':'Quitado:','Waiting on the customer, check back':'Esperando al cliente, confirmar','The customer is ready':'El cliente está listo',
'Not ready yet, check back':'Todavía no, confirmar','Moved to':'Movido para','Changed':'Cambiado','Back on the schedule:':'De vuelta en el horario:','Job created':'Trabajo creado',
'Close it? It leaves the list.':'¿Cerrarlo? Sale de la lista.','Yes, close it':'Sí, cerrarlo','Closed':'Cerrado','asked':'pidió',
'Drag a visit onto a crew to put it on':'Arrastra una visita a una cuadrilla para ponerla',
'New visit':'Visita nueva','Edit visit':'Editar visita','Details':'Detalles','by':'por'
};
const L=k=>ES_ON()&&S_ES[k]?S_ES[k]:k;
const LOC=()=>ES_ON()?'es-US':'en-US';
/* ───────── days ───────── */
const dk=d=>{try{return dkey(d);}catch(e){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}};
const todayK=()=>dk(new Date());
const addD=(k,n)=>{const d=new Date(k+'T12:00');d.setDate(d.getDate()+n);return dk(d);};
const wd=k=>new Date(k+'T12:00').getDay();
const dayOff=k=>{try{const o=D.daysOff&&D.daysOff[k];return !!(o&&o.off&&!o.deleted);}catch(e){return false;}};
const workDay=k=>wd(k)!==6&&!dayOff(k);
const selK=()=>{try{return addD(todayK(),typeof boardDay==='number'?boardDay:0);}catch(e){return todayK();}};
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
const fmtD0=k=>{if(!k)return '';try{return cap(new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric'}).replace(/\./g,''));}catch(e){return k;}};
const fmtD=k=>{if(!k)return '';const x=fmtD0(k);return ES_ON()?'el '+x.charAt(0).toLowerCase()+x.slice(1):x;};   // inside a sentence: "el mar, 22 de dic"
const fmtDrel=k=>k===todayK()?L('Today').toLowerCase():k===addD(todayK(),1)?L('Tomorrow').toLowerCase():fmtD(k);
const chipD=k=>{const t0=todayK();if(k===t0)return L('Today');if(k===addD(t0,1))return L('Tomorrow');try{const d=new Date(k+'T12:00');return cap(d.toLocaleDateString(LOC(),{weekday:'short'}).replace(/\./g,''))+' '+d.getDate();}catch(e){return k;}};
const nextDays=n=>{const out=[];let k=todayK();for(let i=0;i<21&&out.length<n;i++){if(workDay(k))out.push(k);k=addD(k,1);}return out;};
const plusDays=n=>{let k=addD(todayK(),n);if(wd(k)===6)k=addD(k,1);return k;};
const ageDays=ts=>{const a=new Date(ts||Date.now());a.setHours(0,0,0,0);const b=new Date();b.setHours(0,0,0,0);return Math.max(0,Math.round((b-a)/864e5));};
const agoTxt=n=>n<=0?L('today'):n===1?L('1 day'):n+' '+L('days');
/* ───────── who ───────── */
const can=()=>{try{return !!schedCanEdit();}catch(e){return false;}};
const empName=id=>{const e=(D.emps||[]).find(x=>x.id===id);return e&&e.name?String(e.name).split(' ')[0]:'';};
const crewNm=id=>{const c=(D.crews||[]).find(x=>x.id===id);return c?c.name:'';};
const sName=id=>{try{return siteName(id)||'';}catch(e){const s=(D.sites||[]).find(x=>x.id===id);return s?s.name:'';}};
const short=n=>String(n||'').split(',')[0].trim();
/* ───────── data ───────── */
const A=()=>{if(!Array.isArray(D.visits))D.visits=[];return D.visits;};
const get=id=>A().find(v=>v&&v.id===id);
const newId=()=>{try{return nid('v');}catch(e){return 'v'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}};
function hist(v,a,o){const m=M();const ts=Date.now();let key='h_'+ts+'_'+J(m.id||'x');while(v[key])key+='x';v[key]=Object.assign({a:a,ts:ts,by:m.id||''},o||{});}
function touch(v){const m=M();v.upd=Date.now();v.updBy=m.id||'';try{save();}catch(e){}}
const hOf=v=>Object.keys(v).filter(k=>k.slice(0,2)==='h_'&&v[k]&&typeof v[k]==='object').map(k=>v[k]).sort((a,b)=>(b.ts||0)-(a.ts||0));
const KINDS=[['new','New job start'],['svc','Service call'],['back','Change or go back'],['small','Small job']];
const kindL=k=>{const x=KINDS.find(y=>y[0]===k);return L(x?x[1]:'Scheduled job');};
const DURS=[['2h','1–2 hours'],['half','Half a day'],['full','Full day'],['more','More']];
const durL=d=>{const x=DURS.find(y=>y[0]===d);return x?L(d==='more'?'More than a day':x[1]):'';};
const durS=d=>({'2h':L('1–2 hrs'),half:L('Half day'),full:L('Full day'),more:L('2+ days')}[d]||'');
const WHYS=[['cust','Customer not ready'],['booked','We were booked'],['weather','Weather'],['other','Other']];
const whyL=w=>{const x=WHYS.find(y=>y[0]===w);return x?L(x[1]):'';};
const nm=v=>{if(v.site){const p=sName(v.site).split(',');return {a:p[0].trim(),b:p.slice(1).join(',').trim().replace(/\s+\d{5}(?=\s|$)/,'')};}return {a:v.name||v.addr||'—',b:v.name?(v.addr||L('No job in the app yet')):L('No job in the app yet')};};
/* ───────── what the schedule says (read only) ───────── */
let CACHE=null;
const realA=L0=>(L0||[]).filter(a=>a&&a.site&&a.start!=null);
function dayJobs(cid,k){try{return realA(effectiveAsgs(cid,k)).slice().sort((a,b)=>a.start-b.start);}catch(e){return [];}}
function sitesOn(k){if(!CACHE)CACHE={};if(CACHE[k])return CACHE[k];const m=new Map();(D.crews||[]).forEach(c=>dayJobs(c.id,k).forEach(a=>{if(!m.has(a.site))m.set(a.site,c.id);}));
  try{if(typeof loansForDay==='function')loansForDay(k).forEach(x=>{const s=x&&(x.site||(x.a&&x.a.site));if(s&&!m.has(s))m.set(s,'');});}catch(e){}
  CACHE[k]=m;return m;}
const onDay=(site,k)=>!!site&&sitesOn(k).has(site);
const hasJob=(cid,k,site)=>dayJobs(cid,k).some(a=>a.site===site);
function nextOn(site){if(!site)return null;let k=todayK();for(let i=0;i<14;i++){const m=sitesOn(k);if(m.has(site))return {k:k,c:m.get(site)};k=addD(k,1);}return null;}
/* where a visit stands right now: 'due' | 'ready' | 'off' | 'wait' | null (not on the list) */
function stOf(v){if(!v||v.deleted||v.st==='closed')return null;const t0=todayK();
  if(v.st==='hold')return (v.chk||t0)<=t0?'due':'wait';
  if(v.st==='sched'){if(!v.sDay||v.sDay<t0)return null;if(onDay(v.site,v.sDay))return null;return v.back?'off':'ready';}
  return v.back?'off':'ready';}
/* a visit that was sent back to the list but whose job is on that day again (Undo, or put back by hand) is scheduled again */
function reconcile(){let ch=false;const t0=todayK();A().forEach(v=>{if(!v||v.st!=='open'||!v.back||!v.site||!v.fromDay||v.fromDay<t0)return;
    if(v.offAt&&Date.now()-v.offAt<1500)return;
    if(onDay(v.site,v.fromDay)){v.st='sched';v.sDay=v.fromDay;v.sCrew=sitesOn(v.fromDay).get(v.site)||v.fromCrew||'';v.back=false;hist(v,'again',{d:v.sDay,c:v.sCrew});v.upd=Date.now();v.updBy=M().id||'';ch=true;}});
  if(ch){try{save();}catch(e){}}}
function groups(){const g={due:[],ready:[],off:[],wait:[]};A().forEach(v=>{const s=stOf(v);if(s)g[s].push(v);});
  const old=(a,b)=>(a.ts||0)-(b.ts||0);g.due.sort((a,b)=>String(a.chk).localeCompare(String(b.chk))||old(a,b));g.ready.sort(old);g.off.sort((a,b)=>(a.offAt||a.ts||0)-(b.offAt||b.ts||0));g.wait.sort((a,b)=>String(a.chk).localeCompare(String(b.chk)));return g;}
function counts(){const g=groups();const act=g.due.concat(g.ready,g.off);return {n:act.length,old:g.ready.concat(g.off).filter(v=>ageDays(v.ts)>7).length,due:g.due.length,wait:g.wait.length,all:act.length+g.wait.length};}
/* ───────── icons ───────── */
const svg=(p,s,w)=>'<svg width="'+(s||16)+'" height="'+(s||16)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.9)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const IC={
 new:'<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6l1-8z"/>',
 svc:'<path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2.1 2.1 0 0 1-3-3l9.4-9.4z"/><path d="M14.7 6.3l2.8-2.8"/>',
 back:'<path d="M9 14l-4-4 4-4"/><path d="M5 10h9a5 5 0 0 1 0 10h-3"/>',
 small:'<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
 job:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 cal:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 calx:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M9.5 13.5l5 4M14.5 13.5l-5 4"/>',
 user:'<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 dur:'<path d="M7 3h10M7 21h10M8 3v3.5a4 4 0 0 0 1.6 3.2L12 12l2.4-2.3A4 4 0 0 0 16 6.5V3M8 21v-3.5a4 4 0 0 1 1.6-3.2L12 12l2.4 2.3a4 4 0 0 1 1.6 3.2V21"/>',
 pause:'<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',chev:'<path d="M9 5l7 7-7 7"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 move:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15h6M13 13l2 2-2 2"/>',
 gone:'<circle cx="12" cy="12" r="8.5"/><path d="M8.5 8.5l7 7"/>',
 list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
 pen:'<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
 empty:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8.5 15l2.5 2.5 4.5-5"/>'
};
const kIcon=(k,s)=>svg(IC[k]||IC.job,s||15);
/* ───────── css ───────── */
function css(){if($('p33css'))return;const s=document.createElement('style');s.id='p33css';s.textContent=
 '.p33seg{display:flex;background:var(--sc-track,#ECECF1);border-radius:11px;padding:2px;margin:2px 0 12px;max-width:420px}'
+'.p33seg button{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;gap:7px;height:40px;border:0;background:none;border-radius:9px;font:inherit;font-size:14px;font-weight:500;color:var(--sc-mut,#8A8A93);cursor:pointer;padding:0 8px;white-space:nowrap;-webkit-tap-highlight-color:transparent}'
+'.p33seg button.on{background:var(--sc-surf,#fff);color:var(--sc-ink,#1F1E2A);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.1),0 0 0 .5px rgba(0,0,0,.04)}'
+'html[data-theme=dark] .p33seg button.on{background:#48484a;box-shadow:none}'
+'.p33seg i{font-style:normal;font-size:12px;font-weight:700;min-width:20px;height:20px;line-height:20px;padding:0 6px;border-radius:10px;background:rgba(120,120,128,.16);color:inherit;box-sizing:border-box;text-align:center}'
+'.p33seg i.r{background:var(--sc-red,#D53C36);color:#fff}'
+'.p33sumrow{display:flex!important;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:2px 14px}'
+'.p33sum{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--sc-ink,#1F1E2A);cursor:pointer;padding:6px 0 6px 2px;margin:-6px 0;-webkit-tap-highlight-color:transparent}'
+'.p33sum u{text-decoration:none;width:7px;height:7px;border-radius:50%;background:var(--sc-red,#D53C36);flex:none}.p33sum svg{color:var(--sc-mut,#8A8A93)}.p33sum em{font-style:normal;font-weight:500;color:var(--sc-mut,#8A8A93)}'
+'#p33view{display:none}#pg-sched.p33on #p33view{display:block;padding-bottom:104px}'
+'@media(max-width:899px){#pg-sched.p33on>#todayBoard{height:0!important;overflow:hidden!important;visibility:hidden!important;margin:0!important;padding:0!important}#pg-sched.p33on>#goHomeBox2,#pg-sched.p33on>#schedChips,#pg-sched.p33on>#schedList,#pg-sched.p33on>#schedNote{display:none!important}}'
+'@media(min-width:900px){#pg-sched.p33on.on{display:grid;grid-template-columns:minmax(340px,430px) minmax(0,1fr);column-gap:24px;align-items:start}#pg-sched.p33on>*{grid-column:1/-1}#pg-sched.p33on>#p33view{grid-column:1;padding-bottom:40px}#pg-sched.p33on>#todayBoard{grid-column:2;min-width:0}'
+'#pg-sched.p33on .p23list{grid-template-columns:1fr}#p33fab{display:none!important}}'
+'@media(min-width:1500px){#pg-sched.p33on .p23list{grid-template-columns:1fr 1fr}}'
+'.p33top{display:none;align-items:center;justify-content:space-between;gap:12px;margin:0 2px 2px;min-height:40px}.p33top b{font-size:13px;font-weight:500;color:var(--sc-mut,#8A8A93)}@media(min-width:900px){.p33top{display:flex}}'
+'.p33new{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px 0 11px;border:0;border-radius:18px;background:var(--sc-ink,#1F1E2A);color:var(--sc-surf,#fff);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}'
+'.p33sec{display:flex;align-items:center;gap:8px;margin:18px 4px 8px;font-size:12px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--sc-mut,#8A8A93)}.p33sec:first-child{margin-top:6px}'
+'.p33sec i{font-style:normal;letter-spacing:0;font-weight:600;opacity:.8}.p33sec.r{color:var(--sc-red,#D53C36)}'
+'.p33c{background:var(--card,#fff);border-radius:14px;padding:14px 14px 13px 16px;margin-bottom:10px;box-shadow:0 1px 2px rgba(0,0,0,.05);cursor:pointer;position:relative;-webkit-tap-highlight-color:transparent;transition:box-shadow .15s}'
+'html[data-theme=dark] .p33c{background:#1c1c1e;box-shadow:none}'
+'.p33c.want{box-shadow:0 0 0 1.5px var(--sc-rgh,#4257C9),0 1px 2px rgba(0,0,0,.05)}.p33c.drag{opacity:.45}'
+'@media(hover:hover){.p33c:hover{box-shadow:0 2px 10px rgba(0,0,0,.09)}.p33c.want:hover{box-shadow:0 0 0 1.5px var(--sc-rgh,#4257C9),0 2px 10px rgba(0,0,0,.09)}.p33c[draggable=true]{cursor:grab}}'
+'.p33r1{display:flex;align-items:flex-start;gap:12px}.p33nm{flex:1;min-width:0;padding-top:1px}'
+'.p33nm b{display:block;font-size:16.5px;font-weight:700;letter-spacing:-.01em;line-height:1.25;color:var(--sc-ink,#1F1E2A);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
+'.p33nm span{display:block;font-size:13.5px;line-height:1.35;color:var(--sc-mut,#8A8A93);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
+'.p33go{flex:none;position:relative;height:34px;padding:0 14px;border:0;border-radius:17px;background:var(--sc-ink,#1F1E2A);color:var(--sc-surf,#fff);font:inherit;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}'
+'.p33go:after{content:"";position:absolute;left:0;right:0;top:-6px;bottom:-6px}.p33go.q{background:var(--sc-track,#ECECF1);color:var(--sc-ink,#1F1E2A)}.p33go.r{background:var(--sc-red,#D53C36);color:#fff}'
+'html[data-theme=dark] .p33go,html[data-theme=dark] .p33new,html[data-theme=dark] .p33fab,html[data-theme=dark] .p33btn{background:#f2f2f7;color:#111}html[data-theme=dark] .p33go.q{background:#2c2c2e;color:#f2f2f7}html[data-theme=dark] .p33go.r{background:#D53C36;color:#fff}'
+'.p33wh{font-size:14.5px;line-height:1.4;color:var(--sc-ink,#1F1E2A);margin-top:9px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}'
+'.p33stl{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;line-height:1.35;margin-top:8px;color:var(--sc-mut,#8A8A93)}.p33stl svg{flex:none}.p33stl span{min-width:0;overflow-wrap:anywhere}'
+'.p33stl.b{color:var(--sc-rgh,#4257C9)}.p33stl.r{color:var(--sc-red,#D53C36)}.p33stl.g{color:var(--sc-fin,#178A5C)}.p33stl.m{font-weight:500}'
+'.p33mt{display:flex;flex-wrap:wrap;align-items:center;gap:5px 12px;margin-top:10px;padding-top:10px;border-top:1px solid var(--sc-line,rgba(60,60,67,.13));font-size:12.5px;color:var(--sc-mut,#8A8A93)}'
+'.p33mt span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.p33mt svg{flex:none;opacity:.85}.p33mt .old{color:var(--sc-red,#D53C36);font-weight:600}.p33mt .old svg{opacity:1}'
+'.p33mt .k{font-weight:600}.k-new{color:#3F56C8}.k-svc{color:#C2571B}.k-back{color:#7A4BC4}.k-small{color:#157A52}.k-job{color:var(--sc-mut,#8A8A93)}'
+'html[data-theme=dark] .k-new{color:#8B9BFF}html[data-theme=dark] .k-svc{color:#F2995C}html[data-theme=dark] .k-back{color:#B99BF0}html[data-theme=dark] .k-small{color:#4FD49A}'
+'.p33q{width:100%;box-sizing:border-box;height:42px;border:0!important;border-radius:11px!important;background:var(--sc-track,#ECECF1)!important;padding:0 14px!important;font:inherit;font-size:15px!important;color:var(--sc-ink,#1F1E2A);margin:4px 0 4px;outline:none}'
+'.p33emp{text-align:center;padding:56px 26px 30px}.p33emp .ic{width:68px;height:68px;border-radius:50%;background:var(--sc-track,#ECECF1);color:var(--sc-mut,#8A8A93);display:grid;place-items:center;margin:0 auto 18px}'
+'.p33emp b{display:block;font-size:18px;font-weight:700;letter-spacing:-.01em;color:var(--sc-ink,#1F1E2A)}.p33emp p{font-size:14.5px;line-height:1.5;color:var(--sc-mut,#8A8A93);margin:8px auto 22px;max-width:310px}'
+'.p33fab{position:fixed;left:16px;bottom:calc(26px + env(safe-area-inset-bottom,0px));z-index:40;display:none;align-items:center;gap:8px;height:50px;padding:0 22px 0 17px;border:0;border-radius:25px;background:var(--sc-ink,#1F1E2A);color:#fff;font:inherit;font-size:15.5px;font-weight:600;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.24);cursor:pointer;-webkit-tap-highlight-color:transparent}'
+'#pg-sched.p33on.on .p33fab{display:inline-flex}'
+'.p23c.p33drop .p23card{outline:2.5px dashed var(--sc-rgh,#4257C9);outline-offset:-3px}.p33hint{font-size:12.5px;color:var(--sc-mut,#8A8A93);margin:10px 4px 0;display:none}@media(min-width:900px) and (hover:hover){.p33hint{display:block}}'
/* sheet */
+'.p33ov{position:fixed;inset:0;z-index:270;background:rgba(0,0,0,.4);display:flex;align-items:flex-end;justify-content:center;opacity:0;pointer-events:none;transition:opacity .2s}.p33ov.on{opacity:1;pointer-events:auto}'
+'.p33sh{width:100%;max-width:520px;max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;background:var(--pnbg,#fff);color:var(--sc-ink,#1F1E2A);border-radius:20px 20px 0 0;box-shadow:0 -8px 40px rgba(0,0,0,.2);transform:translateY(24px);transition:transform .22s cubic-bezier(.2,.8,.2,1)}.p33ov.on .p33sh{transform:none}'
+'@media(min-width:700px){.p33ov{align-items:center;padding:24px}.p33sh{border-radius:20px;max-height:86vh}}'
+'.p33hd{flex:none;position:relative;padding:10px 58px 10px 20px}.p33hd:before{content:"";display:block;width:36px;height:5px;border-radius:3px;background:var(--sc-track,#ECECF1);margin:0 auto 12px;transform:translateX(19px)}@media(min-width:700px){.p33hd:before{visibility:hidden;margin-bottom:4px}}'
+'.p33hd.sc{box-shadow:0 1px 0 var(--sc-line,rgba(60,60,67,.13))}.p33hd h3{margin:0;font-size:20px;font-weight:700;letter-spacing:-.02em;line-height:1.25;overflow-wrap:anywhere}.p33hd p{margin:3px 0 0;font-size:14px;line-height:1.4;color:var(--sc-mut,#8A8A93);overflow-wrap:anywhere}'
+'.p33cl{position:absolute;right:14px;top:22px;width:32px;height:32px;border-radius:50%;border:0;background:var(--sc-track,#ECECF1);color:var(--sc-mut,#8A8A93);display:grid;place-items:center;cursor:pointer;padding:0}.p33cl:after{content:"";position:absolute;inset:-6px}'
+'.p33bd{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:4px 20px 18px}'
+'.p33ft{flex:none;padding:12px 20px calc(14px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--sc-line,rgba(60,60,67,.13))}'
+'.p33btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;padding:6px 16px;box-sizing:border-box;border:0;border-radius:14px;background:var(--sc-ink,#1F1E2A);color:#fff;font:inherit;font-size:16px;font-weight:600;line-height:1.25;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}'
+'.p33btn.red,html[data-theme=dark] .p33btn.red{background:var(--sc-red,#D53C36);color:#fff}.p33btn.sec,html[data-theme=dark] .p33btn.sec{background:var(--sc-track,#ECECF1);color:var(--sc-ink,#1F1E2A)}.p33btn[disabled]{opacity:.4}'
+'.p33err{font-size:13px;font-weight:600;color:var(--sc-red,#D53C36);margin:0 0 8px;text-align:center}'
+'.p33lb{display:flex;align-items:baseline;gap:8px;font-size:13px;font-weight:600;color:var(--sc-mut,#8A8A93);margin:20px 0 8px}.p33lb em{font-style:normal;font-weight:400;opacity:.8}.p33bd>.p33lb:first-child{margin-top:8px}'
+'.p33in{width:100%;box-sizing:border-box;height:48px;border:1px solid var(--sc-line,rgba(60,60,67,.18))!important;border-radius:12px!important;background:var(--pnbg,#fff)!important;padding:0 14px!important;font:inherit;font-size:16px!important;color:var(--sc-ink,#1F1E2A);outline:none;margin:0}.p33in:focus{border-color:var(--sc-ink,#1F1E2A)!important}.p33in+.p33in{margin-top:8px}'
+'.p33res{margin-top:6px;border:1px solid var(--sc-line,rgba(60,60,67,.18));border-radius:12px;overflow:hidden}.p33res:empty{display:none}'
+'.p33res button{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:7px 14px;border:0;border-top:1px solid var(--sc-line,rgba(60,60,67,.13));background:none;font:inherit;font-size:15px;color:var(--sc-ink,#1F1E2A);text-align:left;cursor:pointer}.p33res button:first-child{border-top:0}'
+'.p33res button span{flex:1;min-width:0}.p33res button b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p33res button small{display:block;font-size:12.5px;color:var(--sc-mut,#8A8A93);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p33res button svg{flex:none;color:var(--sc-mut,#8A8A93)}'
+'.p33pick{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 8px 8px 14px;border-radius:12px;background:var(--sc-track,#ECECF1)}.p33pick span{flex:1;min-width:0}.p33pick b{display:block;font-size:16px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}.p33pick small{display:block;font-size:13px;color:var(--sc-mut,#8A8A93);overflow-wrap:anywhere}'
+'.p33lnk{flex:none;border:0;background:none;font:inherit;font-size:14px;font-weight:600;color:var(--sc-rgh,#4257C9);padding:0 10px;min-height:44px;cursor:pointer}'
+'.p33kg{display:grid;grid-template-columns:1fr 1fr;gap:8px}.p33kg button{display:flex;align-items:center;gap:9px;min-height:50px;padding:6px 12px;border:1px solid var(--sc-line,rgba(60,60,67,.18));border-radius:12px;background:none;font:inherit;font-size:14.5px;font-weight:500;line-height:1.2;color:var(--sc-ink,#1F1E2A);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}'
+'.p33kg button svg{flex:none}.p33kg button.on{border-color:var(--sc-ink,#1F1E2A);box-shadow:inset 0 0 0 1px var(--sc-ink,#1F1E2A);font-weight:600}'
+'.p33ch{display:flex;flex-wrap:wrap;gap:8px}.p33ch button,.p33ch label{position:relative;margin:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 15px;box-sizing:border-box;border:1px solid var(--sc-line,rgba(60,60,67,.18));border-radius:22px;background:none;font:inherit;font-size:14.5px;font-weight:500;color:var(--sc-ink,#1F1E2A);white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}'
+'.p33ch .on{background:var(--sc-ink,#1F1E2A);border-color:var(--sc-ink,#1F1E2A);color:var(--pnbg,#fff);font-weight:600}.p33ch label input{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0!important;padding:0!important;margin:0;cursor:pointer}'
+'.p33ch.eq{display:grid;grid-template-columns:repeat(4,1fr)}.p33ch.eq button{padding:0 4px;white-space:normal;line-height:1.15;font-size:13.5px}'
+'.p33cg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.p33cg button{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;min-height:56px;padding:6px 12px;border:1px solid var(--sc-line,rgba(60,60,67,.18));border-radius:12px;background:none;font:inherit;color:var(--sc-ink,#1F1E2A);text-align:left;cursor:pointer;min-width:0;-webkit-tap-highlight-color:transparent}'
+'.p33cg b{font-size:14.5px;font-weight:600;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p33cg small{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--sc-mut,#8A8A93);white-space:nowrap}.p33cg small u{text-decoration:none;width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}.p33cg small.f{color:var(--sc-fin,#178A5C)}'
+'.p33cg button.on{border-color:var(--sc-ink,#1F1E2A);box-shadow:inset 0 0 0 1px var(--sc-ink,#1F1E2A)}'
+'.p33nt{font-size:13px;line-height:1.45;color:var(--sc-mut,#8A8A93);margin:10px 2px 0}.p33nt.box{background:var(--sc-track,#ECECF1);border-radius:12px;padding:10px 14px;margin:6px 0 4px;color:var(--sc-ink,#1F1E2A)}'
+'.p33rw{display:flex;align-items:center;gap:14px;width:100%;min-height:64px;padding:10px 14px;box-sizing:border-box;border:1px solid var(--sc-line,rgba(60,60,67,.18));border-radius:14px;background:none;font:inherit;color:var(--sc-ink,#1F1E2A);text-align:left;cursor:pointer;margin-top:8px;-webkit-tap-highlight-color:transparent}.p33rw:first-child{margin-top:4px}'
+'.p33rw .ic{flex:none;width:36px;height:36px;border-radius:50%;background:var(--sc-track,#ECECF1);display:grid;place-items:center;color:var(--sc-ink,#1F1E2A)}.p33rw span{flex:1;min-width:0}.p33rw b{display:block;font-size:16px;font-weight:600;line-height:1.3}.p33rw small{display:block;font-size:13px;line-height:1.35;color:var(--sc-mut,#8A8A93);margin-top:1px}'
+'.p33rw .rd{flex:none;width:22px;height:22px;border-radius:50%;border:1.5px solid var(--sc-line,rgba(60,60,67,.3));box-sizing:border-box;display:grid;place-items:center;color:transparent}'
+'.p33rw.on{border-color:var(--sc-ink,#1F1E2A);box-shadow:inset 0 0 0 1px var(--sc-ink,#1F1E2A)}.p33rw.on .rd{background:var(--sc-ink,#1F1E2A);border-color:var(--sc-ink,#1F1E2A);color:var(--pnbg,#fff)}.p33rw.on .ic{background:var(--sc-ink,#1F1E2A);color:var(--pnbg,#fff)}'
+'.p33sub{margin:10px 0 4px 2px}.p33sub .p33lb{margin-top:6px}'
+'.p33dl{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:13.5px;color:var(--sc-mut,#8A8A93);margin:2px 0 0}.p33dl span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.p33dl .k{font-weight:600}'
+'.p33what{font-size:16px;line-height:1.45;margin:14px 0 0;overflow-wrap:anywhere}'
+'.p33h{margin:0;padding:0;list-style:none}.p33h li{display:flex;gap:12px;padding:9px 0;border-top:1px solid var(--sc-line,rgba(60,60,67,.13));font-size:14px;line-height:1.4}.p33h li:first-child{border-top:0}.p33h time{flex:none;width:112px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--sc-mut,#8A8A93);font-size:13px}.p33h span{flex:1;min-width:0;overflow-wrap:anywhere}.p33h em{font-style:normal;color:var(--sc-mut,#8A8A93)}'
+'.p33acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}.p33acts button{flex:1 1 auto;min-height:46px;padding:0 14px;border:1px solid var(--sc-line,rgba(60,60,67,.18));border-radius:12px;background:none;font:inherit;font-size:14.5px;font-weight:600;color:var(--sc-ink,#1F1E2A);white-space:nowrap;cursor:pointer}.p33acts button.red{color:var(--sc-red,#D53C36)}'
+'html.p33lock,html.p33lock body{overflow:hidden}';
 document.head.appendChild(s);}
/* ───────── the page: switch, summary line, list ───────── */
let VIEW='sched',Q='',SW=0;
/* the week strip remembers its scroll in pixels; when the board gets narrower or wider (computer, two columns) put the chosen week back in view */
function fixStrip(){try{const sp=$('p23strip');if(!sp)return;const w=sp.clientWidth;if(!w)return;if(SW&&Math.abs(SW-w)>2){const k=selK();const cells=[...sp.querySelectorAll('.p23d')];const i=cells.findIndex(b=>b.dataset.k===k);if(i>=0){const cw=cells[0].getBoundingClientRect().width;sp.scrollLeft=Math.max(0,(i-new Date(k+'T12:00').getDay())*cw);}}SW=w;}catch(e){}}
function after(){const pg=$('pg-sched');if(!pg)return;CACHE=null;
  const h2=pg.querySelector('.p8h2')||pg.querySelector('h2');let sw=$('p33sw'),vw=$('p33view'),fab=$('p33fab');
  let mine=false;try{mine=M().role==='worker'||(M().role==='office'&&!M().all&&!can());}catch(e){}
  if(!can()||mine){if(sw)sw.remove();if(vw)vw.remove();if(fab)fab.remove();pg.classList.remove('p33on');return;}
  css();reconcile();CACHE=null;
  if(!sw){sw=document.createElement('div');sw.id='p33sw';sw.className='p33seg';sw.setAttribute('role','tablist');if(h2&&h2.parentNode===pg)pg.insertBefore(sw,h2.nextSibling);else pg.insertBefore(sw,pg.firstChild);}
  const tb=$('todayBoard');
  if(!vw){vw=document.createElement('div');vw.id='p33view';if(tb&&tb.parentNode===pg)pg.insertBefore(vw,tb);else pg.appendChild(vw);}
  if(!fab){fab=document.createElement('button');fab.type='button';fab.id='p33fab';fab.className='p33fab';fab.onclick=()=>P33.add();pg.appendChild(fab);}
  fab.innerHTML=svg(IC.plus,18,2.4)+E(L('Needs a visit'));
  const c=counts();const red=c.old>0||c.due>0;
  sw.innerHTML='<button type="button" role="tab" class="'+(VIEW==='sched'?'on':'')+'" onclick="P33.view(\'sched\')">'+E(L('Schedule'))+'</button>'
    +'<button type="button" role="tab" class="'+(VIEW==='need'?'on':'')+'" onclick="P33.view(\'need\')">'+E(L('Needs a day'))+(c.n?'<i class="'+(red?'r':'')+'">'+c.n+'</i>':'')+'</button>';
  pg.classList.toggle('p33on',VIEW==='need');
  if(VIEW==='need')list();else{vw.innerHTML='';sumLine(c);}
  if(VIEW==='need')dropWire();fixStrip();}
function sumLine(c){if(!c.n)return;const p=document.querySelector('#todayBoard .p23sum');if(!p||p.querySelector('.p33sum'))return;
  const bits=[c.n+' '+L(c.n===1?'needs a day':'need a day')];if(c.old)bits.push(c.old+' '+L('over a week'));else if(c.due)bits.push(c.due+' '+L('to check back'));
  p.classList.add('p33sumrow');const first=document.createElement('span');while(p.firstChild)first.appendChild(p.firstChild);p.appendChild(first);
  const a=document.createElement('a');a.className='p33sum';a.setAttribute('role','button');a.onclick=()=>P33.view('need');
  a.innerHTML=((c.old||c.due)?'<u></u>':'')+E(bits[0])+(bits[1]?'<em>· '+E(bits[1])+'</em>':'')+svg(IC.chev,13,2.2);p.appendChild(a);}
function card(v,sec){const n=nm(v);const k=v.kind||'job';const age=ageDays(v.ts);const sk=selK();const t0=todayK();let st='',btn='',cls='';
  if(sec==='due'){const late=v.chk&&v.chk<t0;st='<div class="p33stl r">'+svg(IC.clock,14)+'<span>'+E(late?L('Check back was')+' '+fmtD(v.chk):L('Check back today'))+'</span></div>';btn='<button type="button" class="p33go r" onclick="event.stopPropagation();P33.act(\''+J(v.id)+'\')">'+E(L('Ready?'))+'</button>';}
  else if(sec==='wait'){st='<div class="p33stl">'+svg(IC.pause,14)+'<span>'+E(L('Check back')+' '+fmtD(v.chk))+'</span></div>';btn='<button type="button" class="p33go q" onclick="event.stopPropagation();P33.act(\''+J(v.id)+'\')">'+E(L("They're ready"))+'</button>';}
  else{btn='<button type="button" class="p33go" onclick="event.stopPropagation();P33.act(\''+J(v.id)+'\')">'+E(L('Put on a day'))+'</button>';
    if(sec==='off'&&v.fromDay)st+='<div class="p33stl m">'+svg(IC.calx,14)+'<span>'+E(L('Was on')+' '+fmtD(v.fromDay)+(crewNm(v.fromCrew)?' · '+crewNm(v.fromCrew):'')+(whyL(v.why)?' · '+whyL(v.why):''))+'</span></div>';
    if(v.want&&v.want>=t0){st+='<div class="p33stl b">'+svg(IC.cal,14)+'<span>'+E(L('Wanted for')+' '+fmtDrel(v.want)+(crewNm(v.wantCrew)?' · '+crewNm(v.wantCrew):''))+'</span></div>';if(v.want===sk)cls=' want';}
    const on=nextOn(v.site);if(on)st+='<div class="p33stl g">'+svg(IC.check,14,2.2)+'<span>'+E(L('On the schedule')+' '+fmtDrel(on.k)+(crewNm(on.c)?' · '+crewNm(on.c):''))+'</span></div>';}
  const who=empName(v.by);
  return '<div class="p33c'+cls+'" data-id="'+E(v.id)+'" onclick="P33.open(\''+J(v.id)+'\')">'
   +'<div class="p33r1"><div class="p33nm"><b>'+E(n.a)+'</b>'+(n.b?'<span>'+E(n.b)+'</span>':'')+'</div>'+btn+'</div>'
   +(v.what?'<div class="p33wh">'+E(v.what)+'</div>':'')+st
   +'<div class="p33mt"><span class="k k-'+E(k)+'">'+kIcon(k,14)+E(kindL(v.kind))+'</span>'+(who?'<span>'+svg(IC.user,13)+E(who)+'</span>':'')
   +'<span class="'+(age>7&&sec!=='wait'?'old':'')+'">'+svg(IC.clock,13)+E(agoTxt(age))+'</span>'+(durS(v.dur)?'<span>'+svg(IC.dur,13)+E(durS(v.dur))+'</span>':'')+'</div></div>';}
function list(){const vw=$('p33view');if(!vw)return;const g=groups();const total=g.due.length+g.ready.length+g.off.length+g.wait.length;
  const top='<div class="p33top"><b>'+(total?E(L('Drag a visit onto a crew to put it on')+' '+fmtDrel(selK())):'')+'</b><button type="button" class="p33new" onclick="P33.add()">'+svg(IC.plus,16,2.4)+E(L('Needs a visit'))+'</button></div>';
  if(!total){vw.innerHTML=top+'<div class="p33emp"><div class="ic">'+svg(IC.empty,30,1.6)+'</div><b>'+E(L('Nothing is waiting for a day'))+'</b><p>'+E(L('When a job, a service call or a go-back needs a visit and there is no day for it yet, put it here so it is not forgotten.'))+'</p></div>';return;}
  const q=Q.trim().toLowerCase();const hit=v=>{if(!q)return true;const n=nm(v);return (n.a+' '+n.b+' '+(v.what||'')+' '+(v.name||'')).toLowerCase().includes(q);};
  const sec=(key,title,red)=>{const a=g[key].filter(hit);return a.length?'<div class="p33sec'+(red?' r':'')+'"><span>'+E(L(title))+'</span><i>'+a.length+'</i></div>'+a.map(v=>card(v,key)).join(''):'';};
  let h=sec('due','Check back today',true)+sec('ready','Ready to schedule')+sec('off',"Didn't happen")+sec('wait','Waiting on the customer');
  if(!h)h='<div class="p33emp" style="padding-top:30px"><p>'+E(L('Nothing found'))+'</p></div>';
  const keep=document.activeElement&&document.activeElement.id==='p33q';
  vw.innerHTML=top+(total>12?'<input class="p33q" id="p33q" placeholder="'+E(L('Search…'))+'" value="'+E(Q)+'" oninput="P33.q(this.value)" autocomplete="off">':'')+'<div id="p33cards">'+h+'</div>';
  if(keep){const i=$('p33q');if(i){i.focus();try{i.setSelectionRange(Q.length,Q.length);}catch(e){}}}
  dragWire();}
/* ───────── computer: drag a visit onto a crew ───────── */
let DRAG=null;
const wide=()=>{try{return window.matchMedia('(min-width:900px)').matches;}catch(e){return false;}};
function dragWire(){if(!wide())return;document.querySelectorAll('#p33view .p33c').forEach(c=>{const v=get(c.dataset.id);const s=stOf(v);if(!v||s==='wait')return;c.setAttribute('draggable','true');
    c.addEventListener('dragstart',e=>{DRAG=c.dataset.id;c.classList.add('drag');try{e.dataTransfer.setData('application/x-p33',DRAG);e.dataTransfer.effectAllowed='move';}catch(x){}});
    c.addEventListener('dragend',()=>{DRAG=null;c.classList.remove('drag');document.querySelectorAll('.p33drop').forEach(x=>x.classList.remove('p33drop'));});});}
const dropBox=e=>{const t=e.target&&e.target.closest?e.target.closest('#todayBoard .p23c[data-crew]'):null;if(!t)return null;const cid=t.dataset.crew;return (D.crews||[]).some(c=>c.id===cid)?t:null;};
let WIRED=false;
function dropWire(){if(WIRED)return;WIRED=true;
  document.addEventListener('dragover',e=>{if(!DRAG)return;const b=dropBox(e);if(!b)return;e.preventDefault();e.stopPropagation();document.querySelectorAll('.p33drop').forEach(x=>{if(x!==b)x.classList.remove('p33drop');});b.classList.add('p33drop');},true);
  document.addEventListener('drop',e=>{if(!DRAG)return;const b=dropBox(e);if(!b)return;e.preventDefault();e.stopPropagation();b.classList.remove('p33drop');const id=DRAG;DRAG=null;P33.drop(id,b.dataset.crew,selK());},true);}
/* ───────── the sheet ───────── */
let S=null;
function shell(){let o=$('p33ov');if(o)return o;o=document.createElement('div');o.id='p33ov';o.className='p33ov';o.onclick=e=>{if(e.target===o)P33.close();};
  o.innerHTML='<div class="p33sh" role="dialog" aria-modal="true"><div class="p33hd"><h3 id="p33ttl"></h3><p id="p33sub"></p><button type="button" class="p33cl" aria-label="Close" onclick="P33.close()">'+svg(IC.x,15,2.4)+'</button></div><div class="p33bd" id="p33bd" onscroll="this.previousElementSibling.classList.toggle(\'sc\',this.scrollTop>2)"></div><div class="p33ft" id="p33ft"></div></div>';
  document.body.appendChild(o);return o;}
function openSheet(s){css();S=s;const o=shell();draw(true);document.documentElement.classList.add('p33lock');requestAnimationFrame(()=>o.classList.add('on'));}
function closeSheet(){const o=$('p33ov');S=null;if(o)o.classList.remove('on');document.documentElement.classList.remove('p33lock');}
const dayChipsHtml=(key,sel,o)=>{o=o||{};const days=nextDays(o.n||5).filter(k=>!o.not||k!==o.not);const custom=sel&&sel!=='none'&&!days.includes(sel);
  return '<div class="p33ch">'+(o.none?'<button type="button" class="'+(sel==='none'||!sel?'on':'')+'" onclick="P33.set(\''+key+'\',\'none\')">'+E(L('No day yet'))+'</button>':'')
   +days.map(k=>'<button type="button" class="'+(sel===k?'on':'')+'" onclick="P33.set(\''+key+'\',\''+k+'\')">'+E(chipD(k))+'</button>').join('')
   +'<label class="'+(custom?'on':'')+'">'+svg(IC.cal,15)+E(custom?fmtD0(sel):L('Pick a day'))+'<input type="date" min="'+todayK()+'" value="'+(custom?sel:'')+'" onchange="if(this.value)P33.set(\''+key+'\',this.value)" onclick="try{this.showPicker()}catch(e){}"></label></div>';};
const backChipsHtml=(key,sel)=>{const opts=[[plusDays(3),'3 days'],[plusDays(7),'1 week'],[plusDays(14),'2 weeks']];const custom=sel&&!opts.some(o=>o[0]===sel);
  return '<div class="p33ch">'+opts.map(o=>'<button type="button" class="'+(sel===o[0]?'on':'')+'" onclick="P33.set(\''+key+'\',\''+o[0]+'\')">'+E(L(o[1]))+'</button>').join('')
   +'<label class="'+(custom?'on':'')+'">'+svg(IC.cal,15)+E(custom?fmtD0(sel):L('Pick a day'))+'<input type="date" min="'+addD(todayK(),1)+'" value="'+(custom?sel:'')+'" onchange="if(this.value)P33.set(\''+key+'\',this.value)" onclick="try{this.showPicker()}catch(e){}"></label></div>';};
function findSites(q){q=String(q||'').trim().toLowerCase();if(!q)return [];let r=[];try{r=window.P26&&P26.find?P26.find(q):[];}catch(e){r=[];}
  if(!r.length)r=(D.sites||[]).filter(s=>s&&!s.deleted&&!s.mergedInto&&String(s.name||'').toLowerCase().includes(q));
  return r.filter(s=>s&&s.stage!=='lost').slice(0,5);}
function resHtml(){if(!S||S.site||S.isNew)return '';const q=(S.q||'').trim();if(q.length<2)return '';const r=findSites(q);
  return r.map(s=>{const p=String(s.name||'').split(',');return '<button type="button" onclick="P33.pick(\''+J(s.id)+'\')"><span><b>'+E(p[0].trim())+'</b>'+(p.length>1?'<small>'+E(p.slice(1).join(',').trim())+'</small>':'')+'</span>'+svg(IC.chev,14,2.2)+'</button>';}).join('')
   +'<button type="button" onclick="P33.pickNew()">'+svg(IC.plus,16,2.2)+'<span><b>'+E(L('New customer'))+': '+E(q)+'</b></span></button>';}
function visitBody(){const s=S;let h='';const put=s.mode==='put';
  if(put){const v=get(s.id)||{};const n=nm(v);
    h+='<div class="p33pick" style="margin-top:6px"><span><b>'+E(n.a)+'</b><small>'+E([v.what,kindL(v.kind)].filter(Boolean).join(' · '))+'</small></span><button type="button" class="p33lnk" onclick="P33.edit(\''+J(s.id)+'\')">'+E(L('Edit'))+'</button></div>';}
  else{h+='<div class="p33lb">'+E(L('Job or customer'))+'</div>';
    if(s.site){const p=sName(s.site).split(',');h+='<div class="p33pick"><span><b>'+E(p[0].trim())+'</b><small>'+E(p.slice(1).join(',').trim())+'</small></span><button type="button" class="p33lnk" onclick="P33.unpick()">'+E(L('Change'))+'</button></div>';}
    else if(s.isNew){h+='<div class="p33pick"><span><b>'+E(s.name)+'</b><small>'+E(L('New customer'))+'</small></span><button type="button" class="p33lnk" onclick="P33.unpick()">'+E(L('Change'))+'</button></div>'
      +'<input class="p33in" style="margin-top:8px" id="p33addr" placeholder="'+E(L('Address (if you have it)'))+'" value="'+E(s.addr||'')+'" oninput="P33.txt(\'addr\',this.value)" autocomplete="off">';}
    else h+='<input class="p33in" id="p33job" placeholder="'+E(L('Search a job, or type a name'))+'" value="'+E(s.q||'')+'" oninput="P33.find(this.value)" autocomplete="off" enterkeyhint="done"><div class="p33res" id="p33res">'+resHtml()+'</div>';
    h+='<div class="p33lb">'+E(L('What is it?'))+'</div><div class="p33kg">'+KINDS.map(k=>'<button type="button" class="'+(s.kind===k[0]?'on':'')+'" onclick="P33.set(\'kind\',\''+k[0]+'\')"><span class="k-'+k[0]+'" style="display:flex">'+kIcon(k[0],19)+'</span>'+E(L(k[1]))+'</button>').join('')+'</div>'
     +'<div class="p33lb">'+E(L('What needs to be done?'))+'<em>'+E(L('Optional'))+'</em></div><input class="p33in" id="p33what" maxlength="140" placeholder="'+E(L('For example: add 2 outlets'))+'" value="'+E(s.what||'')+'" oninput="P33.txt(\'what\',this.value)" autocomplete="off">';}
  h+='<div class="p33lb">'+E(L('When?'))+'</div>'+dayChipsHtml('day',s.day,{none:true,n:4});
  h+='<div class="p33lb">'+E(L('How long?'))+'</div><div class="p33ch eq">'+DURS.map(d=>'<button type="button" class="'+(s.dur===d[0]?'on':'')+'" onclick="P33.set(\'dur\',\''+d[0]+'\')">'+E(L(d[1]))+'</button>').join('')+'</div>';
  if(s.day&&s.day!=='none'){const k=s.day;
    h+='<div class="p33lb">'+E(L('Crew'))+'<em>'+E(fmtD0(k))+'</em></div><div class="p33cg"><button type="button" class="'+(!s.crew?'on':'')+'" onclick="P33.set(\'crew\',\'\')"><b>'+E(L('Decide later'))+'</b></button>'
     +(D.crews||[]).filter(c=>c&&!c.deleted).map(c=>{const n=dayJobs(c.id,k).length;return '<button type="button" class="'+(s.crew===c.id?'on':'')+'" onclick="P33.set(\'crew\',\''+J(c.id)+'\')"><b>'+E(c.name)+'</b><small class="'+(n?'':'f')+'">'+(n?'<u></u>'+E(n===1?L('1 job'):n+' '+L('jobs')):E(L('Free')))+'</small></button>';}).join('')+'</div>';
    if(s.crew){const jobs=dayJobs(s.crew,k);h+='<div class="p33nt">'+(jobs.length?E(crewNm(s.crew)+' '+L('is already on')+' '+jobs.map(a=>short(sName(a.site))).join(', ')+' '+L('that day. This one goes after.')):E(crewNm(s.crew)+' '+L('is free that day.')))+'</div>';}
    if(s.crew&&!s.site&&(s.isNew||(put&&!(get(s.id)||{}).site)))h+='<div class="p33nt box">'+E(L('This customer has no job in the app yet. Create the job, then it goes on the day.'))+'</div>';}
  return h;}
function visitBtn(){const s=S;if(!s.day||s.day==='none')return s.mode==='add'?L('Add to the list'):s.mode==='put'?L('Keep on the list'):L('Save');
  if(s.crew)return L('Put on')+' '+fmtDrel(s.day)+' · '+crewNm(s.crew);return L('Save for')+' '+fmtDrel(s.day)+' · '+L('no crew yet');}
function offBody(){const s=S;const row=(k,ic,t,sub)=>'<button type="button" class="p33rw'+(s.ch===k?' on':'')+'" onclick="P33.set(\'ch\',\''+k+'\')"><div class="ic">'+svg(IC[ic],18)+'</div><span><b>'+E(L(t))+'</b><small>'+E(L(sub))+'</small></span><div class="rd">'+svg(IC.check,13,3)+'</div></button>';
  let h='';if(s.ong)h+='<div class="p33nt box">'+E(short(sName(s.site))+' '+L('is on every workday for this crew. Only')+' '+fmtD(s.k)+' '+L('comes off. The other days stay.'))+'</div>';
  h+=row('keep','list','Still needs a day','It goes on the Needs a day list.');
  h+=row('hold','pause',"The customer isn't ready",'It waits, and the app reminds you to check back.');
  if(s.ch==='hold')h+='<div class="p33sub"><div class="p33lb">'+E(L('Check back in'))+'</div>'+backChipsHtml('chk',s.chk)+'</div>';
  h+=row('move','move','Move it to another day','Same crew, another day.');
  if(s.ch==='move')h+='<div class="p33sub"><div class="p33lb">'+E(L('Which day?'))+'</div>'+dayChipsHtml('to',s.to,{n:4,not:s.k})+'</div>';
  h+=row('gone','gone','Not needed anymore','It just comes off.');
  if(s.ch==='keep'||s.ch==='move')h+='<div class="p33lb">'+E(L('Why? (optional)'))+'</div><div class="p33ch">'+WHYS.map(w=>'<button type="button" class="'+(s.why===w[0]?'on':'')+'" onclick="P33.set(\'why\',\''+w[0]+'\')">'+E(L(w[1]))+'</button>').join('')+'</div>';
  return h;}
const hLine=h=>{const d=h.d?fmtD(h.d):'',c=crewNm(h.c);const dc=[d,c].filter(Boolean).join(' · ');const w=whyL(h.w);
  switch(h.a){case 'add':return L('Added');case 'sched':return L('Put on a day:')+' '+dc;case 'off':return L('Taken off:')+' '+dc+(w?' <em>· '+E(w)+'</em>':'');
   case 'hold':return L('Waiting on the customer, check back')+' '+d;case 'ready':return L('The customer is ready');case 'notyet':return L('Not ready yet, check back')+' '+d;
   case 'move':return L('Moved to')+' '+dc+(w?' <em>· '+E(w)+'</em>':'');case 'again':return L('Back on the schedule:')+' '+dc;case 'job':return L('Job created');case 'close':return L('Not needed anymore');case 'want':return L('Wanted for')+' '+dc;default:return L('Changed');}};
function detailBody(){const v=get(S.id);if(!v)return '';const st=stOf(v);const k=v.kind||'job';const who=empName(v.by);let h='';
  h+='<div class="p33dl"><span class="k k-'+E(k)+'">'+kIcon(k,15)+E(kindL(v.kind))+'</span>'+(who?'<span>'+svg(IC.user,14)+E(who)+'</span>':'')+'<span>'+svg(IC.clock,14)+E(agoTxt(ageDays(v.ts)))+'</span>'+(durL(v.dur)?'<span>'+svg(IC.dur,14)+E(durL(v.dur))+'</span>':'')+'</div>';
  if(v.what)h+='<div class="p33what">'+E(v.what)+'</div>';
  if(st==='wait'||st==='due')h+='<div class="p33nt box">'+E(L('Waiting on the customer · check back')+' '+fmtD(v.chk))+'</div>';
  else if(v.want&&v.want>=todayK())h+='<div class="p33nt box">'+E(L('Wanted for')+' '+fmtD(v.want)+(crewNm(v.wantCrew)?' · '+crewNm(v.wantCrew):''))+'</div>';
  const H=hOf(v);if(H.length)h+='<div class="p33lb">'+E(L('History'))+'</div><ul class="p33h">'+H.slice(0,8).map(x=>{let t='';try{t=cap(new Date(x.ts).toLocaleDateString(LOC(),{month:'short',day:'numeric'}).replace(/\./g,''));}catch(e){}const w=empName(x.by);return '<li><time>'+E(t)+(w?' · '+E(w):'')+'</time><span>'+hLine(x)+'</span></li>';}).join('')+'</ul>';
  if(S.sure)h+='<div class="p33nt box" style="margin-top:18px">'+E(L('Close it? It leaves the list.'))+'</div><div class="p33acts" style="margin-top:8px"><button type="button" class="red" onclick="P33.gone(\''+J(v.id)+'\',1)">'+E(L('Yes, close it'))+'</button><button type="button" onclick="P33.sure(0)">'+E(L('Cancel'))+'</button></div>';
  else h+='<div class="p33acts"><button type="button" onclick="P33.edit(\''+J(v.id)+'\')">'+E(L('Edit'))+'</button>'+(st==='ready'||st==='off'?'<button type="button" onclick="P33.hold(\''+J(v.id)+'\')">'+E(L("The customer isn't ready"))+'</button>':'')+'<button type="button" class="red" onclick="P33.sure(1)">'+E(L('Not needed anymore'))+'</button></div>';
  return h;}
function draw(first){if(!S)return;const bd=$('p33bd'),ft=$('p33ft'),tt=$('p33ttl'),sb=$('p33sub');if(!bd)return;const sc=first?0:bd.scrollTop;let h='',f='',t='',sub='';
  const act=document.activeElement&&document.activeElement.id;const pos=act&&document.activeElement.selectionStart;
  if(S.type==='visit'){t=L(S.mode==='add'?'Needs a visit':S.mode==='put'?'Put on a day':'Edit visit');h=visitBody();f=(S.err?'<div class="p33err">'+E(S.err)+'</div>':'')+'<button type="button" class="p33btn" id="p33ok" onclick="P33.save()">'+E(visitBtn())+'</button>';}
  else if(S.type==='off'){{const r=fmtDrel(S.k);t=L('Take')+' '+short(sName(S.site))+' '+(ES_ON()?(/^el /.test(r)?'del '+r.slice(3):'de '+r):L('off')+' '+r)+'?';}sub=crewNm(S.cid);h=offBody();
    const lab=S.ch==='move'?(S.to?L('Move it')+' → '+fmtDrel(S.to):L('Move it')):L('Take it off');f=(S.err?'<div class="p33err">'+E(S.err)+'</div>':'')+'<button type="button" class="p33btn'+(S.ch==='gone'?' red':'')+'" id="p33ok" onclick="P33.offGo()">'+E(lab)+'</button>';}
  else if(S.type==='ready'){const v=get(S.id)||{};const n=nm(v);t=L('Are they ready for us?');sub=n.a+(v.what?' · '+v.what:'');
    h='<button type="button" class="p33rw" onclick="P33.ready(\''+J(S.id)+'\')"><div class="ic">'+svg(IC.check,18,2.2)+'</div><span><b>'+E(L('Yes, put it on a day'))+'</b></span>'+svg(IC.chev,15,2.2)+'</button>'
     +'<div class="p33lb" style="margin-top:22px">'+E(L('Not yet'))+'<em>'+E(L('Ask me again in'))+'</em></div>'+backChipsHtml('again','');}
  else if(S.type==='hold'){const v=get(S.id)||{};t=L("The customer isn't ready");sub=nm(v).a;h='<div class="p33lb">'+E(L('When should we check back?'))+'</div>'+backChipsHtml('holdchk','');}
  else if(S.type==='detail'){const v=get(S.id)||{};const n=nm(v);t=n.a;sub=n.b;h=detailBody();const st=stOf(v);
    if(!S.sure&&st)f='<button type="button" class="p33btn" onclick="P33.act(\''+J(S.id)+'\')">'+E(L(st==='due'?'Are they ready for us?':st==='wait'?"They're ready":'Put on a day'))+'</button>';}
  tt.textContent=t;sb.textContent=sub;sb.style.display=sub?'':'none';bd.innerHTML=h;ft.innerHTML=f;ft.style.display=f?'':'none';bd.scrollTop=sc;
  if(act&&$(act)&&/^p33(job|what|addr)$/.test(act)){const el=$(act);el.focus();try{el.setSelectionRange(pos,pos);}catch(e){}}}
/* ───────── doing things ───────── */
const tell=m=>{try{toast(m);}catch(e){}};
const again=()=>{try{renderSched();}catch(e){after();}};
/* a visit goes on a crew's day — through the app's own "add a job" (P26.addDraft): same records, same server rules, same notices */
async function schedule(v,k,cid){if(!v||!k||!cid)return false;if(k<todayK()){tell(L('That day has passed.'));return false;}if(dayOff(k)||wd(k)===6){tell(L('That day is a day off.'));return false;}
  if(!v.site)return leadNewJob(v,k,cid);
  let res=null;
  if(!hasJob(cid,k,v.site)){if(!(window.P26&&typeof P26.addDraft==='function')){tell(L('It could not be put on that day.'));return false;}
    try{res=await P26.addDraft({cid:cid,k:k,site:v.site,rep:'day',note:NOTE_TO_CREW?(v.what||''):''});}catch(e){res={st:'fail'};}}
  CACHE=null;
  if(!hasJob(cid,k,v.site)){v.want=k;v.wantCrew=cid;touch(v);tell((res&&res.why)||(L('It could not be put on that day.')+' '+L('It stays on the list.')));again();return false;}
  v.st='sched';v.sDay=k;v.sCrew=cid;v.want='';v.wantCrew='';v.chk='';hist(v,'sched',{d:k,c:cid});touch(v);
  tell(res&&res.st==='queued'?L('Saved on this phone. It will be sent when the phone is online.'):L('On')+' '+fmtDrel(k)+' · '+crewNm(cid));again();return true;}
/* a customer with no job in the app: the app's own "New job" window first, then the day */
let PEND=null;
function leadNewJob(v,k,cid){v.want=k;v.wantCrew=cid;touch(v);let ok=true;try{if(typeof canNewJob==='function')ok=!!canNewJob(M());}catch(e){}
  if(!ok||typeof openNewJob!=='function'){tell(L('Only the office can add jobs.')+' '+L('It stays on the list.'));again();return false;}
  PEND={id:v.id,k:k,cid:cid,n:(D.sites||[]).length,ids:new Set((D.sites||[]).map(s=>s&&s.id))};
  try{openNewJob();const a=$('njAddr'),c=$('njClient'),nt=$('njNote');if(a&&!a.value)a.value=v.addr||'';if(c&&!c.value)c.value=v.name||'';if(nt&&!nt.value&&v.what)nt.value=v.what;}catch(e){PEND=null;}
  again();return false;}
if(typeof window.saveNewJob==='function'){const _snj=window.saveNewJob;window.saveNewJob=function(){const r=_snj.apply(this,arguments);
    try{const p=PEND;if(p){const made=(D.sites||[]).find(s=>s&&!p.ids.has(s.id));if(made){PEND=null;const v=get(p.id);if(v){v.site=made.id;hist(v,'job',{});touch(v);setTimeout(()=>{schedule(v,p.k,p.cid);},60);}}}}catch(e){console.warn('p33',e);}return r;};
  try{saveNewJob=window.saveNewJob;}catch(e){}}
function saveVisit(){const s=S;if(!s||s.type!=='visit')return;const day=s.day&&s.day!=='none'?s.day:'';let v;
  if(s.mode==='add'){if(!s.site&&!s.isNew){const q=(s.q||'').trim();if(q.length>=2){s.isNew=true;s.name=q;}else{s.err=L('Pick a job or type a name first.');draw();return;}}
    v={id:newId(),site:s.site||'',name:s.site?'':(s.name||''),addr:s.site?'':(s.addr||''),kind:s.kind||'',what:(s.what||'').trim(),dur:s.dur||'',st:'open',want:'',wantCrew:'',chk:'',by:M().id||'',ts:Date.now()};hist(v,'add',{});A().push(v);}
  else{v=get(s.id);if(!v){closeSheet();return;}
    if(s.mode==='edit'){if(!s.site&&!s.isNew){s.err=L('Pick a job or type a name first.');draw();return;}
      const ch=v.site!==(s.site||'')||v.kind!==(s.kind||'')||(v.what||'')!==(s.what||'').trim()||(v.dur||'')!==(s.dur||'')||(!s.site&&((v.name||'')!==(s.name||'')||(v.addr||'')!==(s.addr||'')));
      v.site=s.site||'';v.name=s.site?'':(s.name||'');v.addr=s.site?'':(s.addr||'');v.kind=s.kind||'';v.what=(s.what||'').trim();if(ch)hist(v,'edit',{});}
    v.dur=s.dur||'';}
  const cid=day?s.crew:'';closeSheet();
  if(day&&cid){if(v.st==='hold'){v.st='open';hist(v,'ready',{});}touch(v);schedule(v,day,cid);return;}
  if(v.st!=='hold'||s.mode==='put'){const w0=v.want||'';if(v.st==='sched'||v.st==='hold')v.st='open';v.want=day;v.wantCrew='';if(day&&day!==w0)hist(v,'want',{d:day});}
  touch(v);tell(s.mode==='add'?L('Added to Needs a day'):L('Saved'));again();}
/* the ✕ on a job: one question, then the job comes off the way it always did (run = the app's own remove) */
function openOff(o){let ong=false;try{const r=ruleOn(o.cid,o.k);ong=!!(r&&r.site===o.site);}catch(e){}
  openSheet({type:'off',cid:o.cid,k:o.k,site:o.site,run:o.run,ch:'keep',why:'',chk:plusDays(7),to:'',ong:ong});}
function linkOf(site,k,cid){const all=A().filter(v=>v&&v.site===site&&v.st!=='closed'&&!v.deleted);
  return all.find(v=>v.st==='sched'&&v.sDay===k&&v.sCrew===cid)||all.find(v=>v.st==='sched'&&v.sDay===k)||(all.filter(v=>v.st==='open').length===1?all.find(v=>v.st==='open'):null)||null;}
async function offGo(){const s=S;if(!s||s.type!=='off'||s.busy)return;if(s.ch==='move'&&!s.to){s.err=L('Pick the day to move it to.');draw();return;}
  if(s.ch==='move'&&(dayOff(s.to)||wd(s.to)===6)){s.err=L('That day is a day off.');draw();return;}
  s.busy=true;const b=$('p33ok');if(b)b.disabled=true;const cid=s.cid,k=s.k,site=s.site,ch=s.ch,why=s.why,chk=s.chk,to=s.to;
  let note='';try{const a=dayJobs(cid,k).find(x=>x.site===site);note=(a&&a.note)||'';}catch(e){}
  closeSheet();
  try{await s.run();}catch(e){console.warn('p33 off',e);}
  CACHE=null;if(hasJob(cid,k,site)){again();return;}   // it did not come off: nothing else changes
  let v=linkOf(site,k,cid);
  if(ch==='gone'){if(v&&v.st==='sched'){v.st='closed';hist(v,'off',{d:k,c:cid});hist(v,'close',{});touch(v);}again();return;}
  if(!v){v={id:newId(),site:site,name:'',addr:'',kind:'',what:note,dur:'',st:'open',want:'',wantCrew:'',chk:'',by:M().id||'',ts:Date.now()};A().push(v);}
  v.back=true;v.fromDay=k;v.fromCrew=cid;v.why=ch==='hold'?'cust':(why||'');v.offAt=Date.now();v.sDay='';v.sCrew='';v.want='';v.wantCrew='';
  hist(v,'off',{d:k,c:cid,w:v.why});
  if(ch==='hold'){v.st='hold';v.chk=chk||plusDays(7);hist(v,'hold',{d:v.chk});touch(v);tell(L('Waiting on the customer · check back')+' '+fmtD(v.chk));again();return;}
  v.st='open';v.chk='';touch(v);
  if(ch==='move'){let res=null;try{res=await P26.addDraft({cid:cid,k:to,site:site,rep:'day',note:note});}catch(e){res={st:'fail'};}CACHE=null;
    if(hasJob(cid,to,site)){v.st='sched';v.sDay=to;v.sCrew=cid;v.back=false;hist(v,'move',{d:to,c:cid,w:why||''});touch(v);tell(L('Moved to')+' '+fmtDrel(to)+' · '+crewNm(cid));}
    else{v.want=to;v.wantCrew=cid;touch(v);tell((res&&res.why)||(L('It could not be put on that day.')+' '+L('It stays on the list.')));}
    again();return;}
  tell(L('Added to Needs a day'));again();}
/* ───────── hooks into the schedule's own ✕ (guarded: if anything here fails, the old question is asked) ───────── */
function hookP26(){const P=window.P26;if(!P||P.__p33)return;P.__p33=true;
  if(typeof P.rm==='function'){const _rm=P.rm;P.rm=function(cid,k,ref){try{if(can()&&k>=todayK()&&!/^[og]:/.test(String(ref||''))&&(D.crews||[]).some(c=>c.id===cid)){const a=realA(effectiveAsgs(cid,k)).find(x=>x.id===ref);
        if(a&&a.site){openOff({cid:cid,k:k,site:a.site,run:()=>_rm.call(P,cid,k,ref)});return;}}}catch(e){console.warn('p33',e);}return _rm.apply(this,arguments);};}
  if(typeof P.x==='function'){const _x=P.x;P.x=function(i){let cap0=null,msg='',lab='';const oa=window.askConfirm;
      try{if(!can()||typeof oa!=='function')return _x.apply(this,arguments);
        window.askConfirm=function(m,y,l){msg=m;cap0=y;lab=l;};try{_x.apply(this,arguments);}finally{window.askConfirm=oa;}
        if(!cap0)return;
        const card=document.querySelector('#todayBoard .p23card.p26ed');const cid=card&&card.getAttribute('data-crew');const k=selK();
        const m=/\(([^()]*),\s*[^,()]*,[^,()]*\)\s*$/.exec(String(msg||''));const want=m?m[1].trim():'';
        const hits=cid?dayJobs(cid,k).filter(a=>short(sName(a.site))===want):[];
        if(cid&&k>=todayK()&&hits.length===1){openOff({cid:cid,k:k,site:hits[0].site,run:()=>cap0()});return;}
        return oa(msg,cap0,lab);
      }catch(e){console.warn('p33',e);try{window.askConfirm=oa;}catch(x){}if(cap0)return oa(msg,cap0,lab);return _x.apply(this,arguments);}};}}
/* ───────── public ───────── */
const P33=window.P33={
  view:v=>{VIEW=v==='need'?'need':'sched';Q='';again();try{window.scrollTo(0,0);}catch(e){}},
  q:v=>{Q=v||'';list();},
  add:o=>{if(!can())return;const k=selK();openSheet(Object.assign({type:'visit',mode:'add',site:'',isNew:false,name:'',addr:'',q:'',kind:'svc',what:'',day:'none',dur:'',crew:''},o||{}));setTimeout(()=>{const i=$('p33job');if(i&&wide())i.focus();},250);},
  edit:id=>{const v=get(id);if(!v||!can())return;openSheet({type:'visit',mode:'edit',id:id,site:v.site||'',isNew:!v.site,name:v.name||'',addr:v.addr||'',q:'',kind:v.kind||'',what:v.what||'',day:v.want&&v.want>=todayK()?v.want:'none',dur:v.dur||'',crew:''});},
  put:(id,o)=>{const v=get(id);if(!v||!can())return;const sk=selK();const t0=todayK();const d=v.want&&v.want>=t0?v.want:(VIEW==='need'&&wide()&&sk>=t0&&workDay(sk)?sk:'none');openSheet(Object.assign({type:'visit',mode:'put',id:id,site:v.site||'',day:d,dur:v.dur||'',crew:v.want&&v.want>=t0?(v.wantCrew||''):''},o||{}));},
  act:id=>{const v=get(id);if(!v||!can())return;const st=stOf(v);if(st==='due'){openSheet({type:'ready',id:id});return;}if(st==='wait'){P33.ready(id);return;}P33.put(id);},
  ready:id=>{const v=get(id);if(!v)return;if(v.st==='hold'){v.st='open';v.chk='';hist(v,'ready',{});touch(v);}closeSheet();again();setTimeout(()=>P33.put(id),S?0:180);},
  hold:id=>{const v=get(id);if(!v)return;openSheet({type:'hold',id:id});},
  open:id=>{const v=get(id);if(!v||!can())return;openSheet({type:'detail',id:id,sure:0});},
  sure:n=>{if(S){S.sure=n;draw();if(n){const b=$('p33bd');if(b)b.scrollTop=b.scrollHeight;}}},
  gone:id=>{const v=get(id);if(!v)return;v.st='closed';hist(v,'close',{});touch(v);closeSheet();tell(L('Closed'));again();},
  set:(k,val)=>{if(!S)return;S.err='';
    if(k==='again'||k==='holdchk'){const v=get(S.id);if(v){v.st='hold';v.chk=val;hist(v,k==='again'?'notyet':'hold',{d:val});touch(v);}closeSheet();tell(L('Waiting on the customer · check back')+' '+fmtD(val));again();return;}
    if(k==='day'){S.day=val;if(val==='none')S.crew='';}else S[k]=(S[k]===val&&(k==='dur'||k==='why'||k==='kind'))?'':val;
    draw();},
  txt:(k,val)=>{if(S)S[k]=val;},
  find:val=>{if(!S)return;S.q=val;S.err='';const r=$('p33res');if(r)r.innerHTML=resHtml();},
  pick:id=>{if(!S)return;S.site=id;S.isNew=false;S.q='';S.err='';draw();},
  pickNew:()=>{if(!S)return;const q=(S.q||'').trim();if(!q)return;S.isNew=true;S.name=q;S.site='';S.err='';draw();setTimeout(()=>{const a=$('p33addr');if(a)a.focus();},30);},
  unpick:()=>{if(!S)return;S.q=S.isNew?S.name:'';S.site='';S.isNew=false;draw();setTimeout(()=>{const a=$('p33job');if(a)a.focus();},30);},
  save:()=>saveVisit(),
  offGo:()=>offGo(),
  drop:(id,cid,k)=>{const v=get(id);if(!v||!can())return;if(k<todayK()){tell(L('That day has passed.'));return;}if(dayOff(k)||wd(k)===6){tell(L('That day is a day off.'));return;}
    if(v.st==='hold'){v.st='open';v.chk='';hist(v,'ready',{});touch(v);}
    if(!v.site){P33.put(id,{day:k,crew:cid});return;}return schedule(v,k,cid);},
  close:()=>closeSheet(),
  counts:()=>{CACHE=null;return counts();},stOf:id=>{CACHE=null;return stOf(get(id));},state:()=>S,schedule:(id,k,cid)=>schedule(get(id),k,cid)
};
/* ───────── start ───────── */
hookP26();
const _rs=renderSched;
renderSched=function(){const r=_rs.apply(this,arguments);try{hookP26();after();}catch(e){console.warn('p33',e);}return r;};
try{window.renderSched=renderSched;}catch(e){}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S)closeSheet();});
try{if(typeof curPage==='function'&&curPage()==='sched')after();}catch(e){}
})();
