/* p17 — ✨ Ask (Baruch 11/15): ask anything, or tell it what to do ("pull up 6 Hadassah", "task for Menachem: billing for 5 Garfield").
   Claude runs on the server (function "ask"); every TOOL runs here on the phone, on the data this phone already has,
   through the app's own screens and buttons — so it can never see or do more than the person using it.
   Owner, managers and office only. English + Spanish, light + dark. */
(function(){
const P17=window.P17={};
const $=id=>document.getElementById(id);
const T=s=>{try{return t(s);}catch(e){return s;}};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const M=()=>{try{return me();}catch(e){return null;}};
const full=()=>{const m=M();return !!m&&!m.inactive&&(m.role==='owner'||m.role==='manager'||m.role==='office'||!!m.all);};
const isLead=()=>{const m=M();return !!m&&!m.inactive&&!!m.lead&&!full();};   // 11/15: crew leaders — material by voice, their own jobs, notes
const allowed=()=>full();   // Baruch 11/15 (late): no AI button for any field worker, crew leaders included
const canDef=()=>{const m=M();try{return !!m&&(m.role==='owner'||canHandleMat(m));}catch(e){return false;}};
const LEAD_TOOLS=new Set(['find_jobs','open_job','job_summary','find_material','read_item_list','create_material_request','material_status','add_job_note','open_screen','open_tasks','remember_word','forget_word','change_material_request','hold_order','find_orders','show_orders','read_back_order','copy_order']);
const LG=()=>{try{return lang();}catch(e){return 'en';}};
let msgs=[],busy=false,log=[];   // msgs: what Claude sees; log: what the screen shows
let CTR=null;   // 12/25: the counter (Material screen) is open — {site, keep: the person's own assistant conversation, parked until they leave}
let aiOff=false;   // the server answered "off" (no AI key) — cleared by the next answer that is not
let EV=null;   // 12/24: set while P17.evalRun tests the assistant — nothing is saved, sent or opened then

/*MS-BEGIN — material search: pure functions (no app data, no screen). Tested by wt-items-work/ms_test.js */
const MS=(function(){
  // how people write / say things → one spelling (used on what the person said AND on the catalog names, so both sides meet)
  const NUMW={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,single:1,double:2,triple:3};
  const PHR=[
    [/\b(?:seal[\s-]*ti(?:ght|te)|liquid[\s-]*ti(?:ght|te)|liquidtite)\b/g,'liquidtight'],
    [/\bunderground\s+(?:pipes?|piping|conduit)\b/g,'pvc conduit'],
    [/\block[\s-]+nuts?\b/g,'locknut'],[/\b(?:wall?[\s-]*plates?|walplates?)\b/g,'wallplate'],
    [/\b(?:tie[\s-]*wraps?|zip[\s-]*ties?|cable[\s-]*ties?|ty[\s-]?raps?)\b/g,'cabletie'],
    [/\b(?:wire[\s-]*nuts?|wing[\s-]*nuts?|marrettes?)\b/g,'wirenut'],
    [/\b(?:mud|plaster)[\s-]*rings?\b/g,'mudring'],
    [/\ba\s+coins?\b|\bacorns?\b/g,'acorn'],
    [/\b1900(?:\s+box(?:es)?)?\b/g,'4" square box'],[/\b4[\s-]*(?:sq|square|s)\b(?!")/g,'4" square'],
    [/\bb[ou]u?b+le\s+covers?\b|\bwhile[\s-]+in[\s-]+use\b|\bin[\s-]+use\b/g,'inuse cover'],
    [/\b(?:red[\s-]*heads?|anti[\s-]*shorts?)\b/g,'antishort bushing'],
    [/\bthree[\s-]*way\b|\b3[\s-]*way\b/g,'3-way'],[/\bfour[\s-]*way\b|\b4[\s-]*way\b/g,'4-way'],
    [/\bold[\s-]+work\b/g,'oldwork'],[/\bnew[\s-]+work\b/g,'newwork'],[/\bset[\s-]+screws?\b/g,'setscrew'],
    [/\b(?:weather|water)[\s-]*proof\b/g,'weatherproof'],[/\b(?:knock[\s-]*outs?|nocouts?|k\.?o\.?s?)\b/g,'knockout'],
    [/\bsch(?:edule)?\.?\s*(40|80)\b/g,'sch$1'],[/\bby the (?:foot|ft)\b/g,' '],
    [/\bnm[\s-]?b\b/g,'romex'],[/\bdual[\s-]+function\b/g,'dualfunction'],[/\bhole[\s-]+saws?\b/g,'holesaw'],
    [/\bsmoke(?:\s+(?:detectors?|alarms?))?\b|\bsmokes\b/g,'smoke'],[/\bco\s+(?:detectors?|alarms?)\b|\bcarbon(?:\s+monoxide)?\b/g,'co'],
    [/\bground(?:ing)?[\s-]+rods?\b/g,'groundrod'],[/\bload[\s-]+centers?\b/g,'panel'],[/\bmale\s+ad[a]?pt[eo]rs?\b/g,'male adapter'],
    [/\bflood[\s-]+lights?\b/g,'floodlight'],[/\bnight[\s-]+lights?\b/g,'nightlight'],[/\bspot[\s-]+lights?\b/g,'spotlight'],
  ];
  // one word for the same thing (both sides)
  const CANON={pipe:'conduit',piping:'conduit',outlet:'receptacle',recep:'receptacle',recept:'receptacle',plug:'receptacle',gfi:'gfci',nm:'romex',nmb:'romex',
    sealtite:'liquidtight',sealtight:'liquidtight',glue:'cement',conecter:'connector',connecter:'connector',conector:'connector',conn:'connector',nipel:'nipple',roed:'rod',
    cloed:'close',porslein:'porcelain',lite:'light',lites:'light',lamp:'bulb',lamps:'bulb',spot:'spotlight',brkr:'breaker',ell:'elbow',sweep:'elbow',decorator:'decora',
    wallplates:'wallplate',plate:'wallplate',plates:'wallplate',plats:'wallplate',disco:'disconnect',xfmr:'transformer',stapel:'staple',screwless:'screwless',thermo:'thermostat',tstat:'thermostat'};
  // catalog words that also answer to another word (catalog side only)
  const ALSO={lfnc:['liquidtight'],lfmc:['liquidtight'],fmc:['greenfield','flex'],greenfield:['flex'],ent:['smurf'],pancake:['pan'],acorn:['clamp'],housing:['can'],cement:['pvc'],
    octagon:['round'],luxrite:['lr'],duplex:['receptacle'],tandem:['twin'],twin:['tandem'],afci:['arc'],sealtite:['liquidtight'],staple:['romex'],squeeze:['flex'],urd:['underground'],
    handy:['utility'],utility:['handy'],lug:['lugs'],mc:['bx'],ser:['service'],seu:['service']};
  const STOPW=new Set('a an the of for with and or some please need needs i we me my want get send give to on at just also x pc pcs piece pieces ea each that this it is are be from by per one asap new more extra'.split(' '));
  const KINDS=['inch','gauge','awg','amps','gang','pole','way','ckt'];
  const plural=w=>/^[a-z]{2,}(ch|sh|x|ss)es$/.test(w)?w.slice(0,-2):/^[a-z]{4,}ies$/.test(w)?w.slice(0,-3)+'y':/^[a-z]{3,}s$/.test(w)&&!/(ss|us|is)$/.test(w)?w.slice(0,-1):w;
  const canon=w=>{w=plural(w);return CANON[w]||w;};
  // edit distance where swapping two neighbouring letters counts as one mistake
  function osa(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>1)return 2;if(a===b)return 0;let p2=null,p=[];for(let j=0;j<=n;j++)p[j]=j;
    for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++){const k=a[i-1]===b[j-1]?0:1;c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+k);if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])c[j]=Math.min(c[j],p2[j-2]+1);}p2=p;p=c;}return p[n];}
  const sizeNum=s=>{let m;if((m=/^(\d+)-(\d+)\/(\d+)$/.exec(s)))return +m[1]+m[2]/m[3];if((m=/^(\d+)\/(\d+)$/.exec(s)))return m[1]/m[2];return +s;};
  // the text with every size / gauge / amp / gang written ONE way
  function norm(s){s=' '+String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')+' ';
    s=s.replace(/[\u201c\u201d\u2033]/g,'"').replace(/[\u2018\u2019\u2032]/g,"'").replace(/''/g,'"').replace(/[\u2013\u2014]/g,' - ').replace(/\u00bd/g,'1/2').replace(/\u00be/g,'3/4').replace(/\u00bc/g,'1/4').replace(/[\u00b0\u00ba]/g,' ').replace(/[\u00d8]/g,' ');
    s=s.replace(/https?:\/\/\S+/g,' ').replace(/[(),;:!?\[\]{}|*=~]/g,' ').replace(/(\d)\.(?!\d)/g,'$1 ').replace(/([a-z])\./g,'$1 ').replace(/&/g,' ');
    s=s.replace(/\b(\d+)\s*x\s+(?=\S)/g,' ');                                           // "10x pancakes": the amount is not part of the item
    s=s.replace(/\b(\d+)\s+degrees?\b/g,'$1');
    s=s.replace(/\binch\s+and\s+(?:a|one)\s+quarter\b/g,'1-1/4"').replace(/\binch\s+and\s+(?:a|one)\s+half\b/g,'1-1/2"').replace(/\b(two|2)\s+and\s+(?:a|one)\s+half(?:\s+inch(?:es)?)?\b/g,'2-1/2"')
       .replace(/\b(?:one|a)?\s*half[\s-]+inch\b/g,' 1/2"').replace(/\bthree[\s-]+quarters?(?:[\s-]+(?:of\s+an\s+)?inch)?\b/g,'3/4"').replace(/\bquarter[\s-]+inch\b/g,'1/4"');
    s=s.replace(/\b(one|two|three|four|five|six|single|double|triple)(?=[\s-]+(?:inch|inches|gang|pole|way|phase)\b)/g,(w)=>String(NUMW[w]));
    s=s.replace(/\b(\d+)[\s-]+(\d)\/(2|4|8|16)\b/g,(w,a,b,c)=>+b<+c&&+a<=6?a+'-'+b+'/'+c:w);                    // 1 1/4 → 1-1/4
    s=s.replace(/(\d+-\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*-?\s*(?:inches|inch|in\b(?![-\/])(?!\s+(?:the|a|stock|garage|each|case|box|wall|use)\b))/g,(w,a)=>{const m=/^(\d+)\/(\d+)$/.exec(a);return m&&+m[1]>=+m[2]?w:a+'"';});   // 16/2 in-wall is not inches
    s=s.replace(/(\d)\s+"/g,'$1"');
    s=s.replace(/(^|[^\d\/"-])(1\/2|3\/4|1\/4|3\/8|5\/8|7\/8|1-1\/4|1-1\/2|2-1\/2|3-1\/2)(?![\d\/"-])/g,'$1$2"');   // a bare trade size is inches
    s=s.replace(/\b(\d{2,4})\s*-?\s*(?:amperes?|amps?)\b/g,'$1a').replace(/\b(\d{2,4})\s?a\b(?!\s*(?:coin|acorn))/g,'$1a');
    s=s.replace(/(^|[^\d\/-])([1-9])\s*-?\s*(?:gangs?|g)\b/g,'$1$2-gang').replace(/(^|[^\d\/-])([1-4])\s*-?\s*(?:poles?|p)\b/g,'$1$2-pole').replace(/(^|[^\d\/-])([1-4])\s*-?\s*ph(?:ase)?\b/g,'$1$2-phase');
    s=s.replace(/\b(\d{1,2})[\s-]*(?:circuits?|circus|spaces?|cir|ckt)\b/g,'$1-circuit');
    s=s.replace(/(?:#|\bnumber\s+|\bno\s+|\bnum\s+)(\d{1,3}(?:\/0)?)\b/g,' #$1 ').replace(/\b(\d{1,2})#/g,' #$1 ').replace(/\b(\d{1,2})\s*(?:awg|gauge|ga)\b/g,' #$1 ').replace(/\b(\d{3})\s*(?:kcmil|mcm)\b/g,' #$1 ').replace(/\b(\d{3})\s*(?=urd\b)/g,' #$1 ');
    s=s.replace(/\b(6|8|10|12|14|16|18|22)\s*(?:-|\s|\sto\s|\stwo\s|\s?\/\s?)\s*([234])\b(?![\/"-]|\s*(?:gang|pole|way|inch|ft|feet|"|x\b))/g,'$1/$2').replace(/\b(6|8|10|12|14)\s+(?:to|two)\b/g,'$1/2');
    s=s.replace(/(\d+(?:\.\d+)?)\s*(?:feet|foot|ft\b|'(?!\w))/g,'$1ft ');
    s=s.replace(/\b([1-4])[\s-]*holes?\b/g,'$1hole').replace(/\b(?:con+ect[eo]rs?|conn?ecters?)\b/g,'connector').replace(/\broeds?\b/g,'rod').replace(/\bnipels?\b/g,'nipple').replace(/\bcloed\b/g,'close').replace(/\bstapels\b/g,'staples').replace(/\bgroun\b/g,'ground');
    PHR.forEach(([a,b])=>{s=s.replace(a,b);});
    return s.replace(/\s+/g,' ').trim();}
  // split a normalised text into its sizes (by kind) and its plain words
  function parse(text){const n=norm(text);const A={inch:[],gauge:[],awg:[],amps:[],gang:[],pole:[],way:[],ckt:[],len:[]};let rest=n;const cut=(re,f)=>{rest=rest.replace(re,(...m)=>{f(m);return ' ';});};
    cut(/((?:\d\/0|\d{1,3})(?:-(?:\d\/0|\d{1,3})){2,3})(?![\d\/"])/g,m=>{const p=m[1].split('-');A.awg.push(p[0]);A.ser=m[1];});          // 4-4-4-6 SER
    cut(/(\d+-\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)"\s*-\s*(\d+-\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)"/g,m=>{A.inch.push(m[1],m[2]);A.range=[sizeNum(m[1]),sizeNum(m[2])];});
    cut(/(\d+-\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)"/g,m=>A.inch.push(m[1]));
    cut(/(?:^|\s)(\d{1,2}\/[2-4](?:\/\d)?)(?=\s|$)/g,m=>A.gauge.push(m[1]));
    cut(/(?:^|\s)#?(\d\/0)(?=\s|$)/g,m=>A.awg.push(m[1]));cut(/#(\d{1,3})\b/g,m=>A.awg.push(m[1]));
    cut(/\b(\d{2,4})a(?:\/(\d{2,4})a)?\b/g,m=>{A.amps.push(m[1]);if(m[2])A.amps.push(m[2]);});
    cut(/\b(\d)-gang\b/g,m=>A.gang.push(m[1]));cut(/\b(\d)-pole\b/g,m=>A.pole.push(m[1]));cut(/\b(\d)-way\b/g,m=>A.way.push(m[1]));cut(/\b(\d{1,2})-circuit\b/g,m=>A.ckt.push(m[1]));
    cut(/\b(\d+(?:\.\d+)?)ft\b/g,m=>A.len.push(m[1]));
    let W=rest.split(/[\s\/]+/).map(w=>w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,'')).filter(Boolean);
    W=W.map(canon).filter(w=>w&&!STOPW.has(w));
    return {n,A,W};}
  // what the person said → what to look for (a leading bare number is the amount, not the item)
  function query(text){const p=parse(text);let W=p.W.slice();while(W.length>1&&/^\d+$/.test(W[0])&&!/^(90|45|22)$/.test(W[0]))W.shift();
    W=W.filter(w=>!/^(wire|cable|roll|coil|reel|stick|length|bag|case|bucket|size|kind|type|thing|regular|normal|standard)$/.test(w)||p.W.length<=1);
    const soft=p.W.filter(w=>/^(wire|cable|roll|coil|reel|stick)$/.test(w));
    return {n:p.n,A:p.A,W:[...new Set(W)],soft};}
  const MODEL=/^(?=.*\d)(?=.*[a-z])[a-z0-9-]{4,}$/;
  // one catalog item, ready to be matched
  function item(x){const p=parse(x.name);const nameT=new Set(p.W);const aka=[].concat(x.aka||[]).concat(x.alias?[x.alias]:[]);const akaT=new Set();const A=p.A;
    aka.forEach(a=>{const q=parse(a);q.W.forEach(w=>akaT.add(w));});
    [x.brand,x.model].filter(Boolean).forEach(a=>parse(a).W.forEach(w=>akaT.add(w)));
    const hayT=new Set();[x.desc].filter(Boolean).forEach(a=>parse(a).W.forEach(w=>hayT.add(w)));
    [...nameT].forEach(w=>(ALSO[w]||[]).forEach(a=>akaT.add(a)));
    // family = the same thing in other sizes: the words of the name without its sizes and without part numbers
    if(nameT.has('breaker')&&A.amps.length&&!A.pole.length&&!/tandem|twin|quad|main|filler|3-phase/.test(p.n))A.pole=['1'];   // a plain breaker is single-pole
    const fam=p.W.filter(w=>!MODEL.test(w)||/^sch\d+$/.test(w)).join(' ');
    return {x,A,nameT,akaT,hayT,fam,nlen:p.W.length};}
  function index(list){const it=[],post=new Map(),df=new Map();const put=(w,i,lv)=>{let m=post.get(w);if(!m){m=new Map();post.set(w,m);}if((m.get(i)||0)<lv)m.set(i,lv);};
    (list||[]).forEach(x=>{if(!x||!x.name||x.hidden||x.mergedInto)return;const o=item(x),i=it.length;it.push(o);
      o.nameT.forEach(w=>{put(w,i,1);df.set(w,(df.get(w)||0)+1);});o.akaT.forEach(w=>put(w,i,.92));o.hayT.forEach(w=>put(w,i,.3));});
    return {it,post,df,vocab:[...post.keys()],N:it.length||1};}
  // every catalog word that answers to one word the person said, with how well
  function wordHits(ix,w){const out=new Map();const add=(v,s)=>{if((out.get(v)||0)<s)out.set(v,s);};if(ix.post.has(w))add(w,1);
    if(/^\d+$/.test(w))return out;                                                       // numbers match exactly or not at all
    for(const v of ix.vocab){if(v===w||/^\d/.test(v))continue;
      if(w.length>=4&&v.length>w.length&&v.startsWith(w))add(v,.8);
      else if(w.length>=5&&v.length>=4&&v[0]===w[0]&&osa(w,v)<=1)add(v,.85);
      else if(w.length>=7&&v.length>=5&&w.startsWith(v)&&w.length-v.length<=3)add(v,.7);}
    return out;}
  // does the item carry a different size than the one asked?  (only kinds the item itself names)
  function clash(qA,iA){for(const k of KINDS){const q=qA[k];if(!q||!q.length)continue;const h=iA[k];if(!h||!h.length)continue;
      if(k==='inch'&&iA.range){if(!q.every(v=>h.includes(v)||(sizeNum(v)>=iA.range[0]&&sizeNum(v)<=iA.range[1])))return k;continue;}
      if(!q.every(v=>h.includes(v)))return k;}
    return '';}
  const label=(A,kinds)=>kinds.map(k=>k==='inch'?A.inch.map(v=>v+'"').join(' x '):k==='gauge'?A.gauge.join(' '):k==='awg'?(A.ser||A.awg.map(v=>/\//.test(v)||+v>=100?v:'#'+v).join(' ')):k==='amps'?A.amps.map(v=>v+'A').join('/'):k==='gang'?A.gang.map(v=>v+'-gang').join(' '):k==='pole'?A.pole.map(v=>v+'-pole').join(' '):k==='way'?A.way.map(v=>v+'-way').join(' '):k==='ckt'?A.ckt.map(v=>v+'-circuit').join(' '):A.len.map(v=>v+'ft').join(' ')).filter(Boolean).join(' ');
  const sizeSort=(a,b)=>{const f=s=>{const m=/^#?(\d+-\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)/.exec(s.size);return m?sizeNum(m[1]):1e9;};return f(a)-f(b)||(a.size<b.size?-1:1);};
  /* search(ix, text, opt) → {q, hits:[{o,score,cover}], weak:[…]}
     opt.freq {id:n} how often the team asked for each item · opt.boost {id:n} extra (company default / the person's own word) */
  function search(ix,text,opt){opt=opt||{};const q=query(text);const fq=opt.freq||{},boost=opt.boost||{};const hasA=KINDS.some(k=>q.A[k].length);
    if(!q.W.length&&!hasA)return {q,hits:[],weak:[]};
    const idf=w=>Math.log(1+ix.N/((ix.df.get(w)||0)+1));const H=q.W.map(w=>({w,hits:wordHits(ix,w)}));
    H.forEach(h=>{let d=0;h.hits.forEach((s,v)=>{d=Math.max(d,ix.df.get(v)||0);});h.wt=h.hits.size?Math.max(.6,Math.log(1+ix.N/(d+1))):Math.max(2.2,idf(h.w));});
    const BR=/^(\d+|leviton|eaton|siemens|ge|lutron|luxrite|arlington|milwaukee|klein|southwire|carlon|honeywell|panasonic|cooper|legrand|hubbell|homeline|qo|white|black|gray|grey|ivory|almond|bronze|brown|red|green|blue|cheap|small|big|large)$/;   // a brand or a color narrows the choice, it is not the thing itself
    H.forEach(h=>{if(BR.test(h.w))h.wt*=.45;});H.forEach(h=>{if(/^\d+$/.test(h.w)&&!h.hits.size)h.wt=.5;});   // a bare number that is in no item name is an amount or a note{const L=H.filter(h=>!BR.test(h.w));if(L.length>1)L[L.length-1].wt*=1.3;}   // the last word is usually the thing itself ("box cover" = a cover)   // the last word is usually the thing itself ("box cover" = a cover)
    const tot=H.reduce((a,h)=>a+h.wt,0)||1;const acc=new Map();const totC=H.reduce((a,h)=>a+(BR.test(h.w)?0:h.wt),0);
    H.forEach((h,k)=>{const best=new Map();h.hits.forEach((s,v)=>{ix.post.get(v).forEach((lv,i)=>{const z=s*lv;if((best.get(i)||0)<z)best.set(i,z);});});
      best.forEach((z,i)=>{let a=acc.get(i);if(!a){a={sum:0,n:0,name:0,core:0};acc.set(i,a);}a.sum+=z*h.wt;a.n++;if(!BR.test(h.w))a.core+=z*h.wt;if(z>=.7)a.name++;});});
    const cand=q.W.length?[...acc.keys()]:ix.it.map((o,i)=>i);const hits=[],weak=[];
    for(const i of cand){const o=ix.it[i];if(clash(q.A,o.A))continue;const a=acc.get(i)||{sum:0,n:0,name:0,core:0};
      let has=0,miss=0;KINDS.forEach(k=>{if(q.A[k].length){if(o.A[k].length)has++;else miss++;}});
      const cover=q.W.length?(a.sum+has*2)/(tot+(has+miss)*2):1;                        // a size that fits counts like a word that fits
      if(!q.W.length&&!has)continue;
      let sc=cover*100+has*14-miss*9-Math.min(12,Math.max(0,o.nlen-q.W.length)*1.4);
      if(q.A.len.length&&o.A.len.length&&q.A.len.some(v=>o.A.len.includes(v)))sc+=6;
      q.soft.forEach(w=>{if(o.nameT.has(w))sc+=3;});
      if(/leviton/i.test((o.x.brand||'')+' '+o.x.name))sc+=6;if(o.x.fav)sc+=3;
      sc+=Math.min(30,(fq[o.x.id]||0)*3)+(boost[o.x.id]||0)+(o.x.bought?Math.min(10,Math.log2(1+o.x.bought)*2):0);
      const row={o,score:sc,cover};
      if(cover>=.6&&(a.name>0||!q.W.length)&&(!totC||a.core/totC>=.5))hits.push(row);else if(cover>=.3&&a.name>0)weak.push(row);}
    const by=(a,b)=>b.score-a.score||(a.o.x.name<b.o.x.name?-1:1);hits.sort(by);weak.sort(by);
    return {q,hits,weak};}
  // the same thing in several sizes becomes ONE line with its sizes, when the person named no size
  function group(res,lim){const q=res.q,out=[];const top=res.hits.slice(0,60);const fams=new Map();
    top.forEach(h=>{let g=fams.get(h.o.fam);if(!g){g=[];fams.set(h.o.fam,g);}g.push(h);});const done=new Set();
    for(const h of top){if(out.length>=(lim||8))break;let g=fams.get(h.o.fam);if(done.has(h.o.fam))continue;
      const full=m=>KINDS.every(k=>!q.A[k].length||m.o.A[k].length);if(g.some(full))g=g.filter(full);if(!g.includes(h)){out.push({one:h});continue;}
      if(g.length<2){out.push({one:h});continue;}
      const kinds=KINDS.concat(['len']).filter(k=>new Set(g.map(m=>(k==='awg'&&m.o.A.ser)||m.o.A[k].join(','))).size>1);
      const labs=g.map(m=>label(m.o.A,kinds));
      if(!kinds.length||!labs[g.indexOf(h)]){out.push({one:h});continue;}       // not a clean family: leave the items as they are
      const seen=new Set(),mem=[];g.forEach((m,k)=>{if(!labs[k]||seen.has(labs[k]))return;seen.add(labs[k]);mem.push({size:labs[k],h:m});});   // two items with the same size: the better one stands for it
      if(mem.length<2){out.push({one:h});continue;}
      done.add(h.o.fam);out.push({fam:mem.sort(sizeSort),kinds,best:h});}
    return out;}
  // the family's name: the item's name without its own size
  function famName(o,kinds){let n=String(o.x.name);const A=o.A;const esc=s=>s.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&');
    if(kinds.includes('inch'))A.inch.forEach(v=>{n=n.replace(new RegExp('(^|[^\\d/-])'+esc(v)+'\\s*(?:"|\u201d|\u2033|-?\\s*inch(?:es)?|\\bin\\b)?(?![\\d/])','i'),'$1');});
    if(kinds.includes('gauge'))A.gauge.forEach(v=>{n=n.replace(new RegExp(esc(v)+'(?![\\d/])'),'');});
    if(kinds.includes('awg')){if(A.ser)n=n.replace(A.ser,'');A.awg.forEach(v=>{n=n.replace(new RegExp('#?'+esc(v)+'(?:\\s*(?:awg|kcmil))?(?![\\d/])','i'),'');});}
    if(kinds.includes('amps'))n=n.replace(/\b\d{2,4}\s*A(?:\/\d{2,4}\s*A)?\b/g,'');
    if(kinds.includes('gang'))n=n.replace(/\b\d[\s-]*gang\b/i,'');if(kinds.includes('pole'))n=n.replace(/\b\d[\s-]*pole\b/i,'');if(kinds.includes('way'))n=n.replace(/\b\d[\s-]*way\b/i,'');
    if(kinds.includes('ckt'))n=n.replace(/\b\d{1,2}[\s-]*(?:circuit|space)s?\b/i,'');if(kinds.includes('len'))n=n.replace(/\b\d+\s*(?:ft|')(?![\w])/i,'');
    return n.replace(/\(\s*\)/g,'').replace(/\s+([,)])/g,'$1').replace(/\s{2,}/g,' ').replace(/^[\s\u2014,x-]+|[\s\u2014,x-]+$/g,'').trim();}
  // a person's own word, written one way ("Pancakes " = "pancake")
  const phrase=s=>String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u201c\u201d\u2033]/g,'"').replace(/[^a-z0-9"#\/ -]+/g,' ').split(/\s+/).filter(Boolean).map(plural).join(' ').slice(0,60).trim();
  const inPhrase=(hay,p)=>!!p&&(' '+hay+' ').includes(' '+p+' ');
  // the same product already on the list?  same words (any order) and the same sizes
  const key=x=>{const p=parse(typeof x==='string'?x:x.name);const W=[...new Set(p.W.filter(w=>!MODEL.test(w)||/^sch\d+$/.test(w)))].sort().join(' ');return W+'|'+KINDS.map(k=>(k==='awg'&&p.A.ser)||p.A[k].slice().sort().join(',')).join('|');};
  return {norm,parse,query,item,index,search,group,famName,clash,phrase,inPhrase,key,osa,sizeNum,KINDS,label};
})();
/*MS-END*/

// ── matching spoken / misspelled names ──
const ABBR={rd:'road',dr:'drive',ln:'lane',ave:'avenue',av:'avenue',ct:'court',st:'street',pl:'place',blvd:'boulevard',hwy:'highway',tpke:'turnpike',ter:'terrace',cir:'circle',pkwy:'parkway'};
const STOP=new Set(['ny','nj','spring','valley','monsey','suffern','airmont','monroe','new','city','the','job','jobs','at','in','on','for','of','to','pull','up','open','show','me','please','a','an','unit']);
const norm=w=>{w=String(w||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');w=ABBR[w]||w;return w.replace(/(.)\1+/g,'$1');};
const NUMW={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10};
const words=s=>String(s||'').split(/[\s,.#\-\/]+/).map(w=>{const k=String(w).toLowerCase();return NUMW[k]!=null?String(NUMW[k]):w;}).map(norm).filter(Boolean);
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return m||n;let p=Array(n+1).fill(0).map((_,i)=>i);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[n];}
const sim=(a,b)=>{if(a===b)return 1;if(/^\d/.test(a)||/^\d/.test(b))return 0;if(b.startsWith(a)&&a.length>=3)return .9;return 1-lev(a,b)/Math.max(a.length,b.length);};
function score(q,name){const Q=words(q).filter(w=>!STOP.has(w)),N=words(name);if(!Q.length||!N.length)return 0;let s=0,need=0;
  for(const w of Q){let b=0;for(const x of N)b=Math.max(b,sim(w,x));if(/^\d/.test(w)){need++;if(b<1)return 0;}s+=b>=.62?b:0;}
  return s/Q.length;}
function bestOf(list,q,nameFn,n){return list.map(x=>({x,s:score(q,nameFn(x))})).filter(o=>o.s>=.5).sort((a,b)=>b.s-a.s).slice(0,n||8);}

// ── what the phone may see ──
const vis=s=>{try{return siteVisible(s,M());}catch(e){return true;}};
const jobsAll=()=>(D.sites||[]).filter(s=>s&&!s.deleted&&vis(s));
const crewName=id=>{const c=(D.crews||[]).find(x=>x.id===id);return c?c.name:'';};
const nm=id=>{try{return nameOf(id);}catch(e){return id;}};
const sname=id=>{try{return siteName(id);}catch(e){const s=(D.sites||[]).find(x=>x.id===id);return s?s.name:'';}};
const dk=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));
const dayStart=k=>{const [y,m,d]=String(k).split('-').map(Number);const g=new Date(Date.UTC(y,m-1,d,12));const off=new Date(g.toLocaleString('en-US',{timeZone:'America/New_York'})).getTime()-new Date(g.toLocaleString('en-US',{timeZone:'UTC'})).getTime();return Date.UTC(y,m-1,d)-off;};
const hm=ms=>new Date(ms).toLocaleTimeString(LG()==='es'?'es-US':'en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
const tosOf=j=>Array.isArray(j.to)?j.to:j.to?[j.to]:[];
const closeAsk=()=>{const o=$('p17');if(o)o.classList.add('hid');leaveCounter();};

const TOOLS={
  find_jobs({query}){const olds=s=>{try{return siteOldNames(s);}catch(e){return [];}};   // 12/9: a job is also found by a name it had before
    const A=bestOf(jobsAll(),query,s=>s.name,8),B=bestOf(jobsAll().filter(s=>olds(s).length&&!A.some(o=>o.x===s)),query,s=>olds(s).join(' · '),8);
    return A.concat(B).sort((a,b)=>b.s-a.s).slice(0,8).map(({x,s})=>({id:x.id,name:x.name,stage:x.stage||'',crew:crewName(x.crew),match:+s.toFixed(2)}));},
  open_job({job_id}){const s=(D.sites||[]).find(x=>x.id===job_id);if(!s||!vis(s))return {ok:false,error:'no such job'};closeAsk();openFolder(job_id);return {ok:true,opened:s.name,_act:'📂 '+T('Opened')+' '+s.name};},
  job_summary({job_id}){const s=(D.sites||[]).find(x=>x.id===job_id);if(!s||!vis(s))return {error:'no such job'};const now=Date.now();
    const tasks=(D.jobs||[]).filter(j=>j.site===job_id&&j.status!=='done'&&!j.deleted).slice(0,15).map(j=>({to:tosOf(j).map(x=>nm(x)||crewName(x)),what:String(j.desc||'').slice(0,120),due:j.due||'',from:nm(j.from)}));
    const notes=(D.keep||[]).filter(n=>n&&!n.deleted&&n.site===s.id).sort((a,b)=>(b.edited||0)-(a.edited||0)).slice(0,6).map(n=>({by:nm(n.owner),text:String((n.title?n.title+': ':'')+(n.body||'')+(n.items&&n.items.length?' '+n.items.map(i=>(i.done?'✓':'☐')+i.t).join('; '):'')).slice(0,240),when:n.edited?dk(n.edited):''}));
    const orr=(D.orr||[]).filter(o=>o.site===job_id&&!o.deleted).map(o=>({step:o.step||'',wo:o.wo||'',last:((o.log||[]).slice(-1)[0]||{}).txt||''}));
    let hrs=null;try{const ps=hrPunches(now-14*864e5,now,p=>p.site===job_id);const by={};ps.forEach(p=>{by[nm(p.who)]=(by[nm(p.who)]||0)+punchDur(p);});hrs=Object.fromEntries(Object.entries(by).map(([k,v])=>[k,+v.toFixed(2)]));}catch(e){}
    return {name:s.name,stage:s.stage||'',crew:crewName(s.crew),managers:(()=>{try{return mgrNames(s);}catch(e){return '';}})(),open_tasks:tasks,latest_notes:notes,orr,files:(s.files||[]).length,...(isLead()?{}:{hours_last_14_days:hrs})};},
  find_people({query}){const P=(D.emps||[]).filter(e=>!e.inactive).map(e=>({id:e.id,name:e.name,role:e.role,title:e.title||'',crew:crewName(e.crew),aka:e.id==='o2'||/menachem/i.test(e.name)?'Nachum':''}));
    const C=(D.crews||[]).map(c=>({id:c.id,name:c.name,role:'crew',title:c.type||'',crew:'',aka:''}));
    return bestOf(P.concat(C),query,x=>x.name+' '+x.aka+' '+x.title,8).map(({x,s})=>Object.assign({},x,{match:+s.toFixed(2)}));},
  create_task(i){return draftTask(i);},
  set_schedule(i){return draftSched(i);},
  create_material_request(i){return draftMat(i);},
  change_material_request(i){return draftChg(i);},
  hold_order(){return holdMark();},
  find_orders(i){return ordFind(i||{});},
  show_orders(i){return ordShow(i||{});},
  read_back_order(i){return ordBack(i||{});},
  copy_order(i){return ordCopy(i||{});},
  _doTask({to,text,job_id,due,priority}){const m=M();text=String(text||'').trim();if(!text)return {ok:false,error:'no text'};
    let tg=[];try{tg=assignTargets().map(x=>x.id);}catch(e){}tg.push(m.id);
    to=(Array.isArray(to)?to:[to]).filter(Boolean);const bad=to.filter(x=>!tg.includes(x));if(bad.length)return {ok:false,error:'cannot send to: '+bad.join(', ')};if(!to.length)return {ok:false,error:'nobody picked'};
    if(job_id&&!(D.sites||[]).some(s=>s.id===job_id&&vis(s)))return {ok:false,error:'no such job'};
    const before=(D.jobs[0]||{}).id;
    openJob();
    document.querySelectorAll('#jAssign input').forEach(i=>{i.checked=to.includes(i.value);});try{jobWord();}catch(e){}
    const sel=$('jSite');if(job_id){if(![...sel.options].some(o=>o.value===job_id)){const o=document.createElement('option');o.value=job_id;o.textContent=sname(job_id);sel.appendChild(o);}sel.value=job_id;}else sel.value='';
    document.querySelectorAll('#jAssign input').forEach(i=>{i.checked=to.includes(i.value);});
    $('jDesc').value=text;const dv=['','Today','Tomorrow morning','This week','ASAP'].includes(due||'')?(due||''):'';$('jDue').value=dv;
    $('jPri').className=priority?'sw on':'sw';
    saveJob();
    const nj=D.jobs[0];if(!nj||nj.id===before){hide('m-job');return {ok:false,error:'not sent'};}
    hide('m-job');const who=to.map(x=>nm(x)||crewName(x)).join(' + ');
    return {ok:true,task_id:nj.id,sent_to:who,job:job_id?sname(job_id):'',_act:'✅ '+T('Task sent to')+' '+who+(job_id?' — '+sname(job_id):''),_undo:nj.id};},
  _doMat({job_id,address,items,when,get,note}){return sendMat({job_id,address,items,when,get,note});},
  open_tasks({person_id,job_id}){const L=(D.jobs||[]).filter(j=>j.status!=='done'&&!j.deleted&&(!job_id||j.site===job_id)&&(!person_id||tosOf(j).includes(person_id)||j.from===person_id));
    return {count:L.length,tasks:L.slice(0,25).map(j=>({to:tosOf(j).map(x=>nm(x)||crewName(x)),what:String(j.desc||'').slice(0,100),job:j.site?sname(j.site):'',due:j.due||'',from:nm(j.from),days_old:Math.floor((Date.now()-(j.ts||0))/864e5),priority:!!j.pri}))};},
  async hours({from,to,person_id,job_id}){const a=dayStart(from),b=dayStart(to)+864e5;if(!(a<b))return {error:'bad dates'};
    // older months come from the server — only the person/job asked about, so nothing gets cut off
    let part=false;try{if(a<Date.now()-118*864e5&&window.EX_loadRange){const r=await window.EX_loadRange('punches',a,Math.min(b,Date.now()),{site:job_id||null,who:person_id||null,limit:5000});part=!r||!r.ok||!!r.full;}}catch(e){part=true;}
    const m=M();const ps=hrPunches(a,b,p=>(!person_id||p.who===person_id)&&(!job_id||p.site===job_id)&&(()=>{try{const e=(D.emps||[]).find(x=>x.id===p.who);return p.who===m.id||seesHoursOf(m,e);}catch(_){return true;}})());
    const add=(o,k,v)=>{o[k]=+((o[k]||0)+v).toFixed(2);};const byP={},byJ={},byD={};let tot=0;
    ps.forEach(p=>{const h=punchDur(p);tot+=h;add(byP,nm(p.who),h);add(byJ,p.site?sname(p.site):(p.newJob&&p.newJob.text)||'(no job)',h);add(byD,dk(p.in),h);});
    const out={from,to,total:+tot.toFixed(2),by_person:byP,by_job:byJ,by_day:byD,shifts:ps.length};if(part)out.warning='Some older entries could not be loaded — the numbers may be low. Ask for one job or one person, or a shorter period.';return out;},
  working_now(){const now=Date.now(),m=M();const open=(D.punches||[]).filter(p=>!p.out&&!p.voided&&p.in>now-20*36e5&&p.in<=now);
    const seen=e=>{try{return p=>p.who===m.id||seesHoursOf(m,(D.emps||[]).find(x=>x.id===p.who));}catch(_){return ()=>true;}};
    const L=open.filter(seen()).map(p=>({who:nm(p.who),job:p.site?sname(p.site):(p.newJob&&p.newJob.text)||'',since:hm(p.in),away:p.away?hm(p.away):''}));
    return {clocked_in:L,schedule_today:TOOLS.schedule({date:dk(now)}).crews};},
  schedule({date}){const out=[];(D.crews||[]).forEach(c=>{let s=null;try{s=schedDay(c.id+'|'+date);}catch(e){s=(D.sched||{})[c.id+'|'+date];}
    if(!s)return;const as=Array.isArray(s.assignments)&&s.assignments.length?s.assignments:[s];as.forEach(a=>{if(a&&a.site)out.push({crew:c.name,job:sname(a.site),time:a.time||(a.start!=null?Math.floor(a.start/60)+':'+String(a.start%60).padStart(2,'0'):''),note:a.note||''});});});
    return {date,crews:out};},
  orr_status({job_id}){const L=(D.orr||[]).filter(o=>!o.deleted&&(job_id?o.site===job_id:o.step!=='done'));
    return {count:L.length,requests:L.slice(0,30).map(o=>({job:o.site?sname(o.site):(o.addr||''),wo:o.wo||'',step:o.step||'',last_note:(((o.log||[]).slice(-1)[0]||{}).txt||'').slice(0,160)}))};},
  // 11/15 (Baruch): the SAME numbers as Reports → Job cost (laborModel/repPun/repHist): labor = what each man was really paid
  // that week (Fingercheck paycheck), otherwise his rate with overtime ("estimate"); + material receipts; + travel (Fingercheck + app).
  async job_cost({job_id,from,to}){const m=M();if(!(m&&(m.role==='owner'||(m.role==='office'&&m.title==='Payroll'))))return {error:'Costs are only for the owner and Payroll.'};
    const s=(D.sites||[]).find(x=>x.id===job_id);if(!s)return {error:'no such job'};
    const a=from?dayStart(from):0,b=to?dayStart(to)+864e5:Infinity;const inR=ts=>ts>=a&&ts<b;
    let H=null;try{H=repHist(a,()=>{});for(let n=0;H&&H.state!=='ok'&&!(H.state==='fail'&&n>3)&&n<80;n++){await new Promise(r=>setTimeout(r,250));H=repHist(a,()=>{});}}catch(e){H=null;}
    const L=laborModel(a,b,H);const pun=repPun(a,b,H).filter(p=>p.site===job_id);const wkOf=p=>p.wk||L.wkey(p.in);
    let h=0,lab=0,est=false;const noRate={},per={};
    pun.forEach(p=>{const k=p.who+'|'+wkOf(p);const pr=L.perHour(k);if(pr.est)est=true;if(pr.none)noRate[p.who]=(noRate[p.who]||0)+p.h;h+=p.h;lab+=p.h*pr.r;const P=per[p.who]||(per[p.who]={hours:0,cost:0});P.hours+=p.h;P.cost+=p.h*pr.r;});
    const mats=(D.exps||[]).filter(x=>x.type==='material'&&x.site===job_id&&inR(new Date(x.date+'T12:00').getTime()));const mat=mats.reduce((q,x)=>q+(+x.amt||0),0);
    let tr=0;(D.travel||[]).forEach(x=>{if(x.site!==job_id)return;const ts=new Date(x.date+'T12:00').getTime();if(travelCounts(x)&&!L.paidTr[x.who+'|'+L.wkey(ts)]&&inR(ts))tr+=travelPayOf(x);});
    (D.fcpay||[]).forEach(c=>{if(!c||c.deleted||!c.periodBegin||!Array.isArray(c.trJobs)||!inR(new Date(c.periodBegin+'T12:00').getTime()))return;c.trJobs.forEach(z=>{if(z.site===job_id)tr+=+z.amt||0;});});
    const ins=pun.filter(p=>p.in).map(p=>p.in),wks=pun.filter(p=>p.wk).map(p=>new Date(p.wk+'T12:00').getTime()),all=ins.concat(wks);
    const r2=v=>Math.round(v*100)/100;
    return {job:s.name,period:all.length?dk(Math.min(...all))+' to '+dk(Math.max(...all)):'',hours:r2(h),labor:r2(lab),material:r2(mat),material_receipts:mats.length,travel:r2(tr),total:r2(lab+mat+tr),
      some_weeks_estimated:est,people_with_no_pay_info:Object.keys(noRate).map(nm),hours_not_priced:r2(Object.values(noRate).reduce((q,v)=>q+v,0)),
      by_person:Object.fromEntries(Object.entries(per).sort((x,y)=>y[1].cost-x[1].cost).map(([w,P])=>[nm(w),{hours:r2(P.hours),cost:r2(P.cost)}])),
      ...(H&&H.state!=='ok'&&a<Date.now()-115*864e5?{warning:'Older months could not be loaded from the server — the numbers may be low.'}:{}),
      how:'Same as Reports → Job cost: labor = hours × what each man was actually paid that week (his Fingercheck paycheck, overtime included); weeks with no paycheck yet use his hourly rate with overtime (estimate). Plus material receipts entered on the job and travel (paid in Fingercheck for this job, plus the app\'s trips for weeks not paid yet). Not included: payroll taxes, insurance, material bought without a receipt in the app.'};},
  // 11/15 (Baruch): material — find items in the catalog, and send a material request exactly like the Material screen does
  // 12/24 (Baruch: "it didn't catch the item"): size-aware, forgiving search (MS above) + the person's own words + what others call it
  find_material({query}){return matFind(query,8);},
  // 12/27 (Baruch: "it shall understand everything you understand"): the AI reads the item list itself, by category, instead of depending on the word search
  read_item_list({categories}){const all=mcAll().filter(x=>x&&x.name&&mcVis(x)),by={};all.forEach(x=>{(by[x.cat||'Other']=by[x.cat||'Other']||[]).push(x);});
    const names=Object.keys(by).sort(),want=(Array.isArray(categories)?categories:categories?[categories]:[]).map(c=>String(c||'').toLowerCase().trim()).filter(Boolean);
    const pick=want.length?names.filter(n=>want.some(w=>n.toLowerCase().includes(w)||w.includes(n.toLowerCase()))):names;
    const out=[];pick.forEach(c=>{out.push('## '+c);by[c].slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).forEach(x=>{out.push(x.id+' | '+x.name+(x.unit&&x.unit!=='pc'?' | '+x.unit:'')+(Array.isArray(x.aka)&&x.aka.length?' | also: '+x.aka.join(', '):''));});});
    const R={format:'stock_id | name | unit when it is not a piece',categories_read:pick,not_read_yet:names.filter(n=>!pick.includes(n)).map(n=>n+' ('+by[n].length+')'),items:pick.reduce((a,c)=>a+by[c].length,0),list:out.join('\n')};
    if(want.length&&!pick.length)R.error='no such category — the categories are: '+names.join('; ');return R;},
  // 12/24: "for THIS person, <phrase> means <item>" — learned in the conversation, the newest meaning replaces the old one
  remember_word({phrase,stock_id,text}){const m=M();if(!m)return {error:'not signed in'};const p=MS.phrase(phrase);if(!p)return {error:'need the phrase'};if(p.split(' ').length>6)return {error:'the phrase is too long — give only the few words the person uses for the item'};
    const st=stock_id?mcGet(stock_id):null;if(stock_id&&!st)return {error:'no such stock_id — use one from find_material'};const tx=String(text||'').trim().slice(0,120);if(!st&&!tx)return {error:'need stock_id or text'};
    const R=wordsRec(m.id),old=R.w[p];const same=old&&(st?old.sid===st.id:(!old.sid&&old.text===tx));
    R.w[p]=Object.assign({ts:Date.now(),n:same?(old.n||1)+1:1},st?{sid:st.id,name:st.name}:{text:tx});
    const K=Object.keys(R.w);if(K.length>300)K.sort((x,y)=>(R.w[x].ts||0)-(R.w[y].ts||0)).slice(0,K.length-300).forEach(k=>delete R.w[k]);
    save();const means=st?st.name:tx;
    return Object.assign({ok:true,for:m.name||m.id,phrase:p,means},old&&!same?{replaced:old.name||old.text||''}:{},{_act:'🧠 '+T('Remembered')+': "'+p+'" → '+means});},
  forget_word({phrase}){const m=M();if(!m)return {error:'not signed in'};const p=MS.phrase(phrase);const W=wordsOf(m.id);if(!p||!W[p])return {ok:false,error:'nothing remembered for "'+p+'"',remembered:Object.keys(W).slice(0,40)};
    const old=W[p];delete wordsRec(m.id).w[p];save();return {ok:true,phrase:p,was:old.name||old.text||'',_act:'🧠 '+T('Forgot')+': "'+p+'"'};},
  // 12/24 (Baruch): the item list grows from the orders — a real product that is not on the list is added under its proper name
  add_catalog_item({name,cat,unit,said,note,src,different}){const m=M();if(!m)return {error:'not signed in'};
    if(isLead()||!full())return {error:'Crew leaders cannot add items to the item list. Leave the line exactly in the person\'s words (unsure: true) — Menachem will see it and add the item.'};
    name=String(name||'').replace(/\s+/g,' ').trim();if(name.length<3)return {error:'need the proper product name'};if(name.length>120)return {error:'the name is too long (120 letters at most)'};
    if(/[$€]|\b\d+(\.\d+)?\s*(dollars?|usd|bucks)\b/i.test(name+' '+(note||'')))return {error:'no prices — give only the product name'};
    const L=mcAll().filter(mcVis);const cats=[...new Set(L.map(x=>x.cat).filter(Boolean))].sort(),units=[...new Set(L.map(x=>x.unit).filter(Boolean))].sort();
    const c=cats.find(x=>x.toLowerCase()===String(cat||'').trim().toLowerCase());if(!c)return {error:'unknown category — use exactly one of these',categories:cats};
    const u=units.find(x=>x.toLowerCase()===String(unit||'').trim().toLowerCase());if(!u)return {error:'unknown unit — use exactly one of these',units};
    const dup=matDup(name,!!different);if(dup)return dup;
    const secs={};L.forEach(x=>{if(x.cat===c&&x.sec)secs[x.sec]=(secs[x.sec]||0)+1;});const sec=Object.keys(secs).sort((x,y)=>secs[y]-secs[x])[0]||'res';
    const r={id:nid('s_'),name,unit:u,qty:0,min:0,cat:c,sec,cedAt:Date.now(),cedBy:m.id,ai:{by:m.id,ts:Date.now(),said:String(said||'').trim().slice(0,80),src:src==='web'?'web':'chat'}};
    const d=String(note||'').replace(/\s+/g,' ').trim().slice(0,160);if(d)r.desc=d;
    D.stock.push(r);save();try{renderMat();}catch(e){}
    return {ok:true,stock_id:r.id,name:r.name,unit:u,cat:c,next:'Use this stock_id on the card, call remember_word for the person\'s own word if they used one, and say in one short line that it was not on the list and you added it under this name.',_act:'➕ '+T('New item')+': '+r.name};},
  _matOld({job_id,address,items,when,get,note}){const m=M();try{if(!canRequestMat(m))return {error:'You cannot request material.'};}catch(e){}
    items=(Array.isArray(items)?items:[]).filter(x=>x&&(x.name||x.stock_id));if(!items.length)return {error:'no items'};
    const s=job_id?(D.sites||[]).find(x=>x.id===job_id&&vis(x)):null;if(job_id&&!s)return {error:'no such job'};if(!s&&!address)return {error:'which job?'};
    const W=['Now','Tomorrow morning','This week'].includes(when)?when:'Now',G=['deliver','garage','pickup'].includes(get)?get:'deliver';
    const lines=[];const r={id:nid('m'),from:m.id,addr:s?'':String(address||''),site:s?s.id:'',items:'',when:W,status:'open',st:'requested',ts:Date.now(),photos:[],src:G,note:String(note||'').trim(),v2:1};
    items.forEach(x=>lines.push(matLine(r,x).txt));
    r.items=(r.addr?'📍 '+r.addr+' ('+T('new address')+')\n':'')+lines.join('\n')+(r.note?'\n'+T('Note')+': '+r.note:'');
    D.mats.unshift(r);const where=s?s.name:r.addr;
    try{pushTo(D.emps.filter(e=>matNotify(e)&&e.id!==m.id).map(e=>e.id),()=>('📦 '+(MC_SRC[G]?MC_SRC[G][0]+' '+t(MC_SRC[G][1]):t('Material'))+' — '+nameOf(m.id)+' @ '+where+': '+lines.length+' '+t('items')+' — '+lines.slice(0,3).join(', ').slice(0,80)+' ('+t(W)+')'+(r.note?' — '+r.note.slice(0,60):'')),'mat',{mat:r.id});}catch(e){}
    save();try{renderMat();}catch(e){}
    return {ok:true,request_id:r.id,job:where,items:lines,when:W,get:G,_act:'📦 '+T('Material request sent')+' — '+where+': '+lines.join(', '),_undo:'@m:'+r.id};},
  set_material_default({phrase,stock_id}){if(!canDef())return {error:'Only Menachem (Material) or the owner can set company defaults.'};const st=mcGet(stock_id);phrase=String(phrase||'').toLowerCase().trim();
    if(!st||!phrase)return {error:'need phrase and stock_id'};const prev=setDef(phrase,st.id);return {ok:true,phrase,item:st.name,_act:'⭐ '+T('Company default')+': "'+phrase+'" → '+st.name,_undo:'@d:'+phrase+':'+(prev||'')};},
  // 11/15 new actions
  // 12/30: request_id, can_change and (for the person's own requests) the line ids — what change_material_request needs
  material_status({job_id,mine}){const m=M();let L=(D.mats||[]).filter(r=>r&&!r.deleted&&(!job_id||r.site===job_id)&&(!mine&&!isLead()||r.from===m.id||(isLead()&&job_id)));
    if(job_id){const s=(D.sites||[]).find(x=>x.id===job_id);if(!s||!vis(s))return {error:'no such job'};}
    L=L.slice(0,15);return L.map(r=>{let it=[];try{it=liItems(r).map(i=>i.q+' '+(i.t||''));}catch(e){it=String(r.items||'').split('\n');}
      return {request_id:r.id,can_change:r.from===m.id&&reqOpen(r),...(r.from===m.id?{lines:(()=>{try{return liItems(r).map(i=>({line:i.k,name:i.t||'',qty:i.q,unit:i.u||'pc',...(lineBusy(r,i.k)?{ordered:true}:{})}));}catch(e){return [];}})()}:{}),job:r.site?sname(r.site):r.addr,from:nm(r.from),status:r.status==='open'?(r.st==='requested'?'requested — not ordered yet':r.st||'open'):r.status,when_needed:r.when,get:r.src,items:it.slice(0,8),asked:r.ts?dk(r.ts):'',days_ago:r.ts?Math.floor((Date.now()-r.ts)/864e5):null};});},
  add_job_note({job_id,text}){const m=M();const s=(D.sites||[]).find(x=>x.id===job_id);if(!s||!vis(s))return {error:'no such job'};text=String(text||'').trim();if(!text)return {error:'no text'};
    const n={id:nid('kn'),owner:m.id,type:'text',title:'',body:text,img:'',items:[],color:'0',pinned:false,labels:[],collab:[],site:s.id,created:Date.now(),edited:Date.now()};
    (D.keep=D.keep||[]).push(n);save();try{renderKeep&&renderKeep();}catch(e){}
    return {ok:true,job:s.name,_act:'📝 '+T('Note added')+' — '+s.name+': '+text.slice(0,80),_undo:'@n:'+n.id};},
  set_job_step({job_id,step}){const m=M();let ok=false;try{ok=canMoveStage(m);}catch(e){}if(!ok)return {error:'Only the owner, the site managers, Shia or Menachem can move a job.'};
    const s=(D.sites||[]).find(x=>x.id===job_id);if(!s||!vis(s))return {error:'no such job'};const K=Object.keys(STAGE).filter(k=>k!=='priced');
    const k=K.find(k=>k===step)||K.find(k=>String(STAGE[k][0]).toLowerCase()===String(step||'').toLowerCase());if(!k)return {error:'steps: '+K.map(k=>k+' = '+STAGE[k][0]).join(', ')};
    const was=s.stage;s.stage=k;s.trelloList='';s.stageBy=m.id;s.stageAt=Date.now();try{sortSites();}catch(e){}save();
    return {ok:true,job:s.name,from:was?STAGE[was]&&STAGE[was][0]:'',to:STAGE[k][0],_act:'↪ '+s.name+' → '+T(STAGE[k][0]),_undo:'@s:'+s.id+':'+(was||'')};},
  day_summary({date}){if(isLead())return {error:'not for crew leaders'};const d=date||dk(Date.now());const a=dayStart(d),b=a+864e5,now=Date.now();
    const P=(D.punches||[]).filter(p=>!p.voided&&p.in>=a&&p.in<b);const per={};P.forEach(p=>{const k=nm(p.emp||p.who||p.uid);const h=((p.out||Math.min(now,b))-p.in)/36e5;const j=sname(p.site)||'—';per[k]=per[k]||{hours:0,jobs:new Set()};per[k].hours+=h;per[k].jobs.add(j);});
    const people=Object.entries(per).map(([n,v])=>({name:n,hours:+v.hours.toFixed(1),jobs:[...v.jobs]}));
    const mats=(D.mats||[]).filter(r=>r.ts>=a&&r.ts<b).map(r=>({job:r.site?sname(r.site):r.addr,from:nm(r.from),status:r.status}));
    const made=(D.jobs||[]).filter(j=>!j.deleted&&j.ts>=a&&j.ts<b).length,done=(D.jobs||[]).filter(j=>j.doneAt>=a&&j.doneAt<b).length;
    const late=(D.jobs||[]).filter(j=>!j.deleted&&j.status!=='done'&&j.ts&&now-j.ts>7*864e5).slice(0,10).map(j=>({what:String(j.desc||j.text||'').slice(0,80),to:tosOf(j).map(nm).join(', '),job:sname(j.site),days_open:Math.floor((now-j.ts)/864e5)}));
    let orr=[];try{orr=(D.orr||[]).filter(o=>!o.deleted&&o.step!=='done').length;}catch(e){}
    return {date:d,people_clocked_in:people.length,people,material_requests:mats,tasks_made:made,tasks_done:done,tasks_open_over_a_week:late,orr_open:orr};},
  open_screen({screen}){const ok=['home','jobs','sites','punch','hours','sched','cal','mat','team','orr','rep','more','exp','est','code','msg','trello'];if(!ok.includes(screen))return {ok:false,error:'unknown screen'};
    closeAsk();goTab(screen);return {ok:true,_act:'↗ '+T('Opened')+' '+screen};},
};

// ⭐ company defaults: "when someone says <phrase>, use this item" — kept on the catalog item (askDefault), set by Menachem / the owner
function setDef(phrase,sid){phrase=String(phrase||'').toLowerCase().trim();let prev='';mcAll().forEach(x=>{if((x.askDefault||[]).includes(phrase)){prev=x.id;x.askDefault=x.askDefault.filter(p=>p!==phrase);x.edited=Date.now();}});
  const st=sid?mcGet(sid):null;if(st){st.askDefault=[...(st.askDefault||[]),phrase];st.edited=Date.now();}save();return prev;}
const DEF_SUG=['switch','3-way switch','outlet','gfci','dimmer','12/2','14/2','12/3','4 square box','single gang box','plate','15 amp breaker','20 amp breaker','smoke detector'];
P17.defs=()=>{if(!canDef())return;const b=$('p17list');const cur=[];mcAll().forEach(x=>(x.askDefault||[]).forEach(p=>cur.push([p,x])));cur.sort((a,b)=>a[0].localeCompare(b[0]));
  const fq=matFreq();const sug=DEF_SUG.filter(w=>!cur.some(c=>c[0]===w)).map(w=>{const L=matFlat(w).filter(r=>r.times_requested);L.sort((a,b)=>b.times_requested-a.times_requested);return L[0]?[w,L[0]]:null;}).filter(Boolean);
  b.innerHTML='<div class="p17col"><div class="p17defh"><button class="p17lnk" onclick="P17.back()">‹ '+E(T('Back'))+'</button><b>⭐ '+E(T('Company defaults'))+'</b></div>'
   +'<div class="p17sub" style="text-align:left">'+E(T('When someone asks for one of these words, the assistant uses this item without asking.'))+'</div>'
   +(cur.length?cur.map(([p,x])=>'<div class="p17card"><span class="p17ct"><b>"'+E(p)+'"</b> → '+E(x.name)+'</span><button class="p17lnk" onclick="P17.defRm(\''+E(p).replace(/'/g,"\\'")+'\')">'+E(T('Remove'))+'</button></div>').join(''):'<div class="p17sub">'+E(T('No defaults yet.'))+'</div>')
   +(sug.length?'<div class="p17sec">'+E(T('Suggested — the item your team asks for most'))+'</div>'+sug.map(([w,r])=>'<div class="p17card"><span class="p17ct"><b>"'+E(w)+'"</b> → '+E(r.name)+' <span class="p17dsub">('+r.times_requested+'×)</span></span><button class="p17lnk" onclick="P17.defAdd(\''+E(w)+'\',\''+E(r.stock_id)+'\')">'+E(T('Add'))+'</button></div>').join(''):'')
   +'<div class="p17sec">'+E(T('Add your own'))+'</div><div class="p17draft"><input class="p17dnote" id="p17dp" placeholder="'+E(T('Word people say, e.g. switch'))+'"><input class="p17dnote" id="p17ds" placeholder="'+E(T('Search the catalog…'))+'" oninput="P17.defFind(this.value)"><div id="p17dr"></div></div></div>';};
P17.defFind=v=>{const r=$('p17dr');if(!r)return;const L=v.trim().length>1?matFlat(v).slice(0,6):[];r.innerHTML=L.map(x=>'<button class="p17dpick" onclick="P17.defAdd(null,\''+E(x.stock_id)+'\')">'+E(x.name)+'</button>').join('');};
P17.defAdd=(w,sid)=>{w=w||($('p17dp')||{}).value||'';w=String(w).toLowerCase().trim();if(!w){toast(T('Type the word people say first'));return;}setDef(w,sid);toast('⭐ '+T('Saved'),'green');P17.defs();};
P17.defRm=w=>{setDef(w,'');P17.defs();};
P17.back=()=>render();
// how often each catalog item was asked for (company-wide) — the usual item ranks first
let _fq=null,_fqAt=0;function matFreq(){if(_fq&&Date.now()-_fqAt<60000)return _fq;_fq={};(D.mats||[]).slice(0,800).forEach(r=>{try{liItems(r).forEach(i=>{if(i.sid){const k=(mcGet(i.sid)||{id:i.sid}).id;_fq[k]=(_fq[k]||0)+1;}});}catch(e){}});_fqAt=Date.now();return _fq;}
// 12/24: the words each person uses — one record per person in D.aiwords: {id, w:{<phrase>:{sid,name,text,ts,n}}}
const wordsAll=()=>{const A=D.aiwords;if(!A||typeof A!=='object')return [];return (Array.isArray(A)?A:Object.keys(A).map(k=>A[k])).filter(r=>r&&r.id&&r.w&&typeof r.w==='object');};
const wordsOf=id=>{const r=wordsAll().find(x=>x.id===id);return r?r.w:{};};
function wordsRec(id){if(!D.aiwords||typeof D.aiwords!=='object')D.aiwords={};const A=D.aiwords;let r=Array.isArray(A)?A.find(x=>x&&x.id===id):A[id];
  if(!r){r={id,w:{}};if(Array.isArray(A))A.push(r);else A[id]=r;}if(!r.w||typeof r.w!=='object')r.w={};return r;}
// 12/27: what this person and the team mean by their own words, as one text for the AI (own words first, newest first)
function wordsText(){const m=M(),uid=m?m.id:'',L=[];wordsAll().forEach(r=>{const e=(D.emps||[]).find(x=>x.id===r.id);if(r.id!==uid&&(!e||e.inactive))return;
    Object.keys(r.w).forEach(p=>{const w=r.w[p],st=w.sid?mcGet(w.sid):null;if(w.sid&&!st)return;L.push({mine:r.id===uid,ts:w.ts||0,t:'"'+p+'" = '+(st?st.name+' ['+st.id+']':(w.text||w.name||''))+(r.id===uid?' (theirs)':' ('+(first(e.name)||e.id)+')')});});});
  L.sort((a,b)=>(b.mine-a.mine)||(b.ts-a.ts));let out='';for(const x of L){if(out.length+x.t.length>3800)break;out+=(out?'; ':'')+x.t;}return out;}
let _ix=null,_ixH=null;
function matIx(){const L=mcAll();let h=L.length;for(let i=0;i<L.length;i++){const x=L[i],t=x.id+x.name+(x.hidden?1:0)+(x.mergedInto?1:0)+(x.aka||[]).join('')+(x.alias||'')+(x.brand||'');for(let k=0;k<t.length;k++)h=(h*31+t.charCodeAt(k))|0;}
  if(!_ix||_ixH!==h){_ix=MS.index(L);_ixH=h;}return _ix;}
const qKey=t=>{const q=MS.query(t);return q.W.slice().sort().join(' ')+'|'+MS.KINDS.map(k=>q.A[k].slice().sort().join(',')).join('|');};
function matFind(query,lim){lim=lim||8;const m=M(),uid=m?m.id:'',fq=matFreq(),ix=matIx(),pq=MS.phrase(query),qa=MS.query(query);
  const row=(x,extra)=>Object.assign({stock_id:x.id,name:x.name,unit:x.unit||'pc',cat:x.cat||''},x.brand?{brand:x.brand}:{},{in_garage:+(x.qty||0)||0},fq[x.id]?{times_requested:fq[x.id]}:{},extra||{});
  const mine=wordsOf(uid),you=[],others=[],first1=[],tag={};const put=(st,t)=>{if(!st||!mcVis(st)&&!t.yours||MS.clash(qa.A,MS.item(st).A))return;if(!first1.includes(st))first1.push(st);tag[st.id]=Object.assign(tag[st.id]||{},t);};
  // a learned word counts only when it is the whole thing asked for ("pancakes", "3 pancakes 4 inch") — "moon pancake" is NOT "pancake"
  const whole=p=>MS.inPhrase(pq,p)&&!MS.query((' '+pq+' ').replace(' '+p+' ',' ')).W.filter(w=>!/^\d+$/.test(w)).length;
  Object.keys(mine).forEach(p=>{if(!MS.inPhrase(pq,p))return;const w=mine[p],st=w.sid?mcGet(w.sid):null;const part=!whole(p);
    if(st){you.push(Object.assign({phrase:p,stock_id:st.id,name:st.name},part?{only_part_of_what_was_asked:true}:{}));if(!part)put(st,{yours:true});}else you.push(Object.assign({phrase:p,text:w.text||w.name||''},part?{only_part_of_what_was_asked:true}:{}));});
  wordsAll().forEach(r=>{if(r.id===uid)return;Object.keys(r.w).forEach(p=>{if(mine[p]||!whole(p))return;const w=r.w[p],st=w.sid?mcGet(w.sid):null;const e=(D.emps||[]).find(x=>x.id===r.id);if(!e||e.inactive)return;
    others.push(Object.assign({who:first(e.name)||e.id,phrase:p,name:st?st.name:(w.text||w.name||'')},st?{stock_id:st.id}:{}));});});
  const qk=qKey(query);mcAll().forEach(x=>{if(mcVis(x)&&(x.askDefault||[]).some(p=>qKey(p)===qk))put(x,{company_default:true});});
  first1.sort((a,b)=>(tag[b.id].company_default?1:0)-(tag[a.id].company_default?1:0));
  let res={q:qa,hits:[],weak:[]};try{res=MS.search(ix,query,{freq:fq});}catch(e){}
  res.hits=res.hits.filter(h=>!first1.includes(h.o.x));
  const out=first1.slice(0,lim).map(x=>row(x,tag[x.id]));
  MS.group(res,Math.max(0,lim-out.length)).forEach(g=>{if(g.one){out.push(row(g.one.o.x));return;}
    const mem=g.fam.slice(0,16),n=mem.reduce((a,f)=>a+(fq[f.h.o.x.id]||0),0),b=g.best.o.x;
    out.push(Object.assign({family:MS.famName(g.best.o,g.kinds)||b.name,sizes:mem.map(f=>({size:f.size,stock_id:f.h.o.x.id})),unit:b.unit||'pc',cat:b.cat||''},n?{times_requested:n}:{},{note:'same item in '+mem.length+' sizes — ask which one, unless the person already said'}));});
  const R={results:out};if(you.length)R.you_said_before=you;if(others.length)R.others=others.slice(0,6);
  if(!out.length){R.closest=res.weak.slice(0,3).map(h=>({stock_id:h.o.x.id,name:h.o.x.name}));
    R.hint=R.closest.length?'Nothing fits well. Search again with the trade name or other words; if still nothing, ask ONE question naming the closest real items.':'Nothing found. Search again with the trade name, the generic name or the size written another way before asking.';}
  return R;}
// the items of a search as a flat list (the company-defaults screen)
const matFlat=q=>{const L=[];matFind(q,10).results.forEach(r=>{if(r.stock_id)L.push(r);else (r.sizes||[]).forEach(z=>{const x=mcGet(z.stock_id);if(x)L.push(Object.assign({stock_id:x.id,name:x.name},matFreq()[x.id]?{times_requested:matFreq()[x.id]}:{}));});});return L;};
// 12/24: is this product already on the list?  same words and sizes = yes; one word more or less with the same sizes = "very close"
function matDup(name,different){const ex=(()=>{try{return mcExact(name);}catch(e){return null;}})();if(ex)return {exists:true,stock_id:ex.id,name:ex.name};
  const k=MS.key(name),L=mcAll().filter(mcVis);const same=L.find(x=>MS.key(x)===k);if(same)return {exists:true,stock_id:same.id,name:same.name};
  if(different)return null;const a=MS.parse(name),A=k.slice(k.indexOf('|')),W=new Set(a.W.filter(w=>!/^(?=.*\d)(?=.*[a-z])[a-z0-9-]{4,}$/.test(w)));
  const near=L.find(x=>{const kx=MS.key(x);if(kx.slice(kx.indexOf('|'))!==A)return false;const X=new Set(kx.slice(0,kx.indexOf('|')).split(' ').filter(Boolean));if(!X.size||!W.size)return false;
    const small=X.size<=W.size?X:W,big=X.size<=W.size?W:X;if(big.size-small.size>1||small.size<2)return false;for(const w of small)if(!big.has(w))return false;return true;});
  return near?{exists:true,near:true,stock_id:near.id,name:near.name,note:'A very close item is already on the list. Use it if it is the same product. Only if it really is a different product, call again with different: true.'}:null;}
// ── 📅 11/15 (Baruch): put crews on the schedule by voice — same rows the Schedule screen writes (one-off days; an ongoing job stays unless replaced) ──
const crewOf=v=>{v=String(v||'').trim();const C=D.crews||[];return C.find(c=>c.id===v)||C.find(c=>String(c.name).toLowerCase()===v.toLowerCase())||C.find(c=>{const n=(String(c.name).match(/\d+/)||[])[0];const w=(v.match(/\d+/)||[])[0];return n&&w&&n===w;})||C.find(c=>{const w=(v.match(/\d+/)||[])[0];return w&&c.id==='c'+w;});};
const dayOf=v=>{v=String(v||'').trim().toLowerCase();const now=Date.now();if(!v||v==='today')return dk(now);if(v==='tomorrow')return dk(now+864e5);return /^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';};
const minOf=v=>{if(v==null||v==='')return null;let m=null;try{m=pMin(v);}catch(e){}if(m==null)return null;if(!/[ap]m/i.test(String(v))&&m<6*60)m+=12*60;return m;};   // "3:00" on a job = 3 PM
const fmtMin=x=>{try{return fMin(x);}catch(e){return '';}};
const asgTxt=a=>sname(a.site)+(a.start!=null?' '+fmtMin(a.start):'');
const canSched=()=>{try{return schedCanEdit();}catch(e){return false;}};
function draftSched({entries}){if(!canSched())return {error:'Only the owner and the site managers can change the schedule.'};
  const rows=[];for(const e of (Array.isArray(entries)?entries:[])){const c=crewOf(e.crew);if(!c)return {error:'no such crew: '+e.crew};
    const s=(D.sites||[]).find(x=>x.id===e.job_id&&vis(x));if(!s)return {error:'no such job: '+e.job_id};const date=dayOf(e.date);if(!date)return {error:'date must be YYYY-MM-DD'};
    const ml=menList(e.men);if(ml.length){const R=menRow(e,c,s,date,ml);if(R.error)return R;if(R.row){rows.push(R.row);continue;}}   // all the men of the crew = the whole crew (below, as before)
    let have=[];try{have=effectiveAsgs(c.id,date);}catch(x){}
    rows.push({crew:c.id,crewName:c.name,site:s.id,date,start:minOf(e.start)==null?420:minOf(e.start),end:minOf(e.end),note:String(e.note||''),mode:e.mode==='add'?'add':'replace',have:have.map(asgTxt)});}
  if(!rows.length)return {error:'nothing to schedule'};
  log.push({who:'draft',kind:'sched',d:{rows},state:'open'});
  return {shown_to_person:true,not_saved_yet:true,rows:rows.map(r=>isPart(r)?{only_these_men:r.men.map(nm),from_crew:r.crewName,job:sname(r.site),date:r.date,time:whenTxt(r,true),after:r.end!=null?'back with '+r.crewName+' at '+fmtMin(r.end):'',rest_of_the_crew:'not changed'}:{crew:r.crewName,job:sname(r.site),date:r.date,start:fmtMin(r.start),already_that_day:r.have,mode:r.mode}),
    next:'A card is on the screen with Save and Cancel. Tell them in one short line what is on it (and what it replaces, if that day already had a job) and to check it and tap Save. Do not say it was saved.'};}
const SCHED_UNDO={};
function saveSched(d){if(!canSched())return {error:'Only the owner and the site managers can change the schedule.'};if(d.rows.some(isPart))return saveParts(d);const prev={};const m=M();
  d.rows.forEach(r=>{const key=r.crew+'|'+r.date;if(!(key in prev))prev[key]=D.sched[key]?JSON.parse(JSON.stringify(D.sched[key])):null;
    const row=D.sched[key];let rule=null;try{rule=ruleOn(r.crew,r.date);}catch(e){}const isPatch=row&&(row.cancel||row.replace||row.patch);
    let one=row&&Array.isArray(row.assignments)?row.assignments.slice():row&&row.site?[{id:newAsgId(),site:row.site,start:pMin(row.time),end:null,note:row.note||''}]:[];
    const a={id:newAsgId(),site:r.site,start:r.start,end:r.end!=null&&r.end>r.start?r.end:null,note:r.note||''};
    if(r.mode==='replace')one=[a];else one.push(a);
    if(rule||isPatch){D.sched[key]={assignments:one,cancel:r.mode==='replace'?['ONG']:((row&&row.cancel)||[]),replace:r.mode==='replace'?{}:((row&&row.replace)||{}),patch:true,rev:rowRev(key)+1,by:m.id,at:Date.now()};}
    else writeSlotRow(key,one,rowRev(key));});
  save();try{window.EX_saveNow&&EX_saveNow();}catch(e){}try{renderSched();}catch(e){}
  const id='@c:'+Date.now().toString(36);SCHED_UNDO[id]=prev;
  return {ok:true,_act:'📅 '+T('Schedule saved')+' — '+d.rows.map(r=>r.crewName+': '+sname(r.site)+' · '+new Date(r.date+'T12:00').toLocaleDateString(LG()==='es'?'es-US':'en-US',{weekday:'short',month:'short',day:'numeric'})+' '+fmtMin(r.start)).join(' · '),_undo:id};}
// ── 📅 12/9 (Baruch: "send only Fernando from group 4 … Luis and Carlos to another address"): part of a crew by voice ──
// An entry with `men` books only those men; the rest of the crew is not touched. Nothing is written here by hand: Save calls
// P26.addDraft — the Schedule card's own "new job → Men → Time → When done → Save" — with the draft the card would hand it,
// so the men's own rows, the crew's list, "back with the crew at …" and the server's messages to the men are the same as on the screen.
const isPart=r=>!!(r&&r.men&&r.men.length);
const crewMen=cid=>(D.emps||[]).filter(e=>e&&e.crew===cid&&!e.inactive&&e.active!==false);
const first=n=>String(n||'').trim().split(/\s+/)[0]||'';
const menList=v=>(Array.isArray(v)?v:(v?String(v).split(/,|\band\b|\by\b/i):[])).map(x=>String(x==null?'':x).trim()).filter(Boolean);
// how speech-to-text writes some of the men's names
const SLIP=[[/\b(lewis|louis|louise|luiz)\b/g,'luis'],[/\b(krishna|krish|kristian|cristian|christián|cristián)\b/g,'christian'],[/\bmike\s*quinn?\b|\bmy\s*quinn?\b|\bmaykin\b/g,'mayquin'],[/\b(surely|shirley|sholi|shawly|shaully)\b/g,'shauly'],[/\b(nachum|nahum)\b/g,'menachem']];
const unslip=v=>{let q=String(v||'').toLowerCase();SLIP.forEach(([a,b])=>{q=q.replace(a,b);});return q;};
function manOf(v,c){const act=(D.emps||[]).filter(e=>e&&!e.inactive&&e.active!==false);const cn=e=>crewName(e.crew)||'no crew';
  const byId=act.find(e=>e.id===v);if(byId)return byId.crew===c.id?{id:byId.id}:{error:byId.name+' is not in '+c.name+' (he is in '+cn(byId)+') — nothing was prepared. Ask which crew they mean.'};
  const Q=words(unslip(v));if(!Q.length)return {error:'no such person: '+v};
  const lvl=e=>{const N=words(unslip(e.name));if(Q.join(' ')===N.join(' '))return 3;if(Q.every(w=>N.includes(w)))return 2;return Q.every(w=>N.some(x=>sim(w,x)>=.75))?1:0;};
  const best=L=>{const S=L.map(e=>({e,l:lvl(e)})).filter(o=>o.l>0);const top=Math.max(0,...S.map(o=>o.l));return S.filter(o=>o.l===top).map(o=>o.e);};
  const inC=best(crewMen(c.id));if(inC.length===1)return {id:inC[0].id};
  if(inC.length>1)return {error:'more than one man in '+c.name+' fits "'+v+'": '+inC.map(e=>e.name).join(', ')+' — nothing was prepared. Ask which one.'};
  const out=best(act.filter(e=>e.crew!==c.id));
  if(out.length)return {error:'"'+v+'" is not in '+c.name+' ('+out.map(e=>e.name+' is in '+cn(e)).join('; ')+'). '+c.name+' is: '+crewMen(c.id).map(e=>e.name).join(', ')+' — nothing was prepared. Ask who they mean.'};
  return {error:'no such person: "'+v+'". '+c.name+' is: '+crewMen(c.id).map(e=>e.name).join(', ')+' — nothing was prepared. Ask who they mean.'};}
const realA=L=>(L||[]).filter(a=>a&&a.site&&a.start!=null);
const crewJobs=(cid,k)=>{try{return realA(slotAsgs(cid+'|'+k)).sort((a,b)=>a.start-b.start);}catch(e){return [];}};
const day0=(cid,k)=>{try{return P26.crewHours(cid,k).st;}catch(e){return 480;}};   // when that crew's day starts
const todayK=()=>dkey(new Date());
const isOff=k=>!!(D.daysOff&&D.daysOff[k]&&D.daysOff[k].off&&!D.daysOff[k].deleted);
function menRow(e,c,s,date,list){const got=[];for(const v of list){const r=manOf(v,c);if(r.error)return r;if(!got.includes(r.id))got.push(r.id);}
  if(got.length>=crewMen(c.id).length)return {whole:true};
  if(!window.P26||!P26.addDraft)return {error:'the schedule is not ready on this phone — open the Schedule screen once and ask again'};
  if(date<todayK())return {error:'that day is over — the schedule can only be changed for today or a later day'};
  if(isOff(date))return {error:date+' is a day off in the app — nothing can be booked on it'};
  const sv=String(e.start==null?'':e.start).trim();const now=/^(now|right now|ahora)$/i.test(sv);
  if(now&&date!==todayK())return {error:"'now' only works for today"};
  const st=now||!sv?null:minOf(sv);if(sv&&!now&&st==null)return {error:'start time not understood: '+sv};
  const ev=String(e.end==null?'':e.end).trim();const en=ev?minOf(ev):null;if(ev&&en==null)return {error:'end time not understood: '+ev};
  if(st!=null&&st!==day0(c.id,date)){let b=null;try{b=P26.atBlock(c.id,date,got.length===1?got[0]:null,st);}catch(x){}
    if(b)return {error:fmtMin(st)+(b.kind==='late'?' is after the end of the day ('+fmtMin(b.en)+')':' is more than 3 hours before the day starts ('+fmtMin(b.ds)+')')+' — nothing was prepared. Ask what time they mean.'};}
  const from=now?(()=>{const d=new Date();return d.getHours()*60+d.getMinutes();})():st==null?day0(c.id,date):st;
  if(en!=null&&en<=from)return {error:'the end time ('+fmtMin(en)+') must be later than the start ('+fmtMin(from)+')'};
  const dup=n=>got.filter(id=>first(nm(id))===n).length>1;
  return {row:{crew:c.id,crewName:c.name,site:s.id,date,men:got,menNames:got.map(id=>dup(first(nm(id)))?nm(id):first(nm(id))),start:st,now,end:en,note:String(e.note||''),mode:'part'}};}
const dayTxt=k=>new Date(k+'T12:00').toLocaleDateString(LG()==='es'?'es-US':'en-US',{weekday:'short',month:'short',day:'numeric'});
// the time as the person reads it: "8:00 AM – 9:00 AM" · "start of day" · "from 10:00 AM" · "now"
function whenTxt(r,en){const L=en?(x=>x):T;const a=r.now?L('now'):r.start==null?(r.end!=null?fmtMin(day0(r.crew,r.date)):L('start of day')):fmtMin(r.start);
  return r.end!=null?a+' – '+fmtMin(r.end):(r.now||r.start==null)?a:L('from {time}').replace('{time}',a);}
const whoTxt=r=>r.menNames.join(', ')+' ('+r.crewName+')';
// how far "Start of day" lifts a new job on the Schedule card = the crew's jobs at the end of that day's list that nobody has clocked in at yet
function upMax(cid,k){const t0=todayK();if(k<t0)return 0;const A=crewJobs(cid,k);if(k>t0)return A.length;
  const ids=new Set(crewMen(cid).map(e=>e.id));const dayS=new Date(k+'T12:00').toDateString();
  const Pn=(D.punches||[]).filter(p=>p&&!p.deleted&&!p.voided&&ids.has(p.who)&&new Date(p.in).toDateString()===dayS);
  let n=0;for(let i=A.length-1;i>=0;i--){const a=A[i];let S=null;if(a.with){try{S=new Set(realA(slotAsgs(a.with+'|'+k)).map(x=>x.site).concat([a.site]));}catch(e){}}
    if(Pn.some(p=>S?S.has(p.site):p.site===a.site))break;n++;}return n;}
// the draft the Schedule card builds (P23.dNew + its Time / Men / When done taps) for: these men → this job, start of day | now | at a time, optional Until
function partDraft(r){const cid=r.crew,k=r.date;const mode=r.now&&k===todayK()?'now':(r.start==null||r.start===day0(cid,k))?'start':'at';
  const d={cid,k,site:r.site,sec:'',with:'',mp:false,up:0,go:false,tp:false,from:'',until:'',note:String(r.note||'').trim().slice(0,200),sel:r.men.slice(),w:'now',t:null,tm:'',done:'',ret:'',pu:false};
  if(mode==='start')Object.assign(d,{tm:'start',w:'start',t:'',af:'',up:crewJobs(cid,k).length?upMax(cid,k):0});
  else if(mode==='now')Object.assign(d,{tm:'now',go:true,w:'now',t:'',af:''});
  else Object.assign(d,{tm:'at',w:'at',af:'',from:min2hhmm(r.start),t:min2hhmm(r.start)});
  if(r.end!=null)d.until=min2hhmm(r.end);return d;}
const pieceOf=(id,r)=>{try{return realA(loansFor(id,r.date)).filter(a=>a.site===r.site).sort((a,b)=>a.start-b.start).pop()||null;}catch(e){return null;}};
const noBar=()=>{try{const b=document.getElementById('p23undo');if(b)b.remove();}catch(e){}};   // the Schedule page's own 10-second "Undo" bar — here the card's Undo does it
async function savePart(r){const there=id=>{const a=pieceOf(id,r);return !!a&&(r.end==null?!a.until:(a.until&&a.end===r.end))&&(r.now||a.start===(r.start==null?day0(r.crew,r.date):r.start));};
  if(r.men.every(there))return {st:'ok'};   // already booked exactly like this (Save tapped again after a refused save)
  let res=await P26.addDraft(partDraft(r));noBar();if(!res||res.st==='fail')return res||{st:'fail'};
  // "Until" must be on the men's booking (the card drops it when the crew had no job of its own that day) — set it the way the card's "When done → Until a time" does
  if(r.end!=null){const bad=r.men.map(id=>pieceOf(id,r)).filter(a=>a&&!(a.until&&a.end===r.end))[0];
    if(bad){const r2=await P26.saveEdit(r.crew,r.date,'g:'+r.site+':'+bad.start,{d:{mode:'until',at:min2hhmm(r.end)}});noBar();if(!r2||r2.st==='fail')return r2||{st:'fail'};if(r2.st==='queued')res=Object.assign({},res,{st:'queued'});}}
  return r.men.every(id=>pieceOf(id,r))?res:{st:'fail',lost:true};}
function saveParts(d){const m=M();const keys=[];d.rows.forEach(r=>{[r.crew+'|'+r.date,'H:'+r.date+':'+r.crew].concat(crewMen(r.crew).map(e=>loanKey(e.id,r.date))).forEach(k=>{if(!keys.includes(k))keys.push(k);});});
  const before={};keys.forEach(k=>{before[k]=D.sched[k]?JSON.parse(JSON.stringify(D.sched[k])):null;});
  return (async()=>{let queued=false,fail=null;
    const whole=d.rows.filter(r=>!isPart(r));if(whole.length)saveSched({rows:whole});   // whole crews first, exactly as before; then the men who go somewhere else
    for(const r of d.rows.filter(isPart)){if(isOff(r.date)){fail={off:true};break;}let o;try{o=await savePart(r);}catch(e){console.warn(e);o={st:'fail'};}
      if(!o||o.st==='fail'){fail=o||{};break;}if(o.st==='queued')queued=true;}
    try{renderSched();}catch(e){}
    const prev={};keys.forEach(k=>{const now=D.sched[k]||null;if(JSON.stringify(before[k])!==JSON.stringify(now))prev[k]=before[k];});
    if(fail){   // a refused save changes nothing for these men: what was already written by this card is taken back
      if(Object.keys(prev).length&&!fail.stale)await putBack(prev);
      return {error:fail.off?T('This day is a day off.'):fail.stale?T('Not saved — someone else changed this day first. Look at the Schedule and ask again.'):T('Not saved — the schedule did not take this change. Look at the Schedule and ask again.')};}
    const id='@c:'+Date.now().toString(36);SCHED_UNDO[id]={_rev:true,prev};
    return {ok:true,_act:'📅 '+T('Schedule saved')+' — '+d.rows.map(r=>isPart(r)?whoTxt(r)+': '+sname(r.site)+' · '+dayTxt(r.date)+' · '+whenTxt(r):r.crewName+': '+sname(r.site)+' · '+dayTxt(r.date)+' '+fmtMin(r.start)).join(' · ')
      +(queued?' · '+T('Not sent yet — it goes out when the phone is online'):''),_undo:Object.keys(prev).length?id:null};})();}
// put rows back the way the Schedule page's own Undo does: the old row with the next revision number, sent right away
async function putBack(prev){const keys=Object.keys(prev);keys.forEach(k=>{const cur=D.sched[k];const rv=((cur&&cur.rev)||0)+1;if(prev[k]==null)delete D.sched[k];else D.sched[k]=Object.assign({},prev[k],{rev:rv,by:M().id,at:Date.now()});});
  save();try{if(window.EX_saveNow)await EX_saveNow({keys:keys.map(k=>['sched',k]),waitMs:15000});}catch(e){}noBar();try{renderSched();}catch(e){}}
P17.dt=(i,k,f,v)=>{const x=log[i];if(!x||!x.d.rows[k])return;const r=x.d.rows[k];if(f==='start'||f==='end')r[f]=v?hhmm2min(v):null;else r[f]=v;if(f==='date'){try{r.have=effectiveAsgs(r.crew,v).map(asgTxt);}catch(e){}render();}};
// ── 11/15: confirm before sending — the AI fills a card, the person checks it and taps Send (or says "send it") ──
const MATW=[['Now','Now'],['Tomorrow morning','Tomorrow'],['This week','This week']],MATG=['deliver','garage','pickup'],TDUE=['','Today','Tomorrow morning','This week','ASAP'];
let pend=[];   // what the person did with the cards — told to the AI with the next question
// one line of a request, made the one way every request line is made (12/24: ai:'unsure' = the assistant could not match it; Menachem sees "Not sure — check")
// 1/1: the person's own words for a list item stay on the request line (said, at most 80 letters), so the office sees what he asked for under the item name in
// Purchasing ("heavy duty center light box" under Fan Brace Box New Work). Only on a list item, and only when the words say something its name does not.
const saidKeep=(s,name)=>{s=String(s||'').trim().slice(0,80).trim();const a=s.toLowerCase().replace(/[^a-z0-9]+/g,''),b=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,'');return a&&a!==b&&b.indexOf(a)<0?s:'';};
function matLine(r,x){const q=String(x.qty==null?1:x.qty);let st=!x.unsure&&x.stock_id?mcGet(x.stock_id):null;if(!st&&!x.unsure)try{st=mcExact(x.name);}catch(e){}
  const unit=(x.keep&&x.unit)||(st&&st.unit)||x.unit||'pc';const name=st&&!x.keep?st.name:String(x.name);   // keep (1/1): a line copied from an earlier order stays as it was there — "200 ft" of an item the list sells by the stick is not "200 stick"
  const sd=st?saidKeep(x.said,name):'';
  const k=liNew(r,Object.assign({t:name,q,u:unit},st?{sid:st.id}:{cu:true},x.unsure?{ai:'unsure'}:{},sd?{said:sd}:{}));return {k,txt:q+' '+mcUnitL(unit)+' '+name+(st?'':' ('+T('custom')+')')};}
function cardItems(items,m){const W=wordsOf(m.id);return items.map(x=>{const un=!!x.unsure;let st=!un&&x.stock_id?mcGet(x.stock_id):null;if(!st&&!un)try{st=mcExact(x.name);}catch(e){}
    const o={t:st?st.name:String(x.name),q:String(x.qty==null?1:x.qty),u:(st&&st.unit)||x.unit||'pc',sid:st?st.id:''};if(un)o.unsure=true;
    if(x.keep&&st&&(o.t!==String(x.name)||(x.unit&&o.u!==x.unit))){o.t=String(x.name);o.u=x.unit||o.u;o.keep=true;}   // copied line: see matLine
    // 12/30: a spoken amount that could be heard two ways ("201 gang" = 200 or 20) — qa = every possible amount, high to low, for the one-tap buttons
    const al=[...new Set((Array.isArray(x.qty_alt)?x.qty_alt:[]).map(Number).filter(n=>isFinite(n)&&n>0&&n!==+o.q))].slice(0,2);if(al.length&&isFinite(+o.q)&&+o.q>0)o.qa=[+o.q].concat(al).sort((a,b)=>b-a);
    const sd=MS.phrase(x.said);if(sd){o.said=sd;const w=W[sd];if(w&&(st?w.sid===st.id:!w.sid))o.yours=true;}   // "You said …" shows only where a word this person taught was used
    return o;})}
function sendMat(d){const m=M();try{if(!canRequestMat(m))return {error:'You cannot request material.'};}catch(e){}
  return TOOLS._matOld({job_id:d.job_id,address:d.address,items:d.items.map(x=>({stock_id:x.sid,name:x.t,qty:x.q,unit:x.u,unsure:!!x.unsure,...(x.keep?{keep:true}:{}),...(x.said||x.ks?{said:x.said||x.ks}:{})})),when:d.when,get:d.get,note:d.note});}
function draftMat({job_id,address,items,when,get,note}){const m=M();try{if(!canRequestMat(m))return {error:'You cannot request material.'};}catch(e){}
  items=(Array.isArray(items)?items:[]).filter(x=>x&&(x.name||x.stock_id));if(!items.length)return {error:'no items'};
  const s=job_id?(D.sites||[]).find(x=>x.id===job_id&&vis(x)):null;if(job_id&&!s)return {error:'no such job'};address=String(address||'').trim();
  const its=cardItems(items,m);
  const d={job_id:s?s.id:'',address:s?'':address,where:s?s.name:address,items:its,when:MATW.some(w=>w[0]===when)?when:'Now',get:MATG.includes(get)?get:'deliver',note:String(note||'').trim()};
  d.ai={when:d.when,get:d.get,note:d.note};   // what the AI sent — so a change the person makes on the card can be told apart
  // 12/27: a corrected card replaces the earlier one. 12/30: the earlier one is taken out of the conversation (with a card after every item the
  // "Replaced" lines would pile up), and the new card keeps what the person set on it and the AI did not send again: the job, and when / get / note.
  for(let k=log.length-1;k>=0;k--){const x=log[k];if(!(x.who==='draft'&&x.kind==='mat'&&x.state==='open'))continue;const p=x.d,a=p.ai||{};
    if(!d.job_id&&!d.address&&(p.job_id||p.address)){d.job_id=p.job_id;d.address=p.address;d.where=p.where;}
    const raw={when,get,note};['when','get','note'].forEach(f=>{const none=raw[f]==null||raw[f]==='';if(p[f]!==a[f]&&(none||d[f]===a[f])){d[f]=p[f];if(none)d.ai[f]=a[f];}});
    log.splice(k,1);}
  if(sheet.i>=0)P17.jobx();
  log.push({who:'draft',kind:'mat',d,state:'open',fresh:true});
  const R={shown_to_person:true,not_sent_yet:true,job:d.where,items:its.map(x=>x.q+' '+x.u+' '+x.t+(x.unsure?' (left in the person\'s words — Menachem will check)':x.sid?'':' (not in catalog)')),when:d.when,get:d.get,
    next:'A card is on the screen with Send and Cancel. Tell them in one short line to check it and tap Send (or say "send it"). Do not say it was sent.'};
  if(!noJob(d))return R;
  R.job='';R.job_not_chosen_yet=true;R.next='The card is on the screen. It has no job yet and asks the person for the job by itself (they tap it on the card, or say it) — do NOT ask which job. Say one short line with what you put on the card and ask if they need anything else. Do not say it was sent.';return R;}
const noJob=d=>!d.job_id&&!d.address;
// ── 12/30: a change after Send changes the request that was sent (no second request for Menachem) ──
// What may still be changed — the rule Undo already uses for "Menachem already started" (request open and still 'requested'), and per line:
// a line that is on an order (sent, or made and not sent yet), marked ordered, prepared or received can no longer be taken off or re-amounted.
const reqOpen=r=>!!r&&!r.deleted&&!r.got&&r.status==='open'&&(!r.st||r.st==='requested');
const ordsOf=r=>(D.po||[]).filter(o=>o&&o.req===r.id).sort((a,b)=>((b.sentAt||b.ts||0)-(a.sentAt||a.ts||0)));
const lineBusy=(r,k)=>{const l=r[k];if(!l||typeof l!=='object')return null;const o=ordsOf(r).find(o=>(o.lines||[]).some(x=>x&&x.k===k));
  return o?o:(+l.od>0||l.done||(parseFloat(l.pk)||0)>0||+l.rcv>0)?{ts:+l.od>1e11?+l.od:0}:null;};
const supName=id=>{const p=(D.psup||[]).find(x=>x&&x.id===id);return p?String(p.name||''):'';};
const whenTxt2=ts=>!ts?'':dk(ts)===dk(Date.now())?hm(ts):jobDate(ts)+', '+hm(ts);
function chgBlock(r,keys){const say=o=>({by:o&&o.sup?supName(o.sup):'',at:whenTxt2(o?(o.sentAt||o.ts||0):0)});
  if(!reqOpen(r))return say(ordsOf(r).find(o=>o.st!=='new')||{ts:r.stAt||0});
  for(const k of keys){const o=lineBusy(r,k);if(o)return say(o);}return null;}
const jobShort=r=>(r.site?String(sname(r.site)||''):String(r.addr||'')).split(',')[0];   // the short job name, as the Material screen shows it
const itemsTxt=r=>(r.addr?'📍 '+r.addr+' ('+T('new address')+')\n':'')+liItems(r).map(l=>l.q+' '+mcUnitL(l.u||'pc')+' '+l.t+(l.sid?'':' ('+T('custom')+')')).join('\n')+(r.note?'\n'+T('Note')+': '+r.note:'');
const qut=o=>o.q+' '+mcU(o.u||'pc')+' '+o.t;
// the change in words: "<new> in place of <old>", "added …", "… came off", "<item>: 15 → 20" — at most 3 things, then "+N more". tr = the translator (T here, t for a message to others)
function chgSum(e,tr){const A=[],n=Math.min(e.off.length,e.on.length);for(let i=0;i<n;i++)A.push(tr('{new} in place of {old}').replace('{new}',e.on[i].t).replace('{old}',e.off[i]));
  e.on.slice(n).forEach(o=>A.push(tr('added {item}').replace('{item}',qut(o))));e.off.slice(n).forEach(x=>A.push(tr('{item} came off').replace('{item}',x)));
  e.qty.forEach(q=>A.push(q.t+': '+q.from+' → '+q.to));if(e.note&&!A.length)A.push(tr('Note')+': '+e.note);
  return A.slice(0,3).join(', ')+(A.length>3?' '+tr('+{n} more').replace('{n}',A.length-3):'');}
const linesNote=r=>'Request id '+r.id+'; its lines: '+liItems(r).map(l=>l.k+' = '+l.q+' '+(l.u||'pc')+' '+l.t).join(' | ');
function draftChg({request_id,remove,add,qty,note}){const m=M();try{if(!canRequestMat(m))return {error:'You cannot request material.'};}catch(e){}
  const r=(D.mats||[]).find(x=>x&&x.id===request_id&&!x.deleted);
  if(!r)return {ok:false,error:'no such request — take request_id from the [bracket] message after Send, or from material_status'};
  if(r.from!==m.id)return {ok:false,error:'that request was sent by someone else — only the person who sent it can change it here; make a new card instead'};
  const L=liItems(r),has=k=>L.find(l=>l.k===k);remove=[...new Set((Array.isArray(remove)?remove:[]).map(String))];
  const bad=remove.filter(k=>!has(k)).concat((Array.isArray(qty)?qty:[]).filter(q=>!q||!has(String(q.line))).map(q=>String(q&&q.line)));
  if(bad.length)return {ok:false,error:'no such line: '+bad.join(', '),lines:L.map(l=>({line:l.k,name:l.t,qty:l.q,unit:l.u||'pc'}))};
  const off=remove.map(k=>{const l=has(k);return {k,q:l.q,u:l.u||'pc',t:l.t};});
  const Q=(Array.isArray(qty)?qty:[]).filter(q=>!remove.includes(String(q.line))).map(q=>{const l=has(String(q.line));return {k:l.k,t:l.t,u:l.u||'pc',from:String(l.q),to:String(q.qty==null?'':q.qty).trim()};}).filter(q=>q.to&&q.to!==q.from&&parseFloat(q.to)>0);
  const on=cardItems((Array.isArray(add)?add:[]).filter(x=>x&&(x.name||x.stock_id)),m);on.forEach(o=>{delete o.qa;});note=String(note||'').trim();
  if(!off.length&&!on.length&&!Q.length&&!note)return {ok:false,error:'nothing to change'};
  if(off.length===L.length&&!on.length)return {ok:false,error:'that takes every item off — to cancel the whole request they tap Undo on the sent line, or tell Menachem'};
  const b=chgBlock(r,off.map(o=>o.k).concat(Q.map(q=>q.k)));const sent=whenTxt2(r.ts);
  if(b)return {ok:false,reason:'ordered',by:b.by,at:b.at,request_sent_at:sent,next:'Nothing was changed. Say in one line that Menachem already ordered it'+(b.by||b.at?' ('+[b.by,b.at].filter(Boolean).join(', ')+')':'')+', so it cannot be changed — then make a normal NEW card with create_material_request for the same job with the new item(s) and the note "Replaces <old item> on the order from '+sent+'".'};
  for(let k=log.length-1;k>=0;k--)if(log[k].who==='draft'&&log[k].kind==='chg'&&log[k].state==='open'&&log[k].d.rid===r.id)log.splice(k,1);   // a corrected change card replaces the earlier one
  log.push({who:'draft',kind:'chg',d:{rid:r.id,off,on,qty:Q,note},state:'open',fresh:true});
  return {shown_to_person:true,not_changed_yet:true,job:jobShort(r),comes_off:off.map(qut),goes_on:on.map(qut),new_amounts:Q.map(q=>q.t+': '+q.from+' → '+q.to),stays:L.filter(l=>!remove.includes(l.k)).map(l=>l.t),
    next:'A card "Change the request you sent" is on the screen with Cancel and "Send the change". Say one line: "**Yes.** I will change the request you already sent. Check it and tap **Send the change**." Do not say it was changed.'};}
// the person tapped "Send the change": the rule is checked again (Menachem may have ordered meanwhile), then the SAME request is edited the way its own page edits it
function sendChg(x){const d=x.d,m=M(),r=(D.mats||[]).find(z=>z&&z.id===d.rid&&!z.deleted);const b=r?chgBlock(r,d.off.map(o=>o.k).concat(d.qty.map(q=>q.k))):{by:'',at:''};
  if(b){const w=[b.by,b.at].filter(Boolean).join(', ');x.who='act';x.kind='change_material_request';x.state='late';x.undo=null;
    x.text=w?T('Menachem already ordered it ({who}) — nothing was changed.').replace('{who}',w):T('Menachem already ordered it — nothing was changed.');
    pend.push('[The person tapped "Send the change", but Menachem had already ordered it'+(w?' ('+w+')':'')+' — nothing was changed. Make a normal NEW card with create_material_request for the same job with the new item(s) and the note "Replaces <old item> on the order from '+(r?whenTxt2(r.ts):'before')+'".]');
    try{toast(x.text);}catch(e){}render(true);return;}
  const u={rid:r.id,ts:Date.now(),off:[],on:[],qty:[],note:r.note},e={by:m.id,ts:u.ts,off:[],on:[],qty:[]};
  d.off.forEach(o=>{if(r[o.k]&&!r[o.k].gone){liSet(r,o.k,{gone:true});u.off.push(o.k);e.off.push(o.t);}});
  d.on.forEach(it=>{const k=matLine(r,{stock_id:it.sid,name:it.t,qty:it.q,unit:it.u,unsure:!!it.unsure,said:it.said}).k;u.on.push(k);e.on.push({q:r[k].q,u:r[k].u,t:r[k].t});});
  d.qty.forEach(q=>{const l=r[q.k];if(l&&!l.gone&&String(l.q)!==q.to){u.qty.push({k:q.k,from:l.q});e.qty.push({t:l.t,from:String(l.q),to:q.to});liSet(r,q.k,{q:q.to});}});
  if(d.note){r.note=(r.note?r.note+' · ':'')+d.note;e.note=d.note;}
  r.items=itemsTxt(r);(r.chg=Array.isArray(r.chg)?r.chg:[]).push(e);try{liTouch('mats',r);}catch(_){save();}try{renderMat();}catch(_){}
  const job=jobShort(r),to=D.emps.filter(p=>matNotify(p)&&p.id!==m.id).map(p=>p.id);
  try{pushTo(to,()=>'✏️ '+nameOf(m.id)+' '+t('changed a material request')+' — '+job+': '+chgSum(e,t),'mat',{mat:r.id});}catch(_){}
  const told=to.length&&!(m.id==='o2'||/menachem/i.test(m.name||''));
  x.who='act';x.kind='change_material_request';x.state='sent';x.text=T('Request changed')+' — '+job+': '+chgSum(e,T)+'.'+(told?' '+T('Menachem was told.'):'');x.undo='@x:'+r.id+':'+u.ts;CHG_UNDO[x.undo]=u;buzzOk();
  pend.push('[The person sent the change: '+chgSum(e,z=>z)+'. '+linesNote(r)+']');render(true);}
const CHG_UNDO={};
function undoChg(id,done){const u=CHG_UNDO[id],r=u&&(D.mats||[]).find(z=>z&&z.id===u.rid&&!z.deleted);if(!u)return;
  if(!r||chgBlock(r,u.on.concat(u.qty.map(q=>q.k)))){toast(T('Menachem already started on it — tell him directly.'));return;}const m=M();
  u.on.forEach(k=>{if(r[k])liSet(r,k,{gone:true});});u.off.forEach(k=>{if(r[k])liSet(r,k,{gone:false});});u.qty.forEach(q=>{if(r[q.k])liSet(r,q.k,{q:q.from});});
  r.note=u.note;r.chg=(r.chg||[]).filter(e=>e.ts!==u.ts);if(!r.chg.length)delete r.chg;r.items=itemsTxt(r);delete CHG_UNDO[id];try{liTouch('mats',r);}catch(_){save();}try{renderMat();}catch(_){}
  const job=jobShort(r);try{pushTo(D.emps.filter(p=>matNotify(p)&&p.id!==m.id).map(p=>p.id),()=>'↩ '+nameOf(m.id)+' '+t('undid the change')+' — '+job,'mat',{mat:r.id});}catch(_){}
  done(T('Change undone')+' — '+job);pend[pend.length-1]=pend[pend.length-1].slice(0,-1)+'. The request is as it was sent. '+linesNote(r)+']';}
function chgHtml(x,i){const d=x.d,r=(D.mats||[]).find(z=>z&&z.id===d.rid)||{},today=r.ts&&dk(r.ts)===dk(Date.now());
  const sub=jobShort(r)+(r.ts?' · '+(today?T('sent today {time}').replace('{time}',hm(r.ts)):T('sent {date}').replace('{date}',jobDate(r.ts))):'');
  const row=(c,q,body)=>'<div class="p17zrow'+c+'"><b>'+q+'</b><span>'+body+'</span></div>',tag=(c,l)=>' <i class="p17ztag '+c+'">'+E(T(l))+'</i>',am=o=>E(o.q)+' '+E(mcU(o.u||'pc'));
  let h='<div class="p17draft"><div class="p17dh"><span class="p17ci">'+IC.box+'</span><div><b>'+E(T('Change the request you sent'))+'</b><div class="p17dsub">'+E(sub)+'</div></div></div>';
  d.off.forEach((o,n)=>{h+=row('',am(o),'<span class="p17zold">'+E(o.t)+'</span>'+tag('p17zout','comes off'));if(d.on[n])h+=row('',am(d.on[n]),E(d.on[n].t)+tag('p17znew','new'));});
  d.on.slice(d.off.length).forEach(o=>{h+=row('',am(o),E(o.t)+tag('p17znew','new'));});
  d.qty.forEach(q=>{h+=row(' p17zq',E(q.from)+' → '+E(q.to)+' '+E(mcU(q.u)),E(q.t)+tag('p17znew','new amount'));});
  let L=[];try{L=liItems(r);}catch(e){}const ch=new Set(d.off.map(o=>o.k).concat(d.qty.map(q=>q.k)));
  L.filter(l=>!ch.has(l.k)).forEach(l=>{h+=row(' p17zsame',am(l),E(l.t)+' · '+E(T('stays')));});
  if(d.note)h+='<div class="p17zrow p17znote"><span>'+E(T('Note'))+': '+E(d.note)+'</span></div>';
  return h+'<div class="p17dsub">'+E(T('Menachem has not ordered it yet, so it can still be changed.'))+'</div><div class="p17dact p17zact"><button class="p17dno" onclick="P17.dno('+i+')">'+E(T('Cancel'))+'</button><button class="p17dgo" onclick="P17.dsend('+i+')">'+E(T('Send the change'))+'</button></div></div>';}
function draftTask({to,text,job_id,due,priority}){const m=M();text=String(text||'').trim();if(!text)return {ok:false,error:'no text'};
  let tg=[];try{tg=assignTargets().map(x=>x.id);}catch(e){}tg.push(m.id);
  to=(Array.isArray(to)?to:[to]).filter(Boolean);const bad=to.filter(x=>!tg.includes(x));if(bad.length)return {ok:false,error:'cannot send to: '+bad.join(', ')};if(!to.length)return {ok:false,error:'nobody picked'};
  if(job_id&&!(D.sites||[]).some(s=>s.id===job_id&&vis(s)))return {ok:false,error:'no such job'};
  const d={to,text,job_id:job_id||'',due:TDUE.includes(due||'')?(due||''):'',priority:!!priority,who:to.map(x=>nm(x)||crewName(x)).join(' + ')};
  log.push({who:'draft',kind:'task',d,state:'open'});
  return {shown_to_person:true,not_sent_yet:true,to:d.who,text,job:job_id?sname(job_id):'',due:d.due,next:'A card is on the screen with Send and Cancel. Tell them in one short line to check it and tap Send (or say "send it"). Do not say it was sent.'};}
const openDraft=()=>{for(let i=log.length-1;i>=0;i--)if(log[i].who==='draft'&&log[i].state==='open')return i;return -1;};
P17.dq=(i,k,v)=>{const x=log[i];if(x&&x.d.items[k]){const it=x.d.items[k];if(it.q0==null)it.q0=it.q;const was=it.q;it.q=String(v).trim()||'1';if(x.kind==='mat'&&x.state==='open'&&it.q!==was){qtySet(x,i,it,was);holdTouch(x);}}};
// 12/30: the amount was changed on an open card (typed in the box, or one tap on an amount button). The AI is told with the next message, so the next
// card keeps it; when the item has amount buttons the filled one moves, and the bold number of the counter's line changes with it. Only that one
// message is redrawn — not the whole list — so a tap on Send that follows a typed amount is not lost.
const QNOTE='[The person changed the amount of ';
function qtySet(x,i,it,was){pend=pend.filter(p=>p.indexOf(QNOTE+it.t+' to ')!==0);pend.push(QNOTE+it.t+' to '+it.q+']');
  if(!it.qa)return;const g=x.msg,gi=g?log.indexOf(g):-1;if(gi<0)return;
  const many=x.d.items.filter(z=>z.qa).length>1,L=String(g.text).split('\n');
  for(let n=0;n<L.length;n++){const m=/^(\s*(?:[-•*]\s+|\d+[.)]\s+)?\*\*)([\d,]+(?:\.\d+)?)(?=\*\*|[^\d*][^*]*\*\*)/.exec(L[n]);if(!m){if(!many)break;continue;}
    if(+m[2].replace(/,/g,'')===+was&&(!many||L[n].toLowerCase().indexOf(it.t.toLowerCase())>=0)){L[n]=m[1]+it.q+L[n].slice(m[0].length);g.text=L.join('\n');break;}
    if(!many)break;}
  const col=document.querySelector('#p17list .p17col'),el=col&&col.children[gi];if(el&&el.classList.contains('p17a'))el.outerHTML=item(g,gi);}
// one tap on an amount button under the counter's line
P17.qa=(k,n)=>{const i=qaCard(),x=log[i];if(!x||x.who!=='draft'||x.state!=='open'||!x.d.items[k])return;P17.dq(i,k,n);
  const col=document.querySelector('#p17list .p17col'),c=col&&col.children[i],e=c&&c.querySelectorAll('.p17drow>input')[k];if(e)e.value=x.d.items[k].q;};
P17.qother=k=>{const i=qaCard(),col=document.querySelector('#p17list .p17col'),c=col&&col.children[i],e=c&&c.querySelectorAll('.p17drow>input')[k];if(!e)return;
  try{c.scrollIntoView({block:'center'});}catch(_){}try{e.focus({preventScroll:true});e.select();}catch(_){}};
// the newest material card of this conversation — open, sent or cancelled (a replaced one is no longer in the conversation)
const qaCard=()=>{for(let i=log.length-1;i>=0;i--){const x=log[i];if(x.d&&(x.kind==='mat'||x.kind==='create_material_request'))return i;}return -1;};
const num=n=>{try{return (+n).toLocaleString('en-US');}catch(e){return String(n);}};
function qaHtml(g){const i=qaCard(),x=log[i];if(!x||x.msg!==g)return '';const L=x.d.items.map((it,k)=>[it,k]).filter(z=>z[0].qa);if(!L.length)return '';const o=x.who==='draft'&&x.state==='open',dis=o?'':' disabled';
  return '<div class="p17qa">'+L.map(([it,k])=>(L.length>1?'<div class="p17qn">'+E(it.t)+'</div>':'')+'<div class="p17qr">'+it.qa.map(n=>{const on=+it.q===n;return '<button class="p17qb'+(on?' on':'')+'"'+(on?' aria-pressed="true"':'')+dis+' onclick="P17.qa('+k+','+n+')">'+E(num(n))+(on?' ✓':'')+'</button>';}).join('')
    +'<button class="p17qb p17qo"'+dis+' onclick="P17.qother('+k+')">'+E(LG()==='es'?'Otro':T('Other'))+'</button></div>').join('')+'<div class="p17qh">'+E(T('Wrong number? One tap fixes it.'))+'</div></div>';}
// ── 12/30: the job is asked once, on the card. A sheet with the person's last jobs, Garage stock and a search over every job. ──
const sheet={i:-1,el:null,dim:null,ord:false};   // ord: the sheet was opened from the order buttons ("Another job…"), not from a card
const jobDate=ts=>{try{return new Date(ts).toLocaleDateString(LG()==='es'?'es-US':'en-US',{month:'short',day:'numeric',timeZone:'America/New_York'});}catch(e){return '';}};
function lastJobs(){const m=M(),ok=new Set(jobsAll().map(s=>s.id)),seen=new Set(),out=[];if(!m)return out;
  (D.mats||[]).filter(r=>r&&r.from===m.id&&r.site&&ok.has(r.site)).sort((a,b)=>(b.ts||0)-(a.ts||0)).some(r=>{if(!seen.has(r.site)){seen.add(r.site);out.push({id:r.site,ts:r.ts});}return out.length>=3;});return out;}
const jobBtn=(id,name,date)=>'<button class="p17jb" onclick="P17.jobset(\''+E(id)+'\')"><span>'+E(name)+'</span>'+(date?'<small>'+E(date)+'</small>':'')+'</button>';
function sheetBuild(){if(sheet.el)return;const p=$('p17');if(!p)return;const d=document.createElement('div');d.className='p17dim';d.hidden=true;d.onclick=()=>P17.jobx();
  const s=document.createElement('div');s.className='p17sheet';s.hidden=true;s.setAttribute('role','dialog');s.innerHTML='<button class="p17grab" aria-label="close" onclick="P17.jobx()"><i></i></button><h3></h3><p></p><div id="p17jl"></div>';
  let y0=null;const g=s.firstChild;   // pull the handle down to close
  g.addEventListener('touchstart',e=>{y0=e.touches[0].clientY;},{passive:true});
  g.addEventListener('touchmove',e=>{if(y0==null)return;const dy=Math.max(0,e.touches[0].clientY-y0);s.style.transform='translateY('+dy+'px)';},{passive:true});
  g.addEventListener('touchend',e=>{if(y0==null)return;const dy=(e.changedTouches[0]||{}).clientY-y0;y0=null;s.style.transform='';if(dy>50)P17.jobx();},{passive:true});
  p.appendChild(d);p.appendChild(s);sheet.el=s;sheet.dim=d;}
P17.job=i=>{const x=log[i];if(!x||x.who!=='draft'||x.kind!=='mat'||x.state!=='open')return;sheetBuild();const s=sheet.el;if(!s)return;sheet.i=i;sheet.ord=false;s.classList.remove('p17find');
  s.children[1].textContent=T('Which job?');s.children[2].textContent=T('Your last jobs first');s.children[2].hidden=false;
  $('p17jl').innerHTML=lastJobs().map(j=>jobBtn(j.id,sname(j.id),jobDate(j.ts))).join('')+jobBtn('@stock',T('Garage stock'))+'<button class="p17jb p17jo" onclick="P17.jobfind()"><span>'+E(T('Another job…'))+'</span></button>';
  try{document.activeElement.blur();}catch(e){}sheet.dim.hidden=s.hidden=false;s.scrollTop=0;};
P17.jobx=()=>{sheet.i=-1;sheet.ord=false;if(sheet.el){sheet.el.hidden=sheet.dim.hidden=true;sheet.el.style.transform='';}};
P17.jobfind=()=>{const s=sheet.el;if(!s||sheet.i<0)return;s.classList.add('p17find');s.children[2].hidden=true;
  $('p17jl').innerHTML='<input class="p17jq" id="p17jq" data-nomic="1" autocomplete="off" placeholder="'+E(T('Search jobs…'))+'" oninput="P17.jobq(this.value)"><div id="p17jr"></div>';try{$('p17jq').focus();}catch(e){}};
// the same matching as the job search of the Material screen (siteMatch), over the jobs this person may see
P17.jobq=v=>{const r=$('p17jr');if(!r)return;v=String(v||'').trim();let L=[];if(v){const ok=new Set(jobsAll().map(s=>s.id));try{L=(siteMatch(v)||[]).filter(s=>ok.has(s.id));}catch(e){L=bestOf(jobsAll(),v,s=>s.name,8).map(o=>o.x);}}
  r.innerHTML=L.slice(0,8).map(s=>jobBtn(s.id,s.name)).join('')||(v?'<div class="p17jn">'+E(T('No job found'))+'</div>':'');};
P17.jobset=id=>{if(sheet.ord){const q=log[sheet.i];P17.jobx();ordJob(q,id);return;}const x=log[sheet.i];P17.jobx();if(!x||x.who!=='draft'||x.kind!=='mat'||x.state!=='open')return;const d=x.d;
  if(id==='@stock'){d.job_id='';d.address=d.where='Stock (garage)';}else{const s=jobsAll().find(z=>z.id===id);if(!s)return;d.job_id=s.id;d.address='';d.where=s.name;}
  const N='[The person chose the job on the card: ';pend=pend.filter(p=>p.indexOf(N)!==0);pend.push(N+d.where+']');holdTouch(x,1);render();};
P17.drm=(i,k)=>{const x=log[i];if(!x)return;const it=x.d.items.splice(k,1)[0];if(it)(x.d.gone=x.d.gone||[]).push(it.t);if(!x.d.items.length)return P17.dno(i);holdTouch(x,1);render();};
// 12/24: tap an item on the card to change it to another item of the list — the assistant is told, and the person's word is learned
P17.dch=(i,k)=>{const x=log[i];if(!x||x.state!=='open'||!x.d.items[k])return;x.d.items.forEach((it,n)=>{it.ed=n===k?!it.ed:false;});render();const e=$('p17de'+i+'_'+k);if(e)try{e.focus();}catch(_){}};
P17.dfind=(i,k,v)=>{const r=$('p17dr'+i+'_'+k);if(!r)return;const L=String(v||'').trim().length>1?matFlat(v).slice(0,6):[];r.innerHTML=L.map(z=>'<button class="p17dpick" onclick="P17.dpick('+i+','+k+',\''+E(z.stock_id)+'\')">'+E(z.name)+'</button>').join('');};
P17.dpick=(i,k,sid)=>{const x=log[i],st=mcGet(sid);if(!x||!st||!x.d.items[k])return;const it=x.d.items[k];if(!it.was)it.was={t:it.t,sid:it.sid};it.t=st.name;it.sid=st.id;it.u=st.unit||'pc';it.ed=false;delete it.unsure;delete it.yours;delete it.keep;holdTouch(x,1);render();};
// what the person changed on the card before sending, in words for the assistant (and their own word for a changed item is learned right here)
function cardChanges(d){const out=[];(d.items||[]).forEach(it=>{if(it.was&&(it.was.sid!==it.sid||it.was.t!==it.t)){let learned=false;
      if(it.said&&it.sid&&!EV){try{const r=TOOLS.remember_word({phrase:it.said,stock_id:it.sid});learned=!!(r&&r.ok);}catch(e){}}
      out.push('changed the item "'+it.was.t+'" to "'+it.t+'" (stock_id '+it.sid+')'+(it.said?' — their words for it were "'+it.said+'"'+(learned?' and that is now remembered for them':''):' — if you know the words they used for it, call remember_word'));}
    if(it.q0!=null&&String(it.q0)!==String(it.q))out.push('changed the amount of "'+it.t+'" from '+it.q0+' to '+it.q);});
  (d.gone||[]).forEach(t=>out.push('removed "'+t+'"'));return out;}
P17.df=(i,f,v)=>{const x=log[i];if(x){x.d[f]=f==='priority'?!!v:v;holdTouch(x);}};
P17.dsend=i=>{const x=log[i];if(!x||x.state!=='open'||x.saving)return;const m=x.kind==='mat';
  if(m&&noJob(x.d)){P17.job(i);return;}   // 12/30: nothing is sent without a job — Send asks for it
  if(x.kind==='chg'){sendChg(x);return;}
  const out=x.kind==='sched'?saveSched(x.d):m?sendMat(x.d):TOOLS._doTask(x.d);
  if(out&&typeof out.then==='function'){x.saving=true;render();const end=o=>{x.saving=false;if(!o||o.error||o.ok===false)render();dsent(x,m,o);};out.then(end,e=>end({error:String(e&&e.message||e).slice(0,200)}));return;}
  dsent(x,m,out);};
function dsent(x,m,out){if(!out||out.error||out.ok===false){toast((out&&out.error)||T('Not sent'));return;}
  x.state='sent';x.who='act';x.kind=x.kind==='sched'?'set_schedule':m?'create_material_request':'create_task';x.text=out._act;x.undo=out._undo||null;buzzOk();if(m)holdGone();
  const ch=m?cardChanges(x.d):[];if(m)pend=pend.filter(p=>p.indexOf(QNOTE)!==0);   // the Send line below says the changed amounts
  // 12/27: their own words for the items they sent are remembered by the app itself (it used to be left to the AI, which never did it).
  // Only a real nickname is kept: a word that is not in the item's own name ('slim' for a Wafer Light) — not 'plate' for a plate.
  if(m&&!EV)(x.d.items||[]).forEach(it=>{if(!it.said||!it.sid||it.yours||it.was)return;try{const nm=' '+MS.phrase(it.t)+' ';
      if(MS.phrase(it.said).split(' ').some(w=>w.length>2&&!/^\d/.test(w)&&!STOP.has(w)&&nm.indexOf(' '+w)<0))TOOLS.remember_word({phrase:it.said,stock_id:it.sid});}catch(e){}});
  pend.push('[The person checked the card and tapped Send: '+String(out._act).replace(/^[^\w]+/,'')+(ch.length?' Before sending, on the card they '+ch.join('; ')+'.':'')+(m?sentNote(out):'')+']');render(true);}
// 12/30: what was sent, with its ids — so a change after Send can change THAT request (change_material_request)
const sentNote=out=>{try{const r=(D.mats||[]).find(z=>z&&z.id===out.request_id);return r?' '+linesNote(r)+'.':'';}catch(e){return '';}};
P17.dno=i=>{const x=log[i];if(!x||x.state!=='open')return;x.state='cancelled';if(x.kind==='mat'){pend=pend.filter(p=>p.indexOf(QNOTE)!==0);if(sheet.i===i)P17.jobx();holdGone();}pend.push(x.kind==='chg'?'[The person cancelled the change card — the request they sent stays as it is.]':'[The person cancelled the '+(x.kind==='mat'?'material request':x.kind==='sched'?'schedule':'task')+' card — nothing was sent.]');render();};
const buzzOk=()=>{try{buzz(20);}catch(e){}};
function draftHtml(x,i){const d=x.d,o=x.state==='open';
  if(x.kind==='sched'&&x.state!=='cancelled')return '<div class="p17draft"><div class="p17dh"><span class="p17ci">'+IC.cal+'</span><div><b>'+E(T('Schedule'))+'</b><div class="p17dsub">'+E(T('Check it, then tap Save'))+'</div></div></div>'
    +d.rows.map((r,k)=>isPart(r)?'<div class="p17srow"><div><b>'+E(r.menNames.join(', '))+'</b> <span class="p17dsub">'+E(T('from {crew}').replace('{crew}',r.crewName))+'</span> → '+E(sname(r.site))+'</div><div class="p17swhen">'+E(dayTxt(r.date))+' · <b>'+E(whenTxt(r))+'</b></div>'
      +(r.end!=null?'<div class="p17dsub">'+E(T('Then back with {crew}').replace('{crew}',r.crewName))+'</div>':'')+(r.note?'<div class="p17dsub">'+E(r.note)+'</div>':'')+'</div>'
      :'<div class="p17srow"><div><b>'+E(r.crewName)+'</b> → '+E(sname(r.site))+'</div><div class="p17dsel"><input type="date" value="'+E(r.date)+'" onchange="P17.dt('+i+','+k+',\'date\',this.value)"><input type="time" value="'+E(min2hhmm(r.start))+'" onchange="P17.dt('+i+','+k+',\'start\',this.value)"></div>'
      +(r.have&&r.have.length?'<div class="p17dsub">'+E(T('Already that day'))+': '+E(r.have.join(', '))+'</div><div class="p17dsel"><select onchange="P17.dt('+i+','+k+',\'mode\',this.value)"><option value="replace"'+(r.mode==='replace'?' selected':'')+'>'+E(T('Replace it'))+'</option><option value="add"'+(r.mode==='add'?' selected':'')+'>'+E(T('Add as a second job'))+'</option></select></div>':'')+'</div>').join('')
    +'<div class="p17dact"><button class="p17dno" onclick="P17.dno('+i+')">'+E(T('Cancel'))+'</button><button class="p17dgo"'+(x.saving?' disabled':'')+' onclick="P17.dsend('+i+')">'+E(T(x.saving?'Saving…':'Save'))+'</button></div></div>';
  if(x.kind==='chg'&&x.state!=='cancelled')return chgHtml(x,i);
  if(x.state==='cancelled')return '<div class="p17card p17off"><span class="p17ci">'+(x.kind==='mat'||x.kind==='chg'?IC.box:x.kind==='sched'?IC.cal:IC.task)+'</span><span class="p17ct">'+E(T(x.replaced?'Replaced by the new card below':'Cancelled — nothing was sent'))+'</span></div>';
  const sel=(f,opts,v)=>'<select onchange="P17.df('+i+',\''+f+'\',this.value)">'+opts.map(([k,l])=>'<option value="'+E(k)+'"'+(k===v?' selected':'')+'>'+E(T(l))+'</option>').join('')+'</select>';
  const nj=x.kind==='mat'&&noJob(d);
  let h='<div class="p17draft"><div class="p17dh"><span class="p17ci">'+(x.kind==='mat'?IC.box:IC.task)+'</span><div><b>'+E(x.kind==='mat'?T('Material request'):T('Task for')+' '+d.who)+'</b><div class="p17dsub"'+(nj||!o||x.kind!=='mat'?'':' role="button" onclick="P17.job('+i+')"')+'>'+E(x.kind==='mat'?(nj?T('No job yet'):d.where):(d.job_id?sname(d.job_id):''))+'</div></div></div>';
  if(x.kind==='mat'){if(x.hold&&o)h+=HOLDL();if(nj&&o)h+='<button class="p17job" onclick="P17.job('+i+')"><span><b>'+E(T('Which job?'))+'</b><small>'+E(T('Tap to choose, or just say it'))+'</small></span><i>›</i></button>';
    h+=d.items.map((it,k)=>{const st=it.sid?mcGet(it.sid):null;const nw=!!(st&&st.ai&&Date.now()-(+st.ai.ts||0)<14*864e5&&canDef());   // "New item": for the Material person only
      return '<div class="p17drow"><input inputmode="decimal" value="'+E(it.q)+'" onchange="P17.dq('+i+','+k+',this.value)" aria-label="'+E(T('Quantity'))+'"><span class="p17du">'+E(mcU(it.u))+'</span><span class="p17dn"'+(o?' role="button" onclick="P17.dch('+i+','+k+')"':'')+'>'+E(it.t)
        +(it.unsure?' <i class="p17tag p17tagw">'+E(T('not sure — Menachem will check'))+'</i>':it.sid?'':' <i>('+E(T('not in catalog'))+')</i>')+(nw?' <i class="p17tag">'+E(T('New item'))+'</i>':'')
        +(it.yours?'<span class="p17dsub p17said">'+E(T('You said'))+': “'+E(it.said)+'”</span>':'')+'</span><button onclick="P17.drm('+i+','+k+')" aria-label="'+E(T('Remove'))+'">'+IC.x+'</button></div>'
        +(it.ed&&o?'<div class="p17dedit"><input class="p17dnote" data-nomic="1" id="p17de'+i+'_'+k+'" placeholder="'+E(T('Search the catalog…'))+'" oninput="P17.dfind('+i+','+k+',this.value)"><div id="p17dr'+i+'_'+k+'"></div></div>':'');}).join('');
    if(o)h+='<div class="p17dsub">'+E(T('Tap an item to change it'))+'</div>';
    h+='<div class="p17dsel">'+sel('when',MATW,d.when)+sel('get',MATG.map(g=>[g,(typeof MC_SRC!=='undefined'&&MC_SRC[g])?MC_SRC[g][1]:g]),d.get)+'</div>'
      +'<input class="p17dnote" placeholder="'+E(T('Note (optional)'))+'" value="'+E(d.note)+'" onchange="P17.df('+i+',\'note\',this.value)">';}
  else h+='<textarea class="p17dtxt" rows="2" onchange="P17.df('+i+',\'text\',this.value)">'+E(d.text)+'</textarea><div class="p17dsel">'+sel('due',TDUE.map(v=>[v,v||'No due date']),d.due)+'</div>';
  return h+'<div class="p17dact"><button class="p17dno" onclick="P17.dno('+i+')">'+E(T('Cancel'))+'</button><button class="p17dgo'+(nj?' p17nj':'')+'" onclick="P17.dsend('+i+')">'+E(T('Send'))+'</button></div></div>';}
// ── 1/1 (Baruch: "it should have remembered what the order was for that job, and it should ask back 'the order had this, that and this', and he should
//    confirm yes or no"): "give me the same order we made for <job>". 12/30 Shauly asked for "the service for 50 Greene, the same thing we make on all the
//    other jobs"; the counter could copy nothing, asked questions, and Menachem typed 23 lines by hand. Now it finds the earlier request on this phone, READS IT
//    BACK on a card that cannot send anything, and "Yes, same" (or what he says should be different) makes ONE normal material card — which goes to Menachem
//    only when he taps Send, as always. Finding, listing and reading back change no data and tell nobody; no price, supplier or status is ever in it.
//    An order = a request in D.mats that is not deleted or cancelled (a cancelled request is taken out of D.mats), on a job this person may see, as its lines
//    FINALLY stand (liItems): removed lines are out; Menachem's amounts, his renamed lines and the lines he added are in.
//    On the screen: {who:'rb'} = the read-back card, {who:'ops'} = a list of order buttons. state 'open' = its buttons work; anything else = grey.
//    Both keep what they showed (lines / labels) so an old one still reads right later, also in a saved "on hold" conversation; `text` = the same in plain
//    words, which is what a phone on the older app version shows for it.
const ordOk=r=>!!r&&!!r.id&&!r.deleted&&!/^(cancell?ed|rejected)$/.test(String(r.status||''))&&!/^cancell?ed$/.test(String(r.st||''));
const ordLines=r=>{let L=[];try{L=liItems(r);}catch(e){}return L.filter(l=>l&&String(l.t||'').trim()).map(l=>({k:l.k,q:String(l.q==null||String(l.q).trim()===''?1:l.q).trim(),u:l.u||'pc',t:String(l.t).trim(),sid:l.sid||''}));};
function ordAll(){const m=M();if(!m)return [];const ok=new Set(jobsAll().map(s=>s.id)),lead=isLead();
  return (D.mats||[]).filter(r=>ordOk(r)&&(r.site?ok.has(r.site):!!r.addr&&(!lead||r.from===m.id))).map(r=>({r,L:ordLines(r)})).filter(o=>o.L.length).sort((a,b)=>(b.r.ts||0)-(a.r.ts||0));}
// the short job name as the Material screen shows it (the part before the first comma); a job typed with no commas ("50 Greene Rd Spring Valley NY 10977") is cut after the street
const ordShortN=n=>{n=String(n||'').trim();const c=n.split(',')[0].trim();if(c!==n)return c;const m=/^(\d+\S*\s+.*\b(?:Rd|Road|St|Street|Ave|Avenue|Dr|Drive|Ln|Lane|Ct|Court|Pl|Place|Blvd|Boulevard|Ter|Terrace|Way|Pkwy|Hwy|Cir|Circle|Tpke|Trl|Trail))\.?\s+\S.*\b[A-Z]{2}\s+\d{5}(?:-\d{4})?$/.exec(c);return m?m[1]:c;};
const ordShort=r=>ordShortN(r.site?sname(r.site):r.addr);
const ordGet=id=>ordAll().find(o=>o.r.id===id)||null;
const ordMay=()=>{try{return canRequestMat(M());}catch(e){return true;}};
const ordN=n=>n===1?T('1 item'):T('{n} items').replace('{n}',n);
const ordFirst=(L,n)=>L.slice(0,n).map(l=>(l.q==='1'&&/^\d/.test(l.t)?'':l.q+' ')+l.t).join(', ')   /* '18" trough', not '1 18" trough' */
  +(L.length>n?'…':'');
const ordBy=r=>{const n=nm(r.from);return n&&n!==r.from?first(n):'';};
const ordBtn=o=>({id:o.r.id,job:ordShort(o.r),ts:o.r.ts||0,by:ordBy(o.r),n:o.L.length,first:ordFirst(o.L,6)});
const ordInfo=o=>({request_id:o.r.id,job_id:o.r.site||'',job:ordShort(o.r),date:o.r.ts?jobDate(o.r.ts):'',by:ordBy(o.r),n:o.L.length,first:ordFirst(o.L,4)});
// 1/1: a copied line keeps the words of the line it came from (ks on the card item — not `said`: the card shows nothing for it and it is not learned as this person's word)
const ordSaid=(rid,L)=>{try{const r=(D.mats||[]).find(z=>z&&z.id===rid),c=log[log.length-1];if(!r||!c||c.who!=='draft'||c.kind!=='mat')return;L.forEach((l,i)=>{const o=r[l.k],it=c.d.items[i];if(it&&o&&typeof o==='object'&&o.said&&!it.said)it.ks=String(o.said).slice(0,80);});}catch(e){}};
const ordItem=l=>Object.assign({name:l.t,qty:l.q,unit:l.u,keep:true},l.sid?{stock_id:l.sid}:{});   // a copied line goes on the card the way every item does (cardItems)
const ordKeys=L=>L.map(l=>l.k+' = '+l.q+' '+l.u+' '+l.t).join(' | ');
const ordJobOk=id=>!!id&&jobsAll().some(s=>s.id===id);
const ordOpen=()=>{for(let i=log.length-1;i>=0;i--){const x=log[i];if((x.who==='rb'||x.who==='ops')&&x.state==='open')return i;}return -1;};
const ordClose=()=>{log.forEach(x=>{if((x.who==='rb'||x.who==='ops')&&x.state==='open')x.state='old';});};   // a newer step, or an answer in words: the earlier buttons go grey
// the read-back card / the buttons of this turn go under the counter's line about them (as on the approved pictures)
function ordLate(){log.filter(x=>x.late).forEach(x=>{delete x.late;const c=log.indexOf(x);if(x.state==='open'&&log.slice(c+1).some(z=>z.who==='ai')){log.splice(c,1);log.push(x);}});}
const ORD_YES=/^\s*(yes|yeah|yep|yup|ok|okay|sure|go ahead|confirm|do it|same|the same|yes,? (the )?same|s[ií]|s[ií],? (igual|lo mismo)|igual|lo mismo|dale|listo|claro)[\s.!,]*(please|por favor)?[\s.!]*$/i;
const ORD_BUSY=()=>{if(busy||EV){toast(T('The assistant is still answering — try again in a moment.'));return true;}return false;};
const rbEntry=(o,fj)=>({who:'rb',state:'open',rid:o.r.id,job:ordShort(o.r),by:ordBy(o.r),ts:o.r.ts||0,L:o.L.map(l=>Object.assign({},l)),for:fj||'',text:T('The order for {job}').replace('{job}',ordShort(o.r))+': '+o.L.map(qut).join('; ')});
const opsEntry=(kind,B,said,fj)=>({who:'ops',state:'open',kind,B,said:String(said||'').slice(0,120),for:fj||'',text:B.map(b=>[b.job,b.ts?jobDate(b.ts):'',b.by,ordN(b.n)].filter(Boolean).join(' · ')).join('\n')});
// find_orders — by job, or by words on any job. Reads only.
function ordFind({job_id,has}){if(!ordMay())return {error:'You cannot request material.'};
  if(job_id&&!ordJobOk(job_id))return {error:'no such job — take job_id from find_jobs'};
  const W=(Array.isArray(has)?has:has?[has]:[]).map(w=>String(w||'').trim()).filter(Boolean).slice(0,8).map(w=>({n:MS.norm(w),W:MS.parse(w).W}));
  const fit=o=>{if(!W.length)return 0;const P=o.L.map(l=>({n:' '+MS.norm(l.t)+' ',W:new Set(MS.parse(l.t).W)}));return W.filter(w=>P.some(p=>(w.W.length&&w.W.every(z=>p.W.has(z)))||(!!w.n&&p.n.includes(' '+w.n+' ')))).length;};
  let A=ordAll().filter(o=>!job_id||o.r.site===job_id).map(o=>({o,f:fit(o)}));
  if(!job_id&&W.length)A=A.filter(x=>x.f).sort((a,b)=>(b.f-a.f)||((b.o.r.ts||0)-(a.o.r.ts||0)));   // the order that has more of the words first, then the newest
  const tot=A.length;A=A.slice(0,8);const one=W.length&&job_id?A.filter(x=>x.f):[];
  return Object.assign({orders:A.map(x=>Object.assign(ordInfo(x.o),W.length&&job_id?{fits:x.f>0}:{}))},tot>8?{more_not_listed:tot-8}:{},
    {next:!tot?(job_id?'This job has no order in the app. Call find_orders again with no job_id and has = the item words of what they asked for (a service = ["meter socket"]), then show_orders kind "offer" — M21 (none).':'No order in the app has that. Say the first sentence of M21 (none), then "Tell me the items and I\'ll put them on a card."')
      :!job_id?'These are orders of OTHER jobs that have it: show_orders kind "offer" with them (at most 3) and say the lines of M21 (none).'
      :tot===1||one.length===1?'One order fits: call read_back_order with it (and for_job_id when they said which job the NEW order is for) and say the one line of M21 (one order).'
      :'Several orders: call show_orders kind "which" with them and say the one line of M21 (several).'});}
// show_orders — the buttons "which one?" (kind 'which') or "this job has one, want me to use it?" (kind 'offer'). Shows only.
function ordShow({request_ids,kind,said,for_job_id},dry){if(!ordMay())return {error:'You cannot request material.'};
  const of=kind==='offer',ids=[...new Set((Array.isArray(request_ids)?request_ids:request_ids?[request_ids]:[]).map(String))];
  if(for_job_id&&!ordJobOk(for_job_id))return {ok:false,error:'no such job — for_job_id must be a job_id from find_jobs'};
  let A=ids.map(ordGet).filter(Boolean);if(!of)A.sort((a,b)=>(b.r.ts||0)-(a.r.ts||0));A=A.slice(0,of?3:4);
  if(!A.length)return of?{shown:0,next:'There is no order to offer. Say the first sentence of M21 (none), then "Tell me the items and I\'ll put them on a card."'}:{ok:false,error:'no such order — take request_ids from find_orders'};
  const B=A.map(ordBtn);if(!dry){ordClose();log.push(Object.assign(opsEntry(of?'offer':'which',B,said,for_job_id),{late:true}));}
  return Object.assign({shown:B.length,buttons:B.map(b=>[b.job,b.ts?jobDate(b.ts):'',b.by,ordN(b.n)].filter(Boolean).join(' · '))},dry?{dry_run:true}:{},
    {next:'The buttons are on the screen'+(of?', with "Another job…" and "No, I\'ll say the items"':', with "Neither"')+'. Say ONLY the line(s) of M21 for this case and stop: the person taps one (a [bracket] message tells you) or answers in words. Nothing is on a card and nothing was sent.'});}
// read_back_order — the read-back card: the order as it finally stood, with "Change it" and "Yes, same". Not a material card: nothing can be sent from it.
function ordBack({request_id,for_job_id},dry){if(!ordMay())return {error:'You cannot request material.'};
  const o=ordGet(String(request_id||''));if(!o)return {ok:false,error:'no such order — take request_id from find_orders'};
  if(for_job_id&&!ordJobOk(for_job_id))return {ok:false,error:'no such job — for_job_id must be a job_id from find_jobs'};
  if(!dry){ordClose();log.push(Object.assign(rbEntry(o,for_job_id),{late:true}));}
  return Object.assign({shown_to_person:!dry,nothing_on_a_card_yet:true,nothing_sent:true},ordInfo(o),{lines:o.L.map(l=>({line:l.k,qty:l.q,unit:l.u,name:l.t})),for_job:for_job_id?sname(for_job_id):''},dry?{dry_run:true}:{},
    {next:'The read-back card is on the screen with every line and the buttons "Change it" and "Yes, same". Say ONLY the one line of M21 (one order) — do not list the items — and stop. When they say yes: copy_order with no changes. When they say what should be different: copy_order with remove / qty / add.'});}
// copy_order — ONE normal material card with the copied lines (in their order, then the added ones), made the way create_material_request makes it.
function ordCopy({request_id,job_id,address,remove,qty,add,when,get,note}){if(!ordMay())return {error:'You cannot request material.'};
  const o=ordGet(String(request_id||''));if(!o)return {ok:false,error:'no such order — take request_id from find_orders'};
  const has=k=>o.L.find(l=>l.k===k),rm=[...new Set((Array.isArray(remove)?remove:[]).map(String))],Q=(Array.isArray(qty)?qty:[]).filter(q=>q&&q.line!=null&&!rm.includes(String(q.line)));
  const bad=rm.filter(k=>!has(k)).concat(Q.filter(q=>!has(String(q.line))||!(+q.qty>0)).map(q=>String(q.line)));
  if(bad.length)return {ok:false,error:'no such line (or an amount that is not a number above 0): '+bad.join(', '),lines:o.L.map(l=>({line:l.k,qty:l.q,unit:l.u,name:l.t}))};
  const nq={};Q.forEach(q=>{nq[String(q.line)]=String(q.qty);});const keep=o.L.filter(l=>!rm.includes(l.k)),more=(Array.isArray(add)?add:[]).filter(x=>x&&(x.name||x.stock_id));
  if(!keep.length&&!more.length)return {ok:false,error:'that takes every item off — there is nothing to put on a card'};
  const was=EV?null:holdCard(),had=was&&was.cp!==o.r.id?was.d.items.map(qut):[];
  const R=draftMat({job_id,address,items:keep.map(l=>ordItem(Object.assign({},l,{q:nq[l.k]||l.q}))).concat(more),when,get,note});if(!R||R.error)return R;
  ordClose();log[log.length-1].cp=o.r.id;ordSaid(o.r.id,keep);
  R.copied={from_request:o.r.id,from_job:ordShort(o.r),lines_copied:keep.length,taken_off:o.L.filter(l=>rm.includes(l.k)).map(qut),new_amounts:keep.filter(l=>nq[l.k]&&nq[l.k]!==l.q).map(l=>({name:l.t,unit:l.u,from:l.q,to:nq[l.k]})),added:more.length};
  if(had.length)R.replaced_an_open_card_that_held=had;
  R.next='ONE normal material card is on the screen with '+R.items.length+' item'+(R.items.length===1?'':'s')+' — nothing is sent. Say the "Done." line of M21 (with one bullet per change when there are changes); do not list the other items.'
    +(R.job_not_chosen_yet?' The card has no job yet and asks the person for it by itself — do NOT ask which job; say they can tap the job on the card.':'')
    +' Never call create_material_request for this order: to change this card again, call copy_order again with the same request_id and EVERY change so far.'
    +(had.length?' An open card that was not sent was replaced (replaced_an_open_card_that_held): if the person still wants those items, call copy_order again with them in add.':'');return R;}
// "Yes, same" — the button, or a plain "yes" (said = 1): ONE normal material card with the lines he was shown. No AI round trip; nothing is sent.
P17.rbYes=(i,said)=>{const x=log[i];if(!x||x.who!=='rb'||x.state!=='open'||ORD_BUSY()){if(said)render(true);return;}
  const L=Array.isArray(x.L)?x.L:[],want=x.for||(CTR&&CTR.site)||'',was=holdCard(),had=was&&was.cp!==x.rid?was.d.items.map(qut):[];
  const R=L.length?draftMat({job_id:ordJobOk(want)?want:'',items:L.map(ordItem)}):{error:'no items'};if(!R||R.error){toast((R&&R.error)||'no items');render(true);return;}
  ordClose();x.state='yes';const c=log[log.length-1],d=c.d,n=d.items.length,nj=noJob(d);delete c.fresh;c.cp=x.rid;ordSaid(x.rid,L);
  const line={who:'ai',text:(nj?(n===1?T('**Done.** The same item is on the card. Choose the job on the card, then tap **Send**.'):T('**Done.** The same {n} items are on the card. Choose the job on the card, then tap **Send**.'))
    :(n===1?T('**Done.** The same item is on the card for **{job}**. Check it and tap **Send**.'):T('**Done.** The same {n} items are on the card for **{job}**. Check it and tap **Send**.')).replace('{job}',ordShortN(d.where))).replace('{n}',n)};
  log.splice(log.length-1,0,line);
  pend.push('[The person '+(said?'said yes to the read-back':'tapped Yes, same')+': the card now holds the '+n+' line'+(n===1?'':'s')+' of request '+x.rid+' ('+x.job+') for job '+(nj?'none (the card asks for it)':d.where+(d.job_id?', job_id '+d.job_id:''))
    +'. Nothing was sent. To change this card call copy_order again with request_id '+x.rid+' and every change. Its lines: '+ordKeys(L)+'.'+(had.length?' An open card that was not sent was replaced; it held: '+had.join('; ')+'.':'')+']');
  render(true);holdSave();if(said&&(talk||heard))speak(line.text);};
// "Change it": he says what should be different, and the AI makes the card with copy_order
P17.rbChg=i=>{const x=log[i];if(!x||x.who!=='rb'||x.state!=='open'||ORD_BUSY())return;x.state='chg';
  log.push({who:'ai',text:T('**What should be different?** Say it or type it.')});
  pend.push('[The person tapped Change it on the read-back of request '+x.rid+' ('+x.job+')'+(x.for?', for the new job '+sname(x.for)+' (job_id '+x.for+')':'')+': they will now say what should be different — then call copy_order with request_id '+x.rid+' and those changes (remove / qty / add). Its lines: '+ordKeys(x.L||[])+'.]');
  render(true);holdSoon();try{$('p17in').focus();}catch(e){}};
// one of the order buttons: its read-back card, at once
P17.op=(i,k)=>{const x=log[i],b=x&&x.who==='ops'&&x.state==='open'&&Array.isArray(x.B)?x.B[k]:null;if(!b||ORD_BUSY())return;
  const o=ordGet(b.id);if(!o){toast(T('That order is no longer in the app.'));return;}
  x.state='done';x.pick=k;const e=rbEntry(o,ordJobOk(x.for)?x.for:'');log.push(e);
  pend.push('[The person tapped the order of '+e.job+' ('+[e.ts?jobDate(e.ts):'',e.by,e.L.length+' item'+(e.L.length===1?'':'s')].filter(Boolean).join(', ')+'), request '+e.rid+': its read-back card is on the screen with "Change it" and "Yes, same"; nothing is on a material card yet.'
    +(e.for?' The new order is for '+sname(e.for)+' (job_id '+e.for+').':'')+' Its lines: '+ordKeys(e.L)+'. If they say yes: copy_order with no changes; if they say what should be different: copy_order with remove / qty / add.]');
  render(true);holdSoon();};
// "Neither" / "No, I'll say the items"
P17.opNo=i=>{const x=log[i];if(!x||x.who!=='ops'||x.state!=='open'||ORD_BUSY())return;x.state='done';x.pick=-1;
  log.push({who:'ai',text:T('OK. Tell me what you need.')});
  pend.push(x.kind==='offer'?'[The person tapped "No, I\'ll say the items": no earlier order is copied. Take the order item by item as usual.]':'[The person tapped Neither: none of those orders is the one. Nothing is copied — take the order item by item as usual, or look for another order if they name one.]');
  render(true);holdSoon();try{$('p17in').focus();}catch(e){}};
// "Another job…": the job sheet's search; the job he picks shows ITS orders, or says it has none (the buttons then stay for another try)
P17.opJob=i=>{const x=log[i];if(!x||x.who!=='ops'||x.state!=='open'||x.kind!=='offer'||ORD_BUSY())return;sheetBuild();const s=sheet.el;if(!s)return;
  sheet.i=i;sheet.ord=true;s.children[1].textContent=T('Which job?');try{document.activeElement.blur();}catch(e){}sheet.dim.hidden=s.hidden=false;s.scrollTop=0;P17.jobfind();};
const ORD_NJ='[The person tapped Another job… and chose ';
function ordJob(q,id){if(!q||q.who!=='ops'||q.state!=='open')return;const s=jobsAll().find(z=>z.id===id);if(!s)return;
  const jn=ordShortN(s.name),A=ordAll().filter(o=>o.r.site===s.id),n=A.length;
  for(let k=log.length-1;k>=0;k--)if(log[k].nojob)log.splice(k,1);pend=pend.filter(p=>p.indexOf(ORD_NJ)!==0);   // he tried a job with no order before: one such line, not a pile
  if(!n){log.splice(log.indexOf(q),1);log.push({who:'ai',nojob:true,text:T('I don’t see an order for **{job}** in the app. Pick another job, or tell me the items.').replace('{job}',jn)},q);
    pend.push(ORD_NJ+s.name+': that job has no order in the app. The buttons are still on the screen for another try.]');render(true);holdSoon();return;}
  q.state='done';q.pick='job';
  log.push({who:'ai',text:(n===1?T('**{job} has 1 order.** Is this the one?'):T('**{job} has {n} orders.** Which one do you mean?').replace('{n}',n)).replace('{job}',jn)},opsEntry('which',A.slice(0,4).map(ordBtn),q.said,q.for));
  pend.push(ORD_NJ+s.name+' (job_id '+s.id+'): the app is showing its '+(n===1?'order':Math.min(n,4)+' newest orders')+' as buttons with "Neither". Wait for their tap.]');render(true);holdSoon();}
function rbHtml(x,i){const o=x.state==='open',dis=o?'':' disabled',L=Array.isArray(x.L)?x.L:[],am=l=>l.q+' '+mcU(l.u),n=Math.max(0,...L.map(l=>am(l).length)),w=n>7?Math.min(n*8,120):n>6&&LG()==='es'?56:0;   // w: the names stay in one straight column when an amount is wide ("100 spool", "2 tramo")
  return '<div class="p17draft p17rb"><div class="p17dh"><span class="p17ci">'+IC.box+'</span><div><b>'+E(T('The order for {job}').replace('{job}',x.job||''))+'</b><div class="p17dsub">'+E([x.by,x.ts?jobDate(x.ts):'',ordN(L.length)].filter(Boolean).join(' · '))+'</div></div></div>'
    +L.map(l=>'<div class="p17grow"><b'+(w?' style="min-width:'+w+'px"':'')+'>'+E(am(l))+'</b><span>'+E(l.t)+'</span></div>').join('')
    +'<div class="p17dsub">'+E(T('Nothing is sent yet. This is only to check.'))+'</div>'
    +'<div class="p17dact"><button class="p17dno'+(x.state==='chg'?' p17gon':'')+'"'+dis+' onclick="P17.rbChg('+i+')">'+E(T('Change it'))+(x.state==='chg'?' ✓':'')+'</button><button class="p17dgo'+(x.state==='yes'?' p17gon':'')+'"'+dis+' onclick="P17.rbYes('+i+')">'+E(T('Yes, same'))+(x.state==='yes'?' ✓':'')+'</button></div></div>';}
function opsHtml(x,i){const o=x.state==='open',dis=o?'':' disabled',B=Array.isArray(x.B)?x.B:[],of=x.kind==='offer',cl=(k,c)=>{const v=((c||'')+(!o&&x.pick===k?' p17gon':'')).trim();return v?' class="'+v+'"':'';},ck=k=>!o&&x.pick===k?' ✓':'';
  return '<div class="p17gop">'+B.map((b,k)=>{const dt=b.ts?jobDate(b.ts):'';return '<button'+cl(k)+dis+' onclick="P17.op('+i+','+k+')">'+E((of?[b.job,dt]:[dt,b.by,ordN(b.n)]).filter(Boolean).join(' · '))+ck(k)+'<small>'+E((of?ordN(b.n)+': ':'')+(b.first||''))+'</small></button>';}).join('')
    +(of?'<button'+cl('job')+dis+' onclick="P17.opJob('+i+')">'+E(T('Another job…'))+ck('job')+'</button>':'')
    +'<button'+cl(-1,'p17got')+dis+' onclick="P17.opNo('+i+')">'+E(T(of?'No, I’ll say the items':'Neither'))+ck(-1)+'</button></div>';}
const mcU=u=>{try{return mcUnitL(u);}catch(e){return u;}};
P17._log=()=>log;

// ── the conversation (11/15 v2: looks and works like the Claude app — clean page, live status, real listening) ──
async function call(){const my=msgs,s=window.EX_sb?(await EX_sb.auth.getSession()).data.session:null;if(msgs!==my)throw {left:true};const C=window.EX_CFG||{};
  const r=await fetch(C.url.replace(/\/$/,'')+'/functions/v1/ask',{method:'POST',headers:{'Content-Type':'application/json',apikey:C.anonKey,...(s?{Authorization:'Bearer '+s.access_token}:{})},body:JSON.stringify({messages:msgs,lang:LG(),started:(msgs.length<=1||!call.t0)?(call.w=wordsText(),call.t0=Date.now()):call.t0,words:call.w||''})});  // 11/15: the conversation's start time keeps the AI's instructions identical for the whole talk (its saved thinking is tied to them)
  const j=await r.json().catch(()=>({}));aiOff=j.error==='off';if(!r.ok)throw {status:r.status,error:j.error||'',busy:!!j.busy,wait:+j.wait||0};return j;}
async function callRetry(){const my=msgs;for(let k=0;;k++){try{return await call();}catch(e){if(e&&e.busy&&k<3&&msgs===my){status=T('The AI is busy — trying again…');render(true);await new Promise(r=>setTimeout(r,Math.min(20,Math.max(4,e.wait||6*(k+1)))*1000));if(msgs===my)continue;}throw e;}}}
function errText(e){const k=e&&e.error;if(e&&e.status===429||k==='limit')return T("Today's limit for Ask is used up — try again tomorrow.");if(k==='off')return T('Ask is not switched on yet — the AI key is missing.');
  if(e&&(e.status===401||e.status===403))return T('Ask is for the owner, managers and office.');if(e&&e.busy)return T('The AI is very busy right now — wait a minute and ask again.');if(e&&e.status)return T('Something went wrong on the AI side — ask again.')+' ('+e.status+(e.error?': '+String(e.error).slice(0,80):'')+')';return T('Could not reach Ask — check the signal and try again.');}
// what it's doing right now, in plain words
const STEP={find_jobs:i=>T('Looking for')+' '+(i.query||'')+'…',open_job:()=>T('Opening the job…'),job_summary:()=>T('Reading the job…'),find_people:i=>T('Looking for')+' '+(i.query||'')+'…',
  create_task:()=>T('Preparing the task…'),set_schedule:()=>T('Preparing the schedule…'),open_tasks:()=>T('Checking open tasks…'),hours:()=>T('Adding up the hours…'),working_now:()=>T('Checking who is clocked in…'),schedule:()=>T('Checking the schedule…'),
  orr_status:()=>T('Checking O&R…'),find_material:i=>T('Looking for')+' '+(i.query||'')+'…',read_item_list:()=>T('Reading the item list…'),create_material_request:()=>T('Preparing the material request…'),change_material_request:()=>T('Preparing the change…'),hold_order:()=>T('Saving…'),find_orders:()=>T('Looking for the order…'),show_orders:()=>T('Reading the order…'),read_back_order:()=>T('Reading the order…'),copy_order:()=>T('Preparing the material request…'),material_status:()=>T('Checking material…'),add_job_note:()=>T('Adding the note…'),set_job_step:()=>T('Moving the job…'),day_summary:()=>T('Putting the day together…'),job_cost:()=>T('Adding up the job cost…'),open_screen:()=>T('Opening…')};
let status='';
// 12/24 practice run (P17.evalRun): what a tool answers when nothing may be saved, sent or opened
const DRY={hold_order:()=>({ok:true,dry_run:true}),show_orders:i=>ordShow(i||{},1),read_back_order:i=>ordBack(i||{},1),remember_word:i=>({ok:true,dry_run:true,phrase:MS.phrase(i.phrase)}),forget_word:()=>({ok:true,dry_run:true}),set_material_default:()=>({ok:true,dry_run:true}),add_job_note:()=>({ok:true,dry_run:true}),set_job_step:()=>({ok:true,dry_run:true}),
  open_job:()=>({ok:true,dry_run:true}),open_screen:()=>({ok:true,dry_run:true}),
  add_catalog_item:i=>{if(isLead()||!full())return TOOLS.add_catalog_item(i);const id='evalnew_'+(EV.news.length+1);EV.news.push({stock_id:id,name:String(i.name||''),cat:i.cat||'',unit:i.unit||''});return {ok:true,dry_run:true,stock_id:id,name:String(i.name||'')};}};
/* P17.evalRun(lines, opts) — the manager's real-AI test. For each text: a FRESH conversation as the person signed in, the text is the first message,
   the normal loop runs (real server), nothing is sent or saved and no question is answered. It stops at the first material card, or at the AI's
   question, or after 6 AI steps. Results: window.__eval[i] = {i,text,steps,tools:[{name,input}],card:[{stock_id,name,qty,unit,custom,unsure}],asked,error};
   progress: window.__evalAt = {i,n,done,stopped,reason}. opts: {from: index to start at (resume), gapMs: wait between conversations (1500), keep: true = add to __eval}. */
P17.evalRun=async(lines,opts)=>{opts=opts||{};if(busy||EV)return {error:'busy'};lines=(Array.isArray(lines)?lines:[lines]).map(x=>typeof x==='string'?x:(x&&(x.chat||x.text))||'');
  const gap=opts.gapMs==null?1500:+opts.gapMs,from=Math.max(0,+opts.from||0);if(!Array.isArray(window.__eval)||(!opts.keep&&!from))window.__eval=[];const R=window.__eval;
  const at=window.__evalAt={i:from,n:lines.length,done:false,stopped:false,reason:''};const keep=convNow();
  try{for(let i=from;i<lines.length;i++){at.i=i;msgs=[];log=[];pend=[];call.t0=0;EV={steps:0,tools:[],news:[],err:null};const text=String(lines[i]||'').trim();const rec={i,text,steps:0,tools:[],card:[],asked:'',error:''};
      if(text){try{await send(text);}catch(e){EV.err=EV.err||e;}
        rec.steps=EV.steps;rec.tools=EV.tools;const dr=log.filter(x=>x.who==='draft'&&x.kind==='mat').pop();
        if(dr)rec.card=dr.d.items.map(it=>{const nw=EV.news.find(z=>z.name===it.t);return Object.assign({stock_id:it.sid||(nw?nw.stock_id:''),name:it.t,qty:it.q,unit:it.u,custom:!it.sid&&!nw,unsure:!!it.unsure},nw?{new_item:true}:{},it.said?{said:it.said}:{});});
        const said=log.filter(x=>x.who==='ai').map(x=>x.text).join('\n');if(dr)rec.said=said;else rec.asked=said;if(dr)rec.job=dr.d.where;
        const e=EV.err;if(e)rec.error=(e.status?e.status+' ':'')+String(e.error||e.message||(e.status?'':'no connection')).slice(0,160)||'error';
        const limit=e&&(e.status===429||e.error==='limit'||e.busy||e.status===401||e.status===403||e.error==='off');
        R[i]=rec;if(limit){at.stopped=true;at.reason=rec.error;at.resume=i;break;}}
      else R[i]=rec;
      at.i=i+1;if(i<lines.length-1)await new Promise(r=>setTimeout(r,gap));}
  }finally{EV=null;convPut(keep);at.done=true;try{render();}catch(e){}}
  return at;};
// 12/25: one conversation = these four; the counter and the practice run park the person's own one and put it back untouched
const convNow=()=>({msgs,log,pend,t0:call.t0,w:call.w}),convPut=c=>{msgs=c.msgs;log=c.log;pend=c.pend;call.t0=c.t0;call.w=c.w;};
async function send(text,extra){text=String(text||'').trim();if(!text||busy)return;
  // 1/1: a read-back card or a list of orders is waiting: a plain "yes" is its own Yes (one tap, no AI) — never the Send of an older card
  const qi=EV?-1:ordOpen();if(qi>=0&&ORD_YES.test(text)){const q=log[qi];if(q.who==='rb'){log.push({who:'me',text});P17.rbYes(qi,1);heard=false;return;}
    if(q.kind==='offer'&&q.B.length===1){log.push({who:'me',text});P17.op(qi,0);heard=false;return;}}
  const od=EV||qi>=0?-1:openDraft();if(od>=0&&!(log[od].kind==='mat'&&noJob(log[od].d))&&/^\s*(yes|yeah|yep|send|send it|save|save it|ok|okay|go ahead|confirm|do it|guarda(lo)?|s[ií]|env[ií]a(lo)?|m[aá]ndalo|dale|listo)[\s.!,]*(please|por favor)?[\s.!]*$/i.test(text)){log.push({who:'me',text});P17.dsend(od);if(talk||heard)speak(T('Sent.'));heard=false;return;}
  if(!EV)ordClose();busy=true;try{speechSynthesis.cancel();}catch(e){}P17._spoken=log.length;
  const my=msgs,left=()=>msgs!==my;   // left the counter while the AI was answering: that answer goes nowhere
  const ctx=(!my.length&&CTR&&CTR.site?'[Ordering from the Material screen of one job: '+sname(CTR.site)+', job_id '+CTR.site+'. That is the job, do not ask which job.]\n':'')+(pend.length?pend.join('\n')+'\n':'')+text+(extra?'\n'+extra:'');pend=[];
  msgs.push({role:'user',content:ctx});log.push({who:'me',text});status=T('Thinking…');render(true);
  try{for(let round=0;round<(EV?6:8);round++){const j=await callRetry();if(left())return;const content=j.content||[];msgs.push({role:'assistant',content});if(EV)EV.steps++;
      // 12/24: blocks this phone does not know (a search the AI ran on the server, its results …) are kept exactly as they came, in order — they go back
      // with the conversation untouched and are never run as phone tools. 'pause_turn' = the server step is not finished: ask again.
      if(j.stop_reason==='pause_turn'&&!content.some(c=>c.type==='tool_use')){status=T('Working…');render(true);continue;}
      const said=content.filter(c=>c.type==='text').map(c=>c.text).join('\n').trim();const uses=content.filter(c=>c.type==='tool_use');
      if(said&&(!uses.length||j.stop_reason!=='tool_use'))log.push({who:'ai',text:said});else if(said)status=said.split('\n')[0].slice(0,90);
      if(!uses.length||j.stop_reason!=='tool_use')break;
      const results=[];for(const u of uses){status=(STEP[u.name]||(()=>T('Working…')))(u.input||{});render(true);let out;
        try{const ok=TOOLS[u.name]&&u.name[0]!=='_'&&(!isLead()||LEAD_TOOLS.has(u.name));const inp=Object.assign({},u.input||{});if(isLead()&&u.name==='open_tasks')inp.person_id=M().id;
          if(EV)EV.tools.push({name:u.name,input:inp});
          out=await (!ok?(u.name==='add_catalog_item'&&TOOLS[u.name]?TOOLS[u.name](inp):{error:'not allowed for this person'}):EV&&DRY[u.name]?DRY[u.name](inp):TOOLS[u.name](inp));}catch(e){out={error:String(e&&e.message||e).slice(0,200)};}
        if(left())return;
        if(out&&out._act){log.push({who:'act',text:out._act,undo:out._undo||null,kind:u.name});}const clean=Array.isArray(out)?out:Object.assign({},out);if(!Array.isArray(clean)){delete clean._act;delete clean._undo;}
        results.push({type:'tool_result',tool_use_id:u.id,content:JSON.stringify(clean).slice(0,u.name==='read_item_list'?400000:u.name==='read_back_order'?40000:12000)});}
      msgs.push({role:'user',content:results});status=T('Thinking…');render(true);
      if(EV&&log.some(x=>x.who==='draft'&&x.kind==='mat'))break;}   // practice run: stop at the card
  }catch(e){if(left())return;if(EV)EV.err=e;log.push({who:'err',text:errText(e)});if(msgs.length&&msgs[msgs.length-1].role==='user'&&typeof msgs[msgs.length-1].content==='string')msgs.pop();}
  // 12/30: the material card of this turn goes under the counter's line about it (as on the approved pictures), and remembers that line for the amount buttons
  if(!EV&&!left()){const c=log.findIndex(x=>x.fresh),x=log[c];if(x){delete x.fresh;let a=-1;for(let k=log.length-1;k>c;k--)if(log[k].who==='ai'){a=k;break;}
      if(a>=0&&x.state==='open'){x.msg=log[a];log.splice(c,1);log.push(x);}}
    ordLate();holdLast(1);}
  busy=false;status='';render(true);if(EV)return;holdSave();
  if(talk||heard){const said=log.slice(P17._spoken).filter(x=>x.who==='ai').map(x=>x.text).join('. ');if(said)speak(said);}heard=false;P17._spoken=log.length;}
// small, safe Markdown: **bold**, - bullets, 1. lists, line breaks
function md(t){const L=E(t).split('\n');let h='',ul=false,ol=false;const close=()=>{if(ul){h+='</ul>';ul=false;}if(ol){h+='</ol>';ol=false;}};
  const inl=x=>x.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<i>$2</i>');
  L.forEach(l=>{let m;if((m=/^\s*[-•*]\s+(.*)$/.exec(l))){if(!ul){close();h+='<ul>';ul=true;}h+='<li>'+inl(m[1])+'</li>';}
    else if((m=/^\s*\d+[.)]\s+(.*)$/.exec(l))){if(!ol){close();h+='<ol>';ol=true;}h+='<li>'+inl(m[1])+'</li>';}
    else{close();if(l.trim())h+='<p>'+inl(l)+'</p>';}});close();return h;}
const IC={spk:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>',
  mute:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
  copy:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  mic:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/></svg>',
  up:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  stop:'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
  x:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  edit:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  spark:'<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z"/><path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" opacity=".6"/></svg>',
  job:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-6h6v6"/></svg>',
  task:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  clock:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  cal:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  box:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  cost:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M17 6.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.8 5 3.5 5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3"/></svg>'};
const greet=()=>{const h=+new Date().toLocaleString('en-US',{hour:'numeric',hour12:false,timeZone:'America/New_York'});const n=((M()||{}).name||'').split(' ')[0];
  return (LG()==='es'?(h<12?'Buenos días':h<19?'Buenas tardes':'Buenas noches'):(h<12?'Good morning':h<18?'Good afternoon':'Good evening'))+(n?', '+n:'');};
const canCost=()=>{const m=M();return !!m&&(m.role==='owner'||(m.role==='office'&&m.title==='Payroll'));};
function item(x,i){
  if(x.who==='me')return '<div class="p17u"><div>'+E(x.text).replace(/\n/g,'<br>')+'</div></div>';
  if(x.who==='act'){const ic=x.kind==='create_task'?IC.task:x.kind==='create_material_request'||x.kind==='change_material_request'?IC.box:x.kind==='set_schedule'?IC.cal:IC.job;return '<div class="p17card"><span class="p17ci">'+ic+'</span><span class="p17ct">'+E(String(x.text).replace(/^[^\w¿¡]+/,''))+'</span>'+(x.undo?'<button class="p17lnk" onclick="P17.undo(\''+E(x.undo)+'\')">'+E(T('Undo'))+'</button>':'')+'</div>';}
  if(x.who==='draft')return draftHtml(x,i);
  if(x.who==='rb')return rbHtml(x,i);
  if(x.who==='ops')return opsHtml(x,i);
  if(x.who==='err')return '<div class="p17card p17bad"><span class="p17ct">'+E(x.text)+'</span></div>';
  return '<div class="p17a">'+(CTR?'<div class="p17who">'+E(T('Counter'))+'</div>':'')+md(x.text)+qaHtml(x)+'<div class="p17tools"><button onclick="P17.say('+i+')" aria-label="read it">'+IC.spk+'</button><button onclick="P17.copy('+i+')" aria-label="copy">'+IC.copy+'</button></div></div>';}
function render(scroll){const b=$('p17list');if(!b)return;
  if(!log.length){const sug=isLead()?[[IC.box,T('Order material'),T('I need  for ')],[IC.box,T('Where is my material?'),T('Did my material come for ')],[IC.job,T('Pull up a job'),T('Pull up ')],[IC.task,T('Add a note to a job'),T('Add a note to : ')]]
    :[[IC.job,T('Pull up a job'),T('Pull up ')],[IC.box,T('Order material'),T('I need  for ')],[IC.task,T('Make a task'),T('Make a task for ')],[IC.clock,T('How was today?'),T('Give me a summary of today')]].concat(canCost()?[[IC.cost,T('What did a job cost?'),T('What did  cost?')]]:[[IC.clock,T('Who is working now?'),T('Who is working now?')]]);
    b.innerHTML='<div class="p17home"><div class="p17mark">'+IC.spark+'</div><div class="p17hi">'+E(greet())+'</div><div class="p17sub">'+E(isLead()?T('Order material, check your jobs, add notes — just talk.'):T('Ask about jobs, hours, tasks and costs — or tell me what to do.'))+'</div>'
      +'<div class="p17sug">'+sug.map(s=>'<button onclick="P17.start(\''+E(s[2]).replace(/'/g,'&#39;')+'\')"><span>'+s[0]+'</span>'+E(s[1])+'</button>').join('')+'</div>'+(canDef()?'<button class="p17lnk p17deflnk" onclick="P17.defs()">⭐ '+E(T('Company defaults for material'))+'</button>':'')+'</div>';}
  else b.innerHTML='<div class="p17col">'+log.map(item).join('')+(busy?'<div class="p17st"><span class="p17spin"></span>'+E(status||T('Thinking…'))+'</div>':CTR&&ctrSent()?'<button class="p17back" onclick="P17.close()">'+E(T('Back to Material'))+'</button>':'')+'</div>';
  const sb=$('p17send');if(sb)sb.disabled=busy;if(scroll)b.scrollTop=b.scrollHeight;}
P17.start=t=>{const i=$('p17in');i.value=t;i.focus();try{i.setSelectionRange(t.indexOf('  ')>=0?t.indexOf('  ')+1:t.length,t.indexOf('  ')>=0?t.indexOf('  ')+1:t.length);}catch(e){}grow();};
P17.copy=i=>{const x=log[i];if(!x)return;try{navigator.clipboard.writeText(x.text);toast('✓ '+T('Copied'),'green');}catch(e){}};
P17.ex=el=>{const i=$('p17in');i.value=el.textContent;i.focus();};
P17.undo=id=>{id=String(id||'');const L=log.find(x=>x.undo===id);const done=t=>{if(L){L.undo=null;L.text='↩ '+t;}pend.push('[The person tapped Undo: '+t+']');render();};
  if(id.startsWith('@m:')){const r=(D.mats||[]).find(x=>x.id===id.slice(3));if(!r)return;if(r.status!=='open'||r.st&&r.st!=='requested'){toast(T('Menachem already started on it — tell him directly.'));return;}
    D.mats=D.mats.filter(x=>x.id!==r.id);try{pushTo(D.emps.filter(e=>matNotify(e)&&e.id!==M().id).map(e=>e.id),()=>'❌ '+t('Material request cancelled')+' — '+nameOf(M().id)+' @ '+(r.site?siteName(r.site):r.addr),'mat',{});}catch(e){}
    save();try{renderMat();}catch(e){}done(T('Material request cancelled'));return;}
  if(id.startsWith('@x:')){undoChg(id,done);return;}
  if(id.startsWith('@d:')){const [,ph,prev]=id.split(':');setDef(ph,prev||'');done(T('Default put back'));return;}
  if(id.startsWith('@c:')&&SCHED_UNDO[id]&&SCHED_UNDO[id]._rev){const pv=SCHED_UNDO[id].prev;delete SCHED_UNDO[id];putBack(pv);done(T('Schedule put back'));return;}
  if(id.startsWith('@c:')){const pv=SCHED_UNDO[id];if(pv){Object.keys(pv).forEach(k=>{if(pv[k]==null)delete D.sched[k];else D.sched[k]=pv[k];});save();try{renderSched();}catch(e){}}done(T('Schedule put back'));return;}
  if(id.startsWith('@n:')){D.keep=(D.keep||[]).filter(x=>x.id!==id.slice(3));save();done(T('Note removed'));return;}
  if(id.startsWith('@s:')){const [,sid,was]=id.split(':');const s=(D.sites||[]).find(x=>x.id===sid);if(s){s.stage=was||s.stage;s.stageAt=Date.now();try{sortSites();}catch(e){}save();}done(T('Job step put back'));return;}
  try{P14.cancel(id);}catch(e){}if(L)L.undo=null;render();};
const grow=()=>{const i=$('p17in');if(!i)return;i.style.height='auto';i.style.height=Math.min(160,i.scrollHeight)+'px';const s=$('p17send');if(s)s.classList.toggle('on',!!i.value.trim()||rec.on);};
P17.go=()=>{if(rec.on){P17.mic();return;}const i=$('p17in');const v=i.value;i.value='';grow();send(v);};
P17._run=async t=>{await send(t);};   // used by the practice set
P17.clear=()=>{if(busy)return;P17.jobx();if(CTR){holdLeave();CTR.hid='';CTR.t=Date.now();}msgs=[];log=CTR?[hello()]:[];pend=[];render();};
// ── 12/25: the counter — a second door to this same assistant, on the Material screen (Baruch, ideas 21 + 22). Owner, managers and office who may ask for
//    material; not the crews. It is a conversation of its own: the person's normal chat is parked in CTR.keep and comes back when they leave. ──
P17.canCounter=()=>{const m=M();try{return allowed()&&!!window.EX_REAL&&!!(window.EX_CFG||{}).ai&&!aiOff&&canRequestMat(m);}catch(e){return false;}};
// the two buttons at the top of the Material screen ('' = not for this person). pick = what the old "new request" button runs; n = items already waiting on their list
P17.door=(pick,n)=>!P17.canCounter()?'':'<div class="ctrd"><button class="ctrgo" onclick="P17.counter()"><span class="ctrmic">'+IC.mic+'</span><span class="ctrtx"><b>'+E(T('Tell the counter what you need'))+'</b><small>'+E(T('Talk or type, like at the supply house'))+'</small></span></button>'
  +'<button class="ctrpick" onclick="'+pick+'"><span class="ctrtx">'+E(T('Pick the items myself'))+'</span>'+(n?'<span class="ctrn">'+n+'</span>':'')+'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button>'+holdBoxes()+'</div>';
P17.doorCss='.ctrd{position:relative;display:flex;flex-direction:column;gap:10px;margin:14px 0}.ctrd+.p11acts:empty{display:none}.ctrd button{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;margin:0;font-family:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}'
  +'.ctrd .ctrgo{background:var(--p11btn);color:var(--p11btnInk);border:0;border-radius:18px;padding:16px}.ctrd .ctrmic{width:46px;height:46px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;background:var(--p11btnInk);color:var(--p11btn)}'
  +'.ctrd .ctrtx{flex:1;min-width:0}.ctrd b{display:block;font-size:17px;font-weight:700;line-height:1.25}.ctrd small{display:block;font-size:13.5px;font-weight:400;line-height:1.3;margin-top:3px;opacity:.75}'
  +'.ctrd .ctrpick{background:var(--p11card);color:var(--p11ink);border:1px solid var(--p11line);border-radius:16px;padding:14px 16px;font-size:15px;font-weight:600;line-height:1.3}.ctrd .ctrpick svg{flex:none;color:var(--p11mut)}'
  +'.ctrd .p17hold{border:1.5px solid #d99a00;background:rgba(240,180,0,.14);border-radius:16px;padding:13px 14px;margin-top:4px;min-width:0}.ctrd .p17hold:last-child{margin-bottom:2px}.ctrd .p17hcap{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;letter-spacing:.03em;line-height:normal;text-transform:uppercase;color:var(--p17hcap,#9a6b00)}.ctrd .p17hcap i{flex:none;width:9px;height:9px;border-radius:50%;background:#d99a00}'
  +'.ctrd .p17hjob{font-size:16.5px;font-weight:700;line-height:normal;margin:6px 0 2px;color:var(--p11ink);overflow-wrap:anywhere}.ctrd .p17hit,.ctrd .p17hst{font-size:14px;font-weight:400;line-height:1.4;color:var(--p11mut);overflow-wrap:anywhere}.ctrd .p17hit{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}'
  +'.ctrd .p17hact{display:flex;gap:9px;margin-top:11px}.ctrd .p17hact button{display:block;width:auto;min-width:0;min-height:45px;box-sizing:border-box;margin:0;font-family:inherit;font-size:15.5px;line-height:normal;text-align:center;white-space:nowrap;border-radius:12px;cursor:pointer}.ctrd .p17hact .p17hgo{flex:1;font-weight:700;padding:12px;border:0;background:var(--p11btn);color:var(--p11btnInk)}'
  +'.ctrd .p17hact .p17hno{flex:none;font-weight:600;padding:12px 16px;border:1px solid var(--p11line);background:transparent;color:var(--p11ink)}.ctrd .p17hact .p17hno.on{font-size:14px;padding:12px;border-color:var(--p11redInk);color:var(--p11redInk)}:root{--p17hcap:#9a6b00}html[data-theme=dark]{--p17hcap:#f5c26b}'
  +'.ctrd .ctrn{flex:none;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:11px;display:inline-flex;align-items:center;justify-content:center;background:var(--p11red);color:#fff;font-size:12.5px}';
const hello=()=>({who:'ai',text:CTR.site?T('What do you need for {job}?').replace('{job}',sname(CTR.site)):T('Hi {name}. What do you need?').replace('{name}',((M()||{}).name||'').split(' ')[0])});
const ctrSent=()=>log.some(x=>x.kind==='create_material_request'&&x.state==='sent');
// ── 1/1: an order that was not sent stays ("on hold"). 12/31 Shauly built a card for 38 Powder Horn, said "leave it on hold" and left the counter: the card
//    was thrown away, and he had to say it all again. Now an open material card of a COUNTER conversation (never the assistant's own, never the practice run)
//    is kept in D.ctrhold — a normal synced collection like D.aiwords, one record per unsent order:
//    {id:'h_<emp>_<ts>', who, ts: started, upd: last save, site: job id or '', conv:{msgs,log,pend}, sum:{job, lines:[{q,u,t}]}}.
//    The server shows a record only to its `who`; the phone shows it only to him too. It is NOT a request: nobody else sees it, nothing counts it.
//    It is saved after every answer and every change on the card and when he leaves, and it is deleted when the card is sent, cancelled or empty. ──
const holdAll=()=>{const A=D.ctrhold;if(!A||typeof A!=='object')return [];return (Array.isArray(A)?A:Object.keys(A).map(k=>A[k])).filter(r=>r&&/^[\w-]+$/.test(String(r.id))&&r.who&&r.conv&&typeof r.conv==='object');};
const holdMine=()=>{const m=M();return m?holdAll().filter(r=>r.who===m.id).sort((a,b)=>(b.ts||0)-(a.ts||0)):[];};
const holdCard=()=>{for(let i=log.length-1;i>=0;i--){const x=log[i];if(x.who==='draft'&&x.kind==='mat'&&x.state==='open')return x;}return null;};
const matPaint=()=>{try{renderMat();}catch(e){}};
const HOLD_KEEP=2000,HOLD_MAX=60,HOLD_BACK='[The person came back to this unsent order.';
// what is kept of the conversation: the same messages, but a long tool answer (the whole item list can be 400,000 letters) is not carried along — the AI
// reads the list again when it needs it. Never ends on a step the AI did not get an answer to, and a very long talk keeps its last 60 messages.
function holdConv(){let ms=msgs.map(m=>!Array.isArray(m.content)?m:Object.assign({},m,{content:m.content.map(c=>c&&c.type==='tool_result'&&typeof c.content==='string'&&c.content.length>HOLD_KEEP?Object.assign({},c,{content:'{"note":"this older answer was not kept — call the tool again if you need it"}'}):c)}));
  while(ms.length){const l=ms[ms.length-1];if(l.role==='assistant'&&Array.isArray(l.content)&&l.content.some(c=>c&&c.type==='tool_use'))ms=ms.slice(0,-1);else break;}
  if(ms.length>HOLD_MAX){let k=ms.length-HOLD_MAX;while(k<ms.length&&!(ms[k].role==='user'&&typeof ms[k].content==='string'))k++;if(k<ms.length)ms=ms.slice(k);}
  const lg=log.map(x=>{const o=Object.assign({},x);delete o.fresh;delete o.saving;delete o.mv;if(o.msg){const k=log.indexOf(o.msg);if(k>=0)o.mi=k;}delete o.msg;return o;});
  const c=JSON.parse(JSON.stringify({msgs:ms,log:lg,pend}));c.log.forEach(x=>{if(x.d&&Array.isArray(x.d.items))x.d.items.forEach(it=>{delete it.ed;});});return c;}
function holdPut(r){if(!D.ctrhold||typeof D.ctrhold!=='object')D.ctrhold={};const A=D.ctrhold;if(Array.isArray(A)){const i=A.findIndex(z=>z&&z.id===r.id);if(i>=0)A[i]=r;else A.push(r);}else A[r.id]=r;}
function holdDrop(id){const A=D.ctrhold;if(!id||!A||typeof A!=='object')return false;let had=false;
  if(Array.isArray(A)){const i=A.findIndex(z=>z&&z.id===id);if(i>=0){A.splice(i,1);had=true;}}else if(A[id]){delete A[id];had=true;}
  if(had){save();matPaint();}return had;}
let holdT=null;
const holdSig=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((a,q)=>{a[q]=v[q];return a;},{}):v);   // the same whatever order the server gives the fields back in
// save now. Returns the record when this conversation has an unsent card, null when it has none (then nothing of it is kept).
function holdSave(){clearTimeout(holdT);holdT=null;if(!CTR||EV)return null;const m=M(),x=holdCard();if(!m)return null;
  if(!x||!x.d.items.length){holdGone();return null;}
  const fresh=!CTR.hid;if(fresh)CTR.hid='h_'+m.id+'_'+CTR.t;const old=holdAll().find(r=>r.id===CTR.hid),d=x.d;
  const r={id:CTR.hid,who:m.id,ts:CTR.t,upd:Date.now(),site:d.job_id||'',conv:holdConv(),sum:{job:noJob(d)?'':String(d.where||''),lines:d.items.map(it=>({q:String(it.q),u:it.u||'pc',t:String(it.t)}))}};
  if(old&&old.who===r.who&&old.site===r.site&&holdSig(old.conv)===holdSig(r.conv)&&holdSig(old.sum)===holdSig(r.sum))return old;   // nothing changed: nothing is sent again
  holdPut(r);save();if(fresh||!old)matPaint();return r;}
const holdSoon=()=>{clearTimeout(holdT);holdT=setTimeout(holdSave,400);};
// the card was changed by the person: the yellow "Saved" line goes away (it comes back when they say "hold it" again), and the change is saved
function holdTouch(x,drawn){if(!CTR||EV||!x||x.kind!=='mat'||x.state!=='open')return;if(x.hold){delete x.hold;if(!drawn){const e=document.querySelector('#p17list .p17holdl');if(e)e.remove();}}holdSoon();}
// sent or cancelled: nothing is left behind, here and on his other devices
function holdGone(){if(!CTR||!CTR.hid)return;const id=CTR.hid;CTR.hid='';CTR.t=Date.now();holdDrop(id);}   // what he orders next in this talk is a new order, started now
// he leaves the counter (X, another screen, a new chat): saved, and he is told where it is
function holdLeave(){const r=holdSave();if(r){matPaint();try{toast(T('Saved. It is on the Material page, not sent yet.'));}catch(e){}}return r;}
// the AI's tool: "leave it on hold", "not yet", "I'll tell you if I need more"
function holdMark(){const x=holdCard();if(!x||!x.d.items.length)return {ok:false,error:'there is no open material card to hold'};
  if(!CTR||EV)return {ok:true,saved:false,not_sent:true,next:'The card stays on this screen and nothing is sent until they tap Send — say just that in one short line. Do not say it is saved for later.'};
  x.hold=x.mv=true;return {ok:true,saved:true,not_sent:true,next:'Say the one line of M20. Do not call create_material_request again for it, and do not say it was sent.'};}
// the held card sits at the end of the talk, under the counter's line about it (as on the approved picture) — its amount buttons stay with their own line
function holdLast(said){const x=holdCard();if(!x||(said&&!x.mv))return;delete x.mv;const c=log.indexOf(x);if(c<log.length-1){log.splice(c,1);log.push(x);}}
const HOLDL=()=>'<div class="p17holdl"><i></i><span><b>'+E(T('Saved, not sent yet.'))+'</b> '+E(T('It stays here until you tap Send or Cancel.'))+'</span></div>';
// the job of an unsent order as the Material page names jobs (the part before the first comma); '' = no job yet, or a job that is gone
const holdJobOk=id=>!!id&&jobsAll().some(s=>s.id===id&&s.stage!=='lost');
const holdJob=r=>{const j=r.site?(holdJobOk(r.site)?sname(r.site):''):String((r.sum||{}).job||'');return String(j||'').split(',')[0].trim();};
let holdArm={id:'',at:0,tm:null};
const isMatMan=m=>!!m&&(m.id==='o2'||/menachem/i.test(m.name||''));
// the yellow boxes on the Material page, under the two buttons of the door: one per unsent order of THIS person, newest first
function holdBoxes(){let L=[];try{L=holdMine();}catch(e){}if(!L.length)return '';const m=M(),today=dk(Date.now());
  return L.map(r=>{const S=r.sum||{},ln=Array.isArray(S.lines)?S.lines:[],job=holdJob(r),id=E(r.id),arm=holdArm.id===r.id&&Date.now()<holdArm.at+4000;
    const its=ln.slice(0,3).map(l=>l.q+' '+l.t).join(', ')+(ln.length>3?', '+T('+{n} more').replace('{n}',ln.length-3):'');
    const tm=hm(r.ts).replace(/\.$/,''),st=(dk(r.ts)===today?T('Started today {time}.').replace('{time}',tm):T('Started {date}, {time}.').replace('{date}',jobDate(r.ts)).replace('{time}',tm))+(isMatMan(m)?'':' '+T('Menachem has not got it.'));
    return '<div class="p17hold"><div class="p17hcap"><i></i>'+E(T('Not sent yet'))+'</div><div class="p17hjob">'+E(job||T('No job yet'))+'</div><div class="p17hit">'+E(its)+'</div><div class="p17hst">'+E(st)+'</div>'
      +'<div class="p17hact"><button class="p17hgo" onclick="P17.hold(\''+id+'\')">'+E(T('Continue'))+'</button><button class="p17hno'+(arm?' on':'')+'" onclick="P17.holdNo(\''+id+'\',this)">'+E(T(arm?'Tap again to cancel':'Cancel it'))+'</button></div></div>';}).join('');}
// "Cancel it": no new screen — the button asks for a second tap for 4 seconds
P17.holdNo=(id,b)=>{const m=M(),r=holdAll().find(z=>z.id===id);if(!m||!r||r.who!==m.id)return;const now=Date.now();
  if(holdArm.id===id&&now<holdArm.at+4000){if(now<holdArm.at+300)return;clearTimeout(holdArm.tm);holdArm={id:'',at:0,tm:null};holdDrop(id);try{toast(T('Cancelled.'));}catch(e){}return;}
  clearTimeout(holdArm.tm);const off=()=>{holdArm={id:'',at:0,tm:null};matPaint();};holdArm={id,at:now,tm:setTimeout(off,4000)};
  try{const root=b&&b.getRootNode?b.getRootNode():document;root.querySelectorAll('.p17hno.on').forEach(z=>{z.classList.remove('on');z.textContent=T('Cancel it');});b.classList.add('on');b.textContent=T('Tap again to cancel');}catch(e){matPaint();}};
// "Continue": the counter opens with that conversation exactly as it was, plus one line from the app, and the AI is told with the next message
P17.hold=id=>{const m=M(),r=holdAll().find(z=>z.id===id);if(!m||!r||r.who!==m.id||!P17.canCounter())return;if(busy||EV){toast(T('The assistant is still answering — try again in a moment.'));return;}
  if(CTR)leaveCounter();build();let c;try{c=JSON.parse(JSON.stringify(r.conv));}catch(e){c={};}const L=Array.isArray(c.log)?c.log.filter(x=>x&&typeof x==='object'):[];
  L.forEach(x=>{if(x.mi!=null){x.msg=L[x.mi]||null;delete x.mi;}if(x.undo&&/^@[xc]:/.test(x.undo))x.undo=null;});   // an Undo that only this phone's memory knew is gone after a restart
  const i=$('p17in');CTR={site:'',keep:convNow(),typed:i.value,hid:r.id,t:r.ts};i.value='';convPut({msgs:Array.isArray(c.msgs)?c.msgs:[],log:L,pend:Array.isArray(c.pend)?c.pend.filter(p=>typeof p==='string'):[],t0:0});
  const x=holdCard();if(!x||!Array.isArray(x.d.items)||!x.d.items.length){const k=CTR.keep,ty=CTR.typed;CTR=null;convPut(k);i.value=ty;holdDrop(r.id);P17.counter();return;}   // a record without its card: nothing to continue
  const d=x.d;let lost=false;if(d.job_id&&!holdJobOk(d.job_id)){d.job_id='';d.address='';d.where='';lost=true;pend=pend.filter(p=>p.indexOf('[The person chose the job on the card: ')!==0);}   // the job is gone since: the card asks for it again
  holdLast();for(let k=log.length-1;k>=0;k--)if(log[k].who==='ai'){if(log[k].wb)log.splice(k,1);break;}   // he left and came back again: one welcome line, not a pile
  const job=noJob(d)?'':String(d.where||'').split(',')[0].trim(),tm=whenTxt2(r.ts);
  log.splice(log.indexOf(x),0,{who:'ai',wb:true,text:(job?T('**Welcome back.** Your order for {job} from {time} is still here, not sent. What else do you need?').replace('{job}',job):T('**Welcome back.** Your order from {time} is still here, not sent. What else do you need?')).replace('{time}',tm)});
  pend=pend.filter(p=>p.indexOf(HOLD_BACK)!==0);pend.push(HOLD_BACK+' The card still holds: '+d.items.map(it=>it.q+' '+(it.u||'pc')+' '+it.t).join('; ')+'; job: '+(noJob(d)?'none'+(lost?' (the job they chose before is no longer in the app — the card asks for it again)':''):d.where)+'. Keep adding to the SAME card.]');
  P17._spoken=log.length;screen();};
// the phone is put away or the app is closed while the counter is open: what is typed in a box of the card is taken, and the order is saved
function holdBg(){try{if(!CTR||EV)return;const a=document.activeElement;if(a&&a.tagName==='INPUT'&&a.closest&&a.closest('#p17list .p17drow'))a.dispatchEvent(new Event('change',{bubbles:true}));holdSave();}catch(e){}}
try{document.addEventListener('visibilitychange',()=>{if(document.hidden)holdBg();});window.addEventListener('pagehide',holdBg);}catch(e){}
P17._hold=()=>({all:holdAll(),mine:holdMine(),id:CTR?CTR.hid:null});
P17.counter=site=>{if(!P17.canCounter()||CTR)return;if(busy||EV){toast(T('The assistant is still answering — try again in a moment.'));return;}
  build();const i=$('p17in');CTR={site:site&&jobsAll().some(s=>s.id===site)?site:'',keep:convNow(),typed:i.value,hid:'',t:Date.now()};i.value='';convPut({msgs:[],log:[hello()],pend:[],t0:0});P17._spoken=log.length;screen();};
function leaveCounter(){P17.jobx();if(!CTR)return;if(rec.on)stopRec(false);holdLeave();const c=CTR;CTR=null;convPut(c.keep);busy=heard=false;status='';P17._spoken=log.length;const i=$('p17in');if(i)i.value=c.typed;}
P17.open=()=>{if(!allowed())return;leaveCounter();screen();};
function screen(){build();paintSpk();try{$('p17ttl').textContent=CTR?T('Order material'):LG()==='es'?'Asistente Electrix':'Electrix Assistant';$('p17lis').lastChild.textContent=T('Listening… talk as long as you want, then tap ■');}catch(e){}try{$('p17in').placeholder=T(CTR?'Say or type what you need…':'Ask anything, or tell me what to do…');grow();}catch(e){}$('p17').classList.remove('hid');render(true);setTimeout(()=>{try{$('p17in').focus();}catch(e){}},150);}
P17.close=()=>{try{speechSynthesis.cancel();}catch(e){}if(rec.on)stopRec(false);const c=!!CTR,sent=c&&ctrSent();closeAsk();if(!c)return;
  try{if(!$('pg-mat').classList.contains('on'))goTab('mat');if(sent){P11.tab('open');P31.homeq(0);}renderMat();}catch(e){}};   // back on the Material screen, on the list that has the new request

// 🎤 listening that keeps going: it does not stop when you pause — it stops when you tap ■ (or after 40 s of silence).
// Phones end a listening session by themselves after a pause; it is restarted at once and the words are kept.
const rec={on:false,r:null,done:'',live:'',last:0,base:'',alts:[]};
function recUI(){const c=$('p17comp');if(c)c.classList.toggle('rec',rec.on);const m=$('p17mic');if(m)m.innerHTML=rec.on?IC.stop:IC.mic;const l=$('p17lis');if(l)l.hidden=!rec.on;grow();}
function stopRec(sendIt){rec.on=false;try{rec.r&&rec.r.stop();}catch(e){}rec.r=null;recUI();const i=$('p17in');if(sendIt&&i&&i.value.trim()){heard=true;const v=i.value;i.value='';grow();const al=[...new Set(rec.alts)].slice(0,6);send(v,al.length?'(Spoken. The phone also heard parts of it as: "'+al.join('", "')+'")':'(Spoken — words may be misheard.)');}}
function startOne(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;const r=new SR();rec.r=r;r.lang=LG()==='es'?'es-US':'en-US';r.interimResults=true;r.continuous=true;r.maxAlternatives=4;
  r.onresult=e=>{let fin='',tmp='';for(let k=e.resultIndex;k<e.results.length;k++){const x=e.results[k];if(x.isFinal){fin+=x[0].transcript;for(let a=1;a<x.length;a++)if(x[a]&&x[a].transcript&&x[a].transcript.trim()!==x[0].transcript.trim())rec.alts.push(x[a].transcript.trim());}else tmp+=x[0].transcript;}
    if(fin)rec.done=(rec.done+' '+fin).replace(/\s+/g,' ').trim();rec.live=tmp;rec.last=Date.now();const i=$('p17in');i.value=(rec.base+' '+rec.done+' '+rec.live).replace(/\s+/g,' ').trim();grow();};
  r.onerror=ev=>{if(ev&&(ev.error==='not-allowed'||ev.error==='service-not-allowed')){toast(T('Allow the microphone for this app in the phone settings.'));stopRec(false);}};
  r.onend=()=>{if(!rec.on)return;if(Date.now()-rec.last>40000){stopRec(false);return;}setTimeout(()=>{if(rec.on)try{startOne();}catch(e){stopRec(false);}},120);};
  try{r.start();}catch(e){}}
P17.mic=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast(T("Voice doesn't work on this phone — use the microphone on the keyboard."));try{$('p17in').focus();}catch(e){}return;}
  if(rec.on){stopRec(true);return;}try{speechSynthesis.cancel();}catch(e){}const i=$('p17in');rec.on=true;rec.done='';rec.live='';rec.alts=[];rec.base=i.value.trim();rec.last=Date.now();recUI();startOne();};
// 🔊 reads the answers out loud (the phone's own voice — free, no AI). On/off is remembered; asking with 🎤 always answers out loud.
let talk=false,heard=false;try{talk=localStorage.getItem('p17talk')==='1';}catch(e){}
const cleanSay=s=>String(s||'').replace(/\*\*/g,'').replace(/^[-•]\s*/gm,'').replace(/[✨📂✅↗⚠]/g,'').replace(/(\d),(\d{3})/g,'$1$2').replace(/\$(\d+(?:\.\d+)?)/g,'$1 dollars');
function speak(text){try{const ss=window.speechSynthesis;if(!ss)return;ss.cancel();const t=cleanSay(text);if(!t.trim())return;
  const es=/[ñáéíóú¿¡]/i.test(t)||/\b(el|la|los|las|para|con|que|está|horas)\b/i.test(t)&&!/\b(the|and|with|hours)\b/i.test(t);
  const lang=es?'es-US':'en-US';const vs=ss.getVoices();const v=vs.find(v=>v.lang===lang&&/natural|enhanced|premium|samantha|google|neural/i.test(v.name))||vs.find(v=>v.lang===lang)||vs.find(v=>v.lang&&v.lang.slice(0,2)===lang.slice(0,2));
  (t.match(/[^.!?\n]{1,220}[.!?]?/g)||[t]).filter(x=>x.trim().replace(/[.,!? ]/g,'')).forEach(x=>{const u=new SpeechSynthesisUtterance(x.trim());u.lang=lang;u.rate=1.02;if(v)u.voice=v;ss.speak(u);});}catch(e){}}
P17.say=i=>{const x=log[i];if(x)speak(x.text);};
function paintSpk(){const b=$('p17spk');if(b){b.innerHTML=talk?IC.spk:IC.mute;b.classList.toggle('on',talk);b.setAttribute('aria-pressed',talk?'true':'false');}}
P17.talk=()=>{talk=!talk;try{localStorage.setItem('p17talk',talk?'1':'0');}catch(e){}if(!talk)try{speechSynthesis.cancel();}catch(e){}paintSpk();toast(talk?T('Answers will be read out loud'):T('Answers will not be read out loud'));};
P17._spoken=0;
P17.tools=TOOLS;P17._score=score;P17._ms=MS;P17._find=matFind;P17._dup=matDup;P17._words=wordsOf;P17._msgs=()=>msgs;

function build(){if($('p17'))return;const o=document.createElement('div');o.id='p17';o.className='hid';
  o.innerHTML='<div class="p17top"><button class="p17ib" onclick="P17.close()" aria-label="close">'+IC.x+'</button><div class="p17ttl" id="p17ttl"></div>'
    +'<button class="p17ib" id="p17spk" onclick="P17.talk()" aria-label="read answers out loud"></button><button class="p17ib" onclick="P17.clear()" aria-label="new chat">'+IC.edit+'</button></div>'
    +'<div id="p17list"></div>'
    +'<div class="p17foot"><div class="p17comp" id="p17comp"><div class="p17lis" id="p17lis" hidden><span class="p17dot"></span>'+E(T('Listening… talk as long as you want, then tap ■'))+'</div>'
    +'<textarea id="p17in" data-nomic="1" rows="1" oninput="P17._g()" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();P17.go();}"></textarea>'
    +'<div class="p17bar"><button class="p17ib p17mic" id="p17mic" onclick="P17.mic()" aria-label="talk">'+IC.mic+'</button><span style="flex:1"></span><button class="p17send" id="p17send" onclick="P17.go()" aria-label="send">'+IC.up+'</button></div></div></div>';
  document.body.appendChild(o);
  o.addEventListener('input',e=>{const n=e.target;if(!CTR||!n||!n.matches||!n.matches('#p17list .p17draft>input.p17dnote'))return;const x=holdCard();if(x){x.d.note=n.value;holdTouch(x);}});}
P17._g=()=>grow();
const css=document.createElement('style');css.textContent=
 '#p17{--a-bg:#faf9f7;--a-ink:#1f1e1c;--a-mute:#77746d;--a-line:#e7e4dd;--a-user:#efece6;--a-card:#fff;--a-acc:var(--blue-mid,#d93a2b);position:fixed;inset:0;z-index:260;background:var(--a-bg);color:var(--a-ink);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top)}'
+'html[data-theme=dark] #p17{--a-bg:#1f1e1d;--a-ink:#eceae5;--a-mute:#9c9890;--a-line:#363431;--a-user:#2e2c2a;--a-card:#272624}#p17.hid{display:none}'
+'.p17top{display:flex;align-items:center;gap:4px;padding:8px 8px}.p17ttl{flex:1;text-align:center;font-weight:600;font-size:15.5px;letter-spacing:.1px}'
+'.p17ib{width:40px;height:40px;border:0;border-radius:10px;background:transparent;color:var(--a-ink);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}.p17ib:active{background:var(--a-user)}.p17ib.on{color:var(--a-acc)}'
+'#p17list{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}.p17col{max-width:720px;margin:0 auto;padding:14px 18px 24px;display:flex;flex-direction:column;gap:18px}'
+'.p17u{display:flex;justify-content:flex-end}.p17u>div{background:var(--a-user);padding:10px 15px;border-radius:20px;max-width:85%;font-size:16px;line-height:1.45;white-space:normal;word-wrap:break-word}'
+'.p17a{font-size:16.5px;line-height:1.62}.p17a p{margin:0 0 10px}.p17a ul,.p17a ol{margin:0 0 10px;padding-left:22px}.p17a li{margin:3px 0}.p17a b{font-weight:650}'
+'.p17tools{display:flex;gap:2px;margin-top:-2px;opacity:.75}.p17tools button{border:0;background:transparent;color:var(--a-mute);width:34px;height:30px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center}.p17tools button:active{background:var(--a-user)}'
+'.p17draft{background:var(--a-card);border:1px solid var(--a-line);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px;font-size:14.5px}.p17dh{display:flex;gap:10px;align-items:center}.p17dsub{color:var(--a-mute);font-size:13px;font-weight:400}.p17drow{display:flex;align-items:center;gap:8px;border-top:1px solid var(--a-line);padding-top:8px}.p17drow input{width:64px;font:inherit;font-weight:600;text-align:center;padding:7px 4px;border:1px solid var(--a-line);border-radius:9px;background:var(--a-bg);color:var(--a-ink)}.p17du{color:var(--a-mute);font-size:13px;min-width:28px}.p17dn{flex:1;min-width:0}.p17drow button{background:none;border:0;color:var(--a-mute);padding:4px;display:inline-flex}.p17dsel{display:flex;gap:8px;flex-wrap:wrap}.p17dsel select,.p17dnote,.p17dtxt{font:inherit;font-size:14px;padding:8px 10px;border:1px solid var(--a-line);border-radius:10px;background:var(--a-bg);color:var(--a-ink);box-sizing:border-box}.p17dsel select{flex:1}.p17dnote,.p17dtxt{width:100%}.p17dtxt{resize:vertical}.p17dact{display:flex;gap:8px;justify-content:flex-end;margin-top:2px}.p17dact button{font:inherit;font-weight:600;border-radius:11px;padding:10px 18px;border:1px solid var(--a-line);background:var(--a-bg);color:var(--a-ink)}.p17dact .p17dgo{background:var(--a-acc);border-color:var(--a-acc);color:#fff;min-width:96px}.p17srow{border-top:1px solid var(--a-line);padding-top:8px;display:flex;flex-direction:column;gap:6px}.p17srow>div{overflow-wrap:anywhere}.p17swhen b{font-weight:600}.p17dgo:disabled{opacity:.6}.p17srow input{font:inherit;font-size:14px;padding:7px 9px;border:1px solid var(--a-line);border-radius:10px;background:var(--a-bg);color:var(--a-ink);flex:1}.p17off{opacity:.6}.p17defh{display:flex;align-items:center;gap:10px}.p17sec{font-size:13px;color:var(--a-mute);font-weight:600;margin-top:6px}.p17deflnk{display:block;margin:18px auto 0}.p17dpick{display:block;width:100%;text-align:left;font:inherit;font-size:14px;padding:9px 10px;border:0;border-top:1px solid var(--a-line);background:none;color:var(--a-ink)}.p17tag{display:inline-block;font-style:normal;font-size:11.5px;font-weight:600;line-height:1.5;padding:0 7px;border-radius:7px;background:var(--a-user);color:var(--a-mute);white-space:nowrap}.p17tagw{background:#fdecc8;color:#7a4b00}html[data-theme=dark] .p17tagw{background:#4a3a14;color:#f3d38a}.p17said{display:block;margin-top:2px}.p17dedit{display:flex;flex-direction:column;gap:4px}'
+'.p17qa{margin:2px 0 6px}.p17qr{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 4px}.p17qn{font-size:13px;font-weight:600;color:var(--a-mute);margin:8px 0 4px;line-height:1.3}.p17qa .p17qb{font:inherit;font-size:16px;font-weight:700;line-height:1.3;min-height:46px;min-width:72px;padding:11px 20px;margin:0;box-sizing:border-box;border-radius:999px;border:1.5px solid var(--a-line);background:var(--a-card);color:var(--a-ink);white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}.p17qa .p17qb.on{background:var(--a-acc);border-color:var(--a-acc);color:#fff}.p17qa .p17qo{font-weight:500;color:var(--a-mute)}.p17qa .p17qb:disabled{opacity:.5;cursor:default}.p17qh{font-size:13px;color:var(--a-mute);margin:6px 0 0;line-height:1.4}'
+'.p17draft .p17job{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;margin:0;text-align:left;font:inherit;font-size:15.5px;font-weight:700;line-height:1.3;min-height:48px;border:1.5px dashed #d99a00;background:rgba(240,180,0,.13);border-radius:12px;padding:12px;color:var(--a-ink);cursor:pointer;-webkit-tap-highlight-color:transparent}.p17job span{flex:1;min-width:0}.p17job b{font-weight:700}.p17job small{display:block;font-weight:400;font-size:13px;color:var(--a-mute);margin-top:2px}.p17job i{font-style:normal;font-size:20px;line-height:1;color:var(--a-mute);flex:none}.p17dact .p17dgo.p17nj{opacity:.4}.p17dsub[role=button]{cursor:pointer}'
+'.p17zrow{display:flex;gap:10px;align-items:flex-start;border-top:1px solid var(--a-line);padding-top:9px;font-size:14.5px;line-height:1.35}.p17zrow b{flex:none;min-width:54px;font-weight:700;white-space:nowrap}.p17zrow>span{flex:1;min-width:0;overflow-wrap:anywhere}.p17zold{text-decoration:line-through;color:var(--a-mute)}.p17zact button{min-height:44px}.p17ztag{display:inline-block;font-style:normal;font-size:11.5px;font-weight:700;line-height:1.5;border-radius:6px;padding:2px 7px;margin-left:2px;vertical-align:1px;white-space:nowrap}.p17znew{background:rgba(22,163,74,.15);color:#15803d}.p17zout{background:rgba(220,38,38,.12);color:#b91c1c}html[data-theme=dark] .p17znew{color:#6fdc98}html[data-theme=dark] .p17zout{color:#ff9d94}.p17zsame,.p17zsame b{color:var(--a-mute)}.p17znote{color:var(--a-mute)}'
+'.p17grow{display:flex;gap:10px;align-items:flex-start;border-top:1px solid var(--a-line);padding-top:8px;font-size:14.5px;line-height:1.35;color:var(--a-ink)}.p17grow b{flex:none;min-width:50px;font-weight:700;white-space:nowrap}.p17grow span{flex:1;min-width:0;overflow-wrap:anywhere}.p17rb .p17dh>div{min-width:0;overflow-wrap:anywhere}.p17rb .p17dact button{min-height:44px;white-space:nowrap}.p17rb .p17dact button:disabled{opacity:.4}.p17rb .p17dact button.p17gon:disabled{opacity:.7}.p17gop{display:flex;flex-direction:column;gap:8px;margin:2px 0 6px}.p17gop button{display:block;width:100%;box-sizing:border-box;text-align:left;font:inherit;font-size:16px;font-weight:700;padding:13px 14px;border-radius:14px;border:1.5px solid var(--a-line);background:var(--a-card);color:var(--a-ink);overflow-wrap:anywhere;cursor:pointer;-webkit-tap-highlight-color:transparent}.p17gop button small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-weight:400;font-size:13.5px;color:var(--a-mute);margin-top:3px;line-height:1.35}.p17gop button.p17got{font-weight:500;color:var(--a-mute)}.p17gop button:disabled{opacity:.45;cursor:default}.p17gop button.p17gon:disabled{opacity:.85}'
+'.p17dim{position:absolute;inset:0;background:rgba(0,0,0,.45);z-index:5}.p17sheet{position:absolute;left:0;right:0;bottom:0;z-index:6;max-height:88%;overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;background:var(--a-bg);border-radius:22px 22px 0 0;box-shadow:0 -8px 40px rgba(0,0,0,.35);padding:0 16px calc(26px + env(safe-area-inset-bottom))}.p17sheet.p17find{height:88%}.p17dim[hidden],.p17sheet[hidden]{display:none}'
+'.p17sheet h3{font-size:18px;font-weight:700;line-height:1.3;margin:0 0 4px;color:var(--a-ink)}.p17sheet p{margin:0 0 10px;font-size:13.5px;line-height:1.4;color:var(--a-mute)}.p17sheet p[hidden]{display:none}.p17sheet .p17grab{display:block;width:100%;height:25px;margin:0;padding:10px 0 10px;box-sizing:border-box;border:0;background:transparent;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}.p17grab i{display:block;width:40px;height:5px;border-radius:3px;background:var(--a-line);margin:0 auto}'
+'.p17sheet .p17jb{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;text-align:left;font:inherit;font-size:16.5px;font-weight:600;line-height:1.3;min-height:54px;padding:15px 14px;margin:8px 0 0;border-radius:14px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-ink);cursor:pointer;-webkit-tap-highlight-color:transparent}.p17jb span{flex:1;min-width:0;overflow-wrap:anywhere}.p17jb small{flex:none;font-weight:400;font-size:13px;color:var(--a-mute);white-space:nowrap}.p17sheet .p17jo{color:var(--a-mute);font-weight:500}.p17sheet .p17jq{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16.5px;min-height:50px;padding:12px 14px;margin:6px 0 0;border:1px solid var(--a-line);border-radius:14px;background:var(--a-card);color:var(--a-ink)}.p17jn{color:var(--a-mute);font-size:14.5px;padding:14px 4px}'
+'.p17card{display:flex;align-items:center;gap:10px;background:var(--a-card);border:1px solid var(--a-line);border-radius:14px;padding:10px 12px;font-size:14.5px}.p17ci{width:32px;height:32px;border-radius:9px;background:var(--a-user);display:inline-flex;align-items:center;justify-content:center;color:var(--a-acc);flex:none}.p17ct{flex:1;min-width:0}.p17bad{color:var(--red,#b42318)}'
+'.p17who{font-size:11.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--a-mute);line-height:1.4;margin-bottom:2px}.p17back{font:inherit;font-size:15.5px;font-weight:600;width:100%;padding:13px;border-radius:14px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-ink);cursor:pointer}'
+'.p17lnk{border:0;background:transparent;color:var(--a-acc);font-weight:600;font-size:14px;padding:6px}'
+'.p17holdl{display:flex;align-items:center;gap:8px;border:1.5px solid #d99a00;background:rgba(240,180,0,.14);border-radius:10px;padding:8px 11px;font-size:13.5px;line-height:1.3;color:var(--a-ink);margin:2px 0 4px}.p17holdl b{font-weight:700}.p17holdl i{flex:none;width:9px;height:9px;border-radius:50%;background:#d99a00}'
+'.p17st{display:flex;align-items:center;gap:10px;color:var(--a-mute);font-size:14.5px}.p17spin{width:16px;height:16px;border-radius:50%;border:2px solid var(--a-line);border-top-color:var(--a-acc);animation:p17r .8s linear infinite}@keyframes p17r{to{transform:rotate(360deg)}}'
+'.p17home{max-width:560px;margin:0 auto;padding:12vh 22px 20px;text-align:center}.p17mark{color:var(--a-acc);margin-bottom:10px}.p17hi{font-size:27px;font-weight:600;letter-spacing:-.3px;margin-bottom:6px}.p17sub{color:var(--a-mute);font-size:15px;margin-bottom:24px}'
+'.p17sug{display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:left}.p17sug button{display:flex;align-items:center;gap:9px;background:var(--a-card);border:1px solid var(--a-line);border-radius:14px;padding:12px;color:var(--a-ink);font-size:14.5px;line-height:1.25;cursor:pointer}.p17sug span{color:var(--a-acc);display:inline-flex}'
+'.p17foot{padding:6px 12px calc(10px + env(safe-area-inset-bottom))}.p17comp{max-width:720px;margin:0 auto;background:var(--a-card);border:1px solid var(--a-line);border-radius:24px;padding:10px 10px 8px 16px;box-shadow:0 2px 14px rgba(0,0,0,.06)}'
+'.p17comp textarea{display:block;width:100%;border:0;outline:0;resize:none;background:transparent;color:var(--a-ink);font-size:16.5px;line-height:1.45;min-height:26px;max-height:160px;padding:4px 0}'
+'.p17bar{display:flex;align-items:center;gap:6px;margin-top:4px}.p17mic{border-radius:50%;color:var(--a-mute)}.p17comp.rec{border-color:var(--a-acc)}.p17comp.rec .p17mic{background:var(--a-acc);color:#fff}'
+'.p17send{width:38px;height:38px;border-radius:50%;border:0;background:var(--a-line);color:var(--a-mute);display:inline-flex;align-items:center;justify-content:center}.p17send.on{background:var(--a-acc);color:#fff}.p17send:disabled{opacity:.5}'
+'.p17lis{display:flex;align-items:center;gap:8px;color:var(--a-acc);font-size:13.5px;font-weight:600;margin-bottom:4px}.p17dot{width:9px;height:9px;border-radius:50%;background:var(--a-acc);animation:p17p 1s ease-in-out infinite}@keyframes p17p{50%{transform:scale(1.6);opacity:.5}}'
+'.p17lis[hidden]{display:none!important}#p17 .p17comp textarea,#p17 .p17comp textarea:focus{border:0!important;outline:0!important;box-shadow:none!important;-webkit-appearance:none;border-radius:0;margin:0}.p17sug button{text-align:left;justify-content:flex-start}'
+'@media(min-width:700px){.p17sug{grid-template-columns:1fr 1fr 1fr 1fr}}'+P17.doorCss;
document.head.appendChild(css);

// ✨ button in the top bar, next to 🔍 — only for those who may use it, and only in the real app
function btn(){const sb=$('searchBtn');if(!sb)return;let b=$('askBtn');const on=allowed()&&!!window.EX_REAL;
  if(!b){b=document.createElement('button');b.id='askBtn';b.className='role-sel';b.style.cssText='padding:7px 10px';b.textContent='✨';b.setAttribute('aria-label','Ask');b.onclick=()=>P17.open();sb.parentNode.insertBefore(b,sb);}
  b.hidden=!on;}
setInterval(btn,3000);setTimeout(btn,800);
try{Object.assign(ES,{"Tell the counter what you need":"Diga en el mostrador lo que necesita","Talk or type, like at the supply house":"Hable o escriba, como en la tienda de materiales","Pick the items myself":"Escoger los artículos yo mismo","Counter":"Mostrador","Back to Material":"Volver a Material",
  "Hi {name}. What do you need, and for which job?":"Hola {name}. ¿Qué necesita, y para qué trabajo?","Hi {name}. What do you need?":"Hola {name}. ¿Qué necesita?",
  "No job yet":"Todavía sin trabajo","Tap to choose, or just say it":"Toque para escoger, o solo dígalo","Your last jobs first":"Sus últimos trabajos primero","Another job…":"Otro trabajo…","Search jobs…":"Buscar trabajos…","No job found":"No se encontró ningún trabajo","Wrong number? One tap fixes it.":"¿Número equivocado? Un toque lo arregla.","What do you need for {job}?":"¿Qué necesita para {job}?","Say or type what you need…":"Diga o escriba lo que necesita…","The assistant is still answering — try again in a moment.":"El asistente todavía está contestando — intente otra vez en un momento."});const Z={"Change the request you sent":"Cambiar el pedido que envió","sent today {time}":"enviado hoy {time}","sent {date}":"enviado el {date}","comes off":"se quita","new":"nuevo","new amount":"cantidad nueva","stays":"se queda",
    "Menachem has not ordered it yet, so it can still be changed.":"Menachem todavía no lo ha pedido, así que aún se puede cambiar.","Send the change":"Enviar el cambio","Request changed":"Pedido cambiado","Menachem was told.":"Se le avisó a Menachem.",
    "{new} in place of {old}":"{new} en lugar de {old}","added {item}":"se agregó {item}","{item} came off":"se quitó {item}","+{n} more":"+{n} más","changed a material request":"cambió un pedido de material","undid the change":"deshizo el cambio","Change undone":"Cambio deshecho",
    "Menachem already ordered it ({who}) — nothing was changed.":"Menachem ya lo pidió ({who}) — no se cambió nada.","Menachem already ordered it — nothing was changed.":"Menachem ya lo pidió — no se cambió nada.","Preparing the change…":"Preparando el cambio…","Note":"Nota","new address":"dirección nueva"};
  Object.keys(Z).forEach(k=>{if(!ES[k])ES[k]=Z[k];});if(!ES["Which job?"])ES["Which job?"]="¿Para qué trabajo?";if(!ES["Garage stock"])ES["Garage stock"]="Inventario garaje";}catch(e){}
try{const H={"Not sent yet":"Todavía sin enviar","Continue":"Continuar","Cancel it":"Cancelarlo","Tap again to cancel":"Toque otra vez","Cancelled.":"Cancelado.","Started today {time}.":"Empezado hoy {time}.","Started {date}, {time}.":"Empezado el {date}, {time}.","Menachem has not got it.":"Menachem todavía no lo recibió.",
  "Saved. It is on the Material page, not sent yet.":"Guardado. Está en la página de Material, todavía sin enviar.","Saved, not sent yet.":"Guardado, todavía sin enviar.","It stays here until you tap Send or Cancel.":"Se queda aquí hasta que toque Enviar o Cancelar.",
  "**Welcome back.** Your order for {job} from {time} is still here, not sent. What else do you need?":"**Hola de nuevo.** Su pedido para {job} de {time} sigue aquí, sin enviar. ¿Qué más necesita?","**Welcome back.** Your order from {time} is still here, not sent. What else do you need?":"**Hola de nuevo.** Su pedido de {time} sigue aquí, sin enviar. ¿Qué más necesita?"};
  Object.keys(H).forEach(k=>{if(!ES[k])ES[k]=H[k];});}catch(e){}
// 1/1: "the same order we made for that job"
try{const S={"The order for {job}":"El pedido de {job}","{n} items":"{n} artículos","1 item":"1 artículo","Nothing is sent yet. This is only to check.":"Todavía no se envía nada. Esto es solo para revisar.","Change it":"Cambiarlo","Yes, same":"Sí, igual","Neither":"Ninguno","No, I’ll say the items":"No, yo digo los artículos",
  "**Done.** The same {n} items are on the card for **{job}**. Check it and tap **Send**.":"**Listo.** Los mismos {n} artículos están en la tarjeta para **{job}**. Revísela y toque **Enviar**.","**Done.** The same item is on the card for **{job}**. Check it and tap **Send**.":"**Listo.** El mismo artículo está en la tarjeta para **{job}**. Revísela y toque **Enviar**.",
  "**Done.** The same {n} items are on the card. Choose the job on the card, then tap **Send**.":"**Listo.** Los mismos {n} artículos están en la tarjeta. Escoja el trabajo en la tarjeta y luego toque **Enviar**.","**Done.** The same item is on the card. Choose the job on the card, then tap **Send**.":"**Listo.** El mismo artículo está en la tarjeta. Escoja el trabajo en la tarjeta y luego toque **Enviar**.",
  "**What should be different?** Say it or type it.":"**¿Qué debe ser diferente?** Dígalo o escríbalo.","OK. Tell me what you need.":"Está bien. Dígame qué necesita.","**{job} has {n} orders.** Which one do you mean?":"**{job} tiene {n} pedidos.** ¿Cuál quiere decir?","**{job} has 1 order.** Is this the one?":"**{job} tiene 1 pedido.** ¿Es este?",
  "I don’t see an order for **{job}** in the app. Pick another job, or tell me the items.":"No veo ningún pedido para **{job}** en la app. Escoja otro trabajo, o dígame los artículos.","That order is no longer in the app.":"Ese pedido ya no está en la app.","Looking for the order…":"Buscando el pedido…","Reading the order…":"Leyendo el pedido…"};
  Object.keys(S).forEach(k=>{if(!ES[k])ES[k]=S[k];});}catch(e){}
try{Object.assign(ES,{"You said":"Usted dijo","not sure — Menachem will check":"no estoy seguro — Menachem lo revisa","Not sure — check":"No seguro — revisar","Remembered":"Aprendido","Forgot":"Olvidado","Tap an item to change it":"Toque un artículo para cambiarlo"});if(!ES["New item"])ES["New item"]="Artículo nuevo";}catch(e){}
try{Object.assign(ES,{"from {crew}":"de {crew}","from {time}":"desde {time}","start of day":"inicio del día","now":"ahora","Then back with {crew}":"Después, de vuelta con {crew}","Saving…":"Guardando…","This day is a day off.":"Este día es día libre.",
  "Not sent yet — it goes out when the phone is online":"Aún no se envió — sale cuando el teléfono tenga señal","Not saved — someone else changed this day first. Look at the Schedule and ask again.":"No se guardó — otra persona cambió este día primero. Mire el Horario y pida otra vez.",
  "Not saved — the schedule did not take this change. Look at the Schedule and ask again.":"No se guardó — el horario no aceptó este cambio. Mire el Horario y pida otra vez."});}catch(e){}
try{Object.assign(ES,{"Ask":"Preguntar","New":"Nuevo","Opened":"Abierto","Undo":"Deshacer","Ask or tell me what to do…":"Pregunte o dígame qué hacer…",
  "Ask anything, or tell me what to do. For example:":"Pregunte lo que sea, o dígame qué hacer. Por ejemplo:","Pull up 6 Hadassah":"Abre 6 Hadassah",
  "Make a task for Menachem to do billing for 5 Garfield":"Haz una tarea para Menachem: facturar 5 Garfield","Who is working now?":"¿Quién está trabajando ahora?",
  "How many hours on 14 Dorset this month?":"¿Cuántas horas en 14 Dorset este mes?","Today's limit for Ask is used up — try again tomorrow.":"Se acabó el límite de hoy — intente mañana.",
  "Ask is not switched on yet — the AI key is missing.":"Preguntar aún no está activado — falta la clave de IA.","Ask is for the owner, managers and office.":"Preguntar es para el dueño, los gerentes y la oficina.",
  "Could not reach Ask — check the signal and try again.":"No se pudo conectar — revise la señal e intente otra vez.","Looking for":"Buscando","Reading the item list…":"Leyendo la lista de artículos…","Replaced by the new card below":"Reemplazada por la nueva tarjeta de abajo","Opening the job…":"Abriendo el trabajo…","Reading the job…":"Leyendo el trabajo…","Sending the task…":"Enviando la tarea…","Checking open tasks…":"Revisando tareas abiertas…","Adding up the hours…":"Sumando las horas…","Checking who is clocked in…":"Revisando quién está marcado…","Checking the schedule…":"Revisando el horario…","Checking O&R…":"Revisando O&R…","Adding up the job cost…":"Sumando el costo del trabajo…","Opening…":"Abriendo…","Working…":"Trabajando…","Thinking…":"Pensando…","Pull up a job":"Abrir un trabajo","Pull up ":"Abre ","Make a task":"Hacer una tarea","Make a task for ":"Haz una tarea para ","What did a job cost?":"¿Cuánto costó un trabajo?","What did  cost?":"¿Cuánto costó  ?","Hours this week":"Horas esta semana","How many hours this week on ":"¿Cuántas horas esta semana en ","Ask about jobs, hours, tasks and costs — or tell me what to do.":"Pregunte por trabajos, horas, tareas y costos — o dígame qué hacer.","Ask anything, or tell me what to do…":"Pregunte lo que sea, o dígame qué hacer…","Listening… talk as long as you want, then tap ■":"Escuchando… hable lo que quiera y luego toque ■","Allow the microphone for this app in the phone settings.":"Permita el micrófono para esta app en los ajustes del teléfono.","Voice doesn't work on this phone — use the microphone on the keyboard.":"La voz no funciona en este teléfono — use el micrófono del teclado.","Copied":"Copiado","Schedule":"Horario","Check it, then tap Save":"Revíselo y toque Guardar","Already that day":"Ya ese día","Replace it":"Reemplazarlo","Add as a second job":"Agregar como segundo trabajo","Save":"Guardar","Schedule saved":"Horario guardado","Schedule put back":"Horario devuelto","Preparing the schedule…":"Preparando el horario…","nightly check":"revisión nocturna","nightly check failed":"falló la revisión nocturna","Nightly self-check":"Revisión automática nocturna","Material request":"Pedido de material","Task for":"Tarea para","Quantity":"Cantidad","Remove":"Quitar","not in catalog":"no está en el catálogo","Note (optional)":"Nota (opcional)","No due date":"Sin fecha","Send":"Enviar","Cancel":"Cancelar","Cancelled — nothing was sent":"Cancelado — no se envió nada","Not sent":"No se envió","Sent.":"Enviado.","Material request cancelled":"Pedido de material cancelado","Menachem already started on it — tell him directly.":"Menachem ya empezó con eso — avísele directamente.","Note removed":"Nota quitada","Job step put back":"Paso del trabajo devuelto","Default put back":"Predeterminado devuelto","Note added":"Nota agregada","Preparing the material request…":"Preparando el pedido de material…","Preparing the task…":"Preparando la tarea…","Checking material…":"Revisando el material…","Adding the note…":"Agregando la nota…","Moving the job…":"Moviendo el trabajo…","Putting the day together…":"Resumiendo el día…","Company default":"Predeterminado de la empresa","Company defaults":"Predeterminados de la empresa","Company defaults for material":"Predeterminados de material","Back":"Atrás","When someone asks for one of these words, the assistant uses this item without asking.":"Cuando alguien pide una de estas palabras, el asistente usa este artículo sin preguntar.","No defaults yet.":"Todavía no hay predeterminados.","Suggested — the item your team asks for most":"Sugeridos — lo que su equipo pide más","Add your own":"Agregar uno propio","Add":"Agregar","Word people say, e.g. switch":"Palabra que dice la gente, ej. switch","Search the catalog…":"Buscar en el catálogo…","Type the word people say first":"Primero escriba la palabra","Saved":"Guardado","Order material":"Pedir material","Where is my material?":"¿Dónde está mi material?","Add a note to a job":"Agregar una nota a un trabajo","How was today?":"¿Cómo fue hoy?","I need  for ":"Necesito  para ","Did my material come for ":"¿Llegó mi material para ","Add a note to : ":"Agregar una nota a : ","Give me a summary of today":"Dame un resumen de hoy","Order material, check your jobs, add notes — just talk.":"Pida material, revise sus trabajos, agregue notas — solo hable.","Material request sent":"Pedido de material enviado","Sending the material request…":"Enviando el pedido de material…","The AI is busy — trying again…":"La IA está ocupada — intentando otra vez…","The AI is very busy right now — wait a minute and ask again.":"La IA está muy ocupada — espere un minuto y pregunte otra vez.","Something went wrong on the AI side — ask again.":"Algo falló del lado de la IA — pregunte otra vez.","Answers will be read out loud":"Las respuestas se leerán en voz alta","Answers will not be read out loud":"Las respuestas no se leerán en voz alta"});}catch(e){}
})();

/* ── AI key (Baruch 11/15): the owner or Payroll (Shia) pastes the Anthropic key here, under Hours next to Fingercheck.
   It goes to the locked part of the server (ai_set_key) — after saving nobody can see it again, only the last 4 characters. ── */
(function(){
const $=id=>document.getElementById(id);const T=s=>{try{return t(s);}catch(e){return s;}};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const can=()=>{try{const m=me();return !!m&&(m.role==='owner'||(m.role==='office'&&m.title==='Payroll'));}catch(e){return false;}};
let ST;   // undefined = not asked yet · null = no key · {last4,at,by}
async function status(){try{const r=await EX_sb.rpc('ai_key_status');if(r.error)throw r.error;ST=r.data||null;}catch(e){ST=undefined;}return ST;}
const chk=()=>{const c=ST&&ST.check;if(!c)return '';return c.ok?' · '+T('nightly check')+' ✓':' · <b style="color:#c0392b">⚠ '+T('nightly check failed')+'</b>';};
const line=()=>ST===undefined?T('Checking…'):ST?'✓ '+T('Saved')+' · '+T('ends in')+' …'+E(ST.last4||'')+chk():T('Not set — ✨ Ask is off');
P17.keyCard=()=>{if(!can()||!window.EX_REAL||!window.EX_sb)return '';if(ST===undefined&&!P17._kq){P17._kq=1;status().then(()=>{const el=$('aiKeyLine');if(el)el.innerHTML=line();P17._kq=0;});}
  return '<div class="card" style="padding:11px 13px;display:flex;justify-content:space-between;align-items:center;cursor:pointer" onclick="P17.keySheet()"><div><b>✨ '+E(T('AI key (for Ask)'))+'</b><div style="font-size:12px;color:var(--g4)" id="aiKeyLine">'+line()+'</div></div><span style="color:var(--blue-mid);font-size:18px">›</span></div>';};
P17.keySheet=async()=>{if(!can())return;await status();
  rateSheet('<div style="font-weight:700;font-size:17px;margin-bottom:2px">✨ '+E(T('AI key (for Ask)'))+'</div>'
    +'<div style="font-size:12px;color:var(--g4);margin-bottom:8px">'+E(T('Paste the key from console.anthropic.com (Settings → API Keys). It starts with sk-ant-. After saving, nobody can see it again — not you, not Payroll, not Claude. Only the server uses it.'))+'</div>'
    +(ST?'<div style="font-size:13px;color:var(--green);margin-bottom:6px">✓ '+E(T('Saved'))+' · '+E(T('ends in'))+' …'+E(ST.last4||'')+(ST.at?' · '+E(new Date(ST.at).toLocaleDateString())+(ST.by?' · '+E(nameOf(ST.by)):''):'')+'</div>':'<div style="font-size:13px;color:var(--g4);margin-bottom:6px">'+E(T('Not saved'))+'</div>')
    +(ST&&ST.check?'<div style="font-size:12.5px;margin-bottom:8px;color:'+(ST.check.ok?'var(--green)':'#c0392b')+'">'+(ST.check.ok?'✓ ':'⚠ ')+E(T('Nightly self-check'))+' · '+E(new Date(ST.check.at).toLocaleString())+(ST.check.ok?'':' — '+E(ST.check.err||''))+'</div>':'')
    +'<input type="password" autocomplete="off" spellcheck="false" data-nomic="1" id="aiKeyIn" placeholder="'+E(ST?T('Paste a new one to replace it'):T('Paste it here'))+'" style="font-size:15px">'
    +'<button class="btn" style="margin-top:12px" onclick="P17.keySave()">'+E(T('Save'))+'</button>'
    +'<button class="btn gr" style="margin-top:8px" onclick="P17.keyTest()">'+E(T('Test the key'))+'</button><div id="aiKeyRes" style="font-size:13px;margin-top:10px"></div>'
    +(ST?'<div style="text-align:center;margin-top:12px"><span style="color:#c0392b;font-size:13px;cursor:pointer" onclick="P17.keyRemove()">'+E(T('Remove the key'))+'</span></div>':''));};
P17.keySave=async()=>{const el=$('aiKeyIn');const v=el?el.value.trim():'';if(!v){toast(T('Paste a key first'));return;}
  if(!/^sk-ant-\S+$/.test(v)){toast(T('That does not look like an Anthropic key — it starts with sk-ant-'));return;}
  const r=await EX_sb.rpc('ai_set_key',{p_v:v});el.value='';if(r.error){toast(T('Not saved')+': '+(r.error.message||''));return;}
  toast('✓ '+T('Saved'),'green');await P17.keySheet();P17.keyTest();try{const l=$('aiKeyLine');if(l)l.innerHTML=line();}catch(e){}};
P17.keyTest=async()=>{const out=$('aiKeyRes');if(out)out.textContent='⏳ '+T('Testing…');
  try{const s=(await EX_sb.auth.getSession()).data.session;const C=window.EX_CFG||{};
    const r=await fetch(C.url.replace(/\/$/,'')+'/functions/v1/ask',{method:'POST',headers:{'Content-Type':'application/json',apikey:C.anonKey,...(s?{Authorization:'Bearer '+s.access_token}:{})},body:JSON.stringify({ping:true})});
    const j=await r.json().catch(()=>({}));
    const msg=r.status===503?'✗ '+T('No key saved yet.'):j.ok?'✓ '+T('The key works — ✨ Ask is on.'):j.status===401?'✗ '+T('Anthropic says this key is wrong — paste it again.'):(j.status===402||j.status===403)?'✗ '+T('The key is right, but the Anthropic account has no credit — add billing at console.anthropic.com.'):'✗ '+T('Could not check right now')+' ('+(j.status||r.status)+')';
    if(out){out.textContent=msg;out.style.color=j.ok?'var(--green)':'#c0392b';}}catch(e){if(out){out.textContent='✗ '+T('Could not check right now');out.style.color='#c0392b';}}};
P17.keyRemove=async()=>{if(!confirm(T('Remove the AI key? ✨ Ask stops working until a key is saved again.')))return;const r=await EX_sb.rpc('ai_set_key',{p_v:''});if(r.error){toast(T('Not saved')+': '+(r.error.message||''));return;}
  ST=null;toast('✓ '+T('Removed'),'green');P17.keySheet();};
try{Object.assign(ES,{"AI key (for Ask)":"Clave de IA (para Preguntar)","Not set — ✨ Ask is off":"Sin clave — ✨ Preguntar está apagado","Checking…":"Revisando…",
  "Paste the key from console.anthropic.com (Settings → API Keys). It starts with sk-ant-. After saving, nobody can see it again — not you, not Payroll, not Claude. Only the server uses it.":"Pegue la clave de console.anthropic.com (Settings → API Keys). Empieza con sk-ant-. Después de guardarla nadie la puede ver otra vez — ni usted, ni Nómina, ni Claude. Solo la usa el servidor.",
  "Test the key":"Probar la clave","Testing…":"Probando…","Remove the key":"Quitar la clave","No key saved yet.":"Todavía no hay clave guardada.","The key works — ✨ Ask is on.":"La clave funciona — ✨ Preguntar está activo.",
  "Anthropic says this key is wrong — paste it again.":"Anthropic dice que la clave es incorrecta — péguela otra vez.","The key is right, but the Anthropic account has no credit — add billing at console.anthropic.com.":"La clave está bien, pero la cuenta de Anthropic no tiene crédito — agregue pago en console.anthropic.com.",
  "Could not check right now":"No se pudo revisar ahora","That does not look like an Anthropic key — it starts with sk-ant-":"Eso no parece una clave de Anthropic — empieza con sk-ant-",
  "Remove the AI key? ✨ Ask stops working until a key is saved again.":"¿Quitar la clave de IA? ✨ Preguntar deja de funcionar hasta que se guarde otra."});}catch(e){}
})();
