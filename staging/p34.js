/* p34.js — Item list (Baruch approved 12/30): for a job, a no-price list of what is on the newest QuickBooks estimate, room by room
   ("Regular 3" look: every item on one line, tap to read all of it), plus "Walk the house" where the office checks each line after
   rough, changes amounts, adds extras, and gets a "Changes from the estimate" page.
   Data: D.estlists = [{id:'el_'+site, site, num, date, src, upd, blocks:[{f:floor, r:room|'', l:[{q, d, i}]}],
                        w_<b>_<n>: {q, ok, by, ts}   one walked line (b = block index, n = line index)
                        r_<b>: {done, by, ts}        room done
                        x_<id>: {b, d, q, note, by, ts, del?}   an extra, not on the estimate
                        walk: {start, by, fin, finBy, qb, qbBy}}]     (flat keys so two phones merge, like p32's c_<n>)
   The record is made by the estimate import (not here). Workers never see any of this. Owner and office change the walk; a manager
   only looks. No prices, no notifications. English + Spanish, light + dark. Off switch: window.EX_P34_OFF. */
(function(){
'use strict';
if(window.EX_P34_OFF)return;
const $=id=>document.getElementById(id);
const M=()=>{try{return me()}catch(e){return null}};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const J=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_.:-]/g,'');
const ES_ON=()=>{try{return lang()==='es'}catch(e){return false}};
const S_ES={
'Item list':'Lista de artículos','No prices':'Sin precios','no prices':'sin precios','What goes in this job':'Lo que va en este trabajo','Estimate':'Presupuesto',
'Walk the house':'Recorrer la casa','After rough':'Después del rough','Not started':'Sin empezar','Finished':'Terminado','of':'de','rooms':'cuartos','room':'cuarto','lines':'líneas','line':'línea',
'estimate':'presupuesto','1st floor':'1er piso','2nd floor':'2º piso','3rd floor':'3er piso','Basement':'Sótano','Attic':'Ático','Other':'Otros',
'Made from the newest estimate in QuickBooks. Prices are never shown.':'Hecha del presupuesto más nuevo en QuickBooks. Nunca se muestran precios.',
'check what was really done':'revisa lo que de verdad se hizo','View only':'Solo ver','rooms done':'cuartos listos','changed':'cambiados','1 changed':'1 cambiado','extras':'extras','extra':'extra','done':'listo',
'Add an extra in this room':'Agregar un extra en este cuarto','Extra · not on the estimate':'Extra · no está en el presupuesto','Remove':'Quitar','Remove this extra?':'¿Quitar este extra?',
'Save for later':'Seguir después','Finish the walk':'Terminar recorrido','Close':'Cerrar','Back':'Atrás','Less':'Menos','More':'Más','Checked':'Revisado',
'Finish the walk? Lines you did not check count as the same as the estimate.':'¿Terminar el recorrido? Las líneas que no revisaste cuentan igual que el presupuesto.','Finish':'Terminar',
'Uncheck the whole room? Amounts you changed in it go back to the estimate.':'¿Desmarcar todo el cuarto? Las cantidades que cambiaste vuelven al presupuesto.','Uncheck':'Desmarcar',
'Add an extra':'Agregar un extra','something done that is not on the estimate.':'algo que se hizo y no está en el presupuesto.','What':'Qué','How many':'Cuántos','Note (optional)':'Nota (opcional)',
'For example: receptacle':'Por ejemplo: receptacle','Why, or where':'Por qué, o dónde','Cancel':'Cancelar','Add':'Agregar','Write what the extra is.':'Escribe qué es el extra.',
'Changes from the estimate':'Cambios del presupuesto','walked by':'recorrido por','changes':'cambios','change':'cambio','lines the same':'líneas iguales','line the same':'línea igual',
'Item':'Artículo','Walked':'Recorrido','EXTRA':'EXTRA','No changes — everything matches the estimate.':'Sin cambios — todo está igual que el presupuesto.',
'Only what is different is listed, room by room, in the order of the estimate.':'Solo se pone lo que es diferente, cuarto por cuarto, en el orden del presupuesto.',
'The app does not change anything in QuickBooks.':'La app no cambia nada en QuickBooks.',
'Copy the list':'Copiar la lista','Done in QuickBooks':'Hecho en QuickBooks','Copied':'Copiado','Could not copy on this phone.':'No se pudo copiar en este teléfono.',
'Reopen the walk':'Abrir el recorrido otra vez','Reopen the walk? You can change it again, and "Done in QuickBooks" is cleared.':'¿Abrir el recorrido otra vez? Podrás cambiarlo de nuevo, y "Hecho en QuickBooks" se borra.','Reopen':'Abrir',
'This is for the office only.':'Esto es solo para la oficina.','Only the office can change the walk.':'Solo la oficina puede cambiar el recorrido.','This job has no item list yet.':'Este trabajo todavía no tiene lista de artículos.','This job is not assigned to you.':'Este trabajo no está asignado a ti.'
};
const L=k=>ES_ON()&&S_ES[k]?S_ES[k]:k;
const P34=window.P34={};
const ICO={back:'<path d="M15 5l-7 7 7 7"/>',chev:'<path d="M9 6l6 6-6 6"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
 list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',walk:'<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"/>'};
const I=k=>'<svg class="p34i" viewBox="0 0 24 24">'+ICO[k]+'</svg>';

/* ---------- data ---------- */
function A(){let v=D.estlists;if(Array.isArray(v))return v;   // the first pull can create it as {id:record}: keep those records
  const a=[];if(v&&typeof v==='object')Object.keys(v).forEach(k=>{const o=v[k];if(o&&typeof o==='object'){if(!o.id)o.id=k;a.push(o);}});D.estlists=a;return a;}
try{if(typeof D==='object'&&D)A();}catch(e){}
const rec=sid=>A().find(r=>r&&r.site===sid&&!r.deleted&&Array.isArray(r.blocks))||null;
const canSee=()=>{const m=M();return !!m&&(m.role==='owner'||m.role==='office'||m.role==='manager');};
/* 12/30 (Baruch): the item LIST is for everyone on the job, the men too; the walk and the changes page stay office / manager / owner only */
const onJob=sid=>{const m=M();if(!m)return false;if(canSee())return true;try{const s=(D.sites||[]).find(x=>x.id===sid);return !!s&&(typeof siteVisible!=='function'||!!siteVisible(s,m));}catch(e){return false;}};
const canEdit=()=>{const m=M();return !!m&&(m.role==='owner'||m.role==='office');};
const street=sid=>{try{const s=(D.sites||[]).find(x=>x.id===sid);return String((s&&s.name)||'').split(',')[0].trim()}catch(e){return ''}};
const who=id=>{try{return String(nameOf(id)||'').split(' ')[0]}catch(e){return ''}};
const day=v=>{try{return new Date(typeof v==='string'?v+'T12:00':v).toLocaleDateString(ES_ON()?'es-US':'en-US',{month:'short',day:'numeric'})}catch(e){return ''}};
/* prices must never show: drop any bracketed piece with $<digit> in it, and any bare $<number> */
const clean=d=>String(d==null?'':d).replace(/\s*[<(\[][^<>()\[\]]*\$\s*\d[^<>()\[\]]*[>)\]]/g,'').replace(/\$\s*\d[\d,.]*/g,'').replace(/\s{2,}/g,' ').trim();
P34.clean=clean;
const lines=bl=>Array.isArray(bl&&bl.l)?bl.l:[];
const nLines=r=>r.blocks.reduce((a,bl)=>a+lines(bl).length,0);
const W=(r,b,n)=>{const w=r['w_'+b+'_'+n];return w&&typeof w==='object'?w:null;};
const qOf=(r,b,n)=>{const w=W(r,b,n);return w&&w.q!=null?+w.q:+lines(r.blocks[b])[n].q||0;};
const isChg=(r,b,n)=>{const w=W(r,b,n);return !!(w&&w.ok&&+w.q!==(+lines(r.blocks[b])[n].q||0));};   // only a checked line can count as changed
const isDone=(r,b)=>!!(r['r_'+b]&&r['r_'+b].done);
const extras=(r,b)=>Object.keys(r).filter(k=>k.slice(0,2)==='x_'&&r[k]&&!r[k].del&&(b==null||r[k].b===b)).sort((x,y)=>(r[x].ts||0)-(r[y].ts||0));
const FL={'FIRST FLOOR':'1st floor','SECOND FLOOR':'2nd floor','THIRD FLOOR':'3rd floor','BASEMENT':'Basement','ATTIC':'Attic'};
const flName=f=>{const k=String(f||'').trim().toUpperCase();return FL[k]?L(FL[k]):String(f||'').toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());};
const roomName=bl=>bl.r||bl.f||'';
/* the floor buttons: the first three floors that have named rooms, everything else under "Other" */
function groups(r){const fl=[];r.blocks.forEach(bl=>{if(bl.r&&fl.length<3&&fl.indexOf(bl.f)<0)fl.push(bl.f);});
  const g=fl.map(f=>({t:flName(f),b:[]})),o={t:L('Other'),b:[]};
  r.blocks.forEach((bl,b)=>{const j=fl.indexOf(bl.f);(j<0?o:g[j]).b.push(b);});if(o.b.length)g.push(o);return g;}
