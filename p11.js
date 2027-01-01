/* p11.js — Material, the new way (Baruch approved 10/29, screens A–G).
   For everyone who asks for material, except Menachem (he keeps his page):
   A Material page = my orders (Open / Done) + New request
   B New request    = job filled in, Say it / Photo / Order again, kits, search, my usual, Browse all
   C All materials  = category tiles      D A category = side menu + items
   E Say it / Photo = what was said or read, fix it, add to my list
   F Review & send  = list, when, how it gets there, note, send
   G Track it       = where it is, Menachem's messages, All here / Something missing
   English + Spanish (item names too, from mat-es.js), light + dark. Same data as before (records 'mats'). */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const tt=x=>{try{return typeof t==='function'?t(x):x}catch(e){return x}};
const M=()=>{try{return me()}catch(e){return null}};
const ES_ON=()=>{try{return lang()==='es'}catch(e){return false}};
const E=s=>{try{return esc(String(s==null?'':s))}catch(e){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}};
const J=s=>{try{return jsq(String(s))}catch(e){return String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")}};
const isMen=m=>!!m&&((m.role==='office'&&m.title==='Material')||m.id==='o1');   /* 12/13: Shia gets Menachem's Material page */
const ON=m=>{m=m||M();try{return !!m&&!isMen(m)&&seesMat(m);}catch(e){return false}};
/* 12/6 Baruch: Menachem keeps his own Material page, but makes his own requests with the same new form as everyone */
const FORM=m=>{m=m||M();try{return ON(m)||(isMen(m)&&canRequestMat(m));}catch(e){return false}};
const num=v=>{try{return mcNum(v)}catch(e){const n=+v;return isNaN(n)?null:n}};
const fmt=n=>{try{return mcFmt(n)}catch(e){return String(n)}};
const unitL=u=>{try{return mcUnitL(u)}catch(e){return u||'pc'}};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[“”″]/g,'"');
const P11=window.P11={};

/* ---------- icons (same line style everywhere) ---------- */
const IP={pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>',
cam:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
rep:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
srch:'<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
box:'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
wire:'<path d="M4 9a2 2 0 0 1-2-2V5h6v2a2 2 0 0 1-2 2Z"/><path d="M3 5V3M7 5V3M19 15V6.5a3.5 3.5 0 0 0-7 0v11a3.5 3.5 0 0 1-7 0V9"/><path d="M17 21v-2M21 21v-2M22 19h-6v-2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2Z"/>',
plug:'<path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
zap:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
bulb:'<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
pipe:'<path d="M3 7h13a5 5 0 0 1 5 5v9"/><path d="M3 13h9a3 3 0 0 1 3 3v5"/>',
wifi:'<path d="M12 20h.01M2 8.82a15 15 0 0 1 20 0M5 12.86a10 10 0 0 1 14 0M8.5 16.43a5 5 0 0 1 7 0"/>',
wrench:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',tape:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/>',
star:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
pen:'<path d="M21.2 6.8a2.8 2.8 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/>',
kit:'<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
gar:'<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12M6 14h12"/><path d="M6 22V10h12v12"/>',
store:'<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/>',
clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
msg:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
chk:'<path d="M20 6 9 17l-5-5"/>',chev:'<path d="m9 18 6-6-6-6"/>',back:'<path d="m15 18-6-6 6-6"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',
plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
alert:'<circle cx="12" cy="12" r="9.5"/><path d="M12 8v4M12 16h.01"/>',
note:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6M8 13h8M8 17h5"/>',
img:'<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
list:'<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'};
const I=(n,s,w)=>'<svg width="'+(s||20)+'" height="'+(s||20)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.8)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(IP[n]||'')+'</svg>';

/* ---------- Spanish ---------- */
const S_ES={"Order it":"Pedirlo","Just a price":"Solo el precio","Menachem gets you a price. Nothing is ordered until someone taps Order it.":"Menachem le consigue un precio. No se pide nada hasta que alguien toque Pedirlo.","Price only":"Solo precio","Price ready":"Precio listo","The price is ready":"El precio está listo","Menachem is getting a price":"Menachem está buscando el precio","Nothing is ordered yet.":"Todavía no se pidió nada.","Look in the messages. Nothing is ordered yet.":"Mire los mensajes. Todavía no se pidió nada.","The price is ready — look in the messages":"El precio está listo — mire los mensajes","Order it now":"Pedirlo ahora","{n} price request":"{n} pedido de precio","{n} price requests":"{n} pedidos de precio","Any date":"Otra fecha","Pick a time":"Elija una hora","Entered later. Nobody gets a notification.":"Anotado después. Nadie recibe aviso.","Expected":"Se espera el","Back ordered":"Pendiente con el proveedor","Pick a day and time":"Elija día y hora","Price needed":"Se necesita precio","The price is ready for":"El precio está listo para","Previous month":"Mes anterior","Next month":"Mes siguiente","Check delivery":"Revisar la entrega","expected":"se espera el","{a} of {b} ordered":"{a} de {b} pedidos","Who is it for":"Para quién es","Someone else":"Otra persona","They see this request and get told when it arrives.":"Ven este pedido y reciben aviso cuando llega.","Search a name":"Buscar un nombre","Nobody found":"No se encontró a nadie","for":"para","Take a picture of the material":"Tome una foto del material","Add another picture":"Agregar otra foto","It's here":"Ya llegó","Arrived":"Llegó","Marked as arrived.":"Marcado como recibido.","Material arrived at":"El material llegó a","picture":"foto","pictures":"fotos","New picture of the material at":"Nueva foto del material en","Material for you":"Material para usted","Up to {n} pictures":"Máximo {n} fotos","On the way":"En camino","Arrives":"Llega","Needed at the job":"Se necesita en el trabajo","When does it have to be at the job?":"¿Cuándo tiene que estar en el trabajo?","today":"hoy","tomorrow":"mañana","Today":"Hoy","Pick a day":"Elegir día","Other time":"Otra hora","Something is missing":"Falta algo","{n} delivery today":"{n} entrega hoy","{n} deliveries today":"{n} entregas hoy","{n} on order":"{n} en pedido","{n} waiting for Menachem":"{n} esperando a Menachem","Nothing open":"Nada abierto","Write a message":"Escribe un mensaje","No messages yet.":"Todavía no hay mensajes.","Messages on this request":"Mensajes de este pedido","Close":"Cerrar","When is it needed at the job":"Cuándo se necesita en el trabajo","New request":"Nuevo pedido","Open":"Abiertos","Done":"Terminados","Say it":"Dilo","Photo":"Foto","Order again":"Pedir otra vez","Kits":"Kits",
"Search 12/2, GFI, 4 square…":"Buscar 12/2, GFI, caja 4…","My usual":"Lo de siempre","Browse all materials":"Ver todos los materiales","My list":"Mi lista",
"Review & send":"Revisar y enviar","All materials":"Todos los materiales","Search all materials":"Buscar en todos","Categories":"Categorías",
"Something else":"Otra cosa","Type it, add a photo":"Escríbelo, agrega foto","Check the list":"Revisa la lista","You said":"Dijiste","Photo of a list":"Foto de una lista",
"Add to my list":"Agregar a mi lista","Needed":"Lo necesito","Now":"Ahora","Tomorrow":"Mañana","This week":"Esta semana","Get it":"Cómo llega",
"Deliver":"Entrega","Garage":"Garaje","Store":"Tienda","Note for Menachem":"Nota para Menachem","Send to Menachem":"Enviar a Menachem","Request":"Pedido",
"Asked":"Enviado","Ordered":"Pedido","Preparing":"Preparando","Ready":"Listo","Picked up":"Recogido","At the job":"En la obra","Ready / on the way":"Listo / en camino",
"Ordered / preparing":"Pedido / preparando","All here":"Todo llegó","Something missing":"Falta algo","Reply…":"Responder…","Send":"Enviar","Change":"Cambiar",
"Today's job":"Trabajo de hoy","Tomorrow's job":"Trabajo de mañana","Pick the job":"Elige el trabajo","Which job?":"¿Para qué trabajo?","Search a job or type an address":"Busca un trabajo o escribe la dirección",
"Use this address":"Usar esta dirección","Stock":"Stock","For the garage, not a job":"Para el garaje, no para un trabajo","items":"artículos","item":"artículo","You":"Tú","Ready at the garage — pick up":"Listo en el garaje — recoger",
"Ready — on the way to the job":"Listo — en camino a la obra","Ready at the store — pick up":"Listo en la tienda — recoger","Waiting for Menachem":"Esperando a Menachem",
"Menachem is getting it":"Menachem lo está consiguiendo","Everything arrived":"Todo llegó","Missing":"Falta","Seen":"Visto",
"Nothing open.":"Nada abierto.","Nothing done yet.":"Nada terminado todavía.","Tap New request to ask for material.":"Toca Nuevo pedido para pedir material.",
"Mine":"Míos","Everyone":"Todos","Listening…":"Escuchando…","Tap to talk":"Toca para hablar","Tap when you finish":"Toca cuando termines",
"Or type it here":"O escríbelo aquí","Type what you need, e.g. 40 1-gang boxes, 3 rolls 12/2":"Escribe lo que necesitas, ej. 40 cajas 1 gang, 3 rollos 12/2",
"Read it":"Leer","Reading…":"Leyendo…","Found":"Encontré","fix anything that is off":"corrige lo que esté mal","Not sure — tap to pick the right one":"No seguro — toca para elegir",
"Keep as written":"Dejar como está","Pick the right one":"Elige el correcto","Couldn't read the photo — it is attached, Menachem will read it.":"No pude leer la foto — va adjunta, Menachem la leerá.",
"The photo is attached to your request.":"La foto va adjunta a tu pedido.","Take a photo":"Tomar foto","Choose from gallery":"Elegir de la galería",
"Add":"Agregar","Remove":"Quitar","Name":"Nombre","How many":"Cuántos","Description (optional)":"Descripción (opcional)","Add a photo":"Agregar foto",
"What is it?":"¿Qué es?","Your list is empty":"Tu lista está vacía","Sent to Menachem":"Enviado a Menachem","Pick the job first":"Primero elige el trabajo",
"Nothing to order again yet":"Todavía no hay nada para pedir otra vez","added":"agregados","from":"de","Uncheck what you don't need, change amounts":"Quita lo que no necesitas, cambia cantidades",
"Add {n} to my list":"Agregar {n} a mi lista","Messages":"Mensajes","Menachem will message you here if he has a question.":"Menachem te escribirá aquí si tiene una pregunta.",
"What is missing?":"¿Qué falta?","Tell Menachem":"Avisar a Menachem","Thanks — Menachem knows everything arrived.":"Gracias — Menachem sabe que todo llegó.",
"Menachem knows what is missing.":"Menachem sabe lo que falta.","Open checklist":"Abrir lista de preparación","Edit list":"Editar lista",
"needed":"para","Deliver to the job":"Entrega en la obra","Pick up at the garage":"Recoger en el garaje","Pick up at the store":"Recoger en la tienda",
"Missing at the job":"Falta en la obra","Arrived — all here":"Llegó — todo completo","Photos":"Fotos","Voice doesn't work on this phone — type it or use the keyboard mic.":"La voz no funciona en este teléfono — escríbelo o usa el micrófono del teclado.",
"Nothing found":"No se encontró nada","Reading your list…":"Leyendo su lista…","Search one item — or type your whole list: 40 1 gang boxes, 3 rolls 12/2…":"Busque un artículo — o escriba toda su lista: 40 cajas de 1 gang, 3 rollos 12/2…","More":"Más","Other":"Otros","Show English":"Ver en inglés","No job picked":"Sin trabajo","Garage / van stock":"Garaje / camioneta",
"Not for a job":"No es para un trabajo","Plastic":"Plástico","Metal":"Metal","Order again added":"Pedir otra vez agregó","Kit":"Kit",
"Wire & cable":"Cable y alambre","What's in the garage":"Lo que hay en el garaje","Search the garage":"Buscar en el garaje","In stock":"En existencia","Took":"Saqué","Put back":"Devolví","In the garage":"En el garaje","Not in the garage":"No hay en el garaje","None in the garage":"No hay en el garaje","in the garage":"en el garaje","garage will have":"el garaje tendrá","Fix the count":"Corregir la cantidad","how many are on the shelf?":"¿cuántos hay en el estante?","Save the count":"Guardar cantidad","Not enough in the garage":"No hay suficiente en el garaje","Saved on the phone — it sends when there is signal.":"Guardado en el teléfono — se envía cuando haya señal.","Garage now":"Garaje ahora","Nothing counted in the garage yet.":"Todavía no hay nada contado en el garaje.","It's in the garage — go pick it up and tap Took, instead of asking Menachem.":"Está en el garaje — ve a recogerlo y toca Saqué, en vez de pedírselo a Menachem.","Manage Materials":"Administrar materiales","Could not save":"No se pudo guardar","Boxes & rings":"Cajas y anillos","Lighting":"Iluminación","Fittings & fasteners":"Conectores y fijaciones","Tape & misc":"Cinta y varios","Fittings":"Conectores","Switches, outlets":"Switches, tomacorrientes","Type it instead":"Escribirlo","Say what you need, e.g. “40 1-gang boxes, 3 rolls of 12/2”":"Di lo que necesitas, ej. “40 cajas de 1 gang, 3 rollos de 12/2”","Say it again":"Decirlo otra vez","Show {n} more":"Ver {n} más","Show less":"Ver menos","Boxes & covers":"Cajas y tapas","Devices & plates":"Dispositivos y tapas","Panels & breakers":"Paneles y breakers",
"Lighting & fans":"Luces y abanicos","Conduit & fittings":"Tubería y conectores","Low voltage":"Bajo voltaje","Tape & supplies":"Cinta y varios",
"Wire":"Cable","Boxes":"Cajas","Devices":"Dispositivos","Breakers":"Breakers","Lights":"Luces","Conduit":"Tubería","Low volt":"Bajo volt.","Misc":"Varios",
"pc":"pza","ft":"pies","coil":"rollo","roll":"rollo","reel":"carrete","spool":"carrete","box":"caja","pack":"paquete","bag":"bolsa","stick":"tramo","pair":"par","set":"juego","kit":"kit","tube":"tubo","bottle":"botella","can":"lata","sheet":"hoja",
"custom":"especial","Something missing at":"Falta algo en","All here at":"Todo llegó en","Material request":"Pedido de material","Note":"Nota","Edit":"Editar",
"Only PDF files can be added here":"Aquí solo se pueden agregar archivos PDF","Remove this PDF":"Quitar este PDF","Add a PDF":"Agregar un PDF","PDF removed":"PDF quitado","Could not add the PDF":"No se pudo agregar el PDF"};
const CAT_ES={"Rigid, IMC & large EMT":"Rígido, IMC y EMT grande","Strut, rod & hangers":"Strut, varilla y colgadores","MC & AC cable":"Cable MC y AC","Commercial wire & cord":"Cable y cordón comercial",
"Commercial boxes & mud rings":"Cajas comerciales y mud rings","Commercial lighting, devices & controls":"Luces, dispositivos y controles comerciales","Surface raceway & cable tray":"Canaleta y bandeja de cable",
"3-phase, panels & disconnects":"Trifásico, paneles y desconectadores","Conduit fittings & connectors":"Conectores y accesorios de tubería","Breakers":"Breakers",
"Building wire & ground wire (THHN / XHHW)":"Cable THHN / XHHW y cable de tierra","Boxes, rings & covers":"Cajas, anillos y tapas","Low voltage, data & doorbell":"Bajo voltaje, datos y timbre",
"Receptacles":"Tomacorrientes","Recessed & indoor lighting":"Luces empotradas e interiores","Wall plates":"Tapas","Switches, dimmers & sensors":"Switches, dimmers y sensores",
"Meters & service equipment":"Meters y equipo de servicio","Panels & load centers":"Paneles y load centers","Tape, labels & supplies":"Cinta, etiquetas y suministros",
"Wire connectors & splicing":"Conectores de cable y empalmes","Conduit (PVC / EMT / flex / ENT)":"Tubería (PVC / EMT / flex / ENT)","Staples, straps & fasteners":"Grapas, abrazaderas y tornillos",
"Tools, bits & blades":"Herramientas, brocas y hojas","Romex (NM-B)":"Romex (NM-B)","HVAC, EV & appliance hookup":"HVAC, cargador EV y conexión de aparatos","Disconnects & fuses":"Desconectadores y fusibles",
"Service & feeder cable (SER / SEU / URD)":"Cable de servicio (SER / SEU / URD)","Temporary power & cords":"Luz temporal y extensiones","Grounding & bonding":"Tierra y bonding",
"LED tape & under-cabinet":"Cinta LED y bajo gabinete","Outdoor & landscape lighting":"Luces exteriores y de jardín","UF-B & underground cable":"UF-B y cable subterráneo",
"Smoke / CO, exit & emergency":"Humo / CO, salida y emergencia","Generator & surge":"Generador y supresor","Fans & bath fans":"Abanicos y extractores de baño",
"Hazardous location & sealing":"Áreas peligrosas y sellado","Hospital grade & fire alarm":"Grado hospital y alarma de incendio","Firestop & fireproofing":"Cortafuego","Other specialty":"Otros especiales","Other materials":"Otros materiales"};
try{if(typeof ES==='object')Object.keys(S_ES).forEach(k=>{if(!(k in ES)||['pc','ft','box','Done','Open','Send','Note','Edit','Change','Request','Garage','Store','Deliver','Now','Tomorrow','Ready','Ordered','Asked','Missing','Messages'].includes(k))ES[k]=S_ES[k];});}catch(e){}
const L=k=>ES_ON()&&S_ES[k]?S_ES[k]:tt(k);
const catL=c=>ES_ON()&&CAT_ES[c]?CAT_ES[c]:(c||L('Other'));

/* Spanish item names: loaded only for people who use Spanish */
let esLoading=false;
function esLoad(){if(!ES_ON()||window.EX_MAT_ES||esLoading)return;esLoading=true;const s=document.createElement('script');s.src='mat-es.js?'+(window.EX_VERSION||'1');s.onload=()=>{esIdx=null;try{redraw();}catch(e){}};s.onerror=()=>{esLoading=false;};document.head.appendChild(s);}
function nmOf(en){const es=ES_ON()&&window.EX_MAT_ES&&window.EX_MAT_ES[en];return es&&es!==en?{a:es,b:en}:{a:en,b:''};}
function nmItem(i){/* a line on a request: catalog item → its (Spanish) name; custom → as typed */const s=i.sid?gst(i.sid):null;const en=s?s.name:(i.t||'');return nmOf(en);}

/* ---------- catalog ---------- */
const gst=id=>{try{return mcGet(id)}catch(e){return (D.stock||[]).find(x=>x&&x.id===id)}};
const vis=s=>{try{return mcVis(s)}catch(e){return !!s&&!s.hidden&&!s.mergedInto}};
const allSt=()=>(D.stock||[]).filter(s=>s&&s.name&&vis(s));
const isFt=s=>{try{return mcIsFeet(s)}catch(e){return (s.unit||'')==='ft'}};
const GROUPS=[['wire','Wire & cable','Wire','wire',/romex|uf-b|service & feeder|building wire|mc & ac|commercial wire/i],
['box','Boxes & rings','Boxes','box',/^boxes|commercial boxes/i],
['dev','Devices','Devices','plug',/receptacle|switches|wall plates|commercial lighting, devices|low voltage|fire alarm/i],
['pan','Panels & breakers','Breakers','zap',/breaker|panels|meters|disconnects|3-phase|generator|grounding/i],
['light','Lighting','Lighting','bulb',/lighting|led tape|smoke|fans/i],
['cond','Fittings & fasteners','Fittings','wrench',/conduit|rigid|strut|raceway|staples|connectors & splicing/i],
['misc','Tape & misc','Misc','tape',/./]];
const GSUB={dev:'Switches, outlets',pan:'Leviton'};
const grpOf=s=>{const c=String(s.cat||'');for(const g of GROUPS){if(g[0]!=='misc'&&g[4].test(c))return g[0];}return 'misc';};
let grpCache=null,grpSig='';
function groups(){const L0=allSt();const sig=L0.length+'|'+((D.stock||[]).length);if(grpCache&&grpSig===sig)return grpCache;const G={};GROUPS.forEach(g=>G[g[0]]=[]);L0.forEach(s=>G[grpOf(s)].push(s));grpCache=G;grpSig=sig;return G;}
const srt=(a,b)=>{try{return mcSort(a,b)}catch(e){return String(a.name).localeCompare(String(b.name))}};

/* search: English (the app's own search) + Spanish words + Spanish names */
const SPAN={gfi:'gfci',gfis:'gfci',caja:'box',cajas:'box',cajita:'box',cajitas:'box',anillo:'ring',anillos:'ring',tapa:'plate',tapas:'plate',tomacorriente:'receptacle',tomacorrientes:'receptacle',toma:'receptacle',tomas:'receptacle',enchufe:'receptacle',enchufes:'receptacle',
interruptor:'switch',interruptores:'switch',apagador:'switch',apagadores:'switch',suiche:'switch',suiches:'switch',braker:'breaker',brakers:'breaker',breakers:'breaker',abanico:'fan',abanicos:'fan',ventilador:'fan',extractor:'exhaust fan',
techo:'ceiling',redonda:'round',redondo:'round',cuadrada:'square',cuadrado:'square',luz:'light',luces:'light',lampara:'light',lamparas:'light',foco:'bulb',focos:'bulb',bombillo:'bulb',bombillos:'bulb',empotrada:'recessed',empotradas:'recessed',
tubo:'conduit',tubos:'conduit',tuberia:'conduit',codo:'elbow',codos:'elbow',conector:'connector',conectores:'connector',union:'coupling',uniones:'coupling',copla:'coupling',coplas:'coupling',abrazadera:'strap',abrazaderas:'strap',
grapa:'staple',grapas:'staple',cinta:'tape',tierra:'ground',alambre:'wire',rollo:'coil',rollos:'coil',carrete:'reel',carretes:'reel',tornillo:'screw',tornillos:'screw',taquete:'anchor',taquetes:'anchor',amarras:'cable ties',amarra:'cable ties',
cinchos:'cable ties',humo:'smoke',detector:'detector',detectores:'detector',medidor:'meter',tablero:'panel',fusible:'fuse',fusibles:'fuse',blanco:'white',blanca:'white',negro:'black',negra:'black',gris:'gray',marfil:'ivory',
amarillo:'yellow',amarillos:'yellow',rojo:'red',rojos:'red',azul:'blue',naranja:'orange',verde:'green',capuchon:'wire nut',capuchones:'wire nut',nueva:'new work',viejo:'old work',vieja:'old work',sencilla:'1-gang',doble:'2-gang',
timbre:'doorbell',exterior:'outdoor',afuera:'outdoor',bano:'bath',cocina:'kitchen',piscina:'pool',canaleta:'raceway',varilla:'rod',broca:'bit',brocas:'bit',hoja:'blade',hojas:'blade',extension:'extension cord',
regulador:'dimmer',sensor:'sensor',tres:'3',vias:'way',via:'way',polo:'pole',polos:'pole',pies:'ft',pie:'ft',pulgada:'"',pulgadas:'"',soporte:'brace'};
const STOP=new Set(['de','del','para','con','el','la','los','las','y','e','o','a','en','que','necesito','necesitamos','quiero','dame','traer','trae','por','favor','i','need','we','please','the','of','for','and','with','some','unos','unas','mas']);
const NUMW={un:1,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,quince:15,veinte:20,veinticinco:25,treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100,ciento:100,
one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,hundred:100,a:1};
function toEn(q){let s=' '+norm(q)+' ';
  s=s.replace(/\b(\d+|un|uno|una|dos|tres|cuatro|one|two|three|four|single|double)\s*-?\s*gang\b/g,(w,n)=>' '+(NUMW[n]||({single:1,double:2})[n]||n)+'-gang ');
  s=s.replace(/\b(\d+)\s*(amps?|amperes?|amperios?)\b/g,' $1a ').replace(/\b(gfi|gfci)s\b/g,' gfci ').replace(/\bwire ?nuts?\b/g,' wire nut ');
  s=s.replace(/\bobra nueva\b/g,' new work ').replace(/\btrabajo viejo\b/g,' old work ').replace(/\b3 vias\b/g,' 3-way ').replace(/\btres vias\b/g,' 3-way ').replace(/\bwire ?nuts?\b/g,' wire nut ');
  return s.split(/\s+/).filter(Boolean).map(w=>SPAN[w]!==undefined?SPAN[w]:w).filter(w=>!STOP.has(w)).join(' ').trim();}
