# NAND Mini-Lab V2

A playful, hand-drawn notebook website for learning **NAND logic circuits** in the TapeOut community.

**Live site:** https://riyad-x1.github.io/nand-mini-lab/

## Pages
- **Home (`index.html`)**: Interactive NAND demo in the hero, feature tour, and a live preview of the fastest speedrunners.
- **Puzzles (`puzzles.html`)**: Chapter 1 (8 core gate puzzles: NAND, NOT, AND, OR, NOR, 3-Switch Lock, XOR) and Chapter 2 (6 chip circuits: XNOR, 2-to-1 MUX, Half Adder, 2-to-4 Decoder, Majority Vote, SR-Latch memory). **Normal Mode** for relaxed learning and **Timed Challenge** (speedrun stopwatch) that posts verified runs to the global board.
- **Sandbox (`sandbox.html`)**: Free playground. Add switches, NAND gates and bulbs, tap an output pin then an input pin to wire, drag nodes, tap a wire to remove it. Starter templates: NOT, AND, XOR, Clear. Works with mouse and touch.
- **Daily (`daily.html`)**: One deterministic circuit per UTC day from a pool of 24, solve timer, streak tracking (shown as "1 day" / "2 days"), copyable share text, and today's live Top 5.
- **Leaderboard (`leaderboard.html`)**: Live global Top 50 for Chapter 1 Speedrun, Chapter 2 Speedrun and Today's Daily, with X profile pictures and hand-drawn Top 5 Quality Badges (#1 Master Architect, #2 Silicon Tactician, #3 Gate Virtuoso, #4 Logic Crafter, #5 Circuit Pioneer). Also hosts the PNG Scorecard (Download PNG / Copy Image) with the player's X profile picture and Top 5 seal.
- **Learn (`learn.html`)**: How to Play guide, the "From 1 NAND to a CPU" visual guide, and two video slots (How to Play walkthrough, Blonskr's Chip-Making Story).
- **Silicon Pass (`silicon-pass.html`)**: 1720x1080 museum-style member card with gold double border, barcode, red wax seal, auto-loaded X profile picture (or manual upload), and a Top 5 Quality Badge stamp when the handle is ranked.
- **Notebook (`notebook.html`)**: Personal progress, best timed run, daily streak, puzzle checklist, saved Silicon Pass preview, and 6 ink skill badges (First Spark, Chapter 1 Master, Chip Architect, Speedrunner, Daily Streak, Sandbox Maker).

## Global Leaderboard backend
Cloudflare Worker + D1: https://nand-mini-lab-leaderboard.riyad-x1.workers.dev
- `GET /leaderboard?board=speedrun|chapter2|daily` (daily accepts `&day=YYYY-MM-DD`, default today UTC)
- `POST /score` with `{ handle, board, puzzles_solved, time_ms, day? }`
- Server-side anti-cheat enforces a minimum time (at least 3 s, and 1.5 s per puzzle). The site sends the real elapsed time, raised to that minimum when a run is faster.

## Adding the videos later
Open `script.js` and paste the links near the top:

```js
const VIDEO_CONFIG = {
  howToPlayUrl: "",     // MP4 URL or YouTube link for the How to Play video
  blonskrStoryUrl: ""   // MP4 URL or YouTube link for Blonskr's Chip-Making Story
};
```

While a value is empty, the Learn page shows a "Video Coming Soon" notebook frame.

## Stack and privacy
- Static HTML, CSS and vanilla JavaScript. No frameworks, no build step, no wallet connect.
- Progress is saved in the browser (`localStorage`). Only a posted score (X handle, board, puzzles solved, time) is sent to the leaderboard.
- Profile pictures load from `unavatar.io`.

Independent community project by **@Riyad_X1**. Not an official TapeOut website.
Learn more about TapeOut at [tapeout.net](https://tapeout.net).

## Changelog

### 2026-12-22 — Fix pass by Muse (for Grok to review)
Base commit: `363e953` "Launch NAND Mini-Lab V2". Minimal, structure/design preserved. Files changed: `script.js`, `style.css`, `puzzles.html`, `learn.html`, `README.md` (this section only).

- **Next Puzzle button** (`script.js`, `style.css`): hardened the Prev/Next click binding (`onclick`, always uses the current index), Next is highlighted with a pulsing red `.next-ready` style when the puzzle is solved, feedback now says "Press Next Puzzle →", and the board scrolls into view on Next/Prev/pill navigation.
- **Daily timer** (`script.js`): timer now starts on the first switch flip instead of page load. Legacy V1 solved records (boolean, no `time_ms`) no longer show "Solved in --": the summary invites a timed replay, replaying records a real time, Reset clears the timer, and posting without a real time is blocked with a clear message.
- **Leaderboard refresh** (`script.js`, `puzzles.html`): Timed Challenge submit now loads and shows the live Top 5 under the submit box (`#speedrunTopList`) immediately after posting and when a run completes (Daily already refreshed its Top 5). Backend unchanged — Cloudflare Worker verified live.
- **X handle consistency** (`script.js`): typing a handle in Timed Challenge, Daily, Scorecard, or Silicon Pass now saves it (`rememberHandle` on input), so the same handle is prefilled everywhere.
- **Header** (`style.css`): `.site-header` background is now solid `#FFF8EC` (was 96% opaque, ghosted on mobile scroll).
- **Stat cards** (`style.css`): added the missing `.streak-card` / `.streak-label` / `.streak-value` styles (aliased to `.stat-*`), so Daily and Notebook stat cards render as cards on mobile.
- **Learn page** (`learn.html`): "5-step quick guide" corrected to "4-step" (there are 4 step cards). "Video Coming Soon" placeholder kept.
- **Notebook** (`script.js`): Best Speedrun shows "Not yet" instead of "--" when no timed run exists.
- **Streak**: verified single source — Daily, Notebook, scorecard and copy text all use `computeStreaks(state.daily.solvedDates)`; no separate streak value exists on the Puzzles page.

Tested locally with jsdom: solved Puzzle 1 → Next highlighted → Next advanced to Levels 2 and 3; Daily timer stayed `00:00.0` before first flip and ran after; legacy boolean record showed no "--" and a timed replay recorded a real time.

### 2026-12-22 — Second fix: Puzzle 8 / chapter-end Next button (for Grok to review)
Base commit: `9348aaa`. File changed: `script.js` only (plus this README section).

- **Root cause**: Puzzle 8 ("Final Boss: XOR") is the last puzzle of Chapter 1, and the Next button was hard-disabled on the last puzzle of a chapter with no completion flow — solving #8 left a dead, greyed-out "Next Puzzle" button even though Chapter 2 exists. This was the exact problem Riyad reported.
- **Fix** (`script.js`, puzzles page only): Next is never a dead button in normal mode. On the last Chapter 1 puzzle it becomes **"Next Chapter →"** and opens Chapter 2 Level 1; feedback says "Chapter 1 complete — all 8 solved! Press Next Chapter → for Chapter 2: Chip Logic." On the last Chapter 2 puzzle it becomes **"Finish: Get Scorecard →"** and opens the PNG scorecard modal. Previous on Chapter 2 Level 1 goes back to Chapter 1 Puzzle 8.
- **Timed Challenge**: on the last puzzle, Next shows "Finish All N First" (disabled) until the run is complete, then "Post Your Score →" scrolls to the submit box and focuses the handle field.
- Design/structure unchanged; no other pages touched.

Tested with jsdom full playthrough: solved Chapter 1 Levels 1→8 clicking Next each time (Level 8 → "Next Chapter" → Chapter 2 Level 1), continued Chapter 2 Levels 1→5, solved Level 6 SR-Latch (set then hold) → "Finish: Get Scorecard" opened the scorecard modal. Timed mode at Puzzle 8 verified separately.

### 2026-12-22 — Sandbox circuit picture download (for Grok to review)
Files changed: `sandbox.html`, `script.js`, `README.md` (this section).

- Sandbox previously had no way to save a built circuit as a picture. Added **Download PNG** and **Copy Image** buttons to the sandbox toolbar (`#sbDownloadPng`, `#sbCopyPng`).
- Export (`exportPNG` in `initSandbox`): deselects, serializes the sandbox SVG (hit-areas/pin overlays stripped, cream background added), draws it on a 1600×1120 cream canvas with "My NAND Circuit" title, saved X handle (if any) and site URL, then downloads `nand-mini-lab-circuit.png` — or copies the PNG to the clipboard (falls back to download if clipboard image write is unavailable).
- Tested with jsdom: buttons present, default NOT template rendered (1 switch / 1 NAND / bulb lit), Download PNG produced `nand-mini-lab-circuit.png` with success note.