function stats(r){let done=0,chg=0;r.blocks.forEach((bl,b)=>{if(isDone(r,b))done++;lines(bl).forEach((l,n)=>{if(isChg(r,b,n))chg++;});});
  return {rooms:r.blocks.length,done,chg,ex:extras(r).length};}
const plural=(n,one,many)=>n+' '+L(n===1?one:many);

/* ---------- overlays ---------- */
let zTop=190;
const st={site:'',lf:0,wf:0,xb:0};   // the open job, the chosen floor on the list and on the walk, the room of the add-extra sheet
const drawn={};                       // overlay id -> the record's upd when it was drawn (so a sync redraws only when it really changed)
function open(id,html,keep){let el=$(id);if(!el){el=document.createElement('div');el.id=id;el.className='ov hid p34ov p34'+(id==='m-p34x'?' p34dim':'');document.body.appendChild(el);el.addEventListener('click',onTap);}
  el.classList.toggle('p34es',ES_ON());  const sc=keep&&el.querySelector('.p34sc'),top=sc?sc.scrollTop:0;el.innerHTML=html;if(top){const n=el.querySelector('.p34sc');if(n)n.scrollTop=top;}
  if(el.classList.contains('hid')){el.style.zIndex=String(zTop++);try{show(id);}catch(e){el.classList.remove('hid');}}
  const r=rec(st.site);drawn[id]=r?r.upd:0;return el;}
function close(id){const el=$(id);if(el&&!el.classList.contains('hid')){try{hide(id);}catch(e){el.classList.add('hid');}el.innerHTML='';
  if(id!=='m-p34x')try{if(window.P13&&P13.refresh)P13.refresh();}catch(e){}}}
const opened=id=>{const el=$(id);return !!el&&!el.classList.contains('hid');};
function tell(msg,cls){try{toast(msg,cls);}catch(e){}}
function sure(msg,yes,label){try{askConfirm(msg,yes,label);const a=$('m-ask');if(a)a.style.zIndex=String(zTop+50);}catch(e){if(confirm(msg))yes();}}
function gate(sid,listOnly){if(listOnly?!onJob(sid):!canSee()){tell(L(listOnly?'This job is not assigned to you.':'This is for the office only.'),'warn');return null;}
  const r=rec(sid);if(!r){tell(L('This job has no item list yet.'),'warn');return null;}st.site=sid;return r;}