let esIdx=null;
function esIndex(){if(esIdx)return esIdx;const X=window.EX_MAT_ES||{};esIdx=allSt().map(s=>({s,h:' '+norm((X[s.name]||'')+' '+s.name)+' '}));return esIdx;}
function search(q,lim){lim=lim||40;q=String(q||'').trim();if(!q)return [];const out=new Map();
  const add=L0=>(L0||[]).forEach(s=>{if(s&&!out.has(s.id))out.set(s.id,s);});
  try{add(mcSearch(q,lim));}catch(e){}
  const en=toEn(q);if(en&&en!==norm(q)){try{add(mcSearch(en,lim));}catch(e){}}
  const toks=norm(q).split(/\s+/).filter(w=>w&&!STOP.has(w)).map(w=>w.replace(/(es|s)$/,''));
  if(toks.length&&window.EX_MAT_ES){esIndex().forEach(o=>{if(toks.every(tk=>o.h.includes(tk)))add([o.s]);});}
  return [...out.values()].slice(0,lim);}

/* ---------- state ---------- */
let CART=[];let FOR=[];let JOB={site:'',addr:''};let WHEN='Now';let SRC='deliver';let NOTE='';let PHOTOS=[];let PDFS=[],PDFS_BY='';let SPOKEN='';let FOUND=[];
const ck=()=>'p11cart_'+((M()||{}).id||'x');
function saveCart(){try{localStorage.setItem(ck(),JSON.stringify({c:CART,j:JOB,w:WHEN,s:SRC,n:NOTE,nw:NW,qt:QUOTE,ts:Date.now()}));}catch(e){}}
function loadCart(){try{const o=JSON.parse(localStorage.getItem(ck())||'null');if(o&&Date.now()-(o.ts||0)<3*86400000){CART=Array.isArray(o.c)?o.c:[];JOB=o.j||JOB;WHEN=o.w||WHEN;SRC=o.s||SRC;NOTE=o.n||'';try{if(o.nw&&typeof o.nw==='object'&&o.nw.day&&o.nw.time)NW=Object.assign(mkW(),o.nw,{strip:false});QUOTE=!!o.qt;}catch(e){}return true;}}catch(e){}return false;}
function clearCart(){CART=[];FOR=[];try{forQ='';}catch(e){}NOTE='';PHOTOS=[];PDFS=[];WHEN='Now';SRC='deliver';try{NW=mkW();QUOTE=false;}catch(e){}try{localStorage.removeItem(ck());}catch(e){}}
const cartN=()=>CART.length;
function cartGet(sid,name){return sid?CART.find(c=>c.sid===sid):CART.find(c=>!c.sid&&norm(c.name)===norm(name));}
function stepOf(s){return s&&isFt(s)?10:1;}
function addStock(sid,n){const s=gst(sid);if(!s)return;const c=cartGet(sid);const st=stepOf(s);if(c)c.n=(+c.n||0)+(n||st);else CART.push({sid,name:s.name,unit:s.unit||'pc',n:n||(isFt(s)?50:1)});saveCart();}
function addCustom(name,n,unit,desc,img){name=String(name||'').trim();if(!name)return;const c=cartGet(null,name);if(c&&!img)c.n=(+c.n||0)+(+n||1);else CART.push({sid:null,name,unit:unit||'pc',n:+n||1,cu:true,desc:desc||'',img:img||''});saveCart();}
function setQty(key,v){const c=CART.find(x=>(x.sid||'c:'+x.name)===key);if(!c)return;const n=Math.max(0,num(v)||0);if(!n)CART.splice(CART.indexOf(c),1);else c.n=n;saveCart();}

/* job: the crew's job today (or tomorrow) is filled in */
function dk(d){try{return dkey(d)}catch(e){const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}}
function crewSite(off){const m=M();if(!m||!m.crew)return '';try{const sl=mySchedDay(m,dk(new Date(Date.now()+off*86400000)));return sl&&sl.site||'';}catch(e){return ''}}
function defaultJob(){const a=crewSite(0);if(a)return {site:a,addr:'',sub:"Today's job"};const b=crewSite(1);if(b)return {site:b,addr:'',sub:"Tomorrow's job"};return {site:'',addr:''};}
const sName=id=>{try{return siteName(id)}catch(e){const s=(D.sites||[]).find(x=>x.id===id);return s?s.name:''}};
function phaseOf(id){try{const s=(D.sites||[]).find(x=>x.id===id);const p=window.EX_jobPhase?window.EX_jobPhase(s):(s&&s.phase);return p?String(p).replace(/^./,c=>c.toUpperCase()):''}catch(e){return ''}}

/* ---------- overlays ---------- */
let zTop=120;
function ovEl(id){let el=$(id);if(!el){el=document.createElement('div');el.id=id;el.className='ov hid p11ov p11';document.body.appendChild(el);}return el;}
function open(id,html,sheet){const el=ovEl(id);el.classList.toggle('p11sheet',!!sheet);el.innerHTML=html;el.style.zIndex=String(zTop++);if(el.classList.contains('hid'))show(id);if(sheet){el.onclick=e=>{if(e.target===el)close(id);};}return el;}
function close(id){const el=$(id);if(el&&!el.classList.contains('hid'))hide(id);}
function closeAll(){['m-p11g','m-p11h','m-p11b','m-p11c','m-p11d','m-p11e','m-p11f','m-p11j','m-p11k','m-p11o','m-p11x','m-p11m','m-p11p','m-p11z','m-p11w','m-p11q','m-p11n'].forEach(close);}
const opened=id=>{const el=$(id);return !!el&&!el.classList.contains('hid');};
function hdr(title,left,act){return '<div class="p11hdr"><button class="p11hb" onclick="'+(act||'')+'" aria-label="'+E(L('Back'))+'">'+I(left||'back',22,2)+'</button><h3>'+E(title)+'</h3><span class="p11hb"></span></div>';}
function stepper(key,n,st){const K=J(key);return '<div class="p11stp"><button onclick="P11.q(\''+K+'\','+(Math.max(0,(+n||0)-(st||1)))+')" aria-label="'+E(L('Less'))+'">'+I('minus',16,2.2)+'</button><input data-nomic="1" inputmode="decimal" value="'+E(fmt(n))+'" onchange="P11.q(\''+K+'\',this.value)" aria-label="'+E(L('How many'))+'"><button onclick="P11.q(\''+K+'\','+((+n||0)+(st||1))+')" aria-label="'+E(L('More'))+'">'+I('plus',16,2.2)+'</button></div>';}
function itemRow(s){const c=cartGet(s.id);const n=nmOf(s.name);const st=stepOf(s);
  return '<div class="p11it" data-sid="'+E(s.id)+'"><div class="p11w"><b>'+E(n.a)+'</b>'+(n.b?'<small>'+E(n.b)+'</small>':'')+garBadge(s)+'</div>'+(c?stepper(s.id,c.n,st):'<button class="p11add" onclick="P11.add(\''+J(s.id)+'\')" aria-label="'+E(L('Add'))+'">'+I('plus',17,2.2)+'</button>')+'</div>';}
function cartBar(){const n=cartN();return '<div class="p11foot"><button class="p11cart'+(n?'':' off')+'" onclick="P11.review()"><span class="p11cn">'+n+'</span>'+E(L('My list'))+'<span class="p11r">'+E(L('Review & send'))+' '+I('chev',16,2.2)+'</span></button></div>';}
function redraw(){if(opened('m-p11b'))P11.newReq(true);if(opened('m-p11c'))P11.all(true);if(opened('m-p11d'))P11.cat(curG,true);if(opened('m-p11f'))P11.review(true);if(opened('m-p11e'))drawE();if(opened('m-p11x'))P11.track(curT,true);try{if(ON()&&$('p11home'))home();}catch(e){}}

/* ---------- A: the Material page ---------- */
let tabA='open',whoA='mine',rAt=0;
function mineList(m){const all=D.mats||[];if(canHandleMat(m)&&whoA==='all')return all;
  return all.filter(x=>x.from===m.id||x.to===m.id||(x.collab||[]).includes(m.id)||(m.crew&&(D.emps||[]).some(e=>e.id===x.from&&e.crew===m.crew)));}
function stOf(r){try{return mcStatus(r)}catch(e){return r.status==='delivered'?'completed':r.status==='ordered'?'ordered':'requested'}}
function stepIx(r){if(r.got)return 4;const s=stOf(r);return s==='completed'?4:(s==='ready'||s==='partpicked')?3:(['ordered','preparing','partial'].includes(s))?2:1;}
function pillOf(r){if(r.quote)return ['Price only',r.qdone?'p11p-ok':'p11p-ask'];if(r.miss&&!r.got)return ['Missing','p11p-bad'];if(r.got)return ['All here','p11p-ok'];const s=stOf(r);
  return s==='completed'?['Done','p11p-ok']:s==='ready'?['Ready','p11p-ok']:s==='partpicked'?['Picked up','p11p-ok']:['ordered','preparing','partial'].includes(s)?[s==='ordered'?'Ordered':'Preparing','p11p-amb']:[s==='reviewing'?'Seen':'Asked','p11p-ask'];}
const isDone=r=>!!r.got||stOf(r)==='completed';
function srcL(r){const v=(()=>{try{return mcSrc(r)}catch(e){return r.src||'garage'}})();return v;}
function hintOf(r){const cs=(()=>{try{return liComments(r)}catch(e){return []}})();const last=cs[cs.length-1];
  if(r.quote)return r.qdone?[I('chk',15),L('The price is ready — look in the messages')]:[I('clock',15),L('Menachem is getting a price')];
  if(r.miss&&!r.got)return [I('alert',15),L('Missing at the job')];
  /* the message that carried a price ("Price is ready") is not repeated on the card in the list */
  if(last&&last.by!==(M()||{}).id&&!isDone(r)&&!(r.qdone&&Math.abs((+last.ts||0)-(+r.qdone.at||0))<10000))return [I('msg',15),E(nameOf(last.by).split(' ')[0])+': “'+E(String(last.text||'').slice(0,60))+'”'];
  const s=stepIx(r),v=srcL(r);
  if(s>=4)return [I('chk',15),L('Everything arrived')];
  if(s===3)return v==='garage'?[I('gar',15),L('Ready at the garage — pick up')]:v==='pickup'?[I('store',15),L('Ready at the store — pick up')]:[I('truck',15),L('Ready — on the way to the job')];
  if(s===2)return [I('clock',15),L('Menachem is getting it')];
  return [I('clock',15),L('Waiting for Menachem')];}
/* 12/14 Baruch: everyone else's Material page in the Electrix look (the logo bulb, the floating top box with the red line),
   in words what is happening, when it arrives, the time it is needed at the job. No prices and no supplier names here, ever. */
function topBox(inner,btns){let a={};try{a=(window.P31&&window.P31.art)||{};}catch(e){}
  return '<div class="p11top">'+(a.bg||'')+'<div class="p11topin"><div class="p11tt"><div class="p11wm">'+(a.bulb||'')+'<div>Electrix <span>'+E(L('Material'))+'</span></div></div><div class="p11tb">'+(btns||'')+'</div></div>'+(inner||'')+'</div></div>';}
function sameDay(a,b){return new Date(a).toDateString()===new Date(b).toDateString();}
function whenAt(ts,noTime){ts=+ts||0;if(!ts)return '';const d=new Date(ts),n=Date.now();let day;
  if(sameDay(ts,n))day=L('today');else if(sameDay(ts,n+86400000))day=L('tomorrow');
  else{const far=Math.abs(ts-n)>6*86400000||ts<n;   /* a day that passed is shown as a date: "Friday" would read as the coming Friday */try{day=d.toLocaleDateString(ES_ON()?'es':'en-US',far?{month:'short',day:'numeric'}:{weekday:'long'});}catch(e){day=d.toDateString();}}
  if(noTime!=='low')day=day.charAt(0).toUpperCase()+day.slice(1);if(noTime===true)return day;let tm='';try{tm=fmtT(ts);}catch(e){tm=d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});}return day+' '+tm;}
function arrOf(r){if(!r||isDone(r))return null;if(+r.etaAt>0)return ['Arrives',+r.etaAt,sameDay(r.etaAt,Date.now())?'ok':''];if(+r.needAt>0)return ['Needed at the job',+r.needAt,''];return null;}
function arrPill(r){const a=arrOf(r);return a?'<div class="p11arr"><span class="p11arp '+a[2]+'">'+E(L(a[0]))+' '+E(whenAt(a[1],'low'))+'</span></div>':'';}
function headline(op){const nq=op.filter(r=>r.quote).length;op=op.filter(r=>!r.quote);   /* a price-only request is never counted as on order or waiting */
  const n=k=>op.filter(k).length,nm=n(r=>r.miss&&!r.got),nt=n(r=>+r.etaAt>0&&sameDay(r.etaAt,Date.now())&&stepIx(r)>=2),no=n(r=>stepIx(r)>=2),nw=n(r=>stepIx(r)<2);
  const P=(k,x)=>L(k).replace('{n}',x),ord=P('{n} on order',no),wait=P('{n} waiting for Menachem',nw);let big,sub=[];
  if(nm){big=L('Something is missing');if(no)sub.push(ord);if(nw)sub.push(wait);}
  else if(nt){big=P(nt===1?'{n} delivery today':'{n} deliveries today',nt);if(no-nt>0)sub.push(P('{n} on order',no-nt));if(nw)sub.push(wait);}
  else if(no){big=ord;if(nw)sub.push(wait);}
  else if(nw){big=wait;}
  else big=L('Nothing open');
  if(nq){const qt=P(nq===1?'{n} price request':'{n} price requests',nq);if(!op.length)big=qt;else sub.push(qt);}
  return '<div class="p11gl"><h2>'+E(big)+'</h2>'+(sub.length?'<p>'+E(sub.join(' · '))+'</p>':'')+'</div>';}
function prog(n){let h='<div class="p11pr">';for(let i=0;i<4;i++)h+='<i class="'+(i<n?'on':'')+'"></i>';return h+'</div>';}
function whoName(id){const m=M();if(m&&id===m.id)return L('You');try{return nameOf(id).split(' ')[0]}catch(e){return ''}}
/* 1/1 (Baruch: "they only see one line of 40"): Purchasing can split one item between two suppliers (two lines with the same sp). On this page the parts are ONE row again with the whole amount, in the place of the first part. */
function p11Its(r){let its=[];try{its=liItems(r);}catch(e){return [];}const by={},out=[];
  its.forEach(i=>{if(!i.sp){out.push(i);return;}const g=by[i.sp];if(!g){const c=by[i.sp]=Object.assign({},i,{_n:num(i.q)||0,_pk:num(i.pk)||0});out.push(c);return;}
    g._n+=num(i.q)||0;g._pk+=num(i.pk)||0;g.q=String(Math.round(g._n*1e4)/1e4);if(g._pk>0)g.pk=g._pk;const open=x=>!x.done&&!((num(x.pk)||0)>0);
    if(open(i)){if(i.bo)g.bo=true;if(i.eta&&(g.done||!g.eta||i.eta>g.eta))g.eta=i.eta;}g.done=!!(g.done&&i.done);if(i.ai==='unsure')g.ai='unsure';});
  return out;}
function reqCard(r){const its=p11Its(r);const p=pillOf(r);const h=hintOf(r);
  return '<button class="p11card p11rq" onclick="P11.track(\''+J(r.id)+'\')"><div class="p11rt"><b>'+E(sName(r.site)||r.addr||L('No job picked'))+'</b><span class="p11pill '+p[1]+'">'+E(L(p[0]))+'</span></div>'
   +'<div class="p11meta">'+its.length+' '+E(L(its.length===1?'item':'items'))+' · '+E(whoName(r.from))+' · '+E((()=>{try{return when(r.ts)}catch(e){return ''}})())+'</div>'+(r.quote?'':prog(stepIx(r))+arrPill(r))+'<div class="p11hint">'+h[0]+'<span>'+h[1]+'</span></div></button>';}
function home(){const m=M();const pg=$('pg-mat');if(!pg)return;if(!ON(m)){try{renderMat();}catch(e){}return;}   /* Menachem: back to his own page */
  pg.classList.add('p11on','p11');let el=$('p11home');if(!el){el=document.createElement('div');el.id='p11home';pg.appendChild(el);}
  esLoad();const L0=mineList(m);const op=L0.filter(r=>!isDone(r)),dn=L0.filter(isDone);const list=(tabA==='open'?op:dn).slice().sort((a,b)=>(b.ts||0)-(a.ts||0));
  const tabs='<div class="p11tabs"><button class="'+(tabA==='open'?'on':'')+'" onclick="P11.tab(\'open\')">'+E(L('Open'))+' '+op.length+'</button><button class="'+(tabA==='done'?'on':'')+'" onclick="P11.tab(\'done\')">'+E(L('Done'))+'</button>'
    +(canHandleMat(m)?'<button class="'+(whoA==='all'?'on2':'')+'" onclick="P11.who(\''+(whoA==='all'?'mine':'all')+'\')">'+E(L(whoA==='all'?'Everyone':'Mine'))+' ⇄</button>':'')
    +'<button id="p11garbtn" onclick="P11.garage()">'+E(L('Garage'))+'</button></div>';
  let door='';try{door=P17.door('P11.newReq()',cartN());}catch(e){}   /* 12/25: owner, managers, office — "Tell the counter" + "Pick the items myself" at the top, in place of the pinned New request */
  let h=topBox(tabs+headline(op))+door;
  {let mgr=false;try{mgr=mcIsMgr(m);}catch(e){}
   h+='<div class="p11acts">'+(mgr?'<button class="p11act" onclick="mcManOpen()"><span class="p11ic">'+I('list',19)+'</span><span>'+E(L('Manage Materials'))+'</span>'+I('chev',16,2)+'</button>':'')+'</div>';}
  h+=list.length?list.slice(0,tabA==='done'?40:200).map(reqCard).join(''):'<div class="p11empty">'+I('box',30,1.5)+'<div>'+E(L(tabA==='open'?'Nothing open.':'Nothing done yet.'))+'</div>'+(tabA==='open'&&!door?'<small>'+E(L('Tap New request to ask for material.'))+'</small>':'')+'</div>';
  if(!door)h+='<div class="p11newwrap"><button class="p11btn p11red" id="p11new" onclick="P11.newReq()">'+I('plus',19,2.4)+E(L('New request'))+(cartN()?' <span class="p11cn2">'+cartN()+'</span>':'')+'</button></div>';
  el.innerHTML=h;rAt=Date.now();requestAnimationFrame(fitNew);}
/* the pinned New request button leaves room for the app's round buttons at the bottom right (menu, +) */
function fitNew(){const w=document.querySelector('#p11home .p11newwrap');if(!w)return;let left=innerWidth;
  ['p7fm','p2fab'].forEach(id=>{const b=$(id);if(!b)return;const r=b.getBoundingClientRect();if(r.width&&r.bottom>innerHeight-130&&getComputedStyle(b).display!=='none'&&getComputedStyle(b).visibility!=='hidden')left=Math.min(left,r.left);});
  w.style.right=(left<innerWidth?Math.max(16,innerWidth-left+10):16)+'px';}
window.addEventListener('resize',()=>{try{fitNew();}catch(e){}});
P11.tab=v=>{tabA=v;home();};P11.who=v=>{whoA=v;home();};

/* ---------- B: new request ---------- */
let bq='';
function myUsual(){const m=M();const c={};(D.mats||[]).forEach(r=>{if(!r||r.from!==m.id)return;(()=>{try{return liItems(r)}catch(e){return []}})().forEach(i=>{if(i.sid){const s=gst(i.sid);if(s&&vis(s))c[s.id]=(c[s.id]||0)+1;}});});
  let L0=Object.keys(c).sort((a,b)=>c[b]-c[a]).map(gst).filter(Boolean).slice(0,8);
  if(L0.length<6){try{mcFrequent().forEach(s=>{if(L0.length<8&&!L0.includes(s))L0.push(s);});}catch(e){}}
  return L0;}
function jobCard(){const nm=JOB.site?sName(JOB.site):JOB.addr;const sub=JOB.site?[L(JOB.sub||"Today's job"),phaseOf(JOB.site)].filter(Boolean).join(' · '):JOB.stock?L('For the garage, not a job'):JOB.addr?L('Use this address'):L('Which job?');
  return '<button class="p11job" onclick="P11.jobPick()"><span class="p11ji">'+I(JOB.stock&&!JOB.site?'box':'pin',19)+'</span><span class="p11w"><b>'+E(nm||L('Pick the job'))+'</b><small>'+E(sub)+'</small></span><span class="p11lnk">'+E(L('Change'))+'</span></button>';}
