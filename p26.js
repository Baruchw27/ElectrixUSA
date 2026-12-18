/* Baruch 11/26: job search never offers a merged-away copy or a job whose Trello card is gone (crew 4 was booked on the old 379 Anderson).
   p26 — Booking made simple, on the card itself (Baruch 11/22, the 10 pictures he OK'd).
   The Schedule page looks the same. What changes:
   • ⋯ on a crew = Edit · Add another job · Copy (Send to another job / Split the crew / Change job are gone from it).
   • Edit: the card gets a blue outline and "Done". Tap the job → another job (This day · This week · Every workday, one tap saves);
     tap the hours → Start / Go home at; tap a man → move just him (or back to his crew); ✕ next to a job takes it off.
   • Add another job: pick the job, tap which men go there, Save.
   • Swipe left = Stay late (as before). Swipe right = Send to a different job (the Send screen: when / until).
   Every save writes the whole day (same records as before), so nothing piles up; the same job back to back is one piece;
   "Every workday" = Monday–Friday. Undo for 10 seconds works as before. */
(function(){
if(typeof D==='undefined'||!window.P23||!window.P21||window.P26)return;
const L26={'Add a job':'Agregar un trabajo','It goes on the list after the last job — no time to pick':'Va en la lista después del último trabajo — sin escoger hora','That is already the last job on the list':'Ese ya es el último trabajo de la lista','Edit':'Editar','Add another job':'Agregar otro trabajo','Copy':'Copiar','Done':'Listo','This day':'Este día','This week':'Esta semana','Every workday':'Cada día de trabajo','Today stays. From tomorrow on, this crew has no job of its own':'Hoy queda. Desde mañana esta cuadrilla no tiene trabajo propio',
 'Search jobs…':'Buscar trabajos…',"This crew's recent jobs":'Trabajos recientes de esta cuadrilla','Active jobs':'Trabajos activos','No jobs found':'No se encontraron trabajos',
 'Start':'Empieza','Until must be later than the start':'Hasta debe ser después del inicio','The job could not be added.':'No se pudo agregar el trabajo.','Go home at':'Se van a casa a las','Save':'Guardar','Cancel':'Cancelar','Who goes there?':'¿Quién va allí?','Pick at least one man':'Elija por lo menos un hombre',
 'Back to his crew':'Volver con su cuadrilla','All day':'Todo el día','From now':'Desde ahora','From a time':'Desde una hora','Move':'Mover','Take this job off?':'¿Quitar este trabajo?',
 'Take off':'Quitar','Saved':'Guardado','tap the job, the hours or a man on the card':'toque el trabajo, las horas o un hombre en la tarjeta','pick the job, then which men go there':'elija el trabajo y luego qué hombres van',
 "this crew's day to other days":'el día de esta cuadrilla a otros días','Send to another job':'Mandar a otro trabajo','Stay late':'Quedarse tarde','Send home':'Mandar a casa','Send':'Mandar',
 'Not saved':'No se guardó','Someone else changed this day first. Open it again and try once more.':'Otra persona cambió este día primero. Ábralo otra vez e intente de nuevo.',
 'The server did not accept this change.':'El servidor no aceptó este cambio.','Saved on this phone — it will be sent automatically':'Guardado en este teléfono — se mandará automáticamente',
 '"Every workday" needs one job all day':'"Cada día de trabajo" necesita un solo trabajo todo el día','No job of its own':'Sin trabajo propio','Monday–Friday':'lunes a viernes','Back':'Atrás','Book':'Reservar','the men go back to the crew':'los hombres vuelven a la cuadrilla','the app sees if it is a new job, a change, or an added job':'la app ve si es un trabajo nuevo, un cambio o un trabajo añadido','This day is a day off.':'Este día es día libre.','Until done':'Hasta terminar','Back to first job':'Volver al primer trabajo','Stay until I move them':'Quedarse hasta que yo los mueva','Done':'Terminado','Done, back to':'Terminado, volver a','open until done':'abierto hasta terminar','No':'No','Tap the job to save':'Toque el trabajo para guardar','They stay there until you or they mark it done':'Se quedan allí hasta que usted o ellos lo marquen como terminado','Stay late (optional)':'Quedarse tarde (opcional)','optional':'opcional','Done, send somewhere else':'Terminado, mandar a otro trabajo','Close':'Cerrar','This job repeats every workday':'Este trabajo se repite cada día de trabajo','The days before stay as they were':'Los días anteriores quedan como estaban','Stop it from this day on':'Detenerlo desde este día','Stop':'Detener','every workday':'cada día de trabajo','on, this crew has no job of its own':'en adelante, esta cuadrilla no tiene trabajo propio','Stop it':'Detenerlo','Pick the job':'Elija el trabajo','Tap a job, then confirm':'Toque un trabajo y confirme','Change':'Cambiar','Back to first job at':'Vuelven al primer trabajo a las','every crew':'todas las cuadrillas','Cancel':'Cancelar','Booking':'Reservando','Changing':'Cambiando','replaces':'reemplaza','New job from':'Trabajo nuevo desde','until then':'hasta entonces','has no job':'no tiene trabajo','Who?':'¿Quién?','From':'Desde','Until':'Hasta','How long?':'¿Cuánto tiempo?','Start of day':'Inicio del día','Now':'Ahora','A time':'Una hora','Rest of the day':'El resto del día','Whole crew':'Toda la cuadrilla','Pick people':'Elegir personas','Note (optional)':'Nota (opcional)','Book or change a job':'Reservar o cambiar un trabajo','Pick a later time':'Elija una hora más tarde','Pick at least one man':'Elija por lo menos un hombre','men':'hombres'};
Object.assign(L26,{'%1 is after the end of the day (%2).':'%1 es después del fin del día (%2).','%1 is more than 3 hours before the day starts (%2).':'%1 es más de 3 horas antes de que empiece el día (%2).','%1 is in the evening and the day has not started yet (it starts at %2). Did you mean the morning?':'%1 es de la tarde y el día todavía no empezó (empieza a las %2). ¿Quiso decir la mañana?','Use %1':'Usar %1'});
const T=s=>{try{return (lang()==='es'&&L26[s])||t(s);}catch(e){return s;}};const E=s=>esc(s==null?'':String(s));
const DAY_START=480,DAY_END=1140,FRI_END=795,MONFRI=[1,2,3,4,5];
const isFri=k=>new Date(k+'T12:00').getDay()===5;const endOf=k=>isFri(k)?FRI_END:DAY_END;
const addD=(k,n)=>{const d=new Date(k+'T12:00');d.setDate(d.getDate()+n);return dkey(d);};
const todayK=()=>dkey(new Date());const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes();};
// Baruch 12/2: the schedule is often set after midnight for the day that just began. A job stamped "now" at 12:41 AM made the
// crew's day start at 12:41 AM. Before 5:00 AM "now" for a job is the start of the workday.
const stampMin=()=>{const n=nowMin();return n<300?DAY_START:n;};
const fmtDay=k=>new Date(k+'T12:00').toLocaleDateString(LOC(),{weekday:'short',month:'short',day:'numeric'});
const real=L=>(L||[]).filter(a=>a&&a.site&&a.start!=null);
const men=cid=>(D.emps||[]).filter(e=>e.crew===cid&&!e.inactive&&e.active!==false);
const crewName=cid=>{const c=D.crews.find(x=>x.id===cid);return c?c.name:nameOf(cid);};
const clean=a=>{const o={id:a.id&&a.id!=='ong'?a.id:newAsgId(),site:a.site,start:a.start,end:a.end==null?null:a.end,note:a.note||''};if(a.remind)o.remind=true;if(a.stay===true||a.stay===false)o.stay=a.stay;if(a.home)o.home=true;if(a.open)o.open=true;if(a.ret)o.ret=a.ret;if(a.seq)o.seq=true;if(a.after)o.after=a.after;if(a.timed)o.timed=true;if(a.own)o.own=true;if(a.until&&o.end!=null)o.until=true;if(a.with)o.with=a.with;if(a.noteTr&&o.note){o.noteTr=a.noteTr;o.noteLang=a.noteLang||'';}return o;};
// one clean day: in time order, each job ends where the next starts, only the last can be "go home", the same job back to back = one
function tidy(L,k){let W0=real(L).map(a=>Object.assign({},a)).sort((a,b)=>a.start-b.start);
  // first: the same job twice at overlapping times = one job (8–7 and 8–5 → 8–7)
  let W=[];W0.forEach(a=>{const p=W.find(x=>x.site===a.site&&a.start<=(x.end==null?1e9:x.end)&&x.start<=(a.end==null?1e9:a.end));
    if(p){p.start=Math.min(p.start,a.start);p.end=(p.end==null||a.end==null)?null:Math.max(p.end,a.end);if(a.home)p.home=true;if(a.note&&!p.note)p.note=a.note;}else W.push(a);});
  // Baruch 12/2: two jobs on the same minute (a job given "From 9:00" beside a job whose hidden order number was 9:00) —
  // the one with the set time keeps it, the other follows. It used to be dropped as a job of no length.
  W.sort((a,b)=>(a.start-b.start)||((a.timed?0:1)-(b.timed?0:1)));for(let i=1;i<W.length;i++){if(W[i].start<=W[i-1].start&&!W[i].timed)W[i].start=W[i-1].start+5;}
  for(let i=0;i<W.length-1;i++){if(W[i].end==null||W[i].end>W[i+1].start){W[i].end=W[i+1].start;delete W[i].until;}delete W[i].home;}
  W=W.filter(a=>(a.end==null?endOf(k):a.end)>a.start);const out=[];
  W.forEach(a=>{const p=out[out.length-1];if(p&&p.site===a.site&&p.end!=null&&a.start<=p.end){p.end=a.end==null?null:Math.max(p.end,a.end);if(a.home)p.home=true;if(a.note&&!p.note)p.note=a.note;return;}out.push(a);});
  return out;}
const stamp=key=>({rev:rowRev(key)+1,by:me().id,at:Date.now()});
// the whole day as ONE list (empty = no job that day, even if an ongoing job repeats)
// Baruch 12/3: an EMPTY day is written "no ongoing job this day" (cancel:['ONG']) only when the user took the ongoing job's own row off (OFFONG);
// otherwise (a one-day job added and taken off again, or no ongoing job at all) it is an empty patch, so the ongoing job is not hidden
let OFFONG=false;
function dayRow(key,L,k){const W=tidy(L,k).map(clean);if(!W.length){const off=OFFONG;OFFONG=false;let r0=null;try{r0=ruleOn(key.slice(0,key.lastIndexOf('|')),k);}catch(e){}
  return Object.assign({assignments:[],cancel:(off&&r0)?['ONG']:[],replace:{},patch:true},stamp(key));}
  OFFONG=false;
  return Object.assign({site:W[0].site,time:fMin(W[0].start),assignments:W,note:W.map(a=>a.note).filter(Boolean).join('\n')},stamp(key));}
function loanRow(emp,key,L,k){return Object.assign({emp,assignments:tidy(L,k).map(clean)},stamp(key));}
const lateIds=cid=>{const t0=new Date().toDateString();const last={};(D.goHomeLog||[]).filter(x=>x&&new Date(x.ts).toDateString()===t0).sort((a,b)=>a.ts-b.ts).forEach(x=>{last[x.who]=x;});return men(cid).map(e=>e.id).filter(id=>last[id]&&last[id].kind==='late');};
const boardK=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+(typeof boardDay==='number'?boardDay:0));return dkey(d);};
const crewDay=(cid,k)=>tidy(effectiveAsgs(cid,k),k);
let BATCH=null;   // while a new job is being put together, every step only changes the page; one save at the end
// Baruch 12/3: a crew day that ends up as an EMPTY patch (no jobs, nothing cancelled or replaced) is no record at all — so the ongoing job shows
// again on the client AND on the server (the server reads any 'patch' day record as "no job")
function pruneEmpty(keys){(keys||[]).forEach(k=>{const r=D.sched[k];if(r&&r.patch&&!(r.cancel&&r.cancel.length)&&!Object.keys(r.replace||{}).length&&!(Array.isArray(r.assignments)&&r.assignments.length)&&k.indexOf('ONG:')!==0&&k.indexOf('L:')!==0)delete D.sched[k];});}
async function put(keys,apply,ok){apply();pruneEmpty(keys);if(BATCH){keys.forEach(x=>BATCH.add(x));return true;}save();let res;
  try{res=window.EX_saveNow?await EX_saveNow({keys:keys.map(k=>['sched',k]),waitMs:15000}):{ok:true};}catch(e){res={error:String(e&&e.message||e)};}
  try{renderSched();}catch(e){}
  if(res&&res.ok){toast(ok,'green');return true;}
  if(res&&res.rejected&&res.rejected.length){const stale=res.rejected.some(x=>x.stale);if(stale&&window.EX_catchUp){try{await EX_catchUp();}catch(e){}}
    ask(T('Not saved'),'<div style="font-size:14px;line-height:1.45">'+E(stale?T('Someone else changed this day first. Open it again and try once more.'):T('The server did not accept this change.'))+'</div>',null,'OK');return false;}
  toast(T('Saved on this phone — it will be sent automatically'),'blue');return true;}

