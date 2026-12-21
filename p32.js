/* p32.js — Panels (Baruch approved 12/21): every job gets a "Panels" card. Anyone on the job adds a panel (name, amps, spaces,
   fed from), puts in the circuit list by picture / voice / typing, the AI cleans it up (spelling, short English names), people
   check and edit it, and the app makes the printable panel sticker (idea 2, one card, Inter) with a QR code back to the panel.
   Data: D.panels = [{id, site, name, amps, spaces, fed:{id,name,brk}|null, by, ts, upd, updBy, orig:[{k:'photo'|'voice'|'typed', u|t, by, ts}],
                      c_<n>: {t:name, a:amps|null, two:true?, sp:true?, raw, by, ts}}]   (one flat key per breaker so two phones merge)
   AI: the generic /functions/v1/ai endpoint (same as p31). No prices, no notifications. English + Spanish, light + dark.
   The sticker is always English. Off switch: window.EX_P32_OFF. */
(function(){
'use strict';
if(window.EX_P32_OFF)return;
const $=id=>document.getElementById(id);
const M=()=>{try{return me()}catch(e){return null}};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const J=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_.:-]/g,'');
const ES_ON=()=>{try{return lang()==='es'}catch(e){return false}};
const S_ES={
'Panels':'Paneles','Add panel':'Agregar panel','Sticker ready':'Etiqueta lista','No list yet':'Sin lista todavía','spaces':'espacios','circuits':'circuitos','circuit':'circuito','fed from':'alimentado de',
'No panels yet — add the first one.':'Todavía no hay paneles — agrega el primero.',
'Add a panel':'Agregar un panel','Panel details':'Datos del panel','Which panel':'Cuál panel','Main Panel':'Panel principal','Basement Panel':'Panel del sótano','Garage Panel':'Panel del garaje','2nd Floor Panel':'Panel del 2º piso','Pool Panel':'Panel de la piscina',
'Other name…':'Otro nombre…','Panel name':'Nombre del panel','Amps':'Amperios','Spaces':'Espacios','Other':'Otro','How many spaces':'Cuántos espacios','How many amps':'Cuántos amperios',
'Fed from':'Alimentado de','Breaker (for example 30-32)':'Breaker (por ejemplo 30-32)','Not fed from another panel':'No viene de otro panel','Leave "Fed from" empty on the main panel.':'Deja "Alimentado de" vacío en el panel principal.',
'Save and put in the list':'Guardar y poner la lista','Save':'Guardar','Pick a name for the panel.':'Elige un nombre para el panel.','Pick the amps.':'Elige los amperios.','Pick how many spaces.':'Elige cuántos espacios.',
'The number of spaces must be an even number from 2 to 84.':'El número de espacios debe ser par, de 2 a 84.','This job already has a panel with that name.':'Este trabajo ya tiene un panel con ese nombre.',
'There are breakers above that number. Clear them first.':'Hay breakers arriba de ese número. Bórralos primero.',
'Delete this panel':'Borrar este panel','Delete this panel and its list?':'¿Borrar este panel y su lista?','Delete':'Borrar','Only the person who added it, a manager or the office can delete a panel.':'Solo quien lo agregó, un encargado o la oficina puede borrar un panel.','Panel deleted':'Panel borrado',
'How do you want to put in the list?':'¿Cómo quieres poner la lista?','Take a picture':'Tomar una foto','Of the list on paper, the cardboard, or the numbers on the wires.':'De la lista en papel, el cartón o los números en los cables.',
'Say it':'Decirlo','"One, kitchen counter, twenty amps. Three, dishwasher…" English or Spanish.':'"Uno, mostrador de cocina, veinte amperios. Tres, lavaplatos…" En inglés o español.',
'Type it':'Escribirlo','Breaker by breaker.':'Breaker por breaker.',
'Any way is fine. The app reads it, fixes the spelling and makes the names short. You check it before the sticker is made, and the original stays attached.':'Cualquier forma está bien. La app lo lee, arregla la ortografía y acorta los nombres. Tú lo revisas antes de hacer la etiqueta, y el original queda guardado.',
'Fill it in by hand':'Llenarlo a mano','Reading…':'Leyendo…','Reading the list…':'Leyendo la lista…','This can take a minute.':'Puede tardar un minuto.',
'Listening…':'Escuchando…','Tap the microphone and say the list.':'Toca el micrófono y di la lista.','Done, read it':'Listo, leerlo','Read it':'Leerlo','Say the breaker number, what it is, and the amps.':'Di el número del breaker, qué es y los amperios.',
"Voice doesn't work on this phone — type it or use the keyboard mic.":'La voz no funciona en este teléfono — escríbelo o usa el micrófono del teclado.',
'Type the list here. Any way you like, for example:':'Escribe la lista aquí. Como quieras, por ejemplo:','1 kitchen counter 20\n3 dishwasher 20\n7-9 range 50':'1 mostrador cocina 20\n3 lavaplatos 20\n7-9 estufa 50',
'Nothing to read yet.':'Todavía no hay nada que leer.','That is not a picture.':'Eso no es una foto.',
'breakers read':'breakers leídos','breaker read':'breaker leído',
'The app could not read it.':'La app no pudo leerlo.','Your picture is saved under Original. You can type the breakers here, or try again.':'Tu foto quedó guardada en Original. Puedes escribir los breakers aquí o intentar otra vez.',
'Your words are saved under Original. You can type the breakers here, or try again.':'Tus palabras quedaron guardadas en Original. Puedes escribir los breakers aquí o intentar otra vez.',
'The app did not find any breakers in it.':'La app no encontró ningún breaker ahí.',
'We fixed':'Arreglamos','names':'nombres','name':'nombre','The old words are shown under them in gray. Tap any line to change it.':'Las palabras de antes están abajo en gris. Toca cualquier línea para cambiarla.',
'Empty':'Vacío','Spare':'Spare','Add a breaker':'Agregar breaker','Original':'Original','Looks right, make the sticker':'Está bien, hacer la etiqueta','Put in at least one breaker first.':'Pon por lo menos un breaker primero.',
'One breaker':'Un breaker','Type one breaker by hand.':'Escribir un breaker a mano.','More from a picture, voice or typing':'Más con foto, voz o escrito','It is added to the list. Nothing is erased.':'Se agrega a la lista. No se borra nada.',
'Breaker':'Breaker','Breaker number':'Número del breaker','Make it a spare':'Dejarlo como spare','Name':'Nombre','It was written:':'Estaba escrito:','2-pole breaker':'Breaker de 2 polos','Takes two spaces:':'Usa dos espacios:','and':'y',
'Clear this breaker':'Vaciar este breaker','Write what this breaker is for.':'Escribe para qué es este breaker.','That breaker number is not on this panel.':'Ese número de breaker no está en este panel.',
'A 2-pole needs the space under it, and this is the last one on that side.':'Un breaker de 2 polos necesita el espacio de abajo, y este es el último de ese lado.',
'is already used by':'ya lo usa','Clear it first, then make this a 2-pole.':'Vacíalo primero y luego haz este de 2 polos.','is the second space of the 2-pole above it.':'es el segundo espacio del breaker de 2 polos de arriba.',
'What is this breaker for?':'¿Para qué es este breaker?','Saved':'Guardado',
'Sticker ready · updated':'Etiqueta lista · actualizada','by':'por','Prints on a full sheet, turned sideways. Cut on the dotted line.':'Se imprime en una hoja completa, de lado. Corta por la línea punteada.',
'Print the sticker':'Imprimir la etiqueta','Edit list':'Editar lista','Getting the sticker ready…':'Preparando la etiqueta…',
'Nothing was put in yet.':'Todavía no se puso nada.','Picture':'Foto','Said':'Dicho','Typed':'Escrito','Close':'Cerrar','Back':'Atrás',
'That panel was not found.':'No se encontró ese panel.','This job is not assigned to you.':'Este trabajo no está asignado a ti.','today':'hoy'
};
const L=k=>ES_ON()&&S_ES[k]?S_ES[k]:k;
const P32=window.P32={};
const ICO={
 back:'<path d="M15 5l-7 7 7 7"/>',chev:'<path d="M9 5l7 7-7 7"/>',
 cam:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
 kb:'<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7 14h10"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 pr:'<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/>',
 pen:'<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/>',
 img:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 15l-5-5-9 9"/>',
 panel:'<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M12 6v12M8 7.5h1.5M8 11h1.5M8 14.5h1.5M14.5 7.5H16M14.5 11H16M14.5 14.5H16"/>',
 spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
 warn:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>'
};
const I=k=>'<svg class="p32i" viewBox="0 0 24 24">'+ICO[k]+'</svg>';

/* ---------- data ---------- */
function A(){let v=D.panels;if(Array.isArray(v))return v;   // the first pull can create it as {id:record}: keep those records
  const a=[];if(v&&typeof v==='object')Object.keys(v).forEach(k=>{const o=v[k];if(o&&typeof o==='object'){if(!o.id)o.id=k;a.push(o);}});D.panels=a;return a;}
