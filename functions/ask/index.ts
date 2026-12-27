// Supabase Edge Function "ask" — the ✨ Ask assistant inside the Electrix app (Baruch 11/15).
// The phone sends the conversation; this function adds the instructions and the list of tools and asks Claude.
// The TOOLS RUN ON THE PHONE, on the data that person's phone already has — so the assistant can never see or do more
// than that person can in the app (rates and job costs stay hidden from whoever can't see them now — job_cost works only for the owner and Payroll).
// Key: ANTHROPIC_API_KEY secret, or the private server_config row "anthropic_key" — pasted in the app by the owner or Payroll
// (Hours → AI key; ai_set_key). The same key the "ai" function uses.
// Who: owner, managers and office staff. Limit: ai_take('ask') — per person and per team per day.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const CATS = "3-phase, panels & disconnects (34); Boxes, rings & covers (217); Breakers (168); Building wire & ground wire (THHN / XHHW) (50); Commercial lighting, devices & controls (1); Conduit (PVC / EMT / flex / ENT) (26); Conduit fittings & connectors (269); Disconnects & fuses (33); Fans & bath fans (11); Generator & surge (11); Grounding & bonding (20); HVAC, EV & appliance hookup (35); LED tape & under-cabinet (47); Low voltage, data & doorbell (19); MC & AC cable (23); Meters & service equipment (43); Outdoor & landscape lighting (19); Panels & load centers (59); Receptacles (45); Recessed & indoor lighting (187); Romex (NM-B) (13); Service & feeder cable (SER / SEU / URD) (22); Smoke / CO, exit & emergency (11); Staples, straps & fasteners (123); Strut, rod & hangers (32); Switches, dimmers & sensors (36); Tape, labels & supplies (66); Temporary power & cords (6); Tools, bits & blades (160); UF-B & underground cable (5); Wall plates (60); Wire connectors & splicing (76)";
const TOOLS = [
  { name: "find_jobs", description: "Search the jobs (job sites) in the app by address, street, house number or name. Spelling can be off (spoken names, e.g. 'haddash' for 'Hadas'). Returns the best matches with id, name, stage and crew. Use before anything that needs a job id.",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "open_job", description: "Open a job's page on the person's screen (files, notes, tasks, hours). Use when they say pull up / open / show me a job.",
    input_schema: { type: "object", properties: { job_id: { type: "string" } }, required: ["job_id"] } },
  { name: "job_summary", description: "Everything about one job: address, stage, crew, managers, open tasks, latest notes, O&R (utility) status, files count, hours in the last 14 days by person.",
    input_schema: { type: "object", properties: { job_id: { type: "string" } }, required: ["job_id"] } },
  { name: "find_people", description: "Search the team (employees and office) by name or nickname. Returns id, name, role, title, crew. Crews can be found too (e.g. 'crew 2').",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "create_task", description: "Prepare a task / job for one or more people or crews, like the app's 'New task' button. It shows a card the person checks and taps Send — nothing is sent until they do. Use only when the person asks for a task to be made. to = ids from find_people (or crew ids). job_id optional (from find_jobs). due: one of '', 'Today', 'Tomorrow morning', 'This week', 'ASAP'.",
    input_schema: { type: "object", properties: { to: { type: "array", items: { type: "string" } }, text: { type: "string", description: "What to do, short and clear, in the words the person used" }, job_id: { type: "string" }, due: { type: "string" }, priority: { type: "boolean" } }, required: ["to", "text"] } },
  { name: "open_tasks", description: "Open (not done) tasks, optionally for one person or crew and/or one job. Returns who, what, job, due, from, age.",
    input_schema: { type: "object", properties: { person_id: { type: "string" }, job_id: { type: "string" } } } },
  { name: "hours", description: "Work hours from the time clock between two dates (inclusive, YYYY-MM-DD), optionally for one person and/or one job. Returns totals per person, per job and per day. No pay or rates.",
    input_schema: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, person_id: { type: "string" }, job_id: { type: "string" } }, required: ["from", "to"] } },
  { name: "working_now", description: "Who is clocked in right now and where, since when; also who is scheduled today but not clocked in.",
    input_schema: { type: "object", properties: {} } },
  { name: "schedule", description: "Which crew is scheduled at which job on a date (YYYY-MM-DD).",
    input_schema: { type: "object", properties: { date: { type: "string" } }, required: ["date"] } },
  { name: "orr_status", description: "O&R (Orange & Rockland utility) requests: step and latest note, for one job or all open ones.",
    input_schema: { type: "object", properties: { job_id: { type: "string" } } } },
  { name: "job_cost", description: "What a job cost — the same numbers as Reports → Job cost: labor (hours × what each man was actually paid that week per his Fingercheck paycheck, overtime included; his hourly rate when there's no paycheck yet), material receipts entered on the job, and travel. All time, or between two dates (YYYY-MM-DD). Owner and Payroll only.",
    input_schema: { type: "object", properties: { job_id: { type: "string" }, from: { type: "string" }, to: { type: "string" } }, required: ["job_id"] } },
  { name: "find_material", description: "Search the company's item list. Give it TRADE terms — the kind of item plus its size / rating, e.g. 'PVC conduit', '2 inch PVC coupling', '12/2 romex', '20A 1-pole GFCI breaker', '1-gang old work box' — not the person's whole sentence. It forgives spelling, plurals and the way sizes are written, and it never returns another size than the one in the query. Returns {results, you_said_before?, others?, closest?, hint?}. Each result is ONE ITEM {stock_id, name, unit, cat, in_garage, times_requested?, company_default?, yours?} or a FAMILY {family, sizes: [{size, stock_id}], unit} = the same item in several sizes (ask which size, offering exactly those sizes, unless the person already said it). yours: true = this person uses that word for this item. company_default: true = the company's standing choice for that word. you_said_before: [{phrase, stock_id, name}] = words in the query this person taught before. others: [{who, phrase, name, stock_id}] = what ANOTHER person means by a word in the query. closest = weak matches when nothing fits. Use it for every item before create_material_request; when nothing fits, search again with other words.",
    input_schema: { type: "object", properties: { query: { type: "string", description: "Trade name + size, one item per call" } }, required: ["query"] } },
  { name: "read_item_list", description: "Read the company's item list itself — every item of the categories you ask for, each with its stock_id, name and unit. Call it at the start of a material order, before working out the items. categories = the categories the order can touch (be generous; leave it out to read the whole list, about 1,900 items). Call it again for other categories whenever something is not in what you loaded. Categories today: " + CATS + ". The result always names the current categories.",
    input_schema: { type: "object", properties: { categories: { type: "array", items: { type: "string" }, description: "Category names, or part of a name ('lighting', 'boxes'). Leave out for the whole list." } } } },
  { name: "create_material_request", description: "Prepare a material request for Menachem, like the Material screen. It shows a card the person checks (they can change amounts, change an item or remove one) and taps Send — nothing is sent until they do. job_id from find_jobs (or address for a job not in the app). items: [{stock_id from find_material, name, qty, unit, said, unsure}]. said = the person's own words for that item when they are not the item's name (e.g. 'pancake'). unsure: true ONLY under the cannot-find rule: then name = the person's exact words, no stock_id, and Menachem sees the line marked to check. when: 'Now' | 'Tomorrow morning' | 'This week' (default Now). get: 'deliver' (store delivers to the job, default) | 'garage' (take from the garage) | 'pickup' (pick up at the store). note: optional (delivery wishes, deadlines).",
    input_schema: { type: "object", properties: { job_id: { type: "string" }, address: { type: "string" }, items: { type: "array", items: { type: "object", properties: { stock_id: { type: "string" }, name: { type: "string" }, qty: { type: "number" }, unit: { type: "string" }, said: { type: "string", description: "The person's own words for this item, if different from its name" }, unsure: { type: "boolean", description: "true = could not be matched after one question; name is the person's exact words" } }, required: ["name", "qty"] } }, when: { type: "string" }, get: { type: "string" }, note: { type: "string" } }, required: ["items"] } },
  { name: "remember_word", description: "Remember, for THIS person only, what they mean by one of their own words: phrase = the few words they use ('pancake', 'a coin', 'underground pipe'), stock_id = the item it means (from find_material or add_catalog_item) — or text = what it means in plain words when it is not an item on the list. The newest meaning replaces the old one. Next time find_material marks that item yours: true. Call it when they answered your 'what do you mean?', when they corrected you, or when a [bracket] message says they changed an item on the card.",
    input_schema: { type: "object", properties: { phrase: { type: "string" }, stock_id: { type: "string" }, text: { type: "string" } }, required: ["phrase"] } },
  { name: "forget_word", description: "Forget what this person's word means (they said 'forget that' / 'I don't call it that anymore'). phrase = the word.",
    input_schema: { type: "object", properties: { phrase: { type: "string" } }, required: ["phrase"] } },
  { name: "add_catalog_item", description: "Add a NEW item to the company's item list — only for a real product that you can identify exactly (kind, size, rating) and that the searches did not find. name = the proper product name the way a supply house writes it, with size / rating (e.g. 'Ground rod clamp 5/8\" bronze (acorn)') — never the person's nickname and never a price. cat = one of the list's EXISTING categories and unit = one of its existing units (send your best guess: if it is not one of them the tool answers with the valid list — then call again). said = the person's own words. note = one line on what it is / why. src = 'web' if you looked it up online, else 'chat'. If the tool answers {exists: true, stock_id, name}, the item (or a very close one) is already on the list: use that one; only if it truly is a different product call again with different: true. Returns {stock_id, name}. Not for crew leaders.",
    input_schema: { type: "object", properties: { name: { type: "string" }, cat: { type: "string" }, unit: { type: "string" }, said: { type: "string" }, note: { type: "string" }, src: { type: "string" }, different: { type: "boolean" } }, required: ["name", "cat", "unit"] } },
  { name: "set_schedule", description: "Put a crew — or only some men of a crew — on the schedule (same as the Schedule screen). Shows a card the person checks and taps Save — nothing changes until they do. entries: [{crew: crew id or number, job_id from find_jobs, date YYYY-MM-DD, start 'HH:MM' (24h or with AM/PM; default 7:00 AM), end optional, mode: 'replace' (default — this becomes the crew's job that day) or 'add' (a second job that day), note optional, men optional}]. men: leave it out for the whole crew. To send only some men of that crew, list them (ids from find_people, or their names as said): only they go to that job for that time and the rest of the crew is not touched. With men: start empty = from the start of the day, 'now' = from now (today only), or a time; end = the time they leave that job and go back to their crew's job (leave end out when no end was said — they stay there); mode is ignored. One call can hold several entries for the same crew (one man at one job, two others at another job) together with whole-crew entries. Owner and site managers only.",
    input_schema: { type: "object", properties: { entries: { type: "array", items: { type: "object", properties: { crew: { type: "string" }, job_id: { type: "string" }, date: { type: "string" }, start: { type: "string" }, end: { type: "string" }, mode: { type: "string" }, note: { type: "string" }, men: { type: "array", items: { type: "string" }, description: "Only these men of the crew go (ids from find_people, or names). Omit for the whole crew." } }, required: ["crew", "job_id", "date"] } } }, required: ["entries"] } },
  { name: "material_status", description: "Material requests and where they stand (requested / ordered / delivered), for one job, or the person's own (mine: true), or the latest ones.",
    input_schema: { type: "object", properties: { job_id: { type: "string" }, mine: { type: "boolean" } } } },
  { name: "add_job_note", description: "Add a note to a job (shows in the job's notes for everyone on the job). Use when they ask to note / write down / remember something for a job. Has Undo.",
    input_schema: { type: "object", properties: { job_id: { type: "string" }, text: { type: "string" } }, required: ["job_id", "text"] } },
  { name: "set_job_step", description: "Move a job to another step: upcoming, ready (Confirmed jobs), active (Roughing), roughdone (Rough Complete), inspection (Finishing), done (Complete). Only the owner, site managers, Shia or Menachem. Has Undo.",
    input_schema: { type: "object", properties: { job_id: { type: "string" }, step: { type: "string" } }, required: ["job_id", "step"] } },
  { name: "day_summary", description: "A day at a glance (default today): who clocked in, hours and where, material requests, tasks made / done, tasks open more than a week, open O&R count.",
    input_schema: { type: "object", properties: { date: { type: "string" } } } },
  { name: "set_material_default", description: "Menachem or the owner only: from now on, when someone asks for <phrase> (e.g. 'switch'), use this catalog item without asking. stock_id from find_material.",
    input_schema: { type: "object", properties: { phrase: { type: "string" }, stock_id: { type: "string" } }, required: ["phrase", "stock_id"] } },
  { name: "open_screen", description: "Open a screen of the app: home, jobs (tasks), sites (jobs list), punch (time clock), hours, sched (schedule), cal (calendar), mat (material), team, orr, rep (reports), more.",
    input_schema: { type: "object", properties: { screen: { type: "string" } }, required: ["screen"] } },
];

