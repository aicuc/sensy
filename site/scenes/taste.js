/* =========================================================================
 * Sensy scenes — 味觉与口感 (S301–S347, 47 entries, 18 scenes)
 * Prefix: ta_
 * ========================================================================= */
(function () {
  'use strict';

  const { scene, map } = Sensy;
  const U = Sensy.util;
  const TAU = U.TAU;

  /* -----------------------------------------------------------------------
   * Shared helpers: layout, styling, procedural food foley & audio safety
   * --------------------------------------------------------------------- */
  function focal(w, h) {
    const wide = w >= 860;
    return {
      cx: wide ? w * 0.56 : w * 0.5,
      cy: wide ? h * 0.47 : h * 0.39,
      r: Math.min(w * (wide ? 0.21 : 0.31), h * (wide ? 0.27 : 0.21)),
    };
  }

  function clampF(f) { return U.clamp(f, 30, 16000); }
  function clampG(g) { return U.clamp(g, 0.0001, 0.85); }

  function bgSpot(g, w, h, cIn, cOut, cx, cy, rad) {
    const gr = g.createRadialGradient(cx, cy, rad * 0.08, cx, cy, Math.max(rad, Math.max(w, h) * 0.78));
    gr.addColorStop(0, cIn);
    gr.addColorStop(1, cOut);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }

  function mountUI(ctx, html, extraCss = '') {
    ctx.el.style.pointerEvents = 'none';
    ctx.css(`
      .ta_bar{position:absolute;top:64px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;padding:6px 10px;border-radius:999px;background:rgba(14,11,10,.58);border:1px solid rgba(255,220,175,.16);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);pointer-events:auto;max-width:calc(100vw - 32px);z-index:5}
      .ta_pill{border:1px solid rgba(255,225,185,.18);background:rgba(255,255,255,.04);color:rgba(245,238,228,.78);padding:5px 13px;border-radius:999px;font-size:12px;letter-spacing:.04em;transition:all .2s;white-space:nowrap}
      .ta_pill:hover{background:rgba(255,220,170,.14);color:#fff}
      .ta_pill.ta_on{background:rgba(255,196,112,.22);border-color:rgba(255,204,126,.65);color:#fff6e5;box-shadow:0 0 18px rgba(255,180,90,.24)}
      .ta_lbl{font-size:12px;color:rgba(246,236,220,.78);padding:0 4px;white-space:nowrap}
      .ta_val{font-size:12px;font-weight:600;color:#ffd494;min-width:46px;text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}
      .ta_range{-webkit-appearance:none;appearance:none;width:136px;height:4px;border-radius:999px;background:rgba(255,225,190,.2);outline:none;cursor:pointer}
      .ta_range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:15px;height:15px;border-radius:50%;background:#ffd599;border:2px solid #2b1a0c;box-shadow:0 0 10px rgba(255,195,110,.5)}
      ${extraCss}
    `);
    ctx.html(`<div class="ta_bar">${html}</div>`);
    const bar = ctx.el.querySelector('.ta_bar');
    if (bar) {
      bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    return bar;
  }

  /* Procedural food foley synthesizers */
  function playBubble(A, freq = 320, gain = 0.14, pan = 0) {
    if (!A.ok) return;
    const f0 = clampF(freq);
    const f1 = clampF(freq * 1.65);
    A.tone(f0, {
      type: 'sine', glide: f1, glideTime: 0.065,
      attack: 0.004, dur: 0.065, release: 0.03,
      gain: clampG(gain), pan: U.clamp(pan, -0.8, 0.8),
    });
  }

  function playCrisp(A, mode = 'crisp', pan = 0) {
    if (!A.ok) return;
    const p = U.clamp(pan, -0.7, 0.7);
    if (mode === 'crisp') {
      [0, 0.009, 0.019].forEach((dt, i) => {
        A.click({ when: dt, freq: clampF(4300 + i * 900 + U.rand(-300, 300)), q: 2.2, dur: 0.022, gain: 0.34 - i * 0.07, pan: p });
      });
    } else if (mode === 'crunch') {
      A.thump({ freq: 145, to: 52, dur: 0.09, gain: 0.24, click: false });
      for (let i = 0; i < 9; i++) {
        A.click({
          when: i * 0.017 + U.rand(0, 0.008),
          freq: clampF(1050 + U.rand(0, 2300)), q: 1.4,
          dur: 0.032, gain: clampG(0.24 * (1 - i * 0.07)), pan: U.clamp(p + U.rand(-0.25, 0.25), -0.8, 0.8),
        });
      }
    } else if (mode === 'crumbly') {
      for (let i = 0; i < 14; i++) {
        A.click({
          when: i * 0.014 + U.rand(0, 0.012),
          freq: clampF(2400 + U.rand(0, 2800)), q: 1.9,
          dur: 0.016, gain: clampG(0.085 * (1 - i * 0.04)), pan: U.clamp(p + U.rand(-0.35, 0.35), -0.8, 0.8),
        });
      }
    } else if (mode === 'flaky') {
      for (let i = 0; i < 6; i++) {
        A.click({
          when: i * 0.024,
          freq: clampF(3000 + i * 480 + U.rand(-150, 150)), q: 2.7,
          dur: 0.026, gain: clampG(0.18 - i * 0.018), pan: U.clamp(p + (i - 2.5) * 0.08, -0.8, 0.8),
        });
      }
    }
  }

  function playWetPop(A, power = 1, pan = 0) {
    if (!A.ok) return;
    const p = U.clamp(pan, -0.7, 0.7);
    A.tone(clampF(310 * power), { type: 'sine', glide: 82, glideTime: 0.085, attack: 0.002, dur: 0.085, release: 0.04, gain: clampG(0.32 * power), pan: p });
    A.click({ freq: 2900, q: 1.1, dur: 0.038, gain: clampG(0.26 * power), pan: p });
    for (let i = 0; i < 6; i++) {
      const dt = 0.03 + i * 0.026 + U.rand(0, 0.015);
      A.tone(clampF(420 + U.rand(0, 580)), {
        when: dt, glide: clampF(780 + U.rand(0, 620)), glideTime: 0.055,
        attack: 0.003, dur: 0.055, release: 0.02, gain: clampG(0.09 * power), pan: U.clamp(p + U.rand(-0.4, 0.4), -0.8, 0.8),
      });
    }
  }

  function playBoing(A, base = 175, pan = 0) {
    if (!A.ok) return;
    const f = clampF(base);
    A.tone(f * 0.75, { type: 'sine', glide: f * 1.48, glideTime: 0.14, attack: 0.005, dur: 0.16, release: 0.22, gain: 0.24, pan });
    A.tone(f * 1.38, { when: 0.12, type: 'triangle', glide: f * 0.96, glideTime: 0.16, attack: 0.006, dur: 0.18, release: 0.24, gain: 0.13, pan });
    A.tone(f * 1.05, { when: 0.26, type: 'sine', glide: f * 1.16, glideTime: 0.14, attack: 0.006, dur: 0.15, release: 0.22, gain: 0.08, pan });
  }

  /* =======================================================================
   * 1. ta_umami — S301 鲜味 (umami), S303 厚味 (kokumi), S307 醇厚度 (body)
   * ===================================================================== */
  scene('ta_umami', (ctx) => {
    const mode = ctx.params.mode || 'umami';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    if (mode === 'umami') {
      let rich = true;
      let mix = 1;
      let stir = 0;
      let lastSnd = -1;
      const ripples = [];
      const motes = Array.from({ length: 46 }, (_, i) => ({
        a: (i / 46) * TAU, d: U.rand(0.14, 0.88), sp: U.rand(0.08, 0.24) * (i % 2 ? 1 : -1),
        sz: U.rand(3, 13), ph: U.rand(0, TAU),
      }));

      const bar = mountUI(ctx, `
        <button class="ta_pill" data-v="0">淡盐水</button>
        <button class="ta_pill ta_on" data-v="1">高汤鲜味</button>
      `);
      bar.querySelectorAll('.ta_pill').forEach((b) => {
        b.onclick = () => {
          rich = b.dataset.v === '1';
          bar.querySelectorAll('.ta_pill').forEach((x) => x.classList.toggle('ta_on', x === b));
          ctx.caption(rich ? '昆布与菌菇 · 饱满鲜味铺开' : '仅有咸味 · 扁平单薄', 1800);
          if (A.ok) {
            if (rich) A.chord([50, 57, 62, 66], { midi: true, strum: 0.04, dur: 1.2, release: 1.0, gain: 0.14 });
            else A.tone(330, { type: 'sine', dur: 0.25, release: 0.15, gain: 0.09 });
          }
        };
      });

      let d1, d2, d3, nSteam;
      if (A.ok) {
        const rev = A.reverb(2.6, 2.4, 0.45);
        d1 = A.osc('sine', 110, { gain: 0.055, attack: 0.6, dest: rev });
        d2 = A.osc('triangle', 165, { gain: 0.04, attack: 0.8, dest: rev });
        d3 = A.osc('sine', 220, { gain: 0.032, attack: 1.0, dest: rev });
        nSteam = A.noise('pink', { gain: 0.025, filter: 'bandpass', freq: 520, q: 1.2 });
      }

      const addRipple = (x, y, pow = 1) => {
        ripples.push({ x, y, r: 8, max: 190 * pow, a: 0.85, rich });
        if (ripples.length > 24) ripples.shift();
      };

      ctx.on('down', (p) => {
        stir = Math.min(1.5, stir + 0.7);
        addRipple(p.x, p.y, 1.2);
        if (A.ok) {
          if (rich) A.chord([57, 62, 69], { midi: true, strum: 0.03, dur: 0.9, release: 0.9, gain: 0.12 });
          else A.tone(392, { dur: 0.18, release: 0.12, gain: 0.08 });
        }
      });
      ctx.on('move', (p) => {
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > 3) {
          stir = Math.min(1.5, stir + spd * 0.008);
          if (ctx.t - lastSnd > 0.16 && A.ok) {
            lastSnd = ctx.t;
            addRipple(p.x, p.y, 0.7);
            playBubble(A, rich ? U.rand(210, 320) : U.rand(520, 740), 0.06, (p.nx - 0.5) * 1.2);
          }
        }
      });

      ctx.onFrame((t, dt) => {
        mix = U.lerp(mix, rich ? 1 : 0, Math.min(1, dt * 4.5));
        stir *= Math.exp(-dt * 1.4);
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const bowlR = F.r * 1.28;

        bgSpot(g, w, h, U.hsl(U.lerp(210, 34, mix), U.lerp(18, 52, mix), U.lerp(11, 15, mix)), '#070607', F.cx, F.cy, bowlR * 2.2);

        if (A.ok && d1 && d2 && d3) {
          const now = A.now();
          d1.gain.gain.setTargetAtTime(0.02 + 0.045 * mix + stir * 0.015, now, 0.15);
          d2.gain.gain.setTargetAtTime(0.002 + 0.04 * mix, now, 0.15);
          d3.gain.gain.setTargetAtTime(0.002 + 0.032 * mix, now, 0.15);
          d1.osc.frequency.setTargetAtTime(U.lerp(246, 110, mix), now, 0.2);
          if (nSteam) nSteam.gain.gain.setTargetAtTime(0.008 + 0.024 * mix, now, 0.2);
        }

        // Ceramic bowl rim
        g.save();
        g.beginPath();
        g.arc(F.cx, F.cy, bowlR + 12, 0, TAU);
        const rimG = g.createLinearGradient(F.cx - bowlR, F.cy - bowlR, F.cx + bowlR, F.cy + bowlR);
        rimG.addColorStop(0, '#3a3029');
        rimG.addColorStop(0.5, '#191412');
        rimG.addColorStop(1, '#4c3e32');
        g.fillStyle = rimG;
        g.fill();

        // Clip inside broth
        g.beginPath();
        g.arc(F.cx, F.cy, bowlR, 0, TAU);
        g.clip();

        const broth = g.createRadialGradient(F.cx - bowlR * 0.18, F.cy - bowlR * 0.22, bowlR * 0.05, F.cx, F.cy, bowlR);
        broth.addColorStop(0, U.hsl(U.lerp(205, 41, mix), U.lerp(16, 78, mix), U.lerp(24, 42, mix)));
        broth.addColorStop(0.58, U.hsl(U.lerp(212, 30, mix), U.lerp(14, 70, mix), U.lerp(15, 22, mix)));
        broth.addColorStop(1, U.hsl(U.lerp(220, 22, mix), U.lerp(12, 58, mix), 8));
        g.fillStyle = broth;
        g.fillRect(F.cx - bowlR, F.cy - bowlR, bowlR * 2, bowlR * 2);

        // Swirling golden umami ribbons & kombu/mushroom shimmer
        const sw = t * (0.28 + stir * 0.45);
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          for (let i = 0; i <= 48; i++) {
            const p = i / 48;
            const ang = p * TAU * 1.4 + sw * (k % 2 ? 1 : -0.8) + k * 1.25;
            const rad = bowlR * (0.14 + 0.72 * p) + Math.sin(p * 10 + t * 1.4 + k) * 9 * mix;
            const x = F.cx + Math.cos(ang) * rad;
            const y = F.cy + Math.sin(ang) * rad;
            i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(U.lerp(205, 40 + k * 3, mix), U.lerp(20, 82, mix), U.lerp(58, 62, mix), (0.04 + 0.16 * mix));
          g.lineWidth = 2 + 12 * mix;
          g.lineCap = 'round';
          g.stroke();
        }

        // Savory floating droplets / oil sheen beads
        for (const m of motes) {
          m.a += dt * m.sp * (1 + stir * 2.2);
          const rr = bowlR * m.d;
          const x = F.cx + Math.cos(m.a) * rr;
          const y = F.cy + Math.sin(m.a) * rr;
          const sz = m.sz * (0.45 + 0.7 * mix) * (0.85 + 0.15 * Math.sin(t * 2 + m.ph));
          g.beginPath();
          g.arc(x, y, sz, 0, TAU);
          g.fillStyle = U.hsl(U.lerp(205, 45, mix), U.lerp(18, 90, mix), U.lerp(72, 74, mix), 0.12 + 0.25 * mix);
          g.fill();
          if (mix > 0.35 && sz > 5) {
            g.beginPath();
            g.arc(x - sz * 0.28, y - sz * 0.28, sz * 0.25, 0, TAU);
            g.fillStyle = `rgba(255,248,220,${0.32 * mix})`;
            g.fill();
          }
        }

        // Ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += dt * (rp.rich ? 75 : 145);
          rp.a *= Math.exp(-dt * (rp.rich ? 1.1 : 2.6));
          g.beginPath();
          g.arc(rp.x, rp.y, rp.r, 0, TAU);
          g.strokeStyle = U.hsl(rp.rich ? 43 : 202, rp.rich ? 88 : 28, 72, rp.a * 0.55);
          g.lineWidth = rp.rich ? 3.5 : 1.2;
          g.stroke();
          if (rp.a < 0.02) ripples.splice(i, 1);
        }

        // Specular broth crescent
        g.beginPath();
        g.arc(F.cx - bowlR * 0.26, F.cy - bowlR * 0.28, bowlR * 0.42, 0.2, 1.3);
        g.strokeStyle = `rgba(255,244,216,${0.14 + 0.12 * mix})`;
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.stroke();
        g.restore();

        // Rising warm savory steam wisps above the bowl
        for (let s = 0; s < 6; s++) {
          const prog = ((t * 0.22 + s / 6) % 1);
          const sx = F.cx + Math.sin(prog * 5 + s * 1.7) * 28 + (s - 2.5) * 26;
          const sy = F.cy + bowlR * 0.15 - prog * bowlR * 1.45;
          const alpha = Math.sin(prog * Math.PI) * (0.04 + 0.14 * mix);
          const gr = g.createRadialGradient(sx, sy, 2, sx, sy, 24 + prog * 36);
          gr.addColorStop(0, `rgba(255,226,174,${alpha})`);
          gr.addColorStop(1, 'rgba(255,226,174,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(sx, sy, 24 + prog * 36, 0, TAU);
          g.fill();
        }
      });
      return;
    }

    if (mode === 'kokumi') {
      let target = 0.82;
      let k = 0.82;
      let pulse = 0;
      const bar = mountUI(ctx, `
        <span class="ta_lbl">单薄原味</span>
        <input class="ta_range" type="range" min="0" max="100" value="82" />
        <span class="ta_lbl">厚味 Kokumi</span>
        <span class="ta_val">82%</span>
      `);
      const rng = bar.querySelector('.ta_range');
      const val = bar.querySelector('.ta_val');
      const setK = (v) => {
        target = U.clamp(v, 0, 1);
        rng.value = Math.round(target * 100);
        val.textContent = `${Math.round(target * 100)}%`;
      };
      rng.oninput = () => setK(rng.value / 100);

      let o1, o2, o3, o4;
      if (A.ok) {
        const lp = A.filter('lowpass', 900, 0.8);
        const rev = A.reverb(3.0, 2.2, 0.45, lp);
        o1 = A.osc('sine', 130.8, { gain: 0.05, attack: 0.4, dest: rev });
        o2 = A.osc('triangle', 196, { gain: 0.04, attack: 0.6, dest: rev });
        o3 = A.osc('sine', 261.6, { gain: 0.03, detune: 5, attack: 0.7, dest: rev });
        o4 = A.osc('sine', 329.6, { gain: 0.025, detune: -5, attack: 0.8, dest: rev });
      }

      ctx.on('down', () => {
        pulse = 1;
        if (A.ok) {
          const notes = k > 0.45 ? [48, 55, 60, 64, 67] : [60, 67];
          A.chord(notes, { midi: true, strum: 0.025, dur: 0.35 + k * 1.4, release: 0.25 + k * 1.4, gain: 0.14 });
        }
        ctx.caption(k > 0.55 ? '圆润饱满 · 味道有了厚度与延展' : '线条锋利单薄 · 收尾干脆', 1600);
      });
      ctx.on('move', (p) => { if (p.down) setK(U.clamp((p.nx - 0.12) / 0.76, 0, 1)); });

      ctx.onFrame((t, dt) => {
        k = U.lerp(k, target, Math.min(1, dt * 5));
        pulse *= Math.exp(-dt * (2.8 - k * 1.9));
        const w = C.w, h = C.h;
        const F = focal(w, h);
        bgSpot(g, w, h, U.hsl(26, 20 + k * 42, 9 + k * 8), '#070608', F.cx, F.cy, Math.max(w, h) * 0.6);

        if (A.ok && o1) {
          const now = A.now();
          o1.gain.gain.setTargetAtTime(0.03 + k * 0.045, now, 0.12);
          o2.gain.gain.setTargetAtTime(0.003 + k * 0.045, now, 0.12);
          o3.gain.gain.setTargetAtTime(0.002 + k * 0.038, now, 0.12);
          o4.gain.gain.setTargetAtTime(0.001 + k * 0.032, now, 0.12);
        }

        // Layered rounded tasting envelope ribbon
        const layers = 9;
        const baseY = F.cy + h * 0.04;
        for (let L = layers - 1; L >= 0; L--) {
          const ln = L / (layers - 1);
          const spread = (1 - ln) * (6 + k * 74);
          g.beginPath();
          const steps = 110;
          for (let i = 0; i <= steps; i++) {
            const xNorm = i / steps;
            const x = w * (0.08 + 0.84 * xNorm);
            // Temporal flavor envelope: sharp peak when k=0, broad rounded long tail when k=1
            const attack = Math.pow(U.smooth(0.04, 0.22 + k * 0.14, xNorm), 1.2);
            const tail = Math.exp(-Math.max(0, xNorm - (0.28 + k * 0.12)) * (5.8 - k * 4.4));
            const env = attack * tail;
            const harmonic = Math.sin(xNorm * (14 - k * 7) - t * (2.2 - k * 0.9) + L * 0.4) * (10 + k * 18);
            const y = baseY - (env * (h * 0.18 + k * h * 0.15 + pulse * 36) + spread * env) + harmonic * env;
            i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(26 + ln * 20, 40 + k * 48, 42 + ln * 30, 0.12 + (1 - ln) * (0.14 + k * 0.34));
          g.lineWidth = (1.4 + k * 14) * (1.2 - ln * 0.55);
          g.lineCap = 'round';
          g.stroke();
        }

        // Baseline & subtle temporal markers
        g.strokeStyle = 'rgba(255,220,175,0.14)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(w * 0.08, baseY);
        g.lineTo(w * 0.92, baseY);
        g.stroke();

        g.fillStyle = 'rgba(255,225,188,0.45)';
        g.font = '12px var(--sans)';
        g.textAlign = 'center';
        g.fillText('入口', w * 0.15, baseY + 22);
        g.fillText('中段丰满度', w * 0.46, baseY + 22);
        g.fillText(k > 0.55 ? '绵长持续厚度 →' : '迅速消散', w * 0.78, baseY + 22);
      });
      return;
    }

    // mode === 'body' (S307 醇厚度／体感)
    let tier = 2; // 0 light, 1 medium, 2 full
    let visc = 1;
    let tilt = 0, tiltV = 0;
    let lastSnd = -1;
    const tiers = [
      { name: '清冽轻盈', h: 48, s: 52, l: 56, a: 0.42, damp: 0.7, freq: 520, desc: '如清茶水感 · 轻快利落' },
      { name: '均衡中度', h: 26, s: 68, l: 38, a: 0.74, damp: 1.8, freq: 290, desc: '如手冲黑咖 · 顺滑有骨' },
      { name: '丝绒醇厚', h: 20, s: 62, l: 22, a: 0.96, damp: 3.4, freq: 145, desc: '如浓缩热可可 · 饱满挂壁' },
    ];
    const bar = mountUI(ctx, tiers.map((tr, i) => `<button class="ta_pill${i === tier ? ' ta_on' : ''}" data-i="${i}">${tr.name}</button>`).join(''));
    bar.querySelectorAll('.ta_pill').forEach((b) => {
      b.onclick = () => {
        tier = +b.dataset.i;
        bar.querySelectorAll('.ta_pill').forEach((x) => x.classList.toggle('ta_on', x === b));
        tiltV += 2.8;
        ctx.caption(tiers[tier].desc, 1700);
        if (A.ok) {
          const f = tiers[tier].freq;
          A.chord([f, f * 1.25, f * 1.5], { dur: 0.8 + tier * 0.35, release: 0.8, gain: 0.13 });
        }
      };
    });

    const legs = Array.from({ length: 14 }, (_, i) => ({ x: -0.82 + (i / 13) * 1.64, len: U.rand(0.15, 0.45), sp: U.rand(0.15, 0.4) }));
    ctx.on('move', (p) => {
      tiltV += U.clamp(p.vx * 0.015, -1.2, 1.2);
      if (Math.abs(p.vx) > 7 && ctx.t - lastSnd > 0.22 && A.ok) {
        lastSnd = ctx.t;
        A.tone(clampF(tiers[tier].freq * U.rand(0.92, 1.12)), { type: 'sine', dur: 0.25 + tier * 0.14, release: 0.35, gain: 0.08 });
      }
    });
    ctx.on('down', () => {
      tiltV += (Math.random() < 0.5 ? 1 : -1) * 3.2;
      if (A.ok) playBubble(A, tiers[tier].freq * 1.15, 0.14);
    });

    ctx.onFrame((t, dt) => {
      visc = U.lerp(visc, tier / 2, Math.min(1, dt * 4));
      const spring = 14 - visc * 8.5;
      const damp = 1.2 + visc * 2.6;
      tiltV += (-tilt * spring - tiltV * damp) * dt;
      tilt = U.clamp(tilt + tiltV * dt, -0.45, 0.45);
      // Gentle ambient swirl
      const sway = tilt + Math.sin(t * (2.2 - visc * 1.1)) * (0.08 - visc * 0.025);

      const w = C.w, h = C.h;
      const F = focal(w, h);
      const gw = F.r * 1.15, gh = F.r * 1.48;
      const gx = F.cx, gy = F.cy + 10;
      const colH = U.lerp(48, 20, visc);
      const colS = U.lerp(52, 65, visc);
      const colL = U.lerp(52, 20, visc);

      bgSpot(g, w, h, U.hsl(colH, 36, 12), '#070607', gx, gy, gh * 1.9);

      // Glass silhouette path helper
      const glassPath = () => {
        g.beginPath();
        g.moveTo(gx - gw * 0.72, gy - gh * 0.62);
        g.quadraticCurveTo(gx - gw * 0.92, gy + gh * 0.22, gx - gw * 0.46, gy + gh * 0.62);
        g.lineTo(gx + gw * 0.46, gy + gh * 0.62);
        g.quadraticCurveTo(gx + gw * 0.92, gy + gh * 0.22, gx + gw * 0.72, gy - gh * 0.62);
        g.closePath();
      };

      g.save();
      glassPath();
      g.clip();

      // Clinging viscous legs on inner glass wall (stronger at full body)
      const surfY = gy - gh * 0.06;
      if (visc > 0.15) {
        for (const lg of legs) {
          const lx = gx + lg.x * gw * 0.72;
          const drip = ((t * lg.sp * (1.2 - visc * 0.65) + lg.len) % 0.55);
          const ly0 = surfY - gh * 0.32 * visc;
          const ly1 = ly0 + drip * gh * 0.65;
          g.strokeStyle = U.hsl(colH + 8, 60, 44, visc * 0.34);
          g.lineWidth = 2 + visc * 3.5;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(lx, ly0);
          g.lineTo(lx, ly1);
          g.stroke();
        }
      }

      // Sloshing liquid body
      g.beginPath();
      const segs = 40;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = gx - gw + u * gw * 2;
        const wave = Math.sin(u * Math.PI * (3 - visc * 1.4) + t * (4.4 - visc * 2.5)) * (9 - visc * 4.5) * (0.4 + Math.abs(sway) * 2);
        const y = surfY + (u - 0.5) * gw * 1.3 * sway + wave;
        i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.lineTo(gx + gw, gy + gh);
      g.lineTo(gx - gw, gy + gh);
      g.closePath();
      const liqG = g.createLinearGradient(gx, surfY - 20, gx, gy + gh * 0.65);
      liqG.addColorStop(0, U.hsl(colH + 12, colS, colL + 20, 0.45 + visc * 0.52));
      liqG.addColorStop(0.2, U.hsl(colH, colS, colL + 6, 0.52 + visc * 0.46));
      liqG.addColorStop(1, U.hsl(colH - 4, colS, Math.max(7, colL - 10), 0.65 + visc * 0.35));
      g.fillStyle = liqG;
      g.fill();

      // Golden crema / surface meniscus
      g.beginPath();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = gx - gw + u * gw * 2;
        const wave = Math.sin(u * Math.PI * (3 - visc * 1.4) + t * (4.4 - visc * 2.5)) * (9 - visc * 4.5) * (0.4 + Math.abs(sway) * 2);
        const y = surfY + (u - 0.5) * gw * 1.3 * sway + wave;
        i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.strokeStyle = U.hsl(36, 78, 68, 0.45 + visc * 0.45);
      g.lineWidth = 2.5 + visc * 5;
      g.stroke();
      g.restore();

      // Glass outline & sleek reflection highlight
      glassPath();
      g.strokeStyle = 'rgba(255,244,230,0.28)';
      g.lineWidth = 2;
      g.stroke();
      g.beginPath();
      g.moveTo(gx - gw * 0.58, gy - gh * 0.48);
      g.quadraticCurveTo(gx - gw * 0.72, gy + gh * 0.08, gx - gw * 0.42, gy + gh * 0.46);
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.stroke();
    });
  });

  /* =======================================================================
   * 2. ta_synergy — S302 鲜味协同 (Glutamate + Nucleotide superlinear surge)
   * ===================================================================== */
  scene('ta_synergy', (ctx) => {
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    const orbs = [
      { id: 0, x: 0.39, y: 0.47, vx: 0, vy: 0, hue: 142, label: '谷氨酸', sub: '昆布 · 番茄' },
      { id: 1, x: 0.73, y: 0.47, vx: 0, vy: 0, hue: 24, label: '核苷酸', sub: '鲣鱼 · 干香菇' },
    ];
    let drag = null;
    let syn = 0;
    let peakNotified = false;
    const sparks = [];

    const bar = mountUI(ctx, `
      <span class="ta_lbl">鲜味强度</span>
      <span class="ta_val" id="ta_syn_v">2.0×</span>
      <button class="ta_pill" id="ta_syn_btn">合二为一</button>
    `);
    const valEl = bar.querySelector('#ta_syn_v');
    const btnEl = bar.querySelector('#ta_syn_btn');
    let autoMerge = false;
    btnEl.onclick = () => {
      autoMerge = !autoMerge;
      btnEl.classList.toggle('ta_on', autoMerge);
      btnEl.textContent = autoMerge ? '分开对照' : '合二为一';
      if (!autoMerge) {
        orbs[0].vx -= 0.6;
        orbs[1].vx += 0.6;
      }
    };

    let oA, oB, oSyn1, oSyn2;
    if (A.ok) {
      const rev = A.reverb(2.5, 2.2, 0.5);
      oA = A.osc('sine', 196, { gain: 0.035, attack: 0.5, dest: rev });
      oB = A.osc('sine', 293.7, { gain: 0.035, attack: 0.5, dest: rev });
      oSyn1 = A.osc('triangle', 392, { gain: 0.0001, attack: 0.3, dest: rev });
      oSyn2 = A.osc('sine', 493.9, { gain: 0.0001, attack: 0.3, dest: rev });
    }

    ctx.on('down', (p) => {
      autoMerge = false;
      btnEl.classList.remove('ta_on');
      btnEl.textContent = '合二为一';
      const w = C.w, h = C.h;
      let best = null, bd = 95;
      for (const o of orbs) {
        const d = Math.hypot(o.x * w - p.x, o.y * h - p.y);
        if (d < bd) { bd = d; best = o; }
      }
      if (best) {
        drag = best;
      } else {
        // Clicking empty canvas gently draws both toward pointer!
        for (const o of orbs) {
          o.vx += (p.nx - o.x) * 2.2;
          o.vy += (p.ny - o.y) * 2.2;
        }
      }
    });
    ctx.on('up', () => { drag = null; });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const F = focal(w, h);

      if (drag) {
        drag.x = U.lerp(drag.x, U.clamp(ctx.pointer.nx, 0.12, 0.92), Math.min(1, dt * 16));
        drag.y = U.lerp(drag.y, U.clamp(ctx.pointer.ny, 0.18, 0.82), Math.min(1, dt * 16));
        drag.vx = drag.vy = 0;
      } else if (autoMerge) {
        const tx = F.cx / w, ty = F.cy / h;
        orbs[0].x = U.lerp(orbs[0].x, tx - 0.02, dt * 4);
        orbs[1].x = U.lerp(orbs[1].x, tx + 0.02, dt * 4);
        orbs[0].y = U.lerp(orbs[0].y, ty, dt * 4);
        orbs[1].y = U.lerp(orbs[1].y, ty, dt * 4);
      } else {
        for (const o of orbs) {
          o.x = U.clamp(o.x + o.vx * dt, 0.16, 0.88);
          o.y = U.clamp(o.y + o.vy * dt, 0.22, 0.78);
          o.vx *= Math.exp(-dt * 4);
          o.vy *= Math.exp(-dt * 4);
          o.y += Math.sin(t * 1.4 + o.id * 2.2) * 0.0004;
        }
      }

      const x0 = orbs[0].x * w, y0 = orbs[0].y * h;
      const x1 = orbs[1].x * w, y1 = orbs[1].y * h;
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const thresh = Math.max(150, F.r * 1.45);
      const prox = U.clamp(1 - dist / thresh, 0, 1);
      // Super-linear synergy curve!
      const targetSyn = Math.pow(prox, 2.1);
      syn = U.lerp(syn, targetSyn, Math.min(1, dt * 6));
      const mult = 2.0 + syn * 6.0; // 2.0x → 8.0x
      valEl.textContent = `${mult.toFixed(1)}×`;

      if (syn > 0.72 && !peakNotified) {
        peakNotified = true;
        ctx.caption('1 + 1 ≈ 8 · 鲜味协同爆发！', 2200);
        if (A.ok) A.chord([55, 62, 67, 71, 74], { midi: true, strum: 0.03, dur: 1.5, release: 1.4, gain: 0.16 });
      } else if (syn < 0.25) {
        peakNotified = false;
      }

      if (A.ok && oSyn1 && oSyn2) {
        const now = A.now();
        oA.gain.gain.setTargetAtTime(0.035 + syn * 0.03, now, 0.1);
        oB.gain.gain.setTargetAtTime(0.035 + syn * 0.03, now, 0.1);
        oSyn1.gain.gain.setTargetAtTime(0.0001 + syn * 0.055, now, 0.1);
        oSyn2.gain.gain.setTargetAtTime(0.0001 + syn * 0.045, now, 0.1);
      }

      const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;
      bgSpot(g, w, h, U.hsl(38, 45 + syn * 45, 9 + syn * 18), '#070607', mx, my, Math.max(w, h) * 0.65);

      // Connecting attraction arc / golden plasma bridge (always visible as invitation)
      {
        const bridgeAlpha = U.clamp(1.15 - dist / (w * 0.85), 0.24, 1);
        g.save();
        g.setLineDash(syn > 0.2 ? [] : [6, 8]);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.strokeStyle = U.hsl(43, 95, 68, bridgeAlpha * (0.32 + syn * 0.68));
        g.lineWidth = 1.6 + syn * 12;
        g.stroke();
        g.restore();
        if (syn < 0.22) {
          g.fillStyle = 'rgba(255,232,175,0.68)';
          g.font = '600 18px var(--sans)';
          g.textAlign = 'center';
          g.fillText('+', mx, my + 6);
        }
      }

      // Superlinear radiant golden corona at midpoint
      if (syn > 0.05) {
        const rad = F.r * (0.5 + syn * 1.6);
        const cg = g.createRadialGradient(mx, my, 4, mx, my, rad);
        cg.addColorStop(0, `rgba(255,244,195,${syn * 0.75})`);
        cg.addColorStop(0.35, `rgba(255,184,64,${syn * 0.42})`);
        cg.addColorStop(1, 'rgba(255,140,20,0)');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(mx, my, rad, 0, TAU);
        g.fill();

        // Spiral synergy filaments
        for (let k = 0; k < 6; k++) {
          g.beginPath();
          for (let i = 0; i <= 32; i++) {
            const p = i / 32;
            const ang = k * (TAU / 6) + p * 3.5 + t * (1.2 + syn * 2.4);
            const rr = p * rad * 0.85;
            const px = mx + Math.cos(ang) * rr;
            const py = my + Math.sin(ang) * rr;
            i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
          }
          g.strokeStyle = `rgba(255,222,128,${syn * 0.35})`;
          g.lineWidth = 2.2;
          g.stroke();
        }

        if (Math.random() < syn * 0.9 && sparks.length < 180) {
          const a = U.rand(0, TAU);
          const sp = U.rand(60, 210) * (0.5 + syn);
          sparks.push({ x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, sz: U.rand(2, 5.5) });
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= 0.97; s.vy *= 0.97;
        s.life -= dt * 1.1;
        g.beginPath();
        g.arc(s.x, s.y, s.sz * s.life, 0, TAU);
        g.fillStyle = `rgba(255,232,150,${s.life * 0.85})`;
        g.fill();
        if (s.life <= 0) sparks.splice(i, 1);
      }

      // Draw both ingredient orbs
      const orbR = Math.max(46, F.r * 0.36);
      for (const o of orbs) {
        const ox = o.x * w, oy = o.y * h;
        const glow = g.createRadialGradient(ox, oy, orbR * 0.2, ox, oy, orbR * (1.9 + syn * 0.7));
        glow.addColorStop(0, U.hsl(U.lerp(o.hue, 44, syn * 0.7), 88, 66, 0.9));
        glow.addColorStop(0.5, U.hsl(U.lerp(o.hue, 36, syn * 0.6), 82, 46, 0.36));
        glow.addColorStop(1, U.hsl(o.hue, 70, 30, 0));
        g.fillStyle = glow;
        g.beginPath();
        g.arc(ox, oy, orbR * (1.9 + syn * 0.7), 0, TAU);
        g.fill();

        g.beginPath();
        g.arc(ox, oy, orbR, 0, TAU);
        g.fillStyle = U.hsl(U.lerp(o.hue, 44, syn * 0.75), 78, 52, 0.88);
        g.fill();
        g.strokeStyle = 'rgba(255,250,235,0.55)';
        g.lineWidth = 2;
        g.stroke();

        g.fillStyle = '#fffaf0';
        g.font = '600 15px var(--sans)';
        g.textAlign = 'center';
        g.fillText(o.label, ox, oy - 3);
        g.fillStyle = 'rgba(255,248,232,0.78)';
        g.font = '11px var(--sans)';
        g.fillText(o.sub, ox, oy + 15);
      }

      // Superlinear bar indicator at right-side cleanly away from bottom-left card
      const bx = w - 42, by = h * 0.3, bh = h * 0.36;
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(bx - 5, by, 10, bh);
      const fillH = bh * U.clamp(mult / 8.2, 0.08, 1);
      const bg2 = g.createLinearGradient(0, by + bh, 0, by);
      bg2.addColorStop(0, '#c29248');
      bg2.addColorStop(1, '#fff0a8');
      g.fillStyle = bg2;
      g.fillRect(bx - 5, by + bh - fillH, 10, fillH);
    });
  });

  /* =======================================================================
   * 3. ta_balance — S304 甜酸平衡, S305 苦甜对比, S306 明亮酸质
   * ===================================================================== */
  scene('ta_balance', (ctx) => {
    const mode = ctx.params.mode || 'sweet_sour';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    if (mode === 'bright_acid') {
      let state = 1; // 0 dull, 1 bright fruity (default), 2 harsh sour
      const presets = [
        { name: '沉闷平淡', h: 48, s: 22, l: 42, sharp: 0.15, spark: 0.2, txt: '缺乏活力 · 边界模糊' },
        { name: '明亮果酸', h: 52, s: 94, l: 60, sharp: 1.0, spark: 1.0, txt: '鲜活果香 · 清晰晶莹边缘' },
        { name: '尖锐过酸', h: 86, s: 92, l: 48, sharp: 1.7, spark: 0.45, txt: '刺激扎口 · 失衡过酸' },
      ];
      const bar = mountUI(ctx, presets.map((p, i) => `<button class="ta_pill${i === state ? ' ta_on' : ''}" data-i="${i}">${p.name}</button>`).join(''));
      bar.querySelectorAll('.ta_pill').forEach((b) => {
        b.onclick = () => {
          state = +b.dataset.i;
          bar.querySelectorAll('.ta_pill').forEach((x) => x.classList.toggle('ta_on', x === b));
          ctx.caption(presets[state].txt, 1700);
          if (A.ok) {
            if (state === 1) A.chord([72, 76, 79, 83], { midi: true, strum: 0.025, dur: 0.7, release: 0.8, gain: 0.14 });
            else if (state === 0) A.tone(240, { type: 'sine', dur: 0.5, release: 0.4, gain: 0.08 });
            else A.tone(1480, { type: 'sawtooth', filter: 'bandpass', freq: 2400, q: 4, dur: 0.22, release: 0.15, gain: 0.09 });
          }
        };
      });

      const droplets = [];
      let zestPulse = 0.6;
      const spray = (x, y, count = 24) => {
        zestPulse = 1;
        for (let i = 0; i < count; i++) {
          const a = U.rand(0, TAU);
          const sp = U.rand(70, 290);
          droplets.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: U.rand(2, 6), life: 1, h: U.rand(36, 68) });
        }
        if (A.ok) {
          if (state === 1) {
            [0, 0.04, 0.08].forEach((dt, i) => A.tone(clampF(1046 * Math.pow(1.18, i) + U.rand(-30, 30)), { when: dt, type: 'sine', attack: 0.002, dur: 0.22, release: 0.35, gain: 0.11 }));
            A.click({ freq: 5200, q: 2.5, dur: 0.025, gain: 0.16 });
          } else if (state === 0) {
            A.tone(260, { dur: 0.3, release: 0.3, gain: 0.07 });
          } else {
            A.click({ freq: 3400, q: 6, dur: 0.06, gain: 0.14 });
            A.tone(1760, { type: 'sawtooth', filter: 'highpass', freq: 1800, dur: 0.12, release: 0.08, gain: 0.06 });
          }
        }
      };
      ctx.on('down', (p) => spray(p.x, p.y, 28));
      ctx.after(450, () => { const F = focal(C.w, C.h); spray(F.cx, F.cy, 22); });

      ctx.onFrame((t, dt) => {
        zestPulse *= Math.exp(-dt * 2.5);
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const pr = presets[state];
        bgSpot(g, w, h, U.hsl(pr.h, pr.s * 0.42, state === 1 ? 15 : 9), '#060709', F.cx, F.cy, F.r * 2.4);

        // Sharp light refraction rays
        if (state >= 1) {
          const rays = state === 1 ? 12 : 20;
          g.save();
          g.translate(F.cx, F.cy);
          g.rotate(t * (state === 1 ? 0.22 : 0.7));
          for (let i = 0; i < rays; i++) {
            const a = (i / rays) * TAU;
            const len = F.r * (1.25 + zestPulse * 0.65 + 0.18 * Math.sin(t * 4 + i));
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
            g.strokeStyle = U.hsl(pr.h + (i % 3) * 10 - 10, pr.s, 72, state === 1 ? 0.22 : 0.16);
            g.lineWidth = state === 1 ? 2.2 : 1.1;
            g.stroke();
          }
          g.restore();
        }

        // Faceted citrus prism centerpiece
        const R = F.r * (0.86 + zestPulse * 0.08);
        const sides = state === 2 ? 11 : 8;
        g.save();
        g.translate(F.cx, F.cy);
        g.rotate(t * (state === 0 ? 0.05 : 0.25));
        g.beginPath();
        for (let i = 0; i <= sides; i++) {
          const a = (i / sides) * TAU;
          const jag = state === 2 ? (i % 2 ? 1.18 : 0.74) : 1;
          const px = Math.cos(a) * R * jag, py = Math.sin(a) * R * jag;
          i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath();
        const pg = g.createRadialGradient(-R * 0.25, -R * 0.25, R * 0.06, 0, 0, R);
        pg.addColorStop(0, U.hsl(pr.h + 10, pr.s, state === 0 ? 52 : 84, 0.92));
        pg.addColorStop(0.55, U.hsl(pr.h, pr.s, pr.l, 0.78));
        pg.addColorStop(1, U.hsl(pr.h - 14, pr.s, 28, 0.85));
        g.fillStyle = pg;
        g.fill();
        g.strokeStyle = U.hsl(pr.h + 12, 95, 86, state === 0 ? 0.2 : 0.9);
        g.lineWidth = state === 0 ? 1 : 2.6;
        g.stroke();

        // Inner citrus segments
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * TAU;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92);
          g.strokeStyle = `rgba(255,255,245,${state === 0 ? 0.1 : 0.38})`;
          g.lineWidth = 1.4;
          g.stroke();
        }
        g.restore();

        // Sparkling zest droplets
        for (let i = droplets.length - 1; i >= 0; i--) {
          const d = droplets[i];
          d.x += d.vx * dt; d.y += d.vy * dt;
          d.vx *= 0.96; d.vy *= 0.96;
          d.life -= dt * 1.05;
          g.save();
          g.translate(d.x, d.y);
          g.rotate(Math.atan2(d.vy, d.vx));
          g.fillStyle = U.hsl(state === 2 ? 88 : d.h, pr.s, 78, d.life * 0.9);
          g.beginPath();
          g.moveTo(d.r * 1.8 * d.life, 0);
          g.lineTo(0, d.r * 0.7 * d.life);
          g.lineTo(-d.r * 1.2 * d.life, 0);
          g.lineTo(0, -d.r * 0.7 * d.life);
          g.closePath();
          g.fill();
          g.restore();
          if (d.life <= 0) droplets.splice(i, 1);
        }
      });
      return;
    }

    // Sweet-sour (S304) or Bittersweet (S305) interactive balance
    const isSS = mode === 'sweet_sour';
    let bal = 0.5, targetBal = 0.5;
    let inSweetSpot = true;
    const leftLbl = isSS ? '甜' : '苦';
    const rightLbl = isSS ? '酸' : '甜';
    const bar = mountUI(ctx, `
      <span class="ta_lbl">${leftLbl}</span>
      <input class="ta_range" type="range" min="0" max="100" value="50" />
      <span class="ta_lbl">${rightLbl}</span>
      <span class="ta_val">平衡</span>
    `);
    const rng = bar.querySelector('.ta_range');
    const valEl = bar.querySelector('.ta_val');
    const setBal = (v) => {
      targetBal = U.clamp(v, 0, 1);
      rng.value = Math.round(targetBal * 100);
    };
    rng.oninput = () => setBal(rng.value / 100);

    let oL, oR, oHarm;
    if (A.ok) {
      const rev = A.reverb(2.4, 2.2, 0.45);
      oL = A.osc('sine', isSS ? 220 : 110, { gain: 0.04, attack: 0.4, dest: rev });
      oR = A.osc(isSS ? 'triangle' : 'sine', isSS ? 330 : 277.2, { gain: 0.04, attack: 0.4, dest: rev });
      oHarm = A.osc('sine', isSS ? 554.4 : 415.3, { gain: 0.03, attack: 0.5, dest: rev });
    }

    ctx.on('down', (p) => setBal(U.clamp((p.nx - 0.14) / 0.72, 0, 1)));
    ctx.on('move', (p) => { if (p.down) setBal(U.clamp((p.nx - 0.14) / 0.72, 0, 1)); });

    const pts = Array.from({ length: 56 }, (_, i) => ({
      side: i < 28 ? 0 : 1,
      a: (i / 28) * TAU,
      rad: U.rand(0.45, 1.05),
      sz: U.rand(4, 11),
      sp: U.rand(0.45, 1.05),
    }));

    ctx.onFrame((t, dt) => {
      bal = U.lerp(bal, targetBal, Math.min(1, dt * 6));
      const harmony = Math.max(0, 1 - Math.abs(bal - 0.5) * 4.2); // peaks cleanly around 0.5
      const nowSweet = harmony > 0.65;
      if (nowSweet && !inSweetSpot) {
        ctx.caption(isSS ? '甜而不腻 · 酸而利落' : '微苦托底 · 甘甜更显深邃', 1800);
        if (A.ok) A.chord(isSS ? [57, 64, 68, 71] : [48, 55, 63, 67], { midi: true, strum: 0.025, dur: 0.9, release: 0.9, gain: 0.12 });
      }
      inSweetSpot = nowSweet;
      valEl.textContent = harmony > 0.65 ? '黄金平衡' : (bal < 0.5 ? `偏${leftLbl}` : `偏${rightLbl}`);

      if (A.ok && oL && oR && oHarm) {
        const now = A.now();
        oL.gain.gain.setTargetAtTime(0.015 + (1 - bal) * 0.055, now, 0.1);
        oR.gain.gain.setTargetAtTime(0.015 + bal * 0.055, now, 0.1);
        oHarm.gain.gain.setTargetAtTime(0.002 + harmony * 0.045, now, 0.12);
      }

      const w = C.w, h = C.h;
      const F = focal(w, h);
      const bgH = isSS ? U.lerp(30, 68, bal) : U.lerp(24, 38, bal);
      bgSpot(g, w, h, U.hsl(bgH, isSS ? 45 : 32, 10 + harmony * 8), '#070608', F.cx, F.cy, F.r * 2.5);

      // Harmony halo ring
      if (harmony > 0.1) {
        g.beginPath();
        g.arc(F.cx, F.cy, F.r * (1.02 + 0.05 * Math.sin(t * 3)), 0, TAU);
        g.strokeStyle = U.hsl(isSS ? 46 : 36, 90, 72, harmony * 0.55);
        g.lineWidth = 2 + harmony * 4;
        g.stroke();
      }

      // Tilted golden tasting beam
      const tilt = (bal - 0.5) * 0.55;
      const beamLen = F.r * 1.15;
      g.save();
      g.translate(F.cx, F.cy);
      g.rotate(tilt);
      g.strokeStyle = `rgba(255,228,185,${0.25 + harmony * 0.45})`;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-beamLen, 0);
      g.lineTo(beamLen, 0);
      g.stroke();
      g.fillStyle = '#ffd99e';
      g.beginPath();
      g.arc(0, 0, 5 + harmony * 3, 0, TAU);
      g.fill();
      g.restore();

      // Dual-flavor dancing particles
      for (const p of pts) {
        const wgt = p.side === 0 ? (1 - bal) : bal;
        p.a += dt * p.sp * (p.side === 0 ? 1 : -1) * (0.65 + wgt * 1.1);
        const orbitShift = (1 - harmony) * (p.side === 0 ? -F.r * 0.65 : F.r * 0.65);
        const rx = F.r * p.rad * (0.55 + wgt * 0.65);
        const ry = F.r * p.rad * (0.42 + harmony * 0.45);
        const x = F.cx + orbitShift + Math.cos(p.a) * rx;
        const y = F.cy + Math.sin(p.a) * ry;
        const sz = p.sz * (0.55 + wgt * 0.85);

        g.save();
        g.translate(x, y);
        if (isSS) {
          if (p.side === 0) {
            // Sweet: warm honey-peach round orb
            g.fillStyle = U.hsl(32, 90, 62, 0.35 + wgt * 0.55);
            g.beginPath();
            g.arc(0, 0, sz, 0, TAU);
            g.fill();
          } else {
            // Sour: crisp lime-citrine diamond
            g.rotate(p.a * 2);
            g.fillStyle = U.hsl(66, 95, 62, 0.35 + wgt * 0.6);
            g.beginPath();
            g.moveTo(0, -sz * 1.25); g.lineTo(sz * 0.85, 0);
            g.lineTo(0, sz * 1.25); g.lineTo(-sz * 0.85, 0);
            g.closePath();
            g.fill();
          }
        } else {
          if (p.side === 0) {
            // Bitter: deep espresso-cocoa dark velvet ribbon/arc
            g.rotate(p.a);
            g.fillStyle = U.hsl(22, 42, 18, 0.72 + wgt * 0.25);
            g.strokeStyle = U.hsl(28, 65, 42, 0.55);
            g.lineWidth = 1.4;
            g.beginPath();
            g.ellipse(0, 0, sz * 1.6, sz * 0.55, 0, 0, TAU);
            g.fill();
            g.stroke();
          } else {
            // Sweet: luminous golden caramel pearl
            g.fillStyle = U.hsl(40, 92, 68, 0.38 + wgt * 0.55);
            g.beginPath();
            g.arc(0, 0, sz * 0.9, 0, TAU);
            g.fill();
          }
        }
        g.restore();
      }
    });
  });

  /* =======================================================================
   * 4. ta_aftertaste — S308 余韵 (finish), S309 回甘 (huigan)
   * ===================================================================== */
  scene('ta_aftertaste', (ctx) => {
    const mode = ctx.params.mode || 'huigan';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    if (mode === 'huigan') {
      let sipAt = -10;
      let phase2Shown = false;
      const blooms = [];
      const rings = [];
      const rev = A.ok ? A.reverb(3.6, 2.1, 0.6) : null;

      const triggerSip = () => {
        sipAt = ctx.t;
        phase2Shown = false;
        const F = focal(C.w, C.h);
        rings.push({ r: 10, max: F.r * 1.8, a: 0.9, sweet: false });
        ctx.caption('初入口 · 清冽微涩', 1300);
        if (A.ok) {
          // Crisp dry tea entry
          A.pluck(293.7, { gain: 0.2, dur: 1.1, damp: 0.992, bright: 0.75, dest: rev });
          A.pluck(440, { when: 0.09, gain: 0.15, dur: 0.9, damp: 0.99, bright: 0.8, dest: rev });
        }
      };

      ctx.after(260, triggerSip);
      ctx.on('down', triggerSip);

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const dtSip = t - sipAt;
        // Phase 1: 0..1.7s crisp jade astringency; Phase 2: 1.9..7.5s warm golden huigan swell!
        const dryAmt = dtSip >= 0 && dtSip < 2.2 ? Math.sin(U.clamp(dtSip / 1.8, 0, 1) * Math.PI) : 0;
        const sweetAmt = dtSip > 1.8 ? U.smooth(1.8, 3.2, dtSip) * Math.exp(-Math.max(0, dtSip - 3.6) * 0.32) : 0;

        if (dtSip >= 2.05 && !phase2Shown) {
          phase2Shown = true;
          ctx.caption('片刻之后 · 甘甜自喉底回涌', 2600);
          rings.push({ r: 14, max: F.r * 2.5, a: 0.95, sweet: true });
          if (A.ok) {
            // Ascending warm golden pentatonic chime
            [62, 66, 69, 71, 74, 78].forEach((m, i) => {
              A.tone(A.mtof(m), { when: i * 0.16, type: 'sine', attack: 0.04, dur: 1.2, release: 1.8, gain: 0.11, dest: rev });
            });
          }
        }

        if (sweetAmt > 0.12 && Math.random() < sweetAmt * 0.75 && blooms.length < 160) {
          blooms.push({
            x: F.cx + U.rand(-F.r * 0.7, F.r * 0.7),
            y: F.cy + U.rand(-10, F.r * 0.4),
            vy: -U.rand(26, 72), vx: U.rand(-14, 14),
            r: U.rand(3, 12), life: 1,
          });
        }

        bgSpot(g, w, h, U.hsl(U.lerp(156, 42, sweetAmt), U.lerp(28, 62, sweetAmt), 9 + sweetAmt * 11), '#060807', F.cx, F.cy, F.r * 2.4);

        // Celadon teacup rim
        const cupR = F.r * 0.92;
        g.beginPath();
        g.arc(F.cx, F.cy, cupR, 0, TAU);
        const cg = g.createRadialGradient(F.cx, F.cy, 6, F.cx, F.cy, cupR);
        cg.addColorStop(0, U.hsl(U.lerp(152, 44, sweetAmt), U.lerp(36, 85, sweetAmt), U.lerp(26, 54, sweetAmt), 0.85));
        cg.addColorStop(0.72, U.hsl(U.lerp(158, 34, sweetAmt), U.lerp(32, 70, sweetAmt), U.lerp(16, 26, sweetAmt), 0.75));
        cg.addColorStop(1, 'rgba(18,28,24,0.9)');
        g.fillStyle = cg;
        g.fill();
        g.strokeStyle = U.hsl(U.lerp(156, 44, sweetAmt), 45, 68, 0.42);
        g.lineWidth = 2.5;
        g.stroke();

        // Ripples
        for (let i = rings.length - 1; i >= 0; i--) {
          const rp = rings[i];
          rp.r += dt * (rp.sweet ? 62 : 120);
          rp.a *= Math.exp(-dt * (rp.sweet ? 0.55 : 1.5));
          g.beginPath();
          g.arc(F.cx, F.cy, rp.r, 0, TAU);
          g.strokeStyle = rp.sweet ? `rgba(255,216,118,${rp.a * 0.7})` : `rgba(148,210,185,${rp.a * 0.6})`;
          g.lineWidth = rp.sweet ? 3.2 : 1.5;
          g.stroke();
          if (rp.a < 0.02) rings.splice(i, 1);
        }

        // Rising golden honey-sweet orbs
        for (let i = blooms.length - 1; i >= 0; i--) {
          const b = blooms[i];
          b.y += b.vy * dt;
          b.x += (b.vx + Math.sin(t * 2 + i) * 12) * dt;
          b.life -= dt * 0.42;
          const gr = g.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r * 2.1);
          gr.addColorStop(0, `rgba(255,244,188,${b.life * 0.85})`);
          gr.addColorStop(1, 'rgba(255,186,66,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(b.x, b.y, b.r * 2.1, 0, TAU);
          g.fill();
          if (b.life <= 0) blooms.splice(i, 1);
        }

        // Live Taste-Over-Time curve along bottom-right / mid-lower arc (clear of card)
        const tx0 = w >= 860 ? w * 0.48 : w * 0.14;
        const tx1 = w * 0.90;
        const ty0 = h * 0.78;
        g.strokeStyle = 'rgba(255,255,255,0.14)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(tx0, ty0); g.lineTo(tx1, ty0);
        g.stroke();

        // Dryness dip then golden huigan curve
        g.beginPath();
        for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          const sec = u * 7.0;
          const dip = sec < 2.0 ? -Math.sin((sec / 2.0) * Math.PI) * 24 : 0;
          const rise = sec > 1.8 ? U.smooth(1.8, 3.2, sec) * Math.exp(-Math.max(0, sec - 3.6) * 0.35) * 58 : 0;
          const x = U.lerp(tx0, tx1, u);
          const y = ty0 - dip - rise;
          i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        const curveG = g.createLinearGradient(tx0, 0, tx1, 0);
        curveG.addColorStop(0, 'rgba(130,210,180,0.75)');
        curveG.addColorStop(0.28, 'rgba(165,195,180,0.45)');
        curveG.addColorStop(0.5, 'rgba(255,214,112,0.95)');
        curveG.addColorStop(1, 'rgba(255,190,82,0.3)');
        g.strokeStyle = curveG;
        g.lineWidth = 2.5;
        g.stroke();

        // Playhead dot
        const curU = U.clamp(dtSip / 7.0, 0, 1);
        const curY = ty0 - (-dryAmt * 24) - (sweetAmt * 58);
        g.beginPath();
        g.arc(U.lerp(tx0, tx1, curU), curY, 5.5, 0, TAU);
        g.fillStyle = sweetAmt > 0.1 ? '#ffe399' : '#9be0c5';
        g.fill();
      });
      return;
    }

    // mode === 'finish' (S308 余韵)
    let longFinish = true;
    const echoes = [];
    const rev = A.ok ? A.reverb(4.5, 2.0, 0.72) : null;
    const bar = mountUI(ctx, `
      <button class="ta_pill" data-v="0">短促收尾</button>
      <button class="ta_pill ta_on" data-v="1">悠长余韵</button>
    `);
    bar.querySelectorAll('.ta_pill').forEach((b) => {
      b.onclick = () => {
        longFinish = b.dataset.v === '1';
        bar.querySelectorAll('.ta_pill').forEach((x) => x.classList.toggle('ta_on', x === b));
        triggerSip();
      };
    });

    const triggerSip = () => {
      const F = focal(C.w, C.h);
      const count = longFinish ? 6 : 1;
      for (let i = 0; i < count; i++) {
        echoes.push({
          x: F.cx, y: F.cy, r: 12 + i * 16,
          sp: longFinish ? 34 + i * 9 : 140,
          life: 1, decay: longFinish ? 0.13 + i * 0.014 : 1.45,
          hue0: 342, hue1: 38 + i * 5,
          wob: U.rand(0, TAU),
        });
      }
      if (echoes.length > 32) echoes.splice(0, echoes.length - 32);
      ctx.caption(longFinish ? '吞咽之后 · 浆果与木香缓缓绵延' : '一闪即逝 · 毫无留香', 1900);
      if (A.ok) {
        if (longFinish) {
          A.chord([50, 57, 62, 65, 69], { midi: true, strum: 0.05, dur: 1.8, release: 3.4, gain: 0.14, dest: rev });
        } else {
          A.tone(293.7, { dur: 0.18, release: 0.14, gain: 0.14 });
        }
      }
    };
    ctx.after(280, triggerSip);
    ctx.on('down', triggerSip);

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const energy = echoes.reduce((s, e) => s + e.life, 0) * 0.18;
      bgSpot(g, w, h, U.hsl(U.lerp(340, 32, Math.min(1, energy)), 42, 8 + Math.min(10, energy * 6)), '#060507', F.cx, F.cy, F.r * 2.6);

      for (let i = echoes.length - 1; i >= 0; i--) {
        const e = echoes[i];
        e.r += e.sp * dt;
        e.life -= e.decay * dt;
        if (e.life <= 0) { echoes.splice(i, 1); continue; }
        const hCol = U.lerp(e.hue1, e.hue0, e.life);
        g.beginPath();
        for (let k = 0; k <= 64; k++) {
          const a = (k / 64) * TAU;
          const rr = e.r + Math.sin(a * 5 + t * 0.8 + e.wob) * (longFinish ? 14 * (1 - e.life) : 2);
          const px = e.x + Math.cos(a) * rr;
          const py = e.y + Math.sin(a) * rr;
          k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath();
        g.strokeStyle = U.hsl(hCol, 72, 64, e.life * 0.52);
        g.lineWidth = 1.5 + e.life * (longFinish ? 5 : 2);
        g.stroke();
      }
    });
  });

  /* =======================================================================
   * 5. ta_saliva — S310 生津感 (Salivation / Mouthwatering)
   * ===================================================================== */
  scene('ta_saliva', (ctx) => {
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    const beads = Array.from({ length: 70 }, () => ({
      x: U.rand(0.12, 0.92), y: U.rand(0.14, 0.86),
      r: U.rand(2, 9), targetR: U.rand(4, 15), vy: U.rand(4, 18), phase: U.rand(0, TAU),
    }));
    const waves = [];
    let moist = 0.55;
    let lastSnd = -1;

    const wellUp = (x, y, pow = 1) => {
      moist = Math.min(1, moist + 0.25 * pow);
      waves.push({ x, y, r: 8, a: 0.75 });
      for (let i = 0; i < 6; i++) {
        beads.push({
          x: U.clamp((x + U.rand(-90, 90)) / C.w, 0.08, 0.94),
          y: U.clamp((y + U.rand(-90, 90)) / C.h, 0.1, 0.9),
          r: 1.2, targetR: U.rand(5, 16), vy: U.rand(8, 26), phase: U.rand(0, TAU),
        });
      }
      if (beads.length > 130) beads.splice(0, beads.length - 130);
      if (A.ok && ctx.t - lastSnd > 0.12) {
        lastSnd = ctx.t;
        playBubble(A, U.rand(540, 880), 0.11, (x / C.w - 0.5) * 1.2);
        A.tone(clampF(U.rand(980, 1480)), { type: 'sine', attack: 0.005, dur: 0.22, release: 0.35, gain: 0.05 });
      }
    };

    ctx.on('down', (p) => { wellUp(p.x, p.y, 1.3); ctx.caption('微酸轻引 · 津液不断涌出', 1700); });
    ctx.on('move', (p) => { if (Math.hypot(p.vx, p.vy) > 6 && Math.random() < 0.35) wellUp(p.x, p.y, 0.5); });
    ctx.every(1200, () => { const F = focal(C.w, C.h); wellUp(F.cx + U.rand(-60, 60), F.cy + U.rand(-60, 60), 0.45); });

    ctx.onFrame((t, dt) => {
      moist = U.lerp(moist, 0.45, dt * 0.25);
      const w = C.w, h = C.h;
      const F = focal(w, h);
      bgSpot(g, w, h, U.hsl(152, 40, 11 + moist * 7), '#050908', F.cx, F.cy, F.r * 2.5);

      // Glistening green-plum / yuzu fruit centerpiece
      const R = F.r * 0.78;
      const fg = g.createRadialGradient(F.cx - R * 0.28, F.cy - R * 0.28, R * 0.08, F.cx, F.cy, R);
      fg.addColorStop(0, '#dcff9e');
      fg.addColorStop(0.45, '#6ec95a');
      fg.addColorStop(0.85, '#2b6d38');
      fg.addColorStop(1, '#15381f');
      g.beginPath();
      g.arc(F.cx, F.cy, R, 0, TAU);
      g.fillStyle = fg;
      g.fill();

      // Glossy moisture film sheen on plum
      g.beginPath();
      g.ellipse(F.cx - R * 0.3, F.cy - R * 0.3, R * 0.26, R * 0.14, -0.6, 0, TAU);
      g.fillStyle = `rgba(255,255,248,${0.42 + moist * 0.28})`;
      g.fill();

      // Hydration waves
      for (let i = waves.length - 1; i >= 0; i--) {
        const wv = waves[i];
        wv.r += dt * 115;
        wv.a *= Math.exp(-dt * 1.6);
        g.beginPath();
        g.arc(wv.x, wv.y, wv.r, 0, TAU);
        g.strokeStyle = `rgba(182,255,222,${wv.a * 0.42})`;
        g.lineWidth = 2;
        g.stroke();
        if (wv.a < 0.02) waves.splice(i, 1);
      }

      // Welling glistening dew beads
      for (const b of beads) {
        b.r = U.lerp(b.r, b.targetR * (0.7 + moist * 0.5), dt * 2.2);
        b.y += (b.vy * (0.35 + moist) * dt) / h;
        if (b.y > 0.94) { b.y = 0.08; b.x = U.rand(0.1, 0.92); b.r = 1.5; }
        const bx = b.x * w, by = b.y * h;
        const dg = g.createRadialGradient(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.1, bx, by, b.r);
        dg.addColorStop(0, 'rgba(245,255,250,0.85)');
        dg.addColorStop(0.55, 'rgba(165,242,216,0.34)');
        dg.addColorStop(1, 'rgba(110,210,185,0.06)');
        g.fillStyle = dg;
        g.beginPath();
        g.arc(bx, by, b.r, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(235,255,248,0.36)';
        g.lineWidth = 0.9;
        g.stroke();
      }
    });
  });

  /* =======================================================================
   * 6. ta_retronasal — S311 鼻后香 (Retronasal aroma + pinch-nose A/B)
   * ===================================================================== */
  scene('ta_retronasal', (ctx) => {
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    let open = true;
    const plumes = [];
    const blooms = [];
    const rev = A.ok ? A.reverb(2.8, 2.2, 0.55) : null;

    const bar = mountUI(ctx, `
      <button class="ta_pill" data-v="0">捏住鼻子 (仅舌尖)</button>
      <button class="ta_pill ta_on" data-v="1">张开鼻后通道</button>
    `);
    bar.querySelectorAll('.ta_pill').forEach((b) => {
      b.onclick = () => {
        open = b.dataset.v === '1';
        bar.querySelectorAll('.ta_pill').forEach((x) => x.classList.toggle('ta_on', x === b));
        chewSwallow();
      };
    });

    const chewSwallow = () => {
      for (let i = 0; i < 16; i++) {
        plumes.push({ p: -i * 0.035, sp: U.rand(0.55, 0.82), hue: U.rand(18, 330), sz: U.rand(4, 11), off: U.rand(-18, 18), open });
      }
      if (plumes.length > 140) plumes.splice(0, plumes.length - 140);
      ctx.caption(open ? '香气经口鼻升起 · 风味一下打开' : '鼻道闭塞 · 只能尝出单调甜酸', 2000);
      if (A.ok) {
        if (open) {
          A.chord([60, 64, 67, 71, 74, 79], { midi: true, strum: 0.04, dur: 1.3, release: 1.6, gain: 0.14, filter: 'lowpass', freq: 5800, dest: rev });
        } else {
          A.tone(220, { type: 'triangle', filter: 'lowpass', freq: 340, dur: 0.35, release: 0.25, gain: 0.14 });
        }
      }
    };

    ctx.after(350, chewSwallow);
    ctx.every(3200, () => { if (!ctx.pointer.down) chewSwallow(); });
    ctx.on('down', chewSwallow);

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const mouthX = F.cx - F.r * 0.22, mouthY = F.cy + F.r * 0.72;
      const throatX = F.cx + F.r * 0.45, throatY = F.cy + F.r * 0.22;
      const noseX = F.cx + F.r * 0.04, noseY = F.cy - F.r * 0.68;

      bgSpot(g, w, h, open ? 'rgba(62,28,58,0.45)' : 'rgba(28,30,36,0.4)', '#070609', noseX, noseY, F.r * 2.5);

      // Draw graceful S-curve retronasal passage (口 → 咽 → 鼻腔)
      const curvePt = (u) => {
        // Quadratic/cubic-like smooth path from mouth -> throat -> nasal canopy
        const t1 = U.clamp(u * 2, 0, 1), t2 = U.clamp((u - 0.5) * 2, 0, 1);
        if (u < 0.5) {
          return {
            x: U.lerp(mouthX, throatX, U.easeInOut(t1)),
            y: U.lerp(mouthY, throatY, U.easeInOut(t1)) + Math.sin(t1 * Math.PI) * 24,
          };
        }
        return {
          x: U.lerp(throatX, noseX, U.easeInOut(t2)) + Math.sin(t2 * Math.PI) * 32,
          y: U.lerp(throatY, noseY, U.easeInOut(t2)),
        };
      };

      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const pt = curvePt(i / 40);
        i === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y);
      }
      g.strokeStyle = open ? 'rgba(255,196,154,0.22)' : 'rgba(180,185,198,0.14)';
      g.lineWidth = 34;
      g.lineCap = 'round';
      g.stroke();

      g.strokeStyle = open ? 'rgba(255,210,165,0.36)' : 'rgba(170,175,188,0.2)';
      g.lineWidth = 2;
      g.setLineDash([6, 6]);
      g.stroke();
      g.setLineDash([]);

      // Mouth chamber glow
      g.beginPath();
      g.arc(mouthX, mouthY, 34, 0, TAU);
      g.fillStyle = 'rgba(235,126,76,0.26)';
      g.fill();
      g.fillStyle = 'rgba(255,232,210,0.75)';
      g.font = '12px var(--sans)';
      g.textAlign = 'center';
      g.fillText('口腔咀嚼', mouthX, mouthY + 4);

      // Seal indicator when pinched
      if (!open) {
        const mid = curvePt(0.62);
        g.strokeStyle = 'rgba(255,115,115,0.85)';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(mid.x - 22, mid.y - 10);
        g.lineTo(mid.x + 22, mid.y + 10);
        g.stroke();
        g.fillStyle = 'rgba(255,160,160,0.85)';
        g.fillText('通道已阻断', mid.x + 56, mid.y + 4);
      }

      // Upper olfactory canopy halo
      g.beginPath();
      g.arc(noseX, noseY, F.r * 0.62, 0, TAU);
      g.strokeStyle = open ? 'rgba(255,212,244,0.32)' : 'rgba(150,155,165,0.12)';
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = open ? 'rgba(255,235,248,0.78)' : 'rgba(175,180,190,0.4)';
      g.fillText('鼻腔嗅觉 · 鼻后香绽放区', noseX, noseY - F.r * 0.68);

      // Update rising vapor plumes
      for (let i = plumes.length - 1; i >= 0; i--) {
        const pl = plumes[i];
        pl.p += pl.sp * dt;
        if (pl.p < 0) continue;
        const limit = pl.open ? 1.0 : 0.58;
        if (pl.p >= limit) {
          if (pl.open) {
            for (let k = 0; k < 2; k++) {
              const a = U.rand(0, TAU), sp = U.rand(25, 110);
              blooms.push({ x: noseX, y: noseY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: U.rand(6, 22), h: pl.hue, life: 1 });
            }
            if (blooms.length > 160) blooms.splice(0, blooms.length - 160);
          }
          plumes.splice(i, 1);
          continue;
        }
        const pt = curvePt(pl.p);
        const px = pt.x + Math.sin(pl.p * 12 + pl.off) * 9;
        const py = pt.y + Math.cos(pl.p * 10 + pl.off) * 6;
        g.beginPath();
        g.arc(px, py, pl.sz, 0, TAU);
        g.fillStyle = pl.open ? U.hsl(pl.hue, 88, 70, 0.72) : 'rgba(175,180,192,0.38)';
        g.fill();
      }

      // Blooming aromatic canopy petals
      for (let i = blooms.length - 1; i >= 0; i--) {
        const b = blooms[i];
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.vx *= 0.96; b.vy *= 0.96;
        b.life -= dt * 0.42;
        if (b.life <= 0) { blooms.splice(i, 1); continue; }
        const gr = g.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r * (1.8 - b.life * 0.5));
        gr.addColorStop(0, U.hsl(b.h, 92, 74, b.life * 0.65));
        gr.addColorStop(1, U.hsl(b.h, 90, 50, 0));
        g.fillStyle = gr;
        g.beginPath();
        g.arc(b.x, b.y, b.r * (1.8 - b.life * 0.5), 0, TAU);
        g.fill();
      }
    });
  });

  /* =======================================================================
   * 7. ta_complexity — S312 风味层次 (Flavor complexity)
   * ===================================================================== */
  scene('ta_complexity', (ctx) => {
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    const layers = [
      { name: '顶调 · 柑橘白花', h: 52, s: 94, l: 68, midi: 76, reveal: 0 },
      { name: '前调 · 熟成莓果', h: 342, s: 82, l: 60, midi: 71, reveal: 0 },
      { name: '中调 · 焦糖蜂蜜', h: 34, s: 88, l: 56, midi: 67, reveal: 0 },
      { name: '基调 · 烘焙可可', h: 20, s: 66, l: 42, midi: 62, reveal: 0 },
      { name: '尾调 · 雪松烟熏', h: 274, s: 48, l: 48, midi: 55, reveal: 0 },
    ];
    let activeIdx = 0;
    let lastIdx = -1;
    let sipStart = 0;
    const rev = A.ok ? A.reverb(3.0, 2.2, 0.55) : null;

    const chimeLayer = (idx) => {
      if (!A.ok) return;
      const ly = layers[idx];
      A.tone(A.mtof(ly.midi), { type: idx < 2 ? 'sine' : 'triangle', attack: 0.02, dur: 0.9, release: 1.3, gain: 0.12, dest: rev });
    };

    const startSip = () => {
      sipStart = ctx.t;
      layers.forEach((l) => { l.reveal = 0; });
      layers.forEach((l, i) => ctx.after(i * 460 + 100, () => chimeLayer(i)));
    };
    ctx.after(120, startSip);
    ctx.on('down', () => { startSip(); ctx.caption('前调 → 中调 → 尾调 · 依次绽放', 2100); });

    ctx.on('move', (p) => {
      const idx = U.clamp(Math.floor(((p.ny - 0.16) / 0.64) * layers.length), 0, layers.length - 1);
      activeIdx = idx;
      if (idx !== lastIdx) {
        lastIdx = idx;
        chimeLayer(idx);
      }
    });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const dtSip = t - sipStart;
      bgSpot(g, w, h, U.hsl(layers[activeIdx].h, 36, 12), '#060609', F.cx, F.cy, Math.max(w, h) * 0.65);

      const x0 = w >= 860 ? w * 0.16 : w * 0.08;
      const x1 = w * 0.92;
      layers.forEach((ly, idx) => {
        const targetR = U.smooth(idx * 0.42, idx * 0.42 + 0.85, dtSip);
        ly.reveal = U.lerp(ly.reveal, targetR, Math.min(1, dt * 4));
        const isAct = idx === activeIdx;
        const yBase = h * (0.22 + idx * 0.115);

        g.beginPath();
        const steps = 80;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          if (u > ly.reveal) break;
          const x = U.lerp(x0, x1, u);
          const amp = (12 + (isAct ? 14 : 0)) * Math.sin(u * Math.PI);
          const wave = Math.sin(u * (5 + idx * 1.4) - t * (1.1 + idx * 0.15) + idx * 1.7) * amp
            + Math.cos(u * 11 + t * 0.7) * (amp * 0.3);
          const y = yBase + wave;
          i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.strokeStyle = U.hsl(ly.h, ly.s, ly.l, isAct ? 0.92 : 0.42);
        g.lineWidth = isAct ? 6 : 2.6;
        g.lineCap = 'round';
        g.stroke();

        // Layer shimmer orbs along ribbon
        for (let k = 0; k < 5; k++) {
          const u = ((t * 0.08 + k * 0.2 + idx * 0.13) % 1);
          if (u > ly.reveal) continue;
          const x = U.lerp(x0, x1, u);
          const amp = (12 + (isAct ? 14 : 0)) * Math.sin(u * Math.PI);
          const y = yBase + Math.sin(u * (5 + idx * 1.4) - t * (1.1 + idx * 0.15) + idx * 1.7) * amp;
          g.beginPath();
          g.arc(x, y, isAct ? 5.5 : 3, 0, TAU);
          g.fillStyle = U.hsl(ly.h, 95, 80, isAct ? 0.9 : 0.45);
          g.fill();
        }

        // Right-aligned tasteful note label
        if (ly.reveal > 0.25) {
          g.fillStyle = U.hsl(ly.h, 80, 84, (isAct ? 0.96 : 0.48) * ly.reveal);
          g.font = `${isAct ? '600 13px' : '12px'} var(--sans)`;
          g.textAlign = 'right';
          g.fillText(ly.name, x1, yBase - 12);
        }
      });
    });
  });

  /* =======================================================================
   * 8. ta_crisp — S313 清脆, S314 硬脆/嘎嘣脆, S315 酥松, S316 层层酥
   * ===================================================================== */
  scene('ta_crisp', (ctx) => {
    const mode = ctx.params.mode || 'crisp';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    const bites = [];
    const shards = [];
    let flakyLayers = 14;
    let respawnT = 0;
    let wobble = 0;
    const rand = U.seeded(mode.charCodeAt(0) * 97 + mode.length * 13);
    const cookieSpecks = Array.from({ length: 65 }, () => ({ a: rand() * TAU, d: Math.sqrt(rand()) * 0.88, r: 1.5 + rand() * 3.5 }));

    const captions = {
      crisp: ['咔！清脆利落', '干脆利落一断', '清亮脆响！'],
      crunch: ['嘎嘣！结实脆裂', '咔嚓嘎嘣——', '厚实持续脆响'],
      crumbly: ['簌簌化开 · 酥松不费劲', '轻触即散 · 满口酥香'],
      flaky: ['薄层依次剥落', '千层酥皮 · 簌簌掉渣'],
    };

    const doBite = (x, y) => {
      const F = focal(C.w, C.h);
      const R = F.r * 0.95;
      const dx = x - F.cx, dy = y - F.cy;
      const dist = Math.hypot(dx, dy);
      const bx = dist < R * 1.15 ? x : F.cx + U.rand(-R * 0.4, R * 0.4);
      const by = dist < R * 1.15 ? y : F.cy + U.rand(-R * 0.4, R * 0.4);
      const pan = (bx / C.w - 0.5) * 1.1;

      playCrisp(A, mode, pan);
      ctx.caption(U.pick(captions[mode]), 1200);
      wobble = 1;

      if (mode === 'crisp') {
        ctx.shake(5, 110);
        ctx.haptic(15);
        bites.push({ x: (bx - F.cx) / R, y: (by - F.cy) / R, r: U.rand(0.28, 0.42) });
        for (let i = 0; i < 16; i++) {
          const a = U.rand(0, TAU), sp = U.rand(120, 380);
          shards.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, rot: U.rand(0, TAU), vr: U.rand(-12, 12), sz: U.rand(6, 16), life: 1, kind: 'tri', h: 42 });
        }
      } else if (mode === 'crunch') {
        ctx.shake(11, 210);
        ctx.haptic([24, 18, 22]);
        bites.push({ x: (bx - F.cx) / R, y: (by - F.cy) / R, r: U.rand(0.3, 0.46) });
        for (let i = 0; i < 24; i++) {
          const a = U.rand(0, TAU), sp = U.rand(90, 320);
          shards.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 110, rot: U.rand(0, TAU), vr: U.rand(-9, 9), sz: U.rand(7, 19), life: 1.2, kind: 'chunk', h: 28, bounce: true });
        }
      } else if (mode === 'crumbly') {
        ctx.shake(2, 80);
        bites.push({ x: (bx - F.cx) / R, y: (by - F.cy) / R, r: U.rand(0.32, 0.48) });
        for (let i = 0; i < 65; i++) {
          const a = U.rand(0, TAU), sp = U.rand(20, 140);
          shards.push({ x: bx + U.rand(-24, 24), y: by + U.rand(-24, 24), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, rot: 0, vr: 0, sz: U.rand(2, 5.5), life: 1.4, kind: 'crumb', h: 39 });
        }
      } else if (mode === 'flaky') {
        ctx.shake(4, 120);
        flakyLayers = Math.max(0, flakyLayers - 2);
        for (let i = 0; i < 28; i++) {
          const a = U.rand(-Math.PI, 0), sp = U.rand(45, 210);
          shards.push({
            x: bx + U.rand(-45, 45), y: by + U.rand(-25, 25),
            vx: Math.cos(a) * sp + U.rand(-40, 40), vy: Math.sin(a) * sp - 40,
            rot: U.rand(0, TAU), vr: U.rand(-5, 5), sz: U.rand(10, 24), life: 1.8, kind: 'flake', h: 36 + U.rand(-4, 8),
          });
        }
        if (flakyLayers <= 1) respawnT = 1.4;
      }

      if (mode !== 'flaky' && bites.length >= 6) respawnT = 1.3;
    };

    ctx.on('down', (p) => doBite(p.x, p.y));
    ctx.on('move', (p) => { if (p.down && mode === 'flaky' && Math.hypot(p.vx, p.vy) > 16 && Math.random() < 0.25) doBite(p.x, p.y); });

    ctx.onFrame((t, dt) => {
      if (respawnT > 0) {
        respawnT -= dt;
        if (respawnT <= 0) { bites.length = 0; flakyLayers = 14; }
      }
      wobble *= Math.exp(-dt * 12);
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const R = F.r * 0.95;
      const bgH = mode === 'crisp' ? 42 : mode === 'crunch' ? 24 : mode === 'crumbly' ? 36 : 32;
      bgSpot(g, w, h, U.hsl(bgH, 42, 13), '#070606', F.cx, F.cy, R * 2.6);

      // Draw food centerpiece
      g.save();
      g.translate(F.cx, F.cy + Math.sin(t * 1.8) * 3);
      g.scale(1 + wobble * 0.04, 1 - wobble * 0.04);

      if (mode === 'flaky') {
        // Croissant / mille-feuille cross-section: concentric curved buttery pastry sheets
        for (let i = 0; i < flakyLayers; i++) {
          const frac = (i + 1) / 14;
          const rx = R * (0.28 + frac * 0.98);
          const ry = R * (0.16 + frac * 0.62);
          g.beginPath();
          g.ellipse(0, (1 - frac) * 14, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95);
          g.strokeStyle = U.hsl(34 + (i % 3) * 4, 82, 42 + frac * 26, 0.92);
          g.lineWidth = 4.5 + (i % 2) * 2;
          g.lineCap = 'round';
          g.stroke();

          // Airy honeycomb pocket highlight beneath each sheet
          g.beginPath();
          g.ellipse(0, (1 - frac) * 14 + 4, rx * 0.94, ry * 0.92, 0, Math.PI * 1.08, Math.PI * 1.92);
          g.strokeStyle = 'rgba(255,235,180,0.22)';
          g.lineWidth = 1.4;
          g.stroke();
        }
        // Golden baked underside base
        if (flakyLayers > 0) {
          g.beginPath();
          g.ellipse(0, 26, R * (0.3 + (flakyLayers / 14) * 0.88), R * 0.22, 0, 0, Math.PI);
          g.fillStyle = '#8b4d16';
          g.fill();
        }
      } else {
        // Draw crisp chip / crunchy brittle / crumbly shortbread with bite-cutouts!
        const drawShape = () => {
          g.beginPath();
          if (mode === 'crisp') {
            // Curved saddle potato chip / wafer
            g.ellipse(0, 0, R * 1.1, R * 0.78, -0.18, 0, TAU);
          } else if (mode === 'crunch') {
            // Chunky faceted almond brittle slab
            const pts = [[-1, -0.58], [-0.35, -0.78], [0.52, -0.68], [1.05, -0.15], [0.88, 0.62], [0.1, 0.78], [-0.82, 0.56], [-1.05, 0.05]];
            pts.forEach(([px, py], i) => i === 0 ? g.moveTo(px * R, py * R) : g.lineTo(px * R, py * R));
            g.closePath();
          } else {
            // Thick round sandy shortbread cookie
            g.arc(0, 0, R * 0.94, 0, TAU);
          }
        };

        drawShape();
        const fg = g.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.08, 0, 0, R * 1.15);
        if (mode === 'crisp') {
          fg.addColorStop(0, '#ffe89c'); fg.addColorStop(0.65, '#e8a838'); fg.addColorStop(1, '#a96214');
        } else if (mode === 'crunch') {
          fg.addColorStop(0, '#e3943c'); fg.addColorStop(0.55, '#a85618'); fg.addColorStop(1, '#58250a');
        } else {
          fg.addColorStop(0, '#f7dfb0'); fg.addColorStop(0.7, '#d9ab64'); fg.addColorStop(1, '#9e6c32');
        }
        g.fillStyle = fg;
        g.fill();
        g.strokeStyle = mode === 'crisp' ? 'rgba(255,248,205,0.65)' : 'rgba(255,215,150,0.35)';
        g.lineWidth = mode === 'crisp' ? 2.5 : 3.5;
        g.stroke();

        // Surface texture accents
        g.save();
        drawShape();
        g.clip();
        if (mode === 'crisp') {
          // Thin translucent crisp highlight curve
          g.beginPath();
          g.ellipse(-R * 0.2, -R * 0.22, R * 0.65, R * 0.25, -0.25, 0, TAU);
          g.fillStyle = 'rgba(255,255,230,0.22)';
          g.fill();
        } else if (mode === 'crunch') {
          // Embedded roasted almond shards & caramel gloss
          for (let i = 0; i < 12; i++) {
            const sp = cookieSpecks[i];
            g.save();
            g.translate(Math.cos(sp.a) * sp.d * R * 0.85, Math.sin(sp.a) * sp.d * R * 0.65);
            g.rotate(sp.a);
            g.fillStyle = '#f6dfba';
            g.beginPath();
            g.ellipse(0, 0, 14, 7, 0, 0, TAU);
            g.fill();
            g.restore();
          }
        } else {
          // Crumbly shortbread sandy granules & baked fissures
          for (const sp of cookieSpecks) {
            g.fillStyle = 'rgba(130,78,24,0.35)';
            g.beginPath();
            g.arc(Math.cos(sp.a) * sp.d * R * 0.9, Math.sin(sp.a) * sp.d * R * 0.9, sp.r, 0, TAU);
            g.fill();
          }
          g.strokeStyle = 'rgba(120,66,20,0.35)';
          g.lineWidth = 1.5;
          for (let k = 0; k < 5; k++) {
            const a = k * 1.25 + 0.3;
            g.beginPath();
            g.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2);
            g.lineTo(Math.cos(a + 0.12) * R * 0.78, Math.sin(a + 0.12) * R * 0.78);
            g.stroke();
          }
        }
        g.restore();

        // Carve crisp bite marks cleanly in dark backdrop color
        for (const b of bites) {
          g.beginPath();
          g.arc(b.x * R, b.y * R, b.r * R, 0, TAU);
          g.fillStyle = '#090706';
          g.fill();
          g.strokeStyle = mode === 'crumbly' ? 'rgba(246,214,158,0.45)' : 'rgba(255,235,175,0.65)';
          g.lineWidth = mode === 'crunch' ? 3 : 1.6;
          g.stroke();
        }
      }
      g.restore();

      // Update & draw flying shards / crumbs / fluttering flakes
      const floorY = h * 0.86;
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        const grav = s.kind === 'flake' ? 95 : s.kind === 'crumb' ? 240 : 540;
        s.vy += grav * dt;
        if (s.kind === 'flake') {
          s.vx += Math.sin(t * 7 + i) * 160 * dt;
          s.vx *= 0.96; s.vy *= 0.96;
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.rot += s.vr * dt;
        if (s.bounce && s.y > floorY) { s.y = floorY; s.vy *= -0.38; s.vx *= 0.72; }
        s.life -= dt * (s.kind === 'flake' ? 0.45 : 0.75);
        if (s.life <= 0) { shards.splice(i, 1); continue; }

        g.save();
        g.translate(s.x, s.y);
        g.rotate(s.rot);
        const a = Math.min(1, s.life);
        if (s.kind === 'tri') {
          g.fillStyle = U.hsl(s.h, 88, 68, a);
          g.beginPath();
          g.moveTo(s.sz, 0); g.lineTo(-s.sz * 0.7, s.sz * 0.6); g.lineTo(-s.sz * 0.5, -s.sz * 0.7);
          g.closePath(); g.fill();
        } else if (s.kind === 'chunk') {
          g.fillStyle = U.hsl(s.h, 76, 48, a);
          g.fillRect(-s.sz * 0.5, -s.sz * 0.4, s.sz, s.sz * 0.8);
        } else if (s.kind === 'crumb') {
          g.fillStyle = U.hsl(s.h, 78, 72, a);
          g.beginPath(); g.arc(0, 0, s.sz, 0, TAU); g.fill();
        } else {
          // Paper-thin translucent golden pastry flake
          g.fillStyle = U.hsl(s.h, 86, 66, a * 0.86);
          g.beginPath();
          g.ellipse(0, 0, s.sz, s.sz * 0.28, 0, 0, TAU);
          g.fill();
        }
        g.restore();
      }
    });
  });

  /* =======================================================================
   * 9. ta_soft_bite — S317 柔嫩, S318 滑嫩, S323 蓬松, S324 绵密
   * ===================================================================== */
  scene('ta_soft_bite', (ctx) => {
    const mode = ctx.params.mode || 'tender';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    let lastSnd = -1;

    if (mode === 'tender' || mode === 'silky_tender') {
      const isSilky = mode === 'silky_tender';
      const cuts = [];
      let shimmer = 0;
      const ripples = [];

      const triggerCut = (x, y) => {
        cuts.push({ x, y, open: 0, life: 1 });
        if (cuts.length > 7) cuts.shift();
        ripples.push({ x, y, r: 8, a: 0.7 });
        ctx.caption(isSilky ? '入口即滑 · 嫩若凝脂' : '肌理细柔 · 一咬即断', 1400);
        if (A.ok) {
          if (isSilky) {
            A.tone(420, { glide: 680, glideTime: 0.22, dur: 0.26, release: 0.35, gain: 0.13 });
          } else {
            A.click({ noise: 'pink', filter: 'lowpass', freq: 520, dur: 0.09, gain: 0.16 });
            A.tone(246, { type: 'sine', dur: 0.35, release: 0.45, gain: 0.11 });
          }
        }
      };

      ctx.on('down', (p) => triggerCut(p.x, p.y));
      ctx.on('move', (p) => {
        const spd = Math.hypot(p.vx, p.vy);
        if (spd > 4) {
          shimmer = Math.min(1, shimmer + spd * 0.015);
          if (isSilky && ctx.t - lastSnd > 0.14 && A.ok) {
            lastSnd = ctx.t;
            ripples.push({ x: p.x, y: p.y, r: 6, a: 0.55 });
            A.tone(clampF(340 + p.nx * 360), { type: 'sine', attack: 0.02, dur: 0.18, release: 0.22, gain: 0.065 });
          }
        }
      });

      ctx.onFrame((t, dt) => {
        shimmer *= Math.exp(-dt * 2.5);
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const rx = F.r * 1.15, ry = F.r * 0.78;
        bgSpot(g, w, h, isSilky ? 'rgba(68,58,34,0.45)' : 'rgba(66,28,32,0.45)', '#070607', F.cx, F.cy, F.r * 2.5);

        g.save();
        g.beginPath();
        g.ellipse(F.cx, F.cy, rx, ry, 0, 0, TAU);
        const cg = g.createRadialGradient(F.cx - rx * 0.28, F.cy - ry * 0.3, 12, F.cx, F.cy, rx * 1.15);
        if (isSilky) {
          // Steamed egg custard / silken tofu gloss
          cg.addColorStop(0, '#fff7dc'); cg.addColorStop(0.55, '#f2d89b'); cg.addColorStop(1, '#a9854a');
        } else {
          // Tender rose-coral fillet cushion
          cg.addColorStop(0, '#f8b9b4'); cg.addColorStop(0.55, '#d1716c'); cg.addColorStop(1, '#6f2e32');
        }
        g.fillStyle = cg;
        g.fill();
        g.clip();

        if (!isSilky) {
          // Delicate fine muscle fibers gently parting at click/pointer
          for (let i = -14; i <= 14; i++) {
            const y0 = F.cy + (i / 14) * ry;
            g.beginPath();
            for (let s = 0; s <= 40; s++) {
              const x = F.cx - rx + (s / 40) * rx * 2;
              let dy = 0;
              for (const c of cuts) {
                const dx = x - c.x, ddy = y0 - c.y;
                const d = Math.hypot(dx, ddy);
                if (d < 85) dy += Math.sign(ddy || 1) * (1 - d / 85) * 26 * c.open;
              }
              const px = x, py = y0 + dy + Math.sin(s * 0.3 + t) * 1.8;
              s === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
            }
            g.strokeStyle = 'rgba(255,235,230,0.22)';
            g.lineWidth = 1.6;
            g.stroke();
          }
        } else {
          // Frictionless liquid-gloss specular glide highlight
          const hx = U.lerp(F.cx - rx * 0.25, ctx.pointer.x, ctx.pointer.moved ? 0.35 : 0);
          const hy = U.lerp(F.cy - ry * 0.25, ctx.pointer.y, ctx.pointer.moved ? 0.35 : 0);
          const sg = g.createRadialGradient(hx, hy, 4, hx, hy, rx * 0.65);
          sg.addColorStop(0, `rgba(255,255,250,${0.55 + shimmer * 0.25})`);
          sg.addColorStop(1, 'rgba(255,255,250,0)');
          g.fillStyle = sg;
          g.fillRect(F.cx - rx, F.cy - ry, rx * 2, ry * 2);

          for (let i = ripples.length - 1; i >= 0; i--) {
            const rp = ripples[i];
            rp.r += dt * 110; rp.a *= Math.exp(-dt * 2.2);
            g.beginPath(); g.arc(rp.x, rp.y, rp.r, 0, TAU);
            g.strokeStyle = `rgba(255,252,235,${rp.a * 0.55})`;
            g.lineWidth = 2.5; g.stroke();
            if (rp.a < 0.02) ripples.splice(i, 1);
          }
        }

        // Parting cuts
        for (let i = cuts.length - 1; i >= 0; i--) {
          const c = cuts[i];
          c.open = U.lerp(c.open, 1, dt * 6);
          c.life -= dt * 0.25;
          g.beginPath();
          g.ellipse(c.x, c.y, 18 * c.open, 7 * c.open, -0.3, 0, TAU);
          g.fillStyle = isSilky ? `rgba(175,132,68,${c.life * 0.55})` : `rgba(110,36,42,${c.life * 0.6})`;
          g.fill();
          if (c.life <= 0) cuts.splice(i, 1);
        }
        g.restore();
      });
      return;
    }

    if (mode === 'airy') {
      // S323 蓬松 (Japanese soufflé / aerated sponge)
      let squash = 0, sqV = 0;
      const pores = Array.from({ length: 48 }, () => ({
        x: U.rand(-0.82, 0.82), y: U.rand(-0.62, 0.72), r: U.rand(4, 15),
      }));
      const puffs = [];

      const releaseAir = (x, y, n = 10) => {
        for (let i = 0; i < n; i++) {
          puffs.push({ x: x + U.rand(-55, 55), y: y + U.rand(-20, 20), vy: -U.rand(35, 95), r: U.rand(4, 13), life: 1 });
        }
        if (A.ok) {
          A.click({ noise: 'pink', filter: 'bandpass', freq: 1850, q: 0.7, dur: 0.14, gain: 0.14 });
          A.tone(523, { type: 'sine', glide: 659, glideTime: 0.25, dur: 0.3, release: 0.4, gain: 0.08 });
        }
      };

      ctx.on('down', (p) => {
        sqV += 2.6;
        releaseAir(p.x, p.y, 14);
        ctx.caption('满布轻盈气孔 · 一压呼气回蓬', 1600);
      });
      ctx.on('up', () => { sqV -= 1.8; });

      ctx.onFrame((t, dt) => {
        const targetSq = ctx.pointer.down ? 0.36 : 0;
        sqV += ((targetSq - squash) * 26 - sqV * 4.5) * dt;
        squash = U.clamp(squash + sqV * dt, -0.14, 0.46);

        const w = C.w, h = C.h;
        const F = focal(w, h);
        const bw = F.r * 1.12 * (1 + squash * 0.28);
        const bh = F.r * 0.88 * (1 - squash * 0.45);
        const by = F.cy + F.r * 0.35;

        bgSpot(g, w, h, 'rgba(72,56,34,0.42)', '#080706', F.cx, F.cy, F.r * 2.5);

        // Soft billowing soufflé body
        g.save();
        g.beginPath();
        g.moveTo(F.cx - bw, by);
        g.bezierCurveTo(F.cx - bw * 1.05, by - bh * 1.55, F.cx + bw * 1.05, by - bh * 1.55, F.cx + bw, by);
        g.quadraticCurveTo(F.cx, by + bh * 0.26, F.cx - bw, by);
        g.closePath();
        const sg = g.createLinearGradient(F.cx, by - bh * 1.3, F.cx, by + 20);
        sg.addColorStop(0, '#e39e45');
        sg.addColorStop(0.24, '#ffefc8');
        sg.addColorStop(1, '#f0d399');
        g.fillStyle = sg;
        g.fill();
        g.clip();

        // Visible buoyant air pores
        for (const p of pores) {
          const px = F.cx + p.x * bw * 0.88;
          const py = by - bh * 0.62 + p.y * bh * 0.62;
          g.beginPath();
          g.ellipse(px, py, p.r * (1 + squash * 0.3), p.r * (1 - squash * 0.48), 0, 0, TAU);
          g.fillStyle = 'rgba(255,252,240,0.46)';
          g.fill();
          g.strokeStyle = 'rgba(196,144,72,0.28)';
          g.lineWidth = 1;
          g.stroke();
        }
        g.restore();

        // Escaping airy puffs
        for (let i = puffs.length - 1; i >= 0; i--) {
          const pf = puffs[i];
          pf.y += pf.vy * dt;
          pf.x += Math.sin(t * 4 + i) * 16 * dt;
          pf.life -= dt * 0.85;
          g.beginPath();
          g.arc(pf.x, pf.y, pf.r * (1.4 - pf.life * 0.4), 0, TAU);
          g.strokeStyle = `rgba(255,246,225,${pf.life * 0.45})`;
          g.lineWidth = 1.4;
          g.stroke();
          if (pf.life <= 0) puffs.splice(i, 1);
        }
      });
      return;
    }

    // mode === 'dense' (S324 绵密 — dense velvet cheesecake / ganache)
    const trail = [];
    const fineCells = Array.from({ length: 420 }, () => ({ x: U.rand(-1, 1), y: U.rand(-1, 1), l: U.rand(72, 88) }));
    let pad;
    if (A.ok) {
      const lp = A.filter('lowpass', 420, 0.8);
      pad = A.osc('triangle', 146.8, { gain: 0.04, attack: 0.5, dest: lp });
      A.osc('sine', 220, { gain: 0.032, attack: 0.7, dest: lp });
    }
    ctx.on('move', (p) => {
      if (Math.hypot(p.vx, p.vy) > 2) {
        trail.push({ x: p.x, y: p.y, r: p.down ? 30 : 20, life: 1 });
        if (trail.length > 90) trail.shift();
        if (A.ok && ctx.t - lastSnd > 0.14) {
          lastSnd = ctx.t;
          A.tone(clampF(170 + (1 - p.ny) * 120), { type: 'sine', filter: 'lowpass', freq: 520, attack: 0.03, dur: 0.28, release: 0.4, gain: 0.07 });
        }
      }
    });
    ctx.on('down', (p) => {
      trail.push({ x: p.x, y: p.y, r: 34, life: 1 });
      ctx.caption('细腻无孔 · 密密贴合舌面', 1600);
    });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const rx = F.r * 1.12, ry = F.r * 0.88;
      bgSpot(g, w, h, 'rgba(64,46,28,0.45)', '#070606', F.cx, F.cy, F.r * 2.5);

      g.save();
      g.beginPath();
      g.roundRect ? g.roundRect(F.cx - rx, F.cy - ry, rx * 2, ry * 2, 34) : g.rect(F.cx - rx, F.cy - ry, rx * 2, ry * 2);
      const dg = g.createLinearGradient(F.cx - rx, F.cy - ry, F.cx + rx, F.cy + ry);
      dg.addColorStop(0, '#f5e2c1');
      dg.addColorStop(0.5, '#e3c089');
      dg.addColorStop(1, '#b88852');
      g.fillStyle = dg;
      g.fill();
      g.strokeStyle = '#6f3d16'; // caramelized Basque crust edge
      g.lineWidth = 8;
      g.stroke();
      g.clip();

      // Ultra-fine densely packed micro-cells
      for (const c of fineCells) {
        g.fillStyle = U.hsl(38, 62, c.l, 0.28);
        g.fillRect(F.cx + c.x * rx, F.cy + c.y * ry, 2.5, 2.5);
      }

      // Plush velvety carved spoon-trench that slowly heals
      for (let i = trail.length - 1; i >= 0; i--) {
        const tr = trail[i];
        tr.life -= dt * 0.16;
        if (tr.life <= 0) { trail.splice(i, 1); continue; }
        const gr = g.createRadialGradient(tr.x - 4, tr.y - 4, 2, tr.x, tr.y, tr.r);
        gr.addColorStop(0, `rgba(176,126,68,${tr.life * 0.42})`);
        gr.addColorStop(0.7, `rgba(255,244,218,${tr.life * 0.25})`);
        gr.addColorStop(1, 'rgba(255,244,218,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(tr.x, tr.y, tr.r, 0, TAU);
        g.fill();
      }
      g.restore();
      if (A.ok && pad) pad.gain.gain.setTargetAtTime(0.032 + Math.min(0.04, trail.length * 0.0008), A.now(), 0.2);
    });
  });

  /* =======================================================================
   * 10. ta_chew — S319 软糯, S320 Q弹, S321 筋道, S322 弹牙
   * ===================================================================== */
  scene('ta_chew', (ctx) => {
    const mode = ctx.params.mode || 'qtan';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    if (mode === 'glutinous' || mode === 'qtan') {
      const isQ = mode === 'qtan';
      const N = 32;
      const nodes = Array.from({ length: N }, (_, i) => {
        const a = (i / N) * TAU;
        return { a, off: 0, v: 0 };
      });
      let pullX = 0, pullY = 0, pullVX = 0, pullVY = 0;
      let grabbing = false;
      let squash = 0, squashV = 0;

      ctx.on('down', (p) => {
        grabbing = true;
        if (isQ) {
          squashV += 4.2;
          nodes.forEach((n) => { n.v += U.rand(-180, 180); });
          playBoing(A, 165, (p.nx - 0.5) * 0.8);
          ctx.haptic([14, 20, 10]);
          ctx.caption('弹性十足 · 咬下立刻回弹', 1400);
        } else {
          ctx.caption('软绵微黏 · 温柔拉丝包裹', 1500);
          if (A.ok) A.tone(160, { type: 'sine', glide: 130, glideTime: 0.35, dur: 0.4, release: 0.45, gain: 0.12 });
        }
      });
      ctx.on('up', () => {
        grabbing = false;
        if (isQ) {
          squashV -= 5.8;
          nodes.forEach((n, i) => { n.v += Math.cos(i * 0.8) * 260; });
          playBoing(A, 210);
          ctx.haptic(18);
        } else if (A.ok) {
          A.tone(145, { type: 'sine', glide: 185, glideTime: 0.45, dur: 0.4, release: 0.5, gain: 0.09 });
        }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const R = F.r * 0.82;
        bgSpot(g, w, h, isQ ? 'rgba(84,48,18,0.48)' : 'rgba(62,56,52,0.38)', '#070607', F.cx, F.cy, R * 2.8);

        if (grabbing) {
          const dx = U.clamp(ctx.pointer.x - F.cx, -R * 1.9, R * 1.9);
          const dy = U.clamp(ctx.pointer.y - F.cy, -R * 1.6, R * 1.6);
          pullX = U.lerp(pullX, dx, Math.min(1, dt * (isQ ? 12 : 6)));
          pullY = U.lerp(pullY, dy, Math.min(1, dt * (isQ ? 12 : 6)));
          pullVX = pullVY = 0;
        } else {
          // Spring physics: Q弹 = stiff + underdamped bounce; 软糯 = slow sticky viscous recoil
          const kSpring = isQ ? 115 : 14;
          const damp = isQ ? 3.2 : 6.2;
          pullVX += (-pullX * kSpring - pullVX * damp) * dt;
          pullVY += (-pullY * kSpring - pullVY * damp) * dt;
          pullX += pullVX * dt; pullY += pullVY * dt;
        }

        const sqT = (grabbing && isQ) ? 0.34 : 0;
        squashV += ((sqT - squash) * (isQ ? 95 : 18) - squashV * (isQ ? 3.0 : 5.5)) * dt;
        squash = U.clamp(squash + squashV * dt, -0.32, 0.42);

        // Ring harmonic wobble
        for (let i = 0; i < N; i++) {
          const n = nodes[i];
          const left = nodes[(i - 1 + N) % N].off;
          const right = nodes[(i + 1) % N].off;
          const f = -n.off * (isQ ? 85 : 22) + (left + right - 2 * n.off) * (isQ ? 65 : 20);
          n.v += (f - n.v * (isQ ? 2.6 : 6.5)) * dt;
          n.off += n.v * dt;
        }

        // Compute organic deformable contour
        const pts = nodes.map((n) => {
          const cx = Math.cos(n.a), sy = Math.sin(n.a);
          const pullMag = Math.hypot(pullX, pullY);
          const pullAng = Math.atan2(pullY, pullX);
          const align = Math.max(0, Math.cos(n.a - pullAng));
          // Mochi stretches into a sticky taffy neck; Qtan shifts & bulges elastically
          const stretch = isQ ? Math.pow(align, 2) * pullMag * 0.45 : Math.pow(align, 3.2) * pullMag * 0.96;
          const rCur = R + n.off * 0.14 + stretch + Math.sin(t * (isQ ? 3.6 : 1.3) + n.a * 2) * (isQ ? 3.5 : 2);
          const sx = 1 + squash * 0.48, sy2 = 1 - squash * 0.38;
          return {
            x: F.cx + pullX * (isQ ? 0.25 : 0.12) + cx * rCur * sx,
            y: F.cy + pullY * (isQ ? 0.25 : 0.12) + sy * rCur * sy2,
          };
        });

        g.beginPath();
        for (let i = 0; i < N; i++) {
          const p0 = pts[i], p1 = pts[(i + 1) % N];
          const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5;
          i === 0 ? g.moveTo(mx, my) : g.quadraticCurveTo(p0.x, p0.y, mx, my);
        }
        g.closePath();

        const cg = g.createRadialGradient(F.cx - R * 0.3, F.cy - R * 0.3, R * 0.08, F.cx, F.cy, R * 1.45);
        if (isQ) {
          // Glossy translucent caramel boba / amber pudding jewel
          cg.addColorStop(0, '#ffe39c');
          cg.addColorStop(0.36, '#e58e26');
          cg.addColorStop(0.78, '#7a330c');
          cg.addColorStop(1, '#2f1104');
        } else {
          // Warm snowy-ivory dusted mochi
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.6, '#f4ede0');
          cg.addColorStop(1, '#cbbba4');
        }
        g.fillStyle = cg;
        g.fill();
        g.strokeStyle = isQ ? 'rgba(255,222,150,0.45)' : 'rgba(255,250,242,0.5)';
        g.lineWidth = 2;
        g.stroke();

        // Specular highlight
        g.beginPath();
        g.ellipse(F.cx + pullX * 0.2 - R * 0.28, F.cy + pullY * 0.2 - R * 0.32, R * (isQ ? 0.24 : 0.34), R * (isQ ? 0.12 : 0.18), -0.55, 0, TAU);
        g.fillStyle = isQ ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.34)';
        g.fill();
      });
      return;
    }

    if (mode === 'chewy') {
      // S321 筋道 — hand-pulled golden udon/ramen strands with tensile resilience
      const strands = Array.from({ length: 6 }, (_, i) => ({
        off: (i - 2.5) * 24,
        disp: 0, vel: 0,
      }));
      let chews = 0;
      let pulling = false;

      const twang = (power = 1) => {
        chews++;
        strands.forEach((s, i) => { s.vel += (i % 2 ? 1 : -1) * 320 * power; });
        if (A.ok) {
          A.pluck(clampF(128 + (chews % 5) * 18), { gain: 0.22, dur: 0.9, damp: 0.992, bright: 0.35 });
          A.thump({ freq: 110, to: 52, dur: 0.12, gain: 0.18, click: false });
        }
        ctx.caption(chews > 3 ? `第 ${chews} 口 · 越嚼越有韧劲麦香` : '富有韧劲 · 回弹有力', 1400);
      };

      ctx.on('down', () => { pulling = true; });
      ctx.on('up', () => { if (pulling) { pulling = false; twang(1.2); } });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        bgSpot(g, w, h, U.hsl(36, 42, 10 + Math.min(8, chews * 1.1)), '#070606', F.cx, F.cy, F.r * 2.5);

        const x0 = F.cx - F.r * 1.45, x1 = F.cx + F.r * 1.45;
        const pullDy = pulling ? U.clamp(ctx.pointer.y - F.cy, -120, 120) : 0;

        strands.forEach((s, i) => {
          if (pulling) {
            s.disp = U.lerp(s.disp, pullDy * (0.85 + (i % 3) * 0.08), dt * 10);
            s.vel = 0;
          } else {
            s.vel += (-s.disp * 135 - s.vel * 5.2) * dt;
            s.disp += s.vel * dt;
          }
          const tension = U.clamp(Math.abs(s.disp) / 95, 0, 1);
          const yBase = F.cy + s.off;

          g.beginPath();
          g.moveTo(x0, yBase);
          g.quadraticCurveTo(F.cx, yBase + s.disp * 1.35 + Math.sin(t * 2 + i) * 4, x1, yBase);
          g.strokeStyle = U.hsl(42 - tension * 8, 72 + tension * 22, 74 - tension * 10, 0.92);
          g.lineWidth = 14 - tension * 3.5;
          g.lineCap = 'round';
          g.stroke();

          // Glossy wheat sheen along strand
          g.beginPath();
          g.moveTo(x0, yBase - 3);
          g.quadraticCurveTo(F.cx, yBase + s.disp * 1.35 - 3, x1, yBase - 3);
          g.strokeStyle = `rgba(255,252,235,${0.4 + tension * 0.35})`;
          g.lineWidth = 3;
          g.stroke();
        });
      });
      return;
    }

    // mode === 'aldente' (S322 弹牙 — soft cooked rim + firm golden al-dente core yield)
    let depth = 0; // 0..1 bite progress
    let snapped = false;
    let snapAnim = 0;
    let pressing = false;

    ctx.on('down', () => {
      if (snapped) { depth = 0; snapped = false; snapAnim = 0; }
      pressing = true;
    });
    ctx.on('up', () => { pressing = false; });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const R = F.r * 0.88;
      bgSpot(g, w, h, 'rgba(72,56,22,0.42)', '#070606', F.cx, F.cy, R * 2.6);

      if (pressing && !snapped) {
        // Soft outer layer moves smoothly; hitting core (0.48..0.72) gives tactile al-dente resistance!
        const speed = (depth > 0.44 && depth < 0.72) ? 0.38 : 1.15;
        depth = Math.min(1, depth + speed * dt);
        if (depth >= 0.76) {
          snapped = true;
          depth = 1;
          snapAnim = 1;
          ctx.shake(6, 130);
          ctx.haptic([12, 16, 22]);
          ctx.caption('穿破微弹内芯 · 恰到好处弹牙！', 1800);
          if (A.ok) {
            A.click({ freq: 2400, q: 2.0, dur: 0.032, gain: 0.34 });
            playBoing(A, 250);
          }
        }
      } else if (!pressing && !snapped) {
        depth = Math.max(0, depth - dt * 1.4);
      } else if (snapped) {
        snapAnim = Math.max(0, snapAnim - dt * 0.7);
      }

      const split = snapped ? (1 - snapAnim) * 28 + 20 : 0;
      const compress = (!snapped && depth > 0.44) ? (depth - 0.44) * 32 : 0;

      // Draw pasta cross-section halves (outer translucent cooked gold + bright inner al-dente core)
      [-1, 1].forEach((side) => {
        g.save();
        g.translate(F.cx + side * split, F.cy);
        g.beginPath();
        g.arc(0, 0, R, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
        g.closePath();
        const og = g.createRadialGradient(0, 0, R * 0.25, 0, 0, R);
        og.addColorStop(0, '#ffe394');
        og.addColorStop(0.7, '#e2b24e');
        og.addColorStop(1, '#b68328');
        g.fillStyle = og;
        g.fill();

        // Bright pale-ivory al-dente center core ("硬芯")
        g.beginPath();
        g.arc(0, 0, R * 0.32, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
        g.closePath();
        g.fillStyle = '#fff9e6';
        g.fill();
        g.strokeStyle = 'rgba(255,230,150,0.8)';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
      });

      // Glowing bite wedge descending from top
      if (!snapped) {
        const tipY = F.cy - R * 1.25 + depth * R * 1.6 - compress * 0.4;
        g.beginPath();
        g.moveTo(F.cx - 22, tipY - 46);
        g.lineTo(F.cx + 22, tipY - 46);
        g.lineTo(F.cx, tipY);
        g.closePath();
        g.fillStyle = depth > 0.44 ? '#fff4cf' : 'rgba(255,244,215,0.68)';
        g.fill();

        // Live stage label
        g.fillStyle = 'rgba(255,238,195,0.75)';
        g.font = '12px var(--sans)';
        g.textAlign = 'center';
        const txt = depth < 0.05 ? '按住咬下感受两段阻力' : (depth < 0.44 ? '外层柔滑顺入…' : '抵住内芯 · 弹牙蓄力！');
        g.fillText(txt, F.cx, F.cy + R + 32);
      }
    });
  });

  /* =======================================================================
   * 11. ta_contrast_bite — S325 外脆内软, S326 外酥里嫩
   * ===================================================================== */
  scene('ta_contrast_bite', (ctx) => {
    const mode = ctx.params.mode || 'crisp_soft';
    const isSoft = mode === 'crisp_soft';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    let stage = 0; // 0 intact shell, 1 shell cracked exposing inner core, 2 core bitten
    let squish = 0, sqV = 0;
    let resetT = 0;
    const pieces = [];
    const drops = [];

    const bite = (x, y) => {
      const F = focal(C.w, C.h);
      const pan = (x / C.w - 0.5) * 1.0;
      if (stage === 0) {
        stage = 1;
        playCrisp(A, isSoft ? 'crisp' : 'flaky', pan);
        ctx.shake(8, 160);
        ctx.haptic([18, 15, 12]);
        ctx.caption(isSoft ? '咔嚓！脆壳破开 · 露出软心' : '酥壳裂开 · 里肉鲜嫩欲滴', 1400);
        for (let i = 0; i < 34; i++) {
          const a = U.rand(0, TAU), sp = U.rand(120, 360);
          pieces.push({ x: F.cx + Math.cos(a) * F.r * 0.78, y: F.cy + Math.sin(a) * F.r * 0.78, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, rot: U.rand(0, TAU), vr: U.rand(-10, 10), sz: U.rand(7, 17), life: 1.2 });
        }
      } else {
        stage = 2;
        sqV += 3.8;
        resetT = 2.0;
        if (isSoft) {
          ctx.caption('陷入暖绵软心 · 反差拉满', 1600);
          if (A.ok) A.chord([55, 62, 67], { midi: true, strum: 0.03, dur: 0.9, release: 1.0, gain: 0.13 });
          for (let i = 0; i < 16; i++) drops.push({ x: F.cx + U.rand(-55, 55), y: F.cy + U.rand(-30, 30), vx: U.rand(-20, 20), vy: -U.rand(25, 70), r: U.rand(8, 22), life: 1.2, steam: true });
        } else {
          ctx.caption('里层细嫩多汁 · 鲜美接续', 1600);
          playWetPop(A, 0.65, pan);
          for (let i = 0; i < 28; i++) {
            const a = U.rand(0, TAU), sp = U.rand(55, 190);
            drops.push({ x: F.cx, y: F.cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: U.rand(3, 8), life: 1.1, steam: false });
          }
        }
      }
    };

    ctx.on('down', (p) => bite(p.x, p.y));

    ctx.onFrame((t, dt) => {
      if (resetT > 0) {
        resetT -= dt;
        if (resetT <= 0) stage = 0;
      }
      sqV += (-squish * 34 - sqV * 4.2) * dt;
      squish += sqV * dt;

      const w = C.w, h = C.h;
      const F = focal(w, h);
      const R = F.r * 0.92;
      bgSpot(g, w, h, isSoft ? 'rgba(72,48,22,0.42)' : 'rgba(78,38,24,0.45)', '#070606', F.cx, F.cy, R * 2.6);

      // Inner plush soft/tender core (always underneath, revealed cleanly when shell cracks!)
      g.save();
      g.translate(F.cx, F.cy);
      g.scale(1 + squish * 0.22, 1 - squish * 0.22);
      const coreR = R * 0.78;
      g.beginPath();
      g.arc(0, 0, coreR, 0, TAU);
      const cg = g.createRadialGradient(-coreR * 0.25, -coreR * 0.25, 6, 0, 0, coreR);
      if (isSoft) {
        cg.addColorStop(0, '#fffdf6'); cg.addColorStop(0.65, '#f5e4c2'); cg.addColorStop(1, '#d6b482');
      } else {
        cg.addColorStop(0, '#ffc7bd'); cg.addColorStop(0.55, '#de7c6d'); cg.addColorStop(1, '#8a3934');
      }
      g.fillStyle = cg;
      g.fill();

      // Crispy golden outer shell (intact at stage 0, jagged rim remnant at stage >= 1)
      if (stage === 0) {
        g.beginPath();
        const segs = 28;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * TAU;
          const bump = isSoft ? (1 + Math.sin(a * 7) * 0.03) : (1 + (i % 2 ? 0.09 : -0.03));
          const px = Math.cos(a) * R * bump, py = Math.sin(a) * R * bump;
          i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath();
        const sg = g.createRadialGradient(-R * 0.28, -R * 0.3, 8, 0, 0, R * 1.1);
        sg.addColorStop(0, '#f8c563'); sg.addColorStop(0.55, '#c97822'); sg.addColorStop(1, '#6e340c');
        g.fillStyle = sg;
        g.fill();
        g.strokeStyle = '#ffdf9a';
        g.lineWidth = 2.5;
        g.stroke();
      } else {
        // Broken golden crust ring framing the exposed soft/tender core
        g.beginPath();
        g.arc(0, 0, R * 0.94, 0, TAU);
        g.strokeStyle = '#d48228';
        g.lineWidth = 10;
        g.setLineDash([28, 12, 16, 10]);
        g.stroke();
        g.setLineDash([]);
      }
      g.restore();

      // Flying shell shards
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt * 0.85;
        if (p.life <= 0) { pieces.splice(i, 1); continue; }
        g.save();
        g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillStyle = `rgba(226,144,44,${Math.min(1, p.life)})`;
        g.beginPath();
        g.moveTo(p.sz, 0); g.lineTo(-p.sz * 0.6, p.sz * 0.65); g.lineTo(-p.sz * 0.5, -p.sz * 0.65);
        g.closePath(); g.fill();
        g.restore();
      }

      // Steam / savory juice droplets
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.x += d.vx * dt; d.y += d.vy * dt;
        if (!d.steam) d.vy += 220 * dt;
        d.life -= dt * 0.8;
        if (d.life <= 0) { drops.splice(i, 1); continue; }
        g.beginPath();
        g.arc(d.x, d.y, d.r, 0, TAU);
        g.fillStyle = d.steam ? `rgba(255,248,235,${d.life * 0.25})` : `rgba(255,198,134,${d.life * 0.82})`;
        g.fill();
      }
    });
  });

  /* =======================================================================
   * 12. ta_burst — S327 多汁感 (juicy), S328 爆汁 (burst), S329 流心 (molten)
   * ===================================================================== */
  scene('ta_burst', (ctx) => {
    const mode = ctx.params.mode || 'burst';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    if (mode === 'juicy') {
      // S327 多汁感 — translucent plump peach/orange vesicles oozing steady nectar
      let press = 0;
      let lastSnd = -1;
      const drops = [];
      const vesicles = Array.from({ length: 30 }, (_, i) => {
        const a = (i / 30) * TAU;
        return { a, d: U.rand(0.22, 0.78), len: U.rand(0.18, 0.34), h: U.rand(22, 40) };
      });

      const squeeze = (x, y, n = 6) => {
        const F = focal(C.w, C.h);
        for (let i = 0; i < n; i++) {
          const a = U.rand(0, TAU), sp = U.rand(35, 130);
          drops.push({ x: F.cx + Math.cos(a) * F.r * U.rand(0.2, 0.8), y: F.cy + Math.sin(a) * F.r * U.rand(0.2, 0.8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 20, r: U.rand(3, 9), life: 1 });
        }
        if (drops.length > 150) drops.splice(0, drops.length - 150);
        if (A.ok && ctx.t - lastSnd > 0.12) {
          lastSnd = ctx.t;
          playBubble(A, U.rand(340, 620), 0.1, (x / C.w - 0.5) * 0.9);
        }
      };

      ctx.on('down', (p) => { squeeze(p.x, p.y, 14); ctx.caption('轻压果肉 · 丰沛汁水涌出', 1500); });
      ctx.on('move', (p) => { if (p.down && Math.random() < 0.4) squeeze(p.x, p.y, 3); });

      ctx.onFrame((t, dt) => {
        press = U.lerp(press, ctx.pointer.down ? 1 : 0, Math.min(1, dt * 8));
        if (press > 0.3 && Math.random() < 0.35) squeeze(ctx.pointer.x, ctx.pointer.y, 2);
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const R = F.r * 0.96;
        bgSpot(g, w, h, U.hsl(26, 58, 12 + press * 6), '#070505', F.cx, F.cy, R * 2.6);

        // Expanding hydrated nectar pool beneath fruit
        const poolR = R * (1.15 + press * 0.45 + Math.sin(t * 2) * 0.04);
        const pg = g.createRadialGradient(F.cx, F.cy, R * 0.4, F.cx, F.cy, poolR);
        pg.addColorStop(0, 'rgba(255,152,64,0.45)');
        pg.addColorStop(0.65, 'rgba(255,120,48,0.18)');
        pg.addColorStop(1, 'rgba(255,110,30,0)');
        g.fillStyle = pg;
        g.beginPath(); g.arc(F.cx, F.cy, poolR, 0, TAU); g.fill();

        // Plump juicy fruit slice
        g.save();
        g.translate(F.cx, F.cy);
        g.scale(1 + press * 0.14, 1 - press * 0.12);
        g.beginPath(); g.arc(0, 0, R, 0, TAU);
        const fg = g.createRadialGradient(-R * 0.25, -R * 0.25, 8, 0, 0, R);
        fg.addColorStop(0, '#ffd88c'); fg.addColorStop(0.55, '#ff8f44'); fg.addColorStop(1, '#c94322');
        g.fillStyle = fg; g.fill();
        g.strokeStyle = '#ffebb8'; g.lineWidth = 4; g.stroke();

        for (const v of vesicles) {
          g.save();
          g.rotate(v.a);
          g.beginPath();
          g.ellipse(v.d * R * 0.72, 0, v.len * R * 0.42, 7, 0, 0, TAU);
          g.fillStyle = U.hsl(v.h, 95, 76, 0.34 + press * 0.25);
          g.fill();
          g.restore();
        }
        g.restore();

        // Seeping glistening juice droplets
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.vy += 90 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt * 0.75;
          if (d.life <= 0) { drops.splice(i, 1); continue; }
          g.beginPath(); g.arc(d.x, d.y, d.r * d.life, 0, TAU);
          g.fillStyle = `rgba(255,186,98,${d.life * 0.85})`; g.fill();
          g.beginPath(); g.arc(d.x - d.r * 0.25, d.y - d.r * 0.25, d.r * 0.26 * d.life, 0, TAU);
          g.fillStyle = `rgba(255,252,240,${d.life * 0.8})`; g.fill();
        }
      });
      return;
    }

    if (mode === 'burst') {
      // S328 爆汁 — pressurized taut ruby roe / cherry berry that EXPLODES on bite!
      let tension = 0;
      let popped = false;
      let reformT = 0;
      let charge = false;
      const splash = [];
      let hum;
      if (A.ok) hum = A.osc('sine', 160, { gain: 0.0001, attack: 0.05 });

      const explode = (pan = 0) => {
        if (popped) return;
        popped = true;
        charge = false;
        reformT = 1.25;
        tension = 0;
        const F = focal(C.w, C.h);
        playWetPop(A, 1.15, pan);
        ctx.shake(12, 200);
        ctx.flash('#ff5a4a', 170, 0.36);
        ctx.haptic([30, 15, 20]);
        ctx.caption('啵！饱满汁液瞬间迸裂！', 1400);
        for (let i = 0; i < 95; i++) {
          const a = U.rand(0, TAU), sp = U.rand(140, 620);
          splash.push({
            x: F.cx + Math.cos(a) * U.rand(0, 20), y: F.cy + Math.sin(a) * U.rand(0, 20),
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, r: U.rand(3, 12), life: U.rand(0.8, 1.4),
          });
        }
      };

      ctx.on('down', (p) => {
        if (popped) return;
        charge = true;
        // Quick tap adds immediate tension so single-click pops easily too!
        tension = Math.min(1, tension + 0.55);
        if (tension >= 0.98) explode((p.nx - 0.5) * 0.9);
      });
      ctx.on('up', (p) => {
        if (charge && !popped && tension > 0.35) explode((p.nx - 0.5) * 0.9);
        charge = false;
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const R = F.r * 0.86;
        if (popped) {
          reformT -= dt;
          if (reformT <= 0) popped = false;
        } else if (charge) {
          tension = Math.min(1, tension + dt * 1.15);
          if (tension >= 1) explode((ctx.pointer.nx - 0.5) * 0.9);
        } else {
          tension = Math.max(0, tension - dt * 0.9);
        }

        if (A.ok && hum) {
          const now = A.now();
          hum.gain.gain.setTargetAtTime(charge ? 0.055 * tension : 0.0001, now, 0.05);
          hum.osc.frequency.setTargetAtTime(clampF(165 + tension * 290), now, 0.05);
        }

        bgSpot(g, w, h, U.hsl(352, 62, 10 + tension * 10), '#080506', F.cx, F.cy, R * 2.6);

        if (!popped) {
          const infl = 1 + tension * 0.22 + Math.sin(t * 2.4) * 0.025;
          const jit = tension > 0.5 ? (Math.random() - 0.5) * tension * 5 : 0;
          const rx = R * infl * (1 + tension * 0.08);
          const ry = R * infl * (1 - tension * 0.06);

          // Glossy taut ruby berry / salmon-roe jewel
          const rg = g.createRadialGradient(F.cx - rx * 0.28, F.cy - ry * 0.3, rx * 0.05, F.cx, F.cy, rx);
          rg.addColorStop(0, '#ff9885');
          rg.addColorStop(0.35, '#e62c38');
          rg.addColorStop(0.82, '#7d0a1a');
          rg.addColorStop(1, '#33040a');
          g.beginPath();
          g.ellipse(F.cx + jit, F.cy + jit, rx, ry, 0, 0, TAU);
          g.fillStyle = rg;
          g.fill();

          // Taut membrane specular highlight (grows sharper as pressure rises!)
          g.beginPath();
          g.ellipse(F.cx - rx * 0.32 + jit, F.cy - ry * 0.32 + jit, rx * 0.28, ry * 0.13, -0.6, 0, TAU);
          g.fillStyle = `rgba(255,248,245,${0.65 + tension * 0.32})`;
          g.fill();

          // Pressure ring aura
          if (tension > 0.08) {
            g.beginPath();
            g.arc(F.cx, F.cy, rx + 10 + tension * 14, 0, TAU);
            g.strokeStyle = `rgba(255,140,120,${tension * 0.65})`;
            g.lineWidth = 2 + tension * 2;
            g.stroke();
          }
        }

        // Explosive splash droplets with streaks
        for (let i = splash.length - 1; i >= 0; i--) {
          const s = splash[i];
          s.vy += 420 * dt;
          s.x += s.vx * dt; s.y += s.vy * dt;
          s.vx *= 0.985;
          s.life -= dt * 0.9;
          if (s.life <= 0) { splash.splice(i, 1); continue; }
          const a = Math.min(1, s.life);
          g.save();
          g.translate(s.x, s.y);
          g.rotate(Math.atan2(s.vy, s.vx));
          g.fillStyle = `rgba(240,48,64,${a * 0.9})`;
          g.beginPath();
          g.ellipse(0, 0, s.r * (1.2 + Math.hypot(s.vx, s.vy) * 0.003), s.r * 0.72, 0, 0, TAU);
          g.fill();
          g.fillStyle = `rgba(255,235,235,${a * 0.6})`;
          g.beginPath();
          g.arc(s.r * 0.2, -s.r * 0.15, s.r * 0.25, 0, TAU);
          g.fill();
          g.restore();
        }
      });
      return;
    }

    // mode === 'molten' (S329 流心 — warm lava cake / molten custard center oozing out)
    let cutOpen = false;
    let flow = 0;
    const streams = Array.from({ length: 5 }, (_, i) => ({
      off: (i - 2) * 18, phase: i * 1.1, spd: U.rand(0.55, 0.9), width: U.rand(14, 28),
    }));
    const steams = Array.from({ length: 9 }, (_, i) => ({ x: U.rand(-55, 55), p: i / 9 }));

    const openCake = () => {
      if (cutOpen) { cutOpen = false; flow = 0; return; }
      cutOpen = true;
      ctx.caption('轻切破壳 · 暖滑流心缓缓涌出', 2200);
      if (A.ok) {
        A.click({ freq: 1400, q: 1.5, dur: 0.04, gain: 0.16 });
        A.chord([50, 57, 61, 64, 69], { midi: true, strum: 0.06, dur: 1.8, release: 1.6, gain: 0.13 });
      }
    };
    ctx.after(800, openCake);
    ctx.on('down', openCake);

    ctx.onFrame((t, dt) => {
      if (cutOpen) flow = Math.min(1, flow + dt * 0.42);
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const R = F.r * 0.92;
      bgSpot(g, w, h, U.hsl(28, 56, 11 + flow * 7), '#070505', F.cx, F.cy, R * 2.8);

      // Dark baked lava cake shell (two slightly parted halves when cut)
      const gap = flow * 24;
      [-1, 1].forEach((side) => {
        g.save();
        g.translate(F.cx + side * gap, F.cy - R * 0.18);
        g.beginPath();
        g.arc(0, 0, R * 0.85, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
        g.closePath();
        const cg = g.createRadialGradient(-side * 12, -16, 8, 0, 0, R);
        cg.addColorStop(0, '#5a2e1a');
        cg.addColorStop(0.6, '#36190d');
        cg.addColorStop(1, '#1a0b05');
        g.fillStyle = cg;
        g.fill();
        g.strokeStyle = 'rgba(255,190,112,0.22)';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
      });

      // Glowing golden-custard / molten chocolate lava pouring slowly downward!
      const lavaY0 = F.cy - R * 0.25;
      if (flow > 0.02) {
        const poolY = lavaY0 + R * 1.15 * U.easeOut(flow);
        // Viscous glossy molten ribbons
        for (const s of streams) {
          const len = R * (0.65 + 0.72 * flow) * (0.85 + 0.15 * Math.sin(t * 1.4 + s.phase));
          const sx = F.cx + s.off * (0.4 + flow * 0.7);
          const lg = g.createLinearGradient(sx, lavaY0, sx, lavaY0 + len);
          lg.addColorStop(0, '#fff2b0');
          lg.addColorStop(0.35, '#ffaa28');
          lg.addColorStop(0.85, '#c75a0e');
          lg.addColorStop(1, '#8a3406');
          g.beginPath();
          g.moveTo(sx, lavaY0);
          g.bezierCurveTo(
            sx + Math.sin(t * 1.2 + s.phase) * 16, lavaY0 + len * 0.38,
            sx - Math.cos(t * 1.1 + s.phase) * 14, lavaY0 + len * 0.72,
            sx + s.off * 0.45, lavaY0 + len
          );
          g.strokeStyle = lg;
          g.lineWidth = s.width * (0.55 + 0.55 * flow);
          g.lineCap = 'round';
          g.stroke();

          // Glossy wet highlight thread down each lava ribbon
          g.strokeStyle = 'rgba(255,250,224,0.42)';
          g.lineWidth = 3;
          g.stroke();
        }

        // Pooling glossy molten puddle below
        const pw = R * 1.15 * U.easeOut(flow);
        const ph = R * 0.34 * U.easeOut(flow);
        const pg = g.createRadialGradient(F.cx - pw * 0.2, poolY - ph * 0.2, 6, F.cx, poolY, pw);
        pg.addColorStop(0, '#ffe68a');
        pg.addColorStop(0.55, '#e88218');
        pg.addColorStop(1, '#782b06');
        g.beginPath();
        g.ellipse(F.cx, poolY, pw, ph, 0, 0, TAU);
        g.fillStyle = pg;
        g.fill();
      }

      // Warm rising steam curls
      for (const st of steams) {
        st.p = (st.p + dt * 0.24) % 1;
        const sx = F.cx + st.x + Math.sin(st.p * 6 + t) * 14;
        const sy = lavaY0 - st.p * R * 1.2;
        const a = Math.sin(st.p * Math.PI) * (0.08 + flow * 0.14);
        const sg = g.createRadialGradient(sx, sy, 2, sx, sy, 18 + st.p * 26);
        sg.addColorStop(0, `rgba(255,232,190,${a})`);
        sg.addColorStop(1, 'rgba(255,232,190,0)');
        g.fillStyle = sg;
        g.beginPath(); g.arc(sx, sy, 18 + st.p * 26, 0, TAU); g.fill();
      }
    });
  });

  /* =======================================================================
   * 13. ta_mouthfeel — S330 入口即化, S331 奶油感, S332 丝滑, S333 润滑, S334 挂口
   * ===================================================================== */
  scene('ta_mouthfeel', (ctx) => {
    const mode = ctx.params.mode || 'melt';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;
    let lastSnd = -1;

    if (mode === 'melt') {
      // S330 入口即化 — 37°C nama chocolate square effortlessly melting into silk pool
      let melt = 0; // 0 solid square -> 1 melted velvet pool
      let resetT = 0;
      let meltedMsg = false;
      let lp, pad;
      if (A.ok) {
        lp = A.filter('lowpass', 1100, 0.8);
        pad = A.osc('sine', 196, { gain: 0.035, attack: 0.5, dest: lp });
        A.osc('triangle', 293.7, { gain: 0.025, attack: 0.8, dest: lp });
      }
      ctx.on('down', () => {
        if (melt > 0.92) { melt = 0; meltedMsg = false; }
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        const dist = Math.hypot(ctx.pointer.x - F.cx, ctx.pointer.y - F.cy);
        const warmZone = (ctx.pointer.moved && dist < F.r * 1.45) || ctx.pointer.down;
        const heatRate = ctx.pointer.down ? 0.52 : (warmZone ? 0.28 : 0.09); // slowly melts even hands-free in 37°C warmth!
        melt = Math.min(1, melt + heatRate * dt);
        if (melt >= 0.98 && !meltedMsg) {
          meltedMsg = true;
          resetT = 2.0;
          ctx.caption('37°C 体温轻化 · 无需咀嚼', 1900);
          if (A.ok) A.chord([55, 62, 66, 69], { midi: true, strum: 0.05, dur: 1.4, release: 1.5, gain: 0.11 });
        }
        if (resetT > 0) {
          resetT -= dt;
          if (resetT <= 0) { melt = 0; meltedMsg = false; }
        }
        if (A.ok && lp && pad) {
          lp.frequency.setTargetAtTime(clampF(1200 - melt * 820), A.now(), 0.15);
          pad.gain.gain.setTargetAtTime(0.03 + melt * 0.035, A.now(), 0.15);
        }

        const sz = F.r * (0.86 - melt * 0.34);
        const poolR = F.r * (0.45 + melt * 1.15);
        bgSpot(g, w, h, U.hsl(24, 48, 9 + melt * 7), '#060505', F.cx, F.cy, F.r * 2.7);

        // Spreading velvety melted chocolate pool
        const pg = g.createRadialGradient(F.cx - poolR * 0.2, F.cy - poolR * 0.2, 8, F.cx, F.cy, poolR);
        pg.addColorStop(0, `rgba(138,76,40,${0.25 + melt * 0.72})`);
        pg.addColorStop(0.65, `rgba(76,34,18,${0.18 + melt * 0.75})`);
        pg.addColorStop(1, 'rgba(32,14,8,0)');
        g.fillStyle = pg;
        g.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * TAU;
          const rr = poolR * (0.94 + 0.06 * Math.sin(a * 4 + t * 1.2));
          const px = F.cx + Math.cos(a) * rr, py = F.cy + Math.sin(a) * rr;
          i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath();
        g.fill();

        // Nama chocolate square softening from sharp beveled corners into silky round drop
        if (melt < 0.96) {
          const alpha = 1 - Math.pow(melt, 3);
          const rad = U.lerp(6, sz * 0.95, U.easeInOut(melt));
          const x0 = F.cx - sz, y0 = F.cy - sz, d = sz * 2;
          g.save();
          g.globalAlpha = alpha;
          g.beginPath();
          g.roundRect ? g.roundRect(x0, y0, d, d, rad) : g.rect(x0, y0, d, d);
          const cg = g.createLinearGradient(x0, y0, x0 + d, y0 + d);
          cg.addColorStop(0, '#784125');
          cg.addColorStop(0.5, '#4c2412');
          cg.addColorStop(1, '#2a1107');
          g.fillStyle = cg;
          g.fill();
          g.strokeStyle = 'rgba(255,212,175,0.28)';
          g.lineWidth = 2;
          g.stroke();
          // Cocoa powder gloss shimmer
          g.beginPath();
          g.ellipse(F.cx - sz * 0.35, F.cy - sz * 0.35, sz * 0.34, sz * 0.14, -0.5, 0, TAU);
          g.fillStyle = 'rgba(255,235,215,0.24)';
          g.fill();
          g.restore();
        }

        // Warm 37°C pointer halo
        const hx = ctx.pointer.moved ? ctx.pointer.x : F.cx;
        const hy = ctx.pointer.moved ? ctx.pointer.y : F.cy;
        const wg = g.createRadialGradient(hx, hy, 2, hx, hy, 95);
        wg.addColorStop(0, 'rgba(255,175,112,0.24)');
        wg.addColorStop(1, 'rgba(255,140,80,0)');
        g.fillStyle = wg;
        g.beginPath(); g.arc(hx, hy, 95, 0, TAU); g.fill();
      });
      return;
    }

    if (mode === 'creamy') {
      // S331 奶油感 — plush 3D-shaded whipped Chantilly cream swirls curling around pointer
      const swirls = Array.from({ length: 70 }, (_, i) => ({ x: 0, y: 0, r: 22 + (i % 7) * 5, init: false }));
      let ang = 0;
      if (A.ok) {
        const lp = A.filter('lowpass', 540, 0.7);
        A.osc('sine', 164.8, { gain: 0.04, attack: 0.6, dest: lp });
        A.osc('sine', 246.9, { gain: 0.03, attack: 0.8, dest: lp });
      }
      ctx.on('down', () => ctx.caption('绵滑圆润 · 厚实奶香包裹', 1600));

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        bgSpot(g, w, h, 'rgba(72,56,42,0.45)', '#090707', F.cx, F.cy, F.r * 2.7);

        ang += dt * 1.1;
        const tx = ctx.pointer.moved ? ctx.pointer.x : F.cx + Math.cos(ang) * F.r * 0.65;
        const ty = ctx.pointer.moved ? ctx.pointer.y : F.cy + Math.sin(ang * 1.3) * F.r * 0.45;
        if (!swirls[0].init) swirls.forEach((s) => { s.x = F.cx; s.y = F.cy; s.init = true; });
        swirls[0].x = U.lerp(swirls[0].x, tx, Math.min(1, dt * 8));
        swirls[0].y = U.lerp(swirls[0].y, ty, Math.min(1, dt * 8));
        for (let i = 1; i < swirls.length; i++) {
          swirls[i].x = U.lerp(swirls[i].x, swirls[i - 1].x, Math.min(1, dt * 11));
          swirls[i].y = U.lerp(swirls[i].y, swirls[i - 1].y, Math.min(1, dt * 11));
        }

        // Draw lush shaded cream ribbon from tail to head
        for (let i = swirls.length - 1; i >= 0; i--) {
          const s = swirls[i];
          const p = 1 - i / swirls.length;
          const r = s.r * (0.45 + Math.sin(p * Math.PI) * 1.25);
          const cg = g.createRadialGradient(s.x - r * 0.32, s.y - r * 0.32, r * 0.08, s.x, s.y, r);
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.55, '#f9eed9');
          cg.addColorStop(0.88, '#dfcaa4');
          cg.addColorStop(1, 'rgba(176,146,104,0.2)');
          g.fillStyle = cg;
          g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); g.fill();
        }

        if (A.ok && Math.hypot(ctx.pointer.vx, ctx.pointer.vy) > 6 && ctx.t - lastSnd > 0.16) {
          lastSnd = ctx.t;
          A.tone(clampF(220 + ctx.pointer.nx * 140), { type: 'sine', filter: 'lowpass', freq: 620, attack: 0.03, dur: 0.28, release: 0.35, gain: 0.06 });
        }
      });
      return;
    }

    if (mode === 'silky' || mode === 'lubrication') {
      // S332 丝滑口感 (silky vs gritty A/B) & S333 润滑感 (lubricated vs dry-drag A/B)
      const isLub = mode === 'lubrication';
      let smoothOn = true;
      let slipX = 0, slipV = 0;
      const bar = mountUI(ctx, `
        <button class="ta_pill" data-v="0">${isLub ? '干涩拖拽' : '粗糙颗粒'}</button>
        <button class="ta_pill ta_on" data-v="1">${isLub ? '水润顺滑' : '极致丝滑'}</button>
      `);
      bar.querySelectorAll('.ta_pill').forEach((b) => {
        b.onclick = () => {
          smoothOn = b.dataset.v === '1';
          bar.querySelectorAll('.ta_pill').forEach((x) => x.classList.toggle('ta_on', x === b));
          ctx.caption(smoothOn ? (isLub ? '薄液润滑 · 毫无拖拽阻力' : '零颗粒感 · 如丝缎流淌') : (isLub ? '干涩粘滞 · 舌腭卡顿摩擦' : '细碎微糙 · 阻断顺滑感'), 1800);
        };
      });

      ctx.on('move', (p) => {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 2.5) {
          slipV += p.vx * (smoothOn ? 0.55 : 0.12);
          if (A.ok && ctx.t - lastSnd > (smoothOn ? 0.12 : 0.07)) {
            lastSnd = ctx.t;
            if (smoothOn) {
              A.tone(clampF(280 + p.nx * 320), { type: 'sine', attack: 0.02, dur: 0.22, release: 0.28, gain: 0.065 });
            } else {
              A.click({ noise: 'white', filter: 'bandpass', freq: clampF(isLub ? 1100 : 2800), q: 2.2, dur: 0.025, gain: 0.13 });
            }
          }
        }
      });

      ctx.onFrame((t, dt) => {
        slipV *= Math.exp(-dt * (smoothOn ? 1.8 : 9.5));
        slipX += slipV * dt;
        const w = C.w, h = C.h;
        const F = focal(w, h);
        bgSpot(g, w, h, smoothOn ? (isLub ? 'rgba(26,64,58,0.45)' : 'rgba(66,34,20,0.48)') : 'rgba(38,34,32,0.42)', '#070607', F.cx, F.cy, Math.max(w, h) * 0.65);

        if (!isLub) {
          // Flowing silk ribbons across the stage (silky vs gritty jagged)
          const bands = 11;
          for (let b = 0; b < bands; b++) {
            const y0 = h * (0.16 + (b / (bands - 1)) * 0.68);
            g.beginPath();
            for (let i = 0; i <= 84; i++) {
              const u = i / 84;
              const x = u * w;
              const smoothWave = Math.sin(u * 5.2 - t * 1.4 + b * 0.55 + slipX * 0.008) * 26
                + Math.cos(u * 3.1 + t * 0.9) * 14;
              const grit = smoothOn ? 0 : (U.noise2(u * 46 + b * 3, t * 2) - 0.5) * 22;
              const y = y0 + smoothWave + grit;
              i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
            }
            const col = smoothOn
              ? U.hsl(28 + (b % 3) * 4, 62, 34 + (b / bands) * 32, 0.58)
              : U.hsl(26, 22, 36 + (b % 2) * 10, 0.45);
            g.strokeStyle = col;
            g.lineWidth = smoothOn ? 16 : 5;
            g.lineCap = 'round';
            g.stroke();
            if (smoothOn) {
              g.strokeStyle = 'rgba(255,240,214,0.22)';
              g.lineWidth = 2.5;
              g.stroke();
            }
          }
        } else {
          // Two translucent gliding arcs (palate above, tongue below) + thin luminous lubrication film!
          const gap = smoothOn ? 24 : 5;
          const glide = Math.sin(t * (smoothOn ? 1.8 : 0.7)) * (smoothOn ? 65 : 16) + U.clamp(slipX * 0.35, -140, 140);
          const jitter = smoothOn ? 0 : (Math.abs(slipV) > 4 ? (Math.random() - 0.5) * 6 : 0);

          // Upper palate arc
          g.beginPath();
          g.moveTo(F.cx - F.r * 1.4, F.cy - gap - 45);
          g.quadraticCurveTo(F.cx, F.cy - gap + 24, F.cx + F.r * 1.4, F.cy - gap - 45);
          g.strokeStyle = 'rgba(255,212,200,0.52)';
          g.lineWidth = 22;
          g.lineCap = 'round';
          g.stroke();

          // Luminous hydrodynamic lubrication layer between them
          if (smoothOn) {
            g.beginPath();
            g.moveTo(F.cx - F.r * 1.25, F.cy + 8);
            g.quadraticCurveTo(F.cx + glide * 0.25, F.cy + 14 + Math.sin(t * 4) * 5, F.cx + F.r * 1.25, F.cy + 8);
            g.strokeStyle = 'rgba(130,248,225,0.55)';
            g.lineWidth = 10;
            g.stroke();
          }

          // Lower sliding tongue arc
          g.beginPath();
          g.moveTo(F.cx - F.r * 1.3 + glide + jitter, F.cy + gap + 58);
          g.quadraticCurveTo(F.cx + glide + jitter, F.cy + gap - 10, F.cx + F.r * 1.3 + glide + jitter, F.cy + gap + 58);
          g.strokeStyle = smoothOn ? 'rgba(248,162,155,0.75)' : 'rgba(178,136,128,0.52)';
          g.lineWidth = 24;
          g.stroke();
        }
      });
      return;
    }

    // mode === 'coating' (S334 挂口感 — lingering thin pearlescent glaze film after swallow)
    const strokes = [];
    const drips = Array.from({ length: 18 }, (_, i) => ({ x: 0.14 + (i / 17) * 0.74, y: U.rand(0.15, 0.5), vy: U.rand(4, 12), r: U.rand(3, 8) }));
    let film = 0.78;
    let drone;
    if (A.ok) {
      const lp = A.filter('lowpass', 720, 0.7);
      drone = A.osc('sine', 185, { gain: 0.045, attack: 0.6, dest: lp });
      A.osc('sine', 277.2, { gain: 0.028, attack: 0.9, dest: lp });
    }
    const coat = (x, y) => {
      film = Math.min(1, film + 0.16);
      strokes.push({ x, y, r: 58, life: 1 });
      if (strokes.length > 75) strokes.shift();
    };
    ctx.on('down', (p) => { coat(p.x, p.y); ctx.caption('吞咽之后 · 柔薄油润感仍缓缓挂口', 1900); });
    ctx.on('move', (p) => { if (Math.hypot(p.vx, p.vy) > 3) coat(p.x, p.y); });

    ctx.onFrame((t, dt) => {
      film = Math.max(0.28, film - dt * 0.045); // Lingers slowly!
      const w = C.w, h = C.h;
      const F = focal(w, h);
      bgSpot(g, w, h, U.hsl(34, 58, 10 + film * 10), '#070606', F.cx, F.cy, Math.max(w, h) * 0.72);

      // Persistent pearlescent honey-glaze sheen covering the palate
      const sheen = g.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, `rgba(255,216,136,${film * 0.24})`);
      sheen.addColorStop(0.45, `rgba(214,132,52,${film * 0.18})`);
      sheen.addColorStop(0.8, `rgba(255,236,184,${film * 0.26})`);
      sheen.addColorStop(1, `rgba(140,76,28,${film * 0.14})`);
      g.fillStyle = sheen;
      g.fillRect(0, 0, w, h);

      // Slow-sliding glossy glaze drips
      for (const d of drips) {
        d.y += (d.vy * (0.4 + film * 0.8) * dt) / h;
        if (d.y > 0.96) d.y = 0.05;
        const x = d.x * w + Math.sin(t * 0.6 + d.x * 10) * 8;
        const y = d.y * h;
        g.strokeStyle = `rgba(255,222,155,${film * 0.24})`;
        g.lineWidth = d.r * 1.1;
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y - 55); g.lineTo(x, y); g.stroke();
        g.fillStyle = `rgba(255,244,210,${film * 0.5})`;
        g.beginPath(); g.arc(x, y, d.r * 0.65, 0, TAU); g.fill();
      }

      // Lingering coated swipe trails (very slow decay = persistent mouth-coating!)
      for (let i = strokes.length - 1; i >= 0; i--) {
        const s = strokes[i];
        s.life -= dt * 0.095;
        if (s.life <= 0) { strokes.splice(i, 1); continue; }
        const gr = g.createRadialGradient(s.x - 10, s.y - 10, 4, s.x, s.y, s.r);
        gr.addColorStop(0, `rgba(255,238,192,${s.life * 0.26})`);
        gr.addColorStop(1, 'rgba(218,142,60,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill();
      }
      if (A.ok && drone) drone.gain.gain.setTargetAtTime(0.02 + film * 0.04, A.now(), 0.2);
    });
  });

  /* =======================================================================
   * 14. ta_fluid_tex — S335 微泡感, S336 胶质感, S337 果肉感, S338 细沙感
   * ===================================================================== */
  scene('ta_fluid_tex', (ctx) => {
    const mode = ctx.params.mode || 'foam';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;
    let lastSnd = -1;

    if (mode === 'foam') {
      // S335 微泡感 — velvety latte microfoam (soft creamy cloud, NOT sharp soda fizz!)
      const bubs = Array.from({ length: 240 }, () => ({
        x: U.rand(0, 1), y: U.rand(0, 1), vx: 0, vy: 0, r: U.rand(3.5, 13.5), ph: U.rand(0, TAU),
      }));
      if (A.ok) {
        A.noise('pink', { gain: 0.024, filter: 'bandpass', freq: 1700, q: 1.4 });
        A.osc('sine', 261.6, { gain: 0.026, attack: 0.7 });
      }
      ctx.on('down', () => ctx.caption('绵密云朵微泡 · 轻柔贴唇', 1600));

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        bgSpot(g, w, h, '#2c1e16', '#0d0907', F.cx, F.cy, Math.max(w, h) * 0.72);
        const px = ctx.pointer.x, py = ctx.pointer.y;
        const pSpd = Math.hypot(ctx.pointer.vx, ctx.pointer.vy);
        if (pSpd > 5 && A.ok && ctx.t - lastSnd > 0.14) {
          lastSnd = ctx.t;
          A.click({ noise: 'pink', filter: 'bandpass', freq: U.rand(1800, 3200), q: 2.2, dur: 0.045, gain: 0.055 });
        }

        for (const b of bubs) {
          const bx = b.x * w, by = b.y * h;
          const dx = bx - px, dy = by - py;
          const d = Math.hypot(dx, dy);
          if (d < 130 && d > 1) {
            const f = (1 - d / 130) * (ctx.pointer.down ? 240 : 120);
            b.vx += (ctx.pointer.vx * 6 + (dx / d) * f) * dt;
            b.vy += (ctx.pointer.vy * 6 + (dy / d) * f) * dt;
          }
          b.vx *= Math.exp(-dt * 2.8);
          b.vy *= Math.exp(-dt * 2.8);
          b.x = (b.x + (b.vx + Math.sin(t * 0.7 + b.ph) * 6) * dt / w + 1) % 1;
          b.y = (b.y + (b.vy + Math.cos(t * 0.6 + b.ph) * 5) * dt / h + 1) % 1;

          const rr = b.r;
          const cg = g.createRadialGradient(bx - rr * 0.3, by - rr * 0.3, rr * 0.1, bx, by, rr);
          cg.addColorStop(0, 'rgba(255,252,246,0.72)');
          cg.addColorStop(0.65, 'rgba(238,214,182,0.28)');
          cg.addColorStop(1, 'rgba(182,138,96,0.06)');
          g.fillStyle = cg;
          g.beginPath(); g.arc(bx, by, rr, 0, TAU); g.fill();
        }
      });
      return;
    }

    if (mode === 'gelatinous') {
      // S336 胶质感 — cohesive wobbly translucent amber collagen gel sheet
      const cols = 14, rows = 10;
      const pts = [];
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          pts.push({ u: i / (cols - 1), v: j / (rows - 1), dx: 0, dy: 0, vx: 0, vy: 0 });
        }
      }
      ctx.on('down', () => {
        ctx.caption('柔滑微黏 · 弹性挂胶质感', 1600);
        if (A.ok) playBoing(A, 128);
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        bgSpot(g, w, h, 'rgba(92,56,16,0.48)', '#080605', F.cx, F.cy, Math.max(w, h) * 0.7);
        const px = ctx.pointer.x, py = ctx.pointer.y;

        for (const p of pts) {
          const bx = p.u * w, by = p.v * h;
          const d = Math.hypot(bx + p.dx - px, by + p.dy - py);
          if (d < 190) {
            const k = (1 - d / 190) * (ctx.pointer.down ? 1.6 : 0.7);
            p.vx += ctx.pointer.vx * k * 14 * dt;
            p.vy += ctx.pointer.vy * k * 14 * dt;
          }
          // Cohesive gelatin spring-damping
          p.vx += (-p.dx * 22 - p.vx * 2.9) * dt;
          p.vy += (-p.dy * 22 - p.vy * 2.9) * dt;
          p.dx += p.vx * dt; p.dy += p.vy * dt;
        }

        // Draw translucent glowing gelatin cells & collagen surface gloss
        for (let j = 0; j < rows - 1; j++) {
          for (let i = 0; i < cols - 1; i++) {
            const p00 = pts[j * cols + i], p10 = pts[j * cols + i + 1];
            const p11 = pts[(j + 1) * cols + i + 1], p01 = pts[(j + 1) * cols + i];
            const stretch = Math.hypot(p00.dx, p00.dy) * 0.015;
            g.beginPath();
            g.moveTo(p00.u * w + p00.dx, p00.v * h + p00.dy);
            g.lineTo(p10.u * w + p10.dx, p10.v * h + p10.dy);
            g.lineTo(p11.u * w + p11.dx, p11.v * h + p11.dy);
            g.lineTo(p01.u * w + p01.dx, p01.v * h + p01.dy);
            g.closePath();
            g.fillStyle = U.hsl(36, 78, 36 + Math.min(26, stretch * 28 + Math.sin(t + i * 0.5 + j * 0.4) * 5), 0.34);
            g.fill();
            g.strokeStyle = `rgba(255,226,158,${0.12 + Math.min(0.35, stretch * 0.3)})`;
            g.lineWidth = 1.2;
            g.stroke();
          }
        }
      });
      return;
    }

    if (mode === 'pulpy') {
      // S337 果肉感 — smooth sunlit citrus nectar with plump swimming pulp sacs
      const sacs = Array.from({ length: 68 }, () => ({
        x: U.rand(0.08, 0.94), y: U.rand(0.1, 0.9), vx: U.rand(-16, 16), vy: U.rand(-12, 12),
        a: U.rand(0, TAU), va: U.rand(-0.7, 0.7), len: U.rand(14, 28), w: U.rand(5, 10), pop: 0,
      }));
      ctx.on('down', (p) => {
        const w = C.w, h = C.h;
        for (const s of sacs) {
          if (Math.hypot(s.x * w - p.x, s.y * h - p.y) < 90) {
            s.pop = 1;
            s.vx += (s.x * w - p.x) * 2.5; s.vy += (s.y * h - p.y) * 2.5;
          }
        }
        playBubble(A, U.rand(360, 520), 0.14, (p.nx - 0.5) * 0.9);
        ctx.caption('顺滑果汁中 · 轻咬软嫩果粒', 1500);
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h;
        const F = focal(w, h);
        bgSpot(g, w, h, '#462208', '#140803', F.cx, F.cy, Math.max(w, h) * 0.72);
        const px = ctx.pointer.x, py = ctx.pointer.y;

        for (const s of sacs) {
          s.pop = Math.max(0, s.pop - dt * 2.5);
          const sx = s.x * w, sy = s.y * h;
          const d = Math.hypot(sx - px, sy - py);
          if (d < 110 && d > 1) {
            s.vx += (ctx.pointer.vx * 4 + ((sx - px) / d) * 140) * dt;
            s.vy += (ctx.pointer.vy * 4 + ((sy - py) / d) * 140) * dt;
            if (A.ok && Math.hypot(ctx.pointer.vx, ctx.pointer.vy) > 10 && ctx.t - lastSnd > 0.18) {
              lastSnd = ctx.t;
              playBubble(A, U.rand(420, 660), 0.06, (s.x - 0.5) * 1.1);
            }
          }
          s.vx = U.lerp(s.vx, Math.cos(t * 0.5 + s.a) * 14, dt * 1.2);
          s.vy = U.lerp(s.vy, Math.sin(t * 0.4 + s.a) * 12, dt * 1.2);
          s.x = (s.x + (s.vx * dt) / w + 1) % 1;
          s.y = (s.y + (s.vy * dt) / h + 1) % 1;
          s.a += s.va * dt;

          // Draw translucent teardrop citrus pulp sac
          g.save();
          g.translate(sx, sy);
          g.rotate(s.a);
          const sc = 1 + s.pop * 0.25;
          g.scale(sc, 1 / sc);
          g.beginPath();
          g.moveTo(s.len, 0);
          g.quadraticCurveTo(0, s.w, -s.len * 0.7, 0);
          g.quadraticCurveTo(0, -s.w, s.len, 0);
          g.fillStyle = `rgba(255,172,62,${0.44 + s.pop * 0.35})`;
          g.fill();
          g.strokeStyle = 'rgba(255,228,155,0.48)';
          g.lineWidth = 1.2;
          g.stroke();
          g.restore();
        }
      });
      return;
    }

    // mode === 'grainy' (S338 细沙感 — fine warm sweet red-bean paste / chestnut sand micro-grains)
    const grains = Array.from({ length: 1050 }, () => {
      const x = U.rand(0, 1), y = U.rand(0, 1);
      return { x, y, hx: x, hy: y, vx: 0, vy: 0, sz: U.rand(1.6, 3.6), h: U.rand(10, 26), l: U.rand(36, 62) };
    });
    ctx.on('down', () => ctx.caption('细腻豆沙微粒 · 绵沙层次感', 1600));

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      const F = focal(w, h);
      bgSpot(g, w, h, '#2c1714', '#0c0606', F.cx, F.cy, Math.max(w, h) * 0.75);
      const px = ctx.pointer.x, py = ctx.pointer.y;
      const sp = Math.hypot(ctx.pointer.vx, ctx.pointer.vy);
      if (sp > 4 && A.ok && ctx.t - lastSnd > 0.08) {
        lastSnd = ctx.t;
        A.click({ noise: 'pink', filter: 'bandpass', freq: clampF(1500 + sp * 35), q: 1.6, dur: 0.032, gain: clampG(Math.min(0.11, sp * 0.004)) });
      }

      for (const gr of grains) {
        const gx = gr.x * w, gy = gr.y * h;
        const dx = gx - px, dy = gy - py;
        const d = Math.hypot(dx, dy);
        if (d < 92 && d > 1) {
          const push = (1 - d / 92) * (ctx.pointer.down ? 360 : 180);
          gr.vx += ((dx / d) * push + ctx.pointer.vx * 3) * dt;
          gr.vy += ((dy / d) * push + ctx.pointer.vy * 3) * dt;
        }
        // Soft sandy return (holds a gentle spoon-track briefly)
        gr.vx += ((gr.hx * w - gx) * 1.4 - gr.vx * 5.5) * dt;
        gr.vy += ((gr.hy * h - gy) * 1.4 - gr.vy * 5.5) * dt;
        gr.x += (gr.vx * dt) / w;
        gr.y += (gr.vy * dt) / h;

        g.fillStyle = U.hsl(gr.h, 46, gr.l, 0.78);
        g.fillRect(gx, gy, gr.sz, gr.sz);
      }
    });
  });

  /* =======================================================================
   * 15. ta_chemesthesis — S339 辣爽, S340 清凉感, S341 麻感, S342 气泡刺激
   *     (WebGL 1.0 shader backdrop + 2D particles + WebAudio + haptics)
   * ===================================================================== */
  scene('ta_chemesthesis', (ctx) => {
    const mode = ctx.params.mode || 'spicy';
    const modeNum = mode === 'spicy' ? 0.0 : mode === 'cooling' ? 1.0 : mode === 'numbing' ? 2.0 : 3.0;
    const A = ctx.audio;
    let inten = 0.45;
    let lastSnd = -1;

    const frag = `
uniform float u_mode;
uniform float u_inten;
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  vec2 m = (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  float dm = length(uv - m);
  vec3 col = vec3(0.03, 0.025, 0.03);
  if (u_mode < 0.5) {
    vec2 p = uv * 3.1 - vec2(0.0, u_time * (0.75 + u_inten * 0.95));
    float n1 = fbm(p);
    float n2 = fbm(p * 1.8 + vec2(n1 * 1.4, -u_time * 0.55));
    float heat = smoothstep(0.24, 0.94, n2 + (0.34 + u_inten * 0.48) * exp(-dm * 2.1));
    vec3 cLow = vec3(0.14, 0.02, 0.02);
    vec3 cMid = vec3(0.88, 0.19, 0.05);
    vec3 cHi  = vec3(1.0, 0.80, 0.25);
    col = mix(cLow, cMid, heat);
    col = mix(col, cHi, smoothstep(0.62, 1.0, heat) * (0.45 + 0.55 * u_inten));
  } else if (u_mode < 1.5) {
    float ang = atan(uv.y - m.y, uv.x - m.x);
    float crystal = abs(cos(ang * 3.0 + fbm(uv * 4.0) * 1.5));
    float n = fbm(uv * 3.5 + vec2(0.0, u_time * 0.26));
    float frost = smoothstep(0.16, 0.92, n * 0.8 + crystal * 0.26 + exp(-dm * 2.0) * (0.35 + u_inten * 0.45));
    col = mix(vec3(0.02, 0.06, 0.09), vec3(0.12, 0.58, 0.68), frost);
    col += vec3(0.55, 0.96, 1.0) * smoothstep(0.68, 1.0, frost) * (0.38 + 0.45 * u_inten);
  } else if (u_mode < 2.5) {
    float vib = sin(u_time * 94.0 + length(uv) * 28.0) * 0.5 + 0.5;
    float ring = sin(dm * 42.0 - u_time * 38.0) * 0.5 + 0.5;
    float n = fbm(uv * 5.2 + vec2(sin(u_time * 18.0) * 0.08, cos(u_time * 22.0) * 0.08));
    float z = (0.35 + 0.65 * u_inten) * (vib * 0.4 + ring * exp(-dm * 2.5) * 0.85);
    col = mix(vec3(0.04, 0.05, 0.06), vec3(0.24, 0.38, 0.14), n);
    col += vec3(0.88, 0.72, 0.22) * z * 0.52;
    col += vec3(0.62, 0.36, 0.95) * ring * exp(-dm * 3.2) * (0.35 + u_inten * 0.55);
  } else {
    float streaks = fbm(vec2(uv.x * 8.0, uv.y * 2.2 - u_time * 1.35));
    float chill = smoothstep(0.92, 0.15, length(uv));
    col = mix(vec3(0.03, 0.05, 0.08), vec3(0.14, 0.25, 0.36), chill);
    col += vec3(0.95, 0.76, 0.42) * streaks * (0.24 + u_inten * 0.28) * chill;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

    const S = ctx.shader(frag, { z: 0, scale: 0.65, uniforms: { u_mode: modeNum, u_inten: () => inten } });
    const C = ctx.canvas2d({ z: 1, alpha: true });
    const g = C.g;

    const pts = Array.from({ length: mode === 'fizz' ? 210 : 120 }, () => ({
      x: U.rand(0, 1), y: U.rand(0, 1), r: U.rand(1.5, mode === 'fizz' ? 5.2 : 6.5),
      sp: U.rand(0.12, 0.52), ph: U.rand(0, TAU), col: U.rand(0, 1),
    }));
    const bursts = [];

    // Tailored continuous chemesthesis audio bed
    let bed1, bed2, lfoBuzz;
    if (A.ok) {
      if (mode === 'spicy') {
        bed1 = A.noise('pink', { gain: 0.04, filter: 'bandpass', freq: 1400, q: 1.2 });
        bed2 = A.osc('sawtooth', 92, { gain: 0.025, attack: 0.5, dest: A.filter('lowpass', 260, 1.2) });
      } else if (mode === 'cooling') {
        bed1 = A.noise('white', { gain: 0.028, filter: 'bandpass', freq: 3400, q: 2.2 });
        bed2 = A.osc('sine', 740, { gain: 0.018, attack: 0.7 });
      } else if (mode === 'numbing') {
        // Authentic 48Hz sanshool tactile buzz via AM modulation!
        const carrierGain = A.gain(0.032);
        bed2 = A.osc('triangle', 144, { gain: 0.65, dest: carrierGain });
        lfoBuzz = A.lfo(carrierGain.gain, 48, 0.026, 'sine');
        bed1 = { gain: carrierGain };
      } else {
        // Crisp CO2 carbonation fizz
        bed1 = A.noise('white', { gain: 0.042, filter: 'highpass', freq: 5200, q: 0.8 });
      }
    }

    const triggerPulse = (x, y) => {
      inten = Math.min(1, inten + 0.34);
      const pan = (x / C.w - 0.5) * 0.9;
      if (mode === 'spicy') {
        ctx.caption(inten > 0.78 ? '热辣飙升 · 酣畅暴汗！' : '灼热蔓延 · 辣爽痛快', 1500);
        if (A.ok) {
          A.click({ freq: 2400, q: 1.2, dur: 0.09, gain: 0.22, pan });
          A.thump({ freq: 115, to: 48, dur: 0.22, gain: 0.25, click: false });
        }
      } else if (mode === 'cooling') {
        ctx.flash('#8ff7ff', 190, 0.24);
        ctx.caption('薄荷冰息 · 一口透心凉', 1500);
        if (A.ok) {
          A.click({ noise: 'white', filter: 'bandpass', freq: 4200, q: 1.4, dur: 0.22, gain: 0.14, pan });
          A.chord([76, 83, 88], { midi: true, strum: 0.03, dur: 0.7, release: 1.1, gain: 0.09 });
        }
      } else if (mode === 'numbing') {
        ctx.haptic([16, 20, 16, 20, 16, 20]);
        ctx.caption('花椒 50Hz 细密电流酥麻', 1500);
        if (A.ok) {
          for (let i = 0; i < 6; i++) A.click({ when: i * 0.022, freq: clampF(3600 + i * 420), q: 3.5, dur: 0.012, gain: 0.13, pan });
        }
      } else {
        ctx.caption('细密气泡炸裂 · 利落杀口！', 1400);
        for (let i = 0; i < 14; i++) bursts.push({ x: x + U.rand(-60, 60), y: y + U.rand(-60, 60), r: U.rand(4, 15), life: 1 });
        if (A.ok) {
          for (let i = 0; i < 8; i++) A.click({ when: i * 0.018, freq: clampF(5200 + U.rand(0, 3200)), q: 2.2, dur: 0.015, gain: 0.16, pan: U.clamp(pan + U.rand(-0.3, 0.3), -0.8, 0.8) });
        }
      }
    };

    ctx.on('down', (p) => triggerPulse(p.x, p.y));
    ctx.on('move', (p) => {
      if (Math.hypot(p.vx, p.vy) > 10) {
        inten = Math.min(1, inten + 0.02);
        if (mode === 'fizz' && A.ok && ctx.t - lastSnd > 0.07) {
          lastSnd = ctx.t;
          A.click({ freq: U.rand(5500, 9000), q: 2.4, dur: 0.012, gain: 0.1, pan: (p.nx - 0.5) * 1.1 });
        }
      }
    });

    ctx.onFrame((t, dt) => {
      inten = U.lerp(inten, ctx.pointer.down ? 1 : 0.42, dt * (ctx.pointer.down ? 2.5 : 0.45));
      const w = C.w, h = C.h;
      if (S.ok) C.clear();
      else bgSpot(g, w, h, mode === 'cooling' ? '#0b323e' : mode === 'spicy' ? '#3a0c06' : '#1b1d12', '#060608', w * 0.5, h * 0.5, Math.max(w, h) * 0.7);

      if (A.ok && bed1 && bed1.gain && bed1.gain.gain) {
        const base = mode === 'numbing' ? (0.02 + inten * 0.045) : (0.022 + inten * 0.055);
        bed1.gain.gain.setTargetAtTime(base, A.now(), 0.12);
      }

      if (mode === 'spicy') {
        // Rising glowing chili embers
        for (const p of pts) {
          p.y -= p.sp * (0.55 + inten * 1.1) * dt;
          if (p.y < -0.05) { p.y = 1.05; p.x = U.rand(0, 1); }
          const x = p.x * w + Math.sin(t * 3 + p.ph) * 18;
          const y = p.y * h;
          g.fillStyle = U.hsl(U.lerp(8, 46, p.col), 98, 62, 0.55 + inten * 0.35);
          g.beginPath(); g.arc(x, y, p.r * (0.6 + inten * 0.6), 0, TAU); g.fill();
        }
      } else if (mode === 'cooling') {
        // Geometric 6-point mint frost needles drifting & twinkling
        for (const p of pts) {
          p.y += p.sp * 0.35 * dt;
          if (p.y > 1.05) { p.y = -0.05; p.x = U.rand(0, 1); }
          const x = p.x * w + Math.cos(t * 1.4 + p.ph) * 14;
          const y = p.y * h;
          const r = p.r * (1.2 + inten * 0.9);
          g.save();
          g.translate(x, y);
          g.rotate(t * 0.4 + p.ph);
          g.strokeStyle = `rgba(192,252,255,${0.32 + inten * 0.45})`;
          g.lineWidth = 1.2;
          for (let k = 0; k < 3; k++) {
            const a = (k / 3) * Math.PI;
            g.beginPath();
            g.moveTo(-Math.cos(a) * r, -Math.sin(a) * r);
            g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            g.stroke();
          }
          g.restore();
        }
      } else if (mode === 'numbing') {
        // Prickly high-frequency buzzing micro-sparks (sichuan peppercorn)
        for (const p of pts) {
          const jx = (Math.random() - 0.5) * (5 + inten * 11);
          const jy = (Math.random() - 0.5) * (5 + inten * 11);
          const x = p.x * w + jx;
          const y = p.y * h + jy;
          const blink = Math.sin(t * 55 + p.ph) > 0.15 ? 1 : 0.25;
          g.fillStyle = p.col > 0.45 ? `rgba(255,226,112,${blink * (0.4 + inten * 0.55)})` : `rgba(195,140,255,${blink * (0.4 + inten * 0.55)})`;
          g.beginPath(); g.arc(x, y, p.r * 0.55, 0, TAU); g.fill();
        }
      } else {
        // Crisp vertical CO2 effervescence streams + sparkling burst stars!
        for (const p of pts) {
          p.y -= p.sp * (1.1 + inten * 1.4) * dt;
          if (p.y < 0.04) {
            if (Math.random() < 0.35 && bursts.length < 40) bursts.push({ x: p.x * w, y: p.y * h, r: U.rand(4, 11), life: 1 });
            p.y = 1.03; p.x = U.rand(0.05, 0.95);
          }
          const x = p.x * w + Math.sin(t * 9 + p.ph) * 2.5;
          const y = p.y * h;
          g.beginPath(); g.arc(x, y, p.r, 0, TAU);
          g.strokeStyle = `rgba(255,248,225,${0.48 + inten * 0.38})`;
          g.lineWidth = 1.3; g.stroke();
          g.fillStyle = 'rgba(255,255,255,0.75)';
          g.beginPath(); g.arc(x - p.r * 0.3, y - p.r * 0.3, p.r * 0.25, 0, TAU); g.fill();
        }
        for (let i = bursts.length - 1; i >= 0; i--) {
          const b = bursts[i];
          b.life -= dt * 3.2;
          if (b.life <= 0) { bursts.splice(i, 1); continue; }
          g.strokeStyle = `rgba(255,250,224,${b.life * 0.85})`;
          g.lineWidth = 1.4;
          const rr = b.r * (1.5 - b.life * 0.5);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * TAU;
            g.beginPath();
            g.moveTo(b.x + Math.cos(a) * rr * 0.4, b.y + Math.sin(a) * rr * 0.4);
            g.lineTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr);
            g.stroke();
          }
        }
      }
    });
  });

  /* =======================================================================
   * 16. ta_temp_contrast — S343 冷热反差 (Frosty gelato on hot molten brownie)
   * ===================================================================== */
  scene('ta_temp_contrast', (ctx) => {
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    let zone = 0; // -1 cold top, +1 hot bottom
    let lastZone = 0;
    let biteFlash = 0;
    const steam = Array.from({ length: 24 }, () => ({ x: U.rand(-1, 1), y: U.rand(0, 1), sp: U.rand(0.18, 0.4), sz: U.rand(10, 26), cold: false }));
    const mist = Array.from({ length: 24 }, () => ({ x: U.rand(-1, 1), y: U.rand(0, 1), sp: U.rand(0.14, 0.32), sz: U.rand(8, 22), cold: true }));
    const rev = A.ok ? A.reverb(2.4, 2.2, 0.5) : null;

    const playTemp = (isCold) => {
      if (!A.ok) return;
      if (isCold) {
        A.chord([76, 81, 88], { midi: true, strum: 0.02, dur: 0.55, release: 0.9, gain: 0.1, dest: rev });
      } else {
        A.chord([48, 55, 60], { midi: true, strum: 0.03, dur: 0.9, release: 1.0, gain: 0.13, dest: rev });
      }
    };

    ctx.on('down', () => {
      biteFlash = 1;
      ctx.caption('一口同尝 · -6°C 冰爽 × 65°C 滚烫！', 1900);
      playTemp(true);
      ctx.after(140, () => playTemp(false));
    });

    ctx.on('move', (p) => {
      const F = focal(C.w, C.h);
      const z = p.y < F.cy ? -1 : 1;
      zone = z;
      if (z !== lastZone) {
        lastZone = z;
        playTemp(z < 0);
        ctx.caption(z < 0 ? '-6°C 冰凉顺滑奶香' : '65°C 滚烫浓郁可可', 1100);
      }
    });

    ctx.onFrame((t, dt) => {
      biteFlash *= Math.exp(-dt * 2.5);
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const R = F.r * 0.94;

      // Split thermal atmosphere (cool glacial blue-indigo top vs warm ember amber bottom)
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#071624');
      bg.addColorStop(0.48, '#100c14');
      bg.addColorStop(1, '#260d07');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Hot molten chocolate brownie slab below focal line
      const bw = R * 1.24, bh = R * 0.68, by = F.cy + R * 0.1;
      const hotGlow = g.createRadialGradient(F.cx, by + bh * 0.4, 12, F.cx, by + bh * 0.4, bw * 1.5);
      hotGlow.addColorStop(0, 'rgba(255,112,38,0.48)');
      hotGlow.addColorStop(1, 'rgba(255,70,20,0)');
      g.fillStyle = hotGlow;
      g.beginPath(); g.arc(F.cx, by + bh * 0.4, bw * 1.5, 0, TAU); g.fill();

      g.beginPath();
      g.roundRect ? g.roundRect(F.cx - bw, by, bw * 2, bh, 18) : g.rect(F.cx - bw, by, bw * 2, bh);
      const brG = g.createLinearGradient(F.cx, by, F.cx, by + bh);
      brG.addColorStop(0, '#6a2c16');
      brG.addColorStop(0.5, '#3b150a');
      brG.addColorStop(1, '#1f0904');
      g.fillStyle = brG; g.fill();
      g.strokeStyle = 'rgba(255,155,75,0.45)'; g.lineWidth = 2; g.stroke();

      // Frosty sculpted vanilla gelato scoop resting on top
      const sr = R * 0.68, sy = F.cy - sr * 0.28;
      const coldGlow = g.createRadialGradient(F.cx, sy, 10, F.cx, sy, sr * 1.85);
      coldGlow.addColorStop(0, 'rgba(155,235,255,0.42)');
      coldGlow.addColorStop(1, 'rgba(100,205,255,0)');
      g.fillStyle = coldGlow;
      g.beginPath(); g.arc(F.cx, sy, sr * 1.85, 0, TAU); g.fill();

      g.beginPath();
      g.arc(F.cx, sy, sr, Math.PI * 0.92, Math.PI * 2.08);
      g.quadraticCurveTo(F.cx, sy + sr * 0.45, F.cx - sr * 0.96, sy + sr * 0.22);
      g.closePath();
      const icG = g.createRadialGradient(F.cx - sr * 0.3, sy - sr * 0.3, 6, F.cx, sy, sr);
      icG.addColorStop(0, '#ffffff');
      icG.addColorStop(0.65, '#e8f6ff');
      icG.addColorStop(1, '#a9d5ec');
      g.fillStyle = icG; g.fill();

      // Luminous thermal-collision melting ribbon right at the contact seam!
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const x = F.cx - bw * 0.85 + u * bw * 1.7;
        const y = by + 2 + Math.sin(u * 10 + t * 3.2) * (6 + biteFlash * 10);
        i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.strokeStyle = `rgba(255,228,192,${0.55 + biteFlash * 0.4})`;
      g.lineWidth = 4.5; g.lineCap = 'round'; g.stroke();

      // Rising hot steam & sinking frosty mist crossing paths
      for (const s of steam) {
        s.y = (s.y + s.sp * dt) % 1;
        const x = F.cx + s.x * bw * 0.95 + Math.sin(t * 2 + s.x * 6) * 14;
        const y = by + bh * 0.4 - s.y * R * 1.45;
        g.fillStyle = `rgba(255,172,102,${Math.sin(s.y * Math.PI) * 0.16})`;
        g.beginPath(); g.arc(x, y, s.sz, 0, TAU); g.fill();
      }
      for (const m of mist) {
        m.y = (m.y + m.sp * dt) % 1;
        const x = F.cx + m.x * sr * 1.15;
        const y = sy - sr * 0.4 + m.y * R * 1.1;
        g.fillStyle = `rgba(175,238,255,${Math.sin(m.y * Math.PI) * 0.15})`;
        g.beginPath(); g.arc(x, y, m.sz, 0, TAU); g.fill();
      }

      // Clean temperature callouts (responsive for desktop & mobile)
      g.font = '600 13px var(--sans)';
      if (w >= 860) {
        g.textAlign = 'left';
        g.fillStyle = '#a8ecff';
        g.fillText('-6°C 冰霜奶油', F.cx + bw + 18, sy);
        g.fillStyle = '#ffaa66';
        g.fillText('65°C 滚烫布朗尼', F.cx + bw + 18, by + bh * 0.55);
      } else {
        g.textAlign = 'center';
        g.fillStyle = '#a8ecff';
        g.fillText('-6°C 冰霜奶油', F.cx, sy - sr - 14);
        g.fillStyle = '#ffaa66';
        g.fillText('65°C 滚烫布朗尼', F.cx, by + bh + 22);
      }
    });
  });

  /* =======================================================================
   * 17. ta_cooking — S344 美拉德香, S345 焦糖化, S347 慢炖软烂
   * ===================================================================== */
  scene('ta_cooking', (ctx) => {
    const mode = ctx.params.mode || 'maillard';
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    if (mode === 'maillard' || mode === 'caramel') {
      const isMail = mode === 'maillard';
      const tMin = isMail ? 95 : 105;
      const tMax = isMail ? 205 : 195;
      let temp = isMail ? 156 : 166;
      let targetTemp = temp;
      let goldenMsg = false;

      const bar = mountUI(ctx, `
        <span class="ta_lbl">${isMail ? '煎烤温度' : '糖液温度'}</span>
        <input class="ta_range" type="range" min="${tMin}" max="${tMax}" value="${temp}" />
        <span class="ta_val">${temp}°C</span>
      `);
      const rng = bar.querySelector('.ta_range');
      const valEl = bar.querySelector('.ta_val');
      const setT = (v) => {
        targetTemp = U.clamp(v, tMin, tMax);
        rng.value = Math.round(targetTemp);
        valEl.textContent = `${Math.round(targetTemp)}°C`;
      };
      rng.oninput = () => setT(+rng.value);

      let sizzle;
      if (A.ok) {
        sizzle = A.noise('white', { gain: 0.035, filter: 'bandpass', freq: isMail ? 3400 : 1800, q: 1.2 });
      }
      const sparks = [];
      const sugarCrystals = Array.from({ length: 130 }, () => ({ a: U.rand(0, TAU), d: Math.sqrt(U.rand(0, 1)) * 0.85, sz: U.rand(3, 7) }));

      ctx.on('move', (p) => { if (p.down) setT(U.lerp(tMin, tMax, U.clamp((p.nx - 0.12) / 0.76, 0, 1))); });
      ctx.on('down', (p) => {
        setT(U.lerp(tMin, tMax, U.clamp((p.nx - 0.12) / 0.76, 0, 1)));
        if (A.ok && !isMail) playBubble(A, U.rand(260, 420), 0.12);
      });

      ctx.onFrame((t, dt) => {
        temp = U.lerp(temp, targetTemp, Math.min(1, dt * 5));
        const prog = U.clamp((temp - tMin) / (tMax - tMin), 0, 1);
        const sweetLo = isMail ? 140 : 155;
        const sweetHi = isMail ? 175 : 176;
        const inGold = temp >= sweetLo && temp <= sweetHi;
        const burnt = temp > (isMail ? 188 : 184);

        if (inGold && !goldenMsg) {
          goldenMsg = true;
          ctx.caption(isMail ? '美拉德黄金区 · 烘烤坚果肉香四溢' : '琥珀焦糖化 · 焦甜浓郁而不焦苦', 2000);
          if (A.ok) A.chord([55, 62, 67, 71], { midi: true, strum: 0.04, dur: 1.1, release: 1.2, gain: 0.1 });
        } else if (!inGold) {
          goldenMsg = false;
        }

        if (A.ok && sizzle) {
          const sizGain = isMail ? (0.012 + prog * 0.068) : (0.008 + prog * 0.035);
          sizzle.gain.gain.setTargetAtTime(sizGain, A.now(), 0.1);
          if (sizzle.filter) sizzle.filter.frequency.setTargetAtTime(clampF((isMail ? 2400 : 1200) + prog * 2800), A.now(), 0.1);
          if (Math.random() < (isMail ? prog * 0.22 : prog * 0.14)) {
            if (isMail) A.click({ freq: U.rand(4000, 7600), q: 2, dur: 0.014, gain: 0.09 * prog });
            else playBubble(A, U.rand(210, 380), 0.08 * prog);
          }
        }

        const w = C.w, h = C.h;
        const F = focal(w, h);
        const R = F.r * 1.1;
        bgSpot(g, w, h, U.hsl(burnt ? 10 : 28, burnt ? 20 : 58, 10 + (inGold ? 8 : 2)), '#070505', F.cx, F.cy, R * 2.5);

        if (isMail) {
          // Cast iron skillet sear
          g.beginPath(); g.arc(F.cx, F.cy, R * 1.14, 0, TAU);
          g.fillStyle = '#1b1817'; g.fill();
          g.strokeStyle = `rgba(255,140,60,${0.18 + prog * 0.45})`; g.lineWidth = 3; g.stroke();

          // Marbled steak / artisan crust transforming raw → golden-mahogany → charred
          const crustL = burnt ? 13 : U.lerp(66, 26, U.smooth(105, 178, temp));
          const crustH = burnt ? 14 : U.lerp(4, 28, U.smooth(105, 168, temp));
          const crustS = burnt ? 22 : U.lerp(56, 74, U.smooth(110, 165, temp));
          g.save();
          g.translate(F.cx, F.cy);
          g.beginPath();
          g.ellipse(0, 0, R * 0.88, R * 0.62, -0.15, 0, TAU);
          const sg = g.createRadialGradient(-R * 0.2, -R * 0.15, 10, 0, 0, R * 0.92);
          sg.addColorStop(0, U.hsl(crustH + 6, crustS, crustL + 12));
          sg.addColorStop(1, U.hsl(crustH, crustS, Math.max(8, crustL - 10)));
          g.fillStyle = sg; g.fill();
          g.clip();
          // Sear grill lines darkening cleanly in Maillard range
          const searA = U.smooth(125, 168, temp) * 0.72;
          g.strokeStyle = `rgba(42,16,6,${searA})`;
          g.lineWidth = 10;
          for (let k = -3; k <= 3; k++) {
            g.beginPath();
            g.moveTo(-R, k * 28 - 25); g.lineTo(R, k * 28 + 35);
            g.stroke();
          }
          g.restore();
        } else {
          // Copper pan caramelization: white sugar crystals → clear melt → deep amber glossy caramel
          g.beginPath(); g.arc(F.cx, F.cy, R * 1.12, 0, TAU);
          g.fillStyle = '#4e2918'; g.fill();
          g.strokeStyle = '#c87d4a'; g.lineWidth = 5; g.stroke();

          g.save();
          g.beginPath(); g.arc(F.cx, F.cy, R * 0.98, 0, TAU); g.clip();
          const meltP = U.smooth(115, 152, temp);
          const ambP = U.smooth(142, 178, temp);
          const cg = g.createRadialGradient(F.cx - R * 0.2, F.cy - R * 0.2, 8, F.cx, F.cy, R);
          cg.addColorStop(0, burnt ? '#291007' : U.hsl(U.lerp(48, 30, ambP), U.lerp(18, 92, ambP), U.lerp(82, 46, ambP)));
          cg.addColorStop(1, burnt ? '#120604' : U.hsl(U.lerp(44, 22, ambP), U.lerp(12, 88, ambP), U.lerp(66, 22, ambP)));
          g.fillStyle = cg;
          g.fillRect(F.cx - R, F.cy - R, R * 2, R * 2);

          // Unmelted white sugar crystals vanishing as temp climbs past 145°C
          if (meltP < 0.95) {
            for (const c of sugarCrystals) {
              const x = F.cx + Math.cos(c.a) * c.d * R;
              const y = F.cy + Math.sin(c.a) * c.d * R;
              g.fillStyle = `rgba(255,252,248,${(1 - meltP) * 0.8})`;
              g.fillRect(x, y, c.sz * (1 - meltP * 0.6), c.sz * (1 - meltP * 0.6));
            }
          }
          // Glossy bubbling caramel rings
          if (meltP > 0.25) {
            for (let k = 0; k < 10; k++) {
              const bp = (t * (0.45 + prog * 0.7) + k * 0.37) % 1;
              const bx = F.cx + Math.cos(k * 2.1) * R * 0.56;
              const by = F.cy + Math.sin(k * 1.7) * R * 0.52;
              g.beginPath(); g.arc(bx, by, 4 + bp * 16, 0, TAU);
              g.strokeStyle = `rgba(255,232,168,${(1 - bp) * meltP * 0.55})`;
              g.lineWidth = 2; g.stroke();
            }
          }
          g.restore();
        }

        // Rising fragrant wisps / sizzle sparks
        if (Math.random() < 0.3 + prog * 0.5 && sparks.length < 90) {
          sparks.push({ x: F.cx + U.rand(-R * 0.7, R * 0.7), y: F.cy + U.rand(-R * 0.4, R * 0.4), vy: -U.rand(45, 130), vx: U.rand(-22, 22), r: U.rand(3, 14), life: 1, smoke: burnt });
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt * 0.85;
          if (sp.life <= 0) { sparks.splice(i, 1); continue; }
          g.fillStyle = sp.smoke ? `rgba(110,105,108,${sp.life * 0.25})` : `rgba(255,204,116,${sp.life * (inGold ? 0.5 : 0.26)})`;
          g.beginPath(); g.arc(sp.x, sp.y, sp.r * (1.3 - sp.life * 0.4), 0, TAU); g.fill();
        }

        // Status tag cleanly beneath pan
        g.fillStyle = burnt ? '#ff8b78' : inGold ? '#ffdf92' : 'rgba(245,235,220,0.6)';
        g.font = '600 13px var(--sans)';
        g.textAlign = 'center';
        const stTxt = burnt ? '温度过高 · 趋近焦苦炭化' : inGold ? (isMail ? '★ 黄金美拉德区间 · 焦香四溢' : '★ 琥珀焦糖化 · 焦甜圆润') : '升温中 · 静待香气生成';
        g.fillText(stTxt, F.cx, F.cy + R * 1.32);
      });
      return;
    }

    // mode === 'braise' (S347 慢炖软烂 — slow wet-heat clay pot tenderizing meat fibers)
    let hours = 3.0;
    let targetHours = 3.0;
    const chunks = [
      { ox: -0.42, oy: -0.25, split: 0 },
      { ox: 0.36, oy: -0.22, split: 0 },
      { ox: -0.28, oy: 0.34, split: 0 },
      { ox: 0.38, oy: 0.28, split: 0 },
    ];
    const bar = mountUI(ctx, `
      <span class="ta_lbl">小火慢炖 (92°C)</span>
      <input class="ta_range" type="range" min="2" max="40" value="30" />
      <span class="ta_val">3.0h</span>
    `);
    const rng = bar.querySelector('.ta_range');
    const valEl = bar.querySelector('.ta_val');
    rng.oninput = () => {
      targetHours = +rng.value / 10;
      valEl.textContent = `${targetHours.toFixed(1)}h`;
      if (targetHours < 1.2) chunks.forEach((c) => { c.split = 0; });
    };

    const bubs = [];
    ctx.every(420, () => {
      const F = focal(C.w, C.h);
      bubs.push({ x: F.cx + U.rand(-F.r * 0.7, F.r * 0.7), y: F.cy + U.rand(-F.r * 0.6, F.r * 0.6), r: 3, life: 1 });
      if (A.ok && Math.random() < 0.55) playBubble(A, U.rand(115, 205), 0.08);
    });

    ctx.on('down', (p) => {
      const F = focal(C.w, C.h);
      const tender = U.smooth(0.8, 3.2, hours);
      let hit = false;
      for (const ch of chunks) {
        const cx = F.cx + ch.ox * F.r, cy = F.cy + ch.oy * F.r;
        if (Math.hypot(p.x - cx, p.y - cy) < F.r * 0.45) {
          hit = true;
          if (tender > 0.55) {
            ch.split = Math.min(1, ch.split + 0.55);
            ctx.caption('胶原已化 · 筷子一碰即酥烂分开', 1700);
            if (A.ok) A.tone(175, { type: 'sine', glide: 135, glideTime: 0.35, dur: 0.4, release: 0.45, gain: 0.13 });
          } else {
            ctx.shake(4, 100);
            ctx.caption('炖煮尚短 · 肌理仍偏紧实', 1400);
            if (A.ok) A.thump({ freq: 150, to: 80, dur: 0.12, gain: 0.18, click: false });
          }
        }
      }
      if (!hit && tender > 0.55) chunks.forEach((ch) => { ch.split = Math.min(1, ch.split + 0.35); });
    });

    ctx.onFrame((t, dt) => {
      hours = U.lerp(hours, targetHours, Math.min(1, dt * 4));
      const tender = U.smooth(0.6, 3.4, hours);
      const w = C.w, h = C.h;
      const F = focal(w, h);
      const R = F.r * 1.16;
      bgSpot(g, w, h, 'rgba(72,32,14,0.48)', '#070505', F.cx, F.cy, R * 2.5);

      // Clay pot rim + rich mahogany glossy braising broth
      g.beginPath(); g.arc(F.cx, F.cy, R + 12, 0, TAU);
      g.fillStyle = '#2d1c16'; g.fill();
      g.beginPath(); g.arc(F.cx, F.cy, R, 0, TAU);
      const bg = g.createRadialGradient(F.cx - R * 0.2, F.cy - R * 0.2, 10, F.cx, F.cy, R);
      bg.addColorStop(0, U.hsl(22, 74, 24 + tender * 8));
      bg.addColorStop(1, '#1d0a04');
      g.fillStyle = bg; g.fill();

      // Braised meat chunks that visibly soften, glisten & part into tender fibers
      for (const ch of chunks) {
        const cx = F.cx + ch.ox * F.r, cy = F.cy + ch.oy * F.r;
        const sz = F.r * 0.32;
        const sep = ch.split * 18 * tender;
        [-1, 1].forEach((side) => {
          g.save();
          g.translate(cx + side * sep, cy + side * sep * 0.4);
          g.beginPath();
          g.roundRect ? g.roundRect(-sz * 0.8, -sz * 0.55, sz * 1.6, sz * 1.1, 8 + tender * 14) : g.rect(-sz * 0.8, -sz * 0.55, sz * 1.6, sz * 1.1);
          g.fillStyle = U.hsl(18, 62, 22 + tender * 10);
          g.fill();
          // Glossy caramelized collagen sheen
          g.strokeStyle = `rgba(255,198,125,${0.18 + tender * 0.42})`;
          g.lineWidth = 2.5;
          g.stroke();
          g.restore();
        });
      }

      // Cozy slow-simmering bubbles
      for (let i = bubs.length - 1; i >= 0; i--) {
        const b = bubs[i];
        b.r += dt * 16; b.life -= dt * 0.85;
        if (b.life <= 0) { bubs.splice(i, 1); continue; }
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU);
        g.strokeStyle = `rgba(255,210,145,${b.life * 0.45})`;
        g.lineWidth = 1.6; g.stroke();
      }
    });
  });

  /* =======================================================================
   * 18. ta_emulsion — S346 乳化 (Whisk oil & water droplets into velvet sauce)
   * ===================================================================== */
  scene('ta_emulsion', (ctx) => {
    const C = ctx.canvas2d();
    const g = C.g;
    const A = ctx.audio;

    let emul = 0.08; // 0 separated oil+water -> 1 glossy stabilized velvety sauce!
    let whiskEnergy = 0;
    let lockedMsg = false;
    let lastSnd = -1;
    const whiskTrail = [];

    const drops = Array.from({ length: 44 }, (_, i) => ({
      oil: i % 2 === 0,
      a: (i / 44) * TAU + U.rand(-0.2, 0.2),
      d: U.rand(0.14, 0.82),
      r: U.rand(14, 34),
      sp: U.rand(0.18, 0.55) * (i % 2 ? 1 : -1),
    }));

    const bar = mountUI(ctx, `
      <span class="ta_lbl">乳化度</span>
      <span class="ta_val" id="ta_em_v">8%</span>
      <button class="ta_pill" id="ta_em_rst">重新分层</button>
    `);
    const valEl = bar.querySelector('#ta_em_v');
    bar.querySelector('#ta_em_rst').onclick = () => {
      emul = 0.04; lockedMsg = false; whiskEnergy = 0;
      ctx.caption('油水重新分层 · 快速画圈搅拌乳化', 1600);
    };

    let swirlNoise;
    if (A.ok) swirlNoise = A.noise('pink', { gain: 0.008, filter: 'bandpass', freq: 900, q: 1.5 });

    ctx.on('move', (p) => {
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 2.5) {
        const gain = sp * (p.down ? 0.0038 : 0.0022);
        whiskEnergy = Math.min(1.5, whiskEnergy + sp * 0.025);
        emul = Math.min(1, emul + gain);
        whiskTrail.push({ x: p.x, y: p.y, life: 1 });
        if (whiskTrail.length > 36) whiskTrail.shift();
        if (A.ok && ctx.t - lastSnd > 0.11) {
          lastSnd = ctx.t;
          if (emul < 0.6) playBubble(A, U.rand(260, 480), 0.075, (p.nx - 0.5) * 0.9);
          else A.tone(clampF(240 + emul * 200), { type: 'sine', attack: 0.02, dur: 0.2, release: 0.24, gain: 0.065 });
        }
      }
    });
    ctx.on('down', () => { whiskEnergy = Math.min(1.5, whiskEnergy + 0.5); emul = Math.min(1, emul + 0.08); });

    ctx.onFrame((t, dt) => {
      whiskEnergy *= Math.exp(-dt * 2.2);
      // Before reaching stable emulsion (>0.88), oil & water slowly separate slightly if unstirred
      if (emul < 0.88 && whiskEnergy < 0.1) emul = Math.max(0.05, emul - dt * 0.025);
      if (emul >= 0.92 && !lockedMsg) {
        lockedMsg = true;
        ctx.caption('油水彻底相融 · 化作稳定丝滑浓酱！', 2200);
        if (A.ok) A.chord([55, 62, 67, 71, 74], { midi: true, strum: 0.04, dur: 1.3, release: 1.5, gain: 0.13 });
      }
      valEl.textContent = `${Math.round(emul * 100)}%`;

      if (A.ok && swirlNoise) {
        swirlNoise.gain.gain.setTargetAtTime(0.005 + Math.min(0.05, whiskEnergy * 0.038), A.now(), 0.08);
        if (swirlNoise.filter) swirlNoise.filter.frequency.setTargetAtTime(clampF(U.lerp(1350, 460, emul)), A.now(), 0.1);
      }

      const w = C.w, h = C.h;
      const F = focal(w, h);
      const R = F.r * 1.24;
      bgSpot(g, w, h, U.hsl(U.lerp(200, 42, emul), U.lerp(24, 52, emul), 10 + emul * 8), '#070708', F.cx, F.cy, R * 2.4);

      // Mixing bowl rim
      g.beginPath(); g.arc(F.cx, F.cy, R + 11, 0, TAU);
      g.fillStyle = '#2c241d'; g.fill();
      g.strokeStyle = 'rgba(255,228,185,0.22)'; g.lineWidth = 2; g.stroke();

      g.save();
      g.beginPath(); g.arc(F.cx, F.cy, R, 0, TAU); g.clip();

      // Base liquid morphs smoothly from dark clear broth → luminous creamy golden-ivory velvet sauce!
      const bg = g.createRadialGradient(F.cx - R * 0.22, F.cy - R * 0.22, 8, F.cx, F.cy, R);
      bg.addColorStop(0, U.hsl(U.lerp(196, 44, emul), U.lerp(26, 78, emul), U.lerp(19, 82, emul)));
      bg.addColorStop(0.7, U.hsl(U.lerp(205, 40, emul), U.lerp(22, 72, emul), U.lerp(12, 62, emul)));
      bg.addColorStop(1, U.hsl(U.lerp(210, 34, emul), U.lerp(18, 65, emul), U.lerp(8, 38, emul)));
      g.fillStyle = bg;
      g.fillRect(F.cx - R, F.cy - R, R * 2, R * 2);

      // Silky creamy spiral swirls emerging as emulsification rises!
      if (emul > 0.25) {
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          for (let i = 0; i <= 44; i++) {
            const p = i / 44;
            const ang = p * TAU * 1.6 + t * (0.6 + whiskEnergy * 2.4) + k * (TAU / 5);
            const rr = p * R * 0.92;
            const x = F.cx + Math.cos(ang) * rr, y = F.cy + Math.sin(ang) * rr;
            i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.strokeStyle = `rgba(255,250,234,${(emul - 0.25) * 0.45})`;
          g.lineWidth = 5 + emul * 10;
          g.lineCap = 'round';
          g.stroke();
        }
      }

      // Oil & water droplets shearing into ever-smaller suspended micro-droplets until fused!
      const dropScale = Math.max(0.12, 1 - emul * 0.9);
      const dropAlpha = Math.max(0.08, 1 - emul * 0.88);
      for (const d of drops) {
        d.a += dt * (d.sp + whiskEnergy * 3.8);
        const rr = R * d.d;
        const x = F.cx + Math.cos(d.a) * rr;
        const y = F.cy + Math.sin(d.a) * rr;
        const sz = d.r * dropScale;
        g.beginPath();
        g.arc(x, y, sz, 0, TAU);
        g.fillStyle = d.oil
          ? `rgba(246,192,38,${dropAlpha * 0.88})`
          : `rgba(170,224,238,${dropAlpha * 0.55})`;
        g.fill();
        if (sz > 5) {
          g.strokeStyle = d.oil ? `rgba(255,238,145,${dropAlpha * 0.65})` : `rgba(225,248,255,${dropAlpha * 0.4})`;
          g.lineWidth = 1.4;
          g.stroke();
        }
      }
      g.restore();

      // Sleek whisking trail
      for (let i = whiskTrail.length - 1; i >= 0; i--) {
        const tr = whiskTrail[i];
        tr.life -= dt * 2.6;
        if (tr.life <= 0) { whiskTrail.splice(i, 1); continue; }
        if (i > 0) {
          g.beginPath();
          g.moveTo(whiskTrail[i - 1].x, whiskTrail[i - 1].y);
          g.lineTo(tr.x, tr.y);
          g.strokeStyle = `rgba(255,250,238,${tr.life * 0.42})`;
          g.lineWidth = 3 * tr.life;
          g.stroke();
        }
      }
    });
  });

  /* =======================================================================
   * Complete Mapping — ALL 47 Taste & Mouthfeel Entries (S301–S347)
   * ===================================================================== */
  map({
    // 味觉和风味结构 (S301–S312)
    S301: { scene: 'ta_umami',         p: { mode: 'umami' },        hint: '搅动高汤，或切换淡盐水对比鲜味' },
    S302: { scene: 'ta_synergy',       p: {},                       hint: '拖动两颗食材靠近，触发鲜味倍增' },
    S303: { scene: 'ta_umami',         p: { mode: 'kokumi' },       hint: '调节厚度滑块，感受味道变得圆润绵长' },
    S304: { scene: 'ta_balance',       p: { mode: 'sweet_sour' },   hint: '左右拖动，寻找甜与酸的黄金平衡点' },
    S305: { scene: 'ta_balance',       p: { mode: 'bittersweet' },  hint: '左右拖动，用微苦衬出深邃甜味' },
    S306: { scene: 'ta_balance',       p: { mode: 'bright_acid' },  hint: '点击果酸棱镜，或切换酸感对比' },
    S307: { scene: 'ta_umami',         p: { mode: 'body' },         hint: '切换醇厚度并晃动杯身，感受分量感' },
    S308: { scene: 'ta_aftertaste',    p: { mode: 'finish' },       hint: '点击轻啜，静听风味悠长回荡' },
    S309: { scene: 'ta_aftertaste',    p: { mode: 'huigan' },       hint: '点击品茶，等两秒感受喉底回甘' },
    S310: { scene: 'ta_saliva',        p: {},                       hint: '轻触或滑动，看酸香引出满口生津' },
    S311: { scene: 'ta_retronasal',    p: {},                       hint: '点击咀嚼吞咽，对比捏鼻与通气' },
    S312: { scene: 'ta_complexity',    p: {},                       hint: '缓慢移动细品，依次展开五重风味' },

    // 咬断、咀嚼与结构 (S313–S326)
    S313: { scene: 'ta_crisp',         p: { mode: 'crisp' },        hint: '轻点咬下，听一声利落清脆断裂' },
    S314: { scene: 'ta_crisp',         p: { mode: 'crunch' },       hint: '连续点击咀嚼，听持续结实嘎嘣声' },
    S315: { scene: 'ta_crisp',         p: { mode: 'crumbly' },      hint: '轻轻一点，感受酥饼瞬间化作细渣' },
    S316: { scene: 'ta_crisp',         p: { mode: 'flaky' },        hint: '点击或划过酥皮，看薄层逐片碎落' },
    S317: { scene: 'ta_soft_bite',     p: { mode: 'tender' },       hint: '点击或轻划，感受细柔肌理一咬即断' },
    S318: { scene: 'ta_soft_bite',     p: { mode: 'silky_tender' }, hint: '轻滑感受顺滑表面，点击舀下嫩滑一口' },
    S319: { scene: 'ta_chew',          p: { mode: 'glutinous' },    hint: '按住拖动拉丝，感受软绵微黏包裹' },
    S320: { scene: 'ta_chew',          p: { mode: 'qtan' },         hint: '按压再松手，看它Q弹有力回弹' },
    S321: { scene: 'ta_chew',          p: { mode: 'chewy' },        hint: '拉扯或反复咀嚼，感受越嚼越韧' },
    S322: { scene: 'ta_chew',          p: { mode: 'aldente' },      hint: '按住咬下，体会穿破内芯的弹牙一刻' },
    S323: { scene: 'ta_soft_bite',     p: { mode: 'airy' },         hint: '轻按舒芙蕾再松开，感受充气蓬松' },
    S324: { scene: 'ta_soft_bite',     p: { mode: 'dense' },        hint: '慢划细腻表面，感受无孔绵密贴合' },
    S325: { scene: 'ta_contrast_bite', p: { mode: 'crisp_soft' },   hint: '点击先破脆壳，再陷入绵软内心' },
    S326: { scene: 'ta_contrast_bite', p: { mode: 'crisp_tender' }, hint: '点击咬破酥壳，尝到里层细嫩多汁' },

    // 流动、融化与多汁 (S327–S338)
    S327: { scene: 'ta_burst',         p: { mode: 'juicy' },        hint: '按压果肉，看丰沛汁水层层渗出' },
    S328: { scene: 'ta_burst',         p: { mode: 'burst' },        hint: '按住蓄力或点击，瞬间爆汁迸发' },
    S329: { scene: 'ta_burst',         p: { mode: 'molten' },       hint: '点击切开外壳，看暖滑流心缓缓涌出' },
    S330: { scene: 'ta_mouthfeel',     p: { mode: 'melt' },         hint: '用指针体温靠近或按住，看它悄然融化' },
    S331: { scene: 'ta_mouthfeel',     p: { mode: 'creamy' },       hint: '缓慢搅动，感受厚实圆润的奶油裹覆' },
    S332: { scene: 'ta_mouthfeel',     p: { mode: 'silky' },        hint: '滑动感受丝滑绸面，可切换粗糙对比' },
    S333: { scene: 'ta_mouthfeel',     p: { mode: 'lubrication' },  hint: '左右滑动，对比水润顺滑与干涩拖拽' },
    S334: { scene: 'ta_mouthfeel',     p: { mode: 'coating' },      hint: '划过表面后停手，看柔滑薄层久久挂口' },
    S335: { scene: 'ta_fluid_tex',     p: { mode: 'foam' },         hint: '轻轻划动奶泡，感受云朵般细密微泡' },
    S336: { scene: 'ta_fluid_tex',     p: { mode: 'gelatinous' },   hint: '慢拉胶质汤面，感受微黏柔滑的回弹' },
    S337: { scene: 'ta_fluid_tex',     p: { mode: 'pulpy' },        hint: '搅动果汁并轻点，感受细软果肉实体' },
    S338: { scene: 'ta_fluid_tex',     p: { mode: 'grainy' },       hint: '划过细腻豆沙，感受柔和绵沙微粒' },

    // 温度、化学感受与香气生成 (S339–S347)
    S339: { scene: 'ta_chemesthesis',  p: { mode: 'spicy' },        hint: '点击或按住升温，感受灼热辣爽蔓延' },
    S340: { scene: 'ta_chemesthesis',  p: { mode: 'cooling' },      hint: '滑动或点击深吸，感受薄荷冰凉透心' },
    S341: { scene: 'ta_chemesthesis',  p: { mode: 'numbing' },      hint: '按住感受花椒50Hz细密电流酥麻' },
    S342: { scene: 'ta_chemesthesis',  p: { mode: 'fizz' },         hint: '点击或搅动，激起细密气泡炸裂杀口' },
    S343: { scene: 'ta_temp_contrast', p: {},                       hint: '上下划过冰火交界，或点击一口同尝' },
    S344: { scene: 'ta_cooking',       p: { mode: 'maillard' },     hint: '拖动升温到155°C，触发美拉德焦香' },
    S345: { scene: 'ta_cooking',       p: { mode: 'caramel' },      hint: '调高糖温，看白糖化作琥珀焦糖' },
    S346: { scene: 'ta_emulsion',      p: {},                       hint: '快速画圈搅拌，把油水乳化成浓滑酱汁' },
    S347: { scene: 'ta_cooking',       p: { mode: 'braise' },       hint: '拉长慢炖时间再点击，看肉块一碰即烂' },
  });
})();
