/* Electrix USA — p31: Purchasing (Baruch 12/13: "a whole new purchasing site for Menachem").
   Only for the owner and the people in WHO (12/13: Shia, to go over it first; Menachem is added after that). Nobody else sees the entry, and the three collections it keeps
   (psup = suppliers, pq = quotes, po = orders with their invoice) are hidden from everyone else by the database rule in sql/purchasing_1213.sql.
   Separate system: it never reads or writes QuickBooks data (qbexp) and it does not feed the app's Reports.
   A material request (D.mats) is only READ here. TOUCH_REQ (on since 12/13) lets a sent order mark an open request "ordered" for the men.
   AI (same /functions/v1/ai as the typed material list): reads an uploaded quote or invoice (PDF / picture / screenshot) and fills the prices;
   nothing is saved until the person taps Save.
   Off: remove the <script> tag — nothing else in the app calls this file. */
(function(){
let SR=null;   // the screens live in a shadow root, so the app's own styles (.st, .r, .b, h2 …) cannot leak in
const $=id=>(SR&&SR.getElementById(id))||document.getElementById(id);
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ME=()=>{try{return me();}catch(e){return null;}};
const WHO=['o1'],TOUCH_REQ=true;   /* 12/13 Baruch: on — an order sent here marks the open request 'ordered' for the men */
const OK=()=>{const m=ME();return !!m&&(m.role==='owner'||WHO.indexOf(m.id)>=0);};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(/[^0-9.\-]/g,''));return isFinite(n)?n:0;};
const $m=n=>'$'+(Math.round(n*100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9/]+/g,' ').trim();
const day=ts=>{try{return new Date(ts).toLocaleDateString('en-US',{month:'short',day:'numeric'});}catch(e){return '';}};
const tm=ts=>{try{return new Date(ts).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});}catch(e){return '';}};
const ago=ts=>{const d=Math.floor((Date.now()-ts)/864e5);return d<=0?'today':d===1?'yesterday':d<60?d+' days':Math.round(d/30)+' months';};
const A=k=>{if(!Array.isArray(D[k]))D[k]=[];return D[k];};
const SUP=id=>A('psup').find(s=>s.id===id)||{id,name:'?',via:'phone'};
const siteName=id=>{const s=(D.sites||[]).find(x=>x&&x.id===id);return s?String(s.name||'').split(',')[0]:'';};
const who=id=>{let n='';try{n=String(nameOf(id)||'');}catch(e){}if(!n){const e=(D.emps||[]).find(x=>x&&x.id===id);n=e?String(e.name||''):'';}return n.split(' ')[0]||'';};
const sv=()=>{try{save();}catch(e){console.warn('p31 save',e);}};
const say=(m,c)=>{try{toast(m,c);}catch(e){}};
const VIA={email:'Email',wa:'WhatsApp',phone:'Phone',web:'Website'};
const ST={new:'Not sent yet',ordered:'Ordered',confirmed:'Confirmed',way:'On the way',delivered:'Delivered'};
const RUSH=m=>/^(now|today|asap)$/i.test(String(m.when||''))||/today|asap|uber|now/i.test(String(m.note||''));
let V={tab:'orders'},SQ='';

/* ───── data ───── */
function seed(){const s=A('psup');A('pq');A('po');if(s.length||window.EX_REAL)return;   // on the real server the first suppliers are put in once by sql/purchasing_1213.sql, so two phones never both create them
  [['Aura Electrical Supply','email'],["Light N' Grid",'wa'],['Kandel Brothers','phone'],['Green Mountain Electric Supply','email'],['Hello Lighting','email'],['SupplyHouse','web']]
   .forEach((x,i)=>s.push({id:'ps'+(i+1),name:x[0],via:x[1],email:'',phone:'',rep:'',acct:'',cut:'',sameDay:'',note:'',ts:Date.now()}));sv();}
function lines(m){const out=[];Object.keys(m||{}).forEach(k=>{const l=m[k];if(k.slice(0,3)==='li_'&&l&&typeof l==='object'&&!l.gone)out.push({k,t:String(l.t||''),q:num(l.q)||1,u:l.u||'',ord:l.ord||0,sid:l.sid||null});});
  if(!out.length){const it=m&&m.items;if(Array.isArray(it))it.forEach((l,i)=>out.push({k:'x'+i,t:String(l.t||l.name||''),q:num(l.q||l.qty)||1,u:l.u||'',ord:i,sid:l.sid||null}));
    else if(typeof it==='string')it.split('\n').forEach((s,i)=>{s=s.trim();if(s)out.push({k:'x'+i,t:s,q:1,u:'',ord:i,sid:null});});}
  return out.sort((a,b)=>a.ord-b.ord);}
const key=l=>l.sid||norm(l.t);
const reqs=()=>(D.mats||[]).filter(m=>m&&m.id&&!m.deleted).sort((a,b)=>(b.ts||0)-(a.ts||0));
const quotesOf=rid=>{const by={};A('pq').filter(q=>q.req===rid&&q.sup&&(!q.kind||q.kind==='quote')).sort((a,b)=>a.ts-b.ts).forEach(q=>by[q.sup]=q);return Object.values(by);};
const papersOf=rid=>A('pq').filter(q=>q.req===rid&&q.fileId);
const Q=l=>l.tot>0&&l.p>0?l.tot/l.p:l.q;   // a paper may price per foot while the request says "1": the paper's own line total decides
const ordersOf=rid=>A('po').filter(o=>o.req===rid);
/* price book: every price ever seen, newest first — from invoices (billed), orders (agreed) and quotes */
function book(){const b={};const put=(k,name,e)=>{if(!k||!(e.p>0))return;(b[k]=b[k]||{k,name,e:[]}).e.push(e);};
  A('po').forEach(o=>(o.lines||[]).forEach(l=>{put(l.key,l.t,{p:l.p,sup:o.sup,ts:o.ts,src:'Order',site:o.site,q:l.q,o:o.id});
    if(o.inv&&o.inv.lines&&o.inv.lines[l.k]>0)put(l.key,l.t,{p:o.inv.lines[l.k],sup:o.sup,ts:o.inv.ts,src:'Invoice '+(o.inv.no||''),site:o.site,q:l.q,o:o.id,paid:1});}));
  A('pq').forEach(q=>{const m=(D.mats||[]).find(x=>x.id===q.req);const ls=q.items||lines(m);ls.forEach(l=>{const c=(q.lines||{})[l.k];if(c&&c.p>0)put(key(l),l.t,{p:c.p,sup:q.sup,ts:q.ts,src:'Quote',site:m&&m.site,q:l.q});});});
  Object.values(b).forEach(x=>x.e.sort((a,c)=>c.ts-a.ts));return b;}
const lastPaid=(B,k)=>{const x=B[k];if(!x)return null;return x.e.find(e=>e.src!=='Quote')||x.e[0];};
/* the comparison for one request */
function compare(m){const L=lines(m),qs=quotesOf(m.id),rush=RUSH(m);
  const cell=(q,l)=>{const c=(q.lines||{})[l.k];return c&&c.p>0?{p:c.p,tot:c.t>0?c.t:c.p*l.q,ns:!!c.ns,n:c.n||''}:null;};
  const best={};L.forEach(l=>{let b=null;qs.forEach(q=>{const c=cell(q,l);if(c&&!c.ns&&(!b||c.tot<b.tot))b={sup:q.sup,tot:c.tot,p:c.p};});best[l.k]=b;});
  const single=qs.map(q=>{let tot=num(q.fee),n=0,ns=0;L.forEach(l=>{const c=cell(q,l);if(c){tot+=c.tot;n++;if(c.ns)ns++;}});const sub=q.total>0?q.total-num(q.tax):0;return {sup:q.sup,tot:sub>0?sub:tot,n,all:n===L.length,ns,today:!!q.today,fee:num(q.fee),no:q.number||'',extra:(q.extra||[]).length};});
  /* 'fill': one supplier for everything he quoted, the lines he left out from whoever is cheapest for them */
  const fills=qs.map(q=>{const s=single.find(x=>x.sup===q.sup);const add=[];let ok=true,tot=s.tot;L.forEach(l=>{const c=cell(q,l);if(c&&!c.ns)return;let b=null;qs.forEach(o=>{if(o.sup===q.sup)return;const x=cell(o,l);if(x&&!x.ns&&(!b||x.tot<b.tot))b={k:l.k,t:l.t,sup:o.sup,tot:x.tot};});if(b){add.push(b);tot+=b.tot;}else ok=false;});return {sup:q.sup,add,tot,ok:ok&&add.length>0};}).filter(f=>f.ok).sort((a,b)=>a.tot-b.tot);
  const used={};let split=0,cov=0;L.forEach(l=>{if(best[l.k]){split+=best[l.k].tot;cov++;used[best[l.k].sup]=1;}});Object.keys(used).forEach(s=>{const q=qs.find(x=>x.sup===s);split+=num(q&&q.fee);});
  const full=single.filter(s=>s.all&&!s.ns&&(!rush||s.today||!single.some(x=>x.all&&!x.ns&&x.today))).sort((a,b)=>a.tot-b.tot)[0]||null;
  const nsup=Object.keys(used).length;const save=full?full.tot-split:0;
  const pick=full&&(nsup<2||save<Math.max(15,full.tot*0.03))?'single':(cov===L.length?'split':null);
  const fill=fills[0]||null;const way=full&&(!fill||full.tot<=fill.tot)?{kind:'single',sup:full.sup,tot:full.tot}:fill?{kind:'fill',sup:fill.sup,tot:fill.tot,add:fill.add}:null;
  return {L,qs,cell,best,single,split,cov,nsup,full,save,pick,rush,fill,way};}

