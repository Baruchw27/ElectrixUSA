/* p28 — Baruch 12/2: "we forgot to make stay late and people are still on the site".
   45 min after the day's end (7:45 PM; Friday 2:00 PM) the server (private.late_ask_tick, sql/late_ask_1202.sql) sends
   Baruch, Shia and Yossi one message with link.lateAsk {day, ts, men, close}. This file shows them the question as a popup:
     "Staying late"  → a normal Stay late for those men (goHomeLog kind 'late') — clocks keep running
     "Not approved"  → goHomeLog kind 'deny' — the server closes their clocks at 7:30 PM (Friday 1:45 PM)
   The first answer counts for everyone. Nobody answers → the clocks stay open; Payroll is told when each man is out. */
(function(){
  const T=s=>{try{return t(s);}catch(e){return s;}};
  try{if(typeof ES==='object')Object.assign(ES,{"Still on site":"Siguen en el trabajo","Staying late — keep the clocks running":"Se quedan tarde — los relojes siguen","Not approved — close at":"No aprobado — cerrar a las","Later":"Después","These men are still on the clock after the day ended. Are they staying late?":"Estos hombres siguen marcando después de terminar el día. ¿Se quedan tarde?","Staying late — clocks keep running":"Se quedan tarde — los relojes siguen","Not approved — clocks close at":"No aprobado — los relojes se cierran a las","No answer: the clocks stay open, and the office is told when each man leaves.":"Sin respuesta: los relojes quedan abiertos y se avisa a la oficina cuando cada uno sale."});}catch(e){}
  let snooze=0;
  const dayKey=ts=>{const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  function openAsk(){
    try{const m=me&&me();if(!m||typeof D==='undefined'||!D)return null;   /* 12/7: this said window.D, which is never set (D is not on window) — so the question never showed */const today=dayKey(Date.now());
      const its=(D.inbox||[]).filter(x=>x&&x.to===m.id&&x.link&&x.link.lateAsk&&x.link.lateAsk.day===today).sort((a,b)=>b.ts-a.ts);
      for(const it of its){const A=it.link.lateAsk;
        const left=(A.men||[]).filter(id=>!(D.goHomeLog||[]).some(g=>g&&g.who===id&&g.ts>A.ts)&&(D.punches||[]).some(p=>p.who===id&&!p.out&&!p.voided));
        if(left.length)return {it,A,left};}
    }catch(e){}return null;}
  window.p28Ans=function(yes){const q=openAsk();try{hide('m-ask');}catch(e){}if(!q)return;const m=me();const ts=Date.now();
    D.goHomeLog=D.goHomeLog||[];q.left.forEach(who=>D.goHomeLog.push({id:nid('g'),who,by:m.id,ts,kind:yes?'late':'deny'}));
    (D.inbox||[]).forEach(x=>{if(x&&x.to===m.id&&x.link&&x.link.lateAsk&&x.link.lateAsk.ts===q.A.ts)x.read=true;});
    try{save();}catch(e){}
    try{toast(yes?'🕒 '+T('Staying late — clocks keep running'):'🏠 '+T('Not approved — clocks close at')+' '+q.A.close,yes?'green':'');}catch(e){}
    try{if(typeof render==='function')render();}catch(e){}};
  function tick(){try{
    if(Date.now()<snooze)return;const el=document.getElementById('m-ask');if(!el||!el.classList.contains('hid'))return;
    if(document.querySelector('.ov:not(.hid)'))return;   // never on top of another dialog
    const q=openAsk();if(!q)return;
    const row=id=>{const p=(D.punches||[]).find(x=>x.who===id&&!x.out&&!x.voided);let sn='';try{sn=p&&p.site?String(siteName(p.site)).split(',')[0]:'';}catch(e){}
      return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:14px"><span>'+esc(nameOf(id))+'</span><span style="color:var(--g5)">'+esc(sn)+'</span></div>';};
    const body='<div style="color:var(--g5);font-size:13px;margin-bottom:8px">'+esc(T('These men are still on the clock after the day ended. Are they staying late?'))+'</div>'+q.left.map(row).join('')
      +'<button class="btn" style="margin-top:12px" onclick="p28Ans(true)">'+esc(T('Staying late — keep the clocks running'))+'</button>'
      +'<button class="btn sec2" style="margin-top:8px" onclick="p28Ans(false)">'+esc(T('Not approved — close at'))+' '+esc(q.A.close)+'</button>'
      +'<div style="color:var(--g5);font-size:12px;margin-top:8px">'+esc(T('No answer: the clocks stay open, and the office is told when each man leaves.'))+'</div>';
    ask('🕒 '+T('Still on site'),body,()=>{snooze=Date.now()+5*60000;},T('Later'));
  }catch(e){}}
  try{setInterval(tick,4000);}catch(e){}
})();
