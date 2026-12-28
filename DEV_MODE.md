# Dev Mode

Developer-facing map of AdventCompass: stack, feature-to-file table, content sourcing/
licensing notes, and known constraints. See [README.md](README.md) for the project overview.

- [Google Play](https://play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass)
- [README](README.md)
- [DEV_MODE.md](DEV_MODE.md)
- [LICENSE (Apache 2.0)](LICENSE)
- [Terms of Use](https://calvin-rondozai.github.io/AdventCompass/terms.html)
- [Privacy Policy](https://calvin-rondozai.github.io/AdventCompass/privacy.html)

This file is kept up to date as features are added — treat it as the map of what
exists and where, not a changelog of every edit.

## Stack

- Expo Router (file-based routing) — see `app/(tabs)/`
- expo-sqlite for all persistent data (no AsyncStorage) — one file, `maranatha_one.db`.
  Schema in `database/schema.ts`, migrations in `database/migrate.ts` (self-healing:
  checks actual table shape, not just `PRAGMA user_version`, since hot-reload during
  development can desync the two). First launch copies the bundled KJV/Shona `.datjson`
  Bibles and bundled study assets into SQLite; EGW books, other Bibles, hymn media, and
  Sabbath School rows are downloaded automatically in the background. `npm run ci:verify`
  (GitHub Actions `CI` workflow) asserts bundled files still exist and that `README.md`
  still describes offline and online features.
- Theme system: `theme/ThemeProvider.tsx` (light/dark/system, persisted via a `app_kv`
  key-value table)
- Icons: `components/ui/Icon.tsx` wraps Ionicons (`@expo/vector-icons`) behind the same
  component names lucide-react-native used to export, so call sites didn't need to
  change when the icon set was swapped. Two icons (`HeartHandshake`, `NotebookPen`) are
  intentionally still lucide, by request.

## Features and where they live

| Feature | Routes | Data |
|---|---|---|
| Bible (KJV + Shona bundled; others auto-download) | `app/(tabs)/bible/` | `database/bible.ts`, `database/kjvFull.datjson`, `database/bibleFull.SNA.datjson` |
| Cross-references | verse `Link2` icon in chapter reader | `database/crossReferences.ts` (openbible.info, CC BY) |
| Bible Commentary (S.D.A. Bible Commentary, vols. 1-6) | `app/(tabs)/more/commentary*` | `database/sdaCommentary.ts` |
| Ellen G. White books (auto-downloaded) | `app/(tabs)/more/egw*` | `database/egwBooks.ts`, `services/assetDownloads.ts` |
| Hymnal (English/chiShona/isiNdebele) | `app/(tabs)/hymnal*` | `database/hymnal.ts` |
| Fundamental Beliefs (28) | `app/(tabs)/more/beliefs*` | `database/fundamentalBeliefs.ts` |
| Sabbath School lessons (auto-synced; English/chiShona, standard/Easy Reading/InVerse text; Cornerstone Connections/Junior PowerPoints as PDFs) | `app/(tabs)/more/sabbath-school*` | `database/sabbathSchool.ts`, `services/sabbathSchoolSync.ts`, `services/sabbathPdfSync.ts` |
| Devotionals | `app/(tabs)/more/devotional.tsx` | `database/devotionals.ts` |
| Offertory readings | `app/(tabs)/more/offertory.tsx` | `database/offertory.ts` |
| Reading plans (preset + custom) | `app/(tabs)/more/reading-plans*` | `database/customReadingPlans.ts` |
| Notes (checklists, per-note reminders, iOS-Notes-style list) | `app/(tabs)/notes/` | `database/notes.ts` |
| Prayer requests | `app/(tabs)/prayer/` | schema: `prayer` table |
| Health & Wellness (water in cups, exercise) | `app/(tabs)/more/health.tsx` + dashboard | `database/habits.ts`, `database/wellnessGoals.ts` |
| Reminders/notifications | `app/(tabs)/more/notifications.tsx` | `database/reminders.ts`, `services/notifications.ts` |
| Topical Verses (anxiety, grief, joy, etc.) | `app/(tabs)/more/topical-verses*` | `database/topicalVerses.ts` |
| Children's Sermons (~30 object lessons) | `app/(tabs)/more/childrens-sermons*` | `database/childrensSermons.ts` |
| AI Bible Assistant (online only via Groq) | `app/(tabs)/more/ai-assistant.tsx` | `services/aiAssistant.ts`, `services/groqAssistant.ts` |
| Automatic background downloads + retries | `services/assetDownloads.ts`, `services/backgroundDownloads.ts` | `constants/remoteAssets.ts`, Android `AssetDownloadWorker.kt` |
| Home-screen widgets (add from Settings) | `app/(tabs)/more/widgets.tsx` | `widgets/*`, `services/widgetSync.ts`, `services/widgetPin.ts` |

## Content sourcing and licensing notes

- **Bible translations**: KJV and SNA (Shona, CC BY-SA 4.0, eBible.org) are bundled;
  other translations (including NKJV, NIV, ESV, NLT, CEV, NDB) auto-download from the
  AdventCompass-Assets repo under their respective licenses.
- **Hymnals**: sourced from the local Cis Android app's bundled data (Apache 2.0
  compilation) for English/Shona/Ndebele SDA hymnals.
- **Ellen G. White books**: the ellenwhite.info-hosted titles are public domain
  (published before 1929). Several more were parsed directly from PDFs in the user's own
  library — same personal-use basis as the rest of this app's content.
- **S.D.A. Bible Commentary**: parsed from the user's own PDF library (organized by
  Bible book → chapter → verse; volume 7A is a topical appendix, not verse commentary).
- **Cross-references**: openbible.info dataset, CC BY.
- **Sabbath School lessons**: the official app (Adventech, for the GC Sabbath School &
  Personal Ministries department) has no public API. Content is pulled from
  `github.com/Adventech/sabbath-school-lessons` (raw markdown/YAML, no auth needed) —
  **the lesson text itself carries a General Conference copyright notice requiring
  written authorization for reproduction**, separate from that repo's MIT license. This
  app only caches it locally for the app owner's own offline reading; that restriction
  should be kept in mind if this app is ever distributed beyond personal use.
  - **Cornerstone Connections (Earliteen) and Junior PowerPoints (Junior)**: that repo
    only links their PDFs from a private S3 bucket (403s on direct access) — the actual
    PDFs are instead downloaded from each division's own official site
    (`cornerstoneconnections.net`, `juniorpowerpoints.org`), which serves the current
    quarter's Student and Teacher's Guide PDFs publicly, no auth. Footer confirms the
    same copyright holder: "Copyright © 2025 General Conference Corporation of
    Seventh-day Adventists" — same personal-use-only basis as the text lessons above.
  - **Real Time Faith (Youth)**: left out entirely. That repo's quarter folders for it
    are PDF-only too (no public S3 access, same as the two above), but its own official
    site (`realtimefaith.net`) sits behind a Cloudflare bot-challenge that blocks even a
    plain fetch — not pursued further (would mean solving/bypassing that challenge,
    which wasn't attempted). Revisit only if a legitimate way to reach that content
    surfaces.
- **Fundamental Beliefs**: parsed from the GC's own 28 Fundamental Beliefs PDF (2015
  edition), in the user's library.
- **Children's Sermons**: sourced from Haverhill SDA Church's public children's-sermon
  archive (`haverhillma.adventistchurch.org`) — a real Adventist congregation's own
  material, not a GC-blanket resource. The site itself says the notes are free to use and
  modify, but there's no formal license grant (single author/congregation, not an org-wide
  policy), so this app treats it the same personal-offline-use-only basis as the other
  externally-sourced content here, not as freely redistributable. Attribution kept in the
  in-app description text.

## License

Copyright 2026 Calvin Rondozai. The **app source** is licensed under the
[Apache License 2.0](LICENSE).

Everything in **Content sourcing and licensing notes** above is **not** Apache-2.0
just because it ships in this repo — those works keep the licenses and copyrights
named there. The Play listing is
[AdventCompass on Google Play](https://play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass).