try{if(typeof D==='object'&&D)A();}catch(e){}
const P=id=>A().find(p=>p&&p.id===id&&!p.deleted)||null;
const ofSite=sid=>A().filter(p=>p&&p.site===sid&&!p.deleted).sort((a,b)=>(a.ts||0)-(b.ts||0));
const siteOf=p=>{try{return (D.sites||[]).find(s=>s.id===p.site)||null}catch(e){return null}};
const street=s=>String((s&&s.name)||'').split(',')[0].trim();
const cityOf=s=>String((s&&s.name)||'').split(',').slice(1).map(x=>x.replace(/\b\d{5}(-\d{4})?\b/,'').trim()).filter(Boolean).join(', ');
const C=(p,n)=>{const c=p&&p['c_'+n];return c&&typeof c==='object'?c:null;};
const isSecond=(p,n)=>{const u=C(p,n-2);return !!(n>2&&u&&u.two);};   // n is the lower half of the 2-pole at n-2
const named=c=>!!(c&&c.t&&!c.sp);
function nums(p){const out=[];for(let n=1;n<=(+p.spaces||0);n++)if(C(p,n))out.push(n);return out;}
const nNamed=p=>nums(p).filter(n=>named(C(p,n))).length;
const nm=id=>{try{return String(nameOf(id)||'').split(' ')[0]}catch(e){return ''}};
function canDel(p,m){m=m||M();return !!(m&&p&&(p.by===m.id||m.role==='owner'||m.role==='manager'||m.role==='office'||m.all));}
function canSee(p){try{const s=siteOf(p);if(!s)return false;return siteVisible(s)||(typeof matAllJobs==='function'&&matAllJobs());}catch(e){return true}}
function touch(p){const m=M();p.upd=Date.now();p.updBy=m?m.id:'';try{save();}catch(e){}try{if(window.P13&&P13.refresh)P13.refresh();}catch(e){}}
const sub=p=>(p.amps?p.amps+'A':'')+(p.amps&&p.spaces?' · ':'')+(p.spaces?p.spaces+' '+L('spaces'):'');
const cnt=p=>{const k=nNamed(p);return k+' '+L(k===1?'circuit':'circuits');};
const fmtDay=(ts,es)=>{try{return new Date(ts||Date.now()).toLocaleDateString(es?'es-US':'en-US',{month:'short',day:'numeric',year:'numeric'})}catch(e){return ''}};
const isToday=ts=>{const a=new Date(ts),b=new Date();return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
const chg=c=>{if(!c||!c.raw||!c.t)return false;const a=norm(c.t);const r=String(c.raw).replace(/[\s,·|-]*\d{2,3}\s*(a|amp|amps|amperios)?\s*$/i,'');return norm(c.raw)!==a&&norm(r)!==a;};   // the old words differ from the clean name (ignoring a trailing amp size)
const fixedN=p=>nums(p).filter(n=>chg(C(p,n))).length;

/* ---------- overlays ---------- */
let zTop=160;const IDS=['m-p32a','m-p32n','m-p32i','m-p32v','m-p32t','m-p32e','m-p32o','m-p32s','m-p32m','m-p32b'];
function ovEl(id){let el=$(id);if(!el){el=document.createElement('div');el.id=id;el.className='ov hid p32ov p32';document.body.appendChild(el);}return el;}
function open(id,html,sheet){const el=ovEl(id);el.classList.toggle('p32sheet',!!sheet);el.classList.toggle('p32es',ES_ON());el.innerHTML=html;el.style.zIndex=String(zTop++);if(el.classList.contains('hid')){try{show(id);}catch(e){el.classList.remove('hid');}}
  el.onclick=sheet?(e=>{if(e.target===el)close(id);}):null;return el;}
function close(id){const el=$(id);if(el&&!el.classList.contains('hid')){try{hide(id);}catch(e){el.classList.add('hid');}}}
const opened=id=>{const el=$(id);return !!el&&!el.classList.contains('hid');};
P32.close=id=>{if(id==='m-p32v')stopRec();close(id);};
P32.closeAll=()=>{stopRec();IDS.forEach(close);};
function dk(h3,p,id,extra){return '<div class="p32dk"><div class="p32rw"><span class="p32ti">Electrix <span>'+E(L('Panels'))+'</span></span>'+(extra||'')+'<button class="p32cb" onclick="P32.close(\''+id+'\')" aria-label="'+E(L('Close'))+'">'+I('x')+'</button></div><h3>'+E(h3)+'</h3><p>'+p+'</p></div>';}
function tell(msg,cls){try{toast(msg,cls);}catch(e){}}
function sure(msg,yes,label){try{askConfirm(msg,yes,label);const a=$('m-ask');if(a)a.style.zIndex=String(zTop+50);}catch(e){if(confirm(msg))yes();}}

/* ---------- 1: the card on the job page ---------- */
P32.card=function(s){try{if(!s||!s.id)return '';const Ls=ofSite(s.id);
  return '<div class="j2card p32card"><div class="j2h">'+E(L('Panels'))+' · '+Ls.length+'<button class="go" onclick="P32.add(\''+J(s.id)+'\')">+ '+E(L('Add panel'))+'</button></div>'
   +(Ls.length?Ls.map(p=>{const ok=nNamed(p)>0;return '<div class="p32prow" onclick="P32.open(\''+J(p.id)+'\')"><span class="p32pic">'+I('panel')+'</span><div class="p32pw"><b>'+E(p.name||'')+'</b><small>'+E(sub(p))+(ok?' · '+E(cnt(p)):'')+(p.fed&&p.fed.name?' · '+E(L('fed from'))+' '+E(String(p.fed.name).replace(/\s*Panel$/i,'')):'')+'</small></div><span class="p32tag '+(ok?'g':'a')+'">'+E(L(ok?'Sticker ready':'No list yet'))+'</span>'+I('chev')+'</div>';}).join('')
     :'<div class="j2muted">'+E(L('No panels yet — add the first one.'))+'</div>')+'</div>';}catch(e){console.warn('p32 card',e);return '';}};

/* ---------- 2: add a panel / panel details ---------- */
const NAMES=['Main Panel','Basement Panel','Garage Panel','2nd Floor Panel','Pool Panel'],AMPS=[100,125,150,200,400],SPACES=[20,30,40,42];
let F=null;
P32.add=function(siteId,editId){const m=M();if(!m)return;const p=editId?P(editId):null;const sid=p?p.site:siteId;const s=(D.sites||[]).find(x=>x.id===sid);if(!s)return;
  F=p?{id:p.id,site:sid,name:p.name||'',other:!NAMES.includes(p.name),amps:+p.amps||0,ampsO:!!p.amps&&!AMPS.includes(+p.amps),spaces:+p.spaces||0,spO:!!p.spaces&&!SPACES.includes(+p.spaces),fed:p.fed&&p.fed.id||'',brk:p.fed&&p.fed.brk||''}
     :{id:'',site:sid,name:ofSite(sid).length?'':'Main Panel',other:false,amps:0,ampsO:false,spaces:0,spO:false,fed:'',brk:''};
  if(!p&&F.name&&ofSite(sid).some(x=>x.name===F.name))F.name='';drawAdd();};
function drawAdd(){const f=F;if(!f)return;const s=(D.sites||[]).find(x=>x.id===f.site);const others=ofSite(f.site).filter(x=>x.id!==f.id);const showFed=others.length>0&&f.name!=='Main Panel';if(!showFed){f.fed='';}
  const old=$('m-p32n');const keep=old&&opened('m-p32n')?(old.querySelector('.p32sc')||{}).scrollTop||0:0;
  const chip=(on,lab,act)=>'<button class="p32chip'+(on?' on':'')+'" onclick="'+act+'">'+E(lab)+'</button>';
  let h=dk(L(f.id?'Panel details':'Add a panel'),E(street(s)),'m-p32n')+'<div class="p32sc" style="padding-top:14px">'
   +'<div class="p32lab">'+E(L('Which panel'))+'</div><div class="p32chips">'+NAMES.map(n=>chip(!f.other&&f.name===n,L(n),'P32.fN(\''+n+'\')')).join('')+chip(f.other,L('Other name…'),'P32.fN(null)')+'</div>'
   +(f.other?'<input class="p32inp" id="p32fn" style="margin-top:9px" maxlength="40" placeholder="'+E(L('Panel name'))+'" value="'+E(f.name)+'" oninput="P32.fT(\'name\',this.value)">':'')
   +'<div class="p32lab" style="margin-top:16px">'+E(L('Amps'))+'</div><div class="p32chips">'+AMPS.map(a=>chip(!f.ampsO&&f.amps===a,a+'A','P32.fA('+a+')')).join('')+chip(f.ampsO,L('Other'),'P32.fA(0)')+'</div>'
   +(f.ampsO?'<input class="p32inp" id="p32fa" data-nomic="1" style="margin-top:9px" inputmode="numeric" maxlength="4" placeholder="'+E(L('How many amps'))+'" value="'+(f.amps||'')+'" oninput="P32.fT(\'amps\',this.value)">':'')
   +'<div class="p32lab" style="margin-top:16px">'+E(L('Spaces'))+'</div><div class="p32chips">'+SPACES.map(a=>chip(!f.spO&&f.spaces===a,String(a),'P32.fS('+a+')')).join('')+chip(f.spO,L('Other'),'P32.fS(0)')+'</div>'
   +(f.spO?'<input class="p32inp" id="p32fs" data-nomic="1" style="margin-top:9px" inputmode="numeric" maxlength="2" placeholder="'+E(L('How many spaces'))+'" value="'+(f.spaces||'')+'" oninput="P32.fT(\'spaces\',this.value)">':'')
   +(showFed?'<div class="p32lab" style="margin-top:16px">'+E(L('Fed from'))+'</div><div class="p32chips">'+others.map(o=>chip(f.fed===o.id,o.name,'P32.fF(\''+J(o.id)+'\')')).join('')+'</div>'
     +(f.fed?'<input class="p32inp" id="p32fb" data-nomic="1" style="margin-top:9px" maxlength="16" placeholder="'+E(L('Breaker (for example 30-32)'))+'" value="'+E(f.brk)+'" oninput="P32.fT(\'brk\',this.value)">':'')
     +'<div class="p32mut" style="margin:7px 4px 0">'+E(L('Leave "Fed from" empty on the main panel.'))+'</div>':'')
   +(f.id&&canDel(P(f.id))?'<button class="p32link red" style="margin:22px 4px 6px" onclick="P32.del(\''+J(f.id)+'\')">'+E(L('Delete this panel'))+'</button>':'')
   +'</div><div class="p32foot"><button class="p32btn g" style="flex:1" onclick="P32.fSave()">'+E(L(f.id?'Save':'Save and put in the list'))+(f.id?'':I('chev'))+'</button></div>';
  const el=open('m-p32n',h);const sc=el.querySelector('.p32sc');if(sc)sc.scrollTop=keep;}
P32.fN=n=>{if(n===null){F.other=true;if(NAMES.includes(F.name))F.name='';drawAdd();const i=$('p32fn');if(i)i.focus();}else{F.other=false;F.name=n;drawAdd();}};
P32.fA=a=>{if(!a){F.ampsO=true;if(AMPS.includes(F.amps))F.amps=0;drawAdd();const i=$('p32fa');if(i)i.focus();}else{F.ampsO=false;F.amps=a;drawAdd();}};
P32.fS=a=>{if(!a){F.spO=true;if(SPACES.includes(F.spaces))F.spaces=0;drawAdd();const i=$('p32fs');if(i)i.focus();}else{F.spO=false;F.spaces=a;drawAdd();}};
P32.fF=id=>{F.fed=F.fed===id?'':id;if(!F.fed)F.brk='';drawAdd();};
P32.fT=(k,v)=>{if(k==='amps'||k==='spaces')F[k]=parseInt(String(v).replace(/\D/g,''),10)||0;else F[k]=String(v);};
P32.fSave=function(){const f=F,m=M();if(!f||!m)return;const name=String(f.name||'').trim().replace(/\s+/g,' ').slice(0,40);
  if(!name){tell(L('Pick a name for the panel.'));return;}if(!(f.amps>0)){tell(L('Pick the amps.'));return;}if(!(f.spaces>0)){tell(L('Pick how many spaces.'));return;}
  if(f.spaces<2||f.spaces>84||f.spaces%2){tell(L('The number of spaces must be an even number from 2 to 84.'));return;}
  if(ofSite(f.site).some(x=>x.id!==f.id&&norm(x.name)===norm(name))){tell(L('This job already has a panel with that name.'));return;}
  const src=f.fed?P(f.fed):null;const fed=src?{id:src.id,name:src.name,brk:String(f.brk||'').trim().slice(0,16)}:null;
  if(f.id){const p=P(f.id);if(!p)return;const top=Math.max(0,...Object.keys(p).filter(k=>/^c_\d+$/.test(k)&&p[k]).map(k=>{const n=+k.slice(2);return n+(p[k].two?2:0);}));
    if(top>f.spaces){tell(L('There are breakers above that number. Clear them first.'));return;}
    p.name=name;p.amps=f.amps;p.spaces=f.spaces;p.fed=fed;touch(p);close('m-p32n');tell(L('Saved'),'green');redraw();return;}
  const p={id:nid('pn'),site:f.site,name,amps:f.amps,spaces:f.spaces,fed,by:m.id,ts:Date.now(),orig:[]};A().push(p);touch(p);close('m-p32n');P32.input(p.id);};
P32.del=function(id){const p=P(id);if(!p)return;if(!canDel(p)){tell(L('Only the person who added it, a manager or the office can delete a panel.'));return;}
  sure(L('Delete this panel and its list?'),()=>{const a=A();const i=a.findIndex(x=>x&&x.id===id);if(i>=0)a.splice(i,1);try{save();}catch(e){}P32.closeAll();try{if(window.P13&&P13.refresh)P13.refresh();}catch(e){}tell(L('Panel deleted'));},L('Delete'));};

/* ---------- open a panel ---------- */
P32.open=function(id){const p=P(id);if(!p){tell(L('That panel was not found.'));return;}if(nNamed(p)>0)P32.sticker(id);else P32.input(id);};
function redraw(){try{if(opened('m-p32a')&&cur)P32.list(cur,true);if(opened('m-p32s')&&cur)P32.sticker(cur,true);}catch(e){}}
let cur='';

/* ---------- 3: put in the list ---------- */
P32.input=function(id){const p=P(id);if(!p)return;cur=id;const big=(ic,t1,t2,act)=>'<button class="p32big" onclick="'+act+'"><span class="p32ic">'+I(ic)+'</span><div class="p32pw"><b>'+E(L(t1))+'</b><small>'+E(L(t2))+'</small></div>'+I('chev')+'</button>';
  open('m-p32i',dk(p.name,E(L('How do you want to put in the list?')),'m-p32i','<button class="p32cb" onclick="P32.add(null,\''+J(id)+'\')" aria-label="'+E(L('Panel details'))+'">'+I('pen')+'</button>')
   +'<div class="p32sc" style="padding-top:14px">'+big('cam','Take a picture','Of the list on paper, the cardboard, or the numbers on the wires.','P32.pic(\''+J(id)+'\')')
   +big('mic','Say it','"One, kitchen counter, twenty amps. Three, dishwasher…" English or Spanish.','P32.say(\''+J(id)+'\')')+big('kb','Type it','Breaker by breaker.','P32.type(\''+J(id)+'\')')
   +'<div class="p32note gray">'+I('spark')+'<span>'+E(L('Any way is fine. The app reads it, fixes the spelling and makes the names short. You check it before the sticker is made, and the original stays attached.'))+'</span></div>'
   +'<button class="p32link" style="margin:8px auto 0" onclick="P32.list(\''+J(id)+'\')">'+E(L('Fill it in by hand'))+'</button>'
   +'<input type="file" id="p32file" accept="image/*" multiple style="display:none" onchange="P32.picked(this,\''+J(id)+'\')"></div>');};
P32.pic=id=>{const i=$('p32file');if(i){i.value='';i.click();}};
function shrink(file){return new Promise((ok,no)=>{const url=URL.createObjectURL(file);const im=new Image();im.onload=()=>{try{const mx=1800;let w=im.naturalWidth,h=im.naturalHeight;const k=Math.min(1,mx/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);
      const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);const d=c.toDataURL('image/jpeg',.82);URL.revokeObjectURL(url);ok(d);}catch(e){no(e);}};im.onerror=()=>{URL.revokeObjectURL(url);no(new Error('img'));};im.src=url;});}
