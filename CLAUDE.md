# Notes for Claude

- The website (live = repo root, staging = /staging) is published by GitHub Pages from the **gh-pages** branch, not main.
  After committing to main, also run `git push origin main:gh-pages`, then confirm the served EX_VER with a ?b= cache-buster.
- Every release: bump EX_VER in index.html AND version.json (live: {"v":"vh.."}; staging/version.json: {"v":"vs.."}) and the sw.js cache name.
  If version.json does not match EX_VER, every phone restarts itself after opening and shows "Update ready" forever.
- Automatic time clock / OwnTracks: read docs/TRACKER_SETUP.md first — every phone step (iPhone AND Android remote
  configuration ON, external configuration, Always + Precise, battery) and every rule learned on crew 5. Keep it up to date
  whenever a tracker setting or rule changes.
- Notifications: every kind of notification must have a row in sql/nf_kinds.json (name EN+ES, group, who gets it, lock) so people can switch it on/off in Settings > Notifications (Baruch 12/30). When you add or reword a notification, add or fix its row and load the JSON to the server; `select * from private.nf_unmatched(14)` must come back empty.
- The `ask` edge function (functions/ask/index.ts, a copy of functions/ask-next/index.ts) is near the deploy tool's size limit (about 64 KB a call).
  Deploy the file WITHOUT its full-line `//` comment lines (nothing else changed; do not minify it) and keep new rules and tool descriptions short.
