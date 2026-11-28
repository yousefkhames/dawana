<p align="center"><img src="docs/logo.svg" width="96" alt="Dawana logo"></p>
<h1 align="center">Dawana | دواؤنا</h1>
<p align="center"><b>Who gives which dose, and when.</b><br>A shared medication timeline for families caring for elderly relatives.</p>
<p align="center"><a href="https://yousefkhames.github.io/dawana/"><b>Open the live demo</b></a> &middot; Arabic and English &middot; works on a phone</p>

<p align="center">
<img src="docs/shots/today.png" width="19%" alt="Today timeline">
<img src="docs/shots/log-dose.png" width="19%" alt="Log a dose">
<img src="docs/shots/reminders.png" width="19%" alt="Reminders">
<img src="docs/shots/today-ar.png" width="19%" alt="Arabic right-to-left view">
<img src="docs/shots/log.png" width="19%" alt="Dose log">
</p>

## Screenshots

Captured from the live site (https://yousefkhames.github.io/dawana/).

<p>
  <img src="docs/screenshots/live-desktop.png" alt="dawana desktop view" width="640">
  <img src="docs/screenshots/live-mobile.png" alt="dawana mobile view" width="200">
</p>

## The problem

When three siblings look after a grandmother and a grandfather, the questions repeat all day. Did anyone give the morning tablet? Whose turn is the evening eye drop? Dawana is one shared page that answers them: every dose, who is meant to give it, and whether it was given.

## Features

- **Today timeline** grouped into morning, midday, evening and night, with a progress ring and a seven-day strip.
- **Per-dose assignment.** Each dose time is assigned to a caregiver. Filter the day to one caregiver's doses.
- **Dose log.** Mark a dose taken or skipped, choose who gave it and when, add a note, undo mistakes.
- **Reminders view.** Missed or late doses, what is coming in the next 24 hours, and the load per caregiver today. Optional browser alerts while the tab is open.
- **Flexible schedules.** Several times a day, chosen weekdays, start and end dates, pause and resume.
- **Heads-up on same-time doses** for one person (a note to check with the doctor or pharmacist, never advice).
- **History.** 7 day, 30 day or all-time log, CSV export, JSON backup and restore, printable day sheet.
- **Arabic and English** with full right-to-left layout, Arabic digits, mobile-first design.
- **Installable and offline.** A service worker caches the app after the first visit, so it opens and works without a connection and can be added to the home screen.

## Tech

Plain HTML, CSS and JavaScript. No framework, no build step, no server, no tracking. Data lives in the browser's `localStorage`.

- `logic.js`: schedule, status, reminder, CSV and validation logic (pure, unit tested)
- `app.js`: rendering and events; all user text is HTML-escaped
- `i18n.js`: English and Egyptian Arabic strings

```bash
npm install          # only needed for the browser test
npm test             # 17 unit test groups
python3 -m http.server 8123 &
npm run e2e          # real Chrome click-through (22 checks)
npm i puppeteer-core && node tests/flow.js http://localhost:8123/   # data flow: backup, erase, restore, hostile and invalid files, replace prompt (13 checks)
```

## Honest limits

- **Not medical advice.** Dawana never recommends doses, checks interactions or replaces a doctor. Strength is free text you copy from the label.
- **Data is per browser.** There is no account and no sync. Two relatives using two phones see two separate lists. Use Back up and Restore to move data, or share one device.
- **Reminders only work while the page is open** in a tab. Nothing runs in the background and nothing is sent to anyone.
- The GitHub Pages site is a **demo host**, not a service. Do not rely on it for critical care without your own copy and backups.
- Clearing browser data erases the list.

## License

MIT. See [LICENSE](LICENSE).


## Demo / portfolio project

Static GitHub Pages site. Data stays in your browser. Sample data is fictional and results are not professional, legal, medical or financial advice.

By Yousef Khames · من تطوير يوسف خميس