function toBlob(d){const b=atob(d.split(',')[1]);const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Blob([u],{type:'image/jpeg'});}
P32.picked=async function(inp,id){const p=P(id),m=M();const files=[...(inp.files||[])].filter(f=>/^image\//.test(f.type)).slice(0,4);const had=(inp.files||[]).length;inp.value='';if(!p||!m)return;if(!files.length){if(had)tell(L('That is not a picture.'));return;}
  busy(true);const datas=[];for(const f of files){try{datas.push(await shrink(f));}catch(e){}}
  if(!datas.length){busy(false);tell(L('That is not a picture.'));return;}
  if(!Array.isArray(p.orig))p.orig=[];
  for(const d of datas){let u='';try{if(window.EX_uploadBlob)u=await EX_uploadBlob(toBlob(d),'media')||'';}catch(e){}p.orig.push({k:'photo',u:u||d,by:m.id,ts:Date.now()});}   // not uploaded (offline): the picture rides in the record and sync moves it to storage
  touch(p);await readIn(p,'photo',{images:datas.map(d=>({type:'image/jpeg',data:d.split(',')[1]}))});};
function busy(on){if(on)open('m-p32b','<div class="p32busy"><i class="p32spin"></i><b>'+E(L('Reading the list…'))+'</b><small>'+E(L('This can take a minute.'))+'</small></div>');else close('m-p32b');}

/* say it */
let rec=null,listening=false,spoken='',wantRec=false;
function stopRec(){wantRec=false;try{if(rec)rec.abort();}catch(e){}listening=false;rec=null;}
P32.say=function(id){const p=P(id);if(!p)return;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){tell(L("Voice doesn't work on this phone — type it or use the keyboard mic."));P32.type(id);return;}
  spoken='';open('m-p32v',dk(p.name,E(L('Say the breaker number, what it is, and the amps.')),'m-p32v')
   +'<div class="p32sc" style="padding-top:14px"><div class="p32mut" id="p32vs" style="margin:0 4px 8px;font-size:14px">'+E(L('Tap the microphone and say the list.'))+'</div>'
   +'<textarea class="p32inp p32ta" id="p32vt" data-nomic="1" placeholder="'+E(L('"One, kitchen counter, twenty amps. Three, dishwasher…" English or Spanish.'))+'"></textarea>'
   +'<button class="p32micb" id="p32vm" onclick="P32.listen()" aria-label="'+E(L('Say it'))+'">'+I('mic')+'</button></div>'
   +'<div class="p32foot"><button class="p32btn g" style="flex:1" onclick="P32.sayDone(\''+J(id)+'\')">'+I('check')+E(L('Done, read it'))+'</button></div>');P32.listen();};
P32.listen=function(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;const st=$('p32vs'),mb=$('p32vm');
  if(listening){wantRec=false;try{rec.stop();}catch(e){}return;}
  const ta=$('p32vt');let base=ta?ta.value.trim():'';wantRec=true;
  const start=()=>{try{rec=new SR();rec.lang=ES_ON()?'es-US':'en-US';rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1;
    rec.onstart=()=>{listening=true;if(st)st.textContent=L('Listening…');if(mb)mb.classList.add('on');};
    rec.onresult=ev=>{let s='';for(let i=0;i<ev.results.length;i++)s+=ev.results[i][0].transcript+(ev.results[i].isFinal?'\n':'');const t=$('p32vt');if(t)t.value=(base?base+'\n':'')+s.trim();};
    rec.onerror=ev=>{if(ev&&(ev.error==='not-allowed'||ev.error==='service-not-allowed')){wantRec=false;tell(L("Voice doesn't work on this phone — type it or use the keyboard mic."));}};
    rec.onend=()=>{listening=false;const t=$('p32vt');base=t?t.value.trim():base;if(wantRec&&opened('m-p32v')){setTimeout(start,150);return;}if(st)st.textContent=L('Tap the microphone and say the list.');if(mb)mb.classList.remove('on');};
    rec.start();}catch(e){listening=false;wantRec=false;}};start();};