/* ───── shell ───── */
const CSS=`#p31{position:fixed;inset:0;color:var(--p31ink,#1c1c1e);font-family:inherit;z-index:99990;background:var(--g0,#f2f2f7);overflow:auto;-webkit-overflow-scrolling:touch;font-size:14px;line-height:1.35}
#p31 *{box-sizing:border-box}#p31 .w{max-width:1100px;margin:0 auto;padding:0 14px}
#p31 .top{position:sticky;top:0;z-index:2;background:var(--pnbg,#fff);border-bottom:1px solid var(--g2,#e5e5ea);padding-top:env(safe-area-inset-top)}
#p31 .hd{display:flex;align-items:center;gap:10px;padding:10px 0 4px}#p31 .hd b{font-size:16px}#p31 .hd b i{font-style:normal;color:var(--red,#d93a2b)}
#p31 .x{margin-left:auto;border:0;background:none;font:inherit;font-weight:600;color:inherit;min-height:44px;padding:0 6px}
#p31 nav{display:flex;gap:18px;overflow-x:auto}@media(max-width:700px){#p31 .c.e{display:none}#p31 nav{gap:9px;justify-content:space-between}#p31 nav button{font-size:12.5px;padding-left:0;padding-right:0}}#p31 nav button{border:0;background:none;font:inherit;color:var(--g4,#6e6e73);padding:10px 1px 9px;border-bottom:3px solid transparent;white-space:nowrap;min-height:44px}
#p31 nav button.on{color:inherit;font-weight:700;border-bottom-color:var(--red,#d93a2b)}
#p31 .sr{width:100%;font:inherit;padding:10px 12px;min-height:44px;border:1px solid var(--g3,#c7c7cc);border-radius:8px;background:var(--g1,#f2f2f7);color:inherit;margin:8px 0}
#p31 main{padding:14px 0 60px;display:flex;flex-direction:column;gap:14px}
#p31 .c{background:var(--pnbg,#fff);border:1px solid var(--g2,#e5e5ea);border-radius:12px;padding:14px;min-width:0}
#p31 .cols{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}#p31 .cols>.c,#p31 .cols>.st{flex:1 1 320px}#p31 .st{display:flex;flex-direction:column;gap:14px;min-width:0}
#p31 h2{margin:0 0 8px;font-size:14px;font-weight:700;display:flex;justify-content:space-between;gap:10px;align-items:baseline}#p31 h2 small{font-weight:400;font-size:12px;color:var(--g4,#6e6e73)}
#p31 .r{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--g2,#e5e5ea);cursor:pointer}#p31 .r:first-of-type{border-top:0}#p31 .r>div:first-child{min-width:0}
#p31 .r b{font-weight:600}#p31 .s{font-size:12px;color:var(--g4,#6e6e73);margin-top:2px}#p31 .rt{text-align:right;font-weight:600;flex:0 0 auto}
#p31 .ch{display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;font-weight:600;white-space:nowrap;background:var(--g1,#f2f2f7)}
#p31 .ch.g{background:var(--green-bg,#e8f7ed);color:var(--green,#1a6b3a)}#p31 .ch.a{background:var(--amber-bg,#fff4e0);color:var(--amber,#7a4a00)}#p31 .ch.d{background:var(--red-bg,#fbeeec);color:var(--red,#d93a2b)}
#p31 .k{display:flex;flex-wrap:wrap;gap:10px}#p31 .k>div{flex:1 1 140px;background:var(--pnbg,#fff);border:1px solid var(--g2,#e5e5ea);border-radius:12px;padding:12px}#p31 .k span{font-size:12px;color:var(--g4,#6e6e73)}#p31 .k b{display:block;font-size:22px;margin-top:2px}
#p31 .bt{font:inherit;font-weight:600;padding:11px 15px;min-height:44px;border-radius:8px;border:1px solid var(--g3,#c7c7cc);background:var(--pnbg,#fff);color:inherit;text-decoration:none;display:inline-flex;align-items:center}
#p31 .bt.p{background:var(--red,#d93a2b);border-color:var(--red,#d93a2b);color:#fff}#p31 .bts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#p31 .tw{overflow-x:auto}#p31 table{width:100%;border-collapse:collapse;min-width:520px}#p31 th,#p31 td{text-align:left;padding:8px;border-bottom:1px solid var(--g2,#e5e5ea);font-size:13px;vertical-align:top}
#p31 thead th{font-size:12px;color:var(--g4,#6e6e73);font-weight:600}#p31 .n{text-align:right}#p31 td.b{background:var(--green-bg,#e8f7ed);color:var(--green,#1a6b3a);font-weight:700}#p31 tfoot td,#p31 tfoot th{font-weight:700;border-bottom:0}
#p31 input.i,#p31 select.i,#p31 textarea.i{font:inherit;width:100%;padding:10px;min-height:44px;border:1px solid var(--g3,#c7c7cc);border-radius:8px;background:var(--pnbg,#fff);color:inherit}
#p31 td input.i{min-width:84px;text-align:right}#p31 label.f{display:block;font-size:12px;color:var(--g4,#6e6e73);margin-bottom:10px}
#p31 .note{border-radius:8px;padding:10px 12px;font-size:13px;font-weight:600;margin-top:10px;background:var(--g1,#f2f2f7)}#p31 .note.a{background:var(--amber-bg,#fff4e0);color:var(--amber,#7a4a00)}
#p31 .msg{border:1px solid var(--g2,#e5e5ea);border-radius:8px;padding:12px;font-size:13px;white-space:pre-wrap}#p31 .bk{border:0;background:none;font:inherit;color:var(--g4,#6e6e73);padding:0;min-height:44px;text-align:left}`;
const TABS=[['back','Requests'],['orders','Orders'],['inv','Invoices'],['prices','Prices'],['sups','Suppliers'],['jobs','Jobs']];
const ch=(t,c)=>'<span class="ch '+(c||'')+'">'+esc(t)+'</span>';
const row=(a,s,r,rs,on)=>'<div class="r"'+(on?' onclick="'+on+'"':'')+'><div><b>'+a+'</b>'+(s?'<div class="s">'+s+'</div>':'')+'</div>'+(r||rs?'<div class="rt">'+(r||'')+(rs?'<div class="s">'+rs+'</div>':'')+'</div>':'')+'</div>';
const none=t=>'<div class="s" style="padding:6px 0">'+esc(t)+'</div>';
const go=(tab,extra)=>"P31.go('"+tab+"'"+(extra?","+extra:'')+")";
function open(tab){if(!OK())return;seed();let host=document.getElementById('p31h');if(!host){host=document.createElement('div');host.id='p31h';document.body.appendChild(host);}
  SR=host.shadowRoot||host.attachShadow({mode:'open'});
  SR.innerHTML='<style>'+CSS+'</style><div id="p31"><div class="top"><div class="w"><div class="hd"><b><i>Electrix</i> Material</b><button class="x" onclick="P31.close()">Close</button></div><nav id="p31n"></nav></div></div><div class="w"><input class="sr" id="p31q" placeholder="Search: item, job, supplier, order" oninput="P31.q(this.value)"><main id="p31b"></main></div></div>';
  try{SR.getElementById('p31').style.color=getComputedStyle(document.body).color;}catch(e){}
  V={tab:typeof tab==='string'&&tab?tab:'orders'};SQ='';R();}
function close(){const h=document.getElementById('p31h');if(h)h.remove();SR=null;}
function R(){const n=$('p31n');if(!n)return;const top=V.tab==='req'||V.tab==='quote'?'reqs':V.tab==='order'||V.tab==='send'?'orders':V.tab==='invoice'?'inv':V.tab==='item'?'prices':V.tab==='sup'?'sups':V.tab==='job'?'jobs':V.tab;
  n.innerHTML=TABS.map(t=>'<button class="'+(t[0]===top?'on':'')+'" onclick="'+go(t[0])+'">'+t[1]+'</button>').join('');
  let h='';try{h=SQ?vSearch():({today:vToday,reqs:vReqs,req:vReq,quote:vQuote,orders:vOrders,order:vOrder,send:vSend,inv:vInv,invoice:vInvoice,prices:vPrices,item:vItem,sups:vSups,sup:vSup,jobs:vJobs,job:vJob}[V.tab]||vToday)();}catch(e){console.warn('p31',e);h='<div class="c">Something went wrong on this screen. '+esc(e.message||e)+'</div>';}
  $('p31b').innerHTML=h;}
function nav(tab,a,b){if(tab==='back'||tab==='reqs'||tab==='today'){close();try{renderMat();}catch(e){}return;}if(!SR)open(tab);V={tab,a,b};SQ='';const q=$('p31q');if(q)q.value='';R();const el=$('p31');if(el)el.scrollTop=0;}

/* ───── screens ───── */
const reqState=m=>{const os=ordersOf(m.id),qs=quotesOf(m.id);if(os.length)return os.every(o=>o.st==='delivered')?['Delivered','g']:os.some(o=>o.st==='new')?['Order not sent','d']:['Ordered','g'];
  if(m.status==='delivered')return ['Delivered','g'];if(m.status==='ordered')return ['Ordered',''];return qs.length?[qs.length+' quote'+(qs.length>1?'s':''),'a']:['Not ordered','d'];};
