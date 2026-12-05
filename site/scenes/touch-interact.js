/* =========================================================================
 * Sensy · 触觉与身体 + 交互与游戏  (prefix ti_)
 * S228–S261, S348–S364
 * ========================================================================= */
(function () {
  'use strict';
  const { scene, map } = Sensy;
  const U = Sensy.util;
  const TAU = Math.PI * 2;
  const clamp = U.clamp, lerp = U.lerp;
  const FONT = '-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
  const font = (px, w) => `${w || 500} ${px}px ${FONT}`;

  /* ------------------------------------------------------------------ */
  /* shared helpers                                                       */
  /* ------------------------------------------------------------------ */
  const isUI = (e) => !!(e && e.target && e.target.closest && e.target.closest('.ti_ui'));
  /** pointer listener that ignores presses on our own DOM controls */
  function on(ctx, type, fn) { ctx.on(type, (p, e) => { if (type === 'down' && isUI(e)) return; fn(p, e); }); }
  /** tracks idleness + whether the stage (not a UI button) is pressed */
  function tracker(ctx) {
    const s = { last: -10, down: false, downT: 0 };
    ctx.on('move', () => { s.last = ctx.t; });
    ctx.on('down', (p, e) => { s.last = ctx.t; if (!isUI(e)) { s.down = true; s.downT = ctx.t; } });
    ctx.on('up', () => { s.last = ctx.t; s.down = false; });
    s.idle = (sec) => ctx.t - s.last > (sec || 2.5);
    return s;
  }
  const cssDone = new WeakSet();
  function baseCSS(ctx) {
    if (cssDone.has(ctx)) return; cssDone.add(ctx);
    ctx.css(`
.ti_ab{position:absolute;top:66px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;z-index:5;font:13px/1.2 ${FONT};pointer-events:none}
.ti_ab .ti_row{display:flex;gap:3px;padding:4px;border-radius:999px;background:rgba(12,12,18,.6);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);pointer-events:auto}
.ti_ab button{all:unset;cursor:pointer;padding:8px 16px;border-radius:999px;color:rgba(255,255,255,.62);transition:background .25s,color .25s;white-space:nowrap;font-size:13px}
.ti_ab button:hover{color:#fff}
.ti_ab button.on{background:var(--ti-c,#ff9f80);color:#121212;font-weight:600}
.ti_ab .ti_sub{font-size:12px;color:rgba(255,255,255,.55);letter-spacing:.06em;text-shadow:0 1px 8px rgba(0,0,0,.8);white-space:nowrap}
.ti_btn{all:unset;cursor:pointer;position:absolute;padding:9px 18px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);color:#fff;font:13px/1 ${FONT};backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:background .2s,transform .12s;z-index:5;white-space:nowrap}
.ti_btn:hover{background:rgba(255,255,255,.16)}
.ti_btn:active{transform:scale(.95)}
`);
  }
  /** segmented A/B(/C) toggle. cb(i, byUser). keys 1..n switch too. */
  function ab(ctx, labels, cb, init, subs, color) {
    baseCSS(ctx);
    const wrap = document.createElement('div'); wrap.className = 'ti_ab ti_ui';
    if (color) wrap.style.setProperty('--ti-c', color); else wrap.style.setProperty('--ti-c', ctx.color);
    const row = document.createElement('div'); row.className = 'ti_row'; wrap.appendChild(row);
    const sub = document.createElement('div'); sub.className = 'ti_sub';
    const btns = labels.map((l, i) => {
      const b = document.createElement('button'); b.textContent = l;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
      b.addEventListener('click', (e) => { e.stopPropagation(); set(i, true); });
      row.appendChild(b); return b;
    });
    if (subs) wrap.appendChild(sub);
    ctx.el.appendChild(wrap);
    let cur = -1;
    const A = ctx.audio;
    function set(i, user) {
      if (i === cur) return;
      cur = i; btns.forEach((b, j) => b.classList.toggle('on', j === i));
      if (subs) sub.textContent = subs[i] || '';
      if (user && A.ok) A.click({ freq: 2600, q: 3, dur: 0.02, gain: 0.08 });
      cb && cb(i, !!user);
    }
    ctx.on('key', (p, e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= labels.length) set(n - 1, true); });
    const api = { get i() { return cur; }, set, el: wrap };
    set(init || 0, false);
    return api;
  }
  function button(ctx, label, css, fn) {
    baseCSS(ctx);
    const b = document.createElement('button'); b.className = 'ti_btn ti_ui'; b.textContent = label;
    b.style.cssText = css;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); });
    ctx.el.appendChild(b); return b;
  }
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function txt(g, s, x, y, px, col, align, weight, base) {
    g.font = font(px, weight); g.fillStyle = col || '#fff'; g.textAlign = align || 'left'; g.textBaseline = base || 'alphabetic'; g.fillText(s, x, y);
  }
  function vignette(g, w, h, a, cx, cy) {
    const gr = g.createRadialGradient(cx ?? w * 0.55, cy ?? h * 0.45, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a ?? 0.65})`);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  function glow(g, x, y, r, col, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = a ?? 1; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
  }
  /** continuous friction noise; set(level, freq, q) */
  function fric(A, type, freq, q, filter) {
    if (!A.ok) return { set() {}, n: null };
    const n = A.noise(type || 'pink', { gain: 0, filter: filter || 'bandpass', freq: freq || 1200, q: q || 0.8 });
    return {
      n, set(level, f, qq) {
        const t = A.now(); n.gain.gain.setTargetAtTime(Math.max(0, level), t, 0.03);
        if (f) n.filter.frequency.setTargetAtTime(f, t, 0.04); if (qq) n.filter.Q.setTargetAtTime(qq, t, 0.05);
      },
    };
  }
  /** soft ambient bed */
  function ambient(A, kind) {
    if (!A.ok) return;
    const k = kind || 'room';
    if (k === 'room') { A.noise('brown', { gain: 0.035, filter: 'lowpass', freq: 260 }); A.osc('sine', 55, { gain: 0.02, attack: 2 }); }
    else if (k === 'warm') { A.noise('brown', { gain: 0.03, filter: 'lowpass', freq: 300 }); A.osc('sine', A.mtof(45), { gain: 0.025, attack: 2 }); A.osc('sine', A.mtof(52), { gain: 0.015, attack: 3 }); A.osc('triangle', A.mtof(57), { gain: 0.008, attack: 4 }); }
    else if (k === 'cool') { A.noise('pink', { gain: 0.02, filter: 'lowpass', freq: 900 }); A.osc('sine', A.mtof(50), { gain: 0.018, attack: 2 }); A.osc('sine', A.mtof(57), { gain: 0.012, attack: 3 }); }
    else if (k === 'tech') { A.noise('brown', { gain: 0.025, filter: 'lowpass', freq: 220 }); A.osc('sine', 60, { gain: 0.012, attack: 1 }); A.osc('sine', A.mtof(62), { gain: 0.008, attack: 3 }); A.osc('sine', A.mtof(69), { gain: 0.006, attack: 4 }); }
    else if (k === 'game') { A.noise('brown', { gain: 0.02, filter: 'lowpass', freq: 200 }); A.osc('sine', A.mtof(38), { gain: 0.02, attack: 2 }); A.osc('triangle', A.mtof(50), { gain: 0.006, attack: 3 }); }
  }
  /** throttle helper for one-shot sounds */
  function limiter(ms) { let last = 0; return () => { const n = performance.now(); if (n - last < ms) return false; last = n; return true; }; }
  /** autopilot path around the composition centre */
  function autoPath(t, w, h, sx, sy) {
    return { x: w * (0.58 + (sx ?? 0.24) * Math.sin(t * 0.83)), y: h * (0.44 + (sy ?? 0.17) * Math.sin(t * 1.61 + 1.1)) };
  }
  function drawFinger(g, x, y, r, press, tint) {
    glow(g, x + 4, y + 6, r * 2.1, 'rgba(0,0,0,0.42)');
    g.save(); g.translate(x, y); g.rotate(0.35);
    g.globalAlpha = 0.5 + press * 0.35;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, tint || 'rgba(255,225,205,0.32)'); gr.addColorStop(1, 'rgba(255,225,205,0.05)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r, r * 1.22, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,240,230,0.28)'; g.lineWidth = 1;
    for (let i = 1; i < 7; i++) { g.beginPath(); g.ellipse(0, r * 0.08, r * i / 7.5, r * i / 7.5 * 1.25, 0, 0.5, TAU - 0.3); g.stroke(); }
    g.globalAlpha = 0.8; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(0, 0, r, r * 1.22, 0, 0, TAU); g.stroke();
    g.restore(); g.globalAlpha = 1;
  }
  const hexRgb = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); };
  function heat(t) { // thermal "iron" palette 0..1 → [r,g,b]
    t = clamp(t);
    const st = [[0, 4, 6, 20], [0.18, 40, 12, 90], [0.38, 140, 20, 120], [0.55, 220, 60, 50], [0.72, 250, 140, 20], [0.88, 255, 215, 80], [1, 255, 255, 230]];
    for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const a = st[i - 1], b = st[i], k = (t - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)]; }
    return [255, 255, 230];
  }

  /* ================================================================== */
  /* 1. ti_material — a surface you rub: silky / sanded / soft-touch / dry */
  /* ================================================================== */
  const MAT_SHADERS = {
    silk: `uniform vec2 u_f; uniform float u_ab; uniform float u_press; uniform float u_sp;
float H(vec2 uv){ vec2 f=u_f*vec2(u_res.x/u_res.y,1.); float t=u_time*.12;
  vec2 q=uv*vec2(1.3,2.0);
  float h=sin(q.x*2.2+q.y*.7+fbm(q*.7+t)*3.2+t*2.)*.5+fbm(q*1.2-t*.5)*.55;
  vec2 d=uv-f; float r=length(d);
  h-=exp(-r*r*55.)*(.25+.5*u_press);
  h+=.05*sin(r*70.-u_time*7.)*exp(-r*9.)*u_sp*(1.-u_ab);
  h+=u_ab*exp(-r*6.)*sin(dot(d,vec2(.8,.6))*110.+fbm(uv*9.)*4.)*.035;
  return h; }
void main(){ vec2 uv=gl_FragCoord.xy/u_res.y; float e=2./u_res.y;
  float h=H(uv), hx=H(uv+vec2(e,0.)), hy=H(uv+vec2(0.,e));
  vec3 n=normalize(vec3(-(hx-h)/e*.035,-(hy-h)/e*.035,1.));
  vec3 L=normalize(vec3(cos(u_time*.2)*.6,.5,.8));
  float dif=max(dot(n,L),0.);
  float sp=pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),mix(22.,6.,u_ab));
  float an=pow(1.-abs(dot(n.xy,normalize(vec2(1.,.35)))),8.);
  vec3 base=mix(vec3(.30,.12,.15),vec3(.20,.16,.14),u_ab);
  vec3 hi=mix(vec3(1.,.84,.74),vec3(.55,.48,.42),u_ab);
  vec3 col=base*(.18+.9*dif)+hi*sp*mix(1.25,.25,u_ab)+hi*an*.12*(1.-u_ab);
  vec2 p=gl_FragCoord.xy/u_res; col*=1.-.65*pow(length(p-vec2(.56,.5))*1.2,2.);
  gl_FragColor=vec4(col,1.); }`,
    sand: `uniform vec2 u_f; uniform float u_ab; uniform float u_press;
void main(){ vec2 px=gl_FragCoord.xy; vec2 uv=px/u_res.y; vec2 f=u_f*vec2(u_res.x/u_res.y,1.);
  float g1=hash(floor(px*.9)), g2=noise(px*.35), g3=noise(px*.08);
  vec3 n=normalize(vec3((g1-.5)*mix(.55,.02,u_ab)+(g2-.5)*mix(.25,.0,u_ab),(hash(floor(px*.9)+7.)-.5)*mix(.55,.02,u_ab),1.));
  vec3 L=normalize(vec3(cos(u_time*.25)*.7,.45,.75));
  float dif=max(dot(n,L),0.);
  vec3 base=vec3(.12,.14,.17)+g3*.03;
  vec3 col=base*(.45+.6*dif);
  // broad matte sheen vs sharp studio reflections
  vec2 c=uv-vec2(.9+.3*sin(u_time*.2),.55);
  float broad=exp(-dot(c,c)*2.2)*.35;
  vec3 r=reflect(-vec3(0,0,1),n); vec2 rr=uv+r.xy*.4;
  float strip=smoothstep(.02,.0,abs(fract(rr.x*.9+rr.y*.25+u_time*.02)-.5)-.05)*.9+smoothstep(.2,0.,abs(rr.y-.75))*.25;
  col+=mix(vec3(broad)*vec3(.8,.85,1.),vec3(strip)*vec3(.85,.9,1.)+vec3(.02,.02,.03),u_ab);
  col+=(1.-u_ab)*(hash(floor(px*.6)+floor(u_time*30.))*.0+g1*.035);
  float r0=length(uv-f); col*=1.-.35*exp(-r0*r0*200.)*(.4+u_press*.6);
  vec2 p=px/u_res; col*=1.-.6*pow(length(p-vec2(.56,.5))*1.15,2.2);
  gl_FragColor=vec4(col,1.); }`,
    soft: `uniform vec2 u_f; uniform float u_ab; uniform float u_dent;
float sdRB(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float Hf(vec2 p){ vec2 c=vec2(u_res.x/u_res.y*.58,.5); vec2 q=p-c; q=mat2(.94,-.34,.34,.94)*q;
  float d=sdRB(q,vec2(.42,.2),.2); float h=smoothstep(.0,-.12,d); h=sqrt(max(h,0.))*.12;
  vec2 f=u_f*vec2(u_res.x/u_res.y,1.); float r=length(p-f);
  h-=u_dent*.03*exp(-r*r*260.)*step(d,0.);
  return h; }
void main(){ vec2 uv=gl_FragCoord.xy/u_res.y; float e=1.5/u_res.y;
  float h=Hf(uv), hx=Hf(uv+vec2(e,0)), hy=Hf(uv+vec2(0,e));
  vec3 n=normalize(vec3(-(hx-h)/e,-(hy-h)/e,1.)*vec3(.5,.5,1.));
  vec3 L=normalize(vec3(-.45,.6,.7));
  float inside=step(.0005,h+.03*u_dent*0.)*smoothstep(0.,.004,h);
  float dif=max(dot(n,L),0.);
  float fres=pow(1.-n.z,2.);
  float sp=pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),mix(4.,60.,u_ab));
  float grain=hash(floor(gl_FragCoord.xy*.8));
  vec3 base=mix(vec3(.13,.12,.13),vec3(.09,.10,.13),u_ab);
  vec3 obj=base*(.35+.9*dif)+vec3(.9,.85,.9)*(fres*mix(.22,.05,u_ab)+sp*mix(.07,.9,u_ab))+(grain-.5)*mix(.03,.006,u_ab);
  vec2 p=gl_FragCoord.xy/u_res;
  vec3 bg=vec3(.025,.022,.03)+.04*vec3(.6,.4,.5)*exp(-length(p-vec2(.6,.55))*2.5);
  float sh=smoothstep(.02,-.05,Hf(uv+vec2(.02,.04))-0.)*0.;
  vec3 col=mix(bg,obj,inside);
  gl_FragColor=vec4(col,1.); }`,
    dry: `uniform vec2 u_f; uniform float u_ab; uniform float u_press;
void main(){ vec2 px=gl_FragCoord.xy; vec2 uv=px/u_res.y; vec2 f=u_f*vec2(u_res.x/u_res.y,1.);
  float fib=fbm(vec2(px.x*.04,px.y*.012))*.6+fbm(px*.05)*.4;
  float sp=hash(floor(px*.7));
  vec3 base=mix(vec3(.17,.16,.15),vec3(.13,.115,.11),u_ab)*(.8+.4*fib)+sp*.025*(1.-u_ab);
  // tacky surface: wet glossy sheen blobs
  float wet=smoothstep(.55,.75,fbm(uv*3.+u_time*.02))*u_ab;
  vec2 c=uv-vec2(.85+.25*sin(u_time*.21),.6);
  float shine=exp(-dot(c,c)*3.)*(.06+.35*wet*u_ab);
  vec3 col=base+vec3(1.,.95,.85)*shine+vec3(.25,.2,.12)*wet*.25;
  float r0=length(uv-f); col*=1.-.3*exp(-r0*r0*180.)*(.4+u_press*.6);
  vec2 p=px/u_res; col*=1.-.6*pow(length(p-vec2(.56,.5))*1.15,2.2);
  gl_FragColor=vec4(col,1.); }`,
  };
  const MAT_CFG = {
    silk: { labels: ['丝滑', '滞涩'], subs: ['摩擦低且均匀 · 手指一路滑过去', '静摩擦大 · 卡住—突然滑脱—又卡住'], modes: [{ type: 'smooth', k: 26 }, { type: 'stick', th: 30, k: 34 }], amb: 'warm' },
    sand: { labels: ['磨砂', '亮面'], subs: ['细密颗粒 · 摩擦均匀可预期，握得住', '光滑镜面 · 一推就溜，留下指纹'], modes: [{ type: 'visc', k: 15 }, { type: 'spring', K: 55, c: 2.6 }], amb: 'room' },
    soft: { labels: ['软触', '硬塑料'], subs: ['类肤涂层 · 轻压有一点点弹性', '硬质亮面 · 不让步、声音脆'], modes: [{ type: 'smooth', k: 20 }, { type: 'smooth', k: 28 }], amb: 'room' },
    dry: { labels: ['干爽', '黏腻'], subs: ['抬手即离 · 不留痕迹', '黏手拉丝 · 抬起时被扯住'], modes: [{ type: 'smooth', k: 24 }, { type: 'stick', th: 46, k: 9 }], amb: 'room' },
  };
  scene('ti_material', (ctx) => {
    const preset = ctx.params.preset || 'silk';
    const cfg = MAT_CFG[preset];
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const F = { x: ctx.w * 0.6, y: ctx.h * 0.45, vx: 0, vy: 0, stuck: true, sp: 0 };
    let mode = 0, press = 0, dent = 0, dentV = 0;
    ctx.shader(MAT_SHADERS[preset], { scale: preset === 'silk' ? 0.6 : 0.75, uniforms: {
      u_f: () => [F.x / ctx.w, 1 - F.y / ctx.h], u_ab: () => abv, u_press: () => press, u_sp: () => clamp(F.sp / 1200), u_dent: () => dent } });
    let abv = 0;
    const M = ctx.canvas2d({ z: 1 }); // persistent marks
    const C = ctx.canvas2d({ z: 2 });
    const trail = [], parts = [], anchors = [];
    ambient(A, cfg.amb);
    const fr = preset === 'sand' ? fric(A, 'white', 3800, 0.8) : preset === 'dry' ? fric(A, 'pink', 2600, 0.6) : preset === 'soft' ? fric(A, 'pink', 700, 0.6) : fric(A, 'pink', 900, 0.5);
    const fr2 = fric(A, 'brown', 300, 0.7, 'lowpass');
    const lim = limiter(25), limS = limiter(60);
    ab(ctx, cfg.labels, (i, user) => {
      mode = i; F.stuck = true; anchors.length = 0;
      if (user) M.clear();
    }, 0, cfg.subs);

    function slip(d) {
      if (preset === 'silk' && A.ok && limS()) {
        const f = U.rand(620, 1150);
        A.tone(f, { type: 'sawtooth', dur: 0.05, release: 0.05, gain: 0.05 + Math.min(0.06, d / 900), filter: 'bandpass', freq: f * 1.5, q: 6, glide: f * 1.25, glideTime: 0.05 });
        A.click({ freq: 1800, q: 2, dur: 0.02, gain: 0.08 });
        ctx.haptic(8);
      }
      if (preset === 'dry') { // peel off: strands snap
        anchors.forEach((a) => { a.snap = true; });
        if (A.ok && limS()) { A.click({ freq: 1400, q: 1.2, dur: 0.05, gain: 0.12, noise: 'pink' }); for (let i = 0; i < 4; i++) A.click({ when: i * 0.012 + Math.random() * 0.01, freq: U.rand(1500, 3500), q: 4, dur: 0.008, gain: 0.08 }); }
        ctx.haptic(10);
      }
    }
    on(ctx, 'down', () => {
      if (!A.ok) return;
      if (preset === 'soft') {
        if (mode === 0) { A.thump({ freq: 140, to: 70, dur: 0.14, gain: 0.35, click: false }); A.click({ freq: 500, q: 0.7, dur: 0.05, gain: 0.12, noise: 'pink', filter: 'lowpass' }); ctx.haptic(12); dentV -= 4; }
        else { A.click({ freq: 3400, q: 3, dur: 0.018, gain: 0.35 }); A.tone(2100, { dur: 0.02, release: 0.04, gain: 0.08, type: 'triangle' }); ctx.haptic(5); }
      } else A.click({ freq: preset === 'sand' ? 3000 : 900, q: 1, dur: 0.03, gain: 0.08, noise: 'pink' });
    });
    on(ctx, 'up', () => {
      if (preset === 'dry' && mode === 1 && A.ok) { A.click({ freq: 900, q: 0.8, dur: 0.09, gain: 0.12, noise: 'pink' }); anchors.forEach((a) => a.snap = true); }
    });

    let lastAnchor = { x: 0, y: 0 }, prevStuck = true, stillT = 0;
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, g = C.g;
      abv += ((mode ? 1 : 0) - abv) * Math.min(1, dt * 6);
      const T = st.idle() ? autoPath(t, w, h) : { x: ptr.x, y: ptr.y };
      const md = cfg.modes[mode];
      const ox = F.x, oy = F.y;
      if (md.type === 'smooth' || md.type === 'visc') {
        const k = 1 - Math.exp(-dt * md.k); F.x += (T.x - F.x) * k; F.y += (T.y - F.y) * k;
        if (md.type === 'visc') { const j = Math.min(2.2, F.sp * 0.0018); F.x += (Math.random() - 0.5) * j; F.y += (Math.random() - 0.5) * j; }
      } else if (md.type === 'stick') {
        const dx = T.x - F.x, dy = T.y - F.y, d = Math.hypot(dx, dy);
        if (F.stuck) { if (d > md.th) { F.stuck = false; slip(d); } }
        else { const k = 1 - Math.exp(-dt * md.k); F.x += dx * k; F.y += dy * k; if (d < md.th * 0.12) F.stuck = true; }
      } else if (md.type === 'spring') {
        F.vx += ((T.x - F.x) * md.K - F.vx * md.c) * dt; F.vy += ((T.y - F.y) * md.K - F.vy * md.c) * dt;
        F.x += F.vx * dt; F.y += F.vy * dt;
      }
      const sp = Math.hypot(F.x - ox, F.y - oy) / Math.max(dt, 1e-3);
      F.sp += (sp - F.sp) * Math.min(1, dt * 12);
      press += ((st.down ? 1 : 0.35) - press) * Math.min(1, dt * 10);
      // soft-touch dent spring
      const dT = preset === 'soft' && mode === 0 ? (st.down ? 1 : 0.25) : 0;
      dentV += ((dT - dent) * 260 - dentV * 16) * dt; dent += dentV * dt;
      const v = clamp(F.sp / 1400);
      // ---- audio ----
      if (preset === 'silk') {
        if (mode === 0) { fr.set(v * 0.08 * (0.6 + press * 0.6), 700 + v * 1800, 0.5); fr2.set(v * 0.03, 250); }
        else { fr.set(v * 0.06, 1400 + v * 900, 1.6); fr2.set(v * 0.06, 420); }
      } else if (preset === 'sand') {
        if (mode === 0) { fr.set(v * 0.09 * (0.6 + press * 0.6), 3200 + v * 1800, 0.9); fr2.set(v * 0.02, 300);
          if (A.ok && v > 0.03 && lim() && Math.random() < v * 1.6) A.click({ freq: U.rand(4000, 7000), q: 3, dur: 0.004, gain: 0.04 }); }
        else { fr.set(v * 0.012, 1200, 0.5); fr2.set(v * 0.035, 500); }
      } else if (preset === 'soft') { fr.set(v * (mode ? 0.02 : 0.05), mode ? 2200 : 600 + v * 500, 0.6); fr2.set(v * 0.02, 300); }
      else if (preset === 'dry') {
        if (mode === 0) { fr.set(v * 0.06, 2400 + v * 2000, 0.6); fr2.set(0, 300); }
        else { fr.set(v * 0.02, 900, 0.7); fr2.set(v * 0.05, 380);
          if (A.ok && !F.stuck && lim() && Math.random() < 0.5) A.click({ freq: U.rand(700, 2400), q: 3, dur: 0.01, gain: 0.05, noise: 'pink' }); }
      }
      // ---- trail & marks ----
      trail.push({ x: F.x, y: F.y, t });
      while (trail.length && t - trail[0].t > (preset === 'silk' ? 0.9 : 0.5)) trail.shift();
      const mg = M.g;
      mg.globalCompositeOperation = 'destination-out'; mg.fillStyle = `rgba(0,0,0,${preset === 'dry' ? 0.006 : 0.012})`; mg.fillRect(0, 0, w, h); mg.globalCompositeOperation = 'source-over';
      if (preset === 'sand' && mode === 1) { // fingerprints on gloss when finger lingers
        if (F.sp < 30) stillT += dt; else stillT = 0;
        if (stillT > 0.25 && stillT - dt <= 0.25) { mg.save(); mg.translate(F.x, F.y); mg.rotate(U.rand(-0.4, 0.6)); mg.strokeStyle = 'rgba(200,215,235,0.16)'; mg.lineWidth = 1.1; for (let i = 1; i < 10; i++) { mg.beginPath(); mg.ellipse(0, 0, i * 2.6, i * 3.3, 0, 0.3, TAU - 0.2); mg.stroke(); } mg.restore(); }
        if (F.sp > 30) { mg.strokeStyle = 'rgba(190,205,230,0.035)'; mg.lineWidth = 26; mg.lineCap = 'round'; mg.beginPath(); mg.moveTo(ox, oy); mg.lineTo(F.x, F.y); mg.stroke(); }
      }
      if (preset === 'dry' && mode === 1 && F.sp > 5) { // glossy residue
        mg.strokeStyle = 'rgba(255,215,150,0.05)'; mg.lineWidth = 30; mg.lineCap = 'round'; mg.beginPath(); mg.moveTo(ox, oy); mg.lineTo(F.x, F.y); mg.stroke();
        mg.strokeStyle = 'rgba(255,240,210,0.07)'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(ox - 6, oy - 6); mg.lineTo(F.x - 6, F.y - 6); mg.stroke();
      }
      if (preset === 'dry' && mode === 1) {
        if (F.stuck && !prevStuck) anchors.push({ x: F.x + U.rand(-8, 8), y: F.y + U.rand(-8, 8), snap: false, a: 1 });
        if (Math.hypot(F.x - lastAnchor.x, F.y - lastAnchor.y) > 34) { lastAnchor = { x: F.x, y: F.y }; if (anchors.length < 14) anchors.push({ x: F.x, y: F.y, snap: false, a: 1 }); }
      }
      prevStuck = F.stuck;
      // particles
      if (preset === 'sand' && mode === 0 && v > 0.05) for (let i = 0; i < 2; i++) parts.push({ x: F.x + U.rand(-16, 16), y: F.y + U.rand(-16, 16), vx: U.rand(-20, 20), vy: U.rand(-20, 20), life: 0.5, max: 0.5, s: U.rand(0.6, 1.6), c: '220,230,255' });
      if (preset === 'dry' && mode === 0 && v > 0.08 && Math.random() < 0.6) parts.push({ x: F.x + U.rand(-14, 14), y: F.y + U.rand(-14, 14), vx: U.rand(-30, 30) - (F.x - ox), vy: U.rand(-30, 10), life: 0.9, max: 0.9, s: U.rand(0.8, 2), c: '240,230,215' });
      if (preset === 'silk' && mode === 0 && v > 0.1 && Math.random() < 0.5) parts.push({ x: F.x + U.rand(-20, 20), y: F.y + U.rand(-20, 20), vx: 0, vy: -10, life: 0.8, max: 0.8, s: U.rand(0.8, 1.8), c: '255,225,200' });

      // ---- draw overlay ----
      C.clear();
      if (trail.length > 2) {
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i], k = 1 - (t - b.t) / (preset === 'silk' ? 0.9 : 0.5);
          if (preset === 'silk') g.strokeStyle = mode ? `rgba(255,170,140,${0.25 * k})` : `rgba(255,232,210,${0.22 * k})`;
          else if (preset === 'sand') g.strokeStyle = `rgba(200,215,255,${0.12 * k})`;
          else g.strokeStyle = `rgba(255,240,230,${0.08 * k})`;
          g.lineWidth = (preset === 'silk' ? 18 : 10) * k + 1;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
      }
      // sticky strands
      for (let i = anchors.length - 1; i >= 0; i--) {
        const a = anchors[i]; const d = Math.hypot(F.x - a.x, F.y - a.y);
        if (d > 150 + (i % 3) * 40) a.snap = true;
        if (a.snap) { a.a -= dt * 5; if (a.a <= 0) { anchors.splice(i, 1); if (A.ok && Math.random() < 0.7) A.click({ freq: U.rand(2500, 4500), q: 5, dur: 0.006, gain: 0.06 }); continue; } }
        const wdt = Math.max(0.4, 6 - d * 0.035) * a.a;
        const mx = (a.x + F.x) / 2, my = (a.y + F.y) / 2 + d * 0.12;
        g.strokeStyle = `rgba(255,220,160,${0.5 * a.a})`; g.lineWidth = wdt;
        g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, F.x, F.y); g.stroke();
        g.strokeStyle = `rgba(255,250,235,${0.5 * a.a})`; g.lineWidth = Math.max(0.3, wdt * 0.3);
        g.beginPath(); g.moveTo(a.x - 1, a.y - 1); g.quadraticCurveTo(mx - 1, my - 2, F.x - 1, F.y - 1); g.stroke();
        glow(g, a.x, a.y, 8, `rgba(255,220,160,${0.6 * a.a})`);
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96;
        g.fillStyle = `rgba(${p.c},${0.7 * p.life / p.max})`; g.fillRect(p.x, p.y, p.s, p.s);
      }
      if (parts.length > 600) parts.splice(0, parts.length - 600);
      // stuck indicator for stick-slip
      if (md.type === 'stick' && F.stuck && Math.hypot(T.x - F.x, T.y - F.y) > 4) {
        const d = Math.hypot(T.x - F.x, T.y - F.y);
        g.strokeStyle = `rgba(255,150,120,${0.3 + 0.5 * d / md.th})`; g.setLineDash([3, 4]); g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(F.x, F.y); g.lineTo(T.x, T.y); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.arc(T.x, T.y, 4, 0, TAU); g.stroke();
      }
      if (md.type === 'spring' && Math.hypot(T.x - F.x, T.y - F.y) > 12) {
        g.strokeStyle = 'rgba(160,190,255,0.35)'; g.setLineDash([2, 5]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(F.x, F.y); g.lineTo(T.x, T.y); g.stroke(); g.setLineDash([]);
      }
      drawFinger(g, F.x, F.y, preset === 'soft' ? 26 + dent * 3 : 28, press);
    });
  });

  /* ================================================================== */
  /* 2. ti_velvet — nap direction: write with your finger                 */
  /* ================================================================== */
  scene('ti_velvet', (ctx) => {
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    const NS = 4; const nap = document.createElement('canvas'); const ng = nap.getContext('2d');
    const grain = document.createElement('canvas'); grain.width = grain.height = 256;
    { const gg = grain.getContext('2d'); const id = gg.createImageData(256, 256);
      for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() < 0.5 ? 255 * Math.random() : 128; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
      gg.putImageData(id, 0, 0); }
    const pat = g.createPattern(grain, 'repeat');
    function initNap() {
      nap.width = Math.ceil(ctx.w / NS); nap.height = Math.ceil(ctx.h / NS);
      ng.fillStyle = 'rgb(128,128,128)'; ng.fillRect(0, 0, nap.width, nap.height);
      for (let i = 0; i < 40; i++) { const x = Math.random() * nap.width, y = Math.random() * nap.height; const gr = ng.createRadialGradient(x, y, 0, x, y, 30); const l = Math.random() < 0.5 ? 255 : 0; gr.addColorStop(0, `rgba(${l},${l},${l},0.08)`); gr.addColorStop(1, 'rgba(128,128,128,0)'); ng.fillStyle = gr; ng.fillRect(x - 30, y - 30, 60, 60); }
    }
    initNap();
    C.onResize = () => initNap();
    ambient(A, 'warm');
    const fr = fric(A, 'pink', 3000, 0.7, 'bandpass');
    const fr2 = fric(A, 'white', 6000, 0.6, 'highpass');
    const F = { x: ctx.w * 0.6, y: ctx.h * 0.45, sp: 0 };
    const napDir = [0.6, 0.8];
    let lastSide = 0;
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const T = st.idle() ? { x: w * (0.6 + 0.22 * Math.sin(t * 0.7)), y: h * (0.42 + 0.22 * Math.sin(t * 1.4)) } : ptr;
      const ox = F.x, oy = F.y; const k = 1 - Math.exp(-dt * 18);
      F.x += (T.x - F.x) * k; F.y += (T.y - F.y) * k;
      const dx = F.x - ox, dy = F.y - oy, d = Math.hypot(dx, dy);
      F.sp += (d / Math.max(dt, 1e-3) - F.sp) * Math.min(1, dt * 10);
      const v = clamp(F.sp / 1200);
      let side = 0;
      if (d > 0.5) {
        side = (dx * napDir[0] + dy * napDir[1]) / d; // +1 with the nap, -1 against
        const steps = Math.ceil(d / 3);
        for (let i = 0; i < steps; i++) {
          const x = (ox + dx * i / steps) / NS, y = (oy + dy * i / steps) / NS; const r = (st.down ? 30 : 24) / NS;
          const l = side > 0 ? 0 : 255; const a = Math.abs(side) * 0.16;
          const gr = ng.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${l},${l},${l},${a})`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`);
          ng.fillStyle = gr; ng.fillRect(x - r, y - r, r * 2, r * 2);
        }
        if (Math.sign(side) !== Math.sign(lastSide) && Math.abs(side) > 0.5 && A.ok && v > 0.1) A.click({ freq: side < 0 ? 5200 : 2600, q: 1, dur: 0.04, gain: 0.03, noise: 'pink' });
        lastSide = side;
      }
      if (Math.random() < 0.05) { ng.fillStyle = 'rgba(128,128,128,0.012)'; ng.fillRect(0, 0, nap.width, nap.height); }
      const against = side < 0 ? -side : 0;
      fr.set(v * (0.05 + against * 0.04), 2200 + against * 2500 + v * 1500, 0.7);
      fr2.set(v * against * 0.02, 6000);
      // ---- render ----
      const bg = g.createRadialGradient(w * 0.6, h * 0.35, 0, w * 0.55, h * 0.5, Math.max(w, h) * 0.8);
      bg.addColorStop(0, '#6d1530'); bg.addColorStop(0.45, '#3b0718'); bg.addColorStop(1, '#12020a');
      g.globalCompositeOperation = 'source-over'; g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.imageSmoothingEnabled = true;
      g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.95; g.drawImage(nap, 0, 0, nap.width * NS, nap.height * NS);
      g.globalCompositeOperation = 'soft-light'; g.globalAlpha = 0.5; g.fillStyle = pat; g.fillRect(0, 0, w, h);
      // soft luminous sheen sweeping
      g.globalCompositeOperation = 'screen'; g.globalAlpha = 1;
      const sx = w * (0.5 + 0.4 * Math.sin(t * 0.15));
      const sh = g.createLinearGradient(sx - w * 0.4, 0, sx + w * 0.4, h);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.5, 'rgba(120,40,70,0.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
      // finger: pile pressed down → darker pit with bright rim
      glow(g, F.x, F.y, 46, 'rgba(10,0,4,0.55)', 0.8 + 0.2 * (st.down ? 1 : 0));
      g.globalCompositeOperation = 'screen';
      g.strokeStyle = 'rgba(255,140,170,0.12)'; g.lineWidth = 6; g.beginPath(); g.arc(F.x, F.y, 30, 0, TAU); g.stroke();
      g.globalCompositeOperation = 'source-over';
      vignette(g, w, h, 0.55);
    });
  });

  /* ================================================================== */
  /* 3. ti_fur — plush fur that parts and combs around the finger          */
  /* ================================================================== */
  scene('ti_fur', (ctx) => {
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    let S = [];
    const COLS = ['#5a3420', '#7b4a2c', '#9c6a40', '#c08f5d', '#dcb488', '#efd2aa'];
    function build() {
      S = []; const w = ctx.w, h = ctx.h; const n = Math.min(2900, Math.floor(w * h / 360));
      const sp = Math.sqrt(w * h / n);
      for (let y = -20; y < h + 30; y += sp) for (let x = -20; x < w + 20; x += sp) {
        const rx = x + U.rand(-sp, sp) * 0.5, ry = y + U.rand(-sp, sp) * 0.5;
        const nz = U.noise2(rx * 0.006, ry * 0.006);
        const ang = Math.PI * 0.5 + (nz - 0.5) * 1.6 + 0.35;
        const len = 26 + 22 * U.noise2(rx * 0.02 + 9, ry * 0.02) + U.rand(0, 8);
        const ci = clamp(Math.floor(nz * 4 + U.rand(0, 2.5)), 0, 5);
        S.push({ rx, ry, ang, len, ox: 0, oy: 0, vx: 0, vy: 0, ci });
      }
      S.sort((a, b) => a.ry - b.ry);
    }
    build(); C.onResize = build;
    ambient(A, 'warm');
    const fr = fric(A, 'pink', 1100, 0.5, 'lowpass');
    const fr2 = fric(A, 'pink', 3200, 1.2, 'bandpass');
    const F = { x: ctx.w * 0.6, y: ctx.h * 0.45, vx: 0, vy: 0, sp: 0 };
    let warm = 0;
    const buckets = COLS.map(() => new Path2D());
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const T = st.idle() ? autoPath(t * 0.8, w, h) : ptr;
      const ox = F.x, oy = F.y; const k = 1 - Math.exp(-dt * 14);
      F.x += (T.x - F.x) * k; F.y += (T.y - F.y) * k; F.vx = (F.x - ox) / Math.max(dt, 1e-3); F.vy = (F.y - oy) / Math.max(dt, 1e-3);
      F.sp += (Math.hypot(F.vx, F.vy) - F.sp) * Math.min(1, dt * 10);
      const v = clamp(F.sp / 1200);
      fr.set(v * 0.09, 600 + v * 1400); fr2.set(v * 0.02, 2500 + v * 1500);
      warm += ((st.down ? 1 : 0.4) - warm) * dt * 0.8;
      const R = st.down ? 105 : 80;
      // bg
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2a160c'); bg.addColorStop(1, '#120804');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      glow(g, F.x, F.y, 260, 'rgba(255,140,60,0.18)', 0.5 + warm * 0.5);
      for (let i = 0; i < buckets.length; i++) buckets[i] = new Path2D();
      const wind = Math.sin(t * 0.7) * 1.5;
      for (let i = 0; i < S.length; i++) {
        const s = S[i];
        const tx0 = s.rx + Math.cos(s.ang) * s.len, ty0 = s.ry + Math.sin(s.ang) * s.len;
        const dx = s.rx - F.x, dy = s.ry - F.y, d2 = dx * dx + dy * dy;
        let fx = -s.ox * 90 - s.vx * 9, fy = -s.oy * 90 - s.vy * 9;
        fx += wind * 8 * U.noise2(s.rx * 0.01 + t * 0.2, s.ry * 0.01);
        if (d2 < R * R) {
          const d = Math.sqrt(d2) + 0.01, f = Math.pow(1 - d / R, 2);
          fx += (dx / d) * f * 5200 + F.vx * f * 3.5; fy += (dy / d) * f * 5200 + F.vy * f * 3.5;
        }
        s.vx += fx * dt; s.vy += fy * dt; s.ox += s.vx * dt; s.oy += s.vy * dt;
        const ol = Math.hypot(s.ox, s.oy), mx = s.len * 1.1; if (ol > mx) { s.ox *= mx / ol; s.oy *= mx / ol; }
        const tx = tx0 + s.ox, ty = ty0 + s.oy;
        const p = buckets[s.ci];
        p.moveTo(s.rx, s.ry); p.quadraticCurveTo(s.rx + Math.cos(s.ang) * s.len * 0.5 + s.ox * 0.2, s.ry + Math.sin(s.ang) * s.len * 0.5 + s.oy * 0.2, tx, ty);
      }
      g.lineCap = 'round';
      g.lineWidth = 2.4; g.globalAlpha = 0.9;
      for (let i = 0; i < buckets.length; i++) { g.strokeStyle = COLS[i]; g.stroke(buckets[i]); }
      // tip highlights
      g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.18; g.lineWidth = 1; g.strokeStyle = '#ffe9c8';
      g.stroke(buckets[4]); g.stroke(buckets[5]);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      // light from top
      const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, 'rgba(255,220,170,0.08)'); lg.addColorStop(0.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.35)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'screen'; glow(g, F.x, F.y, 120, 'rgba(255,170,90,0.16)', 0.4 + warm * 0.6); g.globalCompositeOperation = 'source-over';
      vignette(g, w, h, 0.6);
    });
  });

  /* ================================================================== */
  /* 4. ti_textile — woven structures; the finger reads their rhythm      */
  /* ================================================================== */
  scene('ti_textile', (ctx) => {
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const W = [
      { name: '平纹', pitch: 26, sub: '一上一下 · 均匀细密的“嗒嗒嗒”', f: 2600, period: 1 },
      { name: '斜纹', pitch: 24, sub: '错位斜线 · 带方向的“嗒-嗒嗒”', f: 2000, period: 3 },
      { name: '毛圈', pitch: 30, sub: '一圈圈线环 · 软软的“噗噗”', f: 900, period: 1 },
      { name: '浮纹', pitch: 22, sub: '长浮线组成花纹 · 一段平滑一段颗粒', f: 3200, period: 6 },
    ];
    let wi = 0, wv = 0;
    const F = { x: ctx.w * 0.6, y: ctx.h * 0.45, sp: 0 };
    ctx.shader(`uniform float u_w; uniform vec2 u_f; uniform float u_p; uniform float u_press;