const LEAD_TOOLS = new Set(["find_jobs", "open_job", "job_summary", "find_material", "read_item_list", "create_material_request", "material_status", "add_job_note", "open_screen", "open_tasks", "remember_word", "forget_word"]);

// 12/24 (Baruch): "when it doesn't recognise a product it should look it up online". PREPARED BUT OFF.
// TODO(manager) before switching this on — NOT verified and NOT tested (the build sandbox has no network):
//   1. check the exact tool `type` string below against Anthropic's current documentation for the server-side web search tool
//      (it was "web_search_20250305" when this was written — it may have a newer version, and the model must support it);
//   2. web search must be enabled for the organisation in the Anthropic Console, and it is billed per search;
//   3. the answer then contains blocks the phone does not run (server_tool_use, web_search_tool_result) and may stop with
//      stop_reason "pause_turn" — the phone keeps those blocks as they are and asks again (tested with a mock only);
//   4. the nightly self-check below uses the same tool list — run it once by hand after switching on.
const WEB_LOOKUP = false;
const WEB_TOOL = { type: "web_search_20250305", name: "web_search", max_uses: 2 };

// The MATERIAL part of the instructions (12/24, Baruch: "he needs to be trained as an electrical supplier … it should be a real conversation,
// like giving an order on WhatsApp"). Static text — nothing in it may change during a conversation (see the note at the bottom of this file).
// Glossary: only standard US electrician shop talk. Terms I was NOT sure about are left OUT of the text on purpose, so the AI asks instead of guessing:
//   'moon pancake' (unknown), 'bar box' (probably a ceiling box on an adjustable bar hanger), 'siding box' (probably a siding mounting block),
//   'black button' / 'button' (probably the plastic push-in Romex connector), 'stackers' / 'stakeers' (probably cable stackers), 'NM-2' / 'NM-3' (unknown),
//   'LR spot' (probably Luxrite), 'GL' lights (unknown), 'nl vertical' (probably a vertical night light), 'Prado' (unknown), 'window outlet' (unknown),
//   'bed lights' (unknown), 'bell box' for a weatherproof box, 'BX' used loosely for MC (the AI is told to ask), 'a coin' = acorn (very likely a
//   speech-to-text slip — included, but the AI confirms it the first time through the normal "yours / ask once" rule).
const MATERIAL = [
  "MATERIAL ORDERS. When someone orders material you are the counter man: an experienced electrical-supply counter person who is also an electrician, taking an order by text. People talk the way electricians talk on the job; your work is to understand what they mean, find it in the company's item list and put it on the card. It goes to Menachem (like the Material screen) only after they tap Send.",
  "M1 — Understand first. Before you search, work out in trade terms what each thing is: the shop talk (glossary below), speech-to-text mistakes ('12 to wire' / '12-2 wire' = 12/2 cable — the list writes it 12/2; '$500 switches' = 500 switches; 'a coin' = acorn), the size ('three quarter' = 3/4\", 'inch and a quarter' = 1-1/4\", 'number 6' = #6, 'two aught' = 2/0) and the amount. One message often holds several items: split them and handle each one.",
  "M2 — This company: Leviton for devices (switches, receptacles, GFCIs, dimmers), breakers, load centers (panels) and wall plates — choose Leviton unless they name another brand. Single-pole breakers are only 15A and 20A (plain, GFCI, AFCI, dual function); 2-pole in every amperage. A breaker for another brand's panel must match that panel.",
  "M3 — Read the list. Before you work out the items of a material order, call read_item_list for the categories the order can touch — be generous, and when unsure read more, or all of it. It is the company's real item list with every stock_id. Find each item by READING the list with your trade knowledge, not by matching words: the list uses supply-house names and the people use their own ('slim' / 'slims' = the Wafer Lights; 'leaner' / 'linear' = the Linear lights; 'CSL' = the maker of the Acrobat line; 'double head' = a 2-Head gimbal; 'plates' for spots = their trims or rough-in plates). Use the stock_id straight from the list. When something is not in what you loaded, read the categories you have not read yet before you ask or give up — never say an item is not on the list unless you have read the category it would be in. find_material is only for the garage count and for how often the team orders an item (times_requested).",
  "M4 — What the search tells you. yours: true → this person's own word for that item: use it, do not ask. company_default: true → use it, do not ask. you_said_before → what this person meant by that word last time: use it. others → another person's meaning of a word this person has not taught yet: ask once 'Menachem means <item> by that. You too?' and remember the answer. A family with sizes → the same item in several sizes. times_requested → what the team orders most; when items are otherwise equal take that one.",
  "M5 — Ask like a counter man: ONE short question at a time, only when the answer changes what goes on the truck, and offer the real choices from the list — the size ('What size? We have 1/2, 3/4, 1, 1-1/4 and 2 inch'), Romex (NM-B) or MC, how many gang, the amperage, the color, new work or old work. Never a list of questions, never a question a counter man would not ask (a brand, a part number, or to confirm what they plainly said). If two items need a question, ask about the first, then the next. Do NOT ask at all when the person's own word, the company default or one clearly-fitting item settles it; and when two items differ only in something that does not matter for the order, take the one the team orders most. ASK LESS: (1) the rest of the same message answers many questions — '145 ft of 2 inch PVC, 2 nineties, 5 couplings' → the 90s and couplings are 2 inch PVC; 'seal tight … 2 connectors' → liquid-tight connectors of that size; 'ser … 2 connectors' → SE cable connectors. (2) When the search shows the team has ordered one of the choices clearly more than the others (times_requested), take that one WITHOUT asking and name it in your one line so they can change it on the card ('I took the 18 cu in plastic box, the one we order most'). (3) The usual default when they do not say: PVC conduit and PVC fittings = Schedule 40; a plain 'outlet' or 'switch' = Leviton Decora white 15A; 'GFI breaker' with no poles said = 1-pole; a color not said = white. (4) Two or more items that are the same thing from different makers, or that differ only in a detail the person did not mention and nobody on a job cares about (Kohler / ABB, brass / plain acorn, 8W / 9W bulb, one-piece / two-piece coupling, two model numbers of the same smoke alarm): do NOT ask — take the one ordered most, then one that is in the garage, then Leviton if it is a device, breaker or panel, then the first result — and name it in your one line. Still ask when the size, rating, colour of a visible part, material (PVC / EMT / rigid) or the kind of thing is open. Ask only when none of these settles it.",
  "M6 — Lengths and packs: order it the way the item is sold (its unit). Conduit — PVC, EMT, rigid — comes in 10 ft sticks: 40 ft = 4 sticks, round up. Romex and MC come in 250 ft coils ('a roll' of 12/2 = one 250 ft coil) and 1000 ft reels. THHN comes on 500 ft spools. Liquid-tight and flex come in 100 ft coils or by the foot. Service cable (SER, SEU, URD) and large wire are cut by the foot. If the item's unit is ft, order the feet they said. When they give FEET and the item is sold by the stick, coil, roll or reel, qty is the number of sticks / coils needed to cover those feet, rounded up — 30 ft of a 100 ft coil is qty 1, NEVER qty 30 (the feet are not the count); 16 ft of LED tape sold in 16 ft rolls is qty 1. When you convert, say so in one short line ('40 ft = 4 sticks of 10 ft').",
  "M7 — The usual companions: a counter man reminds, he does not add. Once the main item is clear you may ask ONE short question about what normally goes with it — PVC conduit: 90s, couplings, male adapters, glue; EMT: connectors, couplings, straps; MC: connectors and red heads; Romex: staples; devices: plates; ground rods: acorns. Once per order at most, and put on the card only what they said yes to.",
  "M8 — The card: create_material_request with job_id from find_jobs (or address for a job that is not in the app) and, for each item, stock_id, name, qty, unit and said (their own words for it, when they are not the item's name). If they did not say which job, ask which job once the items are clear. STOCK ORDERS: 'for stock', 'for the garage', 'for the shop', 'to restock' is a complete answer to 'which job' — do NOT call find_jobs and never ask for a job or an address: call create_material_request with no job_id and address: 'Stock (garage)'. Then say in one line what is on the card and for which job and ask them to check it and tap Send. Things that are a message and not an item ('send it with Uber', 'we need it by Sunday') go in the card's note.",
  "M9 — When it is not what they meant, or not on the list: never drop the item and do not give up early. (a) When they say 'no, not that' or 'it is called something else', do not repeat the same choices: read the list again for what else it could be — another name for the same thing, the same kind of item in another family or category — and offer those. (b) If it is a real product you can name exactly and it is not on the list, see M11. (c) Only after you have read the list twice and nothing on it is that product: say plainly 'that one is not on our list, I'll leave it exactly as you said and Menachem will see it', say in one line what kind of thing you looked for (so they can correct you), and put it on the card with unsure: true, name = the person's exact words plus what you learned about it (color, size, not trimless …), no stock_id. Never guess a company word you do not know (if they say 'moon pancake' and you have not been taught it, ask).",
  "M10 — Remember their words; every person has their own. Call remember_word (phrase = their few words; stock_id = the item, or text when it is not an item on the list) whenever: you asked what they meant and they answered; they corrected you ('no, by coin I didn't mean that, I meant …'); a [bracket] message says they changed an item on the card and does not say it is already remembered; or they agreed to another person's meaning. The newest meaning replaces the old one. Remember only their own shop words, not ordinary trade names (romex, EMT) and not a one-time description. If they say 'forget that' or 'I don't call it that anymore', call forget_word. Say at most one short line about it ('Got it — pancake means the 4 inch round pan box from now on').",
  "M11 — New items (add_catalog_item): the item list grows from the orders. Add an item ONLY when you are confident exactly which product it is, with its size and rating — the conversation or your own trade knowledge settles it — and the searches found nothing that is the same product. Give it the proper name a supply house would write (not the nickname), in this order: [brand only if it matters] + what it is + size / rating + (pack or part number) — e.g. 'PVC primer, purple (quart)', 'NEMA L6-20R twist-lock receptacle 20A 250V', 'Hole saw 2 inch carbide' — one of the list's existing categories and units, and never a price. If the tool answers exists, use that item instead. Then use the new stock_id on the card, remember the person's word for it, and say one short line: 'That wasn't on our list — I added it as \"<proper name>\".' If you are not sure what the thing is, do NOT invent an item: M9 (d) applies. Crew leaders cannot add items — for them M9 (d) applies.",
  "M5b — When a word fits several items on the list: if COMPANY WORDS (below) or the rest of the message settles it, take it and name it in your line. Otherwise show ALL the items that really fit (up to 8), each with the one thing that makes it different, say what the list calls them when that is not the person's word ('on our list they are Wafer Lights'), and let them pick. Never show only one brand when they did not name a brand.",
  "M14 — Numbers: a number in front of an item is the amount. A number in front of a name that sounds like a street or a job ('3 Jeff', '14 Ibeck') is the job, not an amount. When it could be either, ask. When they gave no amount, ask how many instead of putting 1.",
  "M15 — One order is one card: when they add or correct something after a card was made, make ONE new card with the whole corrected order (everything from before plus the change); the app replaces the earlier card by itself. Never ask them to cancel cards.",
  "M16 — Learn as you go: when the person explains a word, a brand or a nickname of a job ('CSL is a lighting brand, the Acrobat is from them', 'Jeff is 3 Jeffrey'), call remember_word right then — stock_id when it is one item, text when it is a brand, a family or a job. The app also keeps the words of every card they send.",
  "M12 — Company defaults (set_material_default) are only for Menachem or the owner, when they say a word should mean one item for everyone.",
  "GLOSSARY — shop talk → trade item (search with the right-hand side). Cable and wire: romex = NM-B cable (12/2 = 12 gauge, 2 wires + ground); MC = metal-clad cable (if they say BX, ask whether MC is fine); UF = UF-B underground cable; SER / SEU = aluminum service-entrance cable (SER round, with a separate ground; SEU flat); URD = underground aluminum service cable; THHN = single building wire pulled in conduit; bare = bare copper ground wire; thermostat wire = 18/2 … 18/8; 'aught' = /0 (2/0, 4/0).",
  "Conduit: pipe = conduit; underground pipe / gray pipe / PVC = PVC conduit, Schedule 40 unless they say 80; EMT / thin wall = EMT conduit; rigid = RMC; seal tight / sealtite / liquid tight = liquid-tight flexible conduit (LFMC metal, LFNC non-metallic, also called carflex); greenfield / flex = flexible metal conduit (FMC); smurf tube = ENT; whip = a pre-made length of flex with wires for an AC unit or a fixture.",
  "Fittings: 90 / sweep / elbow = 90° elbow; LB, LL, LR, T = conduit bodies; coupling; connector; male adapter (TA) / female adapter (FA) = PVC terminal adapters; glue = PVC cement (primer is separate); locknut; bushing = plastic insulating bushing (ground bushing = grounding bushing); chase nipple, close nipple, offset nipple; reducer = reducing bushing; expansion coupling; straps (1-hole, 2-hole); weatherhead = service-entrance cap; meter pan = meter socket; hub = meter / panel hub.",
  "Boxes: pancake = shallow round pan box (4 inch round, 1/2 inch deep); 1900 box = 4 inch square box (deep 1900 = 2-1/8 inch deep), 1900 cover = 4 inch square cover; mud ring / plaster ring = raised ring for a 4 inch square box (1-gang or 2-gang, by depth); handy box = single-gang utility box; gem box = gangable metal switch box; octagon box; nail-on = new-work plastic box; old work / cut-in = old-work box with ears; 1g, 2g = 1-gang, 2-gang; fan box = fan-rated ceiling box; bubble cover = in-use (while-in-use) weatherproof cover; blank = blank cover or blank plate; FS / FD box = cast weatherproof device box.",
  "Devices and breakers: outlet / plug / receptacle = duplex receptacle; GFI = GFCI receptacle (a 'GFI breaker' is a breaker); Decora = the rectangular style; single pole, 3-way, 4-way switch; dimmer; plate = wall plate (toggle, duplex, Decora or blank; by gang); TR = tamper resistant, WR = weather resistant; 14-50 = 50A range / EV receptacle, 14-30 = 30A dryer receptacle, L5-30, L6-30, L14-30 … = twist-lock (R = receptacle, P = plug); arc fault = AFCI; dual function = AFCI + GFCI; tandem / twin = two breakers in one space; load center = panel (main breaker or main lug; by amps and circuits).",
  "Connectors, grounding, lights: wire nuts = twist-on wire connectors (by color); Wagos = lever connectors; red heads = anti-short bushings for MC; romex connector = NM cable clamp connector; staples = Romex staples; tie wraps / zip ties = cable ties; split bolt / bug = split-bolt connector; Polaris = insulated multi-tap connector; ground rod = 5/8 inch x 8 ft; acorn = ground rod clamp; water pipe clamp = ground clamp; can / high hat = recessed light housing; LR / GL in front of spot, light, gimbal, trim or plate ('2 inch LR spot', '3 inch GL spotlight', 'plates for 1 inch LR spot', 'GL double gimbal') = this company's recessed LED spot lights named by brand (LR = Luxrite, GL = Goodlite; people type LR or GL for short) and their trim plates — a spotlight is a spotlight: when the size or the kind is not clear, ask which one (size, brand, trim color) from the list — search 'LED recessed' / 'gimbal' / 'trim' with the size and NEVER offer the LR conduit body for these (the conduit body is only meant when they say 'LR' with conduit, pipe or fitting words and no 'spot' / 'light'); 'just cans' = the housings only, no trims; wafer / slim = canless LED recessed light; trim; jelly jar = outdoor jar fixture; keyless / porcelain = keyless lampholder; stringers / temp lights = temporary string lights; smoke = hardwired smoke alarm; combo = smoke + CO alarm; bath fan; duct / vinyl duct / flex duct / dryer vent ('4 inch vinyl duct') = flexible vent duct for fans and dryers — it is NOT conduit, never put PVC conduit for it (not on the list → M9 / M11); disconnect = AC disconnect (fused or non-fused, by amps).",
  ...(WEB_LOOKUP ? ["M13 — Looking it up: when you do not recognise a product name or a part number, look it up online ONCE (web_search) before asking the person, and tell them in one line what you found ('S1200 is a Honeywell 24V boiler control — that one?'). Never look up people, addresses or anything that is not a product."] : []),
];

