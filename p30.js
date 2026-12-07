/* Electrix USA — p30: every task is its own page (Baruch: "every task is a separate chat and task").
   Open a task -> a full-screen page: red header (logo bulb + title), the task card (status, Who / Where / Due / Goes under, small toggles,
   action buttons), and under it ONLY that task's chat (the existing per-task chat: same people, same storage, same notifications).
   New task -> the same page: a card + a composer with a round red talk button; the words become the task and the AI fills the card
   (existing JF / p29 rules). Nothing is ever sent without tapping Send task.
   The old #m-jobd detail sheet and the old #m-job form markup are gone; ids p29 / p10 / the tests rely on are kept (#jAssign, #jSite, #jDesc, #jDue, #jPri ...).
   Off: not possible (the old markup is gone) — a failed open falls back to the old openJobDetail chain.  */
(function(){
const $=id=>document.getElementById(id);
const tt=x=>{try{return typeof t==='function'?t(x):x;}catch(e){return x;}};
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ME=()=>{try{return me();}catch(e){return null;}};
const J=id=>(D.jobs||[]).find(x=>x&&x.id===id);
const first=id=>String(nameOf(id)||'').split(' ')[0];
const fmt=(k,v)=>String(tt(k)).replace(/\{(\w+)\}/g,(a,n)=>v&&v[n]!=null?v[n]:'');

/* ───── words (Spanish; the English text is the key) ───── */
const L30={'Task':'Tarea','New':'Nueva','Say it or type it':'Dilo o escríbelo','Understood. Check it and send.':'Entendido. Revísalo y envíalo.','Understanding…':'Entendiendo…',
 'Sent':'Enviada','seen':'vista','For you':'Para ti','Open':'Abierta','Done · waiting for you':'Hecha · te toca revisarla','Done · checked':'Hecha · revisada','Done · checked by you':'Hecha · revisada por ti','Done · waiting for {n} to check it':'Hecha · {n} debe revisarla',
 'Repeats':'Se repite','next':'siguiente','Cancelled':'Cancelada','{a} of {b} done':'{a} de {b} listos','Send on':'Enviar a otro','Check it':'Revisar','Not done yet':'Todavía no','Reopen':'Reabrir','More':'Más','Less':'Menos','Photo needed':'Foto necesaria','I check it':'Yo lo reviso','Priority':'Prioridad','Repeat':'Repetir',
 'Goes under':'Va en','No date':'Sin fecha','None':'Ninguno','Add':'Agregar','Who':'Quién','Where':'Dónde','Due':'Fecha','Type':'Tipo','Save':'Guardar','Cancel':'Cancelar','Pick date and time':'Elegir fecha y hora',
 'Only messages about this task':'Solo mensajes sobre esta tarea','Message about this task':'Mensaje sobre esta tarea','Quick answers':'Respuestas rápidas','On my way':'Voy en camino','Need material':'Necesito material','Can\'t today':'Hoy no puedo',
 '{n} sent this task to {x}':'{n} envió esta tarea a {x}','{n} saw it':'{n} la vio','{n} added {c} photo(s)':'{n} agregó {c} foto(s)','{n} marked it done':'{n} la marcó como hecha','{n} cancelled it':'{n} la canceló','{n} checked it':'{n} la revisó','{n} did their part':'{n} hizo su parte',
 'moved the due date to':'cambió la fecha a','changed the job to':'cambió el trabajo a','changed the type to':'cambió el tipo a','sent this task on to':'pasó esta tarea a','marked it priority':'la marcó prioritaria','removed the priority':'quitó la prioridad','You':'Tú','you':'ti',
 'due':'para el','From':'De','Crew · tap to see the men':'Cuadrilla · toca para ver','crew only':'solo por la cuadrilla','{n} men':'{n} hombres','Stop repeating':'Dejar de repetir','Repeats until you stop it':'Se repite hasta que lo detengas','Waiting for a reply…':'Esperando respuesta…','Cancel task — not needed':'Cancelar tarea — no hace falta','Move to top':'Mover arriba','Back in order':'Volver al orden',
 'Mic not available here — type it, or use the keyboard mic':'El micrófono no está disponible aquí — escríbelo o usa el micrófono del teclado','Listening…':'Escuchando…','Voice note':'Nota de voz','Talk':'Hablar','Send task':'Enviar tarea','Back':'Atrás','Text':'Texto','Show less':'Ver menos','Show all':'Ver todo','Photos':'Fotos','Nothing found':'No se encontró nada',
 'Type a name or crew to add…':'Escriba un nombre o cuadrilla…','Untick who should not get it':'Quite a quien no debe recibirlo','Me':'Yo','Pick at least one person':'Elige al menos una persona','Book it':'Reservar','Task updated':'Tarea actualizada','Yes — task for Matty':'Sí — tarea para Matty','No temp service':'Sin servicio temporal','Done':'Hecho','Photo':'Foto','Cancelled by':'Cancelada por','Yesterday':'Ayer','yourself':'ti mismo','and':'y','You made this task for {x}':'Hiciste esta tarea para {x}','You sent this task to {x}':'Enviaste esta tarea a {x}','Show details':'Ver detalles','Hide details':'Ocultar detalles','Attach':'Adjuntar','Photo or camera':'Foto o cámara','Video':'Video','File':'Archivo','Message':'Mensaje','Cancelled by ':'Cancelada por ','Undo':'Deshacer','Back now':'Volver ya','back on':'vuelve el'};
try{if(typeof ES==='object')Object.keys(L30).forEach(k=>{if(!(k in ES))ES[k]=L30[k];});}catch(e){}
const T=s=>{try{return (typeof lang==='function'&&lang()==='es'&&L30[s])||tt(s);}catch(e){return s;}};
const TF=(k,v)=>String(T(k)).replace(/\{(\w+)\}/g,(a,n)=>v&&v[n]!=null?v[n]:'');

/* ───── icons (the app's outline style) and the logo bulb ───── */
const P='fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const IC30={
 who:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',site:'<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
 due:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',type:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',chev:'<path d="M9 6l6 6-6 6"/>',
 photo:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',up:'<path d="M12 19V5M6 11l6-6 6 6"/>',
 check:'<path d="M5 12l5 5 9-10"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',flag:'<path d="M5 21V4M5 5h12l-2 4 2 4H5"/>',
 repeat:'<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',clip:'<path d="M21.4 11.1l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>',
 pdf:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 13h5M10 17h5"/>',video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',tpl:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M9 9v11"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',more:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'};
const ico=(k,s)=>'<svg aria-hidden="true" class="tpi" width="'+(s||16)+'" height="'+(s||16)+'" viewBox="0 0 24 24" '+P+'>'+(IC30[k]||'')+'</svg>';
/* THE LOGO — one function. mode 'disc': white disc with the red bulb lying on its side (header). mode 'line': red outline (inline lines).
   Swap this one function for the real logo file later (e.g. return '<img src="icon-192.png" ...>'). */
function bulb(size,mode,anim){size=size||30;anim=anim||(mode==='line'?'':'lit');
  /* Baruch 12/6: "not the same nice bulb that is in our logo… I want the actual bulb, in the red, not with the round" —
     these are the exact outlines from logo-light.svg (glass, base, and the highlight arc cut out), drawn with no disc behind:
     white on the red header, red (currentColor) on the page. */
  const G='M70.113 27.793C70.105 27.98 69.953 28.137 69.762 28.141 67.227 28.238 66.801 30.383 64.031 30.293 61.605 30.215 59.707 28.188 59.785 25.766 59.863 23.344 61.891 21.441 64.313 21.52 67.098 21.609 67.371 23.777 69.895 24.035 70.086 24.055 70.227 24.219 70.219 24.406Z';
  const H='M64.281 22.484C62.391 22.422 60.809 23.91 60.746 25.797 60.738 25.988 60.891 26.148 61.082 26.156 61.277 26.164 61.438 26.012 61.445 25.816 61.492 24.316 62.754 23.133 64.258 23.18 64.449 23.188 64.613 23.035 64.617 22.844 64.625 22.652 64.473 22.488 64.281 22.484Z';
  const Bs='M71.379 27.758C71.371 27.992 71.176 28.176 70.941 28.168 70.703 28.16 70.52 27.965 70.527 27.73L70.633 24.496C70.641 24.262 70.836 24.078 71.07 24.086 71.305 24.094 71.492 24.289 71.484 24.523Z';
  return '<svg class="tpbulb'+(mode==='line'?' line':'')+(anim?' '+anim:'')+'" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="59 19.6 13.2 12.6" style="flex:none;overflow:visible" fill="'+(mode==='line'?'currentColor':'#fff')+'"><path fill-rule="evenodd" d="'+G+H+'"/><path d="'+Bs+'"/></svg>';}
function fillIcons(root){(root||document).querySelectorAll('[data-i]').forEach(e=>{if(!e._ic){e._ic=1;const k=e.getAttribute('data-i');const s=e.classList.contains('tpmic')||e.classList.contains('tpsend')||e.classList.contains('tpci')?22:16;e.insertAdjacentHTML('afterbegin',ico(k,s));}});
  (root||document).querySelectorAll('[data-bulb]').forEach(e=>{if(!e._bl){e._bl=1;e.innerHTML=bulb(+e.dataset.bulb||30,e.dataset.mode||'disc',e.dataset.anim||'');}});}

/* ───── data helpers ───── */
const TYPES=[['field','Field'],['insp','Inspections'],['bill','Billing'],['mat','Material'],['orr','O&R'],['pay','Payroll'],['est','Estimates'],['coll','Collections'],['other','Other']];
const typeOf=j=>{try{return window.P10_typeOf?P10_typeOf(j):(j.kind||'other');}catch(e){return j.kind||'other';}};
const typeLab=k=>{const x=TYPES.find(y=>y[0]===k);return x?tt(x[1]):'';};
const officeL=m=>{try{return !!(window.P10_officeList&&P10_officeList(m));}catch(e){return false;}};
const isMine=(j,m)=>{try{return has(j,m.id)||(m.crew&&has(j,m.crew));}catch(e){return false;}};
const boss=m=>!!m&&(m.role==='owner'||m.role==='manager'||!!m.all||(m.role==='office'&&m.title==='Payroll'));
const crewIds=j=>tos(j).filter(id=>(D.crews||[]).some(c=>c.id===id));
const crewMen=j=>{const out=[];crewIds(j).forEach(id=>(D.emps||[]).filter(e=>e.crew===id&&!e.inactive).forEach(e=>out.push(e.id)));return [...new Set(out)];};
const canMove=(j,m)=>j.status!=='done'&&(m.role==='owner'||m.role==='manager'||!!m.all||j.from===m.id||has(j,m.id)||has(j,m.crew));
const canCancel=(j,m)=>!!j&&!!m&&!j.deleted&&(boss(m)||m.role==='office'||j.from===m.id||isMine(j,m));
const RO=()=>{try{return bRO();}catch(e){return false;}};
const dueLabel=j=>{if(j.dueAt&&!j.due){try{return new Date(j.dueAt).toLocaleString(LOC(),{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});}catch(e){}}return j.due?tt(j.due):'';};
const whoLabel=id=>{const m=ME();const c=(D.crews||[]).find(x=>x.id===id);return c?c.name:(m&&id===m.id?T('Me'):nameOf(id));};
const hhmm=ts=>{try{return chatWhen(ts);}catch(e){return '';}};

/* ───── state of the open task page ───── */
const S={id:null,ed:null,more:false,men:false,exp:false,txt:false,sig:'',sent:false};
const TP=window.TP={S,bulb,open:null,refresh:null};

/* ───── the status line of the card ───── */
function statusTxt(j,m){
  if(j.cancel)return tt('Cancelled');
  if(j.status==='done'){
    if(j.check&&j.chk==='ok')return j.chkBy===m.id||j.from===m.id?T('Done · checked by you'):T('Done · checked');
    if(j.check&&j.chk==='wait')return j.from===m.id?T('Done · waiting for you'):TF('Done · waiting for {n} to check it',{n:first(j.from)});
    return tt('Done');}
  if(j.each){const P=crewMen(j);if(P.length){const n=P.filter(x=>j['done_'+x]).length;return TF('{a} of {b} done',{a:n,b:P.length});}}
  const mine=isMine(j,m)&&j.from!==m.id;
  if(mine)return T('For you');
  if(j.from===m.id){let seen=0;try{if(seesTicks(j,m))taskPeople(j).forEach(id=>{const s=j['seen_'+id];if(s&&(!seen||s<seen))seen=s;});}catch(e){}
    const all=(()=>{try{return taskPeople(j).length&&taskPeople(j).every(id=>j['seen_'+id]);}catch(e){return false;}})();
    return T('Sent')+(all&&seen?' · '+T('seen')+' '+fmtT(seen):'');}
  return T('Open');}

/* ───── the grey lines in the chat: ONLY from data that already exists + the stored "what changed" entries ───── */
function sysText(x,m){const you=x.by===m.id;const n=you?T('You'):first(x.by);const v=x.val||'';
  if(x.sys==='pri')return n+' '+T(v==='1'?'marked it priority':'removed the priority');
  if(x.sys==='who'){const ids=String(v).split(',').filter(Boolean);const ok=ids.length&&ids.every(id=>(D.crews||[]).some(c=>c.id===id)||(D.emps||[]).some(e=>e.id===id));
    if(ok)return n+' '+T('sent this task on to')+' '+nameListFor(ids,x.by,m);}
  const key={due:'moved the due date to',site:'changed the job to',kind:'changed the type to',who:'sent this task on to'}[x.sys];
  if(!key)return String(x.text||'');
  let show=v;if(x.sys==='site')show=v?String(siteName(v)).split(',')[0]:T('None');else if(x.sys==='kind')show=typeLab(v)||v;
  return n+' '+T(key)+' '+show;}
function events(j,m){const E=[];const nm=id=>id===m.id?T('You'):first(id);
  const ppl=taskPeople(j);
  E.push({ts:j.ts||0,k:'sent',text:sentTxt(j,m)});
  try{if(seesTicks(j,m))ppl.forEach(id=>{const s=j['seen_'+id];if(s&&id!==m.id)E.push({ts:s,k:'seen'+id,text:TF('{n} saw it',{n:first(id)})});});}catch(e){}
  const imgMsgs=chatMsgs(j).filter(x=>x.kind==='file'&&x.fk==='img');   // a photo added from the bar is ALSO a chat picture: no second grey line for it
  const ph={};(j.photos||[]).forEach(p=>{if(!p||!p.ts)return;if(p.by===j.from&&Math.abs(p.ts-(j.ts||0))<6000)return;if(imgMsgs.some(x=>x.by===p.by&&Math.abs((x.ts||0)-p.ts)<90000))return;const k=(p.by||'')+':'+Math.floor(p.ts/300000);(ph[k]=ph[k]||{by:p.by,ts:p.ts,n:0}).n++;});
  Object.keys(ph).forEach(k=>{const p=ph[k];E.push({ts:p.ts,k:'ph'+k,text:TF('{n} added {c} photo(s)',{n:nm(p.by),c:p.n}).replace('(s)',p.n>1?'s':'')});});
  Object.keys(j).forEach(k=>{if(k.startsWith('done_')&&j[k]&&j.each){const id=k.slice(5);E.push({ts:j[k],k:k,text:TF('{n} did their part',{n:nm(id)})});}});
  if(j.status==='done'&&j.doneAt)E.push({ts:j.doneAt,k:'done',text:TF(j.cancel?'{n} cancelled it':'{n} marked it done',{n:nm(j.cancel&&j.cancelBy?j.cancelBy:j.doneBy)})});
  if(j.chk==='ok'&&j.chkAt)E.push({ts:j.chkAt,k:'chk',text:TF('{n} checked it',{n:nm(j.chkBy)})});
  return E.map(e=>Object.assign(e,{text:e.text}));}
/* grey-line time: today -> time only; yesterday -> "Yesterday 6:20 PM"; older -> "Dec 2" */
function whenTxt(ts){if(!ts)return '';const d=new Date(ts),n=new Date();const day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();const diff=Math.round((day(n)-day(d))/86400000);
  if(diff<=0)return fmtT(ts);if(diff===1)return T('Yesterday')+' '+fmtT(ts);try{return d.toLocaleDateString(LOC(),{month:'short',day:'numeric'});}catch(e){return '';}}
const evHtml=(txt,ts)=>'<div class="tpev">'+esc(txt)+(ts?' · '+esc(whenTxt(ts)):'')+'</div>';
/* "you and Shia": the viewer first; when the viewer is also the sender he is "yourself", never "Me"/"you" in the middle of a list */
function nameListFor(ids,actor,m){const out=[];let me_=false;(ids||[]).forEach(id=>{const c=(D.crews||[]).find(x=>x.id===id);if(c)out.push(c.name);else if(id===m.id)me_=true;else out.push(first(id));});
  if(me_)out.unshift(actor===m.id?T('yourself'):T('you'));
  return out.length>1?out.slice(0,-1).join(', ')+' '+T('and')+' '+out[out.length-1]:(out[0]||'');}
function sentTxt(j,m){const x=nameListFor(tos(j),j.from,m);
  if(j.from===m.id)return tos(j).includes(m.id)?TF('You made this task for {x}',{x}):TF('You sent this task to {x}',{x});
  return TF('{n} sent this task to {x}',{n:first(j.from),x});}
const live=j=>S.id&&j&&j.id===S.id&&$('m-jobd')&&!$('m-jobd').classList.contains('hid');
{const _cl=window.chatListHtml||chatListHtml;
 const f=function(j){if(!live(j))return _cl.apply(this,arguments);const m=ME();const group=chatPeople(j).length>2;const it=[];
   chatMsgs(j).forEach(x=>{if(x.task)return;it.push({ts:x.ts||0,w:x.sys==='who'?x.by:'',b:x.sys?'':(x.by||'?'),mine:x.by===m.id,st:!x.sys&&x.by===m.id?msgState(j,x):-1,h:x.sys?evHtml(sysText(x,m),x.sys==='who'?x.ts:0):bubbleHtml(j,x,group)});});
   events(j,m).forEach(e=>it.push({ts:e.ts,h:evHtml(e.text,e.ts)}));
   it.sort((a,b)=>a.ts-b.ts);
   const out=[];it.forEach(x=>{const p=out[out.length-1];if(x.w&&p&&p.w===x.w&&x.ts-p.ts<=120000)out[out.length-1]=x;else out.push(x);});   // "sent on" again within 2 minutes by the same person = ONE line, the final recipients
   /* grouped (design C): messages in a row from one person within 10 minutes stick together; time + ticks only once, under the last one */
   return out.map((x,i)=>{if(!x.b)return x.h;const n=out[i+1];if(n&&n.b===x.b&&n.ts-x.ts<=600000)return x.h.replace('<div class="cb ','<div class="cb cg ');
     return x.h+'<div class="cgm '+(x.mine?'me':'them')+'">'+chatWhen(x.ts)+(x.mine?tickSvg(x.st):'')+'</div>';}).join('');};
 window.chatListHtml=f;try{chatListHtml=f;}catch(e){}}
{const _cs=window.chatSig||chatSig;
 const f=function(j){const r=_cs.apply(this,arguments);if(!live(j))return r;const m=ME();return r+'|'+events(j,m).map(e=>e.k+e.ts+e.text).join(',')+'|'+(j.chk||'')+(j.cancel?'c':'');};
 window.chatSig=f;try{chatSig=f;}catch(e){}}
/* the three quick answers are stored in English (readable by everyone, by old phones too) and shown in the reader's language */
const QA=['On my way','Need material','Can\'t today'];
{const _bh=window.bubbleHtml||bubbleHtml;const f=function(j,msg,group){if(msg&&msg.text&&QA.includes(msg.text)&&typeof lang==='function'&&lang()==='es')msg=Object.assign({},msg,{text:T(msg.text)});return _bh.call(this,j,msg,group);};
 window.bubbleHtml=f;try{bubbleHtml=f;}catch(e){}}

/* ───── a stored "what changed" entry: one more m_<id> message with an extra field. An OLD phone shows it as an ordinary message from the person (text is a full sentence), never as a blank. ───── */
const SYS={due:'moved the due date to',site:'changed the job to',kind:'changed the type to',who:'sent this task on to',pri1:'marked it priority',pri0:'removed the priority'};
function sysAdd(j,ev,val,show){const m=ME();const id=nid('cm');const key=ev==='pri'?'pri'+(val==='1'?'1':'0'):ev;
  j['m_'+id]={by:m.id,ts:Date.now(),text:first(m.id)+' '+SYS[key]+(show?' '+show:''),sys:ev,val:String(val==null?'':val)};}

/* ───── header + card ───── */
const titleOf=j=>{const x=String(jobText(j)||'').replace(/^O&R · [^:]*: /,'').split(/\n/)[0].trim();return x||String(j.desc||'').split(/\n/)[0]||tt('Task');};
function headHtml(j,m){
  /* Baruch 12/6: "I don't like that the name of the task is up in the red area, it's too much… I will do the kind of task it is, and the job address."
     The red bar shows the kind (Inspection, Material, O&R… or just Task) and under it the job's address; the task's own words are the first thing in the card. */
  const k=typeOf(j);const kind=(k&&k!=='other'&&typeLab(k))||T('Task');
  const addr=j.site?String(siteName(j.site)).split(',')[0]:(j.addr?String(j.addr).split(',')[0]:'');
  return '<button type="button" class="tpback" data-a="back" aria-label="'+esc(T('Back'))+'">‹</button><span class="tpbl">'+bulb(34)+'</span><div class="tpht"><h1>'+esc(kind)+'</h1>'+(addr?'<div class="tps">'+esc(addr)+'</div>':'')+'</div>';}
function row(k,icon,label,val,edit){const inner=ico(icon)+'<span class="l">'+esc(label)+'</span><span class="v">'+val+'</span>'+(edit?ico('chev',12):'');
  return edit?'<button type="button" class="tprow ed" data-a="edit" data-k="'+k+'">'+inner+'</button>':'<div class="tprow" data-r="'+k+'">'+inner+'</div>';}
const mut=x=>'<span class="mut">'+esc(x)+'</span>';
function photosHtml(j){const L=(j.photos||[]).filter(Boolean);if(!L.length)return '';
  return '<div class="tpph">'+L.map((p,i)=>p.d?'<img src="'+esc(safeSrc(p.d))+'" alt="" data-a="ph" data-i="'+i+'">':'<button type="button" class="tpfile" data-a="ph" data-i="'+i+'">'+ico(/pdf/i.test(p.kind||p.name||'')?'pdf':'clip')+'<b>'+esc(String(p.name||'file').slice(0,18))+'</b></button>').join('')+'</div>';}
function btnsHtml(j,m,o){let h='<div class="tpbtns">';
  if(o.open){h+='<button type="button" class="tpbtn p" data-a="done">'+ico('check',15)+esc(tt('Done'))+'</button>'+(o.MV?'<button type="button" class="tpbtn" data-a="sendon">'+ico('who',15)+esc(T('Send on'))+'</button>':'')+(j.insp?'<button type="button" class="tpbtn" data-a="book">'+ico('due',15)+esc(T('Book it'))+'</button>':'');}
  else if(!j.cancel){
    if(j.check&&j.chk==='wait'&&j.from===m.id)h+='<button type="button" class="tpbtn p" data-a="ok">'+ico('check',15)+esc(T('Check it'))+'</button><button type="button" class="tpbtn" data-a="notyet">'+esc(T('Not done yet'))+'</button>';
    else if(!o.worker||has(j,m.id)||has(j,m.crew)||j.doneBy===m.id)h+='<button type="button" class="tpbtn" data-a="reopen">'+esc(T('Reopen'))+'</button>';}
  return h+'</div>';}
const chevBtn=open=>'<button type="button" class="tpchev'+(open?' up':'')+'" data-a="cex" aria-expanded="'+(open?'true':'false')+'" aria-label="'+esc(T(open?'Hide details':'Show details'))+'">'+ico('chev',16)+'</button>';
/* tags that must stay visible on the collapsed card */
function tagsFor(j,m){const t=[];const open=j.status!=='done'&&!j.cancel;
  if(j.cancel)t.push(['',tt('Cancelled')]);
  else if(j.status==='done'||j.each)t.push([j.status==='done'&&j.check&&j.chk==='wait'&&j.from===m.id?'hot':'',statusTxt(j,m)]);
  if(j.rep)t.push(['',T('Repeats')]);
  if(j.pri&&open)t.push(['hot',T('Priority')]);
  if(j.needPhoto&&open&&!(j.photos||[]).filter(Boolean).length&&!j.photo)t.push(['hot',T('Photo needed')]);
  return t.map(x=>'<span class="tpt'+(x[0]?' '+x[0]:'')+'">'+esc(x[1])+'</span>').join('');}
function cardHtml(j,m){
  const worker=m.role==='worker',ro=RO(),open=j.status!=='done',E=!ro&&canEditTask(j,m),MV=!ro&&canMove(j,m);
  const closed=j.status==='done'&&j.chk==='ok'&&!j.cancel;
  const expanded=!!(S.exp||S.ed);
  if(closed&&!expanded){const ph=(j.photos||[]).length;
    return '<div class="tpcard sum" data-a="exp"><div class="tpstat">'+bulb(16,'line')+'<span class="tpk">'+esc(T('Task'))+'</span><span class="tpsv">'+esc(statusTxt(j,m))+'</span></div>'
      +'<div class="tpsumv">'+esc([j.doneBy?first(j.doneBy):'',j.site?String(siteName(j.site)).split(',')[0]:'',j.doneAt?chatWhen(j.doneAt):'',ph?ph+' '+tt('photos'):''].filter(Boolean).join(' · '))+'</div></div>';}
  const full=String(jobText(j)||'');
  if(!expanded){   // ── the short card: words, one grey line, chevron, buttons ──
    const where=j.site?String(siteName(j.site)).split(',')[0]:'';
    const grey=(worker?[where,dueLabel(j)]:[nameList(j),dueLabel(j)]).filter(Boolean).join(' · ');
    let h='<div class="tpcard tpc" data-a="cex"><div class="tpt1"><div class="tptext tpname c2">'+(full?fmtText(full):esc(T('Task')))+'</div>'+chevBtn(false)+'</div>';
    const tg=tagsFor(j,m);if(grey||tg)h+='<div class="tpgl"><span class="tpg1">'+esc(grey)+'</span>'+tg+'</div>';
    try{h+=orrBar(j,m);}catch(e){}
    if(!ro)h+=btnsHtml(j,m,{open,MV,worker});
    return h+'</div>';}
  let h='<div class="tpcard"><div class="tpstat">'+bulb(16,'line')+'<span class="tpk">'+esc(T('Task'))+'</span><span class="tpsv">'+esc(statusTxt(j,m))+'</span>'+chevBtn(true)+'</div>';
  // the task's own words: always shown, first thing in the card (the red bar no longer carries them)
  const orig=j.descTr&&j.descLang&&j.descLang!==(typeof lang==='function'?lang():'')?String(j.desc||''):'';
  if(full||orig){const long=full.length>180||full.split(/\n/).length>4;
    h+='<div class="tptext tpname'+(long&&!S.txt?' clamp':'')+'">'+fmtText(full)+(orig?'<div class="tporig">'+fmtText(orig)+'</div>':'')+'</div>'+(long?'<button type="button" class="tplink" data-a="txt">'+esc(S.txt?T('Show less'):T('Show all'))+'</button>':'');}
  h+=photosHtml(j);
  if(j.cancel)h+='<div class="tpnote2">'+ico('x')+'<span>'+esc(tt('Cancelled'))+(j.cancelBy?' · '+esc(first(j.cancelBy)):'')+(j.cancelWhy?' — '+esc(j.cancelWhy):'')+'</span>'+((boss(m)||j.cancelBy===m.id||j.from===m.id)&&!ro?'<button type="button" class="tpbtn sm" data-a="uncx">'+esc(tt('Undo'))+'</button>':'')+'</div>';
  // rows
  h+='<div class="tprows">';
  const ed=k=>S.ed&&S.ed.k===k;
  const crews=crewIds(j);
  if(!worker){
    h+=ed('who')?edHtml('who',j,m):row('who','who',T('Who'),esc(crews.length?(tos(j).map(whoLabel).join(', ')+' · '+TF('{n} men',{n:crewMen(j).length})):nameList(j)||'—')+(j.from&&j.from!==m.id&&isMine(j,m)?' <span class="mut">('+esc(tt('from'))+' '+esc(first(j.from))+')</span>':''),MV&&open);}
  if(crews.length&&!ed('who')&&(j.each||S.men||worker))h+=menHtml(j);
  if(j.site||!worker)h+=ed('site')?edHtml('site',j,m):row('site','site',T('Where'),j.site?esc(String(siteName(j.site))):mut(T('None')),E&&open);
  if(dueLabel(j)||!worker)h+=ed('due')?edHtml('due',j,m):row('due','due',T('Due'),dueLabel(j)?esc(dueLabel(j)):mut(T('No date')),E&&open);
  if(!worker)h+=ed('type')?edHtml('type',j,m):row('type','type',T('Goes under'),(j.kind||typeOf(j))?esc(typeLab(typeOf(j))):mut(T('None')),E&&open&&officeL(m));
  h+='</div>';
  if(!worker&&crews.length&&!ed('who')&&!j.each&&!S.men)h+='<button type="button" class="tplink" data-a="men">'+esc(T('Crew · tap to see the men'))+'</button>';
  // quiet toggles
  if(!worker&&open&&!ro){h+=ed('rep')?edHtml('rep',j,m):'<div class="tptg"><button type="button" data-a="pri" class="'+(j.pri?'on':'')+'">'+ico('flag',15)+esc(T('Priority'))+'</button><button type="button" data-a="edit" data-k="rep" class="'+(j.rep?'on':'')+'">'+ico('repeat',15)+esc(T('Repeat'))+'</button><button type="button" data-a="needPhoto" class="'+(j.needPhoto?'on':'')+'">'+ico('photo',15)+esc(T('Photo needed'))+'</button><button type="button" data-a="chk" class="'+(j.check?'on':'')+'">'+ico('check',15)+esc(T('I check it'))+'</button></div>';}
  else if(j.pri||j.needPhoto||j.check||j.rep){h+='<div class="tptg ro">'+[j.pri?ico('flag',15)+esc(T('Priority')):'',j.rep?ico('repeat',15)+esc(T('Repeat')):'',j.needPhoto?ico('photo',15)+esc(T('Photo needed')):'',j.check?ico('check',15)+esc(T('I check it')):''].filter(Boolean).map(x=>'<span class="on">'+x+'</span>').join('')+'</div>';}
  // repeat line + Stop repeating (same id and wording as before)
  try{const rl=window.P29&&P29.repLine(j);if(rl)h+='<div id="p29rep" class="p29rep"><span>'+esc(rl)+'</span>'+(!ro&&canEditTask(j,m)||(!ro&&(boss(m)||m.role==='office'||j.from===m.id))?'<button type="button" data-a="stop">'+esc(T('Stop repeating'))+'</button>':'')+'</div>';}catch(e){}
  // O&R bar / "temp service?" question
  try{h+=orrBar(j,m);}catch(e){}
  // buttons (Done · Send on — a photo is added with the attach icon in the bar)
  if(!ro){h+=btnsHtml(j,m,{open,MV,worker});
    const mi=moreItems(j,m);
    if(mi.length)h+='<button type="button" class="tplink more" data-a="more">'+ico('more',16)+esc(S.more?T('Less'):T('More'))+'</button>'+(S.more?'<div class="tpmore">'+mi.join('')+'</div>':'');}
  return h+'</div>';}
function menHtml(j){const P=crewMen(j);if(!P.length)return '';
  return '<div class="tpmen">'+P.map(x=>{const d=j['done_'+x];return '<div class="tpm"><span class="dot'+(j.each&&d?' on':'')+'"></span><b>'+esc(first(x))+'</b><span class="mut">'+(j.each?(d?esc(tt('done'))+' '+esc(new Date(d).toLocaleTimeString(LOC(),{hour:'numeric',minute:'2-digit'})):esc(tt('not yet'))):'')+'</span></div>';}).join('')+'</div>';}
function orrBar(j,m){let h='';const staff=!!m&&(m.role==='owner'||m.role==='manager'||!!m.all||(m.role==='office'&&m.title!=='Accountant'));
  if(staff&&(j.orr||j.orrAuto)&&!j.cancel&&m.role!=='worker'&&window.ORR){const x=j.orr&&(D.orr||[]).find(y=>y&&y.id===j.orr&&!y.deleted);
    let lab='';try{lab=x?'O&amp;R · '+esc((ORR.TYPES.find(y=>y[0]===x.type)||[0,x.type])[1])+' · '+esc(ORR.cur(x)[1]):'O&amp;R — '+esc(tt('log the request when it\'s sent'));}catch(e){lab='O&amp;R';}
    h+='<button type="button" class="tporr" data-a="orr">'+'<span style="flex:1;text-align:left">'+lab+'</span><b>'+esc(x?tt('Open')+' ›':tt('New')+' ›')+'</b></button>';}
  if(j.orrAuto==='tempq'&&j.status!=='done'&&(boss(m)||m.role==='office')&&!RO())h+='<div class="tpbtns"><button type="button" class="tpbtn p" data-a="tq1">'+esc(tt('Yes — task for Matty'))+'</button><button type="button" class="tpbtn" data-a="tq0">'+esc(tt('No temp service'))+'</button></div>';
  return h;}
function moreItems(j,m){const o=[];const open=j.status!=='done';
  if(open&&window.P14&&officeL(m)&&isMine(j,m)){const pk=j.park&&String(j.park)>'';o.push(pk?'<button type="button" class="tpl2" data-a="unpark">'+ico('clock')+esc(tt('Waiting for a reply'))+' · '+esc(tt('back on'))+' '+esc(j.park)+' — '+esc(tt('Back now'))+'</button>':'<button type="button" class="tpl2" data-a="park">'+ico('clock')+esc(T('Waiting for a reply…'))+'</button>');}
  if(j.status==='done'&&!j.cancel&&j.check&&j.chk==='wait'&&j.from===m.id)o.push('<button type="button" class="tpl2" data-a="reopen">'+esc(T('Reopen'))+'</button>');
  try{if(typeof canSpeak==='function'&&canSpeak())o.push('<span class="tpl2">'+speakBtn('task:'+j.id)+'</span>');}catch(e){}
  try{const jt=open?jtHtml(j):'';if(jt)o.push('<div class="tpjt">'+jt+'</div>');}catch(e){}
  if(!j.cancel&&canCancel(j,m)&&window.P14&&P14.cancel)o.push('<button type="button" class="tpl2 red" data-a="cx">'+ico('x')+esc(j.status==='done'?tt('It was not done — cancel it'):T('Cancel task — not needed'))+'</button>');
  return o;}

/* ───── in-place editors ───── */
function edBtns(extra){return '<div class="tpedb"><button type="button" class="tpbtn p" data-a="save">'+esc(T('Save'))+'</button><button type="button" class="tpbtn" data-a="cancel">'+esc(T('Cancel'))+'</button>'+(extra||'')+'</div>';}
function edHtml(k,j,m){
  if(k==='who')return '<div class="tped" id="tpEd" data-k="who"><div class="tpedh">'+ico('who')+'<span class="l">'+esc(T('Who'))+'</span></div><div class="jwf" id="tpWhoF"><span id="tpWhoPick" class="jwp"></span><input id="tpWhoQ" type="text" autocomplete="off" autocapitalize="off" enterkeyhint="done" placeholder="'+esc(T('Type a name or crew to add…'))+'"></div><div id="tpWhoSug" class="jsug" hidden></div><div id="tpWhoMen"></div>'+edBtns()+'</div>';
  if(k==='site'){const Ls=liveSites();const cur=j.site&&!Ls.some(s=>s.id===j.site)?[D.sites.find(s=>s.id===j.site)].filter(Boolean):[];
    return '<div class="tped" id="tpEd" data-k="site"><div class="tpedh">'+ico('site')+'<span class="l">'+esc(T('Where'))+'</span></div><select id="tpSite"><option value="">— '+esc(T('None'))+' —</option>'+cur.concat(Ls).map(s=>'<option value="'+esc(s.id)+'"'+(s.id===j.site?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select>'+edBtns()+'</div>';}
  if(k==='due')return '<div class="tped" id="tpEd" data-k="due"><div class="tpedh">'+ico('due')+'<span class="l">'+esc(T('Due'))+'</span></div><div class="tpch" id="tpDueChips"></div><input type="datetime-local" id="tpDueAt" step="300" hidden>'+edBtns()+'</div>';
  if(k==='type')return '<div class="tped" id="tpEd" data-k="type"><div class="tpedh">'+ico('type')+'<span class="l">'+esc(T('Goes under'))+'</span></div><div class="tpch">'+(window.EX_typeOrd?window.EX_typeOrd(TYPES):TYPES).map(([id,l])=>'<button type="button" class="tpchip'+(S.ed.kind===id?' on':'')+'" data-a="tkind" data-v="'+id+'">'+esc(tt(l))+'</button>').join('')+'</div>'+edBtns()+'</div>';
  if(k==='rep'){const e=S.ed,weekly=['w','w2','w4'].includes(e.kind);const U=JF.U;
    return '<div class="tped" id="tpEd" data-k="rep"><div class="tpedh">'+ico('repeat')+'<span class="l">'+esc(T('Repeat'))+'</span></div><div class="tpch">'+U.REPK.map(([v,l])=>'<button type="button" class="tpchip'+(e.kind===v?' on':'')+'" data-a="rk" data-v="'+v+'">'+esc(T(l))+'</button>').join('')+'</div>'
      +(weekly?'<div class="jwd tpwd">'+U.WD.map((x,i)=>'<button type="button" class="'+((e.days||[]).includes(i)?'on':'')+'" data-a="rd" data-v="'+i+'">'+x+'</button>').join('')+'</div>':'')
      +'<div class="tpnote3">'+esc(T('Repeats until you stop it'))+'</div>'+edBtns(j.rep?'<button type="button" class="tpbtn" data-a="stop">'+esc(T('Stop repeating'))+'</button>':'')+'</div>';}
  return '';}
function dueChipsDraw(){const box=$('tpDueChips');if(!box||!S.ed)return;const e=S.ed,U=JF.U;
  box.innerHTML=U.QUICK.map(q=>'<button type="button" class="tpchip'+(e.q===q&&!e.at?' on':'')+'" data-a="dq" data-v="'+esc(q)+'">'+esc(T(q))+'</button>').join('')+'<button type="button" class="tpchip'+(e.at?' on':'')+'" data-a="dpick">'+esc(T('Pick date and time'))+'</button>'+(e.q||e.at?'<button type="button" class="tpchip" data-a="dclear">'+esc(T('No date'))+'</button>':'');
  const a=$('tpDueAt');if(a){a.hidden=!(e.at||e.pickOpen);if(e.at&&a.value!==e.at)a.value=e.at;}}

/* Who editor: type a name or a crew; a crew chip opens its men (untick one -> the others individually) — same rules as the New task field */
function wTargets(j){const tg=assignTargets();tos(j).forEach(x=>{if(!tg.some(y=>y.id===x))tg.unshift({id:x,label:nameOf(x)});});const m=ME();if(!tg.some(y=>y.id===m.id))tg.unshift({id:m.id,label:m.name});return tg;}
const W={sel:[],exp:{},tg:[],sug:[]};
const crewsAll=()=>D.crews||[];
const menOfC=c=>JF.U.menOf(c);
function wInit(j){W.sel=tos(j).slice();W.exp={};W.tg=wTargets(j);W.sug=[];}
function wChips(){const m=ME();return W.sel.map(id=>{const c=crewsAll().find(x=>x.id===id);return {id,crew:!!c,label:c?c.name:(id===m.id?T('Me'):nameOf(id))};});}
function wCands(q){const U=JF.U;q=U.strip(q).trim();const al=U.aliasTargets(q);const out=[];const m=ME();const ids=new Set(W.tg.map(x=>x.id));
  W.tg.forEach(x=>{if(W.sel.includes(x.id))return;const c=crewsAll().find(k=>k.id===x.id);
    if(c){const cn=U.strip(c.name),num=(c.name.match(/\d+/)||[''])[0];let r=9;if(cn.includes(q))r=2;else if(q&&/^\d+$/.test(q)&&q===num)r=1;else{const ld=(D.emps||[]).find(e=>e.crew===c.id&&e.lead);if(ld&&U.personMatch(ld.name,q,al)<9)r=3;}if(r<9)out.push({k:c.id,type:'c',label:c.name,r});return;}
    const r=U.personMatch((x.id===m.id?'Me ':'')+nameOf(x.id),q,al);if(r<9)out.push({k:x.id,type:'p',label:x.id===m.id?T('Me'):nameOf(x.id),r});});
  crewsAll().filter(c=>ids.has(c.id)).forEach(c=>menOfC(c).forEach(e=>{if(W.sel.includes(e.id)||W.sel.includes(c.id)||ids.has(e.id))return;const r=U.personMatch(e.name,q,al);if(r<9)out.push({k:e.id,type:'m',label:e.name,sub:c.name,r});}));
  return out.sort((a,b)=>a.r-b.r).slice(0,6);}
function wFreq(){const m=ME(),used={};(D.jobs||[]).forEach(j=>{if(j.from===m.id)tos(j).forEach(id=>{used[id]=(used[id]||0)+1;});});
  const crews=new Set(crewsAll().map(c=>c.id));
  return W.tg.filter(x=>!W.sel.includes(x.id)&&!crews.has(x.id)&&x.id!==m.id&&used[x.id]).sort((a,b)=>used[b.id]-used[a.id]).slice(0,5).map(x=>({k:x.id,type:'p',label:nameOf(x.id)}))
    .concat(W.sel.includes(m.id)?[]:[{k:m.id,type:'p',label:T('Me')}]);}
function wDraw(){const pick=$('tpWhoPick');if(!pick)return;const q=$('tpWhoQ');
  pick.innerHTML=wChips().map(c=>'<span class="jwc'+(c.crew?' crew'+(W.exp[c.id]?' open':''):'')+'">'+(c.crew?'<span class="jwn" data-a="wcrew" data-k="'+esc(c.id)+'">'+esc(c.label)+'</span>':'<span class="jwn">'+esc(c.label)+'</span>')+'<button type="button" class="jwx" aria-label="remove" data-a="wdrop" data-k="'+esc(c.id)+'">✕</button></span>').join('');
  let h='';crewsAll().forEach(c=>{if(!W.exp[c.id]||!W.sel.includes(c.id))return;const MC=menOfC(c);const dis=MC.some(e=>!W.tg.some(x=>x.id===e.id));h+='<div class="jmr"><div class="jml">'+esc(c.name)+' — '+esc(T('Untick who should not get it'))+(dis?' · '+esc(T('crew only')):'')+'</div><div class="tpch">'+MC.map(e=>{const ok=W.tg.some(x=>x.id===e.id);return '<button type="button" class="jmc on'+(ok?'':' dis')+'"'+(ok?'':' disabled')+' data-a="wman" data-k="'+esc(e.id)+'" data-c="'+esc(c.id)+'">'+esc(e.name+(e.lead?' ★':''))+'</button>';}).join('')+'</div></div>';});
  const men=$('tpWhoMen');if(men)men.innerHTML=h;
  const el=$('tpWhoSug');const v=q.value.trim();let f;
  if(!v){f=document.activeElement===q?wFreq():[];W.sug=[];}else{f=wCands(v);W.sug=f;}
  el.innerHTML=v&&!f.length?'<span class="jnone">'+esc(tt('Nothing found'))+'</span>':f.map(x=>'<button type="button" class="jsg" data-a="wadd" data-k="'+esc(x.k)+'" data-t="'+x.type+'" onpointerdown="event.preventDefault()">'+(v?'＋ ':'')+esc(x.label)+(x.sub?'<em>'+esc(x.sub)+'</em>':'')+'</button>').join('');
  el.hidden=!(f.length||v);}
function wAdd(k,type){if(type==='c'){W.sel=W.sel.filter(id=>!menOfC(crewsAll().find(c=>c.id===k)).some(e=>e.id===id));W.sel.push(k);}else if(!W.sel.includes(k))W.sel.push(k);const q=$('tpWhoQ');q.value='';wDraw();try{q.focus();}catch(e){}}
function wDrop(k){W.sel=W.sel.filter(x=>x!==k);wDraw();}
function wMan(id,cid){const c=crewsAll().find(x=>x.id===cid);const men=menOfC(c).map(e=>e.id).filter(x=>W.tg.some(y=>y.id===x));   // men you may not address one by one go only with the whole crew
  if(W.sel.includes(cid)){W.sel=W.sel.filter(x=>x!==cid).concat(men.filter(x=>x!==id));}else return;
  W.exp[cid]=false;wDraw();}
function wBind(){const q=$('tpWhoQ');if(!q)return;q.addEventListener('input',wDraw);q.addEventListener('focus',()=>{wDraw();setTimeout(()=>{try{q.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}},260);});
  q.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==q&&!q.value.trim()){const el=$('tpWhoSug');if(el){el.innerHTML='';el.hidden=true;}}},180));
  q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(q.value.trim()&&W.sug.length)wAdd(W.sug[0].k,W.sug[0].type);}else if(e.key==='Backspace'&&!q.value){const c=wChips();if(c.length)wDrop(c[c.length-1].id);}});}

