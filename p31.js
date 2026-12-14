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
let V={tab:'home'},SQ='';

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

/* ───── shell: Electrix Purchasing (12/13 Baruch: look 2 — charcoal top, red, the bulb, an X and no back button) ───── */
const BULB='<svg viewBox="56.6 18.2 16.8 17.8" width="28" height="28" style="display:block;flex:0 0 auto"><path fill="#e92c2b" d="M 64.28125 22.484375 C 62.390625 22.421875 60.808594 23.910156 60.746094 25.796875 C 60.738281 25.988281 60.890625 26.148438 61.082031 26.15625 C 61.277344 26.164062 61.4375 26.011719 61.445312 25.816406 C 61.492188 24.316406 62.753906 23.132812 64.257812 23.179688 C 64.449219 23.1875 64.613281 23.035156 64.617188 22.84375 C 64.625 22.652344 64.472656 22.488281 64.28125 22.484375 "/><path fill="#e92c2b" d="M 71.378906 27.757812 C 71.371094 27.992188 71.175781 28.175781 70.941406 28.167969 C 70.703125 28.160156 70.519531 27.964844 70.527344 27.730469 L 70.632812 24.496094 C 70.640625 24.261719 70.835938 24.078125 71.070312 24.085938 C 71.304688 24.09375 71.492188 24.289062 71.484375 24.523438 Z M 70.113281 27.792969 C 70.105469 27.980469 69.953125 28.136719 69.761719 28.140625 C 67.226562 28.238281 66.800781 30.382812 64.03125 30.292969 C 61.605469 30.214844 59.707031 28.1875 59.785156 25.765625 C 59.863281 23.34375 61.890625 21.441406 64.3125 21.519531 C 67.097656 21.609375 67.371094 23.777344 69.894531 24.035156 C 70.085938 24.054688 70.226562 24.21875 70.21875 24.40625 Z M 71.875 25.210938 C 71.835938 24.542969 71.753906 23.902344 71.59375 23.308594 C 71.59375 23.285156 71.589844 23.265625 71.574219 23.242188 C 70.695312 19.960938 68.128906 17.886719 64.746094 17.675781 C 64.578125 17.660156 64.410156 17.652344 64.234375 17.652344 L 64.125 17.652344 C 63.949219 17.652344 63.785156 17.660156 63.613281 17.675781 C 60.355469 17.882812 57.863281 19.8125 56.882812 22.886719 C 56.839844 23.023438 56.800781 23.167969 56.769531 23.308594 C 56.5625 24.105469 56.445312 24.972656 56.445312 25.90625 C 56.445312 26.839844 56.5625 27.707031 56.769531 28.503906 C 56.820312 28.699219 56.871094 28.886719 56.9375 29.074219 C 56.941406 29.113281 56.957031 29.144531 56.96875 29.183594 C 56.996094 29.273438 57.027344 29.359375 57.070312 29.449219 C 58.167969 32.261719 60.613281 33.996094 63.75 34.152344 C 63.886719 34.160156 64.023438 34.160156 64.160156 34.160156 C 64.3125 34.160156 64.464844 34.152344 64.613281 34.152344 C 67.792969 33.992188 70.273438 32.203125 71.34375 29.3125 C 71.386719 29.183594 71.433594 29.0625 71.472656 28.925781 C 71.515625 28.789062 71.5625 28.652344 71.59375 28.503906 C 71.6875 28.15625 71.753906 27.792969 71.804688 27.417969 Z M 71.875 25.210938 "/></svg>';
const CSS=`#p31{position:fixed;inset:0;z-index:99990;background:#f1f1f4;color:#212229;text-align:left;overflow:auto;-webkit-overflow-scrolling:touch;font-family:inherit;font-size:14px;line-height:1.35}
#p31 *{box-sizing:border-box}#p31 .w{max-width:1180px;margin:0 auto;padding:0 14px}
#p31 .hd{background:#212229;color:#fff;padding:calc(14px + env(safe-area-inset-top)) 0 22px;border-radius:0 0 28px 28px}
#p31 .top{display:flex;justify-content:space-between;align-items:center;gap:10px}#p31 .wm{display:flex;align-items:center;gap:9px;font-size:19px;font-weight:700;cursor:pointer}#p31 .wm span{color:#ff5a4f;font-weight:500}
#p31 .x{width:38px;height:38px;border-radius:50%;border:0;background:#3b3c47;color:#fff;font-size:17px;font-weight:600;cursor:pointer;flex:0 0 auto}
#p31 nav{display:flex;gap:18px;margin-top:14px;overflow-x:auto;scrollbar-width:none}#p31 nav::-webkit-scrollbar{display:none}
#p31 nav button{border:0;background:none;font:inherit;font-size:14px;font-weight:500;color:#a0a1ad;padding:6px 0 7px;border-bottom:2px solid transparent;white-space:nowrap;cursor:pointer}#p31 nav button.on{color:#fff;font-weight:700;border-bottom-color:#e92c2b}@media(max-width:480px){#p31 nav{gap:8px;justify-content:space-between}#p31 nav button{font-size:13px}}#p31 .cht.np .chh,#p31 .cht.np .cells{grid-template-columns:repeat(var(--n),1fr)}#p31 .cht.np .chh>span:first-child,#p31 .cht.np .cells>span:first-child{display:none}
#p31 h1{font-size:28px;line-height:1.1;margin:18px 0 2px;font-weight:800;letter-spacing:-.02em}#p31 .sub{font-size:14px;color:#b9bac4}
#p31 .hero{display:flex;align-items:center;gap:18px;margin-top:20px}#p31 .hero h3{margin:0;font-size:32px;font-weight:800;letter-spacing:-.02em;line-height:1.1}#p31 .hero p{margin:3px 0 0;font-size:14px;color:#b9bac4}
#p31 .leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font-size:12.5px;color:#d6d6dc}#p31 .leg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
#p31 .ans{background:#2e2f39;border-radius:22px;padding:18px;margin-top:18px}#p31 .ans .l{font-size:13px;color:#b9bac4}#p31 .ans .v{font-size:40px;font-weight:800;letter-spacing:-.03em;line-height:1.15}
#p31 .ans .ar{display:flex;justify-content:space-between;gap:12px;font-size:14.5px;padding:9px 0;border-top:1px solid #444551;cursor:pointer}#p31 .ans .ar.f{margin-top:10px}#p31 .ans .ar b{white-space:nowrap}
#p31 .sv{display:inline-block;background:#3b3c47;color:#fff;font-size:12.5px;font-weight:600;padding:4px 11px;border-radius:20px;margin:4px 0 2px}#p31 .sv.m{background:#5a2320}
#p31 .cta{display:block;width:100%;border:0;font:inherit;background:#e92c2b;color:#fff;text-align:center;font-weight:800;font-size:16px;padding:16px;border-radius:14px;margin-top:12px;cursor:pointer;text-decoration:none}
#p31 .cta.o{background:none;border:1.5px solid #5a5b68}#p31 .lnk{display:block;text-align:center;color:#b9bac4;font-size:13px;font-weight:600;margin-top:10px;cursor:pointer;border:0;background:none;width:100%;font-family:inherit}
#p31 main{padding:4px 0 70px}#p31 .sec{margin:22px 4px 10px;font-size:15px;font-weight:700;display:flex;justify-content:space-between;align-items:baseline;gap:10px}#p31 .sec span{font-weight:500;color:#6e6f7b;font-size:13px}
#p31 .card{background:#fff;border-radius:20px;margin-bottom:10px;padding:16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;cursor:pointer}#p31 .card .n{flex:1;min-width:0;text-align:left}#p31 .card b{font-size:17px;font-weight:700}#p31 .card small{font-size:13px;color:#6e6f7b;display:block}
#p31 .amt{text-align:right;flex:0 0 auto}#p31 .amt small{font-weight:600}#p31 .pill{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:20px;margin-left:6px;vertical-align:2px;white-space:nowrap}
#p31 .go{display:inline-block;margin-top:5px;background:#e92c2b;color:#fff;font-size:12.5px;font-weight:700;padding:4px 12px;border-radius:20px}
#p31 .dl{flex:1 0 100%;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;margin-top:0;padding-top:10px;border-top:1px solid #f1f1f4}#p31 .dl i{font-style:normal;padding:3px 9px;border-radius:8px;background:#f1f1f4}#p31 .dl i.h{background:#e92c2b;color:#fff}#p31 .dl i.g{background:#e2f5e9;color:#12733b}#p31 .dl span{margin-left:auto;color:#6e6f7b}#p31 .dl span.h{color:#e92c2b}
#p31 .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:0 12px}
#p31 .new{display:block;width:100%;border:0;font:inherit;margin-top:14px;background:#e92c2b;color:#fff;text-align:center;font-weight:700;font-size:16px;padding:16px;border-radius:16px;cursor:pointer}
#p31 .tm{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}#p31 .tm>div{background:#fff;border-radius:18px;padding:13px;min-width:0}#p31 .tm small{font-size:12px;color:#6e6f7b;font-weight:600;display:block}#p31 .tm b{font-size:17px;display:block;margin-top:2px}#p31 .tm span{font-size:12.5px;color:#6e6f7b}#p31 .tm input{font:inherit;font-size:13px;margin-top:6px;width:100%;border:1px solid #d6d6dc;border-radius:8px;padding:6px}
#p31 .stp{display:flex;margin-top:12px;background:#fff;border-radius:20px;padding:14px 6px}#p31 .stp div{flex:1;text-align:center;font-size:11.5px;font-weight:600;color:#a3a4b0}#p31 .stp i{display:flex;width:30px;height:30px;border-radius:50%;margin:0 auto 6px;align-items:center;justify-content:center;font-style:normal;font-weight:800;font-size:13px;background:#f1f1f4;color:#a3a4b0}#p31 .stp .d{color:#212229}#p31 .stp .d i{background:#212229;color:#fff}#p31 .stp .n{color:#e92c2b}#p31 .stp .n i{background:#fff;border:2.5px solid #e92c2b;color:#e92c2b}
#p31 .wn{border-radius:16px;padding:13px 14px;font-size:14px;margin-bottom:10px;display:flex;gap:11px;background:#fdf0d5;color:#7a4a00}#p31 .wn.r{background:#fde4e2;color:#a3180d}#p31 .wn.g{background:#e2f5e9;color:#12733b}#p31 .wn.k{background:#fff;color:#212229}#p31 .wn i{font-style:normal;width:24px;height:24px;border-radius:50%;flex:0 0 auto;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:#fff;background:#7a4a00}#p31 .wn.r i{background:#a3180d}#p31 .wn.g i{background:#12733b}#p31 .wn.k i{background:#212229}#p31 .wn i u{text-decoration:none}
#p31 .cht{background:#fff;border-radius:20px;padding:0 12px 6px}#p31 .chh,#p31 .cells{display:grid;grid-template-columns:44px repeat(var(--n),1fr);gap:6px}#p31 .chh{padding:12px 0 10px;border-bottom:2px solid #212229;font-size:12.5px;font-weight:700;text-align:center;position:sticky;top:0;background:#fff;z-index:1}#p31 .chh span:first-child{text-align:left}#p31 .chh span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#p31 .it{padding:11px 0 12px;border-bottom:1px solid #f1f1f4}#p31 .it:last-child{border:0}#p31 .nm{display:flex;gap:6px;font-size:14.5px;font-weight:600;margin-bottom:7px;align-items:baseline}#p31 .q{width:44px;flex:0 0 auto;font-weight:800;font-size:14px}#p31 .q small{font-weight:600;font-size:11px;color:#6e6f7b}#p31 .was{font-size:12px;font-weight:700;margin-left:auto;white-space:nowrap}
#p31 .cl{text-align:center;font-size:13.5px;font-weight:600;padding:9px 2px;border-radius:10px;background:#f6f6f8;color:#55566a;cursor:pointer;border:0;font-family:inherit;min-width:0}#p31 .cl.lo{background:#e2f5e9;color:#12733b;font-weight:800}#p31 .cl.pk{background:#212229;color:#fff;font-weight:800}#p31 .cl.no{background:none;color:#b9bac4;cursor:default}#p31 .cl.t{background:none;font-weight:800;color:#212229;cursor:pointer}#p31 .cl small{display:block;font-weight:600;font-size:11px;color:#6e6f7b}
#p31 .key{display:flex;flex-wrap:wrap;gap:4px 14px;margin:10px 6px 0;font-size:12.5px;font-weight:600;color:#6e6f7b}#p31 .key i{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-1px;margin-right:5px}
@media(min-width:900px){#p31 .it{display:flex;align-items:center;gap:10px}#p31 .nm{flex:1;margin:0}#p31 .it .cells,#p31 .chh{grid-template-columns:repeat(var(--n),130px)}#p31 .it .cells>span:first-child,#p31 .chh>span:first-child{display:none}#p31 .chh{justify-content:end}#p31 .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:22px;align-items:start}}
#p31 .ot,#p31 .me{max-width:82%;padding:10px 13px;font-size:14.5px;margin-top:8px;border-radius:18px;background:#fff;border-bottom-left-radius:5px;width:fit-content}#p31 .me{background:#212229;color:#fff;margin-left:auto;border-radius:18px;border-bottom-right-radius:5px}#p31 .ot small,#p31 .me small{display:block;font-size:11.5px;opacity:.65;margin-top:3px}
#p31 .wr{display:flex;gap:8px;margin-top:12px;align-items:flex-end}#p31 .wr textarea{flex:1;font:inherit;font-size:15px;border:0;border-radius:22px;padding:12px 16px;background:#fff;color:inherit;resize:none;min-height:46px}#p31 .wr button{width:46px;height:46px;border-radius:50%;border:0;background:#e92c2b;color:#fff;font-size:18px;font-weight:800;flex:0 0 auto;cursor:pointer}
#p31 .kv{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:14.5px;padding:10px 0;border-top:1px solid #f1f1f4}#p31 .kv:first-child{border:0}#p31 .kv b{font-weight:700}#p31 .mut{color:#6e6f7b}#p31 .tg{font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:20px;white-space:nowrap;background:#f1f1f4}#p31 .tg.g{background:#e2f5e9;color:#12733b}#p31 .tg.a{background:#fdf0d5;color:#7a4a00}#p31 .tg.r{background:#e92c2b;color:#fff}
#p31 .av{width:32px;height:32px;border-radius:10px;color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;flex:0 0 auto;background:#212229}
#p31 .c{background:#fff;border-radius:20px;padding:16px;min-width:0;margin-bottom:10px}#p31 .cols{display:flex;flex-wrap:wrap;gap:0 12px;align-items:flex-start}#p31 .cols>.c,#p31 .cols>.st{flex:1 1 320px}#p31 .st{display:flex;flex-direction:column;min-width:0}
#p31 h2{margin:0 0 8px;font-size:15px;font-weight:700;display:flex;justify-content:space-between;gap:10px;align-items:baseline}#p31 h2 small{font-weight:500;font-size:13px;color:#6e6f7b}
#p31 .r{display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-top:1px solid #f1f1f4;cursor:pointer}#p31 .r:first-of-type{border-top:0}#p31 .r>div:first-child{min-width:0}#p31 .r b{font-weight:600;font-size:14.5px}#p31 .s{font-size:12.5px;color:#6e6f7b;margin-top:2px}#p31 .rt{text-align:right;font-weight:700;flex:0 0 auto}
#p31 .ch{display:inline-block;padding:3px 9px;border-radius:20px;font-size:11.5px;font-weight:700;white-space:nowrap;background:#f1f1f4}#p31 .ch.g{background:#e2f5e9;color:#12733b}#p31 .ch.a{background:#fdf0d5;color:#7a4a00}#p31 .ch.d{background:#fde4e2;color:#a3180d}
#p31 .k{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px}#p31 .k>div{flex:1 1 140px;background:#fff;border-radius:18px;padding:13px}#p31 .k span{font-size:12px;color:#6e6f7b;font-weight:600}#p31 .k b{display:block;font-size:20px;margin-top:2px}
#p31 .bt{font:inherit;font-weight:700;padding:12px 16px;min-height:46px;border-radius:14px;border:1.5px solid #d6d6dc;background:#fff;color:inherit;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}#p31 .bt.p{background:#e92c2b;border-color:#e92c2b;color:#fff}#p31 .bt.wd{width:100%}#p31 .bts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#p31 .tw{overflow-x:auto}#p31 table{width:100%;border-collapse:collapse}#p31 th,#p31 td{text-align:left;padding:9px 6px;border-bottom:1px solid #f1f1f4;font-size:13.5px;vertical-align:top}#p31 thead th{font-size:12px;color:#6e6f7b;font-weight:600}#p31 .n{text-align:right}#p31 td.b{background:#e2f5e9;color:#12733b;font-weight:700}#p31 tfoot td,#p31 tfoot th{font-weight:800;border-bottom:0;border-top:2px solid #212229}
#p31 input.i,#p31 select.i,#p31 textarea.i,#p31 .sr{font:inherit;width:100%;padding:11px 12px;min-height:46px;border:1.5px solid #d6d6dc;border-radius:12px;background:#fff;color:inherit}#p31 td input.i{min-width:84px;text-align:right}#p31 label.f{display:block;font-size:12.5px;color:#6e6f7b;font-weight:600;margin-bottom:10px}
#p31 .hd .sr{background:#2e2f39;border:0;color:#fff;margin-top:16px;border-radius:14px}#p31 .hd .sr::placeholder{color:#b9bac4}
#p31 .note{border-radius:14px;padding:11px 13px;font-size:13.5px;font-weight:600;margin-top:10px;background:#f1f1f4}#p31 .note.a{background:#fdf0d5;color:#7a4a00}
#p31 .msg{border:1.5px solid #f1f1f4;border-radius:14px;padding:13px;font-size:14px;white-space:pre-wrap;line-height:1.45}#p31 .bk{display:none}`;
const TABS=[['home','Requests'],['orders','Orders'],['inv','Invoices'],['prices','Prices'],['sups','Suppliers'],['jobs','Jobs']];
const PARENT={req:'home',quote:'req',ask:'req',order:'orders',send:'order',invoice:'inv',item:'prices',sup:'sups',job:'jobs'};
const TOPOF=t=>{while(PARENT[t])t=PARENT[t];return t;};
const ch=(t,c)=>'<span class="ch '+(c||'')+'">'+esc(t)+'</span>';
const row=(a,s,r,rs,on)=>'<div class="r"'+(on?' onclick="'+on+'"':'')+'><div><b>'+a+'</b>'+(s?'<div class="s">'+s+'</div>':'')+'</div>'+(r||rs?'<div class="rt">'+(r||'')+(rs?'<div class="s">'+rs+'</div>':'')+'</div>':'')+'</div>';
const none=t=>'<div class="s" style="padding:6px 0">'+esc(t)+'</div>';
const go=(tab,extra)=>"P31.go('"+tab+"'"+(extra?","+extra:'')+")";
const sec=(t,s)=>'<div class="sec">'+t+'<span>'+(s==null?'':s)+'</span></div>';
const wn=(c,ic,t)=>'<div class="wn '+c+'"><i><u>'+ic+'</u></i><div>'+t+'</div></div>';
function ring(n,of,col,txt){const r=17,c=2*Math.PI*r;return '<svg width="46" height="46" viewBox="0 0 46 46" style="flex:0 0 auto"><circle cx="23" cy="23" r="'+r+'" fill="none" stroke="#f1f1f4" stroke-width="6"/><circle cx="23" cy="23" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="6" stroke-linecap="round" stroke-dasharray="'+(c*Math.min(1,n/of))+' '+c+'" transform="rotate(-90 23 23)"/><text x="50%" y="55%" text-anchor="middle" dominant-baseline="middle" font-size="12" font-weight="800" fill="#212229">'+(txt||n+'/'+of)+'</text></svg>';}
function coil(p,txt,sub){const s=108,r=s/2-9,c=2*Math.PI*r;return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 '+s+' '+s+'" style="flex:0 0 auto"><circle cx="'+s/2+'" cy="'+s/2+'" r="'+r+'" fill="none" stroke="#3b3c47" stroke-width="12"/><circle cx="'+s/2+'" cy="'+s/2+'" r="'+r+'" fill="none" stroke="#e92c2b" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+(c*Math.max(0,Math.min(1,p)))+' '+c+'" transform="rotate(-90 '+s/2+' '+s/2+')"/><text x="50%" y="'+(sub?48:54)+'%" text-anchor="middle" dominant-baseline="middle" font-size="'+(String(txt).length>3?24:32)+'" font-weight="800" fill="#fff">'+txt+'</text>'+(sub?'<text x="50%" y="68%" text-anchor="middle" font-size="11" fill="#b9bac4">'+sub+'</text>':'')+'</svg>';}
let PREV='home',HOLD=false;
function open(tab){if(!OK())return;seed();let host=document.getElementById('p31h');if(!host){host=document.createElement('div');host.id='p31h';document.body.appendChild(host);}
  SR=host.shadowRoot||host.attachShadow({mode:'open'});HOLD=false;
  SR.innerHTML='<style>'+CSS+'</style><div id="p31"><div class="hd"><div class="w"><div class="top"><div class="wm" onclick="'+go('home')+'">'+BULB+'<div>Electrix <span>Purchasing</span></div></div><button class="x" aria-label="Close" onclick="P31.x()">✕</button></div><nav id="p31n"></nav><div id="p31t"></div></div></div><div class="w"><main id="p31b"></main></div></div>';
  V={tab:typeof tab==='string'&&tab&&tab!=='back'?tab:'home'};SQ='';R();}
function close(){const h=document.getElementById('p31h');if(h)h.remove();SR=null;}
/* the X: one step up; from a main page it leaves Purchasing for the page the person came from */
let HIST=[];
function xit(){if(!SR)return;if(HIST.length){V=HIST.pop();SQ='';R();return;}const p=PARENT[V.tab];if(p){V={tab:TOPOF(V.tab)};R();return;}
  close();HOLD=true;try{if(PREV&&PREV!=='mat')goTab(PREV);else bar();}catch(e){}}
function R(keep){const n=$('p31n');if(!n)return;const el=$('p31'),y=el?el.scrollTop:0;const top=TOPOF(V.tab);
  n.innerHTML=TABS.map(t=>'<button class="'+(t[0]===top?'on':'')+'" onclick="'+go(t[0])+'">'+t[1]+'</button>').join('');n.style.display=PARENT[V.tab]?'none':'';
  let h='';try{h=({home:vHome,req:vReq,quote:vQuote,ask:vAsk,orders:vOrders,order:vOrder,send:vSend,inv:vInv,invoice:vInvoice,prices:vPrices,item:vItem,sups:vSups,sup:vSup,jobs:vJobs,job:vJob}[V.tab]||vHome)();}catch(e){console.warn('p31',e);h='<div class="c" style="margin-top:14px">Something went wrong on this screen. '+esc(e.message||e)+'</div>';}
  if(typeof h==='string')h={t:'',b:'<div style="height:14px"></div>'+h};const tp=$('p31t');if(tp.__h!==h.t){tp.innerHTML=h.t||'';tp.__h=h.t;}$('p31b').innerHTML=h.b||'';if(keep&&el)el.scrollTop=y;}
function nav(tab,a,b){if(tab==='back'||tab==='reqs'||tab==='today')tab='home';if(!SR){open(tab);}if(!PARENT[tab])HIST=[];else if(V&&V.tab&&!(V.tab===tab&&V.a===a))HIST.push(V);if(HIST.length>12)HIST.shift();V={tab,a,b};SQ='';R();const el=$('p31');if(el)el.scrollTop=0;}

const reqState=m=>{const os=ordersOf(m.id),qs=quotesOf(m.id);if(os.length)return os.every(o=>o.st==='delivered')?['Delivered','g']:os.some(o=>o.st==='new')?['Order not sent','d']:['Ordered','g'];
  if(m.status==='delivered')return ['Delivered','g'];if(m.status==='ordered')return ['Ordered',''];return qs.length?[qs.length+' quote'+(qs.length>1?'s':''),'a']:['Not ordered','d'];};
const reqRow=m=>{const s=reqState(m),L=lines(m);return row(esc(siteName(m.site)||m.addr||'No job')+' · '+L.length+' line'+(L.length===1?'':'s'),esc(who(m.from))+' · '+day(m.ts)+' '+tm(m.ts)+(m.when?' · '+esc(m.when):'')+(m.note?' · "'+esc(String(m.note).slice(0,60))+'"':''),ch(s[0],s[1]),'',go('req',"'"+m.id+"'"));};
const openReqs=()=>reqs().filter(m=>m.status!=='delivered'&&!ordersOf(m.id).some(o=>o.st!=='new'));
function invDiff(o){if(!o.inv)return null;let ord=num(o.fee),bil=num(o.inv.fee);(o.lines||[]).forEach(l=>{ord+=l.p*Q(l);bil+=(o.inv.lines&&o.inv.lines[l.k]>0?o.inv.lines[l.k]:l.p)*Q(l);});if(o.inv.total>0)bil=o.inv.total;return {ord,bil,over:bil-ord};}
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
function pick(rid,k,sup){const m=reqs().find(x=>x.id===rid);if(!m||ordersOf(rid).length)return;const P=plan(m),d=pkDoc(rid,true);if(P.base[k]===sup)delete d.pick[k];else d.pick[k]=sup;d.ts=Date.now();sv();R(true);}
function pickAll(rid,sup){const m=reqs().find(x=>x.id===rid);if(!m||ordersOf(rid).length)return;const C=compare(m),q=C.qs.find(x=>x.sup===sup),d=pkDoc(rid,true);if(!q)return;C.L.forEach(l=>{if(C.cell(q,l))d.pick[l.k]=sup;});d.ts=Date.now();sv();R(true);}
function unpick(rid){const d=pkDoc(rid);if(d){d.pick={};d.ts=Date.now();sv();}R(true);}
function order(rid){const m=reqs().find(x=>x.id===rid);if(!m)return;const C=compare(m),P=plan(m,C),ids=[];
  P.by.forEach(g=>{const q=C.qs.find(x=>x.sup===g.sup);const o={id:uid('po'),no:ordNo(),req:m.id,site:m.site||'',sup:g.sup,ts:Date.now(),by:(ME()||{}).id,st:'new',need:needAt(m)||0,
    lines:g.items.map(l=>{const c=C.cell(q,l);return {k:l.k,key:key(l),t:l.t,q:l.q,u:l.u,p:c.p,tot:c.tot};}),fee:num(q&&q.fee),quote:q&&q.id,log:[{ts:Date.now(),by:(ME()||{}).id,txt:'Order made from the quote'}]};A('po').push(o);ids.push(o.id);});
  if(!ids.length){say('No prices to order from');return;}sv();if(!SR)open('home');nav('send',ids[0]);}
function setNeed(rid,v){const m=reqs().find(x=>x.id===rid);if(!m)return;const t=v?new Date(v).getTime():0;if(v&&!isFinite(t))return;m.needAt=t||0;try{liTouch('mats',m);}catch(e){sv();}R(true);}
function setEta(id,v){const o=A('po').find(x=>x.id===id);if(!o)return;const t=v?new Date(v).getTime():0;o.eta=isFinite(t)?t:0;sv();R(true);}
/* what to check before ordering */
function warns(m,C,P,B){const w=[],Qs=s=>C.qs.find(x=>x.sup===s);
  if(P.miss.length&&C.qs.length)w.push(['r','<b>No price for '+P.miss.length+' item'+(P.miss.length>1?'s':'')+'.</b> '+esc(P.miss.map(l=>l.t).join(', ').slice(0,120))]);
  C.L.forEach(l=>{const cs=C.qs.map(q=>({q,c:C.cell(q,l)})).filter(x=>x.c);if(cs.length>1){const lo=cs.reduce((a,b)=>a.c.tot<b.c.tot?a:b),hi=cs.reduce((a,b)=>a.c.tot>b.c.tot?a:b);
      if(lo.c.tot>=100&&hi.c.tot>lo.c.tot*1.6)w.push(['r','<b>Big gap on '+esc(l.t)+'.</b> '+esc(SUP(lo.q.sup).name)+' '+$m(lo.c.tot)+', '+esc(SUP(hi.q.sup).name)+' '+$m(hi.c.tot)+'. Check it is the same item.']);}
    const s=P.map[l.k],c=s&&C.cell(Qs(s),l);if(c&&c.ns)w.push(['a','<b>Not in stock.</b> '+esc(l.t)+' at '+esc(SUP(s).name)+'.']);
    if(c&&c.n)w.push(['a','<b>'+esc(SUP(s).name)+' wrote on '+esc(l.t)+':</b> '+esc(String(c.n).slice(0,140))]);
    const d=dup(m,l);if(d)w.push(['a','<b>Bought already?</b> '+esc(l.t)+' was ordered for this job on '+day(d.ts)+' from '+esc(SUP(d.sup).name)+'.']);});
  const n=needAt(m);if(n&&P.by.length){P.by.forEach(g=>{const s0=SUP(g.sup);if(D0(n).getTime()<=D0(Date.now()).getTime()&&(s0.lead===''||s0.lead==null))return;const a=arriveBy(n,s0);if(D0(a).getTime()>D0(n).getTime())w.push(['a','<b>'+esc(SUP(g.sup).name)+' may come late.</b> Ordered now it arrives '+dayName(a)+'. It is needed '+dayName(n)+'.']);});}
  return w;}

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
function ordNo(){const d=new Date(),p=String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,'0');return p+'-'+String(A('po').filter(o=>String(o.no||'').indexOf(p)===0).length+1).padStart(3,'0');}
const oTot=o=>(o.lines||[]).reduce((s,l)=>s+l.p*Q(l),num(o.fee));
function ordText(o){const m=(D.mats||[]).find(x=>x.id===o.req)||{};return 'Order '+(o.no||'')+' — Electrix USA\nPlease deliver'+(m.needAt>0?' by '+dayName(m.needAt)+' '+tm(m.needAt):RUSH(m)?' TODAY':'')+(siteName(o.site)?' to '+((D.sites||[]).find(s=>s.id===o.site)||{}).name:'')+':\n'+(o.lines||[]).map(l=>l.q+' '+(l.u&&l.u!=='pc'?l.u+' ':'')+l.t+' — '+$m(l.p*Q(l))).join('\n')+(o.fee?'\nDelivery '+$m(o.fee):'')+'\nTotal '+$m(oTot(o))+' as quoted.\nThank you, '+who((ME()||{}).id);}
function sent(id,via,stay){const o=A('po').find(x=>x.id===id);if(!o)return;if(o.st==='new'){o.st='ordered';o.via=via;o.sentAt=Date.now();(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:'Ordered by '+VIA[via]});
    const m=(D.mats||[]).find(x=>x.id===o.req);if(TOUCH_REQ&&m&&m.status==='open'){m.status='ordered';m.st='ordered';m.stAt=Date.now();m.stBy=(ME()||{}).id;}sv();}
  const nx=ordersOf(o.req).find(x=>x.st==='new');setTimeout(()=>nav(nx?'send':'order',nx?nx.id:o.id),stay?0:600);}
