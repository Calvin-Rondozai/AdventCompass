# AdventCompass

[![CI](https://github.com/Calvin-Rondozai/AdventCompass/actions/workflows/ci.yml/badge.svg)](https://github.com/Calvin-Rondozai/AdventCompass/actions/workflows/ci.yml)
![platform](https://img.shields.io/badge/platform-Android-blue)
![expo](https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo)
![offline](https://img.shields.io/badge/offline--first-yes-brightgreen)

**Current release: 1.1.0** (Android, package `com.rondozaicalvin.adventcompass`). An iOS
build is on the roadmap; this release is Android-first.

- [Google Play](https://play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass)
- [README](README.md)
- [DEV_MODE.md](DEV_MODE.md)
- [LICENSE (Apache 2.0)](LICENSE)
- [Terms of Use](https://calvin-rondozai.github.io/AdventCompass/terms.html)
- [Privacy Policy](https://calvin-rondozai.github.io/AdventCompass/privacy.html)

AdventCompass is an offline-first companion for Seventh-day Adventists: Bible, hymnal,
Ellen G. White’s writings, Bible commentary, Sabbath School, devotionals, prayer, notes,
Hello C (on-device or optional online AI), and health tracking — in one app.

Most of that library is **bundled in the install** and copied into a local SQLite
database on first launch. After that, reading, notes, prayer, habits, and search work
with **no network**. A few features still need the internet (or a one-time download).
Those are listed separately below.

## How data is stored (SQLite + bundled files)

The app does not use a backend for your personal data. `expo-sqlite` opens a single
on-device file, `maranatha_one.db`, via `SQLiteProvider` in `app/_layout.tsx`.

On first launch, `database/migrate.ts` creates the schema (`database/schema.ts`) and
loads bundled content into tables:

| What | Where it starts | Where it lives after first launch |
|---|---|---|
| Five Bible translations | `database/bibleFull.*.datjson` (opaque APK assets, not inlined in JS) | `bible` table |
| Ellen G. White books | `database/egw*.datjson` | `egw_chapters` table |
| Your notes, prayer, bookmarks, highlights, habits, hymn favorites, reminders, settings | created in the app | matching SQLite tables + `app_kv` |
| Sabbath School quarters / PDF lesson sets | downloaded when you ask | `sabbath_quarters` / `sabbath_pdf_lessons` (then readable offline) |

Large Bible and EGW files use the `.datjson` extension so Metro treats them as assets
(`metro.config.js` + `database/loadJsonAsset.ts`) instead of baking tens of megabytes
into the JS bundle. Hymnals, commentary volumes, cross-references, Fundamental Beliefs,
and children’s sermons stay as ordinary bundled JSON and are read on demand.

Uninstalling the app, or clearing its data, deletes `maranatha_one.db`. There is no
cloud copy of your notes or journals.

## Fully offline after install

These work with airplane mode on, as soon as the first-launch import has finished.
No account. No server.

- **Bible** — NHEB, KJV, ASV, MKJV, Shona Contemporary (SNA): compare, highlight,
  bookmark, search, copy/share, Read Aloud
- **S.D.A. Bible Commentary** — volumes 1–6, verse-linked
- **Ellen G. White library** — 49 titles, searchable, highlights, Read Aloud
- **Hymnal** — English, chiShona, isiNdebele lyrics; bundled audio and sheet music
  for hymns that have them; favorites and jump-to-number
- **Fundamental Beliefs, topical verses, devotionals, children’s sermons, special
  days, offertory readings**, preset **reading plans**
- **Notes** and **prayer journal** (on-device only)
- **Health & habits** — Bible study, prayer, water, exercise, home-screen widgets
- **Reminders** — scheduled on the device (not push from a server)
- **Sabbath greeting** — Friday uses a fixed 5pm cutover; Saturday’s end uses a
  sunset calculated **on the device** from an optional GPS reading (cached locally,
  never uploaded). If you decline location, it falls back to a fixed hour.

## Needs the network once, then works offline

- **Hello C, offline mode** — optional ~800 MB Gemma 3 1B GGUF **model download** from Hugging
  Face (or import a GGUF you already have). After that, answers run on-device with
  `llama.rn` against the Bible / EGW / commentary / hymns already in SQLite. Your
  questions are not sent to a server.
- **Sabbath School** — current quarter (English or chiShona, standard or Easy Reading)
  is fetched from Adventech’s public lesson files when you tap download / refresh,
  then stored in SQLite. PDF divisions (Cornerstone Connections, Junior PowerPoints)
  are fetched from those ministries’ public sites. After download, reading and your
  written answers work offline until you choose to check for a new quarter.

## Needs the internet each time you use it

- **Hello C, online mode** — optional Groq cloud model for faster answers without the
  800 MB download. Uses your connection for that session. Offline mode is the default
  path once a model file is present.
- **Fetching a new Sabbath School quarter or PDF set** — only the download step.
- Opening **Terms of Use** / **Privacy Policy** “on the web”, hymn-credit links, or
  sharing the app — ordinary browser / share-sheet network use, not required to study.

Fonts (Lora, Raleway) ship in the app via Expo Google Fonts packages; they are not
fetched at runtime.

## Features (this release)

- Bible, commentary, EGW library, hymnal (lyrics, audio, sheet music)
- Hello C — offline after model download, or online via Groq when configured
- Sabbath School with auto-download when online, then local cache
- Reading plans, Fundamental Beliefs, topical verses, devotionals, children’s
  sermons, special days, offertory readings
- Notes, prayer journal, health tracking, widgets, Sabbath greeting, local reminders

## Getting started (development)

```bash
npm install
npx expo start
```

Requires a dev client for notifications (`npx expo run:android`). Expo Go does not
cover widgets, exact-time reminders, or the on-device model.

Typecheck and bundled-asset checks (same as GitHub Actions):

```bash
npm run typecheck
npm run ci:verify
```

## UI

<img width="1080" height="2400" alt="1797151225401" src="https://github.com/user-attachments/assets/f52db741-a1ce-4f1b-89b4-ef18b2db172d" />
<img width="1080" height="2400" alt="1797151225361" src="https://github.com/user-attachments/assets/f1015cc8-4d7a-4aeb-9368-ab25955ace05" />
<img width="1080" height="2400" alt="1797151225361" src="https://github.com/user-attachments/assets/0bb832f6-f2a0-4a68-b3b4-d2a4d9134575" />
<img width="1080" height="2400" alt="1797151225351" src="https://github.com/user-attachments/assets/e7e7acd9-aecf-4943-abd8-13e719edea4f" />



## Content
Bible translations, the EGW library, and the Fundamental Beliefs are public-domain or
used under a permissive license. Sabbath School lessons are synced from
[Adventech/sabbath-school-lessons](https://github.com/Adventech/sabbath-school-lessons)
for personal offline reading; the lesson text remains under the General Conference’s
copyright. See [DEV_MODE.md](DEV_MODE.md) for sourcing, licensing, and the file map.

## Links

- [Google Play](https://play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass)
- [README](README.md)
- [DEV_MODE.md](DEV_MODE.md)
- [LICENSE (Apache 2.0)](LICENSE)
- [Terms of Use](https://calvin-rondozai.github.io/AdventCompass/terms.html)
- [Privacy Policy](https://calvin-rondozai.github.io/AdventCompass/privacy.html)

## License

Copyright 2026 Calvin Rondozai. The **app source** is licensed under the
[Apache License 2.0](LICENSE).

Bundled third-party content (Bible text, EGW writings, hymnals, Sabbath School
lessons, and the rest) keeps **its own** license — see [DEV_MODE.md](DEV_MODE.md).
Apache 2.0 does not re-license that material.