P32.sayDone=async function(id){const t=(($('p32vt')||{}).value||'').trim();stopRec();if(!t){tell(L('Nothing to read yet.'));return;}close('m-p32v');await textIn(id,'voice',t);};
/* type it */
P32.type=function(id){const p=P(id);if(!p)return;open('m-p32t',dk(p.name,E(L('Type it')),'m-p32t')
   +'<div class="p32sc" style="padding-top:14px"><div class="p32mut" style="margin:0 4px 8px;font-size:14px">'+E(L('Type the list here. Any way you like, for example:'))+'</div>'
   +'<textarea class="p32inp p32ta" id="p32tt" data-nomic="1" placeholder="'+E(L('1 kitchen counter 20\n3 dishwasher 20\n7-9 range 50'))+'"></textarea></div>'
   +'<div class="p32foot"><button class="p32btn g" style="flex:1" onclick="P32.typeDone(\''+J(id)+'\')">'+I('check')+E(L('Read it'))+'</button></div>');const ta=$('p32tt');if(ta)setTimeout(()=>{try{ta.focus();}catch(e){}},60);};
P32.typeDone=async function(id){const t=(($('p32tt')||{}).value||'').trim();if(!t){tell(L('Nothing to read yet.'));return;}close('m-p32t');await textIn(id,'typed',t);};
async function textIn(id,kind,text){const p=P(id),m=M();if(!p||!m)return;text=String(text).slice(0,6000);if(!Array.isArray(p.orig))p.orig=[];p.orig.push({k:kind,t:text,by:m.id,ts:Date.now()});touch(p);busy(true);await readIn(p,kind,{text});}

/* the AI */
const SYS='You turn an electrician\'s panel circuit list into clean data for a printed panel directory. The input is a photo of a handwritten or printed list (paper, cardboard, the panel door, or numbers written on wires), or words that were typed or spoken (voice-to-text, may be garbled), in English, Spanish or mixed.\n'
+'Answer with ONE JSON object and nothing else: {"circuits":[{"n":<breaker number>,"n2":<second breaker number for a 2-pole breaker, else null>,"name":"<short clean English name>","amps":<number or null>,"raw":"<the words for this breaker exactly as written or said, without its number and amps>"}]}\n'
+'Rules:\n- One entry per breaker that the input mentions. NEVER invent a breaker, a name or an amp size. If you cannot read a line, leave it out.\n- Keep the breaker numbers exactly as given. Numbers must be whole numbers from 1 to the panel\'s number of spaces.\n'
+'- A 2-pole (double) breaker takes two numbers on the same side: n and n+2 (for example 7 and 9, or 26 and 28). Put the lower one in "n" and the other in "n2". "7-9", "7/9", "7 & 9", "2 pole", "double" mean this. Otherwise "n2" is null.\n'
+'- name: fix the spelling, translate Spanish to English, and make it short: 2 to 4 words and never more than 28 characters, sentence case (first letter capital, the rest lower case, except GFCI, AFCI, AC, EV, HVAC and similar). Use "recs" for receptacles/outlets/plugs and "lights" for lighting. Keep GFCI / AFCI when the line says it. Examples: "Kitchn countr recepticals" -> "Kitchen counter recs"; "luces del baño" -> "Bathroom lights"; "garbage disposal" -> "Disposal"; "fridge" -> "Refrigerator"; "range / stove 2 pole" -> "Range"; "a/c condensor #1" -> "AC condenser 1"; "lavaplatos" -> "Dishwasher".\n'
+'- amps: the breaker size as a number (15, 20, 30…) only when the input gives it; otherwise null.\n- A spare / empty / blank breaker: name "Spare", amps null.\n'
+'- You are also given the breakers that are already on the list. Return ONLY the breakers the new input mentions (new ones, or ones it corrects). Do not repeat the others.';
async function aiCall(body){const Cf=window.EX_CFG||{};const s=window.EX_sb?(await EX_sb.auth.getSession()).data.session:null;
  const r=await fetch(String(Cf.url||'').replace(/\/$/,'')+'/functions/v1/ai',{method:'POST',headers:Object.assign({'Content-Type':'application/json',apikey:Cf.anonKey||''},s?{Authorization:'Bearer '+s.access_token}:{}),body:JSON.stringify(body)});
  let j=null;try{j=await r.json();}catch(e){}if(!r.ok||!j)throw new Error((j&&j.error)||'AI did not answer');
  return JSON.parse(String(j.text||'').replace(/^[^{]*/,'').replace(/[^}]*$/,''));}
let FAIL={};
async function readIn(p,kind,payload){const id=p.id;let n=0,err='';
  try{const have=nums(p).map(k=>{const c=C(p,k);return k+(c.two?'-'+(k+2):'')+' | '+(c.sp?'Spare':c.t)+' | '+(c.a||'');}).join('\n');
    const msg='Panel: '+(p.name||'')+', '+p.spaces+' spaces (odd numbers on the left side, even numbers on the right side).\nAlready on the list:\n'+(have||'(nothing yet)')+'\n\n'
      +(kind==='photo'?'New input: the attached picture'+(payload.images.length>1?'s':'')+' of the list.':'New input ('+(kind==='voice'?'spoken, from voice-to-text':'typed')+'):\n'+payload.text);
    const body={tier:'full',system:SYS,messages:[{role:'user',content:msg}]};if(payload.images)body.images=payload.images;
    const o=await aiCall(body);const q=P(id);if(!q)return;n=merge(q,o&&o.circuits);if(n)touch(q);else err='none';}
  catch(e){err='fail';console.warn('p32 ai',e);}
  busy(false);const q=P(id);if(!q)return;
  FAIL[id]=err?{kind,none:err==='none'}:null;['m-p32i','m-p32s'].forEach(close);P32.list(id);
  if(!err)tell(n+' '+L(n===1?'breaker read':'breakers read'),'green');}
function merge(p,arr){const m=M();if(!Array.isArray(arr))return 0;let k=0;const S=+p.spaces||0;
  arr.forEach(x=>{if(!x||typeof x!=='object')return;const n=parseInt(x.n,10);if(!(n>=1&&n<=S))return;let name=String(x.name==null?'':x.name).replace(/\s+/g,' ').trim().slice(0,32);if(!name)return;
    const sp=/^spare$/i.test(name);const a=+x.amps>0&&+x.amps<=1200?Math.round(+x.amps):null;const two=!sp&&parseInt(x.n2,10)===n+2&&n+2<=S;
    if(isSecond(p,n)){const u=C(p,n-2);if(u)delete u.two;}
    const c={t:sp?'Spare':name,a:sp?null:a,raw:String(x.raw==null?'':x.raw).replace(/\s+/g,' ').trim().slice(0,120),by:m?m.id:'',ts:Date.now()};if(sp)c.sp=true;if(two){c.two=true;delete p['c_'+(n+2)];}
    if(!c.raw)delete c.raw;p['c_'+n]=c;k++;});return k;}

/* ---------- 4: check the list ---------- */
P32.list=function(id,keepScroll){const p=P(id);if(!p)return;cur=id;const old=$('m-p32a');const y=keepScroll&&old?(old.querySelector('.p32rows')||{}).scrollTop||0:0;const S=+p.spaces||0;const fx=fixedN(p),fl=FAIL[id];
  let rows='';for(let n=1;n<=S;n++){if(isSecond(p,n))continue;const c=C(p,n);const two=!!(c&&c.two);const ch=chg(c);
    rows+='<button class="p32cr'+(c?'':' em')+'" onclick="P32.edit(\''+J(id)+'\','+n+')"><span class="p32no'+(two?' w':'')+'">'+n+(two?'·'+(n+2):'')+'</span><span class="p32nm'+(c&&c.sp?' sp':'')+'">'+(c?E(c.sp?L('Spare'):c.t):E(L('Empty')))+(ch?'<s>'+E(c.raw)+'</s>':'')+'</span><span class="p32am">'+(c&&c.a?c.a:'')+'</span><span class="p32ed">'+I('pen')+'</span></button>';}
  const note=fl?'<div class="p32note red">'+I('warn')+'<span><b>'+E(L(fl.none?'The app did not find any breakers in it.':'The app could not read it.'))+'</b> '+E(L(fl.kind==='photo'?'Your picture is saved under Original. You can type the breakers here, or try again.':'Your words are saved under Original. You can type the breakers here, or try again.'))+'</span></div>'
    :fx?'<div class="p32note">'+I('spark')+'<span><b>'+E(L('We fixed'))+' '+fx+' '+E(L(fx===1?'name':'names'))+'.</b> '+E(L('The old words are shown under them in gray. Tap any line to change it.'))+'</span></div>':'';
  const el=open('m-p32a',dk(p.name,E(sub(p))+' · '+E(cnt(p)),'m-p32a','<button class="p32cb" onclick="P32.add(null,\''+J(id)+'\')" aria-label="'+E(L('Panel details'))+'">'+I('pen')+'</button>')
   +'<div class="p32sc" style="padding-top:12px">'+note+'<div class="p32crd p32rows">'+rows+'</div></div>'
   +'<div class="p32foot col"><div class="p32two"><button class="p32btn w sm" onclick="P32.more(\''+J(id)+'\')">'+I('plus')+E(L('Add a breaker'))+'</button><button class="p32btn w sm" onclick="P32.orig(\''+J(id)+'\')">'+I('img')+E(L('Original'))+'</button></div>'
   +'<button class="p32btn g" onclick="P32.make(\''+J(id)+'\')">'+I('check')+E(L('Looks right, make the sticker'))+'</button></div>');
  const r=el.querySelector('.p32rows');if(r)r.scrollTop=y;};
P32.make=id=>{const p=P(id);if(!p)return;if(!nNamed(p)){tell(L('Put in at least one breaker first.'));return;}FAIL[id]=null;close('m-p32a');P32.sticker(id);};
P32.more=function(id){const p=P(id);if(!p)return;const big=(ic,t1,t2,act)=>'<button class="p32big" onclick="'+act+'"><span class="p32ic">'+I(ic)+'</span><div class="p32pw"><b>'+E(L(t1))+'</b><small>'+E(L(t2))+'</small></div>'+I('chev')+'</button>';
  open('m-p32m','<div class="p32sh"><div class="p32grab"></div>'+big('pen','One breaker','Type one breaker by hand.','P32.close(\'m-p32m\');P32.edit(\''+J(id)+'\',0)')+'<div style="height:9px"></div>'
    +big('cam','More from a picture, voice or typing','It is added to the list. Nothing is erased.','P32.close(\'m-p32m\');P32.input(\''+J(id)+'\')')+'</div>',true);};