function setSt(id,st){const o=A('po').find(x=>x.id===id);if(!o)return;o.st=st;(o.log=o.log||[]).push({ts:Date.now(),by:(ME()||{}).id,txt:ST[st]});sv();R();}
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
const SRCH=ph=>'<input class="sr" id="p31q" placeholder="'+ph+'" oninput="P31.q(this.value)">';
const hitF=()=>{const w=norm(SQ).split(' ').filter(Boolean);return s=>{const n=norm(s);return w.every(x=>n.indexOf(x)>=0);};};
/* Prices: one chart of all the material — items down, suppliers across, the cheapest in green. Fills by itself from quotes, orders and invoices. */
function vPrices(){const hit=hitF();let B=Object.values(book()).sort((a,b)=>b.e[0].ts-a.e[0].ts);if(SQ)B=B.filter(x=>hit(x.name));
  const cnt={};B.forEach(x=>bySup(x).forEach(e=>cnt[e.sup]=(cnt[e.sup]||0)+1));const sups=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).slice(0,4);
  const short=s=>esc(SUP(s).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,''));
  let b='';if(!B.length)b='<div class="c" style="margin-top:14px">'+none(SQ?'Nothing found.':'Empty for now. It fills by itself from every quote, order and invoice.')+'</div>';
  else{b=sec('All prices','latest from each supplier · '+B.length+' items')+'<div class="cht np" style="--n:'+sups.length+'"><div class="chh"><span></span>'+sups.map(s=>'<span>'+short(s)+'</span>').join('')+'</div>'
    +B.slice(0,150).map(x=>{const by=bySup(x),lo=by.slice().sort((a,c)=>a.p-c.p)[0],old=Date.now()-x.e[0].ts>60*864e5;
      return '<div class="it" style="cursor:pointer" onclick="P31.go(\'item\',\''+esc(x.k).replace(/'/g,"\\'")+'\')"><div class="nm"><span>'+esc(x.name)+'</span>'+(old?'<span class="was" style="color:#7a4a00">old, ask again</span>':lo&&sups.indexOf(lo.sup)<0?'<span class="was" style="color:#12733b">'+esc(SUP(lo.sup).name.split(' ')[0])+' '+$m(lo.p)+'</span>':'')+'</div><div class="cells"><span></span>'+sups.map(s=>{const e=by.find(y=>y.sup===s);return e?'<div class="cl '+(lo&&lo.sup===s?'lo':'')+'" style="cursor:pointer">'+$m(e.p)+'</div>':'<div class="cl no">none</div>';}).join('')+'</div></div>';}).join('')+'</div>'
    +'<div class="key">Price for one. Green is the lowest now. Tap an item for its history.</div>';}
  return {t:SRCH('Search an item'),b};}
const bySup=x=>{const m={};x.e.forEach(e=>{if(!m[e.sup]||(e.paid&&!m[e.sup].paid&&e.ts>=m[e.sup].ts-864e5))m[e.sup]=m[e.sup]&&m[e.sup].ts>e.ts&&!e.paid?m[e.sup]:e;});return Object.values(m);};
function vItem(){const x=book()[V.a];if(!x)return none('No prices for this item yet.');const by=bySup(x).sort((a,b)=>a.p-b.p);
  return '<button class="bk" onclick="'+go('prices')+'">‹ Prices</button><div class="c"><h2>'+esc(x.name)+'</h2><div class="tw"><table><thead><tr><th>Supplier</th><th class="n">Price now</th><th>From</th><th>How old</th></tr></thead><tbody>'+by.map((e,i)=>{const old=Date.now()-e.ts>60*864e5;return '<tr><th>'+esc(SUP(e.sup).name)+'</th><td class="n'+(i===0&&!old?' b':'')+'">'+$m(e.p)+'</td><td>'+esc(e.src)+'</td><td>'+ago(e.ts)+' '+(old?ch('Old · ask again','a'):'')+'</td></tr>';}).join('')+'</tbody></table></div></div>'
   +'<div class="c"><h2>Every price seen <small>newest first</small></h2>'+x.e.slice(0,40).map(e=>row(day(e.ts)+' · '+esc(SUP(e.sup).name),esc(e.src)+(e.site?' · '+esc(siteName(e.site)):'')+(e.q?' · qty '+e.q:''),$m(e.p))).join('')+'</div>';}
/* suppliers */
function vSups(){return '<div class="c"><h2>Suppliers <small>'+A('psup').length+'</small></h2>'+A('psup').map(s=>{const os=A('po').filter(o=>o.sup===s.id);return row(esc(s.name),'Orders by '+VIA[s.via||'phone']+(s.rep?' · '+esc(s.rep):'')+(s.cut?' · order by '+esc(s.cut):''),os.length+' orders',$m(os.reduce((a,o)=>a+oTot(o),0)),go('sup',"'"+s.id+"'"));}).join('')+'<div class="bts"><button class="bt" onclick="'+go('sup',"'new'")+'">+ Add a supplier</button></div></div>';}
function vSup(){const s=V.a==='new'?{via:'email'}:SUP(V.a),f=(l,id,v)=>'<label class="f">'+l+'<input class="i" id="'+id+'" value="'+esc(v||'')+'"></label>';
  return '<button class="bk" onclick="'+go('sups')+'">‹ Suppliers</button><div class="c"><h2>'+esc(s.name||'New supplier')+'</h2><div class="cols"><div class="st">'+f('Name','ps_name',s.name)+'<label class="f">Takes orders by<select class="i" id="ps_via">'+Object.keys(VIA).map(v=>'<option value="'+v+'"'+(s.via===v?' selected':'')+'>'+VIA[v]+'</option>').join('')+'</select></label>'+f('Email for orders','ps_email',s.email)+f('Phone / WhatsApp number','ps_phone',s.phone)+'</div><div class="st">'+f('Who to ask for','ps_rep',s.rep)+f('Our account number','ps_acct',s.acct)+f('Cut-off: order by what time (like 3:00 PM)','ps_cut',s.cut)+f('Delivers how many days after the order (0 = same day, 1 = next day)','ps_lead',s.lead==null?'':s.lead)+f('Same-day delivery: how','ps_sameDay',s.sameDay)+f('Notes','ps_note',s.note)+'</div></div><div class="bts"><button class="bt p" onclick="P31.saveSup()">Save</button></div></div>'
   +(s.id?'<div class="c"><h2>Orders</h2>'+(A('po').filter(o=>o.sup===s.id).sort((a,b)=>b.ts-a.ts).slice(0,30).map(ordRow).join('')||none('None yet.'))+'</div>':'');}
function saveSup(){const g=id=>$(id).value.trim(),name=g('ps_name');if(!name){say('Type the name');return;}let s=V.a==='new'?null:A('psup').find(x=>x.id===V.a);if(!s){s={id:uid('ps'),ts:Date.now()};A('psup').push(s);}
  Object.assign(s,{name,via:$('ps_via').value,email:g('ps_email'),phone:g('ps_phone'),rep:g('ps_rep'),acct:g('ps_acct'),cut:g('ps_cut'),lead:g('ps_lead'),sameDay:g('ps_sameDay'),note:g('ps_note')});sv();say('Saved');nav('sups');}
/* jobs */
function vJobs(){if(SQ)return vSearch();const by={};A('po').forEach(o=>{const k=o.site||'';const g=by[k]=by[k]||{n:0,t:0,last:0,rq:{}};g.n++;g.t+=oTot(o);g.last=Math.max(g.last,o.ts);if(o.req)g.rq[o.req]=1;});
  const ks=Object.keys(by).sort((a,b)=>by[b].last-by[a].last);
  return {t:SRCH('Search an item or a job: did we order it already?'),b:sec('Jobs with material',ks.length?'newest first':'')+(ks.map(k=>'<div class="card" onclick="'+go('job',"'"+k+"'")+'"><div class="n"><b>'+esc(siteName(k)||'No job')+'</b><small>'+Object.keys(by[k].rq).length+' request'+(Object.keys(by[k].rq).length===1?'':'s')+', '+by[k].n+' order'+(by[k].n===1?'':'s')+', last one '+dayName(by[k].last)+'</small></div><div class="amt"><b>'+$m(by[k].t)+'</b></div></div>').join('')||'<div class="c">'+none('Fills as orders are made here.')+'</div>')
    +wn('k','i','This shows what was ordered through Purchasing. Older buying stays in QuickBooks and the Reports page.')};}
const jobLine=(o,l,withJob)=>'<tr style="cursor:pointer" onclick="'+go('order',"'"+o.id+"'")+'"><td class="mut" style="white-space:nowrap">'+day(o.ts)+'</td><td style="font-weight:800;white-space:nowrap">'+l.q+' '+esc(l.u&&l.u!=='pc'?l.u:'')+'</td><td>'+(withJob?'<b>'+esc(siteName(o.site)||'No job')+'</b><br>':'')+'<b style="font-weight:600">'+esc(l.t)+'</b><br><span class="mut" style="font-size:12.5px">'+esc(SUP(o.sup).name)+', '+(o.st==='new'?'not sent yet':ST[o.st].toLowerCase())+'</span></td><td class="n" style="font-weight:700">'+$m(((o.inv&&o.inv.lines&&o.inv.lines[l.k])||l.p)*Q(l))+'</td></tr>';
const jobTable=rows=>'<div class="c" style="padding:6px 12px"><table><thead><tr><th>Date</th><th>Qty</th><th>Item</th><th class="n">Paid</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
function vJob(){const os=A('po').filter(o=>(o.site||'')===V.a).sort((a,b)=>b.ts-a.ts),hit=hitF();const all=[];os.forEach(o=>(o.lines||[]).forEach(l=>all.push([o,l])));const rows=SQ?all.filter(x=>hit(x[1].t+' '+SUP(x[0].sup).name)):all;
  const rq={};os.forEach(o=>{if(o.req)rq[o.req]=1;});
  return {t:'<h1>'+esc(siteName(V.a)||'No job')+'</h1><div class="sub">'+Object.keys(rq).length+' request'+(Object.keys(rq).length===1?'':'s')+', '+os.length+' order'+(os.length===1?'':'s')+', '+$m(os.reduce((a,o)=>a+oTot(o),0))+' so far</div>'+SRCH('Search this job: did we order it already?'),
   b:(SQ?(rows.length?wn('g','✓','<b>Yes, already ordered.</b> '+esc(rows[0][1].t)+', '+rows[0][1].q+' '+esc(rows[0][1].u&&rows[0][1].u!=='pc'?rows[0][1].u:'')+', from '+esc(SUP(rows[0][0].sup).name)+' on '+day(rows[0][0].ts)+(rows.length>1?', and '+(rows.length-1)+' more.':'.')):wn('','?','<b>Not found for this job.</b> Nothing ordered here matches "'+esc(SQ)+'".')):'')
    +sec(SQ?'Found':'Everything ordered for this job',rows.length+' line'+(rows.length===1?'':'s'))+(rows.length?jobTable(rows.map(x=>jobLine(x[0],x[1])).join('')):'')
    +(SQ?'':sec('By order',os.length)+'<div class="c">'+os.map(o=>'<div class="kv" style="cursor:pointer" onclick="'+go('order',"'"+o.id+"'")+'"><span><b>'+esc(o.no||'')+'</b>, '+esc(SUP(o.sup).name)+', '+day(o.ts)+'</span><b>'+$m(oTot(o))+'</b></div>').join('')+'</div>')};}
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
const stage=m=>{const os=ordersOf(m.id).filter(o=>o.st!=='new');if(m.status==='delivered'||m.st==='completed'||(os.length&&os.every(o=>o.st==='delivered')))return 5;if(os.some(o=>o.st==='way'))return 4;if(os.length||m.status==='ordered')return 3;return quotesOf(m.id).length?2:1;};
const GN=['Ready to order','Waiting for prices','Ordered','Done'],GC=['#e92c2b','#f0a31c','#212229','#a3a4b0'];
const grpOf=s=>s>=5?3:s>=3?2:s===2?0:1;
const jobOf=m=>siteName(m.site)||String(m.addr||'').split(',')[0]||'No job picked';
function reqCard(m){const s=stage(m),g=grpOf(s),L=lines(m),C=g<2?compare(m):null,P=C&&C.qs.length?plan(m,C):null,n=needAt(m),os=ordersOf(m.id);
  const ob=g<2&&n?orderBy(m,P?P.by.map(x=>x.sup):null):0,np=(Array.isArray(m.pdfs)?m.pdfs:[]).length;
  let amt='',sub2='';if(g===0&&P){amt='<b>'+$m(P.tot)+'</b><br><span class="go">Order</span>';sub2=C.qs.length+' quote'+(C.qs.length>1?'s':'')+' read';}
  else if(g===1){amt='<small class="mut">'+(np?np+' paper'+(np>1?'s':'')+' to read':'No prices yet')+'</small>';}
  else{const t=os.reduce((a,o)=>a+oTot(o),0);amt=t?'<b>'+$m(t)+'</b>':'';sub2=os.length?esc([...new Set(os.map(o=>SUP(o.sup).name))].join(', '))+', '+(ST[(os.find(o=>o.st!=='delivered')||os[0]).st]||'').toLowerCase():(m.status==='ordered'?'marked ordered':'');}
  let dl='';if(ob)dl='<div class="dl"><i class="'+(hot(ob)?'h':'')+'">Order by '+whenTxt(ob)+'</i><span class="'+(hot(ob)?'h':'')+'">'+leftTxt(ob)+'</span></div>';
  else if(g===2){const e=os.map(o=>o.eta||0).filter(Boolean).sort()[0];if(e)dl='<div class="dl"><i class="g">Arrives '+whenTxt(e)+'</i>'+(n?'<span>needed '+dayName(n)+'</span>':'')+'</div>';}
  const urgent=g<2&&RUSH(m)?'<span class="pill" style="background:#e92c2b;color:#fff">'+esc(m.when||'Now')+'</span>':'';
  return '<div class="card" onclick="'+go('req',"'"+m.id+"'")+'">'+ring(s,5,GC[g])+'<div class="n"><b>'+esc(jobOf(m))+'</b>'+urgent+'<small>'+L.length+' item'+(L.length===1?'':'s')+' from '+esc(who(m.from)||'?')+(n&&g<3?' · at the job '+dayName(n)+(m.needAt?' '+tm(n):''):'')+(sub2?'<br>'+sub2:'')+'</small></div><div class="amt">'+amt+'</div>'+dl+'</div>';}
function vHome(){const all=reqs(),since=Date.now()-21*864e5;const by=[[],[],[],[]];all.forEach(m=>{const g=grpOf(stage(m));if(g===3&&(m.ts||0)<since)return;by[g].push(m);});
  const dlOf=m=>{const n=needAt(m);return n?orderBy(m):9e15;};by[0].sort((a,b)=>dlOf(a)-dlOf(b));by[1].sort((a,b)=>dlOf(a)-dlOf(b));by[3]=by[3].slice(0,8);
  let ready=0;by[0].forEach(m=>{ready+=plan(m).tot;});const open=by[0].length+by[1].length+by[2].length;
  const nx=by[0].concat(by[1]).map(m=>({m,t:needAt(m)?orderBy(m):0})).filter(x=>x.t).sort((a,b)=>a.t-b.t)[0];
  const t='<div class="hero">'+coil(open?by[0].length/open:0,String(by[0].length),'of '+open+' ready')+'<div><h3>'+$m(ready)+'</h3><p>ready to order, in '+by[0].length+' request'+(by[0].length===1?'':'s')+'</p>'
    +(nx?'<p style="color:#fff;font-weight:600;margin-top:8px">Next: '+esc(jobOf(nx.m))+', order by '+whenTxt(nx.t)+'</p>':'')
    +'<div class="leg"><span><i style="background:#e92c2b"></i>'+by[0].length+' ready</span><span><i style="background:#8a8b98"></i>'+by[1].length+' waiting</span><span><i style="background:#5a5b68"></i>'+by[2].length+' ordered</span></div></div></div>';
  let b='';by.forEach((g,i)=>{if(g.length)b+=sec(GN[i],g.length)+'<div class="grid">'+g.map(reqCard).join('')+'</div>';});
  if(!all.length)b='<div class="c" style="margin-top:14px">'+none('No material requests yet.')+'</div>';
  return {t,b:b+'<button class="new" onclick="P31.newReq()">Request material</button><button class="lnk" style="color:#6e6f7b;margin-top:14px" onclick="P31.old()">Open the Material page as it was</button>'};}

/* ───── one request ───── */
const QN=l=>{let q=l.q,u=l.u&&l.u!=='pc'?l.u:'',t=String(l.t||'');if(q===1&&!u){const a=t.match(/^(.*\S)\s*[×x]\s*(\d{1,4})$/i);if(a&&a[1].length>2){q=+a[2];t=a[1];}else{const b=t.match(/^(.*\S),\s*(\d{1,5})\s*(ft|feet|rolls?|pcs?|boxes|box)$/i);if(b){q=+b[2];u=b[3];t=b[1];}}}return [q,u,t];};
function steps(s){return '<div class="stp">'+['Asked','Priced','Ordered','On the way','Delivered'].map((t,i)=>'<div class="'+(i<s?'d':i===s?'n':'')+'"><i>'+(i<s?'✓':i+1)+'</i>'+(i===s&&i===2?'Order':t)+'</div>').join('')+'</div>';}
function chart(m,C,P,B,locked){const n=C.qs.length;if(!n)return '';const short=s=>esc(SUP(s).name.replace(/ (Electrical|Electric|Supply|Supplies|Brothers|Inc|LLC|Corp)\b.*$/i,''));
  let h='<div class="cht" style="--n:'+n+'"><div class="chh"><span>Qty</span>'+C.qs.map(q=>'<span>'+short(q.sup)+'</span>').join('')+'</div>';
  C.L.forEach(l=>{const pk=P.map[l.k],b=C.best[l.k];let was='';const c0=pk&&C.cell(C.qs.find(x=>x.sup===pk),l),lp=lastPaid(B,key(l));
    if(c0&&lp&&lp.src!=='Quote'&&lp.p>0&&Math.abs(c0.p-lp.p)/lp.p>0.005)was='<span class="was" style="color:'+(c0.p>lp.p?'#a3180d':'#12733b')+'">'+(c0.p>lp.p?'▲':'▼')+' was '+$m(lp.p)+'</span>';
    const dq=QN(l);h+='<div class="it"><div class="nm"><span class="q">'+dq[0]+(dq[1]?'<small> '+esc(dq[1])+'</small>':'')+'</span><span>'+esc(dq[2])+'</span>'+was+'</div><div class="cells"><span></span>'
     +C.qs.map(q=>{const c=C.cell(q,l);if(!c)return '<div class="cl no">none</div>';return '<button class="cl '+(pk===q.sup?'pk':b&&b.sup===q.sup?'lo':'')+'"'+(locked?'':' onclick="P31.pick(\''+m.id+'\',\''+l.k+'\',\''+q.sup+'\')"')+'>'+$m(c.tot)+(c.ns?'<small>no stock</small>':'')+'</button>';}).join('')+'</div></div>';});
  h+='<div class="it" style="border-top:2px solid #212229"><div class="nm"><span class="q"></span><span>Total, before tax</span></div><div class="cells"><span></span>'+C.single.map(x=>'<button class="cl t"'+(locked?'':' onclick="P31.pickAll(\''+m.id+'\',\''+x.sup+'\')"')+'>'+$m(x.tot)+(x.all?'':'<small>'+x.n+' of '+C.L.length+'</small>')+'</button>').join('')+'</div></div></div>';
  return h+'<div class="key"><span><i style="background:#212229"></i>you order here</span><span><i style="background:#bfe8cf"></i>cheapest</span></div>'+(locked?'':'<div class="key" style="margin-top:4px">Tap a price to move that item to that supplier. Tap a total to take everything from him.</div>');}
function msgs(m){let cs=[];try{cs=liComments(m);}catch(e){}const meId=(ME()||{}).id;
  return (cs.map(c=>'<div class="'+(c.by===meId?'me':'ot')+'">'+esc(c.text||'')+'<small>'+esc(who(c.by))+', '+(dayName(c.ts)==='today'?'':cap(dayName(c.ts))+' ')+tm(c.ts)+'</small></div>').join('')||'<div class="mut" style="font-size:13.5px;padding:0 4px">No messages on this request yet.</div>')
   +'<div class="wr"><textarea id="p31m" rows="1" placeholder="Write a message"></textarea><button aria-label="Send" onclick="P31.say(\''+m.id+'\')">↑</button></div>';}
function sayMsg(rid){const m=reqs().find(x=>x.id===rid),ta=$('p31m');if(!m||!ta||!ta.value.trim())return;m['lc_'+uid('c')]={by:(ME()||{}).id,ts:Date.now(),text:ta.value.trim()};try{liTouch('mats',m);}catch(e){sv();}R(true);}
function vReq(){const m=reqs().find(x=>x.id===V.a);if(!m)return none('This request is gone.');const C=compare(m),P=plan(m,C),B=book(),os=ordersOf(m.id),s=stage(m),L=C.L,st=READ[m.id]||'';
  const pdfs=(Array.isArray(m.pdfs)?m.pdfs:[]),ps=papersOf(m.id),unread=pdfs.filter(p=>p&&p.id&&!ps.some(q=>q.fileId===p.id)),n=needAt(m),sent=os.filter(o=>o.st!=='new'),nw=os.find(o=>o.st==='new');
  const ob=!sent.length&&n?orderBy(m,P.by.map(x=>x.sup)):0,src={garage:'from the garage',pickup:'picked up',deliver:'delivered to the job'}[m.src]||'';
  const tag=s>=5?['Delivered','#3b3c47']:s>=3?['Ordered','#3b3c47']:ob?['Order by '+whenTxt(ob),hot(ob)?'#e92c2b':'#3b3c47']:RUSH(m)?['Needed '+String(m.when||'now').toLowerCase(),'#e92c2b']:null;
  let t='<h1>'+esc(jobOf(m))+(tag?' <span class="pill" style="background:'+tag[1]+';color:#fff;font-size:13px;vertical-align:6px">'+tag[0]+'</span>':'')+'</h1><div class="sub">'+L.length+' item'+(L.length===1?'':'s')+' for '+esc(who(m.from)||'?')+(src?', '+src:'')+', asked '+dayName(m.ts)+' '+tm(m.ts)+'</div>';
  if(os.length){t+='<div class="ans"><div class="l">'+(nw?'Order made, not sent yet':s>=5?'Delivered':'Ordered')+'</div><div class="v">'+$m(os.reduce((a,o)=>a+oTot(o),0))+'</div>'
     +os.map((o,i)=>'<div class="ar'+(i?'':' f')+'" onclick="'+go(o.st==='new'?'send':'order',"'"+o.id+"'")+'"><span>'+esc(SUP(o.sup).name)+', order '+esc(o.no||'')+(o.eta?'<br><span style="color:#b9bac4;font-size:13px">arrives '+whenTxt(o.eta)+'</span>':'')+'</span><b>'+ST[o.st]+'</b></div>').join('')
     +(nw?'<button class="cta" onclick="'+go('send',"'"+nw.id+"'")+'">Send the order</button>':'')+'</div>';}
  else if(C.qs.length&&P.by.length){const sav=P.changed?P.tot-P.baseTot:(P.one&&P.by.length>1?P.one.tot-P.tot:0);
    t+='<div class="ans"><div class="l">'+(P.changed?'Your order, changed by hand':P.miss.length?'Cheapest for the '+(L.length-P.miss.length)+' items that have a price':'Cheapest way to buy everything')+'</div><div class="v">'+$m(P.tot)+'</div>'
     +(P.changed&&Math.abs(sav)>0.005?'<span class="sv'+(sav>0?' m':'')+'">'+$m(Math.abs(sav))+(sav>0?' more':' less')+' than the cheapest way</span>':!P.changed&&sav>0.005?'<span class="sv">'+$m(sav)+' less than buying from one supplier</span>':'')
     +P.by.map((g,i)=>'<div class="ar'+(i?'':' f')+'" style="cursor:default"><span>'+esc(SUP(g.sup).name)+', '+(g.n===1?esc(g.items[0].t):g.n+' items')+'</span><b>'+$m(g.tot)+'</b></div>').join('')
     +'<button class="cta" onclick="P31.order(\''+m.id+'\')">Make the order</button>'+(P.changed?'<button class="lnk" onclick="P31.unpick(\''+m.id+'\')">Back to the cheapest way</button>':'<div class="lnk" style="cursor:default;font-weight:500">Before tax. Nothing is sent until you send it.</div>')+'</div>';}
  else if(st==='busy')t+='<div class="ans"><div class="l">Reading the papers</div><div class="v" style="font-size:26px">About half a minute</div><div class="lnk" style="cursor:default;font-weight:500">The prices show up here by themselves.</div></div>';
  else t+='<div class="ans"><div class="l">'+(m.status==='ordered'?'Marked ordered, no order made here':'No prices yet')+'</div><div class="v" style="font-size:26px">'+(unread.length?unread.length+' paper'+(unread.length>1?'s':'')+' not read yet':'Ask the suppliers for a price')+'</div>'
     +(unread.length?'<button class="cta" onclick="P31.reread(\''+m.id+'\')">Read the paper'+(unread.length>1?'s':'')+'</button>':'<button class="cta" onclick="'+go('ask',"'"+m.id+"'")+'">Ask for prices</button>')+'<button class="lnk" onclick="'+go('quote',"'"+m.id+"','"+((A('psup')[0]||{}).id||'')+"'")+'">Type a price from a call</button></div>';
  /* body */
  const dt=ts=>{const d=new Date(ts),p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());};
  let left='<div class="tm"><div><small>Needed at the job</small><b>'+(n?cap(dayName(n))+' '+tm(n):'No time set')+'</b><input type="datetime-local" aria-label="Needed at the job" value="'+(n?dt(n):'')+'" onchange="P31.setNeed(\''+m.id+'\',this.value)"></div>'
    +'<div><small>'+(sent.length?'Arrives':'Latest time to order')+'</small>'+(sent.length?(()=>{const e=sent.map(o=>o.eta||0).filter(Boolean).sort()[0];return '<b>'+(e?cap(whenTxt(e)):'Not set yet')+'</b><span>set it on the order</span>';})():'<b style="color:'+(ob&&hot(ob)?'#e92c2b':'inherit')+'">'+(ob?cap(whenTxt(ob)):'Set when it is needed')+'</b><span>'+(ob?leftTxt(ob)+(P.by.length?', from '+esc(P.by.map(g=>SUP(g.sup).name.split(' ')[0]).join(' and '))+"'s cut-off":''):'')+'</span>')+'</div></div>'+steps(s);
  const W=sent.length?[]:warns(m,C,P,B);if(W.length)left+=sec('Check before you order',W.length)+W.slice(0,6).map(x=>wn(x[0],x[0]==='r'?'!':'?',x[1])).join('');
  let right='';if(C.qs.length)right+=sec('All the prices','before tax, whole line')+chart(m,C,P,B,os.length>0);
  let low=sec('Papers',pdfs.length?ps.filter(p=>p.sup).length+' of '+pdfs.length+' read':'none yet')+'<div class="c">'+(pdfs.map(p=>{const q=ps.find(x=>x.fileId===p.id);return '<div class="kv"><span><b>'+esc(q&&q.sup?SUP(q.sup).name:(p.name||'paper'))+'</b><br><span class="mut" style="font-size:13px">'+(q?(q.sup?esc(q.kind||'quote')+(q.number?' '+esc(q.number):'')+', '+Object.keys(q.lines||{}).length+' of '+L.length+' items':'not a price paper'):(st==='busy'?'reading…':'not read yet'))+'</span></span>'+(p.u?'<a class="tg" style="text-decoration:none;color:inherit" href="'+esc(p.u)+'" target="_blank" rel="noopener">Open</a>':'')+(q&&q.total>0?'<b>'+$m(q.total)+'</b>':'')+'</div>';}).join('')||none('No papers yet. Attach the quotes to the request and they are read by themselves.'))
    +(String(st).indexOf('err:')===0?'<div class="note a">The papers could not be read: '+esc(st.slice(4))+'</div>':'')
    +'<div class="bts">'+(unread.length&&st!=='busy'?'<button class="bt" onclick="P31.reread(\''+m.id+'\')">Read the '+unread.length+' paper'+(unread.length>1?'s':'')+'</button>':'')+(os.length?'':'<button class="bt" onclick="'+go('ask',"'"+m.id+"'")+'">Ask for prices</button><button class="bt" onclick="'+go('quote',"'"+m.id+"','"+((C.qs[0]||A('psup')[0]||{}).sup||(A('psup')[0]||{}).id||'')+"'")+'">Type a price</button>')+'</div></div>';
  if(!C.qs.length)low=sec('The list',L.length+' item'+(L.length===1?'':'s'))+'<div class="c">'+L.map(l=>'<div class="kv"><span><b style="display:inline-block;width:44px">'+l.q+(l.u&&l.u!=='pc'?' <small class="mut">'+esc(l.u)+'</small>':'')+'</b>'+esc(l.t)+'</span></div>').join('')+'</div>'+low;
  low+=sec('Messages',(()=>{try{return liComments(m).length||'';}catch(e){return '';}})())+msgs(m)
    +'<div class="bts" style="margin-top:18px"><button class="bt wd" onclick="P31.list(\''+m.id+'\')">Open the list: tick items, add, photos, PDFs</button></div>';
  return {t,b:'<div class="two"><div>'+left+'</div><div>'+right+'</div></div>'+low};}

/* ───── ask the suppliers for a price ───── */
function vAsk(){const m=reqs().find(x=>x.id===V.a);if(!m)return none('This request is gone.');const L=lines(m),txt=askText(m,L),e=encodeURIComponent,d=pkDoc(m.id)||{ask:{}},qs=quotesOf(m.id);
  const t='<h1>Ask for prices</h1><div class="sub">'+esc(jobOf(m))+', '+L.length+' item'+(L.length===1?'':'s')+'</div>';
  const rows=A('psup').map(s=>{const asked=(d.ask||{})[s.id],got=qs.some(q=>q.sup===s.id),wa=String(s.phone||'').replace(/\D/g,'');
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
  return {t:'<h1>Order '+esc(o.no)+'</h1><div class="sub">'+esc(s.name)+', '+(o.lines||[]).length+' item'+((o.lines||[]).length===1?'':'s')+', '+$m(oTot(o))+' before tax</div>',
   b:sec('The message','ready to send')+'<div class="c"><div class="msg">'+esc(txt)+'</div></div>'+B[main].replace('wd@','wd p')+'<div class="bts" style="margin-top:8px">'+others.map(k=>B[k].replace(' wd@','" style="flex:1')).join('')+'</div><div class="bts" style="margin-top:8px"><button class="bt wd" onclick="P31.sent(\''+o.id+'\',\'phone\',1)">I already ordered by phone</button></div>'
    +(!s.email&&!s.phone?wn('','!','No email or phone saved for '+esc(s.name)+' yet. Add it under Suppliers.'):'')
    +sec('After this','')+'<div class="c">'+(rest.length?'<div class="kv"><span>Next to send</span><b>'+rest.map(x=>esc(SUP(x.sup).name)+', '+$m(oTot(x))).join('<br>')+'</b></div>':'')+'<div class="kv"><span class="mut">The men will see</span><b>Ordered</b></div><div class="kv"><span class="mut">Not ordering after all?</span><button class="tg" style="border:0;font-family:inherit;cursor:pointer" onclick="P31.delOrder(\''+o.id+'\')">Remove this order</button></div></div>'};}

/* ───── orders ───── */
const OSTEP={new:2,ordered:3,confirmed:3,way:4,delivered:5};
function ordCard(o){const d=invDiff(o);const tag=o.st==='new'?'<span class="go">Send</span>':o.eta&&o.st!=='delivered'?'<span class="tg g">'+cap(dayName(o.eta))+'</span>':o.st==='delivered'?(d?(d.over>0.005?'<span class="tg" style="background:#fde4e2;color:#a3180d">'+$m(d.over)+' over</span>':'<span class="tg g">Invoice OK</span>'):'<span class="tg a">Invoice?</span>'):'';
  return '<div class="card" onclick="'+go(o.st==='new'?'send':'order',"'"+o.id+"'")+'">'+ring(OSTEP[o.st]||3,5,o.st==='new'?'#e92c2b':o.st==='delivered'?'#a3a4b0':'#212229')+'<div class="n"><b>'+esc(siteName(o.site)||'No job')+'</b><small>'+esc(SUP(o.sup).name)+', order '+esc(o.no||'')+', '+day(o.ts)+'</small></div><div class="amt"><b>'+$m(oTot(o))+'</b>'+(tag?'<br>'+tag:'')+'</div></div>';}
const ordRow=o=>{const d=invDiff(o);return row(esc(SUP(o.sup).name)+' · '+esc(siteName(o.site)||'No job'),'Order '+esc(o.no||'')+' · '+day(o.ts)+' · '+(o.lines||[]).length+' lines',$m(oTot(o)),ch(d?(d.over>0.005?$m(d.over)+' over':'Invoice OK'):ST[o.st],d?(d.over>0.005?'d':'g'):o.st==='new'?'d':o.st==='delivered'?'g':''),go('order',"'"+o.id+"'"));};
function vOrders(){const os=A('po').slice().sort((a,b)=>b.ts-a.ts),g=k=>os.filter(o=>o.st===k),open=os.filter(o=>o.st!=='delivered'),tot=open.reduce((a,o)=>a+oTot(o),0),way=g('ordered').length+g('confirmed').length+g('way').length;
  const t='<div class="hero">'+coil(open.length?way/open.length:0,String(open.length),'open')+'<div><h3>'+$m(tot)+'</h3><p>on order right now</p><div class="leg"><span><i style="background:#e92c2b"></i>'+g('new').length+' to send</span><span><i style="background:#8a8b98"></i>'+way+' coming</span><span><i style="background:#5a5b68"></i>'+g('delivered').length+' delivered</span></div></div></div>';
  if(!os.length)return {t,b:'<div class="c" style="margin-top:14px">'+none('No orders yet. An order starts from the prices on a request.')+'</div>'};
  return {t,b:[['new','Not sent yet'],['way','On the way'],['confirmed','Confirmed'],['ordered','Ordered'],['delivered','Delivered']].map(x=>g(x[0]).length?sec(x[1],g(x[0]).length)+'<div class="grid">'+g(x[0]).slice(0,x[0]==='delivered'?12:99).map(ordCard).join('')+'</div>':'').join('')};}
function vOrder(){const o=A('po').find(x=>x.id===V.a);if(!o)return none('This order is gone.');const d=invDiff(o),nx={new:null,ordered:'confirmed',confirmed:'way',way:'delivered'}[o.st];
  const dt=ts=>{const x=new Date(ts),p=v=>String(v).padStart(2,'0');return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())+'T'+p(x.getHours())+':'+p(x.getMinutes());};
  const t='<h1>Order '+esc(o.no)+' <span class="pill" style="background:#3b3c47;color:#fff;font-size:13px;vertical-align:6px">'+ST[o.st]+'</span></h1><div class="sub">'+esc(SUP(o.sup).name)+', '+esc(siteName(o.site)||'No job')+(o.via?', sent by '+VIA[o.via].toLowerCase():'')+'</div>'
    +'<div class="ans"><div class="l">'+(o.st==='delivered'?'Delivered':o.eta?'Arrives':'Total, before tax')+'</div><div class="v"'+(o.eta&&o.st!=='delivered'?' style="font-size:28px"':'')+'>'+(o.eta&&o.st!=='delivered'?cap(whenTxt(o.eta)):$m(oTot(o)))+'</div>'
    +(o.st==='new'?'<button class="cta" onclick="'+go('send',"'"+o.id+"'")+'">Send the order</button>':nx?'<button class="cta" onclick="P31.setSt(\''+o.id+'\',\''+nx+'\')">Mark: '+ST[nx].toLowerCase()+'</button>':'')+'</div>';
  return {t,b:'<div class="two"><div><div class="tm"><div><small>Arrives</small><b>'+(o.eta?cap(dayName(o.eta))+' '+tm(o.eta):'Not set')+'</b><input type="datetime-local" aria-label="Arrives" value="'+(o.eta?dt(o.eta):'')+'" onchange="P31.setEta(\''+o.id+'\',this.value)"></div><div><small>Needed at the job</small><b>'+(o.need?cap(dayName(o.need))+' '+tm(o.need):'No time set')+'</b>'+(o.eta&&o.need&&o.eta>o.need?'<span style="color:#e92c2b;font-weight:700">arrives after it is needed</span>':'')+'</div></div>'
    +steps(OSTEP[o.st]||3)+sec('The story','')+'<div class="c">'+(o.log||[]).map(x=>'<div class="kv"><span>'+esc(x.txt)+'</span><span class="mut" style="font-size:12.5px;white-space:nowrap">'+day(x.ts)+' '+tm(x.ts)+', '+esc(who(x.by))+'</span></div>').join('')+'</div>'
    +'<div class="bts">'+(o.st!=='new'?'<button class="bt" onclick="'+go('invoice',"'"+o.id+"'")+'">'+(o.inv?'Open the invoice':'Add the invoice')+'</button>':'<button class="bt" onclick="P31.delOrder(\''+o.id+'\')">Remove this order</button>')+(o.req?'<button class="bt" onclick="'+go('req',"'"+o.req+"'")+'">The request</button>':'')+'</div></div>'
    +'<div>'+sec('What was ordered',(o.lines||[]).length+' item'+((o.lines||[]).length===1?'':'s'))+'<div class="c"><table><thead><tr><th>Qty</th><th>Item</th><th class="n">Each</th><th class="n">Line</th></tr></thead><tbody>'+(o.lines||[]).map(l=>'<tr><td style="font-weight:800;white-space:nowrap">'+l.q+' '+esc(l.u&&l.u!=='pc'?l.u:'')+'</td><td>'+esc(l.t)+'</td><td class="n">'+$m(l.p)+'</td><td class="n" style="font-weight:700">'+$m(l.p*Q(l))+'</td></tr>').join('')+'</tbody><tfoot><tr><td></td><th>Total'+(o.fee?' (incl. '+$m(o.fee)+' delivery)':'')+'</th><td></td><td class="n">'+$m(oTot(o))+'</td></tr></tfoot></table>'
    +(d?'<div class="note'+(d.over>0.005?' a':'')+'">Invoice '+esc(o.inv.no||'')+': ordered '+$m(d.ord)+', billed '+$m(d.bil)+(d.over>0.005?', '+$m(d.over)+' over':'')+'</div>':'')+'</div></div></div>'};}

/* ───── the Material button opens Purchasing (for the owner and WHO). The app's own Material page stays underneath, as it was. ───── */
function newReq(){close();HOLD=true;try{goTab('mat');}catch(e){}try{openMat();}catch(e){}}
function oldPage(){close();HOLD=true;try{goTab('mat');}catch(e){}bar();}
function openList2(rid){try{openList('mats',rid);const el=document.getElementById('m-list');if(el)el.style.zIndex='99995';}catch(e){}}
function bar(){try{const pg=document.getElementById('pg-mat');if(!pg)return;const old=document.getElementById('p31bar');if(!OK()){if(old)old.remove();return;}
  if(!(old&&old.parentNode===pg&&pg.firstChild===old)){if(old)old.remove();const b=document.createElement('div');b.id='p31bar';b.style.cssText='margin:6px 16px 12px;padding:13px 16px;border-radius:16px;background:#212229;color:#fff;font-weight:700;font-size:15px;align-items:center;gap:9px;cursor:pointer';b.style.setProperty('display','flex','important');
    b.innerHTML=BULB+'<span style="flex:1">Electrix <span style="color:#ff5a4f;font-weight:500">Purchasing</span></span><span style="font-weight:500;color:#b9bac4">Open</span>';b.onclick=()=>open('home');pg.insertBefore(b,pg.firstChild);}}catch(e){}}
function onTab(name){try{if(name!=='mat'){PREV=name||'home';HOLD=false;return;}if(!OK()){bar();return;}bar();if(!HOLD&&!SR)open('home');}catch(e){}}
function hook(){try{const g=typeof goTab==='function'?goTab:null;if(g&&!g.__p31){const f=function(){const a0=arguments[0];const x=g.apply(this,arguments);try{onTab(a0);}catch(e){}return x;};f.__p31=1;goTab=f;window.goTab=f;}}catch(e){}
  try{const g=typeof renderMat==='function'?renderMat:null;if(g&&!g.__p31){const f=function(){const x=g.apply(this,arguments);try{bar();const ae=SR&&SR.activeElement;if(SR&&(V.tab==='home'||V.tab==='req')&&!(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)))R(true);}catch(e){}return x;};f.__p31=1;renderMat=f;window.renderMat=f;}}catch(e){}
  try{const g=typeof liClose==='function'?liClose:null;if(g&&!g.__p31){const f=function(){const x=g.apply(this,arguments);try{const el=document.getElementById('m-list');if(el)el.style.zIndex='';if(SR)R(true);}catch(e){}return x;};f.__p31=1;liClose=f;window.liClose=f;}}catch(e){}}
window.P31={open,close,x:xit,go:nav,pick,pickAll,unpick,order,setNeed,setEta,say:sayMsg,asked,newReq,old:oldPage,list:openList2,reread:id=>{const m=reqs().find(x=>x.id===id);if(m)readPapers(m,true);},q:v=>{SQ=v.trim();R(true);},saveQuote,delQuote,sent,setSt,delOrder,saveInv,credit,accept,saveSup,read,copy:id=>{const m=reqs().find(x=>x.id===id);if(m)clip(askText(m,lines(m)));},_:{compare,plan,lines,book,OK,needAt,orderBy,stage,root:()=>SR}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hook);else hook();setTimeout(hook,1500);
})();
