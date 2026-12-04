> **This repository has moved.** ChordCraft is now open source in one repository: **https://github.com/Joshtri/chordcraft**. This one is archived and no longer updated.

# ChordCraft

Write lyrics with chords, paste songs from Ultimate Guitar, fix any chord in one click, and see how to play it on a fretboard diagram. Runs in the browser and as a desktop app (Tauri) from the same code.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Web app at http://localhost:1420. For the login to work, run `bun run dev:api` in the landing project (`../ChordCraft`) first. |
| `bun run tauri dev` | Desktop window with live reload |
| `bun run test` | Core logic tests (Vitest) |
| `bun run typecheck` | TypeScript check |
| `bun run build` | Web build in `dist/`, made to live at `/app/` on the website (the landing page's `bun run build:site` puts it there) |
| `bun run tauri build` | Desktop installer in `src-tauri/target/release/bundle/` |

## How the code is organised

```
src/
├─ core/        Pure logic: no DOM, no browser APIs, no Tauri. Tested.
│  ├─ chord.ts, notes.ts, section.ts    chord names, transposing, section labels
│  ├─ sheet.ts                          [G]bracket source → lines and chord positions
│  ├─ ugImport.ts                       "chords above lyrics" text → bracket source
│  ├─ song.ts                           Song type, example song
│  ├─ shapes/                           chord diagrams (chords-db data + lookup)
│  └─ export/                           .chordcraft project files, ChordPro, plain text
├─ auth/        Login screen, account menu items, and the client for the account API
├─ storage/     IndexedDB through Dexie (songs, settings). Same on web and desktop.
├─ platform/    The only code that differs per platform: save/open files, print.
│  ├─ web.ts    browser download + file picker
│  └─ tauri.ts  native dialogs + file access
└─ ui/          React components (Base UI for popover, menu, dialog, toast)
src-tauri/      Rust shell: registers the dialog and fs plugins
```

Three rules keep web and desktop in sync:

1. `core/` stays pure, so it runs anywhere and is easy to test.
2. Only `platform/` knows whether it runs in a browser or in Tauri (`isTauri()` is checked once).
3. Anything that works the same in both (IndexedDB, SVG, printing) is shared code with no adapter.

## Accounts

Everyone logs in before using the app, on the web and on desktop. The account API lives in the landing project (`../ChordCraft/functions/api`, see its README); songs are never sent there.

- Web: the API is on the same site (`/api`), and the session is an HttpOnly cookie.
- Desktop: calls https://chordcraft-60z.pages.dev (override with `VITE_API_URL`) and keeps its session token in local storage.
- Without internet, the last logged in account keeps working, so the desktop app opens offline after the first login.
- Settings menu: the email, Log out, Delete account (asks for the password), and User stats for admins.

## Song format

Chords go in square brackets right before the syllable they belong to. A line with just a section name (`Verse 1`, `Chorus`, `[Bridge]`, `Reff`) becomes a label.

Section names are listed once in `src/core/section.ts` (`SECTION_TYPES`, with Indonesian aliases and a short explanation each). That list drives label detection, the suggestions while typing, the spelling hints ("Chours" → Chorus) and the Add section menu, so a new section type only needs adding there.

```
Verse 1
[G]Morning [C]light, [Em]finding out the [D]chords
```

## Files

- `.chordcraft`: project file (JSON) with one song or a whole library. Use it to back up or move songs between devices. Older `.kunci` files (from when the app was called Kunci Lirik) still open.
- `.cho`: ChordPro, readable by most chord apps.
- `.txt`: chords above lyrics.

## Credits

Chord shapes come from [chords-db](https://github.com/tombatossals/chords-db) (MIT).
