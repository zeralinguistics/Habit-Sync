# Habit Sync

A personal fitness game for one person: food, workouts, rehab, water, sleep and weight, wrapped in a *Solo Leveling* style
character that levels up as you do the work. No account, no server, no ads. **Everything is stored on your phone.**

The goal is built in: 84 kg to 70 kg in 28 half-kilo gates, five realms, four boss gates (80, 76, 72, 70 kg) and a camp week after each boss.

## Get it on your phone

| Way | What you get | How |
| --- | --- | --- |
| **Android app (APK)** | Samsung Health sync (steps, distance, floors, active calories, heart rate, sleep, weight, walks and runs), home-screen widgets, reminders, backup through the share sheet | Open the [latest release](../../releases/tag/android-latest) on the phone, download `habit-sync.apk`, open it, allow "install unknown apps" once. Each new build installs over the last one and keeps your data. The app tells you in the Forge when a newer build is out. |
| **Web app (PWA)** | Same game, works offline, install it from the browser menu ("Add to Home screen") | After enabling GitHub Pages (below) open <https://zeralinguistics.github.io/Habit-Sync/> on the phone. |

**Enable the web app once:** repository Settings, Pages, "Deploy from a branch", choose this branch and the `/docs` folder, Save.
A workflow keeps `docs/` rebuilt after every change, so the page is always current.

## Your data

* Stored in the app's own storage on the device (`localStorage`, key `habitsync.proto.v4`). The app asks the browser to keep it persistent.
* **Settings, Backup and data** has: save a backup file (share it to Drive or WhatsApp), restore from a file or from pasted text, restore the automatic daily copy, and undo the last reset or restore.
  If a save ever cannot be read, the app keeps the unreadable text aside and falls back to the automatic copy.
  Save a backup every few weeks. Settings shows a gold dot when one is overdue.
* History older than 120 days is compacted to daily totals, so the app can run for years inside storage limits.
* Nothing is sent anywhere. Samsung Health access is read-only.

## What is in the game

* **Today**: three dials (Recovery, Strain, Sleep; tap one for what it means and what to do), the hunter, one big button for the next move, four chips (check-in, meals, protein, and a water bottle that fills) and a line for what you ate, burned and are under by. Recovery is worked out from last night's sleep, how hard yesterday was, your pain check and, when Samsung shares it, your resting heart rate. Badminton, swimming and walks are one tap away.
* **Daily streak**: light 3, 4 or 5 of six pillars (check-in, fuel, protein, move, rehab, water) to keep the flame. Two free days in any seven neither add nor break it. Pain days and the rest pass never break it. The daily chest opens the moment three pillars are lit.
* **Training rotation**: Push, Pull, Legs, Rest, then again, by what you finish, not the weekday. A missed session stays due. A skip, a pain day or a rest day tapped by mistake is one tap to take back.
* **The session**: no timers and no per-exercise logging. Start, finish the lifts, then the rehab cooldown. Lifts come from Jeff Nippard's best-and-worst videos (S, A and B tiers only), grouped by muscle and part, each with a moving outline and a link to its place in the video.
* **Nutrition**: 231 foods from the Indian Food Composition Tables 2017 with 26 nutrients each, the printed mess menu (December 2026), a protein backup for short days, and your own foods from a label. Logging learns: your usual foods per meal, copy the last meal or yesterday, saved meals, and today's mess plate in one tap. `prototype/tools/nutrition/REPORT.md` shows every dish and its numbers.
* **Home-screen widgets** (Android): Streak, Streak week and Today, drawn by the app.
* **Hunter**: your build on one screen. The hunter and level bar, a loadout of seven slots (tap one to change it; the realm is a link beside it), the four stats in one row with the weakest named and what grows it, and the two pieces of gear closest to unlocking. 37 pieces of gear (hood, body, eyes, weapon, aura, companion, title) unlock by doing the work and are never bought.
* **Journey**: one page. The trend weight and its chart, the gates and bosses as one rail, this week as seven day rings, and the weekly report: four tiles (calories burned, average gap, sleep, recovery), protein, water and sessions, the best and toughest day and one thing to change next week.
* **Health**: one screen of nutrients grouped by body area (rings), for today so far or the last seven days. Logging a food or a supplement moves the bars at once, and the lowest one comes with what to add. The day's supplements are one tap.
* **Settings**: seven rows that fit the screen (daily targets, training routine, reminders, Samsung Health, look and sound, backup and data, and More for the protein backup, rules, mess menu, widgets and how it works). Reminders each have their own title and icon and open the screen they are about.
* **Realms**: each boss gate opens a new realm that changes the colours, backdrop and weather of the whole app.
* **Penalties are real**: skipped sessions cost XP and cause fatigue (half XP, level locked until you train). Pain days and one weekly rest pass are never punished.
* **Teasing** (Off, Playful, Savage) only ever targets a skipped habit, never the body.
* **Rehab**: the cooldown after the lifts. The external physio's list matched to the session (Push Day 1, Pull Day 2, Legs Day 3) plus a 10-minute joint routine for the day, one-sided moves done on each side, a guided session with a moving outline and hold timers, and a pain traffic light that holds the strength work back after an amber or red day.
* **Plan**: the campaign sheet shows every gate with a date, calories per realm, camp weeks, and the weekly report adjusts advice to the real trend.

## Develop

```
python3 prototype/build.py                  # dist/habit-sync.html and a fragment for sandboxed hosts
python3 prototype/build.py --pages docs     # the installable web build (CI does this on every push)
python3 prototype/build.py --native app/www # the folder the Android shell wraps
node prototype/test/calories.js             # food table and workout calorie checks, no browser
node prototype/test/insight.js              # energy, health, rank, week and stat helpers, no browser
node prototype/test/e2e.js /tmp/            # end-to-end checks (Playwright + Chromium)
node prototype/test/pwa.js /tmp/            # offline and install checks
node prototype/test/shots.js /tmp/shots/    # screenshots of every tab at three phone sizes, and a fit check
```

Layout: `prototype/js` (engine, engine-plus, nutri, content, ui-*, avatar, fx, health, notify, widget), `prototype/tools/nutrition` (builds the food table), `prototype/css`, `prototype/test`,
`app/` (Capacitor Android shell), `.github/workflows` (ci, pages, android).

Rules worth keeping when changing things:

* Saved data must survive every version: add fields in `blank()` and fix old data in `migrate()` in `engine.js`, never rename or drop.
* The engine (`engine*.js`) has no DOM access. The UI listens to its events (`E.on('gate', ...)`).
* Celebrations go through `U.cele(...)` so they queue and never stack.
* Android builds use one fixed signing key (`app/android/app/habit-sync.keystore`) so updates install over each other. It is a personal key, not a store key.
* Never change the Capacitor `appId`, `server.androidScheme` or the signing key. Doing so orphans the data stored in the installed app or blocks updates over it.
* Samsung Health and reminders can only be verified on a real phone. Tests use mocked plugins.