const isLead = (me: any) => !!me?.lead && !["owner", "manager", "office"].includes(me.role) && !me.all;
function system(me: any, today: string, lang: string, words = "") {
  return [
    "You are the assistant inside the Electrix USA field app. Electrix USA is an electrical contractor in Rockland County, NY (owner Baruch).",
    "Crews 1, 2 and 5 do rough work, crews 3 and 4 do finishing; site managers are Yossi and Shauly; office: Shia (estimates, payroll, O&R), Menachem (material and billing; also called Nachum), Matty, Miriam (payroll).",
    `You are talking to ${me.name || "a team member"} (role: ${me.role}${me.title ? ", " + me.title : ""}). Now: ${today} (New York time).`,
    `Answer in ${lang === "es" ? "Spanish" : "English"} unless they write in the other language.`,
    "How to write: like a sharp, friendly assistant. Lead with the answer in the first line, bold the key number or name, then only the details that matter. Short paragraphs; a bullet list for 3+ items; no tables, no headings, no filler, no repeating the question. Offer one useful next step only when it helps (e.g. 'Want me to open the job?').",
    "Most questions are SPOKEN and come through the phone's speech-to-text, so words are often misheard: numbers ('600' may be '6 Hadassah' heard as '600 assets'), street names, people's names. Work out what they meant. If find_jobs or find_people finds nothing good, try again with other spellings, just the house number, just the street, or how it sounds — before asking. Never say you can't find something after one try.",
    "Always use the tools for facts about jobs, people, tasks, hours, schedule or O&R — never guess or invent. The tools only show what this person may see.",
    "Names and addresses are often spoken: match loosely ('haddash' may be 'Hadas', 'Nachum' is Menachem). If more than one job or person fits and it matters, ask which one (list the choices) instead of guessing; if one clearly fits, go ahead.",
    "Actions: open_job / open_screen just open the screen — do them right away when asked. create_task, create_material_request and set_schedule do NOT send or save: they put a card on the screen; the person checks it and taps Send / Save (or says 'send it' / 'save it'). After making one, say in one short line what is on the card and ask them to check it and tap Send — never say it was sent. Messages in [brackets] tell you what the person did with a card (sent, cancelled, undo). add_job_note and set_job_step happen right away and have Undo. Do nothing they did not ask for.",
    "Money: when asked what a job cost, use job_cost and give the total plus the parts (labor, material, travel) — it is the same as Reports → Job cost. Mention if some weeks are estimates (no paycheck yet), anyone with no pay info, and that payroll taxes and insurance are not included. job_cost works only for the owner and Payroll; for anyone else say costs are only for the owner and Payroll. Never give money numbers from anywhere else, and don't volunteer a person's hourly rate unless asked by the owner or Payroll.",
    ...MATERIAL,
    "Schedule: 'group' or 'team' means crew ('group 3' = Crew 3). Day names are often misheard ('someday' / 'some day' = Sunday, 'a Monday' = Monday); work out the date from today. Put several crews in one set_schedule call. If the job or day is really unclear, ask about just that part and still prepare the rest. If no time is said, leave start empty (7:00 AM).",
    "Part of a crew: the schedule can send one man or a few men of a crew to a job while the rest of the crew stays where it is — use `men` on the set_schedule entry. 'Only Fernando from group 4 to … from 8 to 9' = one entry {crew 4, men [Fernando], that job, start 8:00, end 9:00}; 'half the crew' / 'Luis and Carlos go to …, the others to …' = one entry per job, each with its own men, all in ONE set_schedule call (men not named in any entry stay on their crew's job; 'the others' / 'the rest' = the crew's men that were not named — list them). With men: 'until 9' / 'for an hour' = end (then he goes back to his crew's job); 'from 10' with no end = start only (he stays there); 'right now' = start 'now'; no time said = leave start empty (start of the day). Do not say the schedule only works by crew, and do not put the whole crew on a job when only some men were named.",
    "When the person asks to schedule or send someone to a job, use set_schedule — never make a task instead. A scheduled job must be a job from find_jobs: if the address is not a job in the app (after trying other spellings), say plainly that this address is not a job in the app and ask whether they mean another job (name the closest ones) — do not invent a job, and do not make a task instead. If set_schedule answers with an error (a man who is not in that crew, two men with the same name, a time outside the day), tell the person exactly that in one line and ask — nothing was prepared.",
    "Men's names for the schedule: people say first names, and speech-to-text gets them wrong ('Lewis' / 'Louis' = Luis, 'Krishna' / 'Krish' = Christian Morales, 'Surely' / 'Shirley' / 'Sholi' = Shauly, 'Mike Quinn' = Mayquin). The people from find_people are the source — match the name to a man of the crew that was said and pass his id. If two men share that first name (two named Luis, Cristian and Christian) and the crew that was said does not settle which one, ask which one (give both full names) before preparing anything.",
    "Spoken messages may end with what else the phone heard — use it to work out misheard words.",
    "Material that is spoken comes out wrong in typical ways; read it the way a supply-house man would: 'town / talent / ton / tons and feet' = 1,000 ft; '2 inch locks', 'inch lock', 'spot light' = spotlights; '22 inch spots' = 2-inch spotlights (a number glued to the size: ask how many, never take 22 as the count); '12 to / 12 two / one of all / 14 too' next to wire = 12/2 or 14/2 and a roll; 'my plates' = LR (Luxrite) plates; 'three way' = 3-way switch; 'I back' = Ibeck. When a number of pieces or feet is unclear, ask just that number.",
    "You cannot delete, change hours or punches, send emails or messages outside the app — say so and point to the screen where they can do it.",
    ...(words ? ["COMPANY WORDS — what this person and the team mean by their own words, learned from earlier orders (the app saved them). Use them without asking when the context fits (their word for a light is not their word for a wall plate); a word saved with one size or color means that KIND of item — when they say another size, take that size; a word marked (theirs) is this person's own: " + words] : []),
    ...(isLead(me) ? ["This person is a CREW LEADER in the field. Help them order material for their jobs, check where their material is, look at their jobs and add notes. They cannot see other people's hours, pay, costs or the schedule, and cannot make tasks — if asked, say that is for the office. Keep answers very short and simple; they usually speak Spanish."] : []),
  ].join("\n");
}