function kitsH(){const ORD=Object.keys(KSH);const T=(D.mtpl||[]).filter(x=>x&&(x.items||[]).length).sort((a,b)=>{const i=ORD.indexOf(a.name),j=ORD.indexOf(b.name);return (i<0?99:i)-(j<0?99:j);});if(!T.length)return '';
  return '<div class="p11sec">'+E(L('Kits'))+'</div><div class="p11kits">'+T.map(x=>'<button class="p11kit" onclick="P11.kit(\''+J(x.id)+'\')">'+I('kit',17)+'<span><b>'+E(kitName(x))+'</b><small>'+(x.items||[]).length+' '+E(L('items'))+'</small></span></button>').join('')+'</div>';}
const KSH={'Residential rough-in':['Rough-in','Rough'],'Residential finish':['Finish','Finish'],'Service upgrade (200A)':['Service','Servicio'],'Complete house (rough + finish)':['Whole house','Casa completa'],'Apartment (one unit)':['Apartment','Apartamento'],'Renovation (old work)':['Old work','Old work'],'Panel replacement':['Panel swap','Cambio de panel'],'Commercial job (light commercial)':['Commercial','Comercial']};
function kitName(x){const n=String(x.name||'');const k=KSH[n];return k?k[ES_ON()?1:0]:n;}
function kitFull(x){const n=String(x.name||'');if(!ES_ON())return n;return ({'Residential rough-in':'Rough residencial','Residential finish':'Finish residencial','Complete house (rough + finish)':'Casa completa (rough + finish)','Apartment (one unit)':'Apartamento (una unidad)','Renovation (old work)':'Renovación (old work)','Service upgrade (200A)':'Cambio de servicio (200A)','Panel replacement':'Cambio de panel','Commercial job (light commercial)':'Trabajo comercial (ligero)'})[n]||n;}
P11.grow=el=>{try{el.style.height='auto';el.style.height=Math.max(48,Math.min(el.scrollHeight+2,Math.round(window.innerHeight*0.46)))+'px';}catch(e){}};
function listBox(val){return '<div class="p11srch p11ta p11big">'+I('srch',18)+'<textarea id="p11bq" class="p11in" rows="2" data-nomic="1" autocomplete="off" autocapitalize="off" placeholder="'+E(L('Search one item — or type your whole list: 40 1 gang boxes, 3 rolls 12/2…'))+'" oninput="P11.grow(this);P11.find(this.value,\'p11bq\')">'+E(val||'')+'</textarea><button class="p11mic" onclick="P11.dict(\'p11bq\')" aria-label="'+E(L('Say it'))+'">'+I('mic',18)+'</button></div>';}
function searchBox(id,ph,val){return '<div class="p11srch">'+I('srch',18)+'<input id="'+id+'" class="p11in" type="text" inputmode="search" enterkeyhint="search" data-nomic="1" autocomplete="off" placeholder="'+E(ph)+'" value="'+E(val||'')+'" oninput="P11.find(this.value,\''+id+'\')"><button class="p11mic" onclick="P11.dict(\''+id+'\')" aria-label="'+E(L('Say it'))+'">'+I('mic',18)+'</button></div>';}
function resultsH(q){const R=search(q,40);return R.length?'<div class="p11list">'+R.map(itemRow).join('')+'</div>'+(R.some(s=>gq(s)>0)?'<div class="p11gnote">'+I('gar',18)+'<span>'+E(L("It's in the garage — go pick it up and tap Took, instead of asking Menachem."))+'</span></div>':''):'<div class="p11empty sm">'+E(L('Nothing found'))+'<button class="p11btn p11ghost" onclick="P11.custom(\''+J(q)+'\')">'+I('pen',17)+E(L('Something else'))+': '+E(q)+'</button></div>';}
P11.newReq=function(re){const m=M();if(!m)return;esLoad();
  if(!re){if(!loadCart()||(!JOB.site&&!JOB.addr)){const d=defaultJob();if(!JOB.site&&!JOB.addr)JOB=d;}else if(!CART.length){JOB=defaultJob();}}
  const body=hdr(L('New request'),'x',"P11.closeNew()")+'<div class="p11body">'+jobCard()
   +'<div class="p11trio p11duo"><button onclick="P11.say()"><span class="p11ic">'+I('mic',21)+'</span>'+E(L('Say it'))+'</button><button onclick="P11.again()"><span class="p11ic">'+I('rep',21)+'</span>'+E(L('Order again'))+'</button></div>'
   +kitsH()+'<div style="margin-top:14px">'+listBox(bq)+'</div><div id="p11bres">'+(bq&&bList&&FOUND.length?'':(bq?resultsH(bq):usualH()))+'</div>'
   +'<button class="p11link" onclick="P11.all()">'+E(L('Browse all materials'))+'</button><div style="height:110px"></div></div>'+cartBar();
  const sc=re&&$('m-p11b')?($('m-p11b').querySelector('.p11body')||{}).scrollTop:0;open('m-p11b',body);if(bq&&bList&&FOUND.length)drawBL();{const ta=$('p11bq');if(ta)P11.grow(ta);}if(sc){const b=$('m-p11b').querySelector('.p11body');if(b)b.scrollTop=sc;}};
function usualH(){const U=myUsual();return U.length?'<div class="p11sec">'+E(L('My usual'))+'</div><div class="p11list">'+U.map(itemRow).join('')+'</div>':'';}
P11.closeNew=()=>{saveCart();close('m-p11b');try{home();}catch(e){}};
let findT=null;
P11.find=(v,id)=>{clearTimeout(findT);findT=setTimeout(()=>{if(id==='p11bq'){bq=v;const el=$('p11bres');if(isList(v)){readList(v);return;}bList=false;bSeq++;if(el)el.innerHTML=v.trim()?resultsH(v):usualH();}else if(id==='p11cq'){cq=v;const el=$('p11cres');if(el)el.innerHTML=v.trim()?resultsH(v):tilesH();}else if(id==='p11dq'){dq=v;drawD();}else if(id==='p11gq'){gQ=v;gN=120;drawG();}},id==='p11bq'&&/[,\n]|\d\s/.test(v)?420:140);};
P11.add=sid=>{addStock(sid);refreshRows(sid);};
P11.q=(key,v)=>{if(!CART.find(x=>(x.sid||'c:'+x.name)===key)&&gst(key)){addStock(key,num(v)||0);}else setQty(key,v);refreshRows(key);if(opened('m-p11f'))P11.review(true);};
function refreshRows(sid){document.querySelectorAll('.p11it[data-sid="'+(window.CSS&&CSS.escape?CSS.escape(sid):sid)+'"]').forEach(row=>{const s=gst(sid);if(s){const tmp=document.createElement('div');tmp.innerHTML=itemRow(s);row.replaceWith(tmp.firstChild);}});
  document.querySelectorAll('.p11foot').forEach(f=>{const tmp=document.createElement('div');tmp.innerHTML=cartBar();f.replaceWith(tmp.firstChild);});}

/* job picker */
P11.jobPick=function(){const m=M();const today=crewSite(0),tom=crewSite(1);const seen=new Set();let top=[];
  if(today){top.push([today,L("Today's job")]);seen.add(today);}if(tom&&!seen.has(tom)){top.push([tom,L("Tomorrow's job")]);seen.add(tom);}
  const h=hdr(L('Which job?'),'x',"P11.close('m-p11j')")+'<div class="p11body">'+(top.length?'<div class="p11list">'+top.map(([id,sub])=>'<button class="p11it p11pick" onclick="P11.setJob(\''+J(id)+'\',\''+J(sub)+'\')"><span class="p11ji">'+I('pin',18)+'</span><div class="p11w"><b>'+E(sName(id))+'</b><small>'+E(sub)+'</small></div></button>').join('')+'</div>':'')
   +(canQ(m)?'<div class="p11list" style="margin-top:'+(top.length?10:0)+'px"><button class="p11it p11pick" id="p11jstock" onclick="P11.setStock()"><span class="p11ji">'+I('box',18)+'</span><div class="p11w"><b>'+E(L('Stock'))+'</b><small>'+E(L('For the garage, not a job'))+'</small></div></button></div>':'')
   +'<div style="margin-top:12px" class="p11srch">'+I('srch',18)+'<input id="p11jq" class="p11in" placeholder="'+E(L('Search a job or type an address'))+'" oninput="P11.jobFind(this.value)"></div><div id="p11jres"></div></div>';
  open('m-p11j',h);P11.jobFind('');};
/* Stock instead of a job (office, Purchasing, owner, site managers): an address-only request named "Stock", marked stock:1 */
P11.setStock=()=>{JOB={site:'',addr:'Stock',stock:1};saveCart();close('m-p11j');if(opened('m-p11b'))P11.newReq(true);if(opened('m-p11f'))P11.review(true);};
P11.jobFind=function(q){const el=$('p11jres');if(!el)return;q=norm(q).trim();let L0=[];try{L0=(typeof visSites==='function'?visSites():liveSites());}catch(e){L0=D.sites||[];}
  const skip=q?new Set():new Set([crewSite(0),crewSite(1)]);L0=L0.filter(s=>s&&!skip.has(s.id)&&(!q||norm(s.name).includes(q))).filter(s=>q||['active','roughdone','inspection','ready','upcoming',undefined].includes(s.stage)).slice(0,40);
  el.innerHTML='<div class="p11list" style="margin-top:10px">'+L0.map(s=>'<button class="p11it p11pick" onclick="P11.setJob(\''+J(s.id)+'\',\'\')"><span class="p11ji">'+I('pin',18)+'</span><div class="p11w"><b>'+E(s.name)+'</b></div></button>').join('')
   +(q?'<button class="p11it p11pick" onclick="P11.setAddr()"><span class="p11ji">'+I('pen',18)+'</span><div class="p11w"><b>'+E(($('p11jq')||{}).value||'')+'</b><small>'+E(L('Use this address'))+'</small></div></button>':'')+'</div>';};
P11.setJob=(id,sub)=>{JOB={site:id,addr:'',sub:sub===L("Tomorrow's job")?"Tomorrow's job":sub?"Today's job":''};saveCart();close('m-p11j');if(opened('m-p11b'))P11.newReq(true);if(opened('m-p11f'))P11.review(true);};
P11.setAddr=()=>{const v=(($('p11jq')||{}).value||'').trim();if(!v)return;JOB={site:'',addr:v};saveCart();close('m-p11j');if(opened('m-p11b'))P11.newReq(true);if(opened('m-p11f'))P11.review(true);};
P11.close=close;

/* order again: the items of my last request (or my crew's) */
P11.again=function(){const m=M();const L0=(D.mats||[]).filter(r=>r&&r.from===m.id).sort((a,b)=>(b.ts||0)-(a.ts||0));let r=L0[0];
  if(!r&&m.crew)r=(D.mats||[]).filter(x=>x&&(D.emps||[]).some(e=>e.id===x.from&&e.crew===m.crew)).sort((a,b)=>(b.ts||0)-(a.ts||0))[0];
  if(!r){toast(L('Nothing to order again yet'));return;}let n=0;(()=>{try{return liItems(r)}catch(e){return []}})().forEach(i=>{const q=num(i.q)||1;if(i.sid&&gst(i.sid)){const c=cartGet(i.sid);if(c)c.n=Math.max(+c.n||0,q);else CART.push({sid:i.sid,name:gst(i.sid).name,unit:i.u||gst(i.sid).unit||'pc',n:q});n++;}else if(i.t){addCustom(i.t,q,i.u,i.desc);n++;}});
  saveCart();toast('↻ '+n+' '+L('items')+' '+L('added'),'green');P11.newReq(true);};

/* kits */
let kitSel=null;
P11.kit=function(id){const x=(D.mtpl||[]).find(y=>y.id===id);if(!x)return;kitSel={id,rows:(x.items||[]).map(it=>{const s=it.sid?gst(it.sid):null;return {sid:s&&vis(s)?s.id:null,name:s?s.name:it.t,unit:it.u||(s&&s.unit)||'pc',n:num(it.q)||1,on:true};}).filter(r=>r.name)};drawKit();};
function drawKit(){const x=(D.mtpl||[]).find(y=>y.id===kitSel.id)||{};const n=kitSel.rows.filter(r=>r.on).length;
  const h=hdr(kitFull(x),'back',"P11.close('m-p11k')")+'<div class="p11body"><div class="p11meta" style="margin:0 2px 10px">'+E(L("Uncheck what you don't need, change amounts"))+'</div><div class="p11list">'+kitSel.rows.map((r,i)=>{const nm=nmOf(r.name);
    return '<div class="p11it'+(r.on?'':' dim')+'"><button class="p11ck'+(r.on?' on':'')+'" onclick="P11.kitT('+i+')" aria-label="✓">'+(r.on?I('chk',15,2.6):'')+'</button><div class="p11w"><b>'+E(nm.a)+'</b>'+(nm.b?'<small>'+E(nm.b)+'</small>':'')+'</div><div class="p11stp"><button onclick="P11.kitQ('+i+','+Math.max(0,r.n-1)+')">'+I('minus',16,2.2)+'</button><input data-nomic="1" inputmode="decimal" value="'+E(fmt(r.n))+'" onchange="P11.kitQ('+i+',this.value)"><button onclick="P11.kitQ('+i+','+(r.n+1)+')">'+I('plus',16,2.2)+'</button></div></div>';}).join('')+'</div><div style="height:100px"></div></div>'
   +'<div class="p11foot"><button class="p11btn" onclick="P11.kitAdd()"'+(n?'':' disabled')+'>'+E(L('Add {n} to my list').replace('{n}',n))+'</button></div>';
  open('m-p11k',h);}
P11.kitT=i=>{kitSel.rows[i].on=!kitSel.rows[i].on;drawKit();};P11.kitQ=(i,v)=>{kitSel.rows[i].n=Math.max(0,num(v)||0);if(!kitSel.rows[i].n)kitSel.rows[i].on=false;drawKit();};
P11.kitAdd=()=>{let n=0;kitSel.rows.filter(r=>r.on&&r.n>0).forEach(r=>{if(r.sid){const c=cartGet(r.sid);if(c)c.n=(+c.n||0)+r.n;else CART.push({sid:r.sid,name:r.name,unit:r.unit,n:r.n});}else addCustom(r.name,r.n,r.unit);n++;});saveCart();close('m-p11k');toast('+ '+n+' '+L('items'),'green');P11.newReq(true);};

/* ---------- C + D: browse ---------- */
let cq='',dq='',curG='wire';
function tilesH(){const G=groups();return '<div class="p11sec">'+E(L('Categories'))+'</div><div class="p11grid">'+GROUPS.map(g=>'<button class="p11tile" onclick="P11.cat(\''+g[0]+'\')"><span class="p11ic">'+I(g[3],20)+'</span><b>'+E(L(g[1]))+'</b><small>'+E(GSUB[g[0]]?L(GSUB[g[0]]):G[g[0]].length+' '+L('items'))+'</small></button>').join('')
  +'<button class="p11tile" onclick="P11.custom(\'\')"><span class="p11ic">'+I('pen',20)+'</span><b>'+E(L('Something else'))+'</b><small>'+E(L('Type it, add a photo'))+'</small></button></div>';}
P11.all=function(re){const h=hdr(L('All materials'),'back',"P11.close('m-p11c')")+'<div class="p11body">'+searchBox('p11cq',L('Search all materials'),cq)+'<div id="p11cres">'+(cq?resultsH(cq):tilesH())+'</div><div style="height:110px"></div></div>'+cartBar();open('m-p11c',h);};
P11.cat=function(g,re){curG=g||curG;if(!re)dq='';const gi=GROUPS.find(x=>x[0]===curG)||GROUPS[0];
  const rail='<div class="p11rail"><button class="'+(curG==='usual'?'on':'')+'" onclick="P11.cat(\'usual\')">'+I('star',20)+'<span>'+E(L('My usual'))+'</span></button>'+GROUPS.map(x=>'<button class="'+(x[0]===curG?'on':'')+'" onclick="P11.cat(\''+x[0]+'\')">'+I(x[3],20)+'<span>'+E(L(x[2]))+'</span></button>').join('')+'</div>';
  const title=curG==='usual'?L('My usual'):L(gi[1]);
  const h=hdr(title,'back',"P11.close('m-p11d')")+'<div class="p11dtop">'+searchBox('p11dq',(ES_ON()?'Buscar en ':'Search ')+title.toLowerCase(),dq)+'</div><div class="p11dwrap">'+rail+'<div class="p11right" id="p11dright"></div></div>'+cartBar().replace('p11foot','p11foot p11footd');
  open('m-p11d',h);drawD();};
function drawD(){const el=$('p11dright');if(!el)return;let L0=curG==='usual'?myUsual():(groups()[curG]||[]);
  if(dq.trim()){const ids=new Set(search(dq,400).map(s=>s.id));L0=L0.filter(s=>ids.has(s.id));}
  if(curG==='usual'){el.innerHTML=L0.length?L0.map(itemRow).join(''):'<div class="p11empty sm">'+E(L('Nothing found'))+'</div>';el.scrollTop=0;return;}
  const by={};L0.forEach(s=>{const c=s.cat||'Other';(by[c]=by[c]||[]).push(s);});const cats=Object.keys(by).sort((a,b)=>by[b].length-by[a].length);
  el.innerHTML=cats.length?cats.map(c=>'<div class="p11sec">'+E(catL(c))+'</div>'+by[c].sort(srt).slice(0,dq?400:250).map(itemRow).join('')).join('')+'<div style="height:110px"></div>':'<div class="p11empty sm">'+E(L('Nothing found'))+'</div>';el.scrollTop=0;}

/* something else (custom) */
let cuImg='';
P11.custom=function(q){cuImg='';const h='<div class="p11sh"><div class="p11grab"></div><h2>'+E(L('Something else'))+'</h2>'
  +'<label class="p11lbl">'+E(L('What is it?'))+'</label><input id="p11oN" class="p11in p11box" value="'+E(q||'')+'">'
  +'<label class="p11lbl">'+E(L('How many'))+'</label><div style="display:flex;gap:8px"><input id="p11oQ" data-nomic="1" class="p11in p11box" inputmode="decimal" value="1" style="width:100px"><select id="p11oU" class="p11in p11box">'+['pc','ft','coil','roll','box','pack','bag','stick','reel'].map(u=>'<option value="'+u+'">'+E(L(u))+'</option>').join('')+'</select></div>'
  +'<label class="p11lbl">'+E(L('Description (optional)'))+'</label><input id="p11oD" class="p11in p11box">'
  +'<label class="p11btn p11ghost" style="margin-top:12px">'+I('cam',18)+E(L('Add a photo'))+'<input type="file" accept="image/*" hidden onchange="P11.cuPhoto(this)"></label><div id="p11oP"></div>'
  +'<button class="p11btn" style="margin-top:12px" onclick="P11.cuAdd()">'+E(L('Add to my list'))+'</button></div>';
  open('m-p11o',h,true);setTimeout(()=>{const i=$('p11oN');if(i&&!q)i.focus();},80);};
P11.cuPhoto=inp=>{const f=(inp.files||[])[0];if(!f)return;shrink(f,d=>{cuImg=d;const p=$('p11oP');if(p)p.innerHTML='<img src="'+E(d)+'" class="p11thumbimg">';});};
P11.cuAdd=()=>{const n=(($('p11oN')||{}).value||'').trim();if(!n)return;addCustom(n,num($('p11oQ').value)||1,$('p11oU').value,($('p11oD')||{}).value||'',cuImg);close('m-p11o');toast('+ '+n,'green');redraw();};

/* ---------- E: say it / photo ---------- */
let rec=null,listening=false,eMode='say';
P11.say=function(){bList=false;bSeq++;eMode='say';eType=false;SPOKEN='';FOUND=[];eNote='';ePhoto='';drawE(true);setTimeout(()=>P11.listen(),150);};
let eType=false,ePhoto='',eBusy=false,eNote='';
function foundH(){return '<div class="p11sec">'+E(L('Found'))+' '+FOUND.length+' — '+E(L('fix anything that is off'))+'</div><div class="p11list">'+FOUND.map((f,i)=>{
     if(f.sid){const nm=nmOf(gst(f.sid).name);return '<div class="p11it'+(f.on===false?' dim':'')+'"><div class="p11w" onclick="P11.alt('+i+')"><b>'+E(nm.a)+'</b>'+(nm.b?'<small>'+E(nm.b)+'</small>':'')+'</div><div class="p11stp"><button onclick="P11.fq('+i+','+Math.max(0,f.n-1)+')">'+I('minus',16,2.2)+'</button><input data-nomic="1" inputmode="decimal" value="'+E(fmt(f.n))+'" onchange="P11.fq('+i+',this.value)"><button onclick="P11.fq('+i+','+(f.n+1)+')">'+I('plus',16,2.2)+'</button></div></div>'+(f.open?altH(i):'');}
     return '<div class="p11it p11warn"><div class="p11w" onclick="P11.alt('+i+')"><b>'+E(f.said)+'?</b><small>'+E(L('Not sure — tap to pick the right one'))+'</small></div><span class="p11wi">'+I('alert',20)+'</span></div>'+(f.open?altH(i):'');}).join('')+'</div>';}
// Baruch 12/2 (M1): type the whole list in the search box of New request — "40 1 gang boxes, 3 rolls 12/2, 20 mud rings" — and it is read right there
let bList=false,bAi=false,bSeq=0;
const reFound=()=>{drawE();if(bList&&opened('m-p11b'))drawBL();};
function isList(v){v=String(v||'');if(!v.trim())return false;let P=[];try{P=parse(v);}catch(e){}if(P.length>=2)return true;if(P.length===1&&P[0].q>1&&/\s/.test(v.trim())&&!search(v,3).length)return true;return false;}
function drawBL(){const el=$('p11bres');if(!el)return;const n=FOUND.filter(f=>f.on!==false&&f.n).length;
  el.innerHTML=(FOUND.length?foundH():'')+(bAi?'<div class="p11meta" style="margin:8px 2px"><span class="p11spin sm"></span> '+E(L('Reading your list…'))+'</div>':'')+(n?'<button class="p11btn" style="margin-top:12px" onclick="P11.bAdd()">'+E(L('Add {n} to my list').replace('{n}',n))+'</button>':'');}
