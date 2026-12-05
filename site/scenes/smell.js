/* =========================================================================
 * Sensy — 嗅觉模块 (S262–S300 · 39 entries, 18 scenes)
 * Prefix: sm_ (every scene name & injected CSS selector starts with sm_)
 * ========================================================================= */
(function () {
  'use strict';

  const { scene, map } = Sensy;
  const U = Sensy.util;
  const TAU = U.TAU;

  /* ------------------------------------------------------------------ */
  /* Shared helpers: safe audio, focal layout, breath/inhale, HUD CSS    */
  /* ------------------------------------------------------------------ */
  const clampF = (f) => U.clamp(Number.isFinite(f) ? f : 440, 20, 18000);
  const safeG = (v) => Math.max(0.0001, Number.isFinite(v) ? v : 0.0001);
  const focal = (w, h) => ({ x: w >= 900 ? w * 0.58 : w * 0.5, y: h * 0.45 });

  function makeThrottle(ctx, ms = 65) {
    let last = -999;
    return () => {
      const now = ctx.t * 1000;
      if (now - last < ms) return false;
      last = now;
      return true;
    };
  }

  function injectHudCss(ctx) {
    ctx.css(`
.sm_hud{position:absolute;top:66px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;z-index:8;pointer-events:none;max-width:min(92vw,700px)}
.sm_pill{pointer-events:auto;border:1px solid rgba(255,255,255,.16);background:rgba(12,12,18,.56);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:rgba(244,240,232,.82);border-radius:999px;padding:7px 14px;font-size:12.5px;letter-spacing:.04em;transition:all .2s;cursor:pointer;user-select:none}
.sm_pill:hover{border-color:rgba(255,255,255,.36);color:#fff}
.sm_pill.sm_on{background:rgba(255,255,255,.17);border-color:rgba(255,255,255,.46);color:#fff;box-shadow:0 0 18px rgba(255,255,255,.14)}
.sm_bar{pointer-events:auto;display:flex;align-items:center;gap:10px;padding:7px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.15);background:rgba(12,12,18,.56);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font-size:12px;color:rgba(244,240,232,.86)}
.sm_range{-webkit-appearance:none;appearance:none;width:clamp(120px,24vw,220px);height:4px;border-radius:4px;background:rgba(255,255,255,.22);outline:none;cursor:pointer}
.sm_range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;border-radius:50%;background:#f6efe4;box-shadow:0 0 10px rgba(255,240,210,.6);cursor:pointer}
.sm_val{min-width:54px;text-align:right;font-variant-numeric:tabular-nums;color:#fff;font-weight:600}
    `);
  }

  function mountHud(ctx, html) {
    injectHudCss(ctx);
    ctx.html(`<div class="sm_hud">${html}</div>`);
    const hud = ctx.el.querySelector('.sm_hud');
    if (hud) {
      hud.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    return hud;
  }

  /**
   * Core olfactory inhale/exhale helper:
   * - Press & hold (or hold Space) to breathe in the scent:
   *   particles swirl inward, vignette tightens, filtered breath noise swells,
   *   harmonic bloom sounds, and ctx.caption displays poetic sensory cues.
   */
  function makeBreath(ctx, cfg = {}) {
    const A = ctx.audio;
    const words = cfg.words || ['深吸一口气 · 感受层次'];
    const chord = cfg.chord || [60, 64, 67, 71];
    const baseF = clampF(cfg.baseFreq || 380);
    const topF = clampF(cfg.topFreq || 1550);
    const maxGain = U.clamp(cfg.gain ?? 0.065, 0.01, 0.12);
    const tint = cfg.tint || 'rgba(220,210,195,0.22)';
    const ringCol = cfg.ring || 'rgba(255,246,230,0.45)';
    const enabled = cfg.enabled || (() => true);

    let rev = null;
    let breathN = null;
    if (A.ok) {
      rev = A.reverb(2.2, 2.3, 0.36);
      breathN = A.noise(cfg.noise || 'pink', {
        gain: 0.0001,
        filter: 'bandpass',
        freq: baseF,
        q: cfg.q || 1.35,
        dest: rev,
      });
    }

    const st = {
      level: 0,
      exhale: 0,
      holding: false,
      wordIdx: 0,
      lastCap: -10,
      bloomed: false,
      rev,
    };

    const startHold = () => {
      if (!enabled()) return;
      st.holding = true;
      st.bloomed = false;
    };
    const endHold = () => {
      if (st.holding && st.level > 0.18) st.exhale = Math.min(1, st.level);
      st.holding = false;
    };

    ctx.on('down', startHold);
    ctx.on('up', endHold);
    ctx.on('key', (_p, e) => {
      if (e.code === 'Space' && !e.repeat) {
        startHold();
        ctx.after(1400, endHold);
      }
    });

    function update(t, dt) {
      if (st.holding) {
        st.level = Math.min(1, st.level + dt * 1.05);
        st.exhale = Math.max(0, st.exhale - dt * 2.5);
        if (st.level > 0.36 && !st.bloomed) {
          st.bloomed = true;
          if (A.ok) {
            A.chord(chord, {
              midi: true,
              strum: 0.055,
              attack: 0.28,
              dur: 1.05,
              release: 1.35,
              gain: 0.08,
              type: cfg.chordType || 'sine',
              dest: rev,
            });
          }
          if (t - st.lastCap > 2.4) {
            st.lastCap = t;
            ctx.caption(words[st.wordIdx % words.length], 2300);
            st.wordIdx++;
            ctx.haptic([16, 28, 12]);
          }
        }
      } else {
        st.level = Math.max(0, st.level - dt * 0.78);
        st.exhale = Math.max(0, st.exhale - dt * 0.65);
      }

      if (A.ok && breathN && breathN.gain && breathN.filter) {
        const now = A.now();
        const gVal = st.level * maxGain + st.exhale * maxGain * 0.35;
        const fVal = U.lerp(baseF, topF, U.easeOut(st.level)) * (1 - st.exhale * 0.22);
        breathN.gain.gain.setTargetAtTime(safeG(gVal), now, 0.08);
        breathN.filter.frequency.setTargetAtTime(clampF(fVal), now, 0.09);
      }
    }

    function pull(pt, cx, cy, dt, strength = 1) {
      if (st.level <= 0.01 && st.exhale <= 0.01) return;
      const dx = cx - pt.x;
      const dy = cy - pt.y;
      const d = Math.hypot(dx, dy) + 28;
      if (st.level > 0.01) {
        const f = st.level * strength * dt * 120;
        pt.x += (dx / d) * f - (dy / d) * f * 0.45;
        pt.y += (dy / d) * f + (dx / d) * f * 0.45;
      } else if (st.exhale > 0.01) {
        const f = st.exhale * strength * dt * 55;
        pt.x -= (dx / d) * f;
        pt.y -= (dy / d) * f;
      }
    }

    function draw(g, w, h, t) {
      const rOuter = Math.hypot(w, h) * (0.72 - 0.16 * st.level);
      const vg = g.createRadialGradient(w * 0.54, h * 0.46, rOuter * 0.22, w * 0.54, h * 0.46, rOuter);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.68, st.level > 0.02 ? tint : 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(4,4,8,${0.46 + 0.36 * st.level})`);
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);

      if (st.level > 0.03) {
        const px = ctx.pointer.moved ? ctx.pointer.x : focal(w, h).x;
        const py = ctx.pointer.moved ? ctx.pointer.y : focal(w, h).y;
        const rad = U.lerp(66, 22, U.easeOut(st.level)) + Math.sin(t * 4) * 2;
        g.save();
        g.strokeStyle = ringCol;
        g.globalAlpha = st.level * 0.72;
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(px, py, rad, 0, TAU);
        g.stroke();
        g.globalAlpha = st.level * 0.32;
        g.beginPath();
        g.arc(px, py, rad * 1.55, t * 0.8, t * 0.8 + Math.PI * 1.35);
        g.stroke();
        g.restore();
      }
    }

    return {
      get level() { return st.level; },
      get exhale() { return st.exhale; },
      rev,
      update,
      pull,
      draw,
    };
  }

  /* Soft organic aura WebGL 1.0 shader (used by musky & amber modes) */
  const AURA_FRAG = `
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform float u_inhale;
uniform float u_speed;
void main() {
  float mdim = max(1.0, min(u_res.x, u_res.y));
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / mdim;
  vec2 m = (u_mouse - 0.5) * vec2(u_res.x / max(1.0, u_res.y), 1.0);
  float t = u_time * u_speed;
  vec2 q = vec2(fbm(uv * 1.85 + vec2(t, -t * 0.65)), fbm(uv * 1.85 + vec2(-t * 0.5, t * 0.75) + 3.2));
  float f = fbm(uv * 2.05 + q * 1.35 + vec2(0.0, -t * 0.35));
  float dm = length(uv - m * 0.42);
  float glow = exp(-dm * (1.85 - 0.55 * u_inhale));
  float pulse = 0.88 + 0.12 * sin(u_time * 1.15);
  vec3 col = mix(u_c1, u_c2, smoothstep(0.18, 0.86, f));
  col = mix(col, u_c3, glow * (0.48 + 0.28 * u_inhale) * pulse);
  float vig = smoothstep(1.38 - 0.24 * u_inhale, 0.18, length(uv));
  col *= (0.42 + 0.58 * vig);
  gl_FragColor = vec4(col, 1.0);
}
`;

  /* ================================================================== */
  /* 1. sm_petrichor — S262 雨后土香                                      */
  /* ================================================================== */
  scene('sm_petrichor', (ctx) => {
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 55);
    const breath = makeBreath(ctx, {
      words: ['湿土 · 凉意 · 雨落尘埃', '干裂泥土饮下初雨 · 土腥清润', '雨后空气 · 苔石与暖土'],
      chord: [50, 57, 62, 69],
      baseFreq: 320,
      topFreq: 1350,
      tint: 'rgba(110,145,128,0.18)',
      ring: 'rgba(185,220,205,0.5)',
    });

    if (A.ok) {
      A.noise('pink', { gain: 0.045, filter: 'lowpass', freq: 1300, q: 0.6 });
      A.osc('sine', 110, { gain: 0.025, attack: 1.2 });
      A.osc('sine', 164.8, { gain: 0.016, attack: 1.5 });
    }

    const drops = Array.from({ length: 95 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: U.rand(18, 42),
      spd: U.rand(460, 760),
      ground: U.rand(0.62, 0.96),
    }));
    const patches = [];
    const ripples = [];
    const wisps = [];
    const cracks = [];

    function initCracks(w, h) {
      cracks.length = 0;
      const rng = U.seeded(262);
      for (let i = 0; i < 42; i++) {
        const pts = [];
        let x = rng() * w;
        let y = h * U.lerp(0.62, 0.98, rng());
        pts.push([x, y]);
        let a = rng() * TAU;
        for (let k = 0; k < 5; k++) {
          a += (rng() - 0.5) * 1.1;
          x += Math.cos(a) * U.rand(22, 55);
          y += Math.sin(a) * U.rand(8, 22);
          pts.push([x, y]);
        }
        cracks.push(pts);
      }
    }
    initCracks(C.w, C.h);
    C.onResize = initCracks;

    function hitSoil(x, y, loud = false) {
      if (patches.length < 70) {
        patches.push({ x, y, r: U.rand(16, 44), a: 0.55 });
      }
      ripples.push({ x, y, r: 2, max: U.rand(18, 42), a: 0.72 });
      for (let i = 0; i < (loud ? 4 : 2); i++) {
        if (wisps.length < 220) {
          wisps.push({
            x: x + U.rand(-12, 12),
            y: y - 4,
            vx: U.rand(-14, 14),
            vy: U.rand(-28, -58),
            r: U.rand(14, 34),
            life: 0,
            max: U.rand(3.2, 6.2),
            hue: U.rand(145, 175),
          });
        }
      }
      if (A.ok && (loud || (Math.random() < 0.16 && throt()))) {
        A.click({ freq: clampF(U.rand(1600, 3400)), q: 2.2, dur: 0.022, gain: loud ? 0.11 : 0.045, pan: U.clamp((x / Math.max(1, C.w)) * 2 - 1, -0.8, 0.8) });
        if (loud) A.tone(clampF(U.rand(520, 880)), { glide: clampF(U.rand(780, 1250)), dur: 0.07, release: 0.14, gain: 0.06, dest: breath.rev });
      }
    }

    ctx.on('down', (p) => {
      const gy = Math.max(p.y, C.h * 0.64);
      for (let i = 0; i < 4; i++) hitSoil(p.x + U.rand(-40, 40), gy + U.rand(-14, 14), i === 0);
    });
    ctx.on('move', (p) => {
      if (p.down && throt()) hitSoil(p.x + U.rand(-18, 18), Math.max(p.y, C.h * 0.64), false);
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const hy = h * 0.62;

      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0a1016');
      sky.addColorStop(0.58, '#172026');
      sky.addColorStop(0.62, '#2a2018');
      sky.addColorStop(1, '#16100c');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Dry soil cracks
      g.strokeStyle = 'rgba(10,7,5,0.48)';
      g.lineWidth = 1.2;
      for (const pts of cracks) {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      }

      // Darkening damp soil patches
      for (let i = patches.length - 1; i >= 0; i--) {
        const pa = patches[i];
        pa.a -= dt * 0.055;
        if (pa.a <= 0) { patches.splice(i, 1); continue; }
        const rg = g.createRadialGradient(pa.x, pa.y, 1, pa.x, pa.y, pa.r);
        rg.addColorStop(0, `rgba(18,12,8,${pa.a * 0.65})`);
        rg.addColorStop(1, 'rgba(18,12,8,0)');
        g.fillStyle = rg;
        g.beginPath();
        g.ellipse(pa.x, pa.y, pa.r, pa.r * 0.36, 0, 0, TAU);
        g.fill();
      }

      // Rain streaks
      g.strokeStyle = 'rgba(195,220,235,0.28)';
      g.lineWidth = 1;
      for (const d of drops) {
        d.y += (d.spd * dt) / Math.max(1, h);
        d.x -= (55 * dt) / Math.max(1, w);
        if (d.x < 0) d.x += 1;
        if (d.y >= d.ground) {
          hitSoil(d.x * w, d.ground * h, false);
          d.y = -0.05;
          d.x = Math.random();
          d.ground = U.rand(0.63, 0.96);
        }
        const sx = d.x * w, sy = d.y * h;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + 4, sy - d.len);
        g.stroke();
      }

      // Splash ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * 48;
        rp.a -= dt * 0.9;
        if (rp.a <= 0) { ripples.splice(i, 1); continue; }
        g.strokeStyle = `rgba(195,225,220,${rp.a * 0.5})`;
        g.lineWidth = 1.1;
        g.beginPath();
        g.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, TAU);
        g.stroke();
      }

      // Rising geosmin aerosol mist
      const fc = ctx.pointer.moved ? ctx.pointer : focal(w, h);
      for (let i = wisps.length - 1; i >= 0; i--) {
        const m = wisps[i];
        m.life += dt;
        if (m.life >= m.max) { wisps.splice(i, 1); continue; }
        const k = m.life / m.max;
        m.x += (m.vx + Math.sin(t * 1.4 + i) * 14) * dt;
        m.y += m.vy * dt;
        breath.pull(m, fc.x, fc.y, dt, 1.3);
        const rad = m.r * (0.7 + k * 1.9);
        const alpha = Math.sin(k * Math.PI) * (0.14 + 0.14 * breath.level);
        const mg = g.createRadialGradient(m.x, m.y, 1, m.x, m.y, rad);
        mg.addColorStop(0, U.hsl(m.hue, 26, 66, alpha));
        mg.addColorStop(0.55, U.hsl(36, 28, 48, alpha * 0.5));
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = mg;
        g.beginPath();
        g.arc(m.x, m.y, rad, 0, TAU);
        g.fill();
      }

      // Horizon mist band
      const mist = g.createLinearGradient(0, hy - 70, 0, hy + 40);
      mist.addColorStop(0, 'rgba(160,185,175,0)');
      mist.addColorStop(0.5, `rgba(160,185,175,${0.08 + 0.08 * breath.level})`);
      mist.addColorStop(1, 'rgba(160,185,175,0)');
      g.fillStyle = mist;
      g.fillRect(0, hy - 70, w, 110);

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 2. sm_botanical — S263 青绿调 / S267 草本芳香调 / S289 苔藓感         */
  /* ================================================================== */
  scene('sm_botanical', (ctx) => {
    const mode = ctx.params.mode || 'green';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 70);

    const cfgMap = {
      green: {
        bg: ['#04110a', '#0c2718'],
        words: ['揉碎青叶 · 鲜活青汁 · 晨露', '绿茎折断 · 清亮草气', '刚割过的青草 · 满目生机'],
        chord: [64, 68, 71, 76],
        notes: [64, 66, 68, 71, 73, 76],
        tint: 'rgba(110,220,120,0.16)',
        ring: 'rgba(170,250,150,0.55)',
      },
      herbal: {
        bg: ['#080b16', '#141c2e'],
        words: ['薰衣草 · 鼠尾草 · 辛凉清澈', '银绿草叶 · 揉出凉润芳气', '冷冽草本 · 醒神微辛'],
        chord: [62, 69, 74, 76],
        notes: [62, 65, 69, 72, 74, 79],
        tint: 'rgba(145,135,235,0.16)',
        ring: 'rgba(190,225,255,0.55)',
      },
      mossy: {
        bg: ['#030a06', '#0a1c11'],
        words: ['林下湿苔 · 幽暗树荫 · 孢子微雾', '微潮腐殖 · 沉静绿意', '深林苔地 · 凉润原始气息'],
        chord: [50, 53, 57, 64],
        notes: [50, 53, 57, 60, 62, 64],
        tint: 'rgba(60,130,80,0.2)',
        ring: 'rgba(130,210,150,0.45)',
      },
    };
    const M = cfgMap[mode];
    const breath = makeBreath(ctx, {
      words: M.words,
      chord: M.chord,
      tint: M.tint,
      ring: M.ring,
      baseFreq: mode === 'herbal' ? 680 : mode === 'mossy' ? 240 : 480,
      topFreq: mode === 'herbal' ? 2300 : mode === 'mossy' ? 980 : 1900,
    });

    if (A.ok) {
      A.noise('pink', { gain: 0.032, filter: 'bandpass', freq: mode === 'mossy' ? 420 : 1200, q: 1.1 });
      A.osc('sine', mode === 'mossy' ? 98 : mode === 'herbal' ? 146.8 : 164.8, { gain: 0.028, attack: 1.2 });
    }

    const blades = [];
    const tufts = [];
    const spores = [];
    const rng = U.seeded(mode === 'green' ? 263 : mode === 'herbal' ? 267 : 289);

    if (mode !== 'mossy') {
      const count = mode === 'green' ? 64 : 38;
      for (let i = 0; i < count; i++) {
        blades.push({
          nx: U.lerp(0.18, 0.98, rng()),
          len: U.rand(0.28, 0.62),
          lean: U.rand(-0.28, 0.28),
          phase: rng() * TAU,
          hue: mode === 'green' ? U.rand(96, 138) : U.rand(246, 272),
          bend: 0,
          w: mode === 'green' ? U.rand(4, 11) : U.rand(2.2, 4.2),
        });
      }
    } else {
      for (let i = 0; i < 46; i++) {
        tufts.push({
          nx: U.lerp(0.14, 0.98, rng()),
          ny: U.lerp(0.45, 0.98, rng()),
          r: U.rand(36, 98),
          hue: U.rand(105, 148),
          lit: U.rand(12, 24),
        });
      }
    }

    function spawnAroma(x, y, burst = 1) {
      for (let i = 0; i < burst; i++) {
        if (spores.length > 260) break;
        spores.push({
          x: x + U.rand(-18, 18),
          y: y + U.rand(-18, 18),
          vx: U.rand(-35, 35),
          vy: mode === 'mossy' ? U.rand(-18, -36) : U.rand(-55, -20),
          r: mode === 'green' ? U.rand(3, 12) : mode === 'herbal' ? U.rand(6, 20) : U.rand(2, 16),
          life: 0,
          max: U.rand(2.2, 4.6),
          hue: mode === 'green' ? U.rand(82, 132) : mode === 'herbal' ? U.rand(175, 268) : U.rand(108, 155),
          crisp: mode === 'green' && Math.random() < 0.45,
        });
      }
    }

    // Seed initial live atmosphere
    for (let i = 0; i < 48; i++) spawnAroma(C.w * U.rand(0.3, 0.9), C.h * U.rand(0.25, 0.8), 1);

    ctx.on('move', (p) => {
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 4) {
        spawnAroma(p.x, p.y, mode === 'mossy' ? 2 : 3);
        if (A.ok && throt()) {
          if (mode === 'green') {
            A.click({ freq: clampF(U.rand(2200, 3800)), q: 2, dur: 0.025, gain: 0.065 });
            if (spd > 14) A.pluck(A.mtof(U.pick(M.notes)), { gain: 0.075, dur: 0.8, bright: 0.72, dest: breath.rev });
          } else if (mode === 'herbal') {
            A.tone(A.mtof(U.pick(M.notes)), { type: 'triangle', dur: 0.35, release: 0.6, gain: 0.055, dest: breath.rev });
          } else {
            A.tone(A.mtof(U.pick(M.notes)), { type: 'sine', dur: 0.55, release: 0.9, gain: 0.05, dest: breath.rev });
          }
        }
      }
    });
    ctx.on('down', (p) => {
      spawnAroma(p.x, p.y, 12);
      if (A.ok) A.click({ freq: mode === 'green' ? 2900 : 1500, q: 1.8, dur: 0.04, gain: 0.08 });
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const P = ctx.pointer;

      const bg = g.createLinearGradient(0, 0, w * 0.4, h);
      bg.addColorStop(0, M.bg[0]);
      bg.addColorStop(1, M.bg[1]);
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      if (mode === 'mossy') {
        // Dappled forest canopy light shafts
        g.save();
        for (let i = 0; i < 4; i++) {
          const sx = w * (0.34 + i * 0.16) + Math.sin(t * 0.35 + i) * 28;
          const sg = g.createLinearGradient(sx, 0, sx - 120, h);
          sg.addColorStop(0, 'rgba(165,220,160,0.09)');
          sg.addColorStop(1, 'rgba(165,220,160,0)');
          g.fillStyle = sg;
          g.beginPath();
          g.moveTo(sx - 35, 0);
          g.lineTo(sx + 48, 0);
          g.lineTo(sx - 60, h);
          g.lineTo(sx - 180, h);
          g.closePath();
          g.fill();
        }
        g.restore();

        // Velvety mossy cushions
        for (const tf of tufts) {
          const x = tf.nx * w, y = tf.ny * h;
          const rg = g.createRadialGradient(x - tf.r * 0.2, y - tf.r * 0.25, 4, x, y, tf.r);
          rg.addColorStop(0, U.hsl(tf.hue, 44, tf.lit + 14, 0.92));
          rg.addColorStop(0.65, U.hsl(tf.hue - 6, 38, tf.lit + 4, 0.85));
          rg.addColorStop(1, U.hsl(tf.hue - 10, 35, 6, 0));
          g.fillStyle = rg;
          g.beginPath();
          g.ellipse(x, y, tf.r * 1.25, tf.r * 0.68, 0, 0, TAU);
          g.fill();
        }
      } else {
        // Swaying grass blades (green) or lavender/sage spikes (herbal)
        for (const b of blades) {
          const bx = b.nx * w;
          const by = h + 12;
          const dist = Math.abs(P.x - bx);
          if (P.moved && dist < 90 && P.y > h * 0.3) {
            b.bend += U.clamp(P.vx * 0.015, -0.35, 0.35) * (1 - dist / 90);
          }
          b.bend *= Math.pow(0.08, dt);
          const sway = Math.sin(t * 1.45 + b.phase) * 0.14 + b.lean + b.bend;
          const bh = b.len * h;
          const tx = bx + sway * bh;
          const ty = by - bh;
          const cx = bx + sway * bh * 0.45;
          const cy = by - bh * 0.55;

          if (mode === 'green') {
            const gr = g.createLinearGradient(bx, by, tx, ty);
            gr.addColorStop(0, U.hsl(b.hue + 8, 52, 16, 0.9));
            gr.addColorStop(0.6, U.hsl(b.hue, 65, 36, 0.85));
            gr.addColorStop(1, U.hsl(b.hue - 12, 85, 62, 0.92));
            g.strokeStyle = gr;
            g.lineWidth = b.w;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(bx, by);
            g.quadraticCurveTo(cx, cy, tx, ty);
            g.stroke();
            // Glistening dewdrop on some tips
            if (b.w > 7.5) {
              g.fillStyle = 'rgba(220,255,220,0.72)';
              g.beginPath();
              g.arc(tx, ty + 6, 3.2, 0, TAU);
              g.fill();
            }
          } else {
            // Silvery sage stem + lavender floret clusters
            g.strokeStyle = 'rgba(135,175,165,0.58)';
            g.lineWidth = b.w * 0.7;
            g.beginPath();
            g.moveTo(bx, by);
            g.quadraticCurveTo(cx, cy, tx, ty);
            g.stroke();
            for (let k = 0; k < 7; k++) {
              const u = 0.58 + k * 0.065;
              const fx = (1 - u) * (1 - u) * bx + 2 * (1 - u) * u * cx + u * u * tx;
              const fy = (1 - u) * (1 - u) * by + 2 * (1 - u) * u * cy + u * u * ty;
              g.fillStyle = U.hsl(b.hue + k * 3, 56, 62 + k * 2, 0.82);
              g.beginPath();
              g.ellipse(fx - 4, fy, 4.5, 2.8, -0.4, 0, TAU);
              g.ellipse(fx + 4, fy - 2, 4.5, 2.8, 0.4, 0, TAU);
              g.fill();
            }
          }
        }
      }

      // Passive ambient release
      if (Math.random() < (mode === 'mossy' ? 0.35 : 0.24)) {
        spawnAroma(w * U.rand(0.28, 0.92), h * U.rand(0.45, 0.88), 1);
      }

      const fc = P.moved ? P : focal(w, h);
      for (let i = spores.length - 1; i >= 0; i--) {
        const s = spores[i];
        s.life += dt;
        if (s.life >= s.max) { spores.splice(i, 1); continue; }
        const k = s.life / s.max;
        s.x += (s.vx + Math.sin(t * 2 + i) * 18) * dt;
        s.y += s.vy * dt;
        s.vx *= 0.985;
        breath.pull(s, fc.x, fc.y, dt, 1.35);
        const alpha = Math.sin(k * Math.PI) * (s.crisp ? 0.85 : 0.34);
        if (s.crisp) {
          g.fillStyle = U.hsl(s.hue, 92, 72, alpha);
          g.beginPath();
          g.arc(s.x, s.y, s.r * (1 - k * 0.4), 0, TAU);
          g.fill();
        } else {
          const rad = s.r * (1 + k * 1.4);
          const sg = g.createRadialGradient(s.x, s.y, 1, s.x, s.y, rad);
          sg.addColorStop(0, U.hsl(s.hue, mode === 'herbal' ? 68 : 58, 68, alpha));
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = sg;
          g.beginPath();
          g.arc(s.x, s.y, rad, 0, TAU);
          g.fill();
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 3. sm_citrus_fruit — S264 柑橘调 / S271 果香调                        */
  /* ================================================================== */
  scene('sm_citrus_fruit', (ctx) => {
    const mode = ctx.params.mode || 'citrus';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 60);

    const isCitrus = mode === 'citrus';
    const breath = makeBreath(ctx, {
      words: isCitrus
        ? ['柑橘果皮 · 清亮酸锐 · 迸裂油雾', '佛手柑与葡萄柚 · 轻盈透亮', '指尖捏破橘皮 · 瞬间清冽']
        : ['熟桃与浆果 · 明亮多汁', '清甜果露 · 圆润水润果香', '咬开多汁果肉 · 阳光甜润'],
      chord: isCitrus ? [64, 68, 71, 75, 78] : [60, 64, 67, 69, 74],
      baseFreq: isCitrus ? 950 : 520,
      topFreq: isCitrus ? 3200 : 1800,
      tint: isCitrus ? 'rgba(250,215,75,0.16)' : 'rgba(255,145,155,0.18)',
      ring: isCitrus ? 'rgba(255,240,120,0.65)' : 'rgba(255,195,180,0.6)',
    });

    if (A.ok) {
      A.osc('sine', isCitrus ? 220 : 174.6, { gain: 0.025, attack: 1 });
      A.osc('triangle', isCitrus ? 330 : 261.6, { gain: 0.018, attack: 1.4 });
    }

    let squish = 0;
    const drops = [];
    const orbs = isCitrus
      ? []
      : [
          { dx: -95, dy: -22, r: 58, c1: '#ffd0a8', c2: '#eb6c78', phase: 0 },
          { dx: 52, dy: -46, r: 46, c1: '#e4f09a', c2: '#7cb556', phase: 1.7 },
          { dx: 18, dy: 58, r: 40, c1: '#ffb3d1', c2: '#9e2a6b', phase: 3.1 },
          { dx: -115, dy: 65, r: 30, c1: '#ffbb99', c2: '#d94862', phase: 4.5 },
        ];

    function burstSpray(x, y, count = 24) {
      for (let i = 0; i < count; i++) {
        if (drops.length > 360) break;
        const ang = Math.random() * TAU;
        const spd = isCitrus ? U.rand(90, 340) : U.rand(40, 175);
        drops.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (isCitrus ? 20 : 10),
          r: isCitrus ? U.rand(1.4, 4.2) : U.rand(4, 15),
          hue: isCitrus ? U.rand(36, 72) : U.pick([12, 342, 48, 326]) + U.rand(-8, 8),
          life: 0,
          max: isCitrus ? U.rand(0.9, 2.2) : U.rand(1.8, 3.6),
        });
      }
      if (A.ok) {
        if (isCitrus) {
          A.click({ filter: 'highpass', freq: 4200, q: 1.2, dur: 0.09, gain: 0.14 });
          const f = A.mtof(U.pick([76, 79, 83, 86, 88]));
          A.tone(f, { type: 'sine', dur: 0.14, release: 0.4, gain: 0.08, dest: breath.rev });
        } else {
          const f = U.rand(360, 560);
          A.tone(f, { glide: f * 1.65, glideTime: 0.11, dur: 0.15, release: 0.35, gain: 0.1, dest: breath.rev });
          A.tone(A.mtof(U.pick([67, 69, 72, 76])), { type: 'triangle', dur: 0.25, release: 0.5, gain: 0.06, dest: breath.rev });
        }
      }
    }

    ctx.on('down', (p) => {
      squish = 1;
      burstSpray(p.x, p.y, isCitrus ? 34 : 18);
    });
    ctx.on('move', (p) => {
      if (Math.hypot(p.vx, p.vy) > 10 && throt()) {
        burstSpray(p.x, p.y, isCitrus ? 8 : 5);
      }
    });

    // Immediate opening spritz
    ctx.after(220, () => {
      const f = focal(C.w, C.h);
      burstSpray(f.x, f.y, 26);
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      squish *= Math.pow(0.015, dt);
      const f = focal(w, h);

      const bg = g.createRadialGradient(f.x, f.y, 20, f.x, f.y, Math.max(w, h) * 0.8);
      if (isCitrus) {
        bg.addColorStop(0, '#2a2109');
        bg.addColorStop(0.55, '#141006');
        bg.addColorStop(1, '#070604');
      } else {
        bg.addColorStop(0, '#2d121d');
        bg.addColorStop(0.55, '#160910');
        bg.addColorStop(1, '#080508');
      }
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      if (isCitrus) {
        // Luminous backlit citrus cross-section
        const baseR = Math.min(w, h) * 0.175;
        const sx = 1 + squish * 0.12 - breath.level * 0.05;
        const sy = 1 - squish * 0.11 + breath.level * 0.05;
        g.save();
        g.translate(f.x, f.y);
        g.rotate(t * 0.12);
        g.scale(sx, sy);

        // Outer zest aura
        const halo = g.createRadialGradient(0, 0, baseR * 0.5, 0, 0, baseR * 1.9);
        halo.addColorStop(0, 'rgba(255,220,75,0.28)');
        halo.addColorStop(1, 'rgba(255,190,40,0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(0, 0, baseR * 1.9, 0, TAU);
        g.fill();

        // Peel + pith
        g.fillStyle = '#f5b82e';
        g.beginPath();
        g.arc(0, 0, baseR, 0, TAU);
        g.fill();
        g.fillStyle = '#fff5d6';
        g.beginPath();
        g.arc(0, 0, baseR * 0.91, 0, TAU);
        g.fill();

        // 10 translucent juicy segments
        const segs = 10;
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * TAU + 0.06;
          const a1 = ((i + 1) / segs) * TAU - 0.06;
          const sg = g.createRadialGradient(0, 0, baseR * 0.1, 0, 0, baseR * 0.85);
          sg.addColorStop(0, '#fff29c');
          sg.addColorStop(0.55, '#ffbe33');
          sg.addColorStop(1, '#e8821c');
          g.fillStyle = sg;
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, baseR * 0.84, a0, a1);
          g.closePath();
          g.fill();
        }
        g.restore();

        if (Math.random() < 0.35) {
          const ang = Math.random() * TAU;
          drops.push({
            x: f.x + Math.cos(ang) * baseR * 0.96,
            y: f.y + Math.sin(ang) * baseR * 0.96,
            vx: Math.cos(ang) * U.rand(35, 110),
            vy: Math.sin(ang) * U.rand(35, 110),
            r: U.rand(1.5, 3.6),
            hue: U.rand(42, 74),
            life: 0,
            max: U.rand(1.1, 2.2),
          });
        }
      } else {
        // Floating translucent dewy peach / pear / berry orbs
        for (const o of orbs) {
          const ox = f.x + o.dx + Math.sin(t * 0.7 + o.phase) * 16;
          const oy = f.y + o.dy + Math.cos(t * 0.85 + o.phase) * 14;
          const r = o.r * (1 + breath.level * 0.1 + squish * 0.06);
          const og = g.createRadialGradient(ox - r * 0.32, oy - r * 0.32, r * 0.08, ox, oy, r * 1.15);
          og.addColorStop(0, o.c1);
          og.addColorStop(0.75, o.c2);
          og.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = og;
          g.beginPath();
          g.arc(ox, oy, r * 1.15, 0, TAU);
          g.fill();
          // Dew highlight
          g.fillStyle = 'rgba(255,255,255,0.45)';
          g.beginPath();
          g.ellipse(ox - r * 0.32, oy - r * 0.34, r * 0.22, r * 0.12, -0.5, 0, TAU);
          g.fill();
        }
        if (Math.random() < 0.22) {
          const o = U.pick(orbs);
          drops.push({
            x: f.x + o.dx + U.rand(-20, 20),
            y: f.y + o.dy + U.rand(-20, 20),
            vx: U.rand(-20, 20),
            vy: U.rand(-35, 15),
            r: U.rand(4, 12),
            hue: U.pick([14, 342, 52]),
            life: 0,
            max: U.rand(2.0, 3.8),
          });
        }
      }

      const tgt = ctx.pointer.moved ? ctx.pointer : f;
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.life += dt;
        if (d.life >= d.max) { drops.splice(i, 1); continue; }
        const k = d.life / d.max;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx *= isCitrus ? 0.965 : 0.98;
        d.vy = d.vy * (isCitrus ? 0.965 : 0.98) + (isCitrus ? -6 : 24) * dt;
        breath.pull(d, tgt.x, tgt.y, dt, 1.4);
        const alpha = (1 - k) * (isCitrus ? 0.92 : 0.52);
        if (isCitrus) {
          g.fillStyle = U.hsl(d.hue, 98, 72, alpha);
          g.beginPath();
          g.arc(d.x, d.y, d.r * (1 - k * 0.3), 0, TAU);
          g.fill();
          if (d.r > 3) {
            g.strokeStyle = U.hsl(d.hue, 100, 86, alpha * 0.65);
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(d.x - 6, d.y); g.lineTo(d.x + 6, d.y);
            g.moveTo(d.x, d.y - 6); g.lineTo(d.x, d.y + 6);
            g.stroke();
          }
        } else {
          const rad = d.r * (0.8 + k * 0.9);
          const dg = g.createRadialGradient(d.x, d.y, 1, d.x, d.y, rad);
          dg.addColorStop(0, U.hsl(d.hue, 82, 74, alpha));
          dg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = dg;
          g.beginPath();
          g.arc(d.x, d.y, rad, 0, TAU);
          g.fill();
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 4. sm_water_air — S265 水生调 / S266 海洋调 / S268 清新感             */
  /* ================================================================== */
  scene('sm_water_air', (ctx) => {
    const mode = ctx.params.mode || 'aquatic';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 75);

    const cfgMap = {
      aquatic: {
        words: ['透明水汽 · 莲露清澈 · 微凉润泽', '涟漪轻荡 · 透明水花香', '水珠折射微光 · 清透柔和'],
        chord: [62, 69, 73, 78],
        tint: 'rgba(110,215,235,0.16)',
        ring: 'rgba(180,245,255,0.55)',
      },
      marine: {
        words: ['开阔海风 · 盐雾拂面 · 潮汐气息', '湿润海岸 · 海藻与浪沫', '辽阔蓝海 · 微咸清冽空气'],
        chord: [55, 62, 67, 74],
        tint: 'rgba(65,165,195,0.18)',
        ring: 'rgba(175,235,245,0.52)',
      },
      fresh: {
        words: ['穿堂清风 · 轻快干净 · 通透呼吸', '推窗换气 · 晨间清爽空气', '轻盈无压 · 透明微凉流动'],
        chord: [69, 73, 76, 83],
        tint: 'rgba(185,230,255,0.15)',
        ring: 'rgba(225,248,255,0.62)',
      },
    };
    const M = cfgMap[mode];
    const breath = makeBreath(ctx, {
      words: M.words,
      chord: M.chord,
      tint: M.tint,
      ring: M.ring,
      baseFreq: mode === 'marine' ? 280 : mode === 'fresh' ? 800 : 520,
      topFreq: mode === 'marine' ? 1400 : mode === 'fresh' ? 2800 : 2100,
    });

    if (A.ok) {
      if (mode === 'marine') {
        const surf = A.noise('pink', { gain: 0.06, filter: 'lowpass', freq: 380, q: 0.7 });
        if (surf.filter) A.lfo(surf.filter.frequency, 0.14, 230);
        A.osc('sine', 98, { gain: 0.025, attack: 1.2 });
      } else if (mode === 'fresh') {
        A.noise('pink', { gain: 0.036, filter: 'bandpass', freq: 1200, q: 0.9 });
        A.osc('sine', 220, { gain: 0.018, attack: 1.2 });
        A.osc('sine', 330, { gain: 0.014, attack: 1.5 });
      } else {
        A.noise('pink', { gain: 0.025, filter: 'bandpass', freq: 720, q: 1.2 });
        A.osc('sine', 146.8, { gain: 0.022, attack: 1.2 });
      }
    }

    const ripples = [];
    const spray = [];
    const streams = Array.from({ length: 18 }, (_, i) => ({
      y: (i + 0.5) / 18,
      spd: U.rand(0.45, 0.95),
      amp: U.rand(18, 48),
      phase: U.rand(0, TAU),
    }));
    let windBias = 0;

    function dropRipple(x, y, sound = true) {
      ripples.push({ x, y, r: 4, max: U.rand(90, 190), a: 0.75 });
      for (let i = 0; i < 6; i++) {
        if (spray.length < 220) {
          spray.push({
            x: x + U.rand(-16, 16),
            y: y + U.rand(-10, 10),
            vx: U.rand(-18, 18),
            vy: U.rand(-55, -22),
            r: U.rand(2, 7),
            life: 0,
            max: U.rand(2.0, 4.0),
          });
        }
      }
      if (sound && A.ok) {
        const f = U.rand(540, 960);
        A.tone(f, { glide: f * 1.42, glideTime: 0.09, dur: 0.14, release: 0.5, gain: 0.075, dest: breath.rev });
      }
    }

    ctx.on('down', (p) => {
      if (mode === 'aquatic') dropRipple(p.x, p.y, true);
      else {
        for (let i = 0; i < 16; i++) {
          spray.push({
            x: p.x + U.rand(-30, 30),
            y: p.y + U.rand(-30, 30),
            vx: mode === 'marine' ? U.rand(70, 210) : U.rand(90, 240),
            vy: U.rand(-50, 30),
            r: U.rand(2, 9),
            life: 0,
            max: U.rand(1.5, 3.2),
          });
        }
        if (A.ok) A.click({ filter: 'bandpass', freq: mode === 'marine' ? 1800 : 2800, q: 1.0, dur: 0.14, gain: 0.09 });
      }
    });

    ctx.on('move', (p) => {
      windBias = U.clamp(windBias + p.vx * 0.015, -2.5, 2.5);
      if (Math.hypot(p.vx, p.vy) > 9 && throt()) {
        if (mode === 'aquatic') dropRipple(p.x, p.y, Math.random() < 0.5);
        else {
          for (let i = 0; i < 4; i++) {
            if (spray.length < 240) {
              spray.push({
                x: p.x,
                y: p.y + U.rand(-18, 18),
                vx: p.vx * 4 + 70,
                vy: p.vy * 2 + U.rand(-22, 16),
                r: U.rand(2, 7),
                life: 0,
                max: U.rand(1.4, 2.8),
              });
            }
          }
          if (A.ok && mode === 'fresh') {
            A.tone(A.mtof(U.pick([76, 81, 83, 88])), { type: 'sine', dur: 0.2, release: 0.55, gain: 0.045, dest: breath.rev });
          }
        }
      }
    });

    if (mode === 'aquatic') ctx.after(300, () => { const f = focal(C.w, C.h); dropRipple(f.x, f.y, false); });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      windBias *= Math.pow(0.25, dt);

      if (mode === 'aquatic') {
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#041219');
        bg.addColorStop(0.55, '#07222f');
        bg.addColorStop(1, '#04131c');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Caustic light mesh
        g.strokeStyle = 'rgba(135,235,248,0.08)';
        g.lineWidth = 1.4;
        for (let r = 0; r < 9; r++) {
          g.beginPath();
          for (let x = 0; x <= w; x += 28) {
            const y = h * (0.14 + r * 0.1) + Math.sin(x * 0.012 + t * 1.1 + r) * 18 + Math.cos(x * 0.02 - t * 0.8 + r * 2) * 10;
            x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();
        }
        if (Math.random() < 0.045) dropRipple(w * U.rand(0.26, 0.92), h * U.rand(0.18, 0.78), false);

        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += dt * 52;
          rp.a = Math.max(0, 1 - rp.r / rp.max);
          if (rp.a <= 0) { ripples.splice(i, 1); continue; }
          g.strokeStyle = `rgba(185,248,255,${rp.a * 0.42})`;
          g.lineWidth = 1.5;
          g.beginPath();
          g.ellipse(rp.x, rp.y, rp.r, rp.r * 0.52, 0, 0, TAU);
          g.stroke();
        }
      } else if (mode === 'marine') {
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#050e18');
        sky.addColorStop(0.45, '#0c2335');
        sky.addColorStop(0.52, '#072b3a');
        sky.addColorStop(1, '#03121a');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, h);

        // Rolling layered ocean swells
        for (let l = 0; l < 5; l++) {
          const baseY = h * (0.48 + l * 0.11);
          g.beginPath();
          g.moveTo(0, h);
          for (let x = 0; x <= w + 24; x += 24) {
            const wy = baseY + Math.sin(x * (0.006 + l * 0.0015) + t * (0.9 + l * 0.25) + windBias) * (14 + l * 5) + Math.cos(x * 0.015 - t * 1.2 + l) * 6;
            g.lineTo(x, wy);
          }
          g.lineTo(w, h);
          g.closePath();
          g.fillStyle = U.hsl(196 - l * 3, 56, 11 + l * 3.5, 0.75);
          g.fill();
          // Seafoam crest highlight
          g.strokeStyle = `rgba(205,244,250,${0.18 + l * 0.05})`;
          g.lineWidth = 1.6;
          g.stroke();
        }
        if (Math.random() < 0.45) {
          spray.push({
            x: U.rand(-20, w * 0.7),
            y: h * U.rand(0.44, 0.72),
            vx: U.rand(85, 190) + windBias * 40,
            vy: U.rand(-28, 12),
            r: U.rand(1.8, 5.5),
            life: 0,
            max: U.rand(1.8, 3.6),
          });
        }
      } else {
        // Freshness: crisp open-window cross-breeze streamlines
        const bg = g.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#07131d');
        bg.addColorStop(0.5, '#0f2536');
        bg.addColorStop(1, '#091824');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        for (const st of streams) {
          const y0 = st.y * h;
          const grad = g.createLinearGradient(0, y0, w, y0 - 80);
          grad.addColorStop(0, 'rgba(215,248,255,0)');
          grad.addColorStop(0.5, `rgba(215,248,255,${0.12 + 0.1 * breath.level})`);
          grad.addColorStop(1, 'rgba(215,248,255,0)');
          g.strokeStyle = grad;
          g.lineWidth = 1.5;
          g.beginPath();
          for (let x = 0; x <= w; x += 28) {
            const pPull = ctx.pointer.moved ? Math.exp(-Math.hypot(x - ctx.pointer.x, y0 - ctx.pointer.y) / 180) * 32 : 0;
            const y = y0 - x * 0.08 + Math.sin(x * 0.008 - t * st.spd * 2.4 + st.phase) * st.amp + windBias * 14 - pPull;
            x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();
        }
        if (Math.random() < 0.38) {
          spray.push({
            x: -10,
            y: h * U.rand(0.12, 0.85),
            vx: U.rand(140, 260),
            vy: U.rand(-35, -5),
            r: U.rand(1.5, 4.5),
            life: 0,
            max: U.rand(2.4, 4.2),
          });
        }
      }

      // Mist / spray / air motes
      const fc = ctx.pointer.moved ? ctx.pointer : focal(w, h);
      for (let i = spray.length - 1; i >= 0; i--) {
        const s = spray[i];
        s.life += dt;
        if (s.life >= s.max) { spray.splice(i, 1); continue; }
        const k = s.life / s.max;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        breath.pull(s, fc.x, fc.y, dt, 1.35);
        const alpha = Math.sin(k * Math.PI) * (mode === 'fresh' ? 0.65 : 0.45);
        g.fillStyle = mode === 'marine' ? `rgba(205,245,248,${alpha})` : `rgba(210,248,255,${alpha})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, TAU);
        g.fill();
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 5. sm_floral — S269 花香调 / S270 白花香                              */
  /* ================================================================== */
  scene('sm_floral', (ctx) => {
    const isWhite = ctx.params.mode === 'white';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 85);

    const breath = makeBreath(ctx, {
      words: isWhite
        ? ['夜开茉莉 · 晚香玉 · 绵密浓润', '月下白花 · 丝绒般丰满花香', '奶油感白花 · 缓缓包裹夜色']
        : ['层叠花瓣 · 轻盈绽放 · 柔美芬芳', '玫瑰与牡丹 · 鲜活花露', '花瓣随风飘散 · 温柔明媚'],
      chord: isWhite ? [50, 57, 61, 64, 69] : [53, 60, 64, 69, 72],
      baseFreq: isWhite ? 340 : 480,
      topFreq: isWhite ? 1350 : 1950,
      tint: isWhite ? 'rgba(245,242,230,0.16)' : 'rgba(245,145,180,0.17)',
      ring: isWhite ? 'rgba(255,252,238,0.58)' : 'rgba(255,195,215,0.58)',
    });

    if (A.ok) {
      A.osc('sine', isWhite ? 146.8 : 174.6, { gain: 0.03, attack: 1.2 });
      A.osc('triangle', isWhite ? 220 : 261.6, { gain: 0.018, detune: isWhite ? 6 : 3, attack: 1.5 });
    }

    let bloomBoost = 0;
    const petals = [];
    const whiteCluster = [
      { dx: 0, dy: -10, s: 1.05, rot: 0.2 },
      { dx: -92, dy: -58, s: 0.72, rot: 1.1 },
      { dx: 96, dy: -42, s: 0.78, rot: -0.7 },
      { dx: -68, dy: 72, s: 0.65, rot: 2.0 },
      { dx: 82, dy: 68, s: 0.68, rot: -1.6 },
    ];

    function shedPetals(x, y, count = 8) {
      for (let i = 0; i < count; i++) {
        if (petals.length > 160) break;
        const a = Math.random() * TAU;
        petals.push({
          x: x + U.rand(-24, 24),
          y: y + U.rand(-24, 24),
          vx: Math.cos(a) * U.rand(14, 58),
          vy: Math.sin(a) * U.rand(10, 42) - 18,
          rot: Math.random() * TAU,
          vr: U.rand(-1.8, 1.8),
          sz: isWhite ? U.rand(6, 16) : U.rand(8, 18),
          hue: isWhite ? U.rand(42, 56) : U.rand(330, 360),
          life: 0,
          max: U.rand(3.2, 6.0),
          isCloud: isWhite && Math.random() < 0.55,
        });
      }
    }

    ctx.on('down', (p) => {
      bloomBoost = 1;
      shedPetals(p.x, p.y, 12);
      if (A.ok) {
        const arp = isWhite ? [62, 66, 69, 73] : [65, 69, 72, 76];
        arp.forEach((m, i) => A.pluck(A.mtof(m), { when: i * 0.05, gain: 0.075, dur: 1.4, bright: isWhite ? 0.35 : 0.6, dest: breath.rev }));
      }
    });
    ctx.on('move', (p) => {
      if (Math.hypot(p.vx, p.vy) > 9 && throt()) shedPetals(p.x, p.y, 2);
    });

    function drawStarJasmine(g, x, y, r, rot, pulse) {
      const aura = g.createRadialGradient(x, y, 4, x, y, r * 2.5);
      aura.addColorStop(0, `rgba(255,250,235,${0.22 + 0.14 * pulse})`);
      aura.addColorStop(0.55, `rgba(225,220,245,${0.08 + 0.06 * pulse})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = aura;
      g.beginPath();
      g.arc(x, y, r * 2.5, 0, TAU);
      g.fill();

      g.save();
      g.translate(x, y);
      g.rotate(rot);
      for (let i = 0; i < 5; i++) {
        g.rotate(TAU / 5);
        const pg = g.createLinearGradient(0, 0, 0, -r);
        pg.addColorStop(0, '#f5e8c8');
        pg.addColorStop(0.35, '#fffdf6');
        pg.addColorStop(1, 'rgba(255,252,245,0.88)');
        g.fillStyle = pg;
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(-r * 0.28, -r * 0.35, -r * 0.22, -r * 0.85, 0, -r);
        g.bezierCurveTo(r * 0.22, -r * 0.85, r * 0.28, -r * 0.35, 0, 0);
        g.fill();
      }
      g.fillStyle = '#f2d388';
      g.beginPath();
      g.arc(0, 0, r * 0.13, 0, TAU);
      g.fill();
      g.restore();
    }

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      bloomBoost *= Math.pow(0.18, dt);
      const f = focal(w, h);

      const bg = g.createRadialGradient(f.x, f.y, 15, f.x, f.y, Math.max(w, h) * 0.85);
      if (isWhite) {
        bg.addColorStop(0, '#13182d');
        bg.addColorStop(0.6, '#090c18');
        bg.addColorStop(1, '#04050a');
      } else {
        bg.addColorStop(0, '#2a101d');
        bg.addColorStop(0.55, '#150810');
        bg.addColorStop(1, '#070408');
      }
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      const openAmt = 1 + Math.sin(t * 0.9) * 0.06 + breath.level * 0.18 + bloomBoost * 0.15;

      if (isWhite) {
        for (const b of whiteCluster) {
          const bx = f.x + b.dx + Math.sin(t * 0.55 + b.rot) * 6;
          const by = f.y + b.dy + Math.cos(t * 0.65 + b.rot) * 6;
          drawStarJasmine(g, bx, by, 44 * b.s * openAmt, b.rot + Math.sin(t * 0.4 + b.rot) * 0.08, breath.level);
        }
      } else {
        // Multi-ring layered blooming rose/peony
        g.save();
        g.translate(f.x, f.y);
        for (let ring = 3; ring >= 0; ring--) {
          const count = 6 + ring * 2;
          const rad = (34 + ring * 26) * openAmt;
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * TAU + ring * 0.45 + t * (0.06 - ring * 0.01);
            g.save();
            g.rotate(ang);
            const pg = g.createRadialGradient(0, -rad * 0.5, 4, 0, -rad * 0.5, rad);
            pg.addColorStop(0, U.hsl(344 - ring * 4, 78, 72 - ring * 6, 0.62));
            pg.addColorStop(1, U.hsl(332 - ring * 5, 68, 42 - ring * 5, 0.25));
            g.fillStyle = pg;
            g.beginPath();
            g.moveTo(0, 0);
            g.bezierCurveTo(-rad * 0.58, -rad * 0.4, -rad * 0.46, -rad * 1.05, 0, -rad * 1.15);
            g.bezierCurveTo(rad * 0.46, -rad * 1.05, rad * 0.58, -rad * 0.4, 0, 0);
            g.fill();
            g.restore();
          }
        }
        // Golden stamen glow
        const stg = g.createRadialGradient(0, 0, 2, 0, 0, 28);
        stg.addColorStop(0, '#fff3b8');
        stg.addColorStop(0.5, 'rgba(255,196,95,0.65)');
        stg.addColorStop(1, 'rgba(255,196,95,0)');
        g.fillStyle = stg;
        g.beginPath();
        g.arc(0, 0, 28, 0, TAU);
        g.fill();
        g.restore();
      }

      if (Math.random() < 0.16) shedPetals(f.x + U.rand(-60, 60), f.y + U.rand(-50, 50), 1);

      const tgt = ctx.pointer.moved ? ctx.pointer : f;
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.life += dt;
        if (p.life >= p.max) { petals.splice(i, 1); continue; }
        const k = p.life / p.max;
        p.x += (p.vx + Math.sin(t * 1.6 + i) * 20) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        breath.pull(p, tgt.x, tgt.y, dt, 1.3);
        const alpha = Math.sin(k * Math.PI) * (p.isCloud ? 0.22 : 0.72);
        if (p.isCloud) {
          const rad = p.sz * (1.8 + k * 2.2);
          const cg = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad);
          cg.addColorStop(0, `rgba(255,250,236,${alpha})`);
          cg.addColorStop(1, 'rgba(255,250,236,0)');
          g.fillStyle = cg;
          g.beginPath();
          g.arc(p.x, p.y, rad, 0, TAU);
          g.fill();
        } else {
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.fillStyle = isWhite ? `rgba(255,252,240,${alpha})` : U.hsl(p.hue, 76, 76, alpha);
          g.beginPath();
          g.ellipse(0, 0, p.sz * 0.55, p.sz * 0.3, 0, 0, TAU);
          g.fill();
          g.restore();
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 6. sm_velvet — S272 麝香感 / S273 脂粉感                              */
  /* ================================================================== */
  scene('sm_velvet', (ctx) => {
    const isMusk = ctx.params.mode === 'musky';
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 75);

    const breath = makeBreath(ctx, {
      words: isMusk
        ? ['贴肤体温 · 洁净柔软 · 第二层皮肤', '羊绒轻拥 · 温暖隐约体香', '近身才闻见的柔雾 · 安心松弛']
        : ['天鹅绒粉扑 · 鸢尾脂粉 · 干爽绵软', '细密香粉轻落 · 柔雾哑光', '古典化妆台 · 细腻粉感余韵'],
      chord: isMusk ? [53, 60, 67, 69] : [60, 63, 67, 74],
      baseFreq: isMusk ? 260 : 620,
      topFreq: isMusk ? 980 : 2400,
      tint: isMusk ? 'rgba(235,195,168,0.18)' : 'rgba(218,185,222,0.18)',
      ring: isMusk ? 'rgba(252,226,204,0.52)' : 'rgba(242,218,245,0.55)',
    });

    let S = null;
    if (isMusk) {
      S = ctx.shader(AURA_FRAG, {
        scale: 0.6,
        z: 1,
        uniforms: {
          u_c1: [0.09, 0.06, 0.065],
          u_c2: [0.34, 0.24, 0.22],
          u_c3: [0.95, 0.80, 0.70],
          u_inhale: () => breath.level,
          u_speed: 0.16,
        },
      });
    }
    const C = ctx.canvas2d({ z: 2 });

    if (A.ok) {
      const lp = A.filter('lowpass', isMusk ? 580 : 1200, 0.8);
      A.osc('sine', isMusk ? 116.5 : 196, { gain: 0.04, attack: 1.4, dest: lp });
      A.osc('triangle', isMusk ? 174.6 : 293.7, { gain: 0.02, attack: 1.8, dest: lp });
    }

    const dust = [];
    const silk = Array.from({ length: 14 }, (_, i) => ({
      offset: (i / 14) * TAU,
      rad: U.rand(70, 210),
    }));

    function puffPowder(x, y, n = 42) {
      for (let i = 0; i < n; i++) {
        if (dust.length > 720) dust.shift();
        const a = Math.random() * TAU;
        const spd = U.rand(18, 165);
        dust.push({
          x: x + U.rand(-10, 10),
          y: y + U.rand(-10, 10),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 12,
          r: U.rand(2.5, 13),
          hue: U.pick([286, 318, 342, 32]) + U.rand(-8, 8),
          lit: U.rand(74, 90),
          life: 0,
          max: U.rand(3.0, 6.2),
        });
      }
      if (A.ok) {
        A.click({ noise: 'pink', filter: 'bandpass', freq: 2400, q: 1.0, dur: 0.18, gain: 0.095 });
        A.tone(A.mtof(U.pick([72, 75, 79, 82, 86])), { type: 'sine', dur: 0.18, release: 0.65, gain: 0.055, dest: breath.rev });
      }
    }

    if (!isMusk) {
      ctx.after(180, () => {
        const f = focal(C.w, C.h);
        puffPowder(f.x, f.y, 75);
      });
    }

    ctx.on('down', (p) => {
      if (!isMusk) puffPowder(p.x, p.y, 64);
    });
    ctx.on('move', (p) => {
      if (!isMusk && Math.hypot(p.vx, p.vy) > 6 && throt()) puffPowder(p.x, p.y, 16);
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const f = focal(w, h);
      const P = ctx.pointer;

      if (isMusk) {
        if (S && S.ok) g.clearRect(0, 0, w, h);
        else {
          const fb = g.createRadialGradient(f.x, f.y, 20, f.x, f.y, Math.max(w, h) * 0.75);
          fb.addColorStop(0, '#4d3530');
          fb.addColorStop(1, '#120b0c');
          g.fillStyle = fb;
          g.fillRect(0, 0, w, h);
        }
        // Intimate warm silk breathing ribbons clinging near cursor
        const tx = P.moved ? U.lerp(f.x, P.x, 0.55) : f.x;
        const ty = P.moved ? U.lerp(f.y, P.y, 0.55) : f.y;
        const beat = 1 + Math.sin(t * 1.45) * 0.07 + breath.level * 0.18;
        g.save();
        for (const s of silk) {
          const rx = s.rad * beat * (1 + 0.18 * Math.sin(t * 0.6 + s.offset));
          const ry = s.rad * 0.72 * beat;
          g.strokeStyle = `rgba(255,232,216,${0.055 + 0.06 * breath.level})`;
          g.lineWidth = 1.6;
          g.beginPath();
          g.ellipse(tx, ty, rx, ry, t * 0.09 + s.offset, 0, TAU);
          g.stroke();
        }
        const core = g.createRadialGradient(tx, ty, 6, tx, ty, 175 * beat);
        core.addColorStop(0, `rgba(255,236,220,${0.2 + 0.16 * breath.level})`);
        core.addColorStop(0.55, `rgba(232,182,162,${0.09 + 0.08 * breath.level})`);
        core.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = core;
        g.beginPath();
        g.arc(tx, ty, 175 * beat, 0, TAU);
        g.fill();
        g.restore();
      } else {
        const bg = g.createRadialGradient(f.x, f.y, 20, f.x, f.y, Math.max(w, h) * 0.85);
        bg.addColorStop(0, '#241a2b');
        bg.addColorStop(0.6, '#130e18');
        bg.addColorStop(1, '#09070c');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        if (Math.random() < 0.25 && dust.length < 280) {
          dust.push({
            x: f.x + U.rand(-160, 160),
            y: f.y + U.rand(-110, 110),
            vx: U.rand(-12, 12),
            vy: U.rand(-6, 10),
            r: U.rand(4, 14),
            hue: U.pick([295, 326, 30]),
            lit: U.rand(78, 92),
            life: 0,
            max: U.rand(4.0, 7.0),
          });
        }

        const tgt = P.moved ? P : f;
        for (let i = dust.length - 1; i >= 0; i--) {
          const d = dust[i];
          d.life += dt;
          if (d.life >= d.max) { dust.splice(i, 1); continue; }
          const k = d.life / d.max;
          d.vx *= Math.pow(0.06, dt); // high matte powder air-drag
          d.vy = d.vy * Math.pow(0.08, dt) + 5.5 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          breath.pull(d, tgt.x, tgt.y, dt, 1.25);
          const rad = d.r * (0.9 + k * 1.35);
          const alpha = Math.sin(k * Math.PI) * 0.28;
          const dg = g.createRadialGradient(d.x, d.y, 0.5, d.x, d.y, rad);
          dg.addColorStop(0, U.hsl(d.hue, 28, d.lit, alpha));
          dg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = dg;
          g.beginPath();
          g.arc(d.x, d.y, rad, 0, TAU);
          g.fill();
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 7. sm_clean_sparkle — S274 皂感 / S275 醛香                          */
  /* ================================================================== */
  scene('sm_clean_sparkle', (ctx) => {
    const isSoap = ctx.params.mode === 'soapy';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 55);

    const breath = makeBreath(ctx, {
      words: isSoap
        ? ['洁净肥皂 · 虹彩泡沫 · 刚洗过衣物', '清爽微暖皂泡 · 干净安心', '泡沫轻破 · 透亮洁净气息']
        : ['明亮蓬松 · 香槟闪烁 · 熨烫白衬衫', '清脆银白光感 · 蓬松皂洁', '金属气泡微光 · 轻盈升腾'],
      chord: isSoap ? [64, 67, 71, 76] : [72, 76, 79, 83, 86],
      baseFreq: isSoap ? 600 : 1200,
      topFreq: isSoap ? 2200 : 4200,
      tint: isSoap ? 'rgba(170,232,250,0.16)' : 'rgba(235,242,255,0.18)',
      ring: isSoap ? 'rgba(210,248,255,0.6)' : 'rgba(255,252,230,0.7)',
    });

    if (A.ok) {
      A.osc('sine', isSoap ? 196 : 261.6, { gain: 0.02, attack: 1.2 });
      A.osc('sine', isSoap ? 293.7 : 523.25, { gain: 0.014, attack: 1.5 });
    }

    const items = [];
    const pops = [];

    function spawnBubble(x, y, r) {
      if (items.length > 130) return;
      items.push({
        x,
        y,
        vx: U.rand(-22, 22),
        vy: U.rand(-65, -22),
        r: r || U.rand(12, 46),
        hue: U.rand(170, 320),
        wobble: U.rand(0, TAU),
      });
    }

    function spawnFlare(x, y, vx = 0, vy = 0) {
      if (items.length > 260) return;
      items.push({
        x,
        y,
        vx: vx + U.rand(-35, 35),
        vy: vy + U.rand(-95, -30),
        r: U.rand(3, 15),
        life: 0,
        max: U.rand(1.2, 2.8),
        hue: U.pick([46, 200, 215, 52]),
        star: Math.random() < 0.48,
      });
    }

    // Immediate opening population
    for (let i = 0; i < (isSoap ? 26 : 65); i++) {
      const x = C.w * U.rand(0.18, 0.94);
      const y = C.h * U.rand(0.12, 0.92);
      isSoap ? spawnBubble(x, y) : spawnFlare(x, y);
    }

    function popBubble(idx) {
      const b = items[idx];
      items.splice(idx, 1);
      pops.push({ x: b.x, y: b.y, r: b.r * 0.7, max: b.r * 1.75, a: 0.8 });
      if (A.ok) {
        const f = clampF(U.lerp(720, 320, U.clamp(b.r / 50)));
        A.tone(f, { glide: clampF(f * 2.4), glideTime: 0.045, dur: 0.055, release: 0.06, gain: 0.11 });
        A.click({ filter: 'highpass', freq: 3800, dur: 0.015, gain: 0.07 });
      }
    }

    ctx.on('down', (p) => {
      if (isSoap) {
        let hit = false;
        for (let i = items.length - 1; i >= 0; i--) {
          if (Math.hypot(items[i].x - p.x, items[i].y - p.y) < items[i].r + 14) {
            popBubble(i);
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (let i = 0; i < 4; i++) spawnBubble(p.x + U.rand(-20, 20), p.y + U.rand(-20, 20), U.rand(14, 34));
        }
      } else {
        for (let i = 0; i < 20; i++) spawnFlare(p.x + U.rand(-18, 18), p.y + U.rand(-18, 18));
        if (A.ok) {
          A.click({ filter: 'highpass', freq: 5600, dur: 0.08, gain: 0.11 });
          A.tone(A.mtof(U.pick([84, 88, 91, 95, 98])), { type: 'sine', dur: 0.12, release: 0.5, gain: 0.06, dest: breath.rev });
        }
      }
    });

    ctx.on('move', (p) => {
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 7 && throt()) {
        if (isSoap) {
          spawnBubble(p.x, p.y, U.rand(10, 28));
          if (A.ok) A.click({ filter: 'bandpass', freq: 2600, q: 3, dur: 0.018, gain: 0.04 });
        } else {
          for (let i = 0; i < 6; i++) spawnFlare(p.x, p.y, p.vx * 2, p.vy * 2);
          if (A.ok) {
            A.click({ filter: 'highpass', freq: 6200, dur: 0.025, gain: 0.05 });
            if (Math.random() < 0.45) A.tone(A.mtof(U.pick([84, 86, 88, 91, 95])), { type: 'sine', dur: 0.1, release: 0.4, gain: 0.045, dest: breath.rev });
          }
        }
      }
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const f = focal(w, h);
      const tgt = ctx.pointer.moved ? ctx.pointer : f;

      const bg = g.createLinearGradient(0, 0, w, h);
      if (isSoap) {
        bg.addColorStop(0, '#071520');
        bg.addColorStop(0.6, '#0d2333');
        bg.addColorStop(1, '#07131c');
      } else {
        bg.addColorStop(0, '#080c17');
        bg.addColorStop(0.55, '#141d30');
        bg.addColorStop(1, '#090d16');
      }
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      if (isSoap) {
        if (Math.random() < 0.14) spawnBubble(w * U.rand(0.18, 0.94), h + 30);
        for (let i = items.length - 1; i >= 0; i--) {
          const b = items[i];
          b.x += (b.vx + Math.sin(t * 1.4 + b.wobble) * 16) * dt;
          b.y += b.vy * dt;
          breath.pull(b, tgt.x, tgt.y, dt, 1.1);
          if (b.y < -b.r * 2) { items.splice(i, 1); continue; }

          const rx = b.r * (1 + Math.sin(t * 2.5 + b.wobble) * 0.04);
          const ry = b.r * (1 - Math.sin(t * 2.5 + b.wobble) * 0.04);
          // Iridescent thin-film soap bubble rim
          const bgd = g.createRadialGradient(b.x - rx * 0.25, b.y - ry * 0.25, b.r * 0.1, b.x, b.y, b.r);
          bgd.addColorStop(0, 'rgba(255,255,255,0.03)');
          bgd.addColorStop(0.75, U.hsl((b.hue + t * 25) % 360, 82, 76, 0.08));
          bgd.addColorStop(0.93, U.hsl((b.hue + 90 + t * 25) % 360, 88, 78, 0.36));
          bgd.addColorStop(1, U.hsl((b.hue + 190 + t * 25) % 360, 92, 82, 0.58));
          g.fillStyle = bgd;
          g.beginPath();
          g.ellipse(b.x, b.y, rx, ry, 0, 0, TAU);
          g.fill();

          // Specular highlight
          g.fillStyle = 'rgba(255,255,255,0.68)';
          g.beginPath();
          g.ellipse(b.x - rx * 0.35, b.y - ry * 0.36, rx * 0.2, ry * 0.1, -0.6, 0, TAU);
          g.fill();
        }

        for (let i = pops.length - 1; i >= 0; i--) {
          const pp = pops[i];
          pp.r += dt * 110;
          pp.a -= dt * 2.4;
          if (pp.a <= 0) { pops.splice(i, 1); continue; }
          g.strokeStyle = `rgba(225,250,255,${pp.a})`;
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(pp.x, pp.y, pp.r, 0, TAU);
          g.stroke();
        }
      } else {
        // Aldehydic sparkling metallic effervescence + crisp linen light rays
        g.save();
        const ray = g.createRadialGradient(f.x, f.y, 10, f.x, f.y, Math.max(w, h) * 0.55);
        ray.addColorStop(0, `rgba(235,245,255,${0.14 + 0.1 * breath.level})`);
        ray.addColorStop(1, 'rgba(235,245,255,0)');
        g.fillStyle = ray;
        g.fillRect(0, 0, w, h);
        g.restore();

        if (Math.random() < 0.65) spawnFlare(w * U.rand(0.18, 0.94), h * U.rand(0.25, 0.96));
        for (let i = items.length - 1; i >= 0; i--) {
          const s = items[i];
          s.life += dt;
          if (s.life >= s.max) { items.splice(i, 1); continue; }
          const k = s.life / s.max;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          breath.pull(s, tgt.x, tgt.y, dt, 1.4);
          const alpha = Math.sin(k * Math.PI) * 0.92;
          if (s.star) {
            const len = s.r * (0.8 + Math.sin(t * 9 + i) * 0.35);
            g.strokeStyle = U.hsl(s.hue, 45, 92, alpha);
            g.lineWidth = 1.25;
            g.beginPath();
            g.moveTo(s.x - len, s.y); g.lineTo(s.x + len, s.y);
            g.moveTo(s.x, s.y - len); g.lineTo(s.x, s.y + len);
            g.stroke();
            g.fillStyle = `rgba(255,255,255,${alpha})`;
            g.beginPath();
            g.arc(s.x, s.y, 1.8, 0, TAU);
            g.fill();
          } else {
            g.strokeStyle = U.hsl(s.hue, 55, 88, alpha * 0.72);
            g.lineWidth = 1;
            g.beginPath();
            g.arc(s.x, s.y, s.r * 0.55, 0, TAU);
            g.stroke();
          }
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 8. sm_amber_resin — S276 琥珀香 / S277 香脂感 / S281 蜜香 / S283 树脂感 */
  /* ================================================================== */
  scene('sm_amber_resin', (ctx) => {
    const mode = ctx.params.mode || 'amber';
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 80);

    const meta = {
      amber: {
        words: ['甜暖琥珀 · 树脂圆润 · 丝绒包裹', '暖金微光 · 安息香与香草底韵', '厚实温暖 · 融化在怀抱里'],
        chord: [43, 50, 57, 59, 66],
        tint: 'rgba(245,155,55,0.2)',
        ring: 'rgba(255,205,115,0.6)',
      },
      balsamic: {
        words: ['黏稠香脂 · 缓慢拉丝 · 温润甜滑', '深棕树脂 · 醇厚不散的暖甜', '如融化树脂般垂坠包裹'],
        chord: [45, 52, 57, 61],
        tint: 'rgba(185,95,42,0.22)',
        ring: 'rgba(235,165,105,0.55)',
      },
      honey: {
        words: ['浓润花蜜 · 暖金垂滴 · 微带蜂蜡', '琥珀蜜流 · 透亮甜润光泽', '温热巢蜜 · 丰厚花甜气息'],
        chord: [57, 61, 64, 68, 73],
        tint: 'rgba(255,195,50,0.2)',
        ring: 'rgba(255,228,125,0.62)',
      },
      resinous: {
        words: ['松脂与乳香 · 树皮渗泪 · 凝聚深沉', '林木凝脂 · 清苦中带暖意', '凝固的松香珠 · 沉静厚重'],
        chord: [48, 55, 62, 63],
        tint: 'rgba(215,130,45,0.2)',
        ring: 'rgba(250,190,100,0.55)',
      },
    };
    const M = meta[mode];
    const breath = makeBreath(ctx, {
      words: M.words,
      chord: M.chord,
      tint: M.tint,
      ring: M.ring,
      baseFreq: 250,
      topFreq: 1050,
    });

    let S = null;
    if (mode === 'amber') {
      S = ctx.shader(AURA_FRAG, {
        scale: 0.6,
        z: 1,
        uniforms: {
          u_c1: [0.08, 0.04, 0.02],
          u_c2: [0.45, 0.19, 0.05],
          u_c3: [1.0, 0.72, 0.25],
          u_inhale: () => breath.level,
          u_speed: 0.18,
        },
      });
    }
    const C = ctx.canvas2d({ z: 2 });

    if (A.ok) {
      const lp = A.filter('lowpass', 620, 0.9);
      A.osc('sine', mode === 'honey' ? 110 : 92.5, { gain: 0.045, attack: 1.3, dest: lp });
      A.osc('triangle', mode === 'honey' ? 165 : 138.6, { gain: 0.024, attack: 1.6, dest: lp });
    }

    // Mode-specific structures
    const motes = Array.from({ length: 70 }, () => ({
      x: Math.random() * Math.max(800, C.w),
      y: Math.random() * Math.max(600, C.h),
      r: U.rand(2, 7),
      vy: U.rand(-18, -4),
      phase: Math.random() * TAU,
    }));
    const drips = Array.from({ length: 10 }, (_, i) => ({
      nx: 0.18 + i * 0.085,
      len: U.rand(90, 260),
      stretch: 0,
      phase: i * 0.7,
    }));
    const tears = [];
    const barkX = Array.from({ length: 14 }, (_, i) => 0.12 + i * 0.068);

    function addTear(x, y) {
      if (tears.length > 48) tears.shift();
      tears.push({ x, y, r: U.rand(5, 13), vy: U.rand(6, 18), glow: 1, smoke: 0 });
      if (A.ok) {
        const f = mode === 'honey' ? U.rand(520, 740) : mode === 'resinous' ? U.rand(190, 280) : U.rand(260, 420);
        A.tone(f, { type: mode === 'honey' ? 'sine' : 'triangle', glide: f * 0.85, dur: 0.28, release: 0.6, gain: 0.075, dest: breath.rev });
      }
    }

    if (mode === 'resinous' || mode === 'honey') {
      for (let i = 0; i < 12; i++) addTear(C.w * U.rand(0.24, 0.9), C.h * U.rand(0.18, 0.7));
    }

    ctx.on('down', (p) => {
      if (mode === 'resinous' || mode === 'honey') addTear(p.x, p.y);
      else if (mode === 'balsamic' && A.ok) {
        A.tone(185, { type: 'triangle', glide: 138, dur: 0.45, release: 0.7, gain: 0.08, dest: breath.rev });
      }
    });
    ctx.on('move', (p) => {
      if ((mode === 'honey' || mode === 'resinous') && p.down && throt()) addTear(p.x, p.y);
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const f = focal(w, h);
      const P = ctx.pointer;

      if (mode === 'amber') {
        if (S && S.ok) g.clearRect(0, 0, w, h);
        else {
          const fb = g.createRadialGradient(f.x, f.y, 15, f.x, f.y, Math.max(w, h) * 0.78);
          fb.addColorStop(0, '#783c10');
          fb.addColorStop(1, '#120803');
          g.fillStyle = fb;
          g.fillRect(0, 0, w, h);
        }
        // Enveloping molten amber rings + golden inclusions
        const cx = P.moved ? U.lerp(f.x, P.x, 0.35) : f.x;
        const cy = P.moved ? U.lerp(f.y, P.y, 0.35) : f.y;
        for (let k = 0; k < 5; k++) {
          const rad = (75 + k * 54) * (1 + Math.sin(t * 0.7 + k) * 0.05 + breath.level * 0.14);
          g.strokeStyle = `rgba(255,205,110,${0.14 - k * 0.02 + breath.level * 0.08})`;
          g.lineWidth = 2.2 - k * 0.25;
          g.beginPath();
          g.arc(cx, cy, rad, 0, TAU);
          g.stroke();
        }
        for (const m of motes) {
          m.y += m.vy * dt;
          m.x += Math.sin(t + m.phase) * 10 * dt;
          if (m.y < -10) { m.y = h + 10; m.x = Math.random() * w; }
          breath.pull(m, cx, cy, dt, 1.2);
          g.fillStyle = 'rgba(255,222,140,0.55)';
          g.beginPath();
          g.arc(m.x, m.y, m.r * 0.55, 0, TAU);
          g.fill();
        }
      } else if (mode === 'balsamic') {
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#160905');
        bg.addColorStop(0.5, '#261108');
        bg.addColorStop(1, '#0e0604');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Thick glossy syrupy balsam tendrils pulled by pointer
        for (const d of drips) {
          const bx = d.nx * w;
          const dist = Math.abs(P.x - bx);
          if (P.down && dist < 130) {
            d.stretch = U.lerp(d.stretch, U.clamp((P.y - d.len) * (1 - dist / 130), -60, h * 0.55), dt * 4.5);
          } else {
            d.stretch *= Math.pow(0.22, dt);
          }
          const tipY = d.len + Math.sin(t * 0.55 + d.phase) * 26 + d.stretch;
          const tipX = bx + (P.down && dist < 130 ? (P.x - bx) * 0.35 : Math.sin(t * 0.4 + d.phase) * 14);
          const sw = 24 - U.clamp(d.stretch / 35, 0, 12);

          const sg = g.createLinearGradient(bx, 0, tipX, tipY);
          sg.addColorStop(0, '#4a1e0a');
          sg.addColorStop(0.55, '#9e4716');
          sg.addColorStop(1, '#e68c2e');
          g.fillStyle = sg;
          g.beginPath();
          g.moveTo(bx - sw, 0);
          g.quadraticCurveTo(bx - sw * 0.45, tipY * 0.55, tipX - 9, tipY - 12);
          g.arc(tipX, tipY, 13, Math.PI, 0, true);
          g.quadraticCurveTo(bx + sw * 0.45, tipY * 0.55, bx + sw, 0);
          g.closePath();
          g.fill();

          // Glossy wet highlight on droplet
          g.fillStyle = 'rgba(255,232,185,0.5)';
          g.beginPath();
          g.ellipse(tipX - 4, tipY - 3, 3.2, 6, -0.2, 0, TAU);
          g.fill();
        }
      } else if (mode === 'honey') {
        const bg = g.createRadialGradient(f.x, f.y, 10, f.x, f.y, Math.max(w, h) * 0.85);
        bg.addColorStop(0, '#3a2204');
        bg.addColorStop(0.6, '#1a0f03');
        bg.addColorStop(1, '#0a0602');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Translucent warm golden honeycomb lattice
        const hr = 36;
        const dx = hr * 1.5;
        const dy = hr * Math.sqrt(3);
        g.strokeStyle = `rgba(255,205,78,${0.16 + 0.12 * breath.level})`;
        g.lineWidth = 1.6;
        for (let col = -1; col < w / dx + 2; col++) {
          for (let row = -1; row < h / dy + 2; row++) {
            const cx = col * dx;
            const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
            const dist = Math.hypot(cx - f.x, cy - f.y);
            if (dist > Math.max(w, h) * 0.56) continue;
            const glow = Math.exp(-dist / 320);
            g.fillStyle = `rgba(248,176,34,${glow * (0.14 + 0.1 * Math.sin(t + col + row))})`;
            g.beginPath();
            for (let s = 0; s < 6; s++) {
              const a = (s / 6) * TAU;
              const px = cx + Math.cos(a) * (hr - 2);
              const py = cy + Math.sin(a) * (hr - 2);
              s === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
            }
            g.closePath();
            g.fill();
            g.stroke();
          }
        }
        // Dripping golden honey beads
        if (Math.random() < 0.05) addTear(w * U.rand(0.24, 0.9), h * U.rand(0.14, 0.45));
        for (let i = tears.length - 1; i >= 0; i--) {
          const tr = tears[i];
          tr.y += tr.vy * dt;
          if (tr.y > h + 30) { tears.splice(i, 1); continue; }
          const tg = g.createRadialGradient(tr.x - tr.r * 0.3, tr.y - tr.r * 0.3, 1, tr.x, tr.y, tr.r * 1.4);
          tg.addColorStop(0, '#fff3b0');
          tg.addColorStop(0.5, '#f2a418');
          tg.addColorStop(1, 'rgba(180,92,8,0.1)');
          g.fillStyle = tg;
          g.beginPath();
          g.moveTo(tr.x, tr.y - tr.r * 1.9);
          g.bezierCurveTo(tr.x + tr.r, tr.y - tr.r * 0.2, tr.x + tr.r, tr.y + tr.r, tr.x, tr.y + tr.r);
          g.bezierCurveTo(tr.x - tr.r, tr.y + tr.r, tr.x - tr.r, tr.y - tr.r * 0.2, tr.x, tr.y - tr.r * 1.9);
          g.fill();
        }
      } else {
        // Resinous: textured dark conifer bark + glowing amber pine/frankincense resin tears
        const bg = g.createLinearGradient(0, 0, w, 0);
        bg.addColorStop(0, '#0a0705');
        bg.addColorStop(0.55, '#19120c');
        bg.addColorStop(1, '#0b0806');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        for (let i = 0; i < barkX.length; i++) {
          const bx = barkX[i] * w;
          g.strokeStyle = i % 2 ? 'rgba(65,45,30,0.45)' : 'rgba(12,8,5,0.75)';
          g.lineWidth = i % 2 ? 4 : 7;
          g.beginPath();
          for (let y = 0; y <= h; y += 32) {
            const x = bx + (U.noise2(i * 1.7, y * 0.008) - 0.5) * 44;
            y === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();
        }

        if (Math.random() < 0.03) addTear(w * U.rand(0.24, 0.9), h * U.rand(0.18, 0.65));
        for (let i = tears.length - 1; i >= 0; i--) {
          const tr = tears[i];
          tr.y += tr.vy * 0.22 * dt; // very slow viscous pine ooze
          tr.smoke += dt;
          if (tr.y > h + 20) { tears.splice(i, 1); continue; }
          // Rising frankincense resin wisp
          g.strokeStyle = `rgba(240,210,165,${0.14 + 0.14 * breath.level})`;
          g.lineWidth = 2;
          g.beginPath();
          for (let s = 0; s < 7; s++) {
            const sx = tr.x + Math.sin(t * 1.2 + i + s * 0.6) * (4 + s * 2.5);
            const sy = tr.y - s * 14;
            s === 0 ? g.moveTo(sx, sy) : g.lineTo(sx, sy);
          }
          g.stroke();
          // Glowing crystallized resin tear
          const rg = g.createRadialGradient(tr.x - 2, tr.y - 2, 1, tr.x, tr.y, tr.r * 2.2);
          rg.addColorStop(0, '#ffe9a3');
          rg.addColorStop(0.4, '#e6841c');
          rg.addColorStop(1, 'rgba(220,105,20,0)');
          g.fillStyle = rg;
          g.beginPath();
          g.arc(tr.x, tr.y, tr.r * 2.2, 0, TAU);
          g.fill();
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 9. sm_gourmand — S278 奶香感 / S279 美食调 / S280 香草香              */
  /* ================================================================== */
  scene('sm_gourmand', (ctx) => {
    const mode = ctx.params.mode || 'lactonic';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 85);

    const cfg = {
      lactonic: {
        bg: ['#161211', '#261e1a'],
        words: ['温热奶泡 · 椰奶熟桃 · 圆润柔滑', '丝滑乳脂感 · 温柔无棱角', '蓬松奶雾 · 柔暖轻贴'],
        chord: [60, 64, 67, 71, 74],
        tint: 'rgba(252,238,220,0.18)',
        ring: 'rgba(255,246,232,0.58)',
      },
      gourmand: {
        bg: ['#140a07', '#29150d'],
        words: ['焦糖与可可 · 刚出炉甜点暖香', '融化巧克力 · 焦糖微脆甜意', '烘焙暖气 · 可口绵甜联想'],
        chord: [53, 57, 60, 64, 67],
        tint: 'rgba(235,158,82,0.2)',
        ring: 'rgba(255,212,148,0.6)',
      },
      vanilla: {
        bg: ['#130e07', '#261b0c'],
        words: ['香草荚 · 细密黑籽 · 柔和暖甜', '奶油烘焙余温 · 绵长温柔', '马达加斯加香草 · 丝绒甜暖'],
        chord: [55, 62, 66, 69, 74],
        tint: 'rgba(252,216,135,0.2)',
        ring: 'rgba(255,232,168,0.6)',
      },
    };
    const M = cfg[mode];
    const breath = makeBreath(ctx, {
      words: M.words,
      chord: M.chord,
      tint: M.tint,
      ring: M.ring,
      baseFreq: 280,
      topFreq: 1150,
    });

    if (A.ok) {
      const lp = A.filter('lowpass', 720, 0.7);
      A.osc('sine', mode === 'gourmand' ? 110 : 130.8, { gain: 0.038, attack: 1.2, dest: lp });
      A.osc('triangle', mode === 'gourmand' ? 164.8 : 196, { gain: 0.02, attack: 1.5, dest: lp });
    }

    let swirlVel = 0;
    const sparks = [];
    const specks = Array.from({ length: 120 }, () => ({
      ang: Math.random() * TAU,
      rad: U.rand(25, 240),
      spd: U.rand(0.12, 0.36),
      sz: U.rand(1.2, 3.0),
    }));

    ctx.on('move', (p) => {
      const spd = Math.hypot(p.vx, p.vy);
      swirlVel = U.clamp(swirlVel + spd * 0.015, 0, 2.2);
      if (spd > 8 && throt()) {
        sparks.push({ x: p.x, y: p.y, vx: p.vx * 1.6, vy: p.vy * 1.6 - 24, r: U.rand(6, 22), life: 0, max: U.rand(1.8, 3.4) });
        if (A.ok) {
          const n = U.pick(M.chord) + 12;
          A.tone(A.mtof(n), { type: 'sine', dur: 0.22, release: 0.65, gain: 0.048, dest: breath.rev });
        }
      }
    });
    ctx.on('down', (p) => {
      for (let i = 0; i < 10; i++) {
        sparks.push({ x: p.x + U.rand(-24, 24), y: p.y + U.rand(-24, 24), vx: U.rand(-30, 30), vy: U.rand(-45, -12), r: U.rand(10, 28), life: 0, max: U.rand(2.0, 3.8) });
      }
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      swirlVel *= Math.pow(0.25, dt);
      const f = focal(w, h);
      const cx = ctx.pointer.moved ? U.lerp(f.x, ctx.pointer.x, 0.22) : f.x;
      const cy = ctx.pointer.moved ? U.lerp(f.y, ctx.pointer.y, 0.22) : f.y;

      const bg = g.createRadialGradient(cx, cy, 18, cx, cy, Math.max(w, h) * 0.82);
      bg.addColorStop(0, M.bg[1]);
      bg.addColorStop(1, M.bg[0]);
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      if (mode === 'lactonic') {
        // Silky swirling steamed milk & soft peach cream ribbons
        const arms = 6;
        for (let a = 0; a < arms; a++) {
          g.beginPath();
          for (let s = 0; s <= 44; s++) {
            const u = s / 44;
            const ang = (a / arms) * TAU + u * 3.6 + t * (0.45 + swirlVel * 0.35);
            const r = u * Math.min(w, h) * (0.36 + 0.06 * breath.level);
            const px = cx + Math.cos(ang) * r;
            const py = cy + Math.sin(ang) * r * 0.82;
            s === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
          }
          g.strokeStyle = a % 2 ? 'rgba(255,248,236,0.22)' : 'rgba(252,212,190,0.16)';
          g.lineWidth = 22 - a * 1.4;
          g.lineCap = 'round';
          g.stroke();
        }
        const foam = g.createRadialGradient(cx, cy, 4, cx, cy, 120);
        foam.addColorStop(0, 'rgba(255,250,242,0.48)');
        foam.addColorStop(1, 'rgba(255,250,242,0)');
        g.fillStyle = foam;
        g.beginPath();
        g.arc(cx, cy, 120, 0, TAU);
        g.fill();
      } else if (mode === 'gourmand') {
        // Marbled molten chocolate & glossy golden caramel ribbons
        for (let i = 0; i < 8; i++) {
          g.beginPath();
          for (let y = h + 20; y >= -20; y -= 24) {
            const x = cx + (i - 3.5) * 58 + Math.sin(y * 0.009 - t * (0.9 + swirlVel * 0.3) + i * 0.9) * (42 + swirlVel * 18);
            y === h + 20 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.strokeStyle = i % 2 ? 'rgba(232,148,54,0.28)' : 'rgba(92,42,20,0.52)';
          g.lineWidth = i % 2 ? 14 : 26;
          g.lineCap = 'round';
          g.stroke();
        }
        // Caramelized sugar sparkles
        for (let i = 0; i < 36; i++) {
          const sx = cx + Math.sin(i * 19.3 + t * 0.35) * 230;
          const sy = (h - ((t * 28 + i * 37) % (h + 40)));
          g.fillStyle = `rgba(255,222,148,${0.35 + 0.35 * Math.sin(t * 4 + i)})`;
          g.beginPath();
          g.arc(sx, sy, 2.2, 0, TAU);
          g.fill();
        }
      } else {
        // Vanilla: velvety golden custard mist + slender dark vanilla pods + speckled seeds
        const halo = g.createRadialGradient(cx, cy, 10, cx, cy, 260 * (1 + breath.level * 0.2));
        halo.addColorStop(0, 'rgba(255,224,145,0.34)');
        halo.addColorStop(0.55, 'rgba(235,182,88,0.12)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(cx, cy, 260 * (1 + breath.level * 0.2), 0, TAU);
        g.fill();

        // Three curved ebony vanilla bean pods
        g.save();
        g.translate(cx, cy);
        for (let p = 0; p < 3; p++) {
          g.save();
          g.rotate(-0.45 + p * 0.34 + Math.sin(t * 0.5 + p) * 0.04);
          g.strokeStyle = '#24140a';
          g.lineWidth = 9 - p;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(-110, 26 * (p - 1));
          g.quadraticCurveTo(0, -34 + p * 16, 118, 12 * (p - 1));
          g.stroke();
          g.strokeStyle = 'rgba(245,205,125,0.45)';
          g.lineWidth = 1.6;
          g.stroke();
          g.restore();
        }
        g.restore();

        // Drifting speckled dark vanilla seeds inside golden glow
        for (const sp of specks) {
          sp.ang += sp.spd * (1 + breath.level * 0.8) * dt;
          const r = sp.rad * (1 - breath.level * 0.25);
          const sx = cx + Math.cos(sp.ang) * r;
          const sy = cy + Math.sin(sp.ang) * r * 0.72;
          g.fillStyle = 'rgba(34,18,8,0.72)';
          g.beginPath();
          g.arc(sx, sy, sp.sz, 0, TAU);
          g.fill();
        }
      }

      // Warm rising dessert/milk steam puffs
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.max) { sparks.splice(i, 1); continue; }
        const k = s.life / s.max;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        breath.pull(s, cx, cy, dt, 1.2);
        const rad = s.r * (1 + k * 1.8);
        const alpha = Math.sin(k * Math.PI) * 0.24;
        const sg = g.createRadialGradient(s.x, s.y, 1, s.x, s.y, rad);
        sg.addColorStop(0, mode === 'lactonic' ? `rgba(255,250,242,${alpha})` : `rgba(255,212,140,${alpha})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sg;
        g.beginPath();
        g.arc(s.x, s.y, rad, 0, TAU);
        g.fill();
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 10. sm_wood_leather — S282 木质调 / S286 皮革调                       */
  /* ================================================================== */
  scene('sm_wood_leather', (ctx) => {
    const isWood = ctx.params.mode === 'woody';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 75);

    const breath = makeBreath(ctx, {
      words: isWood
        ? ['雪松与檀木 · 干爽年轮 · 沉稳温厚', '削木清香 · 细腻木纹呼吸', '林间干木 · 克制而踏实']
        : ['柔韧鞣革 · 干燥微烟 · 沉厚贴手', '鞍革纹理 · 桦木焦油轻韵', '旧皮夹克 · 干爽温暖质地'],
      chord: isWood ? [45, 52, 57, 64] : [43, 50, 55, 62],
      baseFreq: isWood ? 260 : 210,
      topFreq: isWood ? 960 : 820,
      tint: isWood ? 'rgba(185,132,78,0.18)' : 'rgba(135,78,48,0.22)',
      ring: isWood ? 'rgba(235,192,140,0.52)' : 'rgba(210,152,110,0.5)',
    });

    if (A.ok) {
      const lp = A.filter('lowpass', 480, 0.8);
      A.osc('sine', isWood ? 110 : 82.4, { gain: 0.04, attack: 1.3, dest: lp });
      A.osc('triangle', isWood ? 165 : 123.5, { gain: 0.02, attack: 1.6, dest: lp });
    }

    // Pre-generate leather pebble dots or wood dust motes
    const rng = U.seeded(isWood ? 282 : 286);
    const pebbles = isWood
      ? []
      : Array.from({ length: 340 }, () => ({
          nx: rng(),
          ny: rng(),
          r: U.rand(5, 13),
          shade: U.rand(-0.18, 0.18),
        }));
    const motes = Array.from({ length: 65 }, () => ({
      x: rng() * Math.max(900, C.w),
      y: rng() * Math.max(700, C.h),
      r: U.rand(1.5, 4.5),
      vy: U.rand(-20, -6),
      phase: rng() * TAU,
    }));
    let crease = 0;

    ctx.on('move', (p) => {
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 6 && throt()) {
        if (isWood) {
          if (A.ok) {
            const f = A.mtof(U.pick([57, 60, 62, 64, 67, 69]));
            A.tone(f, { type: 'triangle', dur: 0.06, release: 0.16, gain: 0.065, dest: breath.rev });
          }
        } else {
          crease = Math.min(1, crease + 0.35);
          if (A.ok) A.click({ noise: 'brown', filter: 'bandpass', freq: clampF(360 + spd * 18), q: 1.4, dur: 0.12, gain: 0.11 });
        }
      }
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      crease *= Math.pow(0.15, dt);
      const f = focal(w, h);
      const lx = ctx.pointer.moved ? ctx.pointer.x : f.x + Math.sin(t * 0.45) * 90;
      const ly = ctx.pointer.moved ? ctx.pointer.y : f.y + Math.cos(t * 0.35) * 50;

      if (isWood) {
        const bg = g.createRadialGradient(lx, ly, 20, lx, ly, Math.max(w, h) * 0.85);
        bg.addColorStop(0, '#3a2515');
        bg.addColorStop(0.55, '#1c110a');
        bg.addColorStop(1, '#0b0704');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Organic cedar/sandalwood woodgrain contours
        const rings = 34;
        for (let r = 0; r < rings; r++) {
          const baseY = (r / (rings - 1)) * h;
          const prox = Math.exp(-Math.abs(baseY - ly) / 260);
          g.strokeStyle = U.hsl(28 + (r % 3) * 3, 46, 26 + prox * 24, 0.42 + prox * 0.35);
          g.lineWidth = 1.6 + (r % 4 === 0 ? 1.5 : 0);
          g.beginPath();
          for (let x = 0; x <= w; x += 22) {
            const warp = (U.noise2(x * 0.0035, r * 0.18 + t * 0.04) - 0.5) * 95;
            const knot = Math.exp(-Math.hypot(x - f.x, baseY - f.y) / 140) * 34 * Math.sin(r * 0.45);
            const y = baseY + warp + knot;
            x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();
        }
      } else {
        const bg = g.createRadialGradient(lx, ly, 25, lx, ly, Math.max(w, h) * 0.78);
        bg.addColorStop(0, '#381f14');
        bg.addColorStop(0.55, '#1b0e09');
        bg.addColorStop(1, '#090504');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Supple pebbled leather grain reacting to pointer light & flex
        for (const pb of pebbles) {
          const x = pb.nx * w;
          const y = pb.ny * h;
          const d = Math.hypot(x - lx, y - ly);
          const lit = Math.exp(-d / 280);
          const flex = (breath.level + crease) * Math.exp(-d / 160) * 8;
          const px = x + ((x - lx) / (d + 40)) * flex;
          const py = y + ((y - ly) / (d + 40)) * flex;
          g.fillStyle = U.hsl(22, 42, 12 + lit * 18 + pb.shade * 12, 0.75);
          g.beginPath();
          g.ellipse(px, py, pb.r * 1.1, pb.r * 0.85, pb.shade * 3, 0, TAU);
          g.fill();
          if (lit > 0.25) {
            g.strokeStyle = `rgba(235,180,138,${lit * 0.28})`;
            g.lineWidth = 1;
            g.stroke();
          }
        }
        // Subtle leather fold shadow curves
        g.strokeStyle = `rgba(0,0,0,${0.32 + 0.18 * breath.level})`;
        g.lineWidth = 18;
        g.beginPath();
        g.moveTo(lx - 180, ly - 90);
        g.quadraticCurveTo(lx, ly + 25 + breath.level * 22, lx + 210, ly - 40);
        g.stroke();
      }

      // Fine floating wood-shaving motes / dry leather smoke wisps
      for (const m of motes) {
        m.y += m.vy * dt;
        m.x += Math.sin(t * 0.9 + m.phase) * 14 * dt;
        if (m.y < -10) { m.y = h + 10; m.x = Math.random() * w; }
        breath.pull(m, lx, ly, dt, 1.2);
        g.fillStyle = isWood ? 'rgba(245,205,145,0.42)' : 'rgba(205,175,155,0.22)';
        g.beginPath();
        g.arc(m.x, m.y, isWood ? m.r : m.r * 3.5, 0, TAU);
        g.fill();
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 11. sm_smoke_incense — S284 焚香调 / S285 烟熏感                      */
  /* ================================================================== */
  scene('sm_smoke_incense', (ctx) => {
    const isIncense = ctx.params.mode === 'incense';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 65);

    const breath = makeBreath(ctx, {
      words: isIncense
        ? ['一缕青烟 · 乳香沉静 · 禅意幽远', '细烟袅袅 · 温暖树脂静谧氛围', '心随烟定 · 干燥木香与清烟']
        : ['木火余烬 · 烘烤炭香 · 深暗轻烟', '篝火余温 · 焦木与烟雾质感', '微呛烟熏 · 浓烈深邃暗调'],
      chord: isIncense ? [57, 64, 69, 76] : [45, 50, 52, 57],
      baseFreq: isIncense ? 380 : 220,
      topFreq: isIncense ? 1400 : 880,
      tint: isIncense ? 'rgba(165,185,220,0.16)' : 'rgba(220,105,45,0.2)',
      ring: isIncense ? 'rgba(210,225,248,0.5)' : 'rgba(255,155,85,0.55)',
    });

    if (A.ok) {
      if (isIncense) {
        // Serene singing-bowl harmonic drone
        A.osc('sine', 220, { gain: 0.032, attack: 1.6 });
        A.osc('sine', 441.4, { gain: 0.015, attack: 2.0 });
        A.osc('sine', 659.2, { gain: 0.008, attack: 2.4 });
      } else {
        A.noise('brown', { gain: 0.06, filter: 'lowpass', freq: 340, q: 0.7 });
        A.osc('sine', 73.4, { gain: 0.035, attack: 1.2 });
      }
    }

    // Incense silk smoke ribbon nodes
    const ribbon = Array.from({ length: 90 }, (_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, age: i / 90 }));
    let ribbonInit = false;
    // Smoky fire puffs & ember sparks
    const puffs = [];
    const sparks = [];
    let stoke = 0;

    function crackle(loud = false) {
      if (!A.ok) return;
      A.click({ filter: 'bandpass', freq: clampF(U.rand(1800, 4800)), q: 2.4, dur: U.rand(0.012, 0.032), gain: loud ? 0.18 : 0.08 });
    }

    ctx.on('down', (p) => {
      if (isIncense) {
        if (A.ok) A.tone(440, { type: 'sine', attack: 0.08, dur: 1.2, release: 2.2, gain: 0.08, dest: breath.rev });
      } else {
        stoke = 1;
        crackle(true);
        for (let i = 0; i < 18; i++) {
          sparks.push({ x: p.x + U.rand(-40, 40), y: Math.max(p.y, C.h * 0.55), vx: U.rand(-55, 55), vy: U.rand(-180, -65), life: 0, max: U.rand(1.2, 2.8) });
        }
      }
    });
    ctx.on('move', (p) => {
      if (!isIncense && Math.hypot(p.vx, p.vy) > 10 && throt()) {
        stoke = Math.min(1, stoke + 0.35);
        crackle(false);
      }
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      stoke *= Math.pow(0.18, dt);
      const P = ctx.pointer;

      if (isIncense) {
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#05070d');
        bg.addColorStop(0.6, '#0b0f1a');
        bg.addColorStop(1, '#07080e');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        const tipX = w >= 900 ? w * 0.62 : w * 0.56;
        const tipY = h * 0.78;
        if (!ribbonInit) {
          ribbon.forEach((n, i) => { n.x = tipX; n.y = tipY - i * 6; });
          ribbonInit = true;
        }

        // Slender incense stick + breathing ember tip
        g.strokeStyle = '#36271d';
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(tipX + 125, h + 12);
        g.lineTo(tipX, tipY);
        g.stroke();

        const eg = g.createRadialGradient(tipX, tipY, 1, tipX, tipY, 16 + breath.level * 10);
        eg.addColorStop(0, '#fff2c2');
        eg.addColorStop(0.35, '#ff6824');
        eg.addColorStop(1, 'rgba(255,80,20,0)');
        g.fillStyle = eg;
        g.beginPath();
        g.arc(tipX, tipY, 16 + breath.level * 10, 0, TAU);
        g.fill();

        // Advect smoke ribbon smoothly upward with calligraphic curl & pointer breeze
        ribbon[0].x = tipX;
        ribbon[0].y = tipY - 4;
        for (let i = ribbon.length - 1; i >= 1; i--) {
          const prev = ribbon[i - 1];
          const cur = ribbon[i];
          const u = i / ribbon.length;
          cur.x = U.lerp(cur.x, prev.x, Math.min(1, dt * 16));
          cur.y = U.lerp(cur.y, prev.y - 6.8, Math.min(1, dt * 16));
          cur.x += Math.sin(t * 1.45 - u * 6.5) * (0.2 + u * 2.4) * 32 * dt;
          if (P.moved) {
            const d = Math.hypot(cur.x - P.x, cur.y - P.y);
            if (d < 150) cur.x += P.vx * (1 - d / 150) * 0.55;
          }
          if (breath.level > 0.02) breath.pull(cur, P.moved ? P.x : tipX, P.moved ? P.y : h * 0.35, dt, 0.85 * u);
        }

        // Draw 3 delicate offset silk filaments for translucent laminar volume
        for (let strand = -1; strand <= 1; strand++) {
          for (let i = 1; i < ribbon.length; i++) {
            const u = i / ribbon.length;
            const a = ribbon[i - 1], b = ribbon[i];
            const spread = strand * (u * u * 34);
            const alpha = Math.sin(u * Math.PI) * (strand === 0 ? 0.34 : 0.16) * (1 + breath.level * 0.45);
            g.strokeStyle = `rgba(205,220,242,${alpha})`;
            g.lineWidth = 1.6 + u * 18;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(a.x + spread, a.y);
            g.lineTo(b.x + spread * 1.04, b.y);
            g.stroke();
          }
        }
      } else {
        // Smoky: charred hearth embers + dark billowing woodfire smoke + orange sparks
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070607');
        bg.addColorStop(0.65, '#140c0a');
        bg.addColorStop(1, '#26110a');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Glowing charred embers along lower right/bottom
        const ex = w >= 900 ? w * 0.62 : w * 0.52;
        const ey = h * 0.86;
        const glowR = 230 + stoke * 90 + breath.level * 50;
        const eg = g.createRadialGradient(ex, ey, 10, ex, ey, glowR);
        eg.addColorStop(0, `rgba(255,112,36,${0.48 + stoke * 0.3})`);
        eg.addColorStop(0.45, `rgba(195,58,18,${0.2 + stoke * 0.15})`);
        eg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = eg;
        g.beginPath();
        g.arc(ex, ey, glowR, 0, TAU);
        g.fill();

        if (Math.random() < 0.04) crackle(false);
        if (Math.random() < 0.42 + stoke * 0.4 && puffs.length < 95) {
          puffs.push({
            x: ex + U.rand(-140, 140),
            y: ey + U.rand(-20, 20),
            vx: U.rand(-22, 22),
            vy: U.rand(-75, -35),
            r: U.rand(26, 66),
            life: 0,
            max: U.rand(3.2, 5.8),
          });
        }
        if (Math.random() < 0.35 + stoke * 0.6 && sparks.length < 110) {
          sparks.push({ x: ex + U.rand(-120, 120), y: ey, vx: U.rand(-28, 28), vy: U.rand(-130, -55), life: 0, max: U.rand(1.4, 3.0) });
        }

        const tgt = P.moved ? P : focal(w, h);
        for (let i = puffs.length - 1; i >= 0; i--) {
          const pf = puffs[i];
          pf.life += dt;
          if (pf.life >= pf.max) { puffs.splice(i, 1); continue; }
          const k = pf.life / pf.max;
          pf.x += (pf.vx + Math.sin(t + i) * 20) * dt;
          pf.y += pf.vy * dt;
          breath.pull(pf, tgt.x, tgt.y, dt, 1.1);
          const rad = pf.r * (0.8 + k * 2.2);
          const alpha = Math.sin(k * Math.PI) * 0.24;
          const sg = g.createRadialGradient(pf.x, pf.y, 4, pf.x, pf.y, rad);
          sg.addColorStop(0, k < 0.35 ? `rgba(180,95,55,${alpha})` : `rgba(88,82,84,${alpha})`);
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = sg;
          g.beginPath();
          g.arc(pf.x, pf.y, rad, 0, TAU);
          g.fill();
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          if (sp.life >= sp.max) { sparks.splice(i, 1); continue; }
          const k = sp.life / sp.max;
          sp.x += (sp.vx + Math.sin(t * 5 + i) * 30) * dt;
          sp.y += sp.vy * dt;
          g.fillStyle = `rgba(255,${Math.floor(190 - k * 120)},65,${1 - k})`;
          g.beginPath();
          g.arc(sp.x, sp.y, 2.2 * (1 - k * 0.5), 0, TAU);
          g.fill();
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 12. sm_tea — S287 茶香调 (interactive Green Tea vs Roasted Oolong)   */
  /* ================================================================== */
  scene('sm_tea', (ctx) => {
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 85);

    let teaType = 'green'; // 'green' | 'oolong'
    const hud = mountHud(ctx, `
      <button class="sm_pill sm_on" data-t="green">清透绿茶</button>
      <button class="sm_pill" data-t="oolong">焙火乌龙</button>
    `);

    const breath = makeBreath(ctx, {
      words: ['清透茶汤 · 嫩叶舒展 · 微苦回清', '焙火茶韵 · 温润茶烟 · 克制有层次', '瓷杯热气 · 叶香袅袅'],
      chord: [62, 69, 74, 76],
      baseFreq: 420,
      topFreq: 1650,
      tint: 'rgba(165,205,145,0.16)',
      ring: 'rgba(225,245,200,0.52)',
    });

    const scales = {
      green: [62, 64, 67, 69, 74, 76, 79],
      oolong: [55, 57, 60, 62, 67, 69, 72],
    };

    if (A.ok) {
      A.noise('pink', { gain: 0.024, filter: 'bandpass', freq: 950, q: 1.2 });
      A.osc('sine', 146.8, { gain: 0.022, attack: 1.2 });
    }

    const leaves = Array.from({ length: 16 }, (_, i) => ({
      ang: (i / 16) * TAU,
      rad: U.rand(24, 138),
      rot: Math.random() * TAU,
      curl: U.rand(0.25, 0.85),
      sz: U.rand(18, 34),
      spd: U.rand(0.08, 0.24),
    }));
    const ripples = [];
    const steam = [];
    let stir = 0;

    if (hud) {
      hud.querySelectorAll('.sm_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          teaType = btn.dataset.t;
          hud.querySelectorAll('.sm_pill').forEach((b) => b.classList.toggle('sm_on', b === btn));
          ctx.caption(teaType === 'green' ? '绿茶 · 清透嫩叶与微苦回清' : '乌龙 · 琥珀茶汤与温暖焙火香', 2000);
          if (A.ok) A.pluck(A.mtof(scales[teaType][4]), { gain: 0.1, dur: 1.5, bright: teaType === 'green' ? 0.72 : 0.4, dest: breath.rev });
        });
      });
    }

    ctx.on('down', (p) => {
      ripples.push({ x: p.x, y: p.y, r: 4, max: 130, a: 0.65 });
      if (A.ok) A.pluck(A.mtof(U.pick(scales[teaType])), { gain: 0.1, dur: 1.5, bright: teaType === 'green' ? 0.7 : 0.38, dest: breath.rev });
    });
    ctx.on('move', (p) => {
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 6) {
        stir = U.clamp(stir + spd * 0.015, 0, 2.0);
        if (throt()) {
          ripples.push({ x: p.x, y: p.y, r: 4, max: 75, a: 0.4 });
          if (A.ok && spd > 12) A.pluck(A.mtof(U.pick(scales[teaType])), { gain: 0.06, dur: 1.1, bright: teaType === 'green' ? 0.68 : 0.36, dest: breath.rev });
        }
      }
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      stir *= Math.pow(0.3, dt);
      const f = focal(w, h);
      const cupR = Math.min(w, h) * 0.27;
      const isG = teaType === 'green';

      const bg = g.createRadialGradient(f.x, f.y, cupR * 0.2, f.x, f.y, Math.max(w, h) * 0.85);
      bg.addColorStop(0, isG ? '#142417' : '#26170c');
      bg.addColorStop(1, '#060807');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Porcelain cup rim & luminous tea liquor
      const liq = g.createRadialGradient(f.x - cupR * 0.15, f.y - cupR * 0.15, 10, f.x, f.y, cupR);
      if (isG) {
        liq.addColorStop(0, 'rgba(182,218,125,0.44)');
        liq.addColorStop(0.7, 'rgba(84,132,76,0.34)');
        liq.addColorStop(1, 'rgba(32,56,36,0.55)');
      } else {
        liq.addColorStop(0, 'rgba(236,162,72,0.48)');
        liq.addColorStop(0.7, 'rgba(156,78,24,0.38)');
        liq.addColorStop(1, 'rgba(56,26,10,0.58)');
      }
      g.fillStyle = liq;
      g.beginPath();
      g.arc(f.x, f.y, cupR, 0, TAU);
      g.fill();

      g.strokeStyle = 'rgba(240,234,220,0.28)';
      g.lineWidth = 3;
      g.stroke();

      // Unfurling tea leaves drifting inside the liquor
      for (const lf of leaves) {
        lf.ang += (lf.spd + stir * 0.55) * dt;
        lf.rot += (0.2 + stir * 0.6) * dt;
        const r = Math.min(lf.rad, cupR * 0.78);
        const lx = f.x + Math.cos(lf.ang) * r;
        const ly = f.y + Math.sin(lf.ang) * r;
        const unfurl = 0.7 + 0.3 * Math.sin(t * 0.45 + lf.ang) + breath.level * 0.25;
        g.save();
        g.translate(lx, ly);
        g.rotate(lf.rot);
        g.fillStyle = isG ? 'rgba(92,158,76,0.72)' : 'rgba(110,64,28,0.78)';
        g.beginPath();
        g.moveTo(-lf.sz * 0.5, 0);
        g.quadraticCurveTo(0, -lf.sz * 0.34 * unfurl, lf.sz * 0.55, 0);
        g.quadraticCurveTo(0, lf.sz * 0.34 * unfurl, -lf.sz * 0.5, 0);
        g.fill();
        g.restore();
      }

      // Tea ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * 44;
        rp.a -= dt * 0.55;
        if (rp.a <= 0) { ripples.splice(i, 1); continue; }
        g.strokeStyle = isG ? `rgba(215,245,190,${rp.a * 0.45})` : `rgba(255,215,150,${rp.a * 0.45})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(rp.x, rp.y, rp.r, 0, TAU);
        g.stroke();
      }

      // Graceful rising tea steam wisps
      if (Math.random() < 0.34 && steam.length < 95) {
        steam.push({
          x: f.x + U.rand(-cupR * 0.6, cupR * 0.6),
          y: f.y + U.rand(-cupR * 0.3, cupR * 0.3),
          vy: U.rand(-45, -24),
          r: U.rand(16, 42),
          life: 0,
          max: U.rand(2.8, 5.2),
        });
      }
      const tgt = ctx.pointer.moved ? ctx.pointer : f;
      for (let i = steam.length - 1; i >= 0; i--) {
        const s = steam[i];
        s.life += dt;
        if (s.life >= s.max) { steam.splice(i, 1); continue; }
        const k = s.life / s.max;
        s.x += Math.sin(t * 1.4 + i) * 18 * dt;
        s.y += s.vy * dt;
        breath.pull(s, tgt.x, tgt.y, dt, 1.3);
        const rad = s.r * (0.8 + k * 1.7);
        const alpha = Math.sin(k * Math.PI) * (0.14 + 0.1 * breath.level);
        const sg = g.createRadialGradient(s.x, s.y, 1, s.x, s.y, rad);
        sg.addColorStop(0, isG ? `rgba(225,248,220,${alpha})` : `rgba(255,232,195,${alpha})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sg;
        g.beginPath();
        g.arc(s.x, s.y, rad, 0, TAU);
        g.fill();
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 13. sm_crystal_spice — S288 辛香调 (warm angular) / S292 矿物感 (cold) */
  /* ================================================================== */
  scene('sm_crystal_spice', (ctx) => {
    const isSpicy = ctx.params.mode === 'spicy';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 60);

    const breath = makeBreath(ctx, {
      words: isSpicy
        ? ['黑胡椒 · 肉桂豆蔻 · 暖而有棱角', '辛香微刺 · 温热辛辣芳香', '碾碎香料粒 · 锐利暖光迸发']
        : ['冷硬干石 · 盐霜微咸 · 矿物空气', '石英棱面 · 清冽微冷抽象感', '燧石与海盐 · 锐利干净石息'],
      chord: isSpicy ? [52, 56, 59, 65] : [64, 71, 76, 81],
      baseFreq: isSpicy ? 560 : 1050,
      topFreq: isSpicy ? 2400 : 3800,
      tint: isSpicy ? 'rgba(235,88,42,0.2)' : 'rgba(165,198,228,0.18)',
      ring: isSpicy ? 'rgba(255,168,82,0.62)' : 'rgba(215,238,255,0.6)',
    });

    if (A.ok) {
      A.osc(isSpicy ? 'triangle' : 'sine', isSpicy ? 164.8 : 246.9, { gain: 0.022, attack: 1.2 });
      if (!isSpicy) A.noise('white', { gain: 0.014, filter: 'highpass', freq: 4200, q: 1.2 });
    }

    const shards = [];
    const rng = U.seeded(isSpicy ? 288 : 292);
    for (let i = 0; i < 22; i++) {
      shards.push({
        dx: U.rand(-210, 210),
        dy: U.rand(-150, 150),
        r: U.rand(16, 46),
        sides: isSpicy ? U.pick([3, 4, 8]) : U.pick([5, 6, 7]),
        rot: rng() * TAU,
        vr: U.rand(-0.22, 0.22),
        glint: 0,
      });
    }
    const sparks = [];
    const rings = [];

    function crack(x, y, count = 16) {
      rings.push({ x, y, r: 6, max: isSpicy ? 140 : 105, a: 0.85 });
      for (let i = 0; i < count; i++) {
        if (sparks.length > 260) break;
        const a = Math.random() * TAU;
        const spd = U.rand(70, 240);
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, len: U.rand(5, 16), life: 0, max: U.rand(0.65, 1.6) });
      }
      if (A.ok) {
        if (isSpicy) {
          A.click({ filter: 'bandpass', freq: U.rand(2200, 4200), q: 2.5, dur: 0.026, gain: 0.14 });
          // Spiced Hijaz-flavored pluck
          const f = A.mtof(U.pick([64, 65, 68, 69, 71, 76]));
          A.pluck(f, { gain: 0.09, dur: 0.9, bright: 0.85, dest: breath.rev });
        } else {
          // Cold crystalline flint/quartz ring
          const f = A.mtof(U.pick([76, 81, 83, 88, 93]));
          A.tone(f, { type: 'sine', dur: 0.08, release: 0.85, gain: 0.075, dest: breath.rev });
          A.tone(clampF(f * 2.756), { type: 'sine', dur: 0.05, release: 0.45, gain: 0.032, dest: breath.rev });
        }
      }
    }

    ctx.on('down', (p) => crack(p.x, p.y, 24));
    ctx.on('move', (p) => {
      if (Math.hypot(p.vx, p.vy) > 9 && throt()) crack(p.x, p.y, 7);
    });

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const f = focal(w, h);
      const P = ctx.pointer;

      const bg = g.createRadialGradient(f.x, f.y, 15, f.x, f.y, Math.max(w, h) * 0.85);
      if (isSpicy) {
        bg.addColorStop(0, '#2e0e09');
        bg.addColorStop(0.55, '#150605');
        bg.addColorStop(1, '#080304');
      } else {
        bg.addColorStop(0, '#141d2a');
        bg.addColorStop(0.55, '#0b1018');
        bg.addColorStop(1, '#05070c');
      }
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Angular crystalline/botanical spice shards
      for (const sh of shards) {
        const sx = f.x + sh.dx + Math.sin(t * 0.5 + sh.rot) * 10;
        const sy = f.y + sh.dy + Math.cos(t * 0.6 + sh.rot) * 10;
        const d = P.moved ? Math.hypot(P.x - sx, P.y - sy) : 999;
        if (d < 130) sh.glint = Math.min(1, sh.glint + dt * 5);
        sh.glint *= Math.pow(0.15, dt);
        sh.rot += sh.vr * dt;

        g.save();
        g.translate(sx, sy);
        g.rotate(sh.rot);
        g.beginPath();
        for (let k = 0; k < sh.sides; k++) {
          const a = (k / sh.sides) * TAU;
          const rad = sh.r * (isSpicy && sh.sides === 8 && k % 2 ? 0.42 : 1) * (1 + breath.level * 0.12);
          const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
          k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath();
        g.fillStyle = isSpicy
          ? `rgba(${Math.floor(175 + sh.glint * 80)},${Math.floor(54 + sh.glint * 90)},26,${0.24 + sh.glint * 0.35})`
          : `rgba(${Math.floor(130 + sh.glint * 100)},${Math.floor(162 + sh.glint * 80)},${Math.floor(196 + sh.glint * 55)},${0.16 + sh.glint * 0.35})`;
        g.fill();
        g.strokeStyle = isSpicy
          ? `rgba(255,192,98,${0.35 + sh.glint * 0.55})`
          : `rgba(222,242,255,${0.32 + sh.glint * 0.6})`;
        g.lineWidth = 1.3;
        g.stroke();
        g.restore();
      }

      // Sharp shock rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const rp = rings[i];
        rp.r += dt * 165;
        rp.a -= dt * 1.4;
        if (rp.a <= 0) { rings.splice(i, 1); continue; }
        g.strokeStyle = isSpicy ? `rgba(255,148,58,${rp.a * 0.6})` : `rgba(210,238,255,${rp.a * 0.55})`;
        g.lineWidth = 1.4;
        g.beginPath();
        const segs = isSpicy ? 8 : 6;
        for (let k = 0; k <= segs; k++) {
          const a = (k / segs) * TAU;
          const px = rp.x + Math.cos(a) * rp.r;
          const py = rp.y + Math.sin(a) * rp.r;
          k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.stroke();
      }

      // Angular sparks / salt crystal dust
      if (Math.random() < 0.32) {
        sparks.push({ x: f.x + U.rand(-180, 180), y: f.y + U.rand(-120, 120), vx: U.rand(-25, 25), vy: U.rand(-35, 20), len: U.rand(3, 9), life: 0, max: U.rand(1.2, 2.2) });
      }
      const tgt = P.moved ? P : f;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.max) { sparks.splice(i, 1); continue; }
        const k = s.life / s.max;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.96; s.vy *= 0.96;
        breath.pull(s, tgt.x, tgt.y, dt, 1.3);
        const alpha = (1 - k) * 0.9;
        g.strokeStyle = isSpicy ? `rgba(255,185,78,${alpha})` : `rgba(225,244,255,${alpha})`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035);
        g.stroke();
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 14. sm_hay_tobacco — S293 干草香 / S294 烟草香                        */
  /* ================================================================== */
  scene('sm_hay_tobacco', (ctx) => {
    const isHay = ctx.params.mode === 'hay';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 80);

    const breath = makeBreath(ctx, {
      words: isHay
        ? ['晒暖干草 · 微甜粉感 · 午后草垛', '香豆素式暖甜 · 干燥阳光气息', '风吹干麦穗 · 温和微甜余韵']
        : ['陈年干烟叶 · 甜暖木质 · 丝绒醇厚', '未燃干叶 · 干果与干草层次', '温暖琥珀叶脉 · 沉稳醇香'],
      chord: isHay ? [50, 57, 61, 66] : [51, 58, 62, 65, 70],
      baseFreq: isHay ? 420 : 280,
      topFreq: isHay ? 1600 : 1080,
      tint: isHay ? 'rgba(232,188,92,0.18)' : 'rgba(182,102,52,0.2)',
      ring: isHay ? 'rgba(255,226,145,0.58)' : 'rgba(235,172,115,0.55)',
    });

    if (A.ok) {
      A.osc('sine', isHay ? 146.8 : 116.5, { gain: 0.03, attack: 1.3 });
      A.osc('triangle', isHay ? 220 : 174.6, { gain: 0.018, attack: 1.6 });
    }

    const rng = U.seeded(isHay ? 293 : 294);
    const stalks = isHay
      ? Array.from({ length: 135 }, () => ({
          nx: U.lerp(0.14, 0.99, rng()),
          len: U.rand(0.26, 0.62),
          lean: U.rand(-0.35, 0.35),
          hue: U.rand(36, 48),
          phase: rng() * TAU,
          bend: 0,
        }))
      : [];
    const leaves = isHay
      ? []
      : [
          { dx: -40, dy: 20, len: 210, wid: 82, rot: -0.55 },
          { dx: 55, dy: -20, len: 230, wid: 92, rot: 0.38 },
          { dx: 12, dy: 45, len: 185, wid: 74, rot: -0.12 },
        ];
    const motes = [];

    function spawnMote(x, y, n = 4) {
      for (let i = 0; i < n; i++) {
        if (motes.length > 220) break;
        motes.push({
          x: x + U.rand(-24, 24),
          y: y + U.rand(-24, 24),
          vx: U.rand(-28, 36),
          vy: U.rand(-42, -12),
          r: isHay ? U.rand(2, 6) : U.rand(12, 34),
          life: 0,
          max: U.rand(2.6, 5.2),
        });
      }
    }

    ctx.on('move', (p) => {
      if (Math.hypot(p.vx, p.vy) > 7 && throt()) {
        spawnMote(p.x, p.y, 4);
        if (A.ok) A.click({ noise: 'pink', filter: 'bandpass', freq: isHay ? 2800 : 1450, q: 1.4, dur: 0.08, gain: 0.065 });
      }
    });
    ctx.on('down', (p) => spawnMote(p.x, p.y, 12));

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const f = focal(w, h);
      const P = ctx.pointer;

      const bg = g.createLinearGradient(0, 0, w * 0.5, h);
      if (isHay) {
        bg.addColorStop(0, '#140f06');
        bg.addColorStop(0.55, '#2b200c');
        bg.addColorStop(1, '#181107');
      } else {
        bg.addColorStop(0, '#110806');
        bg.addColorStop(0.55, '#24120b');
        bg.addColorStop(1, '#100805');
      }
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      if (isHay) {
        // Warm late-afternoon slanted sunbeams
        const beam = g.createLinearGradient(w * 0.85, 0, w * 0.25, h);
        beam.addColorStop(0, 'rgba(255,222,132,0.16)');
        beam.addColorStop(1, 'rgba(255,222,132,0)');
        g.fillStyle = beam;
        g.fillRect(0, 0, w, h);

        for (const s of stalks) {
          const bx = s.nx * w;
          const by = h + 10;
          if (P.moved && Math.abs(P.x - bx) < 90 && P.y > h * 0.35) {
            s.bend += U.clamp(P.vx * 0.015, -0.35, 0.35);
          }
          s.bend *= Math.pow(0.08, dt);
          const sway = Math.sin(t * 1.15 + s.phase) * 0.16 + s.lean + s.bend;
          const bh = s.len * h;
          const tx = bx + sway * bh;
          const ty = by - bh;
          g.strokeStyle = U.hsl(s.hue, 58, 48 + Math.sin(s.phase) * 12, 0.72);
          g.lineWidth = 2.1;
          g.beginPath();
          g.moveTo(bx, by);
          g.quadraticCurveTo(bx + sway * bh * 0.4, by - bh * 0.55, tx, ty);
          g.stroke();
          // Dry golden wheat/grass head
          g.fillStyle = U.hsl(s.hue + 4, 68, 66, 0.78);
          g.beginPath();
          g.ellipse(tx, ty, 3, 9, sway, 0, TAU);
          g.fill();
        }
      } else {
        // Cured auburn dried tobacco leaves with luminous golden veins
        for (const lf of leaves) {
          const lx = f.x + lf.dx + Math.sin(t * 0.45 + lf.rot) * 6;
          const ly = f.y + lf.dy + Math.cos(t * 0.55 + lf.rot) * 6;
          g.save();
          g.translate(lx, ly);
          g.rotate(lf.rot + Math.sin(t * 0.35 + lf.rot) * 0.04);
          const lg = g.createLinearGradient(-lf.len * 0.5, 0, lf.len * 0.5, 0);
          lg.addColorStop(0, '#4f2410');
          lg.addColorStop(0.5, '#8c441c');
          lg.addColorStop(1, '#5c2912');
          g.fillStyle = lg;
          g.beginPath();
          g.moveTo(-lf.len * 0.55, 0);
          g.bezierCurveTo(-lf.len * 0.2, -lf.wid, lf.len * 0.25, -lf.wid * 0.85, lf.len * 0.55, 0);
          g.bezierCurveTo(lf.len * 0.25, lf.wid * 0.85, -lf.len * 0.2, lf.wid, -lf.len * 0.55, 0);
          g.fill();
          // Golden midrib & veins
          g.strokeStyle = `rgba(245,192,115,${0.42 + 0.22 * breath.level})`;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(-lf.len * 0.52, 0);
          g.lineTo(lf.len * 0.5, 0);
          for (let v = -3; v <= 3; v++) {
            const vx = v * lf.len * 0.12;
            g.moveTo(vx, 0);
            g.lineTo(vx + 24, -lf.wid * 0.58 * (1 - Math.abs(v) * 0.16));
            g.moveTo(vx, 0);
            g.lineTo(vx + 24, lf.wid * 0.58 * (1 - Math.abs(v) * 0.16));
          }
          g.stroke();
          g.restore();
        }
      }

      if (Math.random() < 0.28) spawnMote(f.x + U.rand(-180, 180), f.y + U.rand(-60, 120), 1);

      const tgt = P.moved ? P : f;
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.max) { motes.splice(i, 1); continue; }
        const k = m.life / m.max;
        m.x += (m.vx + Math.sin(t * 1.3 + i) * 16) * dt;
        m.y += m.vy * dt;
        breath.pull(m, tgt.x, tgt.y, dt, 1.3);
        const alpha = Math.sin(k * Math.PI) * (isHay ? 0.65 : 0.22);
        if (isHay) {
          g.fillStyle = `rgba(255,228,145,${alpha})`;
          g.beginPath();
          g.arc(m.x, m.y, m.r, 0, TAU);
          g.fill();
        } else {
          const rad = m.r * (0.9 + k * 1.4);
          const mg = g.createRadialGradient(m.x, m.y, 1, m.x, m.y, rad);
          mg.addColorStop(0, `rgba(232,162,92,${alpha})`);
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = mg;
          g.beginPath();
          g.arc(m.x, m.y, rad, 0, TAU);
          g.fill();
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 15. sm_classic_struct — S290 馥奇调 (3-tier) / S291 西普调 (contrast) */
  /* ================================================================== */
  scene('sm_classic_struct', (ctx) => {
    const isFoug = ctx.params.mode === 'fougere';
    const C = ctx.canvas2d();
    const A = ctx.audio;

    const breath = makeBreath(ctx, {
      words: isFoug
        ? ['薰衣草 · 干草 · 洁净木质', '经典馥奇结构 · 整洁分明层次', '清爽草本过渡到干草木底']
        : ['清亮佛手柑 · 干爽橡苔底色', '明暗鲜明对比 · 经典西普结构', '果香锐亮碰撞深沉苔木'],
      chord: isFoug ? [57, 64, 69, 73] : [50, 57, 65, 74],
      baseFreq: 400,
      topFreq: 1850,
      tint: isFoug ? 'rgba(165,175,225,0.16)' : 'rgba(220,205,115,0.16)',
      ring: isFoug ? 'rgba(210,225,250,0.55)' : 'rgba(250,232,145,0.58)',
    });

    // Three harmonic oscillators modulated by pointer layer exploration
    const oscs = [];
    if (A.ok) {
      const freqs = isFoug ? [110, 220, 440] : [98, 293.7, 587.3];
      freqs.forEach((fq) => oscs.push(A.osc('sine', fq, { gain: 0.018, attack: 1.0 })));
    }

    const parts = Array.from({ length: 130 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      spd: U.rand(0.04, 0.14),
      sz: U.rand(2, 6),
      band: i % 3,
    }));

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const P = ctx.pointer;

      if (isFoug) {
        // 3 clean horizontal architectural bands: Lavender -> Coumarin Hay -> Mossy Wood
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#14172b');
        bg.addColorStop(0.36, '#1c1d28');
        bg.addColorStop(0.64, '#241d11');
        bg.addColorStop(1, '#0d1a13');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        const activeY = P.moved ? P.ny : 0.5 + Math.sin(t * 0.45) * 0.25;
        const labels = [
          { y: 0.22, name: '上层 · 薰衣草与芳香草本', col: 'rgba(186,176,255,' },
          { y: 0.50, name: '中层 · 干草与香豆素暖感', col: 'rgba(245,208,125,' },
          { y: 0.78, name: '底层 · 橡苔与洁净木质', col: 'rgba(128,205,152,' },
        ];
        labels.forEach((lb, idx) => {
          const prox = Math.exp(-Math.abs(activeY - lb.y) * 5.2);
          const ly = lb.y * h;
          g.strokeStyle = `${lb.col}${0.18 + prox * 0.45 + breath.level * 0.25})`;
          g.lineWidth = 1.2 + prox * 2;
          g.beginPath();
          for (let x = 0; x <= w; x += 28) {
            const y = ly + Math.sin(x * 0.012 + t * (1.2 + idx * 0.3) + idx) * (12 + prox * 12);
            x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();

          g.fillStyle = `${lb.col}${0.45 + prox * 0.5})`;
          g.font = '13px "PingFang SC","Noto Sans SC",sans-serif';
          g.textAlign = 'right';
          g.fillText(lb.name, w - 34, ly - 14);

          if (A.ok && oscs[2 - idx] && oscs[2 - idx].gain) {
            oscs[2 - idx].gain.gain.setTargetAtTime(safeG(0.012 + prox * 0.032 + breath.level * 0.018), A.now(), 0.12);
          }
        });

        for (const pt of parts) {
          pt.x = (pt.x + pt.spd * dt) % 1;
          const by = (pt.band * 0.32 + 0.18) * h + Math.sin(t + pt.x * 12) * 28;
          const px = pt.x * w;
          g.fillStyle = pt.band === 0 ? 'rgba(195,185,255,0.5)' : pt.band === 1 ? 'rgba(248,215,130,0.48)' : 'rgba(130,210,155,0.46)';
          g.beginPath();
          g.arc(px, by, pt.sz * 0.7, 0, TAU);
          g.fill();
        }
      } else {
        // Chypre: Dramatic crisp diagonal contrast — luminous Bergamot top vs dry dark Oakmoss-Wood base
        const split = P.moved ? U.clamp(P.nx, 0.22, 0.78) : 0.5 + Math.sin(t * 0.5) * 0.12;
        const sx = split * w;

        // Dark dry oakmoss-wood base (full canvas)
        const baseG = g.createLinearGradient(w, h, 0, 0);
        baseG.addColorStop(0, '#09150d');
        baseG.addColorStop(0.55, '#132117');
        baseG.addColorStop(1, '#1d1c12');
        g.fillStyle = baseG;
        g.fillRect(0, 0, w, h);

        // Luminous citrus-bergamot diagonal light zone
        g.save();
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(sx + h * 0.24, 0);
        g.lineTo(sx - h * 0.24, h);
        g.lineTo(0, h);
        g.closePath();
        const topG = g.createLinearGradient(0, 0, sx, h * 0.8);
        topG.addColorStop(0, '#3d330e');
        topG.addColorStop(0.65, '#26210c');
        topG.addColorStop(1, '#161409');
        g.fillStyle = topG;
        g.fill();
        g.restore();

        // Crisp glowing contrast seam
        g.strokeStyle = `rgba(255,232,140,${0.48 + 0.35 * breath.level})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(sx + h * 0.24, 0);
        g.lineTo(sx - h * 0.24, h);
        g.stroke();

        // Labels cleanly away from bottom-left card
        g.font = '13px "PingFang SC","Noto Sans SC",sans-serif';
        g.textAlign = 'left';
        g.fillStyle = 'rgba(255,236,145,0.82)';
        g.fillText('清亮柑橘开场 · Bergamot', Math.max(28, sx * 0.28), 110);
        g.textAlign = 'right';
        g.fillStyle = 'rgba(135,212,155,0.82)';
        g.fillText('干爽苔藓木质底色 · Oakmoss', w - 34, h * 0.62);

        for (const pt of parts) {
          pt.x = (pt.x + (pt.band === 0 ? pt.spd : -pt.spd * 0.6) * dt + 1) % 1;
          const px = pt.x * w;
          const py = pt.y * h;
          const seamX = sx + (0.5 - pt.y) * h * 0.48;
          const brightSide = px < seamX;
          g.fillStyle = brightSide ? 'rgba(255,230,115,0.62)' : 'rgba(98,175,118,0.48)';
          g.beginPath();
          g.arc(px, py, brightSide ? pt.sz * 0.6 : pt.sz * 0.9, 0, TAU);
          g.fill();
        }

        if (A.ok && oscs.length === 3) {
          const now = A.now();
          oscs[0].gain.gain.setTargetAtTime(safeG(0.015 + (1 - split) * 0.032), now, 0.1);
          oscs[1].gain.gain.setTargetAtTime(safeG(0.015 + breath.level * 0.025), now, 0.1);
          oscs[2].gain.gain.setTargetAtTime(safeG(0.01 + split * 0.03), now, 0.1);
        }
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 16. sm_pyramid — S295 前调 / S296 中调 / S297 后调                    */
  /* Interactive Perfume Pyramid + Evaporation Time Scrubber              */
  /* ================================================================== */
  scene('sm_pyramid', (ctx) => {
    const focus = ctx.params.focus || 'top';
    const C = ctx.canvas2d();
    const A = ctx.audio;

    const startU = focus === 'top' ? 0.02 : focus === 'heart' ? 0.34 : 0.78;
    let u = startU;
    let playing = true;

    const hud = mountHud(ctx, `
      <div class="sm_bar">
        <span>挥发时间</span>
        <input class="sm_range" id="sm_pyr_rng" type="range" min="0" max="1000" value="${Math.round(startU * 1000)}" />
        <span class="sm_val" id="sm_pyr_val">0 分钟</span>
      </div>
      <button class="sm_pill sm_on" id="sm_pyr_play">暂停</button>
      <button class="sm_pill" id="sm_pyr_spray">重新喷洒</button>
    `);

    const rngEl = hud && hud.querySelector('#sm_pyr_rng');
    const valEl = hud && hud.querySelector('#sm_pyr_val');
    const playBtn = hud && hud.querySelector('#sm_pyr_play');
    const sprayBtn = hud && hud.querySelector('#sm_pyr_spray');

    const breath = makeBreath(ctx, {
      words: focus === 'top'
        ? ['前调 · 轻快清亮 · 0~15 分钟先声夺人', '挥发最快 · 柑橘与清冽开场']
        : focus === 'heart'
          ? ['中调 · 香水灵魂 · 15 分钟~2 小时主体绽放', '承上启下 · 花香辛香稳步铺开']
          : ['后调 · 沉稳留驻 · 2~8 小时贴肤底色', '尾调干涸期 · 木质琥珀麝香持久留香'],
      chord: focus === 'top' ? [72, 76, 79, 83] : focus === 'heart' ? [60, 64, 67, 71] : [48, 55, 60, 64],
      baseFreq: 380,
      topFreq: 1800,
    });

    // 3 continuous harmonic voice buses crossfaded by evaporation curve
    let busTop = null, busHeart = null, busBase = null;
    if (A.ok) {
      const rev = breath.rev;
      busTop = A.osc('sine', 659.25, { gain: 0.001, attack: 0.3, dest: rev });
      busHeart = A.osc('triangle', 329.63, { gain: 0.001, attack: 0.5, dest: rev });
      busBase = A.osc('sine', 130.81, { gain: 0.001, attack: 0.6, dest: rev });
    }

    const parts = [];
    function sprayBurst() {
      u = 0;
      playing = true;
      if (playBtn) { playBtn.textContent = '暂停'; playBtn.classList.add('sm_on'); }
      const f = focal(C.w, C.h);
      for (let i = 0; i < 42; i++) {
        parts.push({
          tier: i < 26 ? 0 : i < 36 ? 1 : 2,
          x: f.x + U.rand(-55, 55),
          y: f.y - 60 + U.rand(-30, 30),
          vx: U.rand(-95, 95),
          vy: U.rand(-110, -25),
          life: 0,
          max: U.rand(1.0, 2.6),
          r: U.rand(2, 6),
        });
      }
      if (A.ok) {
        A.click({ filter: 'highpass', freq: 3800, dur: 0.14, gain: 0.15 });
        A.chord([76, 81, 83], { midi: true, strum: 0.03, dur: 0.25, release: 0.5, gain: 0.075, dest: breath.rev });
      }
      ctx.caption('轻喷一雾 · 前调瞬间绽放', 1800);
    }

    if (rngEl) {
      rngEl.addEventListener('input', () => {
        u = Number(rngEl.value) / 1000;
        playing = false;
        if (playBtn) { playBtn.textContent = '继续'; playBtn.classList.remove('sm_on'); }
      });
    }
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        playing = !playing;
        playBtn.textContent = playing ? '暂停' : '继续';
        playBtn.classList.toggle('sm_on', playing);
      });
    }
    if (sprayBtn) sprayBtn.addEventListener('click', sprayBurst);

    function weights(x) {
      const top = Math.exp(-x * 6.8);
      const heart = Math.pow(Math.sin(U.clamp(x * 1.48, 0, 1) * Math.PI), 1.35) * U.smooth(0.02, 0.2, x);
      const base = U.smooth(0.12, 0.48, x) * (1 - 0.16 * x);
      return { top, heart, base };
    }

    function fmtTime(x) {
      // Nonlinear time scale: 0..1 -> 0 min .. 480 min (8h)
      const mins = Math.round(Math.pow(x, 2.05) * 480);
      if (mins < 60) return `${mins} 分钟`;
      return `${(mins / 60).toFixed(1)} 小时`;
    }

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      if (playing) {
        u += dt * 0.038;
        if (u > 1) u = 0;
        if (rngEl) rngEl.value = String(Math.round(u * 1000));
      }
      if (valEl) valEl.textContent = fmtTime(u);

      const wt = weights(u);
      if (A.ok) {
        const now = A.now();
        if (busTop && busTop.gain) busTop.gain.gain.setTargetAtTime(safeG(wt.top * 0.032), now, 0.09);
        if (busHeart && busHeart.gain) busHeart.gain.gain.setTargetAtTime(safeG(wt.heart * 0.034), now, 0.09);
        if (busBase && busBase.gain) busBase.gain.gain.setTargetAtTime(safeG(wt.base * 0.042), now, 0.09);
      }

      const f = focal(w, h);
      const bg = g.createRadialGradient(f.x, f.y, 10, f.x, f.y, Math.max(w, h) * 0.85);
      const rBg = Math.round(U.lerp(24, 38, wt.base) + wt.top * 20);
      const gBg = Math.round(U.lerp(22, 16, wt.base) + wt.top * 24);
      const bBg = Math.round(U.lerp(30, 12, wt.base) + wt.heart * 22);
      bg.addColorStop(0, `rgb(${rBg},${gBg},${bBg})`);
      bg.addColorStop(1, '#07070c');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Perfume Pyramid geometry centered at f
      const pyrH = Math.min(h * 0.44, 290);
      const pyrW = Math.min(w * 0.34, 270);
      const topY = f.y - pyrH * 0.54;
      const tiers = [
        { id: 'top', y0: 0, y1: 0.33, val: wt.top, label: '前调 · Top', sub: '柑橘 · 清新 · 瞬时挥发', col: [255, 232, 118] },
        { id: 'heart', y0: 0.34, y1: 0.66, val: wt.heart, label: '中调 · Heart', sub: '花香 · 辛香 · 主体性格', col: [242, 148, 188] },
        { id: 'base', y0: 0.67, y1: 1.0, val: wt.base, label: '后调 · Base', sub: '木质 · 琥珀 · 持久留香', col: [232, 152, 74] },
      ];

      tiers.forEach((tr, idx) => {
        const ya = topY + tr.y0 * pyrH;
        const yb = topY + tr.y1 * pyrH;
        const wa = tr.y0 * pyrW * 0.5;
        const wb = tr.y1 * pyrW * 0.5;
        const isFoc = tr.id === focus;
        const glow = tr.val * (0.55 + 0.35 * breath.level);
        const [cr, cg, cb] = tr.col;

        g.beginPath();
        g.moveTo(f.x - wa, ya);
        g.lineTo(f.x + wa, ya);
        g.lineTo(f.x + wb, yb);
        g.lineTo(f.x - wb, yb);
        g.closePath();

        g.fillStyle = `rgba(${cr},${cg},${cb},${0.08 + glow * 0.5})`;
        g.fill();
        g.strokeStyle = `rgba(${cr},${cg},${cb},${isFoc ? 0.92 : 0.32 + glow * 0.55})`;
        g.lineWidth = isFoc ? 2.2 : 1.2;
        g.stroke();

        // Side callout label (to right of pyramid)
        const my = (ya + yb) * 0.5;
        const lx = f.x + wb + 18;
        g.fillStyle = `rgba(${cr},${cg},${cb},${0.45 + tr.val * 0.55})`;
        g.font = `${isFoc ? '600 ' : ''}13px "PingFang SC","Noto Sans SC",sans-serif`;
        g.textAlign = 'left';
        g.fillText(`${tr.label}  ${Math.round(tr.val * 100)}%`, lx, my - 2);
        g.fillStyle = `rgba(240,235,228,${0.32 + tr.val * 0.45})`;
        g.font = '11px "PingFang SC","Noto Sans SC",sans-serif';
        g.fillText(tr.sub, lx, my + 14);

        // Emit molecules proportional to current evaporation weight
        if (Math.random() < tr.val * 0.65 && parts.length < 220) {
          parts.push({
            tier: idx,
            x: f.x + U.rand(-wb * 0.7, wb * 0.7),
            y: U.rand(ya, yb),
            vx: U.rand(-24, 24),
            vy: idx === 0 ? U.rand(-115, -60) : idx === 1 ? U.rand(-52, -22) : U.rand(-20, -6),
            life: 0,
            max: idx === 0 ? U.rand(0.7, 1.4) : idx === 1 ? U.rand(1.8, 3.2) : U.rand(3.0, 5.4),
            r: idx === 0 ? U.rand(1.8, 3.8) : idx === 1 ? U.rand(4, 9) : U.rand(8, 18),
          });
        }
      });

      // Mini 3-curve evaporation graph below pyramid (positioned centered under focal x, well clear of bottom-left card)
      const gw = Math.min(w * 0.36, 300);
      const gh = 54;
      const gx = f.x - gw * 0.5;
      const gy = topY + pyrH + 30;
      g.strokeStyle = 'rgba(255,255,255,0.14)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(gx, gy + gh);
      g.lineTo(gx + gw, gy + gh);
      g.stroke();

      const cols = ['rgba(255,232,118,0.85)', 'rgba(242,148,188,0.85)', 'rgba(232,152,74,0.85)'];
      ['top', 'heart', 'base'].forEach((k, ci) => {
        g.strokeStyle = cols[ci];
        g.lineWidth = k === focus ? 2.2 : 1.2;
        g.beginPath();
        for (let s = 0; s <= 40; s++) {
          const sx = s / 40;
          const v = weights(sx)[k];
          const px = gx + sx * gw;
          const py = gy + gh - v * gh;
          s === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.stroke();
      });
      // Playhead line
      const phX = gx + u * gw;
      g.strokeStyle = 'rgba(255,255,255,0.82)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(phX, gy - 4);
      g.lineTo(phX, gy + gh + 4);
      g.stroke();

      // Update & render volatile scent particles
      for (let i = parts.length - 1; i >= 0; i--) {
        const pt = parts[i];
        pt.life += dt;
        if (pt.life >= pt.max) { parts.splice(i, 1); continue; }
        const k = pt.life / pt.max;
        pt.x += (pt.vx + Math.sin(t * 2 + i) * 16) * dt;
        pt.y += pt.vy * dt;
        breath.pull(pt, f.x, f.y, dt, 1.2);
        const [cr, cg, cb] = tiers[pt.tier].col;
        const alpha = Math.sin(k * Math.PI) * (pt.tier === 0 ? 0.9 : pt.tier === 1 ? 0.55 : 0.28);
        const rg = g.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, pt.r * (1 + k));
        rg.addColorStop(0, `rgba(${cr},${cg},${cb},${alpha})`);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(pt.x, pt.y, pt.r * (1 + k), 0, TAU);
        g.fill();
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* 17. sm_space_time — S298 香气扩散 / S299 留香性                       */
  /* ================================================================== */
  scene('sm_space_time', (ctx) => {
    const isDiff = ctx.params.mode === 'diffusion';
    const C = ctx.canvas2d();
    const A = ctx.audio;
    const throt = makeThrottle(ctx, 55);

    if (isDiff) {
      // S298 香气扩散 (Diffusion / Projection)
      let power = 1; // 0: intimate, 1: moderate, 2: strong
      const labels = ['轻柔贴肤', '适中扩散', '强扩散'];
      const hud = mountHud(ctx, `
        <button class="sm_pill" data-p="0">轻柔贴肤</button>
        <button class="sm_pill sm_on" data-p="1">适中扩散</button>
        <button class="sm_pill" data-p="2">强扩散</button>
        <button class="sm_pill" id="sm_diff_spray">喷洒一次</button>
      `);

      const breath = makeBreath(ctx, {
        words: ['近身微香 · 柔和存在感', '空气流转 · 香气漫过空间', '强扩散未必更舒适 · 空间感恰到好处'],
        chord: [60, 67, 71, 74],
        baseFreq: 380,
        topFreq: 1700,
      });

      let drone = null;
      if (A.ok) {
        drone = A.osc('sine', 164.8, { gain: 0.025, attack: 1.0, dest: breath.rev });
      }

      const waves = [];
      const mols = [];
      let src = focal(C.w, C.h);

      function emitWave(x, y) {
        const reach = power === 0 ? 115 : power === 1 ? 255 : 430;
        waves.push({ x, y, r: 8, max: reach, p: power, a: 0.9 });
        const count = power === 0 ? 14 : power === 1 ? 30 : 52;
        for (let i = 0; i < count; i++) {
          if (mols.length > 320) mols.shift();
          const a = Math.random() * TAU;
          const spd = U.rand(24, reach * 0.45);
          mols.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            p: power,
            r: U.rand(3, 10),
            life: 0,
            max: U.rand(2.4, 4.8),
          });
        }
        if (A.ok) {
          A.click({ filter: 'bandpass', freq: power === 2 ? 3200 : 2100, q: 1.1, dur: 0.11, gain: 0.07 + power * 0.045 });
          A.tone(A.mtof(power === 2 ? 76 : power === 1 ? 71 : 64), { dur: 0.3, release: 0.8, gain: 0.05 + power * 0.03, dest: breath.rev });
        }
      }

      if (hud) {
        hud.querySelectorAll('[data-p]').forEach((b) => {
          b.addEventListener('click', () => {
            power = Number(b.dataset.p);
            hud.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('sm_on', x === b));
            emitWave(src.x, src.y);
            ctx.caption(
              power === 0
                ? `${labels[0]} · 0.8m 贴肤轻语`
                : power === 1
                  ? `${labels[1]} · 2.5m 舒适气场`
                  : `${labels[2]} · 5m+ 浓烈存在（强未必更悦）`,
              2200
            );
          });
        });
        const sp = hud.querySelector('#sm_diff_spray');
        if (sp) sp.addEventListener('click', () => emitWave(src.x, src.y));
      }

      ctx.on('down', (p) => { src = { x: p.x, y: p.y }; emitWave(p.x, p.y); });
      ctx.every(1900, () => emitWave(src.x, src.y));
      ctx.after(200, () => emitWave(src.x, src.y));

      ctx.onFrame((t, dt) => {
        const { g, w, h } = C;
        breath.update(t, dt);
        const f = focal(w, h);
        if (!ctx.pointer.moved) src = f;

        g.fillStyle = '#080b11';
        g.fillRect(0, 0, w, h);

        // Subtle room architectural floor grid & meter rings
        g.strokeStyle = 'rgba(255,255,255,0.04)';
        g.lineWidth = 1;
        for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
        for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

        const ringsM = [
          { r: 75, lbl: '0.5m' },
          { r: 165, lbl: '1.5m' },
          { r: 270, lbl: '3.0m' },
          { r: 385, lbl: '5.0m' },
        ];
        g.font = '11px "PingFang SC","Noto Sans SC",sans-serif';
        g.textAlign = 'left';
        ringsM.forEach((rm) => {
          g.strokeStyle = 'rgba(255,255,255,0.1)';
          g.setLineDash([4, 6]);
          g.beginPath();
          g.arc(src.x, src.y, rm.r, 0, TAU);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = 'rgba(255,255,255,0.34)';
          g.fillText(rm.lbl, src.x + rm.r + 6, src.y - 4);
        });

        // Expanding scent projection rings
        for (let i = waves.length - 1; i >= 0; i--) {
          const wv = waves[i];
          wv.r += dt * (70 + wv.p * 55);
          wv.a = Math.max(0, 1 - wv.r / wv.max);
          if (wv.a <= 0) { waves.splice(i, 1); continue; }
          const col = wv.p === 0 ? 'rgba(180,225,245,' : wv.p === 1 ? 'rgba(245,212,148,' : 'rgba(245,118,95,';
          g.strokeStyle = `${col}${wv.a * (0.4 + wv.p * 0.2)})`;
          g.lineWidth = 1.6 + wv.p * 1.4;
          g.beginPath();
          g.arc(wv.x, wv.y, wv.r, 0, TAU);
          g.stroke();
        }

        // Diffusing molecules drifting in gentle room airflow
        for (let i = mols.length - 1; i >= 0; i--) {
          const m = mols[i];
          m.life += dt;
          if (m.life >= m.max) { mols.splice(i, 1); continue; }
          const k = m.life / m.max;
          m.vx = m.vx * 0.96 + Math.cos(t * 0.6 + m.y * 0.01) * 16 * dt;
          m.vy = m.vy * 0.96 + Math.sin(t * 0.5 + m.x * 0.01) * 12 * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          breath.pull(m, src.x, src.y, dt, 1.1);
          const col = m.p === 0 ? 'rgba(180,225,245,' : m.p === 1 ? 'rgba(248,214,148,' : 'rgba(248,116,92,';
          const rad = m.r * (0.9 + k * 2.2);
          const mg = g.createRadialGradient(m.x, m.y, 0.5, m.x, m.y, rad);
          mg.addColorStop(0, `${col}${Math.sin(k * Math.PI) * (0.28 + m.p * 0.14)})`);
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = mg;
          g.beginPath();
          g.arc(m.x, m.y, rad, 0, TAU);
          g.fill();
        }

        // Glowing perfume source marker
        const sg = g.createRadialGradient(src.x, src.y, 2, src.x, src.y, 24);
        sg.addColorStop(0, '#fff7e6');
        sg.addColorStop(1, 'rgba(255,215,150,0)');
        g.fillStyle = sg;
        g.beginPath();
        g.arc(src.x, src.y, 24, 0, TAU);
        g.fill();

        if (A.ok && drone && drone.gain) {
          drone.gain.gain.setTargetAtTime(safeG(0.016 + power * 0.016), A.now(), 0.12);
        }
        breath.draw(g, w, h, t);
      });
    } else {
      // S299 留香性 (Substantivity / Tenacity)
      let speed = 1;
      let hours = 0;
      const hud = mountHud(ctx, `
        <button class="sm_pill sm_on" data-s="1">时间 1×</button>
        <button class="sm_pill" data-s="6">快进 6×</button>
        <button class="sm_pill" id="sm_ten_reset">重新涂抹</button>
        <div class="sm_bar"><span>已过</span><span class="sm_val" id="sm_ten_hr">0.0 时</span></div>
      `);
      const hrEl = hud && hud.querySelector('#sm_ten_hr');

      const breath = makeBreath(ctx, {
        words: ['轻挥发分子先散去 · 持久分子仍清晰留驻', '数小时后 · 手腕余香依然温暖', '持久留香 · 漫长而稳定的尾迹'],
        chord: [50, 57, 62, 66],
        baseFreq: 300,
        topFreq: 1300,
      });

      let pad = null;
      if (A.ok) {
        pad = A.osc('sine', 146.8, { gain: 0.032, attack: 1.0, dest: breath.rev });
        A.osc('sine', 220, { gain: 0.016, attack: 1.4, dest: breath.rev });
      }

      const trail = [];
      function deposit(x, y) {
        // Deposit 3 molecular weights: light (1.6h), mid (5.5h), tenacious base (18h+)
        const kinds = [
          { half: 1.5, col: [155, 240, 255], r: U.rand(5, 11) },
          { half: 5.5, col: [242, 162, 200], r: U.rand(10, 18) },
          { half: 22.0, col: [248, 186, 92], r: U.rand(14, 26) },
        ];
        kinds.forEach((kd) => {
          if (trail.length > 420) trail.shift();
          trail.push({
            x: x + U.rand(-12, 12),
            y: y + U.rand(-12, 12),
            born: hours,
            half: kd.half,
            col: kd.col,
            r: kd.r,
          });
        });
      }

      function seedRibbon() {
        trail.length = 0;
        hours = 0;
        const f = focal(C.w || 1280, C.h || 800);
        for (let i = 0; i < 28; i++) {
          const s = (i / 27) * 2 - 1;
          deposit(f.x + s * 170, f.y + Math.sin(s * 2.4) * 75);
        }
      }
      seedRibbon();
      C.onResize = () => { if (hours < 0.05) seedRibbon(); };

      if (hud) {
        hud.querySelectorAll('[data-s]').forEach((b) => {
          b.addEventListener('click', () => {
            speed = Number(b.dataset.s);
            hud.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('sm_on', x === b));
          });
        });
        const rst = hud.querySelector('#sm_ten_reset');
        if (rst) rst.addEventListener('click', () => { seedRibbon(); ctx.caption('重新涂抹试香 · 观察各分子留香时长', 2000); });
      }

      ctx.on('down', (p) => { deposit(p.x, p.y); if (A.ok) A.tone(587.3, { dur: 0.2, release: 0.9, gain: 0.06, dest: breath.rev }); });
      ctx.on('move', (p) => {
        if (p.down && throt()) deposit(p.x, p.y);
      });

      ctx.onFrame((t, dt) => {
        const { g, w, h } = C;
        breath.update(t, dt);
        hours += dt * 0.25 * speed;
        if (hrEl) hrEl.textContent = `${hours.toFixed(1)} 时`;

        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#090910');
        bg.addColorStop(1, '#120e0b');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Legend cleanly at right-top below topbar
        g.font = '11.5px "PingFang SC","Noto Sans SC",sans-serif';
        g.textAlign = 'right';
        g.fillStyle = 'rgba(155,240,255,0.75)'; g.fillText('● 易挥发分子 (~1.5h 散去)', w - 28, 128);
        g.fillStyle = 'rgba(242,162,200,0.75)'; g.fillText('● 中留香分子 (~5.5h 渐淡)', w - 28, 148);
        g.fillStyle = 'rgba(248,186,92,0.88)'; g.fillText('● 高留香基底 (12h+ 持久留驻)', w - 28, 168);

        let totalAlive = 0;
        for (let i = trail.length - 1; i >= 0; i--) {
          const m = trail[i];
          const age = Math.max(0, hours - m.born);
          const strength = Math.exp(-age / m.half);
          if (strength < 0.025) { trail.splice(i, 1); continue; }
          totalAlive += strength;
          const [cr, cg, cb] = m.col;
          const rad = m.r * (0.7 + 0.55 * strength + 0.2 * breath.level);
          const mg = g.createRadialGradient(m.x, m.y, 1, m.x, m.y, rad);
          mg.addColorStop(0, `rgba(${cr},${cg},${cb},${strength * 0.45})`);
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = mg;
          g.beginPath();
          g.arc(m.x, m.y, rad, 0, TAU);
          g.fill();
        }

        if (A.ok && pad && pad.gain) {
          pad.gain.gain.setTargetAtTime(safeG(U.clamp(totalAlive / 140, 0.01, 0.045)), A.now(), 0.15);
        }
        breath.draw(g, w, h, t);
      });
    }
  });

  /* ================================================================== */
  /* 18. sm_accord — S300 香气和弦／香调组合 (Interactive 3-Note Mixer)    */
  /* ================================================================== */
  scene('sm_accord', (ctx) => {
    const C = ctx.canvas2d();
    const A = ctx.audio;

    const presets = [
      {
        id: 'amber',
        name: '琥珀和弦',
        mergedCol: [255, 196, 118],
        notes: [
          { label: '佛手柑', col: [248, 224, 104], midi: 69 },
          { label: '劳丹脂', col: [232, 118, 62], midi: 61 },
          { label: '香草', col: [246, 206, 162], midi: 64 },
        ],
        chord: [57, 61, 64, 68, 71],
      },
      {
        id: 'floral',
        name: '白花果韵',
        mergedCol: [246, 212, 232],
        notes: [
          { label: '清梨', col: [182, 238, 134], midi: 71 },
          { label: '茉莉', col: [246, 242, 255], midi: 67 },
          { label: '白麝香', col: [242, 192, 212], midi: 62 },
        ],
        chord: [62, 66, 69, 73, 76],
      },
      {
        id: 'tea',
        name: '木质茶韵',
        mergedCol: [195, 228, 185],
        notes: [
          { label: '青柑', col: [132, 232, 178], midi: 72 },
          { label: '焙茶', col: [222, 158, 86], midi: 64 },
          { label: '雪松', col: [148, 178, 224], midi: 60 },
        ],
        chord: [60, 64, 67, 71, 74],
      },
    ];

    let cur = presets[0];
    let orbs = [];
    let dragIdx = -1;
    let fusion = 0;
    let wasFused = false;
    let autoTarget = false;

    const hud = mountHud(ctx, `
      <button class="sm_pill sm_on" data-a="0">琥珀和弦</button>
      <button class="sm_pill" data-a="1">白花果韵</button>
      <button class="sm_pill" data-a="2">木质茶韵</button>
      <button class="sm_pill" id="sm_acc_toggle">自动融合</button>
    `);

    const breath = makeBreath(ctx, {
      words: ['三种原料交融 · 诞生全新完整香调', '不是简单叠加 · 而是和谐共振的整体'],
      chord: cur.chord,
      enabled: () => dragIdx === -1,
    });

    const noteOscs = [];
    let chordOscs = [];
    if (A.ok) {
      for (let i = 0; i < 3; i++) noteOscs.push(A.osc('sine', A.mtof(cur.notes[i].midi), { gain: 0.015, attack: 0.6, dest: breath.rev }));
      for (let i = 0; i < 2; i++) chordOscs.push(A.osc('triangle', A.mtof(cur.chord[i]), { gain: 0.0001, attack: 0.8, dest: breath.rev }));
    }

    function placeOrbs(fusedInit = false) {
      const cw = C.w || 1280, ch = C.h || 800;
      const f = focal(cw, ch);
      const dist = fusedInit ? 22 : Math.min(cw, ch) * 0.2;
      orbs = cur.notes.map((n, i) => {
        const a = -Math.PI / 2 + (i / 3) * TAU;
        return {
          x: f.x + Math.cos(a) * dist,
          y: f.y + Math.sin(a) * dist,
          r: 42,
          ...n,
        };
      });
      if (A.ok) {
        const now = A.now();
        orbs.forEach((o, i) => noteOscs[i] && noteOscs[i].osc.frequency.setTargetAtTime(clampF(A.mtof(o.midi)), now, 0.08));
        chordOscs.forEach((o, i) => o && o.osc.frequency.setTargetAtTime(clampF(A.mtof(cur.chord[i])), now, 0.08));
      }
      wasFused = false;
      autoTarget = fusedInit;
    }
    placeOrbs(false);
    C.onResize = (nw, nh) => {
      orbs.forEach((o) => {
        o.x = U.clamp(o.x, 50, Math.max(100, nw - 50));
        o.y = U.clamp(o.y, 90, Math.max(140, nh - 50));
      });
    };

    if (hud) {
      hud.querySelectorAll('[data-a]').forEach((btn) => {
        btn.addEventListener('click', () => {
          cur = presets[Number(btn.dataset.a)];
          hud.querySelectorAll('[data-a]').forEach((b) => b.classList.toggle('sm_on', b === btn));
          placeOrbs(false);
          const tg = hud.querySelector('#sm_acc_toggle');
          if (tg) tg.textContent = '自动融合';
        });
      });
      const tg = hud.querySelector('#sm_acc_toggle');
      if (tg) {
        tg.addEventListener('click', () => {
          autoTarget = !autoTarget;
          tg.textContent = autoTarget ? '拆开原料' : '自动融合';
          if (!autoTarget) placeOrbs(false);
        });
      }
    }

    ctx.on('down', (p) => {
      dragIdx = -1;
      for (let i = 0; i < orbs.length; i++) {
        if (Math.hypot(p.x - orbs[i].x, p.y - orbs[i].y) < orbs[i].r + 18) {
          dragIdx = i;
          autoTarget = false;
          const tg = hud && hud.querySelector('#sm_acc_toggle');
          if (tg) tg.textContent = '自动融合';
          break;
        }
      }
    });
    ctx.on('move', (p) => {
      if (dragIdx >= 0 && orbs[dragIdx]) {
        orbs[dragIdx].x = U.clamp(p.x, 50, C.w - 50);
        orbs[dragIdx].y = U.clamp(p.y, 90, C.h - 50);
      }
    });
    ctx.on('up', () => { dragIdx = -1; });

    const auraParts = [];

    ctx.onFrame((t, dt) => {
      const { g, w, h } = C;
      breath.update(t, dt);
      const f = focal(w, h);

      // Compute centroid & average inter-orb spread
      const cx = (orbs[0].x + orbs[1].x + orbs[2].x) / 3;
      const cy = (orbs[0].y + orbs[1].y + orbs[2].y) / 3;
      const spread = (Math.hypot(orbs[0].x - cx, orbs[0].y - cy) + Math.hypot(orbs[1].x - cx, orbs[1].y - cy) + Math.hypot(orbs[2].x - cx, orbs[2].y - cy)) / 3;

      // Gentle magnetic attraction when close or auto-fusing
      if (autoTarget) {
        orbs.forEach((o, i) => {
          const a = t * 0.9 + (i / 3) * TAU;
          o.x = U.lerp(o.x, f.x + Math.cos(a) * 18, dt * 3.2);
          o.y = U.lerp(o.y, f.y + Math.sin(a) * 18, dt * 3.2);
        });
      } else if (spread < 95 && dragIdx === -1) {
        orbs.forEach((o, i) => {
          const a = t * 0.8 + (i / 3) * TAU;
          o.x = U.lerp(o.x, cx + Math.cos(a) * 20, dt * 2.2);
          o.y = U.lerp(o.y, cy + Math.sin(a) * 20, dt * 2.2);
        });
      }

      const targetFusion = U.clamp(1 - (spread - 24) / 125, 0, 1);
      fusion = U.lerp(fusion, targetFusion, dt * 4.5);

      if (fusion > 0.84 && !wasFused) {
        wasFused = true;
        ctx.caption(`融合成全新「${cur.name}」· 完整统一香调`, 2600);
        ctx.haptic([20, 40, 20]);
        if (A.ok) {
          A.chord(cur.chord, { midi: true, strum: 0.04, attack: 0.2, dur: 1.4, release: 1.8, gain: 0.11, dest: breath.rev });
        }
      } else if (fusion < 0.5) {
        wasFused = false;
      }

      if (A.ok) {
        const now = A.now();
        noteOscs.forEach((o) => o && o.gain && o.gain.gain.setTargetAtTime(safeG(0.012 + fusion * 0.015), now, 0.1));
        chordOscs.forEach((o) => o && o.gain && o.gain.gain.setTargetAtTime(safeG(fusion * 0.025), now, 0.12));
      }

      const [mr, mgc, mb] = cur.mergedCol;
      const bg = g.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.8);
      bg.addColorStop(0, `rgba(${Math.round(mr * 0.28)},${Math.round(mgc * 0.24)},${Math.round(mb * 0.24)},${0.35 + fusion * 0.55})`);
      bg.addColorStop(1, '#07070c');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Luminous harmonic bridges between notes
      for (let i = 0; i < 3; i++) {
        const a = orbs[i], b = orbs[(i + 1) % 3];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const link = U.clamp(1 - d / 320, 0, 1);
        if (link > 0.04) {
          const lg = g.createLinearGradient(a.x, a.y, b.x, b.y);
          lg.addColorStop(0, `rgba(${a.col[0]},${a.col[1]},${a.col[2]},${link * 0.65})`);
          lg.addColorStop(1, `rgba(${b.col[0]},${b.col[1]},${b.col[2]},${link * 0.65})`);
          g.strokeStyle = lg;
          g.lineWidth = 1.5 + link * 5;
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
      }

      // Emergent unified Accord Aura when fusing!
      if (fusion > 0.12) {
        const ar = (80 + fusion * 115) * (1 + Math.sin(t * 1.4) * 0.06 + breath.level * 0.14);
        const ag = g.createRadialGradient(cx, cy, 4, cx, cy, ar);
        ag.addColorStop(0, `rgba(255,252,244,${fusion * 0.62})`);
        ag.addColorStop(0.45, `rgba(${mr},${mgc},${mb},${fusion * 0.44})`);
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = ag;
        g.beginPath();
        g.arc(cx, cy, ar, 0, TAU);
        g.fill();

        g.strokeStyle = `rgba(${mr},${mgc},${mb},${fusion * 0.55})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(cx, cy, ar * 0.72, 0, TAU);
        g.stroke();

        if (Math.random() < fusion * 0.55 && auraParts.length < 160) {
          const a = Math.random() * TAU;
          auraParts.push({ x: cx + Math.cos(a) * 24, y: cy + Math.sin(a) * 24, vx: Math.cos(a) * U.rand(25, 75), vy: Math.sin(a) * U.rand(25, 75), life: 0, max: U.rand(1.4, 2.8), r: U.rand(2.5, 6) });
        }
      }

      // Orbiting fused accord sparkles
      for (let i = auraParts.length - 1; i >= 0; i--) {
        const ap = auraParts[i];
        ap.life += dt;
        if (ap.life >= ap.max) { auraParts.splice(i, 1); continue; }
        const k = ap.life / ap.max;
        ap.x += ap.vx * dt;
        ap.y += ap.vy * dt;
        g.fillStyle = `rgba(${mr},${mgc},${mb},${Math.sin(k * Math.PI) * 0.75})`;
        g.beginPath();
        g.arc(ap.x, ap.y, ap.r * (1 - k * 0.4), 0, TAU);
        g.fill();
      }

      // Draw 3 draggable scent-note orbs
      orbs.forEach((o, i) => {
        const [r, gc, b] = o.col;
        const rad = o.r * (1 - fusion * 0.18);
        const og = g.createRadialGradient(o.x - rad * 0.25, o.y - rad * 0.25, 4, o.x, o.y, rad * 1.45);
        og.addColorStop(0, `rgba(255,255,255,${0.75 - fusion * 0.2})`);
        og.addColorStop(0.45, `rgba(${r},${gc},${b},${0.65 - fusion * 0.15})`);
        og.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = og;
        g.beginPath();
        g.arc(o.x, o.y, rad * 1.45, 0, TAU);
        g.fill();

        g.strokeStyle = `rgba(${r},${gc},${b},${dragIdx === i ? 0.95 : 0.55})`;
        g.lineWidth = dragIdx === i ? 2.2 : 1.3;
        g.beginPath();
        g.arc(o.x, o.y, rad * 0.92, 0, TAU);
        g.stroke();

        g.fillStyle = 'rgba(255,252,245,0.92)';
        g.font = '600 13px "PingFang SC","Noto Sans SC",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(o.label, o.x, o.y);
      });

      if (fusion > 0.72) {
        g.fillStyle = `rgba(255,250,240,${(fusion - 0.72) / 0.28})`;
        g.font = '700 16px "Songti SC","Noto Serif SC",serif';
        g.textAlign = 'center';
        g.fillText(`✦ ${cur.name} ✦`, cx, cy - 88);
      }

      breath.draw(g, w, h, t);
    });
  });

  /* ================================================================== */
  /* Complete 39-entry mapping: S262 – S300                              */
  /* ================================================================== */
  map({
    S262: { scene: 'sm_petrichor',      p: {},                    hint: '点击落雨，按住深吸湿土气息' },
    S263: { scene: 'sm_botanical',      p: { mode: 'green' },     hint: '划过叶片揉碎青草，按住深呼吸' },
    S264: { scene: 'sm_citrus_fruit',   p: { mode: 'citrus' },    hint: '点击挤出柑橘皮油雾，按住深吸' },
    S265: { scene: 'sm_water_air',      p: { mode: 'aquatic' },   hint: '轻触水面荡开水汽，按住深呼吸' },
    S266: { scene: 'sm_water_air',      p: { mode: 'marine' },    hint: '左右滑动掀起海风，按住闻盐雾' },
    S267: { scene: 'sm_botanical',      p: { mode: 'herbal' },    hint: '拂过薰衣草与鼠尾草，按住深吸' },
    S268: { scene: 'sm_water_air',      p: { mode: 'fresh' },     hint: '滑动带动穿堂清风，按住深呼吸' },
    S269: { scene: 'sm_floral',         p: { mode: 'floral' },    hint: '轻点让花瓣盛放，按住深吸花香' },
    S270: { scene: 'sm_floral',         p: { mode: 'white' },     hint: '轻触夜开茉莉，按住感受绵密花香' },
    S271: { scene: 'sm_citrus_fruit',   p: { mode: 'fruity' },    hint: '轻点果实迸出果露，按住深吸' },
    S272: { scene: 'sm_velvet',         p: { mode: 'musky' },     hint: '轻滑感受贴肤暖意，按住深呼吸' },
    S273: { scene: 'sm_velvet',         p: { mode: 'powdery' },   hint: '轻点扑散干爽香粉，按住深呼吸' },
    S274: { scene: 'sm_clean_sparkle',  p: { mode: 'soapy' },     hint: '滑动吹起虹彩皂泡，轻点戳破' },
    S275: { scene: 'sm_clean_sparkle',  p: { mode: 'aldehydic' }, hint: '滑动划出明亮气泡星芒，按住深吸' },
    S276: { scene: 'sm_amber_resin',    p: { mode: 'amber' },     hint: '按住被暖金琥珀包裹，轻滑流光' },
    S277: { scene: 'sm_amber_resin',    p: { mode: 'balsamic' },  hint: '慢拖拉扯黏稠树脂丝，按住深吸' },
    S278: { scene: 'sm_gourmand',       p: { mode: 'lactonic' },  hint: '轻柔打圈搅动奶泡，按住深呼吸' },
    S279: { scene: 'sm_gourmand',       p: { mode: 'gourmand' },  hint: '滑动搅融焦糖可可，按住闻甜香' },
    S280: { scene: 'sm_gourmand',       p: { mode: 'vanilla' },   hint: '按住深吸香草暖雾，轻滑漾开' },
    S281: { scene: 'sm_amber_resin',    p: { mode: 'honey' },     hint: '滑动滴落浓润花蜜，按住闻蜡甜' },
    S282: { scene: 'sm_wood_leather',   p: { mode: 'woody' },     hint: '顺木纹轻抚听木韵，按住深呼吸' },
    S283: { scene: 'sm_amber_resin',    p: { mode: 'resinous' },  hint: '点击树皮渗出松脂泪，按住深吸' },
    S284: { scene: 'sm_smoke_incense',  p: { mode: 'incense' },   hint: '轻滑拨动一缕青烟，按住静心深吸' },
    S285: { scene: 'sm_smoke_incense',  p: { mode: 'smoky' },     hint: '点击拨旺余烬轻烟，按住深呼吸' },
    S286: { scene: 'sm_wood_leather',   p: { mode: 'leathery' },  hint: '轻按摩擦柔韧革面，按住闻干烟' },
    S287: { scene: 'sm_tea',            p: {},                    hint: '切换茶类并搅动茶汤，按住闻茶烟' },
    S288: { scene: 'sm_crystal_spice',  p: { mode: 'spicy' },     hint: '点击碾碎辛香颗粒，按住感暖锐' },
    S289: { scene: 'sm_botanical',      p: { mode: 'mossy' },     hint: '轻拂林下湿苔扬起微雾，按住深吸' },
    S290: { scene: 'sm_classic_struct', p: { mode: 'fougere' },   hint: '上下移动感受草本至木质层次' },
    S291: { scene: 'sm_classic_struct', p: { mode: 'chypre' },    hint: '左右滑动感受清亮与苔木对比' },
    S292: { scene: 'sm_crystal_spice',  p: { mode: 'mineral' },   hint: '划过冷石晶面听清响，按住深吸' },
    S293: { scene: 'sm_hay_tobacco',    p: { mode: 'hay' },       hint: '拂过晒暖的干草穗，按住闻甜粉' },
    S294: { scene: 'sm_hay_tobacco',    p: { mode: 'tobacco' },   hint: '轻抚陈年干烟叶，按住感受暖醇' },
    S295: { scene: 'sm_pyramid',        p: { focus: 'top' },      hint: '拖动时间轴，观察前调轻快挥发' },
    S296: { scene: 'sm_pyramid',        p: { focus: 'heart' },    hint: '拖动时间轴，感受中调主体绽放' },
    S297: { scene: 'sm_pyramid',        p: { focus: 'base' },     hint: '拖动时间轴，体会后调沉稳留驻' },
    S298: { scene: 'sm_space_time',     p: { mode: 'diffusion' }, hint: '点击喷洒并切换强弱，看空间扩散' },
    S299: { scene: 'sm_space_time',     p: { mode: 'tenacity' },  hint: '涂抹香迹并快进时间，观察持久留香' },
    S300: { scene: 'sm_accord',         p: {},                    hint: '拖近三枚香料球，融合成完整和弦' },
  });
})();