const reqRow=m=>{const s=reqState(m),L=lines(m);return row(esc(siteName(m.site)||m.addr||'No job')+' · '+L.length+' line'+(L.length===1?'':'s'),esc(who(m.from))+' · '+day(m.ts)+' '+tm(m.ts)+(m.when?' · '+esc(m.when):'')+(m.note?' · "'+esc(String(m.note).slice(0,60))+'"':''),ch(s[0],s[1]),'',go('req',"'"+m.id+"'"));};
const openReqs=()=>reqs().filter(m=>m.status!=='delivered'&&!ordersOf(m.id).some(o=>o.st!=='new'));
function invDiff(o){if(!o.inv)return null;let ord=num(o.fee),bil=num(o.inv.fee);(o.lines||[]).forEach(l=>{ord+=l.p*Q(l);bil+=(o.inv.lines&&o.inv.lines[l.k]>0?o.inv.lines[l.k]:l.p)*Q(l);});if(o.inv.total>0)bil=o.inv.total;return {ord,bil,over:bil-ord};}
function vToday(){const op=openReqs(),rush=op.filter(RUSH),cmp=op.filter(m=>quotesOf(m.id).length>=2),way=A('po').filter(o=>o.st!=='delivered'&&o.st!=='new'),bad=A('po').filter(o=>{const d=invDiff(o);return d&&d.over>0.005&&!o.inv.ok;});
  return '<div class="k"><div><span>Needed today, not ordered</span><b>'+rush.length+'</b></div><div><span>Quotes to compare</span><b>'+cmp.length+'</b></div><div><span>Ordered, not delivered</span><b>'+way.length+'</b></div><div><span>Invoices over the order</span><b>'+bad.length+'</b></div></div>'
   +'<div class="cols"><div class="st"><div class="c"><h2>Needed today <small>newest first</small></h2>'+(rush.map(reqRow).join('')||none('Nothing waiting.'))+'</div>'
   +'<div class="c"><h2>Quotes ready to compare</h2>'+(cmp.map(reqRow).join('')||none('No request has two quotes yet.'))+'</div></div>'
   +'<div class="st"><div class="c"><h2>Ordered, not delivered</h2>'+(way.map(ordRow).join('')||none('Nothing on the way.'))+'</div>'
   +'<div class="c"><h2>Invoices to look at</h2>'+(bad.map(o=>row(esc(SUP(o.sup).name)+' '+esc(o.inv.no||''),esc(siteName(o.site)),ch($m(invDiff(o).over)+' over','d'),'',go('invoice',"'"+o.id+"'"))).join('')||none('All invoices match.'))+'</div></div></div>';}
function vReqs(){const all=reqs(),op=all.filter(m=>m.status!=='delivered'),done=all.filter(m=>m.status==='delivered').slice(0,15);
  return '<div class="c"><h2>Open requests <small>'+op.length+'</small></h2>'+(op.map(reqRow).join('')||none('No open requests.'))+'</div><div class="c"><h2>Delivered <small>last 15</small></h2>'+(done.map(reqRow).join('')||none('None yet.'))+'</div>';}
function dup(m,l){const k=key(l),since=Date.now()-30*864e5;const o=A('po').find(o=>o.req!==m.id&&o.site&&o.site===m.site&&o.ts>since&&(o.lines||[]).some(x=>x.key===k));return o||null;}
function vReq(){const m=reqs().find(x=>x.id===V.a);if(!m)return none('This request is gone.');const C=compare(m),B=book(),os=ordersOf(m.id);
  let h='<button class="bk" onclick="P31.close();openList(\'mats\',\''+m.id+'\')">‹ The request</button><div class="c"><h2>'+esc(siteName(m.site)||m.addr||'No job')+' <small>'+esc(who(m.from))+' · '+day(m.ts)+' '+tm(m.ts)+(m.when?' · '+esc(m.when):'')+'</small></h2>'+(m.note?'<div class="s">"'+esc(m.note)+'"</div>':'');
  h+='<div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Last paid</th><th>Where</th></tr></thead><tbody>'+C.L.map(l=>{const p=lastPaid(B,key(l)),d=dup(m,l);return '<tr><th>'+esc(l.t)+(d?'<div class="s">'+ch('Bought for this job '+day(d.ts),'a')+'</div>':'')+'</th><td class="n">'+l.q+' '+esc(l.u)+'</td><td class="n">'+(p?$m(p.p):'—')+'</td><td>'+(p?esc(SUP(p.sup).name)+' · '+day(p.ts):'no price yet')+'</td></tr>';}).join('')+'</tbody></table></div></div>';
  if(os.length)h+='<div class="c"><h2>Orders for this request</h2>'+os.map(ordRow).join('')+'</div>';
  const asked=C.qs.map(q=>q.sup);
  h+='<div class="c"><h2>Quotes <small>'+C.qs.length+' in</small></h2>'+(C.qs.map(q=>row(esc(SUP(q.sup).name),VIA[q.via||'phone']+' · '+day(q.ts)+' '+tm(q.ts)+(q.file?' · paper attached':'')+(q.today?' · can deliver today':''),'Open','',go('quote',"'"+m.id+"','"+q.sup+"'"))).join('')||none('No quotes yet. Ask the suppliers, then add each answer here.'))
    +'<div class="bts">'+A('psup').filter(s=>asked.indexOf(s.id)<0).map(s=>'<button class="bt" onclick="'+go('quote',"'"+m.id+"','"+s.id+"'")+'">+ '+esc(s.name)+'</button>').join('')+'</div>'
    +'<div class="note">Message to send to the suppliers</div><div class="msg" style="margin-top:8px">'+esc(askText(m,C.L))+'</div><div class="bts"><button class="bt" onclick="P31.copy(\''+m.id+'\')">Copy the message</button></div></div>';
  if(C.qs.length){h+='<div class="c"><h2>Compared <small>each number is the whole line</small></h2><div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th>'+C.qs.map(q=>'<th class="n">'+esc(SUP(q.sup).name)+'</th>').join('')+'</tr></thead><tbody>'
    +C.L.map(l=>'<tr><th>'+esc(l.t)+'</th><td class="n">'+l.q+'</td>'+C.qs.map(q=>{const c=C.cell(q,l),b=C.best[l.k];return c?'<td class="n'+(b&&b.sup===q.sup?' b':'')+'">'+$m(c.tot)+(c.ns?'<div class="s">not in stock</div>':'')+'</td>':'<td class="n">no price</td>';}).join('')+'</tr>').join('')
    +'</tbody><tfoot><tr><th>Total</th><td></td>'+C.single.map(s=>'<td class="n">'+$m(s.tot)+(s.all?'':'<div class="s">'+s.n+' of '+C.L.length+'</div>')+(s.fee?'<div class="s">incl. '+$m(s.fee)+' delivery</div>':'')+'</td>').join('')+'</tr></tfoot></table></div>';
    h+='<h2 style="margin-top:14px">The answers</h2>';
    C.single.filter(s=>s.all).sort((a,b)=>a.tot-b.tot).forEach(s=>{h+=row('All from '+esc(SUP(s.sup).name),(s.ns?s.ns+' line(s) not in stock':'Everything in stock')+(s.today?' · can deliver today':''),$m(s.tot),C.pick==='single'&&C.full&&C.full.sup===s.sup?ch('Suggested','g'):(s.ns?ch('Not in stock','d'):''),"P31.order('"+m.id+"','"+s.sup+"')");});
    if(C.nsup>1)h+=row('Cheapest split, '+C.nsup+' suppliers',C.cov<C.L.length?(C.L.length-C.cov)+' line(s) have no price':C.nsup+' deliveries',$m(C.split),C.pick==='split'?ch('Suggested','g'):(C.full?'saves '+$m(C.save):''),"P31.order('"+m.id+"','split')");
    if(C.pick==='single'&&C.nsup>1&&C.save>0)h+='<div class="note">The split saves only '+$m(C.save)+' and needs '+C.nsup+' deliveries. One order from '+esc(SUP(C.full.sup).name)+' is the better buy.</div>';
    if(!C.single.some(s=>s.all)&&C.cov<C.L.length)h+='<div class="note a">No supplier priced every line yet.</div>';
    h+='<div class="s" style="margin-top:8px">Tap an answer to make the order. Nothing is sent until you send it.</div></div>';}
  return h;}
function askText(m,L){return 'Hi, please quote'+(RUSH(m)?' for delivery TODAY':'')+(siteName(m.site)?' to '+siteName(m.site):'')+':\n'+L.map(l=>l.q+' '+(l.u&&l.u!=='pc'?l.u+' ':'')+l.t).join('\n')+'\nPlease say what is in stock. Thank you, '+who((ME()||{}).id)+', Electrix USA';}
function vQuote(){const m=reqs().find(x=>x.id===V.a);if(!m)return none('This request is gone.');const s=SUP(V.b),q=A('pq').filter(x=>x.req===m.id&&x.sup===V.b).sort((a,b)=>b.ts-a.ts)[0]||{lines:{}},L=lines(m);
  return '<button class="bk" onclick="'+go('req',"'"+m.id+"'")+'">‹ '+esc(siteName(m.site)||'Request')+'</button><div class="c"><h2>Quote from '+esc(s.name)+' <small>price for ONE piece / foot</small></h2>'
   +'<div class="bts" style="margin:0 0 10px"><label class="bt">Read a quote: PDF, picture or screenshot<input type="file" accept="application/pdf,image/*" style="display:none" onchange="P31.read(this,\'q\')"></label><span class="s" id="p31ai" style="align-self:center">'+(q.file?'<a href="'+esc(q.file)+'" target="_blank" rel="noopener">Paper attached</a>':'')+'</span></div>'
   +'<div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price each</th><th>Not in stock</th></tr></thead><tbody>'+L.map(l=>{const c=(q.lines||{})[l.k]||{};return '<tr><th>'+esc(l.t)+'</th><td class="n">'+l.q+' '+esc(l.u)+'</td><td><input class="i" inputmode="decimal" data-k="'+esc(l.k)+'" value="'+(c.p>0?c.p:'')+'" placeholder="0.00"></td><td><input type="checkbox" data-ns="'+esc(l.k)+'"'+(c.ns?' checked':'')+' style="width:22px;height:22px"></td></tr>';}).join('')+'</tbody></table></div>'
   +'<div class="cols" style="margin-top:12px"><label class="f">Delivery charge<input class="i" id="p31fee" inputmode="decimal" value="'+(q.fee||'')+'" placeholder="0.00"></label><label class="f">How it came<select class="i" id="p31via">'+Object.keys(VIA).map(v=>'<option value="'+v+'"'+((q.via||s.via)===v?' selected':'')+'>'+VIA[v]+'</option>').join('')+'</select></label>'
   +'<label class="f">Note<input class="i" id="p31note" value="'+esc(q.note||'')+'"></label></div><label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="p31today"'+(q.today?' checked':'')+' style="width:22px;height:22px"> Can deliver today</label>'
   +'<div class="bts"><button class="bt p" onclick="P31.saveQuote()">Save the quote</button>'+(q.id?'<button class="bt" onclick="P31.delQuote(\''+q.id+'\')">Remove</button>':'')+'</div></div>';}