/* ───── applying edits (the same stored fields the old Edit / Send buttons set) ───── */
function stamp(j){j.editedBy=ME().id;j.editedAt=Date.now();}
function afterEdit(j){save();try{renderJobs();}catch(e){}S.ed=null;draw(true);S.noJump=true;try{chatRefresh(true);}catch(e){}S.noJump=false;}
async function applyWho(j,sel){if(!sel.length){toast(tt('Pick at least one person'));return false;}
  const before=tos(j).slice();if(before.slice().sort().join()===sel.slice().sort().join()){S.ed=null;draw(true);return true;}
  const names=sel.map(id=>{const c=(D.crews||[]).find(x=>x.id===id);return c?c.name:first(id);});const namesTxt=names.length>1?names.slice(0,-1).join(', ')+' and '+names[names.length-1]:names[0];
  const pk=$('rePick');if(!pk)return false;reId=j.id;pk.innerHTML=sel.map(v=>'<input type="checkbox" checked value="'+esc(v)+'">').join('');
  await doRe();
  const k=J(j.id);if(k&&tos(k).slice().sort().join()!==before.slice().sort().join()){sysAdd(k,'who',sel.join(','),namesTxt);save();}
  S.ed=null;draw(true);try{chatRefresh(true);}catch(e){}return true;}