const head=(big,title,sub,pill,cls)=>'<div class="p34top'+(big?' big':'')+'"><button class="p34bk" data-a="close" aria-label="'+E(L('Back'))+'">'+I('back')+'</button><h1>'+E(title)+'</h1>'
  +(pill?'<span class="p34pill '+(cls||'')+'">'+E(pill)+'</span>':'')+'<div class="p34sub">'+E(sub)+'</div></div>';
const tabs=(g,cur,big)=>g.length>1?'<div class="p34tabs'+(big?' big':'')+'">'+g.map((x,i)=>'<button data-a="fl" data-k="'+i+'"'+(i===cur?' class="on"':'')+'>'+E(x.t)+'</button>').join('')+'</div>':'';
const estSub=r=>street(r.site)+(r.num?' · '+L('estimate')+' #'+r.num:'')+(r.date?' · '+day(r.date):'');

/* ---------- 1: the card on the job page ---------- */
P34.card=function(s){try{if(!s||!s.id||!onJob(s.id))return '';const r=rec(s.id);if(!r)return '';
  const w=r.walk||{},k=stats(r),id=J(s.id);
  const tag=w.fin?'<span class="p34tag g">'+E(L('Finished'))+'</span>':'<span class="p34tag a">'+E(w.start?k.done+' '+L('of')+' '+k.rooms+' '+L('rooms'):L('Not started'))+'</span>';
  const row=(fn,ic,b,sm,end)=>'<div class="p34row" onclick="P34.'+fn+'(\''+id+'\')"><span class="p34pic">'+I(ic)+'</span><div class="p34pw"><b>'+E(L(b))+'</b><small>'+E(sm)+'</small></div>'+end+'</div>';
  return '<div class="j2card p34card"><div class="j2h">'+E(L('Item list'))+' · '+nLines(r)+'</div>'
   +row('list','list','What goes in this job',L('Estimate')+(r.num?' #'+r.num:''),I('chev'))
   +(canSee()?row('walk','walk','Walk the house',L('After rough'),tag):'')+'</div>';}catch(e){console.warn('p34 card',e);return '';}};

/* ---------- 2: the list ---------- */
P34.list=function(sid,keep){const r=gate(sid,1);if(!r)return;if(!keep)st.lf=0;
  const g=groups(r);if(st.lf>=g.length)st.lf=0;
  const named=r.blocks.filter(bl=>bl.r).length;
  let h=head(0,L('Item list'),estSub(r),plural(nLines(r),'line','lines')+' · '+plural(named,'room','rooms')+' · '+L('no prices'))+tabs(g,st.lf,0);
  g[st.lf].b.forEach(b=>{const bl=r.blocks[b];
    h+='<div class="p34lc"><div class="p34gh">'+E(roomName(bl))+'</div>'+lines(bl).map(l=>'<div class="p34ln"><span class="p34q">'+E(l.q)+'</span><span class="p34nm">'+E(clean(l.d))+'</span></div>').join('')+'</div>';});
  open('m-p34l','<div class="p34sc p34tiny">'+h+'<div class="p34foot">'+E(L('Made from the newest estimate in QuickBooks. Prices are never shown.'))+'</div></div>',keep);};

/* ---------- 3: the walk ---------- */
const editing=r=>canEdit()&&!(r.walk&&r.walk.fin);
const stepH=(q,dec,inc,on,min,data)=>{const b=(a,lab,sign,off)=>'<button'+(on&&!off?' data-a="'+a+'"'+data:' disabled')+' aria-label="'+E(L(lab))+'">'+sign+'</button>';
  return '<div class="p34st">'+b(dec,'Less','−',q<=min)+'<i>'+E(q)+'</i>'+b(inc,'More','+')+'</div>';};
function lineH(r,b,n,on){const l=lines(r.blocks[b])[n],w=W(r,b,n),q=qOf(r,b,n),c=isChg(r,b,n),d=' data-b="'+b+'" data-n="'+n+'"';
  return '<div class="p34wl'+(c?' chg':'')+'" id="p34w_'+b+'_'+n+'"><div class="p34wn">'+E(clean(l.d))+'<small'+(c?' class="ch"':'')+'>'+E(L('Estimate'))+' '+E(l.q)+(c?' → '+q:'')+'</small></div>'
   +stepH(q,'dec','inc',on,0,d)+'<button class="p34ck'+(w&&w.ok?' on':'')+'"'+(on?' data-a="ok"'+d:' disabled')+' aria-label="'+E(L('Checked'))+'">'+I('check')+'</button></div>';}
function extraH(r,k,on){const x=r[k],d=' data-x="'+E(k)+'"';
  return '<div class="p34wl xtra"><div class="p34wn">'+E(clean(x.d))+'<small>'+E(L('Extra · not on the estimate'))+(x.note?' · '+E(clean(x.note)):'')+'</small></div>'
   +stepH(+x.q||1,'xdec','xinc',on,1,d)+'<button class="p34ck rm"'+(on?' data-a="xdel"'+d:' disabled')+' aria-label="'+E(L('Remove'))+'">'+I('x')+'</button></div>';}