// ───────── the small screens (same look as the other schedule screens) ─────────
function css(){if(document.getElementById('p26css'))return;const base=(document.getElementById('p21css')||{}).textContent||'';const st=document.createElement('style');st.id='p26css';
  st.textContent=base.replace(/#p21Body/g,'#p26Body')
   +'.p26ov{position:fixed;inset:0;z-index:260;background:rgba(0,0,0,.38);display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;pointer-events:none;transition:opacity .18s}.p26ov.on{opacity:1;pointer-events:auto}.p26sh{position:relative;width:100%;max-width:480px;max-height:80vh;display:flex;flex-direction:column;background:#fff;border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.22);transform:scale(.96);transition:transform .16s}.p26ov.on .p26sh{transform:none}html[data-theme=dark] .p26sh{background:#1c1c1e;color:#f2f2f7}.p26grab{height:6px}.p26cl{position:absolute;right:12px;top:10px;width:32px;height:32px;border-radius:50%;border:0;background:var(--g1);color:var(--g5);font-size:15px;cursor:pointer;z-index:2}.p26bd{overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 16px 22px}.p26bd h2{padding-right:40px}html.p26lock,html.p26lock body{overflow:hidden}.p26bd #p26askmd{border-radius:0!important;max-height:none!important;background:transparent!important;padding:8px 0 0!important;box-shadow:none!important;height:auto!important}.p26bd #askTitle{padding-right:40px;font-size:18px!important}.p26bd #p26askmd div:has(>#askOk){flex-direction:column!important}.p26bd #p26askmd div:has(>#askOk)>button{width:100%!important;flex:none!important;margin:0!important}.p26half{border-top:1px solid var(--g2);margin-top:12px;padding-top:12px}.p23card.p26ed{box-shadow:inset 0 0 0 2px #4f7cff}.p26tp{cursor:pointer;border-bottom:2px dotted #4f7cff}.p26x{color:#c0392b;margin-left:8px;cursor:pointer;font-weight:700;font-size:15px;padding:0 4px}'
   +'.p26done{background:none;border:0;color:#4f7cff;font-weight:700;font-size:15px;cursor:pointer;padding:4px 2px}.p26av{cursor:pointer;box-shadow:0 0 0 2px #4f7cff!important}'
   +'.p26pc{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-top:6px}.p26pc .ad{font-size:16px}.p26pc .hr{white-space:nowrap;color:var(--g4);font-size:13.5px}'
   +'.p26mv{margin-top:8px;font-size:13.5px}.p26snd{position:absolute;left:0;top:0;bottom:0;width:104px;color:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-weight:700;font-size:13px;background:#4f7cff}'
   +'.p23c.p26r{background:#4f7cff}.p23c.p26r .p26snd{display:flex}.p23c.p26r .act{display:none}'
   +'#p26Body .p26seg{display:flex;background:var(--g1);border-radius:9px;padding:3px;margin:8px 0 4px}#p26Body .p26seg button{flex:1;border:0;background:none;padding:7px 2px;border-radius:7px;font-size:13px;color:var(--g4);cursor:pointer}'
   +'#p26Body .p26seg button.on{background:var(--g0,#fff);color:var(--g5);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.08)}html[data-theme=dark] #p26Body .p26seg button.on{background:var(--g3)}'
   +'#p26Body .p26rw{display:flex;justify-content:space-between;align-items:center;padding:10px 2px;border-top:1px solid var(--g2);font-size:15px}#p26Body .p26rw:first-of-type{border-top:0}'
   +'#p26Body .p26one .stat{display:block;padding:10px 14px;border-radius:12px;margin:10px 0 8px;font-size:14.5px;font-weight:600;color:#1f2937;line-height:1.35}html[data-theme=dark] #p26Body .p26one .stat{color:#111}'
   +'#p26Body .p26one .sec{background:var(--g1);border-radius:16px;padding:12px 12px 12px;margin:10px 0}#p26Body .p26one .sec .p21g{margin:0 2px 6px;font-size:12px;letter-spacing:.03em;text-transform:none;font-weight:600}'
   +'#p26Body .p26one .p26seg{background:var(--g0,#fff);border:1px solid var(--g2);border-radius:12px;padding:3px;margin:0 0 6px}#p26Body .p26one .p26seg:last-child{margin-bottom:0}#p26Body .p26one .p26seg button{padding:11px 2px;font-size:14px;border-radius:9px}'
   +'#p26Body .p26one .p26seg button.on{background:#2f6fde;color:#fff;box-shadow:none}html[data-theme=dark] #p26Body .p26one .p26seg button.on{background:#f2f2f7;color:#111}'
   +'#p26Body .p26one .hint{text-transform:none;letter-spacing:0;font-weight:400;font-size:13px;color:var(--g4);margin:6px 3px 0;line-height:1.35}#p26Body .p26one textarea{border:1px solid var(--g2);border-radius:12px;padding:10px 12px;font-size:15px;background:var(--g0,#fff);color:inherit;resize:none}'
   +'#p26Body .p26one input[type=time]{border:1px solid var(--g2);border-radius:12px;padding:9px 12px;font-size:16px;background:var(--g0,#fff);color:inherit;width:100%}'
   +'#p26Body .p26one .p21j{padding:14px 12px;border-radius:12px;font-size:15.5px}'
   +'#p26Body .p26stop{width:100%;border:1px solid #e3b4af;background:#fdeceb;color:#b4382c;border-radius:12px;padding:12px;font-size:15px;font-weight:600;cursor:pointer}html[data-theme=dark] #p26Body .p26stop{background:#3a1f1d;color:#ff9a90;border-color:#5a2c28}'
   +'#p26Body input[type=time]{box-sizing:border-box;max-width:100%;min-width:0;-webkit-appearance:none;appearance:none;height:46px;line-height:46px}#p26Body .p26rw input[type=time]{width:58%;flex:0 0 auto}#p26Body .p26one input[type=time]{display:block;width:100%}'
   +'#p26Body .p26one .p21j.sel{background:#e3edff;border-radius:12px;font-weight:600}html[data-theme=dark] #p26Body .p26one .p21j.sel{background:#2a3350}'
   +'#p26Body .p26bar{position:sticky;bottom:0;background:var(--card,#fff);padding:10px 0 4px;margin-top:10px;border-top:1px solid var(--g2)}html[data-theme=dark] #p26Body .p26bar{background:#1c1c1e}#p26Body .p26bar .sum{font-size:14px;margin:0 2px 8px;line-height:1.35}'
   +'#p26Body .p26go{display:block;width:100%;border:0;border-radius:12px;background:#1c1c1e;color:#fff;padding:14px;font-size:16px;font-weight:600;cursor:pointer;margin-bottom:6px}html[data-theme=dark] #p26Body .p26go{background:#f2f2f7;color:#111}#p26Body .p26cx{display:block;width:100%;border:1px solid var(--g2);background:none;color:inherit;border-radius:12px;padding:12px;font-size:15px;cursor:pointer}'
   +'#p26Body .p26one .p26seg.p4{flex-wrap:wrap}#p26Body .p26one .p26seg.p4 button{flex:1 1 44%}#p26Body .p26one input[type=time]{margin:0!important;width:100%!important;box-sizing:border-box!important}#p26Body .p26one .sec>div[style*="margin:8px"]{margin:8px 0 0!important;padding:0!important}'
   +'#p26Body .p26back{width:100%;text-align:left;background:none;border:1px solid var(--g2);border-radius:12px;padding:10px 12px;font-size:15px;font-weight:600;color:#4f7cff;margin:6px 0;cursor:pointer}';
  document.head.appendChild(st);}
// Baruch 11/22: a box in the middle of the page (he likes it better than from the bottom) — ✕ to close, tap outside to close — instead of a full page with "‹ Back"
function shell(){let o=document.getElementById('p26ov');if(o)return o;css();o=document.createElement('div');o.id='p26ov';o.className='p26ov';
  o.innerHTML='<div class="p26sh" onclick="event.stopPropagation()"><div class="p26grab"></div><button type="button" class="p26cl" aria-label="Close" onclick="P26.close()">✕</button><div class="p26bd"><div id="p26Body"></div></div></div>';
  o.addEventListener('click',()=>P26.close());document.body.appendChild(o);return o;}
function openShell(which){const o=shell();const bd=o.querySelector('.p26bd');if(which!=='ask')askBack();
  if(which==='p21'){const pb=document.getElementById('p21Body');if(pb&&pb.parentElement!==bd)bd.appendChild(pb);}
  if(which==='ask'){const m=document.getElementById('m-ask');const md=m&&(m.querySelector('.md')||document.getElementById('p26askmd'));if(md){md.id='p26askmd';if(md.parentElement!==bd)bd.appendChild(md);}if(m)m.classList.add('hid');}
  const want=which==='p21'?'p21Body':which==='ask'?'p26askmd':'p26Body';[...bd.children].forEach(c=>{c.style.display=c.id===want?'':'none';});
  o.classList.add('on');document.documentElement.classList.add('p26lock');bd.scrollTop=0;}
function closeShell(){const o=document.getElementById('p26ov');if(o)o.classList.remove('on');document.documentElement.classList.remove('p26lock');askBack();}
// the app's small question box goes back where it lives, so every other page keeps using it as before
function askBack(){const md=document.getElementById('p26askmd');const m=document.getElementById('m-ask');if(md&&m&&md.parentElement!==m){md.removeAttribute('id');m.appendChild(md);m.classList.add('hid');}}
// the Send screen (P21) opens in the same panel
const _show=window.show,_hide=window.hide;
// Baruch 11/22: on the Schedule, every box (⋯ menu, Stay late?, Take this job off?, Copy, Days off) opens in the same slide-up panel
show=function(id){if(id==='m-ask'&&typeof curPage==='function'&&curPage()==='sched'){openShell('ask');return;}
  if(id==='m-p21'){const m=document.getElementById('m-p21');if(m)m.classList.add('hid');openShell('p21');return;}return _show.apply(this,arguments);};
hide=function(id){if(id==='m-ask'&&document.getElementById('p26askmd')){closeShell();return;}
  if(id==='m-p21'||id==='m-p26'){closeShell();const m=document.getElementById('m-p21');if(m)m.classList.add('hid');return;}return _hide.apply(this,arguments);};
try{window.show=show;window.hide=hide;}catch(e){}
css();
let S=null;
function openSheet(o){S=Object.assign({q:'',how:'day',when:'all',at:null,picked:[]},o);shell();draw();openShell('p26');}
function recent(cid,k){const seen=new Map();for(let i=0;i<21;i++){const d=addD(k,-i-1);real(effectiveAsgs(cid,d)).forEach(a=>{if(!seen.has(a.site))seen.set(a.site,d);});}
  return [...seen.keys()].map(id=>D.sites.find(s=>s.id===id)).filter(s=>s&&s.stage!=='lost'&&s.stage!=='done');}
const active=()=>D.sites.filter(s=>s&&!s.deleted&&s.stage!=='lost'&&s.stage!=='done').sort((a,b)=>String(a.name).localeCompare(String(b.name)));
function jobList(){const q=S.q.trim().toLowerCase();const row=s=>'<button type="button" class="p21j'+(S.mode==='one'&&S.site===s.id?' sel':'')+'" onclick="P26.job(\''+jsq(s.id)+'\')"><span>'+E(s.name)+'</span></button>';
  if(q){const h=D.sites.filter(s=>s&&!s.deleted&&!s.mergedInto&&!s.tgone&&(typeof siteNameHas==='function'?siteNameHas(s,q):String(s.name||'').toLowerCase().includes(q))).slice(0,40);return h.length?h.map(row).join(''):'<div class="p21s" style="margin-top:10px">'+E(T('No jobs found'))+'</div>';}
  const rc=recent(S.cid,S.k);const ids=new Set(rc.map(s=>s.id));
  return (rc.length?'<div class="p21g">'+E(T("This crew's recent jobs"))+'</div>'+rc.map(row).join(''):'')+'<div class="p21g">'+E(T('Active jobs'))+'</div>'+active().filter(s=>!ids.has(s.id)).map(row).join('');}
const seg=(key,opts)=>'<div class="p26seg'+(opts.length>3?' p4':'')+'">'+opts.map(([v,l])=>'<button type="button" class="'+(S[key]===v?'on':'')+'" onclick="P26.set(\''+key+'\',\''+v+'\')">'+E(l)+'</button>').join('')+'</div>';
const search=()=>'<input class="p21q" id="p26q" placeholder="'+E(T('Search jobs…'))+'" value="'+E(S.q)+'" oninput="P26.q(this.value)" autocomplete="off"><div id="p26list">'+jobList()+'</div>';
function draw(){const b=document.getElementById('p26Body');if(!b||!S)return;let h='';const title=E(crewName(S.cid))+' · '+E(fmtDay(S.k));
  if(S.mode==='one'){const st=oneStatus();const isT=S.k===todayK();const sec=(lab,body,hint)=>'<div class="sec"><div class="p21g">'+E(T(lab))+'</div>'+body+(hint?'<div class="hint">'+E(T(hint))+'</div>':'')+'</div>';
    const tin=(f,v,fn)=>'<div style="margin:8px 0 0"><input type="time" value="'+min2hhmm(v)+'" onchange="'+fn+'"></div>';
    h='<div class="p26one"><h2>'+title+'</h2><div class="stat" style="background:'+({'bg-accent':'#e3edff','bg-warning':'#fff1d0','bg-success':'#dff5e6'}[st[0]])+'">'+E(st[1])+'</div>'
     +sec('Who?',seg('who',[['crew',T('Whole crew')],['people',T('Pick people')]])+(S.who==='people'?'<div class="p21pp">'+men(S.cid).map(m=>'<button type="button" class="'+(S.picked.includes(m.id)?'on':'')+'" onclick="P26.pick(\''+jsq(m.id)+'\')">'+E(String(m.name).split(' ')[0])+'</button>').join('')+'</div>':''))
     +sec('From',seg('from',[['day',T('Start of day')]].concat(isT?[['now',T('Now')]]:[]).concat([['at',T('A time')]]))+(S.from==='at'?tin('at',atNow(),'P26.at(this.value)')+'<div id="p26tw">'+twH()+'</div>':''))
     +sec('Until',seg('until',[['day',T('Rest of the day')],['home',T('Go home at')],['done',T('Until done')]].concat(hasFirst()?[['back',T('Back to first job at')]]:[]))
        +(S.until==='done'&&crewDay(S.cid,S.k).some(a=>a.start<oneStart())?seg('then',[['back',T('Back to first job')],['stay',T('Stay until I move them')]]):'')
        +(S.until==='back'?tin('back',backAt(),"P26.tm('back',this.value)"):'')
        +(S.until==='home'?tin('home',S.home==null?endOf(S.k)-60:S.home,"P26.tm('home',this.value)"):''),S.until==='done'?'They stay there until you or they mark it done':'')
     +(isT&&S.until!=='home'?sec('Stay late (optional)',seg('late',[['no',T('No')],['yes',T('Stay late')]])):'')
     +(S.who==='crew'&&S.from==='day'?sec('How long?',seg('how',[['day',T('This day')],['week',T('This week')],['ong',T('Every workday')]]),S.how==='ong'?'Monday–Friday':''):'')
     +(()=>{const r=ruleOn(S.cid,S.k);return r?sec('This job repeats every workday','<button type="button" class="p26stop" onclick="P26.stopRule()">'+E(T('Stop it from this day on'))+'</button>','The days before stay as they were'):'';})()
     +sec('Note (optional)','<textarea id="p26note" rows="2" oninput="P26.note(this.value)" style="width:100%">'+E(S.note||'')+'</textarea>')
     +'<div class="p21g" style="margin-top:16px">'+E(T('Pick the job'))+'</div>'+search()+'<div class="p26bar">'+(S.site?'<div class="sum"><b>'+E((siteName(S.site)||'').split(',')[0])+'</b> · '+E(st[1])+'</div><button type="button" class="p26go" onclick="P26.go()">'+E(T(S.who==='people'?'Send':S.from==='day'?(crewDay(S.cid,S.k).length?'Change':'Book'):'Send'))+'</button>':'<div class="sum">'+E(T('Tap a job, then confirm'))+'</div>')+'<button type="button" class="p26cx" onclick="P26.close()">'+E(T('Cancel'))+'</button></div></div>';}
  else if(S.mode==='book'){h='<h2>'+E(T('Book'))+' '+title+'</h2>'+seg('how',[['day',T('This day')],['week',T('This week')],['ong',T('Every workday')]])+(S.how==='ong'?'<div class="p21s">'+E(T('Monday–Friday'))+'</div>':'')
     +'<div class="p26rw"><b>'+E(T('Start'))+'</b><input type="time" value="'+min2hhmm(S.st)+'" onchange="P26.tm(\'st\',this.value)"></div><div class="p26rw"><b>'+E(T('Go home at'))+'</b><input type="time" value="'+min2hhmm(S.en)+'" onchange="P26.tm(\'en\',this.value)"></div>'+search();}
  else if(S.mode==='gjob'){h='<h2>'+title+'</h2>'+search();}
  else if(S.mode==='job'){h='<h2>'+title+'</h2>'+seg('how',[['day',T('This day')],['week',T('This week')]].concat(S.one?[['ong',T('Every workday')]]:[]))
     +(S.how==='ong'?'<div class="p21s">'+E(T('Monday–Friday'))+'</div>':'')+search();}
  else if(S.mode==='hours'){h='<h2>'+title+'</h2><div class="p26rw"><b>'+E(T('Start'))+'</b><input type="time" id="p26st" value="'+min2hhmm(S.st)+'"></div><div class="p26rw"><b>'+E(T('Go home at'))+'</b><input type="time" id="p26en" value="'+min2hhmm(S.en)+'"></div>'
     +'<button class="btn" style="margin-top:12px" onclick="P26.hoursOk()">'+E(T('Save'))+'</button><button class="btn sec2" style="margin-top:8px" onclick="hide(\'m-p26\')">'+E(T('Cancel'))+'</button>';}
  else if(S.mode==='man'){const e=D.emps.find(x=>x.id===S.emp)||{};const isT=S.k===todayK();
    h='<h2>'+E(T('Move'))+' '+E(e.name||'')+' · '+E(fmtDay(S.k))+'</h2>'+(real(loansFor(S.emp,S.k)).length?'<button type="button" class="p26back" onclick="P26.manBack()">↩ '+E(T('Back to his crew'))+'</button>':'')
     +seg('when',[['all',T('All day')]].concat(isT?[['now',T('From now')]]:[]).concat([['at',T('From a time')]]))
     +(S.when==='at'?'<div style="margin:4px 2px 6px"><input type="time" id="p26at" value="'+min2hhmm(atNow())+'" onchange="P26.at(this.value)"></div><div id="p26tw">'+twH()+'</div>':'')+search();}
  else if(S.mode==='next'){h='<h2>'+E(T('Add a job'))+' · '+title+'</h2><div class="p21s">'+E(T('It goes on the list after the last job — no time to pick'))+'</div>'+search();}
  else if(S.mode==='add'){if(!S.site){h='<h2>'+E(T('Add another job'))+' · '+title+'</h2>'+search();}
    else{const M=men(S.cid);h='<h2>'+E(crewName(S.cid))+' → '+E((siteName(S.site)||'').split(',')[0])+'</h2><div class="p21s">'+E(T('Who goes there?'))+'</div>'
      +'<div class="p21pp">'+M.map(m=>'<button type="button" class="'+(S.picked.includes(m.id)?'on':'')+'" onclick="P26.pick(\''+jsq(m.id)+'\')">'+E(String(m.name).split(' ')[0])+'</button>').join('')+'</div>'
      +'<button class="btn" style="margin-top:14px" onclick="P26.addOk()">'+E(T('Save'))+'</button><button class="btn sec2" style="margin-top:8px" onclick="P26.set(\'site\',\'\')">'+E(T('Back'))+'</button>';}}
  b.innerHTML=h;}

// ───────── ONE screen for Book / Edit / Add another job — the app reads the situation ─────────
// no job that day → Booking · a job already there and you start at the start of the day → Changing (it replaces) · a time or "now" or some men → a new job from then
const oneStart=()=>S.from==='now'?Math.max(DAY_START,Math.floor(stampMin()/5)*5):S.from==='at'?atNow():DAY_START;
const hasFirst=()=>crewDay(S.cid,S.k).some(a=>a.start<oneStart());
const backAt=()=>S.back==null?Math.min(oneStart()+60,endOf(S.k)-30):S.back;
const oneEnd=()=>S.until==='back'?backAt():S.late==='yes'&&S.k===todayK()&&S.until!=='home'?Math.max(endOf(S.k),oneStart()+30):S.until==='done'?endOf(S.k):S.until==='home'?(S.home==null?endOf(S.k)-60:S.home):endOf(S.k);
function oneDefaults(cid,k){const ex=crewDay(cid,k);return {from:(k===todayK()&&ex.length&&stampMin()>=ex[0].start)?'now':'day'};}
function oneExtra(st){if(S.until!=='done')return {};const b=crewDay(S.cid,S.k).filter(a=>a.start<st).pop();return Object.assign({open:true},S.then==='back'&&b?{ret:b.site}:{});}
function oneStatus(){const ex=crewDay(S.cid,S.k);const nm=s=>(siteName(s)||'').split(',')[0];const st=oneStart();
  if(S.who==='people')return ['bg-success',T('New job from')+' '+fMin(st)+' · '+(S.picked.length||0)+' '+T('men')];
  if(S.from==='day')return ex.length?['bg-warning',T('Changing')+' · '+T('replaces')+' '+ex.map(a=>nm(a.site)).join(', ')]:['bg-accent',T('Booking')+' · '+crewName(S.cid)+' '+T('has no job')];
  const before=ex.filter(a=>a.start<st).pop();return ['bg-success',T('New job from')+' '+fMin(st)+(S.late==='yes'?' · '+T('Stay late'):'')+(S.until==='back'&&hasFirst()?' · '+T('Back to first job at')+' '+fMin(backAt()):'')+(before?' · '+nm(before.site)+' '+T('until then'):'')+(S.until==='done'?' · '+(S.then==='back'&&before?T('Back to first job'):T('Stay until I move them')):'')];}
function backPiece(st,k){if(S.until!=='back')return [];const b=crewDay(S.cid,k).filter(a=>a.start<st).pop();return b?[{site:b.site,start:backAt(),end:endOf(k),note:'',remind:true}]:[];}
async function saveOne(site){const {cid,k}=S;if(atGuard())return;if(D.daysOff&&D.daysOff[k]&&D.daysOff[k].off&&!D.daysOff[k].deleted){toast(T('This day is a day off.'));return;}
  const st=oneStart(),en=oneEnd(),isEnd=en===endOf(k),note=(S.note||'').trim(),rem=S.from==='at'&&(st>nowMin()+2||k!==todayK());
  if(en<=st){toast(T('Pick a later time'));return;}
  if(S.who==='people'){if(!S.picked.length){toast(T('Pick at least one man'));return;}
    const ids=S.picked.slice();
    const ok=await put(ids.map(id=>loanKey(id,k)),()=>{ids.forEach(id=>{const key=loanKey(id,k);const keep=real(loansFor(id,k)).filter(a=>a.start<st).map(a=>Object.assign({},a,{end:(a.end==null||a.end>st)?st:a.end,remind:false}));
      D.sched[key]=loanRow(id,key,keep.concat([Object.assign({site,start:st,end:en,note,remind:rem,home:S.until==='home'},oneExtra(st))].concat(backPiece(st,k))),k);});},T('Saved'));
    if(ok){if(S.late==='yes'&&S.k===todayK())P21.keepLate(ids);closeShell();}return;}
  if(S.from!=='day'){const key=cid+'|'+k;const keep=crewDay(cid,k).filter(a=>a.start<st).map(a=>Object.assign({},a,{end:(a.end==null||a.end>st)?st:a.end}));
    const ok=await put([key],()=>{D.sched[key]=dayRow(key,keep.concat([Object.assign({site,start:st,end:en,note,remind:rem,home:S.until==='home'},oneExtra(st))].concat(backPiece(st,k))),k);},T('Saved'));if(ok){if(S.late==='yes'&&k===todayK())P21.keepLate(men(cid).map(m=>m.id));closeShell();}return;}
  const ex=crewDay(cid,k);
  const lateNow=S.late==='yes'&&k===todayK(),ids0=men(cid).map(m=>m.id);
  if(ex.length===1&&isEnd&&!lateNow){S.i=0;return saveJob(site);}
  S.st=DAY_START;S.en=isEnd?DAY_END:en;const r=await saveBook(site);if(lateNow)P21.keepLate(ids0);return r;}
// ───────── saving each kind of change ─────────
// change one job of the crew's day (i = which job); This day / This week (to Friday) / Every workday (Mon–Fri)
async function saveJob(site){const {cid,k,i,how}=S;const key=cid+'|'+k;const W=crewDay(cid,k);const old=W[i]?W[i].site:null;
  if(how==='ong'){const a=W[0]||{start:DAY_START,end:null};const cur=activeRule(cid);const rk='ONG:'+cid+':'+Date.now().toString(36);const keys=[rk,key];if(cur)keys.push('ONG:'+cid+':'+cur.ruleId);
    // later days that were booked with the same old job follow the new one; other bookings stay
    const later=Object.keys(D.sched).filter(x=>x.startsWith(cid+'|')&&x.slice(cid.length+1)>k).filter(x=>{const r=D.sched[x];const L=real(r&&r.assignments);return L.length===1&&L[0].site===old&&!r.patch;});
    keys.push(...later);
    const ok=await put(keys,()=>{if(cur){const ck='ONG:'+cid+':'+cur.ruleId;if((cur.from||'')>=k)delete D.sched[ck];else D.sched[ck]=Object.assign({},D.sched[ck],{to:addD(k,-1),rev:(cur.rev||0)+1,by:me().id,at:Date.now()});}
      D.sched[rk]={site,start:a.start==null?DAY_START:a.start,end:DAY_END,workdays:MONFRI,from:k,to:null,note:a.note||'',rev:1,by:me().id,at:Date.now()};
      if(D.sched[key])delete D.sched[key];later.forEach(x=>{delete D.sched[x];});},T('Saved'));if(ok)closeShell();return;}
  const days=[k];if(how==='week'){let d=k;for(let n=0;n<6;n++){d=addD(d,1);const g=new Date(d+'T12:00').getDay();if(g===6||g===0)break;days.push(d);}}
  const keys=days.map(d=>cid+'|'+d);
  const ok=await put(keys,()=>{days.forEach(d=>{const L=d===k?W:crewDay(cid,d);let N;
      if(d===k){N=L.map((a,j)=>j===i?Object.assign({},a,{site}):a);if(!L.length)N=[{site,start:DAY_START,end:endOf(d)}];}
      else{const j=L.findIndex(a=>a.site===old);N=L.length?L.map((a,x)=>x===(j<0?0:j)?Object.assign({},a,{site}):a):[{site,start:DAY_START,end:endOf(d)}];}
      D.sched[cid+'|'+d]=dayRow(cid+'|'+d,N,d);});},T('Saved'));
  if(ok)closeShell();}
async function saveBook(site){const {cid,k,how,st,en}=S;if(D.daysOff&&D.daysOff[k]&&D.daysOff[k].off&&!D.daysOff[k].deleted){toast(T('This day is a day off.'));return;}
  const end=d=>(en===DAY_END||en==null)?endOf(d):en;const piece=d=>({site,start:st,end:end(d),note:(S.note||'').trim(),home:en!=null&&en!==DAY_END&&end(d)!==endOf(d)});
  if(how==='ong'){const cur=activeRule(cid);const rk='ONG:'+cid+':'+Date.now().toString(36);const key=cid+'|'+k;const keys=[rk];if(cur)keys.push('ONG:'+cid+':'+cur.ruleId);if(D.sched[key])keys.push(key);
    const ok=await put(keys,()=>{if(cur){const ck='ONG:'+cid+':'+cur.ruleId;if((cur.from||'')>=k)delete D.sched[ck];else D.sched[ck]=Object.assign({},D.sched[ck],{to:addD(k,-1),rev:(cur.rev||0)+1,by:me().id,at:Date.now()});}
      D.sched[rk]={site,start:st,end:en==null?DAY_END:en,workdays:MONFRI,from:k,to:null,note:'',rev:1,by:me().id,at:Date.now()};if(D.sched[key])delete D.sched[key];},T('Saved'));if(ok&&!BATCH)closeShell();return;}
  const days=[k];if(how==='week'){let d=k;for(let n=0;n<6;n++){d=addD(d,1);const g=new Date(d+'T12:00').getDay();if(g===6||g===0)break;days.push(d);}}
  const ok=await put(days.map(d=>cid+'|'+d),()=>{days.forEach(d=>{D.sched[cid+'|'+d]=dayRow(cid+'|'+d,[piece(d)],d);});},T('Saved'));if(ok&&!BATCH)closeShell();}
// the men's second job (a split crew): change its job, its hours, or take it off (the men go back to the crew's job)
function groups(cid,k){const main=new Set(crewDay(cid,k).map(a=>a.site));const G={};
  men(cid).forEach(m=>real(loansFor(m.id,k)).forEach(a=>{const gk=a.site+'|'+a.start+'|'+(a.end==null?'':a.end);(G[gk]=G[gk]||{site:a.site,start:a.start,end:a.end,timed:!!a.timed,until:!!a.until,men:[]}).men.push(m.id);}));
  return Object.values(G).sort((x,y)=>x.start-y.start);}
async function saveGroup(g,fn){const k=S.k;const keys=g.men.map(id=>loanKey(id,k));
  const ok=await put(keys,()=>{g.men.forEach(id=>{const key=loanKey(id,k);const L=real(loansFor(id,k)).map(a=>(a.site===g.site&&a.start===g.start)?fn(Object.assign({},a)):a).filter(Boolean);
    if(L.length)D.sched[key]=loanRow(id,key,L,k);else delete D.sched[key];});},T('Saved'));if(ok)closeShell();return ok;}
async function saveHours(st,en){const {cid,k}=S;const key=cid+'|'+k;let W=crewDay(cid,k);if(!W.length)return;
  W[0].start=st;const last=W[W.length-1];W=W.filter(a=>a.start<en);const l2=W[W.length-1];if(l2){l2.end=en;if(en!==endOf(k))l2.home=true;else delete l2.home;}
  const ok=await put([key],()=>{D.sched[key]=dayRow(key,W,k);},T('Saved'));if(ok)closeShell();}
async function removeJob(cid,k,i){const key=cid+'|'+k;const W=crewDay(cid,k);const r=W[i];if(!r)return;
  // the job next to it takes over its hours, so the day stays covered (a one-job day becomes empty)
  {let r0=null;try{r0=ruleOn(cid,k);}catch(e){}OFFONG=!!(r0&&W.length===1&&(r.ongoing||r.exception||r.id==='ong'||r.site===r0.site));}
  if(W[i-1])W[i-1].end=r.end;else if(W[i+1])W[i+1].start=r.start;W.splice(i,1);
  await put([key],()=>{D.sched[key]=dayRow(key,W,k);},T('Saved'));}
async function saveMan(site){const {emp,k,cid}=S;if(atGuard())return;const isT=k===todayK();const e=D.emps.find(x=>x.id===emp);
  const st=S.when==='now'&&isT?Math.max(DAY_START,Math.floor(stampMin()/5)*5):S.when==='at'?atNow():(crewDay(cid,k)[0]||{start:DAY_START}).start;
  const key=loanKey(emp,k);const keep=real(loansFor(emp,k)).filter(a=>a.start<st).map(a=>Object.assign({},a,{end:(a.end==null||a.end>st)?st:a.end,remind:false}));
  const back=e&&e.crew&&crewDay(e.crew,k).some(a=>a.site===site)&&S.when==='all';
  const L=back?keep:keep.concat([{site,start:st,end:endOf(k),note:'',remind:S.when==='at'&&(st>nowMin()+2||!isT)}]);
  const ok=await put([key],()=>{if(L.length)D.sched[key]=loanRow(emp,key,L,k);else delete D.sched[key];},T('Saved'));if(ok)closeShell();}
async function manBack(){const {emp,k}=S;const key=loanKey(emp,k);const ok=await put([key],()=>{delete D.sched[key];},T('Saved'));if(ok)closeShell();}
// Baruch 12/1: a crew's day is a list of jobs in order. "Add a job" puts the job at the end of the list — nothing to pick but the
// job. It is saved with a placeholder start after the last job (the list shows the order, not that time); the real times
// come from the men's punches.
async function saveNext(site){const {cid,k}=S;if(D.daysOff&&D.daysOff[k]&&D.daysOff[k].off&&!D.daysOff[k].deleted){toast(T('This day is a day off.'));return;}
  const key=cid+'|'+k;const W=crewDay(cid,k);const last=W[W.length-1];if(!last){S.mode='book';return saveBook(site);}
  if(last.site===site){toast(T('That is already the last job on the list'));return;}
  let st=Math.max(last.start+60,k===todayK()?stampMin()+1:0);const cap=Math.max(endOf(k),last.start+60)-30;if(st>cap)st=Math.max(cap,last.start+5);
  if(last.until&&last.end!=null&&last.end>last.start)st=last.end;   // the job before has an Until: the new one starts then
  const L=W.map(a=>Object.assign({},a,{home:false})).concat([{id:newAsgId(),site,start:st,end:null,note:'',seq:true}]);
  const ok=await put([key],()=>{D.sched[key]=dayRow(key,L,k);},T('Saved'));if(ok)closeShell();}
// Baruch 12/1: the choices under a job on the card
let KEEP=0;   // Baruch 12/3 (one panel): while a change is made from the panel, the panel stays open (it shows the new answer)
const closeJob=()=>{if(KEEP)return;try{P23.closeJob();}catch(e){}};
// Baruch 12/1: right after a job is added, the names open under it — leave it (Everyone) or tap who goes
async function nextSite(cid,k,site){S={cid,k};const had=new Set(crewDay(cid,k).map(a=>a.id));await saveNext(site);closeJob();const nw=crewDay(cid,k).filter(a=>!had.has(a.id)&&a.site===site).pop();
  if(nw&&men(cid).length>1){try{P23.openMen(cid+'|'+k+'|'+nw.id);return;}catch(e){}}try{renderSched();}catch(e){}}
// take one job out of the crew's list: the job next to it takes over its place, so nobody is left with a hole in the day
function dropAt(W,id){const i=W.findIndex(a=>a.id===id);if(i<0)return W;const r=W[i];const L=W.map(a=>Object.assign({},a));if(L[i-1]){if(!L[i-1].until)L[i-1].end=r.until?null:r.end;}else if(L[i+1])L[i+1].start=r.start;L.splice(i,1);return L;}
// Baruch 12/1: a job for only some of the men (kept as each man's own booking, shown in the crew's one list). ref "g:<site>:<start>"
const gRef=ref=>{const m=/^g:(.+):(\d+)$/.exec(String(ref||''));return m?{site:m[1],start:+m[2]}:null;};
const gFind=(cid,k,ref)=>{const r=gRef(ref);return r&&groups(cid,k).find(g=>g.site===r.site&&g.start===r.start);};
const nextCrewStart=(cid,k,st)=>{const n=crewDay(cid,k).find(a=>a.start>st);return n?n.start:endOf(k);};
const normL=(L,k)=>{const W=L.map(a=>Object.assign({},a)).sort((a,b)=>a.start-b.start);W.forEach((a,i)=>{if(a.until)return;a.end=i<W.length-1?null:Math.max(endOf(k),a.start+30);});return W;};
function gApply(g,k,fn){g.men.forEach(id=>{const key=loanKey(id,k);const L=real(loansFor(id,k)).map(a=>(a.site===g.site&&a.start===g.start)?fn(Object.assign({},a)):a).filter(Boolean);D.sched[key]=loanRow(id,key,normL(L,k),k);});}
async function done1(keys,apply){await put(keys,apply,T('Saved'));closeJob();try{renderSched();}catch(e){}}
// ── the same four changes work on the crew's list and on one man's own list ("o:<emp>:<id>") ──
const lGo=(W,id,k)=>{const st=stampMin();const me1=W.find(a=>a.id===id);if(!me1)return null;
  const before=W.filter(a=>a.id!==id&&a.start<st).map(a=>Object.assign({},a,{home:false}));const after=W.filter(a=>a.id!==id&&a.start>=st);
  const cap=Math.max(endOf(k),st+60)-10;return before.concat([Object.assign({},me1,{start:st,end:null,seq:false,timed:false,home:false,until:false})],after.map((a,i)=>Object.assign({},a,{start:Math.min(st+60*(i+1),cap-(after.length-1-i)*5),end:null,seq:true,timed:false})));};
const lTime=(W,id,st)=>W.map(a=>a.id===id?Object.assign({},a,{start:st,end:null,seq:false,timed:true}):a);
// move a job one place up: the two jobs trade places, the times stay with the places
const lUp=(W,id)=>{const i=W.findIndex(a=>a.id===id);if(i<1)return null;const L=W.map(a=>Object.assign({},a));const A=L[i-1],B=L[i];const sw=x=>({id:x.id,site:x.site,note:x.note||'',until:!!x.until,ue:x.until?x.end:null});const a1=sw(A),b1=sw(B);const e0=B.end,h0=B.home;Object.assign(A,b1,{timed:false});Object.assign(B,a1,{timed:false});if(i-1>0)A.seq=true;B.seq=true;
  if(A.until&&A.ue>A.start){A.end=A.ue;B.start=A.ue;}else{A.until=false;A.end=null;}
  if(B.until&&B.ue>B.start)B.end=B.ue;else{B.until=false;B.end=(a1.until?null:e0);if(!a1.until&&h0)B.home=true;}
  delete A.ue;delete B.ue;for(let j=i+1;j<L.length;j++){if(!L[j].timed&&L[j].start<=L[j-1].start)L[j].start=L[j-1].start+30;}return L;};
const ownL=(emp,k)=>tidy(real(loansFor(emp,k)).filter(a=>a.own),k);
const oRef=ref=>{const m=/^o:([^:]+):(.+)$/.exec(String(ref||''));return m?{emp:m[1],id:m[2]}:null;};
const oPut=(emp,k,L)=>{const key=loanKey(emp,k);return done1([key],()=>{D.sched[key]=loanRow(emp,key,(L||[]).map(a=>Object.assign({},a,{own:true})),k);});};
const cPut=(cid,k,L)=>{const key=cid+'|'+k;return done1([key],()=>{D.sched[key]=dayRow(key,L,k);});};
async function rmJob(cid,k,id){const o=oRef(id);if(o)return oPut(o.emp,k,dropAt(ownL(o.emp,k),o.id));
  const g=gFind(cid,k,id);if(g)return done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,()=>null));
  const W=crewDay(cid,k),r=W.find(a=>a.id===id);let r0=null;try{r0=ruleOn(cid,k);}catch(e){}
  OFFONG=!!(r&&r0&&W.length===1&&(r.ongoing||r.exception||r.id==='ong'||r.site===r0.site));   // the ongoing job's own row taken off, nothing else left = "not this day"
  return cPut(cid,k,dropAt(W,id));}