const U_=()=>JF.U;
function edSave(){const j=J(S.id),m=ME();if(!j||!S.ed)return;const k=S.ed.k;
  if(k==='who'){applyWho(j,W.sel.slice());return;}
  if(k==='site'){const v=($('tpSite')||{}).value||'';if(v!==(j.site||'')){j.site=v;stamp(j);sysAdd(j,'site',v,v?String(siteName(v)).split(',')[0]:'none');}afterEdit(j);toast('✓ '+tt('Task updated'),'green');return;}
  if(k==='type'){const v=S.ed.kind;if(v&&v!==j.kind){j.kind=v;stamp(j);sysAdd(j,'kind',v,typeLab(v));}afterEdit(j);toast('✓ '+tt('Task updated'),'green');return;}
  if(k==='due'){const e=S.ed,U=U_();let lab='';const old=j.due+'|'+j.dueAt;
    if(e.at){const d=new Date(e.at);if(isNaN(d))return;j.dueAt=d.getTime();j.dueDate=e.at.slice(0,10);j.due=d.toLocaleString(LOC(),{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});lab=j.due;}
    else{delete j.dueAt;j.due=e.q||'';if(j.rep)j.dueDate=U.dueYmdFor(e.q||'Today');else delete j.dueDate;lab=e.q?tt(e.q):T('No date');}
    if(old!==j.due+'|'+j.dueAt){stamp(j);sysAdd(j,'due',lab,lab);}afterEdit(j);toast('✓ '+tt('Task updated'),'green');return;}
  if(k==='rep'){const e=S.ed,U=U_();const dd=/^\d{4}-\d{2}-\d{2}$/.test(j.dueDate||'')?j.dueDate:(j.dueAt?U.Y(new Date(j.dueAt)):U.dueYmdFor(j.due||'Today'));
    j.dueDate=dd;j.rep=e.kind;if(['w','w2','w4'].includes(e.kind))j.repDays=(e.days&&e.days.length?e.days:[U.U(dd).getUTCDay()]).slice();else delete j.repDays;if(e.kind==='m')j.repDay=U.U(dd).getUTCDate();else delete j.repDay;delete j.repStop;stamp(j);afterEdit(j);return;}}