const roomHeadH=(r,b,on)=>'<button class="p34gh" id="p34h_'+b+'"'+(on?' data-a="room" data-b="'+b+'"':' disabled')+'><span>'+E(roomName(r.blocks[b]))+'</span>'+(isDone(r,b)?'<em>✓ '+E(L('done'))+'</em>':'')+'</button>';
function roomH(r,b,on){return '<div class="p34wc" id="p34c_'+b+'">'+roomHeadH(r,b,on)+lines(r.blocks[b]).map((l,n)=>lineH(r,b,n,on)).join('')+extras(r,b).map(k=>extraH(r,k,on)).join('')
  +(on?'<button class="p34addx" data-a="addx" data-b="'+b+'">+ '+E(L('Add an extra in this room'))+'</button>':'')+'</div>';}
function progH(r){const k=stats(r);return '<div class="p34pr"><span>'+k.done+' '+E(L('of'))+' '+k.rooms+' '+E(L('rooms done'))+'</span><span>'+E(k.chg===1?L('1 changed'):k.chg+' '+L('changed'))+' · '+E(plural(k.ex,'extra','extras'))+'</span></div>'
  +'<div class="p34bar"><div style="width:'+(k.rooms?Math.round(k.done/k.rooms*100):0)+'%"></div></div>';}
P34.walk=function(sid,keep){const r=gate(sid);if(!r)return;if(r.walk&&r.walk.fin)return P34.changes(sid);if(!keep)st.wf=0;
  const g=groups(r),on=editing(r);if(st.wf>=g.length)st.wf=0;
  open('m-p34w','<div class="p34sc">'+head(1,L('Walk the house'),street(sid)+' · '+L('check what was really done'),canEdit()?'':L('View only'),'a')
   +'<div class="p34prog" id="p34pg">'+progH(r)+'</div>'+tabs(g,st.wf,1)+g[st.wf].b.map(b=>roomH(r,b,on)).join('')+'</div>'
   +'<div class="p34btns">'+(on?'<button class="p34bt" data-a="close">'+E(L('Save for later'))+'</button><button class="p34bt m" data-a="fin">'+E(L('Finish the walk'))+'</button>':'<button class="p34bt" data-a="close">'+E(L('Close'))+'</button>')+'</div>',keep);};

/* every change goes through here: one save per tap, and only the touched pieces of the page are drawn again.
   The app's save() writes the whole phone copy (about 50 ms), so it runs right after the tap is drawn, not before. */
let saving=0;
function commit(r){const m=M(),t=Date.now();if(!r.walk||!r.walk.start)r.walk=Object.assign({},r.walk,{start:t,by:m.id});
  r.upd=t;['m-p34w','m-p34c'].forEach(id=>{if(opened(id))drawn[id]=t;});
  if(!saving)saving=setTimeout(()=>{saving=0;try{save();}catch(e){}},0);}
function swap(id,html){const el=$(id);if(el)el.outerHTML=html;}
function setLine(r,b,n,q,ok){const m=M(),bl=lines(r.blocks[b]),t=Date.now();r['w_'+b+'_'+n]={q,ok,by:m.id,ts:t};
  const all=bl.every((l,i)=>{const w=W(r,b,i);return !!(w&&w.ok);});if(isDone(r,b)!==all)r['r_'+b]={done:all,by:m.id,ts:t};}
function redrawLine(r,b,n){swap('p34w_'+b+'_'+n,lineH(r,b,n,true));swap('p34h_'+b,roomHeadH(r,b,true));const p=$('p34pg');if(p)p.innerHTML=progH(r);}
function setRoom(r,b,ok){lines(r.blocks[b]).forEach((l,n)=>setLine(r,b,n,ok?qOf(r,b,n):+l.q||0,ok));commit(r);swap('p34c_'+b,roomH(r,b,true));const p=$('p34pg');if(p)p.innerHTML=progH(r);}

/* ---------- 4: add an extra ---------- */
function sheet(r,b){st.xb=b;const cnt={};r.blocks.forEach(bl=>lines(bl).forEach(l=>{const k=clean(l.i||'');if(k)cnt[k]=(cnt[k]||0)+1;}));
  const sug=Object.keys(cnt).sort((x,y)=>cnt[y]-cnt[x]).slice(0,6);
  open('m-p34x','<div class="p34sh"><div class="p34grab"></div><h2>'+E(L('Add an extra'))+'</h2><div class="p34sub">'+E(roomName(r.blocks[b]))+' · '+E(L('something done that is not on the estimate.'))+'</div>'
   +'<div class="p34lb">'+E(L('What'))+'</div><input class="p34in" id="p34xd" maxlength="120" autocomplete="off" placeholder="'+E(L('For example: receptacle'))+'">'
   +'<div class="p34sug">'+sug.map(s=>'<button data-a="chip">'+E(s)+'</button>').join('')+'</div>'
   +'<div class="p34lb">'+E(L('How many'))+'</div><div class="p34st big"><button data-a="sdec" aria-label="'+E(L('Less'))+'">−</button><i id="p34xq">1</i><button data-a="sinc" aria-label="'+E(L('More'))+'">+</button></div>'
   +'<div class="p34lb">'+E(L('Note (optional)'))+'</div><input class="p34in" id="p34xn" maxlength="160" autocomplete="off" placeholder="'+E(L('Why, or where'))+'">'
   +'<div class="p34two"><button class="p34bt" data-a="close">'+E(L('Cancel'))+'</button><button class="p34bt m" data-a="add">'+E(L('Add'))+'</button></div></div>');}
function addExtra(r){const d=$('p34xd').value.trim(),m=M(),t=Date.now(),b=st.xb;if(!d){tell(L('Write what the extra is.'),'warn');return;}
  r['x_'+t.toString(36)+Math.random().toString(36).slice(2,6)]={b,d,q:+$('p34xq').textContent||1,note:$('p34xn').value.trim(),by:m.id,ts:t};
  commit(r);close('m-p34x');swap('p34c_'+b,roomH(r,b,true));const p=$('p34pg');if(p)p.innerHTML=progH(r);}

