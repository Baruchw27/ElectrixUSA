/* Electrix USA — p29: the New task form, one short page (Baruch's redesign) + repeating tasks that really stop.
   What (text · templates · Talk / Dictate / Photo / PDF / Video) · Who (chips; a crew chip opens its men, all ticked) · Where · Goes under ·
   toggles (Priority · Due · Photo needed · I check it · Repeat) · Send task.
   The form fills itself from a spoken / typed sentence (AI action 'task' in the ai function; parseVoice stays as the offline fallback).
   Nothing is ever sent without tapping Send task. Off: window.EX_P29_OFF (old form markup is gone, so only for emergencies).  */
(function(){
const $=id=>document.getElementById(id);
const tt=x=>{try{return typeof t==='function'?t(x):x;}catch(e){return x;}};
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const L29={'What':'Qué','Who':'Quién','Where':'Dónde','Goes under':'Va en','Talk':'Hablar','Dictate':'Dictar','PDF':'PDF','Due':'Fecha','Priority':'Prioridad','Repeat':'Repetir','Photo needed':'Foto necesaria','I check it when done':'Yo lo reviso al terminar','Each one ticks his part':'Cada uno marca su parte',
 'Pick date and time':'Elegir fecha y hora','Understanding…':'Entendiendo…','Type, or tap Talk / Dictate':'Escriba, o toque Hablar / Dictar','Me':'Yo','Untick who should not get it':'Quite a quien no debe recibirlo','crew only':'solo por la cuadrilla',
 'Every day':'Cada día','Every workday':'Cada día de trabajo','Every week':'Cada semana','Every 2 weeks':'Cada 2 semanas','Every 4 weeks':'Cada 4 semanas','Every month':'Cada mes','Repeats until you stop it':'Se repite hasta que lo detenga',
 'Stop repeating':'Dejar de repetir','Repeats':'Se repite','next':'siguiente','Wait — still attaching':'Espere — todavía se adjunta','Attachment':'Adjunto','Pick the day first':'Elija el día primero','Not repeating any more':'Ya no se repite','filled':'llenado'};
try{if(typeof ES==='object')Object.assign(ES,L29);}catch(e){}
const T=s=>{try{return (typeof lang==='function'&&lang()==='es'&&L29[s])||tt(s);}catch(e){return s;}};
const ME=()=>{try{return me();}catch(e){return null;}};
const TYPE_IDS=['insp','bill','mat','orr','pay','est','coll','other'];
const QUICK=['ASAP','Today','Tomorrow morning','This week'];
const REPK=[['d','Every day'],['wd','Every workday'],['w','Every week'],['w2','Every 2 weeks'],['w4','Every 4 weeks'],['m','Every month']];
const WD=['S','M','T','W','T','F','S'];
const ICO={
 photo:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.6-2h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>',
 pdf:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 14h6M9 17.5h4"/></svg>',
 dict:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6M8 6v12M12 3v18M16 7v10M20 10v4"/></svg>'};

/* ───── dates: the same arithmetic the server uses (sql/task_repeat_1204.sql, private.rep_next) ───── */
const pad=n=>String(n).padStart(2,'0');
const U=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d));};
const Y=d=>d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
const addD=(s,n)=>{const d=U(s);d.setUTCDate(d.getUTCDate()+n);return Y(d);};
function repNext(rep,prev,days,mday){
  const d0=U(prev),dw=d0.getUTCDay();
  if(rep==='d')return addD(prev,1);
  if(rep==='wd'){let n=addD(prev,1);while([0,6].includes(U(n).getUTCDay()))n=addD(n,1);return n;}
  if(rep==='w'||rep==='w2'||rep==='w4'){const step=rep==='w'?1:rep==='w2'?2:4;
    let ds=(Array.isArray(days)&&days.length?days:[dw]).map(Number).filter(x=>x>=0&&x<=6);ds=[...new Set(ds)].sort((a,b)=>a-b);if(!ds.length)ds=[dw];
    const later=ds.find(x=>x>dw);if(later!=null)return addD(prev,later-dw);
    return addD(prev,-dw+7*step+ds[0]);}
  if(rep==='m'){const first=new Date(Date.UTC(d0.getUTCFullYear(),d0.getUTCMonth()+1,1));const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    const dd=Math.min(+mday||d0.getUTCDate(),last);return Y(new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),dd)));}
  return null;}
/* the next due date of a chain, as the server will compute it: from the schedule (previous due date), never before today */
function nextDue(j,today){let prev=/^\d{4}-\d{2}-\d{2}$/.test(j.dueDate||'')?j.dueDate:null;if(!prev)return null;
  let n=repNext(j.rep,prev,j.repDays,j.repDay),g=0;while(n&&n<today&&g++<800)n=repNext(j.rep,n,j.repDays,j.repDay);return n;}
const nyToday=()=>{try{return exNyToday();}catch(e){return Y(new Date());}};
const fd=s=>{try{return U(s).toLocaleDateString(typeof LOC==='function'?LOC():undefined,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});}catch(e){return s;}};
window.EXREP={next:repNext,nextDue,kinds:REPK.map(x=>x[0])};

/* ───── the form ───── */
const JF={hand:{},filled:{},files:[],tok:0,last:'',whole:{},open_:{},tmap:{},aiOn:false,snap:null,NICK:{surely:'Shauly',shirley:'Shauly',sholi:'Shauly',lewis:'Luis',krishna:'Christian Morales'},
  rep:{on:false,kind:'w',days:null}};