function edOpen(k){const j=J(S.id),m=ME();if(!j||!m)return;S.exp=true;
  if(k==='who'){wInit(j);S.ed={k};}
  else if(k==='due'){const q=(JF.U.QUICK.includes(j.due)&&!j.dueAt)?j.due:'';let at='';if(j.dueAt){const d=new Date(j.dueAt);const p=n=>String(n).padStart(2,'0');at=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());}S.ed={k,q,at,pickOpen:false};}
  else if(k==='type')S.ed={k,kind:j.kind||typeOf(j)};
  else if(k==='rep'){S.ed={k,kind:j.rep||'w',days:j.repDays?j.repDays.slice():null};}
  else S.ed={k};
  draw(true);
  if(k==='who'){wDraw();setTimeout(()=>{const q=$('tpWhoQ');if(q)try{q.focus({preventScroll:true});}catch(e){}},30);}
  if(k==='due')dueChipsDraw();
  const ed=$('tpEd');if(ed)setTimeout(()=>{try{ed.scrollIntoView({block:'nearest',behavior:'smooth'});}catch(e){}},60);}

/* ───── actions (delegated clicks) ───── */
function act(a,d,el){const j=J(S.id),m=ME();if(!j||!m)return;const I=j.id;
  switch(a){
  case 'back':hide('m-jobd');break;
  case 'edit':if(RO())return;edOpen(d.k);break;
  case 'cancel':S.ed=null;draw(true);break;
  case 'save':edSave();break;
  case 'exp':S.exp=true;draw(true);break;
  case 'cex':if(S.ed)break;S.exp=!S.exp;draw(true);break;
  case 'txt':S.txt=!S.txt;draw(true);break;
  case 'men':S.men=true;draw(true);break;
  case 'more':S.more=!S.more;draw(true);break;
  case 'done':markDone(I);break;
  case 'photo':addPhoto(I);break;
  case 'sendon':edOpen('who');break;
  case 'ok':S.exp=false;S.ed=null;P10.ok(I);break;
  case 'notyet':P10.bad(I);break;
  case 'reopen':undoDone(I);break;
  case 'pri':{togglePri(I);const k=J(I);if(k){sysAdd(k,'pri',k.pri?'1':'0','');save();}draw(true);try{chatRefresh(true);}catch(e){}break;}
  case 'needPhoto':j.needPhoto=!j.needPhoto;if(!j.needPhoto)delete j.needPhoto;stamp(j);save();draw(true);break;
  case 'chk':j.check=!j.check;if(!j.check)delete j.check;stamp(j);save();draw(true);break;
  case 'stop':P29.stop(I);break;
  case 'park':P14.park(I);break;case 'unpark':P14.unpark(I);break;
  case 'cx':P14.cancel(I);break;case 'uncx':P14.uncancel(I);break;
  case 'book':openInspBook(j.insp);break;
  case 'tq1':P14.tempq(I,true);break;case 'tq0':P14.tempq(I,false);break;
  case 'orr':{const x=j.orr&&(D.orr||[]).find(y=>y&&y.id===j.orr);try{hide('m-jobd');}catch(e){}x?ORR.open(x.id):ORR.add(j.site,j.orrAuto==='meter'?'meter':j.orrAuto==='tempout'?'tempout':undefined);break;}
  case 'ph':{const p=(j.photos||[])[+d.i];if(!p)return;if(p.d&&!/^data:application\/pdf/.test(p.d)){viewJobPhotos(I);}else if(typeof EX_view==='function'){EX_view(p.u||p.d,p.name,'pdf');}break;}
  case 'wadd':wAdd(d.k,d.t);break;case 'wdrop':wDrop(d.k);break;case 'wcrew':W.exp[d.k]=!W.exp[d.k];wDraw();break;case 'wman':wMan(d.k,d.c);break;
  case 'dq':{const e=S.ed;e.q=e.q===d.v&&!e.at?'':d.v;e.at='';e.pickOpen=false;dueChipsDraw();break;}
  case 'dpick':{const e=S.ed;e.q='';e.pickOpen=true;if(!e.at){const n=new Date();n.setDate(n.getDate()+1);const p=x=>String(x).padStart(2,'0');e.at=n.getFullYear()+'-'+p(n.getMonth()+1)+'-'+p(n.getDate())+'T09:00';}dueChipsDraw();const a2=$('tpDueAt');if(a2)try{a2.focus();}catch(x){}break;}
  case 'dclear':{const e=S.ed;e.q='';e.at='';e.pickOpen=false;dueChipsDraw();break;}
  case 'tkind':S.ed.kind=d.v;$('tpEd').querySelectorAll('.tpchip').forEach(b=>b.classList.toggle('on',b.dataset.v===d.v));break;
  case 'rk':{const e=S.ed;e.kind=d.v;draw(true);break;}
  case 'rd':{const e=S.ed;const i=+d.v;const U=U_();const dw=U.U(/^\d{4}-\d{2}-\d{2}$/.test(j.dueDate||'')?j.dueDate:U.nyToday()).getUTCDay();let ds=(e.days||[dw]).slice();ds=ds.includes(i)?ds.filter(x=>x!==i):ds.concat(i);if(!ds.length)ds=[i];e.days=ds.sort();draw(true);break;}
  case 'qa':{const txt=QA[+d.i];if(!txt)return;const ta=$('jdTxt');if(!ta)return;ta.value=txt;chatSend(I);try{ta.blur();}catch(e){}break;}
  }}