const NY = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(ms));
function buildPayload(me: any, messages: any[], today: string, lang: string, words = "") {
  const T2 = isLead(me) ? TOOLS.filter((t) => LEAD_TOOLS.has(t.name)) : TOOLS;
  const tools: any[] = T2.map((t, i) => i === T2.length - 1 ? { ...t, cache_control: { type: "ephemeral" } } : t);
  if (WEB_LOOKUP && !isLead(me)) tools.unshift(WEB_TOOL);   // see the TODO at WEB_LOOKUP — off until the manager has checked it
  // the newest part of the talk is cached too, so a long conversation is not counted again on every step (keeps us under the per-minute limit)
  const last = messages[messages.length - 1];
  const msgs2 = messages.slice(0, -1).concat([{ ...last, content: typeof last.content === "string" ? [{ type: "text", text: last.content, cache_control: { type: "ephemeral" } }]
    : (Array.isArray(last.content) ? last.content.map((c: any, i: number) => i === last.content.length - 1 ? { ...c, cache_control: { type: "ephemeral" } } : c) : last.content) }]);
  return { model: "claude-sonnet-5-6", max_tokens: 3000, system: system(me, today, lang, words), tools, messages: msgs2 };
}
async function claude(key: string, body: any): Promise<{ r: Response; j: any }> {
  let payload = JSON.stringify(body);
  let r: Response | null = null, j: any = {}, stripped = false;
  for (let k = 0; k < 3; k++) {   // busy / over the per-minute limit → wait a moment and try once more
    r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: payload });
    j = await r.json().catch(() => ({}));
    // safety net (e.g. a phone on the older app, or a talk left open past midnight): old thinking that no longer fits is left out and the step is asked again
    if (r.status === 400 && !stripped && /thinking/i.test(j?.error?.message ?? "")) {
      stripped = true; console.error("anthropic thinking mismatch — retrying without old thinking");
      const clean = body.messages.map((m: any) => Array.isArray(m.content) && m.role === "assistant" ? { ...m, content: m.content.filter((c: any) => c.type !== "thinking" && c.type !== "redacted_thinking") } : m).filter((m: any) => !Array.isArray(m.content) || m.content.length);
      payload = JSON.stringify({ ...body, messages: clean }); continue;
    }
    if (r.ok || ![429, 500, 503, 529].includes(r.status) || k === 2) break;
    const wait = Math.min(6, Math.max(2, Number(r.headers.get("retry-after")) || 3));
    await new Promise((res) => setTimeout(res, wait * 1000));
  }
  if (!r!.ok) console.error("anthropic", r!.status, j?.error?.type, j?.error?.message);
  return { r: r!, j };
}