window.JF=JF;
const crewsAll=()=>{try{return D.crews||[];}catch(e){return [];}};
const menOf=c=>D.emps.filter(e=>e.crew===c.id&&e.role==='worker'&&!e.inactive&&(!ME()||e.id!==ME().id)).sort((a,b)=>(b.lead?1:0)-(a.lead?1:0));
const nm=id=>{try{return nameOf(id);}catch(e){return id;}};
function chip(inp,label,cls,extra){return '<label class="jc '+(cls||'')+'"><input type="checkbox" '+inp+'><span>'+label+'</span>'+(extra||'')+'</label>';}
JF.build=function(tg){
  const box=$('jAssign');if(!box)return;const me0=ME();JF.whole={};JF.open_={};JF.tmap={};tg.forEach(x=>JF.tmap[x.id]=x);
  const crewIds=new Set(crewsAll().map(c=>c.id)),inCrew=new Set();
  crewsAll().filter(c=>JF.tmap[c.id]).forEach(c=>menOf(c).forEach(e=>inCrew.add(e.id)));
  let h='';
  tg.filter(x=>!crewIds.has(x.id)&&!inCrew.has(x.id)).forEach(x=>{h+=chip('value="'+esc(x.id)+'" data-p="1" onchange="JF.pc(this)"',x.id===me0.id?esc(T('Me')):esc(nm(x.id)));});
  const cts=tg.filter(x=>crewIds.has(x.id));
  cts.forEach(x=>{const c=crewsAll().find(k=>k.id===x.id);h+=chip('value="'+esc(c.id)+'" data-crew="1" onchange="JF.cc(this)"',esc(c.name),'crew','<i class="jcv"></i>');});
  cts.forEach(x=>{const c=crewsAll().find(k=>k.id===x.id);const men=menOf(c);
    h+='<div class="jmen" data-crew="'+esc(c.id)+'" hidden><div class="jml">'+esc(c.name)+' — '+esc(T('Untick who should not get it'))+'</div><div class="jch">'
      +men.map(e=>{const ok=!!JF.tmap[e.id];return chip('value="'+esc(e.id)+'" data-man="'+esc(c.id)+'" '+(ok?'':'disabled ')+'onchange="JF.mc(this)"',esc(e.name)+(e.lead?' ★':''),ok?'':'dis',ok?'':'<em>'+esc(T('crew only'))+'</em>');}).join('')
      +'</div></div>';});
  box.innerHTML=h;
};
const menIn=cid=>[...document.querySelectorAll('#jAssign input[data-man="'+cid+'"]')];
const crewIn=cid=>document.querySelector('#jAssign input[data-crew][value="'+cid+'"]');
const enabledMen=cid=>menIn(cid).filter(i=>!i.disabled);
function openCrew(cid,all){const row=document.querySelector('#jAssign .jmen[data-crew="'+cid+'"]');if(row)row.hidden=false;JF.open_[cid]=true;const ci=crewIn(cid);if(ci)ci.checked=true;
  if(all){enabledMen(cid).forEach(i=>i.checked=true);menIn(cid).filter(i=>i.disabled).forEach(i=>i.checked=true);JF.whole[cid]=true;}}
function closeCrew(cid){const row=document.querySelector('#jAssign .jmen[data-crew="'+cid+'"]');if(row)row.hidden=true;JF.open_[cid]=false;JF.whole[cid]=false;menIn(cid).forEach(i=>i.checked=false);const ci=crewIn(cid);if(ci)ci.checked=false;}
JF.pc=i=>{JF.hand.who=true;JF.sync();};
JF.cc=i=>{JF.hand.who=true;if(i.checked)openCrew(i.value,true);else closeCrew(i.value);JF.sync();};
JF.mc=i=>{JF.hand.who=true;const cid=i.dataset.man;JF.whole[cid]=false;JF.sync();};
JF.sync=function(){
  crewsAll().forEach(c=>{const ci=crewIn(c.id);if(!ci)return;const en=enabledMen(c.id),tk=en.filter(i=>i.checked);
    if(ci.checked&&!tk.length&&!JF.open_[c.id]&&en.length){openCrew(c.id,true);}                      // ticked directly (voice / AI / old code) → the whole crew
    else if(!ci.checked&&tk.length&&!JF.open_[c.id]){openCrew(c.id,false);}
    const on=tk.length>0;ci.checked=on;
    const whole=!!JF.whole[c.id]&&tk.length===en.length;
    menIn(c.id).filter(i=>i.disabled).forEach(i=>i.checked=whole);                                      // crew-only men follow "the whole crew"
    const row=document.querySelector('#jAssign .jmen[data-crew="'+c.id+'"]');if(row)row.hidden=!on;if(!on)JF.open_[c.id]=false;
    const lab=ci.parentNode;if(lab)lab.classList.toggle('part',on&&!whole);});
  const each=document.querySelector('#p10opts button[data-k="each"]');if(each){const any=crewsAll().some(c=>{const ci=crewIn(c.id);return ci&&ci.checked;});each.hidden=!any;if(!any)each.classList.remove('on');}
};
JF.to=function(){JF.sync();const out=[];
  document.querySelectorAll('#jAssign input[data-p]').forEach(i=>{if(i.checked)out.push(i.value);});
  crewsAll().forEach(c=>{const en=enabledMen(c.id),tk=en.filter(i=>i.checked);if(!tk.length)return;
    if(JF.whole[c.id]&&tk.length===en.length&&JF.tmap[c.id])out.push(c.id);else tk.forEach(i=>out.push(i.value));});
  return [...new Set(out)];};
JF.setWho=function(ids,crew){document.querySelectorAll('#jAssign input[type=checkbox]').forEach(i=>{if(!i.disabled)i.checked=false;});crewsAll().forEach(c=>{const r=document.querySelector('#jAssign .jmen[data-crew="'+c.id+'"]');if(r)r.hidden=true;JF.open_[c.id]=false;JF.whole[c.id]=false;});
  const done=[];
  if(crew&&crewIn(crew)){openCrew(crew,true);done.push(crewIn(crew).parentNode);}
  (ids||[]).forEach(id=>{const p=document.querySelector('#jAssign input[data-p][value="'+id+'"]');if(p){p.checked=true;done.push(p.parentNode);return;}
    const mi=document.querySelector('#jAssign input[data-man][value="'+id+'"]');if(mi&&!mi.disabled){openCrew(mi.dataset.man,false);mi.checked=true;JF.whole[mi.dataset.man]=false;done.push(mi.parentNode);}});
  JF.sync();return done;};

