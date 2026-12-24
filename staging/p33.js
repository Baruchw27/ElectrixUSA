/* p33.js — Dispatcher (Baruch 12/22).
   One box on top of the crews on the Schedule: "Dispatcher — Jobs waiting for a day". Closed it is one line with three numbers;
   a tap opens it downward into a plain list that looks like a crew's job list. A line is a visit that has no day yet:
   a new job start, a service call, a go-back, a small job — added with "＋ Add" (the same search as "+ Add job"), sent back
   from the schedule when a job is taken off a day (the ✕ asks: Keep in Dispatcher · Remove), or put there by the app itself
   at 10 PM when a job on today's schedule had no punch at its address (AUTO_HOUR).
   Tap a line → it opens in place exactly like a job on a crew: the grey line · Day · Crew · Waiting · More · ✕ · the small chips · Save.
   The box follows the day shown on the schedule (V): a line wanted for a later day (want > V) or waiting on the customer until a later
   day (chk > V) is not in the list or the numbers that day — it sits under "N coming later ›". Crew with no day = the day shown.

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
'Add':'Agregar','Save':'Guardar','History':'Historial','Remove':'Quitar','Keep':'Dejar','Yes':'Sí','Not yet':'Todavía no','Nothing is waiting for a day.':'Nada espera un día.',
'Search a job, or type a name…':'Busca un trabajo o escribe un nombre…','New customer':'Cliente nuevo','New':'Nuevo','New job start':'Trabajo nuevo',
'Service call':'Servicio','Go back':'Regreso','Small job':'Trabajo chico','Scheduled job':'Trabajo agendado','today':'hoy','1 day':'1 día','days':'días',
'Today':'Hoy','Tomorrow':'Mañana','1–2 hours':'1–2 horas','Half day':'Medio día','Full day':'Día completo','More':'Más','More than a day':'Más de un día',
'Ready?':'¿Listos?','Waiting':'En espera','till':'hasta','Taken off':'Quitado',"Didn't happen":'No se hizo','booked':'agendado','Customer not ready':'Cliente no listo',
'We were booked':'Estábamos llenos','Weather':'Clima','Other':'Otro','How long?':'¿Cuánto tarda?','Address (if you have it)':'Dirección (si la tienes)',
'not saved yet':'sin guardar','Asked by':'Lo pidió','no day yet':'sin día todavía','Was on':'Estaba','Pick a day':'Elegir día','1 job':'1 trab.','jobs':'trab.',
'3 days':'3 días','1 week':'1 semana','2 weeks':'2 semanas','Remove it from the Dispatcher?':'¿Quitarlo del Despacho?','Are they ready?':'¿Ya están listos?',
'Take it off':'Quitarlo','Keep in Dispatcher':'Dejar en Despacho','Goes to the Dispatcher':'Va al Despacho','Removed for good':'Se quita del todo','is on every workday for this crew. Only':'está todos los días de trabajo con esta cuadrilla. Solo se quita',
'comes off. The other days stay.':'Los demás días se quedan.','Added to the Dispatcher':'Agregado al Despacho','Saved':'Guardado','On':'Puesto','Removed':'Quitado',
'It stays on the list.':'Se queda en la lista.','That day is a day off.':'Ese día es día libre.','That day has passed.':'Ese día ya pasó.','It could not be put on that day.':'No se pudo poner en ese día.',
'Saved on this phone. It will be sent when the phone is online.':'Guardado en este teléfono. Se enviará cuando haya señal.','Only the office can add jobs.':'Solo la oficina puede agregar trabajos.',
'No job in the app yet':'Todavía sin trabajo en la app','Waiting on the customer · check back':'Esperando al cliente · confirmar','Added':'Agregado','Put on a day:':'Puesto en un día:',
'Taken off:':'Quitado:','Waiting on the customer, check back':'Esperando al cliente, confirmar','The customer is ready':'El cliente está listo','Not ready yet, check back':'Todavía no, confirmar',
'Moved to':'Movido para','Changed':'Cambiado','Back on the schedule:':'De vuelta en el horario:','A crew got there:':'Una cuadrilla llegó:','Job created':'Trabajo creado','Closed':'Cerrado','Not done that day (automatic)':'No se hizo ese día (automático)',
'Wanted for':'Pedido para','Day':'Día','Crew':'Cuadrilla','free':'libre','no crew yet':'sin cuadrilla','What needs to be done…':'¿Qué hay que hacer…',
'coming later':'para después','check back was':'había que confirmar'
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
const VK=()=>{const s=selK(),t=todayK();return s>t?s:t;};   // the day the box works for: the day shown on the schedule (never a past day)
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
const fmtD0=k=>{if(!k)return '';try{return cap(new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric'}).replace(/\./g,''));}catch(e){return k;}};
const fmtD=k=>{if(!k)return '';const x=fmtD0(k);return ES_ON()?'el '+x.charAt(0).toLowerCase()+x.slice(1):x;};   // inside a sentence: "el mar, 22 de dic"
const fmtDrel=k=>k===todayK()?L('Today').toLowerCase():k===addD(todayK(),1)?L('Tomorrow').toLowerCase():fmtD(k);
const chipD=k=>{const t0=todayK();if(k===t0)return L('Today');if(k===addD(t0,1))return L('Tomorrow');try{const d=new Date(k+'T12:00');return cap(d.toLocaleDateString(LOC(),{weekday:'short'}).replace(/\./g,''))+' '+d.getDate();}catch(e){return k;}};
const nextDays=n=>{const out=[];let k=todayK();for(let i=0;i<21&&out.length<n;i++){if(workDay(k))out.push(k);k=addD(k,1);}return out;};
const plusDays=n=>{let k=addD(todayK(),n);if(wd(k)===6)k=addD(k,1);return k;};
const ageDays=ts=>{const a=new Date(ts||Date.now());a.setHours(0,0,0,0);const b=new Date();b.setHours(0,0,0,0);return Math.max(0,Math.round((b-a)/864e5));};
const diffD=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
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
/* days waiting on day V: from the day it is wanted for when it has one, else from the day it was asked */
const baseDay=v=>v.want||dk(new Date(v.ts||Date.now()));
const ageOn=(v,V)=>Math.max(0,diffD(baseDay(v),V||VK()));
/* where a visit stands on day V (the day shown on the schedule):
   'due' (check back has come) | 'ready' | 'off' (came off the schedule) | 'lwait' (waiting, check-back day not here yet) | 'lwant' (wanted for a later day) | null (not in the Dispatcher) */