/* ---------- 5: change one breaker ---------- */
let ED=null;const EAMPS=[15,20,30,40,50,60];
P32.edit=function(id,n){const p=P(id);if(!p)return;const S=+p.spaces||0;let add=false;
  if(!n){add=true;n=0;for(let k=1;k<=S;k++){if(!C(p,k)&&!isSecond(p,k)){n=k;break;}}if(!n)n=1;}
  const c=C(p,n);ED={id,n,add,name:c&&!c.sp?c.t||'':'',amps:c&&c.a||0,ampsO:!!(c&&c.a)&&!EAMPS.includes(+c.a),two:!!(c&&c.two),raw:c&&c.raw||''};drawEdit();
  setTimeout(()=>{const i=$(add?'p32en':'p32et');if(i&&!ED.name){try{i.focus();}catch(e){}}},80);};
function drawEdit(){const d=ED;if(!d)return;const p=P(d.id);if(!p)return;const c=C(p,d.n);
  const chip=(on,lab,act)=>'<button class="p32chip'+(on?' on':'')+'" onclick="'+act+'">'+E(lab)+'</button>';
  open('m-p32e','<div class="p32sh"><div class="p32grab"></div><div class="p32shh"><b>'+E(L('Breaker'))+' '+(d.add?'':d.n+(d.two?' · '+(d.n+2):''))+'</b><button class="p32link red" onclick="P32.eSpare()">'+E(L('Make it a spare'))+'</button></div>'
   +(d.add?'<div class="p32lab" style="margin-top:12px">'+E(L('Breaker number'))+'</div><input class="p32inp" id="p32en" data-nomic="1" inputmode="numeric" maxlength="2" value="'+(d.n||'')+'" oninput="P32.eT(\'n\',this.value)">':'')
   +'<div class="p32lab" style="margin-top:14px">'+E(L('Name'))+'</div><input class="p32inp" id="p32et" maxlength="32" placeholder="'+E(L('What is this breaker for?'))+'" value="'+E(d.name)+'" oninput="P32.eT(\'name\',this.value)">'
   +(chg({raw:d.raw,t:d.name||' '})?'<div class="p32mut" style="margin:6px 4px 0">'+E(L('It was written:'))+' "'+E(d.raw)+'"</div>':'')
   +'<div class="p32lab" style="margin-top:14px">'+E(L('Amps'))+'</div><div class="p32chips">'+EAMPS.map(a=>chip(!d.ampsO&&d.amps===a,String(a),'P32.eA('+a+')')).join('')+chip(d.ampsO,L('Other'),'P32.eA(0)')+'</div>'
   +(d.ampsO?'<input class="p32inp" id="p32ea" data-nomic="1" style="margin-top:9px" inputmode="numeric" maxlength="4" placeholder="'+E(L('How many amps'))+'" value="'+(d.amps||'')+'" oninput="P32.eT(\'amps\',this.value)">':'')
   +'<div class="p32swr" onclick="P32.eTwo()"><div class="p32pw"><b>'+E(L('2-pole breaker'))+'</b><small>'+E(L('Takes two spaces:'))+' '+(d.n||'?')+' '+E(L('and'))+' '+(d.n?d.n+2:'?')+'</small></div><span class="p32sw'+(d.two?'':' off')+'"></span></div>'
   +'<button class="p32btn g" style="margin-top:16px;width:100%" onclick="P32.eSave()">'+E(L('Save'))+'</button>'
   +(c?'<button class="p32link" style="margin:12px auto 0" onclick="P32.eClear()">'+E(L('Clear this breaker'))+'</button>':'')+'</div>',true);}
P32.eT=(k,v)=>{if(!ED)return;if(k==='name')ED.name=String(v);else ED[k]=parseInt(String(v).replace(/\D/g,''),10)||0;};
P32.eA=a=>{if(!ED)return;if(!a){ED.ampsO=true;if(EAMPS.includes(ED.amps))ED.amps=0;drawEdit();const i=$('p32ea');if(i)i.focus();}else{ED.ampsO=false;ED.amps=ED.amps===a?0:a;drawEdit();}};
function twoBad(p,n){const S=+p.spaces||0;if(n+2>S)return L('A 2-pole needs the space under it, and this is the last one on that side.');
  const u=C(p,n+2);if(u&&named(u))return (n+2)+' '+L('is already used by')+' "'+u.t+'". '+L('Clear it first, then make this a 2-pole.');return '';}
function slotBad(p,n){const S=+p.spaces||0;if(!(n>=1&&n<=S))return L('That breaker number is not on this panel.');if(isSecond(p,n))return n+' '+L('is the second space of the 2-pole above it.');return '';}
P32.eTwo=()=>{const d=ED;if(!d)return;const p=P(d.id);if(!p)return;if(!d.two){const b=(d.add?slotBad(p,d.n):'')||twoBad(p,d.n);if(b){tell(b);return;}}d.two=!d.two;drawEdit();};
P32.eSave=function(){const d=ED,m=M();if(!d||!m)return;const p=P(d.id);if(!p)return;const name=String(d.name||'').replace(/\s+/g,' ').trim().slice(0,32);
  const sb=slotBad(p,d.n);if(sb){tell(sb);return;}if(!name){tell(L('Write what this breaker is for.'));return;}
  if(d.two){const b=twoBad(p,d.n);if(b){tell(b);return;}}
  const old=C(p,d.n);const c={t:/^spare$/i.test(name)?'Spare':name,a:d.amps>0?d.amps:null,by:m.id,ts:Date.now()};if(/^spare$/i.test(name)){c.sp=true;c.a=null;}else if(d.two){c.two=true;delete p['c_'+(d.n+2)];}
  if(old&&old.raw)c.raw=old.raw;p['c_'+d.n]=c;FAIL[d.id]=null;touch(p);close('m-p32e');redraw();};
P32.eSpare=function(){const d=ED,m=M();if(!d||!m)return;const p=P(d.id);if(!p)return;const sb=slotBad(p,d.n);if(sb){tell(sb);return;}p['c_'+d.n]={t:'Spare',a:null,sp:true,by:m.id,ts:Date.now()};touch(p);close('m-p32e');redraw();};
P32.eClear=function(){const d=ED;if(!d)return;const p=P(d.id);if(!p)return;delete p['c_'+d.n];touch(p);close('m-p32e');redraw();};

/* ---------- original ---------- */
P32.orig=function(id){const p=P(id);if(!p)return;const O=(Array.isArray(p.orig)?p.orig:[]).filter(o=>o&&(o.u||o.t));const KL={photo:'Picture',voice:'Said',typed:'Typed'};
  const who=o=>'<small>'+E(L(KL[o.k]||'Typed'))+' · '+E(nm(o.by))+' · '+E(fmtDay(o.ts,ES_ON()))+'</small>';
  P32._og=O.filter(o=>o.u).map(o=>o.u);let pi=0;
  open('m-p32o',dk(p.name,E(L('Original')),'m-p32o')+'<div class="p32sc" style="padding-top:12px">'+(O.length?O.map(o=>o.u?'<div class="p32crd p32og"><img src="'+E(o.u)+'" alt="" onclick="P32.ogView('+(pi++)+')">'+who(o)+'</div>':'<div class="p32crd p32og"><div class="p32ogt">'+E(o.t)+'</div>'+who(o)+'</div>').join(''):'<div class="p32mut" style="margin:10px 4px">'+E(L('Nothing was put in yet.'))+'</div>')+'</div>');};
P32.ogView=i=>{try{viewPhotos(P32._og,i);const v=$('pv');if(v)v.style.zIndex=String(zTop+60);}catch(e){try{window.open(P32._og[i],'_blank');}catch(x){}}};

/* ---------- 6: the sticker ---------- */
let assets=null;
function loadAssets(){if(assets)return assets;const v=window.EX_VER||'1';
  const ff=(fam,file,w)=>['latin','latin-ext'].map(sub=>'@font-face{font-family:"'+fam+'";font-style:normal;font-weight:'+w+';font-display:block;src:url("panel/fonts/'+file+'-'+sub+'-'+w+'-normal.woff2") format("woff2");unicode-range:'+(sub==='latin'?'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD':'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF')+'}').join('');
  const st=document.createElement('style');st.id='p32fonts';st.textContent=[500,600,700].map(w=>ff('P32Poppins','poppins',w)).join('')+[400,500,600].map(w=>ff('P32Inter','inter',w)).join('')+[500,600].map(w=>ff('P32DMSans','dm-sans',w)).join('');document.head.appendChild(st);
  const qr=new Promise(ok=>{if(window.qrcode)return ok();const s=document.createElement('script');s.src='panel/qr.js?'+v;s.onload=()=>ok();s.onerror=()=>ok();document.head.appendChild(s);});
  const fonts=(async()=>{try{await Promise.all(['700 34pt P32Poppins','600 16pt P32Poppins','500 9pt P32Poppins','400 10pt P32Inter','500 10pt P32Inter','600 10pt P32Inter','600 14pt P32DMSans','500 8pt P32DMSans'].map(f=>document.fonts.load(f,'Main Panel 0123456789')));}catch(e){}})();
  const wait=Promise.race([Promise.all([qr,fonts]),new Promise(ok=>setTimeout(ok,6000))]);
  assets=wait.then(()=>true);return assets;}
const LOGO='logo-dark.svg',MARK='panel/mark-red.svg';
function qrSvg(text){try{if(!window.qrcode)return '';const q=qrcode(0,'M');q.addData(text);q.make();const n=q.getModuleCount();let d='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+='M'+c+' '+r+'h1v1h-1z';
  return '<svg viewBox="-1 -1 '+(n+2)+' '+(n+2)+'" shape-rendering="crispEdges"><path d="'+d+'" fill="#212229"/></svg>';}catch(e){return '';}}
