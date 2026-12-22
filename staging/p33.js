/* p33.js — Dispatcher (Baruch 12/22).
   One box on top of the crews on the Schedule: "Dispatcher — Jobs waiting for a day". Closed it is one line with three numbers;
   a tap opens it downward into a plain list that looks like a crew's job list. A line is a visit that has no day yet:
   a new job start, a service call, a go-back, a small job — added with "+ Add" (the same search as "+ Add job"), sent back
   from the schedule when a job is taken off a day (the ✕ asks: Keep in Dispatcher · Remove), or put there by the app itself
   at 10 PM when a job on today's schedule had no punch at its address (AUTO_HOUR).
   Tap a line → it opens in place: [day on the schedule] · Other day · Waiting · More · ✕, then the crew, then Save.

   Data: D.visits = [{id, site|'' , name, addr, kind:'new'|'svc'|'back'|'small'|'', what, dur:'2h'|'half'|'full'|'more'|'',
                      st:'open'|'hold'|'sched'|'closed', want (day), wantCrew, chk (day), sDay, sCrew, back:true?, auto:true?, fromDay, fromCrew, why,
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
const AUTO_HOUR=22;      // from this hour on, today's jobs nobody punched at go into the Dispatcher by themselves
const $=id=>document.getElementById(id);
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const J=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_.:|-]/g,'');
const M=()=>{try{return me()||{};}catch(e){return {};}};
const ES_ON=()=>{try{return lang()==='es';}catch(e){return false;}};
const S_ES={
'Dispatcher':'Despacho','Jobs waiting for a day':'Esperan un día','need a day':'sin día','needs a day':'sin día','check back':'confirmar','over a week':'+1 semana',
'Add':'Agregar','Edit':'Editar','Save':'Guardar','Cancel':'Cancelar','History':'Historial','Remove':'Quitar','Keep':'Dejar','Yes':'Sí','Not yet':'Todavía no',
'Nothing is waiting for a day.':'Nada espera un día.',
'Search a job, or type a name…':'Busca un trabajo o escribe un nombre…','New customer':'Cliente nuevo','New':'Nuevo','Nothing found':'No se encontró nada',
'New job start':'Trabajo nuevo','Service call':'Servicio','Go back':'Regreso','Small job':'Trabajo chico','Scheduled job':'Trabajo agendado',
'today':'hoy','1 day':'1 día','days':'días','Today':'Hoy','Tomorrow':'Mañana',
'1–2 hours':'1–2 horas','Half day':'Medio día','Full day':'Día completo','More':'Más','More than a day':'Más de un día',
'Ready?':'¿Listos?','Waiting':'En espera','till':'hasta','Taken off':'Quitado',"Didn't happen":'No se hizo','booked':'agendado',
'Customer not ready':'Cliente no listo','We were booked':'Estábamos llenos','Weather':'Clima','Other':'Otro',
'What is it?':'¿Qué es?','What needs to be done? (optional)':'¿Qué hay que hacer? (opcional)','How long?':'¿Cuánto tarda?','Address (if you have it)':'Dirección (si la tienes)',
'Goes on the list':'Va a la lista','not saved yet':'sin guardar','Asked by':'Lo pidió','no day yet':'sin día todavía','wanted for':'pedido para','Was on':'Estaba',
'Other day':'Otro día','which crew?':'¿qué cuadrilla?','Which day?':'¿Qué día?','Pick a day':'Elegir día','Free':'Libre','1 job':'1 trab.','jobs':'trab.','Day off':'Día libre',
'Check back in':'Confirmar en','3 days':'3 días','1 week':'1 semana','2 weeks':'2 semanas','Check back':'Confirmar','Waiting on the customer':'Esperando al cliente',
'Remove it from the Dispatcher?':'¿Quitarlo del Despacho?','Are they ready?':'¿Ya están listos?',
'Take it off':'¿Quitarlo','Keep in Dispatcher':'Dejar en Despacho','Goes to the Dispatcher':'Va al Despacho','Removed for good':'Se quita del todo',
'is on every workday for this crew. Only':'está todos los días de trabajo con esta cuadrilla. Solo se quita','comes off. The other days stay.':'Los demás días se quedan.',
'Added to the Dispatcher':'Agregado al Despacho','Saved':'Guardado','On':'Puesto','Removed':'Quitado','It stays on the list.':'Se queda en la lista.','That day is a day off.':'Ese día es día libre.','That day has passed.':'Ese día ya pasó.',
'It could not be put on that day.':'No se pudo poner en ese día.','Saved on this phone. It will be sent when the phone is online.':'Guardado en este teléfono. Se enviará cuando haya señal.',
'Only the office can add jobs.':'Solo la oficina puede agregar trabajos.','No job in the app yet':'Todavía sin trabajo en la app',
'Pick a job or type a name first.':'Primero elige un trabajo o escribe un nombre.',
'Waiting on the customer · check back':'Esperando al cliente · confirmar',
'Added':'Agregado','Put on a day:':'Puesto en un día:','Taken off:':'Quitado:','Waiting on the customer, check back':'Esperando al cliente, confirmar','The customer is ready':'El cliente está listo',
'Not ready yet, check back':'Todavía no, confirmar','Moved to':'Movido para','Changed':'Cambiado','Back on the schedule:':'De vuelta en el horario:','Job created':'Trabajo creado','Closed':'Cerrado',
'Not done that day (automatic)':'No se hizo ese día (automático)','Wanted for':'Pedido para'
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
const KINDS=[['new','New job start'],['svc','Service call'],['back','Go back'],['small','Small job']];
const kindL=k=>{const x=KINDS.find(y=>y[0]===k);return L(x?x[1]:'Scheduled job');};
const DURS=[['2h','1–2 hours'],['half','Half day'],['full','Full day'],['more','More']];
const durL=d=>{const x=DURS.find(y=>y[0]===d);return x?L(d==='more'?'More than a day':x[1]):'';};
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
function nextOn(site,skip){if(!site)return null;let k=todayK();for(let i=0;i<14;i++){if(k!==skip){const m=sitesOn(k);if(m.has(site))return {k:k,c:m.get(site)};}k=addD(k,1);}return null;}
/* where a visit stands right now: 'due' | 'ready' | 'off' | 'wait' | null (not on the list) */
function stOf(v){if(!v||v.deleted||v.st==='closed')return null;const t0=todayK();
  if(v.st==='hold')return (v.chk||t0)<=t0?'due':'wait';
  if(v.st==='sched'){if(!v.sDay||v.sDay<t0)return null;if(onDay(v.site,v.sDay))return null;return v.back?'off':'ready';}
  return v.back?'off':'ready';}