function stOf(v,V){if(!v||v.deleted||v.st==='closed')return null;V=V||VK();const t0=todayK();
  if(v.st==='hold')return (v.chk||t0)<=V?'due':'lwait';
  if(v.st==='sched'){if(!v.sDay||v.sDay<t0)return null;if(onDay(v.site,v.sDay))return null;}
  if(v.want&&v.want>V)return 'lwant';
  return v.back?'off':'ready';}
/* a visit that was sent back to the list but whose job is on that day again (Undo, or put back by hand) is scheduled again */
function reconcile(){let ch=false;const t0=todayK();A().forEach(v=>{if(!v||v.st!=='open'||!v.back||v.auto||!v.site||!v.fromDay||v.fromDay<t0)return;
    if(v.offAt&&Date.now()-v.offAt<1500)return;
    if(onDay(v.site,v.fromDay)){v.st='sched';v.sDay=v.fromDay;v.sCrew=sitesOn(v.fromDay).get(v.site)||v.fromCrew||'';v.back=false;hist(v,'again',{d:v.sDay,c:v.sCrew});v.upd=Date.now();v.updBy=M().id||'';ch=true;}});
  /* 12/24: taken off ONE day, but the job is still on the schedule on a later day (an ongoing job, or booked before) → it is coming anyway, no line needed.
     If that later day is taken off too, the line comes back (stOf: 'sched' with nothing on sDay shows again). */
  A().forEach(v=>{if(!v||v.deleted||v.st!=='open'||!v.back||!v.site||!v.fromDay||String(v.what||'').trim()||v.kind)return;   /* a line that names a specific piece of work stays */
    if(v.offAt&&Date.now()-v.offAt<1500)return;
    let k=addD(v.fromDay,1);if(k<t0)k=t0;for(let i=0;i<14;i++){let c=null;try{const m=sitesOn(k);if(m&&m.has(v.site))c=m.get(v.site)||'';}catch(e){}
      if(c!==null){v.st='sched';v.sDay=k;v.sCrew=c;v.back=false;hist(v,'sched',{d:k,c:c});v.upd=Date.now();v.updBy=M().id||'';ch=true;return;}k=addD(k,1);}});
  /* booked from anywhere else (a crew card, or one man sent there) AFTER the line was put in the Dispatcher → it is scheduled, the line leaves */
  A().forEach(v=>{if(!v||v.deleted||!v.site||(v.st!=='open'&&v.st!=='hold'))return;const T=Math.max(v.ts||0,v.offAt||0);if(!T)return;
    const f=bookedAfter(v.site,T);if(!f)return;
    v.st='sched';v.sDay=f.k;v.sCrew=f.c||'';v.back=false;v.chk='';hist(v,'sched',{d:f.k,c:f.c||'',m:f.m||''});v.upd=Date.now();v.updBy=M().id||'';ch=true;});
  /* 12/24: somebody punched in at that job AFTER the line was made → a crew got there, the line leaves right away (on the schedule or not).
     A line added while a crew is already at the job is for another visit: punches of that same day do not close it. */
  try{const P=(D.punches||[]).filter(p=>p&&p.site&&p.in&&!p.voided&&!p.rejected&&!p.deleted);
  A().forEach(v=>{if(!v||v.deleted||!v.site||(v.st!=='open'&&v.st!=='hold'))return;const T=Math.max(v.ts||0,v.offAt||0);if(!T)return;
    const rs=rootSite(v.site),dT=dk(new Date(T));const at=P.filter(p=>rootSite(p.site)===rs);if(!at.length)return;
    const before=at.some(p=>p.in<=T&&dk(new Date(p.in))===dT);
    const hit=at.filter(p=>p.in>T+1500&&(!before||dk(new Date(p.in))>dT)).sort((x,y)=>x.in-y.in)[0];if(!hit)return;
    v.st='closed';v.back=false;v.chk='';hist(v,'there',{d:dk(new Date(hit.in)),m:hit.who||''});v.upd=Date.now();v.updBy=M().id||'';ch=true;});}catch(e){console.warn('p33 there',e);}
  if(ch){try{save();}catch(e){}}}
/* when was a booking made: assignment ids are 'a' + the time in base 36 (8 chars) + random */
const asgTs=a=>{try{const n=parseInt(String(a&&a.id||'').slice(1,9),36);return n>15e11&&n<5e12?n:0;}catch(e){return 0;}};
function bookedAfter(site,T){let k=todayK();for(let i=0;i<60;i++){
    for(const c of (D.crews||[])){const a=dayJobs(c.id,k).find(x=>x.site===site&&asgTs(x)>T+1500);if(a)return {k:k,c:c.id};}
    try{if(typeof loansForDay==='function'){const x=loansForDay(k).find(x=>x&&x.a&&x.a.site===site&&asgTs(x.a)>T+1500);if(x)return {k:k,c:'',m:x.emp||''};}}catch(e){}
    k=addD(k,1);}return null;}
function groups(V){V=V||VK();const g={due:[],ready:[],later:[]};A().forEach(v=>{const s=stOf(v,V);if(!s)return;(s==='due'?g.due:(s==='lwait'||s==='lwant')?g.later:g.ready).push(v);});
  const old=(a,b)=>String(baseDay(a)).localeCompare(String(baseDay(b)))||(a.ts||0)-(b.ts||0);
  g.due.sort((a,b)=>String(a.chk).localeCompare(String(b.chk))||old(a,b));g.ready.sort(old);
  g.later.sort((a,b)=>String(a.st==='hold'?a.chk:a.want).localeCompare(String(b.st==='hold'?b.chk:b.want)));return g;}