// Baruch 12/2: a job of one man (or a few) follows a job on the crew's list — "after 25 Edgebrook". site '' = no longer tied.
async function setAfter(cid,k,ref,site){const g=gFind(cid,k,ref);if(!g)return;const anc0=site?crewDay(cid,k).find(a=>a.site===site):null;
  return done1(g.men.map(m=>loanKey(m,k)),()=>{g.men.forEach(m=>{const key=loanKey(m,k);const L=real(loansFor(m,k)).map(a=>Object.assign({},a)).sort((x,y)=>x.start-y.start);const i=L.findIndex(x=>x.site===g.site&&x.start===g.start);if(i<0)return;const a=L[i];
    const anc=anc0||(site?L.find(x=>x.site===site&&x!==a):null);   // "After <job>" may be one of HIS OWN jobs
    if(anc&&a.timed){a.after=site;}   // a time AND a place in the order: "after 13 Andover, at 9:00"
    else if(anc){const fol=[];for(let j=i+1;j<L.length&&L[j].seq&&!L[j].after&&!L[j].timed;j++)fol.push(L[j]);const mv=[a].concat(fol);const used=L.filter(x=>!mv.includes(x)).map(x=>x.start);let st=Math.min(anc.start+30,endOf(k)-5);
      mv.forEach(x=>{while(used.includes(st)&&st<endOf(k)-1)st+=5;x.start=st;used.push(st);if(!x.until)x.end=null;});a.after=site;a.seq=true;a.timed=false;a.remind=false;}
    else delete a.after;
    D.sched[key]=loanRow(m,key,normL(L.sort((x,y)=>x.start-y.start),k),k);});});}
