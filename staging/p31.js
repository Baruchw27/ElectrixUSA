/* Electrix USA — p31: Purchasing (Baruch 12/13: "a whole new purchasing site for Menachem").
   Only for the owner and the people in WHO (12/13: Shia, to go over it first; Menachem is added after that). Nobody else sees the entry, and the three collections it keeps
   (psup = suppliers, pq = quotes, po = orders with their invoice) are hidden from everyone else by the database rule in sql/purchasing_1213.sql.
   Separate system: it never reads or writes QuickBooks data (qbexp) and it does not feed the app's Reports.
   12/13 evening, Baruch picked "look 2": the Material button opens Electrix Purchasing itself (charcoal top, red, the bulb, an X, no back button). Requests are the first page;
   one request = the answer, when it is needed and the latest time to order, the warnings, and the chart (count in its own column, every supplier side by side, tap a price to move the item).
   A material request (D.mats) is read here; three things are written to it: a sent order marks it "ordered" for the men (TOUCH_REQ), the time it is needed (needAt), and messages (the same lc_ lines the app uses).
   Which supplier an item is moved to, and who was asked for a price, are kept in pq as one hidden row per request (id pk_<request>, kind 'pick').
   AI (same /functions/v1/ai as the typed material list): reads an uploaded quote or invoice (PDF / picture / screenshot) and fills the prices;
   nothing is saved until the person taps Save.
   Off: remove the <script> tag — nothing else in the app calls this file. */