/* ---------- 5: changes from the estimate ---------- */
function diff(r){const out=[];let n=0,chg=0;r.blocks.forEach((bl,b)=>{const rows=[];
    lines(bl).forEach((l,i)=>{if(isChg(r,b,i)){chg++;rows.push({t:clean(l.d),e:+l.q||0,w:qOf(r,b,i)});}});
    extras(r,b).forEach(k=>rows.push({t:clean(r[k].d),w:+r[k].q||1,note:clean(r[k].note),x:1}));
    if(rows.length){n+=rows.length;out.push({bl,rows});}});
  return {rooms:out,n,same:nLines(r)-chg};}   // an extra counts as a change; "the same" = estimate lines that were not changed
const copyText=r=>diff(r).rooms.map(g=>g.rows.map(x=>roomName(g.bl)+': '+(x.x?L('EXTRA')+' '+x.t+' ×'+x.w+(x.note?' ('+x.note+')':''):x.t+' '+x.e+' → '+x.w)).join('\n')).join('\n');
P34.changes=function(sid,keep){const r=gate(sid);if(!r)return;const w=r.walk||{},d=diff(r),ed=canEdit();
  let h=head(1,L('Changes from the estimate'),estSub({site:sid,num:r.num})+(w.fin?' · '+L('walked by')+' '+who(w.finBy||w.by)+', '+day(w.fin):''),
    plural(d.n,'change','changes')+' · '+d.same+' '+L(d.same===1?'line the same':'lines the same'),'a');
  d.rooms.forEach(g=>{h+='<div class="p34cc"><div class="p34gh">'+E(g.bl.r?flName(g.bl.f)+' · '+g.bl.r:flName(g.bl.f))+'</div><table><tr><th>'+E(L('Item'))+'</th><th>'+E(L('Estimate'))+'</th><th>'+E(L('Walked'))+'</th></tr>'
    +g.rows.map(x=>{const df=x.x?0:x.w-x.e;return '<tr><td>'+(x.x?'<span class="p34xt">'+E(L('EXTRA'))+'</span>':'')+E(x.t)+(x.note?'<small>'+E(x.note)+'</small>':'')+'</td><td class="o">'+(x.x?'—':x.e)+'</td><td>'+x.w
      +'<span class="p34df'+(df<0?' n':'')+(x.x?' no':'')+'">'+(df>0?'+':'−')+Math.abs(df)+'</span></td></tr>';}).join('')+'</table></div>';});
  if(!d.n)h+='<div class="p34cc p34none">'+E(L('No changes — everything matches the estimate.'))+'</div>';
  h+='<div class="p34foot">'+E(L('Only what is different is listed, room by room, in the order of the estimate.'))+'<br>'+E(L('The app does not change anything in QuickBooks.'))
   +(ed&&w.fin?'<br><button class="p34re" data-a="reopen">'+E(L('Reopen the walk'))+'</button>':'')+'</div>';
  open('m-p34c','<div class="p34sc">'+h+'</div><div class="p34btns"><button class="p34bt" data-a="copy">'+E(L('Copy the list'))+'</button>'
   +(ed&&w.fin?'<button class="p34bt m" data-a="qb"'+(w.qb?' disabled':'')+'>'+E(L('Done in QuickBooks'))+(w.qb?' ✓':'')+'</button>':'')+'</div>',keep);
  close('m-p34w');};

/* ---------- taps: one listener per page ---------- */
function onTap(e){const pg=e.currentTarget,id=pg.id;
  if(e.target===pg&&id==='m-p34x'){close(id);return;}
  const ln=id==='m-p34l'&&e.target.closest('.p34ln');if(ln){ln.classList.toggle('open');return;}
  const el=e.target.closest('[data-a]');if(!el||el.disabled)return;
  const a=el.dataset.a,r=rec(st.site);if(a==='close'){close(id);return;}
  if(!r||!(id==='m-p34l'?onJob(st.site):canSee()))return;
  if(a==='fl'){if(id==='m-p34l'){st.lf=+el.dataset.k;P34.list(st.site,1);}else{st.wf=+el.dataset.k;P34.walk(st.site,1);}return;}
  if(a==='copy'){try{navigator.clipboard.writeText(copyText(r)).then(()=>tell(L('Copied'),'ok'),()=>tell(L('Could not copy on this phone.'),'warn'));}catch(x){tell(L('Could not copy on this phone.'),'warn');}return;}
  if(!canEdit()){tell(L('Only the office can change the walk.'),'warn');return;}
  const w=r.walk||{},m=M(),t=Date.now();
  if(a==='qb'){if(w.fin&&!w.qb){w.qb=t;w.qbBy=m.id;commit(r);P34.changes(st.site,1);}return;}
  if(a==='reopen'){if(w.fin)sure(L('Reopen the walk? You can change it again, and "Done in QuickBooks" is cleared.'),()=>{w.fin=null;w.qb=null;commit(r);close('m-p34c');P34.walk(st.site);},L('Reopen'));return;}
  if(w.fin)return;   // a finished walk is closed for changes until it is reopened
  const b=+el.dataset.b,n=+el.dataset.n,x=r[el.dataset.x];
  if(a==='ok'||a==='dec'||a==='inc'){const cur=W(r,b,n),q=qOf(r,b,n);
    if(a==='ok')setLine(r,b,n,cur&&cur.ok?+lines(r.blocks[b])[n].q||0:q,!(cur&&cur.ok));   // unchecking puts the estimate amount back
    else setLine(r,b,n,Math.max(0,q+(a==='inc'?1:-1)),true);
    commit(r);redrawLine(r,b,n);}
  else if(a==='room'){if(!isDone(r,b))setRoom(r,b,true);
    else if(lines(r.blocks[b]).some((l,i)=>isChg(r,b,i)))sure(L('Uncheck the whole room? Amounts you changed in it go back to the estimate.'),()=>setRoom(r,b,false),L('Uncheck'));
    else setRoom(r,b,false);}
  else if(a==='addx')sheet(r,b);
  else if((a==='xdec'||a==='xinc')&&x){x.q=Math.max(1,(+x.q||1)+(a==='xinc'?1:-1));x.ts=t;commit(r);swap('p34c_'+x.b,roomH(r,x.b,true));}
  else if(a==='xdel'&&x)sure(L('Remove this extra?'),()=>{x.del=true;x.ts=Date.now();commit(r);swap('p34c_'+x.b,roomH(r,x.b,true));const p=$('p34pg');if(p)p.innerHTML=progH(r);},L('Remove'));
  else if(a==='fin')sure(L('Finish the walk? Lines you did not check count as the same as the estimate.'),()=>{r.walk=Object.assign({},r.walk,{fin:Date.now(),finBy:m.id});commit(r);P34.changes(st.site);},L('Finish'));
  else if(a==='chip'){$('p34xd').value=el.textContent;}
  else if(a==='sdec'||a==='sinc'){const q=$('p34xq');q.textContent=Math.max(1,(+q.textContent||1)+(a==='sinc'?1:-1));}
  else if(a==='add')addExtra(r);}

