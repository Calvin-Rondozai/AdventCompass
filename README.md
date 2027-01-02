# AdventCompass

[![CI](https://github.com/Calvin-Rondozai/AdventCompass/actions/workflows/ci.yml/badge.svg)](https://github.com/Calvin-Rondozai/AdventCompass/actions/workflows/ci.yml)
![platform](https://img.shields.io/badge/platform-Android-blue)
![expo](https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo)
![offline](https://img.shields.io/badge/offline--first-yes-brightgreen)

**Current release: 1.2.1** (Android, package `com.rondozaicalvin.adventcompass`). An iOS
build is on the roadmap; this release is Android-first. **Open for contributions.**

- [Google Play](https://play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass)
- [README](README.md)
- [DEV_MODE.md](DEV_MODE.md)
- [LICENSE (Apache 2.0)](LICENSE)
- [Terms of Use](https://calvin-rondozai.github.io/AdventCompass/terms.html)
- [Privacy Policy](https://calvin-rondozai.github.io/AdventCompass/privacy.html)

AdventCompass is an offline-first companion for Seventh-day Adventists Built by Calvin Rondozai: Bible, hymnal,
Ellen G. White’s writings, Bible commentary, Sabbath School, devotionals, prayer, notes,
Hello C (online AI), and health tracking — in one app.

Core content is **bundled in the install** and copied into a local SQLite database on
first launch. Additional remote resources (other Bible translations, Ellen G. White
books, hymn audio, sheet music, and Sabbath School lessons) download automatically in
the background, even with the app closed, and are kept usable offline afterward. Reading,
notes, prayer, habits, and search work with **no network** once their content is present.
Online features are listed separately below.

## How data is stored (SQLite + bundled files)

The app does not use a backend for your personal data. `expo-sqlite` opens a single
on-device file, `maranatha_one.db`, via `SQLiteProvider` in `app/_layout.tsx`.

On first launch, `database/migrate.ts` creates the schema (`database/schema.ts`) and
loads bundled content into tables:

| What | Where it starts | Where it lives after first launch |
|---|---|---|
| KJV and Shona SNA Bibles | `database/kjvFull.datjson`, `database/bibleFull.SNA.datjson` (opaque APK assets, not inlined in JS) | `bible` table |
| Other Bible translations | auto-downloaded from the assets repo | `bible` table |
| Ellen G. White books | 6 commentary volumes bundled; remaining titles auto-downloaded | `egw_chapters` table |
| Hymn audio and sheet music | auto-downloaded from the assets repo | `remote-assets/` files on device |
| Your notes, prayer, bookmarks, highlights, habits, hymn favorites, reminders, settings | created in the app | matching SQLite tables + `app_kv` |
| Sabbath School quarters / PDF lesson sets | auto-downloaded and refreshed in the background | `sabbath_quarters` / `sabbath_pdf_lessons` (then readable offline) |

Large Bible and EGW files use the `.datjson` extension so Metro treats them as assets
(`metro.config.js` + `database/loadJsonAsset.ts`) instead of baking tens of megabytes
into the JS bundle. Hymnals, commentary volumes, cross-references, Fundamental Beliefs,
and children’s sermons stay as ordinary bundled JSON and are read on demand.

Uninstalling the app, or clearing its data, deletes `maranatha_one.db`. There is no
cloud copy of your notes or journals.

## Fully offline after install

These work with airplane mode on, as soon as the first-launch import has finished.
No account. No server.

- **Bible** — KJV and Shona Contemporary (SNA) bundled; other translations
  auto-downloaded: compare, highlight, bookmark, search, copy/share, Read Aloud
- **S.D.A. Bible Commentary** — volumes 1–6 bundled, verse-linked
- **Ellen G. White library** — bundled and auto-downloaded titles, searchable,
  highlights, Read Aloud
- **Hymnal** — many languages (Christ in Song translations plus the SDA Hymnal);
  auto-downloaded audio and sheet music for hymns that have them; favorites and
  jump-to-number
- **Fundamental Beliefs, topical verses, devotionals, children’s sermons, special
  days, offertory readings**, preset **reading plans**
- **Notes** and **prayer journal** (on-device only)
- **Health & habits** — Bible study, prayer, water, exercise, home-screen widgets
  (add widgets from Settings → Home Screen Widgets)
- **Reminders** — scheduled on the device (not push from a server)
- **Sabbath greeting** — Friday uses a fixed 5pm cutover; Saturday’s end uses a
  sunset calculated **on the device** from an optional GPS reading (cached locally,
  never uploaded). If you decline location, it falls back to a fixed hour.

## Auto-downloaded in the background

The app queues every missing remote resource automatically (other Bible translations,
EGW books, hymn audio, sheet music, and Sabbath School text/PDF lessons). Downloads
use range resume, mirror failover, and persistent retries, and Android WorkManager
keeps them going while the app is backgrounded or closed. Once downloaded, content
is stored locally and works offline.

## Needs the internet each time you use it

- **Hello C (AI Bible Assistant)** — online through Groq only; questions are sent to
  Groq for each answer. There is no offline model download.
- **Fetching new Sabbath School quarters or PDF sets** — automatic background checks
  still need a connection at download time.
- Opening **Terms of Use** / **Privacy Policy** “on the web”, hymn-credit links, or
  sharing the app — ordinary browser / share-sheet network use, not required to study.

Fonts (Lora, Raleway, Roboto, Arial-compatible Arimo, Poppins) ship in the app via Expo
Google Fonts packages; they are not fetched at runtime.

## Features (this release)

- Bible, commentary, EGW library, hymnal (lyrics, audio, sheet music)
- Automatic background downloading and retrying of remote resources
- Hello C — online AI through Groq when configured
- Sabbath School with automatic background sync, then local cache
- Reading plans, Fundamental Beliefs, topical verses, devotionals, children’s
  sermons, special days, offertory readings
- Notes, prayer journal, health tracking, home-screen widgets, Sabbath greeting,
  local reminders

## Getting started (development)

```bash
npm install
npx expo start
```

Requires a dev client or release build (`npx expo run:android`). Expo Go does not
cover widgets, exact-time reminders, or background download work.

Typecheck and bundled-asset checks (same as GitHub Actions):

```bash
npm run typecheck
npm run ci:verify
```

## UI Snapshots

<img width="1810" height="751" alt="{5CC77772-18F1-4B24-A40B-B21C0BC43131}" src="https://github.com/user-attachments/assets/25213a0b-47f0-4619-a621-6913e1598ef6" />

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

## Contributing

AdventCompass is **open for contributions**. Issues, pull requests, and language or
content fixes are welcome.

1. Fork the repo and create a branch from `main`.
2. Follow the existing Expo 57 / React Native patterns in the files you touch.
3. Run `npm run typecheck` (and `npm run ci:verify` when you change bundled assets).
4. Open a pull request that explains **why** the change is needed.

Hymnal and other bundled content should stay accurate to the source. Do not commit
secrets, API keys, or generated APKs. For setup and the content map, see
[DEV_MODE.md](DEV_MODE.md).

## License

Copyright 2026 Calvin Rondozai. The **app source** is licensed under the
[Apache License 2.0](LICENSE).

Bundled third-party content (Bible text, EGW writings, hymnals, Sabbath School
lessons, and the rest) keeps **its own** license — see [DEV_MODE.md](DEV_MODE.md).
Apache 2.0 does not re-license that material.

<!-- Improved project documentation -->

<!-- Documentation maintenance -->