(function(){
let SR=null;   // the screens live in a shadow root, so the app's own styles (.st, .r, .b, h2 …) cannot leak in
const $=id=>(SR&&SR.getElementById(id))||document.getElementById(id);
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ME=()=>{try{return me();}catch(e){return null;}};
const WHO=['o1','o2'],TOUCH_REQ=true;   /* 12/13 Baruch: on — an order sent here marks the open request 'ordered' for the men. 12/14 Baruch: opened for Menachem (o2), the whole page. */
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
let V={tab:'home'},SQ='';

/* ───── data ───── */
function seed(){const s=A('psup');A('pq');A('po');if(s.length||window.EX_REAL)return;   // on the real server the first suppliers are put in once by sql/purchasing_1213.sql, so two phones never both create them
  [['Aura Electrical Supply','email'],["Light N' Grid",'wa'],['Kandel Brothers','phone'],['Green Mountain Electric Supply','email'],['Hello Lighting','email'],['SupplyHouse','web']]
   .forEach((x,i)=>s.push({id:'ps'+(i+1),name:x[0],via:x[1],email:'',phone:'',rep:'',acct:'',cut:'',sameDay:'',note:'',ts:Date.now()}));sv();}
function lines(m){const out=[];Object.keys(m||{}).forEach(k=>{const l=m[k];if(k.slice(0,3)==='li_'&&l&&typeof l==='object'&&!l.gone)out.push({k,t:String(l.t||''),q:num(l.q)||1,u:l.u||'',ord:l.ord||0,sid:l.sid||null});});
  if(!out.length){const it=m&&m.items;if(Array.isArray(it))it.forEach((l,i)=>out.push({k:'x'+i,t:String(l.t||l.name||''),q:num(l.q||l.qty)||1,u:l.u||'',ord:i,sid:l.sid||null}));
    else if(typeof it==='string')it.split('\n').forEach((s,i)=>{s=s.trim();if(s)out.push({k:'x'+i,t:s,q:1,u:'',ord:i,sid:null});});}
  return out.sort((a,b)=>a.ord-b.ord);}
/* an item that was replaced on the item list counts as the item that replaced it */
const sidOf=id=>{try{const x=mcGet(id);return x?x.id:id;}catch(e){return id;}};
const key=l=>l.sid?sidOf(l.sid):norm(l.t);const keyO=l=>/^(s_|c2_)/.test(l.key||'')?sidOf(l.key):l.key;
const reqs=()=>(D.mats||[]).filter(m=>m&&m.id&&!m.deleted).sort((a,b)=>(b.ts||0)-(a.ts||0));
const quotesOf=rid=>{const by={};A('pq').filter(q=>q.req===rid&&q.sup&&(!q.kind||q.kind==='quote')).sort((a,b)=>a.ts-b.ts).forEach(q=>by[q.sup]=q);return Object.values(by);};
const papersOf=rid=>A('pq').filter(q=>q.req===rid&&q.fileId);
const Q=l=>l.tot>0&&l.p>0?l.tot/l.p:l.q;   // a paper may price per foot while the request says "1": the paper's own line total decides
const ordersOf=rid=>A('po').filter(o=>o.req===rid);
/* price book: every price ever seen, newest first — from invoices (billed), orders (agreed) and quotes */
/* 'hist' (12/27): the prices on the 2026 supplier invoices, one record per supplier: rows = [[item id, [[last day seen, price, his part number, first day seen], …newest first], dollars bought in 2026, the same by part number], …], price for one of the unit on the item list */
function book(){const b={};const put=(k,name,e)=>{if(!k||!(e.p>0))return;(b[k]=b[k]||{k,name,e:[]}).e.push(e);};
  const H=A('pq').filter(q=>q.kind==='hist');if(H.length){const nm=new Map((D.stock||[]).filter(x=>x&&x.id).map(x=>[x.id,x]));
    H.forEach(q=>(q.rows||[]).forEach(r=>{const x=nm.get(r[0]);if(!x)return;r[1].forEach(d=>put(r[0],x.name,{p:d[1],sup:q.sup,ts:new Date(d[0]+'T12:00:00').getTime(),t0:d[3]?new Date(d[3]+'T12:00:00').getTime():0,src:'Invoice',c:d[2]||'',paid:1}));const o=b[r[0]];if(o&&r[2]>0){const a=r[1].map(d=>d[1]);o.sp=(o.sp||0)+r[2];(o.yq=o.yq||{})[q.sup]=[r[2]/(a.reduce((x,y)=>x+y,0)/a.length),r[3]];}}));
    Object.values(b).forEach(x=>{x.u=(nm.get(x.k)||{}).unit||'';});}
  A('po').forEach(o=>(o.lines||[]).forEach(l=>{const f=l.tot>0&&l.p>0&&l.q>0?l.tot/l.q/l.p:1;   /* a reel priced by the foot: what one of the item costs */
    put(keyO(l),l.t,{p:l.p*f,sup:o.sup,ts:o.ts,src:'Order',site:o.site,q:l.q,o:o.id});
    if(o.inv&&o.inv.lines&&o.inv.lines[l.k]>0)put(keyO(l),l.t,{p:o.inv.lines[l.k]*f,sup:o.sup,ts:o.inv.ts,src:'Invoice '+(o.inv.no||''),site:o.site,q:l.q,o:o.id,paid:1});}));
  A('pq').forEach(q=>{if(q.kind==='hist')return;const iv=q.kind==='invoice',m=(D.mats||[]).find(x=>x.id===q.req);const ls=q.items||lines(m);ls.forEach(l=>{const c=(q.lines||{})[l.k];if(c&&c.p>0)put(key(l),l.t,Object.assign({p:c.t>0&&l.q>0?c.t/l.q:c.p,sup:q.sup,ts:iv&&q.date?new Date(q.date+'T12:00:00').getTime()||q.ts:q.ts,src:iv?'Invoice '+(q.number||''):'Quote',site:m&&m.site,q:l.q},iv?{paid:1}:{}));});});
  Object.values(b).forEach(x=>x.e.sort((a,c)=>c.ts-a.ts));return b;}
/* 12/27 (Baruch: "how are we going to monitor if something changes price"): the newest price against the one before it, same item, same supplier, same part number (a coil is not compared with a reel).
   5% or more, changed in the last 60 days. A price that is 3× another one is a different package, not a price change. */
function before(l,n){if(l.some(e=>e!==n&&e.ts<=n.ts&&!n.c&&Math.abs(e.p-n.p)/e.p<0.02&&e.c))return null;const o=l.find(e=>e!==n&&n.ts-e.ts>36e5&&Math.abs(e.p-n.p)>0.0005&&(!n.c||!e.c||e.c===n.c));return o&&!(n.p>o.p*3||o.p>n.p*3)?o:null;}
const yr=(x,u,n,o)=>{const q=(x.yq||{})[u];if(!q)return 0;return q[1]&&n.c?(n.p-o.p)*(q[1][n.c]||0)/((n.p+o.p)/2):(n.p-o.p)*q[0];};
function moves(B){const out=[],T=Date.now()-60*864e5;Object.values(B).forEach(x=>{const by={};x.e.forEach(e=>(by[e.sup]=by[e.sup]||[]).push(e));Object.keys(by).forEach(u=>{const l=by[u],seen=new Set();let best=null;
    l.forEach(n=>{const c=n.c||'';if(seen.has(c))return;seen.add(c);if((n.t0||n.ts)<T)return;const o=before(l,n);if(!o)return;const pct=(n.p-o.p)/o.p;if(Math.abs(pct)<0.05)return;if(!best||n.ts>best.n.ts)best={k:x.k,name:x.name,u:x.u,sup:u,n,o,pct,yr:yr(x,u,n,o)};});
    if(best)out.push(best);});});return out;}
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

/* ───── shell: Electrix Purchasing (12/13 Baruch: look 2 — charcoal top, red, the bulb, an X and no back button) ───── */
/* 12/14 Baruch: the bulb must be the one from the logo. These three paths are the bulb cut out of the red "c" in logo-dark.svg (glass, base bar, shine), turned upright. */
const LB_BODY='M 70.113281 27.792969 C 70.105469 27.980469 69.953125 28.136719 69.761719 28.140625 C 67.226562 28.238281 66.800781 30.382812 64.03125 30.292969 C 61.605469 30.214844 59.707031 28.1875 59.785156 25.765625 C 59.863281 23.34375 61.890625 21.441406 64.3125 21.519531 C 67.097656 21.609375 67.371094 23.777344 69.894531 24.035156 C 70.085938 24.054688 70.226562 24.21875 70.21875 24.40625 Z',LB_BAR='M 71.378906 27.757812 C 71.371094 27.992188 71.175781 28.175781 70.941406 28.167969 C 70.703125 28.160156 70.519531 27.964844 70.527344 27.730469 L 70.632812 24.496094 C 70.640625 24.261719 70.835938 24.078125 71.070312 24.085938 C 71.304688 24.09375 71.492188 24.289062 71.484375 24.523438 Z',LB_ARC='M 64.28125 22.484375 C 62.390625 22.421875 60.808594 23.910156 60.746094 25.796875 C 60.738281 25.988281 60.890625 26.148438 61.082031 26.15625 C 61.277344 26.164062 61.4375 26.011719 61.445312 25.816406 C 61.492188 24.316406 62.753906 23.132812 64.257812 23.179688 C 64.449219 23.1875 64.613281 23.035156 64.617188 22.84375 C 64.625 22.652344 64.472656 22.488281 64.28125 22.484375';
const BULB='<svg viewBox="58.6 18.9 14 14" width="36" height="36" style="display:block;flex:0 0 auto;overflow:visible"><g transform="rotate(90 65.6 25.9)"><path d="'+LB_BODY+'" fill="none" stroke="#e92c2b" stroke-width=".8" stroke-linejoin="round"/><path d="'+LB_BAR+'" fill="#e92c2b"/><path d="'+LB_ARC+'" fill="#e92c2b"/></g></svg>';
const BULBBG='<svg class="bgb" viewBox="58.6 18.9 14 14" aria-hidden="true"><g transform="rotate(90 65.6 25.9)"><path d="'+LB_BODY+'" fill="#e92c2b"/><path d="'+LB_BAR+'" fill="#e92c2b"/></g></svg>';
const CSS=`#p31{--card:#fff;--ink:#212229;--mut:#6e6f7b;--soft:#f1f1f4;--soft2:#f6f6f8;--bd:#d6d6dc;--inv:#212229;--invt:#fff;--gbg:#e2f5e9;--g:#12733b;--abg:#fdf0d5;--a:#7a4a00;--rbg:#fde4e2;--r:#a3180d;--hd:#212229;--cell:#55566a;--pg:transparent;background:var(--pg);color:var(--ink);text-align:left;font-family:inherit;--ol:#e4e4ea;font-size:14px;line-height:1.35;min-height:80vh}
#p31.dk{--ol:#30313b;--card:#1b1c22;--ink:#f2f2f7;--mut:#9a9aa3;--soft:#2c2c2e;--soft2:#262628;--bd:#3a3a3c;--inv:#f2f2f7;--invt:#111113;--gbg:#12351f;--g:#4cd97b;--abg:#3a2c10;--a:#f0c36a;--rbg:#3d1a17;--r:#ff8a80;--hd:#1b1c22;--cell:#c7c7cc}
#p31 *{box-sizing:border-box}#p31 .w{max-width:1180px;margin:0 auto;padding:0 14px}
#p31 .hd{background:var(--hd);color:#fff;padding:14px 0 20px;border-radius:26px;margin:10px 10px 0;border-top:4px solid #e92c2b;box-shadow:0 12px 30px rgba(0,0,0,.35);position:relative;overflow:hidden}#p31.dk .hd{box-shadow:0 0 0 1px var(--ol),0 12px 30px rgba(0,0,0,.6)}#p31 .hd>.w{position:relative}#p31 .bgb{position:absolute;right:-46px;top:-36px;width:250px;height:250px;opacity:.13;pointer-events:none}@media(min-width:900px){#p31 .hd{margin:12px auto 0;max-width:1180px}}#p31 button,#p31 input,#p31 select,#p31 textarea{font-family:inherit}
#p31 .top{display:flex;justify-content:space-between;align-items:center;gap:10px}#p31 .wm{display:flex;align-items:center;gap:10px;font-size:23px;font-weight:700;cursor:pointer}#p31 .wm>div{white-space:nowrap}#p31.sub .wm{font-size:20px}@media(min-width:480px){#p31.sub .wm{font-size:23px}}#p31 .wm span{color:#ff5a4f;font-weight:500}
#p31 .x.mb{position:relative}#p31 .x.mb u{position:absolute;top:-5px;right:-5px;min-width:19px;height:19px;border-radius:10px;background:#6e6f7b;color:#fff;font-size:11px;font-weight:800;text-decoration:none;display:flex;align-items:center;justify-content:center;padding:0 4px;box-sizing:border-box}#p31 .x.mb u.nw{background:#e92c2b}
#p31 .shbg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9000}#p31 .sh{position:fixed;left:0;right:0;bottom:0;z-index:9001;background:var(--shb,#f1f1f4);border-radius:24px 24px 0 0;padding:8px 14px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.35);max-width:640px;margin:0 auto;display:flex;flex-direction:column;max-height:78vh}#p31.dk .sh{--shb:#111113}
#p31 .aj h2{margin-bottom:12px}#p31 .ajf{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:14px}#p31 .ajf small{font-size:12.5px;color:var(--mut);font-weight:600;margin-right:4px}
#p31 .ajc{display:inline-flex;align-items:center;gap:3px;font:inherit;font-size:13px;font-weight:700;line-height:1.2;padding:5px 5px 5px 12px;border-radius:20px;background:var(--soft);color:var(--ink);border:0;white-space:nowrap}#p31 .ajc button{width:22px;height:22px;border-radius:50%;border:0;background:none;color:var(--mut);font-size:11px;cursor:pointer;padding:0;line-height:1}
#p31 .ajc.add{padding:5px 12px;min-height:32px;background:none;border:1.5px dashed var(--bd);cursor:pointer}
#p31 .ajcam{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;border:1px dashed var(--mut);border-radius:12px;padding:18px 12px;margin-bottom:12px;font-weight:600;font-size:14.5px;text-align:center;cursor:pointer;color:var(--mut)}#p31 .ajcam span{color:var(--ink)}
#p31 .ajt{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}#p31 .ajt span{position:relative}#p31 .ajt img{width:64px;height:64px;object-fit:cover;border-radius:11px;display:block;cursor:pointer}#p31 .ajt button{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:0;background:var(--inv);color:var(--invt);font-size:10px;font-weight:700;cursor:pointer;padding:0;line-height:1}
#p31 .ajok{display:flex;align-items:center;gap:11px;margin-bottom:12px}#p31 .ajok i{font-style:normal;width:30px;height:30px;border-radius:50%;background:var(--gbg);color:var(--g);display:flex;align-items:center;justify-content:center;font-weight:800;flex:0 0 auto}#p31 .ajok b{display:block;font-size:15px;font-weight:700}#p31 .ajok small{color:var(--mut);font-size:12.5px}
#p31 .ajp{cursor:pointer}#p31 .sh .sr{flex:0 0 auto;margin-top:10px}#p31 .sh .r{padding:11px 4px;border-top-color:var(--bd)}
#p31 .sh .gr{width:44px;height:5px;border-radius:3px;background:var(--bd);margin:0 auto 8px;cursor:pointer;flex:0 0 auto}#p31 .shh{display:flex;justify-content:space-between;align-items:center;gap:10px;flex:0 0 auto}#p31 .shh b{font-size:17px;display:block}#p31 .shh small{font-size:12.5px;color:var(--mut)}#p31 .shh .x{background:var(--soft);color:var(--ink);width:34px;height:34px;font-size:15px}
#p31 .shl{overflow-y:auto;flex:1 1 auto;min-height:90px;padding:4px 0 6px}#p31 .whoL{font-size:11.5px;font-weight:700;color:var(--mut);margin:10px 4px -4px}#p31 .sh .wr{flex:0 0 auto}
#p31 .x{width:38px;height:38px;border-radius:50%;border:0;background:#3b3c47;color:#fff;font-size:17px;font-weight:600;cursor:pointer;flex:0 0 auto}
#p31 nav{display:flex;gap:18px;margin-top:14px;overflow-x:auto;scrollbar-width:none}#p31 nav::-webkit-scrollbar{display:none}
#p31 nav button{border:0;background:none;font:inherit;font-size:14px;font-weight:500;color:#a0a1ad;padding:6px 0 7px;border-bottom:2px solid transparent;white-space:nowrap;cursor:pointer}#p31 nav button.on{color:#fff;font-weight:700;border-bottom-color:#e92c2b}@media(max-width:480px){#p31 nav{gap:8px;justify-content:space-between}#p31 nav button{font-size:13px}}#p31 .cht.np .chh,#p31 .cht.np .cells{grid-template-columns:repeat(var(--n),1fr)}#p31 .cht.np .chh>span:first-child,#p31 .cht.np .cells>span:first-child{display:none}
#p31 h1{font-size:28px;line-height:1.1;margin:18px 0 2px;font-weight:800;letter-spacing:-.02em}#p31 .sub{font-size:14px;color:#b9bac4}
#p31 .hero{display:flex;align-items:center;gap:18px;margin-top:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:22px;padding:14px}#p31 .hero h3{margin:0;font-size:32px;font-weight:800;letter-spacing:-.02em;line-height:1.1}#p31 .hero p{margin:3px 0 0;font-size:14px;color:#b9bac4}
#p31 .leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font-size:12.5px;color:#c9cad3}#p31 .leg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
#p31 .ans{background:#2e2f39;border-radius:22px;padding:18px;margin-top:18px}#p31 .ans .l{font-size:13px;color:#b9bac4}#p31 .ans .v{font-size:40px;font-weight:800;letter-spacing:-.03em;line-height:1.15}
#p31 .ans .ar{display:flex;justify-content:space-between;gap:12px;font-size:14.5px;padding:9px 0;border-top:1px solid #444551;cursor:pointer}#p31 .ans .ar.f{margin-top:10px}#p31 .ans .ar b{white-space:nowrap}
#p31 .sv{display:inline-block;background:#3b3c47;color:#fff;font-size:12.5px;font-weight:600;padding:4px 11px;border-radius:20px;margin:4px 0 2px}#p31 .sv.m{background:#5a2320}
#p31 .cta{display:block;width:100%;border:0;font:inherit;background:#e92c2b;color:#fff;text-align:center;font-weight:800;font-size:16px;padding:16px;border-radius:14px;margin-top:12px;cursor:pointer;text-decoration:none}
#p31 .cta.o{background:none;border:1.5px solid #5a5b68}#p31 .lnk{display:block;text-align:center;color:#b9bac4;font-size:13px;font-weight:600;margin-top:10px;cursor:pointer;border:0;background:none;width:100%;font-family:inherit}
#p31 main{padding:4px 0 70px}#p31 .sec{margin:22px 4px 10px;font-size:15px;font-weight:700;display:flex;justify-content:space-between;align-items:baseline;gap:10px}#p31 .sec span{font-weight:500;color:var(--mut);font-size:13px}
#p31 .card{background:var(--card);border:1px solid var(--ol);border-radius:20px;margin-bottom:10px;padding:16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;cursor:pointer}#p31 .card .n{flex:1;min-width:0;text-align:left}#p31 .card b{font-size:17px;font-weight:700}#p31 .card small{font-size:13px;color:var(--mut);display:block}
#p31 .amt{text-align:right;flex:0 0 auto}#p31 .amt small{font-weight:600}#p31 .pill{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:20px;margin-left:6px;vertical-align:2px;white-space:nowrap}
#p31 .go{display:inline-block;margin-top:5px;background:#e92c2b;color:#fff;font-size:12.5px;font-weight:700;padding:4px 12px;border-radius:20px}
#p31 .dl{flex:1 0 100%;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;margin-top:0;padding-top:10px;border-top:1px solid var(--soft)}#p31 .dl i{font-style:normal;padding:3px 9px;border-radius:8px;background:var(--soft)}#p31 .dl i.h{background:#e92c2b;color:#fff}#p31 .dl i.g{background:var(--gbg);color:var(--g)}#p31 .dl span{margin-left:auto;color:var(--mut)}#p31 .dl span.h{color:#e92c2b}
#p31 .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:0 12px}
#p31 .new{display:block;width:100%;border:0;font:inherit;margin-top:14px;background:#e92c2b;color:#fff;text-align:center;font-weight:700;font-size:16px;padding:16px;border-radius:16px;cursor:pointer}
#p31 .tm{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}#p31 .tm>div{background:var(--card);border:1px solid var(--ol);border-radius:18px;padding:13px;min-width:0}#p31 .tm small{font-size:12px;color:var(--mut);font-weight:600;display:block}#p31 .tm b{font-size:17px;display:block;margin-top:2px}#p31 .tm span{font-size:12.5px;color:var(--mut)}#p31 .tm input{font:inherit;font-size:13px;margin-top:6px;width:100%;border:1px solid var(--bd);border-radius:8px;padding:6px}
#p31 .stp{display:flex;margin-top:12px;background:var(--card);border:1px solid var(--ol);border-radius:20px;padding:14px 6px}#p31 .stp div{flex:1;text-align:center;font-size:11.5px;font-weight:600;color:#a3a4b0}#p31 .stp i{display:flex;width:30px;height:30px;border-radius:50%;margin:0 auto 6px;align-items:center;justify-content:center;font-style:normal;font-weight:800;font-size:13px;background:var(--soft);color:#a3a4b0}#p31 .stp .d{color:var(--ink)}#p31 .stp .d i{background:var(--inv);color:var(--invt)}#p31 .stp .n{color:#e92c2b}#p31 .stp .n i{background:var(--card);border:2.5px solid #e92c2b;color:#e92c2b}
#p31 .wn{border-radius:16px;padding:13px 14px;font-size:14px;margin-bottom:10px;display:flex;gap:11px;background:var(--abg);color:var(--a)}#p31 .wn.r{background:var(--rbg);color:var(--r)}#p31 .wn.g{background:var(--gbg);color:var(--g)}#p31 .wn.k{background:var(--card);color:var(--ink)}#p31 .wn i{font-style:normal;width:24px;height:24px;border-radius:50%;flex:0 0 auto;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:var(--card);background:var(--a)}#p31 .wn.r i{background:var(--r)}#p31 .wn.g i{background:var(--g)}#p31 .wn.k i{background:var(--inv)}#p31 .wn i u{text-decoration:none}
#p31 .cht{background:var(--card);border-radius:20px;padding:0 12px 6px}#p31 .chh,#p31 .cells{display:grid;grid-template-columns:44px repeat(var(--n),1fr);gap:6px}#p31 .chh{padding:12px 0 10px;border-bottom:2px solid var(--ink);font-size:12.5px;font-weight:700;text-align:center;position:sticky;top:0;background:var(--card);z-index:1}#p31 .chh span:first-child{text-align:left}#p31 .chh span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#p31 .it{padding:11px 0 12px;border-bottom:1px solid var(--soft)}#p31 .it:last-child{border:0}#p31 .nm{display:flex;gap:6px;font-size:14.5px;font-weight:600;margin-bottom:7px;align-items:baseline}#p31 .q{width:44px;flex:0 0 auto;font-weight:800;font-size:14px}#p31 .q small{font-weight:600;font-size:11px;color:var(--mut)}#p31 .was{font-size:12px;font-weight:700;margin-left:auto;white-space:nowrap}
#p31 .cl{text-align:center;font-size:13.5px;font-weight:600;padding:9px 2px;border-radius:10px;background:var(--soft2);color:var(--cell);cursor:pointer;border:0;font-family:inherit;min-width:0}#p31 .cl.lo{background:var(--gbg);color:var(--g);font-weight:800}#p31 .cl.pk{background:var(--inv);color:var(--invt);font-weight:800}#p31 .cl.no{background:none;color:#b9bac4;cursor:default}#p31 .cl.t{background:none;font-weight:800;color:var(--ink);cursor:pointer}#p31 .cl small{display:block;font-weight:600;font-size:11px;color:var(--mut)}
#p31 .ptc{padding:4px 0 4px;margin-left:-6px;margin-right:-6px;overflow:hidden}#p31 .ptc .tw{-webkit-overflow-scrolling:touch}#p31 table.pt{border-collapse:separate;border-spacing:0;width:max-content;min-width:100%}#p31 table.pt th,#p31 table.pt td{padding:7px 5px;font-size:13px;vertical-align:middle;border-bottom:1px solid var(--soft);white-space:nowrap}#p31 table.pt thead th{font-size:12px;color:var(--mut);font-weight:600}#p31 table.pt th.n{text-align:right;min-width:70px}#p31 table.pt tbody th{font-weight:600;text-align:left}
#p31 table.pt .q{position:sticky;left:0;z-index:1;background:var(--card);width:34px;min-width:34px;font-weight:800;padding-left:12px}#p31 table.pt .q small{font-weight:600;font-size:10px;color:var(--mut)}#p31 table.pt .it{position:sticky;left:34px;z-index:1;background:var(--card);max-width:35vw;overflow:hidden;text-overflow:ellipsis;text-align:left;box-shadow:8px 0 8px -8px rgba(0,0,0,.22);cursor:pointer}#p31 table.pt .it.l0{left:0;padding-left:12px}#p31 table.pt .it.o{white-space:normal}
#p31 table.pt td.n{text-align:right;cursor:pointer;font-variant-numeric:tabular-nums}#p31 table.pt td.b{background:var(--gbg);color:var(--g);font-weight:800}#p31 table.pt td.no{color:var(--mut);cursor:default}#p31 table.pt .was{font-size:11px;font-weight:700}#p31 table.pt tfoot td,#p31 table.pt tfoot th{font-weight:800;border-bottom:0;border-top:2px solid var(--ink)}
@media(min-width:900px){#p31 .ptc{margin-left:0;margin-right:0}#p31 table.pt .it{max-width:none}#p31 table.pt th,#p31 table.pt td{font-size:13.5px;padding:9px 10px}#p31 table.pt th.n{min-width:120px}}
#p31 .sw{display:flex;background:var(--soft);border-radius:12px;padding:3px;margin-bottom:10px}#p31.dk .sw{background:#1c1c1e}#p31 .sw button{flex:1;border:0;background:none;font:inherit;font-weight:700;font-size:13.5px;padding:9px 0;border-radius:10px;color:var(--mut);cursor:pointer}#p31 .sw button.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.12)}#p31.dk .sw button.on{background:#3a3a3c}
#p31 .fold{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 4px;border-top:1px solid var(--bd);font-size:15px;cursor:pointer}#p31 .fold b{font-weight:600}#p31 .fold span{color:var(--mut);font-size:13.5px}#p31 .fold+.c{margin-top:2px}
#p31 table.pt td.pk span{display:inline-block;border:1.5px solid var(--ink);border-radius:7px;padding:1px 4px;margin:-3px -5px -3px 0;font-weight:800}#p31 table.pt td.b.pk span{border-color:var(--g)}#p31 table.pt tfoot td,#p31 table.pt tfoot th{font-weight:800;border-bottom:0;border-top:2px solid var(--ink);font-size:13.5px}#p31 table.pt .was{font-size:11.5px;font-weight:700;margin-top:2px}
#p31 .li3{display:flex;align-items:center;gap:8px;padding:4px 0;border-top:1px solid var(--soft);font-size:13.5px;line-height:1.2;min-height:30px}#p31 .li3:first-of-type{border-top:0}#p31 .li3 .ck{width:18px;height:18px;margin:0}#p31 .q3{width:34px;flex:0 0 auto;font-weight:800}#p31 .q3 small{font-weight:600;font-size:10px;color:var(--mut)}#p31 .n3{flex:1;min-width:0;font-weight:500;cursor:pointer}#p31 .n3 small{display:block;font-size:11.5px;color:var(--mut)}#p31 .p3{text-align:right;white-space:nowrap;flex:0 0 auto}#p31 .p3 b{font-weight:700;font-size:13px}#p31 .p3 small{font-size:10.5px;color:var(--mut);margin-left:5px;display:inline-block;width:46px;text-align:left;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom}
#p31 .li2{display:flex;align-items:flex-start;gap:10px;padding:12px 0;border-top:1px solid var(--soft)}#p31 .li2.d .nm2 b{text-decoration:line-through;color:var(--mut)}#p31 .ck{width:24px;height:24px;margin:5px 0 0;accent-color:#e92c2b;flex:0 0 auto}#p31 .qi{width:52px;height:36px;border:1.5px solid var(--bd);border-radius:10px;background:var(--card);color:inherit;font:inherit;font-weight:800;text-align:center;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center}
#p31 .nm2{flex:1;min-width:0;padding-top:2px}#p31 .nm2 b{font-size:15px;font-weight:600}#p31 .nm2 small{display:block;font-size:12.5px;color:var(--mut);margin-top:2px}#p31 .ib{width:36px;height:36px;border-radius:10px;border:0;background:var(--soft);color:inherit;font-size:14px;cursor:pointer;flex:0 0 auto}
#p31 .bar{height:8px;border-radius:4px;background:var(--soft);margin:2px 0 6px;overflow:hidden}#p31 .bar i{display:block;height:8px;border-radius:4px;background:#e92c2b}#p31 .dt label.f select{margin-top:4px}
#p31 .key{display:flex;flex-wrap:wrap;gap:4px 14px;margin:10px 6px 0;font-size:12.5px;font-weight:600;color:var(--mut)}#p31 .key i{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-1px;margin-right:5px}
@media(min-width:900px){#p31 .it{display:flex;align-items:center;gap:10px}#p31 .nm{flex:1;margin:0}#p31 .it .cells,#p31 .chh{grid-template-columns:repeat(var(--n),130px)}#p31 .it .cells>span:first-child,#p31 .chh>span:first-child{display:none}#p31 .chh{justify-content:end}#p31 .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:22px;align-items:start}}
#p31 .ot,#p31 .me{max-width:82%;padding:10px 13px;font-size:14.5px;margin-top:8px;border-radius:18px;background:var(--card);border-bottom-left-radius:5px;width:fit-content}#p31 .me{background:var(--inv);color:var(--invt);margin-left:auto;border-radius:18px;border-bottom-right-radius:5px}#p31 .ot small,#p31 .me small{display:block;font-size:11.5px;opacity:.65;margin-top:3px}
#p31 .wr{display:flex;gap:8px;margin-top:12px;align-items:flex-end}#p31 .wr textarea{flex:1;font:inherit;font-size:15px;border:0;border-radius:22px;padding:12px 16px;background:var(--card);color:inherit;resize:none;min-height:46px}#p31 .wr button{width:46px;height:46px;border-radius:50%;border:0;background:#e92c2b;color:#fff;font-size:18px;font-weight:800;flex:0 0 auto;cursor:pointer}
#p31 .kv{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:14.5px;padding:10px 0;border-top:1px solid var(--soft)}#p31 .kv:first-child{border:0}#p31 .kv b{font-weight:700}#p31 .mut{color:var(--mut)}#p31 .tg{font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:20px;white-space:nowrap;background:var(--soft)}#p31 .tg.g{background:var(--gbg);color:var(--g)}#p31 .tg.a{background:var(--abg);color:var(--a)}#p31 .tg.r{background:#e92c2b;color:#fff}
#p31 .av{width:32px;height:32px;border-radius:10px;color:var(--invt);font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;flex:0 0 auto;background:var(--inv)}
#p31 .c{background:var(--card);border:1px solid var(--ol);border-radius:20px;padding:16px;min-width:0;margin-bottom:10px}#p31 .cols{display:flex;flex-wrap:wrap;gap:0 12px;align-items:flex-start}#p31 .cols>.c,#p31 .cols>.st{flex:1 1 320px}#p31 .st{display:flex;flex-direction:column;min-width:0}
#p31 h2{margin:0 0 8px;font-size:15px;font-weight:700;display:flex;justify-content:space-between;gap:10px;align-items:baseline}#p31 h2 small{font-weight:500;font-size:13px;color:var(--mut)}
#p31 .r{display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-top:1px solid var(--soft);cursor:pointer}#p31 .r:first-of-type{border-top:0}#p31 .r>div:first-child{min-width:0}#p31 .r b{font-weight:600;font-size:14.5px}#p31 .s{font-size:12.5px;color:var(--mut);margin-top:2px}#p31 .rt{text-align:right;font-weight:700;flex:0 0 auto}
#p31 .ch{display:inline-block;padding:3px 9px;border-radius:20px;font-size:11.5px;font-weight:700;white-space:nowrap;background:var(--soft)}#p31 .ch.g{background:var(--gbg);color:var(--g)}#p31 .ch.a{background:var(--abg);color:var(--a)}#p31 .ch.d{background:var(--rbg);color:var(--r)}
#p31 .k{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px}#p31 .k>div{flex:1 1 140px;background:var(--card);border-radius:18px;padding:13px}#p31 .k span{font-size:12px;color:var(--mut);font-weight:600}#p31 .k b{display:block;font-size:20px;margin-top:2px}
#p31 .bt{font:inherit;font-weight:700;padding:12px 16px;min-height:46px;border-radius:14px;border:1.5px solid var(--bd);background:var(--card);color:inherit;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}#p31 .bt.p{background:#e92c2b;border-color:#e92c2b;color:#fff}#p31 .bt.wd{width:100%}#p31 .bts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#p31 .tw{overflow-x:auto}#p31 table{width:100%;border-collapse:collapse}#p31 th,#p31 td{text-align:left;padding:9px 6px;border-bottom:1px solid var(--soft);font-size:13.5px;vertical-align:top}#p31 thead th{font-size:12px;color:var(--mut);font-weight:600}#p31 .n{text-align:right}#p31 td.b{background:var(--gbg);color:var(--g);font-weight:700}#p31 tfoot td,#p31 tfoot th{font-weight:800;border-bottom:0;border-top:2px solid var(--ink)}
#p31 input.i,#p31 select.i,#p31 textarea.i,#p31 .sr{font:inherit;width:100%;padding:11px 12px;min-height:46px;border:1.5px solid var(--bd);border-radius:12px;background:var(--card);color:inherit}#p31 td input.i{min-width:84px;text-align:right}#p31 label.f{display:block;font-size:12.5px;color:var(--mut);font-weight:600;margin-bottom:10px}
#p31 .hd .sr{background:#2e2f39;border:0;color:#fff;margin-top:16px;border-radius:14px}#p31 .hd .sr::placeholder{color:#b9bac4}
#p31 .note{border-radius:14px;padding:11px 13px;font-size:13.5px;font-weight:600;margin-top:10px;background:var(--soft)}#p31 .note.a{background:var(--abg);color:var(--a)}
#p31 .msg{border:1.5px solid var(--soft);border-radius:14px;padding:13px;font-size:14px;white-space:pre-wrap;line-height:1.45}#p31 .bk{display:none}
#p31 .tmb{font:inherit;font-size:13px;font-weight:700;margin-top:8px;width:100%;border:1.5px solid var(--bd);border-radius:10px;padding:8px 6px;background:var(--card);color:var(--ink);cursor:pointer}
#p31 .sx .shl{min-height:120px}
#p31 .sx .r.pk{align-items:center;padding:12px 4px}#p31 .sx .r.pk:first-child{border-top:0}
#p31 .rd{flex:0 0 auto;width:22px;height:22px;border-radius:50%;border:2px solid var(--bd);box-sizing:border-box}
#p31 .r.pk.on .rd{border:7px solid #e92c2b}
#p31 .sxl{font-size:12.5px;font-weight:600;color:var(--mut);margin:12px 2px 6px}
#p31 .sxi{margin-top:0;background:var(--card);color:var(--ink);border:1.5px solid var(--bd)}
#p31 .ckl{display:flex;align-items:center;gap:10px;min-height:44px;font-size:14px;font-weight:600;padding:0 2px}#p31 .ckl input{width:22px;height:22px;margin:0;accent-color:#e92c2b}
#p31 .chs{display:flex;flex-wrap:wrap;gap:8px}
#p31 .chs button{font:inherit;font-weight:700;font-size:14px;min-width:46px;min-height:40px;padding:8px 12px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--ink);cursor:pointer}
#p31 .chs button.on{background:var(--inv);color:var(--invt);border-color:var(--inv)}
#p31 .calh{display:flex;align-items:center;justify-content:space-between;margin:14px 0 8px}#p31 .calh b{font-size:15.5px}
#p31 .calh button{width:44px;height:40px;border-radius:12px;border:1.5px solid var(--bd);background:var(--card);color:var(--ink);font:inherit;font-size:20px;font-weight:700;cursor:pointer;line-height:1}
#p31 .calw,#p31 .calg{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
#p31 .calw span{font-size:11.5px;font-weight:600;color:var(--mut);padding:3px 0}
#p31 .calg button{height:40px;border-radius:11px;border:0;background:none;font:inherit;font-size:15px;font-weight:600;color:var(--ink);cursor:pointer}
#p31 .calg button.sat{color:var(--mut);font-weight:500}
#p31 .calg button.td{box-shadow:inset 0 0 0 2px #e92c2b}
#p31 .calg button.on{background:var(--inv);color:var(--invt)}
#p31 .calg button[disabled]{opacity:.28;cursor:default}
#p31 .swr{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 4px;margin-top:12px;border-top:1px solid var(--bd);cursor:pointer}
#p31 .swr b{font-size:14.5px;display:block}#p31 .swr small{font-size:12.5px;color:var(--mut)}
#p31 .tog{flex:0 0 auto;width:46px;height:28px;border-radius:14px;background:var(--bd);position:relative;transition:background .15s}
#p31 .tog:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:left .15s}
#p31 .tog.on{background:#e92c2b}#p31 .tog.on:after{left:21px}
#p31 .n3 small.od{color:var(--ink);font-weight:600;margin-top:2px}
#p31 .n3 small.od u{text-decoration:underline;text-decoration-color:var(--bd);text-underline-offset:3px;cursor:pointer;font-weight:600}
#p31 .n3 small.od u.lt{color:#e92c2b;text-decoration-color:#e92c2b}
#p31 .dl i.bo,#p31 .tg.bo{background:#e92c2b;color:#fff}
#p31 .tg.d{background:var(--rbg);color:var(--r)}#p31 .tg.q8{background:none;box-shadow:inset 0 0 0 1.5px var(--bd);color:var(--mut)}
#p31 .bt.dkb{background:var(--inv);border-color:var(--inv);color:var(--invt)}#p31 .bt.dkb span,#p31 .g6b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#p31 .g6b{margin-top:12px}
#p31 .g6{padding:14px 16px 16px}#p31 .g6h{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:8px}#p31 .g6h>div:first-child{min-width:0}#p31 .g6h b{font-size:16px;font-weight:700;display:block}#p31 .g6h small{font-size:12.5px;color:var(--mut);display:block}
#p31 .g6t{text-align:right;flex:0 0 auto}#p31 .g6t b{font-size:17px;font-weight:800;font-variant-numeric:tabular-nums}
#p31 .li4{display:flex;align-items:center;gap:9px;padding:7px 0;min-height:52px;border-top:1px solid var(--soft);font-size:14px;line-height:1.25}#p31 .li4.on{background:var(--rbg);margin:0 -8px;padding-left:8px;padding-right:8px;border-radius:12px;border-top-color:transparent}#p31 .li4.on+.li4{border-top-color:transparent}
#p31 .li4[onclick]{cursor:pointer}#p31 .q4{width:38px;flex:0 0 auto;font-weight:800;font-size:14px}#p31 .q4 small{font-weight:600;font-size:10.5px;color:var(--mut)}#p31 .n4{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}#p31 .n4[onclick]{cursor:pointer}#p31 .n4 small{display:block;font-size:12px;font-weight:500;color:var(--mut);margin-top:2px}#p31 .st4{margin-top:5px;line-height:1}
#p31 .p4{text-align:right;flex:0 0 auto;white-space:nowrap}#p31 .p4 b{font-weight:700;font-variant-numeric:tabular-nums}#p31 .p4 b.old{color:var(--a)}#p31 .p4 small{font-size:12px;color:var(--mut)}
#p31 .mv{font:inherit;font-size:13.5px;font-weight:700;color:#e92c2b;background:none;border:0;min-height:44px;padding:0 0 0 4px;white-space:nowrap;cursor:pointer;flex:0 0 auto}#p31.dk .mv,#p31.dk .sl7{color:#ff6b61}
#p31 .sl7{font:inherit;font-size:13.5px;font-weight:700;color:#e92c2b;background:none;border:0;min-height:44px;margin:-13px 0;padding:0 0 0 14px;white-space:nowrap;cursor:pointer}#p31 .hd7{display:flex;justify-content:space-between;align-items:center;margin:0 4px 10px;font-size:13px;color:var(--mut)}#p31 .hd7 .sl7{margin:-8px 0}
#p31 .cb{flex:0 0 auto;width:24px;height:24px;border-radius:50%;border:2px solid var(--bd);background:var(--card);position:relative}#p31 .cb.on{background:#e92c2b;border-color:#e92c2b}#p31 .cb.on:after{content:"";position:absolute;left:7px;top:3px;width:5px;height:10px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}
#p31 .ck7{justify-content:flex-start;gap:10px}#p31 .ck7 .q4{font-size:14px}
#p31 .bar7{position:sticky;bottom:10px;z-index:5;background:#212229;color:#fff;border-radius:22px;padding:16px;margin:4px 0 10px;box-shadow:0 10px 30px rgba(0,0,0,.28)}#p31.dk .bar7{background:#2e2f39}#p31 .bar7>b{display:block;font-size:16px;font-weight:800}#p31 .bar7>small{display:block;font-size:13px;color:#b9bac4;margin-top:1px}
#p31 .b7g{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}#p31 .b7{font:inherit;font-size:14px;font-weight:700;min-height:48px;padding:0 6px;border-radius:14px;border:0;background:#3b3c47;color:#fff;white-space:nowrap;cursor:pointer}#p31.dk .b7{background:#454652}#p31 .b7.fw{grid-column:1/-1}#p31 .b7.p{background:#e92c2b}#p31 .b7.o{background:none;box-shadow:inset 0 0 0 1.5px #5a5b68}
#p31 .lk7{font:inherit;font-size:13.5px;font-weight:700;color:var(--mut);background:none;border:0;min-height:44px;width:100%;margin-top:4px;cursor:pointer;flex:0 0 auto}
#p31 .q9{padding:4px 16px}#p31 .q9r{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--soft)}#p31 .q9r:first-child{border-top:0}#p31 .q9n{flex:1 1 150px;min-width:0;cursor:pointer}#p31 .q9n b{font-size:15.5px;font-weight:700;display:block}#p31 .q9n small{font-size:12.5px;color:var(--mut);display:block}
#p31 .q9b{display:flex;gap:8px;flex:0 0 auto}#p31 .q9b button{font:inherit;font-size:14px;font-weight:700;min-height:44px;padding:0 16px;border-radius:22px;border:0;background:var(--soft);color:var(--ink);white-space:nowrap;cursor:pointer}#p31 .q9b button.y{background:var(--gbg);color:var(--g)}
#p31 table.t9 td.e9{color:var(--mut)}`;
const TABS=[['home','Today'],['jobs','Jobs'],['prices','Prices'],['sups','Suppliers']];
const PARENT={req:'home',quote:'req',ask:'req',order:'orders',send:'order',invoice:'inv',item:'prices',sup:'sups',job:'jobs'};
const TOPOF=t=>{while(PARENT[t])t=PARENT[t];return t;};
PARENT.orders='home';PARENT.inv='home';   /* 12/27: Orders and Invoices are pages opened from Today and from a request; the X goes back */
const ch=(t,c)=>'<span class="ch '+(c||'')+'">'+esc(t)+'</span>';
const row=(a,s,r,rs,on)=>'<div class="r"'+(on?' onclick="'+on+'"':'')+'><div><b>'+a+'</b>'+(s?'<div class="s">'+s+'</div>':'')+'</div>'+(r||rs?'<div class="rt">'+(r||'')+(rs?'<div class="s">'+rs+'</div>':'')+'</div>':'')+'</div>';
const none=t=>'<div class="s" style="padding:6px 0">'+esc(t)+'</div>';
const go=(tab,extra)=>"P31.go('"+tab+"'"+(extra?","+extra:'')+")";
const sec=(t,s)=>'<div class="sec">'+t+'<span>'+(s==null?'':s)+'</span></div>';
const wn=(c,ic,t)=>'<div class="wn '+c+'"><i><u>'+ic+'</u></i><div>'+t+'</div></div>';
function ring(n,of,col,txt){const r=17,c=2*Math.PI*r;return '<svg width="46" height="46" viewBox="0 0 46 46" style="flex:0 0 auto"><circle cx="23" cy="23" r="'+r+'" fill="none" style="stroke:var(--soft)" stroke-width="6"/><circle cx="23" cy="23" r="'+r+'" fill="none" style="stroke:'+col+'" stroke-width="6" stroke-linecap="round" stroke-dasharray="'+(c*Math.min(1,n/of))+' '+c+'" transform="rotate(-90 23 23)"/><text x="50%" y="55%" text-anchor="middle" dominant-baseline="middle" font-size="12" font-weight="800" style="fill:var(--ink)">'+(txt||n+'/'+of)+'</text></svg>';}
function coil(p,txt,sub){const s=108,r=s/2-9,c=2*Math.PI*r;return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 '+s+' '+s+'" style="flex:0 0 auto"><circle cx="'+s/2+'" cy="'+s/2+'" r="'+r+'" fill="none" stroke="#3b3c47" stroke-width="12"/><circle cx="'+s/2+'" cy="'+s/2+'" r="'+r+'" fill="none" stroke="#e92c2b" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+(c*Math.max(0,Math.min(1,p)))+' '+c+'" transform="rotate(-90 '+s/2+' '+s/2+')"/><text x="50%" y="'+(sub?48:54)+'%" text-anchor="middle" dominant-baseline="middle" font-size="'+(String(txt).length>3?24:32)+'" font-weight="800" fill="#fff">'+txt+'</text>'+(sub?'<text x="50%" y="68%" text-anchor="middle" font-size="11" fill="#b9bac4">'+sub+'</text>':'')+'</svg>';}
function scroller(){try{let e=document.getElementById('p31h');e=e&&e.parentNode;while(e&&e!==document.body&&e!==document.documentElement){const st=getComputedStyle(e);if(/(auto|scroll)/.test(st.overflowY)&&e.scrollHeight>e.clientHeight+4)return e;e=e.parentNode;}}catch(e){}return document.scrollingElement||document.documentElement;}
function open(tab){if(!OK())return;const pg=document.getElementById('pg-mat');if(!pg)return;seed();let host=document.getElementById('p31h');if(!host||host.parentNode!==pg){if(host)host.remove();host=document.createElement('div');host.id='p31h';pg.insertBefore(host,pg.firstChild);}
  host.style.setProperty('display','block','important');css();pg.classList.add('p31in');SR=host.shadowRoot||host.attachShadow({mode:'open'});
  SR.innerHTML='<style>'+CSS+((window.P17||{}).doorCss||'')+'</style><div id="p31"><div class="hd">'+BULBBG+'<div class="w"><div class="top"><div class="wm" onclick="'+go('home')+'">'+BULB+'<div>Electrix <span>Purchasing</span></div></div><div style="display:flex;gap:10px;align-items:center"><button class="x mb" id="p31mb" aria-label="Messages" style="display:none" onclick="P31.chat()"><svg viewBox="0 0 24 24" width="19" height="19" style="display:block;margin:auto"><path d="M4 5.5h16v10.5H10l-4.5 3.6V16H4z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg><u id="p31mu"></u></button><button class="x" id="p31x" aria-label="Close" onclick="P31.x()">✕</button></div></div><nav id="p31n"></nav><div id="p31t"></div></div></div><div class="w"><main id="p31b"></main></div><div id="p31sh"></div><div id="p31pk"></div><div id="p31sx"></div></div>';SX=null;
  if(typeof tab==='string'&&tab){V={tab:tab==='back'?'home':tab};HIST=[];}SQ='';R();}
function close(){const h=document.getElementById('p31h');if(h)h.remove();const pg=document.getElementById('pg-mat');if(pg)pg.classList.remove('p31in');SR=null;}
function css(){if(document.getElementById('p31css'))return;const st=document.createElement('style');st.id='p31css';st.textContent='#pg-mat.p31in{padding:0!important}#pg-mat.p31in>*:not(#p31h){display:none!important}';document.head.appendChild(st);}
let HIST=[];
/* the X: one step up. On a main page there is nothing above it, so it is not shown. */
function xit(){if(!SR)return;if(HIST.length){V=HIST.pop();SQ='';R();return;}if(PARENT[V.tab]){V={tab:TOPOF(V.tab)};R();}}
function R(keep){const n=$('p31n');if(!n)return;const el=$('p31'),sc=scroller(),y=sc?sc.scrollTop:0;const top=TOPOF(V.tab);try{el.classList.toggle('dk',document.documentElement.dataset.theme==='dark');}catch(e){}const xb=$('p31x');if(xb)xb.style.display=PARENT[V.tab]||HIST.length?'':'none';el.classList.toggle('sub',!!(PARENT[V.tab]||HIST.length));
  n.innerHTML=TABS.map(t=>'<button class="'+(t[0]===top?'on':'')+'" onclick="'+go(t[0])+'">'+t[1]+'</button>').join('');n.style.display=PARENT[V.tab]?'none':'';
  let h='';try{h=({home:vHome,req:vReq,quote:vQuote,ask:vAsk,orders:vOrders,order:vOrder,send:vSend,inv:vInv,invoice:vInvoice,prices:vPrices,item:vItem,sups:vSups,sup:vSup,jobs:vJobs,job:vJob}[V.tab]||vHome)();}catch(e){console.warn('p31',e);h='<div class="c" style="margin-top:14px">Something went wrong on this screen. '+esc(e.message||e)+'</div>';}
  if(typeof h==='string')h={t:'',b:'<div style="height:14px"></div>'+h};const tp=$('p31t');if(tp.__h!==h.t){tp.innerHTML=h.t||'';tp.__h=h.t;}$('p31b').innerHTML=h.b||'';if(keep&&sc)sc.scrollTop=y;try{if(CHAT&&!(V.tab==='req'&&V.a===CHAT))CHAT='';chatBtn();chatDraw();}catch(e){}try{if(FORPK&&!(V.tab==='req'&&V.a===FORPK)){FORPK='';forDraw();}}catch(e){}}
function nav(tab,a,b){if(tab==='back'||tab==='reqs'||tab==='today')tab='home';if(!SR||!document.getElementById('p31h')){open();}if(!PARENT[tab])HIST=[];else if(V&&V.tab&&!(V.tab===tab&&V.a===a))HIST.push(V);if(HIST.length>12)HIST.shift();V={tab,a,b};SQ='';EDITK='';SX=null;R();try{sxDraw();}catch(e){}try{const h=document.getElementById('p31h'),sc=scroller();if(sc&&h){const top=h.getBoundingClientRect().top;if(top<0)sc.scrollTop+=top;}}catch(e){}}

const reqState=m=>{const os=ordersOf(m.id),qs=quotesOf(m.id),ar=reqArr(m);if(m.got||(ar.n&&ar.a===ar.n))return ['Arrived','g'];if(ar.a)return [ar.a+' of '+ar.n+' arrived','a'];if(os.length)return os.every(o=>o.st==='delivered')?['Arrived','g']:os.some(o=>o.st==='new')?['Order not sent','d']:['Ordered','g'];
  if(m.status==='delivered')return ['Arrived','g'];if(m.status==='ordered')return ['Ordered',''];return qs.length?[qs.length+' quote'+(qs.length>1?'s':''),'a']:['Asked','d'];};
const reqRow=m=>{const s=reqState(m),L=lines(m);return row(esc(siteName(m.site)||m.addr||'No job')+' · '+L.length+' line'+(L.length===1?'':'s'),esc(who(m.from))+' · '+day(m.ts)+' '+tm(m.ts)+(m.when?' · '+esc(m.when):'')+(m.note?' · "'+esc(String(m.note).slice(0,60))+'"':''),ch(s[0],s[1]),'',go('req',"'"+m.id+"'"));};
const openReqs=()=>reqs().filter(m=>!isQ(m)&&m.status!=='delivered'&&!m.got&&!ordersOf(m.id).some(o=>o.st!=='new'));
function invDiff(o){if(!o.inv)return null;let ord=num(o.fee),bil=num(o.inv.fee);(o.lines||[]).forEach(l=>{ord+=l.p*Q(l);bil+=(o.inv.lines&&o.inv.lines[l.k]>0?o.inv.lines[l.k]:l.p)*Q(l);});if(o.inv.total>0)bil=o.inv.total;if(!oPriced(o))return {ord:0,bil,over:0,np:1};return {ord,bil,over:bil-ord};}
function dup(m,l){const k=key(l),since=Date.now()-30*864e5;const o=A('po').find(o=>o.req!==m.id&&o.site&&o.site===m.site&&o.ts>since&&(o.lines||[]).some(x=>x.key===k));return o||null;}

/* ───── when it is needed, and the latest time to order ───── */
const D0=ts=>{const d=new Date(ts);d.setHours(0,0,0,0);return d;};
function needAt(m){if(m.needAt>0)return m.needAt;const w=String(m.when||'').toLowerCase(),d=D0(m.ts||Date.now());
  if(/^(now|asap|today)/.test(w)){d.setHours(17,0,0,0);return d.getTime();}
  if(/^tomorrow/.test(w)){d.setDate(d.getDate()+1);d.setHours(8,0,0,0);return d.getTime();}
  if(/^this week/.test(w)){d.setDate(d.getDate()+((5-d.getDay()+7)%7||7));d.setHours(8,0,0,0);return d.getTime();}
  return 0;}
function cutMin(s){const mm=String(s&&s.cut||'').match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);if(!mm)return 15*60;let h=+mm[1];const ap=(mm[3]||'').toLowerCase();if(ap==='pm'&&h<12)h+=12;if(ap==='am'&&h===12)h=0;if(!ap&&h<7)h+=12;return Math.min(23,h)*60+(+mm[2]||0);}
const leadOf=s=>s&&s.lead!==''&&s.lead!=null&&isFinite(+s.lead)?Math.max(0,+s.lead):1;
/* latest time to order = the supplier's cut-off, his delivery days before the day it is needed (same day when it was asked for today). The earliest of the suppliers decides. */
function orderBy(m,sups){const n=needAt(m);if(!n)return 0;const same=D0(n).getTime()===D0(m.ts||n).getTime();let best=0;
  (sups&&sups.length?sups:[null]).forEach(id=>{const s=id?SUP(id):null;const d=D0(n);d.setDate(d.getDate()-(same?0:leadOf(s)));if(d.getDay()===6)d.setDate(d.getDate()-1);const c=cutMin(s);d.setHours(Math.floor(c/60),c%60,0,0);let t=Math.min(d.getTime(),n);if(!best||t<best)best=t;});return best;}
function arriveBy(need,s){const d=D0(Date.now());const c=cutMin(s);const cut=new Date(d);cut.setHours(Math.floor(c/60),c%60,0,0);d.setDate(d.getDate()+leadOf(s)+(Date.now()>cut.getTime()?1:0));return d.getTime();}
const dayName=ts=>{const a=D0(Date.now()).getTime(),b=D0(ts).getTime(),n=Math.round((b-a)/864e5);return n===0?'today':n===1?'tomorrow':n===-1?'yesterday':n>1&&n<7?new Date(ts).toLocaleDateString('en-US',{weekday:'long'}):day(ts);};
const whenTxt=ts=>{const d=dayName(ts);return d==='today'||d==='tomorrow'||d==='yesterday'?tm(ts)+' '+d:d+' '+tm(ts);};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const leftTxt=ts=>{const x=ts-Date.now();if(x<=0)return 'late';const mn=Math.floor(x/6e4);if(mn<60)return mn+' min left';if(mn<24*60)return Math.floor(mn/60)+' h '+(mn%60)+' min left';return Math.floor(mn/1440)+' day'+(mn>=2880?'s':'')+' left';};
const hot=ts=>ts>0&&ts-Date.now()<6*36e5;

/* ───── the plan for one request: which supplier each item is ordered from ───── */
const pkDoc=(rid,make)=>{let d=A('pq').find(q=>q.id==='pk_'+rid);if(!d&&make){d={id:'pk_'+rid,req:rid,kind:'pick',pick:{},ask:{},ts:Date.now()};A('pq').push(d);}return d;};
function plan(m,C){C=C||compare(m);const base={},map={},W=C.way,Qs=s=>C.qs.find(x=>x.sup===s);
  C.L.forEach(l=>{let s=null;if(W){if(W.kind==='single')s=W.sup;else{const a=(W.add||[]).find(x=>x.k===l.k);s=a?a.sup:W.sup;}}
    if(!(s&&Qs(s)&&C.cell(Qs(s),l)))s=C.best[l.k]?C.best[l.k].sup:null;if(!s){const q=C.qs.find(x=>C.cell(x,l));s=q?q.sup:null;}base[l.k]=s;});
  const pd=pkDoc(m.id),pk=(pd&&pd.pick)||{};let changed=false;
  C.L.forEach(l=>{let s=base[l.k];const p=pk[l.k];if(p&&p!==s&&Qs(p)&&C.cell(Qs(p),l)){s=p;changed=true;}map[l.k]=s;});
  const sum=mp=>{const by={};let t=0;C.L.forEach(l=>{const s=mp[l.k];if(!s)return;const c=C.cell(Qs(s),l);const g=by[s]=by[s]||{sup:s,n:0,tot:0,items:[]};g.n++;g.tot+=c.tot;g.items.push(l);t+=c.tot;});
    Object.keys(by).forEach(s=>{const f=num((Qs(s)||{}).fee);by[s].tot+=f;t+=f;});return {by:Object.values(by).sort((a,b)=>b.tot-a.tot),tot:t};};
  const T=sum(map),B=sum(base);const one=C.single.filter(x=>x.all&&!x.ns).sort((a,b)=>a.tot-b.tot)[0]||null;
  return {map,base,by:T.by,tot:T.tot,baseTot:B.tot,changed,miss:C.L.filter(l=>!map[l.k]),one,ask:(pd&&pd.ask)||{}};}
function undraft(rid){const os=ordersOf(rid);if(os.some(o=>o.st!=='new'))return false;if(os.length){D.po=A('po').filter(o=>!(o.req===rid&&o.st==='new'));say('The unsent order was taken back');}return true;}
function pick(rid,k,sup){const m=reqs().find(x=>x.id===rid);if(!m)return;if(!undraft(rid)){say('Already ordered, so the prices are locked');return;}const P=plan(m),d=pkDoc(rid,true);if(P.base[k]===sup)delete d.pick[k];else d.pick[k]=sup;d.ts=Date.now();sv();R(true);}
function pickAll(rid,sup){const m=reqs().find(x=>x.id===rid);if(!m)return;if(!undraft(rid)){say('Already ordered, so the prices are locked');return;}const C=compare(m),q=C.qs.find(x=>x.sup===sup),d=pkDoc(rid,true);if(!q)return;C.L.forEach(l=>{if(C.cell(q,l))d.pick[l.k]=sup;});d.ts=Date.now();sv();R(true);}
function unpick(rid){const d=pkDoc(rid);if(d){d.pick={};d.ts=Date.now();sv();}R(true);}
function order(rid){const m=reqs().find(x=>x.id===rid);if(!m)return;if(isQ(m)){say('This is only a price. Tap "Order it now" first.');return;}const C=compare(m),P=plan(m,C),ids=[];
  P.by.forEach(g=>{const q=C.qs.find(x=>x.sup===g.sup);const o={id:uid('po'),no:ordNo(),req:m.id,site:m.site||'',sup:g.sup,ts:Date.now(),by:(ME()||{}).id,st:'new',need:needAt(m)||0,
    lines:g.items.map(l=>{const c=C.cell(q,l);return {k:l.k,key:key(l),t:l.t,q:l.q,u:l.u,p:c.p,tot:c.tot};}),fee:num(q&&q.fee),quote:q&&q.id,log:[{ts:Date.now(),by:(ME()||{}).id,txt:'Order made from the quote'}]};A('po').push(o);ids.push(o.id);});
  if(!ids.length){say('No prices to order from');return;}sv();nav('send',ids[0]);}
function setNeed(rid,v){const m=reqs().find(x=>x.id===rid);if(!m)return;const t=typeof v==='number'?v:(v?new Date(v).getTime():0);if(v&&!isFinite(t))return;m.needAt=t||0;
  {const early=t>0&&ymd(new Date(t))<ymd(new Date(m.ts||Date.now()));if(early)m.back=true;else if(m.back)m.back=false;}   /* needed on a day before the request was made = entered later: never shown as late */
  try{liTouch('mats',m);}catch(e){sv();}R(true);}
function setEta(id,v){const o=A('po').find(x=>x.id===id);if(!o)return;const t=typeof v==='number'?v:(v?new Date(v).getTime():0);o.eta=isFinite(t)?t:0;sv();etaToReq(o.req);R(true);}
/* the men cannot read the orders (prices), so the day it arrives is copied onto the request itself: only the time, nothing else */
function etaToReq(rid){if(!TOUCH_REQ||!rid)return;const m=reqs().find(x=>x.id===rid);if(!m)return;const es=ordersOf(rid).filter(o=>o.st!=='delivered'&&+o.eta>0).map(o=>+o.eta);const v=es.length?Math.min.apply(null,es):0;if((+m.etaAt||0)===v)return;m.etaAt=v;try{liTouch('mats',m);}catch(e){sv();}}
/* what to check before ordering */
function warns(m,C,P,B){const w=[],Qs=s=>C.qs.find(x=>x.sup===s);
  if(P.miss.length&&C.qs.length)w.push(['r','<b>No price for '+P.miss.length+' item'+(P.miss.length>1?'s':'')+'.</b> '+esc(P.miss.map(l=>l.t).join(', ').slice(0,120))]);
  C.L.forEach(l=>{const cs=C.qs.map(q=>({q,c:C.cell(q,l)})).filter(x=>x.c);if(cs.length>1){const lo=cs.reduce((a,b)=>a.c.tot<b.c.tot?a:b),hi=cs.reduce((a,b)=>a.c.tot>b.c.tot?a:b);
      if(lo.c.tot>=100&&hi.c.tot>lo.c.tot*1.6)w.push(['r','<b>Big gap on '+esc(l.t)+'.</b> '+esc(SUP(lo.q.sup).name)+' '+$m(lo.c.tot)+', '+esc(SUP(hi.q.sup).name)+' '+$m(hi.c.tot)+'. Check it is the same item.']);}
    const s=P.map[l.k],c=s&&C.cell(Qs(s),l);if(c&&c.ns)w.push(['a','<b>Not in stock.</b> '+esc(l.t)+' at '+esc(SUP(s).name)+'.']);
    if(c&&c.n)w.push(['a','<b>'+esc(SUP(s).name)+' wrote on '+esc(l.t)+':</b> '+esc(String(c.n).slice(0,140))]);
    const d=dup(m,l);if(d)w.push(['a','<b>Bought already?</b> '+esc(l.t)+' was ordered for this job on '+day(d.ts)+' from '+esc(SUP(d.sup).name)+'.']);});
  const n=needAt(m);if(n&&P.by.length&&!m.back){P.by.forEach(g=>{const s0=SUP(g.sup);if(D0(n).getTime()<=D0(Date.now()).getTime()&&(s0.lead===''||s0.lead==null))return;const a=arriveBy(n,s0);if(D0(a).getTime()>D0(n).getTime())w.push(['a','<b>'+esc(SUP(g.sup).name)+' may come late.</b> Ordered now it arrives '+dayName(a)+'. It is needed '+dayName(n)+'.']);});}
  return w;}

function askText(m,L){return 'Hi, please quote'+(RUSH(m)?' for delivery TODAY':'')+(siteName(m.site)?' to '+siteName(m.site):'')+':\n'+L.map(l=>l.q+' '+(l.u&&l.u!=='pc'?l.u+' ':'')+l.t).join('\n')+'\nPlease say what is in stock. Thank you, '+who((ME()||{}).id)+', Electrix USA';}
function vQuote(){const m=reqs().find(x=>x.id===V.a);if(!m)return none('This request is gone.');const s=SUP(V.b),q=A('pq').filter(x=>x.req===m.id&&x.sup===V.b).sort((a,b)=>b.ts-a.ts)[0]||{lines:{}},L=lines(m);
  return '<button class="bk" onclick="'+go('req',"'"+m.id+"'")+'">‹ '+esc(siteName(m.site)||'Request')+'</button><div class="c"><h2>Quote from '+esc(s.name)+' <small>price for ONE piece / foot</small></h2>'
   +'<div class="bts" style="margin:0 0 10px"><label class="bt">Read a quote: PDF, picture or screenshot<input type="file" accept="application/pdf,image/*" style="display:none" onchange="P31.read(this,\'q\')"></label><span class="s" id="p31ai" style="align-self:center">'+(q.file?'<button type="button" class="tg" style="border:0;font-family:inherit;cursor:pointer;color:inherit" onclick="P31.paper(\''+esc(q.file)+'\')">Open the paper</button>':'')+'</span></div>'
   +'<div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price each</th><th>Not in stock</th></tr></thead><tbody>'+L.map(l=>{const c=(q.lines||{})[l.k]||{};return '<tr><th>'+esc(l.t)+'</th><td class="n">'+l.q+' '+esc(l.u)+'</td><td><input class="i" inputmode="decimal" data-k="'+esc(l.k)+'" value="'+(c.p>0?c.p:'')+'" placeholder="0.00"></td><td><input type="checkbox" data-ns="'+esc(l.k)+'"'+(c.ns?' checked':'')+' style="width:22px;height:22px"></td></tr>';}).join('')+'</tbody></table></div>'
   +'<div class="cols" style="margin-top:12px"><label class="f">Delivery charge<input class="i" id="p31fee" inputmode="decimal" value="'+(q.fee||'')+'" placeholder="0.00"></label><label class="f">How it came<select class="i" id="p31via">'+Object.keys(VIA).map(v=>'<option value="'+v+'"'+((q.via||s.via)===v?' selected':'')+'>'+VIA[v]+'</option>').join('')+'</select></label>'
   +'<label class="f">Note<input class="i" id="p31note" value="'+esc(q.note||'')+'"></label></div><label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="p31today"'+(q.today?' checked':'')+' style="width:22px;height:22px"> Can deliver today</label>'
   +'<div class="bts"><button class="bt p" onclick="P31.saveQuote()">Save the quote</button>'+(q.id?'<button class="bt" onclick="P31.delQuote(\''+q.id+'\')">Remove</button>':'')+'</div></div>';}
function saveQuote(){const m=reqs().find(x=>x.id===V.a);if(!m)return;const ls={};let n=0;SR.querySelectorAll('#p31b input[data-k]').forEach(i=>{const p=num(i.value),ns=SR.querySelector('#p31b input[data-ns="'+i.dataset.k+'"]');if(p>0||ns&&ns.checked){ls[i.dataset.k]={p,ns:!!(ns&&ns.checked)};if(p>0)n++;}});
  if(!n){say('Type at least one price');return;}
  const old=A('pq').find(x=>x.req===m.id&&x.sup===V.b),q=old||{id:uid('pq'),req:m.id,sup:V.b};Object.assign(q,{lines:ls,items:lines(m).map(l=>({k:l.k,t:l.t,q:l.q,u:l.u,sid:l.sid})),fee:num($('p31fee').value),via:$('p31via').value,note:$('p31note').value.trim(),today:$('p31today').checked,ts:Date.now(),by:(ME()||{}).id});
  if(FILE.url){q.file=FILE.url;}FILE={};if(!old)A('pq').push(q);sv();say('Quote saved');nav('req',m.id);}
function delQuote(id){D.pq=A('pq').filter(q=>q.id!==id);sv();nav('req',V.a);}
function ordNo(){const d=new Date(),p=String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,'0');return p+'-'+String(A('po').filter(o=>String(o.no||'').indexOf(p)===0).length+1).padStart(3,'0');}
const oTot=o=>(o.lines||[]).reduce((s,l)=>s+l.p*Q(l),num(o.fee));
function ordText(o){const m=(D.mats||[]).find(x=>x.id===o.req)||{};return 'Order '+(o.no||'')+' — Electrix USA\nPlease deliver'+(m.needAt>0?' by '+dayName(m.needAt)+' '+tm(m.needAt):RUSH(m)?' TODAY':'')+(siteName(o.site)?' to '+((D.sites||[]).find(s=>s.id===o.site)||{}).name:'')+':\n'+(o.lines||[]).map(l=>l.q+' '+(l.u&&l.u!=='pc'?l.u+' ':'')+l.t+' — '+$m(l.p*Q(l))).join('\n')+(o.fee?'\nDelivery '+$m(o.fee):'')+'\nTotal '+$m(oTot(o))+' as quoted.\nThank you, '+who((ME()||{}).id);}
function sent(id,via,stay){const o=A('po').find(x=>x.id===id);if(!o)return;if(o.st==='new'){o.st='ordered';o.via=via;o.sentAt=Date.now();(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:'Ordered by '+VIA[via]});
    const m=(D.mats||[]).find(x=>x.id===o.req);if(TOUCH_REQ&&m&&m.status==='open'){m.status='ordered';m.st='ordered';m.stAt=Date.now();m.stBy=(ME()||{}).id;}if(m)markOrdered(m,(o.lines||[]).map(l=>l.k));sv();}
  const nx=ordersOf(o.req).find(x=>x.st==='new');setTimeout(()=>nav(nx?'send':'order',nx?nx.id:o.id),stay?0:600);}