const link=id=>location.origin+location.pathname+'?panel='+encodeURIComponent(id);
function sizes(p){const R=Math.max(1,Math.ceil((+p.spaces||2)/2));const fed=!!(p.fed&&p.fed.name);
  let rh=Math.min(.438,(fed?4.53:4.8825)/R);   // inches: the room for the rows in the card, split evenly (gen8: 42 → .2325, 30 fed → .302, 20 fed → .438)
  const pts=[[.2325,9.8],[.302,11.2],[.438,13.5]];let fs;
  if(rh<=pts[0][0])fs=Math.max(5.6,9.8*rh/.2325);else if(rh>=pts[2][0])fs=13.5;else{const i=rh<pts[1][0]?0:1;const a=pts[i],b=pts[i+1];fs=a[1]+(b[1]-a[1])*(rh-a[0])/(b[0]-a[0]);}
  return {R,rh,fs,fed};}
function stickerHTML(p){const s=siteOf(p);const Ls=ofSite(p.site);const x=Math.max(1,Ls.findIndex(q=>q.id===p.id)+1),y=Math.max(1,Ls.length);const z=sizes(p);const S=+p.spaces||0;
  const col=start=>{let h='';for(let n=start;n<=S;n+=2){if(isSecond(p,n))continue;const c=C(p,n);const two=!!(c&&c.two);const sp=!c||c.sp;
      h+='<div class="pkr'+(two?' two':'')+(sp?' sp':'')+'"><span class="pkn"><span>'+n+'</span>'+(two?'<span>'+(n+2)+'</span>':'')+'</span><span class="pkd"><span class="pkt">'+E(sp?'Spare':c.t)+'</span>'+(two?'<span class="pk2">2-pole</span>':'')+'</span><span class="pka">'+(!sp&&c.a?c.a:'')+'</span></div>';}
    return h;};
  const nt='<div class="pknt"><span class="pkk">Added later</span><div class="pkcols"><div class="pkcol"><span class="pkln"></span></div><div class="pkcol"><span class="pkln"></span></div></div></div>';
  const city=cityOf(s);const nb=z.rh>=.2325?'min(.26in, calc('+z.rh+'in - 7.6pt))':(z.rh*.546)+'in';const nb2=z.rh>=.2325?'calc('+z.rh+'in - 3.8pt)':(z.rh*.77)+'in';
  return '<div class="p32st" data-fs="'+z.fs+'" data-rh="'+z.rh+'" style="--rh:'+z.rh+'in;--fs:'+z.fs+'pt;--nb:'+nb+';--nb2:'+nb2+';--nfs:'+Math.min(8.8,z.fs*.9)+'pt">'
   +'<div class="pkh'+(z.fed?' fed':'')+'"><div class="pkglow"></div><img class="pkmk" src="'+MARK+'" alt=""><div class="pkhi"><img class="pklg" src="'+LOGO+'" alt="electrix">'
     +'<div class="pklbl">Panel '+x+' of '+y+'</div><div class="pkname">'+E(p.name||'')+'</div>'
     +'<div class="pkrow"><div class="pkadr">'+E(street(s))+(city?'<span>, '+E(city)+'</span>':'')+'</div><div class="pkchs">'+(p.amps?'<span class="pkch">'+E(p.amps)+'A</span>':'')+'<span class="pkch">120/240V</span><span class="pkch">'+S+' spaces</span></div></div>'
     +(z.fed?'<div class="pkfedw"><span class="pkfed">Fed from '+E(p.fed.name)+(p.fed.brk?' · breaker '+E(p.fed.brk):'')+'</span></div>':'')+'</div></div>'
   +'<div class="pkw"><div class="pkc"><div class="pkbd"><div class="pkcols"><div class="pkcol">'+col(1)+'</div><div class="pkcol">'+col(2)+'</div></div>'+nt+'</div></div></div>'
   +'<div class="pkft"><img class="pkfm" src="'+MARK+'" alt=""><span class="pktag">We&rsquo;ve got you wired.</span><span class="pksm">Updated '+E(fmtDay(p.upd||p.ts))+'<br>Scan to open this panel in the Electrix app</span><span class="pkqr">'+qrSvg(link(p.id))+'</span></div></div>';}
/* never let text clip: shrink the name, the address and (a little) the rows until everything fits */
function fit(st){if(!st)return;try{
  const nmEl=st.querySelector('.pkname');if(nmEl){let f=34;nmEl.style.fontSize='';while(f>10&&nmEl.scrollWidth>nmEl.clientWidth+1){f-=1;nmEl.style.fontSize=f+'pt';}}
  const ad=st.querySelector('.pkadr');if(ad){let f=16.5;ad.style.fontSize='';while(f>8&&ad.scrollWidth>ad.clientWidth+1){f-=.5;ad.style.fontSize=f+'pt';}}
  const base=+st.dataset.fs;let fs=base,rh=+st.dataset.rh;st.style.setProperty('--fs',fs+'pt');st.style.setProperty('--rh',rh+'in');const rows=[...st.querySelectorAll('.pkr')];rows.forEach(r=>{r.style.fontSize='';});
  const over=r=>{const e=r.querySelector('.pkt');return !!e&&e.scrollWidth>e.clientWidth+1;};const clip=()=>rows.some(over);let k=0;
  while(k++<6&&fs>base*.9&&clip()){fs=Math.max(base*.9,fs*.97);st.style.setProperty('--fs',fs+'pt');}                       // 1: the whole list a little (at most 10%)
  rows.forEach(r=>{let f=fs,j=0;while(j++<14&&f>fs*.6&&over(r)){f*=.96;r.style.fontSize=f+'pt';}});                          // 2: only the rows that are still too long
  k=0;while(k++<30&&fs>4&&clip()){fs*=.96;st.style.setProperty('--fs',fs+'pt');rows.forEach(r=>{if(r.style.fontSize)r.style.fontSize=(fs*.6)+'pt';});}   // 3: last resort
  const bd=st.querySelector('.pkbd');k=0;while(bd&&k++<40&&bd.scrollHeight>bd.clientHeight+1){rh*=.99;st.style.setProperty('--rh',rh+'in');if(rh<.2325){st.style.setProperty('--nb',(rh*.546)+'in');st.style.setProperty('--nb2',(rh*.77)+'in');}}
  }catch(e){console.warn('p32 fit',e);}}
P32._fit=fit;
/* true if nothing on the sticker clips or runs outside it (tests use this) */
P32._check=function(st){const out=[];if(!st)return ['no sticker'];const sr=st.getBoundingClientRect();const bad=(e,w)=>out.push(w+' '+e.className+' "'+(e.textContent||'').slice(0,30)+'"');
  st.querySelectorAll('.pkbd,.pkc,.pkw,.pkft,.pkhi').forEach(e=>{if(e.scrollHeight>e.clientHeight+1)bad(e,'tall+'+(e.scrollHeight-e.clientHeight));if(e.scrollWidth>e.clientWidth+1)bad(e,'wide+'+(e.scrollWidth-e.clientWidth));});
  st.querySelectorAll('.pkt,.pkd,.pkname,.pkadr').forEach(e=>{if(e.scrollWidth>e.clientWidth+1)bad(e,'clip');});
  st.querySelectorAll('.pkft,.pknt,.pkname,.pkrow,.pkchs,.pklg,.pkqr,.pkfedw,.pkr').forEach(e=>{const r=e.getBoundingClientRect();if(r.bottom>sr.bottom+.6||r.right>sr.right+.6||r.left<sr.left-.6||r.top<sr.top-.6)bad(e,'outside');});
  const h=st.querySelector('.pkhi'),w=st.querySelector('.pkw');if(h&&w){const last=h.lastElementChild.getBoundingClientRect(),wr=w.getBoundingClientRect();if(last.bottom>wr.top+.6)bad(h.lastElementChild,'under-card');}
  return out;};
function scaleFit(){const box=$('p32pv');if(!box)return;const st=box.querySelector('.p32st');if(!st)return;const W=633.6,H=777.6;const aw=box.clientWidth,ah=box.clientHeight;if(!aw||!ah)return;const k=Math.min(aw/W,ah/H,1);
  const sh=box.querySelector('.p32pvs');sh.style.width=(W*k)+'px';sh.style.height=(H*k)+'px';st.style.transform='scale('+k+')';}
P32.sticker=function(id,again){const p=P(id);if(!p)return;cur=id;const who=nm(p.updBy||p.by);const when=isToday(p.upd||p.ts)?L('today'):fmtDay(p.upd||p.ts,ES_ON());
  open('m-p32s',dk(p.name,E(L('Sticker ready · updated'))+' '+E(when)+(who?' '+E(L('by'))+' '+E(who):''),'m-p32s','<button class="p32cb" onclick="P32.add(null,\''+J(id)+'\')" aria-label="'+E(L('Panel details'))+'">'+I('pen')+'</button>')
   +'<div class="p32sc" style="padding-top:12px;align-items:center"><div class="p32pv" id="p32pv"><div class="p32pvs">'+stickerHTML(p)+'</div></div><div class="p32mut" style="text-align:center">'+E(L('Prints on a full sheet, turned sideways. Cut on the dotted line.'))+'</div></div>'
   +'<div class="p32foot col"><button class="p32btn g" onclick="P32.print(\''+J(id)+'\')">'+I('pr')+E(L('Print the sticker'))+'</button><div class="p32two"><button class="p32btn w sm" onclick="P32.list(\''+J(id)+'\')">'+I('pen')+E(L('Edit list'))+'</button><button class="p32btn w sm" onclick="P32.orig(\''+J(id)+'\')">'+I('img')+E(L('Original'))+'</button></div></div>');
  const paint=()=>{const box=$('p32pv');if(!box||!opened('m-p32s')||cur!==id)return;const q=P(id);if(!q)return;box.querySelector('.p32pvs').innerHTML=stickerHTML(q);fit(box.querySelector('.p32st'));scaleFit();};
  fit($('p32pv').querySelector('.p32st'));scaleFit();loadAssets().then(()=>{paint();setTimeout(paint,250);});};