/* a visit that was sent back to the list but whose job is on that day again (Undo, or put back by hand) is scheduled again */
function reconcile(){let ch=false;const t0=todayK();A().forEach(v=>{if(!v||v.st!=='open'||!v.back||v.auto||!v.site||!v.fromDay||v.fromDay<t0)return;
    if(v.offAt&&Date.now()-v.offAt<1500)return;
    if(onDay(v.site,v.fromDay)){v.st='sched';v.sDay=v.fromDay;v.sCrew=sitesOn(v.fromDay).get(v.site)||v.fromCrew||'';v.back=false;hist(v,'again',{d:v.sDay,c:v.sCrew});v.upd=Date.now();v.updBy=M().id||'';ch=true;}});
  if(ch){try{save();}catch(e){}}}
function groups(){const g={due:[],ready:[],off:[],wait:[]};A().forEach(v=>{const s=stOf(v);if(s)g[s].push(v);});
  const old=(a,b)=>(a.ts||0)-(b.ts||0);g.due.sort((a,b)=>String(a.chk).localeCompare(String(b.chk))||old(a,b));g.ready.sort(old);g.off.sort((a,b)=>(a.offAt||a.ts||0)-(b.offAt||b.ts||0));g.wait.sort((a,b)=>String(a.chk).localeCompare(String(b.chk)));return g;}
function counts(){const g=groups();const act=g.due.concat(g.ready,g.off);return {n:act.length,old:g.ready.concat(g.off).filter(v=>ageDays(v.ts)>7).length,due:g.due.length,wait:g.wait.length,all:act.length+g.wait.length};}
function findSites(q){q=String(q||'').trim().toLowerCase();if(!q)return [];let r=[];try{r=window.P26&&P26.find?P26.find(q):[];}catch(e){r=[];}
  if(!r.length)r=(D.sites||[]).filter(s=>s&&!s.deleted&&!s.mergedInto&&String(s.name||'').toLowerCase().includes(q));
  return r.filter(s=>s&&s.stage!=='lost').slice(0,5);}
function linkOf(site,k,cid){const all=A().filter(v=>v&&v.site===site&&v.st!=='closed'&&!v.deleted);
  return all.find(v=>v.st==='sched'&&v.sDay===k&&v.sCrew===cid)||all.find(v=>v.st==='sched'&&v.sDay===k)||(all.filter(v=>v.st==='open').length===1?all.find(v=>v.st==='open'):null)||null;}
/* ───────── icons ───────── */
const ic=(p,s)=>'<svg viewBox="0 0 16 16" width="'+(s||13)+'" height="'+(s||13)+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const IC={
 cal:'<rect x="2.5" y="3.5" width="11" height="10" rx="2"/><path d="M2.5 6.8h11M5.5 2v3M10.5 2v3"/>',
 day:'<path d="M3.5 3v5.5h8.5M9 5.2 12.3 8.5 9 11.8"/>',
 wait:'<circle cx="8" cy="8" r="5.6"/><path d="M6.6 6v4M9.4 6v4"/>',
 x:'<path d="M4 4l8 8M12 4l-8 8"/>',
 chev:'<path d="M4 6l4 4 4-4"/>',
 tile:'<rect x="2.4" y="3.2" width="11.2" height="10.4" rx="2.4"/><path d="M2.4 6.4h11.2M5.6 2v2.4M10.4 2v2.4M8 8.5v2.9M6.55 9.95h2.9"/>'
};
/* ───────── css ───────── */
function css(){if($('p33css'))return;const s=document.createElement('style');s.id='p33css';s.textContent=
 '.p33box{grid-column:1/-1;position:relative;border-radius:14px;background:var(--card,#fff);padding:13px 12px 12px;min-width:0}'
+'.p33hd{display:flex;align-items:center;gap:12px;cursor:pointer;-webkit-tap-highlight-color:transparent;min-height:42px}'
+'.p33tl{flex:none;width:40px;height:40px;border-radius:12px;background:#1F1E2A;color:#fff;display:flex;align-items:center;justify-content:center}html[data-theme=dark] .p33tl{background:#3a3a3e}'
+'.p33tt{flex:1;min-width:0}.p33tt b{display:block;font-size:16px;font-weight:700;letter-spacing:-.01em;color:var(--g5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p33tt i{display:block;font-style:normal;font-size:12px;color:var(--g4);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
+'.p33ad{flex:none;display:inline-flex;align-items:center;height:40px;padding:0 14px;border:0;border-radius:20px;background:rgba(59,130,246,.12);color:#2563c9;font:inherit;font-size:13.5px;font-weight:600;white-space:nowrap;cursor:pointer}html[data-theme=dark] .p33ad{color:#8fb4f5;background:rgba(59,130,246,.22)}'
+'.p33cv{flex:none;color:var(--g4);display:flex;align-items:center;justify-content:center;width:26px;height:40px;transition:transform .22s ease}.p33box.open .p33cv{transform:rotate(180deg)}'
+'.p33nm{display:flex;flex-wrap:nowrap;gap:4px 16px;margin-top:11px;padding-top:10px;border-top:1px solid var(--g2);white-space:nowrap;overflow:hidden;cursor:pointer}'
+'.p33nm span{display:inline-flex;align-items:baseline;gap:5px;font-size:12px;color:var(--g4);min-width:0}.p33nm b{font-size:15px;font-weight:700;color:var(--g5)}.p33nm span.z b{color:var(--g4);font-weight:600}.p33nm span.r b{color:#d93025}html[data-theme=dark] .p33nm span.r b{color:#ff7b6e}'
+'.p33bd{overflow:hidden}.p33bd>.p23jl{margin-top:11px;padding-top:9px;border-top:1px solid var(--g2)}'
+'.p33box .p23jr{align-items:center;min-height:40px}.p33box .p23jr.dim .a{opacity:.55}.p33box .p23jr .s.rd{color:#d93025;font-size:10px}html[data-theme=dark] .p33box .p23jr .s.rd{color:#ff7b6e}'
+'.p33box .p23jr.sel,.p33box .p23jr.sel+.p33pn+.p23jr{border-top-color:var(--g2)}'
+'.p33none{font-size:13px;color:var(--g4);padding:6px 0 4px}'
+'.p33pn{margin:0 0 10px}.p33pn .p23sm{margin:0 0 3px}.p33pn .p23sm.er{color:#d93025;font-weight:600}.p33pn .p23sm b{color:var(--g5);font-weight:600}'
+'.p33op{align-items:center;flex-wrap:nowrap!important;padding-bottom:2px!important;margin:0 -5px}.p33op span{min-height:40px;box-sizing:border-box}.p33op:not(.two) span.on{font-weight:700;border-color:transparent!important;background:none!important;color:#2563c9;text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:2px}html[data-theme=dark] .p33op:not(.two) span.on{color:#8fb4f5}.p33op .r{min-width:40px;justify-content:flex-end;padding-right:5px!important}'
+'.p33op.two{gap:8px!important;margin:2px 0 4px}.p33op.two span{border:1px solid var(--g2);padding:0 13px;font-size:13px;color:var(--g4);font-weight:600}.p33op.two span.on{border-color:#3b82f6;color:#1d4ed8;background:rgba(59,130,246,.12)}html[data-theme=dark] .p33op.two span.on{color:#cfe0ff;background:rgba(59,130,246,.28)}'
+'.p33ch{display:flex;flex-wrap:wrap;gap:7px;margin:4px 0 8px}.p33ch span,.p33ch label{position:relative;display:inline-flex;align-items:center;gap:5px;min-height:40px;box-sizing:border-box;padding:0 13px;border:1px solid var(--g2);border-radius:20px;font-size:13px;font-weight:500;color:var(--g5);white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}'
+'.p33ch .on{border-color:#3b82f6;color:#1d4ed8;font-weight:600;background:rgba(59,130,246,.12)}html[data-theme=dark] .p33ch .on{color:#cfe0ff;background:rgba(59,130,246,.28)}'
+'.p33ch label input{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;padding:0;margin:0;cursor:pointer}'
+'.p33cr{display:flex;flex-wrap:wrap;gap:6px;margin:5px 0 6px}.p33cr button{flex:1 1 52px;min-width:0;min-height:48px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:5px 2px;border:1.5px solid var(--g2);border-radius:12px;background:none;font:inherit;color:var(--g5);cursor:pointer;-webkit-tap-highlight-color:transparent}'
+'.p33cr button b{font-size:15px;font-weight:700;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p33cr button i{font-style:normal;font-size:10.5px;font-weight:500;color:var(--g4);white-space:nowrap}.p33cr button i.f{color:#1a8a4a;font-weight:700}html[data-theme=dark] .p33cr button i.f{color:#6fe09a}'
+'.p33cr button.on{border-color:#3b82f6;background:rgba(59,130,246,.1)}.p33cr button.on b{color:#2563c9}html[data-theme=dark] .p33cr button.on b{color:#8fb4f5}'
+'.p33in{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:9px 11px;margin:4px 0 8px;border:1px solid var(--g3);border-radius:10px;background:transparent;color:var(--g5);min-height:42px}'
+'.p33lb{font-size:12px;color:var(--g4);margin:6px 0 0}'
+'.p33pf{display:flex;align-items:center;gap:10px;border-top:1px solid var(--g2);padding-top:9px;margin-top:4px;font-size:11px;color:var(--g4)}.p33pf>span{flex:1;min-width:0;line-height:1.35}'
+'.p33pf a{flex:none;display:inline-flex;align-items:center;min-height:40px;padding:0 6px;font-size:13px;font-weight:600;color:var(--g4);cursor:pointer}.p33pf .p23pb{flex:none;min-height:40px}.p33pf .p23pb.red{background:#d93025}'
+'@media(min-width:900px){.p33box .p33pn,.p33box .p33aq{max-width:620px}.p33cr button{max-width:120px}}'
+'.p33hs{margin:2px 0 6px}.p33hs div{display:flex;gap:10px;padding:7px 0;border-top:1px solid var(--g2);font-size:12.5px;color:var(--g5);line-height:1.35}.p33hs div:first-child{border-top:0}.p33hs div i{flex:0 0 104px;font-style:normal;color:var(--g4);font-size:12px}'
+'.p33off .p33ch span{padding:0 11px;font-size:12.5px}.p33hide{display:none!important}'
+'.p33off{margin:2px 0 10px;padding-top:2px}.p26pc+.p33off{padding:8px 0 0}';
 document.head.appendChild(s);}