/* ───── small toggles ───── */
function setOn(el,on){if(el){el.classList.toggle('on',!!on);}}
function tgBtns(){const p=$('jPri'),d=$('jDueBtn'),r=$('jRepBtn');
  if(p&&!p._jf){p._jf=1;p.innerHTML='<b>'+esc(T('Priority'))+'</b>';}
  if(d&&!d._jf){d._jf=1;d.innerHTML=esc(T('Due'));}
  if(r&&!r._jf){r._jf=1;r.innerHTML=esc(T('Repeat'));}
  setOn(d,!!$('jDue').value||!!$('jDueAt').value);setOn(r,JF.rep.on);}
JF.pri=()=>{JF.hand.pri=true;const p=$('jPri');p.classList.toggle('on');p.className=p.classList.contains('on')?'sw on':'sw';};
/* due: quick words, or an exact date + time */
function dueChips(){const box=$('jDueChips');if(!box)return;const cur=$('jDue').value,at=$('jDueAt').value;
  box.innerHTML=QUICK.map(q=>'<button type="button" class="jc2'+(cur===q&&!at?' on':'')+'" data-q="'+esc(q)+'" onclick="JF.quick(this.dataset.q)">'+esc(T(q))+'</button>').join('')
   +'<button type="button" class="jc2'+(at?' on':'')+'" data-pick="1" onclick="JF.pickAt()">'+esc(T('Pick date and time'))+'</button>';
  $('jDueAt').hidden=!(at||JF.pickOpen);}
JF.dueTog=()=>{const row=$('jDueRow');if(!row.hidden&&!$('jDue').value&&!$('jDueAt').value){row.hidden=true;return;}if(row.hidden){row.hidden=false;dueChips();return;}
  JF.hand.due=true;$('jDue').value='';$('jDueAt').value='';JF.pickOpen=false;row.hidden=true;dueChips();JF.repSync();tgBtns();};
JF.quick=q=>{JF.hand.due=true;const s=$('jDue');const same=s.value===q&&!$('jDueAt').value;s.value=same?'':q;$('jDueAt').value='';JF.pickOpen=false;dueChips();JF.repSync();tgBtns();};
JF.pickAt=()=>{JF.hand.due=true;JF.pickOpen=true;$('jDue').value='';const a=$('jDueAt');if(!a.value){const n=new Date();n.setDate(n.getDate()+1);a.value=Y(new Date(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())))+'T09:00';}a.hidden=false;dueChips();JF.repSync();tgBtns();try{a.focus();}catch(e){}};
function dueSyncUI(show){const has=!!$('jDue').value||!!$('jDueAt').value;if(show&&has)$('jDueRow').hidden=false;dueChips();tgBtns();}
/* repeat */
function dueYmd(){const at=$('jDueAt').value;if(at)return at.slice(0,10);const q=$('jDue').value,t0=nyToday();
  if(q==='Tomorrow morning')return addD(t0,1);if(q==='This week'){const dw=U(t0).getUTCDay();return addD(t0,dw<=5?5-dw:6);}return t0;}
JF.repTog=()=>{JF.hand.rep=true;JF.rep.on=!JF.rep.on;JF.repSync();tgBtns();};
JF.repSync=function(){const row=$('jRepRow');if(!row)return;row.hidden=!JF.rep.on;tgBtns();if(!JF.rep.on)return;
  const k=JF.rep.kind,weekly=['w','w2','w4'].includes(k),dy=dueYmd(),dw=U(dy).getUTCDay(),days=JF.rep.days||[dw];
  row.innerHTML='<div class="jch">'+REPK.map(([v,l])=>'<button type="button" class="jc2'+(k===v?' on':'')+'" onclick="JF.repKind(\''+v+'\')">'+esc(T(l))+'</button>').join('')+'</div>'
    +(weekly?'<div class="jwd">'+WD.map((x,i)=>'<button type="button" class="'+(days.includes(i)?'on':'')+'" onclick="JF.repDay('+i+')">'+x+'</button>').join('')+'</div>':'')
    +'<div class="jnote">'+esc(T('Repeats until you stop it'))+(k==='m'?' · '+U(dy).getUTCDate()+'.':'')+'</div>';};
JF.repKind=k=>{JF.hand.rep=true;JF.rep.kind=k;JF.repSync();};
JF.repDay=i=>{JF.hand.rep=true;const dw=U(dueYmd()).getUTCDay();let d=(JF.rep.days||[dw]).slice();d=d.includes(i)?d.filter(x=>x!==i):d.concat(i);if(!d.length)d=[i];JF.rep.days=d.sort();JF.repSync();};

/* ───── marks ("filled" for a few seconds) ───── */
function mark(el){if(!el)return;el.classList.add('jfill');clearTimeout(el._jft);el._jft=setTimeout(()=>el.classList.remove('jfill'),5000);}
JF.err=function(msg,field){const e=$('jErr');if(e){e.textContent=msg;e.hidden=false;}
  const tgt={who:'jAssign',desc:'jDesc',media:'jFileList'}[field];const el=tgt&&$(tgt);if(el){el.classList.add('jbad');setTimeout(()=>el.classList.remove('jbad'),4000);try{el.scrollIntoView({block:'nearest'});}catch(e){}}};
function clearErr(){const e=$('jErr');if(e)e.hidden=true;}

/* ───── attachments: Photo and PDF at creation (same storage path as voice notes / videos: storeMedia → EX_uploadBlob) ───── */
JF.pick=kind=>{let i=$('jFileIn_'+kind);if(!i){i=document.createElement('input');i.type='file';i.id='jFileIn_'+kind;i.multiple=true;i.accept=kind==='img'?'image/*':'application/pdf,.pdf';i.style.display='none';i.onchange=()=>{[...i.files].slice(0,10).forEach(f=>JF.addFile(f,kind));i.value='';};document.body.appendChild(i);}i.click();};
function shrink(file){return new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>{const img=new Image();img.onload=()=>{const max=900;let w=img.width,h=img.height;if(w>h&&w>max){h=h*max/w;w=max;}else if(h>max){w=w*max/h;h=max;}
  const c=document.createElement('canvas');c.width=Math.max(1,w);c.height=Math.max(1,h);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>b?ok(b):bad(new Error('x')),'image/jpeg',0.72);};img.onerror=()=>bad(new Error('x'));img.src=r.result;};r.onerror=()=>bad(new Error('x'));r.readAsDataURL(file);});}
