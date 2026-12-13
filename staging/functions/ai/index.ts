// STAGING copy of the "ai" function, hardened for label reading. Works only once the staging secret ANTHROPIC_API_KEY is set.
// Security: the Anthropic key lives only in the server secret ANTHROPIC_API_KEY (never in the app or the repo);
// only signed-in team members can call it; photos are passed straight through and never stored or logged;
// every call is counted (public.ai_take): 60 per person per day, 400 per team per day, 3,000 per month;
// label photos larger than ~1.5 MB are refused. Label reading ("label") uses Claude Sonnet 5.5 — in the staging comparison it
// read 40/40 hard labels (Haiku 5.5: 39/40, Opus 5.5: 40/40 at twice Sonnet's price) — with a short answer.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

// ───── action "task": fill the New task form from one spoken / typed sentence (any language, messy voice-to-text) ─────
// Input  {action:"task", text, today:"YYYY-MM-DD", weekday, tz:"America/New_York", people:[{id,name,nicknames:[]}], crews:[{id,name,men:[ids]}],
//         sites:[{id,addr}], types:[{id}]}   (about 10–12 KB with 200 sites)
// Output {task:{who:[ids], crew:id|null, site:id|null, due:{quick:"ASAP"|"Today"|"Tomorrow morning"|"This week"|null, at:"YYYY-MM-DDTHH:mm"|null},
//         type:id|null, priority:boolean, rep:{kind:"d"|"wd"|"w"|"w2"|"w4"|"m", days:[0-6]|null}|null, text:string,
//         confidence:{who,crew,site,due,type,priority,rep,text}}}   — ids only from the lists sent; checked again here, and again in the app.
const TASK_QUICK = ["ASAP", "Today", "Tomorrow morning", "This week"], TASK_REP = ["d", "wd", "w", "w2", "w4", "m"];
const TASK_SYS = `You fill in a task form for an electrical contractor from what was spoken or typed (English, Spanish, Yiddish or mixed). It usually comes from a phone's voice-to-text, which mishears badly: names, street names and trade words often arrive as other real words that only SOUND similar. Always ask yourself what an electrician in Rockland County, NY most likely said.
The sentence may have several lines: each line is one piece said after the other for the SAME task. A later line that says the same thing again is a second try because the phone misheard the first: trust the clearer hearing and do not use the same thing twice. A later line that only adds a person, a place or a time adds to the earlier lines.
Answer with ONE JSON object and nothing else. Keys: who (array of person ids), crew (crew id or null), site (job-site id or null), due ({quick, at}), type (type id or null), priority (boolean), rep ({kind, days} or null), text (string), confidence (object with a number 0..1 for who, crew, site, due, type, priority, rep, text).
Rules:
- Use ONLY ids that appear in the lists you are given. Never invent an id. If you are not sure, leave the field empty (who [], crew null, site null, type null, due {quick:null, at:null}, rep null) and give a low confidence.
- People may be called by a nickname listed in "nicknames" or by a first name that is close in sound. Voice-to-text garbles names badly (for example Menachem may arrive as "Manam", "Minaka", "Menna" or "Nachum"; Shauly as "Sholi", "Surely" or "Shirley"). When the sentence says who the task is for ("for X", "X should", "tell X", "ask X", "X needs to"), pick the person whose name or nickname sounds closest to X, with confidence 0.7, unless two people sound equally close (then leave who empty). A crew is chosen when the sentence names the crew; then put the crew id in crew and leave who empty. If the sentence names one man of a crew, put his id in who.
- "me", "myself", "for me", "I need to" (the speaker doing it himself) mean the person whose id is given as "me". Do not add "me" otherwise.
- site: match the street address said in the sentence to the "addr" of one site. The house number is the strongest clue and is almost always heard right; the street name is often garbled, so among the sites with that house number pick the one whose street SOUNDS closest to the words after the number ("14 back" -> 14 Ibeck Ct, "6K you reached" or "six Cam rich" -> 6 Cameo Ridge Rd, "3 done" / "3 Dawn" / "3 Donna" -> 3 Dunn Rd, "3 Jeffery" -> 3 Jeffrey Pl). Give confidence 0.6 for such a sound match. If no site with that number sounds close, or two sound equally close, leave site null.
- due: use quick ONLY for exactly "ASAP", "Today", "Tomorrow morning" or "This week". For a specific day or time use at = "YYYY-MM-DDTHH:mm" in New York local time, working out relative days from today and weekday (no quick then). A day with no time gets 09:00.
- priority is true only for urgent words (urgent, priority, right now, asap, ahora mismo, urgente...).
- rep: "every day" -> d; "every workday / weekday" -> wd; "every week", "every Wednesday" -> w (days = weekday numbers, Sunday 0, e.g. Wednesday [3]); "every other week / every 2 weeks" -> w2; "every 4 weeks" -> w4; "every month / monthly" -> m. Otherwise null. A repeating task with "every Wednesday" also gets due.at = the next such Wednesday at 09:00.
- type: one of the given type ids that fits the work, else null. Use ONLY ids from the "types" list.
- type "field" (only when "field" is in the "types" list): hands-on electrical work done AT a job site — install, wire, fix, replace, move, add or change something, a change or an add-on the customer asked for, rough or finish work, putting in a temporary service, checking or troubleshooting something on site. Office work ABOUT a job is NOT field and keeps its own type: billing and invoices, estimates and prices, collecting payments, payroll and hours, ordering, picking up or delivering material, booking an inspection, and requests, forms or follow-ups with the utility (O&R). So "do the temp service at 12 Main" is field, but "send the temp service request to O&R" is the O&R type; "add two outlets for the customer" is field, but "bill the customer for the two outlets" is the billing type. If it is not clear whether it is hands-on work or office work, leave type null.
- text: ONLY the work to be done, as a short instruction (usually 2 to 8 words), e.g. "Fix the LED strips". Leave OUT everything else: words about making the task ("make a task", "new task", "task for", "create", "send to", "tell", "I need you to"), the person or crew, the address or job, the day or time, "every Monday", "urgent", and filler ("also", "please", "OK"). Fix voice-to-text slips using what an electrician would say ("3M cooked up line" -> "30 amp cooktop line", "temp service", "GFI", "panel", "rough", "finish", "O&R"); words that belong to a garbled address or name do not go into the text. Keep the language that was spoken. Start with a capital letter, no trailing period. If the sentence has no work in it (only a name, a place or a time), return text "".
Examples (people, sites and dates are only illustrations):
"we need to fix the LED strips at 29 Oxford, Sholi should do it on Monday" -> who [Shauly], site [29 Oxford], due Monday 09:00, type = the field type's id, text "Fix the LED strips"
"make a new task for Yossi, tomorrow morning, check the panel at 10 Aselin" -> who [Yossi], site [10 Aselin], due Tomorrow morning, text "Check the panel"
"Shia book the rough inspection for 43 Rockwood next week Tuesday" -> who [Shia], site [43 Rockwood], due next Tuesday 09:00, type = the inspection type's id, text "Book the rough inspection"
"task for Menachem urgent order 12 GFCI" -> who [Menachem], priority true, type = the material type's id, text "Order 12 GFCI"
"task for Baruch at 10 Aselin" -> who [Baruch], site [10 Aselin], text ""
"make a task for Manam to put in new bulbs at 3 Dawn Rd tomorrow morning" -> who [Menachem], site [3 Dawn], due Tomorrow morning, type = the field type's id, text "Put in new bulbs"
"new task for me, check what Menachem wants to fix in the app" -> who [me], text "Check what Menachem wants to fix in the app"
"crew 2 needs to do the temporary service at 14 Ibeck" -> crew [crew 2], site [14 Ibeck], type = the field type's id, text "Do the temporary service"
"Shia send the temp service request to O&R for 14 Ibeck" -> who [Shia], site [14 Ibeck], type = the O&R type's id, text "Send the temp service request to O&R"`;
function taskCheck(r: any, b: any) {
  const ids = new Set((b.people ?? []).map((x: any) => x.id)), crews = new Set((b.crews ?? []).map((x: any) => x.id)), sites = new Set((b.sites ?? []).map((x: any) => x.id)), types = new Set((b.types ?? []).map((x: any) => x.id));
  const cf = r?.confidence && typeof r.confidence === "object" ? r.confidence : {}; const c = (k: string) => (typeof cf[k] === "number" ? Math.max(0, Math.min(1, cf[k])) : 0.5);
  const at = typeof r?.due?.at === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(r.due.at) ? r.due.at : null;
  const rep = r?.rep && TASK_REP.includes(r.rep.kind) ? { kind: r.rep.kind, days: Array.isArray(r.rep.days) ? [...new Set(r.rep.days.map(Number).filter((x: number) => x >= 0 && x <= 6))].sort() : null } : null;
  return { task: {
    who: Array.isArray(r?.who) ? [...new Set(r.who.filter((x: any) => typeof x === "string" && ids.has(x)))] : [],
    crew: typeof r?.crew === "string" && crews.has(r.crew) ? r.crew : null,
    site: typeof r?.site === "string" && sites.has(r.site) ? r.site : null,
    due: { quick: !at && TASK_QUICK.includes(r?.due?.quick) ? r.due.quick : null, at },
    type: typeof r?.type === "string" && types.has(r.type) ? r.type : null,
    priority: r?.priority === true, rep, text: typeof r?.text === "string" ? r.text.slice(0, 1200) : "",
    confidence: { who: c("who"), crew: c("crew"), site: c("site"), due: c("due"), type: c("type"), priority: c("priority"), rep: c("rep"), text: c("text") } } };
}
async function taskAction(b: any, key: string) {
  const text = typeof b?.text === "string" ? b.text.trim().slice(0, 1200) : "";
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(String(b?.today ?? ""))) return { status: 400, body: { error: "bad request" } };
  const cap = (a: any, n: number) => (Array.isArray(a) ? a.slice(0, n) : []);
  const clean = { people: cap(b.people, 300).filter((x: any) => x && typeof x.id === "string").map((x: any) => ({ id: x.id, name: String(x.name ?? "").slice(0, 60), nicknames: cap(x.nicknames, 6).map((n: any) => String(n).slice(0, 30)) })),
    crews: cap(b.crews, 50).filter((x: any) => x && typeof x.id === "string").map((x: any) => ({ id: x.id, name: String(x.name ?? "").slice(0, 60), men: cap(x.men, 40).filter((m: any) => typeof m === "string") })),
    sites: cap(b.sites, 600).filter((x: any) => x && typeof x.id === "string").map((x: any) => ({ id: x.id, addr: String(x.addr ?? "").slice(0, 60) })),
    types: cap(b.types, 20).filter((x: any) => x && typeof x.id === "string").map((x: any) => ({ id: x.id })) };
  const meId = typeof b?.me === "string" && clean.people.some((p: any) => p.id === b.me) ? b.me : null;
  const user = JSON.stringify({ sentence: text, me: meId, today: b.today, weekday: String(b.weekday ?? "").slice(0, 12), timezone: "America/New_York", ...clean });
  // 12/6: about 1 call in 8 failed (AI busy, or an answer that was not clean JSON) and the form stayed empty — try a second time before giving up, and log why
  let o: any = null, lastErr = "ai error";
  for (let attempt = 1; attempt <= 2 && !o; attempt++) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-5-5", max_tokens: 700, system: TASK_SYS, messages: [{ role: "user", content: user }] }) });
      const j = await r.json();
      if (!r.ok) { lastErr = j?.error?.message ?? "ai error"; console.log("task-fail", JSON.stringify({ attempt, status: r.status, err: String(lastErr).slice(0, 200) })); continue; }
      const txt = (j.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
      try { o = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1)); } catch { o = null; lastErr = "ai answer was not JSON"; console.log("task-fail", JSON.stringify({ attempt, err: lastErr, stop: j?.stop_reason, got: txt.slice(0, 300) })); }
    } catch (e) { lastErr = "ai error"; console.log("task-fail", JSON.stringify({ attempt, err: String(e).slice(0, 200) })); }
  }
  if (!o) return { status: 502, body: { error: lastErr } };
  const out = taskCheck(o, clean);
  try { console.log("task-fill", JSON.stringify({ said: text.slice(0, 200), lists: { people: clean.people.length, crews: clean.crews.length, sites: clean.sites.length }, raw: { who: o?.who, crew: o?.crew, site: o?.site, due: o?.due, type: o?.type, conf: o?.confidence }, out: out.task })); } catch { /* log only */ }
  return { status: 200, body: out };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: ok } = await sb.rpc("is_member");
  if (!ok) return json({ error: "not allowed" }, 401);
  const key = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
  if (!key) return json({ error: "AI is not switched on yet" }, 503);
  let body: any; try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (body?.action === "task") {   // fill the New task form from one sentence (quick model, counted like every other AI call)
    const { data: okTask, error: capTask } = await sb.rpc("ai_take", { p_kind: "quick" });
    if (capTask || okTask !== true) return json({ error: "daily AI limit reached — try again tomorrow" }, 429);
    const res = await taskAction(body, key); return json(res.body, res.status);
  }
  const { messages, images, system, tier } = body ?? {};
  if (!Array.isArray(messages) || !messages.length) return json({ error: "bad request" }, 400);
  const kind = tier === "label" ? "label" : tier === "quick" ? "quick" : "full";
  // scanner label reading: at most 2 photos of ~1.5 MB each (the app's other AI features keep their old limits)
  const imgs = Array.isArray(images) ? (kind === "label" ? images.slice(0, 2) : images) : [];
  if (kind === "label") for (const im of imgs) if (typeof im?.data !== "string" || im.data.length > 2_000_000 || !/^image\/(jpeg|png|webp)$/.test(im.type)) return json({ error: "photo too large or not a photo" }, 413);
  const { data: allowed, error: capErr } = await sb.rpc("ai_take", { p_kind: kind });
  if (capErr || allowed !== true) return json({ error: "daily AI limit reached — try again tomorrow" }, 429);
  const content: unknown[] = imgs.map((im: any) => ({ type: "image", source: { type: "base64", media_type: im.type, data: im.data } }));
  // purchasing (p31): one PDF quote / invoice, read as a document (at most ~4.5 MB)
  const docs = Array.isArray(body?.docs) ? body.docs.slice(0, 1).filter((d: any) => d?.type === "application/pdf" && typeof d?.data === "string" && d.data.length < 6_500_000) : [];
  for (const d of docs) content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: d.data } });
  const last = messages[messages.length - 1]; content.push({ type: "text", text: kind === "label" ? String(last.content ?? "").slice(0, 4000) : last.content });
  const model = kind === "quick" ? "claude-haiku-5-5" : "claude-sonnet-5-5";
  const t0 = Date.now();
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: kind === "label" ? 400 : 8000, system: system ?? undefined, messages: [...messages.slice(0, -1), { role: "user", content }] }),
  });
  const j = await r.json();
  if (!r.ok) return json({ error: j?.error?.message ?? "ai error" }, 502);
  const text = (j.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
  return json({ text, truncated: j.stop_reason === "max_tokens", model, ms: Date.now() - t0, usage: { in: j.usage?.input_tokens ?? null, out: j.usage?.output_tokens ?? null } });
});