async function goNow(cid,k,id){if(k!==todayK())return;const st=stampMin();
  const o=oRef(id);if(o){const L=lGo(ownL(o.emp,k),o.id,k);return L?oPut(o.emp,k,L):null;}
  const g=gFind(cid,k,id);if(g){const en=nextCrewStart(cid,k,st);return done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,a=>Object.assign(a,{start:st,end:a.until&&a.end>st+5?a.end:Math.max(endOf(k),st+30),until:!!(a.until&&a.end>st+5),seq:false,timed:false})));}
  const L=lGo(crewDay(cid,k),id,k);if(L)await cPut(cid,k,L);}
async function setTime(cid,k,id,v){const m=/^(\d\d):(\d\d)$/.exec(v||'');if(!m)return;const st=(+m[1])*60+(+m[2]);
  const o=oRef(id);if(o)return oPut(o.emp,k,lTime(ownL(o.emp,k),o.id,st));
  const g=gFind(cid,k,id);if(g){const en=nextCrewStart(cid,k,st);return done1(g.men.map(x=>loanKey(x,k)),()=>gApply(g,k,a=>Object.assign(a,{start:st,end:(a.end!=null&&a.end>st+5)?a.end:en,seq:false,timed:true})));}
  await cPut(cid,k,lTime(crewDay(cid,k),id,st));}
async function moveUp(cid,k,id){const o=oRef(id);if(o){const L=lUp(ownL(o.emp,k),o.id);return L?oPut(o.emp,k,L):null;}
  const g=gFind(cid,k,id);if(g)return done1(g.men.map(m=>loanKey(m,k)),()=>{g.men.forEach(m=>{const key=loanKey(m,k);const L=tidy(real(loansFor(m,k)),k);const a=L.find(x=>x.site===g.site&&x.start===g.start);const L2=a&&lUp(L,a.id);if(L2)D.sched[key]=loanRow(m,key,normL(L2,k),k);});});const L=lUp(crewDay(cid,k),id);if(L)await cPut(cid,k,L);}
// Baruch 12/1: a man's own day — his own list of jobs for the day (he does not follow the crew's list)
async function ownAdd(cid,k,emp,site){const own=ownL(emp,k);const isT=k===todayK();const W=crewDay(cid,k);const d0=W.length?W[0].start:DAY_START;const en=Math.max(endOf(k),(isT?stampMin():0)+30);
  if(!own.length)return oPut(emp,k,[{site,start:isT&&stampMin()>d0?stampMin():d0,end:en,note:''}]);
  const last=own[own.length-1];let st=Math.min(Math.max(last.start+60,(isT?stampMin():0)+60),en-5);if(st<=last.start)st=last.start+5;
  return oPut(emp,k,own.map((a,i)=>i===own.length-1?Object.assign({},a,{end:null,home:false}):a).concat([{site,start:st,end:Math.max(en,st+5),note:'',seq:true}]));}