function readList(v){const my=++bSeq;bList=true;SPOKEN=v;FOUND=parse(v).map(matchOne);bAi=false;drawBL();aiFix(()=>my===bSeq&&bList,()=>{if(my===bSeq&&bList&&opened('m-p11b'))drawBL();});}
P11.bAdd=()=>{let n=0;FOUND.forEach(f=>{if(f.on===false||!f.n)return;if(f.sid)addStock(f.sid,f.n);else addCustom(f.said,f.n,f.unit||'pc');n++;});saveCart();bList=false;bSeq++;FOUND=[];SPOKEN='';bq='';if(n)toast('+ '+n+' '+L('items'),'green');P11.newReq(true);};
// Baruch 12/2 ("turn on the AI for that"): every typed line goes to the AI once, each with the closest items from OUR catalog — it can only
// pick one of those, or say it is not sure. Until it answers (and if it cannot be reached) the word matcher's picks are shown.
async function aiFix(still,done){const U=FOUND.map((f,i)=>({f,i})).filter(x=>!x.f.fixed&&!x.f.keep);if(!U.length)return;let sample=null;try{sample=window.claude&&window.claude.use?await window.claude.use('sample'):null;}catch(e){}if(!sample||!sample.json)return;
  const F0=FOUND;bAi=true;eBusyAi=true;done();
  try{let fq={};try{fq=matFreq2();}catch(e){}
    const lines=U.map(x=>{const seen=new Set();const C=[];const add=(L0,cap)=>(L0||[]).forEach(c=>{if(c&&!seen.has(c.id)&&C.length<cap){seen.add(c.id);C.push(c);}});add(x.f.alts,10);try{add(search(toEn(x.f.said),20),24);String(x.f.said).split(/\s+/).filter(w=>w.length>2&&!/^(box|boxes|rolls?|coils?|bags?|packs?|cajas?|rollos?)$/.test(w)).forEach(w=>add(search(toEn(w),10),30));}catch(e){}x.C=C;
      return 'LINE '+x.i+': "'+x.f.said+'" (amount '+x.f.n+')\n'+C.map(c=>'  '+c.id+' = '+c.name+(fq[c.id]?' [ordered '+fq[c.id]+'x]':'')).join('\n');}).join('\n\n');
    const prompt='An electrician at a residential electrical contractor typed a material list. For each LINE pick the ONE catalog item (by its id) that he means, only from the choices listed under that line. He writes in trade slang, short forms and typos, sometimes Spanish or Yiddish words. When he does not say more, he means the plain everyday version: a "1 gang box" is the new-work plastic box, "rolls" or "coils" of 12/2 or 14/2 is NM-B Romex in a 250ft coil, a "mud ring" goes on a 4" square box, devices are white, and an item marked [ordered Nx] is one this company orders often. If none of the choices is clearly what he means, or two are equally likely and it matters, use null — never guess. Answer with JSON only, no other text: [{"line":<number>,"id":"<id or null>"}]\n\n'+lines;
    const r=await Promise.race([sample.json(prompt,{modelTier:'quick'}),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),10000))]);
    if(FOUND===F0&&still()&&Array.isArray(r))r.forEach(a=>{const x=U.find(y=>y.i===+a.line);if(!x||x.f.fixed||x.f.keep)return;const c=a.id?x.C.find(c=>c.id===a.id):null;if(c&&gst(c.id)){x.f.sid=c.id;x.f.on=true;}else if(a.id===null){x.f.sid=null;}x.f.ai=true;});
  }catch(e){}
  bAi=false;eBusyAi=false;done();}
function matFreq2(){const fq={};(D.mats||[]).slice(0,800).forEach(r=>{try{(liItems(r)||[]).forEach(i=>{if(i.sid)fq[i.sid]=(fq[i.sid]||0)+1;});}catch(e){}});return fq;}
let eBusyAi=false;
function drawE(force){if(!force&&!opened('m-p11e'))return;const n=FOUND.filter(f=>f.on!==false).length;const res=FOUND.length||(SPOKEN&&!listening);
  let h=hdr(L(res?'Check the list':'Say it'),'back',"P11.stopE()")+'<div class="p11body">';
  if(!res&&!eBusy){/* listening (approved idea 4): one big mic */
    h+='<div class="p11listen"><button class="p11bigmic'+(listening?' on':'')+'" onclick="P11.listen()" aria-label="'+E(L('Say it'))+'">'+I('mic',44,1.7)+'</button><div class="p11lt">'+E(listening?L('Listening…'):L('Tap to talk'))+'</div><div class="p11meta p11lq">'+(SPOKEN?'“'+E(SPOKEN)+'”':E(L('Say what you need, e.g. “40 1-gang boxes, 3 rolls of 12/2”')))+'</div>'+(listening?'<div class="p11meta">'+E(L('Tap when you finish'))+'</div>':'')+'</div>';}
  else{h+='<div class="p11said"><span class="p11ic sm">'+I('mic',18)+'</span><div class="p11w"><small>'+E(L('You said'))+'</small><q>“'+E(SPOKEN)+'”</q></div><button class="p11hb" onclick="P11.again2()" aria-label="'+E(L('Say it again'))+'">'+I('rep',18)+'</button></div>';}
  if(eType||(!res&&!listening))h+='<div class="p11srch p11ta">'+I('pen',18)+'<textarea id="p11et" data-nomic="1" class="p11in" rows="2" placeholder="'+E(L('Or type it here'))+'">'+E(eType?SPOKEN:'')+'</textarea><button class="p11mini" onclick="P11.readText()">'+E(L('Read it'))+'</button></div>';
  else if(res)h+='<button class="p11quiet" onclick="P11.typeIt()">'+I('pen',14)+E(L('Type it instead'))+'</button>';
  if(eBusy)h+='<div class="p11empty sm"><span class="p11spin"></span></div>';
  if(eBusyAi&&!bList)h+='<div class="p11meta" style="margin:8px 2px">'+E(L('Reading your list…'))+'</div>';
  if(FOUND.length)h+=foundH();
  h+='<div style="height:110px"></div></div>'+(n?'<div class="p11foot"><button class="p11btn" onclick="P11.eAdd()">'+E(L('Add {n} to my list').replace('{n}',n))+'</button></div>':'');
  open('m-p11e',h);}
P11.typeIt=()=>{eType=true;drawE();setTimeout(()=>{const t=$('p11et');if(t)t.focus();},60);};
P11.again2=()=>{eType=false;SPOKEN='';FOUND=[];drawE();P11.listen();};
function altH(i){const f=FOUND[i];const A=(f.alts||[]).slice(0,6);return '<div class="p11alts"><div class="p11meta">'+E(L('Pick the right one'))+'</div>'+A.map(s=>'<button onclick="P11.pickAlt('+i+',\''+J(s.id)+'\')">'+E(nmOf(s.name).a)+'</button>').join('')+'<button class="p11k" onclick="P11.keepAs('+i+')">'+E(L('Keep as written'))+': “'+E(f.said)+'”</button></div>';}
P11.alt=i=>{FOUND[i].open=!FOUND[i].open;reFound();};
P11.pickAlt=(i,sid)=>{FOUND[i].sid=sid;FOUND[i].fixed=true;FOUND[i].open=false;FOUND[i].on=true;reFound();};
P11.keepAs=i=>{FOUND[i].sid=null;FOUND[i].keep=true;FOUND[i].open=false;FOUND[i].on=true;reFound();};
P11.fq=(i,v)=>{FOUND[i].n=Math.max(0,num(v)||0);FOUND[i].on=FOUND[i].n>0;reFound();};
P11.stopE=()=>{try{if(rec&&listening)rec.abort();}catch(e){}listening=false;close('m-p11e');};
P11.eAdd=()=>{try{if(rec&&listening)rec.abort();}catch(e){}listening=false;let n=0;FOUND.forEach(f=>{if(f.on===false||!f.n)return;if(f.sid)addStock(f.sid,f.n);else addCustom(f.said,f.n,f.unit||'pc');n++;});saveCart();close('m-p11e');if(n)toast('+ '+n+' '+L('items'),'green');else if(PHOTOS.length)toast(L('The photo is attached to your request.'),'green');redraw();};
P11.listen=function(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast(L("Voice doesn't work on this phone — type it or use the keyboard mic."));const ta=$('p11et');if(ta)ta.focus();return;}
  if(listening&&rec){try{rec.stop();}catch(e){}return;}
  rec=new SR();rec.lang=ES_ON()?'es-US':'en-US';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=1;let fin='';
  rec.onresult=ev=>{let s='';for(let i=0;i<ev.results.length;i++)s+=ev.results[i][0].transcript;SPOKEN=s;const q=document.querySelector('#m-p11e .p11lq');if(q)q.textContent='“'+s+'”';};
  rec.onend=()=>{listening=false;if(!opened('m-p11e'))return;if(SPOKEN.trim())P11.readText(SPOKEN);else drawE();};rec.onerror=()=>{listening=false;drawE();};
  try{rec.start();listening=true;drawE();}catch(e){listening=false;}};
P11.readText=async function(txt){if(!opened('m-p11e'))return;eType=false;txt=txt!=null?txt:(($('p11et')||{}).value||'');txt=String(txt).trim();if(!txt)return;SPOKEN=txt;eBusy=true;FOUND=[];drawE();
  let items=parse(txt);eBusy=false;FOUND=items.map(matchOne);drawE();const F1=FOUND;aiFix(()=>FOUND===F1&&opened('m-p11e'),()=>{if(FOUND===F1)drawE();});};