function counts(V){V=V||VK();const g=groups(V);return {n:g.due.length+g.ready.length,old:g.ready.filter(v=>ageOn(v,V)>7).length,due:g.due.length,later:g.later.length};}
function findSites(q){q=String(q||'').trim().toLowerCase();if(!q)return [];let r=[];try{r=window.P26&&P26.find?P26.find(q):[];}catch(e){r=[];}
  if(!r.length)r=(D.sites||[]).filter(s=>s&&!s.deleted&&!s.mergedInto&&String(s.name||'').toLowerCase().includes(q));
  return r.filter(s=>s&&s.stage!=='lost').slice(0,5);}
function linkOf(site,k,cid){const all=A().filter(v=>v&&v.site===site&&v.st!=='closed'&&!v.deleted);
  return all.find(v=>v.st==='sched'&&v.sDay===k&&v.sCrew===cid)||all.find(v=>v.st==='sched'&&v.sDay===k)||(all.filter(v=>v.st==='open').length===1?all.find(v=>v.st==='open'):null)||null;}
/* ───────── icons ───────── */
const ic=(p,s)=>'<svg viewBox="0 0 16 16" width="'+(s||13)+'" height="'+(s||13)+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const IC={
 cal:'<rect x="2.5" y="3.5" width="11" height="10" rx="2"/><path d="M2.5 6.8h11M5.5 2v3M10.5 2v3"/>',
 crew:'<circle cx="8" cy="5.4" r="2.5"/><path d="M3.2 13.4c.5-2.6 2.4-4 4.8-4s4.3 1.4 4.8 4"/>',
 wait:'<circle cx="8" cy="8" r="5.6"/><path d="M6.6 6v4M9.4 6v4"/>',
 x:'<path d="M4 4l8 8M12 4l-8 8"/>',
 chev:'<path d="M4 6l4 4 4-4"/>',
 tile:'<rect x="2.4" y="3.2" width="11.2" height="10.4" rx="2.4"/><path d="M2.4 6.4h11.2M5.6 2v2.4M10.4 2v2.4M8 8.5v2.9M6.55 9.95h2.9"/>'
};
/* ───────── css ─────────
   Inside a line everything is the schedule's own: .p23sm (grey line) · .p23jo.p23pj (the words) · .p23po + .p23pc (the small chips) · .p23nt (the note)
   · .p23pb (Save). Only the footer has its own name (.p33pf = a copy of .p23pf): p23 reads "#todayBoard .p23pn .p23pf" as "a schedule draft is unsaved". */
function css(){if($('p33css'))return;const s=document.createElement('style');s.id='p33css';s.textContent=
 '.p33box{grid-column:1/-1;position:relative;border-radius:14px;background:var(--card,#fff);padding:13px 12px 12px;min-width:0}'
+'.p33hd{display:flex;align-items:center;gap:12px;cursor:pointer;-webkit-tap-highlight-color:transparent;min-height:42px}'
+'.p33tl{flex:none;width:40px;height:40px;border-radius:12px;background:#1F1E2A;color:#fff;display:flex;align-items:center;justify-content:center}html[data-theme=dark] .p33tl{background:#3a3a3e}'
+'.p33tt{flex:1;min-width:0}.p33tt b{display:block;font-size:16px;font-weight:700;letter-spacing:-.01em;color:var(--g5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p33tt i{display:block;font-style:normal;font-size:12px;color:var(--g4);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
+'.p33cv{flex:none;color:var(--g4);display:flex;align-items:center;justify-content:center;width:26px;height:40px;transition:transform .22s ease}.p33box.open .p33cv{transform:rotate(180deg)}'
+'.p33nm{display:flex;flex-wrap:nowrap;gap:4px 16px;margin-top:11px;padding-top:10px;border-top:1px solid var(--g2);white-space:nowrap;overflow:hidden;cursor:pointer}'
+'.p33nm span{display:inline-flex;align-items:baseline;gap:5px;font-size:12px;color:var(--g4);min-width:0}.p33nm b{font-size:15px;font-weight:700;color:var(--g5)}.p33nm span.z b{color:var(--g4);font-weight:600}.p33nm span.r b{color:#d93025}html[data-theme=dark] .p33nm span.r b{color:#ff7b6e}'
+'.p33bd{overflow:hidden}.p33bd>.p23jl{margin-top:11px;padding-top:9px;border-top:1px solid var(--g2)}'
+'.p33box .p23jr.dim{opacity:.55}.p33box .p23jr .s.rd{color:#d93025}html[data-theme=dark] .p33box .p23jr .s.rd{color:#ff7b6e}'
+'.p33none{font-size:13px;color:var(--g4);padding:2px 0 9px}'
+'.p33pn .p23sm.er{color:#d93025;font-weight:600}.p33pn .p23sm b{color:var(--g5);font-weight:600}'
+'.p33pn .p23pc span.pk{position:relative}.p33pn .p23pc span.pk input{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;padding:0;margin:0;cursor:pointer}'
+'.p33pn .p23pc span.f em{font-style:normal;color:#1a8a4a}html[data-theme=dark] .p33pn .p23pc span.f em{color:#6fe09a}'
+'.p33pf{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid var(--g2);padding-top:9px;margin-top:2px;font-size:11px;color:var(--g3)}.p33pf>span{min-width:0}'
+'.p33box .p23jl>.p23ja,.p33lt{border-top:1px solid var(--g2);padding-top:8px}.p33lt{font-size:12px;font-weight:400;color:#8e8e93;cursor:pointer;letter-spacing:.01em;margin-top:8px;display:flex;align-items:center;gap:4px}.p33lt svg{transition:transform .2s ease;transform:rotate(-90deg)}.p33lt.on svg{transform:none}'
+'.p33box .p23jl>.p23jq{margin-bottom:2px}'
+'.p33hs{margin:0 0 8px}.p33hs div{display:flex;gap:10px;padding:6px 0;border-top:1px solid var(--g2);font-size:12px;color:var(--g5);line-height:1.35}.p33hs div:first-child{border-top:0;padding-top:0}.p33hs div i{flex:0 0 104px;font-style:normal;color:var(--g4)}'
+'@media(min-width:900px){.p33box .p33pn,.p33box .p23jq{max-width:620px}}'
+'.p33hide{display:none!important}.p33off{margin:2px 0 8px}.p26pc+.p33off{padding:8px 0 0}';
 document.head.appendChild(s);}
