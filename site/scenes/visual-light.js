/* =========================================================================
 * Sensy · 视觉 — 自然光影 / 色彩与构图   (prefix: vl_)
 * S001–S060, S100, S101, S102, S108, S109, S110
 * ========================================================================= */
(function () {
  'use strict';
  const { scene, map } = Sensy;
  const U = Sensy.util;
  const TAU = Math.PI * 2;

  /* ------------------------------------------------------------------ */
  /* shared helpers                                                       */
  /* ------------------------------------------------------------------ */
  const CSS0 = `
.vl_bar{position:absolute;top:66px;left:50%;transform:translateX(-50%);display:flex;gap:3px;padding:4px;border-radius:999px;background:rgba(10,10,14,.5);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.13);z-index:6;white-space:nowrap;font-family:system-ui,-apple-system,"PingFang SC",sans-serif}
.vl_bar button{all:unset;cursor:pointer;padding:7px 14px;border-radius:999px;font-size:12px;color:rgba(255,255,255,.72);letter-spacing:.06em;transition:background .25s,color .25s}
.vl_bar button:hover{color:#fff}
.vl_bar button.on{background:rgba(255,255,255,.9);color:#121214}
.vl_tag{position:absolute;font-size:12px;letter-spacing:.16em;color:rgba(255,255,255,.85);text-shadow:0 1px 8px rgba(0,0,0,.85);pointer-events:none;transition:opacity .5s;white-space:nowrap;font-family:system-ui,-apple-system,"PingFang SC",sans-serif}
.vl_read{position:absolute;top:118px;right:30px;text-align:right;font-size:11px;letter-spacing:.16em;color:rgba(255,255,255,.7);text-shadow:0 1px 8px rgba(0,0,0,.8);pointer-events:none;font-variant-numeric:tabular-nums;font-family:system-ui,-apple-system,"PingFang SC",sans-serif}
.vl_read b{display:block;font-size:22px;font-weight:300;letter-spacing:.05em;color:#fff;margin-top:5px}
`;
  function base(ctx) { if (!ctx._vl) { ctx._vl = 1; ctx.css(CSS0); } }
  /** segmented toggle bar. returns {i, set(i)} */
  function bar(ctx, labels, init, cb) {
    base(ctx);
    const el = document.createElement('div'); el.className = 'vl_bar';
    const st = { i: init || 0, el };
    const btns = labels.map((l, k) => {
      const b = document.createElement('button'); b.textContent = l;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
      b.addEventListener('click', (e) => { e.stopPropagation(); st.set(k, true); });
      el.appendChild(b); return b;
    });
    st.set = (k, user) => { st.i = k; btns.forEach((b, j) => b.classList.toggle('on', j === k)); if (user && cb) cb(k); };
    st.set(st.i, false);
    ctx.el.appendChild(el);
    return st;
  }
  function readout(ctx) {
    base(ctx);
    const el = document.createElement('div'); el.className = 'vl_read'; ctx.el.appendChild(el);
    let last = '';
    return { el, set(s) { if (s !== last) { el.innerHTML = s; last = s; } } };
  }
  function tag(ctx, text) {
    base(ctx);
    const el = document.createElement('div'); el.className = 'vl_tag'; el.textContent = text; ctx.el.appendChild(el);
    return {
      el, at(x, y, align) { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.transform = align === 'c' ? 'translate(-50%,-50%)' : align === 'r' ? 'translate(-100%,-50%)' : 'translate(0,-50%)'; },
      op(o) { el.style.opacity = o; }, text(t) { el.textContent = t; },
    };
  }
  /** pointer-hold tracker that ignores UI */
  function holder(ctx) {
    const h = { on: false, k: 0, t0: 0 };
    ctx.on('down', () => { h.on = true; h.t0 = ctx.t; });
    ctx.on('up', () => { h.on = false; });
    return h;
  }
  const hex = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255); };
  function hsl2rgb(h, s, l) { h = ((h % 360) + 360) % 360 / 360; const f = (n) => { const k = (n + h * 12) % 12; const a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
  const hslc = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${(s * 100).toFixed(1)}%,${(l * 100).toFixed(1)}%,${a})`;
  const rgbc = (c, a = 1) => `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a})`;
  const throttle = (ms) => { let last = 0; return () => { const n = performance.now(); if (n - last > ms) { last = n; return true; } return false; }; };

  /* audio helpers (all no-op when audio unavailable) */
  function wet(A, sec = 3, w = 0.35) { if (!A.ok) return null; const b = A.gain(1); const rv = A.reverb(sec, 2.4, w); b.connect(rv); return b; }
  function pad(A, midis, o = {}) {
    if (!A.ok) return { set() {}, stop() {}, gain() {} };
    const out = A.gain(o.gain ?? 0.05, o.dest || A.out);
    const f = A.filter('lowpass', o.cut || 900, o.q || 0.6, out);
    const oscs = [];
    midis.forEach((m) => {
      [-1, 1].forEach((s) => oscs.push(A.osc(o.type || 'sawtooth', A.mtof(m), { gain: 0.5 / midis.length, detune: s * (o.det ?? 7), attack: o.attack ?? 2, dest: f })));
    });
    if (o.lfo) A.lfo(f.frequency, o.lfo, (o.cut || 900) * 0.35);
    return {
      f, out, oscs,
      set(cut, tc = 0.3) { f.frequency.setTargetAtTime(cut, A.now(), tc); },
      gain(v, tc = 0.4) { out.gain.setTargetAtTime(v, A.now(), tc); },
      notes(ms, tc = 0.6) { ms.forEach((m, i) => { const fr = A.mtof(m); if (oscs[i * 2]) { oscs[i * 2].osc.frequency.setTargetAtTime(fr, A.now(), tc); oscs[i * 2 + 1].osc.frequency.setTargetAtTime(fr, A.now(), tc); } }); },
      stop() { oscs.forEach((x) => x.stop(1)); },
    };
  }
  function bed(A, type, gain, freq, filter = 'lowpass', q = 0.7) { if (!A.ok) return { gain: { gain: { setTargetAtTime() {} } }, filter: null, stop() {} }; return A.noise(type, { gain, filter, freq, q }); }
  function bell(A, midi, o = {}) { if (!A.ok) return; const f = A.mtof(midi); A.tone(f, { type: 'sine', dur: o.dur ?? 0.05, release: o.rel ?? 1.6, gain: o.gain ?? 0.08, pan: o.pan, dest: o.dest, when: o.when }); A.tone(f * 2.01, { type: 'sine', dur: 0.03, release: (o.rel ?? 1.6) * 0.5, gain: (o.gain ?? 0.08) * 0.3, pan: o.pan, dest: o.dest, when: o.when }); }
  /** consonance meter: r=1 pure fifth, r=0 beating/uneasy */
  function harmony(A, root, dest, g = 0.05) {
    if (!A.ok) return { set() {} };
    const d = dest || A.out;
    const lp = A.filter('lowpass', 1400, 0.5, d);
    const o1 = A.osc('triangle', A.mtof(root), { gain: g, attack: 1.5, dest: lp });
    const o2 = A.osc('sine', A.mtof(root + 7), { gain: g * 0.8, attack: 1.5, dest: lp });
    const o3 = A.osc('sine', A.mtof(root + 16), { gain: g * 0.45, attack: 1.5, dest: lp });
    return { set(r) { const det = (1 - r) * 48; o2.osc.detune.setTargetAtTime(det, A.now(), 0.15); o3.osc.detune.setTargetAtTime(-det * 1.3, A.now(), 0.15); } };
  }
  /** soft 2D glow sprite cache */
  const spriteCache = {};
  function glowSprite(color, size = 64, hard = 0) {
    const k = color + size + hard; if (spriteCache[k]) return spriteCache[k];
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, color); gr.addColorStop(hard, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, size, size); spriteCache[k] = c; return c;
  }

  /* ================================================================== */
  /* vl_sky — golden hour / blue hour / twilight                          */
  /* ================================================================== */
  const SKY_FRAG = `
uniform float u_e; uniform float u_mode; uniform float u_sx;
const float H = 0.40;
float fieldTop(float x){ return 0.25 + 0.045*sin(x*3.1+0.6) + 0.02*sin(x*7.3+1.0); }
vec3 warmC(float e){ vec3 w = mix(vec3(.85,.22,.07), vec3(1.,.6,.28), smoothstep(-2.,6.,e)); return mix(w, vec3(1.,.93,.82), smoothstep(10.,26.,e)); }
vec3 sky(vec2 uv, float asp, float e){
  float alt = clamp((uv.y-H)/(1.-H),0.,1.);
  vec2 q = vec2(uv.x*asp, uv.y);
  vec2 sp = vec2(u_sx*asp, H + e*0.014);
  float dS = length(q-sp); float dx = abs(q.x-sp.x);
  float day = smoothstep(-1.,16.,e);
  float tw = smoothstep(-18.,-4.,e);
  vec3 zen = mix(vec3(.004,.006,.018), vec3(.03,.06,.20), tw);
  zen = mix(zen, vec3(.14,.30,.66), day);
  vec3 hor = mix(vec3(.01,.014,.03), vec3(.17,.24,.50), smoothstep(-15.,-5.,e));
  hor = mix(hor, vec3(.60,.70,.84), day);
  vec3 warm = warmC(e);
  float wamt = smoothstep(-13.,-1.,e) * (1.-0.7*smoothstep(10.,30.,e));
  float band = exp(-alt*mix(9.,3.5,smoothstep(-6.,5.,e)));
  hor = mix(hor, warm, clamp(wamt*(0.3+0.7*exp(-dx*1.0)),0.,1.));
  vec3 c = mix(hor, zen, pow(alt, mix(.32,.55,day)));
  c = mix(c, warm*1.05, clamp(wamt*band*0.55*exp(-dx*0.7),0.,1.));
  // purple band above warm in deep twilight
  c += vec3(.10,.03,.12)*exp(-pow((alt-0.18)*6.,2.))*smoothstep(-10.,-2.,e)*(1.-smoothstep(-2.,6.,e));
  float g = exp(-dS*4.5)*0.45*smoothstep(-8.,0.,e) + exp(-dS*20.)*0.9*smoothstep(-3.,1.,e);
  c += warm*g;
  // stars
  vec2 sc = q*vec2(150.); vec2 id = floor(sc); float h = hash(id);
  if(h>0.982){ vec2 f = fract(sc)-0.5; float s = smoothstep(0.12,0.0,length(f)); float tws = 0.6+0.4*sin(u_time*(2.+h*5.)+h*40.);
    c += vec3(.8,.85,1.)*s*tws*(1.-tw)*(1.-day)*smoothstep(0.02,0.25,alt)*1.6; }
  // thin clouds lit from below
  float cl = fbm(vec2(q.x*1.6 + u_time*0.006, q.y*6.0));
  float cm = smoothstep(.55,.8,cl)*smoothstep(0.02,0.25,alt)*(1.-smoothstep(0.55,0.9,alt));
  vec3 clc = mix(vec3(.02,.02,.04), warm*1.2*exp(-dx*0.6) + vec3(.25,.12,.22)*0.3, smoothstep(-12.,-1.,e));
  clc = mix(clc, vec3(1.,.95,.9), day*0.7);
  c = mix(c, clc, cm*0.75);
  // sun disc
  float sd = smoothstep(0.034, 0.028, dS) * smoothstep(-1.2,0.2,e);
  c = mix(c, mix(vec3(1.,.5,.2), vec3(1.,.97,.9), smoothstep(0.,12.,e))*2.4, sd);
  return c;
}
void main(){
  vec2 uv = v_uv; float asp = u_res.x/u_res.y; float e = u_e;
  vec3 col = sky(uv, asp, e);
  vec3 warm = warmC(e);
  float sunlit = smoothstep(-0.8,2.5,e);
  float x = uv.x*asp;
  if(u_mode < 0.5){
    // golden: layered hills + field
    float r1 = H + 0.02 + 0.10*fbm(vec2(x*1.5+3., 0.5));
    float r2 = H - 0.06 + 0.13*fbm(vec2(x*1.0+11., 2.5));
    float r3 = fieldTop(uv.x);
    vec3 hz = sky(vec2(uv.x, H+0.01), asp, e);
    float side = sign(u_sx - uv.x);
    float gold = smoothstep(-0.5,3.,e)*(1.-0.55*smoothstep(8.,22.,e));
    vec3 L = mix(vec3(1.,.62,.3), vec3(1.,.95,.86), smoothstep(6.,22.,e));
    if(uv.y < r1){
      float d = r1-uv.y;
      vec3 c1 = mix(hz*0.75, vec3(.05,.035,.05), 0.45);
      c1 += L*gold*(0.12 + 0.35*exp(-d*70.))*0.6;
      col = c1;
    }
    if(uv.y < r2){
      float d = r2-uv.y;
      float sl = (fbm(vec2((x+0.01)*1.0+11., 2.5)) - fbm(vec2((x-0.01)*1.0+11., 2.5)))*side*8.;
      vec3 c2 = mix(hz*0.35, vec3(.03,.02,.025), 0.7);
      c2 += L*gold*(0.10*clamp(sl+0.5,0.,1.) + 0.6*exp(-d*55.))*0.7;
      c2 += vec3(.02,.03,.06)*(1.-sunlit);
      col = c2;
    }
    if(uv.y < r3){
      float d = r3-uv.y;
      float blades = noise(vec2(x*260., uv.y*7.)) * 0.6 + noise(vec2(x*90., uv.y*3.))*0.4;
      vec3 c3 = vec3(.035,.022,.012) + vec3(.02,.016,.01)*blades;
      float lit = 0.25*blades*gold + 0.9*exp(-d*28.)*gold;
      c3 += L*lit*0.55*(0.6+0.4*smoothstep(0.,1.,1.-abs(uv.x-u_sx)));
      c3 *= mix(0.55, 1., smoothstep(0.,0.25,uv.y));
      col = c3;
    }
    // golden air haze
    col += warm*gold*0.08*exp(-abs(uv.y-H)*6.);
  } else {
    // water with sky reflection (blue hour & twilight)
    if(uv.y < H){
      float d = H-uv.y;
      float rip = (noise(vec2(x*30., uv.y*220. - u_time*0.6)) - 0.5) * 0.012 * (0.3+d*3.);
      vec2 ruv = vec2(uv.x + rip, H + d*0.9 + 0.003);
      vec3 rc = sky(ruv, asp, e) * 0.55;
      float glit = smoothstep(0.82, 0.98, noise(vec2((x - u_sx*asp)*40./(0.2+d*2.), uv.y*300. - u_time*1.5)));
      rc += warm*glit*0.5*exp(-abs(x-u_sx*asp)*(4.+ (1.-sunlit)*10.)/(0.3+d*2.))*smoothstep(-6.,0.,e);
      col = rc * (0.75 + 0.25*smoothstep(0.,0.35,d));
      col = mix(col, vec3(.006,.008,.016), smoothstep(0.1,0.4,d)*0.5);
    }
    if(u_mode > 1.5){
      // distant island silhouettes
      float isl = H + 0.03*smoothstep(0.55,0.9,fbm(vec2(x*2.2+7.,1.)))*1.6;
      if(uv.y < isl && uv.y > H) col = mix(col, sky(vec2(uv.x,H), asp, e)*0.35, 0.85);
    }
  }
  // grade
  col = col/(1.+col*0.35);
  col = pow(col, vec3(0.92));
  float vg = smoothstep(1.25, 0.35, length((uv-0.5)*vec2(asp*0.8,1.)));
  col *= mix(0.65,1.,vg);
  col += (hash(gl_FragCoord.xy + fract(u_time)*100.)-0.5)*0.012;
  gl_FragColor = vec4(col,1.);
}`;

  scene('vl_sky', (ctx) => {
    const A = ctx.audio; const P = ctx.pointer;
    const mode = { golden: 0, blue: 1, twilight: 2 }[ctx.params.preset || 'golden'];
    const R = [[-4, 22], [-14, 4], [-20, 6]][mode];
    const st = { e: [4, -6.5, 1][mode], target: [4, -6.5, 1][mode], user: false, sx: [0.32, 0.38, 0.5][mode] };
    const S = ctx.shader(SKY_FRAG, { scale: 0.7, uniforms: { u_e: () => st.e, u_mode: mode, u_sx: () => st.sx } });
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const H = 0.40;
    const fieldTop = (x) => 0.25 + 0.045 * Math.sin(x * 3.1 + 0.6) + 0.02 * Math.sin(x * 7.3 + 1.0);
    // --- audio
    const W = wet(A, 4, 0.45);
    let pd;
    if (mode === 0) { pd = pad(A, [48, 55, 64, 71], { type: 'triangle', cut: 1200, gain: 0.05, dest: W }); bed(A, 'pink', 0.025, 700); }
    else if (mode === 1) { pd = pad(A, [45, 52, 59, 64], { type: 'sawtooth', cut: 500, gain: 0.035, dest: W, lfo: 0.05 }); bed(A, 'brown', 0.06, 260); }
    else { pd = pad(A, [50, 57, 62, 69], { type: 'triangle', cut: 900, gain: 0.045, dest: W }); }
    let waves = null;
    if (mode === 2 && A.ok) { waves = bed(A, 'pink', 0.05, 500); A.lfo(waves.gain.gain, 0.09, 0.035); }
    if (mode === 0) ctx.every(2600, () => { if (Math.random() < 0.6 && A.ok) { const f = U.rand(2600, 4200); const n = U.randi(2, 4); for (let i = 0; i < n; i++) A.tone(f * U.rand(0.9, 1.1), { when: i * 0.11, dur: 0.06, release: 0.08, glide: f * 1.3, glideTime: 0.06, gain: 0.018, pan: U.rand(-0.8, 0.8), dest: W }); } });
    if (mode === 1) ctx.every(5200, () => { if (A.ok && Math.random() < 0.6) { const n = A.noise('pink', { gain: 0, filter: 'bandpass', freq: 600, q: 0.8 }); const t = A.now(); n.gain.gain.linearRampToValueAtTime(0.04, t + 1.5); n.gain.gain.linearRampToValueAtTime(0, t + 3.5); n.filter.frequency.linearRampToValueAtTime(1400, t + 1.6); n.filter.frequency.linearRampToValueAtTime(400, t + 3.5); ctx.after(3800, () => n.stop()); } });

    // drag sets sun
    ctx.on('down', () => { st.user = true; });
    ctx.on('move', (p) => { if (p.down) { st.user = true; st.target = U.lerp(R[1], R[0], U.clamp((p.ny - 0.1) / 0.8)); } });

    // --- golden: grass + figure + motes
    const rnd = U.seeded(3);
    const blades = Array.from({ length: 170 }, () => ({ x: rnd(), h: 0.03 + rnd() * 0.09, ph: rnd() * TAU, w: 0.6 + rnd() * 1.4, lean: (rnd() - 0.5) * 0.4 }));
    const motes = Array.from({ length: 90 }, () => ({ x: rnd(), y: rnd(), z: rnd(), ph: rnd() * TAU }));
    // --- blue: city
    const bld = [];
    { let x = 0.04; const r2 = U.seeded(11); while (x < 1.0) { const w = 0.025 + r2() * 0.05; const h = 0.06 + Math.pow(r2(), 1.6) * 0.3 * (0.5 + 0.8 * Math.sin(x * 3.1 + 0.4) ** 2); const cols = Math.max(2, Math.floor(w * 140)); const rows = Math.max(3, Math.floor(h * 90)); const win = []; for (let i = 0; i < cols * rows; i++) win.push({ v: r2() < 0.25 ? 1 : 0, th: r2(), t: 0, warm: r2() }); bld.push({ x, w, h, cols, rows, win, tone: r2() }); x += w + 0.003 + r2() * 0.01; } }
    const tick = throttle(45);

    const phaseName = (e) => e > 8 ? '白昼' : e > -0.8 ? (e > 0 ? '黄金时刻' : '日落') : e > -4 ? '民用曙暮光' : e > -8 ? '蓝调时刻' : e > -12 ? '航海曙暮光' : e > -18 ? '天文曙暮光' : '夜';

    ctx.onFrame((t, dt) => {
      if (!st.user) {
        if (mode === 0) st.target = 3.5 + 3.2 * Math.sin(t * 0.12);
        else if (mode === 1) st.target = -6.2 + 1.6 * Math.sin(t * 0.1);
        else st.target = -7 - 8 * Math.cos(t * 0.06);
      }
      st.e = U.lerp(st.e, st.target, Math.min(1, dt * 2.2));
      const e = st.e, w = C.w, h = C.h, g = C.g;
      g.clearRect(0, 0, w, h);
      const sunX = st.sx * w, sunY = h * (1 - (H + e * 0.014));
      // readout
      let lbl = phaseName(e);
      if (mode === 1 && e <= -4 && e > -8) lbl = '蓝调时刻';
      rd.set(`太阳高度 ${e >= 0 ? '+' : '−'}${Math.abs(e).toFixed(1)}°<b>${lbl}</b>`);
      if (pd && A.ok) {
        if (mode === 0) pd.set(400 + 1500 * U.smooth(-2, 6, e) * (1 - 0.5 * U.smooth(10, 22, e)));
        if (mode === 2) pd.set(300 + 1400 * U.smooth(-18, 4, e));
      }
      if (mode === 0) {
        const gold = U.smooth(-0.5, 3, e) * (1 - 0.55 * U.smooth(8, 22, e));
        const goldC = e < 8 ? [255, 176, 92] : [255, 236, 210];
        // motes
        g.globalCompositeOperation = 'lighter';
        for (const m of motes) {
          m.y -= dt * 0.004 * (0.5 + m.z); m.x += Math.sin(t * 0.4 + m.ph) * dt * 0.003; if (m.y < 0.2) m.y = 0.75; if (m.x > 1) m.x = 0;
          const mx = m.x * w, my = (1 - m.y) * h;
          const d = Math.abs(mx - sunX) / w;
          const a = gold * (0.15 + 0.6 * Math.exp(-d * 4)) * (0.4 + 0.6 * Math.sin(t * 1.3 + m.ph) ** 2);
          const s = 1 + m.z * 2.2;
          g.fillStyle = `rgba(${goldC[0]},${goldC[1]},${goldC[2]},${a * 0.8})`;
          g.beginPath(); g.arc(mx, my, s, 0, TAU); g.fill();
        }
        g.globalCompositeOperation = 'source-over';
        // figure on the field
        const fx = 0.7, fy = (1 - fieldTop(fx)) * h + 2, sc = h / 800;
        const side = sunX < fx * w ? -1 : 1;
        const fig = () => { g.beginPath(); g.arc(fx * w, fy - 152 * sc, 13 * sc, 0, TAU); g.moveTo(fx * w - 15 * sc, fy - 132 * sc); g.quadraticCurveTo(fx * w - 22 * sc, fy - 80 * sc, fx * w - 12 * sc, fy - 70 * sc); g.lineTo(fx * w - 9 * sc, fy); g.lineTo(fx * w - 1 * sc, fy); g.lineTo(fx * w + 1 * sc, fy - 62 * sc); g.lineTo(fx * w + 4 * sc, fy); g.lineTo(fx * w + 12 * sc, fy); g.lineTo(fx * w + 13 * sc, fy - 70 * sc); g.quadraticCurveTo(fx * w + 22 * sc, fy - 80 * sc, fx * w + 15 * sc, fy - 132 * sc); g.quadraticCurveTo(fx * w, fy - 140 * sc, fx * w - 15 * sc, fy - 132 * sc); };
        // rim
        g.save(); g.translate(side * 2.2 * sc, -1); fig(); g.fillStyle = `rgba(255,${190 + 40 * U.smooth(8, 20, e)},120,${0.95 * gold})`; g.shadowColor = `rgba(255,170,80,${gold})`; g.shadowBlur = 18 * sc; g.fill(); g.restore();
        fig(); g.fillStyle = '#0b0705'; g.fill();
        // long shadow
        const sl = U.clamp(1 / Math.max(0.05, Math.tan(Math.max(0.5, e) * Math.PI / 180)) * 0.2, 0, 6);
        g.save(); g.globalAlpha = 0.35 * gold; g.fillStyle = '#000'; g.beginPath(); g.ellipse(fx * w - side * sl * 30 * sc, fy + 3, sl * 30 * sc, 4 * sc, 0, 0, TAU); g.fill(); g.restore();
        // grass blades with golden rim
        for (const b of blades) {
          const bx = b.x * w; const by = (1 - fieldTop(b.x)) * h + 6 + (b.x * 997 % 1) * 30;
          const sway = Math.sin(t * 1.1 + b.ph + b.x * 4) * 6 + b.lean * 30;
          const bh = b.h * h;
          const tx = bx + sway, ty = by - bh;
          g.beginPath(); g.moveTo(bx - b.w, by); g.quadraticCurveTo(bx + sway * 0.4, by - bh * 0.6, tx, ty); g.quadraticCurveTo(bx + sway * 0.4 + b.w, by - bh * 0.6, bx + b.w, by); g.fillStyle = '#0a0604'; g.fill();
          const near = Math.exp(-Math.abs(bx - sunX) / w * 2.5);
          g.strokeStyle = `rgba(255,${180 + 50 * U.smooth(8, 20, e)},${100 + 60 * U.smooth(8, 20, e)},${gold * (0.25 + 0.75 * near)})`;
          g.lineWidth = 1; g.beginPath(); g.moveTo(bx + (side < 0 ? -b.w : b.w) * 0.6, by - bh * 0.15); g.quadraticCurveTo(bx + sway * 0.4, by - bh * 0.6, tx, ty); g.stroke();
          if (b.h > 0.08) { g.fillStyle = `rgba(255,200,120,${gold * 0.8 * (0.3 + 0.7 * near)})`; g.beginPath(); g.ellipse(tx, ty + 4, 2.2, 6, sway * 0.02, 0, TAU); g.fill(); }
        }
      } else if (mode === 1) {
        const dark = U.smooth(0, -9, e);
        const baseY = h * (1 - H);
        g.save();
        for (const b of bld) {
          const bx = b.x * w, bw = b.w * w, bh = b.h * h, by = baseY - bh;
          g.fillStyle = `rgb(${8 + b.tone * 6},${10 + b.tone * 8},${22 + b.tone * 12})`;
          g.fillRect(bx, by, bw, bh);
          const cw = bw / b.cols, ch = bh / b.rows;
          for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) {
            const wi = b.win[r * b.cols + c];
            const cx = bx + (c + 0.5) * cw, cy = by + (r + 0.6) * ch;
            if (wi.v < 1 && wi.th < dark * 0.35) wi.v = 1;
            if (P.moved && Math.hypot(P.x - cx, P.y - cy) < 70 && wi.v < 1) { wi.v = 1; if (tick() && A.ok) { bell(A, U.pick([69, 72, 74, 76, 79, 81]), { gain: 0.03, rel: 1.2, pan: (cx / w) * 2 - 1, dest: W }); A.click({ freq: 5000, gain: 0.03, dur: 0.01 }); } }
            wi.t = U.lerp(wi.t, wi.v, 0.06);
            if (wi.t > 0.02) {
              const wc = wi.warm < 0.8 ? `rgba(255,${170 + wi.warm * 40 | 0},${90 + wi.warm * 40 | 0},${wi.t * 0.9})` : `rgba(200,225,255,${wi.t * 0.7})`;
              g.fillStyle = wc; g.fillRect(cx - cw * 0.28, cy - ch * 0.25, cw * 0.56, ch * 0.42);
              // reflection
              const ry = baseY + (baseY - cy) * 0.9;
              if (ry < h) { g.fillStyle = wi.warm < 0.8 ? `rgba(255,170,90,${wi.t * 0.18})` : `rgba(200,225,255,${wi.t * 0.14})`; g.fillRect(cx - cw * 0.3 + Math.sin(t * 2 + cy) * 1.5, ry, cw * 0.6, ch * 0.9); }
            }
          }
        }
        // street lamps along the embankment
        g.globalCompositeOperation = 'lighter';
        const spr = glowSprite('rgba(255,170,80,0.55)', 64);
        for (let i = 0; i < 18; i++) { const lx = (i + 0.5) / 18 * w; const ly = baseY - 4; g.drawImage(spr, lx - 18, ly - 18, 36, 36); g.drawImage(spr, lx - 6, ly + 12 + (i % 3), 12, 40); }
        g.restore();
      } else {
        // twilight scale on the right
        const x0 = w - 46, y0 = h * 0.22, y1 = h * 0.74;
        const ey = (v) => U.lerp(y0, y1, (6 - v) / 26);
        g.save();
        const bands = [[0, -6, 'rgba(255,170,110,0.35)', '民用'], [-6, -12, 'rgba(110,140,230,0.35)', '航海'], [-12, -18, 'rgba(70,70,160,0.35)', '天文']];
        g.font = '11px system-ui,sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
        for (const [a, b, c, n] of bands) { g.fillStyle = c; g.fillRect(x0, ey(a), 4, ey(b) - ey(a)); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillText(n, x0 - 10, (ey(a) + ey(b)) / 2); }
        g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x0, y0, 4, ey(0) - y0); g.fillRect(x0, ey(-18), 4, y1 - ey(-18));
        g.fillText('地平线 0°', x0 - 10, ey(0) - 12);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x0 + 2, ey(e), 5, 0, TAU); g.fill();
        g.restore();
        // venus
        const va = U.smooth(-2, -6, e) * U.smooth(-20, -14, e) + U.smooth(-2, -6, e) * (e > -14 ? 0 : 0);
        if (va > 0.01) { const vx = sunX + w * 0.08, vy = h * (1 - (H + 0.12 + e * 0.008)); g.globalCompositeOperation = 'lighter'; g.drawImage(glowSprite('rgba(255,250,235,0.9)', 32), vx - 8, vy - 8, 16, 16); g.globalCompositeOperation = 'source-over'; }
      }
    });
    if (mode === 0) ctx.after(800, () => ctx.caption('一切都镀上了金色', 2600));
    if (mode === 1) ctx.after(900, () => ctx.caption('天光渐深，灯一盏盏亮起', 2600));
    if (mode === 2) ctx.after(900, () => ctx.caption('太阳已落，天还亮着', 2600));
  });

  /* ================================================================== */
  /* vl_rays — crepuscular god rays / volumetric light / Tyndall effect  */
  /* ================================================================== */
  const RAYS_FRAG = `