/* another phone changed this job's record: draw the open page again (never under the add-extra sheet, never for our own saves) */
try{if(typeof window.renderAll==='function'&&!window.__p34sync){window.__p34sync=1;const _ra=window.renderAll;window.renderAll=function(){const out=_ra.apply(this,arguments);
  try{A();if(st.site&&!opened('m-p34x')){const r=rec(st.site),u=r?r.upd:0;
    [['m-p34l',P34.list],['m-p34w',P34.walk],['m-p34c',P34.changes]].forEach(p=>{if(opened(p[0])&&drawn[p[0]]!==u){if(r&&(p[0]==='m-p34l'?onJob(st.site):canSee()))p[1](st.site,1);else close(p[0]);}});}}catch(e){}
  return out;};}}catch(e){}

/* ---------- styles ---------- */
const css=`
:root{--p34bg:#f4f5f6;--p34card:#fff;--p34line:#e6e7ea;--p34line2:#eeeff1;--p34ink:#0f1115;--p34mut:#8d929b;--p34sub:#6b7078;--p34soft:#f1f2f4;--p34in:#dcdee2;--p34btn:#0f1115;--p34btnInk:#fff;--p34ok:#17673c;--p34okSoft:#e8f6ee;--p34okInk:#17673c;--p34ambSoft:#fff4dc;--p34ambInk:#8a5a00;--p34chg:#fffaf0;--p34xbg:#f3f7ff;--p34blue:#1f4fb3;--p34blueSoft:#e3ecff;--p34redSoft:#fdeaea;--p34redInk:#a12020;--p34dim:rgba(15,17,21,.5)}
html[data-theme=dark]{--p34bg:#0e0f12;--p34card:#1a1b1f;--p34line:#2a2c31;--p34line2:#2a2c31;--p34ink:#f2f3f5;--p34mut:#80858f;--p34sub:#a3a7af;--p34soft:#26282d;--p34in:#3a3c42;--p34btn:#f2f3f5;--p34btnInk:#0f1115;--p34ok:#1f8a4c;--p34okSoft:#163323;--p34okInk:#4cd98a;--p34ambSoft:#3a2b05;--p34ambInk:#f5c26b;--p34chg:#2b2412;--p34xbg:#172033;--p34blue:#8fb4ff;--p34blueSoft:#1d2c4d;--p34redSoft:#3a1f1c;--p34redInk:#ff9d94;--p34dim:rgba(0,0,0,.62)}
.p34ov.ov{position:fixed!important;inset:0!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;background:var(--p34card)!important;box-shadow:none!important;border:0!important;padding:env(safe-area-inset-top,0px) 0 0!important;overflow:hidden;color:var(--p34ink);-webkit-font-smoothing:antialiased}
.p34ov.ov.hid{display:none!important}
.p34ov.p34dim{background:var(--p34dim)!important;justify-content:flex-end!important}
.p34 *{box-sizing:border-box}
.p34 button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent;text-align:left}
.p34 button:disabled{cursor:default}
.p34i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.p34sc{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--p34bg);padding-bottom:calc(env(safe-area-inset-bottom,0px) + 12px)}
/* header: small on the list, big on the walk and the changes page */
.p34top{background:var(--p34card);border-bottom:1px solid var(--p34line2);padding:8px 14px 9px;display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px}
.p34 .p34bk{width:30px;height:30px;border-radius:50%;background:var(--p34soft);display:grid;place-items:center;flex:none}.p34bk .p34i{width:15px;height:15px}
.p34top h1{font-size:18px;font-weight:800;letter-spacing:-.6px;margin:0;line-height:1.1;color:var(--p34ink)}
.p34sub{font-size:12px;color:var(--p34sub);line-height:1.35;width:100%}
.p34pill{font-size:11px;font-weight:650;border-radius:99px;padding:2px 8px;background:var(--p34okSoft);color:var(--p34okInk);margin-left:auto;white-space:nowrap}
.p34pill.a{background:var(--p34ambSoft);color:var(--p34ambInk)}
.p34top.big{flex-direction:column;flex-wrap:nowrap;align-items:flex-start;gap:0;padding:14px 20px 16px}.p34top.big .p34sub{order:2}.p34top.big .p34pill{order:3}
.p34top.big .p34bk{width:40px;height:40px;margin-bottom:12px}.p34top.big .p34bk .p34i{width:18px;height:18px}
.p34top.big h1{font-size:26px}.p34top.big .p34sub{font-size:14px;margin-top:5px}
.p34top.big .p34pill{font-size:12px;padding:4px 10px;margin:9px 0 0}
/* floor buttons */
.p34tabs{position:sticky;top:0;z-index:2;background:var(--p34bg);display:flex;gap:6px;padding:8px 12px 5px;overflow-x:auto;scrollbar-width:none}.p34tabs::-webkit-scrollbar{display:none}
.p34 .p34tabs button{flex:none;font-size:12.5px;font-weight:650;border-radius:99px;padding:6px 11px;background:var(--p34card);border:1px solid var(--p34line);white-space:nowrap;color:var(--p34ink)}
.p34 .p34tabs button.on{background:var(--p34btn);color:var(--p34btnInk);border-color:var(--p34btn)}
.p34tabs.big{gap:8px;padding:12px 14px 6px}.p34 .p34tabs.big button{font-size:14px;padding:0 13px;height:40px}
/* the list: "Regular 3" — tiny rows, no lines, every item on one line */
.p34tiny .p34top+.p34lc{margin-top:8px}
.p34lc{background:var(--p34card);border:1px solid var(--p34line);border-radius:10px;margin:0 12px 5px;padding:1px 10px 5px}
.p34gh{font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--p34mut);padding:6px 0 2px}
.p34ln{display:flex;align-items:flex-start;gap:9px;padding:1.5px 0;cursor:pointer}
.p34q{min-width:25px;height:17px;border-radius:6px;background:var(--p34soft);display:grid;place-items:center;font-weight:750;font-size:12px;flex:none;padding:0 5px}
.p34nm{flex:1;min-width:0;font-size:12px;font-weight:400;letter-spacing:-.1px;line-height:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.p34ln.open .p34nm{white-space:normal;overflow-wrap:anywhere}
.p34foot{font-size:12.5px;color:var(--p34mut);text-align:center;padding:14px 20px 8px;line-height:1.4}
/* the walk: bigger rows, made for tapping */
.p34prog{margin:12px 14px 0;background:var(--p34card);border:1px solid var(--p34line);border-radius:18px;padding:14px 16px}
.p34pr{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 10px;font-size:14px;font-weight:650}.p34pr span{white-space:nowrap}.p34pr span:last-child{color:var(--p34ambInk)}
.p34bar{height:8px;border-radius:99px;background:var(--p34line2);margin-top:9px;overflow:hidden}.p34bar div{height:100%;background:var(--p34ok);border-radius:99px}
.p34wc,.p34cc{background:var(--p34card);border:1px solid var(--p34line);border-radius:18px;margin:6px 14px 12px;padding:4px 16px 2px;overflow:hidden}
.p34 .p34wc .p34gh{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:40px;padding:5px 0 0;font-size:12px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;color:var(--p34mut)}
.p34gh em{font-style:normal;color:var(--p34okInk);letter-spacing:0;text-transform:none;font-size:12.5px;white-space:nowrap}
.p34wl{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--p34line2);min-height:52px}
.p34gh+.p34wl{border-top:0;padding-top:5px}
.p34wl.chg,.p34wl.xtra{margin:0 -16px;padding-left:16px;padding-right:16px}
.p34wl.chg{background:var(--p34chg)}.p34wl.xtra{background:var(--p34xbg)}
.p34wn{flex:1;min-width:0;font-size:16px;font-weight:600;letter-spacing:-.2px;line-height:1.25;overflow-wrap:anywhere}
.p34wn small{display:block;font-size:12.5px;font-weight:500;color:var(--p34mut);margin-top:2px;letter-spacing:0}.p34wn small.ch{color:var(--p34ambInk);font-weight:650}
.p34st{display:flex;align-items:center;flex:none;border:1px solid var(--p34in);border-radius:12px;overflow:hidden;height:44px;background:var(--p34card)}
.p34 .p34st button{width:36px;height:44px;display:grid;place-items:center;font-size:21px;font-weight:500;color:var(--p34ink);text-align:center}
.p34st i{font-style:normal;min-width:32px;text-align:center;font-weight:750;font-size:16px}
.p34 .p34st button:disabled{color:var(--p34in)}
.p34 .p34ck{width:44px;height:44px;border-radius:12px;border:1.5px solid var(--p34in);display:grid;place-items:center;flex:none;color:transparent;background:var(--p34card)}
.p34 .p34ck.on{background:var(--p34ok);border-color:var(--p34ok);color:#fff}
.p34 .p34ck.rm{color:var(--p34mut)}.p34 .p34ck.rm:disabled{color:var(--p34in)}
.p34 .p34ck:disabled{opacity:.55}
.p34 .p34addx{display:block;width:100%;min-height:42px;font-size:14px;font-weight:650;color:var(--p34blue);padding:11px 0 9px;border-top:1px solid var(--p34line2)}
.p34btns{flex:none;display:flex;gap:10px;background:var(--p34bg);border-top:1px solid var(--p34line2);padding:10px 14px calc(env(safe-area-inset-bottom,0px) + 14px)}
.p34 .p34bt{flex:1;min-width:0;height:52px;border-radius:14px;display:grid;place-items:center;text-align:center;font-size:16px;font-weight:700;letter-spacing:-.2px;white-space:nowrap;border:1px solid var(--p34in);background:var(--p34card);color:var(--p34ink)}
.p34 .p34bt.m{background:var(--p34btn);border-color:var(--p34btn);color:var(--p34btnInk)}
.p34 .p34bt.m:disabled{background:var(--p34okSoft);border-color:var(--p34okSoft);color:var(--p34okInk);font-size:15px;letter-spacing:-.3px}
/* add an extra */
.p34sh{background:var(--p34card);border-radius:22px 22px 0 0;padding:10px 18px calc(env(safe-area-inset-bottom,0px) + 20px);max-height:92vh;overflow-y:auto}
.p34grab{width:40px;height:5px;border-radius:9px;background:var(--p34in);margin:0 auto 14px}
.p34sh h2{font-size:21px;font-weight:800;letter-spacing:-.4px;margin:0 0 4px;color:var(--p34ink)}.p34sh .p34sub{font-size:14px}
.p34lb{font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--p34mut);margin:16px 0 7px}
.p34 .p34in{display:block;width:100%;height:50px;border:1.5px solid var(--p34in);border-radius:13px;padding:0 14px;font:inherit;font-size:16px;font-weight:600;color:var(--p34ink);background:var(--p34card);outline:0;margin:0;-webkit-appearance:none;appearance:none}
.p34 .p34in:focus{border-color:var(--p34ink)}.p34 .p34in::placeholder{color:var(--p34mut);font-weight:500;opacity:1}
.p34sug{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.p34 .p34sug button{font-size:14px;font-weight:600;background:var(--p34soft);border-radius:99px;padding:0 13px;height:40px;white-space:nowrap;color:var(--p34ink)}
.p34st.big{height:50px;display:inline-flex}.p34 .p34st.big button{width:52px;height:50px}.p34st.big i{min-width:52px;font-size:18px}
.p34two{display:flex;gap:10px;margin-top:20px}
/* changes from the estimate */
.p34top+.p34cc{margin-top:12px}
.p34cc{padding:6px 16px}.p34cc .p34gh{font-size:12px;letter-spacing:.7px;padding:11px 0 5px}
.p34cc table{width:100%;border-collapse:collapse}
.p34cc th{font-size:11.5px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--p34mut);text-align:right;padding:10px 0 8px 14px;white-space:nowrap}
.p34cc th:first-child{text-align:left;padding-left:0}
.p34cc td{padding:12px 0 12px 14px;border-top:1px solid var(--p34line2);font-size:16px;font-weight:600;text-align:right;white-space:nowrap;color:var(--p34ink)}
.p34cc th:first-child,.p34cc td:first-child{width:100%}
.p34cc td:first-child{padding-left:0;text-align:left;white-space:normal;line-height:1.25;padding-right:8px;overflow-wrap:break-word}
.p34cc td.o{color:var(--p34mut);font-weight:500}
.p34cc td small{display:block;font-size:12.5px;font-weight:500;color:var(--p34mut);margin-top:2px}
.p34df{display:inline-block;min-width:34px;text-align:center;font-size:12px;font-weight:700;border-radius:99px;padding:3px 8px;margin-left:6px;background:var(--p34okSoft);color:var(--p34okInk)}
.p34df.n{background:var(--p34redSoft);color:var(--p34redInk)}.p34df.no{visibility:hidden}
.p34xt{font-size:11px;font-weight:700;border-radius:99px;padding:2px 7px;background:var(--p34blueSoft);color:var(--p34blue);margin-right:6px;vertical-align:2px}
.p34none{padding:18px 16px;font-size:15px;font-weight:600;text-align:center;color:var(--p34sub)}
.p34 .p34re{display:inline-block;margin-top:6px;min-height:40px;padding:0 10px;font-size:13.5px;font-weight:650;color:var(--p34blue);text-align:center}
/* Spanish words are longer, and small phones are narrow: keep every button on one line and the header tidy */
.p34es .p34bt{font-size:15px}
.p34es .p34top:not(.big) .p34pill{margin-left:0;order:3}
@media(max-width:360px){.p34 .p34btns .p34bt{flex:1 1 auto;font-size:14.5px;padding:0 8px}.p34es .p34btns .p34bt{font-size:13.5px;padding:0 6px}.p34top:not(.big) .p34pill{margin-left:0;order:3}.p34 .p34tabs:not(.big) button{padding:6px 9px}.p34btns{gap:8px;padding-left:12px;padding-right:12px}.p34cc th{font-size:10px;letter-spacing:.2px;padding-left:8px}.p34cc td{padding-left:8px}.p34cc td{font-size:15px}.p34xt{display:table;margin:0 0 3px}.p34df{min-width:28px;padding:3px 6px;margin-left:4px}.p34row{gap:10px}.p34pw b{font-size:14.5px}.p34pw small{font-size:12px}}
/* job-page card rows */
.p34row{display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--j2line,#eeeff1);cursor:pointer;color:var(--j2ink,#0f1115)}
.p34card .j2h+.p34row{border-top:0;margin-top:4px}
.p34row>.p34i{color:var(--j2mut,#8d929b);width:18px;height:18px}
.p34pic{width:42px;height:42px;border-radius:12px;background:var(--j2chip,#f1f2f4);display:grid;place-items:center;flex:none}
.p34pw{flex:1;min-width:0}.p34pw b{font-weight:650;font-size:15.5px;letter-spacing:-.2px;display:block}.p34pw small{font-size:12.5px;color:var(--j2mut,#8d929b);margin-top:2px;display:block;line-height:1.3}
.p34tag{font-size:11.5px;font-weight:650;letter-spacing:0;text-transform:none;border-radius:99px;padding:4px 9px;white-space:nowrap;flex:none}.p34tag.g{background:var(--p34okSoft);color:var(--p34okInk)}.p34tag.a{background:var(--p34ambSoft);color:var(--p34ambInk)}
`;
if(!$('p34css')){const s=document.createElement('style');s.id='p34css';s.textContent=css;document.head.appendChild(s);}
})();