JF.addFile=async function(f,kind){const isImg=kind==='img'||/^image\//.test(f.type);const it={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),kind:isImg?'img':'pdf',name:f.name||(isImg?'photo.jpg':'file.pdf'),busy:true,url:''};JF.files.push(it);JF.drawFiles();
  try{const blob=isImg?await shrink(f):f;it.url=await storeMedia(blob,isImg?'image':'pdf');}
  catch(e){JF.files=JF.files.filter(x=>x!==it);try{toast('⚠ '+(e.message||tt('Could not send')));}catch(x){}}
  it.busy=false;JF.drawFiles();};
JF.rmFile=id=>{JF.files=JF.files.filter(x=>x.id!==id);JF.drawFiles();};
JF.busy=()=>JF.files.some(x=>x.busy);
JF.drawFiles=function(){const box=$('jFileList');if(!box)return;clearErr();
  box.innerHTML=JF.files.map(x=>'<span class="jfile'+(x.busy?' busy':'')+'" data-f="'+esc(x.kind)+'">'+(x.kind==='img'&&x.url?'<img src="'+esc(x.url)+'" alt="">':'<em>'+(x.kind==='img'?ICO.photo:ICO.pdf)+'</em>')+(x.kind==='pdf'?'<b>'+esc(x.name.slice(0,22))+'</b>':'')+(x.busy?'<u class="mspin"></u>':'')+'<button type="button" aria-label="remove" onclick="JF.rmFile(\''+x.id+'\')">✕</button></span>').join('');};
const fileEntries=()=>JF.files.filter(x=>x.url&&!x.busy).map(x=>x.kind==='img'?{d:x.url,name:x.name,by:ME().id,ts:Date.now()}:{d:'',u:x.url,name:x.name,kind:'pdf',by:ME().id,ts:Date.now()});

/* ───── what is saved on top of the old shape (called by saveJob0 with the new job) ───── */
JF.extras=function(j){const s=JF.snap||JF.live();
  if(s.kind&&TYPE_IDS.includes(s.kind))j.kind=s.kind;
  if(s.needPhoto)j.needPhoto=true;if(s.check)j.check=true;if(s.each&&(typeof crewMembers!=='function'||crewMembers(j).length))j.each=true;
  if(s.at){const d=new Date(s.at);if(!isNaN(d)){j.dueAt=d.getTime();j.dueDate=s.at.slice(0,10);j.due=d.toLocaleString(typeof LOC==='function'?LOC():undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});}}
  if(s.rep&&s.rep.on){const dd=s.at?s.at.slice(0,10):(j.dueDate||dueYmdFor(s.due));j.dueDate=dd;j.rep=s.rep.kind;
    if(['w','w2','w4'].includes(s.rep.kind))j.repDays=(s.rep.days&&s.rep.days.length?s.rep.days:[U(dd).getUTCDay()]).slice();
    if(s.rep.kind==='m')j.repDay=U(dd).getUTCDate();}
  const ph=s.files||[];if(ph.length){j.photos=(j.photos||[]).concat(ph);if(ph.some(p=>p.d))j.photo=true;}
};
function dueYmdFor(q){const t0=nyToday();if(q==='Tomorrow morning')return addD(t0,1);if(q==='This week'){const dw=U(t0).getUTCDay();return addD(t0,dw<=5?5-dw:6);}return t0;}
JF.live=()=>{const on={};document.querySelectorAll('#p10opts button.on').forEach(b=>on[b.dataset.k]=true);
  return {kind:window._p10kind||'',needPhoto:on.needPhoto,check:on.check,each:on.each,at:$('jDueAt').value||'',due:$('jDue').value,rep:{on:JF.rep.on,kind:JF.rep.kind,days:JF.rep.days},files:fileEntries()};};
JF.done=function(){JF.tok++;JF.reset();};
JF.open=function(){JF.hand={};JF.files=[];JF.rep={on:false,kind:'w',days:null};JF.last='';JF.tok++;JF.pickOpen=false;JF.snap=null;
  $('jDueAt').value='';$('jDueRow').hidden=true;$('jRepRow').hidden=true;clearErr();$('jAi').hidden=true;
  const ic=$('jIcons');ic.innerHTML='<button type="button" class="mrec" id="jTalk" onpointerdown="mRecDown(event,\'new\')">'+IC_MIC()+'<span>'+esc(T('Talk'))+'</span></button>'
   +'<button type="button" id="jDict" onclick="JF.dictate()">'+ICO.dict+'<span>'+esc(T('Dictate'))+'</span></button>'
   +'<button type="button" onclick="JF.pick(\'img\')">'+ICO.photo+'<span>'+esc(tt('Photo'))+'</span></button>'
   +'<button type="button" onclick="JF.pick(\'pdf\')">'+ICO.pdf+'<span>PDF</span></button>'
   +'<button type="button" class="mvid" onclick="mVideoPick(\'new\')">'+IC_CAM()+'<span>'+esc(tt('Video'))+'</span></button>';
  const ph=$('jDesc');ph.placeholder=T('Type, or tap Talk / Dictate');
  $('jPri')._jf=0;tgBtns();JF.drawFiles();dueChips();
  try{const q=window._p4due;if(q){const a=$('jDueAt');a.value=q+'T09:00';$('jDueRow').hidden=false;JF.pickOpen=true;dueChips();tgBtns();}}catch(e){}
  JF.aiOn=!!(window.EX_CFG&&window.EX_CFG.url&&window.EX_CFG.ai);
  document.querySelector('#m-job .md').scrollTop=0;};