function setSt(id,st){const o=A('po').find(x=>x.id===id);if(!o)return;o.st=st;(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:ST[st]});sv();etaToReq(o.req);R();}
function delOrder(id){const o0=A('po').find(o=>o.id===id);D.po=A('po').filter(o=>o.id!==id);sv();if(o0)etaToReq(o0.req);nav('orders');}
/* invoices */
function vInv(){const os=A('po').filter(o=>o.st!=='new').sort((a,b)=>b.ts-a.ts),w=os.filter(o=>!o.inv),h=os.filter(o=>o.inv);
  return '<div class="c"><h2>Invoices in <small>'+h.length+'</small></h2>'+(h.map(o=>{const d=invDiff(o);return row(esc(SUP(o.sup).name)+' '+esc(o.inv.no||''),'Order '+esc(o.no)+' · '+esc(siteName(o.site))+' · '+day(o.inv.ts),$m(d.bil),ch(d.over>0.005?(o.inv.ok?'Accepted':o.inv.credit?'Credit asked':$m(d.over)+' over'):d.np?'No order price':'Matches',d.over>0.005&&!o.inv.ok?'d':'g'),go('invoice',"'"+o.id+"'"));}).join('')||none('No invoices yet.'))+'</div>'
   +'<div class="c"><h2>Ordered, no invoice yet <small>'+w.length+'</small></h2>'+(w.map(o=>row(esc(SUP(o.sup).name)+' · '+esc(siteName(o.site)),'Order '+esc(o.no)+' · '+day(o.ts),oAmt(o),'Add invoice',go('invoice',"'"+o.id+"'"))).join('')||none('—'))+'</div>';}
function vInvoice(){const o=A('po').find(x=>x.id===V.a);if(!o)return none('This order is gone.');const iv=o.inv||{lines:{}},d=invDiff(o),B=book();const jump=(l,bp)=>{const x=B[keyO(l)];if(!x)return '';const ts=iv.ts||Date.now(),pr=x.e.filter(e=>e.sup===o.sup&&e.paid&&e.o!==o.id),n={p:bp,ts,c:''},p0=before(pr,n);const pc=p0?(bp-p0.p)/p0.p:0;return pc>=0.05?'<div class="s" style="color:var(--r);font-weight:600">▲ '+Math.round(pc*100)+'% · last time '+$m(p0.p)+', '+day(p0.ts)+'</div>':'';};
  return '<button class="bk" onclick="'+go('order',"'"+o.id+"'")+'">‹ Order '+esc(o.no)+'</button><div class="c"><h2>Invoice from '+esc(SUP(o.sup).name)+' <small>against order '+esc(o.no)+'</small></h2>'
   +'<div class="bts" style="margin:0 0 10px"><label class="bt">Read the invoice: PDF or picture<input type="file" accept="application/pdf,image/*" style="display:none" onchange="P31.read(this,\'i\')"></label><span class="s" id="p31ai" style="align-self:center">'+(iv.file?'<button type="button" class="tg" style="border:0;font-family:inherit;cursor:pointer;color:inherit" onclick="P31.paper(\''+esc(iv.file)+'\')">Open the paper</button>':'')+'</span></div>'
   +'<div class="cols"><label class="f">Invoice number<input class="i" id="p31ino" value="'+esc(iv.no||'')+'"></label><label class="f">Delivery charge billed<input class="i" id="p31fee" inputmode="decimal" value="'+(iv.fee||o.fee||'')+'"></label></div>'
   +'<div class="tw"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Ordered each</th><th class="n">Billed each</th><th class="n">Over</th></tr></thead><tbody>'+(o.lines||[]).map(l=>{const bp=iv.lines&&iv.lines[l.k]>0?iv.lines[l.k]:l.p,ov=(bp-l.p)*Q(l);return '<tr><th>'+esc(l.t)+jump(l,bp)+'</th><td class="n">'+l.q+'</td><td class="n">'+$m(l.p)+'</td><td><input class="i" inputmode="decimal" data-k="'+esc(l.k)+'" value="'+bp+'"></td><td class="n">'+(ov>0.005?ch($m(ov),'d'):ov<-0.005?ch($m(ov),'g'):'—')+'</td></tr>';}).join('')+'</tbody></table></div>'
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
const SRCH=ph=>'<input class="sr" id="p31q" placeholder="'+ph+'" oninput="P31.q(this.value)">';
const hitF=()=>{const w=norm(SQ).split(' ').filter(Boolean);return s=>{const n=norm(s);return w.every(x=>n.indexOf(x)>=0);};};
/* Prices: one chart of all the material — items down, suppliers across, the cheapest in green. Fills by itself from quotes, orders and invoices. */
/* 12/27 (Baruch: "why doesn't Menachem see the prices right away, what we have in the system"): what we already know about the items of a request, before anyone is asked.
   by supplier: the price for one, his newest. A line in feet against a coil / reel / stick is worked out by the foot; other unit mixes show the price for one and stay out of the total. */
const REEL={x_c742209c5576:'s_mvb56rq060j00',x_1022398b51a0:'s_mvb56rq012rg4',x_2e2e9653f70b:'s_mvb56rq0qw7pg'};   // a 250 ft Romex coil with no price of its own: a quarter of the 1,000 ft reel
function known(m,B){const L=lines(m),rows=[],cnt={},st=new Map((D.stock||[]).map(x=>[x.id,x])),fr=e=>Date.now()-e.ts<=60*864e5;
  L.forEach(l=>{const k=key(l);let x=B[k],div=1,rl=false;if(!x&&REEL[k]&&B[REEL[k]]){x=B[REEL[k]];div=4;rl=true;}const it=st.get(k)||{},[q,u,t]=QN(l),iu=it.unit||u||'pc';let ok=true;
    if(u&&u!==iu&&!(u==='each'&&iu==='pc')&&!(u==='roll'&&iu==='coil')&&!(u==='coil'&&iu==='roll')){const f=String(it.name||'').match(/(\d+)\s*ft (coil|roll|reel|stick)/);if(u==='ft'&&f)div*=+f[1];else ok=false;}
    const by=x?bySup(x).filter(e=>norm(SUP(e.sup).name)!=='garage'&&SUP(e.sup).name!=='?').map(e=>({sup:e.sup,p:e.p/div,ts:e.ts,fr:fr(e),tot:ok?e.p/div*q:0})):[];
    by.sort((a,b)=>(b.fr-a.fr)||a.p-b.p);by.forEach(e=>cnt[e.sup]=(cnt[e.sup]||0)+1);rows.push({l,q,u,t,k:x?x.k:k,by,ok,rl,best:by[0]||null});});
  const sups=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]),got=rows.filter(r=>r.best&&r.ok);
  return {rows,sups,n:rows.filter(r=>r.best).length,all:rows.length,tot:got.reduce((a,r)=>a+r.best.tot,0),old:got.filter(r=>!r.best.fr).length};}
function knownCard(m,K){const short=s=>esc(SUP(s).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,''));if(!K.n)return '';
  return sec('Prices we already have',K.n+' of '+K.all+' items')+'<div class="c">'+K.rows.map(r=>'<div class="r" style="display:block"'+(r.best?' onclick="'+goQ('item',r.k)+'"':'')+'><div style="display:flex;gap:10px"><b style="flex:1">'+esc(r.t)+'</b>'+(r.best&&r.ok?'<b>'+$m(r.best.tot)+'</b>':'')+'</div>'
    +(r.best?r.by.slice(0,4).map((e,i)=>'<div style="display:flex;gap:8px;margin-top:4px;font-size:13.5px;'+(i?'color:var(--mut)':'font-weight:600;color:'+(e.fr?'var(--g)':'var(--ink)'))+'"><span style="flex:1">'+short(e.sup)+'</span><span>'+$m(e.p)+(r.ok&&r.q!==1?' × '+r.q:'')+'</span><span style="min-width:74px;text-align:right;font-weight:500;color:'+(e.fr?'var(--mut)':'var(--a)')+'">'+(e.fr?day(e.ts):'old, '+day(e.ts))+'</span></div>').join('')
      +(r.by.length>4?'<div class="s">and '+(r.by.length-4)+' more</div>':'')+(r.rl?'<div class="s">worked out from the 1,000 ft reel</div>':'')+(r.ok?'':'<div class="s">the price is for '+(UN[(((D.stock||[]).find(x=>x.id===r.k))||{}).unit]||'one')+', not counted in the total</div>')
      :'<div class="s" style="margin-top:3px">No price yet</div>')+'</div>').join('')+'</div><div class="key">Our last prices, not a quote. Tap an item for its history.</div>';}