/* ───── drawing ───── */
function draw(force){const j=J(S.id),m=ME();if(!j||!m)return;
  const head=$('tpHead'),card=$('tpCard');if(!head||!card)return;
  const keep=$('tpScroll');const st=keep?keep.scrollTop:0;
  head.innerHTML=headHtml(j,m);card.innerHTML=cardHtml(j,m);fillIcons(card);
  const q=$('tpDueChips');if(q)dueChipsDraw();
  if(S.ed&&S.ed.k==='who'){wBind();wDraw();}
  if(keep)keep.scrollTop=st;
  S.sig=sigOf(j);}
const SIGF=['status','to','site','due','dueAt','kind','pri','rep','repDays','needPhoto','check','chk','doneAt','doneBy','cancel','park','top','each','descTr','desc','from','repNext','repStop'];
function sigOf(j){let s=SIGF.map(k=>JSON.stringify(j[k])).join('|');s+='|'+(j.photos||[]).length;Object.keys(j).forEach(k=>{if(k.startsWith('done_')||k.startsWith('seen_'))s+='|'+k+j[k];});return s;}
function refresh(){if(!S.id)return;const ov=$('m-jobd');if(!ov||ov.classList.contains('hid'))return;const j=J(S.id);if(!j||j.deleted){hide('m-jobd');return;}
  if(S.ed)return;                                   // never redraw under an open editor
  const a=document.activeElement;if(a&&a.closest&&a.closest('#tpCard')&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;
  if(sigOf(j)!==S.sig)draw(false);}
TP.refresh=refresh;
function quickHtml(j,m){if(m.role!=='worker'||j.status==='done'||!canChat(j,m)||RO())return '';
  return '<div class="tpqa"><span class="tpqal">'+esc(T('Quick answers'))+'</span>'+QA.map((x,i)=>'<button type="button" class="tpchip" data-a="qa" data-i="'+i+'">'+esc(T(x))+'</button>').join('')+'</div>';}
function open(id,o){const j=J(id),m=ME();if(!j||!m||j.deleted)return false;o=o||{};
  const again=S.id===id&&live(j);const exp0=S.exp;   // the same task opened again (e.g. after Stop repeating) keeps its card as the person left it
  S.userScrolled=false;S.id=id;S.ed=null;S.more=false;S.men=false;S.txt=false;S.sig='';S.chatDict=false;
  S.exp=again?exp0:!!(m&&j.from!==m.id&&!j['seen_'+m.id]&&isMine(j,m));   // short card every time, except a task that is brand new to this person: he sees the details once
  try{markChatRead(j);markSeen([j.id]);}catch(e){}
  jdOpen=j.id;jdSig='';jdReply=null;
  const body=$('jobdBody');
  const comp=canChat(j,m)&&!RO()?barHtml({ctx:j.id,txt:'jdTxt',send:'jdSend',mic:'jdMic',tray:'tpTray',ph:T('Message about this task')}):'';
  body.innerHTML='<div class="tph" id="tpHead"></div><div class="tpscroll" id="tpScroll"><div class="tpbody"><div id="tpCard"></div><div class="tpnote" id="tpNote">'+esc(T('Only messages about this task'))+'</div><div class="chat tpchat" id="jdChat"></div></div></div>'
    +'<div class="tpbar" id="tpCmp" data-ctx="'+esc(j.id)+'">'+(comp?quickHtml(j,m)+comp:'')+'</div>';
  const ov=$('m-jobd');ov.classList.add('chatmode');
  draw(true);
  if(o.fromNew){try{lastHid=null;}catch(e){}}
  show('m-jobd');lift(ov);fit();
  S.jump=true;try{chatRefresh(true);}catch(e){console.error(e);}S.jump=false;
  setTimeout(()=>{const sc=$('tpScroll');if(sc&&S.id===id&&!S.userScrolled)sc.scrollTop=sc.scrollHeight;},350);
  return true;}
TP.open=open;
function lift(ov){let z=0;document.querySelectorAll('.ov:not(.hid)').forEach(o=>{if(o!==ov){const n=parseInt(getComputedStyle(o).zIndex,10)||100;if(n>z)z=n;}});ov.style.zIndex=z?String(z+1):'';}
/* iPhone keyboard: the page is as tall as the VISIBLE area, so the composer stays above the keyboard */
function fit(){const vv=window.visualViewport;const r=document.documentElement;const on=['m-jobd','m-job'].some(i=>{const e=$(i);return e&&!e.classList.contains('hid');});
  if(!vv||!on){r.style.removeProperty('--tpvh');r.style.removeProperty('--tpvt');return;}
  r.style.setProperty('--tpvh',Math.round(vv.height)+'px');r.style.setProperty('--tpvt',Math.round(vv.offsetTop)+'px');}
if(window.visualViewport){visualViewport.addEventListener('resize',fit);visualViewport.addEventListener('scroll',fit);}
document.addEventListener('focusin',e=>{const t0=e.target;if(!t0||!t0.closest)return;if(t0.closest('.tpbar')){setTimeout(()=>{fit();const sc=$('tpScroll');if(sc&&t0.closest('#m-jobd'))sc.scrollTop=sc.scrollHeight;},250);}});

/* the old chatRefresh scrolls the overlay; on this page the chat lives in #tpScroll: keep the newest message in view
   (on open, when you were already at the end, or when a message of yours was just added) */
{const _cr=window.chatRefresh||chatRefresh;
 const f=function(force){const sc=$('tpScroll'),j=J(jdOpen);const on=sc&&j&&live(j);
   if(!on)return _cr.apply(this,arguments);
   const box=$('jdChat');const was=sc.scrollHeight-sc.scrollTop-sc.clientHeight<90;const n0=box?box.children.length:0;
   const r=_cr.apply(this,arguments);
   try{const n1=box.children.length;const last=box.querySelector('.cb:last-child');const mineNew=n1>n0&&last&&last.classList.contains('me');
     if(S.jump||was||mineNew)sc.scrollTop=sc.scrollHeight;}catch(e){}
   return r;};
 window.chatRefresh=f;try{chatRefresh=f;}catch(e){}}
document.addEventListener('scroll',e=>{if(e.target&&e.target.id==='tpScroll'){const sc=e.target;S.userScrolled=sc.scrollHeight-sc.scrollTop-sc.clientHeight>90;}},true);

/* ───── ONE bottom bar: [attach] [rounded input] [round red button = mic when empty, arrow when there is text] — same on New task and on an opened task ───── */
function barHtml(o){const isNew=o.ctx==='new';const c=esc(o.ctx);
  const tray=isNew
    ?['<button type="button" class="tptb" onclick="JF.pick(\'img\');TPB.hide()">'+ico('photo',20)+'<span>'+esc(tt('Photo'))+'</span></button>',
      '<button type="button" class="tptb" onclick="mVideoPick(\'new\');TPB.hide()">'+ico('video',20)+'<span>'+esc(tt('Video'))+'</span></button>',
      '<button type="button" class="tptb" onclick="JF.pick(\'pdf\');TPB.hide()">'+ico('pdf',20)+'<span>PDF</span></button>',
      '<button type="button" class="tptb mrec" onpointerdown="TPB.vn(event,\'new\')">'+ico('mic',20)+'<span>'+esc(T('Voice note'))+'</span></button>']
    :['<button type="button" class="tptb" onclick="TPB.photo()">'+ico('photo',20)+'<span>'+esc(tt('Photo'))+'</span></button>',
      '<button type="button" class="tptb" onclick="mVideoPick(\''+c+'\');TPB.hide()">'+ico('video',20)+'<span>'+esc(tt('Video'))+'</span></button>',
      '<button type="button" class="tptb" onclick="chatFilePick(\''+c+'\');TPB.hide()">'+ico('pdf',20)+'<span>'+esc(T('File'))+' · PDF</span></button>',
      '<button type="button" class="tptb mrec" onpointerdown="TPB.vn(event,\''+c+'\')">'+ico('mic',20)+'<span>'+esc(T('Voice note'))+'</span></button>'];
  return (isNew?'':'<div class="mlive" id="mlive_'+c+'" hidden></div><div class="cqbar" id="jdQuote" hidden></div>')
    +'<div class="tptray" id="'+o.tray+'" hidden>'+tray.join('')+'</div>'
    +'<div class="tpbrow"><button type="button" class="tpci" aria-label="'+esc(T('Attach'))+'" onclick="TPB.tray(\''+o.tray+'\')">'+ico('clip',22)+'</button>'
    +'<textarea id="'+o.txt+'" class="tpbta" data-nomic="1" rows="1" placeholder="'+esc(o.ph)+'" oninput="TPB.typing(this)" onkeydown="TPB.key(event)" enterkeyhint="send"></textarea>'
    +'<button type="button" class="tpsend" id="'+o.send+'" hidden onclick="TPB.send(this)" aria-label="Send">'+ico('up',22)+'</button>'
    +'<button type="button" class="tpmic" id="'+o.mic+'" onclick="TPB.talk(this)" aria-label="'+esc(T('Talk'))+'">'+ico('mic',22)+'</button></div>';}
const TPB=window.TPB={};
const isNewEl=el=>!!(el&&el.closest&&el.closest('#m-job'));
TPB.typing=function(el){el.style.height='auto';el.style.height=Math.min(120,el.scrollHeight)+'px';let rec_=false;try{rec_=!!recOn;}catch(e){}const has_=!!el.value.trim()&&!rec_;
  const nw=isNewEl(el);const sd=$(nw?'tpnSend':'jdSend'),mc=$(nw?'tpnMic':'jdMic');if(sd)sd.hidden=!has_;if(mc)mc.hidden=has_;};
TPB.key=function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();TPB.send(e.target);}};
TPB.send=function(el){if(isNewEl(el)){TPN.send();return;}const j=J(S.id);if(!j)return;try{chatSend(j.id);}catch(e){console.error(e);}TPB.hide();};
TPB.talk=function(el){if(isNewEl(el)){TPN.talk();return;}
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;const ta=$('jdTxt');if(!ta)return;
  if(!SR){try{ta.focus();}catch(e){}return;}                                  // no dictation here: the red button shows the keyboard
  let on=false;try{on=!!recOn;}catch(e){}
  if(on){toggleRec();return;}
  ta.value='';TPB.typing(ta);$('trans').textContent='';S.chatDict=true;try{toggleRec();}catch(e){S.chatDict=false;}TPN.listen();};