JF.reset=function(){JF.files=[];};
const IC_MIC=()=>{try{return IC.mic;}catch(e){return '';}};
const IC_CAM=()=>{try{return IC.cam;}catch(e){return '';}};
JF.dictate=function(){try{toggleRec();}catch(e){}const b=$('jDict');const iv=setInterval(()=>{let on=false;try{on=!!recOn;}catch(e){}if(b)b.classList.toggle('on',on);if(!on)clearInterval(iv);},250);};

/* ───── hand choices win ───── */
document.addEventListener('change',e=>{const t0=e.target;if(!t0||!t0.id)return;if(t0.id==='jSite')JF.hand.site=true;if(t0.id==='jDueAt'){JF.hand.due=true;$('jDue').value='';JF.pickOpen=true;dueChips();JF.repSync();tgBtns();}},true);
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('#p10newtype button');if(b){window._p10kindHand=true;JF.hand.type=true;}
  const o=e.target&&e.target.closest&&e.target.closest('#p10opts button');if(o)setTimeout(tgBtns,0);},true);
document.addEventListener('input',e=>{if(e.target&&e.target.id==='jDesc')clearErr();},true);

/* ───── the form fills itself: AI action 'task' on the ai function, parseVoice offline as the fallback ───── */
const NYFMT=()=>{const d=new Date();return {today:nyToday(),weekday:new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'long'}).format(d)};};
JF.payload=function(text){const me0=ME();let tg=assignTargets();const crewIds=new Set(crewsAll().map(c=>c.id));
  const nick=name=>{const out=[];Object.keys(JF.NICK).forEach(k=>{if(String(JF.NICK[k]).toLowerCase()===String(name).toLowerCase())out.push(k);});return out;};
  const ppl=[];if(!tg.some(x=>x.id===me0.id))tg=[{id:me0.id}].concat(tg);tg.forEach(x=>{if(crewIds.has(x.id))return;ppl.push({id:x.id,name:x.id===me0.id?(me0.name||'Me'):nm(x.id),nicknames:nick(x.id===me0.id?me0.name:nm(x.id))});});
  crewsAll().filter(c=>JF.tmap[c.id]).forEach(c=>menOf(c).forEach(e=>{if(!ppl.some(p=>p.id===e.id))ppl.push({id:e.id,name:e.name,nicknames:nick(e.name)});}));
  const crews=crewsAll().filter(c=>JF.tmap[c.id]).map(c=>({id:c.id,name:c.name,men:menOf(c).map(e=>e.id)}));
  const openBy={};(D.jobs||[]).forEach(j=>{if(j.site&&j.status!=='done')openBy[j.site]=(openBy[j.site]||0)+1;});
  const sites=liveSites().filter(s=>!['done','lost'].includes(s.stage||'active')).sort((a,b)=>(openBy[b.id]||0)-(openBy[a.id]||0)).slice(0,200).map(s=>({id:s.id,addr:String(s.name||'').split(',')[0].trim().slice(0,40)}));
  const n=NYFMT();
  return {action:'task',text:String(text).slice(0,1200),today:n.today,weekday:n.weekday,tz:'America/New_York',people:ppl,crews,sites,types:TYPE_IDS.map(id=>({id}))};};
async function aiCall(payload,ms){const C=window.EX_CFG||{};const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),ms||8000);
  try{let h={'Content-Type':'application/json',apikey:C.anonKey};try{const s=window.EX_sb?(await EX_sb.auth.getSession()).data.session:null;if(s)h.Authorization='Bearer '+s.access_token;}catch(e){}
    const r=await fetch(C.url.replace(/\/$/,'')+'/functions/v1/ai',{method:'POST',headers:h,body:JSON.stringify(payload),signal:ctl.signal});
    if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(!j||!j.task)throw new Error('no task');return j.task;}
  finally{clearTimeout(to);}}
/* the answer is never trusted: ids only from the lists we sent, known words only */
JF.clean=function(r,p){if(!r||typeof r!=='object')return null;const ids=new Set(p.people.map(x=>x.id)),cr=new Set(p.crews.map(x=>x.id)),st=new Set(p.sites.map(x=>x.id)),ty=new Set(TYPE_IDS);
  const cf=r.confidence&&typeof r.confidence==='object'?r.confidence:{};const ok=k=>(typeof cf[k]==='number'?cf[k]:0.5)>=0.6;
  const o={who:[],crew:null,site:null,due:{quick:null,at:null},type:null,priority:false,rep:null,text:''};
  if(Array.isArray(r.who)&&ok('who'))o.who=[...new Set(r.who.filter(x=>typeof x==='string'&&ids.has(x)))];
  if(typeof r.crew==='string'&&cr.has(r.crew)&&ok('crew'))o.crew=r.crew;
  if(typeof r.site==='string'&&st.has(r.site)&&ok('site'))o.site=r.site;
  const d=r.due||{};if(ok('due')){if(QUICK.includes(d.quick))o.due.quick=d.quick;
    if(typeof d.at==='string'&&/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})/.test(d.at)){const day=d.at.slice(0,10);if(!isNaN(U(day))&&day>=addD(p.today,-1)&&day<=addD(p.today,800))o.due.at=day+d.at.slice(10,16);}
    if(o.due.at)o.due.quick=null;}
  if(typeof r.type==='string'&&ty.has(r.type)&&r.type!=='other'&&ok('type'))o.type=r.type;
  o.priority=r.priority===true&&ok('priority');
  const rp=r.rep;if(rp&&typeof rp==='object'&&REPK.some(x=>x[0]===rp.kind)&&ok('rep')){o.rep={kind:rp.kind,days:Array.isArray(rp.days)?[...new Set(rp.days.map(Number).filter(x=>x>=0&&x<=6))].sort():null};if(o.rep.days&&!o.rep.days.length)o.rep.days=null;}
  if(typeof r.text==='string'&&r.text.trim()&&ok('text'))o.text=r.text.trim().slice(0,1200);
  return o;};
