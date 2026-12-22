/* ==========================================================================
   NAND Mini-Lab — Shared Vanilla JS Engine
   Zero frameworks, zero wallet connect, 100% local browser storage.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "nandMiniLab_v1";

  function defaultState() {
    return {
      solvedPuzzles: [],
      daily: {
        solvedDates: {},
        currentStreak: 0,
        bestStreak: 0
      },
      siliconPass: null
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return {
        solvedPuzzles: Array.isArray(parsed.solvedPuzzles) ? parsed.solvedPuzzles : [],
        daily: {
          solvedDates: (parsed.daily && parsed.daily.solvedDates) || {},
          currentStreak: (parsed.daily && parsed.daily.currentStreak) || 0,
          bestStreak: (parsed.daily && parsed.daily.bestStreak) || 0
        },
        siliconPass: parsed.siliconPass || null
      };
    } catch (_) {
      return defaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  /* ------------------------------------------------------------------------
     Mobile Navigation Toggle
     ------------------------------------------------------------------------ */
  function initNav() {
    const btn = document.getElementById("navToggle");
    const drawer = document.getElementById("mobileDrawer");
    if (!btn || !drawer) return;
    btn.addEventListener("click", function () {
      const isOpen = drawer.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(isOpen));
    });
  }

  /* ------------------------------------------------------------------------
     Core NAND Logic & Exact Topology Evaluator
     ------------------------------------------------------------------------ */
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

  /* ------------------------------------------------------------------------
     Page 1: Home Page Mini-Interactive Hero Circuit
     ------------------------------------------------------------------------ */
  function initHome() {
    const stage = document.getElementById("heroCircuitStage");
    const statusText = document.getElementById("heroCircuitStatus");
    const flipBtn = document.getElementById("heroFlipBtn");
    if (!stage) return;

    let sw = [0, 1]; // Start with bulb ON (A=0, B=1 -> NAND=1)

    function render() {
      const { out } = evaluateTopology("single_nand", sw);
      const note = out ? "you did it! bulb is ON" : "both ON → NAND turns OFF!";
      stage.innerHTML = renderCircuitSVG("single_nand", sw, note);

      stage.querySelectorAll(".svg-switch-group").forEach(function (el) {
        el.addEventListener("click", function () {
          const i = Number(el.getAttribute("data-switch-idx"));
          sw[i] = sw[i] ? 0 : 1;
          render();
        });
      });

      if (statusText) {
        statusText.textContent = out
          ? "Bulb is ON — click A or B to test NAND!"
          : "Bulb is OFF (A=1 & B=1) — flip one back!";
      }
    }

    if (flipBtn) {
      flipBtn.addEventListener("click", function () {
        sw[0] = sw[0] ? 0 : 1;
        render();
      });
    }

    render();
  }

  /* ------------------------------------------------------------------------
     Page 2: 8 Interactive Logic Puzzles
     ------------------------------------------------------------------------ */
  const PUZZLES = [
    {
      id: 1,
      title: "Meet the NAND Gate",
      difficulty: "Easy",
      topology: "single_nand",
      switches: ["A", "B"],
      initial: [0, 0],
      target: 0,
      desc: "NAND stands for NOT-AND. Every TapeOut circuit starts with this tiny universal gate. Flip switches A and B to discover the one combo that turns the bulb OFF.",
      goal: "Make the bulb turn OFF (output = 0).",
      hint: "A NAND gate outputs 1 almost all the time. It only turns OFF when BOTH Switch A and Switch B are ON.",
      note: "only OFF when A=1 and B=1",
      truth: [
        [0, 0, 1],
        [0, 1, 1],
        [1, 0, 1],
        [1, 1, 0]
      ]
    },
    {
      id: 2,
      title: "Light the Lamp",
      difficulty: "Easy",
      topology: "single_nand",
      switches: ["A", "B"],
      initial: [1, 1],
      target: 1,
      desc: "Right now both switches are ON, so the NAND gate is holding the bulb OFF. Can you make the lamp glow again?",
      goal: "Make the bulb turn ON (output = 1).",
      hint: "Turn OFF either Switch A, Switch B, or both — any combination except (1, 1) lights a NAND gate!",
      note: "try flipping A or B to OFF",
      truth: [
        [0, 0, 1],
        [0, 1, 1],
        [1, 0, 1],
        [1, 1, 0]
      ]
    },
    {
      id: 3,
      title: "NOT from NAND",
      difficulty: "Easy",
      topology: "not_from_nand",
      switches: ["A"],
      initial: [1],
      target: 1,
      desc: "Wire one switch into BOTH inputs of a NAND gate and it becomes a NOT gate (an inverter). Whatever goes in comes out flipped!",
      goal: "Make the bulb turn ON (output = 1).",
      hint: "Since NOT flips the input, setting Switch A to OFF (0) makes the output ON (1).",
      note: "NAND(A, A) = NOT A",
      truth: [
        [0, 1],
        [1, 0]
      ]
    },
    {
      id: 4,
      title: "AND from NAND",
      difficulty: "Medium",
      topology: "and_from_nand",
      switches: ["A", "B"],
      initial: [0, 0],
      target: 1,
      desc: "Put a NOT gate right after a NAND gate and the two NOTs cancel out — giving you a pure AND gate built purely from NANDs.",
      goal: "Light the bulb (output = 1).",
      hint: "An AND gate only lights up when BOTH Switch A and Switch B are ON.",
      note: "NAND followed by NOT = AND",
      truth: [
        [0, 0, 0],
        [0, 1, 0],
        [1, 0, 0],
        [1, 1, 1]
      ]
    },
    {
      id: 5,
      title: "OR from NAND",
      difficulty: "Medium",
      topology: "or_from_nand",
      switches: ["A", "B"],
      initial: [0, 0],
      target: 1,
      desc: "Invert A, invert B, then feed both into a third NAND gate. By De Morgan's law, you just built an OR gate!",
      goal: "Light the bulb (output = 1).",
      hint: "An OR gate turns ON whenever Switch A is ON, Switch B is ON, or both are ON.",
      note: "3 NAND gates = OR gate",
      truth: [
        [0, 0, 0],
        [0, 1, 1],
        [1, 0, 1],
        [1, 1, 1]
      ]
    },
    {
      id: 6,
      title: "NOR Challenge",
      difficulty: "Medium",
      topology: "nor_from_nand",
      switches: ["A", "B"],
      initial: [1, 0],
      target: 1,
      desc: "Add one more inverter after an OR gate and you get NOR (NOT-OR). It is picky — only one exact switch setting lights the bulb.",
      goal: "Light the bulb (output = 1).",
      hint: "NOR means 'neither A nor B'. Make sure BOTH Switch A and Switch B are OFF (0).",
      note: "only ON when A=0 and B=0",
      truth: [
        [0, 0, 1],
        [0, 1, 0],
        [1, 0, 0],
        [1, 1, 0]
      ]
    },
    {
      id: 7,
      title: "The 3-Switch Lock",
      difficulty: "Challenge",
      topology: "three_nand",
      switches: ["A", "B", "C"],
      initial: [0, 1, 0],
      target: 0,
      desc: "Real chips chain many gates together. Here three switches feed a 3-input NAND lock: (A AND B) NAND C. Find the single key combination that turns the bulb OFF.",
      goal: "Unlock the circuit by turning the bulb OFF (output = 0).",
      hint: "For the final NAND gate to output 0, both of its inputs must be 1: so (A AND B) must be 1, AND Switch C must be 1.",
      note: "OFF only when A=1, B=1, C=1",
      truth: [
        [0, 0, 0, 1],
        [0, 1, 1, 1],
        [1, 1, 0, 1],
        [1, 1, 1, 0]
      ]
    },
    {
      id: 8,
      title: "Final Boss: XOR from 4 NANDs",
      difficulty: "Challenge",
      topology: "xor_from_nand",
      switches: ["A", "B"],
      initial: [1, 1],
      target: 1,
      desc: "XOR (Exclusive-OR) is the heart of binary addition inside real CPUs — and it takes just 4 NAND gates! Right now A and B match, so the bulb is OFF.",
      goal: "Make the bulb turn ON (output = 1).",
      hint: "XOR lights the bulb only when Switch A and Switch B are DIFFERENT (one ON, one OFF).",
      note: "lights only when A ≠ B",
      truth: [
        [0, 0, 0],
        [0, 1, 1],
        [1, 0, 1],
        [1, 1, 0]
      ]
    }
  ];

  function buildTruthTableHTML(puzzle, sw) {
    const cols = puzzle.switches.map((s) => `<th>${s}</th>`).join("");
    const rows = puzzle.truth
      .map((row) => {
        const inputs = row.slice(0, puzzle.switches.length);
        const out = row[row.length - 1];
        const isCurrent = inputs.every((val, idx) => val === sw[idx]);
        const cells = inputs.map((v) => `<td>${v}</td>`).join("");
        return `<tr class="${isCurrent ? "current-row" : ""}">${cells}<td>${out}</td></tr>`;
      })
      .join("");
    return `
      <table class="truth-table">
        <thead><tr>${cols}<th>Bulb</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function initPuzzles() {
    const stage = document.getElementById("puzzleCircuitStage");
    if (!stage) return;

    let state = loadState();
    const params = new URLSearchParams(window.location.search);
    const paramId = Number(params.get("p"));
    let currentIndex = paramId >= 1 && paramId <= PUZZLES.length ? paramId - 1 : 0;
    let sw = PUZZLES[currentIndex].initial.slice();

    const pillsEl = document.getElementById("puzzlePills");
    const progressTextEl = document.getElementById("puzzleProgressText");
    const progressFillEl = document.getElementById("puzzleProgressFill");
    const levelTagEl = document.getElementById("puzzleLevelTag");
    const diffTagEl = document.getElementById("puzzleDiffTag");
    const titleEl = document.getElementById("puzzleTitle");
    const descEl = document.getElementById("puzzleDesc");
    const goalEl = document.getElementById("puzzleGoal");
    const truthEl = document.getElementById("puzzleTruthTable");
    const hintBoxEl = document.getElementById("puzzleHintBox");
    const switchBtnsEl = document.getElementById("puzzleSwitchBtns");
    const bulbPillEl = document.getElementById("puzzleBulbPill");
    const feedbackEl = document.getElementById("puzzleFeedback");
    const scorecardGridEl = document.getElementById("scorecardGrid");
    const scorecardSummaryEl = document.getElementById("scorecardSummary");
    const copyScoreBtn = document.getElementById("copyScorecardBtn");

    function renderPills() {
      pillsEl.innerHTML = PUZZLES.map((p, idx) => {
        const solved = state.solvedPuzzles.includes(p.id);
        const active = idx === currentIndex;
        return `<button type="button" class="puzzle-pill ${solved ? "solved" : ""} ${active ? "active" : ""}" data-idx="${idx}" title="Puzzle ${p.id}: ${p.title}">${p.id}</button>`;
      }).join("");

      pillsEl.querySelectorAll(".puzzle-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          currentIndex = Number(btn.getAttribute("data-idx"));
          sw = PUZZLES[currentIndex].initial.slice();
          hintBoxEl.classList.remove("visible");
          hideFeedback();
          renderAll();
        });
      });

      const count = state.solvedPuzzles.length;
      progressTextEl.textContent = `${count} / ${PUZZLES.length} solved`;
      progressFillEl.style.width = `${(count / PUZZLES.length) * 100}%`;
    }

    function renderScorecard() {
      const count = state.solvedPuzzles.length;
      scorecardSummaryEl.textContent =
        count === PUZZLES.length
          ? "All 8 puzzles solved! You officially speak NAND. Share your scorecard on X!"
          : `${count} of ${PUZZLES.length} puzzles solved so far — keep flipping switches to complete your notebook!`;

      scorecardGridEl.innerHTML = PUZZLES.map((p) => {
        const solved = state.solvedPuzzles.includes(p.id);
        return `<div class="score-cell ${solved ? "solved" : ""}">#${p.id}<br>${solved ? "✓" : "○"}</div>`;
      }).join("");
    }

    function hideFeedback() {
      feedbackEl.className = "feedback-banner";
      feedbackEl.innerHTML = "";
    }

    function renderBoard() {
      const puzzle = PUZZLES[currentIndex];
      const { out } = evaluateTopology(puzzle.topology, sw);

      levelTagEl.textContent = `PUZZLE ${puzzle.id} OF ${PUZZLES.length}`;
      diffTagEl.textContent = puzzle.difficulty;
      titleEl.textContent = puzzle.title;
      descEl.textContent = puzzle.desc;
      goalEl.textContent = puzzle.goal;
      hintBoxEl.textContent = "Hint: " + puzzle.hint;
      truthEl.innerHTML = buildTruthTableHTML(puzzle, sw);

      stage.innerHTML = renderCircuitSVG(puzzle.topology, sw, puzzle.note);
      stage.querySelectorAll(".svg-switch-group").forEach((el) => {
        el.addEventListener("click", () => {
          const i = Number(el.getAttribute("data-switch-idx"));
          sw[i] = sw[i] ? 0 : 1;
          hideFeedback();
          renderBoard();
        });
      });

      switchBtnsEl.innerHTML = puzzle.switches
        .map((label, idx) => {
          const isOn = Boolean(sw[idx]);
          return `
            <button type="button" class="switch-toggle-btn ${isOn ? "is-on" : ""}" data-sw="${idx}">
              <span class="switch-dot"></span>
              Switch ${label}: ${isOn ? "ON" : "OFF"}
            </button>
          `;
        })
        .join("");

      switchBtnsEl.querySelectorAll(".switch-toggle-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.getAttribute("data-sw"));
          sw[i] = sw[i] ? 0 : 1;
          hideFeedback();
          renderBoard();
        });
      });

      bulbPillEl.className = "bulb-status-pill" + (out ? " is-on" : "");
      bulbPillEl.textContent = out ? "💡 Bulb is ON right now (1)" : "○ Bulb is OFF right now (0)";
    }

    function renderAll() {
      renderPills();
      renderBoard();
      renderScorecard();
    }

    document.getElementById("checkCircuitBtn").addEventListener("click", () => {
      const puzzle = PUZZLES[currentIndex];
      const { out } = evaluateTopology(puzzle.topology, sw);

      if (out === puzzle.target) {
        if (!state.solvedPuzzles.includes(puzzle.id)) {
          state.solvedPuzzles.push(puzzle.id);
          state.solvedPuzzles.sort((a, b) => a - b);
          saveState(state);
        }
        renderPills();
        renderScorecard();

        const hasNext = currentIndex < PUZZLES.length - 1;
        feedbackEl.className = "feedback-banner visible success";
        feedbackEl.innerHTML = `
          <div class="feedback-msg">
            <svg class="red-pencil-tick" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 17 L13 24 L27 7" stroke="#D64541" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>Yes! You nailed Puzzle ${puzzle.id} (${puzzle.title})!</span>
          </div>
          ${hasNext ? '<button type="button" class="btn btn-primary btn-sm" id="nextPuzzleInlineBtn">Next puzzle →</button>' : '<a href="notebook.html" class="btn btn-primary btn-sm">Open My Notebook →</a>'}
        `;
        const nextInline = document.getElementById("nextPuzzleInlineBtn");
        if (nextInline) {
          nextInline.addEventListener("click", () => {
            currentIndex++;
            sw = PUZZLES[currentIndex].initial.slice();
            hintBoxEl.classList.remove("visible");
            hideFeedback();
            renderAll();
          });
        }
      } else {
        feedbackEl.className = "feedback-banner visible try-again";
        feedbackEl.innerHTML = `
          <div class="feedback-msg">
            <span>Not quite yet — the bulb is ${out ? "ON (1)" : "OFF (0)"}, but the goal is ${puzzle.target ? "ON (1)" : "OFF (0)"}. Flip a switch and try again!</span>
          </div>
        `;
      }
    });

    document.getElementById("resetCircuitBtn").addEventListener("click", () => {
      sw = PUZZLES[currentIndex].initial.slice();
      hideFeedback();
      renderBoard();
    });

    document.getElementById("toggleHintBtn").addEventListener("click", () => {
      hintBoxEl.classList.toggle("visible");
    });

    document.getElementById("prevPuzzleBtn").addEventListener("click", () => {
      if (currentIndex > 0) {
        currentIndex--;
        sw = PUZZLES[currentIndex].initial.slice();
        hintBoxEl.classList.remove("visible");
        hideFeedback();
        renderAll();
      }
    });

    document.getElementById("nextPuzzleBtn").addEventListener("click", () => {
      if (currentIndex < PUZZLES.length - 1) {
        currentIndex++;
        sw = PUZZLES[currentIndex].initial.slice();
        hintBoxEl.classList.remove("visible");
        hideFeedback();
        renderAll();
      }
    });

    if (copyScoreBtn) {
      copyScoreBtn.addEventListener("click", () => {
        const count = state.solvedPuzzles.length;
        const bar = PUZZLES.map((p) => (state.solvedPuzzles.includes(p.id) ? "🟩" : "⬜")).join("");
        const text =
          `NAND Mini-Lab Scorecard — ${count}/8 solved!\n` +
          `${bar}\n` +
          `Learning on-chain NAND circuits by playing 💡\n` +
          `Play free: https://riyad-x1.github.io/nand-mini-lab/`;
        copyTextWithFeedback(text, copyScoreBtn, "Copied scorecard!");
      });
    }

    renderAll();
  }

  /* ------------------------------------------------------------------------
     Page 3: Daily Puzzle (Deterministic from YYYY-MM-DD)
     ------------------------------------------------------------------------ */
  const DAILY_POOL = [
    { title: "Morning NAND Warmup", topology: "single_nand", switches: ["A", "B"], initial: [0, 1], target: 0, hint: "NAND turns OFF only when both A and B are ON." },
    { title: "Wake the Lamp", topology: "single_nand", switches: ["A", "B"], initial: [1, 1], target: 1, hint: "Turn off at least one switch to light a NAND gate." },
    { title: "Quick Inverter", topology: "not_from_nand", switches: ["A"], initial: [1], target: 1, hint: "NOT flips 0 to 1." },
    { title: "Cut the Power", topology: "not_from_nand", switches: ["A"], initial: [0], target: 0, hint: "Set A to ON (1) so NOT outputs 0." },
    { title: "Double Check AND", topology: "and_from_nand", switches: ["A", "B"], initial: [1, 0], target: 1, hint: "AND needs both switches ON." },
    { title: "Silent AND", topology: "and_from_nand", switches: ["A", "B"], initial: [1, 1], target: 0, hint: "Turn off either A or B to turn AND off." },
    { title: "Either Way OR", topology: "or_from_nand", switches: ["A", "B"], initial: [0, 0], target: 1, hint: "Flip A, B, or both ON." },
    { title: "All Quiet OR", topology: "or_from_nand", switches: ["A", "B"], initial: [1, 0], target: 0, hint: "An OR gate is OFF only when both inputs are 0." },
    { title: "Zero-Zero NOR", topology: "nor_from_nand", switches: ["A", "B"], initial: [0, 1], target: 1, hint: "NOR lights only when both switches are OFF." },
    { title: "Dim the NOR", topology: "nor_from_nand", switches: ["A", "B"], initial: [0, 0], target: 0, hint: "Turn any switch ON to make NOR output 0." },
    { title: "Three-Key Vault", topology: "three_nand", switches: ["A", "B", "C"], initial: [1, 0, 1], target: 0, hint: "All three switches (A, B, C) must be ON to output 0." },
    { title: "Vault Alarm ON", topology: "three_nand", switches: ["A", "B", "C"], initial: [1, 1, 1], target: 1, hint: "Turn off any single switch to make the 3-NAND light up." },
    { title: "Odd One Out XOR", topology: "xor_from_nand", switches: ["A", "B"], initial: [0, 0], target: 1, hint: "XOR turns ON when A and B are different." },
    { title: "Match the Pair XOR", topology: "xor_from_nand", switches: ["A", "B"], initial: [1, 0], target: 0, hint: "XOR turns OFF when A and B are the same." },
    { title: "XOR Balance", topology: "xor_from_nand", switches: ["A", "B"], initial: [1, 1], target: 1, hint: "Flip one switch so A and B don't match." },
    { title: "Triple Lock Reset", topology: "three_nand", switches: ["A", "B", "C"], initial: [0, 0, 1], target: 0, hint: "Set A=1, B=1, and C=1." },
    { title: "NAND Spark", topology: "single_nand", switches: ["A", "B"], initial: [0, 0], target: 0, hint: "Both switches need to be ON." },
    { title: "AND Bridge", topology: "and_from_nand", switches: ["A", "B"], initial: [0, 1], target: 1, hint: "Close both switches to light the AND bridge." },
    { title: "NOR Sanctuary", topology: "nor_from_nand", switches: ["A", "B"], initial: [1, 1], target: 1, hint: "Turn both A and B OFF." },
    { title: "OR Signal", topology: "or_from_nand", switches: ["A", "B"], initial: [0, 0], target: 1, hint: "At least one switch must be ON." },
    { title: "XOR Spark", topology: "xor_from_nand", switches: ["A", "B"], initial: [0, 1], target: 0, hint: "Make A and B match (both 0 or both 1)." },
    { title: "Three-Gate Check", topology: "three_nand", switches: ["A", "B", "C"], initial: [1, 1, 0], target: 0, hint: "Just one more switch to turn ON!" },
    { title: "Quiet OR Bench", topology: "or_from_nand", switches: ["A", "B"], initial: [1, 1], target: 0, hint: "Switch both A and B to OFF." },
    { title: "NAND Gatekeeper", topology: "single_nand", switches: ["A", "B"], initial: [1, 0], target: 0, hint: "Turn B ON as well." }
  ];

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getDailyNumber(dateStr) {
    const epoch = new Date("2026-12-01T00:00:00Z").getTime();
    const curr = new Date(dateStr + "T00:00:00Z").getTime();
    const diff = Math.floor((curr - epoch) / 86400000) + 1;
    return Math.max(1, diff);
  }

  function hashDateString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function computeStreaks(solvedDates) {
    const keys = Object.keys(solvedDates).sort();
    if (!keys.length) return { current: 0, best: 0, total: 0 };

    let best = 1;
    let run = 1;
    for (let i = 1; i < keys.length; i++) {
      const prev = new Date(keys[i - 1] + "T00:00:00Z").getTime();
      const curr = new Date(keys[i] + "T00:00:00Z").getTime();
      if (curr - prev === 86400000) {
        run++;
        if (run > best) best = run;
      } else {
        run = 1;
      }
    }

    const today = getTodayKey();
    const yesterday = new Date(new Date(today + "T00:00:00Z").getTime() - 86400000)
      .toISOString()
      .slice(0, 10);

    let current = 0;
    let cursor = solvedDates[today] ? today : solvedDates[yesterday] ? yesterday : null;
    while (cursor && solvedDates[cursor]) {
      current++;
      cursor = new Date(new Date(cursor + "T00:00:00Z").getTime() - 86400000)
        .toISOString()
        .slice(0, 10);
    }
    return { current, best, total: keys.length };
  }

  function initDaily() {
    const stage = document.getElementById("dailyCircuitStage");
    if (!stage) return;

    const todayKey = getTodayKey();
    const dailyNum = getDailyNumber(todayKey);
    const puzzle = DAILY_POOL[hashDateString(todayKey) % DAILY_POOL.length];

    let state = loadState();
    let sw = puzzle.initial.slice();
    let tries = 0;

    const dateBadgeEl = document.getElementById("dailyDateBadge");
    const titleEl = document.getElementById("dailyTitle");
    const goalEl = document.getElementById("dailyGoal");
    const hintBoxEl = document.getElementById("dailyHintBox");
    const switchBtnsEl = document.getElementById("dailySwitchBtns");
    const bulbPillEl = document.getElementById("dailyBulbPill");
    const feedbackEl = document.getElementById("dailyFeedback");
    const shareWrapEl = document.getElementById("dailyShareWrap");
    const sharePreviewEl = document.getElementById("dailySharePreview");
    const shareCopyBtn = document.getElementById("dailyShareCopyBtn");

    function updateStreakCards() {
      const s = computeStreaks(state.daily.solvedDates);
      state.daily.currentStreak = s.current;
      state.daily.bestStreak = Math.max(state.daily.bestStreak || 0, s.best);
      saveState(state);

      document.getElementById("dailyCurrentStreak").textContent = String(s.current);
      document.getElementById("dailyBestStreak").textContent = String(state.daily.bestStreak);
      document.getElementById("dailyTotalSolved").textContent = String(s.total);
    }

    function buildShareText(savedEntry) {
      const s = computeStreaks(state.daily.solvedDates);
      const dots = savedEntry.switches.map((v) => (v ? "🔴" : "⚪")).join("");
      const bulb = puzzle.target ? "💡" : "⚫";
      return (
        `NAND Mini-Lab · Daily #${dailyNum} (${todayKey})\n` +
        `⚡ Solved in ${savedEntry.tries} ${savedEntry.tries === 1 ? "try" : "tries"} · 🔥 Streak: ${s.current}\n` +
        `${puzzle.title}: [${dots} → ${bulb}]\n` +
        `Play: https://riyad-x1.github.io/nand-mini-lab/daily.html`
      );
    }

    function showShareBox(entry) {
      shareWrapEl.style.display = "block";
      sharePreviewEl.textContent = buildShareText(entry);
    }

    function renderBoard() {
      const { out } = evaluateTopology(puzzle.topology, sw);
      dateBadgeEl.textContent = `DAILY #${dailyNum} · ${todayKey}`;
      titleEl.textContent = puzzle.title;
      goalEl.textContent = puzzle.target
        ? "Turn the bulb ON (output = 1)."
        : "Turn the bulb OFF (output = 0).";
      hintBoxEl.textContent = "Hint: " + puzzle.hint;

      stage.innerHTML = renderCircuitSVG(
        puzzle.topology,
        sw,
        puzzle.target ? "goal: light the bulb!" : "goal: turn the bulb OFF!"
      );

      stage.querySelectorAll(".svg-switch-group").forEach((el) => {
        el.addEventListener("click", () => {
          const i = Number(el.getAttribute("data-switch-idx"));
          sw[i] = sw[i] ? 0 : 1;
          renderBoard();
        });
      });

      switchBtnsEl.innerHTML = puzzle.switches
        .map((label, idx) => {
          const isOn = Boolean(sw[idx]);
          return `
            <button type="button" class="switch-toggle-btn ${isOn ? "is-on" : ""}" data-sw="${idx}">
              <span class="switch-dot"></span>
              Switch ${label}: ${isOn ? "ON" : "OFF"}
            </button>
          `;
        })
        .join("");

      switchBtnsEl.querySelectorAll(".switch-toggle-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.getAttribute("data-sw"));
          sw[i] = sw[i] ? 0 : 1;
          renderBoard();
        });
      });

      bulbPillEl.className = "bulb-status-pill" + (out ? " is-on" : "");
      bulbPillEl.textContent = out ? "💡 Bulb is ON right now (1)" : "○ Bulb is OFF right now (0)";
    }

    document.getElementById("dailyCheckBtn").addEventListener("click", () => {
      tries++;
      const { out } = evaluateTopology(puzzle.topology, sw);
      if (out === puzzle.target) {
        if (!state.daily.solvedDates[todayKey]) {
          state.daily.solvedDates[todayKey] = { tries, switches: sw.slice() };
          saveState(state);
        }
        updateStreakCards();
        feedbackEl.className = "feedback-banner visible success";
        feedbackEl.innerHTML = `
          <div class="feedback-msg">
            <svg class="red-pencil-tick" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 17 L13 24 L27 7" stroke="#D64541" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>Daily #${dailyNum} solved! Your streak is saved in your notebook.</span>
          </div>
        `;
        showShareBox(state.daily.solvedDates[todayKey]);
      } else {
        feedbackEl.className = "feedback-banner visible try-again";
        feedbackEl.innerHTML = `
          <div class="feedback-msg">
            <span>Not yet (try #${tries}) — flip the switches to reach ${puzzle.target ? "ON (1)" : "OFF (0)"}!</span>
          </div>
        `;
      }
    });

    document.getElementById("dailyResetBtn").addEventListener("click", () => {
      sw = puzzle.initial.slice();
      feedbackEl.className = "feedback-banner";
      renderBoard();
    });

    document.getElementById("dailyHintBtn").addEventListener("click", () => {
      hintBoxEl.classList.toggle("visible");
    });

    if (shareCopyBtn) {
      shareCopyBtn.addEventListener("click", () => {
        copyTextWithFeedback(sharePreviewEl.textContent, shareCopyBtn, "Copied result!");
      });
    }

    updateStreakCards();
    if (state.daily.solvedDates[todayKey]) {
      sw = state.daily.solvedDates[todayKey].switches.slice();
      showShareBox(state.daily.solvedDates[todayKey]);
    }
    renderBoard();
  }

  /* ------------------------------------------------------------------------
     Page 4 & 5 Shared: Silicon Pass Museum Card Canvas Renderer
     High-DPI 1720x1080 (exact 86x54mm card ratio)
     ------------------------------------------------------------------------ */
  function formatDatePretty(iso) {
    if (!iso) return "22 Dec 2026";
    const parts = iso.split("-");
    if (parts.length !== 3) return iso;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const m = months[Number(parts[1]) - 1] || "Dec";
    return `${Number(parts[2])} ${m} ${parts[0]}`;
  }

  function computePassNumber(handle, role, seed) {
    const clean = (handle || "@Riyad_X1").toLowerCase() + ":" + role + ":" + (seed || 0);
    const num = String((hashDateString(clean) % 8999) + 1000).padStart(4, "0");
    const roleCode = (role || "Creator").charAt(0).toUpperCase();
    return { num, full: `SP—${num}—${roleCode}` };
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

    // Inner subtle knot diamond
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2.5, lineWidth * 0.9), 0, Math.PI * 2);
    ctx.fillStyle = strokeColor;
    ctx.fill();
    ctx.restore();
  }

  function drawSiliconPassCanvas(canvas, data) {
    if (!canvas) return;
    const W = 1720;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const handleRaw = (data.handle || "@Riyad_X1").trim();
    const handle = handleRaw.startsWith("@") ? handleRaw : "@" + handleRaw;
    const role = data.role || "Creator";
    const joined = formatDatePretty(data.joined || "2026-12-22");
    const passMeta = computePassNumber(handle, role, data.styleSeed || 0);
    const passNo = data.passNo || passMeta.full;

    // 1. Museum Off-White Cardstock Background
    ctx.fillStyle = "#FBF8F1";
    ctx.fillRect(0, 0, W, H);

    // Subtle paper grain speckle
    ctx.fillStyle = "rgba(155, 136, 106, 0.045)";
    for (let i = 0; i < 480; i++) {
      const gx = (i * 397) % W;
      const gy = (i * 613) % H;
      ctx.fillRect(gx, gy, 3, 3);
    }

    // 2. Thin Double Gold-Foil Border with Notched Corners
    const m1 = 36;
    const m2 = 48;
    ctx.strokeStyle = "#C5A059";
    ctx.lineWidth = 3;
    ctx.strokeRect(m1, m1, W - m1 * 2, H - m1 * 2);

    ctx.lineWidth = 1.6;
    ctx.strokeRect(m2, m2, W - m2 * 2, H - m2 * 2);

    // Corner notches
    const corners = [
      [m1, m1, 1, 1],
      [W - m1, m1, -1, 1],
      [m1, H - m1, 1, -1],
      [W - m1, H - m1, -1, -1]
    ];
    ctx.fillStyle = "#FBF8F1";
    corners.forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.strokeStyle = "#C5A059";
      ctx.lineWidth = 2.4;
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
      // Small corner square accent
      ctx.strokeRect(cx + dx * 18 - (dx < 0 ? 12 : 0), cy + dy * 18 - (dy < 0 ? 12 : 0), 12, 12);
    });

    // 3. Delicate Gold Circuit Trace Pattern (Top-Right)
    ctx.save();
    ctx.strokeStyle = "rgba(181, 145, 76, 0.55)";
    ctx.fillStyle = "#FBF8F1";
    ctx.lineWidth = 2.2;
    const traces = [
      [[1180, 48], [1180, 96], [1260, 176], [1360, 176]],
      [[1240, 48], [1240, 118], [1318, 196], [1318, 286]],
      [[1310, 48], [1310, 142], [1405, 237], [1405, 360], [1458, 413]],
      [[1388, 48], [1388, 172], [1496, 280], [1496, 488]],
      [[1456, 48], [1456, 200], [1562, 306], [1562, 540], [1510, 592]],
      [[1536, 48], [1536, 218], [1614, 296], [1614, 468]],
      [[1604, 48], [1604, 190], [1672, 258]],
      [[1672, 366], [1590, 448], [1590, 624]]
    ];
    traces.forEach((pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      const last = pts[pts.length - 1];
      ctx.beginPath();
      ctx.arc(last[0], last[1], 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();

    // 4. Top-Left Header: Bow-Tie Logo + "Silicon Pass"
    drawBowTieCanvas(ctx, 112, 132, 108, 66, "#1E1B18", 4.5);

    ctx.fillStyle = "#1E1B18";
    ctx.font = '600 84px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Silicon Pass", 264, 192);

    ctx.fillStyle = "#6E655A";
    ctx.font = '600 22px "Nunito", sans-serif';
    ctx.fillText("M E M B E R   I D   C A R D", 268, 236);

    ctx.strokeStyle = "#C5A059";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(268, 266);
    ctx.lineTo(356, 266);
    ctx.stroke();

    // 5. Top-Right Archival Meta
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

    // 6. Center Member Block
    ctx.fillStyle = "#8C7D68";
    ctx.font = '700 22px "Nunito", sans-serif';
    ctx.fillText("M E M B E R", 118, 434);

    // Small decorative X mark before handle
    ctx.save();
    ctx.strokeStyle = "#1E1B18";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(122, 488);
    ctx.lineTo(176, 548);
    ctx.moveTo(176, 488);
    ctx.lineTo(122, 548);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#1E1B18";
    ctx.font = '600 94px "Cormorant Garamond", Georgia, serif';
    const displayHandle = handle.length > 18 ? handle.slice(0, 18) + "…" : handle;
    ctx.fillText(displayHandle, 212, 548);

    // Horizontal gold hairline
    ctx.strokeStyle = "rgba(197, 160, 89, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(118, 606);
    ctx.lineTo(1130, 606);
    ctx.stroke();

    // 7. Metadata Columns (ROLE | JOINED | PASS NO.)
    const metaY = 668;
    const valY = 724;

    ctx.fillStyle = "#8C7D68";
    ctx.font = '700 21px "Nunito", sans-serif';
    ctx.fillText("R O L E", 118, metaY);
    ctx.fillText("J O I N E D", 392, metaY);
    ctx.fillText("P A S S   N O .", 764, metaY);

    ctx.fillStyle = "#1E1B18";
    ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(role, 118, valY);
    ctx.fillText(joined, 392, valY);
    ctx.font = '500 36px "JetBrains Mono", monospace';
    ctx.fillText(passNo, 764, valY);

    // Vertical separators
    ctx.strokeStyle = "rgba(197, 160, 89, 0.5)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(352, 646);
    ctx.lineTo(352, 742);
    ctx.moveTo(724, 646);
    ctx.lineTo(724, 742);
    ctx.stroke();

    // 8. Bottom-Left Motto
    ctx.fillStyle = "#7D6A46";
    ctx.font = '700 21px "Nunito", sans-serif';
    ctx.fillText("M I N E D  ·  B U I L T  ·  C R E A T E D", 118, 896);

    ctx.fillStyle = "#574F46";
    ctx.font = 'italic 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("For those who shape what comes next.", 118, 944);

    // 9. Bottom-Center Vector Barcode
    const bx = 788;
    const by = 852;
    const bh = 68;
    const pattern = [4,2,6,2,2,4,8,2,4,2,2,6,2,4,4,2,6,4,2,2,8,2,4,2,6,2,4,4,2,6,2,4,2,2,8,2,4];
    let cx = bx;
    ctx.fillStyle = "#2B2621";
    pattern.forEach((w, idx) => {
      if (idx % 2 === 0) ctx.fillRect(cx, by, w * 1.45, bh);
      cx += w * 1.45;
    });
    ctx.fillStyle = "#7D6A46";
    ctx.font = '600 21px "JetBrains Mono", monospace';
    ctx.fillText("NAND MINI-LAB", bx + 28, by + bh + 32);

    // 10. Bottom-Right Layered Red Wax Seal Stamp
    const sx = 1406;
    const sy = 774;
    ctx.save();
    // Soft paper drop shadow under seal
    ctx.beginPath();
    ctx.arc(sx + 8, sy + 14, 154, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(43, 38, 33, 0.16)";
    ctx.fill();

    // Organic outer wax blob (slightly irregular)
    ctx.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const wobble = 148 + Math.sin(ang * 5 + (data.styleSeed || 0)) * 7 + Math.cos(ang * 3) * 5;
      const px = sx + Math.cos(ang) * wobble;
      const py = sy + Math.sin(ang) * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#9C2420";
    ctx.fill();

    // Raised inner rim
    ctx.beginPath();
    ctx.arc(sx, sy, 122, 0, Math.PI * 2);
    ctx.fillStyle = "#B8322D";
    ctx.fill();

    // Recessed stamp well
    ctx.beginPath();
    ctx.arc(sx, sy, 104, 0, Math.PI * 2);
    ctx.fillStyle = "#98231F";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#7D1B18";
    ctx.stroke();

    // Subtle specular arc on wax rim
    ctx.beginPath();
    ctx.arc(sx, sy, 134, Math.PI * 1.12, Math.PI * 1.62);
    ctx.strokeStyle = "rgba(255, 224, 214, 0.25)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.stroke();

    // Embossed bow-tie emblem inside wax seal
    drawBowTieCanvas(ctx, sx - 56, sy - 33, 112, 66, "#691412", 5.5);
    drawBowTieCanvas(ctx, sx - 58, sy - 35, 112, 66, "#D6605A", 3);
    ctx.restore();

    return passNo;
  }

  function initSiliconPass() {
    const canvas = document.getElementById("siliconPassCanvas");
    if (!canvas) return;

    const handleInput = document.getElementById("passHandleInput");
    const roleSelect = document.getElementById("passRoleSelect");
    const dateInput = document.getElementById("passDateInput");
    const rolePills = document.querySelectorAll(".role-pill");
    const form = document.getElementById("siliconPassForm");
    const surpriseBtn = document.getElementById("surprisePassBtn");
    const resetBtn = document.getElementById("resetPassBtn");
    const downloadBtn = document.getElementById("downloadPassBtn");
    const copyImgBtn = document.getElementById("copyPassImgBtn");
    const statusNote = document.getElementById("passStatusNote");

    let state = loadState();
    let styleSeed = (state.siliconPass && state.siliconPass.styleSeed) || 0;

    // Load saved pass or defaults
    if (state.siliconPass) {
      handleInput.value = state.siliconPass.handle || "@Riyad_X1";
      roleSelect.value = state.siliconPass.role || "Creator";
      dateInput.value = state.siliconPass.joined || getTodayKey();
    } else {
      handleInput.value = "@Riyad_X1";
      roleSelect.value = "Creator";
      dateInput.value = getTodayKey();
    }

    function syncRolePills() {
      rolePills.forEach((pill) => {
        pill.classList.toggle("active", pill.getAttribute("data-role") === roleSelect.value);
      });
    }

    function getCurrentData() {
      const raw = handleInput.value.trim() || "@Riyad_X1";
      const handle = raw.startsWith("@") ? raw : "@" + raw;
      const role = roleSelect.value || "Creator";
      const joined = dateInput.value || getTodayKey();
      const passMeta = computePassNumber(handle, role, styleSeed);
      return { handle, role, joined, passNo: passMeta.full, styleSeed };
    }

    function renderAndSave(shouldSave) {
      syncRolePills();
      const data = getCurrentData();
      drawSiliconPassCanvas(canvas, data);
      if (shouldSave) {
        state.siliconPass = data;
        saveState(state);
      }
    }

    rolePills.forEach((pill) => {
      pill.addEventListener("click", () => {
        roleSelect.value = pill.getAttribute("data-role");
        renderAndSave(true);
      });
    });

    handleInput.addEventListener("input", () => renderAndSave(true));
    roleSelect.addEventListener("change", () => renderAndSave(true));
    dateInput.addEventListener("change", () => renderAndSave(true));

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      renderAndSave(true);
      if (statusNote) {
        statusNote.textContent = "Pass updated & saved to My Notebook!";
      }
    });

    surpriseBtn.addEventListener("click", () => {
      const roles = ["Miner", "Builder", "Creator", "Community"];
      styleSeed = (styleSeed + 1) % 97;
      roleSelect.value = roles[(roles.indexOf(roleSelect.value) + 1) % roles.length];
      renderAndSave(true);
      if (statusNote) statusNote.textContent = "Fresh serial & seal impression stamped!";
    });

    resetBtn.addEventListener("click", () => {
      handleInput.value = "@Riyad_X1";
      roleSelect.value = "Creator";
      dateInput.value = getTodayKey();
      styleSeed = 0;
      renderAndSave(true);
      if (statusNote) statusNote.textContent = "Reset to default pass.";
    });

    downloadBtn.addEventListener("click", () => {
      const data = getCurrentData();
      state.siliconPass = data;
      saveState(state);
      const safeName = data.handle.replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase() || "member";
      const link = document.createElement("a");
      link.download = `silicon-pass-${safeName}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      if (statusNote) statusNote.textContent = `Downloaded silicon-pass-${safeName}.png!`;
    });

    copyImgBtn.addEventListener("click", () => {
      if (!navigator.clipboard || !window.ClipboardItem) {
        if (statusNote) statusNote.textContent = "Image copy isn't supported in this browser — use Download PNG!";
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob) return;
        navigator.clipboard
          .write([new ClipboardItem({ "image/png": blob })])
          .then(() => {
            if (statusNote) statusNote.textContent = "Card image copied to clipboard!";
          })
          .catch(() => {
            if (statusNote) statusNote.textContent = "Couldn't copy image — use Download PNG instead.";
          });
      }, "image/png");
    });

    // Wait for Google Fonts so Cormorant Garamond renders cleanly on canvas
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => renderAndSave(false));
    }
    renderAndSave(false);
  }

  /* ------------------------------------------------------------------------
     Page 5: My Notebook (Personal Progress from localStorage)
     ------------------------------------------------------------------------ */
  function initNotebook() {
    const badgesGrid = document.getElementById("notebookBadgesGrid");
    if (!badgesGrid) return;

    const state = loadState();
    const solvedCount = state.solvedPuzzles.length;
    const streaks = computeStreaks(state.daily.solvedDates);
    const hasPass = Boolean(state.siliconPass);

    const badges = [
      { id: "spark", icon: "💡", title: "First Spark", desc: "Solve your first NAND puzzle", unlocked: solvedCount >= 1 },
      { id: "builder", icon: "🔧", title: "Gate Builder", desc: "Solve 4 logic puzzles", unlocked: solvedCount >= 4 },
      { id: "master", icon: "👑", title: "NAND Master", desc: "Complete all 8 puzzles", unlocked: solvedCount >= 8 },
      { id: "daily", icon: "🔥", title: "Daily Streaker", desc: "Solve a Daily Puzzle", unlocked: streaks.total >= 1 },
      { id: "pass", icon: "🪪", title: "Pass Holder", desc: "Stamp your Silicon Pass", unlocked: hasPass }
    ];

    const unlockedCount = badges.filter((b) => b.unlocked).length;

    document.getElementById("nbPuzzlesStat").textContent = `${solvedCount} / 8`;
    document.getElementById("nbStreakStat").textContent = `${streaks.current} ${streaks.current === 1 ? "day" : "days"}`;
    document.getElementById("nbBadgesStat").textContent = `${unlockedCount} / ${badges.length}`;

    badgesGrid.innerHTML = badges
      .map(
        (b) => `
          <div class="badge-card ${b.unlocked ? "unlocked" : ""}">
            <div class="badge-icon">${b.icon}</div>
            <div class="badge-title">${b.title}</div>
            <div class="badge-desc">${b.desc}</div>
          </div>
        `
      )
      .join("");

    const listEl = document.getElementById("nbPuzzleChecklist");
    listEl.innerHTML = PUZZLES.map((p) => {
      const done = state.solvedPuzzles.includes(p.id);
      return `
        <li>
          <a href="puzzles.html?p=${p.id}" class="${done ? "solved" : ""}">
            <span>#${p.id} · ${p.title}</span>
            <span>${done ? "✓ Solved" : "Play →"}</span>
          </a>
        </li>
      `;
    }).join("");

    const passWrap = document.getElementById("nbPassPreviewWrap");
    if (hasPass) {
      passWrap.innerHTML = `
        <div class="canvas-frame" style="margin-bottom:14px;">
          <canvas id="nbMiniPassCanvas" width="1720" height="1080"></canvas>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;">
          <a href="silicon-pass.html" class="btn btn-sm">Edit Pass</a>
          <button type="button" class="btn btn-primary btn-sm" id="nbDownloadPassBtn">Download PNG</button>
        </div>
      `;
      const miniCanvas = document.getElementById("nbMiniPassCanvas");
      const drawMini = () => drawSiliconPassCanvas(miniCanvas, state.siliconPass);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(drawMini);
      }
      drawMini();

      document.getElementById("nbDownloadPassBtn").addEventListener("click", () => {
        const safe = (state.siliconPass.handle || "member").replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
        const a = document.createElement("a");
        a.download = `silicon-pass-${safe}.png`;
        a.href = miniCanvas.toDataURL("image/png");
        a.click();
      });
    }

    const resetAllBtn = document.getElementById("resetNotebookBtn");
    if (resetAllBtn) {
      resetAllBtn.addEventListener("click", () => {
        if (window.confirm("Reset your local notebook progress, daily streak, and saved pass in this browser?")) {
          localStorage.removeItem(STORAGE_KEY);
          window.location.reload();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Clipboard Helper
     ------------------------------------------------------------------------ */
  function copyTextWithFeedback(text, button, doneLabel) {
    const orig = button.textContent;
    const finish = () => {
      button.textContent = doneLabel;
      setTimeout(() => {
        button.textContent = orig;
      }, 2200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(finish).catch(() => fallbackCopy(text, finish));
    } else {
      fallbackCopy(text, finish);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (_) {}
    document.body.removeChild(ta);
    cb();
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    const page = document.body.getAttribute("data-page");
    if (page === "home") initHome();
    if (page === "puzzles") initPuzzles();
    if (page === "daily") initDaily();
    if (page === "silicon-pass") initSiliconPass();
    if (page === "notebook") initNotebook();
  });
})();