function saveQuote(){const m=reqs().find(x=>x.id===V.a);if(!m)return;const ls={};let n=0;SR.querySelectorAll('#p31b input[data-k]').forEach(i=>{const p=num(i.value),ns=SR.querySelector('#p31b input[data-ns="'+i.dataset.k+'"]');if(p>0||ns&&ns.checked){ls[i.dataset.k]={p,ns:!!(ns&&ns.checked)};if(p>0)n++;}});
  if(!n){say('Type at least one price');return;}
  const old=A('pq').find(x=>x.req===m.id&&x.sup===V.b),q=old||{id:uid('pq'),req:m.id,sup:V.b};Object.assign(q,{lines:ls,items:lines(m).map(l=>({k:l.k,t:l.t,q:l.q,u:l.u,sid:l.sid})),fee:num($('p31fee').value),via:$('p31via').value,note:$('p31note').value.trim(),today:$('p31today').checked,ts:Date.now(),by:(ME()||{}).id});
  if(FILE.url){q.file=FILE.url;}FILE={};if(!old)A('pq').push(q);sv();say('Quote saved');nav('req',m.id);}
function delQuote(id){D.pq=A('pq').filter(q=>q.id!==id);sv();nav('req',V.a);}
/* orders */
function order(rid,how){const m=reqs().find(x=>x.id===rid);if(!m)return;const C=compare(m),by={};
  const fillOf=String(how).indexOf('fill:')===0?String(how).slice(5):'';
  C.L.forEach(l=>{let sup=how==='split'?(C.best[l.k]&&C.best[l.k].sup):fillOf||how;if(fillOf){const q0=C.qs.find(x=>x.sup===fillOf),c0=q0&&C.cell(q0,l);if(!c0||c0.ns)sup=C.best[l.k]&&C.best[l.k].sup;}if(!sup)return;const q=C.qs.find(x=>x.sup===sup),c=q&&C.cell(q,l);if(!c)return;(by[sup]=by[sup]||[]).push({k:l.k,key:key(l),t:l.t,q:l.q,u:l.u,p:c.p,tot:c.tot});});
  const ids=[];Object.keys(by).forEach(sup=>{const q=C.qs.find(x=>x.sup===sup);const o={id:uid('po'),no:ordNo(),req:m.id,site:m.site||'',sup,ts:Date.now(),by:(ME()||{}).id,st:'new',lines:by[sup],fee:num(q&&q.fee),quote:q&&q.id,log:[{ts:Date.now(),by:(ME()||{}).id,txt:'Order made from the quote'}]};A('po').push(o);ids.push(o.id);});
  if(!ids.length){say('No prices to order from');return;}sv();if(!document.getElementById('p31h'))open('orders');nav('send',ids[0]);}
function ordNo(){const d=new Date(),p=String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,'0');return p+'-'+String(A('po').filter(o=>String(o.no||'').indexOf(p)===0).length+1).padStart(3,'0');}
const oTot=o=>(o.lines||[]).reduce((s,l)=>s+l.p*Q(l),num(o.fee));
const ordRow=o=>{const d=invDiff(o);return row(esc(SUP(o.sup).name)+' · '+esc(siteName(o.site)||'No job'),'Order '+esc(o.no||'')+' · '+day(o.ts)+' · '+(o.lines||[]).length+' lines',$m(oTot(o)),ch(d?(d.over>0.005?$m(d.over)+' over':'Invoice OK'):ST[o.st]||o.st,d?(d.over>0.005?'d':'g'):o.st==='new'?'d':o.st==='delivered'?'g':''),go('order',"'"+o.id+"'"));};
function ordText(o){const m=(D.mats||[]).find(x=>x.id===o.req)||{};return 'Order '+(o.no||'')+' — Electrix USA\nPlease deliver'+(RUSH(m)?' TODAY':'')+(siteName(o.site)?' to '+((D.sites||[]).find(s=>s.id===o.site)||{}).name:'')+':\n'+(o.lines||[]).map(l=>l.q+' '+(l.u&&l.u!=='pc'?l.u+' ':'')+l.t+' — '+$m(l.p*Q(l))).join('\n')+(o.fee?'\nDelivery '+$m(o.fee):'')+'\nTotal '+$m(oTot(o))+' as quoted.\nThank you, '+who((ME()||{}).id);}
function vSend(){const o=A('po').find(x=>x.id===V.a);if(!o)return none('This order is gone.');const s=SUP(o.sup),txt=ordText(o),e=encodeURIComponent,rest=ordersOf(o.req).filter(x=>x.st==='new'&&x.id!==o.id);
  return '<button class="bk" onclick="'+go('order',"'"+o.id+"'")+'">‹ Order '+esc(o.no)+'</button><div class="c"><h2>Send the order to '+esc(s.name)+' <small>'+$m(oTot(o))+'</small></h2><div class="msg">'+esc(txt)+'</div><div class="bts">'
   +'<a class="bt'+(s.via==='email'?' p':'')+'" href="mailto:'+esc(s.email||'')+'?subject='+e('Order '+(o.no||'')+' — Electrix USA')+'&body='+e(txt)+'" onclick="P31.sent(\''+o.id+'\',\'email\')">Email</a>'
   +'<a class="bt'+(s.via==='wa'?' p':'')+'" target="_blank" rel="noopener" href="https://wa.me/'+esc(String(s.phone||'').replace(/\D/g,''))+'?text='+e(txt)+'" onclick="P31.sent(\''+o.id+'\',\'wa\')">WhatsApp</a>'
   +'<a class="bt'+(s.via==='phone'?' p':'')+'" href="tel:'+esc(String(s.phone||'').replace(/[^\d+]/g,''))+'">Call</a><button class="bt" onclick="P31.sent(\''+o.id+'\',\'phone\',1)">Ordered by phone</button></div>'
   +(!s.email&&!s.phone?'<div class="note a">No email or phone saved for '+esc(s.name)+' yet. Add it under Suppliers.</div>':'')
   +(rest.length?'<div class="note">Next: '+rest.map(x=>esc(SUP(x.sup).name)).join(', ')+' still to send.</div>':'')+'</div>';}
function sent(id,via,stay){const o=A('po').find(x=>x.id===id);if(!o)return;if(o.st==='new'){o.st='ordered';o.via=via;o.sentAt=Date.now();(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:'Ordered by '+VIA[via]});
    const m=(D.mats||[]).find(x=>x.id===o.req);if(TOUCH_REQ&&m&&m.status==='open'){m.status='ordered';m.st='ordered';m.stAt=Date.now();m.stBy=(ME()||{}).id;}sv();}
  const nx=ordersOf(o.req).find(x=>x.st==='new');setTimeout(()=>nav(nx?'send':'order',nx?nx.id:o.id),stay?0:600);}
function setSt(id,st){const o=A('po').find(x=>x.id===id);if(!o)return;o.st=st;(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:ST[st]});sv();R();}
function vOrders(){const os=A('po').slice().sort((a,b)=>b.ts-a.ts),g=k=>os.filter(o=>o.st===k);if(!os.length)return '<div class="c">'+none('No orders yet. An order starts from the prices on a request.')+'</div>';
  return '<div class="cols">'+[['new','To send'],['ordered','Ordered'],['confirmed','Confirmed'],['way','On the way'],['delivered','Delivered']].map(x=>'<div class="c'+(g(x[0]).length?'':' e')+'" style="flex:1 1 200px"><h2>'+x[1]+' <small>'+g(x[0]).length+'</small></h2>'+(g(x[0]).slice(0,x[0]==='delivered'?12:99).map(ordRow).join('')||none('—'))+'</div>').join('')+'</div>';}