TPB.tray=function(id){const t0=$(id);if(!t0)return;t0.hidden=!t0.hidden;};
TPB.hide=function(){['tpTray','tpnTray'].forEach(i=>{const t0=$(i);if(t0)t0.hidden=true;});};
TPB.vn=function(ev,ctx){const t0=ev.currentTarget&&ev.currentTarget.closest('.tptray');if(t0)t0._vn=true;mRecDown(ev,ctx);};
TPB.photo=function(){let i=$('tpPhIn');if(!i){i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.id='tpPhIn';i.style.display='none';document.body.appendChild(i);}
  const id=S.id;i.value='';i.onchange=async()=>{const L=[...(i.files||[])].slice(0,6);for(const f of L)await chatFileSend(id,f);};i.click();TPB.hide();};
setInterval(()=>{try{const t0=$('tpTray');if(t0&&t0._vn&&!recM){t0._vn=false;t0.hidden=true;}}catch(e){}},600);
/* a picture sent from the bar of THIS page is also the task's photo — the same j.photos entry the old Photo button made (shrunk jpeg, j.photo=true) */
function taskPhoto(j,f){if(!j||!f||!/^image\//.test(f.type||''))return;if(f.size>CF_MAX_MB*1048576)return;
  const r=new FileReader();r.onload=()=>{const img=new Image();img.onload=()=>{const max=900;let w=img.width,h2=img.height;if(w>h2&&w>max){h2=h2*max/w;w=max;}else if(h2>max){w=w*max/h2;h2=max;}
    const c=document.createElement('canvas');c.width=w;c.height=h2;c.getContext('2d').drawImage(img,0,0,w,h2);
    const data=c.toDataURL('image/jpeg',0.72);(j.photos=j.photos||[]).push({d:data,by:ME().id,ts:Date.now()});j.photo=true;
    try{save();}catch(e){j.photos.pop();return;}
    try{renderJobs();}catch(e){}};img.src=r.result;};r.readAsDataURL(f);}
{const _cf=window.chatFileSend||chatFileSend;
 const f=function(jid,file){try{const j=J(jid);if(j&&live(j)&&file&&/^image\//.test(file.type||''))taskPhoto(j,file);}catch(e){console.error(e);}return _cf.apply(this,arguments);};
 window.chatFileSend=f;try{chatFileSend=f;}catch(e){}}

/* ───── wiring ───── */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#m-jobd [data-a]');if(!b)return;const a=b.dataset.a;
  if(!['wadd','wdrop','wcrew','wman'].includes(a))e.preventDefault();act(a,b.dataset,b);});
document.addEventListener('input',e=>{const d=e.target;if(d&&d.id==='jDesc'&&e.isTrusted){try{JF.said=d.value;}catch(x){}}if(d&&d.id==='jDesc'){d.style.height='auto';d.style.height=Math.min(150,Math.max(48,d.scrollHeight))+'px';}});
document.addEventListener('change',e=>{if(e.target&&e.target.id==='tpDueAt'&&S.ed){S.ed.at=e.target.value;S.ed.q='';S.ed.pickOpen=true;dueChipsDraw();}});
document.addEventListener('input',e=>{if(e.target&&e.target.id==='tpDueAt'&&S.ed){S.ed.at=e.target.value;S.ed.q='';}});
{const prev=window.openJobDetail;
 const w=function(id){let j=null;try{j=J(id);}catch(e){}
   if(!j||/^mat:/.test(String(id))||j.__mat)return prev.apply(this,arguments);
   try{if(window.P2&&P2.selMode&&$('pg-jobs')&&$('pg-jobs').classList.contains('on'))return prev.apply(this,arguments);}catch(e){}
   try{if(open(id))return;}catch(e){console.error('p30 open',e);}
   return prev.apply(this,arguments);};
 window.openJobDetail=w;try{openJobDetail=w;}catch(e){}}
if(typeof window.renderJobs==='function'){const _rj=window.renderJobs;const w=function(){const r=_rj.apply(this,arguments);try{refresh();}catch(e){}try{fixLabels();}catch(e){}return r;};window.renderJobs=w;try{renderJobs=w;}catch(e){}}
setInterval(()=>{try{refresh();fit();}catch(e){}},1200);

/* ═════════ THE NEW TASK PAGE ═════════ */
const TPN=window.TPN={};
TPN.typing=function(el){TPB.typing(el);};
TPN.key=function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();TPN.send();}};
const sigNew=()=>{try{return [JF.to().join(),$('jSite').value,$('jDue').value,$('jDueAt').value,window._p10kind||'',$('jPri').classList.contains('on'),JF.rep.on].join('|');}catch(e){return '';}};
TPN.ok=function(on){const dd=$('jDesc');if(dd&&dd.value){dd.style.height='auto';dd.style.height=Math.min(150,Math.max(48,dd.scrollHeight))+'px';}const o=$('tpOk');if(!o)return;o.hidden=!on;if(on){const b=o.querySelector('.tpbulb');if(b){b.classList.remove('once');void b.getBoundingClientRect();b.classList.add('once');}}};
TPN.send=function(){const ta=$('tpnTxt');const v=(ta.value||'').trim();if(!v)return;const d=$('jDesc');
  /* every piece said or typed for this new task goes to the AI together, so a name in the first piece and an address in the second both count; the box then shows only the cleaned work */JF.said=((JF.said||'')+'\n'+v).trim();d.value=JF.said;ta.value='';TPN.typing(ta);try{d.dispatchEvent(new Event('input',{bubbles:true}));}catch(e){}
  try{JF.run(JF.said);}catch(e){console.error(e);}};
TPN.talk=function(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;const ta=$('tpnTxt');
  if(!SR){try{ta.focus();}catch(e){}return;}                                  // no dictation in this browser: the red button shows the keyboard
  let on=false;try{on=!!recOn;}catch(e){}
  if(on){toggleRec();return;}
  ta.value='';TPN.typing(ta);$('trans').textContent='';try{toggleRec();}catch(e){}TPN.listen();};
let obs=null;
TPN.listen=function(){const tr=$('trans');if(!tr)return;if(!obs)obs=new MutationObserver(()=>{let on=false;try{on=!!recOn;}catch(e){}if(!on)return;const ta=$(S.chatDict?'jdTxt':'tpnTxt');if(!ta)return;ta.value=tr.textContent.replace(/^\s+/,'');TPB.typing(ta);});
  obs.disconnect();obs.observe(tr,{childList:true,characterData:true,subtree:true});};
TPN.dueRow=function(){const row=$('jDueRow');if(row.hidden)JF.dueTog();else row.hidden=true;TPN.rows();};
TPN.rows=function(){const v=$('tpnDueV');if(!v)return;const at=$('jDueAt').value,q=$('jDue').value;let s='';
  if(at){try{s=new Date(at).toLocaleString(LOC(),{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});}catch(e){s=at;}}else if(q)s=tt(q);
  const h=s?esc(s):'<span class="mut">'+esc(T('No date'))+'</span>';if(v.dataset.h!==h){v.dataset.h=h;v.innerHTML=h;}
  const mic=$('tpnMic');if(mic){let on=false;try{on=!!recOn;}catch(e){}mic.classList.toggle('on',on);}};
setInterval(()=>{try{const mc=$('jdMic');if(mc){let on=false;try{on=!!recOn&&S.chatDict;}catch(e){}mc.classList.toggle('on',on);}}catch(e){}},400);
function fixLabels(){const ov=$('m-job');if(!ov||ov.classList.contains('hid'))return;const sl=$('jSiteLab');if(sl&&sl.textContent!==T('Where'))sl.textContent=T('Where');const jt=$('jobTitle');if(jt&&jt.textContent!==tt('New task'))jt.textContent=tt('New task');
  const sb=document.querySelector('#m-job button.btn:not(.sec2)');if(sb&&sb.textContent!==tt('Send task'))sb.textContent=tt('Send task');}
{const _oj=window.openJob;
 const w=function(){const r=_oj.apply(this,arguments);try{
   const ic=$('jIcons');if(ic){ic.innerHTML='<button type="button" class="jlk mrec" id="jTalk" onpointerdown="mRecDown(event,\'new\')">'+ico('mic')+'<span>'+esc(T('Voice note'))+'</span></button>'
     +'<button type="button" class="jlk" onclick="JF.pick(\'img\')">'+ico('photo')+'<span>'+esc(tt('Photo'))+'</span></button>'
     +'<button type="button" class="jlk" onclick="JF.pick(\'pdf\')">'+ico('pdf')+'<span>PDF</span></button>'
     +'<button type="button" class="jlk mvid" onclick="mVideoPick(\'new\')">'+ico('video')+'<span>'+esc(tt('Video'))+'</span></button>'
     ;}
   document.querySelectorAll('#p10opts button[data-k=check]').forEach(b=>{b.textContent=T('I check it');});const tl=$('jTplLink');if(tl)tl.textContent=T('Templates');
   try{JF.said='';}catch(e){}const ta=$('tpnTxt');if(ta){ta.value='';TPN.typing(ta);}TPN.ok(false);fillIcons($('m-job'));fixLabels();TPN.rows();
   const ov=$('m-job');lift(ov);fit();ov.querySelector('.md').scrollTop=0;
   // the first lines of the card: what to say
   const d=$('jDesc');if(d){d.placeholder=T('Say it or type it');d.style.height='';}const tn=$('tpnTxt');if(tn)tn.placeholder=T('Say it or type it');TPB.hide();
   [...$('jSite').options].forEach(o=>{if(o.value&&o.textContent.indexOf(' — ')>0)o.textContent=o.textContent.split(' — ')[0];});
 }catch(e){console.error('p30 openJob',e);}return r;};
 window.openJob=w;try{openJob=w;}catch(e){}}
/* what the AI / the offline parser filled: "Understood. Check it and send." with the bulb, never sends */
{const _run=JF.run;JF.run=function(text,fv){const s0=sigNew();const p=_run.apply(JF,arguments);
   Promise.resolve(p).then(()=>{if(sigNew()!==s0)TPN.ok(true);}).catch(()=>{});return p;};}
{const _pv=window.parseVoice;if(typeof _pv==='function'){const w=function(text,keep){if(S.chatDict){S.chatDict=false;const ta=$('jdTxt');if(ta&&text){ta.value=String(text).trim();TPB.typing(ta);}return;}const s0=sigNew();const r=_pv.apply(this,arguments);try{if(!keep){const ta=$('tpnTxt');if(ta){ta.value='';TPN.typing(ta);}
      setTimeout(()=>{if($('jAi')&&$('jAi').hidden&&sigNew()!==s0)TPN.ok(true);},60);}}catch(e){}return r;};window.parseVoice=w;try{parseVoice=w;}catch(e){}}}
/* the keyboard instead of the "mic blocked" note */
{const _mf=window.micFallback;if(typeof _mf==='function'){const w=function(target){if(S.chatDict){S.chatDict=false;const ta=$('jdTxt');try{ta.focus();}catch(e){}try{toast(T('Mic not available here — type it, or use the keyboard mic'));}catch(e){}return;}if(target==='jDesc'&&$('m-job')&&!$('m-job').classList.contains('hid')){const ta=$('tpnTxt');try{ta.focus();}catch(e){}try{toast(T('Mic not available here — type it, or use the keyboard mic'));}catch(e){}return;}return _mf.apply(this,arguments);};window.micFallback=w;try{micFallback=w;}catch(e){}}}
/* after Send task: the same page turns into that task's page */
{const _s0=window.saveJob0;if(typeof _s0==='function'){const w=function(){const id0=(D.jobs[0]||{}).id;const r=_s0.apply(this,arguments);try{const nj=D.jobs[0];if(nj&&nj.id!==id0){setTimeout(()=>{try{open(nj.id,{fromNew:true});}catch(e){console.error(e);}},0);}}catch(e){}return r;};window.saveJob0=w;try{saveJob0=w;}catch(e){}}}
setInterval(()=>{const ov=$('m-job');if(ov&&!ov.classList.contains('hid')){try{TPN.rows();fixLabels();fit();}catch(e){}}},400);

/* ───── init: icons + bulbs in the static markup ───── */
{const d=$('jDueBtn');if(d)d._jf=1;}
{const nb=$('tpnCmp');if(nb){nb.className='tpbar tpnbar';nb.innerHTML=barHtml({ctx:'new',txt:'tpnTxt',send:'tpnSend',mic:'tpnMic',tray:'tpnTray',ph:T('Say it or type it')});}}
fillIcons(document);
{const ai=$('jAi');if(ai&&!ai._p30){ai._p30=1;}}