window.addEventListener('resize',()=>{try{if(opened('m-p32s'))scaleFit();}catch(e){}});
/* print: the system print dialog (it also saves as PDF). Only the sticker page prints. */
P32._printPrep=async function(id){const p=P(id);if(!p)return false;await loadAssets();P32._printDone();
  const st=document.createElement('style');st.id='p32pcss';st.textContent='@page{size:11in 8.5in;margin:0}#p32print{display:none}'
   +'@media print{html,body{background:#fff!important;margin:0!important;padding:0!important;height:auto!important;min-height:0!important;overflow:visible!important;position:static!important}body>*:not(#p32print){display:none!important}'
   +'#p32print{display:block!important;position:relative!important;width:11in;height:8.5in;margin:0;background:#fff;overflow:visible;-webkit-print-color-adjust:exact;print-color-adjust:exact;page-break-after:avoid;page-break-inside:avoid}}';
  document.head.appendChild(st);const d=document.createElement('div');d.id='p32print';d.innerHTML='<div class="p32pg">'+stickerHTML(p)+'<div class="p32cut"></div></div>';document.body.appendChild(d);
  d.style.cssText='display:block!important;position:fixed;left:-20000px;top:0;width:11in;height:8.5in';fit(d.querySelector('.p32st'));d.style.cssText='';
  try{await Promise.all([...d.querySelectorAll('img')].map(im=>im.complete?null:new Promise(ok=>{im.onload=im.onerror=ok;setTimeout(ok,3000);})));}catch(e){}return true;};
P32._printDone=function(){['p32pcss','p32print'].forEach(i=>{const e=$(i);if(e)e.remove();});};
P32.print=async function(id){tell(L('Getting the sticker ready…'));const ok=await P32._printPrep(id);if(!ok)return;
  const done=()=>{window.removeEventListener('afterprint',done);setTimeout(P32._printDone,400);};window.addEventListener('afterprint',done);
  setTimeout(()=>{try{window.print();}catch(e){}},120);};

/* ---------- QR deep link: ...?panel=<id> ---------- */
(function deep(){let id='';try{id=new URLSearchParams(location.search).get('panel')||'';}catch(e){}if(!id||!/^[A-Za-z0-9_.:-]{3,60}$/.test(id))return;
  const strip=()=>{try{const u=new URL(location.href);u.searchParams.delete('panel');history.replaceState(history.state,'',u.pathname+(u.searchParams.toString()?'?'+u.searchParams.toString():'')+u.hash);}catch(e){}};
  let tries=0;const t=setInterval(()=>{tries++;let m=null;try{m=M();}catch(e){}
    const ready=m&&m.id&&Array.isArray(D.sites)&&$('m-login')&&$('m-login').classList.contains('hid')&&(!$('m-pick')||$('m-pick').classList.contains('hid'));
    if(ready){const p=P(id);if(p){clearInterval(t);strip();if(!canSee(p)){tell(L('This job is not assigned to you.'));return;}
        try{if(typeof openFolder==='function')openFolder(p.site);}catch(e){}setTimeout(()=>P32.open(id),350);return;}}
    if(tries>80){clearInterval(t);strip();if(ready)tell(L('That panel was not found.'));}},500);})();

/* sync: redraw what is open when data comes in */
try{if(typeof window.renderAll==='function'&&!window.__p32sync){window.__p32sync=1;const _ra=window.renderAll;window.renderAll=function(){const r=_ra.apply(this,arguments);try{A();if(!opened('m-p32e')&&!opened('m-p32n')&&!opened('m-p32b'))redraw();}catch(e){}return r;};}}catch(e){}