JF.apply=function(o,sent){const marks=[];const H=JF.hand;
  if(!H.who&&(o.crew||o.who.length)){const els=JF.setWho(o.who,o.crew);els.forEach(mark);}
  if(!H.site&&o.site){const s=$('jSite');if(s&&[...s.options].some(x=>x.value===o.site)){s.value=o.site;try{s.onchange&&s.onchange();}catch(e){}mark(s);}}
  if(!H.due&&(o.due.quick||o.due.at)){$('jDue').value=o.due.quick||'';$('jDueAt').value=o.due.at||'';JF.pickOpen=!!o.due.at;$('jDueRow').hidden=false;dueChips();mark($('jDueRow'));}
  if(!H.type&&o.type){window._p10kind=o.type;window._p10kindHand=true;const tb=$('p10newtype');if(tb){tb.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.t===o.type));mark(tb.querySelector('button.on'));}}
  if(!H.pri&&o.priority){const p=$('jPri');p.className='sw on';mark(p);}
  if(!H.rep&&o.rep){JF.rep.on=true;JF.rep.kind=o.rep.kind;JF.rep.days=o.rep.days;$('jRepRow').hidden=false;mark($('jRepBtn'));}
  JF.repSync();tgBtns();
  if(o.text&&$('jDesc').value===sent){$('jDesc').value=o.text;try{$('jDesc').dispatchEvent(new Event('input',{bubbles:true}));}catch(e){}}
  JF.sync();};
/* offline fallback: the old phone parser, but never over a hand choice */
JF.fallback=function(text,keep){const H=JF.hand,keepWho=H.who?JF.to():null;const pri=$('jPri').className,due=$('jDue').value;const site=$('jSite').value;
  const wasWho=JF.to().join('|');
  try{JF._fb=true;ORIG_PV(text,keep);}finally{JF._fb=false;}
  if(H.who){JF.setWho([],null);/* restore */restoreWho(keepWho);}
  if(H.pri)$('jPri').className=pri;if(H.due)$('jDue').value=due;if(H.site)$('jSite').value=site;
  JF.sync();dueChips();tgBtns();
  if(!H.who&&JF.to().join('|')!==wasWho)JF.to().forEach(id=>{const el=document.querySelector('#jAssign input[value="'+id+'"]');mark(el&&el.parentNode);});
  if(!H.due&&$('jDue').value!==due)mark($('jDueRow'));if(!H.pri&&$('jPri').className!==pri)mark($('jPri'));};
function restoreWho(ids){const persons=[],men=[],crews=[];(ids||[]).forEach(id=>{if(crewIn(id))crews.push(id);else persons.push(id);});JF.setWho(persons,crews[0]||null);
  (ids||[]).forEach(id=>{const mi=document.querySelector('#jAssign input[data-man][value="'+id+'"]');if(mi&&!crews.includes(mi.dataset.man)){openCrew(mi.dataset.man,false);mi.checked=true;}});JF.sync();}
JF.run=async function(text,fromVoice){text=String(text||'').trim();if(text.length<6)return;if(text===JF.last&&!fromVoice)return;JF.last=text;const tok=++JF.tok;
  const fb=()=>{if(tok!==JF.tok)return;try{JF.fallback(text,true);}catch(e){}$('jAi').hidden=true;};
  if(!JF.aiOn){if(!fromVoice)fb();else $('jAi').hidden=true;return;}
  JF.tmap&&0;$('jAi').hidden=false;const p=JF.payload(text);
  try{const r=await aiCall(p,8000);if(tok!==JF.tok||$('m-job').classList.contains('hid'))return;const o=JF.clean(r,p);if(!o)throw new Error('bad');JF.apply(o,text);$('jAi').hidden=true;}
  catch(e){if(tok===JF.tok&&!$('m-job').classList.contains('hid')){if(fromVoice)$('jAi').hidden=true;else fb();}}};
JF.blur=function(){const v=$('jDesc').value;if(v.trim())JF.run(v);};
/* the old parser keeps its name; a spoken sentence (keepText false) also asks the AI */
let ORIG_PV=null;
function wrapParse(){if(typeof window.parseVoice!=='function'||window.parseVoice._p29)return;ORIG_PV=window.parseVoice;
  const w=function(text,keep){if(JF._fb)return ORIG_PV.apply(this,arguments);
    const H=JF.hand,whoNow=JF.to();const pri=$('jPri').className,due=$('jDue').value,site=$('jSite').value;
    const r=ORIG_PV.apply(this,arguments);
    if(H.who)restoreWho(whoNow);if(H.pri)$('jPri').className=pri;if(H.due)$('jDue').value=due;if(H.site)$('jSite').value=site;
    JF.sync();dueChips();tgBtns();
    if(!keep){const full=String(text||'');JF.last=full;setTimeout(()=>{if(JF.aiOn){const d=$('jDesc');const cleaned=d.value;d.value=full;JF.last='';JF.run(full,true).then(()=>{if(d.value===full&&!JF.aiOn)d.value=cleaned;}).catch(()=>{});setTimeout(()=>{if(d.value===full)d.value=cleaned;},8200);}},0);}
    return r;};
  w._p29=1;window.parseVoice=w;try{parseVoice=w;}catch(e){}}
wrapParse();
/* saveJob: remember what the form said before the (async) translation step */
if(typeof window.saveJob==='function'){const _sj=window.saveJob;const w=function(){JF.snap=JF.live();JF.snap.files=fileEntries();try{return _sj.apply(this,arguments);}finally{setTimeout(()=>{JF.snap=null;},8000);}};window.saveJob=w;try{saveJob=w;}catch(e){}}