let PM='up';
const goQ=(t,k)=>"P31.go('"+t+"','"+esc(k).replace(/'/g,"\\'")+"')";
const UN={pc:'one',ft:'one foot',stick:'one 10 ft stick',coil:'one coil',roll:'one roll',reel:'one reel',box:'one box',pack:'one pack'};
function moveCard(M){if(!M.length)return '';const up=M.filter(x=>x.pct>0),dn=M.filter(x=>x.pct<0),all=V.a==='moves',L=(PM==='dn'?dn:up).sort((a,b)=>Math.abs(b.yr)-Math.abs(a.yr)||b.n.ts-a.n.ts);
  const tb=(k,t,n)=>'<button class="bt'+(PM===k?' p':'')+'" style="flex:1" onclick="P31.pm(\''+k+'\')">'+t+' · '+n+'</button>';
  return sec('Price changes','last 60 days, biggest money first')+'<div class="c"><div class="bts" style="margin:0 0 6px">'+tb('up','Went up',up.length)+tb('dn','Went down',dn.length)+'</div>'
    +(L.length?L.slice(0,all?200:5).map(x=>'<div class="r" style="display:block" onclick="'+goQ('item',x.k)+'"><b style="display:block">'+esc(x.name)+'</b><div style="display:flex;align-items:center;gap:8px;margin-top:3px"><span class="s" style="flex:1;margin:0">'+$m(x.o.p)+' → <b style="font-size:15px;color:var(--ink)">'+$m(x.n.p)+'</b></span>'+(Math.abs(x.yr)>=20?'<span class="s" style="margin:0;font-weight:600">about $'+Math.round(Math.abs(x.yr)).toLocaleString('en-US')+' a year</span>':'')+ch((x.pct>0?'+':'−')+Math.round(Math.abs(x.pct)*100)+'%',x.pct>0?'d':'g')+'</div><div class="s">'+esc(SUP(x.sup).name)+' · '+day(x.o.ts)+' → '+day(x.n.ts)+'</div></div>').join(''):none('Nothing here.'))
    +(L.length>5?'<div class="bts"><button class="bt" onclick="'+(all?go('prices'):goQ('prices','moves'))+'">'+(all?'Show less':'Show all '+L.length)+'</button></div>':'')+'</div>';}
let PS='';
function vPrices(){const hit=hitF(),B0=book();let B=Object.values(B0).sort((a,b)=>(b.sp||0)-(a.sp||0)||b.e[0].ts-a.e[0].ts);if(SQ)B=B.filter(x=>hit(x.name));
  const cnt={};B.forEach(x=>bySup(x).forEach(e=>cnt[e.sup]=(cnt[e.sup]||0)+1));/* 12/27 (Baruch: "you're missing companies"): every supplier with a price has a column; his own garage is not one. A chip shows one supplier's items and puts him first. */
  const all=Object.keys(cnt).filter(k=>SUP(k).name!=='?'&&norm(SUP(k).name)!=='garage').sort((a,b)=>cnt[b]-cnt[a]);const n2=B.filter(x=>new Set(x.e.filter(e=>all.indexOf(e.sup)>=0).map(e=>e.sup)).size>1).length;if(PS&&PS!=='2+'&&!cnt[PS])PS='';const sups=PS&&PS!=='2+'?[PS].concat(all.filter(k=>k!==PS)):all;
  if(PS==='2+')B=B.filter(x=>new Set(x.e.filter(e=>all.indexOf(e.sup)>=0).map(e=>e.sup)).size>1);else if(PS)B=B.filter(x=>x.e.some(e=>e.sup===PS));
  const short=s=>esc(SUP(s).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,''));
  let b=SQ?'':moveCard(moves(B0));if(!B.length)b+='<div class="c" style="margin-top:14px">'+none(SQ?'Nothing found.':'Empty for now. It fills by itself from every quote, order and invoice.')+'</div>';
  else{b+=sec('All prices',B.length+' items, most bought first')+'<div style="display:flex;gap:6px;overflow-x:auto;padding:2px 2px 10px;-webkit-overflow-scrolling:touch;scrollbar-width:none">'+['','2+'].concat(all).map(k=>'<button class="bt'+(PS===k?' p':'')+'" style="flex:0 0 auto;min-height:38px;padding:6px 12px;white-space:nowrap" onclick="P31.ps(\''+k+'\')">'+(k==='2+'?'2 or more prices · '+n2:k?short(k)+' · '+cnt[k]:'All companies · '+all.length)+'</button>').join('')+'</div>'+'<div class="c ptc"><div class="tw"><table class="pt" style="--n:'+sups.length+'"><thead><tr><th class="it l0">Item</th>'+sups.map(x=>'<th class="n">'+short(x)+'</th>').join('')+'</tr></thead><tbody>'
    +B.slice(0,200).map(x=>{const by=bySup(x).filter(e=>all.indexOf(e.sup)>=0),fr=e=>Date.now()-e.ts<=60*864e5,lo=by.length>1?by.slice().sort((a,c)=>a.p-c.p)[0]:null,old=Date.now()-x.e[0].ts>60*864e5;
      return '<tr style="cursor:pointer" onclick="'+goQ('item',x.k)+'"><th class="it l0" style="white-space:normal;overflow-wrap:anywhere;line-height:1.25">'+esc(x.name)+(lo?' <span class="was" style="color:var(--g);display:block;white-space:normal;overflow:visible">'+short(lo.sup)+' '+$m(lo.p)+(fr(lo)?'':', old')+'</span>':'')+'</th>'+sups.map(u=>{const e=by.find(y=>y.sup===u);return e?'<td class="n'+(lo&&lo.sup===u?' b':'')+'"'+(fr(e)||(lo&&lo.sup===u)?'':' style="color:var(--mut)"')+'>'+$m(e.p)+'</td>':'<td class="n no">—</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div></div>'
    +'<div class="key">Green is the lowest price. Gray is older than 60 days, ask again. Tap an item for its history. Slide the table sideways for every company.'+(B.length>200?' The first 200 are shown. Search to find any of the '+B.length+'.':'')+'</div>';}
  return {t:SRCH('Search an item'),b};}
const bySup=x=>{const m={};x.e.forEach(e=>{if(!m[e.sup]||(e.paid&&!m[e.sup].paid&&e.ts>=m[e.sup].ts-864e5))m[e.sup]=m[e.sup]&&m[e.sup].ts>e.ts&&!e.paid?m[e.sup]:e;});return Object.values(m);};
/* Idea 5: everything about one item — the garage count, the price at each company, the words people use for it, the last times it was ordered. Read-only. */
function vItem(){x2();const k=V.a,x=book()[k],st=(D.stock||[]).find(s=>s&&s.id===k);if(!x&&!st)return none('Nothing about this item yet.');
  const name=(st&&st.name)||x.name,u=(st&&st.unit)||(x&&x.u)||'',fr=e=>Date.now()-e.ts<=60*864e5,by=x?bySup(x).sort((a,b)=>(fr(b)-fr(a))||a.p-b.p):[],lo=by[0]||null,yr=new Date().getFullYear();
  const parts=[...new Set((x?x.e:[]).map(e=>e.c).filter(Boolean))].slice(0,3),mk=st&&!(st.model&&name.indexOf(st.model)>=0)?[st.brand,st.model].filter(Boolean).join(' '):'';
  const W=[];try{const Aw=D.aiwords;(Aw&&typeof Aw==='object'?(Array.isArray(Aw)?Aw:Object.keys(Aw).map(i=>Aw[i])):[]).forEach(r=>{if(!r||!r.w||typeof r.w!=='object')return;Object.keys(r.w).forEach(p=>{const w=r.w[p];if(w&&w.sid&&sidOf(w.sid)===k)W.push({p,by:r.id,n:+w.n||0,ts:+w.ts||0});});});}catch(e){}W.sort((a,b)=>b.n-a.n||b.ts-a.ts);
  const ord=[];A('po').forEach(o=>(o.lines||[]).forEach(l=>{if(keyO(l)===k)ord.push([o,l]);}));ord.sort((a,b)=>(b[0].ts||0)-(a[0].ts||0));
  const qy=ord.filter(z=>z[0].st!=='new'&&new Date(z[0].ts).getFullYear()===yr).reduce((a,z)=>a+num(z[1].q),0),UL=u&&u!=='pc'?' '+esc(u):'';
  const t='<h1>'+esc(name)+'</h1><div class="sub">'+[mk?esc(mk):'',parts.length?'part '+esc(parts.join(', ')):'',UN[u]?'price for '+UN[u]:''].filter(Boolean).join(' · ')+'</div>'
    +'<div class="jk">'+(st?'<div><b>'+(+st.qty||0)+UL+'</b><span>in the garage</span></div>':'')+'<div><b>'+(lo?$m(lo.p):'—')+'</b><span>'+(lo&&!fr(lo)?'lowest, old':'lowest price')+'</span></div>'
    +'<div><b>'+(x&&x.sp>0?'$'+Math.round(x.sp).toLocaleString('en-US'):qy?qy+UL:ord.length)+'</b><span>'+(x&&x.sp>0?'bought in '+yr:qy?'ordered in '+yr:'orders here')+'</span></div></div>';
  let b=sec('Price at each company',by.length?'latest':'')+'<div class="c">'+(by.map((e,i)=>{const old=!fr(e);return row(esc(SUP(e.sup).name),esc(e.src)+' · '+day(e.ts)+(e.c?' · part '+esc(e.c):''),'<span style="'+(i===0&&!old?'color:var(--g)':old?'color:var(--mut)':'')+'">'+$m(e.p)+'</span>',i===0&&!old&&by.length>1?'lowest':old?'<span style="color:var(--a);font-weight:600">old, ask again</span>':'');}).join('')||none('No price yet.'))+'</div>';
  if(st)b+=sec('Your words for it',W.length?pl(W.length,'word'):'')+'<div class="c">'+(W.length?'<div class="wd2">'+W.slice(0,24).map(w=>'<span>'+esc(w.p)+'<small>'+esc(who(w.by)||'')+'</small></span>').join('')+'</div>':none('No words saved for it yet. A word is saved when someone orders it by talking.'))+'</div>';
  b+=sec('Last times it was ordered',ord.length>10?'last 10 of '+ord.length:ord.length?pl(ord.length,'time'):'')+'<div class="c">'+(ord.slice(0,10).map(z=>{const o=z[0],l=z[1],p=(o.inv&&o.inv.lines&&o.inv.lines[l.k])||l.p;
      return row(esc(siteName(o.site)||'No job'),day(o.ts)+' · '+esc(SUP(o.sup).name)+(o.st==='new'?' · not sent yet':''),l.q+(l.u&&l.u!=='pc'?' '+esc(l.u):''),p>0?$m(p)+' each':'no price',go(o.st==='new'?'send':'order',"'"+o.id+"'"));}).join('')||none('Not ordered through Purchasing yet.'))+'</div>';
  if(x)b+=sec('Every price seen','newest first')+'<div class="c">'+x.e.slice(0,40).map(e=>row(day(e.ts)+' · '+esc(SUP(e.sup).name),esc(e.src)+(e.c?' · part '+esc(e.c):'')+(e.site?' · '+esc(siteName(e.site)):'')+(e.q?' · qty '+e.q:''),$m(e.p))).join('')+'</div>';
  return {t,b};}
/* suppliers */
function vSups(){return '<div class="c"><h2>Suppliers <small>'+SUPS().length+'</small></h2>'+SUPS().map(s=>{const os=A('po').filter(o=>o.sup===s.id);return row(esc(s.name),'Orders by '+VIA[s.via||'phone']+(s.rep?' · '+esc(s.rep):'')+(s.cut?' · order by '+esc(s.cut):''),os.length+' orders',$m(os.reduce((a,o)=>a+oTot(o),0)),go('sup',"'"+s.id+"'"));}).join('')+'<div class="bts"><button class="bt" onclick="'+go('sup',"'new'")+'">+ Add a supplier</button></div></div>';}
function vSup(){const s=V.a==='new'?{via:'email'}:SUP(V.a),f=(l,id,v)=>'<label class="f">'+l+'<input class="i" id="'+id+'" value="'+esc(v||'')+'"></label>';
  return '<button class="bk" onclick="'+go('sups')+'">‹ Suppliers</button><div class="c"><h2>'+esc(s.name||'New supplier')+'</h2><div class="cols"><div class="st">'+f('Name','ps_name',s.name)+'<label class="f">Takes orders by<select class="i" id="ps_via">'+Object.keys(VIA).map(v=>'<option value="'+v+'"'+(s.via===v?' selected':'')+'>'+VIA[v]+'</option>').join('')+'</select></label>'+f('Email for orders','ps_email',s.email)+f('Phone / WhatsApp number','ps_phone',s.phone)+'</div><div class="st">'+f('Who to ask for','ps_rep',s.rep)+f('Our account number','ps_acct',s.acct)+f('Cut-off: order by what time (like 3:00 PM)','ps_cut',s.cut)+f('Delivers how many days after the order (0 = same day, 1 = next day)','ps_lead',s.lead==null?'':s.lead)+f('Same-day delivery: how','ps_sameDay',s.sameDay)+f('Notes','ps_note',s.note)+'</div></div><div class="bts"><button class="bt p" onclick="P31.saveSup()">Save</button></div></div>'
   +(s.id?'<div class="c"><h2>Orders</h2>'+(A('po').filter(o=>o.sup===s.id).sort((a,b)=>b.ts-a.ts).slice(0,30).map(ordRow).join('')||none('None yet.'))+'</div>':'');}
function saveSup(){const g=id=>$(id).value.trim(),name=g('ps_name');if(!name){say('Type the name');return;}let s=V.a==='new'?null:A('psup').find(x=>x.id===V.a);if(!s){s={id:uid('ps'),ts:Date.now()};A('psup').push(s);}
  Object.assign(s,{name,via:$('ps_via').value,email:g('ps_email'),phone:g('ps_phone'),rep:g('ps_rep'),acct:g('ps_acct'),cut:g('ps_cut'),lead:g('ps_lead'),sameDay:g('ps_sameDay'),note:g('ps_note')});sv();say('Saved');nav('sups');}
/* jobs */
/* Idea 4: per job — the requests still to order, what is on the way, the open orders and the money of this year */
function jobSum(){const by={},yr=new Date().getFullYear(),rs=reqs(),g=k=>by[k]=by[k]||{k,open:[],way:[],oo:0,n:0,sp:0,all:0,last:0,lo:0,rq:{}},sg=new Map();
  rs.forEach(m=>{if(isQ(m))return;const s=stage(m);sg.set(m.id,s);if(s>=5)return;const x=g(m.site||'');(s>=3?x.way:x.open).push(m);x.last=Math.max(x.last,m.ts||0);});
  A('po').forEach(o=>{const x=g(o.site||''),d=o.inv?invDiff(o):null,t=d&&d.bil>0?d.bil:oTot(o);x.n++;x.all+=t;x.last=Math.max(x.last,o.ts||0);x.lo=Math.max(x.lo,o.ts||0);if(o.req)x.rq[o.req]=1;if(o.st!=='new'&&new Date(o.ts).getFullYear()===yr)x.sp+=t;
    if(o.st!=='delivered'&&(o.req?sg.has(o.req)&&sg.get(o.req)<5:true))x.oo++;});
  return by;}
function vJobs(){if(SQ)return vSearch();const yr=new Date().getFullYear(),act=x=>x.open.length+x.way.length+x.oo>0,ks=Object.values(jobSum()).sort((a,b)=>(act(b)-act(a))||b.last-a.last),on=ks.filter(act),off=ks.filter(x=>!act(x));
  const card=x=>{const bits=[x.open.length?x.open.length+' to order':'',x.way.length?x.way.length+' on the way':'',!x.open.length&&!x.way.length&&x.oo?pl(x.oo,'open order'):''].filter(Boolean);
    return '<div class="card" onclick="'+go('job',"'"+esc(x.k)+"'")+'"><div class="n"><b>'+esc(siteName(x.k)||'No job')+'</b><small'+(bits.length?' style="color:var(--ink);font-weight:600"':'')+'>'+(bits.join(' · ')||'Nothing open'+(x.lo?' · last order '+dayName(x.lo):''))+'</small>'+(bits.length&&x.n?'<small>'+pl(x.n,'order')+', last one '+dayName(x.lo)+'</small>':'')+'</div>'+(x.sp>0?'<div class="amt"><b>'+$m(x.sp)+'</b><small>in '+yr+'</small></div>':'')+'</div>';};
  return {t:SRCH('Search an item or a job: did we order it already?'),b:(on.length?sec('Open now',on.length)+'<div class="grid">'+on.map(card).join('')+'</div>':'')+(off.length?sec(on.length?'Other jobs':'Jobs with material','newest first')+'<div class="grid">'+off.map(card).join('')+'</div>':'')+(ks.length?'':'<div class="c" style="margin-top:14px">'+none('Fills as material is asked for and ordered here.')+'</div>')
    +wn('k','i','This shows what was ordered through Purchasing. Older buying stays in QuickBooks and the Reports page.')};}
const jobLine=(o,l,withJob)=>'<tr style="cursor:pointer" onclick="'+go('order',"'"+o.id+"'")+'"><td class="mut" style="white-space:nowrap">'+day(o.ts)+'</td><td style="font-weight:800;white-space:nowrap">'+l.q+' '+esc(l.u&&l.u!=='pc'?l.u:'')+'</td><td>'+(withJob?'<b>'+esc(siteName(o.site)||'No job')+'</b><br>':'')+'<b class="il" style="font-weight:600" onclick="event.stopPropagation();'+goQ('item',keyO(l))+'">'+esc(l.t)+'</b><br><span class="mut" style="font-size:12.5px">'+esc(SUP(o.sup).name)+', '+(o.st==='new'?'not sent yet':ST[o.st].toLowerCase())+'</span></td><td class="n" style="font-weight:700">'+(((o.inv&&o.inv.lines&&o.inv.lines[l.k])||l.p)>0?$m(((o.inv&&o.inv.lines&&o.inv.lines[l.k])||l.p)*Q(l)):'—')+'</td></tr>';
const jobTable=rows=>'<div class="c" style="padding:6px 12px"><table><thead><tr><th>Date</th><th>Qty</th><th>Item</th><th class="n">Paid</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
function vJob(){x2();const k=V.a,J=jobSum()[k]||{open:[],way:[],oo:0,sp:0},yr=new Date().getFullYear(),os=A('po').filter(o=>(o.site||'')===k).sort((a,b)=>b.ts-a.ts),hit=hitF();const all=[];os.forEach(o=>(o.lines||[]).forEach(l=>all.push([o,l])));const rows=SQ?all.filter(x=>hit(x[1].t+' '+SUP(x[0].sup).name)):all;
  const FK='J'+k,more=!!OPENS[FK+'all'],byo=!!OPENS[FK+'ord'],fk="'"+esc(FK)+"'",cards=a=>'<div class="grid">'+a.slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).map(reqCard).join('')+'</div>';
  return {t:'<h1>'+esc(siteName(k)||'No job')+'</h1><div class="sub">All the material of this job</div><div class="jk"><div><b>$'+Math.round(J.sp).toLocaleString('en-US')+'</b><span>spent in '+yr+'</span></div><div><b>'+J.open.length+'</b><span>to order</span></div><div><b>'+J.oo+'</b><span>open order'+(J.oo===1?'':'s')+'</span></div></div>'+SRCH('Search this job: did we order it already?'),
   b:(SQ?(rows.length?wn('g','✓','<b>Yes, already ordered.</b> '+esc(rows[0][1].t)+', '+rows[0][1].q+' '+esc(rows[0][1].u&&rows[0][1].u!=='pc'?rows[0][1].u:'')+', from '+esc(SUP(rows[0][0].sup).name)+' on '+day(rows[0][0].ts)+(rows.length>1?', and '+(rows.length-1)+' more.':'.')):wn('','?','<b>Not found for this job.</b> Nothing ordered here matches "'+esc(SQ)+'".'))
      :(J.open.length?sec('Open requests',J.open.length)+cards(J.open):'')+(J.way.length?sec('On the way',J.way.length)+cards(J.way):'')+(J.open.length||J.way.length?'':'<div class="c okc"><i>✓</i><div><b>Nothing open for this job</b><div class="s">No request waiting and nothing on the way.</div></div></div>'))
    +sec(SQ?'Found':'Everything ordered for this job',rows.length+' line'+(rows.length===1?'':'s'))+(rows.length?jobTable((SQ||more?rows:rows.slice(0,8)).map(x=>jobLine(x[0],x[1])).join('')):'')
    +(!SQ&&rows.length>8?'<div class="bts" style="margin-top:0"><button class="bt wd" onclick="P31.fold('+fk+',\'all\')">'+(more?'Show less':'Show all '+rows.length+' lines')+'</button></div>':'')
    +(SQ||!os.length?'':'<div class="fold" style="margin-top:18px" onclick="P31.fold('+fk+',\'ord\')"><b>By order</b><span>'+os.length+' '+(byo?'⌃':'›')+'</span></div>'+(byo?'<div class="c">'+os.map(o=>'<div class="kv" style="cursor:pointer" onclick="'+go('order',"'"+o.id+"'")+'"><span><b>'+esc(o.no||'')+'</b>, '+esc(SUP(o.sup).name)+', '+day(o.ts)+'</span><b style="white-space:nowrap">'+oAmt(o)+'</b></div>').join('')+'</div>':''))};}
function vSearch(){const hit=hitF();const it=[];A('po').slice().sort((a,b)=>b.ts-a.ts).forEach(o=>(o.lines||[]).forEach(l=>{if(hit(l.t+' '+siteName(o.site)+' '+SUP(o.sup).name+' '+(o.no||'')+' '+((o.inv||{}).no||'')))it.push([o,l]);}));
  const rq=reqs().filter(m=>!ordersOf(m.id).length&&hit(siteName(m.site)+' '+lines(m).map(l=>l.t).join(' '))).slice(0,10);
  return {t:SRCH('Search an item or a job: did we order it already?'),b:(it.length?wn('g','✓','<b>Ordered '+it.length+' time'+(it.length===1?'':'s')+'.</b> Last: '+esc(it[0][1].t)+' for '+esc(siteName(it[0][0].site)||'no job')+', '+day(it[0][0].ts)+', from '+esc(SUP(it[0][0].sup).name)+'.'):wn('','?','<b>Not ordered through Purchasing.</b> Nothing matches "'+esc(SQ)+'".'))
    +(it.length?sec('Found '+it.length+' time'+(it.length===1?'':'s'),'"'+esc(SQ)+'"')+jobTable(it.slice(0,60).map(x=>jobLine(x[0],x[1],true)).join('')):'')
    +(rq.length?sec('Asked for, not ordered yet',rq.length)+'<div class="grid">'+rq.map(reqCard).join('')+'</div>':'')};}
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

const READ={},TRIED={};let SR2=null;
async function readPapers(m,force){try{const have=new Set(papersOf(m.id).map(q=>q.fileId));const todo=(Array.isArray(m.pdfs)?m.pdfs:[]).filter(p=>p&&p.id&&p.u&&!have.has(p.id)&&(force||!TRIED[m.id+p.id]));
  if(!todo.length||READ[m.id]==='busy'||!window.EX_REAL)return;READ[m.id]='busy';todo.forEach(p=>TRIED[m.id+p.id]=1);R(true);
  const C=window.EX_CFG||{};const ses=window.EX_sb?(await EX_sb.auth.getSession()).data.session:null;
  const r=await fetch(String(C.url||'').replace(/\/$/,'')+'/functions/v1/quotes',{method:'POST',headers:Object.assign({'Content-Type':'application/json',apikey:C.anonKey},ses?{Authorization:'Bearer '+ses.access_token}:{}),body:JSON.stringify({req:m.id,write:true,only:todo.map(p=>p.id)})});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'could not read');
  (j.rows||[]).forEach(x=>{if(x.coll!=='pq'&&x.coll!=='psup')return;const a=A(x.coll),k=a.findIndex(y=>y.id===x.id);if(k>=0)a[k]=x.data;else a.push(x.data);});
  READ[m.id]='ok';}catch(e){READ[m.id]='err:'+(e.message||e);}R(true);}

/* ───── Requests: the first page ───── */
const stage=m=>{if(isQ(m))return m.qdone||quotesOf(m.id).length?2:1;const os=ordersOf(m.id).filter(o=>o.st!=='new');if(m.got||m.status==='delivered'||m.st==='completed'||(os.length&&os.every(o=>o.st==='delivered')&&!lines(m).some(l=>itOf(m,l.k)&&!lnDone(m,l.k))))return 5;if(os.some(o=>o.st==='way'))return 4;if(os.length||m.status==='ordered')return 3;return quotesOf(m.id).length?2:1;};
const GN=['Ready to order','Waiting for prices','Ordered','Done'],GC=['#e92c2b','#f0a31c','var(--ink)','#a3a4b0'];
const grpOf=s=>s>=5?3:s>=3?2:s===2?0:1;
const jobOf=m=>siteName(m.site)||String(m.addr||'').split(',')[0]||'No job picked';
let BKC=null,BKT=0;const bookC=()=>{if(!BKC||Date.now()-BKT>1500){BKC=book();BKT=Date.now();}return BKC;};   // one reading of the prices for the whole list
/* ───── 12/27 Baruch: "bring it together". Today (what needs you), one line of life per request, everything about one job, everything about one item.
   Only reads what is already there (D.mats, D.po, D.pq, D.stock, D.aiwords): no new field is written by any of it. ───── */
const X2=`#p31 .lf{flex:1 0 100%;display:flex;gap:4px;padding-top:11px;border-top:1px solid var(--soft);font-size:11.5px;font-weight:600;color:#a3a4b0;line-height:1.2}#p31 .dl+.lf{border-top:0;padding-top:2px}
#p31 .lf span{flex:1 1 auto;min-width:0;position:relative;padding-top:13px;white-space:nowrap}#p31 .lf span:last-child{flex:0 0 auto}
#p31 .lf span:before{content:"";position:absolute;left:0;top:0;width:8px;height:8px;border-radius:50%;background:var(--bd);box-sizing:border-box}#p31 .lf span:after{content:"";position:absolute;left:12px;right:0;top:3px;height:2px;border-radius:1px;background:var(--soft)}#p31 .lf span:last-child:after{display:none}
#p31 .lf .ld{color:var(--ink)}#p31 .lf .ld:before{background:var(--inv)}#p31 .lf .ld:after{background:var(--bd)}#p31 .lf .lx{color:#e92c2b}#p31 .lf .lx:before{background:var(--card);border:2px solid #e92c2b}#p31 .lf .lp{color:var(--a)}#p31 .lf .lp:before{background:#f0a31c}#p31 .lf .lr{color:#e92c2b}#p31 .lf .lr:before{background:#e92c2b}
#p31 .hero.td{display:block;padding:16px 16px 15px}#p31 .hero.td p{margin:0 0 4px}#p31 .hero.td h3{font-size:30px}#p31 .hero.td .leg{margin-top:10px}
#p31 .lk{display:inline-block;padding:13px 2px;margin:-13px -2px;font-weight:600;color:var(--ink);cursor:pointer;white-space:nowrap}
#p31 .els{display:flex;align-items:center;gap:10px;margin:30px 4px 0;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}#p31 .els:after{content:"";flex:1;height:1px;background:var(--bd)}
#p31 .card.oq{cursor:default}#p31 .one{margin-top:14px}#p31 .one>b{font-size:17px;font-weight:700}#p31 .one .onr{display:flex;gap:8px;margin:12px 0 10px;align-items:center}#p31 .one .onr input{flex:1;min-width:0;border-radius:23px;padding-left:16px}#p31 .one .onr button{width:46px;height:46px;border-radius:50%;border:0;background:#e92c2b;color:#fff;font-size:19px;font-weight:800;flex:0 0 auto;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;font-family:inherit}#p31 .one .onr button.mic{background:var(--inv);color:var(--invt)}#p31 .cps{display:inline-flex;flex-wrap:wrap;gap:4px 6px;vertical-align:3px}#p31 .cps .pill{margin-left:0;vertical-align:0}#p31 .card .bts{flex:1 0 100%;margin-top:0}#p31 .card .bts .bt{flex:1;font-size:14.5px;white-space:nowrap}#p31 .card .bts .bt b{font-size:inherit}
#p31 .fold span{white-space:nowrap}#p31 .fold.qt{border-top:0;padding:0 4px;min-height:44px}#p31 .fold.qt b{font-weight:500;font-size:14px;color:var(--mut)}#p31 .grid{grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr))}#p31 .okc{display:flex;align-items:center;gap:12px;margin-top:14px}#p31 .okc i{font-style:normal;width:30px;height:30px;border-radius:50%;background:var(--gbg);color:var(--g);display:flex;align-items:center;justify-content:center;font-weight:800;flex:0 0 auto}
#p31 .jk{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}#p31 .jk div{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:11px 4px 10px;text-align:center;min-width:0}#p31 .jk b{display:block;font-size:19px;font-weight:800;letter-spacing:-.01em;white-space:nowrap;line-height:1.15}#p31 .jk span{display:block;font-size:12px;color:#b9bac4;margin-top:2px;line-height:1.2}
@media(max-width:350px){#p31 .jk b{font-size:17px}#p31 .jk span{font-size:11.5px}#p31 .hero.td h3{font-size:27px}}
#p31 .tl{position:relative;padding:0 0 16px 32px}#p31 .tl:last-child{padding-bottom:0}#p31 .tl:before{content:"";position:absolute;left:0;top:0;width:20px;height:20px;border-radius:50%;background:var(--soft);box-sizing:border-box;font-size:11px;font-weight:800;line-height:20px;text-align:center}
#p31 .tl:after{content:"";position:absolute;left:9px;top:24px;bottom:4px;width:2px;border-radius:1px;background:var(--soft)}#p31 .tl:last-child:after{display:none}
#p31 .tl.ld:before{content:"✓";background:var(--inv);color:var(--invt)}#p31 .tl.lx:before{background:var(--card);border:2.5px solid #e92c2b}#p31 .tl.lp:before{background:#f0a31c}#p31 .tl.lr:before{content:"!";background:#e92c2b;color:#fff}
#p31 .tl>b{display:block;font-size:14.5px;font-weight:700;line-height:20px}#p31 .tl>.s{margin-top:1px}#p31 .tl.lw>b{color:var(--mut)}
#p31 .tr{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:46px;padding:7px 0;border-top:1px solid var(--soft);cursor:pointer;margin-top:8px}#p31 .tr+.tr{margin-top:0}#p31 .tr>div:first-child{min-width:0}#p31 .tr b{font-size:14.5px;font-weight:600}#p31 .tr .s{margin-top:1px}#p31 .tr .rt{white-space:nowrap}
#p31 .wd2{display:flex;flex-wrap:wrap;gap:8px}#p31 .wd2 span{display:inline-flex;align-items:baseline;gap:6px;padding:7px 12px;border-radius:20px;background:var(--soft);font-size:14px;font-weight:700}#p31 .wd2 small{font-size:12px;font-weight:500;color:var(--mut)}
#p31 .il{text-decoration:underline;text-decoration-color:var(--bd);text-underline-offset:3px;cursor:pointer}`;
function x2(){try{if(SR&&!SR.getElementById('p31x2')){const s=document.createElement('style');s.id='p31x2';s.textContent=X2;SR.appendChild(s);}}catch(e){}}
const OLDD=14;   /* a request nobody ordered for this many days stops being "late": it goes to the quiet "Old, still open" line */
const pl=(n,w,ws)=>n+' '+(n===1?w:(ws||w+'s'));
const obOf=m=>{const n=needAt(m);if(!n||m.back)return 0;const C=compare(m),P=C.qs.length?plan(m,C):null;return orderBy(m,P?P.by.map(x=>x.sup):null);};
/* where one request stands, in four steps: asked, ordered, arrived, invoice (0 = not yet, 1 = part of it, 2 = done) */
function life(m){const os=ordersOf(m.id),sent=os.filter(o=>o.st!=='new'),L=lines(m),nOrd=L.filter(l=>itOrd(m,l.k)).length,inv=sent.filter(o=>o.inv);
  const arr=m.got||m.status==='delivered'||m.st==='completed'||(sent.length&&sent.every(o=>o.st==='delivered'))?2:0;
  const ord=arr||m.status==='ordered'||(nOrd&&nOrd>=L.length)?2:(nOrd||sent.length?1:0);
  return {os,sent,L,nOrd,ord,arr,inv:sent.length&&inv.length===sent.length?2:inv.length?1:0,over:inv.some(o=>{const d=invDiff(o);return d&&d.over>0.005&&!o.inv.ok;})};}
function lifeDots(m){const F=life(m),nx=!F.ord?1:!F.arr?2:0;
  return '<div class="lf"><span class="ld">Asked</span><span class="'+(F.ord===2?'ld':F.ord?'lp':'lx')+'">'+(F.ord===1&&F.nOrd?'Ordered '+F.nOrd+'/'+F.L.length:'Ordered')+'</span><span class="'+(F.arr?'ld':nx===2?'lx':'')+'">Arrived</span><span class="'+(F.over?'lr':F.inv===2?'ld':F.inv?'lp':'')+'">'+(F.over?'Invoice over':'Invoice')+'</span></div>';}
/* Idea 2: one block on the request page, from asked to invoice. It only reads and links: every row opens its order or its invoice. */
function lifeSec(m){if(!m||isQ(m))return '';x2();const F=life(m),os=F.os.slice().sort((a,b)=>(a.ts||0)-(b.ts||0)),I=id=>"'"+id+"'",ex=expOf(m);
  const tr=(a,s,r,rs,on)=>'<div class="tr" onclick="'+on+'"><div><b>'+a+'</b>'+(s?'<div class="s">'+s+'</div>':'')+'</div><div class="rt">'+(r||'')+(rs?'<div class="s">'+rs+'</div>':'')+'</div></div>';
  const inO=k=>os.some(o=>(o.lines||[]).some(x=>x.k===k)),hand=F.L.filter(l=>{const i=itOf(m,l.k);return i&&+i.od>0&&!inO(l.k);}).length,rem=F.L.length-F.nOrd;
  let h='<div class="tl ld"><b>Asked</b><div class="s">'+esc(who(m.from)||'?')+' · '+cap(dayName(m.ts))+' '+tm(m.ts)+' · '+pl(F.L.length,'item')+'</div></div>';
  h+='<div class="tl '+(F.ord===2?'ld':F.ord?'lp':'lx')+'"><b>Ordered</b>'+(os.length||hand?'':'<div class="s">'+(m.status==='ordered'||F.arr?'Marked ordered, no order typed here':'Not ordered yet')+'</div>')
    +(hand?'<div class="s">'+pl(hand,'item')+' marked ordered by hand</div>':'')+(F.ord===1&&rem>0?'<div class="s" style="color:var(--a);font-weight:600">'+pl(rem,'item')+' still to order</div>':'')
    +os.map(o=>tr(esc(SUP(o.sup).name),(o.st==='new'?'Not sent yet':cap(dayName(o.sentAt||o.ts)))+' · order '+esc(o.no||'')+' · '+pl((o.lines||[]).length,'item'),oAmt(o),'',go(o.st==='new'?'send':'order',I(o.id)))).join('')+'</div>';
  const eta=F.sent.map(o=>o.st!=='delivered'&&+o.eta||0).filter(Boolean).sort((a,b)=>a-b)[0],np=(Array.isArray(m.arr)?m.arr:[]).length;
  h+='<div class="tl '+(F.arr?'ld':F.ord?'lx':'lw')+'"><b>Arrived</b><div class="s"'+(!F.arr&&(ex.over||(eta&&eta<Date.now()))?' style="color:var(--r);font-weight:600"':'')+'>'
    +(F.arr?(m.got?cap(dayName(m.got.at))+' '+tm(m.got.at)+' · '+esc(who(m.got.by)||'?')+(np?' · '+pl(np,'picture'):''):'Marked delivered'):!F.ord?'After it is ordered':ex.first?(ex.over?'Was expected ':'Expected ')+dY(ex.first)+(ex.bo?' · back ordered':''):eta?(eta<Date.now()?'Was expected ':'Expected ')+whenTxt(eta):ex.bo?'Back ordered, no day yet':'Not yet · no day set')+'</div></div>';
  h+='<div class="tl '+(F.over?'lr':F.inv===2?'ld':F.inv?'lp':'lw')+'"><b>Invoice</b>'+(F.sent.length?'':'<div class="s">Comes after the order</div>')
    +F.sent.map(o=>{if(!o.inv)return tr(esc(SUP(o.sup).name),'No invoice yet · order '+esc(o.no||''),'','Add ›',go('invoice',I(o.id)));const d=invDiff(o),ov=d&&d.over>0.005;
      return tr('Invoice '+esc(o.inv.no||'')+(o.inv.no?'':'(no number)'),esc(SUP(o.sup).name)+' · '+day(o.inv.ts),d?$m(d.bil):'',ov?'<span style="color:var(--r);font-weight:700">'+(o.inv.ok?'accepted, ':o.inv.credit?'credit asked, ':'')+$m(d.over)+' over</span>':d&&d.np?'no order price':'matches',go('invoice',I(o.id)));}).join('')+'</div>';
  return sec('From asked to invoice',F.arr?(F.inv===2?'all done':'arrived'):F.ord?'ordered':'not ordered yet')+'<div class="c">'+h+'</div>';}
/* Idea 3, the small part (office people only, on Today): one card to start an order. Typing and talking both go to the counter that is already there
   (the same conversation, the same draft card); "Pick from the list" opens the form that was always there. Nothing in p17.js is changed. */
let ONE='';const MIC1='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3.5"/></svg>';
function oneCard(){let can=false;try{can=!!P17.canCounter();}catch(e){}if(!can)return '';
  return '<div class="c one"><b>What do you need?</b><div class="s">Say it or type it, like at the supply house. You check it on one card before it is sent.</div><div class="onr"><input class="i" id="p31one" placeholder="Type it here" autocomplete="off" enterkeyhint="send" value="'+esc(ONE)+'" oninput="P31.one(\'t\',this.value)" onkeydown="if(event.key===\'Enter\')P31.one(\'go\')"><button class="mic" aria-label="Talk" onclick="P31.one(\'mic\')">'+MIC1+'</button><button aria-label="Send to the counter" onclick="P31.one(\'go\')">↑</button></div><button class="bt wd" onclick="P31.one(\'pick\')">Pick from the list</button></div>';}
function one(what,v){if(what==='t'){ONE=String(v||'');return;}if(what==='pick'){newReq();return;}
  try{const tx=ONE.trim();if(what==='go'&&!tx){const i=$('p31one');if(i)i.focus();say('Type what you need, or tap the microphone');return;}
    P17.counter();const pv=document.getElementById('p17'),i=document.getElementById('p17in'),tt=(document.getElementById('p17ttl')||{}).textContent||'';
    if(!pv||!i||pv.classList.contains('hid')||/Assistant|Asistente/.test(tt))return;   /* the counter did not open (the assistant is still answering): nothing is sent anywhere else */
    if(what==='go'){ONE='';const o=$('p31one');if(o)o.value='';i.value=tx;P17.go();}else P17.mic();}catch(e){console.warn('p31 one',e);}}
setTimeout(()=>{try{window.P31.one=one;}catch(e){}},0);
function reqCard(m){if(isQ(m))return quoteCard(m);x2();const s=stage(m),g=grpOf(s),L=lines(m),C=g<2?compare(m):null,P=C&&C.qs.length?plan(m,C):null,n=needAt(m),os=ordersOf(m.id);
  const ob=g<2&&n&&!m.back?orderBy(m,P?P.by.map(x=>x.sup):null):0,ex=g===2?expOf(m):null,np=(Array.isArray(m.pdfs)?m.pdfs:[]).length;
  let amt='',sub2='';if(g===0&&P){amt='<b>'+$m(P.tot)+'</b><br><span class="go">Order</span>';sub2=C.qs.length+' quote'+(C.qs.length>1?'s':'')+' read';}
  else if(g===1){amt='<small class="mut">'+(np?np+' paper'+(np>1?'s':'')+' to read':(k=>k&&k.tot>0?'about<br><b style="font-size:15px;color:var(--ink)">'+$m(k.tot)+'</b>'+(k.n<k.all?'<br>'+k.n+' of '+k.all+' items':''):'No prices yet')(known(m,bookC())))+'</small>';}
  else{const t=os.reduce((a,o)=>a+oTot(o),0);amt=t?'<b>'+$m(t)+'</b>':'';sub2=os.length?esc([...new Set(os.map(o=>SUP(o.sup).name))].join(', ')):(m.status==='ordered'?'marked ordered':'');}
  let dl='';if(ob)dl='<div class="dl"><i class="'+(hot(ob)?'h':'')+'">Order by '+whenTxt(ob)+'</i><span class="'+(hot(ob)?'h':'')+'">'+leftTxt(ob)+'</span></div>';
  else if(ex&&(ex.first||ex.bo))dl='<div class="dl"><i class="'+(ex.over?'h':'')+'">'+(ex.first?(ex.over?'Was expected ':'Expected ')+dY(ex.first):'Back ordered')+'</i>'+(ex.bo&&ex.first?'<i class="bo">Back ordered</i>':'')+'<span class="'+(ex.over?'h':'')+'">'+(ex.first?inTxt(ex.first):'no day yet')+'</span></div>';
  else if(g===2){const e=os.map(o=>o.eta||0).filter(Boolean).sort()[0];if(e)dl='<div class="dl"><i class="g">Arrives '+whenTxt(e)+'</i>'+(n?'<span>needed '+dayName(n)+'</span>':'')+'</div>';}
  const urgent=g<2&&RUSH(m)?'<span class="pill" style="background:#e92c2b;color:#fff">'+esc(m.when||'Now')+'</span>':'';
  return '<div class="card" onclick="'+go('req',"'"+m.id+"'")+'"><div class="n"><b>'+esc(jobOf(m))+'</b>'+urgent+(m.back?'<span class="pill" style="background:var(--soft);color:var(--mut)">Entered later</span>':'')+'<small>'+L.length+' item'+(L.length===1?'':'s')+' from '+esc(who(m.from)||'?')+(n&&g<3?' · at the job '+dayName(n)+(m.needAt?' '+tm(n):''):'')+(sub2?'<br>'+sub2:'')+'</small></div><div class="amt">'+amt+'</div>'+dl+lifeDots(m)+'</div>';}
/* Today: what needs you, soonest first. Then everything else, as the request list always was. */
function vHome(){x2();const now=Date.now(),sod=D0(now).getTime(),eod=sod+864e5,allR=reqs(),qts=allR.filter(isQ),all=allR.filter(m=>!isQ(m)),I=id=>"'"+id+"'",B=bookC();
  const st=new Map(all.map(m=>[m.id,stage(m)])),isOld=m=>now-(m.ts||now)>OLDD*864e5,open=all.filter(m=>st.get(m.id)<3),old=open.filter(isOld),fresh=open.filter(m=>!isOld(m)),ob=new Map(fresh.map(m=>[m.id,obOf(m)]));
  /* (a) to order today: the latest time to order is today or already passed, or it was asked "now" */
  const T1=fresh.filter(m=>{const t=ob.get(m.id);return t?t<eod:(RUSH(m)&&!m.back);}).sort((a,b)=>ob.get(a.id)-ob.get(b.id)),later=fresh.filter(m=>T1.indexOf(m)<0).sort((a,b)=>(ob.get(a.id)||9e15)-(ob.get(b.id)||9e15));
  /* (b) questions: a line the AI was not sure about, a new message, somebody waiting for a price */
  const unsure=m=>Object.keys(m).filter(k=>k.slice(0,3)==='li_'&&m[k]&&typeof m[k]==='object'&&!m[k].gone&&m[k].ai==='unsure').map(k=>String(m[k].t||''));
  const Qn=[];fresh.forEach(m=>{const u=unsure(m),nw=unread(m).nw;if(u.length||nw)Qn.push({m,u,nw});});
  all.forEach(m=>{const s=st.get(m.id);if(s<3||s>=5||now-(m.ts||0)>30*864e5)return;const nw=unread(m).nw;if(nw)Qn.push({m,u:[],nw});});
  qts.forEach(m=>{if(!m.qdone&&!isOld(m))Qn.push({m,u:[],nw:unread(m).nw,q:1});});
  /* (c) ordered, and the day it was expected has passed, or no day was given and it is old */
  const Ar=[],way=[];all.forEach(m=>{const s=st.get(m.id);if(s<3||s>=5)return;const os=ordersOf(m.id).filter(o=>o.st!=='new'&&o.st!=='delivered'),ex=expOf(m),eta=os.map(o=>+o.eta||0).filter(Boolean).sort((a,b)=>a-b)[0]||0;
    const t0=Math.min.apply(null,os.map(o=>+o.sentAt||+o.ts||0).concat([+m.stAt||0]).filter(Boolean).concat([9e15])),when=t0<9e15?t0:(m.ts||now),n=needAt(m),late=ex.over||(eta>0&&eta<now),stale=!ex.first&&!eta&&(now-when>3*864e5||(n>0&&n<sod));
    if(late||stale)Ar.push({m,os,ex,eta,when,late});else way.push(m);});
  Ar.sort((a,b)=>(b.late-a.late)||a.when-b.when);const eK=m=>{const e=expOf(m);return e.first||(e.bo?'9999':'9998');};way.sort((a,b)=>eK(a)<eK(b)?-1:eK(a)>eK(b)?1:(b.ts||0)-(a.ts||0));
  /* (d) invoices: billed more than ordered, or a price that jumped; and how many delivered orders have no invoice yet */
  const sentO=A('po').filter(o=>o.st!=='new'),Iv=[];const up=o=>{let mx=0;(o.lines||[]).forEach(l=>{const bp=o.inv.lines&&o.inv.lines[l.k]>0?o.inv.lines[l.k]:0,x=B[keyO(l)];if(!bp||!x)return;const p0=before(x.e.filter(e=>e.sup===o.sup&&e.paid&&e.o!==o.id),{p:bp,ts:o.inv.ts||now,c:''}),pc=p0?(bp-p0.p)/p0.p:0;if(pc>mx)mx=pc;});return mx>=0.05?mx:0;};
  sentO.forEach(o=>{if(!o.inv||o.inv.ok||o.inv.credit)return;const d=invDiff(o),u=up(o);if(d&&d.over>0.005)Iv.push({o,d,u,over:1});else if(u)Iv.push({o,d,u});});Iv.sort((a,b)=>(b.o.inv.ts||0)-(a.o.inv.ts||0));
  const noInv=sentO.filter(o=>!o.inv&&(o.st==='delivered'||(o.req&&st.get(o.req)>=5))).length;
  const done=all.filter(m=>st.get(m.id)>=5&&(m.ts||0)>=now-21*864e5).slice(0,8),things=T1.length+Qn.length+Ar.length+Iv.length;
  /* the top: one true sentence */
  const lateN=T1.filter(m=>ob.get(m.id)&&ob.get(m.id)<=now).length,nextT=T1.map(m=>ob.get(m.id)).filter(t=>t>now)[0]||0;
  const head=T1.length?(lateN?T1.length+' to order today':nextT?T1.length+' to order by '+tm(nextT):T1.length+' to order today'):Qn.length?pl(Qn.length,'question')+' for you':Ar.length?'Did '+pl(Ar.length,'order')+' arrive?':Iv.length?pl(Iv.length,'invoice')+' to look at':'Nothing to order today';
  const lg=(c,n,w)=>n?'<span><i style="background:'+c+'"></i>'+n+' '+w+'</span>':'';
  const t='<div class="hero td"><p>'+esc(who((ME()||{}).id)||'Today')+', '+(things?pl(things,'thing')+' need'+(things===1?'s':'')+' you':'nothing needs you right now')+'</p><h3>'+head+'</h3>'
    +(things?'<div class="leg">'+lg('#e92c2b',T1.length,'to order'+(lateN?', '+lateN+' late':''))+lg('#f0a31c',Qn.length,Qn.length===1?'question':'questions')+lg('#8a8b98',Ar.length,'did it arrive?')+lg('#5a5b68',Iv.length,Iv.length===1?'invoice':'invoices')+'</div>':'')+'</div>';
  const door=oneCard(),ask=door?'':'<button class="new" onclick="P31.newReq()">Request material</button>';
  const lk=(tx,tab)=>'<u class="lk" style="text-decoration:none" onclick="'+go(tab)+'">'+tx+' ›</u>',grid=a=>'<div class="grid">'+a.join('')+'</div>',chip=(tx,c)=>'<span class="pill" style="background:'+(c==='r'?'#e92c2b;color:#fff':c==='a'?'var(--abg);color:var(--a)':'var(--soft);color:var(--mut)')+'">'+tx+'</span>';
  const at=(title,chips,sub,on,extra)=>'<div class="card" onclick="'+on+'"><div class="n"><b>'+title+'</b>'+(chips?' <span class="cps">'+chips+'</span>':'')+'<small>'+sub+'</small></div>'+(extra||'')+'</div>';
  let b=door;
  if(T1.length)b+=sec('Order today',T1.length)+grid(T1.map(reqCard));
  if(Qn.length)b+=sec('Questions for you',Qn.length)+grid(Qn.map(x=>{const m=x.m,f=esc(who(m.from)||'?');
    return at(esc(jobOf(m)),(x.u.length?chip('Check','a'):'')+(x.q?chip('Wants a price','a'):'')+(x.nw?chip(pl(x.nw,'new message'),'r'):''),
      x.u.length?'Not sure about '+pl(x.u.length,'line')+': "'+esc(x.u[0].slice(0,70))+'"'+(x.u.length>1?' and '+(x.u.length-1)+' more':''):x.q?f+' asked for a price, '+pl(lines(m).length,'item')+' · '+agoT(m.ts||now):f+' · '+pl(lines(m).length,'item')+' · asked '+dayName(m.ts),go('req',I(m.id)));}));
  if(Ar.length)b+=sec('Did it arrive?',lk('All orders','orders'))+grid(Ar.slice(0,6).map(x=>{const m=x.m,one=x.os.length===1?x.os[0]:null,sn=[...new Set(x.os.map(o=>SUP(o.sup).name))].join(', '),d=x.ex.over?x.ex.first:'';
    return at(esc(jobOf(m)),'',(sn?esc(sn)+' · ':'')+pl(lines(m).length,'item')+' for '+esc(who(m.from)||'?'),one?go('order',I(one.id)):go('req',I(m.id)),
      '<div class="dl"><i class="'+(x.late?'h':'')+'">'+(d?'Was expected '+dY(d):x.eta&&x.eta<now?'Was expected '+dayName(x.eta):'No day was given')+'</i><span class="'+(x.late?'h':'')+'">'+(d?inTxt(d):'ordered '+(dayName(x.when)==='today'?'today':ago(x.when)+(/^\d/.test(ago(x.when))?' ago':'')))+'</span></div>');}))
    +(Ar.length>6?'<div class="key" style="margin:0 6px">and '+(Ar.length-6)+' more on the Orders page</div>':'');
  if(Iv.length||noInv)b+=sec('Invoices to look at',lk('All invoices','inv'))+grid(Iv.slice(0,6).map(x=>{const o=x.o;
    return at(esc(SUP(o.sup).name),(x.over?chip($m(x.d.over)+' over','r'):'')+(x.u?chip('Price up '+Math.round(x.u*100)+'%',x.over?'a':'r'):''),'Invoice '+esc(o.inv.no||'')+' · order '+esc(o.no||'')+' · '+esc(siteName(o.site)||'No job'),go('invoice',I(o.id)),'<div class="amt"><b>'+$m(x.d.bil)+'</b></div>');}))
    +(noInv?'<div class="fold qt" onclick="'+go('inv')+'"><b>'+pl(noInv,'delivered order')+(noInv===1?' has':' have')+' no invoice yet</b><span>›</span></div>':'');
  if(!things)b+='<div class="c okc"><i>✓</i><div><b>Nothing needs you right now</b><div class="s">New requests, questions and late orders show up here.</div></div></div>';
  /* everything else */
  const fold=(k,tx,hint,body,first)=>{const o=!!OPENS['home'+k];return '<div class="fold"'+(first?' style="margin-top:22px"':'')+' onclick="P31.fold(\'home\',\''+k+'\')"><b>'+tx+'</b><span>'+hint+' '+(o?'⌃':'›')+'</span></div>'+(o?body:'');};
  if(later.length||way.length)b+='<div class="els">Everything else</div>';
  if(later.length)b+=sec('To order later',later.length)+grid(later.map(reqCard));
  if(way.length)b+=sec('On the way',way.length)+grid(way.map(reqCard));
  const oldH=old.map(m=>CANC===m.id?'<div class="c"><b>Cancel the request for '+esc(jobOf(m))+'?</b><div class="s" style="margin:4px 0 0">It comes off the list for everyone'+(m.from&&m.from!==(ME()||{}).id?' and '+esc(who(m.from)||'the one who asked')+' is told':'')+'.</div><div class="bts"><button class="bt p" style="background:var(--r);border-color:var(--r)" onclick="P31.cancelReq('+I(m.id)+',1)">Yes, cancel it</button><button class="bt" onclick="P31.cancelReq(\'\')">Keep it</button></div></div>'
    :'<div class="card oq"><div class="n"><b>'+esc(jobOf(m))+'</b><small>'+pl(lines(m).length,'item')+' from '+esc(who(m.from)||'?')+' · asked '+day(m.ts)+', '+ago(m.ts)+' ago · never ordered</small></div><div class="bts"><button class="bt" onclick="'+go('req',I(m.id))+'">Open it</button><button class="bt" style="color:var(--r)" onclick="P31.cancelReq('+I(m.id)+')">Cancel it</button></div></div>').join('');
  let f='';const F=(k,tx,hint,body)=>{f+=fold(k,tx,hint,body,!f);};
  if(done.length)F('done','Done lately',done.length,grid(done.map(reqCard)));
  if(qts.length)F('q','Price only',qts.filter(m=>!m.qdone).length?qts.filter(m=>!m.qdone).length+' waiting':qts.length,grid(qts.map(quoteCard)));
  if(old.length)F('old','Old, still open',old.length,'<div class="key" style="margin:0 4px 10px">Asked more than '+OLDD+' days ago and never ordered. Not counted as late any more.</div>'+oldH);
  F('o','All orders',A('po').length,'');F('i','All invoices',sentO.filter(o=>o.inv).length,'');
  f=f.replace('onclick="P31.fold(\'home\',\'o\')"','onclick="'+go('orders')+'"').replace('onclick="P31.fold(\'home\',\'i\')"','onclick="'+go('inv')+'"');
  if(!all.length&&!qts.length)b+='<div class="c" style="margin-top:14px">'+none('No material requests yet.')+'</div>';
  return {t,b:b+f+'<div style="height:8px"></div>'+ask+'<div class="bts"><button class="bt wd" onclick="P31.gar()">Material from the garage</button></div>'};}

/* ───── one request ───── */
const QN=l=>{let q=l.q,u=l.u&&l.u!=='pc'?l.u:'',t=String(l.t||'');if(q===1&&!u){const a=t.match(/^(.*\S)\s*[×x]\s*(\d{1,4})$/i);if(a&&a[1].length>2){q=+a[2];t=a[1];}else{const b=t.match(/^(.*\S),\s*(\d{1,5})\s*(ft|feet|rolls?|pcs?|boxes|box)$/i);if(b){q=+b[2];u=b[3];t=b[1];}}}return [q,u,t];};
function steps(s){return '<div class="stp">'+['Asked','Priced','Ordered','On the way','Delivered'].map((t,i)=>'<div class="'+(i<s?'d':i===s?'n':'')+'"><i>'+(i<s?'✓':i+1)+'</i>'+(i===s&&i===2?'Order':t)+'</div>').join('')+'</div>';}
/* the price sheet: one row per item, the count in its own column, every supplier across; green = cheapest, boxed = where you order */
function chart(m,C,P,B,locked){const n=C.qs.length;if(!n)return '';const short=s=>esc(SUP(s).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,''));
  let h='<div class="c ptc"><div class="tw"><table class="pt" style="--n:'+n+'"><thead><tr><th class="q">Qty</th><th class="it">Item</th>'+C.qs.map(q=>'<th class="n">'+short(q.sup)+'</th>').join('')+'</tr></thead><tbody>';
  C.L.forEach(l=>{const pk=P.map[l.k],b=C.best[l.k],dq=QN(l);let was='';const c0=pk&&C.cell(C.qs.find(x=>x.sup===pk),l),lp=lastPaid(B,key(l));
    if(c0&&lp&&lp.src!=='Quote'&&lp.p>0&&Math.abs(c0.p-lp.p)/lp.p>0.005)was=' <span class="was" style="color:'+(c0.p>lp.p?'var(--r)':'var(--g)')+'">'+(c0.p>lp.p?'▲':'▼')+' was '+$m(lp.p)+'</span>';
    h+='<tr><td class="q">'+dq[0]+(dq[1]?'<small> '+esc(dq[1])+'</small>':'')+'</td><th class="it" onclick="this.classList.toggle(\'o\')">'+esc(dq[2])+was+'</th>'
     +C.qs.map(q=>{const c=C.cell(q,l);if(!c)return '<td class="n no">none</td>';return '<td class="n'+(b&&b.sup===q.sup?' b':'')+(pk===q.sup?' pk':'')+'"'+(locked?'':' onclick="P31.pick(\''+m.id+'\',\''+l.k+'\',\''+q.sup+'\')"')+'><span>'+$m(c.tot)+'</span>'+(c.ns?'<div class="s">no stock</div>':'')+'</td>';}).join('')+'</tr>';});
  h+='</tbody><tfoot><tr><td class="q"></td><th class="it">Total</th>'+C.single.map(x=>'<td class="n"'+(locked?'':' onclick="P31.pickAll(\''+m.id+'\',\''+x.sup+'\')"')+'>'+$m(x.tot)+(x.all?'':'<div class="s">'+x.n+' of '+C.L.length+'</div>')+'</td>').join('')+'</tr></tfoot></table></div></div>';
  return h+'<div class="key"><span><i style="background:var(--gbg)"></i>cheapest</span><span><i style="background:none;border:2px solid var(--ink)"></i>where you order</span></div>'+'<div class="key" style="margin-top:4px">Slide sideways to see every supplier.'+(locked?' The prices are locked because the order was sent.':' Tap a price to move that item to that supplier. Tap a total to take everything from him.')+'</div>';}
/* the list itself, with everything the request could always do: tick, count, ready so far, edit, remove, add */
let EDITK='',MISS=false;const VIEW={},OPENS={};
function listSec(m,C,P){const meU=ME();let its=null;try{its=liItems(m);}catch(e){}if(!Array.isArray(its))its=lines(m).map(l=>Object.assign({},m[l.k]||{},{k:l.k,t:l.t,q:l.q,u:l.u}));
  let ed=true,prep=true,pr=null,canPu=false,mgr=false,puL='Confirm pickup or delivery';try{ed=!!liCanEdit('mats',m,meU);}catch(e){}try{prep=!!mcPrep(m,meU);}catch(e){}try{pr=mcProg(m);}catch(e){}try{canPu=!!mcCanPu(meU);}catch(e){}try{mgr=!!mcIsMgr(meU);}catch(e){}try{puL=String(mcPuLabel(m)).replace(/^[^A-Za-z]+/,'');}catch(e){}
  const N=v=>{const x=parseFloat(v);return isFinite(x)?x:null;},A="'"+m.id+"'",units=(()=>{try{return MC_UNITS;}catch(e){return ['pc','ft','roll','box'];}})(),UL=u=>{try{return mcUnitL(u)||u||'';}catch(e){return u||'';}};
  const nd=its.filter(i=>i.done).length,tk=nd>0&&nd<its.length;
  const shown=MISS&&tk?its.filter(i=>!i.done):its;
  const Qs=sup=>C&&C.qs.find(x=>x.sup===sup),short=sup=>esc(SUP(sup).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,''));
  const rowH=i=>{const K="'"+String(i.k).replace(/'/g,"\\'")+"'",q=N(i.q),pq=N(i.pq)||0,pk=N(i.pk)||0;
    const od=itOrd(m,i.k),here=itHere(m,i),late=!!i.eta&&i.eta<TODAY(),EO='onclick="event.stopPropagation();P31.eta('+A+','+K+')"';
    const odH=od&&!here?'<small class="od">Ordered'+(i.eta?' · <u class="'+(late?'lt':'')+'" '+EO+'>'+(late?'was expected ':'expected ')+dY(i.eta)+'</u>':prep?' · <u '+EO+'>Add expected date</u>':'')+(i.bo?' <span class="tg bo">Back ordered</span>':'')+'</small>':'';
    const state=pk>0?(q!==null&&pk>=q?'<span class="tg g">Picked up</span>':'<span class="tg a">Picked up '+pk+' of '+q+'</span>'):i.done?(tk?'<span class="tg g">Ready</span>':''):pq>0?'<span class="tg a">'+pq+' of '+q+' ready</span>':'';
    if(EDITK===i.k&&ed)return '<div class="li2 e"><div style="flex:1"><input class="i" id="e_t" value="'+esc(i.t||'')+'" placeholder="Material"><div style="display:flex;gap:6px;margin-top:6px"><input class="i" id="e_q" inputmode="decimal" value="'+esc(i.q==null?'':i.q)+'" placeholder="Count" style="width:90px"><select class="i" id="e_u">'+units.map(u=>'<option value="'+u+'"'+((i.u||'pc')===u?' selected':'')+'>'+esc(UL(u))+'</option>').join('')+'</select></div><textarea class="i" id="e_d" rows="2" placeholder="Description (optional)" style="margin-top:6px">'+esc(i.desc||'')+'</textarea>'
      +(prep&&q!==null&&q>1&&!i.done?'<div class="s" style="margin-top:8px;display:flex;align-items:center;gap:6px">Ready so far <input class="qi" style="width:60px" inputmode="decimal" value="'+(pq||'')+'" placeholder="0" onchange="P31.act(\'pq\','+A+','+K+',this.value)"> of '+q+'</div>':'')
      +'<div class="bts" style="margin-top:8px"><button class="bt p" onclick="P31.act(\'edit\','+A+','+K+')">Save</button><button class="bt" onclick="P31.act(\'editx\','+A+')">Close</button>'+(prep?'<button class="bt" onclick="P31.act(\'tick\','+A+','+K+','+(i.done?'false':'true')+')">'+(i.done?'Not ready':'Mark ready')+'</button>':'')+(prep&&!od&&!isQ(m)?'<button class="bt" onclick="P31.ordered('+A+','+K+')">Mark ordered</button>':'')+(prep&&od&&!here?'<button class="bt" onclick="P31.eta('+A+','+K+')">Expected date</button>':'')+'<button class="bt" style="margin-left:auto" onclick="P31.act(\'rm\','+A+','+K+')">Remove</button></div></div></div>';
    const l=C&&C.L.find(x=>x.k===i.k),sp=l&&P&&P.map[l.k],c=sp&&C.cell(Qs(sp),l),dq=l?QN(l):[i.q==null?'':i.q,i.u&&i.u!=='pc'?i.u:'',i.t||''];
    return '<div class="li3">'+''
     +'<b class="q3">'+esc(dq[0])+(dq[1]?'<small> '+esc(UL(dq[1]))+'</small>':'')+'</b><div class="n3"'+(ed?' onclick="P31.act(\'editk\','+A+','+K+')"':'')+'>'+esc(dq[2])+(i.cu?' <span class="tg">custom</span>':'')+(state?' '+state:'')+(i.desc?'<small>'+esc(i.desc)+'</small>':'')+odH+(i.rck?'<small style="color:var(--r);font-weight:700">Changed after it was prepared. Please recheck.</small>':'')+'</div>'
     +(c?'<div class="p3"><b>'+$m(c.tot)+'</b><small>'+short(sp)+'</small></div>':'')+'</div>';};
  let hd=sec('The list',(pr&&nd?pr.d+' of '+pr.n+' ready':its.length+' item'+(its.length===1?'':'s'))+(ed?' · tap an item to change it':''));let h='<div class="c" style="padding-top:8px;padding-bottom:10px">'
    +(shown.map(rowH).join('')||none(its.length?'Everything is ready.':'No items yet.'))
    +(ed?'<div class="wr" style="margin-top:12px"><textarea id="p31new" class="i" rows="1" placeholder="Type materials, one per line, like 25x 3-way switches" style="border-radius:14px"></textarea><button aria-label="Add" onclick="P31.act(\'add\','+A+')">+</button></div>':'')
    +'<div class="bts">'+(ed?'<button class="bt" onclick="P31.act(\'pickm\','+A+')">Add from the material list</button><button class="bt" onclick="P31.act(\'custom\','+A+')">Add a custom item</button>':'')
    +(tk?'<button class="bt" onclick="P31.act(\'miss\','+A+')">'+(MISS?'Show all items':'Show missing only')+'</button>':'')
    +(canPu&&its.some(i=>(N(i.pk)||0)<(N(i.q)||1))?'<button class="bt" onclick="P31.act(\'pu\','+A+')">'+esc(puL)+'</button>':'')+(mgr?'<button class="bt" onclick="P31.act(\'man\','+A+')">Manage materials</button>':'')+'</div></div>';
  {const N6=list6(m,C,P,{its,ed,prep,rowH,UL,N,canPu,mgr,puL,tk});if(N6){hd=N6.hd;h=N6.h;}}   /* 12/27: by supplier, one word per item, pick many */
  /* details: job, sent to, where from, status */
  const opt=(cur,v,l)=>'<option value="'+esc(v)+'"'+(String(cur)===String(v)?' selected':'')+'>'+esc(l)+'</option>';
  let sites=[];try{sites=(typeof visSites==='function'?visSites():D.sites)||[];}catch(e){sites=D.sites||[];}
  const emps=(D.emps||[]).filter(e=>e&&!e.inactive&&e.id!==m.from).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
  let SRC={deliver:['','Store, deliver to the job'],pickup:['','Store, pick up at the store'],garage:['','From the garage']},STM={requested:['Requested'],reviewing:['Reviewing'],ordered:['Ordered'],preparing:['Preparing'],completed:['Completed']};try{SRC=MC_SRC;}catch(e){}try{STM=MC_ST;}catch(e){}
  let sv='deliver';try{sv=mcSrc(m);}catch(e){sv=m.src||'deliver';}
  const lst=h;h=sec('Details','')+'<div class="c dt">'+(ed?'<label class="f">Job<select class="i" onchange="P31.act(\'site\','+A+',this.value)">'+(m.site?'':opt('x','','Pick the job'))+sites.filter(s=>s&&s.id).map(s=>opt(m.site||'',s.id,s.name)).join('')+'</select></label>'
      +'<label class="f">Sent to<select class="i" onchange="P31.act(\'to\','+A+',this.value)">'+opt(m.to||'','','Material office')+emps.map(e=>opt(m.to||'',e.id,e.name)).join('')+'</select></label>'
      +'<label class="f">Where from<select class="i" onchange="P31.act(\'src\','+A+',this.value)">'+Object.keys(SRC).map(k=>opt(sv,k,String(SRC[k][1]).replace(' — ',', '))).join('')+'</select></label>':'')
    +(prep?'<label class="f" style="margin-bottom:0">Status the men see<select class="i" onchange="P31.act(\'stm\','+A+',this.value)">'+['requested','reviewing','ordered','preparing','completed'].map(x=>opt(m.stm||'requested',x,(STM[x]||[x])[0])).join('')+'</select></label>':'')+'</div>';
  return {head:hd,list:lst,details:h,n:nd?nd+' of '+its.length+' ready':its.length};}
function withDom(vals,fn){const box=document.createElement('div');box.style.display='none';Object.keys(vals).forEach(id=>{const e=document.createElement(id==='mceU'?'select':(id==='liNew'||id==='mceD')?'textarea':'input');e.id=id;if(id==='mceU'){const o=document.createElement('option');o.value=vals[id];o.textContent=vals[id];e.appendChild(o);e.value=vals[id];}else e.value=vals[id];box.appendChild(e);});
  try{const lb=document.getElementById('liBox');if(lb&&(typeof liCur==='undefined'||!liCur))lb.innerHTML='';}catch(e){}document.body.insertBefore(box,document.body.firstChild);try{fn();}finally{box.remove();}}
function act(what,rid,k,v){const m=reqs().find(x=>x.id===rid);if(!m)return;const val=id=>{const e=$(id);return e?e.value:'';};
  try{({tick:()=>mcTick('mats',rid,k,v),pq:()=>mcPq('mats',rid,k,v),qty:()=>liQty('mats',rid,k,v),rm:()=>liRemove('mats',rid,k),
    add:()=>{const t=val('p31new').trim();if(!t){say('Type an item first');return;}withDom({liNew:t},()=>liAddLines('mats',rid));},
    editk:()=>{EDITK=k;},editx:()=>{EDITK='';},edit:()=>{const t=val('e_t').trim();if(!t){say('Type the material name');return;}withDom({mceT:t,mceQ:val('e_q'),mceU:val('e_u')||'pc',mceD:val('e_d')},()=>mcEditSave('mats',rid,k));EDITK='';try{mcEditK=null;}catch(e){}},
    pickm:()=>mcListPick('mats',rid),custom:()=>mcListCustom('mats',rid),pu:()=>mcPickupOpen('mats',rid),man:()=>mcManOpen(),miss:()=>{MISS=!MISS;},
    site:()=>{if(k)mcSetSite('mats',rid,k);},to:()=>liSendTo('mats',rid,k),src:()=>mcSetSrc('mats',rid,k),stm:()=>mcSetStm('mats',rid,k),
    pdf:()=>P11.pdfPick(rid),pdfo:()=>P11.pdfOpen(rid,k),pdfrm:()=>P11.pdfRm(rid,k),
    hist:()=>{const host=document.getElementById('p31h');if(!host)return;let el=document.getElementById('liHist');if(!el||el.parentNode!==host){if(el)el.remove();el=document.createElement('div');el.id='liHist';el.setAttribute('slot','hist');host.appendChild(el);}el.innerHTML='';HISTON=rid;liHistory('mats',rid);}}[what]||(()=>{}))();}catch(e){console.warn('p31 act',what,e);say('That did not work: '+(e.message||e));}
  setTimeout(()=>R(true),0);}
let HISTON='';

/* messages: a button on top with a number, the conversation slides up from the bottom (12/14 Baruch: "messages 1") */
let CHAT='',CHATSIG='';
const seenAll=()=>{try{return JSON.parse(localStorage.getItem('p31seen')||'{}')||{};}catch(e){return {};}};
const seenKey=rid=>((ME()||{}).id||'')+'|'+rid;
function markSeen(rid){try{const o=seenAll();o[seenKey(rid)]=Date.now();localStorage.setItem('p31seen',JSON.stringify(o));}catch(e){}}
function unread(m){let cs=[];try{cs=liComments(m);}catch(e){}const meId=(ME()||{}).id,sn=+seenAll()[seenKey(m.id)]||0;return {all:cs.length,nw:cs.filter(c=>c.by!==meId&&(+c.ts||0)>sn).length};}
function chatBtn(){const b=$('p31mb'),u=$('p31mu');if(!b||!u)return;const m=V&&V.tab==='req'?reqs().find(x=>x.id===V.a):null;if(!m){b.style.display='none';if(CHAT){CHAT='';chatDraw();}return;}
  b.style.display='';const n=unread(m);u.textContent=n.nw||n.all||'';u.className=n.nw?'nw':'';u.style.display=n.nw||n.all?'':'none';}
function chatDraw(force){const el=$('p31sh');if(!el)return;const m=CHAT?reqs().find(x=>x.id===CHAT):null;if(!m){if(el.innerHTML)el.innerHTML='';CHATSIG='';PRICING='';return;}
  let cs=[];try{cs=liComments(m);}catch(e){}const sig=m.id+'|'+cs.length+'|'+((cs[cs.length-1]||{}).ts||0);if(!force&&sig===CHATSIG)return;CHATSIG=sig;
  const ta=$('p31m'),draft=ta?ta.value:'',meId=(ME()||{}).id,ppl=[...new Set([m.from,m.to].concat(cs.map(c=>c.by)).filter(Boolean))].map(id=>esc(String(who(id)).split(' ')[0])).join(', ');
  el.innerHTML='<div class="shbg" onclick="P31.chat()"></div><div class="sh" role="dialog" aria-label="Messages"><div class="gr" onclick="P31.chat()"></div><div class="shh"><div><b>'+esc(siteName(m.site)||m.addr||'Request')+'</b><small>'+(PRICING===m.id?'Write the price for '+esc(who(m.from)||'the person who asked')+'. Sending it marks the price ready.':'Messages on this request'+(ppl?' · '+ppl:''))+'</small></div><button class="x" aria-label="Close messages" onclick="P31.chat()">✕</button></div><div class="shl" id="p31ml">'
   +(cs.map(c=>(c.by===meId?'':'<div class="whoL">'+esc(who(c.by))+'</div>')+'<div class="'+(c.by===meId?'me':'ot')+'">'+esc(c.text||'')+'<small>'+(dayName(c.ts)==='today'?'':cap(dayName(c.ts))+' ')+tm(c.ts)+'</small></div>').join('')||'<div class="mut" style="font-size:14px;padding:18px 4px;text-align:center">No messages on this request yet.</div>')
   +'</div><div class="wr"><textarea id="p31m" rows="1" placeholder="Write a message"></textarea><button aria-label="Send" onclick="P31.say(\''+m.id+'\')">↑</button></div></div>';
  const t2=$('p31m');if(t2&&draft)t2.value=draft;const l=$('p31ml');if(l)l.scrollTop=l.scrollHeight;markSeen(m.id);chatBtn();}
function chatToggle(){if(CHAT){CHAT='';chatDraw();chatBtn();return;}if(!V||V.tab!=='req')return;CHAT=V.a;chatDraw(true);}
function msgs(m){let cs=[];try{cs=liComments(m);}catch(e){}const meId=(ME()||{}).id;
  return (cs.map(c=>'<div class="'+(c.by===meId?'me':'ot')+'">'+esc(c.text||'')+'<small>'+esc(who(c.by))+', '+(dayName(c.ts)==='today'?'':cap(dayName(c.ts))+' ')+tm(c.ts)+'</small></div>').join('')||'<div class="mut" style="font-size:13.5px;padding:0 4px">No messages on this request yet.</div>')
   +'<div class="wr"><textarea id="p31m" rows="1" placeholder="Write a message"></textarea><button aria-label="Send" onclick="P31.say(\''+m.id+'\')">↑</button></div>';}
function sayMsg(rid){const m=reqs().find(x=>x.id===rid),ta=$('p31m');if(!m||!ta||!ta.value.trim())return;m['lc_'+uid('c')]={by:(ME()||{}).id,ts:Date.now(),text:ta.value.trim()};ta.value='';
  const priced=PRICING===rid&&isQ(m);if(priced){m.qdone={by:(ME()||{}).id,at:Date.now()};PRICING='';}
  try{liTouch('mats',m);}catch(e){sv();}
  if(priced){/* no amount in the notification: it opens the request, where the message is */try{pushTo([m.from].concat(Array.isArray(m.collab)?m.collab:[]).filter(Boolean),()=>(t('The price is ready for')+' '+ajJob(m)+' — '+ajFull((ME()||{}).id)),'mat',{mat:m.id});}catch(e){console.warn('p31 price',e);}say('The price is marked ready','green');}
  R(true);chatDraw(true);}
/* 12/21 Baruch: "At the job" — who the material is for (m.collab, the same people the men's page uses), pictures of it at the job (m.arr), and "It's here" (m.got) */
const AJ_MAX=8,AJ_CAM='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>';
const ajTouch=m=>{try{liTouch('mats',m);}catch(e){sv();}};
const ajJob=m=>{const s=(D.sites||[]).find(x=>x&&x.id===m.site);return String((s&&s.name)||m.addr||jobOf(m));};
const ajFull=id=>{try{return String(nameOf(id)||'');}catch(e){return who(id);}};
function ajPeople(m){const meId=(ME()||{}).id,s=new Set();try{(D.emps||[]).forEach(e=>{if(matNotify(e))s.add(e.id);});}catch(e){}[m.from,m.to].concat(Array.isArray(m.collab)?m.collab:[]).forEach(id=>{if(id)s.add(id);});s.delete(meId);return [...s];}
function atJob(m){const col=(Array.isArray(m.collab)?m.collab:[]),arr=(Array.isArray(m.arr)?m.arr:[]),id=esc(m.id);
  const th=arr.length?'<div class="ajt">'+arr.map((p,i)=>'<span><img src="'+esc(p.d)+'" alt="" onclick="P31.arrView(\''+id+'\','+i+')"><button aria-label="Remove this picture" onclick="P31.arrRm(\''+id+'\','+i+')">✕</button></span>').join('')+'</div>':'';
  const inp='<input type="file" accept="image/*" capture="environment" multiple hidden onchange="P31.arrAdd(\''+id+'\',this)">';
  return '<div class="c aj" style="margin-top:12px"><h2>At the job</h2><div class="ajf"><small>For</small>'+col.map(x=>'<span class="ajc">'+esc(who(x)||'?')+'<button aria-label="Remove '+esc(who(x))+'" onclick="P31.forRm(\''+id+'\',\''+esc(x)+'\')">✕</button></span>').join('')+'<button class="ajc add" onclick="P31.forPick(\''+id+'\')">+ Add person</button></div>'
   +(m.got?'<div class="ajok"><i>✓</i><div><b>Arrived</b><small>'+cap(dayName(m.got.at))+' '+tm(m.got.at)+' · '+esc(who(m.got.by)||'?')+'</small></div></div>'+th+(arr.length<AJ_MAX?'<label class="bt ajp">Add another picture'+inp+'</label>':'')
     :th+(arr.length<AJ_MAX?'<label class="ajcam">'+AJ_CAM+'<span>'+(arr.length?'Add another picture':'Take a picture of the material')+'</span>'+inp+'</label>':'')+(reqArr(m).w?'<button class="bt p wd" onclick="P31.came(\''+id+'\')">What came?</button>':'<button class="bt p wd" onclick="P31.here(\''+id+'\')">It\'s here</button>'))+'</div>';}
function arrAdd(rid,inp){const m=reqs().find(x=>x.id===rid),u=ME();if(!m||!u)return;const have=(Array.isArray(m.arr)?m.arr:[]).length;let fs=Array.from(inp.files||[]).filter(f=>!f.type||/^image\//.test(f.type));if(!fs.length)return;
  if(have+fs.length>AJ_MAX){say('Up to '+AJ_MAX+' pictures');fs=fs.slice(0,Math.max(0,AJ_MAX-have));}const wasGot=!!m.got;let told=false;
  fs.forEach(f=>{try{shrink(f,d=>{if(!d)return;if(!Array.isArray(m.arr))m.arr=[];if(m.arr.length>=AJ_MAX)return;m.arr.push({d,by:u.id,ts:Date.now()});ajTouch(m);
    if(wasGot&&!told){told=true;try{pushTo(ajPeople(m),()=>(t('New picture of the material at')+' '+ajJob(m)+' — '+ajFull(u.id)),'mat',{mat:m.id});}catch(e){}}R(true);});}catch(e){console.warn('p31 arrAdd',e);}});try{inp.value='';}catch(e){}}
function arrRm(rid,i){const m=reqs().find(x=>x.id===rid);if(!m||!Array.isArray(m.arr)||!m.arr[i])return;m.arr.splice(i,1);ajTouch(m);R(true);}
function arrView(rid,i){const m=reqs().find(x=>x.id===rid);if(!m||!Array.isArray(m.arr)||!m.arr.length)return;try{viewPhotos(m.arr.map(p=>p.d),i||0);}catch(e){console.warn('p31 arrView',e);}}
function here(rid){const m=reqs().find(x=>x.id===rid),u=ME();if(!m||!u||m.got)return;m.got={by:u.id,at:Date.now()};/* only 'got', like the men's button: a status change would make the server send a second 'Status: Completed' message to the same people */ajTouch(m);const np=(Array.isArray(m.arr)?m.arr:[]).length;
  try{pushTo(ajPeople(m),()=>(t('Material arrived at')+' '+ajJob(m)+' — '+ajFull(u.id)+(np?' · '+np+' '+t(np===1?'picture':'pictures'):'')),'mat',{mat:m.id});}catch(e){console.warn('p31 here',e);}
  say('Marked as arrived.','green');R(true);}
let FORPK='',FORQ='';
function forRows(){const m=reqs().find(x=>x.id===FORPK);if(!m)return '';const meId=(ME()||{}).id,col=Array.isArray(m.collab)?m.collab:[],q=String(FORQ||'').toLowerCase().trim();
  const cn=e=>{const c=(D.crews||[]).find(c=>c&&c.id===e.crew);return c?String(c.name||''):'';};
  const sub=e=>e.role==='manager'?'Site manager':e.role==='owner'?'Owner':e.role==='office'?String(e.title||'Office'):[cn(e),e.lead?'Crew leader':''].filter(Boolean).join(' · ');
  return (D.emps||[]).filter(e=>e&&e.id&&e.name&&!e.inactive&&e.id!==meId&&e.id!==m.from&&col.indexOf(e.id)<0&&(!q||String(e.name).toLowerCase().indexOf(q)>=0)).sort((a,b)=>String(a.name).localeCompare(String(b.name)))
    .map(e=>'<div class="r" onclick="P31.forAdd(\''+esc(m.id)+'\',\''+esc(e.id)+'\')"><div><b>'+esc(e.name)+'</b>'+(sub(e)?'<div class="s">'+esc(sub(e))+'</div>':'')+'</div><div class="rt" style="color:#e92c2b">Add</div></div>').join('')||'<div class="mut" style="font-size:14px;padding:18px 4px;text-align:center">Nobody found.</div>';}
function forDraw(){const el=$('p31pk');if(!el)return;const m=FORPK?reqs().find(x=>x.id===FORPK):null;if(!m){el.innerHTML='';return;}
  el.innerHTML='<div class="shbg" onclick="P31.forPick()"></div><div class="sh" role="dialog" aria-label="Who is it for"><div class="gr" onclick="P31.forPick()"></div><div class="shh"><div><b>Who is it for</b><small>They see this request and are told when it arrives</small></div><button class="x" aria-label="Close" onclick="P31.forPick()">✕</button></div>'
   +'<input class="sr" type="search" placeholder="Search a name" autocomplete="off" oninput="P31.forQ(this.value)"><div class="shl" id="p31pl">'+forRows()+'</div></div>';}
function forPick(rid){FORQ='';FORPK=rid&&FORPK!==rid?rid:'';forDraw();}
function forAdd(rid,eid){const m=reqs().find(x=>x.id===rid),u=ME();if(!m||!u||!eid)return;if(!Array.isArray(m.collab))m.collab=[];if(m.collab.indexOf(eid)<0){m.collab.push(eid);ajTouch(m);
    try{const n=lines(m).length;pushTo([eid],()=>(t('Material for you')+' @ '+ajJob(m)+': '+n+' '+t('items')+' — '+ajFull(u.id)),'mat',{mat:m.id});}catch(e){console.warn('p31 forAdd',e);}
    say(who(eid)+' added','green');}FORPK='';FORQ='';forDraw();R(true);}
function forRm(rid,eid){const m=reqs().find(x=>x.id===rid);if(!m||!Array.isArray(m.collab))return;const i=m.collab.indexOf(eid);if(i<0)return;m.collab.splice(i,1);ajTouch(m);R(true);}
function vReq(){const m=reqs().find(x=>x.id===V.a);if(!m)return none('This request is gone.');const C=compare(m),P=plan(m,C),B=book(),os=ordersOf(m.id),s=stage(m),L=C.L,st=READ[m.id]||'';
  const pdfs=(Array.isArray(m.pdfs)?m.pdfs:[]),ps=papersOf(m.id),unread=pdfs.filter(p=>p&&p.id&&!ps.some(q=>q.fileId===p.id)),KN=!C.qs.length&&!os.length?known(m,B):null,n=needAt(m),sent=os.filter(o=>o.st!=='new'),nw=os.find(o=>o.st==='new');
  const qm=isQ(m),ex=expOf(m),rem=qm?0:L.filter(l=>itOf(m,l.k)&&!itOrd(m,l.k)&&!os.some(o=>o.st==='new'&&(o.lines||[]).some(x=>x.k===l.k))).length,OSELF='<button class="lnk" onclick="P31.ordered(\''+m.id+'\')">All from one supplier</button>';
  const ob=!sent.length&&n&&!m.back&&!qm?orderBy(m,P.by.map(x=>x.sup)):0,src=qm?'':{garage:'from the garage',pickup:'picked up',deliver:'delivered to the job'}[m.src]||'';
  const tag=qm?['Price only','#3b3c47']:s>=5?['Delivered','#3b3c47']:s>=3?['Ordered','#3b3c47']:ob?['Order by '+whenTxt(ob),hot(ob)?'#e92c2b':'#3b3c47']:RUSH(m)?['Needed '+String(m.when||'now').toLowerCase(),'#e92c2b']:null;
  let t='<h1>'+esc(jobOf(m))+(tag?' <span class="pill" style="background:'+tag[1]+';color:#fff;font-size:13px;vertical-align:6px">'+tag[0]+'</span>':'')+(m.back&&!qm?' <span class="pill" style="background:#3b3c47;color:#fff;font-size:13px;vertical-align:6px">Entered later</span>':'')+'</h1><div class="sub">'+L.length+' item'+(L.length===1?'':'s')+' for '+esc(who(m.from)||'?')+(src?', '+src:'')+', asked '+dayName(m.ts)+' '+tm(m.ts)+'</div>';
  if(qm){const has=C.qs.length&&P.by.length,pr=!!m.qdone,I="'"+m.id+"'";   /* only a price: the papers, the reader, the comparison and the messages all work; nothing here orders */
    t+='<div class="ans"><div class="l">'+(pr?'Priced '+agoT(+m.qdone.at||Date.now())+' · waiting for a yes':has?'Price only · the cheapest way to buy everything':'Price only · no prices yet')+'</div><div class="v"'+(has?'':' style="font-size:26px"')+'>'+(has?$m(P.tot):pr?'Nothing is ordered yet':unread.length?unread.length+' paper'+(unread.length>1?'s':'')+' not read yet':'Ask the suppliers for a price')+'</div>'
     +(has?P.by.map((g,i)=>'<div class="ar'+(i?'':' f')+'" style="cursor:default"><span>'+esc(SUP(g.sup).name)+', '+(g.n===1?esc(g.items[0].t):g.n+' items')+'</span><b>'+$m(g.tot)+'</b></div>').join(''):'')
     +(pr?'<button class="cta" onclick="P31.orderNow('+I+')">Order it now</button>'
       :has?'<button class="cta" onclick="P31.priceReady('+I+')">Price is ready</button>'
       :(unread.length?'<button class="cta" onclick="P31.reread('+I+')">Read the paper'+(unread.length>1?'s':'')+'</button>':'<button class="cta" onclick="'+go('ask',I)+'">Ask for prices</button>')+'<button class="lnk" onclick="'+go('quote',I+",'"+((SUPS()[0]||{}).id||'')+"'")+'">Type a price from a call</button><button class="lnk" onclick="P31.priceReady('+I+')">Price is ready</button>')
     +'<div class="lnk" style="cursor:default;font-weight:500">'+(pr?'You sent the price in the messages. "Order it now" asks when and how, then it is a normal request.':'You write the price to '+esc(who(m.from)||'the person who asked')+' in the messages. Nothing is ordered.')+'</div></div>';}
  else if(os.length){const EM9=estMap(m,B),S9=os.map(o=>oSum(o,EM9)),ot=S9.reduce((a,x)=>a+(x.n-x.miss>0?x.v:0),0),oe=S9.some(x=>x.est>0);   /* 12/27: an order marked by hand shows our last prices */t+='<div class="ans"><div class="l">'+(nw?'Order made, not sent yet':s>=5?'Delivered':rem?'Ordered, '+rem+' item'+(rem===1?'':'s')+' still to order':'Ordered')+'</div><div class="v"'+(ot>0?'':' style="font-size:26px"')+'>'+(ot>0?(oe?'about ':'')+$m(ot):'No price yet')+'</div>'
     +os.map((o,i)=>'<div class="ar'+(i?'':' f')+'" onclick="'+go(o.st==='new'?'send':'order',"'"+o.id+"'")+'"><span>'+esc(SUP(o.sup).name)+', order '+esc(o.no||'')+(o.eta?'<br><span style="color:#b9bac4;font-size:13px">arrives '+whenTxt(o.eta)+'</span>':'')+'</span><b>'+(o.st!=='new'&&oDone(o,m)?'Arrived':ST[o.st])+'</b></div>').join('')
     +(nw?'<button class="cta" onclick="'+go('send',"'"+nw.id+"'")+'">Send the order</button>':'')+(rem&&s<5?'<button class="lnk" onclick="P31.ordered(\''+m.id+'\')">Mark the other '+rem+' item'+(rem===1?'':'s')+' ordered</button>':'')+'</div>';}
  else if(C.qs.length&&P.by.length){const sav=P.changed?P.tot-P.baseTot:(P.one&&P.by.length>1?P.one.tot-P.tot:0);
    t+='<div class="ans"><div class="l">'+(P.changed?'Your order, changed by hand':P.miss.length?'Cheapest for the '+(L.length-P.miss.length)+' items that have a price':'Cheapest way to buy everything')+'</div><div class="v">'+$m(P.tot)+'</div>'
     +(P.changed&&Math.abs(sav)>0.005?'<span class="sv'+(sav>0?' m':'')+'">'+$m(Math.abs(sav))+(sav>0?' more':' less')+' than the cheapest way</span>':!P.changed&&sav>0.005?'<span class="sv">'+$m(sav)+' less than buying from one supplier</span>':'')
     +P.by.map((g,i)=>'<div class="ar'+(i?'':' f')+'" style="cursor:default"><span>'+esc(SUP(g.sup).name)+', '+(g.n===1?esc(g.items[0].t):g.n+' items')+'</span><b>'+$m(g.tot)+'</b></div>').join('')
     +'<button class="cta" onclick="P31.order(\''+m.id+'\')">Make the order</button>'+OSELF+(P.changed?'<button class="lnk" onclick="P31.unpick(\''+m.id+'\')">Back to the cheapest way</button>':'<div class="lnk" style="cursor:default;font-weight:500">Before tax. Nothing is sent until you send it.</div>')+'</div>';}
  else if(st==='busy')t+='<div class="ans"><div class="l">Reading the papers</div><div class="v" style="font-size:26px">About half a minute</div><div class="lnk" style="cursor:default;font-weight:500">The prices show up here by themselves.</div></div>';
  else if(KN&&KN.n&&KN.tot>0&&!unread.length&&m.status!=='ordered'){const by={};KN.rows.forEach(r=>{if(r.best&&r.ok){const g=by[r.best.sup]=by[r.best.sup]||{sup:r.best.sup,n:0,tot:0,t:r.t};g.n++;g.tot+=r.best.tot;}});
    t+='<div class="ans"><div class="l">'+(KN.n<KN.all?'By our last prices, '+KN.n+' of '+KN.all+' items':'By our last prices')+'</div><div class="v">about '+$m(KN.tot)+'</div>'
     +Object.values(by).sort((a,b)=>b.tot-a.tot).map((g,i)=>'<div class="ar'+(i?'':' f')+'" style="cursor:default"><span>'+esc(SUP(g.sup).name)+', '+(g.n===1?esc(g.t):g.n+' items')+'</span><b>'+$m(g.tot)+'</b></div>').join('')
     +'<button class="cta" onclick="'+go('ask',"'"+m.id+"'")+'">Ask for prices</button><button class="lnk" onclick="'+go('quote',"'"+m.id+"','"+((SUPS()[0]||{}).id||'')+"'")+'">Type a price from a call</button>'+OSELF+'<div class="lnk" style="cursor:default;font-weight:500">Not a quote'+(KN.old?'. '+KN.old+' of these prices '+(KN.old===1?'is':'are')+' older than 60 days':'')+'.</div></div>';}
  else t+='<div class="ans"><div class="l">'+(m.status==='ordered'?'Marked ordered, no order made here':'No prices yet')+'</div><div class="v" style="font-size:26px">'+(unread.length?unread.length+' paper'+(unread.length>1?'s':'')+' not read yet':'Ask the suppliers for a price')+'</div>'
     +(unread.length?'<button class="cta" onclick="P31.reread(\''+m.id+'\')">Read the paper'+(unread.length>1?'s':'')+'</button>':'<button class="cta" onclick="'+go('ask',"'"+m.id+"'")+'">Ask for prices</button>')+'<button class="lnk" onclick="'+go('quote',"'"+m.id+"','"+((SUPS()[0]||{}).id||'')+"'")+'">Type a price from a call</button>'+OSELF+'</div>';
  /* body */
  const dt=ts=>{const d=new Date(ts),p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());};
  let left=qm?steps(s):'<div class="tm"><div><small>Needed at the job</small><b>'+(n?cap(dayName(n))+' '+tm(n):'No time set')+'</b><button class="tmb" onclick="P31.dt(\'need\',\''+m.id+'\')">'+(n?'Change':'Set the day and time')+'</button></div>'
    +'<div><small>'+(sent.length?(ex.last&&!sent.some(o=>o.eta)?'Expected':'Arrives'):'Latest time to order')+'</small>'+(sent.length?(()=>{const e=sent.map(o=>o.eta||0).filter(Boolean).sort()[0];return e?'<b>'+cap(whenTxt(e))+'</b><span>set it on the order</span>'+(ex.last?'<span style="display:block">last item expected '+dY(ex.last)+'</span>':''):ex.last?'<b style="color:'+(ex.over?'#e92c2b':'inherit')+'">'+dY(ex.last)+'</b><span>the last item'+(ex.bo?', back ordered':'')+'</span>':'<b>Not set yet</b><span>set it on the order or on an item</span>';})():m.back?'<b>Entered later</b><span>nothing to order by</span>':'<b style="color:'+(ob&&hot(ob)?'#e92c2b':'inherit')+'">'+(ob?cap(whenTxt(ob)):'Set when it is needed')+'</b><span>'+(ob?leftTxt(ob)+(P.by.length?', from '+esc(P.by.map(g=>SUP(g.sup).name.split(' ')[0]).join(' and '))+"'s cut-off":''):'')+'</span>')+'</div></div>'+steps(s)+atJob(m);if(qm)left=steps(s);
  const W=sent.length?[]:warns(m,C,P,B);if(W.length)left+=sec('Check before you order',W.length)+W.slice(0,6).map(x=>wn(x[0],x[0]==='r'?'!':'?',x[1])).join('');
  const LS=listSec(m,C.qs.length?C:null,C.qs.length?P:null),vw=C.qs.length&&VIEW[m.id]==='cmp'?'cmp':'list';
  let right=C.qs.length?sec('The items',LS.n)+'<div class="sw"><button class="'+(vw==='list'?'on':'')+'" onclick="P31.view(\''+m.id+'\',\'list\')">List</button><button class="'+(vw==='cmp'?'on':'')+'" onclick="P31.view(\''+m.id+'\',\'cmp\')">Compare prices</button></div>':LS.head;
  right+=vw==='cmp'?chart(m,C,P,B,sent.length>0):LS.list;if(KN&&KN.n)right+=knownCard(m,KN);
  const papH='<div class="c">'+(pdfs.map(p=>{const q=ps.find(x=>x.fileId===p.id);return '<div class="kv"><span><b>'+esc(q&&q.sup?SUP(q.sup).name:(p.name||'paper'))+'</b><br><span class="mut" style="font-size:13px">'+(q?(q.sup?esc(q.kind||'quote')+(q.number?' '+esc(q.number):'')+', '+Object.keys(q.lines||{}).length+' of '+L.length+' items':'not a price paper'):(st==='busy'?'reading…':'not read yet'))+'</span></span>'+(q&&q.total>0?'<b style="margin-left:auto">'+$m(q.total)+'</b>':'')+(p.u?'<button type="button" class="tg" style="border:0;font-family:inherit;cursor:pointer;color:inherit" onclick="P31.act(\'pdfo\',\''+m.id+'\',\''+esc(p.id)+'\')">Open</button>':'')+'<button class="ib" aria-label="Remove this PDF" onclick="P31.act(\'pdfrm\',\''+m.id+'\',\''+esc(p.id)+'\')">✕</button></div>';}).join('')||none('No papers yet. Add the quotes here as PDFs and they are read by themselves.'))
    +(String(st).indexOf('err:')===0?'<div class="note a">The papers could not be read: '+esc(st.slice(4))+'</div>':'')
    +'<div class="bts"><button class="bt" onclick="P31.act(\'pdf\',\''+m.id+'\')">Add a PDF</button>'+(unread.length&&st!=='busy'?'<button class="bt" onclick="P31.reread(\''+m.id+'\')">Read the '+unread.length+' paper'+(unread.length>1?'s':'')+'</button>':'')+(os.length?'':'<button class="bt" onclick="'+go('ask',"'"+m.id+"'")+'">Ask for prices</button><button class="bt" onclick="'+go('quote',"'"+m.id+"','"+((C.qs[0]||{}).sup||(SUPS()[0]||{}).id||'')+"'")+'">Type a price</button>')+'</div></div>';
  const fold=(k,t,hint,body)=>{const o=!!OPENS[m.id+k];return '<div class="fold" onclick="P31.fold(\''+m.id+'\',\''+k+'\')"><b>'+t+'</b><span>'+hint+' '+(o?'⌃':'›')+'</span></div>'+(o?body:'');};
  let src2='';try{src2=String(MC_SRC[mcSrc(m)][1]).replace(' — ',', ').toLowerCase();}catch(e){}
  let low='<div style="height:14px"></div>'+fold('det','Details',esc(src2||'job, where from, status'),LS.details.replace(/^<div class="sec">.*?<\/div>/,''))
    +fold('pap','Papers',pdfs.length?(unread.length?unread.length+' not read yet':ps.filter(p=>p.sup).length+' of '+pdfs.length+' read'):'none yet',papH)
    +fold('his','History','',('<div class="c">'+(HISTON===m.id?'<slot name="hist"></slot>':'<button class="bt" onclick="P31.act(\'hist\',\''+m.id+'\')">Show who changed what</button>')+'</div>'));

  low+=lifeSec(m);   /* 12/27: one line of life, from asked to invoice */
  /* 12/27 (Baruch: "I don't have an option to cancel or delete a request"): only while nothing was ordered from a supplier for it */
  const canC=!os.some(o=>o.st!=='new')&&m.status!=='delivered'&&!m.got;
  low+=canC?(CANC===m.id?'<div class="c" style="margin-top:14px"><b>Cancel this request?</b><div class="s" style="margin:4px 0 0">It comes off the list for everyone'+(m.from&&m.from!==(ME()||{}).id?' and '+esc(who(m.from)||'the one who asked')+' is told':'')+'.</div><div class="bts"><button class="bt p" style="background:var(--r);border-color:var(--r)" onclick="P31.cancelReq(\''+m.id+'\',1)">Yes, cancel it</button><button class="bt" onclick="P31.cancelReq(\'\')">Keep it</button></div></div>'
    :'<button class="lnk" style="color:var(--r);margin:22px 0 6px" onclick="P31.cancelReq(\''+m.id+'\')">Cancel this request</button>')
   :'<div class="key" style="text-align:center;margin-top:18px">'+(m.status==='delivered'||m.got?'Delivered':'Already ordered from a supplier')+', so it can\'t be cancelled here.</div>';
  return {t,b:'<div class="two"><div>'+left+'</div><div>'+right+'</div></div>'+low};}
let CANC='';
function cancelReq(rid,yes){if(!yes){CANC=rid||'';R(true);return;}const m=reqs().find(x=>x.id===rid);CANC='';if(!m||!OK())return;
  if(ordersOf(rid).some(o=>o.st!=='new')||m.status==='delivered'||m.got){R(true);return;}
  const u=ME()||{},tell=[m.from].concat(Array.isArray(m.collab)?m.collab:[],Array.isArray(m.assign)?m.assign:[]).concat((D.emps||[]).filter(e=>{try{return matNotify(e);}catch(_){return false;}}).map(e=>e.id)).filter((x,i,a)=>x&&x!==u.id&&a.indexOf(x)===i);
  const job=ajJob(m);D.po=(D.po||[]).filter(o=>o.req!==rid);D.mats=(D.mats||[]).filter(x=>x.id!==rid);   // orders that were never sent go with it
  try{pushTo(tell,()=>'❌ '+t('Material request cancelled')+' — '+ajFull(u.id)+' @ '+job,'mat',{});}catch(e){console.warn('p31 cancel',e);}
  try{save();}catch(e){}try{toast('✓ '+t('Material request cancelled'),'green');}catch(e){}V={tab:'home'};HIST=[];R();}

/* ───── ask the suppliers for a price ───── */
function vAsk(){const m=reqs().find(x=>x.id===V.a);if(!m)return none('This request is gone.');const L=lines(m),txt=askText(m,L),e=encodeURIComponent,d=pkDoc(m.id)||{ask:{}},qs=quotesOf(m.id);
  const t='<h1>Ask for prices</h1><div class="sub">'+esc(jobOf(m))+', '+L.length+' item'+(L.length===1?'':'s')+'</div>';
  const rows=SUPS().map(s=>{const asked=(d.ask||{})[s.id],got=qs.some(q=>q.sup===s.id),wa=String(s.phone||'').replace(/\D/g,'');
    const how=s.via==='email'&&s.email?['Email','mailto:'+esc(s.email)+'?subject='+e('Price request — Electrix USA')+'&body='+e(txt)]:wa?['WhatsApp','https://wa.me/'+wa+'?text='+e(txt)]:s.email?['Email','mailto:'+esc(s.email)+'?subject='+e('Price request — Electrix USA')+'&body='+e(txt)]:null;
    return '<div class="kv"><span><b>'+esc(s.name)+'</b><br><span class="mut" style="font-size:13px">'+(got?'answered, quote is in':asked?'asked '+dayName(asked)+' '+tm(asked)+', waiting '+ago2(asked):how?'by '+how[0]:'no email or number saved')+'</span></span>'
      +(got?'<span class="tg g">Answered</span>':how?'<a class="bt'+(asked?'':' p')+'" style="min-height:40px;padding:8px 14px" target="_blank" rel="noopener" href="'+how[1]+'" onclick="P31.asked(\''+m.id+'\',\''+s.id+'\')">'+(asked?'Remind':'Ask by '+how[0])+'</a>':'<button class="bt" style="min-height:40px;padding:8px 14px" onclick="'+go('sup',"'"+s.id+"'")+'">Add</button>')+'</div>';}).join('');
  return {t,b:sec('Suppliers','one tap each opens the message, ready to send')+'<div class="c">'+(rows||none('No suppliers yet.'))+'</div>'+sec('The message','')+'<div class="c"><div class="msg">'+esc(txt)+'</div><div class="bts"><button class="bt" onclick="P31.copy(\''+m.id+'\')">Copy the message</button></div></div>'
    +wn('k','i','When a quote comes back, attach it to the request as a PDF and it is read by itself. A price from a phone call can be typed in.')};}
const ago2=ts=>{const mn=Math.floor((Date.now()-ts)/6e4);return mn<60?mn+' min':mn<1440?Math.floor(mn/60)+' h '+(mn%60)+' min':Math.floor(mn/1440)+' days';};
function asked(rid,sid){const d=pkDoc(rid,true);d.ask=d.ask||{};d.ask[sid]=Date.now();sv();setTimeout(()=>R(true),400);}

/* ───── send an order ───── */
function vSend(){const o=A('po').find(x=>x.id===V.a);if(!o)return none('This order is gone.');const s=SUP(o.sup),txt=ordText(o),e=encodeURIComponent,rest=ordersOf(o.req).filter(x=>x.st==='new'&&x.id!==o.id),wa=String(s.phone||'').replace(/\D/g,'');
  const B={email:'<a class="bt wd@" href="mailto:'+esc(s.email||'')+'?subject='+e('Order '+(o.no||'')+' — Electrix USA')+'&body='+e(txt)+'" onclick="P31.sent(\''+o.id+'\',\'email\')">Send by email</a>',
    wa:'<a class="bt wd@" target="_blank" rel="noopener" href="https://wa.me/'+wa+'?text='+e(txt)+'" onclick="P31.sent(\''+o.id+'\',\'wa\')">Send by WhatsApp</a>',
    phone:'<a class="bt wd@" href="tel:'+esc(String(s.phone||'').replace(/[^\d+]/g,''))+'">Call '+esc(s.phone||'')+'</a>'};
  const main=B[s.via]?s.via:'email',others=['wa','email','phone'].filter(k=>k!==main);
  return {t:'<h1>Order '+esc(o.no)+'</h1><div class="sub">'+esc(s.name)+', '+(o.lines||[]).length+' item'+((o.lines||[]).length===1?'':'s')+', '+(oPriced(o)?$m(oTot(o))+' before tax':'no price typed')+'</div>',
   b:sec('The message','ready to send')+'<div class="c"><div class="msg">'+esc(txt)+'</div></div>'+B[main].replace('wd@','wd p')+'<div class="bts" style="margin-top:8px">'+others.map(k=>B[k].replace(' wd@','" style="flex:1')).join('')+'</div><div class="bts" style="margin-top:8px"><button class="bt wd" onclick="'+(reqs().some(x=>x.id===o.req)?'P31.ordered(\''+o.req+'\',null,\''+o.id+'\')':'P31.sent(\''+o.id+'\',\'phone\',1)')+'">I ordered it myself / on the phone</button></div>'
    +(!s.email&&!s.phone?wn('','!','No email or phone saved for '+esc(s.name)+' yet. Add it under Suppliers.'):'')
    +sec('After this','')+'<div class="c">'+(rest.length?'<div class="kv"><span>Next to send</span><b>'+rest.map(x=>esc(SUP(x.sup).name)+', '+$m(oTot(x))).join('<br>')+'</b></div>':'')+'<div class="kv"><span class="mut">The men will see</span><b>Ordered</b></div><div class="kv"><span class="mut">Not ordering after all?</span><button class="tg" style="border:0;font-family:inherit;cursor:pointer" onclick="P31.delOrder(\''+o.id+'\')">Remove this order</button></div></div>'};}

/* ───── orders ───── */
/* ───── orders (Idea 9): one row per supplier and request. Older one-item orders are not rewritten — they are shown rolled into one row. ───── */
const OSTEP={new:2,ordered:3,confirmed:3,way:4,delivered:5};
function ordCard(o){const d=invDiff(o);const tag=o.st==='new'?'<span class="go">Send</span>':o.eta&&o.st!=='delivered'?'<span class="tg g">'+cap(dayName(o.eta))+'</span>':o.st==='delivered'?(d?(d.over>0.005?'<span class="tg" style="background:var(--rbg);color:var(--r)">'+$m(d.over)+' over</span>':(d.np?'<span class="tg">Invoice in</span>':'<span class="tg g">Invoice OK</span>')):'<span class="tg a">Invoice?</span>'):'';
  return '<div class="card" onclick="'+go(o.st==='new'?'send':'order',"'"+o.id+"'")+'">'+ring(OSTEP[o.st]||3,5,o.st==='new'?'#e92c2b':o.st==='delivered'?'#a3a4b0':'var(--ink)')+'<div class="n"><b>'+esc(siteName(o.site)||'No job')+'</b><small>'+esc(SUP(o.sup).name)+', order '+esc(o.no||'')+', '+day(o.ts)+'</small></div><div class="amt"><b>'+oAmt(o)+'</b>'+(tag?'<br>'+tag:'')+'</div></div>';}
const ordRow=o=>{const d=invDiff(o);return row(esc(SUP(o.sup).name)+' · '+esc(siteName(o.site)||'No job'),'Order '+esc(o.no||'')+' · '+day(o.ts)+' · '+(o.lines||[]).length+' lines',oAmt(o),ch(d?(d.over>0.005?$m(d.over)+' over':d.np?'Invoice in':'Invoice OK'):ST[o.st],d?(d.over>0.005?'d':'g'):o.st==='new'?'d':o.st==='delivered'?'g':''),go('order',"'"+o.id+"'"));};
const matOf=rid=>(rid&&(D.mats||[]).find(x=>x&&x.id===rid&&!x.deleted))||null;
/* an order is done when it is marked delivered, when its request is marked arrived, or when every one of its items arrived (or is from the garage) */
const oDone=(o,m)=>o.st==='delivered'||(!!m&&(!!m.got||m.status==='delivered'||m.st==='completed'))||(!!m&&(o.lines||[]).length>0&&o.lines.every(l=>!itOf(m,l.k)||lnDone(m,l.k)));
const ASK_AFTER=14*864e5,ASK_AGAIN=7*864e5;
function ordGroups(){const B=bookC(),EMC={},em=rid=>EMC[rid]||(EMC[rid]=matOf(rid)?estMap(matOf(rid),B):{}),G={},now=Date.now();
  A('po').forEach(o=>{if(!o||o.st==='new')return;const key=o.req?o.req+'|'+o.sup:'_'+o.id;(G[key]=G[key]||{key,req:o.req||'',sup:o.sup,site:o.site||'',os:[]}).os.push(o);});
  return Object.values(G).map(g=>{const m=matOf(g.req);g.m=m;g.os.sort((a,b)=>a.ts-b.ts);g.ts=g.os[g.os.length-1].ts;g.t0=Math.min.apply(null,g.os.map(o=>o.sentAt||o.ts||0));g.gar=isGar(g.sup);
    let v=0,est=0,miss=0,n=0,arr=0,bo=0,eta='',way=false,cnf=false,fut=false;
    g.os.forEach(o=>{const dn=oDone(o,m),s=oSum(o,em(o.req));v+=s.v;est+=s.est;miss+=s.miss;if(o.st==='way')way=true;if(o.st==='confirmed')cnf=true;if(+o.eta>now)fut=true;if(+o.eta>0&&!dn){const y=ymd(new Date(+o.eta));if(!eta||y<eta)eta=y;}
      (o.lines||[]).forEach(l=>{n++;const it=m&&itOf(m,l.k);if(dn||(m&&!it)||(it&&lnDone(m,l.k))){arr++;return;}if(it){if(it.bo)bo++;if(it.eta){if(it.eta>=TODAY())fut=true;if(!it.bo&&(!eta||it.eta<eta))eta=it.eta;}}});});
    g.open=g.os.filter(o=>!oDone(o,m));g.done=!g.open.length;g.sum={v,est,miss,n};g.n=n;g.arr=arr;
    g.chip=g.done?{t:g.gar?'From garage':'Arrived',cl:g.gar?'':'g'}:arr>0?{t:arr+' of '+n+' arrived',cl:'a'}:bo?{t:'Back order',cl:'a'}:eta?{t:'Arriving '+dShort(eta),cl:eta<TODAY()?'d':''}:{t:way?'On the way':cnf?'Confirmed':'Ordered',cl:''};
    g.ask=!g.done&&!fut&&now-g.t0>=ASK_AFTER&&Math.max.apply(null,g.open.map(o=>+o.askAt||0))<=now;return g;}).sort((a,b)=>b.ts-a.ts);}
const grpGo=g=>g.os.length===1?go('order',"'"+g.os[0].id+"'"):go('order',"'g:"+g.key+"'");
const grpSub=g=>esc(SUP(g.sup).name)+' · '+pl(g.n,'item')+(g.os.length>1?' · '+g.os.length+' orders in one':'')+' · '+day(g.ts)+(g.sum.est?' · our last prices':'');
const grpAmt=g=>{const t=sumTxt(g.sum);return t?'<b>'+t+'</b>':'<small>'+(g.gar?'Garage':'No price yet')+'</small>';};
function grpCard(g){return '<div class="card" onclick="'+grpGo(g)+'">'+ring(g.done?5:g.chip.t==='On the way'?4:3,5,g.done?'#a3a4b0':'var(--ink)')+'<div class="n"><b>'+esc(siteName(g.site)||'No job')+'</b><small>'+grpSub(g)+'</small></div><div class="amt">'+grpAmt(g)+'<br>'+chip(g.chip)+'</div></div>';}
function vOrders(){const dr=A('po').filter(o=>o.st==='new').sort((a,b)=>b.ts-a.ts),G=ordGroups(),ask=G.filter(g=>g.ask),way=G.filter(g=>!g.done&&!g.ask),done=G.filter(g=>g.done),open=dr.length+ask.length+way.length,all=V.a==='all';
  let tot=dr.reduce((a,o)=>a+oTot(o),0),est=0;ask.concat(way).forEach(g=>{tot+=g.sum.v;est+=g.sum.est;});
  const t='<div class="hero">'+coil(open?(ask.length+way.length)/open:0,String(open),'open')+'<div><h3>'+(est?'<span style="font-size:15px;font-weight:600;letter-spacing:0">about </span>':'')+$m(tot)+'</h3><p>on order right now'+(est?', part by our last prices':'')+'</p><div class="leg"><span><i style="background:#e92c2b"></i>'+dr.length+' to send</span><span><i style="background:#8a8b98"></i>'+way.length+' coming</span>'+(ask.length?'<span><i style="background:#f0a31c"></i>'+ask.length+' to check</span>':'')+'<span><i style="background:#5a5b68"></i>'+done.length+' done</span></div></div></div>';
  if(!dr.length&&!G.length)return {t,b:'<div class="c" style="margin-top:14px">'+none('No orders yet. An order starts from the prices on a request.')+'</div>'};
  let b='';if(dr.length)b+=sec('Not sent yet',dr.length)+'<div class="grid">'+dr.map(ordCard).join('')+'</div>';
  if(ask.length)b+=sec('Did it arrive?','ordered 2 weeks ago or more')+'<div class="c q9">'+ask.map(g=>'<div class="q9r"><div class="q9n" onclick="'+grpGo(g)+'"><b>'+esc(siteName(g.site)||'No job')+'</b><small>'+esc(shortS(g.sup))+' · '+pl(g.n-g.arr,'item')+' · ordered '+day(g.t0)+'</small></div><div class="q9b"><button class="y" onclick="P31.arrQ('+Jq(g.key)+',1)">Yes</button><button onclick="P31.arrQ('+Jq(g.key)+',0)">Not yet</button></div></div>').join('')+'</div>';
  if(way.length)b+=sec('On the way',way.length)+'<div class="grid">'+way.map(grpCard).join('')+'</div>';
  if(done.length)b+=sec('Done',done.length)+'<div class="grid">'+done.slice(0,all?400:12).map(grpCard).join('')+'</div>'+(done.length>12?'<div class="bts"><button class="bt wd" onclick="'+(all?go('orders'):go('orders',"'all'"))+'">'+(all?'Show less':'Show all '+done.length)+'</button></div>':'');
  if(G.length)b+='<div class="key" style="margin:14px 6px 0">One row per supplier and job. An order closes when its items arrive.</div>';
  return {t,b};}
/* "Did it arrive?" — Yes closes the row (its items get the time, no message to anybody: it is old news), Not yet asks again in a week */
function arrQ(key,yes){const g=ordGroups().find(x=>x.key===key);if(!g)return;const now=Date.now(),me=(ME()||{}).id;
  if(!yes){g.open.forEach(o=>{o.askAt=now+ASK_AGAIN;(o.log=o.log||[]).push({ts:now,by:me,txt:'Not arrived yet'});});sv();say('OK, I will ask again in a week');R(true);return;}
  const ks=[];g.open.forEach(o=>(o.lines||[]).forEach(l=>ks.push(l.k)));if(g.m)cameDo(g.m,ks,true);   /* the items first (they get the time), then whatever is still open */
  g.open.forEach(o=>{if(o.st!=='delivered'){o.st='delivered';(o.log=o.log||[]).push({ts:now,by:me,txt:'Arrived'});}});sv();if(g.req)etaToReq(g.req);say('Closed, marked as arrived','green');R(true);}
const lnTable=(rows,foot)=>'<table class="t9"><thead><tr><th>Qty</th><th>Item</th><th class="n">Each</th><th class="n">Line</th></tr></thead><tbody>'+rows+'</tbody>'+(foot||'')+'</table>';
const lnRow=(o,l,m,EM)=>{const a=lnAmt(o,l,EM),it=m&&itOf(m,l.k),s=oDone(o,m)?{t:isGar(o.sup)?'From garage':'Arrived',cl:isGar(o.sup)?'':'g'}:it?lnSt(m,l.k):m?{t:'Removed',cl:''}:{t:ST[o.st]==='Delivered'?'Arrived':'Ordered',cl:''};
  return '<tr><td style="font-weight:800;white-space:nowrap">'+l.q+' '+esc(l.u&&l.u!=='pc'?l.u:'')+'</td><td>'+esc(l.t)+'<div style="margin-top:4px">'+chip(s)+'</div></td><td class="n'+(a&&a.est?' e9':'')+'">'+(a?$m(a.p):'—')+'</td><td class="n'+(a&&a.est?' e9':'')+'" style="font-weight:700">'+(a?$m(a.v):'—')+'</td></tr>';};
const estNote=s=>s.est?'<div class="note">'+(s.est===s.n?'These are our last prices, not a quote.':'The gray prices are our last prices, not a quote.')+' The invoice has the real ones.</div>':'';
function vOrderG(key){const g=ordGroups().find(x=>x.key===key);if(!g)return none('These orders are gone.');const m=g.m,EM=m?estMap(m,bookC()):{},wait=m?cameKeys(m,'g:'+key).length:0,tx=sumTxt(g.sum);
  const t='<h1>'+esc(siteName(g.site)||'No job')+' <span class="pill" style="background:#3b3c47;color:#fff;font-size:13px;vertical-align:6px">'+esc(g.chip.t)+'</span></h1><div class="sub">'+esc(SUP(g.sup).name)+', '+g.os.length+' orders shown as one</div>'
    +'<div class="ans"><div class="l">'+(g.sum.est?'By our last prices':'Total, before tax')+'</div><div class="v"'+(tx?'':' style="font-size:26px"')+'>'+(tx||(g.gar?'From the garage':'No price yet'))+'</div>'+(wait?'<button class="cta" onclick="P31.came('+Jq(g.req)+','+Jq('g:'+key)+')">What came?</button>':'')+'</div>';
  let rows='';g.os.forEach(o=>(o.lines||[]).forEach(l=>{rows+=lnRow(o,l,m,EM);}));
  return {t,b:'<div class="two"><div>'+sec('What was ordered',pl(g.n,'item')+(g.arr&&!g.done?' · '+g.arr+' arrived':''))+'<div class="c">'+lnTable(rows,'<tfoot><tr><td></td><th>Total</th><td></td><td class="n" style="white-space:nowrap">'+(tx||'—')+'</td></tr></tfoot>')+estNote(g.sum)+'</div></div>'
    +'<div>'+sec('The orders in this row',g.os.length)+'<div class="c">'+g.os.slice().reverse().map(o=>{const s=oSum(o,EM);return row('Order '+esc(o.no||''),day(o.ts)+' · '+pl((o.lines||[]).length,'item')+' · '+esc(String(((o.lines||[])[0]||{}).t||'').slice(0,40))+((o.lines||[]).length>1?', …':''),sumTxt(s)||'—','',go('order',"'"+o.id+"'"));}).join('')+'</div>'
    +'<div class="key">Each item was marked ordered by itself, so each became its own order. From now on they go on one order.</div>'+(g.req&&m?'<div class="bts"><button class="bt" onclick="'+go('req',"'"+g.req+"'")+'">The request</button></div>':'')+'</div></div>'};}
function vOrder(){if(String(V.a||'').indexOf('g:')===0)return vOrderG(String(V.a).slice(2));const o=A('po').find(x=>x.id===V.a);if(!o)return none('This order is gone.');const d=invDiff(o),m=matOf(o.req),EM=m?estMap(m,bookC()):{},s=oSum(o,EM),dn=o.st!=='new'&&oDone(o,m),gar=isGar(o.sup),tx=sumTxt(s);
  const wait=m&&o.st!=='new'?cameKeys(m,o.id).length:0,nxs=dn||o.st==='new'?[]:o.st==='ordered'?['confirmed','way']:o.st==='confirmed'?['way']:[],stT=o.st==='new'?ST.new:dn?(gar?'From garage':'Arrived'):ST[o.st];
  const t='<h1>Order '+esc(o.no)+' <span class="pill" style="background:#3b3c47;color:#fff;font-size:13px;vertical-align:6px">'+stT+'</span></h1><div class="sub">'+esc(SUP(o.sup).name)+', '+esc(siteName(o.site)||'No job')+(o.self?', ordered by hand':o.via?', sent by '+VIA[o.via].toLowerCase():'')+(o.cnf?', confirmation '+esc(o.cnf):'')+'</div>'
    +'<div class="ans"><div class="l">'+(dn?(gar?'From the garage':'Arrived'):o.eta?'Arrives':s.est?'By our last prices':'Total, before tax')+'</div><div class="v"'+((o.eta&&!dn)||!tx?' style="font-size:28px"':'')+'>'+(o.eta&&!dn?cap(whenTxt(o.eta)):tx||(gar?'Nothing to pay':'No price yet'))+'</div>'
    +(o.st==='new'?'<button class="cta" onclick="'+go('send',"'"+o.id+"'")+'">Send the order</button>':dn?'':wait?'<button class="cta" onclick="P31.came('+Jq(o.req)+','+Jq(o.id)+')">What came?</button>':'<button class="cta" onclick="P31.setSt(\''+o.id+'\',\'delivered\')">It arrived</button>')
    +(nxs.length?'<div style="display:flex;gap:8px;margin-top:6px">'+nxs.map(k=>'<button class="lnk" style="min-height:44px;margin-top:0;flex:1;white-space:nowrap" onclick="P31.setSt(\''+o.id+'\',\''+k+'\')">Mark: '+ST[k].toLowerCase()+'</button>').join('')+'</div>':'')+'</div>';
  return {t,b:'<div class="two"><div><div class="tm"><div><small>Arrives</small><b>'+(o.eta?cap(dayName(o.eta))+' '+tm(o.eta):'Not set')+'</b><button class="tmb" onclick="P31.dt(\'oeta\',\''+o.id+'\')">'+(o.eta?'Change':'Set the day and time')+'</button></div><div><small>Needed at the job</small><b>'+(o.need?cap(dayName(o.need))+' '+tm(o.need):'No time set')+'</b>'+(o.eta&&o.need&&o.eta>o.need?'<span style="color:#e92c2b;font-weight:700">arrives after it is needed</span>':'')+'</div></div>'
    +steps(dn?5:OSTEP[o.st]||3)+sec('The story','')+'<div class="c">'+(o.log||[]).map(x=>'<div class="kv"><span>'+esc(x.txt)+'</span><span class="mut" style="font-size:12.5px;white-space:nowrap">'+day(x.ts)+' '+tm(x.ts)+', '+esc(who(x.by))+'</span></div>').join('')+'</div>'
    +'<div class="bts">'+(o.st!=='new'?'<button class="bt" onclick="'+go('invoice',"'"+o.id+"'")+'">'+(o.inv?'Open the invoice':'Add the invoice')+'</button>':'<button class="bt" onclick="P31.delOrder(\''+o.id+'\')">Remove this order</button>')+(o.req?'<button class="bt" onclick="'+go('req',"'"+o.req+"'")+'">The request</button>':'')+'</div></div>'
    +'<div>'+sec('What was ordered',pl((o.lines||[]).length,'item'))+'<div class="c">'+lnTable((o.lines||[]).map(l=>lnRow(o,l,m,EM)).join(''),'<tfoot><tr><td></td><th>Total'+(o.fee?' (incl. '+$m(o.fee)+' delivery)':'')+'</th><td></td><td class="n" style="white-space:nowrap">'+(tx||'—')+'</td></tr></tfoot>')+estNote(s)
    +(d&&d.np?'<div class="note">Invoice '+esc(o.inv.no||'')+': billed '+$m(d.bil)+'. No price was agreed on this order'+(s.est?', only our last prices':'')+'.</div>':d?'<div class="note'+(d.over>0.005?' a':'')+'">Invoice '+esc(o.inv.no||'')+': ordered '+$m(d.ord)+', billed '+$m(d.bil)+(d.over>0.005?', '+$m(d.over)+' over':'')+'</div>':'')+'</div></div></div>'};}

/* ───── 12/21 Baruch: just a price · where it was ordered · the day it is expected · the app's own day and time sheets ───── */
const isQ=m=>!!(m&&m.quote);   /* a request that only asks for a price. ("Quote" on this page already means a supplier's price paper, so the screens say "Price only".) */
const pad2=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()),TODAY=()=>ymd(new Date());
const dY=y=>{const d=new Date(y+'T12:00');if(isNaN(d))return String(y||'');return d.toLocaleDateString('en-US',d.getFullYear()===new Date().getFullYear()?{month:'short',day:'numeric'}:{month:'short',day:'numeric',year:'numeric'});};
const itOf=(m,k)=>{const l=m&&m[k];return l&&typeof l==='object'&&!l.gone?l:null;};
const itOrd=(m,k)=>{const l=itOf(m,k);return !!(l&&+l.od>0)||ordersOf(m.id).some(o=>o.st!=='new'&&(o.lines||[]).some(x=>x.k===k));};
const itHere=(m,l)=>!!m.got||!!l.done||num(l.pk)>0;
function expOf(m){let last='',first='',bo=false;lines(m).forEach(x=>{const l=itOf(m,x.k);if(!l||itHere(m,l))return;if(l.bo)bo=true;if(l.eta){if(!last||l.eta>last)last=l.eta;if(!first||l.eta<first)first=l.eta;}});return {last,first,bo,over:!!first&&first<TODAY()};}
const dayDiff=y=>Math.round((new Date(y+'T12:00').getTime()-new Date(TODAY()+'T12:00').getTime())/864e5);
const inTxt=y=>{const n=dayDiff(y);return n===0?'today':n===1?'tomorrow':n>1?'in '+n+' days':n===-1?'1 day late':(-n)+' days late';};
const SUPS=()=>A('psup').filter(s=>s&&!s.hid);
const oPriced=o=>(o.lines||[]).some(l=>l.p>0),oAmt=o=>oPriced(o)?$m(oTot(o)):'No price';   /* an order typed in by hand may have no price: never show it as $0.00 */
const agoT=ts=>{const mn=Math.floor((Date.now()-ts)/6e4);return mn<1?'just now':ago2(ts)+' ago';};
const hm=v=>{const p=String(v).split(':'),h=+p[0],mi=+p[1]||0;return ((h%12)||12)+':'+pad2(mi)+' '+(h<12?'AM':'PM');};
/* an item is ordered: the time, and the count it was ordered with (so a later change of the count is seen). Through liSet, or the server keeps its older copy of the item. */
function markOrdered(m,ks,x){const now=Date.now();(ks||[]).forEach(k=>{const l=itOf(m,k);if(!l)return;const c={od:now,oq:String(l.q==null?'':l.q)};if(x&&x.eta)c.eta=x.eta;if(x&&x.bo)c.bo=true;try{liSet(m,k,c);}catch(e){m[k]=Object.assign({},l,c);}});}
/* ───── 12/27 Menachem's four ideas (6 who gets what · 7 mark many · 8 one word per item, "What came?" · 9 one order per supplier and job) ─────
   New fields, all additive (an older app version ignores them): on a request line  rcv / rcvBy (the time it arrived, who said so),  gar (from the garage),
   mvFrom (the request it was moved from);  on an order line  ep / et (our last price each / for the line — an estimate, kept apart from p / tot so it never
   counts as an agreed price or as a new price in the price book);  on an order  askAt (do not ask "Did it arrive?" again before this time).
   Which supplier an item sits under is the same pkDoc pick the price chart already saves. */
