/* Electrix geofence rules — the ONE copy (Baruch 12/9: Highview Estates Building 1 / Building 2, Greens At Chester houses).
   Used by the app (index.html loads geofence.js) and by the owntracks server function (functions/owntracks/geofence.js is a
   link to this file and is deployed with it). The database never recomputes a fence: the owntracks function writes what this
   file decided for every reading into private.ot_reads (in_site / pick / open_out / nb) and the SQL reads those columns.

   1. Fence shapes. A job keeps lat/lng (the pin) and rad (feet). New (12/9): sites.fence = {shape:'rect', w, l, angle}
      = a rectangle w feet wide, l feet long, centred on the pin, its LENGTH turned `angle` degrees clockwise from north.
      No fence object (or shape 'circle') = the circle of rad feet, exactly as before.
   2. Closest wins. A reading inside more than one job's fence belongs to the job it is DEEPEST inside — measured against each
      fence's own size (depth ÷ radius, or ÷ half the short side of a rectangle), which for fences of the same size is simply
      "closest to the centre". So a big fence (e.g. a 500 ft development job) never swallows a small one inside it.
      Never "the first found".
   3. Neighbors = two jobs whose fences overlap or come within 400 ft of each other. Between neighbors:
      - choosing (not on a clock yet): the recent readings vote (last 3 within 10 minutes, weighted by accuracy);
      - switching (on the clock at A, readings now deeper in neighbor B): only after 10 minutes of readings in a row (at least 3)
        deeper in B; one reading never switches. B on his schedule today counts in B's favor (one less-sure reading for A inside
        the 10 minutes is let through, weights x1.5) but is never proof by itself.
   4. Small fences (under 150 ft) and rectangles are EXACT: no 100 m minimum, and the accuracy allowance is at most the
      fence's own size (radius, or half the short side). A reading whose accuracy is worse than that size is "weak": it can
      never place him inside on its own — it counts only when another reading of the last 10 minutes was inside too.
      Older sizes (150 ft and up) keep today's allowances: server = at least 100 m + accuracy up to 150 m;
      app = the fence + accuracy up to 150 ft (unchanged for ordinary single jobs).
   5. Paused fence (Baruch 12/9 3:31 PM): sites.fencePause = {by, at, until} (until = ms, or null = until turned back on;
      "Until tonight" = the coming midnight New York). While paused the job is NEVER chosen by location (punch screen
      suggestion, tracker switches, tracker_here, closest wins) and its phone waypoint is withdrawn. A man may still pick it
      by hand: standing inside its fence still counts as "at the job" for that punch (inside() ignores the pause), and the
      job he is already clocked in at is still followed (seen / left).
   6. OwnTracks phones only watch circles: a rectangle is sent as the smallest circle that covers it (phoneRadius); the
      server decides inside / outside from each reading with the exact rectangle. */