float th(float x){ x=clamp(x,0.,1.); float d2=2.*x-1.; return sqrt(max(0.,1.-d2*d2)); }
vec3 weave(vec2 px){
  vec2 p=px/u_p; vec2 c=floor(p); vec2 f=fract(p);
  float over;
  if(u_w<.5) over=mod(c.x+c.y,2.);
  else if(u_w<1.5) over=step(mod(c.x+c.y,4.),1.5);
  else if(u_w<2.5) over=mod(c.x+c.y,2.);
  else { vec2 m=abs(mod(c,16.)-8.); over=step(m.x+m.y,6.)*step(mod(c.x+c.y*3.,4.),2.5)+ (1.-step(m.x+m.y,6.))*mod(c.x+c.y,2.); }
  float wid=.42;
  float warp=th((f.x-.5)/(2.*wid)+.5)*step(abs(f.x-.5),wid);
  float weft=th((f.y-.5)/(2.*wid)+.5)*step(abs(f.y-.5),wid);
  float bw=over>.5? .9-.25*pow(abs(f.y-.5)*2.,2.) : .45;
  float bf=over>.5? .45 : .9-.25*pow(abs(f.x-.5)*2.,2.);
  float hw=warp*bw, hf=weft*bf;
  float h=max(hw,hf); float isWarp=step(hf,hw);
  float fib=noise(vec2(isWarp>.5?px.y*.9:px.x*.9, isWarp>.5?px.x*.08:px.y*.08));
  h+= (fib-.5)*.08*step(.01,h);
  if(u_w>1.5&&u_w<2.5){ vec2 q=f-.5; float r=length(q); float loop=smoothstep(.07,.0,abs(r-.3))*.9; h=max(h*.6,loop*(.9+.1*sin(atan(q.y,q.x)*9.))); isWarp=loop>h*.6?2.:isWarp; }
  return vec3(h,isWarp,fib);
}
void main(){ vec2 px=gl_FragCoord.xy; float e=1.;
  vec2 f=u_f*u_res; float r=length(px-f);
  px+= (px-f)*-.12*exp(-r*r/9000.)*u_press;
  vec3 w0=weave(px), wx=weave(px+vec2(e,0.)), wy=weave(px+vec2(0.,e));
  vec3 n=normalize(vec3(-(wx.x-w0.x)*3.,-(wy.x-w0.x)*3.,1.));
  vec3 L=normalize(vec3(-.5,.6,.65));
  float dif=max(dot(n,L),0.); float sp=pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),12.);
  vec3 cA=vec3(.62,.50,.36), cB=vec3(.30,.36,.46), cC=vec3(.85,.80,.72);
  vec3 base=w0.y>1.5?cC:(w0.y>.5?cA:cB);
  vec3 col=base*(.15+.9*dif)*(.35+.65*w0.x)+sp*.18;
  col*=.75+.5*w0.z;
  col*=1.-.55*exp(-r*r/5000.)*0.;
  vec2 uv=gl_FragCoord.xy/u_res; col*=1.-.7*pow(length(uv-vec2(.56,.5))*1.15,2.2);
  gl_FragColor=vec4(col,1.); }`, { scale: 0.85, uniforms: { u_w: () => wi, u_f: () => [F.x / ctx.w, 1 - F.y / ctx.h], u_p: () => W[wi].pitch * Math.min(1.5, window.devicePixelRatio || 1) * 0.85, u_press: () => (st.down ? 1 : 0.5) } });
    const C = ctx.canvas2d({ z: 2 }); const g = C.g;
    ambient(A, 'warm');
    const fr = fric(A, 'pink', 2000, 0.8);
    let acc = 0, ticks = [], k = 0;
    ab(ctx, W.map((x) => x.name), (i) => { wi = i; }, 0, W.map((x) => x.sub));
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const T = st.idle() ? { x: w * (0.6 + 0.25 * Math.sin(t * 0.6)), y: h * (0.48 + 0.12 * Math.sin(t * 0.37)) } : ptr;
      const ox = F.x, oy = F.y; const kk = 1 - Math.exp(-dt * 20);
      F.x += (T.x - F.x) * kk; F.y += (T.y - F.y) * kk;
      const d = Math.hypot(F.x - ox, F.y - oy);
      F.sp += (d / Math.max(dt, 1e-3) - F.sp) * Math.min(1, dt * 10);
      const wv = W[wi]; acc += d;
      const v = clamp(F.sp / 1200);
      fr.set(v * 0.03, wv.f * 0.8, 1);
      while (acc > wv.pitch) {
        acc -= wv.pitch; k++;
        let strong = 1;
        if (wv.period === 3) strong = k % 3 === 0 ? 1 : 0.45;
        if (wv.period === 6) strong = (Math.floor(k / 6) % 2) ? 0.15 : 1;
        if (A.ok && v > 0.01) {
          if (wi === 2) A.click({ freq: U.rand(700, 1000), q: 1.2, dur: 0.035, gain: 0.08 * strong + 0.02, noise: 'pink' });
          else A.click({ freq: wv.f * U.rand(0.9, 1.1), q: 4, dur: 0.012, gain: 0.07 * strong + 0.01 });
        }
        ticks.push({ t, s: strong });
        if (strong > 0.8) ctx.haptic(4);
      }
      ticks = ticks.filter((x) => t - x.t < 3);
      C.clear();
      drawFinger(g, F.x, F.y, 30, st.down ? 1 : 0.4, 'rgba(255,230,210,0.22)');
      // rhythm strip (top-right)
      const bx = w - 360, by = 120, bw = 320, bh = 60;
      g.fillStyle = 'rgba(8,8,12,0.55)'; rr(g, bx, by, bw, bh, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
      txt(g, '指尖读到的节奏', bx + 12, by + 18, 11, 'rgba(255,255,255,0.55)');
      for (const x of ticks) { const xx = bx + bw - 10 - (t - x.t) / 3 * (bw - 20); const hh = 6 + x.s * 26; g.fillStyle = `rgba(255,190,150,${0.4 + 0.6 * x.s})`; g.fillRect(xx, by + bh - 8 - hh, 2, hh); }
    });
  });

  /* ================================================================== */
  /* 5. ti_grip — holding a handle under gravity: slip / grip / too sticky */
  /* ================================================================== */
  scene('ti_grip', (ctx) => {
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    const MODES = [
      { name: '光滑打滑', mu: 0.22, sub: '摩擦太小 · 握着也往下溜' },
      { name: '有抓握感', mu: 1.0, sub: '纹理咬住手指 · 拿得稳、想停就停' },
      { name: '过黏', mu: 3.0, sub: '摩擦过高 · 拖皮、难以微调' },
    ];
    let mi = 1;
    const H = { x: 0, y: 0, vx: 0, vy: 0, held: false, rel: 0, slip: 0, stretch: 0 };
    function reset() { H.x = ctx.w * 0.6; H.y = ctx.h * 0.42; H.vx = H.vy = 0; H.held = false; H.slip = 0; }
    ab(ctx, MODES.map((m) => m.name), (i) => { mi = i; reset(); }, 1, MODES.map((m) => m.sub));
    reset();
    ambient(A, 'room');
    const fr = fric(A, 'pink', 1500, 1.2);
    const sq = A.ok ? A.osc('sawtooth', 600, { gain: 0 }) : null;
    let sqF = sq ? A.filter('bandpass', 1400, 8) : null;
    if (sq) { sq.gain.disconnect(); sq.gain.connect(sqF); }
    let grabOff = 0, auto = 0, wasSlip = false;
    const lim = limiter(90);
    on(ctx, 'down', (p) => {
      if (Math.abs(p.x - H.x) < 70 && p.y > H.y - 170 && p.y < H.y + 170) { H.held = true; grabOff = p.y - H.y; if (A.ok) A.click({ freq: mi === 0 ? 3000 : 900, q: 1, dur: 0.04, gain: 0.15, noise: 'pink' }); ctx.haptic(10); }
    });
    on(ctx, 'up', () => { H.held = false; });
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h; const floor = h * 0.86;
      const m = MODES[mi];
      // finger target
      let fx, fy, holding = H.held;
      if (st.idle(3)) { holding = true; auto += dt; fx = w * 0.6 + Math.sin(auto * 0.9) * w * 0.12; fy = h * 0.42 + Math.sin(auto * 1.7) * h * 0.12; if (!H.held) grabOff = 0; }
      else { fx = ptr.x; fy = ptr.y - grabOff; }
      const G = 1400;
      if (holding) {
        // required acceleration to follow finger (spring), limited by friction capacity
        const ax = (fx - H.x) * 260 - H.vx * 30, ay = (fy - H.y) * 260 - H.vy * 30 - G * 0; // grip has to also cancel gravity
        const need = Math.hypot(ax, ay - (-G));
        const cap = m.mu * 2600;
        if (need <= cap) { H.vx += ax * dt; H.vy += ay * dt; H.slip = Math.max(0, H.slip - dt * 4); }
        else { const s = cap / need; H.vx += ax * s * dt; H.vy += (ay * s + G * (1 - s)) * dt; H.slip = Math.min(1, H.slip + dt * 6); }
        H.stretch += ((mi === 2 ? clamp(Math.hypot(fx - H.x, fy - H.y) / 30) : 0) - H.stretch) * dt * 10;
      } else { H.vy += G * dt; H.slip = Math.max(0, H.slip - dt * 3); H.stretch *= 0.9; }
      H.x += H.vx * dt; H.y += H.vy * dt; H.vx *= 0.995;
      if (H.y > floor - 150) { if (H.vy > 300 && A.ok && lim()) { A.thump({ freq: 120, to: 50, dur: 0.2, gain: 0.4 }); ctx.haptic(30); ctx.shake(4, 200); } H.y = floor - 150; H.vy *= -0.25; H.vx *= 0.8; }
      H.x = clamp(H.x, w * 0.3, w * 0.9);
      // too sticky: tiny stick-slip jitter when moving
      if (mi === 2 && holding && Math.hypot(H.vx, H.vy) > 60 && Math.random() < 0.15) { H.x += U.rand(-2, 2); if (A.ok && lim()) A.tone(U.rand(500, 800), { type: 'sawtooth', dur: 0.04, gain: 0.04, filter: 'bandpass', freq: 1200, q: 5 }); }
      const slipping = holding && H.slip > 0.3;
      if (slipping && !wasSlip && A.ok) { A.tone(1400, { type: 'triangle', glide: 700, dur: 0.18, gain: 0.05 }); ctx.haptic([5, 20, 5]); }
      wasSlip = slipping;
      fr.set(slipping ? 0.07 : 0, 2500, 1);
      if (sq) sq.gain.gain.setTargetAtTime(mi === 2 && holding && Math.hypot(H.vx, H.vy) > 80 ? 0.03 : 0, A.now(), 0.03);
      // ----- draw -----
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0c0e14'); bg.addColorStop(1, '#050507');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      glow(g, w * 0.62, h * 0.4, h * 0.6, 'rgba(255,159,128,0.08)');
      // floor
      g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(w * 0.3, floor, w * 0.62, 2);
      // handle
      const hw = 64, hh = 300, x0 = H.x - hw / 2, y0 = H.y - hh / 2;
      const hg = g.createLinearGradient(x0, 0, x0 + hw, 0);
      if (mi === 0) { hg.addColorStop(0, '#1d2533'); hg.addColorStop(0.35, '#a9b8d0'); hg.addColorStop(0.5, '#e8f0ff'); hg.addColorStop(0.7, '#40506a'); hg.addColorStop(1, '#141a24'); }
      else if (mi === 1) { hg.addColorStop(0, '#15151a'); hg.addColorStop(0.4, '#3a3a44'); hg.addColorStop(0.6, '#2c2c34'); hg.addColorStop(1, '#0e0e12'); }
      else { hg.addColorStop(0, '#2a1612'); hg.addColorStop(0.4, '#6a3a2c'); hg.addColorStop(0.6, '#5a2e22'); hg.addColorStop(1, '#1a0c08'); }
      g.fillStyle = hg; rr(g, x0, y0, hw, hh, 26); g.fill();
      g.save(); rr(g, x0, y0, hw, hh, 26); g.clip();
      if (mi === 1) { // knurl / diamond rubber texture
        g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 1.5;
        for (let yy = -hw; yy < hh + hw; yy += 9) { g.beginPath(); g.moveTo(x0, y0 + yy); g.lineTo(x0 + hw, y0 + yy + hw * 0.6); g.stroke(); g.beginPath(); g.moveTo(x0 + hw, y0 + yy); g.lineTo(x0, y0 + yy + hw * 0.6); g.stroke(); }
      } else if (mi === 2) {
        g.fillStyle = 'rgba(255,200,170,0.06)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(x0 + U.noise2(i, 1) * hw, y0 + (i / 40) * hh, 3, 0, TAU); g.fill(); }
      } else { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x0 + hw * 0.42, y0 + 10, 5, hh - 20); }
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; rr(g, x0, y0, hw, hh, 26); g.stroke();
      // fingers wrapping the handle at the grip point
      if (holding) {
        const gy = (st.idle(3) ? H.y : ptr.y - grabOff) + 0;
        const slipOff = clamp(gy - H.y, -120, 120);
        for (let i = 0; i < 4; i++) {
          const yy = H.y + slipOff - 48 + i * 32 + (mi === 2 ? -H.stretch * 6 : 0);
          const fg = g.createLinearGradient(x0 - 30, 0, x0 + hw + 20, 0);
          fg.addColorStop(0, 'rgba(240,190,160,0.95)'); fg.addColorStop(0.6, 'rgba(210,150,120,0.95)'); fg.addColorStop(1, 'rgba(120,70,55,0.9)');
          g.fillStyle = fg; rr(g, x0 - 26, yy - 13 - (mi === 2 ? H.stretch * 3 : 0), hw + 44, 28 + (mi === 2 ? H.stretch * 6 : 0), 14); g.fill();
          g.strokeStyle = 'rgba(80,40,30,0.5)'; g.stroke();
        }
        // thumb
        g.fillStyle = 'rgba(225,170,140,0.95)'; rr(g, x0 - 34, H.y + slipOff - 70, 34, 90, 17); g.fill();
        if (slipping) { g.strokeStyle = 'rgba(255,120,100,0.7)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x0 + hw + 30 + i * 8, H.y - 30); g.lineTo(x0 + hw + 30 + i * 8, H.y + 30); g.stroke(); } txt(g, '打滑！', x0 + hw + 60, H.y + 5, 18, '#ff8a70', 'left', 700); }
      }
      // control meter
      const ctrl = holding ? (1 - H.slip) * (mi === 2 ? 0.6 : 1) : 0;
      const mx = w - 230, my = 150;
      txt(g, '控制感', mx, my - 10, 12, 'rgba(255,255,255,0.6)');
      g.fillStyle = 'rgba(255,255,255,0.08)'; rr(g, mx, my, 180, 8, 4); g.fill();
      g.fillStyle = ctrl > 0.7 ? '#9ff0b4' : ctrl > 0.4 ? '#ffd27a' : '#ff8a70'; rr(g, mx, my, 180 * ctrl, 8, 4); g.fill();
      txt(g, `摩擦系数 μ ≈ ${m.mu.toFixed(1)}`, mx, my + 30, 12, 'rgba(255,255,255,0.45)');
      vignette(g, w, h, 0.5);
    });
  });

  /* ================================================================== */
  /* 6. ti_skin — skin close-up: gentle stroking & affective touch         */
  /* ================================================================== */
  scene('ti_skin', (ctx) => {
    const mode = ctx.params.mode || 'stroke';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const F = { x: ctx.w * 0.6, y: ctx.h * 0.45, sp: 0 };
    let glowV = 0, cold = 0, pleasure = 0;
    ctx.shader(`uniform vec2 u_f; uniform float u_glow; uniform float u_cold;
