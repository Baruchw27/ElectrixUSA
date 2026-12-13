// Edge Function "quotes" (Purchasing, Baruch 12/13: "the AI should catch up everything").
// Reads EVERY paper attached to one material request (the PDFs / pictures Menachem already attaches) in one go and returns, per paper:
// what it is (quote / invoice / order confirmation / other), the supplier, its number, date and total, and its price for each line of the request
// (plus lines that are on the paper but not on the request). With write:true the readings are saved as purchasing quotes (coll 'pq', one per paper),
// so the request page shows the comparison by itself. Nothing else is written; QuickBooks data is never touched.
// Who may call: the server (x-push-secret) or a signed-in owner / Shia / Menachem. Key: ANTHROPIC_API_KEY secret or server_config 'anthropic_key'.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-push-secret" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const SYS = `You read supplier papers for an electrical contractor's purchasing. You get the lines of ONE material request and several attached papers (PDF or picture). The papers are usually price quotes from different supply houses for that request; some may be invoices, order confirmations, or something else (a stock list, a plan).
Answer with ONE JSON object and nothing else:
{"papers":[{"n":<paper number as given>,"kind":"quote"|"invoice"|"order"|"other","supplier":"<company that issued it, short name>","number":"<its quote/invoice number or empty>","date":"<YYYY-MM-DD or empty>","total":<grand total as a number or null>,"fee":<delivery/freight charge, 0 if none>,"tax":<sales tax amount, 0 if none>,
 "lines":[{"k":"<id of the request line this matches, or null if it is not on the request>","name":"<the item as the paper names it, short>","qty":<quantity on the paper>,"unit":<price for ONE unit as a number or null>,"total":<line total or null>,"stock":<false only if the paper says not in stock / backorder / special order, else true>}]}]}
