// Supabase Edge Function "owntracks" — automatic time clock (Baruch 11/11).
// The free OwnTracks phone app watches each man's Electrix job areas by itself (even with every app closed) and POSTs here
// when he arrives at or leaves a job. Login: HTTP Basic, user = Electrix person id, password = his own token (ot_setup).
// What is kept: only "arrived at / left" an Electrix job, and the last time his phone was seen inside the job he is clocked
// in at. The position itself is never kept (Baruch 11/23: only how far each reading was from his job and the nearest job, and
// how sure the phone was — private.ot_reads, 14 days).
//   leave the job he is clocked in at  → away = time he left (the server closes the clock there if he isn't back within 1 h)
//   back at that job within 1 h         → the time away stays on the clock (material run), as the app does
//   arrive at ANOTHER job               → only after he has been there 5 minutes (Baruch: driving past a job must not switch):
//                                          on the clock → switch (the old job ends when he left it, so the drive goes to the new
//                                          job); not on the clock (6 AM–7 PM) → one "punch in" reminder
//   a "job not in the app" he punched in at is watched right away (its GPS point, 150 m)
//   (11/12) every location the phone sends is also checked against ALL jobs in the app (the phone itself can watch only 20):
//   standing inside any job's fence for 5 minutes counts as arriving there, the same as above
//   phone far outside the job he is clocked in at, and no "left" came (a job the phone wasn't watching yet) → away from then
// The answer to every message tells the phone which jobs to watch (up to 20: the job he's on, today's schedule, his jobs
// of the last 3 weeks). A timer (cron, x-push-secret) calls {"tick":true} every minute to act on 5-minute arrivals.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
// Baruch 12/9 (Highview Estates Building 1 / 2, Greens At Chester): the geofence rules live in ONE file shared with the app —
// geofence.js at the app root (imported from ../../geofence.js, so the raw-GitHub deploy picks up the same file). Closest wins, neighbors need
// 10 minutes of readings, small and rectangle fences are exact, paused fences are never chosen. See docs/TRACKER_SETUP.md.
import "../../geofence.js";   // the app's own file (staging/geofence.js) — one rule for both
const GF: any = (globalThis as any).EXFence;