const ownBack=(emp,k)=>oPut(emp,k,[]);
// hours: for everyone = the crew's day · for some men = their own start / go-home time, kept beside the crew's day ("H:<day>:<crew>")
const hKey=(cid,k)=>'H:'+k+':'+cid;
const manHours=(cid,k)=>{const r=D.sched[hKey(cid,k)];return (r&&!r.deleted&&r.men)||{};};
const crewHours=(cid,k)=>{const W=crewDay(cid,k);const l=W[W.length-1];return {st:W.length?W[0].start:DAY_START,en:!l||l.end==null?endOf(k):(l.home?l.end:Math.max(endOf(k),l.end))};};
// Baruch 12/7 (the 1 AM incident: the time wheel started at 1:30 AM, the hour was spun past 12 and 6:45 AM became 6:45 PM; the next job, after the end of the day, was dropped without a word).
// winOf = the work day of a crew (or of one man with his own hours); atStart = where a new "At a time" wheel starts; atCheck = is the picked time outside the day
// (blocks the save, offers the same clock time in the other half of the day) or a likely AM/PM slip (a hint, never blocks)
const winOf=(cid,k,man)=>{const CH=crewHours(cid,k);let st=CH.st,en=CH.en;const mh=man?manHours(cid,k)[man]:null;if(mh){if(mh.st!=null)st=mh.st;if(mh.en!=null)en=mh.en;}const ds=Math.min(st,DAY_START);return {st,en,ds,lo:ds-180};};
const atStart=(cid,k,man,skipId)=>{const w=winOf(cid,k,man);const nm=nowMin();const cap=Math.max(w.en-30,w.st);
  if(k===todayK()&&nm>=w.st&&nm<w.en){const v=Math.min(Math.ceil((nm+30)/30)*30,23*60+30);return v>=w.en?cap:v;}   // the day is running: now + 30 as before
  let L=man?real(loansFor(man,k)):[];if(!L.length)L=crewDay(cid,k);L=L.filter(a=>!a.with&&a.id!==skipId);
  if(L.length)return Math.max(0,Math.min(Math.max.apply(null,L.map(a=>a.start))+60,cap));
  return w.st;};
const atCheck=(cid,k,man,m)=>{if(m==null||isNaN(m))return null;const w=winOf(cid,k,man);const twin=m>=720?m-720:m+720;const tw=(twin>=w.lo&&twin<w.en)?twin:null;
  if(m>=w.en)return {block:true,kind:'late',m,twin:tw,en:w.en,ds:w.ds};if(m<w.lo)return {block:true,kind:'early',m,twin:tw,en:w.en,ds:w.ds};
  const nm=nowMin(),t0=todayK();if(m>=720&&tw!=null&&(k>t0||(k===t0&&nm<w.ds)))return {block:false,kind:'pm',m,twin:tw,en:w.en,ds:w.ds};return null;};
const atBlock=(cid,k,man,v)=>{const c=atCheck(cid,k,man,typeof v==='number'?v:hhmm2min(v));return c&&c.block?c:null;};
const twFill=(x,a,b)=>x.replace('%1',a).replace('%2',b==null?'':b);
function twCss(){if(document.getElementById('p26twcss'))return;const st=document.createElement('style');st.id='p26twcss';
  st.textContent='.p26tw{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:2px 0 8px;padding:7px 10px;border-radius:9px;font-size:13px;font-weight:600;line-height:1.35;max-width:100%;box-sizing:border-box}.p26tw.blk{color:var(--red);background:var(--red-bg)}.p26tw.soft{color:var(--amber);background:var(--amber-bg)}.p26tw span{flex:1 1 170px;min-width:0}.p26tw button{font:inherit;font-size:13px;font-weight:700;color:#fff;background:#2563c9;border:0;border-radius:999px;padding:6px 14px;cursor:pointer;flex:none}';document.head.appendChild(st);}
// fn = the JS the "Use …" button runs, with %v for the other time as HH:MM
function twHtml(cid,k,man,val,fn){try{const m=typeof val==='number'?val:hhmm2min(val);const c=atCheck(cid,k,man,m);if(!c)return '';twCss();const tx=fMin(m);
  const msg=c.kind==='late'?twFill(T('%1 is after the end of the day (%2).'),tx,fMin(c.en)):c.kind==='early'?twFill(T('%1 is more than 3 hours before the day starts (%2).'),tx,fMin(c.ds)):twFill(T('%1 is in the evening and the day has not started yet (it starts at %2). Did you mean the morning?'),tx,fMin(c.ds));
  const btn=c.twin!=null?'<button type="button" onclick="event.stopPropagation();'+fn.replace('%v',min2hhmm(c.twin))+'">'+E(twFill(T('Use %1'),fMin(c.twin)))+'</button>':'';
  return '<div class="p26tw '+(c.block?'blk':'soft')+'" data-tw role="alert" onclick="event.stopPropagation()"><span>'+E(msg)+'</span>'+btn+'</div>';}catch(e){return '';}}
// the older one-screen forms (one / man): the warning lives in #p26tw under the time input
const oneMan=()=>S.mode==='man'?S.emp:null;const atDef=()=>atStart(S.cid,S.k,oneMan());const atNow=()=>S.at==null?atDef():S.at;
const twH=()=>twHtml(S.cid,S.k,oneMan(),atNow(),"P26.atUse('%v')");
const twShow=()=>{const e=document.getElementById('p26tw');if(e){e.innerHTML=twH();try{e.scrollIntoView({block:'nearest'});}catch(x){}}};
const atGuard=()=>{if(!S||!((S.mode==='one'&&S.from==='at')||(S.mode==='man'&&S.when==='at')))return false;if(atBlock(S.cid,S.k,oneMan(),atNow())){twShow();return true;}return false;};
async function setHours(cid,k,st,en,sel){const CH=crewHours(cid,k);if(st==null)st=CH.st;if(en==null)en=CH.en;if(!(en>st)){toast(T('Go home must be after the start'));return;}
  const all=men(cid).map(m=>m.id);sel=(sel||[]).filter(id=>all.includes(id));
  if(!sel.length||sel.length===all.length){if(st===CH.st&&en===CH.en){closeJob();try{renderSched();}catch(e){}return;}
    let W=crewDay(cid,k).map(a=>Object.assign({},a));if(!W.length)return;if(!W[1]||st<W[1].start)W[0].start=st;W=W.filter(a=>a.start<en);const l=W[W.length-1];if(l){l.end=en;if(en!==endOf(k))l.home=true;else delete l.home;}
    return cPut(cid,k,W);}
  const key=hKey(cid,k);const mh=Object.assign({},manHours(cid,k));sel.forEach(id=>{if(st===CH.st&&en===CH.en)delete mh[id];else mh[id]={st,en};});
  return done1([key],()=>{D.sched[key]=Object.assign({men:mh},stamp(key));});}
const sendAt=(emp,k,dflt)=>{const isT=k===todayK();const L=tidy(real(loansFor(emp,k)),k);const last=L[L.length-1];const nm=isT?stampMin():0;if(last)return last.until&&last.end!=null&&last.end>last.start?last.end:Math.max(last.start+60,nm+(isT?60:0));return isT?nm:dflt;};
async function secAdd(cid,k,csv,site,now){const all=men(cid).map(m=>m.id);const ids=String(csv||'').split(',').filter(id=>all.includes(id));if(!ids.length)return;const W=crewDay(cid,k);const d0=W.length?W[0].start:DAY_START;
  await done1(ids.map(id=>loanKey(id,k)),()=>{ids.forEach(id=>{const lk=loanKey(id,k);const st=(now&&k===todayK())?stampMin():sendAt(id,k,d0);const L=real(loansFor(id,k)).map(a=>Object.assign({},a));if(L.length){const l=L.slice().sort((a,b)=>a.start-b.start).pop();l.end=null;}
    D.sched[lk]=loanRow(id,lk,L.concat([{site,start:st,end:Math.max(endOf(k),st+30),note:''}]),k);});});}
// Baruch 12/1: Time on a job = From (when it starts; empty = when its turn comes) and Until (when they leave it; empty = till
// they are done). At the Until time the next job on the list starts. v: undefined = leave as is · '' = clear · 'HH:MM'
const hm2=v=>{const m=/^(\d\d):(\d\d)$/.exec(v||'');return m?(+m[1])*60+(+m[2]):null;};
async function setTimes(cid,k,ref,from,until){const isT=k===todayK();const f=from==null?null:hm2(from),u=until==null?null:hm2(until);
  const one=(a,prevStart)=>{a=Object.assign({},a);
    if(from!=null){if(f==null){a.timed=false;a.seq=true;a.remind=false;}else{a.start=f;a.timed=true;a.seq=false;if(!a.until)a.end=null;a.remind=!isT||f>nowMin()+2;}}
    if(until!=null){if(u==null){a.until=false;a.end=null;a.home=false;}else{if(!a.timed&&a.start>=u)a.start=Math.max((prevStart==null?-1:prevStart)+5,Math.min(a.start,u-5));if(u<=a.start)return null;a.end=u;a.until=true;delete a.open;delete a.ret;delete a.stay;}}
    else if(a.until&&a.end<=a.start){a.until=false;a.end=null;}
    return a;};
  const g=gFind(cid,k,ref);
  if(g){const t=one({site:g.site,start:g.start,end:g.end,until:!!g.until,timed:!!g.timed},null);if(!t){if(!BATCH)toast(T('Until must be later than the start'));return false;}
    return done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,a=>{const n=one(a,null)||a;if(!n.until&&n.end==null)n.end=Math.max(endOf(k),n.start+30);return n;}));}
  let W=crewDay(cid,k).map(a=>Object.assign({},a));let i=W.findIndex(a=>a.id===ref);if(i<0)return;const n=one(W[i],W[i-1]?W[i-1].start:null);if(!n){if(!BATCH)toast(T('Until must be later than the start'));return false;}
  // Baruch 12/9: a From that puts the job EARLIER in the day (a new job "At 8:00, until 9:00" beside the crew's 8:00 job) — the list is put in time order first,
  // so the jobs that now come after it start at its Until (they used to stay where they were, and the Until was cut off 5 minutes in)
  W[i]=n;if(n.until){W.sort((a,b)=>(a.start-b.start)||((a===n?0:1)-(b===n?0:1))||((a.timed?0:1)-(b.timed?0:1)));i=W.indexOf(n);let t=n.end;const cap=Math.max(endOf(k),t+30);for(let j=i+1;j<W.length;j++){if(!W[j].timed){W[j].start=Math.min(t,cap-5*(W.length-j));if(!W[j].until)W[j].end=null;}t=W[j].until?W[j].end:W[j].start+60;}
    if(i===W.length-1)n.home=n.end!==endOf(k);}
  await cPut(cid,k,W);}
// a note is kept in the language it was typed in plus its translation (noteTr) — each man reads it in his own language
async function setNote(cid,k,ref,v,_tr){v=String(v||'').trim().slice(0,200);const L0=lang();const tr=v?(_tr||autoTranslate(v,L0)):'';const nt=a=>{const o=Object.assign({},a,{note:v});if(v){o.noteTr=tr;o.noteLang=L0;}else{delete o.noteTr;delete o.noteLang;}return o;};
  const g=gFind(cid,k,ref);if(g)await done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,nt));
  else await cPut(cid,k,crewDay(cid,k).map(a=>a.id===ref?nt(a):a));
  // the real translation arrives a second or two later and is saved quietly (the note itself did not change → no new message)
  if(v&&!_tr)trReal(v,L0).then(x=>{if(!x||x===tr)return;const g2=gFind(cid,k,ref);const fix=a=>(a.note===v?Object.assign({},a,{noteTr:x,noteLang:L0}):a);
    if(g2)put(g2.men.map(m=>loanKey(m,k)),()=>gApply(g2,k,fix),'');else{const W=crewDay(cid,k);const hit=W.find(a=>a.note===v&&(a.id===ref||a.site));if(hit){const key=cid+'|'+k;put([key],()=>{D.sched[key]=dayRow(key,W.map(a=>a.note===v?fix(a):a),k);},'');}}
    try{renderSched();}catch(e){}}).catch(()=>{});}

// ───────── Baruch 12/3 (one panel): Save is real — one save, and the card says who the existing server rules will tell ─────────
// The server rule (sql/sched_notify_1201.sql: sched_mark → 40 quiet seconds → sched_flush → sched_compose): for every man of the crew it keeps his plan
// BEFORE the change and compares it with his plan NOW (plan_build's "sig": jobs in order, whose they are, a time only when set, until, note, go-home, start);
// a message is written only for a man whose plan changed, only for days from today to today + 21, 7:00 AM–8:00 PM New York (never Saturday; otherwise it is held
// until the day opens), and with the sched_compose rules (a man away today is not told the crew's list; a change two jobs down sends nothing, …).
// planOf / willTell below are a copy of that logic, so the names on the card are the men the server will really write to. They are only a report — nothing is sent from here.
const nyNow=()=>{try{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date());const g=t=>(p.find(x=>x.type===t)||{}).value;return {sat:g('weekday')==='Sat',min:(+g('hour'))*60+(+g('minute'))};}catch(e){return {sat:new Date().getDay()===6,min:nowMin()};}};
const hoursOpen=()=>{const n=nyNow();return !n.sat&&n.min>=420&&n.min<1200;};
function snapDay(cid,k){const g={};[cid+'|'+k,'H:'+k+':'+cid].concat(men(cid).map(m=>loanKey(m.id,k))).forEach(x=>{if(D.sched[x])g[x]=JSON.parse(JSON.stringify(D.sched[x]));});return g;}
const undoDay=(B,keys)=>{(keys||[]).forEach(x=>{if(B[x])D.sched[x]=JSON.parse(JSON.stringify(B[x]));else delete D.sched[x];});};
function planOf(emp,crew,day,get){const row=get(crew+'|'+day),lr=get(loanKey(emp,day)),hr=get('H:'+day+':'+crew);
  const mk=(x,own)=>({site:x.site,start:+x.start,timed:!!x.timed,seq:!!x.seq,until:x.until&&x.end!=null?+x.end:null,note:String(x.note||'').trim()||null,own,with:own&&x.with?x.with:null});
  const ca=row&&Array.isArray(row.assignments)?row.assignments.filter(x=>x&&x.site):[];let items=[];
  if(ca.length)items=ca.map(x=>mk(x,false));
  else if(crew&&(()=>{let r0=null;try{r0=ruleOn(crew,day);}catch(e){}return !ongHidden(row,r0);})()){let r=null;try{r=ruleOn(crew,day);}catch(e){}if(r&&r.site)items=[{site:r.site,start:480,timed:false,seq:false,until:null,note:null,own:false,with:null}];}
  const la=lr&&Array.isArray(lr.assignments)?lr.assignments.filter(x=>x&&x.site):null;
  if(la){const all=items.map(y=>({y,s:y.start,o:y.own?0:1})).concat(la.map(x=>({y:mk(x,true),s:+x.start,o:0})));all.sort((a,b)=>(a.s-b.s)||(a.o-b.o));items=all.map(z=>z.y);}
  const endd=isFri(day)?FRI_END:DAY_END;const mh=hr&&hr.men&&hr.men[emp]?hr.men[emp]:null;
  let en=mh&&mh.en!=null&&/^\d+$/.test(String(mh.en))?+mh.en:null;
  if(en==null){const hm=(la||[]).filter(x=>x.home&&x.end!=null).map(x=>+x.end);if(hm.length)en=Math.max(...hm);}
  if(en==null&&(!la||!la.length)){const hm=ca.filter(x=>x.home&&x.end!=null).map(x=>+x.end);if(hm.length)en=Math.max(...hm);}
  if(en==null)en=endd;const st=mh&&mh.st!=null&&/^\d+$/.test(String(mh.st))?+mh.st:null;
  const sig=items.map(y=>y.site+'~'+(y.with||'')+'~'+y.own+'~'+(y.timed?y.start:(y.own&&!y.seq)?'now':'')+'~'+(y.until==null?'':y.until)+'~'+(y.note||'')).join(',')+'|'+en+'|'+(st==null?'':st);
  return {items,en,st,sig};}