uniform float u_mode; uniform vec2 u_src; uniform float u_dens; uniform float u_sub;
float cloudDensity(vec2 p, float t){
  float band = smoothstep(0.46, 0.72, p.y) * (1.0 - smoothstep(0.92, 1.04, p.y));
  float n1 = fbm(vec2(p.x * 2.6 + t * 0.018, p.y * 4.2));
  float n2 = fbm(vec2(p.x * 5.8 - t * 0.012, p.y * 7.5 + 3.1));
  float hole = smoothstep(0.38, 0.68, n1 * 0.72 + n2 * 0.35);
  return clamp(band * hole * 1.25, 0.0, 1.0);
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 col = vec3(0.015, 0.02, 0.032);

  if (u_mode < 0.5) {
    // S004: Crepuscular rays / God rays
    vec2 src = vec2(u_src.x, max(u_src.y, 0.62));
    vec2 sp = vec2(src.x * asp, src.y);
    float dS = length(q - sp);
    vec3 skyBot = vec3(0.11, 0.14, 0.22);
    vec3 skyTop = vec3(0.04, 0.06, 0.14);
    col = mix(skyBot, skyTop, smoothstep(0.24, 0.95, uv.y));
    col += vec3(1.0, 0.80, 0.48) * exp(-dS * 3.6) * 0.55;

    // 24-step screen-space light shafts
    float shafts = 0.0;
    vec2 stepV = (src - uv) / 24.0;
    vec2 p = uv;
    float w = 1.0;
    for (int i = 0; i < 24; i++) {
      p += stepV;
      float occ = cloudDensity(p, u_time);
      float clear = 1.0 - smoothstep(0.32, 0.78, occ);
      shafts += clear * w * 0.055;
      w *= 0.955;
    }
    float rayMask = smoothstep(0.08, 0.75, 1.0 - abs(uv.x - src.x) * 1.1) * (1.0 - smoothstep(0.74, 0.98, uv.y));
    float mist = 0.65 + 0.35 * fbm(vec2(q.x * 2.4 + u_time * 0.04, q.y * 2.2));
    vec3 rayCol = mix(vec3(1.0, 0.88, 0.68), vec3(1.0, 0.72, 0.36), smoothstep(0.22, 0.78, 1.0 - uv.y));
    col += rayCol * pow(max(shafts, 0.0001), 1.35) * rayMask * mist * (1.1 + u_dens * 0.6);

    // clouds with silver lining
    float cd = cloudDensity(uv, u_time);
    float cd2 = cloudDensity(uv + normalize(src - uv + vec2(0.0001)) * 0.018, u_time);
    float silver = clamp((cd - cd2) * 3.4, 0.0, 1.0) * exp(-dS * 1.8);
    vec3 cloudC = mix(vec3(0.08, 0.10, 0.16), vec3(0.26, 0.24, 0.28), exp(-dS * 2.4));
    cloudC += vec3(1.0, 0.86, 0.62) * (silver * 1.5 + exp(-dS * 6.0) * 0.5);
    col = mix(col, cloudC, smoothstep(0.18, 0.72, cd) * 0.92);

    // mountain ridge + sea gleam
    float ridge = 0.22 + 0.08 * fbm(vec2(q.x * 1.7 + 2.0, 0.4));
    float sea = 0.18;
    if (uv.y < ridge && uv.y >= sea) {
      float h = ridge - uv.y;
      vec3 mCol = vec3(0.025, 0.03, 0.045) + rayCol * shafts * 0.14 * exp(-h * 18.0);
      col = mCol;
    } else if (uv.y < sea) {
      float d = sea - uv.y;
      float rip = noise(vec2(q.x * 28.0, uv.y * 190.0 - u_time * 0.8));
      vec3 seaC = vec3(0.02, 0.032, 0.055) + rayCol * pow(max(shafts, 0.0001), 1.4) * exp(-abs(uv.x - src.x) * 4.2) * (0.45 + 0.55 * smoothstep(0.55, 0.95, rip)) * 0.9;
      col = mix(seaC, vec3(0.012, 0.018, 0.03), smoothstep(0.0, 0.18, d) * 0.65);
    }
  } else if (u_mode < 1.5) {
    // S005: Volumetric lighting inside dark architectural sanctuary
    vec2 lp = vec2(mix(0.15, 0.45, u_src.x), mix(0.72, 0.95, u_src.y));
    vec2 dir = normalize(vec2(mix(0.45, 0.92, u_src.x), -0.62));
    vec2 perp = vec2(-dir.y, dir.x);
    // dark concrete wall gradient
    float floorY = 0.21;
    col = mix(vec3(0.014, 0.016, 0.022), vec3(0.032, 0.036, 0.048), smoothstep(0.0, 1.0, uv.y));
    // subtle architectural pilasters
    float pil = smoothstep(0.015, 0.0, abs(fract(uv.x * 5.0) - 0.5)) * smoothstep(floorY, floorY + 0.04, uv.y);
    col += vec3(0.012, 0.014, 0.02) * pil;

    // 3 arched clerestory light beams slicing across room
    float beams = 0.0;
    float floorHit = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 winP = vec2(0.16 + fi * 0.17, 0.86 - fi * 0.05);
      vec2 rel = vec2((uv.x - winP.x) * asp, uv.y - winP.y);
      float along = dot(rel, dir);
      float across = abs(dot(rel, perp));
      float halfW = 0.048 + max(along, 0.0) * 0.085;
      float beam = smoothstep(halfW, halfW * 0.18, across) * smoothstep(-0.04, 0.08, along) * exp(-max(along, 0.0) * 0.68);
      // bright window aperture
      float winMask = smoothstep(0.055, 0.038, abs((uv.x - winP.x) * asp)) * smoothstep(0.11, 0.08, abs(uv.y - winP.y));
      col += vec3(1.0, 0.93, 0.82) * winMask * 1.45;
      beams += beam;
      // intersection on floor
      float tHit = (floorY - winP.y) / dir.y;
      float hitX = winP.x + (dir.x * tHit) / asp;
      float fd = length(vec2((uv.x - hitX) * asp, (uv.y - floorY * 0.65) * 3.8));
      floorHit += exp(-fd * fd * 14.0);
    }
    // swirling volumetric haze medium
    float smoke1 = fbm(vec2(q.x * 2.8 + u_time * 0.08, q.y * 2.4 - u_time * 0.05));
    float smoke2 = fbm(vec2(q.x * 5.5 - u_time * 0.06, q.y * 4.8 + u_time * 0.03));
    float medium = mix(0.42, 1.35, clamp(smoke1 * 0.65 + smoke2 * 0.55, 0.0, 1.0));
    vec3 shaftCol = mix(vec3(0.75, 0.84, 0.98), vec3(1.0, 0.90, 0.72), 0.65);
    float aboveFloor = smoothstep(floorY - 0.02, floorY + 0.03, uv.y);
    col += shaftCol * beams * medium * u_dens * 0.72 * aboveFloor;
    // stone floor & bounce pool (always visible even when u_dens == 0!)
    if (uv.y < floorY) {
      float ftex = 0.85 + 0.15 * noise(vec2(q.x * 24.0, uv.y * 90.0));
      vec3 fcol = vec3(0.022, 0.024, 0.032) * ftex;
      fcol += vec3(1.0, 0.91, 0.74) * floorHit * 0.62 * smoothstep(0.0, 0.14, uv.y) * ftex;
      fcol += shaftCol * beams * u_dens * 0.18;
      col = fcol;
    }
  } else {
    // S100: Tyndall effect — sub=0 optical colloid lab beakers, sub=1 misty forest
    if (u_sub < 0.5) {
      // lab background & bench
      float benchY = 0.27;
      col = mix(vec3(0.012, 0.015, 0.024), vec3(0.022, 0.028, 0.042), uv.y);
      if (uv.y < benchY) col = vec3(0.018, 0.02, 0.028) * (0.7 + 0.3 * smoothstep(0.0, benchY, uv.y));
      float beamY = mix(0.36, 0.68, u_src.y);
      float dy = abs(uv.y - beamY);
      float beamCore = exp(-dy * dy * 2800.0);
      float beamGlow = exp(-dy * dy * 180.0);
      // emitter on left
      float em = smoothstep(0.09, 0.08, uv.x) * smoothstep(0.045, 0.035, dy);
      col += vec3(0.25, 0.28, 0.34) * em;
      col += vec3(1.0, 0.92, 0.75) * smoothstep(0.025, 0.0, length(vec2((uv.x - 0.09) * asp, uv.y - beamY))) * 1.4;
      // Left beaker: pure water solution [0.22..0.46], Right beaker: colloid [0.56..0.82]
      float b1In = step(0.22, uv.x) * step(uv.x, 0.46) * step(benchY, uv.y) * step(uv.y, 0.74);
      float b2In = step(0.56, uv.x) * step(uv.x, 0.82) * step(benchY, uv.y) * step(uv.y, 0.74);
      float liq1 = b1In * step(uv.y, 0.68);
      float liq2 = b2In * step(uv.y, 0.68);
      // subtle glass tint
      col += vec3(0.04, 0.07, 0.11) * liq1;
      col += vec3(0.06, 0.09, 0.12) * liq2;
      // tiny scatter in pure water vs intense Tyndall cone in colloid
      float swirl = 0.68 + 0.42 * fbm(vec2(q.x * 9.0 - u_time * 0.18, q.y * 9.0 + u_time * 0.09));
      float micro = pow(max(noise(vec2(q.x * 75.0 - u_time * 0.6, q.y * 75.0 + u_time * 0.3)), 0.0001), 6.0);
      float airScatter = step(0.09, uv.x) * (1.0 - b1In) * (1.0 - b2In) * 0.045;
      float pureScatter = liq1 * 0.06;
      float colScatter = liq2 * (0.95 * swirl + micro * 1.6) * (0.85 + 0.3 * (uv.x - 0.56));
      vec3 bCol = mix(vec3(1.0, 0.92, 0.76), vec3(0.75, 0.90, 1.0), 0.32);
      col += bCol * (beamCore * (airScatter + pureScatter + colScatter * 1.35) + beamGlow * colScatter * 0.55);
      // beaker walls & meniscus rim
      float w1 = (smoothstep(0.006, 0.001, abs(uv.x - 0.22)) + smoothstep(0.006, 0.001, abs(uv.x - 0.46))) * step(benchY, uv.y) * step(uv.y, 0.75);
      float w2 = (smoothstep(0.006, 0.001, abs(uv.x - 0.56)) + smoothstep(0.006, 0.001, abs(uv.x - 0.82))) * step(benchY, uv.y) * step(uv.y, 0.75);
      float m1 = smoothstep(0.005, 0.001, abs(uv.y - 0.68)) * step(0.22, uv.x) * step(uv.x, 0.46);
      float m2 = smoothstep(0.005, 0.001, abs(uv.y - 0.68)) * step(0.56, uv.x) * step(uv.x, 0.82);
      col += vec3(0.55, 0.72, 0.86) * (w1 + w2) * 0.35 + vec3(0.65, 0.82, 0.95) * (m1 + m2) * 0.25;
      // bench glow underneath colloid
      float bglow = smoothstep(0.0, benchY, uv.y) * step(uv.y, benchY) * exp(-abs(uv.x - 0.69) * 6.5) * exp(-abs(beamY - benchY) * 2.5);
      col += bCol * bglow * 0.16;
    } else {
      // misty pine forest Tyndall shafts
      vec2 src = vec2(mix(0.18, 0.65, u_src.x), 1.08);
      col = mix(vec3(0.025, 0.045, 0.04), vec3(0.06, 0.11, 0.09), uv.y);
      vec2 dir = normalize(vec2((uv.x - src.x) * asp, uv.y - src.y));
      float ang = atan(dir.y, dir.x);
      float canopy = sin(ang * 42.0) * 0.5 + sin(ang * 19.0 + 1.4) * 0.5;
      float shafts = smoothstep(0.12, 0.82, canopy) * smoothstep(0.0, 0.55, uv.y + 0.15);
      float fog = 0.55 + 0.55 * fbm(vec2(q.x * 3.0 + u_time * 0.05, q.y * 2.4 - u_time * 0.03));
      col += vec3(0.95, 0.92, 0.68) * shafts * fog * exp(-abs(uv.x - src.x) * 1.4) * 0.55;
      // silhouetted pine trunks
      for (int i = 0; i < 9; i++) {
        float fi = float(i);
        float tx = fract(hash1(fi * 17.3) * 0.92 + 0.04);
        float tw = 0.010 + hash1(fi * 31.1) * 0.016;
        float trunk = smoothstep(tw, tw * 0.65, abs(uv.x - tx));
        float depth = hash1(fi * 7.7);
        vec3 tCol = mix(vec3(0.015, 0.028, 0.024), vec3(0.06, 0.095, 0.08), depth * 0.65);
        col = mix(col, tCol, trunk * (0.75 + 0.25 * (1.0 - depth)));
      }
      // floor moss haze
      col = mix(col, vec3(0.018, 0.032, 0.025), smoothstep(0.18, 0.0, uv.y));
    }
  }
  col = col / (1.0 + col * 0.32);
  float vg = smoothstep(1.3, 0.35, length((uv - 0.5) * vec2(asp * 0.78, 1.0)));
  col *= mix(0.68, 1.0, vg);
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_rays', (ctx) => {
    const A = ctx.audio;
    const mode = { god: 0, volumetric: 1, tyndall: 2 }[ctx.params.preset || 'god'];
    const st = { sx: mode === 1 ? 0.55 : 0.58, sy: mode === 0 ? 0.82 : mode === 1 ? 0.82 : 0.52, dens: 0.85, sub: 0, user: false };
    ctx.shader(RAYS_FRAG, { scale: 0.65, uniforms: { u_mode: mode, u_src: () => [st.sx, st.sy], u_dens: () => st.dens, u_sub: () => st.sub } });
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 4.2, 0.5);
    const pd = pad(A, mode === 0 ? [48, 55, 60, 67] : mode === 1 ? [45, 52, 57, 64] : [50, 57, 64, 69], { type: 'triangle', cut: 750, gain: 0.045, dest: W, lfo: 0.07 });
    bed(A, 'pink', 0.022, 560);

    if (mode === 0) {
      bar(ctx, ['透视光束', '平行光原理'], 0, (k) => { st.sub = k; if (A.ok) bell(A, k ? 76 : 72, { gain: 0.04, dest: W }); });
    } else if (mode === 1) {
      bar(ctx, ['浓郁烟雾', '轻薄微尘', '无介质(空气清透)'], 0, (k) => {
        st.dens = [1.0, 0.42, 0.0][k];
        if (A.ok) bell(A, [64, 69, 76][k], { gain: 0.045, dest: W });
        if (k === 2) ctx.caption('没有雾尘散射，空气里的光路便隐形', 2400);
      });
    } else {
      bar(ctx, ['胶体实验杯', '林间晨雾'], 0, (k) => { st.sub = k; if (A.ok) bell(A, k ? 74 : 69, { gain: 0.045, dest: W }); });
    }

    ctx.on('down', (p) => { st.user = true; st.sx = U.clamp(p.nx, 0.12, 0.88); st.sy = U.clamp(1 - p.ny, 0.18, 0.94); });
    ctx.on('move', (p) => {
      if (p.down || p.moved) {
        st.user = true;
        st.sx = U.lerp(st.sx, U.clamp(p.nx, 0.12, 0.88), p.down ? 0.35 : 0.08);
        st.sy = U.lerp(st.sy, U.clamp(1 - p.ny, 0.20, 0.94), p.down ? 0.35 : 0.08);
      }
    });

    const rnd = U.seeded(42);
    const motes = Array.from({ length: 110 }, () => ({ x: rnd(), y: rnd(), vx: (rnd() - 0.5) * 0.015, vy: (rnd() - 0.5) * 0.012, s: 0.7 + rnd() * 2.1, ph: rnd() * TAU }));

    ctx.onFrame((t, dt) => {
      if (!st.user) {
        if (mode === 0) { st.sx = 0.58 + 0.14 * Math.sin(t * 0.22); st.sy = 0.84 + 0.05 * Math.cos(t * 0.18); }
        else if (mode === 1) { st.sx = 0.52 + 0.16 * Math.sin(t * 0.25); }
        else { st.sy = 0.52 + 0.10 * Math.sin(t * 0.4); st.sx = 0.45 + 0.12 * Math.sin(t * 0.2); }
      }
      if (A.ok) pd.set(U.clamp(450 + st.dens * 750 + st.sy * 450, 200, 3200));
      const g = C.g, w = C.w, h = C.h;
      g.clearRect(0, 0, w, h);

      // drifting illuminated motes
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        m.x = (m.x + m.vx * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + 1) % 1;
        const px = m.x * w, py = m.y * h;
        let alpha = 0;
        if (mode === 0) {
          const d = Math.abs(m.x - st.sx);
          alpha = Math.exp(-d * 4.5) * U.smooth(0.15, 0.5, m.y) * (1 - U.smooth(0.7, 0.95, m.y)) * 0.45;
        } else if (mode === 1) {
          alpha = st.dens * 0.55 * U.smooth(0.12, 0.7, m.x) * (1 - U.smooth(0.75, 0.95, m.y));
        } else if (st.sub === 0) {
          // colloid micro-particles inside right beaker
          const beamY = 1 - U.lerp(0.36, 0.68, st.sy);
          const inCol = m.x > 0.565 && m.x < 0.815 && m.y > 0.32 && m.y < 0.725;
          if (inCol) alpha = Math.exp(-Math.pow((m.y - beamY) * 20, 2)) * 0.95 + 0.08;
        } else {
          alpha = 0.5 * (0.4 + 0.6 * Math.sin(t * 1.4 + m.ph) ** 2);
        }
        if (alpha > 0.02) {
          g.fillStyle = mode === 2 && st.sub === 0 ? `rgba(215,240,255,${alpha})` : `rgba(255,232,185,${alpha})`;
          g.beginPath(); g.arc(px, py, m.s, 0, TAU); g.fill();
        }
      }
      g.restore();

      // mode-specific annotations
      if (mode === 0) {
        rd.set(`云隙散射<b>${st.sub ? '平行太阳光' : '透视汇聚'}</b>`);
        if (st.sub === 1) {
          g.save();
          g.strokeStyle = 'rgba(255,228,170,0.42)';
          g.setLineDash([5, 7]);
          g.lineWidth = 1.2;
          const sx = st.sx * w, sy = (1 - Math.max(st.sy, 0.62)) * h;
          for (let i = -2; i <= 2; i++) {
            g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + i * w * 0.16, h * 0.82); g.stroke();
          }
          g.fillStyle = 'rgba(255,240,205,0.85)';
          g.font = '12px system-ui,sans-serif'; g.textAlign = 'center';
          g.fillText('太阳距地球 1.5 亿公里，光线实为平行，透视使其看似发散', sx, Math.min(h * 0.42, sy + 90));
          g.restore();
        }
      } else if (mode === 1) {
        rd.set(`空气介质浓度<b>${Math.round(st.dens * 100)}%</b>`);
      } else if (st.sub === 0) {
        rd.set(`微粒尺寸 1–100nm<b>丁达尔光路</b>`);
        g.save();
        g.font = '12px system-ui,-apple-system,"PingFang SC",sans-serif';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(200,220,245,0.62)';
        g.fillText('纯水溶液 · 无光路', w * 0.34, h * 0.24);
        g.fillStyle = 'rgba(255,242,205,0.92)';
        g.fillText('胶体微粒 · 丁达尔光柱', w * 0.69, h * 0.24);
        g.restore();
      } else {
        rd.set(`林间微尘散射<b>森系丁达尔</b>`);
      }
    });
    if (mode === 0) ctx.after(700, () => ctx.caption('光从云隙倾泻而下', 2400));
    if (mode === 1) ctx.after(700, () => ctx.caption('空气在光里有了厚度', 2400));
    if (mode === 2) ctx.after(700, () => ctx.caption('穿过微粒，光才显出实体', 2400));
  });

  /* ================================================================== */
  /* vl_studio — 3D SDF sculptural studio lighting (S006-08, S010-12)    */
  /* ================================================================== */
  const STUDIO_FRAG = `
uniform float u_mode; uniform vec2 u_lp; uniform float u_sub;
vec2 sdScene(vec3 p){
  // sculpture positioned slightly right of center (+0.34) to avoid bottom-left card
  vec3 q = p - vec3(0.32, -0.05, 0.0);
  // floor & curved studio backdrop
  float dFloor = p.y + 1.05;
  float dBack = p.z + 2.2;
  float dRoom = min(dFloor, dBack);
  // fluted plinth cylinder
  vec3 qp = q - vec3(0.0, -0.68, 0.0);
  float ang = atan(qp.z, qp.x);
  float flute = 0.012 * cos(ang * 16.0);
  float dPlinth = max(length(qp.xz) - (0.36 + flute), abs(qp.y) - 0.32);
  // classical head/orb sculpture
  float dOrb = length(q - vec3(0.0, 0.14, 0.0)) - 0.44;
  // tilted sculptural ring halo
  vec3 qt = q - vec3(0.0, 0.14, 0.0);
  float ca = cos(0.55), sa = sin(0.55);
  qt.xy = mat2(ca, -sa, sa, ca) * qt.xy;
  vec2 tr = vec2(length(qt.xz) - 0.64, qt.y);
  float dRing = length(tr) - 0.055;
  // companion small sphere
  float dSmall = length(q - vec3(-0.56, -0.78, 0.35)) - 0.22;

  vec2 res = vec2(dRoom, 0.0);
  if (dPlinth < res.x) res = vec2(dPlinth, 1.0);
  if (dOrb < res.x) res = vec2(dOrb, 2.0);
  if (dRing < res.x) res = vec2(dRing, 1.0);
  if (dSmall < res.x) res = vec2(dSmall, 2.0);
  return res;
}
vec3 calcN(vec3 p){
  vec2 e = vec2(0.0025, -0.0025);
  return normalize(
    e.xyy * sdScene(p + e.xyy).x +
    e.yyx * sdScene(p + e.yyx).x +
    e.yxy * sdScene(p + e.yxy).x +
    e.xxx * sdScene(p + e.xxx).x
  );
}
float softSh(vec3 ro, vec3 rd, float maxT, float k){
  float res = 1.0;
  float t = 0.04;
  for (int i = 0; i < 22; i++) {
    float h = sdScene(ro + rd * t).x;
    res = min(res, k * h / t);
    t += clamp(h, 0.03, 0.25);
    if (res < 0.005 || t > maxT) break;
  }
  return clamp(res, 0.0, 1.0);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  vec3 ro = vec3(0.0, 0.08, 3.35);
  vec3 rd = normalize(vec3(uv, -1.85));

  float t = 0.0;
  float mat = -1.0;
  for (int i = 0; i < 44; i++) {
    vec2 h = sdScene(ro + rd * t);
    if (h.x < 0.002) { mat = h.y; break; }
    t += h.x;
    if (t > 9.0) break;
  }

  vec3 col = vec3(0.015, 0.016, 0.02);
  if (mat >= 0.0) {
    vec3 pos = ro + rd * t;
    vec3 N = calcN(pos);
    vec3 V = -rd;
    // primary movable light position
    float lx = mix(-2.2, 2.4, u_lp.x);
    float ly = mix(-0.3, 2.3, u_lp.y);
    vec3 lPos = vec3(lx, ly, 1.85);
    vec3 L = normalize(lPos - pos);
    float lDist = length(lPos - pos);
    vec3 H = normalize(L + V);
    float ndl = max(dot(N, L), 0.0);
    float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.4);
    float grain = (noise(pos.xy * 18.0 + pos.z * 9.0) - 0.5) * 0.04;

    if (u_mode < 0.5) {
      // S006: Soft lighting vs hard toggle
      float isHard = u_sub;
      float sh = softSh(pos + N * 0.01, L, lDist, mix(2.2, 34.0, isHard));
      float diff = mix(clamp((dot(N, L) + 0.52) / 1.52, 0.0, 1.0), ndl, isHard);
      float spec = pow(max(dot(N, H), 0.0), mix(12.0, 88.0, isHard)) * mix(0.22, 0.65, isHard);
      vec3 alb = mat < 0.5 ? vec3(0.22, 0.21, 0.24) : vec3(0.84, 0.80, 0.76) + grain;
      vec3 amb = mix(vec3(0.11, 0.10, 0.13), vec3(0.03, 0.03, 0.04), isHard);
      col = alb * (amb + vec3(1.0, 0.94, 0.88) * diff * sh * mix(1.05, 1.25, isHard)) + vec3(1.0, 0.96, 0.9) * spec * sh;
    } else if (u_mode < 1.5) {
      // S007: Hard lighting + Venetian blind gobo
      float sh = softSh(pos + N * 0.01, L, lDist, 38.0);
      // project sharp Venetian blind bars perpendicular to light
      float gobo = 1.0;
      if (u_sub < 0.5) {
        vec3 up = vec3(0.0, 1.0, 0.0);
        vec3 rgt = normalize(cross(up, L));
        vec3 lup = cross(L, rgt);
        float slat = sin(dot(pos - lPos, lup) * 14.0 + dot(pos - lPos, rgt) * 2.4);
        gobo = smoothstep(-0.08, 0.08, slat);
      }
      float spec = pow(max(dot(N, H), 0.0), 96.0) * (mat > 1.5 ? 0.85 : 0.35);
      vec3 alb = mat < 0.5 ? vec3(0.17, 0.17, 0.19) : vec3(0.86, 0.84, 0.82) + grain;
      col = alb * (vec3(0.025, 0.028, 0.038) + vec3(1.0, 0.96, 0.90) * ndl * sh * gobo * 1.45) + vec3(1.0) * spec * sh * gobo;
    } else if (u_mode < 2.5) {
      // S008: Rim lighting
      vec3 rimL1 = normalize(vec3(lx, ly, -1.65) - pos);
      vec3 rimL2 = normalize(vec3(-lx * 0.7 + 0.5, ly * 0.6 + 0.4, -1.45) - pos);
      float rim1 = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.8) * smoothstep(-0.25, 0.75, dot(N, rimL1));
      float rim2 = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.2) * smoothstep(-0.2, 0.8, dot(N, rimL2));
      float isFlat = u_sub;
      vec3 alb = mat < 0.5 ? vec3(0.05, 0.055, 0.07) : vec3(0.28, 0.28, 0.32) + grain;
      if (isFlat < 0.5) {
        vec3 body = alb * (0.04 + 0.08 * ndl);
        vec3 rimC = vec3(1.0, 0.78, 0.46) * rim1 * 2.2 + vec3(0.45, 0.78, 1.0) * rim2 * 1.3;
        col = mat < 0.5 ? vec3(0.015, 0.018, 0.026) + vec3(0.22, 0.18, 0.14) * exp(-length(pos.xy - vec2(0.32, 0.1)) * 1.6) * 0.35 : body + rimC;
      } else {
        col = alb * (0.38 + 0.42 * max(dot(N, normalize(vec3(0.0, 0.2, 1.0))), 0.0));
      }
    } else if (u_mode < 3.5) {
      // S010: Chiaroscuro — Caravaggio warm directional modeling in deep tenebrism
      vec3 cPos = vec3(mix(0.4, 2.5, u_lp.x), mix(0.2, 2.2, u_lp.y), 1.35);
      vec3 cL = normalize(cPos - pos);
      float sh = softSh(pos + N * 0.01, cL, length(cPos - pos), 9.0);
      float diff = pow(max(dot(N, cL), 0.0), 1.15);
      float spec = pow(max(dot(N, normalize(cL + V)), 0.0), 28.0) * 0.32;
      float falloff = exp(-length(pos - vec3(0.32, 0.1, 0.0)) * 0.55);
      vec3 alb = mat < 0.5 ? vec3(0.09, 0.065, 0.048) : vec3(0.84, 0.72, 0.56) + grain;
      vec3 lit = mix(vec3(0.45, 0.22, 0.09), vec3(1.0, 0.85, 0.58), smoothstep(0.05, 0.75, diff));
      col = alb * (vec3(0.016, 0.010, 0.008) + lit * diff * sh * 1.55 * falloff) + vec3(1.0, 0.88, 0.65) * spec * sh * falloff;
    } else if (u_mode < 4.5) {
      // S011: Low-key photography vs muddy underexposure
      vec3 kPos = vec3(mix(0.9, 2.4, u_lp.x), mix(0.2, 2.0, u_lp.y), 0.65);
      vec3 kL = normalize(kPos - pos);
      float sh = softSh(pos + N * 0.01, kL, length(kPos - pos), 16.0);
      float diff = pow(max(dot(N, kL), 0.0), 2.2);
      float spec = pow(max(dot(N, normalize(kL + V)), 0.0), 64.0) * 1.1;
      if (u_sub < 0.5) {
        // true low-key: deep velvet shadows + razor crisp selective highlight
        vec3 alb = mat < 0.5 ? vec3(0.012, 0.012, 0.015) : vec3(0.75, 0.74, 0.76);
        col = alb * (0.008 + diff * sh * 0.95) + vec3(1.0, 0.98, 0.95) * (spec + fres * 0.35 * smoothstep(-0.1, 0.8, dot(N, kL))) * sh;
      } else {
        // mere muddy underexposure: flat low-gamma grey, no bright peak
        vec3 alb = mat < 0.5 ? vec3(0.14, 0.14, 0.15) : vec3(0.45, 0.45, 0.46);
        col = alb * (0.14 + 0.16 * max(dot(N, normalize(vec3(0.2, 0.5, 1.0))), 0.0));
      }
    } else {
      // S012: High-contrast graphic tonality vs flat grey
      float sh = softSh(pos + N * 0.01, L, lDist, 32.0);
      float lum = (mat < 0.5 ? 0.16 : 0.85) * (0.06 + ndl * sh * 1.25) + pow(max(dot(N, H), 0.0), 50.0) * 0.55 * sh;
      if (u_sub < 0.5) {
        lum = smoothstep(0.16, 0.58, lum);
        lum = pow(max(lum, 0.0001), 0.9);
      } else {
        lum = mix(0.26, 0.56, clamp(lum, 0.0, 1.0));
      }
      col = vec3(lum) * vec3(0.99, 0.99, 1.0);
    }
  }
  col = col / (1.0 + col * 0.25);
  col = pow(max(col, vec3(0.0001)), vec3(0.92));
  col += (hash(gl_FragCoord.xy + fract(u_time) * 50.0) - 0.5) * 0.01;
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_studio', (ctx) => {
    const A = ctx.audio;
    const mode = { soft: 0, hard: 1, rim: 2, chiaroscuro: 3, lowkey: 4, highcon: 5 }[ctx.params.preset || 'soft'];
    const st = { lx: mode === 2 ? 0.82 : 0.76, ly: 0.72, sub: 0, user: false };
    ctx.shader(STUDIO_FRAG, { scale: 0.65, uniforms: { u_mode: mode, u_lp: () => [st.lx, st.ly], u_sub: () => st.sub } });
    const rd = readout(ctx);
    const W = wet(A, 3.6, 0.4);
    const chordMap = [[48, 55, 62, 67], [45, 52, 59], [52, 59, 66], [43, 50, 55, 62], [41, 48, 55], [45, 52, 57]];
    const pd = pad(A, chordMap[mode], { type: mode === 0 ? 'triangle' : 'sawtooth', cut: mode === 4 ? 320 : 680, gain: 0.038, dest: W });

    const bars = [
      ['大面积柔光', '点光源硬光'],
      ['百叶窗硬光', '裸灯聚光'],
      ['轮廓光勾边', '仅正面平光'],
      ['经典明暗对照', '更深暗调'],
      ['低调布光', '单纯欠曝(灰闷)'],
      ['高反差影调', '低反差灰调'],
    ];
    if (mode !== 3) {
      bar(ctx, bars[mode], 0, (k) => {
        st.sub = k;
        if (A.ok) { bell(A, k ? 67 : 74, { gain: 0.04, dest: W }); A.click({ freq: 2400, gain: 0.03, dur: 0.012 }); }
      });
    }

    ctx.on('down', (p) => { st.user = true; st.lx = U.clamp(p.nx, 0.05, 0.95); st.ly = U.clamp(1 - p.ny, 0.08, 0.95); });
    ctx.on('move', (p) => {
      if (p.down || p.moved) {
        st.user = true;
        const spd = p.down ? 0.35 : 0.09;
        st.lx = U.lerp(st.lx, U.clamp(p.nx, 0.05, 0.95), spd);
        st.ly = U.lerp(st.ly, U.clamp(1 - p.ny, 0.08, 0.95), spd);
      }
    });

    const labels = [
      () => st.sub ? '点光源<b>阴影边缘锐利</b>' : '大面积柔光箱<b>阴影柔和过渡</b>',
      () => st.sub ? '裸灯聚光<b>雕塑感硬影</b>' : '硬光投射<b>锐利几何光栅</b>',
      () => st.sub ? '正面平光<b>贴在背景里</b>' : '侧逆边缘光<b>从暗底浮起</b>',
      () => '单侧强光<b>厚重立体明暗</b>',
      () => st.sub ? '全局减曝光<b>灰暗缺高光</b>' : '克制低调<b>深暗托出高光</b>',
      () => st.sub ? '压缩反差<b>平淡中灰</b>' : '鲜明黑白<b>干脆冲击力</b>',
    ];
    ctx.onFrame((t) => {
      if (!st.user) {
        st.lx = 0.72 + 0.16 * Math.sin(t * 0.42);
        st.ly = 0.70 + 0.12 * Math.cos(t * 0.33);
      }
      rd.set(labels[mode]());
      if (A.ok) pd.set(U.clamp(320 + st.ly * 720 + (st.sub ? -100 : 120), 180, 2600));
    });
    const caps = ['看阴影的边缘，而不是只看亮度', '干净利落的影，雕刻出形体', '一道亮边，把主体从黑夜里托起', '一束光，托出古典油画般的重量', '大片黑影里，只留几道清醒的亮', '非黑即白的果断张力'];
    ctx.after(750, () => ctx.caption(caps[mode], 2400));
  });

  /* ================================================================== */
  /* vl_backlight — translucent backlit leaves (S009) & silhouette (S013)*/
  /* ================================================================== */
  scene('vl_backlight', (ctx) => {
    const A = ctx.audio;
    const isSil = ctx.params.preset === 'silhouette';
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 3.8, 0.45);
    const st = { sx: isSil ? 0.62 : 0.62, sy: isSil ? 0.50 : 0.42, sub: 0, user: false };

    let pd;
    if (!isSil) {
      pd = pad(A, [52, 59, 64, 71], { type: 'triangle', cut: 1100, gain: 0.045, dest: W });
      bed(A, 'pink', 0.02, 850);
      bar(ctx, ['通透逆光', '顺光(无通透)'], 0, (k) => { st.sub = k; if (A.ok) bell(A, k ? 64 : 76, { gain: 0.04, dest: W }); });
    } else {
      pd = pad(A, [45, 52, 59, 64], { type: 'triangle', cut: 700, gain: 0.045, dest: W });
      bar(ctx, ['静谧蓝月', '紧张炽焰', '落日余晖'], 0, (k) => {
        st.sub = k;
        if (A.ok) {
          pd.notes(k === 0 ? [45, 52, 59, 64] : k === 1 ? [40, 46, 52, 58] : [48, 55, 62, 67]);
          bell(A, [72, 61, 69][k], { gain: 0.05, dest: W });
        }
      });
    }

    ctx.on('down', (p) => { st.user = true; st.sx = U.clamp(p.nx, 0.08, 0.92); st.sy = U.clamp(p.ny, 0.12, 0.85); });
    ctx.on('move', (p) => {
      if (p.down || p.moved) {
        st.user = true;
        const s = p.down ? 0.35 : 0.10;
        st.sx = U.lerp(st.sx, U.clamp(p.nx, 0.08, 0.92), s);
        st.sy = U.lerp(st.sy, U.clamp(p.ny, 0.12, 0.85), s);
      }
    });

    const rnd = U.seeded(19);
    // generate organic leaves hanging from right-upper branches
    const leaves = Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 1.15 - 0.15;
      return {
        bx: 0.44 + rnd() * 0.50,
        by: 0.16 + rnd() * 0.54,
        len: 44 + rnd() * 58,
        wid: 22 + rnd() * 28,
        ang: -0.9 + rnd() * 1.8,
        ph: rnd() * TAU,
        hue: 48 + rnd() * 44, // warm olive-gold to spring green
        z: 0.4 + rnd() * 0.6,
        a,
      };
    });
    const strands = Array.from({ length: 36 }, () => ({ x: 0.48 + rnd() * 0.46, y: 0.08 + rnd() * 0.35, len: 70 + rnd() * 130, ph: rnd() * TAU, curve: (rnd() - 0.5) * 45 }));
    const birds = Array.from({ length: 7 }, (_, i) => ({ x: 0.25 + i * 0.07 + rnd() * 0.04, y: 0.24 + (i % 3) * 0.045, ph: rnd() * TAU, sp: 0.015 + rnd() * 0.01 }));

    function drawLeaf(g, x, y, len, wid, ang, fill, rim, vein, alpha) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(len * 0.25, -wid, len * 0.78, -wid * 0.85, len, 0);
      g.bezierCurveTo(len * 0.78, wid * 0.85, len * 0.25, wid, 0, 0);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      // internal translucent veins
      if (alpha > 0.05) {
        g.strokeStyle = vein;
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(2, 0); g.lineTo(len * 0.92, 0);
        for (let k = 1; k <= 5; k++) {
          const vx = len * (k * 0.16);
          const vy = wid * 0.52 * Math.sin((k / 6) * Math.PI);
          g.moveTo(vx, 0); g.quadraticCurveTo(vx + len * 0.07, -vy * 0.5, vx + len * 0.13, -vy);
          g.moveTo(vx, 0); g.quadraticCurveTo(vx + len * 0.07, vy * 0.5, vx + len * 0.13, vy);
        }
        g.stroke();
      }
      // bright rim outline
      if (rim) { g.strokeStyle = rim; g.lineWidth = 1.6; g.stroke(); }
      g.restore();
    }

    ctx.onFrame((t, dt) => {
      if (!st.user) {
        st.sx = 0.64 + 0.12 * Math.sin(t * 0.32);
        st.sy = (isSil ? 0.46 : 0.42) + 0.08 * Math.cos(t * 0.24);
      }
      const g = C.g, w = C.w, h = C.h;
      const sx = st.sx * w, sy = st.sy * h;

      if (!isSil) {
        // S009 Backlighting
        const backlit = st.sub === 0;
        const bg = g.createRadialGradient(sx, sy, 10, sx, sy, Math.max(w, h) * 0.95);
        if (backlit) {
          bg.addColorStop(0, '#fff7dc');
          bg.addColorStop(0.11, '#f4c772');
          bg.addColorStop(0.32, '#433822');
          bg.addColorStop(0.7, '#121814');
          bg.addColorStop(1, '#070a09');
        } else {
          bg.addColorStop(0, '#1e2724');
          bg.addColorStop(1, '#0a0d0d');
        }
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // soft controlled sun disc (no harsh overexposed washout)
        if (backlit) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.drawImage(glowSprite('rgba(255,220,140,0.45)', 128), sx - 170, sy - 170, 340, 340);
          g.fillStyle = 'rgba(255,250,232,0.92)';
          g.beginPath(); g.arc(sx, sy, 22, 0, TAU); g.fill();
          g.restore();
        }

        // fine backlit hair/gossamer strands
        g.save();
        for (const s of strands) {
          const x0 = s.x * w, y0 = s.y * h;
          const sway = Math.sin(t * 1.1 + s.ph) * 16;
          const d = Math.hypot(x0 - sx, y0 - sy) / Math.max(w, h);
          const glow = backlit ? Math.exp(-d * 3.8) : 0.05;
          g.strokeStyle = backlit ? `rgba(255,236,178,${0.12 + glow * 0.85})` : 'rgba(90,105,95,0.22)';
          g.lineWidth = backlit ? 0.9 + glow * 1.1 : 0.8;
          g.beginPath();
          g.moveTo(x0, y0);
          g.quadraticCurveTo(x0 + s.curve + sway * 0.5, y0 + s.len * 0.5, x0 + sway, y0 + s.len);
          g.stroke();
        }
        g.restore();

        // slender branches
        g.strokeStyle = '#0d100c'; g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(w * 1.02, h * 0.24); g.quadraticCurveTo(w * 0.72, h * 0.34, w * 0.44, h * 0.52);
        g.moveTo(w * 0.86, h * 0.12); g.quadraticCurveTo(w * 0.68, h * 0.26, w * 0.50, h * 0.24);
        g.stroke();

        // translucent backlit leaves
        const sc = Math.min(w, h) / 760;
        for (const lf of leaves) {
          const lx = lf.bx * w, ly = lf.by * h;
          const sway = Math.sin(t * 1.25 + lf.ph) * 0.08;
          const d = Math.hypot(lx - sx, ly - sy) / Math.max(w, h);
          const trans = backlit ? Math.exp(-d * 3.4) : 0;
          const hHue = lf.hue - trans * 18;
          const sat = backlit ? 56 + trans * 38 : 26;
          const lit = backlit ? 16 + trans * 46 : 20;
          const fill = `hsla(${hHue},${sat}%,${lit}%,${backlit ? 0.86 - trans * 0.14 : 0.96})`;
          const rim = backlit ? `rgba(255,245,195,${0.25 + trans * 0.75})` : 'rgba(130,150,130,0.18)';
          const vein = `rgba(255,248,200,${0.12 + trans * 0.72})`;
          drawLeaf(g, lx, ly, lf.len * sc, lf.wid * sc, lf.ang + sway, fill, rim, vein, trans);
        }
        rd.set(backlit ? '光穿叶片<b>边缘发亮通透</b>' : '顺光照射<b>叶片不透明</b>');
      } else {
        // S013 Silhouette — pure crisp outline against vivid luminous sky
        const palettes = [
          ['#050a18', '#142a52', '#5280b8', '#d8ecff', '#eef7ff'], // serene blue moon
          ['#160306', '#560b12', '#c83416', '#ff8c2e', '#ffe099'], // tense crimson flame
          ['#120b24', '#46224e', '#ba4e58', '#f8a45c', '#fff0c2'], // calm sunset glow
        ][st.sub];
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, palettes[0]);
        sky.addColorStop(0.36, palettes[1]);
        sky.addColorStop(0.68, palettes[2]);
        sky.addColorStop(0.88, palettes[3]);
        sky.addColorStop(1, palettes[1]);
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        // huge celestial disc behind silhouette
        const rad = Math.min(w, h) * (st.sub === 1 ? 0.24 : 0.18);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite(st.sub === 0 ? 'rgba(170,210,255,0.45)' : 'rgba(255,150,70,0.48)', 128), sx - rad * 2.5, sy - rad * 2.5, rad * 5, rad * 5);
        g.restore();
        g.fillStyle = palettes[4];
        g.beginPath(); g.arc(sx, sy, rad, 0, TAU); g.fill();

        // tense mode subtle heat/cloud wisps
        if (st.sub === 1) {
          g.fillStyle = 'rgba(20,2,4,0.28)';
          for (let i = 0; i < 4; i++) {
            const cy = h * (0.24 + i * 0.13);
            const cx = ((w * 0.3 * i + t * (14 + i * 5)) % (w + 400)) - 200;
            g.beginPath(); g.ellipse(cx, cy, 180 + i * 40, 12 + i * 4, 0, 0, TAU); g.fill();
          }
        }

        // gliding bird silhouettes
        g.strokeStyle = '#040407'; g.lineWidth = 2.2;
        for (const b of birds) {
          b.x = (b.x + b.sp * dt) % 1.15;
          const bx = (b.x - 0.08) * w, by = b.y * h + Math.sin(t * 2 + b.ph) * 6;
          const flap = Math.sin(t * 6.5 + b.ph) * 5;
          g.beginPath();
          g.moveTo(bx - 10, by + flap); g.quadraticCurveTo(bx - 4, by - 4, bx, by);
          g.quadraticCurveTo(bx + 4, by - 4, bx + 10, by + flap);
          g.stroke();
        }

        // razor-sharp ink-black hillcrest + lone tree + standing figure (right-center)
        const hillY = (nx) => h * (0.76 - 0.14 * Math.exp(-Math.pow((nx - 0.64) * 3.4, 2)) - 0.04 * Math.sin(nx * 5.2));
        g.fillStyle = '#040407';
        g.beginPath();
        g.moveTo(0, h);
        for (let i = 0; i <= 80; i++) { const nx = i / 80; g.lineTo(nx * w, hillY(nx)); }
        g.lineTo(w, h); g.closePath(); g.fill();

        // solitary sculptural pine at x=0.72
        const tx = w * 0.72, ty = hillY(0.72) + 4, sc = h / 760;
        g.strokeStyle = '#040407'; g.lineWidth = 8 * sc; g.lineCap = 'round';
        g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx - 14 * sc, ty - 95 * sc, tx + 6 * sc, ty - 190 * sc); g.stroke();
        const crowns = [[-45, -110, 62, 16], [42, -135, 58, 15], [-28, -162, 52, 14], [18, -190, 48, 13], [-5, -206, 32, 11]];
        for (const [ox, oy, rx, ry] of crowns) {
          g.beginPath(); g.ellipse(tx + ox * sc, ty + oy * sc, rx * sc, ry * sc, ox * 0.004, 0, TAU); g.fill();
        }
        // traveler silhouette at x=0.58 looking toward light
        const fx = w * 0.58, fy = hillY(0.58) + 3;
        g.beginPath();
        g.arc(fx, fy - 76 * sc, 7.5 * sc, 0, TAU);
        g.moveTo(fx - 9 * sc, fy - 66 * sc);
        g.lineTo(fx - 13 * sc, fy - 24 * sc); g.lineTo(fx - 6 * sc, fy); g.lineTo(fx - 1 * sc, fy);
        g.lineTo(fx + 1 * sc, fy - 28 * sc); g.lineTo(fx + 4 * sc, fy); g.lineTo(fx + 9 * sc, fy);
        g.lineTo(fx + 11 * sc, fy - 26 * sc); g.lineTo(fx + 9 * sc, fy - 66 * sc);
        g.closePath(); g.fill();

        rd.set(st.sub === 0 ? '极简轮廓<b>静谧剪影</b>' : st.sub === 1 ? '红黑张力<b>紧张剪影</b>' : '暮色轮廓<b>余晖剪影</b>');
      }
    });
    ctx.after(800, () => ctx.caption(isSil ? '删去内部细节，轮廓本身会说话' : '光透出脉络，万物都轻盈了', 2400));
  });

  /* ================================================================== */
  /* vl_dof — optical bokeh (S014) & shallow depth of field (S015)       */
  /* ================================================================== */
  scene('vl_dof', (ctx) => {
    const A = ctx.audio;
    const isDoF = ctx.params.preset === 'dof';
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 4.0, 0.45);
    const pd = pad(A, isDoF ? [50, 57, 64, 69] : [48, 55, 62, 71], { type: 'triangle', cut: 950, gain: 0.042, dest: W });
    const tick = throttle(90);

    if (!isDoF) {
      // S014: Bokeh
      const st = { shape: 0, ap: 0.85, px: 0.5, py: 0.5, user: false };
      bar(ctx, ['圆形大光圈', '六边形光圈', '气泡洋葱圈'], 0, (k) => { st.shape = k; if (A.ok) bell(A, [72, 76, 79][k], { gain: 0.04, dest: W }); });
      ctx.on('move', (p) => {
        st.px = U.lerp(st.px, p.nx, 0.12); st.py = U.lerp(st.py, p.ny, 0.12);
        if (p.down) { st.user = true; st.ap = U.clamp(1.15 - p.ny * 1.1, 0.08, 1.0); }
      });
      ctx.on('wheel', (_p, e) => { st.user = true; st.ap = U.clamp(st.ap - e.deltaY * 0.0008, 0.08, 1.0); });

      const rnd = U.seeded(77);
      const colors = [[255, 198, 118], [255, 138, 158], [130, 208, 255], [255, 232, 168], [190, 155, 255], [140, 240, 215]];
      const orbs = Array.from({ length: 84 }, () => {
        const col = colors[Math.floor(rnd() * colors.length)];
        return { x: rnd(), y: 0.05 + rnd() * 0.88, z: 0.25 + rnd() * 0.75, baseR: 12 + rnd() * 48, col, ph: rnd() * TAU, bright: 0.35 + rnd() * 0.65 };
      }).sort((a, b) => a.z - b.z);

      function drawBokehDisc(g, x, y, r, c, alpha, shape) {
        g.save();
        g.translate(x, y);
        const path = () => {
          g.beginPath();
          if (shape === 1) {
            for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.26; if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
            g.closePath();
          } else {
            g.arc(0, 0, r, 0, TAU);
          }
        };
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
        if (shape === 2) {
          // soap-bubble / onion-ring bokeh
          gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.14})`);
          gr.addColorStop(0.55, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.22})`);
          gr.addColorStop(0.74, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.12})`);
          gr.addColorStop(0.92, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.82})`);
          gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        } else {
          gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.56})`);
          gr.addColorStop(0.75, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.44})`);
          gr.addColorStop(0.94, `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.64})`);
          gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        }
        path(); g.fillStyle = gr; g.fill();
        if (shape === 2 && r > 14) {
          g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${alpha * 0.24})`;
          g.lineWidth = 0.8;
          g.beginPath(); g.arc(0, 0, r * 0.68, 0, TAU); g.stroke();
        }
        g.restore();
      }

      ctx.onFrame((t) => {
        if (!st.user) st.ap = 0.78 + 0.14 * Math.sin(t * 0.45);
        const g = C.g, w = C.w, h = C.h;
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070812'); bg.addColorStop(0.55, '#121022'); bg.addColorStop(1, '#090910');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        g.save();
        g.globalCompositeOperation = 'lighter';
        const ox = (st.px - 0.5) * 44, oy = (st.py - 0.5) * 28;
        const sc = Math.min(w, h) / 800;
        for (const o of orbs) {
          const x = o.x * w - ox * o.z + Math.sin(t * 0.25 + o.ph) * 6;
          const y = o.y * h - oy * o.z + Math.cos(t * 0.2 + o.ph) * 4;
          const r = Math.max(2.2, o.baseR * sc * (0.12 + st.ap * 1.15) * o.z);
          const tw = 0.78 + 0.22 * Math.sin(t * 1.5 + o.ph);
          const a = o.bright * tw * U.lerp(0.85, 0.36, st.ap * o.z);
          drawBokehDisc(g, x, y, r, o.col, a, st.shape);
        }
        g.restore();

        // crisp tack-sharp foreground raindrop blossom branch (upper-right)
        g.save();
        g.translate((st.px - 0.5) * 14, (st.py - 0.5) * 8);
        const bx0 = w * 1.02, by0 = h * 0.30, bx1 = w * 0.58, by1 = h * 0.48;
        g.strokeStyle = '#120e14'; g.lineWidth = 4.5 * sc; g.lineCap = 'round';
        g.beginPath(); g.moveTo(bx0, by0); g.quadraticCurveTo(w * 0.78, h * 0.34, bx1, by1); g.stroke();
        g.strokeStyle = 'rgba(255,215,175,0.42)'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(bx0, by0 - 2); g.quadraticCurveTo(w * 0.78, h * 0.34 - 2, bx1, by1 - 2); g.stroke();
        // sharp crisp hanging rain droplets + glass buds
        const drops = [[0.61, 0.47, 8], [0.68, 0.43, 10], [0.76, 0.38, 7], [0.85, 0.35, 9]];
        for (const [dx, dy, dr] of drops) {
          const x = dx * w, y = dy * h + dr * sc;
          g.fillStyle = 'rgba(220,238,255,0.22)';
          g.strokeStyle = 'rgba(255,245,230,0.88)';
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(x, y - dr * 1.6 * sc);
          g.bezierCurveTo(x + dr * sc, y - dr * 0.2 * sc, x + dr * 0.9 * sc, y + dr * sc, x, y + dr * sc);
          g.bezierCurveTo(x - dr * 0.9 * sc, y + dr * sc, x - dr * sc, y - dr * 0.2 * sc, x, y - dr * 1.6 * sc);
          g.fill(); g.stroke();
          // razor-sharp specular pinpoint inside drop
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(x - dr * 0.28 * sc, y + dr * 0.2 * sc, 2.1 * sc, 0, TAU); g.fill();
        }
        g.restore();

        const fNum = U.lerp(11, 1.2, st.ap);
        rd.set(`焦外弥散光斑<b>f/${fNum.toFixed(1)}</b>`);
      });
      ctx.after(800, () => ctx.caption('前景清澈如镜，远灯化作柔梦', 2500));
    } else {
      // S015: Shallow depth of field — interactive receding lantern corridor
      const st = { focus: 0.48, target: 0.48, shallow: 1, lastIdx: 2, user: false };
      bar(ctx, ['浅景深 f/1.2', '深景深 f/16'], 0, (k) => { st.shallow = k === 0 ? 1 : 0; if (A.ok) bell(A, k ? 67 : 76, { gain: 0.045, dest: W }); });
      const items = [
        { z: 0.14, x: 0.84, y: 0.66, dist: '0.8m', col: '#ffbe73' },
        { z: 0.28, x: 0.72, y: 0.58, dist: '1.4m', col: '#ffd28e' },
        { z: 0.42, x: 0.61, y: 0.51, dist: '2.2m', col: '#ffe0a8' },
        { z: 0.56, x: 0.52, y: 0.45, dist: '3.6m', col: '#ffc985' },
        { z: 0.70, x: 0.44, y: 0.40, dist: '5.8m', col: '#ffb36c' },
        { z: 0.83, x: 0.37, y: 0.36, dist: '9.5m', col: '#ff9d5c' },
        { z: 0.94, x: 0.31, y: 0.33, dist: '16m', col: '#ff8e52' },
      ];
      const setFocusFromX = (nx) => {
        st.user = true;
        // map right-to-left (or directly nearest lantern)
        st.target = U.clamp(U.lerp(0.94, 0.14, (nx - 0.25) / 0.65), 0.12, 0.96);
      };
      ctx.on('down', (p) => setFocusFromX(p.nx));
      ctx.on('move', (p) => { if (p.down || p.moved) setFocusFromX(p.nx); });

      ctx.onFrame((t, dt) => {
        if (!st.user) st.target = 0.46 + 0.32 * Math.sin(t * 0.45);
        st.focus = U.lerp(st.focus, st.target, Math.min(1, dt * 6));
        const g = C.g, w = C.w, h = C.h;
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070a14'); bg.addColorStop(0.5, '#0e1320'); bg.addColorStop(1, '#08090e');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // receding bridge perspective rails
        g.save();
        g.strokeStyle = 'rgba(130,150,185,0.16)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(w * 0.26, h * 0.36); g.lineTo(w * 0.98, h * 0.88); g.stroke();
        g.beginPath(); g.moveTo(w * 0.26, h * 0.37); g.lineTo(w * 0.56, h * 0.98); g.stroke();
        g.restore();

        // draw back-to-front
        let closestIdx = 0, bestD = 9;
        items.forEach((it, idx) => { const d = Math.abs(it.z - st.focus); if (d < bestD) { bestD = d; closestIdx = idx; } });
        if (closestIdx !== st.lastIdx) {
          st.lastIdx = closestIdx;
          if (tick() && A.ok) { A.click({ freq: 2600, gain: 0.04, dur: 0.012 }); bell(A, 69 + (6 - closestIdx) * 2, { gain: 0.032, rel: 0.8, dest: W }); }
        }

        const sc = Math.min(w, h) / 760;
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          const blur = st.shallow ? Math.abs(it.z - st.focus) * 26 : 0;
          const x = it.x * w, y = it.y * h;
          const sz = U.lerp(66, 15, it.z) * sc;
          const sharp = Math.max(0, 1 - blur / 7);

          g.save();
          if (blur > 0.6 && 'filter' in g) g.filter = `blur(${Math.min(18, blur).toFixed(1)}px)`;
          // post
          g.strokeStyle = `rgba(36,42,56,${0.6 + sharp * 0.35})`;
          g.lineWidth = Math.max(1.5, sz * 0.09);
          g.beginPath(); g.moveTo(x, y + sz * 0.7); g.lineTo(x, y + sz * 3.8); g.stroke();
          // warm glow halo
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.drawImage(glowSprite('rgba(255,180,95,0.48)', 64), x - sz * 2.2, y - sz * 2.2, sz * 4.4, sz * 4.4);
          g.restore();
          // lantern body
          g.fillStyle = it.col;
          g.beginPath();
          if (g.roundRect) g.roundRect(x - sz * 0.42, y - sz * 0.62, sz * 0.84, sz * 1.24, sz * 0.16);
          else g.rect(x - sz * 0.42, y - sz * 0.62, sz * 0.84, sz * 1.24);
          g.fill();
          // crisp brass cage & glowing filament visible when sharp!
          g.strokeStyle = `rgba(28,22,18,${0.4 + sharp * 0.6})`;
          g.lineWidth = Math.max(1, sz * 0.06);
          g.stroke();
          if (sharp > 0.25) {
            g.strokeStyle = `rgba(255,252,240,${sharp * 0.95})`;
            g.lineWidth = 1.6;
            g.beginPath();
            g.moveTo(x - sz * 0.12, y + sz * 0.25);
            g.bezierCurveTo(x - sz * 0.14, y - sz * 0.32, x + sz * 0.14, y - sz * 0.32, x + sz * 0.12, y + sz * 0.25);
            g.stroke();
            // top cap
            g.fillStyle = '#1b1815';
            g.fillRect(x - sz * 0.48, y - sz * 0.74, sz * 0.96, sz * 0.14);
            g.fillRect(x - sz * 0.48, y + sz * 0.60, sz * 0.96, sz * 0.12);
          }
          g.restore();

          // subtle focus bracket around sharpest lantern
          if (i === closestIdx && st.shallow) {
            const b = sz * 0.95;
            g.strokeStyle = 'rgba(255,240,200,0.48)'; g.lineWidth = 1.2;
            const c = 8;
            g.beginPath();
            g.moveTo(x - b, y - b + c); g.lineTo(x - b, y - b); g.lineTo(x - b + c, y - b);
            g.moveTo(x + b - c, y - b); g.lineTo(x + b, y - b); g.lineTo(x + b, y - b + c);
            g.moveTo(x - b, y + b - c); g.lineTo(x - b, y + b); g.lineTo(x - b + c, y + b);
            g.moveTo(x + b - c, y + b); g.lineTo(x + b, y + b); g.lineTo(x + b, y + b - c);
            g.stroke();
          }
        }
        rd.set(st.shallow ? `对焦距离 ${items[closestIdx].dist}<b>f/1.2 浅景深</b>` : '全域清晰<b>f/16 深景深</b>');
      });
      ctx.after(800, () => ctx.caption('视线自然落进唯一清晰的平面', 2500));
    }
  });

  /* ================================================================== */
  /* vl_optics — halation (S016) / dreamy glow (S017) / lens flare (S018)*/
  /* ================================================================== */
  const OPTICS_FRAG = `
uniform float u_mode; uniform vec2 u_src; uniform float u_sub;
vec3 neonScene(vec2 uv, float asp, vec2 src){
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 c = mix(vec3(0.008, 0.012, 0.024), vec3(0.022, 0.026, 0.044), uv.y);
  // dark night building facade
  float bld = step(0.18, uv.y) * step(uv.x, 0.92) * step(0.32, uv.x);
  c = mix(c, vec3(0.018, 0.02, 0.03), bld);
  // razor-bright warm-white cinema neon window & vertical sign tubes
  float win = smoothstep(0.006, 0.0, max(abs(uv.x - 0.62) - 0.14, abs(uv.y - 0.56) - 0.10));
  float frameBar = smoothstep(0.009, 0.002, abs(uv.x - 0.62)) + smoothstep(0.009, 0.002, abs(uv.y - 0.56));
  float litWin = win * (1.0 - clamp(frameBar, 0.0, 1.0));
  c += vec3(1.55, 1.48, 1.32) * litWin;
  // neon tube strip
  float tube = smoothstep(0.007, 0.001, abs(uv.x - 0.42)) * step(0.34, uv.y) * step(uv.y, 0.72);
  c += vec3(1.6, 1.55, 1.45) * tube;
  // movable blazing streetlamp bulb
  vec2 sp = vec2(src.x * asp, src.y);
  float bulb = smoothstep(0.028, 0.012, length(q - sp));
  c += vec3(1.8, 1.72, 1.52) * bulb;
  // wet asphalt reflection
  if (uv.y < 0.24) {
    float d = 0.24 - uv.y;
    float rip = (noise(vec2(q.x * 36.0, uv.y * 140.0)) - 0.5) * 0.015;
    float refWin = smoothstep(0.15, 0.0, abs(uv.x + rip - 0.62)) * exp(-d * 8.0);
    float refBulb = smoothstep(0.06, 0.0, abs(uv.x + rip - src.x)) * exp(-d * 9.0);
    c = vec3(0.01, 0.012, 0.02) + vec3(1.1, 0.98, 0.85) * (refWin * 0.4 + refBulb * 0.55);
  }
  return c;
}
vec3 dreamScene(vec2 uv, float asp, vec2 src){
  vec2 q = vec2(uv.x * asp, uv.y);
  vec2 sp = vec2(src.x * asp, src.y);
  // sunlit interior wall + arched open window
  vec3 wall = mix(vec3(0.12, 0.10, 0.13), vec3(0.24, 0.18, 0.19), uv.y);
  vec2 wc = vec2((uv.x - 0.60) * asp, uv.y - 0.46);
  float inArch = step(abs(wc.x), 0.26) * step(-0.26, wc.y) * step(length(vec2(wc.x, max(wc.y - 0.12, 0.0))), 0.26);
  vec3 sky = mix(vec3(1.05, 0.76, 0.66), vec3(1.25, 1.08, 0.92), smoothstep(-0.2, 0.35, wc.y));
  sky += vec3(1.1, 0.95, 0.78) * exp(-length(q - sp) * 4.0) * 0.9;
  // wooden muntins
  float grid = smoothstep(0.010, 0.003, abs(wc.x)) + smoothstep(0.010, 0.003, abs(wc.y - 0.02));
  vec3 c = mix(wall, sky * (1.0 - clamp(grid, 0.0, 1.0) * 0.88), inArch);
  // soft sheer curtain fold on right
  float fold = sin(uv.x * 55.0 + sin(uv.y * 5.0 + u_time * 0.6) * 1.4) * 0.5 + 0.5;
  float curt = smoothstep(0.70, 0.84, uv.x + sin(uv.y * 4.0 + u_time * 0.5) * 0.03);
  c = mix(c, mix(vec3(0.55, 0.45, 0.48), vec3(1.15, 1.0, 0.92), fold * 0.75 + 0.2), curt * 0.65);
  // glowing blossom specks
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 bp = vec2(0.45 + hash1(fi * 11.3) * 0.42, 0.28 + hash1(fi * 23.7) * 0.52);
    bp.y += sin(u_time * 0.4 + fi) * 0.025;
    float d = length((uv - bp) * vec2(asp, 1.0));
    c += vec3(1.35, 1.05, 0.88) * smoothstep(0.022, 0.005, d);
  }
  return c;
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 col = vec3(0.0);

  if (u_mode < 0.5) {
    // S016: Photographic Halation (red-orange emulsion scatter around bright high-contrast edges)
    vec3 baseC = neonScene(uv, asp, u_src);
    vec3 halo = vec3(0.0);
    if (u_sub < 0.5) {
      for (int i = 0; i < 16; i++) {
        float a = float(i) * TAU / 16.0;
        vec2 dir = vec2(cos(a) / asp, sin(a));
        vec3 s1 = neonScene(uv + dir * 0.012, asp, u_src);
        vec3 s2 = neonScene(uv + dir * 0.028, asp, u_src);
        vec3 s3 = neonScene(uv + dir * 0.052, asp, u_src);
        float b1 = max(dot(s1, vec3(0.3, 0.6, 0.1)) - 0.75, 0.0);
        float b2 = max(dot(s2, vec3(0.3, 0.6, 0.1)) - 0.75, 0.0);
        float b3 = max(dot(s3, vec3(0.3, 0.6, 0.1)) - 0.75, 0.0);
        halo += vec3(1.0, 0.24, 0.04) * b1 * 0.095 + vec3(0.95, 0.11, 0.02) * b2 * 0.068 + vec3(0.75, 0.05, 0.01) * b3 * 0.042;
      }
    }
    col = baseC + halo * (1.0 - smoothstep(0.9, 1.4, dot(baseC, vec3(0.33))) * 0.55);
  } else if (u_mode < 1.5) {
    // S017: Dreamy Diffusion / Pro-Mist Glow (sub: 0=1/4 dreamy, 1=sharp, 2=excessive)
    vec3 baseC = dreamScene(uv, asp, u_src);
    if (u_sub > 0.5 && u_sub < 1.5) {
      col = baseC;
    } else {
      float rad = u_sub < 0.5 ? 0.026 : 0.068;
      vec3 blur = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        float a = float(i) * TAU / 16.0;
        vec2 d1 = vec2(cos(a) / asp, sin(a)) * rad;
        vec2 d2 = vec2(cos(a + 0.2) / asp, sin(a + 0.2)) * rad * 2.1;
        blur += dreamScene(uv + d1, asp, u_src) * 0.042 + dreamScene(uv + d2, asp, u_src) * 0.0205;
      }
      vec3 bloom = max(blur - vec3(0.28), vec3(0.0));
      if (u_sub < 0.5) {
        col = mix(baseC, blur, 0.26) + bloom * vec3(1.08, 0.96, 1.02) * 0.85;
      } else {
        col = mix(baseC, blur, 0.82) + bloom * 1.15;
      }
    }
  } else {
    // S018: Multi-element optical lens flare (sub: 0=anamorphic, 1=vintage spherical)
    vec2 src = u_src;
    vec2 sp = vec2(src.x * asp, src.y);
    vec2 ctr = vec2(0.5 * asp, 0.5);
    // dark twilight sky & partial mountain/tower occluder
    col = mix(vec3(0.015, 0.022, 0.042), vec3(0.045, 0.055, 0.09), uv.y);
    float ridge = 0.28 + 0.14 * exp(-pow(abs(uv.x - 0.42) * 5.2, 2.0)) + 0.05 * fbm(vec2(q.x * 2.4, 1.2));
    float occPix = step(uv.y, ridge);
    // occlusion factor of sun behind ridge
    float ridgeAtSrc = 0.28 + 0.14 * exp(-pow(abs(src.x - 0.42) * 5.2, 2.0)) + 0.05 * fbm(vec2(sp.x * 2.4, 1.2));
    float vis = smoothstep(ridgeAtSrc - 0.035, ridgeAtSrc + 0.04, src.y);

    // sun core + starburst diffraction spikes
    vec2 d = q - sp;
    float r = length(d);
    float ang = atan(d.y, d.x);
    float star = pow(max(abs(cos(ang * 3.0)), 0.0001), 18.0) + pow(max(abs(cos(ang * 3.0 + PI * 0.5)), 0.0001), 24.0) * 0.6;
    vec3 sunCol = u_sub < 0.5 ? vec3(0.86, 0.94, 1.0) : vec3(1.0, 0.86, 0.62);
    col = mix(col, vec3(0.01, 0.012, 0.018), occPix);
    col += sunCol * (exp(-r * 22.0) * 2.4 + exp(-r * 5.5) * 0.65 + star * exp(-r * 7.0) * 0.85) * vis;

    // anamorphic horizontal cyan streak OR vintage warm veil
    if (u_sub < 0.5) {
      float streak = exp(-abs(d.y) * 58.0) * exp(-abs(d.x) * 1.15);
      float streak2 = exp(-abs(d.y) * 16.0) * exp(-abs(d.x) * 2.2) * 0.35;
      col += vec3(0.28, 0.68, 1.0) * (streak * 1.35 + streak2) * vis;
    } else {
      col += vec3(1.0, 0.62, 0.28) * exp(-r * 2.1) * 0.32 * vis;
    }

    // internal lens reflection ghosts along optical axis through center
    vec2 axis = ctr - sp;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float pos = -0.35 + fi * 0.46;
      if (i == 1) pos = 0.32;
      vec2 gp = sp + axis * pos;
      float gr = 0.025 + hash1(fi * 13.7) * 0.085;
      float gd = length(q - gp);
      // chromatic shifted ghosts
      float gR = smoothstep(gr * 1.06, gr * 0.82, length(q - (gp + axis * 0.015)));
      float gG = smoothstep(gr, gr * 0.78, gd);
      float gB = smoothstep(gr * 0.94, gr * 0.72, length(q - (gp - axis * 0.015)));
      float ring = smoothstep(gr * 0.55, gr * 0.96, gd) * 0.7 + 0.3;
      vec3 gc = vec3(gR, gG, gB) * ring;
      vec3 tint = hsv2rgb(vec3(fract(fi * 0.17 + (u_sub < 0.5 ? 0.52 : 0.06)), 0.55, 1.0));
      col += gc * tint * (0.14 + 0.10 * hash1(fi * 5.3)) * vis;
    }
    // large subtle rainbow diffraction halo opposite center
    vec2 hp = ctr + axis * 0.75;
    float hd = abs(length(q - hp) - 0.28);
    float hrR = exp(-pow(abs(hd - 0.012) * 60.0, 2.0));
    float hrG = exp(-pow(hd * 60.0 + 0.0001, 2.0));
    float hrB = exp(-pow(abs(hd + 0.012) * 60.0, 2.0));
    col += vec3(hrR, hrG, hrB) * 0.22 * vis * smoothstep(0.1, 0.5, length(axis));
  }
  col = col / (1.0 + col * 0.38);
  col = pow(max(col, vec3(0.0001)), vec3(0.94));
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_optics', (ctx) => {
    const A = ctx.audio;
    const mode = { halation: 0, dreamy: 1, flare: 2 }[ctx.params.preset || 'halation'];
    const st = { sx: mode === 2 ? 0.68 : 0.76, sy: mode === 2 ? 0.66 : 0.64, sub: 0, user: false };
    ctx.shader(OPTICS_FRAG, { scale: 0.7, uniforms: { u_mode: mode, u_src: () => [st.sx, st.sy], u_sub: () => st.sub } });
    const rd = readout(ctx);
    const W = wet(A, 4.0, 0.45);
    const pd = pad(A, mode === 0 ? [45, 52, 59, 64] : mode === 1 ? [53, 60, 65, 72] : [50, 57, 64, 71], { type: 'triangle', cut: 850, gain: 0.042, dest: W });

    const menus = [
      ['胶片光晕 (开启)', '数码直出 (关闭)'],
      ['1/4 黑柔 (记忆感)', '清晰原图', '过度柔化 (失细节)'],
      ['变形宽银幕光带', '复古球面光斑'],
    ];
    bar(ctx, menus[mode], 0, (k) => { st.sub = k; if (A.ok) bell(A, [72, 67, 64][k], { gain: 0.045, dest: W }); });

    ctx.on('down', (p) => { st.user = true; st.sx = U.clamp(p.nx, 0.08, 0.92); st.sy = U.clamp(1 - p.ny, 0.14, 0.90); });
    ctx.on('move', (p) => {
      if (p.down || p.moved) {
        st.user = true;
        const spd = p.down ? 0.35 : 0.10;
        st.sx = U.lerp(st.sx, U.clamp(p.nx, 0.08, 0.92), spd);
        st.sy = U.lerp(st.sy, U.clamp(1 - p.ny, 0.14, 0.90), spd);
      }
    });

    ctx.onFrame((t) => {
      if (!st.user) {
        st.sx = 0.66 + 0.16 * Math.sin(t * 0.42);
        st.sy = 0.62 + 0.12 * Math.cos(t * 0.31);
      }
      if (mode === 0) rd.set(st.sub ? '无片基散射<b>数码硬边</b>' : '片基红橙反散射<b>胶片光晕</b>');
      else if (mode === 1) rd.set(['高光轻柔晕散<b>记忆质感</b>', '无扩散滤镜<b>锐利原像</b>', '过度柔焦<b>细节模糊</b>'][st.sub]);
      else rd.set(st.sub ? '球面多片镜组<b>彩虹光斑</b>' : '柱面镜头折射<b>青蓝横向光带</b>');
      if (A.ok) pd.set(U.clamp(450 + st.sy * 850, 220, 3000));
    });
    const caps = ['高光边缘渗出一圈温热的红橙', '像隔着一层轻柔的记忆去看光', '光在镜片之间弹跳出临场感'];
    ctx.after(800, () => ctx.caption(caps[mode], 2400));
  });

  /* ================================================================== */
  /* vl_caustics — interactive refractive water caustics (S019)          */
  /* ================================================================== */
  const CAUSTICS_FRAG = `