const TZ = "America/New_York";
const DWELL = 5 * 60000;
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const dkey = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const hourNY = (ms: number) => Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date(ms))) % 24;
const hm = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(ms));
const distM = (a: number, b: number, c: number, d: number) => { const R = 6371000, p = Math.PI / 180, x = (c - a) * p, y = (d - b) * p;
  const h = Math.sin(x / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const short = (n: string) => String(n || "").replace(/,?\s*NY\s*\d{5}.*$/i, "").replace(/,?\s*NJ\s*\d{5}.*$/i, "").trim();
// Baruch 11/19 (Lennin, Bethune Blvd): the tracker uses only jobs that are in the app. A lost bid (copied from Trello's
// "Lost Bids" list, hidden in the app) is never a job — standing next to one does nothing. Finished jobs are skipped too.
const inApp = (J: any) => !!J && J.stage !== "lost" && J.stage !== "done";
// the app keeps the fence in feet; older sizes (150 ft and up) count as at least 100 m on the server, as before; small fences
// (50 / 75 / 100 ft) and rectangles are exact (geofence.js). radM = the catch radius (for messages, the log and the "far" line)
const fenceM = (s: any) => GF.fenceOf(s, "srv");
const radM = (s: any) => { const f = fenceM(s); return f ? (f.shape === "rect" ? f.cover : f.r + f.zoneExtra) : 100; };

// Baruch 11/18: the jobs on a man's schedule for a day — his crew's day booking (an explicit day overrides the ongoing job),
// else the crew's ongoing job (unless cancelled/replaced that day) plus that day's extra bookings, plus jobs he alone was
// sent to (loans "L:<who>|<day>"). Same rules as the app's effectiveAsgs().
const STALE = 10 * 60000;   // a "punch in" reminder only goes out when the phone's latest reading is this fresh
// Baruch 11/19: a late report is NOT thrown away for being late — what decides is whether it is NEW. Every location reading
// newer than the newest one already handled is used, with its own phone time (a phone that was quiet for an hour and then
// sends a burst: each reading counts, in order). A reading we already had (Android re-sends its last fix again and again)
// is a repeat and is dropped. Readings from another day, or more than 12 hours old, are dropped.
const MAXAGE = 12 * 3600000;
// Baruch 11/23: a reading rougher than this (cell-tower guesses, several km) is never used
const ROUGH_MAX = 3000;
async function schedSites(adm: any, emp: any, user: string, day: string): Promise<Set<string>> {
  const out = new Set<string>(); const add = (s: any) => { if (s) out.add(String(s)); };
  const dow = new Date(day + "T12:00:00Z").getUTCDay();
  if (emp.crew) {
    const { data: dr } = await adm.from("records").select("id,data").eq("coll", "sched").eq("id", emp.crew + "|" + day).eq("deleted", false).maybeSingle();
    const { data: rows } = await adm.from("records").select("id,data").eq("coll", "sched").eq("deleted", false).like("id", "ONG:" + emp.crew + ":%");
    const row: any = dr?.data || null;
    const isPatch = !!(row && (row.cancel || row.replace || row.patch));
    if (row && !isPatch && (Array.isArray(row.assignments) || row.site)) { add(row.site); for (const a of row.assignments || []) add(a && a.site); }
    else {
      const rules = (rows || []).filter((r: any) => String(r.id).startsWith("ONG:")).map((r: any) => r.data || {})
        .filter((r: any) => r.site && (!r.from || day >= r.from) && (!r.to || day <= r.to) && (r.workdays || [1, 2, 3, 4, 5]).includes(dow))
        .sort((a: any, b: any) => String(b.from || "").localeCompare(String(a.from || "")));
      if (rules[0] && !((row && row.cancel) || []).includes("ONG")) { const rep = ((row && row.replace) || {})["ONG"]; add(rep ? rep.site : rules[0].site); }
      for (const a of (row && Array.isArray(row.assignments) ? row.assignments : [])) add(a && a.site);
    }
  }
  const { data: ln } = await adm.from("records").select("data").eq("coll", "sched").eq("id", "L:" + user + "|" + day).eq("deleted", false).maybeSingle();
  for (const a of (ln?.data && Array.isArray(ln.data.assignments) ? ln.data.assignments : [])) add(a && a.site);
  return out;
}

// Baruch 11/19: his earliest booked start that day in minutes (his own booking, else his crew's day booking); 480 = 8:00 when
// nothing earlier is booked — a day booked for 6:30 opens the 5-minute window at 5:30
async function schedStart(adm: any, emp: any, user: string, day: string): Promise<number> {
  let m = 480; const take = (L: any) => { for (const a of (Array.isArray(L) ? L : [])) { const v = Number(a && a.site ? a.start : NaN); if (Number.isFinite(v) && v < m) m = v; } };
  const { data: ln } = await adm.from("records").select("data").eq("coll", "sched").eq("id", "L:" + user + "|" + day).eq("deleted", false).maybeSingle();
  take(ln?.data?.assignments);
  if (emp.crew) { const { data: dr } = await adm.from("records").select("data").eq("coll", "sched").eq("id", emp.crew + "|" + day).eq("deleted", false).maybeSingle(); take(dr?.data?.assignments); }
  return m;
}

// Baruch 11/20 "Go home at": the end the boss set on a booking (assignment.home = true) — his own booking first, else his
// crew's day booking (only when he has no booking of his own). null = the normal end. Same rule as private.man_sched_end.
async function schedEnd(adm: any, emp: any, user: string, day: string): Promise<number | null> {
  const take = (L: any) => { let m: number | null = null; for (const a of (Array.isArray(L) ? L : [])) { const v = Number(a && a.site && a.home === true ? a.end : NaN); if (Number.isFinite(v) && (m == null || v > m)) m = v; } return m; };
  const { data: ln } = await adm.from("records").select("data").eq("coll", "sched").eq("id", "L:" + user + "|" + day).eq("deleted", false).maybeSingle();
  if (ln?.data) return take(ln.data.assignments);
  if (!emp.crew) return null;
  const { data: dr } = await adm.from("records").select("data").eq("coll", "sched").eq("id", emp.crew + "|" + day).eq("deleted", false).maybeSingle();
  return take(dr?.data?.assignments);
}

// where a punch is: a job in the app, or (Baruch 11/11) a "job not in the app" at the GPS point he punched in at
const placeOf = (d: any, site: Record<string, any>) => d.site && site[d.site] ? { key: d.site, lat: site[d.site].lat, lng: site[d.site].lng, rad: radM(site[d.site]), name: site[d.site].name, f: fenceM(site[d.site]) }
  : d.newJob && d.newJob.lat != null ? { key: null, lat: d.newJob.lat, lng: d.newJob.lng, rad: 150, name: d.newJob.text || "the job", f: GF.fenceOf({ id: "nj", lat: d.newJob.lat, lng: d.newJob.lng, rad: 150 / 0.3048 }, "srv") } : null;
async function load(adm: any, user: string, now: number) {
  const { data: er } = await adm.from("records").select("id,data").eq("coll", "emps").eq("id", user).maybeSingle();
  const emp = er?.data || {};
  // 11/14 (speed): only the five fields this function uses — not every job's notes, files and links on every report
  const { data: srows } = await adm.from("records").select("id,name:data->name,lat:data->lat,lng:data->lng,rad:data->rad,stage:data->stage,fence:data->fence,fencePause:data->fencePause").eq("coll", "sites").eq("deleted", false);
  const site: Record<string, any> = {}; for (const s of srows || []) site[s.id] = { id: s.id, name: s.name ?? undefined, lat: s.lat ?? undefined, lng: s.lng ?? undefined, rad: s.rad ?? undefined, stage: s.stage ?? undefined, fence: s.fence ?? undefined, fencePause: s.fencePause ?? undefined };
  const { data: pr } = await adm.from("records").select("id,data").eq("coll", "punches").eq("deleted", false).eq("data->>who", user).gte("data->>in", String(now - 20 * 3600000));
  // Baruch 11/19 (bug 6): a clock-in waiting for approval (pending) counts as on the clock; a rejected one does not
  const open = (pr || []).map((r: any) => ({ id: r.id, d: r.data || {} }))
    .filter((x: any) => x.d.out == null && !x.d.voided && !x.d.rejected && x.d.src !== "fingercheck").sort((a: any, b: any) => Number(b.d.in) - Number(a.d.in))[0] || null;
  // Baruch 11/19: a clock-in that is waiting for the office to approve counts as punched in — no "punch in" reminders
  const waiting = (pr || []).some((r: any) => { const d = r.data || {}; return d.out == null && !d.voided && d.pending && !d.rejected && d.src !== "fingercheck"; });
  const es = emp.lang === "es";
  const tell = async (en: string, sp: string) => { const nid = "n" + crypto.randomUUID().replace(/-/g, "");
    await adm.from("records").upsert({ coll: "inbox", id: nid, deleted: false, updated_by: "server", updated_at: new Date().toISOString(),
      data: { id: nid, to: user, msg: es ? sp : en, kind: "warn", ts: Date.now(), read: false, link: { tab: "punch" }, auto: true } }, { onConflict: "coll,id" }); };
  const save = async (id: string, d: any) => adm.from("records").update({ data: d, updated_at: new Date().toISOString(), updated_by: "owntracks" }).eq("coll", "punches").eq("id", id);
  return { emp, site, open, waiting, tell, save };
}

// see arrived(): a clock the server closed because he left, and a report shows he is back at that job.
// Baruch 11/23 (Luis Guala): ONE rule on the server for every source (tracker, his phone's GPS in the app, the fences):
// back within 1 hour → the same clock opens again (the time away is a trip); back after more than 1 hour → a NEW clock
// from the time he was seen back (the time away is not paid), he and Payroll are told. See sql/back_on_job_1123.sql.
async function reopenIfBack(adm: any, user: string, sid: string, at: number, _now: number, _S: any, _emp: any, _save: any): Promise<string> {
  try { const { data } = await adm.rpc("ot_back", { p_who: user, p_site: sid, p_at: at }); return String(data || ""); } catch (_) { return ""; }
}

// he has been at job `sid` for 5 minutes (arrived at `at`)
async function arrived(adm: any, user: string, sid: string, at: number, lat: number | null, lng: number | null, now: number, lastAt: number = at, nbAt: number | null = null) {
  const { emp, site, open, waiting, tell, save } = await load(adm, user, now);
  const S = site[sid]; if (!S || emp.inactive) return "";
  // Baruch 12/9: a paused fence is never chosen by location (an arrival that was waiting when it was paused is dropped)
  if (GF.paused(S, now) && !(open && open.d.site === sid)) return "fence paused — not chosen by location";
  // Baruch 11/22 (Carlos): the server closed his clock because he "left and wasn't back within 1 hour" — but a report that
  // reached us LATE shows he was back at this same job. Late is not thrown away: if he was back within the hour, the close
  // was wrong → his clock opens again (the time away counts as a trip, like any short run). Back after more than an hour →
  // the clock stays closed, and Payroll is told so they can fix his card.
  if (!open) { const r = await reopenIfBack(adm, user, sid, at, now, S, emp, save); if (r) return r; }
  if (S.stage === "lost" && !(open && open.d.site === sid)) return "lost bid, not a job in the app — ignored";
  if (!open && waiting) return "waiting for office approval — no reminder";
  // Baruch 11/24 (Luis Guillen: Monroe clock closed at 1:31 when he left, his phone then showed him at Islandtime): his clock was
  // closed because he LEFT a job and he has been at ANOTHER job of ours for 5 minutes (2 reports) the same day → start his clock
  // there (private.app_switch: within 1 h of leaving → from when he left, the drive is paid; later → from when he was seen
  // there, Payroll told). A job on his schedule already starts on the first report (pend_sweep).
  if (!open && emp.appClock === true) {
    try { const { data } = await adm.rpc("ot_switch", { p_who: user, p_site: sid, p_at: at }); if (data) return "clock: " + String(data); } catch (_) { /* falls back to the reminder */ }
  }
  if (open && open.d.site === sid) return "";                       // already clocked in here
  if (open && (open.d.site || open.d.newJob) && Number(open.d.in) < at) {
    const A = placeOf(open.d, site) || ({} as any); let lv = open.d.away && at - Number(open.d.away) <= 3600000 ? Number(open.d.away) : at;
    if (A.lat != null && S.lat != null) { const km = distM(+A.lat, +A.lng, +S.lat, +S.lng) / 1000; lv = Math.min(lv, at - Math.max(3, Math.round(km * 1.3 / 40 * 60)) * 60000); }
    lv = Math.min(at, Math.max(lv, at - 3600000, Number(open.d.seen) || 0, Number(open.d.in) + 60000));
    // Baruch 12/9: next-door job (neighbor) after 10 minutes of readings → the new clock starts at the first of those readings, no drive
    if (nbAt != null && Number.isFinite(nbAt)) lv = Math.min(at, Math.max(Number(open.d.in) + 60000, nbAt));
    const old = { ...open.d, out: lv }; delete old.away; delete old.awayBy;
    // Baruch 12/8 (one clock per man, sql/one_open_clock_1208.sql): his phone may have switched in the same seconds. Close the
    // old clock only if it is STILL open (never write our older copy over a clock his phone already closed), and when the
    // database answers that the new punch was merged into a clock he already has at this job (it comes back removed,
    // with dupOf), nothing switched — so no "your clock switched" message.
    await adm.from("records").update({ data: old, updated_at: new Date().toISOString(), updated_by: "owntracks" }).eq("coll", "punches").eq("id", open.id).eq("deleted", false).is("data->>out", null);
    const id = "p" + crypto.randomUUID().replace(/-/g, "").slice(0, 14);
    const { data: made } = await adm.from("records").upsert({ coll: "punches", id, deleted: false, updated_by: "owntracks", updated_at: new Date().toISOString(),
      data: { id, who: user, site: sid, in: lv, out: null, lat, lng, selfie: open.d.selfie || "", transfer: true, auto: "phone", seen: Math.max(at, now - 60000), ...(open.d.pending ? { afterPending: open.id } : {}) } }, { onConflict: "coll,id" }).select("deleted,data");
    if (made && made[0] && made[0].deleted) return "clock: already on a clock at this job (merged into " + String(made[0].data?.dupOf || "?") + ")";
    await tell("↔ You are at " + short(S.name) + " — your clock switched there by itself (from " + hm(lv) + ").",
      "↔ Está en " + short(S.name) + " — su reloj cambió solo a este trabajo (desde las " + hm(lv) + ").");
    return "clock: switched from " + (open.d.site || "a job not in the app");
  }
  if (!open && hourNY(at) >= 6 && hourNY(at) < 19 && dkey(at) === dkey(now) && emp.appClock === true && now - lastAt <= STALE + DWELL) {   // no reminder from old readings
    // Baruch 11/21: office people (Shia …) and the owner never get "punch in" reminders; and none after the workday ends —
    // 7:00 PM, Friday 1:15 PM, or the go-home time the boss set ("Go home at") — unless he was kept late (Stay late)
    if (emp.role === "office" || emp.role === "owner") return "office — no punch-in reminder";
    { const day = dkey(at); const dow = new Date(day + "T12:00:00Z").getUTCDay();
      const endM = (await schedEnd(adm, emp, user, day)) ?? (dow === 5 ? 795 : 1140);
      const mNY = hourNY(at) * 60 + Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, minute: "numeric" }).format(new Date(at)));
      if (mNY >= endM) {
        const { data: gl } = await adm.from("records").select("data").eq("coll", "goHomeLog").eq("deleted", false).eq("data->>who", user);
        const last = (gl || []).map((r: any) => r.data || {}).filter((x: any) => Number(x.ts) > 0 && dkey(Number(x.ts)) === day).sort((a: any, b: any) => Number(a.ts) - Number(b.ts)).pop();
        if (!(last && last.kind === "late")) return "after the workday — no punch-in reminder";
      } }
    // Baruch 11/20 (Lennin got it 9 times in 2 hours): one reminder, a 2nd one 30 minutes later if he is still not punched in,
    // then ONE message to the office (the same people who get the 8:30 list), then nothing more for that job today.
    // Baruch 11/20: a punch made with no signal waits on his phone — the reminder tells him to open the app where he has signal
    const en0 = "📍 You are at " + short(S.name) + ". Open the app and punch in.", sp0 = "📍 Está en " + short(S.name) + ". Abra la app y marque entrada.";
    const en = en0 + " Already punched in? Open the app where you have signal so it gets sent.", sp = sp0 + " ¿Ya marcó? Abra la app donde tenga señal para que se envíe.";
    const { data: ib } = await adm.from("records").select("data").eq("coll", "inbox").eq("deleted", false).eq("data->>to", user).gte("data->>ts", String(now - 20 * 3600000));
    const sent = (ib || []).map((r: any) => r.data || {}).filter((x: any) => [en, sp, en0, sp0].includes(x.msg) && dkey(Number(x.ts)) === dkey(now)).map((x: any) => Number(x.ts)).sort((a: number, b: number) => a - b);
    if (sent.length === 0 || (sent.length === 1 && now - sent[0] >= 30 * 60000)) { await tell(en, sp); return sent.length ? "reminded again (2nd)" : "reminded to punch in"; }
    if (sent.length === 1) return "reminded already — 2nd reminder after 30 min";
    if (now - sent[1] < 15 * 60000) return "reminded twice — office is told 15 min after the 2nd";
    const tag = "notin:" + user + ":" + sid + ":" + dkey(now);
    const { data: done } = await adm.from("records").select("id").eq("coll", "inbox").eq("data->>tag", tag);
    if (done && done.length) return "reminded twice, office told — no more";
    // who: Shia (o1) and Baruch (u1), plus the site manager(s) of THAT job (job folder → site managers; else his crew's manager)
    const { data: sr } = await adm.from("records").select("data").eq("coll", "sites").eq("id", sid).maybeSingle();
    let mg: string[] = Array.isArray(sr?.data?.managers) ? sr.data.managers : (sr?.data?.manager ? [sr.data.manager] : []);
    if (!mg.length && emp.crew) { const { data: cr } = await adm.from("records").select("data").eq("coll", "crews").eq("id", emp.crew).maybeSingle();
      mg = Array.isArray(cr?.data?.managers) ? cr.data.managers : (cr?.data?.manager ? [cr.data.manager] : []); }
    const to = [...new Set(["o1", "u1", ...mg.map(String)].filter((x) => x && x !== user))];
    const since = hm(sent[0] - DWELL), nm = String(emp.name || user);
    for (const o of to) {
      const { data: oe } = await adm.from("records").select("data").eq("coll", "emps").eq("id", o).maybeSingle();
      const msg = (oe?.data?.lang === "es")
        ? "📍 " + nm + " está en " + short(S.name) + " desde las " + since + " y no marcó entrada, o su marca todavía no nos llegó (¿sin señal?). Se le avisó 2 veces."
        : "📍 " + nm + " has been at " + short(S.name) + " since " + since + " and is not punched in, or his punch hasn't reached us yet (no signal?). He was reminded twice.";
      const nid = "n" + crypto.randomUUID().replace(/-/g, "");
      await adm.from("records").upsert({ coll: "inbox", id: nid, deleted: false, updated_by: "server", updated_at: new Date().toISOString(),
        data: { id: nid, to: o, msg, kind: "warn", ts: Date.now(), read: false, link: { tab: "hours" }, auto: true, tag } }, { onConflict: "coll,id" });
    }
    return "reminded twice — office told";
  }
  return "";
}

