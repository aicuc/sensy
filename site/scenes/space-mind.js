/* =========================================================================
 * Sensy scenes: Space & Multisensory (S365-S384) + Psychology & Aesthetics (S385-S415)
 * Prefix: sp_
 * ========================================================================= */
(function () {
  'use strict';
  const { scene, map } = Sensy;
  const U = Sensy.util;
  const TAU = U.TAU;

  /* -----------------------------------------------------------------------
   * Shared helpers (zero globals, safe audio & layout utilities)
   * ----------------------------------------------------------------------- */
  const safeFreq = (f) => U.clamp(Number.isFinite(f) ? f : 440, 22, 16000);
  const safeGain = (v) => Math.max(0.0001, Number.isFinite(v) ? v : 0.0001);
  function setParam(param, val, t, tc = 0.08) {
    if (!param) return;
    try { param.setTargetAtTime(val, t, tc); } catch (e) {}
  }
  function makeThrottle(ms) {
    let last = 0;
    return () => {
      const now = performance.now();
      if (now - last < ms) return false;
      last = now;
      return true;
    };
  }
  // Safe visual center avoiding bottom-left 460x220 info card on desktop
  function safeCenter(w, h) {
    const desk = w >= 900;
    return { cx: desk ? w * 0.56 : w * 0.5, cy: h >= 640 ? h * 0.45 : h * 0.42 };
  }
  function drawGlow(g, x, y, r, c0, c1 = 'rgba(0,0,0,0)') {
    if (r <= 0.5) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, c0);
    gr.addColorStop(1, c1);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function rrect(g, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }
  function drawMountain(g, w, h, baseY, amp, freq, seed, fill, shiftX = 0) {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(-10, h + 10);
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * (w + 20) - 10;
      const nx = (x + shiftX) * freq;
      const n1 = U.noise2(nx, seed) * 2 - 1;
      const n2 = U.noise2(nx * 2.3 + 4.1, seed + 1.7) * 0.45;
      const n3 = U.noise2(nx * 5.2 + 9.3, seed + 3.1) * 0.16;
      const y = baseY - (n1 * 0.65 + n2 + n3) * amp;
      g.lineTo(x, y);
    }
    g.lineTo(w + 10, h + 10);
    g.closePath();
    g.fill();
  }
  function spBar(ctx, innerHtml, extraCss = '') {
    ctx.css(`
      .sp_bar{position:absolute;top:64px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 32px);pointer-events:none;z-index:5}
      .sp_pill{pointer-events:auto;border:1px solid rgba(255,255,255,.18);background:rgba(12,13,18,.56);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#ebe6dc;border-radius:999px;padding:7px 14px;font-size:12.5px;letter-spacing:.03em;transition:all .2s;user-select:none}
      .sp_pill:hover{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.35)}
      .sp_pill.sp_on{background:rgba(240,220,192,.2);border-color:rgba(240,220,192,.78);color:#fff;box-shadow:0 0 18px rgba(240,220,192,.22)}
      .sp_slider_wrap{pointer-events:auto;display:flex;align-items:center;gap:10px;padding:7px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(12,13,18,.56);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font-size:12px;color:#e5dfd4}
      .sp_slider{width:140px;accent-color:#f0dcc0;cursor:pointer}
      .sp_tag{pointer-events:none;padding:6px 12px;border-radius:999px;background:rgba(12,13,18,.48);border:1px solid rgba(255,255,255,.12);font-size:12px;color:#d6d0c5;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
      @media(max-width:640px){.sp_bar{top:58px;gap:6px}.sp_pill{padding:6px 10px;font-size:11.5px}.sp_slider{width:105px}}
      ${extraCss}
    `);
    ctx.html(`<div class="sp_bar">${innerHtml}</div>`);
    ctx.el.querySelectorAll('.sp_pill,.sp_slider_wrap,.sp_slider').forEach((el) => {
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
    });
    return ctx.el;
  }

  /* =======================================================================
   * 1. sp_biophilic — S365 Biophilic / S366 Prospect / S367 Refuge / S368 Mystery
   * ======================================================================= */
  scene('sp_biophilic', (ctx) => {
    const mode = ctx.params.mode || 'biophilic';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const gate = makeThrottle(70);

    let px = 0, py = 0; // smooth parallax -1..1
    const st = { bio: 1, bioTarget: 1, walk: 0, glow: 0.7, gust: 0, flash: 0 };
    const ripples = [];
    const motes = Array.from({ length: 75 }, (_, i) => ({
      x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.9,
      s: 1 + Math.random() * 2.4, ph: i * 0.7, vx: (Math.random() - 0.5) * 0.02, vy: -0.008 - Math.random() * 0.015,
    }));
    const drops = Array.from({ length: 130 }, () => ({
      x: Math.random(), y: Math.random(), len: 12 + Math.random() * 24, sp: 0.55 + Math.random() * 0.7,
    }));
    const glassDrops = Array.from({ length: 34 }, () => ({
      x: 0.22 + Math.random() * 0.56, y: 0.16 + Math.random() * 0.62, r: 1.5 + Math.random() * 3.2, vy: 0.005 + Math.random() * 0.018,
    }));
    const birds = Array.from({ length: 7 }, (_, i) => ({
      x: 0.25 + i * 0.09, y: 0.28 + (i % 3) * 0.06, sp: 0.014 + (i % 3) * 0.004, ph: i * 1.4, sc: 0.6 + (i % 3) * 0.25,
    }));

    if (mode === 'biophilic') {
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-b="1">亲自然空间</button>
        <button class="sp_pill" data-b="0">素墙混凝土</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.bioTarget = +btn.dataset.b;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.bioTarget ? '自然光、绿植、木石与水流融为一体' : '抽离自然元素：冰冷、静止的封闭房间', 2200);
        });
      });
    }

    // Audio per mode
    let windN = null, humO = null, padO = null, rev = null;
    if (A.ok) {
      rev = A.reverb(2.6, 2.4, 0.45);
      if (mode === 'biophilic') {
        windN = A.noise('pink', { gain: 0.045, filter: 'bandpass', freq: 620, q: 1.1 });
        humO = A.osc('sine', 120, { gain: 0.0001 });
        padO = A.osc('triangle', 220, { gain: 0.025, dest: rev });
        A.lfo(windN.filter.frequency, 0.18, 180);
        ctx.every(2600, () => {
          if (st.bio < 0.35 || !A.ok) return;
          const note = U.pick([64, 67, 69, 71, 74, 76]);
          A.tone(A.mtof(note), { type: 'sine', dur: 0.9, release: 1.4, gain: 0.045 * st.bio, pan: U.rand(-0.5, 0.5), dest: rev });
        });
      } else if (mode === 'prospect') {
        windN = A.noise('pink', { gain: 0.06, filter: 'bandpass', freq: 520, q: 0.7 });
        A.lfo(windN.filter.frequency, 0.12, 220);
        A.osc('sine', 146.8, { gain: 0.032, dest: rev });
        A.osc('sine', 220.0, { gain: 0.024, dest: rev });
        A.osc('triangle', 329.6, { gain: 0.015, dest: rev });
      } else if (mode === 'refuge') {
        windN = A.noise('pink', { gain: 0.085, filter: 'lowpass', freq: 720, q: 0.6 });
        padO = A.osc('sine', 98, { gain: 0.04 });
        ctx.every(380, () => {
          if (!A.ok || Math.random() > 0.55) return;
          A.click({ freq: U.rand(900, 2200), q: 2.2, dur: 0.018, gain: 0.035, noise: 'pink', pan: U.rand(-0.4, 0.4) });
        });
      } else if (mode === 'mystery') {
        windN = A.noise('brown', { gain: 0.05, filter: 'bandpass', freq: 340, q: 1.3 });
        padO = A.osc('sine', 130.8, { gain: 0.03, dest: rev });
        A.osc('sine', 196, { gain: 0.018, dest: rev });
        ctx.every(2800, () => {
          if (!A.ok) return;
          const n = U.pick([62, 65, 69, 71, 74, 76]);
          A.tone(A.mtof(n), { type: 'sine', attack: 0.04, dur: 0.6, release: 1.6, gain: 0.045, pan: U.rand(-0.6, 0.6), dest: rev });
        });
      }
    }

    ctx.on('down', (p) => {
      if (mode === 'biophilic' && st.bio > 0.3) {
        ripples.push({ x: p.x, y: p.y, r: 4, a: 0.9 });
        if (A.ok) {
          A.tone(U.rand(380, 620), { glide: U.rand(720, 1080), glideTime: 0.1, dur: 0.14, release: 0.25, gain: 0.12, dest: rev });
          A.click({ freq: 1800, dur: 0.025, gain: 0.08, noise: 'pink' });
        }
      } else if (mode === 'prospect') {
        st.gust = 1;
        if (A.ok) {
          A.chord([62, 69, 74, 78], { midi: true, strum: 0.08, dur: 1.2, release: 1.8, gain: 0.14, dest: rev });
        }
      } else if (mode === 'refuge') {
        st.glow = 1.35;
        if (A.ok) {
          A.click({ freq: 1100, q: 1.4, dur: 0.04, gain: 0.11, noise: 'brown' });
          A.tone(196, { type: 'triangle', attack: 0.05, dur: 0.5, release: 0.8, gain: 0.07, dest: rev });
        }
      } else if (mode === 'mystery') {
        if (A.ok) {
          const n = U.pick([60, 64, 67, 71, 74]);
          A.pluck(A.mtof(n), { gain: 0.14, dur: 1.4, pan: (p.nx - 0.5) * 1.2, dest: rev });
        }
      }
    });

    ctx.on('move', (p) => {
      if (mode === 'mystery' && gate() && A.ok && Math.hypot(p.vx, p.vy) > 10) {
        A.tone(A.mtof(U.pick([69, 72, 74, 76, 81])), { dur: 0.2, release: 0.7, gain: 0.028, pan: (p.nx - 0.5) * 1.4, dest: rev });
      }
    });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const tx = (ctx.pointer.nx - 0.5) * 2;
      const ty = (ctx.pointer.ny - 0.5) * 2;
      px = U.lerp(px, tx, Math.min(1, dt * 4));
      py = U.lerp(py, ty, Math.min(1, dt * 4));
      st.bio = U.lerp(st.bio, st.bioTarget, Math.min(1, dt * 3.5));
      st.gust *= Math.exp(-dt * 1.6);
      st.glow = U.lerp(st.glow, 0.75 + Math.sin(t * 2.8) * 0.06, Math.min(1, dt * 2.2));
      if (mode === 'mystery' && ctx.pointer.down) st.walk += dt * 0.65;

      if (A.ok) {
        const now = A.now();
        if (mode === 'biophilic') {
          setParam(windN.gain.gain, 0.048 * st.bio, now, 0.15);
          setParam(padO.gain.gain, 0.028 * st.bio, now, 0.15);
          setParam(humO.gain.gain, 0.032 * (1 - st.bio), now, 0.15);
        } else if (mode === 'prospect') {
          setParam(windN.filter.frequency, safeFreq(420 + (1 - ctx.pointer.ny) * 420 + st.gust * 480), now, 0.12);
          setParam(windN.gain.gain, 0.055 + st.gust * 0.06, now, 0.12);
        } else if (mode === 'refuge') {
          // Leaning closer to window (upper center) brightens rain; leaning back warms/muffles
          const peek = U.clamp(1 - ctx.pointer.ny, 0, 1);
          setParam(windN.filter.frequency, safeFreq(360 + peek * 950), now, 0.12);
          setParam(padO.gain.gain, 0.045 - peek * 0.015, now, 0.12);
        }
      }

      if (mode === 'biophilic') {
        const b = st.bio;
        // Back wall: cold grey concrete -> warm sunlit timber-plaster
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, `rgb(${Math.round(U.lerp(36, 42, b))},${Math.round(U.lerp(38, 49, b))},${Math.round(U.lerp(42, 36, b))})`);
        bg.addColorStop(0.65, `rgb(${Math.round(U.lerp(28, 34, b))},${Math.round(U.lerp(30, 38, b))},${Math.round(U.lerp(34, 28, b))})`);
        bg.addColorStop(1, `rgb(${Math.round(U.lerp(20, 22, b))},${Math.round(U.lerp(21, 24, b))},${Math.round(U.lerp(24, 18, b))})`);
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Large open architectural window / garden courtyard in background
        const wx = w * 0.24 - px * 22, wy = h * 0.14 - py * 12, ww = w * 0.58, wh = h * 0.56;
        g.save();
        rrect(g, wx, wy, ww, wh, 6);
        g.clip();
        const sky = g.createLinearGradient(0, wy, 0, wy + wh);
        sky.addColorStop(0, b > 0.05 ? `rgba(${Math.round(U.lerp(48, 120, b))},${Math.round(U.lerp(52, 165, b))},${Math.round(U.lerp(58, 145, b))},1)` : '#30343a');
        sky.addColorStop(1, b > 0.05 ? `rgba(${Math.round(U.lerp(38, 220, b))},${Math.round(U.lerp(40, 200, b))},${Math.round(U.lerp(45, 130, b))},1)` : '#26292e');
        g.fillStyle = sky;
        g.fillRect(wx, wy, ww, wh);

        if (b > 0.02) {
          g.globalAlpha = b;
          drawGlow(g, wx + ww * 0.72 - px * 15, wy + wh * 0.25, ww * 0.45, 'rgba(255,238,180,0.65)');
          // Distant lush greenery hills
          drawMountain(g, w, wy + wh + 20, wy + wh * 0.72, wh * 0.22, 0.004, 2.1, '#2f5a42', px * 14);
          drawMountain(g, w, wy + wh + 20, wy + wh * 0.84, wh * 0.16, 0.007, 5.4, '#1d402d', px * 28);
          // Swaying foliage silhouettes outside window
          for (let i = 0; i < 14; i++) {
            const bx = wx + (i / 13) * ww + Math.sin(t * 0.9 + i) * 7 - px * 32;
            const by = wy + wh * (0.12 + (i % 3) * 0.09);
            g.fillStyle = i % 2 ? 'rgba(34,82,52,0.72)' : 'rgba(62,122,74,0.62)';
            g.beginPath();
            g.ellipse(bx, by, 28 + (i % 4) * 10, 12 + (i % 3) * 5, Math.sin(t + i) * 0.35 + 0.3, 0, TAU);
            g.fill();
          }
          g.globalAlpha = 1;
        }
        g.restore();

        // Warm wood ceiling louvers & volumetric sunbeams (fade with bio)
        const slatN = 10;
        for (let i = 0; i < slatN; i++) {
          const sx = wx + (i + 0.5) * (ww / slatN);
          g.fillStyle = `rgba(${Math.round(U.lerp(44, 92, b))},${Math.round(U.lerp(46, 62, b))},${Math.round(U.lerp(50, 38, b))},0.88)`;
          g.fillRect(sx - 5, wy - 4, 10, wh * 0.14);
          if (b > 0.05) {
            const beamG = g.createLinearGradient(sx, wy, sx - 90 + px * 40, h);
            beamG.addColorStop(0, `rgba(255,234,175,${0.14 * b})`);
            beamG.addColorStop(1, 'rgba(255,220,145,0)');
            g.fillStyle = beamG;
            g.beginPath();
            g.moveTo(sx - 8, wy);
            g.lineTo(sx + 18, wy);
            g.lineTo(sx - 40 + px * 65, h);
            g.lineTo(sx - 120 + px * 65, h);
            g.closePath();
            g.fill();
          }
        }

        // Indoor stone reflecting pond (right-center floor)
        const pondY = h * 0.72 - py * 14;
        if (b > 0.02) {
          g.save();
          g.globalAlpha = b;
          const pg = g.createLinearGradient(0, pondY, 0, h);
          pg.addColorStop(0, '#183438');
          pg.addColorStop(1, '#0c1b1e');
          g.fillStyle = pg;
          g.beginPath();
          g.ellipse(w * 0.64 - px * 30, pondY + h * 0.11, w * 0.34, h * 0.14, 0, 0, TAU);
          g.fill();
          // Shimmering water bands
          g.strokeStyle = 'rgba(255,235,180,0.18)';
          g.lineWidth = 1.4;
          for (let i = 0; i < 8; i++) {
            const ry = pondY + 14 + i * 14;
            g.beginPath();
            g.moveTo(w * 0.45 - px * 30 + Math.sin(t * 1.4 + i) * 16, ry);
            g.lineTo(w * 0.82 - px * 30 + Math.cos(t * 1.1 + i) * 16, ry);
            g.stroke();
          }
          // Ripples
          for (let i = ripples.length - 1; i >= 0; i--) {
            const rp = ripples[i];
            rp.r += dt * 78;
            rp.a -= dt * 0.55;
            if (rp.a <= 0) { ripples.splice(i, 1); continue; }
            g.strokeStyle = `rgba(255,240,200,${rp.a * 0.55})`;
            g.lineWidth = 1.5;
            g.beginPath();
            g.ellipse(rp.x, rp.y, rp.r, rp.r * 0.42, 0, 0, TAU);
            g.stroke();
          }
          // Foreground swaying botanical fronds (right & top corners)
          for (let f = 0; f < 9; f++) {
            const side = f < 5 ? 1 : -1;
            const fx = side > 0 ? w * 0.98 - f * 22 - px * 50 : w * 0.04 + (f - 5) * 26 - px * 50;
            const fy = h * (0.2 + (f % 4) * 0.14) - py * 24;
            const sway = Math.sin(t * 1.3 + f * 1.1) * 0.12;
            g.save();
            g.translate(fx, fy);
            g.rotate((side > 0 ? -2.4 : -0.7) + sway);
            g.strokeStyle = 'rgba(68,125,74,0.7)';
            g.lineWidth = 2;
            g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(60, -18, 130, 8); g.stroke();
            for (let k = 1; k <= 6; k++) {
              const lx = k * 19;
              g.fillStyle = k % 2 ? 'rgba(54,112,62,0.82)' : 'rgba(84,148,86,0.72)';
              g.beginPath(); g.ellipse(lx, -10, 16, 5.5, -0.5, 0, TAU); g.fill();
              g.beginPath(); g.ellipse(lx, 10, 15, 5, 0.5, 0, TAU); g.fill();
            }
            g.restore();
          }
          // Warm drifting sunlit pollen motes
          motes.forEach((m) => {
            m.x = (m.x + m.vx * dt + 1) % 1;
            m.y = (m.y + m.vy * dt + 1) % 1;
            const mx = m.x * w - px * 36 * m.z;
            const my = m.y * h - py * 20 * m.z;
            g.fillStyle = `rgba(255,238,185,${(0.25 + 0.35 * Math.sin(t * 2 + m.ph)) * b})`;
            g.beginPath(); g.arc(mx, my, m.s, 0, TAU); g.fill();
          });
          g.globalAlpha = 1;
          g.restore();
        }
        // Timber / concrete vertical frame pillars
        g.fillStyle = b > 0.05 ? `rgb(${Math.round(U.lerp(42, 74, b))},${Math.round(U.lerp(44, 52, b))},${Math.round(U.lerp(48, 34, b))})` : '#2a2c30';
        g.fillRect(wx - 16, wy - 10, 16, wh + 20);
        g.fillRect(wx + ww, wy - 10, 16, wh + 20);
      } else if (mode === 'prospect') {
        // Expansive open overlook sky
        const horiz = h * 0.54 - py * 38;
        const sky = g.createLinearGradient(0, 0, 0, horiz + 90);
        sky.addColorStop(0, '#101d3b');
        sky.addColorStop(0.45, '#2b4a78');
        sky.addColorStop(0.78, '#c68a63');
        sky.addColorStop(1, '#f4d39c');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, h);

        // Luminous horizon sun
        const sx = w * 0.62 - px * 18, sy = horiz - h * 0.1;
        drawGlow(g, sx, sy, Math.min(w, h) * 0.45, 'rgba(255,232,175,0.68)');
        drawGlow(g, sx, sy, 48, 'rgba(255,250,230,0.92)');

        // Sweeping distant clouds
        for (let i = 0; i < 8; i++) {
          const cx = ((i * 0.19 + t * 0.008 + st.gust * 0.05) % 1.3 - 0.15) * w - px * (15 + i * 4);
          const cy = horiz * (0.28 + (i % 3) * 0.18);
          g.fillStyle = 'rgba(255,236,210,0.16)';
          g.beginPath(); g.ellipse(cx, cy, 85 + (i % 3) * 35, 14 + (i % 2) * 8, 0, 0, TAU); g.fill();
        }

        // 5 layered vast mountain valleys
        drawMountain(g, w, h, horiz + 18, h * 0.16, 0.0022, 1.3, '#58627a', px * 14);
        drawMountain(g, w, h, horiz + 56, h * 0.14, 0.0031, 3.8, '#3f4c63', px * 26);
        drawMountain(g, w, h, horiz + 102, h * 0.13, 0.0042, 6.2, '#2a3748', px * 42);

        // Sunlit winding valley river glinting far below
        g.save();
        g.strokeStyle = 'rgba(255,228,175,0.48)';
        g.lineWidth = 4;
        g.beginPath();
        for (let i = 0; i <= 26; i++) {
          const k = i / 26;
          const rx = w * 0.56 + Math.sin(k * 7.5 + 0.8) * (24 + k * 95) - px * (25 + k * 65);
          const ry = horiz + 70 + k * (h - horiz);
          if (i === 0) g.moveTo(rx, ry); else g.lineTo(rx, ry);
        }
        g.stroke();
        g.restore();

        drawMountain(g, w, h, horiz + 165, h * 0.12, 0.0055, 9.1, '#18232d', px * 68);
        // Soaring birds gliding in vast open air
        g.strokeStyle = 'rgba(24,26,34,0.72)';
        g.lineWidth = 1.6;
        birds.forEach((b) => {
          b.x = (b.x + dt * (b.sp + st.gust * 0.05)) % 1.15;
          const bx = (b.x - 0.07) * w - px * 35;
          const by = horiz * (0.45 + b.y) + Math.sin(t * 1.4 + b.ph) * 12;
          const flap = Math.sin(t * 4.5 + b.ph) * 4 * b.sc;
          g.beginPath();
          g.moveTo(bx - 12 * b.sc, by - flap);
          g.quadraticCurveTo(bx - 5 * b.sc, by - 5 * b.sc, bx, by);
          g.quadraticCurveTo(bx + 5 * b.sc, by - 5 * b.sc, bx + 12 * b.sc, by - flap);
          g.stroke();
        });
        // Low sleek overlook terrace railing in foreground
        const railY = h * 0.88 - py * 20;
        g.fillStyle = '#0c0f15';
        g.fillRect(0, railY + 26, w, h - railY);
        g.strokeStyle = 'rgba(220,205,180,0.34)';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, railY); g.lineTo(w, railY); g.stroke();
        for (let i = 0; i < 12; i++) {
          const rx = (i / 11) * w - px * 80;
          g.strokeStyle = 'rgba(180,170,155,0.22)';
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(rx, railY); g.lineTo(rx, h); g.stroke();
        }
      } else if (mode === 'refuge') {
        // Stormy cool outside world seen through deep sheltered arched alcove
        const peek = U.clamp(1 - ctx.pointer.ny, 0, 1);
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0c1626');
        bg.addColorStop(0.65, '#192a40');
        bg.addColorStop(1, '#0e1722');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Occasional distant lightning shimmer outside
        if (Math.random() < dt * 0.14) st.flash = 0.35;
        st.flash *= Math.exp(-dt * 4);
        if (st.flash > 0.01) {
          g.fillStyle = `rgba(175,205,255,${st.flash * 0.25})`;
          g.fillRect(0, 0, w, h);
        }

        // Distant wet pine silhouettes + rain outside window
        drawMountain(g, w, h, h * 0.64 - py * 12, h * 0.14, 0.005, 4.1, '#0e1a29', px * 16);
        g.strokeStyle = 'rgba(170,205,245,0.34)';
        g.lineWidth = 1.1;
        drops.forEach((d) => {
          d.y = (d.y + dt * d.sp) % 1;
          d.x = (d.x - dt * 0.12 + 1) % 1;
          const x = d.x * w, y = d.y * h;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + d.len); g.stroke();
        });

        // Window glass raindrops trickling
        glassDrops.forEach((gd) => {
          gd.y += dt * gd.vy;
          if (gd.y > 0.8) { gd.y = 0.14; gd.x = 0.25 + Math.random() * 0.5; }
          const x = gd.x * w - px * 18, y = gd.y * h - py * 12;
          g.fillStyle = 'rgba(215,232,255,0.45)';
          g.beginPath(); g.arc(x, y, gd.r, 0, TAU); g.fill();
        });

        // Enclosing protective dark-timber arched shelter canopy (deep refuge!)
        const archW = w * (0.44 + peek * 0.11);
        const archH = h * (0.58 + peek * 0.08);
        const ax = w * 0.55 - px * 28;
        const ay = h * 0.49 - py * 18;

        g.save();
        g.beginPath();
        g.rect(0, 0, w, h);
        // Cut out arched sheltered window
        g.moveTo(ax - archW * 0.5, ay + archH * 0.45);
        g.lineTo(ax - archW * 0.5, ay - archH * 0.08);
        g.arc(ax, ay - archH * 0.08, archW * 0.5, Math.PI, 0, false);
        g.lineTo(ax + archW * 0.5, ay + archH * 0.45);
        g.closePath();
        g.fillStyle = '#15100d';
        g.fill('evenodd');

        // Deep wooden window reveal rim catching warm interior lantern light
        g.strokeStyle = `rgba(255,178,96,${0.32 * st.glow})`;
        g.lineWidth = 14;
        g.beginPath();
        g.moveTo(ax - archW * 0.5, ay + archH * 0.45);
        g.lineTo(ax - archW * 0.5, ay - archH * 0.08);
        g.arc(ax, ay - archH * 0.08, archW * 0.5, Math.PI, 0, false);
        g.lineTo(ax + archW * 0.5, ay + archH * 0.45);
        g.stroke();

        // Warm cozy glowing amber alcove aura & lantern on right ledge
        const lx = ax + archW * 0.36, ly = ay + archH * 0.35;
        drawGlow(g, lx, ly, Math.min(w, h) * 0.52, `rgba(255,168,78,${0.36 * st.glow})`);
        drawGlow(g, lx, ly - 8, 42, `rgba(255,228,150,${0.75 * st.glow})`);
        // Lantern silhouette
        g.fillStyle = '#241812';
        rrect(g, lx - 14, ly - 24, 28, 36, 6);
        g.fill();
        g.fillStyle = `rgba(255,222,140,${0.9 * st.glow})`;
        rrect(g, lx - 9, ly - 17, 18, 22, 4);
        g.fill();

        // Soft wood beam ribs overhead to heighten overhead protection
        g.strokeStyle = 'rgba(255,180,105,0.08)';
        g.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const y = i * 26;
          g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
        }
        g.restore();
      } else {
        // S368 Mystery: winding cedar/bamboo path half-veiled by mist & occluders
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070c14');
        bg.addColorStop(0.55, '#0f1c26');
        bg.addColorStop(1, '#081012');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Tantalizing warm hidden clearing glow peeking around the bend
        const bendX = w * 0.62 - px * 65 + Math.sin(st.walk * 1.1) * 40;
        const bendY = h * 0.44 - py * 18;
        drawGlow(g, bendX, bendY, Math.min(w, h) * 0.44, 'rgba(255,212,132,0.34)');
        drawGlow(g, bendX + 24, bendY + 8, 65, 'rgba(255,232,170,0.48)');

        // Winding stone garden path curving into mystery mist
        g.save();
        for (let i = 0; i < 14; i++) {
          const k = ((i / 14) + (st.walk * 0.25) % (1 / 14));
          const ease = k * k;
          const sx = w * 0.5 + Math.sin(k * 4.4 + st.walk * 0.6) * (w * 0.16) - px * (20 + ease * 110);
          const sy = h * 0.47 + ease * (h * 0.56);
          const sw = 12 + ease * 82;
          g.fillStyle = `rgba(175,185,180,${0.08 + (1 - k) * 0.14})`;
          g.beginPath(); g.ellipse(sx, sy, sw, sw * 0.3, 0, 0, TAU); g.fill();
        }
        g.restore();

        // Layered cedar silhouettes & drifting veil mist (strong parallax so peering reveals hidden depth!)
        for (let layer = 0; layer < 4; layer++) {
          const depth = (layer + 1) / 4;
          const par = 25 + depth * 125;
          const treeN = 7 - layer;
          for (let i = 0; i < treeN; i++) {
            // Leave an intriguing curving central gap
            const frac = (i + 0.5) / treeN;
            if (Math.abs(frac - (0.56 + Math.sin(layer * 1.6 + st.walk) * 0.08)) < 0.13) continue;
            const tx0 = frac * w * 1.3 - w * 0.15 - px * par;
            const tw = 16 + depth * 42;
            g.fillStyle = `rgb(${Math.round(8 + (1 - depth) * 14)},${Math.round(14 + (1 - depth) * 24)},${Math.round(18 + (1 - depth) * 28)})`;
            g.fillRect(tx0 - tw * 0.5, 0, tw, h);
            // Organic overhanging branches
            g.beginPath();
            g.ellipse(tx0, h * (0.14 + (i % 3) * 0.1), tw * 2.8, 34 + depth * 26, (i % 2 ? 0.25 : -0.25), 0, TAU);
            g.fill();
          }
          // Soft horizontal mist ribbon between layers
          const mg = g.createLinearGradient(0, h * 0.25, 0, h * 0.85);
          mg.addColorStop(0, 'rgba(130,175,185,0)');
          mg.addColorStop(0.5, `rgba(140,185,195,${0.085 * (1.1 - depth * 0.4)})`);
          mg.addColorStop(1, 'rgba(15,24,30,0)');
          g.fillStyle = mg;
          g.fillRect(0, h * 0.22 + Math.sin(t * 0.4 + layer) * 18, w, h * 0.62);
        }

        // Foreground mossy boulder occluder on right so peeking around reveals lantern
        g.fillStyle = '#090e10';
        g.beginPath();
        g.ellipse(w * 0.86 - px * 150, h * 0.86 - py * 20, w * 0.26, h * 0.34, -0.2, 0, TAU);
        g.fill();

        // Mysterious drifting golden fireflies peeking from behind trees
        for (let i = 0; i < 24; i++) {
          const fx = ((i * 0.17 + Math.sin(t * 0.4 + i) * 0.04) % 1) * w - px * (40 + (i % 4) * 28);
          const fy = (0.28 + (i % 7) * 0.08) * h + Math.cos(t * 0.7 + i) * 16;
          const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.1), 2);
          drawGlow(g, fx, fy, 12, `rgba(255,226,138,${pulse * 0.6})`);
        }
      }
    });
  });

  /* =======================================================================
   * 2. sp_nature_elements — S369 Light / S370 Water / S371 Material / S372 Airflow
   * ======================================================================= */
  scene('sp_nature_elements', (ctx) => {
    const mode = ctx.params.mode || 'light';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const gate = makeThrottle(60);

    const st = { diffuse: 1, mat: 'wood', temp: 0.5, gust: 0 };
    const ripples = [];
    const motes = Array.from({ length: 65 }, (_, i) => ({
      x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, ph: i * 0.9, sp: 0.015 + Math.random() * 0.025,
    }));
    const leaves = Array.from({ length: 28 }, (_, i) => ({
      x: 0.12 + (i % 7) * 0.13 + (i % 3) * 0.03,
      y: 0.08 + Math.floor(i / 7) * 0.19,
      rx: 35 + (i % 4) * 18, ry: 15 + (i % 3) * 8, ang: (i * 0.7) % Math.PI, ph: i * 1.1,
    }));
    const streams = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random(), y: 0.1 + Math.random() * 0.8, len: 70 + Math.random() * 140, sp: 0.18 + Math.random() * 0.24, ph: i * 0.6,
    }));
    const chimes = Array.from({ length: 6 }, (_, i) => ({ ang: 0, vel: 0, len: 55 + i * 14, note: [72, 74, 76, 79, 81, 84][i] }));

    if (mode === 'light') {
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-d="1">动态漫射光</button>
        <button class="sp_pill" data-d="0">静止硬直射</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.diffuse = +btn.dataset.d;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.diffuse ? '柔和树影与明暗层次随风微动' : '单一硬直射光：缺乏过渡与呼吸感', 2000);
        });
      });
    } else if (mode === 'material') {
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-m="wood">温润原木</button>
        <button class="sp_pill" data-m="stone">粗砺天然石</button>
        <button class="sp_pill" data-m="linen">手作亚麻</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.mat = btn.dataset.m;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          if (A.ok) {
            if (st.mat === 'wood') A.tone(240, { type: 'triangle', dur: 0.08, release: 0.12, gain: 0.18 });
            else if (st.mat === 'stone') A.click({ freq: 1850, q: 4, dur: 0.04, gain: 0.22 });
            else A.click({ freq: 900, q: 0.8, dur: 0.09, gain: 0.12, noise: 'pink' });
          }
        });
      });
    } else if (mode === 'airflow') {
      const dom = spBar(ctx, `
        <button class="sp_pill" data-t="0">清凉山风</button>
        <button class="sp_pill sp_on" data-t="0.5">冷暖交织</button>
        <button class="sp_pill" data-t="1">微暖晚风</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.temp = +btn.dataset.t;
          st.gust = 0.85;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
        });
      });
    }

    // Audio setup
    let ambN = null, drone = null, rev = null;
    if (A.ok) {
      rev = A.reverb(2.4, 2.3, 0.45);
      if (mode === 'light') {
        drone = A.osc('sine', 220, { gain: 0.032, dest: rev });
        A.osc('sine', 330, { gain: 0.018, dest: rev });
        A.lfo(drone.gain.gain, 0.22, 0.014);
      } else if (mode === 'water') {
        ambN = A.noise('pink', { gain: 0.055, filter: 'bandpass', freq: 780, q: 0.9 });
        A.lfo(ambN.filter.frequency, 0.35, 240);
        // Periodic gentle bamboo spout water drop
        ctx.every(2200, () => {
          if (!A.ok) return;
          const x = C.w * 0.72 + U.rand(-30, 30), y = C.h * 0.34 + U.rand(-20, 20);
          ripples.push({ x, y, r: 2, a: 0.9, sp: 58 });
          const f0 = U.rand(420, 620);
          A.tone(f0, { glide: f0 * 1.9, glideTime: 0.09, dur: 0.11, release: 0.22, gain: 0.13, pan: 0.35, dest: rev });
        });
      } else if (mode === 'material') {
        ambN = A.noise('brown', { gain: 0.018, filter: 'lowpass', freq: 380 });
      } else if (mode === 'airflow') {
        ambN = A.noise('pink', { gain: 0.06, filter: 'bandpass', freq: 520, q: 1.2 });
        A.lfo(ambN.filter.frequency, 0.2, 220);
      }
    }

    function dropAt(x, y, big = true) {
      ripples.push({ x, y, r: 3, a: big ? 1 : 0.55, sp: big ? 76 : 48 });
      if (big && ripples.length < 40) {
        ctx.after(140, () => ripples.push({ x, y, r: 3, a: 0.62, sp: 68 }));
      }
      if (A.ok) {
        const f0 = big ? U.rand(320, 520) : U.rand(550, 820);
        A.tone(f0, { glide: f0 * 1.85, glideTime: 0.09, dur: 0.12, release: 0.28, gain: big ? 0.16 : 0.05, pan: (x / Math.max(1, C.w) - 0.5) * 1.2, dest: rev });
      }
    }

    ctx.on('down', (p) => {
      if (mode === 'water') dropAt(p.x, p.y, true);
      else if (mode === 'material' && A.ok) {
        if (st.mat === 'wood') {
          A.tone(210, { glide: 155, glideTime: 0.06, type: 'triangle', dur: 0.07, release: 0.14, gain: 0.26 });
          A.click({ freq: 950, q: 2.5, dur: 0.02, gain: 0.16 });
        } else if (st.mat === 'stone') {
          A.click({ freq: 2400, q: 5, dur: 0.035, gain: 0.24 });
          A.tone(1180, { type: 'sine', dur: 0.05, release: 0.15, gain: 0.1 });
        } else {
          A.click({ freq: 720, q: 0.7, dur: 0.09, gain: 0.15, noise: 'pink' });
        }
        ctx.haptic && ctx.haptic(12);
      } else if (mode === 'airflow') {
        st.gust = 1.2;
        chimes.forEach((ch, idx) => { ch.vel += (idx % 2 ? 1 : -1) * U.rand(2.5, 4.5); });
        if (A.ok) {
          A.chord([72, 76, 79, 84], { midi: true, strum: 0.07, dur: 0.7, release: 1.5, gain: 0.11, dest: rev });
        }
      }
    });

    ctx.on('move', (p) => {
      const spd = Math.hypot(p.vx, p.vy);
      if (mode === 'water' && spd > 5 && gate()) dropAt(p.x, p.y, false);
      if (mode === 'material' && spd > 4 && gate() && A.ok) {
        const freq = st.mat === 'wood' ? 680 + spd * 14 : st.mat === 'stone' ? 1900 + spd * 22 : 1150 + spd * 10;
        const q = st.mat === 'stone' ? 2.5 : 1.0;
        A.click({ freq: safeFreq(freq), q, dur: 0.045, gain: Math.min(0.11, spd * 0.004), noise: st.mat === 'wood' ? 'brown' : 'pink', pan: (p.nx - 0.5) * 1.1 });
      }
      if (mode === 'airflow' && spd > 12 && gate()) {
        st.gust = Math.min(1.2, st.gust + 0.18);
        const ch = U.pick(chimes);
        ch.vel += (p.vx > 0 ? 1 : -1) * 1.8;
        if (A.ok) A.tone(A.mtof(ch.note), { type: 'sine', dur: 0.35, release: 1.1, gain: 0.055, pan: 0.45, dest: rev });
      }
    });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const mx = ctx.pointer.nx, my = ctx.pointer.ny;
      st.gust *= Math.exp(-dt * 1.3);

      if (mode === 'light') {
        // Warm architectural plaster wall
        const wall = g.createLinearGradient(0, 0, w, h);
        wall.addColorStop(0, st.diffuse ? '#2a241f' : '#151517');
        wall.addColorStop(1, st.diffuse ? '#151210' : '#0b0b0d');
        g.fillStyle = wall;
        g.fillRect(0, 0, w, h);

        // Subtle plaster texture grain
        g.fillStyle = 'rgba(255,245,225,0.015)';
        for (let i = 0; i < 60; i++) {
          g.fillRect((i * 137.5) % w, (i * 91.3) % h, 3, 2);
        }

        if (!st.diffuse) {
          // Stark harsh static spotlight beam
          const gx = w * (0.35 + mx * 0.35);
          const gy = h * (0.28 + my * 0.25);
          g.fillStyle = 'rgba(255,252,245,0.88)';
          g.beginPath(); g.ellipse(gx, gy, w * 0.15, h * 0.24, -0.25, 0, TAU); g.fill();
        } else {
          // Volumetric diffuse amber skylight & swaying dappled leaf shadows (komorebi)
          const sunX = w * (0.28 + mx * 0.44), sunY = h * (0.18 + my * 0.34);
          drawGlow(g, sunX, sunY, Math.max(w, h) * 0.62, 'rgba(255,226,162,0.52)');
          drawGlow(g, sunX + Math.sin(t * 0.5) * 40, sunY + 40, Math.max(w, h) * 0.38, 'rgba(255,242,205,0.34)');

          // Soft volumetric rays
          for (let i = 0; i < 9; i++) {
            const rx = w * (0.12 + i * 0.1) + Math.sin(t * 0.4 + i) * 28 + (mx - 0.5) * 90;
            const rg = g.createLinearGradient(rx, 0, rx - 140, h);
            rg.addColorStop(0, `rgba(255,236,184,${0.09 + 0.04 * Math.sin(t * 0.8 + i)})`);
            rg.addColorStop(1, 'rgba(255,220,145,0)');
            g.fillStyle = rg;
            g.beginPath();
            g.moveTo(rx - 26, 0); g.lineTo(rx + 26, 0);
            g.lineTo(rx - 95, h); g.lineTo(rx - 190, h);
            g.closePath(); g.fill();
          }

          // Soft swaying botanical shadow projections
          g.save();
          leaves.forEach((lf) => {
            const lx = lf.x * w + Math.sin(t * 0.9 + lf.ph) * 22 + (mx - 0.5) * 60;
            const ly = lf.y * h + Math.cos(t * 0.7 + lf.ph) * 14 + (my - 0.5) * 40;
            const ang = lf.ang + Math.sin(t * 1.1 + lf.ph) * 0.18;
            g.fillStyle = 'rgba(22,16,12,0.28)';
            g.beginPath();
            g.ellipse(lx, ly, lf.rx, lf.ry, ang, 0, TAU);
            g.fill();
          });
          g.restore();

          // Drifting luminous dust motes
          motes.forEach((m) => {
            m.y = (m.y - m.sp * dt + 1) % 1;
            const x = m.x * w + Math.sin(t * 0.8 + m.ph) * 18;
            const y = m.y * h;
            const a = 0.25 + 0.45 * Math.sin(t * 2 + m.ph);
            g.fillStyle = `rgba(255,244,210,${a})`;
            g.beginPath(); g.arc(x, y, m.r, 0, TAU); g.fill();
          });
        }
      } else if (mode === 'water') {
        // Tranquil dark architectural reflecting pool
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#09151c');
        bg.addColorStop(0.5, '#0c202a');
        bg.addColorStop(1, '#071117');
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Warm reflected lantern & moon shimmer bands on water
        const lx = w * 0.62, ly = h * 0.22;
        drawGlow(g, lx, ly, Math.min(w, h) * 0.36, 'rgba(255,210,138,0.24)');
        for (let i = 0; i < 24; i++) {
          const y = h * 0.14 + (i / 24) * h * 0.82;
          const wave = Math.sin(t * 1.8 + i * 0.65) * 26;
          const ww = 30 + (i * 5) + Math.cos(t * 1.3 + i) * 18;
          g.fillStyle = `rgba(255,222,158,${0.12 * Math.exp(-Math.abs(i - 8) * 0.08)})`;
          g.fillRect(lx - ww * 0.5 + wave, y, ww, 2.2);
        }

        // Subtle caustic web lines
        g.strokeStyle = 'rgba(130,210,235,0.065)';
        g.lineWidth = 1.2;
        for (let i = 0; i < 12; i++) {
          g.beginPath();
          for (let x = 0; x <= w; x += 48) {
            const y = (i / 12) * h + Math.sin(x * 0.012 + t * 1.1 + i) * 16 + Math.cos(x * 0.007 - t * 0.8) * 12;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.stroke();
        }

        // Dark Zen stepping stones
        const stones = [{ x: 0.22, y: 0.32, rx: 46, ry: 26 }, { x: 0.82, y: 0.66, rx: 58, ry: 32 }];
        stones.forEach((s) => {
          g.fillStyle = '#151c20';
          g.beginPath(); g.ellipse(s.x * w, s.y * h, s.rx, s.ry, 0.15, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(180,220,235,0.16)';
          g.lineWidth = 1.5;
          g.beginPath(); g.ellipse(s.x * w, s.y * h, s.rx + 4 + Math.sin(t * 2) * 2, s.ry + 2, 0.15, 0, TAU); g.stroke();
        });

        // Expanding glossy ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += dt * rp.sp;
          rp.a -= dt * 0.42;
          if (rp.a <= 0) { ripples.splice(i, 1); continue; }
          g.strokeStyle = `rgba(215,242,255,${rp.a * 0.6})`;
          g.lineWidth = 1.6;
          g.beginPath();
          g.ellipse(rp.x, rp.y, rp.r, rp.r * 0.62, 0, 0, TAU);
          g.stroke();
          g.strokeStyle = `rgba(255,228,170,${rp.a * 0.28})`;
          g.lineWidth = 1;
          g.beginPath();
          g.ellipse(rp.x, rp.y, rp.r * 0.72, rp.r * 0.44, 0, 0, TAU);
          g.stroke();
        }
      } else if (mode === 'material') {
        // Tactile close-up natural material surfaces with interactive raking light
        const lx = ctx.pointer.x, ly = ctx.pointer.y;
        if (st.mat === 'wood') {
          g.fillStyle = '#2d1c12';
          g.fillRect(0, 0, w, h);
          // Flowing organic cedar wood grain lines
          for (let y = 0; y < h; y += 5) {
            const n = U.noise2(y * 0.015, 2.3);
            g.strokeStyle = `rgba(${102 + Math.floor(n * 45)},${62 + Math.floor(n * 30)},${36 + Math.floor(n * 18)},0.45)`;
            g.lineWidth = 2.4;
            g.beginPath();
            for (let x = 0; x <= w; x += 28) {
              const knot = Math.exp(-((x - w * 0.62) ** 2 + (y - h * 0.46) ** 2) / 14000);
              const dy = (U.noise2(x * 0.004, y * 0.016) - 0.5) * 24 + knot * (y < h * 0.46 ? -26 : 26);
              if (x === 0) g.moveTo(x, y + dy); else g.lineTo(x, y + dy);
            }
            g.stroke();
          }
          drawGlow(g, w * 0.62, h * 0.46, 48, 'rgba(32,16,8,0.58)');
          drawGlow(g, lx, ly, Math.min(w, h) * 0.55, 'rgba(255,212,148,0.28)');
        } else if (st.mat === 'stone') {
          g.fillStyle = '#232528';
          g.fillRect(0, 0, w, h);
          // Layered natural slate strata & mineral quartz veins
          for (let i = 0; i < 42; i++) {
            const y0 = (i / 42) * h;
            const shade = 26 + Math.floor(U.noise2(i * 0.5, 1.2) * 28);
            g.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
            g.beginPath();
            g.moveTo(0, y0);
            for (let x = 0; x <= w; x += 40) {
              g.lineTo(x, y0 + (U.noise2(x * 0.006, i * 0.4) - 0.5) * 32);
            }
            g.lineTo(w, y0 + 36); g.lineTo(0, y0 + 36); g.closePath(); g.fill();
          }
          // Subtle mineral veins
          g.strokeStyle = 'rgba(225,222,215,0.14)';
          g.lineWidth = 1.4;
          for (let v = 0; v < 5; v++) {
            g.beginPath();
            let vx = (0.1 + v * 0.2) * w, vy = 0;
            g.moveTo(vx, vy);
            for (let k = 0; k < 18; k++) {
              vx += (U.noise2(k * 0.7, v * 3.1) - 0.45) * 45;
              vy += h / 17;
              g.lineTo(vx, vy);
            }
            g.stroke();
          }
          drawGlow(g, lx, ly, Math.min(w, h) * 0.48, 'rgba(245,240,225,0.26)');
        } else {
          // Warm handwoven natural linen warp & weft
          g.fillStyle = '#2c2721';
          g.fillRect(0, 0, w, h);
          const step = 10;
          for (let x = 0; x < w; x += step) {
            const n = U.noise2(x * 0.08, 1.1);
            g.strokeStyle = `rgba(${188 + Math.floor(n * 35)},${172 + Math.floor(n * 30)},${148 + Math.floor(n * 24)},0.22)`;
            g.lineWidth = 1.5 + n * 1.4;
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (n - 0.5) * 4, h); g.stroke();
          }
          for (let y = 0; y < h; y += step) {
            const n = U.noise2(2.4, y * 0.08);
            g.strokeStyle = `rgba(${198 + Math.floor(n * 30)},${182 + Math.floor(n * 25)},${156 + Math.floor(n * 22)},0.22)`;
            g.lineWidth = 1.5 + n * 1.4;
            g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (n - 0.5) * 4); g.stroke();
          }
          drawGlow(g, lx, ly, Math.min(w, h) * 0.5, 'rgba(255,236,195,0.28)');
        }
        // Soft tactile fingertip ring
        g.strokeStyle = 'rgba(255,242,216,0.38)';
        g.lineWidth = 1.2;
        g.beginPath(); g.arc(lx, ly, 22 + Math.sin(t * 4) * 2, 0, TAU); g.stroke();
      } else {
        // S372 Thermal and airflow variability
        const effTemp = st.temp === 0.5 ? (0.5 + 0.45 * Math.sin(t * 0.45 + (mx - 0.5) * 2)) : st.temp;
        if (A.ok && ambN) {
          const now = A.now();
          setParam(ambN.filter.frequency, safeFreq(380 + (1 - effTemp) * 320 + st.gust * 460), now, 0.14);
          setParam(ambN.gain.gain, 0.05 + st.gust * 0.055, now, 0.14);
        }
        // Background shifts subtly between cool silver-blue draft & warm sunset draft
        const bg = g.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, `rgb(${Math.round(U.lerp(13, 38, effTemp))},${Math.round(U.lerp(24, 24, effTemp))},${Math.round(U.lerp(42, 22, effTemp))})`);
        bg.addColorStop(1, `rgb(${Math.round(U.lerp(10, 22, effTemp))},${Math.round(U.lerp(16, 15, effTemp))},${Math.round(U.lerp(26, 16, effTemp))})`);
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);

        // Luminous airflow streamlines
        const windSpd = 1 + st.gust * 2.2 + Math.abs(ctx.pointer.vx) * 0.04;
        streams.forEach((s) => {
          s.x = (s.x + dt * s.sp * windSpd) % 1.25;
          const sx = (s.x - 0.12) * w;
          const sy = s.y * h + Math.sin(t * 1.6 + s.ph + s.x * 5) * 22;
          const col = effTemp < 0.45
            ? `rgba(155,220,255,${0.26 + st.gust * 0.2})`
            : effTemp > 0.6
              ? `rgba(255,196,132,${0.26 + st.gust * 0.2})`
              : (s.ph % 1.2 > 0.6 ? 'rgba(160,225,255,0.24)' : 'rgba(255,200,140,0.24)');
          g.strokeStyle = col;
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(sx, sy);
          g.bezierCurveTo(sx + s.len * 0.35, sy - 14, sx + s.len * 0.7, sy + 14, sx + s.len, sy + Math.sin(t + s.ph) * 10);
          g.stroke();
        });

        // Translucent billowing sheer linen curtain drapes
        for (let c = 0; c < 4; c++) {
          const baseX = w * (0.14 + c * 0.14);
          g.save();
          const cg = g.createLinearGradient(baseX, 0, baseX + 130, h);
          cg.addColorStop(0, `rgba(${Math.round(U.lerp(210, 255, effTemp))},${Math.round(U.lerp(232, 234, effTemp))},${Math.round(U.lerp(250, 212, effTemp))},0.16)`);
          cg.addColorStop(1, 'rgba(255,255,255,0.03)');
          g.fillStyle = cg;
          g.beginPath();
          g.moveTo(baseX, 0);
          for (let y = 0; y <= h; y += 24) {
            const k = y / h;
            const billow = (Math.sin(t * 2.1 + k * 4.2 + c) * 32 + 45 * k * (0.6 + st.gust)) * k;
            g.lineTo(baseX + 86 + billow + (mx - 0.5) * 40 * k, y);
          }
          for (let y = h; y >= 0; y -= 24) {
            const k = y / h;
            const billow = (Math.sin(t * 2.1 + k * 4.2 + c - 0.4) * 28 + 38 * k * (0.6 + st.gust)) * k;
            g.lineTo(baseX + billow + (mx - 0.5) * 32 * k, y);
          }
          g.closePath();
          g.fill();
          g.restore();
        }

        // Swaying wind chime at top-right
        const chX = w * 0.78, chY = 92;
        g.strokeStyle = 'rgba(235,220,195,0.45)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(chX - 52, chY); g.lineTo(chX + 52, chY); g.stroke();
        chimes.forEach((ch, idx) => {
          const force = (Math.sin(t * 1.9 + idx * 0.9) * 0.5 + st.gust * 2.2) - ch.ang * 14 - ch.vel * 1.8;
          ch.vel += force * dt;
          ch.ang += ch.vel * dt;
          const x0 = chX - 42 + idx * 17;
          const x1 = x0 + Math.sin(ch.ang) * ch.len;
          const y1 = chY + Math.cos(ch.ang) * ch.len;
          g.strokeStyle = effTemp > 0.55 ? 'rgba(255,214,154,0.75)' : 'rgba(185,232,255,0.75)';
          g.lineWidth = 3.2;
          g.beginPath(); g.moveTo(x0, chY); g.lineTo(x1, y1); g.stroke();
        });
      }
    });
  });

  /* =======================================================================
   * 3. sp_immersive_art — S373 Immersive Art / S374 Interactive Install / S375 Borderless
   * ======================================================================= */
  scene('sp_immersive_art', (ctx) => {
    const mode = ctx.params.mode || 'immersive';
    const A = ctx.A;
    const gate = makeThrottle(65);
    let rev = null;
    if (A.ok) rev = A.reverb(3.2, 2.5, 0.55);

    if (mode === 'immersive') {
      // Safe GLSL ES 1.00 volumetric light cathedral shader + architectural reflection overlay
      const st = { bloom: 0 };
      const S = ctx.shader(`
        uniform float u_bloom;
        void main() {
          vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
          vec2 m = (u_mouse - 0.5) * 1.4;
          vec2 p = uv - m * 0.25;
          float floorMask = 1.0 - smoothstep(-0.45, -0.12, uv.y);
          vec2 q = vec2(p.x, mix(p.y, -p.y - 0.36, floorMask));
          float w1 = fbm(vec2(q.x * 2.4 + u_time * 0.16, q.y * 1.4 - u_time * 0.22));
          float w2 = fbm(vec2(q.x * 4.2 - u_time * 0.2, q.y * 2.6 + w1 * 1.4));
          float curtain = pow(clamp(sin(q.x * 7.0 + w1 * 5.0 + u_time * 0.5) * 0.5 + 0.5, 0.001, 1.0), 2.2);
          vec3 c1 = palette(w2 + u_time * 0.04, vec3(0.18, 0.16, 0.28), vec3(0.42, 0.34, 0.48), vec3(1.0, 0.85, 0.7), vec3(0.05, 0.22, 0.45));
          vec3 col = c1 * (0.45 + 0.95 * curtain) * (0.65 + 0.5 * w2);
          float core = exp(-length(p) * (2.2 - u_bloom * 0.9));
          col += vec3(0.95, 0.78, 0.55) * core * (0.45 + u_bloom * 0.7);
          col *= mix(1.0, 0.62, floorMask);
          col = col / (1.0 + col * 0.35);
          gl_FragColor = vec4(col, 1.0);
        }
      `, { scale: 0.65, uniforms: { u_bloom: () => st.bloom } });

      const C = ctx.canvas2d({ z: 2 });
      const { g } = C;
      let pad1 = null, pad2 = null;
      if (A.ok) {
        pad1 = A.osc('sine', 110, { gain: 0.045, dest: rev });
        pad2 = A.osc('triangle', 165, { gain: 0.028, dest: rev });
        A.osc('sine', 247.5, { gain: 0.018, dest: rev });
      }
      ctx.on('down', () => {
        if (A.ok) A.chord([57, 64, 69, 73, 76], { midi: true, strum: 0.07, dur: 1.6, release: 2.4, gain: 0.14, dest: rev });
      });
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        st.bloom = U.lerp(st.bloom, ctx.pointer.down ? 1 : 0, Math.min(1, dt * 3));
        C.clear();
        if (!S.ok) {
          const fb = g.createLinearGradient(0, 0, w, h);
          fb.addColorStop(0, '#101028'); fb.addColorStop(0.5, '#2b1d4a'); fb.addColorStop(1, '#0c0c1c');
          g.fillStyle = fb; g.fillRect(0, 0, w, h);
          drawGlow(g, w * 0.54, h * 0.42, Math.min(w, h) * 0.52, `rgba(210,165,255,${0.3 + st.bloom * 0.35})`);
        }
        // Subtle horizon mirror-floor seam & cathedral light beams
        const hy = h * 0.68;
        g.strokeStyle = 'rgba(255,245,230,0.12)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, hy); g.lineTo(w, hy); g.stroke();
        // Subtle viewer silhouette standing immersed inside the hall
        const sx = w * 0.56 - (ctx.pointer.nx - 0.5) * 40;
        g.fillStyle = 'rgba(6,6,12,0.82)';
        g.beginPath(); g.arc(sx, hy - 34, 7.5, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(sx, hy - 12, 11, 18, 0, 0, TAU); g.fill();
        // Reflection of silhouette
        g.fillStyle = 'rgba(6,6,12,0.34)';
        g.beginPath(); g.ellipse(sx, hy + 18, 10, 22, 0, 0, TAU); g.fill();
        if (A.ok && pad1) {
          const now = A.now();
          setParam(pad2.osc.frequency, safeFreq(165 + (ctx.pointer.nx - 0.5) * 18), now, 0.2);
          setParam(pad1.gain.gain, 0.045 + st.bloom * 0.03, now, 0.15);
        }
      });
      return;
    }

    const C = ctx.canvas2d();
    const { g } = C;

    if (mode === 'installation') {
      // Interactive museum kinetic light-reed matrix
      const cols = 22, rows = 13;
      const rods = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          rods.push({ u: (c + 0.5) / cols, v: (r + 0.5) / rows, ax: 0, ay: 0, vx: 0, vy: 0, glow: 0 });
        }
      }
      const pulses = [];
      const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
      if (A.ok) A.osc('sine', 130.8, { gain: 0.025, dest: rev });

      ctx.on('down', (p) => {
        pulses.push({ x: p.x, y: p.y, r: 10, a: 1 });
        if (A.ok) A.chord([60, 67, 72, 76], { midi: true, strum: 0.04, dur: 0.7, release: 1.3, gain: 0.14, dest: rev });
      });
      ctx.on('move', (p) => {
        if (Math.hypot(p.vx, p.vy) > 6 && gate() && A.ok) {
          const idx = Math.floor(U.clamp(p.nx, 0, 0.99) * scale.length);
          A.tone(A.mtof(scale[idx]), { type: 'sine', dur: 0.18, release: 0.65, gain: 0.06, pan: (p.nx - 0.5) * 1.4, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        C.clear('#07080f');
        for (let i = pulses.length - 1; i >= 0; i--) {
          pulses[i].r += dt * 420;
          pulses[i].a -= dt * 0.9;
          if (pulses[i].a <= 0) pulses.splice(i, 1);
        }
        const mx = ctx.pointer.x, my = ctx.pointer.y;
        rods.forEach((rd) => {
          // Perspective floor projection
          const persp = 0.55 + rd.v * 0.55;
          const bx = w * 0.5 + (rd.u - 0.5) * w * 0.96 * persp;
          const by = h * 0.18 + rd.v * h * 0.76;
          const dx = bx - mx, dy = by - my;
          const dist = Math.hypot(dx, dy) + 1;
          if (dist < 140) {
            const push = (1 - dist / 140) * 16;
            rd.vx += (dx / dist) * push * dt * 20;
            rd.vy += (dy / dist) * push * dt * 20;
            rd.glow = Math.max(rd.glow, 1 - dist / 140);
          }
          pulses.forEach((pl) => {
            const pd = Math.abs(Math.hypot(bx - pl.x, by - pl.y) - pl.r);
            if (pd < 42) {
              const k = (1 - pd / 42) * pl.a;
              rd.vy -= k * 240 * dt;
              rd.glow = Math.max(rd.glow, k);
            }
          });
          // Spring return
          rd.vx += (-rd.ax * 22 - rd.vx * 4.5) * dt;
          rd.vy += (-rd.ay * 22 - rd.vy * 4.5) * dt;
          rd.ax = U.clamp(rd.ax + rd.vx * dt, -48, 48);
          rd.ay = U.clamp(rd.ay + rd.vy * dt, -48, 48);
          rd.glow *= Math.exp(-dt * 2.1);

          const len = 22 + rd.v * 28;
          const tx = bx + rd.ax + Math.sin(t * 1.4 + rd.u * 6) * 2.5;
          const ty = by - len + rd.ay;
          const hue = (245 - rd.glow * 190 + t * 14 + rd.u * 40) % 360;
          g.strokeStyle = U.hsl(hue, 75, 42 + rd.glow * 38, 0.35 + rd.glow * 0.6);
          g.lineWidth = 1.4 + rd.v * 1.2;
          g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
          g.fillStyle = U.hsl(hue, 90, 68 + rd.glow * 25, 0.55 + rd.glow * 0.45);
          g.beginPath(); g.arc(tx, ty, 2 + rd.v * 1.6 + rd.glow * 2.8, 0, TAU); g.fill();
        });
      });
    } else {
      // S375 Borderless space (teamLab inspired — migrating flocks crossing wall & floor seams!)
      const st = { showWalls: 1 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-w="1">显隐空间墙界</button>
        <button class="sp_pill" data-w="0">纯粹无界流光</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.showWalls = +btn.dataset.w;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
        });
      });

      const flocks = Array.from({ length: 68 }, (_, i) => ({
        x: Math.random(), y: Math.random(),
        vx: (Math.random() - 0.5) * 0.14, vy: (Math.random() - 0.5) * 0.1,
        hue: (i * 11 + 260) % 360, sz: 5 + (i % 5) * 2.2, ph: i * 0.8, trail: [],
      }));
      const blooms = [];
      if (A.ok) {
        A.osc('sine', 146.8, { gain: 0.025, dest: rev });
        A.osc('sine', 220, { gain: 0.018, dest: rev });
      }
      ctx.on('down', (p) => {
        blooms.push({ x: p.x, y: p.y, r: 4, a: 1, hue: U.rand(290, 390) % 360 });
        for (let i = 0; i < 6; i++) {
          const fl = U.pick(flocks);
          fl.x = p.nx; fl.y = p.ny;
          const a = (i / 6) * TAU + Math.random();
          fl.vx = Math.cos(a) * 0.22; fl.vy = Math.sin(a) * 0.18;
        }
        if (A.ok) {
          A.pluck(A.mtof(U.pick([62, 66, 69, 73, 74, 78])), { gain: 0.15, dur: 1.6, pan: (p.nx - 0.5) * 1.4, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        g.fillStyle = 'rgba(6,7,14,0.18)';
        g.fillRect(0, 0, w, h);

        // Subtle architectural room corner/floor seams that artworks cross freely!
        if (st.showWalls) {
          g.strokeStyle = 'rgba(255,255,255,0.09)';
          g.lineWidth = 1;
          const lx = w * 0.28, rx = w * 0.72, topY = h * 0.22, botY = h * 0.72;
          g.beginPath();
          g.moveTo(lx, topY); g.lineTo(rx, topY); g.lineTo(rx, botY); g.lineTo(lx, botY); g.closePath();
          g.moveTo(0, 0); g.lineTo(lx, topY);
          g.moveTo(w, 0); g.lineTo(rx, topY);
          g.moveTo(0, h); g.lineTo(lx, botY);
          g.moveTo(w, h); g.lineTo(rx, botY);
          g.stroke();
        }

        // Blooming light flowers dissolving across seams
        for (let i = blooms.length - 1; i >= 0; i--) {
          const b = blooms[i];
          b.r += dt * 75;
          b.a -= dt * 0.38;
          if (b.a <= 0) { blooms.splice(i, 1); continue; }
          g.save();
          g.translate(b.x, b.y);
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * TAU + t * 0.4;
            g.fillStyle = U.hsl((b.hue + k * 8) % 360, 88, 68, b.a * 0.35);
            g.beginPath();
            g.ellipse(Math.cos(ang) * b.r * 0.45, Math.sin(ang) * b.r * 0.45, b.r * 0.34, b.r * 0.14, ang, 0, TAU);
            g.fill();
          }
          g.restore();
        }

        // Luminous butterflies flying seamlessly across room boundaries
        const mx = ctx.pointer.nx, my = ctx.pointer.ny;
        flocks.forEach((f) => {
          const dx = mx - f.x, dy = my - f.y;
          const d = Math.hypot(dx, dy) + 0.01;
          f.vx += (dx / d * 0.08 + Math.sin(t * 0.9 + f.ph) * 0.05) * dt;
          f.vy += (dy / d * 0.08 + Math.cos(t * 1.1 + f.ph) * 0.05) * dt;
          f.vx *= 0.985; f.vy *= 0.985;
          f.x = (f.x + f.vx * dt + 1) % 1;
          f.y = (f.y + f.vy * dt + 1) % 1;
          const x = f.x * w, y = f.y * h;
          const ang = Math.atan2(f.vy, f.vx);
          const wing = Math.abs(Math.sin(t * 9 + f.ph));
          const hue = (f.hue + t * 22) % 360;
          drawGlow(g, x, y, f.sz * 3.2, U.hsl(hue, 92, 68, 0.24));
          g.save();
          g.translate(x, y);
          g.rotate(ang);
          g.fillStyle = U.hsl(hue, 95, 76, 0.88);
          g.beginPath(); g.ellipse(-2, -f.sz * 0.45 * wing, f.sz * 0.85, f.sz * 0.55 * (0.25 + wing), -0.4, 0, TAU); g.fill();
          g.beginPath(); g.ellipse(-2, f.sz * 0.45 * wing, f.sz * 0.85, f.sz * 0.55 * (0.25 + wing), 0.4, 0, TAU); g.fill();
          g.restore();
        });
      });
    }
  });

  /* =======================================================================
   * 4. sp_4dx — S376 4DX / S377 Motion Seat / S378 Environmental Effects
   * ======================================================================= */
  scene('sp_4dx', (ctx) => {
    const mode = ctx.params.mode || '4dx';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;

    const st = {
      pitch: 0, roll: 0, heave: 0, seatOn: 1,
      env: 'mist', burst: 0, burstType: 'dive', heat: 0, mist: 0, wind: 0, flash: 0,
    };
    const mistDrops = Array.from({ length: 70 }, () => ({
      x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 4, a: 0, vy: 0.04 + Math.random() * 0.08,
    }));
    const streaks = Array.from({ length: 65 }, () => ({
      ang: Math.random() * TAU, dist: Math.random(), sp: 0.6 + Math.random() * 1.1,
    }));

    function triggerBurst(type) {
      st.burstType = type;
      st.burst = 1;
      if (type === 'dive') {
        st.heave = 1.2; st.pitch = -0.5;
        ctx.shake(12, 340); ctx.haptic([40, 20, 60]);
        ctx.caption('俯冲失重 · 座椅猛沉', 1300);
        if (A.ok) { A.thump({ freq: 140, to: 34, dur: 0.45, gain: 0.55 }); }
      } else if (type === 'mist') {
        st.mist = 1;
        mistDrops.forEach((d) => { d.x = Math.random(); d.y = Math.random(); d.a = 0.6 + Math.random() * 0.4; });
        ctx.caption('水雾喷射 · 冰凉扑面', 1300);
        if (A.ok) A.click({ filter: 'highpass', freq: 3400, q: 0.7, dur: 0.28, gain: 0.28, noise: 'white' });
      } else if (type === 'wind') {
        st.wind = 1;
        ctx.shake(5, 260); ctx.caption('强风掠耳 · 画面飞驰', 1300);
        if (A.ok) A.click({ filter: 'bandpass', freq: 720, q: 1.2, dur: 0.45, gain: 0.34, noise: 'pink' });
      } else if (type === 'heat') {
        st.heat = 1;
        ctx.flash('#ff8833', 280, 0.26); ctx.caption('热浪涌来 · 暖风炙面', 1300);
        if (A.ok) A.thump({ freq: 95, to: 42, dur: 0.5, gain: 0.42, click: false });
      }
    }

    if (mode === '4dx') {
      const dom = spBar(ctx, `
        <button class="sp_pill" data-fx="dive">俯冲冲击</button>
        <button class="sp_pill" data-fx="mist">瀑布水雾</button>
        <button class="sp_pill" data-fx="wind">峡谷疾风</button>
        <button class="sp_pill" data-fx="heat">火焰热浪</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => triggerBurst(btn.dataset.fx));
      });
      ctx.after(1400, () => triggerBurst('dive'));
      ctx.every(4800, () => triggerBurst(U.pick(['dive', 'mist', 'wind', 'heat'])));
    } else if (mode === 'seat') {
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-s="1">动感座椅：开</button>
        <button class="sp_pill" data-s="0">普通静止影院</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.seatOn = +btn.dataset.s;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
        });
      });
    } else {
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-e="mist">海风水雾</button>
        <button class="sp_pill" data-e="wind">松林清风</button>
        <button class="sp_pill" data-e="heat">沙漠热浪</button>
        <button class="sp_pill" data-e="storm">雷雨闪雾</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.env = btn.dataset.e;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          if (st.env === 'mist') triggerBurst('mist');
          else if (st.env === 'wind') triggerBurst('wind');
          else if (st.env === 'heat') triggerBurst('heat');
          else { st.flash = 1; ctx.shake(7, 250); if (A.ok) A.thump({ freq: 110, to: 30, dur: 0.65, gain: 0.55 }); }
        });
      });
      ctx.after(900, () => triggerBurst('mist'));
    }

    let rumble = null, airN = null;
    if (A.ok) {
      rumble = A.osc('sine', 48, { gain: 0.045 });
      airN = A.noise('pink', { gain: 0.055, filter: 'bandpass', freq: 520, q: 0.8 });
    }

    ctx.on('down', () => {
      if (mode === '4dx') triggerBurst(U.pick(['dive', 'mist', 'wind', 'heat']));
      else if (mode === 'seat') {
        if (!st.seatOn) return;
        st.heave = 1.4;
        ctx.shake(11, 300); ctx.haptic(50);
        if (A.ok) { A.thump({ freq: 130, to: 36, dur: 0.4, gain: 0.5 }); A.click({ freq: 1400, dur: 0.08, gain: 0.14, noise: 'white' }); }
      } else {
        if (st.env === 'storm') { st.flash = 1; ctx.shake(8, 280); if (A.ok) A.thump({ freq: 100, to: 28, dur: 0.6, gain: 0.5 }); }
        else triggerBurst(st.env);
      }
    });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const mx = ctx.pointer.nx - 0.5, my = ctx.pointer.ny - 0.5;
      st.burst *= Math.exp(-dt * 2.1);
      st.heave *= Math.exp(-dt * 3.4);
      st.mist *= Math.exp(-dt * 0.45);
      st.wind *= Math.exp(-dt * 1.4);
      st.heat *= Math.exp(-dt * 1.2);
      st.flash *= Math.exp(-dt * 4.5);

      const motionScale = mode === 'seat' ? (st.seatOn ? 1 : 0) : (mode === '4dx' ? 0.9 : 0.25);
      const targetRoll = (Math.sin(t * 0.85) * 0.14 + mx * 0.42) * motionScale;
      const targetPitch = (Math.cos(t * 1.1) * 0.16 + my * 0.48 - st.heave * 0.35) * motionScale;
      st.roll = U.lerp(st.roll, targetRoll, Math.min(1, dt * 6));
      st.pitch = U.lerp(st.pitch, targetPitch, Math.min(1, dt * 6));

      if (A.ok && rumble && airN) {
        const now = A.now();
        const act = Math.abs(st.roll) + Math.abs(st.pitch) + st.heave;
        setParam(rumble.osc.frequency, safeFreq(40 + act * 38), now, 0.08);
        setParam(rumble.gain.gain, (mode === 'seat' && !st.seatOn) ? 0.004 : Math.min(0.11, 0.035 + act * 0.06), now, 0.08);
        const envFreq = st.env === 'mist' ? 1800 : st.env === 'heat' ? 320 : st.env === 'storm' ? 680 : 960;
        setParam(airN.filter.frequency, safeFreq((mode === 'env' ? envFreq : 540) + st.wind * 700 + act * 420), now, 0.1);
      }

      C.clear('#07080c');
      // Cinema flight tunnel / environment view tilted by motion seat
      g.save();
      g.translate(w * 0.5, h * 0.48 + st.pitch * h * 0.28 + st.heave * 24);
      g.rotate(st.roll);

      // Sky / canyon / sea horizon
      const skyG = g.createLinearGradient(0, -h * 0.7, 0, h * 0.7);
      if (mode === 'env' && st.env === 'heat') {
        skyG.addColorStop(0, '#3a1a0e'); skyG.addColorStop(0.5, '#a64d1d'); skyG.addColorStop(1, '#261209');
      } else if (mode === 'env' && st.env === 'storm') {
        skyG.addColorStop(0, '#09101a'); skyG.addColorStop(0.5, '#1b2b3d'); skyG.addColorStop(1, '#080e15');
      } else if (mode === 'env' && st.env === 'wind') {
        skyG.addColorStop(0, '#0c2329'); skyG.addColorStop(0.5, '#2a5a52'); skyG.addColorStop(1, '#0c1c18');
      } else {
        skyG.addColorStop(0, '#0b1428'); skyG.addColorStop(0.48, '#284572'); skyG.addColorStop(0.54, '#182436'); skyG.addColorStop(1, '#080c14');
      }
      g.fillStyle = skyG;
      g.fillRect(-w, -h, w * 2, h * 2);

      // Perspective rushing motion rings / canyon hoops (4DX & Motion Seat)
      if (mode !== 'env') {
        for (let i = 0; i < 12; i++) {
          const z = ((i / 12 + t * 0.52) % 1);
          const sc = Math.pow(z, 2.2) * Math.max(w, h) * 0.85;
          const cx = Math.sin(t * 0.9 - z * 3) * (1 - z) * 140;
          const cy = Math.cos(t * 1.1 - z * 2.5) * (1 - z) * 90;
          g.strokeStyle = `rgba(145,215,255,${z * 0.42})`;
          g.lineWidth = 1 + z * 3;
          g.beginPath(); g.ellipse(cx, cy, sc * 0.9, sc * 0.52, 0, 0, TAU); g.stroke();
        }
        // Perspective flight track rails
        g.strokeStyle = 'rgba(255,210,145,0.45)';
        g.lineWidth = 3;
        [-1, 1].forEach((side) => {
          g.beginPath();
          g.moveTo(side * 12, 0);
          g.quadraticCurveTo(side * w * 0.14, h * 0.25, side * w * 0.44, h * 0.8);
          g.stroke();
        });
      } else {
        // Framed cinema screen inside dark theater so effects visibly spill OUTSIDE screen!
        const sw = Math.min(w * 0.64, 720), sh = sw * 0.52;
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 2;
        rrect(g, -sw * 0.5, -sh * 0.5, sw, sh, 8);
        g.stroke();
        // Distant scenic silhouette inside screen
        drawGlow(g, 0, -sh * 0.08, sw * 0.4, st.env === 'heat' ? 'rgba(255,165,70,0.5)' : 'rgba(155,225,255,0.34)');
      }
      g.restore();

      // Speed streaks & wind ribbons across full viewport
      const windAmt = (mode === '4dx' ? 0.35 + st.wind : mode === 'seat' ? (st.seatOn ? 0.45 : 0.1) : (st.env === 'wind' || st.env === 'storm' ? 0.95 : 0.12));
      if (windAmt > 0.15) {
        g.strokeStyle = `rgba(210,238,255,${0.25 * windAmt})`;
        g.lineWidth = 1.4;
        streaks.forEach((s) => {
          s.dist = (s.dist + dt * s.sp * (0.8 + windAmt)) % 1;
          const r0 = s.dist * Math.max(w, h) * 0.65;
          const r1 = r0 + 40 + windAmt * 70;
          g.beginPath();
          g.moveTo(w * 0.5 + Math.cos(s.ang) * r0, h * 0.48 + Math.sin(s.ang) * r0);
          g.lineTo(w * 0.5 + Math.cos(s.ang) * r1, h * 0.48 + Math.sin(s.ang) * r1);
          g.stroke();
        });
      }

      // Environmental Mist droplets hitting viewer lens
      const mistActive = st.mist > 0.03 || (mode === 'env' && (st.env === 'mist' || st.env === 'storm'));
      if (mistActive) {
        mistDrops.forEach((d) => {
          if (mode === 'env' && d.a < 0.25) { d.a = 0.55; d.x = Math.random(); d.y = Math.random(); }
          d.y = (d.y + dt * d.vy) % 1;
          d.a = mode === 'env' ? 0.48 : d.a * Math.exp(-dt * 0.4);
          g.fillStyle = `rgba(205,238,255,${d.a * 0.55})`;
          g.beginPath(); g.arc(d.x * w, d.y * h, d.r, 0, TAU); g.fill();
        });
      }

      // Thermal heat shimmer glow
      const heatAmt = st.heat + (mode === 'env' && st.env === 'heat' ? 0.55 : 0);
      if (heatAmt > 0.04) {
        drawGlow(g, w * 0.5, h * 0.85, Math.max(w, h) * 0.65, `rgba(255,130,45,${Math.min(0.45, heatAmt * 0.36)})`);
      }
      if (st.flash > 0.02) {
        g.fillStyle = `rgba(220,238,255,${st.flash * 0.45})`;
        g.fillRect(0, 0, w, h);
      }

      // Hydraulic Motion Seat live gimbal visualizer (right side, clear of UI)
      if (mode === 'seat') {
        const gx = w - 108, gy = h * 0.46;
        g.save();
        g.translate(gx, gy);
        g.fillStyle = 'rgba(10,12,20,0.58)';
        g.strokeStyle = 'rgba(255,255,255,0.18)';
        g.lineWidth = 1.2;
        rrect(g, -64, -74, 128, 148, 16);
        g.fill(); g.stroke();
        // Pistons
        const pL = 22 + st.roll * 26 - st.pitch * 18;
        const pR = 22 - st.roll * 26 - st.pitch * 18;
        g.strokeStyle = '#6ff0e0'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(-24, 48); g.lineTo(-24, 48 - pL); g.moveTo(24, 48); g.lineTo(24, 48 - pR); g.stroke();
        // Tilting seat profile
        g.save();
        g.translate(0, 12 - (pL + pR) * 0.5 + st.heave * 14);
        g.rotate(st.roll * 1.1);
        g.fillStyle = st.seatOn ? '#b9a1ff' : '#5e6270';
        rrect(g, -28, -32, 56, 32, 8); g.fill();
        rrect(g, -34, -4, 68, 12, 5); g.fill();
        g.restore();
        g.fillStyle = 'rgba(235,230,220,0.75)';
        g.font = '11px sans-serif'; g.textAlign = 'center';
        g.fillText(st.seatOn ? '俯仰 / 横滚 / 升降' : '已锁定静止', 0, 64);
        g.restore();
      }
    });
  });

  /* =======================================================================
   * 5. sp_multisensory — S379 Multisensory / S380 Crossmodal / S381 Sonic Seasoning / S382 Congruence
   * ======================================================================= */
  scene('sp_multisensory', (ctx) => {
    const mode = ctx.params.mode || 'multisensory';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const gate = makeThrottle(70);
    const rev = A.ok ? A.reverb(2.2, 2.2, 0.42) : null;

    if (mode === 'multisensory') {
      const L = { light: true, sound: true, scent: true, touch: true, overload: false };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-k="light">✦ 光影</button>
        <button class="sp_pill sp_on" data-k="sound">♪ 声景</button>
        <button class="sp_pill sp_on" data-k="scent">〰 暖香</button>
        <button class="sp_pill sp_on" data-k="touch">◎ 触韵</button>
        <button class="sp_pill" data-k="overload">过载对比</button>
      `);
      let drone = null, drone2 = null;
      if (A.ok) {
        drone = A.osc('sine', 196, { gain: 0.04, dest: rev });
        drone2 = A.osc('triangle', 293.7, { gain: 0.022, dest: rev });
      }
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.k;
          if (k === 'overload') {
            L.overload = !L.overload;
            btn.classList.toggle('sp_on', L.overload);
            ctx.caption(L.overload ? '刺激堆叠过载 ≠ 更好的多感官设计' : '回到协调统一的感官节奏', 2000);
          } else {
            L[k] = !L[k];
            btn.classList.toggle('sp_on', L[k]);
          }
        });
      });
      const rings = [];
      ctx.on('down', (p) => {
        if (L.touch) {
          rings.push({ x: p.x, y: p.y, r: 8, a: 1 });
          ctx.haptic([18, 30, 14]);
          if (A.ok && L.sound) A.tone(392, { type: 'sine', dur: 0.4, release: 0.9, gain: 0.12, dest: rev });
        }
      });
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        C.clear(L.overload ? `hsl(${(t * 280) % 360},40%,10%)` : '#09090d');
        if (A.ok && drone) {
          const now = A.now();
          setParam(drone.gain.gain, L.sound ? (L.overload ? 0.08 : 0.04) : 0.0001, now, 0.1);
          setParam(drone2.gain.gain, L.sound ? (L.overload ? 0.07 : 0.022) : 0.0001, now, 0.1);
          setParam(drone2.osc.frequency, safeFreq(L.overload ? 311 + Math.sin(t * 22) * 45 : 293.7), now, 0.05);
        }
        if (L.light) {
          drawGlow(g, cx, cy, Math.min(w, h) * 0.42, L.overload ? 'rgba(255,40,220,0.45)' : 'rgba(255,204,132,0.34)');
          drawGlow(g, cx, cy, 48 + Math.sin(t * 2.2) * 5, L.overload ? 'rgba(60,255,230,0.85)' : 'rgba(255,236,184,0.85)');
        } else {
          g.strokeStyle = 'rgba(255,255,255,0.18)';
          g.beginPath(); g.arc(cx, cy, 34, 0, TAU); g.stroke();
        }
        if (L.scent) {
          for (let s = 0; s < 5; s++) {
            g.strokeStyle = L.overload ? 'rgba(255,255,0,0.45)' : `rgba(235,205,175,${0.26 - s * 0.03})`;
            g.lineWidth = 2.2;
            g.beginPath();
            for (let y = 0; y < 180; y += 8) {
              const k = y / 180;
              const x = cx + Math.sin(t * 1.4 + s * 1.2 + k * 4.5) * (14 + k * 42) + (s - 2) * 14;
              if (y === 0) g.moveTo(x, cy - 20); else g.lineTo(x, cy - 20 - y);
            }
            g.stroke();
          }
        }
        if (L.sound) {
          for (let i = 0; i < 3; i++) {
            const rr = 58 + ((t * 28 + i * 48) % 140);
            const a = 1 - (rr - 58) / 140;
            g.strokeStyle = `rgba(185,161,255,${a * 0.35})`;
            g.lineWidth = 1.4;
            g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke();
          }
        }
        if (L.touch) {
          const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 2.6), 6);
          g.strokeStyle = `rgba(255,220,175,${0.25 + beat * 0.5})`;
          g.lineWidth = 2;
          g.beginPath(); g.arc(cx, cy, 42 + beat * 14, 0, TAU); g.stroke();
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          r.r += dt * 130; r.a -= dt * 0.9;
          if (r.a <= 0) { rings.splice(i, 1); continue; }
          g.strokeStyle = `rgba(255,232,195,${r.a * 0.6})`;
          g.lineWidth = 2;
          g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke();
        }
      });
    } else if (mode === 'crossmodal') {
      // S380 Crossmodal Correspondence: Bouba / Kiki & Pitch-Size-Brightness morph!
      let o1 = null, o2 = null;
      if (A.ok) {
        o1 = A.osc('sine', 180, { gain: 0.045, dest: rev });
        o2 = A.osc('triangle', 360, { gain: 0.008, dest: rev });
      }
      const st = { pulse: 0 };
      ctx.on('down', (p) => {
        st.pulse = 1;
        const sharp = p.nx;
        if (A.ok) {
          const f = U.lerp(165, 1040, sharp * sharp);
          A.tone(safeFreq(f), { type: sharp > 0.5 ? 'triangle' : 'sine', dur: 0.25, release: 0.6, gain: 0.18, dest: rev });
        }
        ctx.caption(sharp < 0.42 ? '圆润 · 柔和 · 低沉 — “Bouba”' : sharp > 0.58 ? '尖锐 · 明亮 · 高音 — “Kiki”' : '介于圆钝与尖锐之间', 1500);
      });
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        const sharp = U.clamp(ctx.pointer.moved ? ctx.pointer.nx : 0.5 + Math.sin(t * 0.7) * 0.42, 0, 1);
        const bright = U.clamp(1 - ctx.pointer.ny, 0, 1);
        st.pulse *= Math.exp(-dt * 4);

        if (A.ok && o1 && o2) {
          const now = A.now();
          const baseF = U.lerp(145, 760, sharp * 0.7 + bright * 0.3);
          setParam(o1.osc.frequency, safeFreq(baseF), now, 0.08);
          setParam(o2.osc.frequency, safeFreq(baseF * (1.5 + sharp * 1.2)), now, 0.08);
          setParam(o1.gain.gain, 0.055 * (1 - sharp * 0.5), now, 0.08);
          setParam(o2.gain.gain, 0.012 + sharp * 0.032, now, 0.08);
        }

        const bgL = Math.round(7 + bright * 9);
        C.clear(`hsl(${Math.round(U.lerp(24, 210, sharp))}, 24%, ${bgL}%)`);

        // Faint side labels Bouba <-> Kiki
        g.font = '600 18px sans-serif';
        g.fillStyle = `rgba(255,212,165,${0.25 + (1 - sharp) * 0.65})`;
        g.textAlign = 'left';
        g.fillText('BOUBA · 圆润低沉', Math.max(24, w * 0.08), cy);
        g.fillStyle = `rgba(145,235,255,${0.25 + sharp * 0.65})`;
        g.textAlign = 'right';
        g.fillText('KIKI · 尖锐清亮', w - Math.max(24, w * 0.08), cy);

        // Morphing central sculpture (plump round cloud <-> razor-sharp jagged star)
        const baseR = Math.min(w, h) * U.lerp(0.24, 0.14, bright * 0.6 + sharp * 0.2) * (1 + st.pulse * 0.12);
        const hue = U.lerp(26, 196, sharp);
        drawGlow(g, cx, cy, baseR * 2.1, U.hsl(hue, 80, 52 + bright * 18, 0.28));

        const pts = 18;
        g.save();
        g.translate(cx, cy);
        g.rotate(t * (0.25 + sharp * 0.55));
        g.beginPath();
        for (let i = 0; i <= pts * 4; i++) {
          const a = (i / (pts * 4)) * TAU;
          const wave = Math.cos(a * 9);
          const boubaR = baseR * (1 + 0.14 * Math.sin(a * 5 + t * 1.4));
          const kikiR = baseR * (0.62 + 0.62 * Math.pow(Math.abs(wave), 0.55) * (wave >= 0 ? 1 : 0.25));
          const r = U.lerp(boubaR, kikiR, sharp);
          const x = Math.cos(a) * r, y = Math.sin(a) * r;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath();
        const fg = g.createRadialGradient(-baseR * 0.2, -baseR * 0.2, 6, 0, 0, baseR * 1.3);
        fg.addColorStop(0, U.hsl(hue, 90, 74 + bright * 16, 0.96));
        fg.addColorStop(1, U.hsl((hue + 25) % 360, 75, 38 + bright * 14, 0.88));
        g.fillStyle = fg;
        g.fill();
        g.strokeStyle = U.hsl(hue, 95, 86, 0.6);
        g.lineWidth = 1.6 + sharp * 1.4;
        g.stroke();
        g.restore();
      });
    } else if (mode === 'sonic_seasoning') {
      // S381 Sonic Seasoning: Sweet high chimes vs Bitter deep brass vs Sour staccato plucks!
      const st = { flavor: 'sweet', melt: 0 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-f="sweet">甜 · 高音风铃</button>
        <button class="sp_pill" data-f="bitter">苦 · 低沉铜管</button>
        <button class="sp_pill" data-f="sour">酸 · 清脆拨弦</button>
      `);
      let brassO = null, brassO2 = null;
      if (A.ok) {
        brassO = A.osc('sawtooth', 73.4, { gain: 0.0001 });
        const bf = A.filter('lowpass', 320, 1.4, rev);
        brassO.gain.disconnect(); brassO.gain.connect(bf);
        brassO2 = A.osc('triangle', 110, { gain: 0.0001, dest: bf });
      }
      const particles = Array.from({ length: 55 }, (_, i) => ({
        ang: (i / 55) * TAU, r: 50 + Math.random() * 140, sp: 0.3 + Math.random() * 0.6, sz: 2 + Math.random() * 4, ph: i,
      }));
      function setFlavor(f) {
        st.flavor = f;
        dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b.dataset.f === f));
        if (f === 'sweet') ctx.caption('清脆高音风铃：放大绵软与甜润联想', 2000);
        else if (f === 'bitter') ctx.caption('深沉低音铜管：凸显黑巧烘焙的醇苦厚度', 2000);
        else ctx.caption('明亮急促拨弦：唤起跳跃清爽的酸香感', 2000);
      }
      dom.querySelectorAll('.sp_pill').forEach((btn) => btn.addEventListener('click', () => setFlavor(btn.dataset.f)));

      ctx.every(520, () => {
        if (!A.ok) return;
        if (st.flavor === 'sweet') {
          const n = U.pick([79, 83, 86, 88, 91, 95]);
          A.tone(A.mtof(n), { type: 'sine', dur: 0.35, release: 1.1, gain: 0.085, pan: U.rand(-0.5, 0.5), dest: rev });
        } else if (st.flavor === 'sour') {
          const n = U.pick([81, 84, 87, 90, 93, 96]);
          A.pluck(A.mtof(n), { dur: 0.45, gain: 0.11, bright: 0.85, pan: U.rand(-0.6, 0.6) });
        }
      });

      ctx.on('down', () => {
        st.melt = 1;
        if (A.ok) {
          if (st.flavor === 'sweet') A.chord([79, 83, 86, 91], { midi: true, strum: 0.04, dur: 0.7, release: 1.4, gain: 0.16, dest: rev });
          else if (st.flavor === 'bitter') A.chord([45, 52, 57], { midi: true, type: 'triangle', strum: 0.05, dur: 1.1, release: 1.6, gain: 0.18, dest: rev });
          else A.chord([81, 85, 88, 93], { midi: true, type: 'triangle', strum: 0.02, dur: 0.25, release: 0.45, gain: 0.14 });
        }
        const msg = st.flavor === 'sweet' ? '入口丝滑甘甜 ✦' : st.flavor === 'bitter' ? '醇厚微苦回韵 ✦' : '清冽微酸跳动 ✦';
        ctx.caption(msg, 1600);
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        st.melt *= Math.exp(-dt * 2.2);
        if (A.ok && brassO) {
          const now = A.now();
          setParam(brassO.gain.gain, st.flavor === 'bitter' ? 0.055 : 0.0001, now, 0.15);
          setParam(brassO2.gain.gain, st.flavor === 'bitter' ? 0.045 : 0.0001, now, 0.15);
        }
        const pal = st.flavor === 'sweet'
          ? { bg: '#150d15', glow: 'rgba(255,165,205,0.34)', p: 'rgba(255,212,230,0.75)', rim: '#ffc4df' }
          : st.flavor === 'bitter'
            ? { bg: '#110c09', glow: 'rgba(165,98,52,0.36)', p: 'rgba(215,155,95,0.6)', rim: '#c78c52' }
            : { bg: '#0b1411', glow: 'rgba(182,245,105,0.3)', p: 'rgba(210,255,125,0.78)', rim: '#d2ff7a' };
        C.clear(pal.bg);
        drawGlow(g, cx, cy, Math.min(w, h) * 0.42, pal.glow);

        // Orbiting flavor-aura notes
        particles.forEach((p) => {
          p.ang += dt * p.sp * (st.flavor === 'sour' ? 1.8 : st.flavor === 'bitter' ? 0.45 : 0.9);
          const rr = p.r * (1 + st.melt * 0.25) + Math.sin(t * 2.5 + p.ph) * 14;
          const x = cx + Math.cos(p.ang) * rr, y = cy + Math.sin(p.ang) * rr * 0.72;
          g.fillStyle = pal.p;
          if (st.flavor === 'sour') {
            g.beginPath(); g.moveTo(x, y - p.sz); g.lineTo(x + p.sz, y); g.lineTo(x, y + p.sz); g.lineTo(x - p.sz, y); g.closePath(); g.fill();
          } else {
            g.beginPath(); g.arc(x, y, p.sz * (st.flavor === 'bitter' ? 1.2 : 0.9), 0, TAU); g.fill();
          }
        });

        // The SAME glossy artisan chocolate truffle in center!
        const tr = Math.min(w, h) * 0.13 * (1 + st.melt * 0.08);
        const cg = g.createRadialGradient(cx - tr * 0.3, cy - tr * 0.35, 4, cx, cy, tr * 1.1);
        cg.addColorStop(0, '#6a4230');
        cg.addColorStop(0.55, '#3a2016');
        cg.addColorStop(1, '#1a0d09');
        g.fillStyle = cg;
        g.beginPath(); g.arc(cx, cy, tr, 0, TAU); g.fill();
        // Specular glaze highlight
        g.fillStyle = 'rgba(255,245,235,0.28)';
        g.beginPath(); g.ellipse(cx - tr * 0.3, cy - tr * 0.32, tr * 0.28, tr * 0.15, -0.5, 0, TAU); g.fill();
        // Flavor aura ring
        g.strokeStyle = pal.rim;
        g.globalAlpha = 0.45 + st.melt * 0.5;
        g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, tr + 14 + st.melt * 36, 0, TAU); g.stroke();
        g.globalAlpha = 1;
      });
    } else {
      // S382 Sensory Congruence: Iron heavy ball vs Light floating bubble — Match vs Mismatch!
      const st = { match: true };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-m="1">感官一致（协调）</button>
        <button class="sp_pill" data-m="0">感官错位（反差）</button>
      `);
      const objs = [
        { id: 'iron', label: '重铁球', x: 0.42, y: 0.4, vx: 0, vy: 0, r: 46 },
        { id: 'bubble', label: '轻气球', x: 0.68, y: 0.44, vx: 0, vy: 0, r: 44 },
      ];
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.match = btn.dataset.m === '1';
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.match ? '重球沉坠闷响 · 轻球飘浮清鸣' : '重铁球轻飘叮咚 · 气球轰然砸地！', 2100);
          objs[0].vy = -420; objs[1].vy = -260;
        });
      });

      function impact(heavyBehavior, x) {
        const pan = (x / Math.max(1, C.w) - 0.5) * 1.2;
        if (heavyBehavior) {
          ctx.shake(10, 220); ctx.haptic(45);
          if (A.ok) {
            A.thump({ freq: 115, to: 32, dur: 0.38, gain: 0.65 });
            A.click({ freq: 520, q: 2.5, dur: 0.04, gain: 0.25, pan });
          }
        } else {
          if (A.ok) {
            A.tone(U.rand(1280, 1680), { type: 'sine', dur: 0.14, release: 0.45, gain: 0.14, pan, dest: rev });
          }
        }
      }

      ctx.on('down', (p) => {
        const w = C.w, h = C.h;
        // Toss nearest object (or both)
        objs.forEach((o) => {
          const dx = o.x * w - p.x, dy = o.y * h - p.y;
          const close = Math.hypot(dx, dy) < 120;
          if (close || objs.every((q) => Math.hypot(q.x * w - p.x, q.y * h - p.y) >= 120)) {
            o.vy = -520 - Math.random() * 140;
            o.vx = (Math.random() - 0.5) * 160;
          }
        });
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        C.clear('#0b0c12');
        const floorY = h * 0.78;
        // Clean dark studio floor line
        g.strokeStyle = 'rgba(255,255,255,0.14)';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(w * 0.12, floorY); g.lineTo(w * 0.88, floorY); g.stroke();

        objs.forEach((o) => {
          const isHeavy = st.match ? (o.id === 'iron') : (o.id === 'bubble');
          const grav = isHeavy ? 1550 : 210;
          o.vy += grav * dt;
          if (!isHeavy) o.vy *= Math.exp(-dt * 1.4);
          o.x += (o.vx * dt) / Math.max(1, w);
          o.y += (o.vy * dt) / Math.max(1, h);
          o.vx *= Math.exp(-dt * 1.2);

          if (o.x < 0.22) { o.x = 0.22; o.vx = Math.abs(o.vx) * 0.7; }
          if (o.x > 0.86) { o.x = 0.86; o.vx = -Math.abs(o.vx) * 0.7; }
          if (o.y * h < 115) { o.y = 115 / h; o.vy = Math.abs(o.vy) * 0.4; }
          if (o.y * h + o.r >= floorY) {
            o.y = (floorY - o.r) / h;
            if (Math.abs(o.vy) > 95) impact(isHeavy, o.x * w);
            o.vy = -Math.abs(o.vy) * (isHeavy ? 0.34 : 0.78);
            if (!isHeavy && Math.abs(o.vy) < 60) o.vy = -170; // keep balloon buoyant
          }

          const ox = o.x * w, oy = o.y * h;
          // Shadow
          const shScale = U.clamp(1 - (floorY - oy) / 360, 0.25, 1);
          g.fillStyle = `rgba(0,0,0,${0.48 * shScale})`;
          g.beginPath(); g.ellipse(ox, floorY + 4, o.r * shScale, 8 * shScale, 0, 0, TAU); g.fill();

          if (o.id === 'iron') {
            const ig = g.createRadialGradient(ox - 14, oy - 14, 4, ox, oy, o.r);
            ig.addColorStop(0, '#7c828f'); ig.addColorStop(0.5, '#3b404a'); ig.addColorStop(1, '#16181f');
            g.fillStyle = ig;
            g.beginPath(); g.arc(ox, oy, o.r, 0, TAU); g.fill();
            g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5; g.stroke();
          } else {
            const bg = g.createRadialGradient(ox - 14, oy - 14, 2, ox, oy, o.r);
            bg.addColorStop(0, 'rgba(255,245,255,0.68)');
            bg.addColorStop(0.55, 'rgba(155,220,255,0.28)');
            bg.addColorStop(1, 'rgba(215,155,255,0.48)');
            g.fillStyle = bg;
            g.beginPath(); g.arc(ox, oy, o.r, 0, TAU); g.fill();
            g.strokeStyle = 'rgba(220,245,255,0.7)'; g.lineWidth = 1.4; g.stroke();
            g.fillStyle = 'rgba(255,255,255,0.75)';
            g.beginPath(); g.ellipse(ox - 15, oy - 16, 11, 6, -0.5, 0, TAU); g.fill();
          }
          g.fillStyle = 'rgba(240,236,228,0.78)';
          g.font = '12px sans-serif'; g.textAlign = 'center';
          g.fillText(o.label, ox, oy + o.r + 22);
        });
      });
    }
  });

  /* =======================================================================
   * 6. sp_garden_view — S383 Borrowed Scenery (借景) / S384 Framed View (框景)
   * ======================================================================= */
  scene('sp_garden_view', (ctx) => {
    const mode = ctx.params.mode || 'borrowed';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(3.0, 2.5, 0.52) : null;

    let px = 0, py = 0;
    const st = { wallHigh: 0, wallVal: 0, frame: 'moon' };
    const ripples = [];

    if (mode === 'borrowed') {
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-w="0">低墙借景（纳远山）</button>
        <button class="sp_pill" data-w="1">高墙遮挡（对比）</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.wallHigh = +btn.dataset.w;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.wallHigh ? '高墙隔断远景：小院瞬间局促' : '压低粉墙黛瓦，把千里远山借入庭院', 2200);
        });
      });
    } else {
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-f="moon">月洞门</button>
        <button class="sp_pill" data-f="flower">海棠窗</button>
        <button class="sp_pill" data-f="tall">竹影长窗</button>
        <button class="sp_pill" data-f="none">无框对比</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.frame = btn.dataset.f;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
        });
      });
    }

    if (A.ok) {
      A.noise('pink', { gain: 0.032, filter: 'bandpass', freq: 580, q: 1.4 });
      ctx.every(3200, () => {
        if (!A.ok) return;
        const note = U.pick([57, 60, 62, 64, 67, 69, 72]);
        A.pluck(A.mtof(note), { gain: 0.09, dur: 2.2, damp: 0.997, pan: U.rand(-0.5, 0.5), dest: rev });
      });
    }

    ctx.on('down', (p) => {
      ripples.push({ x: p.x, y: p.y, r: 4, a: 0.9 });
      if (A.ok) {
        const note = U.pick([60, 62, 64, 67, 69, 74]);
        A.pluck(A.mtof(note), { gain: 0.14, dur: 2.1, pan: (p.nx - 0.5) * 1.1, dest: rev });
      }
    });

    function drawBamboo(bx, bottomY, height, sway, alpha = 0.85) {
      g.save();
      g.strokeStyle = `rgba(26,46,36,${alpha})`;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(bx, bottomY);
      g.quadraticCurveTo(bx + sway * 18, bottomY - height * 0.55, bx + sway * 38, bottomY - height);
      g.stroke();
      for (let k = 1; k <= 6; k++) {
        const f = k / 6;
        const lx = bx + sway * 38 * f * f;
        const ly = bottomY - height * f;
        g.fillStyle = `rgba(42,74,56,${alpha})`;
        for (let d = -1; d <= 1; d += 2) {
          g.beginPath();
          g.ellipse(lx + d * 16, ly - 4, 18, 3.8, d * (0.45 + sway * 0.2), 0, TAU);
          g.fill();
        }
      }
      g.restore();
    }

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      px = U.lerp(px, (ctx.pointer.nx - 0.5) * 2, Math.min(1, dt * 4));
      py = U.lerp(py, (ctx.pointer.ny - 0.5) * 2, Math.min(1, dt * 4));
      st.wallVal = U.lerp(st.wallVal, st.wallHigh, Math.min(1, dt * 3.8));
      if (A.ok && rev && rev.wetGain) {
        setParam(rev.wetGain.gain, mode === 'borrowed' ? U.lerp(0.55, 0.08, st.wallVal) : 0.45, A.now(), 0.2);
      }

      // Ink-wash twilight sky
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0f1724');
      sky.addColorStop(0.48, '#28394d');
      sky.addColorStop(0.75, '#6a7478');
      sky.addColorStop(1, '#1a2024');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Pale poetic moon
      const mx0 = w * 0.68 - px * 10, my0 = h * 0.24 - py * 6;
      drawGlow(g, mx0, my0, 120, 'rgba(255,244,218,0.28)');
      g.fillStyle = 'rgba(255,248,232,0.88)';
      g.beginPath(); g.arc(mx0, my0, 22, 0, TAU); g.fill();

      // Majestic distant mountain peaks (Borrowed Scenery!)
      drawMountain(g, w, h, h * 0.52, h * 0.24, 0.0024, 2.7, '#223140', px * 12);
      // Tiny distant pagoda silhouette on ridge
      const pgX = w * 0.58 - px * 14, pgY = h * 0.34;
      g.fillStyle = '#1b2734';
      for (let tier = 0; tier < 3; tier++) {
        const tw = 22 - tier * 5;
        g.beginPath();
        g.moveTo(pgX - tw, pgY - tier * 10);
        g.lineTo(pgX, pgY - tier * 10 - 9);
        g.lineTo(pgX + tw, pgY - tier * 10);
        g.closePath(); g.fill();
      }
      drawMountain(g, w, h, h * 0.62, h * 0.16, 0.0036, 5.1, '#18242e', px * 24);

      // Silky horizontal mountain mist veil
      const mistG = g.createLinearGradient(0, h * 0.44, 0, h * 0.66);
      mistG.addColorStop(0, 'rgba(220,232,235,0)');
      mistG.addColorStop(0.5, 'rgba(215,228,232,0.18)');
      mistG.addColorStop(1, 'rgba(215,228,232,0)');
      g.fillStyle = mistG;
      g.fillRect(0, h * 0.42, w, h * 0.26);

      if (mode === 'borrowed') {
        // Suzhou white-plaster curved garden wall (`粉墙黛瓦`)
        const wallY = U.lerp(h * 0.62, h * 0.16, st.wallVal) - py * 12;
        g.fillStyle = '#dcd5c7';
        g.beginPath();
        g.moveTo(0, wallY + 20);
        for (let x = 0; x <= w; x += 40) {
          const wave = Math.sin((x / w) * Math.PI) * (1 - st.wallVal) * 28;
          g.lineTo(x, wallY + wave);
        }
        g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
        // Warm subtle dusk shading on wall
        const wg = g.createLinearGradient(0, wallY, 0, h);
        wg.addColorStop(0, 'rgba(25,28,36,0.22)'); wg.addColorStop(1, 'rgba(10,12,16,0.88)');
        g.fillStyle = wg; g.fill();

        // Dark charcoal curved roof tiles (`黛瓦`)
        g.strokeStyle = '#181c22';
        g.lineWidth = 14;
        g.beginPath();
        for (let x = 0; x <= w; x += 32) {
          const wave = Math.sin((x / w) * Math.PI) * (1 - st.wallVal) * 28;
          if (x === 0) g.moveTo(x, wallY + wave); else g.lineTo(x, wallY + wave);
        }
        g.stroke();

        // Courtyard bamboo in foreground (strong parallax)
        const sw = Math.sin(t * 1.1) * 0.45 + px * 0.2;
        drawBamboo(w * 0.16 - px * 65, h, h * 0.72, sw, 0.9);
        drawBamboo(w * 0.21 - px * 58, h, h * 0.58, sw * 0.8 + 0.1, 0.78);
        drawBamboo(w * 0.85 - px * 65, h, h * 0.76, sw - 0.15, 0.9);
      } else {
        // S384 Framed View: tranquil lake & golden boat + bamboo inside aperture
        const lakeY = h * 0.62 - py * 10;
        const lg = g.createLinearGradient(0, lakeY, 0, h);
        lg.addColorStop(0, '#223642'); lg.addColorStop(1, '#0d171e');
        g.fillStyle = lg; g.fillRect(0, lakeY, w, h - lakeY);

        // Drifting lantern boat
        const bx = w * 0.56 + Math.sin(t * 0.32) * 52 - px * 30;
        const by = lakeY + h * 0.08;
        drawGlow(g, bx + 12, by - 10, 42, 'rgba(255,212,135,0.42)');
        g.fillStyle = '#14191e';
        g.beginPath(); g.moveTo(bx - 28, by); g.quadraticCurveTo(bx, by + 11, bx + 30, by - 2); g.lineTo(bx + 20, by + 5); g.lineTo(bx - 20, by + 5); g.closePath(); g.fill();
        g.fillStyle = '#ffdfa0';
        g.beginPath(); g.arc(bx + 12, by - 9, 3.5, 0, TAU); g.fill();

        // Ripples on framed lake
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += dt * 52; rp.a -= dt * 0.55;
          if (rp.a <= 0) { ripples.splice(i, 1); continue; }
          g.strokeStyle = `rgba(255,236,195,${rp.a * 0.45})`;
          g.beginPath(); g.ellipse(rp.x, rp.y, rp.r, rp.r * 0.35, 0, 0, TAU); g.stroke();
        }

        // Swaying bamboo gracefully entering the framed scene
        const sw = Math.sin(t * 1.1) * 0.4;
        drawBamboo(w * 0.38 - px * 42, h * 0.85, h * 0.58, sw, 0.85);
        drawBamboo(w * 0.72 - px * 38, h * 0.82, h * 0.52, sw - 0.15, 0.75);

        // Architectural garden wall aperture (Moon-gate / Begonia window / Tall frame)
        if (st.frame !== 'none') {
          const { cx, cy } = safeCenter(w, h);
          const fx = cx - px * 16, fy = cy - py * 10;
          const R = Math.min(w, h) * 0.31;
          g.save();
          g.beginPath();
          g.rect(0, 0, w, h);
          if (st.frame === 'moon') {
            g.arc(fx, fy, R, 0, TAU, true);
          } else if (st.frame === 'flower') {
            // Classical 4-lobed begonia window (`海棠窗`)
            const steps = 120;
            for (let i = steps; i >= 0; i--) {
              const a = (i / steps) * TAU;
              const rr = R * (0.86 + 0.16 * Math.cos(a * 4));
              const x = fx + Math.cos(a) * rr, y = fy + Math.sin(a) * rr;
              if (i === steps) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.closePath();
          } else {
            // Tall slender pavilion window
            const fw = R * 1.15, fh = R * 1.85;
            g.moveTo(fx - fw * 0.5, fy - fh * 0.5);
            g.lineTo(fx - fw * 0.5, fy + fh * 0.5);
            g.lineTo(fx + fw * 0.5, fy + fh * 0.5);
            g.lineTo(fx + fw * 0.5, fy - fh * 0.5);
            g.closePath();
          }
          g.fillStyle = '#141519';
          g.fill('evenodd');

          // Carved dark timber / plaster beveled rim
          g.strokeStyle = 'rgba(225,212,188,0.28)';
          g.lineWidth = 4;
          if (st.frame === 'moon') {
            g.beginPath(); g.arc(fx, fy, R, 0, TAU); g.stroke();
          } else if (st.frame === 'flower') {
            g.beginPath();
            for (let i = 0; i <= 120; i++) {
              const a = (i / 120) * TAU;
              const rr = R * (0.86 + 0.16 * Math.cos(a * 4));
              const x = fx + Math.cos(a) * rr, y = fy + Math.sin(a) * rr;
              if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.closePath(); g.stroke();
          } else {
            const fw = R * 1.15, fh = R * 1.85;
            g.strokeRect(fx - fw * 0.5, fy - fh * 0.5, fw, fh);
          }
          g.restore();
        }
      }
    });
  });

  /* =======================================================================
   * 7. sp_aesthetic_eval — S385 Pleasure / S386 Interest / S387 Fluency / S388 Familiarity
   * ======================================================================= */
  scene('sp_aesthetic_eval', (ctx) => {
    const mode = ctx.params.mode || 'pleasure';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const gate = makeThrottle(75);
    const rev = A.ok ? A.reverb(2.6, 2.4, 0.48) : null;

    if (mode === 'pleasure') {
      // S385 Aesthetic pleasure: luminous golden-ratio phyllotaxis & champagne-rose silk ribbons
      const st = { bloom: 0 };
      const notes = [62, 66, 69, 73, 74, 78, 81, 85];
      if (A.ok) {
        A.osc('sine', 146.8, { gain: 0.032, dest: rev });
        A.osc('triangle', 220, { gain: 0.018, dest: rev });
      }
      ctx.on('down', () => {
        st.bloom = 1;
        if (A.ok) A.chord([62, 66, 69, 73, 78], { midi: true, strum: 0.06, dur: 1.1, release: 1.9, gain: 0.14, dest: rev });
      });
      ctx.on('move', (p) => {
        if (Math.hypot(p.vx, p.vy) > 9 && gate() && A.ok) {
          const n = notes[Math.floor(U.clamp(p.nx, 0, 0.99) * notes.length)];
          A.tone(A.mtof(n), { type: 'sine', dur: 0.35, release: 1.1, gain: 0.055, pan: (p.nx - 0.5) * 1.2, dest: rev });
        }
      });
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        st.bloom *= Math.exp(-dt * 1.8);
        C.clear('#0b090e');
        const mx = (ctx.pointer.nx - 0.5) * 2, my = (ctx.pointer.ny - 0.5) * 2;
        drawGlow(g, cx, cy, Math.min(w, h) * 0.45, 'rgba(248,208,162,0.22)');

        // Flowing golden silk harmonics
        for (let r = 0; r < 5; r++) {
          g.strokeStyle = `hsla(${34 + r * 8}, 78%, 74%, ${0.22 + st.bloom * 0.25})`;
          g.lineWidth = 1.6;
          g.beginPath();
          const rad = Math.min(w, h) * (0.14 + r * 0.055 + st.bloom * 0.03);
          for (let i = 0; i <= 140; i++) {
            const a = (i / 140) * TAU;
            const mod = Math.sin(a * 5 + t * 0.8 + r * 0.7) * 16 + Math.cos(a * 3 - t * 0.5) * 10;
            const x = cx + Math.cos(a + mx * 0.15) * (rad + mod);
            const y = cy + Math.sin(a + my * 0.15) * (rad + mod);
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.closePath(); g.stroke();
        }
        // Golden-angle (137.5°) phyllotaxis glowing pearls
        const golden = Math.PI * (3 - Math.sqrt(5));
        const maxR = Math.min(w, h) * 0.31;
        for (let i = 0; i < 150; i++) {
          const frac = i / 150;
          const ang = i * golden + t * 0.24 + mx * 0.5;
          const r = Math.sqrt(frac) * maxR * (1 + st.bloom * 0.12 + 0.03 * Math.sin(t * 1.8 - frac * 6));
          const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
          const sz = 1.6 + (1 - frac) * 3.8;
          g.fillStyle = `hsla(${30 + frac * 35}, 82%, ${66 + (1 - frac) * 20}%, ${0.32 + (1 - frac) * 0.58})`;
          g.beginPath(); g.arc(x, y, sz, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'interest') {
      // S386 Aesthetic interest: layered optical geometric puzzle rewarding slow perspective exploration
      const targets = [
        { x: 0.28, y: 0.36, name: '暗合 · 黄金三角' },
        { x: 0.72, y: 0.34, name: '暗合 · 莫比乌斯环' },
        { x: 0.65, y: 0.68, name: '暗合 · 镜像星座' },
      ];
      const found = new Set();
      let depthMode = 0;
      const lydian = [60, 62, 64, 66, 67, 69, 71, 74];
      if (A.ok) A.osc('sine', 164.8, { gain: 0.025, dest: rev });

      ctx.on('down', () => {
        depthMode = (depthMode + 1) % 3;
        if (A.ok) A.tone(A.mtof(U.pick(lydian)), { type: 'triangle', dur: 0.35, release: 1.1, gain: 0.11, dest: rev });
      });

      ctx.onFrame((t) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        const mx = ctx.pointer.nx, my = ctx.pointer.ny;
        C.clear('#080a10');

        // Check alignment proximity to hidden intriguing perspectives
        let align = 0, activeIdx = -1;
        targets.forEach((tg, idx) => {
          const d = Math.hypot(mx - tg.x, my - tg.y);
          const k = U.clamp(1 - d / 0.16, 0, 1);
          if (k > align) { align = k; activeIdx = idx; }
          if (k > 0.78 && !found.has(idx)) {
            found.add(idx);
            ctx.caption(`发现隐藏层次：${tg.name}`, 1800);
            if (A.ok) A.chord([60, 66, 71, 74], { midi: true, strum: 0.05, dur: 0.9, release: 1.6, gain: 0.13, dest: rev });
          }
        });

        // Multi-layered nested geometric planes shifting with cursor parallax
        const R = Math.min(w, h) * 0.27;
        for (let layer = 0; layer < 5; layer++) {
          const z = layer - 2;
          const ox = cx + (mx - 0.5) * z * 88;
          const oy = cy + (my - 0.5) * z * 68;
          const sides = 3 + ((layer + depthMode) % 4);
          const rot = t * (0.18 + layer * 0.05) * (layer % 2 ? 1 : -1) + mx * z * 0.7;
          const rr = R * (0.42 + layer * 0.17);
          g.save();
          g.translate(ox, oy);
          g.rotate(rot);
          g.strokeStyle = align > 0.55
            ? `rgba(248,220,165,${0.25 + align * 0.55})`
            : `rgba(170,192,235,${0.18 + (layer === 2 ? 0.22 : 0)})`;
          g.lineWidth = 1.4 + (align > 0.55 ? 0.9 : 0);
          g.beginPath();
          for (let i = 0; i <= sides; i++) {
            const a = (i / sides) * TAU;
            const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.stroke();
          // Node glyphs
          for (let i = 0; i < sides; i++) {
            const a = (i / sides) * TAU;
            g.fillStyle = align > 0.55 ? '#ffdfa0' : 'rgba(200,215,245,0.55)';
            g.beginPath(); g.arc(Math.cos(a) * rr, Math.sin(a) * rr, 3 + align * 2.5, 0, TAU); g.fill();
          }
          g.restore();
        }
        // Subtle luminous alignment rays when approaching hidden reading
        if (align > 0.25 && activeIdx >= 0) {
          drawGlow(g, cx, cy, R * 1.4, `rgba(255,222,155,${align * 0.22})`);
          g.strokeStyle = `rgba(255,230,175,${align * 0.65})`;
          g.lineWidth = 1.2;
          g.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + t * 0.1;
            g.moveTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2);
            g.lineTo(cx + Math.cos(a) * R * 1.15, cy + Math.sin(a) * R * 1.15);
          }
          g.stroke();
        }
      });
    } else if (mode === 'fluency') {
      // S387 Processing fluency: live A/B slider & toggle from cluttered noisy low-fluency -> effortless high-fluency
      const st = { fluency: 0.92, target: 0.92 };
      const dom = spBar(ctx, `
        <button class="sp_pill" data-f="0.06">低流畅（杂乱难辨）</button>
        <label class="sp_slider_wrap">流畅度 <input class="sp_slider" type="range" min="0" max="100" value="92" /></label>
        <button class="sp_pill sp_on" data-f="0.96">高流畅（清晰顺畅）</button>
      `);
      const slider = dom.querySelector('.sp_slider');
      const pills = dom.querySelectorAll('.sp_pill');
      function setF(v) {
        st.target = U.clamp(v, 0, 1);
        slider.value = Math.round(st.target * 100);
        pills[0].classList.toggle('sp_on', st.target < 0.4);
        pills[1].classList.toggle('sp_on', st.target > 0.6);
      }
      pills.forEach((b) => b.addEventListener('click', () => setF(+b.dataset.f)));
      slider.addEventListener('input', () => setF(slider.value / 100));

      let o1 = null, o2 = null, n1 = null;
      if (A.ok) {
        o1 = A.osc('sine', 220, { gain: 0.035, dest: rev });
        o2 = A.osc('sine', 330, { gain: 0.024, dest: rev });
        n1 = A.noise('white', { gain: 0.002, filter: 'bandpass', freq: 1800, q: 1.5 });
      }
      const rand = U.seeded(42);
      const clutter = Array.from({ length: 70 }, () => ({
        x: rand(), y: rand(), w: 24 + rand() * 80, h: 12 + rand() * 44, ang: (rand() - 0.5) * 1.8, ph: rand() * 6,
      }));
      const glyphs = ['心', '静', '自', '明'];

      ctx.on('down', () => setF(st.target > 0.5 ? 0.06 : 0.96));

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        st.fluency = U.lerp(st.fluency, st.target, Math.min(1, dt * 6));
        const f = st.fluency, cl = 1 - f;

        if (A.ok && o1 && o2 && n1) {
          const now = A.now();
          setParam(o2.osc.frequency, safeFreq(330 + cl * 21 * Math.sin(t * 7)), now, 0.05);
          setParam(n1.gain.gain, cl * 0.048, now, 0.08);
          setParam(o1.gain.gain, 0.02 + f * 0.025, now, 0.08);
        }

        // Background: muddy low-contrast gray <-> deep crisp serene obsidian
        const bgv = Math.round(U.lerp(42, 10, f));
        C.clear(`rgb(${bgv},${bgv + Math.round(cl * 3)},${bgv + 4})`);

        // Visual clutter & distracting misaligned shards when low fluency
        if (cl > 0.03) {
          g.save();
          clutter.forEach((c) => {
            const x = c.x * w + Math.sin(t * 9 + c.ph) * 10 * cl;
            const y = c.y * h + Math.cos(t * 8 + c.ph) * 8 * cl;
            g.save();
            g.translate(x, y);
            g.rotate(c.ang + Math.sin(t * 5 + c.ph) * 0.2 * cl);
            g.strokeStyle = `rgba(170,175,165,${cl * 0.36})`;
            g.fillStyle = `rgba(110,114,108,${cl * 0.24})`;
            g.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
            g.strokeRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
            g.restore();
          });
          g.restore();
        }

        // Clean symmetrical frame + effortless high-contrast typography
        const boxW = Math.min(w * 0.62, 420), boxH = 156;
        g.save();
        g.translate(cx, cy);
        g.strokeStyle = `rgba(244,232,208,${0.14 + f * 0.55})`;
        g.lineWidth = 1.5;
        rrect(g, -boxW * 0.5 - cl * 18, -boxH * 0.5 + cl * 12, boxW, boxH, 16 * f);
        g.stroke();

        // Symmetrical clean golden guide dots
        if (f > 0.2) {
          g.fillStyle = `rgba(240,220,185,${f * 0.7})`;
          [-boxW * 0.42, boxW * 0.42].forEach((dx) => {
            g.beginPath(); g.arc(dx, 0, 3.5 * f, 0, TAU); g.fill();
          });
        }

        // Poetic characters: jumbled, crooked, low-contrast -> crisp, aligned, effortless!
        g.font = `700 ${Math.round(Math.min(54, w * 0.085))}px "Songti SC","Noto Serif SC",serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        glyphs.forEach((ch, i) => {
          const baseX = (i - 1.5) * (boxW * 0.21);
          const jx = Math.sin(t * 6 + i * 2.1) * 28 * cl + (i % 2 ? 14 : -14) * cl;
          const jy = Math.cos(t * 7 + i * 1.7) * 32 * cl + (i % 2 ? -18 : 22) * cl;
          const rot = ((i - 1.5) * 0.45 + Math.sin(t * 5 + i) * 0.25) * cl;
          g.save();
          g.translate(baseX + jx, jy);
          g.rotate(rot);
          g.fillStyle = `rgba(${Math.round(U.lerp(105, 250, f))},${Math.round(U.lerp(108, 242, f))},${Math.round(U.lerp(105, 224, f))},${0.45 + f * 0.55})`;
          g.fillText(ch, 0, 0);
          g.restore();
        });
        g.restore();
      });
    } else {
      // S388 Familiarity: warm familiar pentatonic motif & repeating woven pattern vs unfamiliar random
      const st = { familiar: true, step: 0, reps: 1, pulse: 0 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-m="1">熟悉旋律与纹样</button>
        <button class="sp_pill" data-m="0">陌生随机序列</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.familiar = btn.dataset.m === '1';
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.familiar ? '熟悉的节拍与织纹带来亲切安定' : '陌生无规律序列：疏离、需要费神预测', 2000);
        });
      });

      const famMelody = [60, 64, 67, 69, 67, 64, 62, 64]; // Warm comforting familiar phrase
      const activeTiles = [];
      ctx.every(560, () => {
        const midi = st.familiar ? famMelody[st.step % famMelody.length] : U.randi(55, 82);
        st.step++;
        if (st.familiar && st.step % famMelody.length === 0) st.reps++;
        st.pulse = 1;
        activeTiles.push({ idx: st.familiar ? (st.step - 1) % 8 : U.randi(0, 15), a: 1, fam: st.familiar });
        if (activeTiles.length > 14) activeTiles.shift();
        if (A.ok) {
          A.tone(A.mtof(midi), {
            type: st.familiar ? 'sine' : 'triangle',
            attack: st.familiar ? 0.02 : 0.005,
            dur: st.familiar ? 0.42 : 0.18,
            release: st.familiar ? 0.85 : 0.25,
            gain: 0.14,
            dest: rev,
          });
        }
      });

      ctx.on('down', () => {
        st.pulse = 1;
        if (A.ok) {
          if (st.familiar) A.chord([60, 64, 67, 72], { midi: true, strum: 0.04, dur: 0.9, release: 1.4, gain: 0.14, dest: rev });
          else A.chord([61, 66, 70], { midi: true, type: 'triangle', dur: 0.4, release: 0.6, gain: 0.11, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        st.pulse *= Math.exp(-dt * 3.2);
        C.clear(st.familiar ? '#120e0b' : '#0a0d14');

        // Background classic warm symmetric tile weave (familiar) vs fractured scattered grid (unfamiliar)
        const cols = 8, rows = 5;
        const gap = Math.min(w, h) * 0.1;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const tx = cx + (c - (cols - 1) / 2) * gap;
            const ty = cy + (r - (rows - 1) / 2) * gap;
            const idx = (c + r * 2) % 8;
            const lit = activeTiles.reduce((m, it) => (it.idx === idx ? Math.max(m, it.a) : m), 0);
            g.save();
            g.translate(tx + (st.familiar ? 0 : Math.sin(t * 2 + c * 3 + r) * 14), ty + (st.familiar ? 0 : Math.cos(t * 2.5 + r * 4) * 14));
            g.rotate(st.familiar ? Math.PI / 4 : (c * 1.1 + r * 0.7 + t * 0.4));
            const sz = gap * (st.familiar ? 0.34 + lit * 0.08 : 0.22 + ((c * 7 + r * 3) % 4) * 0.07);
            g.strokeStyle = st.familiar
              ? `rgba(255,212,152,${0.18 + lit * 0.68})`
              : `rgba(140,185,230,${0.16 + lit * 0.45})`;
            g.fillStyle = st.familiar
              ? `rgba(255,195,122,${0.04 + lit * 0.28})`
              : `rgba(110,165,220,${0.03 + lit * 0.18})`;
            g.lineWidth = 1.4;
            g.fillRect(-sz, -sz, sz * 2, sz * 2);
            g.strokeRect(-sz, -sz, sz * 2, sz * 2);
            g.restore();
          }
        }
        activeTiles.forEach((it) => { it.a *= Math.exp(-dt * 1.8); });
        if (st.familiar) drawGlow(g, cx, cy, Math.min(w, h) * 0.36, `rgba(255,196,120,${0.12 + st.pulse * 0.1})`);
      });
    }
  });

  /* =======================================================================
   * 8. sp_complexity_novelty — S389 Optimal Complexity / S390 Novelty
   * ======================================================================= */
  scene('sp_complexity_novelty', (ctx) => {
    const mode = ctx.params.mode || 'complexity';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(2.2, 2.2, 0.42) : null;

    if (mode === 'complexity') {
      // S389 Berlyne's Inverted-U Optimal Complexity slider!
      const st = { level: 0.52 };
      const dom = spBar(ctx, `
        <span class="sp_tag">单调</span>
        <label class="sp_slider_wrap"><input class="sp_slider" type="range" min="0" max="100" value="52" /><span class="sp_val">适度复杂 52%</span></label>
        <span class="sp_tag">过载</span>
      `);
      const slider = dom.querySelector('.sp_slider');
      const valEl = dom.querySelector('.sp_val');
      function setLv(v) {
        st.level = U.clamp(v, 0, 1);
        slider.value = Math.round(st.level * 100);
        const tag = st.level < 0.28 ? '过于单调' : st.level > 0.72 ? '混乱过载' : '黄金适度';
        valEl.textContent = `${tag} ${Math.round(st.level * 100)}%`;
      }
      slider.addEventListener('input', () => setLv(slider.value / 100));

      let baseO = null, noiseO = null;
      if (A.ok) {
        baseO = A.osc('sine', 196, { gain: 0.032, dest: rev });
        noiseO = A.noise('white', { gain: 0.0001, filter: 'bandpass', freq: 2400, q: 1.2 });
        ctx.every(520, () => {
          if (!A.ok) return;
          const lv = st.level;
          if (lv < 0.25) {
            A.tone(261.6, { type: 'sine', dur: 0.14, release: 0.1, gain: 0.08 });
          } else if (lv <= 0.72) {
            const sc = [60, 64, 67, 69, 72, 74, 76, 79];
            A.tone(A.mtof(U.pick(sc)), { type: 'sine', dur: 0.35, release: 0.9, gain: 0.1, pan: U.rand(-0.4, 0.4), dest: rev });
          } else {
            // Overwhelming chaotic poly-clutter
            for (let k = 0; k < 3; k++) {
              A.tone(U.rand(240, 1900), { type: 'sawtooth', dur: 0.07, release: 0.08, gain: 0.055, when: k * 0.09, pan: U.rand(-0.8, 0.8) });
            }
          }
        });
      }
      ctx.on('move', (p) => { if (p.down) setLv(p.nx); });

      ctx.onFrame((t) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        const lv = st.level;
        const sweet = Math.exp(-Math.pow((lv - 0.52) / 0.24, 2)); // inverted-U hedonic peak!
        if (A.ok && noiseO) setParam(noiseO.gain.gain, lv > 0.72 ? (lv - 0.72) * 0.14 : 0.0001, A.now(), 0.08);

        C.clear(lv < 0.25 ? '#0e0f12' : lv > 0.75 ? '#140b12' : '#090b12');
        if (sweet > 0.3) drawGlow(g, cx, cy, Math.min(w, h) * 0.42, `rgba(245,212,155,${sweet * 0.26})`);

        const R = Math.min(w, h) * 0.26;
        g.save();
        g.translate(cx, cy);
        if (lv < 0.22) {
          // Boring sterile single circle
          g.strokeStyle = 'rgba(180,185,195,0.45)';
          g.lineWidth = 2;
          g.beginPath(); g.arc(0, 0, R * 0.65, 0, TAU); g.stroke();
        } else if (lv <= 0.74) {
          // Harmonious breathing algorithmic mandala scaling gracefully with complexity
          const layers = Math.floor(U.lerp(2, 7, (lv - 0.22) / 0.52));
          const petals = Math.floor(U.lerp(4, 14, (lv - 0.22) / 0.52));
          for (let l = 1; l <= layers; l++) {
            const rr = R * (l / layers);
            const rot = t * (0.22 + l * 0.07) * (l % 2 ? 1 : -1);
            g.save();
            g.rotate(rot);
            g.strokeStyle = U.hsl(36 + l * 28, 72, 68, 0.32 + sweet * 0.45);
            g.lineWidth = 1.5;
            g.beginPath();
            for (let i = 0; i <= petals * 6; i++) {
              const a = (i / (petals * 6)) * TAU;
              const rad = rr * (0.82 + 0.18 * Math.cos(a * petals));
              const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
              if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.closePath(); g.stroke();
            g.restore();
          }
        } else {
          // Overwhelming chaotic visual clutter!
          const count = Math.floor(U.lerp(45, 130, (lv - 0.74) / 0.26));
          for (let i = 0; i < count; i++) {
            const ang = (i * 2.399) + t * (4 + (i % 7));
            const r = ((i * 37) % Math.max(40, R * 1.45));
            g.strokeStyle = U.hsl((i * 47 + t * 260) % 360, 92, 62, 0.55);
            g.lineWidth = 1.3;
            g.beginPath();
            const x = Math.cos(ang) * r + Math.sin(t * 17 + i) * 28;
            const y = Math.sin(ang) * r + Math.cos(t * 19 + i) * 28;
            g.moveTo(x - 24, y - 16); g.lineTo(x + 28, y + 12); g.lineTo(x - 10, y + 26); g.closePath();
            g.stroke();
          }
        }
        g.restore();

        // Compact Wundt Inverted-U curve indicator at upper-right
        if (w > 680) {
          const ux = w - 156, uy = 115, uw = 126, uh = 62;
          g.save();
          g.fillStyle = 'rgba(10,12,18,0.58)';
          g.strokeStyle = 'rgba(255,255,255,0.14)';
          rrect(g, ux - 12, uy - 12, uw + 24, uh + 34, 12);
          g.fill(); g.stroke();
          g.strokeStyle = 'rgba(240,220,192,0.5)'; g.lineWidth = 1.8;
          g.beginPath();
          for (let i = 0; i <= 40; i++) {
            const k = i / 40;
            const yk = Math.exp(-Math.pow((k - 0.52) / 0.24, 2));
            const px = ux + k * uw, py = uy + uh - yk * (uh - 10);
            if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.stroke();
          const mx = ux + lv * uw, my = uy + uh - sweet * (uh - 10);
          g.fillStyle = '#ffdfa0';
          g.beginPath(); g.arc(mx, my, 4.5, 0, TAU); g.fill();
          g.fillStyle = 'rgba(235,230,220,0.72)'; g.font = '10.5px sans-serif'; g.textAlign = 'center';
          g.fillText('倒 U 形愉悦曲线', ux + uw * 0.5, uy + uh + 14);
          g.restore();
        }
      });
    } else {
      // S390 Novelty: every click invents an unprecedented procedural kinetic organism & exotic harmonic rule!
      const scales = [
        { name: '全音阶棱花', notes: [60, 62, 64, 66, 68, 70, 72] },
        { name: '平调子星藻', notes: [60, 62, 63, 67, 68, 72, 74] },
        { name: '八音阶晶茧', notes: [60, 61, 63, 64, 66, 67, 69, 70] },
        { name: '利底亚增音环', notes: [60, 62, 64, 66, 68, 69, 71, 72] },
        { name: '微分共振羽轮', notes: [61, 65, 67, 70, 73, 76, 79] },
      ];
      let gen = 0, creature = null;
      function invent() {
        gen++;
        const sc = scales[(gen - 1) % scales.length];
        creature = {
          sym: U.randi(3, 11),
          k1: U.rand(1.5, 6.5),
          k2: U.rand(2, 9),
          hue: U.rand(0, 360),
          hueSpan: U.rand(55, 170),
          rule: U.randi(0, 3), // 0: orbit inversion, 1: elastic flower, 2: twin spiro, 3: ribbon crystal
          scale: sc,
          flash: 1,
        };
        ctx.caption(`新奇形态 #${gen} · ${sc.name}`, 1700);
        if (A.ok) {
          A.chord(sc.notes.slice(0, 4), { midi: true, type: 'triangle', strum: 0.055, dur: 0.7, release: 1.4, gain: 0.14, dest: rev });
        }
      }
      const dom = spBar(ctx, `<button class="sp_pill sp_on">✦ 创造新形态</button>`);
      dom.querySelector('.sp_pill').addEventListener('click', invent);
      invent();

      const gate = makeThrottle(90);
      ctx.on('down', invent);
      ctx.on('move', (p) => {
        if (Math.hypot(p.vx, p.vy) > 12 && gate() && A.ok && creature) {
          const n = U.pick(creature.scale.notes);
          A.tone(A.mtof(n), { type: 'sine', dur: 0.16, release: 0.55, gain: 0.06, pan: (p.nx - 0.5) * 1.2, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        creature.flash *= Math.exp(-dt * 2.5);
        g.fillStyle = 'rgba(7,8,14,0.22)';
        g.fillRect(0, 0, w, h);

        const mx = (ctx.pointer.nx - 0.5) * 2, my = (ctx.pointer.ny - 0.5) * 2;
        const R = Math.min(w, h) * 0.25 * (1 + creature.flash * 0.18);
        drawGlow(g, cx, cy, R * 1.7, U.hsl(creature.hue, 85, 58, 0.16 + creature.flash * 0.22));

        g.save();
        g.translate(cx, cy);
        for (let s = 0; s < creature.sym; s++) {
          const baseA = (s / creature.sym) * TAU + t * (0.35 + creature.rule * 0.12);
          g.save();
          g.rotate(baseA);
          const col = U.hsl((creature.hue + (s / creature.sym) * creature.hueSpan) % 360, 88, 68, 0.78);
          g.strokeStyle = col;
          g.lineWidth = 1.8;
          g.beginPath();
          for (let i = 0; i <= 48; i++) {
            const k = i / 48;
            let x, y;
            if (creature.rule === 0) {
              const r = k * R * (0.85 + 0.3 * Math.sin(k * creature.k1 * Math.PI + t * 2 + mx * 2));
              const a = Math.sin(k * creature.k2 + t) * (0.65 + my * 0.4);
              x = Math.cos(a) * r; y = Math.sin(a) * r;
            } else if (creature.rule === 1) {
              const r = R * Math.sin(k * Math.PI) * (0.7 + 0.4 * Math.cos(t * 1.7 + k * creature.k1));
              x = k * R * 1.1; y = r * Math.sin(k * creature.k2 + mx * 2);
            } else if (creature.rule === 2) {
              const a = k * TAU;
              x = Math.cos(a) * R * 0.55 + Math.cos(a * creature.k1 + t) * R * (0.28 + mx * 0.12);
              y = Math.sin(a) * R * 0.55 + Math.sin(a * creature.k2 - t) * R * (0.28 + my * 0.12);
            } else {
              const r = R * (0.25 + 0.8 * k);
              const ang = Math.cos(k * creature.k1 + t * 1.5) * 0.9 + mx * 0.6;
              x = Math.cos(ang) * r; y = Math.sin(ang) * r;
            }
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.stroke();
          g.fillStyle = U.hsl((creature.hue + 40) % 360, 95, 80, 0.85);
          g.beginPath();
          g.arc(R * (0.65 + 0.25 * Math.sin(t * 2.2 + s)), Math.cos(t * 1.8 + s) * 26, 3.2, 0, TAU);
          g.fill();
          g.restore();
        }
        g.restore();
      });
    }
  });

  /* =======================================================================
   * 9. sp_awe_sublime — S391 Awe / S392 Wonder / S415 The Sublime
   * ======================================================================= */
  scene('sp_awe_sublime', (ctx) => {
    const mode = ctx.params.mode || 'awe';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(3.8, 2.8, 0.6) : null;

    if (mode === 'awe') {
      // S391 Awe: dramatic scale pull-back from lone human silhouette beneath colossal Milky Way & aurora
      const st = { zoom: 0.15, targetZoom: 0.42 };
      const stars = Array.from({ length: 280 }, (_, i) => ({
        x: Math.random(), y: Math.random() * 0.82, r: 0.6 + Math.random() * 1.9, ph: i * 0.7, hue: 195 + (i % 5) * 28,
      }));
      const meteors = [];
      if (A.ok) {
        A.osc('sine', 55, { gain: 0.06, dest: rev });
        A.osc('sine', 82.4, { gain: 0.04, dest: rev });
        A.osc('triangle', 164.8, { gain: 0.018, dest: rev });
        A.osc('sine', 329.6, { gain: 0.01, dest: rev });
      }
      ctx.on('wheel', (p, e) => { st.targetZoom = U.clamp(st.targetZoom + Math.sign(e.deltaY) * 0.12, 0.05, 1); });
      ctx.on('down', (p) => {
        meteors.push({ x: p.x, y: p.y, vx: 320, vy: 110, a: 1 });
        if (A.ok) A.chord([45, 52, 57, 64, 69], { midi: true, strum: 0.09, dur: 2.2, release: 3.0, gain: 0.14, dest: rev });
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        if (ctx.pointer.down) st.targetZoom = U.clamp(st.targetZoom + dt * 0.25, 0.05, 1);
        else st.targetZoom = Math.min(0.68, st.targetZoom + dt * 0.015);
        st.zoom = U.lerp(st.zoom, st.targetZoom, Math.min(1, dt * 2.2));

        const mx = (ctx.pointer.nx - 0.5) * 40, my = (ctx.pointer.ny - 0.5) * 28;
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#02040c');
        sky.addColorStop(0.55, '#091126');
        sky.addColorStop(0.88, '#171f36');
        sky.addColorStop(1, '#05060c');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        // Vast sweeping Milky Way band & cosmic nebula pillars
        g.save();
        g.translate(w * 0.54 - mx * 0.4, h * 0.36 - my * 0.4);
        g.rotate(-0.46);
        const mw = g.createLinearGradient(0, -140, 0, 140);
        mw.addColorStop(0, 'rgba(95,120,210,0)');
        mw.addColorStop(0.35, 'rgba(135,155,235,0.16)');
        mw.addColorStop(0.5, 'rgba(245,215,180,0.22)');
        mw.addColorStop(0.65, 'rgba(130,115,210,0.15)');
        mw.addColorStop(1, 'rgba(40,55,110,0)');
        g.fillStyle = mw;
        g.fillRect(-w, -160, w * 2, 320);
        g.restore();

        // Towering luminous aurora veils
        for (let a = 0; a < 4; a++) {
          const ag = g.createLinearGradient(0, h * 0.06, 0, h * 0.58);
          ag.addColorStop(0, 'rgba(110,245,215,0)');
          ag.addColorStop(0.5, `rgba(${a % 2 ? '115,235,210' : '155,140,255'},${0.09 + st.zoom * 0.08})`);
          ag.addColorStop(1, 'rgba(90,140,220,0)');
          g.fillStyle = ag;
          g.beginPath();
          g.moveTo(0, h * 0.58);
          for (let x = 0; x <= w; x += 40) {
            const y = h * (0.14 + a * 0.06) + Math.sin(x * 0.005 + t * 0.35 + a * 1.4) * 44;
            g.lineTo(x, y);
          }
          g.lineTo(w, h * 0.58); g.closePath(); g.fill();
        }

        // Starfield expanding subtly as scale pulls back
        stars.forEach((s) => {
          const tw = 0.35 + 0.65 * Math.sin(t * 1.8 + s.ph);
          const x = ((s.x - 0.5) * (1 + st.zoom * 0.25) + 0.5) * w - mx * 0.25;
          const y = s.y * h - my * 0.2;
          g.fillStyle = U.hsl(s.hue, 55, 86, tw * 0.85);
          g.beginPath(); g.arc(x, y, s.r, 0, TAU); g.fill();
        });

        // Meteors
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx * dt; m.y += m.vy * dt; m.a -= dt * 1.1;
          if (m.a <= 0) { meteors.splice(i, 1); continue; }
          g.strokeStyle = `rgba(255,248,225,${m.a})`;
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - m.vx * 0.16, m.y - m.vy * 0.16); g.stroke();
        }

        // Dark mountain ridge & tiny human figure shrinking as camera pulls back!
        const ridgeY = h * U.lerp(0.76, 0.88, st.zoom);
        drawMountain(g, w, h, ridgeY + 20, h * 0.08 * (1.2 - st.zoom * 0.6), 0.003, 3.2, '#070a14', mx * 0.8);
        const figScale = U.lerp(1.25, 0.26, st.zoom);
        const fx = w * 0.6 - mx * 0.9, fy = ridgeY - 4;
        g.fillStyle = '#04050a';
        g.beginPath(); g.arc(fx, fy - 24 * figScale, 5.5 * figScale, 0, TAU); g.fill();
        g.fillRect(fx - 4.5 * figScale, fy - 18 * figScale, 9 * figScale, 19 * figScale);
        drawGlow(g, fx, fy - 24 * figScale, 26 * figScale, 'rgba(180,215,255,0.22)');
      });
    } else if (mode === 'wonder') {
      // S392 Wonder: luminous enchanting crystal sky-jellies & iridescent prism spores
      const jellies = Array.from({ length: 11 }, (_, i) => ({
        x: 0.16 + (i / 11) * 0.72, y: 0.2 + (i % 4) * 0.16,
        vx: (Math.random() - 0.5) * 0.02, vy: -0.01 - Math.random() * 0.015,
        r: 18 + (i % 4) * 10, hue: (175 + i * 26) % 360, ph: i * 1.3,
      }));
      const spores = Array.from({ length: 90 }, (_, i) => ({
        x: Math.random(), y: Math.random(), vx: 0, vy: -0.01 - Math.random() * 0.02, hue: (160 + i * 9) % 360, sz: 1.5 + Math.random() * 2.8, ph: i,
      }));
      const gate = makeThrottle(85);
      if (A.ok) {
        A.osc('sine', 261.6, { gain: 0.02, dest: rev });
        ctx.every(1900, () => {
          if (!A.ok) return;
          A.tone(A.mtof(U.pick([72, 74, 76, 78, 79, 83, 86])), { type: 'sine', dur: 0.45, release: 1.5, gain: 0.06, pan: U.rand(-0.6, 0.6), dest: rev });
        });
      }
      ctx.on('down', (p) => {
        for (let i = 0; i < 16; i++) {
          const sp = U.pick(spores);
          const a = (i / 16) * TAU;
          sp.x = p.nx; sp.y = p.ny;
          sp.vx = Math.cos(a) * U.rand(0.08, 0.2); sp.vy = Math.sin(a) * U.rand(0.08, 0.2);
        }
        if (A.ok) A.chord([72, 76, 78, 83, 86], { midi: true, strum: 0.045, dur: 0.8, release: 1.8, gain: 0.14, dest: rev });
      });
      ctx.on('move', (p) => {
        if (Math.hypot(p.vx, p.vy) > 10 && gate() && A.ok) {
          A.tone(A.mtof(U.pick([78, 81, 83, 86, 88, 91])), { type: 'sine', dur: 0.22, release: 0.8, gain: 0.045, pan: (p.nx - 0.5) * 1.2, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070c1e'); bg.addColorStop(0.55, '#0d1936'); bg.addColorStop(1, '#081020');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        const mx = ctx.pointer.nx, my = ctx.pointer.ny;
        drawGlow(g, ctx.pointer.x, ctx.pointer.y, 180, 'rgba(165,245,255,0.14)');

        // Bioluminescent drifting sky-jellyfish / prism blossoms
        jellies.forEach((j) => {
          const dx = mx - j.x, dy = my - j.y;
          const dist = Math.hypot(dx, dy) + 0.01;
          // Gently curious approach when cursor is nearby
          if (dist < 0.35) { j.vx += dx * dt * 0.14; j.vy += dy * dt * 0.14; }
          j.vx *= 0.98; j.vy = U.lerp(j.vy, -0.015 + Math.sin(t * 1.2 + j.ph) * 0.012, dt * 1.5);
          j.x = (j.x + j.vx * dt + 1) % 1;
          j.y = (j.y + j.vy * dt + 1) % 1;

          const x = j.x * w, y = j.y * h;
          const pulse = 0.88 + 0.16 * Math.sin(t * 2.4 + j.ph);
          const hue = (j.hue + t * 18) % 360;
          drawGlow(g, x, y, j.r * 3.1, U.hsl(hue, 92, 68, 0.22));

          // Gossamer shimmering tentacles
          for (let k = -2; k <= 2; k++) {
            g.strokeStyle = U.hsl((hue + k * 14 + 360) % 360, 92, 76, 0.42);
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(x + k * j.r * 0.28, y + j.r * 0.15);
            for (let s = 1; s <= 6; s++) {
              const ty = y + j.r * 0.15 + s * j.r * 0.42;
              const tx = x + k * j.r * 0.3 + Math.sin(t * 3 + j.ph + s * 0.7 + k) * (4 + s * 2);
              g.lineTo(tx, ty);
            }
            g.stroke();
          }
          // Translucent glowing prism dome
          g.fillStyle = U.hsl(hue, 92, 78, 0.38);
          g.strokeStyle = U.hsl((hue + 30) % 360, 96, 86, 0.85);
          g.lineWidth = 1.6;
          g.beginPath();
          g.ellipse(x, y, j.r * pulse, j.r * 0.68 / pulse, 0, Math.PI, TAU);
          g.closePath();
          g.fill(); g.stroke();
        });

        // Iridescent refracting crystal spores
        spores.forEach((s) => {
          s.x = (s.x + s.vx * dt + 1) % 1;
          s.y = (s.y + s.vy * dt + 1) % 1;
          s.vx *= 0.97;
          const x = s.x * w, y = s.y * h;
          const tw = 0.35 + 0.65 * Math.sin(t * 3.5 + s.ph);
          g.fillStyle = U.hsl((s.hue + t * 40) % 360, 95, 80, tw * 0.82);
          g.beginPath(); g.arc(x, y, s.sz, 0, TAU); g.fill();
        });
      });
    } else {
      // S415 The Sublime: towering tempest cliffs, abyssal ocean swells & searing lightning (awe + terror)
      const st = { bolt: 0, boltX: 0.62, boltPath: [] };
      let seaN = null, subO = null;
      if (A.ok) {
        seaN = A.noise('brown', { gain: 0.09, filter: 'lowpass', freq: 340, q: 0.8 });
        A.lfo(seaN.filter.frequency, 0.14, 150);
        subO = A.osc('sawtooth', 41.2, { gain: 0.045 });
        const sf = A.filter('lowpass', 180, 1.4, rev);
        subO.gain.disconnect(); subO.gain.connect(sf);
        A.osc('sine', 61.7, { gain: 0.032, dest: rev });
      }
      function strike(nx) {
        st.bolt = 1;
        st.boltX = U.clamp(nx ?? U.rand(0.35, 0.8), 0.25, 0.85);
        st.boltPath = [];
        let bx = st.boltX, by = 0;
        for (let i = 0; i < 14; i++) {
          st.boltPath.push([bx, by]);
          bx += U.rand(-0.045, 0.045);
          by += 0.055;
        }
        ctx.shake(10, 420); ctx.haptic([50, 30, 80]);
        if (A.ok) {
          A.click({ filter: 'highpass', freq: 1800, dur: 0.14, gain: 0.42, noise: 'white' });
          A.thump({ freq: 92, to: 26, dur: 1.2, gain: 0.7, click: false, dest: rev });
        }
      }
      ctx.after(1500, () => strike(0.64));
      ctx.every(5600, () => strike());
      ctx.on('down', (p) => strike(p.nx));

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        st.bolt *= Math.exp(-dt * 3.8);
        const mx = (ctx.pointer.nx - 0.5) * 42;

        // Towering dark storm clouds illuminated by silver-gold lightning
        const sky = g.createLinearGradient(0, 0, 0, h * 0.72);
        const lit = st.bolt * 0.65;
        sky.addColorStop(0, `rgb(${Math.round(7 + lit * 95)},${Math.round(9 + lit * 105)},${Math.round(16 + lit * 125)})`);
        sky.addColorStop(0.65, `rgb(${Math.round(18 + lit * 125)},${Math.round(24 + lit * 125)},${Math.round(35 + lit * 135)})`);
        sky.addColorStop(1, '#080b12');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        // Colossal tempest clouds & shafts of stormy silver light
        for (let c = 0; c < 7; c++) {
          const cx = ((c * 0.21 + t * 0.015) % 1.3 - 0.15) * w - mx * 0.5;
          const cy = h * (0.12 + (c % 3) * 0.09);
          drawGlow(g, cx, cy, 190, `rgba(195,212,235,${0.05 + lit * 0.24})`);
        }

        // Jagged searing lightning fork
        if (st.bolt > 0.06 && st.boltPath.length) {
          g.save();
          g.strokeStyle = `rgba(240,248,255,${st.bolt})`;
          g.lineWidth = 3.2;
          g.shadowColor = '#c8e4ff'; g.shadowBlur = 24;
          g.beginPath();
          st.boltPath.forEach(([px, py], i) => {
            if (i === 0) g.moveTo(px * w, py * h); else g.lineTo(px * w, py * h);
          });
          g.stroke();
          g.restore();
        }

        // Colossal obsidian sea monoliths & precipice cliffs
        drawMountain(g, w, h, h * 0.64, h * 0.34, 0.0028, 7.3, '#0b1019', mx * 0.4);
        drawMountain(g, w, h, h * 0.74, h * 0.26, 0.0042, 2.9, '#070a10', mx * 0.7);

        // Gigantic slow-rolling abyssal ocean swells
        for (let wave = 0; wave < 5; wave++) {
          const wy = h * (0.68 + wave * 0.065);
          g.fillStyle = `rgba(${10 + wave * 4},${17 + wave * 5},${26 + wave * 6},0.9)`;
          g.beginPath();
          g.moveTo(0, h);
          for (let x = 0; x <= w; x += 26) {
            const crest = Math.sin(x * 0.008 + t * (1.1 + wave * 0.25) + wave * 2) * (16 + wave * 6)
              + Math.cos(x * 0.019 - t * 0.8) * 9;
            g.lineTo(x, wy + crest);
          }
          g.lineTo(w, h); g.closePath(); g.fill();
          // White foam rim
          g.strokeStyle = `rgba(215,232,248,${0.14 + lit * 0.25})`;
          g.lineWidth = 1.6;
          g.stroke();
        }

        // Foreground rocky precipice on right + tiny lone observer gazing into the storm
        g.fillStyle = '#040508';
        g.beginPath();
        g.moveTo(w * 0.66 - mx, h);
        g.lineTo(w * 0.74 - mx, h * 0.68);
        g.lineTo(w * 0.84 - mx, h * 0.67);
        g.lineTo(w + 20, h * 0.74);
        g.lineTo(w + 20, h);
        g.closePath(); g.fill();

        const ox = w * 0.77 - mx, oy = h * 0.67;
        g.beginPath(); g.arc(ox, oy - 16, 3.6, 0, TAU); g.fill();
        g.fillRect(ox - 3, oy - 12, 6, 13);
      });
    }
  });

  /* =======================================================================
   * 10. sp_flow — S393 Flow / S394 Action-Awareness Merging / S395 Time Transformation
   * ======================================================================= */
  scene('sp_flow', (ctx) => {
    const mode = ctx.params.mode || 'flow';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(2.2, 2.2, 0.44) : null;

    if (mode === 'flow') {
      // S393 Playable adaptive-pace luminous orb-catching Flow game!
      const st = { speed: 1.0, combo: 0, flow: 0.5, spawnT: 0 };
      const dom = spBar(ctx, `<span class="sp_tag sp_fstat">心流通道 · 节奏自适应中</span>`);
      const statEl = dom.querySelector('.sp_fstat');
      const rings = [];
      const trail = [];
      const sparks = [];
      const mel = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
      let melIdx = 0;

      if (A.ok) {
        A.osc('sine', 130.8, { gain: 0.032, dest: rev });
        A.osc('sine', 196, { gain: 0.02, dest: rev });
      }
      function spawnRing(t) {
        const w = C.w, h = C.h;
        const laneY = h * (0.28 + 0.4 * (0.5 + 0.46 * Math.sin(t * 1.15)));
        rings.push({ x: w + 40, y: laneY, r: 30, caught: false, missed: false, hue: (38 + melIdx * 18) % 360 });
      }

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        C.clear('#070810');
        // Adaptive challenge-skill balancer
        st.spawnT -= dt;
        const interval = U.clamp(1.05 / st.speed, 0.42, 1.25);
        if (st.spawnT <= 0) { spawnRing(t); st.spawnT = interval; }

        // Cursor luminous orb & ribbon trail
        const px = ctx.pointer.moved ? ctx.pointer.x : w * 0.42;
        const py = ctx.pointer.moved ? ctx.pointer.y : h * (0.48 + 0.2 * Math.sin(t * 1.15));
        trail.push({ x: px, y: py });
        if (trail.length > 36) trail.shift();

        // Guiding gentle harmonic path wave
        g.strokeStyle = `rgba(255,220,165,${0.08 + st.flow * 0.14})`;
        g.lineWidth = 1.5;
        g.beginPath();
        for (let x = 0; x <= w; x += 24) {
          const y = h * (0.28 + 0.4 * (0.5 + 0.46 * Math.sin(t * 1.15 - (w - x) * 0.003 / st.speed)));
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();

        // Update & draw resonance rings
        const moveV = (220 + st.speed * 130);
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          r.x -= moveV * dt;
          if (!r.caught && Math.hypot(r.x - px, r.y - py) < r.r + 22) {
            r.caught = true;
            st.combo++;
            st.speed = U.clamp(st.speed + 0.045, 0.72, 1.85);
            st.flow = U.clamp(st.flow + 0.09, 0, 1);
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * TAU;
              sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, a: 1, hue: r.hue });
            }
            if (A.ok) {
              const n = mel[melIdx % mel.length]; melIdx++;
              A.tone(A.mtof(n), { type: 'sine', dur: 0.35, release: 0.9, gain: 0.15, dest: rev });
            }
            if (st.combo === 6) ctx.caption('挑战与手感刚好合拍 · 进入心流', 1800);
          }
          if (r.x < -50) {
            if (!r.caught) {
              st.combo = 0;
              st.speed = U.clamp(st.speed - 0.09, 0.72, 1.85);
              st.flow = U.clamp(st.flow - 0.12, 0, 1);
            }
            rings.splice(i, 1);
            continue;
          }
          if (!r.caught) {
            drawGlow(g, r.x, r.y, r.r * 1.6, U.hsl(r.hue, 88, 65, 0.2));
            g.strokeStyle = U.hsl(r.hue, 92, 74, 0.85);
            g.lineWidth = 2.6;
            g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke();
            g.fillStyle = U.hsl(r.hue, 95, 85, 0.8);
            g.beginPath(); g.arc(r.x, r.y, 4.5, 0, TAU); g.fill();
          }
        }

        // Catch sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.a -= dt * 1.9;
          if (sp.a <= 0) { sparks.splice(i, 1); continue; }
          g.fillStyle = U.hsl(sp.hue, 95, 78, sp.a);
          g.beginPath(); g.arc(sp.x, sp.y, 3 * sp.a, 0, TAU); g.fill();
        }

        // Silky glowing player ribbon
        if (trail.length > 2) {
          for (let i = 1; i < trail.length; i++) {
            const k = i / trail.length;
            g.strokeStyle = `rgba(255,228,175,${k * (0.4 + st.flow * 0.55)})`;
            g.lineWidth = k * (8 + st.flow * 8);
            g.lineCap = 'round';
            g.beginPath(); g.moveTo(trail[i - 1].x, trail[i - 1].y); g.lineTo(trail[i].x, trail[i].y); g.stroke();
          }
        }
        drawGlow(g, px, py, 36 + st.flow * 22, 'rgba(255,236,188,0.65)');
        g.fillStyle = '#fff9ee'; g.beginPath(); g.arc(px, py, 8, 0, TAU); g.fill();
        statEl.textContent = `连击 ${st.combo} · 节奏 ${Math.round(st.speed * 100)}% · ${st.flow > 0.65 ? '✦ 心流同步' : '自适应微调中'}`;
      });
    } else if (mode === 'merging') {
      // S394 Action-awareness merging: self-monitoring grid dissolves as smooth unbroken strokes take over!
      const st = { merge: 0, smoothSpd: 0 };
      const ribbon = [];
      let bow1 = null, bow2 = null;
      if (A.ok) {
        bow1 = A.osc('triangle', 220, { gain: 0.0001, dest: rev });
        bow2 = A.osc('sine', 330, { gain: 0.0001, dest: rev });
        ctx.every(520, () => {
          if (!A.ok || st.merge > 0.65) return;
          A.click({ freq: 1800, q: 3, dur: 0.014, gain: 0.06 * (1 - st.merge) });
        });
      }
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const p = ctx.pointer;
        const spd = Math.hypot(p.vx, p.vy);
        st.smoothSpd = U.lerp(st.smoothSpd, spd, Math.min(1, dt * 6));
        // Smooth medium-to-fluid continuous motion builds merging; stopping/jerking re-triggers self-monitoring
        const flowing = st.smoothSpd > 2.2 && st.smoothSpd < 46;
        st.merge = U.clamp(st.merge + (flowing ? dt * 0.42 : -dt * 0.35), 0, 1);

        if (A.ok && bow1 && bow2) {
          const now = A.now();
          const freq = safeFreq(196 + (1 - p.ny) * 260);
          setParam(bow1.osc.frequency, freq, now, 0.09);
          setParam(bow2.osc.frequency, safeFreq(freq * 1.5), now, 0.09);
          setParam(bow1.gain.gain, st.merge * 0.045, now, 0.14);
          setParam(bow2.gain.gain, st.merge * 0.03, now, 0.14);
        }

        g.fillStyle = `rgba(8,9,14,${U.lerp(0.26, 0.08, st.merge)})`;
        g.fillRect(0, 0, w, h);

        // Analytical self-monitoring grid (fades completely as action & awareness merge!)
        const gridA = (1 - st.merge) * 0.24;
        if (gridA > 0.01) {
          g.strokeStyle = `rgba(180,195,215,${gridA})`;
          g.lineWidth = 1;
          for (let x = 40; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
          for (let y = 40; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
          // Analytical crosshair box around cursor
          g.strokeStyle = `rgba(255,190,145,${(1 - st.merge) * 0.65})`;
          g.strokeRect(p.x - 22, p.y - 22, 44, 44);
          g.fillStyle = `rgba(230,225,215,${(1 - st.merge) * 0.7})`;
          g.font = '11px monospace'; g.textAlign = 'left';
          g.fillText(`X:${Math.round(p.x)} Y:${Math.round(p.y)} 监控步骤中…`, p.x + 28, p.y - 10);
        }

        // Unified luminous calligraphy ribbon (auto-glides gracefully before pointer moves)
        const px = p.moved ? p.x : w * 0.54 + Math.cos(t * 1.1) * Math.min(w, h) * 0.22;
        const py = p.moved ? p.y : h * 0.46 + Math.sin(t * 1.65) * Math.min(w, h) * 0.16;
        ribbon.push({ x: px, y: py, m: st.merge });
        if (ribbon.length > 75) ribbon.shift();

        for (let i = 1; i < ribbon.length; i++) {
          const k = i / ribbon.length;
          const a = ribbon[i - 1], b = ribbon[i];
          g.strokeStyle = U.hsl(32 + k * 25 + b.m * 145, 78, 72, k * (0.35 + b.m * 0.6));
          g.lineWidth = 2 + k * (6 + b.m * 14);
          g.lineCap = 'round';
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        if (st.merge > 0.72) drawGlow(g, px, py, 54, 'rgba(185,235,255,0.32)');
      });
    } else {
      // S395 Transformation of time: Bullet-time slow dilation vs Absorbed time-flies compression!
      const st = { mode: 'slow', realT: 0, feltT: 0, rate: 1, tickAcc: 0 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-t="slow">按住拉长 · 凝视慢放</button>
        <button class="sp_pill" data-t="fast">高速投入 · 弹指流逝</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.mode = btn.dataset.t;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
        });
      });
      const drops = Array.from({ length: 72 }, (_, i) => ({
        x: Math.random(), y: Math.random(), vy: 0.14 + Math.random() * 0.22, r: 2 + Math.random() * 4.5, ph: i,
      }));
      if (A.ok) A.osc('sine', 110, { gain: 0.03, dest: rev });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        const hold = ctx.pointer.down;
        const targetRate = st.mode === 'slow' ? (hold ? 0.08 : 0.45) : (hold ? 3.8 : 2.2);
        st.rate = U.lerp(st.rate, targetRate, Math.min(1, dt * 4));
        st.realT += dt;
        st.feltT += dt * st.rate;
        st.tickAcc += dt * (st.mode === 'slow' ? st.rate : 1 / Math.max(0.5, st.rate * 0.45));

        if (st.tickAcc >= 0.75) {
          st.tickAcc = 0;
          if (A.ok) {
            const f = st.mode === 'slow' ? U.lerp(320, 740, st.rate) : U.lerp(660, 1180, U.clamp(st.rate / 3.5, 0, 1));
            A.tone(safeFreq(f), { type: 'sine', dur: 0.09, release: st.mode === 'slow' ? 0.9 : 0.25, gain: 0.1, dest: rev });
          }
        }

        C.clear(st.mode === 'slow' ? '#070b14' : '#100a14');
        const R = Math.min(w, h) * 0.29;

        // Suspended crystal water droplets (slow-mo) OR streaking orbital sparks (time-flies)
        drops.forEach((d) => {
          d.y = (d.y + dt * d.vy * st.rate) % 1;
          const x = d.x * w, y = d.y * h;
          if (st.rate > 1.5) {
            g.strokeStyle = 'rgba(255,215,165,0.45)';
            g.lineWidth = d.r * 0.45;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 28 * st.rate); g.stroke();
          } else {
            drawGlow(g, x, y, d.r * 3.2, 'rgba(155,220,255,0.22)');
            g.fillStyle = 'rgba(215,242,255,0.85)';
            g.beginPath(); g.arc(x, y, d.r, 0, TAU); g.fill();
          }
        });

        // Dual concentric clock rings: Outer = Objective Real Time, Inner = Subjective Perceived Flow
        g.save();
        g.translate(cx, cy);
        g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
        g.strokeStyle = st.mode === 'slow' ? 'rgba(145,215,255,0.45)' : 'rgba(255,196,135,0.45)';
        g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, R * 0.72, 0, TAU); g.stroke();

        // Real-time hand
        const aReal = (st.realT / 12) * TAU - Math.PI / 2;
        g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(aReal) * R * 0.94, Math.sin(aReal) * R * 0.94); g.stroke();

        // Subjective perceived time hand
        const aFelt = (st.feltT / 12) * TAU - Math.PI / 2;
        g.strokeStyle = st.mode === 'slow' ? '#8ce0ff' : '#ffbe78'; g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(aFelt) * R * 0.68, Math.sin(aFelt) * R * 0.68); g.stroke();

        g.fillStyle = 'rgba(245,240,232,0.82)'; g.font = '13px monospace'; g.textAlign = 'center';
        g.fillText(`客观流逝 ${st.realT.toFixed(1)}s  |  体感流速 ×${st.rate.toFixed(2)}`, 0, R + 28);
        g.restore();
      });
    }
  });

  /* =======================================================================
   * 11. sp_presence — S396 Immersion / S397 Presence / S398 Plausibility Illusion
   * ======================================================================= */
  scene('sp_presence', (ctx) => {
    const mode = ctx.params.mode || 'immersion';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(2.5, 2.3, 0.5) : null;

    if (mode === 'immersion') {
      // S396 Immersion: zoom smoothly from small framed window (low) -> full peripheral wrap-around (high)
      const st = { imm: 0.72, target: 0.72 };
      const dom = spBar(ctx, `
        <span class="sp_tag">框外旁观</span>
        <label class="sp_slider_wrap"><input class="sp_slider" type="range" min="0" max="100" value="72" /><span class="sp_iv">沉浸度 72%</span></label>
        <span class="sp_tag">全景包围</span>
      `);
      const slider = dom.querySelector('.sp_slider');
      const iv = dom.querySelector('.sp_iv');
      function setI(v) {
        st.target = U.clamp(v, 0, 1);
        slider.value = Math.round(st.target * 100);
        iv.textContent = `沉浸度 ${Math.round(st.target * 100)}%`;
      }
      slider.addEventListener('input', () => setI(slider.value / 100));
      ctx.on('wheel', (p, e) => setI(st.target - Math.sign(e.deltaY) * 0.1));

      let amb = null, pad = null, filt = null;
      if (A.ok) {
        filt = A.filter('bandpass', 1200, 0.5, A.out);
        amb = A.noise('pink', { gain: 0.055, filter: 'lowpass', freq: 1400, dest: filt });
        pad = A.osc('sine', 146.8, { gain: 0.036, dest: rev });
        A.osc('sine', 220, { gain: 0.024, dest: rev });
      }
      const stars = Array.from({ length: 140 }, (_, i) => ({
        ang: Math.random() * TAU, z: Math.random(), hue: 195 + (i % 5) * 26,
      }));

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        st.imm = U.lerp(st.imm, st.target, Math.min(1, dt * 4.5));
        const im = st.imm;
        if (A.ok && filt && rev && rev.wetGain) {
          const now = A.now();
          filt.type = im > 0.65 ? 'lowpass' : 'bandpass';
          setParam(filt.frequency, safeFreq(U.lerp(1100, 9500, im)), now, 0.12);
          setParam(filt.Q, U.lerp(3.2, 0.6, im), now, 0.12);
          setParam(rev.wetGain.gain, U.lerp(0.08, 0.6, im), now, 0.15);
        }

        // External dim room outside the frame
        C.clear('#0c0d11');
        // Expanding viewport frame from small floating monitor -> edge-to-edge panoramic wrap
        const fw = U.lerp(Math.min(w * 0.42, 360), w, im);
        const fh = U.lerp(Math.min(h * 0.34, 230), h, im);
        const fx = (w - fw) * 0.5 + (1 - im) * (w > 900 ? 60 : 0);
        const fy = (h - fh) * 0.5 - (1 - im) * 20;

        g.save();
        rrect(g, fx, fy, fw, fh, (1 - im) * 18);
        g.clip();
        const bg = g.createRadialGradient(fx + fw * 0.5, fy + fh * 0.5, 10, fx + fw * 0.5, fy + fh * 0.5, Math.max(fw, fh) * 0.75);
        bg.addColorStop(0, '#182848'); bg.addColorStop(0.6, '#0c152a'); bg.addColorStop(1, '#040712');
        g.fillStyle = bg; g.fillRect(fx, fy, fw, fh);

        // Peripheral flying starfield / glowing underwater particles surrounding viewer
        const mx = (ctx.pointer.nx - 0.5) * 90 * im, my = (ctx.pointer.ny - 0.5) * 60 * im;
        stars.forEach((s) => {
          s.z = (s.z + dt * (0.14 + im * 0.2)) % 1;
          const rad = Math.pow(s.z, 1.8) * Math.max(fw, fh) * 0.65;
          const x = fx + fw * 0.5 + Math.cos(s.ang + t * 0.08) * rad - mx * s.z;
          const y = fy + fh * 0.5 + Math.sin(s.ang + t * 0.08) * rad - my * s.z;
          g.fillStyle = U.hsl(s.hue, 88, 76, s.z * 0.85);
          g.beginPath(); g.arc(x, y, 0.8 + s.z * 3.2, 0, TAU); g.fill();
        });
        g.restore();

        // Monitor bezel fades out completely as immersion reaches 100%
        if (im < 0.96) {
          g.strokeStyle = `rgba(255,255,255,${(1 - im) * 0.35})`;
          g.lineWidth = 3 * (1 - im);
          rrect(g, fx, fy, fw, fh, (1 - im) * 18);
          g.stroke();
        }
      });
    } else if (mode === 'presence') {
      // S397 Presence ("being there"): minimalist non-photorealistic moonlight colonnade with ultra-responsive head-coupled parallax & binaural spatial echoes!
      let hx = 0, hy = 0;
      const echoes = [];
      let seaL = null, panNode = null;
      if (A.ok) {
        panNode = A.pan(0, A.out);
        seaL = A.noise('pink', { gain: 0.048, filter: 'lowpass', freq: 620, dest: panNode });
        A.lfo(seaL.filter.frequency, 0.16, 200);
        A.osc('sine', 123.5, { gain: 0.025, dest: rev });
      }
      ctx.on('down', (p) => {
        echoes.push({ z: 0.12, a: 1 });
        if (A.ok) {
          const pan = (p.nx - 0.5) * 1.4;
          A.thump({ freq: 145, to: 52, dur: 0.18, gain: 0.25, dest: rev });
          A.tone(493.9, { type: 'sine', when: 0.05, dur: 0.25, release: 0.9, gain: 0.07, pan, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        hx = U.lerp(hx, (ctx.pointer.nx - 0.5) * 2, Math.min(1, dt * 10));
        hy = U.lerp(hy, (ctx.pointer.ny - 0.5) * 2, Math.min(1, dt * 10));
        if (A.ok && panNode && panNode.pan) setParam(panNode.pan, U.clamp(-hx * 0.7, -0.9, 0.9), A.now(), 0.06);

        C.clear('#070b13');
        const vx = w * 0.54 - hx * w * 0.16;
        const vy = h * 0.44 - hy * h * 0.12;

        // Distant moon portal at end of geometric pier
        drawGlow(g, vx, vy - 18, Math.min(w, h) * 0.34, 'rgba(185,220,255,0.28)');
        g.fillStyle = 'rgba(235,244,255,0.9)';
        g.beginPath(); g.arc(vx, vy - 32, 26, 0, TAU); g.fill();

        // True perspective 3D pier floor & ceiling lines
        g.strokeStyle = 'rgba(165,205,245,0.16)';
        g.lineWidth = 1.2;
        for (let i = -5; i <= 5; i++) {
          const bx = w * 0.54 + i * w * 0.14 - hx * 180;
          g.beginPath(); g.moveTo(vx, vy); g.lineTo(bx, h + 10); g.stroke();
        }
        // Perspective colonnade arches & floor reflection bands moving with depth
        for (let d = 1; d <= 10; d++) {
          const z = d / 10;
          const persp = Math.pow(z, 2.1);
          const py = vy + persp * (h - vy);
          const halfW = w * 0.06 + persp * w * 0.48;
          const cx0 = U.lerp(vx, w * 0.54 - hx * 210, persp);

          g.strokeStyle = `rgba(170,210,248,${0.08 + persp * 0.25})`;
          g.beginPath(); g.moveTo(cx0 - halfW, py); g.lineTo(cx0 + halfW, py); g.stroke();

          // Left & right minimalist monolithic pillars casting depth cues
          const pw = 6 + persp * 34;
          const topY = vy - persp * (vy + 90);
          g.fillStyle = `rgba(14,20,32,${0.4 + persp * 0.55})`;
          g.fillRect(cx0 - halfW - pw * 0.5, topY, pw, py - topY);
          g.fillRect(cx0 + halfW - pw * 0.5, topY, pw, py - topY);
          // Rim light facing inner pier
          g.strokeStyle = `rgba(210,235,255,${0.12 + persp * 0.28})`;
          g.beginPath();
          g.moveTo(cx0 - halfW + pw * 0.5, topY); g.lineTo(cx0 - halfW + pw * 0.5, py);
          g.moveTo(cx0 + halfW - pw * 0.5, topY); g.lineTo(cx0 + halfW - pw * 0.5, py);
          g.stroke();
        }

        // Expanding spatial echo rings traveling down the corridor
        for (let i = echoes.length - 1; i >= 0; i--) {
          const e = echoes[i];
          e.z += dt * 0.45; e.a -= dt * 0.55;
          if (e.a <= 0 || e.z > 1) { echoes.splice(i, 1); continue; }
          const persp = Math.pow(1 - e.z, 1.8);
          const ry = vy + persp * (h - vy);
          const rx = U.lerp(vx, w * 0.54 - hx * 200, persp);
          const rad = 20 + persp * 240;
          g.strokeStyle = `rgba(180,235,255,${e.a * 0.6})`;
          g.lineWidth = 2;
          g.beginPath(); g.ellipse(rx, ry, rad, rad * 0.24, 0, 0, TAU); g.stroke();
        }
      });
    } else {
      // S398 Plausibility Illusion: stylized origami fireflies & luminous koi respond plausibly vs lifeless puppet loop!
      const st = { reactive: true };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-r="1">自然因果回应（可信）</button>
        <button class="sp_pill" data-r="0">无响应循环（出戏）</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.reactive = btn.dataset.r === '1';
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.reactive ? '画面简练但回应自然：仿佛真的在发生' : '画面一样却对你的动作毫无反应：瞬间出戏', 2200);
        });
      });

      const flies = Array.from({ length: 22 }, (_, i) => ({
        x: 0.2 + Math.random() * 0.65, y: 0.2 + Math.random() * 0.55,
        vx: (Math.random() - 0.5) * 0.08, vy: (Math.random() - 0.5) * 0.08, ph: i * 1.1, scared: 0,
      }));
      const koi = Array.from({ length: 6 }, (_, i) => ({
        x: 0.25 + i * 0.1, y: 0.35 + (i % 3) * 0.14, ang: i * 1.2, sp: 0.08, flee: 0, hue: i % 2 ? 22 : 42,
      }));
      const ripples = [];
      const gate = makeThrottle(180);
      let stillT = 0;

      ctx.on('down', (p) => {
        if (!st.reactive) return;
        ripples.push({ x: p.x, y: p.y, r: 6, a: 0.9 });
        koi.forEach((k) => {
          const dx = k.x - p.nx, dy = k.y - p.ny;
          if (Math.hypot(dx, dy) < 0.38) { k.ang = Math.atan2(dy, dx); k.flee = 1; }
        });
        if (A.ok) A.tone(360, { glide: 740, glideTime: 0.09, dur: 0.14, release: 0.25, gain: 0.12, dest: rev });
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const p = ctx.pointer;
        const spd = Math.hypot(p.vx, p.vy);
        if (spd < 3.5) stillT = Math.min(4, stillT + dt); else stillT = 0;
        if (st.reactive && spd > 22 && gate()) {
          ripples.push({ x: p.x, y: p.y, r: 8, a: 0.7 });
          if (A.ok) A.click({ freq: 1400, dur: 0.05, gain: 0.09, noise: 'pink' });
        }

        C.clear('#071117');
        // Pond ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += dt * 90; rp.a -= dt * 0.7;
          if (rp.a <= 0) { ripples.splice(i, 1); continue; }
          g.strokeStyle = `rgba(170,225,240,${rp.a * 0.45})`;
          g.lineWidth = 1.5;
          g.beginPath(); g.arc(rp.x, rp.y, rp.r, 0, TAU); g.stroke();
        }

        // Stylized origami koi fish
        koi.forEach((k, idx) => {
          if (st.reactive) {
            const dx = k.x - p.nx, dy = k.y - p.ny;
            const d = Math.hypot(dx, dy);
            if (d < 0.22 && spd > 10) {
              k.ang = Math.atan2(dy, dx);
              k.flee = 1;
            } else if (stillT > 0.7 && d < 0.4) {
              // Curious gentle swim toward still hand
              const targetA = Math.atan2(p.ny - k.y, p.nx - k.x);
              k.ang += Math.sin(targetA - k.ang) * dt * 1.4;
            } else {
              k.ang += Math.sin(t * 0.7 + idx * 2) * dt * 0.5;
            }
            k.flee *= Math.exp(-dt * 2.2);
          } else {
            k.ang += dt * 0.55; // dead mechanical circle
            k.flee = 0;
          }
          const v = 0.07 + k.flee * 0.26;
          k.x = (k.x + Math.cos(k.ang) * v * dt + 1) % 1;
          k.y = (k.y + Math.sin(k.ang) * v * dt + 1) % 1;
          const x = k.x * w, y = k.y * h;
          g.save();
          g.translate(x, y); g.rotate(k.ang);
          const wag = Math.sin(t * (6 + k.flee * 14) + idx) * 6;
          g.fillStyle = U.hsl(k.hue, 82, 62, 0.78);
          g.beginPath();
          g.moveTo(18, 0); g.lineTo(-4, -9); g.lineTo(-16, wag); g.lineTo(-4, 9); g.closePath();
          g.fill();
          g.restore();
        });

        // Curious fireflies
        flies.forEach((f, idx) => {
          if (st.reactive) {
            const dx = p.nx - f.x, dy = p.ny - f.y;
            const d = Math.hypot(dx, dy) + 0.01;
            if (spd > 18 && d < 0.26) {
              f.vx -= (dx / d) * 0.45 * dt; f.vy -= (dy / d) * 0.45 * dt;
              f.scared = 1;
            } else if (stillT > 0.45 && d < 0.45) {
              // Orbit affectionately around still hand
              f.vx += (dx / d * 0.16 - dy / d * 0.08) * dt;
              f.vy += (dy / d * 0.16 + dx / d * 0.08) * dt;
              if (d < 0.07 && gate() && A.ok) {
                A.tone(A.mtof(U.pick([76, 79, 81, 84])), { type: 'sine', dur: 0.16, release: 0.6, gain: 0.055, dest: rev });
              }
            }
          }
          f.vx += Math.sin(t * 1.4 + f.ph) * 0.05 * dt;
          f.vy += Math.cos(t * 1.1 + f.ph) * 0.05 * dt;
          f.vx *= 0.96; f.vy *= 0.96;
          f.scared *= Math.exp(-dt * 2);
          f.x = U.clamp(f.x + f.vx * dt, 0.05, 0.95);
          f.y = U.clamp(f.y + f.vy * dt, 0.1, 0.9);
          const fx = f.x * w, fy = f.y * h;
          const gl = 0.45 + 0.55 * Math.sin(t * 3 + f.ph);
          drawGlow(g, fx, fy, 16, `rgba(255,234,148,${gl * 0.55})`);
          g.fillStyle = '#fff5cc';
          g.beginPath(); g.arc(fx, fy, 2.4, 0, TAU); g.fill();
        });
      });
    }
  });

  /* =======================================================================
   * 12. sp_memory_insight — S399 Nostalgia / S400 Aha! Moment (3D Anamorphic Point Cloud)
   * ======================================================================= */
  scene('sp_memory_insight', (ctx) => {
    const mode = ctx.params.mode || 'nostalgia';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(2.6, 2.5, 0.5) : null;

    if (mode === 'nostalgia') {
      // S399 Nostalgia: warm 8mm slide projector vignette, golden dust motes & wistful detuned music-box waltz
      const slides = ['夏日纸飞机 · 午后窗台', '旧磁带 B 面 · 傍晚归途', '雨夜电车窗 · 温暖灯影', '旧院秋千 · 晚风蝉鸣'];
      const st = { idx: 0, fade: 1 };
      const motes = Array.from({ length: 75 }, (_, i) => ({
        x: Math.random(), y: Math.random(), vx: 0.012 + Math.random() * 0.015, vy: -0.008 + Math.random() * 0.016, r: 1 + Math.random() * 2.4, ph: i,
      }));
      const waltz = [64, 67, 71, 69, 67, 64, 62, 64, 60, 64, 67, 64, 62, 59, 60, 64];
      let noteI = 0;

      if (A.ok) {
        A.noise('pink', { gain: 0.018, filter: 'bandpass', freq: 2600, q: 0.9 });
        ctx.every(260, () => {
          if (!A.ok || Math.random() > 0.25) return;
          A.click({ freq: U.rand(2400, 5200), dur: 0.008, gain: 0.035 }); // subtle vinyl/film crackle
        });
        ctx.every(620, () => {
          if (!A.ok) return;
          const m = waltz[noteI++ % waltz.length];
          A.tone(A.mtof(m), { type: 'sine', detune: U.rand(-11, 11), dur: 0.48, release: 1.35, gain: 0.1, dest: rev });
        });
      }

      ctx.on('down', () => {
        st.idx = (st.idx + 1) % slides.length;
        st.fade = 0;
        ctx.caption(slides[st.idx], 2000);
        if (A.ok) {
          // Authentic Kodak carousel slide-projector clunk!
          A.click({ freq: 620, q: 1.5, dur: 0.055, gain: 0.26, noise: 'brown' });
          A.click({ when: 0.09, freq: 1450, q: 2.2, dur: 0.035, gain: 0.18 });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        st.fade = Math.min(1, st.fade + dt * 2.2);
        const flicker = 0.94 + 0.06 * Math.sin(t * 23) * Math.cos(t * 11);

        // Warm faded sepia-amber film backdrop
        const bg = g.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.72);
        bg.addColorStop(0, `rgba(74,52,32,${flicker})`);
        bg.addColorStop(0.55, '#261a12');
        bg.addColorStop(1, '#090605');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Diagonal golden projector beam
        const beam = g.createLinearGradient(0, 0, cx + 180, cy + 160);
        beam.addColorStop(0, 'rgba(255,222,155,0.16)');
        beam.addColorStop(1, 'rgba(255,205,135,0)');
        g.fillStyle = beam;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.45, 0); g.lineTo(w, h); g.lineTo(w * 0.15, h); g.closePath(); g.fill();

        // Rounded vintage slide frame with slight 8mm gate weave
        const weaveX = Math.sin(t * 9) * 1.1, weaveY = Math.cos(t * 13) * 1.1;
        const sw = Math.min(w * 0.56, 460), sh = sw * 0.68;
        g.save();
        g.translate(cx + weaveX, cy + weaveY);
        g.globalAlpha = st.fade;
        rrect(g, -sw * 0.5, -sh * 0.5, sw, sh, 22);
        g.save(); g.clip();
        const sg = g.createLinearGradient(0, -sh * 0.5, 0, sh * 0.5);
        sg.addColorStop(0, '#5a3b26'); sg.addColorStop(0.6, '#c48652'); sg.addColorStop(1, '#3a2216');
        g.fillStyle = sg; g.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);

        // Poetic memory silhouette per slide
        g.fillStyle = 'rgba(34,20,14,0.78)';
        g.strokeStyle = 'rgba(255,235,195,0.65)';
        g.lineWidth = 2;
        if (st.idx === 0) {
          // Paper airplane gliding across sunset blinds
          for (let b = -4; b <= 4; b++) {
            g.fillStyle = 'rgba(255,225,170,0.12)';
            g.fillRect(-sw * 0.5, b * 24, sw, 8);
          }
          const px = Math.sin(t * 0.7) * 40, py = Math.cos(t * 0.9) * 14;
          g.fillStyle = 'rgba(255,244,218,0.85)';
          g.beginPath(); g.moveTo(px + 54, py - 14); g.lineTo(px - 44, py - 24); g.lineTo(px - 22, py + 12); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(px + 54, py - 14); g.lineTo(px - 22, py + 12); g.lineTo(px - 10, py + 28); g.closePath(); g.stroke();
        } else if (st.idx === 1) {
          // Vintage cassette tape reels spinning slowly
          rrect(g, -110, -64, 220, 128, 12); g.stroke();
          [-46, 46].forEach((rx) => {
            g.beginPath(); g.arc(rx, -6, 26, 0, TAU); g.stroke();
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * TAU + t * 1.2;
              g.beginPath(); g.moveTo(rx + Math.cos(a) * 10, -6 + Math.sin(a) * 10); g.lineTo(rx + Math.cos(a) * 20, -6 + Math.sin(a) * 20); g.stroke();
            }
          });
        } else if (st.idx === 2) {
          // Warm rain bokeh lights through train window
          for (let i = 0; i < 16; i++) {
            const bx = ((i * 53 + t * 22) % (sw + 60)) - sw * 0.5 - 30;
            const by = Math.sin(i * 2.3) * sh * 0.28;
            drawGlow(g, bx, by, 18 + (i % 4) * 10, 'rgba(255,222,155,0.45)');
          }
        } else {
          // Dusk swing silhouette under gentle breeze
          const swAng = Math.sin(t * 1.3) * 0.24;
          g.save(); g.translate(0, -sh * 0.5); g.rotate(swAng);
          g.beginPath(); g.moveTo(-24, 0); g.lineTo(-24, sh * 0.72); g.moveTo(24, 0); g.lineTo(24, sh * 0.72); g.stroke();
          g.fillStyle = 'rgba(255,235,195,0.85)'; g.fillRect(-34, sh * 0.72, 68, 8);
          g.restore();
        }
        g.restore();
        g.strokeStyle = 'rgba(255,224,172,0.22)'; g.lineWidth = 4;
        rrect(g, -sw * 0.5, -sh * 0.5, sw, sh, 22); g.stroke();
        g.restore();

        // Subtle vertical film scratch + floating sunlit dust motes
        if (Math.random() < 0.12) {
          g.strokeStyle = 'rgba(255,235,200,0.08)';
          const sx = Math.random() * w;
          g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, h); g.stroke();
        }
        motes.forEach((m) => {
          const dx = m.x - ctx.pointer.nx, dy = m.y - ctx.pointer.ny;
          if (Math.hypot(dx, dy) < 0.14) { m.x += ctx.pointer.vx * 0.0005; m.y += ctx.pointer.vy * 0.0005; }
          m.x = (m.x + m.vx * dt + 1) % 1;
          m.y = (m.y + m.vy * dt + 1) % 1;
          g.fillStyle = `rgba(255,232,175,${0.2 + 0.35 * Math.sin(t * 2 + m.ph)})`;
          g.beginPath(); g.arc(m.x * w, m.y * h, m.r, 0, TAU); g.fill();
        });
      });
    } else {
      // S400 Aha! Moment: Interactive 3D anamorphic star-cloud that snaps into a crisp recognizable silhouette!
      const puzzles = [
        { name: '展翅仙鹤', fn: (pts) => {
          // Graceful flying crane silhouette (2D x,y normalized -1..1)
          const poly = [[-0.85,-0.25],[-0.45,-0.52],[-0.15,-0.2],[0.12,-0.12],[0.55,-0.32],[0.88,-0.28],[0.5,-0.14],[0.2,0.05],[0.45,0.48],[0.02,0.22],[-0.38,0.42],[-0.2,0.08],[-0.62,0.12],[-0.85,-0.25]];
          return samplePoly(poly, pts);
        }},
        { name: '启迪之匙', fn: (pts) => {
          const out = [];
          for (let i = 0; i < Math.floor(pts * 0.45); i++) {
            const a = (i / Math.floor(pts * 0.45)) * TAU;
            out.push([-0.52 + Math.cos(a) * 0.32, Math.sin(a) * 0.32]);
          }
          for (let i = 0; i < Math.floor(pts * 0.35); i++) out.push([-0.2 + (i / (pts * 0.35)) * 1.05, 0]);
          for (let i = 0; i < Math.floor(pts * 0.1); i++) out.push([0.55, (i / (pts * 0.1)) * 0.34]);
          for (let i = 0; i < pts - out.length; i++) out.push([0.78, (i / Math.max(1, pts - out.length)) * 0.28]);
          return out;
        }},
        { name: '盛放莲花', fn: (pts) => {
          const out = [];
          for (let p = -2; p <= 2; p++) {
            const ang = p * 0.44;
            const n = Math.floor(pts / 5);
            for (let i = 0; i < n; i++) {
              const t0 = (i / n) * TAU;
              const lx = Math.cos(t0) * 0.24, ly = Math.sin(t0) * 0.56 - 0.12;
              out.push([lx * Math.cos(ang) - ly * Math.sin(ang), lx * Math.sin(ang) + ly * Math.cos(ang) + 0.15]);
            }
          }
          return out;
        }},
      ];
      function samplePoly(poly, count) {
        const out = [];
        for (let i = 0; i < count; i++) {
          const k = (i / count) * (poly.length - 1);
          const idx = Math.floor(k), frac = k - idx;
          const a = poly[idx], b = poly[Math.min(poly.length - 1, idx + 1)];
          out.push([U.lerp(a[0], b[0], frac), U.lerp(a[1], b[1], frac)]);
        }
        return out;
      }

      const st = { idx: 0, yaw: 1.18, pitch: 0.46, solved: false, glow: 0, dragging: false };
      let cloud = [];
      function loadPuzzle(i) {
        st.idx = i % puzzles.length;
        const pts2d = puzzles[st.idx].fn(190);
        const r = U.seeded(100 + st.idx * 37);
        // Scatter points freely along Z depth so ONLY at yaw≈0, pitch≈0 do they align cleanly!
        cloud = pts2d.map(([x, y]) => ({ x, y, z: (r() - 0.5) * 2.1 }));
        st.yaw = (r() > 0.5 ? 1 : -1) * U.rand(0.75, 1.35);
        st.pitch = (r() > 0.5 ? 1 : -1) * U.rand(0.28, 0.55);
        st.solved = false;
        st.glow = 0;
      }
      loadPuzzle(0);

      const dom = spBar(ctx, `
        <button class="sp_pill" data-act="next">换下一组光点</button>
        <button class="sp_pill" data-act="peek">提示角度</button>
      `);
      dom.querySelector('[data-act="next"]').addEventListener('click', () => loadPuzzle(st.idx + 1));
      dom.querySelector('[data-act="peek"]').addEventListener('click', () => { st.yaw *= 0.22; st.pitch *= 0.22; });

      const gate = makeThrottle(95);
      ctx.on('down', () => { st.dragging = true; });
      ctx.on('up', () => { st.dragging = false; });
      ctx.on('move', (p) => {
        if (!p.down) return;
        st.yaw += p.vx * 0.0085;
        st.pitch = U.clamp(st.pitch + p.vy * 0.0085, -1.2, 1.2);
        const err = Math.hypot(Math.sin(st.yaw), Math.sin(st.pitch));
        if (gate() && A.ok && !st.solved) {
          A.tone(safeFreq(380 + (1 - U.clamp(err, 0, 1)) * 520), { type: 'sine', dur: 0.06, release: 0.18, gain: 0.05 });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        // Normalize yaw to -PI..PI
        const nyaw = Math.atan2(Math.sin(st.yaw), Math.cos(st.yaw));
        const err = Math.hypot(nyaw, st.pitch);
        const align = U.clamp(1 - err / 0.22, 0, 1);

        if (!st.solved && err < 0.14) {
          st.solved = true;
          st.yaw = 0; st.pitch = 0;
          st.glow = 1;
          ctx.flash('#fff2d0', 260, 0.25);
          ctx.caption(`顿悟！原来是「${puzzles[st.idx].name}」`, 2600);
          if (A.ok) A.chord([60, 64, 67, 71, 74, 76], { midi: true, strum: 0.04, dur: 1.4, release: 2.2, gain: 0.18, dest: rev });
        }
        if (st.solved) {
          st.yaw = U.lerp(st.yaw, 0, dt * 6);
          st.pitch = U.lerp(st.pitch, 0, dt * 6);
          st.glow = U.lerp(st.glow, 0.85, dt * 3);
        } else if (!ctx.pointer.down) {
          // Gentle subtle drift when idle
          st.yaw += Math.sin(t * 0.4) * dt * 0.04;
        }

        C.clear('#070910');
        const sc = Math.min(w, h) * 0.34;
        if (align > 0.15 || st.solved) {
          drawGlow(g, cx, cy, sc * 1.4, `rgba(255,222,148,${Math.max(align * 0.2, st.glow * 0.32)})`);
        }

        const cy0 = Math.cos(st.yaw), sy0 = Math.sin(st.yaw);
        const cp0 = Math.cos(st.pitch), sp0 = Math.sin(st.pitch);
        const proj = cloud.map((pt) => {
          const x1 = pt.x * cy0 - pt.z * sy0;
          const z1 = pt.x * sy0 + pt.z * cy0;
          const y2 = pt.y * cp0 - z1 * sp0;
          const z2 = pt.y * sp0 + z1 * cp0;
          const fov = 3.2 / (3.2 + z2 * 0.7);
          return { x: cx + x1 * sc * fov, y: cy + y2 * sc * fov, z: z2 };
        });

        // Connect glowing contour lines right when solved or super close!
        if (st.solved || align > 0.45) {
          g.strokeStyle = `rgba(255,232,168,${st.solved ? 0.65 : (align - 0.45) * 0.8})`;
          g.lineWidth = 1.6;
          g.beginPath();
          for (let i = 1; i < proj.length; i++) {
            const a = proj[i - 1], b = proj[i];
            if (Math.hypot(a.x - b.x, a.y - b.y) < sc * 0.25) {
              g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
            }
          }
          g.stroke();
        }
        // Star points
        proj.forEach((p, i) => {
          const sz = U.clamp(2.2 - p.z * 0.6 + (st.solved ? 0.8 : 0), 1.1, 4.2);
          g.fillStyle = st.solved
            ? 'rgba(255,244,205,0.95)'
            : `rgba(${Math.round(U.lerp(165, 255, align))},${Math.round(U.lerp(195, 236, align))},${Math.round(U.lerp(240, 178, align))},${0.5 + align * 0.45})`;
          g.beginPath(); g.arc(p.x, p.y, sz, 0, TAU); g.fill();
        });

        // Subtle alignment ring hint at bottom of cloud
        g.fillStyle = 'rgba(235,228,215,0.55)';
        g.font = '12px sans-serif'; g.textAlign = 'center';
        g.fillText(st.solved ? `✦ 已顿悟：${puzzles[st.idx].name}` : `对齐线索 ${Math.round(U.clamp(1 - err / 1.4, 0, 1) * 100)}%`, cx, cy + sc * 1.02);
      });
    }
  });

  /* =======================================================================
   * 13. sp_ritual — S401 Ritualized Experience (3-step Kyoto tea ceremony)
   * ======================================================================= */
  scene('sp_ritual', (ctx) => {
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(3.0, 2.5, 0.52) : null;

    const st = { step: 0, prog: 0, fill: 0, steep: 0, glow: 0, pourSound: null };
    const dom = spBar(ctx, `
      <span class="sp_pill sp_on" data-s="0">① 温杯</span>
      <span class="sp_pill" data-s="1">② 慢注</span>
      <span class="sp_pill" data-s="2">③ 静候</span>
      <span class="sp_pill" data-s="3">✦ 品茗</span>
      <button class="sp_pill" data-act="reset">重温仪式</button>
    `);
    const stepPills = dom.querySelectorAll('[data-s]');
    function setStep(s) {
      st.step = s;
      st.prog = 0;
      stepPills.forEach((p) => p.classList.toggle('sp_on', +p.dataset.s === s));
      if (s === 0) ctx.caption('第一步：按住或轻抚茶盏温杯', 1900);
      else if (s === 1) ctx.caption('第二步：按住倾斜茶壶，缓缓注汤', 2000);
      else if (s === 2) ctx.caption('第三步：松手静候三秒，待茶香舒展', 2200);
      else if (s === 3) {
        st.glow = 1;
        ctx.caption('一盏茶成 · 慢下来的顺序本身就是享受', 2800);
        if (A.ok) {
          // Pure singing-bowl bell harmonic
          A.tone(528, { type: 'sine', attack: 0.02, dur: 1.8, release: 3.0, gain: 0.16, dest: rev });
          A.tone(1056, { type: 'sine', attack: 0.04, dur: 1.2, release: 2.2, gain: 0.06, dest: rev });
        }
      }
    }
    dom.querySelector('[data-act="reset"]').addEventListener('click', () => {
      st.fill = 0; st.steep = 0; st.glow = 0; setStep(0);
    });

    if (A.ok) {
      st.pourSound = A.noise('pink', { gain: 0.0001, filter: 'bandpass', freq: 650, q: 2.4 });
      A.osc('sine', 132, { gain: 0.02, dest: rev });
    }
    ctx.after(400, () => ctx.caption('① 温杯：轻抚或按住茶杯预热', 2200));

    ctx.on('down', () => {
      if (st.step === 0 && A.ok) A.click({ freq: 1600, q: 4, dur: 0.03, gain: 0.12 });
      if (st.step === 3) {
        st.glow = 1;
        if (A.ok) A.tone(528, { type: 'sine', dur: 1.2, release: 2.4, gain: 0.12, dest: rev });
        ctx.caption('茶汤温润回甘 ✦', 1600);
      }
    });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const { cx, cy } = safeCenter(w, h);
      const p = ctx.pointer;
      const pouring = st.step === 1 && p.down;

      if (st.step === 0) {
        const active = p.down || Math.hypot(p.vx, p.vy) > 3;
        if (active) st.prog = Math.min(1, st.prog + dt * 0.58);
        if (st.prog >= 1) {
          if (A.ok) A.tone(396, { type: 'sine', dur: 0.5, release: 1.2, gain: 0.11, dest: rev });
          setStep(1);
        }
      } else if (st.step === 1) {
        if (p.down) {
          st.fill = Math.min(1, st.fill + dt * 0.36);
          if (st.fill >= 1) setStep(2);
        }
      } else if (st.step === 2) {
        st.steep = Math.min(1, st.steep + dt * 0.34);
        if (st.steep >= 1) setStep(3);
      } else {
        st.glow = U.lerp(st.glow, 0.55 + Math.sin(t * 1.4) * 0.08, dt * 2);
      }

      if (A.ok && st.pourSound) {
        const now = A.now();
        setParam(st.pourSound.gain.gain, pouring ? 0.11 : 0.0001, now, 0.08);
        setParam(st.pourSound.filter.frequency, safeFreq(520 + st.fill * 950), now, 0.08);
      }

      // Dark Kyoto tea-room backdrop & slate tray
      C.clear('#0c0b0a');
      drawGlow(g, cx, cy - 10, Math.min(w, h) * 0.44, `rgba(242,196,125,${0.12 + st.glow * 0.22 + st.steep * 0.1})`);

      // Dark slate tea tray
      g.fillStyle = '#181615';
      g.strokeStyle = 'rgba(240,220,192,0.14)';
      g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(cx, cy + 72, Math.min(w * 0.34, 210), 46, 0, 0, TAU); g.fill(); g.stroke();

      // Ceramic teacup
      const cupW = 104, cupH = 74;
      const cupX = cx - 24, cupY = cy + 12;
      g.save();
      const cg = g.createLinearGradient(cupX - cupW * 0.5, cupY, cupX + cupW * 0.5, cupY);
      cg.addColorStop(0, '#2a2724'); cg.addColorStop(0.45, '#46413b'); cg.addColorStop(1, '#1d1b19');
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(cupX - cupW * 0.5, cupY - 12);
      g.quadraticCurveTo(cupX - cupW * 0.46, cupY + cupH, cupX, cupY + cupH);
      g.quadraticCurveTo(cupX + cupW * 0.46, cupY + cupH, cupX + cupW * 0.5, cupY - 12);
      g.closePath(); g.fill();

      // Tea rim & rising amber tea infusion
      g.fillStyle = '#141210';
      g.beginPath(); g.ellipse(cupX, cupY - 12, cupW * 0.5, 16, 0, 0, TAU); g.fill();
      if (st.fill > 0.01) {
        const teaY = cupY - 12 + (1 - st.fill) * 14;
        const rx = cupW * (0.34 + st.fill * 0.13);
        const amber = U.lerp(56, 38, st.steep);
        g.fillStyle = U.hsl(amber, 76, U.lerp(42, 34, st.steep), 0.88);
        g.beginPath(); g.ellipse(cupX, teaY, rx, rx * 0.3, 0, 0, TAU); g.fill();
        if (st.step >= 2) {
          // Concentric fragrance rings expanding gently
          const rr = 18 + ((t * 24) % 54);
          g.strokeStyle = `rgba(255,224,155,${(1 - (rr - 18) / 54) * 0.42})`;
          g.lineWidth = 1.3;
          g.beginPath(); g.ellipse(cupX, teaY, rr, rr * 0.3, 0, 0, TAU); g.stroke();
        }
      }
      // Step 0 warming rim progress arc
      if (st.step === 0) {
        g.strokeStyle = 'rgba(255,212,145,0.75)';
        g.lineWidth = 2.6;
        g.beginPath();
        g.ellipse(cupX, cupY - 12, cupW * 0.5 + 6, 20, 0, -Math.PI / 2, -Math.PI / 2 + st.prog * TAU);
        g.stroke();
      }
      g.restore();

      // Cast-iron teapot on upper-right (tilts smoothly when pouring!)
      const potX = cx + 112, potY = cy - 64;
      const tilt = pouring ? -0.46 : -0.06;
      g.save();
      g.translate(potX, potY);
      g.rotate(tilt);
      g.fillStyle = '#252427';
      g.beginPath(); g.ellipse(0, 0, 44, 34, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(220,210,195,0.22)'; g.lineWidth = 1.4; g.stroke();
      // Spout & handle
      g.strokeStyle = '#2c2b2f'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-36, -6); g.quadraticCurveTo(-58, -14, -64, -28); g.stroke();
      g.lineWidth = 4.5;
      g.beginPath(); g.arc(40, 0, 18, -1.2, 1.2); g.stroke();
      g.restore();

      // Graceful pouring golden tea arc
      if (pouring) {
        g.strokeStyle = 'rgba(235,178,78,0.88)';
        g.lineWidth = 4.5;
        g.beginPath();
        g.moveTo(potX - 60, potY - 8);
        g.quadraticCurveTo(cupX + 20, potY + 12, cupX + 4, cupY - 10);
        g.stroke();
      }

      // Delicate curling rising steam
      const steamAmt = st.step === 0 ? st.prog * 0.5 : 0.4 + st.fill * 0.6;
      if (steamAmt > 0.05) {
        for (let s = 0; s < 4; s++) {
          g.strokeStyle = `rgba(255,244,225,${steamAmt * 0.22})`;
          g.lineWidth = 2;
          g.beginPath();
          for (let y = 0; y < 110; y += 8) {
            const k = y / 110;
            const sx = cupX - 18 + s * 12 + Math.sin(t * 1.5 + s * 1.4 + k * 4.2) * (8 + k * 18);
            if (y === 0) g.moveTo(sx, cupY - 22); else g.lineTo(sx, cupY - 22 - y);
          }
          g.stroke();
        }
      }
    });
  });

  /* =======================================================================
   * 14. sp_sdt_agency — S402 Autonomy / S403 Competence / S404 Relatedness / S405 Agency
   * ======================================================================= */
  scene('sp_sdt_agency', (ctx) => {
    const mode = ctx.params.mode || 'autonomy';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(2.2, 2.2, 0.44) : null;
    const gate = makeThrottle(70);

    if (mode === 'autonomy') {
      // S402 Autonomy: Free open path & brush choice vs rigid forced rail!
      const st = { free: true, brush: 'star', railT: 0 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-m="1">自由择路</button>
        <button class="sp_pill" data-m="0">被迫按轨</button>
        <button class="sp_pill sp_on" data-b="star">星轨</button>
        <button class="sp_pill" data-b="fire">萤光</button>
        <button class="sp_pill" data-b="ink">金墨</button>
      `);
      dom.querySelectorAll('[data-m]').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.free = btn.dataset.m === '1';
          dom.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.free ? '按自己意愿选择路线、画笔与节奏' : '失去自主：只能沿固定轨道被动移动', 2100);
        });
      });
      dom.querySelectorAll('[data-b]').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.brush = btn.dataset.b;
          dom.querySelectorAll('[data-b]').forEach((b) => b.classList.toggle('sp_on', b === btn));
        });
      });

      const trails = [];
      const orb = { x: 0.5, y: 0.5 };
      const lanterns = [{ x: 0.25, y: 0.34, col: '#ffcf86' }, { x: 0.62, y: 0.28, col: '#86e8ff' }, { x: 0.78, y: 0.62, col: '#d49eff' }];
      ctx.every(580, () => {
        if (!st.free && A.ok) A.click({ freq: 1200, q: 3, dur: 0.015, gain: 0.08 });
      });
      ctx.on('move', (p) => {
        if (st.free && Math.hypot(p.vx, p.vy) > 10 && gate() && A.ok) {
          const sc = [60, 62, 64, 67, 69, 72, 74, 76];
          A.tone(A.mtof(sc[Math.floor(U.clamp(p.nx, 0, 0.99) * sc.length)]), { type: 'sine', dur: 0.22, release: 0.8, gain: 0.055, pan: (p.nx - 0.5) * 1.2, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        g.fillStyle = st.free ? 'rgba(8,9,15,0.16)' : 'rgba(14,15,18,0.28)';
        g.fillRect(0, 0, w, h);

        if (st.free) {
          orb.x = U.lerp(orb.x, ctx.pointer.moved ? ctx.pointer.nx : 0.54 + Math.cos(t * 0.8) * 0.16, Math.min(1, dt * 10));
          orb.y = U.lerp(orb.y, ctx.pointer.moved ? ctx.pointer.ny : 0.45 + Math.sin(t * 1.1) * 0.12, Math.min(1, dt * 10));
          // Three inviting divergent lantern destinations
          lanterns.forEach((l) => {
            const lx = l.x * w, ly = l.y * h;
            drawGlow(g, lx, ly, 78, `${l.col}33`);
            g.fillStyle = l.col; g.beginPath(); g.arc(lx, ly, 6, 0, TAU); g.fill();
          });
        } else {
          // Rigid forced straight track
          st.railT = (st.railT + dt * 0.26) % 1;
          orb.x = 0.22 + st.railT * 0.62;
          orb.y = 0.46;
          g.strokeStyle = 'rgba(170,175,185,0.34)';
          g.lineWidth = 6;
          g.beginPath(); g.moveTo(w * 0.22, h * 0.46); g.lineTo(w * 0.84, h * 0.46); g.stroke();
        }

        const ox = orb.x * w, oy = orb.y * h;
        trails.push({ x: ox, y: oy, a: 1, b: st.brush, free: st.free });
        if (trails.length > 65) trails.shift();

        trails.forEach((tr) => {
          tr.a *= Math.exp(-dt * 1.4);
          if (!tr.free) {
            g.fillStyle = `rgba(160,165,175,${tr.a * 0.4})`;
            g.fillRect(tr.x - 4, tr.y - 4, 8, 8);
          } else if (tr.b === 'star') {
            g.fillStyle = `rgba(185,220,255,${tr.a * 0.78})`;
            g.beginPath(); g.arc(tr.x, tr.y, 3.5 * tr.a, 0, TAU); g.fill();
          } else if (tr.b === 'fire') {
            drawGlow(g, tr.x, tr.y, 16 * tr.a, `rgba(255,215,120,${tr.a * 0.55})`);
          } else {
            g.fillStyle = `rgba(245,210,162,${tr.a * 0.6})`;
            g.beginPath(); g.ellipse(tr.x, tr.y, 10 * tr.a, 5 * tr.a, 0.4, 0, TAU); g.fill();
          }
        });
        drawGlow(g, ox, oy, st.free ? 34 : 16, st.free ? 'rgba(255,236,195,0.75)' : 'rgba(170,175,185,0.45)');
        g.fillStyle = st.free ? '#fff8eb' : '#9ca2ad';
        g.beginPath(); g.arc(ox, oy, 8, 0, TAU); g.fill();
      });
    } else if (mode === 'competence') {
      // S403 Competence: 3-ring precision timing mastery challenge (学徒 -> 巧匠 -> 宗师)
      const ranks = ['学徒', '巧匠', '宗师'];
      const st = { level: 0, ringIdx: 0, ang: 0, burst: 0, miss: 0 };
      const dom = spBar(ctx, `<span class="sp_tag sp_cm">初试锋芒 · 第 1/3 环</span>`);
      const cmEl = dom.querySelector('.sp_cm');
      const rings = [
        { r: 0.28, sp: 1.55, targetA: -Math.PI / 2, span: 0.62, locked: false },
        { r: 0.21, sp: -2.15, targetA: 0.3, span: 0.48, locked: false },
        { r: 0.14, sp: 2.85, targetA: 2.4, span: 0.36, locked: false },
      ];
      function resetTier(nextLevel) {
        st.level = nextLevel;
        st.ringIdx = 0;
        const mult = 1 + st.level * 0.24;
        rings.forEach((rg, i) => {
          rg.locked = false;
          rg.targetA = U.rand(0, TAU);
          rg.sp = (i % 2 ? -1 : 1) * (1.5 + i * 0.62) * mult;
          rg.span = Math.max(0.24, (0.64 - i * 0.13) / (1 + st.level * 0.14));
        });
      }

      ctx.on('down', () => {
        const rg = rings[st.ringIdx];
        if (!rg) return;
        const diff = Math.abs(Math.atan2(Math.sin(st.ang - rg.targetA), Math.cos(st.ang - rg.targetA)));
        if (diff <= rg.span * 0.58) {
          rg.locked = true;
          st.burst = 1;
          st.ringIdx++;
          ctx.haptic(25);
          if (A.ok) {
            const notes = [[60, 67], [64, 71], [67, 74, 79]][st.ringIdx - 1] || [72, 79];
            A.chord(notes, { midi: true, strum: 0.03, dur: 0.55, release: 1.0, gain: 0.16, dest: rev });
          }
          if (st.ringIdx >= rings.length) {
            const rank = ranks[Math.min(ranks.length - 1, st.level)];
            ctx.caption(`✦ 完美解锁！晋升「${rank}」`, 2000);
            ctx.flash('#ffe6b0', 220, 0.22);
            ctx.after(900, () => resetTier(st.level + 1));
          }
        } else {
          st.miss = 1;
          ctx.shake(4, 150);
          if (A.ok) A.tone(185, { type: 'triangle', dur: 0.14, release: 0.18, gain: 0.12 });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        const rg = rings[st.ringIdx];
        if (rg) st.ang += dt * rg.sp;
        st.burst *= Math.exp(-dt * 3.5);
        st.miss *= Math.exp(-dt * 4);

        C.clear('#080a10');
        const S = Math.min(w, h);
        if (st.burst > 0.02) drawGlow(g, cx, cy, S * 0.36, `rgba(255,222,140,${st.burst * 0.35})`);

        rings.forEach((r, i) => {
          const rad = S * r.r;
          const active = i === st.ringIdx;
          g.strokeStyle = r.locked ? 'rgba(135,245,205,0.68)' : active ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
          g.lineWidth = active ? 3 : 2;
          g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.stroke();

          // Illuminated target sweet-spot arc
          if (!r.locked) {
            g.strokeStyle = active ? (st.miss > 0.2 ? '#ff7a7a' : '#ffcf70') : 'rgba(255,207,112,0.25)';
            g.lineWidth = active ? 9 : 4;
            g.lineCap = 'round';
            g.beginPath(); g.arc(cx, cy, rad, r.targetA - r.span * 0.5, r.targetA + r.span * 0.5); g.stroke();
          }
          // Orbiting golden spark on active ring
          if (active) {
            const sx = cx + Math.cos(st.ang) * rad, sy = cy + Math.sin(st.ang) * rad;
            drawGlow(g, sx, sy, 24, 'rgba(255,240,185,0.85)');
            g.fillStyle = '#fff'; g.beginPath(); g.arc(sx, sy, 6.5, 0, TAU); g.fill();
          }
        });
        // Center mastery core
        g.fillStyle = st.ringIdx >= 3 ? '#87f5cd' : '#f0dcc0';
        g.font = '700 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(ranks[Math.min(2, st.level)], cx, cy);
        cmEl.textContent = `熟练阶位：${ranks[Math.min(2, st.level)]} · 第 ${Math.min(3, st.ringIdx + 1)}/3 环`;
      });
    } else if (mode === 'relatedness') {
      // S404 Relatedness: empathetic musical duet between your warm orb & responsive partner orb!
      const me = { x: 0.44, y: 0.48, glow: 0 };
      const pal = { x: 0.64, y: 0.44, vx: 0, vy: 0, glow: 0 };
      const pulses = [];
      const scale = [60, 62, 64, 67, 69, 72, 74, 76];
      let harmony = 0;

      if (A.ok) {
        A.osc('sine', 130.8, { gain: 0.025, dest: rev });
        A.osc('sine', 196, { gain: 0.016, dest: rev });
      }
      function singCall(nx, ny) {
        const idx = Math.floor(U.clamp(nx, 0, 0.99) * (scale.length - 2));
        const n1 = scale[idx], n2 = scale[idx + 2]; // harmonious third/fourth partner answer!
        me.glow = 1;
        pulses.push({ x: me.x, y: me.y, r: 8, a: 1, col: '255,212,150' });
        if (A.ok) A.tone(A.mtof(n1), { type: 'sine', dur: 0.45, release: 1.2, gain: 0.14, pan: -0.3, dest: rev });
        // Natural human-like partner reply after 360ms!
        ctx.after(360, () => {
          pal.glow = 1;
          harmony = Math.min(1, harmony + 0.25);
          pulses.push({ x: pal.x, y: pal.y, r: 8, a: 1, col: '138,232,255' });
          if (A.ok) A.tone(A.mtof(n2), { type: 'triangle', dur: 0.55, release: 1.4, gain: 0.13, pan: 0.3, dest: rev });
        });
      }
      ctx.after(1000, () => singCall(0.45, 0.45));
      ctx.on('down', (p) => singCall(p.nx, p.ny));

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        me.x = U.lerp(me.x, ctx.pointer.moved ? ctx.pointer.nx : 0.45 + Math.sin(t * 0.7) * 0.07, Math.min(1, dt * 8));
        me.y = U.lerp(me.y, ctx.pointer.moved ? ctx.pointer.ny : 0.48 + Math.cos(t * 0.9) * 0.06, Math.min(1, dt * 8));

        // Partner orb orbits tenderly at companionable distance, mirroring your gentle rhythm
        const desiredDist = 0.16;
        const dx = me.x - pal.x, dy = me.y - pal.y;
        const dist = Math.hypot(dx, dy) + 0.001;
        const force = (dist - desiredDist) * 2.4;
        pal.vx += ((dx / dist) * force - (dy / dist) * 0.18) * dt;
        pal.vy += ((dy / dist) * force + (dx / dist) * 0.18) * dt;
        pal.vx *= Math.exp(-dt * 2.4); pal.vy *= Math.exp(-dt * 2.4);
        pal.x = U.clamp(pal.x + pal.vx * dt, 0.1, 0.9);
        pal.y = U.clamp(pal.y + pal.vy * dt, 0.14, 0.86);

        const closeBonus = U.clamp(1 - Math.abs(dist - desiredDist) / 0.24, 0, 1);
        harmony = U.lerp(harmony, 0.35 + closeBonus * 0.65, dt * 1.4);
        me.glow *= Math.exp(-dt * 2.4);
        pal.glow *= Math.exp(-dt * 2.4);

        C.clear('#080910');
        const mx = me.x * w, my = me.y * h;
        const px = pal.x * w, py = pal.y * h;

        // Luminous connecting silk harmonic threads weaving between you & partner!
        for (let s = -2; s <= 2; s++) {
          const midX = (mx + px) * 0.5 + Math.sin(t * 2.2 + s) * 24 * harmony;
          const midY = (my + py) * 0.5 + Math.cos(t * 1.9 + s) * 24 * harmony + s * 14;
          const grad = g.createLinearGradient(mx, my, px, py);
          grad.addColorStop(0, `rgba(255,214,152,${0.2 + harmony * 0.45})`);
          grad.addColorStop(1, `rgba(138,232,255,${0.2 + harmony * 0.45})`);
          g.strokeStyle = grad;
          g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo(midX, midY, px, py); g.stroke();
        }

        // Musical call-and-response ripples
        for (let i = pulses.length - 1; i >= 0; i--) {
          const pl = pulses[i];
          pl.r += dt * 140; pl.a -= dt * 0.78;
          if (pl.a <= 0) { pulses.splice(i, 1); continue; }
          g.strokeStyle = `rgba(${pl.col},${pl.a * 0.65})`;
          g.lineWidth = 2;
          g.beginPath(); g.arc(pl.x * w, pl.y * h, pl.r, 0, TAU); g.stroke();
        }

        // Your warm golden orb & partner's cyan-pearl orb
        drawGlow(g, mx, my, 52 + me.glow * 36, 'rgba(255,212,150,0.48)');
        g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(mx, my, 12 + me.glow * 4, 0, TAU); g.fill();
        drawGlow(g, px, py, 52 + pal.glow * 36, 'rgba(138,232,255,0.48)');
        g.fillStyle = '#dff8ff'; g.beginPath(); g.arc(px, py, 12 + pal.glow * 4, 0, TAU); g.fill();
      });
    } else {
      // S405 Sense of control / Agency: 1:1 immediate crisp response vs sluggish erratic loss of agency!
      const st = { control: true, pulse: 0 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-c="1">1:1 即时掌控</button>
        <button class="sp_pill" data-c="0">延迟失控（对比）</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.control = btn.dataset.c === '1';
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
          ctx.caption(st.control ? '动作与结果 1:1 瞬时对应，掌控感清晰' : '延迟与随机漂移：感觉结果不受自己控制', 2200);
        });
      });

      const hist = [];
      const core = { x: 0.56, y: 0.46 };
      const clicks = [];
      ctx.on('down', (p) => {
        if (st.control) {
          st.pulse = 1;
          clicks.push({ x: p.x, y: p.y, r: 8, a: 1, ok: true });
          ctx.haptic(16);
          if (A.ok) {
            A.click({ freq: 2600, q: 2.5, dur: 0.018, gain: 0.24 });
            A.tone(587.3, { type: 'sine', dur: 0.14, release: 0.3, gain: 0.14 });
          }
        } else {
          // Laggy misfiring non-agency response
          const delay = U.rand(350, 750);
          ctx.after(delay, () => {
            clicks.push({ x: p.x + U.rand(-90, 90), y: p.y + U.rand(-90, 90), r: 8, a: 0.7, ok: false });
            if (A.ok && Math.random() > 0.35) A.tone(U.rand(180, 320), { type: 'triangle', dur: 0.12, release: 0.2, gain: 0.09 });
          });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        st.pulse *= Math.exp(-dt * 5);
        hist.push({ x: ctx.pointer.moved ? ctx.pointer.nx : 0.56, y: ctx.pointer.moved ? ctx.pointer.ny : 0.46 });
        if (hist.length > 34) hist.shift();

        if (st.control) {
          // Razor-sharp zero-latency 1:1 tracking
          core.x = ctx.pointer.moved ? ctx.pointer.nx : 0.56 + Math.cos(t * 1.1) * 0.12;
          core.y = ctx.pointer.moved ? ctx.pointer.ny : 0.46 + Math.sin(t * 1.1) * 0.1;
        } else {
          // Laggy, wandering delayed position
          const old = hist[0] || { x: 0.56, y: 0.46 };
          core.x = U.lerp(core.x, old.x + Math.sin(t * 2.3) * 0.09, dt * 2.2);
          core.y = U.lerp(core.y, old.y + Math.cos(t * 1.9) * 0.09, dt * 2.2);
        }

        C.clear('#080a10');
        const cx = core.x * w, cy = core.y * h;
        // Faint pointer tether showing lag gap when out of control
        if (!st.control && ctx.pointer.moved) {
          g.strokeStyle = 'rgba(255,130,120,0.35)';
          g.setLineDash([5, 6]);
          g.beginPath(); g.moveTo(ctx.pointer.x, ctx.pointer.y); g.lineTo(cx, cy); g.stroke();
          g.setLineDash([]);
        }
        // Precision reticle rings
        const col = st.control ? '111,240,224' : '255,135,125';
        drawGlow(g, cx, cy, 62 + st.pulse * 32, `rgba(${col},0.28)`);
        g.strokeStyle = `rgba(${col},0.78)`;
        g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, 34 + st.pulse * 12, 0, TAU); g.stroke();
        // Crisp directional crosshair ticks
        for (let k = 0; k < 4; k++) {
          const a = k * (Math.PI / 2) + (st.control ? 0 : Math.sin(t * 3) * 0.6);
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
          g.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
          g.stroke();
        }
        g.fillStyle = st.control ? '#d8fff9' : '#ffb8b0';
        g.beginPath(); g.arc(cx, cy, 7, 0, TAU); g.fill();

        for (let i = clicks.length - 1; i >= 0; i--) {
          const cl = clicks[i];
          cl.r += dt * 180; cl.a -= dt * 1.6;
          if (cl.a <= 0) { clicks.splice(i, 1); continue; }
          g.strokeStyle = cl.ok ? `rgba(111,240,224,${cl.a})` : `rgba(255,135,125,${cl.a * 0.7})`;
          g.lineWidth = 2;
          g.beginPath(); g.arc(cl.x, cl.y, cl.r, 0, TAU); g.stroke();
        }
      });
    }
  });

  /* =======================================================================
   * 15. sp_bittersweet — S406 Benign Masochism / S407 Pleasurable Sadness
   * ======================================================================= */
  scene('sp_bittersweet', (ctx) => {
    const mode = ctx.params.mode || 'masochism';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(3.0, 2.5, 0.52) : null;

    if (mode === 'masochism') {
      // S406 Benign Masochism: safe glass dome resisting spicy heat / storm scare / glacial frost -> endorphin release!
      const st = { flavor: 'spicy', intensity: 0.25, relief: 0 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-f="spicy">辣感炙热</button>
        <button class="sp_pill" data-f="storm">雷暴惊悚</button>
        <button class="sp_pill" data-f="ice">极寒冰刺</button>
      `);
      dom.querySelectorAll('.sp_pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          st.flavor = btn.dataset.f;
          dom.querySelectorAll('.sp_pill').forEach((b) => b.classList.toggle('sp_on', b === btn));
        });
      });

      const sparks = Array.from({ length: 100 }, () => ({
        ang: Math.random() * TAU, r: 0.35 + Math.random() * 0.7, sp: 0.4 + Math.random() * 0.9, sz: 2 + Math.random() * 4,
      }));
      let roarN = null, tensionO = null;
      if (A.ok) {
        roarN = A.noise('pink', { gain: 0.025, filter: 'bandpass', freq: 600, q: 1.2 });
        tensionO = A.osc('sawtooth', 82.4, { gain: 0.0001 });
        const f = A.filter('lowpass', 320, 1.5, rev);
        tensionO.gain.disconnect(); tensionO.gain.connect(f);
      }

      ctx.on('up', () => {
        if (st.intensity > 0.5) {
          st.relief = 1;
          ctx.caption('安全可控 · 刺激过后的畅快释怀！', 2000);
          if (A.ok) A.chord([60, 64, 67, 71, 76], { midi: true, strum: 0.05, dur: 1.4, release: 2.2, gain: 0.16, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        const hold = ctx.pointer.down;
        st.intensity = U.lerp(st.intensity, hold ? 1 : 0.24, Math.min(1, dt * (hold ? 1.8 : 3.2)));
        st.relief *= Math.exp(-dt * 1.4);
        if (hold && st.intensity > 0.65 && Math.random() < dt * 8) ctx.shake(3.5 * st.intensity, 120);

        if (A.ok && roarN && tensionO) {
          const now = A.now();
          const baseF = st.flavor === 'spicy' ? 920 : st.flavor === 'ice' ? 2400 : 480;
          setParam(roarN.filter.frequency, safeFreq(baseF + st.intensity * 1100), now, 0.08);
          setParam(roarN.gain.gain, 0.02 + st.intensity * 0.085, now, 0.08);
          setParam(tensionO.gain.gain, st.intensity * 0.04, now, 0.08);
        }

        const bgCol = st.flavor === 'spicy' ? '#180807' : st.flavor === 'ice' ? '#07111a' : '#0b0a14';
        C.clear(bgCol);

        const domeR = Math.min(w, h) * 0.22;
        const palCol = st.flavor === 'spicy' ? '255,92,42' : st.flavor === 'ice' ? '125,225,255' : '182,132,255';
        // Fierce swirling external stimulus surging right up to the outer edge of the dome
        sparks.forEach((s) => {
          s.r -= dt * s.sp * (0.25 + st.intensity * 1.15);
          s.ang += dt * (0.4 + st.intensity * 1.4);
          if (s.r * Math.min(w, h) * 0.62 < domeR + 8) {
            s.r = 0.72 + Math.random() * 0.45;
          }
          const rr = s.r * Math.min(w, h) * 0.62;
          const x = cx + Math.cos(s.ang) * rr, y = cy + Math.sin(s.ang) * rr;
          g.fillStyle = `rgba(${palCol},${0.25 + st.intensity * 0.65})`;
          g.beginPath(); g.arc(x, y, s.sz * (0.7 + st.intensity * 0.7), 0, TAU); g.fill();
        });

        // Glowing translucent SAFE-ZONE dome protecting the calm golden center!
        drawGlow(g, cx, cy, domeR * (1.2 + st.relief * 0.7), `rgba(255,226,162,${0.14 + st.relief * 0.42})`);
        const dg = g.createRadialGradient(cx, cy, 8, cx, cy, domeR);
        dg.addColorStop(0, 'rgba(255,244,218,0.16)');
        dg.addColorStop(0.82, 'rgba(20,24,34,0.58)');
        dg.addColorStop(1, `rgba(${palCol},${0.35 + st.intensity * 0.45})`);
        g.fillStyle = dg;
        g.beginPath(); g.arc(cx, cy, domeR, 0, TAU); g.fill();
        g.strokeStyle = `rgba(255,246,230,${0.45 + st.intensity * 0.45})`;
        g.lineWidth = 2.4;
        g.stroke();

        // Calm centered core inside dome
        g.fillStyle = '#fff5e0';
        g.beginPath(); g.arc(cx, cy, 10 + st.relief * 8, 0, TAU); g.fill();
        g.fillStyle = 'rgba(245,238,225,0.75)';
        g.font = '12px sans-serif'; g.textAlign = 'center';
        g.fillText(hold ? `安全受控刺激 ${Math.round(st.intensity * 100)}%` : '安全边界内 · 按住体验刺激', cx, cy + domeR + 24);
      });
    } else {
      // S407 Pleasurable Sadness: rain-streaked midnight window, warm city bokeh & bittersweet resolving nocturne
      const bokeh = Array.from({ length: 22 }, (_, i) => ({
        x: 0.1 + (i / 22) * 0.85, y: 0.18 + ((i * 37) % 62) / 100, r: 18 + (i % 5) * 14,
        hue: i % 3 === 0 ? 34 : i % 3 === 1 ? 208 : 24, a: 0.12 + (i % 4) * 0.05, ph: i,
      }));
      const tears = Array.from({ length: 28 }, () => ({
        x: Math.random(), y: Math.random(), r: 1.8 + Math.random() * 2.6, vy: 0.025 + Math.random() * 0.04, trail: 30 + Math.random() * 45,
      }));
      const halos = [];

      // Expressive melancholic yet warmly resolving nocturne (Am9 -> Fmaj7 -> Dm9 -> E7 -> Aadd9)
      const prog = [
        [57, 64, 67, 71, 72], // Am9
        [53, 60, 64, 69, 72], // Fmaj7
        [50, 57, 60, 64, 69], // Dm9
        [52, 59, 64, 68, 71], // E7
      ];
      let bar = 0;
      if (A.ok) {
        A.noise('pink', { gain: 0.036, filter: 'lowpass', freq: 680 });
        const playBar = () => {
          if (!A.ok) return;
          const ch = prog[bar++ % prog.length];
          A.chord(ch, { midi: true, type: 'sine', strum: 0.14, attack: 0.08, dur: 2.2, release: 2.6, gain: 0.13, dest: rev });
          // Sighing appoggiatura melody note
          const sigh = ch[ch.length - 1] + 2;
          A.tone(A.mtof(sigh), { when: 0.9, type: 'triangle', attack: 0.06, dur: 0.65, release: 1.1, gain: 0.075, dest: rev });
          A.tone(A.mtof(ch[ch.length - 1]), { when: 1.55, type: 'triangle', attack: 0.06, dur: 1.2, release: 1.8, gain: 0.075, dest: rev });
        };
        ctx.after(300, playBar);
        ctx.every(3400, playBar);
      }

      ctx.on('down', (p) => {
        tears.push({ x: p.nx, y: p.ny, r: 4.2, vy: 0.065, trail: 90, golden: true });
        halos.push({ x: p.x, y: p.y, r: 8, a: 0.95 });
        if (A.ok) A.tone(A.mtof(U.pick([69, 71, 72, 76, 79])), { type: 'sine', attack: 0.03, dur: 0.8, release: 1.8, gain: 0.12, pan: (p.nx - 0.5), dest: rev });
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070c19'); bg.addColorStop(0.55, '#0f182c'); bg.addColorStop(1, '#090d16');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Soft warm city-light bokeh blurring through rain-misted glass
        bokeh.forEach((b) => {
          const a = b.a * (0.78 + 0.22 * Math.sin(t * 0.9 + b.ph));
          drawGlow(g, b.x * w, b.y * h, b.r * 1.9, U.hsl(b.hue, 72, 62, a));
        });

        // Luminous slow raindrops / teardrops sliding down windowpane
        for (let i = tears.length - 1; i >= 0; i--) {
          const tr = tears[i];
          tr.y += dt * tr.vy;
          if (tr.y > 1.05) {
            if (tr.golden) { tears.splice(i, 1); continue; }
            tr.y = -0.04; tr.x = Math.random();
          }
          const x = tr.x * w, y = tr.y * h;
          const tg = g.createLinearGradient(x, y - tr.trail, x, y);
          tg.addColorStop(0, 'rgba(200,220,255,0)');
          tg.addColorStop(1, tr.golden ? 'rgba(255,224,158,0.68)' : 'rgba(185,215,248,0.34)');
          g.strokeStyle = tg; g.lineWidth = tr.r * 0.7;
          g.beginPath(); g.moveTo(x, y - tr.trail); g.lineTo(x, y); g.stroke();
          g.fillStyle = tr.golden ? 'rgba(255,235,185,0.9)' : 'rgba(210,230,255,0.62)';
          g.beginPath(); g.arc(x, y, tr.r, 0, TAU); g.fill();
        }
        for (let i = halos.length - 1; i >= 0; i--) {
          const hl = halos[i];
          hl.r += dt * 42; hl.a -= dt * 0.42;
          if (hl.a <= 0) { halos.splice(i, 1); continue; }
          g.strokeStyle = `rgba(255,220,158,${hl.a * 0.45})`;
          g.lineWidth = 1.5;
          g.beginPath(); g.arc(hl.x, hl.y, hl.r, 0, TAU); g.stroke();
        }
      });
    }
  });

  /* =======================================================================
   * 16. sp_eastern_aesthetics — S408 Mono no Aware / S409 Wabi-Sabi / S410 Yugen
   * ======================================================================= */
  scene('sp_eastern_aesthetics', (ctx) => {
    const mode = ctx.params.mode || 'aware';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(3.4, 2.7, 0.55) : null;

    if (mode === 'aware') {
      // S408 Mono no Aware (物哀): dusk cherry petals — catching one makes it glow briefly before dissolving!
      const petals = Array.from({ length: 48 }, () => ({
        x: Math.random(), y: Math.random() * 0.76, vx: 0.015 + Math.random() * 0.025, vy: 0.032 + Math.random() * 0.035,
        ang: Math.random() * TAU, spin: (Math.random() - 0.5) * 1.8, sz: 5 + Math.random() * 6,
        held: 0, fade: 1, ph: Math.random() * 6,
      }));
      const ripples = [];
      const dust = [];
      const miyako = [62, 63, 67, 69, 70, 74, 75, 79]; // Japanese dusk Miyako-bushi scale

      if (A.ok) {
        A.noise('pink', { gain: 0.022, filter: 'bandpass', freq: 520, q: 1.4 });
        ctx.every(2600, () => {
          if (!A.ok) return;
          A.pluck(A.mtof(U.pick(miyako)), { gain: 0.1, dur: 2.3, damp: 0.997, pan: U.rand(-0.5, 0.5), dest: rev });
        });
      }
      ctx.on('down', (p) => {
        // Gentle evening gust releases extra blossoms
        for (let i = 0; i < 6; i++) {
          petals.push({
            x: p.nx + U.rand(-0.12, 0.12), y: Math.min(0.65, p.ny + U.rand(-0.1, 0.05)),
            vx: 0.04 + Math.random() * 0.04, vy: 0.025 + Math.random() * 0.03,
            ang: Math.random() * TAU, spin: U.rand(-2, 2), sz: 6 + Math.random() * 5, held: 0, fade: 1, ph: Math.random() * 6,
          });
        }
        if (petals.length > 75) petals.splice(0, petals.length - 75);
        if (A.ok) A.pluck(A.mtof(U.pick(miyako)), { gain: 0.13, dur: 2.2, pan: (p.nx - 0.5), dest: rev });
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const waterY = h * 0.74;
        // Dusk lavender-amber twilight gradient
        const sky = g.createLinearGradient(0, 0, 0, waterY);
        sky.addColorStop(0, '#141122');
        sky.addColorStop(0.58, '#38263d');
        sky.addColorStop(1, '#825558');
        g.fillStyle = sky; g.fillRect(0, 0, w, waterY);
        const pond = g.createLinearGradient(0, waterY, 0, h);
        pond.addColorStop(0, '#2a1d2a'); pond.addColorStop(1, '#0b0910');
        g.fillStyle = pond; g.fillRect(0, waterY, w, h - waterY);

        // Soft setting twilight glow
        drawGlow(g, w * 0.64, waterY - 12, Math.min(w, h) * 0.36, 'rgba(255,192,162,0.26)');

        // Subtle cherry branch silhouette upper-right
        g.strokeStyle = 'rgba(20,12,18,0.82)'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(w, h * 0.14); g.quadraticCurveTo(w * 0.82, h * 0.22, w * 0.68, h * 0.18); g.stroke();

        // Water ripples from fallen petals
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += dt * 36; rp.a -= dt * 0.55;
          if (rp.a <= 0) { ripples.splice(i, 1); continue; }
          g.strokeStyle = `rgba(255,212,216,${rp.a * 0.4})`;
          g.lineWidth = 1.2;
          g.beginPath(); g.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, TAU); g.stroke();
        }

        // Drifting petals — hovering cradles them briefly, glowing before inevitably dissolving!
        const mx = ctx.pointer.x, my = ctx.pointer.y;
        petals.forEach((pt) => {
          const px = pt.x * w, py = pt.y * h;
          const near = ctx.pointer.moved && Math.hypot(px - mx, py - my) < 42;
          if (near && pt.held < 0.01) {
            pt.held = 0.02;
            if (A.ok) A.tone(A.mtof(U.pick(miyako)), { type: 'sine', dur: 0.4, release: 1.4, gain: 0.075, dest: rev });
          }
          if (pt.held > 0) {
            // Cradled briefly in hand, glowing warmly, then dissolving into stardust
            pt.held += dt;
            pt.x = U.lerp(pt.x, ctx.pointer.nx, dt * 4);
            pt.y = U.lerp(pt.y, ctx.pointer.ny, dt * 4);
            pt.fade = U.clamp(1 - Math.max(0, pt.held - 0.6) / 1.1, 0, 1);
            if (pt.fade <= 0.02) {
              for (let k = 0; k < 6; k++) {
                dust.push({ x: pt.x * w, y: pt.y * h, vx: U.rand(-26, 26), vy: U.rand(-35, -8), a: 0.9 });
              }
              pt.x = Math.random(); pt.y = -0.05; pt.held = 0; pt.fade = 1;
            }
          } else {
            pt.x = (pt.x + (pt.vx + Math.sin(t * 1.1 + pt.ph) * 0.018) * dt + 1) % 1;
            pt.y += pt.vy * dt;
            pt.ang += pt.spin * dt;
            if (pt.y * h >= waterY) {
              ripples.push({ x: pt.x * w, y: waterY + Math.random() * 18, r: 3, a: 0.7 });
              pt.y = -0.04; pt.x = Math.random();
            }
          }

          const x = pt.x * w, y = pt.y * h;
          if (pt.held > 0) drawGlow(g, x, y, 26, `rgba(255,218,195,${pt.fade * 0.55})`);
          g.save();
          g.translate(x, y); g.rotate(pt.ang);
          g.fillStyle = `rgba(255,${pt.held > 0 ? 228 : 206},${pt.held > 0 ? 205 : 216},${0.78 * pt.fade})`;
          g.beginPath();
          g.ellipse(0, 0, pt.sz, pt.sz * 0.52, 0, 0, TAU);
          g.fill();
          g.restore();
        });

        // Dissolving golden stardust
        for (let i = dust.length - 1; i >= 0; i--) {
          const d = dust[i];
          d.x += d.vx * dt; d.y += d.vy * dt; d.a -= dt * 0.9;
          if (d.a <= 0) { dust.splice(i, 1); continue; }
          g.fillStyle = `rgba(255,232,188,${d.a})`;
          g.beginPath(); g.arc(d.x, d.y, 1.8, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'wabisabi') {
      // S409 Wabi-Sabi (侘寂): Dark asymmetric Raku ceramic bowl — mend hairline cracks with warm shimmering Kintsugi gold!
      const cracks = [];
      let mendedCount = 0, totalSegs = 0, seedN = 11;
      function buildCracks() {
        cracks.length = 0;
        const r = U.seeded(seedN++);
        // 4 organic branching fracture lines radiating across the bowl surface (normalized -1..1)
        const roots = [[-0.65, -0.35], [0.55, -0.45], [-0.2, 0.62], [0.7, 0.25]];
        totalSegs = 0; mendedCount = 0;
        roots.forEach(([rx, ry]) => {
          let x = rx, y = ry;
          const pts = [{ x, y, gold: 0 }];
          for (let i = 0; i < 14; i++) {
            const ang = Math.atan2(-y * 0.8 + (r() - 0.5) * 0.9, -x * 0.8 + (r() - 0.5) * 0.9);
            x = U.clamp(x + Math.cos(ang) * 0.11, -0.82, 0.82);
            y = U.clamp(y + Math.sin(ang) * 0.11, -0.82, 0.82);
            pts.push({ x, y, gold: 0 });
            totalSegs++;
          }
          cracks.push(pts);
        });
      }
      buildCracks();

      const dom = spBar(ctx, `<button class="sp_pill" data-r="1">重塑新器与裂纹</button>`);
      dom.querySelector('.sp_pill').addEventListener('click', () => {
        buildCracks();
        if (A.ok) A.click({ freq: 1400, q: 3, dur: 0.035, gain: 0.16 });
      });

      const gate = makeThrottle(85);
      const glints = [];
      function mendAt(px, py) {
        const { cx, cy } = safeCenter(C.w, C.h);
        const R = Math.min(C.w, C.h) * 0.31;
        let hit = false;
        cracks.forEach((line) => {
          line.forEach((pt) => {
            if (pt.gold >= 1) return;
            const sx = cx + pt.x * R, sy = cy + pt.y * R;
            if (Math.hypot(sx - px, sy - py) < 44) {
              pt.gold = 1;
              mendedCount++;
              hit = true;
              glints.push({ x: sx, y: sy, a: 1 });
            }
          });
        });
        if (hit && gate() && A.ok) {
          const n = U.pick([62, 64, 67, 69, 74, 76]);
          A.tone(A.mtof(n), { type: 'sine', attack: 0.02, dur: 0.65, release: 1.4, gain: 0.09, dest: rev });
          A.click({ freq: 920, q: 1.5, dur: 0.03, gain: 0.06, noise: 'pink' });
          if (mendedCount >= totalSegs - 2) ctx.caption('以金继修补裂痕：不完满本身即是美', 2600);
        }
      }
      ctx.on('down', (p) => mendAt(p.x, p.y));
      ctx.on('move', (p) => mendAt(p.x, p.y));

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        const R = Math.min(w, h) * 0.31;
        C.clear('#100e0d');
        drawGlow(g, cx - R * 0.35, cy - R * 0.35, R * 1.9, 'rgba(240,214,174,0.12)');

        // Hand-thrown subtly asymmetric dark Raku ceramic bowl (top-down serene gallery view)
        g.save();
        g.translate(cx, cy);
        g.beginPath();
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * TAU;
          const irreg = 1 + 0.028 * Math.sin(a * 3 + 0.7) + 0.018 * Math.cos(a * 5 - 1.2);
          const x = Math.cos(a) * R * irreg, y = Math.sin(a) * R * irreg;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath();
        const bg = g.createRadialGradient(-R * 0.25, -R * 0.25, 10, 0, 0, R * 1.1);
        bg.addColorStop(0, '#3a3531');
        bg.addColorStop(0.6, '#23201e');
        bg.addColorStop(1, '#141211');
        g.fillStyle = bg; g.fill();
        g.strokeStyle = 'rgba(215,195,165,0.22)'; g.lineWidth = 4; g.stroke();

        // Subtle mineral kiln speckles
        g.fillStyle = 'rgba(215,198,175,0.08)';
        for (let i = 0; i < 65; i++) {
          const a = i * 2.399, rr = Math.sqrt(i / 65) * R * 0.92;
          g.beginPath(); g.arc(Math.cos(a) * rr, Math.sin(a) * rr, 1.4, 0, TAU); g.fill();
        }
        g.restore();

        // Cracks: dark raw fissure -> warm shimmering Kintsugi gold seam!
        cracks.forEach((line) => {
          for (let i = 1; i < line.length; i++) {
            const a = line[i - 1], b = line[i];
            const ax = cx + a.x * R, ay = cy + a.y * R;
            const bx = cx + b.x * R, by = cy + b.y * R;
            const gold = Math.max(a.gold, b.gold);
            if (gold > 0.1) {
              const shimmer = 0.78 + 0.22 * Math.sin(t * 2.5 + i * 0.7);
              g.strokeStyle = `rgba(255,212,112,${shimmer})`;
              g.lineWidth = 3.6;
              g.lineCap = 'round';
              g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
              g.strokeStyle = `rgba(255,244,195,${shimmer * 0.65})`;
              g.lineWidth = 1.2;
              g.stroke();
            } else {
              g.strokeStyle = 'rgba(8,7,7,0.88)';
              g.lineWidth = 2.4;
              g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
              g.strokeStyle = 'rgba(180,165,145,0.18)';
              g.lineWidth = 0.8;
              g.beginPath(); g.moveTo(ax + 1, ay + 1); g.lineTo(bx + 1, by + 1); g.stroke();
            }
          }
        });

        for (let i = glints.length - 1; i >= 0; i--) {
          const gl = glints[i];
          gl.a -= dt * 1.4;
          if (gl.a <= 0) { glints.splice(i, 1); continue; }
          drawGlow(g, gl.x, gl.y, 20, `rgba(255,226,138,${gl.a * 0.6})`);
        }
      });
    } else {
      // S410 Yugen (幽玄): half-veiled silver moon behind endlessly drifting mountain ink-mist & breathy shakuhachi tones
      const veils = Array.from({ length: 16 }, (_, i) => ({
        x: (i / 16) * 1.2 - 0.1, y: 0.16 + (i % 5) * 0.12,
        w: 0.24 + (i % 4) * 0.08, h: 0.08 + (i % 3) * 0.04, sp: 0.008 + (i % 4) * 0.004, part: 0,
      }));
      let gooseX = 0.2;
      if (A.ok) {
        A.noise('brown', { gain: 0.025, filter: 'lowpass', freq: 280 });
        // Sparse breathy shakuhachi flute phrase
        const playFlute = () => {
          if (!A.ok) return;
          const f = A.mtof(U.pick([62, 65, 67, 69, 72, 74]));
          A.tone(f, { type: 'sine', attack: 0.45, dur: 1.8, release: 2.2, gain: 0.07, dest: rev });
          A.click({ filter: 'bandpass', freq: f * 2, q: 4, dur: 0.9, gain: 0.025, noise: 'pink', dest: rev });
        };
        ctx.after(700, playFlute);
        ctx.every(5200, playFlute);
      }
      ctx.on('down', () => {
        if (A.ok) {
          const f = A.mtof(U.pick([62, 67, 69, 74]));
          A.tone(f, { type: 'sine', attack: 0.35, dur: 1.4, release: 2.0, gain: 0.08, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#07090d');
        bg.addColorStop(0.5, '#121821');
        bg.addColorStop(1, '#090c11');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Pale silver moon high in mist
        const moonX = w * 0.62, moonY = h * 0.28;
        drawGlow(g, moonX, moonY, Math.min(w, h) * 0.36, 'rgba(218,228,242,0.18)');
        g.fillStyle = 'rgba(236,242,248,0.82)';
        g.beginPath(); g.arc(moonX, moonY, 34, 0, TAU); g.fill();

        // Distant ink-wash mountain peaks & solitary wild goose gliding across moon
        gooseX = (gooseX + dt * 0.018) % 1.2;
        const gx = (gooseX - 0.1) * w, gy = h * 0.29 + Math.sin(t * 0.8) * 12;
        g.strokeStyle = 'rgba(18,24,32,0.65)'; g.lineWidth = 1.6;
        const flap = Math.sin(t * 3.2) * 4;
        g.beginPath(); g.moveTo(gx - 12, gy - flap); g.quadraticCurveTo(gx - 4, gy - 4, gx, gy); g.quadraticCurveTo(gx + 4, gy - 4, gx + 12, gy - flap); g.stroke();

        drawMountain(g, w, h, h * 0.62, h * 0.22, 0.0024, 1.9, 'rgba(18,24,32,0.72)', t * 3);
        drawMountain(g, w, h, h * 0.74, h * 0.16, 0.0036, 4.7, 'rgba(10,14,20,0.88)', t * 5);

        // Layered silken ink-mist veils: parting subtly near pointer, always folding softly back!
        const mx = ctx.pointer.nx, my = ctx.pointer.ny;
        veils.forEach((v, i) => {
          v.x = (v.x + dt * v.sp) % 1.3;
          const vx = (v.x - 0.15) * w;
          const vy = v.y * h + Math.sin(t * 0.4 + i) * 16;
          const d = Math.hypot((vx / w) - mx, (vy / h) - my);
          v.part = U.lerp(v.part, d < 0.22 ? (1 - d / 0.22) * 0.65 : 0, dt * 1.8);
          const alpha = (0.28 - v.part * 0.2) * (0.85 + 0.15 * Math.sin(t * 0.6 + i));
          const mg = g.createRadialGradient(vx, vy, 10, vx, vy, v.w * w);
          mg.addColorStop(0, `rgba(26,33,44,${Math.max(0.04, alpha)})`);
          mg.addColorStop(0.55, `rgba(175,188,204,${Math.max(0.02, alpha * 0.42)})`);
          mg.addColorStop(1, 'rgba(15,20,28,0)');
          g.fillStyle = mg;
          g.beginPath(); g.ellipse(vx, vy + v.part * 32, v.w * w, v.h * h, 0, 0, TAU); g.fill();
        });
      });
    }
  });

  /* =======================================================================
   * 17. sp_warmth_cute — S411 Hygge / S412 Cuteness / S413 Baby Schema / S414 Benign Violation
   * ======================================================================= */
  scene('sp_warmth_cute', (ctx) => {
    const mode = ctx.params.mode || 'hygge';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.A;
    const rev = A.ok ? A.reverb(2.4, 2.3, 0.45) : null;

    if (mode === 'hygge') {
      // S411 Hygge: warm candlelit Nordic cabin, steaming cocoa & hearth crackle while soft snow falls outside!
      const st = { warmth: 1, embers: [] };
      const flakes = Array.from({ length: 65 }, () => ({
        x: Math.random(), y: Math.random(), r: 1.2 + Math.random() * 2.4, sp: 0.04 + Math.random() * 0.05, ph: Math.random() * 6,
      }));
      const candles = [{ dx: -68, h: 52 }, { dx: -32, h: 74 }, { dx: 2, h: 44 }];
      const chords = [[53, 57, 60, 65], [50, 57, 62, 65], [55, 58, 62, 67], [48, 55, 60, 64]];
      let ci = 0;

      if (A.ok) {
        A.noise('brown', { gain: 0.036, filter: 'lowpass', freq: 340 });
        // Cozy fireplace crackles
        ctx.every(240, () => {
          if (!A.ok || Math.random() > 0.45) return;
          A.click({ freq: U.rand(900, 2600), q: 1.8, dur: 0.015, gain: U.rand(0.03, 0.09), noise: 'brown', pan: U.rand(-0.3, 0.3) });
        });
        ctx.every(3200, () => {
          if (!A.ok) return;
          A.chord(chords[ci++ % chords.length], { midi: true, type: 'sine', strum: 0.12, dur: 1.8, release: 2.2, gain: 0.09, dest: rev });
        });
      }

      ctx.on('down', (p) => {
        st.warmth = 1.45;
        for (let i = 0; i < 12; i++) {
          st.embers.push({ x: p.x + U.rand(-30, 30), y: p.y, vx: U.rand(-24, 24), vy: U.rand(-90, -40), a: 1 });
        }
        if (A.ok) {
          A.click({ freq: 1400, dur: 0.035, gain: 0.14, noise: 'brown' });
          A.chord([53, 60, 65, 69], { midi: true, strum: 0.05, dur: 1.2, release: 1.8, gain: 0.12, dest: rev });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        st.warmth = U.lerp(st.warmth, 1 + Math.sin(t * 3.1) * 0.05, Math.min(1, dt * 2.5));

        // Cozy dark warm timber cabin interior
        const bg = g.createRadialGradient(cx - 20, cy + 20, 20, cx, cy, Math.max(w, h) * 0.72);
        bg.addColorStop(0, '#3a2213'); bg.addColorStop(0.55, '#1d120c'); bg.addColorStop(1, '#0b0806');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Frosted Nordic cabin window on upper-right looking out onto gentle silent cobalt snowfall
        const wx = Math.min(w - 220, cx + 80), wy = Math.max(92, cy - 165), ww = 186, wh = 210;
        g.save();
        rrect(g, wx, wy, ww, wh, 10);
        g.save(); g.clip();
        const winG = g.createLinearGradient(0, wy, 0, wy + wh);
        winG.addColorStop(0, '#0c1830'); winG.addColorStop(1, '#1d3152');
        g.fillStyle = winG; g.fillRect(wx, wy, ww, wh);
        flakes.forEach((f) => {
          f.y = (f.y + dt * f.sp) % 1;
          const fx = wx + ((f.x + Math.sin(t * 0.9 + f.ph) * 0.04 + 1) % 1) * ww;
          const fy = wy + f.y * wh;
          g.fillStyle = 'rgba(235,244,255,0.75)';
          g.beginPath(); g.arc(fx, fy, f.r, 0, TAU); g.fill();
        });
        g.restore();
        // Window mullions
        g.strokeStyle = '#2d1c13'; g.lineWidth = 7;
        rrect(g, wx, wy, ww, wh, 10); g.stroke();
        g.beginPath(); g.moveTo(wx + ww * 0.5, wy); g.lineTo(wx + ww * 0.5, wy + wh); g.moveTo(wx, wy + wh * 0.5); g.lineTo(wx + ww, wy + wh * 0.5); g.stroke();
        g.restore();

        // Warm tabletop ledge
        const tableY = cy + 92;
        g.fillStyle = '#22150e';
        g.fillRect(cx - 190, tableY, 380, 14);

        // Beeswax candle cluster with warm flickering glow
        candles.forEach((cd, i) => {
          const x = cx + cd.dx, y = tableY;
          const flick = Math.sin(t * 8 + i * 2.1) * 2.2;
          drawGlow(g, x, y - cd.h - 14, 130 * st.warmth, `rgba(255,176,78,${0.26 * st.warmth})`);
          g.fillStyle = '#ede0c8';
          rrect(g, x - 11, y - cd.h, 22, cd.h, 4); g.fill();
          // Flame
          g.fillStyle = '#ffcf6e';
          g.beginPath(); g.ellipse(x + flick * 0.4, y - cd.h - 12, 5.5, 11, flick * 0.04, 0, TAU); g.fill();
          g.fillStyle = '#fff8dc';
          g.beginPath(); g.ellipse(x + flick * 0.3, y - cd.h - 9, 2.6, 5.5, 0, 0, TAU); g.fill();
        });

        // Cozy steaming mug of hot cocoa
        const mx = cx + 62, my = tableY - 46;
        g.fillStyle = '#9c513c';
        rrect(g, mx - 24, my, 48, 46, 8); g.fill();
        g.strokeStyle = '#9c513c'; g.lineWidth = 6;
        g.beginPath(); g.arc(mx + 24, my + 23, 12, -1.4, 1.4); g.stroke();
        // Knit sweater band on mug
        g.strokeStyle = 'rgba(255,232,202,0.45)'; g.lineWidth = 1.6;
        for (let k = -16; k <= 16; k += 8) {
          g.beginPath(); g.moveTo(mx + k, my + 12); g.lineTo(mx + k + 4, my + 22); g.lineTo(mx + k, my + 32); g.stroke();
        }
        // Soft rising cocoa steam
        for (let s = 0; s < 3; s++) {
          g.strokeStyle = 'rgba(255,238,215,0.28)'; g.lineWidth = 2;
          g.beginPath();
          for (let y = 0; y < 74; y += 8) {
            const k = y / 74;
            const sx = mx - 10 + s * 10 + Math.sin(t * 1.8 + s * 1.6 + k * 4.5) * (6 + k * 14);
            if (y === 0) g.moveTo(sx, my - 6); else g.lineTo(sx, my - 6 - y);
          }
          g.stroke();
        }
        // Rising warm hearth embers
        for (let i = st.embers.length - 1; i >= 0; i--) {
          const e = st.embers[i];
          e.x += e.vx * dt; e.y += e.vy * dt; e.a -= dt * 0.85;
          if (e.a <= 0) { st.embers.splice(i, 1); continue; }
          g.fillStyle = `rgba(255,198,96,${e.a})`;
          g.beginPath(); g.arc(e.x, e.y, 2.4 * e.a, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'cuteness') {
      // S412 Cuteness: squishy adorable luminous mochi spirit with pupil tracking, blush, petting purr & giggling hops!
      const st = { sq: 0, sqV: 0, hopY: 0, hopV: 0, happy: 0, blush: 0.45, blink: 0 };
      const hearts = [];
      const gate = makeThrottle(220);

      function giggle(big = true) {
        st.sqV = big ? -9.5 : -4.5;
        if (big) st.hopV = -280;
        st.happy = 1;
        st.blush = 1;
        for (let i = 0; i < (big ? 5 : 2); i++) {
          hearts.push({ x: U.rand(-45, 45), y: -55, vy: -50 - Math.random() * 35, a: 1, sz: 7 + Math.random() * 5 });
        }
        if (A.ok) {
          const f0 = U.rand(680, 920);
          A.tone(f0, { glide: f0 * 1.45, glideTime: 0.08, type: 'sine', dur: 0.1, release: 0.16, gain: 0.16 });
          if (big) A.tone(f0 * 1.32, { when: 0.09, glide: f0 * 1.75, glideTime: 0.08, type: 'sine', dur: 0.1, release: 0.2, gain: 0.14 });
        }
      }
      ctx.on('down', () => giggle(true));
      ctx.on('move', (p) => {
        const { cx, cy } = safeCenter(C.w, C.h);
        if (Math.hypot(p.x - cx, p.y - cy) < 95 && Math.hypot(p.vx, p.vy) > 4) {
          st.happy = Math.min(1, st.happy + 0.12);
          st.blush = Math.min(1, st.blush + 0.12);
          if (gate()) giggle(false);
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        // Squishy elastic spring physics
        st.sqV += (-st.sq * 95 - st.sqV * 7.5) * dt;
        st.sq += st.sqV * dt;
        st.hopV += 920 * dt;
        st.hopY += st.hopV * dt;
        if (st.hopY > 0) {
          if (st.hopV > 120) st.sqV += 6.5;
          st.hopY = 0; st.hopV = 0;
        }
        st.happy *= Math.exp(-dt * 1.1);
        st.blush = U.lerp(st.blush, 0.42, dt * 1.2);
        st.blink = (t % 3.6) > 3.45 ? 1 : 0;

        C.clear('#120e16');
        drawGlow(g, cx, cy, Math.min(w, h) * 0.42, 'rgba(255,195,222,0.22)');

        const sx = 1 - st.sq * 0.18 + Math.sin(t * 2.8) * 0.02;
        const sy = 1 + st.sq * 0.18 - Math.sin(t * 2.8) * 0.02;
        const bodyY = cy + 16 + st.hopY;
        const R = Math.min(w, h) * 0.15;

        // Soft floor shadow
        g.fillStyle = 'rgba(0,0,0,0.34)';
        g.beginPath(); g.ellipse(cx, cy + R * 0.98 + 16, R * 0.8 * (1 + st.hopY * 0.002), 14, 0, 0, TAU); g.fill();

        g.save();
        g.translate(cx, bodyY);
        g.scale(sx, sy);

        // Bouncy floppy round ears
        const earWig = Math.sin(t * 4.2) * 0.08 + st.happy * 0.15;
        [-1, 1].forEach((side) => {
          g.save();
          g.translate(side * R * 0.56, -R * 0.72);
          g.rotate(side * (0.28 + earWig));
          g.fillStyle = '#fff3f6';
          g.beginPath(); g.ellipse(0, 0, R * 0.25, R * 0.36, 0, 0, TAU); g.fill();
          g.fillStyle = '#ffb8cb';
          g.beginPath(); g.ellipse(0, 2, R * 0.13, R * 0.22, 0, 0, TAU); g.fill();
          g.restore();
        });

        // Plump velvety mochi body
        const mg = g.createRadialGradient(-R * 0.24, -R * 0.3, 8, 0, 0, R * 1.15);
        mg.addColorStop(0, '#fffafc'); mg.addColorStop(0.7, '#ffeef3'); mg.addColorStop(1, '#f0d3de');
        g.fillStyle = mg;
        g.beginPath(); g.ellipse(0, 0, R * 1.06, R * 0.94, 0, 0, TAU); g.fill();

        // Tiny stubby waving paws
        const wave = Math.sin(t * 5) * 6 * (0.3 + st.happy);
        g.fillStyle = '#ffe5ee';
        g.beginPath(); g.ellipse(-R * 0.85, R * 0.18 + wave, R * 0.2, R * 0.14, -0.3, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(R * 0.85, R * 0.18 - wave, R * 0.2, R * 0.14, 0.3, 0, TAU); g.fill();

        // Rosy blush cheeks
        [-1, 1].forEach((side) => {
          drawGlow(g, side * R * 0.52, R * 0.16, R * 0.26, `rgba(255,132,165,${st.blush * 0.65})`);
        });

        // Oversized sparkling tracking eyes (turn into happy ^_^ arcs when petted!)
        const lookX = U.clamp((ctx.pointer.x - cx) / 260, -1, 1) * R * 0.08;
        const lookY = U.clamp((ctx.pointer.y - bodyY) / 260, -1, 1) * R * 0.08;
        [-1, 1].forEach((side) => {
          const ex = side * R * 0.34, ey = R * 0.02;
          if (st.happy > 0.52 || st.blink) {
            g.strokeStyle = '#32232c'; g.lineWidth = 4; g.lineCap = 'round';
            g.beginPath(); g.arc(ex, ey + 4, R * 0.15, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
          } else {
            g.fillStyle = '#251a22';
            g.beginPath(); g.arc(ex + lookX, ey + lookY, R * 0.19, 0, TAU); g.fill();
            // Big sparkly catchlights
            g.fillStyle = '#fff';
            g.beginPath(); g.arc(ex + lookX - R * 0.06, ey + lookY - R * 0.06, R * 0.068, 0, TAU); g.fill();
            g.beginPath(); g.arc(ex + lookX + R * 0.06, ey + lookY + R * 0.06, R * 0.032, 0, TAU); g.fill();
          }
        });

        // Tiny sweet 'w' mouth
        g.strokeStyle = '#4c323e'; g.lineWidth = 2.6; g.lineCap = 'round';
        g.beginPath();
        g.arc(-R * 0.065, R * 0.18, R * 0.065, 0.15, Math.PI - 0.15);
        g.arc(R * 0.065, R * 0.18, R * 0.065, 0.15, Math.PI - 0.15);
        g.stroke();
        g.restore();

        // Floating little hearts on giggle/pet
        for (let i = hearts.length - 1; i >= 0; i--) {
          const hr = hearts[i];
          hr.y += hr.vy * dt; hr.a -= dt * 0.9;
          if (hr.a <= 0) { hearts.splice(i, 1); continue; }
          g.fillStyle = `rgba(255,148,184,${hr.a})`;
          g.font = `${Math.round(hr.sz * 2)}px sans-serif`; g.textAlign = 'center';
          g.fillText('♥', cx + hr.x, bodyY + hr.y);
        }
      });
    } else if (mode === 'babyschema') {
      // S413 Baby Schema (Kindchenschema): Interactive Konrad Lorenz head/eye/cheek ratio morpher!
      const st = { k: 0.84, blink: 0, chirp: 0 };
      const dom = spBar(ctx, `
        <span class="sp_tag">成年比例</span>
        <label class="sp_slider_wrap"><input class="sp_slider" type="range" min="0" max="100" value="84" /><span class="sp_bv">婴儿图式 84%</span></label>
        <span class="sp_tag">幼态图式</span>
      `);
      const slider = dom.querySelector('.sp_slider');
      const bv = dom.querySelector('.sp_bv');
      function setK(v) {
        st.k = U.clamp(v, 0, 1);
        slider.value = Math.round(st.k * 100);
        bv.textContent = `婴儿图式 ${Math.round(st.k * 100)}%`;
      }
      slider.addEventListener('input', () => setK(slider.value / 100));

      ctx.on('down', () => {
        st.chirp = 1; st.blink = 0.25;
        if (A.ok) {
          // Voice pitch & softness scale live with baby schema ratio!
          const f0 = U.lerp(185, 860, st.k);
          A.tone(safeFreq(f0), { glide: safeFreq(f0 * (1 + st.k * 0.38)), glideTime: 0.1, type: st.k > 0.5 ? 'sine' : 'triangle', dur: 0.16, release: 0.22, gain: 0.16 });
        }
      });
      ctx.on('move', (p) => { if (p.down) setK(p.nx); });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        st.chirp *= Math.exp(-dt * 4);
        st.blink = Math.max(0, st.blink - dt);
        const k = st.k; // 0 = sharp adult proportions, 1 = high baby schema

        C.clear('#0e0d14');
        drawGlow(g, cx, cy, Math.min(w, h) * 0.4, `rgba(255,${Math.round(U.lerp(205, 195, k))},${Math.round(U.lerp(185, 220, k))},${0.1 + k * 0.14})`);

        const sc = Math.min(w, h) * 0.22;
        const headW = sc * U.lerp(0.68, 1.02, k);
        const headH = sc * U.lerp(0.92, 0.96, k);
        const bodyW = sc * U.lerp(0.98, 0.52, k);
        const bodyH = sc * U.lerp(0.88, 0.48, k);
        const headY = cy - sc * U.lerp(0.18, 0.08, k) - st.chirp * 10;

        // Torso / shoulders (broad in adult -> tiny & round in baby schema)
        g.fillStyle = '#2c2938';
        g.beginPath();
        g.ellipse(cx, headY + headH * 0.85 + bodyH * 0.35, bodyW * 0.65, bodyH * 0.65, 0, Math.PI, TAU);
        g.fill();

        // Cranium & face silhouette (angular jaw -> plump round cheeks + large domed forehead)
        g.save();
        g.translate(cx, headY);
        const fg = g.createRadialGradient(-headW * 0.2, -headH * 0.25, 10, 0, 0, headW * 1.2);
        fg.addColorStop(0, '#fff4eb'); fg.addColorStop(1, '#e6ccbf');
        g.fillStyle = fg;
        g.beginPath();
        // Top forehead dome
        g.moveTo(-headW * 0.82, 0);
        g.bezierCurveTo(-headW * 0.88, -headH * U.lerp(0.82, 1.12, k), headW * 0.88, -headH * U.lerp(0.82, 1.12, k), headW * 0.82, 0);
        // Cheeks & chin (narrow chiseled adult jaw -> plump wide baby cheeks)
        const cheekBulge = headW * U.lerp(0.62, 0.96, k);
        const chinY = headH * U.lerp(0.92, 0.72, k);
        g.bezierCurveTo(cheekBulge, headH * 0.58, headW * U.lerp(0.28, 0.52, k), chinY, 0, chinY);
        g.bezierCurveTo(-headW * U.lerp(0.28, 0.52, k), chinY, -cheekBulge, headH * 0.58, -headW * 0.82, 0);
        g.closePath(); g.fill();

        // Rosy cheeks intensify with baby schema
        if (k > 0.2) {
          [-1, 1].forEach((side) => drawGlow(g, side * headW * 0.46, headH * 0.34, headW * 0.24, `rgba(255,135,165,${k * 0.48})`));
        }

        // Eyes: high & smaller in adult -> large, low-set below midline, big iris catchlights in baby schema!
        const eyeY = headH * U.lerp(-0.14, 0.16, k);
        const eyeSep = headW * U.lerp(0.32, 0.38, k);
        const eyeR = headW * U.lerp(0.11, 0.21, k);
        [-1, 1].forEach((side) => {
          const ex = side * eyeSep;
          if (st.blink > 0.05) {
            g.strokeStyle = '#2c2228'; g.lineWidth = 3;
            g.beginPath(); g.moveTo(ex - eyeR, eyeY); g.lineTo(ex + eyeR, eyeY); g.stroke();
          } else {
            g.fillStyle = '#251e26';
            g.beginPath(); g.ellipse(ex, eyeY, eyeR, eyeR * U.lerp(0.65, 1.04, k), 0, 0, TAU); g.fill();
            // Sparkling iris highlight
            g.fillStyle = '#fff';
            g.beginPath(); g.arc(ex - eyeR * 0.3, eyeY - eyeR * 0.28, eyeR * (0.2 + k * 0.2), 0, TAU); g.fill();
          }
          // Eyebrows (stronger angular in adult, faint high soft in baby)
          g.strokeStyle = `rgba(60,46,52,${U.lerp(0.72, 0.24, k)})`;
          g.lineWidth = U.lerp(3.2, 1.6, k);
          g.beginPath();
          g.moveTo(ex - eyeR * 0.9, eyeY - eyeR * 1.35);
          g.quadraticCurveTo(ex, eyeY - eyeR * U.lerp(1.65, 1.85, k), ex + eyeR * 0.9, eyeY - eyeR * 1.25);
          g.stroke();
        });

        // Nose & mouth (longer lower face in adult -> tiny button nose & small smile in baby)
        const noseY = headH * U.lerp(0.24, 0.32, k);
        g.strokeStyle = 'rgba(120,85,80,0.55)'; g.lineWidth = 2;
        g.beginPath();
        if (k < 0.45) { g.moveTo(0, eyeY + 8); g.lineTo(0, noseY); g.lineTo(6, noseY + 3); }
        else { g.arc(0, noseY, 3.2, 0, Math.PI); }
        g.stroke();
        g.beginPath();
        const mouthW = headW * U.lerp(0.26, 0.14, k);
        g.arc(0, headH * U.lerp(0.46, 0.44, k), mouthW, 0.2, Math.PI - 0.2);
        g.stroke();

        // Clean analytical proportion callout lines on right side
        if (w > 640) {
          g.strokeStyle = 'rgba(240,220,192,0.34)'; g.lineWidth = 1;
          g.setLineDash([4, 4]);
          g.beginPath();
          g.moveTo(headW * 0.92, -headH * 0.55); g.lineTo(headW * 1.32, -headH * 0.55);
          g.moveTo(headW * 0.92, eyeY); g.lineTo(headW * 1.32, eyeY);
          g.moveTo(headW * 0.92, headH * 0.44); g.lineTo(headW * 1.32, headH * 0.44);
          g.stroke(); g.setLineDash([]);
          g.fillStyle = 'rgba(240,225,205,0.72)'; g.font = '11.5px sans-serif'; g.textAlign = 'left';
          g.fillText(k > 0.5 ? '饱满大额头' : '常规颅比例', headW * 1.36, -headH * 0.52);
          g.fillText(k > 0.5 ? '低位大眼' : '高位标准眼', headW * 1.36, eyeY + 4);
          g.fillText(k > 0.5 ? '圆润脸颊' : '修长下颌', headW * 1.36, headH * 0.48);
        }
        g.restore();
      });
    } else {
      // S414 Benign Violation: deadpan solemn museum gallery masterpiece suddenly commits harmless hilarious absurdity!
      const gags = [
        '庄严雕像突然戴上墨镜吹起泡泡糖！',
        '严肃古典钟摆打了个喷嚏，掉出小黄鸭！',
        '静物苹果偷偷长出小细腿踮脚溜走！',
        '画框背后突然探出一只好奇小黑猫！',
      ];
      const st = { gag: -1, gagT: 0, tickSide: 1 };
      const dom = spBar(ctx, `
        <button class="sp_pill sp_on" data-a="norm">严守常规（严肃）</button>
        <button class="sp_pill" data-a="viol">打破常规！（良性违反）</button>
      `);
      const pills = dom.querySelectorAll('.sp_pill');
      function commitViolation() {
        st.gag = (st.gag + 1) % gags.length;
        st.gagT = 0;
        pills[0].classList.remove('sp_on'); pills[1].classList.add('sp_on');
        ctx.caption(gags[st.gag], 2600);
        if (A.ok) {
          // Cheeky slide-whistle boing + pop!
          A.tone(260, { glide: 980, glideTime: 0.16, type: 'sine', dur: 0.18, release: 0.14, gain: 0.22 });
          A.tone(920, { when: 0.19, glide: 380, glideTime: 0.14, type: 'triangle', dur: 0.16, release: 0.12, gain: 0.18 });
          A.click({ when: 0.36, freq: 1400, q: 2, dur: 0.03, gain: 0.25 });
        }
      }
      pills[0].addEventListener('click', () => {
        st.gag = -1;
        pills[0].classList.add('sp_on'); pills[1].classList.remove('sp_on');
        ctx.caption('恢复庄重肃穆：一切合乎常规（不好笑）', 1800);
      });
      pills[1].addEventListener('click', commitViolation);

      // Solemn baroque pendulum tick when normal
      ctx.every(900, () => {
        st.tickSide *= -1;
        if (st.gag < 0 && A.ok) {
          A.click({ freq: st.tickSide > 0 ? 1150 : 880, q: 4, dur: 0.016, gain: 0.1 });
        }
      });
      ctx.on('down', commitViolation);

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const { cx, cy } = safeCenter(w, h);
        if (st.gag >= 0) st.gagT += dt;

        // Dark hush gallery wall with museum spotlight
        C.clear('#0c0b0e');
        drawGlow(g, cx, cy - 20, Math.min(w, h) * 0.46, 'rgba(255,232,188,0.16)');

        const fw = Math.min(w * 0.56, 320), fh = Math.min(h * 0.54, 340);
        const tilt = st.gag === 3 ? Math.sin(st.gagT * 5) * 0.08 : 0;

        g.save();
        g.translate(cx, cy);
        g.rotate(tilt);

        // Gag #3: Cheeky cartoon black cat peeking over the top of the gilded frame!
        if (st.gag === 3) {
          const peek = Math.min(1, st.gagT * 3.5);
          const cyCat = -fh * 0.5 - peek * 26;
          g.fillStyle = '#15141a';
          g.beginPath(); g.arc(42, cyCat + 18, 28, Math.PI, TAU); g.fill();
          // Pointy cat ears
          g.beginPath(); g.moveTo(18, cyCat + 4); g.lineTo(14, cyCat - 18); g.lineTo(34, cyCat - 4); g.fill();
          g.beginPath(); g.moveTo(66, cyCat + 4); g.lineTo(70, cyCat - 18); g.lineTo(50, cyCat - 4); g.fill();
          // Huge wide curious cartoon eyes
          g.fillStyle = '#ffe56e';
          g.beginPath(); g.arc(32, cyCat + 6, 7, 0, TAU); g.arc(52, cyCat + 6, 7, 0, TAU); g.fill();
          g.fillStyle = '#111';
          g.beginPath(); g.arc(32 + Math.sin(t * 3) * 2, cyCat + 6, 3.2, 0, TAU); g.arc(52 + Math.sin(t * 3) * 2, cyCat + 6, 3.2, 0, TAU); g.fill();
        }

        // Gilded ornate museum frame
        g.fillStyle = '#1b1817';
        g.fillRect(-fw * 0.5, -fh * 0.5, fw, fh);
        g.strokeStyle = '#c59c56'; g.lineWidth = 14;
        g.strokeRect(-fw * 0.5, -fh * 0.5, fw, fh);
        g.strokeStyle = '#6f5126'; g.lineWidth = 2;
        g.strokeRect(-fw * 0.5 + 8, -fh * 0.5 + 8, fw - 16, fh - 16);

        // Solemn classical marble bust portrait inside painting
        g.fillStyle = '#d6cfc2';
        g.beginPath(); g.ellipse(0, -28, 44, 56, 0, 0, TAU); g.fill(); // head
        g.fillRect(-16, 20, 32, 26); // neck
        g.beginPath(); g.moveTo(-64, 96); g.quadraticCurveTo(0, 36, 64, 96); g.closePath(); g.fill(); // shoulders
        // Classical pedestal
        g.fillStyle = '#7c7468'; g.fillRect(-76, 96, 152, 22);

        if (st.gag === 0) {
          // Gag #0: Googly eyes + pixel sunglasses + giant expanding pink bubblegum!
          g.fillStyle = '#111';
          g.fillRect(-38, -44, 34, 18); g.fillRect(4, -44, 34, 18); g.fillRect(-4, -39, 8, 5);
          g.fillStyle = '#fff'; g.fillRect(-32, -40, 8, 4); g.fillRect(10, -40, 8, 4);
          const bub = (st.gagT % 2.2) < 1.8 ? Math.min(34, (st.gagT % 2.2) * 24) : 0;
          if (bub > 2) {
            g.fillStyle = 'rgba(255,105,180,0.85)';
            g.beginPath(); g.arc(6, 4, bub, 0, TAU); g.fill();
            g.fillStyle = 'rgba(255,255,255,0.65)';
            g.beginPath(); g.arc(6 - bub * 0.3, 4 - bub * 0.3, bub * 0.25, 0, TAU); g.fill();
          }
        } else {
          // Solemn serious eyebrows & stone eyes
          g.strokeStyle = '#6d665c'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(-26, -40); g.lineTo(-8, -37); g.moveTo(8, -37); g.lineTo(26, -40); g.stroke();
          g.fillStyle = '#5c554c';
          g.beginPath(); g.arc(-16, -28, 3.5, 0, TAU); g.arc(16, -28, 3.5, 0, TAU); g.fill();
          g.beginPath(); g.moveTo(-14, 4); g.lineTo(14, 4); g.stroke();
        }

        // Classical still-life apple on pedestal — Gag #2 grows stick legs and tip-toes away!
        const appleWalk = st.gag === 2 ? Math.min(185, st.gagT * 75) : 0;
        const ax = -52 + appleWalk, ay = 82 - (st.gag === 2 ? Math.abs(Math.sin(t * 14)) * 10 : 0);
        g.fillStyle = '#c83e38';
        g.beginPath(); g.arc(ax, ay, 14, 0, TAU); g.fill();
        g.strokeStyle = '#4e7a34'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(ax, ay - 13); g.lineTo(ax + 4, ay - 22); g.stroke();
        if (st.gag === 2) {
          g.strokeStyle = '#fff'; g.lineWidth = 2.2;
          const leg = Math.sin(t * 16) * 9;
          g.beginPath(); g.moveTo(ax - 4, ay + 12); g.lineTo(ax - 6 + leg, ay + 28); g.moveTo(ax + 4, ay + 12); g.lineTo(ax + 6 - leg, ay + 28); g.stroke();
        }

        // Gag #1: Antique pendulum sneezes and drops a squeaky yellow rubber duck!
        if (st.gag === 1) {
          const dropY = Math.min(78, -40 + st.gagT * 180);
          g.fillStyle = '#ffd83d';
          g.beginPath(); g.ellipse(54, dropY, 18, 12, 0, 0, TAU); g.fill();
          g.beginPath(); g.arc(64, dropY - 12, 10, 0, TAU); g.fill();
          g.fillStyle = '#ff7b24';
          g.beginPath(); g.moveTo(73, dropY - 13); g.lineTo(83, dropY - 10); g.lineTo(73, dropY - 7); g.closePath(); g.fill();
          g.fillStyle = '#111'; g.beginPath(); g.arc(67, dropY - 14, 2, 0, TAU); g.fill();
        }

        // Brass museum title plaque below frame
        g.fillStyle = '#b48f4c';
        rrect(g, -78, fh * 0.5 + 16, 156, 26, 4); g.fill();
        g.fillStyle = '#1d150a'; g.font = '600 11.5px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(st.gag < 0 ? '《庄严静物 · No.414》' : '《严肃破功 · 哈哈！》', 0, fh * 0.5 + 29);
        g.restore();
      });
    }
  });

  /* =======================================================================
   * Complete 51-Entry Mapping (S365–S415)
   * ======================================================================= */
  map({
    // 空间与多感官 (S365–S384)
    S365: { scene: 'sp_biophilic',          p: { mode: 'biophilic' },       hint: '移动环顾，切换对比有无自然元素' },
    S366: { scene: 'sp_biophilic',          p: { mode: 'prospect' },        hint: '移动视线远眺山谷，点击唤来山风' },
    S367: { scene: 'sp_biophilic',          p: { mode: 'refuge' },          hint: '上下移动探望风雨或退回暖阁' },
    S368: { scene: 'sp_biophilic',          p: { mode: 'mystery' },         hint: '左右探头窥视转角，按住沿雾径前行' },
    S369: { scene: 'sp_nature_elements',    p: { mode: 'light' },           hint: '移动拨动树影光斑，对比硬光与漫射' },
    S370: { scene: 'sp_nature_elements',    p: { mode: 'water' },           hint: '轻滑水面或点击投石，听波纹回响' },
    S371: { scene: 'sp_nature_elements',    p: { mode: 'material' },        hint: '滑动指尖抚摸肌理，切换木石麻材质' },
    S372: { scene: 'sp_nature_elements',    p: { mode: 'airflow' },         hint: '滑动拂动微风与纱帘，感受冷暖气流' },
    S373: { scene: 'sp_immersive_art',      p: { mode: 'immersive' },       hint: '移动环顾光影大厅，按住绽放环绕光浪' },
    S374: { scene: 'sp_immersive_art',      p: { mode: 'installation' },    hint: '穿行拨动发光装置阵，点击激发涟漪' },
    S375: { scene: 'sp_immersive_art',      p: { mode: 'borderless' },      hint: '移动引导光蝶穿墙越界，点击绽放花瀑' },
    S376: { scene: 'sp_4dx',                p: { mode: '4dx' },             hint: '点击触发体感冲击，或切换特效体验' },
    S377: { scene: 'sp_4dx',                p: { mode: 'seat' },            hint: '拖动操控俯仰横滚，点击体验坠落失重' },
    S378: { scene: 'sp_4dx',                p: { mode: 'env' },             hint: '切换水雾、疾风、暖风与雷雨环境特效' },
    S379: { scene: 'sp_multisensory',       p: { mode: 'multisensory' },    hint: '开关顶部光、声、香、触层，感受协同' },
    S380: { scene: 'sp_multisensory',       p: { mode: 'crossmodal' },      hint: '左右滑动感受圆钝低音与尖锐高音对应' },
    S381: { scene: 'sp_multisensory',       p: { mode: 'sonic_seasoning' }, hint: '切换甜苦酸配乐，点击品尝同一颗黑巧' },
    S382: { scene: 'sp_multisensory',       p: { mode: 'congruence' },      hint: '点击抛落铁球与气球，切换一致或错位' },
    S383: { scene: 'sp_garden_view',        p: { mode: 'borrowed' },        hint: '移动漫步游廊，切换对比高墙与借景' },
    S384: { scene: 'sp_garden_view',        p: { mode: 'framed' },          hint: '移动变换取景视角，切换不同园林窗框' },

    // 心理与审美 (S385–S415)
    S385: { scene: 'sp_aesthetic_eval',     p: { mode: 'pleasure' },        hint: '轻滑抚过黄金比例光带，感受和谐之美' },
    S386: { scene: 'sp_aesthetic_eval',     p: { mode: 'interest' },        hint: '缓慢移动变换角度，发掘隐藏的层次' },
    S387: { scene: 'sp_aesthetic_eval',     p: { mode: 'fluency' },         hint: '滑动或点击切换杂乱与清晰，体验顺畅' },
    S388: { scene: 'sp_aesthetic_eval',     p: { mode: 'familiarity' },     hint: '聆听熟悉旋律，顶部可对比陌生序列' },
    S389: { scene: 'sp_complexity_novelty', p: { mode: 'complexity' },      hint: '拖动滑块寻找单调与过载的黄金点' },
    S390: { scene: 'sp_complexity_novelty', p: { mode: 'novelty' },         hint: '点击创造新奇形态，滑动试探其规律' },
    S391: { scene: 'sp_awe_sublime',        p: { mode: 'awe' },             hint: '按住或滚轮拉远尺度，感受星海渺小' },
    S392: { scene: 'sp_awe_sublime',        p: { mode: 'wonder' },          hint: '缓缓移动近观奇光异彩，点击绽放星孢' },
    S393: { scene: 'sp_flow',               p: { mode: 'flow' },            hint: '移动光标穿过光环，随自适应节奏入流' },
    S394: { scene: 'sp_flow',               p: { mode: 'merging' },         hint: '顺滑连续划动，让监控网格消融于动作' },
    S395: { scene: 'sp_flow',               p: { mode: 'time' },            hint: '按住放慢凝滞时间，或切换体验弹指快感' },
    S396: { scene: 'sp_presence',           p: { mode: 'immersion' },       hint: '拖动滑块或滚轮，从画框步入全景包围' },
    S397: { scene: 'sp_presence',           p: { mode: 'presence' },        hint: '移动模拟转头视差，感受身临其境空间' },
    S398: { scene: 'sp_presence',           p: { mode: 'plausibility' },    hint: '静候引萤火靠近，急挥惊散，可关回应' },
    S399: { scene: 'sp_memory_insight',     p: { mode: 'nostalgia' },       hint: '点击切换旧日幻灯，轻拂光束中的微尘' },
    S400: { scene: 'sp_memory_insight',     p: { mode: 'aha' },             hint: '拖动旋转散落光点，找到突然看懂的角度' },
    S401: { scene: 'sp_ritual',             p: { mode: 'ritual' },          hint: '按步慢做：温杯、按住注水、静候茶香' },
    S402: { scene: 'sp_sdt_agency',         p: { mode: 'autonomy' },        hint: '自由选择路线与画笔，对比被迫受限' },
    S403: { scene: 'sp_sdt_agency',         p: { mode: 'competence' },      hint: '光点掠过亮弧时精准点击，进阶解锁' },
    S404: { scene: 'sp_sdt_agency',         p: { mode: 'relatedness' },     hint: '轻点发声或缓舞，倾听伙伴光球回应' },
    S405: { scene: 'sp_sdt_agency',         p: { mode: 'agency' },          hint: '拖动与点击测试响应，切换对比失控延迟' },
    S406: { scene: 'sp_bittersweet',        p: { mode: 'masochism' },       hint: '按住在安全罩内挑战刺激，松开感受释怀' },
    S407: { scene: 'sp_bittersweet',        p: { mode: 'sadness' },         hint: '静听雨夜微光旋律，轻触玻璃滑落泪光' },
    S408: { scene: 'sp_eastern_aesthetics', p: { mode: 'aware' },           hint: '伸手轻接飘落樱瓣，看它微亮后终消散' },
    S409: { scene: 'sp_eastern_aesthetics', p: { mode: 'wabisabi' },        hint: '沿裂纹轻滑涂抹金漆，欣赏金继残缺美' },
    S410: { scene: 'sp_eastern_aesthetics', p: { mode: 'yugen' },           hint: '轻拂山岚云雾，窥见半掩的月色与深意' },
    S411: { scene: 'sp_warmth_cute',        p: { mode: 'hygge' },           hint: '点击添薪暖炉，轻拂热可可与烛火微光' },
    S412: { scene: 'sp_warmth_cute',        p: { mode: 'cuteness' },        hint: '抚摸或轻戳软萌小团子，看它脸红撒娇' },
    S413: { scene: 'sp_warmth_cute',        p: { mode: 'babyschema' },      hint: '拖动滑块调节头眼比例，感受婴儿图式' },
    S414: { scene: 'sp_warmth_cute',        p: { mode: 'benign_violation' },hint: '点击庄严名画，看它突然做出无害反差' },
    S415: { scene: 'sp_awe_sublime',        p: { mode: 'sublime' },         hint: '移动俯瞰巨浪雷暴，点击唤起震撼电光' },
  });
})();
