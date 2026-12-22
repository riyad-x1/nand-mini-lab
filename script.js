/* ==========================================================================
   NAND Mini-Lab V2 — Shared Vanilla JS Engine
   Hand-drawn notebook UI, Chapter 1 + 2 puzzles, Timed Challenge,
   Free Sandbox, Daily circuit, Live Global Leaderboard, Scorecard & Silicon Pass.
   No frameworks. Progress lives in the browser (localStorage).
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------
     Global config
     ------------------------------------------------------------------ */
  const LEADERBOARD_API = "https://nand-mini-lab-leaderboard.riyad-x1.workers.dev";

  // Paste video links here once the videos are ready (MP4 URL or YouTube link).
  // Leave empty to keep the tasteful "Video Coming Soon" notebook frames.
  const VIDEO_CONFIG = {
    howToPlayUrl: "",
    blonskrStoryUrl: ""
  };

  const SITE_URL = "https://riyad-x1.github.io/nand-mini-lab/";
  const STORAGE_KEY_V1 = "nandMiniLab_v1";
  const STORAGE_KEY = "nandMiniLab_v2";

  const QUALITY_BADGES = {
    1: { tier: 1, title: "Master Architect" },
    2: { tier: 2, title: "Silicon Tactician" },
    3: { tier: 3, title: "Gate Virtuoso" },
    4: { tier: 4, title: "Logic Crafter" },
    5: { tier: 5, title: "Circuit Pioneer" }
  };
  function qualityBadge(rank) {
    return rank >= 1 && rank <= 5 ? QUALITY_BADGES[rank] : null;
  }

  const BOARD_LABELS = {
    speedrun: "Chapter 1 Speedrun",
    chapter2: "Chapter 2 Speedrun",
    daily: "Daily Puzzle"
  };

  /* ------------------------------------------------------------------
     Small DOM + text helpers
     ------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  // "1 day" vs "2 days", "1 puzzle" vs "3 puzzles"
  function plural(n, word, pluralWord) {
    const num = Number(n) || 0;
    return num + " " + (num === 1 ? word : (pluralWord || word + "s"));
  }

  function cleanHandle(raw) {
    let h = String(raw || "").trim();
    if (h.startsWith("@")) h = h.slice(1).trim();
    return h;
  }
  function isValidHandle(h) {
    return /^[A-Za-z0-9_]{1,15}$/.test(h);
  }
  function withAt(h) {
    const c = cleanHandle(h);
    return c ? "@" + c : "";
  }

  function formatTime(ms) {
    if (ms == null || !isFinite(ms)) return "--";
    const total = Math.max(0, Math.floor(ms));
    const m = Math.floor(total / 60000);
    const s = Math.floor((total % 60000) / 1000);
    const d = Math.floor((total % 1000) / 100);
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "." + d;
  }

  function setStatus(el, msg, kind) {
    if (!el) return;
    el.textContent = msg || "";
    el.classList.remove("ok", "err");
    if (kind) el.classList.add(kind);
  }

  /* ------------------------------------------------------------------
     Dates — the Daily board uses the UTC day, same as the server
     ------------------------------------------------------------------ */
  function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
  }
  function shiftDay(dayKey, delta) {
    return new Date(new Date(dayKey + "T00:00:00Z").getTime() + delta * 86400000).toISOString().slice(0, 10);
  }
  function getDailyNumber(dateStr) {
    const epoch = Date.UTC(2026, 11, 1);
    const curr = new Date(dateStr + "T00:00:00Z").getTime();
    return Math.max(1, Math.floor((curr - epoch) / 86400000) + 1);
  }
  function hashDateString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function formatDatePretty(iso) {
    if (!iso) return "";
    const parts = String(iso).split("-");
    if (parts.length !== 3) return iso;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${Number(parts[2])} ${months[Number(parts[1]) - 1] || ""} ${parts[0]}`;
  }

  /* ------------------------------------------------------------------
     localStorage state (migrates V1 progress)
     ------------------------------------------------------------------ */
  function defaultState() {
    return {
      ch1Solved: [],
      ch2Solved: [],
      daily: { solvedDates: {} },
      speedrun: {
        ch1: { bestMs: null, completed: false },
        ch2: { bestMs: null, completed: false }
      },
      sandboxBuilt: false,
      handle: "",
      siliconPass: null,
      ranks: {}
    };
  }

  function normalizeState(p) {
    const d = defaultState();
    if (!p || typeof p !== "object") return d;
    const s = Object.assign(d, p);
    s.ch1Solved = Array.isArray(p.ch1Solved) ? p.ch1Solved : [];
    s.ch2Solved = Array.isArray(p.ch2Solved) ? p.ch2Solved : [];
    s.daily = { solvedDates: (p.daily && p.daily.solvedDates) || {} };
    s.speedrun = {
      ch1: Object.assign({ bestMs: null, completed: false }, p.speedrun && p.speedrun.ch1),
      ch2: Object.assign({ bestMs: null, completed: false }, p.speedrun && p.speedrun.ch2)
    };
    s.ranks = p.ranks && typeof p.ranks === "object" ? p.ranks : {};
    s.sandboxBuilt = Boolean(p.sandboxBuilt);
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalizeState(JSON.parse(raw));
      const v1raw = localStorage.getItem(STORAGE_KEY_V1);
      if (v1raw) {
        const v1 = JSON.parse(v1raw);
        const s = defaultState();
        s.ch1Solved = Array.isArray(v1.solvedPuzzles) ? v1.solvedPuzzles.filter((n) => n >= 1 && n <= 8) : [];
        if (v1.daily && v1.daily.solvedDates) s.daily.solvedDates = v1.daily.solvedDates;
        if (v1.siliconPass) s.siliconPass = v1.siliconPass;
        saveState(s);
        return s;
      }
    } catch (_) {}
    return defaultState();
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function rememberHandle(h) {
    const c = cleanHandle(h);
    if (!isValidHandle(c)) return;
    const s = loadState();
    s.handle = c;
    saveState(s);
  }

  function computeStreaks(solvedDates) {
    const keys = Object.keys(solvedDates || {}).sort();
    if (!keys.length) return { current: 0, best: 0 };
    let best = 1;
    let run = 1;
    for (let i = 1; i < keys.length; i++) {
      const prev = new Date(keys[i - 1] + "T00:00:00Z").getTime();
      const curr = new Date(keys[i] + "T00:00:00Z").getTime();
      run = curr - prev === 86400000 ? run + 1 : 1;
      if (run > best) best = run;
    }
    const today = getTodayKey();
    const yesterday = shiftDay(today, -1);
    let cursor = solvedDates[today] ? today : solvedDates[yesterday] ? yesterday : null;
    let current = 0;
    while (cursor && solvedDates[cursor]) {
      current++;
      cursor = shiftDay(cursor, -1);
    }
    return { current, best };
  }

  /* ------------------------------------------------------------------
     Mobile navigation
     ------------------------------------------------------------------ */
  function initNav() {
    const btn = $("navToggle");
    const drawer = $("mobileDrawer");
    if (!btn || !drawer) return;
    btn.addEventListener("click", function () {
      const isOpen = drawer.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(isOpen));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawer.classList.contains("open")) {
        drawer.classList.remove("open");
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ------------------------------------------------------------------
     Custom inline SVG icons (no system emojis anywhere)
     ------------------------------------------------------------------ */
  function svgIcon(paths, cls) {
    return `<svg class="ico ${cls || ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }
  const ICONS = {
    check: '<polyline points="5 12.5 10 17.5 19 7"/>',
    clock: '<circle cx="12" cy="13" r="8"/><polyline points="12 9 12 13 15 15"/><line x1="9" y1="2" x2="15" y2="2"/>',
    seal: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="2 2"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.5 1 2.5h6c0-1 .2-1.8 1-2.5A6 6 0 0 0 12 3z"/>'
  };

  // Hand-drawn ink seal for Top 5 Quality Badges
  function qualitySealSVG(rank, size) {
    const s = size || 34;
    const badge = qualityBadge(rank);
    if (!badge) return "";
    const ticks = rank === 1
      ? '<path d="M8 3.5 L9.6 7 L13.4 7.2 L10.5 9.6 L11.5 13.3 L8 11.2 L4.5 13.3 L5.5 9.6 L2.6 7.2 L6.4 7 Z" transform="translate(16 2) scale(0.0)"/>'
      : "";
    return `<svg class="quality-seal" width="${s}" height="${s}" viewBox="0 0 48 48" role="img" aria-label="Top ${rank} quality badge: ${esc(badge.title)}">
      <circle cx="24" cy="24" r="21" fill="#FBEAE7" stroke="#9C2420" stroke-width="2.2" stroke-dasharray="${rank === 1 ? "none" : "3 1.5"}"/>
      <circle cx="24" cy="24" r="16.5" fill="none" stroke="#D64541" stroke-width="1.4"/>
      <path d="M15 21 L24 27 L33 21 L24 15 Z" fill="none" stroke="#9C2420" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="24" cy="21" r="1.6" fill="#9C2420"/>
      <text x="24" y="38" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#9C2420">#${rank}</text>
      ${ticks}
    </svg>`;
  }

  /* ------------------------------------------------------------------
     X avatar loader with ink monogram fallback
     ------------------------------------------------------------------ */
  function avatarUrl(handle) {
    return "https://unavatar.io/x/" + encodeURIComponent(cleanHandle(handle));
  }

  function monogramLetters(handle) {
    const c = cleanHandle(handle).replace(/_/g, "");
    return (c.slice(0, 2) || "?").toUpperCase();
  }

  function avatarHTML(handle) {
    const h = cleanHandle(handle);
    const mono = `<span class="avatar-monogram">${esc(monogramLetters(h))}</span>`;
    if (!h) return `<span class="avatar-ring">${mono}</span>`;
    return `<span class="avatar-ring"><img src="${esc(avatarUrl(h))}" alt="@${esc(h)} profile picture" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';"><span class="avatar-monogram" style="display:none;">${esc(monogramLetters(h))}</span></span>`;
  }

  const avatarCache = {};
  // Resolves to an HTMLImageElement (CORS-safe for canvas) or null.
  function loadAvatarImage(handle) {
    const h = cleanHandle(handle).toLowerCase();
    if (!h) return Promise.resolve(null);
    if (avatarCache[h]) return avatarCache[h];
    avatarCache[h] = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      const timer = setTimeout(() => resolve(null), 9000);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img.naturalWidth > 1 ? img : null);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = avatarUrl(h);
    });
    return avatarCache[h];
  }

  function readFileAsImage(file) {
    return new Promise((resolve) => {
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = reader.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  function drawCircleImage(ctx, img, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - side) / 2;
    const sy = ((img.naturalHeight || img.height) - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }

  function drawMonogram(ctx, handle, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "#F1EADB";
    ctx.fill();
    ctx.fillStyle = "#1E1B18";
    ctx.font = `600 ${Math.round(r * 0.8)}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(monogramLetters(handle), cx, cy + r * 0.04);
    ctx.restore();
  }

  /* ------------------------------------------------------------------
     Leaderboard API client
     ------------------------------------------------------------------ */
  async function apiLeaderboard(board, day) {
    let url = LEADERBOARD_API + "/leaderboard?board=" + encodeURIComponent(board);
    if (board === "daily" && day) url += "&day=" + encodeURIComponent(day);
    const res = await fetch(url, { method: "GET" });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || "Leaderboard unavailable");
    return data;
  }

  async function apiSubmitScore(payload) {
    const res = await fetch(LEADERBOARD_API + "/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => null);
    if (!data) throw new Error("Server did not answer");
    if (!res.ok || !data.ok) {
      const err = new Error(data.error || "Score rejected");
      err.data = data;
      throw err;
    }
    return data;
  }

  // Anti-cheat compliant elapsed time: integer ms, never below server minimum.
  function compliantTime(elapsedMs, puzzles) {
    const minTime = Math.max(3000, puzzles * 1500);
    let t = Math.round(elapsedMs);
    if (!isFinite(t) || t < minTime) t = minTime;
    if (t > 3600000) t = 3600000;
    return t;
  }

  function saveRank(board, day, rank) {
    const s = loadState();
    s.ranks[board === "daily" ? "daily:" + day : board] = rank;
    saveState(s);
  }

  // Best (lowest) known live rank of a handle across boards. Returns {rank, board} or null.
  async function findBestRank(handle) {
    const h = cleanHandle(handle).toLowerCase();
    if (!h) return null;
    const today = getTodayKey();
    const jobs = [
      ["speedrun", null],
      ["chapter2", null],
      ["daily", today]
    ].map(([b, d]) => apiLeaderboard(b, d).then((r) => ({ b, r })).catch(() => null));
    const results = await Promise.all(jobs);
    let best = null;
    results.forEach((item) => {
      if (!item) return;
      (item.r.leaderboard || []).forEach((row) => {
        if (String(row.handle).toLowerCase() === h && row.rank <= 5) {
          if (!best || row.rank < best.rank) best = { rank: row.rank, board: item.b };
        }
      });
    });
    return best;
  }

  /* ------------------------------------------------------------------
     Clipboard helpers
     ------------------------------------------------------------------ */
  function fallbackCopy(text, cb) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (_) {}
    document.body.removeChild(ta);
    if (cb) cb(ok);
  }

  function copyText(text) {
    return new Promise((resolve) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => resolve(true)).catch(() => fallbackCopy(text, resolve));
      } else {
        fallbackCopy(text, resolve);
      }
    });
  }

  function flashButton(btn, label) {
    if (!btn) return;
    const orig = btn.innerHTML;
    btn.textContent = label;
    setTimeout(() => { btn.innerHTML = orig; }, 1600);
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
  }

  async function downloadCanvas(canvas, filename) {
    const blob = await canvasToBlob(canvas);
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  }

  async function copyCanvasImage(canvas) {
    try {
      if (!navigator.clipboard || !window.ClipboardItem) return false;
      const blob = await canvasToBlob(canvas);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return true;
    } catch (_) {
      return false;
    }
  }

  function nand(a, b) {
    return a && b ? 0 : 1;
  }

  function evaluateTopology(topology, sw) {
    const A = sw[0] ? 1 : 0;
    const B = sw[1] ? 1 : 0;
    const C = sw[2] ? 1 : 0;

    switch (topology) {
      case "single_nand": {
        const out = nand(A, B);
        return { out, wires: { A, B, out } };
      }
      case "not_from_nand": {
        const out = nand(A, A);
        return { out, wires: { A, out } };
      }
      case "and_from_nand": {
        const g1 = nand(A, B);
        const out = nand(g1, g1);
        return { out, wires: { A, B, g1, out } };
      }
      case "or_from_nand": {
        const g1 = nand(A, A);
        const g2 = nand(B, B);
        const out = nand(g1, g2);
        return { out, wires: { A, B, g1, g2, out } };
      }
      case "nor_from_nand": {
        const g1 = nand(A, A);
        const g2 = nand(B, B);
        const g3 = nand(g1, g2);
        const out = nand(g3, g3);
        return { out, wires: { A, B, g1, g2, g3, out } };
      }
      case "three_nand": {
        const g1 = nand(A, B);
        const g2 = nand(g1, g1); // A AND B
        const out = nand(g2, C); // NOT(A AND B AND C)
        return { out, wires: { A, B, C, g1, g2, out } };
      }
      case "xor_from_nand": {
        const g1 = nand(A, B);
        const g2 = nand(A, g1);
        const g3 = nand(B, g1);
        const out = nand(g2, g3);
        return { out, wires: { A, B, g1, g2, g3, out } };
      }
      default:
        return { out: 0, wires: {} };
    }
  }

  /* ------------------------------------------------------------------------
     Hand-Drawn SVG Circuit Renderer
     ------------------------------------------------------------------------ */
  function wireAttr(val) {
    return val
      ? 'stroke="#D64541" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"'
      : 'stroke="#1E1B18" stroke-width="2.4" stroke-dasharray="5 4" stroke-linecap="round" stroke-linejoin="round" opacity="0.62"';
  }

  function svgBattery(x, y) {
    return `
      <g transform="translate(${x},${y})">
        <line x1="0" y1="-22" x2="0" y2="22" stroke="#1E1B18" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="11" y1="-12" x2="11" y2="12" stroke="#1E1B18" stroke-width="2.6" stroke-linecap="round"/>
        <text x="-4" y="-28" font-family="Fredoka,sans-serif" font-size="16" font-weight="700" fill="#1E1B18">+</text>
        <text x="-18" y="44" font-family="Caveat,cursive" font-size="18" font-weight="700" fill="#574F46">battery</text>
      </g>
    `;
  }

  function svgSwitch(idx, label, x, y, isOn) {
    const statusColor = isOn ? "#3E6B48" : "#574F46";
    const statusText = isOn ? "● ON (1)" : "○ OFF (0)";
    const leverEndY = isOn ? 0 : -15;
    return `
      <g class="svg-switch-group" data-switch-idx="${idx}" transform="translate(${x},${y})" role="button" tabindex="0" aria-label="Toggle Switch ${label}">
        <circle cx="0" cy="-34" r="13" fill="#FFFCF5" stroke="#1E1B18" stroke-width="2"/>
        <text x="0" y="-29" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="14" font-weight="700" fill="#1E1B18">${label}</text>
        <rect class="switch-box-rect" x="-38" y="-20" width="76" height="40" rx="8" fill="#FFFDF8" stroke="#1E1B18" stroke-width="2.2"/>
        <circle cx="-22" cy="0" r="4" fill="#1E1B18"/>
        <circle cx="22" cy="0" r="4" fill="${isOn ? "#3E6B48" : "#FFFDF8"}" stroke="#1E1B18" stroke-width="2"/>
        <line x1="-20" y1="0" x2="20" y2="${leverEndY}" stroke="${isOn ? "#D64541" : "#1E1B18"}" stroke-width="3.2" stroke-linecap="round"/>
        <text x="0" y="38" text-anchor="middle" font-family="Nunito,sans-serif" font-size="12.5" font-weight="800" fill="${statusColor}">${statusText}</text>
      </g>
    `;
  }

  function svgNandGate(x, y, label, scale) {
    const s = scale || 1;
    return `
      <g transform="translate(${x},${y}) scale(${s})">
        <path d="M -34 -26 L 2 -26 C 24 -26 32 -14 32 0 C 32 14 24 26 2 26 L -34 26 Z"
              fill="#FFFDF6" stroke="#1E1B18" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="38" cy="0" r="5.5" fill="#FFFDF6" stroke="#1E1B18" stroke-width="2.4"/>
        <text x="-4" y="5" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="13.5" font-weight="700" fill="#1E1B18">${label || "NAND"}</text>
      </g>
    `;
  }

  function svgBulb(x, y, isOn) {
    const rays = isOn
      ? `
        <g stroke="#D64541" stroke-width="2.4" stroke-linecap="round">
          <line x1="0" y1="-52" x2="0" y2="-40"/>
          <line x1="-34" y1="-34" x2="-25" y2="-25"/>
          <line x1="34" y1="-34" x2="25" y2="-25"/>
          <line x1="-44" y1="-4" x2="-33" y2="-4"/>
          <line x1="44" y1="-4" x2="33" y2="-4"/>
          <line x1="-32" y1="22" x2="-23" y2="16"/>
          <line x1="32" y1="22" x2="23" y2="16"/>
        </g>
      `
      : "";
    return `
      <g transform="translate(${x},${y})">
        ${rays}
        <path d="M -22 -6 C -24 -24 -14 -34 0 -34 C 14 -34 24 -24 22 -6 C 20 5 13 10 12 18 L -12 18 C -13 10 -20 5 -22 -6 Z"
              fill="${isOn ? "#F6D55C" : "#F5EFE3"}" stroke="#1E1B18" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M -7 18 L -7 6 L -3 1 L 0 6 L 3 1 L 7 6 L 7 18" fill="none" stroke="#1E1B18" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="-11" y="18" width="22" height="12" rx="3" fill="#E6DEC8" stroke="#1E1B18" stroke-width="2.2"/>
        <line x1="-10" y1="24" x2="10" y2="24" stroke="#1E1B18" stroke-width="1.6"/>
        <path d="M -6 30 L 6 30 L 4 35 L -4 35 Z" fill="#1E1B18"/>
        <text x="0" y="54" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="14" font-weight="700" fill="#1E1B18">bulb</text>
        <text x="0" y="71" text-anchor="middle" font-family="Nunito,sans-serif" font-size="12.5" font-weight="800" fill="${isOn ? "#3E6B48" : "#574F46"}">${isOn ? "● ON (1)" : "○ OFF (0)"}</text>
      </g>
    `;
  }

  function renderCircuitSVG(topology, sw, noteText) {
    const { out, wires } = evaluateTopology(topology, sw);
    let inner = "";

    if (topology === "single_nand") {
      inner = `
        ${svgBattery(54, 160)}
        <path d="M 66 160 L 116 160 L 116 105 L 154 105" fill="none" stroke="#1E1B18" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M 116 160 L 116 215 L 154 215" fill="none" stroke="#1E1B18" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="116" cy="160" r="4" fill="#1E1B18"/>
        <path d="M 230 105 L 330 105 L 330 148 L 386 148" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 230 215 L 330 215 L 330 172 L 386 172" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 464 160 L 570 160" fill="none" ${wireAttr(wires.out)}/>
        ${svgSwitch(0, "A", 192, 105, wires.A)}
        ${svgSwitch(1, "B", 192, 215, wires.B)}
        ${svgNandGate(420, 160, "NAND", 1)}
        ${svgBulb(608, 160, out)}
        <text x="355" y="248" font-family="Caveat,cursive" font-size="20" font-weight="700" fill="#574F46">${noteText || "only OFF if A=1 and B=1"}</text>
      `;
    } else if (topology === "not_from_nand") {
      inner = `
        ${svgBattery(56, 160)}
        <path d="M 68 160 L 154 160" fill="none" stroke="#1E1B18" stroke-width="2.6"/>
        <path d="M 230 160 L 320 160" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 320 160 L 320 146 L 386 146" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 320 160 L 320 174 L 386 174" fill="none" ${wireAttr(wires.A)}/>
        <circle cx="320" cy="160" r="4.5" fill="${wires.A ? "#D64541" : "#1E1B18"}"/>
        <path d="M 464 160 L 570 160" fill="none" ${wireAttr(wires.out)}/>
        ${svgSwitch(0, "A", 192, 160, wires.A)}
        ${svgNandGate(420, 160, "NAND", 1)}
        ${svgBulb(608, 160, out)}
        <text x="275" y="244" font-family="Caveat,cursive" font-size="20" font-weight="700" fill="#574F46">${noteText || "same wire into both inputs = NOT gate!"}</text>
      `;
    } else if (topology === "and_from_nand") {
      inner = `
        ${svgBattery(44, 160)}
        <path d="M 56 160 L 94 160 L 94 105 L 122 105" fill="none" stroke="#1E1B18" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 94 160 L 94 215 L 122 215" fill="none" stroke="#1E1B18" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="94" cy="160" r="3.8" fill="#1E1B18"/>
        <path d="M 198 105 L 265 105 L 265 148 L 298 148" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 198 215 L 265 215 L 265 172 L 298 172" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 374 160 L 414 160" fill="none" ${wireAttr(wires.g1)}/>
        <path d="M 414 160 L 414 148 L 444 148" fill="none" ${wireAttr(wires.g1)}/>
        <path d="M 414 160 L 414 172 L 444 172" fill="none" ${wireAttr(wires.g1)}/>
        <circle cx="414" cy="160" r="4" fill="${wires.g1 ? "#D64541" : "#1E1B18"}"/>
        <path d="M 520 160 L 584 160" fill="none" ${wireAttr(wires.out)}/>
        ${svgSwitch(0, "A", 160, 105, wires.A)}
        ${svgSwitch(1, "B", 160, 215, wires.B)}
        ${svgNandGate(332, 160, "NAND", 0.92)}
        ${svgNandGate(478, 160, "NOT", 0.92)}
        ${svgBulb(620, 160, out)}
        <text x="275" y="256" font-family="Caveat,cursive" font-size="20" font-weight="700" fill="#574F46">${noteText || "NAND + NOT = AND gate!"}</text>
      `;
    } else if (topology === "or_from_nand") {
      inner = `
        ${svgBattery(38, 160)}
        <path d="M 50 160 L 82 160 L 82 96 L 106 96" fill="none" stroke="#1E1B18" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 82 160 L 82 224 L 106 224" fill="none" stroke="#1E1B18" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="82" cy="160" r="3.6" fill="#1E1B18"/>
        <path d="M 182 96 L 236 96 L 236 86 L 264 86" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 236 96 L 236 106 L 264 106" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 182 224 L 236 224 L 236 214 L 264 214" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 236 224 L 236 234 L 264 234" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 332 96 L 392 96 L 392 148 L 434 148" fill="none" ${wireAttr(wires.g1)}/>
        <path d="M 332 224 L 392 224 L 392 172 L 434 172" fill="none" ${wireAttr(wires.g2)}/>
        <path d="M 508 160 L 584 160" fill="none" ${wireAttr(wires.out)}/>
        ${svgSwitch(0, "A", 144, 96, wires.A)}
        ${svgSwitch(1, "B", 144, 224, wires.B)}
        ${svgNandGate(294, 96, "NAND", 0.85)}
        ${svgNandGate(294, 224, "NAND", 0.85)}
        ${svgNandGate(468, 160, "NAND", 0.9)}
        ${svgBulb(620, 160, out)}
        <text x="348" y="274" font-family="Caveat,cursive" font-size="19" font-weight="700" fill="#574F46">${noteText || "3 NANDs make an OR gate!"}</text>
      `;
    } else if (topology === "nor_from_nand") {
      inner = `
        ${svgBattery(30, 160)}
        <path d="M 42 160 L 66 160 L 66 96 L 86 96" fill="none" stroke="#1E1B18" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 66 160 L 66 224 L 86 224" fill="none" stroke="#1E1B18" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 162 96 L 204 96 L 204 88 L 226 88" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 204 96 L 204 104 L 226 104" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 162 224 L 204 224 L 204 216 L 226 216" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 204 224 L 204 232 L 226 232" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 288 96 L 336 96 L 336 150 L 366 150" fill="none" ${wireAttr(wires.g1)}/>
        <path d="M 288 224 L 336 224 L 336 170 L 366 170" fill="none" ${wireAttr(wires.g2)}/>
        <path d="M 430 160 L 460 160 L 460 150 L 484 150" fill="none" ${wireAttr(wires.g3)}/>
        <path d="M 460 160 L 460 170 L 484 170" fill="none" ${wireAttr(wires.g3)}/>
        <path d="M 548 160 L 594 160" fill="none" ${wireAttr(wires.out)}/>
        ${svgSwitch(0, "A", 124, 96, wires.A)}
        ${svgSwitch(1, "B", 124, 224, wires.B)}
        ${svgNandGate(254, 96, "NAND", 0.78)}
        ${svgNandGate(254, 224, "NAND", 0.78)}
        ${svgNandGate(394, 160, "NAND", 0.8)}
        ${svgNandGate(512, 160, "NOT", 0.8)}
        ${svgBulb(630, 160, out)}
        <text x="295" y="278" font-family="Caveat,cursive" font-size="19" font-weight="700" fill="#574F46">${noteText || "OR + NOT = NOR (only ON when A=0 & B=0)"}</text>
      `;
    } else if (topology === "three_nand") {
      inner = `
        ${svgBattery(34, 160)}
        <path d="M 46 160 L 76 160 L 76 74 L 102 74" fill="none" stroke="#1E1B18" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 76 160 L 102 160" fill="none" stroke="#1E1B18" stroke-width="2.2"/>
        <path d="M 76 160 L 76 248 L 102 248" fill="none" stroke="#1E1B18" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="76" cy="160" r="3.6" fill="#1E1B18"/>
        <path d="M 178 74 L 244 74 L 244 106 L 274 106" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 178 160 L 244 160 L 244 128 L 274 128" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 338 117 L 368 117 L 368 107 L 392 107" fill="none" ${wireAttr(wires.g1)}/>
        <path d="M 368 117 L 368 127 L 392 127" fill="none" ${wireAttr(wires.g1)}/>
        <path d="M 456 117 L 486 117 L 486 166 L 504 166" fill="none" ${wireAttr(wires.g2)}/>
        <path d="M 178 248 L 486 248 L 486 190 L 504 190" fill="none" ${wireAttr(wires.C)}/>
        <path d="M 568 178 L 604 178" fill="none" ${wireAttr(wires.out)}/>
        ${svgSwitch(0, "A", 140, 74, wires.A)}
        ${svgSwitch(1, "B", 140, 160, wires.B)}
        ${svgSwitch(2, "C", 140, 248, wires.C)}
        ${svgNandGate(304, 117, "NAND", 0.8)}
        ${svgNandGate(422, 117, "NOT", 0.8)}
        ${svgNandGate(534, 178, "NAND", 0.82)}
        ${svgBulb(638, 178, out)}
        <text x="242" y="286" font-family="Caveat,cursive" font-size="19" font-weight="700" fill="#574F46">${noteText || "3-switch lock: OFF only when A, B, and C are all ON!"}</text>
      `;
    } else if (topology === "xor_from_nand") {
      inner = `
        ${svgBattery(30, 160)}
        <path d="M 42 160 L 66 160 L 66 94 L 88 94" fill="none" stroke="#1E1B18" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 66 160 L 66 226 L 88 226" fill="none" stroke="#1E1B18" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 164 94 L 222 94 L 222 148 L 246 148" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 222 94 L 372 94" fill="none" ${wireAttr(wires.A)}/>
        <path d="M 164 226 L 222 226 L 222 172 L 246 172" fill="none" ${wireAttr(wires.B)}/>
        <path d="M 222 226 L 372 226" fill="none" ${wireAttr(wires.B)}/>
        <circle cx="222" cy="94" r="3.6" fill="${wires.A ? "#D64541" : "#1E1B18"}"/>
        <circle cx="222" cy="226" r="3.6" fill="${wires.B ? "#D64541" : "#1E1B18"}"/>
        <path d="M 310 160 L 346 160 L 346 114 L 372 114" fill="none" ${wireAttr(wires.g1)}/>
        <path d="M 346 160 L 346 206 L 372 206" fill="none" ${wireAttr(wires.g1)}/>
        <circle cx="346" cy="160" r="3.6" fill="${wires.g1 ? "#D64541" : "#1E1B18"}"/>
        <path d="M 436 104 L 468 104 L 468 150 L 490 150" fill="none" ${wireAttr(wires.g2)}/>
        <path d="M 436 216 L 468 216 L 468 170 L 490 170" fill="none" ${wireAttr(wires.g3)}/>
        <path d="M 554 160 L 598 160" fill="none" ${wireAttr(wires.out)}/>
        ${svgSwitch(0, "A", 126, 94, wires.A)}
        ${svgSwitch(1, "B", 126, 226, wires.B)}
        ${svgNandGate(276, 160, "NAND", 0.78)}
        ${svgNandGate(402, 104, "NAND", 0.78)}
        ${svgNandGate(402, 216, "NAND", 0.78)}
        ${svgNandGate(520, 160, "NAND", 0.78)}
        ${svgBulb(634, 160, out)}
        <text x="278" y="284" font-family="Caveat,cursive" font-size="19" font-weight="700" fill="#574F46">${noteText || "4 NANDs = XOR (lights when A and B are different!)"}</text>
      `;
    }

    return `
      <svg class="circuit-svg" viewBox="0 0 690 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interactive NAND circuit diagram">
        ${inner}
      </svg>
    `;
  }


  /* ------------------------------------------------------------------
     Home page: hero circuit + live Top 3 preview
     ------------------------------------------------------------------ */
  function initHome() {
    const stage = $("heroCircuitStage");
    const statusText = $("heroCircuitStatus");
    const flipBtn = $("heroFlipBtn");
    if (stage) {
      let sw = [0, 1];
      const render = () => {
        const { out } = evaluateTopology("single_nand", sw);
        stage.innerHTML = renderCircuitSVG("single_nand", sw, out ? "you did it! bulb is ON" : "both ON, so NAND turns OFF!");
        stage.querySelectorAll(".svg-switch-group").forEach(function (el) {
          const toggle = function () {
            const i = Number(el.getAttribute("data-switch-idx"));
            sw[i] = sw[i] ? 0 : 1;
            render();
          };
          el.addEventListener("click", toggle);
          el.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
          });
        });
        if (statusText) {
          statusText.textContent = out
            ? "Bulb is ON - click A or B to test NAND!"
            : "Bulb is OFF (A=1 & B=1) - flip one back!";
        }
      };
      if (flipBtn) flipBtn.addEventListener("click", function () { sw[0] = sw[0] ? 0 : 1; render(); });
      render();
    }

    const top3 = $("homeTop3List");
    if (top3) {
      apiLeaderboard("speedrun").then((data) => {
        const rows = (data.leaderboard || []).slice(0, 3);
        if (!rows.length) {
          top3.innerHTML = '<div class="lb-empty" style="grid-column:1/-1;padding:20px;">No speedrun times yet - be the first to post one from <a href="puzzles.html">Timed Challenge</a>!</div>';
          return;
        }
        top3.innerHTML = rows.map((row) => `
          <div class="home-lb-card">
            <span class="lb-rank-num">#${row.rank}</span>
            ${avatarHTML(row.handle)}
            <div class="lb-player">
              <div class="lb-handle">@${esc(row.handle)}</div>
              <div class="lb-sub">${qualityBadge(row.rank) ? qualitySealSVG(row.rank, 20) + " " + esc(qualityBadge(row.rank).title) : "Chapter 1 Speedrun"}</div>
            </div>
            <div class="lb-stats"><div class="lb-time">${formatTime(row.time_ms)}</div><div class="lb-puzzles">${plural(row.puzzles_solved, "puzzle")}</div></div>
          </div>`).join("");
      }).catch(() => {
        top3.innerHTML = '<div class="lb-empty" style="grid-column:1/-1;padding:20px;">Live rankings are resting for a moment. <a href="leaderboard.html">Open the Leaderboard</a></div>';
      });
    }
  }

  /* ------------------------------------------------------------------
     Chapter 1 — 8 core gate puzzles (hand-drawn layouts from V1)
     ------------------------------------------------------------------ */
  const CH1 = [
    { id: 1, title: "Meet the NAND Gate", difficulty: "Easy", topology: "single_nand", switches: ["A", "B"], initial: [0, 0],
      targets: [{ name: "Bulb", value: 0 }],
      desc: "NAND stands for NOT-AND. Every TapeOut circuit starts with this tiny universal gate. Flip switches A and B to discover the one combo that turns the bulb OFF.",
      goal: "Make the bulb turn OFF (output = 0).", hint: "A NAND gate outputs 1 almost all the time. It only turns OFF when BOTH Switch A and Switch B are ON.", note: "only OFF when A=1 and B=1" },
    { id: 2, title: "Light the Lamp", difficulty: "Easy", topology: "single_nand", switches: ["A", "B"], initial: [1, 1],
      targets: [{ name: "Bulb", value: 1 }],
      desc: "Right now both switches are ON, so the NAND gate is holding the bulb OFF. Can you make the lamp glow again?",
      goal: "Make the bulb turn ON (output = 1).", hint: "Turn OFF either Switch A, Switch B, or both - any combination except (1, 1) lights a NAND gate!", note: "try flipping A or B to OFF" },
    { id: 3, title: "NOT from NAND", difficulty: "Easy", topology: "not_from_nand", switches: ["A"], initial: [1],
      targets: [{ name: "Bulb", value: 1 }],
      desc: "Wire one switch into BOTH inputs of a NAND gate and it becomes a NOT gate (an inverter). Whatever goes in comes out flipped!",
      goal: "Make the bulb turn ON (output = 1).", hint: "Since NOT flips the input, setting Switch A to OFF (0) makes the output ON (1).", note: "NAND(A, A) = NOT A" },
    { id: 4, title: "AND from NAND", difficulty: "Medium", topology: "and_from_nand", switches: ["A", "B"], initial: [0, 0],
      targets: [{ name: "Bulb", value: 1 }],
      desc: "Put a NOT gate right after a NAND gate and the two NOTs cancel out - giving you a pure AND gate built purely from NANDs.",
      goal: "Light the bulb (output = 1).", hint: "An AND gate only lights up when BOTH Switch A and Switch B are ON.", note: "NAND followed by NOT = AND" },
    { id: 5, title: "OR from NAND", difficulty: "Medium", topology: "or_from_nand", switches: ["A", "B"], initial: [0, 0],
      targets: [{ name: "Bulb", value: 1 }],
      desc: "Invert A, invert B, then feed both into a third NAND gate. By De Morgan's law, you just built an OR gate!",
      goal: "Light the bulb (output = 1).", hint: "An OR gate turns ON whenever Switch A is ON, Switch B is ON, or both are ON.", note: "3 NAND gates = OR gate" },
    { id: 6, title: "NOR Challenge", difficulty: "Medium", topology: "nor_from_nand", switches: ["A", "B"], initial: [1, 0],
      targets: [{ name: "Bulb", value: 1 }],
      desc: "Add one more inverter after an OR gate and you get NOR (NOT-OR). It is picky - only one exact switch setting lights the bulb.",
      goal: "Light the bulb (output = 1).", hint: "NOR means 'neither A nor B'. Make sure BOTH Switch A and Switch B are OFF (0).", note: "only ON when A=0 and B=0" },
    { id: 7, title: "The 3-Switch Lock", difficulty: "Challenge", topology: "three_nand", switches: ["A", "B", "C"], initial: [0, 1, 0],
      targets: [{ name: "Bulb", value: 0 }],
      desc: "Real chips chain many gates together. Here three switches feed a 3-input NAND lock: (A AND B) NAND C. Find the single key combination that turns the bulb OFF.",
      goal: "Unlock the circuit by turning the bulb OFF (output = 0).", hint: "For the final NAND gate to output 0, both of its inputs must be 1: so (A AND B) must be 1, AND Switch C must be 1.", note: "OFF only when A=1, B=1, C=1" },
    { id: 8, title: "Final Boss: XOR from 4 NANDs", difficulty: "Challenge", topology: "xor_from_nand", switches: ["A", "B"], initial: [1, 1],
      targets: [{ name: "Bulb", value: 1 }],
      desc: "XOR (Exclusive-OR) is the heart of binary addition inside real CPUs - and it takes just 4 NAND gates! Right now A and B match, so the bulb is OFF.",
      goal: "Make the bulb turn ON (output = 1).", hint: "XOR lights the bulb only when Switch A and Switch B are DIFFERENT (one ON, one OFF).", note: "lights only when A is not equal to B" }
  ];

  /* ------------------------------------------------------------------
     Generic NAND netlist engine (used by Chapter 2 + Daily)
     gates: { id, a, b } where a/b are input names, gate ids, or 0/1 constants.
     Feedback loops (SR-Latch) are evaluated by relaxation from the previous state.
     ------------------------------------------------------------------ */
  function evalNet(gates, inputs, prev) {
    const vals = {};
    const read = (ref) => {
      if (ref === 0 || ref === 1) return ref;
      if (Object.prototype.hasOwnProperty.call(inputs, ref)) return inputs[ref] ? 1 : 0;
      if (Object.prototype.hasOwnProperty.call(vals, ref)) return vals[ref];
      return prev && prev[ref] ? 1 : 0;
    };
    gates.forEach((g) => { vals[g.id] = prev && prev[g.id] ? 1 : 0; });
    let stable = false;
    for (let iter = 0; iter < 40; iter++) {
      let changed = false;
      gates.forEach((g) => {
        const v = nand(read(g.a), read(g.b));
        if (v !== vals[g.id]) { vals[g.id] = v; changed = true; }
      });
      if (!changed) { stable = true; break; }
    }
    return { vals, stable };
  }

  const XNOR_GATES = [
    { id: "g1", a: "A", b: "B" }, { id: "g2", a: "A", b: "g1" }, { id: "g3", a: "B", b: "g1" },
    { id: "x", a: "g2", b: "g3" }, { id: "q", a: "x", b: "x" }
  ];
  const MUX_GATES = [
    { id: "ns", a: "S", b: "S" }, { id: "p", a: "D0", b: "ns" }, { id: "r", a: "D1", b: "S" }, { id: "q", a: "p", b: "r" }
  ];
  const HALF_GATES = [
    { id: "g1", a: "A", b: "B" }, { id: "g2", a: "A", b: "g1" }, { id: "g3", a: "B", b: "g1" },
    { id: "sum", a: "g2", b: "g3" }, { id: "carry", a: "g1", b: "g1" }
  ];
  const DEC_GATES = [
    { id: "na", a: "A", b: "A" }, { id: "nb", a: "B", b: "B" },
    { id: "n0", a: "na", b: "nb" }, { id: "y0", a: "n0", b: "n0" },
    { id: "n1", a: "na", b: "B" }, { id: "y1", a: "n1", b: "n1" },
    { id: "n2", a: "A", b: "nb" }, { id: "y2", a: "n2", b: "n2" },
    { id: "n3", a: "A", b: "B" }, { id: "y3", a: "n3", b: "n3" }
  ];
  const MAJ_GATES = [
    { id: "ab", a: "A", b: "B" }, { id: "bc", a: "B", b: "C" }, { id: "ac", a: "A", b: "C" },
    { id: "nac", a: "ac", b: "ac" },
    { id: "o1", a: "ab", b: "bc" }, { id: "no1", a: "o1", b: "o1" }, { id: "q", a: "no1", b: "ac" }
  ];
  // Active-low SR latch built from two cross-coupled NANDs, fed by S and R through inverters.
  const SR_GATES = [
    { id: "sb", a: "S", b: "S" }, { id: "rb", a: "R", b: "R" }, { id: "q", a: "sb", b: "nq" }, { id: "nq", a: "rb", b: "q" }
  ];

  /* ------------------------------------------------------------------
     Chapter 2 — 6 real chip logic puzzles
     ------------------------------------------------------------------ */
  const CH2 = [
    { id: 1, title: "XNOR: The Equality Checker", difficulty: "Medium", kind: "xnor", gates: XNOR_GATES, switches: ["A", "B"], initial: [1, 0],
      outputs: [{ name: "OUT", from: "q" }], targets: [{ name: "OUT", value: 1 }],
      desc: "Chips constantly compare bits. XOR inverted by one more NAND becomes XNOR - it outputs 1 only when both inputs are the SAME.",
      goal: "Make the OUT bulb turn ON (XNOR = 1).", hint: "XNOR is ON when A and B match: both 0 or both 1." },
    { id: 2, title: "2-to-1 Multiplexer", difficulty: "Medium", kind: "mux", gates: MUX_GATES, switches: ["D0", "D1", "S"], initial: [0, 1, 0],
      outputs: [{ name: "OUT", from: "q" }], targets: [{ name: "OUT", value: 1 }],
      desc: "A multiplexer is a data switch: S picks which input reaches OUT. When S = 0, OUT copies D0. When S = 1, OUT copies D1. D0 is OFF and D1 is ON right now.",
      goal: "Route a 1 to the OUT bulb.", hint: "Either keep S = 0 and turn D0 ON, or set S = 1 so OUT follows D1 (which is already ON)." },
    { id: 3, title: "Half Adder", difficulty: "Hard", kind: "half", gates: HALF_GATES, switches: ["A", "B"], initial: [1, 1],
      outputs: [{ name: "Sum", from: "sum" }, { name: "Carry", from: "carry" }], targets: [{ name: "Sum", value: 1 }, { name: "Carry", value: 0 }],
      desc: "Binary addition in one tiny block: Sum is A XOR B, Carry is A AND B. 1 + 1 = 10 in binary, so right now Sum is 0 and Carry is 1.",
      goal: "Make Sum = 1 and Carry = 0 (the result of adding two different bits).", hint: "Sum is 1 only when A and B are different. Carry is 0 unless both are 1." },
    { id: 4, title: "2-to-4 Decoder", difficulty: "Hard", kind: "decoder", gates: DEC_GATES, switches: ["A", "B"], initial: [0, 0],
      outputs: [{ name: "Y0", from: "y0" }, { name: "Y1", from: "y1" }, { name: "Y2", from: "y2" }, { name: "Y3", from: "y3" }],
      targets: [{ name: "Y0", value: 0 }, { name: "Y1", value: 0 }, { name: "Y2", value: 1 }, { name: "Y3", value: 0 }],
      desc: "A decoder turns a binary address into one selected line. A is the high bit, B the low bit, so line number = 2A + B. Only that one output goes HIGH.",
      goal: "Select line Y2: make Y2 = 1 while Y0, Y1 and Y3 stay 0.", hint: "Line 2 in binary is 10, so set A = 1 and B = 0." },
    { id: 5, title: "Majority Vote", difficulty: "Hard", kind: "majority", gates: MAJ_GATES, switches: ["A", "B", "C"], initial: [1, 0, 0],
      outputs: [{ name: "OUT", from: "q" }], targets: [{ name: "OUT", value: 1 }],
      desc: "Fault-tolerant chips vote: OUT = (A AND B) OR (B AND C) OR (A AND C). The output is 1 when at least two of the three inputs are 1.",
      goal: "Win the vote - turn the OUT bulb ON.", hint: "Turn ON at least two of A, B and C." },
    { id: 6, title: "SR-Latch: 1-Bit Memory", difficulty: "Boss", kind: "sr", gates: SR_GATES, switches: ["S", "R"], initial: [0, 0], stateful: true,
      outputs: [{ name: "Q", from: "q" }], targets: [{ name: "Q", value: 1 }], requireHold: true,
      desc: "Cross-couple two NAND gates and the circuit REMEMBERS. Pulse S (Set) to store 1, pulse R (Reset) to store 0. When both are released, Q keeps its last value.",
      goal: "Store a 1 and keep it: make Q = 1 with both S and R released (0).", hint: "Turn S ON to set Q = 1, then turn S back OFF. The latch holds the 1. If Q is 0 and S is OFF, it will stay 0." }
  ];

  function inputsFromSwitches(puzzle, sw) {
    const o = {};
    puzzle.switches.forEach((name, i) => { o[name] = sw[i] ? 1 : 0; });
    return o;
  }

  // Evaluate any puzzle. mem is the previous gate state for stateful circuits.
  function evalPuzzle(puzzle, sw, mem) {
    if (puzzle.gates) {
      const res = evalNet(puzzle.gates, inputsFromSwitches(puzzle, sw), mem);
      const outs = {};
      puzzle.outputs.forEach((o) => { outs[o.name] = res.vals[o.from] ? 1 : 0; });
      return { outs, mem: res.vals, stable: res.stable };
    }
    const r = evaluateTopology(puzzle.topology, sw);
    return { outs: { Bulb: r.out ? 1 : 0 }, mem: null, stable: true, wires: r.wires };
  }

  function puzzleSolved(puzzle, sw, result) {
    const ok = puzzle.targets.every((t) => result.outs[t.name] === t.value);
    if (!ok) return false;
    if (puzzle.requireHold && sw.some((v) => v)) return false;
    return true;
  }

  function allCombos(n) {
    const out = [];
    for (let i = 0; i < (1 << n); i++) {
      const row = [];
      for (let b = n - 1; b >= 0; b--) row.push((i >> b) & 1);
      out.push(row);
    }
    return out;
  }

  function buildTruthTableHTML(puzzle, sw, mem) {
    if (puzzle.stateful) {
      return `<table class="truth-table"><thead><tr><th>S</th><th>R</th><th>Q next</th></tr></thead><tbody>
        <tr><td>0</td><td>0</td><td>holds Q</td></tr>
        <tr><td>1</td><td>0</td><td>1 (set)</td></tr>
        <tr><td>0</td><td>1</td><td>0 (reset)</td></tr>
        <tr><td>1</td><td>1</td><td>not used</td></tr>
      </tbody></table>`;
    }
    const outs = puzzle.outputs ? puzzle.outputs.map((o) => o.name) : ["Out"];
    const head = puzzle.switches.map((s) => `<th>${esc(s)}</th>`).join("") + outs.map((o) => `<th>${esc(o)}</th>`).join("");
    const rows = allCombos(puzzle.switches.length).map((row) => {
      const res = evalPuzzle(puzzle, row, null);
      const current = row.every((v, i) => v === (sw[i] ? 1 : 0));
      const vals = puzzle.outputs ? puzzle.outputs.map((o) => res.outs[o.name]) : [res.outs.Bulb];
      return `<tr class="${current ? "current-row" : ""}">${row.map((v) => `<td>${v}</td>`).join("")}${vals.map((v) => `<td>${v}</td>`).join("")}</tr>`;
    }).join("");
    return `<table class="truth-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
  }

  /* ------------------------------------------------------------------
     Block-diagram renderer for Chapter 2 + Daily chip circuits.
     Each block is a labelled NAND-built logic block; wires show live values
     (solid red = 1, dashed ink = 0).
     ------------------------------------------------------------------ */
  const BLOCK_DIAGRAMS = {
    xnor: {
      blocks: [
        { label: "XOR", sub: "4 NANDs", x: 330, y: 165, ins: ["A", "B"], out: "x" },
        { label: "NOT", sub: "1 NAND", x: 520, y: 165, ins: ["x"], out: "q" }
      ],
      note: "XOR then NOT = XNOR (ON when A and B match)"
    },
    mux: {
      blocks: [
        { label: "NOT", sub: "", x: 270, y: 300, ins: ["S"], out: "ns" },
        { label: "NAND", sub: "", x: 420, y: 100, ins: ["D0", "ns"], out: "p" },
        { label: "NAND", sub: "", x: 420, y: 225, ins: ["D1", "S"], out: "r" },
        { label: "NAND", sub: "", x: 575, y: 165, ins: ["p", "r"], out: "q" }
      ],
      note: "S = 0 picks D0,  S = 1 picks D1"
    },
    half: {
      blocks: [
        { label: "XOR", sub: "4 NANDs", x: 360, y: 105, ins: ["A", "B"], out: "sum" },
        { label: "AND", sub: "2 NANDs", x: 360, y: 240, ins: ["A", "B"], out: "carry" }
      ],
      note: "Sum = A XOR B,   Carry = A AND B"
    },
    decoder: {
      blocks: [
        { label: "AND", sub: "notA, notB", x: 400, y: 62, ins: ["A", "B"], out: "y0" },
        { label: "AND", sub: "notA, B", x: 400, y: 142, ins: ["A", "B"], out: "y1" },
        { label: "AND", sub: "A, notB", x: 400, y: 222, ins: ["A", "B"], out: "y2" },
        { label: "AND", sub: "A, B", x: 400, y: 302, ins: ["A", "B"], out: "y3" }
      ],
      note: "selected line = 2A + B"
    },
    majority: {
      blocks: [
        { label: "AND", sub: "A, B", x: 300, y: 70, ins: ["A", "B"], out: "ab" },
        { label: "AND", sub: "B, C", x: 300, y: 170, ins: ["B", "C"], out: "bc" },
        { label: "AND", sub: "A, C", x: 300, y: 270, ins: ["A", "C"], out: "ac" },
        { label: "OR", sub: "3 NANDs", x: 500, y: 120, ins: ["ab", "bc"], out: "no1" },
        { label: "OR", sub: "3 NANDs", x: 620, y: 195, ins: ["no1", "ac"], out: "q" }
      ],
      note: "OUT = 1 when at least two inputs are 1"
    },
    sr: {
      blocks: [
        { label: "NOT", sub: "", x: 270, y: 105, ins: ["S"], out: "sb" },
        { label: "NOT", sub: "", x: 270, y: 235, ins: ["R"], out: "rb" },
        { label: "NAND", sub: "", x: 450, y: 105, ins: ["sb", "nq"], out: "q" },
        { label: "NAND", sub: "", x: 450, y: 235, ins: ["rb", "q"], out: "nq" }
      ],
      note: "cross-coupled NANDs remember the last set or reset"
    }
  };

  function renderBlockSVG(puzzle, sw, result) {
    const W = 760, H = 370;
    const d = BLOCK_DIAGRAMS[puzzle.kind];
    const inputs = inputsFromSwitches(puzzle, sw);
    const vals = result.mem || {};
    const val = (ref) => (Object.prototype.hasOwnProperty.call(inputs, ref) ? inputs[ref] : (vals[ref] ? 1 : 0));
    const n = puzzle.switches.length;
    const swY = (i) => (n === 1 ? 170 : n === 2 ? 110 + i * 130 : 75 + i * 105);
    const srcPos = {};
    puzzle.switches.forEach((name, i) => { srcPos[name] = { x: 150, y: swY(i) }; });
    const BW = 92, BH = 50;
    d.blocks.forEach((b) => { srcPos[b.out] = { x: b.x + BW / 2 + 6, y: b.y }; });

    let wires = "";
    const dot = (x, y, v) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${v ? "#D64541" : "#1E1B18"}"/>`;
    d.blocks.forEach((b) => {
      const pins = b.ins.length === 1 ? [b.y] : [b.y - 13, b.y + 13];
      b.ins.forEach((ref, k) => {
        const s = srcPos[ref];
        if (!s) return;
        const tx = b.x - BW / 2;
        const ty = pins[k];
        const mx = Math.round((s.x + tx) / 2);
        const v = val(ref);
        wires += `<path d="M ${s.x} ${s.y} L ${mx} ${s.y} L ${mx} ${ty} L ${tx} ${ty}" fill="none" ${wireAttr(v)}/>`;
      });
    });

    const outs = puzzle.outputs;
    const bulbX = 705;
    const bulbY = (k) => (outs.length === 1 ? 170 : outs.length === 2 ? 105 + k * 135 : 62 + k * 80);
    let bulbs = "";
    outs.forEach((o, k) => {
      const s = srcPos[o.from];
      const by = bulbY(k);
      const v = result.outs[o.name];
      const bx = bulbX - 30;
      if (s) wires += `<path d="M ${s.x} ${s.y} L ${bx - 18} ${s.y} L ${bx - 18} ${by} L ${bx} ${by}" fill="none" ${wireAttr(v)}/>`;
      const small = outs.length > 2 ? 0.62 : outs.length === 2 ? 0.8 : 0.9;
      bulbs += `<g transform="translate(${bulbX},${by}) scale(${small})">${svgBulb(0, 0, v).replace(">bulb<", ">" + esc(o.name) + "<")}</g>`;
    });

    let blocks = "";
    d.blocks.forEach((b) => {
      const ov = val(b.out);
      blocks += `<g transform="translate(${b.x},${b.y})">
        <rect x="${-BW / 2}" y="${-BH / 2}" width="${BW}" height="${BH}" rx="10" fill="#FFFDF6" stroke="#1E1B18" stroke-width="2.4"/>
        <text x="0" y="${b.sub ? -1 : 6}" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="17" font-weight="700" fill="#1E1B18">${esc(b.label)}</text>
        ${b.sub ? `<text x="0" y="16" text-anchor="middle" font-family="Caveat, cursive" font-size="14" font-weight="700" fill="#574F46">${esc(b.sub)}</text>` : ""}
        <circle cx="${BW / 2 + 6}" cy="0" r="4.5" fill="${ov ? "#D64541" : "#FFFDF6"}" stroke="#1E1B18" stroke-width="2"/>
      </g>`;
    });

    let switches = "";
    puzzle.switches.forEach((name, i) => {
      switches += svgSwitch(i, name, 110, swY(i), sw[i]);
    });

    return `<svg class="circuit-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(puzzle.title)} circuit diagram">
      ${svgBattery(34, 180)}
      ${wires}${blocks}${bulbs}${switches}
      <text x="380" y="352" text-anchor="middle" font-family="Caveat, cursive" font-size="20" font-weight="700" fill="#574F46">${esc(d.note)}</text>
    </svg>`;
  }

  function renderPuzzleSVG(puzzle, sw, result) {
    if (puzzle.gates) return renderBlockSVG(puzzle, sw, result);
    return renderCircuitSVG(puzzle.topology, sw, puzzle.note);
  }

  /* ------------------------------------------------------------------
     Puzzles page: Chapter 1 + 2, Normal mode + Timed Challenge
     ------------------------------------------------------------------ */
  function initPuzzles() {
    const stage = $("puzzleCircuitStage");
    if (!stage) return;

    const params = new URLSearchParams(window.location.search);
    let chapter = params.get("ch") === "2" ? 2 : 1;
    let timed = params.get("mode") === "timed";
    const list = () => (chapter === 2 ? CH2 : CH1);
    const solvedKey = () => (chapter === 2 ? "ch2Solved" : "ch1Solved");
    const boardName = () => (chapter === 2 ? "chapter2" : "speedrun");

    let currentIndex = 0;
    const pParam = Number(params.get("p"));
    if (pParam >= 1 && pParam <= list().length) currentIndex = pParam - 1;
    let sw = list()[currentIndex].initial.slice();
    let mem = { q: 0, nq: 1 };
    let result = null;
    let runSolved = new Set();
    let runStart = 0;
    let runElapsed = 0;
    let runFinished = false;
    let runTimer = null;
    let countedThisVisit = false;
    let state = loadState();

    const els = {
      pills: $("puzzlePills"), progressText: $("puzzleProgressText"), progressFill: $("puzzleProgressFill"),
      level: $("puzzleLevelTag"), diff: $("puzzleDiffTag"), title: $("puzzleTitle"), desc: $("puzzleDesc"),
      goal: $("puzzleGoalText"), switches: $("switchControls"), hint: $("hintBox"), hintBtn: $("hintBtn"),
      reset: $("resetPuzzleBtn"), truth: $("truthTableHost"), feedback: $("puzzleFeedback"),
      prev: $("prevPuzzleBtn"), next: $("nextPuzzleBtn"), step: $("boardStepNote"),
      ch1: $("ch1TabBtn"), ch2: $("ch2TabBtn"), normal: $("normalModeBtn"), timedBtn: $("timedModeBtn"),
      bar: $("speedrunBar"), clock: $("speedrunClock"), meta: $("speedrunRunMeta"), restart: $("restartSpeedrunBtn"),
      openSubmit: $("openSubmitPanelBtn"), submitBox: $("speedrunSubmitBox"), submitSummary: $("speedrunSubmitSummary"),
      handle: $("speedrunHandleInput"), submitBtn: $("submitSpeedrunBtn"), submitStatus: $("speedrunSubmitStatus"),
      copyText: $("copyScorecardBtn"), topList: $("speedrunTopList")
    };

    function isSolvedNow(p) {
      return timed ? runSolved.has(p.id) : state[solvedKey()].includes(p.id);
    }

    function stopClock() {
      if (runTimer) { clearInterval(runTimer); runTimer = null; }
    }
    function startRun() {
      stopClock();
      runSolved = new Set();
      runFinished = false;
      runElapsed = 0;
      runStart = Date.now();
      runTimer = setInterval(() => {
        runElapsed = Date.now() - runStart;
        if (els.clock) els.clock.textContent = formatTime(runElapsed);
      }, 100);
      if (els.clock) els.clock.textContent = "00:00.0";
      if (els.submitBox) els.submitBox.style.display = "none";
      if (els.openSubmit) els.openSubmit.style.display = "none";
      setStatus(els.submitStatus, "");
    }

    function renderPills() {
      const L = list();
      if (els.pills) {
        els.pills.innerHTML = L.map((p, i) => `<button type="button" class="puzzle-pill ${i === currentIndex ? "active" : ""} ${isSolvedNow(p) ? "solved" : ""}" data-idx="${i}" aria-label="Level ${p.id}: ${esc(p.title)}">${p.id}</button>`).join("");
        els.pills.querySelectorAll(".puzzle-pill").forEach((b) => b.addEventListener("click", () => goTo(Number(b.getAttribute("data-idx")), true)));
      }
      const count = L.filter(isSolvedNow).length;
      if (els.progressText) els.progressText.textContent = `${count} / ${L.length} solved`;
      if (els.progressFill) els.progressFill.style.width = Math.round((count / L.length) * 100) + "%";
    }

    function renderSwitches(p) {
      if (!els.switches) return;
      els.switches.innerHTML = p.switches.map((name, i) => `<button type="button" class="switch-toggle-btn ${sw[i] ? "is-on" : ""}" data-sw="${i}" aria-pressed="${sw[i] ? "true" : "false"}"><span class="switch-dot"></span> ${esc(name)} = ${sw[i] ? 1 : 0}</button>`).join("");
      els.switches.querySelectorAll("[data-sw]").forEach((b) => b.addEventListener("click", () => toggle(Number(b.getAttribute("data-sw")))));
    }

    function toggle(i) {
      sw[i] = sw[i] ? 0 : 1;
      countedThisVisit = false;
      renderBoard(true);
    }

    function goTo(i, scroll) {
      const L = list();
      currentIndex = Math.max(0, Math.min(L.length - 1, i));
      sw = L[currentIndex].initial.slice();
      mem = { q: 0, nq: 1 };
      countedThisVisit = false;
      if (els.hint) { els.hint.classList.remove("visible"); els.hint.textContent = ""; }
      renderAll();
      if (scroll && stage) stage.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    function renderBoard(fromToggle) {
      const p = list()[currentIndex];
      result = evalPuzzle(p, sw, p.stateful ? mem : null);
      if (p.stateful) mem = result.mem;
      stage.innerHTML = renderPuzzleSVG(p, sw, result);
      stage.querySelectorAll(".svg-switch-group").forEach((el) => {
        const t = () => toggle(Number(el.getAttribute("data-switch-idx")));
        el.addEventListener("click", t);
        el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t(); } });
      });
      renderSwitches(p);
      if (els.truth) els.truth.innerHTML = buildTruthTableHTML(p, sw, mem);

      const solved = puzzleSolved(p, sw, result);
      if (solved && !countedThisVisit) {
        countedThisVisit = true;
        if (timed) {
          runSolved.add(p.id);
        }
        const key = solvedKey();
        if (!state[key].includes(p.id)) {
          state[key].push(p.id);
          saveState(state);
        }
        if (timed) checkRunComplete();
      }
      if (els.feedback) {
        const outText = p.outputs ? p.outputs.map((o) => `${o.name} = ${result.outs[o.name]}`).join(", ") : `Bulb = ${result.outs.Bulb}`;
        if (solved) {
          els.feedback.className = "feedback-banner visible success";
          const allDone = list().every(isSolvedNow);
          const lastMsg = timed
            ? (allDone ? "Run complete! Press Post Your Score \u2192 to post it to the leaderboard." : "Last puzzle of this chapter \u2014 solve every puzzle in the run to finish.")
            : chapter === 1
            ? (allDone ? "Chapter 1 complete \u2014 all 8 solved! Press Next Chapter \u2192 for Chapter 2: Chip Logic." : "Last puzzle of Chapter 1! Press Next Chapter \u2192 to continue.")
            : (allDone ? "You finished everything \u2014 all 14 puzzles solved! Press Finish to get your scorecard." : "Last puzzle! Press Finish to get your scorecard.");
          els.feedback.innerHTML = `<span class="red-pencil-tick">${svgIcon(ICONS.check)}</span> <span class="feedback-msg">Solved! ${esc(outText)}. ${currentIndex < list().length - 1 ? "Press Next Puzzle \u2192" : lastMsg}</span>`;
        } else if (fromToggle) {
          els.feedback.className = "feedback-banner visible try-again";
          els.feedback.innerHTML = `<span class="feedback-msg">Not yet: ${esc(outText)}. Keep tracing the wires!</span>`;
        } else if (isSolvedNow(p) && !timed) {
          els.feedback.className = "feedback-banner visible success";
          els.feedback.innerHTML = `<span class="red-pencil-tick">${svgIcon(ICONS.check)}</span> <span class="feedback-msg">You already solved this level. Replay it anytime!</span>`;
        } else {
          els.feedback.className = "feedback-banner";
          els.feedback.innerHTML = "";
        }
      }
      updateNextBtn(solved);
      renderPills();
    }

    function checkRunComplete() {
      const L = list();
      if (runSolved.size < L.length || runFinished) return;
      runFinished = true;
      runElapsed = Date.now() - runStart;
      stopClock();
      if (els.clock) els.clock.textContent = formatTime(runElapsed);
      const sk = chapter === 2 ? "ch2" : "ch1";
      const rec = state.speedrun[sk];
      rec.completed = true;
      if (rec.bestMs == null || runElapsed < rec.bestMs) rec.bestMs = runElapsed;
      saveState(state);
      if (els.meta) els.meta.textContent = `Run complete! Chapter ${chapter} solved in ${formatTime(runElapsed)}. Post it to the Global Leaderboard.`;
      if (els.submitBox) els.submitBox.style.display = "";
      if (els.submitSummary) els.submitSummary.textContent = `${plural(L.length, "puzzle")} solved in ${formatTime(runElapsed)} - enter your X handle to post.`;
      if (els.handle && !els.handle.value && state.handle) els.handle.value = "@" + state.handle;
      loadSpeedrunTop();
    }

    function renderRunBar() {
      if (els.bar) els.bar.classList.toggle("visible", timed);
      if (els.normal) els.normal.classList.toggle("active", !timed);
      if (els.timedBtn) els.timedBtn.classList.toggle("active", timed);
      if (els.ch1) els.ch1.classList.toggle("active", chapter === 1);
      if (els.ch2) els.ch2.classList.toggle("active", chapter === 2);
      if (timed && els.meta && !runFinished) {
        els.meta.textContent = `Timed run active - solve all ${list().length} Chapter ${chapter} puzzles as fast as you can! Solved this run: ${runSolved.size} / ${list().length}`;
      }
    }

    const NEXT_ARROW = ' <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/></svg>';
    function updateNextBtn(solved) {
      if (!els.next) return;
      const isLast = currentIndex === list().length - 1;
      if (!isLast) {
        els.next.disabled = false;
        els.next.innerHTML = "Next Puzzle" + NEXT_ARROW;
      } else if (timed) {
        els.next.disabled = !runFinished;
        els.next.innerHTML = (runFinished ? "Post Your Score" : "Finish All " + list().length + " First") + NEXT_ARROW;
      } else if (chapter === 1) {
        els.next.disabled = false;
        els.next.innerHTML = "Next Chapter" + NEXT_ARROW;
      } else {
        els.next.disabled = false;
        els.next.innerHTML = "Finish: Get Scorecard" + NEXT_ARROW;
      }
      els.next.classList.toggle("next-ready", Boolean(solved && !els.next.disabled));
    }

    function renderAll() {
      const p = list()[currentIndex];
      if (els.level) els.level.textContent = `Chapter ${chapter} - Level ${p.id}`;
      if (els.diff) els.diff.textContent = p.difficulty;
      if (els.title) els.title.textContent = p.title;
      if (els.desc) els.desc.textContent = p.desc;
      if (els.goal) els.goal.textContent = p.goal;
      if (els.step) els.step.textContent = `Level ${currentIndex + 1} of ${list().length}`;
      if (els.prev) els.prev.disabled = currentIndex === 0 && chapter === 1;
      updateNextBtn(false);
      renderRunBar();
      renderBoard(false);
    }

    function switchChapter(ch) {
      if (chapter === ch) return;
      chapter = ch;
      currentIndex = 0;
      if (timed) startRun();
      goTo(0);
    }
    function switchMode(t) {
      if (timed === t) return;
      timed = t;
      if (timed) startRun();
      else stopClock();
      goTo(0);
    }

    if (els.ch1) els.ch1.addEventListener("click", () => switchChapter(1));
    if (els.ch2) els.ch2.addEventListener("click", () => switchChapter(2));
    if (els.normal) els.normal.addEventListener("click", () => switchMode(false));
    if (els.timedBtn) els.timedBtn.addEventListener("click", () => switchMode(true));
    if (els.prev) els.prev.onclick = () => {
      if (currentIndex > 0) goTo(currentIndex - 1, true);
      else if (chapter === 2) { chapter = 1; if (timed) startRun(); goTo(CH1.length - 1, true); }
    };
    if (els.next) els.next.onclick = () => {
      if (currentIndex < list().length - 1) { goTo(currentIndex + 1, true); return; }
      // Last puzzle of a chapter: never a dead button.
      if (timed) {
        if (runFinished && els.submitBox) {
          els.submitBox.scrollIntoView({ behavior: "smooth", block: "center" });
          if (els.handle) els.handle.focus({ preventScroll: true });
        }
        return;
      }
      if (chapter === 1) { switchChapter(2); if (stage) stage.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      const openBtn = $("openScorecardBtn");
      if (openBtn) openBtn.click();
    };
    if (els.reset) els.reset.addEventListener("click", () => {
      sw = list()[currentIndex].initial.slice();
      mem = { q: 0, nq: 1 };
      countedThisVisit = false;
      renderBoard(false);
    });
    if (els.hintBtn) els.hintBtn.addEventListener("click", () => {
      if (!els.hint) return;
      const show = !els.hint.classList.contains("visible");
      els.hint.classList.toggle("visible", show);
      els.hint.textContent = show ? "Hint: " + list()[currentIndex].hint : "";
    });
    if (els.restart) els.restart.addEventListener("click", () => {
      startRun();
      if (els.meta) els.meta.textContent = "";
      goTo(0);
    });
    if (els.openSubmit) els.openSubmit.addEventListener("click", () => {
      if (els.submitBox) els.submitBox.style.display = "";
    });

    function loadSpeedrunTop() {
      if (!els.topList) return;
      els.topList.innerHTML = '<div class="lb-empty" style="padding:12px;">Loading live top 5...</div>';
      apiLeaderboard(boardName()).then((data) => {
        const rows = (data.leaderboard || []).slice(0, 5);
        els.topList.innerHTML = rows.length ? rows.map((r) => lbRowHTML(r, true)).join("") : '<div class="lb-empty" style="padding:12px;">No times yet - be the first!</div>';
      }).catch(() => { els.topList.innerHTML = '<div class="lb-empty" style="padding:12px;">Board is resting - tap Post Score again or check the Leaderboard page.</div>'; });
    }
    if (els.submitBtn) els.submitBtn.addEventListener("click", async () => {
      const h = cleanHandle(els.handle && els.handle.value);
      if (!isValidHandle(h)) {
        setStatus(els.submitStatus, "Please enter a valid X handle (1-15 letters, numbers or _).", "err");
        return;
      }
      if (!runFinished) {
        setStatus(els.submitStatus, "Finish every puzzle in this timed run before posting.", "err");
        return;
      }
      const payload = { handle: h, board: boardName(), puzzles_solved: list().length, time_ms: compliantTime(runElapsed, list().length) };
      els.submitBtn.disabled = true;
      setStatus(els.submitStatus, "Posting your run...");
      try {
        const res = await apiSubmitScore(payload);
        rememberHandle(h);
        saveRank(payload.board, "all", res.rank);
        const badge = res.quality_badge ? ` You hold the #${res.rank} ${res.quality_badge.title} badge!` : "";
        setStatus(els.submitStatus, `${res.improved ? "Score posted!" : "Your earlier best run still stands."} Global rank: #${res.rank}.${badge}`, "ok");
        loadSpeedrunTop();
      } catch (e) {
        setStatus(els.submitStatus, "Could not post: " + e.message, "err");
      } finally {
        els.submitBtn.disabled = false;
      }
    });

    if (els.copyText) els.copyText.addEventListener("click", async () => {
      const s = loadState();
      const st = computeStreaks(s.daily.solvedDates);
      const best = [s.speedrun.ch1.bestMs, s.speedrun.ch2.bestMs].filter((v) => v != null);
      const text = [
        "NAND Mini-Lab progress",
        `Chapter 1: ${s.ch1Solved.length}/8 solved`,
        `Chapter 2: ${s.ch2Solved.length}/6 solved`,
        `Daily streak: ${plural(st.current, "day")}`,
        best.length ? `Best timed run: ${formatTime(Math.min.apply(null, best))}` : "Best timed run: not yet",
        SITE_URL + "puzzles.html"
      ].join("\n");
      const ok = await copyText(text);
      flashButton(els.copyText, ok ? "Copied!" : "Copy failed");
    });

    if (els.handle) els.handle.addEventListener("input", () => rememberHandle(els.handle.value));
    if (timed) startRun();
    goTo(currentIndex);
  }

  /* ------------------------------------------------------------------
     Daily circuit: deterministic pick from a pool of 24 (UTC day)
     ------------------------------------------------------------------ */
  function dailyEntry(title, base, initial, targets, hint, desc) {
    return Object.assign({}, base, { title, initial, targets, hint, desc: desc || base.desc });
  }
  const ch1 = (id) => CH1[id - 1];
  const ch2 = (id) => CH2[id - 1];
  const DAILY_POOL = [
    dailyEntry("Morning NAND Warmup", ch1(1), [0, 1], [{ name: "Bulb", value: 0 }], "NAND turns OFF only when both A and B are ON."),
    dailyEntry("Wake the Lamp", ch1(2), [1, 1], [{ name: "Bulb", value: 1 }], "Turn off at least one switch to light a NAND gate."),
    dailyEntry("Quick Inverter", ch1(3), [1], [{ name: "Bulb", value: 1 }], "NOT flips 0 to 1."),
    dailyEntry("Cut the Power", ch1(3), [0], [{ name: "Bulb", value: 0 }], "Set A to ON (1) so NOT outputs 0."),
    dailyEntry("Double Check AND", ch1(4), [1, 0], [{ name: "Bulb", value: 1 }], "AND needs both switches ON."),
    dailyEntry("Silent AND", ch1(4), [1, 1], [{ name: "Bulb", value: 0 }], "Turn off either A or B to turn AND off."),
    dailyEntry("Either Way OR", ch1(5), [0, 0], [{ name: "Bulb", value: 1 }], "Flip A, B, or both ON."),
    dailyEntry("All Quiet OR", ch1(5), [1, 0], [{ name: "Bulb", value: 0 }], "An OR gate is OFF only when both inputs are 0."),
    dailyEntry("Zero-Zero NOR", ch1(6), [0, 1], [{ name: "Bulb", value: 1 }], "NOR lights only when both switches are OFF."),
    dailyEntry("Dim the NOR", ch1(6), [0, 0], [{ name: "Bulb", value: 0 }], "Turn any switch ON to make NOR output 0."),
    dailyEntry("Three-Key Vault", ch1(7), [1, 0, 1], [{ name: "Bulb", value: 0 }], "All three switches (A, B, C) must be ON to output 0."),
    dailyEntry("Vault Alarm ON", ch1(7), [1, 1, 1], [{ name: "Bulb", value: 1 }], "Turn off any single switch to make the 3-NAND light up."),
    dailyEntry("Odd One Out XOR", ch1(8), [0, 0], [{ name: "Bulb", value: 1 }], "XOR turns ON when A and B are different."),
    dailyEntry("Match the Pair XOR", ch1(8), [1, 0], [{ name: "Bulb", value: 0 }], "XOR turns OFF when A and B are the same."),
    dailyEntry("NAND Gatekeeper", ch1(1), [0, 0], [{ name: "Bulb", value: 0 }], "Both switches need to be ON."),
    dailyEntry("NOR Sanctuary", ch1(6), [1, 1], [{ name: "Bulb", value: 1 }], "Turn both A and B OFF."),
    dailyEntry("Twin Bits XNOR", ch2(1), [1, 0], [{ name: "OUT", value: 1 }], "XNOR is ON when A and B are the same."),
    dailyEntry("Different Bits XNOR", ch2(1), [1, 1], [{ name: "OUT", value: 0 }], "XNOR is OFF when A and B are different."),
    dailyEntry("Route D1 Through", ch2(2), [0, 1, 0], [{ name: "OUT", value: 1 }], "Set S = 1 so OUT follows D1."),
    dailyEntry("Half Adder Carry", ch2(3), [1, 0], [{ name: "Sum", value: 0 }, { name: "Carry", value: 1 }], "Carry is 1 only when both A and B are 1."),
    dailyEntry("Decode Line Y1", ch2(4), [0, 0], [{ name: "Y0", value: 0 }, { name: "Y1", value: 1 }, { name: "Y2", value: 0 }, { name: "Y3", value: 0 }], "Line 1 is binary 01: A = 0, B = 1."),
    dailyEntry("Decode Line Y3", ch2(4), [0, 1], [{ name: "Y0", value: 0 }, { name: "Y1", value: 0 }, { name: "Y2", value: 0 }, { name: "Y3", value: 1 }], "Line 3 is binary 11: A = 1, B = 1."),
    dailyEntry("Majority Rules", ch2(5), [1, 0, 0], [{ name: "OUT", value: 1 }], "At least two inputs must be ON."),
    dailyEntry("Minority Report", ch2(5), [1, 1, 0], [{ name: "OUT", value: 0 }], "Fewer than two inputs ON makes the vote fail.")
  ];

  function getDailyPuzzle(dayKey) {
    const idx = hashDateString("nand-daily-" + dayKey) % DAILY_POOL.length;
    return { index: idx, puzzle: DAILY_POOL[idx] };
  }

  function lbRowHTML(row, compact) {
    const badge = qualityBadge(row.rank);
    return `<div class="lb-row ${row.rank <= 5 ? "top-rank" : ""} ${row.rank === 1 ? "rank-1" : ""}">
      <span class="lb-rank-num">#${row.rank}</span>
      ${avatarHTML(row.handle)}
      <div class="lb-player">
        <div class="lb-handle">@${esc(row.handle)}</div>
        <div class="lb-sub">${badge ? qualitySealSVG(row.rank, compact ? 18 : 22) + `<span class="quality-badge-pill">${esc(badge.title)}</span>` : `<span>${plural(row.puzzles_solved, "puzzle")} solved</span>`}</div>
      </div>
      <div class="lb-stats">
        <div class="lb-time">${formatTime(row.time_ms)}</div>
        <div class="lb-puzzles">${plural(row.puzzles_solved, "puzzle")}</div>
      </div>
    </div>`;
  }

  function initDaily() {
    const stage = $("dailyCircuitStage");
    if (!stage) return;
    const todayKey = getTodayKey();
    const dailyNum = getDailyNumber(todayKey);
    const { puzzle } = getDailyPuzzle(todayKey);
    let state = loadState();
    let sw = puzzle.initial.slice();
    let mem = { q: 0, nq: 1 };
    let startedAt = null;
    let elapsed = 0;
    let timer = null;
    let solvedNow = Boolean(state.daily.solvedDates[todayKey]);

    const saved = state.daily.solvedDates[todayKey];
    let hasRecordedTime = Boolean(saved && typeof saved === "object" && saved.time_ms > 0);
    if (hasRecordedTime) elapsed = saved.time_ms;

    const els = {
      date: $("dailyDateLabel"), cur: $("dailyStreakCurrent"), best: $("dailyStreakBest"),
      num: $("dailyNumberTag"), timer: $("dailyTimerTag"), title: $("dailyTitle"), desc: $("dailyDesc"),
      goal: $("dailyGoalText"), switches: $("dailySwitchControls"), hint: $("dailyHintBox"), hintBtn: $("dailyHintBtn"),
      reset: $("dailyResetBtn"), feedback: $("dailyFeedback"), share: $("dailyShareBtn"),
      box: $("dailySubmitBox"), summary: $("dailySubmitSummary"), handle: $("dailyHandleInput"),
      submit: $("dailySubmitBtn"), status: $("dailySubmitStatus"), top5: $("dailyTop5List")
    };

    function tick() {
      if (startedAt == null) return;
      elapsed = Date.now() - startedAt;
      if (els.timer) els.timer.textContent = formatTime(elapsed);
    }
    function startTimerOnFirstFlip() {
      if (startedAt != null || hasRecordedTime) return;
      startedAt = Date.now();
      elapsed = 0;
      if (timer) clearInterval(timer);
      timer = setInterval(tick, 100);
      tick();
    }
    if (els.timer) els.timer.textContent = formatTime(elapsed);

    function updateStreaks() {
      const s = computeStreaks(state.daily.solvedDates);
      if (els.cur) els.cur.textContent = plural(s.current, "day");
      if (els.best) els.best.textContent = plural(s.best, "day");
      if (els.date) els.date.textContent = `Daily #${dailyNum}`;
      if (els.num) els.num.textContent = `Daily #${dailyNum}`;
    }

    if (els.title) els.title.textContent = puzzle.title;
    if (els.desc) els.desc.textContent = puzzle.desc;
    if (els.goal) els.goal.textContent = "Target: " + puzzle.targets.map((t) => `${t.name} = ${t.value}`).join(", ") + ".";

    function render(fromToggle) {
      const res = evalPuzzle(puzzle, sw, puzzle.stateful ? mem : null);
      stage.innerHTML = renderPuzzleSVG(puzzle, sw, res);
      stage.querySelectorAll(".svg-switch-group").forEach((el) => {
        const t = () => { startTimerOnFirstFlip(); sw[Number(el.getAttribute("data-switch-idx"))] ^= 1; render(true); };
        el.addEventListener("click", t);
        el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t(); } });
      });
      if (els.switches) {
        els.switches.innerHTML = puzzle.switches.map((name, i) => `<button type="button" class="switch-toggle-btn ${sw[i] ? "is-on" : ""}" data-sw="${i}"><span class="switch-dot"></span> ${esc(name)} = ${sw[i] ? 1 : 0}</button>`).join("");
        els.switches.querySelectorAll("[data-sw]").forEach((b) => b.addEventListener("click", () => {
          startTimerOnFirstFlip();
          sw[Number(b.getAttribute("data-sw"))] ^= 1;
          render(true);
        }));
      }
      const solved = puzzleSolved(puzzle, sw, res);
      if (solved && (!solvedNow || (!hasRecordedTime && startedAt != null))) {
        solvedNow = true;
        elapsed = startedAt != null ? Date.now() - startedAt : elapsed;
        if (timer) { clearInterval(timer); timer = null; }
        if (els.timer) els.timer.textContent = formatTime(elapsed);
        if (elapsed > 0) {
          state.daily.solvedDates[todayKey] = { time_ms: Math.round(elapsed), switches: sw.slice() };
          hasRecordedTime = true;
        } else if (!state.daily.solvedDates[todayKey]) {
          state.daily.solvedDates[todayKey] = { switches: sw.slice() };
        }
        saveState(state);
        updateStreaks();
      }
      if (solvedNow && els.box) {
        els.box.style.display = "";
        const rec = state.daily.solvedDates[todayKey];
        const t = rec && typeof rec === "object" ? rec.time_ms : elapsed;
        if (els.summary) els.summary.textContent = t > 0 ? `Solved in ${formatTime(t)}. Post your time with your X handle.` : "Solved! Flip the switches to time a replay, then post your time with your X handle.";
        if (els.handle && !els.handle.value && state.handle) els.handle.value = "@" + state.handle;
      }
      if (els.feedback) {
        const outText = puzzle.outputs ? puzzle.outputs.map((o) => `${o.name} = ${res.outs[o.name]}`).join(", ") : `Bulb = ${res.outs.Bulb}`;
        if (solved) {
          els.feedback.className = "feedback-banner visible success";
          els.feedback.innerHTML = `<span class="red-pencil-tick">${svgIcon(ICONS.check)}</span> <span class="feedback-msg">Daily solved! ${esc(outText)}. Come back tomorrow for a new circuit.</span>`;
        } else if (fromToggle) {
          els.feedback.className = "feedback-banner visible try-again";
          els.feedback.innerHTML = `<span class="feedback-msg">Not yet: ${esc(outText)}.</span>`;
        } else if (solvedNow) {
          els.feedback.className = "feedback-banner visible success";
          els.feedback.innerHTML = `<span class="red-pencil-tick">${svgIcon(ICONS.check)}</span> <span class="feedback-msg">You already solved today's circuit. Replay it for fun!</span>`;
        } else {
          els.feedback.className = "feedback-banner";
          els.feedback.innerHTML = "";
        }
      }
    }

    if (els.hintBtn) els.hintBtn.addEventListener("click", () => {
      if (!els.hint) return;
      const show = !els.hint.classList.contains("visible");
      els.hint.classList.toggle("visible", show);
      els.hint.textContent = show ? "Hint: " + puzzle.hint : "";
    });
    if (els.reset) els.reset.addEventListener("click", () => { sw = puzzle.initial.slice(); if (!hasRecordedTime) { startedAt = null; elapsed = 0; if (timer) { clearInterval(timer); timer = null; } if (els.timer) els.timer.textContent = formatTime(0); } render(false); });

    function shareText() {
      const s = computeStreaks(state.daily.solvedDates);
      const rec = state.daily.solvedDates[todayKey];
      const t = rec && typeof rec === "object" ? rec.time_ms : null;
      const marks = puzzle.switches.map((n, i) => `${n}=${sw[i] ? 1 : 0}`).join(" ");
      return [
        `NAND Mini-Lab Daily #${dailyNum} - ${puzzle.title}`,
        solvedNow ? `Solved${t != null ? " in " + formatTime(t) : ""}` : "Still working on it",
        `Switches: ${marks}`,
        `Streak: ${plural(s.current, "day")}`,
        SITE_URL + "daily.html"
      ].join("\n");
    }
    if (els.share) els.share.addEventListener("click", async () => {
      const ok = await copyText(shareText());
      flashButton(els.share, ok ? "Copied!" : "Copy failed");
    });

    if (els.submit) els.submit.addEventListener("click", async () => {
      const h = cleanHandle(els.handle && els.handle.value);
      if (!isValidHandle(h)) { setStatus(els.status, "Please enter a valid X handle (1-15 letters, numbers or _).", "err"); return; }
      if (!solvedNow) { setStatus(els.status, "Solve today's circuit first.", "err"); return; }
      const rec = state.daily.solvedDates[todayKey];
      const t = rec && typeof rec === "object" && rec.time_ms > 0 ? rec.time_ms : elapsed;
      if (!(t > 0)) { setStatus(els.status, "Flip the switches to time a replay first, then post your time.", "err"); return; }
      els.submit.disabled = true;
      setStatus(els.status, "Posting your time...");
      try {
        const res = await apiSubmitScore({ handle: h, board: "daily", puzzles_solved: 1, time_ms: compliantTime(t, 1), day: todayKey });
        rememberHandle(h);
        saveRank("daily", todayKey, res.rank);
        const badge = res.quality_badge ? ` You hold the #${res.rank} ${res.quality_badge.title} badge today!` : "";
        setStatus(els.status, `${res.improved ? "Time posted!" : "Your earlier best time still stands."} Today's rank: #${res.rank}.${badge}`, "ok");
        loadTop5();
      } catch (e) {
        setStatus(els.status, "Could not post: " + e.message, "err");
      } finally {
        els.submit.disabled = false;
      }
    });

    function loadTop5() {
      if (!els.top5) return;
      apiLeaderboard("daily", todayKey).then((data) => {
        const rows = (data.leaderboard || []).slice(0, 5);
        els.top5.innerHTML = rows.length ? rows.map((r) => lbRowHTML(r, true)).join("") : '<div class="lb-empty" style="padding:16px;">No times posted today yet - solve it and be the first!</div>';
      }).catch(() => {
        els.top5.innerHTML = '<div class="lb-empty" style="padding:16px;">Today\'s board is resting for a moment. Try again soon.</div>';
      });
    }

    if (els.handle) els.handle.addEventListener("input", () => rememberHandle(els.handle.value));
    updateStreaks();
    render(false);
    loadTop5();
  }

  /* ------------------------------------------------------------------
     Free Sandbox / Playground
     ------------------------------------------------------------------ */
  const SANDBOX_KEY = "nandMiniLab_sandbox_v2";
  function initSandbox() {
    const svg = $("sandboxSvg");
    if (!svg) return;
    const W = 720, H = 440;
    let nodes = [];
    let wires = [];
    let nextId = 1;
    let selected = null; // { type: 'node'|'wire', id }
    let pendingOut = null; // node id whose output pin was tapped
    let everBuilt = false;
    let userTouched = false;

    const note = $("sbStatusNote");
    const stats = $("sbStatsReadout");
    const setNote = (t) => { if (note) note.lastChild && note.childNodes.length ? (note.childNodes[note.childNodes.length - 1].nodeValue = " " + t) : (note.textContent = t); };

    function save() {
      try { localStorage.setItem(SANDBOX_KEY, JSON.stringify({ nodes, wires, nextId })); } catch (_) {}
    }
    function load() {
      try {
        const raw = localStorage.getItem(SANDBOX_KEY);
        if (!raw) return false;
        const p = JSON.parse(raw);
        if (!Array.isArray(p.nodes)) return false;
        nodes = p.nodes; wires = Array.isArray(p.wires) ? p.wires : []; nextId = p.nextId || (nodes.length + 1);
        return true;
      } catch (_) { return false; }
    }

    const SIZE = { switch: { w: 84, h: 46 }, nand: { w: 92, h: 60 }, bulb: { w: 60, h: 70 } };
    function outPin(n) { const s = SIZE[n.type]; return { x: n.x + s.w / 2 + (n.type === "nand" ? 8 : 0), y: n.y }; }
    function inPin(n, k) {
      const s = SIZE[n.type];
      if (n.type === "bulb") return { x: n.x - s.w / 2 + 4, y: n.y + 4 };
      return { x: n.x - s.w / 2, y: n.y + (k === 0 ? -14 : 14) };
    }
    function inputCount(n) { return n.type === "nand" ? 2 : n.type === "bulb" ? 1 : 0; }

    function addNode(type, x, y) {
      const count = nodes.filter((n) => n.type === type).length;
      const k = nodes.length; const n = { id: nextId++, type, x: x != null ? x : 130 + (k % 3) * 210, y: y != null ? y : 100 + (Math.floor(k / 3) % 3) * 120, on: type === "switch" ? 0 : undefined };
      n.x = Math.max(60, Math.min(W - 60, n.x));
      n.y = Math.max(50, Math.min(H - 50, n.y));
      nodes.push(n);
      selected = { type: "node", id: n.id };
      render();
      save();
      return n;
    }

    // Cycle-safe simulation: iterate to fixpoint; oscillating loops are flagged.
    function simulate() {
      const vals = {};
      nodes.forEach((n) => { if (n.type === "nand") vals[n.id] = n._prev ? 1 : 0; });
      const driver = (toId, pin) => wires.find((w) => w.to === toId && w.pin === pin);
      const outVal = (id) => {
        const n = nodes.find((m) => m.id === id);
        if (!n) return 0;
        if (n.type === "switch") return n.on ? 1 : 0;
        if (n.type === "nand") return vals[n.id];
        return 0;
      };
      const inVal = (n, pin) => { const w = driver(n.id, pin); return w ? outVal(w.from) : 0; };
      let stable = false;
      const seen = new Set();
      for (let i = 0; i < 60; i++) {
        let changed = false;
        nodes.forEach((n) => {
          if (n.type !== "nand") return;
          const v = nand(inVal(n, 0), inVal(n, 1));
          if (v !== vals[n.id]) { vals[n.id] = v; changed = true; }
        });
        if (!changed) { stable = true; break; }
        const key = nodes.filter((n) => n.type === "nand").map((n) => vals[n.id]).join("");
        if (seen.has(key) && i > 2) break;
        seen.add(key);
      }
      nodes.forEach((n) => { if (n.type === "nand") n._prev = vals[n.id]; });
      const bulbVal = {};
      nodes.forEach((n) => { if (n.type === "bulb") bulbVal[n.id] = inVal(n, 0); });
      const wireVal = {};
      wires.forEach((w) => { wireVal[w.id] = outVal(w.from); });
      return { vals, bulbVal, wireVal, stable };
    }

    function wirePath(a, b) {
      const mx = Math.round((a.x + b.x) / 2);
      return `M ${a.x} ${a.y} L ${mx} ${a.y} L ${mx} ${b.y} L ${b.x} ${b.y}`;
    }

    function nodeSVG(n, sim) {
      const sel = selected && selected.type === "node" && selected.id === n.id;
      const outline = sel ? '<rect class="sb-sel" x="-52" y="-44" width="104" height="88" rx="12" fill="none" stroke="#D64541" stroke-width="2" stroke-dasharray="6 4"/>' : "";
      let body = "";
      if (n.type === "switch") {
        const on = !!n.on;
        body = `<rect x="-42" y="-23" width="84" height="46" rx="9" fill="#FFFDF8" stroke="#1E1B18" stroke-width="2.2"/>
          <circle cx="-24" cy="0" r="4" fill="#1E1B18"/>
          <circle cx="24" cy="0" r="4" fill="${on ? "#3E6B48" : "#FFFDF8"}" stroke="#1E1B18" stroke-width="2"/>
          <line x1="-22" y1="0" x2="22" y2="${on ? 0 : -15}" stroke="${on ? "#D64541" : "#1E1B18"}" stroke-width="3.2" stroke-linecap="round"/>
          <text x="0" y="40" text-anchor="middle" font-family="Nunito,sans-serif" font-size="12" font-weight="800" fill="${on ? "#3E6B48" : "#574F46"}">${on ? "ON (1)" : "OFF (0)"}</text>`;
      } else if (n.type === "nand") {
        body = `<path d="M -46 -30 L 0 -30 C 28 -30 38 -16 38 0 C 38 16 28 30 0 30 L -46 30 Z" fill="#FFFDF6" stroke="#1E1B18" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="44" cy="0" r="6" fill="#FFFDF6" stroke="#1E1B18" stroke-width="2.4"/>
          <text x="-8" y="5" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="14" font-weight="700" fill="#1E1B18">NAND</text>`;
      } else {
        const on = !!sim.bulbVal[n.id];
        body = `<g transform="scale(0.8)">${svgBulb(0, 0, on).replace(/>bulb</, "><")}</g>`;
      }
      let pins = "";
      if (n.type !== "bulb") {
        const o = outPin(n); const v = n.type === "switch" ? (n.on ? 1 : 0) : sim.vals[n.id];
        pins += `<circle class="sandbox-pin sb-out" data-node="${n.id}" cx="${o.x - n.x}" cy="${o.y - n.y}" r="13" fill="transparent"/><circle cx="${o.x - n.x}" cy="${o.y - n.y}" r="6" fill="${pendingOut === n.id ? "#D64541" : v ? "#F6D55C" : "#FFFDF6"}" stroke="${pendingOut === n.id ? "#9C2420" : "#1E1B18"}" stroke-width="2.2" pointer-events="none"/>`;
      }
      for (let k = 0; k < inputCount(n); k++) {
        const p = inPin(n, k);
        const w = wires.find((x) => x.to === n.id && x.pin === k);
        const v = w ? sim.wireVal[w.id] : 0;
        pins += `<circle class="sandbox-pin sb-in" data-node="${n.id}" data-pin="${k}" cx="${p.x - n.x}" cy="${p.y - n.y}" r="13" fill="transparent"/><circle cx="${p.x - n.x}" cy="${p.y - n.y}" r="6" fill="${pendingOut != null ? "#FBEAE7" : v ? "#F6D55C" : "#FFFDF6"}" stroke="${pendingOut != null ? "#D64541" : "#1E1B18"}" stroke-width="2.2" pointer-events="none"/>`;
      }
      return `<g class="sandbox-node-group" data-node="${n.id}" transform="translate(${n.x},${n.y})" style="cursor:grab;">${outline}${body}${pins}</g>`;
    }

    function render() {
      const sim = simulate();
      let grid = '<defs><pattern id="sbGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E4DCCB" stroke-width="1"/></pattern></defs><rect x="0" y="0" width="720" height="440" fill="url(#sbGrid)"/>';
      let ws = "";
      wires.forEach((w) => {
        const from = nodes.find((n) => n.id === w.from);
        const to = nodes.find((n) => n.id === w.to);
        if (!from || !to) return;
        const d = wirePath(outPin(from), inPin(to, w.pin));
        const sel = selected && selected.type === "wire" && selected.id === w.id;
        ws += `<path d="${d}" fill="none" ${wireAttr(sim.wireVal[w.id])}/>`;
        if (sel) ws += `<path d="${d}" fill="none" stroke="#D64541" stroke-width="9" opacity="0.22"/>`;
        ws += `<path class="sandbox-wire-hit" data-wire="${w.id}" d="${d}" fill="none" stroke="transparent" stroke-width="16"/>`;
      });
      svg.innerHTML = grid + ws + nodes.map((n) => nodeSVG(n, sim)).join("");
      const lit = nodes.filter((n) => n.type === "bulb" && sim.bulbVal[n.id]).length;
      const bulbs = nodes.filter((n) => n.type === "bulb").length;
      if (stats) stats.textContent = `Switches: ${nodes.filter((n) => n.type === "switch").length} | NANDs: ${nodes.filter((n) => n.type === "nand").length} | Bulbs Lit: ${lit} / ${bulbs}${sim.stable ? "" : " | oscillating loop"}`;
      if (userTouched && wires.length && nodes.some((n) => n.type === "nand") && !everBuilt) {
        everBuilt = true;
        const s = loadState();
        if (!s.sandboxBuilt) { s.sandboxBuilt = true; saveState(s); }
      }
    }

    function svgPoint(e) {
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const m = svg.getScreenCTM();
      return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
    }

    function connect(fromId, toId, pin) {
      const to = nodes.find((n) => n.id === toId);
      if (!to || fromId === toId || inputCount(to) <= pin) return;
      wires = wires.filter((w) => !(w.to === toId && w.pin === pin));
      wires.push({ id: nextId++, from: fromId, to: toId, pin });
      setNote("Wire connected. Tap a wire to remove it.");
    }

    let drag = null;
    svg.addEventListener("pointerdown", (e) => {
      const t = e.target;
      if (t.classList.contains("sb-out")) { userTouched = true;
        const id = Number(t.getAttribute("data-node"));
        pendingOut = pendingOut === id ? null : id;
        setNote(pendingOut ? "Now tap an input pin (left circle) to finish the wire." : "Wire cancelled.");
        render();
        e.preventDefault();
        return;
      }
      if (t.classList.contains("sb-in")) { userTouched = true;
        const id = Number(t.getAttribute("data-node"));
        const pin = Number(t.getAttribute("data-pin"));
        if (pendingOut != null) { connect(pendingOut, id, pin); pendingOut = null; }
        else setNote("Tap an output pin (right circle) first, then this input pin.");
        render(); save();
        e.preventDefault();
        return;
      }
      if (t.classList.contains("sandbox-wire-hit")) {
        const wid = Number(t.getAttribute("data-wire"));
        wires = wires.filter((w) => w.id !== wid);
        selected = null;
        setNote("Wire removed.");
        render(); save();
        e.preventDefault();
        return;
      }
      const g = t.closest(".sandbox-node-group");
      if (g) {
        userTouched = true;
        const id = Number(g.getAttribute("data-node"));
        const n = nodes.find((m) => m.id === id);
        const p = svgPoint(e);
        drag = { id, dx: n.x - p.x, dy: n.y - p.y, sx: e.clientX, sy: e.clientY, moved: false };
        selected = { type: "node", id };
        try { svg.setPointerCapture(e.pointerId); } catch (_) {}
        e.preventDefault();
        return;
      }
      selected = null; pendingOut = null;
      render();
    });
    svg.addEventListener("pointermove", (e) => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) drag.moved = true;
      if (!drag.moved) return;
      const n = nodes.find((m) => m.id === drag.id);
      const p = svgPoint(e);
      n.x = Math.max(56, Math.min(W - 60, Math.round(p.x + drag.dx)));
      n.y = Math.max(46, Math.min(H - 50, Math.round(p.y + drag.dy)));
      render();
    });
    const endDrag = () => {
      if (!drag) return;
      const n = nodes.find((m) => m.id === drag.id);
      if (!drag.moved && n && n.type === "switch") {
        n.on = n.on ? 0 : 1;
      }
      drag = null;
      render();
      save();
    };
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", () => { drag = null; });
    // double-tap / second click on a selected wire deletes it
    svg.addEventListener("dblclick", (e) => {
      const t = e.target;
      if (t.classList && t.classList.contains("sandbox-wire-hit")) {
        wires = wires.filter((w) => w.id !== Number(t.getAttribute("data-wire")));
        selected = null; render(); save();
      }
    });

    function deleteSelected() {
      if (!selected) { setNote("Select a node or wire first, then delete."); return; }
      if (selected.type === "wire") wires = wires.filter((w) => w.id !== selected.id);
      else {
        const id = selected.id;
        nodes = nodes.filter((n) => n.id !== id);
        wires = wires.filter((w) => w.from !== id && w.to !== id);
        if (pendingOut === id) pendingOut = null;
      }
      selected = null;
      render(); save();
    }

    function template(kind) {
      nodes = []; wires = []; selected = null; pendingOut = null;
      const mk = (type, x, y, on) => { const n = { id: nextId++, type, x, y, on: type === "switch" ? (on || 0) : undefined }; nodes.push(n); return n.id; };
      const link = (a, b, pin) => wires.push({ id: nextId++, from: a, to: b, pin });
      if (kind === "not") {
        const s = mk("switch", 130, 210, 0), g = mk("nand", 370, 210), b = mk("bulb", 600, 210);
        link(s, g, 0); link(s, g, 1); link(g, b, 0);
        setNote("NOT template: one switch feeds both NAND inputs.");
      } else if (kind === "and") {
        const a = mk("switch", 120, 130, 1), b = mk("switch", 120, 300, 1);
        const g1 = mk("nand", 320, 210), g2 = mk("nand", 490, 210), bulb = mk("bulb", 650, 210);
        link(a, g1, 0); link(b, g1, 1); link(g1, g2, 0); link(g1, g2, 1); link(g2, bulb, 0);
        setNote("AND template: NAND followed by a NOT.");
      } else if (kind === "xor") {
        const a = mk("switch", 110, 120, 1), b = mk("switch", 110, 320, 0);
        const g1 = mk("nand", 280, 220), g2 = mk("nand", 430, 120), g3 = mk("nand", 430, 320), g4 = mk("nand", 570, 220), bulb = mk("bulb", 680, 220);
        link(a, g1, 0); link(b, g1, 1);
        link(a, g2, 0); link(g1, g2, 1);
        link(b, g3, 0); link(g1, g3, 1);
        link(g2, g4, 0); link(g3, g4, 1);
        link(g4, bulb, 0);
        setNote("XOR template: 4 NANDs, bulb ON when inputs differ.");
      } else {
        setNote("Cleared. Add switches, NANDs and bulbs to start building.");
      }
      render(); save();
    }

    const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", () => { userTouched = true; fn(); render(); save(); }); };
    bind("sbAddSwitch", () => { addNode("switch"); setNote("Switch added. Tap it to toggle 0/1, drag to move."); });
    bind("sbAddNand", () => { addNode("nand"); setNote("NAND added. Tap its right output pin to start a wire."); });
    bind("sbAddBulb", () => { addNode("bulb"); setNote("Bulb added. Wire an output into its left input pin."); });
    bind("sbDeleteSelected", deleteSelected);
    document.querySelectorAll("[data-sb-template]").forEach((b) => b.addEventListener("click", () => { userTouched = true; template(b.getAttribute("data-sb-template")); }));
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Delete" || e.key === "Backspace") && selected && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) {
        e.preventDefault(); deleteSelected();
      }
    });

    function exportPNG(copyOnly) {
      selected = null; pendingOut = null; render();
      const clone = svg.cloneNode(true);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", "1440"); clone.setAttribute("height", "880");
      clone.querySelectorAll(".sandbox-wire-hit,.sandbox-pin").forEach((el) => el.remove());
      const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      bg.setAttribute("x", "0"); bg.setAttribute("y", "0");
      bg.setAttribute("width", "720"); bg.setAttribute("height", "440");
      bg.setAttribute("fill", "#FFF8EC");
      clone.insertBefore(bg, clone.firstChild);
      const svgText = new XMLSerializer().serializeToString(clone);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = 1600; c.height = 1120;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#FFF8EC"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.strokeStyle = "#1E1B18"; ctx.lineWidth = 4; ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
        ctx.fillStyle = "#1E1B18"; ctx.textAlign = "center";
        ctx.font = "700 52px Fredoka, Nunito, sans-serif";
        ctx.fillText("My NAND Circuit", c.width / 2, 96);
        ctx.drawImage(img, 80, 130, 1440, 880);
        const handle = loadState().handle;
        ctx.font = "700 30px Nunito, sans-serif"; ctx.fillStyle = "#574F46";
        ctx.fillText((handle ? "@" + handle + "  \u00b7  " : "") + "NAND Mini-Lab \u00b7 riyad-x1.github.io/nand-mini-lab", c.width / 2, 1072);
        c.toBlob(async (blob) => {
          if (!blob) { setNote("Picture export failed in this browser."); return; }
          if (copyOnly && navigator.clipboard && window.ClipboardItem) {
            try {
              await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
              setNote("Circuit picture copied \u2014 paste it anywhere!");
              return;
            } catch (_) { /* fall through to download */ }
          }
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "nand-mini-lab-circuit.png";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          setNote("Circuit picture downloaded as PNG.");
        }, "image/png");
      };
      img.onerror = () => setNote("Picture export failed in this browser.");
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);
    }
    const dlBtn = $("sbDownloadPng");
    if (dlBtn) dlBtn.addEventListener("click", () => exportPNG(false));
    const cpBtn = $("sbCopyPng");
    if (cpBtn) cpBtn.addEventListener("click", () => exportPNG(true));

    if (!load()) template("not");
    else render();
    svg.style.touchAction = "none";
  }

  /* ------------------------------------------------------------------
     Leaderboard page
     ------------------------------------------------------------------ */
  function initLeaderboard() {
    const listEl = $("lbEntriesList");
    if (!listEl) return;
    const tabs = Array.from(document.querySelectorAll("[data-lb-board]"));
    const caption = $("lbBoardCaption");
    const params = new URLSearchParams(window.location.search);
    let board = ["speedrun", "chapter2", "daily"].includes(params.get("board")) ? params.get("board") : "speedrun";

    const captions = {
      speedrun: "Chapter 1 Speedrun - ranked by puzzles solved, then fastest time.",
      chapter2: "Chapter 2 Speedrun - ranked by puzzles solved, then fastest time.",
      daily: "Today's Daily Puzzle (UTC day) - ranked by fastest solve time."
    };

    async function load() {
      tabs.forEach((t) => t.classList.toggle("active", t.getAttribute("data-lb-board") === board));
      if (caption) caption.textContent = captions[board];
      listEl.innerHTML = '<div class="lb-empty">Loading live leaderboard...</div>';
      try {
        const data = await apiLeaderboard(board, board === "daily" ? getTodayKey() : null);
        const rows = data.leaderboard || [];
        listEl.innerHTML = rows.length ? rows.map((r) => lbRowHTML(r, false)).join("") : '<div class="lb-empty">No runs on this board yet. Be the first builder to post a time!</div>';
      } catch (e) {
        listEl.innerHTML = '<div class="lb-empty">Could not load the live leaderboard right now. Tap Refresh to try again.</div>';
      }
    }
    tabs.forEach((t) => t.addEventListener("click", () => { board = t.getAttribute("data-lb-board"); load(); }));
    const refresh = $("lbRefreshBtn");
    if (refresh) refresh.addEventListener("click", load);
    load();
  }

  /* ------------------------------------------------------------------
     PNG Scorecard (modal on Puzzles, Leaderboard, Notebook)
     ------------------------------------------------------------------ */
  function drawScorecard(canvas, data) {
    const W = 1400, H = 840;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FBF8F1";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(120, 140, 160, 0.13)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = "#1E1B18"; ctx.lineWidth = 5;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.strokeStyle = "#D64541"; ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, W - 88, H - 88);

    drawBowTieCanvas(ctx, 90, 78, 96, 58, "#1E1B18", 4);
    ctx.fillStyle = "#1E1B18";
    ctx.font = '700 76px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("NAND Mini-Lab Scorecard", 214, 132);
    ctx.fillStyle = "#574F46";
    ctx.font = '600 26px "Nunito", sans-serif';
    ctx.fillText("Learn circuits by playing  -  community notebook", 216, 172);

    // Avatar
    const cx = 230, cy = 400, r = 120;
    if (data.avatar) drawCircleImage(ctx, data.avatar, cx, cy, r);
    else drawMonogram(ctx, data.handle, cx, cy, r);
    ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.strokeStyle = "#1E1B18"; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
    ctx.strokeStyle = "#D64541"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.fillStyle = "#1E1B18";
    ctx.font = '700 58px "Cormorant Garamond", Georgia, serif';
    const h = withAt(data.handle) || "@builder";
    ctx.fillText(h.length > 17 ? h.slice(0, 17) + "..." : h, cx, 600);
    ctx.fillStyle = "#574F46";
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(formatDatePretty(getTodayKey()), cx, 640);
    ctx.textAlign = "left";

    // Stats
    const stats = data.stats;
    const sx = 440, sy = 240, cw = 420, ch = 150;
    stats.forEach((st, i) => {
      const x = sx + (i % 2) * (cw + 30);
      const y = sy + Math.floor(i / 2) * (ch + 26);
      ctx.fillStyle = "#FFFDF8";
      ctx.strokeStyle = "#1E1B18"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, cw, ch, 16) : ctx.rect(x, y, cw, ch);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#8C7D68";
      ctx.font = '700 22px "Nunito", sans-serif';
      ctx.fillText(st.label.toUpperCase(), x + 26, y + 44);
      ctx.fillStyle = i === 0 ? "#D64541" : "#1E1B18";
      ctx.font = '700 60px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(st.value, x + 26, y + 116);
    });

    // Top 5 seal
    if (data.badge) {
      const bx = 1246, by = 690;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.18);
      ctx.beginPath(); ctx.arc(0, 0, 100, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(214, 69, 65, 0.08)"; ctx.fill();
      ctx.strokeStyle = "#9C2420"; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 84, 0, Math.PI * 2);
      ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#9C2420";
      ctx.textAlign = "center";
      ctx.font = '700 21px "Nunito", sans-serif';
      ctx.fillText("TOP 5 QUALITY", 0, -42);
      ctx.font = '700 56px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("#" + data.badge.rank, 0, 14);
      ctx.font = '700 19px "Nunito", sans-serif';
      ctx.fillText(data.badge.title.toUpperCase(), 0, 50);
      ctx.restore();
    } else {
      drawBowTieCanvas(ctx, 1170, 610, 120, 72, "rgba(30,27,24,0.25)", 4);
    }

    ctx.fillStyle = "#574F46";
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText("riyad-x1.github.io/nand-mini-lab", 90, 790);
    ctx.textAlign = "right";
    ctx.fillText("Independent community project by @Riyad_X1", W - 90, 790);
    ctx.textAlign = "left";
  }

  function initScorecardModal() {
    const modal = $("scorecardModal");
    if (!modal) return;
    const canvas = $("scorecardCanvas");
    const handleInput = $("scorecardHandleInput");
    const status = $("scorecardStatus");
    let uploaded = null;
    let avatar = null;
    let badge = null;
    let token = 0;

    function statsFor() {
      const s = loadState();
      const st = computeStreaks(s.daily.solvedDates);
      const bests = [s.speedrun.ch1.bestMs, s.speedrun.ch2.bestMs].filter((v) => v != null);
      return [
        { label: "Chapter 1", value: `${s.ch1Solved.length} / 8` },
        { label: "Chapter 2", value: `${s.ch2Solved.length} / 6` },
        { label: "Daily streak", value: plural(st.current, "day") },
        { label: "Best timed run", value: bests.length ? formatTime(Math.min.apply(null, bests)) : "--" }
      ];
    }

    function draw() {
      if (!canvas) return;
      drawScorecard(canvas, { handle: handleInput ? handleInput.value : "", avatar: uploaded || avatar, stats: statsFor(), badge });
    }

    async function refresh(checkRank) {
      const my = ++token;
      const h = cleanHandle(handleInput && handleInput.value);
      draw();
      if (!uploaded && h) {
        setStatus(status, "Loading X profile picture...");
        const img = await loadAvatarImage(h);
        if (my !== token) return;
        avatar = img;
        setStatus(status, img ? "X profile picture loaded." : "No public X picture found - using an ink monogram.");
      }
      if (checkRank && h) {
        const best = await findBestRank(h);
        if (my !== token) return;
        badge = best ? { rank: best.rank, title: QUALITY_BADGES[best.rank].title } : null;
      }
      draw();
    }

    function open() {
      modal.classList.add("open");
      const s = loadState();
      if (handleInput && !handleInput.value && s.handle) handleInput.value = "@" + s.handle;
      refresh(true);
    }
    function close() { modal.classList.remove("open"); }

    ["openScorecardBtn", "lbOpenScorecardBtn", "nbOpenScorecardBtn"].forEach((id) => { const b = $(id); if (b) b.addEventListener("click", open); });
    const closeBtn = $("closeScorecardModalBtn");
    if (closeBtn) closeBtn.addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

    if (handleInput) {
      let t = null;
      handleInput.addEventListener("input", () => { uploaded = null; rememberHandle(handleInput.value); clearTimeout(t); t = setTimeout(() => refresh(true), 600); });
    }
    const refreshBtn = $("scorecardRefreshBtn");
    if (refreshBtn) refreshBtn.addEventListener("click", () => { uploaded = null; refresh(true); });
    const upload = $("scorecardPhotoUpload");
    if (upload) upload.addEventListener("change", async () => {
      uploaded = await readFileAsImage(upload.files && upload.files[0]);
      setStatus(status, uploaded ? "Uploaded photo applied." : "Could not read that image.", uploaded ? "ok" : "err");
      draw();
    });
    const dl = $("downloadScorecardPngBtn");
    if (dl) dl.addEventListener("click", async () => {
      const h = cleanHandle(handleInput && handleInput.value).toLowerCase() || "builder";
      rememberHandle(h);
      const ok = await downloadCanvas(canvas, `nand-mini-lab-scorecard-${h}.png`);
      setStatus(status, ok ? "Scorecard PNG downloaded." : "Download failed.", ok ? "ok" : "err");
    });
    const cp = $("copyScorecardPngBtn");
    if (cp) cp.addEventListener("click", async () => {
      const ok = await copyCanvasImage(canvas);
      setStatus(status, ok ? "Scorecard image copied - paste it on X!" : "Copy image is not supported here - use Download PNG.", ok ? "ok" : "err");
    });
  }

  /* ------------------------------------------------------------------
     Silicon Pass (1720 x 1080 museum card)
     ------------------------------------------------------------------ */
  function computePassNumber(handle, role, seed) {
    const clean = (handle || "@Riyad_X1").toLowerCase() + ":" + role + ":" + (seed || 0);
    const num = String((hashDateString(clean) % 8999) + 1000).padStart(4, "0");
    const roleCode = (role || "Creator").charAt(0).toUpperCase();
    return { num, full: "SP-" + num + "-" + roleCode };
  }

  function drawBowTieCanvas(ctx, x, y, w, h, strokeColor, lineWidth) {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.max(2.5, lineWidth * 0.9), 0, Math.PI * 2);
    ctx.fillStyle = strokeColor;
    ctx.fill();
    ctx.restore();
  }

  function drawSiliconPassCanvas(canvas, data) {
    if (!canvas) return;
    const W = 1720, H = 1080;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const handleRaw = (data.handle || "@Riyad_X1").trim();
    const handle = handleRaw.startsWith("@") ? handleRaw : "@" + handleRaw;
    const role = data.role || "Creator";
    const joined = formatDatePretty(data.joined || "2026-12-22");
    const passMeta = computePassNumber(handle, role, data.styleSeed || 0);
    const passNo = data.passNo || passMeta.full;

    ctx.fillStyle = "#FBF8F1";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(155, 136, 106, 0.045)";
    for (let i = 0; i < 480; i++) ctx.fillRect((i * 397) % W, (i * 613) % H, 3, 3);

    const m1 = 36, m2 = 48;
    ctx.strokeStyle = "#C5A059";
    ctx.lineWidth = 3;
    ctx.strokeRect(m1, m1, W - m1 * 2, H - m1 * 2);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(m2, m2, W - m2 * 2, H - m2 * 2);
    [[m1, m1, 1, 1], [W - m1, m1, -1, 1], [m1, H - m1, 1, -1], [W - m1, H - m1, -1, -1]].forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = "#FBF8F1"; ctx.fill();
      ctx.beginPath(); ctx.strokeStyle = "#C5A059"; ctx.lineWidth = 2.4; ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(cx + dx * 18 - (dx < 0 ? 12 : 0), cy + dy * 18 - (dy < 0 ? 12 : 0), 12, 12);
    });

    ctx.save();
    ctx.strokeStyle = "rgba(181, 145, 76, 0.55)";
    ctx.fillStyle = "#FBF8F1";
    ctx.lineWidth = 2.2;
    [[[1180, 48], [1180, 96], [1260, 176], [1360, 176]], [[1240, 48], [1240, 118], [1318, 196], [1318, 286]],
     [[1310, 48], [1310, 142], [1405, 237], [1405, 360], [1458, 413]], [[1388, 48], [1388, 172], [1496, 280], [1496, 488]],
     [[1456, 48], [1456, 200], [1562, 306], [1562, 540], [1510, 592]], [[1536, 48], [1536, 218], [1614, 296], [1614, 468]],
     [[1604, 48], [1604, 190], [1672, 258]], [[1672, 366], [1590, 448], [1590, 624]]].forEach((pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      const last = pts[pts.length - 1];
      ctx.beginPath(); ctx.arc(last[0], last[1], 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();

    drawBowTieCanvas(ctx, 112, 132, 108, 66, "#1E1B18", 4.5);
    ctx.fillStyle = "#1E1B18";
    ctx.font = '600 84px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Silicon Pass", 264, 192);
    ctx.fillStyle = "#6E655A";
    ctx.font = '600 22px "Nunito", sans-serif';
    ctx.fillText("M E M B E R   I D   C A R D", 268, 236);
    ctx.strokeStyle = "#C5A059"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(268, 266); ctx.lineTo(356, 266); ctx.stroke();

    ctx.textAlign = "right";
    ctx.fillStyle = "#7D6A46";
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText("EST. MMXXVI", 1140, 174);
    ctx.fillStyle = "#5E564D";
    ctx.font = '600 20px "Nunito", sans-serif';
    ctx.fillText("TAPEOUT COMMUNITY", 1140, 240);
    ctx.fillStyle = "#7D6A46";
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText("No. " + passMeta.num, 1140, 276);
    ctx.textAlign = "left";

    // Portrait photo (right side)
    const px = 1330, py = 430, pr = 146;
    ctx.save();
    ctx.beginPath(); ctx.arc(px + 6, py + 10, pr + 16, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(43, 38, 33, 0.10)"; ctx.fill();
    ctx.restore();
    if (data.avatar) drawCircleImage(ctx, data.avatar, px, py, pr);
    else drawMonogram(ctx, handle, px, py, pr);
    ctx.beginPath(); ctx.arc(px, py, pr + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "#C5A059"; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, pr + 16, 0, Math.PI * 2);
    ctx.strokeStyle = "#1E1B18"; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = "#8C7D68";
    ctx.font = '700 22px "Nunito", sans-serif';
    ctx.fillText("M E M B E R", 118, 434);
    ctx.save();
    ctx.strokeStyle = "#1E1B18"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(122, 488); ctx.lineTo(176, 548); ctx.moveTo(176, 488); ctx.lineTo(122, 548); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#1E1B18";
    ctx.font = '600 94px "Cormorant Garamond", Georgia, serif';
    const displayHandle = handle.length > 16 ? handle.slice(0, 16) + "..." : handle;
    ctx.fillText(displayHandle, 212, 548);

    ctx.strokeStyle = "rgba(197, 160, 89, 0.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(118, 606); ctx.lineTo(1130, 606); ctx.stroke();

    ctx.fillStyle = "#8C7D68";
    ctx.font = '700 21px "Nunito", sans-serif';
    ctx.fillText("R O L E", 118, 668);
    ctx.fillText("J O I N E D", 392, 668);
    ctx.fillText("P A S S   N O .", 764, 668);
    ctx.fillStyle = "#1E1B18";
    ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(role, 118, 724);
    ctx.fillText(joined, 392, 724);
    ctx.font = '500 36px "JetBrains Mono", monospace';
    ctx.fillText(passNo, 764, 724);
    ctx.strokeStyle = "rgba(197, 160, 89, 0.5)"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(352, 646); ctx.lineTo(352, 742); ctx.moveTo(724, 646); ctx.lineTo(724, 742); ctx.stroke();

    ctx.fillStyle = "#7D6A46";
    ctx.font = '700 21px "Nunito", sans-serif';
    ctx.fillText("M I N E D  ·  B U I L T  ·  C R E A T E D", 118, 896);
    ctx.fillStyle = "#574F46";
    ctx.font = 'italic 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("For those who shape what comes next.", 118, 944);

    const bx = 788, by = 852, bh = 68;
    const pattern = [4,2,6,2,2,4,8,2,4,2,2,6,2,4,4,2,6,4,2,2,8,2,4,2,6,2,4,4,2,6,2,4,2,2,8,2,4];
    let bxx = bx;
    ctx.fillStyle = "#2B2621";
    pattern.forEach((w, idx) => { if (idx % 2 === 0) ctx.fillRect(bxx, by, w * 1.45, bh); bxx += w * 1.45; });
    ctx.fillStyle = "#7D6A46";
    ctx.font = '600 21px "JetBrains Mono", monospace';
    ctx.fillText("NAND MINI-LAB", bx + 28, by + bh + 32);

    // Red wax seal
    const sx = 1406, sy = 830;
    ctx.save();
    ctx.beginPath(); ctx.arc(sx + 8, sy + 14, 130, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(43, 38, 33, 0.16)"; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const ang = (i / 40) * Math.PI * 2;
      const wobble = 124 + Math.sin(ang * 5 + (data.styleSeed || 0)) * 6 + Math.cos(ang * 3) * 4;
      const wx = sx + Math.cos(ang) * wobble, wy = sy + Math.sin(ang) * wobble;
      if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.closePath(); ctx.fillStyle = "#9C2420"; ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy, 102, 0, Math.PI * 2); ctx.fillStyle = "#B8322D"; ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy, 88, 0, Math.PI * 2); ctx.fillStyle = "#98231F"; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "#7D1B18"; ctx.stroke();
    drawBowTieCanvas(ctx, sx - 48, sy - 28, 96, 56, "#691412", 5);
    drawBowTieCanvas(ctx, sx - 50, sy - 30, 96, 56, "#D6605A", 2.6);
    ctx.restore();

    // Top 5 Quality Badge stamp
    if (data.badge) {
      const qx = 1330, qy = 664;
      ctx.save();
      ctx.translate(qx, qy);
      ctx.rotate(-0.08);
      ctx.strokeStyle = "#9C2420";
      ctx.lineWidth = 5;
      ctx.strokeRect(-150, -46, 300, 92);
      ctx.lineWidth = 2;
      ctx.strokeRect(-141, -37, 282, 74);
      ctx.fillStyle = "#9C2420";
      ctx.textAlign = "center";
      ctx.font = '700 19px "Nunito", sans-serif';
      ctx.fillText("TOP 5 QUALITY BADGE", 0, -12);
      ctx.font = '700 34px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("#" + data.badge.rank + "  " + data.badge.title, 0, 26);
      ctx.restore();
    }
    return passNo;
  }

  function initSiliconPass() {
    const canvas = $("siliconPassCanvas");
    if (!canvas) return;
    const handleInput = $("passHandleInput");
    const roleSelect = $("passRoleSelect");
    const dateInput = $("passDateInput");
    const rolePills = Array.from(document.querySelectorAll(".role-pill"));
    const form = $("siliconPassForm");
    const randomBtn = $("randomizePassBtn");
    const reloadBtn = $("passReloadAvatarBtn");
    const downloadBtn = $("downloadPassBtn");
    const copyBtn = $("copyPassBtn");
    const status = $("passActionStatus");
    const photoStatus = $("passPhotoStatus");
    const badgeTag = $("passBadgeTag");
    const upload = $("passPhotoUpload");

    let state = loadState();
    let styleSeed = (state.siliconPass && state.siliconPass.styleSeed) || 0;
    let avatar = null;
    let uploaded = null;
    let badge = null;
    let token = 0;

    if (state.siliconPass) {
      if (handleInput && state.siliconPass.handle) handleInput.value = state.siliconPass.handle;
      if (roleSelect && state.siliconPass.role) roleSelect.value = state.siliconPass.role;
      if (dateInput && state.siliconPass.joined) dateInput.value = state.siliconPass.joined;
    } else if (handleInput && state.handle) {
      handleInput.value = "@" + state.handle;
    }
    if (dateInput && !dateInput.value) dateInput.value = getTodayKey();

    function syncRolePills() {
      rolePills.forEach((p) => p.classList.toggle("active", p.getAttribute("data-role") === roleSelect.value));
    }
    function getData() {
      const raw = (handleInput && handleInput.value.trim()) || "@Riyad_X1";
      const handle = raw.startsWith("@") ? raw : "@" + raw;
      const role = (roleSelect && roleSelect.value) || "Creator";
      const joined = (dateInput && dateInput.value) || getTodayKey();
      return { handle, role, joined, styleSeed, avatar: uploaded || avatar, badge };
    }
    function render(save) {
      const data = getData();
      const passNo = drawSiliconPassCanvas(canvas, data);
      if (badgeTag) badgeTag.textContent = badge ? "#" + badge.rank + " " + badge.title.toUpperCase() : "COMMUNITY PASS";
      if (save) {
        state = loadState();
        state.siliconPass = { handle: data.handle, role: data.role, joined: data.joined, styleSeed, passNo };
        saveState(state);
      }
    }
    async function loadAvatarAndBadge() {
      const my = ++token;
      const h = cleanHandle(handleInput && handleInput.value);
      render(false);
      if (!uploaded) {
        if (photoStatus) photoStatus.textContent = h ? "Checking X avatar..." : "Enter a handle";
        const img = h ? await loadAvatarImage(h) : null;
        if (my !== token) return;
        avatar = img;
        if (photoStatus) photoStatus.textContent = img ? "X profile photo loaded" : "No public X photo - ink monogram used";
      }
      if (h) {
        const best = await findBestRank(h);
        if (my !== token) return;
        badge = best ? { rank: best.rank, title: QUALITY_BADGES[best.rank].title } : null;
      } else badge = null;
      render(true);
    }

    if (form) form.addEventListener("submit", (e) => e.preventDefault());
    let debounce = null;
    if (handleInput) handleInput.addEventListener("input", () => { uploaded = null; rememberHandle(handleInput.value); clearTimeout(debounce); debounce = setTimeout(loadAvatarAndBadge, 650); });
    if (reloadBtn) reloadBtn.addEventListener("click", () => {
      uploaded = null;
      const h = cleanHandle(handleInput && handleInput.value).toLowerCase();
      delete avatarCache[h];
      loadAvatarAndBadge();
    });
    if (roleSelect) roleSelect.addEventListener("change", () => { syncRolePills(); render(true); });
    rolePills.forEach((p) => p.addEventListener("click", () => { roleSelect.value = p.getAttribute("data-role"); syncRolePills(); render(true); }));
    if (dateInput) dateInput.addEventListener("change", () => render(true));
    if (randomBtn) randomBtn.addEventListener("click", () => {
      const roles = ["Creator", "Builder", "Architect", "Explorer", "Tinkerer"];
      styleSeed = (styleSeed + 1 + Math.floor(Math.random() * 5)) % 97;
      roleSelect.value = roles[Math.floor(Math.random() * roles.length)];
      syncRolePills();
      render(true);
      setStatus(status, "New wax seal and role rolled.");
    });
    if (upload) upload.addEventListener("change", async () => {
      uploaded = await readFileAsImage(upload.files && upload.files[0]);
      if (photoStatus) photoStatus.textContent = uploaded ? "Uploaded photo applied" : "Could not read that image";
      render(true);
    });
    if (downloadBtn) downloadBtn.addEventListener("click", async () => {
      const data = getData();
      rememberHandle(data.handle);
      const safe = cleanHandle(data.handle).replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase() || "member";
      const ok = await downloadCanvas(canvas, "silicon-pass-" + safe + ".png");
      setStatus(status, ok ? "Silicon Pass PNG downloaded." : "Download failed.", ok ? "ok" : "err");
    });
    if (copyBtn) copyBtn.addEventListener("click", async () => {
      const ok = await copyCanvasImage(canvas);
      setStatus(status, ok ? "Pass image copied - paste it on X!" : "Copy image is not supported here - use Download PNG.", ok ? "ok" : "err");
    });

    syncRolePills();
    loadAvatarAndBadge();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render(false));
  }

  /* ------------------------------------------------------------------
     Notebook: personal skill badges, checklist, mini pass preview
     ------------------------------------------------------------------ */
  function inkBadgeSVG(kind, unlocked) {
    const ink = unlocked ? "#1E1B18" : "#A89F91";
    const red = unlocked ? "#D64541" : "#BDB4A6";
    const art = {
      spark: '<path d="M32 14 L35 27 L48 30 L35 33 L32 46 L29 33 L16 30 L29 27 Z" fill="none" stroke="' + red + '" stroke-width="2.4" stroke-linejoin="round"/><path d="M44 16 L46 20 L50 21" fill="none" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>',
      ch1: '<path d="M14 20 Q23 16 32 21 Q41 16 50 20 L50 46 Q41 42 32 47 Q23 42 14 46 Z" fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linejoin="round"/><line x1="32" y1="21" x2="32" y2="47" stroke="' + ink + '" stroke-width="2"/><polyline points="22 32 26 36 31 28" fill="none" stroke="' + red + '" stroke-width="2.4" stroke-linecap="round"/>',
      chip: '<rect x="20" y="20" width="24" height="24" rx="3" fill="none" stroke="' + ink + '" stroke-width="2.4"/><rect x="27" y="27" width="10" height="10" fill="none" stroke="' + red + '" stroke-width="2"/><path d="M25 14 V20 M32 14 V20 M39 14 V20 M25 44 V50 M32 44 V50 M39 44 V50 M14 25 H20 M14 32 H20 M14 39 H20 M44 25 H50 M44 32 H50 M44 39 H50" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>',
      speed: '<circle cx="32" cy="35" r="15" fill="none" stroke="' + ink + '" stroke-width="2.4"/><line x1="32" y1="35" x2="39" y2="28" stroke="' + red + '" stroke-width="2.6" stroke-linecap="round"/><line x1="27" y1="14" x2="37" y2="14" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round"/><line x1="32" y1="14" x2="32" y2="20" stroke="' + ink + '" stroke-width="2.4"/>',
      streak: '<rect x="15" y="18" width="34" height="30" rx="4" fill="none" stroke="' + ink + '" stroke-width="2.4"/><line x1="15" y1="27" x2="49" y2="27" stroke="' + ink + '" stroke-width="2"/><line x1="23" y1="13" x2="23" y2="21" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/><line x1="41" y1="13" x2="41" y2="21" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="25" cy="35" r="2.6" fill="' + red + '"/><circle cx="32" cy="35" r="2.6" fill="' + red + '"/><circle cx="39" cy="35" r="2.6" fill="' + red + '"/><circle cx="25" cy="42" r="2.6" fill="' + ink + '"/>',
      sandbox: '<path d="M40 16 a8 8 0 0 0 -10 10 L17 39 l7 7 l13 -13 a8 8 0 0 0 10 -10 l-5 5 -5 -5 z" fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linejoin="round"/><circle cx="44" cy="44" r="3" fill="' + red + '"/>'
    };
    return '<svg class="ink-badge" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="' + (unlocked ? "#FFFDF8" : "#F3EEE3") + '" stroke="' + ink + '" stroke-width="2" stroke-dasharray="' + (unlocked ? "none" : "4 3") + '"/>' + art[kind] + "</svg>";
  }

  function initNotebook() {
    const grid = $("nbBadgesGrid");
    if (!grid) return;
    const state = loadState();
    const streaks = computeStreaks(state.daily.solvedDates);
    const ch1 = state.ch1Solved.length;
    const ch2 = state.ch2Solved.length;
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set("nbCh1Count", ch1 + " / 8");
    set("nbCh2Count", ch2 + " / 6");
    set("nbDailyStreak", plural(streaks.current, "day"));
    const bests = [state.speedrun.ch1.bestMs, state.speedrun.ch2.bestMs].filter((v) => v != null);
    set("nbBestSpeed", bests.length ? formatTime(Math.min.apply(null, bests)) : "Not yet");

    const badges = [
      { kind: "spark", title: "First Spark", desc: "Solve your first puzzle.", unlocked: ch1 + ch2 > 0 || Object.keys(state.daily.solvedDates).length > 0 },
      { kind: "ch1", title: "Chapter 1 Master", desc: "Solve all 8 Chapter 1 core gate puzzles.", unlocked: ch1 >= 8 },
      { kind: "chip", title: "Chip Architect", desc: "Solve all 6 Chapter 2 chip circuits.", unlocked: ch2 >= 6 },
      { kind: "speed", title: "Speedrunner", desc: "Finish a Timed Challenge run.", unlocked: state.speedrun.ch1.completed || state.speedrun.ch2.completed },
      { kind: "streak", title: "Daily Streak", desc: "Solve a Daily circuit on consecutive days.", unlocked: streaks.best >= 2 },
      { kind: "sandbox", title: "Sandbox Maker", desc: "Wire your own circuit in the Free Sandbox.", unlocked: state.sandboxBuilt }
    ];
    grid.innerHTML = badges.map((b) => '<div class="badge-card ' + (b.unlocked ? "unlocked" : "") + '"><div class="badge-icon">' + inkBadgeSVG(b.kind, b.unlocked) + '</div><div class="badge-title">' + esc(b.title) + '</div><div class="badge-desc">' + esc(b.desc) + '</div><div class="badge-state hand-note ' + (b.unlocked ? "red" : "") + '">' + (b.unlocked ? "unlocked" : "locked") + "</div></div>").join("");

    const list = $("nbPuzzleChecklist");
    if (list) {
      const row = (href, label, done) => '<li><a href="' + href + '" class="' + (done ? "solved" : "") + '"><span>' + esc(label) + '</span><span class="hand-note ' + (done ? "red" : "") + '">' + (done ? svgIcon(ICONS.check) + " solved" : "not yet") + "</span></a></li>";
      list.innerHTML =
        CH1.map((p) => row("puzzles.html?ch=1&p=" + p.id, "Ch 1." + p.id + "  " + p.title, state.ch1Solved.includes(p.id))).join("") +
        CH2.map((p) => row("puzzles.html?ch=2&p=" + p.id, "Ch 2." + p.id + "  " + p.title, state.ch2Solved.includes(p.id))).join("");
    }

    const host = $("nbPassPreviewHost");
    if (host) {
      if (state.siliconPass) {
        host.innerHTML = '<canvas id="nbMiniPassCanvas" width="1720" height="1080" style="width:100%;height:auto;border-radius:12px;border:1.5px solid var(--border-light);"></canvas><div class="btn-row" style="margin-top:12px;"><a class="btn btn-sm" href="silicon-pass.html">Edit Silicon Pass</a></div>';
        const mini = $("nbMiniPassCanvas");
        const draw = (avatar) => drawSiliconPassCanvas(mini, Object.assign({}, state.siliconPass, { avatar }));
        draw(null);
        loadAvatarImage(state.siliconPass.handle).then((img) => { if (img) draw(img); });
        findBestRank(state.siliconPass.handle).then((b) => { if (b) drawSiliconPassCanvas(mini, Object.assign({}, state.siliconPass, { badge: { rank: b.rank, title: QUALITY_BADGES[b.rank].title } })); });
      } else {
        host.innerHTML = '<div class="empty-pass-sketch"><p class="hand-note">No Silicon Pass saved yet.</p><a class="btn btn-sm" href="silicon-pass.html">Create your Silicon Pass</a></div>';
      }
    }
  }

  /* ------------------------------------------------------------------
     Learn: video slots driven by VIDEO_CONFIG
     ------------------------------------------------------------------ */
  function youtubeId(url) {
    const m = String(url).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function mountVideo(slotId, url, title) {
    const slot = $(slotId);
    if (!slot || !url) return;
    const yt = youtubeId(url);
    if (yt) {
      slot.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + yt + '" title="' + esc(title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy" style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px;display:block;"></iframe>';
    } else {
      slot.innerHTML = '<video controls playsinline preload="metadata" title="' + esc(title) + '" style="width:100%;aspect-ratio:16/9;border-radius:12px;display:block;background:#1E1B18;"><source src="' + esc(url) + '"></video>';
    }
  }

  function initLearn() {
    mountVideo("video-how-to-play", VIDEO_CONFIG.howToPlayUrl, "How to Play NAND Mini-Lab");
    mountVideo("video-blonskr-story", VIDEO_CONFIG.blonskrStoryUrl, "Blonskr's Chip-Making Story");
  }

  /* ------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------ */
  function boot() {
    initNav();
    const page = document.body.getAttribute("data-page");
    if (page === "home") initHome();
    if (page === "puzzles") initPuzzles();
    if (page === "daily") initDaily();
    if (page === "sandbox") initSandbox();
    if (page === "leaderboard") initLeaderboard();
    if (page === "silicon-pass") initSiliconPass();
    if (page === "notebook") initNotebook();
    if (page === "learn") initLearn();
    initScorecardModal();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