(function (root) {
  "use strict";
  const FT = 0.3048;
  const NB_FT = 400, NB_M = NB_FT * FT;          // neighbors: fences within 400 ft of each other (or overlapping)
  const EXACT_BELOW_FT = 150;                    // circles under 150 ft (50 / 75 / 100) and every rectangle are exact
  const SRV_MIN_M = 100, SRV_SLACK_M = 150;      // server, older sizes: at least 100 m, accuracy allowance up to 150 m
  const APP_SLACK_M = 150 * FT;                  // app, older sizes: accuracy allowance up to 150 ft
  const HOLD_MS = 10 * 60000, HOLD_MIN_MS = 9 * 60000, HOLD_MIN_N = 3;   // neighbor switch: ~10 min (phones report every 5)
  const VOTE_MS = 10 * 60000, VOTE_N = 3;        // choosing between neighbors: last 3 readings within 10 minutes
  const LOOK_MS = 30 * 60000;                    // how far back a switch decision looks
  const SCHED_BONUS = 1.5;
  const SIZES_FT = [50, 75, 100, 150, 300, 500, 1000, 2000];

  const num = (v) => { const n = typeof v === "number" ? v : (v === "" || v == null ? NaN : Number(v)); return Number.isFinite(n) ? n : NaN; };
  function dist(a, b, c, d) { const R = 6371000, p = Math.PI / 180, x = (c - a) * p, y = (d - b) * p;
    const h = Math.sin(x / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); }
  // metres east / north of (lat0, lng0) — fine for the few hundred metres a fence covers
  function local(lat0, lng0, lat, lng) { const k = Math.PI / 180, R = 6371000; return [(lng - lng0) * k * R * Math.cos(lat0 * k), (lat - lat0) * k * R]; }

  // the fence of a job (null = no pin). mode 'srv' (owntracks) or 'app' (the phone app) only changes the older sizes' allowance
  function fenceOf(s, mode) {
    if (!s) return null; const lat = num(s.lat), lng = num(s.lng); if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const srv = mode === "srv"; const f = s.fence && typeof s.fence === "object" ? s.fence : null;
    if (f && f.shape === "rect" && num(f.w) > 0 && num(f.l) > 0) {
      const w = num(f.w) * FT, l = num(f.l) * FT, ang = (((num(f.angle) || 0) % 180) + 180) % 180;
      return { id: s.id, shape: "rect", lat, lng, w, l, angle: ang, size: Math.min(w, l) / 2, cover: Math.hypot(w / 2, l / 2), exact: true, zoneExtra: 0, slackMax: Infinity };
    }
    const ft = num(s.rad) > 0 ? num(s.rad) : 300, r = ft * FT, exact = ft < EXACT_BELOW_FT;
    const zone = exact ? r : (srv ? Math.max(SRV_MIN_M, r) : r);
    return { id: s.id, shape: "circle", lat, lng, r, size: r, cover: r, exact, zoneExtra: zone - r, slackMax: exact ? Infinity : (srv ? SRV_SLACK_M : APP_SLACK_M) };
  }
  // signed metres from the fence EDGE: + = inside (how deep), − = outside (how far)
  function edge(f, lat, lng) {
    if (!f) return -Infinity;
    if (f.shape === "rect") {
      const [x, y] = local(f.lat, f.lng, lat, lng), a = f.angle * Math.PI / 180;
      const along = Math.abs(x * Math.sin(a) + y * Math.cos(a)), across = Math.abs(x * Math.cos(a) - y * Math.sin(a));
      const dl = f.l / 2 - along, dw = f.w / 2 - across;
      if (dl >= 0 && dw >= 0) return Math.min(dl, dw);
      return -Math.hypot(Math.max(0, -dl), Math.max(0, -dw));
    }
    return f.r - dist(f.lat, f.lng, lat, lng);
  }
  const allowance = (f, acc) => Math.min(Math.max(0, num(acc) || 0), f.exact ? f.size : f.slackMax);
  const weak = (f, acc) => !!f.exact && (num(acc) || 0) > f.size;
  // from a stored edge value e (metres, see edge()): is the reading inside? 'w' = only with another reading's support
  function insideE(f, e, acc) { if (!f || !Number.isFinite(e)) return false; const c = e + f.zoneExtra;
    if (weak(f, acc)) return e >= 0 ? "w" : false; return c + allowance(f, acc) >= 0; }
  // metres OUTSIDE the catch zone (− = inside) — what "he left" / "surely away" compare with the accuracy
  const outside = (f, e) => -(e + f.zoneExtra);
  const phoneRadius = (f) => Math.round(Math.max(SRV_MIN_M, f.shape === "rect" ? f.cover : f.r + f.zoneExtra));
  // two fences within 400 ft of each other (or overlapping)? uses each fence's covering circle + catch zone (errs towards "yes")
  function neighbors(a, b) { if (!a || !b || a === b) return false;
    return dist(a.lat, a.lng, b.lat, b.lng) - (a.cover + a.zoneExtra) - (b.cover + b.zoneExtra) <= NB_M; }

  // every job this reading could concern: {id: e} for each fence whose catch zone + allowance + 400 ft reaches the reading
  function measure(fences, lat, lng) { const out = {};
    for (const f of fences) { if (!f) continue; const e = edge(f, lat, lng); if (e + f.zoneExtra >= -(SRV_SLACK_M + NB_M)) out[f.id] = Math.round(e * 10) / 10; }
    return out; }
  // the job one reading is deepest inside (weak ones only when `support` says another reading backs them)
  // depth relative to the fence's size: 1 = at the centre (line), 0 = on the edge, < 0 outside
  const rel = (f, e) => e / Math.max(1, f.size);
  // distance from the centre (circle) / centre line (rectangle), metres: size − depth
  const cdist = (f, e) => f.size - e;
  function deepest(byId, nb, acc, support) { let best = null, be = -Infinity;
    for (const id in nb) { const f = byId[id]; const ins = insideE(f, nb[id], acc); if (!ins) continue;
      if (ins === "w" && !(support && support(id))) continue; const v = rel(f, nb[id]);
      if (v > be || (v === be && best !== null && id < best)) { be = v; best = id; } }
    return best; }
  // is the job's fence paused at time `now` (ms)?
  function paused(s, now) { const p = s && s.fencePause; if (!p || typeof p !== "object") return false;
    const u = num(p.until); return !Number.isFinite(u) || u <= 0 ? true : (num(now) || Date.now()) < u; }
  const wOf = (acc) => 1 / Math.max(5, num(acc) || 5);

  // readings: [{at, acc, nb:{id:e}}] (any order; this function sorts). Returns the job each reading belongs to (with support
  // for weak readings from the other readings of the 10 minutes before it).
  function tag(byId, readings) {
    const R = readings.filter((r) => r && r.nb && Number.isFinite(num(r.at))).slice().sort((a, b) => a.at - b.at);
    for (let i = 0; i < R.length; i++) { const r = R[i];
      const sup = (id) => R.some((q, j) => j !== i && Math.abs(q.at - r.at) <= VOTE_MS && q.nb[id] != null && insideE(byId[id], q.nb[id], q.acc));
      r.best = deepest(byId, r.nb, r.acc, sup); }
    return R; }

  /* THE rule. sites: list of jobs (the ones that count), readings: recent readings incl. the newest (each {at, acc, nb} —
     nb from measure(); the app may give {at, acc, lat, lng} and nb is filled in), opts: {open: site id he is clocked in at,
     sched: Set|array of job ids on his schedule today, mode: 'srv'|'app', now}.
     Returns {site, why, hold, from, switchAt, nbr}:
       site     = the job he is at now by the rules (null = none)
       hold     = true when the newest reading is deeper in a neighbor of his open job but the 10 minutes are not there yet
       switchAt = when a neighbor switch is due, the time of the first reading of the 10 minutes (the new clock starts there)
       nbr      = the job the newest reading alone points to (for the log) */
  function decide(sites, readings, opts) {
    opts = opts || {}; const mode = opts.mode || "srv"; const byId = {}; const fences = [];
    const tNow = num(opts.now) || Date.now();
    // a paused fence never takes part — except the job he is clocked in at (he chose it by hand; it is still followed)
    for (const s of sites || []) { if (paused(s, tNow) && s.id !== opts.open) continue; const f = fenceOf(s, mode); if (f) { byId[s.id] = f; fences.push(f); } }
    const sched = opts.sched instanceof Set ? opts.sched : new Set(opts.sched || []);
    const rs = (readings || []).map((r) => r && r.nb ? { ...r, nb: Object.fromEntries(Object.entries(r.nb).filter(([id]) => byId[id])) } : (r && Number.isFinite(num(r.lat)) ? { at: num(r.at), acc: num(r.acc), nb: measure(fences, num(r.lat), num(r.lng)) } : null)).filter(Boolean);
    const R = tag(byId, rs); if (!R.length) return { site: null, why: "no reading" };
    const now = R[R.length - 1], nbr = now.best; const open = opts.open && byId[opts.open] ? opts.open : null;
    const score = (L) => { const sc = {}; for (const r of L) if (r.best) sc[r.best] = (sc[r.best] || 0) + wOf(r.acc) * (sched.has(r.best) ? SCHED_BONUS : 1); return sc; };
    if (open) {
      if (!nbr || nbr === open) return { site: nbr, why: nbr ? "at the job" : "not inside any fence", nbr };
      if (!neighbors(byId[open], byId[nbr])) return { site: nbr, why: "at another job (not a neighbor)", nbr };
      // neighbor of the job he is on: the streak of readings (newest backwards) that favors nbr must last ~10 minutes
      // the streak = the newest readings in a row that are CLOSER to nbr than to his job (deeper in nbr's fence / less outside
      // it). A reading closer to his job ends it (when nbr is on his schedule today and his job is not, ONE such reading that is
      // less sure than the streak — accuracy-weighted, schedule x1.5 — is let through). A reading that doesn't measure both ends it.
      // The switch also needs the streak, on average (weighted by accuracy), to be clearly nearer: by more than the phone's own
      // error (its accuracy, averaged the same way), capped at half the distance between the two pins — GPS noise between two
      // houses 80 ft apart must not do it.
      const L = R.filter((r) => r.at >= now.at - LOOK_MS); let t0 = null, n = 0, sB = 0, sA = 0, let1 = sched.has(nbr) && !sched.has(open) ? 1 : 0, mw = 0, mg = 0, ma = 0;
      const fA = byId[open], fB = byId[nbr];
      for (let i = L.length - 1; i >= 0; i--) { const r = L[i]; const w = wOf(r.acc), eB = r.nb[nbr], eA = r.nb[open];
        if (eB == null || eA == null) break;
        if (rel(fB, eB) > rel(fA, eA)) { sB += w * (sched.has(nbr) ? SCHED_BONUS : 1); t0 = r.at; n++; mw += w; mg += w * (cdist(fA, eA) - cdist(fB, eB)); ma += w * Math.max(5, num(r.acc) || 5); continue; }
        sA += w * (sched.has(open) ? SCHED_BONUS : 1); if (let1 > 0 && sB > 2 * sA) { let1--; continue; } break; }
      const need = mw > 0 ? Math.min(ma / mw, 0.5 * dist(byId[open].lat, byId[open].lng, byId[nbr].lat, byId[nbr].lng)) : Infinity;
      if (t0 != null && mw > 0 && mg / mw < need) t0 = null;
      if (t0 != null && now.at - t0 >= HOLD_MIN_MS && n >= HOLD_MIN_N)
        return { site: nbr, why: "neighbor: " + Math.round((now.at - t0) / 60000) + " min of readings closer to it", switchAt: t0, nbr };
      return { site: open, hold: true, why: "between neighbors — stays at his job until 10 min of readings favor the other" + (t0 != null ? " (" + Math.round((now.at - t0) / 60000) + " min so far)" : ""), from: t0, nbr };
    }
    if (!nbr) return { site: null, why: "not inside any fence", nbr };
    // not on a clock: a job with neighbors → the last 3 readings within 10 minutes vote, among the jobs the newest one is inside
    const near = Object.keys(now.nb).filter((id) => id !== nbr && byId[id] && neighbors(byId[id], byId[nbr]));
    if (!near.length) return { site: nbr, why: "at the job", nbr };
    const V = R.filter((r) => r.at >= now.at - VOTE_MS).slice(-VOTE_N); const sc = score(V);
    const ok = new Set(Object.keys(now.nb).filter((id) => insideE(byId[id], now.nb[id], now.acc)));
    let win = nbr, ws = -1; for (const id of Object.keys(sc)) if (ok.has(id) && (sc[id] > ws || (sc[id] === ws && id === nbr))) { win = id; ws = sc[id]; }
    return { site: win, why: V.length > 1 ? "neighbors: " + V.length + " readings voted" : "neighbors: one reading — deepest", nbr };
  }

  // the job one position is deepest inside (no history) — for the app's quick checks; null = none
  function pick(sites, lat, lng, acc, mode) { return decide(sites, [{ at: Date.now(), acc, lat, lng }], { mode: mode || "app" }).site; }
  // is this position inside this job (one reading, the job's own allowance)? weak readings → false
  function inside(s, lat, lng, acc, mode) { const f = fenceOf(s, mode || "app"); if (!f) return false; return insideE(f, edge(f, lat, lng), acc) === true; }
  // short text of a fence for screens: "150 ft" / "Rectangle 60 × 120 ft · 30°"
  function label(s) { const f = s && s.fence; if (f && f.shape === "rect" && num(f.w) > 0 && num(f.l) > 0)
      return { rect: true, w: Math.round(num(f.w)), l: Math.round(num(f.l)), angle: Math.round(num(f.angle) || 0) };
    return { rect: false, rad: num(s && s.rad) > 0 ? num(s.rad) : 300 }; }
  // the four corners of a rectangle fence as [lat, lng] (for drawing)
  function corners(f) { if (!f || f.shape !== "rect") return null; const a = f.angle * Math.PI / 180, k = Math.PI / 180, R = 6371000;
    const u = [Math.sin(a), Math.cos(a)], v = [Math.cos(a), -Math.sin(a)];
    return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) => { const x = p * f.l / 2 * u[0] + q * f.w / 2 * v[0], y = p * f.l / 2 * u[1] + q * f.w / 2 * v[1];
      return [f.lat + y / (k * R), f.lng + x / (k * R * Math.cos(f.lat * k))]; }); }

  const api = { FT, NB_FT, NB_M, HOLD_MS, VOTE_MS, VOTE_N, SIZES_FT, EXACT_BELOW_FT, SRV_MIN_M, SRV_SLACK_M, dist, fenceOf, edge, insideE, outside,
    allowance, weak, phoneRadius, neighbors, measure, decide, pick, inside, label, corners, paused };
  root.EXFence = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
