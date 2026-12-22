# 🏋️ Treinos Dashboard

**English** · [Português](README.pt-BR.md)

A personal dashboard for strength training. You upload the CSV exported by the [Hevy](https://www.hevyapp.com/) app,
and it keeps your whole history in **your own Google Sheet**, without duplicates, and shows how training is going.

It costs nothing to run: a static site on Vercel, Google Apps Script as the API and Google Sheets as the database.

![Overview screen with fictional demo data](docs/guia/img/visao-geral.png)

> This repository is public and holds only code and fictional data. Real workouts live in the owner's Google
> account, and `.gitignore` blocks `*.csv` and `*.xlsx`.

## Features

- **Overview**: workouts, volume, sets, weekly frequency, average duration and streak, for the last 4 weeks,
  12 weeks, 6 months or all time, compared with the previous period when there is enough history.
- **Charts**: weekly volume, sets, workouts or duration; sets per muscle group; a training calendar.
- **History**: every workout, searchable by workout or exercise name, with load, reps, RPE and set type.
- **Import with preview**: see what is new, updated or already stored before anything is written.
- **Muscle groups**: common exercises come classified; you classify new ones once and it is remembered.
- **Private**: reading also requires the password, not only writing.
- **Light and dark themes**, mobile first, installable on the phone's home screen.
- **Demo mode** with fictional workouts when no API is configured.

The interface is in Brazilian Portuguese.

## How it works

```
Phone / PC ──▶ Static site (Vercel) ──password──▶ Google Apps Script ◀──▶ Google Sheets
               Vite + plain JS + Chart.js              (Code.gs)      ──▶ Google Drive (original CSVs)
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

- **Volume** = load × reps, added over all sets except warm-ups. Load is used as logged in Hevy.
- **Weeks** run from Monday to Sunday.
- **Frequency** uses the days elapsed, so the unfinished current week does not lower the average.
- **Previous period** is compared up to the same point in time.

## Setup

You need a Google account, a GitHub account and a Vercel account, all free. The full walkthrough, in Portuguese,
is in the **[setup guide](docs/guia/GUIA-DE-SETUP.md)** ([PDF](docs/guia/Guia-de-setup.pdf)). In short:

1. Create a blank Google Sheet, open **Extensions → Apps Script** and paste [`apps-script/Code.gs`](apps-script/Code.gs).
2. In **Project Settings → Script properties**, add `APP_PASSWORD` with at least 10 characters.
3. Reload the sheet and run **🏋️ Treinos → Preparar e testar**. Accept Google's permissions. This creates the tabs
   and the backup folder.
4. **Deploy → New deployment → Web app**, execute as **Me**, access **Anyone**. Copy the URL ending in `/exec`.
   Anyone can reach the URL, but every request needs the password.
5. Import this repository on Vercel, set the `VITE_API_URL` environment variable to that URL, and deploy.
6. Open the site, sign in and import your CSV.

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
apps-script/Code.gs   API: password, CSV parsing, merge, Sheets and Drive
src/api.js            requests, saved password and local cache
src/stats.js          metrics (pure functions)
src/chart.js          weekly chart
src/demo.js           fictional workouts
src/views/            overview, history, import, settings
tests/                tests and the simulated Google services
docs/                 one file per delivery, plus the setup guide
```

## Privacy and security

- The API never returns workouts without the password, which is checked inside Apps Script.
- "Remember on this device" stores the password and a copy of the workouts in that browser. Use it only on your own
  devices; **Sair deste aparelho** (sign out) erases both. Without it, the password lasts until the tab is closed.
- Text from the CSV is never treated as HTML by the site or as a formula by the sheet.
- There is no limit on password attempts beyond a one-second delay, so use a long password you use nowhere else.

## Roadmap

1. ✅ Foundation: import, merge, password, overview, history, demo mode, CSV copies on Drive
2. Analysis: progress per exercise, estimated 1RM, records, selectable goals, insights and exercise suggestions
3. Automation: configurable weekly reminder by email and Telegram, weekly backup to a private GitHub repository
4. Extras: cardio, body weight and measurements
5. Optional: AI analysis

Each delivery is a pull request with a file in [`docs/`](docs/).