uniform float u_sub; uniform vec3 u_r0; uniform vec3 u_r1; uniform vec3 u_r2;
float caustLayer(vec2 p, float t){
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash2(i + g);
      o = 0.5 + 0.42 * sin(t * 1.15 + TAU * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  float edge = sqrt(d2) - sqrt(d1);
  return exp(-edge * 6.5);
}
float caustVal(vec2 p, float t){
  float c1 = caustLayer(p * 3.2 + vec2(t * 0.12, -t * 0.08), t);
  float c2 = caustLayer(p * 4.8 - vec2(t * 0.09, t * 0.14) + vec2(3.7, 1.9), t * 1.25);
  return pow(max(c1 * 0.65 + c2 * 0.55, 0.0001), 1.6);
}
vec2 ripDisp(vec2 q, vec3 r){
  if (r.z < 0.0 || r.z > 4.5) return vec2(0.0);
  vec2 d = q - r.xy;
  float dist = length(d) + 0.0001;
  float wave = sin((dist - r.z * 0.55) * 28.0) * exp(-abs(dist - r.z * 0.55) * 6.0) * exp(-r.z * 0.85);
  return (d / dist) * wave * 0.045;
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  // gentle pool-floor perspective warp
  vec2 p = vec2((uv.x - 0.5) * asp / (0.62 + uv.y * 0.55), uv.y / (0.62 + uv.y * 0.55));
  vec2 disp = ripDisp(q, u_r0) + ripDisp(q, u_r1) + ripDisp(q, u_r2);
  vec2 pw = p + disp;

  // chromatic dispersion RGB caustic sampling
  float cR = caustVal(pw + vec2(0.009, 0.004), u_time);
  float cG = caustVal(pw, u_time);
  float cB = caustVal(pw - vec2(0.009, 0.005), u_time);
  vec3 caust = vec3(cR, cG, cB);

  // subtle tiled pool floor vs deep ocean sand
  vec3 baseC;
  if (u_sub < 0.5) {
    vec2 tile = abs(fract(pw * 6.5) - 0.5);
    float grout = smoothstep(0.47, 0.50, max(tile.x, tile.y));
    baseC = mix(vec3(0.04, 0.25, 0.34), vec3(0.025, 0.16, 0.24), grout) * (0.75 + 0.35 * uv.y);
    vec3 lightC = vec3(0.75, 0.98, 1.0) * caust * 1.25 + vec3(1.0, 0.94, 0.76) * pow(max(cG, 0.0001), 2.5) * 0.7;
    baseC += lightC * (0.65 + 0.45 * smoothstep(0.0, 0.9, uv.y));
  } else {
    float sand = fbm(pw * 8.0);
    baseC = mix(vec3(0.012, 0.045, 0.095), vec3(0.028, 0.09, 0.16), sand);
    baseC += vec3(0.28, 0.72, 0.95) * caust * 1.15;
  }
  // subtle water depth gradient & vignette
  float vg = smoothstep(1.3, 0.3, length((uv - 0.5) * vec2(asp * 0.75, 1.0)));
  baseC *= mix(0.65, 1.0, vg);
  baseC = baseC / (1.0 + baseC * 0.3);
  gl_FragColor = vec4(baseC, 1.0);
}`;

  scene('vl_caustics', (ctx) => {
    const A = ctx.audio;
    const st = { sub: 0, rips: [[-9, -9, 9], [-9, -9, 9], [-9, -9, 9]], ri: 0 };
    ctx.shader(CAUSTICS_FRAG, {
      scale: 0.72,
      uniforms: { u_sub: () => st.sub, u_r0: () => st.rips[0], u_r1: () => st.rips[1], u_r2: () => st.rips[2] },
    });
    const rd = readout(ctx);
    const W = wet(A, 4.2, 0.5);
    pad(A, [50, 57, 62, 69], { type: 'sine', cut: 780, gain: 0.042, dest: W, lfo: 0.14 });
    const nb = bed(A, 'pink', 0.032, 420, 'bandpass', 1.4);
    if (A.ok && nb.filter) A.lfo(nb.filter.frequency, 0.18, 160);

    bar(ctx, ['晴日泳池底', '深海折射光网'], 0, (k) => { st.sub = k; if (A.ok) bell(A, k ? 62 : 74, { gain: 0.05, dest: W }); });
    const tick = throttle(160);
    const spawnRipple = (p, sound) => {
      const asp = ctx.w / Math.max(1, ctx.h);
      st.rips[st.ri] = [p.nx * asp, 1 - p.ny, 0];
      st.ri = (st.ri + 1) % 3;
      if (sound && A.ok) {
        const note = U.pick([74, 76, 79, 81, 86, 88]);
        A.tone(A.mtof(note), { type: 'sine', dur: 0.04, release: 0.9, glide: A.mtof(note) * 1.18, glideTime: 0.09, gain: 0.05, pan: p.nx * 2 - 1, dest: W });
      }
    };
    ctx.on('down', (p) => spawnRipple(p, true));
    ctx.on('move', (p) => { if (p.down && tick()) spawnRipple(p, true); });
    ctx.onFrame((_t, dt) => {
      for (const r of st.rips) r[2] += dt;
      rd.set(st.sub ? '海面折射聚焦<b>深海焦散</b>' : '池底光网呼吸<b>水面焦散</b>');
    });
    ctx.after(800, () => ctx.caption('水面把阳光折成一张会呼吸的网', 2500));
  });

  /* ================================================================== */
  /* vl_iridescence — structural iridescence (S020) & thin film (S021)   */
  /* ================================================================== */
  const IRID_FRAG = `
uniform float u_mode; uniform float u_sub; uniform vec2 u_tilt; uniform float u_wob;
vec3 thinFilmRGB(float opd){
  // optical path difference in nm against R(650), G(532), B(460)
  vec3 lam = vec3(650.0, 532.0, 460.0);
  vec3 ph = TAU * opd / lam;
  return 0.5 + 0.5 * cos(ph + vec3(0.0, 0.3, 0.6));
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 p = (uv - vec2(0.56, 0.52)) * vec2(asp, 1.0);
  vec3 V = normalize(vec3((u_tilt.x - 0.5) * 1.2, (u_tilt.y - 0.5) * 1.2, 1.35));
  vec3 col = vec3(0.015, 0.016, 0.024);

  if (u_mode < 0.5) {
    // S020: Structural iridescence (sub=0 mother-of-pearl shell, sub=1 jewel beetle carapace)
    if (u_sub < 0.5) {
      // fluted abalone/nacre shell surface filling center-right
      float rad = length(p * vec2(0.95, 1.08));
      float ang = atan(p.y, p.x);
      float mask = smoothstep(0.46, 0.435, rad + 0.03 * sin(ang * 14.0) * smoothstep(0.15, 0.45, rad));
      if (mask > 0.001) {
        float flutes = sin(ang * 18.0 + rad * 5.0) * 0.14 * smoothstep(0.08, 0.42, rad);
        float rings = sin(rad * 42.0 + fbm(p * 6.0) * 2.5) * 0.05;
        vec3 N = normalize(vec3(p.x * 1.45 + cos(ang * 18.0) * 0.28, p.y * 1.45 + sin(ang * 18.0) * 0.28, sqrt(max(0.08, 0.48 - rad * rad)) + flutes + rings));
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float opd = 280.0 + (1.0 - ndv) * 680.0 + fbm(p * 4.5 + u_time * 0.04) * 240.0 + flutes * 320.0;
        vec3 irid = thinFilmRGB(opd);
        vec3 L = normalize(vec3(0.6, 0.8, 1.0));
        float spec = pow(max(dot(N, normalize(L + V)), 0.0), 36.0);
        vec3 pearly = mix(vec3(0.08, 0.11, 0.16), irid * vec3(0.92, 0.98, 1.0), 0.72 + 0.25 * (1.0 - ndv));
        pearly += vec3(1.0, 0.98, 0.96) * spec * 0.72;
        col = mix(col, pearly, mask);
      }
    } else {
      // glossy domed jewel-beetle elytra carapace
      vec2 bp = p * vec2(1.22, 0.82);
      float r2 = dot(bp, bp);
      float mask = smoothstep(0.175, 0.165, r2);
      if (mask > 0.001) {
        float seam = exp(-abs(bp.x) * 95.0) * 0.22;
        float grooves = sin(bp.x * 90.0) * 0.035;
        vec3 N = normalize(vec3(bp.x * 2.4 + grooves, bp.y * 2.1, sqrt(max(0.04, 0.18 - r2)) * 2.2));
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        // emerald -> cobalt -> royal violet -> magenta-gold structural shift
        float shift = (1.0 - ndv) * 1.15 + (u_tilt.x - 0.5) * 0.5 + (u_tilt.y - 0.5) * 0.3;
        vec3 irid = palette(shift * 0.75 + 0.28, vec3(0.42, 0.48, 0.52), vec3(0.48, 0.46, 0.48), vec3(1.0, 1.0, 0.95), vec3(0.18, 0.42, 0.72));
        vec3 L = normalize(vec3(0.55 + (u_tilt.x - 0.5), 0.85, 1.1));
        float spec1 = pow(max(dot(N, normalize(L + V)), 0.0), 92.0);
        float spec2 = pow(max(dot(N, normalize(vec3(-0.7, -0.4, 0.9) + V)), 0.0), 28.0) * 0.35;
        vec3 shell = irid * (0.35 + 0.85 * max(dot(N, L), 0.0)) * (1.0 - seam) + vec3(0.95, 1.0, 0.98) * spec1 * 1.3 + irid * spec2;
        col = mix(col, shell, mask);
      }
    }
  } else {
    // S021: Thin-film interference colors (sub=0 floating soap bubble, sub=1 wet oil slick)
    if (u_sub < 0.5) {
      float R = 0.38 + sin(u_time * 9.0) * u_wob * 0.018 * cos(atan(p.y, p.x) * 2.0);
      float r = length(p);
      if (r < R) {
        float z = sqrt(max(0.0001, R * R - r * r));
        vec3 N = normalize(vec3(p, z));
        float ndv = clamp(dot(N, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
        float fres = 0.10 + 0.90 * pow(1.0 - ndv, 3.2);
        // swirling fluid thickness map + gravity drainage (thin Newton cap near top)
        vec2 sw = N.xy * 2.4 + vec2((u_tilt.x - 0.5) * 1.1, (u_tilt.y - 0.5) * 1.1);
        float flow1 = fbm(sw + vec2(u_time * 0.14, -u_time * 0.18));
        float flow2 = fbm(sw * 1.9 + vec2(flow1 * 2.2 - u_time * 0.1, flow1 * 1.8));
        float thickNm = 120.0 + (0.62 - N.y * 0.45) * 580.0 + flow2 * 460.0;
        float opd = 2.0 * 1.33 * thickNm * sqrt(max(0.12, 1.0 - (1.0 - ndv * ndv) / (1.33 * 1.33)));
        vec3 film = thinFilmRGB(opd);
        // studio softbox reflection highlights
        float win1 = smoothstep(0.955, 0.992, dot(reflect(vec3(0.0, 0.0, -1.0), N), normalize(vec3(-0.45, 0.55, 0.65))));
        float win2 = smoothstep(0.96, 0.995, dot(reflect(vec3(0.0, 0.0, -1.0), N), normalize(vec3(0.55, -0.4, 0.72))));
        vec3 bub = film * (0.28 + fres * 1.15) + vec3(1.0) * (win1 * 0.95 + win2 * 0.45);
        float edgeAA = smoothstep(R, R - 0.008, r);
        col = mix(col, bub, edgeAA);
      }
      // soft ambient halo outside bubble
      col += vec3(0.18, 0.25, 0.36) * exp(-abs(r - R) * 28.0) * 0.3;
    } else {
      // dark rain-wet obsidian asphalt with swirling thin-film oil slick
      vec2 sp = (uv - 0.5) * vec2(asp, 1.0);
      vec2 mp = (u_tilt - 0.5) * vec2(asp, 1.0);
      float md = length(sp - mp);
      float angle = atan(sp.y - mp.y, sp.x - mp.x);
      vec2 warp = sp + vec2(-sin(angle), cos(angle)) * exp(-md * 3.8) * 0.16;
      float f1 = fbm(warp * 3.2 + vec2(u_time * 0.06, -u_time * 0.04));
      float f2 = fbm(warp * 5.2 + vec2(f1 * 2.6, f1 * 2.1 - u_time * 0.05));
      float slickMask = smoothstep(0.24, 0.62, f1 * 0.65 + 0.55 - length(sp) * 0.48);
      float thickNm = 180.0 + f2 * 760.0 + f1 * 340.0;
      float cosT = clamp(0.68 + 0.28 * (1.0 - length(sp - mp * 0.5)), 0.3, 1.0);
      vec3 film = thinFilmRGB(2.0 * 1.45 * thickNm * cosT);
      float asphalt = 0.025 + 0.02 * noise(sp * 95.0);
      col = mix(vec3(asphalt), vec3(0.02, 0.025, 0.035) + film * 0.92, slickMask);
    }
  }
  col = col / (1.0 + col * 0.22);
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_iridescence', (ctx) => {
    const A = ctx.audio;
    const isThin = ctx.params.preset === 'thinfilm';
    const st = { sub: 0, tx: 0.55, ty: 0.55, wob: 0, user: false };
    ctx.shader(IRID_FRAG, { scale: 0.75, uniforms: { u_mode: isThin ? 1 : 0, u_sub: () => st.sub, u_tilt: () => [st.tx, st.ty], u_wob: () => st.wob } });
    const rd = readout(ctx);
    const W = wet(A, 4.5, 0.55);
    const pd = pad(A, isThin ? [55, 62, 67, 74] : [52, 59, 66, 71], { type: 'sine', cut: 1400, gain: 0.042, dest: W, lfo: 0.12 });
    const tick = throttle(95);

    bar(ctx, isThin ? ['悬浮肥皂泡', '水面油膜'] : ['珍珠贝壳', '宝石甲虫'], 0, (k) => {
      st.sub = k;
      if (A.ok) bell(A, k ? 79 : 74, { gain: 0.045, dest: W });
    });

    ctx.on('down', (p) => {
      st.user = true; st.wob = 1.0;
      if (A.ok) bell(A, U.pick([74, 79, 81, 86, 88]), { gain: 0.055, rel: 2.0, pan: p.nx * 2 - 1, dest: W });
    });
    ctx.on('move', (p) => {
      if (p.moved) {
        st.user = true;
        st.tx = U.lerp(st.tx, p.nx, 0.14);
        st.ty = U.lerp(st.ty, 1 - p.ny, 0.14);
        if (Math.hypot(p.vx, p.vy) > 10 && tick() && A.ok) {
          bell(A, 74 + Math.round(p.nx * 12), { gain: 0.022, rel: 1.1, pan: p.nx * 2 - 1, dest: W });
        }
      }
    });

    ctx.onFrame((t, dt) => {
      if (!st.user) {
        st.tx = 0.5 + 0.25 * Math.sin(t * 0.45);
        st.ty = 0.5 + 0.18 * Math.cos(t * 0.36);
      }
      st.wob = Math.max(0, st.wob - dt * 1.4);
      if (A.ok) pd.set(U.clamp(700 + st.tx * 1200, 300, 3200));
      if (!isThin) rd.set(st.sub ? '微结构衍射<b>宝石甲虫鞘翅</b>' : '珍珠层结构色<b>随视角变幻</b>');
      else rd.set(st.sub ? '膜厚纳米级变化<b>油膜干涉带</b>' : '光程差干涉<b>肥皂泡彩膜</b>');
    });
    ctx.after(800, () => ctx.caption(isThin ? '膜厚差几百纳米，便流转出彩虹' : '没有颜料，角度本身就是颜色', 2500));
  });

  /* ================================================================== */
  /* vl_halo_arc — rainbow / halo / sun dogs / circumzenithal arc        */
  /* ================================================================== */
  const HALO_FRAG = `
uniform float u_mode; uniform vec2 u_ctrl; uniform float u_sub;
vec3 spectrum(float t){
  // smooth spectral rainbow: t=0 violet -> blue -> cyan -> green -> yellow -> orange -> red t=1
  float c = clamp(t, 0.0, 1.0);
  vec3 col = vec3(
    smoothstep(0.48, 0.74, c) + 0.34 * smoothstep(0.20, 0.0, c),
    sin(clamp((c - 0.14) / 0.72, 0.0, 1.0) * PI),
    smoothstep(0.52, 0.16, c)
  );
  return clamp(col, 0.0, 1.0);
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 col = vec3(0.02);

  if (u_mode < 0.5) {
    // S022: Rainbow (primary 42 deg + Alexander dark band + reversed secondary 51 deg)
    vec2 ctr = vec2(mix(0.42, 0.70, u_ctrl.x) * asp, mix(-0.14, 0.16, u_ctrl.y));
    float r = length(q - ctr);
    // moody rainstorm sky clearing toward sunlit mist
    float cloud = fbm(vec2(q.x * 1.8 + u_time * 0.015, q.y * 2.8));
    vec3 skyStorm = mix(vec3(0.11, 0.15, 0.22), vec3(0.24, 0.32, 0.44), uv.y);
    vec3 skyWarm = mix(vec3(0.38, 0.46, 0.56), vec3(0.18, 0.30, 0.48), uv.y);
    col = mix(skyStorm, skyWarm, smoothstep(0.25, 0.85, uv.x * 0.7 + cloud * 0.4));
    col = mix(col, vec3(0.12, 0.15, 0.21), smoothstep(0.48, 0.82, cloud) * 0.45);

    // Alexander's dark band between R1=0.56 and R2=0.72, brighter sky inside R1
    float insideBright = smoothstep(0.58, 0.46, r) * 0.11;
    float darkBand = smoothstep(0.55, 0.60, r) * (1.0 - smoothstep(0.68, 0.74, r)) * 0.14;
    col += insideBright - darkBand;

    // rain curtain modulation
    float rainMask = 0.55 + 0.45 * smoothstep(0.2, 0.8, fbm(vec2(q.x * 2.8 - u_time * 0.02, q.y * 1.4)));
    float aboveGround = smoothstep(0.16, 0.26, uv.y);
    // primary rainbow (violet inner 0.52 -> red outer 0.59)
    float t1 = (r - 0.52) / 0.072;
    float m1 = smoothstep(0.0, 0.18, t1) * (1.0 - smoothstep(0.82, 1.0, t1));
    col += spectrum(t1) * m1 * rainMask * aboveGround * 0.58;
    // secondary reversed rainbow (red inner 0.69 -> violet outer 0.77)
    float t2 = 1.0 - (r - 0.69) / 0.085;
    float m2 = smoothstep(0.0, 0.20, t2) * (1.0 - smoothstep(0.80, 1.0, t2));
    col += spectrum(t2) * m2 * rainMask * aboveGround * 0.20;

    // rolling wet emerald valley hills
    float h1 = 0.23 + 0.065 * fbm(vec2(q.x * 1.6 + 1.4, 0.6));
    float h2 = 0.16 + 0.055 * fbm(vec2(q.x * 2.4 + 5.2, 1.8));
    if (uv.y < h1) {
      vec3 m1c = mix(vec3(0.05, 0.09, 0.08), vec3(0.11, 0.18, 0.15), smoothstep(0.1, 0.25, uv.y));
      col = mix(m1c, col, 0.28 * exp(-(h1 - uv.y) * 18.0));
    }
    if (uv.y < h2) {
      col = vec3(0.028, 0.052, 0.044) * (0.7 + 0.4 * smoothstep(0.0, h2, uv.y));
    }
  } else if (u_mode < 1.5) {
    // S023: 22-deg Solar / Lunar halo (u_sub=0 lunar night, u_sub=1 solar cirrus day)
    vec2 sc = vec2(0.56 * asp, 0.56);
    float r = length(q - sc);
    float cirrus = fbm(vec2(q.x * 2.2 + u_time * 0.015 + u_ctrl.x * 0.6, q.y * 3.4 + u_ctrl.y * 0.4));
    float wisps = smoothstep(0.32, 0.85, cirrus);
    if (u_sub < 0.5) {
      col = mix(vec3(0.015, 0.025, 0.062), vec3(0.008, 0.012, 0.032), uv.y);
      // twinkling stars outside halo
      vec2 sg = q * 145.0; float sh = hash(floor(sg));
      if (sh > 0.985) { float s = smoothstep(0.14, 0.0, length(fract(sg) - 0.5)); col += vec3(0.85, 0.9, 1.0) * s * (0.5 + 0.5 * sin(u_time * 3.0 + sh * 50.0)) * 0.7; }
      col += vec3(0.07, 0.10, 0.16) * wisps * 0.55;
      // darker sky inside 22-deg minimum deviation zone
      col *= 1.0 - 0.32 * smoothstep(0.295, 0.22, r) * smoothstep(0.06, 0.15, r);
      // 22-deg lunar halo ring: warm reddish inner edge, icy silver-blue outer fade
      float innerRed = exp(-pow(abs(r - 0.292) * 58.0, 2.0));
      float midGlow = exp(-pow(abs(r - 0.308) * 32.0, 2.0));
      float outerFade = exp(-max(r - 0.305, 0.0) * 14.0) * smoothstep(0.285, 0.312, r);
      vec3 haloC = vec3(0.95, 0.62, 0.44) * innerRed * 0.34 + vec3(0.78, 0.88, 1.0) * (midGlow * 0.48 + outerFade * 0.24);
      col += haloC * (0.68 + 0.45 * wisps);
      // moon disc & corona
      col += vec3(0.86, 0.92, 1.0) * (exp(-r * 16.0) * 0.65 + smoothstep(0.032, 0.026, r) * 1.6);
    } else {
      col = mix(vec3(0.20, 0.38, 0.66), vec3(0.07, 0.17, 0.42), uv.y);
      col = mix(col, vec3(0.55, 0.64, 0.76), wisps * 0.36);
      col *= 1.0 - 0.24 * smoothstep(0.295, 0.21, r) * smoothstep(0.08, 0.18, r);
      float tH = (r - 0.285) / 0.045;
      float mH = smoothstep(0.0, 0.22, tH) * exp(-max(tH - 0.25, 0.0) * 2.2);
      vec3 ringC = mix(vec3(1.0, 0.52, 0.26), vec3(0.86, 0.95, 1.0), smoothstep(0.0, 0.65, tH));
      col += ringC * mH * (0.72 + 0.38 * wisps) * 0.62;
      col += vec3(1.0, 0.96, 0.88) * (exp(-r * 12.0) * 0.9 + smoothstep(0.036, 0.022, r) * 2.0);
    }
    // distant treeline silhouette along bottom
    float tree = 0.08 + 0.025 * noise(vec2(q.x * 26.0, 1.0));
    if (uv.y < tree) col = vec3(0.012, 0.016, 0.026);
  } else if (u_mode < 2.5) {
    // S024: Sun dogs / Parhelia (twin blazing chromatic spots 22 deg left & right of low winter sun)
    float sunY = mix(0.29, 0.56, u_ctrl.y);
    vec2 sp = vec2(mix(0.48, 0.62, u_ctrl.x) * asp, sunY);
    float dS = length(q - sp);
    // crisp frosty arctic sky
    col = mix(vec3(0.52, 0.62, 0.74), vec3(0.07, 0.16, 0.36), smoothstep(0.20, 0.96, uv.y));
    float mist = fbm(vec2(q.x * 2.8 + u_time * 0.02, q.y * 5.0));
    col += vec3(0.14, 0.18, 0.24) * mist * 0.35;
    // low sun brilliance fades sun dogs slightly when too high
    float dogPow = smoothstep(0.62, 0.30, sunY) * 0.85 + 0.35;
    // faint horizontal parhelic circle
    float pCirc = exp(-abs(q.y - sp.y) * 52.0) * exp(-abs(q.x - sp.x) * 1.4) * 0.22;
    col += vec3(0.92, 0.95, 1.0) * pCirc * dogPow;
    // subtle 22-deg ice halo
    float r22 = abs(dS - 0.31);
    col += vec3(0.88, 0.92, 0.98) * exp(-r22 * 45.0) * 0.16 * dogPow;
    // twin blazing chromatic sun dogs at sp.x +- 0.315
    for (int si = 0; si < 2; si++) {
      float fs = si == 0 ? -1.0 : 1.0;
      vec2 dp = vec2(sp.x + fs * 0.315, sp.y);
      vec2 rel = q - dp;
      // chromatic separation: red closer to sun, blue/white flaring away from sun
      float xOut = rel.x * fs;
      float ySpread = rel.y * 1.9;
      float rRed = length(vec2((xOut + 0.022) * 3.8, ySpread * 3.0));
      float rYel = length(vec2((xOut + 0.005) * 3.2, ySpread * 2.8));
      float rBlu = length(vec2((xOut - 0.018) * 2.2, ySpread * 2.5));
      float tail = exp(-max(xOut, 0.0) * 8.5) * smoothstep(-0.025, 0.015, xOut) * exp(-abs(rel.y) * 34.0);
      vec3 dogC = vec3(1.0, 0.32, 0.12) * exp(-rRed * rRed * 18.0) * 0.95
                + vec3(1.0, 0.86, 0.45) * exp(-rYel * rYel * 16.0) * 1.05
                + vec3(0.62, 0.88, 1.0) * exp(-rBlu * rBlu * 11.0) * 0.85
                + vec3(0.90, 0.96, 1.0) * tail * 0.72;
      col += dogC * dogPow;
    }
    // central sun + vertical sun pillar
    float pillar = exp(-abs(q.x - sp.x) * 44.0) * exp(-abs(q.y - sp.y) * 4.5) * 0.55;
    col += vec3(1.0, 0.92, 0.76) * (exp(-dS * 14.0) * 1.2 + smoothstep(0.032, 0.020, dS) * 2.2 + pillar);
    // snowy arctic pine horizon
    float snow = 0.21 + 0.04 * fbm(vec2(q.x * 2.2 + 3.0, 0.5));
    if (uv.y < snow) {
      float trees = smoothstep(0.6, 0.9, noise(vec2(q.x * 55.0, 2.0))) * 0.022;
      vec3 sn = mix(vec3(0.34, 0.44, 0.58), vec3(0.68, 0.74, 0.82), smoothstep(0.0, snow, uv.y));
      sn += vec3(1.0, 0.85, 0.62) * exp(-abs(q.x - sp.x) * 3.5) * 0.22;
      col = uv.y > snow - trees ? vec3(0.05, 0.08, 0.12) : sn;
    }
  } else {
    // S025: Circumzenithal arc — inverted rainbow smile high in pure blue zenith sky
    float elev = mix(8.0, 35.0, u_ctrl.y);
    float vis = smoothstep(32.5, 25.0, elev) * smoothstep(5.0, 14.0, elev);
    // looking straight upward into deep cobalt zenith
    col = mix(vec3(0.24, 0.46, 0.78), vec3(0.035, 0.10, 0.30), smoothstep(0.0, 0.95, uv.y));
    float cir = fbm(vec2(q.x * 2.4 + u_time * 0.012, q.y * 3.2));
    col += vec3(0.22, 0.28, 0.36) * smoothstep(0.45, 0.88, cir) * 0.32;
    // zenith point near top-right-center; arc curves upward around zenith!
    vec2 zc = vec2(mix(0.48, 0.64, u_ctrl.x) * asp, 0.96);
    vec2 rel = q - zc;
    float r = length(rel);
    float ang = atan(rel.y, rel.x); // straight down is -PI/2
    float arcR = mix(0.26, 0.42, (32.0 - elev) / 24.0);
    float azMask = smoothstep(1.15, 0.15, abs(ang + PI * 0.5));
    // pure vivid spectral colors: red on bottom convex edge (larger r), violet inner (smaller r)
    float tA = (r - (arcR - 0.042)) / 0.084;
    float mA = smoothstep(0.0, 0.18, tA) * (1.0 - smoothstep(0.82, 1.0, tA)) * azMask;
    col += spectrum(tA) * mA * (0.72 + 0.32 * cir) * vis * 0.95;
    // bright subtle upper-tangent glow far below toward sun
    col += vec3(1.0, 0.92, 0.78) * exp(-length(q - vec2(zc.x, -0.05)) * 2.6) * 0.24;
    // dark silhouetted treetop crowns only at bottom edge (looking straight up!)
    float crown = 0.075 + 0.045 * sin(q.x * 9.0) * sin(q.x * 21.0) + 0.03 * fbm(vec2(q.x * 14.0, 1.0));
    if (uv.y < crown) col = vec3(0.014, 0.024, 0.02);
  }
  col = col / (1.0 + col * 0.26);
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_halo_arc', (ctx) => {
    const A = ctx.audio;
    const mode = { rainbow: 0, halo: 1, sundog: 2, cza: 3 }[ctx.params.preset || 'rainbow'];
    const st = { x: 0.56, y: mode === 3 ? 0.50 : mode === 2 ? 0.22 : 0.45, sub: 0, user: false };
    ctx.shader(HALO_FRAG, { scale: 0.7, uniforms: { u_mode: mode, u_ctrl: () => [st.x, st.y], u_sub: () => st.sub } });
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 4.2, 0.5);
    const chords = [[48, 55, 62, 69], [45, 52, 57, 64], [52, 59, 64, 71], [53, 60, 65, 72]];
    const pd = pad(A, chords[mode], { type: 'triangle', cut: 950, gain: 0.04, dest: W });
    if (mode === 0) bed(A, 'pink', 0.028, 1200, 'bandpass', 0.8);
    if (mode === 2) bed(A, 'pink', 0.024, 1800, 'highpass', 0.7);

    if (mode === 1) {
      bar(ctx, ['月晕 · 静夜', '日晕 · 高空薄云'], 0, (k) => { st.sub = k; if (A.ok) bell(A, k ? 76 : 69, { gain: 0.045, dest: W }); });
    } else if (mode === 3) {
      bar(ctx, ['太阳高度 22° (最鲜明)', '太阳高度 34° (几何消失)'], 0, (k) => {
        st.user = true; st.y = k === 0 ? 0.52 : 0.96;
        if (A.ok) bell(A, k ? 64 : 79, { gain: 0.045, dest: W });
      });
    }

    ctx.on('down', (p) => { st.user = true; st.x = U.clamp(p.nx, 0.1, 0.9); st.y = U.clamp(1 - p.ny, 0.05, 0.95); });
    ctx.on('move', (p) => {
      if (p.down || (mode !== 3 && p.moved)) {
        st.user = true;
        const s = p.down ? 0.3 : 0.06;
        st.x = U.lerp(st.x, U.clamp(p.nx, 0.1, 0.9), s);
        st.y = U.lerp(st.y, U.clamp(1 - p.ny, 0.05, 0.95), s);
      }
    });

    const rnd = U.seeded(61);
    const parts = Array.from({ length: 85 }, () => ({ x: rnd(), y: rnd(), sp: 0.25 + rnd() * 0.55, ph: rnd() * TAU, s: 0.8 + rnd() * 1.8 }));

    ctx.onFrame((t, dt) => {
      if (!st.user) {
        if (mode === 0) { st.x = 0.56 + 0.10 * Math.sin(t * 0.22); st.y = 0.45 + 0.08 * Math.cos(t * 0.18); }
        else if (mode === 2) { st.y = 0.24 + 0.10 * Math.sin(t * 0.25); }
        else if (mode === 3) { st.y = 0.50 + 0.08 * Math.sin(t * 0.28); }
      }
      const g = C.g, w = C.w, h = C.h;
      g.clearRect(0, 0, w, h);
      if (mode === 0) {
        // sunlit diagonal raindrops
        g.strokeStyle = 'rgba(220,238,255,0.22)'; g.lineWidth = 1;
        g.beginPath();
        for (const p of parts) {
          p.y = (p.y + p.sp * dt * 0.75) % 1;
          p.x = (p.x - p.sp * dt * 0.14 + 1) % 1;
          const x = p.x * w, y = p.y * h;
          g.moveTo(x, y); g.lineTo(x - 4, y + 18);
        }
        g.stroke();
        rd.set('主虹 42° · 霓 51°<b>雨幕双彩虹</b>');
      } else if (mode === 1) {
        rd.set(st.sub ? '冰晶折射 22°<b>卷层云日晕</b>' : '六角冰晶 22°<b>静夜月晕</b>');
      } else if (mode === 2) {
        // glittering diamond dust ice crystals
        g.save(); g.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.y = (p.y + dt * 0.025 * p.sp) % 1;
          p.x = (p.x + Math.sin(t + p.ph) * dt * 0.01 + 1) % 1;
          const gl = Math.pow(Math.max(0, Math.sin(t * 4.2 + p.ph)), 12);
          if (gl > 0.05) {
            g.fillStyle = `rgba(235,248,255,${gl * 0.9})`;
            g.beginPath(); g.arc(p.x * w, p.y * h, p.s * 1.4, 0, TAU); g.fill();
          }
        }
        g.restore();
        const sunE = U.lerp(5, 28, st.y);
        rd.set(`太阳高度 ${sunE.toFixed(0)}°<b>两侧 22° 幻日</b>`);
      } else {
        const elev = U.lerp(8, 35, st.y);
        rd.set(`太阳高度 ${elev.toFixed(0)}°<b>${elev > 32 ? '超 32° 消失' : '天顶倒挂彩弧'}</b>`);
      }
      if (A.ok) pd.set(U.clamp(600 + st.y * 700, 300, 2200));
    });
    const caps = ['阳光穿过雨幕，奖励天空一道彩弧', '六角冰晶在夜空画出一圈肃静的环', '严寒冰晶，把太阳复制在左右两侧', '天空高处一抹倒挂的微笑'];
    ctx.after(800, () => ctx.caption(caps[mode], 2500));
  });

  /* ================================================================== */
  /* vl_nightsky — aurora / nacreous / noctilucent / zodiacal light      */
  /* ================================================================== */
  const NIGHTSKY_FRAG = `
uniform float u_mode; uniform vec2 u_ctrl; uniform float u_sub;
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 col = vec3(0.008, 0.012, 0.024);

  if (u_mode < 0.5) {
    // S026: Aurora borealis curtains + snowy fjord reflection (u_sub=0 long exp, u_sub=1 naked eye)
    float hor = 0.22;
    float isWater = step(uv.y, hor);
    vec2 su = uv;
    if (isWater > 0.5) {
      float d = hor - uv.y;
      float rip = (noise(vec2(q.x * 26.0, uv.y * 180.0 - u_time * 0.7)) - 0.5) * 0.012 * (0.4 + d * 4.0);
      su = vec2(uv.x + rip, hor + d * 1.15);
    }
    vec2 sq = vec2(su.x * asp, su.y);
    col = mix(vec3(0.012, 0.025, 0.052), vec3(0.004, 0.008, 0.020), smoothstep(hor, 1.0, su.y));
    // crisp stars
    vec2 sg = sq * 165.0; float sh = hash(floor(sg));
    if (sh > 0.984) { float s = smoothstep(0.14, 0.0, length(fract(sg) - 0.5)); col += vec3(0.85, 0.92, 1.0) * s * (0.55 + 0.45 * sin(u_time * 2.5 + sh * 40.0)) * 0.85; }

    // 3 sweeping vertical aurora curtains
    vec3 aur = vec3(0.0);
    float steer = (u_ctrl.x - 0.5) * 0.65;
    for (int i = 0; i < 14; i++) {
      float fi = float(i) / 14.0;
      float alt = 0.34 + fi * 0.44;
      float wave = sin(sq.x * 2.4 + u_time * 0.28 + fi * 2.1 + steer * 2.5) * 0.09
                 + sin(sq.x * 5.2 - u_time * 0.18 + fi * 3.7) * 0.035;
      float dy = su.y - (alt + wave);
      float ribbon = exp(-abs(dy) * mix(16.0, 5.5, smoothstep(0.0, 0.35, dy))) * smoothstep(-0.08, 0.02, dy);
      float rays = 0.5 + 0.5 * fbm(vec2(sq.x * 9.5 + u_time * 0.14 + fi * 3.0, su.y * 1.6));
      float hGrad = clamp(dy * 3.4, 0.0, 1.0);
      vec3 cLong = mix(vec3(0.16, 1.0, 0.52), vec3(0.18, 0.72, 0.95), smoothstep(0.15, 0.55, hGrad));
      cLong = mix(cLong, vec3(0.68, 0.20, 0.85), smoothstep(0.45, 0.92, hGrad));
      vec3 cEye = mix(vec3(0.42, 0.62, 0.52), vec3(0.32, 0.42, 0.48), hGrad) * 0.42;
      aur += mix(cLong, cEye, u_sub) * ribbon * rays * 0.16 * (1.0 - fi * 0.38);
    }
    col += aur * smoothstep(hor - 0.02, hor + 0.18, su.y);
    if (isWater > 0.5) col *= 0.58;
    // jagged dark snow-dusted mountain silhouette along horizon
    float peak = hor + 0.095 * pow(max(fbm(vec2(q.x * 2.2 + 4.1, 0.8)), 0.0001), 1.35) * (0.4 + 0.8 * smoothstep(0.1, 0.85, uv.x));
    if (uv.y < peak && uv.y >= hor) {
      float snow = smoothstep(0.03, 0.0, peak - uv.y) * 0.12;
      col = vec3(0.012, 0.018, 0.028) + aur * 0.08 + vec3(0.45, 0.6, 0.75) * snow;
    }
  } else if (u_mode < 1.5) {
    // S027: Nacreous (polar stratospheric mother-of-pearl) clouds
    col = mix(vec3(0.28, 0.16, 0.24), vec3(0.04, 0.09, 0.26), smoothstep(0.12, 0.68, uv.y));
    col = mix(col, vec3(0.015, 0.03, 0.11), smoothstep(0.65, 1.0, uv.y));
    col += vec3(0.75, 0.36, 0.18) * exp(-uv.y * 7.5) * 0.45;
    // 3 sculpted lenticular mother-of-pearl clouds
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 cp = vec2((0.38 + fi * 0.22 + sin(u_time * 0.05 + fi) * 0.03) * asp, 0.48 + (fi - 1.0) * 0.12 + 0.04 * cos(fi * 2.0));
      vec2 d = (q - cp) * vec2(0.85, 2.85);
      float w = fbm(vec2(q.x * 3.5 + u_time * 0.04 + fi * 4.0, q.y * 5.0));
      float dens = 1.0 - length(d + vec2(0.0, (w - 0.5) * 0.22)) / (0.28 + 0.05 * fi);
      float m = smoothstep(0.0, 0.48, dens);
      if (m > 0.001) {
        float phase = dens * 2.4 + w * 1.1 + u_ctrl.x * 1.2 + fi * 0.4;
        vec3 pearl = palette(phase, vec3(0.68, 0.66, 0.74), vec3(0.36, 0.34, 0.36), vec3(1.0, 1.0, 1.0), vec3(0.05, 0.35, 0.68));
        // bright glowing rim & satiny luminous core
        float rim = smoothstep(0.0, 0.22, dens) * (1.0 - smoothstep(0.25, 0.7, dens));
        vec3 cCloud = pearl * (0.85 + rim * 0.65) + vec3(1.0, 0.95, 0.98) * smoothstep(0.55, 0.95, dens) * 0.42;
        col = mix(col, cCloud, m * 0.92);
      }
    }
    float ridge = 0.17 + 0.08 * fbm(vec2(q.x * 1.9 + 2.2, 0.5));
    if (uv.y < ridge) col = vec3(0.015, 0.02, 0.04);
  } else if (u_mode < 2.5) {
    // S028: Noctilucent clouds (electric-blue & silver ripples glowing in deep summer dusk)
    col = mix(vec3(0.04, 0.08, 0.20), vec3(0.008, 0.016, 0.052), smoothstep(0.18, 0.92, uv.y));
    // warm low twilight amber band far down on horizon
    col += vec3(0.68, 0.34, 0.14) * exp(-max(uv.y - 0.14, 0.0) * 14.0) * 0.55;
    // delicate high-altitude gravity-wave lacy blue-silver filaments
    vec2 np = vec2(q.x * 2.2 + (u_ctrl.x - 0.5) * 0.4, q.y * 5.2);
    float warp = fbm(np + vec2(u_time * 0.02, 0.0));
    float billow = sin(np.y * 7.5 + warp * 6.5 + sin(np.x * 2.2 + u_time * 0.25) * 1.6) * 0.5 + 0.5;
    float strands = fbm(vec2(np.x * 2.6 + warp * 1.6, np.y * 3.8 + billow * 1.4));
    float band = smoothstep(0.18, 0.38, uv.y) * (1.0 - smoothstep(0.62, 0.88, uv.y));
    float nlc = smoothstep(0.32, 0.84, strands * 0.72 + billow * 0.42) * band;
    vec3 nlcCol = mix(vec3(0.18, 0.48, 0.95), vec3(0.84, 0.95, 1.0), smoothstep(0.3, 0.85, nlc));
    col += nlcCol * pow(max(nlc, 0.0001), 1.35) * 1.15;
    // stars high above
    vec2 sg = q * 160.0; float sh = hash(floor(sg));
    if (sh > 0.986 && uv.y > 0.48) { col += vec3(0.8, 0.88, 1.0) * smoothstep(0.13, 0.0, length(fract(sg) - 0.5)) * 0.75; }
    // dark spruce horizon
    float spruces = 0.16 + 0.03 * fbm(vec2(q.x * 16.0, 1.0)) + 0.018 * pow(max(noise(vec2(q.x * 75.0, 2.0)), 0.0001), 2.0);
    if (uv.y < spruces) col = vec3(0.008, 0.011, 0.018);
  } else {
    // S029: Zodiacal light — faint tilted cosmic dust cone rising diagonally from dark desert horizon
    col = mix(vec3(0.014, 0.018, 0.034), vec3(0.004, 0.006, 0.014), smoothstep(0.12, 0.88, uv.y));
    // rich desert starfield
    vec2 sg1 = q * 140.0; float h1 = hash(floor(sg1));
    if (h1 > 0.978) {
      float s = smoothstep(0.16, 0.0, length(fract(sg1) - 0.5));
      float tw = 0.65 + 0.35 * sin(u_time * (2.0 + h1 * 4.0) + h1 * 60.0);
      vec3 sc = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.72), hash1(h1 * 91.0));
      col += sc * s * tw * 1.15;
    }
    vec2 sg2 = q * 290.0; float h2 = hash(floor(sg2));
    if (h2 > 0.984) col += vec3(0.7, 0.78, 0.95) * smoothstep(0.18, 0.0, length(fract(sg2) - 0.5)) * 0.45;

    // tilted ecliptic coordinate frame originating from right-of-center horizon
    vec2 base = vec2(mix(0.46, 0.64, u_ctrl.x) * asp, 0.14);
    float tilt = 0.44; // ~65 deg diagonal cone rising up-left/up-right
    float ct = cos(tilt), st = sin(tilt);
    vec2 rel = q - base;
    vec2 ec = vec2(rel.x * ct - rel.y * st, rel.x * st + rel.y * ct);
    // zodiacal light cone: wide & warm-pearly near horizon (ec.y ~ 0), tapers softly upward
    float hNorm = max(ec.y, 0.0);
    float halfW = mix(0.26, 0.06, clamp(hNorm * 1.15, 0.0, 1.0));
    float cone = exp(-pow(abs(ec.x / halfW), 2.0) * 1.65) * exp(-hNorm * 2.25) * smoothstep(-0.04, 0.08, ec.y);
    float dustTex = 0.92 + 0.08 * fbm(q * 3.5);
    col += vec3(0.86, 0.84, 0.80) * cone * dustTex * 0.38;
    // subtle optional ecliptic plane axis guide (u_sub > 0.5)
    if (u_sub > 0.5) {
      float axisLine = exp(-abs(ec.x) * 260.0) * step(0.0, ec.y) * smoothstep(0.88, 0.15, ec.y);
      float dash = step(0.45, fract(ec.y * 28.0));
      col += vec3(0.95, 0.84, 0.58) * axisLine * dash * 0.55;
    }
    // dark desert mesa horizon
    float mesa = 0.15 + 0.038 * smoothstep(0.4, 0.7, fbm(vec2(q.x * 1.8 + 5.0, 0.3)));
    if (uv.y < mesa) col = vec3(0.008, 0.008, 0.012);
  }
  col = col / (1.0 + col * 0.25);
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_nightsky', (ctx) => {
    const A = ctx.audio;
    const mode = { aurora: 0, nacreous: 1, noctilucent: 2, zodiacal: 3 }[ctx.params.preset || 'aurora'];
    const st = { x: 0.56, y: 0.5, sub: 0, user: false };
    ctx.shader(NIGHTSKY_FRAG, { scale: 0.65, uniforms: { u_mode: mode, u_ctrl: () => [st.x, st.y], u_sub: () => st.sub } });
    const rd = readout(ctx);
    const W = wet(A, 5.2, 0.55);
    const chords = [[45, 52, 57, 64, 71], [50, 57, 62, 69], [48, 55, 62, 67], [43, 50, 55, 62]];
    const pd = pad(A, chords[mode], { type: 'sine', cut: 720, gain: 0.042, dest: W, lfo: 0.06 });

    if (mode === 0) {
      bar(ctx, ['长曝光鲜艳色彩', '肉眼真实微光'], 0, (k) => { st.sub = k; if (A.ok) bell(A, k ? 69 : 76, { gain: 0.04, dest: W }); });
    } else if (mode === 3) {
      bar(ctx, ['纯粹暗夜观察', '标出黄道轴线'], 0, (k) => { st.sub = k; if (A.ok) bell(A, k ? 74 : 67, { gain: 0.035, dest: W }); });
    }

    ctx.on('move', (p) => {
      if (p.moved) {
        st.user = true;
        st.x = U.lerp(st.x, p.nx, 0.09);
        st.y = U.lerp(st.y, 1 - p.ny, 0.09);
      }
    });

    ctx.onFrame((t) => {
      if (!st.user) st.x = 0.55 + 0.14 * Math.sin(t * 0.22);
      if (mode === 0) rd.set(st.sub ? '人眼暗视敏度<b>微光淡绿幕</b>' : '557nm 氧绿 · 630nm 紫红<b>极光幕布</b>');
      else if (mode === 1) rd.set('极地平流层 20km<b>珠光贝母云</b>');
      else if (mode === 2) rd.set('中间层 82km 高空<b>蓝银夜光云</b>');
      else rd.set(st.sub ? '太阳系行星际尘埃<b>黄道面光锥</b>' : '暗夜天际淡锥<b>宇宙静谧光</b>');
      if (A.ok) pd.set(U.clamp(450 + st.x * 520, 240, 2000));
    });
    const caps = ['太阳风在百公里高空织出舞动的光幕', '平流层冰晶像漂浮在暮色里的贝壳', '日落深处，82 公里高空的云仍在泛蓝光', '行星际尘埃折射出的淡淡宇宙光锥'];
    ctx.after(800, () => ctx.caption(caps[mode], 2600));
  });

  /* ================================================================== */
  /* vl_longexp — silky water / star trails / light trails / painting    */
  /* ================================================================== */
  scene('vl_longexp', (ctx) => {
    const A = ctx.audio;
    const preset = ctx.params.preset || 'silky';
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 3.8, 0.45);
    const rnd = U.seeded(108);

    // Offscreen persistent trail buffer sized to viewport
    const buf = document.createElement('canvas');
    const bg = buf.getContext('2d');
    const syncBuf = () => {
      const w = Math.max(1, C.w), h = Math.max(1, C.h);
      if (buf.width !== w || buf.height !== h) {
        buf.width = w; buf.height = h;
        bg.clearRect(0, 0, w, h);
      }
    };
    syncBuf();

    if (preset === 'silky') {
      // S030: Silky-water long exposure waterfall over dark boulders
      const st = { shutter: 0.92, target: 0.92, user: false };
      const brook = bed(A, 'pink', 0.048, 700, 'lowpass', 0.7);
      pad(A, [48, 55, 62], { type: 'sine', cut: 580, gain: 0.032, dest: W });
      bar(ctx, ['丝绢长曝光 2.0s', '凝固快门 1/1000s'], 0, (k) => {
        st.user = true; st.target = k === 0 ? 0.94 : 0.04;
        if (k === 1) bg.clearRect(0, 0, buf.width, buf.height);
        if (A.ok) A.click({ freq: 2200, gain: 0.05, dur: 0.015 });
      });
      ctx.on('down', (p) => { st.user = true; st.target = U.clamp(p.nx, 0.02, 0.98); });
      ctx.on('move', (p) => { if (p.down) { st.user = true; st.target = U.clamp(p.nx, 0.02, 0.98); } });

      const boulders = [
        { x: 0.44, y: 0.36, rx: 0.08, ry: 0.045 },
        { x: 0.68, y: 0.46, rx: 0.095, ry: 0.052 },
        { x: 0.53, y: 0.63, rx: 0.105, ry: 0.055 },
        { x: 0.78, y: 0.72, rx: 0.09, ry: 0.05 },
        { x: 0.36, y: 0.74, rx: 0.085, ry: 0.045 },
      ];
      const drops = Array.from({ length: 240 }, () => ({
        x: 0.34 + rnd() * 0.48, y: rnd(), vx: (rnd() - 0.5) * 0.02, vy: 0.22 + rnd() * 0.28, w: 1.0 + rnd() * 2.2, ph: rnd() * TAU,
      }));

      ctx.onFrame((t, dt) => {
        syncBuf();
        st.shutter = U.lerp(st.shutter, st.target, Math.min(1, dt * 4.5));
        const g = C.g, w = C.w, h = C.h;
        // dark mossy rocky cascade background
        const grd = g.createLinearGradient(0, 0, 0, h);
        grd.addColorStop(0, '#070b0d'); grd.addColorStop(0.5, '#0c1518'); grd.addColorStop(1, '#091114');
        g.fillStyle = grd; g.fillRect(0, 0, w, h);

        // fade offscreen trail proportional to shutter time
        bg.globalCompositeOperation = 'destination-out';
        const fade = U.lerp(0.88, 0.055, st.shutter);
        bg.fillStyle = `rgba(0,0,0,${fade})`;
        bg.fillRect(0, 0, w, h);
        bg.globalCompositeOperation = 'source-over';

        for (const d of drops) {
          const px = d.x * w, py = d.y * h;
          // curve around boulders
          let fx = (0.58 - d.x) * 0.06;
          for (const b of boulders) {
            const dx = d.x - b.x, dy = d.y - b.y;
            const dist = Math.hypot(dx / (b.rx * 1.35), dy / (b.ry * 1.45));
            if (dist < 1.2) fx += (dx >= 0 ? 1 : -1) * (1.2 - dist) * 0.65;
          }
          d.vx = U.lerp(d.vx, fx, dt * 4);
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.y > 1.05 || d.x < 0.22 || d.x > 0.92) { d.x = 0.42 + rnd() * 0.34; d.y = -0.02; d.vx = (rnd() - 0.5) * 0.02; }
          const nx = d.x * w, ny = d.y * h;

          if (st.shutter > 0.35) {
            // silky continuous ribbon stroke on persistent buffer
            bg.strokeStyle = `rgba(215,242,250,${0.12 + st.shutter * 0.14})`;
            bg.lineWidth = d.w * (1.2 + st.shutter * 2.2);
            bg.lineCap = 'round';
            bg.beginPath(); bg.moveTo(px, py); bg.lineTo(nx, ny); bg.stroke();
          } else {
            // crisp frozen splash droplets
            bg.fillStyle = `rgba(230,248,255,${0.55 + rnd() * 0.4})`;
            bg.beginPath(); bg.arc(nx, ny, d.w * 0.9, 0, TAU); bg.fill();
            bg.fillStyle = 'rgba(255,255,255,0.65)';
            bg.fillRect(nx + (rnd() - 0.5) * 8, ny + (rnd() - 0.5) * 8, 1.8, 1.8);
          }
        }

        // draw silk trails + soft mist
        g.drawImage(buf, 0, 0);
        if (st.shutter > 0.45) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.drawImage(glowSprite(`rgba(180,225,240,${st.shutter * 0.18})`, 128), w * 0.26, h * 0.56, w * 0.62, h * 0.44);
          g.restore();
        }
        // wet dark obsidian boulders with faint mossy sheen on top of water
        for (const b of boulders) {
          const bx = b.x * w, by = b.y * h, rx = b.rx * w, ry = b.ry * h;
          const bgr = g.createRadialGradient(bx - rx * 0.25, by - ry * 0.35, 2, bx, by, rx * 1.1);
          bgr.addColorStop(0, '#2a373a'); bgr.addColorStop(0.5, '#12191c'); bgr.addColorStop(1, '#070a0c');
          g.fillStyle = bgr;
          g.beginPath(); g.ellipse(bx, by, rx, ry, 0, 0, TAU); g.fill();
          // wet specular edge
          g.strokeStyle = 'rgba(185,220,235,0.22)'; g.lineWidth = 1.2;
          g.beginPath(); g.ellipse(bx, by - 1, rx * 0.92, ry * 0.86, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        }
        if (A.ok && brook.filter) brook.filter.frequency.setTargetAtTime(U.lerp(2800, 480, st.shutter), A.now(), 0.2);
        const secLabel = st.shutter < 0.15 ? '1/1000s' : st.shutter < 0.4 ? '1/60s' : `${(st.shutter * 2.4).toFixed(1)}s`;
        rd.set(`快门速度 ${secLabel}<b>${st.shutter > 0.5 ? '丝绢雾流' : '凝固水花'}</b>`);
      });
      ctx.after(800, () => ctx.caption('时间拉长，激流便化成一匹白丝', 2500));
    } else if (preset === 'stars') {
      // S031: Star trails concentric arcs over mountain ridge
      const st = { px: 0.62, py: 0.36, stack: 1, mins: 0 };
      pad(A, [43, 50, 55, 62], { type: 'sine', cut: 620, gain: 0.04, dest: W });
      const clearTrails = () => { bg.clearRect(0, 0, buf.width, buf.height); st.mins = 0; };
      bar(ctx, ['2小时星轨堆栈', '单张瞬时星空', '重头累积'], 0, (k) => {
        if (k === 2) { clearTrails(); return; }
        st.stack = k === 0 ? 1 : 0;
        clearTrails();
        if (A.ok) bell(A, k ? 67 : 76, { gain: 0.045, dest: W });
      });
      const starCols = ['#b5d5ff', '#dceaff', '#ffffff', '#fff0d2', '#ffcb8c', '#ffaa6b'];
      const stars = Array.from({ length: 340 }, () => ({
        r: 0.03 + Math.pow(rnd(), 0.78) * 1.15,
        a: rnd() * TAU,
        col: starCols[Math.floor(rnd() * starCols.length)],
        sz: 0.7 + rnd() * 1.6,
        al: 0.4 + rnd() * 0.6,
      }));
      // pre-bake a graceful 20-minute initial arc on open so effect is immediate within 1 sec!
      const prebake = (w, h) => {
        const cx = st.px * w, cy = st.py * h, R = Math.max(w, h);
        bg.lineCap = 'round';
        for (const s of stars) {
          bg.strokeStyle = s.col; bg.globalAlpha = s.al * 0.75; bg.lineWidth = s.sz;
          bg.beginPath(); bg.arc(cx, cy, s.r * R, s.a, s.a + 0.24); bg.stroke();
          s.a += 0.24;
        }
        bg.globalAlpha = 1; st.mins = 55;
      };
      let baked = false;
      ctx.on('down', (p) => { st.px = U.clamp(p.nx, 0.15, 0.85); st.py = U.clamp(p.ny, 0.12, 0.68); clearTrails(); });
      ctx.on('move', (p) => { if (p.down) { st.px = U.clamp(p.nx, 0.15, 0.85); st.py = U.clamp(p.ny, 0.12, 0.68); clearTrails(); } });

      ctx.onFrame((_t, dt) => {
        syncBuf();
        const g = C.g, w = C.w, h = C.h;
        if (!baked && w > 10) { baked = true; prebake(w, h); }
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#040713'); sky.addColorStop(0.65, '#091126'); sky.addColorStop(1, '#101a30');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        const cx = st.px * w, cy = st.py * h, R = Math.max(w, h);
        const da = dt * (st.stack ? 0.11 : 0.015);
        if (st.stack) {
          st.mins = Math.min(240, st.mins + dt * 22);
          bg.lineCap = 'round';
          for (const s of stars) {
            const a0 = s.a; s.a += da;
            bg.strokeStyle = s.col; bg.globalAlpha = s.al * 0.85; bg.lineWidth = s.sz;
            bg.beginPath(); bg.arc(cx, cy, s.r * R, a0, s.a + 0.002); bg.stroke();
          }
          bg.globalAlpha = 1;
          g.drawImage(buf, 0, 0);
        } else {
          for (const s of stars) {
            s.a += da;
            const x = cx + Math.cos(s.a) * s.r * R, y = cy + Math.sin(s.a) * s.r * R;
            g.fillStyle = s.col; g.globalAlpha = s.al;
            g.beginPath(); g.arc(x, y, s.sz, 0, TAU); g.fill();
          }
          g.globalAlpha = 1;
        }
        // Polaris star glow
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(220,238,255,0.85)', 32), cx - 10, cy - 10, 20, 20);
        g.restore();

        // crisp dark alpine ridge silhouette
        g.fillStyle = '#05070c';
        g.beginPath(); g.moveTo(0, h);
        for (let i = 0; i <= 80; i++) {
          const nx = i / 80;
          const ry = h * (0.82 - 0.13 * Math.exp(-Math.pow((nx - 0.72) * 3.8, 2)) - 0.07 * Math.exp(-Math.pow((nx - 0.25) * 4.5, 2)) - 0.025 * Math.sin(nx * 18));
          g.lineTo(nx * w, ry);
        }
        g.lineTo(w, h); g.closePath(); g.fill();
        const hh = Math.floor(st.mins / 60), mm = Math.floor(st.mins % 60);
        rd.set(st.stack ? `堆栈时长 ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}<b>同心圆星轨</b>` : '快门 15s<b>瞬时点状星空</b>');
      });
      ctx.after(800, () => ctx.caption('几小时的地球自转，压成一圈圈星弧', 2600));
    } else if (preset === 'traffic') {
      // S032: Highway city light trails
      const st = { longExp: 1, boost: 0 };
      const rush = bed(A, 'brown', 0.042, 340);
      pad(A, [45, 52, 59, 66], { type: 'sawtooth', cut: 480, gain: 0.03, dest: W });
      bar(ctx, ['长曝光 6s', '普通快门 1/60s'], 0, (k) => {
        st.longExp = k === 0 ? 1 : 0;
        bg.clearRect(0, 0, buf.width, buf.height);
        if (A.ok) bell(A, k ? 67 : 74, { gain: 0.04, dest: W });
      });
      ctx.on('down', () => { st.boost = 1; });
      ctx.on('up', () => { st.boost = 0; });

      const cars = Array.from({ length: 44 }, (_, i) => {
        const lane = i % 4; // 0,1 approaching (warm white), 2,3 receding (ruby red)
        return { lane, u: rnd(), sp: (0.14 + rnd() * 0.14) * (lane < 2 ? 1 : -1), w: 1.8 + rnd() * 1.6 };
      });
      // sweeping S-curve highway point evaluator (u in 0..1 from distant city to right foreground)
      function roadPt(u, lane, w, h) {
        const z = Math.pow(u, 1.55);
        const cx = w * (0.28 + 0.42 * u + Math.sin(u * 4.4) * 0.14 * (0.3 + u));
        const cy = h * (0.34 + 0.66 * z);
        const halfRoad = (6 + 98 * z);
        const laneOff = ((lane - 1.5) / 1.5) * halfRoad;
        return { x: cx + laneOff, y: cy, sc: 0.25 + 1.45 * z };
      }

      ctx.onFrame((_t, dt) => {
        syncBuf();
        const g = C.g, w = C.w, h = C.h;
        // dusk urban backdrop
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#050814'); sky.addColorStop(0.36, '#121933'); sky.addColorStop(0.44, '#0c0d14'); sky.addColorStop(1, '#07080d');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
        // distant city skyline silhouette
        g.fillStyle = '#090c18';
        for (let i = 0; i < 28; i++) {
          const bx = (i / 28) * w, bw = w / 26;
          const bh = 20 + ((i * 73) % 68);
          g.fillRect(bx, h * 0.36 - bh, bw * 0.88, bh);
        }
        // highway ribbon bed
        g.strokeStyle = 'rgba(28,34,52,0.55)'; g.lineWidth = 2;
        for (const edge of [-1.8, 0, 1.8]) {
          g.beginPath();
          for (let i = 0; i <= 40; i++) {
            const p = roadPt(i / 40, edge + 1.5, w, h);
            if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
          }
          g.stroke();
        }

        // trail decay
        bg.globalCompositeOperation = 'destination-out';
        bg.fillStyle = `rgba(0,0,0,${st.longExp ? 0.045 : 0.92})`;
        bg.fillRect(0, 0, w, h);
        bg.globalCompositeOperation = 'lighter';

        const mult = st.boost ? 2.1 : 1.0;
        for (const c of cars) {
          const p0 = roadPt(c.u, c.lane, w, h);
          c.u += c.sp * dt * mult;
          if (c.u > 1) { c.u -= 1; continue; }
          if (c.u < 0) { c.u += 1; continue; }
          const p1 = roadPt(c.u, c.lane, w, h);
          const isHead = c.lane < 2;
          const pairOff = 3.2 * p1.sc;
          for (const side of [-1, 1]) {
            bg.strokeStyle = isHead ? 'rgba(255,232,175,0.82)' : 'rgba(255,48,66,0.85)';
            bg.lineWidth = c.w * p1.sc * (st.longExp ? 1.15 : 1.5);
            bg.lineCap = 'round';
            bg.beginPath();
            bg.moveTo(p0.x + side * pairOff, p0.y);
            bg.lineTo(p1.x + side * pairOff, p1.y);
            bg.stroke();
          }
        }
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.drawImage(buf, 0, 0);
        g.restore();
        if (A.ok && rush.filter) rush.filter.frequency.setTargetAtTime(st.boost ? 680 : 320, A.now(), 0.25);
        rd.set(st.longExp ? (st.boost ? '高速车流<b>炽热光带</b>' : '快门 6.0s<b>城市车流光轨</b>') : '快门 1/60s<b>离散车灯</b>');
      });
      ctx.after(800, () => ctx.caption('流动的车灯，在夜里拉成长长的光河', 2500));
    } else {
      // S033: Light painting — draw luminous glowing calligraphy + sparks in dark air!
      const st = { mode: 0, autoDone: false, lastX: null, lastY: null };
      const sparks = [];
      pad(A, [48, 55, 62, 69], { type: 'sine', cut: 650, gain: 0.036, dest: W });
      const tick = throttle(55);
      bar(ctx, ['暖金焰火', '冰青光剑', '霓虹光谱', '清空画布'], 0, (k) => {
        if (k === 3) { bg.clearRect(0, 0, buf.width, buf.height); return; }
        st.mode = k;
        if (A.ok) bell(A, [72, 76, 79][k], { gain: 0.045, dest: W });
      });

      function paintStroke(x0, y0, x1, y1, t) {
        const hue = st.mode === 0 ? 34 : st.mode === 1 ? 192 : (t * 95) % 360;
        bg.save();
        bg.globalCompositeOperation = 'lighter';
        bg.lineCap = 'round';
        // outer glow ribbon
        bg.strokeStyle = `hsla(${hue},100%,60%,0.18)`; bg.lineWidth = 22;
        bg.beginPath(); bg.moveTo(x0, y0); bg.lineTo(x1, y1); bg.stroke();
        // mid color core
        bg.strokeStyle = `hsla(${hue},95%,68%,0.55)`; bg.lineWidth = 8;
        bg.beginPath(); bg.moveTo(x0, y0); bg.lineTo(x1, y1); bg.stroke();
        // white-hot filament
        bg.strokeStyle = 'rgba(255,252,245,0.95)'; bg.lineWidth = 2.6;
        bg.beginPath(); bg.moveTo(x0, y0); bg.lineTo(x1, y1); bg.stroke();
        bg.restore();
        // spawn sparkler micro-sparks
        const dist = Math.hypot(x1 - x0, y1 - y0);
        const cnt = Math.min(5, Math.ceil(dist / 7));
        for (let i = 0; i < cnt; i++) {
          const a = Math.random() * TAU, sp = 25 + Math.random() * 95;
          sparks.push({ x: x1, y: y1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 12, life: 0.35 + Math.random() * 0.45, max: 0.8, hue });
        }
      }

      ctx.on('down', (p) => { st.autoDone = true; st.lastX = p.x; st.lastY = p.y; });
      ctx.on('up', () => { st.lastX = st.lastY = null; });
      ctx.on('move', (p) => {
        if (!p.down) return;
        st.autoDone = true;
        if (st.lastX != null) {
          paintStroke(st.lastX, st.lastY, p.x, p.y, ctx.t);
          if (tick() && A.ok) {
            const v = Math.min(1, Math.hypot(p.vx, p.vy) / 28);
            A.click({ freq: 3800 + v * 3500, q: 2.2, dur: 0.018, gain: 0.045 * (0.4 + v), pan: p.nx * 2 - 1 });
            bell(A, 69 + Math.round((1 - p.ny) * 14), { gain: 0.018, rel: 0.9, pan: p.nx * 2 - 1, dest: W });
          }
        }
        st.lastX = p.x; st.lastY = p.y;
      });

      let autoPrev = null;
      ctx.onFrame((t, dt) => {
        syncBuf();
        const g = C.g, w = C.w, h = C.h;
        // immediate automated luminous ribbon flourish on open (0.2s .. 2.3s)
        if (!st.autoDone && t > 0.2 && t < 2.3) {
          const u = (t - 0.2) / 2.1;
          const ax = w * (0.58 + 0.22 * Math.sin(u * TAU));
          const ay = h * (0.44 + 0.16 * Math.sin(u * TAU * 2) * Math.cos(u * 1.1));
          if (autoPrev) paintStroke(autoPrev[0], autoPrev[1], ax, ay, t);
          autoPrev = [ax, ay];
        }
        // deep night meadow backdrop
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#04050b'); sky.addColorStop(0.8, '#080b15'); sky.addColorStop(1, '#040508');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
        // subtle viewfinder B-shutter marks
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
        g.strokeRect(24, 58, w - 48, h - 82);
        // draw persistent long-exposure canvas
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(buf, 0, 0);
        // update & draw sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 120 * dt; s.life -= dt;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          const a = s.life / s.max;
          g.fillStyle = `hsla(${s.hue},100%,76%,${a})`;
          g.beginPath(); g.arc(s.x, s.y, 1.5 + a * 1.5, 0, TAU); g.fill();
        }
        g.restore();
        rd.set('B门长曝光<b>暗夜光绘</b>');
      });
      ctx.after(750, () => ctx.caption('在黑暗中挥动光源，让空气留下字迹', 2600));
    }
  });

  /* ================================================================== */
  /* vl_vista — mirror reflection (S034) & aerial perspective (S035)     */
  /* ================================================================== */
  const MIRROR_FRAG = `
uniform float u_wind; uniform vec3 u_r0; uniform vec3 u_r1; uniform vec3 u_r2;
vec3 alpineWorld(vec2 uv, float asp){
  float H = 0.48;
  float alt = clamp((uv.y - H) / (1.0 - H), 0.0, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  // serene lavender-peach-indigo alpine dusk sky
  vec3 c = mix(vec3(0.95, 0.68, 0.56), vec3(0.32, 0.34, 0.56), smoothstep(0.0, 0.42, alt));
  c = mix(c, vec3(0.06, 0.09, 0.22), smoothstep(0.35, 0.98, alt));
  // sunset glow near center-right horizon
  vec2 sp = vec2(0.60 * asp, H + 0.04);
  c += vec3(1.0, 0.78, 0.54) * exp(-length(q - sp) * 3.8) * 0.55;
  // lenticular pastel clouds
  float cl = fbm(vec2(q.x * 2.1 + u_time * 0.008, q.y * 6.5));
  float cm = smoothstep(0.52, 0.78, cl) * smoothstep(0.08, 0.32, alt) * (1.0 - smoothstep(0.62, 0.9, alt));
  c = mix(c, vec3(1.0, 0.80, 0.72), cm * 0.52);
  // crisp stars high up
  vec2 sg = q * 150.0; float sh = hash(floor(sg));
  if (sh > 0.986 && alt > 0.52) c += vec3(0.9, 0.94, 1.0) * smoothstep(0.14, 0.0, length(fract(sg) - 0.5)) * 0.8;
  // majestic snow-capped triangular alpine peak right-of-center
  float dx = abs(uv.x - 0.62);
  float peak = H + max(0.0, 0.29 - dx * 1.12) + 0.028 * fbm(vec2(q.x * 5.0, 1.5)) * smoothstep(0.34, 0.05, dx);
  float peak2 = H + max(0.0, 0.19 - abs(uv.x - 0.36) * 1.05) + 0.02 * fbm(vec2(q.x * 6.0 + 3.0, 2.0));
  if (uv.y < peak2) {
    c = mix(vec3(0.09, 0.11, 0.19), vec3(0.24, 0.22, 0.32), smoothstep(H, peak2, uv.y));
  }
  if (uv.y < peak) {
    float facet = step(0.62, uv.x);
    float snowLine = smoothstep(H + 0.13 + 0.03 * sin(q.x * 22.0), H + 0.22, uv.y);
    vec3 rock = mix(vec3(0.055, 0.068, 0.12), vec3(0.14, 0.13, 0.20), facet);
    vec3 snow = mix(vec3(0.56, 0.60, 0.76), vec3(1.0, 0.84, 0.74), facet);
    c = mix(rock, snow, snowLine);
  }
  // dark solitary lakeside pine & torii silhouette at right shore
  float shore = H + 0.015 * smoothstep(0.68, 0.95, uv.x);
  if (uv.y < shore && uv.y >= H) c = vec3(0.025, 0.028, 0.04);
  // torii gate pillars at x = 0.79
  float gx = uv.x - 0.79;
  float gy = uv.y - H;
  float posts = (smoothstep(0.0045, 0.002, abs(gx - 0.022)) + smoothstep(0.0045, 0.002, abs(gx + 0.022))) * step(0.0, gy) * step(gy, 0.088);
  float lintel = smoothstep(0.006, 0.002, abs(gy - 0.082 - gx * gx * 2.2)) * step(abs(gx), 0.042);
  float beam2 = smoothstep(0.004, 0.001, abs(gy - 0.064)) * step(abs(gx), 0.032);
  if (posts + lintel + beam2 > 0.5) c = vec3(0.12, 0.028, 0.035);
  return c;
}
vec2 waterRip(vec2 q, vec3 r){
  if (r.z < 0.0 || r.z > 6.0) return vec2(0.0);
  vec2 d = (q - r.xy) * vec2(1.0, 2.2);
  float dist = length(d) + 0.0001;
  float w = sin((dist - r.z * 0.28) * 52.0) * exp(-abs(dist - r.z * 0.28) * 7.5) * exp(-r.z * 0.65);
  return vec2(d.x / dist, d.y / dist) * w * 0.024;
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  float H = 0.48;
  vec3 col;
  if (uv.y >= H) {
    col = alpineWorld(uv, asp);
  } else {
    float d = H - uv.y;
    vec2 rip = waterRip(q, u_r0) + waterRip(q, u_r1) + waterRip(q, u_r2);
    float breeze = u_wind * (noise(vec2(q.x * 26.0, uv.y * 190.0 - u_time * 0.9)) - 0.5) * 0.026 * (0.25 + d * 2.2);
    vec2 ruv = vec2(uv.x + rip.x + breeze, clamp(H + d + rip.y * 0.5, H + 0.001, 0.999));
    col = alpineWorld(ruv, asp) * mix(0.95, 0.78, smoothstep(0.0, 0.48, d));
    // crisp glowing hairline at mirror water edge
    col += vec3(0.95, 0.82, 0.76) * exp(-d * 260.0) * 0.14;
  }
  col = col / (1.0 + col * 0.22);
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_vista', (ctx) => {
    const A = ctx.audio;
    const isAerial = ctx.params.preset === 'aerial';
    const rd = readout(ctx);
    const W = wet(A, 4.5, 0.5);

    if (!isAerial) {
      // S034: Mirror reflection alpine lake
      const st = { wind: 0, rips: [[-9, -9, 9], [-9, -9, 9], [-9, -9, 9]], ri: 0 };
      ctx.shader(MIRROR_FRAG, {
        scale: 0.75,
        uniforms: { u_wind: () => st.wind, u_r0: () => st.rips[0], u_r1: () => st.rips[1], u_r2: () => st.rips[2] },
      });
      pad(A, [48, 55, 60, 67], { type: 'sine', cut: 700, gain: 0.04, dest: W });
      bar(ctx, ['无风镜面', '微风涟漪'], 0, (k) => { st.wind = k; if (A.ok) bell(A, k ? 67 : 72, { gain: 0.045, dest: W }); });
      const tick = throttle(180);
      const drop = (p) => {
        const y = 1 - p.ny;
        if (y > 0.52) return;
        const asp = ctx.w / Math.max(1, ctx.h);
        st.rips[st.ri] = [p.nx * asp, y, 0];
        st.ri = (st.ri + 1) % 3;
        if (A.ok) bell(A, U.pick([72, 74, 76, 79, 84]), { gain: 0.055, rel: 2.2, pan: p.nx * 2 - 1, dest: W });
      };
      ctx.on('down', (p) => drop(p));
      ctx.on('move', (p) => { if (p.down && tick()) drop(p); });
      ctx.onFrame((_t, dt) => {
        let calm = 1;
        for (const r of st.rips) { r[2] += dt; if (r[2] < 4.2) calm = 0; }
        rd.set(st.wind ? '微风吹皱<b>破碎倒影</b>' : calm ? '水面无波<b>完美镜面倒影</b>' : '涟漪渐平<b>正在恢复镜面</b>');
      });
      ctx.after(800, () => ctx.caption('水面静止成镜，天地对称合一', 2500));
    } else {
      // S035: Aerial / Atmospheric perspective — 9-layer misty receding mountain ranges
      const C = ctx.canvas2d({ z: 2 });
      const st = { mode: 0, px: 0.5, py: 0.5 };
      pad(A, [50, 57, 64, 69], { type: 'triangle', cut: 850, gain: 0.042, dest: W });
      bed(A, 'pink', 0.02, 620);
      bar(ctx, ['清晨薄雾 (强层次)', '晴空淡雾', '无大气对比(压平)'], 0, (k) => {
        st.mode = k;
        if (A.ok) bell(A, [76, 72, 62][k], { gain: 0.045, dest: W });
      });
      ctx.on('move', (p) => { if (p.moved) { st.px = U.lerp(st.px, p.nx, 0.1); st.py = U.lerp(st.py, p.ny, 0.1); } });

      const layers = Array.from({ length: 9 }, (_, i) => {
        const d = i / 8; // 0 = far distant, 1 = near foreground
        return { d, seed: i * 13.7 + 2.1, freq: 1.4 + i * 0.35, amp: 0.10 - d * 0.032, base: 0.34 + d * 0.54 };
      });
      const birds = Array.from({ length: 6 }, (_, i) => ({ x: 0.35 + i * 0.055, y: 0.25 + (i % 3) * 0.03, ph: i * 1.4 }));

      ctx.onFrame((t, dt) => {
        const g = C.g, w = C.w, h = C.h;
        const hazeAmt = [1.0, 0.48, 0.0][st.mode];
        // luminous sky backdrop
        const sky = g.createLinearGradient(0, 0, 0, h * 0.65);
        if (st.mode === 2) { sky.addColorStop(0, '#1b2028'); sky.addColorStop(1, '#2c3340'); }
        else { sky.addColorStop(0, '#5a82b5'); sky.addColorStop(0.55, '#9ec0e0'); sky.addColorStop(1, '#dceaf6'); }
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        // far-to-near 9 mountain ridges
        const ox = (st.px - 0.5) * 120, oy = (st.py - 0.5) * 34;
        for (let i = 0; i < layers.length; i++) {
          const L = layers[i];
          const dist = 1 - L.d; // 1 = farthest, 0 = closest foreground
          // aerial perspective color shift: near dark warm umber -> far pale misty blue
          const nearC = [15, 22, 24], farC = [194, 218, 240];
          const k = Math.pow(dist, 0.82) * hazeAmt;
          const r = Math.round(U.lerp(nearC[0], farC[0], k));
          const gr = Math.round(U.lerp(nearC[1], farC[1], k));
          const b = Math.round(U.lerp(nearC[2], farC[2], k));
          const shiftX = -ox * (0.12 + L.d * 0.88);
          const shiftY = -oy * (0.1 + L.d * 0.5);

          g.fillStyle = `rgb(${r},${gr},${b})`;
          g.beginPath();
          g.moveTo(-20, h + 10);
          for (let s = 0; s <= 90; s++) {
            const nx = s / 90;
            const x = nx * (w + 40) - 20;
            const u = nx * L.freq + L.seed + shiftX * 0.0016;
            const ridge = Math.sin(u * 2.1) * 0.45 + Math.sin(u * 4.7 + 1.3) * 0.28 + (U.noise2(u * 3.8, L.seed) - 0.5) * 0.72;
            const y = (L.base + ridge * L.amp) * h + shiftY;
            g.lineTo(x, y);
          }
          g.lineTo(w + 20, h + 10); g.closePath(); g.fill();

          // soft valley mist veil tucked between ridges
          if (hazeAmt > 0.1 && i < 7) {
            const mg = g.createLinearGradient(0, (L.base - 0.04) * h, 0, (L.base + 0.14) * h);
            mg.addColorStop(0, 'rgba(218,234,248,0)');
            mg.addColorStop(0.55, `rgba(214,232,248,${0.26 * hazeAmt * (0.4 + dist * 0.6)})`);
            mg.addColorStop(1, 'rgba(214,232,248,0)');
            g.fillStyle = mg; g.fillRect(0, (L.base - 0.04) * h, w, h * 0.22);
          }
        }
        // tiny distant gliding birds in mid-sky
        g.strokeStyle = 'rgba(42,64,92,0.52)'; g.lineWidth = 1.4;
        for (const bd of birds) {
          bd.x = (bd.x + dt * 0.014) % 1.1;
          const bx = (bd.x - 0.05) * w, by = bd.y * h + Math.sin(t * 2 + bd.ph) * 4;
          const fl = Math.sin(t * 6 + bd.ph) * 3.5;
          g.beginPath(); g.moveTo(bx - 7, by + fl); g.quadraticCurveTo(bx - 2, by - 2, bx, by); g.quadraticCurveTo(bx + 2, by - 2, bx + 7, by + fl); g.stroke();
        }
        rd.set(['九重远山渐淡变蓝<b>空气透视</b>', '晴日大气散射<b>清透远近层</b>', '关闭大气散射<b>纵深瞬间压平</b>'][st.mode]);
      });
      ctx.after(800, () => ctx.caption('越远越淡、越远越蓝，群山由此辽阔', 2600));
    }
  });

  /* ================================================================== */
  /* vl_palette — color wheel harmonies & saturation worlds (S036-S043)  */
  /* ================================================================== */
  scene('vl_palette', (ctx) => {
    const A = ctx.audio;
    const preset = ctx.params.preset || 'complementary';
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 3.8, 0.42);
    const tick = throttle(110);

    const defHue = { complementary: 214, analogous: 196, triadic: 215, monochrome: 210, warmcool: 205, muted: 192, vivid: 218, pastel: 342 }[preset] || 210;
    const st = { h: defHue, sub: 0, split: 0.34, user: false };

    const chordMap = {
      complementary: [48, 55, 64, 71], analogous: [50, 57, 62, 69], triadic: [48, 52, 55, 60],
      monochrome: [45, 52, 57], warmcool: [48, 55, 62, 69], muted: [45, 52, 59], vivid: [52, 56, 59, 64], pastel: [55, 59, 62, 67],
    };
    const pd = pad(A, chordMap[preset] || [48, 55, 62], { type: preset === 'vivid' ? 'sawtooth' : 'triangle', cut: preset === 'muted' ? 620 : 1050, gain: 0.038, dest: W });

    const menus = {
      complementary: ['80/20 主次比例', '50/50 均分刺激'],
      analogous: ['明度拉开层次', '明度接近(易平)'],
      triadic: ['60·30·10 均衡', '三色等面积'],
      monochrome: ['靛青单色', '墨玉单色', '陶赭单色', '暮紫单色'],
      warmcool: ['冷底暖点 (聚焦)', '暖底冷点 (反衬)'],
      muted: ['分屏对比', '全屏低饱和'],
      vivid: ['分屏对比', '全屏高饱和'],
      pastel: ['轻盈粉彩', '深沉暗调对比'],
    };
    bar(ctx, menus[preset], 0, (k) => {
      st.sub = k;
      if (preset === 'monochrome') { st.user = true; st.h = [212, 158, 18, 278][k]; }
      if (A.ok) bell(A, [72, 76, 69, 79][k % 4], { gain: 0.045, dest: W });
    });

    const isSplitPreset = preset === 'muted' || preset === 'vivid';
    const orbs = Array.from({ length: 18 }, (_, i) => ({
      x: 0.25 + ((i * 37) % 68) / 100, y: 0.16 + ((i * 53) % 62) / 100,
      r: 14 + (i % 5) * 9, ph: i * 1.1, vx: 0, vy: 0, off: (i * 42) % 360,
    }));

    ctx.on('down', (p) => {
      st.user = true;
      if (isSplitPreset && st.sub === 0) st.split = U.clamp(p.nx, 0.05, 0.95);
      else if (preset === 'pastel') {
        for (const o of orbs) {
          const dx = o.x * C.w - p.x, dy = o.y * C.h - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 130) { o.vx += (dx / (d + 1)) * 180; o.vy += (dy / (d + 1)) * 180; }
        }
        if (A.ok) bell(A, U.pick([76, 79, 81, 84, 88]), { gain: 0.05, rel: 1.8, pan: p.nx * 2 - 1, dest: W });
      } else {
        st.h = (p.nx * 360) % 360;
      }
    });
    ctx.on('move', (p) => {
      if (!p.down) return;
      st.user = true;
      if (isSplitPreset && st.sub === 0) {
        st.split = U.clamp(p.nx, 0.05, 0.95);
      } else if (preset !== 'pastel') {
        st.h = (st.h + p.vx * 0.45 + 360) % 360;
        if (tick() && A.ok) bell(A, 64 + Math.round((st.h / 360) * 14), { gain: 0.02, rel: 0.7, dest: W });
      }
    });
    ctx.on('wheel', (_p, e) => { st.user = true; st.h = (st.h + e.deltaY * 0.12 + 360) % 360; });

    // Compute 5-role architectural palette: [skyTop, skyBot, archWall, terrace, accentOrb, water]
    function buildColors(H, mode, alt) {
      const h = ((H % 360) + 360) % 360;
      const c = (hh, s, l) => hslc((hh + 360) % 360, s, l, 1);
      if (mode === 'complementary') {
        const opp = (h + 180) % 360;
        if (alt === 0) {
          return { cols: [c(h, 0.56, 0.14), c(h, 0.48, 0.28), c(h, 0.42, 0.21), c(h, 0.35, 0.32), c(opp, 0.92, 0.62), c(h, 0.45, 0.12)], wheel: [h, opp], names: ['主色 80%', '互补点缀 20%'] };
        }
        return { cols: [c(h, 0.85, 0.34), c(opp, 0.85, 0.42), c(opp, 0.88, 0.46), c(h, 0.85, 0.42), c(opp, 0.95, 0.56), c(h, 0.82, 0.28)], wheel: [h, opp], names: ['均分主色 50%', '均分互补 50%'] };
      }
      if (mode === 'analogous') {
        const h1 = (h - 32 + 360) % 360, h2 = h, h3 = (h + 32) % 360;
        if (alt === 0) {
          return { cols: [c(h1, 0.58, 0.14), c(h2, 0.54, 0.34), c(h2, 0.48, 0.24), c(h3, 0.52, 0.44), c(h3, 0.82, 0.72), c(h1, 0.55, 0.16)], wheel: [h1, h2, h3], names: ['邻近 -32°', '基色', '邻近 +32°'] };
        }
        return { cols: [c(h1, 0.48, 0.42), c(h2, 0.48, 0.45), c(h2, 0.46, 0.43), c(h3, 0.46, 0.46), c(h3, 0.52, 0.49), c(h1, 0.45, 0.40)], wheel: [h1, h2, h3], names: ['同明度邻近色'] };
      }
      if (mode === 'triadic') {
        const h2 = (h + 120) % 360, h3 = (h + 240) % 360;
        if (alt === 0) {
          return { cols: [c(h, 0.52, 0.16), c(h, 0.44, 0.28), c(h, 0.40, 0.24), c(h2, 0.62, 0.42), c(h3, 0.88, 0.64), c(h, 0.48, 0.13)], wheel: [h, h2, h3], names: ['主 60%', '辅 30%', '点 10%'] };
        }
        return { cols: [c(h, 0.78, 0.34), c(h2, 0.78, 0.42), c(h2, 0.78, 0.44), c(h3, 0.80, 0.46), c(h3, 0.86, 0.54), c(h, 0.74, 0.30)], wheel: [h, h2, h3], names: ['三色均分'] };
      }
      if (mode === 'monochrome') {
        return { cols: [c(h, 0.44, 0.10), c(h, 0.42, 0.24), c(h, 0.38, 0.34), c(h, 0.36, 0.48), c(h, 0.48, 0.82), c(h, 0.45, 0.15)], wheel: [h], names: ['同一色相 6 阶明暗'] };
      }
      if (mode === 'warmcool') {
        const cool = 204 + (h - 205) * 0.2, warm = 28 + (h - 205) * 0.15;
        if (alt === 0) {
          return { cols: [c(cool, 0.58, 0.11), c(cool, 0.52, 0.24), c(cool, 0.44, 0.18), c(cool - 10, 0.38, 0.27), c(warm, 0.96, 0.62), c(cool, 0.55, 0.10)], wheel: [cool, warm], names: ['冷调空间', '暖光主体'] };
        }
        return { cols: [c(warm, 0.62, 0.18), c(warm + 8, 0.68, 0.34), c(warm - 4, 0.52, 0.24), c(warm + 4, 0.48, 0.36), c(cool, 0.92, 0.66), c(warm, 0.55, 0.14)], wheel: [warm, cool], names: ['暖调空间', '冷光主体'] };
      }
      if (mode === 'muted') {
        if (alt === 0) {
          return { cols: [c(h, 0.16, 0.18), c(h + 18, 0.15, 0.34), c(h - 22, 0.13, 0.28), c(h + 140, 0.14, 0.42), c(32, 0.24, 0.68), c(h, 0.15, 0.15)], wheel: [h, (h + 140) % 360], names: ['低饱和沉静'] };
        }
        return { cols: [c(h, 0.84, 0.22), c(h + 18, 0.86, 0.44), c(h - 22, 0.82, 0.36), c(h + 140, 0.85, 0.48), c(32, 0.95, 0.62), c(h, 0.80, 0.18)], wheel: [h, (h + 140) % 360], names: ['高饱和对照'] };
      }
      if (mode === 'vivid') {
        if (alt === 0) {
          return { cols: [c(222, 0.88, 0.26), c(198, 0.92, 0.46), c(352, 0.90, 0.50), c(154, 0.84, 0.38), c(48, 0.98, 0.58), c(215, 0.88, 0.20)], wheel: [222, 352, 48, 154], names: ['浓烈高饱和'] };
        }
        return { cols: [c(222, 0.16, 0.24), c(198, 0.16, 0.38), c(352, 0.18, 0.38), c(154, 0.16, 0.34), c(48, 0.22, 0.58), c(215, 0.16, 0.18)], wheel: [222, 352, 48], names: ['低饱和对照'] };
      }
      // pastel
      if (alt === 0) {
        return { cols: [c(262, 0.46, 0.84), c(346, 0.62, 0.86), c(162, 0.44, 0.80), c(34, 0.68, 0.84), c(50, 0.82, 0.86), c(204, 0.52, 0.78)], wheel: [346, 162, 262, 50], names: ['浅柔粉彩'] };
      }
      return { cols: [c(262, 0.46, 0.14), c(346, 0.52, 0.22), c(162, 0.42, 0.18), c(34, 0.55, 0.24), c(50, 0.70, 0.42), c(204, 0.48, 0.14)], wheel: [346, 162, 262], names: ['深沉暗调对照'] };
    }

    function drawArchScene(g, w, h, pal, t, dt, isPastelMain) {
      const [skyTop, skyBot, wallC, terrC, orbC, waterC] = pal.cols;
      const cx = w * 0.58, hor = h * 0.68;
      // sky gradient
      const sg = g.createLinearGradient(0, 0, 0, hor);
      sg.addColorStop(0, skyTop); sg.addColorStop(1, skyBot);
      g.fillStyle = sg; g.fillRect(0, 0, w, hor);
      // distant rolling dunes
      g.fillStyle = wallC; g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo(0, hor);
      for (let i = 0; i <= 40; i++) { const nx = i / 40; g.lineTo(nx * w, hor - h * (0.14 + 0.08 * Math.sin(nx * 4.5 + 0.6))); }
      g.lineTo(w, hor); g.closePath(); g.fill();
      g.globalAlpha = 1;

      // radiant celestial orb right-of-center
      const ox = cx, oy = h * 0.34 + Math.sin(t * 0.6) * 5, or = Math.min(w, h) * 0.11;
      g.save();
      g.fillStyle = orbC;
      g.shadowColor = orbC; g.shadowBlur = 42;
      g.beginPath(); g.arc(ox, oy, or, 0, TAU); g.fill();
      g.restore();

      // modernist colonnade archway flanking orb
      const aw = Math.min(w * 0.38, 360), ah = h * 0.44;
      const ax = cx - aw * 0.5, ay = hor - ah;
      g.fillStyle = wallC;
      g.beginPath();
      g.rect(ax, ay, aw, ah);
      // carve arched opening in center using evenodd
      const pw = aw * 0.54, ph = ah * 0.72, px = cx - pw * 0.5, py = hor - ph;
      g.moveTo(px, hor); g.lineTo(px, py + pw * 0.5);
      g.arc(cx, py + pw * 0.5, pw * 0.5, Math.PI, 0, false);
      g.lineTo(px + pw, hor); g.closePath();
      g.fill('evenodd');

      // architectural stepped terraces right & left-mid
      g.fillStyle = terrC;
      g.fillRect(cx + aw * 0.32, hor - ah * 0.46, aw * 0.52, ah * 0.46);
      g.fillRect(cx + aw * 0.48, hor - ah * 0.24, aw * 0.48, ah * 0.24);
      g.fillStyle = orbC; g.globalAlpha = 0.85;
      g.fillRect(cx + aw * 0.36, hor - ah * 0.42, aw * 0.16, ah * 0.05);
      g.globalAlpha = 1;

      // calm reflective water basin
      const wg = g.createLinearGradient(0, hor, 0, h);
      wg.addColorStop(0, waterC); wg.addColorStop(1, skyTop);
      g.fillStyle = wg; g.fillRect(0, hor, w, h - hor);
      // orb reflection shimmer column
      g.save(); g.globalAlpha = 0.42; g.fillStyle = orbC;
      for (let i = 0; i < 12; i++) {
        const ry = hor + 12 + i * ((h - hor) / 13);
        const rw = or * (1.25 - i * 0.06) + Math.sin(t * 2.2 + i) * 12;
        g.fillRect(ox - rw, ry, rw * 2, 4);
      }
      g.restore();

      // pastel floating tactile silk orbs
      if (isPastelMain) {
        for (const o of orbs) {
          o.vx *= 0.94; o.vy *= 0.94;
          o.x = U.clamp(o.x + (o.vx * dt) / Math.max(1, w), 0.15, 0.92);
          o.y = U.clamp(o.y + (o.vy * dt) / Math.max(1, h), 0.14, 0.82);
          const bx = o.x * w + Math.sin(t * 0.7 + o.ph) * 10;
          const by = o.y * h + Math.cos(t * 0.55 + o.ph) * 8;
          const oh = (st.h + o.off) % 360;
          const gr = g.createRadialGradient(bx - o.r * 0.3, by - o.r * 0.3, 2, bx, by, o.r);
          gr.addColorStop(0, hslc(oh, 0.65, 0.95, 0.95));
          gr.addColorStop(0.7, hslc(oh, 0.55, 0.82, 0.88));
          gr.addColorStop(1, hslc(oh, 0.45, 0.72, 0.5));
          g.fillStyle = gr; g.beginPath(); g.arc(bx, by, o.r, 0, TAU); g.fill();
        }
      }
    }

    function drawMiniWheel(g, w, pal) {
      const cx = w - 82, cy = 246, R = 42;
      g.save();
      // dark translucent badge backing
      g.fillStyle = 'rgba(8,10,16,0.52)';
      g.beginPath(); g.arc(cx, cy, R + 12, 0, TAU); g.fill();
      // color wheel ring
      for (let i = 0; i < 72; i++) {
        const a0 = (i / 72) * TAU - Math.PI / 2, a1 = ((i + 1.4) / 72) * TAU - Math.PI / 2;
        g.strokeStyle = hslc(i * 5, preset === 'muted' ? 0.28 : 0.82, preset === 'pastel' ? 0.78 : 0.56, 0.9);
        g.lineWidth = 7;
        g.beginPath(); g.arc(cx, cy, R - 4, a0, a1); g.stroke();
      }
      // harmony lines + active hue nodes
      const pts = pal.wheel.map((hh) => {
        const a = (hh / 360) * TAU - Math.PI / 2;
        return [cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4), hh];
      });
      if (pts.length > 1) {
        g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.4;
        g.beginPath();
        pts.forEach((p, i) => { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
        if (pts.length >= 3) g.closePath();
        g.stroke();
      }
      for (const [px, py, hh] of pts) {
        g.fillStyle = hslc(hh, 0.85, 0.62, 1);
        g.strokeStyle = '#fff'; g.lineWidth = 2;
        g.beginPath(); g.arc(px, py, 5.5, 0, TAU); g.fill(); g.stroke();
      }
      // 5 swatch chips beneath wheel
      const swY = cy + R + 24;
      pal.cols.slice(0, 5).forEach((col, i) => {
        const sx = cx - 44 + i * 22;
        g.fillStyle = col; g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1;
        g.beginPath(); g.arc(sx, swY, 7, 0, TAU); g.fill(); g.stroke();
      });
      g.restore();
    }

    ctx.onFrame((t, dt) => {
      if (!st.user && !isSplitPreset && preset !== 'monochrome' && preset !== 'warmcool' && preset !== 'pastel') {
        st.h = (defHue + Math.sin(t * 0.25) * 28 + 360) % 360;
      }
      const g = C.g, w = C.w, h = C.h;
      const palA = buildColors(st.h, preset, isSplitPreset ? 0 : st.sub);

      if (isSplitPreset && st.sub === 0) {
        const palB = buildColors(st.h, preset, 1);
        const sx = st.split * w;
        g.save(); g.beginPath(); g.rect(0, 0, sx, h); g.clip();
        drawArchScene(g, w, h, palB, t, dt, false);
        g.restore();
        g.save(); g.beginPath(); g.rect(sx, 0, w - sx, h); g.clip();
        drawArchScene(g, w, h, palA, t, dt, false);
        g.restore();
        // crisp split handle
        g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, h); g.stroke();
        g.fillStyle = 'rgba(12,14,20,0.72)'; g.strokeStyle = '#fff';
        g.beginPath(); g.arc(sx, h * 0.5, 14, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.font = '12px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('⇄', sx, h * 0.5);
        g.font = '12px system-ui,-apple-system,"PingFang SC",sans-serif';
        g.fillStyle = 'rgba(255,255,255,0.88)';
        g.textAlign = 'right'; g.fillText(preset === 'muted' ? '高饱和对照' : '低饱和对照', sx - 14, 128);
        g.textAlign = 'left'; g.fillText(preset === 'muted' ? '低饱和沉静' : '高饱和鲜活', sx + 14, 128);
      } else {
        drawArchScene(g, w, h, palA, t, dt, preset === 'pastel' && st.sub === 0);
      }
      drawMiniWheel(g, w, palA);

      const titles = {
        complementary: `色轮 180° 对向<b>${st.sub ? '均分强对比' : '80/20 互补色'}</b>`,
        analogous: `色轮 ±32° 过渡<b>${st.sub ? '同明度邻近' : '层次邻近色'}</b>`,
        triadic: `色轮 120° 等分<b>${st.sub ? '等面积三角色' : '均衡三角色'}</b>`,
        monochrome: `基色 ${Math.round(st.h)}°<b>单色深浅阶</b>`,
        warmcool: st.sub ? '暖场冷点<b>冷暖反衬</b>' : '冷场暖点<b>冷暖温度感</b>',
        muted: '纯度 14%–24%<b>低饱和沉静</b>',
        vivid: '纯度 86%–96%<b>高饱和活力</b>',
        pastel: st.sub ? '深沉暗调<b>明度对照</b>' : '高明轻柔<b>粉彩马卡龙</b>',
      };
      rd.set(titles[preset]);
    });

    const caps = {
      complementary: '色轮对岸的两种色，主次分明才最耀眼',
      analogous: '相邻的色相顺滑流动，明度撑起层次',
      triadic: '三个等距色相，在轻重配比中跳起舞来',
      monochrome: '只用一种色相，深浅便足够诉说世界',
      warmcool: '冷背景衬出一点暖，画面瞬间有了体温',
      muted: '把纯度收回来，整个空间安静下来',
      vivid: '饱含能量的浓烈色彩，一眼唤醒活力',
      pastel: '高明度与低纯度，织出轻盈柔软的梦',
    };
    ctx.after(800, () => ctx.caption(caps[preset], 2500));
  });

  /* ================================================================== */
  /* vl_stilllife — Morandi ceramic vessels (S101) & Cream room (S102)   */
  /* ================================================================== */
  scene('vl_stilllife', (ctx) => {
    const A = ctx.audio;
    const isCream = ctx.params.preset === 'cream';
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 4.0, 0.45);
    const st = { lx: 0.32, ly: 0.28, sub: 0, user: false };

    pad(A, isCream ? [53, 60, 65, 69] : [48, 55, 62, 67], { type: 'sine', cut: 720, gain: 0.04, dest: W });
    bar(ctx, isCream ? ['奶油暖调', '冷白光对比'] : ['莫兰迪灰调', '提纯原色对比'], 0, (k) => {
      st.sub = k;
      if (A.ok) bell(A, k ? 67 : 74, { gain: 0.045, dest: W });
    });

    ctx.on('move', (p) => {
      if (p.moved) {
        st.user = true;
        st.lx = U.lerp(st.lx, U.clamp(p.nx, 0.08, 0.92), 0.09);
        st.ly = U.lerp(st.ly, U.clamp(p.ny, 0.08, 0.85), 0.09);
      }
    });

    // subtle paper/plaster stipple pattern
    const patCanvas = document.createElement('canvas'); patCanvas.width = patCanvas.height = 96;
    {
      const pg = patCanvas.getContext('2d'); const rr = U.seeded(91);
      for (let i = 0; i < 900; i++) {
        pg.fillStyle = rr() < 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.032)';
        pg.fillRect(rr() * 96, rr() * 96, 1.5, 1.5);
      }
    }

    const vessels = [
      { dx: -175, bw: 56, h: 175, nw: 20, nh: 52, mor: [148, 134, 128], raw: [195, 118, 92], label: '灰陶' },
      { dx: -102, bw: 78, h: 132, nw: 36, nh: 28, mor: [164, 174, 160], raw: [98, 194, 114], label: '豆灰绿' },
      { dx: -22, bw: 52, h: 215, nw: 18, nh: 64, mor: [188, 158, 156], raw: [232, 98, 112], label: '烟粉' },
      { dx: 54, bw: 86, h: 162, nw: 42, nh: 36, mor: [136, 154, 168], raw: [64, 145, 224], label: '雾霾蓝' },
      { dx: 134, bw: 62, h: 112, nw: 56, nh: 16, mor: [204, 190, 168], raw: [242, 198, 72], label: '燕麦灰' },
      { dx: 202, bw: 54, h: 148, nw: 22, nh: 44, mor: [168, 156, 146], raw: [208, 142, 86], label: '暖灰棕' },
    ];

    ctx.onFrame((t) => {
      if (!st.user) {
        st.lx = 0.30 + 0.16 * Math.sin(t * 0.38);
        st.ly = 0.25 + 0.08 * Math.cos(t * 0.28);
      }
      const g = C.g, w = C.w, h = C.h;
      const sc = Math.min(w, h) / 760;

      if (!isCream) {
        // S101: Morandi matte ceramic still life
        const raw = st.sub === 1;
        const tableY = h * 0.67;
        // muted plaster gallery wall
        const wall = g.createLinearGradient(0, 0, w, tableY);
        wall.addColorStop(0, raw ? '#2c3244' : '#3a3836');
        wall.addColorStop(0.5, raw ? '#363b4e' : '#534f4b');
        wall.addColorStop(1, raw ? '#252938' : '#3d3a37');
        g.fillStyle = wall; g.fillRect(0, 0, w, tableY);
        // subtle warm wall light pool following st.lx
        const wg = g.createRadialGradient(st.lx * w, st.ly * h, 20, st.lx * w, st.ly * h, w * 0.65);
        wg.addColorStop(0, raw ? 'rgba(255,250,240,0.22)' : 'rgba(232,224,214,0.20)');
        wg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = wg; g.fillRect(0, 0, w, tableY);

        // matte linen table
        const tb = g.createLinearGradient(0, tableY, 0, h);
        tb.addColorStop(0, raw ? '#5c554c' : '#7b746d');
        tb.addColorStop(0.45, raw ? '#3d3934' : '#5f5953');
        tb.addColorStop(1, '#262321');
        g.fillStyle = tb; g.fillRect(0, tableY, w, h - tableY);

        // vessels centered slightly right
        const cx = w * 0.59, lightDir = (st.lx - 0.55) * 2.2;
        // soft cast shadows on table first
        for (const v of vessels) {
          const vx = cx + v.dx * sc, vy = tableY + 20 * sc;
          g.save();
          g.fillStyle = 'rgba(20,18,16,0.32)';
          g.beginPath();
          g.ellipse(vx - lightDir * 36 * sc, vy + 6 * sc, v.bw * 0.72 * sc + Math.abs(lightDir) * 22 * sc, 12 * sc, 0, 0, TAU);
          g.fill();
          g.restore();
        }
        // draw each matte ceramic vessel
        for (const v of vessels) {
          const vx = cx + v.dx * sc, vy = tableY + 18 * sc;
          const bw = v.bw * sc, bh = v.h * sc, nw = v.nw * sc, nh = v.nh * sc;
          const col = raw ? v.raw : v.mor;
          const litShift = U.clamp(-lightDir * 0.45, -0.45, 0.45);
          const gr = g.createLinearGradient(vx - bw * 0.6, vy, vx + bw * 0.6, vy);
          const cHi = `rgb(${Math.min(255, col[0] + 24)},${Math.min(255, col[1] + 24)},${Math.min(255, col[2] + 22)})`;
          const cMid = `rgb(${col[0]},${col[1]},${col[2]})`;
          const cLo = `rgb(${Math.max(0, col[0] - 46)},${Math.max(0, col[1] - 46)},${Math.max(0, col[2] - 44)})`;
          gr.addColorStop(0, lightDir < 0 ? cHi : cLo);
          gr.addColorStop(U.clamp(0.5 + litShift, 0.18, 0.82), cMid);
          gr.addColorStop(1, lightDir < 0 ? cLo : cHi);

          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(vx - bw * 0.44, vy);
          g.bezierCurveTo(vx - bw * 0.55, vy - bh * 0.35, vx - bw * 0.52, vy - bh + nh, vx - nw * 0.5, vy - bh + nh);
          g.lineTo(vx - nw * 0.54, vy - bh);
          g.lineTo(vx + nw * 0.54, vy - bh);
          g.lineTo(vx + nw * 0.5, vy - bh + nh);
          g.bezierCurveTo(vx + bw * 0.52, vy - bh + nh, vx + bw * 0.55, vy - bh * 0.35, vx + bw * 0.44, vy);
          g.closePath();
          g.fill();
          // bottle lip opening
          g.fillStyle = cLo;
          g.beginPath(); g.ellipse(vx, vy - bh, nw * 0.54, 4.5 * sc, 0, 0, TAU); g.fill();
        }
        // subtle matte paint swatches along right margin
        vessels.slice(0, 5).forEach((v, i) => {
          const sx = w - 42, sy = 210 + i * 38;
          const c = raw ? v.raw : v.mor;
          g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
          g.beginPath(); g.arc(sx, sy, 10, 0, TAU); g.fill();
          g.fillStyle = 'rgba(240,236,230,0.65)'; g.font = '11px system-ui,-apple-system,"PingFang SC",sans-serif';
          g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(v.label, sx - 16, sy);
        });
        // canvas grain overlay
        g.fillStyle = g.createPattern(patCanvas, 'repeat'); g.fillRect(0, 0, w, h);
        rd.set(raw ? '去掉灰调<b>高纯度原色</b>' : '掺入高级灰<b>莫兰迪静物</b>');
      } else {
        // S102: Sunlit Cream minimalist architectural room
        const cool = st.sub === 1;
        const bg = g.createLinearGradient(0, 0, w, h);
        if (!cool) {
          bg.addColorStop(0, '#f7f0e2'); bg.addColorStop(0.55, '#ede0ca'); bg.addColorStop(1, '#d8c5a8');
        } else {
          bg.addColorStop(0, '#eef4fb'); bg.addColorStop(0.55, '#dde6f0'); bg.addColorStop(1, '#c2cfde');
        }
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // architectural curved plaster alcove (right-center)
        const ax = w * 0.62, ay = h * 0.54, aw = Math.min(w * 0.34, 340), ah = h * 0.68;
        const niche = g.createLinearGradient(ax - aw * 0.5, ay, ax + aw * 0.5, ay);
        if (!cool) { niche.addColorStop(0, '#cbb494'); niche.addColorStop(0.55, '#e7d8be'); niche.addColorStop(1, '#f4ebd9'); }
        else { niche.addColorStop(0, '#b0c0d4'); niche.addColorStop(0.55, '#d2dde9'); niche.addColorStop(1, '#e8f0f8'); }
        g.fillStyle = niche;
        g.beginPath();
        g.arc(ax, ay - ah * 0.22, aw * 0.5, Math.PI, 0);
        g.lineTo(ax + aw * 0.5, h); g.lineTo(ax - aw * 0.5, h); g.closePath(); g.fill();

        // warm travertine pedestal & creamy ceramic orb inside alcove
        const px = ax, py = h * 0.68;
        g.fillStyle = cool ? '#cfdbe8' : '#e4d3b8';
        g.fillRect(px - 62 * sc, py, 124 * sc, h - py);
        g.fillStyle = cool ? '#e2ecf5' : '#f5ece0';
        g.beginPath(); g.ellipse(px, py, 62 * sc, 14 * sc, 0, 0, TAU); g.fill();
        const og = g.createRadialGradient(px - 22 * sc + (st.lx - 0.5) * 35, py - 68 * sc, 6, px, py - 56 * sc, 56 * sc);
        if (!cool) { og.addColorStop(0, '#fffcf5'); og.addColorStop(0.55, '#efe2cc'); og.addColorStop(1, '#cbb596'); }
        else { og.addColorStop(0, '#ffffff'); og.addColorStop(0.55, '#dae5f2'); og.addColorStop(1, '#a9bacd'); }
        g.fillStyle = og; g.beginPath(); g.arc(px, py - 56 * sc, 52 * sc, 0, TAU); g.fill();

        // billowing cream linen curtain folds on right edge
        for (let i = 0; i < 6; i++) {
          const fx = w * (0.83 + i * 0.032) + Math.sin(t * 0.75 + i * 0.9) * 10;
          const fg = g.createLinearGradient(fx - 26, 0, fx + 26, 0);
          fg.addColorStop(0, cool ? 'rgba(180,198,220,0.32)' : 'rgba(210,188,156,0.34)');
          fg.addColorStop(0.5, cool ? 'rgba(242,248,255,0.65)' : 'rgba(255,250,240,0.72)');
          fg.addColorStop(1, cool ? 'rgba(180,198,220,0.2)' : 'rgba(210,188,156,0.2)');
          g.fillStyle = fg; g.fillRect(fx - 26, 0, 52, h);
        }

        // diagonal sunlit morning window beams following st.lx
        g.save();
        g.globalCompositeOperation = 'lighter';
        const bx = st.lx * w * 1.1;
        for (let i = 0; i < 3; i++) {
          const sx = bx + i * 115 * sc;
          const bg2 = g.createLinearGradient(sx, 0, sx + 220 * sc, h * 0.85);
          bg2.addColorStop(0, cool ? 'rgba(220,238,255,0.22)' : 'rgba(255,244,218,0.30)');
          bg2.addColorStop(1, 'rgba(255,244,218,0)');
          g.fillStyle = bg2;
          g.beginPath();
          g.moveTo(sx, 0); g.lineTo(sx + 78 * sc, 0);
          g.lineTo(sx + 320 * sc, h); g.lineTo(sx + 210 * sc, h);
          g.closePath(); g.fill();
        }
        g.restore();

        // subtle darker shadow edge at bottom-left so white info card stays effortlessly legible
        const cardGuard = g.createRadialGradient(180, h - 100, 40, 220, h - 100, 480);
        cardGuard.addColorStop(0, 'rgba(32,26,20,0.46)'); cardGuard.addColorStop(1, 'rgba(32,26,20,0)');
        g.fillStyle = cardGuard; g.fillRect(0, h - 360, 620, 360);

        g.fillStyle = g.createPattern(patCanvas, 'repeat'); g.fillRect(0, 0, w, h);
        rd.set(cool ? '冷白诊室光<b>清冷疏离</b>' : '暖白 · 燕麦 · 香草<b>奶油色系</b>');
      }
    });
    ctx.after(800, () => ctx.caption(isCream ? '暖白到浅米，像晒过太阳的软布与奶泡' : '混入一缕灰调，色彩褪去喧哗归于温柔', 2500));
  });

  /* ================================================================== */
  /* vl_gradient — smooth gradient (S044) / tonal zones (S045) / map(S049)*/
  /* ================================================================== */
  const GRAD_FRAG = `