/* ───── style ───── */
const st=document.createElement('style');st.id='p30css';st.textContent=`
#m-jobd,#m-job{--tpbg:#f2f2f7;--tpcard:#fff;--tpink:#111113;--tpmut:#5c5c66;--tpline:#e2e2e7;--tpred:#d92f23;--tpredt:#c62a1f;--tpbord:#c62a1f;--tpsoft:rgba(217,47,35,.14)}
html[data-theme=dark] #m-jobd,html[data-theme=dark] #m-job{--tpbg:#000;--tpcard:#1c1c1e;--tpink:#f2f2f7;--tpmut:#98989f;--tpline:#2c2c2e;--tpredt:#ff7468;--tpbord:#c62a1f;--tpsoft:rgba(255,116,104,.18)}
#m-jobd.ov,#m-job.ov{padding:0;align-items:stretch;justify-content:center;background:var(--tpbg);top:var(--tpvt,0);bottom:auto;height:var(--tpvh,100%);box-shadow:none;border:0}
#m-jobd>.md,#m-job>.md{max-width:640px;width:100%;height:100%;max-height:none;margin:0 auto;padding:0!important;border-radius:0;background:var(--tpbg)!important;color:var(--tpink)!important;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;box-shadow:none;display:flex;flex-direction:column;font-weight:400}
#m-jobd .mback,#m-job .mback,#m-job .hd,#m-jobd .hd{display:none!important}
#m-pick,#m-photo,#m-ask,#m-src{z-index:150}
#m-jobd>.md{overflow:hidden}
#jobdBody{display:flex;flex-direction:column;height:100%;min-height:0;flex:1}
.tpscroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.tph{flex:none;z-index:6;display:flex;align-items:center;gap:10px;padding:calc(14px + env(safe-area-inset-top)) 14px 14px 10px;background:var(--tpred);color:#fff}
.tph .tpback{border:0;background:none;color:#fff;font-size:28px;line-height:1;padding:0 4px 3px 4px;min-width:30px;min-height:38px;cursor:pointer;font-family:inherit}
.tph h1{margin:0;font-size:18px;font-weight:600;color:#fff;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tpht{flex:1;min-width:0}.tps{font-size:13px;font-weight:400;color:#ffe3e0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
.tph .tpbl,.tpbl{display:inline-flex;flex:none}
.tpbody{padding:8px 10px 8px;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:100%;box-sizing:border-box}
.tpcard{width:100%;box-sizing:border-box;background:var(--tpcard);border:1.5px solid var(--tpbord);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:6px;color:var(--tpink);flex:none}
.tpcard.tpc{cursor:pointer}.tpt1{display:flex;align-items:flex-start;gap:6px}.tpt1 .tptext{flex:1;min-width:0}
.tpchev{flex:none;border:0;background:none;color:var(--tpmut);width:28px;height:28px;padding:0;display:flex;align-items:center;justify-content:center;cursor:pointer;margin:-4px -6px -4px 0}.tpchev svg{transform:rotate(90deg);transition:transform .15s}.tpchev.up svg{transform:rotate(-90deg)}.tpstat .tpchev{margin:-6px -6px -6px 0}
.tpgl{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;font-size:12.5px;color:var(--tpmut);line-height:1.35}.tpg1{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.tpt{font-size:11.5px;color:var(--tpmut);border:1px solid var(--tpline);border-radius:999px;padding:1px 7px;white-space:nowrap}.tpt.hot{color:var(--tpredt);border-color:var(--tpredt);font-weight:600}
.tpcard.sum{cursor:pointer;gap:2px}.tpsumv{font-size:13px;color:var(--tpmut)}
.tpstat{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--tpredt);font-weight:400}.tpstat .tpk{flex:1;min-width:0}.tpstat .tpsv{color:var(--tpmut);text-align:right}
.tpi{flex:none;color:var(--tpmut)}
.tptext{font-size:14.5px;line-height:1.35;overflow-wrap:anywhere;white-space:pre-wrap}.tptext.clamp{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.tptext.tpname{font-size:15.5px;font-weight:600;line-height:1.3}.tptext.tpname.c2{-webkit-line-clamp:2;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden}.tptext.tpname .tporig{font-weight:400}.tporig{font-size:12.5px;color:var(--tpmut);margin-top:4px}
.tpstat .tplink{font-size:12px}
#m-jobd .tpbtn{white-space:nowrap;padding-left:8px;padding-right:8px}
.tplink{border:0;background:none;color:var(--tpmut);font:inherit;font-size:13px;padding:2px 0;text-align:left;cursor:pointer;display:inline-flex;gap:6px;align-items:center;align-self:flex-start}.tplink.more{padding:4px 0}
.tpph{display:flex;gap:6px;overflow-x:auto;padding:2px 0}.tpph img{width:64px;height:64px;object-fit:cover;border-radius:10px;flex:none;border:1px solid var(--tpline)}
.tpfile{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--tpline);background:none;color:var(--tpink);border-radius:10px;padding:0 10px;height:64px;font:inherit;font-size:12px;flex:none;max-width:150px}.tpfile b{font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tprows{display:flex;flex-direction:column}
.tprow{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:6px 0;min-height:36px;border:0;border-bottom:1px solid var(--tpline);background:none;color:var(--tpink);font:inherit;text-align:left;cursor:default}
.tprow.ed{cursor:pointer}.tprows>.tprow:last-child{border-bottom:0}
.tprow .l{font-size:12px;color:var(--tpmut);width:70px;flex:none;white-space:nowrap}.tprow .v{font-size:14px;flex:1;min-width:0;overflow-wrap:anywhere}.mut{color:var(--tpmut)}
.tpmen{display:flex;flex-direction:column;padding:4px 0 6px 78px;border-bottom:1px solid var(--tpline)}.tpm{display:flex;align-items:center;gap:8px;font-size:13.5px;padding:3px 0}.tpm b{font-weight:400;flex:1}.tpm .mut{font-size:12px}
.tpm .dot{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--tpmut);flex:none;box-sizing:border-box}.tpm .dot.on{background:var(--tpred);border-color:var(--tpred)}
.tptg{display:flex;flex-wrap:wrap;gap:0 11px}.tptg button,.tptg .on{border:0;background:none;color:var(--tpmut);font:inherit;font-size:12.5px;display:inline-flex;gap:5px;align-items:center;padding:4px 0;cursor:pointer}.tptg button.on,.tptg span.on{color:var(--tpredt);font-weight:600}.tptg .tpi{color:inherit}
.p29rep{display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--tpmut)}.p29rep button{border:0;background:none;color:var(--tpmut);text-decoration:underline;font:inherit;font-size:12.5px;padding:2px 4px;cursor:pointer}
.tpbtns{display:flex;gap:6px;flex-wrap:wrap}.tpbtns:empty{display:none}
.tpbtn{font:inherit;font-size:13px;font-weight:600;padding:5px 10px;border-radius:9px;display:inline-flex;gap:6px;align-items:center;justify-content:center;flex:1;min-width:0;background:none;color:var(--tpink);border:1px solid var(--tpline);cursor:pointer;min-height:34px}
.tpbtn .tpi{color:var(--tpmut)}.tpbtn.p{background:var(--tpred);color:#fff;border-color:var(--tpred)}.tpbtn.p .tpi{color:#fff}.tpbtn.sm{flex:none;padding:6px 10px;min-height:0}
.tpmore{display:flex;flex-direction:column;gap:2px;border-top:1px solid var(--tpline);padding-top:4px}.tpl2{border:0;background:none;color:var(--tpink);font:inherit;font-size:13.5px;display:flex;gap:8px;align-items:center;padding:8px 0;text-align:left;cursor:pointer}.tpl2.red{color:var(--tpredt)}.tpl2 .bs{margin:0}.tpjt .bs{margin:0 6px 6px 0}
.tporr{display:flex;align-items:center;gap:8px;border:1px solid var(--tpline);background:none;border-radius:10px;padding:9px 10px;color:var(--tpink);font:inherit;font-size:13px;cursor:pointer}.tporr b{font-weight:600;color:var(--tpredt)}.tporr svg{display:none}
.tpnote2{display:flex;align-items:center;gap:8px;background:var(--tpbg);border-radius:10px;padding:8px 10px;font-size:13px;color:var(--tpink)}.tpnote2 span{flex:1}
.tped{border:1px solid var(--tpline);border-radius:12px;padding:10px;margin:4px 0;display:flex;flex-direction:column;gap:8px;background:var(--tpbg)}
.tpedh{display:flex;gap:8px;align-items:center}.tpedh .l{font-size:12px;color:var(--tpmut)}
.tpedb{display:flex;gap:6px;flex-wrap:wrap}.tpedb .tpbtn{flex:1}
.tpch{display:flex;flex-wrap:wrap;gap:6px}
.tpchip{font:inherit;font-size:13px;padding:6px 11px;border-radius:999px;display:inline-flex;gap:5px;align-items:center;background:none;color:var(--tpink);border:1px solid var(--tpline);cursor:pointer;min-height:32px}
.tpchip.on{background:var(--tpsoft);color:var(--tpredt);border-color:var(--tpredt);font-weight:600}
.tped select,.tped input[type=datetime-local]{width:100%;box-sizing:border-box;height:40px;border:1px solid var(--tpline);border-radius:10px;background:var(--tpcard);color:var(--tpink);font:inherit;font-size:15px;padding:0 10px;margin:0}
html[data-theme=dark] .tped input[type=datetime-local]{color-scheme:dark}
.tpnote3{font-size:12px;color:var(--tpmut)}
.jwf{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:4px 6px;min-height:40px;border:1px solid var(--tpline);border-radius:10px;cursor:text;background:var(--tpcard);box-sizing:border-box}
.jwp{display:contents}.jwf input{flex:1;min-width:110px;width:auto;height:28px;margin:0;padding:0 4px;border:0!important;border-radius:0!important;background:transparent!important;outline:0;box-shadow:none!important;font:inherit;font-size:16px;color:var(--tpink)}
.jwc{display:inline-flex;align-items:center;font-size:13px;line-height:1.2;padding:3px 3px 3px 10px;border-radius:999px;background:var(--tpsoft);border:1px solid var(--tpredt);color:var(--tpredt);font-weight:600}
.jwc.crew .jwn{cursor:pointer}.jwc.crew .jwn::after{content:'';display:inline-block;margin-left:5px;width:4px;height:4px;border-right:1.3px solid currentColor;border-bottom:1.3px solid currentColor;transform:rotate(45deg) translateY(-1px)}.jwc.crew.open .jwn::after{transform:rotate(225deg) translateY(-1px)}
.jwx{border:0;background:none;color:inherit;font-size:9px;padding:3px 6px;opacity:.7;line-height:1;cursor:pointer}
.jsug{display:flex;flex-wrap:wrap;gap:5px 4px;margin-top:6px}.jsug[hidden]{display:none}
.jsg{display:inline-flex;align-items:center;font:inherit;font-size:13px;line-height:1.2;padding:6px 10px;border-radius:999px;border:1px solid var(--tpline);background:none;color:var(--tpink);margin:0;cursor:pointer}.jsg em{font-style:normal;font-size:11px;color:var(--tpmut);margin-left:6px}.jnone{font-size:12.5px;color:var(--tpmut)}
.jmr{margin:7px 0 0 2px;padding:0 0 0 10px;border-left:1px solid var(--tpline)}.jml{font-size:11.5px;color:var(--tpmut);margin:2px 0 5px}
.jmc{font:inherit;font-size:13px;line-height:1.2;padding:6px 10px;border-radius:999px;border:1px solid var(--tpline);background:none;color:var(--tpmut);margin:0;text-decoration:line-through;cursor:pointer}.jmc.dis{opacity:.5;text-decoration:none;cursor:default}.jmc.on{background:var(--tpsoft);border-color:var(--tpredt);color:var(--tpredt);text-decoration:none;font-weight:600}
.jwd{display:flex;gap:4px}.jwd button{width:32px;height:32px;padding:0;border-radius:50%;border:1px solid var(--tpline);background:none;color:var(--tpink);font:inherit;font-size:12px;cursor:pointer}.jwd button.on{background:var(--tpsoft);border-color:var(--tpredt);color:var(--tpredt);font-weight:600}
.tpnote{font-size:11.5px;color:var(--tpmut);text-align:center;line-height:1.2}
#m-jobd .chat{background:none;padding:0 0 6px;margin:0;gap:4px;border-radius:0;min-height:0;flex:1;display:flex;flex-direction:column;justify-content:flex-end}
#m-jobd .cb .cbx{border-radius:16px 16px 16px 4px;background:var(--tpcard);color:var(--tpink);border:1px solid var(--tpline);box-shadow:none;max-width:82%;padding:6px 10px 4px;font-size:14px;line-height:1.3}
#m-jobd .cb.me .cbx{background:var(--tpred);color:#fff;border-color:var(--tpred);border-radius:16px 16px 4px 16px}
#m-jobd .cwho{color:var(--tpmut);font-weight:600;font-size:11px}#m-jobd .cmeta{color:var(--tpmut);font-size:11px}#m-jobd .cb.me .cmeta{color:#ffe3e0}#m-jobd .cb.me .tick svg{stroke:#fff}
#m-jobd .cb.me .cq{background:rgba(255,255,255,.18);color:#fff}
/* design C: slimmer bubbles, no time inside; one small time line under the last bubble of a run; reply quote on one line */
#m-jobd .chat{gap:2px}#m-jobd .tpchat .cmeta{display:none}#m-jobd .cb .cbx{padding:6px 11px;font-size:15px;line-height:1.3;border-radius:16px}
#m-jobd .cb.me .cbx{border-radius:16px}
.cgm{font-size:11px;color:var(--tpmut);margin:1px 4px 8px;display:flex;align-items:center;white-space:nowrap}.cgm.me{align-self:flex-end;justify-content:flex-end}.cgm.them{align-self:flex-start}
.cgm .tick svg{stroke:var(--tpmut)}
#m-jobd .cq{flex-direction:row;gap:5px;align-items:baseline;padding:2px 8px;margin-bottom:3px;white-space:nowrap;overflow:hidden;max-width:100%}#m-jobd .cq b{flex:none}#m-jobd .cq span{flex:1;min-width:0}
#m-jobd .cb.me .cq b,#m-jobd .cb.me .cq span{color:#fff}
.tpev{align-self:center;max-width:92%;text-align:center;font-size:11.5px;color:var(--tpmut);padding:1px 8px}
.tpqa{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:0 0 6px}.tpqal{font-size:11.5px;color:var(--tpmut);width:100%}
/* ONE bottom bar (New task and an opened task): no box behind the pill — the bar is the page colour */
.tpbar{flex:none;z-index:5;background:var(--tpbg);padding:6px 10px calc(8px + env(safe-area-inset-bottom));border:0;box-shadow:none;position:relative}
.tpbar:empty{display:none}#m-job .tpbar{position:sticky;bottom:0}
.tpbar .mlive{margin:0 0 6px}.tpbar .cqbar{margin:0 0 6px}
.tpbrow{display:flex;align-items:flex-end;gap:6px}
.tpbar .tpci{flex:none;width:40px;height:44px;border:0;background:none;color:var(--tpmut);display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;-webkit-appearance:none;appearance:none;box-shadow:none}
.tpbar .tpbta{flex:1;min-width:0;height:44px;min-height:44px;max-height:120px;resize:none;border-radius:22px;border:1px solid var(--tpline);background:var(--tpcard);color:var(--tpink);padding:11px 14px;font:inherit;font-size:16px;line-height:1.25;margin:0;box-sizing:border-box;outline:0;box-shadow:none;-webkit-appearance:none;appearance:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tpbar .tpbta:focus{white-space:pre-wrap;overflow-y:auto;text-overflow:clip}
.tpbar .tpbta::placeholder{color:var(--tpmut);opacity:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tpbar .tpmic,.tpbar .tpsend{flex:none;width:46px;height:46px;border-radius:50%;border:0;background:var(--tpred);color:#fff;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;box-shadow:0 2px 8px rgba(217,47,35,.35);-webkit-appearance:none;appearance:none}
.tpbar .tpmic .tpi,.tpbar .tpsend .tpi{color:#fff}.tpbar [hidden]{display:none!important}
.tpbar .tpmic.on{animation:tprec 1.1s ease-in-out infinite}
.tptray{display:flex;gap:6px;flex-wrap:wrap;padding:0 0 8px}
.tptb{font:inherit;font-size:13px;display:inline-flex;gap:6px;align-items:center;border:1px solid var(--tpline);background:var(--tpcard);color:var(--tpink);border-radius:999px;padding:6px 12px;min-height:34px;cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none}.tptb .tpi{color:var(--tpmut)}.tptb.mrec{touch-action:none}.tptb.mrec.on{color:var(--tpredt);border-color:var(--tpredt)}
/* the New task page */
#m-job .tpbody{padding-bottom:12px;flex:1 0 auto}
#m-job .jtx{position:relative}
#m-job #jDesc{display:block;width:100%;box-sizing:border-box;height:48px;min-height:48px!important;max-height:150px;overflow-y:auto;margin:0;padding:4px 0;font:inherit;font-size:15px;line-height:1.4;border:0!important;border-radius:0!important;background:transparent!important;color:var(--tpink);resize:none;outline:0;box-shadow:none!important}
#m-job .jai,#m-job .tpok{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--tpredt);padding:0}#m-job .jai[hidden],#m-job .tpok[hidden]{display:none}
#m-job .tprows{margin-top:-2px}
#m-job .tpr{display:flex;align-items:flex-start;gap:8px;width:100%;box-sizing:border-box;padding:9px 0;border:0;border-bottom:1px solid var(--tpline);background:none;color:var(--tpink);font:inherit;text-align:left;margin:0}
#m-job .tpr .l{font-size:12px;color:var(--tpmut);width:70px;white-space:nowrap;flex:none;padding-top:3px}#m-job .tpr .tpi{margin-top:3px}
#m-job .tpr .tpc{flex:1;min-width:0}
#m-job .tpsite,#m-job .tpdue{align-items:center;cursor:pointer}#m-job .tpsite .l,#m-job .tpdue .l{padding-top:0}#m-job .tpsite .tpi,#m-job .tpdue .tpi{margin-top:0}
#m-job .tpdue .v{flex:1;font-size:14px;min-width:0}
#m-job #jSite{flex:1;min-width:0;width:auto;margin:0;height:28px;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:var(--tpink);font:inherit;font-size:14px;-webkit-appearance:none;appearance:none;text-overflow:ellipsis;box-shadow:none!important}
#m-job .tprows #jDueBtn{order:0!important}
#m-job .tptype{border-bottom:0}
#m-job .jwf{border:0!important;padding:0!important;min-height:28px!important;background:transparent!important}#m-job .jwf:has(.jwc) input::placeholder{color:transparent}#m-job .jwf input{height:28px;font-size:16px}
#m-job #jWho .jsug{margin-top:4px}
#m-job .jmen{display:none}
#m-job #p10newtype .p10types{display:flex;flex-wrap:wrap;gap:5px 4px;overflow:visible}#m-job #p10newtype .p10types button svg{display:none}
#m-job #p10newtype .p10types button{font:inherit;font-size:12.5px;line-height:1.2;padding:5px 9px;border-radius:999px;border:1px solid var(--tpline);background:none;color:var(--tpink);min-height:0}
#m-job #p10newtype .p10types button.on{background:var(--tpsoft);border-color:var(--tpredt);color:var(--tpredt);font-weight:600}
#m-job .jsub{margin:0;padding:8px 0 4px;border:0;border-bottom:1px solid var(--tpline);background:none;border-radius:0}#m-job .jsub[hidden]{display:none}
#m-job #jRepRow{border-bottom:0;padding-top:2px}
#m-job .jch{display:flex;flex-wrap:wrap;gap:6px}
#m-job .jc2{font:inherit;font-size:13px;padding:6px 11px;border-radius:999px;border:1px solid var(--tpline);background:none;color:var(--tpink);display:inline-flex;align-items:center;margin:0;min-height:32px}#m-job .jc2.on{background:var(--tpsoft);border-color:var(--tpredt);color:var(--tpredt);font-weight:600}
#m-job #jDueAt{margin:8px 0 0;width:100%;box-sizing:border-box;height:40px;font:inherit;font-size:15px;color-scheme:light dark;border:1px solid var(--tpline);border-radius:10px;background:var(--tpcard);color:var(--tpink);padding:0 10px}#m-job #jDueAt[hidden]{display:none}html[data-theme=dark] #m-job #jDueAt{color-scheme:dark}
#m-job .jwd{display:flex;gap:4px;margin-top:8px}#m-job .jwd button{width:32px;height:32px;padding:0;border-radius:50%;border:1px solid var(--tpline);background:none;color:var(--tpink);font:inherit;font-size:12px;display:flex;align-items:center;justify-content:center}#m-job .jwd button.on{background:var(--tpsoft);border-color:var(--tpredt);color:var(--tpredt);font-weight:600}
#m-job .jnote{font-size:12px;color:var(--tpmut);margin-top:6px}
#m-job .jtg{display:flex;flex-wrap:wrap;gap:0 11px;align-items:center;margin:0;padding:0}
#m-job #p10opts{display:contents}#m-job #p10opts button[hidden]{display:none!important}
#m-job #jPri{order:1}#m-job #jRepBtn{order:3}#m-job #p10opts button{order:4}
#m-job .jtg>button,#m-job #p10opts button{display:inline-flex;align-items:center;gap:5px;width:auto!important;height:auto!important;min-height:34px;margin:0;padding:4px 0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--tpmut)!important;font:inherit!important;font-size:12.5px!important;position:static;cursor:pointer}
#m-job .jtg>button.on,#m-job #p10opts button.on{color:var(--tpredt)!important;font-weight:600!important}
#m-job .jtg>button::before,#m-job #p10opts button::before{content:'';width:15px;height:15px;flex:none;background:currentColor;-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat}
#m-job .jtg>button::after,#m-job #p10opts button::after{display:none!important}
#m-job .jic{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px}
#m-job .jlk{display:inline-flex;align-items:center;gap:5px;width:auto!important;height:auto!important;min-height:34px;margin:0;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;color:var(--tpmut)!important;font:inherit!important;font-size:13px!important;cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation}
#m-job .jlk.mrec{touch-action:none}#m-job .jlk.mrec.on,#m-job .jlk.on{color:var(--tpredt)!important}
#m-job #jFileList{display:flex;flex-wrap:wrap;gap:6px}#m-job #jFileList:empty{display:none}
#m-job .jfile{position:relative;display:inline-flex;align-items:center;gap:6px;min-width:44px;height:44px;border-radius:8px;background:var(--tpbg);overflow:hidden;padding:0 22px 0 0;color:var(--tpink)}
#m-job .jfile img{width:44px;height:44px;object-fit:cover;display:block}#m-job .jfile em{width:44px;display:flex;justify-content:center;font-style:normal}#m-job .jfile b{font-size:12px;font-weight:400;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#m-job .jfile button{position:absolute;top:2px;right:2px;width:16px;height:16px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:9px;line-height:1;padding:0}#m-job .jfile.busy{opacity:.6}#m-job .jfile u{position:absolute;left:15px;top:15px}
#m-job #p2tpl .p2tpl{display:flex;flex-wrap:wrap;gap:5px 4px;overflow:visible;margin:0;padding:0}#m-job #p2tpl .chip{font-size:13px;font-weight:400;padding:5px 10px;border-radius:999px;border:1px solid var(--tpline);background:transparent;color:var(--tpink);box-shadow:none}
#m-job .jerr{font-size:13px;color:#c0392b}#m-job .jerr[hidden]{display:none}html[data-theme=dark] #m-job .jerr{color:#ff8a80}
#m-job .jbad{outline:1px solid #c0392b;outline-offset:2px;border-radius:8px}
#m-job .btn.jgo{display:block;width:100%;height:46px;margin:0;padding:0;border-radius:12px;font-size:15px;font-weight:600;background:var(--tpred);color:#fff;border:0}
#m-job .jc.jfill>span::after,#m-job .jwc.jfill::after{content:'';display:inline-block;width:5px;height:5px;border-radius:50%;background:var(--tpredt);margin-left:6px;animation:jdot 5s forwards}
#m-job #jSite.jfill,#m-job #jDesc.jfill,#m-job #jDueRow.jfill,#m-job #jRepRow.jfill{animation:jul 5s forwards}
@keyframes tprec{0%,100%{box-shadow:0 0 0 0 rgba(217,47,35,.55)}50%{box-shadow:0 0 0 10px rgba(217,47,35,0)}}
body.exro #m-jobd .tpbtns,body.exro #m-jobd .tptg button,body.exro #m-jobd .tpbar,body.exro #m-jobd .tpmore,body.exro #m-jobd .tplink.more{display:none!important}
/* the logo bulb glows softly (CSS only) */
@keyframes jul{0%,80%{box-shadow:0 1.5px 0 var(--tpredt,#d92f23)}100%{box-shadow:0 1.5px 0 transparent}}@keyframes jdot{0%,80%{opacity:1}100%{opacity:0}}
@keyframes tplit{0%,100%{filter:drop-shadow(0 0 0 rgba(255,196,84,0))}50%{filter:drop-shadow(0 0 4px rgba(255,208,120,.95)) drop-shadow(0 0 12px rgba(255,160,70,.55))}}
@keyframes tpglass{0%,100%{fill:#d92f23}50%{fill:#ff6a3c}}
@keyframes tponce{0%{filter:drop-shadow(0 0 0 rgba(255,196,84,0))}35%{filter:drop-shadow(0 0 5px rgba(255,208,120,1)) drop-shadow(0 0 12px rgba(255,160,70,.7))}100%{filter:drop-shadow(0 0 0 rgba(255,196,84,0))}}
.tpbulb.lit{animation:tplit 2.6s ease-in-out infinite}.tpbulb .tpg{animation:tpglass 2.6s ease-in-out infinite}
.tpbulb.line.lit{animation:none}.tpbulb.line.once{animation:tponce 1.8s ease-out 1}
@media (prefers-reduced-motion:reduce){.tpbulb,.tpbulb *{animation:none!important}.tpbar .tpmic.on{animation:none}}
`;
document.head.appendChild(st);
})();