// work hours for the 5-minute reporting (Baruch 11/18): Mon–Thu 7:00 AM–8:00 PM, Friday 7:00 AM–2:15 PM (the workday 8–7 /
// 8–1:15 plus 1 hour before and after); Sunday only when his crew (or he himself) is booked that day; never on Saturday or a
// day off. Kept late ("Stay late") → until 1 hour after "Send home" (never sent home → until midnight).
async function workWindow(adm: any, emp: any, user: string, now: number): Promise<boolean> {
  const day = dkey(now);
  const p = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date(now));
  const g = (t: string) => (p.find((x) => x.type === t) || { value: "" }).value;
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(g("weekday"));
  const min = (Number(g("hour")) % 24) * 60 + Number(g("minute"));
  if (dow === 6) return false;
  const { data: off } = await adm.from("records").select("data").eq("coll", "daysOff").eq("id", day).eq("deleted", false).maybeSingle();
  if (off?.data?.off === true) return false;
  if (dow === 0) {
    let booked = false;
    if (emp.crew) { const { data: sc } = await adm.from("records").select("data").eq("coll", "sched").eq("id", emp.crew + "|" + day).eq("deleted", false).maybeSingle();
      const sd: any = sc?.data || {}; booked = !sd.cancel && (!!sd.site || (Array.isArray(sd.assignments) && sd.assignments.length > 0)); }
    if (!booked) { const { data: ln } = await adm.from("records").select("data").eq("coll", "sched").eq("id", "L:" + user + "|" + day).eq("deleted", false).maybeSingle();
      booked = !!ln?.data && Array.isArray(ln.data.assignments) && ln.data.assignments.length > 0; }
    if (!booked) return false;
  }
  const start = Math.min(7 * 60, (await schedStart(adm, emp, user, day)) - 60), end0 = dow === 5 ? 14 * 60 + 15 : 20 * 60;   // booked early → 1 hour before it
  const he = await schedEnd(adm, emp, user, day); const end = he != null ? he + 60 : end0;   // "Go home at" → until 1 hour after it
  if (min < start) return false;
  if (min < end) return true;
  // after hours: kept late → until 1 hour after "Send home"
  const { data: gl } = await adm.from("records").select("data").eq("coll", "goHomeLog").eq("deleted", false).eq("data->>who", user);
  const today = (gl || []).map((r: any) => r.data || {}).filter((x: any) => Number(x.ts) > 0 && dkey(Number(x.ts)) === day).sort((a: any, b: any) => Number(a.ts) - Number(b.ts));
  const lateAt = today.filter((x: any) => x.kind === "late").map((x: any) => Number(x.ts)).pop();
  // Baruch 12/2 night: "still on site — staying late?" was asked and nobody answered → his clock is left open, so the tracker
  // keeps working for him the rest of that day (it has to see him leave). private.late_ask_tick keeps the list.
  if (!lateAt) { try { const { data: la } = await adm.from("server_config").select("v").eq("k", "late_ask").maybeSingle(); const st = la?.v ? JSON.parse(la.v) : null;
      const a = st && st.day === day && st.asks ? st.asks[user] : null; if (a && !a.done) return true; } catch (_) { /* no list → normal hours */ } }
  if (!lateAt) return false;
  const homeAt = today.filter((x: any) => x.kind !== "late" && Number(x.ts) > lateAt).map((x: any) => Number(x.ts))[0];
  return homeAt ? now < homeAt + 3600000 : true;
}