const Jq=s=>esc("'"+String(s).replace(/[\\']/g,'\\$&')+"'"),r4=x=>Math.round(x*1e4)/1e4;
const shortS=sid=>SUP(sid).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,'');
const GAR=()=>A('psup').find(s=>s&&norm(s.name)==='garage')||null,isGar=sid=>{const g=GAR();return !!g&&g.id===sid;};
const lnOrd=(m,k)=>{let b=null;ordersOf(m.id).forEach(o=>{if(o.st!=='new'&&(o.lines||[]).some(x=>x.k===k)&&(!b||o.ts>b.ts))b=o;});return b;};
const dShort=y=>{const n=dayDiff(y);return n===0?'today':n===1?'tomorrow':new Date(y+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});};
const srcOf=m=>{try{return mcSrc(m);}catch(e){return m.src||'deliver';}};
/* one word per item — the same six words everywhere in Purchasing: Asked · Ordered · Back order · Arriving <day> · Arrived · From garage */
function lnSt(m,k){const l=itOf(m,k);if(!l)return {c:'gone',t:'Removed',cl:''};const o=lnOrd(m,k),od=+l.od>0||!!o;
  if(l.gar||(o&&isGar(o.sup))||(l.done&&!od&&srcOf(m)==='garage'))return {c:'garage',t:'From garage',cl:'',o};
  if(m.got||m.status==='delivered'||m.st==='completed'||+l.rcv>0||l.done||num(l.pk)>0||(o&&o.st==='delivered'))return {c:'arrived',t:'Arrived',cl:'g',o};
  if(od&&l.bo)return {c:'bo',t:'Back order'+(l.eta?' · '+dShort(l.eta):''),cl:'a',o};
  const eta=od?(l.eta||(o&&+o.eta>0?ymd(new Date(+o.eta)):'')):'';
  if(eta)return {c:'eta',t:'Arriving '+dShort(eta),cl:eta<TODAY()?'d':'',o,eta};
  return od?{c:'ordered',t:'Ordered',cl:'',o}:{c:'asked',t:'Asked',cl:'q8',o:null};}
const lnDone=(m,k)=>{const c=lnSt(m,k).c;return c==='arrived'||c==='garage'||c==='gone';};
const chip=s=>'<span class="tg '+(s.cl||'')+'">'+esc(s.t)+'</span>';
/* how far a request is: n = items on it, a = arrived or from the garage, w = ordered and still waiting */
function reqArr(m){let n=0,a=0,w=0;lines(m).forEach(l=>{if(!itOf(m,l.k))return;n++;const c=lnSt(m,l.k).c;if(c==='arrived'||c==='garage')a++;else if(c!=='asked')w++;});return {n,a,w};}
function estMap(m,B){const o={};try{known(m,B||bookC()).rows.forEach(r=>{o[r.l.k]=r;});}catch(e){}return o;}
/* what a line of an order costs: the agreed price, or our last price (kept on the line when it was marked, looked up for older orders) */
function lnAmt(o,l,EM){if(l.p>0)return {v:l.p*Q(l),p:l.p,est:0};if(l.ep>0)return {v:+l.et>0?+l.et:l.ep*l.q,p:+l.ep,est:1};if(isGar(o.sup))return null;
  const r=EM&&EM[l.k],e=r&&r.ok?(r.by.find(z=>z.sup===o.sup)||r.best):null;return e&&e.tot>0?{v:e.tot,p:e.p,est:1}:null;}
function oSum(o,EM){let v=num(o.fee),est=0,miss=0,n=0;(o.lines||[]).forEach(l=>{n++;const a=lnAmt(o,l,EM);if(a){v+=a.v;if(a.est)est++;}else miss++;});return {v,est,miss,n};}
const sumTxt=s=>s.n-s.miss<=0?'':(s.est?'about ':'')+$m(s.v);
/* Idea 9: items marked ordered by hand from supplier S for request R go on ONE order. An order for the same R+S that was made by hand, is not delivered and has
   no invoice yet gets the new lines ("Added 3 items"); otherwise one new order is made with all of them. */
function placeBy(m,sid,keys,x){x=x||{};const me=(ME()||{}).id,now=Date.now(),C=compare(m),q=C.qs.find(z=>z.sup===sid),EM=estMap(m,book()),gar=!!x.gar||isGar(sid);
  const price=l=>{const c=q&&C.cell(q,l);if(c)return {p:c.p,tot:c.tot};const r=EM[l.k],e=!gar&&r&&r.ok?(r.by.find(z=>z.sup===sid)||r.best):null;return e&&e.tot>0?{p:0,tot:0,ep:r4(e.p),et:r4(e.tot)}:{p:0,tot:0};};
  const ks=(keys||[]).filter(k=>itOf(m,k)&&!itOrd(m,k)),Ls=C.L.filter(l=>ks.indexOf(l.k)>=0);if(!Ls.length)return null;
  const nl=Ls.map(l=>Object.assign({k:l.k,key:key(l),t:l.t,q:l.q,u:l.u},price(l)));
  let o=ordersOf(m.id).filter(z=>z.sup===sid&&z.self&&z.st!=='new'&&z.st!=='delivered'&&!z.inv).sort((a,b)=>b.ts-a.ts)[0]||null;const added=!!o;
  if(o){o.lines=(o.lines||[]).concat(nl);(o.log=o.log||[]).push({ts:now,by:me,txt:'Added '+pl(nl.length,'item')});}
  else{o={id:uid('po'),no:ordNo(),req:m.id,site:m.site||'',sup:sid,ts:now,by:me,st:'ordered',via:'phone',sentAt:now,self:1,need:needAt(m)||0,lines:nl,fee:q&&Ls.length===C.L.length?num(q.fee):0,quote:q?q.id:null,log:[{ts:now,by:me,txt:gar?'Taken from the garage':'Ordered by hand, typed in here afterwards'}]};A('po').push(o);}
  const no=String(x.no||'').trim();if(no&&String(o.cnf||'').split(', ').indexOf(no)<0){o.cnf=o.cnf?o.cnf+', '+no:no;o.log.push({ts:now,by:me,txt:'Confirmation '+no});}
  markOrdered(m,ks,{eta:x.day,bo:x.bo});if(gar)ks.forEach(k=>{try{liSet(m,k,{gar:1});}catch(e){m[k]=Object.assign({},m[k],{gar:1});}});
  /* the men see "Ordered" once everything on the request is ordered (the same fields an order sent from here writes) */
  if(TOUCH_REQ&&m.status==='open'&&lines(m).every(l=>itOrd(m,l.k))){m.status='ordered';m.st='ordered';m.stAt=now;m.stBy=me;}
  ajTouch(m);return {o,n:nl.length,added};}
/* Idea 8: these items came. Only the line gets a time; the request's own 'got' is set — by here(), the one place that tells the people at the job, once —
   only when every item has arrived or is from the garage. quiet = no message (the answer to an old "Did it arrive?"). */
function cameDo(m,keys,quiet){const u=ME()||{},now=Date.now();let n=0;(keys||[]).forEach(k=>{const l=itOf(m,k);if(!l||lnDone(m,k))return;const c={rcv:now,rcvBy:u.id};try{liSet(m,k,c);}catch(e){m[k]=Object.assign({},l,c);}n++;});
  ordersOf(m.id).forEach(o=>{if(o.st==='new'||o.st==='delivered')return;if((o.lines||[]).length&&o.lines.every(l=>!itOf(m,l.k)||lnDone(m,l.k))){o.st='delivered';(o.log=o.log||[]).push({ts:now,by:u.id,txt:'Arrived'});}});
  const all=!m.got&&lines(m).some(l=>itOf(m,l.k))&&lines(m).every(l=>!itOf(m,l.k)||lnDone(m,l.k));
  if(all&&!quiet){here(m.id);etaToReq(m.id);return {n,all};}if(all)m.got={by:u.id,at:now};ajTouch(m);etaToReq(m.id);return {n,all};}
/* the items of a request, split the way the page shows them: still to order (by supplier) and already ordered (by supplier) */
function split6(m,C,P){const B=bookC(),EM=estMap(m,B),pd=pkDoc(m.id),pk=(pd&&pd.pick)||{},Qs=s=>C&&C.qs.find(x=>x.sup===s),LM={},T={},Dn={},drafts=ordersOf(m.id).filter(o=>o.st==='new');
  lines(m).forEach(l=>{LM[l.k]=l;});
  lines(m).forEach(l0=>{const k=l0.k;if(!itOf(m,k))return;const s=lnSt(m,k);
    if(s.c!=='asked'){const g=s.o?s.o.sup:(s.c==='arrived'?'_a':s.c==='garage'?'_g':'_o');(Dn[g]=Dn[g]||{sup:g,os:{},items:[]}).items.push({k,s});if(s.o)Dn[g].os[s.o.id]=s.o;return;}
    const dr=drafts.find(o=>(o.lines||[]).some(x=>x.k===k))||null,r=EM[k];
    let sup=dr?dr.sup:'';if(!sup&&pk[k]&&A('psup').some(z=>z.id===pk[k]))sup=pk[k];if(!sup&&P&&P.map[k])sup=P.map[k];if(!sup&&r&&r.best&&r.ok)sup=r.best.sup;
    let pr=null;const q=sup&&Qs(sup),c=q&&C.cell(q,LM[k]);if(c)pr={tot:c.tot,p:c.p,fr:true};else{const e=sup&&r&&r.ok&&r.by.find(z=>z.sup===sup);if(e&&e.tot>0)pr={tot:e.tot,p:e.p,fr:e.fr};}
    const g=T[sup]=T[sup]||{sup,items:[],tot:0,old:0,draft:null};if(dr)g.draft=dr;g.items.push({k,s,pr,dr:!!dr});if(pr){g.tot+=pr.tot;if(!pr.fr)g.old++;}});
  return {todo:Object.values(T).sort((a,b)=>(!a.sup)-(!b.sup)||b.tot-a.tot),done:Object.values(Dn).sort((a,b)=>(a.sup[0]==='_')-(b.sup[0]==='_')),LM};}
/* Idea 7: picking many items */
let SEL=null;const selClear=()=>{SEL=null;};
function sel(what,k){const rid=V&&V.tab==='req'?V.a:'',m=reqs().find(x=>x.id===rid);if(!m)return;
  if(what==='on'){SEL={rid,on:{}};EDITK='';}else if(what==='off')SEL=null;else if(!SEL||SEL.rid!==rid)return;
  else if(what==='t'){if(SEL.on[k])delete SEL.on[k];else SEL.on[k]=1;}
  else if(what==='all'){const ks=lines(m).filter(l=>itOf(m,l.k)).map(l=>l.k),all=ks.every(x=>SEL.on[x]);SEL.on={};if(!all)ks.forEach(x=>SEL.on[x]=1);}
  R(true);}
const selKeys=m=>SEL&&SEL.rid===m.id?lines(m).map(l=>l.k).filter(k=>SEL.on[k]&&itOf(m,k)):[];
function garSup(){let g=GAR();if(!g){g={id:uid('ps'),name:'Garage',via:'phone',email:'',phone:'',rep:'',acct:'',cut:'',sameDay:'',note:'',ts:Date.now()};A('psup').push(g);}return g;}
function bulk(what){const m=SEL&&reqs().find(x=>x.id===SEL.rid);if(!m)return;const ks=selKeys(m);if(!ks.length){say('Pick the items first');return;}
  const todo=ks.filter(k=>!itOrd(m,k)),wait=ks.filter(k=>itOrd(m,k)&&!lnDone(m,k)),skip=n=>n?' · '+n+' skipped':'';
  if(what==='ord'){if(!todo.length){say('Those are already ordered');return;}ordered(m.id,'','',todo);}
  else if(what==='gar'){if(!todo.length){say('Those are already ordered');return;}const r=placeBy(m,garSup().id,todo,{gar:1});selClear();say(pl(r?r.n:0,'item')+' from the garage'+skip(ks.length-todo.length),'green');R(true);}
  else if(what==='bo'){if(!wait.length){say(todo.length?'Mark them ordered first':'Those already arrived');return;}SX={kind:'bo7',rid:m.id,ks:wait,skip:ks.length-wait.length,day:'',bo:true,ym:TODAY().slice(0,7)};sxDraw();}
  else if(what==='arr'){const open=ks.filter(k=>!lnDone(m,k));if(!open.length){say('Those already arrived');return;}selClear();const r=cameDo(m,open);if(!r.all){say(pl(r.n,'item')+' arrived'+skip(ks.length-open.length),'green');R(true);}}
  else if(what==='to'){if(!todo.length){say('Ordered items stay with their order');return;}SX={kind:'to7',rid:m.id,ks:todo,skip:ks.length-todo.length};sxDraw();}
  else if(what==='rm'){SX={kind:'rm7',rid:m.id,ks};sxDraw();}}
/* the sheets of the four ideas: SXX draws one, SXA is what its buttons do */
const ckRow=(on,act,inner)=>'<div class="r pk ck7'+(on?' on':'')+'" onclick="'+act+'"><i class="cb'+(on?' on':'')+'"></i>'+inner+'</div>';
const qtyOf=(m,k)=>{const l=lines(m).find(x=>x.k===k);if(!l)return ['','',''];const d=QN(l);let u=d[1];try{u=u?(mcUnitL(u)||u):'';}catch(e){}return [d[0],u,d[2]];};
function mvRows(S,m){const C=compare(m),L0=C.L.find(x=>x.k===S.k),r=estMap(m,bookC())[S.k],pr={},used={},w=norm(S.q).split(' ').filter(Boolean),hit=s=>{const n=norm(s);return w.every(x=>n.indexOf(x)>=0);};
  C.qs.forEach(q=>{const c=L0&&C.cell(q,L0);if(c)pr[q.sup]={tot:c.tot,p:c.p,ts:q.ts||0,fr:true,qt:1};});if(r&&r.ok)r.by.forEach(e=>{if(!pr[e.sup]&&e.tot>0)pr[e.sup]={tot:e.tot,p:e.p,ts:e.ts,fr:e.fr};});
  A('po').forEach(o=>{if(o.st!=='new')used[o.sup]=(used[o.sup]||0)+1;});const all=SUPS().filter(s=>norm(s.name)!=='garage'&&hit(s.name));
  const a=all.filter(s=>pr[s.id]).sort((x,y)=>pr[x.id].p-pr[y.id].p),b=all.filter(s=>!pr[s.id]).sort((x,y)=>(used[y.id]||0)-(used[x.id]||0)||String(x.name).localeCompare(String(y.name)));
  const one=(s,i)=>{const p=pr[s.id];return '<div class="r pk'+(S.cur===s.id?' on':'')+'" onclick="P31.sx(\'mvs\','+Jq(s.id)+')"><div><b>'+esc(s.name)+'</b><div class="s">'+(p?$m(p.p)+' each · '+(p.qt?'quote':p.fr?day(p.ts):'<span style="color:var(--a);font-weight:600">old, '+day(p.ts)+'</span>')+(i===0&&a.length>1?' · <span style="color:var(--g);font-weight:700">cheapest</span>':''):(used[s.id]?pl(used[s.id],'order')+' so far':'no price for this item'))+'</div></div>'+(p?'<b class="rt" style="align-self:center">'+$m(p.tot)+'</b>':'')+'<i class="rd"></i></div>';};
  return (a.length?'<div class="sxl">Has a price for it, cheapest first</div>'+a.map(one).join(''):'')+(b.length?'<div class="sxl">'+(a.length?'The other suppliers':'Suppliers, most used first')+'</div>'+b.map(s=>one(s,-1)).join(''):'')
    +(!a.length&&!b.length?none('No supplier with that name.'):'')+(w.length?'':'<div class="sxl">No order needed</div><div class="r pk" onclick="P31.sx(\'mvg\')"><div><b>From the garage</b><div class="s">We have it, nothing to buy</div></div><i class="rd"></i></div>');}
const SXX={
  mv:(S,m)=>{const d=qtyOf(m,S.k);return sxFrame('Who gets this item?',esc((d[0]+' '+d[1]).trim()+' · '+String(d[2]).slice(0,60)),'<input class="sr sxi" type="search" placeholder="Search a supplier" autocomplete="off" value="'+esc(S.q||'')+'" oninput="P31.sx(\'mvq\',this.value)"><div id="p31mvl">'+mvRows(S,m)+'</div>');},
  of:(S,m)=>{const ex=ordersOf(m.id).filter(z=>z.sup===S.sup&&z.self&&z.st!=='new'&&z.st!=='delivered'&&!z.inv)[0];
    return sxFrame('Ordered from '+shortS(S.sup),pl(S.keys.length,'item')+' · '+esc(jobOf(m))+(S.tot>0?' · about '+$m(S.tot):'')+(ex?'<br>Added to order '+esc(ex.no||'')+', the one you already have there':'<br>One order for all of them'),
      '<div class="sxl">Order or confirmation number</div><input class="sr sxi" id="p31sno" placeholder="Optional" autocomplete="off" value="'+esc(S.no)+'" oninput="P31.sx(\'no\',this.value)"><div class="sxl" style="margin-top:16px">Arriving, if you know the day</div>'+etaH(S),
      '<button class="bt p wd" onclick="P31.sx(\'save\')">Save</button>');},
  came:(S,m)=>{const ks=cameKeys(m,S.scope),n=ks.filter(k=>S.on[k]).length,sp=S.scope&&S.scope.indexOf('g:')!==0?A('po').find(o=>o.id===S.scope):null,g=S.scope&&S.scope.indexOf('g:')===0?S.scope.split('|')[1]:sp?sp.sup:'';
    if(!ks.length)return sxFrame('What came?',esc(jobOf(m)),none('Nothing is on the way for this request.')+(m.got?'':'<button class="bt wd" style="margin-top:8px" onclick="P31.sx(\'whole\')">The whole request is here</button>'));
    return sxFrame('What came?',esc(jobOf(m))+(g?' · '+esc(shortS(g)):''),'<button class="bt p wd" onclick="P31.sx(\'cameall\')">Everything came · '+pl(ks.length,'item')+'</button><div class="sxl">Or tick only what came</div>'
      +ks.map(k=>{const d=qtyOf(m,k),s=lnSt(m,k);return ckRow(!!S.on[k],'P31.sx(\'ck\','+Jq(k)+')','<b class="q4">'+esc(d[0])+(d[1]?'<small> '+esc(d[1])+'</small>':'')+'</b><div style="flex:1;min-width:0"><b>'+esc(d[2])+'</b><div class="s">'+(s.o?esc(shortS(s.o.sup))+' · ':'')+esc(s.t)+'</div></div>');}).join(''),
      '<div class="bts" style="flex:0 0 auto"><button class="bt'+(n?' dkb':'')+'" style="flex:1" onclick="P31.sx(\'camesave\')">'+(n?'Save · '+n+' came':'Tick the ones that came')+'</button></div>'+(S.scope||m.got?'':'<button class="lk7" onclick="P31.sx(\'whole\')">The whole request is here</button>'));},
  bo7:(S,m)=>sxFrame('Back order',pl(S.ks.length,'item')+' · '+esc(jobOf(m))+(S.skip?' · '+S.skip+' not ordered yet, skipped':''),etaH(S),'<button class="bt p wd" onclick="P31.sx(\'save\')">Save</button>'),
  rm7:(S,m)=>sxFrame('Remove '+pl(S.ks.length,'item')+'?',esc(jobOf(m)),S.ks.map(k=>{const d=qtyOf(m,k);return '<div class="r" style="cursor:default"><div><b>'+esc((d[0]+' '+d[1]).trim())+' · '+esc(d[2])+'</b>'+(itOrd(m,k)?'<div class="s">Already ordered. It comes off the list, the order keeps it.</div>':'')+'</div></div>';}).join(''),
      '<div class="bts" style="flex:0 0 auto"><button class="bt p" style="flex:1" onclick="P31.sx(\'rmyes\')">Yes, remove</button><button class="bt" style="flex:1" onclick="P31.sx(\'x\')">Keep them</button></div>'),
  to7:(S,m)=>{const L=reqs().filter(x=>x.id!==m.id&&!isQ(x)&&!x.got&&x.status!=='delivered'&&x.st!=='completed').sort((a,b)=>((b.site===m.site)-(a.site===m.site))||(b.ts||0)-(a.ts||0)).slice(0,30);
    return sxFrame('Move to another request',pl(S.ks.length,'item')+(S.skip?' · '+S.skip+' already ordered, they stay':''),L.length?L.map(x=>'<div class="r" onclick="P31.sx(\'tos\','+Jq(x.id)+')"><div><b>'+esc(jobOf(x))+'</b><div class="s">'+pl(lines(x).filter(l=>itOf(x,l.k)).length,'item')+' · '+esc(who(x.from)||'?')+' · asked '+day(x.ts||0)+(x.site===m.site?' · same job':'')+'</div></div><span class="rt" style="align-self:center">›</span></div>').join(''):none('No other open request to move them to.'));}};
function cameKeys(m,scope){let only=null;if(scope){only={};const os=scope.indexOf('g:')===0?A('po').filter(o=>o.st!=='new'&&o.req+'|'+o.sup===scope.slice(2)):A('po').filter(o=>o.id===scope);os.forEach(o=>(o.lines||[]).forEach(l=>only[l.k]=1));}
  return lines(m).map(l=>l.k).filter(k=>itOf(m,k)&&itOrd(m,k)&&!lnDone(m,k)&&(!only||only[k]));}
const SXA={
  mvq:(S,v)=>{S.q=String(v||'');const m=reqs().find(x=>x.id===S.rid),l=$('p31mvl');if(m&&l)l.innerHTML=mvRows(S,m);},
  mvs:(S,v)=>{const d=pkDoc(S.rid,true);d.pick=d.pick||{};d.pick[S.k]=v;d.ts=Date.now();sv();SX=null;sxDraw();say('Moved to '+shortS(v),'green');R(true);},
  mvg:S=>{const m=reqs().find(x=>x.id===S.rid);if(!m)return;const r=placeBy(m,garSup().id,[S.k],{gar:1});SX=null;sxDraw();if(r)say('1 item from the garage','green');R(true);},
  ck:(S,v)=>{if(S.on[v])delete S.on[v];else S.on[v]=1;sxDraw();},
  cameall:S=>{const m=reqs().find(x=>x.id===S.rid);if(!m)return;const ks=cameKeys(m,S.scope);SX=null;sxDraw();const r=cameDo(m,ks);if(!r.all)say(pl(r.n,'item')+' arrived','green');R(true);},
  camesave:S=>{const m=reqs().find(x=>x.id===S.rid);if(!m)return;const ks=cameKeys(m,S.scope).filter(k=>S.on[k]);if(!ks.length){say('Tick the ones that came');return;}SX=null;sxDraw();const r=cameDo(m,ks);if(!r.all)say(pl(r.n,'item')+' arrived','green');R(true);},
  whole:S=>{const rid=S.rid;SX=null;sxDraw();here(rid);},
  rmyes:S=>{const m=reqs().find(x=>x.id===S.rid);if(!m)return;let n=0;S.ks.forEach(k=>{if(!itOf(m,k))return;try{liSet(m,k,{gone:true});}catch(e){m[k]=Object.assign({},m[k],{gone:true});}n++;});ajTouch(m);SX=null;selClear();sxDraw();say(pl(n,'item')+' removed','green');R(true);},
  tos:(S,v)=>{const m=reqs().find(x=>x.id===S.rid),to=reqs().find(x=>x.id===v);if(!m||!to)return;let n=0;const u=(ME()||{}).id,now=Date.now();
    S.ks.forEach(k=>{const l=itOf(m,k);if(!l||itOrd(m,k))return;const f={t:l.t||'',q:l.q,u:l.u||'pc',mvFrom:m.id};['sid','desc','cu','ai'].forEach(x=>{if(l[x]!=null)f[x]=l[x];});
      try{liNew(to,f);}catch(e){const ords=lines(to).map(z=>+z.ord||0);to['li_'+uid('i')]=Object.assign({done:false,ord:ords.length?Math.max.apply(null,ords)+1:0,by:u,ts:now,rev:0},f);}
      try{liSet(m,k,{gone:true});}catch(e){m[k]=Object.assign({},l,{gone:true});}n++;});
    ajTouch(to);ajTouch(m);SX=null;selClear();sxDraw();say(pl(n,'item')+' moved to '+jobOf(to),'green');R(true);}};
function ofOpen(rid,sup){const m=reqs().find(x=>x.id===rid);if(!m||isQ(m))return;const C=compare(m),g=split6(m,C.qs.length?C:null,C.qs.length?plan(m,C):null).todo.find(x=>x.sup===sup);if(!g||!sup)return;
  const keys=g.items.filter(i=>!i.dr).map(i=>i.k);if(!keys.length)return;SX={kind:'of',rid,sup,keys,tot:g.tot,no:'',day:'',bo:false,ym:TODAY().slice(0,7)};sxDraw();}
function ofSave(){const S=SX,m=S&&reqs().find(x=>x.id===S.rid);if(!m)return;const r=placeBy(m,S.sup,S.keys,{no:S.no,day:S.day,bo:S.bo});SX=null;EDITK='';selClear();sxDraw();
  if(!r){say('That is already ordered');R(true);return;}say(pl(r.n,'item')+' ordered from '+shortS(S.sup)+(r.added?', added to order '+(r.o.no||''):''),'green');R(true);}
function boSave(clear){const S=SX,m=S&&reqs().find(x=>x.id===S.rid);if(!m)return;let n=0;S.ks.forEach(k=>{if(!itOf(m,k))return;const c={eta:S.day||'',bo:!!S.bo};try{liSet(m,k,c);}catch(e){Object.assign(m[k],c);}n++;});
  ajTouch(m);const bo=S.bo,sk=S.skip;SX=null;selClear();sxDraw();say(pl(n,'item')+(bo?' on back order':S.day?' arriving '+dShort(S.day):' saved')+(sk?' · '+sk+' skipped':''),'green');R(true);}
function mvOpen(rid,k){const m=reqs().find(x=>x.id===rid);if(!m||!itOf(m,k)||itOrd(m,k))return;const C=compare(m),S6=split6(m,C.qs.length?C:null,C.qs.length?plan(m,C):null),g=S6.todo.find(x=>x.items.some(i=>i.k===k));SX={kind:'mv',rid,k,q:'',cur:g?g.sup:''};sxDraw();}
function cameOpen(rid,scope){const m=reqs().find(x=>x.id===rid);if(!m)return;SX={kind:'came',rid,scope:scope||'',on:{}};sxDraw();}
/* the list of a request (ideas 6, 7, 8). X = what listSec already worked out. Returns null for a request that only asks for a price: that one keeps the plain list. */
function list6(m,C,P,X){if(isQ(m))return null;const rid=Jq(m.id),S6=split6(m,C,P),selOn=!!(SEL&&SEL.rid===m.id),flat=srcOf(m)==='garage',ar=reqArr(m),np=selOn?selKeys(m).length:0;
  const by={};X.its.forEach(i=>by[i.k]=i);
  const row=(x,todo)=>{const i=by[x.k];if(!i)return '';if(MISS&&X.tk&&i.done)return '';if(EDITK===i.k&&X.ed&&!selOn)return X.rowH(i);const K=Jq(i.k),l=S6.LM[i.k],dq=l?QN(l):[i.q==null?'':i.q,i.u&&i.u!=='pc'?i.u:'',i.t||''],on=selOn&&!!SEL.on[i.k],q=X.N(i.q),pk=X.N(i.pk)||0,pq=X.N(i.pq)||0;
    const more=(i.desc?'<small>'+esc(i.desc)+'</small>':'')+(pk>0&&q!==null&&pk<q?'<small>Picked up '+pk+' of '+q+'</small>':!i.done&&pq>0?'<small>'+pq+' of '+q+' ready</small>':'')+(i.cu?'<small>custom item</small>':'')+(i.rck?'<small style="color:var(--r);font-weight:700">Changed after it was prepared. Please recheck.</small>':'');
    const right=todo?'<div class="p4">'+(x.pr?'<b'+(x.pr.fr?'':' class="old"')+'>'+$m(x.pr.tot)+'</b>':'<small>no price</small>')+'</div>'+(selOn||x.dr||!X.prep?'':'<button class="mv" aria-label="Move to another supplier" onclick="event.stopPropagation();P31.mv('+rid+','+K+')">Move ›</button>'):chip(x.s);
    return '<div class="li4'+(on?' on':'')+'"'+(selOn?' onclick="P31.sel(\'t\','+K+')"':'')+'>'+(selOn?'<i class="cb'+(on?' on':'')+'"></i>':'')+'<b class="q4">'+esc(dq[0])+(dq[1]?'<small> '+esc(X.UL(dq[1]))+'</small>':'')+'</b><div class="n4"'+(!selOn&&X.ed?' onclick="P31.act(\'editk\','+rid+','+K+')"':'')+'>'+esc(dq[2])+(todo?'<div class="st4">'+chip(x.s)+'</div>':'')+more+'</div>'+right+'</div>';};
  const selB=selOn?'<button class="sl7" onclick="P31.sel(\'all\')">Select all</button><button class="sl7" onclick="P31.sel(\'off\')">Done</button>':(X.prep&&ar.n?'<button class="sl7" onclick="P31.sel(\'on\')">Select</button>':'');
  const hd=sec('The list',(selOn?np+' picked':ar.a&&ar.a<ar.n?ar.a+' of '+ar.n+' arrived':pl(ar.n,'item'))+selB);
  let h=C?'<div class="hd7"><span>'+(selOn?np+' picked':'Tap an item to change it')+'</span><span>'+selB+'</span></div>':'';
  if(!ar.n)h+='<div class="c">'+none('No items yet.')+'</div>';
  if(flat){const all=[];S6.todo.forEach(g=>g.items.forEach(x=>all.push(x)));S6.done.forEach(g=>g.items.forEach(x=>all.push(x)));const ord={};lines(m).forEach((l,n)=>ord[l.k]=n);all.sort((a,b)=>ord[a.k]-ord[b.k]);
    if(all.length)h+='<div class="c g6">'+all.map(x=>row(x,false)).join('')+'</div>';}
  else{let sum=0,ng=0;S6.todo.forEach(g=>{sum+=g.tot;if(g.sup)ng++;const nm=g.sup?SUP(g.sup).name:'No price yet',n=g.items.length;
      h+='<div class="c g6"><div class="g6h"><div><b>'+esc(nm)+'</b><small>'+pl(n,'item')+(g.draft?' · order made, not sent yet':g.sup?'':' · move them to a supplier, or ask')+'</small></div>'+(g.tot>0?'<div class="g6t"><small>about</small><b>'+$m(g.tot)+'</b></div>':'')+'</div>'
        +g.items.map(x=>row(x,true)).join('')+(g.old?'<div class="note a">'+(g.old===1?'1 of these prices is':g.old+' of these prices are')+' older than 60 days</div>':'')
        +(selOn?'':g.draft?'<button class="bt wd g6b" onclick="'+go('send',"'"+g.draft.id+"'")+'">Send the order</button>':g.sup?(X.prep?'<button class="bt dkb wd g6b" onclick="P31.of('+rid+','+Jq(g.sup)+')"><span>Ordered from '+esc(shortS(g.sup))+'</span></button>':''):'<button class="bt wd g6b" onclick="'+go('ask',"'"+m.id+"'")+'">Ask for prices</button>')+'</div>';});
    if(S6.todo.length&&sum>0)h+='<div class="key" style="margin:0 6px 4px">Together about '+$m(sum)+' by our last prices'+(ng>1?'. One order per supplier, not one per item.':'.')+'</div>';
    if(S6.done.length){if(S6.todo.length)h+=sec('Ordered',ar.w?pl(ar.w,'item')+' on the way':'all arrived');
      S6.done.forEach(g=>{const os=Object.values(g.os),nm=g.sup==='_a'?'Arrived':g.sup==='_g'?'From the garage':g.sup==='_o'?'Marked ordered':SUP(g.sup).name,o=os[0];
        h+='<div class="c g6"><div class="g6h"><div><b>'+esc(nm)+'</b><small>'+pl(g.items.length,'item')+(os.length===1?' · order '+esc(o.no||''):os.length>1?' · '+os.length+' orders':'')+'</small></div>'+(os.length&&!selOn?'<button class="mv" onclick="'+(os.length===1?go('order',"'"+o.id+"'"):go('order',"'g:"+m.id+'|'+g.sup+"'"))+'">Order ›</button>':'')+'</div>'+g.items.map(x=>row(x,false)).join('')+'</div>';});}}
  if(selOn)h+='<div class="bar7"><b>'+(np?pl(np,'item')+' picked':'Pick the items')+'</b><small>'+(np?'What happened to them?':'Tap the items above, then say what happened to them')+'</small><div class="b7g"><button class="b7 p fw" onclick="P31.bulk(\'ord\')">Ordered from…</button><button class="b7" onclick="P31.bulk(\'gar\')">From the garage</button><button class="b7" onclick="P31.bulk(\'bo\')">Back order</button><button class="b7" onclick="P31.bulk(\'arr\')">Arrived</button><button class="b7 o" onclick="P31.bulk(\'rm\')">Remove</button><button class="b7 fw" onclick="P31.bulk(\'to\')">Move to another request</button></div></div>';
  else h+='<div class="c" style="padding-top:12px;padding-bottom:10px">'+(X.ed?'<div class="wr" style="margin-top:0"><textarea id="p31new" class="i" rows="1" placeholder="Type materials, one per line, like 25x 3-way switches" style="border-radius:14px"></textarea><button aria-label="Add" onclick="P31.act(\'add\','+rid+')">+</button></div>':'')
    +'<div class="bts">'+(X.ed?'<button class="bt" onclick="P31.act(\'pickm\','+rid+')">Add from the material list</button><button class="bt" onclick="P31.act(\'custom\','+rid+')">Add a custom item</button>':'')
    +(X.tk?'<button class="bt" onclick="P31.act(\'miss\','+rid+')">'+(MISS?'Show all items':'Show missing only')+'</button>':'')
    +(X.canPu&&X.its.some(i=>(X.N(i.pk)||0)<(X.N(i.q)||1))?'<button class="bt" onclick="P31.act(\'pu\','+rid+')">'+esc(X.puL)+'</button>':'')+(X.mgr?'<button class="bt" onclick="P31.act(\'man\','+rid+')">Manage materials</button>':'')+'</div></div>';
  return {hd,h};}
/* sheets */
let SX=null,HOMEQ=false,PRICING='';
function calH(S,min){const a=S.ym.split('-'),y=+a[0],mo=+a[1],first=new Date(y,mo-1,1),n=new Date(y,mo,0).getDate(),t=TODAY();let c='';for(let i=0;i<first.getDay();i++)c+='<span></span>';
  for(let d=1;d<=n;d++){const v=y+'-'+pad2(mo)+'-'+pad2(d),sat=new Date(y,mo-1,d).getDay()===6,off=!!min&&v<min;c+='<button class="'+(v===S.day?'on':'')+(v===t?' td':'')+(sat?' sat':'')+'"'+(off?' disabled':'')+' onclick="P31.sx(\'day\',\''+v+'\')">'+d+'</button>';}
  return '<div class="calh"><button aria-label="Previous month" onclick="P31.sx(\'mo\',-1)">‹</button><b>'+first.toLocaleDateString('en-US',{month:'long',year:'numeric'})+'</b><button aria-label="Next month" onclick="P31.sx(\'mo\',1)">›</button></div><div class="calw">'+['Su','Mo','Tu','We','Th','Fr','Sa'].map(w=>'<span>'+w+'</span>').join('')+'</div><div class="calg">'+c+'</div>';}
const wkY=w=>{const d=new Date();d.setDate(d.getDate()+7*w);return ymd(d);};
function etaH(S){return '<div class="sxl">Weeks from today</div><div class="chs">'+[1,2,4,6,8,12].map(w=>'<button class="'+(S.day===wkY(w)?'on':'')+'" onclick="P31.sx(\'wk\','+w+')">'+w+'</button>').join('')+'</div>'+calH(S,TODAY())
   +'<div class="swr" onclick="P31.sx(\'bo\')"><div><b>Back ordered</b><small>The supplier does not have it now</small></div><i class="tog'+(S.bo?' on':'')+'"></i></div>';}
const sxFrame=(title,sub,body,foot)=>'<div class="shbg" onclick="P31.sx(\'x\')"></div><div class="sh sx" role="dialog" aria-label="'+esc(title)+'"><div class="gr" onclick="P31.sx(\'x\')"></div><div class="shh"><div><b>'+esc(title)+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div><button class="x" aria-label="Close" onclick="P31.sx(\'x\')">✕</button></div><div class="shl" id="p31sxl">'+body+'</div>'+(foot||'')+'</div>';
function sxDraw(){const el=$('p31sx');if(!el)return;if(!SX){if(el.innerHTML)el.innerHTML='';return;}const old=$('p31sxl'),y=old?old.scrollTop:0,S=SX,m=reqs().find(x=>x.id===S.rid);let h='';
  if(S.kind==='sup'){const used={};A('po').forEach(o=>{if(o.st!=='new')used[o.sup]=(used[o.sup]||0)+1;});const Ls=SUPS().slice().sort((a,b)=>(used[b.id]||0)-(used[a.id]||0)||String(a.name).localeCompare(String(b.name)));
    const n=(S.keys||[]).length,one=n===1&&m&&itOf(m,S.keys[0]);
    const rows=Ls.map(s=>{const bits=[S.rec===s.id?'<span class="tg g">Recommended</span>':'',used[s.id]?used[s.id]+' order'+(used[s.id]===1?'':'s'):''].filter(Boolean).join(' ');
        return '<div class="r pk'+(!S.other&&S.sup===s.id?' on':'')+'" onclick="P31.sx(\'sup\',\''+esc(s.id)+'\')"><div><b>'+esc(s.name)+'</b>'+(bits?'<div class="s">'+bits+'</div>':'')+'</div><i class="rd"></i></div>';}).join('')
      +'<div class="r pk'+(S.other?' on':'')+'" onclick="P31.sx(\'other\')"><div><b>Other…</b><div class="s">A store that is not on the list</div></div><i class="rd"></i></div>'
      +(S.other?'<input class="sr sxi" id="p31son" placeholder="Name of the store" autocomplete="off" value="'+esc(S.name)+'" oninput="P31.sx(\'name\',this.value)"><label class="ckl"><input type="checkbox"'+(S.add?' checked':'')+' onchange="P31.sx(\'add\',this.checked)"> Add it to my suppliers</label>':'')
      +'<div class="fold" style="margin-top:8px" onclick="P31.sx(\'det\')"><b>Add details</b><span>'+(S.det?'⌃':(S.no||S.day||S.bo?[S.no?'number':'',S.day?'expected '+dY(S.day):'',S.bo?'back ordered':''].filter(Boolean).join(', '):'order number, expected date')+' ›')+'</span></div>'
      +(S.det?'<div class="sxl">Order or confirmation number</div><input class="sr sxi" id="p31sno" placeholder="Optional" autocomplete="off" value="'+esc(S.no)+'" oninput="P31.sx(\'no\',this.value)"><div class="sxl" style="margin-top:16px">Expected date</div>'+etaH(S):'');
    h=sxFrame('Where did you order it?',one?esc(String(one.t||'').slice(0,60)):n+' item'+(n===1?'':'s')+(m?' · '+esc(jobOf(m)):''),rows,'<button class="bt p wd" onclick="P31.sx(\'save\')">Save</button>');}
  else if(S.kind==='eta'){const l=m&&itOf(m,S.k),others=m?lines(m).filter(x=>x.k!==S.k&&itOrd(m,x.k)&&itOf(m,x.k)&&!itHere(m,itOf(m,x.k))).length:0;
    h=sxFrame('Expected date',esc(String((l&&l.t)||'').slice(0,60)),etaH(S)+(others?'<div class="swr" onclick="P31.sx(\'all\')"><div><b>Same for the other '+others+' ordered item'+(others===1?'':'s')+'</b><small>On this request</small></div><i class="tog'+(S.all?' on':'')+'"></i></div>':''),
      '<div class="bts"><button class="bt p" style="flex:1" onclick="P31.sx(\'save\')">Save</button>'+(l&&(l.eta||l.bo)?'<button class="bt" onclick="P31.sx(\'clear\')">Clear</button>':'')+'</div>');}
  else if(S.kind==='dt'){if(S.tl){let r='';for(let mn=360;mn<=1200;mn+=30){const v=pad2(Math.floor(mn/60))+':'+pad2(mn%60);r+='<div class="r pk'+(S.time===v?' on':'')+'" data-t="'+v+'" onclick="P31.sx(\'time\',\''+v+'\')"><div><b>'+hm(v)+'</b></div><i class="rd"></i></div>';}
      h=sxFrame('Pick a time','',r,'<button class="bt wd" onclick="P31.sx(\'tl\')">Back to the day</button>');}
    else{const T=['08:00','12:00','15:00'],oth=T.indexOf(S.time)<0;
      h=sxFrame(S.fn==='need'?'Needed at the job':'Arrives',m?esc(jobOf(m)):'',calH(S,'')+'<div class="sxl" style="margin-top:14px">Time</div><div class="chs t">'+T.map(v=>'<button class="'+(S.time===v?'on':'')+'" onclick="P31.sx(\'time\',\''+v+'\')">'+hm(v)+'</button>').join('')+'<button class="'+(oth?'on':'')+'" onclick="P31.sx(\'tl\')">'+(oth?hm(S.time):'Other time')+'</button></div>',
        '<div class="bts"><button class="bt p" style="flex:1" onclick="P31.sx(\'save\')">Save</button>'+(S.had?'<button class="bt" onclick="P31.sx(\'clear\')">No time</button>':'')+'</div>');}}
  if(SXX[S.kind]&&m)h=SXX[S.kind](S,m);el.innerHTML=h;const nl=$('p31sxl');if(nl&&y)nl.scrollTop=y;
  if(S.kind==='dt'&&S.tl&&nl){try{const r=nl.querySelector('.on')||nl.querySelector('[data-t="08:00"]');if(r)nl.scrollTop=Math.max(0,r.offsetTop-nl.offsetTop-nl.clientHeight/2+r.offsetHeight/2);}catch(e){}}}
function sx(what,v){if(what==='x'){SX=null;sxDraw();return;}const S=SX;if(!S)return;if(SXA[what]){SXA[what](S,v);return;}
  switch(what){case 'mo':{const a=S.ym.split('-'),x=new Date(+a[0],+a[1]-1+v,1);S.ym=x.getFullYear()+'-'+pad2(x.getMonth()+1);break;}
    case 'day':S.day=(S.kind!=='dt'&&S.day===v)?'':v;break;case 'wk':S.day=wkY(v);S.ym=S.day.slice(0,7);break;case 'bo':S.bo=!S.bo;break;
    case 'time':S.time=v;S.tl=false;break;case 'tl':S.tl=!S.tl;break;case 'sup':S.sup=v;S.other=false;break;case 'other':S.other=true;break;
    case 'name':S.name=String(v||'');return;case 'no':S.no=String(v||'');return;case 'add':S.add=!!v;return;case 'det':S.det=!S.det;break;case 'all':S.all=!S.all;break;
    case 'save':sxSave();return;case 'clear':sxSave(true);return;default:return;}
  sxDraw();if(what==='other'){try{const i=$('p31son');if(i)i.focus();}catch(e){}}}
function sxSave(clear){const S=SX;if(!S)return;const m=reqs().find(x=>x.id===S.rid);
  if(S.kind==='sup'){supSave();return;}if(S.kind==='of'){ofSave();return;}if(S.kind==='bo7'){boSave();return;}
  if(S.kind==='eta'){if(!m)return;const ks=[S.k].concat(S.all?lines(m).filter(x=>x.k!==S.k&&itOrd(m,x.k)&&itOf(m,x.k)&&!itHere(m,itOf(m,x.k))).map(x=>x.k):[]);
    ks.forEach(k=>{if(!itOf(m,k))return;const c=clear?{eta:'',bo:false}:{eta:S.day||'',bo:!!S.bo};try{liSet(m,k,c);}catch(e){Object.assign(m[k],c);}});ajTouch(m);SX=null;sxDraw();say(clear?'Expected date cleared':'Saved','green');R(true);return;}
  if(S.kind==='dt'){let ts=0;if(!clear){if(!S.day){say('Pick a day first');return;}ts=new Date(S.day+'T'+(S.time||'08:00')+':00').getTime();if(!isFinite(ts)){say('Pick a day first');return;}}
    const fn=S.fn,id=S.id;SX=null;sxDraw();if(fn==='need')setNeed(id,ts);else setEta(id,ts);}}
/* "Where did you order it?" — one sheet for both ways of saying it is ordered: one item (or the items left) on a request, and an order that was placed by hand instead of sent from here */
function ordered(rid,k,oid,sel){const m=reqs().find(x=>x.id===rid);if(!m)return;if(isQ(m)){say('This is only a price. Tap "Order it now" first.');return;}
  const C=compare(m),P=C.qs.length?plan(m,C):null;let keys=null,rec='';
  if(oid){const o=A('po').find(x=>x.id===oid);if(!o)return;rec=o.sup;keys=(o.lines||[]).map(l=>l.k);}
  else{const draft=x=>ordersOf(m.id).some(o=>o.st==='new'&&(o.lines||[]).some(l=>l.k===x));keys=(sel&&sel.length?sel:k?[k]:C.L.map(l=>l.k).filter(x=>!draft(x))).filter(x=>!itOrd(m,x));if(!keys.length){say('That is already ordered');return;}
    if(P){const c={};keys.forEach(x=>{const s=P.map[x];if(s)c[s]=(c[s]||0)+1;});rec=Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||'';}}
  SX={kind:'sup',rid,keys,oid:oid||'',sup:rec,rec,other:false,name:'',add:true,det:false,no:'',day:'',bo:false,ym:TODAY().slice(0,7)};sxDraw();}
function supSave(){const S=SX,m=S&&reqs().find(x=>x.id===S.rid);if(!m)return;let sid=S.other?'':S.sup;const me=(ME()||{}).id,now=Date.now();
  if(S.other){const nm=String(S.name||'').trim();if(!nm){say('Type the name of the store');return;}const ex=A('psup').find(s=>norm(s.name)===norm(nm));
    if(ex){sid=ex.id;if(S.add&&ex.hid)ex.hid=0;}
    else{const s={id:uid('ps'),name:nm,via:'phone',email:'',phone:'',rep:'',acct:'',cut:'',sameDay:'',note:'',ts:now};if(!S.add)s.hid=1;A('psup').push(s);sid=s.id;}}   /* the same record the Suppliers page makes; not added = kept only so the order can name the store */
  if(!sid){say('Pick where you ordered it');return;}
  const C=compare(m),q=C.qs.find(x=>x.sup===sid),price=l=>{const L0=C.L.find(x=>x.k===l.k),c=q&&L0&&C.cell(q,L0);return c?{p:c.p,tot:c.tot}:{p:0,tot:0};};let o,ks;
  if(S.oid){o=A('po').find(x=>x.id===S.oid);if(!o)return;o.log=o.log||[];
    if(o.sup!==sid){const was=SUP(o.sup).name;o.sup=sid;o.lines=(o.lines||[]).map(l=>Object.assign({},l,price(l)));o.fee=num(q&&q.fee);o.quote=q?q.id:null;o.log.push({ts:now,by:me,txt:'Ordered from '+SUP(sid).name+' instead of '+was});}
    if(o.st==='new'){o.st='ordered';o.via='phone';o.sentAt=now;o.log.push({ts:now,by:me,txt:'Ordered by '+VIA.phone});}o.self=1;ks=(o.lines||[]).map(l=>l.k);}
  else{const r=placeBy(m,sid,S.keys,{no:S.no,day:S.day,bo:S.bo});SX=null;EDITK='';selClear();sxDraw();if(!r){say('That is already ordered');R(true);return;}   /* 12/27: one order per supplier and request (placeBy) */
    say(pl(r.n,'item')+' ordered from '+shortS(sid)+(r.added?', added to order '+(r.o.no||''):''),'green');R(true);return;}
  if(String(S.no||'').trim()){o.cnf=String(S.no).trim();o.log.push({ts:now,by:me,txt:'Confirmation '+o.cnf});}
  markOrdered(m,ks,{eta:S.day,bo:S.bo});
  /* the men see "Ordered" once everything on the request is ordered (the same fields an order sent from here writes) */
  if(TOUCH_REQ&&m.status==='open'&&lines(m).every(l=>itOrd(m,l.k))){m.status='ordered';m.st='ordered';m.stAt=now;m.stBy=me;}
  ajTouch(m);const wasO=S.oid;SX=null;EDITK='';sxDraw();say('Ordered from '+SUP(sid).name,'green');
  if(wasO){const nx=ordersOf(m.id).find(x=>x.st==='new');nav(nx?'send':'order',nx?nx.id:o.id);}else R(true);}
function etaOpen(rid,k){const m=reqs().find(x=>x.id===rid),l=m&&itOf(m,k);if(!l)return;SX={kind:'eta',rid,k,day:l.eta||'',bo:!!l.bo,ym:(l.eta||TODAY()).slice(0,7),all:false};sxDraw();}
function dtOpen(fn,id){let ts=0,rid='';if(fn==='need'){const m=reqs().find(x=>x.id===id);if(!m)return;ts=+m.needAt||0;rid=id;}else{const o=A('po').find(x=>x.id===id);if(!o)return;ts=+o.eta||0;rid=o.req||'';}
  const d=ts?new Date(ts):null;SX={kind:'dt',fn,id,rid,day:d?ymd(d):'',time:d?pad2(d.getHours())+':'+pad2(d.getMinutes()):'08:00',ym:(d?ymd(d):TODAY()).slice(0,7),had:!!ts,tl:false};sxDraw();}
/* "Price is ready": Menachem writes the price to the person who asked in the request's own messages; only when that message is sent is the price marked ready */
function priceReady(rid){const m=reqs().find(x=>x.id===rid);if(!m||!isQ(m))return;if(!(V.tab==='req'&&V.a===rid))nav('req',rid);PRICING=rid;CHAT=rid;chatDraw(true);
  const ta=$('p31m');if(ta){if(!ta.value.trim())ta.value='The price is ready: ';try{ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);}catch(e){}}}