/* ---------- look ---------- */
const css=`
:root{--p32bg:#f3f4f7;--p32card:#fff;--p32line:#e6e7ec;--p32line2:#eeeef2;--p32ink:#1c1d26;--p32mut:#7a7b87;--p32soft:#f1f1f5;--p32btn:#1c1d26;--p32btnInk:#fff;--p32red:#d93a2b;--p32ok:#1a6b3a;--p32okSoft:#e6f5ec;--p32okInk:#156b3a;--p32ambSoft:#fff1dc;--p32ambInk:#8a5200;--p32noteBg:#fff7e8;--p32noteLn:#f2dfb5;--p32noteInk:#6b4a00;--p32redSoft:#fdecea;--p32redInk:#b3261a;--p32dim:rgba(20,21,28,.45);--p32in:#dcdde4;--p32dk:#20212a}
html[data-theme=dark]{--p32bg:#000;--p32card:#1c1c1e;--p32line:#2c2c2e;--p32line2:#2c2c2e;--p32ink:#f2f2f7;--p32mut:#98989f;--p32soft:#2c2c2e;--p32btn:#f2f2f7;--p32btnInk:#000;--p32red:#ff6f63;--p32ok:#1f8a4c;--p32okSoft:#12331f;--p32okInk:#5fd38a;--p32ambSoft:#3a2b05;--p32ambInk:#f5c26b;--p32noteBg:#2e2410;--p32noteLn:#4a3a12;--p32noteInk:#f1d59a;--p32redSoft:#3a1f1c;--p32redInk:#ff9d94;--p32dim:rgba(0,0,0,.62);--p32in:#3a3a3d;--p32dk:#1c1c1e}
.p32{color:var(--p32ink);-webkit-font-smoothing:antialiased;font-size:15px}
.p32 button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent;text-align:left}
.p32i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.p32ov.ov{position:fixed!important;inset:0!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;background:var(--p32bg)!important;box-shadow:none!important;border:0!important;padding:0!important;overflow:hidden}
.p32ov.ov.hid{display:none!important}
.p32ov.p32sheet{background:var(--p32dim)!important;justify-content:flex-end!important}
.p32dk{background:var(--p32dk);color:#fff;border-radius:0 0 28px 28px;padding:calc(env(safe-area-inset-top,0px) + 16px) 20px 20px;flex:none}
.p32rw{display:flex;align-items:center;gap:10px}.p32ti{font-weight:700;font-size:18px;flex:1}.p32ti span{color:#ff6f63}
.p32 .p32cb{width:38px;height:38px;border-radius:50%;background:#3a3b47;display:grid;place-items:center;color:#fff;flex:none}
.p32dk h3{margin:14px 0 0;font-size:26px;font-weight:700;letter-spacing:-.6px;line-height:1.1;color:#fff;overflow-wrap:anywhere}.p32dk p{margin:4px 0 0;color:#b9bac6;font-size:14px;line-height:1.3}
.p32sc{flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:10px 13px 10px;display:flex;flex-direction:column;gap:9px}
.p32sc>*{flex:none}
.p32lab{font-size:12.5px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:var(--p32mut);margin:0 4px 7px}
.p32es .p32lab{letter-spacing:.4px}
.p32chips{display:flex;flex-wrap:wrap;gap:7px}
.p32 .p32chip{border:1px solid var(--p32in);background:var(--p32card);border-radius:99px;padding:9px 14px;font-weight:600;font-size:14.5px;color:var(--p32ink)}
.p32 .p32chip.on{background:var(--p32btn);color:var(--p32btnInk);border-color:var(--p32btn)}
.p32 .p32inp{display:block;width:100%;box-sizing:border-box;border:1px solid var(--p32in);background:var(--p32card);color:var(--p32ink);border-radius:14px;padding:13px 14px;font:inherit;font-size:16px;font-weight:600;outline:0;-webkit-appearance:none;appearance:none;margin:0}
.p32 .p32inp::placeholder{color:var(--p32mut);font-weight:500;opacity:1}
.p32 textarea.p32ta{min-height:220px;font-weight:500;line-height:1.45;resize:none;flex:1}
.p32mut{color:var(--p32mut);font-size:12.5px;line-height:1.35}
.p32foot{padding:10px 13px calc(env(safe-area-inset-bottom,0px) + 22px);display:flex;gap:9px;flex:none}.p32foot.col{flex-direction:column}
.p32two{display:flex;gap:9px}.p32two>*{flex:1;min-width:0}
.p32 .p32btn{border-radius:16px;padding:15px;text-align:center;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box}
.p32 .p32btn.g{background:var(--p32ok);color:#fff}.p32 .p32btn.w{background:var(--p32card);border:1px solid var(--p32in);color:var(--p32ink)}.p32 .p32btn.sm{padding:12px 8px;font-size:14.5px}
.p32 .p32link{display:block;font-weight:650;font-size:14px;color:var(--p32mut);padding:6px 4px}.p32 .p32link.red{color:var(--p32red)}
.p32 .p32big{display:flex;align-items:center;gap:14px;background:var(--p32card);border:1px solid var(--p32line);border-radius:20px;padding:18px 16px;width:100%;box-sizing:border-box;color:var(--p32ink)}
.p32ic{width:52px;height:52px;border-radius:16px;background:var(--p32btn);color:var(--p32btnInk);display:grid;place-items:center;flex:none}.p32ic .p32i{width:26px;height:26px}
.p32pw{flex:1;min-width:0}.p32pw b{display:block;font-weight:700;font-size:17px;letter-spacing:-.2px;line-height:1.2}.p32pw small{display:block;font-size:13px;color:var(--p32mut);margin-top:2px;line-height:1.3}
.p32note{background:var(--p32noteBg);border:1px solid var(--p32noteLn);border-radius:16px;padding:11px 14px;font-size:13.5px;color:var(--p32noteInk);display:flex;gap:9px;align-items:flex-start;line-height:1.35}
.p32note.gray{background:var(--p32soft);border-color:var(--p32line);color:var(--p32mut)}.p32note.red{background:var(--p32redSoft);border-color:transparent;color:var(--p32redInk)}
.p32crd{background:var(--p32card);border:1px solid var(--p32line);border-radius:20px;padding:6px 16px}
.p32sc>.p32rows{flex:1 1 auto;min-height:120px;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.p32 .p32cr{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--p32line2);font-size:15px;width:100%;color:var(--p32ink)}
.p32 .p32cr:first-child{border-top:0}
.p32no{width:30px;height:26px;border-radius:7px;background:var(--p32soft);display:grid;place-items:center;font-weight:700;font-size:12.5px;flex:none}.p32no.w{width:44px}
.p32nm{flex:1;min-width:0;overflow-wrap:anywhere}.p32nm s{display:block;font-size:11.5px;color:var(--p32mut);margin-top:1px;opacity:.85}
.p32nm.sp,.p32cr.em .p32nm{color:var(--p32mut)}.p32cr.em .p32nm{font-style:italic;opacity:.75}
.p32am{font-weight:600;color:var(--p32mut);font-size:14px}.p32ed{color:var(--p32mut);opacity:.6;display:flex}.p32ed .p32i{width:16px;height:16px}
.p32sh{background:var(--p32card);border-radius:26px 26px 0 0;padding:10px 18px calc(env(safe-area-inset-bottom,0px) + 24px);box-shadow:0 -10px 40px rgba(0,0,0,.25);max-height:92vh;overflow:auto}
.p32grab{width:38px;height:5px;border-radius:9px;background:var(--p32in);margin:0 auto 12px}
.p32shh{display:flex;justify-content:space-between;align-items:center;gap:10px}.p32shh b{font-weight:700;font-size:19px}
.p32swr{display:flex;align-items:center;gap:12px;margin-top:16px;cursor:pointer}.p32swr .p32pw b{font-size:15px;font-weight:650}.p32swr .p32pw small{font-size:12.5px}
.p32sw{width:46px;height:28px;border-radius:99px;background:var(--p32ok);position:relative;flex:none}.p32sw::after{content:"";position:absolute;right:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff}
.p32sw.off{background:var(--p32in)}.p32sw.off::after{right:auto;left:3px}
.p32busy{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:30px}.p32busy b{font-size:19px}.p32busy small{color:var(--p32mut);font-size:14px}
.p32spin{width:38px;height:38px;border-radius:50%;border:4px solid var(--p32line);border-top-color:var(--p32red);animation:p32sp 1s linear infinite;margin-bottom:8px}
@keyframes p32sp{to{transform:rotate(360deg)}}
.p32 .p32micb{width:72px;height:72px;border-radius:50%;background:var(--p32btn);color:var(--p32btnInk);display:grid;place-items:center;margin:8px auto 0}.p32micb .p32i{width:30px;height:30px}.p32 .p32micb.on{background:var(--p32red);color:#fff;box-shadow:0 0 0 8px rgba(217,58,43,.18)}
.p32og{padding:12px 14px}.p32og img{display:block;width:100%;border-radius:12px;max-height:60vh;object-fit:contain;background:var(--p32soft)}.p32og small{display:block;color:var(--p32mut);font-size:12.5px;margin-top:8px}.p32ogt{white-space:pre-wrap;font-size:15px;line-height:1.45;overflow-wrap:anywhere}
.p32pv{flex:1 1 auto!important;min-height:0;width:100%;display:flex;align-items:center;justify-content:center;overflow:hidden}
.p32pvs{position:relative;border-radius:10px;box-shadow:0 8px 26px rgba(20,21,28,.22);overflow:hidden;flex:none}.p32pvs .p32st{transform-origin:0 0;position:absolute;left:0;top:0}
/* job-page card rows */
.p32prow{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--j2line,#eeeff1);cursor:pointer;color:var(--j2ink,#0f1115)}
.p32card .j2h+.p32prow{border-top:0;margin-top:4px}
.p32prow .p32i{color:var(--j2mut,#8d929b);width:18px;height:18px}
.p32pic{width:42px;height:42px;border-radius:12px;background:var(--j2chip,#f1f2f4);display:grid;place-items:center;flex:none}.p32pic .p32i{width:20px;height:20px;color:var(--j2ink,#0f1115)}
.p32prow .p32pw b{font-weight:650;font-size:15.5px;letter-spacing:-.2px;display:block}.p32prow .p32pw small{font-size:12.5px;color:var(--j2mut,#8d929b);margin-top:2px;display:block;line-height:1.3}.p32prow .p32pw{flex:1;min-width:0}
.p32tag{font-size:11.5px;font-weight:650;border-radius:99px;padding:4px 9px;white-space:nowrap;flex:none}.p32tag.g{background:var(--p32okSoft);color:var(--p32okInk)}.p32tag.a{background:var(--p32ambSoft);color:var(--p32ambInk)}
/* ---------- the sticker (always the same, light or dark; sizes in inches / points so print = preview) ---------- */
.p32pg{position:relative;width:11in;height:8.5in;background:#fff;overflow:visible}.p32pg .p32st{position:absolute;left:.35in;top:.2in}
.p32cut{position:absolute;top:0;bottom:0;left:7.15in;border-left:1pt dashed #b5b5bf}
.p32st{--ink:#212229;--red:#e92c2b;--soft:#f3f3f6;--mut:#6f707d;--gap:.36in;width:6.6in;height:8.1in;overflow:hidden;display:flex;flex-direction:column;background:#f1f1f5;border:.8pt solid #d4d4dc;border-radius:16pt;color:#212229;font-family:"P32Inter","Inter",-apple-system,"Segoe UI",Arial,sans-serif;font-size:10pt;line-height:normal;text-align:left;letter-spacing:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-font-smoothing:antialiased}
.p32st,.p32st *{box-sizing:border-box}.p32st img{display:block;max-width:none}.p32st span,.p32st div{font-style:normal}
.pkh{flex:none;height:2.09in;background:#212229;color:#fff;position:relative;overflow:hidden;padding:.2in .36in 0}.pkh.fed{height:2.38in}
.pkglow{position:absolute;right:-.5in;top:-.7in;width:3.3in;height:3.3in;border-radius:50%;background:radial-gradient(circle,rgba(233,44,43,.3),rgba(233,44,43,0) 63%)}
.pkmk{position:absolute;right:-.26in;top:-.3in;height:1.72in;width:auto}
.pkhi{position:relative;height:calc(100% - .3in);overflow:hidden}
.pklg{height:.35in;width:auto}
.pklbl{margin-top:.13in;font:600 7.6pt "P32Poppins","Poppins",sans-serif;letter-spacing:2pt;text-transform:uppercase;color:#ff7a76}
.pkname{margin-top:4pt;font-family:"P32Poppins","Poppins",sans-serif;font-weight:700;font-size:34pt;line-height:1;letter-spacing:-.8pt;white-space:nowrap;overflow:hidden;max-width:4.72in;padding-bottom:1pt}
.pkrow{display:flex;justify-content:space-between;align-items:center;gap:8pt;margin-top:6pt}
.pkadr{flex:1;min-width:0;white-space:nowrap;overflow:hidden;font-family:"P32Poppins","Poppins",sans-serif;font-weight:600;font-size:16.5pt;line-height:1.15;letter-spacing:-.3pt}.pkadr span{font-weight:400;opacity:.78}
.pkchs{display:flex;gap:4pt;flex:none}.pkch{font:500 8.4pt "P32Poppins","Poppins",sans-serif;padding:2.5pt 8pt 2pt;border-radius:99pt;border:.9pt solid rgba(255,255,255,.55);white-space:nowrap;line-height:1.2}
.pkfedw{margin-top:7pt;line-height:1}.pkfed{display:inline-block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:#e92c2b;color:#fff;font:600 8.6pt "P32Poppins","Poppins",sans-serif;border-radius:99pt;padding:2.5pt 9pt 2pt;line-height:1.25}
.pkw{position:relative;flex:1;min-height:0;display:flex;margin:-.3in .2in 0}
.pkc{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:#fff;border-radius:16pt;padding:.15in .28in .12in;box-shadow:0 0 0 .8pt #e2e2ea}
.pkbd{flex:1;min-height:0;display:flex;flex-direction:column}
.pkcols{display:flex;gap:var(--gap)}.pkcol{flex:1;min-width:0;display:flex;flex-direction:column}
.pkr{height:var(--rh);flex:none;display:flex;align-items:center;font-size:var(--fs);white-space:nowrap;border-bottom:.6pt solid #e9e9ee}.pkr.two{height:calc(var(--rh)*2)}
.pkn{flex:none;width:.42in;align-self:stretch;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
.pkn span{background:#f3f3f6;border-radius:4.5pt;width:.29in;height:var(--nb);display:grid;place-items:center;font:600 var(--nfs)/1 "P32Poppins","Poppins",sans-serif;color:#212229}
.pkr.two .pkn span{height:var(--nb2);border-radius:4.5pt 4.5pt 0 0}.pkr.two .pkn span+span{border-radius:0 0 4.5pt 4.5pt}
.pkd{flex:1;min-width:0;display:flex;align-items:baseline;gap:6pt;overflow:hidden}
.pkt{font-weight:400;overflow:hidden;min-width:0;line-height:1.25}.pkr.two .pkt{font-weight:600}.pkr.sp .pkt{color:#b0b1bc}
.pk2{flex:none;font-size:7pt;font-weight:500;color:#9a9ba7}
.pka{flex:none;min-width:.3in;text-align:right;font-weight:500;font-size:92%;color:#4a4b57}
.pknt{margin-top:auto;padding-top:10pt}.pkk{display:block;font:600 6pt "P32Poppins","Poppins",sans-serif;letter-spacing:1.5pt;text-transform:uppercase;color:#8d8e9a}
.pkln{display:block;height:calc(var(--rh)*.9);max-height:.3in;border-bottom:.7pt solid #9d9eaa}
.pkft{flex:none;display:flex;align-items:center;gap:11pt;padding:.08in .34in .1in}
.pkfm{height:.3in;width:auto;flex:none}
.pktag{flex:1;font:600 14pt "P32DMSans","DM Sans","P32Inter",sans-serif;letter-spacing:-.3pt;white-space:nowrap;color:#212229}
.pksm{font:500 7.4pt/1.4 "P32DMSans","DM Sans","P32Inter",sans-serif;color:#6f707d;text-align:right;white-space:nowrap}
.pkqr{background:#fff;padding:2pt;border-radius:4pt;line-height:0;flex:none;display:inline-block;width:calc(.4in + 4pt);height:calc(.4in + 4pt)}.pkqr svg{display:block;width:.4in;height:.4in}
`;
try{const st=document.createElement('style');st.id='p32css';st.textContent=css;document.head.appendChild(st);}catch(e){}
})();