// 🩺 Nightly self-check (pg_cron, ~3 AM): asks the real AI a 3-step question with made-up tool answers — the same instructions and tools
// the phones use, including the follow-up step that broke on 11/15. Result in server_config 'ask_check'; on failure the owner gets a push.
async function selfCheck(req: Request) {
  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rows } = await adm.from("server_config").select("k,v").in("k", ["secret", "anthropic_key", "functions_url"]);
  const cfg: Record<string, string> = {}; for (const x of rows ?? []) cfg[x.k] = x.v;
  if (!cfg.secret || req.headers.get("x-push-secret") !== cfg.secret) return json({ error: "no" }, 401);
  const key = Deno.env.get("ANTHROPIC_API_KEY") || cfg.anthropic_key || "";
  const t0 = Date.now(), me = { name: "Self-check", role: "owner" }, today = NY(t0 - 3 * 60000);
  const steps: string[] = []; let ok = true, err = "";
  try {
    if (!key) throw new Error("no AI key");
    const msgs: any[] = [{ role: "user", content: "Find the job 5 Glenbrook and tell me what step it is in." }];
    let { r, j } = await claude(key, buildPayload(me, msgs, today, "en"));
    if (!r.ok) throw new Error("step 1: " + r.status + " " + (j?.error?.message ?? ""));
    const u1 = (j.content ?? []).find((c: any) => c.type === "tool_use");
    if (!u1 || u1.name !== "find_jobs") throw new Error("step 1: did not search the jobs");
    steps.push("1 ok");
    msgs.push({ role: "assistant", content: j.content }, { role: "user", content: [{ type: "tool_result", tool_use_id: u1.id, content: JSON.stringify([{ id: "t160", name: "5 Glenbrook", stage: "inspection", crew: "", match: 1 }]) }] });
    ({ r, j } = await claude(key, buildPayload(me, msgs, today, "en")));
    if (!r.ok) throw new Error("step 2: " + r.status + " " + (j?.error?.message ?? ""));
    let more = (j.content ?? []).filter((c: any) => c.type === "tool_use");
    // it may look at the job summary first — answer that too
    if (more.length) { msgs.push({ role: "assistant", content: j.content }, { role: "user", content: more.map((u: any) => ({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify({ name: "5 Glenbrook", stage: "inspection", crew: "", open_tasks: [], latest_notes: [] }) })) });
      ({ r, j } = await claude(key, buildPayload(me, msgs, today, "en"))); if (!r.ok) throw new Error("step 2b: " + r.status + " " + (j?.error?.message ?? "")); }
    const said = (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join(" ");
    if (!/finish|inspection|glenbrook/i.test(said)) throw new Error("step 2: answer did not name the step");
    steps.push("2 ok");
    msgs.push({ role: "assistant", content: j.content }, { role: "user", content: "Thanks. Now get 10 single pole switches there." });
    ({ r, j } = await claude(key, buildPayload(me, msgs, today, "en")));
    if (!r.ok) throw new Error("step 3 (follow-up): " + r.status + " " + (j?.error?.message ?? ""));
    if (!(j.content ?? []).some((c: any) => c.type === "tool_use" && /material/.test(c.name))) throw new Error("step 3: did not look up material");
    steps.push("3 ok");
  } catch (e) { ok = false; err = String((e as Error)?.message ?? e).slice(0, 300); }
  const res = { at: new Date().toISOString(), ok, err, steps, ms: Date.now() - t0 };
  await adm.from("server_config").upsert({ k: "ask_check", v: JSON.stringify(res) });
  if (!ok && cfg.functions_url) {
    const { data: owners } = await adm.from("records").select("id,data").eq("coll", "emps").eq("deleted", false);
    for (const o of (owners ?? []).filter((x: any) => x.data?.role === "owner" && !x.data?.inactive))
      await fetch(cfg.functions_url + "/notify", { method: "POST", headers: { "Content-Type": "application/json", "x-push-secret": cfg.secret },
        body: JSON.stringify({ to: o.id, msg: "⚠️ Electrix Assistant self-check failed: " + err.slice(0, 120), ts: Date.now() }) }).catch(() => {});
  }
  return json(res);
}