function orderNow(rid){try{P11.orderNow(rid);}catch(e){console.warn('p31 orderNow',e);}}
function quoteCard(m){const L=lines(m),pr=!!m.qdone;return '<div class="card" onclick="'+go('req',"'"+m.id+"'")+'">'+ring(pr?2:1,2,pr?'var(--ink)':'#f0a31c')+'<div class="n"><b>'+esc(jobOf(m))+'</b><span class="pill" style="background:var(--soft);color:var(--mut)">Price only</span><small>'+L.length+' item'+(L.length===1?'':'s')+' · asked by '+esc(who(m.from)||'?')+'</small></div><div class="dl"><i class="'+(pr?'g':'')+'">'+(pr?'Priced · waiting for a yes':'Needs a price')+'</i><span>'+agoT(pr?(+m.qdone.at||Date.now()):(m.ts||Date.now()))+'</span></div></div>';}

/* ───── the Material page IS Purchasing for the owner and WHO: it is drawn inside the page, under the app's own top bar; the app's bottom bar stays too ───── */
let CUR='';
function newReq(){try{openMat();}catch(e){}}
function ensure(){try{if(!OK()){if(document.getElementById('p31h'))close();return;}if(CUR!=='mat')return;if(!document.getElementById('p31h')||!SR)open(V&&V.tab?undefined:'home');}catch(e){}}
function onTab(name){CUR=name||'';if(name!=='mat')return;if(!OK()){if(document.getElementById('p31h'))close();return;}if(!document.getElementById('p31h')||!SR)open('home');else{V={tab:'home'};HIST=[];R();}}
let RT=0;const later=()=>{clearTimeout(RT);RT=setTimeout(()=>{try{const ae=SR&&SR.activeElement;if(SR&&CUR==='mat'&&document.getElementById('p31h')&&!(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)))R(true);}catch(e){}},120);};
function hook(){const wrap=(get,set,after)=>{try{const g=get();if(typeof g!=='function'||g.__p31)return;const f=function(){const a0=arguments[0];const x=g.apply(this,arguments);try{after(a0);}catch(e){}return x;};f.__p31=1;set(f);}catch(e){}};
  wrap(()=>typeof goTab==='function'?goTab:null,f=>{goTab=f;window.goTab=f;},onTab);
  wrap(()=>typeof renderMat==='function'?renderMat:null,f=>{renderMat=f;window.renderMat=f;},()=>{ensure();later();});
  wrap(()=>typeof save==='function'?save:null,f=>{save=f;window.save=f;},later);
  wrap(()=>typeof setRole==='function'?setRole:null,f=>{setRole=f;window.setRole=f;},()=>setTimeout(ensure,50));
  try{if(!hook.mo){hook.mo=new MutationObserver(()=>{if(SR)R(true);});hook.mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});}}catch(e){}}