uniform float u_mode; uniform float u_sub; uniform vec2 u_pt;
vec3 mapRamp(float v, float k){
  v = clamp(v, 0.0, 1.0);
  if (k < 0.5) {
    // thermal infrared
    vec3 c = mix(vec3(0.03, 0.02, 0.14), vec3(0.58, 0.06, 0.42), smoothstep(0.0, 0.35, v));
    c = mix(c, vec3(0.96, 0.38, 0.08), smoothstep(0.32, 0.72, v));
    return mix(c, vec3(1.0, 0.96, 0.72), smoothstep(0.68, 1.0, v));
  } else if (k < 1.5) {
    // cyber purple-cyan
    vec3 c = mix(vec3(0.04, 0.02, 0.16), vec3(0.45, 0.12, 0.68), smoothstep(0.0, 0.45, v));
    c = mix(c, vec3(0.08, 0.78, 0.88), smoothstep(0.42, 0.82, v));
    return mix(c, vec3(0.94, 1.0, 0.98), smoothstep(0.80, 1.0, v));
  } else if (k < 2.5) {
    // vintage sepia gold
    vec3 c = mix(vec3(0.06, 0.03, 0.02), vec3(0.42, 0.24, 0.14), smoothstep(0.0, 0.48, v));
    return mix(c, vec3(0.98, 0.88, 0.68), smoothstep(0.45, 1.0, v));
  } else if (k < 3.5) {
    // emerald aurora
    vec3 c = mix(vec3(0.02, 0.05, 0.12), vec3(0.06, 0.45, 0.42), smoothstep(0.0, 0.45, v));
    c = mix(c, vec3(0.38, 0.92, 0.62), smoothstep(0.42, 0.80, v));
    return mix(c, vec3(0.95, 1.0, 0.85), smoothstep(0.78, 1.0, v));
  }
  return vec3(v);
}
float reliefLum(vec2 uv, float asp, vec2 lp){
  vec2 p = vec2(uv.x * asp, uv.y);
  // smooth undulating alpine silk relief
  float h0 = fbm(p * 2.1 + vec2(u_time * 0.02, 0.0));
  float h1 = fbm(p * 2.1 + vec2(0.02 + u_time * 0.02, 0.0));
  float h2 = fbm(p * 2.1 + vec2(u_time * 0.02, 0.02));
  vec3 N = normalize(vec3((h0 - h1) * 14.0, (h0 - h2) * 14.0, 1.0));
  vec3 L = normalize(vec3((lp.x - 0.5) * 2.2, (lp.y - 0.5) * 2.2, 0.85));
  float diff = clamp(dot(N, L) * 0.65 + 0.38, 0.0, 1.0);
  // broad smooth lighting gradient across frame so full 0..1 dynamic range is richly represented
  float grad = smoothstep(-0.1, 1.15, uv.x * 0.55 + uv.y * 0.55);
  return clamp(diff * 0.72 + grad * 0.44 - 0.12, 0.0, 1.0);
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  vec3 col = vec3(0.0);

  if (u_mode < 0.5) {
    // S044: Silky 4-point fluid mesh gradient (u_sub=0 dawn, 1 aurora, 2 peach, 3 banding split)
    vec2 m = vec2(u_pt.x * asp, u_pt.y);
    float d1 = length(q - (vec2(0.28 * asp, 0.72) + vec2(sin(u_time * 0.35), cos(u_time * 0.28)) * 0.18));
    float d2 = length(q - (vec2(0.75 * asp, 0.32) + vec2(cos(u_time * 0.30), sin(u_time * 0.32)) * 0.20));
    float d3 = length(q - m);
    float w1 = exp(-d1 * 1.65), w2 = exp(-d2 * 1.55), w3 = exp(-d3 * 1.85), w4 = 0.35;
    float ws = w1 + w2 + w3 + w4;
    vec3 c1, c2, c3, c4;
    if (u_sub < 0.5 || u_sub > 2.5) {
      c1 = vec3(0.98, 0.58, 0.44); c2 = vec3(0.24, 0.22, 0.58); c3 = vec3(1.0, 0.84, 0.58); c4 = vec3(0.08, 0.10, 0.24);
    } else if (u_sub < 1.5) {
      c1 = vec3(0.10, 0.82, 0.68); c2 = vec3(0.18, 0.24, 0.72); c3 = vec3(0.68, 0.30, 0.88); c4 = vec3(0.03, 0.07, 0.18);
    } else {
      c1 = vec3(1.0, 0.76, 0.72); c2 = vec3(0.76, 0.68, 0.96); c3 = vec3(1.0, 0.90, 0.74); c4 = vec3(0.42, 0.36, 0.56);
    }
    col = (c1 * w1 + c2 * w2 + c3 * w3 + c4 * w4) / ws;
    if (u_sub > 2.5 && uv.x < 0.5) {
      // 8-level quantized banding on left half for clear A/B comparison
      col = floor(col * 9.0 + 0.5) / 9.0;
    } else {
      // micro dither to prevent 8-bit display banding
      col += (hash(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.008;
    }
    if (u_sub > 2.5) col = mix(col, vec3(1.0), smoothstep(0.0025, 0.0, abs(uv.x - 0.5)));
  } else if (u_mode < 1.5) {
    // S045: Tonal gradation — Ansel Adams 11-Zone velvety monochrome study
    float l = reliefLum(uv, asp, vec2(0.74, 0.76));
    if (u_sub > 0.5) l = floor(l * 4.0) / 3.5; // coarse compressed 4-step
    col = vec3(pow(max(l, 0.0001), 1.05));
    // highlight selected zone band gently when hovering right ladder
    float targetZ = clamp(u_pt.y, 0.0, 1.0);
    float inZone = smoothstep(0.065, 0.025, abs(l - targetZ));
    if (u_sub < 0.5) col = mix(col, mix(col, vec3(0.95, 0.82, 0.56), 0.38), inZone * 0.65);
    col += (hash(gl_FragCoord.xy) - 0.5) * 0.007;
  } else {
    // S049: Live Gradient Mapping
    float l = reliefLum(uv, asp, u_pt);
    col = mapRamp(l, u_sub);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_gradient', (ctx) => {
    const A = ctx.audio;
    const mode = { gradient: 0, tonal: 1, gradmap: 2 }[ctx.params.preset || 'gradient'];
    const st = { sub: 0, px: 0.64, py: 0.58, user: false };
    ctx.shader(GRAD_FRAG, { scale: 0.78, uniforms: { u_mode: mode, u_sub: () => st.sub, u_pt: () => [st.px, st.py] } });
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 4.0, 0.45);
    const pd = pad(A, mode === 1 ? [45, 52, 57, 64] : [50, 57, 64, 71], { type: 'sine', cut: 950, gain: 0.04, dest: W });

    const menus = [
      ['破晓丝绸', '极夜极光', '蜜桃薄雾', '色深断层对比'],
      ['细腻 11 级色阶', '4 级粗糙压扁'],
      ['热成像红外', '赛博紫青', '金褐复古', '翡翠极光', '原始灰阶'],
    ];
    bar(ctx, menus[mode], 0, (k) => { st.sub = k; if (A.ok) bell(A, 69 + k * 2, { gain: 0.04, dest: W }); });

    ctx.on('move', (p) => {
      if (p.moved) {
        st.user = true;
        st.px = U.lerp(st.px, p.nx, 0.12);
        st.py = U.lerp(st.py, 1 - p.ny, 0.12);
      }
    });

    const romans = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
    const rampStops = [
      ['#080524', '#940f6b', '#f56114', '#fff5b8'],
      ['#0a0529', '#731fad', '#14c7e0', '#f0fffa'],
      ['#0f0805', '#6b3d24', '#fae0ad'],
      ['#050d1f', '#0f736b', '#61eb9e', '#f2ffd9'],
      ['#000000', '#777777', '#ffffff'],
    ];

    ctx.onFrame((t) => {
      if (!st.user) {
        st.px = 0.62 + 0.16 * Math.sin(t * 0.35);
        st.py = 0.52 + 0.24 * Math.cos(t * 0.28);
      }
      const g = C.g, w = C.w, h = C.h;
      g.clearRect(0, 0, w, h);

      if (mode === 0) {
        if (st.sub === 3) {
          g.fillStyle = 'rgba(255,255,255,0.88)'; g.font = '12px system-ui,-apple-system,"PingFang SC",sans-serif';
          g.textAlign = 'right'; g.fillText('低色深断层 (Banding)', w * 0.5 - 14, 128);
          g.textAlign = 'left'; g.fillText('丝滑连续渐变', w * 0.5 + 14, 128);
          rd.set('低色深 vs 抖动<b>渐变平滑度</b>');
        } else {
          rd.set('连续色彩流动<b>丝滑渐变</b>');
        }
      } else if (mode === 1) {
        // draw Ansel Adams 11-zone luminance ladder on right
        const x0 = w - 58, y0 = 195, barH = Math.min(360, h - 290), stepH = barH / 11;
        const activeZ = Math.min(10, Math.max(0, Math.floor(st.py * 11)));
        for (let i = 0; i < 11; i++) {
          const val = Math.round((i / 10) * 255);
          const y = y0 + (10 - i) * stepH;
          g.fillStyle = `rgb(${val},${val},${val})`;
          g.fillRect(x0, y, 24, stepH - 2);
          if (i === activeZ && st.sub === 0) {
            g.strokeStyle = '#f5d28c'; g.lineWidth = 2; g.strokeRect(x0 - 1, y - 1, 26, stepH);
          }
          g.fillStyle = i === activeZ ? '#f5d28c' : 'rgba(255,255,255,0.62)';
          g.font = '11px system-ui,sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
          g.fillText(romans[i], x0 - 8, y + stepH * 0.5);
        }
        rd.set(st.sub ? '仅剩 4 级灰<b>层次丢失</b>' : `区域系统 Zone ${romans[activeZ]}<b>十一明暗色阶</b>`);
      } else {
        // vertical gradient ramp bar on right
        const x0 = w - 48, y0 = 200, barH = Math.min(320, h - 300);
        const stops = rampStops[st.sub];
        const gr = g.createLinearGradient(0, y0 + barH, 0, y0);
        stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
        g.fillStyle = gr; g.fillRect(x0, y0, 18, barH);
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1; g.strokeRect(x0, y0, 18, barH);
        g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = '11px system-ui,-apple-system,"PingFang SC",sans-serif';
        g.textAlign = 'right'; g.fillText('高光', x0 - 8, y0 + 8); g.fillText('暗部', x0 - 8, y0 + barH - 4);
        rd.set(`明暗映射色带<b>${menus[2][st.sub]}</b>`);
      }
      if (A.ok) pd.set(U.clamp(450 + st.py * 950, 220, 2800));
    });
    const caps = ['颜色像水银般无痕流淌', '从纯黑到亮白，十一层灰度撑起厚度', '把明暗重新染进同一条色带'];
    ctx.after(800, () => ctx.caption(caps[mode], 2500));
  });

  /* ================================================================== */
  /* vl_grade — split-screen cinematic grading & texture (S046-48,108-10)*/
  /* ================================================================== */
  const GRADE_FRAG = `
uniform float u_mode; uniform float u_sub; uniform float u_split; uniform float u_amt;
// Rich atmospheric coastal twilight lighthouse & harbor scene
vec3 rawCinemaScene(vec2 uv, float asp){
  float H = 0.36;
  vec2 q = vec2(uv.x * asp, uv.y);
  vec2 sunP = vec2(0.66 * asp, 0.56);
  // dusk sky with rich blue upper & warm amber-rose low clouds
  vec3 sky = mix(vec3(0.48, 0.34, 0.36), vec3(0.14, 0.25, 0.44), smoothstep(H, 0.96, uv.y));
  sky += vec3(0.95, 0.62, 0.34) * exp(-length(q - sunP) * 2.8) * 0.72;
  float cl = fbm(vec2(q.x * 2.2 + u_time * 0.012, q.y * 5.2));
  float cm = smoothstep(0.46, 0.78, cl) * smoothstep(H + 0.04, 0.62, uv.y);
  sky = mix(sky, mix(vec3(0.18, 0.20, 0.28), vec3(0.95, 0.68, 0.46), exp(-length(q - sunP) * 2.4)), cm * 0.65);

  vec3 c = sky;
  // distant rocky peninsula + mountain
  float mtn = H + 0.11 * fbm(vec2(q.x * 1.9 + 2.4, 0.6)) + 0.06 * exp(-pow(abs(uv.x - 0.68) * 4.5, 2.0));
  if (uv.y < mtn && uv.y >= H) {
    c = mix(vec3(0.08, 0.10, 0.14), vec3(0.18, 0.16, 0.18), smoothstep(H, mtn, uv.y));
  }
  // lighthouse tower at x=0.68 rising from peninsula
  float lx = uv.x - 0.68, ly = uv.y - (H + 0.085);
  float towerW = mix(0.022, 0.012, clamp(ly / 0.20, 0.0, 1.0));
  if (ly > 0.0 && ly < 0.20 && abs(lx) < towerW) {
    float stripe = step(0.5, fract(ly * 22.0));
    vec3 tw = mix(vec3(0.76, 0.74, 0.72), vec3(0.72, 0.22, 0.18), stripe);
    float side = smoothstep(-towerW, towerW, lx);
    c = tw * (0.28 + 0.72 * side);
  }
  // warm glowing lighthouse beacon & harbor lantern
  vec2 lamp = vec2(0.68 * asp, H + 0.29);
  float dL = length(q - lamp);
  c += vec3(1.0, 0.78, 0.40) * (exp(-dL * 24.0) * 1.8 + exp(-dL * 5.2) * 0.42);
  // sweeping light beam from lighthouse
  vec2 bDir = normalize(vec2(cos(u_time * 0.5) * 0.8 + 0.2, -0.14));
  vec2 relL = q - lamp;
  float proj = dot(relL, bDir);
  float perp = abs(relL.x * bDir.y - relL.y * bDir.x);
  if (proj > 0.0) c += vec3(1.0, 0.86, 0.56) * exp(-perp * 18.0 / (0.15 + proj)) * exp(-proj * 1.4) * 0.22;

  // foreground figure silhouette in warm lantern pool on jetty (right-center)
  vec2 figP = vec2(0.56 * asp, H + 0.03);
  float lantern = exp(-length(q - vec2(0.54 * asp, H + 0.05)) * 9.0);
  c += vec3(1.0, 0.58, 0.24) * lantern * 0.55;

  // reflective harbor water
  if (uv.y < H) {
    float d = H - uv.y;
    float rip = (noise(vec2(q.x * 32.0, uv.y * 210.0 - u_time * 0.7)) - 0.5) * 0.012;
    vec3 ref = mix(vec3(0.08, 0.14, 0.22), vec3(0.24, 0.22, 0.26), exp(-d * 6.0));
    float shim = smoothstep(0.55, 0.95, noise(vec2((uv.x + rip - 0.68) * 35.0, uv.y * 260.0 - u_time * 1.2)));
    ref += vec3(1.0, 0.70, 0.36) * exp(-abs(uv.x - 0.68) * 10.0) * (0.35 + 0.65 * shim) * 0.8;
    ref += vec3(1.0, 0.55, 0.22) * exp(-abs(uv.x - 0.54) * 14.0) * exp(-d * 6.0) * 0.4;
    c = ref * (0.75 + 0.25 * smoothstep(0.36, 0.0, d));
  }
  return clamp(c, 0.0, 2.0);
}
void main(){
  vec2 uv = v_uv;
  float asp = u_res.x / u_res.y;
  bool graded = uv.x >= u_split;

  // Lo-fi subtle chromatic aberration & 12fps jitter when graded
  vec2 suv = uv;
  if (graded && u_mode > 3.5 && u_mode < 4.5 && u_sub < 0.5) {
    float t12 = floor(u_time * 12.0);
    suv.y += (hash1(t12 * 13.7) - 0.5) * 0.0025;
    float track = exp(-pow(abs(fract(uv.y - u_time * 0.14) - 0.5), 2.0) * 900.0);
    suv.x += track * 0.006 * sin(u_time * 24.0);
  }
  if (graded && u_mode > 2.5 && u_mode < 3.5) {
    // vintage subtle 12fps film gate weave
    float tf = floor(u_time * 12.0);
    suv += (hash2(vec2(tf, 3.1)) - 0.5) * 0.0018;
  }

  vec3 col = rawCinemaScene(suv, asp);

  if (graded) {
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    if (u_mode < 0.5) {
      // S046: Black-and-white tonality with color filters (0=red dramatic sky, 1=neutral, 2=green soft)
      float bw = u_sub < 0.5 ? dot(col, vec3(0.68, 0.24, 0.08))
               : u_sub < 1.5 ? lum
               : dot(col, vec3(0.18, 0.68, 0.14));
      bw = smoothstep(0.03, 0.96, pow(max(bw, 0.0001), 0.95));
      col = vec3(bw) * vec3(1.0, 0.99, 0.97);
    } else if (u_mode < 1.5) {
      // S047: Film grain (0=organic silver halide, 1=digital RGB chroma noise, 2=smooth plastic)
      float tf = floor(u_time * 18.0);
      if (u_sub < 0.5) {
        // organic clumped midtone-weighted monochrome silver halide grain
        float g1 = hash(floor(gl_FragCoord.xy * 0.85) + tf * 17.3) - 0.5;
        float g2 = hash(floor(gl_FragCoord.xy * 0.45) + tf * 31.1) - 0.5;
        float clump = g1 * 0.65 + g2 * 0.45;
        float weight = 0.35 + 1.45 * clamp(4.0 * lum * (1.0 - lum), 0.0, 1.0);
        col += vec3(clump * 0.16 * weight) * vec3(1.04, 1.0, 0.95);
      } else if (u_sub < 1.5) {
        // ugly digital chroma blotchy noise (strong magenta/green speckles in darks)
        vec2 cell = floor(gl_FragCoord.xy * 0.5);
        vec3 cn = vec3(hash(cell + tf * 11.1), hash(cell + tf * 23.7 + 5.0), hash(cell + tf * 37.3 + 9.0)) - 0.5;
        float darkW = 1.2 - clamp(lum * 1.4, 0.0, 0.9);
        col += cn * vec3(0.32, 0.16, 0.34) * darkW;
      }
    } else if (u_mode < 2.5) {
      // S048: Vignette (0=natural dark vignette, 1=off, 2=bright nostalgic light vignette)
      float d = length((uv - vec2(0.58, 0.50)) * vec2(asp * 0.72, 1.05));
      float v = smoothstep(0.24, 1.02, d) * u_amt;
      if (u_sub < 0.5) col *= mix(1.0, 0.10, v);
      else if (u_sub > 1.5) col = mix(col, vec3(0.95, 0.93, 0.90), v * 0.78);
    } else if (u_mode < 3.5) {
      // S108: Vintage film stocks (0=Kodak warm gold, 1=Fuji cool cyan, 2=Faded Polaroid)
      float tf = floor(u_time * 16.0);
      float gr = (hash(floor(gl_FragCoord.xy * 0.8) + tf * 19.3) - 0.5) * 0.10;
      if (u_sub < 0.5) {
        col = col * vec3(1.08, 0.98, 0.84) + vec3(0.055, 0.042, 0.032); // lifted faded warm blacks
        col = mix(col, vec3(1.0, 0.82, 0.52), smoothstep(0.65, 1.15, lum) * 0.28);
      } else if (u_sub < 1.5) {
        col = col * vec3(0.90, 1.02, 1.06) + vec3(0.025, 0.052, 0.058); // cool cyan-emerald shadows
        col += vec3(0.45, 0.12, 0.04) * smoothstep(0.75, 1.2, lum) * 0.35; // faint halation
      } else {
        col = mix(vec3(lum), col, 0.65) * vec3(1.04, 1.02, 0.90) + vec3(0.09, 0.08, 0.065); // milky faded Polaroid
      }
      col += gr;
      float vg = smoothstep(1.22, 0.34, length((uv - 0.5) * vec2(asp * 0.78, 1.0)));
      col *= mix(0.62, 1.0, vg);
    } else if (u_mode < 4.5) {
      // S109: Lo-fi visual aesthetic (chromatic aberration + soft scanlines + cozy bloom + warm grain)
      if (u_sub < 0.5) {
        float rC = rawCinemaScene(suv + vec2(0.0045, 0.0), asp).r;
        float bC = rawCinemaScene(suv - vec2(0.0045, 0.0015), asp).b;
        col = vec3(rC, col.g, bC);
        float scan = 0.90 + 0.10 * sin(gl_FragCoord.y * 2.6);
        float tf = floor(u_time * 14.0);
        float gr = (hash(floor(gl_FragCoord.xy * 0.65) + tf * 23.1) - 0.5) * 0.12;
        col = mix(vec3(dot(col, vec3(0.3, 0.6, 0.1))), col, 0.78);
        col = col * vec3(1.05, 0.95, 0.92) * scan + vec3(0.045, 0.032, 0.048) + gr;
        // soft cozy CRT vignette
        float vg = smoothstep(1.18, 0.36, length((uv - 0.5) * vec2(asp * 0.8, 1.0)));
        col *= mix(0.55, 1.0, vg);
      }
    } else {
      // S110: Teal-and-Orange blockbuster cinematic grading
      vec3 teal = vec3(0.04, 0.36, 0.44);
      vec3 orange = vec3(1.0, 0.54, 0.18);
      float warmth = clamp((col.r - col.b) * 1.45 + smoothstep(0.45, 1.0, lum) * 0.5, 0.0, 1.0);
      vec3 gradedTO = mix(teal * (0.28 + lum * 1.55), orange * (0.35 + lum * 1.25), smoothstep(0.18, 0.78, warmth));
      // punchy filmic S-curve contrast
      gradedTO = smoothstep(vec3(0.02), vec3(0.98), gradedTO);
      col = mix(col * 0.35 + gradedTO * 0.85, gradedTO, 0.75);
    }
  } else {
    // raw flat ungraded footage on left of split line
    if (u_mode > 4.5) col = mix(vec3(dot(col, vec3(0.3, 0.6, 0.1))), col, 0.55) * 0.85 + 0.05;
  }

  col = col / (1.0 + col * 0.25);
  gl_FragColor = vec4(col, 1.0);
}`;

  scene('vl_grade', (ctx) => {
    const A = ctx.audio;
    const mode = { bw: 0, grain: 1, vignette: 2, vintage: 3, lofi: 4, tealorange: 5 }[ctx.params.preset || 'bw'];
    const useSplit = mode !== 2;
    const st = { sub: 0, split: useSplit ? 0.36 : 0.0, amt: 0.92, fullGraded: false };
    ctx.shader(GRADE_FRAG, {
      scale: 0.75,
      uniforms: { u_mode: mode, u_sub: () => st.sub, u_split: () => (st.fullGraded ? 0.0 : st.split), u_amt: () => st.amt },
    });
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 3.8, 0.45);
    const pd = pad(A, mode === 4 ? [53, 57, 60, 64, 67] : mode === 5 ? [45, 52, 57, 64] : [48, 55, 62, 67], { type: mode === 4 ? 'triangle' : 'sine', cut: mode === 4 ? 540 : 880, gain: 0.038, dest: W });
    if (mode === 1 || mode === 3 || mode === 4) {
      // gentle warm vinyl/film crackle bed
      ctx.every(280, () => { if (A.ok && Math.random() < (mode === 4 ? 0.55 : 0.32)) A.click({ freq: U.rand(2600, 6500), q: 2.5, dur: 0.008, gain: U.rand(0.012, 0.032), pan: U.rand(-0.7, 0.7) }); });
    }

    const menus = [
      ['红滤镜(深空)', '标准黑白', '绿滤镜(柔和)', '全屏黑白'],
      ['有机胶片颗粒', '数码彩噪对比', '无颗粒平滑'],
      ['自然暗角', '关闭暗角', '柔白亮角'],
      ['暖金负片', '冷青电影', '褪色宝丽来'],
      ['Lo-Fi 氛围', '锐利高清'],
      ['分屏对比', '全屏青橙', '全屏原片'],
    ];
    bar(ctx, menus[mode], 0, (k) => {
      if (mode === 0 && k === 3) { st.fullGraded = !st.fullGraded; return; }
      if (mode === 5) { st.fullGraded = k === 1; st.split = k === 2 ? 1.0 : k === 0 ? 0.36 : 0.0; }
      else { st.sub = k; if (mode === 2) st.amt = k === 1 ? 0 : 0.92; }
      if (A.ok) bell(A, 69 + k * 2, { gain: 0.04, dest: W });
    });

    ctx.on('down', (p) => {
      if (mode === 2) st.amt = U.clamp(1.1 - p.ny, 0.0, 1.2);
      else { st.fullGraded = false; st.split = U.clamp(p.nx, 0.04, 0.96); }
    });
    ctx.on('move', (p) => {
      if (!p.down) return;
      if (mode === 2) st.amt = U.clamp(1.1 - p.ny, 0.0, 1.2);
      else { st.fullGraded = false; st.split = U.clamp(p.nx, 0.04, 0.96); }
    });

    const rightLabels = ['黑白影调', ['胶片颗粒', '数码彩噪', '无颗粒'], '暗角', ['暖金负片', '冷青电影', '褪色宝丽来'], ['Lo-Fi 视觉', '高清原图'], '青橙电影调色'];
    ctx.onFrame(() => {
      const g = C.g, w = C.w, h = C.h;
      g.clearRect(0, 0, w, h);
      const sp = st.fullGraded ? 0 : st.split;
      if (useSplit && sp > 0.02 && sp < 0.98) {
        const sx = sp * w;
        g.strokeStyle = 'rgba(255,255,255,0.82)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, h); g.stroke();
        g.fillStyle = 'rgba(10,12,18,0.72)'; g.strokeStyle = '#fff';
        g.beginPath(); g.arc(sx, h * 0.5, 14, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.font = '12px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('⇄', sx, h * 0.5);
        g.font = '12px system-ui,-apple-system,"PingFang SC",sans-serif';
        g.fillStyle = 'rgba(255,255,255,0.82)';
        g.textAlign = 'right'; g.fillText('原始彩色', sx - 14, 128);
        const rLab = Array.isArray(rightLabels[mode]) ? rightLabels[mode][st.sub] : rightLabels[mode];
        g.textAlign = 'left'; g.fillText(rLab, sx + 14, 128);
      }
      if (mode === 0) rd.set(`移除色相干扰<b>${['红滤镜高反差', '经典全色黑白', '绿滤镜柔和'][st.sub]}</b>`);
      else if (mode === 1) rd.set(['银盐微粒触感<b>有机胶片颗粒</b>', '暗部杂乱斑点<b>数码彩噪</b>', '平滑无质感<b>无颗粒</b>'][st.sub]);
      else if (mode === 2) rd.set(st.sub === 1 ? '周边等亮<b>无暗角</b>' : st.sub === 2 ? '周边渐亮<b>柔白亮角</b>' : `强度 ${Math.round(st.amt * 100)}%<b>目光收拢中心</b>`);
      else if (mode === 3) rd.set(`褪色黑位 · 微粒 · 晕染<b>${menus[3][st.sub]}</b>`);
      else if (mode === 4) rd.set(st.sub ? '无失真锐利<b>高清原片</b>' : '色散 · 扫描线 · 温度<b>低保真 Lo-Fi</b>');
      else rd.set('冷青暗部 · 暖橙高光<b>电影级青橙调色</b>');
    });
    const caps = ['去掉颜色，光影和形状立刻走到台前', '细微的银盐颗粒，给画面加上触感与体温', '四角轻暗下来，目光自然落回中心', '褪色的黑与微暖的高光，唤起旧照片的记忆', '容许一点失真与颗粒，反而更亲近放松', '青冷的夜与橙暖的灯，一秒拉出电影纵深'];
    ctx.after(800, () => ctx.caption(caps[mode], 2600));
  });

  /* ================================================================== */
  /* vl_comp_space — negative space / symmetry / balance / pattern / rad */
  /* ================================================================== */
  scene('vl_comp_space', (ctx) => {
    const A = ctx.audio;
    const preset = ctx.params.preset || 'negative';
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 4.2, 0.48);
    const tick = throttle(70);

    if (preset === 'negative') {
      // S050: Negative space / Breathing room
      const st = { clutter: 0, target: 0 };
      const pd = pad(A, [48, 55, 62, 67], { type: 'sine', cut: 720, gain: 0.04, dest: W });
      const busy = bed(A, 'pink', 0.0001, 1400, 'bandpass', 1.2);
      bar(ctx, ['大面积留白 (呼吸感)', '塞满元素 (拥挤杂乱)'], 0, (k) => {
        st.target = k;
        if (A.ok) bell(A, k ? 62 : 76, { gain: 0.05, dest: W });
      });
      const rnd = U.seeded(50);
      const junk = Array.from({ length: 28 }, () => ({ x: 0.14 + rnd() * 0.78, y: 0.14 + rnd() * 0.70, sz: 16 + rnd() * 34, type: Math.floor(rnd() * 3), ph: rnd() * TAU }));

      ctx.onFrame((t, dt) => {
        st.clutter = U.lerp(st.clutter, st.target, Math.min(1, dt * 4));
        if (A.ok) {
          busy.gain.gain.setTargetAtTime(st.clutter * 0.045, A.now(), 0.2);
          pd.set(U.lerp(760, 320, st.clutter));
        }
        const g = C.g, w = C.w, h = C.h;
        // tranquil textured misty rice-paper / twilight lake expanse
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#131822'); bg.addColorStop(0.55, '#1d2430'); bg.addColorStop(1, '#141922');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        // whisper-subtle horizon mist
        const mist = g.createRadialGradient(w * 0.62, h * 0.45, 20, w * 0.62, h * 0.45, Math.max(w, h) * 0.65);
        mist.addColorStop(0, 'rgba(218,228,242,0.11)'); mist.addColorStop(1, 'rgba(20,25,34,0)');
        g.fillStyle = mist; g.fillRect(0, 0, w, h);

        // solitary tiny vermilion-sailed wooden skiff at right-center
        const bx = w * 0.64 + Math.sin(t * 0.35) * 14, by = h * 0.56 + Math.cos(t * 0.6) * 2;
        // delicate expanding water ripple rings beneath boat
        for (let i = 0; i < 3; i++) {
          const ph = (t * 0.25 + i / 3) % 1;
          g.strokeStyle = `rgba(215,228,245,${(1 - ph) * 0.26})`; g.lineWidth = 1;
          g.beginPath(); g.ellipse(bx, by + 6, 18 + ph * 68, 3 + ph * 11, 0, 0, TAU); g.stroke();
        }
        // boat hull & vivid vermilion sail
        g.fillStyle = '#090b10';
        g.beginPath(); g.moveTo(bx - 18, by + 2); g.quadraticCurveTo(bx, by + 10, bx + 18, by + 2); g.lineTo(bx + 12, by + 7); g.lineTo(bx - 12, by + 7); g.closePath(); g.fill();
        g.fillStyle = '#e0533c';
        g.beginPath(); g.moveTo(bx - 2, by + 2); g.lineTo(bx - 2, by - 26); g.quadraticCurveTo(bx + 12, by - 12, bx + 11, by + 1); g.closePath(); g.fill();

        // distracting clutter elements fading in when clutter > 0
        if (st.clutter > 0.01) {
          g.save(); g.globalAlpha = st.clutter * 0.85;
          for (const j of junk) {
            const jx = j.x * w + Math.sin(t * 1.4 + j.ph) * 8, jy = j.y * h + Math.cos(t * 1.2 + j.ph) * 6;
            g.strokeStyle = 'rgba(205,212,226,0.55)'; g.fillStyle = 'rgba(65,74,92,0.58)'; g.lineWidth = 1.5;
            if (j.type === 0) { g.fillRect(jx - j.sz * 0.5, jy - j.sz * 0.3, j.sz, j.sz * 0.6); g.strokeRect(jx - j.sz * 0.5, jy - j.sz * 0.3, j.sz, j.sz * 0.6); }
            else if (j.type === 1) { g.beginPath(); g.arc(jx, jy, j.sz * 0.42, 0, TAU); g.fill(); g.stroke(); }
            else { g.beginPath(); g.moveTo(jx, jy - j.sz * 0.5); g.lineTo(jx + j.sz * 0.5, jy + j.sz * 0.4); g.lineTo(jx - j.sz * 0.5, jy + j.sz * 0.4); g.closePath(); g.fill(); g.stroke(); }
          }
          g.restore();
        }
        const freePct = Math.round(U.lerp(94, 24, st.clutter));
        rd.set(`留白占比 ${freePct}%<b>${st.clutter < 0.4 ? '轻松呼吸空间' : '元素拥挤杂乱'}</b>`);
      });
      ctx.after(800, () => ctx.caption('留出九成空阔，孤舟才显得从容', 2500));
    } else if (preset === 'symmetry') {
      // S051: Symmetrical composition (serene sanctuary vs eerie Kubrick corridor)
      const st = { off: 0, target: 0, eerie: 0, locked: true };
      const hm = harmony(A, 50, W, 0.048);
      bar(ctx, ['庄严宁静对称', '压迫诡异对称', '归位正中'], 0, (k) => {
        if (k === 2) { st.target = 0; return; }
        st.eerie = k;
        if (A.ok) bell(A, k ? 54 : 74, { gain: 0.05, dest: W });
      });
      ctx.on('down', (p) => { st.target = U.clamp((p.nx - 0.5) * 0.5, -0.24, 0.24); });
      ctx.on('move', (p) => { if (p.down) st.target = U.clamp((p.nx - 0.5) * 0.5, -0.24, 0.24); });
      ctx.on('up', () => { if (Math.abs(st.target) < 0.03) st.target = 0; });

      ctx.onFrame((t, dt) => {
        st.off = U.lerp(st.off, st.target, Math.min(1, dt * 8));
        const align = Math.exp(-Math.pow(st.off * 18, 2));
        if (align > 0.96 && !st.locked) { st.locked = true; if (A.ok) bell(A, st.eerie ? 54 : 74, { gain: 0.045, dest: W }); }
        if (align < 0.85) st.locked = false;
        if (A.ok) hm.set(st.eerie ? align * 0.25 : align);

        const g = C.g, w = C.w, h = C.h;
        const cx = w * (0.5 + st.off), hor = h * 0.62;
        const bg = g.createLinearGradient(0, 0, 0, h);
        if (!st.eerie) { bg.addColorStop(0, '#0a0f1f'); bg.addColorStop(0.62, '#1d2d44'); bg.addColorStop(1, '#090e1c'); }
        else { bg.addColorStop(0, '#040d0a'); bg.addColorStop(0.62, '#0c231c'); bg.addColorStop(1, '#030806'); }
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // concentric symmetrical temple / corridor arches
        const flicker = st.eerie ? (0.85 + 0.15 * Math.sin(t * 23) * Math.sin(t * 7)) : 1;
        for (let i = 0; i < 8; i++) {
          const u = i / 7;
          const rad = U.lerp(Math.min(w, h) * 0.44, 34, Math.pow(u, 0.78));
          const colA = st.eerie ? `rgba(120,240,185,${(0.10 + u * 0.25) * flicker})` : `rgba(255,222,168,${0.12 + u * 0.28})`;
          g.strokeStyle = colA; g.lineWidth = U.lerp(4, 1.2, u);
          g.beginPath();
          g.moveTo(cx - rad, hor); g.lineTo(cx - rad, hor - rad * 0.65);
          g.arc(cx, hor - rad * 0.65, rad, Math.PI, 0, false);
          g.lineTo(cx + rad, hor); g.stroke();
          // mirrored reflection below water line
          g.strokeStyle = st.eerie ? `rgba(90,190,145,${0.08 + u * 0.14})` : `rgba(255,205,148,${0.08 + u * 0.14})`;
          g.beginPath();
          g.moveTo(cx - rad, hor); g.lineTo(cx - rad, hor + rad * 0.55);
          g.arc(cx, hor + rad * 0.55, rad, Math.PI, 0, true);
          g.lineTo(cx + rad, hor); g.stroke();
        }
        // glowing oculus at focal center
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite(st.eerie ? 'rgba(255,60,70,0.65)' : 'rgba(255,220,155,0.68)', 128), cx - 72, hor - 95, 144, 144);
        g.restore();

        // crisp central symmetry axis hairline
        g.save();
        g.strokeStyle = align > 0.94 ? 'rgba(255,236,185,0.55)' : 'rgba(255,255,255,0.16)';
        g.setLineDash([4, 6]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(w * 0.5, 62); g.lineTo(w * 0.5, h - 24); g.stroke();
        g.restore();
        const deg = (st.off * 40).toFixed(1);
        rd.set(align > 0.95 ? (st.eerie ? '绝对对称<b>冰冷压迫感</b>' : '完美中轴 0.0°<b>庄严仪式感</b>') : `偏移 ${deg}°<b>拖动回正中心</b>`);
      });
      ctx.after(800, () => ctx.caption('左右上下镜像呼应，秩序自带仪式感', 2500));
    } else if (preset === 'balance') {
      // S052: Visual balance (asymmetrical visual weight fulcrum)
      const st = { rx: 0.78, ry: 0.44, showGuide: 1, snapped: false };
      const hm = harmony(A, 48, W, 0.048);
      // large muted stone fixed at x=0.39 (arm = -0.17 from fulcrum 0.56, visual weight = 1.0)
      // small vivid red sun has weight = 0.72 -> exact balance at arm = +0.236 -> x = 0.796!
      const fulcX = 0.56, leftX = 0.39, leftW = 1.0, rightW = 0.72;
      const idealX = fulcX + (leftW * (fulcX - leftX)) / rightW;

      bar(ctx, ['显示均衡支点', '隐藏辅助线', '自动平衡'], 0, (k) => {
        if (k === 2) { st.rx = idealX; if (A.ok) bell(A, 76, { gain: 0.055, dest: W }); return; }
        st.showGuide = k === 0 ? 1 : 0;
      });
      ctx.on('down', (p) => { st.rx = U.clamp(p.nx, 0.58, 0.92); st.ry = U.clamp(p.ny, 0.24, 0.62); });
      ctx.on('move', (p) => { if (p.down) { st.rx = U.clamp(p.nx, 0.58, 0.92); st.ry = U.clamp(p.ny, 0.24, 0.62); } });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const torque = rightW * (st.rx - fulcX) - leftW * (fulcX - leftX); // 0 at balance
        const bal = Math.exp(-Math.pow(torque * 12, 2));
        if (bal > 0.95 && !st.snapped) { st.snapped = true; if (A.ok) bell(A, 76, { gain: 0.055, rel: 2.0, dest: W }); }
        if (bal < 0.8) st.snapped = false;
        if (A.ok) hm.set(bal);

        // serene minimal gallery paper backdrop
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#14151a'); bg.addColorStop(0.68, '#1e1f26'); bg.addColorStop(1, '#111217');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        const sc = Math.min(w, h) / 760;
        const baseY = h * 0.66;

        // visual balance beam indicator
        if (st.showGuide) {
          const fx = fulcX * w, fy = baseY + 46 * sc;
          const tilt = U.clamp(torque * 1.4, -0.26, 0.26);
          g.save();
          g.translate(fx, fy); g.rotate(tilt);
          g.strokeStyle = bal > 0.94 ? 'rgba(255,222,150,0.88)' : 'rgba(255,255,255,0.34)';
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(-210 * sc, 0); g.lineTo(240 * sc, 0); g.stroke();
          g.restore();
          // fulcrum triangle
          g.fillStyle = bal > 0.94 ? '#f5d28c' : 'rgba(255,255,255,0.42)';
          g.beginPath(); g.moveTo(fx, fy + 2); g.lineTo(fx - 8, fy + 16); g.lineTo(fx + 8, fy + 16); g.closePath(); g.fill();
        }

        // Left: large heavy muted charcoal-stone monolith (low saturation, big mass, closer to center)
        const lx = leftX * w, ly = baseY;
        const sg = g.createRadialGradient(lx - 26 * sc, ly - 95 * sc, 10, lx, ly - 65 * sc, 125 * sc);
        sg.addColorStop(0, '#5a5f6b'); sg.addColorStop(0.6, '#363a44'); sg.addColorStop(1, '#1e2027');
        g.fillStyle = sg;
        g.beginPath();
        g.moveTo(lx - 86 * sc, ly);
        g.bezierCurveTo(lx - 96 * sc, ly - 108 * sc, lx - 48 * sc, ly - 168 * sc, lx + 12 * sc, ly - 154 * sc);
        g.bezierCurveTo(lx + 78 * sc, ly - 140 * sc, lx + 92 * sc, ly - 70 * sc, lx + 76 * sc, ly);
        g.closePath(); g.fill();

        // Right: small intense vermilion-gold orb (draggable!)
        const rx = st.rx * w, ry = st.ry * h + Math.sin(t * 1.2) * 3;
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(255,98,64,0.45)', 128), rx - 88 * sc, ry - 88 * sc, 176 * sc, 176 * sc);
        g.restore();
        const og = g.createRadialGradient(rx - 10 * sc, ry - 12 * sc, 4, rx, ry, 34 * sc);
        og.addColorStop(0, '#ffd485'); og.addColorStop(0.45, '#f05438'); og.addColorStop(1, '#a8231a');
        g.fillStyle = og; g.beginPath(); g.arc(rx, ry, 32 * sc, 0, TAU); g.fill();
        // subtle drag halo ring
        g.strokeStyle = 'rgba(255,230,190,0.45)'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(rx, ry, 42 * sc, 0, TAU); g.stroke();

        const msg = bal > 0.94 ? '大暗石 × 小亮球<b>不对称视觉均衡</b>' : torque > 0 ? '右侧偏重<b>向左轻拖红球</b>' : '左侧偏重<b>向右轻拖红球</b>';
        rd.set(msg);
      });
      ctx.after(800, () => ctx.caption('均衡不必对称，一点亮色可抵千斤暗石', 2600));
    } else if (preset === 'pattern') {
      // S053: Pattern / Repetition + click-to-break surprise
      const cols = 9, rows = 5;
      const st = { broken: { c: 6, r: 2 }, allowBreak: 1, rip: { x: 0.5, y: 0.5, t: 9 } };
      pad(A, [50, 57, 62, 69], { type: 'sine', cut: 680, gain: 0.032, dest: W });
      bar(ctx, ['打破一格 (惊喜)', '纯粹秩序重复'], 0, (k) => {
        st.allowBreak = k === 0 ? 1 : 0;
        if (A.ok) bell(A, k ? 72 : 79, { gain: 0.045, dest: W });
      });
      const hitCell = (p) => {
        const mx = 0.08, my = 0.14, gw = 0.84, gh = 0.72;
        const c = Math.floor(((p.nx - mx) / gw) * cols);
        const r = Math.floor(((p.ny - my) / gh) * rows);
        return (c >= 0 && c < cols && r >= 0 && r < rows) ? { c, r } : null;
      };
      ctx.on('down', (p) => {
        const cell = hitCell(p);
        if (cell) {
          st.allowBreak = 1;
          st.broken = cell;
          st.rip = { x: p.nx, y: p.ny, t: 0 };
          if (A.ok) bell(A, 79, { gain: 0.065, rel: 1.8, pan: p.nx * 2 - 1, dest: W });
        }
      });
      ctx.on('move', (p) => {
        if (p.moved && Math.hypot(p.vx, p.vy) > 12 && tick() && A.ok) {
          A.tone(A.mtof(U.pick([62, 64, 67, 69, 71, 74])), { type: 'triangle', dur: 0.04, release: 0.25, gain: 0.035, pan: p.nx * 2 - 1, dest: W });
        }
      });

      ctx.onFrame((t, dt) => {
        st.rip.t += dt;
        const g = C.g, w = C.w, h = C.h;
        g.fillStyle = '#0c0f15'; g.fillRect(0, 0, w, h);
        const mx = w * 0.08, my = h * 0.15, gw = w * 0.84, gh = h * 0.70;
        const cw = gw / cols, ch = gh / rows;

        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const cx = mx + (c + 0.5) * cw, cy = my + (r + 0.5) * ch;
          const isB = st.allowBreak && st.broken.c === c && st.broken.r === r;
          const md = Math.hypot(ctx.pointer.x - cx, ctx.pointer.y - cy);
          const wave = Math.sin(t * 2.2 - (c * 0.45 + r * 0.55)) * 0.5 + 0.5;
          const prox = Math.exp(-md / 150);
          const rw = cw * 0.68, rh = ch * 0.74;

          g.save();
          g.translate(cx, cy);
          if (isB) {
            g.rotate(0.14 * Math.sin(t * 1.5) + 0.12);
            g.scale(1.12, 1.12);
          } else {
            const sc = 0.94 + wave * 0.06 + prox * 0.08;
            g.scale(sc, sc);
          }
          // architectural arched niche
          g.beginPath();
          g.moveTo(-rw * 0.5, rh * 0.5); g.lineTo(-rw * 0.5, -rh * 0.1);
          g.arc(0, -rh * 0.1, rw * 0.5, Math.PI, 0, false);
          g.lineTo(rw * 0.5, rh * 0.5); g.closePath();
          if (isB) {
            g.fillStyle = '#e85d3f';
            g.shadowColor = 'rgba(255,115,65,0.65)'; g.shadowBlur = 24;
            g.fill();
            g.fillStyle = '#fff0c8';
            g.beginPath(); g.arc(0, -rh * 0.06, rw * 0.22, 0, TAU); g.fill();
          } else {
            const lit = 18 + wave * 8 + prox * 16;
            g.fillStyle = `hsl(214,22%,${lit}%)`;
            g.fill();
            g.strokeStyle = `rgba(210,224,245,${0.14 + prox * 0.35})`; g.lineWidth = 1.2; g.stroke();
            // tiny warm lantern dot inside
            g.fillStyle = `rgba(255,220,165,${0.25 + wave * 0.25 + prox * 0.4})`;
            g.beginPath(); g.arc(0, rh * 0.14, 3.2, 0, TAU); g.fill();
          }
          g.restore();
        }
        rd.set(st.allowBreak ? '秩序重复 + 单点打破<b>发现感惊喜</b>' : '9×5 韵律阵列<b>秩序重复图案</b>');
      });
      ctx.after(800, () => ctx.caption('整齐的韵律让人安心，打破一格便生出惊喜', 2600));
    } else {
      // S054: Radial composition — soaring architectural dome oculus
      const st = { cx: 0.56, cy: 0.48, outward: 1, user: false };
      const pd = pad(A, [48, 55, 60, 67], { type: 'triangle', cut: 900, gain: 0.04, dest: W });
      bar(ctx, ['向外绽放', '向心汇聚'], 0, (k) => { st.outward = k === 0 ? 1 : 0; if (A.ok) bell(A, k ? 67 : 79, { gain: 0.045, dest: W }); });
      ctx.on('down', (p) => { st.user = true; st.cx = U.clamp(p.nx, 0.24, 0.82); st.cy = U.clamp(p.ny, 0.22, 0.76); });
      ctx.on('move', (p) => { if (p.down) { st.user = true; st.cx = U.clamp(p.nx, 0.24, 0.82); st.cy = U.clamp(p.ny, 0.22, 0.76); } });

      ctx.onFrame((t) => {
        if (!st.user) { st.cx = 0.56 + 0.06 * Math.sin(t * 0.35); st.cy = 0.48 + 0.05 * Math.cos(t * 0.28); }
        const g = C.g, w = C.w, h = C.h;
        const cx = st.cx * w, cy = st.cy * h, maxR = Math.hypot(w, h) * 0.85;
        const bg = g.createRadialGradient(cx, cy, 12, cx, cy, maxR);
        bg.addColorStop(0, '#2a221b'); bg.addColorStop(0.25, '#16141a'); bg.addColorStop(1, '#06070c');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // concentric dome rings
        for (let r = 1; r <= 7; r++) {
          const rad = Math.pow(r / 7, 1.55) * maxR;
          g.strokeStyle = `rgba(255,224,175,${0.26 - r * 0.025})`; g.lineWidth = 1.2;
          g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.stroke();
        }
        // 24 golden vaulted ribs + flowing light beads
        const spokes = 24;
        g.save();
        for (let i = 0; i < spokes; i++) {
          const a = (i / spokes) * TAU + t * 0.025;
          g.strokeStyle = i % 2 === 0 ? 'rgba(255,220,165,0.38)' : 'rgba(180,200,235,0.16)';
          g.lineWidth = i % 2 === 0 ? 1.8 : 1;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26);
          g.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
          g.stroke();
          // directional luminous pulse traveling along each spoke
          const phase = st.outward ? ((t * 0.32 + (i % 3) * 0.33) % 1) : (1 - ((t * 0.32 + (i % 3) * 0.33) % 1));
          const pr = 28 + Math.pow(phase, 1.45) * maxR * 0.78;
          const px = cx + Math.cos(a) * pr, py = cy + Math.sin(a) * pr;
          const al = Math.sin(phase * Math.PI) * 0.85;
          g.fillStyle = `rgba(255,232,180,${al})`;
          g.beginPath(); g.arc(px, py, 2.2 + phase * 2.4, 0, TAU); g.fill();
        }
        // luminous skylight oculus center
        g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(255,228,170,0.85)', 128), cx - 84, cy - 84, 168, 168);
        g.fillStyle = '#fff7e6'; g.beginPath(); g.arc(cx, cy, 24, 0, TAU); g.fill();
        g.restore();

        if (A.ok) pd.set(U.clamp(600 + st.cx * 600, 300, 2000));
        rd.set(st.outward ? '24 道穹顶肋线<b>向外绽放张力</b>' : '24 道穹顶肋线<b>向心聚焦中心</b>');
      });
      ctx.after(800, () => ctx.caption('所有线条共享同一个中心，瞬间聚起力量', 2600));
    }
  });

  /* ================================================================== */
  /* vl_comp_lines — leading / thirds / golden / frame / layers / S-curve*/
  /* ================================================================== */
  scene('vl_comp_lines', (ctx) => {
    const A = ctx.audio;
    const preset = ctx.params.preset || 'thirds';
    const C = ctx.canvas2d({ z: 2 });
    const rd = readout(ctx);
    const W = wet(A, 4.0, 0.45);
    const hm = harmony(A, 50, W, 0.042);

    if (preset === 'leading') {
      // S055: Leading lines — twilight wooden pier converging to glowing lighthouse
      const st = { vx: 0.62, vy: 0.42, showFlow: 1, user: false };
      bar(ctx, ['显示引导光流', '纯净画面'], 0, (k) => { st.showFlow = k === 0 ? 1 : 0; });
      ctx.on('down', (p) => { st.user = true; st.vx = U.clamp(p.nx, 0.28, 0.82); st.vy = U.clamp(p.ny, 0.24, 0.54); });
      ctx.on('move', (p) => { if (p.down) { st.user = true; st.vx = U.clamp(p.nx, 0.28, 0.82); st.vy = U.clamp(p.ny, 0.24, 0.54); } });

      ctx.onFrame((t) => {
        if (!st.user) st.vx = 0.62 + 0.07 * Math.sin(t * 0.28);
        const g = C.g, w = C.w, h = C.h;
        const vx = st.vx * w, vy = st.vy * h;
        const sky = g.createLinearGradient(0, 0, 0, vy);
        sky.addColorStop(0, '#070b1a'); sky.addColorStop(0.65, '#1d2b48'); sky.addColorStop(1, '#58485e');
        g.fillStyle = sky; g.fillRect(0, 0, w, vy);
        const sea = g.createLinearGradient(0, vy, 0, h);
        sea.addColorStop(0, '#192238'); sea.addColorStop(1, '#080b14');
        g.fillStyle = sea; g.fillRect(0, vy, w, h - vy);

        // converging pier deck planks from bottom corners straight to (vx, vy)
        const bL = w * 0.20, bR = w * 0.96;
        g.fillStyle = '#10121a';
        g.beginPath(); g.moveTo(bL, h); g.lineTo(vx - 8, vy + 2); g.lineTo(vx + 8, vy + 2); g.lineTo(bR, h); g.closePath(); g.fill();
        // perspective planks
        for (let i = 1; i <= 26; i++) {
          const z = Math.pow(i / 26, 2.2);
          const y = U.lerp(vy + 4, h, z);
          const xL = U.lerp(vx - 8, bL, z), xR = U.lerp(vx + 8, bR, z);
          g.strokeStyle = `rgba(180,195,220,${0.10 + z * 0.18})`; g.lineWidth = 0.8 + z * 1.4;
          g.beginPath(); g.moveTo(xL, y); g.lineTo(xR, y); g.stroke();
        }
        // strong converging perspective rails & glowing overhead guide lines
        const guides = [[bL, h, vx - 8, vy], [bR, h, vx + 8, vy], [bL - 55, h * 0.84, vx - 12, vy - 14], [bR + 40, h * 0.82, vx + 12, vy - 14], [0, h * 0.72, vx, vy]];
        for (const [x0, y0, x1, y1] of guides) {
          g.strokeStyle = 'rgba(255,216,155,0.42)'; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
          if (st.showFlow) {
            for (let k = 0; k < 3; k++) {
              const u = (t * 0.36 + k / 3) % 1;
              const pu = Math.pow(u, 0.65);
              const px = U.lerp(x0, x1, pu), py = U.lerp(y0, y1, pu);
              g.fillStyle = `rgba(255,232,175,${Math.sin(u * Math.PI) * 0.9})`;
              g.beginPath(); g.arc(px, py, 2.4 * (1 - pu * 0.5), 0, TAU); g.fill();
            }
          }
        }
        // glowing focal lighthouse at vanishing point
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(255,205,120,0.85)', 128), vx - 62, vy - 88, 124, 124);
        g.restore();
        g.fillStyle = '#0c0d12'; g.fillRect(vx - 6, vy - 34, 12, 36);
        g.fillStyle = '#fff4d4'; g.beginPath(); g.arc(vx, vy - 34, 5.5, 0, TAU); g.fill();

        if (A.ok) hm.set(0.95);
        rd.set('透视汇聚线<b>牵引视线直达主体</b>');
      });
      ctx.after(800, () => ctx.caption('栈桥与护栏自然把目光一路送向远方的灯', 2600));
    } else if (preset === 'thirds') {
      // S056: Rule of thirds — interactive sailboat snapping onto power points
      const st = { bx: 2 / 3, by: 2 / 3, showGrid: 1, snapped: true };
      const pts = [[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]];
      bar(ctx, ['三分点布局', '正中心对比', '隐藏网格'], 0, (k) => {
        if (k === 0) { st.bx = 2 / 3; st.by = 2 / 3; st.showGrid = 1; }
        else if (k === 1) { st.bx = 0.5; st.by = 0.5; st.showGrid = 1; }
        else st.showGrid = 0;
        if (A.ok) bell(A, k === 1 ? 66 : 74, { gain: 0.045, dest: W });
      });
      const moveBoat = (p) => {
        let nx = U.clamp(p.nx, 0.14, 0.88), ny = U.clamp(p.ny, 0.24, 0.78);
        for (const [px, py] of pts) {
          if (Math.hypot(nx - px, ny - py) < 0.048) { nx = px; ny = py; }
        }
        st.bx = nx; st.by = ny;
      };
      ctx.on('down', (p) => moveBoat(p));
      ctx.on('move', (p) => { if (p.down) moveBoat(p); });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        // sunset horizon sits cleanly at 1/3 or 2/3 depending on boat height
        const hor = h * (st.by < 0.5 ? 2 / 3 : 1 / 3);
        const sky = g.createLinearGradient(0, 0, 0, hor);
        sky.addColorStop(0, '#101830'); sky.addColorStop(0.55, '#4b3b5a'); sky.addColorStop(1, '#e89368');
        g.fillStyle = sky; g.fillRect(0, 0, w, hor);
        const sea = g.createLinearGradient(0, hor, 0, h);
        sea.addColorStop(0, '#36324d'); sea.addColorStop(1, '#0d1220');
        g.fillStyle = sea; g.fillRect(0, hor, w, h - hor);

        // sun softly placed on opposing horizontal third
        const sx = w * (st.bx > 0.5 ? 1 / 3 : 2 / 3), sy = hor - 28;
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(255,195,120,0.65)', 128), sx - 80, sy - 80, 160, 160);
        g.restore();

        // check closeness to thirds power points
        let minD = 9;
        for (const [px, py] of pts) minD = Math.min(minD, Math.hypot(st.bx - px, st.by - py));
        const fit = Math.exp(-Math.pow(minD * 14, 2));
        if (fit > 0.94 && !st.snapped) { st.snapped = true; if (A.ok) bell(A, 76, { gain: 0.05, dest: W }); }
        if (fit < 0.78) st.snapped = false;
        if (A.ok) hm.set(0.55 + fit * 0.45);

        // thirds grid + glowing 4 intersection points
        if (st.showGrid) {
          g.save();
          g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1;
          for (const f of [1 / 3, 2 / 3]) {
            g.beginPath(); g.moveTo(w * f, 0); g.lineTo(w * f, h); g.stroke();
            g.beginPath(); g.moveTo(0, h * f); g.lineTo(w, h * f); g.stroke();
          }
          for (const [px, py] of pts) {
            const hot = Math.hypot(st.bx - px, st.by - py) < 0.05;
            g.strokeStyle = hot ? 'rgba(255,224,140,0.95)' : 'rgba(255,255,255,0.45)';
            g.lineWidth = hot ? 2 : 1;
            g.beginPath(); g.arc(px * w, py * h, hot ? 12 : 6, 0, TAU); g.stroke();
          }
          g.restore();
        }

        // focal glowing sailboat / lantern subject
        const bx = st.bx * w, by = st.by * h + Math.sin(t * 1.4) * 3;
        g.fillStyle = '#0d0f18';
        g.beginPath(); g.moveTo(bx - 28, by + 6); g.quadraticCurveTo(bx, by + 18, bx + 28, by + 6); g.lineTo(bx + 19, by + 15); g.lineTo(bx - 19, by + 15); g.closePath(); g.fill();
        g.fillStyle = '#f26042';
        g.beginPath(); g.moveTo(bx - 2, by + 5); g.lineTo(bx - 2, by - 46); g.quadraticCurveTo(bx + 22, by - 22, bx + 18, by + 4); g.closePath(); g.fill();
        g.fillStyle = '#fff0c8';
        g.beginPath(); g.moveTo(bx - 5, by + 4); g.lineTo(bx - 5, by - 34); g.lineTo(bx - 22, by + 4); g.closePath(); g.fill();

        const isCenter = Math.hypot(st.bx - 0.5, st.by - 0.5) < 0.06;
        rd.set(fit > 0.92 ? '落于三分交点<b>平衡且有余地</b>' : isCenter ? '居中摆放<b>静止略显呆板</b>' : '自由拖动主体<b>靠近三分交点</b>');
      });
      ctx.after(800, () => ctx.caption('主体离开正中心，画面立刻多出呼吸与动势', 2600));
    } else if (preset === 'golden') {
      // S057: Golden ratio (1:1.618) Fibonacci spiral seascape
      const st = { mx: 0.72, my: 0.55, show: 1, flip: 0, snapped: true };
      const phi = 1.61803398875;
      bar(ctx, ['显示黄金螺旋', '水平翻转', '隐藏辅助线'], 0, (k) => {
        if (k === 1) st.flip = 1 - st.flip;
        else st.show = k === 0 ? 1 : 0;
        if (A.ok) bell(A, 74, { gain: 0.04, dest: W });
      });
      ctx.on('down', (p) => { st.mx = U.clamp(p.nx, 0.14, 0.88); st.my = U.clamp(p.ny, 0.18, 0.78); });
      ctx.on('move', (p) => { if (p.down) { st.mx = U.clamp(p.nx, 0.14, 0.88); st.my = U.clamp(p.ny, 0.18, 0.78); } });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#091020'); bg.addColorStop(0.56, '#1f2e47'); bg.addColorStop(1, '#0d1522');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // Compute inscribed golden rectangle centered cleanly
        const rw = Math.min(w * 0.78, h * 0.72 * phi);
        const rh = rw / phi;
        const rx = (w - rw) * 0.5, ry = (h - rh) * 0.48;

        // sweeping cove shoreline curve echoing the golden spiral!
        g.fillStyle = '#0e1624';
        g.beginPath(); g.moveTo(0, h); g.lineTo(0, ry + rh * 0.62);
        g.bezierCurveTo(rx + rw * 0.35, ry + rh * 0.45, rx + rw * 0.65, ry + rh * 0.92, w, ry + rh * 0.72);
        g.lineTo(w, h); g.closePath(); g.fill();
        // curving luminous white foam surf ribbon
        g.strokeStyle = 'rgba(210,232,250,0.28)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, ry + rh * 0.62);
        g.bezierCurveTo(rx + rw * 0.35, ry + rh * 0.45, rx + rw * 0.65, ry + rh * 0.92, w, ry + rh * 0.72);
        g.stroke();

        // Construct recursive Fibonacci golden rectangles & quarter-circle spiral arcs
        let x = rx, y = ry, bw = rw, bh = rh;
        const eye = { x: 0, y: 0 };
        g.save();
        if (st.flip) { g.translate(w, 0); g.scale(-1, 1); }
        for (let i = 0; i < 8; i++) {
          const dir = i % 4;
          const s = Math.min(bw, bh);
          let cx, cy, a0, a1;
          if (dir === 0) { // cut square on left
            cx = x + s; cy = y + s; a0 = Math.PI; a1 = Math.PI * 1.5;
            if (st.show) { g.strokeStyle = 'rgba(255,222,150,0.20)'; g.lineWidth = 1; g.strokeRect(x, y, s, s); }
            x += s; bw -= s;
          } else if (dir === 1) { // cut square on top
            cx = x; cy = y + s; a0 = Math.PI * 1.5; a1 = TAU;
            if (st.show) { g.strokeStyle = 'rgba(255,222,150,0.20)'; g.lineWidth = 1; g.strokeRect(x, y, s, s); }
            y += s; bh -= s;
          } else if (dir === 2) { // cut square on right
            cx = x + bw - s; cy = y; a0 = 0; a1 = Math.PI * 0.5;
            if (st.show) { g.strokeStyle = 'rgba(255,222,150,0.20)'; g.lineWidth = 1; g.strokeRect(x + bw - s, y, s, s); }
            bw -= s;
          } else { // cut square on bottom
            cx = x + s; cy = y + bh - s; a0 = Math.PI * 0.5; a1 = Math.PI;
            if (st.show) { g.strokeStyle = 'rgba(255,222,150,0.20)'; g.lineWidth = 1; g.strokeRect(x, y + bh - s, s, s); }
            bh -= s;
          }
          if (st.show) {
            g.strokeStyle = 'rgba(255,220,145,0.72)'; g.lineWidth = 1.8;
            g.beginPath(); g.arc(cx, cy, s, a0, a1); g.stroke();
          }
          if (i === 7) { eye.x = x + bw * 0.5; eye.y = y + bh * 0.5; }
        }
        g.restore();

        const eyeScreenX = st.flip ? w - eye.x : eye.x;
        const eyeScreenY = eye.y;
        const mx = st.mx * w, my = st.my * h;
        const dist = Math.hypot(mx - eyeScreenX, my - eyeScreenY) / Math.min(w, h);
        const fit = Math.exp(-Math.pow(dist * 7.5, 2));
        if (fit > 0.92 && !st.snapped) { st.snapped = true; if (A.ok) bell(A, 79, { gain: 0.05, dest: W }); }
        if (fit < 0.72) st.snapped = false;
        if (A.ok) hm.set(0.5 + fit * 0.5);

        // radiant harvest moon focal orb
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(255,212,132,0.75)', 128), mx - 68, my - 68, 136, 136);
        g.restore();
        g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(mx, my, 20 + fit * 4, 0, TAU); g.fill();
        if (st.show) {
          g.strokeStyle = fit > 0.85 ? 'rgba(255,228,150,0.95)' : 'rgba(255,228,150,0.45)'; g.lineWidth = 1.4;
          g.beginPath(); g.arc(eyeScreenX, eyeScreenY, 10 + Math.sin(t * 2) * 2, 0, TAU); g.stroke();
        }
        rd.set(fit > 0.86 ? 'φ ≈ 1 : 1.618<b>契合黄金螺旋眼</b>' : 'φ ≈ 1 : 1.618<b>拖动明月入螺旋眼</b>');
      });
      ctx.after(800, () => ctx.caption('1 : 1.618 的螺旋，把视线优雅卷向焦点', 2600));
    } else if (preset === 'frame') {
      // S058: Frame within a frame — dark foreground opening revealing luminous inner world with parallax
      const st = { style: 0, px: 0.5, py: 0.5 };
      bar(ctx, ['月洞石门', '木格窗棂', '暗影枝叶框'], 0, (k) => { st.style = k; if (A.ok) bell(A, [72, 76, 79][k], { gain: 0.045, dest: W }); });
      ctx.on('move', (p) => { if (p.moved) { st.px = U.lerp(st.px, p.nx, 0.12); st.py = U.lerp(st.py, p.ny, 0.12); } });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const ox = (st.px - 0.5) * 60, oy = (st.py - 0.5) * 38;
        // bright luminous distant world inside the frame (moves slower for depth parallax)
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#2a4672'); sky.addColorStop(0.55, '#c8846a'); sky.addColorStop(0.85, '#ffe0a8'); sky.addColorStop(1, '#584452');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        // distant sunlit mountain temple & glowing sun
        const sx = w * 0.58 - ox * 0.35, sy = h * 0.42 - oy * 0.35;
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(255,232,175,0.85)', 128), sx - 90, sy - 90, 180, 180);
        g.restore();
        g.fillStyle = '#fff8e2'; g.beginPath(); g.arc(sx, sy, 26, 0, TAU); g.fill();
        // distant misty peak & pagoda
        g.fillStyle = '#47435f';
        g.beginPath(); g.moveTo(0, h);
        for (let i = 0; i <= 40; i++) { const nx = i / 40; g.lineTo(nx * w, h * (0.64 - 0.14 * Math.exp(-Math.pow((nx - 0.58 + ox * 0.0005) * 4, 2))) - oy * 0.4); }
        g.lineTo(w, h); g.closePath(); g.fill();
        // miniature glowing distant pagoda at peak
        const px = w * 0.58 - ox * 0.45, py = h * 0.50 - oy * 0.45;
        g.fillStyle = '#1e1928';
        for (let k = 0; k < 3; k++) {
          const rw = 30 - k * 6, ry = py - k * 14;
          g.fillRect(px - rw * 0.32, ry - 12, rw * 0.64, 12);
          g.beginPath(); g.moveTo(px - rw * 0.62, ry - 10); g.lineTo(px, ry - 18); g.lineTo(px + rw * 0.62, ry - 10); g.closePath(); g.fill();
        }

        // Foreground DARK frame (moves faster -> strong peeking-through-portal depth!)
        const fcx = w * 0.58 - ox * 1.15, fcy = h * 0.48 - oy * 1.15;
        g.save();
        g.fillStyle = '#08090e';
        g.beginPath(); g.rect(0, 0, w, h);
        if (st.style === 0) {
          // Moon gate stone arch
          const rad = Math.min(w, h) * 0.30;
          g.arc(fcx, fcy, rad, 0, TAU, true);
          g.fill('evenodd');
          // warm inner stone bezel rim
          g.strokeStyle = 'rgba(255,212,155,0.28)'; g.lineWidth = 4;
          g.beginPath(); g.arc(fcx, fcy, rad, 0, TAU); g.stroke();
        } else if (st.style === 1) {
          // Chinese wooden lattice window frame
          const ww = Math.min(w * 0.48, 420), wh = Math.min(h * 0.56, 380);
          g.rect(fcx - ww * 0.5, fcy - wh * 0.5, ww, wh);
          g.fill('evenodd');
          g.strokeStyle = '#100c0b'; g.lineWidth = 9;
          g.strokeRect(fcx - ww * 0.5, fcy - wh * 0.5, ww, wh);
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(fcx - ww * 0.5, fcy); g.lineTo(fcx + ww * 0.5, fcy);
          g.moveTo(fcx, fcy - wh * 0.5); g.lineTo(fcx, fcy + wh * 0.5);
          g.stroke();
        } else {
          // Organic dark overhanging foliage vignette frame
          const rad = Math.min(w, h) * 0.33;
          g.arc(fcx, fcy, rad, 0, TAU, true);
          g.fill('evenodd');
          // leafy silhouette clusters edging the opening
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * TAU;
            const sway = Math.sin(t * 1.1 + i) * 5;
            const lx = fcx + Math.cos(a) * (rad + 14) + sway, ly = fcy + Math.sin(a) * (rad + 14);
            g.fillStyle = '#070a09';
            g.beginPath(); g.ellipse(lx, ly, 46, 22, a + 0.5, 0, TAU); g.fill();
          }
        }
        g.restore();
        if (A.ok) hm.set(0.95);
        rd.set(['拱门窥远景<b>框中框纵深</b>', '窗棂定画幅<b>框中框聚焦</b>', '自然枝叶环抱<b>窥见另一世界</b>'][st.style]);
      });
      ctx.after(800, () => ctx.caption('隔着一扇暗框望去，远处仿佛另一个世界', 2600));
    } else if (preset === 'layers') {
      // S059: Foreground - Midground - Background 3-plane parallax valley
      const st = { mode: 0, px: 0.5, py: 0.5 };
      bar(ctx, ['前·中·后 三层', '仅留中景(平面化)', '标出景深层级'], 0, (k) => { st.mode = k; if (A.ok) bell(A, [76, 64, 72][k], { gain: 0.045, dest: W }); });
      ctx.on('move', (p) => { if (p.moved) { st.px = U.lerp(st.px, p.nx, 0.12); st.py = U.lerp(st.py, p.ny, 0.12); } });

      ctx.onFrame((t) => {
        const g = C.g, w = C.w, h = C.h;
        const ox = (st.px - 0.5) * 90, oy = (st.py - 0.5) * 32;
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#162542'); sky.addColorStop(0.55, '#597499'); sky.addColorStop(1, '#202636');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        // 1. BACKGROUND: Cool pale misty snow mountains (slow parallax)
        if (st.mode !== 1) {
          g.fillStyle = '#8aa4c4';
          g.beginPath(); g.moveTo(-40, h);
          for (let i = 0; i <= 40; i++) {
            const nx = i / 40;
            const y = h * (0.44 - 0.16 * Math.exp(-Math.pow((nx - 0.64) * 3.5, 2)) - 0.08 * Math.exp(-Math.pow((nx - 0.30) * 4.5, 2))) - oy * 0.2;
            g.lineTo(nx * (w + 80) - 40 - ox * 0.2, y);
          }
          g.lineTo(w + 40, h); g.closePath(); g.fill();
          // atmospheric veil separating BG & MG
          const mv = g.createLinearGradient(0, h * 0.38, 0, h * 0.66);
          mv.addColorStop(0, 'rgba(180,206,232,0)'); mv.addColorStop(0.6, 'rgba(180,206,232,0.34)'); mv.addColorStop(1, 'rgba(180,206,232,0)');
          g.fillStyle = mv; g.fillRect(0, h * 0.38, w, h * 0.28);
        }

        // 2. MIDGROUND (HERO): Warm sunlit hilltop pavilion & arched bridge (medium parallax)
        const mx = w * 0.58 - ox * 0.55, my = h * 0.58 - oy * 0.55;
        g.fillStyle = '#2b3847';
        g.beginPath(); g.moveTo(-60, h);
        g.quadraticCurveTo(mx, my - 40, w + 60, h * 0.72 - oy * 0.55);
        g.lineTo(w + 60, h); g.closePath(); g.fill();
        // warm glowing pavilion on midground hill
        g.fillStyle = '#1b1d28';
        g.fillRect(mx - 24, my - 58, 48, 30);
        g.beginPath(); g.moveTo(mx - 38, my - 56); g.quadraticCurveTo(mx, my - 82, mx + 38, my - 56); g.closePath(); g.fill();
        g.save(); g.globalCompositeOperation = 'lighter';
        g.drawImage(glowSprite('rgba(255,185,95,0.85)', 64), mx - 38, my - 72, 76, 76);
        g.restore();
        g.fillStyle = '#ffd88a'; g.fillRect(mx - 8, my - 46, 16, 16);

        // 3. FOREGROUND: Crisp dark overhanging pine branch & near boulders (fast parallax!)
        if (st.mode !== 1) {
          const fx = -ox * 1.25, fy = -oy * 1.1;
          g.save(); g.translate(fx, fy);
          // dark right-side pine branch reaching gracefully from upper-right
          g.strokeStyle = '#070a0f'; g.lineWidth = 10; g.lineCap = 'round';
          g.beginPath(); g.moveTo(w + 50, h * 0.14); g.quadraticCurveTo(w * 0.82, h * 0.22, w * 0.68, h * 0.28 + Math.sin(t) * 3); g.stroke();
          g.fillStyle = '#070a0f';
          const tufts = [[0.70, 0.27, 44, 14], [0.78, 0.22, 56, 16], [0.87, 0.18, 62, 18], [0.95, 0.15, 58, 20]];
          for (const [tx, ty, rx, ry] of tufts) { g.beginPath(); g.ellipse(tx * w, ty * h, rx, ry, -0.25, 0, TAU); g.fill(); }
          // dark foreground rock edge at bottom-right
          g.beginPath(); g.moveTo(w * 0.64, h + 40); g.quadraticCurveTo(w * 0.80, h * 0.72, w + 60, h * 0.78); g.lineTo(w + 60, h + 40); g.closePath(); g.fill();
          g.restore();
        }

        // Optional depth layer callout labels
        if (st.mode === 2) {
          g.font = '12px system-ui,-apple-system,"PingFang SC",sans-serif'; g.textAlign = 'left';
          g.fillStyle = 'rgba(215,234,255,0.88)'; g.fillText('后景 · 淡蓝远山 (慢视差)', w * 0.66, h * 0.30);
          g.fillStyle = 'rgba(255,222,148,0.95)'; g.fillText('中景 · 暖灯楼阁 (视觉主体)', mx + 44, my - 42);
          g.fillStyle = 'rgba(255,255,255,0.78)'; g.fillText('前景 · 暗松遮挡 (快视差)', w * 0.72, h * 0.15);
        }
        if (A.ok) hm.set(st.mode === 1 ? 0.45 : 0.96);
        rd.set(st.mode === 1 ? '单层中景<b>画面瞬间变平</b>' : '近暗 · 中暖 · 远淡<b>三层立体纵深</b>');
      });
      ctx.after(800, () => ctx.caption('前景遮挡、中景落目、后景推远，空间便能走进去', 2600));
    } else {
      // S060: S-curve composition — winding moonlit river & glowing riverbank lanterns
      const st = { curve: 1.0, target: 1.0, showGuide: 0, user: false };
      bar(ctx, ['柔美 S 形曲线', '僵硬直线对比', '显示视线轨迹'], 0, (k) => {
        if (k === 2) { st.showGuide = 1 - st.showGuide; return; }
        st.user = true; st.target = k === 0 ? 1.0 : 0.0;
        if (A.ok) bell(A, k ? 62 : 76, { gain: 0.045, dest: W });
      });
      ctx.on('down', (p) => { st.user = true; st.target = U.clamp((p.nx - 0.15) / 0.7, 0, 1.25); });
      ctx.on('move', (p) => { if (p.down) { st.user = true; st.target = U.clamp((p.nx - 0.15) / 0.7, 0, 1.25); } });

      ctx.onFrame((t, dt) => {
        st.curve = U.lerp(st.curve, st.target, Math.min(1, dt * 5));
        if (A.ok) hm.set(0.45 + 0.55 * Math.exp(-Math.pow((st.curve - 1.0) * 1.4, 2)));
        const g = C.g, w = C.w, h = C.h;
        const hor = h * 0.30;
        // dusk indigo alpine valley
        const sky = g.createLinearGradient(0, 0, 0, hor);
        sky.addColorStop(0, '#070b1a'); sky.addColorStop(1, '#263554');
        g.fillStyle = sky; g.fillRect(0, 0, w, hor);
        const val = g.createLinearGradient(0, hor, 0, h);
        val.addColorStop(0, '#172033'); val.addColorStop(0.45, '#111722'); val.addColorStop(1, '#080b11');
        g.fillStyle = val; g.fillRect(0, hor, w, h - hor);

        // distant crescent moon & peak at top end of river (x=0.60)
        const mx = w * 0.60, my = hor * 0.48;
        g.fillStyle = '#fff3d4'; g.beginPath(); g.arc(mx, my, 15, 0, TAU); g.fill();
        g.fillStyle = '#141e36'; g.beginPath(); g.arc(mx + 6, my - 3, 14, 0, TAU); g.fill();
        g.fillStyle = '#0f1626';
        g.beginPath(); g.moveTo(0, hor);
        for (let i = 0; i <= 50; i++) { const nx = i / 50; g.lineTo(nx * w, hor - h * 0.08 * Math.exp(-Math.pow((nx - 0.60) * 4, 2)) - h * 0.04 * Math.sin(nx * 9)); }
        g.lineTo(w, hor); g.closePath(); g.fill();

        // S-curve river center evaluator (u: 0=horizon peak -> 1=bottom foreground)
        const riverX = (u) => w * (0.60 + Math.sin(u * Math.PI * 2.05 - 0.2) * 0.21 * st.curve * (0.25 + 0.75 * u));
        const riverY = (u) => U.lerp(hor + 2, h + 10, Math.pow(u, 1.35));

        // draw luminous silver-blue winding river ribbon
        const N = 64;
        g.beginPath();
        for (let i = 0; i <= N; i++) { const u = i / N; const halfW = 2.5 + Math.pow(u, 1.7) * w * 0.075; const x = riverX(u) - halfW, y = riverY(u); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
        for (let i = N; i >= 0; i--) { const u = i / N; const halfW = 2.5 + Math.pow(u, 1.7) * w * 0.075; g.lineTo(riverX(u) + halfW, riverY(u)); }
        g.closePath();
        const rg = g.createLinearGradient(0, hor, 0, h);
        rg.addColorStop(0, '#d8e4f8'); rg.addColorStop(0.4, '#6d8cb8'); rg.addColorStop(1, '#263956');
        g.fillStyle = rg; g.fill();

        // warm glowing lantern dots lining the S-curve banks + drifting eye-flow beads
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 3; i <= 14; i++) {
          const u = i / 15;
          const hw = 4 + Math.pow(u, 1.7) * w * 0.085;
          const x = riverX(u) + (i % 2 === 0 ? hw : -hw), y = riverY(u);
          g.drawImage(glowSprite('rgba(255,190,100,0.8)', 32), x - 8, y - 8, 16, 16);
        }
        // glowing beads gliding gracefully along S-path
        for (let k = 0; k < 5; k++) {
          const u = 1 - ((t * 0.16 + k / 5) % 1);
          const x = riverX(u), y = riverY(u);
          g.fillStyle = `rgba(255,244,205,${Math.sin(u * Math.PI) * 0.9})`;
          g.beginPath(); g.arc(x, y, 2.2 + u * 2.5, 0, TAU); g.fill();
        }
        g.restore();

        // optional dashed S-curve eye-path overlay
        if (st.showGuide) {
          g.save(); g.strokeStyle = 'rgba(255,222,145,0.75)'; g.setLineDash([6, 6]); g.lineWidth = 2;
          g.beginPath();
          for (let i = 0; i <= N; i++) { const u = i / N; const x = riverX(u), y = riverY(u); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
          g.stroke(); g.restore();
        }
        rd.set(st.curve < 0.18 ? '僵硬直线<b>缺乏流动节奏</b>' : `曲线柔度 ${Math.round(st.curve * 100)}%<b>柔韧 S 形流动</b>`);
      });
      ctx.after(800, () => ctx.caption('视线沿着蜿蜒的 S 形河道，柔韧而有节奏地游走', 2600));
    }
  });

  /* ================================================================== */
  /* complete mapping — all 66 entries (S001–S060, S100-102, S108-110)   */
  /* ================================================================== */
  map({
    S001: { scene: 'vl_sky', p: { preset: 'golden' }, hint: '上下拖动，让太阳升降' },
    S002: { scene: 'vl_sky', p: { preset: 'blue' }, hint: '移动鼠标，点亮城市的窗' },
    S003: { scene: 'vl_sky', p: { preset: 'twilight' }, hint: '上下拖动，走过曙暮光三阶段' },
    S004: { scene: 'vl_rays', p: { preset: 'god' }, hint: '拖动太阳，让光束穿过云缝' },
    S005: { scene: 'vl_rays', p: { preset: 'volumetric' }, hint: '移动光束，切换烟雾浓度' },
    S006: { scene: 'vl_studio', p: { preset: 'soft' }, hint: '拖动光源，对比柔光与硬光' },
    S007: { scene: 'vl_studio', p: { preset: 'hard' }, hint: '拖动点光源，投出锐利阴影' },
    S008: { scene: 'vl_studio', p: { preset: 'rim' }, hint: '拖动边缘光，让主体浮出暗底' },
    S009: { scene: 'vl_backlight', p: { preset: 'backlight' }, hint: '移动太阳，点亮叶片通透纹理' },
    S010: { scene: 'vl_studio', p: { preset: 'chiaroscuro' }, hint: '移动烛光，雕刻厚重明暗体积' },
    S011: { scene: 'vl_studio', p: { preset: 'lowkey' }, hint: '切换低调与欠曝，移动微光' },
    S012: { scene: 'vl_studio', p: { preset: 'highcon' }, hint: '拖动光影，切换高反差黑白' },
    S013: { scene: 'vl_backlight', p: { preset: 'silhouette' }, hint: '移动天体，切换静谧与紧张剪影' },
    S014: { scene: 'vl_dof', p: { preset: 'bokeh' }, hint: '上下拖动调光圈，切换焦外形态' },
    S015: { scene: 'vl_dof', p: { preset: 'dof' }, hint: '左右移动或点击，切换对焦平面' },
    S016: { scene: 'vl_optics', p: { preset: 'halation' }, hint: '拖动亮点，观察红橙胶片光晕' },
    S017: { scene: 'vl_optics', p: { preset: 'dreamy' }, hint: '移动柔光，切换黑柔滤镜强度' },
    S018: { scene: 'vl_optics', p: { preset: 'flare' }, hint: '拖动光源，触发镜头光斑与光带' },
    S019: { scene: 'vl_caustics', p: {}, hint: '点击或划动水面，搅动池底光网' },
    S020: { scene: 'vl_iridescence', p: { preset: 'iridescence' }, hint: '移动视角，看结构色随角度流转' },
    S021: { scene: 'vl_iridescence', p: { preset: 'thinfilm' }, hint: '划动搅动薄膜，点击吹出新波纹' },
    S022: { scene: 'vl_halo_arc', p: { preset: 'rainbow' }, hint: '移动雨幕与太阳，升起双层彩虹' },
    S023: { scene: 'vl_halo_arc', p: { preset: 'halo' }, hint: '移动薄云，切换月晕与日晕' },
    S024: { scene: 'vl_halo_arc', p: { preset: 'sundog' }, hint: '上下拖动低空太阳，点亮双幻日' },
    S025: { scene: 'vl_halo_arc', p: { preset: 'cza' }, hint: '抬头仰望，拖动太阳高度看倒弧' },
    S026: { scene: 'vl_nightsky', p: { preset: 'aurora' }, hint: '移动划动极光，对比肉眼与长曝' },
    S027: { scene: 'vl_nightsky', p: { preset: 'nacreous' }, hint: '移动视角，看高空云层绽放珠光' },
    S028: { scene: 'vl_nightsky', p: { preset: 'noctilucent' }, hint: '轻划暮空，拂动高空蓝银夜光云' },
    S029: { scene: 'vl_nightsky', p: { preset: 'zodiacal' }, hint: '静静凝望暗夜，切换黄道光轴线' },
    S030: { scene: 'vl_longexp', p: { preset: 'silky' }, hint: '左右拖动调快门，流水化为丝绢' },
    S031: { scene: 'vl_longexp', p: { preset: 'stars' }, hint: '拖动北极星位置，累积漫长星轨' },
    S032: { scene: 'vl_longexp', p: { preset: 'traffic' }, hint: '按住加速车流，切换长曝光光轨' },
    S033: { scene: 'vl_longexp', p: { preset: 'painting' }, hint: '在暗夜中拖动，用光画出轨迹' },
    S034: { scene: 'vl_vista', p: { preset: 'mirror' }, hint: '轻点水面打碎倒影，静待归镜' },
    S035: { scene: 'vl_vista', p: { preset: 'aerial' }, hint: '左右移动看群山远淡，切换薄雾' },
    S036: { scene: 'vl_palette', p: { preset: 'complementary' }, hint: '左右拖动转色轮，切换主次比例' },
    S037: { scene: 'vl_palette', p: { preset: 'analogous' }, hint: '左右拖动转色相，对比明度分层' },
    S038: { scene: 'vl_palette', p: { preset: 'triadic' }, hint: '左右拖动转色轮，切换面积配比' },
    S039: { scene: 'vl_palette', p: { preset: 'monochrome' }, hint: '左右拖动换单一色相，赏深浅层' },
    S040: { scene: 'vl_palette', p: { preset: 'warmcool' }, hint: '左右拖动调色温，切换冷暖主次' },
    S041: { scene: 'vl_palette', p: { preset: 'muted' }, hint: '拖动滑块，对比低饱和与鲜艳' },
    S042: { scene: 'vl_palette', p: { preset: 'vivid' }, hint: '拖动滑块，感受高饱和活力冲击' },
    S043: { scene: 'vl_palette', p: { preset: 'pastel' }, hint: '轻点漂浮粉彩球，感受轻盈色调' },
    S044: { scene: 'vl_gradient', p: { preset: 'gradient' }, hint: '移动引动色流，对比丝滑与断层' },
    S045: { scene: 'vl_gradient', p: { preset: 'tonal' }, hint: '沿右侧色阶滑动，细看十一明暗' },
    S046: { scene: 'vl_grade', p: { preset: 'bw' }, hint: '拖动分屏对比，切换黑白滤镜' },
    S047: { scene: 'vl_grade', p: { preset: 'grain' }, hint: '拖动分屏，对比胶片颗粒与彩噪' },
    S048: { scene: 'vl_grade', p: { preset: 'vignette' }, hint: '上下拖动调强度，切换暗角聚焦' },
    S049: { scene: 'vl_gradient', p: { preset: 'gradmap' }, hint: '移动光源，切换不同渐变映射带' },
    S050: { scene: 'vl_comp_space', p: { preset: 'negative' }, hint: '切换留白与杂乱，感受呼吸空间' },
    S051: { scene: 'vl_comp_space', p: { preset: 'symmetry' }, hint: '左右拖动对齐中轴，切换情绪' },
    S052: { scene: 'vl_comp_space', p: { preset: 'balance' }, hint: '左右拖动红球，寻找不对称均衡' },
    S053: { scene: 'vl_comp_space', p: { preset: 'pattern' }, hint: '点击任意一格，打破重复造惊喜' },
    S054: { scene: 'vl_comp_space', p: { preset: 'radial' }, hint: '拖动放射中心，切换汇聚与绽放' },
    S055: { scene: 'vl_comp_lines', p: { preset: 'leading' }, hint: '拖动尽头灯塔，看线条牵引视线' },
    S056: { scene: 'vl_comp_lines', p: { preset: 'thirds' }, hint: '拖动帆船，靠近三分点感受契合' },
    S057: { scene: 'vl_comp_lines', p: { preset: 'golden' }, hint: '拖动明月入螺旋眼，切换辅助线' },
    S058: { scene: 'vl_comp_lines', p: { preset: 'frame' }, hint: '移动视角窥探远景，切换画框' },
    S059: { scene: 'vl_comp_lines', p: { preset: 'layers' }, hint: '移动视角感受视差，切换三景层' },
    S060: { scene: 'vl_comp_lines', p: { preset: 'scurve' }, hint: '左右拖动调曲率，对比直线与S形' },
    S100: { scene: 'vl_rays', p: { preset: 'tyndall' }, hint: '上下移动光束，对比纯水与胶体' },
    S101: { scene: 'vl_stilllife', p: { preset: 'morandi' }, hint: '移动窗光轻抚静物，对比原色' },
    S102: { scene: 'vl_stilllife', p: { preset: 'cream' }, hint: '移动晨光拂过奶油墙，对比冷白' },
    S108: { scene: 'vl_grade', p: { preset: 'vintage' }, hint: '拖动对比滑块，切换复古胶片卷' },
    S109: { scene: 'vl_grade', p: { preset: 'lofi' }, hint: '拖动对比滑块，感受低保真温度' },
    S110: { scene: 'vl_grade', p: { preset: 'tealorange' }, hint: '左右拖动滑块，感受青橙电影感' },
  });
})();