Rules: list EVERY priced line of every paper. Match a paper line to a request line by meaning, size and rating (names differ: part numbers, abbreviations, misspellings such as "nipel" = nipple, "busing" = bushing, "roed" = rod); use each request id at most once per paper; when unsure use k null. unit is the price for one piece/foot as the paper prices it (if the paper prices per 100 or per 1000, convert to one). Never invent a price. Papers that are the same document twice: read both, the caller will notice.`;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let server = false; const ps = req.headers.get("x-push-secret") || "";
  if (ps) { const { data: sc } = await adm.from("server_config").select("v").eq("k", "secret").maybeSingle(); server = !!sc?.v && sc.v.length >= 16 && sc.v === ps; }
  let who = "ai";
  if (!server) {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: u } = await sb.auth.getUser(); const uid = u?.user?.id;
    if (!uid) return json({ error: "not allowed" }, 401);
    const { data: es } = await adm.from("records").select("id,data").eq("coll", "emps").eq("deleted", false).eq("data->>authUid", uid).limit(1);
    const e = es?.[0]; if (!e || !(e.data?.role === "owner" || e.id === "o1" || e.id === "o2")) return json({ error: "not allowed" }, 401);
    who = e.id;
  }
  let key = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
  if (!key) { const { data } = await adm.from("server_config").select("v").eq("k", "anthropic_key").maybeSingle(); key = data?.v ?? ""; }
  if (!key) return json({ error: "AI is not switched on yet" }, 503);
  let b: any; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  // the request: from the database (req) or, for the server only, given directly (lines + files)
  let lines: any[] = [], files: any[] = [], rid = typeof b?.req === "string" ? b.req : "", site = "";
  if (rid) {
    const { data: r } = await adm.from("records").select("data").eq("coll", "mats").eq("id", rid).maybeSingle();
    if (!r?.data) return json({ error: "request not found" }, 404);
    const m = r.data; site = m.site ?? "";
    for (const k of Object.keys(m)) { const l = m[k]; if (k.startsWith("li_") && l && typeof l === "object" && !l.gone) lines.push({ k, t: String(l.t ?? ""), q: l.q ?? 1, u: l.u ?? "", ord: l.ord ?? 0 }); }
    lines.sort((a, c) => a.ord - c.ord);
    files = (Array.isArray(m.pdfs) ? m.pdfs : []).map((p: any) => ({ id: p.id, u: p.u, name: p.name })).concat((Array.isArray(m.photos) ? m.photos : []).filter((p: any) => p && (p.u || typeof p === "string")).map((p: any, i: number) => ({ id: p.id ?? "ph" + i, u: p.u ?? p, name: p.name ?? "photo " + (i + 1) })));
  } else if (server && Array.isArray(b?.files)) { lines = Array.isArray(b.lines) ? b.lines : []; files = b.files; }
  else return json({ error: "bad request" }, 400);
  if (Array.isArray(b?.only)) files = files.filter((f) => b.only.includes(f.id));
  files = files.filter((f) => typeof f?.u === "string" && /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//.test(f.u)).slice(0, 6);
  if (!files.length) return json({ papers: [], note: "no papers on this request" });
  const content: any[] = [{ type: "text", text: "Request lines (id | qty | item):\n" + (lines.length ? lines.map((l) => `${l.k} | ${l.q} ${l.u} | ${l.t}`).join("\n") : "(the request has no typed lines — list the papers' lines with k null)") }];
  const got: any[] = []; let bytes = 0;
  for (let i = 0; i < files.length; i++) {
    try {
      // the files bucket is not open to the public: read with the server's own key (bucket/path are taken from the saved address)
      const mm = files[i].u.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/); let buf: Uint8Array | null = null, ct = "";
      if (mm) { const { data: blob } = await adm.storage.from(mm[1]).download(decodeURIComponent(mm[2].split("?")[0])); if (blob) { buf = new Uint8Array(await blob.arrayBuffer()); ct = blob.type || ""; } }
      if (!buf) { const r = await fetch(files[i].u); if (r.ok) { buf = new Uint8Array(await r.arrayBuffer()); ct = r.headers.get("content-type") || ""; } }
      if (!buf) { got.push({ n: i + 1, err: "could not open" }); continue; }
      bytes += buf.length;
      if (buf.length > 4_500_000 || bytes > 12_000_000) { got.push({ n: i + 1, err: "too big" }); continue; }
      let s = ""; for (let j = 0; j < buf.length; j += 0x8000) s += String.fromCharCode(...buf.subarray(j, j + 0x8000)); const data = btoa(s);
      ct = ct.split(";")[0]; const pdf = ct === "application/pdf" || /\.pdf$/i.test(files[i].u);
      content.push({ type: "text", text: `Paper ${i + 1} (file name: ${String(files[i].name ?? "").slice(0, 80)}):` });
      content.push(pdf ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } } : { type: "image", source: { type: "base64", media_type: /^image\/(jpeg|png|webp|gif)$/.test(ct) ? ct : "image/jpeg", data } });
      got.push({ n: i + 1 });
    } catch (e) { got.push({ n: i + 1, err: String(e).slice(0, 80) }); }
  }
  if (!got.some((g) => !g.err)) return json({ papers: [], note: "none of the papers could be opened", got });
  const t0 = Date.now();
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-5-5", max_tokens: 8000, system: SYS, messages: [{ role: "user", content }] }) });
  const j = await r.json(); if (!r.ok) return json({ error: j?.error?.message ?? "ai error" }, 502);
  const txt = (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
  let o: any; try { o = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1)); } catch { return json({ error: "ai answer was not JSON", got: txt.slice(0, 300) }, 502); }
  const ids = new Set(lines.map((l) => l.k)); const num = (v: any) => (typeof v === "number" && isFinite(v) ? v : null);
  const papers = (Array.isArray(o?.papers) ? o.papers : []).map((p: any) => { const used = new Set<string>(); const f = files[(Number(p?.n) || 0) - 1];
    return { n: Number(p?.n) || 0, file: f?.id ?? null, u: f?.u ?? null, fname: f?.name ?? null, kind: ["quote", "invoice", "order", "other"].includes(p?.kind) ? p.kind : "other", supplier: String(p?.supplier ?? "").slice(0, 60), number: String(p?.number ?? "").slice(0, 40), date: /^\d{4}-\d{2}-\d{2}$/.test(p?.date ?? "") ? p.date : "", total: num(p?.total), fee: num(p?.fee) ?? 0, tax: num(p?.tax) ?? 0,
      lines: (Array.isArray(p?.lines) ? p.lines : []).slice(0, 200).map((l: any) => { let k = typeof l?.k === "string" && ids.has(l.k) && !used.has(l.k) ? l.k : null; if (k) used.add(k); return { k, name: String(l?.name ?? "").slice(0, 120), qty: num(l?.qty), unit: num(l?.unit), total: num(l?.total), stock: l?.stock !== false }; }) }; }).filter((p: any) => p.file);
  let saved = 0; let out: any[] = [];
  if (rid && b?.write === true) {
    const { data: sups } = await adm.from("records").select("id,data").eq("coll", "psup").eq("deleted", false);
    const nrm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\b(inc|llc|corp|co|electric|electrical|supply|supplies|the)\b/g, "").trim();
    const now = Date.now(), rows: any[] = [];
    for (const p of papers) { const idp = "pqf_" + String(p.file).replace(/[^A-Za-z0-9_]/g, "");
      if (p.kind === "other" || !p.lines.some((l: any) => l.unit > 0)) { rows.push({ coll: "pq", id: idp, data: { id: idp, req: rid, site, sup: "", kind: "other", lines: {}, file: p.u, fileId: p.file, fname: p.fname, via: "paper", ai: 1, ts: now, by: who }, updated_by: "ai-quotes" }); continue; }
      const pn = nrm(p.supplier); let sup = (sups ?? []).find((s: any) => { const a = nrm(String(s.data?.name ?? "")); return !!a && !!pn && (a === pn || a.includes(pn) || pn.includes(a) || a.split(" ")[0] === pn.split(" ")[0]); })?.id;
      if (!sup && p.supplier) { sup = "psa" + now.toString(36) + rows.length; rows.push({ coll: "psup", id: sup, data: { id: sup, name: p.supplier, via: "email", email: "", phone: "", rep: "", acct: "", cut: "", sameDay: "", note: "Added from a paper", ts: now }, updated_by: "ai-quotes" }); (sups ?? []).push({ id: sup, data: { name: p.supplier } }); }
      if (!sup) continue; const ls: any = {}; for (const l of p.lines) if (l.k && l.unit > 0) ls[l.k] = { p: l.unit, t: l.total ?? null, q: l.qty ?? null, n: l.name, ns: !l.stock };
      const id = "pqf_" + String(p.file).replace(/[^A-Za-z0-9_]/g, "");
      rows.push({ coll: "pq", id, data: { id, req: rid, site, sup, kind: p.kind, lines: ls, items: lines.map((l) => ({ k: l.k, t: l.t, q: Number(l.q) || 1, u: l.u })), extra: p.lines.filter((l: any) => !l.k && l.unit > 0).map((l: any) => ({ t: l.name, q: l.qty, p: l.unit, tot: l.total })), fee: p.fee, tax: p.tax, total: p.total, number: p.number, date: p.date, file: p.u, fileId: p.file, fname: p.fname, via: "paper", ai: 1, today: false, note: "", ts: now, by: who }, updated_by: "ai-quotes" }); saved++; }
    if (rows.length) { const { error } = await adm.from("records").upsert(rows.map((x) => ({ ...x, deleted: false, updated_at: new Date().toISOString() })), { onConflict: "coll,id" }); if (error) return json({ error: "could not save: " + error.message, papers }, 500); } out = rows.map((x) => ({ coll: x.coll, id: x.id, data: x.data }));
  }
  return json({ papers, rows: out, got, saved, ms: Date.now() - t0, usage: { in: j.usage?.input_tokens ?? null, out: j.usage?.output_tokens ?? null } });
});