// Baruch 12/17: a paper opens in the app's own viewer. The files are private — a plain link to a new tab is refused by the server.
const paper=u=>{if(!u||typeof EX_view!=='function')return;EX_view(u,'Paper',/\.(jpe?g|png|gif|webp|heic)(\?|$)/i.test(u)?'img':'pdf');};
/* 12/21 Menachem: a request opened from his tasks or a notification opened the old request page — send it to the new Purchasing request */
(function hookOL(){if(typeof openList!=='function'){setTimeout(hookOL,500);return;}if(openList.__p31)return;const _ol=openList;
  const f=function(c,id){try{if(c==='mats'&&id&&OK()&&reqs().some(x=>x.id===id)){try{goTab('mat');}catch(e){}setTimeout(()=>nav('req',id),80);return;}}catch(e){}return _ol.apply(this,arguments);};
  f.__p31=1;f.__p11=_ol.__p11||0;/* so the Material page does not wrap it a second time */window.openList=f;})();
window.P31={of:ofOpen,mv:mvOpen,came:cameOpen,sel,bulk,arrQ,cancelReq,pm:v=>{PM=v;R(true);},ps:v=>{PS=v;R(true);},sx,ordered,eta:etaOpen,dt:dtOpen,priceReady,orderNow,homeq:v=>{HOMEQ=!!v;R(true);},here,arrAdd,arrRm,arrView,forPick,forAdd,forRm,forQ:v=>{FORQ=v;const l=$('p31pl');if(l)l.innerHTML=forRows();},paper,art:{bulb:BULB,bg:BULBBG},open,close,x:xit,go:nav,act,chat:chatToggle,view:(rid,v)=>{VIEW[rid]=v;EDITK='';R(true);},fold:(rid,k)=>{OPENS[rid+k]=!OPENS[rid+k];R(true);},pick,pickAll,unpick,order,setNeed,setEta,say:sayMsg,asked,newReq,gar:()=>{try{garOpen();}catch(e){}},reread:id=>{const m=reqs().find(x=>x.id===id);if(m)readPapers(m,true);},q:v=>{SQ=v.trim();R(true);},saveQuote,delQuote,sent,setSt,delOrder,saveInv,credit,accept,saveSup,read,copy:id=>{const m=reqs().find(x=>x.id===id);if(m)clip(askText(m,lines(m)));},_:{lnSt,reqArr,split6,ordGroups,placeBy,sel:()=>SEL,compare,plan,lines,book,OK,needAt,orderBy,stage,expOf,itOrd,root:()=>SR,sx:()=>SX}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hook);else hook();setTimeout(hook,1500);
})();
