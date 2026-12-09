// Supabase Edge Function "fingercheck" — Electrix ⇄ Fingercheck, READ-ONLY until verified.
// Two Fingercheck companies: "usa" (01 Electrix USA) and "inc" (01 ELECTRIX US INC).
// Keys: typed in the app by the owner (Settings → Fingercheck connection) into private.fc_keys — write-only, read here
// through fc_keys_server() (service role only). Old Edge Function secrets still work as a fallback:
//   FINGERCHECK_APIKEY, FINGERCHECK_CLIENT_SECRET (= the "usa" company)
// Nothing is written to Fingercheck except by action 'push' with send=true while server_config fc_write='on'.
// Only the owner or Payroll (signed in) may call it. Actions (POST JSON {action, co?, ...}):
//   status     → which keys are saved; for each company: can Fingercheck be reached, active employee count, next payroll
//   sample     → Fingercheck's own example punch object (to build the punch sender exactly to their format)
//   employees  → one company's active employees (number + name only) matched by name to Electrix people
//   import     → {co, from, to, write} past time cards → punches (src 'fingercheck'), paychecks → 'fcpay'; read-only toward Fingercheck
//   hours      → one week (Sunday–Saturday, New York time): Electrix payable hours per person next to Fingercheck's time cards
//   push       → (Baruch 11/10) hours fixed in the app → Fingercheck. {ids, send}. Without send=true it only PREVIEWS what would
//                be sent. Sending needs the server switch server_config fc_write='on' (off by default) — only hours (punches)
//                are added / changed / removed; rates, employees and paychecks are never touched.
//   jobnames   → (Baruch 12/9) a job renamed in the app is renamed in Fingercheck too — the SAME Fingercheck job, same code, in every
//                company that has it; never a new job. {site?, send}. Without send=true it only previews. Also runs by itself
//                with every hourly "auto" run. Writes only while fc_write='on'. May also be called by the people who may rename
//                a job in the app (owner, site managers, office with "jobEdit").
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const FC = "https://developer.fingercheck.com/api/";
const TZ = "America/New_York";
const PAID_LUNCH_MIN = 40, OT_AFTER = 40, PAY_FROM_H = 8;
const COS = ["usa", "inc"] as const;
const CO_NAME: Record<string, string> = { usa: "Electrix USA", inc: "Electrix US Inc" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info" } });

function dayAfter(d: string) { return new Date(Date.parse(d + "T12:00:00Z") + 86400000).toISOString().slice(0, 10); }
function dayBefore(d: string) { return new Date(Date.parse(d + "T12:00:00Z") - 86400000).toISOString().slice(0, 10); }
function dkey(ms: number) { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); }
function nyMidnight(day: string) {
  const [y, m, d] = day.split("-").map(Number); let t = Date.UTC(y, m - 1, d, 5);
  for (let i = 0; i < 3; i++) { const k = dkey(t); const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "2-digit", hour12: false }).format(new Date(t))) % 24;
    if (k === day && h === 0) break; t -= h * 3600000; if (dkey(t) !== day) t += 86400000; }
  return t;
}
type Punch = { id: string; who: string; in: number; out?: number | null; away?: number | null; breaks?: { s: number; e: number }[]; breakStart?: number | null;
  trips?: { left: number; back?: number }[]; rejected?: boolean; pending?: boolean; voided?: boolean; site?: string };
const payCounts = (p: Punch) => !!p && !p.rejected && !p.pending && !p.voided;
function ivLen(iv: number[][]) { iv = iv.filter((x) => x[1] > x[0]).sort((a, b) => a[0] - b[0]); let t = 0, cs: number | null = null, ce = 0;
  for (const [s, e] of iv) { if (cs === null || s > ce) { if (cs !== null) t += ce - cs; cs = s; ce = e; } else if (e > ce) ce = e; } if (cs !== null) t += ce - cs; return t; }
function lunchMs(p: Punch, now: number) { const end = p.out || p.away || now; const c = (a: number, b: number) => [Math.max(+a || 0, p.in), Math.min(+b || 0, end)];
  const T = (p.trips || []).filter((tr) => tr && tr.back).map((tr) => c(tr.left, tr.back!));
  const L = (p.breaks || []).filter((b) => b && b.s && b.e).map((b) => c(b.s, b.e)); if (p.breakStart && !p.out && !p.away) L.push(c(p.breakStart, now));
  if (!L.length) return 0; return Math.max(0, ivLen(L.concat(T)) - ivLen(T)); }
