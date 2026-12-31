/* ==========================================================================
   THE JAR OF 100 REASONS I LOVE YOU ♡
   Interactive scenes, particle atmosphere, audio fade & state management
   ========================================================================== */

(function () {
  "use strict";

  const CONFIG = window.GIFT_CONFIG || {};
  const REASONS = Array.isArray(window.LOVE_REASONS) ? window.LOVE_REASONS.filter(Boolean) : [];
  const TOTAL = REASONS.length;

  const STORAGE_KEY = "guddy_jar_progress_v1";
  const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Safe DOM references ---------- */
  const el = {
    body: document.body,
    canvas: document.getElementById("particle-canvas"),
    musicToggle: document.getElementById("music-toggle"),
    audio: document.getElementById("bg-music"),

    // Opening
    openingScene: document.getElementById("opening-scene"),
    envelopeStage: document.getElementById("envelope-stage"),
    openingCopy: document.getElementById("opening-copy"),
    openingHeadline: document.getElementById("opening-headline"),
    openingSubtext: document.getElementById("opening-subtext"),
    openGiftBtn: document.getElementById("open-gift-btn"),

    // Jar scene
    jarScene: document.getElementById("jar-scene"),
    jarTitle: document.getElementById("jar-title"),
    jarSubtitle: document.getElementById("jar-subtitle"),
    glassJarBtn: document.getElementById("glass-jar-btn"),
    jarAssembly: document.getElementById("jar-assembly"),
    jarNotesPile: document.getElementById("jar-notes-pile"),
    risingNote: document.getElementById("rising-note"),
    jarHint: document.getElementById("jar-hint"),
    progressLabel: document.getElementById("progress-label"),
    openKeepsakeBtn: document.getElementById("open-keepsake-btn"),
    jarLetterBtn: document.getElementById("jar-letter-btn"),
    replayFinalBtn: document.getElementById("replay-final-btn"),

    // Note overlay
    noteOverlay: document.getElementById("note-overlay"),
    noteScrim: document.getElementById("note-scrim"),
    noteCard: document.getElementById("note-card"),
    noteNumber: document.getElementById("note-number"),
    noteMessage: document.getElementById("note-message"),
    noteWhisper: document.getElementById("note-whisper"),
    noteProgressFill: document.getElementById("note-progress-fill"),
    notePrevBtn: document.getElementById("note-prev-btn"),
    noteNextMiniBtn: document.getElementById("note-next-mini-btn"),
    anotherReasonBtn: document.getElementById("another-reason-btn"),
    anotherReasonLabel: document.getElementById("another-reason-label"),
    putBackBtn: document.getElementById("put-back-btn"),
    noteLetterBtn: document.getElementById("note-letter-btn"),

    // Letter overlay
    letterOverlay: document.getElementById("letter-overlay"),
    letterScrim: document.getElementById("letter-scrim"),
    letterCloseBtn: document.getElementById("letter-close-btn"),
    letterBackBtn: document.getElementById("letter-back-btn"),
    letterEyebrow: document.getElementById("letter-eyebrow"),
    letterHeading: document.getElementById("letter-heading"),
    letterBody: document.getElementById("letter-body"),
    letterClosing: document.getElementById("letter-closing"),
    letterSignature: document.getElementById("letter-signature"),

    // Keepsake overlay
    keepsakeOverlay: document.getElementById("keepsake-overlay"),
    keepsakeScrim: document.getElementById("keepsake-scrim"),
    keepsakeCloseBtn: document.getElementById("keepsake-close-btn"),
    keepsakeGrid: document.getElementById("keepsake-grid"),
    keepsakeMeta: document.getElementById("keepsake-meta"),
    keepsakeLetterBtn: document.getElementById("keepsake-letter-btn"),
    keepsakeResetBtn: document.getElementById("keepsake-reset-btn"),

    // Final scene
    finalScene: document.getElementById("final-scene"),
    finalEyebrow: document.getElementById("final-eyebrow"),
    finalMessage: document.getElementById("final-message"),
    finalBackBtn: document.getElementById("final-back-btn"),
    finalBackLabel: document.getElementById("final-back-label"),
    finalLetterBtn: document.getElementById("final-letter-btn")
  };

  /* ---------- App State ---------- */
  const state = {
    scene: "opening",       // "opening" | "jar" | "final"
    isTransitioning: false,
    isBusyDrawing: false,
    currentIndex: 0,        // 0-based index of currently displayed note
    opened: new Set(),      // Set of 0-based indices opened
    musicAvailable: false,
    musicPlaying: false,
    musicMutedPref: false,
    hasUserInteracted: false,
    particleMode: "ambient", // "ambient" | "final"
    resetArmed: false
  };

  /* ---------- Helpers ---------- */
  function formatNumber(index) {
    const num = index + 1;
    return num < 10 ? "0" + num : String(num);
  }

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.opened)) {
        parsed.opened.forEach((n) => {
          if (Number.isInteger(n) && n >= 0 && n < TOTAL) state.opened.add(n);
        });
      }
      if (Number.isInteger(parsed.lastIndex) && parsed.lastIndex >= 0 && parsed.lastIndex < TOTAL) {
        state.currentIndex = parsed.lastIndex;
      }
      if (typeof parsed.muted === "boolean") {
        state.musicMutedPref = parsed.muted;
      }
    } catch (_err) {
      // Ignore storage errors (private browsing, etc.)
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          opened: Array.from(state.opened),
          lastIndex: state.currentIndex,
          muted: state.musicMutedPref
        })
      );
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function updateBodyModalLock() {
    const anyOpen =
      el.noteOverlay.classList.contains("is-open") ||
      el.letterOverlay.classList.contains("is-open") ||
      el.keepsakeOverlay.classList.contains("is-open");
    document.documentElement.classList.toggle("modal-open", anyOpen);
    el.body.classList.toggle("modal-open", anyOpen);
  }

  function keepHeartPaired(text) {
    return typeof text === "string" ? text.replace(/\s+♡/g, "\u00A0♡") : text;
  }

  function getNextReasonIndex() {
    // Prefer sequential discovery starting from 0 -> 99
    for (let i = 0; i < TOTAL; i++) {
      if (!state.opened.has(i)) return i;
    }
    // If all 100 are already opened, pick the next one in order
    return (state.currentIndex + 1) % TOTAL;
  }

  /* ---------- Hydrate Copy from reasons.js ---------- */
  function hydrateContent() {
    if (CONFIG.title) {
      document.title = CONFIG.title;
      el.jarTitle.textContent = keepHeartPaired(CONFIG.title);
    }
    if (CONFIG.subtitle) el.jarSubtitle.textContent = keepHeartPaired(CONFIG.subtitle);
    if (CONFIG.openingHeadline) el.openingHeadline.textContent = keepHeartPaired(CONFIG.openingHeadline);
    if (CONFIG.openingSubtext) el.openingSubtext.textContent = keepHeartPaired(CONFIG.openingSubtext);
    if (CONFIG.openingButton) {
      const lbl = el.openGiftBtn.querySelector(".btn-label");
      if (lbl) lbl.textContent = keepHeartPaired(CONFIG.openingButton);
    }
    if (CONFIG.finalEyebrow) el.finalEyebrow.textContent = keepHeartPaired(CONFIG.finalEyebrow);
    if (CONFIG.finalMessage) el.finalMessage.textContent = keepHeartPaired(CONFIG.finalMessage);
    if (CONFIG.finalButton) el.finalBackLabel.textContent = keepHeartPaired(CONFIG.finalButton);

    // Special letter
    const letter = CONFIG.letter;
    if (letter) {
      if (letter.eyebrow) el.letterEyebrow.textContent = letter.eyebrow;
      if (letter.greeting) el.letterHeading.textContent = keepHeartPaired(letter.greeting);
      if (letter.closing) el.letterClosing.textContent = keepHeartPaired(letter.closing);
      if (letter.signature) el.letterSignature.textContent = keepHeartPaired(letter.signature);
      if (Array.isArray(letter.paragraphs)) {
        el.letterBody.innerHTML = "";
        letter.paragraphs.forEach((text) => {
          const p = document.createElement("p");
          p.textContent = keepHeartPaired(text);
          el.letterBody.appendChild(p);
        });
      }
    }
  }

  /* ---------- Populate Folded Paper Notes Inside Glass Jar ---------- */
  function buildJarNotes() {
    const notesLayout = [
      // Bottom layer (nestled softly on jar floor)
      { x: 18, y: 188, w: 40, h: 24, r: -18, tone: "cream" },
      { x: 54, y: 196, w: 44, h: 23, r: 9, tone: "blush" },
      { x: 96, y: 194, w: 42, h: 25, r: -12, tone: "champagne" },
      { x: 136, y: 192, w: 42, h: 24, r: 16, tone: "cream" },
      { x: 162, y: 180, w: 34, h: 22, r: -26, tone: "rose" },

      // Lower-mid layer
      { x: 14, y: 162, w: 38, h: 24, r: 22, tone: "champagne" },
      { x: 46, y: 170, w: 42, h: 25, r: -14, tone: "rose" },
      { x: 84, y: 168, w: 46, h: 24, r: 6, tone: "cream" },
      { x: 126, y: 168, w: 42, h: 23, r: -19, tone: "blush" },
      { x: 158, y: 156, w: 36, h: 24, r: 24, tone: "cream" },

      // Middle layer
      { x: 20, y: 138, w: 40, h: 23, r: -10, tone: "blush" },
      { x: 56, y: 144, w: 42, h: 25, r: 18, tone: "cream" },
      { x: 96, y: 142, w: 40, h: 24, r: -8, tone: "rose" },
      { x: 132, y: 140, w: 40, h: 24, r: 12, tone: "champagne" },
      { x: 158, y: 130, w: 34, h: 22, r: -22, tone: "blush" },

      // Upper-mid layer
      { x: 26, y: 114, w: 38, h: 22, r: 15, tone: "cream" },
      { x: 64, y: 118, w: 40, h: 23, r: -16, tone: "champagne" },
      { x: 102, y: 116, w: 42, h: 22, r: 11, tone: "blush" },
      { x: 140, y: 112, w: 38, h: 22, r: -14, tone: "cream" },

      // Gentle top crest notes
      { x: 46, y: 92, w: 36, h: 21, r: -20, tone: "rose" },
      { x: 84, y: 90, w: 38, h: 22, r: 14, tone: "cream" },
      { x: 122, y: 94, w: 36, h: 21, r: -10, tone: "champagne" },

      // Tiny tucked filler accents
      { x: 34, y: 150, w: 32, h: 19, r: 32, tone: "champagne" },
      { x: 74, y: 182, w: 36, h: 20, r: 22, tone: "blush" },
      { x: 116, y: 154, w: 34, h: 20, r: -28, tone: "cream" },
      { x: 66, y: 132, w: 34, h: 19, r: -6, tone: "blush" }
    ];

    el.jarNotesPile.innerHTML = "";
    notesLayout.forEach((n, idx) => {
      const piece = document.createElement("span");
      piece.className = "folded-note tone-" + n.tone;
      piece.style.left = n.x + "px";
      piece.style.top = n.y + "px";
      piece.style.width = n.w + "px";
      piece.style.height = n.h + "px";
      piece.style.setProperty("--rot", n.r + "deg");
      piece.style.setProperty("--dur", (4.8 + (idx % 5) * 0.7).toFixed(1) + "s");
      piece.style.setProperty("--delay", (-0.6 * (idx % 6)).toFixed(1) + "s");
      piece.style.transform = "rotate(" + n.r + "deg)";
      el.jarNotesPile.appendChild(piece);
    });
  }

  /* ---------- UI Progress & Keepsake Grid ---------- */
  function updateProgressUI() {
    const count = state.opened.size;
    el.progressLabel.textContent = count + " of " + TOTAL + " opened";

    if (count === 0) {
      el.jarHint.textContent = "Tap the jar to pull out a little reason";
    } else if (count < TOTAL) {
      el.jarHint.textContent = "Tap the jar for another little reason";
    } else {
      el.jarHint.textContent = "Every note has been read — tap anytime to revisit ♡";
    }

    el.replayFinalBtn.hidden = count < TOTAL;
  }

  function renderKeepsakeGrid() {
    el.keepsakeGrid.innerHTML = "";
    const count = state.opened.size;
    el.keepsakeMeta.textContent =
      count === TOTAL
        ? "All 100 folded notes discovered. Tap any number to re-read it anytime ♡"
        : "You have opened " + count + " of " + TOTAL + " notes. Tap any number to read or revisit it.";

    for (let i = 0; i < TOTAL; i++) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "keepsake-tile";
      tile.setAttribute("role", "listitem");
      tile.setAttribute("aria-label", "Reason number " + (i + 1));
      tile.textContent = formatNumber(i);

      if (state.opened.has(i)) tile.classList.add("is-opened");
      if (i === state.currentIndex && state.opened.has(i)) tile.classList.add("is-current");

      tile.addEventListener("click", () => {
        closeOverlay(el.keepsakeOverlay);
        revealReason(i, { fromJar: true });
      });

      el.keepsakeGrid.appendChild(tile);
    }
  }

  /* ---------- Scene Transitions ---------- */
  function switchScene(targetName) {
    state.scene = targetName;
    state.particleMode = targetName === "final" ? "final" : "ambient";

    const map = {
      opening: el.openingScene,
      jar: el.jarScene,
      final: el.finalScene
    };

    Object.entries(map).forEach(([key, node]) => {
      const active = key === targetName;
      node.classList.toggle("is-active", active);
      node.setAttribute("aria-hidden", active ? "false" : "true");
    });

    el.body.className = "scene-" + targetName;
    window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? "auto" : "smooth" });
  }

  function openOverlay(overlay) {
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    updateBodyModalLock();
  }

  function closeOverlay(overlay) {
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    updateBodyModalLock();
  }

  /* ---------- Envelope Opening Sequence ---------- */
  function handleOpenGift() {
    if (state.isTransitioning) return;
    state.isTransitioning = true;
    state.hasUserInteracted = true;

    // Begin soft background music gently only after first user tap
    if (state.musicAvailable && !state.musicMutedPref) {
      playMusicWithFade();
    }

    // Trigger golden sparkle burst outward from the envelope center
    const rect = el.envelopeStage.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 34, "gold");

    el.envelopeStage.classList.add("is-opening");
    el.openingCopy.classList.add("is-fading");

    const waitMs = REDUCED_MOTION ? 220 : 1280;
    window.setTimeout(() => {
      switchScene("jar");
      state.isTransitioning = false;
      // Soft welcome sparkle drift around jar
      const jRect = el.jarAssembly.getBoundingClientRect();
      spawnBurst(jRect.left + jRect.width / 2, jRect.top + jRect.height * 0.45, 16, "blush");
    }, waitMs);
  }

  /* ---------- Jar Tap & Love Note Reveal ---------- */
  function populateNoteContent(index) {
    state.currentIndex = index;
    state.opened.add(index);
    saveProgress();
    updateProgressUI();

    el.noteNumber.textContent = "REASON NO. " + formatNumber(index) + "\u00A0♡";
    el.noteMessage.textContent = keepHeartPaired(REASONS[index] || "");
    el.noteMessage.classList.remove("is-text-reveal");
    // Trigger gentle fade-in animation
    void el.noteMessage.offsetWidth;
    el.noteMessage.classList.add("is-text-reveal");

    const pct = Math.min(100, Math.round(((index + 1) / TOTAL) * 100));
    el.noteProgressFill.style.width = pct + "%";

    el.notePrevBtn.disabled = index <= 0;
    el.noteNextMiniBtn.disabled = index >= TOTAL - 1;

    const isLastReason = index === TOTAL - 1;
    el.noteWhisper.hidden = !isLastReason;
    el.anotherReasonLabel.textContent = isLastReason
      ? "One Last Truth ♡"
      : "Another Little Reason ♡";
  }

  function revealReason(index, options) {
    const opts = options || {};
    if (state.isBusyDrawing || TOTAL === 0) return;

    const safeIndex = Math.max(0, Math.min(TOTAL - 1, index));

    if (opts.fromJar) {
      state.isBusyDrawing = true;

      // Subtle elastic jar bounce
      el.jarAssembly.classList.remove("is-bouncing");
      void el.jarAssembly.offsetWidth;
      el.jarAssembly.classList.add("is-bouncing");

      // Lift hinged champagne-gold lid smoothly
      el.jarAssembly.classList.add("is-open");

      // Soft sparkle release from jar mouth
      const jarRect = el.jarAssembly.getBoundingClientRect();
      spawnBurst(jarRect.left + jarRect.width / 2, jarRect.top + 44, 18, "gold");

      // Lift folded note out of the jar
      el.risingNote.classList.remove("is-rising");
      void el.risingNote.offsetWidth;
      el.risingNote.classList.add("is-rising");

      const delayMs = REDUCED_MOTION ? 120 : 620;
      window.setTimeout(() => {
        populateNoteContent(safeIndex);
        el.noteCard.classList.remove("is-dissolving", "is-unfolding");
        void el.noteCard.offsetWidth;
        el.noteCard.classList.add("is-unfolding");
        openOverlay(el.noteOverlay);
        el.noteCard.scrollTop = 0;

        window.setTimeout(() => {
          el.risingNote.classList.remove("is-rising");
          state.isBusyDrawing = false;
        }, 380);
      }, delayMs);
    } else {
      // Smoothly swap while note dialog is open
      state.isBusyDrawing = true;
      const cardRect = el.noteCard.getBoundingClientRect();
      spawnBurst(cardRect.left + cardRect.width / 2, cardRect.top + cardRect.height * 0.44, 16, "gold");

      el.noteCard.classList.add("is-dissolving");
      window.setTimeout(() => {
        populateNoteContent(safeIndex);
        el.noteCard.classList.remove("is-dissolving", "is-unfolding");
        void el.noteCard.offsetWidth;
        el.noteCard.classList.add("is-unfolding");
        el.noteCard.scrollTop = 0;
        window.setTimeout(() => {
          state.isBusyDrawing = false;
        }, 280);
      }, REDUCED_MOTION ? 90 : 320);
    }
  }

  function handlePutNoteBack() {
    el.noteCard.classList.add("is-dissolving");
    window.setTimeout(() => {
      closeOverlay(el.noteOverlay);
      el.noteCard.classList.remove("is-dissolving", "is-unfolding");
      el.jarAssembly.classList.remove("is-open");
      el.glassJarBtn.focus({ preventScroll: true });
    }, REDUCED_MOTION ? 80 : 280);
  }

  function handleAnotherReason() {
    if (state.currentIndex === TOTAL - 1) {
      // Transition gracefully to the heartfelt Final Scene
      el.noteCard.classList.add("is-dissolving");
      window.setTimeout(() => {
        closeOverlay(el.noteOverlay);
        el.noteCard.classList.remove("is-dissolving", "is-unfolding");
        el.jarAssembly.classList.remove("is-open");
        showFinalScene();
      }, REDUCED_MOTION ? 80 : 320);
      return;
    }

    const nextIdx = state.currentIndex + 1;
    revealReason(nextIdx, { fromJar: false });
  }

  function showFinalScene() {
    switchScene("final");
    // Celebratory upward sparkle bloom
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.45;
    spawnBurst(cx, cy, 42, "celebrate");
  }

  /* ---------- Optional Background Music (song.mp3) ---------- */
  let fadeFrame = null;

  function cancelFade() {
    if (fadeFrame !== null) {
      window.cancelAnimationFrame(fadeFrame);
      fadeFrame = null;
    }
  }

  function fadeVolume(target, durationMs, onDone) {
    cancelFade();
    const startVol = el.audio.volume;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      el.audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
      if (t < 1) {
        fadeFrame = window.requestAnimationFrame(step);
      } else {
        fadeFrame = null;
        if (typeof onDone === "function") onDone();
      }
    }
    fadeFrame = window.requestAnimationFrame(step);
  }

  function updateMusicButton() {
    el.musicToggle.classList.toggle("is-playing", state.musicPlaying);
    el.musicToggle.setAttribute("aria-pressed", state.musicPlaying ? "true" : "false");
    el.musicToggle.setAttribute(
      "aria-label",
      state.musicPlaying ? "Pause background music" : "Play background music"
    );
  }

  function playMusicWithFade() {
    if (!state.musicAvailable) return;
    try {
      el.audio.volume = 0;
      const playPromise = el.audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            state.musicPlaying = true;
            state.musicMutedPref = false;
            saveProgress();
            updateMusicButton();
            fadeVolume(0.52, 1600);
          })
          .catch(() => {
            state.musicPlaying = false;
            updateMusicButton();
          });
      }
    } catch (_err) {
      state.musicPlaying = false;
      updateMusicButton();
    }
  }

  function pauseMusicWithFade() {
    if (!state.musicPlaying) return;
    state.musicMutedPref = true;
    saveProgress();
    fadeVolume(0, 600, () => {
      el.audio.pause();
      state.musicPlaying = false;
      updateMusicButton();
    });
  }

  function initOptionalMusic() {
    const src = CONFIG.musicSrc || "song.mp3";

    // Only show toggle if song.mp3 actually exists (HEAD check avoids broken audio UI & console noise)
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      fetch(src, { method: "HEAD" })
        .then((res) => {
          const ct = (res.headers.get("content-type") || "").toLowerCase();
          const looksLikeAudio =
            res.ok && (ct.startsWith("audio/") || ct.includes("octet-stream") || ct === "");
          if (looksLikeAudio) {
            attachAudioSource(src);
          }
        })
        .catch(() => {
          // Silently skip — song.mp3 is completely optional
        });
    } else {
      // Fallback for opening index.html directly via file://
      attachAudioSource(src);
    }
  }

  function attachAudioSource(src) {
    el.audio.src = src;

    el.audio.addEventListener("canplay", () => {
      state.musicAvailable = true;
      el.musicToggle.hidden = false;
      updateMusicButton();
    }, { once: true });

    el.audio.addEventListener("error", () => {
      state.musicAvailable = false;
      state.musicPlaying = false;
      el.musicToggle.hidden = true;
    }, { once: true });
  }

  /* ---------- Canvas Atmosphere: Golden Sparkles & Floating Petals ---------- */
  const ctx = el.canvas ? el.canvas.getContext("2d") : null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let sparkles = [];
  let petals = [];
  let bursts = [];
  let animId = null;

  function resizeCanvas() {
    if (!ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    el.canvas.width = Math.floor(width * dpr);
    el.canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function seedAtmosphere() {
    const mobile = width < 640;
    const sparkleCount = mobile ? 26 : 42;
    const petalCount = mobile ? 10 : 16;

    sparkles = Array.from({ length: sparkleCount }, () => ({
      x: rand(0, width),
      y: rand(0, height),
      r: rand(1.1, 2.8),
      vx: rand(-0.08, 0.08),
      vy: rand(-0.24, -0.06),
      phase: rand(0, Math.PI * 2),
      speed: rand(0.015, 0.036),
      alpha: rand(0.28, 0.85)
    }));

    petals = Array.from({ length: petalCount }, () => ({
      x: rand(0, width),
      y: rand(-height * 0.2, height),
      rx: rand(4.5, 8.5),
      ry: rand(2.6, 4.8),
      vx: rand(0.14, 0.42),
      vy: rand(0.24, 0.54),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-0.014, 0.014),
      swayPhase: rand(0, Math.PI * 2),
      color: Math.random() > 0.35
        ? "rgba(244, 198, 212, 0.52)"
        : "rgba(255, 240, 224, 0.58)"
    }));
  }

  function spawnBurst(x, y, count, palette) {
    if (!ctx || REDUCED_MOTION) return;
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = palette === "celebrate" ? rand(1.2, 4.6) : rand(0.9, 3.6);
      const isGold =
        palette === "gold" ? Math.random() > 0.22 :
        palette === "blush" ? Math.random() > 0.55 :
        Math.random() > 0.36;

      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (palette === "celebrate" ? rand(1.0, 2.4) : 0.7),
        r: rand(1.8, 4.2),
        life: 1,
        decay: rand(0.011, 0.024),
        isGold
      });
    }
  }

  function drawPetal(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, -p.ry);
    ctx.bezierCurveTo(p.rx * 1.15, -p.ry * 0.9, p.rx, p.ry, 0, p.ry);
    ctx.bezierCurveTo(-p.rx, p.ry, -p.rx * 1.15, -p.ry * 0.9, 0, -p.ry);
    ctx.fill();
    ctx.restore();
  }

  function drawSparkle(s, glowAlpha) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = "rgba(240, 212, 152, " + glowAlpha.toFixed(3) + ")";
    ctx.shadowColor = "rgba(255, 232, 168, 0.95)";
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(0, 0, s.r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle 4-point glint on larger sparkles
    if (s.r > 2.05) {
      ctx.strokeStyle = "rgba(255, 249, 230, " + (glowAlpha * 0.85).toFixed(3) + ")";
      ctx.lineWidth = 0.8;
      const len = s.r * 2.3;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(len, 0);
      ctx.moveTo(0, -len);
      ctx.lineTo(0, len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderFrame() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    const isFinal = state.particleMode === "final";

    // Ambient golden sparkles
    for (let i = 0; i < sparkles.length; i++) {
      const s = sparkles[i];
      if (!REDUCED_MOTION) {
        s.phase += s.speed;
        s.x += s.vx + Math.sin(s.phase * 0.5) * 0.08;
        s.y += isFinal ? s.vy * 2.15 : s.vy;
        if (s.y < -12) {
          s.y = height + 12;
          s.x = rand(0, width);
        }
        if (s.x < -12) s.x = width + 12;
        if (s.x > width + 12) s.x = -12;
      }
      const twinkle = 0.45 + 0.55 * Math.sin(s.phase);
      const alpha = s.alpha * twinkle * (isFinal ? 1.15 : 0.9);
      drawSparkle(s, Math.min(1, alpha));
    }

    // Soft floating petals
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      if (!REDUCED_MOTION) {
        p.swayPhase += 0.012;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.35;
        p.y += isFinal ? p.vy * 1.18 : p.vy;
        p.rot += p.vrot;
        if (p.y > height + 18) {
          p.y = -18;
          p.x = rand(-20, width);
        }
        if (p.x > width + 22) p.x = -22;
      }
      drawPetal(p);
    }

    // Outward celebration / dissolve bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.97;
      b.vy *= 0.97;
      b.vy += 0.02;
      b.life -= b.decay;

      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.fillStyle = b.isGold ? "#F3D99F" : "#F2BACB";
      ctx.shadowColor = b.isGold ? "rgba(255, 234, 175, 0.9)" : "rgba(248, 200, 218, 0.85)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (0.4 + 0.6 * b.life), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!REDUCED_MOTION) {
      animId = window.requestAnimationFrame(renderFrame);
    }
  }

  function startParticles() {
    if (!ctx) return;
    resizeCanvas();
    seedAtmosphere();
    if (animId !== null) window.cancelAnimationFrame(animId);
    renderFrame();
  }

  /* ---------- Gentle Pointer Parallax for Depth (Desktop) ---------- */
  function initParallax() {
    if (REDUCED_MOTION) return;
    const backdrop = document.querySelector(".ambient-backdrop");
    if (!backdrop) return;

    let rafPending = false;
    let targetX = 0;
    let targetY = 0;

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      targetX = (e.clientX / window.innerWidth - 0.5) * -14;
      targetY = (e.clientY / window.innerHeight - 0.5) * -14;
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        backdrop.style.transform =
          "translate3d(" + targetX.toFixed(1) + "px, " + targetY.toFixed(1) + "px, 0) scale(1.04)";
        rafPending = false;
      });
    }, { passive: true });
  }

  /* ---------- Wire Event Listeners ---------- */
  function bindEvents() {
    // Opening button
    el.openGiftBtn.addEventListener("click", handleOpenGift);

    // Music toggle
    el.musicToggle.addEventListener("click", () => {
      state.hasUserInteracted = true;
      if (state.musicPlaying) {
        pauseMusicWithFade();
      } else {
        playMusicWithFade();
      }
    });

    // Main glass jar tap
    el.glassJarBtn.addEventListener("click", () => {
      const nextIdx = getNextReasonIndex();
      revealReason(nextIdx, { fromJar: true });
    });

    // Note overlay controls
    el.anotherReasonBtn.addEventListener("click", handleAnotherReason);
    el.putBackBtn.addEventListener("click", handlePutNoteBack);
    el.noteScrim.addEventListener("click", handlePutNoteBack);

    el.notePrevBtn.addEventListener("click", () => {
      if (state.currentIndex > 0) {
        revealReason(state.currentIndex - 1, { fromJar: false });
      }
    });

    el.noteNextMiniBtn.addEventListener("click", () => {
      if (state.currentIndex < TOTAL - 1) {
        revealReason(state.currentIndex + 1, { fromJar: false });
      }
    });

    // Open special letter from any scene
    const openLetter = () => {
      closeOverlay(el.noteOverlay);
      closeOverlay(el.keepsakeOverlay);
      el.jarAssembly.classList.remove("is-open");
      openOverlay(el.letterOverlay);
      el.letterOverlay.scrollTop = 0;
    };

    el.jarLetterBtn.addEventListener("click", openLetter);
    el.noteLetterBtn.addEventListener("click", openLetter);
    el.keepsakeLetterBtn.addEventListener("click", openLetter);
    el.finalLetterBtn.addEventListener("click", openLetter);

    const closeLetter = () => {
      closeOverlay(el.letterOverlay);
    };
    el.letterCloseBtn.addEventListener("click", closeLetter);
    el.letterBackBtn.addEventListener("click", () => {
      closeLetter();
      if (state.scene !== "jar") switchScene("jar");
    });
    el.letterScrim.addEventListener("click", closeLetter);

    // Keepsake index drawer
    el.openKeepsakeBtn.addEventListener("click", () => {
      state.resetArmed = false;
      el.keepsakeResetBtn.textContent = "Refold & Start Fresh";
      renderKeepsakeGrid();
      openOverlay(el.keepsakeOverlay);
    });
    el.keepsakeCloseBtn.addEventListener("click", () => closeOverlay(el.keepsakeOverlay));
    el.keepsakeScrim.addEventListener("click", () => closeOverlay(el.keepsakeOverlay));

    // Gentle two-tap reset inside keepsake drawer
    el.keepsakeResetBtn.addEventListener("click", () => {
      if (!state.resetArmed) {
        state.resetArmed = true;
        el.keepsakeResetBtn.textContent = "Tap again to confirm";
        return;
      }
      state.opened.clear();
      state.currentIndex = 0;
      state.resetArmed = false;
      el.keepsakeResetBtn.textContent = "Refold & Start Fresh";
      saveProgress();
      updateProgressUI();
      renderKeepsakeGrid();
    });

    // Final scene actions
    el.replayFinalBtn.addEventListener("click", showFinalScene);
    el.finalBackBtn.addEventListener("click", () => {
      switchScene("jar");
      el.jarAssembly.classList.remove("is-open");
    });

    // Keyboard support
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (el.noteOverlay.classList.contains("is-open")) {
          handlePutNoteBack();
        } else if (el.letterOverlay.classList.contains("is-open")) {
          closeOverlay(el.letterOverlay);
        } else if (el.keepsakeOverlay.classList.contains("is-open")) {
          closeOverlay(el.keepsakeOverlay);
        }
      } else if (el.noteOverlay.classList.contains("is-open")) {
        if (e.key === "ArrowRight" && state.currentIndex < TOTAL - 1) {
          revealReason(state.currentIndex + 1, { fromJar: false });
        } else if (e.key === "ArrowLeft" && state.currentIndex > 0) {
          revealReason(state.currentIndex - 1, { fromJar: false });
        }
      }
    });

    // Keep canvas crisp on orientation/resize changes
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeCanvas();
        if (REDUCED_MOTION) renderFrame();
      }, 150);
    }, { passive: true });
  }

  /* ---------- Initialize ---------- */
  function init() {
    hydrateContent();
    loadProgress();
    buildJarNotes();
    updateProgressUI();
    initOptionalMusic();
    startParticles();
    initParallax();
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