const seeIt=el=>{if(!el)return;try{const r=el.getBoundingClientRect();const H=window.innerHeight;if(r.bottom>H-96||r.top<70)window.scrollBy({top:r.bottom>H-96?Math.min(r.bottom-(H-110),r.top-90):r.top-90,behavior:'smooth'});}catch(e){}};
/* ───────── state ───────── */
let OPEN=false,CLOSING=false,U=null,ADDQ=null,OFF=null,LATER=false;
try{OPEN=localStorage.getItem('p33open')==='1';}catch(e){}
const remember=()=>{try{localStorage.setItem('p33open',OPEN?'1':'0');}catch(e){}};
const act=fn=>'onclick="event.stopPropagation();'+fn+'"';
/* the row of words — the schedule's own (.p23jo.p23pj): [label, call, open?, icon, has-a-value?] and the red ✕ */
const words=(arr,x)=>'<div class="p23jo p23pj p33wd">'+arr.map(o=>'<span class="'+(o[2]?'on':(o[4]?'set':''))+'" role="button" '+act(o[1])+'>'+(o[3]?ic(IC[o[3]]):'')+E(o[0])+'</span>').join('')
  +(x?'<span class="r" role="button" aria-label="'+E(L('Remove'))+'" '+act(x)+'>'+ic(IC.x,14)+'</span>':'')+'</div>';
