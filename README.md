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