const seeIt=el=>{if(!el)return;try{const r=el.getBoundingClientRect();const H=window.innerHeight;if(r.bottom>H-96||r.top<70)window.scrollBy({top:r.bottom>H-96?Math.min(r.bottom-(H-110),r.top-90):r.top-90,behavior:'smooth'});}catch(e){}};
/* ───────── state ───────── */
let OPEN=false,CLOSING=false,U=null,ADD=null,OFF=null;
try{OPEN=localStorage.getItem('p33open')==='1';}catch(e){}
const remember=()=>{try{localStorage.setItem('p33open',OPEN?'1':'0');}catch(e){}};
const firstDay=()=>{const sk=selK();return (sk>=todayK()&&workDay(sk))?sk:(nextDays(1)[0]||todayK());};
const crewShort=c=>{const m=/\d+/.exec(String(c.name||''));return m?m[0]:String(c.name||'').slice(0,7);};
const act=fn=>'onclick="event.stopPropagation();'+fn+'"';
const opts=(arr,x,cls)=>'<div class="p23jo p23pj p33op'+(cls?' '+cls:'')+'">'+arr.map(o=>'<span class="'+(o[2]?'on':'')+'" role="button" '+act(o[1])+'>'+(o[3]?ic(IC[o[3]]):'')+E(o[0])+'</span>').join('')
  +(x?'<span class="r" role="button" aria-label="'+E(L('Remove'))+'" '+act(x)+'>'+ic(IC.x,14)+'</span>':'')+'</div>';