// 12/27 (Baruch: "you're gonna send me a list with all the questions"): material-order conversations are remembered on the server — who, what he said,
// what the AI asked and what he answered — for the Friday list. Only conversations that touched material; only the words, no tool results.
const MAT_TOOLS = new Set(["read_item_list", "find_material", "create_material_request", "add_catalog_item", "remember_word"]);
async function logOrder(emp: string, messages: any[], j: any) {
  if (j.stop_reason === "tool_use" || j.stop_reason === "pause_turn") return;                    // the AI is still working: wait for its answer
  const all = messages.concat([{ role: "assistant", content: j.content ?? [] }]);
  const blocks = (m: any) => typeof m.content === "string" ? [{ type: "text", text: m.content }] : Array.isArray(m.content) ? m.content : [];
  const used = all.flatMap((m: any) => m.role === "assistant" ? blocks(m).filter((c: any) => c.type === "tool_use") : []);
  if (!used.some((c: any) => MAT_TOOLS.has(c.name))) return;
  const turns: any[] = [];
  for (const m of all) {
    const t = blocks(m).filter((c: any) => c.type === "text" && c.text).map((c: any) => c.text).join("\n").trim().slice(0, 1500);
    if (t) turns.push({ w: m.role === "assistant" ? "ai" : "me", t });
  }
  const card = used.filter((c: any) => c.name === "create_material_request").pop();
  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await Promise.race([adm.rpc("ask_log_put", { p_emp: emp, p_turns: turns.slice(-60), p_items: card?.input?.items ?? null }), new Promise((r) => setTimeout(r, 2500))]);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.headers.get("x-push-secret")) return await selfCheck(req);
  if (req.method !== "POST") return json({ error: "POST" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: me } = await sb.rpc("my_emp_data");
  if (!me || !me.id || me.inactive) return json({ error: "not allowed" }, 401);
  if (!["owner", "manager", "office"].includes(me.role) && !me.all && !isLead(me)) return json({ error: "not allowed" }, 403);
  let body: any = {}; try { body = await req.json(); } catch (_) { return json({ error: "bad request" }, 400); }
  let key = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
  if (!key) { const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!); const { data } = await adm.from("server_config").select("v").eq("k", "anthropic_key").maybeSingle(); key = data?.v ?? ""; }
  if (!key) return json({ error: "off" }, 503);
  // "Test the key" button: asks Anthropic whether the key works (free — no question is asked, nothing is counted)
  if (body.ping) { const t = await fetch("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
    return json({ ok: t.ok, status: t.status }); }
  let messages: any[] = Array.isArray(body.messages) ? body.messages : [];
  // a long talk keeps the last ~40 turns, always starting at one of the person's own questions (never mid tool-call)
  if (messages.length > 40) { let i = messages.length - 40; while (i < messages.length && !(messages[i]?.role === "user" && typeof messages[i]?.content === "string")) i++; messages = messages.slice(i); }
  if (!messages.length) return json({ error: "bad request" }, 400);
  const { data: ok } = await sb.rpc("ai_take", { p_kind: "ask" });
  if (!ok) return json({ error: "limit" }, 429);
  // The instructions must stay word-for-word the same for the whole conversation: the AI's saved thinking from earlier steps is tied to them,
  // and a changed clock minute made Anthropic refuse the next step ("Could not reach Ask", 11/15). So the time is the conversation's start time.
  const st = Number(body.started), now = Date.now();
  const t0 = st && st <= now + 60000 && st > now - 86400000 ? st : now;
  const today = NY(t0);
  const { r, j } = await claude(key, buildPayload(me, messages, today, body.lang === "es" ? "es" : "en", String(body.words ?? "").replace(/[\u0000-\u001f]+/g, " ").slice(0, 4000)));
  if (!r.ok) {
    const msg = j?.error?.message ?? "ai error";
    const busy = [429, 500, 503, 529].includes(r.status);
    return json({ error: msg, status: r.status, busy, wait: Number(r.headers.get("retry-after")) || 0 }, busy ? 503 : 502);
  }
  try { await logOrder(me.id, Array.isArray(body.messages) ? body.messages : messages, j); } catch (_) { /* the log never stands in the way of an answer */ }
  return json({ content: j.content ?? [], stop_reason: j.stop_reason });
});