const canon=x=>JSON.stringify(Object.keys(x).sort().map(q=>[q,x[q]]));
const canonNS=x=>{const o=Object.assign({},x);delete o.start;delete o.seq;return canon(o);};
function willTell(emp,day,b,a,held){if(b.sig===a.sig)return false;const ist=day===todayK(),nm=nowMin();let cur=null,done=[];
  if(ist){const d0=new Date(day+'T00:00').getTime();const ps=(D.punches||[]).filter(p=>p&&!p.deleted&&p.who===emp&&p.in>=d0);const op=ps.filter(p=>!p.out).sort((x,y)=>y.in-x.in)[0];cur=op?op.site:null;done=[...new Set(ps.filter(p=>p.out&&p.site!==cur).map(p=>p.site))];}
  const ob=b.items.filter(x=>x.own),cb=b.items.filter(x=>!x.own),oa=a.items.filter(x=>x.own),ca=a.items.filter(x=>!x.own);let msg=false,digest=false,lead=[];
  const over=y=>ist&&y.until!=null&&y.until<=nm+1;   // 12/17: his own job whose Until has come is over (the crew's job took over)
  oa.forEach(y=>{if(over(y))return;const yb=ob.find(x=>x.site===y.site&&(x.with||'')===(y.with||''));
    if(yb&&(yb.until||'')===(y.until||'')&&(yb.note||'')===(y.note||'')&&yb.timed===y.timed&&yb.seq===y.seq&&(!y.timed||yb.start===y.start))return;
    msg=true;if(y.with&&!yb)lead.push(y.with);});
  if(ob.length&&!oa.length)msg=true;
  const away=ist&&oa.some(x=>!done.includes(x.site)&&!over(x)&&!(x.timed&&x.start>nm+1));
  const sl=x=>x.map(y=>canonNS(y)+(y.timed?y.start:'')).join(',');
  if(!away&&sl(cb)!==sl(ca)){
    if(!ca.length)msg=true;
    else if(!ist||held){if(ca.some(x=>!(ist&&done.includes(x.site)))){msg=true;digest=true;}}
    else{const ra=ca.filter(x=>!done.includes(x.site)&&x.site!==cur),rb=cb.filter(x=>!done.includes(x.site)&&x.site!==cur);const curit=ca.find(x=>x.site===cur),nxa=ra[0],nxb=rb[0];
      if(nxa&&!nxa.seq&&nxa.start<=nm+1&&nxa.start>=nm-30&&(!nxb||nxb.site!==nxa.site||nxb.seq||nxb.start<nm-30))msg=true;
      else if(nxa&&(!nxb||canonNS(nxb)!==canonNS(nxa)||(nxa.timed&&nxa.start!==nxb.start)))msg=true;
      else if(curit&&cb.some(x=>x.site===cur&&((x.until||'')!==(curit.until||'')||(x.note||'')!==(curit.note||''))))msg=true;
      else if(ra.some(x=>x.timed&&!rb.some(z=>z.site===x.site&&z.timed&&z.start===x.start)))msg=true;}}
  if(!digest&&a.en!==b.en)msg=true;if(a.st!==b.st&&a.st!=null)msg=true;
  return msg?{lead}:false;}
// who the existing rules tell about this save: {names, leaders, held} — [] = nobody · unknown = a repeat (the "every workday" rule has its own old message)
function tellWho(cid,k,B,unk){const t0=todayK();const out={names:[],leaders:[],held:false,unknown:!!unk};if(unk||k<t0||k>addD(t0,21))return out;
  out.held=!hoursOpen();const gA=x=>{const r=D.sched[x];return r&&!r.deleted?r:null;},gB=x=>B[x]||null;const me0=me().id;const fn=id=>String((D.emps.find(e=>e.id===id)||{}).name||'').split(' ')[0];
  men(cid).forEach(m=>{if(m.id===me0)return;let r=false;try{r=willTell(m.id,k,planOf(m.id,cid,k,gB),planOf(m.id,cid,k,gA),out.held);}catch(e){out.unknown=true;}
    if(r){out.names.push(fn(m.id));(r.lead||[]).forEach(cc=>D.emps.filter(e=>e.crew===cc&&(e.lead===true||e.lead==='true')&&e.id!==me0).forEach(e=>{if(!out.leaders.includes(fn(e.id)))out.leaders.push(fn(e.id));}));}});
  return out;}
// one save for a group of records, and the TRUE outcome (no popups — the card says it): ok · queued (not sent yet) · fail (the server refused / someone else changed the day)
async function saveKeys(keys){if(!keys.length)return {st:'ok'};save();let res;try{res=window.EX_saveNow?await EX_saveNow({keys:keys.map(k=>['sched',k]),waitMs:15000}):{ok:true};}catch(e){res={error:String(e&&e.message||e)};}
  let st='ok',stale=false;if(!(res&&res.ok)){if(res&&res.rejected&&res.rejected.length){st='fail';stale=res.rejected.some(x=>x.stale);if(stale&&window.EX_catchUp){try{await EX_catchUp();}catch(e){}}}else st='queued';}
  try{renderSched();}catch(e){}return {st,stale};}
// Baruch 12/17 (22 E Concord Dr, crew 4, 6:05 PM): a crew job that starts NOW (or at a set time today) takes over for EVERY man of the
// crew — also a man who had his own job for the day. His own job that is on at that time ends then (Until = the crew job's start,
// kept on his own booking, so the history shows it); his own jobs that start later are not touched. Other days: nothing changes.
async function takeOver(cid,k,B){if(k!==todayK())return;const key=cid+'|'+k;   // called only when the job was given Now or a time
  const old=((B&&B[key]&&Array.isArray(B[key].assignments))?B[key].assignments:[]).filter(a=>a&&a.site);
  const hit=crewDay(cid,k).filter(a=>a.id!=='ong'&&!a.ongoing&&!a.seq&&!a.after&&a.start!=null&&!old.some(o=>o.id===a.id&&+o.start===+a.start&&!o.seq));
  if(!hit.length)return;const T0=Math.min(...hit.map(a=>a.start));const on=a=>!a.home&&a.start<T0&&(a.end==null||a.end>T0);
  for(const m of men(cid)){const lk=loanKey(m.id,k);const L=real(loansFor(m.id,k));if(!L.some(on))continue;
    await put([lk],()=>{D.sched[lk]=loanRow(m.id,lk,L.map(a=>{if(!on(a))return a;const b=Object.assign({},a,{end:T0,until:true,remind:false});delete b.stay;return b;}),k);},'');}}
// the panel's Save for a booked job: every staged choice (ch = {note, t, d, up, rep, men}) applied to the SAME booking with the same functions as before, saved once
async function applyEdit(cid,k,ref0,ch){if(!schedCanEdit())return {st:'fail'};const B=snapDay(cid,k);BATCH=new Set();let keys=[],unk=false,bad='';
  try{const g0=gFind(cid,k,ref0);const site=g0?g0.site:((crewDay(cid,k).find(a=>a.id===ref0))||{}).site;const m0=g0?g0.men[0]:null;
    const cur=()=>{if(!g0)return ref0;const g=groups(cid,k).filter(x=>x.site===site&&x.men.includes(m0)).pop();return g?'g:'+g.site+':'+g.start:null;};
    const all=men(cid).map(m=>m.id);const part=!!ch.men&&ch.men.length>0&&ch.men.length<all.length;const toPart=!g0&&part;
    if(ch.note!=null){const r=cur();if(r)await setNote(cid,k,r,ch.note);}
    if(ch.t&&!toPart){const r=cur(),t=ch.t;if(r){if(t.kind==='start'){if(g0)await setMorning(cid,k,r);else await setTimes(cid,k,r,'',undefined);}
      else if(t.kind==='now')await goNow(cid,k,r);else if(t.kind==='after'){if(g0)await setAfter(cid,k,r,t.arg);else await setTimes(cid,k,r,'',undefined);}
      else if(t.kind==='at')await setTimes(cid,k,r,t.at||'',undefined);}}
    if(ch.t&&!toPart&&!g0&&(ch.t.kind==='now'||ch.t.kind==='at'))await takeOver(cid,k,B);
    if(ch.d){const r=cur();if(r){if(ch.d.mode==='until'){if(await setTimes(cid,k,r,undefined,ch.d.at||'')===false)bad=T('Until must be later than the start');}else await setDone(cid,k,r,ch.d.mode,ch.d.arg);}}
    for(let i=0;i<(ch.up||0);i++){const r=cur();if(r)await moveUp(cid,k,r);}
    if(ch.rep){unk=true;const r=cur();if(r)await repeatJob(cid,k,r,ch.rep);}
    if(ch.men&&ch.men.length){const sel=ch.men.length<=all.length?ch.men:all;const t=ch.t;const at=toPart&&t?(t.kind==='now'?'now':t.kind==='at'?t.at:t.kind==='after'?'after:'+t.arg:null):null;const r=cur();if(r)await menFor(cid,k,r,sel,at);}
  }catch(e){console.warn(e);}finally{keys=[...BATCH];BATCH=null;}
  if(bad){undoDay(B,keys);try{renderSched();}catch(e){}return {st:'fail',why:bad,keep:true};}
  const res=await saveKeys(keys);closeJob();try{renderSched();}catch(e){}res.who=tellWho(cid,k,B,unk);return res;}
// Baruch 12/1: a new job with everything chosen first (go now · up · time · men · note) is saved ONCE
async function addDraft(d){const cid=d.cid,k=d.k,site=d.site;const B0=snapDay(cid,k);BATCH=new Set();let keys=[],bad='';
  const UB=()=>{bad=T('Until must be later than the start');};
  try{
    // a new job inside a sent man's own part: his list, same choices, one save
    if(d.sec){const ids=(d.sel&&d.sel.length?d.sel:String(d.sec).split(','));const ref=()=>{const g=groups(cid,k).filter(x=>x.site===site&&x.men.includes(ids[0])).pop();return g?'g:'+g.site+':'+g.start:null;};
      await secAdd(cid,k,ids.join(','),site,d.tm==='now');let r=ref();
      if(r&&d.note){await setNote(cid,k,r,d.note);r=ref();}
      for(let i=0;r&&i<(d.up||0);i++){await moveUp(cid,k,r);r=ref();}
      if(r&&d.from){await setTimes(cid,k,r,d.from,undefined);r=ref();}
      if(r&&d.af)await setAfter(cid,k,r,d.af);else if(r&&d.go)await goNow(cid,k,r);else if(r&&d.w==='start'&&d.tm==='start')await setMorning(cid,k,r);
      r=ref();if(r&&d.until){if(await setTimes(cid,k,r,undefined,d.until)===false)UB();r=ref();}
      if(r&&d.done)await setDone(cid,k,r,d.done,d.ret);if(!r)bad=bad||T('The job could not be added.');}
    else{const had=new Set(crewDay(cid,k).map(a=>a.id));const all=men(cid).map(m=>m.id);const rep=d.rep||'day';
      const sel=(!had.size&&rep!=='day')?[]:(d.sel||[]).filter(x=>all.includes(x));const part=sel.length>0&&sel.length<all.length;
      const at=d.tm==='now'?'now':d.af?'after:'+d.af:d.w==='at'?d.t:(d.w==='later'?'later':(d.w==='after'&&d.a?'after:'+d.a:null));
      const gref=()=>{const g=groups(cid,k).filter(x=>x.site===site&&x.men.includes(sel[0])).pop();return g?'g:'+g.site+':'+g.start:null;};
      let ref=null;
      if(part&&!had.size){   // the crew has no job that day: the job is the men's own booking
        const f=hm2(d.from);await menNew(cid,k,{id:null,site,start:f==null?DAY_START:f,end:null,note:'',timed:f!=null},sel,at);ref=gref();
        if(ref&&d.note){await setNote(cid,k,ref,d.note);ref=gref();}}
      else{let until=d.until;
        // a crew with nothing that day: this IS the booking (this day · this week · every workday), with its hours and note
        if(!had.size){const f=hm2(d.from),u=hm2(d.until);if(u!=null&&u<=(f==null?DAY_START:f))UB();else{S={cid,k,how:rep,st:f==null?DAY_START:f,en:u==null?null:u,note:d.note||''};await saveBook(site);}d=Object.assign({},d,{note:'',from:'',up:0});until='';if(rep!=='day')d=Object.assign(d,{go:false});}
        else{S={cid,k};await saveNext(site);}
        const nw=bad?null:crewDay(cid,k).filter(a=>!had.has(a.id)&&a.site===site).pop();
        if(nw){const id=nw.id;ref=id;if(d.note)await setNote(cid,k,id,d.note);
          for(let i=0;i<(d.up||0);i++)await moveUp(cid,k,id);
          // the whole crew: From and Until together on the crew's list (the jobs after it start at its Until) · some of the men: the From now, the Until on THEIR booking below
          if(part){if(d.from)await setTimes(cid,k,id,d.from,undefined);}
          else if(d.from||until){if(await setTimes(cid,k,id,d.from||undefined,until||undefined)===false)UB();}
          if(part){await menFor(cid,k,id,sel,at);ref=gref();}else if(d.go)await goNow(cid,k,id);
          if(!part&&!bad&&(d.go||d.tm==='now'||d.tm==='at'||!!hm2(d.from)))await takeOver(cid,k,B0);}
        else if(!bad)bad=T('The job could not be added.');}
      if(ref&&!bad){
        // "With crew N": those men follow that crew for the day (kept on their own booking as with:<crew>)
        if(part&&d.with)await put(sel.map(x=>loanKey(x,k)),()=>{sel.forEach(x=>{const lk=loanKey(x,k);const L=real(loansFor(x,k)).slice().sort((a,b)=>a.start-b.start);const hit=L.filter(a=>a.site===site).pop();if(hit){D.sched[lk]=loanRow(x,lk,L.map(a=>a===hit?Object.assign({},a,{with:d.with}):a),k);}});},'');
        // Baruch 12/3 (one panel): the Time and When done answers that are not a plain start — all on the SAME new booking
        if(part&&d.w==='start'&&d.tm==='start'){await setMorning(cid,k,ref);ref=gref();}
        if(ref&&!part&&d.af&&d.tm==='after')await put([cid+'|'+k],()=>{const key=cid+'|'+k;D.sched[key]=dayRow(key,crewDay(cid,k).map(a=>a.id===ref?Object.assign({},a,{after:d.af}):a),k);},'');
        if(ref&&part&&d.until){if(await setTimes(cid,k,ref,undefined,d.until)===false)UB();ref=gref();}
        if(ref&&d.done)await setDone(cid,k,ref,d.done,d.ret);}
      else if(part&&!bad)bad=T('The job could not be added.');}
  }catch(e){console.warn(e);bad=bad||T('The job could not be added.');}finally{keys=[...BATCH];BATCH=null;}
  // Baruch 12/9: a booking that cannot be saved as it was asked is not saved in part — the day goes back to what it was and the card says why
  if(bad){undoDay(B0,keys);try{renderSched();}catch(e){}return {st:'fail',why:bad,keep:true};}
  const res=await saveKeys(keys);closeJob();try{renderSched();}catch(e){}res.who=tellWho(cid,k,B0,!!d.rep&&d.rep!=='day');return res;}
