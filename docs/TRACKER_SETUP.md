# Automatic time clock (OwnTracks) — the full checklist

Read this before setting up ANY new person or crew on the app clock, and before answering any tracker question.
Everything here was learned on crew 5 (Nov 11–19 2026). Do not drop a step because it "should" be automatic.

## 1. Turn a person on (office side)
- `emps.data.appClock = true` and `emps.data.otMove = true` (5-minute Move mode during work hours).
- He needs a Fingercheck number in `rates` (fc + co) so his app hours and travel can be sent.
- His jobs need a GPS fence (lat/lng/rad). Small fences (150 ft) cause "not at the job" — 300 ft is normal.
  Exception (12/9, see "Geofence 12/9" at the end): jobs that are separate buildings / houses next to each other get small
  fences (50 / 75 / 100 ft) or a rectangle on the building — with the pin placed on the roof by hand.
- Every clock rule keys on `appClock` only — nothing is tied to crew 5. No other setting is needed.
- Who is on (11/25 night): crew 5 (Mario, Mayquin, Lennin, Luis Guillen), crew 4 (Fernando, Luis Guala, Carlos), Shia, Shauly,
  and crew 1 added 11/25 by Baruch: John Guallpa u6, Gabriel Lema u7, Angel Lema u8, Pato Co u10 (Pato is crew 1 in the app;
  Juan Jose Pina Lema u21 is crew 2 and NOT on). Phones still to set up (section 2). Reminders start only after a phone connects.
  (11/30 12:40 PM, Baruch: "set up crew 2 & 3, exact the same as crew 1") crew 2: Cristian Lema u11, Juan Jose Pina Lema u21;
  crew 3: Christian Morales u12, Melvin Angamarca u13 — appClock + otMove on. Before this they had never used the app (all their
  punches came from Fingercheck), so each needs a Sign-in link first (Team → the man → Sign-in link), then Connect + section 2.
  Done 11/30 ~1:20 PM (same as crew 1): lang es for all 4; sign-in account made for Juan Jose u21 (had none); one Sign-in link each
  (made_by u1, 7 days); emails from Fingercheck directory; the crew 1 Spanish email ("Buenas noticias — la cuadrilla N pasa a la
  app de Electrix": stop Fingercheck, link, home screen, sign in, OwnTracks iPhone/Android steps) sent from Baruch's Gmail to each.
  Crew 2/3 jobs with a 150 ft fence (below the normal 300): 10 Kakiat Ln t122, 22 E Concord Dr t191, 6 Cameo Ridge Rd t56.
  Crew 1's job 14 Dorset Rd (t70) fence is 150 ft — below the normal 300 ft.

## 2. Phone steps — EVERY phone, no exceptions
(Since live vh101c1119 the setup link turns Android Remote configuration on by itself and the Punch-page setup card lists all
of these steps in English and Spanish. Still check each phone.)
Tell the men in Spanish, one message, both phone types:

**iPhone**
1. Install OwnTracks, open it once.
2. OwnTracks → ⓘ (top left) → Settings → scroll to the bottom → Remote Control:
   turn ON **"Allow external configuration"** AND **"Remote configuration"** (Baruch: crew 5 turned on remote configuration on iPhones too — keep it ON).
   Without "Allow external configuration" the iPhone ignores the Connect link completely.
3. Back in the Electrix app → Punch → Automatic time clock → **Connect**.
4. iPhone Settings → OwnTracks: Location **Always**, **Precise** ON, **Background App Refresh** ON.
5. iPhone Settings → Battery: **Low Power Mode OFF**.
6. Never swipe OwnTracks closed (a closed iPhone app only wakes on a region event or when opened).
   (11/24: Shia's iPhone, swiped away for days, still reported every 5 min — iOS relaunches it on a region event and Move
   keeps it running. Swiping is NOT the main cause of silent iPhones; check Quiet mode, signal and Low Power first.)
   Mayquin 11/19: app not closed but paused for 1 h 30 min (no signal at 220 Prospect) — opening it sent everything.

**Android**
1. Install OwnTracks. Electrix app → Punch → Automatic time clock → **Connect**.
2. OwnTracks → ☰ → Preferences → Advanced → **Remote configuration ON**, and **external configuration ON** too
   (Baruch 11/19: external configuration is needed on Android as well, not only iPhone).
   Without it the phone IGNORES every setting the server sends (5 min, 250 m, interval lock). Baruch turned it on by hand for Shauly 11/18.
3. Phone settings → Apps → OwnTracks → Battery: **Unrestricted** (not optimized); battery saver OFF.
4. Location permission: **Allow all the time** + **Precise**.
   Check in OwnTracks Status: "Location permissions granted: Precise (available in background)" and Doze whitelist = yes.
5. Never swipe it closed.

**Mode must be HTTP** (not MQTT). The Connect link sets it.

Do NOT turn on "Allow remote location" (server asking for a position on demand) — off on purpose: it can't reach a stopped phone
over HTTP and goes against Baruch's rule (a time clock, not tracking). "Allow intent control" = other apps/Shortcuts controlling
OwnTracks on the same phone; not needed.

## 3. What the server sends by itself (owntracks function)
- On every report the reply carries `setConfiguration` once per change (tag in ot_tokens.wp_hash, now `|m:move250`):
  `monitoring:2, locatorInterval:300, moveModeLocatorInterval:300, locatorDisplacement:250, pegLocatorFastestIntervalToInterval:true`
  during the work window, normal mode outside it; plus the list of his jobs (waypoints) incl. ongoing job and moves (L: rows).
- Work window: Mon–Thu 7:00–20:00, Fri 7:00–14:15, Sunday only if booked, never Saturday / day off; kept late → until 1 h after Send home.
- The job list is wiped/reloaded ONLY when his jobs change; a mode switch (7 AM / 8 PM) sends only setConfiguration (11/19 —
  reloading it while he stood inside a job made iPhones miss arrive/leave).
- locatorDisplacement 0 floods the server (every 3–6 s) — never use 0.

## 4. Clock rules (all automatic for appClock people)
- Tracker never starts the day — he punches in himself. 5-min "punch in" reminder when at a job and not punched in
  (none while a clock-in waits for approval). A clock-in waiting for approval counts as on the clock (switch / away work);
  it also closes by itself like any punch (clock_tick, 11/19). The server's 'where is he scheduled' = private.man_sched_site
  (his own L: booking first, then a changed day, then the crew's job).
- Job on his schedule that day → switch on the first report. Job not on his schedule → 5 min + second report.
- (11/19) A reading is used if it is NEW (newer than the newest one already handled), however late, with its own phone time;
  a repeat of a reading already handled is dropped (Android re-sends its last fix); other-day / >12 h readings dropped.
  Bursts are handled in order: same place → only 'last seen', a new job / leaving → counted at its real time.
  'Punch in' reminders only from fresh readings (≤15 min). Needs private.ot_tokens.last_tst + public.ot_tst (sql/ot_tst.sql).
- Away > 1 h → clock closes at the time he left. Open punch closed 1 h after day end at last seen time.
- (11/26, vh136, sql/punch_settle_1126.sql) ONLY THE SERVER closes a clock because he left. The phone app no longer closes it
  itself (old 1-hour phone timer, close-on-return and close-before-punch removed): it asks public.punch_settle, which uses the
  same rule as clock_tick (private.away_confirmed). Unconfirmed 'left' + back at the job → clock stays open, the gap counts.
  Exception kept (Baruch): tapping punch-out while away = the time he left. Offline phone → old behaviour until it can ask.
  Why: 11/25 Carlos — one reading 190 m out (fence 152 m) at 4:48 PM; the server kept his clock open, the phone closed it at 6:21 PM.
- (11/26, vh136) Fix requests: the man picks the clock that is wrong + what happened; Payroll sees Before → After; approving
  edits/joins that day's clocks (joined ones voided with a reason), never adds a duplicate. Old requests keep the old rule.
- 🏠 pack-up message 15 min before day end, not to men kept late; kept late after it → "ignore the go-home message".
- Punch saved on the phone with no signal and sent late → waits for Payroll approval (lateEntry).

## 5. Known phone behaviour
- iPhone Move mode: timer every locatorInterval, reports even when still — needs Always + not closed + not Low Power.
- Android: ping is a WorkManager job (min 15 min) that re-sends the LAST location with its old time; with remote config off
  or battery optimized it reports only every ~15 min (Shauly).
- Wi-Fi-only phones (Shia) report nothing away from Wi-Fi; they queue and send when back.
- Bad-service jobs (220 Prospect) delay punches and reports — don't judge a phone by that job.

## 6. Checking a phone
- private.ot_tokens.last_at = last report; ot_events only logs decisions (not every report).
- Report frequency per phone: function_edge_logs for /functions/v1/owntracks grouped by user agent + IP, matched to last_at.
- Positions are never stored. Never use the tracker to rebuild a commute.

## 7. Lessons
- 11/19 Mario: OwnTracks swiped closed → nothing from 8:48 to 1:17 PM. Keeping it open is the #1 rule.
- 11/19 Shauly: every report all day carried a GPS reading from the day before (4:18 PM 11/18) — the phone was not getting
  new fixes at all (location permission / precise / battery). Check last_tst vs last_at: if last_tst is hours old while
  last_at is fresh, the phone is reporting but its GPS is stuck.

## 8. OwnTracks reminders (11/19, cron 'ot-nudge' every 5 min → private.ot_nudge_tick, sql/ot_nudge.sql)
- 8:00 AM workdays (not Sat / day off; Sunday only if booked): 'make sure OwnTracks is open, don't swipe it closed'.
- On the clock + no NEW reading (last_tst) for 1 hour during the workday (or kept late): 'open OwnTracks once' — once per quiet stretch.

## 9. Early start — a day booked before 8:00 (live 11/19: app vh107, owntracks v14 = commit e5ee089, sql/early_start.sql)
- Book it in Schedule (crew ⋯ → Send to another job → At a time e.g. 6:30 AM → Rest of the day, or a man's own booking).
- private.man_sched_start(emp, crew, day) = earliest booked start that day (his own L: booking, else the crew day row), never later than 8:00.
- Pay (app time cards/totals): counted from the booked start instead of 8:00. Fingercheck always gets the raw punch times.
- Reminders: "open OwnTracks" at the booked start; "punch in" at booked start + 5 min; the 1-hour no-location check runs from the booked start.
- Tracker: the 5-minute Move reports start 1 hour before the booked start (normal days: 7:00).
- Days with nothing booked before 8:00 work exactly as before.

## 10. Only jobs that are in the app (live 11/19 midnight, owntracks v15 = commit 55ee6a1)
- The tracker uses only jobs that show in the app. Lost bids (stage "lost" — Trello "Lost Bids", ~160, hidden in the app) and
  finished jobs ("done") are ignored: never sent to the phone to watch, never "arrived", never a punch-in reminder.
  (Exception: a job someone is already clocked in at is always watched.)
- Why: 11/19 7 AM Lennin got "you are at 107-115 Bethune Blvd, punch in" — a lost bid next to where he lives.

## 11. Go home at / Stay late till when (live 11/20 00:25: app vh108, owntracks v16 = commit 9765c47, sql/go_home_at.sql + sql/stay_late_until.sql)
- Send to another job → Until? → "Go home at" a time: the booking gets home = true and that end. private.man_sched_end(emp,crew,day)
  = that time (his own booking first, else his crew's day booking if he has none), else the normal end (7:00 PM, Fri 1:15 PM).
  Only home = true counts — old bookings carry leftover end times from the old crew hours and are ignored.
  Follows it: 🏠 pack-up message 15 min before, "still punched in" 5 min after, automatic close 1 h after, OwnTracks 1-hour check
  until it, tracker 5-minute reports until 1 h after it.
- Stay late → "Till when?": "I'll send them home" (as before) or "Until a time" (goHomeLog 'late' gets until = minutes). 15 min before
  that time clock_tick sends the same 🏠 "Pack up — go home in 15 minutes" message, writes a goHomeLog 'home' record (by: server) and
  goHome on his open punch — exactly what Send home does. A manual Send home or a new Stay late wins (the day's LAST record counts).

## 12. "You are at the job — punch in" reminder (live 11/20 morning)
- At his job 5 min and not punched in → 1st reminder. Still not punched in 30 min later → 2nd reminder. 15 min after the 2nd →
  ONE message to Shia (o1), Baruch (u1) and the site manager(s) of THAT job (job folder managers; else his crew's manager):
  "<name> has been at <job> since <time> and is not punched in, or his punch hasn't reached us yet (no signal?). He was reminded twice."
  Then nothing more for that job that day.
- The reminder also says "Already punched in? Open the app where you have signal so it gets sent." (live 11/20 9:31, owntracks v18):
  a punch made with no signal waits on the phone until the app is open WITH signal (11/20: Mayquin punched 7:06, it arrived 7:29).
  The server can't know about a punch that hasn't arrived, so reminders can still go out after a man really punched.
- Why: 11/20 Lennin got the reminder 9 times between 7:31 and 8:57 and never punched in.

## 13. Android: punches made with no signal send themselves (live 11/20 10:35, app vh110, punchsync v1, sql/bg_punch.sql)
- A punch made with no signal waits on the phone. On ANDROID the app's helper (sw.js, Background Sync) sends it to the
  "punchsync" function by itself as soon as there is signal, even with the app closed. iPhones don't allow this — for them
  the reminder says "Already punched in? Open the app where you have signal so it gets sent."
- Each phone gets a punch key (public.bg_key_register) the first time the updated app is open WITH signal; it can only save
  that person's own punches, through the same server checks (saved AS him: late → waiting for approval, no 2nd open punch).
  Sign-out turns the key off (bg_key_drop). Keys: private.bg_keys (last_used shows when a phone used it).
- With the app open on screen the helper does nothing (the app sends). What the helper sent is taken off the app's list
  when it opens (bgAdopt) — nothing is sent twice. Punches with a photo are left for the app.

## 14. iPhones + fewer wrong reminders (live 11/21 night, app vh111, owntracks v19, sql/office_no_punch_reminders.sql)
- iPhones: every notification that reaches the phone wakes the app's helper for a few seconds and it sends the punches waiting
  on the phone (sw.js push → bgPush). Needs the app INSTALLED on the home screen + notifications allowed. Every phone (not only
  Android) now gets a punch key; the helper finds its app's database by its scope (IndexedDB 'ex_bg_reg').
- "You are at the job — punch in": never for office people / the owner (role office/owner, i.e. Shia), and none after the
  workday — 7:00 PM, Friday 1:15 PM, or the "Go home at" time — unless kept late with Stay late.
- Server: the 8:05 "Time to punch in" reminder and the 8:30 "not punched in yet" list leave out office/owner too.
- (11/21 night, sql/ot_quiet_not_punched.sql) The "OwnTracks has not sent your location for 1 hour" message also goes to a man
  BOOKED today but NOT punched in, counted from his booked start (once per quiet spell; office/owner left out). 11/20: Luis
  Guillen's punch was stuck on his phone and his OwnTracks died at 7:07 — nobody heard anything until 11:11.

## 15. Phone battery on the payroll Today page (live 11/22 2:40 AM: app vh112, owntracks v20 = commit 533a800, sql/ot_battery.sql)
- OwnTracks sends `batt` (battery %) and `bs` (0 unknown, 1 unplugged, 2 charging, 3 full) with every location report. Nothing
  to set on the phones. The tracker now keeps the newest one: owntracks calls `ot_batt` (service role only) after the login
  check; an older report never overwrites a newer one. Columns private.ot_tokens.batt / bs / batt_at; ot_report returns them.
  SQL: sql/ot_battery.sql (applied to staging and live 11/22, before owntracks v20).
- Today (p24.js): a small red "7%" on the corner of his circle when it is 15% or less, not charging, read in the last
  2 hours, and he is working or booked. Tapping him shows the battery in the grey panel. Nothing under the circle (Baruch 11/22).
- Only men with OwnTracks (appClock) have a battery. Test: /home/claude/work/ott/run11.mjs.

## 16. Schedule: "Every workday" = Monday–Friday (live 11/22 5 AM, app vh116)
- Ongoing ("until I change it" / "Every workday") bookings repeat Monday–Friday only; Sunday is booked by hand. Crews 1 and 5's
  ongoing jobs had Sunday in them (that is why crew 1 showed booked on Sunday 11/22) — changed to Mon–Fri 11/22.
  The tracker's punch-in reminders and the 8:05 / 8:30 server reminders follow the schedule, so a crew not booked on Sunday
  gets no Sunday reminders.
- Booking is done on the crew card now (p26): ⋯ = Edit · Add another job · Copy; swipe right = Send; every save writes the whole
  day (no pieces on top of old ones). Same records as before (crew|day, ONG:crew:id, L:man|day).

## 17. Waiting punches always go to the background helper (live 11/22 1 PM, app vh119)
- 11/22: Carlos punched in at 8:06 on a weak signal. The phone still said "online", so the app kept the punch to itself (the
  helper only got punches when the phone said "offline"); the send failed, the app went to the background, and the helper had
  nothing — every notification woke it with nothing to send (0 punchsync calls all day). It arrived at 11:50 when he opened the app.
- Now (sync.js): every waiting punch is handed to the helper right away, again after any send that didn't get everything out,
  and again the moment the app goes to the background. Android keeps retrying by itself (Background Sync); iPhone sends on the
  next notification. The helper never sends while the app is open, and the app takes back what the helper already sent.
- How to check a "stuck" punch: private.devices (pending, last_at per phone), private.bg_keys.last_used, edge logs for
  /functions/v1/punchsync, records_history for the punch insert.

## 18. A late report reopens a clock the server closed by mistake (live 11/22 4:43 PM: owntracks v21 = commit a60e58d)
- What happened (Carlos, Sun 11/22): he left 220 Prospect at 12:59 PM and was back at 1:30, but his phone's reports reached the
  server only at 2:54. At 2:00 the server closed his clock at 12:59 ("left and not back within 1 hour"). The late arrival
  changed nothing because there was no open clock any more. His punch was reopened by hand at 4:40 PM.
- Rule now (owntracks `reopenIfBack`, called from `arrived()` when he has no open clock): a punch closed by the server with
  autoClosed.how = "left", same job, same day, and no newer punch since →
  - back within 1 hour of leaving → the SAME punch opens again; the time away is a trip (left/back), like any short run;
    `reopened` keeps what the server had done; he gets "✅ You were back at … — your clock is open again".
  - back after more than 1 hour → the clock stays closed; Payroll (server_config clock_check_to) gets one message to check
    his card (`lateBackTold` stops repeats).
- Late is never thrown away (rule from 11/19): only repeats and reports older than 12 h / another day are dropped.

## 19. How Claude answers "where is everyone / the tracker / punches" (Baruch 11/22 10 PM)
Three wrong answers in one day came from looking in only one place. ALWAYS run `sql/status_check.sql` (read only; change the
day on its first line) and answer from all of it:
- **Tracker last seen = `private.ot_tokens.last_at`** — every OwnTracks report. It is exactly what the app's Time cards
  screen shows ("Tracker last seen", `public.ot_report`). The app was right; I was wrong.
- **Never use `private.devices.last_at` for the tracker.** It is only when the app last synced. I said Fernando's and
  Carlos's phones were silent from 9 AM / 5 PM while their trackers worked.
- **The punch itself** holds what the phone saw: `away` (left the job), `seen`, `trips`, `autoClosed`, `keepOpen`.
  Luis Guala's "left 7:07 PM" was on his punch, not in the tracker events.
- **A punch made with no signal reaches the office later** (`offline:true`; `devices.pending > 0` = still waiting on the
  phone). Fernando punched out at 7:05 PM, it arrived at 9:23 PM. So an OPEN punch with a quiet tracker = say
  "his punch-out may not have arrived yet", never "he is still clocked in".
- **A late tracker report** can reopen a clock (section 18) — same caution about calling anything final.

## 20. Back at the job after the server closed his clock — every source counts (live 11/23 1:05 PM: app vh127, owntracks v22 = commit af1bda0, sql/back_on_job_1123.sql)
Baruch 11/23 (Luis Guala: left 213 NY-59 at 8:33, clock closed, his phone's GPS saw him back at 11:05 — nothing happened because
only the tracker could reopen a clock): "If it sees them back on a job, whatever way, it should catch it up."
- ONE server rule `private.back_on_job(who, site, at, src)`. Fed by: the tracker (owntracks `reopenIfBack` → `public.ot_back`),
  and his phone's GPS in the app (`seen` / `backSeen` on the closed clock → `private.back_sweep` inside clock_tick every 5 min).
- Only a clock the server/phone closed because he LEFT (`autoClosed.how='left'` or `autoOut`), same job, same day, before the
  workday end (or while kept late, before the stay-late time). Once per clock (`backDone`). He punched out himself → nothing.
- Back within 1 hour → the same clock opens again (the time away = a trip). Back after more than 1 hour → a NEW clock from the
  time he was seen back (`auto:'back'`, `backFrom`); the time away is not paid; he and Payroll (clock_check_to) are told.

## 21. Where the app last saw him (live 11/23 3:40 PM: app vh128, sql/app_here_1123.sql)
Baruch 11/23 (Fernando: tracker silent since 9:31, app opened 1:31, not clocked in — "where is he now?"). With the Electrix app
open, the phone calls `public.app_here(site|null)` at most every 5 min or when it changes: which job he stands at (inside the
fence) or none — never the position, only 6 AM–9 PM. Stored in `private.app_seen` (one row per man, not readable by workers);
`ot_report.app` gives it to the owner/Payroll → Today page tag "📍 job 3:15" / "off job 2:53" and "App last saw him" in his
details. Seen at a job also feeds `private.back_on_job` (section 20). It does NOT punch anyone in by itself.
In the where-is-everyone check, read `private.app_seen` too.

## 22. The app's sighting switches / starts his clock at a job on his schedule (live 11/23 4:00 PM: app vh129, sql/app_switch_1123.sql)
Baruch 11/23: "in the middle of the day, if he switched to a different job but the tracker didn't catch it, only the app — it
should punch him in on that job if it was on his schedule". The phone calls `public.app_here2(site, at, open, sched)`; `sched` =
that job is in his own timeline today (empTimeline). Server: `back_on_job` first (same job), else `private.app_switch` when
sched and he is on the app clock:
- clocked in at A, seen at B → A closes at the time the phone saw him leave A (within the hour) else now; B starts then (drive paid)
- clock closed because he LEFT A, seen at B the same day → ≤1 h: B from when he left A; later: B from when seen, Payroll told
- never for a clock waiting for approval, never after the workday (or the stay-late time). Not on his schedule → only recorded.
Older phones still call `public.app_here` (no switch) until they update.

## 23. Each phone's OwnTracks mode (live 11/23 4:37 PM: app vh130, owntracks v23 = commit 552e3fe, sql/ot_mode_1123.sql)
Baruch 11/23 ("make sure his OwnTracks is on Move"): every location report carries `m` (-1 quiet, 0 manual, 1 significant
changes, 2 move). The server keeps the newest in `private.ot_tokens.mode / mode_at` (`public.ot_mode`), `ot_report` gives it to
the Today page: red "not on Move" tag (on the clock / due today) and "Tracker mode" in his details. Not reported (some Android
phones) → "not reported yet", no warning. Our `otMove` setting only SENDS Move; this shows what the phone really runs.

## 24. Rough readings + the reading log (live 11/23 9:48 PM: owntracks v24 = commit 0141b67, sql/ot_reads_1123.sql)
Baruch 11/23 (Luis Guala, 8:15 PM): the 8:15 report changed nothing and left no trace — "maybe he was already out of the fence,
I should have counted him from 8:15". Two changes in `functions/owntracks/index.ts`:
- **Rough reading** (the phone's own accuracy worse than 150 m, up to 3 km): before, always thrown away. Now, when he is on the
  clock: if even the CLOSEST spot the reading allows (distance − accuracy) is past the "far" line (400 m, or 3 × the fence) →
  away from that reading's time (`awayBy: "phone-rough"`). Could still be at the job → no change. Never switches jobs (only a
  good reading or an arrive event does). Worse than 3 km (cell-tower guesses) → never used.
- **Reading log** `private.ot_reads` (`public.ot_read`, service_role only, 14 days): one line per NEW location reading — accuracy,
  the job he was clocked in at + distance + its fence, the nearest job in the app + distance, and what the server did ("at the
  job", "rough reading ignored (300 m ± 250 m …)", "far from the job", "no change"). **No position is kept** (Baruch: "I don't need
  the full position"). Repeats are not logged. To answer "what was the 8:15 report": read ot_reads for him (status_check.sql §6).
Fences: the app keeps the fence in feet, the phone/server use meters, minimum 100 m (150 ft → 100 m; 300 ft → 100 m).
(12/9: that minimum stays for the old sizes 150 ft and up; 50 / 75 / 100 ft and rectangles are exact — see "Geofence 12/9".)

## 25. Tapping the OwnTracks message opens OwnTracks (live 11/23 ~10:05 PM: app vh131 p27.js, sql/ot_open_link_1123.sql)
Baruch 11/23: "the second you open the notification, it drives you straight to OwnTracks" — the 8 AM "Good morning — make sure
OwnTracks is open" and the 1-hour "OwnTracks has not sent your location" messages carry link {tab:'punch', ot:true}. A phone
only lets a notification open the app that sent it, so the tap opens Electrix, and p27.js jumps on into OwnTracks at once
(Android: intent to org.owntracks.android, not installed → Play Store; iPhone: owntracks:///). If the phone blocks the jump
without a tap, a big "Open OwnTracks" button is on screen (one tap). Works from a closed app, the background, and the bell list.
Not yet seen on a real phone at release time — check with the first man who taps it.

## 26. A clock closes only when a report CONFIRMS he is away (live 11/24 ~3 PM: sql/away_confirm_1124.sql, app vh134 p24.js)
Baruch 11/24 (Luis Guala: phone perfect 7:02 AM–1:02 PM then dead; his clock closed at 12:58 while he was at Islandtime):
"the server should wait for the next report. If the next report confirms that he's not in, then it's gonna punch him out."
- clock_tick (6): he left (`away`) + 1 hour → `private.away_confirmed(who, site, aw)`: a NEW reading in `private.ot_reads` from
  ≥ 1 h after he left, surely outside his job (distance − accuracy > fence) and not at another job (near_m − acc > 152 m), or
  the Electrix app saw him "not at any job" ≥ 1 h after. Confirmed → close at the time he left (as before).
- Not confirmed → clock stays OPEN; once per leave (`silentTold` = away time) Baruch (u1) + clock_check_to get
  "📵 <name> left <job> at <time> — his phone's last report was at <time>… his clock stays open until his phone reports."
- At the day close-out (clock_due) still nothing → closes at the time he left with `autoClosed.unconfirmed = true`
  (Baruch: "leave it like this"); the morning list says "(left the job — phone went silent, never confirmed)".
- Today page (p24): tags "Quiet mode" (mode −1), "GPS stuck" (reports fresh but newest fix > 1 h older — `ot_report.fix` =
  ot_tokens.last_tst), "silent 1h 13m" (no report while clocked in / left), "waiting for phone" (left, clock still open);
  his details: "Last GPS fix" (red when stuck).
- Deep dive 11/24 (8 app-clock men): Mario, Mayquin (iPhone), Lennin (Android) every 5 min all day — Mario/Lennin switched to
  Islandtime by themselves at 1:28/1:30. Problems are per phone: Luis Guala (Android) died at 1:02 · Luis Guillen (iPhone)
  no signal at 220 Prospect (reports up to 1 h late) · Carlos (Android) sleeps once standing still (battery not Unrestricted) ·
  Fernando (iPhone) on Quiet · Shauly (Android) GPS stuck since 11/23 8:59 (location permission/precise).
  Phone type per man: match ot_reads.got_at to function_edge_logs user agent at the same second.

## 27. A closed clock starts again at ANOTHER job (live 11/24 4:36 PM: owntracks v25 = commit ccfe0f0, sql/switch_after_left_1124.sql)
Baruch 11/24 (Luis Guillen: Monroe clock closed at 1:31 when he left; his phone then showed him at Islandtime, not on his
schedule — the server only sent "punch in" reminders). Now, when his clock was closed because he LEFT a job (autoClosed 'left'
or autoOut) and his phone shows him at ANOTHER job of ours the same day, before the workday end:
- job on his schedule → first report is enough (pend_sweep → app_switch, already live 11/23);
- job NOT on his schedule → 5 minutes there / 2 reports (ot_due → owntracks arrived() → public.ot_switch → private.app_switch).
- within 1 h of leaving → the new clock starts when he left (drive paid); later → from when he was first seen there, and
  Payroll (clock_check_to) gets "🕒 <name> is at <job> since … — <gap> is not paid — check with him". Once per closed clock (backDone).
- app_switch messages say "(on his schedule)" only when it is.
- Also learned 11/24: Luis Guillen's iPhone had no signal at Islandtime — his 1:31–1:34 readings arrived at 4:02 when it joined the
  job Wi-Fi, and it took no new positions 1:34–4:07 while in the background (check Location Always / Background App Refresh).
  Low Power Mode alone does NOT stop reports (Shia's iPhone reports every 5 min in Low Power Mode).

Baruch 12/1 (Cristian Lema u11, crew 2): the Move instruction is sent ONCE per change, in the reply to a phone report, and the
server then marks it as sent (`ot_tokens.wp_hash` ends in `|m:move250`). If the phone had Remote configuration OFF at that
moment it throws the instruction away, and turning Remote configuration on later does NOT bring it back — the server thinks
it was delivered. Fix: `update private.ot_tokens set wp_hash = null where who = '<emp>'` → the next report from his phone gets
the full instruction again (he must open OwnTracks and send one report). Open: the server should notice by itself (phone
still not on Move after the instruction was sent → send it again).

Baruch 12/1 (live vh143): the Clock page's one-tap punch now matches the man's GPS against EVERY job in the app (liveSites),
not only the jobs he is allowed to see (visSites = his crew's / scheduled / shared). Before, a crew that went to a job that was
not on its schedule saw "You are not at any job" and typed it as a new job (8 punches on 12/1, 5 on 11/30). "Job not on the
list" also checks GPS first: standing inside a job's fence → saved as that job. The men get NO message from this — it only
changes what the Clock page shows when they open it. The heads-up ("punched in at X — scheduled for Y") goes to the site
managers (or owner + managers when the job has none) and is skipped when X is anywhere on his schedule that day.
The automatic clock is unchanged: app_here2 still gets sched=false for such a job → the sighting is only recorded.

## Schedule card and the automatic clock (live vh144, 12/2)
- The clock switches a man the moment his phone reports him at ANY job on his day's list (crew's list or his own). Order and
  times on the card do not matter for the switch.
- A man booked "With crew N" is on schedule at every job on crew N's list that day.
- The morning "time to punch in" reminder names the first job of his day in order.
- An empty own-booking record (he came back to his crew) is ignored: the crew's go-home time applies to him.
- Schedule messages are per man, sent 40 quiet seconds after the last change, only 7:00 AM – 8:00 PM New York, never Saturday;
  changes made at night are told once at 7:00 AM.
  SQL: sql/man_hours_1201.sql, sql/sched_notify_1201.sql, sql/sched_clock_follow_1201.sql (staging 12/1, live 12/2 as one
  migration; on live the sched_mark call in notify_assign is wrapped so a message problem never blocks a schedule save).
- 12/2 (live vh146): a man's own job can be "After a job" (assignment.after = the crew job's site). His page is one list in
  the order he does it; messages say "After <job> you go to …". SQL: sql/sched_after_1202.sql (staging and live 12/2).
- 12/2 5:15 PM (owntracks v26, Melvin at 7 Hastings): a job on the man's schedule TODAY always counts for the tracker, even
  when the job is marked done (or lost). Before, the "skip finished jobs" check ran before the schedule check, so a scheduled
  finished job was never seen: no switch, and his clock closed. Finished jobs NOT on his schedule are still skipped. His
  phone also watches scheduled finished jobs. (A man with no open clock still goes through the 5-minute rule → ot_switch.)

## Still on site after hours (live 12/2 11:05 PM: app vh154 p28.js, owntracks v27, sql/late_ask_1202.sql)
- 45 min after a man's day end (7:45 PM; Friday 2:00 PM; "Go home at" + 45) and still on the clock at a job → one message +
  popup to Baruch, Shia, Yossi (server_config late_ask_to, default ["u1","o1","u2"]). First answer counts for all.
- "Staying late" = a normal Stay late (goHomeLog kind 'late'). "Not approved" (goHomeLog kind 'deny') → clock closes at day
  end + 30 (7:30 PM; Friday 1:45 PM), or when he left if earlier (autoClosed.how 'notApproved').
- Nobody answers (Baruch 12/2 10:51 PM: "just leave it open"): the clock stays open — the 1-hour close-out waits
  (private.late_ask_hold) and the tracker keeps working for him that day (owntracks workWindow reads server_config late_ask).
  When he is out, Payroll (clock_check_to) gets "Late punch-out: … nobody approved staying late". Next day the normal
  close-out applies again (a phone that never reported him leaving → closed at last seen).
- A clock the day-end close-out closed ('seen' / 'end' / 'notApproved') starts again from the phone once the man is kept late
  (back_on_job / app_switch; before, only a clock closed because he LEFT could start again — crew 5, 12/2).

## 19. Phone gives the app no location → the tracker's position counts (staging 12/8; sql/tracker_here_1208.sql)
- Incident 12/8: Christian Morales (crew 3, iPhone) at 13 Andover Rd. OwnTracks reported him 16 m from the pin every 5 min, but the
  phone answered "permission denied" to the Electrix web app (a home-screen web app has no Settings entry of its own; its
  location permission is Safari's). Punch page: "not at any job"; Punch in: "You need to be at the job site". Melvin the same.
- Rule (Baruch: "If the tracker has the location, why shouldn't he be able to punch in?" — 10 minutes confirmed):
  when the app cannot get a position (none / denied / unavailable / timeout) or its own fix is outside the fence, it asks
  `public.tracker_here()`. That returns only {site, at}: the job where his NEWEST tracker reading is inside the fence
  (near_m <= fence + min(acc,150 m), acc <= 150 m), taken AND received in the last 10 minutes; appClock people only.
  (12/9: for readings logged by the new owntracks function it answers `ot_reads.pick` — the job chosen by geofence.js, never a
  paused fence; older rows keep the rule above.)
- The job then shows on the punch card / green "on site (from your tracker)" box and he punches in himself — the tracker
  still never starts a man's day. The punch is a normal punch with `via:'tracker'` and no lat/lng; Payroll's punch notes
  say "on site by his tracker (phone gave no location)". Asked at most once a minute; confirmed again right before saving.
- Tracker not at the job, or reading older than 10 min → exactly the old behaviour (red box, "ask the office to clock me in").
- Same build: the "Auto punched out at … you left the site" note now shows only while that clock is open, left today and
  inside the 1-hour window (it used to stay for days at "0 min"), and is translated; the "blocked by Claude" help text is gone.

## One clock per man (STAGING 12/8 night — not live: sql/one_open_clock_1208.sql, staging app sync.js / index.html / p19.js, staging owntracks)
- Incident 12/8: Pato Co (crew 1). 2:15–3:38 PM his phone had almost no signal. The server (tracker) switched him to 25 Edgebrook
  at 2:37 PM (from 1:41). At 3:09 he opened the app at Edgebrook: the phone still showed "on the clock at 3 Jeffrey", he slid
  "switch here" → the phone made its OWN Edgebrook punch (in 3:00) from its old copy. It reached the server at 3:38 — and the
  server kept both. From then on two clocks ran (phone chain + tracker chain) until 7:22 PM, ~4 hours counted twice.
  Juan Jose the same evening: tracker 6:36 PM Edgebrook + phone 6:38 PM Edgebrook, both kept.
  The punch guard only checked who may write and late entries; it never looked at the man's other punches, and it does not
  run for the server's own writes.
- Rule now (Baruch 12/8 11 PM — "if the phone has the correct ones and the tracker didn't, the phone is the right one"):
  ONE clock per man, made by MERGING the two views in the database (trigger `records_guard_punch_one`, every writer: phone,
  background helper, owntracks, clock_tick, app_switch …). Not "the server always wins".
  1. Worked time is never lost: what is kept covers everything either side said (earliest start, latest end).
  2. Same job, overlapping or within 2 minutes → one punch. The copy that came second stays in the table as a removed row
     (`deleted`, `dupOf` = the punch it went into, `dupWhy`) and the kept punch gets a `hist` line "merged a duplicate from his phone/server".
  3. Different jobs for the same stretch → the stronger evidence gets the stretch: (a) a punch he made himself on his phone
     (no `auto`) beats an automatic one (`auto: phone/back`), and the end of a clock that an automatic switch closed counts as
     automatic; (b) two automatic ones → the job the tracker readings (ot_reads) put him inside; (c) unclear → saved first stays.
     A punch that starts while an earlier clock is still open is a normal switch: the earlier clock ends there.
  4. Disagreement on the JOB of more than 10 minutes in a day → the kept punch gets `jobCheck` → Payroll › To fix › "Check the job"
     (who, kept job + time, what the other side said, minutes; Fix opens his day, OK marks it checked). Same-job merges: no flag.
  5. Only clocks that started in the last 20 hours and in this pay week are ever changed. Owner / Payroll edits (with a reason)
     are left alone — the edit screen does NOT check overlaps. Fingercheck imports are never touched.
  6. A punch-out that arrives for a punch that was merged away goes to the punch it was merged into (`records_ac_punch_dup`).
- Phone: before a punch-in or a switch is made, when the phone had no server contact for 30 s, it first asks the server for
  his clocks of today (one small request, 2.5 s at most). Already on the clock at that job → "You are already on the clock at …",
  no new punch. No signal → no waiting: the punch is made on the phone as before and merged when it arrives. A merged punch
  is sent once, dropped on the phone, and the phone carries the server's clock (no "could not be saved").
- owntracks (staging copy): closes the old clock only if it is still open, and sends no "your clock switched" message when
  the database answers that the new punch was merged into one he already has.
- The phone itself never switches automatically — every phone punch is a tap/slide by the man (needs GPS or the tracker to
  put him at the job). The automatic ones are all made on the server (owntracks, app_switch from the app's sighting, back_on_job).
- Existing doubles are NOT repaired. List them with the read-only query at the bottom of sql/one_open_clock_1208.sql.
- How to read a case: `records_history` for the man's punches (removed rows with dupOf show what was merged where);
  `hist` on the kept punch (act merged / kept / trimmed / closed / extended / voided, by 'server').

## Geofence 12/9 — next-door jobs, small / rectangle fences, pause (STAGING 12/9 — not live: staging/geofence.js, staging app, staging owntracks, staging/sql/geofence_1209.sql)
- Incident 12/9: Luis Guillen (u20) worked in Highview Estates **Building 2** (t41, on his schedule) and both his clocks were
  filed under **Building 1** (t15); the office fixed them at 1:39 and 2:12 PM. Why (live records_history + ot_reads):
  1. 12:27 PM he punched in **himself** on the phone (not the tracker): the app offered the job whose PIN was nearest. Building 2's
     pin was then 19 m from Building 1's (41.3311,-74.157044 — on Building 1), fences 300 ft and 500 ft: he stood 73 m from
     Building 1's pin and 79 m from Building 2's → Building 1.
  2. 1:40 PM, 20 s after the office moved that clock to Building 2, the phone's one-tap card offered "Switch to Building 1"
     (same nearest-pin rule) and he slid it → a new Building 1 clock (transfer). The office fixed it again at 2:12.
  3. The tracker never corrected it: the server only looked at other jobs when he was OUTSIDE the job he was clocked in at,
     and with the 100 m minimum he was always "inside" Building 1. At 2:05 PM the office moved Building 2's pin 45 m east and set
     both to 150 ft; from 2:07 his readings were nearer Building 2, but nothing switched.
- ONE rule file for everything: **staging/geofence.js** (window.EXFence in the app; the owntracks function imports the same file —
  functions/owntracks/geofence.js is a link, deploy it with index.ts). The database reads what it decided (`ot_reads` columns).
  1. **Closest wins.** A reading inside more than one fence belongs to the job it is deepest inside, measured against each fence's
     own size (depth ÷ radius, or ÷ half the short side of a rectangle) = "closest to the centre" for equal fences; a big fence
     never swallows a small one. Never "the first found". Used by: punch card / one-tap, the job list's first choice, the
     "you're at a job" nag, "Job not on the list", owntracks location readings, tracker_here, oc_reads (one clock per man).
  2. **Next-door jobs** = fences that overlap or come within 400 ft (covering circle + the server's catch zone).
     Not on a clock: the last 3 readings within 10 minutes vote (weighted by accuracy).
     On the clock at A, readings now closer to next-door B: switch only after **10 minutes of readings in a row** (at least 3)
     closer to B, on average closer by more than the phone's own accuracy (capped at half the pins' distance). One reading never
     switches. B on his schedule (and A not) lets ONE less-sure reading for A pass inside the 10 minutes — a help, never proof.
     The new clock starts at the first of those readings (no drive time). Phone "enter" events for a job that has a next-door
     job are ignored — the readings decide. The 5-minute rule for unscheduled jobs and "scheduled job switches on the first
     report" stay exactly as before for jobs that are NOT next-door.
     App: the card keeps showing "On the clock at A" until its own readings (kept 30 min in memory only) meet the same rule;
     `app_here2` only switches next-door after the app saw him at B for 10 minutes in a row (`app_seen.since`).
  3. **Small fences**: sizes 50 / 75 / 100 ft added (150 / 300 / 500 / 1000 / 2000 kept). Under 150 ft and every rectangle are EXACT
     (no 100 m minimum) and the accuracy allowance is at most the fence's own size. A reading whose accuracy is worse than that size
     ("weak") never places him inside alone — only with another reading of the last 10 minutes (app: "Your GPS is not exact
     enough yet for this job (±N ft). Wait a moment or step outside…"). 150 ft and up: unchanged (server ≥ 100 m + acc ≤ 150 m;
     app fence + acc ≤ 150 ft).
  4. **Rectangles**: `sites.fence = {shape:'rect', w, l, angle}` (feet; angle = length turned clockwise from north), centred on the pin.
     Fence editor: Shape Circle / Rectangle, Width, Length, Turn. Phones get the smallest circle that covers it (at least 100 m)
     for wake-ups / enter / leave; the server decides inside from each reading with the exact rectangle. The map in the fence
     editor shows the fence and every next-door job's fence (blue dashed, with names).
  5. **Pause** (Baruch 12/9 3:31 PM): `sites.fencePause = {by, at, until}` — "Until tonight" (midnight New York) or "Until I turn it
     back on" (until null). While paused the job is never chosen by location (card, list, nag, tracker switch, tracker_here,
     pend_sweep, app_here2), its waypoint is withdrawn from the phones and stale "enter" events are ignored. A man can still pick it
     by hand: standing inside it still counts for that punch. The job he is already clocked in at is still followed (seen / left).
     Job page GPS line and the editor show "⏸ Fence paused" with Turn back on. Payroll › Today unaffected.
  6. Who may change pin / size / shape / pause: unchanged (canFenceEdit = Baruch, Shia, Miriam); the database guard now also
     protects `fence` and `fencePause`.
- `private.ot_reads` new columns (no position): `in_site` (job this reading alone is deepest in), `pick` (job by the rules — what
  tracker_here answers), `open_out` (m outside the open job's catch zone; away_confirmed uses it), `nb` ({job: m from its edge}).
  Logged through `public.ot_read2`; the function falls back to `ot_read` if the SQL is not applied yet.
- SQL: staging/sql/geofence_1209.sql (ot_read2, ot_recent, fence_paused, fence_nb, tracker_here, away_confirmed, pend_sweep,
  app_here2, oc_reads if present, guard_record +fence/fencePause). `private.fence_nb` mirrors geofence.js neighbors() — checked
  equal on all 493 nearby staging job pairs.
- Before release: Highview "Building 3 / B-4 / Building 5" (PDF-named jobs, upcoming, 500 ft) have pins within 14–82 ft of
  Building 1 — with the new rule they would grab men at Buildings 1 and 2. Pause them or fix their pins and sizes first.
  Pins of next-door jobs must be on the roof (placed by hand), not the street/address point.
- Tests: /tmp/gf/node/ot_test.mjs (server, mocked DB, 49 checks incl. today's case, 80 noise seeds), /tmp/gf/geofence_app.py (app).