/* the schedule's small chips (.p23pc): [label, call, chosen?, extra class, html?] */
const chips=(arr,extra)=>'<div class="p23pc">'+arr.map(o=>'<span class="'+(o[2]?'on':'')+(o[3]?' '+o[3]:'')+'" role="button" '+act(o[1])+'>'+(o[4]?o[0]:E(o[0]))+'</span>').join('')+(extra||'')+'</div>';
const pickDay=(fn,sel,custom,min)=>'<span class="pk'+(custom?' on':'')+'" onclick="event.stopPropagation()">'+ic(IC.cal)+E(custom?fmtD0(sel):L('Pick a day'))+'<input type="date" min="'+min+'" value="'+(custom?sel:'')+'" aria-label="'+E(L('Pick a day'))+'" onchange="if(this.value)'+fn+'(this.value,1)" onclick="event.stopPropagation();try{this.showPicker()}catch(e){}"></span>';
const foot=(txt,o)=>{o=o||{};return '<div class="p33pf"><span>'+E(txt)+'</span><button type="button" class="p23pb'+(o.off?' off':'')+'" id="'+(o.id||'p33sv')+'" '+act(o.go)+'>'+E(L('Save'))+'</button></div>';};
const noteIn=(id,val,ph,fn)=>'<input class="p23nt" id="'+id+'" value="'+E(val||'')+'" placeholder="'+E(ph)+'" maxlength="200" autocomplete="off" onclick="event.stopPropagation()" oninput="'+fn+'">';
/* ───────── the list (for the day shown on the schedule) ───────── */
const dayTag=k=>chipD(k);
function line2(v,st){const bits=[];
  if(v.back&&v.fromDay){const d=cap(new Date(v.fromDay+'T12:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\./g,''));
    if(v.auto){bits.push(L("Didn't happen")+' '+d);if(crewNm(v.fromCrew))bits.push(crewNm(v.fromCrew));}
    else{bits.push(L('Taken off')+' '+d);if(whyL(v.why))bits.push(whyL(v.why).toLowerCase());}
    if(v.what)bits.push(v.what);}
  else{bits.push(kindL(v.kind));if(v.what)bits.push(v.what);}
  if(st!=='due'&&st!=='lwait'){const on=nextOn(v.site,v.auto?v.fromDay:'');if(on)bits.push(L('booked')+' '+(on.k===todayK()||on.k===addD(todayK(),1)?chipD(on.k).toLowerCase():chipD(on.k))+(crewNm(on.c)?' · '+crewNm(on.c):''));}
  return bits.join(' · ');}
function tagOf(v,st){const V=VK();
  if(st==='due')return [L('Ready?'),true];
  if(st==='lwait')return [L('till')+' '+fmtD0(v.chk).replace(/^[^,]+,\s*/,''),false];
  if(st==='lwant')return [dayTag(v.want),false];
  if(v.want&&v.want===V)return [dayTag(V),false];
  const a=ageOn(v,V);return [agoTxt(a),a>7||(!!v.want&&v.want<todayK())];}
function rowHtml(v,st){const n=nm(v);const sel=U&&U.id===v.id;const t=tagOf(v,st);const dim=st==='lwait'||st==='lwant';
  return '<div class="p23jr'+(sel?' sel':'')+(dim?' dim':'')+'" data-id="'+E(v.id)+'" data-st="'+st+'" onclick="P33.tap(\''+J(v.id)+'\')"><span class="a"><b>'+E(n.a)+'</b><i>'+E(line2(v,st))+'</i></span><span class="s'+(t[1]?' rd':'')+'">'+E(t[0])+'</span></div>'+(sel?panel(v,st):'');}
/* the grey line: always says what is chosen right now */
function sumNow(v,u){const dur=durL(u.dur);const b=[];
  if(u.chk)return L('Waiting')+' · '+L('check back')+' '+fmtD(u.chk);
  if(u.crew){b.push(crewNm(u.crew));b.push(fmtDrel(u.day||VK()));if(dur)b.push(dur);return b.join(' · ');}
  if(u.day){b.push(cap(fmtDrel(u.day)));b.push(L('no crew yet'));if(dur)b.push(dur);return b.join(' · ');}
  if(u.yes){b.push(L('The customer is ready'));b.push(L('no crew yet'));return b.join(' · ');}
  if(u.isNew){b.push(cap(L('no day yet')));b.push(L('no crew yet'));if(dur)b.push(dur);return b.join(' · ');}
  const who=empName(v.by);
  if(v.back&&v.fromDay)b.push(L('Was on')+' '+fmtD(v.fromDay)+(crewNm(v.fromCrew)?' · '+crewNm(v.fromCrew):''));else if(who)b.push(L('Asked by')+' '+who);
  if(dur)b.push(dur);b.push(L('no day yet'));return b.join(' · ');}
const dirty=(u,v)=>!!(u.isNew||u.yes||u.crew||u.day!==u.day0||u.chk!==u.chk0||(u.kind||'')!==(v.kind||'')||(u.what||'').trim()!==(v.what||'')||(u.dur||'')!==(v.dur||'')||(!v.site&&(u.addr||'').trim()!==(v.addr||'')));
function dayChips(u){const V=VK();const days=[];let k=V;for(let i=0;i<21&&days.length<4;i++){if(workDay(k))days.push(k);k=addD(k,1);}
  const custom=!!u.day&&!days.includes(u.day);return chips(days.map(d=>[chipD(d),"P33.day('"+d+"')",u.day===d]),pickDay('P33.day',u.day,custom,todayK()));}
function crewChips(u){const k=u.day||VK();return chips((D.crews||[]).filter(c=>c&&!c.deleted).map(c=>{const n=dayJobs(c.id,k).length;
    return [E(c.name||'')+' · '+(n?E(n===1?L('1 job'):n+' '+L('jobs')):'<em>'+E(L('free'))+'</em>'),"P33.crew('"+J(c.id)+"')",u.crew===c.id,n?'cr':'cr f',1];}));}
function waitChips(u){const o=[[plusDays(3),'3 days'],[plusDays(7),'1 week'],[plusDays(14),'2 weeks']];const custom=!!u.chk&&!o.some(x=>x[0]===u.chk);
  return chips(o.map(x=>[L(x[1]),"P33.chk('"+x[0]+"')",u.chk===x[0]]),pickDay('P33.chk',u.chk,custom,addD(todayK(),1)));}
const kindRow=u=>chips(KINDS.map(k=>[L(k[1]),"P33.ed('kind','"+k[0]+"')",u.kind===k[0]]));
const durRow=u=>chips(DURS.map(d=>[L(d[1]),"P33.ed('dur','"+d[0]+"')",u.dur===d[0]]));
function moreHtml(v,u){let h=noteIn('p33what',u.what,L('What needs to be done…'),"P33.txt('what',this.value)")+(v.site?'':noteIn('p33addr',u.addr,L('Address (if you have it)'),"P33.txt('addr',this.value)"));
  if(u.isNew)return h+kindRow(u)+durRow(u);
  h+=chips([[kindL(u.kind),"P33.sub('kind')",u.sub==='kind'],[u.dur?durL(u.dur):L('How long?'),"P33.sub('dur')",u.sub==='dur'],[L('History'),"P33.sub('hist')",u.sub==='hist']]);
  if(u.sub==='kind')h+=kindRow(u);if(u.sub==='dur')h+=durRow(u);
  if(u.sub==='hist')h+='<div class="p33hs">'+hOf(v).map(x=>'<div><i>'+E(fmtD0(dk(new Date(x.ts||0))).replace(/^[^,]+,\s*/,'')+(empName(x.by)?' · '+empName(x.by):''))+'</i><span>'+E(histTxt(x))+'</span></div>').join('')+'</div>';
  return h;}
function panel(v,st){const u=U;let h='',po='';const id=J(v.id);
  if(u.rm){h='<div class="p23sm"><b>'+E(L('Remove it from the Dispatcher?'))+'</b></div>'+words([[L('Remove'),"P33.gone('"+id+"')"],[L('Keep'),"P33.go('back')"]]);
    return '<div class="p23pn p33pn" data-for="'+E(v.id)+'" onclick="event.stopPropagation()">'+h+'</div>';}
  const untouched=!u.crew&&!u.chk&&!u.yes&&u.day===u.day0;
  if(u.ask){
    h+='<div class="p23sm">'+(untouched?'<b>'+E(L('Are they ready?'))+'</b> · '+E(L('check back was')+' '+fmtD(v.chk)):E(sumNow(v,u)))+'</div>'
      +words([[L('Yes'),"P33.go('yes')",u.w==='yes'],[L('Not yet'),"P33.go('notyet')",u.w==='notyet'],[L('More'),"P33.go('more')",u.w==='more']],"P33.go('rm')");
    if(u.w==='yes')po=crewChips(u);else if(u.w==='notyet')po=waitChips(u);else if(u.w==='more')po=moreHtml(v,u);}
  else{
    h+='<div class="p23sm">'+E(sumNow(v,u))+'</div>'
      +words([[L('Day'),"P33.go('day')",u.w==='day','cal',!!u.day],[L('Crew'),"P33.go('crew')",u.w==='crew','crew',!!u.crew],[L('Waiting'),"P33.go('wait')",u.w==='wait','wait',!!u.chk],[L('More'),"P33.go('more')",u.w==='more']],u.isNew?"P33.addX()":"P33.go('rm')");
    if(u.w==='day')po=dayChips(u);else if(u.w==='crew')po=crewChips(u);else if(u.w==='wait')po=waitChips(u);else if(u.w==='more')po=moreHtml(v,u);}
  if(u.err)po='<div class="p23sm er">'+E(u.err)+'</div>'+po;
  if(po)h+='<div class="p23po">'+po+'</div>';
  if(dirty(u,v))h+=foot(cap(L('not saved yet')),{go:'P33.save()',off:u.busy||!!u.err});
  return '<div class="p23pn p33pn" data-for="'+E(v.id)+'" onclick="event.stopPropagation()">'+h+'</div>';}
function histTxt(x){const mn=x.m?String(((D.emps||[]).find(e=>e&&e.id===x.m)||{}).name||'').split(' ')[0]:'';const dc=(x.d?fmtD0(x.d):'')+(crewNm(x.c)?' · '+crewNm(x.c):'')+(mn?' · '+mn:'');switch(x.a){
  case 'add':return L('Added');case 'sched':return L('Put on a day:')+' '+dc;case 'off':return L('Taken off:')+' '+dc+(whyL(x.w)?' · '+whyL(x.w):'');
  case 'hold':return L('Waiting on the customer, check back')+' '+fmtD0(x.d);case 'ready':return L('The customer is ready');case 'notyet':return L('Not ready yet, check back')+' '+fmtD0(x.d);
  case 'move':return L('Moved to')+' '+dc;case 'edit':return L('Changed');case 'again':return L('Back on the schedule:')+' '+dc;case 'job':return L('Job created');case 'close':return L('Closed');case 'there':return L('A crew got there:')+' '+dc;
  case 'want':return x.d?L('Wanted for')+' '+fmtD0(x.d):cap(L('no day yet'));case 'auto':return L('Not done that day (automatic)')+(dc?' · '+dc:'');default:return String(x.a||'');}}
function addRes(q){if(q.length<2)return '';const r=findSites(q);
  return r.map(s=>{const p=String(s.name||'').split(',');return '<div class="p23jp" '+act("P33.pick('"+J(s.id)+"')")+'>'+E(p[0].trim())+(p.length>1?'<span>'+E(p[1].trim())+'</span>':'')+'</div>';}).join('')
   +'<div class="p23jp p33nc" style="color:#3b82f6" '+act('P33.pickNew()')+'>＋ '+E(L('New customer'))+' “'+E(q)+'”</div>';}
function addHtml(){
  if(U&&U.isNew){const v=U.nv;const n=v.site?nm(v):{a:v.name,b:L('New customer')};
    return '<div class="p23jr nw sel" data-id="new"><span class="a"><b>'+E(n.a)+'</b><i>'+E(n.b)+'</i></span><span class="s">'+E(L('New'))+'</span></div>'+panel(v,'new')+'<div class="p23ja" id="p33add" '+act('P33.add()')+'><u>＋</u> '+E(L('Add'))+'</div>';}
  if(ADDQ)return '<div class="p23jq" onclick="event.stopPropagation()"><input id="p33aq" placeholder="'+E(L('Search a job, or type a name…'))+'" autocomplete="off" value="'+E(ADDQ.q||'')+'" oninput="P33.aq(this.value)"><div id="p33al">'+addRes((ADDQ.q||'').trim())+'</div></div>';
  return '<div class="p23ja" id="p33add" '+act('P33.add()')+'><u>＋</u> '+E(L('Add'))+'</div>';}
function boxHtml(){const c=counts();const g=groups();const show=OPEN||CLOSING;const num=(n,t,red)=>'<span class="'+(n?(red?'r':''):'z')+'"><b>'+n+'</b>'+E(L(t))+'</span>';
  let h='<div class="p33hd" role="button" aria-expanded="'+(OPEN?'true':'false')+'" onclick="P33.toggle()"><span class="p33tl">'+ic(IC.tile,21)+'</span><span class="p33tt"><b>'+E(L('Dispatcher'))+'</b><i>'+E(L('Jobs waiting for a day'))+'</i></span><span class="p33cv">'+ic(IC.chev,17)+'</span></div>'
   +'<div class="p33nm" onclick="P33.toggle()">'+num(c.n,c.n===1?'needs a day':'need a day')+num(c.due,'check back',1)+num(c.old,'over a week',1)+'</div>';
  if(show){const all=g.due.map(v=>rowHtml(v,'due')).concat(g.ready.map(v=>rowHtml(v,v.back?'off':'ready')));
    let rows=all.length?all.join(''):((U&&U.isNew)||ADDQ?'':'<div class="p33none">'+E(L('Nothing is waiting for a day.'))+'</div>');
    rows+=addHtml();
    if(g.later.length){rows+='<div class="p33lt'+(LATER?' on':'')+'" id="p33lt" role="button" aria-expanded="'+(LATER?'true':'false')+'" '+act('P33.later()')+'>'+g.later.length+' '+E(L('coming later'))+ic(IC.chev,12)+'</div>';
      if(LATER)rows+=g.later.map(v=>rowHtml(v,stOf(v))).join('');}
    h+='<div class="p33bd" id="p33bd"><div class="p23jl">'+rows+'</div></div>';}
  return h;}
/* ───────── the ✕ on a job in a crew: two words, under the job ───────── */
function offHtml(){const o=OFF;const keep=o.ch==='keep';const nmS=short(sName(o.site));
  let h='<div class="p23sm">'+E(L('Take it off')+' '+fmtDrel(o.k))+'</div>';
  if(o.ong)h+='<div class="p23sm">'+E(nmS+' '+L('is on every workday for this crew. Only')+' '+fmtDrel(o.k)+' '+L('comes off. The other days stay.'))+'</div>';
  h+=words([[L('Keep in Dispatcher'),"P33.off('ch','keep')",keep],[L('Remove'),"P33.off('ch','gone')",!keep]],'P33.offX()');
  if(keep)h+='<div class="p23po">'+chips(WHYS.map(w=>[L(w[1]),"P33.off('why','"+w[0]+"')",o.why===w[0]]))+'</div>';
  h+=foot(L(keep?'Goes to the Dispatcher':'Removed for good')+' · '+L('not saved yet'),{go:'P33.offGo()',id:'p33ok',off:o.busy});
  return h;}
function placeOff(){const o=OFF;if(!o)return true;if(selK()!==o.k)return false;const old=$('p33off');if(old)old.remove();let anchor=null,hide=null;
  try{if(o.idx!=null){const rows=document.querySelectorAll('#todayBoard .p23card.p26ed .p26pc');anchor=rows[o.idx]||null;if(anchor&&anchor.nextElementSibling&&anchor.nextElementSibling.classList.contains('p23t'))anchor=anchor.nextElementSibling;}
    else{const card=document.querySelector('#todayBoard .p23card[data-crew="'+o.cid+'"]');
      if(card){const rows=[...card.querySelectorAll('.p23jr')];anchor=rows.find(r=>String(r.getAttribute('onclick')||'').indexOf('|'+o.ref+"'")>=0)||rows.find(r=>{const b=r.querySelector('.a b');return b&&b.textContent.trim()===short(sName(o.site));})||null;
        if(anchor&&anchor.nextElementSibling&&anchor.nextElementSibling.classList.contains('p23pn')&&!anchor.nextElementSibling.classList.contains('p33pn'))hide=anchor.nextElementSibling;}}}catch(e){anchor=null;}
  if(!anchor)return false;
  const d=document.createElement('div');d.id='p33off';d.className='p23pn p33pn p33off';d.onclick=e=>e.stopPropagation();d.innerHTML=offHtml();
  if(hide)hide.classList.add('p33hide');(hide||anchor).insertAdjacentElement('afterend',d);return true;}
/* ───────── 10 PM: today's jobs nobody punched at go into the Dispatcher (they show from the next working day) ───────── */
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
      const v={id:id,site:site,name:'',addr:'',kind:lk?(lk.kind||''):'',what:lk?(lk.what||''):(a.note||''),dur:lk?(lk.dur||''):'',st:'open',want:nk,wantCrew:'',chk:'',back:true,auto:true,fromDay:k,fromCrew:c.id,why:'',sDay:'',sCrew:'',by:'',ts:ts,upd:ts,updBy:''};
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
  if(U&&!U.isNew){const st=stOf(get(U.id));if(!st||((st==='lwait'||st==='lwant')&&!LATER))U=null;else if(U.ask&&st!=='due')U=null;}   // a day change: the open line stays only while it is still on the screen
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
  OFF=Object.assign({ch:'keep',why:'',ong:ong,fresh:true,busy:false},o);U=null;ADDQ=null;again();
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
  v.back=true;v.auto=false;v.fromDay=k;v.fromCrew=cid;v.why=why||'';v.offAt=Date.now();v.sDay='';v.sCrew='';v.want=k;v.wantCrew='';   // it comes back wanted for the day it came off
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
const repaint=()=>{if(!can())return;try{CACHE=null;paint();}catch(e){console.warn('p33',e);}};
const focusLater=id=>setTimeout(()=>{const i=$(id);if(i)try{i.focus({preventScroll:false});}catch(e){}},40);
const seePanel=()=>setTimeout(()=>seeIt(document.querySelector('#p33box .p33pn')),50);
const openU=(v,st)=>{const d0=(v.want&&v.want>=todayK())?v.want:'';const c0=(v.st==='hold'&&st!=='due')?(v.chk||''):'';
  return {id:v.id,w:'',sub:'',ask:st==='due',yes:false,rm:false,day:d0,day0:d0,crew:'',chk:c0,chk0:c0,kind:v.kind||'',what:v.what||'',dur:v.dur||'',addr:v.addr||'',err:'',busy:false};};
const newU=(site,name)=>{const nv={id:'new',site:site||'',name:site?'':(name||''),addr:'',kind:'',what:'',dur:'',st:'open',want:'',wantCrew:'',chk:'',by:M().id||'',ts:Date.now()};
  /* added while the schedule shows a later day → wanted for that day (it can still be changed under Day) */
  let d0='';try{const V=VK();if(V>todayK()&&!dayErr(V))d0=V;}catch(e){}
  return {id:'new',isNew:true,nv:nv,w:'more',sub:'',ask:false,yes:false,rm:false,day:d0,day0:'',crew:'',chk:'',chk0:'',kind:'svc',what:'',dur:'',addr:'',err:'',busy:false};};
const dayErr=k=>!k?'':k<todayK()?L('That day has passed.'):(dayOff(k)||wd(k)===6)?L('That day is a day off.'):'';
const P33=window.P33={
  toggle:()=>{if(!can())return;if(OPEN){OPEN=false;CLOSING=true;remember();U=null;ADDQ=null;const bx=$('p33box');if(bx){bx.classList.remove('open');bx.querySelector('.p33hd').setAttribute('aria-expanded','false');}animate(false);setTimeout(()=>{CLOSING=false;repaint();},240);}
    else{OPEN=true;CLOSING=false;remember();repaint();animate(true);}},
  later:()=>{if(!can())return;LATER=!LATER;if(!LATER&&U&&!U.isNew){const st=stOf(get(U.id));if(st==='lwait'||st==='lwant')U=null;}repaint();if(LATER)setTimeout(()=>seeIt($('p33lt')),50);},
  add:()=>{if(!can())return;if(!OPEN){OPEN=true;remember();}U=null;ADDQ=ADDQ?null:{q:''};repaint();if(ADDQ){focusLater('p33aq');setTimeout(()=>seeIt($('p33aq')),60);}},
  aq:v=>{if(!ADDQ)return;ADDQ.q=v||'';const r=$('p33al');if(r)r.innerHTML=addRes(ADDQ.q.trim());},
  pick:id=>{if(!ADDQ)return;ADDQ=null;U=newU(id,'');repaint();focusLater('p33what');seePanel();},
  pickNew:()=>{if(!ADDQ)return;const q=(ADDQ.q||'').trim();if(q.length<2)return;ADDQ=null;U=newU('',q);repaint();focusLater('p33what');seePanel();},
  addX:()=>{ADDQ=null;if(U&&U.isNew)U=null;repaint();},
  tap:id=>{const v=get(id);if(!v||!can())return;ADDQ=null;if(U&&U.id===id){U=null;repaint();return;}CACHE=null;U=openU(v,stOf(v));repaint();seePanel();},
  go:m=>{const u=U;if(!u)return;const v=u.isNew?u.nv:get(u.id);if(!v)return;CACHE=null;u.sub='';
    if(m==='rm'){if(u.isNew){U=null;repaint();return;}u.rm=true;}
    else if(m==='back'){u.rm=false;}
    else if(m==='yes'){if(u.w==='yes'){u.w='';u.yes=false;u.crew='';}else{u.w='yes';u.yes=true;u.chk='';}}
    else if(m==='notyet'){if(u.w==='notyet'){u.w='';}else{u.w='notyet';u.yes=false;u.crew='';}}
    else{u.w=u.w===m?'':m;}
    repaint();seePanel();},
  day:(k,picked)=>{const u=U;if(!u)return;u.day=(u.day===k&&!picked)?'':k;u.chk='';u.err=dayErr(u.day);repaint();seePanel();},
  crew:cid=>{const u=U;if(!u)return;u.crew=u.crew===cid?'':cid;u.chk='';if(u.crew&&!u.day)u.err=dayErr(VK());else u.err=dayErr(u.day);repaint();seePanel();},
  chk:(k,picked)=>{const u=U;if(!u)return;u.chk=(u.chk===k&&!picked)?'':k;if(u.chk){u.day='';u.crew='';u.yes=false;u.err='';}repaint();seePanel();},
  sub:s=>{const u=U;if(!u)return;u.sub=u.sub===s?'':s;repaint();seePanel();},
  ed:(k,val)=>{const u=U;if(!u)return;u[k]=(u[k]===val&&k==='dur')?'':val;if(!u.isNew)u.sub='';repaint();},
  txt:(k,val)=>{const u=U;if(!u)return;const v=u.isNew?u.nv:get(u.id);const was=v?dirty(u,v):false;u[k]=val;if(v&&dirty(u,v)!==was)repaint();},
  save:async()=>{const u=U;if(!u||u.busy||u.err||!can())return;let v=u.isNew?u.nv:get(u.id);if(!v){U=null;repaint();return;}if(!dirty(u,v))return;
    if(u.isNew&&!v.site&&!v.name)return;
    u.busy=true;const b=$('p33sv');if(b)b.classList.add('off');const V=VK();
    const what=(u.what||'').trim(),addr=(u.addr||'').trim();
    const ch=(v.kind||'')!==(u.kind||'')||(v.what||'')!==what||(v.dur||'')!==(u.dur||'')||(!v.site&&(v.addr||'')!==addr);
    v.kind=u.kind||'';v.what=what;v.dur=u.dur||'';if(!v.site)v.addr=addr;
    if(u.isNew){v.id=newId();v.ts=Date.now();v.by=M().id||'';hist(v,'add',{});A().push(v);}else if(ch)hist(v,'edit',{});
    if(u.chk){if(!(v.st==='hold'&&v.chk===u.chk)){const first=v.st!=='hold';v.st='hold';v.chk=u.chk;v.want='';v.wantCrew='';v.sDay='';v.sCrew='';hist(v,first?'hold':'notyet',{d:u.chk});}
      touch(v);U=null;tell(L('Waiting on the customer · check back')+' '+fmtD(v.chk));again();return;}
    if(v.st==='hold'&&(u.yes||u.crew||u.day!==u.day0||u.chk!==u.chk0)){v.st='open';v.chk='';hist(v,'ready',{});}
    if(u.crew){const day=u.day||V;touch(v);U=null;await schedule(v,day,u.crew);return;}
    if(u.day!==u.day0){v.want=u.day;v.wantCrew='';if(v.st==='sched'){v.st='open';v.sDay='';v.sCrew='';}hist(v,'want',{d:u.day});}
    touch(v);U=null;tell(u.isNew?L('Added to the Dispatcher'):L('Saved'));again();},
  gone:id=>{const v=get(id);if(!v||!can())return;v.st='closed';hist(v,'close',{});touch(v);U=null;tell(L('Removed'));again();},
  off:(k,val)=>{if(!OFF||OFF.busy)return;OFF[k]=(k==='why'&&OFF.why===val)?'':val;const e=$('p33off');if(e)e.innerHTML=offHtml();},
  offGo:()=>offGo(),
  offX:()=>{OFF=null;again();},
  auto:f=>{const n=autoRun(f!==false);if(n)again();return n;},
  counts:V=>{CACHE=null;return counts(V);},stOf:(id,V)=>{CACHE=null;return stOf(get(id),V);},state:()=>({open:OPEN,u:U,add:ADDQ,off:OFF,later:LATER,v:VK()}),schedule:(id,k,cid)=>schedule(get(id),k,cid)
};
/* ───────── start ───────── */
hookP26();
const _rs=renderSched;
renderSched=function(){let keep=null;try{const ae=document.activeElement;const bx=$('p33box');if(ae&&ae.id&&/^p33/.test(ae.id)&&bx&&bx.contains(ae)){keep={id:ae.id};try{keep.s0=ae.selectionStart;keep.s1=ae.selectionEnd;}catch(e){}}}catch(e){}
  const r=_rs.apply(this,arguments);try{hookP26();after(keep);}catch(e){console.warn('p33',e);}return r;};
try{window.renderSched=renderSched;}catch(e){}
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(OFF){OFF=null;again();}else if(U||ADDQ){U=null;ADDQ=null;repaint();}});
try{if(typeof curPage==='function'&&curPage()==='sched')after();}catch(e){}
})();