/* ───── repeating tasks: next occurrence stays hidden until its day · Repeats line · Stop repeating ───── */
const J=id=>(D.jobs||[]).find(x=>x.id===id);
const chain=j=>{const root=j.repOf||j.id;return (D.jobs||[]).filter(x=>x&&!x.deleted&&(x.id===root||x.repOf===root));};
const canStop=(j,m)=>!!m&&(m.role==='owner'||m.role==='manager'||m.role==='office'||!!m.all||j.from===m.id);
function repLine(j){if(!j||!(j.rep||j.repOf)||j.repStop||(j.cancel&&j.status==='done'&&!j.repNext&&false))return '';
  const alive=chain(j).some(x=>x.rep&&!x.repStop&&!x.cancel&&x.status!=='done')||(j.rep&&!j.repStop&&!j.cancel);
  if(!j.rep||j.repStop||j.cancel)return '';
  let nx=null;if(j.repNext){const n=J(j.repNext);if(n&&!n.deleted&&!n.cancel&&n.dueDate)nx=n.dueDate;}
  if(!nx&&j.status==='done')nx=nextDue(j,nyToday());
  return alive||nx?(T('Repeats')+(nx?' · '+T('next')+' '+fd(nx):'')):'';}
window.P29={repLine,stop:function(id){const j=J(id);const m=ME();if(!j||!m)return;const now=Date.now();
  chain(j).forEach(x=>{x.repStop=true;x.repStopBy=m.id;x.repStopAt=now;delete x.rep;
    if(x.status!=='done'&&exFut(x)){x.status='done';x.cancel=true;x.cancelBy=m.id;x.cancelAt=now;x.cancelWhy=T('Stop repeating');x.doneAt=now;x.doneBy=m.id;}});
  try{save();}catch(e){}try{renderJobs();}catch(e){}try{if(typeof renderHome==='function')renderHome();}catch(e){}try{window.P14&&P14.rerender&&P14.rerender();}catch(e){}
  try{toast(T('Not repeating any more'),'green');}catch(e){}try{if($('m-jobd')&&!$('m-jobd').classList.contains('hid'))openJobDetail(id);}catch(e){}}};