void main(){ vec2 px=gl_FragCoord.xy; vec2 uv=px/u_res.y; vec2 f=u_f*vec2(u_res.x/u_res.y,1.);
  vec2 q=uv*9.;
  float c1=abs(sin((q.x*.8+q.y*.6+fbm(q*.35)*1.6)*3.14159));
  float c2=abs(sin((q.x*.55-q.y*.85+fbm(q*.35+5.)*1.6)*3.14159));
  float crease=smoothstep(0.,.16,c1)*smoothstep(0.,.16,c2);
  vec2 gq=uv*42.; vec2 id=floor(gq); vec2 o=hash2(id)*.6+.2; float pd=length(fract(gq)-o);
  float pore=smoothstep(.03,.09,pd);
  float tone=fbm(uv*2.5);
  vec3 skin=mix(vec3(.52,.30,.22),vec3(.70,.47,.36),tone);
  vec3 col=skin*(.62+.38*crease)*(.82+.18*pore);
  float r=length(uv-f);
  col+=vec3(.42,.10,.05)*exp(-r*r*7.)*u_glow;
  col=mix(col,col*vec3(.72,.82,1.0)+vec3(0.,.01,.03),u_cold);
  float bump=step(.5,hash(floor(uv*60.)))*u_cold; col+=bump*.03;
  vec2 p=px/u_res; col*=.18+.95*exp(-pow(length((p-vec2(.6,.52))*vec2(1.,1.2)),2.)*2.2);
  gl_FragColor=vec4(col,1.); }`, { scale: 0.75, uniforms: { u_f: () => [F.x / ctx.w, 1 - F.y / ctx.h], u_glow: () => glowV, u_cold: () => cold } });
    const C = ctx.canvas2d({ z: 2 }); const g = C.g;
    let hairs = [];
    function build() { hairs = []; const n = Math.floor(ctx.w * ctx.h / 2600); for (let i = 0; i < n; i++) hairs.push({ x: Math.random() * ctx.w, y: Math.random() * ctx.h, a: 0.5 + U.rand(-0.3, 0.3), l: U.rand(10, 22), ox: 0, oy: 0, vx: 0, vy: 0 }); }
    build(); C.onResize = build;
    ambient(A, 'warm');
    const fr = fric(A, 'pink', 1400, 0.5, 'lowpass');
    const padA = A.ok ? A.osc('sine', A.mtof(57), { gain: 0 }) : null;
    const padB = A.ok ? A.osc('sine', A.mtof(64), { gain: 0 }) : null;
    const padC = A.ok ? A.osc('triangle', A.mtof(69), { gain: 0 }) : null;
    const CM = 38; // px per cm
    let spikes = [], spAcc = 0, bpm = 86, beatT = 0, ecg = [], downs = [], flinch = 0;
    on(ctx, 'down', () => { downs.push(ctx.t); downs = downs.filter((x) => ctx.t - x < 0.6); if (mode === 'affect' && downs.length >= 3) doFlinch(); });
    function doFlinch() {
      if (flinch > 0.5) return; flinch = 1; cold = 1;
      if (A.ok) { A.click({ freq: 2400, q: 2, dur: 0.06, gain: 0.15 }); A.tone(220, { type: 'triangle', dur: 0.15, gain: 0.08, glide: 160 }); }
      ctx.caption('太突然了…轻一点', 1800); ctx.haptic([20, 30, 20]); bpm = Math.min(110, bpm + 18);
    }
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const auto = st.idle(2.5);
      const T = auto ? { x: w * (0.6 + 0.25 * Math.sin(t * 0.28)), y: h * (0.45 + 0.1 * Math.sin(t * 0.17)) } : ptr;
      const ox = F.x, oy = F.y; const k = 1 - Math.exp(-dt * 25);
      F.x += (T.x - F.x) * k; F.y += (T.y - F.y) * k;
      const d = Math.hypot(F.x - ox, F.y - oy);
      F.sp += (d / Math.max(dt, 1e-3) - F.sp) * Math.min(1, dt * 5);
      const cms = F.sp / CM;
      const touching = auto || st.down || (ctx.t - st.last < 0.4);
      // C-tactile afferent tuning: inverted U on log speed, peak ~3 cm/s
      const lv = Math.log10(Math.max(cms, 0.05));
      const fire = touching ? Math.exp(-Math.pow(lv - Math.log10(3), 2) / (2 * 0.42 * 0.42)) * clamp(cms / 0.3) : 0;
      pleasure += (fire - pleasure) * Math.min(1, dt * 3);
      if (mode === 'affect' && cms > 70 && !auto) doFlinch();
      flinch = Math.max(0, flinch - dt * 0.5); cold = Math.max(0, cold - dt * 0.35);
      const gTarget = mode === 'affect' ? (touching ? (st.down ? 1 : 0.6) * (1 - flinch) * (0.4 + 0.6 * pleasure) : 0) : pleasure;
      glowV += (gTarget - glowV) * dt * (mode === 'affect' ? 0.9 : 3);
      fr.set(touching ? clamp(cms / 40) * 0.05 : 0, 900 + clamp(cms / 40) * 1500);
      if (padA) { const pv = mode === 'affect' ? glowV : pleasure; const tt = A.now(); padA.gain.gain.setTargetAtTime(0.035 * pv, tt, 0.3); padB.gain.gain.setTargetAtTime(0.025 * pv, tt, 0.3); padC.gain.gain.setTargetAtTime(0.012 * pv, tt, 0.4); }
      // hairs
      const R = 70;
      for (const hr of hairs) {
        const dx = hr.x - F.x, dy = hr.y - F.y, dd = dx * dx + dy * dy;
        let fx = -hr.ox * 120 - hr.vx * 10, fy = -hr.oy * 120 - hr.vy * 10;
        if (dd < R * R && touching) { const dl = Math.sqrt(dd) + 0.1, f = Math.pow(1 - dl / R, 2); fx += (dx / dl) * f * 3000 + (F.x - ox) / Math.max(dt, 1e-3) * f * 4; fy += (dy / dl) * f * 3000 + (F.y - oy) / Math.max(dt, 1e-3) * f * 4; }
        hr.vx += fx * dt; hr.vy += fy * dt; hr.ox += hr.vx * dt; hr.oy += hr.vy * dt;
      }
      C.clear();
      g.lineCap = 'round'; g.strokeStyle = 'rgba(255,220,170,0.28)'; g.lineWidth = 0.9;
      g.beginPath();
      const stand = 1 - cold * 0.7;
      for (const hr of hairs) { const l = hr.l * stand; g.moveTo(hr.x, hr.y); g.lineTo(hr.x + Math.cos(hr.a) * l + hr.ox, hr.y + Math.sin(hr.a) * l + hr.oy); }
      g.stroke();
      // contact
      g.globalCompositeOperation = 'screen';
      glow(g, F.x, F.y, 90, mode === 'affect' ? 'rgba(255,150,90,0.25)' : `rgba(255,170,120,${0.08 + 0.25 * pleasure})`);
      g.globalCompositeOperation = 'source-over';
      if (touching) { g.strokeStyle = 'rgba(255,240,225,0.25)'; g.lineWidth = 1; g.beginPath(); g.ellipse(F.x, F.y, 26, 32, 0.4, 0, TAU); g.stroke(); }
      const px = w - 380, py = 112, pw = 340, ph = 170;
      g.fillStyle = 'rgba(8,6,6,0.55)'; rr(g, px, py, pw, ph, 14); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.08)'; g.stroke();
      if (mode === 'stroke') {
        // tuning curve
        txt(g, 'C 触觉纤维放电 vs 抚摸速度', px + 14, py + 22, 12, 'rgba(255,255,255,0.7)', 'left', 600);
        const gx = px + 20, gy = py + 130, gw = pw - 40, gh = 86;
        const X = (cm) => gx + (Math.log10(cm) - Math.log10(0.3)) / 2 * gw;
        g.fillStyle = 'rgba(255,170,120,0.1)'; g.fillRect(X(1), gy - gh, X(10) - X(1), gh);
        g.strokeStyle = 'rgba(255,190,150,0.9)'; g.lineWidth = 2; g.beginPath();
        for (let i = 0; i <= 60; i++) { const lv2 = Math.log10(0.3) + i / 60 * 2; const y = Math.exp(-Math.pow(lv2 - Math.log10(3), 2) / (2 * 0.42 * 0.42)); const xx = gx + i / 60 * gw; i ? g.lineTo(xx, gy - y * gh) : g.moveTo(xx, gy - y * gh); }
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + gw, gy); g.stroke();
        [0.3, 1, 3, 10, 30].forEach((c) => txt(g, String(c), X(c), gy + 14, 10, 'rgba(255,255,255,0.45)', 'center'));
        txt(g, 'cm/s', gx + gw, gy + 26, 10, 'rgba(255,255,255,0.35)', 'right');
        txt(g, '最舒服 1–10', X(3.2), gy - gh + 12, 10, 'rgba(255,200,170,0.75)', 'center');
        if (touching) { const xx = clamp(X(Math.max(0.3, cms)), gx, gx + gw); const yy = gy - fire * gh; g.fillStyle = '#fff'; g.beginPath(); g.arc(xx, yy, 5, 0, TAU); g.fill(); glow(g, xx, yy, 18, 'rgba(255,200,160,0.6)'); }
        txt(g, touching ? `${cms.toFixed(1)} cm/s` : '—', px + pw - 14, py + 22, 12, '#ffd2b8', 'right', 600);
        // spikes → soft ticks
        spAcc += fire * 38 * dt;
        while (spAcc > 1) { spAcc -= 1; spikes.push(t); if (A.ok) A.click({ freq: 1600 + Math.random() * 600, q: 3, dur: 0.006, gain: 0.035 }); }
        spikes = spikes.filter((s) => t - s < 2.5);
        const sy = py + ph + 14;
        g.fillStyle = 'rgba(8,6,6,0.45)'; rr(g, px, sy, pw, 30, 10); g.fill();
        g.fillStyle = 'rgba(255,200,170,0.85)'; for (const s of spikes) g.fillRect(px + pw - 10 - (t - s) / 2.5 * (pw - 20), sy + 7, 1.5, 16);
      } else {
        // heart / calm panel
        const target = touching && flinch < 0.2 ? 64 + 22 * (1 - glowV) : 86 + flinch * 20;
        bpm += (target - bpm) * dt * 0.25;
        beatT += dt * bpm / 60;
        if (beatT >= 1) { beatT -= 1; if (A.ok) { A.thump({ freq: 75, to: 40, dur: 0.14, gain: 0.22, click: false }); A.thump({ when: 0.17, freq: 65, to: 38, dur: 0.12, gain: 0.14, click: false }); } }
        const ph2 = beatT;
        const yv = ph2 < 0.08 ? Math.sin(ph2 / 0.08 * Math.PI) * 1 : ph2 < 0.14 ? -Math.sin((ph2 - 0.08) / 0.06 * Math.PI) * 0.35 : ph2 > 0.35 && ph2 < 0.5 ? Math.sin((ph2 - 0.35) / 0.15 * Math.PI) * 0.18 : 0;
        ecg.push(yv); if (ecg.length > 200) ecg.shift();
        txt(g, '心率', px + 16, py + 26, 12, 'rgba(255,255,255,0.6)');
        txt(g, String(Math.round(bpm)), px + 16, py + 70, 40, bpm > 80 ? '#ffb4a0' : '#ffe0c8', 'left', 300);
        txt(g, 'bpm', px + 16 + 60, py + 70, 12, 'rgba(255,255,255,0.4)');
        const hs = 1 + (ph2 < 0.12 ? 0.18 * Math.sin(ph2 / 0.12 * Math.PI) : 0);
        g.save(); g.translate(px + pw - 40, py + 34); g.scale(hs, hs); g.fillStyle = bpm > 80 ? '#ff7c6a' : '#ffb08a';
        g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-14, -4, -8, -16, 0, -8); g.bezierCurveTo(8, -16, 14, -4, 0, 6); g.fill(); g.restore();
        g.strokeStyle = bpm > 80 ? 'rgba(255,140,120,0.9)' : 'rgba(255,210,180,0.9)'; g.lineWidth = 1.6; g.beginPath();
        for (let i = 0; i < ecg.length; i++) { const xx = px + 14 + i / 200 * (pw - 28), yy = py + 128 - ecg[i] * 34; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
        g.stroke();
        txt(g, flinch > 0.3 ? '紧张 · 退缩' : glowV > 0.5 ? '被安抚 · 放松' : touching ? '慢慢放松…' : '等待一个温柔的触碰', px + pw - 16, py + 70, 12, 'rgba(255,255,255,0.6)', 'right');
      }
    });
  });


  /* ================================================================== */
  /* 7. ti_softbody — softness / compliance / elasticity / squishiness    */
  /* ================================================================== */
  scene('ti_softbody', (ctx) => {
    const preset = ctx.params.preset || 'softness';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, preset === 'elastic' ? 'room' : 'warm');
    const fr = fric(A, 'pink', 650, 0.7, 'lowpass');
    const lim = limiter(70);
    let mode = 0;

    if (preset === 'squishy') {
      const N = 36;
      const nodes = [];
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * TAU;
        nodes.push({ ang, r: 1, vr: 0, rest: 1, dtOff: 0 });
      }
      const bubbles = Array.from({ length: 22 }, (_, i) => ({
        a: (i * 2.399) % TAU, d: 0.18 + (i % 7) * 0.095, s: 2.5 + (i % 4) * 1.6, ph: i * 0.7
      }));
      ab(ctx, ['慢回弹捏捏乐', '橡皮泥 (留印不回弹)'], (i) => {
        mode = i;
        if (i === 0) nodes.forEach((n) => { n.rest = 1; });
      }, 0, ['怎么揉捏变形，松手缓缓鼓回圆润原状', '柔软可塑但不回弹，留下清晰指印']);
      const resetBtn = button(ctx, '揉圆重置', 'top:134px;right:24px', () => {
        nodes.forEach((n) => { n.rest = 1; n.vr = 0; });
        if (A.ok) A.tone(240, { type: 'sine', glide: 420, dur: 0.18, gain: 0.12 });
        ctx.caption('已揉圆', 1000);
      });
      let pinchX = 0, pinchY = 0, wasDown = false;
      on(ctx, 'down', () => {
        if (A.ok) {
          A.thump({ freq: 115, to: 52, dur: 0.16, gain: 0.28, click: false });
          A.click({ freq: 520, q: 0.7, dur: 0.06, gain: 0.1, noise: 'pink', filter: 'lowpass' });
        }
        ctx.haptic(12);
      });
      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h;
        const cx = w * 0.56, cy = h * 0.50;
        const baseR = Math.min(138, Math.min(w, h) * 0.22);
        const auto = st.idle(2.6);
        let fx = ptr.x, fy = ptr.y, pressing = st.down;
        if (auto) {
          const cyc = (t * 0.55) % 2;
          const angA = Math.floor(t * 0.275) * 1.7 + 0.4;
          const push = cyc < 1.1 ? Math.sin((cyc / 1.1) * Math.PI) : 0;
          fx = cx + Math.cos(angA) * baseR * (1.28 - push * 0.52);
          fy = cy + Math.sin(angA) * baseR * (1.28 - push * 0.52);
          pressing = push > 0.12;
        }
        pinchX += (fx - pinchX) * Math.min(1, dt * 20);
        pinchY += (fy - pinchY) * Math.min(1, dt * 20);

        // Compute soft-body radial forces + volume conservation
        let sumR = 0, totalDent = 0;
        for (let i = 0; i < N; i++) {
          const n = nodes[i];
          const px = cx + Math.cos(n.ang) * baseR * n.r;
          const py = cy + Math.sin(n.ang) * baseR * n.r;
          const dx = px - pinchX, dy = py - pinchY;
          const dist = Math.hypot(dx, dy);
          const fRad = pressing ? baseR * 0.56 : baseR * 0.34;
          let force = (n.rest - n.r) * (mode === 0 ? 18 : 26) - n.vr * (mode === 0 ? 5.2 : 9.5);
          // Neighbor coupling
          const prev = nodes[(i - 1 + N) % N], next = nodes[(i + 1) % N];
          force += ((prev.r + next.r) * 0.5 - n.r) * 110;
          if (dist < fRad && (pressing || !auto)) {
            const p = (1 - dist / fRad) * (pressing ? 1 : 0.35);
            const pushIn = ((pinchX - cx) * Math.cos(n.ang) + (pinchY - cy) * Math.sin(n.ang)) / baseR;
            const inward = dist < baseR * 0.85 ? -p * p * (pressing ? 28 : 8) : 0;
            force += inward * (pushIn > -0.2 ? 1 : 0.4);
            totalDent += p;
            if (mode === 1 && pressing && p > 0.15) {
              n.rest = clamp(lerp(n.rest, n.r, dt * 5.5), 0.52, 1.32);
            }
          }
          n.vr += force * dt;
          sumR += n.r;
        }
        const avgR = sumR / N;
        const bulge = (1 - avgR) * (mode === 0 ? 22 : 14);
        for (let i = 0; i < N; i++) {
          const n = nodes[i];
          n.vr += bulge * dt;
          n.r = clamp(n.r + n.vr * dt, 0.48, 1.38);
        }
        const velMag = nodes.reduce((s, n) => s + Math.abs(n.vr), 0) / N;
        fr.set(clamp(velMag * 0.14, 0, 0.09), clamp(380 + velMag * 900, 120, 2600), 0.7);
        if (!pressing && wasDown && mode === 0 && A.ok && lim()) {
          A.tone(165, { type: 'sine', glide: 235, dur: 0.25, gain: 0.08 });
        }
        wasDown = pressing;
        resetBtn.style.opacity = mode === 1 ? '1' : '0.45';

        // Render
        const bg = g.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.75);
        bg.addColorStop(0, mode === 0 ? '#241822' : '#231b16');
        bg.addColorStop(1, '#09070c');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        glow(g, cx, cy + 18, baseR * 1.65, mode === 0 ? 'rgba(255,170,190,0.14)' : 'rgba(225,165,120,0.13)');

        // Soft drop shadow
        g.save();
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.beginPath();
        g.ellipse(cx, cy + baseR * 0.92, baseR * 0.95, baseR * 0.26, 0, 0, TAU);
        g.fill();
        g.restore();

        // Build smooth closed spline of blob
        const pts = nodes.map((n) => ({ x: cx + Math.cos(n.ang) * baseR * n.r, y: cy + Math.sin(n.ang) * baseR * n.r }));
        const traceBlob = () => {
          g.beginPath();
          for (let i = 0; i < N; i++) {
            const p0 = pts[i], p1 = pts[(i + 1) % N];
            const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5;
            if (i === 0) {
              const prev = pts[N - 1];
              g.moveTo((prev.x + p0.x) * 0.5, (prev.y + p0.y) * 0.5);
            }
            g.quadraticCurveTo(p0.x, p0.y, mx, my);
          }
          g.closePath();
        };

        // Main jelly / clay body
        traceBlob();
        const bodyGr = g.createRadialGradient(cx - baseR * 0.28, cy - baseR * 0.32, baseR * 0.08, cx, cy, baseR * 1.25);
        if (mode === 0) {
          bodyGr.addColorStop(0, '#ffe8ef');
          bodyGr.addColorStop(0.32, '#ffb7c8');
          bodyGr.addColorStop(0.72, '#d86d8a');
          bodyGr.addColorStop(1, '#5e233b');
        } else {
          bodyGr.addColorStop(0, '#f3d8bc');
          bodyGr.addColorStop(0.38, '#d49a6a');
          bodyGr.addColorStop(0.78, '#8d5634');
          bodyGr.addColorStop(1, '#3d2112');
        }
        g.fillStyle = bodyGr; g.fill();

        // Clipped interior bubbles & specular highlight
        g.save();
        traceBlob(); g.clip();
        if (mode === 0) {
          for (const b of bubbles) {
            const idx = Math.floor(((b.a / TAU) * N + N) % N);
            const rrScale = nodes[idx].r;
            const bx = cx + Math.cos(b.a + Math.sin(t * 0.6 + b.ph) * 0.05) * baseR * b.d * rrScale;
            const by = cy + Math.sin(b.a + Math.cos(t * 0.5 + b.ph) * 0.05) * baseR * b.d * rrScale;
            g.fillStyle = 'rgba(255,250,252,0.28)';
            g.beginPath(); g.arc(bx, by, b.s, 0, TAU); g.fill();
          }
          // Glossy crescent sheen
          g.fillStyle = 'rgba(255,255,255,0.34)';
          g.beginPath(); g.ellipse(cx - baseR * 0.32, cy - baseR * 0.36, baseR * 0.3, baseR * 0.13, -0.55, 0, TAU); g.fill();
        } else {
          // Matte clay tactile grain highlight
          g.fillStyle = 'rgba(255,235,210,0.14)';
          g.beginPath(); g.ellipse(cx - baseR * 0.28, cy - baseR * 0.32, baseR * 0.42, baseR * 0.22, -0.45, 0, TAU); g.fill();
        }
        if (pressing) {
          glow(g, pinchX, pinchY, baseR * 0.42, 'rgba(30,8,16,0.38)');
        }
        g.restore();

        traceBlob();
        g.strokeStyle = mode === 0 ? 'rgba(255,230,240,0.45)' : 'rgba(255,215,175,0.26)';
        g.lineWidth = 2; g.stroke();

        // Telemetry badge
        const defPct = clamp(Math.round(nodes.reduce((s, n) => s + Math.abs(1 - n.r), 0) / N * 320), 0, 100);
        const px = w - 260, py = 186;
        g.fillStyle = 'rgba(10,8,14,0.52)'; rr(g, px, py, 232, 76, 12); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
        txt(g, mode === 0 ? '慢回弹软体 · 变形度' : '塑性橡皮泥 · 留印深度', px + 14, py + 24, 12, 'rgba(255,255,255,0.65)');
        txt(g, `${defPct}%`, px + 218, py + 24, 13, '#ffb9ca', 'right', 600);
        g.fillStyle = 'rgba(255,255,255,0.1)'; rr(g, px + 14, py + 40, 204, 8, 4); g.fill();
        g.fillStyle = mode === 0 ? '#ff9db8' : '#e0a470'; rr(g, px + 14, py + 40, 204 * (defPct / 100), 8, 4); g.fill();
        txt(g, mode === 0 ? '松手后体积守恒缓缓鼓回' : '可反复捏塑 · 不会自行弹回', px + 14, py + 64, 11, 'rgba(255,255,255,0.42)');

        drawFinger(g, pinchX, pinchY, pressing ? 28 : 22, pressing ? 1 : 0.35);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    // Pad presets: softness (S235), compliance (S236), elastic (S237)
    const PAD_CFG = {
      softness: {
        labels: ['真实柔软', '看起来软 · 实际硬顶'],
        subs: ['轻压即温和让步，减少硬顶感', '视觉同样蓬松，按下却像石头般反顶'],
        colTop: ['#f6d9c8', '#e6b8a2'], colDeep: ['#6b4238', '#2a1816'],
      },
      compliance: {
        labels: ['有支撑贴合', '毫无支撑 (塌陷)', '刚硬不贴合'],
        subs: ['顺着轮廓包裹，同时托住重量', '一按直接塌到底板，没有承托', '硬直表面只顶住一点，四周悬空'],
        colTop: ['#e2a988', '#c4815d'], colDeep: ['#593122', '#22100b'],
      },
      elastic: {
        labels: ['恰到好处 Q弹', '慢回弹 (粘滞)', '过猛乱弹'],
        subs: ['松手利落回弹，一次轻盈归位', '阻力偏重，缓缓蠕动回原形', '阻尼不足，剧烈晃动难以停稳'],
        colTop: ['#ff9c8a', '#e66c65'], colDeep: ['#6e2432', '#290b14'],
      },
    }[preset];

    const M = 64;
    const yOff = new Float32Array(M), yVel = new Float32Array(M);
    const waveHist = [];
    let hardRing = 0, wasPress = false, peakDepth = 0;

    ab(ctx, PAD_CFG.labels, (i) => {
      mode = i;
      yOff.fill(0); yVel.fill(0); waveHist.length = 0;
    }, 0, PAD_CFG.subs);

    on(ctx, 'down', () => {
      if (!A.ok) return;
      if (preset === 'softness' && mode === 1) {
        A.click({ freq: 2400, q: 3.5, dur: 0.022, gain: 0.36 });
        A.tone(520, { type: 'triangle', dur: 0.04, gain: 0.12 });
        hardRing = 1; ctx.haptic(8);
        ctx.caption('咚！视觉很软，摸着却硬顶', 1400);
      } else if (preset === 'compliance' && mode === 2) {
        A.click({ freq: 1900, q: 2.5, dur: 0.025, gain: 0.25 });
        hardRing = 1; ctx.haptic(6);
      } else {
        A.thump({ freq: preset === 'elastic' ? 140 : 105, to: 48, dur: 0.16, gain: 0.3, click: false });
        ctx.haptic(12);
      }
    });

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const cx = w * 0.56, padW = Math.min(540, w * 0.58), padH = 150;
      const x0 = cx - padW * 0.5, topY = h * 0.50;
      const auto = st.idle(2.6);
      let fx = ptr.x, fy = ptr.y, pressing = st.down;

      if (auto) {
        if (preset === 'elastic') {
          const cyc = t % 2.4;
          fx = cx + Math.sin(t * 0.4) * padW * 0.12;
          if (cyc < 0.75) {
            const p = U.easeInOut(cyc / 0.75);
            fy = topY - 40 + p * 120; pressing = p > 0.25;
          } else {
            fy = topY - 68; pressing = false;
          }
        } else {
          const cyc = (t * 0.55) % 2;
          const p = cyc < 1.3 ? Math.sin((cyc / 1.3) * Math.PI) : 0;
          fx = cx + Math.sin(t * 0.5) * padW * 0.2;
          fy = topY - 36 + p * 110;
          pressing = p > 0.15;
        }
      }

      const normX = clamp((fx - x0) / padW, 0, 1);
      const rawPen = pressing ? clamp((fy - (topY - 26)) / 135, 0.25, 1) : (Math.abs(fx - cx) < padW * 0.55 && fy > topY - 12 ? clamp((fy - (topY - 12)) / 135, 0, 0.65) : 0);

      // Physics parameters per preset & mode
      let maxDepth = 88, spread = 0.16, K = 150, damp = 14, couple = 260;
      if (preset === 'softness') {
        if (mode === 0) { maxDepth = 86; spread = 0.20; K = 110; damp = 13; }
        else { maxDepth = 4; spread = 0.06; K = 900; damp = 30; }
      } else if (preset === 'compliance') {
        if (mode === 0) { maxDepth = 76; spread = 0.15; K = 130; damp = 16; couple = 140; }
        else if (mode === 1) { maxDepth = 134; spread = 0.34; K = 18; damp = 9; couple = 80; }
        else { maxDepth = 8; spread = 0.08; K = 750; damp = 28; couple = 400; }
      } else if (preset === 'elastic') {
        if (mode === 0) { maxDepth = 96; spread = 0.18; K = 360; damp = 12.5; couple = 340; }
        else if (mode === 1) { maxDepth = 96; spread = 0.20; K = 28; damp = 12; couple = 160; }
        else { maxDepth = 98; spread = 0.18; K = 520; damp = 2.1; couple = 380; }
      }

      // Trigger release audio for elasticity
      if (wasPress && !pressing && peakDepth > 22 && A.ok && lim()) {
        if (preset === 'elastic') {
          if (mode === 0) {
            A.tone(155, { type: 'sine', glide: 330, glideTime: 0.14, dur: 0.22, gain: 0.16 });
            A.thump({ freq: 170, to: 85, dur: 0.1, gain: 0.22, click: false });
          } else if (mode === 1) {
            A.click({ freq: 480, q: 0.6, dur: 0.16, gain: 0.06, noise: 'pink', filter: 'lowpass' });
          } else {
            A.tone(210, { type: 'triangle', glide: 480, glideTime: 0.09, dur: 0.38, gain: 0.14 });
            A.tone(310, { when: 0.12, type: 'sine', glide: 190, dur: 0.3, gain: 0.1 });
          }
          ctx.haptic(mode === 1 ? 6 : 14);
        }
      }
      if (pressing && !wasPress && auto && preset === 'softness' && mode === 1 && A.ok && lim()) {
        A.click({ freq: 2400, q: 3.5, dur: 0.02, gain: 0.16 }); hardRing = 0.9;
      }
      wasPress = pressing;

      let centerDisp = 0, velSum = 0;
      const idxF = clamp(Math.round(normX * (M - 1)), 0, M - 1);
      for (let i = 0; i < M; i++) {
        const u = i / (M - 1);
        const edgeFade = Math.sin(u * Math.PI);
        const d = (u - normX) / spread;
        const target = pressing ? Math.exp(-d * d) * rawPen * maxDepth * edgeFade : 0;
        const left = i > 0 ? yOff[i - 1] : 0, right = i < M - 1 ? yOff[i + 1] : 0;
        let acc = -yOff[i] * K - yVel[i] * damp + ((left + right) * 0.5 - yOff[i]) * couple;
        if (pressing && target > yOff[i]) {
          acc += (target - yOff[i]) * (preset === 'compliance' && mode === 1 ? 180 : 620);
        }
        yVel[i] += acc * dt;
        yOff[i] += yVel[i] * dt;
        yOff[i] = clamp(yOff[i], -68, padH - 12);
        velSum += Math.abs(yVel[i]);
      }
      centerDisp = yOff[idxF];
      peakDepth = pressing ? Math.max(peakDepth, centerDisp) : peakDepth * 0.9;
      hardRing = Math.max(0, hardRing - dt * 2.5);
      waveHist.push(yOff[Math.floor(M * 0.5)]);
      if (waveHist.length > 180) waveHist.shift();
      fr.set(clamp(velSum / (M * 1800), 0, 0.07), clamp(420 + velSum * 0.4, 200, 1800), 0.7);

      // ----- Render -----
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#120d14'); bg.addColorStop(1, '#070509');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      glow(g, cx, topY + 20, padW * 0.7, 'rgba(255,160,130,0.11)');

      // Rigid floor plate under cushion
      const botY = topY + padH;
      g.fillStyle = 'rgba(255,255,255,0.06)';
      rr(g, x0 - 24, botY, padW + 48, 12, 6); g.fill();
      if (preset === 'compliance' && mode === 1 && centerDisp > padH - 35) {
        txt(g, '已触底硬板 · 失去支撑', cx, botY + 34, 13, '#ff8d78', 'center', 600);
      }

      // Cushion body shape
      g.beginPath();
      g.moveTo(x0, botY);
      g.lineTo(x0, topY + 22);
      for (let i = 0; i < M; i++) {
        const u = i / (M - 1);
        const arch = Math.sin(u * Math.PI) * 18;
        g.lineTo(x0 + u * padW, topY - arch + yOff[i]);
      }
      g.lineTo(x0 + padW, botY);
      g.closePath();
      const pg = g.createLinearGradient(0, topY - 24, 0, botY);
      pg.addColorStop(0, PAD_CFG.colTop[0]);
      pg.addColorStop(0.28, PAD_CFG.colTop[1]);
      pg.addColorStop(0.78, PAD_CFG.colDeep[0]);
      pg.addColorStop(1, PAD_CFG.colDeep[1]);
      g.fillStyle = pg; g.fill();

      // Internal plush contour ribs
      g.save(); g.clip();
      for (let r = 1; r <= 4; r++) {
        const frac = r / 5;
        g.beginPath();
        for (let i = 0; i < M; i++) {
          const u = i / (M - 1);
          const arch = Math.sin(u * Math.PI) * 18;
          const yy = lerp(topY - arch + yOff[i], botY, frac);
          i ? g.lineTo(x0 + u * padW, yy) : g.moveTo(x0 + u * padW, yy);
        }
        g.strokeStyle = `rgba(255,235,220,${0.14 - frac * 0.08})`;
        g.lineWidth = 1.4; g.stroke();
      }
      g.restore();

      // Top highlight rim
      g.beginPath();
      for (let i = 0; i < M; i++) {
        const u = i / (M - 1);
        const arch = Math.sin(u * Math.PI) * 18;
        const px2 = x0 + u * padW, py2 = topY - arch + yOff[i];
        i ? g.lineTo(px2, py2) : g.moveTo(px2, py2);
      }
      g.strokeStyle = 'rgba(255,245,235,0.55)'; g.lineWidth = 2.4; g.stroke();

      // Compliance contact arc & support arrows
      const contactX = clamp(fx, x0 + 36, x0 + padW - 36);
      const surfY = topY - Math.sin(normX * Math.PI) * 18 + centerDisp;
      const fingerY = pressing ? Math.min(fy, surfY - (preset === 'softness' && mode === 1 ? 26 : 16)) : Math.min(fy, surfY - 26);

      if (preset === 'compliance' && pressing) {
        if (mode === 0) {
          // Glowing cradle contour & balanced upward support arrows
          g.strokeStyle = '#ffd699'; g.lineWidth = 3;
          g.beginPath(); g.arc(contactX, fingerY, 34, 0.25, Math.PI - 0.25); g.stroke();
          for (let k = -2; k <= 2; k++) {
            const ax = contactX + k * 20, ay = surfY + 26 + Math.abs(k) * 4;
            g.strokeStyle = 'rgba(155,240,185,0.75)'; g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(ax, ay + 16); g.lineTo(ax, ay); g.moveTo(ax - 4, ay + 5); g.lineTo(ax, ay); g.lineTo(ax + 4, ay + 5); g.stroke();
          }
          txt(g, '贴合包裹 + 均匀承托', contactX, surfY + 62, 12, '#a8f0c0', 'center', 600);
        } else if (mode === 2) {
          // Air gaps on sides + red hot point
          txt(g, '空隙', contactX - 48, surfY - 6, 11, 'rgba(255,150,130,0.7)', 'center');
          txt(g, '空隙', contactX + 48, surfY - 6, 11, 'rgba(255,150,130,0.7)', 'center');
          glow(g, contactX, surfY, 26, 'rgba(255,80,70,0.65)');
          txt(g, '单点硌手 · 不贴合', contactX, surfY + 34, 12, '#ff8d78', 'center', 600);
        }
      }

      if (hardRing > 0.01) {
        g.strokeStyle = `rgba(255,110,95,${hardRing * 0.8})`; g.lineWidth = 2.5;
        g.beginPath(); g.arc(contactX, surfY, 20 + (1 - hardRing) * 55, 0, TAU); g.stroke();
      }

      // Pressing palm / fingertip orb
      const orbR = preset === 'compliance' ? 30 : 24;
      const og = g.createRadialGradient(contactX - 6, fingerY - 8, 2, contactX, fingerY, orbR);
      og.addColorStop(0, '#ffe6d8'); og.addColorStop(0.7, '#d89b82'); og.addColorStop(1, '#7a4538');
      g.fillStyle = og; g.beginPath(); g.arc(contactX, fingerY, orbR, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.4; g.stroke();

      // Right-top live telemetry card
      const px = w - 296, py = 124, pw = 264, ph = preset === 'elastic' ? 136 : 96;
      g.fillStyle = 'rgba(10,8,14,0.58)'; rr(g, px, py, pw, ph, 14); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
      if (preset === 'elastic') {
        txt(g, '回弹位移曲线', px + 14, py + 22, 12, 'rgba(255,255,255,0.7)', 'left', 600);
        txt(g, mode === 0 ? '阻尼适中' : mode === 1 ? '过阻尼' : '欠阻尼', px + pw - 14, py + 22, 11, '#ffaf9c', 'right');
        const midY = py + 76;
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(px + 14, midY); g.lineTo(px + pw - 14, midY); g.stroke(); g.setLineDash([]);
        g.strokeStyle = '#ff9c8a'; g.lineWidth = 2; g.beginPath();
        for (let i = 0; i < waveHist.length; i++) {
          const wx = px + 14 + (i / 180) * (pw - 28);
          const wy = midY + clamp(waveHist[i] * 0.45, -36, 44);
          i ? g.lineTo(wx, wy) : g.moveTo(wx, wy);
        }
        g.stroke();
      } else {
        const yieldPct = clamp(Math.round(Math.max(0, centerDisp) / 86 * 100), 0, 100);
        const resistPct = pressing ? (preset === 'softness' && mode === 1 ? 96 : preset === 'compliance' && mode === 2 ? 92 : clamp(Math.round(20 + yieldPct * 0.45), 10, 80)) : 0;
        txt(g, '表面让步深度', px + 14, py + 24, 11, 'rgba(255,255,255,0.6)');
        txt(g, `${yieldPct}%`, px + pw - 14, py + 24, 12, '#ffd6b8', 'right', 600);
        g.fillStyle = 'rgba(255,255,255,0.08)'; rr(g, px + 14, py + 32, pw - 28, 7, 4); g.fill();
        g.fillStyle = '#ffbe98'; rr(g, px + 14, py + 32, (pw - 28) * yieldPct / 100, 7, 4); g.fill();
        txt(g, '指尖硬顶反力', px + 14, py + 64, 11, 'rgba(255,255,255,0.6)');
        txt(g, `${resistPct}%`, px + pw - 14, py + 64, 12, resistPct > 75 ? '#ff7a6b' : '#9be8b8', 'right', 600);
        g.fillStyle = 'rgba(255,255,255,0.08)'; rr(g, px + 14, py + 72, pw - 28, 7, 4); g.fill();
        g.fillStyle = resistPct > 75 ? '#ff7a6b' : '#9be8b8'; rr(g, px + 14, py + 72, (pw - 28) * resistPct / 100, 7, 4); g.fill();
      }
      vignette(g, w, h, 0.55);
    });
  });

  /* ================================================================== */
  /* 8. ti_envelop — enveloping touch: warm contoured embrace             */
  /* ================================================================== */
  scene('ti_envelop', (ctx) => {
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    let mode = 0, hug = 0.75, breathPh = 0;
    ab(ctx, ['稳固包裹', '悬空失靠'], (i) => { mode = i; }, 0, [
      '柔软贴合轮廓 · 边界清楚、支撑沉稳',
      '四周空旷无靠 · 边缘漂浮缺乏安定感'
    ]);
    ambient(A, 'warm');
    const pad1 = A.ok ? A.osc('sine', A.mtof(48), { gain: 0, attack: 1.5 }) : null;
    const pad2 = A.ok ? A.osc('sine', A.mtof(55), { gain: 0, attack: 2 }) : null;
    const rustle = fric(A, 'brown', 280, 0.6, 'lowpass');

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const cx = w * 0.56, cy = h * 0.49;
      const auto = st.idle(2.5);
      const distNorm = auto ? 0.25 : clamp(Math.hypot(ptr.x - cx, ptr.y - cy) / (Math.min(w, h) * 0.42), 0, 1);
      const targetHug = mode === 0 ? clamp(0.65 + (st.down ? 0.35 : (1 - distNorm) * 0.3), 0.55, 1) : 0.05;
      hug += (targetHug - hug) * Math.min(1, dt * 2.4);

      const bpmRate = lerp(0.28, 0.145, hug); // calm 8.7 breaths/min when enveloped
      breathPh += dt * bpmRate * TAU;
      const br = Math.sin(breathPh) * 0.5 + 0.5;

      if (pad1 && A.ok) {
        const now = A.now();
        pad1.gain.gain.setTargetAtTime(0.032 * hug * (0.85 + 0.15 * br), now, 0.25);
        pad2.gain.gain.setTargetAtTime(0.02 * hug * (0.8 + 0.2 * br), now, 0.25);
      }
      rustle.set(mode === 0 ? 0.03 + 0.025 * Math.abs(Math.cos(breathPh)) * hug : 0.012, mode === 0 ? 220 + br * 90 : 950, 0.6);

      // Background
      const bg = g.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.78);
      if (mode === 0) { bg.addColorStop(0, '#2a1816'); bg.addColorStop(0.6, '#140b0e'); bg.addColorStop(1, '#080508'); }
      else { bg.addColorStop(0, '#101622'); bg.addColorStop(0.6, '#090c14'); bg.addColorStop(1, '#040508'); }
      g.fillStyle = bg; g.fillRect(0, 0, w, h);

      const coreR = Math.min(w, h) * 0.13 * (1 + br * 0.07);
      const jitterX = mode === 1 ? Math.sin(t * 7.3) * 4 + Math.cos(t * 11.1) * 2.5 : 0;
      const jitterY = mode === 1 ? Math.cos(t * 6.5) * 4 + Math.sin(t * 9.7) * 2.5 : 0;

      // Concentric quilted weighted-blanket folds curving inward around the core
      const layers = 5;
      for (let L = layers - 1; L >= 0; L--) {
        const gap = lerp(215 + L * 44, coreR + 12 + L * 28, hug);
        const segs = 48;
        g.beginPath();
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * TAU;
          const puff = Math.sin(a * 6 + L * 0.9 + t * 0.25) * (10 + L * 3) + Math.cos(a * 3 - t * 0.18) * 6;
          const rad = gap + puff + br * 8 * hug;
          const x = cx + Math.cos(a) * rad * 1.14;
          const y = cy + Math.sin(a) * rad * 0.96;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.closePath();
        const alpha = mode === 0 ? 0.16 + (layers - L) * 0.05 : 0.04;
        g.fillStyle = mode === 0 ? `rgba(${130 + L * 10},${74 + L * 6},${60 + L * 4},${alpha})` : `rgba(80,110,160,${alpha})`;
        g.fill();
        g.strokeStyle = mode === 0 ? `rgba(255,205,175,${0.12 + hug * 0.14})` : 'rgba(130,170,220,0.08)';
        g.lineWidth = 1.5; g.stroke();
      }

      // Warm clear boundary glow
      if (hug > 0.3) {
        g.globalCompositeOperation = 'screen';
        glow(g, cx, cy, coreR * 2.4, `rgba(255,165,115,${0.26 * hug})`);
        g.globalCompositeOperation = 'source-over';
      }

      // Inner resting body silhouette / warm core
      const cg = g.createRadialGradient(cx + jitterX, cy + jitterY - 10, coreR * 0.1, cx + jitterX, cy + jitterY, coreR * 1.15);
      if (mode === 0) { cg.addColorStop(0, '#ffe8d2'); cg.addColorStop(0.55, '#e89e78'); cg.addColorStop(1, '#7c3f34'); }
      else { cg.addColorStop(0, '#a8bfd8'); cg.addColorStop(0.6, '#4c6280'); cg.addColorStop(1, '#1d2738'); }
      g.fillStyle = cg;
      g.beginPath(); g.ellipse(cx + jitterX, cy + jitterY, coreR * 1.08, coreR * 0.94, 0, 0, TAU); g.fill();

      // Clear supportive perimeter contour ring
      g.strokeStyle = mode === 0 ? `rgba(255,225,195,${0.45 + 0.35 * br})` : 'rgba(140,185,240,0.22)';
      g.lineWidth = mode === 0 ? 3 : 1.2;
      if (mode === 1) g.setLineDash([6, 8]);
      g.beginPath(); g.ellipse(cx + jitterX, cy + jitterY, coreR * 1.14, coreR * 1.0, 0, 0, TAU); g.stroke();
      g.setLineDash([]);

      // Status readout top-right
      const px = w - 266, py = 126;
      g.fillStyle = 'rgba(12,8,10,0.52)'; rr(g, px, py, 234, 78, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
      txt(g, mode === 0 ? '包裹贴合度' : '边界支撑度', px + 14, py + 24, 12, 'rgba(255,255,255,0.65)');
      txt(g, `${Math.round(hug * 100)}%`, px + 220, py + 24, 13, mode === 0 ? '#ffc8a2' : '#8cb8f0', 'right', 600);
      g.fillStyle = 'rgba(255,255,255,0.09)'; rr(g, px + 14, py + 38, 206, 8, 4); g.fill();
      g.fillStyle = mode === 0 ? '#ffb58a' : '#6c92c4'; rr(g, px + 14, py + 38, 206 * hug, 8, 4); g.fill();
      txt(g, mode === 0 ? (br > 0.5 ? '深缓吸气 · 边界清晰安稳' : '缓缓呼气 · 压力均匀分散') : '四周悬空 · 缺少依靠', px + 14, py + 64, 11, 'rgba(255,255,255,0.48)');
      vignette(g, w, h, 0.52);
    });
  });

  /* ================================================================== */
  /* 9. ti_thermal_touch — warm-to-touch / cool-to-touch / local warmth   */
  /* ================================================================== */
  scene('ti_thermal_touch', (ctx) => {
    const preset = ctx.params.preset || 'warm_touch';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    const GW = 56, GH = 36;
    const field = new Float32Array(GW * GH);
    const nextF = new Float32Array(GW * GH);
    const off = document.createElement('canvas'); off.width = GW; off.height = GH;
    const og = off.getContext('2d');
    const img = og.createImageData(GW, GH);
    let mode = 0, skinTemp = 36.5, flux = 0, coolShock = 0;
    const lim = limiter(90);

    const baseTemp = preset === 'local_warmth' ? 14 : 22.5;
    function resetGrid() { field.fill(baseTemp); }
    resetGrid();

    if (preset === 'warm_touch') {
      ab(ctx, ['温润原木 (22°C)', '冰冷金属 (22°C)'], (i) => { mode = i; resetGrid(); skinTemp = 36.5; }, 0, [
        '同为室温 22°C · 导热慢，不突兀抢走体温',
        '同为室温 22°C · 高导热瞬间抽离掌心热量'
      ]);
      ambient(A, 'warm');
    } else if (preset === 'cool_touch') {
      ab(ctx, ['炎热的手 (37.5°C)', '凉凉的手 (31°C)'], (i) => { mode = i; }, 0, [
        '初触冰丝立刻透凉 · 久按同一处会被焐热',
        '手本身偏凉时，接触凉感对比明显减弱'
      ]);
      button(ctx, '重置冰面', 'top:134px;right:24px', () => {
        resetGrid();
        if (A.ok) A.tone(1180, { type: 'sine', dur: 0.25, gain: 0.1 });
        ctx.caption('表面已恢复 22.5°C', 1100);
      });
      ambient(A, 'cool');
    } else {
      ab(ctx, ['恰到好处 42°C', '过烫 56°C'], (i) => { mode = i; }, 0, [
        '寒夜里捂着暖手宝 · 温热由掌心柔和散开',
        '温度过高 · 刺痛灼热，身体本能想缩手'
      ]);
      ambient(A, 'warm');
    }

    const hum = A.ok ? A.osc('sine', preset === 'cool_touch' ? 293 : 110, { gain: 0 }) : null;
    const sizzle = fric(A, 'white', 3600, 1.2, 'bandpass');
    const snow = Array.from({ length: 48 }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.06, s: 1 + Math.random() * 2 }));
    let lastCell = -1;

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const auto = st.idle(2.5);
      let fx = ptr.x, fy = ptr.y;
      if (auto) {
        if (preset === 'cool_touch') {
          const hop = Math.floor(t / 3.4);
          const tx = w * (0.42 + ((hop * 0.27) % 0.36));
          const ty = h * (0.34 + ((hop * 0.19) % 0.28));
          fx = tx + Math.sin(t * 1.2) * 14; fy = ty + Math.cos(t * 1.1) * 10;
        } else if (preset === 'local_warmth') {
          fx = w * 0.56 + Math.sin(t * 0.6) * 60; fy = h * 0.48 + Math.cos(t * 0.45) * 40;
        } else {
          fx = w * (0.56 + 0.18 * Math.sin(t * 0.65)); fy = h * (0.46 + 0.14 * Math.sin(t * 1.1));
        }
      }
      const gx = clamp(Math.floor((fx / w) * GW), 1, GW - 2);
      const gy = clamp(Math.floor((fy / h) * GH), 1, GH - 2);
      const cellIdx = gy * GW + gx;
      const touching = auto || st.down || (ctx.t - st.last < 1.2);

      // Thermal diffusion step
      const diffRate = preset === 'warm_touch' ? (mode === 0 ? 0.04 : 0.38) : preset === 'cool_touch' ? 0.14 : 0.16;
      const coolBack = preset === 'cool_touch' ? 0.06 : 0.14;
      for (let y = 1; y < GH - 1; y++) {
        for (let x = 1; x < GW - 1; x++) {
          const i = y * GW + x;
          const lap = (field[i - 1] + field[i + 1] + field[i - GW] + field[i + GW]) * 0.25 - field[i];
          nextF[i] = field[i] + lap * diffRate + (baseTemp - field[i]) * coolBack * dt;
        }
      }
      field.set(nextF);

      // Palm heat exchange
      if (touching) {
        const handSrc = preset === 'cool_touch' ? (mode === 0 ? 37.5 : 31.0) : preset === 'local_warmth' ? (mode === 0 ? 42.5 : 56.0) : 36.5;
        const rad = preset === 'local_warmth' ? 5 : 4;
        const localT = field[cellIdx];
        const deltaT = handSrc - localT;

        if (preset === 'warm_touch') {
          const kCond = mode === 0 ? 0.14 : 0.72;
          flux += (Math.max(0, deltaT) * (mode === 0 ? 1.1 : 12.5) - flux) * Math.min(1, dt * 6);
          const skinGoal = mode === 0 ? 35.4 : 26.8;
          skinTemp += (skinGoal - skinTemp) * Math.min(1, dt * (mode === 0 ? 1.5 : 5));
          for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
            const nx = gx + dx, ny = gy + dy;
            if (nx > 0 && nx < GW - 1 && ny > 0 && ny < GH - 1) {
              const e = Math.exp(-(dx * dx + dy * dy) / (mode === 0 ? 4.5 : 9));
              field[ny * GW + nx] = lerp(field[ny * GW + nx], mode === 0 ? 33.5 : 27.5, e * kCond * dt * 3);
            }
          }
          if (cellIdx !== lastCell && mode === 1 && A.ok && lim()) {
            A.tone(1480 + Math.random() * 240, { type: 'sine', dur: 0.14, gain: 0.04 });
          }
        } else if (preset === 'cool_touch') {
          const instantCool = clamp((handSrc - localT) / 14, 0, 1);
          coolShock += (instantCool - coolShock) * Math.min(1, dt * 5);
          if (instantCool > 0.65 && cellIdx !== lastCell && A.ok && lim()) {
            A.tone(1320 + instantCool * 600, { type: 'sine', dur: 0.26, gain: 0.06 });
            A.click({ freq: 5200, q: 1.5, dur: 0.03, gain: 0.035, noise: 'pink' });
            ctx.haptic(6);
          }
          for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
            const nx = gx + dx, ny = gy + dy;
            if (nx > 0 && nx < GW - 1 && ny > 0 && ny < GH - 1) {
              const e = Math.exp(-(dx * dx + dy * dy) / 6.5);
              field[ny * GW + nx] = lerp(field[ny * GW + nx], handSrc - 1.5, e * dt * 0.85);
            }
          }
        } else {
          // local_warmth: heater centered at cursor/stone radiating warmth into winter cold
          for (let dy = -rad - 2; dy <= rad + 2; dy++) for (let dx = -rad - 2; dx <= rad + 2; dx++) {
            const nx = gx + dx, ny = gy + dy;
            if (nx > 0 && nx < GW - 1 && ny > 0 && ny < GH - 1) {
              const e = Math.exp(-(dx * dx + dy * dy) / 11);
              field[ny * GW + nx] = lerp(field[ny * GW + nx], handSrc, e * dt * 3.2);
            }
          }
          if (A.ok && Math.random() < (mode === 0 ? 0.06 : 0.22) && lim()) {
            A.click({ freq: mode === 0 ? U.rand(900, 1800) : U.rand(3200, 5600), q: 2, dur: 0.014, gain: mode === 0 ? 0.035 : 0.07 });
          }
        }
        lastCell = cellIdx;
      } else {
        skinTemp += (36.5 - skinTemp) * dt * 1.2;
        flux *= 0.92; coolShock *= 0.92;
      }

      if (hum && A.ok) {
        const now = A.now();
        if (preset === 'warm_touch') {
          hum.osc.frequency.setTargetAtTime(mode === 0 ? 130 : 392, now, 0.15);
          hum.gain.gain.setTargetAtTime(touching ? (mode === 0 ? 0.035 : 0.022) : 0.005, now, 0.15);
        } else if (preset === 'cool_touch') {
          hum.osc.frequency.setTargetAtTime(clamp(320 + coolShock * 520, 100, 2000), now, 0.12);
          hum.gain.gain.setTargetAtTime(0.025 * coolShock, now, 0.12);
        } else {
          hum.osc.frequency.setTargetAtTime(mode === 0 ? 146 : 233, now, 0.15);
          hum.gain.gain.setTargetAtTime(0.032, now, 0.2);
        }
      }
      sizzle.set(preset === 'local_warmth' && mode === 1 && touching ? 0.055 : 0, 4200, 1.4);

      // Render thermal field into offscreen texture
      const d = img.data;
      for (let i = 0; i < GW * GH; i++) {
        const temp = field[i];
        let r, gr, b;
        if (preset === 'cool_touch') {
          const warm01 = clamp((temp - 22.5) / 14, 0, 1);
          r = lerp(16, 175, warm01); gr = lerp(68, 92, warm01); b = lerp(102, 130, warm01);
        } else if (preset === 'local_warmth') {
          const norm = clamp((temp - 12) / (mode === 0 ? 33 : 44), 0, 1);
          [r, gr, b] = heat(norm * 0.92);
          if (norm < 0.15) { r = lerp(12, r, norm / 0.15); gr = lerp(22, gr, norm / 0.15); b = lerp(48, b, norm / 0.15); }
        } else {
          const norm = clamp((temp - 21) / 15, 0, 1);
          if (mode === 0) {
            r = lerp(38, 225, norm); gr = lerp(24, 132, norm); b = lerp(16, 62, norm);
          } else {
            r = lerp(22, 95, norm); gr = lerp(30, 175, norm); b = lerp(42, 235, norm);
          }
        }
        d[i * 4] = r; d[i * 4 + 1] = gr; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
      }
      og.putImageData(img, 0, 0);

      g.imageSmoothingEnabled = true;
      g.drawImage(off, 0, 0, w, h);

      // Surface micro-material overlay
      if (preset === 'warm_touch') {
        g.strokeStyle = mode === 0 ? 'rgba(255,210,160,0.06)' : 'rgba(210,235,255,0.06)';
        g.lineWidth = 1.2;
        for (let y = 0; y < h; y += (mode === 0 ? 14 : 6)) {
          g.beginPath(); g.moveTo(0, y);
          if (mode === 0) g.bezierCurveTo(w * 0.3, y + Math.sin(y * 0.04) * 14, w * 0.7, y - Math.sin(y * 0.03) * 14, w, y);
          else g.lineTo(w, y);
          g.stroke();
        }
      } else if (preset === 'cool_touch') {
        // Crystalline ice-silk sheen
        g.globalCompositeOperation = 'screen';
        glow(g, fx, fy, 150, `rgba(120,245,255,${0.32 * coolShock})`);
        if (coolShock > 0.35) {
          g.strokeStyle = `rgba(190,255,255,${0.35 * coolShock})`; g.lineWidth = 1.6;
          g.beginPath(); g.arc(fx, fy, 36 + ((t * 90) % 90), 0, TAU); g.stroke();
        }
        g.globalCompositeOperation = 'source-over';
      } else {
        // Winter snow motes around periphery
        g.fillStyle = 'rgba(200,225,255,0.35)';
        for (const s of snow) {
          s.y = (s.y + s.v * dt) % 1;
          const sx = s.x * w + Math.sin(t + s.y * 8) * 12, sy = s.y * h;
          if (Math.hypot(sx - fx, sy - fy) > 150) { g.beginPath(); g.arc(sx, sy, s.s, 0, TAU); g.fill(); }
        }
        // Glowing hand warmer stone at cursor
        g.globalCompositeOperation = 'screen';
        glow(g, fx, fy, mode === 0 ? 210 : 250, mode === 0 ? 'rgba(255,155,60,0.42)' : 'rgba(255,70,40,0.55)');
        g.globalCompositeOperation = 'source-over';
        if (mode === 1) {
          g.strokeStyle = `rgba(255,120,90,${0.4 + 0.4 * Math.sin(t * 14)})`; g.lineWidth = 2.5;
          g.beginPath(); g.arc(fx, fy, 46 + Math.sin(t * 14) * 6, 0, TAU); g.stroke();
          txt(g, '太烫了！', fx, fy - 58, 15, '#ff9880', 'center', 700);
        }
      }

      drawFinger(g, fx, fy, 32, touching ? 0.9 : 0.3, preset === 'cool_touch' ? 'rgba(190,245,255,0.28)' : 'rgba(255,220,190,0.32)');

      // Right-top thermal readout card
      const px = w - 294, py = 178, pw = 264, ph = 104;
      g.fillStyle = 'rgba(8,10,16,0.62)'; rr(g, px, py, pw, ph, 14); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.stroke();
      if (preset === 'warm_touch') {
        txt(g, '表面初始同温 · 22.5°C', px + 14, py + 24, 12, 'rgba(255,255,255,0.75)', 'left', 600);
        txt(g, `掌心温度 ${skinTemp.toFixed(1)}°C`, px + 14, py + 50, 13, mode === 0 ? '#ffc896' : '#8fd4ff', 'left', 600);
        txt(g, `热量被抽走速率`, px + 14, py + 72, 11, 'rgba(255,255,255,0.52)');
        const bar = clamp(flux / 180, 0, 1);
        g.fillStyle = 'rgba(255,255,255,0.1)'; rr(g, px + 14, py + 80, pw - 28, 8, 4); g.fill();
        g.fillStyle = mode === 0 ? '#ffb87a' : '#58c8ff'; rr(g, px + 14, py + 80, (pw - 28) * bar, 8, 4); g.fill();
      } else if (preset === 'cool_touch') {
        const localT = field[cellIdx];
        txt(g, `触点表面温度 ${localT.toFixed(1)}°C`, px + 14, py + 24, 12, '#a8f0ff', 'left', 600);
        txt(g, `瞬时凉感 ${Math.round(coolShock * 100)}%`, px + 14, py + 50, 13, coolShock > 0.4 ? '#80f5ff' : '#ffd0a6', 'left', 600);
        g.fillStyle = 'rgba(255,255,255,0.1)'; rr(g, px + 14, py + 62, pw - 28, 8, 4); g.fill();
        g.fillStyle = coolShock > 0.4 ? '#6cf0ff' : '#d8a484'; rr(g, px + 14, py + 62, (pw - 28) * coolShock, 8, 4); g.fill();
        txt(g, coolShock < 0.35 ? '此处已被焐热 · 换个位置重获凉感' : '刚碰到很清凉 · 持续按住会回温', px + 14, py + 90, 11, 'rgba(255,255,255,0.55)');
      } else {
        txt(g, mode === 0 ? '局部暖源 · 42.0°C' : '过热警告 · 56.0°C', px + 14, py + 26, 13, mode === 0 ? '#ffc480' : '#ff7b66', 'left', 600);
        txt(g, '环境寒气 · 14.0°C', px + 14, py + 50, 12, '#8bb8e8');
        txt(g, mode === 0 ? '手心温热散开 · 柔和舒展' : '超出舒适区间 · 灼热难耐', px + 14, py + 82, 11, 'rgba(255,255,255,0.6)');
      }
      vignette(g, w, h, 0.48);
    });
  });

  /* ================================================================== */
  /* 10. ti_alliesthesia — thermal pleasure & state-dependent pleasure    */
  /* ================================================================== */
  scene('ti_alliesthesia', (ctx) => {
    const preset = ctx.params.preset || 'alliesthesia';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    let mode = 0;

    if (preset === 'pleasure') {
      ab(ctx, ['寒冬进暖屋', '盛夏迎凉风'], (i) => { mode = i; }, 0, [
        '外冷内暖 · 从冰霜步入暖炉的融化感',
        '外热内凉 · 从闷暑迈进凉风口的畅快感'
      ]);
      ambient(A, 'warm');
      const windN = fric(A, 'pink', 1100, 0.7, 'bandpass');
      const cozy = A.ok ? A.osc('sine', A.mtof(57), { gain: 0 }) : null;
      const cozy5 = A.ok ? A.osc('sine', A.mtof(64), { gain: 0 }) : null;
      const motes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), vx: U.rand(-1, 1), vy: U.rand(-1, 1), s: U.rand(1.5, 3.8) }));
      let relief = 0, lastIn = false;

      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h;
        const cx = w * 0.57, cy = h * 0.49, sanR = Math.min(w, h) * 0.24;
        const auto = st.idle(2.6);
        const px0 = auto ? cx + Math.cos(t * 0.65) * sanR * 1.45 : ptr.x;
        const py0 = auto ? cy + Math.sin(t * 0.45) * sanR * 0.65 : ptr.y;
        const dist = Math.hypot(px0 - cx, py0 - cy);
        const inside = clamp(1 - dist / (sanR * 1.15), 0, 1);
        relief += (inside - relief) * Math.min(1, dt * 3.5);
        if (inside > 0.65 && !lastIn && A.ok) {
          A.chord(mode === 0 ? [57, 61, 64, 69] : [62, 66, 69, 74], { midi: true, strum: 0.04, dur: 0.9, gain: 0.09 });
          ctx.caption(mode === 0 ? '暖过来了…' : '透心凉爽！', 1300);
        }
        lastIn = inside > 0.65;
        windN.set(mode === 0 ? lerp(0.055, 0.015, relief) : lerp(0.025, 0.06, relief), mode === 0 ? lerp(1800, 320, relief) : lerp(350, 2200, relief), 0.7);
        if (cozy && A.ok) {
          const now = A.now();
          cozy.gain.gain.setTargetAtTime(0.03 * relief, now, 0.2);
          cozy5.gain.gain.setTargetAtTime(0.02 * relief, now, 0.2);
        }

        // Background outer harsh climate
        g.fillStyle = mode === 0 ? '#091220' : '#240f0b';
        g.fillRect(0, 0, w, h);
        // Sanctuary portal glow
        const sg = g.createRadialGradient(cx, cy, 10, cx, cy, sanR * 1.55);
        if (mode === 0) {
          sg.addColorStop(0, 'rgba(255,190,110,0.85)');
          sg.addColorStop(0.42, 'rgba(235,105,45,0.45)');
          sg.addColorStop(0.75, 'rgba(120,40,30,0.12)');
          sg.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          sg.addColorStop(0, 'rgba(130,250,245,0.82)');
          sg.addColorStop(0.42, 'rgba(40,185,220,0.42)');
          sg.addColorStop(0.75, 'rgba(20,90,140,0.12)');
          sg.addColorStop(1, 'rgba(0,0,0,0)');
        }
        g.fillStyle = sg; g.fillRect(0, 0, w, h);

        // Ambient particles (snow/embers or heat/mist)
        for (const m of motes) {
          m.x = (m.x + (mode === 0 ? -0.02 : 0.04) * dt + m.vx * 0.01 * dt + 1) % 1;
          m.y = (m.y + (mode === 0 ? 0.05 : -0.03) * dt + 1) % 1;
          const mx = m.x * w, my = m.y * h;
          const inZone = Math.hypot(mx - cx, my - cy) < sanR * 1.1;
          g.fillStyle = mode === 0
            ? (inZone ? 'rgba(255,215,150,0.65)' : 'rgba(175,215,255,0.42)')
            : (inZone ? 'rgba(160,255,250,0.65)' : 'rgba(255,140,90,0.35)');
          g.beginPath(); g.arc(mx, my, m.s, 0, TAU); g.fill();
        }

        // Sanctuary ring label
        g.strokeStyle = mode === 0 ? 'rgba(255,210,150,0.35)' : 'rgba(150,250,255,0.35)';
        g.lineWidth = 1.5; g.setLineDash([5, 6]);
        g.beginPath(); g.arc(cx, cy, sanR, 0, TAU); g.stroke(); g.setLineDash([]);
        txt(g, mode === 0 ? '暖炉区 · 28°C' : '凉风口 · 20°C', cx, cy - sanR - 14, 13, mode === 0 ? '#ffd29d' : '#a6f7ff', 'center', 600);
        txt(g, mode === 0 ? '窗外寒风 · -4°C' : '室外酷暑 · 38°C', cx - sanR - 20, cy, 12, mode === 0 ? '#88b8ea' : '#ff9876', 'right');

        // User thermal aura marker
        glow(g, px0, py0, 56 + relief * 44, mode === 0 ? `rgba(255,190,115,${0.25 + relief * 0.45})` : `rgba(120,248,255,${0.25 + relief * 0.45})`);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(px0, py0, 10, 0, TAU); g.fill();

        // Relief meter top-right
        const rx = w - 266, ry = 128;
        g.fillStyle = 'rgba(8,10,14,0.58)'; rr(g, rx, ry, 234, 74, 12); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
        txt(g, '温差满足感', rx + 14, ry + 24, 12, 'rgba(255,255,255,0.7)');
        txt(g, `${Math.round(relief * 100)}%`, rx + 220, ry + 24, 14, relief > 0.6 ? '#9ff0b8' : '#ffb899', 'right', 700);
        g.fillStyle = 'rgba(255,255,255,0.09)'; rr(g, rx + 14, ry + 38, 206, 9, 4); g.fill();
        g.fillStyle = mode === 0 ? '#ffb870' : '#70f0f5'; rr(g, rx + 14, ry + 38, 206 * relief, 9, 4); g.fill();
        txt(g, relief > 0.6 ? '反差带来的深层热愉悦' : '向中心移动感受冷暖反差', rx + 14, ry + 62, 11, 'rgba(255,255,255,0.48)');
        vignette(g, w, h, 0.5);
      });
      return;
    }

    // S257: Thermal Alliesthesia — SAME stimulus temp flips from bliss to misery when body state flips!
    let stimTemp = 41; // 16..44°C
    let bodyState = 0; // 0 = Cold body (35.8°C), 1 = Hot body (37.8°C)
    let pleaSm = 0.85, draggingBar = false;
    ab(ctx, ['身体状态：正在发冷', '身体状态：正在燥热'], (i, user) => {
      bodyState = i;
      if (user && A.ok) {
        const p = calcPleasure(i, stimTemp);
        if (p > 0.3) A.chord([57, 61, 64, 69], { midi: true, strum: 0.03, dur: 0.7, gain: 0.1 });
        else A.tone(185, { type: 'sawtooth', dur: 0.25, gain: 0.07, filter: 'lowpass', freq: 600 });
        ctx.caption(p > 0.3 ? '同一温度 · 此刻无比舒适' : '同一温度 · 瞬间变得难受！', 1500);
      }
    }, 0, [
      '身体偏冷时：41°C 暖流很爽，18°C 冰水刺骨',
      '身体燥热时：同样 41°C 闷热烦躁，18°C 冰水透爽'
    ]);
    const swapStimBtn = button(ctx, '切换刺激源：18°C 凉 / 41°C 暖', 'top:134px;right:24px', () => {
      stimTemp = stimTemp > 30 ? 18 : 41;
      if (A.ok) A.click({ freq: stimTemp > 30 ? 1400 : 3200, q: 2, dur: 0.04, gain: 0.12 });
    });

    function calcPleasure(bState, sTemp) {
      // bState 0 (cold): prefers warm > 33; bState 1 (hot): prefers cool < 31
      const delta = (sTemp - 30) / 12; // -1..+1
      return clamp(bState === 0 ? delta : -delta, -1, 1);
    }

    const droneA = A.ok ? A.osc('sine', 220, { gain: 0 }) : null;
    const droneB = A.ok ? A.osc('triangle', 277, { gain: 0 }) : null;
    const sparks = Array.from({ length: 70 }, () => ({ a: Math.random() * TAU, r: Math.random(), v: 0.15 + Math.random() * 0.35 }));

    on(ctx, 'down', (p) => {
      const bx = ctx.w * 0.56 - 140, by = ctx.h * 0.75;
      if (Math.abs(p.y - by) < 34 && p.x >= bx - 20 && p.x <= bx + 300) {
        draggingBar = true;
        stimTemp = clamp(16 + ((p.x - bx) / 280) * 28, 16, 44);
      } else {
        stimTemp = stimTemp > 30 ? 18 : 41;
        if (A.ok) A.click({ freq: stimTemp > 30 ? 1200 : 3000, q: 2, dur: 0.03, gain: 0.1 });
      }
    });
    on(ctx, 'move', (p) => {
      if (draggingBar) {
        const bx = ctx.w * 0.56 - 140;
        stimTemp = clamp(16 + ((p.x - bx) / 280) * 28, 16, 44);
      }
    });
    on(ctx, 'up', () => { draggingBar = false; });

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const cx = w * 0.56, cy = h * 0.46;
      const plea = calcPleasure(bodyState, stimTemp);
      pleaSm += (plea - pleaSm) * Math.min(1, dt * 4.5);
      const isWarmStim = stimTemp >= 30;
      swapStimBtn.textContent = isWarmStim ? '换冷刺激 (18°C)' : '换暖刺激 (41°C)';

      if (droneA && A.ok) {
        const now = A.now();
        // Harmonious major third when pleasant, tense minor second / tritone when unpleasant
        droneA.osc.frequency.setTargetAtTime(isWarmStim ? 174 : 261, now, 0.15);
        droneB.osc.frequency.setTargetAtTime(pleaSm > 0 ? (isWarmStim ? 220 : 329) : (isWarmStim ? 185 : 277), now, 0.15);
        droneA.gain.gain.setTargetAtTime(0.032, now, 0.2);
        droneB.gain.gain.setTargetAtTime(0.02 + Math.abs(pleaSm) * 0.015, now, 0.2);
      }

      // Background expresses BODY state (icy indigo if cold, feverish crimson-umber if hot)
      const bg = g.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.8);
      if (bodyState === 0) { bg.addColorStop(0, '#102038'); bg.addColorStop(1, '#050a14'); }
      else { bg.addColorStop(0, '#331510'); bg.addColorStop(1, '#120605'); }
      g.fillStyle = bg; g.fillRect(0, 0, w, h);

      // Stimulus orb + perceptual aura
      const orbR = Math.min(w, h) * 0.145;
      const shakeAmt = pleaSm < -0.2 ? (-pleaSm) * 4.5 : 0;
      const ox = cx + (Math.random() - 0.5) * shakeAmt;
      const oy = cy + (Math.random() - 0.5) * shakeAmt;

      // Radiating ripples (smooth golden/mint when pleasant; jagged jittery when unpleasant)
      for (let i = 0; i < 4; i++) {
        const ph = (t * (pleaSm > 0 ? 0.35 : 0.85) + i * 0.25) % 1;
        const rr2 = orbR + ph * orbR * 1.9;
        g.strokeStyle = pleaSm >= 0
          ? (isWarmStim ? `rgba(255,205,120,${(1 - ph) * 0.45})` : `rgba(120,250,235,${(1 - ph) * 0.45})`)
          : (isWarmStim ? `rgba(255,85,60,${(1 - ph) * 0.5})` : `rgba(130,190,255,${(1 - ph) * 0.5})`);
        g.lineWidth = pleaSm >= 0 ? 2 : 1.5;
        g.beginPath();
        for (let k = 0; k <= 48; k++) {
          const a = (k / 48) * TAU;
          const jag = pleaSm < 0 ? Math.sin(a * 14 + t * 12) * (-pleaSm) * 7 : Math.sin(a * 3 + t * 2) * 3;
          const x = ox + Math.cos(a) * (rr2 + jag), y = oy + Math.sin(a) * (rr2 + jag);
          k ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.closePath(); g.stroke();
      }

      // Particles
      for (const sp of sparks) {
        sp.r = (sp.r + sp.v * dt * (pleaSm > 0 ? 0.5 : 1.2)) % 1;
        const dist = orbR * 0.9 + sp.r * orbR * 1.9;
        const sx = ox + Math.cos(sp.a + t * 0.2) * dist;
        const sy = oy + Math.sin(sp.a + t * 0.2) * dist;
        g.fillStyle = isWarmStim ? `rgba(255,175,95,${(1 - sp.r) * 0.6})` : `rgba(120,235,255,${(1 - sp.r) * 0.6})`;
        g.fillRect(sx, sy, pleaSm < 0 ? 5 : 2.5, 2.5);
      }

      // Core orb showing exact physical stimulus temperature
      const cg = g.createRadialGradient(ox - 16, oy - 18, 6, ox, oy, orbR);
      if (isWarmStim) { cg.addColorStop(0, '#fff3d6'); cg.addColorStop(0.45, '#ff9c48'); cg.addColorStop(1, '#8c2810'); }
      else { cg.addColorStop(0, '#ebffff'); cg.addColorStop(0.45, '#4ed2f2'); cg.addColorStop(1, '#104a78'); }
      g.fillStyle = cg; g.beginPath(); g.arc(ox, oy, orbR, 0, TAU); g.fill();
      txt(g, `${Math.round(stimTemp)}°C`, ox, oy + 6, 34, '#141016', 'center', 700);
      txt(g, '外部物理温度', ox, oy + 28, 11, 'rgba(20,16,22,0.72)', 'center', 600);

      // Verdict pill right beneath orb
      const verdict = pleaSm > 0.35 ? (isWarmStim ? '极度舒适 · 暖流救赎' : '极度畅快 · 透心解暑')
        : pleaSm < -0.35 ? (isWarmStim ? '烦躁闷热 · 难以忍受' : '刺骨寒意 · 浑身哆嗦')
        : '接近中性 · 无明显冷暖偏好';
      const vCol = pleaSm > 0.35 ? '#8ff5b8' : pleaSm < -0.35 ? '#ff8573' : '#d8dce8';
      txt(g, verdict, cx, cy + orbR + 36, 17, vCol, 'center', 700);

      // Interactive Stimulus Temp Slider
      const bx = cx - 140, by = h * 0.75, bw = 280;
      const sg2 = g.createLinearGradient(bx, 0, bx + bw, 0);
      sg2.addColorStop(0, '#4ed2f2'); sg2.addColorStop(0.5, '#d0d8e4'); sg2.addColorStop(1, '#ff8e42');
      g.fillStyle = sg2; rr(g, bx, by - 4, bw, 8, 4); g.fill();
      const kx = bx + ((stimTemp - 16) / 28) * bw;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(kx, by, 11, 0, TAU); g.fill();
      txt(g, '16°C 冰凉', bx, by + 24, 11, '#8cdff5', 'left');
      txt(g, '拖动调刺激温度', cx, by + 24, 11, 'rgba(255,255,255,0.45)', 'center');
      txt(g, '44°C 温热', bx + bw, by + 24, 11, '#ffb076', 'right');

      // Pleasure meter top-right
      const rx = w - 266, ry = 186;
      g.fillStyle = 'rgba(10,10,16,0.58)'; rr(g, rx, ry, 234, 86, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
      txt(g, '主观愉悦度 (Alliesthesia)', rx + 14, ry + 24, 12, 'rgba(255,255,255,0.72)');
      const pct = Math.round(pleaSm * 100);
      txt(g, `${pct > 0 ? '+' : ''}${pct}%`, rx + 220, ry + 24, 14, vCol, 'right', 700);
      // Bipolar gauge
      const gx2 = rx + 14, gw2 = 206, mid = gx2 + gw2 * 0.5;
      g.fillStyle = 'rgba(255,255,255,0.09)'; rr(g, gx2, ry + 40, gw2, 9, 4); g.fill();
      g.fillStyle = vCol;
      if (pleaSm >= 0) rr(g, mid, ry + 40, gw2 * 0.5 * pleaSm, 9, 4);
      else rr(g, mid + gw2 * 0.5 * pleaSm, ry + 40, -gw2 * 0.5 * pleaSm, 9, 4);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(mid - 0.5, ry + 37, 1, 15);
      txt(g, '不适', gx2, ry + 68, 10, '#ff8573');
      txt(g, '中性', mid, ry + 68, 10, 'rgba(255,255,255,0.4)', 'center');
      txt(g, '愉悦', gx2 + gw2, ry + 68, 10, '#8ff5b8', 'right');
      vignette(g, w, h, 0.45);
    });
  });

  /* ================================================================== */
  /* 11. ti_airflow — cooling airflow ribbons & thermal sensation         */
  /* ================================================================== */
  scene('ti_airflow', (ctx) => {
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    let mode = 0; // 0 gentle cool breeze, 1 dead stuffy heat, 2 harsh freezing gale
    ab(ctx, ['清爽微风 (3 m/s)', '闷热无风 (0 m/s)', '过强冷风 (13 m/s)'], (i) => { mode = i; }, 0, [
      '轻柔气流拂过皮肤 · 清爽流动',
      '空气凝滞不流动 · 闷热发黏',
      '风速过猛偏冷 · 刺脸反而不适'
    ]);
    ambient(A, 'cool');
    const wind1 = fric(A, 'pink', 900, 0.9, 'bandpass');
    const wind2 = fric(A, 'white', 3400, 1.4, 'bandpass');

    const N = 135;
    const ribbons = Array.from({ length: N }, (_, i) => ({
      x: Math.random(), y: Math.random(),
      len: 0.05 + Math.random() * 0.09,
      sp: 0.6 + Math.random() * 0.8,
      ph: i * 0.41,
      w: 0.8 + Math.random() * 1.8
    }));
    const drops = Array.from({ length: 45 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2.2 }));
    let skinCool = 0.65;

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const auto = st.idle(2.5);
      const fx = auto ? w * (0.56 + 0.14 * Math.sin(t * 0.55)) : ptr.x;
      const fy = auto ? h * (0.48 + 0.12 * Math.sin(t * 0.85)) : ptr.y;
      const speedMul = mode === 0 ? 0.34 : mode === 1 ? 0.015 : 1.18;
      const gust = 0.82 + 0.18 * Math.sin(t * (mode === 2 ? 4.2 : 1.1));
      skinCool += ((mode === 0 ? 0.88 : mode === 1 ? 0.12 : 0.35) - skinCool) * Math.min(1, dt * 2.5);

      const moveBoost = clamp(Math.hypot(ptr.vx, ptr.vy) / 35, 0, 1);
      wind1.set(mode === 1 ? 0.008 : (mode === 0 ? 0.045 : 0.095) * gust, clamp((mode === 0 ? 920 : mode === 1 ? 260 : 1850) + moveBoost * 700, 120, 4200), mode === 2 ? 2.2 : 0.85);
      wind2.set(mode === 0 ? 0.016 * gust : mode === 2 ? 0.042 * gust : 0, mode === 0 ? 3200 : 4800, 1.2);

      // Background mood
      const bg = g.createLinearGradient(0, 0, w, h);
      if (mode === 0) { bg.addColorStop(0, '#091a24'); bg.addColorStop(0.6, '#0d2633'); bg.addColorStop(1, '#071018'); }
      else if (mode === 1) { bg.addColorStop(0, '#241410'); bg.addColorStop(1, '#120807'); }
      else { bg.addColorStop(0, '#071226'); bg.addColorStop(1, '#0c1c38'); }
      g.fillStyle = bg; g.fillRect(0, 0, w, h);

      // Skin / hand thermal halo deflected by breeze
      glow(g, fx, fy, 175, mode === 0 ? 'rgba(95,245,235,0.22)' : mode === 1 ? 'rgba(255,110,70,0.25)' : 'rgba(130,190,255,0.26)');

      // Flowing airflow streamlines curving around cursor/body
      g.lineCap = 'round';
      for (const r of ribbons) {
        r.x += speedMul * r.sp * gust * dt;
        if (r.x > 1.16) { r.x = -0.15; r.y = Math.random(); }
        const rx = r.x * w, ry = r.y * h;
        const segs = 12;
        const stepX = (r.len * w * (mode === 2 ? 1.8 : mode === 1 ? 0.4 : 1)) / segs;
        g.beginPath();
        for (let k = 0; k <= segs; k++) {
          const sx = rx - k * stepX;
          const wave = Math.sin(sx * 0.008 + r.ph + t * (mode === 2 ? 9 : 2.2)) * (mode === 0 ? 16 : mode === 1 ? 4 : 7);
          let sy = ry + wave;
          // Aerodynamic deflection around pointer
          const dx = sx - fx, dy = sy - fy, d2 = dx * dx + dy * dy;
          if (d2 < 24000) {
            const d = Math.sqrt(d2) + 1;
            const push = (1 - d / 155) * 44;
            sy += (dy >= 0 ? 1 : -1) * push;
          }
          k ? g.lineTo(sx, sy) : g.moveTo(sx, sy);
        }
        const a = mode === 0 ? 0.24 : mode === 1 ? 0.08 : 0.34;
        g.strokeStyle = mode === 0 ? `rgba(140,250,245,${a})` : mode === 1 ? `rgba(255,170,130,${a})` : `rgba(175,215,255,${a})`;
        g.lineWidth = mode === 2 ? r.w * 1.15 : r.w;
        g.stroke();
      }

      // Cool micro-mist droplets
      if (mode !== 1) {
        for (const d of drops) {
          d.x = (d.x + speedMul * 0.75 * dt) % 1;
          d.y = (d.y + Math.sin(t * 2 + d.x * 10) * 0.015 * dt + 1) % 1;
          g.fillStyle = mode === 0 ? 'rgba(195,255,252,0.55)' : 'rgba(210,235,255,0.65)';
          g.beginPath(); g.arc(d.x * w, d.y * h, d.s, 0, TAU); g.fill();
        }
      }

      // Subtle tactile hand/face contour cooling indicator
      const shake = mode === 2 ? (Math.random() - 0.5) * 3 : 0;
      g.strokeStyle = mode === 0 ? 'rgba(155,255,248,0.55)' : mode === 1 ? 'rgba(255,130,95,0.45)' : 'rgba(165,210,255,0.65)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(fx + shake, fy + shake, 32, 0, TAU); g.stroke();
      txt(g, mode === 0 ? '清爽' : mode === 1 ? '闷热' : '刺冷', fx + shake, fy + shake + 5, 13, '#fff', 'center', 600);

      // Telemetry top-right
      const px = w - 260, py = 128;
      g.fillStyle = 'rgba(8,14,22,0.56)'; rr(g, px, py, 228, 74, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
      txt(g, mode === 0 ? '风速 2.8 m/s · 舒适' : mode === 1 ? '风速 0.0 m/s · 闷沉' : '风速 13.0 m/s · 过强', px + 14, py + 24, 12, mode === 0 ? '#8cf7ef' : mode === 1 ? '#ff9c7a' : '#9cc8ff', 'left', 600);
      g.fillStyle = 'rgba(255,255,255,0.09)'; rr(g, px + 14, py + 38, 200, 8, 4); g.fill();
      g.fillStyle = mode === 0 ? '#78f2e8' : mode === 1 ? '#ff8566' : '#85b6ff'; rr(g, px + 14, py + 38, 200 * skinCool, 8, 4); g.fill();
      txt(g, '移动光标可扰动气流方向', px + 14, py + 62, 11, 'rgba(255,255,255,0.45)');
      vignette(g, w, h, 0.45);
    });
  });


  /* ================================================================== */
  /* 12. ti_switch — mechanical keycap + live force-travel curve          */
  /*     S241 tactile / S242 linear / S243 click / S245 return force      */
  /* ================================================================== */
  scene('ti_switch', (ctx) => {
    const preset = ctx.params.preset || 'tactile';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'tech');

    const CFG = {
      tactile: {
        labels: ['静音段落 (无咔哒声)', '有声段落'],
        subs: ['1.2mm 阻力转折 ≠ 2.0mm 触发点 · 不必有声', '带轻微清脆回响的段落轴 · 转折清晰'],
        stemCol: '#c87d4b', accent: '#ffae70',
      },
      linear: {
        labels: ['顺滑线性轴', '段落轴对比'],
        subs: ['全程直线顺滑 · 无中段阻力突变', '对比：中段有明显起伏的段落阻力'],
        stemCol: '#e05660', accent: '#ff7a85',
      },
      click: {
        labels: ['声触同步 (完整点击)', '仅有触觉无声', '仅有声音无触感'],
        subs: ['1.8mm 瞬间干脆回弹 + 金属清脆咔哒', '只保留物理折断手感 · 完全静音', '只有清脆声音 · 手感平淡无转折'],
        stemCol: '#45b8e6', accent: '#76dcff',
      },
      return: {
        labels: ['利落回位 (62g)', '绵软黏滞 (慢回弹)', '过硬弹手 (95g)'],
        subs: ['松手迅速弹回顶位 · 动作有干脆结束感', '回位力不足 · 黏黏糊糊半天弹不回来', '弹簧过硬 · 按着累且松手震手指'],
        stemCol: '#68c990', accent: '#8df0b5',
      },
    }[preset];

    let mode = 0;
    let travel = 0, vel = 0, targetT = 0; // 0..4 mm
    let actuated = false, bumped = false, bottomed = false;
    let flashRing = 0, statusMsg = '按下或按住向下拖动测试行程';
    let dragStartY = 0, dragMode = false;

    ab(ctx, CFG.labels, (i) => {
      mode = i; travel = 0; vel = 0; actuated = bumped = bottomed = false;
    }, 0, CFG.subs, CFG.accent);

    // Force (gf) as function of travel x in [0..4] mm
    function forceAt(x) {
      x = clamp(x, 0, 4);
      const isTactile = (preset === 'tactile') || (preset === 'linear' && mode === 1);
      const isClick = preset === 'click' && mode !== 2;
      if (isTactile) {
        const base = 32 + x * 6.5;
        const bump = 26 * Math.exp(-Math.pow((x - 1.2) / 0.42, 2)) - 8 * Math.exp(-Math.pow((x - 1.95) / 0.35, 2));
        return base + bump;
      }
      if (isClick) {
        const base = 34 + x * 5.8;
        const jacket = x < 1.8 ? 24 * Math.exp(-Math.pow((x - 1.68) / 0.28, 2)) : -10 * Math.exp(-Math.pow((x - 1.92) / 0.22, 2));
        return base + jacket;
      }
      if (preset === 'return') {
        const k = mode === 0 ? 6.8 : mode === 1 ? 3.2 : 13.5;
        return (mode === 2 ? 48 : mode === 1 ? 22 : 34) + x * k;
      }
      return 34 + x * 5.8; // pure linear
    }

    let keyHeld = false;
    on(ctx, 'down', (p) => { dragStartY = p.y; dragMode = true; });
    on(ctx, 'up', () => { dragMode = false; });
    ctx.on('key', (p, e) => {
      if (e.code === 'Space' || e.key === 'Enter') {
        keyHeld = true;
        ctx.after(150, () => { keyHeld = false; });
      }
    });

    function playBump() {
      flashRing = 1;
      if (preset === 'tactile') {
        ctx.haptic(12);
        if (A.ok) {
          if (mode === 0) A.thump({ freq: 135, to: 72, dur: 0.045, gain: 0.14, click: false }); // silent tactile thud
          else { A.click({ freq: 2100, q: 2.5, dur: 0.016, gain: 0.22 }); A.thump({ freq: 165, to: 80, dur: 0.05, gain: 0.16, click: false }); }
        }
        statusMsg = '越过 1.2mm 段落坎（尚未电触发）';
      } else if (preset === 'click') {
        if (mode !== 2) ctx.haptic(15);
        if (A.ok && mode !== 1) {
          A.click({ freq: 4800, q: 4.5, dur: 0.014, gain: 0.42 });
          A.tone(2850, { type: 'triangle', dur: 0.016, release: 0.02, gain: 0.14 });
        }
        statusMsg = mode === 1 ? '清脆折断感（已静音）' : mode === 2 ? '仅发咔哒声（无阻力转折）' : '1.8mm 声触同步咔哒触发！';
      } else if (preset === 'linear' && mode === 1) {
        ctx.haptic(10);
        if (A.ok) A.click({ freq: 1900, q: 2, dur: 0.015, gain: 0.16 });
      }
    }

    function playBottom() {
      if (!A.ok) return;
      if (preset === 'linear' && mode === 0) {
        A.thump({ freq: 185, to: 68, dur: 0.085, gain: 0.34, click: false });
        A.click({ freq: 1100, q: 1.4, dur: 0.016, gain: 0.15, noise: 'pink' });
      } else if (preset === 'click' && mode === 1) {
        A.thump({ freq: 110, to: 60, dur: 0.05, gain: 0.08, click: false });
      } else {
        A.thump({ freq: 160, to: 62, dur: 0.075, gain: 0.26, click: false });
        A.click({ freq: 1500, q: 1.8, dur: 0.014, gain: 0.14 });
      }
      ctx.haptic(8);
    }

    function playTopOut() {
      if (preset === 'return') {
        if (mode === 0) {
          if (A.ok) { A.click({ freq: 2600, q: 2.2, dur: 0.018, gain: 0.22 }); A.tone(540, { type: 'triangle', dur: 0.03, gain: 0.08 }); }
          ctx.haptic(10); statusMsg = '利落回位 · 动作干脆结束 ✓';
        } else if (mode === 1) {
          if (A.ok) A.click({ freq: 620, q: 0.8, dur: 0.04, gain: 0.05, noise: 'pink' });
          statusMsg = '缓缓蠕动归位 · 缺少结束感';
        } else {
          if (A.ok) { A.click({ freq: 3800, q: 3, dur: 0.025, gain: 0.35 }); A.thump({ freq: 220, to: 90, dur: 0.08, gain: 0.28 }); }
          ctx.haptic([12, 16, 8]); ctx.shake(3.5, 110); statusMsg = '弹簧过猛 · 回弹震手！';
        }
      } else if (A.ok && !(preset === 'click' && mode === 1)) {
        A.click({ freq: 1950, q: 1.8, dur: 0.012, gain: 0.08 });
      }
    }

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const auto = st.idle(2.6) && !keyHeld;
      let pressing = dragMode || keyHeld;

      if (auto) {
        const cyc = t % 2.4;
        if (cyc < 0.72) { targetT = U.easeInOut(cyc / 0.72) * 4.0; pressing = true; }
        else if (cyc < 1.1) { targetT = 4.0; pressing = true; }
        else { targetT = 0; pressing = false; }
      } else if (keyHeld) {
        targetT = 4.0;
      } else if (dragMode) {
        const dy = Math.max(0, ptr.y - dragStartY);
        targetT = dy > 8 ? clamp(dy / 36, 0, 4.0) : 4.0;
      } else {
        targetT = 0;
      }

      // Physical travel dynamics with tactile snap + return spring feel
      const prevT = travel;
      if (pressing) {
        const hasBump = (preset === 'tactile') || (preset === 'linear' && mode === 1) || (preset === 'click' && mode !== 2);
        const bumpPos = preset === 'click' ? 1.7 : 1.2;
        let followK = 26;
        if (hasBump && travel > bumpPos - 0.35 && travel < bumpPos + 0.1 && targetT > bumpPos) followK = 7.5; // palpable resistance wall
        if (hasBump && travel >= bumpPos + 0.1 && travel < bumpPos + 0.75 && targetT > bumpPos) followK = 48; // snap collapse past bump!
        if (preset === 'return' && mode === 2) followK = 14; // heavy 95g press
        travel += (targetT - travel) * Math.min(1, dt * followK);
        vel = (travel - prevT) / Math.max(dt, 1e-3);
      } else {
        // Return spring simulation
        if (preset === 'return') {
          if (mode === 0) { vel += (-travel * 460 - vel * 26) * dt; }
          else if (mode === 1) { vel += (-travel * 26 - vel * 12) * dt; }
          else { vel += (-travel * 980 - vel * 10) * dt; }
        } else {
          vel += (-travel * 420 - vel * 28) * dt;
        }
        travel += vel * dt;
        if (travel <= 0.02 && prevT > 0.06) {
          if (preset === 'return' && mode === 2 && Math.abs(vel) > 3) {
            travel = 0.02; vel = -vel * 0.42; // harsh spring bounce!
            playTopOut();
          } else {
            travel = 0; vel = 0; playTopOut();
          }
        }
      }
      travel = clamp(travel, 0, 4.0);

      // Crossing events
      const bumpTrig = preset === 'click' ? 1.8 : 1.2;
      if (!bumped && travel >= bumpTrig && prevT < bumpTrig) { bumped = true; playBump(); }
      if (bumped && travel < bumpTrig - 0.35) bumped = false;

      if (!actuated && travel >= 2.0) {
        actuated = true;
        if (preset === 'tactile') statusMsg = '2.0mm 电触发成功 ✓（在段落坎之后）';
        else if (preset === 'linear') statusMsg = mode === 0 ? '2.0mm 平滑线性触发 ✓' : '2.0mm 段落后触发 ✓';
        if (preset === 'linear' && mode === 0 && A.ok) A.tone(660, { type: 'sine', dur: 0.06, gain: 0.06 });
      }
      if (actuated && travel < 1.65) actuated = false;

      if (!bottomed && travel >= 3.88) { bottomed = true; playBottom(); }
      if (bottomed && travel < 3.4) bottomed = false;
      flashRing = Math.max(0, flashRing - dt * 3.5);

      // ----- Render -----
      const bg = g.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
      bg.addColorStop(0, '#181a24'); bg.addColorStop(1, '#08090e');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);

      // Layout: switch left-center, force curve right
      const compact = w < 820;
      const kx = compact ? w * 0.5 : w * 0.42;
      const ky = compact ? h * 0.42 : h * 0.50;
      const depPx = (travel / 4.0) * 46;

      // Subtle desk glow
      glow(g, kx, ky + 30, 210, actuated ? `${CFG.accent}28` : 'rgba(255,255,255,0.04)');

      // Cutaway switch housing
      const hw = 152, hh = 128;
      g.fillStyle = '#141720'; rr(g, kx - hw * 0.5, ky + 10, hw, hh, 16); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1.5; g.stroke();
      // Cutaway window showing spring & contact leaf
      g.fillStyle = '#0b0d13'; rr(g, kx - hw * 0.38, ky + 24, hw * 0.76, hh - 28, 10); g.fill();

      // Helical coil spring
      const spTop = ky + 28 + depPx * 0.72, spBot = ky + hh - 8;
      const coils = 7;
      g.strokeStyle = preset === 'return' ? CFG.accent : 'rgba(205,215,235,0.68)';
      g.lineWidth = preset === 'return' ? (mode === 2 ? 3.8 : mode === 1 ? 1.6 : 2.6) : 2.2;
      g.beginPath();
      for (let i = 0; i <= coils * 2; i++) {
        const yy = lerp(spTop, spBot, i / (coils * 2));
        const xx = kx + (i % 2 === 0 ? -16 : 16);
        i ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
      }
      g.stroke();

      // Copper contact leaf & tactile cam on right side of housing
      const leafX = kx + 34, leafBend = (travel >= 1.0 && travel <= 2.2 && (preset === 'tactile' || preset === 'click' || (preset === 'linear' && mode === 1))) ? 7 : 0;
      g.strokeStyle = actuated ? '#ffd26a' : '#b8824c'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(leafX, ky + hh - 10); g.quadraticCurveTo(leafX - 6 - leafBend, ky + 70, leafX - 4, ky + 36); g.stroke();
      // Electrical contact spark when actuated
      if (actuated) {
        glow(g, leafX - 4, ky + 48, 22, 'rgba(255,220,110,0.85)');
        g.fillStyle = '#fff5cc'; g.beginPath(); g.arc(leafX - 4, ky + 48, 4, 0, TAU); g.fill();
      }

      // Colored switch stem
      g.fillStyle = CFG.stemCol;
      rr(g, kx - 20, ky - 16 + depPx, 40, 44, 5); g.fill();

      // Sculpted PBT Keycap (3D bevel)
      const capW = 166, capH = 74, capY = ky - 82 + depPx;
      const cg = g.createLinearGradient(kx - capW * 0.5, capY, kx + capW * 0.5, capY + capH);
      cg.addColorStop(0, '#363b4c'); cg.addColorStop(0.5, '#262a38'); cg.addColorStop(1, '#181b25');
      g.fillStyle = cg; rr(g, kx - capW * 0.5, capY, capW, capH, 16); g.fill();
      g.strokeStyle = actuated ? CFG.accent : 'rgba(255,255,255,0.22)'; g.lineWidth = actuated ? 2.2 : 1.4; g.stroke();
      // Concave top dish
      const dg = g.createLinearGradient(0, capY + 8, 0, capY + capH - 18);
      dg.addColorStop(0, '#1f2330'); dg.addColorStop(1, '#2f3546');
      g.fillStyle = dg; rr(g, kx - capW * 0.41, capY + 8, capW * 0.82, capH - 26, 11); g.fill();
      txt(g, preset === 'tactile' ? 'TACTILE' : preset === 'linear' ? 'LINEAR' : preset === 'click' ? 'CLICK' : 'RETURN', kx, capY + 36, 15, actuated ? CFG.accent : 'rgba(255,255,255,0.82)', 'center', 700);
      txt(g, `${travel.toFixed(2)} mm · ${Math.round(forceAt(travel))} gf`, kx, capY + 56, 11, 'rgba(255,255,255,0.48)', 'center');

      if (flashRing > 0.01) {
        g.strokeStyle = CFG.accent; g.globalAlpha = flashRing * 0.7; g.lineWidth = 2.5;
        g.beginPath(); g.arc(kx, capY + capH * 0.5, 86 + (1 - flashRing) * 60, 0, TAU); g.stroke();
        g.globalAlpha = 1;
      }

      // Live Force–Travel Curve panel
      if (!compact) {
        const gx = w * 0.61, gy = h * 0.27, gw = Math.min(340, w * 0.34), gh = 220;
        g.fillStyle = 'rgba(10,12,18,0.68)'; rr(g, gx, gy, gw, gh + 68, 16); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; g.stroke();
        txt(g, '实时 压力–行程曲线 (Force–Travel)', gx + 16, gy + 26, 12, 'rgba(255,255,255,0.78)', 'left', 600);
        const px0 = gx + 38, py0 = gy + gh - 16, pw = gw - 58, ph = gh - 62;
        // Grid lines
        g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
        for (let k = 0; k <= 4; k++) {
          const xx = px0 + (k / 4) * pw;
          g.beginPath(); g.moveTo(xx, py0); g.lineTo(xx, py0 - ph); g.stroke();
          txt(g, `${k}mm`, xx, py0 + 14, 10, 'rgba(255,255,255,0.4)', 'center');
        }
        [30, 60, 90].forEach((gf) => {
          const yy = py0 - ((gf - 10) / 95) * ph;
          g.beginPath(); g.moveTo(px0, yy); g.lineTo(px0 + pw, yy); g.stroke();
          txt(g, `${gf}g`, px0 - 6, yy + 3, 10, 'rgba(255,255,255,0.38)', 'right');
        });
        // Actuation vertical line at 2.0mm
        const ax = px0 + (2.0 / 4.0) * pw;
        g.strokeStyle = 'rgba(255,215,120,0.4)'; g.setLineDash([3, 4]);
        g.beginPath(); g.moveTo(ax, py0); g.lineTo(ax, py0 - ph); g.stroke(); g.setLineDash([]);
        txt(g, '触发 2.0mm', ax + 4, py0 - ph + 12, 10, '#ffd980');

        if (preset === 'tactile') {
          const bx2 = px0 + (1.2 / 4.0) * pw;
          g.strokeStyle = 'rgba(255,165,110,0.5)'; g.setLineDash([2, 3]);
          g.beginPath(); g.moveTo(bx2, py0); g.lineTo(bx2, py0 - ph); g.stroke(); g.setLineDash([]);
          txt(g, '段落坎 1.2mm', bx2 - 4, py0 - ph + 26, 10, '#ffae70', 'right');
        }

        // Force curve path
        g.strokeStyle = CFG.accent; g.lineWidth = 2.6; g.beginPath();
        for (let i = 0; i <= 80; i++) {
          const mm = (i / 80) * 4.0;
          const xx = px0 + (mm / 4.0) * pw;
          const yy = py0 - clamp((forceAt(mm) - 10) / 95, 0, 1) * ph;
          i ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
        }
        g.stroke();

        // Live tracking dot
        const dx = px0 + (travel / 4.0) * pw;
        const dy = py0 - clamp((forceAt(travel) - 10) / 95, 0, 1) * ph;
        glow(g, dx, dy, 20, `${CFG.accent}99`);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(dx, dy, 5.5, 0, TAU); g.fill();

        // Status footer inside graph box
        txt(g, statusMsg, gx + 16, gy + gh + 28, 12, actuated ? '#9ef5be' : 'rgba(255,255,255,0.62)');
        txt(g, '按住键帽向下缓拖，或敲击空格键', gx + 16, gy + gh + 48, 11, 'rgba(255,255,255,0.38)');
      }
      vignette(g, w, h, 0.48);
    });
  });

  /* ================================================================== */
  /* 13. ti_dial — damped rotary knob (S244) & notched detents (S246)     */
  /* ================================================================== */
  scene('ti_dial', (ctx) => {
    const preset = ctx.params.preset || 'damped';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'tech');
    const rub = fric(A, 'pink', 600, 0.9, 'bandpass');
    const spinOsc = A.ok ? A.osc('triangle', 120, { gain: 0 }) : null;
    const lim = limiter(38);

    let mode = 0;
    let angle = -0.6, angVel = 0, targetAng = -0.6;
    let dragging = false, lastPtrAng = 0, lastDetent = 0, tickFlash = 0;
    const goalAng = 0.85; // target mark for damping accuracy test

    if (preset === 'damped') {
      ab(ctx, ['恰当油阻尼', '零阻尼空转', '过重发涩'], (i) => {
        mode = i; angVel = 0; targetAng = angle;
      }, 0, [
        '阻尼均匀顺滑 · 松手即停，轻松对准刻度',
        '无阻尼惯性狂转 · 一拨就飞过头',
        '阻力过重发涩 · 拖着费力，滞后难微调'
      ]);
    } else {
      ab(ctx, ['机械卡点 (24格)', '无级顺滑 (无卡点)', '主动磁吸 (8大格)'], (i) => {
        mode = i; angVel = 0; targetAng = angle;
      }, 0, [
        '每步清晰停顿 · 不看也能数出转了几格',
        '完全顺滑无卡点 · 缺少分步确认感',
        '模拟电磁强吸合 · 一格一格干脆落位'
      ]);
    }

    function ptrAngle(p) { return Math.atan2(p.y - ctx.h * 0.5, p.x - ctx.w * 0.54); }
    function wrapDelta(d) { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }

    on(ctx, 'down', (p) => { dragging = true; lastPtrAng = ptrAngle(p); targetAng = angle; });
    on(ctx, 'move', (p) => {
      if (!dragging) return;
      const a = ptrAngle(p);
      const da = wrapDelta(a - lastPtrAng);
      lastPtrAng = a;
      if (preset === 'damped' && mode === 1) angVel += da * 52;
      else targetAng += da;
    });
    on(ctx, 'up', () => { dragging = false; });
    ctx.on('wheel', (p, e) => {
      const step = Math.sign(e.deltaY) * (preset === 'detents' ? (mode === 2 ? TAU / 8 : TAU / 24) : 0.22);
      if (preset === 'damped' && mode === 1) angVel += step * 18;
      else targetAng += step;
    });

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const cx = w * 0.54, cy = h * 0.50;
      const R = Math.min(138, Math.min(w, h) * 0.21);
      const auto = st.idle(2.8) && !dragging;

      if (auto) {
        if (preset === 'damped') {
          if (mode === 1) { if (Math.abs(angVel) < 0.6) angVel = 9.5; }
          else targetAng = Math.sin(t * 0.72) * 1.4 + 0.35;
        } else {
          targetAng = t * 0.75;
        }
      }

      const prevAng = angle;
      if (preset === 'damped') {
        if (mode === 0) {
          // Silky fluid damping: crisp critically damped follow
          const k = 1 - Math.exp(-dt * 11);
          angle += (targetAng - angle) * k;
          angVel = (angle - prevAng) / Math.max(dt, 1e-3);
        } else if (mode === 1) {
          // Zero-damping freewheel
          angle += angVel * dt;
          angVel *= Math.pow(0.68, dt);
        } else {
          // Over-damped heavy sludge
          const k = 1 - Math.exp(-dt * 2.1);
          angle += (targetAng - angle) * k;
          angVel = (angle - prevAng) / Math.max(dt, 1e-3);
        }
      } else {
        const steps = mode === 0 ? 24 : mode === 2 ? 8 : 0;
        if (steps > 0) {
          const stepRad = TAU / steps;
          const nearest = Math.round(angle / stepRad) * stepRad;
          const wellTorque = (nearest - angle) * (mode === 2 ? 180 : 95);
          const driveTorque = (targetAng - angle) * (mode === 2 ? 85 : 140);
          angVel += (driveTorque + wellTorque - angVel * (mode === 2 ? 14 : 18)) * dt;
          angle += angVel * dt;
          const idx = Math.round(angle / stepRad);
          if (idx !== lastDetent) {
            lastDetent = idx; tickFlash = 1;
            if (A.ok && lim()) {
              A.click({ freq: mode === 2 ? 2200 : 3800, q: 5.5, dur: 0.012, gain: mode === 2 ? 0.3 : 0.22 });
              A.tone(mode === 2 ? 520 : 960, { type: 'triangle', dur: 0.014, gain: 0.08 });
            }
            ctx.haptic(mode === 2 ? 12 : 6);
          }
        } else {
          angle += (targetAng - angle) * Math.min(1, dt * 14);
          angVel = (angle - prevAng) / Math.max(dt, 1e-3);
        }
      }

      const speed = Math.abs(angVel);
      tickFlash = Math.max(0, tickFlash - dt * 5);
      // Rotary audio
      if (preset === 'damped') {
        if (mode === 0) rub.set(clamp(speed * 0.018, 0, 0.065), clamp(320 + speed * 140, 180, 1200), 0.7);
        else if (mode === 2) rub.set(clamp(speed * 0.04, 0, 0.08), clamp(190 + speed * 80, 120, 600), 1.6);
        else rub.set(0, 500, 1);
        if (spinOsc && A.ok) {
          spinOsc.osc.frequency.setTargetAtTime(clamp(90 + speed * 26, 60, 1200), A.now(), 0.04);
          spinOsc.gain.gain.setTargetAtTime(mode === 1 ? clamp(speed * 0.008, 0, 0.045) : 0, A.now(), 0.04);
        }
      } else {
        rub.set(mode === 1 ? clamp(speed * 0.012, 0, 0.04) : 0, 900, 0.6);
        if (spinOsc && A.ok) spinOsc.gain.gain.setTargetAtTime(0, A.now(), 0.05);
      }

      // ----- Render -----
      const bg = g.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#181a24'); bg.addColorStop(1, '#07080d');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);

      // Outer scale ring
      const tickCount = preset === 'detents' ? (mode === 2 ? 8 : 24) : 36;
      const activeIdx = ((Math.round(angle / (TAU / tickCount)) % tickCount) + tickCount) % tickCount;
      for (let i = 0; i < tickCount; i++) {
        const a = (i / tickCount) * TAU;
        const isHit = preset === 'detents' && mode !== 1 && i === activeIdx;
        const r1 = R + 16, r2 = R + (isHit ? 32 : (i % 3 === 0 ? 28 : 22));
        g.strokeStyle = isHit ? '#ffb280' : 'rgba(255,255,255,0.22)';
        g.lineWidth = isHit ? 3 : 1.5;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke();
      }

      // Target mark for damping mode
      if (preset === 'damped') {
        const tx = cx + Math.cos(goalAng) * (R + 40), ty = cy + Math.sin(goalAng) * (R + 40);
        const onTarget = Math.abs(wrapDelta(angle - goalAng)) < 0.09;
        glow(g, tx, ty, 24, onTarget ? 'rgba(130,245,180,0.75)' : 'rgba(255,180,120,0.35)');
        g.fillStyle = onTarget ? '#9cf5c4' : '#ffb884';
        g.beginPath(); g.arc(tx, ty, 6, 0, TAU); g.fill();
        txt(g, onTarget ? '精准对准 ✓' : '目标刻度', tx + 14, ty + 4, 12, onTarget ? '#9cf5c4' : 'rgba(255,255,255,0.6)');
      }

      // Ghost pointer target arc when over-damped (shows lag)
      if (preset === 'damped' && mode === 2 && Math.abs(targetAng - angle) > 0.06) {
        g.strokeStyle = 'rgba(255,140,110,0.45)'; g.lineWidth = 3; g.setLineDash([4, 4]);
        g.beginPath(); g.arc(cx, cy, R + 8, Math.min(angle, targetAng), Math.max(angle, targetAng)); g.stroke(); g.setLineDash([]);
      }

      // Knob cast shadow
      glow(g, cx + 6, cy + 16, R * 1.32, 'rgba(0,0,0,0.65)');

      // Knurled outer bezel
      g.save(); g.translate(cx, cy); g.rotate(angle);
      const outerGr = g.createLinearGradient(-R, -R, R, R);
      outerGr.addColorStop(0, '#4a5062'); outerGr.addColorStop(0.45, '#252936'); outerGr.addColorStop(1, '#10121a');
      g.fillStyle = outerGr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.6; g.stroke();

      // Machined knurl grooves around edge
      g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 1.4;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        g.beginPath(); g.moveTo(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10));
        g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.stroke();
      }

      // Recessed brushed aluminum cap
      const capR = R * 0.84;
      const capGr = g.createRadialGradient(-capR * 0.25, -capR * 0.25, 8, 0, 0, capR);
      capGr.addColorStop(0, '#3a4052'); capGr.addColorStop(0.7, '#1d202b'); capGr.addColorStop(1, '#141720');
      g.fillStyle = capGr; g.beginPath(); g.arc(0, 0, capR, 0, TAU); g.fill();
      // Subtle radial brushed sheen wedge
      g.fillStyle = 'rgba(255,255,255,0.055)';
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, capR, -0.5, 0.35); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, capR, Math.PI - 0.5, Math.PI + 0.35); g.closePath(); g.fill();

      // Illuminated position indicator groove
      const indCol = tickFlash > 0.1 ? '#ffd8b0' : '#ff9f7a';
      g.fillStyle = indCol; rr(g, capR * 0.44, -4, capR * 0.44, 8, 4); g.fill();
      g.restore();

      // Center digital step / velocity readout
      if (preset === 'detents') {
        txt(g, mode === 1 ? `${((angle * 180 / Math.PI) % 360 + 360).toFixed(0)}°` : `${activeIdx + 1}/${tickCount}`, cx, cy + 7, 24, '#fff', 'center', 600);
        txt(g, mode === 1 ? '无级旋转' : '当前卡点格位', cx, cy + 28, 11, 'rgba(255,255,255,0.45)', 'center');
      } else {
        txt(g, `${speed.toFixed(1)}`, cx, cy + 6, 26, '#fff', 'center', 300);
        txt(g, 'rad/s 角速度', cx, cy + 26, 11, 'rgba(255,255,255,0.45)', 'center');
      }

      // Detent pawl cross-section diagram on right (for S246)
      if (preset === 'detents' && w > 820) {
        const px = w - 270, py = h * 0.36, pw = 232, ph = 156;
        g.fillStyle = 'rgba(10,12,18,0.62)'; rr(g, px, py, pw, ph, 14); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
        txt(g, mode === 1 ? '光滑转轴（无槽）' : mode === 2 ? '磁吸势能谷（8极）' : '弹簧滚珠卡槽', px + 14, py + 24, 12, 'rgba(255,255,255,0.75)', 'left', 600);
        const steps = mode === 2 ? 8 : 24;
        const phase = (angle / (TAU / steps)) * TAU;
        const baseY = py + 114;
        g.strokeStyle = mode === 1 ? 'rgba(255,255,255,0.3)' : '#ffb280'; g.lineWidth = 2.2;
        g.beginPath();
        for (let i = 0; i <= 100; i++) {
          const xx = px + 16 + (i / 100) * (pw - 32);
          const wave = mode === 1 ? 0 : Math.cos((i / 100) * TAU * 3 + phase) * 16;
          i ? g.lineTo(xx, baseY - wave) : g.moveTo(xx, baseY - wave);
        }
        g.stroke();
        // Spring ball riding on track
        const ballY = baseY - (mode === 1 ? 0 : Math.cos(1.5 * TAU + phase) * 16) - 10;
        g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(px + pw * 0.5, py + 44); g.lineTo(px + pw * 0.5, ballY - 8); g.stroke();
        g.fillStyle = tickFlash > 0.1 ? '#ffd8b0' : '#fff';
        g.beginPath(); g.arc(px + pw * 0.5, ballY, 8, 0, TAU); g.fill();
      }
      vignette(g, w, h, 0.48);
    });
  });

  /* ================================================================== */
  /* 14. ti_trigger — adaptive triggers (S250) & force feedback (S249)    */
  /* ================================================================== */
  scene('ti_trigger', (ctx) => {
    const preset = ctx.params.preset || 'trigger';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'tech');
    const lim = limiter(65);
    let mode = 0;

    if (preset === 'force') {
      // S249: Force Feedback Steering Wheel vs Vibration-only
      ab(ctx, ['真实力反馈 (阻力+回正拉力)', '仅振动反馈 (无方向力)'], (i) => { mode = i; }, 0, [
        '弯道自动回正拉力 + 压路肩反向踢手 · 有真实力道',
        '转动毫无方向阻力 · 压路肩只发出单调嗡嗡震动'
      ]);
      const servo = A.ok ? A.osc('sawtooth', 75, { gain: 0 }) : null;
      const sFilt = servo ? A.filter('lowpass', 240, 1.2) : null;
      if (servo) { servo.gain.disconnect(); servo.gain.connect(sFilt); }

      let wheelA = 0, wheelV = 0, userA = 0, roadZ = 0, curbKick = 0;
      let dragging = false, startX = 0, startUserA = 0;

      on(ctx, 'down', (p) => { dragging = true; startX = p.x; startUserA = userA; });
      on(ctx, 'move', (p) => { if (dragging) userA = clamp(startUserA + (p.x - startX) / 170, -1.35, 1.35); });
      on(ctx, 'up', () => { dragging = false; });

      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h;
        const cx = w * 0.56, cy = h * 0.54;
        const auto = st.idle(2.6) && !dragging;
        if (auto) userA = Math.sin(t * 0.95) * 1.15;
        else if (!dragging) userA *= Math.pow(0.08, dt);

        roadZ += dt * 420;
        const onCurb = Math.abs(wheelA) > 0.72;
        const curbSign = Math.sign(wheelA);

        if (mode === 0) {
          // True Force Feedback: centering spring pulls against userA + directional curb kickback!
          const centeringTorque = -wheelA * 44; // resists turning out & pulls straight back
          const userTorque = (userA - wheelA) * 76;
          let kick = 0;
          if (onCurb) {
            const pulse = Math.sin(t * 36) > 0.45 ? 1 : 0;
            kick = -curbSign * pulse * 58;
            if (pulse && A.ok && lim()) { A.thump({ freq: 110, to: 42, dur: 0.08, gain: 0.32 }); ctx.haptic(14); }
            curbKick = Math.min(1, curbKick + dt * 8);
          } else curbKick *= 0.85;
          wheelV += (userTorque + centeringTorque + kick - wheelV * 11) * dt;
          wheelA = clamp(wheelA + wheelV * dt, -1.45, 1.45);
        } else {
          // Vibration-only: floppy zero directional resistance
          wheelA += (userA - wheelA) * Math.min(1, dt * 18);
          wheelV = 0;
          if (onCurb) {
            curbKick = Math.min(1, curbKick + dt * 8);
            if (A.ok && lim()) { A.tone(96, { type: 'sine', dur: 0.07, gain: 0.14 }); ctx.haptic(10); }
          } else curbKick *= 0.85;
        }

        const torqueMag = mode === 0 ? clamp(Math.abs(wheelA) * 0.7 + curbKick * 0.4, 0, 1) : 0;
        if (servo && A.ok) {
          servo.osc.frequency.setTargetAtTime(clamp(68 + torqueMag * 90, 40, 400), A.now(), 0.05);
          servo.gain.gain.setTargetAtTime(torqueMag * 0.045, A.now(), 0.05);
        }

        // Background road perspective
        g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);
        const horY = h * 0.28;
        g.fillStyle = '#121520';
        g.beginPath(); g.moveTo(cx - 110, horY); g.lineTo(cx + 110, horY); g.lineTo(cx + 420, h); g.lineTo(cx - 420, h); g.closePath(); g.fill();
        // Moving red/white rumble curbs
        for (let i = 0; i < 12; i++) {
          const z0 = ((i / 12) + (roadZ * 0.002) % (1 / 12));
          const z1 = z0 + 1 / 12;
          const y0 = lerp(horY, h, z0 * z0), y1 = lerp(horY, h, z1 * z1);
          const xL0 = lerp(cx - 110, cx - 420, z0 * z0), xL1 = lerp(cx - 110, cx - 420, z1 * z1);
          const xR0 = lerp(cx + 110, cx + 420, z0 * z0), xR1 = lerp(cx + 110, cx + 420, z1 * z1);
          g.fillStyle = i % 2 === 0 ? 'rgba(255,95,85,0.45)' : 'rgba(240,245,255,0.28)';
          g.beginPath(); g.moveTo(xL0, y0); g.lineTo(xL0 + 18 * z0 + 4, y0); g.lineTo(xL1 + 18 * z1 + 4, y1); g.lineTo(xL1, y1); g.fill();
          g.beginPath(); g.moveTo(xR0, y0); g.lineTo(xR0 - 18 * z0 - 4, y0); g.lineTo(xR1 - 18 * z1 - 4, y1); g.lineTo(xR1, y1); g.fill();
        }

        // Steering wheel
        const R = Math.min(132, Math.min(w, h) * 0.21);
        const vibX = mode === 1 && onCurb ? (Math.random() - 0.5) * 6 : 0;
        const vibY = mode === 1 && onCurb ? (Math.random() - 0.5) * 6 : 0;

        // Ghost user-input target marker (shows physical lag/pushback in FFB mode!)
        if (mode === 0 && Math.abs(userA - wheelA) > 0.05) {
          g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 4; g.setLineDash([4, 5]);
          g.beginPath(); g.arc(cx, cy, R + 16, -Math.PI * 0.5 + Math.min(userA, wheelA), -Math.PI * 0.5 + Math.max(userA, wheelA)); g.stroke(); g.setLineDash([]);
        }

        // Directional force feedback torque arrows pulling back toward center!
        if (mode === 0 && Math.abs(wheelA) > 0.08) {
          const forceDir = -Math.sign(wheelA);
          const arcSpan = clamp(Math.abs(wheelA) * 0.9, 0.15, 1.1);
          const startA = -Math.PI * 0.5 + wheelA;
          const endA = startA + forceDir * arcSpan;
          g.strokeStyle = onCurb ? '#ff7c68' : '#ffb478'; g.lineWidth = 5;
          g.beginPath(); g.arc(cx, cy, R + 28, Math.min(startA, endA), Math.max(startA, endA)); g.stroke();
          // Arrowhead
          const ax = cx + Math.cos(endA) * (R + 28), ay = cy + Math.sin(endA) * (R + 28);
          g.fillStyle = onCurb ? '#ff7c68' : '#ffb478';
          g.beginPath(); g.arc(ax, ay, 7, 0, TAU); g.fill();
          txt(g, onCurb ? '路肩反推扭矩！' : '方向盘回正拉力', cx, cy - R - 44, 13, onCurb ? '#ff8b78' : '#ffc490', 'center', 600);
        } else if (mode === 1 && onCurb) {
          txt(g, '仅原地嗡嗡震动 · 无方向反力', cx, cy - R - 44, 13, '#9bb8e8', 'center', 600);
        }

        // Draw steering wheel rim & spokes
        g.save(); g.translate(cx + vibX, cy + vibY); g.rotate(wheelA);
        g.strokeStyle = '#1f2330'; g.lineWidth = 24;
        g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
        g.strokeStyle = '#3b4256'; g.lineWidth = 16;
        g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
        // Top center racing stripe
        g.strokeStyle = '#ff6b52'; g.lineWidth = 17;
        g.beginPath(); g.arc(0, 0, R, -Math.PI * 0.5 - 0.07, -Math.PI * 0.5 + 0.07); g.stroke();
        // Spokes
        g.strokeStyle = '#2d3344'; g.lineWidth = 18; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-R + 8, 8); g.lineTo(R - 8, 8); g.moveTo(0, 8); g.lineTo(0, R - 10); g.stroke();
        // Hub
        g.fillStyle = '#181c26'; g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.stroke();
        g.restore();

        // Torque meter top-right
        const px = w - 260, py = 128;
        g.fillStyle = 'rgba(10,12,18,0.62)'; rr(g, px, py, 228, 80, 12); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
        txt(g, '传回手心的反作用扭矩', px + 14, py + 24, 12, 'rgba(255,255,255,0.7)');
        txt(g, mode === 0 ? `${(torqueMag * 12).toFixed(1)} N·m` : '0.0 N·m', px + 214, py + 24, 13, mode === 0 ? '#ffc48a' : '#8094b4', 'right', 700);
        g.fillStyle = 'rgba(255,255,255,0.09)'; rr(g, px + 14, py + 40, 200, 8, 4); g.fill();
        g.fillStyle = onCurb ? '#ff7c68' : '#ffb478'; rr(g, px + 14, py + 40, 200 * torqueMag, 8, 4); g.fill();
        txt(g, '左右拖动方向盘感受拉扯与路肩', px + 14, py + 66, 11, 'rgba(255,255,255,0.45)');
        vignette(g, w, h, 0.45);
      });
      return;
    }

    // S250: Adaptive Triggers (DualSense-style variable resistance trigger)
    let pull = 0, inputEffort = 0, fired = false, shudder = 0, spark = 0, keyDown = false;
    ab(ctx, ['拉满弓弦', 'ABS 急刹车', '二段击发扳机'], (i) => {
      mode = i; pull = 0; inputEffort = 0; fired = false;
    }, 0, [
      '拉越深阻力越紧 · 松手弓弦“嗡”地弹射',
      '压到 40% 遇到硬阻并伴随 13Hz 高频顶手回踢',
      '前段轻滑 · 50% 撞上硬墙 · 加力突破瞬间干脆击发'
    ]);
    const bowOsc = A.ok ? A.osc('triangle', 120, { gain: 0 }) : null;
    on(ctx, 'down', () => { keyDown = true; });
    on(ctx, 'up', () => {
      if (mode === 0 && pull > 0.55 && A.ok) {
        A.pluck(130 + pull * 65, { dur: 1.1, gain: 0.34, bright: 0.65 });
        ctx.haptic(20); spark = 1; ctx.caption('嗖——离弦！', 1100);
      }
      keyDown = false; fired = false;
    });
    ctx.on('key', (p, e) => { if (e.code === 'Space') { keyDown = true; ctx.after(550, () => { keyDown = false; fired = false; }); } });

    function triggerForce(x) {
      if (mode === 0) return 12 + Math.pow(x, 1.55) * 86; // bow tension
      if (mode === 1) return x < 0.38 ? 16 + x * 24 : 74 + Math.sin(x * 50) * 14; // ABS wall + pulse
      return x < 0.46 ? 14 + x * 18 : x < 0.56 ? 88 : 22 + (x - 0.56) * 28; // 2-stage break wall
    }

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const auto = st.idle(2.6) && !keyDown;
      if (auto) {
        const cyc = t % 2.8;
        if (cyc < 1.55) inputEffort = U.easeInOut(cyc / 1.55);
        else {
          if (inputEffort > 0.6 && mode === 0 && A.ok && lim()) { A.pluck(165, { dur: 0.9, gain: 0.2 }); spark = 0.8; }
          inputEffort = 0; fired = false;
        }
      } else if (keyDown) {
        inputEffort = clamp(inputEffort + dt * (mode === 0 ? 0.72 : 1.15), 0, 1);
      } else {
        inputEffort = Math.max(0, inputEffort - dt * 3.8);
      }

      // Compute actual trigger travel under adaptive motor resistance
      shudder = 0;
      if (mode === 0) {
        // Bow: progressive nonlinear resistance slows pull near full draw
        const resist = 1 - pull * 0.55;
        pull += (inputEffort - pull) * Math.min(1, dt * 8 * resist);
      } else if (mode === 1) {
        // ABS braking: stiff wall at 0.42 with rapid 13Hz kickback pulses
        const target = inputEffort > 0.4 ? 0.42 + (inputEffort - 0.4) * 0.38 : inputEffort;
        if (inputEffort > 0.42) {
          const kick = Math.sin(t * 13 * TAU);
          shudder = kick * 0.045;
          if (kick > 0.7 && A.ok && lim()) { A.thump({ freq: 135, to: 55, dur: 0.05, gain: 0.25 }); ctx.haptic(10); }
        }
        pull += (target + shudder - pull) * Math.min(1, dt * 18);
      } else {
        // 2-stage trigger: pauses hard at 0.48 until inputEffort breaks past 0.68 -> SNAP to 1.0!
        if (!fired) {
          if (inputEffort < 0.48) pull += (inputEffort - pull) * Math.min(1, dt * 16);
          else if (inputEffort < 0.68) pull += (0.49 - pull) * Math.min(1, dt * 16); // stuck on crisp wall
          else {
            fired = true; pull = 1.0; spark = 1;
            if (A.ok) { A.click({ freq: 3800, q: 3, dur: 0.018, gain: 0.42 }); A.thump({ freq: 170, to: 48, dur: 0.12, gain: 0.38 }); }
            ctx.haptic(22); ctx.shake(4, 140); ctx.caption('咔！突破阻墙击发', 1000);
          }
        } else {
          if (inputEffort < 0.15) { fired = false; pull = 0; }
          else pull += (1.0 - pull) * Math.min(1, dt * 24);
        }
      }
      pull = clamp(pull, 0, 1);
      spark = Math.max(0, spark - dt * 3.2);

      if (bowOsc && A.ok) {
        bowOsc.osc.frequency.setTargetAtTime(clamp(100 + pull * 190, 60, 800), A.now(), 0.04);
        bowOsc.gain.gain.setTargetAtTime(mode === 0 && pull > 0.15 ? 0.025 * pull : 0, A.now(), 0.04);
      }

      // ----- Render -----
      const bg = g.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#161b28'); bg.addColorStop(1, '#07090f');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);

      const compact = w < 820;
      const cx = compact ? w * 0.5 : w * 0.42, cy = h * 0.46;

      // Controller shoulder housing silhouette
      g.fillStyle = '#1b2030'; rr(g, cx - 135, cy - 66, 220, 152, 34); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1.5; g.stroke();

      // Internal adaptive servo gear
      const gx0 = cx - 42, gy0 = cy + 6;
      g.save(); g.translate(gx0, gy0); g.rotate(pull * 2.4);
      g.fillStyle = '#2d354c'; g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.fill();
      g.strokeStyle = mode === 1 && inputEffort > 0.42 ? '#ff7d6b' : '#7ac8ff'; g.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        g.beginPath(); g.moveTo(Math.cos(a) * 28, Math.sin(a) * 28); g.lineTo(Math.cos(a) * 40, Math.sin(a) * 40); g.stroke();
      }
      g.restore();

      // Pivoting Curved Adaptive Trigger Lever
      const pivX = cx + 48, pivY = cy - 42;
      g.save(); g.translate(pivX, pivY); g.rotate(pull * 0.62);
      const tg = g.createLinearGradient(0, 0, 56, 130);
      tg.addColorStop(0, '#eef3ff'); tg.addColorStop(0.5, '#99a8c4'); tg.addColorStop(1, '#4b556b');
      g.fillStyle = tg;
      g.beginPath();
      g.moveTo(-12, -8); g.lineTo(24, -4);
      g.quadraticCurveTo(54, 56, 72, 118);
      g.quadraticCurveTo(56, 134, 34, 122);
      g.quadraticCurveTo(18, 66, -12, 16);
      g.closePath(); g.fill();
      g.strokeStyle = spark > 0.1 ? '#ffd880' : 'rgba(255,255,255,0.4)'; g.lineWidth = 1.8; g.stroke();
      g.restore();
      // Pivot pin
      g.fillStyle = '#ff9f7a'; g.beginPath(); g.arc(pivX, pivY, 7, 0, TAU); g.fill();

      if (spark > 0.01) {
        glow(g, pivX + 46, pivY + 86, 90, `rgba(255,215,130,${spark * 0.7})`);
      }
      txt(g, `扳机行程 ${Math.round(pull * 100)}%`, cx - 10, cy + 120, 14, '#e6eefc', 'center', 600);
      txt(g, mode === 0 ? '越拉越紧 · 松手弹射' : mode === 1 ? '40% 处高频回踢顶手' : (fired ? '已突破硬墙击发！' : '按住感受中段硬阻墙'), cx - 10, cy + 142, 12, 'rgba(255,255,255,0.52)', 'center');

      // Resistance curve graph on right
      if (!compact) {
        const rx = w * 0.60, ry = h * 0.28, rw = Math.min(340, w * 0.34), rh = 216;
        g.fillStyle = 'rgba(10,12,18,0.68)'; rr(g, rx, ry, rw, rh + 50, 16); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.stroke();
        txt(g, '自适应马达阻力曲线', rx + 16, ry + 26, 12, 'rgba(255,255,255,0.78)', 'left', 600);
        const px0 = rx + 30, py0 = ry + rh - 18, pw = rw - 48, ph = rh - 64;
        g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px0, py0); g.lineTo(px0 + pw, py0); g.moveTo(px0, py0); g.lineTo(px0, py0 - ph); g.stroke();
        g.strokeStyle = mode === 0 ? '#ffb878' : mode === 1 ? '#ff7d6b' : '#7cd8ff';
        g.lineWidth = 2.6; g.beginPath();
        for (let i = 0; i <= 80; i++) {
          const u = i / 80;
          const xx = px0 + u * pw;
          const yy = py0 - (triggerForce(u) / 105) * ph;
          i ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
        }
        g.stroke();
        const dotX = px0 + pull * pw, dotY = py0 - (triggerForce(pull) / 105) * ph;
        glow(g, dotX, dotY, 18, 'rgba(255,220,170,0.6)');
        g.fillStyle = '#fff'; g.beginPath(); g.arc(dotX, dotY, 5.5, 0, TAU); g.fill();
        txt(g, '0%', px0, py0 + 15, 10, 'rgba(255,255,255,0.4)');
        txt(g, '100% 满程', px0 + pw, py0 + 15, 10, 'rgba(255,255,255,0.4)', 'right');
        txt(g, `手指施力 ${Math.round(inputEffort * 100)}%  ·  当前阻尼 ${Math.round(triggerForce(pull))}%`, rx + 16, ry + rh + 28, 12, 'rgba(255,255,255,0.65)');
      }
      vignette(g, w, h, 0.45);
    });
  });

  /* ================================================================== */
  /* 15. ti_haptics — haptic confirm / vibrotactile / HD / spatial        */
  /* ================================================================== */
  scene('ti_haptics', (ctx) => {
    const preset = ctx.params.preset || 'confirm';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'tech');
    const lim = limiter(45);
    let mode = 0;

    if (preset === 'confirm') {
      // S247: Haptic confirmation on dark tactile glass controls
      ab(ctx, ['开启触觉反馈', '关闭反馈 (盲按)'], (i) => { mode = i; }, 0, [
        '每次按压、拨动都有干脆的触觉回响与震动波纹',
        '毫无触觉回音 · 不确定操作到底生效没有'
      ]);
      let toggleOn = true, sliderVal = 0.6, btnPress = 0, ripples = [], dragSlide = false, lastStep = 6;
      const fireHaptic = (x, y, label, strong) => {
        if (mode === 0) {
          ripples.push({ x, y, r: 10, a: 1 });
          if (A.ok) {
            A.thump({ freq: strong ? 185 : 220, to: 70, dur: strong ? 0.08 : 0.045, gain: strong ? 0.34 : 0.2, click: false });
            A.click({ freq: strong ? 2400 : 3400, q: 3, dur: 0.012, gain: strong ? 0.25 : 0.16 });
          }
          ctx.haptic(strong ? 16 : 8);
          if (label) ctx.caption(label, 900);
        }
      };

      on(ctx, 'down', (p) => {
        const cx = ctx.w * 0.56, cy = ctx.h * 0.49;
        if (Math.hypot(p.x - (cx - 120), p.y - cy) < 52) { btnPress = 1; fireHaptic(cx - 120, cy, '已确认 ✓', true); }
        else if (Math.abs(p.x - (cx + 115)) < 56 && Math.abs(p.y - (cy - 36)) < 32) { toggleOn = !toggleOn; fireHaptic(cx + 115, cy - 36, toggleOn ? '已开启' : '已关闭', true); }
        else if (Math.abs(p.x - (cx + 115)) < 96 && Math.abs(p.y - (cy + 44)) < 30) { dragSlide = true; }
        else { btnPress = 1; fireHaptic(p.x, p.y, mode === 0 ? '触觉确认' : '', false); }
      });
      on(ctx, 'move', (p) => {
        if (!dragSlide) return;
        const sx0 = ctx.w * 0.56 + 30;
        sliderVal = clamp((p.x - sx0) / 170, 0, 1);
        const step = Math.round(sliderVal * 10);
        if (step !== lastStep) { lastStep = step; fireHaptic(sx0 + sliderVal * 170, ctx.h * 0.49 + 44, '', false); }
      });
      on(ctx, 'up', () => { dragSlide = false; });

      let autoAcc = 0;
      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.49;
        if (st.idle(2.8)) {
          autoAcc += dt;
          if (autoAcc > 1.8) { autoAcc = 0; btnPress = 1; toggleOn = !toggleOn; fireHaptic(cx - 120, cy, '', true); }
        }
        btnPress = Math.max(0, btnPress - dt * 5);

        g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);
        // Glass console panel
        const pw = 410, ph = 210, px = cx - pw * 0.5, py = cy - ph * 0.5;
        g.fillStyle = 'rgba(24,28,42,0.72)'; rr(g, px, py, pw, ph, 24); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5; g.stroke();

        // Ripple shockwaves
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i]; r.r += dt * 260; r.a -= dt * 2.2;
          if (r.a <= 0) { ripples.splice(i, 1); continue; }
          g.strokeStyle = `rgba(255,180,140,${r.a * 0.7})`; g.lineWidth = 2.5 * r.a;
          g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke();
        }

        // Left: Tactile Power Button
        const bx = cx - 120, by = cy, br = 48 - (mode === 0 ? btnPress * 5 : 0);
        const bg2 = g.createRadialGradient(bx - 10, by - 12, 4, bx, by, br);
        bg2.addColorStop(0, '#3a4258'); bg2.addColorStop(1, '#1a1e2b');
        g.fillStyle = bg2; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill();
        g.strokeStyle = mode === 0 && btnPress > 0.1 ? '#ffad85' : 'rgba(255,255,255,0.22)'; g.lineWidth = 2; g.stroke();
        txt(g, '按压确认', bx, by + 5, 13, '#fff', 'center', 600);

        // Top-right: Toggle Switch
        const tx = cx + 115, ty = cy - 36;
        g.fillStyle = toggleOn ? '#ff9f7a' : 'rgba(255,255,255,0.14)';
        rr(g, tx - 44, ty - 20, 88, 40, 20); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(tx + (toggleOn ? 22 : -22), ty, 15, 0, TAU); g.fill();
        txt(g, '拨动开关', tx, ty - 30, 11, 'rgba(255,255,255,0.55)', 'center');

        // Bottom-right: Detent Slider
        const sx0 = cx + 30, sy = cy + 44, sw = 170;
        g.fillStyle = 'rgba(255,255,255,0.12)'; rr(g, sx0, sy - 4, sw, 8, 4); g.fill();
        g.fillStyle = '#ff9f7a'; rr(g, sx0, sy - 4, sw * sliderVal, 8, 4); g.fill();
        for (let k = 0; k <= 10; k++) { g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(sx0 + (k / 10) * sw - 0.5, sy + 10, 1, 5); }
        g.fillStyle = '#fff'; g.beginPath(); g.arc(sx0 + sw * sliderVal, sy, 12, 0, TAU); g.fill();
        txt(g, '刻度滑条', sx0 + sw * 0.5, sy - 16, 11, 'rgba(255,255,255,0.55)', 'center');
        vignette(g, w, h, 0.45);
      });
      return;
    }

    if (preset === 'vibro') {
      // S248: Vibrotactile pulse pad + live oscilloscope
      const PADS = [
        { name: '轻敲 Tap', desc: '220 Hz · 18 ms · 干脆轻点', f: 220, dur: 0.025, amp: 0.65, pat: [10], pulses: [0] },
        { name: '心跳 Pulse', desc: '95 Hz · 双脉冲 · 温润律动', f: 95, dur: 0.08, amp: 0.85, pat: [18, 70, 18], pulses: [0, 0.14] },
        { name: '滚轮 Tick', desc: '280 Hz · 5连脉冲 · 细密节奏', f: 280, dur: 0.015, amp: 0.55, pat: [6, 26, 6, 26, 6], pulses: [0, 0.045, 0.09, 0.135, 0.18] },
        { name: '重击 Impact', desc: '56 Hz · 130 ms · 沉重轰震', f: 56, dur: 0.16, amp: 1.0, pat: [55], pulses: [0] },
      ];
      let activePad = 0, shakeT = 0, wavePts = new Float32Array(220), autoTimer = 0;
      function triggerPad(i) {
        activePad = i; shakeT = 0.45;
        const p = PADS[i];
        ctx.haptic(p.pat);
        if (A.ok) {
          p.pulses.forEach((off) => {
            if (p.f < 110) A.thump({ when: off, freq: p.f * 1.4, to: p.f * 0.65, dur: p.dur * 1.4, gain: 0.36 * p.amp, click: false });
            else { A.tone(p.f, { when: off, type: 'triangle', dur: p.dur, release: 0.02, gain: 0.22 * p.amp }); A.click({ when: off, freq: p.f * 9, q: 3, dur: 0.012, gain: 0.18 * p.amp }); }
          });
        }
        // Build representative waveform burst for oscilloscope
        for (let k = 0; k < wavePts.length; k++) {
          const sec = (k / wavePts.length) * 0.28;
          let v = 0;
          for (const off of p.pulses) {
            const dt2 = sec - off;
            if (dt2 >= 0 && dt2 < p.dur * 2.2) {
              const env = Math.exp(-dt2 / (p.dur * 0.7)) * Math.sin(Math.min(1, dt2 / 0.004) * Math.PI * 0.5);
              v += Math.sin(dt2 * p.f * 0.5 * TAU) * env * p.amp;
            }
          }
          wavePts[k] = clamp(v, -1, 1);
        }
      }
      triggerPad(0);

      on(ctx, 'down', (p) => {
        const cx = ctx.w * 0.56, cy = ctx.h * 0.42;
        for (let i = 0; i < 4; i++) {
          const px = cx + (i % 2 === 0 ? -105 : 105), py = cy + (i < 2 ? -64 : 64);
          if (Math.abs(p.x - px) < 92 && Math.abs(p.y - py) < 52) { triggerPad(i); return; }
        }
        triggerPad((activePad + 1) % 4);
      });

      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.41;
        if (st.idle(2.8)) { autoTimer += dt; if (autoTimer > 2.2) { autoTimer = 0; triggerPad((activePad + 1) % 4); } }
        shakeT = Math.max(0, shakeT - dt);

        g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) {
          const p = PADS[i];
          const isAct = i === activePad && shakeT > 0;
          const jx = isAct ? Math.sin(t * p.f * 0.6) * shakeT * 12 * p.amp : 0;
          const jy = isAct ? Math.cos(t * p.f * 0.5) * shakeT * 8 * p.amp : 0;
          const px = cx + (i % 2 === 0 ? -108 : 108) + jx, py = cy + (i < 2 ? -64 : 64) + jy;
          g.fillStyle = i === activePad ? 'rgba(255,159,122,0.16)' : 'rgba(24,28,42,0.75)';
          rr(g, px - 94, py - 50, 188, 100, 16); g.fill();
          g.strokeStyle = i === activePad ? '#ff9f7a' : 'rgba(255,255,255,0.12)'; g.lineWidth = i === activePad ? 2 : 1.2; g.stroke();
          if (isAct) glow(g, px, py, 95, `rgba(255,159,122,${shakeT * 0.45})`);
          txt(g, p.name, px, py - 6, 16, '#fff', 'center', 700);
          txt(g, p.desc, px, py + 20, 11, 'rgba(255,255,255,0.58)', 'center');
        }

        // Oscilloscope waveform box below pads
        const ox = cx - 202, oy = cy + 136, ow = 404, oh = 92;
        g.fillStyle = 'rgba(12,14,22,0.75)'; rr(g, ox, oy, ow, oh, 14); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
        txt(g, `振动波形 · ${PADS[activePad].name}（频率 × 强度 × 时长）`, ox + 14, oy + 20, 11, 'rgba(255,255,255,0.65)');
        g.strokeStyle = '#ffad85'; g.lineWidth = 2; g.beginPath();
        for (let k = 0; k < wavePts.length; k++) {
          const xx = ox + 14 + (k / (wavePts.length - 1)) * (ow - 28);
          const yy = oy + 58 - wavePts[k] * 26;
          k ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
        }
        g.stroke();
        vignette(g, w, h, 0.45);
      });
      return;
    }

    if (preset === 'hd') {
      // S251: High-Definition Haptics (LRA crisp micro-transients) vs Legacy ERM muddy buzz
      let tex = 0;
      const TEX = ['细雨轻敲', '弹珠滚落', '砂石脚步', '精密齿轮'];
      ab(ctx, ['HD 精细线性马达', '传统嗡嗡转子马达'], (i) => { mode = i; }, 0, [
        '毫秒级精准起停 · 能清晰分辨每颗雨滴与弹珠',
        '惯性沉重拖尾 · 所有细腻节奏糊成一团“嗡——”'
      ]);
      const texBtn = button(ctx, `质感样本：${TEX[0]} ↻`, 'top:134px;right:24px', () => {
        tex = (tex + 1) % TEX.length;
        texBtn.textContent = `质感样本：${TEX[tex]} ↻`;
      });

      const events = [], trace = new Float32Array(220);
      let evAcc = 0, envEnergy = 0, stepCount = 0;

      function spawnMicro(x, y) {
        const hd = mode === 0;
        events.push({ x, y, r: 6, a: 1, hd, tex });
        envEnergy = Math.min(1, envEnergy + (hd ? 0.95 : 0.7));
        if (hd) {
          ctx.haptic(5);
          if (A.ok && lim()) {
            if (tex === 0) { A.click({ freq: U.rand(3600, 6200), q: 6, dur: 0.008, gain: 0.22 }); A.tone(U.rand(1200, 2200), { dur: 0.012, gain: 0.06 }); }
            else if (tex === 1) { A.tone(U.rand(760, 1280), { type: 'sine', dur: 0.018, gain: 0.14 }); A.click({ freq: 2900, q: 4, dur: 0.009, gain: 0.18 }); }
            else if (tex === 2) { A.click({ freq: U.rand(1100, 1900), q: 1.5, dur: 0.032, gain: 0.24, noise: 'pink' }); A.thump({ freq: 115, to: 52, dur: 0.055, gain: 0.2, click: false }); }
            else { A.click({ freq: 4400, q: 7, dur: 0.007, gain: 0.25 }); A.tone(1600, { type: 'triangle', dur: 0.01, gain: 0.08 }); }
          }
        } else {
          ctx.haptic(45);
          if (A.ok && lim()) {
            A.tone(112, { type: 'sawtooth', dur: 0.19, release: 0.08, gain: 0.14, filter: 'lowpass', freq: 290 });
          }
        }
      }

      on(ctx, 'down', (p) => spawnMicro(p.x, p.y));

      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.44;
        evAcc += dt;
        const interval = tex === 0 ? 0.22 : tex === 1 ? Math.max(0.09, 0.34 - (stepCount % 6) * 0.045) : tex === 2 ? 0.46 : 0.15;
        if (evAcc >= interval) {
          evAcc = 0; stepCount++;
          const rx = cx + U.rand(-190, 190), ry = cy + U.rand(-90, 90);
          spawnMicro(rx, ry);
        }

        // Waveform envelope decay: HD drops razor-fast (6ms), ERM smears slowly (180ms)
        envEnergy *= Math.exp(-dt * (mode === 0 ? 48 : 5.5));
        trace.copyWithin(0, 1);
        trace[trace.length - 1] = envEnergy * Math.sin(t * (mode === 0 ? 160 : 48));

        g.fillStyle = '#080a10'; g.fillRect(0, 0, w, h);
        // Texture stage zone
        g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
        rr(g, cx - 230, cy - 125, 460, 250, 22); g.stroke();
        txt(g, `当前精细样本：${TEX[tex]}`, cx, cy - 100, 13, mode === 0 ? '#9ef0ff' : '#d2a080', 'center', 600);

        for (let i = events.length - 1; i >= 0; i--) {
          const e = events[i];
          e.r += dt * (e.hd ? 150 : 75);
          e.a -= dt * (e.hd ? 2.4 : 0.9);
          if (e.a <= 0) { events.splice(i, 1); continue; }
          if (e.hd) {
            g.strokeStyle = `rgba(130,240,255,${e.a * 0.85})`; g.lineWidth = 1.6;
            g.beginPath(); g.arc(e.x, e.y, e.r, 0, TAU); g.stroke();
            g.fillStyle = `rgba(255,255,255,${e.a})`; g.beginPath(); g.arc(e.x, e.y, 2.5, 0, TAU); g.fill();
          } else {
            glow(g, e.x, e.y, 58 + e.r * 0.6, `rgba(255,140,95,${e.a * 0.32})`);
          }
        }

        // Live Actuator Response Oscilloscope
        const ox = cx - 230, oy = cy + 144, ow = 460, oh = 86;
        g.fillStyle = 'rgba(10,12,18,0.72)'; rr(g, ox, oy, ow, oh, 14); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
        txt(g, mode === 0 ? 'HD 瞬态响应（5ms 干脆尖峰）' : '传统转子响应（180ms 拖尾糊成一团）', ox + 14, oy + 20, 11, mode === 0 ? '#8ef0ff' : '#ffa680');
        g.strokeStyle = mode === 0 ? '#7ceeff' : '#ff9a76'; g.lineWidth = 2; g.beginPath();
        for (let k = 0; k < trace.length; k++) {
          const xx = ox + 14 + (k / (trace.length - 1)) * (ow - 28);
          const yy = oy + 54 - trace[k] * 24;
          k ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
        }
        g.stroke();
        vignette(g, w, h, 0.45);
      });
      return;
    }

    // S252: Spatial Haptic Effects — 3x3 directional multi-actuator array + stereo pan
    ab(ctx, ['环绕流动', '定点方向脉冲', '自由划过矩阵'], (i) => { mode = i; }, 0, [
      '触觉波沿机身外圈依次传递 · 清晰感知旋转方向',
      '点击任意方位 · 对应象限马达精准发力定位',
      '手指在面板上划过 · 触觉轨迹紧随移动方向'
    ]);
    const nodes = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) nodes.push({ r, c, e: 0 });
    const ringOrder = [0, 1, 2, 5, 8, 7, 6, 3];
    let ringIdx = 0, ringAcc = 0, lastHit = -1, dirVec = { x: 1, y: 0 };

    function fireNode(idx) {
      const n = nodes[idx]; if (!n) return;
      n.e = 1;
      const pan = (n.c - 1) * 0.92; // -0.92 Left, 0 Center, +0.92 Right
      const pitch = n.r === 0 ? 250 : n.r === 1 ? 165 : 105; // Top higher, Bottom deeper
      if (A.ok && lim()) {
        A.tone(pitch, { type: 'sine', dur: 0.09, release: 0.06, gain: 0.22, pan });
        A.click({ freq: 1800 + (2 - n.r) * 700, q: 2.5, dur: 0.018, gain: 0.14, pan });
      }
      ctx.haptic(8);
    }

    function nearestNode(px, py, cx, cy, gap) {
      let best = 4, bestD = 1e9;
      for (let i = 0; i < 9; i++) {
        const nx = cx + (nodes[i].c - 1) * gap, ny = cy + (nodes[i].r - 1) * gap;
        const d = Math.hypot(px - nx, py - ny);
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    on(ctx, 'down', (p) => {
      const cx = ctx.w * 0.56, cy = ctx.h * 0.50, gap = 92;
      const idx = nearestNode(p.x, p.y, cx, cy, gap);
      dirVec = { x: nodes[idx].c - 1, y: nodes[idx].r - 1 };
      fireNode(idx);
    });

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.50, gap = 94;
      if (mode === 0) {
        ringAcc += dt;
        if (ringAcc > 0.24) {
          ringAcc = 0;
          const prev = nodes[ringOrder[ringIdx]];
          ringIdx = (ringIdx + 1) % ringOrder.length;
          const cur = nodes[ringOrder[ringIdx]];
          dirVec = { x: cur.c - prev.c, y: cur.r - prev.r };
          fireNode(ringOrder[ringIdx]);
        }
      } else if (mode === 2 && (!st.idle(2.5) || st.down)) {
        const idx = nearestNode(ptr.x, ptr.y, cx, cy, gap);
        if (idx !== lastHit) {
          if (lastHit >= 0) dirVec = { x: nodes[idx].c - nodes[lastHit].c, y: nodes[idx].r - nodes[lastHit].r };
          lastHit = idx; fireNode(idx);
        }
      } else if (mode === 2 && st.idle(2.5)) {
        const ox = cx + Math.sin(t * 1.4) * gap * 1.15, oy = cy + Math.cos(t * 0.9) * gap * 1.15;
        const idx = nearestNode(ox, oy, cx, cy, gap);
        if (idx !== lastHit) { lastHit = idx; fireNode(idx); }
      }

      g.fillStyle = '#080b12'; g.fillRect(0, 0, w, h);
      // Device silhouette housing
      g.fillStyle = 'rgba(20,25,38,0.72)'; rr(g, cx - 156, cy - 156, 312, 312, 38); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.6; g.stroke();

      // Compass orientation labels
      txt(g, '前 / 上 (高频)', cx, cy - 170, 11, 'rgba(255,255,255,0.45)', 'center');
      txt(g, '后 / 下 (低频)', cx, cy + 182, 11, 'rgba(255,255,255,0.45)', 'center');
      txt(g, '左声道 L', cx - 174, cy + 4, 11, 'rgba(255,255,255,0.45)', 'right');
      txt(g, '右声道 R', cx + 174, cy + 4, 11, 'rgba(255,255,255,0.45)', 'left');

      // 3x3 Actuator Nodes
      for (let i = 0; i < 9; i++) {
        const n = nodes[i]; n.e = Math.max(0, n.e - dt * 2.2);
        const nx = cx + (n.c - 1) * gap, ny = cy + (n.r - 1) * gap;
        if (n.e > 0.02) {
          glow(g, nx, ny, 68 * n.e + 20, `rgba(255,165,120,${n.e * 0.55})`);
          g.strokeStyle = `rgba(255,195,155,${n.e * 0.8})`; g.lineWidth = 2;
          g.beginPath(); g.arc(nx, ny, 22 + (1 - n.e) * 48, 0, TAU); g.stroke();
        }
        g.fillStyle = n.e > 0.1 ? `rgba(255,180,135,${0.35 + n.e * 0.65})` : 'rgba(255,255,255,0.08)';
        g.beginPath(); g.arc(nx, ny, 18 + n.e * 5, 0, TAU); g.fill();
        g.strokeStyle = n.e > 0.1 ? '#ffd6bc' : 'rgba(255,255,255,0.2)'; g.lineWidth = 1.5; g.stroke();
      }
      vignette(g, w, h, 0.45);
    });
  });

  /* ================================================================== */
  /* 16. ti_midair — ultrasonic phased-array mid-air haptics (S253)       */
  /* ================================================================== */
  scene('ti_midair', (ctx) => {
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    let mode = 0;
    ab(ctx, ['悬空声压球', '空中同心涟漪', '旋转超声风涡'], (i) => { mode = i; }, 0, [
      '40kHz 聚焦超声在空中聚出局部压力 · 不碰实体',
      '手掌悬停掠过 · 空气中浮现清晰波纹纹理',
      '声场焦点高速旋绕 · 掌心感到轻柔涡流压力'
    ]);
    ambient(A, 'tech');
    const amBuzz = A.ok ? A.osc('sine', 196, { gain: 0 }) : null;
    const amHi = A.ok ? A.osc('triangle', 1568, { gain: 0 }) : null;
    let focusEnergy = 0, wasInside = false;

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const cx = w * 0.56, boardY = h * 0.78, floatY = h * 0.43;
      const auto = st.idle(2.5);
      const hx = auto ? cx + Math.sin(t * 0.9) * 140 : ptr.x;
      const hy = auto ? floatY + Math.cos(t * 0.7) * 52 : ptr.y;

      const dist = Math.hypot(hx - cx, hy - floatY);
      let pressure = 0;
      if (mode === 0) pressure = clamp(1 - Math.abs(dist - 68) / 52, 0, 1) * 0.75 + clamp(1 - dist / 74, 0, 1) * 0.4;
      else if (mode === 1) pressure = clamp(1 - dist / 160, 0, 1) * (0.5 + 0.5 * Math.sin(dist * 0.13 - t * 6));
      else {
        const vx = cx + Math.cos(t * 4.5) * 62, vy = floatY + Math.sin(t * 4.5) * 42;
        pressure = clamp(1 - Math.hypot(hx - vx, hy - vy) / 86, 0, 1);
      }
      pressure = clamp(pressure, 0, 1);
      focusEnergy += (pressure - focusEnergy) * Math.min(1, dt * 8);

      if (pressure > 0.5 && !wasInside) {
        ctx.haptic(8);
        if (A.ok) A.click({ freq: 3800, q: 4, dur: 0.015, gain: 0.09 });
      }
      wasInside = pressure > 0.5;

      if (amBuzz && A.ok) {
        const now = A.now();
        amBuzz.osc.frequency.setTargetAtTime(clamp(165 + focusEnergy * 95 + Math.sin(t * 18) * 10, 80, 600), now, 0.04);
        amBuzz.gain.gain.setTargetAtTime(0.045 * focusEnergy, now, 0.04);
        amHi.gain.gain.setTargetAtTime(0.014 * focusEnergy, now, 0.05);
      }

      // Background dark lab
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#070b16'); bg.addColorStop(1, '#04060c');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);

      // Perspective ultrasonic phased-array emitter board at bottom
      const cols = 12, rows = 5;
      const bwTop = 260, bwBot = 390, bh = 86;
      g.fillStyle = '#111827';
      g.beginPath();
      g.moveTo(cx - bwTop * 0.5, boardY - bh * 0.5); g.lineTo(cx + bwTop * 0.5, boardY - bh * 0.5);
      g.lineTo(cx + bwBot * 0.5, boardY + bh * 0.5); g.lineTo(cx - bwBot * 0.5, boardY + bh * 0.5);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(110,220,255,0.22)'; g.lineWidth = 1.4; g.stroke();

      // Focal target in mid-air
      const fx = mode === 2 ? cx + Math.cos(t * 4.5) * 62 : (focusEnergy > 0.15 ? lerp(cx, hx, 0.65) : cx);
      const fy = mode === 2 ? floatY + Math.sin(t * 4.5) * 42 : (focusEnergy > 0.15 ? lerp(floatY, hy, 0.65) : floatY);

      // Ultrasonic transducers & converged phase beams
      for (let r = 0; r < rows; r++) {
        const v = (r + 0.5) / rows;
        const rowW = lerp(bwTop, bwBot, v) * 0.86;
        const ry = lerp(boardY - bh * 0.42, boardY + bh * 0.42, v);
        for (let c = 0; c < cols; c++) {
          const u = (c + 0.5) / cols - 0.5;
          const ex = cx + u * rowW;
          const phase = Math.sin(Math.hypot(ex - fx, ry - fy) * 0.08 - t * 9) * 0.5 + 0.5;
          // Draw faint convergent acoustic rays from select emitters
          if (r === 2 && c % 2 === 0) {
            const rayG = g.createLinearGradient(ex, ry, fx, fy);
            rayG.addColorStop(0, `rgba(95,215,255,${0.06 + focusEnergy * 0.14})`);
            rayG.addColorStop(1, `rgba(170,250,255,${0.02 + focusEnergy * 0.22})`);
            g.strokeStyle = rayG; g.lineWidth = 1.2;
            g.beginPath(); g.moveTo(ex, ry); g.lineTo(fx, fy); g.stroke();
          }
          g.fillStyle = `rgba(120,230,255,${0.25 + phase * 0.65})`;
          g.beginPath(); g.ellipse(ex, ry, 5, 2.6, 0, 0, TAU); g.fill();
        }
      }
      txt(g, '40 kHz 聚焦超声阵列发射板', cx, boardY + bh * 0.5 + 22, 11, 'rgba(130,220,255,0.55)', 'center');

      // Floating mid-air invisible acoustic field visualization
      g.globalCompositeOperation = 'screen';
      glow(g, cx, floatY, 130, `rgba(85,220,255,${0.12 + focusEnergy * 0.25})`);
      g.globalCompositeOperation = 'source-over';
      if (mode === 0) {
        g.strokeStyle = `rgba(130,235,255,${0.2 + focusEnergy * 0.45})`; g.lineWidth = 1.5; g.setLineDash([4, 5]);
        g.beginPath(); g.arc(cx, floatY, 72, 0, TAU); g.stroke(); g.setLineDash([]);
      } else if (mode === 1) {
        for (let k = 0; k < 4; k++) {
          const rr2 = ((t * 45 + k * 38) % 150);
          g.strokeStyle = `rgba(130,235,255,${(1 - rr2 / 150) * 0.35})`; g.lineWidth = 1.5;
          g.beginPath(); g.arc(cx, floatY, rr2, 0, TAU); g.stroke();
        }
      } else {
        g.strokeStyle = 'rgba(130,235,255,0.28)'; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(cx, floatY, 64, 44, 0, 0, TAU); g.stroke();
        glow(g, fx, fy, 42, 'rgba(140,245,255,0.55)');
      }

      // Hovering translucent palm silhouette + localized radiation pressure dimple
      g.strokeStyle = `rgba(210,245,255,${0.32 + focusEnergy * 0.5})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(hx, hy, 42, 50, 0.2, 0, TAU); g.stroke();
      if (focusEnergy > 0.1) {
        glow(g, hx, hy, 46, `rgba(140,250,255,${focusEnergy * 0.65})`);
        g.strokeStyle = `rgba(255,255,255,${focusEnergy * 0.85})`; g.lineWidth = 1.8;
        g.beginPath(); g.arc(hx, hy, 12 + Math.sin(t * 28) * 3, 0, TAU); g.stroke();
      }
      txt(g, focusEnergy > 0.3 ? '掌心感到空中声压' : '悬空移入光场', hx, hy - 62, 12, focusEnergy > 0.3 ? '#9cf5ff' : 'rgba(255,255,255,0.45)', 'center', 600);
      vignette(g, w, h, 0.45);
    });
  });


  /* ================================================================== */
  /* 17. ti_micro — microinteraction (S348), immediate (S349), complete (S351) */
  /* ================================================================== */
  scene('ti_micro', (ctx) => {
    const preset = ctx.params.preset || 'micro';
    const A = ctx.audio, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'room');
    let mode = 0;

    if (preset === 'micro') {
      // S348: 3 oversized tactile microinteraction toys (Toggle, Heart, Bell)
      ab(ctx, ['精致微交互 ON', '无微交互 OFF'], (i) => { mode = i; }, 0, [
        '微小动作立刻获得弹性、形态变化与清脆音效回应',
        '生硬死板的状态切换 · 毫无反馈与情绪温度'
      ]);
      const toys = {
        swOn: false, swPos: 0, swVel: 0, swStretch: 0,
        liked: false, hScale: 1, hVel: 0, hSparks: [],
        bellAng: 0, bellVel: 0, bellRing: 0,
      };
      function hitToy(idx) {
        const onFX = mode === 0;
        if (idx === 0) {
          toys.swOn = !toys.swOn;
          if (!onFX) { toys.swPos = toys.swOn ? 1 : 0; toys.swVel = 0; toys.swStretch = 0; return; }
          toys.swStretch = 1;
          if (A.ok) {
            A.click({ freq: toys.swOn ? 3200 : 1800, q: 3, dur: 0.015, gain: 0.22 });
            A.tone(toys.swOn ? 420 : 580, { type: 'sine', glide: toys.swOn ? 690 : 340, glideTime: 0.09, dur: 0.11, gain: 0.14 });
          }
          ctx.haptic(10);
        } else if (idx === 1) {
          toys.liked = !toys.liked;
          if (!onFX) { toys.hScale = 1; toys.hVel = 0; return; }
          toys.hScale = toys.liked ? 0.68 : 0.86;
          toys.hVel = toys.liked ? 11.5 : 3.5;
          if (toys.liked) {
            for (let k = 0; k < 14; k++) {
              const a = (k / 14) * TAU + U.rand(-0.15, 0.15);
              toys.hSparks.push({ a, d: 18, v: U.rand(90, 175), life: 1, col: k % 2 ? '#ff7c9c' : '#ffd57a' });
            }
            if (A.ok) A.chord([69, 73, 76, 81], { midi: true, strum: 0.028, dur: 0.26, gain: 0.14 });
            ctx.haptic([10, 22, 8]);
          } else if (A.ok) {
            A.tone(320, { type: 'sine', glide: 220, dur: 0.08, gain: 0.1 });
          }
        } else {
          if (!onFX) { toys.bellAng = 0; toys.bellVel = 0; return; }
          toys.bellVel = 12.5; toys.bellRing = 1;
          if (A.ok) {
            A.tone(1046, { type: 'sine', dur: 0.42, gain: 0.15 });
            A.tone(2093, { type: 'sine', dur: 0.24, gain: 0.07 });
          }
          ctx.haptic(8);
        }
      }
      on(ctx, 'down', (p) => {
        const cx = ctx.w * 0.56, cy = ctx.h * 0.49, gap = Math.min(176, ctx.w * 0.22);
        if (Math.abs(p.x - (cx - gap)) < 78 && Math.abs(p.y - cy) < 78) hitToy(0);
        else if (Math.abs(p.x - cx) < 78 && Math.abs(p.y - cy) < 78) hitToy(1);
        else if (Math.abs(p.x - (cx + gap)) < 78 && Math.abs(p.y - cy) < 78) hitToy(2);
        else hitToy(Math.floor(Math.random() * 3));
      });
      let autoT = 0, autoIdx = 0;
      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.49;
        const gap = Math.min(176, w * 0.22);
        if (st.idle(2.8)) { autoT += dt; if (autoT > 1.8) { autoT = 0; hitToy(autoIdx++ % 3); } }

        // Spring physics
        if (mode === 0) {
          const swTgt = toys.swOn ? 1 : 0;
          toys.swVel += ((swTgt - toys.swPos) * 260 - toys.swVel * 19) * dt;
          toys.swPos += toys.swVel * dt;
          toys.swStretch = Math.max(0, toys.swStretch - dt * 5);

          toys.hVel += ((1 - toys.hScale) * 280 - toys.hVel * 12) * dt;
          toys.hScale += toys.hVel * dt;

          toys.bellVel += (-toys.bellAng * 190 - toys.bellVel * 4.5) * dt;
          toys.bellAng += toys.bellVel * dt;
          toys.bellRing = Math.max(0, toys.bellRing - dt * 2.2);
        }

        const bg = g.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.78);
        bg.addColorStop(0, '#171826'); bg.addColorStop(1, '#08090f');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        const drawCard = (x, label) => {
          g.fillStyle = 'rgba(26,30,46,0.72)'; rr(g, x - 72, cy - 82, 144, 164, 24); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.11)'; g.lineWidth = 1.4; g.stroke();
          txt(g, label, x, cy + 62, 12, 'rgba(255,255,255,0.58)', 'center', 500);
        };

        // 1. Day/Night Toggle
        const x1 = cx - gap; drawCard(x1, '日夜开关');
        const p = clamp(toys.swPos, 0, 1);
        g.fillStyle = `rgb(${Math.round(lerp(34, 255, p))},${Math.round(lerp(42, 168, p))},${Math.round(lerp(72, 112, p))})`;
        rr(g, x1 - 46, cy - 30, 92, 48, 24); g.fill();
        const thumbX = x1 - 22 + p * 44;
        const stretch = 1 + Math.abs(toys.swVel) * 0.045 + toys.swStretch * 0.14;
        g.fillStyle = '#fff';
        g.beginPath(); g.ellipse(thumbX, cy - 6, 18 * stretch, 18 / Math.sqrt(stretch), 0, 0, TAU); g.fill();
        if (p < 0.4) { // tiny crescent cutout
          g.fillStyle = `rgb(${Math.round(lerp(34, 255, p))},${Math.round(lerp(42, 168, p))},${Math.round(lerp(72, 112, p))})`;
          g.beginPath(); g.arc(thumbX + 7, cy - 11, 11 * (1 - p * 2), 0, TAU); g.fill();
        }

        // 2. Heart Like
        const x2 = cx; drawCard(x2, '心动点赞');
        for (let i = toys.hSparks.length - 1; i >= 0; i--) {
          const sp = toys.hSparks[i]; sp.d += sp.v * dt; sp.v *= 0.9; sp.life -= dt * 2.2;
          if (sp.life <= 0) { toys.hSparks.splice(i, 1); continue; }
          g.fillStyle = sp.col; g.globalAlpha = sp.life;
          g.beginPath(); g.arc(x2 + Math.cos(sp.a) * sp.d, cy - 8 + Math.sin(sp.a) * sp.d, 3.5 * sp.life, 0, TAU); g.fill();
          g.globalAlpha = 1;
        }
        g.save(); g.translate(x2, cy - 8); g.scale(toys.hScale, toys.hScale);
        g.fillStyle = toys.liked ? '#ff5c82' : 'rgba(255,255,255,0.16)';
        g.beginPath();
        g.moveTo(0, 22); g.bezierCurveTo(-34, 0, -28, -28, 0, -10); g.bezierCurveTo(28, -28, 34, 0, 0, 22);
        g.fill();
        if (toys.liked && mode === 0) glow(g, 0, 0, 44, 'rgba(255,92,130,0.45)');
        g.restore();

        // 3. Bell Ring
        const x3 = cx + gap; drawCard(x3, '提示铃铛');
        if (toys.bellRing > 0.02 && mode === 0) {
          g.strokeStyle = `rgba(255,215,130,${toys.bellRing * 0.65})`; g.lineWidth = 2;
          g.beginPath(); g.arc(x3, cy - 8, 28 + (1 - toys.bellRing) * 28, -0.7, 0.7); g.stroke();
          g.beginPath(); g.arc(x3, cy - 8, 28 + (1 - toys.bellRing) * 28, Math.PI - 0.7, Math.PI + 0.7); g.stroke();
        }
        g.save(); g.translate(x3, cy - 30); g.rotate(toys.bellAng);
        g.fillStyle = toys.bellRing > 0.1 ? '#ffd67a' : '#c8d0e4';
        g.beginPath();
        g.moveTo(-18, 34); g.quadraticCurveTo(-16, 4, 0, 0); g.quadraticCurveTo(16, 4, 18, 34);
        g.lineTo(24, 40); g.lineTo(-24, 40); g.closePath(); g.fill();
        g.beginPath(); g.arc(Math.sin(toys.bellAng * 1.6) * 5, 44, 6, 0, TAU); g.fill();
        g.restore();
        vignette(g, w, h, 0.45);
      });
      return;
    }

    if (preset === 'immediate') {
      // S349: Immediate (<16ms) vs Delayed (600ms) tactile feedback pads
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const pads = [0, 1, 2, 3].map((i) => ({ glow: 0, press: 0, count: 0, note: notes[i], label: ['C5', 'E5', 'G5', 'C6'][i] }));
      const pending = [];
      let ripples = [], lastMs = 0;
      ab(ctx, ['即时反馈 (0 ms)', '迟钝延迟 (600 ms)'], (i) => { mode = i; pending.length = 0; }, 0, [
        '指尖落下瞬间立刻亮起与发声 · 确信操作已生效',
        '按下毫无动静，苦等 600ms 才反应 · 让人想反复狂点'
      ]);

      function applyHit(idx) {
        const pd = pads[idx]; pd.glow = 1; pd.press = 1; pd.count++;
        const cx = ctx.w * 0.56, cy = ctx.h * 0.48;
        const px = cx + (idx - 1.5) * 110;
        ripples.push({ x: px, y: cy, r: 16, a: 1 });
        if (A.ok) {
          A.tone(pd.note, { type: 'triangle', dur: 0.24, gain: 0.2 });
          A.click({ freq: 3000, q: 3, dur: 0.012, gain: 0.2 });
        }
        ctx.haptic(10);
      }

      function pressPad(idx) {
        const delayMs = mode === 0 ? 0 : 600;
        lastMs = delayMs;
        if (delayMs === 0) applyHit(idx);
        else {
          const born = performance.now();
          pending.push({ idx, born, fireAt: born + delayMs });
          ctx.after(delayMs, () => {
            applyHit(idx);
            const pos = pending.findIndex((p) => p.born === born);
            if (pos >= 0) pending.splice(pos, 1);
          });
        }
      }

      on(ctx, 'down', (p) => {
        const cx = ctx.w * 0.56, cy = ctx.h * 0.48;
        for (let i = 0; i < 4; i++) {
          const px = cx + (i - 1.5) * 110;
          if (Math.abs(p.x - px) < 52 && Math.abs(p.y - cy) < 64) { pressPad(i); return; }
        }
        pressPad(Math.floor(Math.random() * 4));
      });

      let autoAcc = 0, autoK = 0;
      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.48;
        if (st.idle(2.8)) { autoAcc += dt; if (autoAcc > 1.2) { autoAcc = 0; pressPad(autoK++ % 4); } }
        g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);

        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i]; r.r += dt * 240; r.a -= dt * 2.4;
          if (r.a <= 0) { ripples.splice(i, 1); continue; }
          g.strokeStyle = `rgba(120,235,255,${r.a * 0.65})`; g.lineWidth = 2;
          g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke();
        }

        const now = performance.now();
        for (let i = 0; i < 4; i++) {
          const pd = pads[i];
          pd.glow = Math.max(0, pd.glow - dt * 2.5);
          pd.press = Math.max(0, pd.press - dt * 6);
          const px = cx + (i - 1.5) * 110, py = cy + pd.press * 7;
          const wait = pending.find((x) => x.idx === i);
          g.fillStyle = pd.glow > 0.05 ? `rgba(110,225,255,${0.18 + pd.glow * 0.42})` : 'rgba(24,28,42,0.8)';
          rr(g, px - 45, py - 55, 90, 110, 18); g.fill();
          g.strokeStyle = pd.glow > 0.05 ? '#88eeff' : wait ? '#ff8b78' : 'rgba(255,255,255,0.14)';
          g.lineWidth = pd.glow > 0.05 ? 2.4 : 1.4; g.stroke();
          txt(g, pd.label, px, py + 4, 20, '#fff', 'center', 700);
          txt(g, `×${pd.count}`, px, py + 32, 11, 'rgba(255,255,255,0.45)', 'center');
          if (wait) {
            const elapsed = Math.round(now - wait.born);
            txt(g, `等待 ${elapsed}ms…`, px, py - 66, 11, '#ff907c', 'center', 600);
          }
        }
        txt(g, mode === 0 ? '响应延迟：< 16 ms（指尖落下即生效）' : '响应延迟：600 ms（按下后令人疑惑是否点到）', cx, cy + 106, 13, mode === 0 ? '#9ef5be' : '#ff8c78', 'center', 600);
        vignette(g, w, h, 0.45);
      });
      return;
    }

    // S351: Completion feedback — balanced graceful checkmark vs silent vs obnoxious confetti
    let state = 'idle', prog = 0, checkP = 0, ringP = 0, confetti = [];
    function resetState() { state = 'idle'; prog = 0; checkP = 0; ringP = 0; confetti = []; }
    ab(ctx, ['克制优雅完成', '静默无提示', '过度浮夸庆祝'], (i) => { mode = i; resetState(); }, 0, [
      '利落收束打勾 + 温和双音确认 · 恰到好处的句号',
      '毫无动静地换了几个字 · 不确定到底完没完成',
      '每次小保存都全屏炸烟花 · 反而刺眼疲惫'
    ]);
    function triggerComplete() {
      if (state !== 'idle') { resetState(); return; }
      state = 'loading'; prog = 0;
    }
    on(ctx, 'down', () => triggerComplete());

    let idleAcc = 0;
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.49;
      if (st.idle(3.0)) {
        idleAcc += dt;
        if (state === 'idle' && idleAcc > 1.2) { idleAcc = 0; triggerComplete(); }
      }
      if (state === 'loading') {
        prog += dt * 2.2;
        if (prog >= 1) {
          prog = 1; state = 'done'; checkP = 0; ringP = 1;
          if (mode === 0) {
            if (A.ok) {
              A.tone(523.25, { type: 'sine', dur: 0.22, gain: 0.16 });
              A.tone(783.99, { when: 0.085, type: 'sine', dur: 0.36, gain: 0.18 });
            }
            ctx.haptic([10, 28, 14]);
          } else if (mode === 2) {
            for (let i = 0; i < 160; i++) {
              const a = Math.random() * TAU, sp = U.rand(180, 680);
              confetti.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140, s: U.rand(6, 14), rot: Math.random() * TAU, vr: U.rand(-9, 9), c: U.hsl(U.rand(0, 360), 95, 62) });
            }
            if (A.ok) A.chord([60, 64, 67, 72, 76, 79], { midi: true, strum: 0.03, dur: 0.7, type: 'sawtooth', filter: 'lowpass', freq: 2400, gain: 0.28 });
            ctx.shake(12, 420); ctx.flash('#fff', 200, 0.35);
          }
          ctx.after(2300, () => { if (state === 'done') resetState(); });
        }
      } else if (state === 'done') {
        checkP = Math.min(1, checkP + dt * 3.8);
        ringP = Math.max(0, ringP - dt * 1.8);
      }

      g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);

      // Over-the-top confetti (mode 2)
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 460 * dt; c.rot += c.vr * dt;
        g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.fillStyle = c.c; g.fillRect(-c.s * 0.5, -c.s * 0.3, c.s, c.s * 0.6); g.restore();
        if (c.y > h + 40) confetti.splice(i, 1);
      }

      // Morphing completion pill / circle
      const morph = state === 'done' && mode !== 1 ? U.easeOutBack(Math.min(1, checkP * 1.4)) : 0;
      const bw = lerp(220, 88, clamp(morph, 0, 1.05));
      const bh = lerp(64, 88, clamp(morph, 0, 1.05));
      const rad = bh * 0.5;

      if (ringP > 0.01 && mode === 0) {
        g.strokeStyle = `rgba(120,245,180,${ringP * 0.75})`; g.lineWidth = 2.5 * ringP;
        g.beginPath(); g.arc(cx, cy, 48 + (1 - ringP) * 58, 0, TAU); g.stroke();
      }

      g.fillStyle = state === 'done' ? (mode === 1 ? '#262b3b' : '#2fb67c') : '#262c3f';
      rr(g, cx - bw * 0.5, cy - bh * 0.5, bw, bh, rad); g.fill();
      g.strokeStyle = state === 'done' && mode !== 1 ? '#8ff5c4' : 'rgba(255,255,255,0.2)'; g.lineWidth = 1.8; g.stroke();

      if (state === 'idle') {
        txt(g, '点击提交任务', cx, cy + 5, 16, '#fff', 'center', 600);
      } else if (state === 'loading') {
        g.fillStyle = 'rgba(255,255,255,0.12)'; rr(g, cx - 76, cy - 4, 152, 8, 4); g.fill();
        g.fillStyle = '#8ef0c0'; rr(g, cx - 76, cy - 4, 152 * prog, 8, 4); g.fill();
      } else if (mode === 1) {
        txt(g, '已完成', cx, cy + 5, 15, 'rgba(255,255,255,0.55)', 'center', 400);
      } else {
        // Crisp animated checkmark
        const p1 = clamp(checkP * 2.2, 0, 1), p2 = clamp((checkP - 0.42) * 2.2, 0, 1);
        g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(cx - 17, cy + 1);
        g.lineTo(lerp(cx - 17, cx - 4, p1), lerp(cy + 1, cy + 14, p1));
        if (p2 > 0) g.lineTo(lerp(cx - 4, cx + 19, p2), lerp(cy + 14, cy - 13, p2));
        g.stroke();
        if (mode === 2) txt(g, '🎉 恭喜！保存成功！！🎊', cx, cy - 72, 22, '#ffe066', 'center', 800);
      }
      txt(g, state === 'done' ? (mode === 0 ? '干脆收束 · 令人安心的结束感' : mode === 1 ? '缺乏收尾确认 · 显得心虚' : '小操作用大礼炮 · 喧宾夺主') : '点击画面任意处体验完成瞬间', cx, cy + 88, 13, 'rgba(255,255,255,0.55)', 'center');
      vignette(g, w, h, 0.45);
    });
  });

  /* ================================================================== */
  /* 18. ti_progress — accurate progress vs blind wait vs fake 99% stall */
  /* ================================================================== */
  scene('ti_progress', (ctx) => {
    const A = ctx.audio;
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'room');
    let mode = 0, elapsed = 0, lastStage = -1, donePlayed = false;
    const TOTAL = 4.6;
    const STAGES = ['解析场景资源', '预计算光照贴图', '校准空间音频', '打包校验完成'];

    function restart() { elapsed = 0; lastStage = -1; donePlayed = false; }
    ab(ctx, ['清晰阶段进度', '死等无反馈', '假进度条 (99%卡死)'], (i) => { mode = i; restart(); }, 0, [
      '真实阶段 + 剩余时间 · 同等耗时却安心从容',
      '同等 4.6 秒全程静止 · 让人怀疑是不是卡死了',
      '0.6 秒冲到 99% 然后死卡 4 秒 · 反而更焦躁'
    ]);
    button(ctx, '重新开始 ↻', 'top:134px;right:24px', restart);
    on(ctx, 'down', restart);

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.48;
      elapsed += dt;
      if (elapsed > TOTAL + 2.0) restart();
      const realP = clamp(elapsed / TOTAL, 0, 1);

      let dispP = realP;
      if (mode === 2) {
        dispP = elapsed < 0.65 ? U.easeOut(elapsed / 0.65) * 0.99 : (realP >= 1 ? 1 : 0.99);
      }

      if (mode === 0 && realP < 1) {
        const stg = Math.min(3, Math.floor(realP * 4));
        if (stg !== lastStage) {
          lastStage = stg;
          if (A.ok) A.tone(440 + stg * 110, { type: 'sine', dur: 0.08, gain: 0.08 });
        }
      }
      if (realP >= 1 && !donePlayed) {
        donePlayed = true;
        if (A.ok && mode === 0) A.chord([60, 64, 67, 72], { midi: true, strum: 0.03, dur: 0.45, gain: 0.12 });
      }

      g.fillStyle = '#090c14'; g.fillRect(0, 0, w, h);
      const pw = Math.min(440, w * 0.65), ph = 200, px = cx - pw * 0.5, py = cy - ph * 0.5;
      g.fillStyle = 'rgba(20,24,36,0.82)'; rr(g, px, py, pw, ph, 20); g.fill();
      g.strokeStyle = realP >= 1 ? 'rgba(130,245,180,0.45)' : 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5; g.stroke();

      txt(g, `真实任务总耗时：${TOTAL.toFixed(1)} 秒（三种模式完全相同）`, cx, py - 18, 12, 'rgba(255,255,255,0.48)', 'center');

      if (mode === 1) {
        // Blind wait: static unchanging screen until suddenly done
        txt(g, realP >= 1 ? '处理完成' : '请稍候，正在处理…', cx, cy + 6, 18, realP >= 1 ? '#9ef5be' : 'rgba(255,255,255,0.55)', 'center', 500);
        if (realP < 1 && elapsed > 1.5) txt(g, '（无任何动态变化，极易误以为卡死）', cx, cy + 44, 12, 'rgba(255,140,120,0.65)', 'center');
      } else {
        const stgIdx = Math.min(3, Math.floor(realP * 4));
        const label = realP >= 1 ? '全部完成 ✓' : (mode === 0 ? `${stgIdx + 1}/4 · ${STAGES[stgIdx]}` : '即将完成… 99%');
        txt(g, label, px + 24, py + 42, 15, realP >= 1 ? '#9ef5be' : '#fff', 'left', 600);
        const eta = Math.max(0, TOTAL - elapsed);
        txt(g, mode === 0 ? (realP >= 1 ? '100%' : `${Math.round(dispP * 100)}% · 约剩 ${eta.toFixed(1)}s`) : `${Math.round(dispP * 100)}%`, px + pw - 24, py + 42, 14, mode === 2 && dispP === 0.99 ? '#ff947a' : '#8ef0d8', 'right', 600);

        // Bar
        const bx = px + 24, by = py + 66, bw = pw - 48;
        g.fillStyle = 'rgba(255,255,255,0.09)'; rr(g, bx, by, bw, 12, 6); g.fill();
        g.fillStyle = mode === 2 && dispP === 0.99 && realP < 1 ? '#ff8b70' : '#74e8c8';
        rr(g, bx, by, bw * dispP, 12, 6); g.fill();

        if (mode === 0) {
          // 4 clear milestone dots
          for (let i = 0; i < 4; i++) {
            const mx = bx + (i / 3) * bw, my = py + 124;
            const done = realP >= (i + 1) / 4 - 0.01;
            const cur = i === stgIdx && realP < 1;
            g.fillStyle = done ? '#74e8c8' : cur ? '#ffd880' : 'rgba(255,255,255,0.16)';
            g.beginPath(); g.arc(mx, my, cur ? 7 : 5, 0, TAU); g.fill();
            txt(g, STAGES[i].slice(0, 4), mx, my + 24, 11, done || cur ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.32)', i === 0 ? 'left' : i === 3 ? 'right' : 'center');
          }
        } else {
          txt(g, dispP === 0.99 && realP < 1 ? `已在 99% 卡住 ${(elapsed - 0.65).toFixed(1)} 秒… 不知还要等多久` : (realP >= 1 ? '终于完成了' : '飞速冲向 99%…'), cx, py + 132, 13, dispP === 0.99 && realP < 1 ? '#ff9c82' : 'rgba(255,255,255,0.6)', 'center');
        }
      }
      vignette(g, w, h, 0.45);
    });
  });

  /* ================================================================== */
  /* 19. ti_direct — direct manipulation (S352) & reversible undo (S353)  */
  /* ================================================================== */
  scene('ti_direct', (ctx) => {
    const preset = ctx.params.preset || 'direct';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'room');
    let mode = 0;

    if (preset === 'direct') {
      // S352: Direct physical object manipulation vs clumsy indirect stepper form
      const obj = { x: 0, y: 0, s: 1, rot: -0.06, lift: 0, shake: 0 };
      let initDone = false, dragKind = null, dragOff = { x: 0, y: 0, a: 0, d: 1, s0: 1, r0: 0 };
      const resetObj = () => { obj.x = ctx.w * 0.54; obj.y = ctx.h * 0.50; obj.s = 1; obj.rot = -0.06; };

      // Indirect DOM stepper panel (shown only in mode 1)
      baseCSS(ctx);
      ctx.css(`.ti_form{position:absolute;right:24px;top:50%;transform:translateY(-50%);display:none;flex-direction:column;gap:8px;padding:14px;border-radius:16px;background:rgba(16,18,28,.82);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(10px);z-index:5;font:12px ${FONT};color:#fff}.ti_form.show{display:flex}.ti_form .ti_fg{display:flex;gap:6px;align-items:center}.ti_form button{all:unset;cursor:pointer;padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.1);color:#fff;text-align:center;min-width:34px}.ti_form button:hover{background:rgba(255,255,255,.22)}`);
      const form = document.createElement('div'); form.className = 'ti_form ti_ui';
      form.innerHTML = `<div style="opacity:.65;margin-bottom:2px">间接坐标表单</div>
        <div class="ti_fg"><button data-k="xl">X -20</button><button data-k="xr">X +20</button></div>
        <div class="ti_fg"><button data-k="yu">Y -20</button><button data-k="yd">Y +20</button></div>
        <div class="ti_fg"><button data-k="sd">缩放 -</button><button data-k="su">缩放 +</button></div>
        <div class="ti_fg"><button data-k="rl">旋转 -</button><button data-k="rr">旋转 +</button></div>`;
      form.addEventListener('pointerdown', (e) => e.stopPropagation());
      form.addEventListener('click', (e) => {
        e.stopPropagation();
        const k = e.target.dataset && e.target.dataset.k; if (!k) return;
        if (k === 'xl') obj.x -= 20; if (k === 'xr') obj.x += 20;
        if (k === 'yu') obj.y -= 20; if (k === 'yd') obj.y += 20;
        if (k === 'sd') obj.s = Math.max(0.55, obj.s - 0.1); if (k === 'su') obj.s = Math.min(1.65, obj.s + 0.1);
        if (k === 'rl') obj.rot -= 0.15; if (k === 'rr') obj.rot += 0.15;
        if (A.ok) A.click({ freq: 2000, q: 2, dur: 0.015, gain: 0.1 });
      });
      ctx.el.appendChild(form);

      ab(ctx, ['直接操控 (手抓直拖)', '间接表单 (敲按钮挪动)'], (i) => {
        mode = i; dragKind = null; form.classList.toggle('show', i === 1);
      }, 0, [
        '像拿实物一样直接拖动、拖拽角点缩放旋转',
        '无法直接触摸对象 · 只能点击右侧表单一点点挪'
      ]);

      function localPt(p) {
        const dx = p.x - obj.x, dy = p.y - obj.y;
        const c = Math.cos(-obj.rot), s = Math.sin(-obj.rot);
        return { x: (dx * c - dy * s) / obj.s, y: (dx * s + dy * c) / obj.s };
      }

      on(ctx, 'down', (p) => {
        const lp = localPt(p);
        if (mode === 1) {
          if (Math.abs(lp.x) < 120 && Math.abs(lp.y) < 85) {
            obj.shake = 1;
            if (A.ok) A.tone(150, { type: 'sawtooth', dur: 0.08, gain: 0.08, filter: 'lowpass', freq: 400 });
            ctx.caption('间接模式禁止直拖 · 请用右侧表单按钮', 1400);
          }
          return;
        }
        // Check corner handle (top-right / bottom-right)
        if (Math.hypot(Math.abs(lp.x) - 104, Math.abs(lp.y) - 68) < 28) {
          dragKind = 'transform';
          dragOff = { a: Math.atan2(p.y - obj.y, p.x - obj.x), d: Math.max(20, Math.hypot(p.x - obj.x, p.y - obj.y)), s0: obj.s, r0: obj.rot };
          if (A.ok) A.click({ freq: 3400, q: 4, dur: 0.012, gain: 0.14 });
        } else if (Math.abs(lp.x) < 108 && Math.abs(lp.y) < 72) {
          dragKind = 'move'; dragOff = { x: p.x - obj.x, y: p.y - obj.y };
          if (A.ok) A.click({ freq: 2200, q: 2, dur: 0.016, gain: 0.16 });
          ctx.haptic(8);
        }
      });
      on(ctx, 'move', (p) => {
        if (!dragKind) return;
        if (dragKind === 'move') {
          obj.x = clamp(p.x - dragOff.x, 120, ctx.w - 120);
          obj.y = clamp(p.y - dragOff.y, 120, ctx.h - 100);
        } else {
          const d = Math.max(20, Math.hypot(p.x - obj.x, p.y - obj.y));
          const a = Math.atan2(p.y - obj.y, p.x - obj.x);
          obj.s = clamp(dragOff.s0 * (d / dragOff.d), 0.55, 1.75);
          obj.rot = dragOff.r0 + (a - dragOff.a);
        }
      });
      on(ctx, 'up', () => {
        if (dragKind && A.ok) A.click({ freq: 1400, q: 1.5, dur: 0.02, gain: 0.12 });
        dragKind = null;
      });
      ctx.on('wheel', (p, e) => { if (mode === 0) obj.s = clamp(obj.s - e.deltaY * 0.001, 0.55, 1.75); });

      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h;
        if (!initDone && w > 0) { resetObj(); initDone = true; }
        if (st.idle(3.0) && mode === 0 && !dragKind) {
          obj.x = w * 0.55 + Math.sin(t * 0.7) * 55;
          obj.y = h * 0.49 + Math.cos(t * 0.55) * 26;
          obj.rot = Math.sin(t * 0.5) * 0.14;
        }
        obj.lift += ((dragKind ? 1 : 0) - obj.lift) * Math.min(1, dt * 14);
        obj.shake = Math.max(0, obj.shake - dt * 5);

        g.fillStyle = '#090c14'; g.fillRect(0, 0, w, h);
        // Subtle architectural grid
        g.strokeStyle = 'rgba(255,255,255,0.04)'; g.lineWidth = 1;
        for (let x = 0; x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
        for (let y = 0; y < h; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

        // Alignment guide when near center
        if (Math.abs(obj.x - w * 0.55) < 10) {
          g.strokeStyle = 'rgba(130,240,210,0.35)'; g.setLineDash([4, 4]);
          g.beginPath(); g.moveTo(w * 0.55, 110); g.lineTo(w * 0.55, h - 80); g.stroke(); g.setLineDash([]);
        }

        // Draw physical design card
        const sx = obj.shake * Math.sin(t * 50) * 8;
        g.save(); g.translate(obj.x + sx, obj.y); g.rotate(obj.rot); g.scale(obj.s * (1 + obj.lift * 0.04), obj.s * (1 + obj.lift * 0.04));
        // Lifted cast shadow
        g.fillStyle = `rgba(0,0,0,${0.32 + obj.lift * 0.25})`;
        rr(g, -104 + obj.lift * 8, -68 + 10 + obj.lift * 16, 208, 136, 18); g.fill();
        // Card surface
        const cg = g.createLinearGradient(-104, -68, 104, 68);
        cg.addColorStop(0, '#3a4a78'); cg.addColorStop(0.55, '#263052'); cg.addColorStop(1, '#181e36');
        g.fillStyle = cg; rr(g, -104, -68, 208, 136, 18); g.fill();
        g.strokeStyle = dragKind ? '#8ef5d8' : 'rgba(255,255,255,0.22)'; g.lineWidth = 1.8; g.stroke();
        // Artwork circle & typography inside card
        g.fillStyle = 'rgba(255,175,130,0.85)'; g.beginPath(); g.arc(-44, -6, 28, 0, TAU); g.fill();
        g.fillStyle = 'rgba(120,235,230,0.75)'; g.beginPath(); g.arc(-20, 12, 20, 0, TAU); g.fill();
        txt(g, '实物卡片', 16, -4, 16, '#fff', 'left', 700);
        txt(g, mode === 0 ? '直接拖移 · 角点缩放' : '已锁定直拖', 16, 18, 11, 'rgba(255,255,255,0.62)');
        // Corner handles in direct mode
        if (mode === 0) {
          [[-104, -68], [104, -68], [-104, 68], [104, 68]].forEach(([hx, hy]) => {
            g.fillStyle = '#fff'; g.beginPath(); g.arc(hx, hy, 5.5, 0, TAU); g.fill();
            g.strokeStyle = '#60d8c8'; g.lineWidth = 1.5; g.stroke();
          });
        }
        g.restore();
        vignette(g, w, h, 0.45);
      });
      return;
    }

    // S353: Reversible Interaction (Undo / Redo fearless exploration vs Irreversible)
    const PAL = ['#ff8e72', '#70e0d4', '#ffd166', '#b599ff', '#7ac5ff'];
    const items = [], redoStack = [], rewinding = [];
    let warnFlash = 0;

    function undo() {
      if (mode === 1) {
        warnFlash = 1;
        if (A.ok) A.tone(145, { type: 'sawtooth', dur: 0.14, gain: 0.1, filter: 'lowpass', freq: 360 });
        ctx.caption('不可逆模式 · 无法撤销！', 1200);
        ctx.haptic([18, 25, 18]);
        return;
      }
      const it = items.pop(); if (!it) return;
      redoStack.push(it);
      rewinding.push({ ...it, a: 1 });
      if (A.ok) A.tone(540, { type: 'sine', glide: 330, glideTime: 0.12, dur: 0.16, gain: 0.14 });
      ctx.haptic(8);
    }
    function redo() {
      if (mode === 1) return;
      const it = redoStack.pop(); if (!it) return;
      items.push(it);
      if (A.ok) A.tone(360, { type: 'sine', glide: 580, glideTime: 0.11, dur: 0.14, gain: 0.14 });
      ctx.haptic(8);
    }
    function stamp(x, y) {
      items.push({ x, y, r: U.rand(24, 48), shape: U.randi(0, 2), col: U.pick(PAL), rot: U.rand(0, TAU), pop: 0.2 });
      redoStack.length = 0;
      if (items.length > 24) items.shift();
      if (A.ok) {
        if (mode === 0) A.tone(380 + items.length * 24, { type: 'triangle', dur: 0.12, gain: 0.12 });
        else { A.thump({ freq: 130, to: 60, dur: 0.1, gain: 0.22 }); warnFlash = 0.55; }
      }
      ctx.haptic(mode === 0 ? 8 : 16);
    }

    ab(ctx, ['随时可逆 (安心探索)', '不可撤销 (一笔定终身)'], (i) => { mode = i; }, 0, [
      '放心点击尝试 · 随时一键撤销/重做，从容探索',
      '每一下都永久锁死无法反悔 · 操作变得战战兢兢'
    ]);
    const undoBtn = button(ctx, '↶ 撤销 (Undo)', 'top:134px;right:148px', undo);
    const redoBtn = button(ctx, '↷ 重做', 'top:134px;right:24px', redo);

    on(ctx, 'down', (p) => stamp(p.x, p.y));
    ctx.on('key', (p, e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    });

    // Seed initial 3 shapes so canvas is rich immediately
    let seeded = false, autoT = 0;
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, cx = w * 0.56, cy = h * 0.50;
      if (!seeded && w > 0) {
        seeded = true;
        items.push({ x: cx - 90, y: cy - 25, r: 42, shape: 0, col: PAL[0], rot: 0, pop: 1 });
        items.push({ x: cx + 10, y: cy + 15, r: 38, shape: 1, col: PAL[1], rot: 0.4, pop: 1 });
        items.push({ x: cx + 95, y: cy - 30, r: 34, shape: 2, col: PAL[2], rot: 0.2, pop: 1 });
      }
      if (st.idle(3.0)) {
        autoT += dt;
        if (autoT > 1.7) {
          autoT = 0;
          if (items.length < 5) stamp(cx + U.rand(-150, 150), cy + U.rand(-95, 95));
          else if (mode === 0) undo();
        }
      }
      warnFlash = Math.max(0, warnFlash - dt * 2.5);
      undoBtn.style.opacity = mode === 1 ? '0.35' : (items.length ? '1' : '0.45');
      redoBtn.style.opacity = mode === 1 ? '0.25' : (redoStack.length ? '1' : '0.45');

      g.fillStyle = '#090b13'; g.fillRect(0, 0, w, h);
      if (warnFlash > 0.02) {
        g.strokeStyle = `rgba(255,90,75,${warnFlash * 0.7})`; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      }

      const drawShape = (it, scaleMul, alpha) => {
        g.save(); g.translate(it.x, it.y); g.rotate(it.rot); g.scale(scaleMul, scaleMul); g.globalAlpha = alpha;
        g.fillStyle = it.col;
        if (it.shape === 0) { g.beginPath(); g.arc(0, 0, it.r, 0, TAU); g.fill(); }
        else if (it.shape === 1) { rr(g, -it.r, -it.r, it.r * 2, it.r * 2, 12); g.fill(); }
        else { g.beginPath(); g.moveTo(0, -it.r * 1.15); g.lineTo(it.r, it.r * 0.9); g.lineTo(-it.r, it.r * 0.9); g.closePath(); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.6; g.stroke();
        g.restore(); g.globalAlpha = 1;
      };

      for (const it of items) {
        it.pop = Math.min(1, it.pop + dt * 6);
        drawShape(it, U.easeOutBack(it.pop), 0.9);
      }
      for (let i = rewinding.length - 1; i >= 0; i--) {
        const rw = rewinding[i]; rw.a -= dt * 3.8;
        if (rw.a <= 0) { rewinding.splice(i, 1); continue; }
        drawShape(rw, rw.a, rw.a * 0.7);
      }

      // History timeline ribbon top-right below buttons
      const hx = w - 260, hy = 186;
      g.fillStyle = 'rgba(12,14,22,0.62)'; rr(g, hx, hy, 236, 54, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
      txt(g, mode === 0 ? `操作历史 (${items.length} 步可回退)` : '已锁定不可回退', hx + 12, hy + 20, 11, mode === 0 ? '#9ef0d2' : '#ff8c78');
      for (let i = 0; i < Math.min(12, items.length); i++) {
        g.fillStyle = items[items.length - 1 - i].col;
        g.beginPath(); g.arc(hx + 18 + i * 17, hy + 38, 5, 0, TAU); g.fill();
      }
      vignette(g, w, h, 0.42);
    });
  });

  /* ================================================================== */
  /* 20. ti_latency — responsive follow (S354) & real input latency (S355) */
  /* ================================================================== */
  scene('ti_latency', (ctx) => {
    const preset = ctx.params.preset || 'latency';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'tech');
    let mode = 0;

    if (preset === 'responsive') {
      // S354: 1:1 finger-coupled card vs sluggish lag vs wobbly over-spring
      ab(ctx, ['1:1 紧跟手指', '滞后拖沓', '弹簧乱晃'], (i) => { mode = i; }, 0, [
        '对象像粘在指尖上，速度与方向瞬时同步',
        '缓慢拖在手指后面 · 感觉隔了一层厚玻璃',
        '过度回弹乱晃 · 失去直接碰触的掌控感'
      ]);
      const card = { x: ctx.w * 0.56, y: ctx.h * 0.48, vx: 0, vy: 0 };
      const trail = [];

      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h;
        const auto = st.idle(2.4);
        const tx = auto ? w * (0.56 + 0.22 * Math.sin(t * 2.1)) : ptr.x;
        const ty = auto ? h * (0.48 + 0.16 * Math.sin(t * 4.2)) : ptr.y;

        if (mode === 0) {
          card.x = tx; card.y = ty; card.vx = card.vy = 0;
        } else if (mode === 1) {
          const k = 1 - Math.exp(-dt * 4.5);
          card.x += (tx - card.x) * k; card.y += (ty - card.y) * k;
        } else {
          card.vx += ((tx - card.x) * 140 - card.vx * 3.4) * dt;
          card.vy += ((ty - card.y) * 140 - card.vy * 3.4) * dt;
          card.x += card.vx * dt; card.y += card.vy * dt;
        }
        trail.push({ x: card.x, y: card.y }); if (trail.length > 26) trail.shift();
        const lagPx = Math.round(Math.hypot(tx - card.x, ty - card.y));

        g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);
        // Subtle trail
        for (let i = 1; i < trail.length; i++) {
          g.strokeStyle = `rgba(120,230,255,${(i / trail.length) * 0.25})`; g.lineWidth = (i / trail.length) * 14;
          g.beginPath(); g.moveTo(trail[i - 1].x, trail[i - 1].y); g.lineTo(trail[i].x, trail[i].y); g.stroke();
        }
        // Tether gap between true finger & rendered object
        if (lagPx > 3) {
          g.strokeStyle = '#ff8570'; g.lineWidth = 2; g.setLineDash([4, 4]);
          g.beginPath(); g.moveTo(tx, ty); g.lineTo(card.x, card.y); g.stroke(); g.setLineDash([]);
        }
        // Floating sleek card
        g.fillStyle = 'rgba(26,34,54,0.88)'; rr(g, card.x - 74, card.y - 48, 148, 96, 18); g.fill();
        g.strokeStyle = mode === 0 ? '#7df2d4' : '#ff9880'; g.lineWidth = 2; g.stroke();
        txt(g, mode === 0 ? '紧贴指尖' : mode === 1 ? '拖在后面' : '晃动脱节', card.x, card.y + 4, 15, '#fff', 'center', 700);
        txt(g, `偏移 ${lagPx} px`, card.x, card.y + 26, 11, lagPx < 6 ? '#8ef5c8' : '#ff9c88', 'center');

        // True finger reticle
        g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.6;
        g.beginPath(); g.arc(tx, ty, 12, 0, TAU); g.stroke();
        vignette(g, w, h, 0.45);
      });
      return;
    }

    // S355: Real timestamped ring-buffer Input Latency Lab (0ms / 95ms / 210ms)
    const DELAYS = [0, 95, 210];
    const buf = [], trail = [], pulses = [];
    ab(ctx, ['低延迟 (0 ms)', '中延迟 (95 ms)', '高延迟 (210 ms)'], (i) => { mode = i; buf.length = 0; }, 0, [
      '零等待直连响应 · 移动与点击瞬间同步',
      '可察觉的 95ms 滞后 · 精准瞄准开始吃力',
      '严重 210ms 延迟 · 像隔着泥浆遥控光标'
    ]);

    on(ctx, 'down', (p) => {
      const d = DELAYS[mode];
      const fire = () => {
        pulses.push({ x: p.x, y: p.y, r: 8, a: 1 });
        if (A.ok) { A.click({ freq: 3400, q: 3, dur: 0.014, gain: 0.25 }); A.tone(880, { type: 'sine', dur: 0.08, gain: 0.14 }); }
        ctx.haptic(8);
      };
      if (d === 0) fire(); else ctx.after(d, fire);
    });

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, now = performance.now();
      const auto = st.idle(2.4);
      const rawX = auto ? w * (0.56 + 0.24 * Math.sin(t * 2.5)) : ptr.x;
      const rawY = auto ? h * (0.48 + 0.18 * Math.sin(t * 5.0)) : ptr.y;
      buf.push({ t: now, x: rawX, y: rawY });
      while (buf.length > 180) buf.shift();

      const delayMs = DELAYS[mode];
      let outX = rawX, outY = rawY;
      if (delayMs > 0) {
        const targetT = now - delayMs;
        let found = buf[0];
        for (let i = buf.length - 1; i >= 0; i--) {
          if (buf[i].t <= targetT) { found = buf[i]; break; }
        }
        outX = found.x; outY = found.y;
      }
      trail.push({ x: outX, y: outY }); if (trail.length > 34) trail.shift();
      const gapPx = Math.round(Math.hypot(rawX - outX, rawY - outY));

      g.fillStyle = '#080b12'; g.fillRect(0, 0, w, h);

      // Rendered trail
      for (let i = 1; i < trail.length; i++) {
        const k = i / trail.length;
        g.strokeStyle = mode === 0 ? `rgba(115,248,215,${k * 0.55})` : `rgba(255,145,115,${k * 0.45})`;
        g.lineWidth = k * 8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(trail[i - 1].x, trail[i - 1].y); g.lineTo(trail[i].x, trail[i].y); g.stroke();
      }

      // Click pulses
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p2 = pulses[i]; p2.r += dt * 260; p2.a -= dt * 2.6;
        if (p2.a <= 0) { pulses.splice(i, 1); continue; }
        g.strokeStyle = `rgba(120,250,220,${p2.a})`; g.lineWidth = 2.4;
        g.beginPath(); g.arc(p2.x, p2.y, p2.r, 0, TAU); g.stroke();
      }

      // Latency gap bridge
      if (gapPx > 4) {
        g.strokeStyle = '#ff6d5e'; g.lineWidth = 2.2; g.setLineDash([4, 4]);
        g.beginPath(); g.moveTo(rawX, rawY); g.lineTo(outX, outY); g.stroke(); g.setLineDash([]);
        txt(g, `${delayMs} ms · 落后 ${gapPx}px`, (rawX + outX) * 0.5, (rawY + outY) * 0.5 - 12, 12, '#ff8e7a', 'center', 700);
      }

      // True input wireframe crosshair
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(rawX, rawY, 16, 0, TAU); g.stroke();
      txt(g, '真实手指', rawX, rawY - 22, 10, 'rgba(255,255,255,0.45)', 'center');

      // Delayed rendered puck
      glow(g, outX, outY, 34, mode === 0 ? 'rgba(110,248,215,0.5)' : 'rgba(255,135,110,0.45)');
      g.fillStyle = mode === 0 ? '#85f8dc' : '#ff9880';
      g.beginPath(); g.arc(outX, outY, 11, 0, TAU); g.fill();
      txt(g, '屏幕反馈', outX, outY + 28, 10, mode === 0 ? '#85f8dc' : '#ff9880', 'center', 600);

      // Latency badge top-right
      const bx = w - 234, by = 128;
      g.fillStyle = 'rgba(12,14,22,0.68)'; rr(g, bx, by, 204, 68, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.stroke();
      txt(g, '输入到画面延迟', bx + 14, by + 22, 11, 'rgba(255,255,255,0.55)');
      txt(g, `${delayMs} ms`, bx + 14, by + 54, 26, mode === 0 ? '#85f8dc' : mode === 1 ? '#ffd078' : '#ff7a68', 'left', 700);
      txt(g, mode === 0 ? '极速跟手' : mode === 1 ? '轻微拖滞' : '明显脱节', bx + 190, by + 50, 12, 'rgba(255,255,255,0.65)', 'right');
      vignette(g, w, h, 0.45);
    });
  });

  /* ================================================================== */
  /* 21. ti_motion — motion continuity (S356) & inertial scrolling (S357) */
  /* ================================================================== */
  scene('ti_motion', (ctx) => {
    const preset = ctx.params.preset || 'continuity';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'room');
    const lim = limiter(35);
    let mode = 0;

    if (preset === 'continuity') {
      // S356: Shared-element hero card transition (320ms smooth vs 0ms hard cut vs 1400ms sluggish)
      ab(ctx, ['丝滑连续 (320ms)', '瞬间硬切 (0ms)', '过慢拖沓 (1400ms)'], (i) => { mode = i; }, 0, [
        '清楚看见卡片从网格飞出并展开 · 空间关系不丢失',
        '瞬间闪现硬切 · 眼睛丢失来龙去脉',
        '转场拖沓 1.4 秒 · 动作再连贯也让人着急'
      ]);
      const CARDS = [
        { title: '晨光微岚', sub: '温暖柔和的过渡路径', c1: '#ff9a76', c2: '#7a3048' },
        { title: '深海静流', sub: '共享元素连续变形', c1: '#56d6e6', c2: '#1b3a66' },
        { title: '琥珀晚风', sub: '视线自然追踪焦点', c1: '#f5c062', c2: '#6e3d1c' },
        { title: '极光星幕', sub: '节奏明快不拖泥带水', c1: '#a58cff', c2: '#2c1f5e' },
      ];
      let openIdx = -1, trans = 0, targetOpen = false, curIdx = 0;

      function gridRect(i, w, h) {
        const cx = w * 0.56, cy = h * 0.50;
        const cw = 180, ch = 122, gx = 20, gy = 20;
        const col = i % 2, row = Math.floor(i / 2);
        return { x: cx - cw - gx * 0.5 + col * (cw + gx), y: cy - ch - gy * 0.5 + row * (ch + gy), w: cw, h: ch, r: 16 };
      }
      function detailRect(w, h) {
        const dw = Math.min(440, w * 0.56), dh = 290;
        return { x: w * 0.56 - dw * 0.5, y: h * 0.50 - dh * 0.5, w: dw, h: dh, r: 24 };
      }

      function toggleCard(i) {
        if (targetOpen) {
          targetOpen = false;
          if (mode === 1) { trans = 0; openIdx = -1; }
          if (A.ok && mode !== 1) A.tone(520, { type: 'sine', glide: 290, glideTime: 0.16, dur: 0.18, gain: 0.1 });
        } else {
          curIdx = i; openIdx = i; targetOpen = true;
          if (mode === 1) trans = 1;
          if (A.ok && mode !== 1) A.tone(320, { type: 'sine', glide: 600, glideTime: 0.18, dur: 0.2, gain: 0.12 });
        }
        ctx.haptic(8);
      }

      on(ctx, 'down', (p) => {
        if (targetOpen) { toggleCard(curIdx); return; }
        for (let i = 0; i < 4; i++) {
          const r = gridRect(i, ctx.w, ctx.h);
          if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { toggleCard(i); return; }
        }
        toggleCard((curIdx + 1) % 4);
      });

      let autoAcc = 0, autoNext = 0;
      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h;
        if (st.idle(3.0)) {
          autoAcc += dt;
          if (autoAcc > (mode === 2 ? 2.6 : 1.9)) { autoAcc = 0; toggleCard(targetOpen ? curIdx : (autoNext++ % 4)); }
        }
        const dur = mode === 0 ? 0.32 : mode === 1 ? 0.001 : 1.4;
        if (targetOpen) trans = Math.min(1, trans + dt / dur);
        else { trans = Math.max(0, trans - dt / dur); if (trans === 0) openIdx = -1; }
        const e = mode === 1 ? (targetOpen ? 1 : 0) : U.easeInOut(trans);

        g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);

        // Background 2x2 grid cards
        for (let i = 0; i < 4; i++) {
          if (i === openIdx) continue;
          const r = gridRect(i, w, h), c = CARDS[i];
          g.globalAlpha = 1 - e * 0.72;
          const gr = g.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
          gr.addColorStop(0, c.c1); gr.addColorStop(1, c.c2);
          g.fillStyle = gr; rr(g, r.x, r.y, r.w, r.h, r.r); g.fill();
          txt(g, c.title, r.x + 16, r.y + r.h - 20, 15, '#fff', 'left', 700);
          g.globalAlpha = 1;
        }

        // Morphing shared-element hero card
        if (openIdx >= 0) {
          const a = gridRect(openIdx, w, h), b = detailRect(w, h), c = CARDS[openIdx];
          // Motion continuity guide path while mid-flight
          if (e > 0.02 && e < 0.98 && mode !== 1) {
            g.strokeStyle = 'rgba(255,255,255,0.22)'; g.setLineDash([4, 5]); g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(a.x + a.w * 0.5, a.y + a.h * 0.5); g.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.5); g.stroke(); g.setLineDash([]);
          }
          const rx = lerp(a.x, b.x, e), ry = lerp(a.y, b.y, e), rw = lerp(a.w, b.w, e), rh = lerp(a.h, b.h, e), rad = lerp(a.r, b.r, e);
          const gr = g.createLinearGradient(rx, ry, rx + rw, ry + rh);
          gr.addColorStop(0, c.c1); gr.addColorStop(1, c.c2);
          g.fillStyle = gr; rr(g, rx, ry, rw, rh, rad); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.6; g.stroke();
          txt(g, c.title, rx + lerp(16, 28, e), ry + lerp(rh - 20, 52, e), Math.round(lerp(15, 26, e)), '#fff', 'left', 700);
          if (e > 0.45) {
            g.globalAlpha = (e - 0.45) / 0.55;
            txt(g, c.sub, rx + 28, ry + 84, 14, 'rgba(255,255,255,0.85)');
            g.fillStyle = 'rgba(255,255,255,0.16)';
            rr(g, rx + 28, ry + 114, rw - 56, 12, 6); g.fill();
            rr(g, rx + 28, ry + 138, (rw - 56) * 0.72, 12, 6); g.fill();
            txt(g, '点击任意处收回到原位', rx + rw - 24, ry + rh - 22, 12, 'rgba(255,255,255,0.75)', 'right');
            g.globalAlpha = 1;
          }
        }
        vignette(g, w, h, 0.42);
      });
      return;
    }

    // S357: Inertial Scrolling Feed (Natural silk inertia vs dead stop vs slippery ice)
    const COUNT = 20, ITEM_H = 74, GAP = 12, STEP = ITEM_H + GAP;
    const TITLES = ['丝滑惯性', '边缘回弹', '速度衰减', '自然减速', '跟手起滑', '阻尼平衡', '微触刻度', '流畅浏览', '轻拂翻页', '顺势而行', '视觉连贯', '动量守恒', '舒适节奏', '精准停稳', '手眼协同', '舒缓收束', '轻盈推进', '零顿挫感', '丝绒滑移', '优雅到底'];
    let scrollY = 0, vel = 0, dragging = false, lastY = 0, lastIdx = 0;
    ab(ctx, ['自然惯性滑行', '松手即死停', '打滑停不住'], (i) => { mode = i; vel = 0; }, 0, [
      '轻拂后顺滑减速 + 边缘轻弹 · 自然省力',
      '手指一离屏立刻刹死 · 生涩费劲',
      '阻尼过低像在冰上打滑 · 根本停不到想看的位置'
    ]);

    on(ctx, 'down', (p) => { dragging = true; lastY = p.y; vel = 0; });
    on(ctx, 'move', (p) => {
      if (!dragging) return;
      const dy = p.y - lastY; lastY = p.y;
      scrollY -= dy;
      vel = lerp(vel, -dy * 60, 0.55);
    });
    on(ctx, 'up', () => {
      dragging = false;
      if (mode === 1) vel = 0; // dead stop immediately
    });
    ctx.on('wheel', (p, e) => {
      if (mode === 1) { scrollY += e.deltaY * 0.7; vel = 0; }
      else vel += e.deltaY * (mode === 2 ? 12 : 7.5);
    });

    let autoT = 0;
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const viewH = Math.min(440, h - 180), viewW = Math.min(370, w * 0.52);
      const vx0 = w * 0.56 - viewW * 0.5, vy0 = h * 0.52 - viewH * 0.5;
      const maxScroll = Math.max(0, COUNT * STEP - viewH + 24);

      if (st.idle(3.0) && !dragging) {
        autoT += dt;
        if (autoT > 2.2) {
          autoT = 0;
          const dir = scrollY > maxScroll * 0.65 ? -1 : 1;
          if (mode === 1) scrollY = clamp(scrollY + dir * 130, 0, maxScroll);
          else vel = dir * (mode === 2 ? 2400 : 1450);
        }
      }

      if (!dragging) {
        if (mode === 1) {
          vel = 0; scrollY = clamp(scrollY, 0, maxScroll);
        } else {
          scrollY += vel * dt;
          const friction = mode === 0 ? 0.045 : 0.42; // exp decay per second
          vel *= Math.pow(friction, dt);
          if (Math.abs(vel) < 4) vel = 0;
          // Rubber-band edge overscroll
          if (scrollY < 0) { scrollY += (0 - scrollY) * Math.min(1, dt * 12); vel *= 0.72; }
          if (scrollY > maxScroll) { scrollY += (maxScroll - scrollY) * Math.min(1, dt * 12); vel *= 0.72; }
        }
      }

      const idx = clamp(Math.floor(scrollY / STEP), 0, COUNT - 1);
      if (idx !== lastIdx && Math.abs(vel) > 30) {
        lastIdx = idx;
        if (A.ok && lim()) A.click({ freq: clamp(1800 + Math.abs(vel) * 0.9, 1400, 5600), q: 4, dur: 0.008, gain: 0.065 });
      }

      g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);

      // Sleek phone/feed frame
      g.fillStyle = 'rgba(16,19,30,0.88)'; rr(g, vx0 - 12, vy0 - 12, viewW + 24, viewH + 24, 24); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5; g.stroke();

      g.save(); rr(g, vx0, vy0, viewW, viewH, 16); g.clip();
      for (let i = 0; i < COUNT; i++) {
        const iy = vy0 + 12 + i * STEP - scrollY;
        if (iy + ITEM_H < vy0 - 20 || iy > vy0 + viewH + 20) continue;
        const hue = (i * 22 + 195) % 360;
        g.fillStyle = 'rgba(255,255,255,0.055)'; rr(g, vx0 + 8, iy, viewW - 16, ITEM_H, 14); g.fill();
        g.fillStyle = U.hsl(hue, 72, 62, 0.85); rr(g, vx0 + 18, iy + 14, 46, 46, 12); g.fill();
        txt(g, String(i + 1).padStart(2, '0'), vx0 + 41, iy + 43, 16, '#121218', 'center', 700);
        txt(g, TITLES[i % TITLES.length], vx0 + 78, iy + 34, 15, '#fff', 'left', 600);
        txt(g, '上下滑动或拨动滚轮体验滑行', vx0 + 78, iy + 54, 11, 'rgba(255,255,255,0.45)');
      }
      g.restore();

      // Scrollbar & live velocity gauge on right
      const sbH = Math.max(36, (viewH / (COUNT * STEP)) * viewH);
      const sbY = vy0 + clamp(scrollY / Math.max(1, maxScroll), 0, 1) * (viewH - sbH);
      g.fillStyle = 'rgba(255,255,255,0.28)'; rr(g, vx0 + viewW + 3, sbY, 4, sbH, 2); g.fill();

      const gx = vx0 + viewW + 26, gy = vy0 + 20;
      if (gx + 110 < w) {
        txt(g, '滑行速度', gx, gy, 11, 'rgba(255,255,255,0.55)');
        txt(g, `${Math.round(Math.abs(vel))} px/s`, gx, gy + 24, 15, mode === 0 ? '#8ef5d4' : mode === 1 ? '#ff9480' : '#ffd278', 'left', 700);
        const vBar = clamp(Math.abs(vel) / 2200, 0, 1);
        g.fillStyle = 'rgba(255,255,255,0.08)'; rr(g, gx, gy + 36, 92, 7, 3); g.fill();
        g.fillStyle = mode === 0 ? '#8ef5d4' : '#ffd278'; rr(g, gx, gy + 36, 92 * vBar, 7, 3); g.fill();
      }
      vignette(g, w, h, 0.42);
    });
  });


  /* ================================================================== */
  /* 22. ti_gamefeel — playable character action feel (S358)              */
  /* ================================================================== */
  scene('ti_gamefeel', (ctx) => {
    const A = ctx.audio, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'game');
    let mode = 0; // 0 juicy top-tier game feel ON, 1 rigid barebones OFF
    ab(ctx, ['顶级游戏手感 ON', '生硬白模 OFF'], (i) => { mode = i; }, 0, [
      '挤压拉伸 + 冲刺残影 + 落地尘埃 + 土狼跳 + 动感音效',
      '机械匀速方块 · 无形变、无惯性、无音效、毫无乐趣'
    ]);

    const P = { x: 0, y: 0, vx: 0, vy: 0, sx: 1, sy: 1, grounded: true, coyote: 0, jumps: 0, lean: 0, dashT: 0 };
    let init = false, score = 0;
    const keys = { l: false, r: false };
    const dusts = [], ghosts = [], orbs = [], sparks = [];

    function spawnOrbs(w, h) {
      orbs.length = 0;
      const fl = h * 0.72;
      for (let i = 0; i < 4; i++) {
        orbs.push({ x: w * (0.42 + i * 0.13), y: fl - 85 - (i % 2) * 75, r: 12, ph: i * 1.4, alive: true, resp: 0 });
      }
    }
    function addDust(x, y, n, dir) {
      if (mode !== 0) return;
      for (let i = 0; i < n; i++) {
        dusts.push({ x: x + U.rand(-12, 12), y: y - 2, vx: U.rand(-95, 95) + (dir || 0) * 60, vy: U.rand(-85, -15), r: U.rand(3, 7), life: 0.45, max: 0.45 });
      }
    }
    function doJump(power) {
      if (P.grounded || P.coyote > 0 || P.jumps < 2) {
        P.vy = -(power || 590);
        P.grounded = false; P.coyote = 0; P.jumps++;
        if (mode === 0) {
          P.sx = 0.72; P.sy = 1.38;
          addDust(P.x, P.y + 20, 9);
          if (A.ok) A.tone(P.jumps > 1 ? 390 : 270, { type: 'triangle', glide: P.jumps > 1 ? 740 : 540, glideTime: 0.12, dur: 0.15, gain: 0.16 });
          ctx.haptic(8);
        }
      }
    }
    function doDashTo(tx, ty) {
      const dx = tx - P.x, dy = ty - P.y;
      if (dy < -45) doJump(610);
      P.vx = clamp(dx * 2.8, -520, 520);
      if (mode === 0) {
        P.dashT = 0.22; P.sx = 1.35; P.sy = 0.74;
        if (A.ok) { A.click({ freq: 1800, q: 1.5, dur: 0.04, gain: 0.12, noise: 'pink' }); A.tone(420, { type: 'sine', glide: 240, dur: 0.1, gain: 0.1 }); }
        ctx.haptic(10);
      }
    }

    on(ctx, 'down', (p) => doDashTo(p.x, p.y));
    ctx.on('key', (p, e) => {
      if (e.code === 'Space' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') doJump(610);
      if (e.key === 'a' || e.key === 'A') { keys.l = true; ctx.after(180, () => { keys.l = false; }); }
      if (e.key === 'd' || e.key === 'D') { keys.r = true; ctx.after(180, () => { keys.r = false; }); }
    });

    let autoT = 0;
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, fl = h * 0.72;
      const minX = Math.max(w * 0.34, 100), maxX = w - 70;
      if (!init && w > 0) { init = true; P.x = w * 0.58; P.y = fl - 22; spawnOrbs(w, h); }

      if (st.idle(2.8)) {
        autoT += dt;
        if (autoT > 1.25) {
          autoT = 0;
          const targetOrb = orbs.find((o) => o.alive) || { x: w * 0.6, y: fl - 120 };
          doDashTo(targetOrb.x, targetOrb.y);
        }
      }

      if (keys.l) P.vx = -360; else if (keys.r) P.vx = 360;
      const prevG = P.grounded;
      P.vy += 1550 * dt;
      P.x += P.vx * dt; P.y += P.vy * dt;
      P.vx *= Math.pow(mode === 0 ? 0.025 : 0.001, dt);

      if (P.x < minX) { P.x = minX; P.vx = Math.abs(P.vx) * 0.4; }
      if (P.x > maxX) { P.x = maxX; P.vx = -Math.abs(P.vx) * 0.4; }
      if (P.y >= fl - 22) {
        if (!prevG && P.vy > 180 && mode === 0) {
          P.sx = 1.38; P.sy = 0.68;
          addDust(P.x, fl, 12);
          if (A.ok) A.thump({ freq: 130, to: 52, dur: 0.08, gain: 0.24, click: false });
          ctx.shake(2.5, 90); ctx.haptic(8);
        }
        P.y = fl - 22; P.vy = 0; P.grounded = true; P.coyote = 0.12; P.jumps = 0;
      } else {
        P.grounded = false; P.coyote = Math.max(0, P.coyote - dt);
      }

      if (mode === 0) {
        P.sx += (1 - P.sx) * Math.min(1, dt * 13);
        P.sy += (1 - P.sy) * Math.min(1, dt * 13);
        P.lean += (clamp(P.vx / 480, -0.26, 0.26) - P.lean) * Math.min(1, dt * 14);
        P.dashT = Math.max(0, P.dashT - dt);
        if (P.dashT > 0 || Math.hypot(P.vx, P.vy) > 260) {
          ghosts.push({ x: P.x, y: P.y, sx: P.sx, sy: P.sy, lean: P.lean, a: 0.45 });
        }
      } else {
        P.sx = P.sy = 1; P.lean = 0; ghosts.length = 0;
      }

      // Collect orbs
      for (const o of orbs) {
        if (!o.alive) { o.resp -= dt; if (o.resp <= 0) o.alive = true; continue; }
        const oy = o.y + Math.sin(t * 3 + o.ph) * 8;
        if (Math.hypot(P.x - o.x, P.y - oy) < 38) {
          o.alive = false; o.resp = 2.6; score++;
          if (mode === 0) {
            for (let k = 0; k < 14; k++) {
              const a = Math.random() * TAU, sp = U.rand(90, 240);
              sparks.push({ x: o.x, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, max: 0.5, c: '#ffe078' });
            }
            if (A.ok) {
              const note = [64, 67, 69, 72, 76][score % 5];
              A.tone(A.mtof(note), { type: 'triangle', dur: 0.22, gain: 0.16 });
              A.tone(A.mtof(note + 12), { when: 0.04, type: 'sine', dur: 0.18, gain: 0.08 });
            }
            ctx.haptic(10);
          }
        }
      }

      // Render
      g.fillStyle = '#090b13'; g.fillRect(0, 0, w, h);
      // Platform floor
      g.fillStyle = 'rgba(255,255,255,0.06)'; rr(g, minX - 24, fl, maxX - minX + 48, 14, 7); g.fill();
      g.fillStyle = mode === 0 ? 'rgba(255,159,122,0.45)' : 'rgba(255,255,255,0.18)';
      rr(g, minX - 24, fl, maxX - minX + 48, 3, 2); g.fill();

      // Collectible energy orbs
      for (const o of orbs) {
        if (!o.alive) continue;
        const oy = o.y + Math.sin(t * 3 + o.ph) * 8;
        if (mode === 0) glow(g, o.x, oy, 30, 'rgba(255,220,110,0.4)');
        g.fillStyle = mode === 0 ? '#ffe078' : '#7a8296';
        g.beginPath(); g.arc(o.x, oy, o.r, 0, TAU); g.fill();
      }

      // Afterimage dash ghosts
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const gh = ghosts[i]; gh.a -= dt * 2.4;
        if (gh.a <= 0) { ghosts.splice(i, 1); continue; }
        g.save(); g.translate(gh.x, gh.y); g.rotate(gh.lean); g.scale(gh.sx, gh.sy);
        g.fillStyle = `rgba(255,140,115,${gh.a * 0.45})`; rr(g, -22, -22, 44, 44, 11); g.fill();
        g.restore();
      }

      // Dust & sparks
      for (let i = dusts.length - 1; i >= 0; i--) {
        const d = dusts[i]; d.life -= dt; if (d.life <= 0) { dusts.splice(i, 1); continue; }
        d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 0.92;
        g.fillStyle = `rgba(220,230,245,${(d.life / d.max) * 0.5})`;
        g.beginPath(); g.arc(d.x, d.y, d.r * (d.life / d.max), 0, TAU); g.fill();
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life -= dt; if (s.life <= 0) { sparks.splice(i, 1); continue; }
        s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.94; s.vy *= 0.94;
        g.fillStyle = s.c; g.globalAlpha = s.life / s.max;
        g.fillRect(s.x - 2, s.y - 2, 4, 4); g.globalAlpha = 1;
      }

      // Playable character cube
      g.save(); g.translate(P.x, P.y + 22); g.rotate(P.lean); g.scale(P.sx, P.sy);
      if (mode === 0) glow(g, 0, -22, 54, 'rgba(255,135,105,0.38)');
      g.fillStyle = mode === 0 ? '#ff8568' : '#7a8090';
      rr(g, -22, -44, 44, 44, mode === 0 ? 11 : 2); g.fill();
      // Expressive eyes looking in velocity direction
      const ex = clamp(P.vx * 0.015, -5, 5), ey = clamp(P.vy * 0.008, -4, 4);
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(-7 + ex, -26 + ey, 4, 0, TAU); g.arc(7 + ex, -26 + ey, 4, 0, TAU); g.fill();
      g.restore();

      txt(g, `收集能量：${score}`, w - 34, 148, 14, mode === 0 ? '#ffe078' : 'rgba(255,255,255,0.5)', 'right', 700);
      vignette(g, w, h, 0.42);
    });
  });

  /* ================================================================== */
  /* 23. ti_impact — Juice (S359) / Impact (S360) / Hitstop (S363) / Shake (S364) */
  /* ================================================================== */
  scene('ti_impact', (ctx) => {
    const preset = ctx.params.preset || 'juice';
    const A = ctx.audio, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'game');

    const CFG = {
      juice: {
        labels: ['恰到好处 Juice', '零反馈干打', '过度花哨 (糊眼)'],
        subs: ['形变 + 粒子 + 顿帧 + 连击和声协调配合', '沉默的纯色方块 · 毫无满足感', '满屏闪光与乱烟 · 反而遮挡目标妨碍控制'],
      },
      impact: {
        labels: ['完整打击感 (声+形+顿+震)', '只靠震屏 (发虚)', '无打击反馈'],
        subs: ['力量通过蓄力、形变、顿帧、重音与击退共同传达', '只有画面瞎抖、缺少形变与顿帧 · 轻飘飘发虚', '穿过靶心毫无回馈 · 像打在空气里'],
      },
      hitstop: {
        labels: ['精准顿帧 (75 ms)', '无顿帧 (0 ms 飘)', '过长像卡顿 (340 ms)'],
        subs: ['命中瞬间 75ms 时间冻结 + 受击微颤 · 极具重量感', '一刀直接滑过毫无停顿 · 像切空气般发飘', '卡死 340ms · 像掉帧卡顿而非蓄力重量'],
      },
      shake: {
        labels: ['克制冲击震屏', '无震屏', '过度狂震 (眩晕)'],
        subs: ['220ms 定向指数衰减震动 · 强化冲击且文字仍清晰', '重锤落地镜头纹丝不动 · 显得轻飘缺乏重量', '狂抖 1.2 秒且大幅偏移 · 文字糊成一片令人不适'],
      },
    }[preset];

    let mode = 0;
    let combo = 0, hitstopT = 0, hitstopMax = 0.075, flashT = 0, slashT = 0, slashAngle = -0.5;
    let recoilX = 0, recoilV = 0, sqX = 1, sqY = 1;
    let camX = 0, camY = 0, camRot = 0, shakeT = 0, shakeDur = 0.22, shakeAmp = 0;
    let hammerY = 0, hammerState = 'up';
    const parts = [], rings = [], pops = [];

    ab(ctx, CFG.labels, (i) => { mode = i; combo = 0; parts.length = 0; rings.length = 0; }, 0, CFG.subs);

    function triggerStrike() {
      const cx = ctx.w * 0.57, cy = ctx.h * 0.49;
      slashT = 1; slashAngle = U.rand(-0.7, 0.7);
      hammerState = 'slam'; hammerY = 0;
      combo++;

      if (preset === 'juice') {
        if (mode === 1) return; // dead dry
        const over = mode === 2;
        hitstopMax = over ? 0.09 : 0.055; hitstopT = hitstopMax;
        flashT = 1; recoilV = over ? 420 : 280; sqX = 0.68; sqY = 1.42;
        shakeAmp = over ? 26 : 7; shakeDur = over ? 0.75 : 0.22; shakeT = shakeDur;
        rings.push({ x: cx, y: cy, r: 24, a: 1, col: over ? '#ff55ee' : '#ffd880' });
        const count = over ? 240 : 24;
        for (let i = 0; i < count; i++) {
          const a = Math.random() * TAU, sp = U.rand(90, over ? 520 : 340);
          parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: over ? U.rand(12, 34) : U.rand(3, 7), life: over ? 1.1 : 0.48, max: over ? 1.1 : 0.48, c: over ? U.hsl(U.rand(0, 360), 95, 62) : (i % 2 ? '#ffe082' : '#ff8c70'), over });
        }
        pops.push({ x: cx + U.rand(-30, 30), y: cy - 55, text: over ? `BOOM ×${combo}!!!` : `+100 ×${combo}`, life: 0.9, max: 0.9 });
        if (A.ok) {
          A.thump({ freq: 155, to: 42, dur: 0.16, gain: over ? 0.65 : 0.42 });
          const note = [60, 62, 64, 67, 69, 72, 74, 76][combo % 8];
          A.tone(A.mtof(note), { type: over ? 'sawtooth' : 'triangle', dur: 0.22, gain: over ? 0.22 : 0.16 });
        }
        if (over) ctx.flash('#ff70ff', 220, 0.45);
        ctx.haptic(over ? [25, 20, 25] : 14);
      } else if (preset === 'impact') {
        if (mode === 2) return; // none
        if (mode === 1) {
          // Shake-only: feels hollow!
          shakeAmp = 14; shakeDur = 0.28; shakeT = shakeDur;
          if (A.ok) A.click({ freq: 900, q: 1, dur: 0.02, gain: 0.06 });
          return;
        }
        // Full combined impact feel
        hitstopMax = 0.072; hitstopT = hitstopMax;
        flashT = 1; recoilV = 420; sqX = 0.62; sqY = 1.48;
        shakeAmp = 9; shakeDur = 0.22; shakeT = shakeDur;
        rings.push({ x: cx, y: cy, r: 22, a: 1, col: '#ffad70' });
        for (let i = 0; i < 26; i++) {
          const a = U.rand(-0.85, 0.85), sp = U.rand(180, 520);
          parts.push({ x: cx - 10, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: U.rand(3, 8), life: 0.45, max: 0.45, c: i % 3 ? '#ffd880' : '#ff7b60' });
        }
        if (A.ok) {
          A.thump({ freq: 165, to: 38, dur: 0.22, gain: 0.55 });
          A.click({ freq: 2600, q: 1.8, dur: 0.032, gain: 0.34, noise: 'white' });
        }
        ctx.haptic(20);
      } else if (preset === 'hitstop') {
        hitstopMax = mode === 0 ? 0.075 : mode === 1 ? 0 : 0.34;
        hitstopT = hitstopMax;
        flashT = 1; recoilV = mode === 1 ? 180 : 340; sqX = 0.72; sqY = 1.35;
        shakeAmp = mode === 1 ? 2 : 6; shakeDur = 0.16; shakeT = shakeDur;
        rings.push({ x: cx, y: cy, r: 26, a: 1, col: mode === 0 ? '#fff2b0' : '#8fd4ff' });
        for (let i = 0; i < 20; i++) {
          const a = slashAngle + U.rand(-0.5, 0.5), sp = U.rand(160, 460);
          parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: U.rand(3, 6), life: 0.42, max: 0.42, c: '#ffe896' });
        }
        if (A.ok) {
          A.click({ freq: 3800, q: 2.2, dur: 0.024, gain: 0.32 });
          A.thump({ freq: 145, to: 42, dur: 0.18, gain: mode === 1 ? 0.16 : 0.45 });
        }
        ctx.haptic(mode === 1 ? 5 : 16);
      } else {
        // S364: Camera shake (balanced directional vs none vs nausea excessive)
        flashT = 1; sqX = 1.38; sqY = 0.65;
        rings.push({ x: cx, y: cy + 56, r: 28, a: 1, col: '#ffad70' });
        for (let i = 0; i < 22; i++) {
          parts.push({ x: cx + U.rand(-40, 40), y: cy + 56, vx: U.rand(-260, 260), vy: U.rand(-280, -60), s: U.rand(3, 7), life: 0.55, max: 0.55, c: '#ffbe82' });
        }
        if (mode === 0) { shakeAmp = 10; shakeDur = 0.24; shakeT = shakeDur; }
        else if (mode === 1) { shakeAmp = 0; shakeT = 0; }
        else { shakeAmp = 34; shakeDur = 1.25; shakeT = shakeDur; }
        if (A.ok) {
          A.thump({ freq: 120, to: 32, dur: 0.3, gain: 0.55 });
          A.click({ freq: 1200, q: 1, dur: 0.04, gain: 0.25, noise: 'brown' });
        }
        ctx.haptic(mode === 1 ? 0 : mode === 0 ? 18 : [30, 30, 30, 30, 30]);
      }
    }

    on(ctx, 'down', triggerStrike);
    ctx.on('key', (p, e) => { if (e.code === 'Space') triggerStrike(); });

    let autoT = 1.2;
    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h, cx = w * 0.57, cy = h * 0.49;
      if (st.idle(2.6)) { autoT += dt; if (autoT > 1.85) { autoT = 0; triggerStrike(); } }

      // Hitstop freezes simulation dt for impact weight!
      const frozen = hitstopT > 0;
      if (frozen) hitstopT = Math.max(0, hitstopT - dt);
      const simDt = frozen ? 0 : dt;

      if (shakeT > 0) {
        shakeT = Math.max(0, shakeT - dt);
        const k = shakeT / Math.max(0.01, shakeDur);
        const env = preset === 'shake' && mode === 2 ? k : k * k;
        camX = (Math.random() * 2 - 1) * shakeAmp * env * (preset === 'shake' && mode === 0 ? 0.45 : 1);
        camY = (Math.random() * 2 - 1) * shakeAmp * env * (preset === 'shake' && mode === 0 ? 1.25 : 1);
        camRot = preset === 'shake' && mode === 2 ? (Math.random() * 2 - 1) * 0.065 * env : 0;
      } else { camX = camY = camRot = 0; }

      // Spring recoil & squash recovery (paused during hitstop!)
      recoilV += (-recoilX * 260 - recoilV * 14) * simDt;
      recoilX += recoilV * simDt;
      sqX += (1 - sqX) * Math.min(1, simDt * 14);
      sqY += (1 - sqY) * Math.min(1, simDt * 14);
      flashT = Math.max(0, flashT - simDt * 7);
      slashT = Math.max(0, slashT - simDt * 5.2);
      if (hammerState === 'slam') { hammerY = Math.min(1, hammerY + simDt * 6); if (hammerY >= 1) hammerState = 'up'; }
      else hammerY = Math.max(0, hammerY - simDt * 2.5);

      g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);

      g.save();
      g.translate(w * 0.5 + camX, h * 0.5 + camY);
      g.rotate(camRot);
      g.translate(-w * 0.5, -h * 0.5);

      // Parallax background pillars (makes camera shake crystal clear!)
      g.strokeStyle = 'rgba(255,255,255,0.045)'; g.lineWidth = 1;
      for (let x = w * 0.32; x < w * 0.92; x += 64) { g.beginPath(); g.moveTo(x, 110); g.lineTo(x, h - 80); g.stroke(); }

      // Shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]; r.r += simDt * 420; r.a -= simDt * 3.0;
        if (r.a <= 0) { rings.splice(i, 1); continue; }
        g.strokeStyle = r.col; g.globalAlpha = r.a * 0.8; g.lineWidth = 3 * r.a;
        g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke(); g.globalAlpha = 1;
      }

      // Target dummy / crystal core / heavy anvil
      const tremorX = frozen ? (Math.random() - 0.5) * 9 : 0;
      const tremorY = frozen ? (Math.random() - 0.5) * 9 : 0;
      const tx = cx + recoilX + tremorX, ty = cy + tremorY;

      if (preset === 'shake') {
        // Heavy anvil floor + falling meteor hammer + readable HUD test
        g.fillStyle = '#1f2436'; rr(g, cx - 150, cy + 56, 300, 22, 8); g.fill();
        g.save(); g.translate(cx, cy + 56); g.scale(sqX, sqY);
        const hg = g.createLinearGradient(0, -110, 0, 0);
        hg.addColorStop(0, '#ffae7a'); hg.addColorStop(1, '#c84b38');
        g.fillStyle = hg; rr(g, -46, -98 - (1 - hammerY) * 90, 92, 96, 16); g.fill();
        txt(g, '10t', 0, -44 - (1 - hammerY) * 90, 22, '#141016', 'center', 800);
        g.restore();

        // Readability HUD test strip inside camera viewport!
        g.fillStyle = 'rgba(14,18,28,0.72)'; rr(g, cx - 175, cy - 175, 350, 44, 12); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.14)'; g.stroke();
        txt(g, 'HUD 可读性测试 · HP 88% · 冷却 1.2s', cx, cy - 148, 13, '#e8f0ff', 'center', 600);
      } else {
        // Faceted crystalline target core
        g.save(); g.translate(tx, ty); g.scale(sqX, sqY);
        if (flashT > 0.1 || frozen) glow(g, 0, 0, 95, 'rgba(255,220,140,0.55)');
        g.fillStyle = (flashT > 0.35 || frozen) ? '#ffffff' : (preset === 'juice' && mode === 1 ? '#586075' : '#ff8c6a');
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU - Math.PI * 0.5;
          const x = Math.cos(a) * 56, y = Math.sin(a) * 56;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.closePath(); g.fill();
        g.strokeStyle = frozen ? '#fff2a0' : 'rgba(255,255,255,0.35)'; g.lineWidth = frozen ? 3.5 : 2; g.stroke();
        txt(g, '击打', 0, 6, 16, (flashT > 0.35 || frozen) ? '#141018' : '#fff', 'center', 700);
        g.restore();

        // Kinetic sword slash arc across target
        if (slashT > 0.02 || frozen) {
          g.save(); g.translate(cx, cy); g.rotate(slashAngle);
          const a = frozen ? 1 : slashT;
          g.strokeStyle = `rgba(255,248,215,${a * 0.95})`; g.lineWidth = 7 * a; g.lineCap = 'round';
          g.beginPath(); g.moveTo(-140, 0); g.quadraticCurveTo(0, -28, 140, 0); g.stroke();
          g.restore();
        }
      }

      // Particles
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life -= simDt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.x += p.vx * simDt; p.y += p.vy * simDt;
        p.vx *= Math.pow(0.08, simDt); p.vy += (preset === 'shake' ? 680 : 120) * simDt;
        g.fillStyle = p.c; g.globalAlpha = clamp(p.life / p.max, 0, 1) * (p.over ? 0.72 : 0.95);
        if (p.over) { g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); }
        else g.fillRect(p.x - p.s * 0.5, p.y - p.s * 0.5, p.s, p.s);
        g.globalAlpha = 1;
      }

      // Floating damage/combo popups
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i]; p.life -= simDt; p.y -= 48 * simDt;
        if (p.life <= 0) { pops.splice(i, 1); continue; }
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        txt(g, p.text, p.x, p.y, 18, '#ffe480', 'center', 800);
        g.globalAlpha = 1;
      }
      g.restore();

      // Hitstop timeline bar for S363
      if (preset === 'hitstop') {
        const bx = cx - 170, by = cy + 126, bw = 340, bh = 54;
        g.fillStyle = 'rgba(12,14,22,0.72)'; rr(g, bx, by, bw, bh, 12); g.fill();
        g.strokeStyle = frozen ? '#ffe680' : 'rgba(255,255,255,0.12)'; g.lineWidth = frozen ? 2 : 1; g.stroke();
        txt(g, frozen ? `⚡ 时间冻结 HITSTOP (${Math.round(hitstopMax * 1000)} ms)` : '时间流速：100% 正常流畅', cx, by + 23, 12, frozen ? '#ffe680' : 'rgba(255,255,255,0.68)', 'center', 700);
        const frac = frozen && hitstopMax > 0 ? hitstopT / hitstopMax : 0;
        g.fillStyle = 'rgba(255,255,255,0.09)'; rr(g, bx + 16, by + 35, bw - 32, 7, 4); g.fill();
        g.fillStyle = mode === 2 ? '#ff7c68' : '#ffe478'; rr(g, bx + 16, by + 35, (bw - 32) * frac, 7, 4); g.fill();
      } else if (preset === 'juice') {
        const tags = ['形变', '粒子', '顿帧', '震屏', '和声'];
        const active = mode !== 1 && (flashT > 0.05 || parts.length > 0);
        for (let i = 0; i < 5; i++) {
          const tx2 = cx - 136 + i * 68, ty2 = cy + 122;
          g.fillStyle = active ? 'rgba(255,190,120,0.22)' : 'rgba(255,255,255,0.06)';
          rr(g, tx2 - 26, ty2 - 14, 52, 26, 8); g.fill();
          txt(g, tags[i], tx2, ty2 + 4, 11, active ? '#ffdca0' : 'rgba(255,255,255,0.35)', 'center', 600);
        }
      }
      vignette(g, w, h, 0.44);
    });
  });

  /* ================================================================== */
  /* 24. ti_fx — particle feedback (S361) & motion trails (S362)          */
  /* ================================================================== */
  scene('ti_fx', (ctx) => {
    const preset = ctx.params.preset || 'particles';
    const A = ctx.audio, ptr = ctx.pointer, st = tracker(ctx);
    const C = ctx.canvas2d(); const g = C.g;
    ambient(A, 'game');
    let mode = 0;

    if (preset === 'particles') {
      // S361: Particle Feedback (Clear readable shards vs none vs blinding excess)
      const targets = [], parts = [], rings = [];
      let init = false;
      ab(ctx, ['清晰可读粒子', '无粒子反馈', '粒子过多糊屏'], (i) => { mode = i; parts.length = 0; }, 0, [
        '碎片与火花精准呈现击碎方向与力道 · 清晰利落',
        '目标直接凭空消失 · 难以确认命中位置与强度',
        '数百团大块烟雾瞬间糊屏 · 连下一个目标都看不见'
      ]);
      function spawnTarget(w, h) {
        targets.push({ x: U.rand(w * 0.40, w * 0.84), y: U.rand(h * 0.28, h * 0.68), r: U.rand(24, 34), rot: U.rand(0, TAU), vr: U.rand(-1.2, 1.2), col: U.pick(['#76e8ff', '#ff9b7a', '#ffe078', '#b894ff']), pop: 0 });
      }
      function burst(x, y, col, dx, dy) {
        if (mode === 1) return;
        const over = mode === 2;
        rings.push({ x, y, r: 12, a: 1, col });
        const n = over ? 260 : 26;
        const baseA = Math.atan2(dy || 0, dx || 1);
        for (let i = 0; i < n; i++) {
          const a = over ? Math.random() * TAU : baseA + U.rand(-1.1, 1.1) + (i % 3 === 0 ? Math.PI : 0);
          const sp = U.rand(70, over ? 360 : 420);
          parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: over ? U.rand(18, 44) : U.rand(3, 8), rot: Math.random() * TAU, vr: U.rand(-8, 8), life: over ? 1.5 : 0.58, max: over ? 1.5 : 0.58, col: over ? U.hsl(U.rand(0, 360), 90, 65) : col, over });
        }
        if (A.ok) {
          A.click({ freq: 3800, q: 2.5, dur: 0.025, gain: 0.24 });
          A.tone(U.rand(720, 1180), { type: 'triangle', dur: 0.14, gain: 0.12 });
        }
        ctx.haptic(10);
      }

      on(ctx, 'down', (p) => {
        for (let i = targets.length - 1; i >= 0; i--) {
          const tg = targets[i];
          if (Math.hypot(p.x - tg.x, p.y - tg.y) < tg.r + 34) {
            burst(tg.x, tg.y, tg.col, p.vx, p.vy);
            targets.splice(i, 1); spawnTarget(ctx.w, ctx.h); return;
          }
        }
        burst(p.x, p.y, '#8ef0ff', p.vx, p.vy);
      });

      let autoAcc = 0;
      ctx.onFrame((t, dt) => {
        const w = ctx.w, h = ctx.h;
        if (!init && w > 0) { init = true; for (let i = 0; i < 4; i++) spawnTarget(w, h); }
        if (st.idle(2.6)) {
          autoAcc += dt;
          if (autoAcc > 1.3 && targets.length) {
            autoAcc = 0;
            const tg = targets.shift();
            burst(tg.x, tg.y, tg.col, 1, -0.3);
            spawnTarget(w, h);
          }
        }

        g.fillStyle = '#090b12'; g.fillRect(0, 0, w, h);

        for (const tg of targets) {
          tg.rot += tg.vr * dt; tg.pop = Math.min(1, tg.pop + dt * 5);
          const sc = U.easeOutBack(tg.pop);
          g.save(); g.translate(tg.x, tg.y); g.rotate(tg.rot); g.scale(sc, sc);
          glow(g, 0, 0, tg.r * 1.8, `${tg.col}38`);
          g.fillStyle = tg.col;
          g.beginPath();
          for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; k ? g.lineTo(Math.cos(a) * tg.r, Math.sin(a) * tg.r) : g.moveTo(Math.cos(a) * tg.r, Math.sin(a) * tg.r); }
          g.closePath(); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.6; g.stroke();
          g.restore();
        }

        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i]; r.r += dt * 310; r.a -= dt * 3;
          if (r.a <= 0) { rings.splice(i, 1); continue; }
          g.strokeStyle = r.col; g.globalAlpha = r.a * 0.7; g.lineWidth = 2;
          g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke(); g.globalAlpha = 1;
        }
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.14, dt); p.vy += 120 * dt; p.rot += p.vr * dt;
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
          g.globalAlpha = clamp(p.life / p.max, 0, 1) * (p.over ? 0.65 : 0.95);
          g.fillStyle = p.col;
          if (p.over) { g.beginPath(); g.arc(0, 0, p.s, 0, TAU); g.fill(); }
          else { g.beginPath(); g.moveTo(0, -p.s); g.lineTo(p.s * 0.7, p.s); g.lineTo(-p.s * 0.7, p.s); g.closePath(); g.fill(); }
          g.restore(); g.globalAlpha = 1;
        }
        if (parts.length > 900) parts.splice(0, parts.length - 900);
        vignette(g, w, h, 0.42);
      });
      return;
    }

    // S362: Motion Trails (Iridescent ribbon vs ghost afterimages vs bare dot OFF)
    const whoosh = fric(A, 'pink', 900, 1.4, 'bandpass');
    const pts = [], ghosts = [];
    let lastX = 0, lastY = 0, ghostDist = 0;
    ab(ctx, ['剑气光带拖尾', '残影分身拖尾', '关闭拖尾 (孤点)'], (i) => { mode = i; pts.length = 0; ghosts.length = 0; }, 0, [
      '速度映射的光带宽度 · 挥动方向与弧线一目了然',
      '等时残影分身 · 间距宽窄直接暴露加速与减速',
      '无任何轨迹残留 · 高速运动瞬间丢失方向感'
    ]);

    ctx.onFrame((t, dt) => {
      const w = ctx.w, h = ctx.h;
      const auto = st.idle(2.2);
      const x = auto ? w * (0.56 + 0.25 * Math.sin(t * 2.3) * Math.cos(t * 0.7)) : ptr.x;
      const y = auto ? h * (0.48 + 0.22 * Math.sin(t * 3.1)) : ptr.y;
      const d = Math.hypot(x - lastX, y - lastY);
      const speed = d / Math.max(dt, 1e-3);
      lastX = x; lastY = y;

      whoosh.set(mode === 2 ? 0 : clamp(speed / 2800, 0, 0.085), clamp(500 + speed * 1.1, 300, 4200), 1.3);

      pts.push({ x, y, sp: speed, t });
      while (pts.length && (t - pts[0].t > 0.36 || pts.length > 42)) pts.shift();

      if (mode === 1) {
        ghostDist += d;
        if (ghostDist > 22) { ghostDist = 0; ghosts.push({ x, y, a: 0.85, r: 16 }); }
      }

      g.fillStyle = '#080a12'; g.fillRect(0, 0, w, h);

      if (mode === 0 && pts.length > 2) {
        // Tapered iridescent katana ribbon
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], k = i / pts.length;
          const width = clamp((4 + b.sp * 0.012) * k * k, 1, 28);
          const hue = lerp(280, 185, k);
          g.strokeStyle = U.hsl(hue, 92, 68, k * 0.85);
          g.lineWidth = width;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
          // Bright white hot core
          g.strokeStyle = `rgba(255,255,255,${k * 0.75})`;
          g.lineWidth = width * 0.28;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
      } else if (mode === 1) {
        for (let i = ghosts.length - 1; i >= 0; i--) {
          const gh = ghosts[i]; gh.a -= dt * 2.2;
          if (gh.a <= 0) { ghosts.splice(i, 1); continue; }
          g.fillStyle = `rgba(125,220,255,${gh.a * 0.55})`;
          g.beginPath(); g.arc(gh.x, gh.y, gh.r * (0.65 + gh.a * 0.35), 0, TAU); g.fill();
          g.strokeStyle = `rgba(255,255,255,${gh.a * 0.45})`; g.lineWidth = 1.2; g.stroke();
        }
      }

      // Leading glowing orb
      if (mode !== 2) glow(g, x, y, 42, 'rgba(130,240,255,0.55)');
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x, y, mode === 2 ? 9 : 13, 0, TAU); g.fill();
      vignette(g, w, h, 0.42);
    });
  });

  /* ================================================================== */
  /* Complete mapping: all 51 entries (S228–S261, S348–S364)              */
  /* ================================================================== */
  map({
    // 表面与材料手感 (S228–S240)
    S228: { scene: 'ti_material',      p: { preset: 'silk' },         hint: '拖动抚摸表面，切换丝滑与滞涩' },
    S229: { scene: 'ti_velvet',        p: {},                         hint: '顺逆方向划动，在天鹅绒上留痕' },
    S230: { scene: 'ti_material',      p: { preset: 'soft' },         hint: '轻按并移动，对比软触与硬塑料' },
    S231: { scene: 'ti_fur',           p: {},                         hint: '缓慢划过长绒，感受毛发分拢包裹' },
    S232: { scene: 'ti_material',      p: { preset: 'sand' },         hint: '移动手指摩擦，对比磨砂与亮面' },
    S233: { scene: 'ti_grip',          p: {},                         hint: '按住拖起手柄，切换三种摩擦系数' },
    S234: { scene: 'ti_material',      p: { preset: 'dry' },          hint: '拖动后抬手，对比干爽与黏腻拉丝' },
    S235: { scene: 'ti_softbody',      p: { preset: 'softness' },     hint: '按住下压，对比真实柔软与硬顶' },
    S236: { scene: 'ti_softbody',      p: { preset: 'compliance' },   hint: '按住拖入表面，对比贴合承托与塌陷' },
    S237: { scene: 'ti_softbody',      p: { preset: 'elastic' },      hint: '按下松手，对比三种回弹速度曲线' },
    S238: { scene: 'ti_thermal_touch', p: { preset: 'warm_touch' },   hint: '触碰同温表面，对比原木与金属导热' },
    S239: { scene: 'ti_thermal_touch', p: { preset: 'cool_touch' },   hint: '长按同一处看回温，移开重获瞬凉' },
    S240: { scene: 'ti_textile',       p: {},                         hint: '移动手指划过，听指尖读出织物节奏' },

    // 按压、旋转和动作反馈 (S241–S253)
    S241: { scene: 'ti_switch',        p: { preset: 'tactile' },      hint: '按住慢拖键帽，细品段落坎与触发点' },
    S242: { scene: 'ti_switch',        p: { preset: 'linear' },       hint: '按下或敲空格，感受全程顺滑线性轴' },
    S243: { scene: 'ti_switch',        p: { preset: 'click' },        hint: '按下键帽，切换声触同步与独立设计' },
    S244: { scene: 'ti_dial',          p: { preset: 'damped' },       hint: '拖动或滚轮旋转，尝试精准对准刻度' },
    S245: { scene: 'ti_switch',        p: { preset: 'return' },       hint: '按下再松手，对比不同弹簧回位力' },
    S246: { scene: 'ti_dial',          p: { preset: 'detents' },      hint: '转动旋钮或滚轮，数清每一格卡点' },
    S247: { scene: 'ti_haptics',       p: { preset: 'confirm' },      hint: '点击按钮与滑条，开关触觉反馈对比' },
    S248: { scene: 'ti_haptics',       p: { preset: 'vibro' },        hint: '点击四块振垫，感受频率与脉冲波形' },
    S249: { scene: 'ti_trigger',       p: { preset: 'force' },        hint: '左右拖转方向盘，感受回正力与路肩' },
    S250: { scene: 'ti_trigger',       p: { preset: 'trigger' },      hint: '按住扣动扳机，切换拉弓、刹车与击发' },
    S251: { scene: 'ti_haptics',       p: { preset: 'hd' },           hint: '点击或换样本，对比HD与转子马达' },
    S252: { scene: 'ti_haptics',       p: { preset: 'spatial' },      hint: '点击或划过矩阵，听并感受方位流动' },
    S253: { scene: 'ti_midair',        p: {},                         hint: '悬空移动手掌，感受空中聚焦超声压' },

    // 身体舒适与情境 (S254–S261)
    S254: { scene: 'ti_skin',          p: { mode: 'affect' },         hint: '轻柔慢移安抚，过快连点会引发退缩' },
    S255: { scene: 'ti_skin',          p: { mode: 'stroke' },         hint: '用约3cm/s慢抚，寻找最舒适速度' },
    S256: { scene: 'ti_alliesthesia',  p: { preset: 'pleasure' },     hint: '移入中心庇护区，感受冷暖反差愉悦' },
    S257: { scene: 'ti_alliesthesia',  p: { preset: 'alliesthesia' }, hint: '切换冷热身体状态，同温竟会反转' },
    S258: { scene: 'ti_thermal_touch', p: { preset: 'local_warmth' }, hint: '移动掌心取暖，对比恰当温热与过烫' },
    S259: { scene: 'ti_airflow',       p: {},                         hint: '移动扰动气流，切换清爽微风与强风' },
    S260: { scene: 'ti_envelop',       p: {},                         hint: '按住向内聚拢，对比稳固包裹与失靠' },
    S261: { scene: 'ti_softbody',      p: { preset: 'squishy' },      hint: '按住反复揉捏，对比慢回弹与橡皮泥' },

    // 界面反馈、直接操控、动态手感、游戏反馈 (S348–S364)
    S348: { scene: 'ti_micro',         p: { preset: 'micro' },        hint: '点击三个控件，开关微交互感受差别' },
    S349: { scene: 'ti_micro',         p: { preset: 'immediate' },    hint: '快速连点四个按键，对比0与600ms' },
    S350: { scene: 'ti_progress',      p: {},                         hint: '点击重播，对比真实进度与99%卡死' },
    S351: { scene: 'ti_micro',         p: { preset: 'complete' },     hint: '点击提交，对比克制完成与过度庆祝' },
    S352: { scene: 'ti_direct',        p: { preset: 'direct' },       hint: '直接拖动与缩放卡片，对比间接表单' },
    S353: { scene: 'ti_direct',        p: { preset: 'undo' },         hint: '随意点击创作，用撤销键安心反悔' },
    S354: { scene: 'ti_latency',       p: { preset: 'responsive' },   hint: '快速划动光标，对比1:1跟手与滞后' },
    S355: { scene: 'ti_latency',       p: { preset: 'latency' },      hint: '快速移动并点击，体验0与210ms差' },
    S356: { scene: 'ti_motion',        p: { preset: 'continuity' },   hint: '点击任意卡片，对比连续展开与硬切' },
    S357: { scene: 'ti_motion',        p: { preset: 'inertia' },      hint: '上下轻拂或滚轮，对比三种惯性阻尼' },
    S358: { scene: 'ti_gamefeel',      p: {},                         hint: '点击冲刺或按空格跳，开关游戏手感' },
    S359: { scene: 'ti_impact',        p: { preset: 'juice' },        hint: '连续点击打击，对比恰当与过度特效' },
    S360: { scene: 'ti_impact',        p: { preset: 'impact' },       hint: '点击重击靶心，对比完整打击与仅震屏' },
    S361: { scene: 'ti_fx',            p: { preset: 'particles' },    hint: '点击击碎晶体，对比清晰粒子与糊屏' },
    S362: { scene: 'ti_fx',            p: { preset: 'trails' },       hint: '快速挥动光标，开关拖尾看运动轨迹' },
    S363: { scene: 'ti_impact',        p: { preset: 'hitstop' },      hint: '点击挥斩靶心，感受75ms顿帧重量感' },
    S364: { scene: 'ti_impact',        p: { preset: 'shake' },        hint: '点击落下重锤，对比克制震屏与狂震' },
  });
})();