/* split what was said into items: "40 cajas de un gang, 3 rollos 12/2 y 2 cajas para abanico" */
function parse(txt){let s=' '+norm(txt).replace(/[;\n]+/g,',')+' ';
  s=s.replace(/\b(\d+|un|uno|una|dos|tres|cuatro|one|two|three|four)\s*-?\s*(gang|polos?|poles?|vias|way)\b/g,(w,n,u)=>' '+(NUMW[n]||n)+'~'+u+' ');
  const parts=s.split(/,|\s+y\s+|\s+and\s+|\s+e\s+|\s+mas\s+/).map(x=>x.trim()).filter(Boolean);const out=[];
  parts.forEach(p=>{const toks=p.split(/\s+/);let cur=null;toks.forEach((w,i)=>{const nx=toks[i+1]||'';const isQ=(/^\d+$/.test(w)||(NUMW[w]&&w!=='a'))&&nx&&!/^(\d|\/|"|-|amp|a$|v$|ft|pies?|pulgadas?|inch)/.test(nx)&&!/^\d+~/.test(nx)||(i===0&&/^\d+$/.test(w)&&toks.length>=3&&/^\d/.test(nx)&&!/^\d+\/\d/.test(w));   // Baruch 12/2: "40 1 gang boxes", "10 4 square boxes" — the first number is the amount
      if(isQ&&(!cur||cur.words.length)){if(cur)out.push(cur);cur={q:/^\d+$/.test(w)?+w:NUMW[w],words:[]};}else{if(!cur)cur={q:1,words:[]};cur.words.push(w);}});if(cur&&cur.words.length)out.push(cur);});
  return out.map(o=>{const raw=o.words.join(' ').replace(/~/g,'-');const unitCoil=/\b(rollos?|rolls?|coils?)\b/.test(raw);return {q:o.q||1,said:raw.replace(/-(gang|polos?|poles?|vias|way)/g,' $1'),en:toEn(raw)+(unitCoil?' coil':'')};});}
/* pick the item: every word they said must be in the name; the most used / simplest one wins; the others stay one tap away */
const UNITW=/^(boxes|box|bags?|packs?|cajas?|bolsas?|paquetes?)\s+(of\s+|de\s+)?(.+)$/;   // "2 box wire nuts red" = 2 of "wire nuts red"
const BOXY=/^(\d+[ ~-]?gang|un gang|una? |dos gang|fan|ceiling|round|square|junction|outdoor|old work|new work|metal|plastic|deep|weatherproof|abanico|techo|redonda|cuadrada|registro|plastic|plastico|metalica|exterior)/;
function matchOne(it){const raw=norm(it.said||'').trim();let q=it.en||toEn(raw);const um=raw.match(UNITW);if(um&&!BOXY.test(um[3])&&(um[2]||(it.q>0&&!/^(covers?|tapas?|extension|connectors?)\b/.test(um[3]))))q=toEn(um[3]);
  const toks=norm(q).split(/\s+/).filter(w=>w&&!STOP.has(w));
  let R=search(q,30);if(!R.length)R=search(it.said||'',30);
  const fq={};try{(D.mats||[]).forEach(r=>(liItems(r)||[]).forEach(i=>{if(i.sid)fq[i.sid]=(fq[i.sid]||0)+1;}));}catch(e){}
  const coil=/\bcoil\b/.test(q),size=/\b\d+\/\d\b/.test(q)&&!/\b(uf|mc|bx|ser|thhn|xhhw|cord|soow)\b/.test(q);
  const sc=R.map(s=>{const h=' '+norm(s.name+' '+(s.cat||''))+' ';const hit=toks.filter(w=>h.includes(w.replace(/(es|s)$/,''))).length;const cov=toks.length?hit/toks.length:0;
    let v=cov*100+Math.min(fq[s.id]||0,10)*3-String(s.name).length*0.15;if(coil&&/250ft coil/i.test(s.name))v+=8;if(size&&/romex/i.test(s.name))v+=6;if(/\bbox(es)?\b/.test(q)&&!/old work|metal|fs|weatherproof|deep|junction|4"|square/.test(q)){if(/new work/i.test(s.name))v+=12;if(/plastic/i.test(s.name))v+=4;}if(!/black|ivory|almond|gray|grey|brown|red|blue|stainless/.test(q)){if(/white/i.test(s.name))v+=5;else if(/black|ivory|almond|gray|brown|stainless/i.test(s.name))v-=4;}if(/leviton/i.test(s.name))v+=2;if(/gfci/.test(q)&&!/breaker/.test(q)&&/receptacle/i.test(s.name))v+=6;return {s,v,cov};}).sort((a,b)=>b.v-a.v);
  const best=sc[0];const sure=!!best&&best.cov>=0.99;
  return {said:it.said||it.name||'',n:Math.max(1,+it.q||1),sid:sure?best.s.id:null,alts:sc.map(x=>x.s).slice(0,8),on:true,unit:'pc'};}
/* photo reading and the AI helper are off until Baruch turns the AI on (10/30) */

/* ---------- F: review & send ---------- */
const WHENS=[['Now','Now','clock'],['Tomorrow morning','Tomorrow',''],['This week','This week','']];
const SRCS=[['deliver','Deliver','truck'],['garage','Garage','gar'],['pickup','Store','store']];
/* 12/21 Baruch: the office makes a request FOR someone — those people (r.collab) see it, get told, and can say it arrived */
let forQ='';
const first=id=>{try{return String(nameOf(id)||'').split(' ')[0]}catch(e){return ''}};
const canH=m=>{try{return !!m&&canHandleMat(m)}catch(e){return false}};
function forSug(){const m=M()||{};const act=(D.emps||[]).filter(e=>e&&e.id&&!e.inactive&&e.id!==m.id);const by=(a,b)=>String(a.name||'').localeCompare(String(b.name||''));const out=[];
  act.filter(e=>e.role==='manager').sort(by).concat(act.filter(e=>e.lead&&e.role!=='manager').sort(by)).forEach(e=>{if(out.length<6&&!out.includes(e.id))out.push(e.id);});
  FOR.forEach(id=>{if(!out.includes(id))out.push(id);});return out;}
function forSec(){if(!canH(M()))return '';
  return '<div class="p11sec">'+E(L('Who is it for'))+'</div><div class="p11chips">'+forSug().map(id=>{const on=FOR.includes(id);return '<button class="'+(on?'on':'')+'" onclick="P11.forT(\''+J(id)+'\')">'+(on?I('chk',14,2.6):'')+E(first(id))+'</button>';}).join('')
   +'<button onclick="P11.forPick()">'+I('plus',15,2.2)+E(L('Someone else'))+'</button></div>'
   +(FOR.length?'<div class="p11meta" style="margin:8px 2px 0">'+E(L('They see this request and get told when it arrives.'))+'</div>':'');}
function forList(){const m=M()||{};const q=norm(forQ);const cn=e=>{try{const c=(D.crews||[]).find(c=>c.id===e.crew);return c?c.name:''}catch(x){return ''}};
  const sub=e=>e.role==='manager'?tt('Site manager'):e.role==='owner'?tt('Owner'):e.role==='office'?tt(e.title||'Office'):[cn(e),e.lead?tt('Crew leader'):''].filter(Boolean).join(' · ');
  const L0=(D.emps||[]).filter(e=>e&&e.id&&e.name&&!e.inactive&&e.id!==m.id&&(!q||norm(e.name).includes(q))).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  return L0.map(e=>{const on=FOR.includes(e.id);const sb=sub(e);return '<div class="p11it" onclick="P11.forT(\''+J(e.id)+'\',1)"><div class="p11w"><b>'+E(e.name)+'</b>'+(sb?'<small>'+E(sb)+'</small>':'')+'</div><span class="p11ck'+(on?' on':'')+'">'+(on?I('chk',15,2.6):'')+'</span></div>';}).join('')||'<div class="p11meta" style="padding:14px 2px">'+E(L('Nobody found'))+'</div>';}
function reReview(){const sc=()=>{const el=$('m-p11f');return el&&el.querySelector('.p11sh');};const a=sc(),y=a?a.scrollTop:0;P11.review(true);const b=sc();if(b)b.scrollTop=y;}
P11.forT=(id,inPick)=>{const i=FOR.indexOf(id);if(i>=0)FOR.splice(i,1);else FOR.push(id);if(inPick){const l=$('p11wl');if(l)l.innerHTML=forList();}else reReview();};
P11.forQ=v=>{forQ=v;const l=$('p11wl');if(l)l.innerHTML=forList();};
P11.forDone=()=>{forQ='';close('m-p11w');if(opened('m-p11f'))reReview();};
P11.forPick=function(){if(!canH(M()))return;forQ='';
  const h='<div class="p11sh p11shbig p11who"><div class="p11grab"></div><div class="p11rhd"><h2>'+E(L('Who is it for'))+'</h2><button class="p11hb" onclick="P11.forDone()" aria-label="'+E(L('Close'))+'">'+I('x',20,2)+'</button></div>'
   +'<div class="p11srch" style="margin-top:8px">'+I('srch',18)+'<input class="p11in" type="text" inputmode="search" enterkeyhint="search" data-nomic="1" autocomplete="off" placeholder="'+E(L('Search a name'))+'" oninput="P11.forQ(this.value)"></div>'
   +'<div class="p11rlist p11wl" id="p11wl">'+forList()+'</div>'
   +'<button class="p11btn" style="margin-top:12px" onclick="P11.forDone()">'+E(ES_ON()?'Listo':'Done')+'</button></div>';
  const el=open('m-p11w',h,true);el.onclick=e=>{if(e.target===el)P11.forDone();};};
P11.review=function(re){if(!cartN()&&!PHOTOS.length&&!re){toast(L('Your list is empty'));return;}
  const nm=JOB.site?sName(JOB.site):JOB.addr;
  if(QUOTE&&!canQ())QUOTE=false;if(wBack(NW)&&!pOK())NW=mkW();if(NW.time==='now'&&NW.day!=='today'){NW.time='08:00';NW.o=false;}const q=QUOTE;
  let h='<div class="p11sh p11shbig"><div class="p11grab"></div><div class="p11rhd"><h2>'+E(L('My list'))+' · '+cartN()+' '+E(L(cartN()===1?'item':'items'))+'</h2><button class="p11hb" onclick="P11.close(\'m-p11f\')">'+I('x',20,2)+'</button></div>'
   +'<button class="p11joblink" onclick="P11.jobPick()">'+I(JOB.stock&&!JOB.site?'box':'pin',14)+'<span>'+E(nm||L('Pick the job'))+'</span>'+I('chev',14,2)+'</button>'
   +(canQ()?'<div class="p11seg"><button class="'+(q?'':'on')+'" onclick="P11.quote(0)">'+E(L('Order it'))+'</button><button class="'+(q?'on':'')+'" onclick="P11.quote(1)">'+E(L('Just a price'))+'</button></div>'+(q?'<div class="p11meta p11segn">'+E(L('Menachem gets you a price. Nothing is ordered until someone taps Order it.'))+'</div>':''):'')
   +'<div class="p11rlist">'+CART.slice(0,fMore?999:3).map(c=>{const nmx=c.sid?nmOf(c.name):{a:c.name,b:c.desc||''};const key=c.sid||'c:'+c.name;
     return '<div class="p11it"><div class="p11w"><b>'+E(nmx.a)+(c.cu?' <span class="p11tag">'+E(L('custom'))+'</span>':'')+'</b>'+(nmx.b?'<small>'+E(nmx.b)+'</small>':'')+'</div>'+stepper(key,c.n,c.sid?stepOf(gst(c.sid)):1)+'</div>';}).join('')+'</div>'
   +(CART.length>3?'<button class="p11link p11l" onclick="P11.fMore()">'+E(fMore?L('Show less'):L('Show {n} more').replace('{n}',CART.length-3))+'</button>':'')
   +(PHOTOS.length?'<div class="p11sec">'+E(L('Photos'))+'</div><div class="p11thumbs">'+PHOTOS.map((p,i)=>'<span><img src="'+E(p.d)+'"><button onclick="P11.rmPhoto('+i+')">'+I('x',13,2.4)+'</button></span>').join('')+'</div>':'')
   +forSec()
   +(q?'':'<div class="p11sec">'+E(L('When is it needed at the job'))+'</div>'+whenH(NW,'n',{any:pOK()})
     +'<div class="p11sec">'+E(L('Get it'))+'</div><div class="p11chips">'+SRCS.map(w=>'<button class="'+(SRC===w[0]?'on':'')+'" onclick="P11.src(\''+w[0]+'\')">'+I(w[2],16)+E(L(w[1]))+'</button>').join('')+'</div>')
   +'<div class="p11srch p11ta" style="margin-top:16px">'+I('note',18)+'<textarea id="p11note" class="p11in" rows="1" placeholder="'+E(L('Note for Menachem'))+'" oninput="P11.note(this.value)">'+E(NOTE)+'</textarea></div>'
   +pdfNewH()
   +'<button class="p11btn" id="p11send" style="margin-top:14px" onclick="P11.send()"'+(pdfBusy()?' disabled':'')+'>'+E(L('Send to Menachem'))+'</button></div>';
  open('m-p11f',h,true);};
let fMore=false;P11.fMore=()=>{fMore=!fMore;P11.review(true);};
P11.when=v=>{WHEN=v;saveCart();P11.review(true);};
let NW={day:'today',time:'now',o:false,strip:false},QUOTE=false;   /* when it is needed (day, time, the day strip open) · just a price */
P11.dstrip=()=>P11.wstrip('n');
function nextDays(){const out=[],lc=ES_ON()?'es':'en-US';for(let i=2;i<23;i++){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+i);if(d.getDay()===6)continue;const p=n=>String(n).padStart(2,'0');
  out.push({v:d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()),w:d.toLocaleDateString(lc,{weekday:'short'}),n:d.getDate(),m:d.toLocaleDateString(lc,{month:'short'})});}return out;}
P11.nday=v=>P11.wd('n',v);P11.ntime=(v,o)=>P11.wt('n',v,o);
function needTs(){return wTs(NW);}
function needSync(){WHEN=wWhen(NW);saveCart();}P11.src=v=>{SRC=v;saveCart();reReview();};P11.note=v=>{NOTE=v;saveCart();};
P11.rmPhoto=i=>{PHOTOS.splice(i,1);P11.review(true);};
P11.send=function(){const m=M();if(!m)return;if(pdfBusy())return;if(!cartN()&&!PHOTOS.length){toast(L('Your list is empty'));return;}if(!JOB.site&&!JOB.addr){toast('📍 '+L('Pick the job first'));P11.jobPick();return;}
  const b=$('p11send');if(b)b.disabled=true;
  try{const lines=CART.map(c=>fmt(c.n)+' '+unitL(c.unit)+' '+c.name+(c.cu?' ('+tt('custom')+')':''));
    const items=(JOB.addr?'📍 '+JOB.addr+' ('+tt('new address')+')\n':'')+lines.join('\n')+(NOTE.trim()?'\n'+tt('Note')+': '+NOTE.trim():'');
    const isQ=QUOTE&&canQ(m),back=!isQ&&wBack(NW)&&pOK();   /* just a price: no day, no "get it" · a day that already passed: entered later, nobody is told */
    const mid=nid('m');const r={id:mid,from:m.id,addr:JOB.addr||'',site:JOB.site||'',items,when:isQ?'':wWhen(NW),needAt:isQ?0:needTs(),status:'open',st:'requested',ts:Date.now(),photos:PHOTOS.slice(),src:SRC,note:NOTE.trim()||'',v2:1};if(JOB.stock&&!JOB.site)r.stock=1;if(isQ)r.quote=true;if(back)r.back=true;
    const forIds=canH(m)?FOR.filter(id=>id&&id!==m.id&&(D.emps||[]).some(e=>e.id===id&&!e.inactive)):[];if(forIds.length)r.collab=forIds.slice();
    {const pf=pdfNewEntries(m);if(pf.length)r.pdfs=pf;}
    CART.forEach(c=>liNew(r,Object.assign({t:c.name,q:fmt(c.n),u:c.unit||'pc'},c.sid?{sid:c.sid}:{cu:true},c.desc?{desc:c.desc}:{},c.img?{img:c.img}:{})));
    if(!CART.length)liNew(r,{t:tt('Photo of a list'),q:'1',u:'pc',cu:true});
    D.mats.unshift(r);const n=liItems(r).length;const where=sName(JOB.site)||JOB.addr;const wl=r.when,sl=SRC;
    if(!back){try{pushTo(D.emps.filter(e=>matNotify(e)&&e.id!==m.id).map(e=>e.id),()=>((isQ?'💬 '+t('Price needed'):'📦 '+(MC_SRC[sl]?MC_SRC[sl][0]+' '+t(MC_SRC[sl][1]):t('Material')))+' — '+nameOf(m.id)+' @ '+where+': '+n+' '+t('items')+' — '+lines.slice(0,3).join(', ').slice(0,80)+(r.photos.length?' 📷'+r.photos.length:'')+((r.pdfs||[]).length?' 📄'+r.pdfs.length:'')+(isQ||!wl?'':' ('+t(wl)+')')+(r.note?' — '+r.note.slice(0,60):'')),'mat',{mat:mid});}catch(e){}
    if(forIds.length){try{const off=D.emps.filter(e=>matNotify(e)&&e.id!==m.id).map(e=>e.id);pushTo(forIds.filter(id=>!off.includes(id)),()=>(t('Material for you')+' @ '+where+': '+n+' '+t('items')+' — '+nameOf(m.id)),'mat',{mat:mid});}catch(e){}}}
    save();clearCart();bq='';closeAll();tabA='open';home();try{renderMat();}catch(e){}
    toast('📦 '+(isMen(m)?L('Request saved'):L('Sent to Menachem'))+' — '+n+' '+L('items'),'green');}catch(e){if(b)b.disabled=false;toast('⚠ '+(e&&e.message||e));}};

/* ---------- Garage stock (Baruch 10/30): see what's on the shelves; Took / Put back keep the count; office fixes the count ---------- */
function gq(s){const n=+((s&&s.qty)||0);return n>0?n:0;}
function garBadge(s){const n=gq(s);return n>0?'<span class="p11gb">'+I('gar',13,2)+E(L('In the garage'))+': '+E(fmt(n))+'</span>':'<span class="p11gb no">'+E(L('Not in the garage'))+'</span>';}
const canSet=m=>{m=m||M();return !!m&&(['owner','manager','office'].includes(m.role)||!!m.all);};
let gF='all',gQ='',gN=120;
P11.garage=function(re){esLoad();if(!re){gQ='';gN=120;}const chips=[['all','All'],['in','In stock']].concat(GROUPS.map(g=>[g[0],g[2]]));
  const h=hdr(L("What's in the garage"),'back',"P11.close('m-p11g')")+'<div class="p11dtop">'+searchBox('p11gq',L('Search the garage'),gQ)
   +'<div class="p11chips p11gchips">'+chips.map(c=>'<button class="'+(gF===c[0]?'on':'')+'" onclick="P11.gF(\''+c[0]+'\')">'+E(L(c[1]))+'</button>').join('')+'</div></div><div class="p11body" id="p11glist"></div>';
  open('m-p11g',h);drawG();};
P11.gF=v=>{gF=v;gN=120;P11.garage(true);};
function drawG(){const el=$('p11glist');if(!el)return;let L0=gQ.trim()?search(gQ,400):allSt();
  if(gF==='in')L0=L0.filter(s=>gq(s)>0);else if(gF!=='all')L0=L0.filter(s=>grpOf(s)===gF);
  if(!gQ.trim())L0=L0.slice().sort((a,b)=>(gq(b)>0)-(gq(a)>0)||srt(a,b));
  const tot=L0.length;L0=L0.slice(0,gN);let h='';
  if(!tot)h='<div class="p11empty">'+I('gar',30,1.5)+'<div>'+E(L(gF==='in'?'Nothing counted in the garage yet.':'Nothing found'))+'</div></div>';
  else if(gQ.trim()||gF==='in')h='<div class="p11list" style="margin-top:4px">'+L0.map(gRow).join('')+'</div>';
  else{const by={};L0.forEach(s=>{const g=grpOf(s);(by[g]=by[g]||[]).push(s);});h=GROUPS.filter(g=>by[g[0]]).map(g=>'<div class="p11sec">'+E(L(g[1]))+'</div><div class="p11list">'+by[g[0]].map(gRow).join('')+'</div>').join('');}
  if(tot>gN)h+='<button class="p11link" onclick="P11.gMore2()">'+E(L('Show {n} more').replace('{n}',Math.min(120,tot-gN)))+'</button>';
  el.innerHTML=h+'<div style="height:60px"></div>';}
P11.gMore2=()=>{gN+=120;drawG();};
function gRow(s){const n=nmOf(s.name);const c=gq(s);const K=J(s.id);
  return '<div class="p11it p11grow" data-gid="'+E(s.id)+'"><div class="p11w"><b>'+E(n.a)+'</b><small>'+E(n.b||L(c?'In the garage':'None in the garage'))+'</small></div><div class="p11cnt'+(c?'':' z')+'">'+E(fmt(c))+'<small>'+E(unitL(s.unit))+'</small></div><div class="p11gact"><button class="out" onclick="P11.gMove(\''+K+'\',\'out\')"'+(c?'':' disabled')+'>'+E(L('Took'))+'</button><button onclick="P11.gMove(\''+K+'\',\'in\')">'+E(L('Put back'))+'</button></div></div>';}
let gMv=null;
P11.gMove=function(sid,kind){const s=gst(sid);if(!s)return;const c=gq(s);if(kind==='out'&&!c)return;gMv={sid,kind,n:kind==='set'?c:(isFt(s)?10:1)};drawH();};
function drawH(){const s=gst(gMv.sid);if(!s)return;const c=gq(s);const k=gMv.kind;const u=unitL(s.unit);const n=gMv.n;const after=k==='out'?Math.max(0,c-n):k==='in'?c+n:n;const nm=nmOf(s.name);
  const h='<div class="p11sh"><div class="p11grab"></div><h2>'+E(nm.a)+'</h2>'+(nm.b?'<div class="p11meta">'+E(nm.b)+'</div>':'')+'<div class="p11meta">'+E(fmt(c))+' '+E(u)+' '+E(L('in the garage'))+'</div>'
   +(k==='set'?'<div class="p11sec" style="margin-top:14px">'+E(L('Fix the count'))+' — '+E(L('how many are on the shelf?'))+'</div>':'<div class="p11seg" style="margin:14px 0 0"><button class="'+(k==='out'?'on':'')+'" onclick="P11.hK(\'out\')"'+(c?'':' disabled')+'>'+E(L('Took'))+'</button><button class="'+(k==='in'?'on':'')+'" onclick="P11.hK(\'in\')">'+E(L('Put back'))+'</button></div>')
   +'<div class="p11bigq"><button onclick="P11.hN(-1)" aria-label="'+E(L('Less'))+'">'+I('minus',24,2.2)+'</button><input data-nomic="1" inputmode="decimal" value="'+E(fmt(n))+'" onchange="P11.hN(0,this.value)"><button onclick="P11.hN(1)" aria-label="'+E(L('More'))+'">'+I('plus',24,2.2)+'</button></div>'
   +'<div class="p11meta" style="text-align:center">'+E(u)+' · '+E(L('garage will have'))+' '+E(fmt(after))+'</div>'
   +'<button class="p11btn" id="p11hgo" style="margin-top:20px" onclick="P11.hGo()"'+((k!=='set'&&!n)?' disabled':'')+'>'+E(k==='out'?L('Took')+' '+fmt(n):k==='in'?L('Put back')+' '+fmt(n):L('Save the count')+': '+fmt(n))+'</button>'
   +(canSet()&&k!=='set'?'<button class="p11link" onclick="P11.hK(\'set\')">'+E(L('Fix the count'))+'</button>':'')+'</div>';
  open('m-p11h',h,true);}
P11.hK=k=>{const s=gst(gMv.sid);gMv.kind=k;gMv.n=k==='set'?gq(s):(isFt(s)?10:1);if(k==='out')gMv.n=Math.min(gMv.n,gq(s));drawH();};
P11.hN=(d,v)=>{const s=gst(gMv.sid);const st=isFt(s)?10:1;let n=v!=null?(num(v)||0):gMv.n+d*st;n=Math.max(0,n);if(gMv.kind==='out')n=Math.min(n,gq(s));gMv.n=n;drawH();};
let gBusy=false;
P11.hGo=async function(){if(gBusy||!gMv)return;const s=gst(gMv.sid);if(!s)return;const k=gMv.kind,n=gMv.n;if(k!=='set'&&!n)return;if(k==='out'&&n>gq(s)){toast(L('Not enough in the garage'));return;}
  gBusy=true;const b=$('p11hgo');if(b)b.disabled=true;
  try{const txn=commitStockTxn(k,[{id:s.id,name:s.name,unit:s.unit||'pc',qty:n}],null,{reason:k==='set'?'garage count (material page)':undefined});
    close('m-p11h');drawG();refreshRows(s.id);
    if(txn){const r=await confirmStockTxn(txn.id);
      if(r&&r.status==='rejected'){toast('⚠ '+(r.reason||L('Could not save')));}
      else if(r&&r.status==='queued')toast(L('Saved on the phone — it sends when there is signal.'));
      else toast('✓ '+L('Garage now')+': '+fmt(gq(gst(s.id)))+' '+unitL(s.unit),'green');}
    drawG();refreshRows(s.id);}catch(e){toast('⚠ '+(e&&e.message||e));}
  gBusy=false;};

/* ---------- 12/21 Baruch: just a price · any date · the app's own day and time sheets · expected dates ---------- */
function mkW(){return {day:'today',time:'now',o:false,strip:false};}
const pOK=()=>{try{return !!(window.P31&&P31._&&P31._.OK());}catch(e){return false}};   /* the Purchasing users (owner, Shia, Menachem) */
const canQ=m=>{m=m||M();return !!m&&(canH(m)||pOK());};   /* who may ask for "just a price": office / Purchasing, owner, site managers — not the workers */
const p2=n=>String(n).padStart(2,'0');
const ymdOf=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const todayY=()=>ymdOf(new Date());
const tomY=()=>{const d=new Date();d.setDate(d.getDate()+1);return ymdOf(d);};
const matOf=id=>(D.mats||[]).find(x=>x&&x.id===id);
let XW=null,XC=null,XSRC='deliver';
const WSTATE={n:()=>NW,x:()=>XW};
function wDayY(S){return S.day==='today'?todayY():S.day==='tomorrow'?tomY():S.day;}
function wTs(S){if(S.time==='now'&&S.day==='today')return Date.now();let d=new Date(wDayY(S)+'T12:00');if(isNaN(d))d=new Date();const p=String(S.time==='now'?'08:00':S.time).split(':');return new Date(d.getFullYear(),d.getMonth(),d.getDate(),+p[0]||8,+p[1]||0,0,0).getTime();}
const wBack=S=>wDayY(S)<todayY();
function wWhen(S){if(wBack(S))return '';return S.day==='today'?(S.time==='now'?'Now':'Today'):S.day==='tomorrow'?'Tomorrow morning':(wTs(S)-Date.now()<7*86400000?'This week':'');}
const hmL=v=>{try{return fmtT(new Date('2026-01-01T'+v).getTime())}catch(e){return v}};
function dayL(y){const d=new Date(y+'T12:00');if(isNaN(d))return String(y||'');let s;try{s=d.toLocaleDateString(ES_ON()?'es':'en-US',d.getFullYear()===new Date().getFullYear()?{month:'short',day:'numeric'}:{month:'short',day:'numeric',year:'numeric'});}catch(e){s=y;}return s.charAt(0).toUpperCase()+s.slice(1);}
const W_T=[['08:00','8:00 AM'],['12:00','12:00 PM'],['15:00','3:00 PM']];
/* the day chips, the day strip and the time chips — one piece, used by the new request, "Order it now" and "Change" on a request */
function whenH(S,k,o){o=o||{};const days=nextDays(),isD=/^\d/.test(S.day),inS=isD&&days.some(d=>d.v===S.day),anyOn=isD&&!inS&&!!o.any,lab=isD?(wBack(S)?dayL(S.day):whenAt(new Date(S.day+'T12:00').getTime(),true)):'';
  return '<div class="p11chips">'+[['today','Today'],['tomorrow','Tomorrow']].map(w=>'<button class="'+(S.day===w[0]?'on':'')+'" onclick="P11.wd(\''+k+'\',\''+w[0]+'\')">'+E(L(w[1]))+'</button>').join('')
   +'<button class="'+((isD&&!anyOn)||S.strip?'on':'')+'" onclick="P11.wstrip(\''+k+'\')">'+E(isD&&!anyOn?lab:L('Pick a day'))+'</button>'
   +(o.any?'<button class="'+(anyOn?'on':'')+'" onclick="P11.wcal(\''+k+'\')">'+E(anyOn?lab:L('Any date'))+'</button>':'')+'</div>'
   +(S.strip?'<div class="p11days">'+days.map(d=>'<button class="'+(S.day===d.v?'on':'')+'" onclick="P11.wd(\''+k+'\',\''+d.v+'\')"><small>'+E(d.w)+'</small><b>'+d.n+'</b><small>'+E(d.m)+'</small></button>').join('')+'</div>':'')
   +'<div class="p11chips" style="margin-top:8px">'+(S.day==='today'?[['now','Now']]:[]).concat(W_T).map(w=>'<button class="'+(S.time===w[0]&&!S.o?'on':'')+'" onclick="P11.wt(\''+k+'\',\''+w[0]+'\')">'+E(w[0]==='now'?L('Now'):hmL(w[0]))+'</button>').join('')
   +'<button class="'+(S.o?'on':'')+'" onclick="P11.wtime(\''+k+'\')">'+E(S.o?hmL(S.time):L('Other time'))+'</button></div>'
   +(o.any&&wBack(S)?'<div class="p11meta" style="margin:8px 2px 0">'+E(L('Entered later. Nobody gets a notification.'))+'</div>':'');}
function wRe(k){if(k==='n'){needSync();if(opened('m-p11f'))reReview();}else xwDraw();}
P11.wd=(k,v)=>{const S=WSTATE[k]&&WSTATE[k]();if(!S||!v)return;if(v===todayY())v='today';else if(v===tomY())v='tomorrow';S.day=v;if(!/^\d/.test(v))S.strip=false;
  if(v!=='today'&&S.time==='now'){S.time='08:00';S.o=false;}
  if(v==='today'&&S.time!=='now'&&wTs(S)<Date.now()){S.time='now';S.o=false;}   /* back to today with a time that already passed: Now */
  wRe(k);};
P11.wt=(k,v,o)=>{const S=WSTATE[k]&&WSTATE[k]();if(!S||!v)return;if(v==='now'&&S.day!=='today')return;S.time=v;S.o=!!o;wRe(k);};
P11.wstrip=k=>{const S=WSTATE[k]&&WSTATE[k]();if(!S)return;S.strip=!S.strip;wRe(k);};
P11.wcal=k=>{const S=WSTATE[k]&&WSTATE[k]();if(!S||!pOK())return;calOpen({sel:wDayY(S),title:L('Any date')},v=>P11.wd(k,v));};
P11.wtime=k=>{const S=WSTATE[k]&&WSTATE[k]();if(!S)return;timeOpen(S.time==='now'?'':S.time,v=>P11.wt(k,v,!W_T.some(w=>w[0]===v)));};
/* a month to pick any day from (Saturdays are grey, but can be picked) */
let CAL=null;
function calOpen(o,cb){const s=/^\d{4}-\d\d-\d\d$/.test(o.sel||'')?o.sel:todayY();CAL={ym:s.slice(0,7),sel:o.sel||'',cb,title:o.title||L('Pick a day'),min:o.min||''};calDraw();}
function calDraw(){if(!CAL)return;const a=CAL.ym.split('-'),y=+a[0],mo=+a[1],first=new Date(y,mo-1,1),n=new Date(y,mo,0).getDate(),lc=ES_ON()?'es':'en-US',t=todayY();
  const wk=[];for(let i=0;i<7;i++){let w='';try{w=new Date(2023,0,1+i).toLocaleDateString(lc,{weekday:'short'});}catch(e){}wk.push(w.replace('.','').slice(0,2));}
  let cells='';for(let i=0;i<first.getDay();i++)cells+='<span></span>';
  for(let d=1;d<=n;d++){const v=y+'-'+p2(mo)+'-'+p2(d),sat=new Date(y,mo-1,d).getDay()===6,off=!!CAL.min&&v<CAL.min;
    cells+='<button class="'+(v===CAL.sel?'on':'')+(v===t?' td':'')+(sat?' sat':'')+'"'+(off?' disabled':'')+' onclick="P11.calPick(\''+v+'\')">'+d+'</button>';}
  let ttl='';try{ttl=first.toLocaleDateString(lc,{month:'long',year:'numeric'});}catch(e){ttl=CAL.ym;}ttl=ttl.charAt(0).toUpperCase()+ttl.slice(1);
  open('m-p11q','<div class="p11sh p11cal"><div class="p11grab"></div><div class="p11rhd"><h2>'+E(CAL.title)+'</h2><button class="p11hb" onclick="P11.close(\'m-p11q\')" aria-label="'+E(L('Close'))+'">'+I('x',20,2)+'</button></div>'
   +'<div class="p11calh"><button onclick="P11.calMo(-1)" aria-label="'+E(L('Previous month'))+'">'+I('back',20,2)+'</button><b>'+E(ttl)+'</b><button onclick="P11.calMo(1)" aria-label="'+E(L('Next month'))+'">'+I('chev',20,2)+'</button></div>'
   +'<div class="p11calw">'+wk.map(w=>'<span>'+E(w)+'</span>').join('')+'</div><div class="p11calg">'+cells+'</div></div>',true);}
P11.calMo=d=>{if(!CAL)return;const a=CAL.ym.split('-');const x=new Date(+a[0],+a[1]-1+d,1);CAL.ym=x.getFullYear()+'-'+p2(x.getMonth()+1);calDraw();};
P11.calPick=v=>{const c=CAL;if(!c)return;CAL=null;close('m-p11q');try{c.cb(v);}catch(e){console.warn('p11 cal',e);}};
/* "Pick a time": every half hour from 6:00 AM to 8:00 PM, in the app (the phone's own clock wheel sometimes did not save) */
let TCB=null;
function timeOpen(cur,cb){TCB=cb;let rows='';for(let mn=360;mn<=1200;mn+=30){const v=p2(Math.floor(mn/60))+':'+p2(mn%60),on=v===cur;
    rows+='<div class="p11it'+(on?' p11tmon':'')+'" data-t="'+v+'" onclick="P11.timePick(\''+v+'\')"><div class="p11w"><b>'+E(hmL(v))+'</b></div>'+(on?'<span class="p11ck on">'+I('chk',15,2.6)+'</span>':'')+'</div>';}
  open('m-p11q','<div class="p11sh p11tms"><div class="p11grab"></div><div class="p11rhd"><h2>'+E(L('Pick a time'))+'</h2><button class="p11hb" onclick="P11.close(\'m-p11q\')" aria-label="'+E(L('Close'))+'">'+I('x',20,2)+'</button></div><div class="p11rlist p11tml" id="p11tml">'+rows+'</div></div>',true);
  try{const l=$('p11tml'),r=l&&(l.querySelector('.p11tmon')||l.querySelector('[data-t="08:00"]'));if(l&&r)l.scrollTop=Math.max(0,r.offsetTop-l.offsetTop-l.clientHeight/2+r.offsetHeight/2);}catch(e){}}
P11.timePick=v=>{const cb=TCB;TCB=null;close('m-p11q');if(cb){try{cb(v);}catch(e){console.warn('p11 time',e);}}};
/* one small sheet for two things: "Order it now" on a price-only request, and "Change" the time a request is needed */
function canConv(r,m){m=m||M();if(!r||!m||!r.quote)return false;let ed=false;try{ed=liCanEdit('mats',r,m);}catch(e){ed=r.from===m.id;}return ed&&(r.from===m.id||canQ(m));}
function xwDraw(){if(!XC||!XW)return;const r=matOf(XC.id);if(!r){close('m-p11n');return;}const conv=XC.mode==='conv';const n=(()=>{try{return liItems(r).length}catch(e){return 0}})();
  const sc=()=>{const el=$('m-p11n');return el&&el.querySelector('.p11sh');};const a=sc(),y=a&&opened('m-p11n')?a.scrollTop:0;
  const h='<div class="p11sh p11shbig"><div class="p11grab"></div><div class="p11rhd"><h2>'+E(L(conv?'Order it now':'When is it needed at the job'))+'</h2><button class="p11hb" onclick="P11.close(\'m-p11n\')" aria-label="'+E(L('Close'))+'">'+I('x',20,2)+'</button></div>'
   +(conv?'<div class="p11meta" style="margin:-2px 0 0">'+E(jobNm(r)||L('No job picked'))+' · '+n+' '+E(L(n===1?'item':'items'))+'</div><div class="p11sec">'+E(L('When is it needed at the job'))+'</div>':'<div style="height:12px"></div>')
   +whenH(XW,'x',{any:pOK()})
   +(conv?'<div class="p11sec">'+E(L('Get it'))+'</div><div class="p11chips">'+SRCS.map(w=>'<button class="'+(XSRC===w[0]?'on':'')+'" onclick="P11.xsrc(\''+w[0]+'\')">'+I(w[2],16)+E(L(w[1]))+'</button>').join('')+'</div>':'')
   +'<button class="p11btn'+(conv?' p11ok':'')+'" id="p11xgo" style="margin-top:18px" onclick="P11.xGo()">'+E(L(conv?'Order it':'Save'))+'</button></div>';
  open('m-p11n',h,true);const b=sc();if(b&&y)b.scrollTop=y;}
P11.xsrc=v=>{XSRC=v;xwDraw();};
P11.orderNow=function(id){const r=matOf(id||curT);if(!canConv(r))return;XC={mode:'conv',id:r.id};XW=mkW();XSRC='deliver';xwDraw();};
P11.needEdit=function(){const r=matOf(curT);if(!r)return;XC={mode:'need',id:r.id};XW=mkW();
  if(+r.needAt>0){const d=new Date(+r.needAt),v=ymdOf(d),t=p2(d.getHours())+':'+p2(d.getMinutes());XW.day=v===todayY()?'today':v===tomY()?'tomorrow':v;XW.time=t;XW.o=!W_T.some(w=>w[0]===t);}xwDraw();};
function tellOffice(r,m){try{const its=liItems(r),n=its.length,where=sName(r.site)||r.addr,sl=mcSrc(r),wl=r.when||'';const lines=its.map(i=>(i.q||'')+' '+unitL(i.u||'pc')+' '+(i.t||'')+(i.cu?' ('+tt('custom')+')':''));
  pushTo(D.emps.filter(e=>matNotify(e)&&e.id!==m.id).map(e=>e.id),()=>('📦 '+(MC_SRC[sl]?MC_SRC[sl][0]+' '+t(MC_SRC[sl][1]):t('Material'))+' — '+nameOf(m.id)+' @ '+where+': '+n+' '+t('items')+' — '+lines.slice(0,3).join(', ').slice(0,80)+(wl?' ('+t(wl)+')':'')+(r.note?' — '+String(r.note).slice(0,60):'')),'mat',{mat:r.id});}catch(e){console.warn('p11 tell',e);}}
P11.xGo=function(){const r=XC&&matOf(XC.id),m=M();if(!r||!m||!XW)return;const ts=wTs(XW);
  if(XC.mode==='need'){let ed=false;try{ed=liCanEdit('mats',r,m);}catch(e){ed=r.from===m.id;}if(!ed)return;r.needAt=ts;
    const early=ymdOf(new Date(ts))<ymdOf(new Date(r.ts||Date.now()));if(early&&pOK())r.back=true;else if(r.back&&!early)r.back=false;   /* a day before the request was even made = entered later */
    try{liTouch('mats',r);}catch(e){save();}close('m-p11n');if(opened('m-p11x')&&curT===r.id)reTrack();try{home();}catch(e){}return;}
  if(!canConv(r,m))return;const back=wBack(XW)&&pOK();
  r.quote=false;r.qconv={by:m.id,at:Date.now()};r.needAt=ts;r.when=wWhen(XW);r.src=XSRC;if(back)r.back=true;try{liTouch('mats',r);}catch(e){save();}
  if(!back)tellOffice(r,m);   /* the same message the material office gets for a new request */
  close('m-p11n');toast('📦 '+L(isMen(m)?'Request saved':'Sent to Menachem'),'green');if(opened('m-p11x')&&curT===r.id)reTrack();try{home();}catch(e){}try{renderMat();}catch(e){}};
P11.quote=v=>{QUOTE=!!v&&canQ();saveCart();reReview();};
/* the day the supplier said it comes (set in Purchasing on the items): only the day, never a price or a store */
function expOf(r){let last='',bo=false;try{liItems(r).forEach(i=>{if(i.done||(num(i.pk)||0)>0)return;if(i.bo)bo=true;if(i.eta&&(!last||i.eta>last))last=i.eta;});}catch(e){}
  return {last,bo,txt:last?L('Expected')+' '+dayL(last):bo?L('Back ordered'):''};}

/* ---------- G: track it ---------- */
let curT=null;
/* 12/27: the two marks the old checklist page shows to people who handle material ("Not sure — check", "New item") are on the request page too, now that a manager lands here from a notification. Never for the crews. */
function p11Marks(i,m){let ok=false;try{ok=canHandleMat(m);}catch(e){}if(!ok)return '';let s=null;try{s=i.sid?mcGet(i.sid):null;}catch(e){}
  return (i.ai==='unsure'?' <span class="p11tag" style="background:#fdecc8;color:#7a4b00;white-space:nowrap">'+E(tt('Not sure — check'))+'</span>':'')+(s&&s.ai&&Date.now()-(+s.ai.ts||0)<14*864e5?' <span class="p11tag" style="white-space:nowrap">'+E(tt('New item'))+'</span>':'');}
P11.track=function(id,re){if(!re&&id!==curT)gMore=false;const r=(D.mats||[]).find(x=>x.id===id);if(!r){toast(tt('That list is not on this phone (yet).'));return;}curT=id;esLoad();const m=M();
  const its=p11Its(r);try{if(its.some(i=>p11Marks(i,m)))gMore=true;}catch(e){}   /* a marked line is never hidden behind "show all" for the people who must check it */
  const ix=stepIx(r);const st=stOf(r);const v=srcL(r);
  const srcTxt=v==='garage'?L('Pick up at the garage'):v==='pickup'?L('Pick up at the store'):L('Deliver to the job');
  const tm=ts=>ts?(()=>{try{return fmtT(ts)}catch(e){return new Date(ts).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}})():'';
  const day=ts=>ts?(()=>{try{return when(ts)}catch(e){return ''}})():'';
  const steps=[[L('Asked'),day(r.ts)],[L('Ordered / preparing'),ix===2?day(r.stAt):''],[L('Ready / on the way'),r.readyAt?day(r.readyAt):''],[L('At the job'),r.got?day(r.got.at):'']];
  const cs0=(()=>{try{return liComments(r)}catch(e){return []}})();const ed0=(()=>{try{return liCanEdit('mats',r,m)}catch(e){return r.from===m.id}})();const ar=arrOf(r);
  const ex=expOf(r);
  const glass=r.quote?'<div class="p11gl"><p>'+E(L('Price only'))+'</p><h2>'+E(L(r.qdone?'The price is ready':'Menachem is getting a price'))+'</h2><p>'+E(L(r.qdone?'Look in the messages. Nothing is ordered yet.':'Nothing is ordered yet.'))+'</p></div>'
    :ar?'<div class="p11gl"><p>'+E(L(ar[0]))+'</p><h2>'+E(whenAt(ar[1]))+'</h2><p>'+E(srcTxt)+(ar[0]!=='Arrives'&&ed0?' · <button class="p11lk" onclick="P11.needEdit()">'+E(L('Change'))+'</button>':'')+'</p></div>'
    :(ed0&&!isDone(r)?'<div class="p11gl"><p>'+E(L('When does it have to be at the job?'))+'</p><button class="p11dt p11dtb" onclick="P11.needEdit()">'+E(L('Pick a day and time'))+'</button><p>'+E(srcTxt)+'</p></div>':'');
  const lastC=cs0[cs0.length-1];const mb='<button class="p11rb" onclick="P11.chat()" aria-label="'+E(L('Messages'))+'">'+I('msg',19)+(cs0.length?'<u class="'+(lastC.by!==m.id?'nw':'')+'">'+cs0.length+'</u>':'')+'</button><button class="p11rb" onclick="P11.close(\'m-p11x\')" aria-label="'+E(L('Close'))+'">'+I('x',19,2.2)+'</button>';
  let h='<div class="p11body p11tb0">'+topBox('<h1>'+E(sName(r.site)||r.addr||L('No job picked'))+'</h1><div class="p11meta">'+its.length+' '+E(L('items'))+' · '+E(whoName(r.from))+' · '+E(day(r.ts))+forTxt(r)+'</div>'+glass,mb)
   +(r.quote?'<div class="p11stp">'+[L('Asked'),L('Price ready')].map((s,i)=>{const qi=r.qdone?2:1;return '<div class="'+(i<qi?'d':'x')+'"><i>'+(i<qi?I('chk',14,2.6):(i+1))+'</i>'+E(s)+'</div>';}).join('')+'</div>'
    :'<div class="p11stp">'+steps.map((s,i)=>'<div class="'+(i<ix?'d':(i===ix?'x':''))+'"><i>'+(i<ix?I('chk',14,2.6):(i+1))+'</i>'+E([L('Asked'),L('Ordered'),L('On the way'),L('At the job')][i])+(i===1&&ex.txt&&!r.got&&ix<4?'<small class="p11ex">'+E(ex.txt)+'</small>':'')+'</div>').join('')+'</div>');
  if(r.miss&&!r.got)h+='<div class="p11card p11bad">'+I('alert',18)+'<div class="p11w"><b>'+E(L('Missing at the job'))+'</b><small>'+E((r.miss.items||[]).map(k=>{const i=r[k];return i?nmItem(i).a:'';}).filter(Boolean).join(', ')+(r.miss.note?' — '+r.miss.note:''))+'</small></div></div>';
  if(r.note)h+='<div class="p11note">'+I('note',16)+'<span>'+E(r.note)+'</span></div>';
  h+='<div class="p11list">'+its.slice(0,gMore?999:3).map(i=>{const n=nmItem(i);const q=num(i.q);return '<div class="p11it"><div class="p11w"><b>'+E(n.a)+(i.cu?' <span class="p11tag">'+E(L('custom'))+'</span>':'')+p11Marks(i,m)+'</b>'+(n.b?'<small>'+E(n.b)+'</small>':'')+(!r.got&&!i.done&&!((num(i.pk)||0)>0)&&(i.eta||i.bo)?'<small class="p11exi">'+(i.eta?E(L('Expected')+' '+dayL(i.eta)):'')+(i.bo?' <span class="p11tag p11tagr">'+E(L('Back ordered'))+'</span>':'')+'</small>':'')+'</div><b class="p11qty">'+E(q!==null?fmt(q):i.q||'')+'</b></div>';}).join('')
   +(its.length>3?'<div class="p11it"><button class="p11link p11l" onclick="P11.gMore()">'+E(gMore?L('Show less'):L('Show {n} more').replace('{n}',its.length-3))+'</button></div>':'')+'</div>';
  if(r.photos&&r.photos.length)h+='<div class="p11thumbs" onclick="viewMatPhotos(\''+J(r.id)+'\')">'+r.photos.slice(0,6).map(p=>'<span><img src="'+E(p.d)+'"></span>').join('')+'</div>';
  if(canPdf(m))h+=pdfBlock(r,m);
  if(!r.quote)h+=arrBlock(r,m,ed0);
  const cs=(()=>{try{return liComments(r)}catch(e){return []}})();const ed=(()=>{try{return liCanEdit('mats',r,m)}catch(e){return r.from===m.id}})();const prep=(()=>{try{return mcPrep(r,m)}catch(e){return false}})();
  const canMsg=ed&&(prep||cs.some(c=>c.by!==m.id));
  /* messages moved to the button on top (P11.chat) */
  const more=[];if(prep&&r.from!==m.id)more.push('<button class="p11btn p11ghost" onclick="P11.check(\''+J(r.id)+'\')">'+I('list',18)+E(L('Open checklist'))+'</button>');
  if(ed&&!isDone(r))more.push('<button class="p11link" onclick="P11.check(\''+J(r.id)+'\')">'+E(L('Edit list'))+'</button>');
  h+=more.join('')+'<div style="height:120px"></div></div>';
  /* 12/21: "It's here" stays for as long as nobody said it arrived — also after the office marked the request completed */
  if(r.quote){if(canConv(r,m))h+='<div class="p11foot"><button class="p11btn p11ok" id="p11ordnow" onclick="P11.orderNow(\''+J(r.id)+'\')">'+E(L('Order it now'))+'</button></div>';}
  else if(ed&&!r.got)h+='<div class="p11foot"><div class="p11dual"><button class="p11btn p11ok" onclick="P11.gotAll()">'+I('chk',18,2.4)+E(L("It's here"))+'</button><button class="p11btn p11ghost p11redt" onclick="P11.missing()">'+E(L('Something missing'))+'</button></div></div>';
  open('m-p11x',h);};
/* 12/21 Baruch: pictures of the material at the job (r.arr) + "It's here" for everyone on the request */
const ARR_MAX=8;
const jobNm=r=>sName(r.site)||r.addr||'';
function forTxt(r){const n=(Array.isArray(r.collab)?r.collab:[]).map(first).filter(Boolean);return n.length?' · '+E(L('for'))+' '+E(n.join(', ')):'';}
function matPeople(r,m){/* everyone on the request except the person doing it */const s=new Set();try{D.emps.forEach(e=>{if(matNotify(e))s.add(e.id);});}catch(e){}[r.from,r.to].concat(Array.isArray(r.collab)?r.collab:[]).forEach(id=>{if(id)s.add(id);});if(m)s.delete(m.id);return [...s];}
function arrBlock(r,m,ed){const a=Array.isArray(r.arr)?r.arr:[];const rid=J(r.id);
  const th=a.length?'<div class="p11thumbs p11arrt">'+a.map((p,i)=>'<span><img src="'+E(p.d)+'" alt="" onclick="P11.arrView(\''+rid+'\','+i+')">'+(ed&&(p.by===m.id||canH(m))?'<button onclick="P11.arrRm('+i+')" aria-label="'+E(L('Remove'))+'">'+I('x',13,2.4)+'</button>':'')+'</span>').join('')+'</div>':'';
  const inp='<input type="file" accept="image/*" capture="environment" multiple hidden onchange="P11.arrAdd(this)">';
  if(r.got)return '<div class="p11card p11arrd"><div class="p11arrh"><span class="p11d">'+I('chk',15,2.6)+'</span><div class="p11w"><b>'+E(L('Arrived'))+'</b><small>'+E(whenAt(r.got.at))+' · '+E(first(r.got.by))+'</small></div></div>'+th
    +(ed&&a.length<ARR_MAX?'<label class="p11btn p11ghost">'+I('cam',18)+E(L('Add another picture'))+inp+'</label>':'')+'</div>';
  if(!ed)return th;   /* 12/21: the camera stays for everyone on the request, also when it is already completed */
  return th+(a.length<ARR_MAX?'<label class="p11cam">'+I('cam',24)+'<span>'+E(L(a.length?'Add another picture':'Take a picture of the material'))+'</span>'+inp+'</label>':'');}
function reTrack(){const sc=()=>{const el=$('m-p11x');return el&&el.querySelector('.p11body');};const a=sc(),y=a?a.scrollTop:0;P11.track(curT,true);const b=sc();if(b)b.scrollTop=y;}
P11.arrAdd=function(inp){const r=(D.mats||[]).find(x=>x.id===curT);const m=M();if(!r||!m)return;let ok=false;try{ok=liCanEdit('mats',r,m);}catch(e){ok=r.from===m.id;}if(!ok)return;
  const have=(Array.isArray(r.arr)?r.arr:[]).length;let fs=Array.from(inp.files||[]).filter(f=>!f.type||/^image\//.test(f.type));if(!fs.length)return;
  if(have+fs.length>ARR_MAX){toast(L('Up to {n} pictures').replace('{n}',ARR_MAX));fs=fs.slice(0,Math.max(0,ARR_MAX-have));}
  const wasGot=!!r.got;let told=false;
  fs.forEach(f=>{try{shrink(f,d=>{if(!d)return;if(!Array.isArray(r.arr))r.arr=[];if(r.arr.length>=ARR_MAX)return;r.arr.push({d,by:m.id,ts:Date.now()});try{liTouch('mats',r);}catch(e){save();}
    /* a picture before "It's here" tells nobody on its own; after arrival: one message for the pictures picked together */
    if(wasGot&&!told){told=true;try{pushTo(matPeople(r,m),()=>(t('New picture of the material at')+' '+jobNm(r)+' — '+nameOf(m.id)),'mat',{mat:r.id});}catch(e){}}
    if(curT===r.id&&opened('m-p11x'))reTrack();});}catch(e){}});
  try{inp.value='';}catch(e){}};
P11.arrRm=function(i){const r=(D.mats||[]).find(x=>x.id===curT);const m=M();if(!r||!m||!Array.isArray(r.arr)||!r.arr[i])return;let ok=false;try{ok=liCanEdit('mats',r,m);}catch(e){}if(!ok||!(r.arr[i].by===m.id||canH(m)))return;
  r.arr.splice(i,1);try{liTouch('mats',r);}catch(e){save();}reTrack();};
P11.arrView=function(id,i){const r=(D.mats||[]).find(x=>x.id===id);if(!r||!Array.isArray(r.arr)||!r.arr.length)return;
  try{viewPhotos(r.arr.map(p=>p.d),i||0);const pv=document.getElementById('pv');if(pv&&zTop>=400)pv.style.zIndex=String(zTop+1);}
  catch(e){try{const w=document.getElementById('photoWrap');w.innerHTML=r.arr.map(p=>'<div style="flex:0 0 100%"><img src="'+E(p.d)+'" style="max-width:100%;max-height:70vh;border-radius:10px"></div>').join('');show('m-photo');}catch(e2){}}};
let needEd=false;const dtVal=ts=>{const d=new Date(ts),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());};
P11.need=function(v){const r=(D.mats||[]).find(x=>x.id===curT);if(!r)return;const ts=v?new Date(v).getTime():0;if(v&&!isFinite(ts))return;r.needAt=ts||0;needEd=false;try{liTouch('mats',r);}catch(e){save();}P11.track(curT,true);home();};
P11.chat=function(re){const r=(D.mats||[]).find(x=>x.id===curT);if(!r)return;if(re&&($('m-p11z')||{classList:{contains:()=>true}}).classList.contains('hid'))return;const m=M();const cs=(()=>{try{return liComments(r)}catch(e){return []}})();const ed=(()=>{try{return liCanEdit('mats',r,m)}catch(e){return r.from===m.id}})();const prep=(()=>{try{return mcPrep(r,m)}catch(e){return false}})();
  const canMsg=ed&&(prep||cs.some(c=>c.by!==m.id));const day=ts=>ts?(()=>{try{return when(ts)}catch(e){return ''}})():'';
  const h='<div class="p11sh p11shbig"><div class="p11grab"></div><div class="p11rhd"><h2>'+E(sName(r.site)||r.addr||L('Request'))+'</h2><button class="p11hb" onclick="P11.close(\'m-p11z\')">'+I('x',20,2)+'</button></div><div class="p11meta" style="margin:-4px 0 10px">'+E(L('Messages on this request'))+'</div><div class="p11chat" id="p11chl">'
   +(cs.length?cs.map(c=>'<div class="p11m'+(c.by===m.id?' me':'')+'"><small>'+E(c.by===m.id?L('You'):nameOf(c.by).split(' ')[0])+' · '+E(day(c.ts))+'</small><div>'+E(c.text||'')+'</div></div>').join(''):'<div class="p11meta" style="display:flex;gap:6px;align-items:center;margin:8px 0">'+I('msg',14)+E(L(canMsg?'No messages yet.':'Menachem will message you here if he has a question.'))+'</div>')
   +'</div>'+(canMsg?'<div class="p11reply"><textarea id="p11rep" class="p11in" rows="1" placeholder="'+E(L('Write a message'))+'"></textarea><button class="p11send" onclick="P11.reply()" aria-label="'+E(L('Send'))+'">'+I('chev',18,2.4)+'</button></div>':'')+'</div>';
  open('m-p11z',h,true);const l=$('p11chl');if(l)l.scrollTop=l.scrollHeight;};
let _openList=null,gMore=false;P11.gMore=()=>{gMore=!gMore;P11.track(curT,true);};
P11.check=id=>{try{(_openList||openList)('mats',id);}catch(e){}};
P11.reply=function(){const ta=$('p11rep');if(!ta||!ta.value.trim())return;const r=(D.mats||[]).find(x=>x.id===curT);if(!r)return;r['lc_'+nid('c')]={by:M().id,ts:Date.now(),text:ta.value.trim()};try{liTouch('mats',r);}catch(e){save();}P11.track(curT,true);P11.chat(true);};
P11.gotAll=function(){const r=(D.mats||[]).find(x=>x.id===curT);if(!r)return;const m=M();if(!m||r.got)return;r.got={by:m.id,at:Date.now()};try{liTouch('mats',r);}catch(e){save();}
  const np=(Array.isArray(r.arr)?r.arr:[]).length;
  try{pushTo(matPeople(r,m),()=>(t('Material arrived at')+' '+jobNm(r)+' — '+nameOf(m.id)+(np?' · '+np+' '+t(np===1?'picture':'pictures'):'')),'mat',{mat:r.id});}catch(e){}
  toast('✓ '+L(canH(m)?'Marked as arrived.':'Thanks — Menachem knows everything arrived.'),'green');P11.track(curT,true);home();};
let missSel=null;
P11.missing=function(){const r=(D.mats||[]).find(x=>x.id===curT);if(!r)return;const its=p11Its(r);missSel=missSel&&missSel.id===r.id?missSel:{id:r.id,keys:new Set(),note:''};
  const h='<div class="p11sh p11shbig"><div class="p11grab"></div><h2>'+E(L('What is missing?'))+'</h2><div class="p11rlist">'+its.map(i=>{const on=missSel.keys.has(i.k);const n=nmItem(i);return '<div class="p11it'+(on?'':' dim2')+'" onclick="P11.mT(\''+J(i.k)+'\')"><span class="p11ck'+(on?' on red':'')+'">'+(on?I('x',14,2.6):'')+'</span><div class="p11w"><b>'+E(n.a)+'</b>'+(n.b?'<small>'+E(n.b)+'</small>':'')+'</div><b class="p11qty">'+E(i.q||'')+'</b></div>';}).join('')+'</div>'
   +'<div class="p11srch p11ta" style="margin-top:12px">'+I('note',18)+'<textarea id="p11mn" class="p11in" rows="1" placeholder="'+E(L('Note for Menachem'))+'" oninput="P11.mN(this.value)">'+E(missSel.note)+'</textarea></div>'
   +'<button class="p11btn p11red" style="margin-top:14px" onclick="P11.mSend()">'+E(L('Tell Menachem'))+'</button></div>';open('m-p11m',h,true);};
P11.mT=k=>{if(missSel.keys.has(k))missSel.keys.delete(k);else missSel.keys.add(k);P11.missing();};P11.mN=v=>{missSel.note=v;};
P11.mSend=function(){const r=(D.mats||[]).find(x=>x.id===missSel.id);if(!r)return;if(!missSel.keys.size&&!missSel.note.trim()){toast(L('What is missing?'));return;}const m=M();
  r.miss={by:m.id,at:Date.now(),items:[...missSel.keys],note:missSel.note.trim()};try{liTouch('mats',r);}catch(e){save();}
  const names=r.miss.items.map(k=>r[k]&&r[k].t).filter(Boolean);
  try{pushTo(D.emps.filter(e=>matNotify(e)&&e.id!==m.id).map(e=>e.id),()=>('⚠ '+t('Something missing at')+' '+(sName(r.site)||r.addr)+': '+names.join(', ').slice(0,90)+(r.miss.note?' — '+r.miss.note.slice(0,60):'')+' ('+nameOf(m.id)+')'),'mat',{mat:r.id});}catch(e){}
  missSel=null;close('m-p11m');toast(L('Menachem knows what is missing.'),'green');P11.track(curT,true);home();};

/* ---------- PDFs on a request (Baruch 12/7: "Menachem should be able to upload PDFs by material request") ----------
   Who adds / removes: the people who handle material requests (canHandleMat: owner, site managers, Menachem). Everyone who can open
   the request sees the rows and can open the PDF. Same path as the PDF button of the task form: storeMedia → EX_uploadBlob → private
   storage 'files/media/…'; the record keeps only the address (r.pdfs = [{id,d:'',u,name,kind:'pdf',by,ts,size}], the task form's shape). */
const PDF_MAX=(typeof MEDIA_MAX_MB==='number'?MEDIA_MAX_MB:50)*1048576;   // the job files' limit
const canPdf=m=>{m=m||M();try{return !!m&&canHandleMat(m);}catch(e){return false}};
const PUP={};   // PDFS (declared with the form's state) = new request: [{id,name,url,size,busy}] · PUP[request id] = files still uploading
const pid=()=>'pf'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const isPdfFile=f=>!!f&&(/^application\/(x-)?pdf$/i.test(f.type||'')||(!/^(image|video|audio|text)\//i.test(f.type||'')&&/\.pdf$/i.test(f.name||'')));
const pdfName=f=>String((f&&f.name)||'file.pdf').slice(0,120);
function pdfBusy(){return PDFS.some(x=>x.busy);}
function pdfMine(m){m=m||M();if(PDFS_BY!==(m&&m.id)){PDFS=[];PDFS_BY=(m&&m.id)||'';}return PDFS;}
function pdfNewEntries(m){if(!canPdf(m))return [];return pdfMine(m).filter(x=>x.url&&!x.busy).map(x=>({id:x.id,d:'',u:x.url,name:x.name,kind:'pdf',by:m.id,ts:Date.now(),size:x.size||0}));}
function pdfRow(rid,x,rm){const A="'"+J(rid)+"','"+J(x.id)+"'";
  return '<div class="p11pdf'+(x.busy?' busy':'')+'"><button type="button" class="p11pdfo" onclick="P11.pdfOpen('+A+')"><em>PDF</em><span>'+E(x.name||'PDF')+'</span></button>'
    +(x.busy?'<i class="p11spin"></i>':rm?'<button type="button" class="p11pdfx" aria-label="'+E(L('Remove this PDF'))+'" onclick="P11.pdfRm('+A+')">'+I('x',15,2.4)+'</button>':'')+'</div>';}
const pdfBtn=rid=>'<button type="button" class="p11pdfb" aria-label="'+E(L('Add a PDF'))+'" onclick="P11.pdfPick(\''+J(rid)+'\')">'+I('plus',16,2.2)+'PDF</button>';
function pdfNewIn(){return pdfMine().map(x=>pdfRow('',x,true)).join('')+pdfBtn('');}
function pdfNewH(){return canPdf()?'<div class="p11pdfs" id="p11pdfN">'+pdfNewIn()+'</div>':'';}
function pdfNewDraw(){const el=$('p11pdfN');if(el)el.innerHTML=pdfNewIn();const b=$('p11send');if(b)b.disabled=pdfBusy();}
function pdfBlock(r,m){if(!r)return '';const can=canPdf(m);const L0=(Array.isArray(r.pdfs)?r.pdfs:[]).filter(x=>x&&(x.u||x.d));const up=can?(PUP[r.id]||[]):[];
  if(!L0.length&&!up.length&&!can)return '';
  return '<div class="p11pdfs" data-pdfs="'+E(r.id)+'">'+L0.map(x=>pdfRow(r.id,x,can)).join('')+up.map(x=>pdfRow(r.id,x,false)).join('')+(can?pdfBtn(r.id):'')+'</div>';}
function pdfRedraw(rid){try{if(!rid){pdfNewDraw();return;}if(opened('m-p11x')&&curT===rid)P11.track(rid,true);if(typeof liCur!=='undefined'&&liCur&&liCur.coll==='mats'&&liCur.id===rid)liDraw();}catch(e){}}
let pdfTo='';
P11.pdfPick=function(rid){if(!canPdf())return;pdfTo=rid||'';let i=$('p11pdfIn');
  if(!i){i=document.createElement('input');i.type='file';i.id='p11pdfIn';i.multiple=true;i.accept='application/pdf,.pdf';i.style.display='none';i.onchange=()=>{const fs=[...i.files].slice(0,10);i.value='';fs.forEach(f=>pdfAdd(f,pdfTo));};document.body.appendChild(i);}
  i.click();};
async function pdfAdd(f,rid){const m=M();if(!m||!canPdf(m)||!f)return;const name=pdfName(f);
  if(!isPdfFile(f)){toast('⚠ '+name+' — '+L('Only PDF files can be added here'));return;}
  if(f.size>PDF_MAX){toast('⚠ '+name+' — '+tt('File is too big')+' (max '+Math.round(PDF_MAX/1048576)+' MB)');return;}
  const it={id:pid(),name,url:'',size:f.size||0,busy:true};const box=rid?(PUP[rid]=PUP[rid]||[]):pdfMine(m);box.push(it);pdfRedraw(rid);
  let url='',why='';
  try{const blob=/pdf/i.test(f.type||'')?f:new Blob([f],{type:'application/pdf'});url=await storeMedia(blob,'pdf');}catch(e){why=(e&&e.message)||'';}
  it.busy=false;it.url=url||'';
  if(rid){PUP[rid]=(PUP[rid]||[]).filter(x=>x!==it);if(!PUP[rid].length)delete PUP[rid];}
  if(!url){if(!rid)PDFS=PDFS.filter(x=>x!==it);toast('⚠ '+name+': '+(why||L('Could not add the PDF')));pdfRedraw(rid);return;}
  if(rid){const r=(D.mats||[]).find(x=>x.id===rid);   // the request itself is never touched unless the file is safely stored
    if(r&&canPdf(M())){r.pdfs=(Array.isArray(r.pdfs)?r.pdfs:[]).concat([{id:it.id,d:'',u:url,name,kind:'pdf',by:m.id,ts:Date.now(),size:it.size}]);try{liTouch('mats',r);}catch(e){try{save();}catch(x){}}toast('📄 '+name,'green');}}
  pdfRedraw(rid);}
P11.pdfRm=function(rid,id){const m=M();if(!canPdf(m))return;
  if(!rid){PDFS=pdfMine(m).filter(x=>x.id!==id);pdfNewDraw();return;}
  const r=(D.mats||[]).find(x=>x.id===rid);if(!r||!Array.isArray(r.pdfs)||!r.pdfs.some(x=>x&&x.id===id))return;
  r.pdfs=r.pdfs.filter(x=>x&&x.id!==id);try{liTouch('mats',r);}catch(e){try{save();}catch(x){}}toast(L('PDF removed'));pdfRedraw(rid);};
P11.pdfOpen=function(rid,id){let x=null;if(rid){const r=(D.mats||[]).find(q=>q.id===rid);x=r&&(r.pdfs||[]).find(q=>q&&q.id===id);}else{const y=PDFS.find(q=>q.id===id);if(y&&!y.busy)x={u:y.url,name:y.name};}
  const u=x&&String(x.u||x.d||'');if(!u)return;
  if(typeof EX_view==='function'){EX_view(u,x.name,'pdf');return;}
  try{const a=document.createElement('a');a.href=safeSrc(u);a.download=String(x.name||'file.pdf').replace(/[\\/:*?"<>|]/g,'_');a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();}catch(e){}};

/* ---------- hooks into the app ---------- */
function hook(){
  if(typeof renderMat==='function'&&!renderMat.__p11){const _rm=renderMat;const f=function(){if(ON()){try{home();}catch(e){console.warn('p11 home',e);}return;}const pg=$('pg-mat');if(pg)pg.classList.remove('p11on');return _rm.apply(this,arguments);};f.__p11=1;renderMat=f;window.renderMat=f;}
  if(typeof openMat==='function'&&!openMat.__p11){const _om=openMat;const f=function(){if(FORM()){if(ON()&&Date.now()-rAt<400)return;/* the Material tab no longer jumps into the form */P11.newReq();return;}return _om.apply(this,arguments);};f.__p11=1;openMat=f;window.openMat=f;}
  /* 12/21: each wrapper keeps ITS OWN next step (prev). Before, a second wrap (after Purchasing put its own hook on openList) shared one variable and the two hooks called each other for ever: a manager who opened someone else's request from a notification or a task got nothing at all. */
  if(typeof openList==='function'&&!openList.__p11){const prev=openList;if(!_openList)_openList=openList;const f=function(coll,id){if(coll==='mats'&&ON()){const r=(D.mats||[]).find(x=>x.id===id);const m=M();let prep=false;try{prep=mcPrep(r,m);}catch(e){}
      /* 12/21 (Shauly): a manager on someone else's request went to the old prepare page, where there is no picture and no "It's here". He now gets the request page when the request is for him, is already ordered / ready / completed / arrived, or is only a price; the prepare list is one tap away ("Open checklist"). */
      const forMe=!!r&&Array.isArray(r.collab)&&r.collab.includes(m.id),far=!!r&&(!!r.got||!!r.quote||['ordered','ready','completed'].includes(stOf(r)));
      /* 12/27 Baruch: a manager who opened someone else's OPEN request from a notification still landed on the old Material list page. Everyone now gets the request page; the prepare list stays one tap away ("Open checklist"). */
      if(r){P11.track(id);return;}}return prev.apply(this,arguments);};f.__p11=1;openList=f;window.openList=f;}
  if(window.P2&&P2.newMat&&!P2.newMat.__p11){const _nm=P2.newMat;P2.newMat=function(items,site){if(!FORM())return _nm.apply(this,arguments);try{closeSheet();}catch(e){}if(site)JOB={site,addr:'',sub:''};if(items){FOUND=[];SPOKEN=String(items).replace(/\n/g,', ');eMode='say';P11.newReq();drawE(true);P11.readText(SPOKEN);return;}P11.newReq();};P2.newMat.__p11=1;}
  /* Menachem's checklist shows the note, "all here" and "missing" from the new screens */
  if(typeof liDraw==='function'&&!liDraw.__p11){const _ld=liDraw;const f=function(){const out=_ld.apply(this,arguments);try{if(liCur&&liCur.coll==='mats'){const r=(D.mats||[]).find(x=>x.id===liCur.id);const box=$('liBox');if(r&&box&&(r.note||r.got||r.miss)){const d=document.createElement('div');d.className='p11 p11inj';
      d.innerHTML=(r.note?'<div class="p11note">'+I('note',16)+'<span><b>'+E(tt('Note'))+':</b> '+E(r.note)+'</span></div>':'')+(r.miss&&!r.got?'<div class="p11card p11bad">'+I('alert',18)+'<div class="p11w"><b>'+E(L('Missing at the job'))+' — '+E(nameOf(r.miss.by))+'</b><small>'+E((r.miss.items||[]).map(k=>r[k]&&r[k].t).filter(Boolean).join(', ')+(r.miss.note?' — '+r.miss.note:''))+'</small></div></div>':'')+(r.got?'<div class="p11note p11okn">'+I('chk',16,2.4)+'<span>'+E(L('Arrived — all here'))+' — '+E(nameOf(r.got.by))+'</span></div>':'');
      const h2=box.querySelector('h2');if(h2&&h2.nextSibling)h2.parentNode.insertBefore(d,h2.nextSibling.nextSibling);else box.prepend(d);}
      /* PDFs on the request (Baruch 12/7): under the note, same rows as on the worker's screen */
      if(r&&box){const ph=pdfBlock(r,M());if(ph){const d=document.createElement('div');d.className='p11 p11inj';d.innerHTML=ph;const prev=box.querySelector('.p11inj');const h2=box.querySelector('h2');
        if(prev)prev.after(d);else if(h2&&h2.nextSibling)h2.parentNode.insertBefore(d,h2.nextSibling.nextSibling);else box.prepend(d);}}
      }}catch(e){}return out;};f.__p11=1;liDraw=f;}
  /* sync: redraw what is open when data comes in */
  if(!window.__p11sync){window.__p11sync=1;const _ra=window.renderAll;if(typeof renderAll==='function'){const f=function(){const o=_ra?_ra.apply(this,arguments):undefined;try{if(ON()){if($('pg-mat')&&$('pg-mat').classList.contains('on'))home();if(opened('m-p11x')&&curT)P11.track(curT,true);}}catch(e){}return o;};renderAll=f;window.renderAll=f;}}
}
try{hook();}catch(e){console.warn('p11 hook',e);}
setTimeout(()=>{try{hook();}catch(e){}},0);
document.addEventListener('DOMContentLoaded',()=>{try{hook();}catch(e){}});

/* ---------- look (one style for every screen; light + dark) ---------- */
const css=`
:root{--p11bg:#f5f6f8;--p11card:#fff;--p11line:#e7e9ef;--p11ink:#1d1f27;--p11mut:#7a8195;--p11soft:#f3f4f7;--p11btn:#1d1f27;--p11btnInk:#fff;--p11red:#d93a2b;--p11redInk:#c0392b;--p11redSoft:#fbeeec;--p11ok:#1a6b3a;--p11okBtn:#1a6b3a;--p11okSoft:#e8f7ed;--p11amb:#7a4a00;--p11ambSoft:#fff4e0;--p11dim:rgba(20,22,30,.34)}
html[data-theme=dark]{--p11bg:#000;--p11card:#1c1c1e;--p11line:#2c2c2e;--p11ink:#f2f2f7;--p11mut:#98989f;--p11soft:#2c2c2e;--p11btn:#f2f2f7;--p11btnInk:#000;--p11red:#d93a2b;--p11redInk:#ff8a80;--p11redSoft:#3a2320;--p11ok:#5fd38a;--p11okBtn:#1f8a4c;--p11okSoft:#12331f;--p11amb:#f5c26b;--p11ambSoft:#3a2b05;--p11dim:rgba(0,0,0,.6)}
#pg-mat.p11on>:not(#p11home):not(h2):not(.p8h2){display:none!important}
.p11{color:var(--p11ink);-webkit-font-smoothing:antialiased}
.p11 button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.p11 .p11in{font:inherit;color:var(--p11ink);background:transparent;border:0;outline:0;box-shadow:none;padding:0;margin:0;width:100%;min-width:0;-webkit-appearance:none;appearance:none}
.p11 textarea.p11in{resize:none;line-height:1.35;min-height:0!important;height:auto;field-sizing:content;max-height:120px}
.p11 .p11big textarea.p11in{max-height:46vh;min-height:48px!important;line-height:1.5;font-size:16px}.p11 .p11big .p11mic{align-self:flex-start}.p11spin.sm{width:12px;height:12px;display:inline-block;vertical-align:-2px}
.p11 .p11in::placeholder{color:var(--p11mut);opacity:1}
.p11ov.ov{position:fixed!important;inset:0!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;background:var(--p11bg)!important;box-shadow:none!important;border:0!important;padding:0!important}
.p11ov.ov.hid{display:none!important}
.p11ov.p11sheet{background:var(--p11dim)!important;justify-content:flex-end!important}
.p11hdr{display:flex;align-items:center;gap:4px;padding:calc(env(safe-area-inset-top) + 8px) 10px 6px;flex:none}
.p11hdr h3{flex:1;text-align:center;margin:0;font-size:16.5px;font-weight:650;color:var(--p11ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.p11hb{width:40px;height:40px;display:flex;align-items:center;justify-content:center;color:var(--p11ink);border-radius:12px}
.p11body{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:4px 16px 0;overscroll-behavior:contain}
.p11sec{font-size:12.5px;font-weight:600;color:var(--p11mut);margin:18px 2px 8px}
.p11 .p11card{display:block;width:100%;box-sizing:border-box;text-align:left;background:var(--p11card);border:1px solid var(--p11line);border-radius:16px;padding:14px 16px;margin-bottom:10px;color:var(--p11ink)}
.p11list{background:var(--p11card);border:1px solid var(--p11line);border-radius:16px;padding:0 14px}
.p11it{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--p11line);width:100%;text-align:left}
.p11it:last-child{border-bottom:0}.p11it.dim .p11w b{color:var(--p11mut);font-weight:500}.p11it.dim2{opacity:.6}
.p11w{flex:1;min-width:0}.p11w b{display:block;font-weight:600;font-size:15px;line-height:1.3;color:var(--p11ink)}.p11w small{display:block;color:var(--p11mut);font-size:12.5px;margin-top:2px;line-height:1.3}
.p11meta{color:var(--p11mut);font-size:12.5px;margin-top:3px;line-height:1.35}
.p11 .p11job .p11w b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p11 .p11job{display:flex;box-sizing:border-box;align-items:center;gap:12px;width:100%;text-align:left;background:var(--p11card);border:1px solid var(--p11line);border-radius:16px;padding:11px 14px}
.p11ji{width:38px;height:38px;border-radius:11px;background:var(--p11redSoft);color:var(--p11redInk);display:flex;align-items:center;justify-content:center;flex:none}
.p11pick .p11ji{width:34px;height:34px}
.p11lnk{color:var(--p11redInk);font-weight:600;font-size:13.5px;flex:none}
.p11srch{display:flex;gap:10px;align-items:center;background:var(--p11card);border:1px solid var(--p11line);border-radius:14px;padding:11px 12px 11px 14px;color:var(--p11mut)}
.p11srch.p11ta{align-items:flex-start}.p11srch.p11ta svg{margin-top:2px;flex:none}
.p11srch .p11in{font-size:15px}
.p11mic{color:var(--p11ink)!important;display:flex;flex:none}
.p11stp{display:flex;align-items:center;background:var(--p11soft);border-radius:11px;flex:none}
.p11stp button{width:34px;height:34px;display:flex;align-items:center;justify-content:center;color:var(--p11ink)}
.p11stp input{width:40px;text-align:center;font:inherit;font-weight:650;font-size:15px;background:transparent;border:0;color:var(--p11ink);padding:0;outline:0;-webkit-appearance:none}
.p11add{width:34px;height:34px;border-radius:11px;border:1.5px solid var(--p11line)!important;color:var(--p11ink);display:flex;align-items:center;justify-content:center;flex:none}
html[data-theme=dark] .p11add{border-color:#48484a!important}
.p11btn{display:flex!important;align-items:center;justify-content:center;gap:8px;width:100%;background:var(--p11btn)!important;color:var(--p11btnInk)!important;font-weight:600!important;border-radius:15px!important;padding:15px!important;font-size:16px!important;border:0!important;box-sizing:border-box}
.p11btn[disabled]{opacity:.45}
.p11btn.p11red{background:var(--p11red)!important;color:#fff!important}.p11btn.p11ok{background:var(--p11okBtn)!important;color:#fff!important}
.p11btn.p11ghost{background:var(--p11card)!important;color:var(--p11ink)!important;border:1px solid var(--p11line)!important}
.p11btn.p11redt{color:var(--p11redInk)!important}
.p11link.p11l{margin:6px 0 0;font-size:13.5px;text-align:left}.p11ic.sm{width:36px;height:36px;margin:0;border-radius:11px;flex:none}.p11duo{grid-template-columns:1fr 1fr!important}.p11listen{text-align:center;padding:36px 10px 20px}.p11listen .p11bigmic{width:120px;height:120px;margin:0 auto}.p11listen .p11lt{font-size:18px;font-weight:600;margin:26px 0 8px;color:var(--p11ink)}.p11listen .p11lq{font-size:15px;margin:0 10px 6px}.p11link{display:block;margin:16px auto 0;color:var(--p11redInk)!important;font-weight:600!important;font-size:14px}
.p11foot{position:absolute;left:0;right:0;bottom:0;padding:14px 16px calc(env(safe-area-inset-bottom) + 14px);background:linear-gradient(rgba(245,246,248,0),var(--p11bg) 34%)}
html[data-theme=dark] .p11foot{background:linear-gradient(rgba(0,0,0,0),#000 34%)}
.p11cart{display:flex!important;align-items:center;width:100%;background:var(--p11btn)!important;color:var(--p11btnInk)!important;border-radius:16px!important;padding:14px 16px!important;font-weight:600;font-size:15.5px}
.p11cart.off{opacity:.55}
.p11cn{background:var(--p11red);color:#fff;border-radius:999px;min-width:24px;height:24px;padding:0 6px;display:inline-flex;align-items:center;justify-content:center;margin-right:10px;font-size:13px;box-sizing:border-box}
.p11cn2{background:#fff;color:var(--p11red);border-radius:999px;min-width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;margin-left:4px;padding:0 6px}
.p11r{margin-left:auto;display:flex;align-items:center;gap:4px;opacity:.85}
.p11pill{display:inline-block;font-size:11.5px;font-weight:600;border-radius:8px;padding:3px 9px;flex:none}
.p11p-ask{background:var(--p11soft);color:var(--p11mut)}.p11p-amb{background:var(--p11ambSoft);color:var(--p11amb)}.p11p-ok{background:var(--p11okSoft);color:var(--p11ok)}.p11p-bad{background:var(--p11redSoft);color:var(--p11redInk)}
.p11top{background:#1b1c22;color:#fff;border-radius:26px;border-top:4px solid #e92c2b;box-shadow:0 12px 30px rgba(0,0,0,.3);padding:14px 16px 16px;position:relative;overflow:hidden;margin:0 -4px 14px}html[data-theme=dark] .p11top{box-shadow:0 0 0 1px #30313b,0 12px 30px rgba(0,0,0,.6)}html:not([data-theme=dark]) .p11top{background:#212229}
.p11top>svg.bgb{position:absolute;right:-46px;top:-36px;width:250px;height:250px;opacity:.13;pointer-events:none}.p11topin{position:relative}
.p11tt{display:flex;justify-content:space-between;align-items:center;gap:10px}.p11wm{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:700;color:#fff;white-space:nowrap}.p11wm span{color:#ff5a4f;font-weight:500}.p11tb{display:flex;gap:10px}
.p11 .p11rb{width:38px;height:38px;border-radius:50%;background:#3b3c47!important;color:#fff!important;display:flex;align-items:center;justify-content:center;position:relative;flex:none}.p11rb u{position:absolute;top:-5px;right:-5px;min-width:19px;height:19px;border-radius:10px;background:#6e6f7b;color:#fff;font-size:11px;font-weight:800;text-decoration:none;display:flex;align-items:center;justify-content:center;padding:0 4px;box-sizing:border-box}.p11rb u.nw{background:#e92c2b}
.p11tabs{display:flex;gap:18px;margin-top:14px;overflow-x:auto;scrollbar-width:none}.p11 .p11tabs button{color:#9a9aa3;font-size:14.5px;font-weight:500;padding:0 0 7px;border-bottom:3px solid transparent;white-space:nowrap}.p11 .p11tabs button.on{color:#fff;font-weight:700;border-bottom-color:#e92c2b}.p11 .p11tabs button.on2{color:#fff}
.p11gl{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:22px;padding:13px 14px;margin-top:14px}.p11gl h2{margin:0;font-size:25px;font-weight:800;letter-spacing:-.01em;line-height:1.15;color:#fff}.p11gl p{margin:3px 0 0;font-size:13.5px;color:#b9bac4}.p11gl p:first-child{margin:0 0 2px}
.p11top h1{font-size:26px;font-weight:800;margin:14px 0 2px;color:#fff;letter-spacing:-.01em}.p11top .p11meta{color:#b9bac4}
.p11 .p11lk{color:#ff8a80;font-weight:700}.p11dt{font:inherit;font-size:14px;margin-top:8px;width:100%;box-sizing:border-box;background:#111113;color:#fff;border:1px solid #3a3a3c;border-radius:10px;padding:9px 10px;color-scheme:dark}
.p11on>h2:first-child,#pg-mat.p11on>.pgh,#pg-mat.p11on>h2{display:none!important}.p11tb0{padding-top:calc(env(safe-area-inset-top) + 10px)!important}
.p11stp{display:flex;background:var(--p11card);border:1px solid var(--p11line);border-radius:18px;padding:13px 4px;margin-bottom:10px}.p11stp div{flex:1;text-align:center;font-size:11.5px;color:var(--p11mut);font-weight:600}.p11stp i{display:flex;width:30px;height:30px;border-radius:50%;background:var(--p11soft);margin:0 auto 6px;align-items:center;justify-content:center;font-style:normal;font-weight:800;font-size:13px}.p11stp .d{color:var(--p11ink)}.p11stp .d i{background:var(--p11ink);color:var(--p11card)}.p11stp .x{color:#e92c2b}.p11stp .x i{background:none;border:2px solid #e92c2b;color:#e92c2b;box-sizing:border-box}
.p11arr{margin:0 0 8px}.p11arp{display:inline-block;background:var(--p11soft);border-radius:8px;padding:4px 10px;font-weight:700;font-size:12.5px}.p11arp.ok{background:var(--p11okSoft);color:var(--p11ok)}
.p11chat{max-height:46vh;overflow:auto}.p11chips{align-items:center}.p11chips .p11dchip{position:relative;display:inline-flex;align-items:center;box-sizing:border-box;overflow:hidden;background:var(--p11card);border:1px solid var(--p11line);border-radius:12px;padding:9px 13px;font-size:14px;font-weight:600}.p11chips .p11dchip.on{background:var(--p11btn);color:var(--p11btnInk);border-color:var(--p11btn)}.p11dchip input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
.p11pr{display:flex;gap:4px;margin:12px 0 9px}.p11pr i{flex:1;height:5px;border-radius:3px;background:var(--p11soft)}.p11pr i.on{background:var(--p11ok)}
.p11rt{display:flex;justify-content:space-between;align-items:center;gap:10px}.p11rt b{font-weight:600;font-size:15.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.p11hint{color:var(--p11mut);font-size:13px;display:flex;gap:7px;align-items:center}.p11hint span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p11hint svg{flex:none}
.p11seg{display:flex;background:var(--p11soft);border-radius:12px;padding:3px;margin-bottom:12px}
html:not([data-theme=dark]) .p11seg{background:#e9ebf0}
.p11seg button{flex:1;text-align:center;padding:8px!important;border-radius:9px!important;font-size:13.5px!important;font-weight:600!important;color:var(--p11mut)!important}
.p11seg button.on{background:var(--p11card)!important;color:var(--p11ink)!important;box-shadow:0 1px 3px rgba(0,0,0,.08)}
html[data-theme=dark] .p11seg button.on{background:#3a3a3c!important}
.p11seg2{width:60%;margin-top:-4px}
#p11home{padding-bottom:20px}
.p11acts{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}.p11 .p11act{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;background:var(--p11card);border:1px solid var(--p11line);border-radius:16px;padding:10px 14px;font-weight:600;font-size:15px;text-align:left}.p11act span:nth-child(2){flex:1}.p11act .p11ic{width:36px;height:36px;margin:0;border-radius:11px}.p11act>svg{color:var(--p11mut)}
.p11gb{display:inline-flex;gap:4px;align-items:center;background:var(--p11okSoft);color:var(--p11ok);font-size:11.5px;font-weight:600;border-radius:7px;padding:2px 7px;margin-top:4px}.p11gb.no{background:var(--p11soft);color:var(--p11mut)}
.p11gnote{display:flex;gap:10px;align-items:flex-start;background:var(--p11okSoft);color:var(--p11ok);border-radius:14px;padding:12px 14px;margin-top:12px;font-size:13.5px;line-height:1.35}.p11gnote svg{flex:none;margin-top:1px}
.p11gchips{flex-wrap:nowrap!important;overflow-x:auto;margin-top:10px;padding-bottom:2px;scrollbar-width:none}.p11gchips::-webkit-scrollbar{display:none}.p11gchips button{white-space:nowrap;flex:none}
.p11grow .p11w b{font-size:14.5px}.p11cnt{flex:none;text-align:right;font-size:19px;font-weight:700;min-width:36px;line-height:1.1}.p11cnt small{display:block;font-size:11px;color:var(--p11mut);font-weight:500}.p11cnt.z{color:var(--p11mut);opacity:.6}
.p11gact{display:flex;gap:6px;flex:none}.p11gact button{border:1px solid var(--p11line)!important;border-radius:10px!important;padding:7px 9px!important;font-size:13px;font-weight:600;background:var(--p11card)!important}
.p11gact button.out{background:var(--p11btn)!important;color:var(--p11btnInk)!important;border-color:var(--p11btn)!important}.p11gact button[disabled]{background:var(--p11soft)!important;color:var(--p11mut)!important;border-color:var(--p11soft)!important;opacity:.7}
.p11seg button[disabled]{opacity:.4}
.p11bigq{display:flex;align-items:center;justify-content:center;gap:20px;margin:22px 0 8px}.p11bigq button{width:54px;height:54px;border-radius:16px!important;background:var(--p11soft)!important;display:flex!important;align-items:center;justify-content:center}.p11bigq input{width:96px;text-align:center;font:inherit;font-size:40px;font-weight:700;background:transparent;border:0;color:var(--p11ink);outline:0;padding:0}
.p11newwrap{position:fixed;left:16px;right:calc(max(16px,env(safe-area-inset-right,0px)) + 68px);bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:59}.p11newwrap .p11btn{height:56px;padding:0 16px!important;border-radius:28px!important;box-shadow:0 6px 18px rgba(217,58,43,.28)}#p11home{padding-bottom:96px}
.p11empty{text-align:center;color:var(--p11mut);padding:40px 20px;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:15px}
.p11empty.sm{padding:22px 10px}.p11empty small{font-size:13px}.p11empty .p11btn{margin-top:8px;width:auto}
.p11trio{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:12px}
.p11trio button{background:var(--p11card)!important;border:1px solid var(--p11line)!important;border-radius:16px!important;padding:14px 4px 12px!important;text-align:center;font-size:13.5px;font-weight:600}
.p11ic{width:42px;height:42px;border-radius:13px;background:var(--p11soft);margin:0 auto 8px;display:flex;align-items:center;justify-content:center;color:var(--p11ink)}
.p11kits{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}.p11kits::-webkit-scrollbar{display:none}
.p11kit{flex:0 0 calc((100% - 16px)/3);box-sizing:border-box;min-width:0;display:flex!important;gap:9px;align-items:center;background:var(--p11card)!important;border:1px solid var(--p11line)!important;border-radius:14px!important;padding:10px 12px!important;text-align:left;color:var(--p11mut)}
.p11kit b{display:block;color:var(--p11ink);font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p11kit span{min-width:0}.p11kit small{display:block;font-size:11.5px}
.p11grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.p11tile{background:var(--p11card)!important;border:1px solid var(--p11line)!important;border-radius:16px!important;padding:14px!important;min-height:104px;text-align:left}
.p11tile .p11ic{margin:0 0 12px;width:40px;height:40px}.p11tile b{display:block;font-size:14.5px;font-weight:600;line-height:1.25}.p11tile small{color:var(--p11mut);font-size:12px}
.p11dtop{padding:4px 16px 10px;flex:none}
.p11dwrap{flex:1;display:flex;min-height:0;border-top:1px solid var(--p11line)}
.p11rail{width:84px;flex:none;overflow:auto;background:var(--p11card);border-right:1px solid var(--p11line);padding-bottom:120px}
.p11rail button{display:block;width:100%;padding:12px 4px!important;text-align:center;font-size:11.5px;color:var(--p11mut);font-weight:500;position:relative;line-height:1.2}
.p11rail button svg{display:block;margin:0 auto 5px}.p11rail button.on{color:var(--p11ink);font-weight:650;background:var(--p11bg)}
.p11rail button.on:before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:var(--p11red)}
.p11right{flex:1;overflow:auto;padding:0 14px;-webkit-overflow-scrolling:touch}
.p11right .p11it{padding:10px 0}
.p11footd{left:84px}
.p11sh{background:var(--p11card);border-radius:22px 22px 0 0;padding:10px 18px calc(env(safe-area-inset-bottom) + 18px);max-height:92vh;overflow:auto;width:100%;box-sizing:border-box}
.p11shbig{max-height:94vh}
.p11sh h2{margin:0 0 4px;font-size:20px;letter-spacing:-.3px;color:var(--p11ink)}
.p11grab{width:38px;height:5px;border-radius:3px;background:var(--p11line);margin:0 auto 14px}
.p11rhd{display:flex;align-items:center;justify-content:space-between}
.p11joblink{display:inline-flex!important;gap:5px;align-items:center;color:var(--p11mut);font-size:13px;margin-bottom:4px}
.p11rlist .p11it{padding:10px 0}
.p11x{color:var(--p11mut);width:30px;display:flex;justify-content:center;flex:none}
.p11tag{display:inline-block;font-size:10.5px;font-weight:600;background:var(--p11soft);color:var(--p11mut);border-radius:6px;padding:1px 6px;vertical-align:2px}
.p11chips{display:flex;gap:8px;flex-wrap:wrap}.p11days{display:flex;gap:6px;overflow-x:auto;margin-top:8px;padding-bottom:4px;-webkit-overflow-scrolling:touch}.p11days button{flex:0 0 auto;min-width:54px;display:flex;flex-direction:column;align-items:center;gap:1px;background:var(--p11card);border:1px solid var(--p11line);border-radius:12px;padding:6px 4px;color:inherit;font:inherit;cursor:pointer}.p11days button b{font-size:17px}.p11days button small{font-size:11px;opacity:.75}.p11days button.on{background:var(--p11btn);color:var(--p11btnInk);border-color:var(--p11btn)}
.p11chips button{display:flex!important;gap:7px;align-items:center;background:var(--p11card)!important;border:1px solid var(--p11line)!important;border-radius:12px!important;padding:9px 13px!important;font-size:14px;font-weight:600}
.p11chips button.on{background:var(--p11btn)!important;color:var(--p11btnInk)!important;border-color:var(--p11btn)!important}
.p11lbl{display:block;font-size:12.5px;font-weight:600;color:var(--p11mut);margin:12px 2px 6px}
.p11box{background:var(--p11soft)!important;border-radius:12px!important;padding:12px!important;font-size:15px!important}
select.p11box{width:auto}
.p11thumbs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.p11thumbs span{position:relative}.p11thumbs img{width:64px;height:64px;object-fit:cover;border-radius:11px;display:block}
.p11thumbs button{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;background:var(--p11btn)!important;color:var(--p11btnInk)!important;display:flex;align-items:center;justify-content:center}
.p11thumbimg{max-height:110px;border-radius:12px;margin-top:10px}
.p11said{display:flex;gap:14px;align-items:center;background:var(--p11card);border:1px solid var(--p11line);border-radius:16px;padding:14px;margin-bottom:10px}
.p11said q{display:block;font-size:15px;line-height:1.4;quotes:none;color:var(--p11ink);margin-top:2px}
.p11bigmic{width:58px;height:58px;border-radius:50%;background:var(--p11soft)!important;display:flex!important;align-items:center;justify-content:center;flex:none;color:var(--p11ink)}
.p11bigmic.on{background:var(--p11red)!important;color:#fff;box-shadow:0 0 0 18px rgba(217,58,43,.15);animation:p11pulse 1.2s infinite}
@keyframes p11pulse{50%{box-shadow:0 0 0 30px rgba(217,58,43,.07)}}
@media (prefers-reduced-motion:reduce){.p11bigmic.on{animation:none}}
.p11thumb{width:58px;height:58px;border-radius:12px;flex:none;background:var(--p11soft);display:flex;align-items:center;justify-content:center;color:var(--p11mut);overflow:hidden}.p11thumb img{width:100%;height:100%;object-fit:cover}
.p11mini{flex:none;background:var(--p11btn)!important;color:var(--p11btnInk)!important;border-radius:10px!important;padding:7px 12px!important;font-size:13.5px;font-weight:600}
.p11warn .p11w b{color:var(--p11amb)}.p11warn .p11w small{color:var(--p11amb);opacity:.85}.p11wi{color:var(--p11amb);flex:none}
.p11alts{padding:4px 0 12px;display:flex;flex-direction:column;gap:6px;border-bottom:1px solid var(--p11line)}
.p11alts button{text-align:left;background:var(--p11soft)!important;border-radius:10px!important;padding:9px 12px!important;font-size:14px}
.p11alts .p11k{color:var(--p11mut)}
.p11spin{width:22px;height:22px;border:3px solid var(--p11soft);border-top-color:var(--p11ink);border-radius:50%;animation:p11sp .8s linear infinite}
@keyframes p11sp{to{transform:rotate(360deg)}}
.p11note{display:flex;gap:8px;align-items:flex-start;background:var(--p11soft);color:var(--p11ink);border-radius:12px;padding:10px 12px;font-size:13.5px;margin:6px 0 10px;line-height:1.35}.p11note svg{flex:none;margin-top:1px;color:var(--p11mut)}
.p11okn{background:var(--p11okSoft);color:var(--p11ok)}.p11okn svg{color:var(--p11ok)}
.p11big h1{margin:2px 0 2px;font-size:24px;letter-spacing:-.4px;color:var(--p11ink);line-height:1.2}
.p11big{margin-bottom:14px}
.p11 .p11tl{padding:8px 16px}
.p11tli{display:flex;gap:12px;align-items:center;padding:7px 0;font-size:14.5px;font-weight:600}.p11tli.off{color:var(--p11mut);font-weight:500}
.p11d{width:24px;height:24px;border-radius:50%;background:var(--p11okSoft);color:var(--p11ok);display:flex;align-items:center;justify-content:center;flex:none}.p11d.o{background:var(--p11soft);color:transparent}
.p11it .p11d{width:22px;height:22px}
.p11tm{color:var(--p11mut);font-size:12.5px;font-weight:400;flex:none}
.p11qty{flex:none;font-weight:650;font-size:15px}.p11qty small{font-weight:500;color:var(--p11mut);font-size:12px}
.p11 .p11bad{display:flex;gap:10px;align-items:flex-start;background:var(--p11redSoft);border-color:transparent;color:var(--p11redInk)}.p11bad .p11w b{color:var(--p11redInk)}.p11bad .p11w small{color:var(--p11redInk);opacity:.85}
.p11msgs{margin-top:10px}
.p11m{padding:2px 0 8px;font-size:14.5px;line-height:1.4}.p11m+.p11m{border-top:1px solid var(--p11line);padding-top:8px}.p11m.me div{color:var(--p11mut)}
.p11m small{display:flex;gap:5px;align-items:center;color:var(--p11mut);font-size:12.5px;margin-bottom:3px}
.p11reply{display:flex;gap:8px;align-items:center;margin-top:8px;background:var(--p11soft);border-radius:12px;padding:8px 8px 8px 12px}.p11send{width:32px;height:32px;border-radius:10px;background:var(--p11btn)!important;color:var(--p11btnInk)!important;display:flex!important;align-items:center;justify-content:center;flex:none}.p11quiet{display:inline-flex!important;gap:6px;align-items:center;color:var(--p11mut)!important;font-size:13px;margin:2px 2px 0}
.p11dual{display:flex;gap:8px}.p11dual .p11btn{flex:1;padding:15px 6px!important;font-size:15px!important}
.p11ck{width:26px;height:26px;border-radius:8px;border:2px solid var(--p11line)!important;flex:none;display:flex!important;align-items:center;justify-content:center;color:#fff}
.p11ck.on{background:var(--p11btn)!important;border-color:var(--p11btn)!important;color:var(--p11btnInk)}.p11ck.on.red{background:var(--p11red)!important;border-color:var(--p11red)!important;color:#fff}
.p11inj{margin:6px 0 10px}
.p11cam{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;width:100%;border:1px dashed var(--p11mut);border-radius:12px;padding:18px 12px;margin:10px 0;color:var(--p11mut);font-size:14.5px;font-weight:600;text-align:center;cursor:pointer}.p11cam span{color:var(--p11ink)}
.p11arrt img{cursor:pointer}.p11arrt{margin:14px 0 10px}
.p11 .p11arrd{margin:10px 0}.p11arrh{display:flex;gap:12px;align-items:center}.p11arrh .p11d{width:30px;height:30px}.p11arrd .p11arrt{margin:14px 0 0}.p11arrd .p11btn{margin-top:14px;padding:12px!important;font-size:15px!important;cursor:pointer}
.p11who{display:flex;flex-direction:column;overflow:hidden}.p11who>*{flex:none}.p11who .p11wl{flex:1 1 auto;min-height:120px;overflow:auto;-webkit-overflow-scrolling:touch;margin-top:6px}.p11wl .p11it{cursor:pointer}
.p11pdfs{display:flex;flex-direction:column;gap:6px;margin:12px 0 4px}.p11pdfs:empty{display:none}
.p11pdf{display:flex;align-items:center;gap:4px;background:var(--p11soft);border:1px solid var(--p11line);border-radius:12px;padding:0 4px 0 0;min-width:0}
.p11pdfo{flex:1;min-width:0;display:flex!important;align-items:center;gap:9px;padding:10px 6px 10px 12px!important;background:none!important;border:0!important;color:var(--p11ink)!important;font-size:14px;font-weight:600;text-align:left}
.p11pdfo em{flex:none;font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.4px;color:var(--p11redInk);background:var(--p11redSoft);border-radius:6px;padding:3px 6px}.p11pdfo span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.p11pdfx{flex:none;width:34px;height:34px;display:flex!important;align-items:center;justify-content:center;background:none!important;border:0!important;color:var(--p11mut)!important;border-radius:9px!important;padding:0!important}
.p11pdf.busy .p11pdfo{opacity:.55}.p11pdf .p11spin{display:block;flex:none;width:16px;height:16px;border-width:2px;margin:0 9px;box-sizing:border-box}
.p11pdfb{align-self:flex-start;display:inline-flex!important;align-items:center;gap:7px;background:var(--p11card)!important;border:1px solid var(--p11line)!important;border-radius:12px!important;padding:9px 13px!important;font-size:14px;font-weight:600;color:var(--p11ink)!important}
.p11seg{display:flex;background:var(--p11soft);border-radius:13px;padding:3px;margin:14px 0 2px}
.p11seg button{flex:1;padding:10px 6px!important;border-radius:10px!important;font-size:14.5px;font-weight:600;color:var(--p11mut)!important;text-align:center}
.p11seg button.on{background:var(--p11card)!important;color:var(--p11ink)!important;box-shadow:0 1px 3px rgba(0,0,0,.14)}
html[data-theme=dark] .p11seg button.on{background:#48484a!important}
.p11segn{margin:8px 2px 4px}
.p11calh{display:flex;align-items:center;justify-content:space-between;margin:10px 0 8px}.p11calh b{font-size:16px;font-weight:700}
.p11calh button{width:44px;height:44px;display:flex!important;align-items:center;justify-content:center;border-radius:12px!important;border:1px solid var(--p11line)!important;background:var(--p11card)!important}
.p11calw,.p11calg{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
.p11calw span{font-size:11.5px;font-weight:600;color:var(--p11mut);padding:4px 0}
.p11calg button{height:44px;border-radius:12px!important;font-size:15.5px;font-weight:600;display:flex!important;align-items:center;justify-content:center}
.p11calg button.sat{color:var(--p11mut)!important;font-weight:500}
.p11calg button.td{box-shadow:inset 0 0 0 2px #e92c2b}
.p11calg button.on{background:var(--p11btn)!important;color:var(--p11btnInk)!important}
.p11calg button[disabled]{opacity:.28}
.p11cal{padding-bottom:calc(env(safe-area-inset-bottom) + 26px)}
.p11tml{max-height:56vh;overflow-y:auto;-webkit-overflow-scrolling:touch;margin-top:6px}.p11tml .p11it{padding:13px 2px;min-height:26px}.p11tml .p11it b{font-weight:600;font-size:16px}.p11tml .p11tmon b{font-weight:800}
.p11dtb{display:block!important;text-align:left;font-weight:600;background:#111113!important;color:#fff!important;border:1px solid #3a3a3c!important;border-radius:10px!important;padding:11px 12px!important}
.p11stp .p11ex{display:block;font-size:10.5px;font-weight:600;color:var(--p11mut);margin-top:2px;line-height:1.2}
.p11stp:has(.p11ex){align-items:flex-start}
.p11exi{color:var(--p11mut)}
.p11tag.p11tagr{background:var(--p11redSoft);color:var(--p11redInk)}
`;
const st=document.createElement('style');st.id='p11css';st.textContent=css;document.head.appendChild(st);
})();