function vOrder(){const o=A('po').find(x=>x.id===V.a);if(!o)return none('This order is gone.');const d=invDiff(o),nx={new:null,ordered:'confirmed',confirmed:'way',way:'delivered'}[o.st];
  return '<button class="bk" onclick="'+go('orders')+'">‹ Orders</button><div class="cols"><div class="c" style="flex:2 1 460px"><h2>Order '+esc(o.no)+' · '+esc(SUP(o.sup).name)+' <small>'+esc(siteName(o.site))+'</small></h2>'
   +'<div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Each</th><th class="n">Line</th></tr></thead><tbody>'+(o.lines||[]).map(l=>'<tr><th>'+esc(l.t)+'</th><td class="n">'+l.q+' '+esc(l.u)+'</td><td class="n">'+$m(l.p)+'</td><td class="n">'+$m(l.p*Q(l))+'</td></tr>').join('')+'</tbody><tfoot><tr><th>Total'+(o.fee?' (incl. '+$m(o.fee)+' delivery)':'')+'</th><td></td><td></td><td class="n">'+$m(oTot(o))+'</td></tr></tfoot></table></div>'
   +'<div class="bts">'+(o.st==='new'?'<button class="bt p" onclick="'+go('send',"'"+o.id+"'")+'">Send the order</button><button class="bt" onclick="P31.delOrder(\''+o.id+'\')">Remove</button>':'')+(nx?'<button class="bt p" onclick="P31.setSt(\''+o.id+'\',\''+nx+'\')">Mark: '+ST[nx]+'</button>':'')+(o.st!=='new'?'<button class="bt" onclick="'+go('invoice',"'"+o.id+"'")+'">'+(o.inv?'Open the invoice':'Add the invoice')+'</button>':'')+(o.req?'<button class="bt" onclick="P31.close();openList(\'mats\',\''+o.req+'\')">The request</button>':'')+'</div></div>'
   +'<div class="st"><div class="c"><h2>Status</h2>'+row(ST[o.st]||o.st,o.via?'by '+VIA[o.via]:'')+(d?row('Invoice '+esc(o.inv.no||''),'Ordered '+$m(d.ord)+' · billed '+$m(d.bil),ch(d.over>0.005?$m(d.over)+' over':'OK',d.over>0.005?'d':'g')):'')+'</div>'
   +'<div class="c"><h2>The story</h2>'+(o.log||[]).map(x=>row(esc(x.txt),day(x.ts)+' '+tm(x.ts)+' · '+esc(who(x.by)))).join('')+'</div></div></div>';}
function delOrder(id){D.po=A('po').filter(o=>o.id!==id);sv();nav('orders');}
/* invoices */
function vInv(){const os=A('po').filter(o=>o.st!=='new').sort((a,b)=>b.ts-a.ts),w=os.filter(o=>!o.inv),h=os.filter(o=>o.inv);
  return '<div class="c"><h2>Invoices in <small>'+h.length+'</small></h2>'+(h.map(o=>{const d=invDiff(o);return row(esc(SUP(o.sup).name)+' '+esc(o.inv.no||''),'Order '+esc(o.no)+' · '+esc(siteName(o.site))+' · '+day(o.inv.ts),$m(d.bil),ch(d.over>0.005?(o.inv.ok?'Accepted':o.inv.credit?'Credit asked':$m(d.over)+' over'):'Matches',d.over>0.005&&!o.inv.ok?'d':'g'),go('invoice',"'"+o.id+"'"));}).join('')||none('No invoices yet.'))+'</div>'
   +'<div class="c"><h2>Ordered, no invoice yet <small>'+w.length+'</small></h2>'+(w.map(o=>row(esc(SUP(o.sup).name)+' · '+esc(siteName(o.site)),'Order '+esc(o.no)+' · '+day(o.ts),$m(oTot(o)),'Add invoice',go('invoice',"'"+o.id+"'"))).join('')||none('—'))+'</div>';}
function vInvoice(){const o=A('po').find(x=>x.id===V.a);if(!o)return none('This order is gone.');const iv=o.inv||{lines:{}},d=invDiff(o);
  return '<button class="bk" onclick="'+go('order',"'"+o.id+"'")+'">‹ Order '+esc(o.no)+'</button><div class="c"><h2>Invoice from '+esc(SUP(o.sup).name)+' <small>against order '+esc(o.no)+'</small></h2>'
   +'<div class="bts" style="margin:0 0 10px"><label class="bt">Read the invoice: PDF or picture<input type="file" accept="application/pdf,image/*" style="display:none" onchange="P31.read(this,\'i\')"></label><span class="s" id="p31ai" style="align-self:center">'+(iv.file?'<a href="'+esc(iv.file)+'" target="_blank" rel="noopener">Paper attached</a>':'')+'</span></div>'
   +'<div class="cols"><label class="f">Invoice number<input class="i" id="p31ino" value="'+esc(iv.no||'')+'"></label><label class="f">Delivery charge billed<input class="i" id="p31fee" inputmode="decimal" value="'+(iv.fee||o.fee||'')+'"></label></div>'
   +'<div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Ordered each</th><th class="n">Billed each</th><th class="n">Over</th></tr></thead><tbody>'+(o.lines||[]).map(l=>{const bp=iv.lines&&iv.lines[l.k]>0?iv.lines[l.k]:l.p,ov=(bp-l.p)*Q(l);return '<tr><th>'+esc(l.t)+'</th><td class="n">'+l.q+'</td><td class="n">'+$m(l.p)+'</td><td><input class="i" inputmode="decimal" data-k="'+esc(l.k)+'" value="'+bp+'"></td><td class="n">'+(ov>0.005?ch($m(ov),'d'):ov<-0.005?ch($m(ov),'g'):'—')+'</td></tr>';}).join('')+'</tbody></table></div>'
   +(d&&d.over>0.005?'<div class="note a">Billed '+$m(d.bil)+' against '+$m(d.ord)+' ordered: '+$m(d.over)+' over.</div><div class="msg" style="margin-top:8px">'+esc(creditText(o,d))+'</div>':d?'<div class="note">The invoice matches the order.</div>':'')
   +'<div class="bts"><button class="bt p" onclick="P31.saveInv()">Save the invoice</button>'+(d&&d.over>0.005?'<button class="bt" onclick="P31.credit(\''+o.id+'\')">Copy the credit request</button><button class="bt" onclick="P31.accept(\''+o.id+'\')">It is fine, accept</button>':'')+'</div></div>';}
function creditText(o,d){return 'Hi, invoice '+(o.inv.no||'')+' for our order '+(o.no||'')+' is '+$m(d.over)+' over what was quoted:\n'+(o.lines||[]).filter(l=>o.inv.lines&&o.inv.lines[l.k]>l.p+0.004).map(l=>l.t+': quoted '+$m(l.p)+', billed '+$m(o.inv.lines[l.k])+' x '+l.q).join('\n')+'\nPlease send a credit for '+$m(d.over)+'. Thank you, '+who((ME()||{}).id)+', Electrix USA';}
function saveInv(){const o=A('po').find(x=>x.id===V.a);if(!o)return;const ls={};SR.querySelectorAll('#p31b input[data-k]').forEach(i=>{const p=num(i.value);if(p>0)ls[i.dataset.k]=p;});
  const first=!o.inv;o.inv=Object.assign(o.inv||{},{no:$('p31ino').value.trim(),fee:num($('p31fee').value),lines:ls,ts:(o.inv&&o.inv.ts)||Date.now(),by:(ME()||{}).id});if(FILE.url)o.inv.file=FILE.url;FILE={};
  if(first)(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:'Invoice '+o.inv.no+' added'});sv();say('Invoice saved');R();}
