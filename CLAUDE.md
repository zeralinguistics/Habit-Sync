# Habit Sync: notes for whoever works on this next

A personal, phone-first fitness game for one person (food, workouts, rehab, water, sleep, weight) in a *Solo Leveling* style.
Goal in the app: 84 kg to 70 kg, 28 half-kilo gates, bosses at 80, 76, 72 and 70 kg, camp weeks after each boss.
The owner uses an Android phone with Samsung Health and follows a physio-guided knee and lower-back rehab plan.

## Where things are

* `prototype/` is the whole app. Vanilla JS on one `window.HS` namespace, no framework, no build step except `build.py`.
  * `js/engine.js`, `js/engine-plus.js`, `js/nutri.js`: state, rules, events, nutrients and the energy balance. No DOM access. The UI subscribes with `E.on(name, fn)`.
  * `js/ui-*.js`: screens and sheets. Clicks are delegated: `data-a="name:arg"` calls `HS.ui.act.name(arg, element)`. `css/v7.css` is the rounded, chunky skin of the other screens; `css/v8.css` is the version 0.8 Today screen. **`ui-today.js` and `ui-session.js` must load after every other `ui-*.js`** (they replace `U.views.home`, `U.gymSheet`, `U.rehabSheet`, `A.water`): the order in `index.html` matters.
  * Today (`ui-today.js`): a slim top bar (name, level, streak chip), the shadow hunter inside a halo of three rings (Move cyan, Fuel amber, Recover violet, from `E.rings()`), today's session and one big button (the next move), four chips (check-in, meals, protein, water), and Ate, Burned, Gap. The session (`ui-session.js`) has no per-exercise logging and no timers: Start, Finish lifts, then the rehab cooldown. A skip, pain day or rest day is reversible (`E.reopenDay`, the Undo bar, "Take it back").
  * Logging a meal (`U.plateSheet` in `ui-sheets.js`): one compact total (kcal, protein, two thin bars), the shortcut chips (copy last meal or yesterday, mess plate, usual foods, saved meals), one row per food with a half-serving minus and plus, tap the name for the gram ruler, search or type below. Done is quiet: the sheet closes and one line says what was logged (no overlay).
  * `js/engine-v8.js`: the free-days streak, the three rings, sports (badminton, swimming), the energy line (Burned is Samsung's active kcal or our estimate, never missing), food shortcuts that learn (usual foods, copy last meal, saved meals, mess plate), ranked lift picks, the daily chest (`E.chestReady`: it is offered as soon as three pillars are lit) and the automatic settling of days (there is no Clear the day button and no bonus-quest or weekly-goal entry on Today; the old engine code and sheets remain but nothing leads to them).
  * Version 0.9 (Stage 2) adds `js/engine-insight.js` (no DOM): `E.tdee` (measured daily energy use from the log and the weight trend), `E.gapPlan`, `E.weeklyEnergy`, `E.plateau`, `E.healthAreas` / `E.healthNutrients` (nutrients by body area), `E.statsNorm` (the four stats on one scale, `STAT_PACE`), `E.rankInfo()` (rank ladder E to S and levels to the next), `E.weekDays()` / `E.weekPillars()` (the last seven days and their pillars) and `E.statToday()` (which stat today's habits fed). `js/ui-insight.js` (loads last) draws the Energy sheet (`A.energy`) and the Health tab; it opens with `U.healthTab()`, and `U.healthSheet` stays the Samsung Health sheet from `ui-health.js`. `js/ui-hunter.js` (after `ui-armory.js`) replaces the Hunter tab (`U.views.armory`) with one screen that never scrolls (`#screen.fitx`), plus `U.gearSheet(slot)` and the Realm sheet (`A.realms`). `ui-path.js` is the Journey (chart and gates kept, `.jx-*` week rings, Real burn, Health, one `.mn-list`) and the weekly report (`U.reportSheet`, "Your week"). `ui-forge.js` is Settings: one `.mn-list` with no icons that fits one screen. Their styles are in `css/v9.css`. The dock has five tabs: Today, Hunter, Journey, Health, Settings. The UI says XP, never aura (the saved field is still `S.aura`).
  * `js/lifts.js` is the ranked exercise library: only S, A and B lifts from Jeff Nippard's best-and-worst videos, grouped by muscle and part (shoulders: front, side, rear delts). Timestamps are the videos' own chapter times (read from YouTube); the tier letters come from write-ups of the videos and a lift with `chk:1` is one where those disagree. `js/figures-lifts.js` draws each lift's looping outline, `js/joint.js` holds the 10-minute joint routines.
  * `js/nutri-data.js` is GENERATED (IFCT 2017 foods and recipes, 26 nutrients per 100 g) by `tools/nutrition/build_nutrition.py`: never edit it by hand, edit `ingredients.py` / `recipes.py` and rebuild. `tools/nutrition/REPORT.md` lists every dish with its old and new value and the plausibility warnings.
  * `js/widget-art.js` draws the home-screen widgets as PNGs on a canvas, `js/widget.js` sends them to the Android plugin `HabitWidget` (`app/android/.../HabitWidgetPlugin.java`, `StreakWidget`, `WeekWidget`, `TodayWidget` only show the image). The Today picture keeps a clear corner for the native +250 ml button (`BTN` in `widget-art.js` and `widget_today.xml` hold the same size and margins: change both or the button covers text). Each widget has its own layout that already holds an empty picture (`drawable-nodpi/widget_blank_*.png`, `widget_preview_*.png` are generated from `HS.widgetArt.blank()` and `sample()`), so nothing is laid over a widget the app has not drawn yet.
  * `js/content.js` (items, realms, goals, voice lines, daily targets, supplements), `js/data.js` (food layer, mess menu, rehab plan, default routine), `js/fx.js` (sound, haptics, particles, themes), `js/avatar.js`, `js/health.js`, `js/notify.js`, `js/native.js`, `js/pwa.js`.
  * `build.py`: `--pages docs` (web build for GitHub Pages), `--native app/www --build N` (Android assets), default (standalone files in `dist/`).
* `app/` is the Capacitor 8 Android shell. CI (`.github/workflows/android.yml`) builds and signs the APK and publishes it to the `android-latest` release.
* `docs/` is the built web site (a workflow keeps it current). Never edit it by hand; run `python3 prototype/build.py --pages docs`.
* State lives in `localStorage` key `habitsync.proto.v4` (schema 5). `migrate()` in `engine.js` repairs old or damaged saves field by field.

* Version 0.9 review rounds (see `/mnt/project-files/habit-sync/stage2-decisions.md` when it exists):
  * XP for a pillar or a first activity is paid once a day (`d.pPaid`, `d.wPaid`, `d.aPaid`); a pillar can go dark again when food or water is taken back (`E.recheckDay`). Changing the streak goal or a target goes through `E.keepClaims(fn)`, so a moved run start never pays a milestone twice.
  * The meal sheet scrolls as one area (`.pscroll`), its meal switcher sits in the sheet header (`.pmeal`), and closing it any way (×, scrim, back) settles the plate (`U.settlePlate`); the rehab sheet does the same with `U.settleRehab`. `U.mealOpen` picks the meal to open. Removing a food, a saved meal, a skip or water has an Undo (`U.undoToast`), which sits above the sheet's buttons while a sheet is open.
  * Settings numbers are saved on change and kept inside `LIM` in `ui-forge.js`; `migrate()` also repairs damaged numbers, weights, saved meals, food amounts and reminder times.
  * Reminders include a 4 pm water check (`notify.js` SLOTS) and skip lunch or dinner when that meal is already logged or skipped.

## Run the checks

```
node prototype/test/insight.js                        # energy, health, rank, week and stat helpers, no browser
node prototype/test/calories.js                       # food table (Atwater, USDA/IFCT anchors, every mess dish has a row) and workout calorie formulas, no browser
PLAYWRIGHT_PATH=<playwright module dir> CHROME=<chrome binary> node prototype/test/e2e.js /tmp/   # ~300 checks, ~13 min
PLAYWRIGHT_PATH=... CHROME=... node prototype/test/pwa.js /tmp/                                   # offline and install
node prototype/test/shots.js /tmp/shots/              # screenshots of every tab at 390x844, 360x640, 320x568 and a fit line per screen (CI job `shots`; SHOTLOG=1 also prints each one into the log)
```

The tests pin the page clock to Monday 5 Oct 2026 12:30 and mock the native plugins. Add a regression check for every bug fixed.

## Decisions that must not be undone

* **No body shaming, ever.** Teasing (Off / Playful / Savage) only targets a skipped habit. A test scans every voice line for body words.
* **No promised recovery timeline.** The rehab moves are the physio's written list plus general cues. The pain traffic light (green 0 to 3, amber 4 to 5, red 6+ or any sharp pain) is a proposal for the physio to confirm, and the roadmap is a draft. Jefferson curl is left out on purpose. Squat and deadlift are capped at 30 to 40 kg by the owner.
* **No disclaimers in the app.** The owner asked for it simple: no caveat banners, source notes, "estimate" notes, accuracy explanations or advice paragraphs on any screen. Keep the honesty here and in `tools/nutrition/REPORT.md`, not in the UI. Short functional lines stay (a pain red or sharp-pain stop line, the penalty line before a skip, the 40 kg cap warning).
* **Real penalties:** a skipped session costs aura and starts fatigue (half aura, level locked until training). Pain days and one rest pass a week are never punished. Rest on demand is the pass or a pain day, not a relabel.
* **Gear is earned, never bought.** Realms change the whole UI at boss gates.
* **Training is a rotation, not a calendar.** Push, Pull, Legs, Rest repeat in that order and the pointer (`S.rot.i`) moves only when a session is finished (a rest day moves it when the day passes). A missed session stays due. Rest days are cardio days (walking and running, `E.completeCardio`), never punished and never move the rotation. `S.cycles` only reads days from before the rotation existed.
* **Rehab follows the session:** Push gets Day 1, Pull Day 2, Legs Day 3. One-sided moves (`{sides:'each'}`) are done and counted per side. Knee to chest is 30 s per leg; the physio confirmed it, although the printed sheet says 10 s.
* **Rehab is the cooldown, one merged routine.** After the lifts the guided player runs the physio's daily block, then that session's Day 1/2/3 work, then the 10-minute joint routine from the owner's Joint Resilience Programme (Push alternates left shoulder and left wrist, Pull is the lower back, Legs the right knee, a rest day a symptom check). The physio's plan is never changed, only added to. The day counts once the daily block is done; the rest is bonus. Amber or red from the pain check holds the joint work back.
* **The protein backup is the owner's Yogabar Pro Clean Plant Protein** (38 g scoop, 153 kcal, 25.3 g protein from a retailer listing; carbohydrate and fat are an estimate). Replace it with the label values if they differ.
* **Food numbers come from a source you can name.** IFCT 2017 rows or recipes built from them (tiers A, B), typical pack or restaurant values (C), and the owner's own labels (L). Vitamin D counts only from animal foods, B12 is not in IFCT and is not shown. Mess dishes are estimates (15 to 25 percent): do not claim more in the data, but the UI does not carry a caveat.
* **The streak is the daily spark:** 3, 4 or 5 of six pillars (check-in, fuel, protein, move, rehab, water) light the day. **Two free days in any seven:** the first two missed days in a rolling week neither add nor break; the third ends the run. Pain days and the rest day are protected. Shields are gone (an old shield day still reads as protected, so no old streak is cut short). The same six pillars are the day's score when it is cleared (`E.dayStatus`, `d.score` is 0 to 6; 3 or more is a good day, the chest is rare at 3 or 4 and epic at 5 or 6); staying inside the calorie window is a +80 aura bonus on top, not a pillar. Days cleared before 0.6 keep their old score out of 4.
* **Calories burned are net of resting energy** (ACSM treadmill equations, `E.burnEst`) and are information only: the calorie target already includes training, so the app says not to eat them back. Samsung Health active kcal reads generous; it is shown beside the estimate, not instead of it. `E.energyVerdict` compares the log with the weight trend.
* The day ends at 3 am (`cfg.dayStart`): `E.dkey()` and `E.nowMin()` are shifted, so clearing the day at 1 am belongs to yesterday.

## Rules worth keeping

* Saved data must survive every version: add fields in `blank()`, repair old data in `migrate()`, never rename or drop. Judge the *saved* value in `migrate()` (a default filled in earlier must not hide an old field).
* Never change the Capacitor `appId`, `server.androidScheme` or the signing key (`app/android/app/habit-sync.keystore`): it would orphan installed data or block updates. The key is committed in a public repo on purpose (so builds on any machine can update each other); move it to Actions secrets if that ever matters.
* Anything destructive needs a deliberate second tap (`armed()` in `ui-forge.js`) and an undo copy (`E.snapshot()`).
* Gates are a high-water mark; the ladder is anchored on the goal weight; the rest pass belongs to the week of the day it covers; a day settled in the past keeps the session it had (`d.plan`, `d.sess`).
* Celebrations go through `U.cele(...)` so they queue and never stack. A plain `U.render()` is quiet (no entrance animation); `U.render(true)` plays it.

## What is verified and what is not

Verified by automated checks and several adversarial review passes: all game rules, migration from older saves, backups and undo, offline PWA from a sub-path, layouts at 320 to 390 px, the Android CI build, and the Health Connect call shapes against the plugin's own source.
Not verified on a real phone: Samsung Health data through Health Connect (walks and runs as workouts, heart rate, floors), notification delivery, haptics and sound in the Android WebView, the home-screen widgets (the Java and XML compile only in CI; the images are drawn and checked in the browser), and GitHub Pages hosting (the owner must enable it in the repository settings).
