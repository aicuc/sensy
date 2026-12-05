/* =========================================================================
 * Sensy · visual-tech.js
 * 视觉 — 显示与沉浸技术 / 动态艺术与视觉语言 / 材质与程序视觉
 * S061–S099, S103–S107, S111–S127 (61 entries)
 * All scene names & CSS classes prefixed `vt_`.
 * ========================================================================= */
(function () {
  'use strict';
  const { scene, map } = Sensy;
  const U = Sensy.util;

  /* ------------------------------------------------------------------ */
  /* shared helpers (VT)                                                  */
  /* ------------------------------------------------------------------ */
  const VT = {};

  VT.rgb = (hex) => { const h = hex.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255); };

  /** Inject the shared vt_ UI stylesheet once per scene. */
  VT.baseCss = function (ctx) {
    if (ctx.__vtCss) return; ctx.__vtCss = true;
    ctx.css(`
.vt_split{position:absolute;top:0;bottom:0;width:0;pointer-events:none;z-index:4}
.vt_split:before{content:'';position:absolute;top:0;bottom:0;left:-1px;width:2px;background:linear-gradient(transparent,rgba(255,255,255,.85) 12%,rgba(255,255,255,.85) 88%,transparent);box-shadow:0 0 12px rgba(255,255,255,.35)}
.vt_knob{position:absolute;top:50%;left:-22px;width:44px;height:44px;margin-top:-22px;border-radius:50%;background:rgba(10,10,14,.55);border:1.5px solid rgba(255,255,255,.85);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;color:#fff;font:600 13px/1 system-ui;letter-spacing:-1px;box-shadow:0 4px 20px rgba(0,0,0,.5)}
.vt_lab{position:absolute;top:72px;padding:6px 12px;border-radius:8px;background:rgba(0,0,0,.48);border:1px solid rgba(255,255,255,.15);color:#f2efe8;font:500 13px/1.3 system-ui,-apple-system,"PingFang SC",sans-serif;letter-spacing:.06em;white-space:nowrap;pointer-events:none;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);transition:opacity .4s}
.vt_lab small{display:block;font-size:11px;opacity:.65;letter-spacing:.03em;margin-top:2px}
.vt_tag{position:absolute;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.16);color:#eee;font:500 12px/1.2 system-ui,"PingFang SC",sans-serif;letter-spacing:.05em;pointer-events:none;white-space:nowrap}
.vt_btn{position:absolute;padding:8px 16px;border-radius:999px;background:rgba(10,10,16,.55);border:1px solid rgba(255,255,255,.25);color:#fff;font:500 13px/1 system-ui,"PingFang SC",sans-serif;letter-spacing:.06em;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:background .2s,border-color .2s;z-index:6}
.vt_btn:hover{background:rgba(255,255,255,.14)}
.vt_btn.vt_on{background:rgba(255,255,255,.92);color:#111;border-color:#fff}
.vt_pills{position:absolute;top:68px;left:50%;transform:translateX(-50%);display:flex;gap:6px;padding:4px;border-radius:999px;background:rgba(8,8,14,.58);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);z-index:6;max-width:92vw;flex-wrap:wrap;justify-content:center}
.vt_pill{border:0;border-radius:999px;padding:7px 14px;background:transparent;color:rgba(255,255,255,.78);font:500 12.5px/1 system-ui,-apple-system,"PingFang SC",sans-serif;letter-spacing:.04em;cursor:pointer;transition:all .2s;white-space:nowrap}
.vt_pill:hover{color:#fff;background:rgba(255,255,255,.1)}
.vt_pill.vt_on{background:rgba(255,255,255,.92);color:#0c0c12;font-weight:600}
.vt_badge{position:absolute;top:68px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(8,8,14,.55);border:1px solid rgba(255,255,255,.16);color:#f3efe8;font:500 12px/1.2 ui-monospace,SFMono-Regular,"PingFang SC",monospace;letter-spacing:.08em;pointer-events:none;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);z-index:5;white-space:nowrap}
`);
  };

  /** Two labels pinned at the top of each half; they follow a split position. */
  VT.labels = function (ctx, left, right) {
    VT.baseCss(ctx);
    const L = document.createElement('div'); L.className = 'vt_lab'; L.innerHTML = left;
    const R = document.createElement('div'); R.className = 'vt_lab'; R.innerHTML = right;
    ctx.el.appendChild(L); ctx.el.appendChild(R);
    return {
      L, R,
      set(l, r) { if (l != null) L.innerHTML = l; if (r != null) R.innerHTML = r; },
      place(splitPx) {
        const w = ctx.w;
        L.style.left = Math.max(16, Math.min(splitPx - L.offsetWidth - 18, w)) + 'px';
        R.style.left = Math.min(w - R.offsetWidth - 16, splitPx + 18) + 'px';
        L.style.opacity = splitPx < L.offsetWidth + 40 ? 0 : 1;
        R.style.opacity = splitPx > w - R.offsetWidth - 40 ? 0 : 1;
      },
    };
  };

  /** Draggable vertical split. Drag anywhere (pointer down + move) to move it. */
  VT.split = function (ctx, opt = {}) {
    VT.baseCss(ctx);
    const S = { v: opt.v ?? 0.5, target: opt.v ?? 0.5, auto: opt.auto !== false, touched: false };
    const line = document.createElement('div'); line.className = 'vt_split';
    line.innerHTML = '<div class="vt_knob">◀ ▶</div>';
    ctx.el.appendChild(line);
    const labs = (opt.left || opt.right) ? VT.labels(ctx, opt.left || '', opt.right || '') : null;
    S.labels = labs;
    let lastTick = 0, lastV = S.v;
    const grab = (p) => { S.touched = true; S.target = U.clamp(p.x / Math.max(1, ctx.w), 0.02, 0.98); };
    ctx.on('down', (p) => { if (opt.dragOnly && Math.abs(p.x - S.v * ctx.w) > 60) return; S.drag = true; grab(p); });
    ctx.on('move', (p) => { if (S.drag && p.down) grab(p); });
    ctx.on('up', () => { S.drag = false; });
    ctx.onFrame((t, dt) => {
      if (S.auto && !S.touched) S.target = 0.5 + Math.sin(t * 0.9) * 0.16 * U.smooth(0.3, 1.5, t) * (1 - U.smooth(3.5, 4.5, t));
      S.v += (S.target - S.v) * Math.min(1, dt * 14);
      S.px = S.v * ctx.w;
      line.style.left = S.px + 'px';
      if (labs) labs.place(S.px);
      const A = ctx.audio;
      if (opt.tick !== false && A.ok && S.touched && Math.abs(S.v - lastV) > 0.035 && t - lastTick > 0.05) {
        lastTick = t; lastV = S.v; A.click({ freq: 2400 + S.v * 2000, q: 6, dur: 0.012, gain: 0.05 });
      }
      opt.onChange && opt.onChange(S.v);
    });
    S.px = S.v * ctx.w;
    return S;
  };

  /** Simple toggle button (top-right area). returns {el, on} */
  VT.toggle = function (ctx, labelOff, labelOn, onChange, pos = {}) {
    VT.baseCss(ctx);
    const b = document.createElement('button'); b.className = 'vt_btn';
    b.style.right = (pos.right ?? 24) + 'px'; b.style.top = (pos.top ?? 74) + 'px';
    const T = { el: b, on: !!pos.on };
    const paint = () => { b.textContent = T.on ? labelOn : labelOff; b.classList.toggle('vt_on', T.on); };
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); T.on = !T.on; paint(); onChange && onChange(T.on); });
    paint(); ctx.el.appendChild(b);
    T.set = (v) => { T.on = v; paint(); };
    return T;
  };

  /** Centered segmented pill selector. returns {el, idx, set(i)} */
  VT.pills = function (ctx, items, idx = 0, onChange, opt = {}) {
    VT.baseCss(ctx);
    const wrap = document.createElement('div'); wrap.className = 'vt_pills';
    if (opt.top != null) wrap.style.top = opt.top + 'px';
    const P = { el: wrap, idx, btns: [] };
    const paint = () => P.btns.forEach((b, i) => b.classList.toggle('vt_on', i === P.idx));
    items.forEach((txt, i) => {
      const b = document.createElement('button'); b.className = 'vt_pill'; b.textContent = txt;
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); P.idx = i; paint();
        if (ctx.audio.ok) ctx.audio.click({ freq: 2200 + i * 400, q: 4, dur: 0.015, gain: 0.07 });
        onChange && onChange(i);
      });
      wrap.appendChild(b); P.btns.push(b);
    });
    paint(); ctx.el.appendChild(wrap);
    P.set = (i) => { P.idx = i; paint(); };
    return P;
  };

  /** Centered telemetry badge */
  VT.badge = function (ctx, text = '', top = 68) {
    VT.baseCss(ctx);
    const d = document.createElement('div'); d.className = 'vt_badge'; d.textContent = text;
    d.style.top = top + 'px'; ctx.el.appendChild(d);
    return { el: d, set(t, col) { d.textContent = t; if (col) d.style.color = col; } };
  };

  /** Free-floating tag text at a position (px). */
  VT.tag = function (ctx, html, x, y) {
    VT.baseCss(ctx);
    const d = document.createElement('div'); d.className = 'vt_tag'; d.innerHTML = html;
    d.style.left = x + 'px'; d.style.top = y + 'px'; ctx.el.appendChild(d); return d;
  };

  /** Ambient pad: detuned oscillators through a lowpass, gently breathing. */
  VT.pad = function (A, notes, opt = {}) {
    if (!A.ok) return { filter: null, out: null, set() {}, stop() {} };
    const out = A.gain(opt.gain ?? 0.05);
    const f = A.filter('lowpass', opt.freq ?? 900, opt.q ?? 0.6, out);
    const hs = [];
    notes.forEach((m, i) => {
      const fr = A.mtof(m);
      hs.push(A.osc(opt.type || 'sawtooth', fr, { gain: 0.5 / notes.length, detune: -7 + (i % 3) * 7, dest: f, attack: 1.5 }));
      if (opt.sub !== false) hs.push(A.osc('sine', fr, { gain: 0.6 / notes.length, dest: f, attack: 1.5 }));
    });
    if (opt.breathe !== false) A.lfo(f.frequency, opt.rate ?? 0.07, (opt.freq ?? 900) * 0.45);
    if (opt.reverb !== false) { const rv = A.reverb(3, 2.5, 0.5); out.connect(rv); }
    return { filter: f, out, hs, set(v) { out.gain.setTargetAtTime(v, A.now(), 0.3); }, stop() { hs.forEach((h) => h.stop(1)); } };
  };

  /** Noise bed shortcut */
  VT.bed = function (A, type, gain, filter, freq, q) {
    if (!A.ok) return { gain: { gain: {} }, filter: null, stop() {} };
    return A.noise(type, { gain, filter, freq, q });
  };

  /** rate-limited one-shot helper */
  VT.limiter = function (ms) { let last = 0; return (cb) => { const n = performance.now(); if (n - last > ms) { last = n; cb(); } }; };

  /** Common GLSL helpers (prepend to custom shaders as needed) */
  VT.GLSL = `
float sdSph(vec3 p, float r){ return length(p)-r; }
vec2 iSphere(vec3 ro, vec3 rd, vec3 c, float r){ vec3 oc=ro-c; float b=dot(oc,rd); float h=b*b-dot(oc,oc)+r*r; if(h<0.) return vec2(-1.); h=sqrt(h); return vec2(-b-h,-b+h); }
float iPlane(vec3 ro, vec3 rd, vec4 pl){ return -(dot(ro,pl.xyz)+pl.w)/dot(rd,pl.xyz); }
mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); }
vec3 studioEnv(vec3 d, float rotY){
  d.xz = rot2(rotY)*d.xz;
  vec3 c = mix(vec3(0.015,0.017,0.022), vec3(0.06,0.065,0.08), smoothstep(-0.2,0.8,d.y));
  c += vec3(0.05,0.035,0.02)*smoothstep(0.,-0.6,d.y);
  float b1 = smoothstep(0.82,0.9,d.y) * 3.5;
  float b2 = smoothstep(0.15,0.1,abs(d.y-0.15)) * smoothstep(0.35,0.3,abs(atan(d.x,d.z+1e-5)-1.2)) * 6.0;
  float b3 = smoothstep(0.25,0.2,abs(d.y-0.25)) * smoothstep(0.25,0.2,abs(atan(d.x,d.z+1e-5)+1.9)) * 2.5;
  c += vec3(1.0,0.97,0.92)*b1 + vec3(1.0,0.95,0.88)*b2 + vec3(0.75,0.85,1.0)*b3;
  return c;
}
`;

  /** Tiny 2D-canvas glow sprite cache (bounded + proportional alpha) */
  const glowCache = {};
  let glowCacheSize = 0;
  VT.glowSprite = function (color) {
    if (glowCache[color]) return glowCache[color];
    if (glowCacheSize > 120) { for (const k in glowCache) delete glowCache[k]; glowCacheSize = 0; }
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const full = color.replace(/,\s*[\d.]+\)$/, ',1)');
    gr.addColorStop(0, full);
    gr.addColorStop(0.28, full.replace(/,\s*1\)$/, ',0.42)'));
    gr.addColorStop(1, full.replace(/,\s*1\)$/, ',0)'));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    glowCache[color] = c; glowCacheSize++;
    return c;
  };
  VT.glow = function (g, x, y, r, color) {
    if (r <= 0.1) return;
    let a = 1, key = color;
    const m = color.match(/,\s*([\d.]+)\)\s*$/);
    if (m) { a = parseFloat(m[1]); key = color.slice(0, m.index) + ',1)'; }
    if (key.startsWith('hsla(')) {
      key = key.replace(/^hsla\(([\d.]+),([\d.]+)%,([\d.]+)%,1\)$/, (_, h, s, l) =>
        `hsla(${Math.round(+h / 6) * 6},${Math.round(+s / 10) * 10}%,${Math.round(+l / 8) * 8}%,1)`);
    }
    const prev = g.globalAlpha;
    g.globalAlpha = prev * U.clamp(a, 0, 1);
    g.drawImage(VT.glowSprite(key), x - r, y - r, r * 2, r * 2);
    g.globalAlpha = prev;
  };

  /** Safe focal center shifted away from bottom-left card */
  VT.focus = (w, h) => ({ cx: w > 880 ? w * 0.56 : w * 0.5, cy: h * 0.45 });

  /* ================================================================== */
  /* 1. vt_stereo3d — S061 Autostereoscopic / S063 Multiview Light-field */
  /* ================================================================== */
  scene('vt_stereo3d', (ctx) => {
    const mode = ctx.params.mode || 'auto';
    const C = ctx.canvas2d(), A = ctx.audio;
    const badge = VT.badge(ctx, mode === 'auto' ? '最佳视区 ✓ · 裸眼立体' : '光场多视图 · VIEW 24 / 48');
    const pad = VT.pad(A, mode === 'auto' ? [57, 64, 69, 76] : [55, 62, 67, 74], { gain: 0.045, freq: 850 });
    const lim = VT.limiter(90);
    let ang = 0, pitch = 0, lastZone = 0, lastView = 24;

    // 3D helper for lightfield specimen
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * U.TAU;
      pts.push({ x: Math.cos(a) * 0.62, y: Math.sin(a * 2) * 0.25, z: Math.sin(a) * 0.62, c: i % 2 ? '#5df2ff' : '#ffd17a' });
    }
    const motes = Array.from({ length: 46 }, (_, i) => ({
      x: (U.seeded(i * 17 + 3)() - 0.5) * 1.4,
      y: (U.seeded(i * 29 + 7)() - 0.5) * 0.9,
      z: -0.9 + (i / 46) * 2.1, // negative = behind screen, positive = popping OUT!
      r: 2 + (i % 4) * 1.4,
      h: i % 3 === 0 ? 40 : i % 3 === 1 ? 192 : 320,
    }));

    function proj3(x, y, z, yaw, pit, sc, cx, cy) {
      const cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw;
      const cp = Math.cos(pit), sp = Math.sin(pit);
      const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const persp = 3.2 / (3.2 - z2);
      return { x: cx + x1 * sc * persp, y: cy + y2 * sc * persp, z: z2, s: persp };
    }

    ctx.onFrame((t, dt) => {
      const g = C.g, w = C.w, h = C.h;
      const { cx, cy } = VT.focus(w, h);
      const tx = ctx.pointer.moved ? (ctx.pointer.nx - 0.5) * 2 : Math.sin(t * 0.85) * 0.52;
      const ty = ctx.pointer.moved ? (ctx.pointer.ny - 0.5) * 1.4 : Math.cos(t * 0.6) * 0.2;
      ang += (tx - ang) * Math.min(1, dt * 8);
      pitch += (ty - pitch) * Math.min(1, dt * 8);

      g.fillStyle = '#05060b'; g.fillRect(0, 0, w, h);
      const rad = g.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.65);
      rad.addColorStop(0, mode === 'auto' ? 'rgba(32,56,92,0.34)' : 'rgba(26,70,84,0.34)');
      rad.addColorStop(1, 'rgba(5,6,11,0)');
      g.fillStyle = rad; g.fillRect(0, 0, w, h);

      if (pad.filter && A.ok) pad.filter.frequency.setTargetAtTime(U.clamp(650 + Math.abs(ang) * 700, 300, 2600), A.now(), 0.12);

      if (mode === 'auto') {
        const fw = Math.min(w * 0.58, 560), fh = Math.min(h * 0.56, 360);
        const fx = cx - fw / 2, fy = cy - fh / 2;
        const offZone = Math.abs(ang) > 0.64;
        const zone = offZone ? (ang > 0 ? 1 : -1) : 0;
        if (zone !== lastZone) {
          lastZone = zone;
          badge.set(offZone ? '偏离视区 · 光栅串扰重影' : '最佳视区 ✓ · 裸眼立体', offZone ? '#ff9d7a' : '#8ef7d4');
          if (A.ok) A.click({ freq: offZone ? 1100 : 2800, q: 5, dur: 0.025, gain: 0.09 });
        }
        // Subtle parallax shift; outside sweet zone, lenticular jumps/ghosts
        const pxShift = offZone ? (ang - Math.sign(ang) * 0.64) * 90 : ang * 68;
        const pyShift = pitch * 26;

        // Back screen interior clipped inside bezel
        g.save();
        g.beginPath(); g.roundRect(fx, fy, fw, fh, 18); g.clip();
        g.fillStyle = '#070a14'; g.fillRect(fx, fy, fw, fh);

        // Deep receding tunnel grid (positive parallax = behind screen)
        g.lineWidth = 1;
        for (let d = 1; d <= 7; d++) {
          const k = d / 7, inv = 1 - k * 0.68;
          const ox = pxShift * (-0.95 * k), oy = pyShift * (-0.7 * k);
          const rw = fw * inv, rh = fh * inv;
          g.strokeStyle = `rgba(80,170,255,${0.08 + (1 - k) * 0.18})`;
          g.strokeRect(cx - rw / 2 + ox, cy - rh / 2 + oy, rw, rh);
        }
        // Behind-screen motes
        motes.forEach((m) => {
          if (m.z >= 0) return;
          const x = cx + m.x * fw * 0.42 + pxShift * m.z * 0.8;
          const y = cy + m.y * fh * 0.42 + pyShift * m.z * 0.6;
          VT.glow(g, x, y, m.r * 3.5, `hsla(${m.h},90%,68%,0.5)`);
        });

        // Subtle vertical lenticular micro-ribs on display panel
        g.fillStyle = 'rgba(255,255,255,0.032)';
        for (let x = fx; x < fx + fw; x += 6) g.fillRect(x, fy, 1.5, fh);
        g.restore();

        // Display metallic frame bezel
        g.save();
        g.strokeStyle = offZone ? 'rgba(255,140,110,0.65)' : 'rgba(150,225,255,0.65)';
        g.lineWidth = 2.5;
        g.beginPath(); g.roundRect(fx, fy, fw, fh, 18); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 8;
        g.beginPath(); g.roundRect(fx - 4, fy - 4, fw + 8, fh + 8, 22); g.stroke();
        g.restore();

        // Hero floating 3D crystal origami POPPING OUT in front of bezel!
        const drawCrystal = (ox, oy, alpha, tint) => {
          g.save(); g.globalAlpha = alpha;
          const sc = Math.min(fw, fh) * 0.48;
          const yaw = ang * 0.75 + t * 0.55;
          const verts = [
            [0, -0.78, 0], [0, 0.78, 0],
            [0.65, 0, 0], [0, 0, 0.65], [-0.65, 0, 0], [0, 0, -0.65],
          ].map(([x, y, z]) => proj3(x, y, z, yaw, pitch * 0.5 + 0.15, sc, cx + ox, cy + oy));
          const faces = [[0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 2], [1, 3, 2], [1, 4, 3], [1, 5, 4], [1, 2, 5]];
          faces.map((f, i) => ({ f, i, z: (verts[f[0]].z + verts[f[1]].z + verts[f[2]].z) / 3 }))
            .sort((a, b) => a.z - b.z)
            .forEach(({ f, i }) => {
              const a = verts[f[0]], b = verts[f[1]], c = verts[f[2]];
              g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.closePath();
              g.fillStyle = tint || (i < 4 ? `hsla(${192 + i * 14},92%,${46 + i * 7}%,0.42)` : `hsla(${34 + i * 10},95%,${42 + (i - 4) * 6}%,0.38)`);
              g.fill();
              g.strokeStyle = tint ? 'rgba(255,140,120,0.45)' : 'rgba(230,250,255,0.75)';
              g.lineWidth = 1.4; g.stroke();
            });
          g.restore();
        };

        // Cast shadow onto screen surface behind the crystal
        g.save();
        g.beginPath(); g.ellipse(cx - pxShift * 0.35, cy + fh * 0.28, 68, 18, 0, 0, U.TAU);
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fill();
        g.restore();

        // Main popping crystal (+ crosstalk double ghost when off sweet zone!)
        if (offZone) {
          const ghost = (ang - Math.sign(ang) * 0.64) * 58;
          drawCrystal(pxShift * 0.55 - ghost, pyShift * 0.35, 0.42, 'rgba(255,95,120,0.28)');
          drawCrystal(pxShift * 0.55 + ghost, pyShift * 0.35, 0.42, 'rgba(70,220,255,0.28)');
        }
        drawCrystal(pxShift * 0.55, pyShift * 0.35, offZone ? 0.72 : 1, null);

        // Foreground negative-parallax glowing motes crossing OVER the screen bezel!
        motes.forEach((m) => {
          if (m.z < 0) return;
          const x = cx + m.x * fw * 0.56 + pxShift * (0.4 + m.z * 0.95);
          const y = cy + m.y * fh * 0.52 + pyShift * (0.3 + m.z * 0.65);
          VT.glow(g, x, y, m.r * (4.5 + m.z * 2.5), `hsla(${m.h},95%,74%,0.85)`);
        });
      } else {
        // S063 Multiview Light-field Looking-Glass acrylic block
        const viewIdx = U.clamp(Math.round(((ang + 1) * 0.5) * 47) + 1, 1, 48);
        if (viewIdx !== lastView) {
          lastView = viewIdx;
          badge.set(`多视图光场 · VIEW ${String(viewIdx).padStart(2, '0')} / 48`);
          lim(() => { if (A.ok) A.tone(360 + viewIdx * 10, { type: 'sine', dur: 0.05, release: 0.08, gain: 0.035, pan: U.clamp(ang, -0.8, 0.8) }); });
        }
        const bw = Math.min(w * 0.52, 460), bh = Math.min(h * 0.52, 330);
        const depthDx = ang * 46, depthDy = pitch * 16;

        // Back plane of thick glass block
        const drawRect = (x, y, rw, rh, stroke, fill) => {
          g.beginPath(); g.roundRect(x - rw / 2, y - rh / 2, rw, rh, 12);
          if (fill) { g.fillStyle = fill; g.fill(); }
          if (stroke) { g.strokeStyle = stroke; g.stroke(); }
        };
        g.lineWidth = 1.5;
        drawRect(cx - depthDx, cy - depthDy, bw * 0.9, bh * 0.9, 'rgba(100,220,255,0.28)', 'rgba(8,14,24,0.82)');
        // Acrylic side thickness edges
        const bx = cx - depthDx, by = cy - depthDy, fx = cx + depthDx * 0.35, fy = cy + depthDy * 0.35;
        const c1 = [[-bw * 0.45, -bh * 0.45], [bw * 0.45, -bh * 0.45], [bw * 0.45, bh * 0.45], [-bw * 0.45, bh * 0.45]];
        const c2 = [[-bw * 0.5, -bh * 0.5], [bw * 0.5, -bh * 0.5], [bw * 0.5, bh * 0.5], [-bw * 0.5, bh * 0.5]];
        g.strokeStyle = 'rgba(130,235,255,0.32)';
        for (let i = 0; i < 4; i++) {
          g.beginPath(); g.moveTo(bx + c1[i][0], by + c1[i][1]); g.lineTo(fx + c2[i][0], fy + c2[i][1]); g.stroke();
        }

        // True 3D sculpted specimen with distinct front face, side fins, rear spine!
        const yaw = ((viewIdx - 24.5) / 24) * 1.65; // quantized 48 views!
        const pit = pitch * 0.42;
        const sc = Math.min(bw, bh) * 0.56;
        const elems = [];
        // Front golden visor ring (z > 0), side teal fins (x = ±0.7), rear magenta spine (z < 0)
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * U.TAU;
          elems.push({ p: proj3(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.46, yaw, pit, sc, cx, cy), r: 5, col: 'rgba(255,212,115,0.95)', tag: 'front' });
        }
        // Left & right side wing fins (only clearly revealed when orbiting sideways!)
        for (let side of [-1, 1]) {
          for (let i = 0; i < 10; i++) {
            const u = i / 9;
            elems.push({ p: proj3(side * (0.42 + Math.sin(u * Math.PI) * 0.42), (u - 0.5) * 0.85, -0.05 + Math.cos(u * Math.PI) * 0.25, yaw, pit, sc, cx, cy), r: 5.5, col: side > 0 ? 'rgba(80,245,255,0.9)' : 'rgba(120,255,190,0.9)' });
          }
        }
        // Rear dorsal spine (visible as you swing around!)
        for (let i = 0; i < 9; i++) {
          const u = i / 8;
          elems.push({ p: proj3(0, (u - 0.5) * 0.9, -0.42 - Math.sin(u * Math.PI) * 0.32, yaw, pit, sc, cx, cy), r: 6.5, col: 'rgba(255,105,210,0.95)' });
        }
        // Pulsing inner crystal core
        pts.forEach((pt) => {
          const a = t * 0.7;
          const rx = pt.x * Math.cos(a) - pt.z * Math.sin(a), rz = pt.x * Math.sin(a) + pt.z * Math.cos(a);
          elems.push({ p: proj3(rx * 0.52, pt.y * 0.6, rz * 0.52, yaw, pit, sc, cx, cy), r: 4, col: 'rgba(255,255,255,0.85)' });
        });
        elems.sort((a, b) => a.p.z - b.p.z);

        // Draw wireframe ribs connecting core
        g.strokeStyle = 'rgba(130,225,255,0.22)'; g.lineWidth = 1;
        for (let i = 0; i < elems.length - 1; i += 2) {
          g.beginPath(); g.moveTo(elems[i].p.x, elems[i].p.y); g.lineTo(cx, cy); g.stroke();
        }
        elems.forEach(({ p, r, col }) => VT.glow(g, p.x, p.y, r * p.s * 2.2, col));

        // Front refractive glass slab face with subtle diagonal sheen
        const sheen = g.createLinearGradient(fx - bw / 2, fy - bh / 2, fx + bw / 2, fy + bh / 2);
        sheen.addColorStop(0, 'rgba(190,245,255,0.14)');
        sheen.addColorStop(0.45, 'rgba(255,255,255,0.02)');
        sheen.addColorStop(0.52, 'rgba(255,255,255,0.12)');
        sheen.addColorStop(1, 'rgba(120,210,255,0.06)');
        g.lineWidth = 2.2;
        drawRect(fx, fy, bw, bh, 'rgba(170,240,255,0.68)', sheen);
      }
    });
  });

  /* ================================================================== */
  /* 2. vt_anamorph — S062 Anamorphic 3D Billboard / S084 Anamorphosis   */
  /* ================================================================== */
  scene('vt_anamorph', (ctx) => {
    const mode = ctx.params.mode || 'billboard';
    const C = ctx.canvas2d(), A = ctx.audio;
    const badge = VT.badge(ctx, mode === 'billboard' ? '设计视点 ✓ · 立体冲出屏幕' : '寻找隐藏最佳视角 · 对准金环');
    const pad = VT.pad(A, mode === 'billboard' ? [45, 52, 57, 64] : [50, 57, 62, 69], { gain: 0.048, freq: 720 });

    if (mode === 'billboard') {
      let yaw = 0, targetYaw = 0, snapped = false;
      ctx.on('move', (p) => { if (p.down || p.moved) targetYaw = U.clamp((p.nx - 0.5) * 2.1, -1.0, 1.0); });
      ctx.on('down', () => { if (A.ok) A.thump({ freq: 95, to: 38, dur: 0.4, gain: 0.22 }); });

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        if (!ctx.pointer.moved) targetYaw = Math.sin(t * 0.45) * 0.14;
        yaw += (targetYaw - yaw) * Math.min(1, dt * 6);

        const sweet = Math.abs(yaw) < 0.28;
        if (sweet !== snapped) {
          snapped = sweet;
          badge.set(sweet ? '设计视点 ✓ · 3D 破屏错觉' : '偏离视角 · 露出折角平面投影', sweet ? '#8ef7d4' : '#ffb87a');
        }

        // Rainy cyberpunk night backdrop
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#050712'); bg.addColorStop(0.65, '#0c1022'); bg.addColorStop(1, '#120b1c');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Distant bokeh city lights
        for (let i = 0; i < 24; i++) {
          const r = U.seeded(i * 41 + 9);
          const bx = r() * w, by = h * (0.45 + r() * 0.5);
          VT.glow(g, bx, by, 14 + r() * 24, i % 2 ? 'rgba(255,70,160,0.12)' : 'rgba(50,210,255,0.12)');
        }

        // L-shaped corner skyscraper LED screen
        const bw = Math.min(w * 0.34, 300), bh = Math.min(h * 0.48, 310);
        const cornerX = cx + yaw * bw * 0.52;
        const leftEdgeX = cornerX - bw * (0.86 - yaw * 0.38);
        const rightEdgeX = cornerX + bw * (0.86 + yaw * 0.38);
        const topY = cy - bh * 0.56, botY = cy + bh * 0.48;
        const dropL = bh * (0.14 - yaw * 0.08), dropR = bh * (0.14 + yaw * 0.08);

        // Building lower silhouette
        g.fillStyle = '#090b14';
        g.beginPath();
        g.moveTo(leftEdgeX, botY - dropL); g.lineTo(cornerX, botY); g.lineTo(rightEdgeX, botY - dropR);
        g.lineTo(rightEdgeX, h); g.lineTo(leftEdgeX, h); g.closePath(); g.fill();

        // Draw Left & Right LED screen faces with glowing room cage inside
        const drawFace = (x0, y0t, y0b, x1, y1t, y1b, tint) => {
          g.save();
          g.beginPath(); g.moveTo(x0, y0t); g.lineTo(x1, y1t); g.lineTo(x1, y1b); g.lineTo(x0, y0b); g.closePath();
          const gr = g.createLinearGradient(x0, y0t, x1, y1b);
          gr.addColorStop(0, '#071526'); gr.addColorStop(1, tint);
          g.fillStyle = gr; g.fill();
          g.clip();
          // Interior false 3D neon room grid
          g.strokeStyle = 'rgba(70,220,255,0.22)'; g.lineWidth = 1;
          for (let i = 1; i < 7; i++) {
            const f = i / 7;
            g.beginPath();
            g.moveTo(U.lerp(x0, x1, f), U.lerp(y0t, y1t, f));
            g.lineTo(U.lerp(x0, x1, f), U.lerp(y0b, y1b, f));
            g.stroke();
            g.beginPath();
            g.moveTo(x0, U.lerp(y0t, y0b, f));
            g.lineTo(x1, U.lerp(y1t, y1b, f));
            g.stroke();
          }
          g.restore();
          // Crisp LED frame border
          g.strokeStyle = 'rgba(150,235,255,0.55)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x0, y0t); g.lineTo(x1, y1t); g.lineTo(x1, y1b); g.lineTo(x0, y0b); g.closePath(); g.stroke();
        };
        drawFace(leftEdgeX, topY + dropL, botY - dropL, cornerX, topY, botY, '#10243e');
        drawFace(cornerX, topY, botY, rightEdgeX, topY + dropR, botY - dropR, '#1a1238');

        // Corner LED fold seam (subtly visible when off-angle!)
        g.strokeStyle = `rgba(255,255,255,${sweet ? 0.14 : 0.65})`;
        g.lineWidth = sweet ? 1 : 2.5;
        g.beginPath(); g.moveTo(cornerX, topY); g.lineTo(cornerX, botY); g.stroke();

        // Luminous Cyber-Koi / Cosmic Whale breaching OUT over the L-corner!
        // When off-angle (|yaw| > 0.28), the creature shears/flattens onto the screen to expose the anamorphic trick!
        const breach = 0.5 + 0.5 * Math.sin(t * 1.15);
        const distort = U.smooth(0.25, 0.9, Math.abs(yaw));
        const segs = 26;
        g.save();
        for (let i = segs - 1; i >= 0; i--) {
          const u = i / (segs - 1); // 0 = head popping out front, 1 = tail inside corner
          const wave = Math.sin(t * 2.8 - u * 4.5);
          const pop = (1 - u) * (0.65 + breach * 0.55) * (1 - distort * 0.65);
          // At sweet spot, head breaches right past top/front corner! Off-angle, it gets stretched horizontally
          const sx = cornerX + Math.sin(t * 0.9 - u * 1.6) * bw * 0.42 + yaw * (u - 0.35) * bw * 0.95;
          const sy = cy - bh * 0.12 - pop * bh * 0.42 + wave * (14 + u * 24) + u * bh * 0.25;
          const rad = (1 - u * 0.72) * (24 + Math.sin(u * Math.PI) * 26) * (1 + pop * 0.35);
          const stretchX = 1 + distort * 0.9;
          g.save();
          g.translate(sx, sy);
          g.scale(stretchX, 1 - distort * 0.25);
          const col = i < 4 ? 'rgba(255,230,150,0.95)' : `hsla(${188 + u * 115},95%,${64 - u * 16}%,${0.92 - u * 0.35})`;
          VT.glow(g, 0, 0, rad * 1.9, col);
          g.fillStyle = col;
          g.beginPath(); g.arc(0, 0, rad * 0.46, 0, U.TAU); g.fill();
          // Glowing side pectoral fins near head
          if (i === 5) {
            g.strokeStyle = 'rgba(130,248,255,0.8)'; g.lineWidth = 3;
            const fin = Math.sin(t * 3.2) * 18;
            g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-rad * 1.6, fin - 12, -rad * 2.1, fin + 14); g.stroke();
            g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(rad * 1.6, -fin - 12, rad * 2.1, -fin + 14); g.stroke();
          }
          g.restore();
        }
        // Subtle LED dot mask on building only (not over black sky)
        g.restore();
      });
    } else {
      // S084 Classical & Geometric Anamorphosis — scramble snaps into 3D emblem at sweet spot!
      const target = { nx: 0.72, ny: 0.32 };
      let vx = 0.28, vy = 0.65, locked = false, autoAlign = false;
      const pills = VT.pills(ctx, ['自由寻角', '演示最佳视点'], 0, (i) => { autoAlign = i === 1; }, { top: 112 });

      // Build 34 geometric shards that form a crisp luminous Sacred Eye / Diamond Phoenix when aligned!
      const shards = [];
      const rand = U.seeded(84);
      // Outer diamond frame (12 shards)
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * U.TAU, a1 = ((i + 1) / 12) * U.TAU;
        const r0 = 135, r1 = 108;
        shards.push({
          pts: [[Math.cos(a0) * r0, Math.sin(a0) * r0], [Math.cos(a1) * r0, Math.sin(a1) * r0], [Math.cos((a0 + a1) / 2) * r1, Math.sin((a0 + a1) / 2) * r1]],
          z: (rand() - 0.5) * 420,
          col: `hsla(${38 + (i % 3) * 14},92%,${60 + (i % 2) * 12}%,0.9)`,
        });
      }
      // Inner radiant lotus / eye petals (16 shards)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * U.TAU;
        const r = 68;
        shards.push({
          pts: [[Math.cos(a) * r, Math.sin(a) * r * 0.62], [Math.cos(a + 0.34) * (r + 32), Math.sin(a + 0.34) * (r + 32) * 0.62], [Math.cos(a - 0.1) * (r - 22), Math.sin(a - 0.1) * (r - 22) * 0.62]],
          z: (rand() - 0.5) * 520,
          col: `hsla(${188 + (i % 4) * 18},92%,65%,0.88)`,
        });
      }
      // Core iris pupil (6 shards)
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * U.TAU, a1 = ((i + 1) / 6) * U.TAU;
        shards.push({
          pts: [[0, 0], [Math.cos(a0) * 34, Math.sin(a0) * 34], [Math.cos(a1) * 34, Math.sin(a1) * 34]],
          z: (rand() - 0.5) * 360,
          col: 'rgba(255,244,210,0.95)',
        });
      }

      ctx.on('move', (p) => { if (p.moved) { autoAlign = false; pills.set(0); } });

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        const gx = autoAlign ? target.nx : (ctx.pointer.moved ? ctx.pointer.nx : 0.35 + Math.sin(t * 0.55) * 0.25);
        const gy = autoAlign ? target.ny : (ctx.pointer.moved ? ctx.pointer.ny : 0.55 - Math.cos(t * 0.45) * 0.18);
        vx += (gx - vx) * Math.min(1, dt * 6);
        vy += (gy - vy) * Math.min(1, dt * 6);

        const dx = vx - target.nx, dy = vy - target.ny;
        const dist = Math.hypot(dx, dy);
        const align = U.smooth(0.32, 0.03, dist);

        if (align > 0.92 && !locked) {
          locked = true;
          badge.set('角度对齐 ✓ · 变形图形瞬间成形', '#ffe599');
          ctx.caption('角度对了 · 碎片瞬间成形', 1600);
          if (A.ok) A.chord([62, 69, 74, 78, 81], { midi: true, strum: 0.035, dur: 0.9, gain: 0.14 });
        } else if (align < 0.8 && locked) {
          locked = false;
          badge.set('向金色圆环移动视角 · 寻找成形点', '#f3efe8');
        }
        if (pad.filter && A.ok) pad.filter.frequency.setTargetAtTime(420 + align * 1400, A.now(), 0.1);

        g.fillStyle = '#07070d'; g.fillRect(0, 0, w, h);
        // Subtle gallery floor perspective lines
        g.strokeStyle = 'rgba(255,255,255,0.045)'; g.lineWidth = 1;
        for (let i = -6; i <= 6; i++) {
          g.beginPath(); g.moveTo(cx + i * 35, cy); g.lineTo(cx + i * 210, h); g.stroke();
        }

        // Golden target viewfinder ring guiding the user
        const tx = target.nx * w, ty = target.ny * h;
        g.save();
        g.strokeStyle = locked ? 'rgba(255,228,135,0.95)' : `rgba(255,212,110,${0.32 + 0.2 * Math.sin(t * 3)})`;
        g.lineWidth = locked ? 2.5 : 1.5;
        g.setLineDash(locked ? [] : [5, 5]);
        g.beginPath(); g.arc(tx, ty, locked ? 26 : 32, 0, U.TAU); g.stroke();
        g.restore();

        // Draw shards displaced along depth ray from sweet spot (true 3D anamorphic projection!)
        const sc = Math.min(w, h) / 680;
        const yaw = dx * 2.2, pit = dy * 2.2;
        if (align > 0.7) VT.glow(g, cx, cy, 190 * sc * align, 'rgba(255,215,120,0.22)');

        shards.forEach((s) => {
          const zOff = s.z * (1 - align * 0.98);
          const ox = yaw * zOff * 1.45, oy = pit * zOff * 1.45;
          const persp = 1 + (s.z / 700) * (1 - align) * 0.8;
          g.beginPath();
          s.pts.forEach(([px, py], j) => {
            const x = cx + (px * sc * persp) + ox;
            const y = cy + (py * sc * persp) + oy;
            if (j === 0) g.moveTo(x, y); else g.lineTo(x, y);
          });
          g.closePath();
          g.fillStyle = s.col;
          g.fill();
          g.strokeStyle = `rgba(255,255,255,${0.25 + align * 0.6})`;
          g.lineWidth = 0.8 + align * 0.8;
          g.stroke();
        });
      });
    }
  });

  /* ================================================================== */
  /* 3. vt_display_color — WebGL Split-Screen Display Tech Lab           */
  /*    S064 HDR, S065 Dolby Vision, S066 Wide Gamut, S067 10-bit,       */
  /*    S068 OLED, S069 Deep Black, S070 4K Detail, S074 Anti-Glare      */
  /* ================================================================== */
  scene('vt_display_color', (ctx) => {
    const mode = ctx.params.mode ?? 0;
    const A = ctx.audio;
    const configs = [
      { l: 'SDR 标准动态<small>高光过曝死白 · 暗部发灰</small>', r: 'HDR 高动态范围<small>耀眼细节与深邃暗部并存</small>', notes: [48, 55, 60, 67] },
      { l: '静态色调映射<small>明暗切换易裁剪或发闷</small>', r: 'Dolby Vision 动态映射<small>逐场景保留高光与暗部层次</small>', notes: [50, 57, 62, 69] },
      { l: 'sRGB 窄色域<small>高纯度色彩被压缩发灰</small>', r: 'DCI-P3 广色域<small>纯色鲜活 · 灰阶仍保持中性</small>', notes: [52, 59, 64, 71] },
      { l: '8-bit 色阶断层<small>渐变可见明显阶梯条带</small>', r: '10-bit 顺滑色深<small>微抖动无断层丝滑过渡</small>', notes: [53, 60, 65, 72] },
      { l: 'LCD 背光漏光<small>暗部泛灰 · 亮物周围有光晕块</small>', r: 'OLED 像素级自发光<small>像素全灭纯黑 · 边界锐利</small>', notes: [45, 52, 57, 64] },
      { l: '灰黑位 · 泛雾感<small>黑位抬高，立体层次扁平</small>', r: '深黑位 · 浮出黑暗<small>深黑底色兼顾微妙暗部细节</small>', notes: [43, 50, 55, 62] },
      { l: '720p 低分辨率<small>像素块感与边缘模糊</small>', r: '4K 超清细节<small>微雕刻度纤毫毕现 · 按住放大</small>', notes: [55, 62, 67, 74] },
      { l: '镜面眩光反光<small>窗影与灯斑严重干扰视线</small>', r: '抗眩光 / 低反射<small>大幅抑制倒影 · 专注深邃画面</small>', notes: [47, 54, 59, 66] },
    ];
    const cfg = configs[mode] || configs[0];
    const pad = VT.pad(A, cfg.notes, { gain: 0.042, freq: 780 });
    let subMode = 0;

    const sp = VT.split(ctx, {
      left: cfg.l, right: cfg.r,
      onChange(v) {
        if (pad.filter && A.ok) pad.filter.frequency.setTargetAtTime(U.clamp(480 + (1 - v) * 1400, 260, 2600), A.now(), 0.12);
      },
    });

    if (mode === 1) {
      // S065 Dolby Vision scene switcher (top:128 avoids split labels!)
      const p = VT.pills(ctx, ['烛光殿堂', '霓虹暗巷', '日蚀金环'], 0, (i) => { subMode = i; }, { top: 132 });
      ctx.every(4200, () => { if (!ctx.pointer.down) { subMode = (subMode + 1) % 3; p.set(subMode); } });
    }
    if (mode === 4) {
      ctx.on('down', () => { if (A.ok) A.tone(880 + Math.random() * 440, { dur: 0.25, gain: 0.08 }); });
    }

    const frag = `
uniform float u_mode, u_split, u_sub;

vec3 renderHDR(vec2 p, float isR, float t) {
  // Dramatic mountain lake + blazing rising sun + embers
  vec3 sky = mix(vec3(0.015, 0.025, 0.07), vec3(0.18, 0.08, 0.16), smoothstep(-0.1, 0.45, -p.y + 0.25));
  vec2 sunP = vec2(0.06, 0.14 + 0.04 * sin(t * 0.5));
  float sd = length(p - sunP);
  float corona = 0.032 / (sd * sd + 0.0025);
  float rays = 0.7 + 0.3 * sin(atan(p.y - sunP.y, p.x - sunP.x) * 12.0 + t * 0.8);
  vec3 sunCol = vec3(1.0, 0.76, 0.34) * corona * rays + vec3(1.0, 0.95, 0.85) * smoothstep(0.095, 0.03, sd) * 5.0;
  // Jagged mountain horizon
  float mH = -0.05 + 0.14 * fbm(vec2(p.x * 3.2 + 1.4, 2.0)) - abs(p.x - 0.06) * 0.12;
  vec3 col = sky + sunCol;
  if (p.y < mH && p.y > -0.14) {
    float ridge = fbm(vec2(p.x * 16.0, p.y * 16.0));
    col = vec3(0.018, 0.022, 0.035) + vec3(0.06, 0.035, 0.02) * ridge * smoothstep(0.45, 0.0, abs(p.x - sunP.x));
  } else if (p.y <= -0.14) {
    // Mirror lake with fine ripples
    float rip = sin(p.y * 110.0 + t * 2.5 + noise(p * 18.0) * 4.0) * 0.012;
    float rd = length(vec2((p.x - sunP.x) * 1.8, (p.y + 0.24 + rip) * 0.65));
    float refl = 0.045 / (rd * rd + 0.006);
    col = vec3(0.01, 0.018, 0.04) + vec3(1.0, 0.65, 0.25) * refl * (0.65 + 0.35 * sin(p.y * 160.0 + t * 4.0));
  }
  // Floating glowing sparks
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    vec2 sp = vec2(sin(fi * 2.3 + t * 0.35) * 0.55, mod(fi * 0.19 + t * 0.09, 0.75) - 0.32);
    col += vec3(1.0, 0.62, 0.22) * (0.0014 / (dot(p - sp, p - sp) + 0.0005));
  }
  if (isR < 0.5) {
    // SDR: hard clip brights to flat white, crush/lift shadows
    vec3 sdr = clamp(col * 0.72, 0.0, 1.0);
    sdr = mix(vec3(0.075, 0.078, 0.09), pow(sdr, vec3(0.88)), 0.88);
    float blown = smoothstep(0.62, 0.85, max(sdr.r, max(sdr.g, sdr.b)));
    return mix(sdr, vec3(0.95, 0.94, 0.92), blown * 0.92);
  }
  // HDR: rich filmic roll-off preserving core solar ring detail & deep velvety shadows
  vec3 hdr = col / (1.0 + col * 0.32);
  hdr = pow(max(hdr, 0.0), vec3(0.92));
  hdr += vec3(0.18, 0.10, 0.02) * smoothstep(0.12, 0.04, sd) * sin(sd * 140.0 - t * 3.0) * 0.25;
  return clamp(hdr, 0.0, 1.0);
}

vec3 renderDolby(vec2 p, float isR, float t, float sc) {
  // 3 contrasting lighting scenes demonstrating dynamic per-scene metadata
  vec3 col = vec3(0.0);
  if (sc < 0.5) {
    // Candlelit cathedral arch
    float arch = smoothstep(0.36, 0.34, length(vec2(p.x * 1.15, max(0.0, p.y - 0.02))));
    float stain = 0.5 + 0.5 * sin(p.x * 24.0) * cos(p.y * 24.0);
    col = vec3(0.025, 0.016, 0.02) + arch * vec3(0.14, 0.07, 0.18) * (0.5 + 0.5 * stain);
    vec2 fl = vec2(0.0, -0.08 + 0.015 * sin(t * 5.0));
    float d = length(p - fl);
    col += vec3(1.0, 0.62, 0.18) * (0.045 / (d * d + 0.004));
    col += vec3(1.0, 0.96, 0.82) * smoothstep(0.05, 0.01, length((p - fl) * vec2(1.8, 0.9))) * 4.5;
  } else if (sc < 1.5) {
    // Neon rain alley
    float road = smoothstep(0.02, -0.35, p.y);
    col = vec3(0.012, 0.015, 0.032);
    float b1 = smoothstep(0.06, 0.01, abs(p.x + 0.28)) * smoothstep(0.35, -0.05, abs(p.y - 0.05));
    float b2 = smoothstep(0.05, 0.01, abs(p.x - 0.26)) * smoothstep(0.32, -0.05, abs(p.y - 0.08));
    col += vec3(0.08, 0.92, 1.0) * b1 * 3.2 + vec3(1.0, 0.18, 0.62) * b2 * 3.4;
    col += road * (vec3(0.04, 0.4, 0.55) * exp(-abs(p.x + 0.28) * 6.0) + vec3(0.55, 0.08, 0.32) * exp(-abs(p.x - 0.26) * 6.0)) * (0.6 + 0.4 * sin(p.y * 80.0 + t * 3.0));
  } else {
    // Solar eclipse golden ring
    float r = length(p);
    float ring = exp(-abs(r - 0.22) * 34.0);
    float flare = 0.018 / (length(p - vec2(0.16, 0.15)) * length(p - vec2(0.16, 0.15)) + 0.002);
    col = vec3(0.008, 0.01, 0.02) + vec3(1.0, 0.72, 0.26) * ring * 2.8 + vec3(1.0, 0.92, 0.72) * flare * 1.4;
    col *= smoothstep(0.17, 0.215, r) + 0.08;
  }
  if (isR < 0.5) {
    // Static map fails when scene brightness swings
    float gain = sc < 0.5 ? 0.48 : (sc < 1.5 ? 1.55 : 0.7);
    vec3 st = clamp(col * gain, 0.0, 1.0);
    return mix(vec3(0.06), st, 0.85);
  }
  // Dynamic Dolby Vision tone mapping adapts cleanly per scene
  return clamp((col * (1.85 * col + 0.14)) / (col * (1.75 * col + 0.65) + 0.06), 0.0, 1.0);
}

vec3 renderGamut(vec2 p, float isR, float t) {
  // Radiant prism petals floating over a neutral gray reference stone slab
  float r = length(p - vec2(0.0, 0.05));
  float a = atan(p.y - 0.05, p.x);
  float petals = 0.25 + 0.09 * sin(a * 6.0 + t * 0.65) + 0.04 * cos(a * 12.0 - t * 0.9);
  float inFlower = smoothstep(petals + 0.02, petals - 0.02, r);
  float hue = fract(a / TAU + t * 0.05);
  vec3 vivid = hsv2rgb(vec3(hue, 0.98, 0.95));
  float inner = smoothstep(0.09, 0.02, r);
  vec3 bg = vec3(0.03, 0.032, 0.04) + vivid * exp(-r * 3.4) * 0.45;
  vec3 col = mix(bg, vivid * (0.65 + 0.45 * sin(r * 38.0 - t * 2.0)), inFlower);
  col = mix(col, vec3(1.0, 0.98, 0.92), inner);
  // Neutral gray stone bar below — stays IDENTICALLY neutral on both sides (honors 辨析)
  if (abs(p.y + 0.30) < 0.038 && abs(p.x) < 0.34) {
    float gval = 0.18 + 0.62 * ((p.x + 0.34) / 0.68);
    return vec3(gval);
  }
  if (isR < 0.5) {
    // Narrow sRGB compression: pulls saturated primaries toward desaturated middle
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 comp = mix(vec3(lum), col, 0.42);
    comp.g *= 0.94; comp.r = mix(comp.r, lum, 0.15);
    return comp;
  }
  return clamp(pow(max(col, 0.0), vec3(0.92)) * 1.08, 0.0, 1.0);
}

vec3 render10Bit(vec2 p, float isR, float t, vec2 m) {
  // Serene twilight sky + mouse-driven silky spotlight gradient
  vec3 sky = mix(vec3(0.03, 0.04, 0.14), vec3(0.22, 0.14, 0.30), smoothstep(-0.5, 0.15, p.y));
  sky = mix(sky, vec3(0.68, 0.36, 0.34), smoothstep(-0.38, -0.02, -abs(p.y + 0.16)) * 0.85);
  vec2 lp = (m - vec2(0.54, 0.52)) * vec2(u_res.x / u_res.y, 1.0);
  if (length(m - 0.5) < 0.001) lp = vec2(sin(t * 0.55) * 0.25, 0.08 + cos(t * 0.4) * 0.12);
  float glow = exp(-length(p - lp) * 2.4);
  vec3 col = sky + vec3(0.52, 0.38, 0.28) * glow;
  if (isR < 0.5) {
    // Coarse stepped banding simulation
    float steps = 18.0;
    return floor(col * steps + 0.5) / steps;
  }
  // 10-bit ultra-silky micro-dithered gradient
  float dither = (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 255.0;
  return clamp(col + dither, 0.0, 1.0);
}

vec3 renderOLED(vec2 p, float isR, float t) {
  // Pitch-black cosmos with razor-sharp golden orbital ring + stars + click shockwave
  float r = length(p);
  float ring = exp(-abs(r - 0.22) * 75.0) * 1.4 + exp(-abs(r - 0.22) * 18.0) * 0.22;
  vec3 col = vec3(1.0, 0.82, 0.38) * ring;
  // Crisp sparkling orbiting fireflies
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float a = fi * 0.628 + t * (0.35 + mod(fi, 3.0) * 0.14);
    float rr = 0.14 + mod(fi * 0.11, 0.32);
    vec2 sp = vec2(cos(a), sin(a)) * rr;
    float d = length(p - sp);
    col += hsv2rgb(vec3(fract(fi * 0.17 + 0.08), 0.75, 1.0)) * smoothstep(0.018, 0.003, d) * 1.3;
  }
  // Click burst ring
  if (u_click.z > 0.0 && u_click.z < 2.2) {
    vec2 cp = (u_click.xy - vec2(0.54, 0.52)) * vec2(u_res.x / u_res.y, 1.0);
    float cr = u_click.z * 0.32;
    float fade = 1.0 - u_click.z / 2.2;
    col += vec3(0.45, 0.92, 1.0) * exp(-abs(length(p - cp) - cr) * 65.0) * fade * 1.3;
  }
  if (isR < 0.5) {
    // LCD: lifted gray backlight + coarse local-dimming zone blooming blocks
    vec2 zCell = (floor(p * 11.0) + 0.5) / 11.0;
    float zr = length(zCell);
    float zoneGlow = smoothstep(0.14, 0.0, abs(zr - 0.22)) * 0.14;
    vec3 lcd = vec3(0.068, 0.075, 0.095) + vec3(0.14, 0.13, 0.12) * zoneGlow + col * 0.82;
    lcd += vec3(0.16, 0.14, 0.11) * exp(-abs(r - 0.22) * 8.0) * 0.35;
    return clamp(lcd, 0.0, 1.0);
  }
  return clamp(col, 0.0, 1.0);
}

vec3 renderDeepBlack(vec2 p, float isR, float t) {
  // Chiaroscuro floating luminous pearl & subtle silk shadow folds emerging from darkness
  float folds = fbm(p * vec2(4.0, 2.2) + vec2(t * 0.08, -t * 0.05));
  float silk = smoothstep(0.35, 0.85, folds) * 0.065 * exp(-length(p) * 1.3);
  float d = length(p - vec2(0.0, 0.02));
  vec3 col = vec3(silk * 0.85, silk * 0.9, silk * 1.15);
  if (d < 0.18) {
    float z = sqrt(max(0.0, 0.18 * 0.18 - d * d));
    vec3 n = normalize(vec3(p - vec2(0.0, 0.02), z));
    vec3 l = normalize(vec3(0.45 * cos(t * 0.6), 0.55, 0.7));
    float diff = max(0.0, dot(n, l));
    float spec = pow(max(0.0, dot(reflect(-l, n), vec3(0.0, 0.0, 1.0))), 42.0);
    float rim = pow(1.0 - max(0.0, n.z), 3.0);
    col = vec3(0.03, 0.025, 0.02) + vec3(0.95, 0.72, 0.42) * diff * 0.88 + vec3(1.0, 0.96, 0.86) * spec * 1.1 + vec3(0.35, 0.55, 0.85) * rim * 0.35;
  } else {
    col += vec3(0.95, 0.68, 0.35) * exp(-d * 6.5) * 0.22;
  }
  if (isR < 0.5) {
    // Washed-out gray floor destroying depth
    return clamp(col * 0.76 + vec3(0.115, 0.118, 0.132), 0.0, 1.0);
  }
  return clamp(col, 0.0, 1.0);
}

vec3 astrolabe(vec2 p, float t) {
  float r = length(p);
  float a = atan(p.y, p.x);
  vec3 col = vec3(0.02, 0.024, 0.038);
  // Crisp golden engraved concentric scales & micro degree ticks
  float ring1 = exp(-abs(r - 0.34) * 180.0);
  float ring2 = exp(-abs(r - 0.25) * 210.0);
  float ring3 = exp(-abs(r - 0.14) * 190.0);
  float ticks1 = smoothstep(0.86, 0.98, cos(a * 72.0 + t * 0.2)) * smoothstep(0.028, 0.004, abs(r - 0.32));
  float ticks2 = smoothstep(0.82, 0.98, cos(a * 36.0 - t * 0.35)) * smoothstep(0.022, 0.004, abs(r - 0.23));
  float spokes = smoothstep(0.985, 0.999, cos(a * 12.0 + t * 0.15)) * smoothstep(0.35, 0.12, r);
  float spiral = exp(-abs(sin(r * 95.0 - a * 6.0 + t * 0.8)) * 18.0) * smoothstep(0.24, 0.04, r) * 0.45;
  float fine = (ring1 + ring2 + ring3 + ticks1 * 0.85 + ticks2 * 0.8 + spokes * 0.7 + spiral);
  col += vec3(0.98, 0.82, 0.46) * fine + vec3(0.45, 0.85, 1.0) * exp(-abs(r - 0.19) * 160.0) * 0.9;
  // Crisp micro star dots
  vec2 gv = fract(p * 26.0) - 0.5;
  float st = smoothstep(0.09, 0.01, length(gv)) * step(0.82, hash(floor(p * 26.0)));
  col += vec3(0.9, 0.95, 1.0) * st * 0.7;
  return clamp(col, 0.0, 1.0);
}

vec3 render4K(vec2 p, float isR, float t, vec2 m) {
  vec2 mp = (m - vec2(0.54, 0.52)) * vec2(u_res.x / u_res.y, 1.0);
  float inLoupe = 0.0;
  float loupeRing = 0.0;
  if (u_down > 0.5) {
    float ld = length(p - mp);
    if (ld < 0.18) { p = mp + (p - mp) / 2.6; inLoupe = 1.0; }
    loupeRing = smoothstep(0.006, 0.001, abs(ld - 0.18));
  }
  vec3 col;
  if (isR < 0.5) {
    // Low-res pixelated 720p simulation
    float grid = 62.0;
    vec2 qp = (floor(p * grid) + 0.5) / grid;
    col = (astrolabe(qp, t) + astrolabe(qp + vec2(0.007, 0.0), t) + astrolabe(qp + vec2(0.0, 0.007), t)) / 3.0;
  } else {
    col = astrolabe(p, t);
  }
  col += vec3(1.0, 0.95, 0.85) * loupeRing;
  return clamp(col, 0.0, 1.0);
}

vec3 renderAntiGlare(vec2 p, float isR, float t, vec2 m) {
  // Rich dark fine-art nebula painting viewed under bright ambient window glare
  float n1 = fbm(p * 3.5 + vec2(t * 0.05, 0.0));
  float n2 = fbm(p * 6.5 - vec2(0.0, t * 0.04));
  vec3 art = mix(vec3(0.02, 0.03, 0.07), vec3(0.14, 0.34, 0.56), smoothstep(0.25, 0.78, n1));
  art += vec3(0.85, 0.44, 0.22) * smoothstep(0.52, 0.85, n2) * 0.75;
  art += vec3(0.98, 0.88, 0.62) * exp(-abs(length(p) - 0.21) * 42.0) * 0.7;
  // Bright slanted studio skylight reflection tracking mouse angle
  vec2 shift = (m - 0.5) * 0.55;
  vec2 rp = p - shift;
  float win = smoothstep(0.24, 0.18, abs(rp.x + rp.y * 0.35 - 0.05)) * smoothstep(0.28, 0.22, abs(rp.y - 0.06));
  float mullion = smoothstep(0.012, 0.022, abs(rp.x + rp.y * 0.35 - 0.05)) * smoothstep(0.012, 0.022, abs(rp.y - 0.06));
  float lamp = exp(-length(rp - vec2(-0.22, 0.18)) * 6.5);
  vec3 glare = vec3(0.88, 0.93, 1.0) * (win * mullion * 0.58 + lamp * 0.62 + 0.08);
  if (isR < 0.5) {
    return clamp(art * 0.72 + glare, 0.0, 1.0);
  }
  // Low-reflection AR coating: suppresses 92% of glare into subtle soft whisper
  return clamp(art + glare * 0.075, 0.0, 1.0);
}

void main() {
  vec2 p = (v_uv - vec2(0.54, 0.52)) * vec2(u_res.x / u_res.y, 1.0);
  float isR = step(u_split, v_uv.x);
  vec3 col = vec3(0.0);
  if (u_mode < 0.5) col = renderHDR(p, isR, u_time);
  else if (u_mode < 1.5) col = renderDolby(p, isR, u_time, u_sub);
  else if (u_mode < 2.5) col = renderGamut(p, isR, u_time);
  else if (u_mode < 3.5) col = render10Bit(p, isR, u_time, u_mouse);
  else if (u_mode < 4.5) col = renderOLED(p, isR, u_time);
  else if (u_mode < 5.5) col = renderDeepBlack(p, isR, u_time);
  else if (u_mode < 6.5) col = render4K(p, isR, u_time, u_mouse);
  else col = renderAntiGlare(p, isR, u_time, u_mouse);
  gl_FragColor = vec4(col, 1.0);
}`;

    ctx.shader(frag, {
      uniforms: {
        u_mode: mode,
        u_split: () => sp.v,
        u_sub: () => subMode,
      },
    });
  });

  /* ================================================================== */
  /* 4. vt_motion_tech — S071 VRR / S072 High Refresh / S073 Motion Clarity */
  /* ================================================================== */
  scene('vt_motion_tech', (ctx) => {
    const mode = ctx.params.mode || 'hfr';
    const C = ctx.canvas2d(), A = ctx.audio;
    const labelsMap = {
      vrr: ['固定刷新 · 撕裂卡顿<small>帧率波动导致横截错位</small>', 'VRR 可变刷新 · 同步<small>实时锁帧 · 零撕裂</small>'],
      hfr: ['30Hz 低刷新率<small>跳帧卡顿 · 拖动滞后</small>', '120Hz+ 高刷新率<small>连贯丝滑 · 紧跟手指</small>'],
      clarity: ['慢响应拖影糊<small>运动边缘残影难辨</small>', '高运动清晰度<small>高速移动依然字迹锐利</small>'],
    };
    const sp = VT.split(ctx, { left: labelsMap[mode][0], right: labelsMap[mode][1], dragOnly: mode === 'hfr' });
    const badge = mode === 'vrr' ? VT.badge(ctx, 'VRR SYNC · 58Hz', 128) : null;
    const pad = VT.pad(A, [50, 57, 62, 69], { gain: 0.036, freq: 650 });
    const lim = VT.limiter(65);

    let lowT = 0, lastLowStep = 0, tearY = 0.5, scrollX = 0, lowScrollX = 0;
    let cursorX = 0.5, cursorY = 0.5, lowCurX = 0.5, lowCurY = 0.5;
    const trail = [];

    ctx.on('move', (p) => {
      if (mode === 'hfr') {
        lim(() => {
          if (A.ok && Math.hypot(p.vx, p.vy) > 4) {
            const onRight = p.x > sp.px;
            A.tone(onRight ? 660 + p.nx * 240 : 320, { type: onRight ? 'sine' : 'square', dur: 0.03, release: 0.04, gain: onRight ? 0.04 : 0.025, pan: U.clamp(p.nx * 2 - 1, -0.8, 0.8) });
          }
        });
      }
    });

    ctx.onFrame((t, dt) => {
      const g = C.g, w = C.w, h = C.h;
      const sx = sp.px;
      g.fillStyle = '#060810'; g.fillRect(0, 0, w, h);

      if (mode === 'vrr') {
        const dynHz = Math.round(54 + Math.sin(t * 1.1) * 20 + (ctx.pointer.moved ? (0.5 - ctx.pointer.ny) * 24 : 0));
        const hz = U.clamp(dynHz, 34, 82);
        if (badge) badge.set(`输出波动 ${hz}Hz  ↔  VRR 实时同步`);
        const speed = 260 + (hz - 34) * 3.5;
        scrollX = (scrollX + speed * dt) % 180;
        // Simulated stutter + drifting tear line on left
        if (t - lastLowStep > 0.048) { lowScrollX = scrollX; lastLowStep = t; }
        tearY = 0.28 + 0.44 * (0.5 + 0.5 * Math.sin(t * 1.7));

        const drawPillars = (offset, tint, glowCol) => {
          g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
          for (let y = 90; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
          for (let x = -180 + offset; x < w + 180; x += 180) {
            g.fillStyle = tint;
            g.fillRect(x, h * 0.2, 28, h * 0.62);
            g.fillStyle = glowCol;
            g.fillRect(x + 11, h * 0.2, 6, h * 0.62);
            // Crisp horizontal notch so tear offset jumps out dramatically!
            g.fillStyle = '#060810';
            g.fillRect(x, h * 0.48, 28, 12);
          }
        };

        // LEFT: screen tearing (top half uses current frame, bottom half uses stale offset!)
        const tyPx = tearY * h;
        g.save(); g.beginPath(); g.rect(0, 0, sx, tyPx); g.clip();
        drawPillars(scrollX, 'rgba(255,110,100,0.22)', 'rgba(255,130,115,0.9)');
        g.restore();
        g.save(); g.beginPath(); g.rect(0, tyPx, sx, h - tyPx); g.clip();
        drawPillars((scrollX + 34) % 180, 'rgba(255,110,100,0.22)', 'rgba(255,130,115,0.9)');
        g.restore();
        // Faint red tear seam marker on left
        g.strokeStyle = 'rgba(255,90,90,0.55)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(0, tyPx); g.lineTo(sx, tyPx); g.stroke();

        // RIGHT: tear-free VRR locked continuity
        g.save(); g.beginPath(); g.rect(sx, 0, w - sx, h); g.clip();
        drawPillars(scrollX, 'rgba(70,225,255,0.2)', 'rgba(110,245,255,0.95)');
        g.restore();
      } else if (mode === 'hfr') {
        // Low refresh quantized ~20Hz vs smooth native 60/120Hz
        if (t - lastLowStep >= 0.062) {
          lowT = t;
          lastLowStep = t;
          lowCurX = cursorX; lowCurY = cursorY;
        }
        const tx = ctx.pointer.moved ? ctx.pointer.nx : 0.5 + Math.sin(t * 1.9) * 0.34;
        const ty = ctx.pointer.moved ? ctx.pointer.ny : 0.46 + Math.cos(t * 2.3) * 0.16;
        cursorX += (tx - cursorX) * Math.min(1, dt * 18);
        cursorY += (ty - cursorY) * Math.min(1, dt * 18);
        trail.push({ x: cursorX * w, y: cursorY * h });
        if (trail.length > 18) trail.shift();

        const drawScene = (tt, cxp, cyp, smooth) => {
          // 3 fast sweeping glowing shuttles across full width
          for (let i = 0; i < 3; i++) {
            const py = h * (0.28 + i * 0.18);
            const px = ((tt * (360 + i * 110) + i * 240) % (w + 180)) - 90;
            g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
            g.beginPath(); g.moveTo(0, py); g.lineTo(w, py); g.stroke();
            if (smooth) {
              const gr = g.createLinearGradient(px - 70, py, px + 18, py);
              gr.addColorStop(0, 'rgba(90,235,255,0)'); gr.addColorStop(1, 'rgba(130,248,255,0.95)');
              g.fillStyle = gr; g.beginPath(); g.roundRect(px - 70, py - 10, 88, 20, 10); g.fill();
            } else {
              g.fillStyle = 'rgba(255,148,110,0.88)';
              g.beginPath(); g.roundRect(px - 18, py - 10, 36, 20, 8); g.fill();
            }
          }
          // Interactive pointer orb
          if (smooth) {
            for (let i = 1; i < trail.length; i++) {
              g.strokeStyle = `rgba(120,255,220,${(i / trail.length) * 0.55})`;
              g.lineWidth = (i / trail.length) * 14;
              g.beginPath(); g.moveTo(trail[i - 1].x, trail[i - 1].y); g.lineTo(trail[i].x, trail[i].y); g.stroke();
            }
            VT.glow(g, cxp, cyp, 34, 'rgba(120,255,225,0.95)');
          } else {
            VT.glow(g, cxp, cyp, 26, 'rgba(255,145,100,0.85)');
            g.strokeStyle = 'rgba(255,190,150,0.7)'; g.lineWidth = 2;
            g.beginPath(); g.arc(cxp, cyp, 14, 0, U.TAU); g.stroke();
          }
        };

        g.save(); g.beginPath(); g.rect(0, 0, sx, h); g.clip();
        drawScene(lowT, lowCurX * w, lowCurY * h, false);
        g.restore();
        g.save(); g.beginPath(); g.rect(sx, 0, w - sx, h); g.clip();
        drawScene(t, cursorX * w, cursorY * h, true);
        g.restore();
      } else {
        // S073 Motion Clarity: fast detailed glyphs & targets (smeared ghosting left vs razor-sharp right)
        const spd = ctx.pointer.moved ? U.lerp(560, 180, ctx.pointer.ny) : 390;
        scrollX = (scrollX + spd * dt) % (w + 420);

        const drawTarget = (x, y, alpha, tint) => {
          g.save(); g.globalAlpha = alpha;
          // Crisp checkerboard target emblem + readable crisp typography
          g.strokeStyle = tint; g.lineWidth = 2.2;
          g.beginPath(); g.arc(x, y, 36, 0, U.TAU); g.stroke();
          g.beginPath(); g.arc(x, y, 18, 0, U.TAU); g.stroke();
          g.beginPath(); g.moveTo(x - 46, y); g.lineTo(x + 46, y); g.moveTo(x, y - 46); g.lineTo(x, y + 46); g.stroke();
          g.fillStyle = tint;
          g.font = '700 26px ui-monospace,"PingFang SC",sans-serif';
          g.fillText('清晰边缘 · CRISP 240', x + 56, y + 9);
          // Fine vertical resolution bars below
          for (let k = 0; k < 10; k++) g.fillRect(x + 56 + k * 14, y + 20, 6, 16);
          g.restore();
        };

        const rowYs = [h * 0.34, h * 0.56];
        // LEFT: smeared phosphor ghost trail + inverse overshoot tint
        g.save(); g.beginPath(); g.rect(0, 0, sx, h); g.clip();
        rowYs.forEach((ry, idx) => {
          const base = ((scrollX + idx * 310) % (w + 420)) - 260;
          for (let k = 7; k >= 1; k--) {
            drawTarget(base - k * 8.5, ry, 0.13 * (1 - k / 9), k === 7 ? '#ff88a8' : '#b8c4ff');
          }
          drawTarget(base, ry, 0.55, '#d5dcf5');
        });
        g.restore();

        // RIGHT: razor-sharp crystal-clear edges in full motion
        g.save(); g.beginPath(); g.rect(sx, 0, w - sx, h); g.clip();
        rowYs.forEach((ry, idx) => {
          const base = ((scrollX + idx * 310) % (w + 420)) - 260;
          drawTarget(base, ry, 1.0, '#f4fbff');
        });
        g.restore();
      }
    });
  });

  /* ================================================================== */
  /* 5. vt_cinema_frame — S075 IMAX / S076 Expanded Aspect Ratio         */
  /* ================================================================== */
  scene('vt_cinema_frame', (ctx) => {
    const mode = ctx.params.mode || 'imax';
    const C = ctx.canvas2d(), A = ctx.audio;
    let expand = 0, targetExpand = 0; // 0 = standard 2.39:1, 1 = full IMAX/1.43:1
    let userTouched = false;

    const pills = mode === 'imax'
      ? VT.pills(ctx, ['普通影厅', 'IMAX 巨幕包围'], 0, (i) => { userTouched = true; targetExpand = i; triggerSwell(i); })
      : VT.pills(ctx, ['2.39:1 宽银幕', '1.90:1 扩展', '1.43:1 全画幅'], 0, (i) => { userTouched = true; targetExpand = i * 0.5; triggerSwell(i * 0.5); });

    const pad = VT.pad(A, [38, 45, 50, 57], { gain: 0.055, freq: 420 });
    const subOsc = A.ok ? A.osc('sine', 44, { gain: 0.02, attack: 1.2 }) : null;

    function triggerSwell(v) {
      if (!A.ok) return;
      A.thump({ freq: 80 + v * 35, to: 36, dur: 0.55, gain: 0.26 });
      if (pad.filter) pad.filter.frequency.setTargetAtTime(380 + v * 1200, A.now(), 0.35);
      if (subOsc) subOsc.gain.gain.setTargetAtTime(0.02 + v * 0.07, A.now(), 0.35);
    }

    // Automatic cinematic reveal at 1.4s so 3-second impact hits immediately!
    ctx.after(1400, () => {
      if (!userTouched) {
        targetExpand = 1;
        pills.set(mode === 'imax' ? 1 : 2);
        triggerSwell(1);
      }
    });

    if (mode === 'aspect') {
      ctx.on('move', (p) => {
        if (p.down) {
          userTouched = true;
          targetExpand = U.clamp(1 - Math.abs(p.ny - 0.5) * 2.2, 0, 1);
          pills.set(targetExpand < 0.25 ? 0 : targetExpand < 0.75 ? 1 : 2);
        }
      });
    } else {
      ctx.on('down', () => {
        userTouched = true;
        targetExpand = targetExpand > 0.5 ? 0 : 1;
        pills.set(targetExpand);
        triggerSwell(targetExpand);
      });
    }

    const stars = Array.from({ length: 160 }, (_, i) => {
      const r = U.seeded(i * 31 + 5);
      return { x: r(), y: r() * 0.72, s: 0.7 + r() * 1.8, a: 0.35 + r() * 0.65 };
    });

    function drawEpicWorld(g, w, h, t, panX, panY) {
      // Colossal cosmic ringed planet + glowing monolith canyon + mirror river
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#040713'); sky.addColorStop(0.42, '#0d1b34');
      sky.addColorStop(0.68, '#26304c'); sky.addColorStop(1, '#080e1a');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);

      stars.forEach((s) => {
        g.fillStyle = `rgba(230,242,255,${s.a * (0.7 + 0.3 * Math.sin(t * 2 + s.x * 30))})`;
        g.fillRect(s.x * w + panX * 12, s.y * h + panY * 8, s.s, s.s);
      });

      // Towering Ringed Gas Giant arching high in upper frame (revealed by expanded aspect!)
      const px = w * 0.58 + panX * 26, py = h * 0.22 + panY * 18, pr = Math.min(w, h) * 0.24;
      const pg = g.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#ffe4b8'); pg.addColorStop(0.45, '#c97e58'); pg.addColorStop(0.85, '#2b2038'); pg.addColorStop(1, '#090b18');
      g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, U.TAU); g.fill();
      // Saturnian ring sweeping diagonally
      g.save(); g.translate(px, py); g.rotate(-0.26);
      g.strokeStyle = 'rgba(255,222,165,0.55)'; g.lineWidth = pr * 0.14;
      g.beginPath(); g.ellipse(0, 0, pr * 1.95, pr * 0.34, 0, 0, U.TAU); g.stroke();
      g.strokeStyle = 'rgba(130,210,255,0.35)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(0, 0, pr * 2.15, pr * 0.38, 0, 0, U.TAU); g.stroke();
      g.restore();

      // Dramatic obsidian canyon cliffs framing glowing turquoise cosmic river below
      const hor = h * 0.58 + panY * 14;
      const riverX = w * 0.54 + panX * 34;
      const rg = g.createLinearGradient(0, hor, 0, h);
      rg.addColorStop(0, '#6ce5ff'); rg.addColorStop(0.3, '#1f6a8e'); rg.addColorStop(1, '#050b16');
      g.fillStyle = rg;
      g.beginPath(); g.moveTo(riverX - 24, hor); g.lineTo(riverX + 24, hor);
      g.lineTo(riverX + w * 0.34, h); g.lineTo(riverX - w * 0.34, h); g.closePath(); g.fill();

      // Left & right colossal jagged canyon spires
      g.fillStyle = '#090d18';
      g.beginPath(); g.moveTo(0, h); g.lineTo(0, hor - h * 0.14);
      g.lineTo(w * 0.22 + panX * 22, hor - h * 0.08); g.lineTo(w * 0.38 + panX * 28, hor + 10);
      g.lineTo(riverX - w * 0.22, h); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(w, h); g.lineTo(w, hor - h * 0.22);
      g.lineTo(w * 0.78 + panX * 22, hor - h * 0.11); g.lineTo(w * 0.64 + panX * 28, hor + 10);
      g.lineTo(riverX + w * 0.22, h); g.closePath(); g.fill();

      // Tiny soaring explorer ship with warm engine glow flying into the canyon
      const sx = riverX + Math.sin(t * 0.7) * 32, sy = hor + Math.cos(t * 0.9) * 14 - 16;
      VT.glow(g, sx, sy, 22, 'rgba(255,190,105,0.9)');
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(sx, sy - 4); g.lineTo(sx - 9, sy + 5); g.lineTo(sx + 9, sy + 5); g.closePath(); g.fill();
    }

    ctx.onFrame((t, dt) => {
      const g = C.g, w = C.w, h = C.h;
      expand += (targetExpand - expand) * Math.min(1, dt * 4.5);
      const panX = (ctx.pointer.moved ? ctx.pointer.nx - 0.5 : Math.sin(t * 0.3) * 0.2) * -1;
      const panY = (ctx.pointer.moved ? ctx.pointer.ny - 0.5 : 0) * -1;

      g.fillStyle = '#020204'; g.fillRect(0, 0, w, h);

      if (mode === 'imax') {
        // Screen expands from distant small standard screen to engulfing giant IMAX curved dome screen!
        const sw = U.lerp(w * 0.52, w * 0.98, expand);
        const sh = U.lerp(sw / 2.39, h * 0.96, expand);
        const sx = (w - sw) / 2, sy = (h - sh) / 2 - (1 - expand) * h * 0.04;

        g.save();
        g.beginPath(); g.roundRect(sx, sy, sw, sh, (1 - expand) * 8); g.clip();
        drawEpicWorld(g, w, h, t, panX, panY);
        // Subtle IMAX curved-screen peripheral vignette
        const vig = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, `rgba(0,0,0,${0.48 * expand})`);
        g.fillStyle = vig; g.fillRect(0, 0, w, h);
        g.restore();

        // Screen border glow & dark theater seats silhouette at bottom
        g.strokeStyle = `rgba(180,220,255,${0.25 * (1 - expand)})`; g.lineWidth = 1.5;
        g.strokeRect(sx, sy, sw, sh);
        const seatY = U.lerp(h * 0.84, h * 1.04, expand);
        g.fillStyle = '#050508';
        for (let r = 0; r < 2; r++) {
          const ry = seatY + r * 38;
          for (let x = 20; x < w; x += 58) {
            g.beginPath(); g.roundRect(x, ry, 44, 48, 12); g.fill();
          }
        }
      } else {
        // S076 Expanded Aspect Ratio: NEVER stretches image! Pure vertical letterbox bar reveal!
        drawEpicWorld(g, w, h, t, panX, panY);
        const barFrac = U.lerp(0.24, 0.02, expand); // 2.39:1 bars -> 1.43:1 full height!
        const barH = h * barFrac;
        g.fillStyle = '#000';
        g.fillRect(0, 0, w, barH);
        g.fillRect(0, h - barH, w, barH);

        // Crisp hairline framing guides showing what was previously cropped
        g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, barH); g.lineTo(w, barH); g.moveTo(0, h - barH); g.lineTo(w, h - barH); g.stroke();
        if (expand > 0.25) {
          g.save(); g.setLineDash([4, 6]); g.strokeStyle = 'rgba(255,220,145,0.35)';
          const oldBar = h * 0.24;
          g.beginPath(); g.moveTo(w * 0.08, oldBar); g.lineTo(w * 0.92, oldBar); g.moveTo(w * 0.08, h - oldBar); g.lineTo(w * 0.92, h - oldBar); g.stroke();
          g.fillStyle = 'rgba(255,220,145,0.75)'; g.font = '500 11px ui-monospace,sans-serif';
          g.fillText('原 2.39:1 裁切边界 · 上下画面无拉伸展开', w * 0.58, oldBar - 8);
          g.restore();
        }
      }
    });
  });

  /* ================================================================== */
  /* 6. vt_projection — S077 Mapping / S078 Multi-sided CAVE / S079 Dome */
  /* ================================================================== */
  scene('vt_projection', (ctx) => {
    const mode = ctx.params.mode || 'mapping';
    const C = ctx.canvas2d(), A = ctx.audio;

    if (mode === 'mapping') {
      let show = 0, pulseT = -9;
      VT.pills(ctx, ['激光测绘', '流金重塑', '霓虹解构'], 0, (i) => { show = i; pulseT = ctx.t; });
      const pad = VT.pad(A, [48, 55, 60, 67], { gain: 0.045, freq: 800 });
      ctx.on('down', () => {
        pulseT = ctx.t;
        if (A.ok) { A.thump({ freq: 110, to: 42, dur: 0.35, gain: 0.3 }); A.tone(520 + show * 140, { type: 'triangle', dur: 0.3, gain: 0.1 }); }
      });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        g.fillStyle = '#05060b'; g.fillRect(0, 0, w, h);

        const bw = Math.min(w * 0.56, 520), bh = Math.min(h * 0.58, 370);
        const bx = cx - bw / 2, by = cy - bh * 0.44;
        const pedH = bh * 0.24;
        const wave = Math.max(0, 1 - (t - pulseT) * 0.8);
        const hueBase = show === 0 ? 192 : show === 1 ? 40 : 312;

        // Ambient architectural silhouette base
        g.fillStyle = '#0b0d14';
        g.beginPath(); g.moveTo(bx - 16, by + pedH); g.lineTo(cx, by); g.lineTo(bx + bw + 16, by + pedH); g.closePath(); g.fill();
        g.fillRect(bx, by + pedH, bw, bh - pedH);

        // Clip projection effects STRICTLY to architectural facets (pediment, 4 columns, 3 arched bays!)
        // 1. Pediment triangle
        g.save();
        g.beginPath(); g.moveTo(bx - 12, by + pedH); g.lineTo(cx, by + 4); g.lineTo(bx + bw + 12, by + pedH); g.closePath();
        g.clip();
        for (let i = 0; i < 12; i++) {
          const y = by + ((i / 12 + t * 0.18) % 1) * pedH;
          g.strokeStyle = `hsla(${hueBase + i * 6},95%,65%,${0.32 + wave * 0.5})`;
          g.lineWidth = show === 1 ? 3 : 1.5;
          g.beginPath(); g.moveTo(bx - 20, y); g.lineTo(bx + bw + 20, y); g.stroke();
        }
        g.restore();

        // 2. 4 Fluted Columns with traveling liquid light & breathing distortion
        const cols = 4;
        const colW = bw * 0.11;
        for (let i = 0; i < cols; i++) {
          const ux = bx + bw * (0.08 + i * 0.28) - colW / 2;
          const colTop = by + pedH + 14, colH = bh - pedH - 28;
          g.save();
          g.beginPath(); g.rect(ux, colTop, colW, colH); g.clip();
          const gr = g.createLinearGradient(ux, colTop, ux, colTop + colH);
          const ph = (t * 0.55 + i * 0.25) % 1;
          gr.addColorStop(0, '#0f1220');
          gr.addColorStop(U.clamp(ph - 0.15, 0, 1), `hsla(${hueBase},90%,48%,0.25)`);
          gr.addColorStop(ph, `hsla(${hueBase + 25},100%,76%,0.95)`);
          gr.addColorStop(U.clamp(ph + 0.18, 0, 1), '#0e1120');
          gr.addColorStop(1, '#0c0e18');
          g.fillStyle = gr; g.fillRect(ux, colTop, colW, colH);
          // Horizontal mapped blocks sliding inside column
          if (show === 2) {
            for (let k = 0; k < 10; k++) {
              const s = Math.sin(t * 2.4 + k * 0.7 + i) * 6;
              g.fillStyle = `hsla(${305 + k * 14},95%,62%,0.45)`;
              g.fillRect(ux + s, colTop + k * (colH / 10), colW, colH / 16);
            }
          }
          g.restore();
          g.strokeStyle = `hsla(${hueBase},95%,75%,${0.5 + wave * 0.5})`; g.lineWidth = 1.6;
          g.strokeRect(ux, colTop, colW, colH);
        }

        // 3. 3 Recessed Arched Windows with geometric mapped portals
        for (let i = 0; i < 3; i++) {
          const ax = bx + bw * (0.22 + i * 0.28);
          const aw = bw * 0.14, ah = bh * 0.44, ay = by + pedH + bh * 0.16;
          g.save();
          g.beginPath(); g.arc(ax, ay + aw / 2, aw / 2, Math.PI, 0); g.lineTo(ax + aw / 2, ay + ah); g.lineTo(ax - aw / 2, ay + ah); g.closePath();
          g.clip();
          g.fillStyle = '#060812'; g.fillRect(ax - aw / 2, ay, aw, ah);
          for (let r = 1; r <= 6; r++) {
            const rr = ((r / 6 + t * 0.35 + i * 0.2) % 1) * ah;
            g.strokeStyle = `hsla(${hueBase + r * 15},95%,68%,0.75)`;
            g.lineWidth = 1.6;
            g.beginPath(); g.arc(ax, ay + ah * 0.55, rr * 0.6, 0, U.TAU); g.stroke();
          }
          g.restore();
          g.strokeStyle = `hsla(${hueBase + 18},95%,78%,0.72)`; g.lineWidth = 1.5;
          g.beginPath(); g.arc(ax, ay + aw / 2, aw / 2, Math.PI, 0); g.lineTo(ax + aw / 2, ay + ah); g.lineTo(ax - aw / 2, ay + ah); g.closePath(); g.stroke();
        }

        // Calibrated outer laser contour trace + mouse projector beam
        g.strokeStyle = `hsla(${hueBase},100%,78%,0.85)`; g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx - 16, by + pedH); g.lineTo(cx, by); g.lineTo(bx + bw + 16, by + pedH); g.closePath(); g.stroke();
        g.strokeRect(bx, by + pedH, bw, bh - pedH);
        if (ctx.pointer.moved) {
          VT.glow(g, ctx.pointer.x, ctx.pointer.y, 44, `hsla(${hueBase},95%,75%,0.45)`);
        }
      });
    } else if (mode === 'cave') {
      // S078 Multi-sided Immersive Projection (5-wall TeamLab CAVE room)
      const pad = VT.pad(A, [53, 60, 65, 72, 76], { gain: 0.048, freq: 950 });
      const ripples = [];
      ctx.on('down', (p) => {
        ripples.push({ x: p.nx, y: p.ny, t: ctx.t });
        if (ripples.length > 6) ripples.shift();
        if (A.ok) A.chord([65, 72, 76], { midi: true, strum: 0.04, dur: 0.7, gain: 0.1 });
      });
      const petals = Array.from({ length: 90 }, (_, i) => {
        const r = U.seeded(i * 23 + 11);
        return { s: r() * 3, y: r(), spd: 0.08 + r() * 0.14, h: 175 + r() * 165, sz: 4 + r() * 9 };
      });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const lookX = (ctx.pointer.moved ? ctx.pointer.nx - 0.5 : Math.sin(t * 0.35) * 0.2) * w * 0.22;
        const lookY = (ctx.pointer.moved ? ctx.pointer.ny - 0.5 : Math.cos(t * 0.25) * 0.1) * h * 0.14;
        g.fillStyle = '#04060d'; g.fillRect(0, 0, w, h);

        // Inner front wall bounds shifted by camera look
        const fw = w * 0.44, fh = h * 0.46;
        const fx0 = w * 0.5 - fw / 2 - lookX, fy0 = h * 0.46 - fh / 2 - lookY;
        const fx1 = fx0 + fw, fy1 = fy0 + fh;

        // Flowing bioluminescent aurora waves wrapping seamlessly across ALL 5 surfaces!
        for (let k = 0; k < 5; k++) {
          const yBase = ((k / 5 + t * 0.07) % 1);
          const col = `hsla(${180 + k * 34 + Math.sin(t * 0.4) * 20},90%,60%,0.24)`;
          g.strokeStyle = col; g.lineWidth = 26;
          // Continuous ribbon: Left wall -> Front wall -> Right wall!
          g.beginPath();
          const ly = U.lerp(0, h, yBase), fy = U.lerp(fy0, fy1, yBase);
          g.moveTo(0, ly + Math.sin(t + k) * 35);
          g.lineTo(fx0, fy + Math.sin(t + k + 1) * 22);
          g.quadraticCurveTo((fx0 + fx1) / 2, fy + Math.cos(t * 1.2 + k) * 44, fx1, fy + Math.sin(t + k + 2) * 22);
          g.lineTo(w, ly + Math.cos(t + k) * 35);
          g.stroke();
        }

        // Waterfall streams cascading down front wall and pooling across the mirror floor!
        for (let i = 0; i < 18; i++) {
          const u = (i + 0.5) / 18;
          const xTop = U.lerp(fx0, fx1, u);
          const xBot = U.lerp(0, w, u);
          const gr = g.createLinearGradient(xTop, fy0, xBot, h);
          gr.addColorStop(0, `hsla(${192 + (i % 4) * 14},95%,72%,0.05)`);
          gr.addColorStop(0.5, `hsla(${192 + (i % 4) * 14},95%,70%,${0.28 + 0.14 * Math.sin(t * 2.5 + i)})`);
          gr.addColorStop(1, 'rgba(60,210,255,0.08)');
          g.strokeStyle = gr; g.lineWidth = 5;
          g.beginPath(); g.moveTo(xTop, fy0); g.lineTo(xTop, fy1); g.lineTo(xBot, h); g.stroke();
        }

        // Drifting glowing petals traveling from left -> front -> right walls continuously
        petals.forEach((p) => {
          const s = (p.s + t * p.spd) % 3;
          let x, y;
          if (s < 1) { x = U.lerp(0, fx0, s); y = U.lerp(p.y * h, U.lerp(fy0, fy1, p.y), s); }
          else if (s < 2) { const u = s - 1; x = U.lerp(fx0, fx1, u); y = U.lerp(fy0, fy1, p.y) + Math.sin(t * 2 + p.h) * 14; }
          else { const u = s - 2; x = U.lerp(fx1, w, u); y = U.lerp(U.lerp(fy0, fy1, p.y), p.y * h, u); }
          VT.glow(g, x, y, p.sz * 2.2, `hsla(${p.h},92%,72%,0.78)`);
        });

        // Expanding ripples on click crossing wall seams
        ripples.forEach((rp) => {
          const age = t - rp.t;
          if (age > 2.5) return;
          g.strokeStyle = `rgba(170,250,255,${(1 - age / 2.5) * 0.7})`; g.lineWidth = 2.5;
          g.beginPath(); g.arc(rp.x * w, rp.y * h, age * 260, 0, U.TAU); g.stroke();
        });

        // Subtle architectural room corner crease lines (proving multi-surface projection!)
        g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.2;
        g.strokeRect(fx0, fy0, fw, fh);
        g.beginPath();
        g.moveTo(0, 0); g.lineTo(fx0, fy0); g.moveTo(w, 0); g.lineTo(fx1, fy0);
        g.moveTo(0, h); g.lineTo(fx0, fy1); g.moveTo(w, h); g.lineTo(fx1, fy1);
        g.stroke();
      });
    } else {
      // S079 Dome Projection — hemispherical starfield & nebula arching overhead!
      const pad = VT.pad(A, [48, 55, 60, 64, 71], { gain: 0.05, freq: 920 });
      const stars = Array.from({ length: 420 }, (_, i) => {
        const r = U.seeded(i * 19 + 3);
        const th = r() * U.TAU, ph = Math.acos(1 - r() * 1.0);
        return { x: Math.sin(ph) * Math.cos(th), y: Math.cos(ph), z: Math.sin(ph) * Math.sin(th), sz: 0.9 + r() * 2.2, h: 195 + r() * 85 };
      });
      let yaw = 0, pit = 0.2;

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const cx = w * 0.5, cy = h * 0.5;
        const domeR = Math.hypot(w, h) * 0.49;
        const warp = ctx.pointer.down ? 3.2 : 1.0;
        yaw += (0.08 * warp + (ctx.pointer.moved ? (ctx.pointer.nx - 0.5) * 0.9 : 0)) * dt;
        const tPit = ctx.pointer.moved ? (ctx.pointer.ny - 0.5) * 0.7 : 0.15 * Math.sin(t * 0.3);
        pit += (tPit - pit) * Math.min(1, dt * 4);

        g.fillStyle = '#020308'; g.fillRect(0, 0, w, h);
        // Circular planetarium dome nebula wash
        const neb = g.createRadialGradient(cx + Math.sin(yaw) * 90, cy - 60, 30, cx, cy, domeR);
        neb.addColorStop(0, 'rgba(72,48,145,0.42)');
        neb.addColorStop(0.42, 'rgba(20,66,118,0.28)');
        neb.addColorStop(0.84, 'rgba(8,14,32,0.85)');
        neb.addColorStop(1, '#020205');
        g.fillStyle = neb; g.beginPath(); g.arc(cx, cy, domeR, 0, U.TAU); g.fill();

        // Fisheye dome latitude & meridian subtle architectural ribs
        g.save();
        g.beginPath(); g.arc(cx, cy, domeR, 0, U.TAU); g.clip();
        g.strokeStyle = 'rgba(130,180,255,0.09)'; g.lineWidth = 1;
        for (let r = 1; r <= 4; r++) { g.beginPath(); g.arc(cx, cy, domeR * (r / 4.2), 0, U.TAU); g.stroke(); }
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * U.TAU + yaw * 0.2;
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * domeR, cy + Math.sin(a) * domeR); g.stroke();
        }

        // Project spherical stars onto hemispherical dome fisheye
        const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
        stars.forEach((s) => {
          const x1 = s.x * cyw - s.z * syw, z1 = s.x * syw + s.z * cyw;
          const y2 = s.y * cp - z1 * sp, z2 = s.y * sp + z1 * cp;
          if (y2 < -0.1) return;
          const rr = (1 - Math.max(0, y2)) * domeR * 1.06;
          const a = Math.atan2(z2, x1);
          const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
          if (warp > 1.5) {
            g.strokeStyle = `hsla(${s.h},95%,82%,0.65)`; g.lineWidth = s.sz * 0.8;
            g.beginPath(); g.moveTo(px, py); g.lineTo(cx + Math.cos(a) * rr * 0.92, cy + Math.sin(a) * rr * 0.92); g.stroke();
          } else {
            g.fillStyle = `hsla(${s.h},90%,86%,${0.45 + 0.55 * y2})`;
            g.beginPath(); g.arc(px, py, s.sz, 0, U.TAU); g.fill();
          }
        });

        // Curved shooting meteor arcing overhead
        const mt = (t * 0.55) % 1;
        const ma = mt * 2.2 - 1.1;
        const mx = cx + Math.sin(ma) * domeR * 0.62, my = cy - Math.cos(ma) * domeR * 0.35;
        VT.glow(g, mx, my, 24, 'rgba(255,232,175,0.9)');
        g.restore();

        // Subtle curved dome horizon rim silhouette
        g.strokeStyle = 'rgba(130,200,255,0.22)'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, domeR, 0, U.TAU); g.stroke();
      });
    }
  });

  /* ================================================================== */
  /* 7. vt_light_art — S080 Interactive Light Installation / S081 Sculpture */
  /* ================================================================== */
  scene('vt_light_art', (ctx) => {
    const mode = ctx.params.mode || 'interactive';
    const C = ctx.canvas2d(), A = ctx.audio;

    if (mode === 'interactive') {
      const cols = 15, rows = 8;
      const reeds = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          reeds.push({ gx: (c + 0.5) / cols, gy: (r + 0.5) / rows, energy: 0, bendX: 0, bendY: 0, h: 195 + (c / cols) * 145 });
        }
      }
      const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
      const lim = VT.limiter(75);
      const waves = [];
      const pad = VT.pad(A, [48, 55, 62, 67], { gain: 0.036, freq: 720 });

      ctx.on('down', (p) => {
        waves.push({ x: p.nx, y: p.ny, t: ctx.t });
        if (waves.length > 5) waves.shift();
        if (A.ok) A.chord([60, 67, 72, 76], { midi: true, strum: 0.03, dur: 0.8, gain: 0.14 });
      });

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        g.fillStyle = '#04050a'; g.fillRect(0, 0, w, h);

        const px = ctx.pointer.moved ? ctx.pointer.nx : 0.55 + Math.sin(t * 0.9) * 0.25;
        const py = ctx.pointer.moved ? ctx.pointer.ny : 0.48 + Math.cos(t * 0.7) * 0.16;

        reeds.forEach((rd, idx) => {
          // Perspective floor projection (back rows higher & narrower)
          const depth = 0.35 + rd.gy * 0.65;
          const x = w * 0.5 + (rd.gx - 0.5) * w * (0.62 + rd.gy * 0.42);
          const baseY = h * (0.28 + rd.gy * 0.66);
          const colH = (55 + rd.gy * 75);

          const dx = x / w - px, dy = (baseY - colH * 0.5) / h - py;
          const dist = Math.hypot(dx, dy);
          let targetE = Math.max(0, 1 - dist / 0.22);
          waves.forEach((wv) => {
            const age = t - wv.t;
            if (age < 2.2) {
              const wd = Math.hypot(x / w - wv.x, baseY / h - wv.y);
              targetE = Math.max(targetE, Math.exp(-Math.abs(wd - age * 0.55) * 18) * (1 - age / 2.2));
            }
          });
          if (targetE > 0.65 && rd.energy < 0.5) {
            lim(() => {
              if (A.ok) A.tone(A.mtof(scale[idx % scale.length]), { type: 'sine', dur: 0.35, release: 0.45, gain: 0.09, pan: U.clamp(rd.gx * 2 - 1, -0.8, 0.8) });
            });
          }
          rd.energy += (targetE - rd.energy) * Math.min(1, dt * 8);
          const pushX = dist < 0.25 && dist > 0.001 ? (dx / dist) * rd.energy * 26 : 0;
          rd.bendX += (pushX - rd.bendX) * Math.min(1, dt * 10);

          const tipX = x + rd.bendX + Math.sin(t * 1.4 + idx) * 3;
          const tipY = baseY - colH * (0.75 + rd.energy * 0.45);
          const hue = U.lerp(rd.h, 42, rd.energy * 0.75);

          // Luminous fiber-optic stalk
          const gr = g.createLinearGradient(x, baseY, tipX, tipY);
          gr.addColorStop(0, `hsla(${hue},70%,35%,0.12)`);
          gr.addColorStop(1, `hsla(${hue},95%,${56 + rd.energy * 30}%,${0.35 + rd.energy * 0.65})`);
          g.strokeStyle = gr; g.lineWidth = 1.6 + rd.energy * 2.5;
          g.beginPath(); g.moveTo(x, baseY); g.quadraticCurveTo(x + rd.bendX * 0.4, (baseY + tipY) / 2, tipX, tipY); g.stroke();

          // Glowing tip orb
          const rOrb = (5 + rd.energy * 18) * depth;
          VT.glow(g, tipX, tipY, rOrb * 2.1, `hsla(${hue},98%,74%,${0.38 + rd.energy * 0.62})`);
        });
      });
    } else {
      // S081 Spatial Light Sculpture — 3D walk-through volumetric torus-helix laser cathedral!
      const pad = VT.pad(A, [52, 59, 64, 71, 76], { gain: 0.048, freq: 880 });
      const nodes = [];
      for (let i = 0; i < 420; i++) {
        const u = (i / 420) * U.TAU * 3;
        const v = (i / 420) * U.TAU * 11;
        const R = 1.15, r = 0.46;
        nodes.push({
          x: (R + r * Math.cos(v)) * Math.cos(u),
          y: r * Math.sin(v) * 1.15,
          z: (R + r * Math.cos(v)) * Math.sin(u),
          h: 185 + ((i * 1.4) % 160),
        });
      }
      let yaw = 0, pit = 0.22, camZ = 3.2;

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        yaw += (0.28 + (ctx.pointer.moved ? (ctx.pointer.nx - 0.5) * 1.4 : 0)) * dt;
        const tp = ctx.pointer.moved ? (ctx.pointer.ny - 0.5) * 1.1 : Math.sin(t * 0.4) * 0.28;
        pit += (tp - pit) * Math.min(1, dt * 5);
        // Holding mouse glides straight THROUGH the glowing 3D sculpture!
        const tz = ctx.pointer.down ? 0.55 : 3.0;
        camZ += (tz - camZ) * Math.min(1, dt * 3.5);
        if (pad.filter && A.ok) pad.filter.frequency.setTargetAtTime(ctx.pointer.down ? 1900 : 880, A.now(), 0.25);

        g.fillStyle = '#030409'; g.fillRect(0, 0, w, h);
        const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
        const sc = Math.min(w, h) * 0.36;

        const proj = [];
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const x1 = n.x * cyw - n.z * syw, z1 = n.x * syw + n.z * cyw;
          const y2 = n.y * cp - z1 * sp, z2 = n.y * sp + z1 * cp + camZ;
          if (z2 < 0.22) continue;
          const p = 2.6 / z2;
          proj.push({ x: cx + x1 * sc * p, y: cy + y2 * sc * p, z: z2, p, h: n.h, i });
        }
        // Hyperbolic laser light-strings connecting opposite strands
        g.globalCompositeOperation = 'lighter';
        g.lineWidth = 0.85;
        for (let i = 0; i < proj.length - 14; i += 3) {
          const a = proj[i], b = proj[i + 14];
          if (!a || !b) continue;
          g.strokeStyle = `hsla(${a.h},92%,65%,${U.clamp(0.18 / (a.z * 0.45), 0.03, 0.22)})`;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        proj.sort((a, b) => b.z - a.z);
        for (let i = 0; i < proj.length; i++) {
          const q = proj[i];
          VT.glow(g, q.x, q.y, Math.min(36, 4.5 * q.p), `hsla(${q.h},95%,74%,0.65)`);
        }
        g.globalCompositeOperation = 'source-over';
      });
    }
  });

  /* ================================================================== */
  /* 8. vt_illusion_art — S082 Op Art / S083 Trompe-l'oeil / S085 Kinetic */
  /* ================================================================== */
  scene('vt_illusion_art', (ctx) => {
    const mode = ctx.params.mode || 'opart';
    const A = ctx.audio;

    if (mode === 'opart') {
      // S082 Op Art — starts STILL so pure static retinal vibration hits immediately!
      let motion = 0, theme = 0;
      VT.pills(ctx, ['纯静止错觉', '微动波纹', '蓝金配色'], 0, (i) => {
        motion = i === 1 ? 1 : 0;
        theme = i === 2 ? 1 : 0;
      });
      VT.pad(A, [50, 57, 64], { gain: 0.032, freq: 520 });

      const frag = `
uniform float u_motion, u_theme;
void main() {
  vec2 uv = (v_uv - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0);
  vec2 c = (u_mouse - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0) * 0.45;
  float ph = u_motion * u_time * 1.4;
  // Vasarely bulging checkerboard + Bridget Riley sinusoidal wave ribbons
  vec2 d = uv - c;
  float r = length(d);
  float bulge = 1.0 + 0.52 * exp(-r * r * 6.5);
  vec2 q = c + d * bulge;
  q.x += 0.032 * sin(q.y * 22.0 + ph);
  q.y += 0.028 * cos(q.x * 18.0 - ph);
  float gx = sin(q.x * 58.0);
  float gy = sin(q.y * 58.0);
  float chk = smoothstep(-0.08, 0.08, gx * gy);
  // Subtle concentric Riley phase wave in outer ring
  float ring = smoothstep(-0.08, 0.08, sin(r * 78.0 - ph * 1.8 + sin(atan(d.y, d.x) * 8.0) * 1.6));
  float pat = mix(chk, ring, smoothstep(0.32, 0.52, r) * 0.55);
  // Subtle 3D shading across bulge to intensify optical protrusion
  float shade = 0.84 + 0.16 * exp(-r * r * 4.5);
  vec3 c0 = u_theme < 0.5 ? vec3(0.055, 0.055, 0.068) : vec3(0.04, 0.09, 0.22);
  vec3 c1 = u_theme < 0.5 ? vec3(0.92, 0.91, 0.88) : vec3(0.96, 0.80, 0.44);
  gl_FragColor = vec4(mix(c0, c1, pat) * shade, 1.0);
}`;
      ctx.shader(frag, { uniforms: { u_motion: () => motion, u_theme: () => theme } });
    } else if (mode === 'trompe') {
      // S083 Trompe-l'oeil — ultra-convincing painted frame & protruding butterfly/orb, then tilt flat to reveal!
      const C = ctx.canvas2d();
      let reveal = 0, targetReveal = 0;
      const pills = VT.pills(ctx, ['正面凝视错视画', '倾斜画布 · 揭秘平面'], 0, (i) => {
        targetReveal = i;
        if (i === 1) {
          ctx.caption('其实只是 2 毫米厚的平整画布！', 1800);
          if (A.ok) A.chord([64, 67, 71, 76], { midi: true, strum: 0.03, dur: 0.6, gain: 0.12 });
        }
      });
      ctx.on('down', () => {
        targetReveal = targetReveal > 0.5 ? 0 : 1;
        pills.set(targetReveal);
        if (targetReveal) ctx.caption('其实只是 2 毫米厚的平整画布！', 1800);
        if (A.ok) A.pluck(targetReveal ? 520 : 390, { dur: 0.7, gain: 0.16 });
      });
      VT.pad(A, [52, 59, 64], { gain: 0.032, freq: 580 });

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        reveal += (targetReveal - reveal) * Math.min(1, dt * 5);

        // Warm dark museum gallery wall
        const bg = g.createRadialGradient(cx, cy - 60, 40, cx, cy, Math.max(w, h) * 0.72);
        bg.addColorStop(0, '#221f1c'); bg.addColorStop(1, '#09080a');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // When revealing, squash horizontally + shear vertically to simulate tilting the flat painting 64° sideways!
        const sx = U.lerp(1, 0.34, reveal);
        const skew = U.lerp(0, 0.28, reveal);
        const lx = (ctx.pointer.moved ? ctx.pointer.nx - 0.5 : Math.sin(t * 0.7) * 0.25) * 44;
        const ly = (ctx.pointer.moved ? ctx.pointer.ny - 0.5 : -0.15) * 30;

        // Real paper-thin canvas edge revealed only when tilted!
        const fw = Math.min(w * 0.44, 380), fh = Math.min(h * 0.54, 380);
        g.save();
        g.translate(cx, cy);
        g.transform(sx, skew, 0, 1, 0, 0);

        if (reveal > 0.08) {
          g.fillStyle = '#c8beab';
          g.fillRect(fw / 2, -fh / 2, 16 * reveal, fh);
          g.strokeStyle = 'rgba(0,0,0,0.4)'; g.strokeRect(fw / 2, -fh / 2, 16 * reveal, fh);
        }

        // Gallery shadow behind frame
        g.fillStyle = 'rgba(0,0,0,0.58)';
        g.fillRect(-fw / 2 + 16 - lx * 0.3, -fh / 2 + 22 - ly * 0.3, fw, fh);

        // Painted gilded wooden frame
        const fr = g.createLinearGradient(-fw / 2, -fh / 2, fw / 2, fh / 2);
        fr.addColorStop(0, '#785a34'); fr.addColorStop(0.5, '#3b2814'); fr.addColorStop(1, '#634624');
        g.fillStyle = fr; g.fillRect(-fw / 2, -fh / 2, fw, fh);
        // Painted recessed deep dark shadow-box niche inside
        const padIn = 34;
        g.fillStyle = '#121015'; g.fillRect(-fw / 2 + padIn, -fh / 2 + padIn, fw - padIn * 2, fh - padIn * 2);
        // Inner bevel lighting (shifts with light!)
        g.fillStyle = 'rgba(0,0,0,0.55)';
        g.fillRect(-fw / 2 + padIn, -fh / 2 + padIn, fw - padIn * 2, 18);
        g.fillRect(-fw / 2 + padIn, -fh / 2 + padIn, 18, fh - padIn * 2);

        // Painted trompe-l'oeil floating golden sphere with deep realistic cast shadow
        g.fillStyle = 'rgba(0,0,0,0.62)';
        g.beginPath(); g.ellipse(22 - lx * 0.45, 74 - ly * 0.3, 52, 22, 0.15, 0, U.TAU); g.fill();
        const sg = g.createRadialGradient(-24 + lx * 0.4, -22 + ly * 0.3, 6, 0, 6, 72);
        sg.addColorStop(0, '#fff7d6'); sg.addColorStop(0.28, '#e8b354'); sg.addColorStop(0.76, '#6e4314'); sg.addColorStop(1, '#1c1008');
        g.fillStyle = sg; g.beginPath(); g.arc(0, 6, 70, 0, U.TAU); g.fill();

        // Painted curling parchment note taped OVER the bottom-right frame rim!
        g.save(); g.translate(fw * 0.25, fh * 0.26); g.rotate(-0.14);
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-34, -20, 92, 68);
        g.fillStyle = '#ece3cc'; g.fillRect(-40, -26, 92, 66);
        g.fillStyle = 'rgba(60,48,34,0.65)'; g.fillRect(-26, -8, 56, 3); g.fillRect(-26, 4, 44, 3); g.fillRect(-26, 16, 36, 3);
        // Translucent painted masking tape strip
        g.fillStyle = 'rgba(235,218,170,0.65)'; g.fillRect(-16, -34, 44, 15);
        g.restore();

        // Painted Morpho butterfly perched RIGHT ON THE TOP-RIGHT FRAME CORNER (classic trompe-l'oeil motif!)
        g.save(); g.translate(fw * 0.42, -fh * 0.44); g.rotate(0.45);
        g.fillStyle = 'rgba(0,0,0,0.52)';
        g.beginPath(); g.ellipse(10, 14, 24, 16, 0, 0, U.TAU); g.fill();
        g.fillStyle = '#38c7ff';
        g.beginPath(); g.ellipse(-12, -4, 18, 12, -0.4, 0, U.TAU); g.ellipse(12, -4, 18, 12, 0.4, 0, U.TAU); g.fill();
        g.fillStyle = '#1875d8';
        g.beginPath(); g.ellipse(-9, 10, 11, 8, 0.3, 0, U.TAU); g.ellipse(9, 10, 11, 8, -0.3, 0, U.TAU); g.fill();
        g.fillStyle = '#111'; g.fillRect(-1.5, -14, 3, 28);
        g.restore();

        g.restore();
      });
    } else {
      // S085 Kinetic Art — Anthony Howe / Calder wind-driven articulated metallic sculpture!
      const C = ctx.canvas2d();
      let wind = 0.85, angle = 0;
      const windBed = VT.bed(A, 'pink', 0.022, 'bandpass', 600, 1.5);
      const lim = VT.limiter(110);
      const chime = [69, 72, 76, 79, 81, 84];

      ctx.on('move', (p) => {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 2) {
          wind = U.clamp(wind + sp * 0.04, 0.5, 4.8);
          lim(() => {
            if (A.ok && sp > 7) A.tone(A.mtof(U.pick(chime)), { type: 'sine', dur: 0.45, release: 0.6, gain: 0.055, pan: U.clamp(p.nx * 2 - 1, -0.8, 0.8) });
          });
        }
      });

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        wind += (0.85 - wind) * Math.min(1, dt * 0.9);
        angle += wind * dt * 1.15;
        if (windBed.filter && A.ok) windBed.filter.frequency.setTargetAtTime(U.clamp(450 + wind * 280, 200, 2400), A.now(), 0.2);

        const bg = g.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.72);
        bg.addColorStop(0, '#101522'); bg.addColorStop(1, '#04050a');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Central brushed brass stand
        g.strokeStyle = 'rgba(215,185,130,0.35)'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, h); g.stroke();

        // Concentric articulated kinetic crescent rings (phase-coupled harmonic wave!)
        const R = Math.min(w, h) * 0.31;
        const rings = [
          { n: 24, r: R, len: R * 0.38, dir: 1, col: ['#f4dc9e', '#8e6b32'] },
          { n: 16, r: R * 0.62, len: R * 0.30, dir: -1.3, col: ['#b8f2ff', '#2a6f8f'] },
          { n: 10, r: R * 0.30, len: R * 0.22, dir: 1.8, col: ['#ffe4c8', '#9c5c3b'] },
        ];
        rings.forEach((rg, ri) => {
          g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1.2;
          g.beginPath(); g.arc(cx, cy, rg.r, 0, U.TAU); g.stroke();
          for (let i = 0; i < rg.n; i++) {
            const a = (i / rg.n) * U.TAU + angle * 0.28 * rg.dir;
            const px = cx + Math.cos(a) * rg.r, py = cy + Math.sin(a) * rg.r;
            // Cascading local petal pivot wave!
            const twist = angle * 1.4 * rg.dir + i * (U.TAU / rg.n) * 2 + ri;
            const fold = Math.cos(twist);
            g.save();
            g.translate(px, py); g.rotate(a + Math.PI / 2 + Math.sin(twist) * 0.65);
            const gr = g.createLinearGradient(0, -rg.len * 0.5, 0, rg.len * 0.5);
            gr.addColorStop(0, rg.col[0]); gr.addColorStop(1, rg.col[1]);
            g.fillStyle = gr;
            g.beginPath();
            g.ellipse(0, 0, Math.max(2.5, Math.abs(fold) * rg.len * 0.34), rg.len * 0.56, 0, 0, U.TAU);
            g.fill();
            g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.8; g.stroke();
            g.restore();
          }
        });

        // Hub axle jewel
        VT.glow(g, cx, cy, 26, 'rgba(255,220,145,0.75)');
        g.fillStyle = '#f8e6bd'; g.beginPath(); g.arc(cx, cy, 8, 0, U.TAU); g.fill();
      });
    }
  });

  /* ================================================================== */
  /* 9. vt_min_max — S086 Minimalism / S103 Maximalism                   */
  /* ================================================================== */
  scene('vt_min_max', (ctx) => {
    const mode = ctx.params.mode || 'minimal';
    const C = ctx.canvas2d(), A = ctx.audio;

    if (mode === 'minimal') {
      // S086 Minimalism — James Turrell / Donald Judd architectural light & quiet monolith
      let lx = 0.62, ly = 0.34, ringT = -9;
      if (A.ok) A.osc('sine', 146.83, { gain: 0.032, attack: 2.0 }); // Pure D3 stillness
      const rv = A.ok ? A.reverb(4.2, 2.8, 0.72) : null;
      ctx.on('down', () => {
        ringT = ctx.t;
        if (A.ok) {
          A.tone(293.66, { type: 'sine', attack: 0.02, dur: 1.8, release: 2.4, gain: 0.14, dest: rv || A.out });
          A.tone(587.33, { type: 'sine', attack: 0.04, dur: 0.9, release: 1.6, gain: 0.05, dest: rv || A.out });
        }
      });

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        const tx = ctx.pointer.moved ? ctx.pointer.nx : 0.62 + Math.sin(t * 0.25) * 0.14;
        const ty = ctx.pointer.moved ? ctx.pointer.ny : 0.32 + Math.cos(t * 0.2) * 0.06;
        lx += (tx - lx) * Math.min(1, dt * 3);
        ly += (ty - ly) * Math.min(1, dt * 3);

        // Serene matte slate architectural plane
        const bg = g.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#121318'); bg.addColorStop(0.6, '#0d0e12'); bg.addColorStop(1, '#08090c');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Single warm Turrell light aperture glow on far wall
        const glowR = Math.min(w, h) * 0.45;
        const gr = g.createRadialGradient(lx * w, ly * h, 10, lx * w, ly * h, glowR);
        gr.addColorStop(0, 'rgba(255,214,158,0.22)');
        gr.addColorStop(0.45, 'rgba(220,165,112,0.07)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);

        // Hairline architectural horizon
        const hor = cy + Math.min(w, h) * 0.22;
        g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, hor); g.lineTo(w, hor); g.stroke();

        // One monumental dark matte Judd monolith + crisp long directional shadow
        const mw = Math.min(w * 0.16, 130), mh = Math.min(h * 0.42, 270);
        const mx = cx - mw / 2, my = hor - mh;
        const shX = (cx - lx * w) * 0.65;
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.beginPath(); g.moveTo(mx, hor); g.lineTo(mx + mw, hor); g.lineTo(mx + mw + shX, hor + 76); g.lineTo(mx + shX, hor + 76); g.closePath(); g.fill();

        const mg = g.createLinearGradient(mx, my, mx + mw, my);
        const sideBright = lx > 0.5 ? 1 : 0;
        mg.addColorStop(0, sideBright ? '#17181f' : '#2a2826');
        mg.addColorStop(1, sideBright ? '#2c2925' : '#16171d');
        g.fillStyle = mg; g.fillRect(mx, my, mw, mh);

        // Razor-clean warm illuminated edge
        const edgeX = lx > 0.5 ? mx + mw : mx;
        g.fillStyle = 'rgba(255,222,174,0.72)';
        g.fillRect(edgeX - 1, my, 2, mh);

        // Quiet expanding acoustic ring on click
        const age = t - ringT;
        if (age > 0 && age < 3.5) {
          g.strokeStyle = `rgba(255,224,178,${(1 - age / 3.5) * 0.25})`; g.lineWidth = 1;
          g.beginPath(); g.arc(cx, my + mh * 0.5, age * 140, 0, U.TAU); g.stroke();
        }
      });
    } else {
      // S103 Maximalism — Opulent curated Baroque-celestial ornamental tapestry!
      let extraLayers = 0;
      const pad = VT.pad(A, [57, 61, 64, 68, 71, 76], { gain: 0.044, freq: 1100 });
      const lim = VT.limiter(90);
      const harp = [64, 68, 71, 73, 76, 80, 83, 88];
      ctx.on('down', () => {
        extraLayers = (extraLayers + 1) % 3;
        if (A.ok) A.chord([64, 68, 71, 76, 80], { midi: true, strum: 0.028, dur: 0.7, gain: 0.12 });
      });
      ctx.on('move', (p) => {
        if (Math.hypot(p.vx, p.vy) > 6) {
          lim(() => { if (A.ok) A.pluck(A.mtof(U.pick(harp)), { dur: 0.6, gain: 0.06, pan: U.clamp(p.nx * 2 - 1, -0.8, 0.8) }); });
        }
      });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        // Deep jewel-velvet crimson-indigo background
        const bg = g.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.75);
        bg.addColorStop(0, '#2a0f2e'); bg.addColorStop(0.5, '#120a24'); bg.addColorStop(1, '#09141c');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Rich decorative diamond brocade tile carpet
        const step = 76;
        g.lineWidth = 1;
        for (let y = -step; y < h + step; y += step) {
          for (let x = -step; x < w + step; x += step) {
            const d = Math.hypot(x - ctx.pointer.x, y - ctx.pointer.y);
            const boost = Math.max(0, 1 - d / 240);
            g.save(); g.translate(x, y); g.rotate(Math.PI / 4 + boost * 0.35);
            g.strokeStyle = `hsla(${40 + ((x + y) % 180)},82%,${50 + boost * 25}%,${0.18 + boost * 0.4})`;
            g.strokeRect(-22, -22, 44, 44);
            g.fillStyle = `hsla(${335 + (x % 90)},78%,48%,${0.12 + boost * 0.28})`;
            g.beginPath(); g.arc(0, 0, 7 + boost * 5, 0, U.TAU); g.fill();
            g.restore();
          }
        }

        // Layered gilded filigree rosettes & stained-glass mandalas
        const maxR = Math.min(w, h) * 0.42;
        const layers = 5 + extraLayers;
        for (let L = layers; L >= 1; L--) {
          const r = maxR * (L / layers);
          const n = 8 + L * 4;
          const rot = t * (L % 2 ? 0.14 : -0.11) + L * 0.4;
          g.save(); g.translate(cx, cy); g.rotate(rot);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * U.TAU;
            g.save(); g.rotate(a);
            const hue = (L * 55 + i * 12) % 360;
            g.fillStyle = `hsla(${hue},84%,56%,0.36)`;
            g.strokeStyle = 'rgba(255,218,125,0.72)'; g.lineWidth = 1.3;
            g.beginPath();
            g.moveTo(0, -r * 0.42);
            g.quadraticCurveTo(r * 0.22, -r * 0.78, 0, -r);
            g.quadraticCurveTo(-r * 0.22, -r * 0.78, 0, -r * 0.42);
            g.fill(); g.stroke();
            // Pearl bead tips
            g.fillStyle = i % 2 ? '#ffe6a3' : '#7ef4ff';
            g.beginPath(); g.arc(0, -r * 1.03, 3.5 + (L % 2) * 1.5, 0, U.TAU); g.fill();
            g.restore();
          }
          // Dotted golden pearl ring
          g.strokeStyle = 'rgba(255,215,120,0.45)'; g.lineWidth = 1.5;
          g.beginPath(); g.arc(0, 0, r * 0.78, 0, U.TAU); g.stroke();
          g.restore();
        }
        // Central jewel sun medallion
        VT.glow(g, cx, cy, 48, 'rgba(255,212,110,0.85)');
        g.fillStyle = '#fff2cb'; g.beginPath(); g.arc(cx, cy, 18, 0, U.TAU); g.fill();
      });
    }
  });

  /* ================================================================== */
  /* 10. vt_surreal_collage — S087 Surrealism / S088 Collage             */
  /* ================================================================== */
  scene('vt_surreal_collage', (ctx) => {
    const mode = ctx.params.mode || 'surreal';
    const C = ctx.canvas2d(), A = ctx.audio;

    if (mode === 'surreal') {
      // S087 Magritte / Dali dreamscape
      let invert = false, blink = 0;
      const pad = VT.pad(A, [53, 57, 60, 66, 71], { gain: 0.044, freq: 760 }); // Lydian dreamy chord!
      const rv = A.ok ? A.reverb(3.8, 2.4, 0.7) : null;
      ctx.on('down', () => {
        invert = !invert;
        ctx.caption(invert ? '重力与昼夜悄然倒置' : '梦境门扉浮悬海面', 1400);
        if (A.ok) A.chord(invert ? [60, 66, 71, 76] : [57, 64, 68, 73], { midi: true, strum: 0.06, dur: 1.0, gain: 0.12, dest: rv || A.out });
      });
      const drops = Array.from({ length: 34 }, (_, i) => {
        const r = U.seeded(i * 19 + 4);
        return { x: r(), y: r(), s: 4 + r() * 9, v: 0.04 + r() * 0.07 };
      });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        const hor = h * 0.62;
        blink = Math.pow(Math.max(0, Math.sin(t * 0.45)), 38);

        // Twilight outside sky (swaps with door interior on click!)
        const sky = g.createLinearGradient(0, 0, 0, hor);
        if (!invert) { sky.addColorStop(0, '#14122b'); sky.addColorStop(0.55, '#3b2448'); sky.addColorStop(1, '#8c4b62'); }
        else { sky.addColorStop(0, '#1b5f92'); sky.addColorStop(0.6, '#5bb4d8'); sky.addColorStop(1, '#f4cfa6'); }
        g.fillStyle = sky; g.fillRect(0, 0, w, hor);

        // Endless mirror sea
        const sea = g.createLinearGradient(0, hor, 0, h);
        sea.addColorStop(0, invert ? '#356c8f' : '#2a1a36'); sea.addColorStop(1, '#07060d');
        g.fillStyle = sea; g.fillRect(0, hor, w, h - hor);

        // Giant surreal Eye-Moon watching & following pointer
        const ex = cx + Math.min(w * 0.22, 180), ey = h * 0.23, er = Math.min(w, h) * 0.09;
        g.save();
        g.beginPath(); g.ellipse(ex, ey, er * 1.45, Math.max(2, er * 0.85 * (1 - blink)), 0, 0, U.TAU);
        g.fillStyle = '#f3ebd8'; g.fill(); g.clip();
        const lookDx = U.clamp((ctx.pointer.x - ex) / 140, -1, 1) * er * 0.45;
        const lookDy = U.clamp((ctx.pointer.y - ey) / 140, -1, 1) * er * 0.25;
        const ig = g.createRadialGradient(ex + lookDx, ey + lookDy, 3, ex + lookDx, ey + lookDy, er * 0.68);
        ig.addColorStop(0, '#0a0d18'); ig.addColorStop(0.42, '#2d7fa8'); ig.addColorStop(0.85, '#193556'); ig.addColorStop(1, '#0c1626');
        g.fillStyle = ig; g.beginPath(); g.arc(ex + lookDx, ey + lookDy, er * 0.68, 0, U.TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + lookDx - er * 0.16, ey + lookDy - er * 0.16, er * 0.12, 0, U.TAU); g.fill();
        g.restore();

        // Floating Magritte Doorway revealing the OPPOSITE sky inside!
        const dw = Math.min(w * 0.16, 130), dh = Math.min(h * 0.36, 230);
        const dx = cx - dw * 0.7, dy = hor - dh * 0.92 + Math.sin(t * 0.85) * 14;
        g.save();
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(dx + dw / 2, hor + 28, dw * 0.6, 12, 0, 0, U.TAU); g.fill();
        g.beginPath(); g.rect(dx, dy, dw, dh); g.clip();
        const inSky = g.createLinearGradient(dx, dy, dx, dy + dh);
        if (!invert) { inSky.addColorStop(0, '#2a8fd4'); inSky.addColorStop(1, '#b8e8ff'); }
        else { inSky.addColorStop(0, '#08071a'); inSky.addColorStop(1, '#311a44'); }
        g.fillStyle = inSky; g.fillRect(dx, dy, dw, dh);
        // Fluffy bright clouds inside the floating door
        g.fillStyle = !invert ? 'rgba(255,255,255,0.88)' : 'rgba(255,220,160,0.75)';
        for (let i = 0; i < 4; i++) {
          const clx = dx + ((t * 18 + i * 44) % (dw + 40)) - 20;
          g.beginPath(); g.arc(clx, dy + 42 + i * 38, 18 + (i % 2) * 8, 0, U.TAU); g.fill();
        }
        g.restore();
        g.strokeStyle = '#d8c5a2'; g.lineWidth = 5; g.strokeRect(dx, dy, dw, dh);

        // Melting Dali clock-crescent draped lazily over a floating dark stone arch
        const ax = cx + dw * 0.95, ay = hor - dh * 0.36 + Math.cos(t * 0.7) * 10;
        g.fillStyle = '#1e1b26'; g.fillRect(ax - 50, ay, 100, 14);
        g.save(); g.translate(ax, ay + 6);
        g.fillStyle = '#f2d085';
        g.beginPath(); g.moveTo(-26, -4); g.quadraticCurveTo(0, -18, 28, -2);
        g.quadraticCurveTo(36, 38 + Math.sin(t) * 6, 14, 58 + Math.sin(t) * 8);
        g.quadraticCurveTo(-8, 66, -18, 28); g.closePath(); g.fill();
        g.strokeStyle = '#3a2b18'; g.lineWidth = 2; g.stroke();
        g.beginPath(); g.moveTo(4, 18); g.lineTo(14, 12); g.moveTo(4, 18); g.lineTo(6, 36); g.stroke();
        g.restore();

        // Reverse-gravity floating liquid glass spheres rising upward from the sea
        drops.forEach((d) => {
          const yy = invert ? ((d.y + t * d.v) % 1) : (1 - ((d.y + t * d.v) % 1));
          const px = d.x * w, py = yy * h;
          g.fillStyle = 'rgba(220,242,255,0.22)'; g.beginPath(); g.arc(px, py, d.s, 0, U.TAU); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(px - d.s * 0.3, py - d.s * 0.3, d.s * 0.25, 0, U.TAU); g.fill();
        });
      });
    } else {
      // S088 Collage — tactile draggable mixed-media paper/foil/blueprint/magazine cutouts!
      const kinds = ['halftone', 'crimson', 'blueprint', 'goldleaf', 'foil', 'stamp', 'acetate', 'eye', 'stripe'];
      let seed = 88, pieces = [], dragIdx = -1, dragOx = 0, dragOy = 0;

      function buildPieces() {
        const r = U.seeded(seed);
        const w = ctx.w || 1200, h = ctx.h || 720;
        const { cx, cy } = VT.focus(w, h);
        pieces = kinds.map((k, i) => ({
          kind: k,
          x: cx + (r() - 0.5) * Math.min(w * 0.44, 420),
          y: cy + (r() - 0.5) * Math.min(h * 0.44, 280),
          w: 96 + r() * 90,
          h: 82 + r() * 88,
          rot: (r() - 0.5) * 0.72,
          lift: 0,
        }));
      }
      buildPieces();
      VT.pills(ctx, ['随机重组拼贴', '自由拖拽素材'], 0, (i) => {
        if (i === 0) {
          seed += 13; buildPieces();
          if (A.ok) A.click({ freq: 1800, q: 1.2, dur: 0.06, gain: 0.22, noise: 'pink' });
        }
      });
      VT.pad(A, [50, 57, 62, 67], { gain: 0.03, freq: 650 });

      ctx.on('down', (p) => {
        for (let i = pieces.length - 1; i >= 0; i--) {
          const it = pieces[i];
          if (Math.hypot(p.x - it.x, p.y - it.y) < Math.max(it.w, it.h) * 0.58) {
            // Bring to top
            pieces.push(pieces.splice(i, 1)[0]);
            dragIdx = pieces.length - 1;
            dragOx = p.x - it.x; dragOy = p.y - it.y;
            if (A.ok) A.click({ freq: 2400, q: 2, dur: 0.03, gain: 0.18, noise: 'white' });
            return;
          }
        }
      });
      ctx.on('move', (p) => {
        if (dragIdx >= 0 && p.down) {
          pieces[dragIdx].x = p.x - dragOx;
          pieces[dragIdx].y = p.y - dragOy;
        }
      });
      ctx.on('up', () => {
        if (dragIdx >= 0 && A.ok) A.click({ freq: 1300, q: 1.5, dur: 0.04, gain: 0.14, noise: 'pink' });
        dragIdx = -1;
      });

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        g.fillStyle = '#141318'; g.fillRect(0, 0, w, h);
        // Subtle warm studio mat board background
        g.strokeStyle = 'rgba(255,245,225,0.06)'; g.lineWidth = 1;
        for (let x = 0; x < w; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
        for (let y = 0; y < h; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

        pieces.forEach((it, idx) => {
          const hover = idx === dragIdx || Math.hypot(ctx.pointer.x - it.x, ctx.pointer.y - it.y) < Math.max(it.w, it.h) * 0.52;
          it.lift += ((hover ? 1 : 0) - it.lift) * Math.min(1, dt * 12);
          g.save();
          g.translate(it.x, it.y - it.lift * 6);
          g.rotate(it.rot + Math.sin(t * 0.6 + idx) * 0.015);
          const sc = 1 + it.lift * 0.045;
          g.scale(sc, sc);
          g.shadowColor = 'rgba(0,0,0,0.58)'; g.shadowBlur = 14 + it.lift * 16; g.shadowOffsetY = 8 + it.lift * 8;

          const hw = it.w / 2, hh = it.h / 2;
          if (it.kind === 'halftone') {
            g.fillStyle = '#e8dfc9'; g.beginPath(); g.arc(0, 0, hw * 0.9, 0, U.TAU); g.fill();
            g.shadowColor = 'transparent';
            g.fillStyle = '#1b1a1f';
            for (let y = -hh; y <= hh; y += 11) for (let x = -hw; x <= hw; x += 11) {
              if (x * x + y * y < (hw * 0.82) ** 2) { g.beginPath(); g.arc(x, y, 2.2 + (x + hw) / it.w * 2, 0, U.TAU); g.fill(); }
            }
          } else if (it.kind === 'crimson') {
            g.fillStyle = '#d9324a'; g.fillRect(-hw, -hh * 0.65, it.w, it.h * 0.65);
            g.shadowColor = 'transparent'; g.fillStyle = '#fff0ea'; g.font = '900 24px serif'; g.fillText('FLUX', -hw + 14, 8);
          } else if (it.kind === 'blueprint') {
            g.fillStyle = '#144478'; g.fillRect(-hw, -hh, it.w, it.h);
            g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(185,235,255,0.75)'; g.lineWidth = 1;
            for (let x = -hw; x <= hw; x += 16) { g.beginPath(); g.moveTo(x, -hh); g.lineTo(x, hh); g.stroke(); }
            g.beginPath(); g.arc(0, 0, hh * 0.58, 0, U.TAU); g.stroke();
          } else if (it.kind === 'goldleaf') {
            g.fillStyle = '#e5b856';
            g.beginPath(); g.moveTo(0, -hh); g.quadraticCurveTo(hw, -hh * 0.2, 0, hh); g.quadraticCurveTo(-hw, -hh * 0.2, 0, -hh); g.fill();
            g.shadowColor = 'transparent'; g.strokeStyle = '#7c5316'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -hh + 8); g.lineTo(0, hh - 8); g.stroke();
          } else if (it.kind === 'foil') {
            const fg = g.createLinearGradient(-hw, -hh, hw, hh);
            fg.addColorStop(0, '#c8d2de'); fg.addColorStop(0.5, '#ffffff'); fg.addColorStop(1, '#586270');
            g.fillStyle = fg; g.beginPath(); g.moveTo(0, -hh); g.lineTo(hw, hh); g.lineTo(-hw, hh * 0.6); g.closePath(); g.fill();
          } else if (it.kind === 'stamp') {
            g.fillStyle = '#f2ead7'; g.fillRect(-hw * 0.78, -hh * 0.85, it.w * 0.78, it.h * 0.85);
            g.shadowColor = 'transparent'; g.fillStyle = '#2d6b66'; g.fillRect(-hw * 0.62, -hh * 0.68, it.w * 0.62, it.h * 0.68);
            g.fillStyle = '#ffe59c'; g.beginPath(); g.arc(0, 0, 18, 0, U.TAU); g.fill();
          } else if (it.kind === 'acetate') {
            g.fillStyle = 'rgba(72,225,245,0.44)'; g.fillRect(-hw, -hh * 0.7, it.w, it.h * 0.7);
            g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.strokeRect(-hw, -hh * 0.7, it.w, it.h * 0.7);
          } else if (it.kind === 'eye') {
            g.fillStyle = '#efe8db'; g.fillRect(-hw, -hh * 0.42, it.w, it.h * 0.42);
            g.shadowColor = 'transparent';
            g.fillStyle = '#18181f'; g.beginPath(); g.ellipse(0, 0, hw * 0.62, hh * 0.24, 0, 0, U.TAU); g.fill();
            g.fillStyle = '#f5efe6'; g.beginPath(); g.arc(0, 0, hh * 0.18, 0, U.TAU); g.fill();
            g.fillStyle = '#111'; g.beginPath(); g.arc(4, 0, hh * 0.09, 0, U.TAU); g.fill();
          } else {
            g.fillStyle = '#f0ebe0'; g.fillRect(-hw, -hh * 0.55, it.w, it.h * 0.55);
            g.shadowColor = 'transparent'; g.fillStyle = '#191922';
            for (let x = -hw; x < hw; x += 14) g.fillRect(x, -hh * 0.55, 7, it.h * 0.55);
          }
          g.restore();
        });
      });
    }
  });

  /* ================================================================== */
  /* 11. vt_anim_12 — S089–S097 The 9 Classic Animation Principles       */
  /* ================================================================== */
  scene('vt_anim_12', (ctx) => {
    const pr = ctx.params.principle || 'squash';
    const C = ctx.canvas2d(), A = ctx.audio;
    let triggerT = 0, timingMode = 0; // for S095 timing presets
    let lastSoundCycle = -1;

    if (pr === 'timing') {
      const p = VT.pills(ctx, ['轻盈羽毛', '沉重铁球', '闪电瞬击'], 0, (i) => { timingMode = i; triggerT = ctx.t; playAction(i); });
      ctx.every(3600, () => { timingMode = (timingMode + 1) % 3; p.set(timingMode); triggerT = ctx.t; playAction(timingMode); });
    } else {
      VT.badge(ctx, '左：关闭原则（机械生硬）   │   右：开启原则（鲜活生动）');
    }

    function playAction(tm = timingMode) {
      if (!A.ok) return;
      if (pr === 'squash') A.tone(180, { glide: 440, glideTime: 0.16, dur: 0.22, gain: 0.16 });
      else if (pr === 'ease') A.tone(330, { glide: 495, glideTime: 0.45, dur: 0.5, gain: 0.1 });
      else if (pr === 'arcs') A.chord([64, 67, 71, 76], { midi: true, strum: 0.035, dur: 0.4, gain: 0.1 });
      else if (pr === 'anticipation') { A.tone(180, { glide: 120, dur: 0.28, gain: 0.1 }); A.tone(240, { when: 0.32, glide: 760, glideTime: 0.22, dur: 0.3, gain: 0.18 }); }
      else if (pr === 'follow') A.click({ freq: 1400, q: 1.2, dur: 0.14, gain: 0.16, noise: 'pink' });
      else if (pr === 'overlap') A.chord([60, 65, 69], { midi: true, strum: 0.06, dur: 0.35, gain: 0.1 });
      else if (pr === 'timing') {
        if (tm === 0) A.tone(660, { glide: 520, dur: 0.8, gain: 0.09 });
        else if (tm === 1) A.thump({ freq: 110, to: 36, dur: 0.45, gain: 0.35 });
        else { A.click({ freq: 4200, dur: 0.03, gain: 0.3 }); A.tone(880, { glide: 220, glideTime: 0.1, dur: 0.14, gain: 0.18 }); }
      } else if (pr === 'exaggeration') A.tone(220, { glide: 980, glideTime: 0.25, dur: 0.32, gain: 0.18 });
      else A.tone(520, { glide: 680, dur: 0.18, gain: 0.12 });
    }

    ctx.on('down', () => { triggerT = ctx.t; playAction(); });
    VT.pad(A, [48, 55, 60], { gain: 0.025, freq: 520 });

    // Articulated tail history for follow-through
    const tailPts = Array.from({ length: 11 }, () => ({ x: 0, y: 0 }));

    function drawOrb(g, x, y, r, sx, sy, col, face) {
      g.save();
      g.translate(x, y);
      g.scale(sx, sy);
      VT.glow(g, 0, 0, r * 2.2, col.replace('1)', '0.42)'));
      const gr = g.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, 'rgba(20,16,32,0.95)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, U.TAU); g.fill();
      if (face) {
        g.fillStyle = '#12121a';
        const er = face === 'wide' ? r * 0.22 : r * 0.12;
        g.beginPath(); g.arc(-r * 0.28, -r * 0.08, er, 0, U.TAU); g.arc(r * 0.28, -r * 0.08, er, 0, U.TAU); g.fill();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(-r * 0.24, -r * 0.12, er * 0.38, 0, U.TAU); g.arc(r * 0.32, -r * 0.12, er * 0.38, 0, U.TAU); g.fill();
      }
      g.restore();
    }

    ctx.onFrame((t, dt) => {
      const g = C.g, w = C.w, h = C.h;
      const elapsed = t - triggerT;
      const gY = h * 0.62;
      const lx = w > 880 ? w * 0.34 : w * 0.28;
      const rx = w > 880 ? w * 0.72 : w * 0.72;
      const midX = (lx + rx) * 0.5;

      // Dark animation studio stage
      g.fillStyle = '#07080f'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
      for (let x = 0; x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(w * 0.08, gY); g.lineTo(w * 0.92, gY); g.stroke();

      if (pr !== 'timing') {
        g.save(); g.setLineDash([4, 6]); g.strokeStyle = 'rgba(255,255,255,0.14)';
        g.beginPath(); g.moveTo(midX, 110); g.lineTo(midX, gY + 36); g.stroke();
        g.restore();
        g.font = '500 13px "PingFang SC",sans-serif'; g.textAlign = 'center';
        g.fillStyle = 'rgba(255,155,135,0.75)'; g.fillText('关闭原则 · 生硬', lx, gY + 34);
        g.fillStyle = 'rgba(130,245,215,0.88)'; g.fillText('开启原则 · 有生命感', rx, gY + 34);
      }

      const cycDur = pr === 'anticipation' || pr === 'follow' ? 2.2 : 1.5;
      const cyc = Math.floor(elapsed / cycDur);
      const u = (elapsed % cycDur) / cycDur;
      if (cyc !== lastSoundCycle && cyc > 0 && pr !== 'timing') {
        lastSoundCycle = cyc;
        if (A.ok) {
          if (pr === 'squash') A.tone(170, { glide: 380, glideTime: 0.14, dur: 0.16, gain: 0.08 });
          else if (pr === 'anticipation') A.tone(240, { when: 0.55, glide: 680, glideTime: 0.2, dur: 0.22, gain: 0.09 });
        }
      }

      const R = Math.min(w, h) * 0.048;
      const jumpH = Math.min(h * 0.32, 220);

      if (pr === 'squash') {
        // S089 Squash & Stretch
        const b = Math.abs(Math.sin(u * Math.PI));
        // Left: rigid steel circle
        const ly = gY - R - b * jumpH;
        drawOrb(g, lx, ly, R, 1, 1, 'rgba(255,120,105,1)', true);
        // Right: volume-preserving stretch in midair + juicy floor squash!
        let sx = 1, sy = 1, ry = gY - R - Math.pow(b, 0.85) * jumpH;
        if (u < 0.14 || u > 0.86) {
          const sq = 1 - Math.min(u, 1 - u) / 0.14;
          sx = 1 + sq * 0.44; sy = 1 / sx; // exact area preservation!
          ry = gY - R * sy;
        } else {
          const vel = Math.abs(Math.cos(u * Math.PI));
          sy = 1 + vel * 0.36; sx = 1 / sy;
        }
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse(rx, gY + 3, R * sx * (1.2 - b * 0.45), 6, 0, 0, U.TAU); g.fill();
        drawOrb(g, rx, ry, R, sx, sy, 'rgba(95,245,210,1)', true);
      } else if (pr === 'ease') {
        // S090 Ease In / Ease Out with live onion-skin spacing dots!
        const span = Math.min(w * 0.28, 240);
        const dir = cyc % 2 === 0 ? 1 : -1;
        const pLin = dir > 0 ? u : 1 - u;
        const pEase = dir > 0 ? U.easeInOut(u) : 1 - U.easeInOut(u);
        const y1 = h * 0.34, y2 = h * 0.52;
        const x0 = midX - span, x1 = midX + span;
        // Draw onion-skin dots showing spacing density!
        for (let i = 0; i <= 14; i++) {
          const f = i / 14;
          g.fillStyle = 'rgba(255,135,115,0.45)'; g.beginPath(); g.arc(U.lerp(x0, x1, f), y1, 4, 0, U.TAU); g.fill();
          g.fillStyle = 'rgba(110,245,220,0.55)'; g.beginPath(); g.arc(U.lerp(x0, x1, U.easeInOut(f)), y2, 4, 0, U.TAU); g.fill();
        }
        g.fillStyle = 'rgba(255,155,135,0.85)'; g.font = '500 12px "PingFang SC",sans-serif'; g.textAlign = 'left';
        g.fillText('匀速线性（等距生硬急停）', x0, y1 - 24);
        g.fillStyle = 'rgba(120,245,220,0.9)';
        g.fillText('缓入缓出（两头密、中间宽，如丝顺滑）', x0, y2 - 24);
        drawOrb(g, U.lerp(x0, x1, pLin), y1, R * 0.72, 1, 1, 'rgba(255,120,105,1)', false);
        drawOrb(g, U.lerp(x0, x1, pEase), y2, R * 0.72, 1, 1, 'rgba(95,245,215,1)', false);
      } else if (pr === 'arcs') {
        // S091 Arcs — rigid zigzag straight path vs graceful sweeping parabolic arc!
        const span = Math.min(w * 0.16, 130);
        // Left: jagged triangle path
        g.strokeStyle = 'rgba(255,130,110,0.35)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(lx - span, gY - R); g.lineTo(lx, gY - R - jumpH); g.lineTo(lx + span, gY - R); g.stroke();
        const linX = U.lerp(lx - span, lx + span, u);
        const linY = gY - R - (1 - Math.abs(u * 2 - 1)) * jumpH;
        drawOrb(g, linX, linY, R * 0.85, 1, 1, 'rgba(255,120,105,1)', false);
        // Right: smooth parabolic arc with luminous ribbon trail
        g.strokeStyle = 'rgba(100,245,220,0.45)'; g.lineWidth = 3;
        g.beginPath();
        for (let i = 0; i <= 32; i++) {
          const f = i / 32;
          const ax = U.lerp(rx - span, rx + span, f), ay = gY - R - Math.sin(f * Math.PI) * jumpH;
          if (i === 0) g.moveTo(ax, ay); else g.lineTo(ax, ay);
        }
        g.stroke();
        const eu = U.easeInOut(u);
        const arcX = U.lerp(rx - span, rx + span, eu);
        const arcY = gY - R - Math.sin(eu * Math.PI) * jumpH;
        drawOrb(g, arcX, arcY, R * 0.85, 1, 1, 'rgba(95,245,215,1)', true);
      } else if (pr === 'anticipation') {
        // S092 Anticipation — sudden abrupt jump vs coiled crouch-back + charge ring + explosive launch!
        // Left: pops straight up abruptly at u = 0.35
        const lu = U.clamp((u - 0.35) / 0.55, 0, 1);
        const ly = gY - R - Math.sin(lu * Math.PI) * jumpH * (lu > 0 && lu < 1 ? 1 : 0);
        drawOrb(g, lx, ly, R, 1, 1, 'rgba(255,120,105,1)', true);

        // Right: 0..0.35 coiled anticipation crouch + tremble + energy ring -> 0.35..0.90 explosive launch!
        let sx = 1, sy = 1, ry = gY - R, shake = 0;
        if (u < 0.35) {
          const c = U.easeOut(u / 0.35);
          sx = 1 + c * 0.42; sy = 1 - c * 0.34;
          ry = gY - R * sy;
          shake = Math.sin(t * 75) * c * 3.5;
          g.strokeStyle = `rgba(255,220,120,${c * 0.7})`; g.lineWidth = 2;
          g.beginPath(); g.arc(rx, ry, R * (2.2 - c * 1.1), 0, U.TAU); g.stroke();
        } else if (u < 0.88) {
          const j = (u - 0.35) / 0.53;
          ry = gY - R - Math.sin(j * Math.PI) * jumpH * 1.18;
          sy = 1 + Math.abs(Math.cos(j * Math.PI)) * 0.38; sx = 1 / sy;
        }
        drawOrb(g, rx + shake, ry, R, sx, sy, 'rgba(255,210,105,1)', true);
      } else if (pr === 'follow') {
        // S093 Follow-through — stiff frozen tail vs flowing multi-segment luminous silk ribbon whipping past stop!
        const moveU = U.clamp(u / 0.38, 0, 1);
        const dir = cyc % 2 === 0 ? 1 : -1;
        const pos = dir > 0 ? U.easeOut(moveU) : 1 - U.easeOut(moveU);
        const span = Math.min(w * 0.14, 120);
        const y0 = h * 0.44;
        // Left: head + rigid stick tail freezing dead instantly
        const lhx = U.lerp(lx - span, lx + span, pos);
        g.strokeStyle = 'rgba(255,125,110,0.8)'; g.lineWidth = 8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(lhx, y0); g.lineTo(lhx, y0 + 96); g.stroke();
        drawOrb(g, lhx, y0, R * 0.8, 1, 1, 'rgba(255,120,105,1)', false);

        // Right: head stops cleanly, articulated 11-node silk tail whips forward past stop & settles!
        const rhx = U.lerp(rx - span, rx + span, pos);
        if (tailPts[0].x === 0) tailPts.forEach((p, i) => { p.x = rhx; p.y = y0 + i * 10; });
        tailPts[0].x = rhx; tailPts[0].y = y0;
        for (let i = 1; i < tailPts.length; i++) {
          const prev = tailPts[i - 1], cur = tailPts[i];
          const lag = Math.min(1, dt * (11 - i * 0.65));
          cur.x += (prev.x - cur.x) * lag;
          cur.y += (prev.y + 10 - cur.y) * Math.min(1, dt * 14);
        }
        for (let i = 0; i < tailPts.length - 1; i++) {
          const f = 1 - i / tailPts.length;
          g.strokeStyle = `hsla(${175 + i * 12},95%,68%,${0.9 * f})`;
          g.lineWidth = 11 * f + 2; g.lineCap = 'round';
          g.beginPath(); g.moveTo(tailPts[i].x, tailPts[i].y); g.lineTo(tailPts[i + 1].x, tailPts[i + 1].y); g.stroke();
        }
        drawOrb(g, rhx, y0, R * 0.8, 1, 1, 'rgba(95,245,220,1)', true);
      } else if (pr === 'overlap') {
        // S094 Overlapping Action — body, head, twin floating ears, cape synchronized vs cascaded phase delays!
        const drawChar = (cxp, offsetPhase, col) => {
          const hB = (ph) => Math.abs(Math.sin((u - ph + 1) * Math.PI)) * jumpH * 0.72;
          const bodyY = gY - R - hB(0);
          const headY = bodyY - R * 1.38 - (hB(offsetPhase * 0.08) - hB(0)) * 0.45;
          const earLag = (hB(offsetPhase * 0.17) - hB(0)) * 0.75;
          const capeLag = (hB(offsetPhase * 0.26) - hB(0)) * 0.9;
          // Cape
          g.fillStyle = col.replace('1)', '0.35)');
          g.beginPath(); g.moveTo(cxp - R * 0.7, bodyY - R * 0.3); g.lineTo(cxp + R * 0.7, bodyY - R * 0.3);
          g.lineTo(cxp + R * 1.25, bodyY + R * 0.95 - capeLag); g.lineTo(cxp - R * 1.25, bodyY + R * 0.95 - capeLag); g.closePath(); g.fill();
          // Torso & head
          drawOrb(g, cxp, bodyY, R * 0.92, 1, 1, col, false);
          drawOrb(g, cxp, headY, R * 0.65, 1, 1, col, true);
          // Twin floating ears
          g.fillStyle = col;
          for (let s of [-1, 1]) {
            g.beginPath(); g.ellipse(cxp + s * R * 0.56, headY - R * 0.72 - earLag * 0.6, R * 0.2, R * 0.48, s * (0.28 + earLag * 0.008), 0, U.TAU); g.fill();
          }
        };
        drawChar(lx, 0, 'rgba(255,125,110,1)');
        drawChar(rx, 1, 'rgba(110,245,215,1)');
      } else if (pr === 'timing') {
        // S095 Timing & Spacing — 3 distinct physical weights across the SAME vertical drop!
        const cxp = VT.focus(w, h).cx;
        const topY = h * 0.22, dist = gY - R - topY;
        const dur = timingMode === 0 ? 2.4 : timingMode === 1 ? 1.05 : 0.75;
        const tu = U.clamp((elapsed % (dur + 0.7)) / dur, 0, 1);
        let y, sx = 1, sy = 1, col, label;
        const sampleY = (f) => {
          if (timingMode === 0) return topY + f * dist + Math.sin(f * Math.PI * 3) * 14; // drifting feather
          if (timingMode === 1) return topY + Math.pow(f, 3.2) * dist; // heavy accelerating iron ball
          return f < 0.25 ? topY : f < 0.36 ? topY + ((f - 0.25) / 0.11) * dist : gY - R; // anime lightning snap + hit-stop!
        };
        // Draw onion-skin spacing trail so timing & spacing are directly visible!
        for (let i = 0; i <= 14; i++) {
          const f = i / 14;
          const ox = timingMode === 0 ? Math.sin(f * Math.PI * 3) * 58 : 0;
          g.fillStyle = 'rgba(255,255,255,0.22)';
          g.beginPath(); g.arc(cxp + ox, sampleY(f), 5, 0, U.TAU); g.fill();
        }
        y = sampleY(tu);
        const x = cxp + (timingMode === 0 ? Math.sin(tu * Math.PI * 3) * 58 : 0);
        if (timingMode === 0) { col = 'rgba(130,235,255,1)'; label = '轻盈羽毛 · 帧距均匀且缓慢飘落'; }
        else if (timingMode === 1) {
          col = 'rgba(255,180,95,1)'; label = '沉重铁球 · 顶部密集、落地急剧拉大间距';
          if (tu > 0.94) { sx = 1.25; sy = 0.8; }
        } else {
          col = 'rgba(255,105,190,1)'; label = '闪电瞬击 · 蓄势停顿 + 极少中间帧 + 顿帧冲击';
          if (tu > 0.25 && tu < 0.38) { sx = 0.55; sy = 1.85; }
          if (tu >= 0.36 && tu < 0.52) {
            g.strokeStyle = 'rgba(255,140,210,0.85)'; g.lineWidth = 3;
            g.beginPath(); g.arc(cxp, gY - R, (tu - 0.36) * 480, 0, U.TAU); g.stroke();
          }
        }
        drawOrb(g, x, y, R * 1.05, sx, sy, col, true);
        g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '500 14px "PingFang SC",sans-serif'; g.textAlign = 'center';
        g.fillText(label, cxp, gY + 42);
      } else if (pr === 'exaggeration') {
        // S096 Exaggeration — polite 12% hop vs cartoonish 2.2x stretch + apex hang-time + starburst!
        const b = Math.sin(u * Math.PI);
        drawOrb(g, lx, gY - R - b * 36, R, 1, 1, 'rgba(255,135,120,1)', true);
        // Right: giant dramatic cartoon leap with apex float & mega squash!
        const hang = Math.pow(b, 0.55);
        let sx = 1, sy = 1, ry = gY - R - hang * jumpH * 1.28;
        if (u < 0.14 || u > 0.86) {
          const sq = 1 - Math.min(u, 1 - u) / 0.14;
          sx = 1 + sq * 0.85; sy = 1 / sx; ry = gY - R * sy;
        } else if (u < 0.32 || u > 0.68) {
          sy = 1.85; sx = 0.58;
        }
        drawOrb(g, rx, ry, R, sx, sy, 'rgba(255,212,92,1)', 'wide');
        if (u > 0.38 && u < 0.62) {
          // Floating surprise cartoon stars around apex
          for (let i = 0; i < 4; i++) {
            const a = t * 4 + i * Math.PI / 2;
            VT.glow(g, rx + Math.cos(a) * R * 1.9, ry + Math.sin(a) * R * 1.4, 14, 'rgba(255,240,140,0.9)');
          }
        }
      } else {
        // S097 Secondary Action — identical main bounce + charming subtle floating hat & cheerful blush wiggle
        const b = Math.abs(Math.sin(u * Math.PI));
        const by = gY - R - Math.pow(b, 0.85) * jumpH * 0.9;
        drawOrb(g, lx, by, R, 1, 1, 'rgba(255,130,115,1)', true);
        drawOrb(g, rx, by, R, 1, 1, 'rgba(110,242,215,1)', true);
        // Secondary Action 1: tiny golden hat lags slightly & pops gently off head at apex!
        const hatLag = Math.max(0, Math.sin((u - 0.08) * Math.PI)) * 28;
        const hatY = by - R * 1.05 - hatLag;
        g.save(); g.translate(rx, hatY); g.rotate(Math.sin(u * U.TAU) * 0.22);
        g.fillStyle = '#ffd56e'; g.beginPath(); g.roundRect(-R * 0.65, -4, R * 1.3, 8, 4); g.fill();
        g.beginPath(); g.roundRect(-R * 0.38, -R * 0.52, R * 0.76, R * 0.52, 6); g.fill();
        g.restore();
        // Secondary Action 2: subtle happy dust puffs on landing (never steals focus!)
        if (u < 0.25) {
          const p = u / 0.25;
          for (let s of [-1, 1]) {
            g.fillStyle = `rgba(255,235,175,${(1 - p) * 0.6})`;
            g.beginPath(); g.arc(rx + s * (R + p * 38), gY - 4 - p * 12, 5 * (1 - p * 0.5), 0, U.TAU); g.fill();
          }
        }
      }
    });
  });

  /* ================================================================== */
  /* 12. vt_loop_cinema — S098 Seamless Loop / S099 Cinemagraph          */
  /* ================================================================== */
  scene('vt_loop_cinema', (ctx) => {
    const mode = ctx.params.mode || 'loop';
    const C = ctx.canvas2d(), A = ctx.audio;

    if (mode === 'loop') {
      let broken = false, lastBeat = -1;
      VT.pills(ctx, ['无缝循环 ✓ (4.0s)', '对比：普通跳接剪辑'], 0, (i) => { broken = i === 1; });
      const notes = [60, 64, 67, 72, 74, 72, 67, 64];
      const rv = A.ok ? A.reverb(2.5, 2.2, 0.45) : null;

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const { cx, cy } = VT.focus(w, h);
        const rawP = (t % 4.0) / 4.0;
        // When broken=true, cut short at 0.84 so it visibly snaps/jumps at the seam!
        const p = broken ? rawP * 0.84 : rawP;
        const beat = Math.floor(rawP * 8);
        if (beat !== lastBeat) {
          lastBeat = beat;
          if (A.ok) {
            if (broken && beat === 0) A.click({ freq: 900, dur: 0.04, gain: 0.14 }); // jarring seam hiccup
            A.tone(A.mtof(notes[beat % notes.length]), { type: 'sine', dur: 0.28, release: 0.3, gain: 0.08, dest: rv || A.out });
          }
        }

        g.fillStyle = '#06070d'; g.fillRect(0, 0, w, h);
        const R = Math.min(w, h) * 0.28;

        // Expanding seamlessly wrapped concentric golden-teal ripples
        for (let i = 0; i < 6; i++) {
          const u = (i / 6 + p) % 1;
          g.strokeStyle = `hsla(${188 + u * 40},88%,64%,${Math.sin(u * Math.PI) * 0.28})`;
          g.lineWidth = 1.5;
          g.beginPath(); g.arc(cx, cy, u * R * 1.75, 0, U.TAU); g.stroke();
        }

        // Precision interlocking counter-rotating kinetic gears (integer multiples of TAU = 100% seamless!)
        const drawGear = (gx, gy, gr, teeth, ang, col) => {
          g.save(); g.translate(gx, gy); g.rotate(ang);
          g.strokeStyle = col; g.lineWidth = 2;
          g.beginPath(); g.arc(0, 0, gr, 0, U.TAU); g.stroke();
          for (let i = 0; i < teeth; i++) {
            const a = (i / teeth) * U.TAU;
            g.beginPath(); g.moveTo(Math.cos(a) * (gr - 6), Math.sin(a) * (gr - 6));
            g.lineTo(Math.cos(a) * (gr + 9), Math.sin(a) * (gr + 9)); g.stroke();
          }
          g.restore();
        };
        drawGear(cx - R * 0.56, cy, R * 0.54, 16, p * U.TAU, 'rgba(255,212,125,0.45)');
        drawGear(cx + R * 0.56, cy, R * 0.54, 16, -p * U.TAU + Math.PI / 16, 'rgba(100,235,255,0.45)');

        // Infinite continuous Lissajous figure-8 marble track + 12 pearls passing seamlessly
        g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 3;
        g.beginPath();
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * U.TAU;
          const x = cx + Math.sin(a) * R * 1.12, y = cy + Math.sin(a * 2) * R * 0.52;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath(); g.stroke();

        for (let i = 0; i < 12; i++) {
          const a = (i / 12 + p) * U.TAU;
          const x = cx + Math.sin(a) * R * 1.12, y = cy + Math.sin(a * 2) * R * 0.52;
          const col = i % 2 ? 'rgba(255,222,128,0.95)' : 'rgba(95,245,255,0.95)';
          VT.glow(g, x, y, 22, col);
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 5.5, 0, U.TAU); g.fill();
        }

        // Tiny seam indicator clock at top-right of sculpture
        const ckx = cx, cky = cy - R * 0.92;
        g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2;
        g.beginPath(); g.arc(ckx, cky, 14, 0, U.TAU); g.stroke();
        g.strokeStyle = broken ? '#ff8570' : '#8ef7d4'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(ckx, cky, 14, -Math.PI / 2, -Math.PI / 2 + rawP * U.TAU); g.stroke();
      });
    } else {
      // S099 Cinemagraph — 92% frozen moody midnight cafe photo; ONLY coffee steam & 1 window raindrop lane move!
      let showMask = false, gust = 0;
      VT.pills(ctx, ['沉浸静帧微动', '高亮微动区域'], 0, (i) => { showMask = i === 1; });
      VT.bed(A, 'pink', 0.028, 'lowpass', 900, 0.7); // cozy hushed cafe rain
      VT.pad(A, [48, 55, 59, 64], { gain: 0.025, freq: 500 });
      ctx.on('down', () => { gust = 1.0; if (A.ok) A.click({ freq: 1100, dur: 0.12, gain: 0.06, noise: 'pink' }); });

      // Pre-generate completely frozen city bokeh & static window raindrops
      const bokeh = Array.from({ length: 28 }, (_, i) => {
        const r = U.seeded(i * 37 + 99);
        return { x: r(), y: r() * 0.65, rad: 14 + r() * 34, c: i % 3 === 0 ? 'rgba(255,170,85,0.22)' : i % 3 === 1 ? 'rgba(90,195,255,0.18)' : 'rgba(255,95,145,0.16)' };
      });
      const stillDrops = Array.from({ length: 55 }, (_, i) => {
        const r = U.seeded(i * 13 + 7);
        return { x: r(), y: r() * 0.68, rad: 1.5 + r() * 2.8 };
      });
      const liveDrops = Array.from({ length: 5 }, (_, i) => ({ x: 0.68 + i * 0.045, off: i * 0.21, spd: 0.11 + (i % 3) * 0.03 }));

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        gust *= Math.pow(0.2, dt);
        const sillY = h * 0.68;

        // 1. FROZEN moody night cafe window photograph
        const bg = g.createLinearGradient(0, 0, 0, sillY);
        bg.addColorStop(0, '#0a0d17'); bg.addColorStop(1, '#181420');
        g.fillStyle = bg; g.fillRect(0, 0, w, sillY);
        bokeh.forEach((b) => {
          g.fillStyle = b.c; g.beginPath(); g.arc(b.x * w, b.y * sillY, b.rad, 0, U.TAU); g.fill();
        });
        // Frozen raindrops clinging to glass
        stillDrops.forEach((d) => {
          g.fillStyle = 'rgba(210,232,255,0.26)';
          g.beginPath(); g.arc(d.x * w, d.y * sillY, d.rad, 0, U.TAU); g.fill();
        });
        // Window vertical mullion bar (frozen)
        g.fillStyle = '#0e0c10'; g.fillRect(w * 0.34, 0, 14, sillY); g.fillRect(w * 0.86, 0, 14, sillY);

        // Frozen warm walnut table sill & lamp glow
        const sill = g.createLinearGradient(0, sillY, 0, h);
        sill.addColorStop(0, '#2a1d15'); sill.addColorStop(1, '#0d0908');
        g.fillStyle = sill; g.fillRect(0, sillY, w, h - sillY);
        const lamp = g.createRadialGradient(w * 0.56, sillY - 20, 10, w * 0.56, sillY + 10, 320);
        lamp.addColorStop(0, 'rgba(255,192,115,0.24)'); lamp.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = lamp; g.fillRect(0, 0, w, h);

        // Frozen ceramic coffee cup positioned cleanly right-of-center (away from bottom-left card!)
        const cupX = w > 880 ? w * 0.58 : w * 0.52, cupY = sillY + 14;
        g.fillStyle = 'rgba(0,0,0,0.48)'; g.beginPath(); g.ellipse(cupX + 8, cupY + 46, 62, 14, 0, 0, U.TAU); g.fill();
        // Saucer & mug body
        g.fillStyle = '#d6cab8'; g.beginPath(); g.ellipse(cupX, cupY + 40, 66, 15, 0, 0, U.TAU); g.fill();
        const cg = g.createLinearGradient(cupX - 44, cupY, cupX + 44, cupY);
        cg.addColorStop(0, '#44372f'); cg.addColorStop(0.32, '#d8cbba'); cg.addColorStop(0.85, '#8a7868'); cg.addColorStop(1, '#3a2f28');
        g.fillStyle = cg; g.beginPath(); g.roundRect(cupX - 42, cupY - 40, 84, 78, [8, 8, 28, 28]); g.fill();
        // Mug handle
        g.strokeStyle = '#b4a390'; g.lineWidth = 7;
        g.beginPath(); g.arc(cupX + 44, cupY - 2, 18, -Math.PI * 0.45, Math.PI * 0.45); g.stroke();
        // Dark coffee surface inside rim
        g.fillStyle = '#24140b'; g.beginPath(); g.ellipse(cupX, cupY - 38, 38, 10, 0, 0, U.TAU); g.fill();

        // 2. LIVING MICRO-LOOP ZONE A: Lazy translucent warm steam curling upward seamlessly!
        for (let s = 0; s < 5; s++) {
          const ph = ((t * 0.24 + s * 0.2) % 1);
          const alpha = Math.sin(ph * Math.PI) * 0.24;
          const sy = cupY - 48 - ph * 165;
          const sx = cupX + Math.sin(ph * 5.2 + s * 1.4 + t * 0.6) * (14 + ph * 20) + gust * 32 * ph;
          VT.glow(g, sx, sy, 22 + ph * 34, `rgba(255,240,220,${alpha})`);
        }
        // Subtle coffee surface ripple shimmer
        g.strokeStyle = `rgba(255,212,155,${0.18 + 0.1 * Math.sin(t * 2.2)})`; g.lineWidth = 1;
        g.beginPath(); g.ellipse(cupX, cupY - 38, 14 + Math.sin(t * 1.4) * 6, 3.5, 0, 0, U.TAU); g.stroke();

        // 3. LIVING MICRO-LOOP ZONE B: Slow single raindrops sliding down one window section!
        liveDrops.forEach((d) => {
          const u = (t * d.spd + d.off) % 1;
          const dx = d.x * w + Math.sin(u * 14 + d.off * 9) * 3;
          const dy = u * (sillY - 12);
          g.strokeStyle = 'rgba(200,228,255,0.16)'; g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(dx, Math.max(0, dy - 38)); g.lineTo(dx, dy); g.stroke();
          g.fillStyle = 'rgba(225,244,255,0.75)';
          g.beginPath(); g.ellipse(dx, dy, 2.8, 4.5, 0, 0, U.TAU); g.fill();
        });

        // Optional highlight showing WHICH tiny regions are alive inside the still photo
        if (showMask) {
          g.save(); g.setLineDash([5, 5]); g.strokeStyle = 'rgba(130,248,220,0.85)'; g.lineWidth = 1.5;
          g.strokeRect(cupX - 58, cupY - 220, 116, 188);
          g.strokeRect(w * 0.65, 24, w * 0.20, sillY - 36);
          g.fillStyle = 'rgba(130,248,220,0.9)'; g.font = '500 12px "PingFang SC",sans-serif';
          g.fillText('局部循环微动区 ① 热气', cupX - 56, cupY - 228);
          g.fillText('局部循环微动区 ② 雨滴', w * 0.65, 18);
          g.restore();
        }
      });
    }
  });

  /* ================================================================== */
  /* 13. vt_neon_world — S104 Cyberpunk Aesthetic / S105 Neon Rain Night */
  /* ================================================================== */
  scene('vt_neon_world', (ctx) => {
    const mode = ctx.params.mode || 'cyberpunk';
    const A = ctx.audio;

    if (mode === 'cyberpunk') {
      const C = ctx.canvas2d();
      let beamMode = 0;
      const pad = VT.pad(A, [41, 48, 53, 56, 60], { gain: 0.055, freq: 620 }); // Moody Vangelis minor9
      VT.bed(A, 'brown', 0.03, 'lowpass', 380, 0.7);
      ctx.on('down', () => {
        beamMode = (beamMode + 1) % 3;
        if (A.ok) A.tone(220 + beamMode * 110, { type: 'sawtooth', filter: 'lowpass', freq: 900, dur: 0.35, gain: 0.09 });
      });

      const signs = ['新京', '电光', '99', '夜城', 'NEO', '幻界', '2099', '光核'];
      const bldgs = Array.from({ length: 18 }, (_, i) => {
        const r = U.seeded(i * 43 + 7);
        const side = i % 2 === 0 ? -1 : 1;
        const depth = Math.floor(i / 2) / 9; // 0 = far, 1 = near
        return {
          side, depth,
          w: 70 + depth * 110 + r() * 45,
          h: 0.42 + r() * 0.48,
          col: i % 3 === 0 ? '#00f0ff' : i % 3 === 1 ? '#ff2a9d' : '#ffb830',
          txt: signs[i % signs.length],
          flicker: r() * 10,
        };
      });
      const cars = Array.from({ length: 26 }, (_, i) => {
        const r = U.seeded(i * 19 + 5);
        return { y: 0.25 + r() * 0.55, z: 0.2 + r() * 0.8, dir: i % 2 ? 1 : -1, x: r(), spd: 0.14 + r() * 0.26, c: i % 2 ? 'rgba(255,70,130,0.9)' : 'rgba(70,235,255,0.9)' };
      });
      const rain = Array.from({ length: 110 }, (_, i) => ({ x: U.seeded(i * 11)(), y: U.seeded(i * 29)(), l: 14 + (i % 4) * 8 }));

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const panX = (ctx.pointer.moved ? ctx.pointer.nx - 0.5 : Math.sin(t * 0.25) * 0.22) * -80;
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#040510'); sky.addColorStop(0.55, '#130926'); sky.addColorStop(1, '#1e0b2e');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        // Sweeping volumetric searchlight beam in foggy sky
        const beamX = ctx.pointer.moved ? ctx.pointer.x : w * (0.5 + Math.sin(t * 0.5) * 0.3);
        const beamCol = beamMode === 0 ? 'rgba(0,240,255,0.12)' : beamMode === 1 ? 'rgba(255,40,165,0.14)' : 'rgba(255,195,70,0.13)';
        g.fillStyle = beamCol;
        g.beginPath(); g.moveTo(w * 0.52, h); g.lineTo(beamX - 140, 0); g.lineTo(beamX + 140, 0); g.closePath(); g.fill();

        // Towering megacity canyon skyscrapers sorted far to near
        bldgs.forEach((b) => {
          const xCenter = w * 0.52 + b.side * (w * (0.14 + b.depth * 0.34)) + panX * (0.25 + b.depth * 0.9);
          const bh = h * b.h, by = h - bh;
          g.fillStyle = `rgb(${8 + b.depth * 8},${10 + b.depth * 10},${22 + b.depth * 14})`;
          g.fillRect(xCenter - b.w / 2, by, b.w, bh);
          // Micro window grid
          g.fillStyle = 'rgba(130,220,255,0.14)';
          for (let wy = by + 16; wy < h - 30; wy += 16) {
            for (let wx = xCenter - b.w / 2 + 8; wx < xCenter + b.w / 2 - 12; wx += 14) {
              if (((wx * 7 + wy * 13) | 0) % 5 === 0) g.fillRect(wx, wy, 7, 5);
            }
          }
          // Vertical holographic neon signage
          const fl = Math.sin(t * 14 + b.flicker) > -0.88 ? 1 : 0.35;
          const sx = xCenter - b.side * (b.w * 0.5 + 14);
          const sy = by + 26;
          g.save(); g.globalAlpha = fl;
          VT.glow(g, sx, sy + 42, 46, b.col === '#00f0ff' ? 'rgba(0,240,255,0.38)' : b.col === '#ff2a9d' ? 'rgba(255,42,157,0.38)' : 'rgba(255,184,48,0.38)');
          g.strokeStyle = b.col; g.lineWidth = 1.6;
          g.strokeRect(sx - 14, sy, 28, 86);
          g.fillStyle = b.col; g.font = '700 16px "PingFang SC",sans-serif'; g.textAlign = 'center';
          for (let ci = 0; ci < b.txt.length; ci++) g.fillText(b.txt[ci], sx, sy + 24 + ci * 22);
          g.restore();
        });

        // Aerial spinner traffic light streams weaving through the canyon
        cars.forEach((c) => {
          c.x = (c.x + c.dir * c.spd * dt + 1) % 1;
          const cxp = c.x * w, cyp = c.y * h;
          const len = 36 + c.z * 70;
          const gr = g.createLinearGradient(cxp, cyp, cxp - c.dir * len, cyp);
          gr.addColorStop(0, c.c); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.strokeStyle = gr; g.lineWidth = 1.5 + c.z * 2;
          g.beginPath(); g.moveTo(cxp, cyp); g.lineTo(cxp - c.dir * len, cyp); g.stroke();
        });

        // Fine slanted neon rain streaks
        g.strokeStyle = 'rgba(150,235,255,0.22)'; g.lineWidth = 1;
        rain.forEach((r) => {
          const rx = ((r.x * w - t * 90) % w + w) % w;
          const ry = (r.y * h + t * 520) % h;
          g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 4, ry + r.l); g.stroke();
        });
      });
    } else {
      // S105 Neon Rain-Soaked Night — dedicated WebGL glistening wet asphalt & concentric puddle ripples!
      VT.bed(A, 'pink', 0.055, 'lowpass', 1800, 0.7);
      VT.pad(A, [45, 52, 57, 62], { gain: 0.036, freq: 520 });
      const lim = VT.limiter(90);
      ctx.on('down', (p) => {
        if (A.ok) A.tone(680 + p.nx * 520, { type: 'sine', dur: 0.14, release: 0.25, gain: 0.09, pan: U.clamp(p.nx * 2 - 1, -0.8, 0.8) });
      });
      ctx.on('move', (p) => {
        if (p.down && Math.hypot(p.vx, p.vy) > 4) {
          lim(() => { if (A.ok) A.click({ freq: 2600, q: 3, dur: 0.025, gain: 0.06, pan: U.clamp(p.nx * 2 - 1, -0.8, 0.8) }); });
        }
      });

      const frag = `
void main() {
  vec2 uv = v_uv;
  vec2 p = (uv - vec2(0.5, 0.45)) * vec2(u_res.x / u_res.y, 1.0);
  // Wet asphalt micro-grain + puddle masks
  float grain = noise(uv * 160.0) * 0.06 + noise(uv * 42.0) * 0.12;
  float puddle = smoothstep(0.32, 0.68, fbm(p * 2.6 + vec2(0.4, -0.2)));
  // Concentric raindrop ripple rings distorting neon reflections!
  vec2 disp = vec2(0.0);
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float cyc = fract(u_time * (0.42 + mod(fi, 3.0) * 0.11) + fi * 0.37);
    vec2 center = (hash2(vec2(fi, floor(u_time * (0.42 + mod(fi, 3.0) * 0.11) + fi * 0.37))) - 0.5) * vec2(1.4, 0.9);
    vec2 d = p - center;
    float dist = length(d) + 0.0001;
    float ring = sin((dist - cyc * 0.38) * 65.0) * exp(-abs(dist - cyc * 0.38) * 26.0) * (1.0 - cyc);
    disp += (d / dist) * ring * 0.028;
  }
  // Interactive click splash + mouse puddle wake
  vec2 mp = (u_mouse - vec2(0.5, 0.45)) * vec2(u_res.x / u_res.y, 1.0);
  float md = length(p - mp) + 0.0001;
  disp += ((p - mp) / md) * sin(md * 55.0 - u_time * 9.0) * exp(-md * 7.5) * 0.025;
  if (u_click.z > 0.0 && u_click.z < 2.5) {
    vec2 cp = (u_click.xy - vec2(0.5, 0.45)) * vec2(u_res.x / u_res.y, 1.0);
    float cd = length(p - cp) + 0.0001;
    float cr = u_click.z * 0.32;
    disp += ((p - cp) / cd) * sin((cd - cr) * 58.0) * exp(-abs(cd - cr) * 20.0) * (1.0 - u_click.z / 2.5) * 0.055;
  }

  vec2 rp = p + disp * (0.4 + puddle * 1.4);
  // Vivid reflected nocturnal neon signs melting across the wet pavement
  vec3 col = vec3(0.015, 0.018, 0.032) * (1.0 + grain);
  float cSign = exp(-abs(rp.x + 0.36 + sin(rp.y * 5.0) * 0.04) * 5.2) * smoothstep(-0.55, 0.45, rp.y + 0.2);
  float mSign = exp(-abs(rp.x - 0.04) * 6.5) * exp(-abs(rp.y - 0.06) * 2.2);
  float aSign = exp(-abs(rp.x - 0.42) * 5.8) * smoothstep(-0.45, 0.5, rp.y + 0.15);
  float bSign = exp(-length(rp - vec2(-0.12, 0.24)) * 4.5);
  vec3 neon = vec3(0.05, 0.92, 1.0) * cSign * 1.15
            + vec3(1.0, 0.14, 0.58) * mSign * 1.35
            + vec3(1.0, 0.62, 0.14) * aSign * 1.05
            + vec3(0.55, 0.25, 1.0) * bSign * 0.85;
  // Wet puddles reflect crisply; damp asphalt diffuses warmly
  col += neon * (0.28 + puddle * 0.92) * (0.9 + 0.12 * sin(u_time * 3.0 + rp.y * 12.0));
  // Crisp bright raindrop ripple specular highlight glints
  col += vec3(0.75, 0.92, 1.0) * length(disp) * 9.5;
  // Diagonal falling illuminated rain streaks
  vec2 st = p * vec2(18.0, 3.0) + vec2(u_time * 0.6, u_time * 5.2);
  float streak = smoothstep(0.95, 0.995, noise(vec2(floor(st.x * 2.0), st.y * 0.6))) * smoothstep(0.3, 0.0, abs(fract(st.x * 2.0) - 0.5));
  col += vec3(0.55, 0.85, 1.0) * streak * 0.38;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
      ctx.shader(frag);
    }
  });

  /* ================================================================== */
  /* 14. vt_retro_world — S106 Vaporwave / S107 Retrofuturism            */
  /* ================================================================== */
  scene('vt_retro_world', (ctx) => {
    const mode = ctx.params.mode || 'vaporwave';
    const A = ctx.audio;

    if (mode === 'vaporwave') {
      // S106 Vaporwave — Sliced peach-magenta retro sun + chrome grid + VHS shimmer!
      const pad = VT.pad(A, [53, 57, 60, 64, 67], { gain: 0.05, freq: 950 }); // Lush Fmaj9
      const rv = A.ok ? A.reverb(3.2, 2.2, 0.6) : null;
      ctx.on('down', () => {
        if (A.ok) A.chord([60, 64, 67, 71, 74], { midi: true, strum: 0.055, dur: 0.9, gain: 0.12, dest: rv || A.out });
      });

      const frag = `
void main() {
  vec2 uv = v_uv;
  float mx = (u_mouse.x - 0.5) * 0.25;
  float hor = 0.48 + (u_mouse.y - 0.5) * 0.06;
  // Dreamy pink-violet twilight sky
  vec3 sky = mix(vec3(0.11, 0.04, 0.24), vec3(0.76, 0.22, 0.54), smoothstep(1.0, hor, uv.y));
  sky = mix(sky, vec3(1.0, 0.62, 0.44), smoothstep(hor + 0.18, hor, uv.y) * 0.65);

  // Iconic sliced glowing retro sunset
  vec2 sp = (uv - vec2(0.54 + mx * 0.3, hor + 0.15)) * vec2(u_res.x / u_res.y, 1.0);
  float sr = length(sp);
  float sun = smoothstep(0.215, 0.205, sr);
  float slice = smoothstep(-0.02, 0.02, sin((uv.y - hor) * 145.0 - u_time * 1.4) + (uv.y - hor) * 5.2 - 0.55);
  vec3 sunCol = mix(vec3(1.0, 0.16, 0.55), vec3(1.0, 0.92, 0.42), smoothstep(-0.18, 0.18, sp.y));
  vec3 col = sky + vec3(1.0, 0.28, 0.62) * exp(-sr * 4.5) * 0.42;
  col = mix(col, sunCol, sun * slice);

  // Jagged silhouetted wireframe synth mountains on horizon
  float mH = hor + (0.04 + 0.09 * abs(sin(uv.x * 11.0 + 1.2) * cos(uv.x * 5.0 - mx * 3.0))) * smoothstep(0.05, 0.3, abs(uv.x - 0.54));
  if (uv.y < mH && uv.y > hor) {
    col = mix(vec3(0.08, 0.02, 0.16), vec3(0.24, 0.08, 0.38), (uv.y - hor) / 0.12);
    col += vec3(0.1, 0.92, 1.0) * smoothstep(0.008, 0.0, abs(uv.y - mH)) * 0.9;
  }

  // Infinite scrolling perspective neon cyan-magenta grid below horizon
  if (uv.y <= hor) {
    float dy = max(0.004, hor - uv.y);
    float gz = 0.24 / dy;
    float gx = (uv.x - 0.54 - mx) * gz * (u_res.x / u_res.y);
    float zMove = gz + u_time * 1.8;
    float lx = smoothstep(0.92, 0.985, abs(cos(gx * PI)));
    float lz = smoothstep(0.92, 0.985, abs(cos(zMove * PI)));
    float grid = max(lx, lz) * smoothstep(0.0, 0.04, dy);
    vec3 floorCol = mix(vec3(0.04, 0.02, 0.11), vec3(0.28, 0.07, 0.34), exp(-dy * 5.0));
    // Sun reflection shimmer on floor
    floorCol += vec3(1.0, 0.32, 0.62) * exp(-abs(uv.x - 0.54 - mx * 0.3) * 8.0) * exp(-dy * 4.5) * 0.55;
    col = floorCol + mix(vec3(0.05, 0.95, 1.0), vec3(1.0, 0.22, 0.78), 0.5 + 0.5 * sin(gz * 0.5)) * grid * 1.15;
  }

  // Subtle floating wireframe diamond prism & VHS scanlines
  vec2 dp = (uv - vec2(0.74, 0.64 + sin(u_time * 1.3) * 0.02)) * vec2(u_res.x / u_res.y, 1.0);
  float dia = abs(dp.x) + abs(dp.y);
  col += vec3(0.45, 0.98, 1.0) * smoothstep(0.008, 0.001, abs(dia - 0.075)) * 0.95;
  float scan = 0.93 + 0.07 * sin(uv.y * u_res.y * 1.5);
  float vhs = smoothstep(0.985, 1.0, sin(uv.y * 9.0 - u_time * 0.7)) * 0.14;
  col = col * scan + vec3(0.2, 0.8, 0.9) * vhs;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
      ctx.shader(frag);
    } else {
      // S107 Retrofuturism — 1960s Atomic-Age Tomorrowland (turquoise, cream, burnt-orange, chrome monorail!)
      const C = ctx.canvas2d();
      let rocketT = 0;
      const pad = VT.pad(A, [50, 57, 62, 66, 69], { gain: 0.04, freq: 920 });
      ctx.on('down', () => {
        rocketT = ctx.t;
        if (A.ok) A.tone(320, { type: 'sine', glide: 880, glideTime: 0.7, dur: 0.8, gain: 0.12 });
      });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const pan = (ctx.pointer.moved ? ctx.pointer.nx - 0.5 : Math.sin(t * 0.3) * 0.18) * -55;
        const hor = h * 0.64;

        // Warm Kodachrome Mid-Century Atomic-Age sky
        const sky = g.createLinearGradient(0, 0, 0, hor);
        sky.addColorStop(0, '#0f3646'); sky.addColorStop(0.48, '#26787e');
        sky.addColorStop(0.82, '#e2a765'); sky.addColorStop(1, '#d95d39');
        g.fillStyle = sky; g.fillRect(0, 0, w, hor);
        g.fillStyle = '#18242b'; g.fillRect(0, hor, w, h - hor);

        // Cream mid-century giant ringed moon & atomic orbital diagrams in sky
        const mx = w * 0.66 + pan * 0.3, my = h * 0.24, mr = Math.min(w, h) * 0.1;
        g.fillStyle = '#f6ebd2'; g.beginPath(); g.arc(mx, my, mr, 0, U.TAU); g.fill();
        g.save(); g.translate(mx, my); g.rotate(-0.32);
        g.strokeStyle = 'rgba(246,235,210,0.65)'; g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(0, 0, mr * 2.05, mr * 0.34, 0, 0, U.TAU); g.stroke();
        g.restore();

        // Mid-century 4-point Atomic Starbursts twinkling
        for (let i = 0; i < 8; i++) {
          const r = U.seeded(i * 23 + 17);
          const sx = r() * w, sy = 70 + r() * (hor * 0.55);
          const sz = (7 + (i % 3) * 5) * (0.8 + 0.2 * Math.sin(t * 2.5 + i));
          g.strokeStyle = 'rgba(255,244,214,0.75)'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(sx - sz, sy); g.lineTo(sx + sz, sy); g.moveTo(sx, sy - sz); g.lineTo(sx, sy + sz); g.stroke();
        }

        // Googie / Space-Age geodesic domes & sweeping parabolic concrete arches
        const drawDome = (dx, rad) => {
          g.fillStyle = 'rgba(232,248,244,0.22)'; g.strokeStyle = '#f2e6ce'; g.lineWidth = 2;
          g.beginPath(); g.arc(dx, hor, rad, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
          for (let a = 0.25; a < 1; a += 0.25) {
            g.beginPath(); g.ellipse(dx, hor, rad * a, rad, 0, Math.PI, 0); g.stroke();
          }
        };
        drawDome(w * 0.32 + pan * 0.55, 76);
        drawDome(w * 0.72 + pan * 0.65, 102);
        // Classic Space-Needle saucer spire
        const spX = w * 0.52 + pan * 0.6;
        g.strokeStyle = '#f2e4c9'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(spX, hor); g.lineTo(spX, hor - 165); g.stroke();
        g.fillStyle = '#e8683a'; g.beginPath(); g.ellipse(spX, hor - 138, 44, 12, 0, 0, U.TAU); g.fill();
        g.fillStyle = '#f6ebd2'; g.beginPath(); g.ellipse(spX, hor - 144, 30, 8, 0, 0, U.TAU); g.fill();

        // Elevated parabolic concrete monorail guideway + gleaming chrome bullet monorail!
        const railY = hor - 26;
        g.strokeStyle = '#efe2c6'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(0, railY); g.lineTo(w, railY); g.stroke();
        g.strokeStyle = 'rgba(239,226,198,0.5)'; g.lineWidth = 2.5;
        for (let x = ((pan * 0.9) % 120); x < w + 120; x += 120) {
          g.beginPath(); g.arc(x, hor + 10, 56, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
        }
        const trainX = ((t * 175) % (w + 260)) - 130;
        const tg = g.createLinearGradient(trainX, railY - 18, trainX, railY);
        tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.55, '#c4d8de'); tg.addColorStop(1, '#d95d39');
        g.fillStyle = tg; g.beginPath(); g.roundRect(trainX, railY - 19, 136, 17, [14, 14, 4, 4]); g.fill();
        g.fillStyle = '#183842';
        for (let k = 0; k < 5; k++) g.fillRect(trainX + 18 + k * 21, railY - 14, 13, 5);

        // Sleek silver-and-vermilion Retro Rocket arcing smoothly across sky
        const rt = ((t - rocketT) * 0.22) % 1;
        const rx = U.lerp(w * 0.14, w * 0.92, rt);
        const ry = hor - 80 - Math.sin(rt * Math.PI) * (hor * 0.62);
        const ang = Math.atan2(-Math.cos(rt * Math.PI) * 0.62, 0.78);
        // Dotted parabolic retro trajectory curve
        g.save(); g.setLineDash([4, 7]); g.strokeStyle = 'rgba(255,235,195,0.45)'; g.lineWidth = 1.5;
        g.beginPath();
        for (let i = 0; i <= 20; i++) {
          const f = (i / 20) * rt;
          const px = U.lerp(w * 0.14, w * 0.92, f), py = hor - 80 - Math.sin(f * Math.PI) * (hor * 0.62);
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke(); g.restore();
        g.save(); g.translate(rx, ry); g.rotate(ang);
        VT.glow(g, -22, 0, 22, 'rgba(255,155,70,0.85)');
        g.fillStyle = '#e85a34'; g.beginPath(); g.moveTo(-16, -9); g.lineTo(-4, -3); g.lineTo(-16, 9); g.closePath(); g.fill();
        g.fillStyle = '#f2f5f7'; g.beginPath(); g.ellipse(0, 0, 18, 6, 0, 0, U.TAU); g.fill();
        g.fillStyle = '#e85a34'; g.beginPath(); g.arc(10, 0, 4, -Math.PI / 2, Math.PI / 2); g.fill();
        g.restore();
      });
    }
  });

  /* ================================================================== */
  /* 15. vt_optics — WebGL Optical & Raytraced Material Lab              */
  /*     S111 Specular, S112 Glass Refraction, S113 Diamond Fire,        */
  /*     S116 Subsurface Scattering (SSS), S118 Ray Tracing              */
  /* ================================================================== */
  scene('vt_optics', (ctx) => {
    const mode = ctx.params.mode || 'specular';
    const A = ctx.audio;
    const modeIdx = { specular: 0, refraction: 1, diamond: 2, sss: 3, raytrace: 4 }[mode] ?? 0;
    let sub = 1; // default enhanced state ON!

    if (mode === 'specular') VT.pills(ctx, ['柔散宽光斑(高粗糙)', '锐利镜面高光(低粗糙)'], 1, (i) => { sub = i; });
    else if (mode === 'sss') VT.pills(ctx, ['关闭 SSS(硬塑料)', '温润白蜡 SSS', '翡翠碧玉 SSS'], 1, (i) => { sub = i; });
    else if (mode === 'raytrace') VT.pills(ctx, ['关闭光追(无反射阴影)', '光线追踪(多跳反射+阴影)'], 1, (i) => { sub = i; });

    const padNotes = mode === 'diamond' ? [64, 71, 76, 83] : mode === 'sss' ? [48, 55, 60, 64] : [50, 57, 62, 69];
    VT.pad(A, padNotes, { gain: 0.038, freq: mode === 'diamond' ? 1300 : 780 });

    if (mode === 'diamond') {
      const lim = VT.limiter(95);
      const glints = [84, 88, 91, 93, 96];
      ctx.on('move', (p) => {
        if (Math.hypot(p.vx, p.vy) > 3.5) {
          lim(() => { if (A.ok) A.tone(A.mtof(U.pick(glints)), { type: 'sine', attack: 0.002, dur: 0.14, release: 0.25, gain: 0.045, pan: U.clamp(p.nx * 2 - 1, -0.8, 0.8) }); });
        }
      });
    }

    const frag = VT.GLSL + `
uniform float u_mode, u_sub;

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// Brilliant-cut multi-faceted 3D diamond SDF
vec2 fold8(vec2 p) {
  float a = atan(p.y, p.x + 1e-6);
  float seg = TAU / 8.0;
  a = abs(mod(a + seg * 0.5, seg) - seg * 0.5);
  return vec2(cos(a), sin(a)) * length(p);
}
float sdDiamond(vec3 p) {
  vec2 q1 = fold8(p.xz);
  vec2 q2 = fold8(rot2(PI / 8.0) * p.xz);
  float d = p.y - 0.34;                                              // table
  d = max(d, dot(vec2(q1.x, p.y), normalize(vec2(0.68, 0.73))) - 0.62); // crown main
  d = max(d, dot(vec2(q2.x, p.y), normalize(vec2(0.84, 0.54))) - 0.68); // upper girdle
  d = max(d, length(p.xz) - 0.78);                                   // girdle
  d = max(d, dot(vec2(q1.x, -p.y), normalize(vec2(0.76, 0.65))) - 0.57); // pavilion
  d = max(d, dot(vec2(q2.x, -p.y), normalize(vec2(0.81, 0.58))) - 0.59); // lower pavilion
  return d;
}

// Organic sculpted SSS wax/jade lobes (thick core + thin translucent wings!)
float sdOrganic(vec3 p) {
  float core = length(p * vec3(1.0, 0.88, 1.15)) - 0.62;
  float ear1 = length((p - vec3(0.56, 0.22, 0.0)) * vec3(0.95, 0.85, 2.6)) - 0.42;
  float ear2 = length((p - vec3(-0.54, -0.14, 0.05)) * vec3(0.95, 0.9, 2.5)) - 0.38;
  float top = length((p - vec3(0.02, 0.58, -0.04)) * vec3(1.1, 0.95, 2.4)) - 0.34;
  return smin(smin(core, ear1, 0.25), smin(ear2, top, 0.25), 0.25);
}

// Sculpted glossy torus-vase for Specular highlight
float sdTorus(vec3 p) {
  vec2 q = vec2(length(p.xz) - 0.68, p.y);
  return length(q) - 0.28;
}

float mapOpt(vec3 p, float m, float rx, float ry) {
  p.xz = rot2(ry) * p.xz;
  p.yz = rot2(rx) * p.yz;
  if (m < 0.5) return smin(sdTorus(p), sdSph(p, 0.44), 0.16);
  if (m < 2.5) return sdDiamond(p);
  return sdOrganic(p);
}

vec3 calcNorm(vec3 p, float m, float rx, float ry) {
  vec2 e = vec2(0.0025, 0.0);
  return normalize(vec3(
    mapOpt(p + e.xyy, m, rx, ry) - mapOpt(p - e.xyy, m, rx, ry),
    mapOpt(p + e.yxy, m, rx, ry) - mapOpt(p - e.yxy, m, rx, ry),
    mapOpt(p + e.yyx, m, rx, ry) - mapOpt(p - e.yyx, m, rx, ry)
  ));
}

// Crisp optical gallery backdrop behind refractive glass
vec3 glassBackdrop(vec2 uv, float t) {
  vec2 g = uv * 9.0;
  float stripes = smoothstep(-0.08, 0.08, sin(g.x * PI));
  float chk = smoothstep(-0.08, 0.08, sin(g.x * PI) * sin(g.y * PI));
  vec3 c = mix(vec3(0.05, 0.07, 0.13), vec3(0.16, 0.20, 0.30), chk);
  c += vec3(0.95, 0.48, 0.28) * exp(-length(uv - vec2(-0.35, 0.18 + sin(t * 0.7) * 0.1)) * 5.0);
  c += vec3(0.18, 0.85, 0.98) * exp(-length(uv - vec2(0.32, -0.14 + cos(t * 0.6) * 0.1)) * 4.5);
  c += vec3(0.98, 0.84, 0.42) * smoothstep(0.025, 0.005, abs(uv.y - sin(uv.x * 4.0 + t * 0.5) * 0.18)) * 0.85;
  c = mix(c, c * 1.35, stripes * 0.22);
  return c;
}

// Analytical multi-bounce Ray Tracing (S118)
vec3 rtScene(vec3 ro, vec3 rd, float useRT, float t, float lx, float ly) {
  vec3 sp1 = vec3(-0.62, 0.0, -0.25); float r1 = 0.52; // chrome mirror
  vec3 sp2 = vec3(0.55, -0.05, 0.22); float r2 = 0.46; // refractive glass/coral
  vec3 sp3 = vec3(0.05, -0.22, -0.82); float r3 = 0.30; // glowing gold orb
  vec3 lightPos = vec3(lx * 3.2, 2.2 + ly * 1.0, 2.2);

  vec3 col = vec3(0.0);
  vec3 mask = vec3(1.0);
  for (int bounce = 0; bounce < 3; bounce++) {
    float tMin = 99.0;
    int hitId = -1;
    vec3 hp = vec3(0.0), hn = vec3(0.0);

    vec2 h1 = iSphere(ro, rd, sp1, r1);
    if (h1.x > 0.002 && h1.x < tMin) { tMin = h1.x; hitId = 1; hp = ro + rd * tMin; hn = normalize(hp - sp1); }
    vec2 h2 = iSphere(ro, rd, sp2, r2);
    if (h2.x > 0.002 && h2.x < tMin) { tMin = h2.x; hitId = 2; hp = ro + rd * tMin; hn = normalize(hp - sp2); }
    vec2 h3 = iSphere(ro, rd, sp3, r3);
    if (h3.x > 0.002 && h3.x < tMin) { tMin = h3.x; hitId = 3; hp = ro + rd * tMin; hn = normalize(hp - sp3); }
    float hf = iPlane(ro, rd, vec4(0.0, 1.0, 0.0, 0.52));
    if (hf > 0.002 && hf < tMin && hf < 24.0) { tMin = hf; hitId = 0; hp = ro + rd * tMin; hn = vec3(0.0, 1.0, 0.0); }

    if (hitId < 0) {
      col += mask * studioEnv(rd, t * 0.15) * 0.55;
      break;
    }

    vec3 ldir = normalize(lightPos - hp);
    float diff = max(0.0, dot(hn, ldir));
    float spec = pow(max(0.0, dot(reflect(-ldir, hn), -rd)), 48.0);
    // Analytical shadow ray check (ONLY when RT is ON!)
    float sh = 1.0;
    if (useRT > 0.5) {
      vec3 so = hp + hn * 0.005;
      if (hitId != 1 && iSphere(so, ldir, sp1, r1).x > 0.0) sh *= 0.18;
      if (hitId != 2 && iSphere(so, ldir, sp2, r2).x > 0.0) sh *= 0.24;
      if (hitId != 3 && iSphere(so, ldir, sp3, r3).x > 0.0) sh *= 0.35;
    }

    if (hitId == 3) {
      // Emissive warm golden orb
      col += mask * (vec3(1.0, 0.72, 0.28) * 2.2 + vec3(0.4, 0.25, 0.1));
      break;
    } else if (hitId == 0) {
      float chk = mod(floor(hp.x * 1.4) + floor(hp.z * 1.4), 2.0);
      vec3 base = mix(vec3(0.04, 0.045, 0.065), vec3(0.18, 0.19, 0.23), chk);
      float fog = exp(-tMin * 0.08);
      col += mask * (base * (0.18 + 0.82 * diff * sh) + vec3(0.8) * spec * sh * 0.25) * fog;
      if (useRT < 0.5) break;
      mask *= 0.34 * fog;
      ro = hp + hn * 0.004; rd = reflect(rd, hn);
    } else if (hitId == 1) {
      // Chrome mirror sphere
      vec3 base = vec3(0.82, 0.88, 0.96);
      col += mask * (base * (0.12 + 0.25 * diff * sh) + vec3(1.0) * spec * sh);
      if (useRT < 0.5) { col += mask * base * diff * 0.45; break; }
      mask *= vec3(0.86, 0.90, 0.96);
      ro = hp + hn * 0.004; rd = reflect(rd, hn);
    } else {
      // Glossy ruby-sapphire sphere with Fresnel reflection
      vec3 base = vec3(0.16, 0.58, 0.86);
      float fres = 0.08 + 0.82 * pow(1.0 - max(0.0, dot(hn, -rd)), 4.0);
      col += mask * (base * (0.18 + 0.82 * diff * sh) + vec3(1.0) * spec * sh * 1.2) * (1.0 - fres * useRT * 0.5);
      if (useRT < 0.5) break;
      mask *= mix(vec3(0.25), vec3(0.95), fres);
      ro = hp + hn * 0.004; rd = reflect(rd, hn);
    }
  }
  return aces(col);
}

void main() {
  vec2 p = (v_uv - vec2(0.55, 0.52)) * vec2(u_res.x / u_res.y, 1.0);
  float mx = (u_mouse.x - 0.5) * 2.0;
  float my = (u_mouse.y - 0.5) * 2.0;

  if (u_mode > 0.5 && u_mode < 1.5) {
    // S112 Glass Refraction — draggable optical crystal lens over crisp geometric gallery!
    vec2 center = (u_mouse - vec2(0.55, 0.52)) * vec2(u_res.x / u_res.y, 1.0);
    if (length(u_mouse - 0.5) < 0.002) center = vec2(sin(u_time * 0.7) * 0.24, cos(u_time * 0.55) * 0.12);
    vec3 col = glassBackdrop(p, u_time);
    float rad = 0.24;
    vec2 d = p - center;
    float r = length(d);
    if (r < rad) {
      float z = sqrt(max(0.0, rad * rad - r * r));
      vec3 n = normalize(vec3(d, z));
      vec3 rd = vec3(0.0, 0.0, -1.0);
      // Snell's Law refraction with subtle chromatic dispersion at glass rim
      vec3 rr = refract(rd, n, 1.0 / 1.48);
      vec3 rg = refract(rd, n, 1.0 / 1.52);
      vec3 rb = refract(rd, n, 1.0 / 1.56);
      float tGlass = 0.42;
      vec3 refr = vec3(
        glassBackdrop(p + rr.xy * tGlass, u_time).r,
        glassBackdrop(p + rg.xy * tGlass, u_time).g,
        glassBackdrop(p + rb.xy * tGlass, u_time).b
      );
      float fres = pow(1.0 - max(0.0, n.z), 3.6);
      vec3 env = studioEnv(reflect(rd, n), u_time * 0.3);
      float spec = pow(max(0.0, dot(n, normalize(vec3(0.45, 0.55, 0.7)))), 90.0);
      col = mix(refr * vec3(0.95, 0.99, 1.02), env * 0.9, fres * 0.75) + vec3(1.0) * spec * 1.4;
      col += vec3(0.65, 0.92, 1.0) * smoothstep(rad - 0.015, rad, r) * 0.55;
    } else {
      // Soft caustic light focus cast just beneath the crystal sphere
      col += vec3(0.7, 0.9, 1.0) * exp(-length(p - center - vec2(0.06, -0.18)) * 12.0) * 0.35;
    }
    gl_FragColor = vec4(aces(col), 1.0);
    return;
  }

  if (u_mode > 3.5) {
    // S118 Ray Tracing
    vec3 ro = vec3(mx * 0.95, 0.38 + my * 0.35, 2.75);
    vec3 ta = vec3(0.0, -0.08, -0.15);
    vec3 fw = normalize(ta - ro);
    vec3 ri = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(ri, fw);
    vec3 rd = normalize(fw * 1.55 + ri * p.x + up * p.y);
    gl_FragColor = vec4(rtScene(ro, rd, u_sub, u_time, mx, my), 1.0);
    return;
  }

  // Raymarched modes: S111 Specular (0), S113 Diamond Fire (2), S116 SSS (3)
  vec3 ro = vec3(0.0, 0.12, 2.55);
  vec3 rd = normalize(vec3(p, -1.65));
  float ry = u_mode > 1.5 && u_mode < 2.5 ? u_time * 0.42 + mx * 2.2 : u_time * 0.32 + mx * 0.85;
  float rx = u_mode > 1.5 && u_mode < 2.5 ? 0.35 + my * 0.85 : 0.25 + my * 0.4;

  float tHit = 0.0;
  bool hit = false;
  for (int i = 0; i < 64; i++) {
    float d = mapOpt(ro + rd * tHit, u_mode, rx, ry);
    if (d < 0.0018) { hit = true; break; }
    tHit += d;
    if (tHit > 6.5) break;
  }

  vec3 col = vec3(0.015, 0.018, 0.026) + vec3(0.04, 0.05, 0.07) * exp(-length(p) * 2.4);

  // For SSS, show the glowing warm backlight sun orb orbiting behind!
  vec3 lPos = vec3(mx * 1.65, my * 1.15 + 0.1, u_mode > 2.5 ? -1.45 : 1.85);
  if (u_mode > 2.5) {
    vec2 lp2 = lPos.xy / (2.55 - lPos.z) * 1.65;
    col += vec3(1.0, 0.72, 0.32) * (0.018 / (dot(p - lp2, p - lp2) + 0.004));
  }

  if (hit) {
    vec3 hp = ro + rd * tHit;
    vec3 n = calcNorm(hp, u_mode, rx, ry);
    vec3 v = -rd;
    vec3 l = normalize(lPos - hp);

    if (u_mode < 0.5) {
      // S111 Specular highlight (dielectric ceramic/obsidian with crisp vs broad specular!)
      float shin = u_sub > 0.5 ? 110.0 : 12.0;
      float specAmp = u_sub > 0.5 ? 2.4 : 0.65;
      vec3 h1 = normalize(l + v);
      vec3 l2 = normalize(vec3(-mx * 1.5 - 0.8, 1.2, 1.4));
      vec3 h2 = normalize(l2 + v);
      float sp1 = pow(max(0.0, dot(n, h1)), shin);
      float sp2 = pow(max(0.0, dot(n, h2)), shin * 0.7);
      float diff = max(0.0, dot(n, l));
      float fres = pow(1.0 - max(0.0, dot(n, v)), 4.0);
      vec3 base = vec3(0.045, 0.055, 0.085);
      col = base * (0.25 + 0.75 * diff) + vec3(1.0, 0.96, 0.90) * sp1 * specAmp + vec3(0.55, 0.82, 1.0) * sp2 * specAmp * 0.55;
      col += studioEnv(reflect(-v, n), mx * 1.2) * fres * (u_sub > 0.5 ? 0.55 : 0.14);
    } else if (u_mode < 2.5) {
      // S113 Diamond Fire — chromatic dispersion across faceted internal bounces!
      vec3 rR = refract(rd, n, 1.0 / 2.38);
      vec3 rG = refract(rd, n, 1.0 / 2.42);
      vec3 rB = refract(rd, n, 1.0 / 2.48);
      if (length(rR) < 0.01) rR = reflect(rd, n);
      if (length(rG) < 0.01) rG = reflect(rd, n);
      if (length(rB) < 0.01) rB = reflect(rd, n);
      // Sample sharp multi-angle jewel light array for dispersed R, G, B rays!
      vec3 refl = reflect(rd, n);
      float fres = 0.17 + 0.83 * pow(1.0 - max(0.0, dot(n, v)), 4.0);
      vec3 disp = vec3(0.0);
      // Intense sparkling internal facet reflections separated by wavelength!
      vec3 eR = studioEnv(reflect(rR, -n), ry * 1.9 + 0.00);
      vec3 eG = studioEnv(reflect(rG, -n), ry * 1.9 + 0.24);
      vec3 eB = studioEnv(reflect(rB, -n), ry * 1.9 + 0.48);
      disp = vec3(eR.r * 1.55, eG.g * 1.45, eB.b * 1.75);
      // Spectral fire flashes aligned to facet angles
      float fAngle = dot(n, normalize(vec3(sin(u_time + mx * 3.0), 0.7, cos(u_time + mx * 3.0))));
      vec3 rainbow = hsv2rgb(vec3(fract(fAngle * 2.4 + n.x * 1.5 + mx * 0.5), 0.95, 1.0));
      float flash = pow(max(0.0, abs(dot(refl, normalize(vec3(0.4, 0.8, 0.5))))), 18.0)
                  + pow(max(0.0, abs(dot(rG, normalize(vec3(-0.6, 0.5, -0.6))))), 14.0);
      col = mix(disp * 0.85, studioEnv(refl, ry), fres * 0.55) + rainbow * flash * 2.2;
      col += vec3(1.0) * pow(max(0.0, dot(n, normalize(l + v))), 140.0) * 2.5;
    } else {
      // S116 Subsurface Scattering (SSS) — backlit wax & emerald jade vs hard opaque plastic!
      float diff = max(0.0, dot(n, l));
      float spec = pow(max(0.0, dot(n, normalize(l + v))), 36.0);
      vec3 waxBase = u_sub > 1.5 ? vec3(0.16, 0.56, 0.38) : vec3(0.88, 0.72, 0.58);
      vec3 sssGlow = u_sub > 1.5 ? vec3(0.45, 1.0, 0.52) : vec3(1.0, 0.32, 0.08);
      if (u_sub < 0.5) {
        // Hard opaque plastic contrast: dark shadows, zero internal glow!
        col = waxBase * (0.08 + 0.72 * diff) + vec3(0.9) * spec * 0.55;
      } else {
        // Estimate inverse thickness by sampling SDF deeper along light ray!
        float d1 = mapOpt(hp + l * 0.28, u_mode, rx, ry);
        float d2 = mapOpt(hp + l * 0.62, u_mode, rx, ry);
        float thin = clamp(1.0 + (d1 + d2) * 1.45, 0.08, 1.0);
        float backLight = pow(clamp(dot(v, -normalize(l + n * 0.45)), 0.0, 1.0), 2.4);
        float wrap = max(0.0, (dot(n, l) + 0.55) / 1.55);
        col = waxBase * (0.16 + 0.62 * wrap) + sssGlow * (backLight * 1.65 + 0.42) * thin + vec3(1.0, 0.96, 0.9) * spec * 0.4;
      }
    }
  }
  gl_FragColor = vec4(aces(col), 1.0);
}`;
    ctx.shader(frag, { scale: 0.85, uniforms: { u_mode: modeIdx, u_sub: () => sub } });
  });

  /* ================================================================== */
  /* 16. vt_surface — WebGL Surface & Micro-Geometry Materials           */
  /*     S114 Pearlescence, S115 Metallic, S117 PBR, S126 Velvet Sheen,  */
  /*     S127 Anisotropic Highlights                                     */
  /* ================================================================== */
  scene('vt_surface', (ctx) => {
    const mode = ctx.params.mode || 'pearl';
    const A = ctx.audio;
    const modeIdx = { pearl: 0, metallic: 1, pbr: 2, velvet: 3, aniso: 4 }[mode] ?? 0;
    let sub = 0;

    if (mode === 'metallic') VT.pills(ctx, ['液态镀铬', '玫瑰鎏金', '哑光磨砂钛'], 0, (i) => { sub = i; });
    else if (mode === 'velvet') VT.pills(ctx, ['酒红天鹅绒', '墨绿丝绒', '午夜蓝绒'], 0, (i) => { sub = i; });
    else if (mode === 'aniso') VT.pills(ctx, ['各向异性拉丝', '普通各向同性对比'], 0, (i) => { sub = i; });
    else if (mode === 'pbr') VT.badge(ctx, '同一光源下：哑光陶土  ·  光滑釉面  ·  拉丝红铜  ·  镜面鎏金');

    VT.pad(A, mode === 'velvet' ? [45, 52, 57, 60] : [52, 59, 64, 71], { gain: 0.036, freq: 720 });

    const frag = VT.GLSL + `
uniform float u_mode, u_sub;

void main() {
  vec2 p = (v_uv - vec2(0.55, 0.52)) * vec2(u_res.x / u_res.y, 1.0);
  float mx = (u_mouse.x - 0.5) * 2.0;
  float my = (u_mouse.y - 0.5) * 2.0;
  float lRot = u_time * 0.25 + mx * 1.9;
  vec3 lDir = normalize(vec3(sin(lRot) * 1.2, 0.55 + my * 0.7, cos(lRot) * 0.9 + 0.8));

  if (u_mode > 2.5 && u_mode < 3.5) {
    // S126 Velvet Sheen — Lush draped plush fabric folds with Charlie grazing-angle sheen!
    vec2 q = p * 2.2;
    float h0 = fbm(q + vec2(sin(u_time * 0.14) * 0.25, u_time * 0.08)) * 0.85
             + 0.28 * sin(q.x * 3.8 + q.y * 1.6 + u_time * 0.35);
    float eps = 0.015;
    float hx = fbm(q + vec2(eps, 0.0) + vec2(sin(u_time * 0.14) * 0.25, u_time * 0.08)) * 0.85
             + 0.28 * sin((q.x + eps) * 3.8 + q.y * 1.6 + u_time * 0.35);
    float hy = fbm(q + vec2(0.0, eps) + vec2(sin(u_time * 0.14) * 0.25, u_time * 0.08)) * 0.85
             + 0.28 * sin(q.x * 3.8 + (q.y + eps) * 1.6 + u_time * 0.35);
    vec3 n = normalize(vec3((h0 - hx) * 11.0, (h0 - hy) * 11.0, 1.0));
    vec3 v = normalize(vec3(-p * 0.4, 1.0));
    float ndv = max(0.0, dot(n, v));
    float ndl = max(0.0, dot(n, lDir));
    // Authentic Charlie micro-fiber grazing sheen + delicate velvet nap grain!
    float grazing = pow(1.0 - ndv, 2.8);
    float nap = 0.92 + 0.08 * noise(v_uv * 280.0);
    vec3 deepCol = u_sub < 0.5 ? vec3(0.28, 0.025, 0.065) : (u_sub < 1.5 ? vec3(0.02, 0.18, 0.13) : vec3(0.03, 0.06, 0.22));
    vec3 sheenCol = u_sub < 0.5 ? vec3(0.95, 0.45, 0.58) : (u_sub < 1.5 ? vec3(0.42, 0.95, 0.72) : vec3(0.52, 0.68, 1.0));
    vec3 col = deepCol * (0.28 + 0.72 * ndl) + sheenCol * grazing * (0.45 + 0.95 * ndl) * 1.25;
    col *= nap * (0.85 + 0.15 * h0);
    gl_FragColor = vec4(aces(col), 1.0);
    return;
  }

  if (u_mode > 3.5) {
    // S127 Anisotropic Highlights — Spun-aluminum brushed turntable disc with radial bowtie light fan!
    vec3 ro = vec3(0.0, 0.85, 2.3);
    vec3 rd = normalize(vec3(p.x, p.y - 0.14, -1.55));
    float tPl = iPlane(ro, rd, vec4(0.0, 1.0, 0.0, 0.0));
    vec3 col = vec3(0.02, 0.022, 0.03);
    if (tPl > 0.0) {
      vec3 hp = ro + rd * tPl;
      float r = length(hp.xz);
      if (r < 1.08 && r > 0.11) {
        float ang = atan(hp.z, hp.x);
        // Concentric fine brushed micro-grooves
        float grooves = 0.88 + 0.12 * sin(r * 340.0) * noise(vec2(r * 220.0, ang * 6.0));
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 tang = normalize(vec3(-hp.z, 0.0, hp.x)); // circular tangent along brushed grooves
        vec3 bitang = normalize(vec3(hp.x, 0.0, hp.z)); // radial direction
        vec3 v = -rd;
        vec3 h1 = normalize(lDir + v);
        vec3 l2 = normalize(vec3(-lDir.x, lDir.y, -lDir.z));
        vec3 h2 = normalize(l2 + v);
        float spec = 0.0;
        if (u_sub < 0.5) {
          // Authentic Ward Anisotropic specular: narrow along tangent, wide radially -> unmistakable BOWTIE FAN!
          float ax = 0.055, ay = 0.48;
          float t1 = dot(h1, tang) / ax, b1 = dot(h1, bitang) / ay;
          float t2 = dot(h2, tang) / ax, b2 = dot(h2, bitang) / ay;
          spec = exp(-(t1 * t1 + b1 * b1)) * 1.45 + exp(-(t2 * t2 + b2 * b2)) * 0.95;
        } else {
          // Isotropic control comparison (plain round highlight)
          spec = pow(max(0.0, dot(n, h1)), 36.0) * 1.2 + pow(max(0.0, dot(n, h2)), 36.0) * 0.7;
        }
        vec3 metal = vec3(0.68, 0.72, 0.78) * grooves;
        col = metal * 0.14 + metal * spec * 1.35 + vec3(1.0, 0.97, 0.92) * spec * 0.65;
        // Crisp bevel ring highlights
        col += vec3(0.9) * smoothstep(0.025, 0.0, abs(r - 1.06)) * 0.5;
        col += vec3(0.9, 0.8, 0.55) * smoothstep(0.025, 0.0, abs(r - 0.12)) * 0.6;
      } else if (r <= 0.11) {
        col = vec3(0.14, 0.12, 0.10);
      }
    }
    gl_FragColor = vec4(aces(col), 1.0);
    return;
  }

  if (u_mode > 1.5 && u_mode < 2.5) {
    // S117 PBR — 4 spheres on studio floor (Matte Clay, Glossy Porcelain, Brushed Copper, Mirror Gold)
    vec2 pp = (v_uv - vec2(0.51, 0.54)) * vec2(u_res.x / u_res.y, 1.0);
    vec3 ro = vec3(0.0, 0.28, 3.65);
    vec3 rd = normalize(vec3(pp, -1.65));
    vec3 col = mix(vec3(0.02, 0.022, 0.03), vec3(0.05, 0.055, 0.075), smoothstep(-0.3, 0.5, pp.y));
    float tFloor = iPlane(ro, rd, vec4(0.0, 1.0, 0.0, 0.34));
    if (tFloor > 0.0 && tFloor < 16.0) {
      vec3 fp = ro + rd * tFloor;
      col = vec3(0.035, 0.038, 0.048) * exp(-length(fp.xz) * 0.28);
    }
    float tMin = 99.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec3 c = vec3(-1.02 + fi * 0.68, 0.0, 0.0);
      vec2 h = iSphere(ro, rd, c, 0.29);
      if (h.x > 0.0 && h.x < tMin) {
        tMin = h.x;
        vec3 hp = ro + rd * h.x;
        vec3 n = normalize(hp - c);
        vec3 v = -rd;
        vec3 halfV = normalize(lDir + v);
        float ndl = max(0.0, dot(n, lDir));
        float ndv = max(0.0, dot(n, v));
        float ndh = max(0.0, dot(n, halfV));
        // 4 distinct physical materials:
        float metallic = i < 2 ? 0.0 : 1.0;
        float rough = i == 0 ? 0.85 : (i == 1 ? 0.14 : (i == 2 ? 0.36 : 0.07));
        vec3 albedo = i == 0 ? vec3(0.76, 0.36, 0.26) : (i == 1 ? vec3(0.16, 0.52, 0.82) : (i == 2 ? vec3(0.92, 0.56, 0.38) : vec3(1.0, 0.82, 0.42)));
        vec3 F0 = mix(vec3(0.04), albedo, metallic);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);
        float shin = mix(180.0, 8.0, rough * rough);
        float spec = pow(ndh, shin) * mix(1.8, 0.22, rough);
        vec3 env = studioEnv(reflect(-v, n), lRot * 0.5);
        vec3 diff = albedo * (1.0 - metallic) * (0.14 + 0.86 * ndl);
        col = diff + F * (env * mix(0.85, 0.12, rough) + spec * 1.4);
      }
    }
    gl_FragColor = vec4(aces(col), 1.0);
    return;
  }

  // S114 Pearlescence (0) & S115 Metallic (1)
  vec3 ro = vec3(0.0, 0.0, 2.65);
  vec3 rd = normalize(vec3(p, -1.75));
  vec3 col = mix(vec3(0.018, 0.018, 0.028), vec3(0.055, 0.05, 0.075), exp(-length(p) * 1.9));
  vec2 h = iSphere(ro, rd, vec3(0.0), 0.72);
  if (h.x > 0.0) {
    vec3 hp = ro + rd * h.x;
    vec3 n = normalize(hp);
    vec3 v = -rd;
    float ndv = max(0.0, dot(n, v));
    float ndl = max(0.0, dot(n, lDir));
    if (u_mode < 0.5) {
      // S114 Pearlescence — creamy nacre base + soft pastel thin-film orient iridescence!
      float film = (1.0 - ndv) * 2.2 + 0.25 * sin(n.x * 4.0 + n.y * 3.0 + u_time * 0.4);
      vec3 orient = palette(film, vec3(0.86, 0.84, 0.88), vec3(0.18, 0.15, 0.22), vec3(1.0, 1.0, 1.0), vec3(0.02, 0.34, 0.62));
      float wrap = max(0.0, (dot(n, lDir) + 0.45) / 1.45);
      float softSpec = pow(max(0.0, dot(n, normalize(lDir + v))), 26.0);
      float sharpSpec = pow(max(0.0, dot(n, normalize(lDir + v))), 110.0);
      col = orient * (0.28 + 0.72 * wrap) * vec3(1.0, 0.96, 0.94)
          + vec3(1.0, 0.94, 0.98) * softSpec * 0.48
          + vec3(1.0) * sharpSpec * 0.55
          + orient * pow(1.0 - ndv, 2.5) * 0.38;
    } else {
      // S115 Metallic — Mirror Chrome / Rose Gold / Matte Brushed Titanium
      vec3 tint = u_sub < 0.5 ? vec3(0.92, 0.95, 1.0) : (u_sub < 1.5 ? vec3(1.0, 0.74, 0.58) : vec3(0.68, 0.72, 0.76));
      float rough = u_sub > 1.5 ? 0.52 : 0.04;
      vec3 rDir = reflect(-v, n);
      vec3 env = studioEnv(rDir, lRot);
      if (rough > 0.2) {
        // Blurred soft metallic satin reflection for matte titanium
        env = (studioEnv(rDir, lRot) + studioEnv(normalize(rDir + vec3(0.25, 0.15, 0.0)), lRot) + studioEnv(normalize(rDir - vec3(0.22, 0.18, 0.0)), lRot)) / 3.0;
        env *= 0.65;
      }
      vec3 fres = tint + (1.0 - tint) * pow(1.0 - ndv, 5.0);
      float spec = pow(max(0.0, dot(n, normalize(lDir + v))), rough > 0.2 ? 18.0 : 120.0);
      col = fres * env * 0.92 + tint * spec * (rough > 0.2 ? 0.65 : 1.5);
    }
  }
  gl_FragColor = vec4(aces(col), 1.0);
}`;
    ctx.shader(frag, { scale: 0.9, uniforms: { u_mode: modeIdx, u_sub: () => sub } });
  });

  /* ================================================================== */
  /* 17. vt_fluid — S119 Interactive Liquid / Fluid Simulation           */
  /* ================================================================== */
  scene('vt_fluid', (ctx) => {
    const A = ctx.audio;
    let style = 0;
    VT.pills(ctx, ['液态水银', '晶透水滴', '霓虹黏液'], 0, (i) => { style = i; });
    VT.bed(A, 'brown', 0.03, 'lowpass', 340, 0.7);
    const lim = VT.limiter(95);

    const N = 10;
    const blobs = Array.from({ length: N }, (_, i) => ({
      x: Math.cos((i / N) * U.TAU) * 0.22,
      y: Math.sin((i / N) * U.TAU) * 0.18,
      vx: 0, vy: 0,
      r: i === 0 ? 0.125 : 0.085 + (i % 3) * 0.025,
    }));

    ctx.on('down', (p) => {
      const aspect = ctx.w / Math.max(1, ctx.h);
      const mx = (p.nx - 0.54) * aspect, my = (0.5 - p.ny);
      blobs.forEach((b, i) => {
        if (i === 0) return;
        const dx = b.x - mx, dy = b.y - my;
        const d = Math.hypot(dx, dy) + 0.05;
        b.vx += (dx / d) * 0.75; b.vy += (dy / d) * 0.75;
      });
      if (A.ok) A.tone(240 + Math.random() * 140, { glide: 520, glideTime: 0.14, dur: 0.18, gain: 0.14 });
    });

    ctx.onFrame((t, dt) => {
      const aspect = ctx.w / Math.max(1, ctx.h);
      const tx = ctx.pointer.moved ? (ctx.pointer.nx - 0.54) * aspect : Math.sin(t * 0.85) * 0.28;
      const ty = ctx.pointer.moved ? (0.5 - ctx.pointer.ny) : Math.cos(t * 0.65) * 0.16;
      // Blob 0 tracks pointer smoothly
      blobs[0].vx += (tx - blobs[0].x) * 28 * dt;
      blobs[0].vy += (ty - blobs[0].y) * 28 * dt;
      blobs[0].vx *= Math.pow(0.06, dt); blobs[0].vy *= Math.pow(0.06, dt);
      blobs[0].x += blobs[0].vx * dt; blobs[0].y += blobs[0].vy * dt;

      for (let i = 1; i < N; i++) {
        const b = blobs[i];
        // Gentle orbital cohesion toward center + attraction to pointer droplet!
        const ox = Math.cos(t * 0.45 + i * 1.15) * 0.20, oy = Math.sin(t * 0.55 + i * 1.45) * 0.15;
        b.vx += (ox - b.x) * 1.6 * dt; b.vy += (oy - b.y) * 1.6 * dt;
        const dx = blobs[0].x - b.x, dy = blobs[0].y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.34 && dist > 0.05) {
          b.vx += (dx / dist) * (ctx.pointer.down ? 2.4 : 0.75) * dt;
          b.vy += (dy / dist) * (ctx.pointer.down ? 2.4 : 0.75) * dt;
          if (dist < 0.13) lim(() => { if (A.ok) A.tone(320 + i * 28, { glide: 480 + i * 24, glideTime: 0.08, dur: 0.1, gain: 0.05 }); });
        }
        b.vx *= Math.pow(0.28, dt); b.vy *= Math.pow(0.28, dt);
        b.x = U.clamp(b.x + b.vx * dt, -0.75, 0.75);
        b.y = U.clamp(b.y + b.vy * dt, -0.45, 0.45);
      }
    });

    const frag = VT.GLSL + `
uniform float u_style;
uniform vec3 u_b0, u_b1, u_b2, u_b3, u_b4, u_b5, u_b6, u_b7, u_b8, u_b9;

float field(vec2 p) {
  float v = 0.0;
  v += (u_b0.z * u_b0.z) / (dot(p - u_b0.xy, p - u_b0.xy) + 0.0022);
  v += (u_b1.z * u_b1.z) / (dot(p - u_b1.xy, p - u_b1.xy) + 0.0022);
  v += (u_b2.z * u_b2.z) / (dot(p - u_b2.xy, p - u_b2.xy) + 0.0022);
  v += (u_b3.z * u_b3.z) / (dot(p - u_b3.xy, p - u_b3.xy) + 0.0022);
  v += (u_b4.z * u_b4.z) / (dot(p - u_b4.xy, p - u_b4.xy) + 0.0022);
  v += (u_b5.z * u_b5.z) / (dot(p - u_b5.xy, p - u_b5.xy) + 0.0022);
  v += (u_b6.z * u_b6.z) / (dot(p - u_b6.xy, p - u_b6.xy) + 0.0022);
  v += (u_b7.z * u_b7.z) / (dot(p - u_b7.xy, p - u_b7.xy) + 0.0022);
  v += (u_b8.z * u_b8.z) / (dot(p - u_b8.xy, p - u_b8.xy) + 0.0022);
  v += (u_b9.z * u_b9.z) / (dot(p - u_b9.xy, p - u_b9.xy) + 0.0022);
  return v;
}

void main() {
  vec2 p = (v_uv - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0);
  float f = field(p);
  vec2 e = vec2(0.003, 0.0);
  vec2 grad = vec2(field(p + e.xy) - field(p - e.xy), field(p + e.yx) - field(p - e.yx));
  // Subtle dark slate tray backdrop with delicate grid lines (for water refraction!)
  float grid = smoothstep(0.92, 0.99, max(abs(cos(p.x * 24.0)), abs(cos(p.y * 24.0))));
  vec3 bg = vec3(0.025, 0.032, 0.048) + vec3(0.07, 0.11, 0.16) * grid * (u_style > 0.5 && u_style < 1.5 ? 1.4 : 0.45);
  bg += vec3(0.04, 0.08, 0.12) * smoothstep(0.55, 1.05, f) * 0.6;

  float edge = smoothstep(0.96, 1.08, f);
  if (edge > 0.001) {
    float z = sqrt(max(0.02, clamp((f - 0.95) * 0.55, 0.0, 1.0)));
    vec3 n = normalize(vec3(-grad * 0.075, z + 0.42));
    vec3 v = vec3(0.0, 0.0, 1.0);
    vec3 r = reflect(-v, n);
    vec3 env = studioEnv(r, u_time * 0.3);
    float fres = pow(1.0 - max(0.0, n.z), 3.2);
    vec3 liq;
    if (u_style < 0.5) {
      // Liquid chrome mercury
      liq = env * vec3(0.92, 0.96, 1.02) + vec3(1.0) * pow(max(0.0, dot(n, normalize(vec3(0.4, 0.6, 0.8)))), 80.0);
    } else if (u_style < 1.5) {
      // Clear crystal water droplet refracting the grid underneath!
      vec2 rp = p + n.xy * 0.11;
      float rGrid = smoothstep(0.90, 0.99, max(abs(cos(rp.x * 24.0)), abs(cos(rp.y * 24.0))));
      vec3 refr = vec3(0.04, 0.14, 0.24) + vec3(0.35, 0.85, 1.0) * rGrid * 0.85;
      liq = mix(refr, env * 0.85, fres * 0.72) + vec3(1.0) * pow(max(0.0, dot(n, normalize(vec3(0.35, 0.65, 0.7)))), 110.0) * 1.4;
    } else {
      // Iridescent neon viscous slime
      vec3 irid = hsv2rgb(vec3(fract(f * 0.16 + n.x * 0.3 + u_time * 0.08), 0.88, 0.95));
      liq = irid * (0.45 + 0.55 * max(0.0, dot(n, normalize(vec3(0.4, 0.5, 0.8))))) + env * fres * 0.75;
    }
    bg = mix(bg, liq, edge);
  }
  gl_FragColor = vec4(aces(bg), 1.0);
}`;
    const u = { u_style: () => style };
    for (let i = 0; i < N; i++) u['u_b' + i] = () => [blobs[i].x, blobs[i].y, blobs[i].r];
    ctx.shader(frag, { scale: 0.85, uniforms: u });
  });

  /* ================================================================== */
  /* 18. vt_particles — S120 Particle Effects (Chaos ↔ Order Morphing)   */
  /* ================================================================== */
  scene('vt_particles', (ctx) => {
    const C = ctx.canvas2d(), A = ctx.audio;
    let form = 0;
    const pills = VT.pills(ctx, ['星河旋涡', '几何花环', '烟火流萤', '星雪浮尘'], 0, (i) => { form = i; burst(); });
    const pad = VT.pad(A, [50, 57, 62, 69, 74], { gain: 0.042, freq: 950 });
    const lim = VT.limiter(80);

    const COUNT = 1100;
    const pts = Array.from({ length: COUNT }, (_, i) => {
      const r = U.seeded(i * 19 + 13);
      return {
        x: (r() - 0.5) * 800, y: (r() - 0.5) * 500, vx: 0, vy: 0,
        a: r() * U.TAU, rad: Math.sqrt(r()),
        sz: 1.5 + r() * 2.8, h: 185 + r() * 190,
      };
    });

    function burst() {
      pts.forEach((p) => {
        const a = Math.random() * U.TAU, sp = 140 + Math.random() * 260;
        p.vx += Math.cos(a) * sp; p.vy += Math.sin(a) * sp;
      });
      if (A.ok) A.chord([62, 69, 74, 81], { midi: true, strum: 0.02, dur: 0.65, gain: 0.1 });
    }
    ctx.on('up', () => { form = (form + 1) % 4; pills.set(form); burst(); });
    ctx.every(7000, () => { if (!ctx.pointer.down) { form = (form + 1) % 4; pills.set(form); } });

    ctx.onFrame((t, dt) => {
      const g = C.g, w = C.w, h = C.h;
      const { cx, cy } = VT.focus(w, h);
      const R = Math.min(w, h) * 0.34;
      // Soft motion trail fade
      g.fillStyle = 'rgba(5,6,12,0.24)'; g.fillRect(0, 0, w, h);

      const mx = ctx.pointer.x, my = ctx.pointer.y, hold = ctx.pointer.down;
      g.globalCompositeOperation = 'lighter';

      for (let i = 0; i < COUNT; i++) {
        const p = pts[i];
        let tx = cx, ty = cy;
        if (hold) {
          // Holding mouse pulls all particles into an intense glowing orbiting ring!
          const oa = p.a + t * 3.8;
          tx = mx + Math.cos(oa) * (42 + p.rad * 54);
          ty = my + Math.sin(oa) * (42 + p.rad * 54);
        } else if (form === 0) {
          // Spiral Galaxy Vortex
          const arm = (i % 3) * (U.TAU / 3);
          const ang = arm + p.rad * 4.2 + t * 0.48;
          tx = cx + Math.cos(ang) * p.rad * R * 1.25;
          ty = cy + Math.sin(ang) * p.rad * R * 0.92;
        } else if (form === 1) {
          // Crisp Sacred Rose Mandala
          const th = (i / COUNT) * U.TAU * 2 + t * 0.22;
          const rr = R * (0.45 + 0.55 * Math.cos(th * 5)) * (0.85 + 0.15 * Math.sin(p.a + t));
          tx = cx + Math.cos(th) * rr;
          ty = cy + Math.sin(th) * rr;
        } else if (form === 2) {
          // Fireworks Fountain
          const ph = (t * 0.55 + p.rad) % 1;
          const ang = -Math.PI / 2 + (p.a - Math.PI) * 0.45;
          tx = cx + Math.cos(ang) * ph * R * 1.6;
          ty = cy + R * 0.65 + Math.sin(ang) * ph * R * 1.9 + ph * ph * R * 1.2;
        } else {
          // Drifting Snow Spiral
          tx = ((p.a / U.TAU) * w + Math.sin(t * 0.7 + i) * 32 + t * 28) % w;
          ty = ((p.rad * h + t * (45 + p.sz * 18)) % h);
        }

        // Spring pull toward target formation + pointer swirl repulsion when hovering
        const pull = hold ? 8.5 : form === 3 ? 2.2 : 3.6;
        p.vx += (tx - p.x) * pull * dt;
        p.vy += (ty - p.y) * pull * dt;
        if (!hold && ctx.pointer.moved) {
          const dx = p.x - mx, dy = p.y - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < 16000 && d2 > 4) {
            const d = Math.sqrt(d2);
            // Tangential curl swirl around pointer
            p.vx += (-dy / d * 260 + dx / d * 80) * dt;
            p.vy += (dx / d * 260 + dy / d * 80) * dt;
          }
        }
        p.vx *= Math.pow(0.14, dt); p.vy *= Math.pow(0.14, dt);
        const ox = p.x, oy = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt;

        const hue = form === 0 ? 195 + p.rad * 140 : form === 1 ? 35 + (i % 60) * 3 : form === 2 ? 15 + p.rad * 45 : 205;
        g.strokeStyle = `hsla(${hue},95%,72%,0.75)`;
        g.lineWidth = p.sz * 0.85;
        g.beginPath(); g.moveTo(ox, oy); g.lineTo(p.x, p.y); g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      if (hold) {
        lim(() => { if (A.ok) A.tone(540 + Math.random() * 280, { dur: 0.08, release: 0.14, gain: 0.04 }); });
      }
    });
  });

  /* ================================================================== */
  /* 19. vt_fractal — S121 Fractal Visualization (Mandelbrot & Julia)    */
  /* ================================================================== */
  scene('vt_fractal', (ctx) => {
    const A = ctx.audio;
    let julia = 0, zoom = 0.85, autoZoom = true;
    let cx = -0.743643887, cy = 0.131825904; // Seahorse Valley spiral
    const pills = VT.pills(ctx, ['曼德博无限放大', '朱利亚随手变形', '重置视角'], 0, (i) => {
      if (i === 2) { zoom = 0.85; cx = -0.743643887; cy = 0.131825904; autoZoom = true; pills.set(julia); return; }
      julia = i;
    });
    const pad = VT.pad(A, [48, 55, 62, 67, 74], { gain: 0.042, freq: 800 });

    ctx.on('down', (p) => {
      if (julia) return;
      autoZoom = false;
      const aspect = ctx.w / Math.max(1, ctx.h);
      const scale = 2.6 / Math.pow(2, zoom);
      cx += (p.nx - 0.54) * aspect * scale * 0.45;
      cy += (0.5 - p.ny) * scale * 0.45;
      zoom = U.clamp(zoom + 1.15, 0.2, 13.5);
      if (A.ok) A.tone(330 * Math.pow(1.06, zoom), { dur: 0.28, gain: 0.08 });
    });
    ctx.on('wheel', (p, e) => {
      if (julia) return;
      autoZoom = false;
      zoom = U.clamp(zoom + (e.deltaY < 0 ? 0.55 : -0.55), 0.2, 13.5);
    });

    ctx.onFrame((t, dt) => {
      if (!julia && autoZoom) {
        // Smooth breathing infinite zoom staying safely inside crisp float32 precision!
        zoom = 0.8 + 10.6 * (0.5 - 0.5 * Math.cos(t * 0.22));
      }
      if (pad.filter && A.ok) pad.filter.frequency.setTargetAtTime(U.clamp(480 + zoom * 120, 300, 2400), A.now(), 0.2);
    });

    const frag = `
uniform float u_julia, u_zoom;
uniform vec2 u_center;
void main() {
  vec2 p = (v_uv - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0);
  vec2 z, c;
  if (u_julia < 0.5) {
    float sc = 2.6 / pow(2.0, u_zoom);
    c = u_center + p * sc;
    z = vec2(0.0);
  } else {
    z = p * 2.55;
    c = vec2(-0.76 + (u_mouse.x - 0.5) * 0.72 + sin(u_time * 0.35) * 0.06,
              0.14 + (u_mouse.y - 0.5) * 0.72 + cos(u_time * 0.28) * 0.06);
  }
  float iter = 0.0;
  float escaped = 0.0;
  for (int i = 0; i < 96; i++) {
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    float m2 = dot(z, z);
    if (m2 > 256.0) {
      // Smooth continuous escape coloring — zero banding!
      iter = float(i) - log2(max(1.0, log2(m2))) + 4.0;
      escaped = 1.0;
      break;
    }
  }
  vec3 col = vec3(0.015, 0.016, 0.028);
  if (escaped > 0.5) {
    float tCol = iter * 0.045 + u_time * 0.04;
    col = palette(tCol, vec3(0.42, 0.38, 0.52), vec3(0.48, 0.42, 0.46), vec3(1.0, 1.0, 1.0), vec3(0.05, 0.24, 0.56));
    col *= smoothstep(0.0, 6.0, iter);
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
    ctx.shader(frag, { scale: 0.85, uniforms: { u_julia: () => julia, u_zoom: () => zoom, u_center: () => [cx, cy] } });
  });

  /* ================================================================== */
  /* 20. vt_kaleidoscope — S122 Kaleidoscopic Patterns                   */
  /* ================================================================== */
  scene('vt_kaleidoscope', (ctx) => {
    const A = ctx.audio;
    const foldsArr = [6, 8, 12, 16];
    let folds = 12, spin = 0, spinVel = 0.22;
    VT.pills(ctx, ['6 折镜', '8 折镜', '12 折镜', '16 折镜'], 2, (i) => { folds = foldsArr[i]; spinVel += 0.6; });
    VT.pad(A, [55, 62, 67, 71, 74], { gain: 0.04, freq: 1050 });
    const lim = VT.limiter(90);
    const glock = [74, 78, 81, 83, 86, 90];

    ctx.on('move', (p) => {
      if (Math.abs(p.vx) > 2) {
        spinVel = U.clamp(spinVel + p.vx * 0.008, -2.5, 2.5);
        lim(() => { if (A.ok && Math.abs(p.vx) > 6) A.tone(A.mtof(U.pick(glock)), { type: 'sine', dur: 0.16, release: 0.3, gain: 0.045 }); });
      }
    });
    ctx.on('down', () => {
      spinVel += 1.6;
      if (A.ok) A.chord([74, 78, 81, 86], { midi: true, strum: 0.025, dur: 0.4, gain: 0.09 });
    });
    ctx.onFrame((t, dt) => {
      spin += spinVel * dt;
      spinVel += (0.22 - spinVel) * Math.min(1, dt * 1.4);
    });

    const frag = `
uniform float u_folds, u_spin;
void main() {
  vec2 p = (v_uv - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0);
  float r = length(p);
  float a = atan(p.y, p.x) + u_spin * 0.45;
  // Mirror-fold polar wedge N times!
  float seg = TAU / u_folds;
  a = mod(a, seg);
  a = abs(a - seg * 0.5);
  vec2 q = vec2(cos(a), sin(a)) * r;

  // Tumbling luminous jewel & stained-glass chamber inside wedge
  vec2 drift = vec2(u_spin * 0.55, u_time * 0.25 + (u_mouse.y - 0.5) * 1.2);
  vec3 col = vec3(0.015, 0.014, 0.025);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 k = q * (3.2 + fi * 0.9) + vec2(sin(drift.x + fi * 1.7), cos(drift.y + fi * 1.3)) * 0.7;
    vec2 cell = fract(k) - 0.5;
    float d = max(abs(cell.x) * 0.86 + abs(cell.y) * 0.5, abs(cell.y));
    float shard = smoothstep(0.32, 0.06, d);
    float rim = smoothstep(0.035, 0.005, abs(d - 0.28));
    vec3 jewel = hsv2rgb(vec3(fract(fi * 0.17 + r * 0.45 + u_spin * 0.06), 0.88, 0.95));
    col += jewel * shard * 0.34 + vec3(1.0, 0.92, 0.72) * rim * 0.28;
  }
  // Delicate brass circular kaleidoscope eyepiece vignette
  float mask = smoothstep(0.54, 0.47, r);
  float brass = smoothstep(0.018, 0.004, abs(r - 0.49));
  col = col * mask + vec3(0.86, 0.72, 0.44) * brass * 0.75;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
    ctx.shader(frag, { uniforms: { u_folds: () => folds, u_spin: () => spin } });
  });

  /* ================================================================== */
  /* 21. vt_glassmorphism — S123 Frosted Glass UI Cards over Aurora Orbs */
  /* ================================================================== */
  scene('vt_glassmorphism', (ctx) => {
    const C = ctx.canvas2d(), A = ctx.audio;
    VT.baseCss(ctx);
    ctx.css(`
.vt_glass_card{position:absolute;border-radius:22px;padding:18px 20px;color:#fff;cursor:grab;user-select:none;transition:box-shadow .25s,backdrop-filter .3s,background .3s;z-index:5;overflow:hidden}
.vt_glass_card:active{cursor:grabbing;box-shadow:0 24px 60px rgba(0,0,0,.55)}
.vt_glass_card h4{margin:0 0 6px;font:600 15px/1.2 "PingFang SC",system-ui;letter-spacing:.05em}
.vt_glass_card p{margin:0;font:400 12px/1.6 "PingFang SC",system-ui;opacity:.82}
.vt_glass_bar{height:6px;border-radius:99px;background:rgba(255,255,255,.2);margin-top:12px;overflow:hidden}
.vt_glass_bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#8ef7ff,#ffd28f)}
.vt_glass_dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#8ef7d4;margin-right:6px;box-shadow:0 0 10px #8ef7d4}
`);
    let blurLvl = 0; // 0 = balanced frosted, 1 = heavy blur, 2 = OFF comparison!
    const cards = [];

    function applyGlassStyle() {
      cards.forEach((c) => {
        if (blurLvl === 0) {
          c.el.style.background = 'linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.06))';
          c.el.style.backdropFilter = c.el.style.webkitBackdropFilter = 'blur(20px) saturate(1.55)';
          c.el.style.border = '1px solid rgba(255,255,255,0.34)';
          c.el.style.boxShadow = '0 16px 40px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.45)';
        } else if (blurLvl === 1) {
          c.el.style.background = 'linear-gradient(135deg,rgba(255,255,255,0.28),rgba(255,255,255,0.12))';
          c.el.style.backdropFilter = c.el.style.webkitBackdropFilter = 'blur(40px) saturate(1.8)';
          c.el.style.border = '1px solid rgba(255,255,255,0.48)';
          c.el.style.boxShadow = '0 20px 50px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.6)';
        } else {
          c.el.style.background = 'rgba(20,22,30,0.35)';
          c.el.style.backdropFilter = c.el.style.webkitBackdropFilter = 'none';
          c.el.style.border = '1px solid rgba(255,255,255,0.16)';
          c.el.style.boxShadow = '0 8px 20px rgba(0,0,0,0.25)';
        }
      });
    }

    VT.pills(ctx, ['标准玻璃拟态', '强磨砂透光', '关闭模糊(对比)'], 0, (i) => { blurLvl = i; applyGlassStyle(); });
    VT.pad(A, [53, 60, 65, 69, 72], { gain: 0.036, freq: 880 });

    const defs = [
      { x: 0.42, y: 0.24, w: 248, title: '氛围光照 · 78%', body: '拖动卡片滑过彩球，细看毛玻璃边缘与背透光晕。', bar: 78 },
      { x: 0.62, y: 0.44, w: 236, title: '前后层次 · Depth 2', body: '半透明 + 背景模糊 + 1px 高光细边框营造轻盈悬浮感。', bar: 58 },
      { x: 0.26, y: 0.36, w: 204, title: '可读性平衡', body: '背景过亮或模糊不足时，文字对比度会明显下降。', bar: 92 },
    ];
    let drag = null;
    defs.forEach((d) => {
      const el = document.createElement('div');
      el.className = 'vt_glass_card';
      el.style.width = d.w + 'px';
      el.innerHTML = `<h4><span class="vt_glass_dot"></span>${d.title}</h4><p>${d.body}</p><div class="vt_glass_bar"><i style="width:${d.bar}%"></i></div>`;
      const sw = ctx.w || 1200, sh = ctx.h || 720;
      const item = {
        el,
        x: U.clamp(d.x * sw, 16, Math.max(16, sw - d.w - 16)),
        y: U.clamp(d.y * sh, 120, Math.max(120, sh - 150)),
      };
      el.style.left = item.x + 'px'; el.style.top = item.y + 'px';
      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        drag = { item, ox: e.clientX - item.x, oy: e.clientY - item.y };
        cards.forEach((c) => { c.el.style.zIndex = 5; });
        el.style.zIndex = 8;
        if (A.ok) A.tone(680, { type: 'sine', dur: 0.05, release: 0.08, gain: 0.07 });
      });
      ctx.el.appendChild(el);
      cards.push(item);
    });
    applyGlassStyle();

    ctx.on('move', (p, e) => {
      if (!drag) return;
      drag.item.x = U.clamp(e.clientX - drag.ox, 16, Math.max(16, ctx.w - 250));
      drag.item.y = U.clamp(e.clientY - drag.oy, 118, Math.max(118, ctx.h - 140));
      drag.item.el.style.left = drag.item.x + 'px';
      drag.item.el.style.top = drag.item.y + 'px';
    });
    ctx.on('up', () => {
      if (drag && A.ok) A.tone(520, { type: 'sine', dur: 0.05, release: 0.08, gain: 0.05 });
      drag = null;
    });

    const orbs = [
      { h: 332, r: 170, sx: 0.55, sy: 0.42, fx: 0.45, fy: 0.35 },
      { h: 196, r: 195, sx: 0.48, sy: 0.55, fx: 0.32, fy: 0.48 },
      { h: 36, r: 155, sx: 0.68, sy: 0.34, fx: 0.52, fy: 0.28 },
      { h: 268, r: 185, sx: 0.35, sy: 0.44, fx: 0.38, fy: 0.41 },
    ];

    ctx.onFrame((t) => {
      const g = C.g, w = C.w, h = C.h;
      g.fillStyle = '#090913'; g.fillRect(0, 0, w, h);
      // Vivid crisp luminous spheres & geometric rings gliding behind the frosted glass!
      orbs.forEach((o, i) => {
        const ox = w * (o.sx + Math.sin(t * o.fx + i * 1.7) * 0.22);
        const oy = h * (o.sy + Math.cos(t * o.fy + i * 2.1) * 0.18);
        const gr = g.createRadialGradient(ox - o.r * 0.25, oy - o.r * 0.25, 10, ox, oy, o.r);
        gr.addColorStop(0, `hsla(${o.h},95%,74%,0.95)`);
        gr.addColorStop(0.6, `hsla(${o.h},90%,52%,0.65)`);
        gr.addColorStop(1, `hsla(${o.h},88%,42%,0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(ox, oy, o.r, 0, U.TAU); g.fill();
      });
      // Crisp bright diagonal light ribbons so the frosted blur transition is extra unmistakable!
      g.strokeStyle = 'rgba(255,240,210,0.45)'; g.lineWidth = 3;
      g.beginPath(); g.arc(w * 0.56, h * 0.44, Math.min(w, h) * 0.27, 0, U.TAU); g.stroke();
      g.strokeStyle = 'rgba(120,240,255,0.38)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(w * 0.2, h * 0.2); g.lineTo(w * 0.85, h * 0.78); g.stroke();
    });
  });

  /* ================================================================== */
  /* 22. vt_moire — S124 Moire Patterns (Visual + Acoustic Beating!)     */
  /* ================================================================== */
  scene('vt_moire', (ctx) => {
    const A = ctx.audio;
    let kind = 0;
    VT.pills(ctx, ['同心圆环栅', '平行细栅', '放射星线'], 0, (i) => { kind = i; });
    // Acoustic Moire beating: two gentle pure sines detuned proportionally to visual offset!
    const osc1 = A.ok ? A.osc('sine', 220, { gain: 0.028, attack: 1.0 }) : null;
    const osc2 = A.ok ? A.osc('sine', 221.6, { gain: 0.028, attack: 1.0 }) : null;

    ctx.onFrame((t) => {
      if (osc2 && A.ok) {
        const off = ctx.pointer.moved ? Math.hypot(ctx.pointer.nx - 0.5, ctx.pointer.ny - 0.5) : 0.14 + 0.1 * Math.sin(t * 0.6);
        osc2.osc.frequency.setTargetAtTime(U.clamp(220 + 0.6 + off * 7.5, 220, 232), A.now(), 0.12);
      }
    });

    const frag = `
uniform float u_kind;
void main() {
  vec2 p = (v_uv - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0);
  vec2 d = (u_mouse - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0) * 0.24;
  if (length(u_mouse - 0.5) < 0.002) d = vec2(sin(u_time * 0.55) * 0.09, cos(u_time * 0.42) * 0.06);
  float ang = d.x * 0.55 + sin(u_time * 0.35) * 0.04;
  float ca = cos(ang), sa = sin(ang);
  vec2 p2 = mat2(ca, -sa, sa, ca) * (p - d);

  float g1 = 0.0, g2 = 0.0;
  if (u_kind < 0.5) {
    // Overlapping concentric fine rings
    g1 = 0.5 + 0.5 * sin(length(p) * 195.0);
    g2 = 0.5 + 0.5 * sin(length(p - d) * 195.0);
  } else if (u_kind < 1.5) {
    // Slightly rotated fine parallel line gratings
    g1 = 0.5 + 0.5 * sin(p.x * 185.0);
    g2 = 0.5 + 0.5 * sin(p2.x * 185.0);
  } else {
    // Radial starburst interference
    g1 = 0.5 + 0.5 * sin(atan(p.y, p.x + 1e-5) * 64.0);
    g2 = 0.5 + 0.5 * sin(atan(p2.y, p2.x + 1e-5) * 64.0);
  }
  float moire = g1 * g2;
  // Refined comfortable cool silver-cyan luminance (avoids eye-piercing harsh strobe!)
  vec3 c0 = vec3(0.035, 0.042, 0.062);
  vec3 c1 = vec3(0.72, 0.86, 0.94);
  vec3 c2 = vec3(0.96, 0.80, 0.56);
  vec3 col = mix(c0, mix(c1, c2, smoothstep(0.0, 0.7, length(p))), moire);
  gl_FragColor = vec4(col, 1.0);
}`;
    ctx.shader(frag, { uniforms: { u_kind: () => kind } });
  });

  /* ================================================================== */
  /* 23. vt_bloom — S125 Bloom (Split-Screen A/B + Intensity Presets)    */
  /* ================================================================== */
  scene('vt_bloom', (ctx) => {
    const A = ctx.audio;
    let level = 0; // 0 = tasteful bloom, 1 = dreamy intense, 2 = excessive washout (honors 辨析!)
    const sp = VT.split(ctx, {
      left: '无辉光 · 干涩切边<small>亮区边界生硬，缺乏发光感</small>',
      right: '辉光 Bloom · 柔和光雾<small>亮部向外泛出氤氲光晕</small>',
    });
    VT.pills(ctx, ['适度辉光', '梦幻强辉光', '过量泛糊(辨析)'], 0, (i) => { level = i; }, { top: 132 });
    VT.pad(A, [52, 59, 64, 71, 76], { gain: 0.042, freq: 920 });
    ctx.on('down', (p) => {
      if (A.ok) A.tone(660 + p.nx * 360, { type: 'sine', dur: 0.35, release: 0.5, gain: 0.09, pan: U.clamp(p.nx * 2 - 1, -0.8, 0.8) });
    });

    const frag = `
uniform float u_split, u_lvl;
void main() {
  vec2 p = (v_uv - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0);
  float isR = step(u_split, v_uv.x);
  vec3 bg = vec3(0.014, 0.016, 0.028);

  // Luminous geometric filaments, neon rings, and drifting firefly sparks
  float r = length(p);
  float dRing1 = abs(r - 0.22);
  float dRing2 = abs(length(p - vec2(0.18, 0.11)) - 0.10);
  float dBar = max(abs(p.x + 0.24) - 0.008, abs(p.y + 0.02) - 0.22);

  // Hard crisp geometric cores (both sides share exact same light emitters!)
  vec3 core = vec3(0.0);
  core += vec3(1.0, 0.82, 0.42) * smoothstep(0.009, 0.002, dRing1);
  core += vec3(0.32, 0.94, 1.0) * smoothstep(0.008, 0.002, dRing2);
  core += vec3(1.0, 0.34, 0.66) * smoothstep(0.006, 0.0, dBar);

  // Multi-radius optical Bloom aura (exponential wide + mid + tight kernels!)
  float bScale = u_lvl < 0.5 ? 1.0 : (u_lvl < 1.5 ? 1.85 : 3.4);
  float spread = u_lvl < 1.5 ? 1.0 : 0.45;
  vec3 aura = vec3(0.0);
  aura += vec3(1.0, 0.68, 0.24) * (exp(-dRing1 * 22.0 * spread) * 0.65 + exp(-dRing1 * 6.5 * spread) * 0.32) * bScale;
  aura += vec3(0.22, 0.82, 1.0) * (exp(-dRing2 * 24.0 * spread) * 0.65 + exp(-dRing2 * 7.0 * spread) * 0.30) * bScale;
  aura += vec3(1.0, 0.24, 0.58) * (exp(-max(0.0, dBar) * 20.0 * spread) * 0.62 + exp(-max(0.0, dBar) * 6.0 * spread) * 0.28) * bScale;

  // Floating starlight & click fireflies
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    vec2 sp = vec2(sin(fi * 1.9 + u_time * 0.45) * 0.44, cos(fi * 2.3 + u_time * 0.38) * 0.28);
    float ds = length(p - sp);
    vec3 sc = hsv2rgb(vec3(fract(fi * 0.14 + 0.08), 0.72, 1.0));
    core += sc * smoothstep(0.011, 0.003, ds);
    aura += sc * (exp(-ds * 28.0 * spread) * 0.5 + exp(-ds * 8.0 * spread) * 0.22) * bScale;
  }
  if (u_click.z > 0.0 && u_click.z < 3.0) {
    vec2 cp = (u_click.xy - vec2(0.54, 0.5)) * vec2(u_res.x / u_res.y, 1.0);
    float fade = 1.0 - u_click.z / 3.0;
    float dc = length(p - cp);
    core += vec3(1.0, 0.95, 0.75) * smoothstep(0.016, 0.004, dc) * fade;
    aura += vec3(1.0, 0.85, 0.45) * exp(-dc * 12.0 * spread) * fade * 1.2 * bScale;
  }

  vec3 col = bg + core + aura * isR;
  if (isR > 0.5 && u_lvl > 1.5) {
    // Excessive bloom deliberately washes out contrast & blurs fine details (honoring 辨析)
    col = mix(col, vec3(0.95, 0.92, 0.96), clamp(length(aura) * 0.14, 0.0, 0.68));
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
    ctx.shader(frag, { uniforms: { u_split: () => sp.v, u_lvl: () => level } });
  });

  /* ================================================================== */
  /* Complete 61-Entry Mapping (S061–S099, S103–S107, S111–S127)         */
  /* ================================================================== */
  map({
    // 显示与沉浸技术 (21)
    S061: { scene: 'vt_stereo3d',      p: { mode: 'auto' },         hint: '左右轻移视线，感受裸眼出屏与视区' },
    S062: { scene: 'vt_anamorph',      p: { mode: 'billboard' },    hint: '拖动切换视角，看巨鲸从拐角冲出' },
    S063: { scene: 'vt_stereo3d',      p: { mode: 'lightfield' },   hint: '左右移动绕着看，观察立体侧面细节' },
    S064: { scene: 'vt_display_color', p: { mode: 0 },              hint: '左右拖动分割线，对比高光与暗部层次' },
    S065: { scene: 'vt_display_color', p: { mode: 1 },              hint: '拖动对比线，顶部切换不同明暗场景' },
    S066: { scene: 'vt_display_color', p: { mode: 2 },              hint: '左右拖动对比窄色域与广色域鲜活度' },
    S067: { scene: 'vt_display_color', p: { mode: 3 },              hint: '拖动分割线并移动光斑，看色阶平滑度' },
    S068: { scene: 'vt_display_color', p: { mode: 4 },              hint: '拖动对比纯黑自发光，点击放星火' },
    S069: { scene: 'vt_display_color', p: { mode: 5 },              hint: '左右拖动分割线，看亮物从深黑浮出' },
    S070: { scene: 'vt_display_color', p: { mode: 6 },              hint: '拖动分割线，按住开启放大镜细看纹路' },
    S071: { scene: 'vt_motion_tech',   p: { mode: 'vrr' },          hint: '拖动对比撕裂与同步，上下调帧率' },
    S072: { scene: 'vt_motion_tech',   p: { mode: 'hfr' },          hint: '快速左右划过屏幕，感受跟手顺滑度' },
    S073: { scene: 'vt_motion_tech',   p: { mode: 'clarity' },      hint: '拖动对比运动拖影与清晰字迹，上下变速' },
    S074: { scene: 'vt_display_color', p: { mode: 7 },              hint: '拖动对比镜面眩光，移动鼠标改变反光角' },
    S075: { scene: 'vt_cinema_frame',  p: { mode: 'imax' },         hint: '点击切换普通厅与IMAX巨幕包围感' },
    S076: { scene: 'vt_cinema_frame',  p: { mode: 'aspect' },       hint: '上下拖动或点击，拉开上下扩展画幅' },
    S077: { scene: 'vt_projection',    p: { mode: 'mapping' },      hint: '点击释放光波，顶部按钮切换建筑秀' },
    S078: { scene: 'vt_projection',    p: { mode: 'cave' },         hint: '移动视线环顾多面墙，点击激起流光' },
    S079: { scene: 'vt_projection',    p: { mode: 'dome' },         hint: '移动仰望穹顶星空，按住加速穿越星云' },
    S080: { scene: 'vt_light_art',     p: { mode: 'interactive' },  hint: '移动穿过光柱阵列，点击触发全场波纹' },
    S081: { scene: 'vt_light_art',     p: { mode: 'sculpture' },    hint: '移动环绕光雕塑，按住穿行光之内部' },

    // 动态艺术与视觉语言 (23)
    S082: { scene: 'vt_illusion_art',    p: { mode: 'opart' },        hint: '凝视静止图案的流动，移动微调波心' },
    S083: { scene: 'vt_illusion_art',    p: { mode: 'trompe' },       hint: '移动灯光看立体影，点击倾斜揭秘平面' },
    S084: { scene: 'vt_anamorph',        p: { mode: 'anamorphosis' }, hint: '向金色圆环移动视角，让乱片瞬间成形' },
    S085: { scene: 'vt_illusion_art',    p: { mode: 'kinetic' },      hint: '拂过屏幕吹起微风，驱动机械雕塑波浪' },
    S086: { scene: 'vt_min_max',         p: { mode: 'minimal' },      hint: '轻移光线观阴影，点击听静谧余韵' },
    S087: { scene: 'vt_surreal_collage', p: { mode: 'surreal' },      hint: '移动引动梦境之眼，点击翻转重力昼夜' },
    S088: { scene: 'vt_surreal_collage', p: { mode: 'collage' },      hint: '拖动拼贴素材自由重组，或点击换构图' },
    S089: { scene: 'vt_anim_12',         p: { principle: 'squash' },       hint: '对比左右弹跳，点击触发强力压缩反弹' },
    S090: { scene: 'vt_anim_12',         p: { principle: 'ease' },         hint: '对比匀速与缓动间距点，点击重播' },
    S091: { scene: 'vt_anim_12',         p: { principle: 'arcs' },         hint: '对比折线与自然弧线轨迹，点击跃动' },
    S092: { scene: 'vt_anim_12',         p: { principle: 'anticipation' }, hint: '点击触发起跳，感受蓄势带来的期待' },
    S093: { scene: 'vt_anim_12',         p: { principle: 'follow' },       hint: '点击急停转向，观察光尾的自然余韵' },
    S094: { scene: 'vt_anim_12',         p: { principle: 'overlap' },      hint: '对比机械同步与各部位错时律动' },
    S095: { scene: 'vt_anim_12',         p: { principle: 'timing' },       hint: '切换轻重节奏预设，点击感受间隔力量' },
    S096: { scene: 'vt_anim_12',         p: { principle: 'exaggeration' }, hint: '点击触发惊喜跳跃，对比克制与夸张' },
    S097: { scene: 'vt_anim_12',         p: { principle: 'secondary' },    hint: '观察主跳跃外的小帽与天线细节奖励' },
    S098: { scene: 'vt_loop_cinema',     p: { mode: 'loop' },         hint: '凝视零接缝循环，可切换对比跳接感' },
    S099: { scene: 'vt_loop_cinema',     p: { mode: 'cinemagraph' },  hint: '凝视静止照片里的热气微动，点击轻拂' },
    S103: { scene: 'vt_min_max',         p: { mode: 'maximal' },      hint: '移动探索繁复纹样细节，点击叠新纹饰' },
    S104: { scene: 'vt_neon_world',      p: { mode: 'cyberpunk' },    hint: '移动巡航霓虹雨城，点击切换探照光束' },
    S105: { scene: 'vt_neon_world',      p: { mode: 'neonrain' },     hint: '划过积水激起霓虹涟漪，点击落大雨滴' },
    S106: { scene: 'vt_retro_world',     p: { mode: 'vaporwave' },    hint: '滑动摇曳落日网格，点击奏复古和弦' },
    S107: { scene: 'vt_retro_world',     p: { mode: 'retrofuture' },  hint: '移动漫游复古未来城，点击发射银火箭' },

    // 材质与程序视觉 (17)
    S111: { scene: 'vt_optics',        p: { mode: 'specular' },   hint: '移动光源，看镜面亮带沿曲面丝滑游走' },
    S112: { scene: 'vt_optics',        p: { mode: 'refraction' }, hint: '拖动玻璃球滑过背景，观察折射弯折' },
    S113: { scene: 'vt_optics',        p: { mode: 'diamond' },    hint: '转动钻石，捕捉切面闪出的七彩火彩' },
    S114: { scene: 'vt_surface',       p: { mode: 'pearl' },      hint: '轻移光照，感受珠层温润细腻的晕彩' },
    S115: { scene: 'vt_surface',       p: { mode: 'metallic' },   hint: '移动环境光，切换镜面与哑光金属光泽' },
    S116: { scene: 'vt_optics',        p: { mode: 'sss' },        hint: '把光源移到物体背后，看边缘透光散射' },
    S117: { scene: 'vt_surface',       p: { mode: 'pbr' },        hint: '移动光源，看四种材质统一的光学响应' },
    S118: { scene: 'vt_optics',        p: { mode: 'raytrace' },   hint: '移动镜头看镜球互映，顶部可开关光追' },
    S119: { scene: 'vt_fluid',         p: {},                     hint: '滑动牵引融合液滴，点击溅开流珠' },
    S120: { scene: 'vt_particles',     p: {},                     hint: '按住引力聚集粒子，松开炸裂重组形态' },
    S121: { scene: 'vt_fractal',       p: {},                     hint: '点击或滚轮放大分形，顶部切朱利亚集' },
    S122: { scene: 'vt_kaleidoscope',  p: {},                     hint: '移动翻滚万花筒，顶部切换镜面折数' },
    S123: { scene: 'vt_glassmorphism', p: {},                     hint: '拖动玻璃卡片滑过光球，感受透光层次' },
    S124: { scene: 'vt_moire',         p: {},                     hint: '微移错动细栅，看巨幅摩尔波纹涌动' },
    S125: { scene: 'vt_bloom',         p: {},                     hint: '左右拖动对比辉光光雾，点击放流萤' },
    S126: { scene: 'vt_surface',       p: { mode: 'velvet' },     hint: '移动掠射光，抚摸绒布折痕的柔亮边缘' },
    S127: { scene: 'vt_surface',       p: { mode: 'aniso' },      hint: '转动光源，看拉丝金属独特的扇形高光' },
  });
})();