const chips=(arr,pick)=>'<div class="p33ch">'+arr.map(o=>'<span class="'+(o[2]?'on':'')+'" role="button" '+act(o[1])+'>'+E(o[0])+'</span>').join('')+(pick||'')+'</div>';
const pickDay=(fn,sel,custom,min)=>'<label class="'+(custom?'on':'')+'" onclick="event.stopPropagation()">'+ic(IC.cal)+E(custom?fmtD0(sel):L('Pick a day'))+'<input type="date" min="'+min+'" value="'+(custom?sel:'')+'" onchange="if(this.value)'+fn+'(this.value)" onclick="event.stopPropagation();try{this.showPicker()}catch(e){}"></label>';
const foot=(txt,o)=>{o=o||{};return '<div class="p33pf"><span>'+E(txt)+'</span>'+(o.cancel?'<a role="button" '+act(o.cancel)+'>'+E(L(o.cancelL||'Cancel'))+'</a>':'')+'<button type="button" class="p23pb'+(o.red?' red':'')+(o.off?' off':'')+'" id="'+(o.id||'p33sv')+'" '+act(o.go)+'>'+E(L(o.goL||'Save'))+'</button></div>';};
const crewRow=(k,sel)=>'<div class="p33cr">'+(D.crews||[]).filter(c=>c&&!c.deleted).map(c=>{const n=dayJobs(c.id,k).length;return '<button type="button" class="'+(sel===c.id?'on':'')+'" data-crew="'+E(c.id)+'" title="'+E(c.name||'')+'" '+act("P33.crew('"+J(c.id)+"')")+'><b>'+E(crewShort(c))+'</b><i class="'+(n?'':'f')+'">'+E(n===0?L('Free'):n===1?L('1 job'):n+' '+L('jobs'))+'</i></button>';}).join('')+'</div>';
const kindChips=(sel,fn)=>chips(KINDS.map(k=>[L(k[1]),fn+"('kind','"+k[0]+"')",sel===k[0]]));
const durChips=(sel,fn)=>chips(DURS.map(d=>[L(d[1]),fn+"('dur','"+d[0]+"')",sel===d[0]]));
const txtIn=(id,val,ph,fn)=>'<input class="p33in" id="'+id+'" value="'+E(val||'')+'" placeholder="'+E(ph)+'" autocomplete="off" onclick="event.stopPropagation()" oninput="'+fn+'">';
/* ───────── the list ───────── */
function ordered(){const g=groups();return {due:g.due,ready:g.ready.concat(g.off).sort((a,b)=>(a.ts||0)-(b.ts||0)),wait:g.wait};}
function line2(v,st){const bits=[];
  if(v.back&&v.fromDay){const d=cap(new Date(v.fromDay+'T12:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\./g,''));
    if(v.auto){bits.push(L("Didn't happen")+' '+d);if(crewNm(v.fromCrew))bits.push(crewNm(v.fromCrew));}
    else{bits.push(L('Taken off')+' '+d);if(whyL(v.why))bits.push(whyL(v.why).toLowerCase());}
    if(v.what)bits.push(v.what);}
  else{bits.push(kindL(v.kind));if(v.what)bits.push(v.what);}
  if(st==='wait'&&v.chk)bits.splice(1,0,L('till')+' '+fmtD0(v.chk).replace(/^[^,]+,\s*/,''));
  else if(st!=='due'){const on=nextOn(v.site,v.auto?v.fromDay:'');if(on)bits.push(L('booked')+' '+(on.k===todayK()||on.k===addD(todayK(),1)?chipD(on.k).toLowerCase():chipD(on.k))+(crewNm(on.c)?' · '+crewNm(on.c):''));}
  return bits.join(' · ');}
function rowHtml(v,st){const n=nm(v);const age=ageDays(v.ts);const sel=U&&U.id===v.id;let tag,red=false;
  if(st==='due'){tag=L('Ready?');red=true;}else if(st==='wait'){tag=L('Waiting');}else{tag=agoTxt(age);red=age>7;}
  return '<div class="p23jr'+(sel?' nw sel':'')+(st==='wait'?' dim':'')+'" data-id="'+E(v.id)+'" data-st="'+st+'" onclick="P33.tap(\''+J(v.id)+'\')"><span class="a"><b>'+E(n.a)+'</b><i>'+E(line2(v,st))+'</i></span><span class="s'+(red?' rd':'')+'"'+(sel&&!red?' style="color:var(--g4)"':'')+'>'+E(tag)+'</span></div>'+(sel?panel(v,st):'');}
function sumOf(v,st){const b=[];const who=empName(v.by);
  if(st==='wait'||st==='due')b.push(L('Waiting on the customer')+' · '+L('Check back').toLowerCase()+' '+fmtD(v.chk));
  else if(v.back&&v.fromDay)b.push(L('Was on')+' '+fmtD(v.fromDay)+(crewNm(v.fromCrew)?' · '+crewNm(v.fromCrew):''));
  if(who)b.push(L('Asked by')+' '+who);if(durL(v.dur))b.push(durL(v.dur));
  if(st==='ready'||st==='off')b.push(v.want&&v.want>=todayK()?L('wanted for')+' '+fmtDrel(v.want):L('no day yet'));
  return b.join(' · ');}
function panel(v,st){const u=U;const id=J(v.id);const fd=firstDay();let h='';
  const four=()=>opts([[chipD(fd),"P33.go('first')",u.mode==='put'&&u.src==='first','cal'],[L('Other day'),"P33.go('other')",u.mode==='put'&&u.src==='other','day'],[L('Waiting'),"P33.go('wait')",u.mode==='wait','wait'],[L('More'),"P33.go('more')",u.mode==='more'||u.mode==='edit'||u.mode==='hist']],"P33.go('rm')");
  if(u.mode==='ask'){h+='<div class="p23sm"><b>'+E(L('Are they ready?'))+'</b> · '+E(L('Check back').toLowerCase()+' '+fmtD(v.chk))+'</div>'+opts([[L('Yes'),"P33.go('yes')"],[L('Not yet'),"P33.go('notyet')"],[L('More'),"P33.go('more')"]],"P33.go('rm')");}
  else if(u.mode==='rm'){h+='<div class="p23sm"><b>'+E(L('Remove it from the Dispatcher?'))+'</b></div>'+foot('',{cancel:"P33.go('back')",cancelL:'Keep',go:"P33.gone('"+id+"')",goL:'Remove',red:1,id:'p33rm'});}
  else if(u.mode==='put'){const other=u.src==='other';
    h+='<div class="p23sm">'+E(other?L('Which day?'):cap(fmtDrel(u.day))+' · '+L('which crew?'))+'</div>';
    if(other){const days=nextDays(6).filter(k=>k!==fd).slice(0,5);const custom=u.day&&!days.includes(u.day);h+=chips(days.map(k=>[chipD(k),"P33.day('"+k+"')",u.day===k]),pickDay('P33.day',u.day,custom,todayK()));}
    if(u.err)h+='<div class="p23sm er">'+E(u.err)+'</div>';
    if(u.day&&!u.err)h+=crewRow(u.day,u.crew);
    h+=four();
    if(u.day&&u.crew&&!u.err)h+=foot(crewNm(u.crew)+' · '+fmtDrel(u.day)+' · '+L('not saved yet'),{go:"P33.save()",off:u.busy});}
  else if(u.mode==='wait'){const o=[[plusDays(3),'3 days'],[plusDays(7),'1 week'],[plusDays(14),'2 weeks']];const custom=u.chk&&!o.some(x=>x[0]===u.chk);
    h+='<div class="p23sm">'+E(L('Check back in'))+'</div>'+chips(o.map(x=>[L(x[1]),"P33.chk('"+x[0]+"')",u.chk===x[0]]),pickDay('P33.chk',u.chk,custom,addD(todayK(),1)))+(u.ask?'':four());
    if(u.chk)h+=foot(L('Check back')+' '+fmtD(u.chk)+' · '+L('not saved yet'),{go:"P33.save()",cancel:u.ask?"P33.go('back')":''});
    else if(u.ask)h+=foot('',{go:"P33.save()",off:1,cancel:"P33.go('back')"});}
  else if(u.mode==='more'||u.mode==='edit'||u.mode==='hist'){
    h+='<div class="p23sm">'+E(sumOf(v,st))+'</div>'+four()+opts([[L('Edit'),"P33.go('edit')",u.mode==='edit'],[L('History'),"P33.go('hist')",u.mode==='hist']]);
    if(u.mode==='edit'){h+='<div class="p33lb">'+E(L('What is it?'))+'</div>'+kindChips(u.kind,'P33.ed')+txtIn('p33what',u.what,L('What needs to be done? (optional)'),"P33.txt('what',this.value)")
      +(v.site?'':txtIn('p33addr',u.addr,L('Address (if you have it)'),"P33.txt('addr',this.value)"))
      +'<div class="p33lb">'+E(L('How long?'))+'</div>'+durChips(u.dur,'P33.ed')+foot(cap(L('not saved yet')),{go:"P33.save()",cancel:"P33.go('more')"});}
    if(u.mode==='hist')h+='<div class="p33hs">'+hOf(v).map(x=>'<div><i>'+E(fmtD0(dk(new Date(x.ts||0))).replace(/^[^,]+,\s*/,'')+(empName(x.by)?' · '+empName(x.by):''))+'</i><span>'+E(histTxt(x))+'</span></div>').join('')+'</div>';}
  else{h+='<div class="p23sm">'+E(sumOf(v,st))+'</div>'+four();}
  return '<div class="p23pn p33pn" data-for="'+E(v.id)+'" onclick="event.stopPropagation()">'+h+'</div>';}
function histTxt(x){const dc=(x.d?fmtD0(x.d):'')+(crewNm(x.c)?' · '+crewNm(x.c):'');switch(x.a){
  case 'add':return L('Added');case 'sched':return L('Put on a day:')+' '+dc;case 'off':return L('Taken off:')+' '+dc+(whyL(x.w)?' · '+whyL(x.w):'');
  case 'hold':return L('Waiting on the customer, check back')+' '+fmtD0(x.d);case 'ready':return L('The customer is ready');case 'notyet':return L('Not ready yet, check back')+' '+fmtD0(x.d);
  case 'move':return L('Moved to')+' '+dc;case 'edit':return L('Changed');case 'again':return L('Back on the schedule:')+' '+dc;case 'job':return L('Job created');case 'close':return L('Closed');
  case 'want':return L('Wanted for')+' '+fmtD0(x.d);case 'auto':return L('Not done that day (automatic)')+(dc?' · '+dc:'');default:return String(x.a||'');}}
function addHtml(){const a=ADD;if(!a)return '';
  if(a.step==='find'){const q=(a.q||'').trim();return '<div class="p23jq p33aq" style="border-top:0;padding-top:0;margin-bottom:8px" onclick="event.stopPropagation()"><input id="p33aq" placeholder="'+E(L('Search a job, or type a name…'))+'" autocomplete="off" value="'+E(a.q||'')+'" oninput="P33.aq(this.value)"><div id="p33al">'+addRes(q)+'</div></div>';}
  const n=a.site?nm({site:a.site}):{a:a.name,b:L('No job in the app yet')};
  return '<div class="p23jr nw" data-id="new"><span class="a"><b>'+E(n.a)+'</b><i>'+E(a.site?n.b:L('New customer'))+'</i></span><span class="s">'+E(L('New'))+'</span></div>'
   +'<div class="p23pn p33pn" id="p33addpn" onclick="event.stopPropagation()"><div class="p33lb" style="margin-top:0">'+E(L('What is it?'))+'</div>'+kindChips(a.kind,'P33.ad')
   +txtIn('p33what',a.what,L('What needs to be done? (optional)'),"P33.atxt('what',this.value)")+(a.site?'':txtIn('p33addr',a.addr,L('Address (if you have it)'),"P33.atxt('addr',this.value)"))
   +'<div class="p33lb">'+E(L('How long?'))+'</div>'+durChips(a.dur,'P33.ad')+foot(L('Goes on the list')+' · '+L('not saved yet'),{go:'P33.addSave()',cancel:'P33.addX()',id:'p33asv'})+'</div>';}
function addRes(q){if(q.length<2)return '';const r=findSites(q);
  return r.map(s=>{const p=String(s.name||'').split(',');return '<div class="p23jp" '+act("P33.pick('"+J(s.id)+"')")+'>'+E(p[0].trim())+(p.length>1?'<span>'+E(p[1].trim())+'</span>':'')+'</div>';}).join('')
   +'<div class="p23jp p33nc" style="color:#3b82f6" '+act('P33.pickNew()')+'>＋ '+E(L('New customer'))+' “'+E(q)+'”</div>';}
function boxHtml(){const c=counts();const g=ordered();const show=OPEN||CLOSING;const num=(n,t,red)=>'<span class="'+(n?(red?'r':''):'z')+'"><b>'+n+'</b>'+E(L(t))+'</span>';
  let h='<div class="p33hd" role="button" aria-expanded="'+(OPEN?'true':'false')+'" onclick="P33.toggle()"><span class="p33tl">'+ic(IC.tile,21)+'</span><span class="p33tt"><b>'+E(L('Dispatcher'))+'</b><i>'+E(L('Jobs waiting for a day'))+'</i></span>'
   +(OPEN?'<button type="button" class="p33ad" id="p33add" '+act('P33.add()')+'>＋ '+E(L('Add'))+'</button>':'')+'<span class="p33cv">'+ic(IC.chev,17)+'</span></div>'
   +'<div class="p33nm" onclick="P33.toggle()">'+num(c.n,c.n===1?'needs a day':'need a day')+num(c.due,'check back',1)+num(c.old,'over a week',1)+'</div>';
  if(show){let rows=addHtml();const all=g.due.map(v=>rowHtml(v,'due')).concat(g.ready.map(v=>rowHtml(v,stOf(v)==='off'?'off':'ready')),g.wait.map(v=>rowHtml(v,'wait')));
    rows+=all.length?all.join(''):(ADD?'':'<div class="p33none">'+E(L('Nothing is waiting for a day.'))+'</div>');
    h+='<div class="p33bd" id="p33bd"><div class="p23jl">'+rows+'</div></div>';}
  return h;}
/* ───────── the ✕ on a job in a crew: two choices, under the job ───────── */
function offHtml(){const o=OFF;const keep=o.ch==='keep';const nmS=short(sName(o.site));
  let h='<div class="p23sm"><b>'+E(L('Take it off')+' '+fmtDrel(o.k)+'?')+'</b></div>';
  if(o.ong)h+='<div class="p23sm">'+E(nmS+' '+L('is on every workday for this crew. Only')+' '+fmtDrel(o.k)+' '+L('comes off. The other days stay.'))+'</div>';
  h+=opts([[L('Keep in Dispatcher'),"P33.off('ch','keep')",keep],[L('Remove'),"P33.off('ch','gone')",!keep]],null,'two');
  if(keep)h+=chips(WHYS.map(w=>[L(w[1]),"P33.off('why','"+w[0]+"')",o.why===w[0]]));
  h+=foot(L(keep?'Goes to the Dispatcher':'Removed for good'),{go:'P33.offGo()',cancel:'P33.offX()',id:'p33ok',off:o.busy});
  return h;}
function placeOff(){const o=OFF;if(!o)return true;if(selK()!==o.k)return false;const old=$('p33off');if(old)old.remove();let anchor=null,hide=null;
  try{if(o.idx!=null){const rows=document.querySelectorAll('#todayBoard .p23card.p26ed .p26pc');anchor=rows[o.idx]||null;if(anchor&&anchor.nextElementSibling&&anchor.nextElementSibling.classList.contains('p23t'))anchor=anchor.nextElementSibling;}
    else{const card=document.querySelector('#todayBoard .p23card[data-crew="'+o.cid+'"]');
      if(card){const rows=[...card.querySelectorAll('.p23jr')];anchor=rows.find(r=>String(r.getAttribute('onclick')||'').indexOf('|'+o.ref+"'")>=0)||rows.find(r=>{const b=r.querySelector('.a b');return b&&b.textContent.trim()===short(sName(o.site));})||null;
        if(anchor&&anchor.nextElementSibling&&anchor.nextElementSibling.classList.contains('p23pn')&&!anchor.nextElementSibling.classList.contains('p33pn'))hide=anchor.nextElementSibling;}}}catch(e){anchor=null;}
  if(!anchor)return false;
  const d=document.createElement('div');d.id='p33off';d.className='p23pn p33pn p33off';d.onclick=e=>e.stopPropagation();d.innerHTML=offHtml();
  if(hide)hide.classList.add('p33hide');(hide||anchor).insertAdjacentElement('afterend',d);return true;}
/* ───────── 10 PM: today's jobs nobody punched at go into the Dispatcher ───────── */
const rootSite=id=>{let n=0;let s=(D.sites||[]).find(x=>x&&x.id===id);while(s&&s.mergedInto&&n++<6){const t=(D.sites||[]).find(x=>x&&x.id===s.mergedInto);if(!t)break;s=t;}return s?s.id:id;};
function punchedOn(k){const set=new Set();(D.punches||[]).forEach(p=>{if(!p||!p.site||!p.in||p.voided||p.rejected||p.deleted)return;if(dk(new Date(p.in))===k)set.add(rootSite(p.site));});return set;}
const nextWork=k=>{let n=addD(k,1);for(let i=0;i<14&&!workDay(n);i++)n=addD(n,1);return n;};
let AUTO_AT=0;
function autoRun(force){if(!can())return 0;const now=new Date();if(!force&&Date.now()-AUTO_AT<60000)return 0;AUTO_AT=Date.now();const t0=todayK();const days=[];
  if(now.getHours()>=AUTO_HOUR)days.push(t0);for(let i=1;i<=3;i++)days.push(addD(t0,-i));
  let made=0;CACHE=null;
  days.forEach(k=>{if(!workDay(k))return;const pun=punchedOn(k);const nk=nextWork(k);
    (D.crews||[]).forEach(c=>{if(!c||c.deleted)return;dayJobs(c.id,k).forEach(a=>{try{
      if(!a.site||a.home||/^[og]:/.test(String(a.id||'')))return;const site=a.site;
      if(pun.has(rootSite(site)))return;                       // somebody punched at that address that day
      if(onDay(site,nk))return;                                 // it is on the next working day anyway
      const id='va_'+J(k)+'_'+J(c.id)+'_'+J(site);if(A().some(v=>v&&v.id===id))return;   // made already (in any state, closed too)
      if(A().some(v=>v&&!v.deleted&&v.site===site&&(v.st==='open'||v.st==='hold')))return;   // it is waiting in the Dispatcher already
      const lk=A().find(v=>v&&!v.deleted&&v.site===site&&v.st==='sched'&&v.sDay===k);
      const ts=new Date(k+'T'+String(AUTO_HOUR).padStart(2,'0')+':00:00').getTime();
      const v={id:id,site:site,name:'',addr:'',kind:lk?(lk.kind||''):'',what:lk?(lk.what||''):(a.note||''),dur:lk?(lk.dur||''):'',st:'open',want:'',wantCrew:'',chk:'',back:true,auto:true,fromDay:k,fromCrew:c.id,why:'',sDay:'',sCrew:'',by:'',ts:ts,upd:ts,updBy:''};
      v['h_'+ts+'_auto']={a:'auto',d:k,c:c.id,ts:ts,by:''};A().push(v);made++;}catch(e){console.warn('p33 auto',e);}});});});
  if(made){CACHE=null;try{save();}catch(e){}}return made;}
/* ───────── painting ───────── */
function boxBg(){try{const c=document.querySelector('#todayBoard .p23card');if(c){const b=getComputedStyle(c).backgroundColor;if(b&&b!=='rgba(0, 0, 0, 0)')return b;}}catch(e){}return '';}
function paint(keep){const tb=$('todayBoard');if(!tb)return;let box=$('p33box');const list=tb.querySelector('.p23list');
  let fid=null,s0=null,s1=null;if(keep){fid=keep.id;s0=keep.s0;s1=keep.s1;}else{const ae=document.activeElement;if(ae&&ae.id&&/^p33/.test(ae.id)&&box&&box.contains(ae)){fid=ae.id;try{s0=ae.selectionStart;s1=ae.selectionEnd;}catch(e){}}}
  if(!box){box=document.createElement('div');box.id='p33box';}
  box.className='p33box'+(OPEN?' open':'');const bg=boxBg();if(bg)box.style.background=bg;
  box.innerHTML=boxHtml();
  if(list){if(list.firstElementChild!==box)list.insertBefore(box,list.firstChild);}else if(box.parentNode!==tb){tb.appendChild(box);box.style.marginTop='10px';}
  if(fid){const el=$(fid);if(el){try{el.focus({preventScroll:true});if(s0!=null&&el.setSelectionRange)el.setSelectionRange(s0,s1==null?s0:s1);}catch(e){}}}}
function after(keep){const pg=$('pg-sched');if(!pg)return;CACHE=null;
  let mine=false;try{mine=M().role==='worker'||(M().role==='office'&&!M().all&&!can());}catch(e){}
  if(!can()||mine){const b=$('p33box');if(b)b.remove();const o=$('p33off');if(o)o.remove();OFF=null;return;}
  css();try{autoRun();}catch(e){console.warn('p33 auto',e);}reconcile();CACHE=null;
  if(U&&!stOf(get(U.id)))U=null;
  paint(keep);
  if(OFF){const ok=placeOff();if(!ok){const o=OFF;OFF=null;if(o.fresh&&selK()===o.k){try{(o.fb||o.run)();}catch(e){console.warn('p33',e);}}}else OFF.fresh=false;}}
function animate(opening){const b=$('p33bd');if(!b)return;try{const h=b.scrollHeight;b.style.height=(opening?0:h)+'px';void b.offsetHeight;b.style.transition='height .22s ease';b.style.height=(opening?h:0)+'px';
    const done=()=>{b.style.transition='';b.style.height='';b.removeEventListener('transitionend',done);};if(opening){b.addEventListener('transitionend',done);setTimeout(done,320);}}catch(e){}}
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
/* the ✕ on a job: two choices under the job, then the job comes off the way it always did (run = the app's own remove) */
function openOff(o){let ong=false;try{const r=ruleOn(o.cid,o.k);ong=!!(r&&r.site===o.site);}catch(e){}
  OFF=Object.assign({ch:'keep',why:'',ong:ong,fresh:true,busy:false},o);U=null;ADD=null;again();
  setTimeout(()=>seeIt($('p33off')),60);}
async function offGo(){const s=OFF;if(!s||s.busy)return;s.busy=true;const b=$('p33ok');if(b)b.classList.add('off');
  const cid=s.cid,k=s.k,site=s.site,ch=s.ch,why=s.why;
  let note='';try{const a=dayJobs(cid,k).find(x=>x.site===site);note=(a&&a.note)||'';}catch(e){}
  OFF=null;
  try{await s.run();}catch(e){console.warn('p33 off',e);}
  CACHE=null;if(hasJob(cid,k,site)){again();return;}   // it did not come off: nothing else changes
  let v=linkOf(site,k,cid);
  if(ch==='gone'){if(v&&v.st==='sched'){v.st='closed';hist(v,'off',{d:k,c:cid});hist(v,'close',{});touch(v);}tell(L('Removed'));again();return;}
  if(!v){v={id:newId(),site:site,name:'',addr:'',kind:'',what:note,dur:'',st:'open',want:'',wantCrew:'',chk:'',by:M().id||'',ts:Date.now()};A().push(v);}
  v.back=true;v.auto=false;v.fromDay=k;v.fromCrew=cid;v.why=why||'';v.offAt=Date.now();v.sDay='';v.sCrew='';v.want='';v.wantCrew='';
  hist(v,'off',{d:k,c:cid,w:v.why});v.st='open';v.chk='';touch(v);
  tell(L('Added to the Dispatcher'));again();}
/* ───────── hooks into the schedule's own ✕ (guarded: if anything here fails, the old question is asked) ───────── */
function hookP26(){const P=window.P26;if(!P||P.__p33)return;P.__p33=true;
  if(typeof P.rm==='function'){const _rm=P.rm;P.rm=function(cid,k,ref){try{if(can()&&k>=todayK()&&!/^[og]:/.test(String(ref||''))&&(D.crews||[]).some(c=>c.id===cid)){const a=realA(effectiveAsgs(cid,k)).find(x=>x.id===ref);
        if(a&&a.site){openOff({cid:cid,k:k,site:a.site,ref:ref,run:()=>_rm.call(P,cid,k,ref)});return;}}}catch(e){console.warn('p33',e);}return _rm.apply(this,arguments);};}
  if(typeof P.x==='function'){const _x=P.x;P.x=function(i){let cap0=null,msg='',lab='';const oa=window.askConfirm;
      try{if(!can()||typeof oa!=='function')return _x.apply(this,arguments);
        window.askConfirm=function(m,y,l){msg=m;cap0=y;lab=l;};try{_x.apply(this,arguments);}finally{window.askConfirm=oa;}
        if(!cap0)return;
        const card=document.querySelector('#todayBoard .p23card.p26ed');const cid=card&&card.getAttribute('data-crew');const k=selK();
        const m=/\(([^()]*),\s*[^,()]*,[^,()]*\)\s*$/.exec(String(msg||''));const want=m?m[1].trim():'';
        const hits=cid?dayJobs(cid,k).filter(a=>short(sName(a.site))===want):[];
        if(cid&&k>=todayK()&&hits.length===1){openOff({cid:cid,k:k,site:hits[0].site,idx:i,run:()=>cap0(),fb:()=>oa(msg,cap0,lab)});return;}
        return oa(msg,cap0,lab);
      }catch(e){console.warn('p33',e);try{window.askConfirm=oa;}catch(x){}if(cap0)return oa(msg,cap0,lab);return _x.apply(this,arguments);}};}}
/* ───────── public ───────── */
const repaint=()=>{try{CACHE=null;paint();}catch(e){console.warn('p33',e);}};
const focusLater=id=>setTimeout(()=>{const i=$(id);if(i)try{i.focus({preventScroll:false});}catch(e){}},40);
const P33=window.P33={
  toggle:()=>{if(!can())return;if(OPEN){OPEN=false;CLOSING=true;remember();U=null;ADD=null;const bx=$('p33box');if(bx){bx.classList.remove('open');bx.querySelector('.p33hd').setAttribute('aria-expanded','false');const ad=$('p33add');if(ad)ad.remove();}animate(false);setTimeout(()=>{CLOSING=false;repaint();},240);}
    else{OPEN=true;CLOSING=false;remember();repaint();animate(true);}},
  add:()=>{if(!can())return;if(!OPEN){OPEN=true;remember();}U=null;ADD=ADD&&ADD.step==='find'?null:{step:'find',q:'',site:'',isNew:false,name:'',addr:'',kind:'svc',what:'',dur:''};repaint();if(ADD)focusLater('p33aq');},
  aq:v=>{if(!ADD)return;ADD.q=v||'';const r=$('p33al');if(r)r.innerHTML=addRes(ADD.q.trim());},
  pick:id=>{if(!ADD)return;ADD.site=id;ADD.isNew=false;ADD.step='draft';repaint();setTimeout(()=>seeIt($('p33addpn')),50);},
  pickNew:()=>{if(!ADD)return;const q=(ADD.q||'').trim();if(q.length<2)return;ADD.isNew=true;ADD.name=q;ADD.site='';ADD.step='draft';repaint();setTimeout(()=>seeIt($('p33addpn')),50);},
  ad:(k,val)=>{if(!ADD)return;ADD[k]=(ADD[k]===val&&k==='dur')?'':val;repaint();},
  atxt:(k,val)=>{if(ADD)ADD[k]=val;},
  addX:()=>{ADD=null;repaint();},
  addSave:()=>{const a=ADD;if(!a||a.step!=='draft'||(!a.site&&!a.name))return;
    const v={id:newId(),site:a.site||'',name:a.site?'':(a.name||''),addr:a.site?'':(a.addr||'').trim(),kind:a.kind||'',what:(a.what||'').trim(),dur:a.dur||'',st:'open',want:'',wantCrew:'',chk:'',by:M().id||'',ts:Date.now()};
    hist(v,'add',{});A().push(v);ADD=null;touch(v);tell(L('Added to the Dispatcher'));again();},
  tap:id=>{const v=get(id);if(!v||!can())return;ADD=null;if(U&&U.id===id){U=null;repaint();return;}CACHE=null;U={id:id,mode:stOf(v)==='due'?'ask':'opts'};repaint();
    setTimeout(()=>seeIt(document.querySelector('#p33box .p33pn')),50);},
  go:m=>{const u=U;if(!u)return;const v=get(u.id);if(!v)return;u.err='';CACHE=null;const due=stOf(v)==='due';
    if(m==='first'){if(u.mode==='put'&&u.src==='first'){u.mode='opts';}else{u.mode='put';u.src='first';u.day=firstDay();u.crew=v.want===u.day?(v.wantCrew||''):'';}}
    else if(m==='other'){if(u.mode==='put'&&u.src==='other'){u.mode='opts';}else{u.mode='put';u.src='other';u.day=(v.want&&v.want>=todayK()&&v.want!==firstDay())?v.want:'';u.crew=u.day?(v.wantCrew||''):'';}}
    else if(m==='wait'){if(u.mode==='wait'){u.mode='opts';}else{u.mode='wait';u.ask=false;u.chk='';}}
    else if(m==='more'){u.mode=(u.mode==='more'||u.mode==='edit'||u.mode==='hist')?(due?'ask':'opts'):'more';}
    else if(m==='edit'){if(u.mode==='edit')u.mode='more';else{u.mode='edit';u.kind=v.kind||'';u.what=v.what||'';u.dur=v.dur||'';u.addr=v.addr||'';}}
    else if(m==='hist'){u.mode=u.mode==='hist'?'more':'hist';}
    else if(m==='rm'){u.mode='rm';}
    else if(m==='back'){u.mode=due?'ask':'opts';}
    else if(m==='yes'){if(v.st==='hold'){v.st='open';v.chk='';hist(v,'ready',{});touch(v);}u.mode='put';u.src='first';u.day=firstDay();u.crew='';}
    else if(m==='notyet'){u.mode='wait';u.ask=true;u.chk='';}
    repaint();if(u.mode==='edit')focusLater('p33what');setTimeout(()=>seeIt(document.querySelector('#p33box .p33pn')),50);},
  day:k=>{const u=U;if(!u||u.mode!=='put')return;u.day=k;u.crew='';u.err=k<todayK()?L('That day has passed.'):(dayOff(k)||wd(k)===6)?L('That day is a day off.'):'';repaint();},
  crew:cid=>{const u=U;if(!u||u.mode!=='put')return;u.crew=u.crew===cid?'':cid;repaint();setTimeout(()=>seeIt(document.querySelector('#p33box .p33pn')),50);},
  chk:k=>{const u=U;if(!u||u.mode!=='wait')return;u.chk=k;repaint();},
  ed:(k,val)=>{const u=U;if(!u||u.mode!=='edit')return;u[k]=(u[k]===val&&k==='dur')?'':val;repaint();},
  txt:(k,val)=>{if(U)U[k]=val;},
  save:async()=>{const u=U;if(!u||u.busy)return;const v=get(u.id);if(!v){U=null;repaint();return;}
    if(u.mode==='put'){if(!u.day||!u.crew||u.err)return;u.busy=true;const b=$('p33sv');if(b)b.classList.add('off');
      if(v.st==='hold'){v.st='open';v.chk='';hist(v,'ready',{});}touch(v);const day=u.day,cid=u.crew;U=null;await schedule(v,day,cid);return;}
    if(u.mode==='wait'){if(!u.chk)return;const first=v.st!=='hold';v.st='hold';v.chk=u.chk;v.want='';v.wantCrew='';hist(v,first?'hold':'notyet',{d:u.chk});touch(v);U=null;tell(L('Waiting on the customer · check back')+' '+fmtD(v.chk));again();return;}
    if(u.mode==='edit'){const what=(u.what||'').trim(),addr=(u.addr||'').trim();const ch=v.kind!==(u.kind||'')||(v.what||'')!==what||(v.dur||'')!==(u.dur||'')||(!v.site&&(v.addr||'')!==addr);
      v.kind=u.kind||'';v.what=what;v.dur=u.dur||'';if(!v.site)v.addr=addr;if(ch)hist(v,'edit',{});touch(v);u.mode='more';tell(L('Saved'));again();return;}},
  gone:id=>{const v=get(id);if(!v||!can())return;v.st='closed';hist(v,'close',{});touch(v);U=null;tell(L('Removed'));again();},
  off:(k,val)=>{if(!OFF||OFF.busy)return;OFF[k]=(k==='why'&&OFF.why===val)?'':val;const e=$('p33off');if(e)e.innerHTML=offHtml();},
  offGo:()=>offGo(),
  offX:()=>{OFF=null;again();},
  auto:f=>{const n=autoRun(f!==false);if(n)again();return n;},
  counts:()=>{CACHE=null;return counts();},stOf:id=>{CACHE=null;return stOf(get(id));},state:()=>({open:OPEN,u:U,add:ADD,off:OFF}),schedule:(id,k,cid)=>schedule(get(id),k,cid)
};
/* ───────── start ───────── */
hookP26();
const _rs=renderSched;
renderSched=function(){let keep=null;try{const ae=document.activeElement;const bx=$('p33box');if(ae&&ae.id&&/^p33/.test(ae.id)&&bx&&bx.contains(ae)){keep={id:ae.id};try{keep.s0=ae.selectionStart;keep.s1=ae.selectionEnd;}catch(e){}}}catch(e){}
  const r=_rs.apply(this,arguments);try{hookP26();after(keep);}catch(e){console.warn('p33',e);}return r;};
try{window.renderSched=renderSched;}catch(e){}
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(OFF){OFF=null;again();}else if(U||ADD){U=null;ADD=null;repaint();}});
try{if(typeof curPage==='function'&&curPage()==='sched')after();}catch(e){}
})();
