# 🏋️ Treinos Dashboard

**English** · [Português](README.pt-BR.md)

A personal dashboard for strength training. You upload the CSV exported by the [Hevy](https://www.hevyapp.com/) app,
and it keeps your whole history in **your own Google Sheet**, without duplicates, and shows how training is going.

It costs nothing to run: a static site on Vercel, Google Apps Script as the API and Google Sheets as the database.

![Overview screen with fictional demo data](docs/guia/img/visao-geral.png)

![Insights screen with fictional demo data](docs/guia/img/insights.png)

> This repository is public and holds only code and fictional data. Real workouts live in the owner's Google
> account, and `.gitignore` blocks `*.csv` and `*.xlsx`.

## Features

- **Overview**: workouts, volume, sets, weekly frequency, average duration and streak, for the last 4 weeks,
  12 weeks, 6 months or all time, compared with the previous period when there is enough history.
- **Charts**: weekly volume, sets, workouts or duration; sets per muscle group; a training calendar.
- **History**: every workout, searchable by workout or exercise name, with load, reps, RPE and set type.
- **Import with preview**: see what is new, updated or already stored before anything is written.
- **Exercises** as cards grouped by muscle, with current load and trend. Inside each one, the progress of every exercise (estimated 1RM, load, volume, reps), best marks and records.
- **Planned workouts**: already built from your history (push, pull, legs…). Edit, duplicate, delete or create others, with
  sets, reps, rest and notes. Each exercise shows what you did last time.
- **Database of over 300 exercises in Portuguese**, searchable by name (in English too), muscle or equipment, plus custom exercises,
  with a warning when a similar one already exists.
- **How to do it**: start and end positions, muscles worked and steps in Portuguese for over 50 exercises, drawn in code
  for this project. The others show the muscle worked.
- **Records per rep count**: your heaviest load at each number of reps, plus your best set by volume.
- **Monthly report**: workouts, volume, sets, reps, time, records and muscle distribution, compared with the previous
  month.
- **Calculators**: 1RM with the estimated load for 1 to 12 reps, plates for each side of the bar, and warm-up.
- **Muscle distribution** by sets or volume, with each group's share and the change since the previous period.
- **Goals**: choose hypertrophy, strength, weight loss or conditioning, days per week, available equipment and joints
  to spare. Targets and suggestions follow your choice, and the weekly goal shows on the overview.
- **Insights**: when to add load, stalled exercises, muscle groups below target, imbalances and frequency, each with
  the numbers behind it.
- **Exercise suggestions** for what is missing in your training, filtered by your equipment and limitations.
- **Weekly reminder** by email, Telegram or both, on the day and time you choose, with a second one the next day.
  Skipped if you imported in the previous 5 days.
- **Weekly backup** to a private GitHub repository, as a CSV the site itself can import back.
- **Muscle groups**: common exercises come classified; you classify new ones once and it is remembered.
- **Private**: reading also requires the password, not only writing.
- **Light and dark themes**, mobile first, installable on the phone's home screen.
- **Demo mode** with fictional workouts when no API is configured.

The interface is in Brazilian Portuguese.

## How it works

```
Phone / PC ──▶ Static site (Vercel) ──password──▶ Google Apps Script ◀──▶ Google Sheets
               Vite + plain JS + Chart.js              (Code.gs)      ──▶ Google Drive (original CSVs)
                                                          │ checks the time every hour
                                                          ├──▶ Email and Telegram (reminder)
                                                          └──▶ Private GitHub (weekly backup)
```

### Merge rules

A workout is identified by its **start date and time**, so two workouts on the same day are both kept.

| Situation | Result |
|---|---|
| Start time not in the history | The workout is added |
| Same start time, different content | The CSV version replaces the whole workout |
| Same start time, same content | Nothing changes |
| Workout in the history but not in the CSV | It is kept |
| New workout similar to one on the same day that is missing from the CSV | The preview asks whether you changed its start time, and replaces the old one only if you tick it |

The original CSV is saved to Drive **before** the sheet is touched. If that fails, nothing is written.
If any row cannot be read, the whole import stops with a message instead of importing part of the file.

### Metrics

- **Volume** = load × reps, added over all sets except warm-ups and assisted exercises, where the load is the machine's
  help.
- **Weeks** run from Monday to Sunday.
- **Frequency** uses the days elapsed, so the unfinished current week does not lower the average.
- **Previous period** is compared up to the same point in time.
- **Estimated 1RM** uses the Epley formula, load × (1 + reps / 30), only for sets of up to 12 reps.
- **Record**: beating your own best load, estimated 1RM or reps (with no load, or at the top load in sets above 12 reps).
  The first time is the starting point.
- **The current month** is compared with the previous one up to the same day and time. If the history does not cover the
  previous month, there is no comparison.
- **Warm-up** uses Hevy's default sequence: 40% × 5, 60% × 5 and 80% × 3.

### Insight rules

Everything is computed by fixed rules in [`src/insights.js`](src/insights.js), with no AI and no cost.

| Insight | Condition |
|---|---|
| Add load | In the last workout, 2 or more sets at the top load, all at or above the top of the goal's rep range; or all within it at RPE 7 or less, without having lowered the load |
| Load too high for the goal | Same, with all sets below the bottom of the range |
| Stalled or dropping | 5 or more workouts of the exercise over 4 weeks, with no new best in the last 3: not in load, estimated 1RM or reps at the top load. "Dropping" when the mark falls more than 5% |
| Few sets / many sets | Weekly average below the target, or direct sets more than 20% above it |
| Imbalance | Chest vs. back, or quadriceps vs. hamstrings, with twice the direct sets or more |
| Frequency | Weekly average at or above the goal, or at least 0.5 below it. Also warns after 7 days without training, and after 14 pauses the other advice, averages and suggestions |

Load and stall advice covers exercises done in the last 28 days and does not apply to assisted ones, where the load is
the help. RPE is used when present but never required.

Weekly averages use up to 4 complete weeks and need at least 2. Muscles that assist in an exercise count half a set.

| Goal | Reps per set | Weekly sets, large groups |
|---|---|---|
| Hypertrophy | 6 to 12 | 10 to 20 |
| Strength | 3 to 6 | 8 to 15 |
| Weight loss | 8 to 15 | 8 to 15 |
| Conditioning | 12 to 20 | 6 to 12 |

Biceps, triceps, calves, abs and glutes use 60% of these sets. These are common starting points, not rules, and this
project does not replace professional advice.

## Setup

You need a Google account, a GitHub account and a Vercel account, all free. The full walkthrough, in Portuguese,
is in the **[setup guide](docs/guia/GUIA-DE-SETUP.md)** ([PDF](docs/guia/Guia-de-setup.pdf)). In short:

1. Create a blank Google Sheet, open **Extensions → Apps Script** and paste [`apps-script/Code.gs`](apps-script/Code.gs).
2. In **Project Settings → Script properties**, add `APP_PASSWORD` with at least 10 characters.
3. Reload the sheet and run **🏋️ Treinos → Preparar e testar**. Accept Google's permissions. This creates the tabs
   and the CSV folder, and turns on the hourly check for the reminder and the backup.
4. **Deploy → New deployment → Web app**, execute as **Me**, access **Anyone**. Copy the URL ending in `/exec`.
   Anyone can reach the URL, but every request needs the password.
5. Import this repository on Vercel, set the `VITE_API_URL` environment variable to that URL, and deploy.
6. Open the site, sign in and import your CSV.
7. In **Configurações** (settings), save the reminder email. Optional script properties: `TELEGRAM_TOKEN` for Telegram,
   `GITHUB_TOKEN` and `GITHUB_REPO` for the backup (parts 9 and 10 of the guide).

After changing `Code.gs`, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## Development

Requires Node 22 or later.

```bash
npm install
npm run dev       # demo mode if .env has no VITE_API_URL
npm test          # unit tests, including Code.gs against simulated Google services
npm run build
```

To try the full flow without Google, run the real `Code.gs` on a local simulated API, held in memory:

```bash
node scripts/fake-api.js                              # password: senha-de-teste
VITE_API_URL=http://localhost:8787 npm run dev        # in another terminal
```

```
apps-script/Code.gs   API: password, CSV parsing, merge, Sheets, Drive, reminder and backup
src/api.js            requests, saved password and local cache
src/stats.js          metrics (pure functions)
src/progress.js       progress and records per exercise
src/calculators.js    1RM, plates and warm-up
src/insights.js       insight and suggestion rules
src/goals.js          goals, targets and preferences
src/catalog.js        known movements and exercises to suggest
src/library.js        exercise database, search and similar names
src/workouts.js       planned workouts and those derived from history
src/body.js           muscle drawings
src/figure.js         jointed figure and equipment used in the exercise drawings
src/moves.js          start position, end position and steps of each exercise
src/chart.js          charts
src/ui.js             shared interface pieces
src/demo.js           fictional workouts
src/views/            overview, exercises, workouts, exercise picker and form, insights, history, report, calculators, import, settings, reminder and backup,
                      muscle distribution
tests/                tests and the simulated Google services
docs/                 one file per delivery, plus the setup guide
```

## Privacy and security

- The API never returns workouts without the password, which is checked inside Apps Script.
- "Remember on this device" stores the password and a copy of the workouts in that browser. Use it only on your own
  devices; **Sair deste aparelho** (sign out) erases both. Without it, the password lasts until the tab is closed.
- The Telegram and GitHub tokens stay in the script properties; the site only knows whether they exist.
- The reminder email address is kept in your sheet. Messages carry no workouts, only the last import date and the link.
- The bot only writes to whoever opens the connection link generated by the site.
- The backup holds the full history and is only sent if the repository is private.
- Text from the CSV is never treated as HTML by the site or as a formula by the sheet.
- There is no limit on password attempts beyond a one-second delay, so use a long password you use nowhere else.

## Roadmap

1. ✅ Foundation: import, merge, password, overview, history, demo mode, CSV copies on Drive
2. ✅ Analysis: progress per exercise, estimated 1RM, records, selectable goals, insights and exercise suggestions
3. ✅ Automation: configurable weekly reminder by email and Telegram, weekly backup to a private GitHub repository
4. Hevy statistics:
   - ✅ 4a: records per rep count, 1RM, plate and warm-up calculators, muscle distribution, monthly report
5. From tracking to logging, to eventually replace Hevy:
   - ✅ 5a: exercises as cards grouped by muscle
   - ✅ 5b: exercise database, custom exercises, planned workouts and muscle drawings
   - ✅ Exercise drawings, first part: start, end and steps for over 50 exercises
   - Your own photos on exercises, stored on Drive
   - 5c: start a workout, with timer, notes, RPE, cardio and offline use
   - 5d: profile, body weight, measurements, calories and sending to Apple Health
6. Optional: AI analysis

## Credits

The exercise database was selected and translated from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), whose
data is in the public domain. Its photos are not used, because their origin is not guaranteed.

Each delivery is a pull request with a file in [`docs/`](docs/).