export const handle = async (req: Request, adm: any): Promise<Response> => {
  if (req.method !== "POST") return json([]);
  const now = Date.now();
  // the 1-minute timer: act on arrivals that have lasted 5 minutes
  const sec = req.headers.get("x-push-secret") || "";
  if (sec) {
    const { data: sc } = await adm.from("server_config").select("v").eq("k", "secret").maybeSingle();
    if (!sc?.v || sc.v.length < 16 || sc.v !== sec) return json({ error: "secret" }, 403);
    const { data: due } = await adm.rpc("ot_due", { p_before: now - DWELL });
    const res: any[] = [];
    for (const d of due || []) { const note = await arrived(adm, d.who, d.site, Number(d.at), d.lat ?? null, d.lng ?? null, now, Number(d.last ?? d.at));
      await adm.rpc("ot_note", { p_who: d.who, p_kind: "stay5", p_site: d.site, p_at: Number(d.at), p_note: note || null, p_wp: null }); res.push({ who: d.who, site: d.site, note }); }
    return json({ done: res.length, res });
  }
  const m = /^Basic\s+(.+)$/i.exec(req.headers.get("authorization") || ""); if (!m) return json({ error: "login" }, 401);
  let user = "", pass = ""; try { const t = atob(m[1]); const i = t.indexOf(":"); user = t.slice(0, i); pass = t.slice(i + 1); } catch (_) { return json({ error: "login" }, 401); }
  const { data: ck } = await adm.rpc("ot_check", { p_who: user, p_token: pass });
  if (!ck || !ck.ok) return json({ error: "login" }, 401);
  let msg: any = {}; try { msg = await req.json(); } catch (_) { msg = {}; }
  const { emp, site, open, tell, save } = await load(adm, user, now);
  if (emp.inactive) return json([]);
  // Baruch 11/22: keep the phone's battery level (OwnTracks sends batt % and bs 0 unknown / 1 unplugged / 2 charging / 3 full with every
  // location report) so Today can show a small "7%" on his circle before his phone dies. Older reports never overwrite a newer one.
  if (msg._type === "location" && msg.batt != null && Number.isFinite(Number(msg.batt))) {
    const tb = Number(msg.tst) > 1e9 ? Math.min(Number(msg.tst) * 1000, now) : now;
    try { await adm.rpc("ot_batt", { p_who: user, p_batt: Math.round(Number(msg.batt)), p_bs: msg.bs != null && Number.isFinite(Number(msg.bs)) ? Number(msg.bs) : null, p_at: tb }); } catch (_) { /* never stops the tracker */ }
  }
  // Baruch 11/23: keep the phone's OwnTracks mode (m: -1 quiet, 0 manual, 1 significant, 2 move) — the Today page warns when not on Move
  if (msg._type === "location" && msg.m != null && Number.isFinite(Number(msg.m))) {
    const tm = Number(msg.tst) > 1e9 ? Math.min(Number(msg.tst) * 1000, now) : now;
    try { await adm.rpc("ot_mode", { p_who: user, p_m: Math.round(Number(msg.m)), p_at: tm }); } catch (_) { /* never stops the tracker */ }
  }
  let kind: string | null = null, kSite: string | null = null, note = "";
  const at = Number(msg.tst) > 1e9 ? Math.min(Number(msg.tst) * 1000, now) : now;
  // Baruch 11/18 (7): a job on his schedule for that day needs no proof — on the clock and arriving there switches him on the
  // first report (no 5 minutes, no second report). Only a job we did not send him to still needs the proof.
  let schedSet: Set<string> | null = null, switched = false;
  const onSched = async (sid: string) => { if (!open) return false; if (!schedSet) schedSet = await schedSites(adm, emp, user, dkey(at)); return schedSet.has(sid); };
  // Baruch 12/2 (Melvin, 7 Hastings): a job on his schedule today always counts for the tracker, even when the job is marked
  // done (or lost) — the men go back for touch-ups and inspections. Only jobs NOT on his schedule are skipped when finished.
  let useJob = (J: any, _id: string) => inApp(J);
  if (msg._type === "location" && msg.lat != null) { try { schedSet = await schedSites(adm, emp, user, dkey(at)); const ss0 = schedSet; useJob = (J: any, id: string) => inApp(J) || (!!J && ss0.has(id)); } catch (_) { /* falls back to open jobs only */ } }
  const switchNow = async (sid: string, lat: number | null, lng: number | null) => {
    await adm.rpc("ot_pend", { p_who: user, p_site: "*", p_at: null, p_lat: null, p_lng: null });
    const r = await arrived(adm, user, sid, at, lat, lng, now); return r ? r + " (on his schedule)" : "";
  };
  // Baruch 12/9: the jobs that count for location (in the app or on his schedule, fence not paused — the job he is clocked in at
  // always counts) and the fence rule from geofence.js. Paused / lost / finished jobs are never chosen.
  const usable = () => Object.keys(site).filter((id) => { const J = site[id]; return J.lat != null && J.lng != null && (useJob(J, id) || (open && open.d.site === id)); }).map((id) => site[id]);
  const hasNeighbor = (sid: string) => { const L = usable(); const a = fenceM(site[sid]); return !!a && L.some((J: any) => J.id !== sid && !GF.paused(J, at) && GF.neighbors(a, fenceM(J))); };
  let dec: any = null, nbNow: Record<string, number> | null = null, openOut: number | null = null;

  // Baruch 11/19: new or repeat? (location readings only; arrive/leave events always count)
  let repeat = false;
  if (msg._type === "location" && Number(msg.tst) > 1e9) {
    const { data: prevT } = await adm.rpc("ot_tst", { p_who: user, p_tst: at });
    if (prevT != null && Number(prevT) > 0 && at <= Number(prevT)) repeat = true;
  }
  if (now - at > MAXAGE || dkey(at) !== dkey(now)) {
    note = "old report ignored (" + Math.round((now - at) / 60000) + " min old, other day / over 12 h)";
  } else if (repeat) {
    note = "repeat of a reading already handled — ignored";
  } else if (msg._type === "transition" && (msg.event === "enter" || msg.event === "leave")) {
    const sid = (/#([A-Za-z0-9_.:-]+)\s*$/.exec(String(msg.desc || "")) || [])[1] || null;
    if (sid && sid.startsWith("nj_") && open && "nj_" + open.id === sid) {
      kind = msg.event === "enter" ? "arrive" : "leave"; kSite = sid; const nm = String(open.d.newJob?.text || "the job").slice(0, 60);
      if (kind === "leave" && !open.d.away && Number(open.d.in) < at) {
        await save(open.id, { ...open.d, away: at, awayBy: "phone" }); note = "clock: away (job not in the app)";
        await tell("🚗 You left " + nm + " at " + hm(at) + ". Not back within 1 hour: your clock closes at " + hm(at) + ".", "🚗 Salió de " + nm + " a las " + hm(at) + ". Si no vuelve en 1 hora, su reloj se cierra a las " + hm(at) + ".");
      } else if (kind === "arrive" && open.d.away) { const gap = at - Number(open.d.away); const d = { ...open.d, seen: at };
        if (gap >= 0 && gap <= 3600000) d.trips = [...(open.d.trips || []), { left: Number(open.d.away), back: at }]; delete d.away; delete d.awayBy; await save(open.id, d); note = "clock: back on site"; }
    } else if (sid && site[sid] && msg.event === "enter" && GF.paused(site[sid], at) && !(open && open.d.site === sid)) {
      note = "enter ignored — fence paused";   // Baruch 12/9: a paused job is never chosen by location (old waypoint still on the phone)
    } else if (sid && site[sid] && msg.event === "enter" && !(open && open.d.site === sid) && hasNeighbor(sid)) {
      // Baruch 12/9: a phone region is a circle of at least 100 m — next-door jobs overlap, so an "enter" says nothing about WHICH
      // of them he is at. The location readings (every 5 minutes) decide, with the neighbor rules of geofence.js.
      note = "enter ignored — job has a next-door job, the readings decide";
    } else if (sid && site[sid]) {
      kind = msg.event === "enter" ? "arrive" : "leave"; kSite = sid;
      const S = site[sid];
      if (kind === "leave") {
        await adm.rpc("ot_pend", { p_who: user, p_site: sid, p_at: null, p_lat: null, p_lng: null });   // drove past: no switch
        if (open && open.d.site === sid && !open.d.away && Number(open.d.in) < at) {
          await save(open.id, { ...open.d, away: at, awayBy: "phone" }); note = "clock: away";
          await tell("🚗 You left " + short(S.name) + " at " + hm(at) + ". At another job in the app? The clock switches by itself after 5 minutes there. Not back within 1 hour: your clock closes at " + hm(at) + ".",
            "🚗 Salió de " + short(S.name) + " a las " + hm(at) + ". ¿En otro trabajo de la app? El reloj cambia solo después de 5 minutos allí. Si no vuelve en 1 hora, su reloj se cierra a las " + hm(at) + ".");
        }
      } else if (open && open.d.site === sid) {
        if (open.d.away) { const gap = at - Number(open.d.away);
          const d = { ...open.d, seen: at }; if (gap >= 0 && gap <= 3600000) d.trips = [...(open.d.trips || []), { left: Number(open.d.away), back: at }];
          delete d.away; delete d.awayBy; await save(open.id, d); note = "clock: back on site"; }
      } else if (open && Number(open.d.in) < at && await onSched(sid)) {
        note = await switchNow(sid, msg.lat ?? null, msg.lon ?? null) || "on his schedule";
      } else {
        await adm.rpc("ot_pend", { p_who: user, p_site: sid, p_at: at, p_lat: msg.lat ?? null, p_lng: msg.lon ?? null }); note = "waiting 5 min";
      }
    }
  } else if (msg._type === "location" && msg.lat != null && Number(msg.acc || 0) <= 150) {
    // used only to know whether he is still at the job he is clocked in at, and (11/12) whether he is standing at ANY job
    // in the app — the phone can watch only 20 places, there are ~200 jobs. The position itself is not kept.
    // Baruch 12/9: ONE rule (geofence.js decide): closest wins (deepest inside), next-door jobs use the recent readings and
    // need 10 minutes before a switch, small / rectangle fences are exact, paused fences are never chosen.
    const S = open ? placeOf(open.d, site) : null;
    const L = usable(); const la = +msg.lat, lo = +msg.lon, acc = Number(msg.acc) || 0;
    nbNow = GF.measure(L.map((J: any) => fenceM(J)), la, lo);
    let recent: any[] = [];
    try { const { data: rr } = await adm.rpc("ot_recent", { p_who: user, p_since: at - 30 * 60000 }); recent = (Array.isArray(rr) ? rr : []).filter((r: any) => r && r.nb && Number(r.at) < at).map((r: any) => ({ at: Number(r.at), acc: Number(r.acc), nb: r.nb })); } catch (_) { /* no history → one reading */ }
    const opSite = open && open.d.site && site[open.d.site] ? open.d.site : null;
    dec = GF.decide(L, [...recent, { at, acc, nb: nbNow }], { open: opSite, sched: schedSet || [], mode: "srv", now: at });
    // still at the job he is clocked in at? (a "weak" reading on a small fence counts only with another reading of the 10 minutes)
    let atOpen = false;
    if (S && S.f) { const e = GF.edge(S.f, la, lo); openOut = Math.round(GF.outside(S.f, e)); const ins = GF.insideE(S.f, e, acc);
      atOpen = ins === true || (ins === "w" && recent.some((r: any) => at - r.at <= GF.VOTE_MS && opSite && r.nb[opSite] != null && GF.insideE(S.f, r.nb[opSite], r.acc))); }
    const best: string | null = dec && dec.site && dec.site !== opSite ? dec.site : null;
    if (dec && dec.hold) {
      // next-door job: stays on his job until 10 minutes of readings favor the other one — nothing pending, no switch
      await adm.rpc("ot_pend", { p_who: user, p_site: "*", p_at: null, p_lat: null, p_lng: null });
      note = "next-door " + String(dec.nbr) + " — " + dec.why;
    } else if (best && opSite && dec.switchAt != null && Number(open.d.in) < at) {
      // neighbor rule met (10 min, 3+ readings): switch now, the new clock from the first of those readings (5-minute rule included)
      await adm.rpc("ot_pend", { p_who: user, p_site: "*", p_at: null, p_lat: null, p_lng: null });
      const r = await arrived(adm, user, best, at, la, lo, now, at, Number(dec.switchAt)); kind = "arrive"; kSite = best; note = (r || "neighbor") + " — " + dec.why;
      if (r.startsWith("clock: switched")) switched = true;
    } else if (best && open && !atOpen && Number(open.d.in) < at && await onSched(best)) {
      // Baruch 11/18 (7): a job on his schedule today → switch on this first report
      const r = await switchNow(best, msg.lat, msg.lon); kind = "arrive"; kSite = best; note = r || "on his schedule";
      if (r.startsWith("clock: switched")) switched = true;
    } else if (best && !atOpen) {
      await adm.rpc("ot_pend", { p_who: user, p_site: best, p_at: at, p_lat: msg.lat, p_lng: msg.lon, p_src: "loc" });   // switches after 5 minutes there, once a 2nd report confirms it
      if (!note) note = "at " + best + ", waiting 5 min" + (dec.why && dec.why.startsWith("neighbors") ? " (" + dec.why + ")" : "");
    } else if (!best && !atOpen) await adm.rpc("ot_pend", { p_who: user, p_site: "*", p_at: null, p_lat: null, p_lng: null });   // drove past: no switch
    if (S && S.lat != null && !switched) {
      const dm = distM(la, lo, +S.lat, +S.lng);
      if (atOpen && at > (Number(open.d.seen) || 0)) {
        const d = { ...open.d, seen: at };
        if (open.d.away && at > Number(open.d.away)) { const gap = at - Number(open.d.away); if (gap <= 3600000) d.trips = [...(open.d.trips || []), { left: Number(open.d.away), back: at }]; delete d.away; delete d.awayBy; }
        await save(open.id, d); if (!note) note = open.d.away ? "back at the job" : "at the job";
      } else if (dm > Math.max(400, 3 * S.rad) && !open.d.away && Number(open.d.in) < at) {
        // far from his job and no "left" came (the phone wasn't watching this job yet) → away from now
        await save(open.id, { ...open.d, away: Math.max(at, Number(open.d.seen) || 0), awayBy: "phone-far" }); kind = "leave"; kSite = open.d.site || "nj_" + open.id; note = "far from the job" + (note ? "; " + note : "");
      }
    }
  } else if (msg._type === "location" && msg.lat != null && Number(msg.acc) > 150 && Number(msg.acc) <= ROUGH_MAX && open) {
    // Baruch 11/23 (Luis Guala, 8:15 PM): a ROUGH reading (the phone itself is unsure by more than 150 m) was thrown away even
    // when it proved he had left. Now: if even the CLOSEST spot the reading allows (distance minus its error) is far from the
    // job he is clocked in at — the same "far" line as a good reading (400 m, or 3 × the fence) — he has left: away from then.
    // A rough reading that could still be at the job changes nothing, as before. It never switches him to another job.
    const S = placeOf(open.d, site);
    if (S && S.lat != null) {
      const dm = distM(+msg.lat, +msg.lon, +S.lat, +S.lng), acc = Number(msg.acc);
      if (dm - acc > Math.max(400, 3 * S.rad) && !open.d.away && Number(open.d.in) < at) {
        await save(open.id, { ...open.d, away: Math.max(at, Number(open.d.seen) || 0), awayBy: "phone-rough" }); kind = "leave"; kSite = open.d.site || "nj_" + open.id;
        note = "far from the job (rough reading: " + Math.round(dm) + " m ± " + Math.round(acc) + " m)";
      } else note = "rough reading ignored (" + Math.round(dm) + " m ± " + Math.round(acc) + " m from the job)";
    }
  }

  // Baruch 11/23: keep a short log of every location reading — NOT where he was, only how far from the job he is clocked in at
  // and from the nearest job in the app, how sure the phone was (accuracy), and what the server did with it. 14 days.
  if (msg._type === "location" && !repeat && msg.lat != null && Number.isFinite(Number(msg.lat)) && Number.isFinite(Number(msg.lon))) {
    try {
      const la = +msg.lat, lo = +msg.lon; const P = open ? placeOf(open.d, site) : null;
      let nb: string | null = null, nd = Infinity;
      for (const id in site) { const J = site[id]; if (J.lat == null || J.lng == null || !useJob(J, id)) continue; const dm = distM(la, lo, +J.lat, +J.lng); if (dm < nd) { nd = dm; nb = id; } }
      // Baruch 12/9: plus what geofence.js decided — in_site (the job this reading alone is deepest inside), pick (the job by the
      // rules, incl. next-door voting — tracker_here answers with this), open_out (metres outside his job's catch zone, − = inside)
      // and nb (metres from the edge of each job near the reading, + = inside; read back for the 10-minute rule). No position.
      const base = { p_who: user, p_at: at, p_acc: Number.isFinite(Number(msg.acc)) ? Math.round(Number(msg.acc)) : null,
        p_open: open ? (open.d.site || "nj_" + open.id) : null, p_open_m: P && P.lat != null ? Math.round(distM(la, lo, +P.lat, +P.lng)) : null, p_open_fence: P ? Math.round(P.rad) : null,
        p_near: nb, p_near_m: nb ? Math.round(nd) : null, p_note: (note || (kind ? kind : "no change")).slice(0, 200) };
      if (P && P.f && openOut == null) openOut = Math.round(GF.outside(P.f, GF.edge(P.f, la, lo)));
      const r2 = await adm.rpc("ot_read2", { ...base, p_in: dec ? (dec.nbr || null) : null, p_pick: dec ? (dec.site || null) : null, p_open_out: openOut, p_nb: nbNow || GF.measure(usable().map((J: any) => fenceM(J)), la, lo) });
      if (r2 && r2.error) await adm.rpc("ot_read", base);   // database not updated yet → the old log line
    } catch (_) { /* never stops the tracker */ }
  }

  // the jobs his phone should watch: the job he is on + today's schedule for his crew + his jobs of the last 3 weeks, up to 20
  const want: string[] = [];
  if (open && open.d.site) want.push(open.d.site);
  // today's schedule — the day booking, the crew's ongoing job and jobs he alone was sent to (Baruch 11/18)
  const ss = schedSet as Set<string> | null;
  const schedNow = new Set<string>();
  for (const sid of (ss && dkey(at) === dkey(now) ? ss : await schedSites(adm, emp, user, dkey(now)))) { want.push(sid); schedNow.add(sid); }
  const { data: rec } = await adm.from("records").select("data").eq("coll", "punches").eq("deleted", false).eq("data->>who", user).gte("data->>in", String(now - 21 * 86400000));
  for (const r of (rec || []).sort((a: any, b: any) => Number(b.data?.in) - Number(a.data?.in))) if (r.data?.site) want.push(r.data.site);
  // the job he is clocked in at is always watched, even when it is marked done (Baruch 11/12: 11 Canterbury was skipped)
  const onNow = open && open.d.site ? open.d.site : null;
  // Baruch 12/9: a paused fence is withdrawn from the phones (except the job he is clocked in at)
  const wl = [...new Set(want)].filter((id) => site[id] && site[id].lat != null && site[id].lng != null && (id === onNow || schedNow.has(id) || inApp(site[id])) && (id === onNow || !GF.paused(site[id], now))).slice(0, 20);
  const wps: any[] = [];
  if (open && !open.d.site && open.d.newJob && open.d.newJob.lat != null)
    wps.push({ _type: "waypoint", desc: String(open.d.newJob.text || "New job").replace(/#/g, "").slice(0, 40) + " #nj_" + open.id, lat: +open.d.newJob.lat, lon: +open.d.newJob.lng, rad: 150,
      tst: 1500000000 + ([...open.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 99999989, 7)) });
  wps.push(...wl.slice(0, 20 - wps.length).map((id) => ({ _type: "waypoint", desc: short(site[id].name).slice(0, 40) + " #" + id, lat: +site[id].lat, lon: +site[id].lng, rad: GF.phoneRadius(fenceM(site[id])),   // a rectangle → the smallest circle covering it
    tst: 1600000000 + ([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 99999989, 7)) })));
  const hash = wps.map((w) => w.desc + "@" + w.lat.toFixed(5) + "," + w.lon.toFixed(5) + "/" + w.rad).join("|");
  // Baruch 11/18 (2): the phone reports every 5 minutes ("Move mode") during work hours — not only when it moves (an iPhone
  // otherwise reports only when it moves). Work hours = the workday plus 1 hour before and after; kept late = until 1 hour
  // after "Send home". Outside that, the normal mode. Trial: only people with emps.otMove = true (Shia first).
  const moveOn = emp.otMove === true && await workWindow(adm, emp, user, now);
  // Baruch 11/18 (3): distance 250 (Baruch, 11/18 late), not 0 (0 flooded the server with a report every few seconds), and on Android never more
  // often than the 5-minute interval (pegLocatorFastestIntervalToInterval) — the setup that works on Shia's phone. The new
  // tag "move100" makes every phone in the trial get the new setting once.
  const mode = emp.otMove === true ? (moveOn ? "|m:move250" : "|m:sig") : "";
  const hashM = hash + mode;
  const out: any[] = [];
  // Baruch 11/19: the job list is wiped and reloaded ONLY when the jobs change — switching 5-minute / normal mode (7 AM, 8 PM)
  // used to reload it too, and an iPhone standing inside a job could then miss its next "arrived" / "left"
  const prev = ck.wp || ""; const pi = prev.lastIndexOf("|m:");
  const prevJobs = pi >= 0 ? prev.slice(0, pi) : prev, prevMode = pi >= 0 ? prev.slice(pi) : "";
  if (hash !== prevJobs) {
    out.push({ _type: "cmd", action: "clearWaypoints" });
    out.push({ _type: "cmd", action: "setWaypoints", waypoints: { _type: "waypoints", waypoints: wps } });
  }
  if (mode !== prevMode) {
    if (mode) out.push({ _type: "cmd", action: "setConfiguration", configuration: moveOn
      ? { _type: "configuration", monitoring: 2, locatorInterval: 300, moveModeLocatorInterval: 300, locatorDisplacement: 250, pegLocatorFastestIntervalToInterval: true }
      : { _type: "configuration", monitoring: 1 } });
  }
  await adm.rpc("ot_note", { p_who: user, p_kind: kind, p_site: kSite, p_at: at, p_note: note || null, p_wp: hashM !== (ck.wp || "") ? hashM : null });
  return json(out);
};

if (typeof Deno !== "undefined" && (Deno as any).serve && !(globalThis as any).__OT_TEST) {
  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  Deno.serve((req) => handle(req, adm).catch((e) => json({ error: String(e).slice(0, 200) }, 500)));
}