/* going back from Done removes the hidden next occurrence (the chain must never have two open ones) */
function dropNext(j){try{if(j&&j.repNext){const n=J(j.repNext);if(n&&n.status!=='done'&&exFut(n)){n.deleted=true;}delete j.repNext;}}catch(e){}}
['undoDone'].forEach(nmf=>{if(typeof window[nmf]==='function'){const o=window[nmf];const w=function(id){const j=J(id);dropNext(j);return o.apply(this,arguments);};window[nmf]=w;try{eval(nmf+'=w');}catch(e){}}});
try{if(window.P14&&P14.undo&&!P14.undo._p29){const o=P14.undo;P14.undo=function(id){dropNext(J(id));return o.apply(this,arguments);};P14.undo._p29=1;}}catch(e){}
try{if(window.P14&&P14.rep&&!P14.rep._p29){const o=P14.rep;P14.rep=function(id,v,btn){if(!v){P29.stop(id);return;}return o.apply(this,arguments);};P14.rep._p29=1;}}catch(e){}
/* the task's detail: a quiet grey line + "Stop repeating" for whoever may edit it */
if(typeof window.openJobDetail==='function'){const _od=window.openJobDetail;const w=function(id){const r=_od.apply(this,arguments);try{
    const j=J(id),m=ME(),body=$('jobdBody');const old=$('p29rep');if(old)old.remove();
    const line=j&&repLine(j);if(line&&body){const d=document.createElement('div');d.id='p29rep';d.className='p29rep';
      d.innerHTML='<span>'+esc(line)+'</span>'+(canStop(j,m)?'<button type="button" onclick="P29.stop(\''+String(id).replace(/'/g,"\\'")+'\')">'+esc(T('Stop repeating'))+'</button>':'');
      const ch=$('jdChat')||body.lastElementChild;(ch&&ch.parentNode?ch.parentNode:body).insertBefore(d,ch||null);}}catch(e){console.error('p29 detail',e);}return r;};
  window.openJobDetail=w;try{openJobDetail=w;}catch(e){}}

/* ───── style ───── */
const st=document.createElement('style');st.textContent=`
#m-job .jl{font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--g4);margin:14px 0 6px}
#m-job .jl:first-of-type{margin-top:6px}
#m-job .jtx{position:relative}#m-job #jDesc{min-height:60px;max-height:160px;margin:0;resize:vertical}
#m-job .jai[hidden]{display:none}#m-job .jai{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--g4);padding:5px 2px 0}#m-job .jai i{width:11px;height:11px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:mspin .8s linear infinite}
#m-job #p2tpl .p2tpl{margin:6px 0 0;gap:5px;padding-bottom:2px}#m-job #p2tpl .chip{font-size:12px;padding:4px 10px;background:var(--g1);box-shadow:none;color:var(--g5)}
#m-job .jic{display:flex;gap:6px;margin-top:8px}
#m-job .jic button{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;border:0;border-radius:11px;background:var(--g1);color:var(--g5);padding:7px 2px 6px;font-size:11px;font-weight:600;touch-action:manipulation;-webkit-user-select:none;user-select:none}
#m-job .jic button svg{width:20px;height:20px}#m-job .jic button.mrec{touch-action:none;background:var(--g1)!important;color:var(--g5)!important}#m-job .jic button.mrec.on,#m-job .jic button.on{background:#D53C36!important;color:#fff!important}
#m-job .jch{display:flex;flex-wrap:wrap;gap:6px}
#m-job .jc{position:relative;display:inline-flex;align-items:center;margin:0;cursor:pointer;font-weight:500}#m-job .jc input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}
#m-job .jc>span{display:inline-block;border-radius:16px;padding:6px 12px;font-size:13px;background:var(--g1);color:var(--g5);box-shadow:inset 0 0 0 1px var(--g2)}
#m-job .jc input:checked+span{background:#1c1c1e;color:#fff;box-shadow:none}html[data-theme=dark] #m-job .jc input:checked+span{background:#fff;color:#000}
#m-job .jc.part input:checked+span{box-shadow:inset 0 0 0 2px var(--blue,#2f6fed)}
#m-job .jc.crew>span:after{content:'▾';margin-left:5px;font-size:10px;opacity:.7}#m-job .jc.crew input:checked+span:after{content:'▴'}
#m-job .jc.dis{opacity:.55;cursor:default}#m-job .jc em{font-style:normal;font-size:10px;color:var(--g4);margin-left:5px}
#m-job .jmen{flex-basis:100%;width:100%;padding:8px 10px 10px;border-radius:12px;background:var(--g1)}#m-job .jmen[hidden]{display:none}#m-job .jml{font-size:11.5px;color:var(--g4);margin-bottom:6px}
#m-job .jmen .jc>span{background:var(--card,#fff)}html[data-theme=dark] #m-job .jmen .jc>span{background:var(--g2)}
#m-job .jmen .jc input:checked+span{background:#1c1c1e;color:#fff}html[data-theme=dark] #m-job .jmen .jc input:checked+span{background:#fff;color:#000}
#m-job #jSite{margin:0}
#m-job #p10newtype .p10types{flex-wrap:nowrap;overflow-x:auto;gap:6px;padding-bottom:2px;scrollbar-width:none}#m-job #p10newtype .p10types::-webkit-scrollbar{display:none}
#m-job #p10newtype .p10types button{flex:none;border:0;border-radius:16px;padding:6px 12px;font-size:13px;font-weight:500;font-family:inherit;background:var(--g1);color:var(--g5);box-shadow:inset 0 0 0 1px var(--g2);display:inline-flex;align-items:center;gap:5px}
#m-job #p10newtype .p10types button svg{width:14px;height:14px}
#m-job #p10newtype .p10types button.on{background:#1c1c1e;color:#fff;box-shadow:none}html[data-theme=dark] #m-job #p10newtype .p10types button.on{background:#fff;color:#000}
#m-job .jtg{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px;align-items:center}
#m-job .jtg>button,#m-job #p10opts button{width:auto!important;height:auto!important;border:0!important;border-radius:16px!important;padding:7px 12px!important;font:600 12.5px/1 inherit!important;font-family:inherit!important;background:var(--g1)!important;color:var(--g5)!important;box-shadow:inset 0 0 0 1px var(--g2)!important;position:static}
#m-job .jtg>button::after{display:none!important}#m-job #p10opts{display:contents}#m-job #p10opts button[hidden]{display:none!important}
#m-job #jPri.on{background:#c0392b!important;color:#fff!important;box-shadow:none!important}
#m-job .jtg>button.on,#m-job #p10opts button.on{background:#1c1c1e!important;color:#fff!important;box-shadow:none!important}html[data-theme=dark] #m-job .jtg>button.on:not(#jPri),html[data-theme=dark] #m-job #p10opts button.on{background:#fff!important;color:#000!important}
#m-job #jPri b{color:inherit}
#m-job .jsub{margin-top:8px;padding:9px 10px;border-radius:12px;background:var(--g1)}#m-job .jsub[hidden]{display:none}
#m-job .jc2{border:0;border-radius:16px;padding:6px 12px;font-size:12.5px;font-weight:600;background:var(--card,#fff);color:var(--g5);box-shadow:inset 0 0 0 1px var(--g2);font-family:inherit}html[data-theme=dark] #m-job .jc2{background:var(--g2)}
#m-job .jc2.on{background:#1c1c1e;color:#fff;box-shadow:none}html[data-theme=dark] #m-job .jc2.on{background:#fff;color:#000}
#m-job #jDueAt{margin:8px 0 0;width:100%;font-size:16px;color-scheme:light dark}html[data-theme=dark] #m-job #jDueAt{color-scheme:dark}#m-job #jDueAt[hidden]{display:none}
#m-job .jwd{display:flex;gap:5px;margin-top:8px}#m-job .jwd button{flex:1;height:32px;border:0;border-radius:50%;max-width:38px;font-size:12px;font-weight:700;background:var(--card,#fff);color:var(--g5);box-shadow:inset 0 0 0 1px var(--g2)}html[data-theme=dark] #m-job .jwd button{background:var(--g2)}
#m-job .jwd button.on{background:#1c1c1e;color:#fff;box-shadow:none}html[data-theme=dark] #m-job .jwd button.on{background:#fff;color:#000}
#m-job .jnote{font-size:11.5px;color:var(--g4);margin-top:7px}
#m-job #jFileList{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#m-job #jFileList:empty{display:none}
#m-job .jfile{position:relative;display:inline-flex;align-items:center;gap:6px;min-width:56px;height:56px;border-radius:10px;background:var(--g1);overflow:hidden;padding:0 26px 0 0;color:var(--g5)}
#m-job .jfile img{width:56px;height:56px;object-fit:cover;display:block}#m-job .jfile em{width:56px;display:flex;justify-content:center;font-style:normal}#m-job .jfile b{font-size:11.5px;font-weight:600;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#m-job .jfile button{position:absolute;top:3px;right:3px;width:20px;height:20px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:11px;line-height:1;padding:0}#m-job .jfile.busy{opacity:.6}#m-job .jfile u{position:absolute;left:20px;top:20px}
#m-job .jerr{margin-top:12px;font-size:13px;font-weight:600;color:#c0392b}#m-job .jerr[hidden]{display:none}html[data-theme=dark] #m-job .jerr{color:#ff8a80}
#m-job .jbad{outline:2px solid #c0392b;outline-offset:2px;border-radius:10px}
#m-job .jfill{animation:jfl 5s ease-out}#m-job .jc.jfill>span,#m-job .jfill.jc2,#m-job .jtg .jfill{position:relative}
#m-job .jc.jfill>span::before,#m-job button.jfill::before,#m-job #jSite.jfill::before{content:''}
@keyframes jfl{0%,70%{box-shadow:0 0 0 3px rgba(0,168,132,.55)}100%{box-shadow:0 0 0 3px rgba(0,168,132,0)}}
#m-job .jc.jfill>span::after{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:#00a884;margin-left:6px;vertical-align:2px;animation:jdot 5s forwards}@keyframes jdot{0%,80%{opacity:1}100%{opacity:0}}
.p29rep{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:12.5px;color:var(--g4)}.p29rep button{border:0;background:none;color:var(--g4);text-decoration:underline;font-size:12.5px;padding:2px 4px}
.p14r small.p29rl,.p29rl{display:block;color:var(--g4);font-size:11.5px}
`;document.head.appendChild(st);
})();