// who goes to this job: nobody picked = no change · everyone = the whole crew's job · some = only they go, the others skip it
async function menFor(cid,k,ref,sel,at){const all=men(cid).map(m=>m.id);sel=(sel||[]).filter(id=>all.includes(id));const key=cid+'|'+k;const g=gFind(cid,k,ref);
  if(!sel.length){closeJob();try{renderSched();}catch(e){}return;}
  const whole=sel.length===all.length;
  if(g){const same=g.men.length===sel.length&&g.men.every(id=>sel.includes(id));if(same){closeJob();try{renderSched();}catch(e){}return;}
    const off=g.men.filter(id=>whole||!sel.includes(id));const on=whole?[]:sel.filter(id=>!g.men.includes(id));const src0=real(loansFor(g.men[0],k)).find(y=>y.site===g.site&&y.start===g.start);const piece=src0?Object.assign({},src0):Object.assign({site:g.site,start:g.start,end:g.end,note:''},g.timed?{timed:true}:{});delete piece.id;
    const keys=off.concat(on).map(id=>loanKey(id,k)).concat(whole?[key]:[]);
    return done1(keys,()=>{gApply({site:g.site,start:g.start,men:off},k,()=>null);
      on.forEach(id=>{const lk=loanKey(id,k);D.sched[lk]=loanRow(id,lk,real(loansFor(id,k)).concat([Object.assign({},piece)]),k);});
      if(whole){let t=g.start;const cap=endOf(k)-5;const L=crewDay(cid,k).map(a=>{if(a.start<g.start)return a;if(a.start<=t){a=Object.assign({},a,{start:Math.min(t+30,cap),end:null});}t=a.start;return a;}).concat([Object.assign({site:g.site,start:g.start,end:null,note:''},g.timed?{timed:true}:{seq:true})]);D.sched[key]=dayRow(key,L,k);}});}
  if(whole){closeJob();try{renderSched();}catch(e){}return;}
  const W=crewDay(cid,k);const x=W.find(a=>a.id===ref);if(!x)return;const en=x.end==null?endOf(k):x.end;const L=dropAt(W,ref);
  await done1(sel.map(id=>loanKey(id,k)).concat([key]),()=>{menRows(cid,k,x,W,sel,at);D.sched[key]=dayRow(key,L,k);});}
// the men's own booking of job x (x = a job of the crew's list W, or a job that is only theirs): when it starts (at = 'HH:MM' · 'now' · 'later' · 'after:<site>' · null = with the day)
function menRows(cid,k,x,W,sel,at){const ref=x.id;sel.forEach(id=>{const lk=loanKey(id,k);const at0=hm2(at);const later=at==='later'&&k===todayK();const aft=typeof at==='string'&&at.indexOf('after:')===0?at.slice(6):'';const anc=aft?W.find(a=>a.site===aft&&a.id!==ref):null;let ast=anc?Math.min(anc.start+30,endOf(k)-5):null;if(anc){const used=real(loansFor(id,k)).map(a=>a.start);while(used.includes(ast)&&ast<endOf(k)-5)ast+=5;}const st=at0!=null?at0:(at==='now'&&k===todayK())?stampMin():anc?(x.timed?x.start:ast):later?Math.max(sendAt(id,k,x.start),stampMin()+60):(x.timed?x.start:sendAt(id,k,x.start));const P0=real(loansFor(id,k)).map(a=>Object.assign({},a));if(P0.length){const l=P0.slice().sort((a,b)=>a.start-b.start).pop();l.end=null;}
    const piece=Object.assign({site:x.site,start:st,end:x.until&&x.end>st?x.end:Math.max(endOf(k),st+30),note:x.note||''},(x.timed||at0!=null)?{timed:true}:{},later?{seq:true}:{},anc?Object.assign({after:aft},x.timed||at0!=null?{}:{seq:true}):{},(at0!=null&&(k!==todayK()||at0>nowMin()+2))||(anc&&x.timed&&at0==null&&(k!==todayK()||x.start>nowMin()+2))?{remind:true}:{},x.until&&x.end>st?{until:true}:{});D.sched[lk]=loanRow(id,lk,P0.concat([piece]),k);});}
// Baruch 12/9: a job for SOME of the men on a day their crew has no job is their booking only — the crew's own day (empty, or "no ongoing job this day") is not touched
const menNew=(cid,k,x,sel,at)=>done1(sel.map(id=>loanKey(id,k)),()=>menRows(cid,k,x,crewDay(cid,k),sel,at));
async function addJob(){const {cid,k,site,picked}=S;if(!picked.length){toast(T('Pick at least one man'));return;}
  const day=crewDay(cid,k);const st=day.length?day[0].start:DAY_START;const keys=picked.map(id=>loanKey(id,k));
  const ok=await put(keys,()=>{picked.forEach(id=>{const key=loanKey(id,k);D.sched[key]=loanRow(id,key,[{site,start:st,end:endOf(k),note:''}],k);});},T('Saved'));if(ok){const rm=S.rmAfter;closeShell();if(rm)await rmJob(cid,k,rm);}}

// ───────── Edit mode on the card ─────────
let ED=null;   // {cid,k}
function editCard(){if(!ED)return;const card=document.querySelector('#todayBoard .p23card[data-crew="'+ED.cid+'"]');if(!card)return;const w=card.querySelector('.p23w');if(!w)return;
  const {cid,k}=ED;const W=crewDay(cid,k);card.classList.add('p26ed');card.onclick=null;card.setAttribute('onclick','');
  let h='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:15px">'+E(crewName(cid))+'</b><button type="button" class="p26done" onclick="event.stopPropagation();P26.done()">'+E(T('Close'))+'</button></div>';
  if(W.length)h+=W.map((a,i)=>{const ad=scAddr(a.site);return '<div class="p26pc"><span class="ad"><span class="p26tp" onclick="event.stopPropagation();P26.editJob('+i+')">'+ad.a+'</span><span class="p26x" onclick="event.stopPropagation();P26.x('+i+')">✕</span></span>'
      +'<span class="hr"><span class="p26tp" onclick="event.stopPropagation();P26.editHours()">'+E(fMin(a.start))+'–'+E(fMin(a.end==null?endOf(k):a.end))+'</span></span></div>'+(W.length===1?'<div class="p23t">'+ad.b+'</div>':'');}).join('');
  else h+='<div class="p23t" style="margin-top:6px">'+E(T('No job of its own'))+'</div>';
  const G=groups(cid,k);const moved=new Set(G.flatMap(g=>g.men));const av=ids=>'<div class="sc-avs" style="margin-top:10px">'+ids.map(id=>{const m=D.emps.find(x=>x.id===id)||{};return '<span class="sc-av p26av" title="'+E(m.name)+'" onclick="event.stopPropagation();P26.editMan(\''+jsq(id)+'\')">'+scInit(m.name||'')+'</span>';}).join('')+'</div>';
  h+=av(men(cid).map(m=>m.id).filter(id=>!moved.has(id)));
  // Baruch 11/22: the men's second job looks like the crew's job — address, town, hours, its men — under a thin line; ✕, hours and job can be changed
  G.forEach((g,gi)=>{const ad=scAddr(g.site);h+='<div class="p26half"><div class="p26pc"><span class="ad"><span class="p26tp" onclick="event.stopPropagation();P26.editGroupJob('+gi+')">'+ad.a+'</span><span class="p26x" onclick="event.stopPropagation();P26.xGroup('+gi+')">✕</span></span>'
    +'<span class="hr"><span class="p26tp" onclick="event.stopPropagation();P26.editGroupHours('+gi+')">'+E(fMin(g.start))+'–'+E(fMin(g.end==null?endOf(k):g.end))+'</span></span></div><div class="p23t">'+ad.b+'</div>'+av(g.men)+'</div>';});
  w.innerHTML=h;
  const r=card.querySelector('.p23r');if(r)r.style.display='none';}
// swipe right on a crew = a blue "Send" button shows; tap it to open Send (Baruch 11/22: a swipe by mistake must not do anything)
let RS=null;
function closeRight(){if(!RS)return;const c=document.querySelector('#todayBoard .p23card[data-crew="'+RS+'"]');RS=null;if(c){c.style.transform='';const b=c.parentElement;setTimeout(()=>b.classList.remove('p26r'),200);}}
function swipeRight(){document.querySelectorAll('#todayBoard .p23c:not(.p23sub) > .p23card').forEach(card=>{const box=card.parentElement;const cid=card.dataset.crew;if(!cid||card.__p26)return;card.__p26=1;
  if(!box.querySelector('.p26snd')){const sb=document.createElement('div');sb.className='p26snd';sb.innerHTML='<span>'+E(T('Send'))+'</span>';
    sb.onclick=e=>{e.stopPropagation();closeRight();P26.sendOne(cid,boardK());};box.insertBefore(sb,box.firstChild);}
  if(RS===cid){box.classList.add('p26r');card.style.transform='translateX(104px)';}
  // a tap on the card while its Send button shows just closes it
  card.addEventListener('click',e=>{if(RS===cid){e.stopPropagation();e.preventDefault();closeRight();}},true);
  let x0=null,y0=null,dx=0,on=false;
  card.addEventListener('touchstart',e=>{if(RS&&RS!==cid)closeRight();const p=e.touches[0];x0=p.clientX;y0=p.clientY;dx=0;on=false;},{passive:true});
  card.addEventListener('touchmove',e=>{if(x0==null)return;const p=e.touches[0];const mx=p.clientX-x0+(RS===cid?104:0),my=p.clientY-y0;if(!on&&Math.abs(p.clientX-x0)>12&&Math.abs(p.clientX-x0)>Math.abs(my)*1.3&&mx>0)on=true;
    if(on){dx=Math.max(0,Math.min(130,mx));box.classList.add('p26r');card.style.transition='none';card.style.transform='translateX('+dx+'px)';}},{passive:true});
  card.addEventListener('touchend',()=>{if(on){card.__noTap=Date.now();card.style.transition='transform .18s';const open=dx>55;
      if(open){RS=cid;card.style.transform='translateX(104px)';}else{RS=null;card.style.transform='';setTimeout(()=>box.classList.remove('p26r'),200);}}x0=null;on=false;});});}

function halves(k){document.querySelectorAll('#todayBoard .p23c:not(.p23sub) > .p23card').forEach(card=>{const cid=card.dataset.crew;if(!cid||(ED&&ED.cid===cid))return;
  const blocks=[...card.querySelectorAll('.p21mv')];if(!blocks.length)return;const G=groups(cid,k);
  blocks.forEach((b,i)=>{const g=G[i];if(!g)return;const ad=scAddr(g.site);const avs=b.querySelector('.sc-avs');const pk=cid+'@'+g.site;
    b.className='p26half';b.onclick=null;b.removeAttribute('onclick');b.addEventListener('click',e=>e.stopPropagation());
    b.innerHTML='<div class="p23a"><span class="ad" onclick="event.stopPropagation();P23.pv(\''+jsq(pk)+'\')">'+ad.a+'</span></div><div class="p23t">'+ad.b+'</div><div class="p23hr">'+E(fMin(g.start))+'–'+E(fMin(g.end==null?endOf(k):g.end))+'</div>';
    if(avs)b.appendChild(avs);});});}
const _rdb=renderDayBoard;renderDayBoard=function(){const r=_rdb.apply(this,arguments);try{
    const k=boardK();if(ED&&ED.k!==k)ED=null;editCard();halves(k);
    /* Baruch 12/1: Send is on the card itself (Add job · Men · Go now · Time) — no swipe right */}catch(e){console.warn(e);}return r;};