// a New York wall-clock time (correct on the two daylight-saving days too)
function nyAt(day: string, h: number, mi: number) {
  const [y, mo, d] = day.split("-").map(Number);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  for (const off of [4, 5]) { const t = Date.UTC(y, mo - 1, d, h + off, mi); const f = fmt.formatToParts(new Date(t)); const g = (k: string) => Number((f.find((x) => x.type === k) || { value: "-1" }).value);
    if (g("hour") % 24 === h && g("minute") === mi && g("day") === d) return t; }
  return Date.UTC(y, mo - 1, d, h + 5, mi);
}
// Baruch 11/8: pay starts at 8:00 New York time — a clock-in before 8 counts from 8
function payStart(p: Punch) { if ((p as any).src === "fingercheck") return p.in; return Math.max(p.in, nyAt(dkey(p.in), PAY_FROM_H, 0)); }
function weekHours(punches: Punch[], ws: number, we: number, now: number, startOf: (p: Punch) => number = payStart) {
  const out: Record<string, { days: number[]; payable: number; paidLunchMin: number; unpaidLunchMin: number; runMin: number; reg: number; ot: number; entries: number }> = {};
  const byDay: Record<string, Punch[]> = {};
  for (const p of punches) if (p && p.in != null && payCounts(p)) (byDay[p.who + "|" + dkey(p.in)] ||= []).push(p);
  for (const k in byDay) byDay[k].sort((a, b) => (a.in - b.in) || String(a.id).localeCompare(String(b.id)));
  for (const k in byDay) {
    let used = 0;
    for (const p of byDay[k]) {
      const tot = lunchMs(p, now); const paid = Math.min(tot, Math.max(0, PAID_LUNCH_MIN * 60000 - used)); used += tot; const unpaid = tot - paid;
      if (p.in < ws || p.in >= we) continue;
      if (!p.out && !p.away && now - p.in > 14 * 3600000) continue;
      const end = p.out || p.away || now; const h = Math.max(0, (end - startOf(p) - unpaid) / 3600000);
      const r = (out[p.who] ||= { days: [0, 0, 0, 0, 0, 0, 0], payable: 0, paidLunchMin: 0, unpaidLunchMin: 0, runMin: 0, reg: 0, ot: 0, entries: 0 });
      const di = Math.round((nyMidnight(dkey(p.in)) - ws) / 86400000); if (di >= 0 && di < 7) r.days[di] += h;
      r.payable += h; r.paidLunchMin += paid / 60000; r.unpaidLunchMin += unpaid / 60000; r.entries++;
      r.runMin += ivLen((p.trips || []).filter((tr) => tr && tr.left).map((tr) => [Math.max(+tr.left || 0, p.in), Math.min(+(tr.back || now), end)])) / 60000;
    }
  }
  for (const w in out) { const r = out[w]; r.reg = Math.min(r.payable, OT_AFTER); r.ot = Math.max(0, r.payable - OT_AFTER);
    for (const f of ["payable", "paidLunchMin", "unpaidLunchMin", "runMin", "reg", "ot"] as const) (r as any)[f] = Math.round((r as any)[f] * 100) / 100; r.days = r.days.map((x) => Math.round(x * 100) / 100); }
  return out;
}
const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
// Baruch 12/9 (a job's name can be changed in the app): the names a job had before are kept on it (sites.data.names =
// [{name, until, by}]). Fingercheck still knows the job under the old address, so everywhere a job is found by its
// house number + street the old names count too — a renamed job keeps its Fingercheck job and code, never a second one.
// A name another job uses NOW always belongs to that job.
const oldNames = (d: any): string[] => (Array.isArray(d?.names) ? d.names : []).map((x: any) => String(x?.name || "")).filter(Boolean).reverse();
function addOldNameKeys(sites: Record<string, string[]>, srows: any[], skey: (t: string) => string) {
  const old: Record<string, string[]> = {};
  for (const s of srows || []) for (const o of oldNames(s.data)) { const k = skey(o); if (k && !sites[k] && !(old[k] ||= []).includes(s.id)) old[k].push(s.id); }
  for (const k of Object.keys(old)) if (!sites[k]) sites[k] = old[k];
}
// Baruch 12/9 ("every time I edit a job in the app, it should change in Fingercheck as well — don't create a new job, just rename
// that one"). fcDesc = the description a job gets in Fingercheck: exactly what ensureJobs() sends when it adds a job, so
// renamed and new jobs look alike.
const fcDesc = (name: unknown) => String(name || "").replace(/\s+/g, " ").trim().slice(0, 100);
const exq = (t: unknown) => String(t || "").replace(/['"\\<>`]/g, "").toLowerCase().replace(/\s+/g, " ").trim();   // a whole name compared as plain text
const jobKey = (t: unknown) => { const w = String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter((x) => !["n", "s", "e", "w", "north", "south", "east", "west"].includes(x)); return w.length >= 2 && /^\d+$/.test(w[0]) ? w[0] + " " + w[1] : ""; };
const fcCodeOf = (x: any) => String(x?.Code ?? x?.JobCode ?? x?.code ?? "").trim();
const fcDescOf = (x: any) => String(x?.Description ?? x?.JobDescription ?? x?.Name ?? "").trim();
// a job whose name is not a street address ("Shul building") has no house number + street to be found by — it is found by its
// whole name: the names jobs have now first, then the names they had before / the name last sent to Fingercheck
function exactNameMap(srows: any[]): Record<string, string> {
  const cur: Record<string, string[]> = {}, old: Record<string, string[]> = {}, out: Record<string, string> = {};
  for (const s of srows || []) { const k = exq(s.data?.name); if (k) (cur[k] ||= []).push(s.id); }
  for (const s of srows || []) for (const o of [...oldNames(s.data), String(s.data?.fcName?.name || "")]) { const k = exq(o); if (k && !cur[k] && !(old[k] ||= []).includes(s.id)) old[k].push(s.id); }
  for (const k in cur) if (cur[k].length === 1) out[k] = cur[k][0];
  for (const k in old) if (old[k].length === 1 && !out[k]) out[k] = old[k][0];
  return out;
}
const asList = (b: unknown): any[] => Array.isArray(b) ? b : (b && typeof b === "object" && Array.isArray((b as any).Data)) ? (b as any).Data : [];

const handle = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return json({ ok: true });
  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // Baruch 11/11: the server itself (the hourly timer) may run the automatic import — it proves itself with the server
  // secret; it can only bring hours IN from Fingercheck (import / auto), never send anything there
  const pushSecret = req.headers.get("x-push-secret") || "";
  let a: Record<string, any> = {}; try { a = await req.json(); } catch (_) { /* empty */ }
  const action = a.action || "status";
  let server = false; let me: any = { id: "server" };
  if (pushSecret) { const { data: sc } = await adm.from("server_config").select("v").eq("k", "secret").maybeSingle(); server = !!sc?.v && sc.v.length >= 16 && sc.v === pushSecret; }
  if (!server) {
    const auth = req.headers.get("authorization") || "";
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: m0 } = await user.rpc("my_emp_data"); me = m0;
    let allowed = me && (me.role === "owner" || (me.role === "office" && me.title === "Payroll"));
    // Baruch 12/9: the people who may change a job's name in the app (site managers, office people with "jobEdit" — the app's
    // canEditFolder) may ask for exactly one thing here: "jobnames" (carry the names already changed in the app over to Fingercheck)
    if (!allowed && action === "jobnames" && me && me.id) {
      if (me.role === "manager" || me.all === true) allowed = true;
      else if (me.role === "office") { const { data: er } = await adm.from("records").select("data").eq("coll", "emps").eq("id", me.id).eq("deleted", false).maybeSingle(); allowed = !!er?.data?.jobEdit && !er.data.inactive; }
    }
    if (!allowed) return json({ error: "only the owner or Payroll" }, 403);
  }
  const { data: saved } = await adm.rpc("fc_keys_server");
  const ks = (saved || {}) as Record<string, string>;
  const KEY = ks.api || Deno.env.get("FINGERCHECK_APIKEY") || "";
  const secretOf = (co: string) => ks[co] || (co === "usa" ? Deno.env.get("FINGERCHECK_CLIENT_SECRET") || "" : "");
  const fc = async (co: string, path: string) => {
    try {
      const r = await fetch(FC + path, { headers: { APIKEY: KEY, ClientSecretKey: secretOf(co), Accept: "application/json" }, signal: AbortSignal.timeout(60000) });
      const txt = await r.text(); let body: unknown = txt; try { body = JSON.parse(txt); } catch (_) { /* text */ }
      return { status: r.status, body };
    } catch (e) { return { status: 0, body: String(e).slice(0, 200) }; }
  };
  const fcWrite = async (co: string, method: string, path: string, body: unknown) => {
    try {
      const r = await fetch(FC + path, { method, headers: { APIKEY: KEY, ClientSecretKey: secretOf(co), Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
      const txt = await r.text(); let b: unknown = txt; try { b = JSON.parse(txt); } catch (_) { /* text */ }
      const ok = r.status >= 200 && r.status < 300 && !(b && typeof b === "object" && (b as any).IsSuccessStatusCode === false);
      return { ok, status: r.status, body: typeof b === "string" ? b.slice(0, 300) : b };
    } catch (e) { return { ok: false, status: 0, body: String(e).slice(0, 200) }; }
  };
  // Baruch 12/2: the server may also run "hours" (read-only: the week's Fingercheck time cards next to the app's hours) so the
  // weekly payroll check can be done without anyone signed in. It still can never write anything to Fingercheck.
  // Baruch 12/2: and it may send hours (push / redo) so payroll goes in without anyone pressing a button — still only while the
  // fc_write switch is on.
  if (server && !["auto", "import", "hours", "push", "redo", "jobnames"].includes(action)) return json({ error: "the server may not do that" }, 403);
  if (server && action === "import") { a.write = "true"; a.only = undefined; }
  const co = COS.includes(a.co as any) ? a.co : "inc";
  const has = (c: string) => !!(KEY && secretOf(c));
  // Baruch 11/10: Fingercheck problems go to the bell of Baruch + Payroll (server_config fc_alert_to, default owner u1 + Shia o1),
  // in each person's language
  const notifyFc = async (en: string, es: string, link: Record<string, unknown>) => {
    try {
      const { data: c } = await adm.from("server_config").select("v").eq("k", "fc_alert_to").maybeSingle();
      let to: string[] = ["u1", "o1"]; try { const j = JSON.parse(c?.v || "null"); if (Array.isArray(j) && j.length) to = j.map(String); } catch (_) { /* default */ }
      const { data: es0 } = await adm.from("records").select("id,data").eq("coll", "emps").in("id", to);
      const now = Date.now(); const rows: any[] = [];
      for (const e of es0 || []) { if (!e.data || e.data.inactive) continue; const nid = "n" + crypto.randomUUID().replace(/-/g, "");
        rows.push({ coll: "inbox", id: nid, deleted: false, updated_by: "server", updated_at: new Date().toISOString(),
          data: { id: nid, to: e.id, msg: (e.data.lang === "es" ? es : en).slice(0, 900), kind: "info", ts: now, read: false, link, auto: true } }); }
      if (rows.length) await adm.from("records").upsert(rows, { onConflict: "coll,id" });
    } catch (_) { /* a notice must never stop the work */ }
  };
  // Baruch 12/9: the server changes ONE field of a record, never the whole record it read earlier: the record is read again and
  // written back only if nobody changed it in between (else read again) — a rename or anything else made meanwhile is never overwritten
  const patchRec = async (coll: string, id: string, patch: Record<string, unknown>, unset: string[] = [], by = "server"): Promise<any | null> => {
    for (let t = 0; t < 6; t++) {
      const { data: cur } = await adm.from("records").select("data,updated_at,deleted").eq("coll", coll).eq("id", id).maybeSingle();
      if (!cur || cur.deleted || !cur.data || typeof cur.data !== "object") return null;
      const d: any = { ...cur.data, ...patch }; for (const k of unset) delete d[k];
      if (JSON.stringify(d) === JSON.stringify(cur.data)) return d;
      const { data: w, error } = await adm.from("records").update({ data: d, updated_at: new Date().toISOString(), updated_by: by }).eq("coll", coll).eq("id", id).eq("updated_at", cur.updated_at).select("id");
      if (!error && Array.isArray(w) && w.length) return d;
    }
    return null;
  };
  if (action === "jobnames") return json(await syncJobNames(a.site ? String(a.site) : null, String(a.send) === "true"));
  if (action === "status") {
    const out: Record<string, unknown> = { keys: { api: !!KEY, usa: !!secretOf("usa"), inc: !!secretOf("inc") }, write: false };
    for (const c of COS) {
      if (!has(c)) { out[c] = { name: CO_NAME[c], connected: false, why: "keys not saved" }; continue; }
      const [emp, up] = await Promise.all([fc(c, "v1/Employees/GetAllActiveEmployees"), fc(c, "v1/payroll/GetUpcomingPayrolls")]);
      const list = asList(emp.body); const ups = asList(up.body);
      const next = ups[0] ? (ups[0].CheckDate ?? ups[0].checkDate ?? ups[0].Code ?? null) : null;
      out[c] = { name: CO_NAME[c], connected: emp.status === 200, status: emp.status, employees: emp.status === 200 ? list.length : null,
                 nextCheck: next, why: emp.status === 200 ? null : (emp.status === 401 || emp.status === 403 ? "Fingercheck refused the keys" : "Fingercheck answered " + emp.status) };
    }
    return json(out);
  }
  // Baruch 11/11 (approved): automatic import, run by the hourly timer. 8 AM–9 PM New York: today's punches, both companies.
  // 6 AM: the last 7 days again (late fixes Payroll made in Fingercheck). Read-only toward Fingercheck; hours fixed in the
  // app and not sent yet are kept (same rules as the import button); the travel recount runs by itself on every change.
  // Switch: server_config fc_auto = 'on'. Never reaches back before fc_auto_from (paid weeks stay as they are).
  if (action === "auto") {
    // Baruch 12/9: every hourly run first carries job names changed in the app over to Fingercheck (only while fc_write is on;
    // nothing is asked of Fingercheck when no job is waiting). It must never stop the import.
    let jobNames: unknown = null; try { jobNames = await syncJobNames(null, true); } catch (e) { jobNames = { error: String((e as Error)?.message || e).slice(0, 200) }; }
    const { data: cf } = await adm.from("server_config").select("k,v").in("k", ["fc_auto", "fc_auto_from"]);
    const cv = Object.fromEntries((cf || []).map((r: any) => [r.k, r.v]));
    if (cv.fc_auto !== "on" && !a.force) return json({ skipped: "fc_auto is off", jobNames });
    const hr = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date(a.now ? Number(a.now) : Date.now()))) % 24;
    const today = dkey(a.now ? Number(a.now) : Date.now());
    let from = "", to = "";
    const mode = a.mode || (hr === 6 ? "week" : hr >= 8 && hr <= 21 ? "today" : "");
    if (mode === "today") { from = today; to = today; }
    else if (mode === "week") { from = today; for (let i = 0; i < 7; i++) from = dayBefore(from); to = dayBefore(today); }
    else return json({ skipped: "outside 6 AM and 8 AM–9 PM", hour: hr, jobNames });
    const floor = /^\d{4}-\d{2}-\d{2}$/.test(cv.fc_auto_from || "") ? cv.fc_auto_from : "2026-11-01";
    if (from < floor) from = floor;
    if (to < from) return json({ skipped: "nothing after " + floor, jobNames });
    const res: Record<string, unknown> = { mode, from, to, jobNames };
    for (const c of COS) {
      if (!has(c)) { res[c] = "keys not saved"; continue; }
      const r = await handle(new Request(req.url, { method: "POST", headers: { "Content-Type": "application/json", "x-push-secret": pushSecret },
        body: JSON.stringify({ action: "import", co: c, from, to, write: "true", auto: true }) }));
      let b: any = null; try { b = await r.json(); } catch (_) { b = { error: "no answer" }; }
      res[c] = b;
      if (r.status !== 200) {   // tell once a day, not every hour
        const { data: tr } = await adm.from("server_config").select("v").eq("k", "fc_told").maybeSingle();
        let told: string[] = []; try { told = JSON.parse(tr?.v || "[]"); } catch (_) { told = []; }
        const k = "autofail:" + c + ":" + today;
        if (!told.includes(k)) { told.push(k); await adm.from("server_config").upsert({ k: "fc_told", v: JSON.stringify(told.slice(-400)) }, { onConflict: "k" });
          await notifyFc("⚠️ The automatic Fingercheck import for " + CO_NAME[c] + " did not work (" + String(b?.error || r.status).slice(0, 120) + "). It tries again every hour.",
            "⚠️ La importación automática de Fingercheck para " + CO_NAME[c] + " no funcionó (" + String(b?.error || r.status).slice(0, 120) + "). Se intenta de nuevo cada hora.", { tab: "hours" }); }
      }
    }
    await adm.from("server_config").upsert({ k: "fc_auto_last", v: JSON.stringify({ at: new Date().toISOString(), mode, from, to,
      inc: (res.inc as any)?.punches ?? res.inc, usa: (res.usa as any)?.punches ?? res.usa }) }, { onConflict: "k" });
    return json(res);
  }
  if (!has(co) && action !== "hours") return json({ error: "Fingercheck keys are not saved for " + CO_NAME[co] }, 400);
  // read-only: the raw punches behind the time cards (to see exactly how Fingercheck stores them); private fields removed
  if (action === "raw") {
    const okD = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
    if (!okD(a.from) || !okD(a.to)) return json({ error: "from/to" }, 400);
    const emp = String(a.emp || "").replace(/[^0-9A-Za-z]/g, "");
    // Baruch 11/10 (approved): read-only look at paid hours (approved travel/expense amounts) and pay stubs too
    const what = ({ paidhours: "GetAllPaidHoursForDateRange", stubs: "GetEmployeePayStubsByDateRange", jobs: "" } as Record<string, string>)[String(a.what || "")];
    if (a.what === "jobs") { const r = await fc(co, "v1/Sync/GetJobList"); return json({ status: r.status, body: r.body }); }
    const r = what ? await fc(co, `v1/Reports/${what}${emp ? "ByEmployeeNumber" : ""}?startDate=${a.from}&endDate=${a.to}${emp ? "&employeeNumber=" + emp : ""}`)
      : await fc(co, emp ? `v1/Reports/GetAllTimeCardRawDataForDateRangeByEmployeeNumber?startDate=${a.from}&endDate=${a.to}&employeeNumber=${emp}`
      : `v1/Reports/GetAllTimeCardRawDataForDateRange?startDate=${a.from}&endDate=${a.to}`);
    const strip = (x: any): any => { if (Array.isArray(x)) return x.map(strip); if (x && typeof x === "object") { const o: any = {};
      for (const k of Object.keys(x)) if (!/ssn|social|tax|birth|dob|bank|account|routing|address|phone|email|salary|rate|wage/i.test(k)) o[k] = strip(x[k]); return o; } return x; };
    return json({ status: r.status, body: strip(r.body) });
  }
  // careful one-off punch fixes (Baruch 11/10, overnight shifts): {co, ops:[{kind: add|edit|delete, EmployeeNumber, PunchType,
  // TimePunch, Job?, PunchID?, ISExplicit?}]} — needs the sending switch (fc_write='on'); answers Fingercheck's reply per op
  if (action === "fix") {
    const { data: cfg } = await adm.from("server_config").select("v").eq("k", "fc_write").maybeSingle();
    if (cfg?.v !== "on") return json({ error: "Sending to Fingercheck is switched off" }, 403);
    const ops = Array.isArray(a.ops) ? a.ops.slice(0, 10) : []; const out: any[] = [];
    for (const o of ops) {
      const kind = String(o.kind || ""); const path = kind === "add" ? "v1/Punch/AddPunch" : kind === "edit" ? "v1/Punch/EditPunch" : kind === "delete" ? "v1/Punch/DeletePunch" : "";
      if (!path) { out.push({ error: "bad kind" }); continue; }
      const extra = o.extra && typeof o.extra === "object" ? o.extra : {};   // extra punch fields to try (e.g. the work date)
      const body = { ...extra, EmployeeNumber: String(o.EmployeeNumber || ""), PunchType: Number(o.PunchType) || 0, TimePunch: String(o.TimePunch || ""), Job: o.Job ?? null,
        PunchID: o.PunchID ?? null, ISExplicit: !!o.ISExplicit, Note: "Fixed in Electrix app" };
      const r = await fcWrite(co, kind === "delete" ? "DELETE" : "POST", path, body); out.push({ kind, ok: r.ok, status: r.status, body: r.body });
      if (!r.ok) break;
    }
    return json({ results: out });
  }
  if (action === "sample") { const r = await fc(co, "v1/Punch/GetClockPunchMetaDataListSampleObject"); return json(r, r.status === 200 ? 200 : 502); }
  const { data: emps } = await adm.from("records").select("id,data").eq("coll", "emps").eq("deleted", false);
  const people = (emps || []).map((e: any) => ({ id: e.id, name: e.data?.name || "", clock: e.data?.clock !== false, inactive: !!e.data?.inactive, fc: e.data?.fcNum || null }))
    .filter((e) => !e.inactive);
  if (action === "employees") {
    const r = await fc(co, "v1/Employees/GetAllActiveEmployees"); if (r.status !== 200) return json({ error: "Fingercheck answered " + r.status, body: String(r.body).slice(0, 300) }, 502);
    const list = asList(r.body).map((x: any) => ({ number: String(x.EmployeeNumber ?? x.employeeNumber ?? ""), name: [x.FirstName ?? x.firstName, x.LastName ?? x.lastName].filter(Boolean).join(" ") }));
    const res = people.filter((p) => p.clock).map((p) => {
      const n = norm(p.name); const first = n.split(" ")[0];
      const c = list.filter((f) => { const fn = norm(f.name); return fn === n || fn.split(" ")[0] === first || fn.includes(n) || n.includes(fn); });
      return { electrix: p.id, name: p.name, linked: p.fc, candidates: c, unique: c.length === 1 };
    });
    return json({ company: CO_NAME[co], fingercheck_active: list.length, people: res, note: "Nothing was linked or changed." });
  }
  // Baruch 12/2: the hours check pays from the booked start when it is before 8:00, same as the app and the send
  async function hoursCheck() {
    const week = a.week && /^\d{4}-\d{2}-\d{2}$/.test(a.week) ? a.week : dkey(Date.now());
    let ws = nyMidnight(week); const dow = new Date(ws + 12 * 3600000).getUTCDay(); ws = nyMidnight(dkey(ws - dow * 86400000 + 12 * 3600000));
    const sun = dkey(ws + 12 * 3600000), we = nyMidnight(dkey(ws + 7 * 86400000 + 12 * 3600000)), sat = dkey(we - 12 * 3600000);
    const { data: rows } = await adm.from("records").select("id,data").eq("coll", "punches").eq("deleted", false)
      .gte("data->>in", String(ws - 86400000)).lt("data->>in", String(we + 86400000));
    const punches = (rows || []).map((r: any) => ({ ...(r.data || {}), id: r.id, in: Number(r.data?.in), out: r.data?.out ? Number(r.data.out) : null, away: r.data?.away ? Number(r.data.away) : null })) as Punch[];
    await loadBooked(punches); const hrs = weekHours(punches, ws, we, Date.now(), payIn);
    const electrix = people.filter((p) => p.clock).map((p) => ({ electrix: p.id, name: p.name, fcNum: p.fc, ...(hrs[p.id] || { payable: 0 }) }));
    let fingercheck: unknown = "keys not saved";
    if (has(co)) { const r = await fc(co, `v1/Reports/GetAllTimeCardsForDateRange?startDate=${sun}&endDate=${sat}`); fingercheck = r.status === 200 ? r.body : { status: r.status, body: String(r.body).slice(0, 300) }; }
    return json({ company: CO_NAME[co], week: { start: sun, end: sat, rule: "Sunday–Saturday, pay from 8:00, overtime after 40 payable hours; 40 min paid lunch per workday" }, electrix, fingercheck });
  }
  if (action === "import") {
    // Baruch 11/8: bring past Fingercheck weeks into the app — time cards become punches (src 'fingercheck'),
    // paychecks become 'fcpay' (owner + Payroll only). Read from Fingercheck only; nothing is sent there.
    const okD = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
    const from = a.from, to = a.to;
    if (!okD(from) || !okD(to) || to < from || (Date.parse(to) - Date.parse(from)) > 31 * 86400000) return json({ error: "from/to: up to 31 days" }, 400);
    const write = String(a.write) === "true";
    const payOnly = a.only === "pay";   // Baruch 11/10: bring in paycheck travel by job only — never touches hours
    const { data: all } = await adm.from("records").select("id,data").eq("coll", "emps").eq("deleted", false);
    const { data: rr } = await adm.from("records").select("id,data").eq("coll", "rates").eq("deleted", false);
    const byNum: Record<string, string> = {};
    for (const r of rr || []) if (r.data?.fc && (!r.data.co || r.data.co === co)) byNum[String(r.data.fc)] = r.id;
    const emps2 = (all || []).filter((e: any) => e.data && e.data.role !== "owner" && e.data.role !== "office").map((e: any) => ({ id: e.id, n: norm(e.data.name || "") }));
    const byName = (first: string, last: string) => {
      const full = norm(first + " " + last), f = norm(first).split(" ")[0], l = norm(last).split(" ").pop() || "";
      const ex = emps2.filter((e) => e.n === full || e.n.replace(/ /g, "") === full.replace(/ /g, "")); if (ex.length === 1) return ex[0].id;
      const fl = emps2.filter((e) => { const t = e.n.split(" "); return t[0] === f && t.includes(l); }); return fl.length === 1 ? fl[0].id : null;
    };
    const whoOf = (num: string, first: string, last: string) => byNum[num] || byName(first, last);
    const { data: srows } = await adm.from("records").select("id,data").eq("coll", "sites").eq("deleted", false);
    const skey = (t: string) => { const w = String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter((x) => !["n", "s", "e", "w", "north", "south", "east", "west"].includes(x)); return w.length >= 2 && /^\d+$/.test(w[0]) ? w[0] + " " + w[1] : ""; };
    const sites: Record<string, string[]> = {};
    for (const s of srows || []) { const k = skey(s.data?.name || ""); if (k) (sites[k] ||= []).push(s.id); }
    addOldNameKeys(sites, srows || [], skey);
    const clean = (t: string) => String(t || "").replace(/['"\\<>`]/g, "").trim().slice(0, 90);
    const alias: Record<string, string> = {};   // Baruch 11/8: Fingercheck job names that are a job in the app under another name
    for (const s of srows || []) for (const al of (Array.isArray(s.data?.fcAlias) ? s.data.fcAlias : [])) alias[String(al)] = s.id;
    const exact = exactNameMap(srows || []);   // 12/9: a job renamed to a plain (non-address) name is found by the whole name
    const siteOf = (jd: string) => { if (alias[jd]) return alias[jd]; const k = skey(jd); const c = k ? sites[k] : null; if (c && c.length === 1) return c[0]; if (!c && exact[exq(jd)]) return exact[exq(jd)]; return jd ? "fc:" + clean(jd) : null; };
    const at = (t: string) => { const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(t || ""); return m ? nyAt(m[1], +m[2], +m[3]) : null; };
    // Baruch 11/10: read one day past the end too, so a shift that ends after midnight comes in with its punch-out
    // (Fingercheck's report only holds punches inside the dates asked for)
    const toPlus = dayAfter(to);
    const tc = await fc(co, `v1/Reports/GetAllTimeCardsForDateRange?startDate=${from}&endDate=${toPlus}`);
    if (tc.status !== 200) return json({ error: "Fingercheck time cards answered " + tc.status }, 502);
    const punches: any[] = [], unmapped: Record<string, number> = {}; let hours = 0, open = 0, matched = 0;
    const L0 = asList(tc.body).filter((x: any) => { const h = at(x.TimeIn); const wd = String(x.DateWorked || "").slice(0, 10) || (h ? dkey(h) : "");
      return !!h && wd <= to; });
    // Fingercheck sometimes files an after-midnight punch-out as a NEW punch-in on the next day. Find those: an open
    // punch-in from 12–6 AM right after the same person's open shift from the day before → put them together here
    // and tell Payroll, because Fingercheck itself still has it wrong.
    const overnight: any[] = [], splitIds = new Set<string>();
    const isOpen = (x: any) => !x.TimeOut;
    for (const b of L0) { if (!isOpen(b)) continue; const bi = at(b.TimeIn)!; const hr = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date(bi))) % 24;
      if (hr >= 6) continue;
      const a0 = L0.find((x: any) => x !== b && String(x.EmployeeNumber) === String(b.EmployeeNumber) && isOpen(x) && at(x.TimeIn)! < bi && bi - at(x.TimeIn)! <= 20 * 3600000 && dkey(at(x.TimeIn)!) === dayBefore(dkey(bi)));
      if (!a0 || splitIds.has(String(a0.InPunchID))) continue;
      splitIds.add(String(b.InPunchID)); a0._splitOut = bi; a0._splitId = b.InPunchID;
      overnight.push({ name: clean((a0.FirstName || "") + " " + (a0.LastName || "")), day: dkey(at(a0.TimeIn)!), out: b.TimeIn }); }
    const newJobs: Record<string, number> = {};
    for (const x of L0) {
      if (splitIds.has(String(x.InPunchID))) continue;
      const hin = at(x.TimeIn), hout = x._splitOut || at(x.TimeOut); const num = String(x.EmployeeNumber || "");
      // Baruch 11/10: a punch-in with no punch-out from an earlier day comes in as "missing punch-out" (so Payroll can fix
      // that real entry); today's open punches (still working) and broken rows are skipped as before
      const missingOut = !!hin && !x.TimeOut && !x._splitOut && dkey(hin) < dkey(Date.now());
      if (!hin || (!missingOut && (!hout || hout <= hin))) { open++; continue; }
      const who = whoOf(num, x.FirstName || "", x.LastName || "");
      if (!who) { const nm = clean((x.FirstName || "") + " " + (x.LastName || "")); unmapped[nm] = Math.round(((unmapped[nm] || 0) + Number(x.Hours || 0)) * 100) / 100; continue; }
      const jd = clean(x.JobDescriptionPunch || ""); const site = siteOf(jd); if (site && !site.startsWith("fc:")) matched++;
      if (site && site.startsWith("fc:")) newJobs[jd] = (newJobs[jd] || 0) + 1;
      const id = "fc_" + String(x.InPunchID || (num + "_" + hin)).replace(/[^A-Za-z0-9_.:|@-]/g, "");
      const fh = x._splitOut ? (hout! - hin) / 3600000 : Number(x.Hours || 0);
      hours += fh;
      punches.push({ id, who, site, in: hin, out: missingOut ? null : hout, fcOpen: missingOut || undefined, src: "fingercheck", fcCo: co, fcNum: num, fcHours: Math.round(fh * 10000) / 10000, fcJob: jd || null, fcJobCode: x.JobPunch ? String(x.JobPunch) : undefined, fcInId: x.InPunchID || undefined, fcOutId: x.OutPunchID || undefined, fcSplitId: x._splitId || undefined, fcEdited: !!(x.IsInPunchEdit || x.IsOutPunchEdit) || undefined,
        fcSync: x._splitOut ? { state: "problem", at: Date.now(), by: "auto", err: "overnight shift: Fingercheck put the punch-out after midnight on the next day as a new punch-in — fix this one in Fingercheck" } : undefined });
    }
    const pd = await fc(co, `v1/Reports/GetAllPayrollCheckDetailsForDateRange?startDate=${from}&endDate=${to}`);
    if (pd.status !== 200) return json({ error: "Fingercheck paychecks answered " + pd.status }, 502);
    const checks: Record<string, any> = {}; let travel = 0;
    for (const row of asList(pd.body)) {
      const e = row.Employee || {}, d = row.PayrollCheckDetail || {}; const num = String(e.EmployeeNumber || "");
      const who = whoOf(num, e.FirstName || "", e.LastName || ""); if (!who) continue;
      const hid = String(d.CheckHeaderID || ""); if (!hid) continue;
      const c = (checks[hid] ||= { id: "fcpay_" + co + "_" + hid.replace(/[^A-Za-z0-9_-]/g, ""), who, fcNum: num, fcCo: co, checkDate: String(d.CheckDate || "").slice(0, 10),
        periodBegin: String(d.PeriodBegin || "").slice(0, 10), periodEnd: String(d.PeriodEnd || "").slice(0, 10), regH: 0, reg: 0, otH: 0, ot: 0, salary: 0, otherPay: 0, travel: 0, otherDed: 0, net: 0, taxes: 0 });
      const amt = Number(d.Amount || 0), h = Number(d.Hours || 0), code = String(d.Code || "").trim();
      if (d.RecordType === "E") { if (code === "RG") { c.regH += h; c.reg += amt; } else if (code === "OT") { c.otH += h; c.ot += amt; } else if (code === "SA") c.salary += amt; else c.otherPay += amt; }
      else if (d.RecordType === "D") { if (code === "TR") { c.travel += -amt; travel += -amt;
          // Baruch 11/10: keep which job each travel line was paid for (Reports → Job cost)
          const tjd = clean(d.JobDescription || ""), tk = String(d.JobCode || "") + "|" + tjd; const tl = (c.trJobs ||= []).find((z: any) => z.k === tk);
          if (tl) tl.amt += -amt; else c.trJobs.push({ k: tk, code: d.JobCode ? String(d.JobCode) : null, job: tjd || null, site: tjd ? siteOf(tjd) : null, amt: -amt }); }
        else c.otherDed += amt; }
      else if (d.RecordType === "T") { if (!/ER$/.test(code)) c.taxes += amt; }
      if (d.NetCheckAmount != null) c.net = Number(d.NetCheckAmount);
    }
    const pays = Object.values(checks).map((c: any) => { for (const f of ["regH", "reg", "otH", "ot", "salary", "otherPay", "travel", "otherDed", "taxes", "net"]) c[f] = Math.round(c[f] * 100) / 100;
      if (c.trJobs) c.trJobs = c.trJobs.map((z: any) => ({ code: z.code, job: z.job, site: z.site, amt: Math.round(z.amt * 100) / 100 }));
      c.gross = Math.round((c.reg + c.ot + c.salary + c.otherPay) * 100) / 100; return c; });
    const summary = { company: CO_NAME[co], from, to, punches: punches.length, hours: Math.round(hours * 100) / 100, jobsMatched: matched, openSkipped: open,
      unmapped, paychecks: pays.length, gross: Math.round(pays.reduce((q, c) => q + c.gross, 0) * 100) / 100, travel: Math.round(travel * 100) / 100, written: false,
      newJobs: Object.keys(newJobs), overnight, noMap: [] as string[] };
    // Baruch 11/10: jobs the crews worked that have no map point in the app — no GPS fence and no travel pay for them
    { const used = new Set(punches.map((p) => p.site).filter((x) => x && !String(x).startsWith("fc:")));
      for (const s of srows || []) if (used.has(s.id) && (s.data?.lat == null || s.data?.lng == null)) summary.noMap.push(clean(s.data?.name || s.id)); }
    if (write) {
      const now = new Date().toISOString();
      if (payOnly) punches.length = 0;
      // Baruch 11/10: never overwrite hours fixed in the app that were not sent to Fingercheck yet; keep the change log of
      // ones that were sent; and don't bring back a copy of a punch the app itself added to Fingercheck.
      const ids = punches.map((p) => p.id), keep: Record<string, any> = {}, skipIds = new Set<string>(); let protectedN = 0;
      for (let i = 0; i < ids.length; i += 300) {
        const { data: ex } = await adm.from("records").select("id,data").eq("coll", "punches").in("id", ids.slice(i, i + 300));
        for (const r of ex || []) keep[r.id] = r.data || {};
        const ins = punches.slice(i, i + 300).map((p) => p.fcInId).filter(Boolean);
        if (ins.length) { const { data: mine } = await adm.from("records").select("id,data").eq("coll", "punches").in("data->>fcInId", ins);
          for (const r of mine || []) { const k = "fc_" + String(r.data?.fcInId || "").replace(/[^A-Za-z0-9_.:|@-]/g, ""); if (String(r.id) !== k) skipIds.add(k); } }   // 12/2: also a history punch re-sent under a new Fingercheck id
      }
      const opens = punches.filter((p) => p.fcOpen);
      if (opens.length) { const lo = Math.min(...opens.map((p) => p.in)) - 1200000, hi = Math.max(...opens.map((p) => p.in)) + 1200000;
        const { data: appP } = await adm.from("records").select("id,data").eq("coll", "punches").eq("deleted", false).gte("data->>in", String(lo)).lte("data->>in", String(hi));
        for (const o of opens) if ((appP || []).some((r: any) => !String(r.id).startsWith("fc_") && r.data?.who === o.who && !r.data?.voided && Math.abs(Number(r.data?.in) - o.in) <= 1200000)) skipIds.add(o.id); }
      // 11/12: a punch the office added in the app and sent to Fingercheck, whose Fingercheck id was never written back
      // (Fingercheck's list didn't show it yet right after sending) — same person, same in and out within a minute → it is
      // that punch: link it and don't bring a second copy (Gabriel, Angel and Christian were counted twice the week of 11/1)
      { const fresh = punches.filter((p) => !keep[p.id] && !skipIds.has(p.id) && p.out != null);
        if (fresh.length) { const lo = Math.min(...fresh.map((p) => p.in)) - 60000, hi = Math.max(...fresh.map((p) => p.in)) + 60000;
          const { data: appQ } = await adm.from("records").select("id,data").eq("coll", "punches").eq("deleted", false).gte("data->>in", String(lo)).lte("data->>in", String(hi));
          const cand = (appQ || []).filter((r: any) => !String(r.id).startsWith("fc_") && !r.data?.voided && r.data?.out != null);
          for (const p of fresh) { const m = cand.find((r: any) => r.data.who === p.who && Math.abs(Number(r.data.in) - p.in) < 60000 && Math.abs(Number(r.data.out) - Number(p.out)) < 60000
              && (!r.data.fcInId || String(r.data.fcInId) === String(p.fcInId)));
            if (!m) continue; skipIds.add(p.id);
            if (!m.data.fcInId && p.fcInId) { m.data.fcInId = p.fcInId;
              await adm.from("records").update({ data: { ...m.data, fcInId: p.fcInId, fcOutId: p.fcOutId, fcNum: p.fcNum, fcCo: p.fcCo }, updated_at: new Date().toISOString(), updated_by: "fingercheck" }).eq("coll", "punches").eq("id", m.id); } } } }
      const pend = (d: any) => d && ((d.fcSync && d.fcSync.state !== "sent") || (!d.fcSync && Array.isArray(d.edits) && d.edits.length) || (!d.fcSync && d.voided));
      const kept = punches.filter((p) => { if (skipIds.has(p.id)) return false; if (pend(keep[p.id])) { protectedN++; return false; } return true; })
        .map((p) => { const o = keep[p.id]; return o && o.fcSync ? { ...p, edits: o.edits, fcSync: p.fcSync || o.fcSync } : p; });
      (summary as any).protectedEdits = protectedN; (summary as any).linkedToApp = skipIds.size;
      punches.length = 0; punches.push(...kept);
      // automatic runs: write only what changed, so the hourly run doesn't rewrite (and re-log) every punch
      let pays2: any[] = pays;
      if (a.auto) {
        const same = (o: any, p: any) => o && ["who", "site", "in", "out", "fcOpen", "fcHours", "fcJob", "fcJobCode", "fcOutId", "fcEdited"].every((f) => JSON.stringify(o[f] ?? null) === JSON.stringify(p[f] ?? null)) && JSON.stringify(o.fcSync ?? null) === JSON.stringify(p.fcSync ?? null);
        const changed = punches.filter((p) => !same(keep[p.id], p)); (summary as any).unchanged = punches.length - changed.length;
        punches.length = 0; punches.push(...changed);
        const pids = pays.map((c: any) => c.id), old: Record<string, string> = {};
        for (let i = 0; i < pids.length; i += 300) { const { data: ex } = await adm.from("records").select("id,data").eq("coll", "fcpay").in("id", pids.slice(i, i + 300)); for (const r of ex || []) old[r.id] = JSON.stringify(r.data); }
        pays2 = pays.filter((c: any) => old[c.id] !== JSON.stringify(c));
        // a punch-in with no punch-out from an earlier day — tell once per shift
        const { data: toldRow0 } = await adm.from("server_config").select("v").eq("k", "fc_told").maybeSingle();
        let told0: string[] = []; try { told0 = JSON.parse(toldRow0?.v || "[]"); } catch (_) { told0 = []; }
        const miss = kept.filter((p) => p.fcOpen && !told0.includes("open:" + p.id));
        if (miss.length) { const nm: Record<string, string> = {}; for (const e of all || []) nm[e.id] = String(e.data?.name || e.id);
          const ls = miss.map((p) => (nm[p.who] || p.who) + " (" + dkey(p.in).slice(5) + ")").join(", ");
          await notifyFc("🕒 Missing punch-out in Fingercheck: " + ls + " — fix it in Fingercheck or in Time cards", "🕒 Falta la salida en Fingercheck: " + ls + " — corríjalo en Fingercheck o en Tarjetas de tiempo", { tab: "hours" });
          told0.push(...miss.map((p) => "open:" + p.id)); await adm.from("server_config").upsert({ k: "fc_told", v: JSON.stringify(told0.slice(-400)) }, { onConflict: "k" }); }
      }
      const rows = punches.map((p) => ({ coll: "punches", id: p.id, data: JSON.parse(JSON.stringify(p)), deleted: false, updated_by: "fingercheck", updated_at: now }))
        .concat(pays2.map((c: any) => ({ coll: "fcpay", id: c.id, data: c, deleted: false, updated_by: "fingercheck", updated_at: now })));
      for (let i = 0; i < rows.length; i += 400) {
        const { error } = await adm.from("records").upsert(rows.slice(i, i + 400), { onConflict: "coll,id" });
        if (error) return json({ ...summary, error: error.message, savedUpTo: i }, 500);
      }
      summary.written = true;
      // tell Baruch + Payroll — once per job / per shift, not on every import
      const { data: toldRow } = await adm.from("server_config").select("v").eq("k", "fc_told").maybeSingle();
      let told: string[] = []; try { told = JSON.parse(toldRow?.v || "[]"); } catch (_) { told = []; }
      const fresh = (k: string) => !told.includes(k) && (told.push(k), true);
      const jobsNew = payOnly ? [] : summary.newJobs.filter((j) => fresh("job:" + co + ":" + j));
      if (jobsNew.length) await notifyFc("🏗 Fingercheck has hours for a job that is not in the app: " + jobsNew.join(", ") + " — add it in Jobs",
        "🏗 Fingercheck tiene horas de un trabajo que no está en la app: " + jobsNew.join(", ") + " — agréguelo en Trabajos", { tab: "sites" });
      const noMapNew = payOnly ? [] : summary.noMap.filter((j) => fresh("map:" + j));
      if (noMapNew.length) await notifyFc("📍 No map point for " + noMapNew.join(", ") + " — GPS and travel pay can't be figured for it. Set the job's location.",
        "📍 Sin ubicación en el mapa para " + noMapNew.join(", ") + " — no se puede calcular GPS ni pago de viaje. Ponga la ubicación del trabajo.", { tab: "sites" });
      const onNew = payOnly ? [] : overnight.filter((o) => fresh("night:" + co + ":" + o.name + ":" + o.day));
      if (onNew.length) await notifyFc("🕒 Fingercheck put a punch-out after midnight on the next day as a new punch-in: " + onNew.map((o) => o.name + " (" + o.day.slice(5) + ")").join(", ") + " — fix it in Fingercheck",
        "🕒 Fingercheck puso una salida después de medianoche en el día siguiente como nueva entrada: " + onNew.map((o) => o.name + " (" + o.day.slice(5) + ")").join(", ") + " — corríjalo en Fingercheck", { tab: "hours" });
      if (jobsNew.length || noMapNew.length || onNew.length) await adm.from("server_config").upsert({ k: "fc_told", v: JSON.stringify(told.slice(-400)) }, { onConflict: "k" });
    }
    return json(summary);
  }
  // Baruch 12/2: the punch-in sent to Fingercheck is the time the app PAYS from — 8:00, or the booked start when the man's day was
  // booked to start earlier (same rule as the app's Time cards) — so Fingercheck's hours are exactly the app's hours
  const bookedMin: Record<string, number | null> = {};
  async function loadBooked(PP: any[]) {
    const need = new Set<string>(); for (const p of PP) if (p && p.src !== "fingercheck" && p.in) need.add(p.who + "|" + dkey(Number(p.in)));
    const crewOf: Record<string, string> = {}; for (const e of emps || []) crewOf[e.id] = e.data?.crew || "";
    const ids: string[] = []; for (const k of need) { const [w, d] = k.split("|"); if (crewOf[w]) ids.push(crewOf[w] + "|" + d); ids.push("L:" + w + "|" + d); }
    const byId: Record<string, any> = {};
    for (let i = 0; i < ids.length; i += 200) { const { data } = await adm.from("records").select("id,data").eq("coll", "sched").eq("deleted", false).in("id", ids.slice(i, i + 200)); for (const r of data || []) byId[r.id] = r.data; }
    for (const k of need) { const [w, d] = k.split("|"); let m: number | null = null;
      for (const id of [(crewOf[w] || "-") + "|" + d, "L:" + w + "|" + d]) { const A = byId[id] && Array.isArray(byId[id].assignments) ? byId[id].assignments : [];
        for (const x of A) { const st = Number(x && x.start); if (x && x.site && Number.isFinite(st) && (m === null || st < m)) m = st; } }
      bookedMin[k] = m; }
  }
  const payIn = (p: any) => { if (!p || p.src === "fingercheck") return Number(p.in); const d = dkey(Number(p.in)); let from = PAY_FROM_H * 60; const b = bookedMin[p.who + "|" + d];
    if (b != null && b < from) from = b; return Math.max(Number(p.in), nyAt(d, Math.floor(from / 60), from % 60)); };
  // Baruch 12/2: "always add jobs that are not in Fingercheck when someone worked there" — before hours go in, every job of
  // those punches gets its Fingercheck code: a job already in Fingercheck (same house number + street) keeps its code; a new
  // one gets the next free number and is added in BOTH companies (v1/Sync/SyncAndUpdateJobs). The code is saved on the job
  // (sites.data.fcCode). A code that is already used for another address is never sent (that call would rename that job).
  // While nothing is being sent (preview) it only says what it would add.
  async function ensureJobs(srows: any[], P: any[], codeOfSite: Record<string, string>, write: boolean) {
    const need = [...new Set(P.filter((p: any) => p.site && !p.voided && !codeOfSite[p.site]).map((p: any) => String(p.site)))];
    const out: any[] = []; if (!need.length) return out;
    const lists: Record<string, any[]> = {};
    const load = async (c: string) => { const r = await fc(c, "v1/Sync/GetJobList"); if (r.status !== 200) throw new Error("Fingercheck job list (" + CO_NAME[c] + ") answered " + r.status); lists[c] = asList(r.body); };
    try { for (const c of COS) { if (!has(c)) throw new Error("Fingercheck keys are not saved for " + CO_NAME[c]); await load(c); } }
    catch (e) { return need.map((sid) => ({ site: sid, problem: String((e as Error).message || e) })); }
    const codeOf = (x: any) => String(x?.Code ?? x?.JobCode ?? x?.code ?? "").trim();
    const descOf = (x: any) => String(x?.Description ?? x?.JobDescription ?? x?.Name ?? "").trim();
    const key = (t: string) => { const w = String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter((x) => !["n", "s", "e", "w", "north", "south", "east", "west"].includes(x)); return w.length >= 2 && /^\d+$/.test(w[0]) ? w[0] + " " + w[1] : ""; };
    let next = 0; for (const c of COS) for (const x of lists[c]) { const cd = codeOf(x); if (/^\d+$/.test(cd) && Number(cd) > next) next = Number(cd); }
    const byId: Record<string, any> = {}; for (const r of srows || []) byId[r.id] = r;
    const added: string[] = [];
    for (const sid of need) {
      const name = String(byId[sid]?.data?.name || "").replace(/\s+/g, " ").trim(); const k = key(name);
      const it: any = { site: sid, name, add: [] as string[] }; out.push(it);
      // 12/9: the job's own name first, then the names it had before (newest first) — never a name another job has now.
      // A name is the same job when house number + street are the same, or (a plain name like "Shul building") the whole name is.
      const sameAs = (nm: string) => { const kk = key(nm), ee = exq(nm); return (x: any) => (!!kk && key(descOf(x)) === kk) || (!!ee && exq(descOf(x)) === ee); };
      const olds = [...new Set(oldNames(byId[sid]?.data))].filter((o) => !sameAs(o)({ Description: name }) && !(srows || []).some((r: any) => r.id !== sid && sameAs(o)({ Description: String(r.data?.name || "") })));
      const tests = [name, ...olds].filter(Boolean).map(sameAs);
      if (!tests.length) { it.problem = "this job's name is not a street address — add it in Fingercheck by hand"; continue; }
      let code: string | null = null;
      for (const tst of tests) {
        for (const c of COS) { const m = lists[c].filter(tst);
          if (m.length > 1) { it.problem = CO_NAME[c] + " has more than one job for " + name + " — pick one in Fingercheck"; break; }
          if (m.length === 1 && !code) code = codeOf(m[0]); }
        if (it.problem || code) break;
      }
      if (it.problem) continue;
      if (!code && !k) { it.problem = "this job's name is not a street address — add it in Fingercheck by hand"; continue; }
      if (!code) { do { next++; } while (COS.some((c) => lists[c].some((x: any) => codeOf(x) === String(next)))); code = String(next); it.isNew = true; }
      for (const c of COS) { const same = lists[c].find((x: any) => codeOf(x) === code);
        if (same && !tests.some((tst) => tst(same))) { it.problem = "code " + code + " is " + descOf(same) + " in " + CO_NAME[c] + " — add " + name + " in Fingercheck by hand"; break; }
        if (!same) it.add.push(c); }
      if (it.problem) continue;
      it.code = code;
      if (it.add.length && !write) { it.wouldAdd = true; codeOfSite[sid] = code; continue; }
      for (const c of it.add) { const r = await fcWrite(c, "POST", "v1/Sync/SyncAndUpdateJobs", [{ Code: code, Description: fcDesc(name) }]);
        if (!r.ok) { it.problem = "adding the job in " + CO_NAME[c] + " — Fingercheck answered " + r.status; break; } }
      if (it.problem) continue;
      if (it.add.length) { for (const c of it.add) { try { await load(c); } catch (_) { /* checked below */ } }
        const miss = it.add.filter((c: string) => !(lists[c] || []).some((x: any) => codeOf(x) === code));
        if (miss.length) { it.problem = "the job did not show up in " + miss.map((c: string) => CO_NAME[c]).join(" and ") + " after adding it"; continue; }
        added.push(code + " – " + name); }
      codeOfSite[sid] = code;
      // 12/9: only the one field — it used to write back the whole job as it was read at the start of the run, which could undo a
      // rename (or anything else) made in the app meanwhile
      await patchRec("sites", sid, { fcCode: code });
    }
    if (added.length) await notifyFc("🏗 Added to Fingercheck (both companies): " + added.join(", "), "🏗 Agregado a Fingercheck (ambas compañías): " + added.join(", "), { tab: "time" });
    const bad = out.filter((x) => x.problem); if (bad.length && write) await notifyFc("⚠️ Fingercheck job not added: " + bad.map((x) => (x.name || x.site) + " — " + x.problem).join("; "), "⚠️ Trabajo no agregado en Fingercheck: " + bad.map((x) => (x.name || x.site) + " — " + x.problem).join("; "), { tab: "time" });
    return out;
  }
  // ───────── job names: a job renamed in the app is renamed in Fingercheck too (Baruch 12/9) ─────────
  // "Every time I edit a job in the app, it should change in Fingercheck as well. Don't create a new job, just rename that one."
  // Which jobs: only jobs whose name was changed in the app (sites.data.nameAt) and whose new name is not in Fingercheck yet
  //   (sites.data.fcName = {name, at} is the name last carried over). A job never renamed in the app is never looked at.
  // Which Fingercheck job, per company: the one with the job's own code (data.fcCode) when its description is a name this job
  //   has or had; else the one under a name the job had before (newest first), then a Fingercheck name linked to it (fcAlias);
  //   else the one already under the new name. Never a name another job of the app uses now.
  // The call: POST v1/Sync/SyncAndUpdateJobs [{Code, Description}] — Fingercheck's "add new jobs and update existing ones based
  //   on Code". It is only ever sent with a code that is in that company's job list right now, so it can only rename; a job
  //   that is not in a company is not added there (ensureJobs adds it when someone works there). Then the job list is read back:
  //   the code must show the new description, and no other job may have appeared or changed.
  // Refused, and Fingercheck left as it is: another Fingercheck job already has the new name; more than one job fits; sending
  //   is switched off. A problem is kept on the job (data.fcNameErr = {msg, name, at}) — the app shows it in Job info and on the
  //   Payroll page — and Baruch + Payroll get one notice. Every hourly run tries again by itself.
  async function syncJobNames(only: string | null, send: boolean) {
    let q = adm.from("records").select("id,data").eq("coll", "sites").eq("deleted", false).not("data->>nameAt", "is", null);
    if (only) q = q.eq("id", only);
    const { data: cand, error: e0 } = await q;
    if (e0) return { error: e0.message, items: [] };
    const waiting = (cand || []).filter((s: any) => { const d = s.data || {}; const D = fcDesc(d.name); return !!D && !d.mergedInto && !d.tgone && !d.removed && d.fcName?.name !== D; });
    if (!waiting.length) return { items: [] };
    const missing = COS.filter((c) => !has(c));
    if (missing.length) return { skipped: "Fingercheck keys are not saved for " + missing.map((c) => CO_NAME[c]).join(" and "), items: [] };
    const { data: cfg } = await adm.from("server_config").select("v").eq("k", "fc_write").maybeSingle(); const writeOn = cfg?.v === "on";
    const { data: srows } = await adm.from("records").select("id,data").eq("coll", "sites").eq("deleted", false);
    const lists: Record<string, any[]> = {};
    const load = async (c: string) => { const r = await fc(c, "v1/Sync/GetJobList"); if (r.status !== 200) throw new Error("could not read the job list of " + CO_NAME[c] + " (Fingercheck answered " + r.status + ")"); lists[c] = asList(r.body); };
    const sameAs = (nm: string, whole = false) => { const kk = whole ? "" : jobKey(nm), ee = exq(nm); return (x: any) => { const ds = fcDescOf(x); return (!!kk && jobKey(ds) === kk) || (!!ee && exq(ds) === ee); }; };
    const flat = (t: unknown) => String(t ?? "").replace(/\s+/g, " ").trim();
    const items: any[] = []; const done: string[] = [], bad: string[] = [];
    // the problem is kept on the job; the notice goes out once (a job list that could not be read: only when it fails twice in a row)
    const fail = async (s: any, it: any, msg: string, soft = false) => {
      it.problem = msg; if (!send) return;
      const prev = s.data?.fcNameErr; const same = !!prev && prev.msg === msg && prev.name === it.name;
      const tell = !(same && prev.told) && (!soft || (same && Date.now() - Number(prev.at || 0) > 45 * 60000));
      if (same && !tell) return;
      await patchRec("sites", s.id, { fcNameErr: { msg, name: it.name, at: same ? prev.at : Date.now(), ...(tell || (same && prev.told) ? { told: true } : {}) } });
      if (tell) bad.push(it.name + " — " + msg);
    };
    let listErr = "";
    try { for (const c of COS) await load(c); } catch (e) { listErr = String((e as Error).message || e); }
    for (const s of waiting) {
      const d = s.data || {}; const D = fcDesc(d.name); const it: any = { site: s.id, name: D, changes: [] as any[] }; items.push(it);
      if (listErr) { await fail(s, it, listErr, true); continue; }
      const others = (srows || []).filter((r: any) => r.id !== s.id).map((r: any) => String(r.data?.name || ""));
      const usedNow = (o: string, whole: boolean) => others.some((n) => sameAs(o, whole)({ Description: n }));
      const isNew = sameAs(D);
      // the names this job has had, newest first: the name last sent to Fingercheck, the names it had before in the app, then the
      // Fingercheck names linked to it by hand (whole name only)
      const olds: { name: string; whole: boolean }[] = [];
      for (const o of [String(d.fcName?.name || ""), ...oldNames(d)]) if (o && !isNew({ Description: o }) && !usedNow(o, false) && !olds.some((z) => z.name === o)) olds.push({ name: o, whole: false });
      for (const o of (Array.isArray(d.fcAlias) ? d.fcAlias : []).map(String)) if (o && !isNew({ Description: o }) && !usedNow(o, true) && !olds.some((z) => z.name === o)) olds.push({ name: o, whole: true });
      const mine = (x: any) => isNew(x) || olds.some((o) => sameAs(o.name, o.whole)(x));
      const own = d.fcCode ? String(d.fcCode) : "";
      const tg: Record<string, any> = {}; let problem = ""; const notes: string[] = [];
      for (const c of COS) {
        const L = lists[c]; let t: any = null;
        if (own) { const m = L.filter((x: any) => fcCodeOf(x) === own);
          if (m.length === 1 && mine(m[0])) t = m[0];
          // the same code can be another job in the other company (old codes were not always the same in both) — never renamed
          else if (m.length === 1) notes.push("code " + own + " is " + fcDescOf(m[0]) + " in " + CO_NAME[c] + " — left as it is"); }
        if (!t) for (const o of olds) { const m = L.filter(sameAs(o.name, o.whole));
          if (m.length > 1) { problem = CO_NAME[c] + " has more than one job for " + o.name + " — rename the right one in Fingercheck by hand"; break; }
          if (m.length === 1) { t = m[0]; break; } }
        if (problem) break;
        const taken = L.filter((x: any) => x !== t && isNew(x));
        if (t && taken.length) { problem = CO_NAME[c] + " already has another job named " + fcDescOf(taken[0]) + " (code " + fcCodeOf(taken[0]) + ") — Fingercheck was not changed"; break; }
        if (!t && taken.length > 1) { problem = CO_NAME[c] + " has more than one job for " + D + " — rename the right one in Fingercheck by hand"; break; }
        if (!t && taken.length === 1) t = taken[0];   // already under the new name there
        if (t && !fcCodeOf(t)) { problem = "the job has no code in " + CO_NAME[c] + " — rename it in Fingercheck by hand"; break; }
        if (t && L.filter((x: any) => fcCodeOf(x) === fcCodeOf(t)).length !== 1) { problem = "code " + fcCodeOf(t) + " is there twice in " + CO_NAME[c] + " — rename the job in Fingercheck by hand"; break; }
        if (t) tg[c] = t;
      }
      if (problem) { await fail(s, it, problem); continue; }
      const cos = COS.filter((c) => tg[c]); it.codes = Object.fromEntries(cos.map((c) => [c, fcCodeOf(tg[c])]));
      const todo = cos.filter((c) => flat(fcDescOf(tg[c])) !== D);
      // the job's own code is saved when it is missing and it is one code everywhere (and not another job's code in the other company)
      const codes = [...new Set(cos.map((c) => fcCodeOf(tg[c])))];
      const saveCode = !own && codes.length === 1 && COS.every((c) => tg[c] || !lists[c].some((x: any) => fcCodeOf(x) === codes[0])) ? codes[0] : "";
      if (!cos.length) it.none = true;   // not a Fingercheck job (yet): nothing to rename — when someone works there it is added under the new name
      if (todo.length && !send) { it.would = todo.map((c) => ({ co: c, code: fcCodeOf(tg[c]), from: fcDescOf(tg[c]), to: D })); if (notes.length) it.notes = notes; continue; }
      if (todo.length && !writeOn) { await fail(s, it, "sending to Fingercheck is switched off — the name was not changed there"); continue; }
      for (const c of todo) {
        const t = tg[c]; const code = fcCodeOf(t); const before = lists[c];
        if (!before.some((x: any) => fcCodeOf(x) === code)) { problem = "code " + code + " is not in " + CO_NAME[c] + " anymore"; break; }   // never an add
        const r = await fcWrite(c, "POST", "v1/Sync/SyncAndUpdateJobs", [{ Code: code, Description: D, ...(t && typeof t === "object" && "MapCode" in t ? { MapCode: t.MapCode } : {}) }]);
        if (!r.ok) { problem = "changing the name in " + CO_NAME[c] + " — Fingercheck answered " + r.status + (typeof r.body === "string" && r.body ? ": " + r.body.slice(0, 120) : ""); break; }
        // read it back — "renamed" is only believed when Fingercheck's own list shows it (and nothing else changed)
        let why = "";
        for (let k = 0; k < 3; k++) {
          if (k) await new Promise((z) => setTimeout(z, k === 1 ? 2500 : 5000));
          try { await load(c); } catch (e) { why = String((e as Error).message || e); continue; }
          const now = lists[c]; const m = now.filter((x: any) => fcCodeOf(x) === code); const got = m.length === 1 ? flat(fcDescOf(m[0])) : "";
          const extra = now.filter((x: any) => !before.some((y: any) => fcCodeOf(y) === fcCodeOf(x)));
          const moved = before.filter((y: any) => fcCodeOf(y) !== code && !now.some((x: any) => fcCodeOf(x) === fcCodeOf(y) && fcDescOf(x) === fcDescOf(y)));
          why = m.length !== 1 ? "code " + code + " is there " + m.length + " times in " + CO_NAME[c] + " after the change"
            : got !== D && !(got.length >= 20 && D.startsWith(got)) ? "after the change " + CO_NAME[c] + " still shows " + (got || "no name") + " for code " + code
            : extra.length ? "a new job showed up in " + CO_NAME[c] + " after the change (" + extra.map((x: any) => fcCodeOf(x) + " " + fcDescOf(x)).join(", ").slice(0, 120) + ") — check Fingercheck"
            : moved.length ? "another job changed in " + CO_NAME[c] + " at the same time (" + moved.map((x: any) => fcCodeOf(x) + " " + fcDescOf(x)).join(", ").slice(0, 120) + ") — check Fingercheck" : "";
          if (!why) break;
        }
        if (why) { problem = "checked after sending: " + why; break; }
        it.changes.push({ co: c, code, from: fcDescOf(t), to: D });
      }
      if (notes.length) it.notes = notes;
      if (problem) { await fail(s, it, problem + (it.changes.length ? " (already changed in " + it.changes.map((x: any) => CO_NAME[x.co]).join(" and ") + ")" : "")); continue; }
      if (!send) continue;
      it.ok = true;
      await patchRec("sites", s.id, { fcName: { name: D, at: Date.now(), ...(cos.length ? { codes: it.codes } : { none: true }) }, ...(saveCode ? { fcCode: saveCode } : {}) }, ["fcNameErr"]);
      if (saveCode) it.fcCode = saveCode;
      if (it.changes.length) done.push([...new Set(it.changes.map((x: any) => x.code))].join("/") + " – " + [...new Set(it.changes.map((x: any) => x.from))].join(" / ") + " → " + D + " (" + it.changes.map((x: any) => CO_NAME[x.co]).join(", ") + ")" + (notes.length ? " · " + notes.join(" · ") : ""));
    }
    if (done.length) await notifyFc("✏️ Fingercheck job renamed (same job, same code): " + done.join("; "), "✏️ Trabajo renombrado en Fingercheck (mismo trabajo, mismo código): " + done.join("; "), { tab: "time" });
    if (bad.length) await notifyFc("⚠️ Job name NOT changed in Fingercheck: " + bad.join("; ") + ". It is tried again every hour.", "⚠️ El nombre del trabajo NO se cambió en Fingercheck: " + bad.join("; ") + ". Se intenta de nuevo cada hora.", { tab: "time" });
    return { writeOn, preview: !send, items };
  }
  if (action === "hours") return await hoursCheck();
  if (action === "push") return await push();
  if (action === "redo") return await redoDays();
  if (action === "travel") return await travelPush();
  return json({ error: "unknown action" }, 400);

  // ───────── travel: the travel the app counted → "Travel" (TR) lines in the coming Fingercheck payroll (Baruch 11/10) ─────────
  // {week: Sunday YYYY-MM-DD, who?: [emp ids], send?}. Without send=true it only previews. Sending needs fc_write='on' and a list
  // of people (the first run is one man; Shia checks his paycheck in Fingercheck before processing). One line per man per job,
  // the same kind of line an approved travel request makes. Weeks already paid with travel in Fingercheck are never sent again.
  async function travelPush() {
    const okD = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
    if (!okD(a.week)) return json({ error: "week (Sunday) needed" }, 400);
    const send = String(a.send) === "true"; const pick: string[] = Array.isArray(a.who) ? a.who.map(String) : [];
    const { data: cfg } = await adm.from("server_config").select("v").eq("k", "fc_write").maybeSingle(); const writeOn = cfg?.v === "on";
    if (send && !writeOn) return json({ error: "Sending to Fingercheck is switched off", writeOn }, 403);
    if (send && !pick.length && a.all !== true && a.remove !== true) return json({ error: "pick who to send" }, 400);
    const days: string[] = []; for (let i = 0; i < 7; i++) days.push(new Date(Date.parse(a.week + "T12:00:00Z") + i * 86400000).toISOString().slice(0, 10));
    const { data: trows } = await adm.from("records").select("id,data").eq("coll", "travel").eq("deleted", false).in("data->>date", days);
    const { data: rr } = await adm.from("records").select("id,data").eq("coll", "rates").eq("deleted", false);
    const numOf: Record<string, { fc: string; co: string }> = {};
    for (const r of rr || []) if (r.data?.fc) numOf[r.id] = { fc: String(r.data.fc), co: COS.includes(r.data.co) ? r.data.co : "inc" };
    const nameOf: Record<string, string> = {}; for (const e of emps || []) nameOf[e.id] = e.data?.name || e.id;
    const { data: paid } = await adm.from("records").select("data").eq("coll", "fcpay").eq("deleted", false).eq("data->>periodBegin", a.week);
    const paidWho = new Set((paid || []).filter((r: any) => Number(r.data?.travel) > 0).map((r: any) => r.data.who));
    const { data: srows } = await adm.from("records").select("id,data").eq("coll", "sites").eq("deleted", false);
    const sname: Record<string, string> = {}; for (const s of srows || []) sname[s.id] = s.data?.name || "";
    // Fingercheck job code of each job: from the hours brought in from Fingercheck (last 60 days)
    const codeOf: Record<string, string> = {};
    const { data: jp } = await adm.from("records").select("data").eq("coll", "punches").eq("deleted", false).gte("data->>in", String(Date.parse(a.week + "T12:00:00Z") - 60 * 86400000));
    for (const r of jp || []) { const d: any = r.data || {}; if (d.site && d.fcJobCode && !codeOf[d.site]) codeOf[d.site] = String(d.fcJobCode); }
    const T = (trows || []).map((r: any) => ({ ...(r.data || {}), id: r.id })).filter((x: any) => x.srv && x.status !== "ignored");
    const by: Record<string, any> = {};
    for (const x of T) {
      const it = (by[x.who] ||= { who: x.who, name: nameOf[x.who] || x.who, lines: {} as Record<string, any>, total: 0, sent: [] as any[], problem: null as string | null, notes: [] as string[] });
      if (x.fcSent) { it.sent.push({ id: x.id, date: x.date, amt: x.fcSent.amt, checkDate: x.fcSent.checkDate }); continue; }
      if (x.pay == null || x.status === "norate") { it.problem = "no pay rate in the app — add his rate first"; continue; }
      const k = x.site || "none"; const l = (it.lines[k] ||= { site: x.site, job: sname[x.site] || null, code: x.site ? (codeOf[x.site] || null) : null, amt: 0, legs: 0, days: [] as string[], ids: [] as string[] });
      l.amt += Number(x.pay) || 0; l.legs++; if (!l.days.includes(x.date)) l.days.push(x.date); l.ids.push(x.id); it.total += Number(x.pay) || 0;
    }
    const items = Object.values(by).map((it: any) => { const n = numOf[it.who]; it.co = n ? n.co : null;
      it.lines = Object.values(it.lines).map((l: any) => ({ ...l, amt: Math.round(l.amt * 100) / 100, days: l.days.sort() })); it.total = Math.round(it.total * 100) / 100;
      if (!n) it.problem = it.problem || "no Fingercheck number for this person";
      if (paidWho.has(it.who) && it.lines.length) it.problem = "travel for this week was already paid in Fingercheck";
      if (it.lines.some((l: any) => !l.code)) it.notes.push("a job has no Fingercheck job code yet — that line goes without a job");
      return it; }).filter((it: any) => it.lines.length || it.sent.length || it.problem).sort((x: any, y: any) => String(x.name).localeCompare(String(y.name)));
    // the coming payroll of each company (check date + run number)
    const payroll: Record<string, any> = {};
    for (const c of [...new Set(items.map((it: any) => it.co).filter(Boolean))] as string[]) {
      const r = await fc(c, "v1/payroll/GetUpcomingPayrolls"); const L = asList(r.body);
      // Baruch 11/11: Fingercheck lists coming payrolls as {Code:"11/16/2026" (check date), Description:"1" (run), StartDate, EndDate (pay period)}.
      // Travel goes into the payroll whose pay period is THIS week — never into another week's payroll.
      const mdy = (v: any) => { const m = String(v ?? "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : ""; };
      const today = dkey(Date.now()); const pr = L.map((x: any) => ({ checkDate: String(x.CheckDate ?? x.checkDate ?? "").slice(0, 10) || mdy(x.Code), run: Number(x.RunNumber ?? x.runNumber ?? x.PayrollRunNumber ?? x.Run ?? x.Description ?? 1) || 1,
        begin: String(x.PeriodBegin ?? x.periodBegin ?? x.StartDate ?? "").slice(0, 10), end: String(x.PeriodEnd ?? x.periodEnd ?? x.EndDate ?? "").slice(0, 10), off: x.InActive === true }))
        .filter((x: any) => x.checkDate && !x.off).sort((x: any, y: any) => x.checkDate.localeCompare(y.checkDate));
      const hasPeriods = pr.some((x: any) => x.begin);
      const mine = hasPeriods ? pr.find((x: any) => x.begin === a.week) : pr.find((x: any) => x.checkDate >= today);
      payroll[c] = mine ? { checkDate: mine.checkDate, run: mine.run, begin: mine.begin, end: mine.end } : null;
      if (!mine) for (const it of items as any[]) if (it.co === c && it.lines.length) it.problem = it.problem || (hasPeriods ? "no payroll for this pay week in Fingercheck yet" : "no coming payroll found in Fingercheck");
    }
    // Baruch 11/11 (plan approved): travel as a one-paycheck "TR - Travel" line on each man's Fingercheck profile
    // (Employees → Deductions), dated for that paycheck only, marked "EXAPP <week>" so the app finds and removes only its own lines
    const prof = a.how === "profile";
    const ref = "EXAPP " + a.week;
    const okD2 = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
    const datesOf = (c: string) => { const pr = payroll[c]; if (!pr) return null;
      return { start: okD2(a.start) ? a.start : pr.checkDate, end: okD2(a.end) ? a.end : pr.checkDate }; };
    if (prof) {
      for (const it of items as any[]) {
        if (!it.co || !numOf[it.who]) continue;
        const d = await fc(it.co, "v1/Employees/GetEmployeeDeductionsByEmployeeNumber/" + encodeURIComponent(numOf[it.who].fc));
        const L = asList(d.body); it.profile = L.filter((x: any) => String(x.DeductionType || "").trim() === "TR").map((x: any) => ({ id: x.EmployeeDeductionID, amt: x.Amount, start: String(x.StartDate || "").slice(0, 10), end: String(x.EndDate || "").slice(0, 10), ref: x.PayeeReferenceNumber || "" }));
        if (d.status !== 200) it.problem = it.problem || "could not read his Fingercheck deductions (" + d.status + ")";
        // Baruch 11/24: a Travel line for an EARLIER paycheck (end date before this week's check date) was already processed —
        // it does not come into this payroll, so it does not block the new line
        else if (it.lines.length && it.profile.some((x: any) => x.ref === ref || !payroll[it.co] || !x.end || x.end >= payroll[it.co].checkDate)) it.problem = it.problem || (it.profile.some((x: any) => x.ref === ref) ? "already on his profile for this week" : "he already has a Travel line on his profile — check it in Fingercheck first");
      }
      if (a.remove === true) return await trRemove(items as any[], numOf, ref, writeOn);
      for (const c in payroll) if (payroll[c]) payroll[c].dates = datesOf(c);
    }
    if (!send) return json({ preview: true, writeOn, week: a.week, payroll, items, how: prof ? "profile" : "payroll" });
    if (prof) {
      const go = (items as any[]).filter((it) => it.lines.length && !it.problem && (a.all === true || pick.includes(it.who)));
      const res: any[] = [];
      for (const it of go) {
        const dt = datesOf(it.co)!; const total = Math.round(it.lines.reduce((q: number, l: any) => q + l.amt, 0) * 100) / 100;
        const body = { EmployeeNumber: numOf[it.who].fc, DeductionType: "TR", DeductionDescription: "Travel", Rate: 0, Amount: -total,
          StartDate: dt.start + "T00:00:00", EndDate: dt.end + "T00:00:00", PayeeReferenceNumber: ref, CatchUpAllowed: false };
        const r = await fcWrite(it.co, "POST", "v1/Employees/AddEmployeeDeduction", body);
        // read it back — "saved" is only believed when the line is really on his profile
        const back = asList((await fc(it.co, "v1/Employees/GetEmployeeDeductionsByEmployeeNumber/" + encodeURIComponent(numOf[it.who].fc))).body)
          .find((x: any) => String(x.DeductionType || "").trim() === "TR" && (x.PayeeReferenceNumber || "") === ref);
        const ok = r.ok && !!back;
        res.push({ who: it.who, name: it.name, ok, total, dates: dt, dedId: back?.EmployeeDeductionID ?? null,
          err: ok ? null : r.ok ? "Fingercheck said saved, but the line is not on his profile" : "Fingercheck answered " + r.status + (typeof r.body === "string" ? ": " + r.body.slice(0, 160) : "") });
        if (ok) for (const l of it.lines) for (const id of l.ids) {
          const { data: cur } = await adm.from("records").select("data").eq("coll", "travel").eq("id", id).maybeSingle();
          await adm.from("records").update({ data: { ...(cur?.data || {}), fcSent: { checkDate: payroll[it.co].checkDate, run: payroll[it.co].run, at: Date.now(), by: me.id, amt: Number(cur?.data?.pay) || 0, job: l.code, how: "profile", dedId: back.EmployeeDeductionID, co: it.co } }, updated_at: new Date().toISOString(), updated_by: "fingercheck-send" }).eq("coll", "travel").eq("id", id);
        }
      }
      const bad = res.filter((x) => !x.ok);
      if (bad.length) await notifyFc("🚗 Fingercheck: travel did not go on the profile of " + bad.map((x) => x.name).join(", ") + ". Open Time cards to see why.",
        "🚗 Fingercheck: el viaje no entró en el perfil de " + bad.map((x) => x.name).join(", ") + ". Abra Tarjetas de tiempo para ver por qué.", { tab: "hours" });
      return json({ sent: true, how: "profile", payroll, results: res });
    }
    const go = (items as any[]).filter((it) => it.lines.length && !it.problem && (a.all === true || pick.includes(it.who)));
    const res: any[] = [];
    for (const c of [...new Set(go.map((it) => it.co))] as string[]) {
      const pr = payroll[c]; const mine = go.filter((it) => it.co === c);
      // Baruch 11/18: Fingercheck refuses a check with the same deduction twice ("has the same deduction reported more than once
      // on one check") — so ONE TR line per man for the week (all his jobs together). The split by job stays in the app.
      // The line carries the job with the most travel; the stub message names every job.
      const body = mine.map((it) => {
        const tot = Math.round(it.lines.reduce((q: number, l: any) => q + l.amt, 0) * 100) / 100;
        const top = [...it.lines].sort((x: any, y: any) => y.amt - x.amt)[0];
        const last = it.lines.flatMap((l: any) => l.days).sort().pop();
        const names = it.lines.map((l: any) => l.job || "").filter(Boolean).join(", ");
        return { EmployeeNumber: numOf[it.who].fc, PayNumber: 1, PayCode: "TR", RecordType: "D", Amount: -tot, Job: top.code,
          DateWorked: last, StubMessage: ("Travel " + names).slice(0, 180) + " (Electrix app)" };
      });
      const r = await fcWrite(c, "POST", `v1/payroll/InsertPayroll?checkDate=${pr.checkDate}&runNumber=${pr.run}`, body);
      for (const it of mine) {
        res.push({ who: it.who, name: it.name, ok: r.ok, total: it.total, checkDate: pr.checkDate, err: r.ok ? null : "Fingercheck answered " + r.status + (typeof r.body === "string" ? ": " + r.body.slice(0, 160) : "") });
        if (r.ok) for (const l of it.lines) for (const id of l.ids) {
          const { data: cur } = await adm.from("records").select("data").eq("coll", "travel").eq("id", id).maybeSingle();
          await adm.from("records").update({ data: { ...(cur?.data || {}), fcSent: { checkDate: pr.checkDate, run: pr.run, at: Date.now(), by: me.id, amt: Number(cur?.data?.pay) || 0, job: l.code } }, updated_at: new Date().toISOString(), updated_by: "fingercheck-send" }).eq("coll", "travel").eq("id", id);
        }
      }
    }
    const bad = res.filter((x) => !x.ok);
    if (bad.length) await notifyFc("🚗 Fingercheck: travel did not go in for " + bad.map((x) => x.name).join(", ") + ". Open Time cards to see why.",
      "🚗 Fingercheck: el viaje no entró para " + bad.map((x) => x.name).join(", ") + ". Abra Tarjetas de tiempo para ver por qué.", { tab: "hours" });
    return json({ sent: true, payroll, results: res });
  }

  // after the paycheck is processed: take the app's own Travel lines off the profiles again (only lines marked "EXAPP <week>")
  // and compare what Fingercheck paid with what the app counted. Preview unless send=true.
  async function trRemove(items: any[], numOf: Record<string, { fc: string; co: string }>, ref: string, writeOn: boolean) {
    const send = String(a.send) === "true";
    if (send && !writeOn) return json({ error: "Sending to Fingercheck is switched off", writeOn }, 403);
    const { data: paid } = await adm.from("records").select("data").eq("coll", "fcpay").eq("deleted", false).eq("data->>periodBegin", a.week);
    const paidBy: Record<string, number> = {}; for (const r of paid || []) paidBy[r.data.who] = Math.round(((paidBy[r.data.who] || 0) + Number(r.data.travel || 0)) * 100) / 100;
    const out: any[] = [];
    const pick: string[] = Array.isArray(a.who) ? a.who.map(String) : [];
    for (const it of items) {
      if (pick.length && !pick.includes(it.who)) continue;
      const mine = (it.profile || []).filter((x: any) => x.ref === ref); if (!mine.length && !it.sent.length) continue;
      const app = Math.round(it.sent.reduce((q: number, x: any) => q + (Number(x.amt) || 0), 0) * 100) / 100;
      const row: any = { who: it.who, name: it.name, lines: mine, appTravel: app, fcPaid: paid?.length ? (paidBy[it.who] ?? 0) : null, removed: [] as any[] };
      row.match = row.fcPaid == null ? null : Math.abs(row.fcPaid - app) < 0.01;
      if (send && mine.length) {
        if (row.fcPaid == null && a.force !== true) row.err = "the paycheck is not processed yet (bring in the paychecks first) — not removed";
        else for (const x of mine) {
          const r = await fcWrite(it.co, "DELETE", "v1/Employees/DeleteEmployeeDeductions", { EmployeeNumber: numOf[it.who].fc, EmployeeDeductionID: x.id, DeductionType: "TR", DeductionDescription: "Travel", Rate: 0, Amount: x.amt, StartDate: x.start + "T00:00:00", EndDate: x.end + "T00:00:00", PayeeReferenceNumber: ref, CatchUpAllowed: false });
          row.removed.push({ id: x.id, ok: r.ok, status: r.status });
        }
      }
      out.push(row);
    }
    const off = out.filter((r) => r.match === false);
    if (send && off.length) await notifyFc("🚗 Travel paid in Fingercheck is different from the app for " + off.map((r) => r.name + " ($" + r.fcPaid + " vs $" + r.appTravel + ")").join(", "),
      "🚗 El viaje pagado en Fingercheck es diferente de la app para " + off.map((r) => r.name + " ($" + r.fcPaid + " vs $" + r.appTravel + ")").join(", "), { tab: "hours" });
    return json({ remove: true, preview: !send, week: a.week, ref, people: out });
  }

  // ───────── push: hours fixed in the app → Fingercheck (preview unless send=true and the server switch is on) ─────────
  // ───────── redo: a man's whole day put into Fingercheck again exactly as the app has it (Baruch 12/2) ─────────
  // {redo:[{who, day}], send}. Every Fingercheck punch of that man on that day is taken out, then the app's punches go in one
  // after the other in time order, each punch-in at the time the app pays from. Then Fingercheck is read back and the day's
  // hours are compared with the app's; the app's punches are linked to the new Fingercheck punches and marked sent.
  async function redoDays() {
    const send = String(a.send) === "true";
    const list = (Array.isArray(a.redo) ? a.redo : []).map((x: any) => ({ who: String(x && x.who || ""), day: String(x && x.day || "") }))
      .filter((x: any) => x.who && /^\d{4}-\d{2}-\d{2}$/.test(x.day)).slice(0, 40);
    if (!list.length) return json({ error: "nothing to redo" }, 400);
    const { data: cfg } = await adm.from("server_config").select("v").eq("k", "fc_write").maybeSingle(); const writeOn = cfg?.v === "on";
    if (send && !writeOn) return json({ error: "Sending to Fingercheck is switched off", writeOn }, 403);
    const { data: rr } = await adm.from("records").select("id,data").eq("coll", "rates").eq("deleted", false);
    const numOf: Record<string, { fc: string; co: string }> = {};
    for (const r of rr || []) if (r.data?.fc) numOf[r.id] = { fc: String(r.data.fc), co: COS.includes(r.data.co) ? r.data.co : "inc" };
    const nameOf: Record<string, string> = {}; for (const e of emps || []) nameOf[e.id] = e.data?.name || e.id;
    const days = list.map((x: any) => x.day).sort(); const first = days[0], last = days[days.length - 1];
    if (Date.parse(last) - Date.parse(first) > 30 * 86400000) return json({ error: "one month at a time" }, 400);
    const lo = nyMidnight(first), hi = nyMidnight(dayAfter(last));
    const { data: prow } = await adm.from("records").select("id,data").eq("coll", "punches").eq("deleted", false).gte("data->>in", String(lo)).lt("data->>in", String(hi));
    const want = new Set(list.map((x: any) => x.who + "|" + x.day));
    const P = (prow || []).map((r: any) => ({ ...(r.data || {}), id: r.id, in: Number(r.data?.in), out: r.data?.out ? Number(r.data.out) : null }))
      .filter((p: any) => want.has(p.who + "|" + dkey(p.in)));
    await loadBooked(P);
    const cos = [...new Set(list.map((x: any) => (numOf[x.who] || { co: "inc" }).co))] as string[];
    const from = dkey(Date.parse(first + "T12:00:00Z") - 30 * 86400000);
    const rows: Record<string, any[]> = {};
    for (const c of cos) { if (!has(c)) return json({ error: "Fingercheck keys are not saved for " + CO_NAME[c] }, 400);
      const r = await fc(c, `v1/Reports/GetAllTimeCardsForDateRange?startDate=${from}&endDate=${dayAfter(last)}`);
      if (r.status !== 200) return json({ error: "Fingercheck time cards answered " + r.status }, 502); rows[c] = asList(r.body); }
    const at = (t: string) => { const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(t || ""); return m ? nyAt(m[1], +m[2], +m[3]) : null; };
    const { data: srows } = await adm.from("records").select("id,data").eq("coll", "sites").eq("deleted", false);
    const skey = (t: string) => { const w = String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter((x) => !["n", "s", "e", "w", "north", "south", "east", "west"].includes(x)); return w.length >= 2 && /^\d+$/.test(w[0]) ? w[0] + " " + w[1] : ""; };
    const sites: Record<string, string[]> = {}; const alias: Record<string, string> = {}; const sname: Record<string, string> = {};
    for (const s of srows || []) { sname[s.id] = s.data?.name || ""; const k = skey(s.data?.name || ""); if (k) (sites[k] ||= []).push(s.id);
      for (const al of (Array.isArray(s.data?.fcAlias) ? s.data.fcAlias : [])) alias[String(al)] = s.id; }
    addOldNameKeys(sites, srows || [], skey);
    const exact = exactNameMap(srows || []);
    const siteOfDesc = (jd: string) => { const c0 = String(jd || "").replace(/['"\\<>`]/g, "").trim(); if (alias[c0]) return alias[c0]; const k = skey(c0); const c = k ? sites[k] : null; if (c && c.length === 1) return c[0]; return !c && exact[exq(c0)] ? exact[exq(c0)] : null; };
    const codeOfSite: Record<string, string> = {};
    // a job's own Fingercheck code (data.fcCode, same in both companies) wins over a code guessed from old time cards
    for (const s of srows || []) if (s.data?.fcCode) codeOfSite[s.id] = String(s.data.fcCode);
    for (const c of cos) for (const x of rows[c]) if (x.JobPunch) { const sid = siteOfDesc(x.JobDescriptionPunch || ""); if (sid && !codeOfSite[sid]) codeOfSite[sid] = String(x.JobPunch); }
    for (const p of P) if (p.site && p.fcJobCode && !codeOfSite[p.site]) codeOfSite[p.site] = String(p.fcJobCode);
    const newJobs = await ensureJobs(srows || [], P, codeOfSite, send && writeOn);
    const nyIso = (ms: number) => { const f = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms));
      const g = (k: string) => (f.find((x) => x.type === k) || { value: "00" }).value; const hh = g("hour") === "24" ? "00" : g("hour");
      const local = Date.UTC(+g("year"), +g("month") - 1, +g("day"), +hh, +g("minute"), +g("second")); const off = Math.round((local - ms) / 60000);
      const sg = off < 0 ? "-" : "+"; const ao = Math.abs(off); return `${g("year")}-${g("month")}-${g("day")}T${hh}:${g("minute")}:00${sg}${String(Math.floor(ao / 60)).padStart(2, "0")}:${String(ao % 60).padStart(2, "0")}`; };
    const items: any[] = [];
    for (const x of list) {
      const n = numOf[x.who]; const it: any = { who: x.who, name: nameOf[x.who] || x.who, day: x.day, ops: [] as any[], problem: null as string | null, after: [] as any[] };
      items.push(it); if (!n) { it.problem = "no Fingercheck number for this person"; continue; } it.co = n.co;
      const base = (type: number, t: number, job: string | null, pid: string | null) => ({ EmployeeNumber: n.fc, PunchType: type, TimePunch: nyIso(t), Job: job, PunchID: pid, Note: "Fixed in Electrix app" });
      const mineFc = (rows[n.co] || []).filter((r: any) => String(r.EmployeeNumber) === n.fc && at(r.TimeIn) != null && dkey(at(r.TimeIn)!) === x.day);
      const mineApp = P.filter((p: any) => p.who === x.who && dkey(p.in) === x.day && payCounts(p) && p.out).sort((p: any, q: any) => p.in - q.in);
      if (mineApp.some((p: any) => !p.out)) { it.problem = "a punch of this day has no punch-out in the app"; continue; }
      it.before = mineFc.map((r: any) => ({ in: at(r.TimeIn), out: at(r.TimeOut), job: r.JobDescriptionPunch || null }));
      it.after = mineApp.map((p: any) => ({ id: p.id, in: payIn(p), out: p.out, job: sname[p.site] || null }));
      for (const r of mineFc) { const j = r.JobPunch ? String(r.JobPunch) : null;
        if (r.OutPunchID && at(r.TimeOut) != null) it.ops.push({ kind: "delete", what: "out", body: base(1, at(r.TimeOut)!, j, String(r.OutPunchID)) });
        if (r.InPunchID) it.ops.push({ kind: "delete", what: "in", body: base(0, at(r.TimeIn)!, j, String(r.InPunchID)) }); }
      // Baruch 12/2: a punch that starts the same minute the one before ends, where either one has no Fingercheck job, is dropped
      // by Fingercheck — so such back-to-back pieces go in as ONE punch from the first start to the last end (same hours; the job
      // split stays in the app). Back-to-back pieces that both have a job go in separately (Fingercheck keeps a job change).
      const segs: { s: number; e: number; job: string | null; ids: string[] }[] = [];
      for (const p of mineApp) { const job = p.site ? (codeOfSite[p.site] || null) : null; const pin = payIn(p); const L0 = segs[segs.length - 1];
        if (L0 && Math.abs(pin - L0.e) < 60000 && (!job || !L0.job)) { L0.e = Math.max(L0.e, p.out); L0.job = L0.job === job ? job : null; L0.ids.push(p.id); }
        else segs.push({ s: pin, e: p.out, job, ids: [p.id] }); }
      it.segs = segs.map((g) => ({ in: g.s, out: g.e, job: g.job, n: g.ids.length }));
      for (const g of segs) { it.ops.push({ kind: "add", what: "in", body: base(0, g.s, g.job, null) });
        it.ops.push({ kind: "add", what: "out", body: dkey(g.e) !== dkey(g.s) ? { ...base(1, g.e, g.job, null), ISExplicit: true } : base(1, g.e, g.job, null) }); }
      it.appHours = Math.round(it.after.reduce((q: number, y: any) => q + Math.max(0, y.out - y.in) / 3600000, 0) * 100) / 100;
      it.fcHoursBefore = Math.round(mineFc.reduce((q: number, r: any) => q + Number(r.Hours || 0), 0) * 100) / 100;
    }
    if (!send) return json({ preview: true, writeOn, newJobs, items: items.map((x) => ({ ...x, ops: x.ops.map((o: any) => ({ kind: o.kind, what: o.what, time: o.body.TimePunch, job: o.body.Job })) })) });
    const res: any[] = [];
    for (const it of items) { let err: string | null = it.problem; let n0 = 0;
      if (!err) for (const o of it.ops) {
        const path = o.kind === "add" ? "v1/Punch/AddPunch" : o.kind === "edit" ? "v1/Punch/EditPunch" : "v1/Punch/DeletePunch";
        const r = await fcWrite(it.co, o.kind === "delete" ? "DELETE" : "POST", path, o.body); n0++;
        if (!r.ok) { err = "step " + n0 + " (" + o.kind + " " + o.what + ") — Fingercheck answered " + r.status + (typeof r.body === "string" ? ": " + r.body.slice(0, 120) : ""); break; } }
      res.push({ who: it.who, name: it.name, day: it.day, ok: !err, err, appHours: it.appHours }); }
    // read Fingercheck back: the day's hours must equal the app's, with no open punch-in
    for (const c of cos) {
      let L: any[] = [];
      for (let t = 0; t < 3; t++) { await new Promise((z) => setTimeout(z, t ? 5000 : 3000));
        const r = await fc(c, `v1/Reports/GetAllTimeCardsForDateRange?startDate=${first}&endDate=${dayAfter(last)}`); if (r.status === 200) { L = asList(r.body);
          const allOk = items.filter((i) => i.co === c && !i.problem).every((it) => { const n = numOf[it.who]; const got = L.filter((x: any) => String(x.EmployeeNumber) === n.fc && at(x.TimeIn) != null && dkey(at(x.TimeIn)!) === it.day);
            return !got.some((x: any) => !x.TimeOut) && Math.abs(got.reduce((q: number, x: any) => q + Number(x.Hours || 0), 0) - it.appHours) <= 0.02; });
          if (allOk) break; } }
      for (const it of items.filter((i) => i.co === c)) { const r0 = res.find((r) => r.who === it.who && r.day === it.day); const n = numOf[it.who]; if (!r0 || !n) continue;
        const got = L.filter((x: any) => String(x.EmployeeNumber) === n.fc && at(x.TimeIn) != null && dkey(at(x.TimeIn)!) === it.day);
        const fcH = Math.round(got.reduce((q: number, x: any) => q + Number(x.Hours || 0), 0) * 100) / 100; const open = got.filter((x: any) => !x.TimeOut).length;
        r0.fcHours = fcH; r0.open = open;
        if (open || Math.abs(fcH - it.appHours) > 0.02) { r0.ok = false; r0.err = (r0.err ? r0.err + " · " : "") + "Fingercheck " + fcH.toFixed(2) + " h, the app " + it.appHours.toFixed(2) + " h" + (open ? ", " + open + " punch-in with no punch-out" : ""); }
        // link each app punch to its new Fingercheck punch (so the hourly import never brings a second copy) and mark it
        for (const y of it.after) { const m = got.find((x: any) => Math.abs((at(x.TimeIn) || 0) - y.in) < 60000) || (got.find((x: any) => (at(x.TimeIn) || 0) <= y.in + 60000 && (at(x.TimeOut) || 0) >= y.out - 60000) ? { merged: true } as any : null);
          const { data: cur } = await adm.from("records").select("data").eq("coll", "punches").eq("id", y.id).maybeSingle(); if (!cur) continue;
          const fcSync = r0.ok ? { state: "sent", at: Date.now(), by: me.id, redo: true } : { state: "problem", at: Date.now(), by: me.id, err: r0.err };
          await adm.from("records").update({ data: { ...(cur.data || {}), ...(m && !m.merged ? { fcInId: m.InPunchID || undefined, fcOutId: m.OutPunchID || undefined, fcNum: n.fc, fcCo: c } : {}), ...(m && m.merged ? { fcMerged: true, fcNum: n.fc, fcCo: c } : {}), fcSync },
            updated_at: new Date().toISOString(), updated_by: "fingercheck-send" }).eq("coll", "punches").eq("id", y.id); }
        // punches of that day the app does not pay (taken out / refused) have nothing in Fingercheck now — they count as sent
        if (r0.ok) for (const p of P.filter((p: any) => p.who === it.who && dkey(p.in) === it.day && !payCounts(p) && p.fcSync && p.fcSync.state !== "sent")) {
          const { data: cur } = await adm.from("records").select("data").eq("coll", "punches").eq("id", p.id).maybeSingle(); if (!cur) continue;
          await adm.from("records").update({ data: { ...(cur.data || {}), fcSync: { state: "sent", at: Date.now(), by: me.id, redo: true, note: "not paid in the app — nothing in Fingercheck" } },
            updated_at: new Date().toISOString(), updated_by: "fingercheck-send" }).eq("coll", "punches").eq("id", p.id); } }
    }
    return json({ sent: true, newJobs, results: res });
  }
  async function push() {
    const send = String(a.send) === "true";
    const ids: string[] = Array.isArray(a.ids) ? a.ids.slice(0, 150).map(String) : [];
    if (!ids.length) return json({ error: "nothing to send" }, 400);
    const { data: cfg } = await adm.from("server_config").select("v").eq("k", "fc_write").maybeSingle();
    const writeOn = cfg?.v === "on";
    if (send && !writeOn) return json({ error: "Sending to Fingercheck is switched off", writeOn }, 403);
    const { data: prow } = await adm.from("records").select("id,data").eq("coll", "punches").in("id", ids);
    const { data: rr } = await adm.from("records").select("id,data").eq("coll", "rates").eq("deleted", false);
    const numOf: Record<string, { fc: string; co: string }> = {};
    for (const r of rr || []) if (r.data?.fc) numOf[r.id] = { fc: String(r.data.fc), co: COS.includes(r.data.co) ? r.data.co : "inc" };
    const nameOf: Record<string, string> = {}; for (const e of emps || []) nameOf[e.id] = e.data?.name || e.id;
    const P = (prow || []).map((r: any) => ({ ...(r.data || {}), id: r.id }));
    // Baruch 12/2: one man's punches go in time order — a punch that starts the minute the one before ends went in backwards
    // (Fingercheck pairs punches in the order they arrive)
    P.sort((x: any, y: any) => String(x.who).localeCompare(String(y.who)) || (Number(x.in) - Number(y.in)));
    await loadBooked(P);
    for (const p of P) if (!numOf[p.who] && p.fcNum) numOf[p.who] = { fc: String(p.fcNum), co: COS.includes(p.fcCo) ? p.fcCo : "inc" };
    // fresh Fingercheck time cards for the days involved (and the 30 days before, to know each job's Fingercheck code)
    const days = P.flatMap((p: any) => [p.in, p.edits && p.edits[0] && p.edits[0].from && p.edits[0].from.in].filter(Boolean)).map((t: number) => dkey(t)).sort();
    if (!days.length) return json({ error: "nothing to send" }, 400);
    const last = days[days.length - 1], first = days[0];
    if (Date.parse(last) - Date.parse(first) > 30 * 86400000) return json({ error: "send one month at a time" }, 400);
    const from = dkey(Math.min(Date.parse(first + "T12:00:00Z"), Date.parse(last + "T12:00:00Z") - 30 * 86400000));
    const cos = [...new Set(P.map((p: any) => (numOf[p.who] || { co: "inc" }).co))];
    const rows: Record<string, any[]> = {};
    for (const c of cos) { if (!has(c)) return json({ error: "Fingercheck keys are not saved for " + CO_NAME[c] }, 400);
      const r = await fc(c, `v1/Reports/GetAllTimeCardsForDateRange?startDate=${from}&endDate=${dayAfter(last)}`);
      if (r.status !== 200) return json({ error: "Fingercheck time cards answered " + r.status }, 502); rows[c] = asList(r.body); }
    const at = (t: string) => { const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(t || ""); return m ? nyAt(m[1], +m[2], +m[3]) : null; };
    const { data: srows } = await adm.from("records").select("id,data").eq("coll", "sites").eq("deleted", false);
    const skey = (t: string) => { const w = String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter((x) => !["n", "s", "e", "w", "north", "south", "east", "west"].includes(x)); return w.length >= 2 && /^\d+$/.test(w[0]) ? w[0] + " " + w[1] : ""; };
    const sites: Record<string, string[]> = {}; const alias: Record<string, string> = {}; const sname: Record<string, string> = {};
    for (const s of srows || []) { sname[s.id] = s.data?.name || ""; const k = skey(s.data?.name || ""); if (k) (sites[k] ||= []).push(s.id);
      for (const al of (Array.isArray(s.data?.fcAlias) ? s.data.fcAlias : [])) alias[String(al)] = s.id; }
    addOldNameKeys(sites, srows || [], skey);
    const exact = exactNameMap(srows || []);
    const siteOfDesc = (jd: string) => { const c0 = String(jd || "").replace(/['"\\<>`]/g, "").trim(); if (alias[c0]) return alias[c0]; const k = skey(c0); const c = k ? sites[k] : null; if (c && c.length === 1) return c[0]; return !c && exact[exq(c0)] ? exact[exq(c0)] : null; };
    const byIn: Record<string, any> = {}; const codeOfSite: Record<string, string> = {};
    for (const s of srows || []) if (s.data?.fcCode) codeOfSite[s.id] = String(s.data.fcCode);
    for (const c of cos) for (const x of rows[c]) { if (x.InPunchID) byIn[String(x.InPunchID)] = { ...x, _co: c };
      if (x.JobPunch) { const sid = siteOfDesc(x.JobDescriptionPunch || ""); if (sid && !codeOfSite[sid]) codeOfSite[sid] = String(x.JobPunch); } }
    for (const p of P) if (p.site && p.fcJobCode && !codeOfSite[p.site]) codeOfSite[p.site] = String(p.fcJobCode);
    const newJobs = await ensureJobs(srows || [], P, codeOfSite, send && writeOn);
    const nyIso = (ms: number) => { const f = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms));
      const g = (k: string) => (f.find((x) => x.type === k) || { value: "00" }).value; const hh = g("hour") === "24" ? "00" : g("hour");
      const local = Date.UTC(+g("year"), +g("month") - 1, +g("day"), +hh, +g("minute"), +g("second")); const off = Math.round((local - ms) / 60000);
      const sg = off < 0 ? "-" : "+"; const ao = Math.abs(off); return `${g("year")}-${g("month")}-${g("day")}T${hh}:${g("minute")}:00${sg}${String(Math.floor(ao / 60)).padStart(2, "0")}:${String(ao % 60).padStart(2, "0")}`; };
    const items: any[] = [];
    for (const p of P) {
      const it: any = { id: p.id, who: p.who, name: nameOf[p.who] || p.who, day: dkey(p.in), ops: [] as any[], problem: null as string | null };
      const pin = p.voided ? p.in : payIn(p);
      items.push(it);
      if (p.fcSync && (p.fcSync.state === "problem" || p.fcSync.state === "error") && p.fcSync.err) it.lastErr = String(p.fcSync.err).slice(0, 300);
      const n = numOf[p.who]; if (!n) { it.problem = "no Fingercheck number for this person"; continue; }
      it.co = n.co; const base = (type: number, t: number, job: string | null, pid: string | null) => ({ EmployeeNumber: n.fc, PunchType: type, TimePunch: nyIso(t), Job: job, PunchID: pid, Note: "Fixed in Electrix app" });
      const fcIn = p.src === "fingercheck" ? (p.fcInId || String(p.id).replace(/^fc_/, "")) : (p.fcInId || null);
      let row = fcIn ? byIn[fcIn] : null; let adopt = false;
      if (!fcIn && !p.voided) { const L2 = (rows[n.co] || []).filter((x: any) => String(x.EmployeeNumber) === n.fc && !x.TimeOut && x.InPunchID && Math.abs((at(x.TimeIn) || 0) - p.in) <= 1200000);
        if (L2.length === 1) { row = L2[0]; adopt = true; it.adopt = true; it.note = "Fingercheck already has this punch-in with no punch-out — only the punch-out is sent"; } }
      const job = p.site ? (codeOfSite[p.site] || null) : null;
      it.before = row ? { in: at(row.TimeIn), out: at(row.TimeOut), job: row.JobDescriptionPunch || null } : null;
      it.after = p.voided ? null : { in: pin, out: p.out || null, job: sname[p.site] || null };
      if (fcIn && !row) { if (p.voided) { it.done = "already gone in Fingercheck"; continue; } it.problem = "this punch is not in Fingercheck anymore — it was changed or removed there"; continue; }
      if (row && row.EmployeeNumber != null && String(row.EmployeeNumber) !== n.fc) { it.problem = "the person was changed — fix this one in Fingercheck"; continue; }
      if (row && !adopt) { const orig = p.edits && p.edits[0] && p.edits[0].from; const fin = at(row.TimeIn), fout = at(row.TimeOut);
        const same = (x: number | null, y: number | null) => (x == null && y == null) || (x != null && y != null && Math.abs(x - y) < 60000);
        if (orig && !(same(fin, orig.in) && same(fout, orig.out ?? null)) && !(same(fin, p.in) && same(fout, p.out || null)) && !(same(fin, pin) && same(fout, p.out || null)))
          { it.problem = "it was also changed in Fingercheck meanwhile — fix this one in Fingercheck"; continue; } }
      if (p.site && !job && !p.voided && !adopt) it.note = "this job has no Fingercheck job code yet — sent without a job";
      // Baruch 11/10: before sending, look for OTHER Fingercheck punches of this person inside these hours (or a stray
      // punch-in right at the punch-out, which is how Fingercheck files a bad overnight punch-out) — stop and say so
      if (!p.voided) { const lo = pin, hi = p.out || pin; const mine = new Set(P.map((q: any) => String(q.fcInId || (q.src === "fingercheck" ? String(q.id).replace(/^fc_/, "") : ""))).filter(Boolean));
        const clash = (rows[n.co] || []).find((x: any) => { if (String(x.EmployeeNumber) !== n.fc || (row && x.InPunchID === row.InPunchID) || mine.has(String(x.InPunchID))) return false;
          const xi = at(x.TimeIn), xo = at(x.TimeOut); if (xi == null) return false;
          if (xo == null) return (xi > lo + 60000 && xi < hi - 60000) || (p.out != null && Math.abs(xi - p.out) <= 1200000) || Math.abs(xi - p.in) <= 1200000;
          return Math.min(xo, hi) - Math.max(xi, lo) > 60000; });
        if (clash) { const hm = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(ms));
          it.problem = "Fingercheck has another punch for this person at " + hm(at(clash.TimeIn)!) + (clash.TimeOut ? "–" + hm(at(clash.TimeOut)!) : " (no punch-out)") + " — remove or fix that one in Fingercheck first";
          it.clash = { in: at(clash.TimeIn), out: at(clash.TimeOut) }; continue; } }
      const overnightOut = !!p.out && dkey(p.out) !== dkey(p.in);
      if (p.voided && !row) { it.done = "not in Fingercheck — nothing to take out"; continue; }
      if (p.voided) { if (row) { it.ops.push({ kind: "delete", what: "in", body: base(0, at(row.TimeIn)!, row.JobPunch || null, String(row.InPunchID)) });
          if (row.OutPunchID) it.ops.push({ kind: "delete", what: "out", body: base(1, at(row.TimeOut)!, row.JobPunch || null, String(row.OutPunchID)) }); }
        continue; }
      if (!row) { it.ops.push({ kind: "add", what: "in", body: base(0, pin, job, null) }); if (p.out) it.ops.push({ kind: "add", what: "out", body: dkey(p.out) !== dkey(p.in) ? { ...base(1, p.out, job, null), ISExplicit: true } : base(1, p.out, job, null) }); continue; }
      const jobNow = job || (row.JobPunch ? String(row.JobPunch) : null); const jobChanged = !!job && String(row.JobPunch || "") !== job;
      const fin = at(row.TimeIn), fout = at(row.TimeOut);
      // (an adopted open punch keeps Fingercheck's own punch-in unless it is more than 5 minutes off)
      if (jobChanged || fin == null || Math.abs(fin - pin) >= (adopt ? 300000 : 60000)) it.ops.push({ kind: "edit", what: "in", body: base(0, pin, jobNow, String(row.InPunchID)) });
      if (p.out) { if (row.OutPunchID) { if (jobChanged || fout == null || Math.abs(fout - p.out) >= 60000) {
            // an edit never moves a punch to another day in Fingercheck, so an after-midnight punch-out is taken out and put in fresh
            if (overnightOut || (fout != null && dkey(fout) !== dkey(p.out))) { it.ops.push({ kind: "delete", what: "out", body: base(1, fout ?? p.out, row.JobPunch ? String(row.JobPunch) : null, String(row.OutPunchID)) });
              it.ops.push({ kind: "add", what: "out", body: { ...base(1, p.out, jobNow, null), ISExplicit: true } }); }
            else it.ops.push({ kind: "edit", what: "out", body: base(1, p.out, jobNow, String(row.OutPunchID)) }); } }
        else it.ops.push({ kind: "add", what: "out", body: overnightOut ? { ...base(1, p.out, jobNow, null), ISExplicit: true } : base(1, p.out, jobNow, null) }); }
      else if (row.OutPunchID) { it.problem = "a punch-out can't be taken away here — fix this one in Fingercheck"; it.ops = []; continue; }
      if (!it.ops.length) it.done = "already the same in Fingercheck";
    }
    for (const it of items) { const p = P.find((x: any) => x.id === it.id); if (p && p.out && !p.voided && dkey(p.out) !== dkey(p.in) && !it.problem)
      it.note = (it.note ? it.note + " · " : "") + "ends after midnight — it goes on " + dkey(p.in) + " in Fingercheck"; }
    if (!send) return json({ preview: true, writeOn, newJobs, items: items.map((x) => ({ ...x, ops: x.ops.map((o: any) => ({ kind: o.kind, what: o.what, time: o.body.TimePunch, job: o.body.Job })) })) });
    // send, one punch at a time; stop that punch at its first refusal
    const nowIso = new Date().toISOString(); const res: any[] = [];
    for (const it of items) {
      const p = P.find((x: any) => x.id === it.id); let err: string | null = it.problem; const done: any[] = [];
      if (!err) for (const o of it.ops) {
        const path = o.kind === "add" ? "v1/Punch/AddPunch" : o.kind === "edit" ? "v1/Punch/EditPunch" : "v1/Punch/DeletePunch";
        const r = await fcWrite(it.co, o.kind === "delete" ? "DELETE" : "POST", path, o.body);
        done.push({ kind: o.kind, what: o.what, status: r.status, ok: r.ok }); if (!r.ok) { err = "Fingercheck answered " + r.status + (typeof r.body === "string" ? ": " + r.body.slice(0, 120) : ""); break; }
      }
      const fcSync = err ? { state: it.problem ? "problem" : "error", at: Date.now(), by: me.id, err, done } : { state: "sent", at: Date.now(), by: me.id, done };
      await adm.from("records").update({ data: { ...p, id: undefined, fcSync }, updated_at: nowIso, updated_by: "fingercheck-send" }).eq("coll", "punches").eq("id", it.id);
      res.push({ id: it.id, name: it.name, day: it.day, ok: !err, err, done });
    }
    // added punches: find their new Fingercheck ids so a later import doesn't bring a second copy
    const added = items.filter((it) => res.find((r) => r.id === it.id && r.ok) && (it.adopt || it.ops.some((o: any) => o.kind === "add" && o.what === "in")));
    if (added.length) for (const c of [...new Set(added.map((x) => x.co))]) {
      const ds = added.filter((x) => x.co === c).map((x) => x.day).sort();
      const r = await fc(c, `v1/Reports/GetAllTimeCardsForDateRange?startDate=${ds[0]}&endDate=${dayAfter(ds[ds.length - 1])}`); const L = asList(r.body);
      for (const it of added.filter((x) => x.co === c)) { const p = P.find((x: any) => x.id === it.id); const n = numOf[p.who];
        const m = L.find((x: any) => String(x.EmployeeNumber) === n.fc && Math.abs((at(x.TimeIn) || 0) - payIn(p)) < (it.adopt ? 1200000 : 60000));
        if (m) { const { data: cur } = await adm.from("records").select("data").eq("coll", "punches").eq("id", it.id).maybeSingle();
          const keepIn = it.adopt && at(m.TimeIn) ? { in: at(m.TimeIn) } : {};
          await adm.from("records").update({ data: { ...(cur?.data || {}), ...keepIn, fcInId: m.InPunchID || undefined, fcOutId: m.OutPunchID || undefined, fcNum: n.fc, fcCo: c }, updated_at: new Date().toISOString(), updated_by: "fingercheck-send" }).eq("coll", "punches").eq("id", it.id); } }
    }
    // Baruch 11/10: read Fingercheck back and compare every sent punch with the app — day, times and hours.
    // Anything that doesn't match is marked as a problem on that punch and Baruch + Payroll get a notice.
    const bad: any[] = [];
    const sentOk = items.filter((it) => res.find((r) => r.id === it.id && r.ok) && it.ops.length);
    if (sentOk.length) for (const c of [...new Set(sentOk.map((x) => x.co))]) {
      const mine = sentOk.filter((x) => x.co === c); const ds = mine.map((x) => x.day).sort();
      let tries = 0, left = mine;
      while (left.length && tries < 3) {
        await new Promise((z) => setTimeout(z, tries ? 5000 : 2500)); tries++;   // Fingercheck's report takes a few seconds to show new punches
        const r = await fc(c, `v1/Reports/GetAllTimeCardsForDateRange?startDate=${ds[0]}&endDate=${dayAfter(ds[ds.length - 1])}`); if (r.status !== 200) break;
        const L = asList(r.body); const next: any[] = [];
        for (const it of left) { const p = P.find((x: any) => x.id === it.id); const n = numOf[p.who];
          const { data: cur } = await adm.from("records").select("data").eq("coll", "punches").eq("id", it.id).maybeSingle(); const q = { ...p, ...(cur?.data || {}) };
          const qi = q.voided ? q.in : payIn(q);
          const m = L.filter((x: any) => String(x.EmployeeNumber) === n.fc && Math.abs((at(x.TimeIn) || 0) - qi) < 60000);
          let why: string | null = null;
          if (q.voided) { if (m.length) why = "it is still in Fingercheck"; }
          else if (!m.length) why = "Fingercheck doesn't show this punch-in";
          else { const x = m[0]; const fout = at(x.TimeOut); const wd = String(x.DateWorked || "").slice(0, 10);
            if (wd && wd !== dkey(qi)) why = "Fingercheck put it on " + wd + " instead of " + dkey(q.in);
            else if (q.out && (fout == null || Math.abs(fout - q.out) >= 60000)) why = "the punch-out in Fingercheck is " + (fout ? String(x.TimeOut).slice(0, 16).replace("T", " ") : "missing");
            else if (!q.out && fout != null) why = "Fingercheck has a punch-out the app doesn't";
            else if (q.out && Math.abs(Number(x.Hours || 0) - (q.out - qi) / 3600000) > 0.05) why = "Fingercheck counts " + Number(x.Hours || 0).toFixed(2) + " h, the app " + ((q.out - qi) / 3600000).toFixed(2) + " h";
            if (!why && m.length > 1) why = "Fingercheck has this punch twice"; }
          if (why) next.push({ it, why }); }
        left = next.map((z) => z.it); if (!left.length || tries >= 3) for (const z of next) bad.push(z);
      }
    }
    for (const z of bad) { const r0 = res.find((r) => r.id === z.it.id); if (r0) { r0.ok = false; r0.err = "checked after sending: " + z.why; }
      const { data: cur } = await adm.from("records").select("data").eq("coll", "punches").eq("id", z.it.id).maybeSingle();
      await adm.from("records").update({ data: { ...(cur?.data || {}), fcSync: { state: "problem", at: Date.now(), by: me.id, err: "checked after sending: " + z.why + " — fix this one in Fingercheck" } }, updated_at: new Date().toISOString(), updated_by: "fingercheck-send" }).eq("coll", "punches").eq("id", z.it.id); }
    const failed = res.filter((r) => !r.ok);
    if (failed.length) { const ls = failed.slice(0, 6).map((r) => r.name + " " + String(r.day).slice(5)).join(", ") + (failed.length > 6 ? " +" + (failed.length - 6) : "");
      await notifyFc("🕒 Fingercheck: " + failed.length + " punch" + (failed.length > 1 ? "es" : "") + " did not go in right — " + ls + ". Open Time cards to see why.",
        "🕒 Fingercheck: " + failed.length + " marcaje" + (failed.length > 1 ? "s" : "") + " no entró bien — " + ls + ". Abra Tarjetas de tiempo para ver por qué.", { tab: "hours" }); }
    return json({ sent: true, newJobs, checked: sentOk.length, results: res });
  }
};
Deno.serve(handle);