function credit(id){const o=A('po').find(x=>x.id===id);if(!o||!o.inv)return;clip(creditText(o,invDiff(o)));o.inv.credit=Date.now();(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:'Credit asked'});sv();}
function accept(id){const o=A('po').find(x=>x.id===id);if(!o||!o.inv)return;o.inv.ok=Date.now();(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:'Invoice accepted as billed'});sv();R();}
function clip(t){try{navigator.clipboard.writeText(t).then(()=>say('Copied'),()=>say('Could not copy'));}catch(e){say('Could not copy');}}
/* prices */
function vPrices(){const B=Object.values(book()).sort((a,b)=>b.e[0].ts-a.e[0].ts);
  return '<div class="c"><h2>Price book <small>'+B.length+' items · from quotes, orders and invoices here</small></h2>'+(B.length?'<div class="tw"><table><thead><tr><th>Item</th><th class="n">Lowest now</th><th>At</th><th class="n">Suppliers</th><th>Last seen</th></tr></thead><tbody>'+B.map(x=>{const by=bySup(x),lo=by.slice().sort((a,b)=>a.p-b.p)[0];return '<tr style="cursor:pointer" onclick="P31.go(\'item\',\''+esc(x.k).replace(/'/g,"\\'")+'\')"><th>'+esc(x.name)+'</th><td class="n">'+$m(lo.p)+'</td><td>'+esc(SUP(lo.sup).name)+'</td><td class="n">'+by.length+'</td><td>'+ago(x.e[0].ts)+'</td></tr>';}).join('')+'</tbody></table></div>':none('Empty for now. It fills by itself from every quote, order and invoice.'))+'</div>';}
const bySup=x=>{const m={};x.e.forEach(e=>{if(!m[e.sup]||(e.paid&&!m[e.sup].paid&&e.ts>=m[e.sup].ts-864e5))m[e.sup]=m[e.sup]&&m[e.sup].ts>e.ts&&!e.paid?m[e.sup]:e;});return Object.values(m);};
function vItem(){const x=book()[V.a];if(!x)return none('No prices for this item yet.');const by=bySup(x).sort((a,b)=>a.p-b.p);
  return '<button class="bk" onclick="'+go('prices')+'">‹ Prices</button><div class="c"><h2>'+esc(x.name)+'</h2><div class="tw"><table><thead><tr><th>Supplier</th><th class="n">Price now</th><th>From</th><th>How old</th></tr></thead><tbody>'+by.map((e,i)=>{const old=Date.now()-e.ts>60*864e5;return '<tr><th>'+esc(SUP(e.sup).name)+'</th><td class="n'+(i===0&&!old?' b':'')+'">'+$m(e.p)+'</td><td>'+esc(e.src)+'</td><td>'+ago(e.ts)+' '+(old?ch('Old · ask again','a'):'')+'</td></tr>';}).join('')+'</tbody></table></div></div>'
   +'<div class="c"><h2>Every price seen <small>newest first</small></h2>'+x.e.slice(0,40).map(e=>row(day(e.ts)+' · '+esc(SUP(e.sup).name),esc(e.src)+(e.site?' · '+esc(siteName(e.site)):'')+(e.q?' · qty '+e.q:''),$m(e.p))).join('')+'</div>';}
/* suppliers */
function vSups(){return '<div class="c"><h2>Suppliers <small>'+A('psup').length+'</small></h2>'+A('psup').map(s=>{const os=A('po').filter(o=>o.sup===s.id);return row(esc(s.name),'Orders by '+VIA[s.via||'phone']+(s.rep?' · '+esc(s.rep):'')+(s.cut?' · order by '+esc(s.cut):''),os.length+' orders',$m(os.reduce((a,o)=>a+oTot(o),0)),go('sup',"'"+s.id+"'"));}).join('')+'<div class="bts"><button class="bt" onclick="'+go('sup',"'new'")+'">+ Add a supplier</button></div></div>';}
function vSup(){const s=V.a==='new'?{via:'email'}:SUP(V.a),f=(l,id,v)=>'<label class="f">'+l+'<input class="i" id="'+id+'" value="'+esc(v||'')+'"></label>';
  return '<button class="bk" onclick="'+go('sups')+'">‹ Suppliers</button><div class="c"><h2>'+esc(s.name||'New supplier')+'</h2><div class="cols"><div class="st">'+f('Name','ps_name',s.name)+'<label class="f">Takes orders by<select class="i" id="ps_via">'+Object.keys(VIA).map(v=>'<option value="'+v+'"'+(s.via===v?' selected':'')+'>'+VIA[v]+'</option>').join('')+'</select></label>'+f('Email for orders','ps_email',s.email)+f('Phone / WhatsApp number','ps_phone',s.phone)+'</div><div class="st">'+f('Who to ask for','ps_rep',s.rep)+f('Our account number','ps_acct',s.acct)+f('Order by (for same or next day)','ps_cut',s.cut)+f('Same-day delivery: how','ps_sameDay',s.sameDay)+f('Notes','ps_note',s.note)+'</div></div><div class="bts"><button class="bt p" onclick="P31.saveSup()">Save</button></div></div>'
   +(s.id?'<div class="c"><h2>Orders</h2>'+(A('po').filter(o=>o.sup===s.id).sort((a,b)=>b.ts-a.ts).slice(0,30).map(ordRow).join('')||none('None yet.'))+'</div>':'');}
function saveSup(){const g=id=>$(id).value.trim(),name=g('ps_name');if(!name){say('Type the name');return;}let s=V.a==='new'?null:A('psup').find(x=>x.id===V.a);if(!s){s={id:uid('ps'),ts:Date.now()};A('psup').push(s);}
  Object.assign(s,{name,via:$('ps_via').value,email:g('ps_email'),phone:g('ps_phone'),rep:g('ps_rep'),acct:g('ps_acct'),cut:g('ps_cut'),sameDay:g('ps_sameDay'),note:g('ps_note')});sv();say('Saved');nav('sups');}
/* jobs */
function vJobs(){const by={};A('po').forEach(o=>{const k=o.site||'';(by[k]=by[k]||{n:0,t:0,last:0});by[k].n++;by[k].t+=oTot(o);by[k].last=Math.max(by[k].last,o.ts);});
  return '<div class="c"><h2>Jobs with orders here <small>this is not the app\'s Reports</small></h2>'+(Object.keys(by).sort((a,b)=>by[b].last-by[a].last).map(k=>row(esc(siteName(k)||'No job'),by[k].n+' orders · last '+day(by[k].last),$m(by[k].t),'',go('job',"'"+k+"'"))).join('')||none('Fills as orders are made.'))+'</div>';}
function vJob(){const os=A('po').filter(o=>(o.site||'')===V.a).sort((a,b)=>b.ts-a.ts);
  return '<button class="bk" onclick="'+go('jobs')+'">‹ Jobs</button><div class="c"><h2>'+esc(siteName(V.a)||'No job')+' <small>'+$m(os.reduce((a,o)=>a+oTot(o),0))+' in '+os.length+' orders</small></h2><div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th><th>Supplier</th><th>Date</th><th class="n">Paid</th></tr></thead><tbody>'+os.map(o=>(o.lines||[]).map(l=>'<tr style="cursor:pointer" onclick="'+go('order',"'"+o.id+"'")+'"><th>'+esc(l.t)+'</th><td class="n">'+l.q+' '+esc(l.u)+'</td><td>'+esc(SUP(o.sup).name)+'</td><td>'+day(o.ts)+'</td><td class="n">'+$m(((o.inv&&o.inv.lines&&o.inv.lines[l.k])||l.p)*Q(l))+'</td></tr>').join('')).join('')+'</tbody></table></div></div>';}
function vSearch(){const w=norm(SQ).split(' ').filter(Boolean),hit=s=>{const n=norm(s);return w.every(x=>n.indexOf(x)>=0);};
  const it=[];A('po').forEach(o=>(o.lines||[]).forEach(l=>{if(hit(l.t+' '+siteName(o.site)+' '+SUP(o.sup).name+' '+(o.no||'')+' '+((o.inv||{}).no||'')))it.push(row(esc(l.t)+' · '+l.q,esc(siteName(o.site))+' · '+esc(SUP(o.sup).name)+' · '+day(o.ts)+' · order '+esc(o.no),$m(l.p*Q(l)),'',go('order',"'"+o.id+"'")));}));
  const rq=reqs().filter(m=>hit(siteName(m.site)+' '+(m.note||'')+' '+lines(m).map(l=>l.t).join(' ')+' '+who(m.from))).slice(0,20).map(reqRow);
  const sp=A('psup').filter(s=>hit(s.name+' '+(s.rep||''))).map(s=>row(esc(s.name),VIA[s.via||'phone'],'','',go('sup',"'"+s.id+"'")));
  return '<div class="c"><h2>Items bought <small>'+it.length+'</small></h2>'+(it.slice(0,40).join('')||none('Nothing.'))+'</div><div class="c"><h2>Requests <small>'+rq.length+'</small></h2>'+(rq.join('')||none('Nothing.'))+'</div>'+(sp.length?'<div class="c"><h2>Suppliers</h2>'+sp.join('')+'</div>':'');}

/* ───── AI: read a quote or an invoice ───── */
let FILE={};
async function read(inp,kind){const f=inp.files&&inp.files[0];inp.value='';if(!f)return;const out=$('p31ai');const tell=t=>{if(out)out.textContent=t;};
  if(f.size>4.5e6){tell('That file is too big (over 4 MB).');return;}tell('Reading…');
  const L=kind==='q'?lines(reqs().find(x=>x.id===V.a)||{}):((A('po').find(x=>x.id===V.a)||{}).lines||[]);
  try{const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(f);});
    try{if(window.EX_uploadBlob){const u=await EX_uploadBlob(f,'media');if(u)FILE={url:u};}}catch(e){}
    const C=window.EX_CFG||{};const s=window.EX_sb?(await EX_sb.auth.getSession()).data.session:null;const pdf=f.type==='application/pdf';
    const sys='You read a supplier '+(kind==='q'?'quote':'invoice')+' for an electrical contractor and match it to the lines we asked for. Answer with ONE JSON object and nothing else: {"lines":[{"k":"<our line id>","unit":<price for ONE unit as a number, or null>,"stock":<false only if the paper says not in stock / backorder, else true>}],"fee":<delivery or freight charge as a number, 0 if none>,"number":"<quote or invoice number, or empty>","total":<the paper\'s grand total or null>}. Use ONLY the ids given. The paper names items differently (part numbers, abbreviations): match by meaning, size and rating. If the paper gives a line total, divide by OUR quantity to get the unit price only when the quantities agree. If you are not sure a line matches, give unit null. Never guess a price.';
    const body={tier:'full',system:sys,messages:[{role:'user',content:'Our lines:\n'+L.map(l=>l.k+' | qty '+l.q+' '+(l.u||'')+' | '+l.t).join('\n')}]};
    if(pdf)body.docs=[{type:f.type,data:b64}];else body.images=[{type:f.type,data:b64}];
    const r=await fetch(String(C.url||'').replace(/\/$/,'')+'/functions/v1/ai',{method:'POST',headers:Object.assign({'Content-Type':'application/json',apikey:C.anonKey},s?{Authorization:'Bearer '+s.access_token}:{}),body:JSON.stringify(body)});
    const j=await r.json();if(!r.ok)throw new Error(j.error||'AI did not answer');const o=JSON.parse(String(j.text||'').replace(/^[^{]*/,'').replace(/[^}]*$/,''));
    let n=0;(o.lines||[]).forEach(x=>{const i=SR.querySelector('#p31b input[data-k="'+String(x.k).replace(/"/g,'')+'"]');if(i&&x.unit>0){i.value=x.unit;i.style.background='var(--amber-bg,#fff4e0)';n++;}const c=SR.querySelector('#p31b input[data-ns="'+String(x.k).replace(/"/g,'')+'"]');if(c&&x.stock===false)c.checked=true;});
    if(o.fee>0&&$('p31fee'))$('p31fee').value=o.fee;if(kind==='i'&&o.number&&$('p31ino'))$('p31ino').value=o.number;
    tell('Read '+n+' of '+L.length+' lines. Check the yellow prices, then Save.');
  }catch(e){tell((FILE.url?'The paper is attached, but ':'')+'the AI could not read it ('+(e.message||e)+'). Type the prices.');}}

/* ───── inside the app's own request page (#liBox): papers, prices, the answer, orders — nothing of the request page itself is changed ───── */
const READ={},TRIED={};let SR2=null;
async function readPapers(m,force){try{const have=new Set(papersOf(m.id).map(q=>q.fileId));const todo=(Array.isArray(m.pdfs)?m.pdfs:[]).filter(p=>p&&p.id&&p.u&&!have.has(p.id)&&(force||!TRIED[m.id+p.id]));
  if(!todo.length||READ[m.id]==='busy'||!window.EX_REAL)return;READ[m.id]='busy';todo.forEach(p=>TRIED[m.id+p.id]=1);drawIn();
  const C=window.EX_CFG||{};const ses=window.EX_sb?(await EX_sb.auth.getSession()).data.session:null;
  const r=await fetch(String(C.url||'').replace(/\/$/,'')+'/functions/v1/quotes',{method:'POST',headers:Object.assign({'Content-Type':'application/json',apikey:C.anonKey},ses?{Authorization:'Bearer '+ses.access_token}:{}),body:JSON.stringify({req:m.id,write:true,only:todo.map(p=>p.id)})});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'could not read');
  (j.rows||[]).forEach(x=>{if(x.coll!=='pq'&&x.coll!=='psup')return;const a=A(x.coll),k=a.findIndex(y=>y.id===x.id);if(k>=0)a[k]=x.data;else a.push(x.data);});
  READ[m.id]='ok';}catch(e){READ[m.id]='err:'+(e.message||e);}drawIn();try{bar();}catch(e){}}
const SEG={};
function wayParts(C){const W=C.way;if(!W)return [];const s=C.single.find(x=>x.sup===W.sup)||{n:C.L.length,tot:W.tot};if(W.kind!=='fill')return [{sup:W.sup,n:C.L.length,tot:W.tot}];
  const by={};(W.add||[]).forEach(a=>{(by[a.sup]=by[a.sup]||{sup:a.sup,n:0,tot:0,t:[]});by[a.sup].n++;by[a.sup].tot+=a.tot;by[a.sup].t.push(a.t);});return [{sup:W.sup,n:s.n-(s.ns||0),tot:s.tot}].concat(Object.values(by));}
/* the top of the request page: where this request stands, in one card */
function vTop(m){const C=compare(m),os=ordersOf(m.id),st=READ[m.id]||'',pdfs=(Array.isArray(m.pdfs)?m.pdfs:[]),ps=papersOf(m.id),unread=pdfs.filter(p=>p&&p.id&&!ps.some(q=>q.fileId===p.id));
  const nw=os.find(o=>o.st==='new');
  if(os.length)return '<div class="c"><h2>'+(nw?'Order made, not sent yet':'Ordered')+' <small>'+os.length+' order'+(os.length>1?'s':'')+' · '+$m(os.reduce((a,o)=>a+oTot(o),0))+'</small></h2>'+os.map(ordRow).join('')+(nw?'<div class="bts"><button class="bt p wide" onclick="P31.go(\'send\',\''+nw.id+'\')">Send the order</button></div>':'')+'</div>';
  if(C.way){const P=wayParts(C);return '<div class="c"><div class="s">Cheapest for everything · before tax</div><div class="big">'+$m(C.way.tot)+'</div>'
    +P.map(x=>'<div class="pt"><span><b>'+esc(SUP(x.sup).name)+'</b> · '+(x.t&&x.t.length===1?esc(x.t[0]):x.n+' item'+(x.n>1?'s':''))+'</span><span>'+$m(x.tot)+'</span></div>').join('')
    +'<div class="bts"><button class="bt p wide" onclick="P31.order(\''+m.id+'\',\''+(C.way.kind==='fill'?'fill:':'')+C.way.sup+'\')">Make the order</button></div><div class="s" style="margin-top:6px;text-align:center">Nothing is sent until you send it.</div></div>';}
  if(st==='busy')return '<div class="c"><h2>Reading the papers…</h2><div class="s">About half a minute. The prices show up here by themselves.</div></div>';
  if(C.qs.length)return '<div class="c"><h2>'+C.qs.length+' quote'+(C.qs.length>1?'s':'')+' read</h2><div class="s">No supplier priced every item yet. See Prices.</div></div>';
  if(unread.length)return '<div class="c"><h2>'+unread.length+' paper'+(unread.length>1?'s':'')+' not read yet</h2><div class="bts"><button class="bt wide" onclick="P31.reread(\''+m.id+'\')">Read the paper'+(unread.length>1?'s':'')+'</button></div></div>';
  return '';}
function vIn(m){const C=compare(m),ps=papersOf(m.id),pdfs=(Array.isArray(m.pdfs)?m.pdfs:[]),st=READ[m.id]||'';let h='';
  const unread=pdfs.filter(p=>p&&p.id&&!ps.some(q=>q.fileId===p.id));
  if(C.qs.length){const W=C.way;h+='<div class="c"><h2>Ways to buy <small>tap one to make the order</small></h2>';
    if(C.fill)h+=row(esc(SUP(C.fill.sup).name)+' + '+esc(C.fill.add.map(a=>a.t).join(', ').slice(0,60))+' from '+esc([...new Set(C.fill.add.map(a=>SUP(a.sup).name))].join(', ')),'everything · '+(1+new Set(C.fill.add.map(a=>a.sup)).size)+' suppliers',$m(C.fill.tot),W&&W.kind==='fill'?ch('Cheapest','g'):'',"P31.order('"+m.id+"','fill:"+C.fill.sup+"')");
    C.single.filter(x=>x.all).sort((a,b)=>a.tot-b.tot).forEach(x=>{h+=row('All from '+esc(SUP(x.sup).name),'everything · 1 supplier'+(x.ns?' · '+x.ns+' not in stock':''),$m(x.tot),W&&W.kind==='single'&&W.sup===x.sup?ch('Cheapest','g'):(W?$m(x.tot-W.tot)+' more':''),"P31.order('"+m.id+"','"+x.sup+"')");});
    const miss=C.single.filter(x=>!x.all);if(miss.length)h+='<div class="note a">'+miss.map(x=>esc(SUP(x.sup).name)+' priced '+x.n+' of '+C.L.length+' items').join('. ')+'. A lower total there is not for the whole list.</div>';
    h+='</div><div class="c"><h2>Item by item <small>before tax · whole line</small></h2><div class="tw"><table><thead><tr><th>Item</th>'+C.qs.map(q=>'<th class="n">'+esc(SUP(q.sup).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,''))+'</th>').join('')+'</tr></thead><tbody>'
    +C.L.map(l=>'<tr><th>'+esc(l.t)+'</th>'+C.qs.map(q=>{const c=C.cell(q,l),b=C.best[l.k];return c?'<td class="n'+(b&&b.sup===q.sup?' b':'')+'">'+$m(c.tot)+(c.ns?'<div class="s">not in stock</div>':'')+'</td>':'<td class="n" style="color:var(--g4,#6e6e73)">—</td>';}).join('')+'</tr>').join('')
    +'</tbody><tfoot><tr><th>Total</th>'+C.single.map(x=>'<td class="n">'+$m(x.tot)+(x.all?'':'<div class="s">'+x.n+' of '+C.L.length+'</div>')+'</td>').join('')+'</tr></tfoot></table></div></div>';}
  h+='<div class="c"><h2>Papers <small>'+pdfs.length+' on this request</small></h2>'+(pdfs.map(p=>{const q=ps.find(x=>x.fileId===p.id);return row(esc(p.name||'paper'),q?(q.sup?esc(SUP(q.sup).name)+' · '+(q.kind||'quote')+(q.number?' '+esc(q.number):'')+' · '+Object.keys(q.lines||{}).length+' of '+C.L.length+' items':'not a price paper'):(st==='busy'?'reading…':'not read yet'),q&&q.total>0?$m(q.total):'',q&&q.total>0?'with tax':'');}).join('')||none('No papers yet. Attach the quotes to this request and they are read by themselves.'))
    +(String(st).indexOf('err:')===0?'<div class="note a">The papers could not be read: '+esc(st.slice(4))+'</div>':'')
    +'<div class="bts">'+(unread.length&&st!=='busy'?'<button class="bt" onclick="P31.reread(\''+m.id+'\')">Read the '+unread.length+' paper'+(unread.length>1?'s':'')+'</button>':'')+'<button class="bt" onclick="P31.go(\'req\',\''+m.id+'\')">Type a price from a call</button></div></div>';
  return h;}
const INCSS=()=>CSS.replace('position:fixed;inset:0;','').replace('z-index:99990;background:var(--g0,#f2f2f7);overflow:auto;','')+'#p31 table{min-width:0}#p31 th,#p31 td{padding:7px 4px;font-size:12px}#p31 tbody th{font-weight:500}#p31 .big{font-size:30px;font-weight:700;letter-spacing:-.01em;margin:2px 0 8px}#p31 .pt{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px solid var(--g2,#e5e5ea);font-size:13px}#p31 .pt b{font-weight:600}#p31 .pt span:last-child{font-weight:600;flex:0 0 auto}#p31 .bt.wide{width:100%;justify-content:center}'
  +'#p31 .seg{display:flex;background:var(--g2,#e5e5ea);border-radius:10px;padding:3px;margin-top:12px}#p31 .seg button{flex:1;border:0;background:none;font:inherit;font-size:13px;font-weight:600;color:var(--g4,#6e6e73);min-height:38px;border-radius:8px}#p31 .seg button.on{background:var(--pnbg,#fff);color:inherit;box-shadow:0 1px 2px rgba(0,0,0,.12)}@media(min-width:900px){#p31 .seg{display:none}}';
function seg(id,s){SEG[id]=s;drawIn();}
function drawIn(){try{const cur=(typeof liCur!=='undefined')?liCur:null;const box=document.getElementById('liBox');
  if(!cur||cur.coll!=='mats'||!OK()||!box)return;css();const m=reqs().find(x=>x.id===cur.id);if(!m)return;seed();
  let cols=box.querySelector(':scope>#p31cols'),top=box.querySelector('#p31top');
  if(!cols||!top){box.querySelectorAll('#p31top,#p31in,#p31cols').forEach(e=>e.remove());const kids=[...box.children];let h=0;while(h<kids.length&&h<3&&!/p11inj|limeta|mcprog|mcacts|mcl/.test(kids[h].className||''))h++;
    const mg=document.getElementById('mcMsgs');let ci=mg?kids.indexOf(mg):-1;if(ci>0&&/ksec/.test(kids[ci-1].className||''))ci--;if(ci<h)ci=-1;
    top=document.createElement('div');top.id='p31top';top.attachShadow({mode:'open'});
    cols=document.createElement('div');cols.id='p31cols';const Lc=document.createElement('div');Lc.id='p31L';const sl=document.createElement('div');sl.setAttribute('data-sec','list');const sc=document.createElement('div');sc.setAttribute('data-sec','chat');
    kids.slice(h,ci<0?kids.length:ci).forEach(k=>sl.appendChild(k));if(ci>=0)kids.slice(ci).forEach(k=>sc.appendChild(k));Lc.appendChild(sl);if(ci>=0)Lc.appendChild(sc);
    const host=document.createElement('div');host.id='p31in';host.setAttribute('data-sec','prices');SR2=host.attachShadow({mode:'open'});const Rc=document.createElement('div');Rc.id='p31R';Rc.appendChild(top);Rc.appendChild(host);cols.appendChild(Lc);cols.appendChild(Rc);box.appendChild(cols);}
  const host=cols.querySelector('#p31in'),sl=cols.querySelector('[data-sec=list]'),sc=cols.querySelector('[data-sec=chat]');SR2=host.shadowRoot;
  const C=compare(m),hasP=C.qs.length||(Array.isArray(m.pdfs)&&m.pdfs.length);if(!SEG[m.id])SEG[m.id]=hasP&&m.status==='open'&&!ordersOf(m.id).some(o=>o.st!=='new')?'prices':'list';const sg=SEG[m.id];
  sl.style.display=sg==='list'?'':'none';if(sc)sc.style.display=sg==='chat'?'':'none';host.style.display=sg==='prices'?'':'none';
  const col=getComputedStyle(document.body).color,nm=(document.getElementById('mcMsgs')||{children:[]}).children.length;
  top.shadowRoot.innerHTML='<style>'+INCSS()+'</style><div id="p31" style="color:'+col+'">'+vTop(m)+'<div class="seg">'+[['prices','Prices'+(C.qs.length?' · '+C.qs.length:'')],['list','List · '+C.L.length]].concat(sc?[['chat','Messages'+(nm?' · '+nm:'')]]:[]).map(x=>'<button class="'+(x[0]===sg?'on':'')+'" onclick="P31.seg(\''+m.id+'\',\''+x[0]+'\')">'+x[1]+'</button>').join('')+'</div></div>';
  SR2.innerHTML='<style>'+INCSS()+'</style><div id="p31" style="color:'+col+'"><main style="padding:0;display:flex;flex-direction:column;gap:12px">'+vIn(m)+'</main></div>';
  readPapers(m);}catch(e){console.warn('p31 in',e);}}
/* ───── the Material page: the words on top, and a price line on each request ───── */
function bar(){try{const pg=document.getElementById('pg-mat');if(!pg)return;const old=document.getElementById('p31bar');document.body.classList.toggle('p31on',OK());if(!OK()){if(old)old.remove();return;}css();
  if(!(old&&old.parentNode===pg&&pg.firstChild===old)){if(old)old.remove();const b=document.createElement('div');b.id='p31bar';b.style.cssText='margin:6px 16px 10px;gap:9px;justify-content:space-between;max-width:520px;overflow-x:auto;border-bottom:1px solid var(--g2,#e5e5ea);white-space:nowrap';b.style.setProperty('display','flex','important');
    b.innerHTML=TABS.map((t,i)=>'<span data-t="'+t[0]+'" style="padding:10px 0 9px;font-size:12.5px;cursor:pointer;'+(i===0?'font-weight:700;border-bottom:3px solid var(--red,#d93a2b)':'color:var(--g4,#6e6e73);border-bottom:3px solid transparent')+'">'+t[1]+'</span>').join('');
    b.onclick=e=>{const t=e.target&&e.target.getAttribute&&e.target.getAttribute('data-t');if(t&&t!=='back')open(t);};pg.insertBefore(b,pg.firstChild);}
  document.querySelectorAll('#pg-mat .p31line').forEach(e=>e.remove());const seen={};document.querySelectorAll('#pg-mat [onclick*="openList(\'mats\'"]').forEach(el=>{const mm=String(el.getAttribute('onclick')).match(/openList\('mats','([^']+)'\)/);if(!mm||seen[mm[1]])return;seen[mm[1]]=1;const m=reqs().find(x=>x.id===mm[1]);if(!m)return;const C=compare(m),np=(Array.isArray(m.pdfs)?m.pdfs:[]).length;let t='',a='';
    if(C.way){t=C.qs.length+' quote'+(C.qs.length>1?'s':'')+' · cheapest for everything';a=$m(C.way.tot);}else if(C.qs.length)t=C.qs.length+' quote'+(C.qs.length>1?'s':'')+' read · no one priced everything';else if(np)t=np+' paper'+(np>1?'s':'')+' · open to read';
    if(t)el.insertAdjacentHTML(el.tagName==='BUTTON'?'beforebegin':'beforeend','<div class="p31line" style="display:flex;justify-content:space-between;gap:10px;font-size:12px;font-weight:600;margin:8px 0 0;padding-top:8px;border-top:1px solid var(--g2,#e5e5ea);color:var(--green,#1a6b3a)"><span>'+esc(t)+'</span><span style="font-size:14px">'+a+'</span></div>');});
  /* the list in the buyer's order: what can be ordered now first, then what waits for prices, then what is ordered, then what is done */
  const list=document.getElementById('matList');if(list){list.querySelectorAll('.p31grp').forEach(e=>e.remove());const cs=[...list.children];if(cs.length>1&&cs.every(c=>c.classList.contains('mccard')&&c.dataset.id)){const by=[[],[],[],[]];cs.forEach(c=>{const m=reqs().find(x=>x.id===c.dataset.id);by[m?grp(m):1].push(c);});
    by.forEach((g,i)=>{if(!g.length)return;const h=document.createElement('div');h.className='p31grp';h.innerHTML=GN[i]+' <small>'+g.length+'</small>';list.appendChild(h);g.forEach(c=>list.appendChild(c));});}}}catch(e){}}
const GN=['Ready to order','Waiting for prices','Ordered','Done'];
const grp=m=>{if(m.status==='delivered'||m.st==='completed')return 3;if(m.status==='ordered'||ordersOf(m.id).some(o=>o.st!=='new'))return 2;return quotesOf(m.id).length?0:1;};
function css(){if(document.getElementById('p31css'))return;const s=document.createElement('style');s.id='p31css';s.textContent='body.p31on #pg-mat #matList{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px;align-items:start}body.p31on #pg-mat #matList>.card{margin:0}body.p31on #pg-mat #matList .mccard .desc>*:nth-child(n+4){display:none}'
  +'#p31cols{display:flex;flex-direction:column;margin-top:10px}#p31R{display:contents}#p31top{order:0;margin-bottom:12px}#p31L{order:1}#p31in{order:2}.p31grp{grid-column:1/-1;display:flex;align-items:baseline;gap:8px;margin:12px 2px 0;font-size:13px;font-weight:700}.p31grp small{font-weight:400;color:var(--g4,#6e6e73)}.p31grp:first-child{margin-top:2px}'
  +'@media(min-width:900px){body.p31on #pg-mat #matActs{display:flex;gap:10px;max-width:620px}body.p31on #pg-mat #matActs>.btn{margin:0;flex:1}#p31cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:start}#p31cols [data-sec]{display:block!important}#p31R{display:block!important;position:sticky;top:0}}';document.head.appendChild(s);}
function hook(){const wrap=(name,get,set,after)=>{try{const g=get();if(typeof g!=='function'||g.__p31)return;const f=function(){const x=g.apply(this,arguments);try{after();}catch(e){}return x;};f.__p31=1;Object.keys(g).forEach(k=>{try{f[k]=g[k];}catch(e){}});set(f);}catch(e){}};
  wrap('renderMat',()=>typeof renderMat==='function'?renderMat:null,f=>{renderMat=f;window.renderMat=f;},bar);
  wrap('goTab',()=>typeof goTab==='function'?goTab:null,f=>{goTab=f;window.goTab=f;},()=>setTimeout(bar,0));
  wrap('liDraw',()=>typeof liDraw==='function'?liDraw:null,f=>{liDraw=f;window.liDraw=f;},drawIn);}
window.P31={open,close,seg,go:nav,reread:id=>{const m=reqs().find(x=>x.id===id);if(m)readPapers(m,true);},q:v=>{SQ=v.trim();R();},saveQuote,delQuote,order,sent,setSt,delOrder,saveInv,credit,accept,saveSup,read,copy:id=>{const m=reqs().find(x=>x.id===id);if(m)clip(askText(m,lines(m)));},_:{compare,lines,book,OK,root:()=>SR,inRoot:()=>SR2}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hook);else hook();setTimeout(hook,1500);
})();