// ⋯ on a crew: Edit · Add another job · Copy (on a computer, where there is no swipe: also Send to another job and Stay late)
P21.book=(cid,k)=>P26.one(cid,k);
const noTouch=()=>!('ontouchstart' in window)&&!(navigator.maxTouchPoints>0);
P23.crewMenu=(cid,k)=>{const own=real(slotAsgs(cid+'|'+k));const rows=[].concat([
    {l:E(T('Book or change a job')),s:E(T('the app sees if it is a new job, a change, or an added job')),on:"P26.one('"+jsq(cid)+"','"+k+"')"},
    {l:E(T('Copy')),s:E(T("this crew's day to other days")),on:"P21.copy('"+jsq(cid)+"','"+k+"')"},
    {l:E(T('Same as yesterday')),s:E(fmtDay(addD(k,-1)))+' → '+E(fmtDay(k))+' · '+E(T('every crew')),on:"EX_sameAsPrev('"+k+"')"}]);
  if(noTouch()){rows.push({l:E(T('Send to another job')),on:"P26.sendOne('"+jsq(cid)+"','"+k+"')"});
    if(k===todayK()&&window.P9L){const late=lateIds(cid).length>0;rows.push({l:E(T(late?'Send home':'Stay late')),on:"P23.late('"+jsq(cid)+"')"});}}
  ask(crewName(cid)+(own.length?' · '+scAddr(own[0].site).a.replace(/&amp;/g,'&'):''),'<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">'+rows.map(r=>'<button class="btn sec2" type="button" style="text-align:left" onclick="hide(\'m-ask\');'+r.on+'">'+r.l+(r.s?'<div style="font-size:12px;font-weight:400;color:var(--g4)">'+r.s+'</div>':'')+'</button>').join('')+'</div>',null);
  const ok=document.getElementById('askOk');if(ok&&ok.parentNode)ok.parentNode.style.display='none';};

// Baruch 12/3: "Repeat" is back on a booked job (the only job of the crew that day): this day / this week / every workday,
// and an ongoing job can be stopped from the card ("Stop after today" on today, "Stop from this day" on a later day).
async function repeatJob(cid,k,ref,how){if(!schedCanEdit())return;const L=real(slotAsgs(cid+'|'+k)).sort((a,b)=>a.start-b.start);const a=L.find(x=>x.id===ref)||L[0];if(!a)return;
  const isOng=!!ruleOn(cid,k)&&!D.sched[cid+'|'+k];if(how==='day'){if(isOng)return stopAt(cid,k,0,a);return;}
  if(how==='ong'&&isOng)return;const keep=S;S={cid,k,how,st:a.start,en:a.end==null?null:a.end,note:a.note||''};try{await saveBook(a.site);}finally{S=keep;}try{renderSched();}catch(e){}}
function stopAt(cid,k,keepDay,only){const r=ruleOn(cid,k);if(!r)return;const nm=(siteName(r.site)||'').split(',')[0];const to=keepDay?k:addD(k,-1);
  askConfirm(T('Stop')+' '+nm+' '+T('every workday')+'? '+(keepDay?T('Today stays. From tomorrow on, this crew has no job of its own'):T('From')+' '+fmtDay(k)+' '+T('on, this crew has no job of its own'))+'.',async()=>{const ck='ONG:'+cid+':'+r.ruleId;const key=cid+'|'+k;const keys=[ck];if(only)keys.push(key);
    await put(keys,()=>{if((r.from||'')>to)delete D.sched[ck];else D.sched[ck]=Object.assign({},D.sched[ck],{to,rev:(r.rev||0)+1,by:me().id,at:Date.now()});
      if(only)D.sched[key]=dayRow(key,[{site:only.site,start:only.start,end:only.end==null?endOf(k):only.end,note:only.note||''}],k);},T('Saved'));try{renderSched();}catch(e){}},T('Stop it'));}
// Baruch 12/3: a man's job can be switched in place between "stays at that job" and "follows crew N all day" (no delete + add)
async function setWith(cid,k,ref,crewId){if(!schedCanEdit())return;const g=gFind(cid,k,ref);if(!g)return;const fn=a=>{const o=Object.assign({},a);if(crewId)o.with=crewId;else delete o.with;return o;};
  await done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,fn));try{renderSched();}catch(e){}}
// Baruch 12/3 (one panel): the "When done" row — ONE answer on the same booking, changed in place (crew job or men's job):
// done = until it is done, then the next job on the list (nothing stored) · stays = same, at that job (not following another crew) ·
// all = all day (stay:true) · crew = back to the crew when done (stay:false) · back = back to <job> when done (open + ret, the old "Done, back to") · follows = with crew N all day
async function setDone(cid,k,ref,mode,arg){if(!schedCanEdit())return;const fn=a=>{const o=Object.assign({},a);delete o.open;delete o.ret;delete o.stay;if(o.until){o.until=false;o.end=null;}
    if(mode==='follows')o.with=arg;else delete o.with;
    if(mode==='all')o.stay=true;else if(mode==='crew')o.stay=false;else if(mode==='back'){o.open=true;o.ret=arg;}return o;};
  const g=gFind(cid,k,ref);if(g)return done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,fn));
  const W=crewDay(cid,k);if(!W.some(a=>a.id===ref))return;return cPut(cid,k,W.map(a=>a.id===ref?fn(a):a));}
// Baruch 12/3: "From the morning" on a man's job that was booked for later — same job, same men, only the when changes
async function setMorning(cid,k,ref){if(!schedCanEdit())return;const g=gFind(cid,k,ref);if(!g)return;const st0=(()=>{try{return crewHours(cid,k).st;}catch(e){return DAY_START;}})();
  const fn=a=>{const o=Object.assign({},a,{start:st0});delete o.seq;delete o.after;delete o.timed;delete o.remind;return o;};
  await done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,fn));try{renderSched();}catch(e){}}
// Baruch 12/3: on a man's own job — "All day here" (stay:true) or "Back to the crew when done" (stay:false); his Home, his schedule page and the card follow it
async function setStay(cid,k,ref,v){if(!schedCanEdit())return;const g=gFind(cid,k,ref);if(!g)return;const fn=a=>Object.assign({},a,{stay:!!v});
  await done1(g.men.map(m=>loanKey(m,k)),()=>gApply(g,k,fn));try{renderSched();}catch(e){}}
window.P26={winOf,atStart,atCheck,atBlock,twHtml,twCss,saveEdit:(c,k,r,ch)=>applyEdit(c,k,r,ch),tellWho,keep:n=>{KEEP=n;},setDone:(c,k,i,m,a)=>setDone(c,k,i,m,a),setStay:(c,k,i,v)=>setStay(c,k,i,v),setMorning:(c,k,i)=>setMorning(c,k,i),setWith:(c,k,i,w)=>setWith(c,k,i,w),repeat:(c,k,i,h)=>repeatJob(c,k,i,h),stopAt:(c,k,kd)=>stopAt(c,k,kd),setAfter,
  edit:(cid,k)=>{ED={cid,k};renderSched();setTimeout(()=>{const c=document.querySelector('#todayBoard .p23card[data-crew="'+cid+'"]');if(c)try{c.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}},50);},
  done:()=>{ED=null;renderSched();},
  editJob:i=>{const {cid,k}=ED;openSheet({mode:'job',cid,k,i,one:crewDay(cid,k).length<=1});},
  editHours:()=>{const {cid,k}=ED;const W=crewDay(cid,k);openSheet({mode:'hours',cid,k,st:W.length?W[0].start:DAY_START,en:W.length?(W[W.length-1].end==null?endOf(k):W[W.length-1].end):endOf(k)});},
  editMan:id=>{const {cid,k}=ED;openSheet({mode:'man',cid,k,emp:id,when:'all'});},
  x:i=>{const {cid,k}=ED;const W=crewDay(cid,k);const a=W[i];if(!a)return;askConfirm(T('Take this job off?')+' ('+(siteName(a.site)||'').split(',')[0]+', '+fmtDay(k)+')',()=>removeJob(cid,k,i),T('Take off'));},
  add:(cid,k)=>openSheet({mode:'add',cid,k,site:'',picked:[]}),
  next:(cid,k)=>openSheet({mode:'next',cid,k}),
  nextSite:(c,k,s)=>nextSite(c,k,s),rm:(c,k,i)=>rmJob(c,k,i),goNow:(c,k,i)=>goNow(c,k,i),setTimes:(c,k,i,f,u)=>setTimes(c,k,i,f,u),setNote:(c,k,i,v)=>setNote(c,k,i,v),up:(c,k,i)=>moveUp(c,k,i),ownAdd:(c,k,e,s2)=>ownAdd(c,k,e,s2),secAdd:(c,k,e,s2)=>secAdd(c,k,e,s2),ownBack:(e,k)=>ownBack(e,k),manHours,crewHours,setHours:(c,k,st,en,sel)=>setHours(c,k,st,en,sel),menFor:(c,k,r,sel,at)=>menFor(c,k,r,sel,at),addDraft:d=>addDraft(d),setTime:(c,k,i,v)=>setTime(c,k,i,v),
  pickMen:(cid,k,id)=>{const a=crewDay(cid,k).find(x=>x.id===id);if(a)openSheet({mode:'add',cid,k,site:a.site,picked:[],rmAfter:crewDay(cid,k).length>1?id:null});},
  recent:(cid,k)=>recent(cid,k),find:q=>D.sites.filter(s=>s&&!s.deleted&&!s.mergedInto&&!s.tgone&&(typeof siteNameHas==='function'?siteNameHas(s,q):String(s.name||'').toLowerCase().includes(q))),
  set:(key,v)=>{if(key==='site'){S.site=v||null;S.picked=[];}else S[key]=v;if((key==='when'||key==='from')&&v==='at'&&S.at==null)S.at=atDef();if(key==='until'&&v==='home'&&S.home==null)S.home=endOf(S.k)-60;if(key==='who'&&v==='crew')S.picked=[];if(S.mode==='one'&&(S.who==='people'||S.from!=='day'))S.how='day';draw();},
  one:(cid,k)=>{if(!schedCanEdit())return;openSheet(Object.assign({mode:'one',cid,k,who:'crew',picked:[],at:null,until:'day',home:null,how:'day',note:'',then:'back',late:'no',back:null,site:null},oneDefaults(cid,k)));},
  note:v=>{S.note=v;},
  go:()=>{if(S&&S.mode==='one'&&S.site)return saveOne(S.site);},
  sendOne:(cid,k)=>{if(!schedCanEdit())return;openSheet(Object.assign({mode:'one',cid,k,who:'crew',picked:[],at:null,until:'day',home:null,back:null,how:'day',note:'',then:'back',late:'no',site:null},{from:k===todayK()?'now':'at'}));},
  stopRule:()=>{const {cid,k}=S;const r=ruleOn(cid,k);if(!r)return;const nm=(siteName(r.site)||'').split(',')[0];
    askConfirm(T('Stop')+' '+nm+' '+T('every workday')+'? '+T('From')+' '+fmtDay(k)+' '+T('on, this crew has no job of its own')+'.',async()=>{const ck='ONG:'+cid+':'+r.ruleId;
      const ok=await put([ck],()=>{if((r.from||'')>=k)delete D.sched[ck];else D.sched[ck]=Object.assign({},D.sched[ck],{to:addD(k,-1),rev:(r.rev||0)+1,by:me().id,at:Date.now()});},T('Saved'));if(ok)closeShell();},T('Stop it'));},
  finish:(cid,k,send)=>{const now=Math.max(DAY_START,Math.floor(stampMin()/5)*5);const key=cid+'|'+k;const W=crewDay(cid,k);const o=W.find(a=>a.open);const ids=men(cid).map(m=>m.id).filter(id=>real(loansFor(id,k)).some(a=>a.open));
    const fix=L=>{const out=[];L.forEach(a=>{if(a.open){const r=send?null:a.ret;out.push(Object.assign({},a,{end:Math.max(a.start+5,now),open:false,ret:undefined,home:false}));if(r&&endOf(k)>now)out.push({site:r,start:Math.max(a.start+5,now),end:endOf(k),note:''});}else out.push(a);});return out;};
    put([key].concat(ids.map(id=>loanKey(id,k))),()=>{if(o)D.sched[key]=dayRow(key,fix(W),k);ids.forEach(id=>{const lk=loanKey(id,k);D.sched[lk]=loanRow(id,lk,fix(real(loansFor(id,k))),k);});},T('Saved')).then(ok=>{if(ok&&send)P21.send(cid,k,{when:'now'});});},
  at:v=>{S.at=hhmm2min(v);const e=document.getElementById('p26tw');if(e)e.innerHTML=twH();},
  atUse:v=>{S.at=hhmm2min(v);const sc=document.querySelector('.p26sh');const t=sc?sc.scrollTop:0;draw();if(sc)sc.scrollTop=t;},
  q:v=>{S.q=v;const l=document.getElementById('p26list');if(l)l.innerHTML=jobList();},
  pick:id=>{const i=S.picked.indexOf(id);if(i>=0)S.picked.splice(i,1);else S.picked.push(id);draw();},
  job:id=>{if(S.mode==='one'){S.site=id;const sc=document.querySelector('.p26sh');const t=sc?sc.scrollTop:0;draw();if(sc)sc.scrollTop=t;return;}if(S.mode==='next')return saveNext(id);if(S.mode==='book')return saveBook(id);if(S.mode==='gjob')return saveGroup(S.g,a=>Object.assign(a,{site:id}));if(S.mode==='job')return saveJob(id);if(S.mode==='man')return saveMan(id);if(S.mode==='add'){S.site=id;S.q='';draw();}},
  tm:(f,v)=>{const m=hhmm2min(v);if(m!=null)S[f]=m;},
  close:()=>closeShell(),
  editGroupJob:i=>{const {cid,k}=ED;const g=groups(cid,k)[i];if(g)openSheet({mode:'gjob',cid,k,g});},
  editGroupHours:i=>{const {cid,k}=ED;const g=groups(cid,k)[i];if(g)openSheet({mode:'hours',cid,k,g,st:g.start,en:g.end==null?endOf(k):g.end});},
  xGroup:i=>{const {cid,k}=ED;const g=groups(cid,k)[i];if(!g)return;askConfirm(T('Take this job off?')+' ('+(siteName(g.site)||'').split(',')[0]+') — '+T('the men go back to the crew'),()=>{S={k};saveGroup(g,()=>null);},T('Take off'));},
  hoursOk:()=>{const st=hhmm2min((document.getElementById('p26st')||{}).value),en=hhmm2min((document.getElementById('p26en')||{}).value);if(st==null||en==null||en<=st)return;if(S.g)return saveGroup(S.g,a=>Object.assign(a,{start:st,end:en}));saveHours(st,en);},
  manBack:()=>manBack(),addOk:()=>addJob()};
})();
