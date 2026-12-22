# Rabbi Lavian — Torah Shiurim Web App

A responsive, bilingual (**English** / **فارسی RTL**) Progressive Web App for Rabbi Benjamin Lavian's SoundCloud archive (2,188+ shiurim), aligned with the Hashevaynu design system.

## Features
- **Home (`Shiurim`):** Navy blue **Latest Shiur** hero tile paired with **Featured Playlist** (auto-picks any playlist tagged `Pinned`, or the newest playlist), conditional **Continue listening** row when unfinished shiurim exist, **Series** strip, and **Latest shiurim** with instant language filters (`All` · `فارسی` · `English` · `עברית`).
- **Audio Player:** Direct MP3 streaming from SoundCloud, persistent bottom bar on desktop & floating frosted-glass mini-player on mobile, expandable Full Player (Share · Download · Save · Speed), circular Hashevaynu `ProgressRing` around Play buttons, −15s / +30s skip, smart Autoplay, `Up Next` Queue drawer, Media Session API lock-screen controls, and keyboard shortcuts (`Space`, `←/→`, `/`, `Q`).
- **Series & Topics:** Official SoundCloud playlists (once API secrets are configured) or smart trilingual Series grouping, plus 13 trilingual Topics (`Parasha`, `Chanukah`, `Purim`, `Pesach`, `Emunah & Bitachon`, `Gematria & Remazim`, `Q&A`, `Lives of the Tzaddikim`, `Shabbos`, `Teshuvah & Yamim Noraim`, `Sukkos`, `Tefillah`, `The Avos`).
- **Zero-Login Library:** Saved shiurim, Downloaded offline cache (PWA Cache API with direct MP3 fallback), resume timestamps, and Played checkmarks stored locally in the browser.
- **Auto Dark Mode & Bilingual RTL:** Automatic system Light/Dark by default (`More › Appearance`), instant English ↔ فارسی layout mirroring.

## Local Development
```bash
npm install
npm run sync   # Syncs public/data/catalog.json from SoundCloud RSS (+ optional Playlists API)
npm run dev
```

## Production Build & Automated Sync
```bash
npm run build
```
`.github/workflows/sync-catalog.yml` updates `public/data/catalog.json` every 4 hours. Add optional repository secrets `SOUNDCLOUD_CLIENT_ID` and `SOUNDCLOUD_CLIENT_SECRET` to pull official SoundCloud playlists and `Pinned` tags.
