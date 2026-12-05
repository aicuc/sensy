/* =========================================================================
 * Sensy · 听觉 — 空间声音与还原 / 音色与音质形容 / 节奏与身体律动
 * entries S128–S173 · scene prefix `as_`
 * ========================================================================= */
(function () {
  'use strict';
  const { scene, map } = Sensy;
  const U = Sensy.util;
  const TAU = Math.PI * 2;
  const clamp = U.clamp, lerp = U.lerp;

  /* ====================================================================== */
  /* shared helpers                                                          */
  /* ====================================================================== */
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  function glow(g, x, y, r, c, a = 1) {
    if (!(r > 0.5) || a <= 0.003) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgb(c, Math.min(1, a)));
    gr.addColorStop(0.3, rgb(c, Math.min(1, a) * 0.38));
    gr.addColorStop(1, rgb(c, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function backdrop(g, w, h, c0, c1, cx = 0.6, cy = 0.42) {
    const gr = g.createRadialGradient(w * cx, h * cy, 0, w * cx, h * cy, Math.max(w, h) * 0.85);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  function vignette(g, w, h, a = 0.65) {
    const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  function rrect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function label(g, txt, x, y, c = 'rgba(255,255,255,.6)', size = 12, align = 'center', weight = 400) {
    g.font = `${weight} ${size}px -apple-system,"PingFang SC","Microsoft YaHei",sans-serif`;
    g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(txt, x, y);
  }

  /* ---------- UI (A/B segmented controls, sliders) ---------- */
  const UI_CSS = `
.as_ui{position:absolute;left:50%;top:72px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:10px;align-items:center;z-index:6;font:13px/1.2 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#eee;max-width:92vw}
.as_seg{display:flex;background:rgba(8,10,18,.55);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:3px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 6px 24px rgba(0,0,0,.35)}
.as_seg button{border:0;background:transparent;color:rgba(255,255,255,.62);padding:7px 15px;border-radius:999px;cursor:pointer;font:inherit;transition:background .25s,color .25s;white-space:nowrap}
.as_seg button:hover{color:#fff}
.as_seg button.as_on{background:var(--as-c,#7fa8ff);color:#0a0c14;font-weight:600}
.as_sl{display:flex;align-items:center;gap:10px;background:rgba(8,10,18,.55);border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:6px 14px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.as_sl span{color:rgba(255,255,255,.7);white-space:nowrap}
.as_sl b{color:var(--as-c,#7fa8ff);font-weight:600;min-width:64px;text-align:right;font-variant-numeric:tabular-nums}
.as_sl input{-webkit-appearance:none;appearance:none;width:160px;height:4px;border-radius:4px;background:rgba(255,255,255,.18);outline:none}
.as_sl input::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:var(--as-c,#7fa8ff);cursor:pointer;box-shadow:0 0 10px var(--as-c,#7fa8ff)}
.as_sl input::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:var(--as-c,#7fa8ff);border:0}
.as_btn{border:1px solid rgba(255,255,255,.18);background:rgba(8,10,18,.55);color:#eee;border-radius:999px;padding:7px 15px;cursor:pointer;font:inherit;backdrop-filter:blur(10px)}
.as_btn:hover{background:rgba(255,255,255,.12)}
@media (max-width:640px){.as_ui{top:62px}.as_seg button{padding:6px 10px}.as_sl input{width:110px}}
`;
  function mkUI(ctx, accent) {
    ctx.css(UI_CSS);
    const root = document.createElement('div');
    root.className = 'as_ui';
    root.style.setProperty('--as-c', accent || '#7fa8ff');
    root.addEventListener('pointerdown', (e) => e.stopPropagation());
    ctx.el.appendChild(root);
    const ui = {
      root,
      seg(labels, idx, onChange, spaceToggle = true) {
        const wrap = document.createElement('div'); wrap.className = 'as_seg';
        const bs = labels.map((l, i) => {
          const b = document.createElement('button'); b.textContent = l;
          b.addEventListener('click', () => api.set(i, true)); wrap.appendChild(b); return b;
        });
        const api = {
          i: idx,
          set(i, fire) { api.i = i; bs.forEach((b, k) => b.classList.toggle('as_on', k === i)); if (fire) onChange && onChange(i); },
        };
        api.set(idx, false);
        root.appendChild(wrap);
        if (spaceToggle) ctx.on('key', (p, e) => { if (e && e.code === 'Space') { e.preventDefault && e.preventDefault(); api.set((api.i + 1) % labels.length, true); } });
        return api;
      },
      slider(text, min, max, val, step, fmt, onInput) {
        const wrap = document.createElement('label'); wrap.className = 'as_sl';
        wrap.innerHTML = `<span>${text}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"><b></b>`;
        const inp = wrap.querySelector('input'), out = wrap.querySelector('b');
        const api = { v: val, set(v, fire) { api.v = v; inp.value = v; out.textContent = fmt(v); if (fire) onInput && onInput(v); } };
        inp.addEventListener('input', () => api.set(+inp.value, true));
        api.set(val, false); root.appendChild(wrap); return api;
      },
      button(text, onClick) {
        const b = document.createElement('button'); b.className = 'as_btn'; b.textContent = text;
        b.addEventListener('click', onClick); root.appendChild(b); return b;
      },
    };
    return ui;
  }

  /* ---------- audio bus with analysers ---------- */
  function mkBus(ctx, opt = {}) {
    const A = ctx.audio;
    const B = {
      ok: A.ok, input: null, freq: new Uint8Array(1024), wave: new Float32Array(2048),
      wl: new Float32Array(1024), wr: new Float32Array(1024), level: 0, binHz: 23.4, live: [],
      update() {}, keep: (s) => s, meter: () => () => 0, band: () => 0,
    };
    if (!A.ok) return B;
    const ac = A.ctx;
    const input = ac.createGain();
    input.channelCount = 2; input.channelCountMode = 'explicit'; input.channelInterpretation = 'speakers';
    input.connect(A.out);
    const an = ac.createAnalyser(); an.fftSize = opt.fft || 2048; an.smoothingTimeConstant = opt.smooth ?? 0.78;
    input.connect(an);
    const sp = ac.createChannelSplitter(2); input.connect(sp);
    const aL = ac.createAnalyser(), aR = ac.createAnalyser(); aL.fftSize = aR.fftSize = 1024;
    sp.connect(aL, 0); sp.connect(aR, 1);
    const z = ac.createGain(); z.gain.value = 0; an.connect(z); aL.connect(z); aR.connect(z); z.connect(A.out);
    B.input = input; B.an = an; B.sink = z;
    B.freq = new Uint8Array(an.frequencyBinCount); B.wave = new Float32Array(an.fftSize);
    B.binHz = ac.sampleRate / an.fftSize;
    B.update = () => {
      an.getByteFrequencyData(B.freq); an.getFloatTimeDomainData(B.wave);
      aL.getFloatTimeDomainData(B.wl); aR.getFloatTimeDomainData(B.wr);
      let s = 0; for (let i = 0; i < B.wave.length; i += 4) s += B.wave[i] * B.wave[i];
      B.level = Math.sqrt(s / (B.wave.length / 4));
    };
    B.band = (f0, f1) => {
      const a = Math.max(1, Math.floor(f0 / B.binHz)), b = Math.min(B.freq.length - 1, Math.ceil(f1 / B.binHz));
      let s = 0; for (let i = a; i <= b; i++) s += B.freq[i]; return s / ((b - a + 1) * 255);
    };
    B.meter = (node, size = 1024) => {
      const m = ac.createAnalyser(); m.fftSize = size; const d = new Float32Array(size);
      node.connect(m); m.connect(z);
      return () => { m.getFloatTimeDomainData(d); let s = 0; for (let i = 0; i < size; i += 2) s += d[i] * d[i]; return Math.sqrt(s / (size / 2)); };
    };
    B.analyser = (node, size = 2048) => { const m = ac.createAnalyser(); m.fftSize = size; m.smoothingTimeConstant = 0.75; node.connect(m); m.connect(z); return m; };
    B.keep = (s) => { B.live.push(s); return s; };
    ctx.onDispose(() => { const t = ac.currentTime + 0.6; B.live.forEach((s) => { try { s.stop(t); } catch (e) {} }); });
    return B;
  }
  const clockOf = (ctx) => () => (ctx.audio.ok ? ctx.audio.now() : ctx.t);

  /* raw nodes (guarded by A.ok at call sites) */
  function oscN(B, ac, type, f, dest) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; if (dest) o.connect(dest); o.start(); B.keep(o); return o; }
  function gainN(ac, v, dest) { const g = ac.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
  function bq(ac, type, f, q, dest, gain) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q ?? 0.7; if (gain != null) b.gain.value = gain; if (dest) b.connect(dest); return b; }
  function panner3(ac, dest, ref = 1) {
    const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = ref; p.maxDistance = 60; p.rolloffFactor = 1; p.connect(dest); return p;
  }
  function setPos(ac, p, x, y, z, tc = 0.04) {
    if (!p) return;
    if (p.positionX) { const t = ac.currentTime; p.positionX.setTargetAtTime(x, t, tc); p.positionY.setTargetAtTime(y, t, tc); p.positionZ.setTargetAtTime(z, t, tc); }
    else p.setPosition(x, y, z);
  }
  const setT = (ac, param, v, tc = 0.06) => { if (param) param.setTargetAtTime(v, ac.currentTime, tc); };
  function curveTanh(k) { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return c; }
  function curveQuant(levels) { const n = 8192, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.round(x * levels) / levels; } return c; }
  function curveHard(th) { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = clamp(x * 1.6, -th, th) / th; } return c; }

  /* ---------- step sequencer with lookahead ---------- */
  function mkSeq(ctx, opt) {
    const A = ctx.audio, clock = clockOf(ctx);
    const S = { bpm: opt.bpm || 100, spb: opt.spb || 4, steps: opt.steps || 16, n: 0, next: clock() + 0.12, queue: [], cur: -1, curT: 0, on: true };
    S.stepDur = () => 60 / S.bpm / S.spb;
    ctx.every(25, () => {
      if (!S.on) return;
      const now = clock();
      if (S.next < now - 0.25) S.next = now + 0.06;
      while (S.next < now + 0.14) {
        const st = S.n % S.steps;
        const rel = S.next - now;
        try { opt.onStep(st, rel, S.next, Math.floor(S.n / S.steps)); } catch (e) { console.error(e); }
        S.queue.push({ st, t: S.next, bar: Math.floor(S.n / S.steps) });
        S.n++; S.next += S.stepDur();
      }
    });
    // call each frame → returns fractional step position for playheads
    S.pos = () => {
      const now = clock();
      while (S.queue.length && S.queue[0].t <= now) { const q = S.queue.shift(); S.cur = q.st; S.curT = q.t; S.curBar = q.bar; opt.onVisual && opt.onVisual(q.st, q.t, q.bar); }
      if (S.cur < 0) return 0;
      return S.cur + clamp((now - S.curT) / S.stepDur(), 0, 1);
    };
    return S;
  }

  /* ---------- drum kit / bass ---------- */
  function mkKit(A, dest) {
    return {
      kick(w, v = 1) { A.thump({ when: w, freq: 125, to: 42, dur: 0.34, gain: 0.62 * v, dest }); },
      snare(w, v = 1) { if (A.ok) A.snare({ when: w, gain: 0.3 * v, dest }); },
      ghost(w, v = 1) { A.click({ when: w, filter: 'bandpass', freq: 2300, q: 0.9, dur: 0.05, gain: 0.13 * v, dest }); },
      hat(w, v = 1, open) { if (A.ok) A.hat({ when: w, gain: 0.075 * v, dur: open ? 0.22 : 0.035, dest }); },
      clap(w, v = 1) { for (let i = 0; i < 3; i++) A.click({ when: w + i * 0.011, filter: 'bandpass', freq: 1300, q: 1.1, dur: i === 2 ? 0.17 : 0.02, gain: 0.26 * v, dest }); },
      rim(w, v = 1) { A.click({ when: w, filter: 'bandpass', freq: 1900, q: 7, dur: 0.035, gain: 0.32 * v, dest }); A.tone(830, { when: w, type: 'triangle', dur: 0.015, release: 0.04, gain: 0.07 * v, dest }); },
      ride(w, v = 1) { A.click({ when: w, filter: 'bandpass', freq: 5600, q: 2.2, dur: 0.38, gain: 0.07 * v, dest }); A.tone(3170, { when: w, dur: 0.01, release: 0.6, gain: 0.012 * v, dest }); A.tone(4410, { when: w, dur: 0.01, release: 0.45, gain: 0.008 * v, dest }); },
      wood(w, v = 1, f = 1200) { A.tone(f, { when: w, type: 'sine', dur: 0.01, release: 0.09, gain: 0.22 * v, dest }); A.click({ when: w, freq: f * 2, q: 5, dur: 0.02, gain: 0.08 * v, dest }); },
      tom(w, v = 1, f = 140) { A.thump({ when: w, freq: f * 1.6, to: f, dur: 0.3, gain: 0.4 * v, dest, click: false }); },
      bass(w, midi, dur, v = 1, bright = 1) {
        const f = A.mtof(midi);
        A.tone(f, { when: w, type: 'sawtooth', filter: 'lowpass', freq: 300 * bright, filterEnv: 1500 * bright, q: 3, dur, release: 0.07, gain: 0.16 * v, dest });
        A.tone(f, { when: w, type: 'sine', dur, release: 0.08, gain: 0.26 * v, dest });
      },
      stab(w, notes, v = 1, dur = 0.12) { A.chord(notes, { midi: true, when: w, type: 'sawtooth', filter: 'lowpass', freq: 800, filterEnv: 3200, q: 2, dur, release: 0.16, gain: 0.2 * v, dest }); },
      keys(w, notes, v = 1, dur = 1.4) {
        notes.forEach((n, i) => {
          const f = A.mtof(n);
          A.tone(f, { when: w + i * 0.008, type: 'triangle', filter: 'lowpass', freq: 900, filterEnv: 2600, dur, release: 0.9, gain: 0.07 * v, dest });
          A.tone(f * 2, { when: w + i * 0.008, type: 'sine', dur: 0.05, release: 0.6, gain: 0.018 * v, dest });
        });
      },
    };
  }

  /* ---------- formant voice ---------- */
  const VOWELS = { a: [830, 1250, 2800], o: [520, 900, 2600], u: [340, 760, 2500], e: [480, 1900, 2650], i: [320, 2300, 3000], m: [280, 1100, 2400] };
  function mkVoice(ctx, B, dest, opt = {}) {
    const A = ctx.audio;
    if (!A.ok) return { out: null, note() {}, breath() {}, active: () => 0 };
    const ac = A.ctx;
    const o = oscN(B, ac, 'sawtooth', 220, null);
    const vib = oscN(B, ac, 'sine', 5.3, null); const vg = gainN(ac, 3.2, o.frequency); vib.connect(vg);
    const env = gainN(ac, 0, null); o.connect(env);
    const out = gainN(ac, opt.gain ?? 1, dest);
    const fs = [1, 0.55, 0.28].map((amp, k) => { const f = bq(ac, 'bandpass', VOWELS.a[k], 9, null); const fg = gainN(ac, amp * 2.6, out); env.connect(f); f.connect(fg); return f; });
    const br = A.noise('pink', { gain: 0, filter: 'bandpass', freq: 1700, q: 0.8, dest: out });
    let lastEnd = 0;
    return {
      out,
      note(midi, rel, dur, vowel = 'a', vel = 1) {
        const t = ac.currentTime + Math.max(0, rel);
        o.frequency.setTargetAtTime(A.mtof(midi), t, 0.025);
        env.gain.setTargetAtTime(0.32 * vel, t, 0.035);
        env.gain.setTargetAtTime(0.0001, t + dur, 0.07);
        const V = VOWELS[vowel] || VOWELS.a; fs.forEach((f, k) => f.frequency.setTargetAtTime(V[k], t, 0.04));
        lastEnd = t + dur;
      },
      breath(rel, dur, amt = 0.06) {
        const t = ac.currentTime + Math.max(0, rel);
        br.gain.gain.setTargetAtTime(amt, t, dur * 0.25); br.gain.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.2);
      },
      active: () => (ac.currentTime < lastEnd ? 1 : 0),
    };
  }

  /* ---------- shared "band" arrangement (Dm9 · G13 · Cmaj9 · Am9) ---------- */
  const PROG = [
    { name: 'Dm9', notes: [50, 53, 57, 60, 64], root: 38 },
    { name: 'G13', notes: [43, 53, 57, 59, 64], root: 43 },
    { name: 'Cmaj9', notes: [48, 52, 55, 59, 62], root: 36 },
    { name: 'Am9', notes: [45, 55, 59, 60, 64], root: 45 },
  ];
  const MELODY = [ // [step in 64, midi, len steps, vowel]
    [0, 69, 3, 'a'], [4, 72, 2, 'o'], [6, 74, 6, 'a'], [14, 72, 2, 'u'],
    [16, 71, 3, 'o'], [20, 67, 2, 'a'], [22, 69, 8, 'a'],
    [32, 64, 3, 'e'], [36, 67, 2, 'a'], [38, 71, 4, 'o'], [42, 72, 2, 'a'], [44, 71, 4, 'u'],
    [48, 69, 3, 'a'], [52, 67, 2, 'o'], [54, 64, 9, 'a'],
  ];
  /** parts: {drums, bass, keys, voice, guitar} → dest nodes; returns seq + hit times */
  function mkBand(ctx, B, dests, opt = {}) {
    const A = ctx.audio;
    const hits = { drums: 0, bass: 0, keys: 0, voice: 0, guitar: 0, kick: 0, snare: 0 };
    const kitD = mkKit(A, dests.drums), kitB = mkKit(A, dests.bass), kitK = mkKit(A, dests.keys);
    const voice = dests.voice ? mkVoice(ctx, B, dests.voice, { gain: opt.voiceGain ?? 0.9 }) : null;
    const melMap = {}; MELODY.forEach((m) => (melMap[m[0]] = m));
    const vol = Object.assign({ drums: 1, bass: 1, keys: 1, voice: 1, guitar: 1 }, opt.vol || {});
    const seq = mkSeq(ctx, {
      bpm: opt.bpm || 88, spb: 4, steps: 64,
      onStep(st, w, t) {
        const bar = st >> 4, s = st & 15, ch = PROG[bar];
        const dyn = opt.dyn ? opt.dyn(st) : 1;
        if (dests.drums && vol.drums > 0) {
          const v = vol.drums * dyn;
          if (s === 0 || s === 10 || (s === 7 && bar % 2)) { kitD.kick(w, v); }
          if (s === 4 || s === 12) kitD.snare(w, v * 0.9);
          if (s % 2 === 0) kitD.hat(w, v * (s % 4 === 0 ? 0.9 : 0.6));
          else if (Math.random() < 0.25) kitD.hat(w, v * 0.3);
          if (s === 15 && bar === 3) kitD.ghost(w, v);
        }
        if (dests.bass && vol.bass > 0) {
          const v = vol.bass * dyn;
          if (s === 0) kitB.bass(w, ch.root, 0.45, v);
          if (s === 6) kitB.bass(w, ch.root + 12, 0.12, v * 0.7);
          if (s === 8) kitB.bass(w, ch.root + 7, 0.3, v * 0.85);
          if (s === 14) kitB.bass(w, ch.root + (bar === 3 ? 5 : 10), 0.12, v * 0.7);
        }
        if (dests.keys && vol.keys > 0) {
          const v = vol.keys * dyn;
          if (s === 0) kitK.keys(w, ch.notes, v, 1.6);
          if (s === 10) kitK.keys(w, ch.notes.slice(1), v * 0.6, 0.6);
        }
        if (dests.guitar && vol.guitar > 0) {
          const v = vol.guitar * dyn;
          if (s % 2 === 1 || s === 0) { const n = ch.notes[(s * 3 + bar) % ch.notes.length] + 12; A.pluck(A.mtof(n), { when: w, gain: 0.11 * v, dur: 1, damp: 0.994, bright: 0.6, dest: dests.guitar }); }
        }
        if (voice && vol.voice > 0) {
          const m = melMap[st];
          if (m) { const sd = seq.stepDur(); voice.note(m[1], w, m[2] * sd * 0.92, m[3], vol.voice * dyn); if (m[2] >= 6) voice.breath(w + m[2] * sd * 0.95, 0.35, 0.03 * vol.voice); }
        }
      },
      onVisual(st) {
        const s = st & 15, bar = st >> 4, now = ctx.t;
        if (s === 0 || s === 10 || (s === 7 && bar % 2)) { hits.kick = now; hits.drums = now; }
        if (s === 4 || s === 12) { hits.snare = now; hits.drums = now; }
        if (s === 0 || s === 6 || s === 8 || s === 14) hits.bass = now;
        if (s === 0 || s === 10) hits.keys = now;
        if (s % 2 === 1 || s === 0) hits.guitar = now;
        if (melMap[st]) hits.voice = now;
      },
    });
    return { seq, hits, voice, chord: () => PROG[Math.max(0, seq.cur) >> 4] };
  }

  /* ---------- top-down head drawing ---------- */
  function drawHead(g, x, y, r, yaw = 0, opt = {}) {
    g.save(); g.translate(x, y); g.rotate(yaw);
    // shadow
    glow(g, 0, r * 0.1, r * 2.2, [0, 0, 0], 0.5);
    const skin = opt.skin || [70, 78, 98];
    // ears
    [-1, 1].forEach((s) => {
      g.beginPath(); g.ellipse(s * r * 0.98, r * 0.02, r * (opt.pinna ? 0.26 : 0.2), r * (opt.pinna ? 0.42 : 0.32), 0, 0, TAU);
      const eg = g.createLinearGradient(s * r * 0.8, 0, s * r * 1.2, 0);
      eg.addColorStop(0, rgb(skin, 1)); eg.addColorStop(1, rgb(mix3(skin, [255, 255, 255], 0.25), 1));
      g.fillStyle = eg; g.fill();
      if (opt.pinna) { g.strokeStyle = rgb(mix3(skin, [255, 255, 255], 0.4), 0.8); g.lineWidth = 1.2; g.beginPath(); g.ellipse(s * r * 1.0, r * 0.02, r * 0.11, r * 0.22, 0, 0, TAU); g.stroke(); }
      if (opt.mics) { g.fillStyle = opt.micColor || '#ff5a5a'; g.beginPath(); g.arc(s * r * 1.0, r * 0.02, r * 0.07, 0, TAU); g.fill(); }
    });
    // nose
    g.beginPath(); g.moveTo(-r * 0.16, -r * 0.92); g.quadraticCurveTo(0, -r * 1.28, r * 0.16, -r * 0.92); g.closePath();
    g.fillStyle = rgb(mix3(skin, [255, 255, 255], 0.12), 1); g.fill();
    // skull
    const hg = g.createRadialGradient(-r * 0.25, -r * 0.35, r * 0.1, 0, 0, r * 1.05);
    hg.addColorStop(0, rgb(mix3(skin, [255, 255, 255], 0.28), 1)); hg.addColorStop(1, rgb(mix3(skin, [0, 0, 0], 0.45), 1));
    g.fillStyle = hg; g.beginPath(); g.ellipse(0, 0, r * 0.9, r, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.stroke();
    if (opt.phones) {
      g.strokeStyle = 'rgba(20,22,30,.95)'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(0, 0, r * 0.95, Math.PI * 1.05, Math.PI * 1.95, false); g.stroke();
      [-1, 1].forEach((s) => { g.fillStyle = '#1a1d27'; rrect(g, s * r * 1.02 - r * 0.15, -r * 0.3, r * 0.3, r * 0.62, r * 0.12); g.fill(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.stroke(); });
    }
    g.restore();
  }

  /* ====================================================================== */
  /* SCENE as_dome — 3D object/channel sound around a listener                */
  /*   modes: atmos | dtsx | surround | envelop                               */
  /* ====================================================================== */
  scene('as_dome', (ctx) => {
    const mode = ctx.params.mode || 'atmos';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      atmos: { a: [120, 170, 255], b: [190, 140, 255], bg0: '#0c1430', bg1: '#02030a' },
      dtsx: { a: [255, 150, 90], b: [255, 220, 120], bg0: '#1c1020', bg1: '#030206' },
      surround: { a: [110, 220, 190], b: [150, 200, 255], bg0: '#08201e', bg1: '#010506' },
      envelop: { a: [160, 140, 255], b: [255, 160, 210], bg0: '#120c26', bg1: '#030208' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));
    const cam = { yaw: 0, pitch: mode === 'surround' ? 0.95 : 0.5, dist: 13, f: 600, cx: 0, cy: 0 };
    let dragYaw = 0, state = 1, blend = 1;
    const verb = A.ok ? A.reverb(2.4, 3, mode === 'envelop' ? 0.45 : 0.22, B.input) : null;
    const srcs = [];
    function addSrc(def) {
      const s = Object.assign({ p: def.pos.slice(), cur: def.pos.slice(), pulse: 0, lvl: 0, trail: [], gain: 1 }, def);
      if (A.ok) {
        s.pan = panner3(ac, B.input, 1.2);
        s.g = gainN(ac, s.gain, s.pan);
        if (verb) { s.send = gainN(ac, def.send ?? 0.6, verb); s.g.connect(s.send); }
        s.m = B.meter(s.g);
      }
      srcs.push(s); return s;
    }
    const D = (s) => (A.ok ? s.g : null);
    // ----- sound kinds -----
    function rain(s, dens = 0.5) {
      if (!A.ok) return;
      A.noise('pink', { gain: 0.05, filter: 'highpass', freq: 2200, dest: s.g });
      ctx.every(35, () => { if (Math.random() < dens) { A.click({ freq: U.rand(2500, 7000), q: 3, dur: U.rand(0.008, 0.02), gain: U.rand(0.05, 0.2), dest: s.g }); s.pulse = Math.max(s.pulse, 0.5); } });
    }
    function birds(s, rate = 2600, base = 2600) {
      const sing = () => {
        const n = U.randi(3, 6), f = U.rand(base, base * 1.5);
        for (let i = 0; i < n; i++) A.tone(f * U.rand(0.9, 1.15), { when: i * 0.1, glide: f * U.rand(0.6, 1.5), glideTime: 0.06, dur: 0.06, release: 0.03, gain: 0.07, dest: D(s) });
        s.pulse = 1; ctx.after(U.rand(rate * 0.6, rate * 1.4), sing);
      };
      ctx.after(U.rand(200, 1200), sing);
    }
    function heli(s) {
      if (!A.ok) return;
      const n = A.noise('brown', { gain: 0.16, filter: 'lowpass', freq: 520, dest: s.g });
      A.lfo(n.gain.gain, 11.5, 0.13, 'sine');
      const n2 = A.noise('white', { gain: 0.012, filter: 'bandpass', freq: 1600, q: 1, dest: s.g });
      A.lfo(n2.gain.gain, 23, 0.01, 'square');
      s.cont = true;
    }
    function chimes(s, scale) {
      const ring = () => { const f = A.mtof(U.pick(scale)); A.tone(f, { dur: 0.02, release: 2.6, gain: 0.07, dest: D(s) }); A.tone(f * 2.76, { dur: 0.01, release: 0.9, gain: 0.02, dest: D(s) }); s.pulse = 1; ctx.after(U.rand(900, 2600), ring); };
      ctx.after(U.rand(100, 1500), ring);
    }
    function stream(s) {
      if (!A.ok) return;
      const n = A.noise('pink', { gain: 0.08, filter: 'bandpass', freq: 900, q: 0.8, dest: s.g });
      A.lfo(n.filter.frequency, 0.37, 300); s.cont = true;
      ctx.every(90, () => { if (Math.random() < 0.35) { const f = U.rand(500, 1100); A.tone(f, { glide: f * 1.8, glideTime: 0.04, dur: 0.04, release: 0.03, gain: 0.05, dest: s.g }); } });
    }
    function crickets(s, f = 4300) {
      const chirp = () => { for (let i = 0; i < 4; i++) A.tone(f, { when: i * 0.045, dur: 0.02, release: 0.015, gain: 0.03, dest: D(s) }); s.pulse = 0.8; ctx.after(U.rand(500, 900), chirp); };
      ctx.after(U.rand(100, 600), chirp);
    }
    function wind(s) {
      if (!A.ok) return;
      const n = A.noise('pink', { gain: 0.07, filter: 'lowpass', freq: 600, dest: s.g });
      A.lfo(n.gain.gain, 0.13, 0.05); A.lfo(n.filter.frequency, 0.21, 350); s.cont = true;
    }
    function hum(s, notes) {
      if (!A.ok) return;
      const v = mkVoice(ctx, B, s.g, { gain: 0.5 });
      let k = 0;
      const sing = () => { const m = notes[k % notes.length]; v.note(m, 0.02, 0.55, U.pick(['a', 'o', 'u']), 0.7); s.pulse = 1; k++; ctx.after(k % 4 === 0 ? 1400 : 650, sing); };
      ctx.after(400, sing);
    }
    function pad(s, notes, lp = 700) {
      if (!A.ok) return;
      const f = bq(ac, 'lowpass', lp, 0.6, s.g);
      notes.forEach((m, i) => { const o = A.osc('sawtooth', A.mtof(m), { gain: 0.018, detune: (i - 1) * 7, dest: f }); A.lfo(o.osc.detune, 0.1 + i * 0.03, 6); });
      A.lfo(f.frequency, 0.05, lp * 0.4); s.cont = true;
    }
    function rumble(s) {
      const boom = () => { A.thump({ freq: 70, to: 30, dur: 1.6, gain: 0.35, dest: D(s), click: false }); if (A.ok) A.click({ filter: 'lowpass', freq: 200, q: 0.5, dur: 1.2, gain: 0.2, noise: 'brown', dest: s.g }); s.pulse = 1; ctx.after(U.rand(5000, 8000), boom); };
      ctx.after(2500, boom);
    }
    function ball(s) {
      s.bounce = (strength) => { A.click({ freq: 900 + strength * 600, q: 2, dur: 0.05, gain: 0.25 * strength, dest: D(s) }); A.thump({ freq: 220, to: 120, dur: 0.12, gain: 0.25 * strength, dest: D(s), click: false }); s.pulse = 1; };
    }
    function jet(s) {
      if (!A.ok) return;
      const n = A.noise('white', { gain: 0.06, filter: 'bandpass', freq: 1200, q: 0.9, dest: s.g });
      const o = A.osc('sawtooth', 320, { gain: 0.02, dest: bq(ac, 'lowpass', 1800, 1, s.g) });
      s.cont = true; s.doppler = (k) => { setT(ac, o.osc.frequency, 320 * k, 0.05); setT(ac, n.filter.frequency, 1200 * k * k, 0.05); };
    }
    // ----- speaker layouts -----
    const deg = (d) => (d * Math.PI) / 180;
    const ring = (a, r, y = 0) => [Math.sin(deg(a)) * r, y, -Math.cos(deg(a)) * r];
    let speakers = [];
    const R0 = 4.4;
    if (mode === 'atmos' || mode === 'dtsx') {
      speakers = [0, -30, 30, -90, 90, -150, 150].map((a) => ({ p: ring(a, R0), top: false }));
      if (mode === 'atmos') speakers.push(...[-45, 45, -135, 135].map((a) => ({ p: ring(a, 2.6, 3.4), top: true })));
    } else if (mode === 'surround') {
      speakers = [['L', -30], ['C', 0], ['R', 30], ['Ls', -110], ['Rs', 110]].map(([n, a]) => ({ name: n, p: ring(a, R0), top: false }));
      speakers.push({ name: 'LFE', p: [1.4, -0.6, -R0 + 0.4], lfe: true });
    }
    // ----- mode setups -----
    let title = '';
    const parts = [];
    if (mode === 'atmos') {
      const r1 = addSrc({ name: '屋顶雨', pos: [0, 3.0, 0.3], color: [140, 190, 255], h: true, send: 0.3 }); rain(r1, 0.55);
      const hs = addSrc({ name: '直升机', pos: [3, 3.2, 0], color: [255, 200, 140], h: true }); heli(hs);
      hs.path = (t) => [Math.cos(t * 0.35) * 3.4, 3.2 + Math.sin(t * 0.7) * 0.4, Math.sin(t * 0.35) * 3.4];
      const b1 = addSrc({ name: '飞鸟', pos: [0, 2.4, -3], color: [180, 255, 200], h: true }); birds(b1, 1800, 2900);
      b1.path = (t) => { const k = (t * 0.12) % 1; return [Math.sin(k * TAU) * 1.5, 2.2 + Math.sin(k * Math.PI) * 1.6, lerp(-4.5, 4.5, k)]; };
      const st = addSrc({ name: '溪流', pos: ring(-55, 3.6), color: [110, 200, 255] }); stream(st);
      const bed = addSrc({ name: '底床', pos: ring(160, 4), color: [170, 150, 255], gain: 0.8 }); pad(bed, [50, 57, 62, 64], 600);
      title = '7.1.4';
      ui.seg(['5.1 平面', '全景声 · 含头顶'], 1, (i) => { state = i; ctx.caption(i ? '声音升到了头顶' : '所有声音被压回耳朵高度', 1600); });
    } else if (mode === 'dtsx') {
      const usr = addSrc({ name: '你的对象', pos: [2, 1, -2], color: [255, 170, 90], user: true }); jet(usr);
      const bl = addSrc({ name: '弹球', pos: [-2, 0, 1], color: [255, 230, 140] }); ball(bl);
      bl.vel = [1.6, 3.8, -1.1];
      const dr = addSrc({ name: '无人机', pos: [0, 1.8, 3], color: [255, 120, 160] }); heli(dr);
      dr.path = (t) => [Math.sin(t * 0.5) * 3.6, 1.6 + Math.sin(t * 1.3) * 0.5, Math.sin(t * 1.0) * 2.8];
      if (A.ok) dr.g.gain.value = 0.35;
      ui.seg(['声道式 · 固定音箱', '对象式 · 自由定位'], 1, (i) => { state = i; ctx.caption(i ? '声音成为可移动的“对象”' : '声音只能在音箱之间跳', 1600); });
    } else if (mode === 'surround') {
      const content = {
        L: (s) => birds(s, 2200, 2700), R: stream, C: (s) => hum(s, [62, 65, 69, 67, 65, 64, 62, 60]),
        Ls: (s) => crickets(s, 4400), Rs: wind, LFE: rumble,
      };
      speakers.forEach((sp) => {
        const s = addSrc({ name: sp.name, pos: sp.p.slice(), color: sp.lfe ? [255, 160, 120] : [120, 230, 200], spk: sp, send: 0.25 });
        content[sp.name](s); if (sp.name === 'Rs') { /* owl */ const hoot = () => { A.tone(380, { glide: 340, dur: 0.35, release: 0.2, gain: 0.08, dest: D(s) }); A.tone(380, { when: 0.55, glide: 330, dur: 0.6, release: 0.3, gain: 0.07, dest: D(s) }); s.pulse = 1; ctx.after(U.rand(4000, 7000), hoot); }; ctx.after(1800, hoot); }
        sp.src = s;
      });
      ui.seg(['立体声 2.0', '5.1 环绕'], 1, (i) => { state = i; ctx.caption(i ? '后方与中央也亮了' : '所有声音挤在前方两只音箱', 1600); });
    } else if (mode === 'envelop') {
      const N = 10;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU, el = (i % 3) * 0.6 - 0.3;
        const s = addSrc({ name: '', pos: [Math.sin(a) * 2.6, el * 2, -Math.cos(a) * 2.6], color: mix3(PAL.a, PAL.b, i / N), diffuse: true, gain: 0.9 });
        s.home = s.pos.slice(); s.ang = a; s.el = el;
        if (A.ok) {
          const n = A.noise(i % 2 ? 'pink' : 'brown', { gain: 0.05, filter: 'bandpass', freq: 300 + i * 260, q: 0.6, dest: s.g });
          A.lfo(n.gain.gain, 0.05 + i * 0.013, 0.035);
          ctx.every(120 + i * 23, () => { if (Math.random() < 0.18) { A.click({ freq: U.rand(1500, 5000), q: 2, dur: U.rand(0.01, 0.04), gain: U.rand(0.04, 0.12), dest: s.g }); s.pulse = 1; } });
        }
      }
      const p0 = addSrc({ name: '', pos: [0, 0.4, -2.5], color: [200, 170, 255], diffuse: true, gain: 0.8 }); pad(p0, [45, 52, 57, 59, 64], 500);
      p0.home = [0, 0.4, -2.5]; p0.ang = 0; p0.el = 0.1;
      ui.seg(['旁观 · 隔着窗', '包围 · 身在其中'], 1, (i) => { state = i; if (verb) setT(ac, verb.wetGain.gain, i ? 0.45 : 0.08, 0.3); ctx.caption(i ? '空间把你包住了' : '声音停在面前的窗里', 1600); });
    }
    // particles for envelop
    const parts3 = [];
    if (mode === 'envelop') for (let i = 0; i < 900; i++) { const u = Math.random() * TAU, v = Math.acos(U.rand(-0.6, 1)); parts3.push({ u, v, r: U.rand(2.2, 3.4), sp: U.rand(0.02, 0.08), fx: U.rand(-1, 1), fy: U.rand(-1, 1), k: Math.random() }); }

    // ----- interaction -----
    let dragging = false, lastX = 0;
    const usr = srcs.find((s) => s.user);
    ctx.on('down', (p) => { dragging = true; lastX = p.x; if (usr) moveUser(p); });
    ctx.on('move', (p) => { if (!dragging) return; if (usr) moveUser(p); else { dragYaw += (p.x - lastX) * 0.006; lastX = p.x; } });
    ctx.on('up', () => { dragging = false; });
    function moveUser(p) {
      // inverse-project pointer onto floor plane y=1 (approx, ignoring yaw/pitch nuance by sampling)
      let best = null, bd = 1e9;
      for (let ix = -12; ix <= 12; ix++) for (let iz = -12; iz <= 12; iz++) {
        const x = ix * 0.42, z = iz * 0.42; const q = proj(x, 1, z); const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < bd) { bd = d; best = [x, z]; }
      }
      if (best) { const r = Math.hypot(best[0], best[1]); const k = r > 5 ? 5 / r : 1; usr.target = [best[0] * k, 1 + Math.sin(ctx.t) * 0.3, best[1] * k]; usr.touched = ctx.t; }
    }
    function proj(x, y, z) {
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      const X = x * cy - z * sy, Z = x * sy + z * cy;
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      const Y2 = y * cp - Z * sp, Z2 = y * sp + Z * cp;
      const d = cam.dist - Z2, s = cam.f / Math.max(0.5, d);
      return { x: cam.cx + X * s, y: cam.cy - Y2 * s, s, d };
    }
    function nearestSpeaker(p) { let best = speakers[0], bd = 1e9; speakers.forEach((sp) => { if (sp.top) return; const d = (sp.p[0] - p[0]) ** 2 + (sp.p[2] - p[2]) ** 2; if (d < bd) { bd = d; best = sp; } }); return best; }

    // ----- frame -----
    let lastPosUpd = 0;
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h;
      B.update();
      blend += ((state ? 1 : 0) - blend) * Math.min(1, dt * 3);
      cam.cx = w * 0.56; cam.cy = h * (mode === 'surround' ? 0.5 : 0.52); cam.f = Math.min(w, h) * (mode === 'surround' ? 1.35 : mode === 'dtsx' ? 1.25 : 1.05);
      cam.yaw = dragYaw + (mode === 'surround' ? 0 : Math.sin(t * 0.12) * 0.35);
      // --- update source positions ---
      srcs.forEach((s) => {
        let p = s.path ? s.path(t) : s.p.slice();
        if (mode === 'atmos' && s.h) { const yy = lerp(0.05, p[1], blend); const r = Math.hypot(p[0], p[2]); const rr = lerp(Math.max(r, 3), r, blend); const k = r > 0.01 ? rr / r : 1; p = r > 0.01 ? [p[0] * k, yy, p[2] * k] : [0, yy, -lerp(3, 0, blend)]; }
        if (mode === 'dtsx') {
          if (s.user) {
            if (!s.target || t - (s.touched || -99) > 4) { const a = t * 0.6; s.target = [Math.sin(a) * 3.2, 1 + Math.sin(t * 0.9) * 0.6, Math.cos(a * 1.3) * 3.0]; }
            s.p = s.p.map((v, i) => v + (s.target[i] - v) * Math.min(1, dt * 4)); p = s.p.slice();
          }
          if (s.vel) { // bouncing ball
            s.vel[1] -= 9.8 * dt; s.p = s.p.map((v, i) => v + s.vel[i] * dt);
            if (s.p[1] < 0) { s.p[1] = 0; s.vel[1] = Math.abs(s.vel[1]) * 0.86; if (s.vel[1] < 3) s.vel[1] = U.rand(4, 6); s.bounce(clamp(s.vel[1] / 6, 0.3, 1)); }
            [0, 2].forEach((i) => { if (Math.abs(s.p[i]) > 4.2) { s.p[i] = Math.sign(s.p[i]) * 4.2; s.vel[i] *= -1; } });
            p = s.p.slice();
          }
          s.vis = p.slice();
          if (blend < 0.5) { const sp = nearestSpeaker(p); p = sp.p.slice(); s.snap = sp; } else s.snap = null;
        }
        if (mode === 'surround') { const sp = s.spk; let q = sp.p.slice(); if (!sp.lfe && blend < 0.999) { const tgt = sp.name === 'C' ? [0, 0, -R0] : sp.name === 'Ls' ? ring(-30, R0) : sp.name === 'Rs' ? ring(30, R0) : sp.p; if (sp.name === 'C') q = [lerp(0, sp.p[0], blend), 0, -R0 * 0.87]; else q = q.map((v, i) => lerp(tgt[i], v, blend)); } p = q; }
        if (mode === 'envelop') {
          const a = s.ang + t * 0.05, rr = 2.6;
          const enc = [Math.sin(a) * rr, s.el * 2.2 + Math.sin(t * 0.3 + s.ang) * 0.3, -Math.cos(a) * rr];
          const win = [Math.sin(s.ang * 3) * 0.9, 0.5 + s.el * 0.6, -6.5];
          p = enc.map((v, i) => lerp(win[i], v, blend));
        }
        s.cur = p;
        if (!s.vis) s.vis = p;
        if (mode !== 'dtsx') s.vis = p;
        if (s.trail && (mode === 'dtsx' || s.path)) { s.trail.push(s.vis.slice()); if (s.trail.length > 70) s.trail.shift(); }
        const L = s.m ? s.m() : 0; s.lvl = Math.max(L * 6, s.lvl * 0.9); s.pulse *= 0.92;
      });
      // doppler for jet
      if (usr && usr.doppler) { const r = Math.hypot(...usr.cur); const pr = usr.prevR ?? r; const vr = (r - pr) / Math.max(dt, 1e-3); usr.prevR = r; usr.dop = lerp(usr.dop || 1, clamp(1 - vr * 0.05, 0.75, 1.3), 0.15); usr.doppler(usr.dop); }
      if (A.ok && t - lastPosUpd > 0.03) { lastPosUpd = t; srcs.forEach((s) => setPos(ac, s.pan, s.cur[0], s.cur[1], s.cur[2], 0.05)); }

      // --- draw ---
      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
      // floor rings
      g.lineWidth = 1;
      for (let r = 1; r <= 6; r++) {
        g.beginPath();
        for (let i = 0; i <= 72; i++) { const a = (i / 72) * TAU; const q = proj(Math.cos(a) * r, 0, Math.sin(a) * r); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }
        g.strokeStyle = rgb(PAL.a, r === 4 ? 0.22 : 0.08); g.stroke();
      }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const q0 = proj(Math.cos(a) * 1, 0, Math.sin(a) * 1), q1 = proj(Math.cos(a) * 6, 0, Math.sin(a) * 6); g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.strokeStyle = rgb(PAL.a, 0.05); g.stroke(); }
      // dome
      if (mode === 'atmos' || mode === 'envelop') {
        const dA = mode === 'atmos' ? 0.16 * blend + 0.03 : 0.06;
        for (let k = 1; k <= 3; k++) { const el = (k / 4) * (Math.PI / 2), r = 4.6 * Math.cos(el), y = 4.6 * Math.sin(el); g.beginPath(); for (let i = 0; i <= 64; i++) { const a = (i / 64) * TAU; const q = proj(Math.cos(a) * r, y, Math.sin(a) * r); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.strokeStyle = rgb(PAL.b, dA); g.stroke(); }
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beginPath(); for (let k = 0; k <= 20; k++) { const el = (k / 20) * (Math.PI / 2); const q = proj(Math.cos(a) * 4.6 * Math.cos(el), 4.6 * Math.sin(el), Math.sin(a) * 4.6 * Math.cos(el)); k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.strokeStyle = rgb(PAL.b, dA * 0.8); g.stroke(); }
      }
      // collect drawables
      const items = [];
      speakers.forEach((sp) => items.push({ d: proj(...sp.p).d, draw: () => drawSpeaker(sp) }));
      items.push({ d: proj(0, 0.3, 0).d, draw: drawListener });
      srcs.forEach((s) => { if (!s.diffuse && !s.spk) items.push({ d: proj(...s.vis).d, draw: () => drawSrc(s) }); });
      items.sort((a, b) => b.d - a.d);
      // sound rays toward head (surround)
      if (mode === 'surround') srcs.forEach((s) => { const q = proj(...s.cur), o = proj(0, 0.3, 0); const e = clamp(s.lvl + s.pulse * 0.6, 0, 1.2); for (let k = 0; k < 3; k++) { const ph = (t * 0.7 + k / 3 + (s.name || '').length * 0.13) % 1; const x = lerp(q.x, o.x, ph), y = lerp(q.y, o.y, ph); glow(g, x, y, 10 + e * 22, s.color, (1 - ph) * e * 0.35); } });
      if (mode === 'envelop') drawParticles(t, dt, w, h);
      items.forEach((it) => it.draw());
      // envelop window frame
      if (mode === 'envelop' && blend < 0.98) { const a = 1 - blend; const c = [proj(-2.2, 1.9, -6.5), proj(2.2, 1.9, -6.5), proj(2.2, -0.6, -6.5), proj(-2.2, -0.6, -6.5)]; g.beginPath(); c.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.strokeStyle = `rgba(255,255,255,${0.35 * a})`; g.lineWidth = 1.5; g.stroke(); }
      // HUD
      const hudX = w - 24;
      label(g, { atmos: 'OBJECT AUDIO · 7.1.4 · HEIGHT', dtsx: 'OBJECT-BASED · DTS:X', surround: 'CHANNEL-BASED · 5.1', envelop: 'LISTENER ENVELOPMENT' }[mode], hudX, 130, rgb(PAL.a, 0.7), 11, 'right', 600);
      if (mode === 'atmos') label(g, state ? '顶层 4 声道 · 开' : '顶层 4 声道 · 关', hudX, 150, 'rgba(255,255,255,.5)', 12, 'right');
      if (mode === 'dtsx' && usr) { const p = usr.vis; label(g, `OBJ#01  x ${p[0].toFixed(1)}  y ${p[1].toFixed(1)}  z ${p[2].toFixed(1)}`, hudX, 150, 'rgba(255,220,180,.75)', 12, 'right'); }
      if (mode === 'envelop') { const env = blend; g.fillStyle = 'rgba(255,255,255,.12)'; rrect(g, hudX - 160, 146, 160, 6, 3); g.fill(); g.fillStyle = rgb(PAL.b, 0.9); rrect(g, hudX - 160, 146, 160 * (0.15 + env * 0.85), 6, 3); g.fill(); label(g, '包围度', hudX - 170, 149, 'rgba(255,255,255,.55)', 12, 'right'); }
      vignette(g, w, h, 0.55);
    });

    function drawListener() {
      const o = proj(0, 0.3, 0), s = o.s;
      const r = 0.42 * s;
      glow(g, o.x, o.y, r * 3, PAL.a, 0.12 + B.level * 1.5);
      const fr = proj(0, 0.3, -0.75), el = proj(-0.45, 0.3, 0), er = proj(0.45, 0.3, 0);
      g.strokeStyle = rgb(PAL.a, 0.55); g.lineWidth = 2; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(fr.x, fr.y); g.stroke();
      [el, er].forEach((q) => { g.fillStyle = 'rgba(160,170,200,.9)'; g.beginPath(); g.ellipse(q.x, q.y, r * 0.22, r * 0.34, 0, 0, TAU); g.fill(); });
      const hg = g.createRadialGradient(o.x - r * 0.3, o.y - r * 0.4, r * 0.1, o.x, o.y, r);
      hg.addColorStop(0, '#9aa3bd'); hg.addColorStop(1, '#2a2f40');
      g.fillStyle = hg; g.beginPath(); g.arc(o.x, o.y, r, 0, TAU); g.fill();
      label(g, '你', o.x, o.y + r + 14, 'rgba(255,255,255,.55)', 11);
    }
    function drawSpeaker(sp) {
      const q = proj(...sp.p), s = q.s, sz = (sp.lfe ? 0.5 : 0.36) * s;
      let on = 1, e = 0;
      if (mode === 'atmos' && sp.top) on = 0.25 + 0.75 * blend;
      if (mode === 'surround') { const s2 = sp.src; e = s2 ? clamp(s2.lvl + s2.pulse * 0.5, 0, 1.3) : 0; if (!sp.lfe && sp.name !== 'L' && sp.name !== 'R') on = 0.2 + 0.8 * blend; }
      if (mode === 'dtsx') { srcs.forEach((s2) => { if (s2.snap === sp) e = Math.max(e, 0.6 + s2.lvl); }); }
      if (mode === 'atmos') { const tops = srcs.filter((s2) => s2.h); let near = 0; tops.forEach((s2) => { const dd = Math.hypot(s2.cur[0] - sp.p[0], s2.cur[1] - sp.p[1], s2.cur[2] - sp.p[2]); near = Math.max(near, clamp(1 - dd / 4) * (s2.lvl + 0.2)); }); e = near; }
      if (sp.top && mode === 'atmos') { const f = proj(sp.p[0], 0, sp.p[2]); g.setLineDash([3, 4]); g.strokeStyle = rgb(PAL.b, 0.15 * on); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(f.x, f.y); g.stroke(); g.setLineDash([]); }
      glow(g, q.x, q.y, sz * (2.5 + e * 4), sp.lfe ? [255, 150, 110] : PAL.a, (0.15 + e * 0.6) * on);
      g.fillStyle = `rgba(20,24,34,${0.9 * on + 0.1})`; rrect(g, q.x - sz / 2, q.y - sz / 2, sz, sz * 1.2, sz * 0.2); g.fill();
      g.strokeStyle = rgb(PAL.a, 0.5 * on); g.lineWidth = 1; g.stroke();
      g.fillStyle = rgb(PAL.a, (0.3 + e * 0.7) * on); g.beginPath(); g.arc(q.x, q.y + sz * 0.15, sz * 0.28, 0, TAU); g.fill();
      if (sp.name) label(g, sp.name, q.x, q.y - sz * 1.1 - 6, `rgba(255,255,255,${0.35 + 0.4 * on})`, 11);
    }
    function drawSrc(s) {
      const q = proj(...s.vis), f = proj(s.vis[0], 0, s.vis[2]);
      const e = clamp(s.lvl + s.pulse * 0.6, 0, 1.4);
      // height stem
      if (s.vis[1] > 0.15) { g.strokeStyle = rgb(s.color, 0.25); g.setLineDash([2, 4]); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(f.x, f.y); g.stroke(); g.setLineDash([]); g.fillStyle = rgb(s.color, 0.2); g.beginPath(); g.ellipse(f.x, f.y, 10 * q.s / 50, 4 * q.s / 50, 0, 0, TAU); g.fill(); }
      // trail
      if (s.trail && s.trail.length > 2) { g.beginPath(); s.trail.forEach((p, i) => { const r = proj(...p); i ? g.lineTo(r.x, r.y) : g.moveTo(r.x, r.y); }); g.strokeStyle = rgb(s.color, 0.28); g.lineWidth = 1.5; g.stroke(); }
      if (s.name === '屋顶雨') { for (let i = 0; i < 26; i++) { const ph = (ctx.t * 1.6 + i * 0.137) % 1; const x = Math.sin(i * 12.9) * 1.8, z = Math.cos(i * 7.3) * 1.8; const a0 = proj(x, s.vis[1] - ph * 0.9 * blend - 0.05, z); g.fillStyle = rgb(s.color, 0.5 * (1 - ph)); g.fillRect(a0.x, a0.y, 1.2, 5); } }
      glow(g, q.x, q.y, q.s * (0.5 + e * 0.8), s.color, 0.35 + e * 0.5);
      g.fillStyle = rgb(mix3(s.color, [255, 255, 255], 0.6), 0.95); g.beginPath(); g.arc(q.x, q.y, Math.max(2.5, q.s * 0.07), 0, TAU); g.fill();
      if (s.pulse > 0.3) { g.strokeStyle = rgb(s.color, s.pulse * 0.5); g.lineWidth = 1.2; g.beginPath(); g.arc(q.x, q.y, q.s * (0.3 + (1 - s.pulse) * 0.8), 0, TAU); g.stroke(); }
      if (s.name) label(g, s.name, q.x, q.y - q.s * 0.28 - 10, rgb(mix3(s.color, [255, 255, 255], 0.5), 0.8), 12);
      if (s.snap) { const sq = proj(...s.snap.p); g.strokeStyle = rgb(s.color, 0.4); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(sq.x, sq.y); g.stroke(); g.setLineDash([]); }
    }
    function drawParticles(t, dt, w, h) {
      g.globalCompositeOperation = 'lighter';
      const lv = clamp(B.level * 6, 0, 1);
      for (const p of parts3) {
        p.u += p.sp * dt * (0.5 + lv);
        const enc = [Math.cos(p.u) * Math.sin(p.v) * p.r, Math.cos(p.v) * p.r * 0.8 + 0.6, Math.sin(p.u) * Math.sin(p.v) * p.r];
        const win = [p.fx * 2.1, 0.65 + p.fy * 1.2, -6.5 + Math.sin(p.u * 3) * 0.2];
        const P = enc.map((v, i) => lerp(win[i], v, blend));
        const q = proj(P[0], P[1], P[2]);
        const c = mix3(PAL.a, PAL.b, p.k);
        const s = Math.max(1.2, q.s * 0.05) * (0.7 + p.k * 0.8);
        g.fillStyle = rgb(c, 0.25 + lv * 0.5);
        g.beginPath(); g.arc(q.x, q.y, s, 0, TAU); g.fill();
        if (p.k > 0.93) glow(g, q.x, q.y, s * 9, c, 0.12 + lv * 0.3);
      }
      g.globalCompositeOperation = 'source-over';
    }
  });

  /* ====================================================================== */
  /* SCENE as_head — headphone listening around a top-down head               */
  /*   modes: spatial | track | binaural | dummy | extern                    */
  /* ====================================================================== */
  scene('as_head', (ctx) => {
    const mode = ctx.params.mode || 'spatial';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      spatial: { a: [120, 180, 255], b: [255, 170, 120], bg0: '#0d1730', bg1: '#020309' },
      track: { a: [130, 220, 255], b: [255, 210, 120], bg0: '#0b1a26', bg1: '#020407' },
      binaural: { a: [255, 190, 130], b: [140, 200, 255], bg0: '#1d140c', bg1: '#050302' },
      dummy: { a: [255, 110, 110], b: [230, 230, 240], bg0: '#1a1416', bg1: '#040304' },
      extern: { a: [170, 150, 255], b: [255, 200, 150], bg0: '#140f26', bg1: '#030207' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));
    let state = 1, blend = 1, yaw = 0, yawT = 0, lastTouch = -99;
    // buses
    let hrtfBus = null, stBus = null, verb = null, roomG = null;
    if (A.ok) {
      hrtfBus = gainN(ac, 1, B.input); stBus = gainN(ac, 1, B.input);
      verb = A.reverb(mode === 'extern' ? 1.6 : 1.2, 3.2, 1, B.input);
      roomG = gainN(ac, mode === 'extern' || mode === 'spatial' ? 0.22 : 0.08, verb);
      hrtfBus.connect(roomG);
    }
    const srcs = [];
    function addSrc(def) {
      const s = Object.assign({ pulse: 0, lvl: 0, ref: 0.6, gain: 1, rel: [0, 0, 0] }, def);
      s.world = s.pos.slice();
      if (A.ok) {
        s.g = gainN(ac, s.gain, null);
        s.prox = bq(ac, 'lowshelf', 180, 0.7, null, 0); s.g.connect(s.prox);
        s.p3 = panner3(ac, hrtfBus, s.ref); s.hG = gainN(ac, 1, s.p3); s.prox.connect(s.hG);
        s.sp = ac.createStereoPanner(); s.sp.connect(stBus); s.sG = gainN(ac, 0, s.sp); s.prox.connect(s.sG);
        s.m = B.meter(s.g);
      }
      srcs.push(s); return s;
    }
    const D = (s) => (A.ok ? s.g : null);
    // content
    function humLoop(s, notes, gap = 700) { if (!A.ok) return; const v = mkVoice(ctx, B, s.g, { gain: 0.55 }); let k = 0; const f = () => { v.note(notes[k % notes.length], 0.02, gap / 1000 * 0.8, U.pick(['a', 'o', 'u', 'm']), 0.75); s.pulse = 1; k++; ctx.after(k % notes.length === 0 ? gap * 2 : gap, f); }; ctx.after(300, f); }
    function guitarLoop(s, notes) { let k = 0; const f = () => { A.pluck(A.mtof(notes[k % notes.length]), { gain: 0.22, dur: 1.3, damp: 0.995, bright: 0.55, dest: D(s) }); s.pulse = 1; k++; ctx.after(k % 8 === 7 ? 520 : 260, f); }; ctx.after(150, f); }
    function shaker(s) { let k = 0; ctx.every(130, () => { const acc = k % 4 === 0; A.click({ filter: 'highpass', freq: 5000, q: 0.7, dur: acc ? 0.06 : 0.035, gain: acc ? 0.16 : 0.07, dest: D(s) }); if (acc) s.pulse = 0.8; k++; }); }
    function snip(s) { [0, 0.07].forEach((d, i) => { A.click({ when: d, freq: 5200 + i * 900, q: 9, dur: 0.025, gain: 0.32, dest: D(s) }); A.tone(6400 - i * 500, { when: d, dur: 0.008, release: 0.05, gain: 0.04, dest: D(s) }); }); s.pulse = 1; }
    function fly(s) {
      if (!A.ok) return;
      const f = bq(ac, 'bandpass', 800, 1.4, s.g);
      const o = A.osc('sawtooth', 205, { gain: 0.14, dest: f }); A.lfo(o.osc.frequency, 7, 12); A.lfo(f.frequency, 3.3, 350);
      const o2 = A.osc('square', 412, { gain: 0.03, dest: f }); A.lfo(o2.osc.frequency, 9, 20);
      s.buzz = o; s.cont = true;
    }
    function clipper(s) {
      if (!A.ok) return;
      const f = bq(ac, 'bandpass', 1800, 1.2, s.g);
      const o = A.osc('sawtooth', 118, { gain: 0.05, dest: f }); A.lfo(o.gain.gain, 0.4, 0.03);
      const n = A.noise('white', { gain: 0.012, filter: 'highpass', freq: 4000, dest: s.g }); A.lfo(n.gain.gain, 0.4, 0.01);
      s.cont = true;
    }
    // ---- setups ----
    let you = null;
    if (mode === 'spatial') {
      addSrc({ name: '人声', pos: [-0.9, 0, -1.6], color: [255, 190, 140] }); humLoop(srcs[0], [64, 67, 69, 67, 64, 62]);
      addSrc({ name: '吉他', pos: [1.7, 0, -0.4], color: [140, 200, 255] }); guitarLoop(srcs[1], [52, 59, 64, 67, 71, 67, 64, 59]);
      addSrc({ name: '沙锤', pos: [0.4, 0, 1.7], color: [200, 255, 170], gain: 0.9 }); shaker(srcs[2]);
      ui.seg(['普通立体声 · 挤在耳内', '空间音频 · 在身边'], 1, (i) => { state = i; ctx.caption(i ? '声音回到了身边的位置' : '声音缩回两耳之间', 1500); });
    } else if (mode === 'track') {
      addSrc({ name: '歌手', pos: [0, 0, -1.8], color: [255, 210, 130] }); humLoop(srcs[0], [62, 66, 69, 71, 69, 66], 650);
      addSrc({ name: '吉他', pos: [1.6, 0, -0.9], color: [130, 210, 255] }); guitarLoop(srcs[1], [50, 57, 62, 66, 69, 66, 62, 57]);
      ui.seg(['追踪 · 关', '头部追踪 · 开'], 1, (i) => { state = i; ctx.caption(i ? '转头，声音留在原地' : '转头，声音跟着头一起转', 1500); });
    } else if (mode === 'binaural') {
      you = addSrc({ name: '剪刀', pos: [0.35, 0, -0.1], color: [255, 200, 140], ref: 0.25 });
      ctx.every(620, () => { snip(you); if (Math.random() < 0.4) ctx.after(160, () => snip(you)); });
      const cl = addSrc({ name: '推子', pos: [-0.5, 0, 0.4], color: [150, 200, 255], ref: 0.25, gain: 0.8 }); clipper(cl);
      ui.seg(['普通立体声话筒', '双耳录音'], 1, (i) => { state = i; ctx.caption(i ? '前后、远近都回来了' : '只剩一条左右线', 1500); });
    } else if (mode === 'dummy') {
      you = addSrc({ name: '苍蝇', pos: [0.6, 0, -0.5], color: [255, 230, 160], ref: 0.18 }); fly(you);
      ui.seg(['单支话筒', '人头话筒'], 1, (i) => { state = i; ctx.caption(i ? '贴耳、绕耳，像在你头边' : '只是一只“在录音里”的苍蝇', 1500); });
    } else if (mode === 'extern') {
      you = addSrc({ name: '吉他手', pos: [-1.0, 0, -1.7], color: [255, 200, 150] });
      guitarLoop(you, [45, 52, 57, 60, 64, 60, 57, 52]);
      const v = addSrc({ name: '', pos: [-1.0, 0, -1.7], color: [255, 200, 150], hidden: true }); humLoop(v, [69, 72, 74, 72, 69, 67], 800);
      // early reflections (in head-out mode only)
      if (A.ok) {
        you.er = [];
        [[-2.6, -1.5, 0.011], [2.6, -1.2, 0.017], [-0.4, -3.4, 0.023], [0.8, 2.4, 0.029]].forEach(([x, z, d]) => {
          const dl = ac.createDelay(0.1); dl.delayTime.value = d; const p3 = panner3(ac, hrtfBus, 0.8); setPos(ac, p3, x, 0, z, 0.01);
          const eg = gainN(ac, 0.35, dl); dl.connect(bq(ac, 'lowpass', 4000, 0.7, p3)); you.g.connect(eg); v.g.connect(eg); you.er.push(eg);
        });
      }
      ui.seg(['头内 · 普通耳机', '头外 · 在房间里'], 1, (i) => { state = i; ctx.caption(i ? '声音走出了脑袋，落在房间里' : '声音像在脑袋正中间', 1500); });
    }
    // ---- interaction ----
    let drag = null;
    const SC = () => Math.min(C.w, C.h) * (mode === 'binaural' || mode === 'dummy' ? 0.42 : 0.17);
    const center = () => [C.w * 0.56, C.h * 0.5];
    const toScreen = (p) => { const [cx, cy] = center(), s = SC(); return [cx + p[0] * s, cy + p[2] * s]; };
    const toWorld = (x, y) => { const [cx, cy] = center(), s = SC(); return [(x - cx) / s, 0, (y - cy) / s]; };
    ctx.on('down', (p) => {
      lastTouch = ctx.t;
      if (mode === 'track') { drag = { yaw0: yawT, x0: p.x }; return; }
      let best = null, bd = 60 * 60;
      srcs.forEach((s) => { if (s.hidden) return; const q = toScreen(s.vis || s.world); const d = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2; if (d < bd) { bd = d; best = s; } });
      if (!best && (mode === 'binaural' || mode === 'dummy' || mode === 'extern')) best = you;
      if (best) { drag = { s: best }; moveTo(best, p); }
    });
    ctx.on('move', (p) => { if (!drag) return; lastTouch = ctx.t; if (drag.s) moveTo(drag.s, p); else yawT = clamp(drag.yaw0 + (p.x - drag.x0) * 0.008, -1.5, 1.5); });
    ctx.on('up', () => { drag = null; });
    function moveTo(s, p) {
      const w = toWorld(p.x, p.y); const r = Math.hypot(w[0], w[2]); const min = mode === 'binaural' || mode === 'dummy' ? 0.17 : 0.45; const max = mode === 'binaural' || mode === 'dummy' ? 1.0 : 2.6;
      const k = r < min ? min / Math.max(r, 1e-3) : r > max ? max / r : 1; s.world = [w[0] * k, 0, w[2] * k]; s.touched = ctx.t;
      if (mode === 'extern') srcs.forEach((o) => { if (o.hidden) o.world = s.world.slice(); });
    }
    // ---- wavefronts (binaural) ----
    const waves = [];
    // ---- frame ----
    let lastUpd = 0, lastWave = 0;
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update();
      blend += ((state ? 1 : 0) - blend) * Math.min(1, dt * 4);
      // auto motion
      if (mode === 'track') { if (!drag && t - lastTouch > 2.5) yawT = Math.sin(t * 0.6) * 1.0; yaw += (yawT - yaw) * Math.min(1, dt * 8); }
      if ((mode === 'binaural') && you && t - (you.touched || -99) > 3) { const a = t * 0.55; you.world = [Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36]; const cl = srcs[1]; const b = -t * 0.32 + 2; cl.world = [Math.sin(b) * 0.5, 0, -Math.cos(b) * 0.5]; }
      if (mode === 'dummy' && you && t - (you.touched || -99) > 3) { const a = t * 0.9 + Math.sin(t * 0.37) * 2; const r = 0.42 + 0.25 * Math.sin(t * 0.23) + 0.12 * Math.sin(t * 1.7); you.world = [Math.sin(a) * r, 0, -Math.cos(a) * r * 0.9]; }
      if (mode === 'extern' && you && t - (you.touched || -99) > 3) { you.world = [-1.0 + Math.sin(t * 0.2) * 0.3, 0, -1.7]; srcs[1].world = you.world.slice(); }
      // audio routing
      srcs.forEach((s) => {
        let rel = s.world.slice();
        if (mode === 'track') {
          // world fixed when tracking: relative = rotate(world, -yaw); off: relative = world
          const ang = yaw * blend, c = Math.cos(ang), sn = Math.sin(ang);
          rel = [s.world[0] * c + s.world[2] * sn, 0, -s.world[0] * sn + s.world[2] * c];
          // visual position: tracking on → world; off → rotate with head
          const c2 = Math.cos(yaw * (1 - blend)), s2 = Math.sin(yaw * (1 - blend));
          s.vis = [s.world[0] * c2 - s.world[2] * s2, 0, s.world[0] * s2 + s.world[2] * c2];
        } else s.vis = s.world.slice();
        if (mode === 'extern') { rel = [s.world[0], 0.1 + Math.sin(t * 0.7) * 0.03, s.world[2]]; }
        s.rel = rel;
        const L = s.m ? s.m() : 0; s.lvl = Math.max(L * 6, s.lvl * 0.9); s.pulse *= 0.9;
      });
      if (A.ok && t - lastUpd > 0.03) {
        lastUpd = t;
        srcs.forEach((s) => {
          setPos(ac, s.p3, s.rel[0], s.rel[1], s.rel[2], 0.04);
          let hrtf = blend, panV = clamp(s.rel[0] / 0.9, -1, 1);
          if (mode === 'dummy' || mode === 'extern') panV = 0; // mono / in-head
          if (mode === 'binaural') panV = clamp(s.rel[0] / 0.4, -1, 1);
          setT(ac, s.sG.gain, (1 - hrtf) * (mode === 'dummy' ? 0.55 : 0.9), 0.05); setT(ac, s.hG.gain, hrtf, 0.05);
          setT(ac, s.sp.pan, panV, 0.04);
          // proximity bass when very near an ear (dummy/binaural)
          if (mode === 'dummy' || mode === 'binaural') { const dE = Math.min(Math.hypot(s.rel[0] - 0.09, s.rel[2]), Math.hypot(s.rel[0] + 0.09, s.rel[2])); setT(ac, s.prox.gain, blend * clamp((0.35 - dE) / 0.2, 0, 1) * 9, 0.08); }
          if (s.er) s.er.forEach((e) => setT(ac, e.gain, 0.35 * blend, 0.1));
        });
        if (mode === 'extern' || mode === 'spatial') setT(ac, roomG.gain, 0.03 + 0.25 * blend, 0.1);
      }
      // binaural wavefronts
      if ((mode === 'binaural' || mode === 'dummy') && t - lastWave > (mode === 'dummy' ? 0.12 : 0.18)) { lastWave = t; srcs.forEach((s) => { if (s.lvl > 0.05 || s.pulse > 0.3) waves.push({ p: s.vis.slice(), t0: t, c: s.color }); }); }
      while (waves.length && t - waves[0].t0 > 1.4) waves.shift();

      // ---- draw ----
      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
      const [cx, cy] = center(), sc = SC();
      const R = mode === 'dummy' ? sc * 0.15 : mode === 'binaural' ? sc * 0.11 : Math.min(w, h) * 0.065;
      // floor grid / room
      if (mode === 'extern') drawRoom(cx, cy, sc, blend);
      else {
        g.lineWidth = 1;
        for (let r = 1; r <= 6; r++) { g.beginPath(); g.arc(cx, cy, r * sc * (mode === 'binaural' || mode === 'dummy' ? 0.2 : 0.5), 0, TAU); g.strokeStyle = rgb(PAL.a, 0.07); g.stroke(); }
        if (mode === 'track') { // fixed room marks (world)
          for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; const r0 = sc * 2.7; g.strokeStyle = rgb(PAL.a, i % 6 === 0 ? 0.4 : 0.12); g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * (r0 + (i % 6 === 0 ? 16 : 8)), cy - Math.cos(a) * (r0 + (i % 6 === 0 ? 16 : 8))); g.stroke(); }
          label(g, '房间 · 前', cx, cy - sc * 2.7 - 28, 'rgba(255,255,255,.4)', 11);
        }
      }
      // waves
      waves.forEach((wv) => { const q = toScreen(wv.p), age = t - wv.t0, r = age * sc * 1.1; g.strokeStyle = rgb(wv.c, 0.35 * (1 - age / 1.4)); g.lineWidth = 1.2; g.beginPath(); g.arc(q[0], q[1], r, 0, TAU); g.stroke(); });
      // in-head images (non-spatial modes)
      const inHead = 1 - blend;
      if (mode === 'spatial' || mode === 'binaural' || mode === 'dummy' || mode === 'extern') {
        srcs.forEach((s) => {
          if (s.hidden) return;
          const q = toScreen(s.vis);
          let ix = cx, iy = cy;
          if (mode === 'spatial' || mode === 'binaural') { ix = cx + clamp(s.vis[0] / (mode === 'binaural' ? 0.4 : 0.9), -1, 1) * R * 0.85; }
          if (inHead > 0.02) {
            g.setLineDash([3, 5]); g.strokeStyle = rgb(s.color, 0.3 * inHead); g.lineWidth = 1; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(ix, iy); g.stroke(); g.setLineDash([]);
          }
          s.img = [lerp(ix, q[0], blend), lerp(iy, q[1], blend)];
        });
      }
      // head
      const headOpt = { phones: mode === 'spatial' || mode === 'track' || mode === 'extern', pinna: mode === 'dummy' || mode === 'binaural', mics: mode === 'dummy' || mode === 'binaural', skin: mode === 'dummy' ? [150, 150, 160] : [70, 80, 104], micColor: mode === 'dummy' ? '#ff4d4d' : '#ffb070' };
      // audio-reactive waveform ring
      g.beginPath();
      for (let i = 0; i <= 128; i++) { const a = (i / 128) * TAU; const v = B.wave[(i * 8) % B.wave.length] || 0; const rr = R * 1.75 + v * R * 1.6; const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.strokeStyle = rgb(PAL.a, 0.28); g.lineWidth = 1.2; g.stroke();
      if (mode === 'dummy') drawRecorder(cx, cy, R, w, h);
      drawHead(g, cx, cy, R, mode === 'track' ? yaw : 0, headOpt);
      // in-head glow (draw over head)
      if (inHead > 0.02) {
        g.globalCompositeOperation = 'lighter';
        srcs.forEach((s) => { if (s.hidden || !s.img) return; glow(g, s.img[0], s.img[1], R * (0.5 + s.lvl * 1.5 + s.pulse * 0.3), s.color, (0.35 + s.lvl * 2) * inHead); });
        if (mode === 'extern') glow(g, cx, cy, R * (1 + B.level * 4), PAL.b, 0.35 * inHead);
        g.globalCompositeOperation = 'source-over';
      }
      // ITD / ILD readout (binaural/dummy)
      if (mode === 'binaural' || mode === 'dummy') drawEars(cx, cy, R, sc, t);
      // sources
      srcs.forEach((s) => {
        if (s.hidden) return;
        const q = toScreen(s.vis); const e = clamp(s.lvl * 1.4 + s.pulse * 0.5, 0, 1.5); const vis = mode === 'track' ? 1 : 0.25 + 0.75 * blend;
        glow(g, q[0], q[1], 26 + e * 50, s.color, (0.25 + e * 0.5) * vis);
        if (mode === 'dummy') drawFly(q[0], q[1], t);
        else if (mode === 'binaural' && s.name === '剪刀') drawScissors(q[0], q[1], t, s.pulse);
        else { g.fillStyle = rgb(mix3(s.color, [255, 255, 255], 0.55), 0.95 * vis + 0.05); g.beginPath(); g.arc(q[0], q[1], 6 + s.pulse * 3, 0, TAU); g.fill(); }
        if (s.name) label(g, s.name, q[0], q[1] - 26 - e * 6, rgb(mix3(s.color, [255, 255, 255], 0.5), 0.85), 12);
        if (mode === 'track' && blend > 0.5) { g.strokeStyle = rgb(s.color, 0.25); g.setLineDash([2, 5]); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0], q[1] + 30); g.stroke(); g.setLineDash([]); }
      });
      // labels
      const hx = w - 24;
      const tag = { spatial: blend > 0.5 ? 'HRTF + 房间线索 · 声音在头外' : '普通立体声 · 声像挤在两耳之间', track: `头部转角 ${Math.round(yaw * 57.3)}°  ·  ${state ? '声源锁定在房间' : '声源跟着头转'}`, binaural: blend > 0.5 ? '入耳话筒 · 时间差 + 音量差 + 耳廓滤波' : '两只普通话筒 · 只有左右', dummy: blend > 0.5 ? '● REC  人头话筒 · 耳廓内置拾音头' : '● REC  单支话筒', extern: blend > 0.5 ? '头外定位 · HRTF + 早期反射 + 混响' : '头内 · 干声直接灌进双耳' }[mode];
      label(g, tag, hx, 132, rgb(PAL.a, 0.8), 12, 'right', 500);
      vignette(g, w, h, 0.5);
    });
    function drawRoom(cx, cy, sc, k) {
      const rw = 3.0 * sc, rh = 2.3 * sc, x0 = cx - rw / 2 - sc * 0.2, y0 = cy - rh * 0.72;
      g.strokeStyle = rgb(PAL.a, 0.06 + 0.4 * k); g.lineWidth = 2; rrect(g, x0, y0, rw, rh, 6); g.stroke();
      g.fillStyle = rgb(PAL.a, 0.03 * k); g.fill();
      for (let i = 1; i < 10; i++) { g.strokeStyle = rgb(PAL.a, 0.04 * k); g.beginPath(); g.moveTo(x0 + (rw * i) / 10, y0); g.lineTo(x0 + (rw * i) / 10, y0 + rh); g.stroke(); }
      if (k > 0.05 && you) {
        const s = toScreen(you.vis), hd = [cx, cy];
        const pts = [[x0, s[1] + (hd[1] - s[1]) * 0.5], [x0 + rw, s[1] + (hd[1] - s[1]) * 0.6], [lerp(s[0], hd[0], 0.5), y0]];
        pts.forEach((p, i) => { const ph = (ctx.t * 0.8 + i * 0.3) % 1; g.strokeStyle = rgb(PAL.b, 0.22 * k); g.lineWidth = 1; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(p[0], p[1]); g.lineTo(hd[0], hd[1]); g.stroke(); const seg = ph < 0.5 ? [lerp(s[0], p[0], ph * 2), lerp(s[1], p[1], ph * 2)] : [lerp(p[0], hd[0], ph * 2 - 1), lerp(p[1], hd[1], ph * 2 - 1)]; glow(g, seg[0], seg[1], 10, PAL.b, 0.5 * k); });
        label(g, '房间反射', x0 + 10, y0 + 14, rgb(PAL.b, 0.5 * k), 11, 'left');
      }
    }
    function drawEars(cx, cy, R, sc, t) {
      const s = you; if (!s) return;
      const eL = [-R * 1.0, 0], eR = [R * 1.0, 0];
      const q = toScreen(s.vis); const dl = Math.hypot(q[0] - (cx + eL[0]), q[1] - cy), dr = Math.hypot(q[0] - (cx + eR[0]), q[1] - cy);
      const mL = dl / sc, mR = dr / sc; const itd = ((mR - mL) * 0.18 / 343) * 1000 * 4.2; // scaled to head size ~0.18m
      const ild = 20 * Math.log10(Math.max(mL, 0.02) / Math.max(mR, 0.02));
      const k = blend;
      const near = dl < dr ? 'L' : 'R';
      [[eL, 'L', dl], [eR, 'R', dr]].forEach(([e, n, d]) => { const lv = clamp(1 - d / (sc * 0.9)) * (0.3 + s.lvl * 3); glow(g, cx + e[0], cy + e[1], R * (0.4 + lv), PAL.a, lv * 0.7 * (0.4 + 0.6 * k)); });
      const hx = Math.min(C.w - 40, cx + sc * 1.1), hy = cy - sc * 0.25;
      g.textAlign = 'left';
      label(g, k > 0.5 ? `${near === 'L' ? '左' : '右'}耳先到  ${Math.abs(itd).toFixed(2)} ms` : '时间差  —', hx, hy, 'rgba(255,255,255,.75)', 13, 'right');
      label(g, k > 0.5 ? `${near === 'L' ? '右' : '左'}耳更轻  ${Math.abs(ild).toFixed(1)} dB` : '音量差  只有左右', hx, hy + 22, 'rgba(255,255,255,.55)', 13, 'right');
      if (mode === 'dummy') { const dE = Math.min(dl, dr) / sc; if (dE < 0.2 && k > 0.5) label(g, '贴耳！', q[0], q[1] + 34, rgb(PAL.a, 0.9), 14, 'center', 600); }
    }
    function drawRecorder(cx, cy, R, w, h) {
      // stand + cables + recorder box with L/R meters
      const bx = Math.min(w - 210, cx + R * 4.2), by = Math.min(h - 170, cy + R * 2.6);
      g.strokeStyle = 'rgba(200,200,210,.35)'; g.lineWidth = 2;
      [-1, 1].forEach((s) => { g.beginPath(); g.moveTo(cx + s * R * 1.0, cy + R * 0.1); g.bezierCurveTo(cx + s * R * 1.3, cy + R * 2.2, bx - 40, by + 20 + s * 8, bx, by + 30 + s * 8); g.stroke(); });
      g.fillStyle = 'rgba(14,14,18,.92)'; rrect(g, bx, by, 170, 74, 10); g.fill(); g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.stroke();
      const on = (Math.sin(ctx.t * 4) > -0.3);
      g.fillStyle = on ? '#ff4d4d' : '#552222'; g.beginPath(); g.arc(bx + 16, by + 16, 5, 0, TAU); g.fill();
      label(g, 'REC  双耳 L / R', bx + 28, by + 16, 'rgba(255,255,255,.7)', 11, 'left');
      const lr = [B.wl, B.wr].map((a) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] * a[i]; return clamp(Math.sqrt(s / (a.length / 4)) * 7); });
      lr.forEach((v, i) => { const y = by + 38 + i * 16; g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(bx + 28, y, 128, 7); const gr = g.createLinearGradient(bx + 28, 0, bx + 156, 0); gr.addColorStop(0, '#6fe3a0'); gr.addColorStop(0.7, '#ffd36b'); gr.addColorStop(1, '#ff5a5a'); g.fillStyle = gr; g.fillRect(bx + 28, y, 128 * v, 7); label(g, i ? 'R' : 'L', bx + 16, y + 4, 'rgba(255,255,255,.6)', 10); });
      // mannequin neck/stand shadow
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx, cy + R * 0.2, R * 1.5, R * 1.25, 0, 0, TAU); g.fill();
    }
    function drawFly(x, y, t) {
      g.save(); g.translate(x, y); g.rotate(Math.sin(t * 3) * 0.6);
      g.fillStyle = 'rgba(20,20,24,.95)'; g.beginPath(); g.ellipse(0, 0, 5, 8, 0, 0, TAU); g.fill();
      const fl = Math.sin(t * 90) * 0.5 + 0.5;
      g.fillStyle = `rgba(220,230,255,${0.25 + fl * 0.3})`; g.beginPath(); g.ellipse(-7, -3, 8, 4, -0.5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(7, -3, 8, 4, 0.5, 0, TAU); g.fill();
      g.fillStyle = '#ff9a6a'; g.beginPath(); g.arc(-2.5, -7, 2, 0, TAU); g.arc(2.5, -7, 2, 0, TAU); g.fill();
      g.restore();
    }
    function drawScissors(x, y, t, p) {
      g.save(); g.translate(x, y); g.rotate(-0.6);
      const o = 0.15 + (1 - p) * 0.25;
      g.strokeStyle = 'rgba(235,235,245,.95)'; g.lineWidth = 2.2;
      [-1, 1].forEach((s) => { g.save(); g.rotate(s * o); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -22); g.stroke(); g.beginPath(); g.arc(s * 3, 8, 4.5, 0, TAU); g.stroke(); g.restore(); });
      g.restore();
    }
  });

  /* ====================================================================== */
  /* SCENE as_stage — a band on a stage in front of you                       */
  /*   modes: stereo | stage | imaging                                        */
  /* ====================================================================== */
  scene('as_stage', (ctx) => {
    const mode = ctx.params.mode || 'stereo';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = { stereo: [120, 180, 255], stage: [255, 190, 110], imaging: [140, 255, 210] }[mode];
    const ui = mkUI(ctx, rgb(PAL));
    let state = 1, blend = 1;
    const verb = A.ok ? A.reverb(2.6, 2.6, 1, B.input) : null;
    const INST = [
      { id: 'voice', name: '人声', X: 0, Z: 3.0, color: [255, 200, 150] },
      { id: 'guitar', name: '吉他', X: -2.7, Z: 4.0, color: [150, 210, 255] },
      { id: 'keys', name: '电钢琴', X: 2.6, Z: 4.3, color: [200, 160, 255] },
      { id: 'bass', name: '贝斯', X: -1.3, Z: 6.0, color: [120, 255, 190] },
      { id: 'drums', name: '鼓组', X: 1.2, Z: 6.6, color: [255, 150, 130] },
    ];
    const dests = {};
    INST.forEach((s) => {
      s.lvl = 0; s.cx = s.X; s.cz = s.Z; s.homeX = s.X; s.homeZ = s.Z;
      if (!A.ok) return;
      s.in = gainN(ac, 1, null); dests[s.id] = s.in;
      s.lp = bq(ac, 'lowpass', 18000, 0.6, null); s.in.connect(s.lp);
      s.dry = gainN(ac, 1, null); s.lp.connect(s.dry);
      s.pan = ac.createStereoPanner(); s.dry.connect(s.pan); s.pan.connect(B.input);
      s.send = gainN(ac, 0.1, verb); s.lp.connect(s.send);
      // blur path (decorrelated, wobbling)
      s.blurG = gainN(ac, 0, null); s.lp.connect(s.blurG);
      const mg = ac.createChannelMerger(2);
      const dL = ac.createDelay(0.1), dR = ac.createDelay(0.1); dL.delayTime.value = 0.011; dR.delayTime.value = 0.023;
      s.blurG.connect(dL); s.blurG.connect(dR); dL.connect(mg, 0, 0); dR.connect(mg, 0, 1); mg.connect(B.input);
      A.lfo(dL.delayTime, 0.31 + Math.random() * 0.2, 0.004); A.lfo(dR.delayTime, 0.43 + Math.random() * 0.2, 0.005);
      s.m = B.meter(s.in);
    });
    if (!A.ok) INST.forEach((s) => (dests[s.id] = null));
    const band = mkBand(ctx, B, dests, { bpm: 90, vol: { voice: 0.9, guitar: 0.8, keys: 1, bass: 1, drums: 0.8 } });
    if (mode === 'stereo') ui.seg(['单声道', '立体声'], 1, (i) => { state = i; ctx.caption(i ? '乐器向左右铺开' : '所有乐器挤在正中间', 1400); });
    if (mode === 'stage') ui.seg(['扁平 · 窄', '宽 · 深 · 有空间'], 1, (i) => { state = i; ctx.caption(i ? '舞台变宽，也有了纵深' : '一切贴在一张平面上', 1400); });
    if (mode === 'imaging') ui.seg(['定位模糊', '定位精准'], 1, (i) => { state = i; ctx.caption(i ? '每件乐器钉在自己的位置' : '声像漂移、糊开', 1400); });
    // perspective
    const view = { cx: 0, hz: 0, f: 0, camH: 1.6 };
    const P2 = (X, Z, Y = 0) => [view.cx + (X * view.f) / Z, view.hz + ((view.camH - Y) * view.f) / Z];
    const fromScreen = (x, y, Y = 0) => { const Z = ((view.camH - Y) * view.f) / Math.max(1, y - view.hz); return [((x - view.cx) * Z) / view.f, Z]; };
    let drag = null;
    ctx.on('down', (p) => {
      let best = null, bd = 70 * 70;
      INST.forEach((s) => { const q = P2(s.cx, s.cz, 0.9); const d = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2; if (d < bd) { bd = d; best = s; } });
      drag = best;
    });
    ctx.on('move', (p) => {
      if (!drag) return;
      const [X, Z] = fromScreen(p.x, p.y, 0.9);
      drag.X = clamp(X, -4.2, 4.2); if (mode === 'stage') drag.Z = clamp(Z, 2.6, 8);
      drag.homeX = drag.X; drag.homeZ = drag.Z; drag.touched = true;
    });
    ctx.on('up', () => { drag = null; });
    const hitKey = { voice: 'voice', guitar: 'guitar', keys: 'keys', bass: 'bass', drums: 'drums' };
    let lastUpd = 0;
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update(); band.seq.pos();
      blend += ((state ? 1 : 0) - blend) * Math.min(1, dt * 4);
      view.cx = w * 0.55; view.hz = h * 0.3; view.f = Math.min(w * 0.75, h * 1.15) * 0.62;
      // derive current positions
      INST.forEach((s) => {
        let X = s.homeX, Z = s.homeZ;
        if (mode === 'stereo') X = s.homeX * blend;
        if (mode === 'stage') { X = s.homeX * lerp(0.18, 1, blend); Z = lerp(3.2, s.homeZ, blend); }
        if (mode === 'imaging') { const wob = 1 - blend; X = s.homeX + Math.sin(t * 0.7 + s.homeZ) * 1.2 * wob; }
        s.cx = X; s.cz = Z;
        const L = s.m ? s.m() : 0; s.lvl = Math.max(L * 5, s.lvl * 0.88);
        const hk = band.hits[hitKey[s.id]] || -9; s.pulse = Math.exp(-(t - hk) * 7);
      });
      if (A.ok && t - lastUpd > 0.04) {
        lastUpd = t;
        INST.forEach((s) => {
          const depth = clamp((s.cz - 2.6) / 5.4);
          setT(ac, s.pan.pan, clamp(s.cx / 4.2, -1, 1) * (mode === 'imaging' ? 1 : 1), 0.05);
          if (mode === 'stage') { setT(ac, s.lp.frequency, lerp(16000, 3500, depth * blend), 0.1); setT(ac, s.send.gain, lerp(0.04, 0.25 + depth * 0.6, blend), 0.1); setT(ac, s.dry.gain, lerp(1, 1 - depth * 0.55, blend), 0.1); }
          else if (mode === 'imaging') { setT(ac, s.dry.gain, lerp(0.25, 1, blend), 0.1); setT(ac, s.blurG.gain, (1 - blend) * 0.75, 0.1); setT(ac, s.send.gain, lerp(0.5, 0.06, blend), 0.1); }
          else { setT(ac, s.send.gain, 0.08, 0.1); }
        });
      }
      // ---- draw ----
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#05060c'); bg.addColorStop(0.35, '#0b0d18'); bg.addColorStop(1, '#030305');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      // stage outline
      const sw = mode === 'stage' ? lerp(1.1, 4.6, blend) : 4.6, zF = mode === 'stage' ? 2.6 : 2.6, zB = mode === 'stage' ? lerp(3.8, 8.2, blend) : 8.2;
      const c1 = P2(-sw, zF), c2 = P2(sw, zF), c3 = P2(sw, zB), c4 = P2(-sw, zB);
      const fg = g.createLinearGradient(0, c4[1], 0, c1[1]); fg.addColorStop(0, rgb(mix3(PAL, [0, 0, 0], 0.88), 1)); fg.addColorStop(1, rgb(mix3(PAL, [0, 0, 0], 0.75), 1));
      g.fillStyle = fg; g.beginPath(); g.moveTo(...c1); g.lineTo(...c2); g.lineTo(...c3); g.lineTo(...c4); g.closePath(); g.fill();
      g.strokeStyle = rgb(PAL, 0.35); g.lineWidth = 1.2; g.stroke();
      for (let i = 1; i < 8; i++) { const z = lerp(zF, zB, i / 8); const a = P2(-sw, z), b = P2(sw, z); g.strokeStyle = rgb(PAL, 0.07); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
      for (let i = -4; i <= 4; i++) { const a = P2((i / 4) * sw, zF), b = P2((i / 4) * sw, zB); g.strokeStyle = rgb(PAL, 0.05); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
      if (mode === 'stage') {
        label(g, `宽 ${(sw * 2).toFixed(1)} m`, (c3[0] + c4[0]) / 2, c4[1] - 14, rgb(PAL, 0.6), 12);
        label(g, `深 ${(zB - zF).toFixed(1)} m`, c3[0] + 34, (c2[1] + c3[1]) / 2, rgb(PAL, 0.6), 12, 'left');
      }
      if (mode === 'imaging' && blend > 0.3) { const a = P2(0, zF), b = P2(0, zB); g.setLineDash([4, 6]); g.strokeStyle = rgb(PAL, 0.35 * blend); g.beginPath(); g.moveTo(a[0], a[1] + 40); g.lineTo(b[0], b[1] - 60); g.stroke(); g.setLineDash([]); label(g, '中央', b[0], b[1] - 70, rgb(PAL, 0.6 * blend), 11); }
      // spotlights
      g.globalCompositeOperation = 'lighter';
      INST.slice().sort((a, b) => b.cz - a.cz).forEach((s) => {
        const top = P2(s.cx * 0.6, s.cz, 6), base = P2(s.cx, s.cz, 0); const e = clamp(s.lvl + s.pulse * 0.4, 0, 1.3);
        const cg = g.createLinearGradient(top[0], top[1], base[0], base[1]); cg.addColorStop(0, rgb(s.color, 0)); cg.addColorStop(1, rgb(s.color, 0.06 + e * 0.12));
        const bw = 0.9 * view.f / s.cz; g.fillStyle = cg; g.beginPath(); g.moveTo(top[0] - 3, top[1]); g.lineTo(top[0] + 3, top[1]); g.lineTo(base[0] + bw, base[1]); g.lineTo(base[0] - bw, base[1]); g.closePath(); g.fill();
        g.save(); g.translate(base[0], base[1]); g.scale(1, 0.25); glow(g, 0, 0, bw * 1.3, s.color, 0.15 + e * 0.3); g.restore();
      });
      g.globalCompositeOperation = 'source-over';
      // instruments
      INST.slice().sort((a, b) => b.cz - a.cz).forEach((s) => {
        const q = P2(s.cx, s.cz, 0.9), sz = view.f / s.cz; const e = clamp(s.lvl + s.pulse * 0.5, 0, 1.4);
        if (mode === 'imaging' && blend < 0.98) {
          const k = 1 - blend; g.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 6; i++) { const ox = Math.sin(t * 1.3 + i * 2.1 + s.cz) * sz * 0.9 * k, oy = Math.cos(t * 1.1 + i * 1.7) * sz * 0.25 * k; glow(g, q[0] + ox, q[1] + oy, sz * (0.6 + e * 0.5), s.color, 0.12 * k + e * 0.08); }
          g.globalCompositeOperation = 'source-over';
        }
        glow(g, q[0], q[1], sz * (0.35 + e * 0.55), s.color, 0.3 + e * 0.5);
        const core = mode === 'imaging' ? lerp(sz * 0.05, sz * 0.09, blend) : sz * 0.09;
        g.fillStyle = rgb(mix3(s.color, [255, 255, 255], 0.6), mode === 'imaging' ? 0.3 + 0.7 * blend : 1); g.beginPath(); g.arc(q[0], q[1], core * (1 + s.pulse * 0.3), 0, TAU); g.fill();
        if (mode === 'imaging' && blend > 0.4) { g.strokeStyle = rgb(s.color, 0.6 * blend); g.lineWidth = 1; const r = sz * 0.22; g.beginPath(); g.moveTo(q[0] - r * 1.6, q[1]); g.lineTo(q[0] - r * 0.6, q[1]); g.moveTo(q[0] + r * 0.6, q[1]); g.lineTo(q[0] + r * 1.6, q[1]); g.moveTo(q[0], q[1] - r * 1.6); g.lineTo(q[0], q[1] - r * 0.6); g.moveTo(q[0], q[1] + r * 0.6); g.lineTo(q[0], q[1] + r * 1.6); g.stroke(); g.beginPath(); g.arc(q[0], q[1], r, 0, TAU); g.stroke(); }
        label(g, s.name, q[0], q[1] - sz * 0.42 - 8, rgb(mix3(s.color, [255, 255, 255], 0.5), 0.85), Math.max(11, Math.min(14, sz * 0.12)));
      });
      // listener marker (bottom center)
      const lx = view.cx, ly = h - 46;
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(lx, ly, 6, 0, TAU); g.fill();
      label(g, '你在这里听', lx, ly - 18, 'rgba(255,255,255,.4)', 11);
      // L/R speakers hint
      if (mode === 'stereo') ['L', 'R'].forEach((n, i) => { const x = view.cx + (i ? 1 : -1) * Math.min(w * 0.36, 460), y = h * 0.62; g.fillStyle = 'rgba(20,24,34,.9)'; rrect(g, x - 16, y - 24, 32, 48, 6); g.fill(); g.strokeStyle = rgb(PAL, 0.4); g.stroke(); const lv = clamp((i ? rms(B.wr) : rms(B.wl)) * 6); glow(g, x, y + 6, 20 + lv * 40, PAL, 0.2 + lv * 0.6); g.fillStyle = rgb(PAL, 0.5 + lv * 0.5); g.beginPath(); g.arc(x, y + 6, 8, 0, TAU); g.fill(); label(g, n, x, y - 36, 'rgba(255,255,255,.6)', 12); });
      // vectorscope
      drawScope(w - 130, 230, 82);
      vignette(g, w, h, 0.5);
    });
    function rms(a) { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] * a[i]; return Math.sqrt(s / (a.length / 4)); }
    function drawScope(x, y, r) {
      g.fillStyle = 'rgba(6,8,14,.65)'; g.beginPath(); g.arc(x, y, r + 10, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.moveTo(x, y - r); g.lineTo(x, y + r); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
      g.fillStyle = rgb(PAL, 0.55);
      const L = B.wl, R = B.wr; const k = r * 2.2;
      for (let i = 0; i < L.length; i += 2) { const m = (L[i] + R[i]) * 0.707, sd = (R[i] - L[i]) * 0.707; const px = x + clamp(sd * k, -r, r), py = y - clamp(m * k, -r, r); g.fillRect(px, py, 1.6, 1.6); }
      label(g, '声像示波 · 竖线=单声道', x, y + r + 24, 'rgba(255,255,255,.4)', 11);
      label(g, 'L', x - r - 2, y - r * 0.75, 'rgba(255,255,255,.35)', 10); label(g, 'R', x + r + 2, y - r * 0.75, 'rgba(255,255,255,.35)', 10);
    }
  });

  /* ====================================================================== */
  /* SCENE as_room — room acoustics: correction (modes) & treatment (rays)   */
  /* ====================================================================== */
  scene('as_room', (ctx) => {
    const mode = ctx.params.mode || 'correct';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = mode === 'correct' ? [255, 170, 100] : [120, 220, 200];
    const ui = mkUI(ctx, rgb(PAL));
    let state = 1, blend = 1;
    const clock = clockOf(ctx);
    if (mode === 'correct') {
      // room modes: peaks at 55 & 110, null at 82
      const MODES = [{ f: 55, g: 13, q: 5, fix: 0 }, { f: 110, g: 7, q: 4, fix: 0 }, { f: 82, g: -11, q: 4, fix: -7 }, { f: 160, g: 4, q: 3, fix: 0 }];
      let eqIn = null; const eqs = [];
      if (A.ok) {
        eqIn = gainN(ac, 1, null); let head = eqIn;
        MODES.forEach((m) => { const b = bq(ac, 'peaking', m.f, m.q, null, m.g); head.connect(b); head = b; eqs.push(b); });
        head.connect(B.input);
      }
      const kit = mkKit(A, eqIn);
      const BASS = [45, 45, 52, 45, 48, 48, 40, 43]; // A1 A1 E2 A1 C2 C2 E1 G1
      let noteF = 0, noteT = -9;
      const seq = mkSeq(ctx, {
        bpm: 96, spb: 4, steps: 32,
        onStep(st, w) {
          const s = st % 16;
          if (s === 0 || s === 8 || s === 11) kit.kick(w, 0.6);
          if (s === 4 || s === 12) kit.snare(w, 0.6);
          if (s % 2 === 0) kit.hat(w, 0.6);
          if (st % 4 === 0) { const m = BASS[(st / 4) | 0]; kit.bass(w, m, 0.38, 1.25, 0.7); }
        },
        onVisual(st) { if (st % 4 === 0) { noteF = A.mtof(BASS[(st / 4) | 0]); noteT = ctx.t; } },
      });
      ui.seg(['未校正 · 房间轰鸣', '房间校正 · 开'], 1, (i) => { state = i; ctx.caption(i ? '轰鸣收住了，低音变清楚' : '某几个低音“嗡”地鼓起来', 1500); });
      const resp = (f, k) => { // dB response of room (+ correction k)
        let db = 0; MODES.forEach((m) => { const gg = lerp(m.g, m.fix, k); const x = Math.log2(f / m.f) * m.q * 1.4; db += gg / (1 + x * x); }); return db;
      };
      let lastUpd = 0;
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); seq.pos();
        blend += ((state ? 1 : 0) - blend) * Math.min(1, dt * 3);
        if (A.ok && t - lastUpd > 0.05) { lastUpd = t; eqs.forEach((b, i) => setT(ac, b.gain, lerp(MODES[i].g, MODES[i].fix, blend), 0.08)); }
        backdrop(g, w, h, '#1a1208', '#030202', 0.5, 0.4);
        // --- room with standing wave ---
        const rx = Math.max(60, w * 0.07), ry = h * 0.2, rw = Math.min(w * 0.36, 460), rh = Math.min(h * 0.36, 300);
        const boom = clamp(B.band(30, 130) * 1.6) * lerp(1, 0.35, blend);
        const cols = 34, rows = Math.round(cols * rh / rw);
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const u = (i + 0.5) / cols, v = (j + 0.5) / rows;
          const m = Math.abs(Math.cos(Math.PI * u * 2) * Math.cos(Math.PI * v)) * Math.abs(Math.sin(t * 9));
          const a = m * boom; const c = mix3([40, 30, 20], [255, 120, 60], a);
          g.fillStyle = rgb(c, 0.25 + a * 0.6); g.fillRect(rx + (i * rw) / cols, ry + (j * rh) / rows, rw / cols + 0.5, rh / rows + 0.5);
        }
        g.strokeStyle = rgb(PAL, 0.5); g.lineWidth = 2; g.strokeRect(rx, ry, rw, rh);
        // speakers + listener
        [[0.25, 0.12], [0.75, 0.12]].forEach(([u, v]) => { g.fillStyle = '#121218'; rrect(g, rx + u * rw - 12, ry + v * rh - 9, 24, 18, 4); g.fill(); g.strokeStyle = rgb(PAL, 0.6); g.lineWidth = 1; g.stroke(); });
        g.fillStyle = '#ddd'; g.beginPath(); g.arc(rx + rw * 0.5, ry + rh * 0.72, 7, 0, TAU); g.fill();
        label(g, '聆听位', rx + rw * 0.5, ry + rh * 0.72 + 18, 'rgba(255,255,255,.6)', 11);
        label(g, '房间驻波（低频模式）', rx, ry - 14, rgb(PAL, 0.7), 12, 'left');
        // --- frequency response graph ---
        const gx = Math.max(rx + rw + 60, w * 0.5), gw = w - gx - 60, gy = h * 0.2, gh = Math.min(h * 0.42, 340);
        g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, gx - 16, gy - 30, gw + 32, gh + 64, 14); g.fill();
        const fx = (f) => gx + (Math.log(f / 20) / Math.log(400 / 20)) * gw;
        const dy = (db) => gy + gh / 2 - (db / 18) * (gh / 2);
        g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
        [20, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400].forEach((f) => { g.beginPath(); g.moveTo(fx(f), gy); g.lineTo(fx(f), gy + gh); g.stroke(); label(g, f + '', fx(f), gy + gh + 14, 'rgba(255,255,255,.35)', 10); });
        [-12, -6, 0, 6, 12].forEach((d) => { g.beginPath(); g.moveTo(gx, dy(d)); g.lineTo(gx + gw, dy(d)); g.stroke(); label(g, (d > 0 ? '+' : '') + d, gx - 6, dy(d), 'rgba(255,255,255,.3)', 10, 'right'); });
        // live spectrum fill
        g.beginPath(); g.moveTo(gx, gy + gh);
        for (let i = 0; i <= 80; i++) { const f = 20 * Math.pow(20, i / 80); const bin = Math.round(f / B.binHz); const v = (B.freq[bin] || 0) / 255; g.lineTo(fx(f), gy + gh - v * gh * 0.9); }
        g.lineTo(gx + gw, gy + gh); g.closePath(); g.fillStyle = rgb(PAL, 0.12); g.fill();
        // curves
        const curve = (fn, col, lw, dash) => { g.beginPath(); for (let i = 0; i <= 160; i++) { const f = 20 * Math.pow(20, i / 160); const y = dy(fn(f)); i ? g.lineTo(fx(f), y) : g.moveTo(fx(f), y); } g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
        curve((f) => resp(f, 0), 'rgba(255,110,80,.35)', 1.5, [4, 4]);
        if (blend > 0.02) curve((f) => resp(f, 1) - resp(f, 0), `rgba(140,200,255,${0.5 * blend})`, 1.2, [2, 4]);
        curve((f) => resp(f, blend), rgb(mix3([255, 110, 80], [255, 230, 160], blend), 1), 2.5);
        // current bass note
        const age = t - noteT; if (noteF) { const x = fx(noteF), y = dy(resp(noteF, blend)); glow(g, x, y, 18 + Math.exp(-age * 3) * 30, [255, 230, 160], 0.5 * Math.exp(-age * 2) + 0.15); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); label(g, `${noteF.toFixed(0)} Hz`, x, y - 18, 'rgba(255,255,255,.8)', 11); }
        label(g, '低频频响 · 聆听位', gx, gy - 14, rgb(PAL, 0.75), 12, 'left');
        label(g, '— — 原房间    ··· 校正曲线    —— 结果', gx + gw, gy - 14, 'rgba(255,255,255,.45)', 11, 'right');
        if (blend > 0.6) label(g, '82 Hz 的凹陷只能部分补回：校正并非一键完美', gx + gw / 2, gy + gh + 36, 'rgba(255,255,255,.5)', 12);
        vignette(g, w, h, 0.5);
      });
      return;
    }
    /* ---------- treatment: ray-traced reflections ---------- */
    const CFG = [
      { name: '未处理', rt: 2.6, keep: 0.9, flutter: 0.35, verb: 0.65, lp: 18000 },
      { name: '适度处理', rt: 0.6, keep: 0.45, flutter: 0, verb: 0.16, lp: 16000 },
      { name: '过度吸声', rt: 0.15, keep: 0.12, flutter: 0, verb: 0.015, lp: 6500 },
    ];
    let cfg = 1;
    let pre = null, verbs = [], flut = null, dry = null;
    if (A.ok) {
      pre = gainN(ac, 1, null);
      const lp = bq(ac, 'lowpass', 16000, 0.7, B.input); dry = lp; pre.connect(lp);
      verbs = [A.reverb(3.0, 2.2, 0.65, B.input), A.reverb(0.9, 3, 0, B.input), A.reverb(0.3, 4, 0, B.input)];
      verbs.forEach((v) => pre.connect(v));
      flut = A.delay(0.043, 0.62, 0.35, B.input); pre.connect(flut);
      const fl = bq(ac, 'highpass', 900, 0.7, null); flut.delayNode.disconnect(); flut.delayNode.connect(fl); fl.connect(flut.feedback); fl.connect(flut.wetGain);
    }
    const voice = mkVoice(ctx, B, pre, { gain: 0.8 });
    const rays = [];
    const room = { x: 0, y: 0, w: 0, h: 0 };
    let src = [0.3, 0.45], lis = [0.7, 0.55];
    function apply() {
      const c = CFG[cfg]; if (!A.ok) return;
      verbs.forEach((v, i) => setT(ac, v.wetGain.gain, i === cfg ? c.verb : 0, 0.15));
      setT(ac, flut.wetGain.gain, c.flutter, 0.1); setT(ac, flut.feedback.gain, c.flutter ? 0.62 : 0, 0.1); setT(ac, dry.frequency, c.lp, 0.1);
    }
    apply();
    ui.seg(CFG.map((c) => c.name), 1, (i) => { cfg = i; apply(); ctx.caption(['回声拖尾、嗡嗡作响', '反射被驯服，清楚又自然', '太干太闷：越安静并非越好'][i], 1700); clap(); });
    let lastClap = -9;
    function clap() {
      A.click({ filter: 'bandpass', freq: 1500, q: 0.9, dur: 0.05, gain: 0.7, dest: pre }); A.click({ when: 0.008, filter: 'highpass', freq: 2500, q: 0.6, dur: 0.03, gain: 0.4, dest: pre });
      lastClap = ctx.t; emit();
    }
    function emit() {
      rays.length = Math.min(rays.length, 200);
      for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU + Math.random() * 0.03; rays.push({ x: src[0], y: src[1], vx: Math.cos(a), vy: Math.sin(a), e: 1, pts: [[src[0], src[1]]] }); }
    }
    function speak() { const sy = [[64, 'e'], [62, 'o'], [67, 'a'], [65, 'i'], [64, 'u']]; sy.forEach((s, i) => voice.note(s[0], i * 0.2, 0.15, s[1], 0.9)); emit(); }
    ctx.on('down', (p) => { const u = (p.x - room.x) / room.w, v = (p.y - room.y) / room.h; if (u > 0.05 && u < 0.95 && v > 0.05 && v < 0.95) src = [u, v]; clap(); });
    let k = 0; ctx.every(2300, () => { k++ % 2 ? speak() : clap(); });
    ctx.after(400, clap);
    const hist = new Float32Array(240); let hi = 0;
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update();
      hist[hi++ % hist.length] = B.level;
      backdrop(g, w, h, '#0a1a1a', '#020404', 0.55, 0.45);
      room.w = Math.min(w * 0.5, 640); room.h = Math.min(h * 0.5, room.w * 0.62); room.x = w * 0.57 - room.w / 2; room.y = h * 0.47 - room.h / 2;
      const c = CFG[cfg];
      // walls
      g.fillStyle = 'rgba(255,255,255,.02)'; g.fillRect(room.x, room.y, room.w, room.h);
      g.strokeStyle = 'rgba(200,230,230,.5)'; g.lineWidth = 3; g.strokeRect(room.x, room.y, room.w, room.h);
      // panels
      if (cfg >= 1) {
        const panel = (x, y, ww, hh, col) => { g.fillStyle = col; rrect(g, x, y, ww, hh, 3); g.fill(); };
        const pc = cfg === 2 ? 'rgba(90,110,120,.95)' : 'rgba(70,150,140,.9)';
        const n = cfg === 2 ? 9 : 3;
        for (let i = 0; i < n; i++) { const u = cfg === 2 ? (i + 0.5) / n : [0.3, 0.5, 0.7][i]; panel(room.x + u * room.w - 22, room.y - 4, 44, 10, pc); panel(room.x + u * room.w - 22, room.y + room.h - 6, 44, 10, pc); }
        for (let i = 0; i < (cfg === 2 ? 5 : 2); i++) { const v = cfg === 2 ? (i + 0.5) / 5 : [0.35, 0.65][i]; panel(room.x - 4, room.y + v * room.h - 22, 10, 44, pc); }
        if (cfg === 1) for (let i = 0; i < 6; i++) { const yy = room.y + room.h * 0.25 + i * room.h * 0.09; g.fillStyle = 'rgba(200,170,120,.85)'; g.fillRect(room.x + room.w - 6 - (i % 3) * 4, yy, 6 + (i % 3) * 4, room.h * 0.07); }
        else for (let i = 0; i < 5; i++) panel(room.x + room.w - 6, room.y + ((i + 0.5) / 5) * room.h - 22, 10, 44, pc);
        if (cfg === 1) label(g, '扩散体', room.x + room.w + 14, room.y + room.h * 0.5, 'rgba(220,190,140,.6)', 11, 'left');
        label(g, '吸声板', room.x + room.w * 0.5, room.y - 16, 'rgba(140,220,210,.6)', 11);
      }
      // rays
      const sp = 0.55 * dt * 1.0;
      g.globalCompositeOperation = 'lighter';
      for (let i = rays.length - 1; i >= 0; i--) {
        const r = rays[i];
        for (let s = 0; s < 3; s++) {
          r.x += r.vx * sp / 3; r.y += r.vy * sp / 3 * (room.w / room.h);
          let hit = 0;
          if (r.x < 0) { r.x = 0; r.vx *= -1; hit = 'L'; } if (r.x > 1) { r.x = 1; r.vx *= -1; hit = 'R'; }
          if (r.y < 0) { r.y = 0; r.vy *= -1; hit = 'T'; } if (r.y > 1) { r.y = 1; r.vy *= -1; hit = 'B'; }
          if (hit) {
            let keep = c.keep;
            if (cfg === 1 && hit === 'R' && r.y > 0.25 && r.y < 0.8) { keep = 0.8; const a = Math.atan2(r.vy, r.vx) + U.rand(-0.9, 0.9); r.vx = Math.cos(a); r.vy = Math.sin(a); if (r.vx > 0) r.vx *= -1; }
            if (cfg === 0) keep = 0.93;
            r.e *= keep; r.pts.push([r.x, r.y]); if (r.pts.length > 6) r.pts.shift();
          }
        }
        r.e *= Math.pow(cfg === 0 ? 0.985 : cfg === 1 ? 0.95 : 0.9, dt * 60);
        if (r.e < 0.02) { rays.splice(i, 1); continue; }
        const pts = r.pts.concat([[r.x, r.y]]);
        g.beginPath(); pts.forEach((p, j) => { const x = room.x + p[0] * room.w, y = room.y + p[1] * room.h; j ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.strokeStyle = rgb(PAL, r.e * 0.28); g.lineWidth = 1; g.stroke();
        g.fillStyle = rgb([220, 255, 245], r.e * 0.8); g.fillRect(room.x + r.x * room.w - 1, room.y + r.y * room.h - 1, 2, 2);
      }
      g.globalCompositeOperation = 'source-over';
      // source & listener
      const sx = room.x + src[0] * room.w, sy = room.y + src[1] * room.h; const ce = Math.exp(-(t - lastClap) * 5);
      glow(g, sx, sy, 30 + ce * 50, PAL, 0.4 + ce * 0.5); g.fillStyle = '#fff'; g.beginPath(); g.arc(sx, sy, 6, 0, TAU); g.fill(); label(g, '声源', sx, sy - 20, 'rgba(255,255,255,.7)', 11);
      const lx = room.x + lis[0] * room.w, ly = room.y + lis[1] * room.h; drawHead(g, lx, ly, 13, -Math.PI / 2 - 0.3, {}); label(g, '你', lx, ly + 26, 'rgba(255,255,255,.6)', 11);
      // decay panel
      const px = w - 250, py = 140, pw = 210, ph = 90;
      g.fillStyle = 'rgba(0,0,0,.4)'; rrect(g, px - 10, py - 26, pw + 20, ph + 50, 12); g.fill();
      g.beginPath(); for (let i = 0; i < hist.length; i++) { const v = hist[(hi + i) % hist.length]; const y = py + ph - clamp(v * 5) * ph; const x = px + (i / hist.length) * pw; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.strokeStyle = rgb(PAL, 0.8); g.lineWidth = 1.5; g.stroke();
      label(g, '声能衰减', px, py - 12, 'rgba(255,255,255,.55)', 11, 'left');
      label(g, `混响时间 ≈ ${c.rt} s`, px + pw, py - 12, rgb(PAL, 0.9), 12, 'right', 600);
      label(g, ['刺耳反射 · 颤动回声', '清晰 · 仍有自然空间', '死寂 · 发闷'][cfg], px + pw / 2, py + ph + 14, 'rgba(255,255,255,.5)', 11);
      vignette(g, w, h, 0.5);
    });
  });

  /* ====================================================================== */
  /* SCENE as_ambi — S136 Ambisonics spherical-harmonic soundfield          */
  /* ====================================================================== */
  scene('as_ambi', (ctx) => {
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = { a: [110, 215, 255], b: [185, 145, 255], c: [255, 195, 115], d: [120, 240, 190] };
    const ui = mkUI(ctx, rgb(PAL.a));
    let hoa = 1, blend = 1, yaw = 0, pitch = 0.22, tYaw = 0, tPitch = 0.22, dragging = false, lx = 0, ly = 0, lastTouch = -99;
    let verb = null, omniBus = null;
    if (A.ok) {
      verb = A.reverb(2.1, 3.0, 0.22, B.input);
      omniBus = gainN(ac, 0.08, B.input);
    }
    const srcs = [];
    function addSrc(def) {
      const s = Object.assign({ pulse: 0, lvl: 0, rel: def.pos.slice() }, def);
      if (A.ok) {
        s.g = gainN(ac, def.gain ?? 0.9, null);
        s.p3 = panner3(ac, B.input, 1.1);
        s.hG = gainN(ac, 1, s.p3); s.g.connect(s.hG);
        s.oG = gainN(ac, 0.08, omniBus); s.g.connect(s.oG);
        if (verb) { s.vG = gainN(ac, 0.28, verb); s.g.connect(s.vG); }
        s.m = B.meter(s.g);
      }
      srcs.push(s); return s;
    }
    const D = (s) => (A.ok ? s.g : null);
    // 5 sound sources distributed over the full sphere
    const sChime = addSrc({ name: '风铃·上北', pos: [0.0, 1.9, -2.1], color: PAL.c });
    const sGuit = addSrc({ name: '吉他·正东', pos: [2.7, 0.25, 0.2], color: PAL.a });
    const sVoice = addSrc({ name: '吟唱·正西', pos: [-2.6, 0.35, -0.3], color: PAL.b });
    const sBrook = addSrc({ name: '溪水·南下', pos: [0.3, -1.35, 2.4], color: PAL.d, gain: 0.75 });
    const sWood = addSrc({ name: '木鱼·东北', pos: [1.75, 0.75, -1.9], color: [255, 145, 165] });

    // chime loop
    const chimeScale = [74, 76, 79, 81, 86, 88];
    const playChime = () => {
      const f = A.mtof(U.pick(chimeScale));
      A.tone(f, { dur: 0.02, release: 2.3, gain: 0.09, dest: D(sChime) });
      A.tone(f * 2.75, { dur: 0.01, release: 0.7, gain: 0.02, dest: D(sChime) });
      sChime.pulse = 1; ctx.after(U.rand(900, 1900), playChime);
    };
    ctx.after(250, playChime);
    // guitar arpeggio
    const gNotes = [50, 57, 62, 64, 69, 64, 62, 57]; let gi = 0;
    ctx.every(320, () => { A.pluck(A.mtof(gNotes[gi++ % gNotes.length]), { gain: 0.16, dur: 1.1, damp: 0.995, bright: 0.6, dest: D(sGuit) }); sGuit.pulse = 0.85; });
    // soft hum voice
    if (A.ok) {
      const vv = mkVoice(ctx, B, sVoice.g, { gain: 0.52 });
      const vNotes = [62, 64, 67, 69, 67, 64]; let vi = 0;
      const sing = () => { vv.note(vNotes[vi % vNotes.length], 0.02, 0.72, U.pick(['a', 'o', 'u']), 0.75); sVoice.pulse = 1; vi++; ctx.after(vi % 6 === 0 ? 1500 : 820, sing); };
      ctx.after(500, sing);
      const brk = A.noise('pink', { gain: 0.06, filter: 'bandpass', freq: 950, q: 0.9, dest: sBrook.g });
      A.lfo(brk.filter.frequency, 0.31, 320);
    }
    // wooden click rhythm
    let wi = 0;
    ctx.every(420, () => {
      const acc = wi++ % 4 === 0;
      A.tone(acc ? 1180 : 880, { dur: 0.012, release: 0.08, gain: acc ? 0.16 : 0.09, dest: D(sWood) });
      A.click({ freq: acc ? 2200 : 1600, q: 6, dur: 0.02, gain: acc ? 0.12 : 0.06, dest: D(sWood) });
      sWood.pulse = acc ? 1 : 0.55;
    });

    ui.seg(['一阶 FOA (W·X·Y·Z)', '高阶 HOA (聚焦)'], 1, (i) => {
      hoa = i;
      ctx.caption(i ? '高阶球谐编码：方向更锐利' : '一阶 4 通道：整圈声场更柔散', 1600);
    });
    ui.button('归正视角', () => { tYaw = 0; tPitch = 0.22; lastTouch = ctx.t; });

    ctx.on('down', (p) => { dragging = true; lx = p.x; ly = p.y; lastTouch = ctx.t; });
    ctx.on('move', (p) => {
      if (!dragging) return;
      tYaw += (p.x - lx) * 0.008; tPitch = clamp(tPitch + (p.y - ly) * 0.006, -0.95, 0.95);
      lx = p.x; ly = p.y; lastTouch = ctx.t;
    });
    ctx.on('up', () => { dragging = false; });

    // rotate world vector into listener frame (inverse yaw, pitch)
    function rotInv(p, yw, pt) {
      const cy = Math.cos(yw), sy = Math.sin(yw);
      const x1 = p[0] * cy + p[2] * sy, z1 = -p[0] * sy + p[2] * cy;
      const cp = Math.cos(pt), sp = Math.sin(pt);
      const y2 = p[1] * cp - z1 * sp, z2 = p[1] * sp + z1 * cp;
      return [x1, y2, z2];
    }

    let lastUpd = 0;
    const bfmt = { w: 0, x: 0, y: 0, z: 0 };
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update();
      blend += (hoa - blend) * Math.min(1, dt * 3.5);
      if (!dragging && t - lastTouch > 5) { tYaw += dt * 0.22; tPitch = lerp(tPitch, 0.24 + Math.sin(t * 0.35) * 0.14, dt * 1.2); }
      yaw += (tYaw - yaw) * Math.min(1, dt * 8);
      pitch += (tPitch - pitch) * Math.min(1, dt * 8);

      let sw = 0, sx = 0, sy = 0, sz = 0;
      srcs.forEach((s) => {
        s.rel = rotInv(s.pos, yaw, pitch);
        const L = s.m ? s.m() : 0; s.lvl = Math.max(L * 5.5, s.lvl * 0.88); s.pulse *= 0.91;
        const e = clamp(s.lvl + s.pulse * 0.5, 0, 1.2);
        const r = Math.hypot(s.rel[0], s.rel[1], s.rel[2]) || 1;
        sw += e * 0.707;
        sx += e * (-s.rel[2] / r);
        sy += e * (-s.rel[0] / r);
        sz += e * (s.rel[1] / r);
      });
      bfmt.w = lerp(bfmt.w, clamp(sw * 0.45, 0, 1), 0.18);
      bfmt.x = lerp(bfmt.x, clamp(sx * 0.55, -1, 1), 0.18);
      bfmt.y = lerp(bfmt.y, clamp(sy * 0.55, -1, 1), 0.18);
      bfmt.z = lerp(bfmt.z, clamp(sz * 0.55, -1, 1), 0.18);

      if (A.ok && t - lastUpd > 0.03) {
        lastUpd = t;
        setT(ac, omniBus.gain, lerp(0.42, 0.05, blend), 0.08);
        srcs.forEach((s) => {
          setPos(ac, s.p3, s.rel[0], s.rel[1], s.rel[2], 0.04);
          setT(ac, s.hG.gain, lerp(0.62, 1.0, blend), 0.08);
        });
      }

      backdrop(g, w, h, '#091529', '#020309', 0.55, 0.46);
      const cx = w * 0.53, cy = h * 0.5, R = Math.min(w * 0.3, h * 0.34, 260);
      const proj = (p) => {
        const sc = 7.6 / Math.max(2.2, 7.6 + p[2]);
        return { x: cx + (p[0] / 3.0) * R * sc, y: cy - (p[1] / 3.0) * R * sc, sc, z: p[2] };
      };

      // spherical harmonics wireframe globe
      g.lineWidth = 1;
      for (let lat = -2; lat <= 2; lat++) {
        const el = (lat / 3) * (Math.PI / 2), rr = 2.9 * Math.cos(el), yy = 2.9 * Math.sin(el);
        g.beginPath();
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * TAU;
          const q = proj(rotInv([Math.cos(a) * rr, yy, Math.sin(a) * rr], yaw, pitch));
          i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y);
        }
        g.strokeStyle = rgb(PAL.a, lat === 0 ? 0.24 : 0.09); g.stroke();
      }
      for (let lon = 0; lon < 8; lon++) {
        const a = (lon / 8) * TAU;
        g.beginPath();
        for (let k = -16; k <= 16; k++) {
          const el = (k / 16) * (Math.PI / 2);
          const q = proj(rotInv([Math.cos(a) * 2.9 * Math.cos(el), 2.9 * Math.sin(el), Math.sin(a) * 2.9 * Math.cos(el)], yaw, pitch));
          k === -16 ? g.moveTo(q.x, q.y) : g.lineTo(q.x, q.y);
        }
        g.strokeStyle = rgb(PAL.b, lon % 2 === 0 ? 0.14 : 0.06); g.stroke();
      }

      // spherical harmonic lobes (W, X, Y, Z) at center
      g.globalCompositeOperation = 'lighter';
      glow(g, cx, cy, R * (0.35 + bfmt.w * 0.45), PAL.a, 0.16 + bfmt.w * 0.22);
      const lobe = (dir, val, col) => {
        const amp = 0.25 + Math.abs(val) * 0.85;
        const p1 = proj([dir[0] * 1.45 * amp, dir[1] * 1.45 * amp, dir[2] * 1.45 * amp]);
        const p2 = proj([-dir[0] * 1.45 * amp, -dir[1] * 1.45 * amp, -dir[2] * 1.45 * amp]);
        g.strokeStyle = rgb(col, 0.25 + Math.abs(val) * 0.4); g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.stroke();
        glow(g, p1.x, p1.y, 18 + Math.abs(val) * 44, col, val >= 0 ? 0.42 : 0.12);
        glow(g, p2.x, p2.y, 18 + Math.abs(val) * 44, col, val < 0 ? 0.42 : 0.12);
      };
      lobe([0, 0, -1], bfmt.x, PAL.a);
      lobe([-1, 0, 0], bfmt.y, PAL.b);
      lobe([0, 1, 0], bfmt.z, PAL.c);
      g.globalCompositeOperation = 'source-over';

      // draw sorted sources + center head
      const items = srcs.map((s) => ({ z: s.rel[2], draw: () => drawS(s) }));
      items.push({ z: 0, draw: () => { drawHead(g, cx, cy, 17, 0, { phones: true }); label(g, '听者中心', cx, cy + 30, 'rgba(255,255,255,.55)', 11); } });
      items.sort((a, b) => b.z - a.z);
      items.forEach((it) => it.draw());

      function drawS(s) {
        const q = proj(s.rel), e = clamp(s.lvl + s.pulse * 0.6, 0, 1.3);
        const depthA = clamp(lerp(0.32, 1, (3 - q.z) / 6), 0.28, 1);
        // field ray to center
        g.strokeStyle = rgb(s.color, (0.08 + e * 0.24) * depthA); g.lineWidth = 1 + e;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(cx, cy); g.stroke();
        // lobe bloom (wider in FOA, tighter in HOA)
        const lobeR = lerp(42, 22, blend) * q.sc + e * 38;
        glow(g, q.x, q.y, lobeR, s.color, (0.28 + e * 0.48) * depthA);
        g.fillStyle = rgb(mix3(s.color, [255, 255, 255], 0.55), depthA);
        g.beginPath(); g.arc(q.x, q.y, (4.5 + s.pulse * 3.5) * q.sc, 0, TAU); g.fill();
        if (s.pulse > 0.25) {
          g.strokeStyle = rgb(s.color, s.pulse * 0.5 * depthA); g.lineWidth = 1.2;
          g.beginPath(); g.arc(q.x, q.y, (12 + (1 - s.pulse) * 34) * q.sc, 0, TAU); g.stroke();
        }
        label(g, s.name, q.x, q.y - 18 * q.sc - 6, rgb(mix3(s.color, [255, 255, 255], 0.45), 0.85 * depthA), 11);
      }

      // B-Format right HUD
      const px = w - 230, py = 148, pw = 200;
      g.fillStyle = 'rgba(6,10,20,.58)'; rrect(g, px - 14, py - 24, pw + 28, 166, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.stroke();
      label(g, 'AMBISONICS B-FORMAT', px, py - 8, rgb(PAL.a, 0.8), 11, 'left', 600);
      const chans = [
        ['W 全向', bfmt.w, PAL.d, false],
        ['X 前后', bfmt.x, PAL.a, true],
        ['Y 左右', bfmt.y, PAL.b, true],
        ['Z 上下', bfmt.z, PAL.c, true],
      ];
      chans.forEach(([nm, v, col, signed], i) => {
        const y = py + 22 + i * 28;
        label(g, nm, px, y, 'rgba(255,255,255,.7)', 11, 'left');
        const bx = px + 56, bw = pw - 60;
        g.fillStyle = 'rgba(255,255,255,.08)'; rrect(g, bx, y - 4, bw, 8, 4); g.fill();
        g.fillStyle = rgb(col, 0.85);
        if (signed) {
          const mid = bx + bw / 2, len = clamp(v, -1, 1) * (bw / 2);
          rrect(g, len >= 0 ? mid : mid + len, y - 4, Math.max(2, Math.abs(len)), 8, 3); g.fill();
        } else {
          rrect(g, bx, y - 4, Math.max(2, clamp(v) * bw), 8, 4); g.fill();
        }
      });
      const yDeg = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
      const pDeg = Math.round((pitch * 180) / Math.PI);
      label(g, `整圈旋转  方位 ${yDeg}° · 仰角 ${pDeg}°`, px, py + 132, 'rgba(255,255,255,.5)', 11, 'left');
      vignette(g, w, h, 0.5);
    });
  });

  /* ====================================================================== */
  /* SCENE as_fidelity — S142 Hi-Fi | S143 Lossless | S144 Hi-Res           */
  /* ====================================================================== */
  scene('as_fidelity', (ctx) => {
    const mode = ctx.params.mode || 'hifi';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx, { fft: 2048, smooth: 0.72 });
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      hifi: { a: [115, 225, 255], b: [255, 195, 110], bad: [255, 110, 100], bg0: '#0a1824', bg1: '#020408' },
      lossless: { a: [110, 240, 190], b: [140, 190, 255], bad: [255, 105, 115], bg0: '#071b18', bg1: '#020506' },
      hires: { a: [255, 205, 120], b: [165, 185, 255], bad: [255, 125, 110], bg0: '#1a140a', bg1: '#030205' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));

    /* ---------- S142 Hi-Fi ---------- */
    if (mode === 'hifi') {
      let cfg = 2, pre = null, refAn = null, paths = [];
      const refWave = new Float32Array(2048);
      if (A.ok) {
        pre = gainN(ac, 1, null);
        refAn = B.analyser(pre, 2048);
        // 0: distorted narrow speaker
        const p0 = gainN(ac, 0, null); pre.connect(p0);
        const h0 = bq(ac, 'highpass', 290, 0.9, null); p0.connect(h0);
        const l0 = bq(ac, 'lowpass', 3300, 0.9, null); h0.connect(l0);
        const m0 = bq(ac, 'peaking', 1450, 1.5, null, 7.5); l0.connect(m0);
        const ws0 = ac.createWaveShaper(); ws0.curve = curveTanh(2.6); ws0.oversample = '2x'; m0.connect(ws0);
        const o0 = gainN(ac, 0.85, B.input); ws0.connect(o0);
        // 1: heavily colored V-EQ
        const p1 = gainN(ac, 0, null); pre.connect(p1);
        const b1 = bq(ac, 'lowshelf', 115, 0.7, null, 8.5); p1.connect(b1);
        const m1 = bq(ac, 'peaking', 900, 0.9, null, -6); b1.connect(m1);
        const h1 = bq(ac, 'highshelf', 5500, 0.7, null, 7.5); m1.connect(h1);
        const ws1 = ac.createWaveShaper(); ws1.curve = curveTanh(1.3); h1.connect(ws1);
        const o1 = gainN(ac, 0.78, B.input); ws1.connect(o1);
        // 2: faithful Hi-Fi flat
        const p2 = gainN(ac, 1, B.input); pre.connect(p2);
        paths = [p0, p1, p2];
      }
      const band = mkBand(ctx, B, { drums: pre, bass: pre, keys: pre, voice: pre, guitar: pre }, { bpm: 92, vol: { drums: 0.8, bass: 0.95, keys: 1, voice: 0.9, guitar: 0.85 } });
      const apply = () => { if (!A.ok) return; paths.forEach((p, i) => setT(ac, p.gain, i === cfg ? 1 : 0, 0.08)); };
      ui.seg(['失真廉价音箱', '重度染色调音', '高保真还原'], 2, (i) => {
        cfg = i; apply();
        ctx.caption(['窄频失真，细节丢失', '高低音加重：讨喜但偏离原声', '忠实贴合录音母带的本色'][i], 1700);
      });
      const resp = (f, k) => {
        if (k === 2) return 0;
        if (k === 1) return 8.5 / (1 + Math.pow(f / 115, 2)) - 6 / (1 + Math.pow(Math.log2(f / 900) * 1.4, 2)) + 7.5 / (1 + Math.pow(5500 / f, 2));
        return -16 / (1 + Math.pow(f / 260, 2.2)) + 7.5 / (1 + Math.pow(Math.log2(f / 1450) * 1.8, 2)) - 18 / (1 + Math.pow(3400 / f, 2.5));
      };
      ctx.onFrame((t) => {
        const w = C.w, h = C.h; B.update(); band.seq.pos();
        if (refAn) refAn.getFloatTimeDomainData(refWave);
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.55, 0.45);
        // top-center waveform comparison
        const ox = w * 0.12, ow = w * 0.76, oy = h * 0.34, oh = Math.min(115, h * 0.16);
        g.fillStyle = 'rgba(0,0,0,.32)'; rrect(g, ox - 16, oy - oh - 26, ow + 32, oh * 2 + 44, 14); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + ow, oy); g.stroke();
        // reference master wave (gold dashed)
        g.beginPath();
        const N = 260;
        for (let i = 0; i < N; i++) {
          const v = refWave[i * 3] || 0;
          const x = ox + (i / (N - 1)) * ow, y = oy - clamp(v * 2.1, -1, 1) * oh;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = 'rgba(255,215,130,.55)'; g.lineWidth = 1.6; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]);
        // actual output wave
        const outCol = cfg === 2 ? PAL.a : cfg === 1 ? [210, 150, 255] : PAL.bad;
        g.beginPath();
        for (let i = 0; i < N; i++) {
          const v = B.wave[i * 3] || 0;
          const x = ox + (i / (N - 1)) * ow, y = oy - clamp(v * 2.1, -1, 1) * oh;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = rgb(outCol, 0.95); g.lineWidth = 2.4; g.stroke();
        label(g, '母带原声（虚线） vs 实际回放（实线）', ox, oy - oh - 10, 'rgba(255,255,255,.65)', 12, 'left');
        const fidTxt = ['失真 · 偏差大', '染色 · V型修饰', '还原度 99.4% · 几乎重合'][cfg];
        label(g, fidTxt, ox + ow, oy - oh - 10, rgb(outCol, 0.95), 12, 'right', 600);

        // right-lower frequency flatness curve (clear of bottom-left card)
        const gx = Math.max(w * 0.44, 490), gw = Math.max(220, w - gx - 48), gy = h * 0.59, gh = Math.min(180, h * 0.25);
        g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, gx - 16, gy - 26, gw + 32, gh + 54, 12); g.fill();
        const fx = (f) => gx + (Math.log(f / 30) / Math.log(16000 / 30)) * gw;
        const dy = (db) => gy + gh * 0.5 - (db / 18) * (gh * 0.48);
        [50, 200, 1000, 5000, 14000].forEach((f) => {
          const x = fx(f); g.strokeStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(x, gy); g.lineTo(x, gy + gh); g.stroke();
          label(g, f >= 1000 ? f / 1000 + 'k' : f + '', x, gy + gh + 12, 'rgba(255,255,255,.35)', 10);
        });
        g.strokeStyle = 'rgba(255,215,130,.35)'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(gx, dy(0)); g.lineTo(gx + gw, dy(0)); g.stroke(); g.setLineDash([]);
        g.beginPath();
        for (let i = 0; i <= 120; i++) {
          const f = 30 * Math.pow(16000 / 30, i / 120);
          const x = fx(f), y = clamp(dy(resp(f, cfg)), gy, gy + gh);
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = rgb(outCol, 0.95); g.lineWidth = 2.4; g.stroke();
        label(g, '频响平直度曲线', gx, gy - 10, 'rgba(255,255,255,.65)', 11, 'left');
        label(g, '注：还原准确与主观偏好未必重合', gx + gw, gy - 10, 'rgba(255,255,255,.4)', 10, 'right');
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S143 Lossless ---------- */
    if (mode === 'lossless') {
      let cfg = 1, pre = null, paths = [];
      if (A.ok) {
        pre = gainN(ac, 1, null);
        // 0: lossy 64kbps (brickwall ~8.5kHz + coarse quant + watery pre-echo swirl)
        const p0 = gainN(ac, 0, null); pre.connect(p0);
        const lp1 = bq(ac, 'lowpass', 8200, 1.2, null); p0.connect(lp1);
        const lp2 = bq(ac, 'lowpass', 8200, 1.2, null); lp1.connect(lp2);
        const q0 = ac.createWaveShaper(); q0.curve = curveQuant(42); lp2.connect(q0);
        const d0 = gainN(ac, 0.92, B.input); q0.connect(d0);
        const sw = bq(ac, 'bandpass', 4600, 4.5, null); lp2.connect(sw);
        A.lfo(sw.frequency, 7.8, 1700);
        const swg = gainN(ac, 0.22, B.input); sw.connect(swg);
        // 1: lossless FLAC full range
        const p1 = gainN(ac, 1, B.input); pre.connect(p1);
        // 2: discarded residual (>7.5kHz sparkle & air)
        const p2 = gainN(ac, 0, null); pre.connect(p2);
        const hp1 = bq(ac, 'highpass', 7200, 0.9, null); p2.connect(hp1);
        const hp2 = bq(ac, 'highpass', 7200, 0.9, null); hp1.connect(hp2);
        const g2 = gainN(ac, 2.6, B.input); hp2.connect(g2);
        paths = [p0, p1, p2];
      }
      const band = mkBand(ctx, B, { drums: pre, bass: pre, keys: pre, voice: pre, guitar: pre }, { bpm: 94, vol: { drums: 0.9, bass: 0.85, keys: 0.95, voice: 0.75, guitar: 1.0 } });
      // add fine high crystalline shimmer chimes so >9kHz difference is unmistakable
      ctx.every(319, () => {
        if (!A.ok) return;
        A.click({ filter: 'highpass', freq: 8800, q: 0.7, dur: 0.045, gain: 0.075, dest: pre });
        if (Math.random() < 0.45) A.tone(U.rand(9200, 13800), { dur: 0.015, release: 0.22, gain: 0.014, dest: pre });
      });
      const apply = () => { if (!A.ok) return; paths.forEach((p, i) => setT(ac, p.gain, i === cfg ? 1 : 0, 0.07)); };
      ui.seg(['有损 64kbps', '无损 FLAC', '仅听丢失细节'], 1, (i) => {
        cfg = i; apply();
        ctx.caption(['高频被砖墙切掉，细节变水糊', '完整保留编码前的数字信息', '这些高频空气与泛音被有损丢弃了'][i], 1800);
      });

      // scrolling spectrogram offscreen buffer
      const SW = 360, SH = 180;
      const spec = document.createElement('canvas'); spec.width = SW; spec.height = SH;
      const sg = spec.getContext('2d'); sg.fillStyle = '#03080a'; sg.fillRect(0, 0, SW, SH);
      const shards = [];

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); band.seq.pos();
        // scroll spectrogram left 2px
        sg.drawImage(spec, -2, 0);
        sg.fillStyle = '#03080a'; sg.fillRect(SW - 2, 0, 2, SH);
        const maxHz = 18000;
        for (let y = 0; y < SH; y++) {
          const frac = 1 - y / SH; // 0 at bottom, 1 at top
          const hz = 40 + frac * maxHz;
          const bin = clamp(Math.round(hz / B.binHz), 1, B.freq.length - 1);
          let v = (B.freq[bin] || 0) / 255;
          if (cfg === 0 && hz > 8500) v *= 0.06;
          if (cfg === 0 && v < 0.28 && Math.sin(y * 1.7 + t * 14) > 0.3) v *= 0.25; // psychoacoustic holes
          if (cfg === 2 && hz < 7200) v *= 0.08;
          if (v > 0.03) {
            const col = cfg === 2 ? mix3([40, 20, 70], [255, 130, 175], v) : cfg === 0 && hz > 8000 ? PAL.bad : mix3([12, 48, 60], mix3(PAL.a, [255, 240, 180], Math.max(0, v * 1.4 - 0.4)), v);
            sg.fillStyle = rgb(col, Math.min(1, v * 1.35));
            sg.fillRect(SW - 2, y, 2, 1.2);
          }
        }
        if (cfg === 0 && Math.random() < 0.45 && shards.length < 70) {
          shards.push({ x: 0.88, y: U.rand(0.06, 0.48), vx: U.rand(-0.08, -0.2), vy: U.rand(-0.06, 0.04), a: 1 });
        }

        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
        const sx = Math.max(48, w * 0.08), sy = 136, sw = w - sx * 2, sh = Math.min(h * 0.52, 410);
        g.fillStyle = 'rgba(0,0,0,.48)'; rrect(g, sx - 10, sy - 10, sw + 20, sh + 20, 14); g.fill();
        g.save(); rrect(g, sx, sy, sw, sh, 8); g.clip();
        g.drawImage(spec, sx, sy, sw, sh);
        // cutoff line at ~8.5kHz
        const cutY = sy + (1 - (8500 - 40) / maxHz) * sh;
        if (cfg === 0) {
          g.fillStyle = 'rgba(255,60,75,.12)'; g.fillRect(sx, sy, sw, cutY - sy);
          g.strokeStyle = rgb(PAL.bad, 0.85); g.lineWidth = 2; g.setLineDash([8, 6]);
          g.beginPath(); g.moveTo(sx, cutY); g.lineTo(sx + sw, cutY); g.stroke(); g.setLineDash([]);
          label(g, '✕ 有损编码切频线 ≈ 8.5–11 kHz（上方频段被舍弃）', sx + sw - 14, cutY - 14, rgb(PAL.bad, 0.95), 12, 'right', 600);
        } else if (cfg === 2) {
          g.strokeStyle = 'rgba(255,140,185,.7)'; g.setLineDash([5, 5]);
          g.beginPath(); g.moveTo(sx, cutY); g.lineTo(sx + sw, cutY); g.stroke(); g.setLineDash([]);
          label(g, '▲ 正在单独回放有损压缩扔掉的高频细节', sx + sw - 14, sy + 20, 'rgba(255,175,210,.95)', 12, 'right', 600);
        } else {
          label(g, '✓ 完整频谱保留至 20 kHz · 无比特舍弃', sx + sw - 14, sy + 20, rgb(PAL.a, 0.92), 12, 'right', 600);
        }
        // discarded shards
        for (let i = shards.length - 1; i >= 0; i--) {
          const p = shards[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * 0.7;
          if (p.a <= 0) { shards.splice(i, 1); continue; }
          g.fillStyle = rgb(PAL.bad, p.a * 0.8); g.fillRect(sx + p.x * sw, sy + p.y * sh, 4, 2);
        }
        g.restore();
        // frequency axis ticks
        [2000, 6000, 10000, 14000, 18000].forEach((hz) => {
          const y = sy + (1 - (hz - 40) / maxHz) * sh;
          label(g, hz / 1000 + 'kHz', sx - 12, y, 'rgba(255,255,255,.42)', 10, 'right');
        });
        const infoX = Math.max(w * 0.55, 510), infoY = sy + sh + 34;
        label(g, ['码率 ~64 kbps · 有损心理声学舍弃', '码率 ~920 kbps · 逐比特无损还原', '差值信号 · 被舍弃的泛音与空气'][cfg], infoX, infoY, rgb(cfg === 0 ? PAL.bad : PAL.a, 0.9), 13, 'left', 600);
        label(g, '注：技术上无损不保证每个人都能听出差异', infoX, infoY + 22, 'rgba(255,255,255,.45)', 11, 'left');
        vignette(g, w, h, 0.45);
      });
      return;
    }

    /* ---------- S144 Hi-Res ---------- */
    let cfg = 2, pre = null, paths = [], qNoise = null;
    if (A.ok) {
      pre = gainN(ac, 1, null);
      // 0: 8-bit / 11kHz chunky staircase
      const p0 = gainN(ac, 0, null); pre.connect(p0);
      const l0 = bq(ac, 'lowpass', 4200, 0.8, null); p0.connect(l0);
      const q0 = ac.createWaveShaper(); q0.curve = curveQuant(12); l0.connect(q0);
      q0.connect(B.input);
      qNoise = A.noise('white', { gain: 0, filter: 'bandpass', freq: 2800, q: 0.7, dest: B.input });
      // 1: CD 16-bit / 44.1kHz
      const p1 = gainN(ac, 0, null); pre.connect(p1);
      const l1 = bq(ac, 'lowpass', 17500, 0.7, B.input); p1.connect(l1);
      // 2: Hi-Res 24-bit / 96kHz
      const p2 = gainN(ac, 1, null); pre.connect(p2);
      const h2 = bq(ac, 'highshelf', 11500, 0.7, B.input, 2.8); p2.connect(h2);
      paths = [p0, p1, p2];
    }
    const verb = A.ok ? A.reverb(2.6, 2.4, 0.25, pre) : null;
    const chimeChords = [[60, 64, 67, 71, 74], [57, 64, 67, 72, 76], [53, 60, 64, 69, 72], [55, 62, 67, 71, 76]];
    const seq = mkSeq(ctx, {
      bpm: 82, spb: 4, steps: 32,
      onStep(st, w) {
        const bar = st >> 3, ch = chimeChords[bar % 4], s = st & 7;
        if (s === 0) {
          ch.forEach((m, i) => {
            const f = A.mtof(m);
            A.tone(f, { when: w + i * 0.035, type: 'triangle', dur: 0.5, release: 1.9, gain: 0.085, dest: pre });
            A.tone(f * 3, { when: w + i * 0.035, type: 'sine', dur: 0.04, release: 1.1, gain: 0.015, dest: verb || pre });
          });
        }
        if (s === 2 || s === 5 || s === 7) {
          const n = ch[(s + bar) % ch.length] + 12;
          A.pluck(A.mtof(n), { when: w, gain: 0.13, dur: 1.4, damp: 0.996, bright: 0.78, dest: pre });
        }
      },
    });
    const SPECS = [
      { name: '8bit / 11kHz', steps: 18, levels: 10, dr: '48 dB', note: '阶梯粗糙 · 量化底噪明显', col: PAL.bad },
      { name: 'CD 16bit / 44.1kHz', steps: 64, levels: 36, dr: '96 dB', note: '已覆盖人耳听觉范围', col: PAL.b },
      { name: 'Hi-Res 24bit / 96kHz', steps: 140, levels: 96, dr: '144 dB', note: '高采样密度与极低底噪 · 母带同样重要', col: PAL.a },
    ];
    const apply = () => {
      if (!A.ok) return;
      paths.forEach((p, i) => setT(ac, p.gain, i === cfg ? 1 : 0, 0.08));
      setT(ac, qNoise.gain.gain, cfg === 0 ? 0.014 : 0, 0.08);
    };
    ui.seg(SPECS.map((s) => s.name), 2, (i) => { cfg = i; apply(); ctx.caption(SPECS[i].note, 1800); });
    ctx.onFrame((t) => {
      const w = C.w, h = C.h; B.update(); seq.pos();
      const sp = SPECS[cfg];
      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.44);
      const ox = w * 0.1, ow = w * 0.8, oy = h * 0.43, oh = Math.min(165, h * 0.22);
      g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, ox - 16, oy - oh - 30, ow + 32, oh * 2 + 60, 16); g.fill();
      // bit-depth horizontal grid
      const lv = Math.min(sp.levels, 28);
      g.strokeStyle = rgb(sp.col, cfg === 0 ? 0.16 : 0.05); g.lineWidth = 1;
      for (let i = -lv / 2; i <= lv / 2; i++) {
        const y = oy + (i / (lv / 2)) * oh;
        g.beginPath(); g.moveTo(ox, y); g.lineTo(ox + ow, y); g.stroke();
      }
      // continuous smooth reference waveform
      const slice = 220;
      g.beginPath();
      for (let i = 0; i < slice; i++) {
        const v = B.wave[i * 2] || Math.sin(t * 2 + i * 0.08) * 0.1;
        const x = ox + (i / (slice - 1)) * ow, y = oy - clamp(v * 2.4, -1, 1) * oh;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.4; g.stroke();
      // sampled staircase + sample stems
      const ns = sp.steps;
      g.beginPath();
      for (let i = 0; i < ns; i++) {
        const idx = Math.floor((i / ns) * slice) * 2;
        const raw = clamp((B.wave[idx] || 0) * 2.4, -1, 1);
        const qv = cfg === 2 ? raw : Math.round(raw * (sp.levels / 2)) / (sp.levels / 2);
        const x0 = ox + (i / ns) * ow, x1 = ox + ((i + 1) / ns) * ow, y = oy - qv * oh;
        if (i === 0) g.moveTo(x0, y); else g.lineTo(x0, y);
        g.lineTo(x1, y);
      }
      g.strokeStyle = rgb(sp.col, 0.95); g.lineWidth = cfg === 2 ? 2.4 : 2; g.stroke();
      // sample dots & stems
      for (let i = 0; i < ns; i += cfg === 2 ? 2 : 1) {
        const idx = Math.floor((i / ns) * slice) * 2;
        const raw = clamp((B.wave[idx] || 0) * 2.4, -1, 1);
        const qv = cfg === 2 ? raw : Math.round(raw * (sp.levels / 2)) / (sp.levels / 2);
        const x = ox + (i / ns) * ow, y = oy - qv * oh;
        if (cfg < 2) { g.strokeStyle = rgb(sp.col, 0.25); g.lineWidth = 1; g.beginPath(); g.moveTo(x, oy); g.lineTo(x, y); g.stroke(); }
        g.fillStyle = rgb(mix3(sp.col, [255, 255, 255], 0.5), 0.9);
        g.beginPath(); g.arc(x, y, cfg === 0 ? 4 : cfg === 1 ? 2.4 : 1.7, 0, TAU); g.fill();
      }
      // Hi-Res shimmering upper aura
      if (cfg === 2) {
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 24; i++) {
          const px = ox + ((i * 0.043 + t * 0.03) % 1) * ow;
          const py = oy - oh * 0.65 - Math.sin(t * 2 + i) * 24;
          glow(g, px, py, 12 + B.level * 50, PAL.a, 0.14 + B.level * 0.45);
        }
        g.globalCompositeOperation = 'source-over';
      }
      label(g, '采样放大镜 · 时间离散点 × 振幅量化阶梯', ox, oy - oh - 12, 'rgba(255,255,255,.65)', 12, 'left');
      label(g, `理论动态空间 ${sp.dr}`, ox + ow, oy - oh - 12, rgb(sp.col, 0.95), 12, 'right', 600);
      const rx = Math.max(w * 0.54, 500), ry = oy + oh + 54;
      label(g, sp.name + '  ·  ' + sp.note, rx, ry, rgb(sp.col, 0.88), 13, 'left', 500);
      vignette(g, w, h, 0.5);
    });
  });

  /* ====================================================================== */
  /* SCENE as_spectral — S146 transparent | S147 warm | S148 silky          */
  /*                     S149 air         | S150 body                        */
  /* ====================================================================== */
  scene('as_spectral', (ctx) => {
    const mode = ctx.params.mode || 'transparent';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx, { fft: 2048, smooth: 0.76 });
    const C = ctx.canvas2d(), g = C.g;
    const META = {
      transparent: { a: [130, 235, 255], b: [230, 250, 255], off: '蒙雾 · 浑浊', on: '通透 · 清澈', cap0: '中低频淤积，像隔了一层磨砂玻璃', cap1: '雾气散开，声部细节一眼看清', bg0: '#0a1c26', bg1: '#020408' },
      warm: { a: [255, 175, 95], b: [255, 225, 150], off: '冰冷 · 单薄', on: '温暖 · 醇厚', cap0: '低中频偏瘦、高频偏冷硬', cap1: '圆润厚实，带着柔和的电子管体温', bg0: '#24140a', bg1: '#050202' },
      silky: { a: [235, 195, 255], b: [255, 225, 190], off: '毛刺 · 尖锐', on: '丝滑高频', cap0: '4–7 kHz 尖峰扎耳，像毛糙电火花', cap1: '高频柔顺流畅，像丝绸拂过耳朵', bg0: '#1a1126', bg1: '#040207' },
      air: { a: [165, 220, 255], b: [220, 240, 255], off: '闷堵 · 局促', on: '空气感 · 开阔', cap0: '上方空间被闷住，声音发紧', cap1: '极高频轻盈延展，头顶留出呼吸感', bg0: '#0c1a2e', bg1: '#02040a' },
      body: { a: [255, 195, 115], b: [225, 130, 90], off: '单薄 · 干瘪', on: '饱满 · 有厚度', cap0: '基频缺失，像细铁丝飘在空中', cap1: '音符有了重量与胸腔共鸣厚度', bg0: '#211408', bg1: '#040202' },
    }[mode];
    const ui = mkUI(ctx, rgb(META.a));
    let target = 1, morph = 1, dragging = false;

    // audio chain tailored per mode
    let pre = null, eq1 = null, eq2 = null, eq3 = null, lp = null, hp = null, wetA = null, wetB = null, satG = null, dryG = null, subG = null;
    if (A.ok) {
      pre = gainN(ac, 1, null);
      if (mode === 'transparent') {
        eq1 = bq(ac, 'peaking', 270, 1.0, null, -3.5);
        eq2 = bq(ac, 'peaking', 3600, 0.9, null, 3.0);
        lp = bq(ac, 'lowpass', 17500, 0.65, null);
        pre.connect(eq1); eq1.connect(eq2); eq2.connect(lp); lp.connect(B.input);
        const mudV = A.reverb(2.4, 1.9, 1, B.input);
        const mlp = bq(ac, 'lowpass', 1400, 0.7, mudV);
        wetA = gainN(ac, 0.03, mlp); pre.connect(wetA);
      } else if (mode === 'warm') {
        hp = bq(ac, 'highpass', 32, 0.7, null);
        eq1 = bq(ac, 'lowshelf', 230, 0.7, null, 5.5);
        eq2 = bq(ac, 'peaking', 4400, 1.4, null, -2.5);
        lp = bq(ac, 'lowpass', 9200, 0.6, null);
        pre.connect(hp); hp.connect(eq1); eq1.connect(eq2); eq2.connect(lp);
        dryG = gainN(ac, 0.3, B.input); lp.connect(dryG);
        const ws = ac.createWaveShaper(); ws.curve = curveTanh(1.75); ws.oversample = '2x';
        satG = gainN(ac, 0.75, B.input); lp.connect(ws); ws.connect(satG);
      } else if (mode === 'silky') {
        eq1 = bq(ac, 'peaking', 3900, 3.0, null, -2.5);
        eq2 = bq(ac, 'peaking', 6800, 3.4, null, -3.0);
        eq3 = bq(ac, 'highshelf', 11000, 0.7, null, 3.5);
        pre.connect(eq1); eq1.connect(eq2); eq2.connect(eq3); eq3.connect(B.input);
        const grit = ac.createWaveShaper(); grit.curve = curveHard(0.55);
        const ghp = bq(ac, 'highpass', 3200, 0.9, null);
        wetA = gainN(ac, 0, B.input); pre.connect(ghp); ghp.connect(grit); grit.connect(wetA);
      } else if (mode === 'air') {
        eq1 = bq(ac, 'peaking', 620, 1.3, null, -2);
        lp = bq(ac, 'lowpass', 18000, 0.6, null);
        eq2 = bq(ac, 'highshelf', 10500, 0.65, null, 7.5);
        pre.connect(eq1); eq1.connect(lp); lp.connect(eq2); eq2.connect(B.input);
        const airV = A.reverb(2.6, 2.2, 1, B.input);
        const ahp = bq(ac, 'highpass', 4200, 0.7, airV);
        wetB = gainN(ac, 0.42, ahp); pre.connect(wetB);
      } else if (mode === 'body') {
        hp = bq(ac, 'highpass', 35, 0.7, null);
        eq1 = bq(ac, 'lowshelf', 175, 0.7, null, 6.5);
        eq2 = bq(ac, 'peaking', 320, 0.9, null, 3.5);
        pre.connect(hp); hp.connect(eq1); eq1.connect(eq2); eq2.connect(B.input);
        subG = gainN(ac, 1, B.input);
      }
    }

    // tailored musical content per mode
    let band = null, seq = null, voice = null;
    if (mode === 'transparent' || mode === 'warm') {
      band = mkBand(ctx, B, { drums: pre, bass: pre, keys: pre, voice: pre, guitar: pre }, {
        bpm: mode === 'warm' ? 80 : 92,
        vol: mode === 'warm' ? { drums: 0.55, bass: 1.0, keys: 1.1, voice: 0.85, guitar: 0.65 } : { drums: 0.75, bass: 0.85, keys: 0.95, voice: 0.95, guitar: 0.95 },
      });
    } else if (mode === 'silky') {
      const arp = [64, 71, 74, 76, 79, 83, 79, 76, 62, 69, 74, 76, 81, 86, 81, 76];
      const padCh = [[52, 59, 64, 67], [50, 57, 62, 66]];
      seq = mkSeq(ctx, {
        bpm: 96, spb: 4, steps: 32,
        onStep(st, w) {
          const n = arp[st % arp.length];
          A.pluck(A.mtof(n), { when: w, gain: 0.16, dur: 1.1, damp: 0.996, bright: 0.85, dest: pre });
          if (st % 2 === 0 && A.ok) A.hat({ when: w, freq: 6200, gain: st % 4 === 0 ? 0.085 : 0.048, dur: 0.055, dest: pre });
          if (st % 16 === 0) {
            const ch = padCh[(st >> 4) % 2];
            ch.forEach((m) => A.tone(A.mtof(m), { when: w, type: 'sawtooth', filter: 'lowpass', freq: 2400, dur: 1.9, release: 0.9, gain: 0.032, dest: pre }));
          }
        },
      });
    } else if (mode === 'air') {
      voice = mkVoice(ctx, B, pre, { gain: 0.85 });
      const arp = [60, 67, 71, 74, 79, 74, 71, 67, 57, 64, 69, 72, 76, 72, 69, 64];
      const vMel = { 0: [72, 6, 'a'], 8: [74, 5, 'o'], 16: [76, 6, 'e'], 24: [71, 6, 'u'] };
      seq = mkSeq(ctx, {
        bpm: 78, spb: 4, steps: 32,
        onStep(st, w) {
          A.pluck(A.mtof(arp[st % arp.length]), { when: w, gain: 0.13, dur: 1.4, damp: 0.996, bright: 0.72, dest: pre });
          if (st % 4 === 0) A.click({ when: w, filter: 'highpass', freq: 7800, q: 0.5, dur: 0.18, gain: 0.045, dest: pre });
          const vm = vMel[st];
          if (vm && voice) { voice.note(vm[0], w, vm[1] * seq.stepDur(), vm[2], 0.8); voice.breath(w + vm[1] * seq.stepDur() * 0.88, 0.42, 0.045); }
        },
      });
    } else if (mode === 'body') {
      const chords = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]];
      seq = mkSeq(ctx, {
        bpm: 84, spb: 4, steps: 32,
        onStep(st, w) {
          const bar = st >> 3, s = st & 7, ch = chords[bar % 4];
          if (s === 0) {
            ch.forEach((m, i) => A.tone(A.mtof(m), { when: w + i * 0.02, type: 'sawtooth', filter: 'lowpass', freq: 1100, filterEnv: 2400, dur: 1.35, release: 0.7, gain: 0.055, dest: pre }));
            if (A.ok) A.tone(A.mtof(ch[0] - 12), { when: w, type: 'sine', dur: 1.4, release: 0.6, gain: 0.22 * morph, dest: subG });
          }
          if (s === 0 || s === 3 || s === 6) A.pluck(A.mtof(ch[(s % 3) + 1]), { when: w, gain: 0.18, dur: 1.1, damp: 0.994, bright: 0.55, dest: pre });
          if (s === 0 || s === 4) A.thump({ when: w, freq: 115, to: 52, dur: 0.28, gain: 0.42, dest: pre });
        },
      });
    }

    const seg = ui.seg([META.off, META.on], 1, (i) => {
      target = i; ctx.caption(i ? META.cap1 : META.cap0, 1600);
    });
    const setMorph = (v) => { target = clamp(v, 0, 1); seg.set(target >= 0.5 ? 1 : 0, false); };
    ctx.on('down', (p) => { dragging = true; setMorph(clamp((p.nx - 0.12) / 0.76, 0, 1)); });
    ctx.on('move', (p) => { if (dragging) setMorph(clamp((p.nx - 0.12) / 0.76, 0, 1)); });
    ctx.on('up', () => { dragging = false; });

    // ambient particles
    const pts = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), r: U.rand(1, 3.2), sp: U.rand(0.015, 0.06), ph: Math.random() * TAU }));
    let lastUpd = 0;

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update();
      if (band) band.seq.pos();
      if (seq) seq.pos();
      morph += (target - morph) * Math.min(1, dt * 5);

      if (A.ok && t - lastUpd > 0.04) {
        lastUpd = t;
        const k = morph;
        if (mode === 'transparent') {
          setT(ac, eq1.gain, lerp(8.5, -4, k), 0.08);
          setT(ac, eq2.gain, lerp(-5, 3.5, k), 0.08);
          setT(ac, lp.frequency, clamp(lerp(1850, 17800, k * k), 200, 18000), 0.08);
          setT(ac, wetA.gain, lerp(0.55, 0.03, k), 0.08);
        } else if (mode === 'warm') {
          setT(ac, hp.frequency, lerp(290, 32, k), 0.08);
          setT(ac, eq1.gain, lerp(-6, 6.2, k), 0.08);
          setT(ac, eq2.gain, lerp(7.5, -2.8, k), 0.08);
          setT(ac, lp.frequency, lerp(17500, 8800, k), 0.08);
          setT(ac, dryG.gain, lerp(0.95, 0.28, k), 0.08);
          setT(ac, satG.gain, lerp(0.0, 0.78, k), 0.08);
        } else if (mode === 'silky') {
          setT(ac, eq1.gain, lerp(9.5, -3.2, k), 0.08);
          setT(ac, eq2.gain, lerp(8.8, -3.5, k), 0.08);
          setT(ac, eq3.gain, lerp(-2, 4.0, k), 0.08);
          setT(ac, wetA.gain, lerp(0.24, 0.0, k), 0.08);
        } else if (mode === 'air') {
          setT(ac, eq1.gain, lerp(6.5, -2.5, k), 0.08);
          setT(ac, lp.frequency, clamp(lerp(4200, 18000, k), 500, 18000), 0.08);
          setT(ac, eq2.gain, lerp(-6, 8.2, k), 0.08);
          setT(ac, wetB.gain, lerp(0.0, 0.45, k), 0.08);
        } else if (mode === 'body') {
          setT(ac, hp.frequency, lerp(390, 32, k), 0.08);
          setT(ac, eq1.gain, lerp(-10, 7.0, k), 0.08);
          setT(ac, eq2.gain, lerp(-4, 4.0, k), 0.08);
          setT(ac, subG.gain, k, 0.08);
        }
      }

      const k = morph, lv = clamp(B.level * 5.5, 0, 1.4);
      const cx = w * 0.56, cy = h * 0.48;

      if (mode === 'transparent') {
        backdrop(g, w, h, mix3([24, 26, 28], [10, 30, 44], k).reduce((s, v, i) => s + (i ? ',' : 'rgb(') + (v | 0), '') + ')', '#020408', 0.56, 0.46);
        // crystal prism strings behind fog
        g.globalCompositeOperation = 'lighter';
        for (let s = 0; s < 5; s++) {
          const y0 = h * (0.26 + s * 0.11);
          const col = mix3(META.a, [255, 220, 160], s / 5);
          const bandE = B.band(180 * Math.pow(2.1, s), 360 * Math.pow(2.1, s));
          g.beginPath();
          for (let i = 0; i <= 120; i++) {
            const u = i / 120, x = w * (0.12 + u * 0.82);
            const env = Math.sin(u * Math.PI);
            const wv = (B.wave[(i * 4 + s * 19) % B.wave.length] || 0) * 85 * (0.4 + bandE * 1.4);
            const blurWob = Math.sin(u * 10 + t * 2 + s) * 14 * (1 - k);
            const y = y0 + (wv + blurWob) * env;
            i ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = rgb(col, lerp(0.16, 0.85, k)); g.lineWidth = lerp(14, 1.8, k); g.stroke();
          if (k > 0.35) { g.strokeStyle = rgb([255, 255, 255], (k - 0.35) * 0.9); g.lineWidth = 0.9; g.stroke(); }
        }
        // sparkling dust revealed when transparent
        pts.forEach((p) => {
          p.x = (p.x + p.sp * dt * 0.3) % 1;
          const a = k * (0.25 + 0.65 * Math.abs(Math.sin(t * 2 + p.ph))) * (0.4 + lv);
          if (a > 0.05) glow(g, w * (0.1 + p.x * 0.85), h * (0.18 + p.y * 0.65), p.r * 5, META.b, a * 0.7);
        });
        g.globalCompositeOperation = 'source-over';
        // frosted fog veil when muddy (1 - k)
        if (1 - k > 0.03) {
          const fog = 1 - k;
          for (let i = 0; i < 6; i++) {
            const fx = w * (0.25 + ((i * 0.19 + Math.sin(t * 0.25 + i) * 0.06) % 0.75));
            const fy = h * (0.25 + (i % 3) * 0.22);
            glow(g, fx, fy, Math.min(w, h) * 0.45, [120, 125, 118], fog * 0.34);
          }
          g.fillStyle = `rgba(95,100,96,${fog * 0.28})`; g.fillRect(0, 0, w, h);
        }
      } else if (mode === 'warm') {
        const bgC = mix3([10, 22, 36], [38, 19, 8], k);
        backdrop(g, w, h, `rgb(${bgC[0] | 0},${bgC[1] | 0},${bgC[2] | 0})`, '#030306', 0.56, 0.46);
        const col = mix3([115, 205, 255], [255, 165, 80], k);
        // glowing vacuum tube filaments in background
        g.globalCompositeOperation = 'lighter';
        [-1, 0, 1].forEach((d) => {
          const tx = cx + d * 135, ty = cy - 10;
          glow(g, tx, ty, 70 + lv * 90, col, (0.12 + lv * 0.22) * (0.2 + 0.8 * k));
          g.strokeStyle = rgb(col, 0.18 + 0.3 * k); g.lineWidth = 1.4;
          rrect(g, tx - 26, ty - 68, 52, 136, 26); g.stroke();
          // inner heater filament
          g.strokeStyle = rgb(mix3([180, 235, 255], [255, 220, 120], k), 0.35 + lv * 0.65); g.lineWidth = lerp(1.5, 4, k);
          g.beginPath(); g.moveTo(tx, ty + 42); g.lineTo(tx, ty - 38); g.stroke();
        });
        // waveform: cold sharp zig-zag vs velvety rounded waves
        for (let layer = 0; layer < 3; layer++) {
          g.beginPath();
          for (let i = 0; i <= 140; i++) {
            const u = i / 140, x = w * (0.12 + u * 0.82);
            const raw = B.wave[(i * 4 + layer * 13) % B.wave.length] || 0;
            const coldSpike = Math.sign(raw) * Math.pow(Math.abs(raw), 0.6) * 1.15;
            const warmCurve = Math.tanh(raw * 2.2) * 0.9;
            const v = lerp(coldSpike, warmCurve, k) * (1 - layer * 0.22) * 120;
            const y = cy + 95 + v + Math.sin(u * 6 + t * (1.2 + layer * 0.4)) * 12 * k;
            i ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = rgb(col, (0.75 - layer * 0.2)); g.lineWidth = lerp(1.4, 4.5 - layer, k); g.stroke();
        }
        // warm rising embers
        pts.forEach((p) => {
          p.y = (p.y - p.sp * dt * (0.3 + k * 0.7) + 1) % 1;
          const ex = w * (0.15 + p.x * 0.78) + Math.sin(t * 1.4 + p.ph) * 18 * k;
          const ey = h * (0.14 + p.y * 0.72);
          glow(g, ex, ey, p.r * (3 + k * 5), col, (0.12 + lv * 0.3) * (0.25 + 0.75 * k));
        });
        g.globalCompositeOperation = 'source-over';
      } else if (mode === 'silky') {
        backdrop(g, w, h, k > 0.5 ? '#1b1128' : '#260c14', '#030206', 0.56, 0.48);
        const hiE = B.band(3500, 12000);
        g.globalCompositeOperation = 'lighter';
        const ribbons = 6;
        for (let r = 0; r < ribbons; r++) {
          const yBase = h * (0.25 + r * 0.09);
          const col = mix3([255, 85, 95], mix3(META.a, META.b, r / ribbons), k);
          g.beginPath();
          for (let i = 0; i <= 150; i++) {
            const u = i / 150, x = w * (0.1 + u * 0.84);
            const smoothS = Math.sin(u * 5.2 + t * 1.6 + r * 0.7) * (24 + hiE * 65) + Math.sin(u * 11 - t * 2.4 + r) * 10;
            const jagged = (((i + r * 7) % 2 ? 1 : -1) * (12 + hiE * 80) * (0.5 + 0.5 * Math.sin(i * 1.9 + t * 35))) * (1 - k);
            const y = yBase + smoothS * (0.35 + 0.65 * k) + jagged;
            i ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = rgb(col, 0.45 + hiE * 0.4); g.lineWidth = lerp(1.3, 3.2, k); g.stroke();
          // silky pearl sheen
          if (k > 0.4) { g.strokeStyle = rgb([255, 245, 255], (k - 0.4) * 0.35); g.lineWidth = 8; g.stroke(); }
        }
        g.globalCompositeOperation = 'source-over';
      } else if (mode === 'air') {
        backdrop(g, w, h, '#0b1c30', '#02040a', 0.56, 0.32);
        const ceilY = lerp(h * 0.43, h * 0.1, k);
        // open starlit sky / air particles above instruments
        g.globalCompositeOperation = 'lighter';
        const airE = B.band(6000, 15000);
        pts.forEach((p) => {
          p.y = (p.y - p.sp * dt * 0.35 + 1) % 1;
          const py = lerp(ceilY + 12, h * 0.72, p.y);
          const px = w * (0.12 + p.x * 0.82) + Math.sin(t * 0.8 + p.ph) * 20 * k;
          const upper = clamp(1 - (py - ceilY) / (h * 0.45), 0, 1);
          glow(g, px, py, p.r * (3 + upper * 7 * k), mix3(META.a, [255, 255, 255], upper), (0.08 + airE * 0.55) * (0.2 + 0.8 * k));
        });
        // harmonic halo arcs rising into open air
        for (let i = 0; i < 4; i++) {
          const rr = 65 + i * 58 * (0.45 + 0.55 * k) + airE * 40;
          g.strokeStyle = rgb(META.a, (0.28 - i * 0.05) * (0.2 + 0.8 * k)); g.lineWidth = 1.5;
          g.beginPath(); g.arc(cx, h * 0.64, rr, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
        }
        // warm core sound source below
        glow(g, cx, h * 0.64, 70 + lv * 65, [255, 200, 145], 0.35 + lv * 0.4);
        g.globalCompositeOperation = 'source-over';
        // low heavy ceiling pressing down when boxy (1 - k)
        if (1 - k > 0.03) {
          g.fillStyle = `rgba(12,14,18,${(1 - k) * 0.88})`; g.fillRect(0, 0, w, ceilY);
          g.strokeStyle = `rgba(255,140,120,${(1 - k) * 0.65})`; g.lineWidth = 2;
          g.beginPath(); g.moveTo(w * 0.08, ceilY); g.lineTo(w * 0.92, ceilY); g.stroke();
          label(g, '闷堵压顶 · 上方无呼吸空间', cx, ceilY - 16, `rgba(255,165,145,${(1 - k) * 0.85})`, 12);
        } else {
          label(g, '10–16 kHz 开阔空气层', cx, h * 0.17, rgb(META.b, 0.72), 12);
        }
      } else if (mode === 'body') {
        backdrop(g, w, h, '#22140a', '#030202', 0.56, 0.48);
        const lowE = B.band(60, 320);
        g.globalCompositeOperation = 'lighter';
        // deep concentric gravity mass rings
        for (let r = 1; r <= 5; r++) {
          const rad = (36 + r * 44) * (0.35 + 0.65 * k) + lowE * 34;
          g.strokeStyle = rgb(META.b, (0.32 - r * 0.05) * k); g.lineWidth = lerp(0.8, 3.2, k);
          g.beginPath(); g.ellipse(cx, cy, rad * 1.35, rad * 0.78, 0, 0, TAU); g.stroke();
        }
        // central vibrating body ribbon (thin hairline vs thick molten bronze mass)
        const thick = lerp(2.2, 58 + lowE * 52, k);
        g.beginPath();
        for (let i = 0; i <= 120; i++) {
          const u = i / 120, x = w * (0.14 + u * 0.8);
          const env = Math.sin(u * Math.PI);
          const v = (B.wave[(i * 4) % B.wave.length] || 0) * (50 + lowE * 70) * env;
          const y = cy + v - thick * 0.5 * env;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        for (let i = 120; i >= 0; i--) {
          const u = i / 120, x = w * (0.14 + u * 0.8);
          const env = Math.sin(u * Math.PI);
          const v = (B.wave[(i * 4) % B.wave.length] || 0) * (50 + lowE * 70) * env;
          g.lineTo(x, cy + v + thick * 0.5 * env);
        }
        g.closePath();
        const gr = g.createLinearGradient(0, cy - 60, 0, cy + 60);
        gr.addColorStop(0, rgb(META.b, 0.25 + 0.5 * k)); gr.addColorStop(0.5, rgb(META.a, 0.75)); gr.addColorStop(1, rgb(META.b, 0.25 + 0.5 * k));
        g.fillStyle = gr; g.fill();
        glow(g, cx, cy, 45 + thick * 1.8, META.a, 0.22 + lowE * 0.45 * k);
        g.globalCompositeOperation = 'source-over';
      }

      // subtle morph indicator bar on right
      const mx = w - 210, my = 148, mw = 175;
      g.fillStyle = 'rgba(255,255,255,.1)'; rrect(g, mx, my, mw, 6, 3); g.fill();
      g.fillStyle = rgb(META.a, 0.9); rrect(g, mx, my, Math.max(6, mw * k), 6, 3); g.fill();
      label(g, `${META.off}  ↔  ${META.on}`, mx + mw, my - 14, 'rgba(255,255,255,.62)', 11, 'right');
      label(g, `${Math.round(k * 100)}%`, mx + mw, my + 18, rgb(META.a, 0.9), 12, 'right', 600);
      vignette(g, w, h, 0.48);
    });
  });

  /* ====================================================================== */
  /* SCENE as_harmonics — S151 Harmonic richness (12-partial additive synth) */
  /* ====================================================================== */
  scene('as_harmonics', (ctx) => {
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = [255, 195, 110], PAL2 = [135, 210, 255];
    const ui = mkUI(ctx, rgb(PAL));
    const N = 12;
    const PRESETS = [
      { name: '纯正弦 · 仅基频', amps: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], cap: '只有基频，干净却单调平板' },
      { name: '温润木管 · 奇次', amps: [1, 0.08, 0.58, 0.05, 0.34, 0.03, 0.2, 0.02, 0.12, 0.01, 0.06, 0], cap: '奇次泛音主导，温润圆厚' },
      { name: '饱满弦乐 · 全泛音', amps: [1, 0.72, 0.52, 0.42, 0.34, 0.28, 0.22, 0.18, 0.14, 0.11, 0.08, 0.06], cap: '12 层泛音层层叠起，纹理鲜活饱满' },
      { name: '钟磬闪烁 · 金属感', amps: [0.9, 0.35, 0.7, 0.2, 0.62, 0.15, 0.48, 0.4, 0.12, 0.34, 0.28, 0.22], cap: '高次泛音高亮，如金属铃磬般清脆' },
    ];
    const amps = PRESETS[2].amps.slice(), curAmps = PRESETS[2].amps.slice();
    const SCALE = [48, 52, 55, 57, 60, 62, 64]; // C3..E4
    let curMidi = 52, noteT = 0, noteIdx = 0;

    let oscs = [], pGains = [], envG = null;
    if (A.ok) {
      const verb = A.reverb(2.2, 2.5, 0.28, B.input);
      envG = gainN(ac, 0.22, B.input); envG.connect(verb);
      for (let k = 0; k < N; k++) {
        const pg = gainN(ac, 0, envG);
        const o = oscN(B, ac, 'sine', A.mtof(curMidi) * (k + 1), pg);
        o.detune.value = (k % 2 ? 1 : -1) * k * 0.7;
        oscs.push(o); pGains.push(pg);
      }
    }
    function triggerNote(midi) {
      curMidi = midi; noteT = ctx.t;
      if (!A.ok) return;
      const t = ac.currentTime, f0 = A.mtof(midi);
      for (let k = 0; k < N; k++) {
        const fk = clamp(f0 * (k + 1), 20, 16500);
        oscs[k].frequency.setTargetAtTime(fk, t, 0.02);
      }
      envG.gain.cancelScheduledValues(t);
      envG.gain.setTargetAtTime(0.28, t, 0.04);
      envG.gain.setTargetAtTime(0.15, t + 0.3, 0.45);
    }
    const mel = [52, 55, 57, 60, 55, 52, 50, 52];
    ctx.every(1950, () => { triggerNote(mel[noteIdx++ % mel.length]); });
    ctx.after(150, () => triggerNote(52));

    const seg = ui.seg(PRESETS.map((p) => p.name), 2, (i) => {
      PRESETS[i].amps.forEach((v, k) => (amps[k] = v));
      ctx.caption(PRESETS[i].cap, 1600);
    });

    // interactive drawbar dragging
    let barRect = { x: 0, y: 0, w: 0, h: 0 }, dragging = false, lastTap = 0;
    function paintBar(p) {
      const u = (p.x - barRect.x) / Math.max(1, barRect.w);
      const v = 1 - (p.y - barRect.y) / Math.max(1, barRect.h);
      if (u >= -0.02 && u <= 1.02 && v >= -0.1 && v <= 1.15) {
        const idx = clamp(Math.floor(u * N), 0, N - 1);
        amps[idx] = clamp(v, 0, 1);
        return true;
      }
      return false;
    }
    ctx.on('down', (p) => {
      dragging = true;
      if (!paintBar(p) && ctx.t - lastTap > 0.12) {
        lastTap = ctx.t;
        triggerNote(SCALE[clamp(Math.floor(p.nx * SCALE.length), 0, SCALE.length - 1)]);
      }
    });
    ctx.on('move', (p) => { if (dragging) paintBar(p); });
    ctx.on('up', () => { dragging = false; });

    let lastUpd = 0;
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update();
      let sum = 0;
      for (let k = 0; k < N; k++) { curAmps[k] += (amps[k] - curAmps[k]) * Math.min(1, dt * 10); sum += curAmps[k]; }
      const norm = Math.max(1, Math.sqrt(sum));
      if (A.ok && t - lastUpd > 0.03) {
        lastUpd = t;
        const f0 = A.mtof(curMidi);
        for (let k = 0; k < N; k++) {
          const valid = f0 * (k + 1) < 15500 ? 1 : 0;
          setT(ac, pGains[k].gain, (curAmps[k] / norm) * 0.55 * valid, 0.04);
        }
      }

      backdrop(g, w, h, '#19130b', '#030306', 0.56, 0.4);
      // top vibrating composite harmonic wave
      const wx = Math.max(56, w * 0.1), ww = w - wx * 2, wy = h * 0.31, wh = Math.min(105, h * 0.14);
      g.fillStyle = 'rgba(0,0,0,.3)'; rrect(g, wx - 16, wy - wh - 24, ww + 32, wh * 2 + 44, 16); g.fill();
      g.globalCompositeOperation = 'lighter';
      // draw individual faint harmonic ghost waves + bold composite sum
      const activeCount = curAmps.filter((v) => v > 0.04).length;
      for (let k = 1; k < N; k++) {
        if (curAmps[k] < 0.04) continue;
        const col = mix3(PAL, PAL2, k / (N - 1));
        g.beginPath();
        for (let i = 0; i <= 140; i++) {
          const u = i / 140, x = wx + u * ww;
          const y = wy - Math.sin(u * TAU * (k + 1) + t * (2 + k * 0.6)) * curAmps[k] * wh * 0.42 * Math.sin(u * Math.PI);
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = rgb(col, curAmps[k] * 0.25); g.lineWidth = 1.1; g.stroke();
      }
      g.beginPath();
      for (let i = 0; i <= 180; i++) {
        const u = i / 180, x = wx + u * ww;
        let s = 0;
        for (let k = 0; k < N; k++) s += curAmps[k] * Math.sin(u * TAU * (k + 1) + t * (2.4 + k * 0.35));
        const y = wy - (s / norm) * wh * 0.72 * Math.sin(u * Math.PI);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.strokeStyle = rgb(mix3(PAL, [255, 255, 255], 0.3), 0.95); g.lineWidth = 2.8; g.stroke();
      g.globalCompositeOperation = 'source-over';
      label(g, `合成波形 · 基频 ${A.mtof(curMidi).toFixed(0)} Hz · 活跃泛音 ${activeCount} 层`, wx, wy - wh - 8, 'rgba(255,255,255,.68)', 12, 'left');
      label(g, activeCount <= 1 ? '纯正弦：无泛音纹理' : '点击上方空白可换音高，滑动下方柱体自由调泛音', wx + ww, wy - wh - 8, rgb(PAL, 0.78), 11, 'right');

      // interactive 12 harmonic drawbars (placed right-of-bottom-left-card so nothing overlaps!)
      const bx = Math.max(w * 0.42, 485), bw = Math.max(240, w - bx - 48), by = h * 0.54, bh = Math.min(220, h * 0.3);
      barRect = { x: bx, y: by, w: bw, h: bh };
      g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, bx - 16, by - 26, bw + 32, bh + 58, 14); g.fill();
      label(g, '泛音列拉杆（上下滑动可调）', bx, by - 10, 'rgba(255,255,255,.68)', 12, 'left');
      const gap = 8, colW = (bw - gap * (N - 1)) / N;
      for (let k = 0; k < N; k++) {
        const x = bx + k * (colW + gap), v = curAmps[k];
        const col = mix3(PAL, PAL2, k / (N - 1));
        g.fillStyle = 'rgba(255,255,255,.06)'; rrect(g, x, by, colW, bh, 6); g.fill();
        const fh = Math.max(4, v * bh);
        const gr = g.createLinearGradient(0, by + bh, 0, by + bh - fh);
        gr.addColorStop(0, rgb(col, 0.3)); gr.addColorStop(1, rgb(mix3(col, [255, 255, 255], 0.3), 0.92));
        g.fillStyle = gr; rrect(g, x, by + bh - fh, colW, fh, 6); g.fill();
        if (v > 0.1) glow(g, x + colW / 2, by + bh - fh, 18 + v * 22, col, v * 0.45);
        label(g, k === 0 ? 'f₁' : (k + 1) + 'f', x + colW / 2, by + bh + 15, 'rgba(255,255,255,.55)', 10);
      }
      vignette(g, w, h, 0.48);
    });
  });

  /* ====================================================================== */
  /* SCENE as_separate — S152 Instrument separation (5 visual ribbon lanes) */
  /* ====================================================================== */
  scene('as_separate', (ctx) => {
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const ui = mkUI(ctx, '#7ce8c8');
    let sep = 1, blend = 1, solo = -1;
    const PARTS = [
      { id: 'voice', name: '人声 · 中高频', col: [255, 205, 130], pan: 0.0, eq: ['peaking', 2200, 1.0, 3.5], hist: new Float32Array(120) },
      { id: 'guitar', name: '吉他 · 左侧清脆', col: [130, 215, 255], pan: -0.72, eq: ['highpass', 360, 0.7, 0], hist: new Float32Array(120) },
      { id: 'keys', name: '电钢琴 · 右侧铺底', col: [195, 155, 255], pan: 0.68, eq: ['peaking', 850, 0.9, 1.5], hist: new Float32Array(120) },
      { id: 'bass', name: '贝斯 · 低频稳托', col: [120, 240, 185], pan: -0.15, eq: ['lowpass', 380, 0.8, 0], hist: new Float32Array(120) },
      { id: 'drums', name: '鼓组 · 脉冲骨架', col: [255, 135, 130], pan: 0.22, eq: ['peaking', 4500, 0.9, 2.5], hist: new Float32Array(120) },
    ];
    let hi = 0;
    const dests = {};
    const mudVerb = A.ok ? A.reverb(2.6, 1.8, 1, B.input) : null;
    PARTS.forEach((p) => {
      p.lvl = 0;
      if (!A.ok) { dests[p.id] = null; return; }
      p.in = gainN(ac, 1, null); dests[p.id] = p.in;
      p.mud = bq(ac, 'peaking', 320, 0.9, null, 0); p.in.connect(p.mud);
      p.carve = bq(ac, p.eq[0], p.eq[1], p.eq[2], null, p.eq[3]); p.mud.connect(p.carve);
      p.g = gainN(ac, 1, null); p.carve.connect(p.g);
      p.panN = ac.createStereoPanner(); p.panN.pan.value = p.pan; p.g.connect(p.panN); p.panN.connect(B.input);
      p.send = gainN(ac, 0.05, mudVerb); p.g.connect(p.send);
      p.m = B.meter(p.in);
    });
    const band = mkBand(ctx, B, dests, { bpm: 92, vol: { voice: 0.9, guitar: 0.85, keys: 0.95, bass: 1.0, drums: 0.8 } });
    ui.seg(['糊成一团 · 相互掩蔽', '分离度高 · 各自清晰'], 1, (i) => {
      sep = i; ctx.caption(i ? '频段与声像分开，每条线都能跟住' : '中低频叠在一起，乐器互相吞没', 1600);
    });

    const laneY = (i, h) => lerp(h * 0.44, h * (0.23 + i * 0.125), blend);
    ctx.on('down', (p) => {
      let best = -1, bd = 44;
      PARTS.forEach((pt, i) => {
        const d = Math.abs(p.y - laneY(i, C.h));
        if (d < bd) { bd = d; best = i; }
      });
      solo = solo === best ? -1 : best;
      if (solo >= 0) ctx.caption(`聚焦聆听：${PARTS[solo].name}`, 1200);
    });

    let lastUpd = 0;
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update(); band.seq.pos();
      blend += (sep - blend) * Math.min(1, dt * 4);
      hi = (hi + 1) % 120;
      PARTS.forEach((p) => {
        const L = p.m ? p.m() : 0;
        p.lvl = Math.max(L * 6, p.lvl * 0.86);
        p.hist[hi] = clamp(p.lvl, 0, 1.3);
      });
      if (A.ok && t - lastUpd > 0.04) {
        lastUpd = t;
        PARTS.forEach((p, i) => {
          const focus = solo < 0 ? 1 : solo === i ? 1.25 : 0.22;
          setT(ac, p.g.gain, focus, 0.08);
          setT(ac, p.panN.pan, p.pan * blend, 0.08);
          setT(ac, p.mud.gain, lerp(7.5, -2.5, blend), 0.08);
          setT(ac, p.send.gain, lerp(0.45, 0.05, blend) * focus, 0.08);
          if (p.eq[0] === 'peaking') setT(ac, p.carve.gain, p.eq[3] * blend, 0.08);
          else if (p.eq[0] === 'highpass') setT(ac, p.carve.frequency, lerp(60, p.eq[1], blend), 0.08);
          else if (p.eq[0] === 'lowpass') setT(ac, p.carve.frequency, lerp(4500, p.eq[1], blend), 0.08);
        });
      }

      backdrop(g, w, h, '#091820', '#020408', 0.56, 0.45);
      const sx = Math.max(70, w * 0.09), sw = w - sx - 60;
      // muddy collision cloud when collapsed
      if (1 - blend > 0.04) {
        glow(g, w * 0.52, h * 0.44, Math.min(w, h) * 0.32, [130, 125, 118], (1 - blend) * (0.28 + B.level * 0.8));
      }
      g.globalCompositeOperation = 'lighter';
      PARTS.forEach((p, idx) => {
        const y0 = laneY(idx, h);
        const dim = solo < 0 ? 1 : solo === idx ? 1 : 0.22;
        const thick = lerp(26, 15, blend);
        g.beginPath();
        for (let i = 0; i < 120; i++) {
          const v = p.hist[(hi + i + 1) % 120];
          const x = sx + (i / 119) * sw;
          const wob = Math.sin(i * 0.22 + t * 4 + idx) * (1 - blend) * 14;
          const y = y0 - v * thick + wob;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        for (let i = 119; i >= 0; i--) {
          const v = p.hist[(hi + i + 1) % 120];
          const x = sx + (i / 119) * sw;
          const wob = Math.sin(i * 0.22 + t * 4 + idx) * (1 - blend) * 14;
          g.lineTo(x, y0 + v * thick + wob);
        }
        g.closePath();
        g.fillStyle = rgb(p.col, (0.22 + p.lvl * 0.28) * dim * lerp(0.65, 1, blend)); g.fill();
        // crisp centerline
        g.beginPath();
        for (let i = 0; i < 120; i++) {
          const v = p.hist[(hi + i + 1) % 120];
          const x = sx + (i / 119) * sw;
          const y = y0 + Math.sin(i * 0.35 - t * 8 + idx * 1.4) * v * 10 * blend;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = rgb(mix3(p.col, [255, 255, 255], 0.4), (0.35 + p.lvl * 0.6) * dim * lerp(0.35, 1, blend));
        g.lineWidth = solo === idx ? 2.6 : 1.5; g.stroke();
        // right leading bead
        glow(g, sx + sw, y0, 14 + p.lvl * 34, p.col, (0.3 + p.lvl * 0.6) * dim);
        if (blend > 0.25) {
          label(g, p.name, sx + sw - 10, y0 - 20, rgb(mix3(p.col, [255, 255, 255], 0.4), 0.85 * blend * dim), 11, 'right', solo === idx ? 600 : 400);
        }
      });
      g.globalCompositeOperation = 'source-over';
      if (solo >= 0) label(g, '再次点击取消独奏', w - 34, 146, 'rgba(255,255,255,.55)', 11, 'right');
      else label(g, '点击任意光带可单独聚焦该乐器', w - 34, 146, 'rgba(255,255,255,.45)', 11, 'right');
      vignette(g, w, h, 0.45);
    });
  });

  /* ====================================================================== */
  /* SCENE as_dynamics — S153 contrast | S154 transient | S155 sub | S156 punch */
  /* ====================================================================== */
  scene('as_dynamics', (ctx) => {
    const mode = ctx.params.mode || 'contrast';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx, { fft: 2048, smooth: 0.72 });
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      contrast: { a: [255, 200, 110], b: [130, 195, 255], bg0: '#1c140a', bg1: '#030307' },
      transient: { a: [115, 245, 225], b: [255, 230, 145], bg0: '#071d1d', bg1: '#020406' },
      sub: { a: [130, 155, 255], b: [185, 115, 255], bg0: '#0a0c24', bg1: '#010105' },
      punch: { a: [255, 125, 95], b: [255, 210, 125], bg0: '#220e0a', bg1: '#030203' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));

    /* ---------- S153 Dynamic Contrast ---------- */
    if (mode === 'contrast') {
      let dynamic = 1, blend = 1, curDyn = 0.25, phaseName = 'pp 轻声';
      let pre = null, dynG = null, flatG = null;
      if (A.ok) {
        pre = gainN(ac, 1, null);
        // clean dynamic path
        dynG = gainN(ac, 1, B.input); pre.connect(dynG);
        // squashed loudness-war path (boost -> heavy compressor + soft clip -> matched RMS)
        const boost = gainN(ac, 3.6, null); pre.connect(boost);
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -34; comp.knee.value = 4; comp.ratio.value = 18;
        comp.attack.value = 0.002; comp.release.value = 0.08;
        const lim = ac.createWaveShaper(); lim.curve = curveTanh(1.9);
        flatG = gainN(ac, 0, B.input);
        boost.connect(comp); comp.connect(lim); lim.connect(flatG);
      }
      const dynOf = (st) => {
        if (st < 28) return 0.2; // pp quiet whisper
        if (st < 44) return lerp(0.24, 0.92, (st - 28) / 16); // crescendo
        if (st < 60) return 1.08; // ff explosive peak
        return 0.45; // exhale
      };
      const band = mkBand(ctx, B, { drums: pre, bass: pre, keys: pre, voice: pre, guitar: pre }, {
        bpm: 92, dyn: dynOf, vol: { drums: 0.95, bass: 1.0, keys: 1.0, voice: 0.85, guitar: 0.85 },
      });
      ui.seg(['动态压平 · 响度一致', '高动态起伏 · 有呼吸'], 1, (i) => {
        dynamic = i;
        ctx.caption(i ? '从耳语到爆发，音乐真正有了呼吸' : '全程拉满压平，虽响却毫无张力', 1700);
      });
      ctx.on('down', () => {
        if (!A.ok) return;
        A.chord([50, 57, 62, 65, 69], { midi: true, type: 'sawtooth', filter: 'lowpass', freq: 1800, dur: 0.45, release: 0.8, gain: 0.28, dest: pre });
        A.thump({ freq: 130, to: 44, dur: 0.35, gain: 0.72, dest: pre });
      });

      const hist = new Float32Array(220); let hi = 0;
      const rings = [];
      let lastUpd = 0, lastSt = -1;
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); band.seq.pos();
        blend += (dynamic - blend) * Math.min(1, dt * 4);
        const st = Math.max(0, band.seq.cur);
        curDyn = dynOf(st);
        phaseName = st < 28 ? 'pp · 轻声耳语' : st < 44 ? 'cresc. · 渐强蓄力' : st < 60 ? 'ff · 强奏爆发' : 'dim. · 回落呼吸';
        if (st !== lastSt) {
          lastSt = st;
          if ((st === 48 || st === 52 || st === 56) && dynamic) rings.push({ r: 30, a: 0.9 });
        }
        if (A.ok && t - lastUpd > 0.04) {
          lastUpd = t;
          setT(ac, dynG.gain, blend, 0.08);
          setT(ac, flatG.gain, (1 - blend) * 0.44, 0.08);
        }
        hist[hi++ % hist.length] = clamp(B.level * 5.2, 0, 1.4);

        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.46);
        const cx = w * 0.56, cy = h * 0.37;
        const lv = clamp(B.level * 4.5, 0, 1.3);
        const orbR = lerp(52, 22 + lv * 105, blend);
        g.globalCompositeOperation = 'lighter';
        glow(g, cx, cy, orbR * 2.5, mix3(PAL.b, PAL.a, clamp(curDyn)), 0.2 + lv * 0.48);
        g.fillStyle = rgb(mix3(PAL.b, PAL.a, clamp(curDyn)), 0.88);
        g.beginPath(); g.arc(cx, cy, Math.max(12, orbR * 0.55), 0, TAU); g.fill();
        for (let i = rings.length - 1; i >= 0; i--) {
          const rn = rings[i]; rn.r += dt * 260; rn.a -= dt * 1.1;
          if (rn.a <= 0) { rings.splice(i, 1); continue; }
          g.strokeStyle = rgb(PAL.a, rn.a * 0.7); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, rn.r, 0, TAU); g.stroke();
        }
        g.globalCompositeOperation = 'source-over';
        label(g, dynamic ? phaseName : '全程被压缩器顶在天花板', cx, cy + 120, rgb(PAL.a, 0.9), 13, 'center', 600);

        // right-lower scrolling crest timeline (clear of bottom-left info card)
        const tx = Math.max(w * 0.42, 485), tw = Math.max(220, w - tx - 48), ty = h * 0.69, th = Math.min(82, h * 0.11);
        g.fillStyle = 'rgba(0,0,0,.38)'; rrect(g, tx - 14, ty - th - 26, tw + 28, th * 2 + 48, 12); g.fill();
        if (blend < 0.5) {
          g.strokeStyle = 'rgba(255,110,95,.55)'; g.setLineDash([5, 5]);
          g.beginPath(); g.moveTo(tx, ty - th * 0.62); g.lineTo(tx + tw, ty - th * 0.62); g.moveTo(tx, ty + th * 0.62); g.lineTo(tx + tw, ty + th * 0.62); g.stroke(); g.setLineDash([]);
        }
        for (let i = 0; i < hist.length; i++) {
          const v = hist[(hi + i) % hist.length];
          const x = tx + (i / hist.length) * tw, barH = clamp(v, 0, 1) * th;
          g.fillStyle = rgb(mix3(PAL.b, PAL.a, v), 0.35 + v * 0.55);
          g.fillRect(x, ty - barH, tw / hist.length + 0.6, barH * 2);
        }
        label(g, '实时响度包络时间轴', tx, ty - th - 10, 'rgba(255,255,255,.65)', 11, 'left');
        label(g, blend > 0.5 ? '动态范围 ≈ DR 16 dB' : '动态范围 ≈ DR 3 dB（压扁）', tx + tw, ty - th - 10, rgb(PAL.a, 0.9), 11, 'right', 600);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S154 Transient Definition ---------- */
    if (mode === 'transient') {
      let crisp = 1, blend = 1, pre = null, lp = null, smearV = null, smearG = null;
      if (A.ok) {
        pre = gainN(ac, 1, null);
        lp = bq(ac, 'lowpass', 18000, 0.7, B.input); pre.connect(lp);
        smearV = A.reverb(0.55, 2.2, 1, B.input);
        smearG = gainN(ac, 0, smearV); pre.connect(smearG);
      }
      const sparks = [];
      let hitT = -9, hitKind = 'rim';
      const fireHit = (kind, w, px, py) => {
        hitKind = kind; hitT = ctx.t;
        const c = crisp;
        if (A.ok) {
          if (kind === 'rim') {
            if (c) {
              A.click({ when: w, filter: 'bandpass', freq: 2400, q: 5, dur: 0.018, gain: 0.58, dest: pre });
              A.tone(920, { when: w, type: 'triangle', attack: 0.001, dur: 0.012, release: 0.05, gain: 0.16, dest: pre });
            } else {
              A.click({ when: w + 0.018, filter: 'lowpass', freq: 1400, q: 0.7, dur: 0.09, gain: 0.25, dest: pre });
              A.tone(860, { when: w, type: 'sine', attack: 0.045, dur: 0.06, release: 0.14, gain: 0.15, dest: pre });
            }
          } else if (kind === 'pluck') {
            const note = U.pick([57, 60, 62, 64, 67, 69, 72]);
            if (c) A.pluck(A.mtof(note), { when: w, gain: 0.26, dur: 0.95, damp: 0.992, bright: 0.88, dest: pre });
            else A.tone(A.mtof(note), { when: w, type: 'triangle', attack: 0.05, dur: 0.25, release: 0.4, filter: 'lowpass', freq: 1100, gain: 0.22, dest: pre });
          } else {
            A.thump({ when: w, freq: c ? 175 : 95, to: 48, dur: c ? 0.16 : 0.34, gain: 0.6, click: !!c, dest: pre });
          }
        }
        const sx = px ?? C.w * 0.56, sy = py ?? C.h * 0.44;
        const n = c ? 16 : 6;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + Math.random() * 0.3;
          const sp = c ? U.rand(180, 420) : U.rand(35, 95);
          sparks.push({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: 1, crisp: !!c });
        }
      };
      const seq = mkSeq(ctx, {
        bpm: 104, spb: 4, steps: 16,
        onStep(st, w) {
          if (st === 0 || st === 10) fireHit('kick', w);
          else if (st === 4 || st === 12) fireHit('rim', w);
          else if (st === 2 || st === 6 || st === 9 || st === 14) fireHit('pluck', w);
          else if (st % 2 === 1 && crisp && A.ok) A.hat({ when: w, freq: 8500, dur: 0.02, gain: 0.055, dest: pre });
        },
      });
      ui.seg(['瞬态模糊 · 拖泥带水', '瞬态清晰 · 干脆利落'], 1, (i) => {
        crisp = i;
        ctx.caption(i ? '1.5 ms 锋利起音，鼓点拨弦爽脆利落' : '起音被拉圆拉糊，像隔着厚海绵敲击', 1600);
      });
      let lastClick = 0;
      ctx.on('down', (p) => { if (ctx.t - lastClick > 0.06) { lastClick = ctx.t; fireHit('rim', 0, p.x, p.y); } });

      let lastUpd = 0;
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); seq.pos();
        blend += (crisp - blend) * Math.min(1, dt * 6);
        if (A.ok && t - lastUpd > 0.04) {
          lastUpd = t;
          setT(ac, lp.frequency, lerp(2100, 18000, blend), 0.06);
          setT(ac, smearG.gain, lerp(0.55, 0.02, blend), 0.06);
        }
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
        // High-speed 0-60ms Attack Envelope Magnifier
        const gx = Math.max(w * 0.14, 70), gw = w - gx * 2, gy = h * 0.46, gh = Math.min(175, h * 0.24);
        const age = clamp(t - hitT, 0, 0.45);
        const pulse = Math.exp(-age * 7);
        g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, gx - 16, gy - gh - 30, gw + 32, gh + 66, 16); g.fill();
        // ms grid ticks
        [0, 10, 20, 40, 60].forEach((ms) => {
          const x = gx + (ms / 60) * gw;
          g.strokeStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x, gy - gh); g.lineTo(x, gy); g.stroke();
          label(g, ms + ' ms', x, gy + 16, 'rgba(255,255,255,.4)', 10);
        });
        // draw ghost comparison envelope + live active attack envelope
        const envVal = (ms, k) => {
          const atk = lerp(22, 1.5, k), dec = lerp(32, 14, k);
          if (ms < atk) return Math.pow(ms / atk, lerp(1.8, 0.5, k));
          return Math.exp(-(ms - atk) / dec);
        };
        g.beginPath();
        for (let i = 0; i <= 120; i++) {
          const ms = (i / 120) * 60;
          const v = envVal(ms, 1 - blend) * (0.55 + pulse * 0.45);
          const x = gx + (i / 120) * gw, y = gy - v * gh * 0.88;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.4; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]);

        g.beginPath();
        for (let i = 0; i <= 140; i++) {
          const ms = (i / 140) * 60;
          const v = envVal(ms, blend) * (0.4 + pulse * 0.65);
          const x = gx + (i / 140) * gw, y = gy - v * gh * 0.92;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = rgb(blend > 0.5 ? PAL.a : [220, 150, 130], 0.96); g.lineWidth = lerp(5, 2.5, blend); g.stroke();
        // peak impact glow
        const peakX = gx + (lerp(22, 1.5, blend) / 60) * gw, peakY = gy - (0.4 + pulse * 0.65) * gh * 0.92;
        glow(g, peakX, peakY, 22 + pulse * 60, blend > 0.5 ? PAL.a : [220, 150, 130], 0.35 + pulse * 0.6);

        // crisp geometric sparks
        g.globalCompositeOperation = 'lighter';
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.92; s.vy *= 0.92; s.a -= dt * (s.crisp ? 2.4 : 1.3);
          if (s.a <= 0) { sparks.splice(i, 1); continue; }
          if (s.crisp) {
            g.strokeStyle = rgb(PAL.b, s.a * 0.9); g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035); g.stroke();
          } else {
            glow(g, s.x, s.y, 18, [180, 140, 130], s.a * 0.35);
          }
        }
        g.globalCompositeOperation = 'source-over';
        label(g, '起音瞬间放大镜（0–60 毫秒）', gx, gy - gh - 12, 'rgba(255,255,255,.68)', 12, 'left');
        label(g, blend > 0.5 ? '上升沿 1.5 ms · 边缘锋利' : '上升沿 22 ms · 边缘圆钝糊开', gx + gw, gy - gh - 12, rgb(PAL.a, 0.9), 12, 'right', 600);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S155 Sub-Bass Extension ---------- */
    if (mode === 'sub') {
      let cfg = 2, pre = null, hp = null, midPk = null, subSh = null;
      if (A.ok) {
        pre = gainN(ac, 1, null);
        hp = bq(ac, 'highpass', 24, 0.85, null);
        midPk = bq(ac, 'peaking', 115, 1.1, null, 0);
        subSh = bq(ac, 'lowshelf', 58, 0.7, B.input, 5);
        pre.connect(hp); hp.connect(midPk); midPk.connect(subSh);
      }
      const NOTES = [
        { m: 40, name: 'E2 · 82 Hz' }, { m: 36, name: 'C2 · 65 Hz' }, { m: 33, name: 'A1 · 55 Hz' },
        { m: 31, name: 'G1 · 49 Hz' }, { m: 29, name: 'F1 · 44 Hz' }, { m: 26, name: 'D1 · 37 Hz' },
      ];
      let curNote = NOTES[0], curHz = 82, noteT = 0;
      const verb = A.ok ? A.reverb(2.5, 2.5, 0.25, B.input) : null;
      const seq = mkSeq(ctx, {
        bpm: 76, spb: 2, steps: 24,
        onStep(st, w) {
          const idx = (st >> 2) % NOTES.length, n = NOTES[idx], s = st & 3;
          const f = A.mtof(n.m);
          if (s === 0) {
            A.tone(f, { when: w, type: 'sine', attack: 0.05, dur: 1.4, release: 0.5, gain: 0.44, dest: pre });
            A.tone(f * 2, { when: w, type: 'triangle', attack: 0.04, dur: 1.1, release: 0.45, gain: 0.085, dest: pre });
            A.tone(f * 3, { when: w, type: 'sine', attack: 0.02, dur: 0.45, release: 0.5, gain: 0.025, dest: pre });
            A.thump({ when: w, freq: Math.max(70, f * 2.2), to: Math.max(32, f), dur: 0.45, gain: 0.35, click: false, dest: pre });
          }
          if (s === 2) A.click({ when: w, filter: 'bandpass', freq: 1800, q: 4, dur: 0.025, gain: 0.14, dest: verb || B.input });
        },
        onVisual(st) {
          if (st % 4 === 0) { curNote = NOTES[(st >> 2) % NOTES.length]; curHz = A.mtof(curNote.m); noteT = ctx.t; }
        },
      });
      const apply = () => {
        if (!A.ok) return;
        setT(ac, hp.frequency, [96, 84, 24][cfg], 0.09);
        setT(ac, midPk.gain, [0, 8.5, 0][cfg], 0.09);
        setT(ac, subSh.gain, [-12, -8, 5.5][cfg], 0.09);
      };
      apply();
      ui.seg(['低频截断 (>90Hz)', '仅中低频更响 (115Hz)', '深沉下潜 (至 37Hz)'], 2, (i) => {
        cfg = i; apply();
        ctx.caption(['90 Hz 以下被切掉，深音阶失去重量', '只是 115 Hz 更轰，并不等于下潜深', '极低频稳稳沉入 37 Hz 深海，规模感扑面而来'][i], 1800);
      });
      let smoothHz = 82;
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); seq.pos();
        const effHz = cfg === 0 ? Math.max(92, curHz) : cfg === 1 ? Math.max(96, curHz) : curHz;
        smoothHz += (effHz - smoothHz) * Math.min(1, dt * 4);
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.65);

        const topY = 148, botY = h - 72;
        const hzToY = (hz) => topY + (1 - Math.log(clamp(hz, 28, 220) / 28) / Math.log(220 / 28)) * (botY - topY);
        const depthY = hzToY(smoothHz);
        const subE = B.band(28, 120);

        // depth strata lines
        [200, 120, 90, 60, 45, 32].forEach((hz) => {
          const y = hzToY(hz);
          g.strokeStyle = hz === 90 && cfg < 2 ? 'rgba(255,105,105,.55)' : 'rgba(140,165,255,.1)';
          g.lineWidth = hz === 90 && cfg < 2 ? 1.8 : 1;
          if (hz === 90 && cfg < 2) g.setLineDash([7, 6]);
          g.beginPath(); g.moveTo(w * 0.08, y); g.lineTo(w * 0.92, y); g.stroke(); g.setLineDash([]);
          label(g, hz + ' Hz', w * 0.92 - 6, y - 10, hz <= 45 ? rgb(PAL.b, 0.72) : 'rgba(255,255,255,.4)', 11, 'right');
        });
        if (cfg < 2) {
          const cutY = hzToY(90);
          g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, cutY, w, h - cutY);
          label(g, cfg === 0 ? '✕ 90 Hz 以下深海区已截断' : '▲ 能量堆在 115 Hz 轰鸣，未能真正下潜', w * 0.56, cutY + 24, 'rgba(255,130,120,.88)', 12);
        }

        // massive abyssal gravity wave at current frequency depth
        g.globalCompositeOperation = 'lighter';
        for (let layer = 0; layer < 4; layer++) {
          const ly = depthY + (layer - 1.5) * 16;
          g.beginPath();
          for (let i = 0; i <= 140; i++) {
            const u = i / 140, x = w * (0.08 + u * 0.84);
            const env = Math.sin(u * Math.PI);
            const y = ly + Math.sin(u * (3.5 + smoothHz / 45) * Math.PI + t * 2.2 + layer) * (18 + subE * 58) * env;
            i ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = rgb(mix3(PAL.a, PAL.b, layer / 3), (0.65 - layer * 0.12) * (0.4 + subE * 0.9));
          g.lineWidth = 3.2 - layer * 0.5; g.stroke();
        }
        glow(g, w * 0.56, depthY, 85 + subE * 140, cfg === 2 ? PAL.b : PAL.a, 0.25 + subE * 0.45);
        g.globalCompositeOperation = 'source-over';
        label(g, `当前基音 ${curNote.name}`, w * 0.56, Math.max(topY + 20, depthY - 34), '#fff', 14, 'center', 600);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S156 Punch ---------- */
    let cfg = 2, hitT = -9, coneVel = 0, coneDisp = 0;
    const rings = [];
    const firePunch = (w, isDownbeat) => {
      if (A.ok) {
        if (cfg === 0) { // soft weak
          A.thump({ when: w, freq: 88, to: 55, dur: 0.28, gain: 0.32, click: false, dest: B.input });
          A.tone(A.mtof(36), { when: w, type: 'sine', attack: 0.04, dur: 0.2, release: 0.14, gain: 0.16, dest: B.input });
        } else if (cfg === 1) { // loose boomy
          A.thump({ when: w, freq: 105, to: 42, dur: 0.72, gain: 0.68, click: false, dest: B.input });
          A.tone(A.mtof(36), { when: w, type: 'triangle', attack: 0.02, dur: 0.52, release: 0.22, filter: 'lowpass', freq: 240, gain: 0.24, dest: B.input });
        } else { // tight chest punch!
          A.thump({ when: w, freq: 195, to: 52, dur: 0.16, gain: 0.85, click: false, dest: B.input });
          A.click({ when: w, filter: 'bandpass', freq: 2700, q: 1.4, dur: 0.012, gain: 0.42, dest: B.input });
          A.tone(A.mtof(36), { when: w, type: 'sawtooth', attack: 0.002, dur: 0.13, release: 0.05, filter: 'lowpass', freq: 280, filterEnv: 1800, q: 2.5, gain: 0.24, dest: B.input });
        }
      }
      hitT = ctx.t;
      coneVel = cfg === 2 ? 32 : cfg === 1 ? 18 : 7;
      rings.push({ r: 58, a: cfg === 2 ? 0.95 : cfg === 1 ? 0.55 : 0.25, tight: cfg === 2, boomy: cfg === 1 });
      if (cfg === 2 && isDownbeat) { ctx.shake(3.8, 95); ctx.haptic(14); }
    };
    const seq = mkSeq(ctx, {
      bpm: 106, spb: 4, steps: 16,
      onStep(st, w) {
        if (st === 0 || st === 6 || st === 10) firePunch(w, st === 0);
        if ((st === 4 || st === 12) && A.ok) A.snare({ when: w, gain: cfg === 2 ? 0.36 : 0.22, dur: cfg === 2 ? 0.12 : 0.22, dest: B.input });
        if (st % 2 === 0 && A.ok) A.hat({ when: w, gain: 0.06, dur: 0.03, dest: B.input });
      },
    });
    ui.seg(['软绵无力', '松散轰鸣', '紧致冲击力 (Punch)'], 2, (i) => {
      cfg = i;
      ctx.caption(['起音慢、缺乏推动，打不进胸口', '低频尾音拖长发糊，反而没劲', '瞬态+80Hz 紧致爆发，干脆一拳！'][i], 1600);
    });
    let lastTap = 0;
    ctx.on('down', () => { if (ctx.t - lastTap > 0.08) { lastTap = ctx.t; firePunch(0, true); } });

    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update(); seq.pos();
      // spring physics for speaker cone
      const stiff = cfg === 2 ? 260 : cfg === 1 ? 48 : 90;
      const damp = cfg === 2 ? 18 : cfg === 1 ? 3.5 : 10;
      coneVel += (-stiff * coneDisp - damp * coneVel) * dt;
      coneDisp = clamp(coneDisp + coneVel * dt, -1.2, 1.8);

      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.48);
      const cx = w * 0.56, cy = h * 0.47, R = Math.min(w, h) * 0.23;
      const kickR = R * (1 + coneDisp * 0.16);

      // shockwaves
      g.globalCompositeOperation = 'lighter';
      for (let i = rings.length - 1; i >= 0; i--) {
        const rn = rings[i];
        rn.r += dt * (rn.tight ? 440 : rn.boomy ? 140 : 190);
        rn.a -= dt * (rn.tight ? 1.8 : 0.9);
        if (rn.a <= 0) { rings.splice(i, 1); continue; }
        g.strokeStyle = rgb(rn.tight ? PAL.a : rn.boomy ? [190, 140, 80] : [140, 155, 175], rn.a * 0.8);
        g.lineWidth = rn.tight ? 3.5 : rn.boomy ? 16 : 1.5;
        g.beginPath(); g.arc(cx, cy, rn.r, 0, TAU); g.stroke();
      }
      g.globalCompositeOperation = 'source-over';

      // sculpted speaker cone
      glow(g, cx, cy, kickR * 1.9, cfg === 2 ? PAL.a : PAL.b, 0.14 + Math.max(0, coneDisp) * 0.35);
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 10;
      g.beginPath(); g.arc(cx, cy, R * 1.06, 0, TAU); g.stroke();
      const cg = g.createRadialGradient(cx, cy, kickR * 0.12, cx, cy, kickR);
      cg.addColorStop(0, '#2a2224'); cg.addColorStop(0.45, '#121319'); cg.addColorStop(1, '#241e22');
      g.fillStyle = cg; g.beginPath(); g.arc(cx, cy, kickR, 0, TAU); g.fill();
      g.strokeStyle = rgb(PAL.a, 0.35 + Math.max(0, coneDisp) * 0.6); g.lineWidth = 2; g.stroke();
      // dust cap
      const capR = kickR * 0.35;
      const dg = g.createRadialGradient(cx - capR * 0.3, cy - capR * 0.3, 2, cx, cy, capR);
      dg.addColorStop(0, rgb(mix3(PAL.a, [255, 255, 255], 0.35), 0.9)); dg.addColorStop(1, '#1a1214');
      g.fillStyle = dg; g.beginPath(); g.arc(cx, cy, capR, 0, TAU); g.fill();

      // radial pressure bars
      const bars = 36;
      for (let i = 0; i < bars; i++) {
        const a = (i / bars) * TAU;
        const e = Math.max(0, coneDisp) * (0.6 + 0.4 * Math.sin(i * 3 + t * 12));
        const r0 = R * 1.15, r1 = r0 + e * (cfg === 2 ? 58 : 24);
        g.strokeStyle = rgb(PAL.b, 0.25 + e * 0.65); g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      }
      label(g, ['无力 · 软塌', '松散 · 拖尾发糊', '紧致 · 干脆有力（点击可加打一记）'][cfg], cx, cy + R * 1.38, rgb(PAL.b, 0.85), 12);
      vignette(g, w, h, 0.5);
    });
  });

  /* ====================================================================== */
  /* SCENE as_texture — S157 grain | S158 intimate vocal | S159 lo-fi       */
  /* ====================================================================== */
  scene('as_texture', (ctx) => {
    const mode = ctx.params.mode || 'grain';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      grain: { a: [240, 185, 110], b: [200, 130, 85], bg0: '#1c150e', bg1: '#050403' },
      intimate: { a: [255, 180, 155], b: [255, 225, 185], bg0: '#211214', bg1: '#050203' },
      lofi: { a: [245, 175, 125], b: [145, 155, 225], bg0: '#161428', bg1: '#05040a' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));

    /* ---------- S157 Grain / Grit ---------- */
    if (mode === 'grain') {
      let target = 1, morph = 1, dragging = false;
      let pre = null, cleanG = null, gritG = null, sandN = null;
      if (A.ok) {
        pre = gainN(ac, 1, null);
        cleanG = gainN(ac, 0, B.input); pre.connect(cleanG);
        const ws = ac.createWaveShaper(); ws.curve = curveTanh(3.2); ws.oversample = '2x';
        const q = ac.createWaveShaper(); q.curve = curveQuant(52);
        const bp = bq(ac, 'peaking', 1900, 1.0, null, 4.5);
        const lp = bq(ac, 'lowpass', 6800, 0.7, null);
        gritG = gainN(ac, 0.9, B.input);
        pre.connect(ws); ws.connect(q); q.connect(bp); bp.connect(lp); lp.connect(gritG);
        sandN = A.noise('pink', { gain: 0.02, filter: 'bandpass', freq: 2600, q: 1.1, dest: B.input });
      }
      const kit = mkKit(A, pre);
      const blues = [[45, 52, 55, 57, 60], [50, 57, 60, 62, 65], [52, 59, 62, 64, 67], [45, 52, 55, 57, 60]];
      const seq = mkSeq(ctx, {
        bpm: 84, spb: 4, steps: 32,
        onStep(st, w) {
          const bar = st >> 3, s = st & 7, ch = blues[bar % 4];
          if (s === 0) { kit.keys(w, ch, 1.0, 1.35); kit.bass(w, ch[0] - 12, 0.55, 1.0, 0.9); kit.kick(w, 0.72); }
          if (s === 4) kit.snare(w, 0.65);
          if (s === 3 || s === 6) kit.bass(w, ch[0] - 12 + (s === 3 ? 3 : 5), 0.22, 0.85, 0.85);
          if (s % 2 === 0) kit.hat(w, 0.55);
        },
      });
      const seg = ui.seg(['光滑干净', '颗粒质感'], 1, (i) => {
        target = i; ctx.caption(i ? '粗糙微粒与轻微过载，像摸到黑胶与磨砂纸' : '表面抛光平滑，没有粗糙纹理', 1600);
      });
      ctx.on('down', (p) => { dragging = true; target = clamp((p.nx - 0.1) / 0.8, 0, 1); seg.set(target >= 0.5 ? 1 : 0, false); });
      ctx.on('move', (p) => { if (dragging) { target = clamp((p.nx - 0.1) / 0.8, 0, 1); seg.set(target >= 0.5 ? 1 : 0, false); } });
      ctx.on('up', () => { dragging = false; });

      const grains = Array.from({ length: 420 }, () => ({ u: Math.random(), oy: U.rand(-1, 1), sz: U.rand(1, 2.8), ph: Math.random() * TAU }));
      let lastUpd = 0;
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); seq.pos();
        morph += (target - morph) * Math.min(1, dt * 5);
        const lv = clamp(B.level * 5, 0, 1.3);
        if (A.ok && t - lastUpd > 0.04) {
          lastUpd = t;
          setT(ac, cleanG.gain, 1 - morph, 0.08);
          setT(ac, gritG.gain, morph * 0.92, 0.08);
          setT(ac, sandN.gain.gain, morph * (0.012 + lv * 0.025), 0.06);
        }
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.55, 0.46);
        const cx = w * 0.55, cy = h * 0.47, ww = w * 0.78, x0 = cx - ww / 2;
        // main tactile wave
        g.beginPath();
        for (let i = 0; i <= 180; i++) {
          const u = i / 180, x = x0 + u * ww;
          const v = (B.wave[(i * 4) % B.wave.length] || 0) * 140;
          const rough = (U.noise2(i * 0.8, t * 22) - 0.5) * 26 * morph * (0.35 + lv);
          const y = cy + v + rough;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = rgb(mix3([160, 215, 245], PAL.a, morph), 0.9);
        g.lineWidth = lerp(2.2, 3.6, morph); g.stroke();

        // dancing sandstone / charcoal micro-grains clinging to the wave
        for (let i = 0; i < grains.length; i++) {
          const gr = grains[i];
          const x = x0 + gr.u * ww;
          const idx = Math.floor(gr.u * 720) % B.wave.length;
          const wy = cy + (B.wave[idx] || 0) * 140;
          const jitter = Math.sin(t * 28 + gr.ph) * 10 * lv;
          const spread = lerp(6, 65 + lv * 55, morph);
          const y = wy + gr.oy * spread + jitter * morph;
          const a = morph * (0.2 + 0.65 * (1 - Math.abs(gr.oy))) * (0.45 + lv * 0.7);
          if (a > 0.04) {
            g.fillStyle = rgb(i % 3 ? PAL.a : PAL.b, a);
            g.fillRect(x, y, gr.sz, gr.sz);
          }
        }
        label(g, `颗粒粗糙度 ${Math.round(morph * 100)}%（左右拖动可连续调节）`, w - 32, 146, rgb(PAL.a, 0.8), 12, 'right');
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S158 Intimate Vocal ---------- */
    if (mode === 'intimate') {
      let target = 1, prox = 1, dragging = false;
      let pre = null, dryG = null, hallG = null, proxSh = null, airSh = null, hp = null;
      if (A.ok) {
        pre = gainN(ac, 1, null);
        hp = bq(ac, 'highpass', 45, 0.7, null);
        proxSh = bq(ac, 'lowshelf', 170, 0.7, null, 7.5);
        airSh = bq(ac, 'highshelf', 5800, 0.7, null, 4.5);
        pre.connect(hp); hp.connect(proxSh); proxSh.connect(airSh);
        dryG = gainN(ac, 1, B.input); airSh.connect(dryG);
        const hallV = A.reverb(3.1, 2.3, 1, B.input);
        hallG = gainN(ac, 0.04, hallV); pre.connect(hallG);
      }
      const voice = mkVoice(ctx, B, pre, { gain: 1.05 });
      const LULLABY = [
        [0, 62, 5, 'u'], [6, 64, 3, 'a'], [10, 66, 6, 'o'], [18, 64, 5, 'a'],
        [24, 62, 5, 'e'], [30, 59, 6, 'o'], [38, 62, 8, 'a'],
      ];
      const lMap = {}; LULLABY.forEach((m) => (lMap[m[0]] = m));
      let breathPulse = 0, singPulse = 0;
      const gNotes = [50, 57, 62, 66, 59, 62, 66, 57];
      const seq = mkSeq(ctx, {
        bpm: 74, spb: 4, steps: 48,
        onStep(st, w) {
          if (st % 4 === 0) A.pluck(A.mtof(gNotes[(st >> 2) % gNotes.length]), { when: w, gain: 0.085, dur: 1.8, damp: 0.996, bright: 0.42, dest: pre });
          const m = lMap[st];
          if (m && voice) {
            const sd = seq.stepDur();
            // audible soft inhale right before singing when close!
            voice.breath(w, 0.24, lerp(0.008, 0.075, prox));
            voice.note(m[1], w + 0.14, m[2] * sd * 0.9, m[3], 0.82);
            breathPulse = 1; singPulse = 1;
          }
        },
      });
      const seg = ui.seg(['远处大厅 · 疏离', '贴近耳畔 · 亲密人声'], 1, (i) => {
        target = i; ctx.caption(i ? '近讲效应带来胸腔暖意与轻柔呼吸细节' : '退后到远处大厅，混响拉远了距离', 1700);
      });
      ctx.on('down', (p) => { dragging = true; target = clamp((p.nx - 0.12) / 0.72, 0, 1); seg.set(target >= 0.5 ? 1 : 0, false); });
      ctx.on('move', (p) => { if (dragging) { target = clamp((p.nx - 0.12) / 0.72, 0, 1); seg.set(target >= 0.5 ? 1 : 0, false); } });
      ctx.on('up', () => { dragging = false; });

      const motes = Array.from({ length: 65 }, () => ({ x: 0, y: 0, vx: U.rand(25, 85), vy: U.rand(-18, 18), r: U.rand(2, 6), a: 0 }));
      let lastUpd = 0;
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); seq.pos();
        prox += (target - prox) * Math.min(1, dt * 4);
        breathPulse *= 0.94; singPulse *= 0.96;
        if (A.ok && t - lastUpd > 0.04) {
          lastUpd = t;
          setT(ac, dryG.gain, lerp(0.38, 1.0, prox), 0.08);
          setT(ac, hallG.gain, lerp(0.62, 0.04, prox), 0.08);
          setT(ac, hp.frequency, lerp(230, 42, prox), 0.08);
          setT(ac, proxSh.gain, lerp(-2, 8.0, prox), 0.08);
          setT(ac, airSh.gain, lerp(-3.5, 5.0, prox), 0.08);
        }
        const bgC = mix3([12, 18, 30], [36, 17, 19], prox);
        backdrop(g, w, h, `rgb(${bgC[0] | 0},${bgC[1] | 0},${bgC[2] | 0})`, '#040203', 0.62, 0.45);
        const micX = w * 0.7, micY = h * 0.48;
        const singerX = lerp(w * 0.22, micX - 96, prox), singerY = micY;
        const lv = clamp(B.level * 5.2, 0, 1.4);
        // distance line
        g.strokeStyle = 'rgba(255,255,255,.14)'; g.setLineDash([4, 6]);
        g.beginPath(); g.moveTo(singerX, singerY); g.lineTo(micX, micY); g.stroke(); g.setLineDash([]);
        const distCm = Math.round(lerp(320, 9, prox));
        label(g, `话筒距离 ${distCm} cm`, (singerX + micX) / 2, micY + 95, rgb(PAL.b, 0.75), 12);

        // warm vocal breath motes drifting from singer to mic
        g.globalCompositeOperation = 'lighter';
        motes.forEach((m) => {
          if (m.a <= 0.02 && (breathPulse > 0.2 || lv > 0.12)) {
            m.x = singerX + 18; m.y = singerY + U.rand(-22, 22); m.a = 0.55 + prox * 0.4;
          }
          m.x += m.vx * dt * (0.6 + prox * 0.6); m.y += (m.vy + Math.sin(t * 2 + m.x * 0.02) * 14) * dt; m.a -= dt * 0.7;
          if (m.a > 0.02) glow(g, m.x, m.y, m.r * (3 + prox * 4), PAL.a, m.a * (0.2 + 0.55 * prox));
        });
        // singer warm glow
        const sCol = mix3([120, 175, 240], PAL.a, prox);
        glow(g, singerX, singerY, lerp(45, 130, prox) + lv * 80, sCol, 0.25 + lv * 0.55);
        g.fillStyle = rgb(mix3(sCol, [255, 255, 255], 0.45), 0.92);
        g.beginPath(); g.arc(singerX, singerY, lerp(14, 28, prox) + lv * 8, 0, TAU); g.fill();
        g.globalCompositeOperation = 'source-over';
        label(g, '歌手', singerX, singerY - lerp(34, 52, prox), 'rgba(255,255,255,.8)', 12);

        // condenser microphone silhouette
        g.fillStyle = 'rgba(28,24,28,.95)'; rrect(g, micX - 24, micY - 56, 48, 86, 24); g.fill();
        g.strokeStyle = rgb(PAL.b, 0.45 + prox * 0.35); g.lineWidth = 1.6; g.stroke();
        for (let i = -3; i <= 3; i++) {
          g.strokeStyle = rgb(PAL.b, 0.16); g.lineWidth = 1;
          g.beginPath(); g.moveTo(micX - 18, micY - 14 + i * 8); g.lineTo(micX + 18, micY - 14 + i * 8); g.stroke();
        }
        g.fillStyle = 'rgba(40,36,42,.95)'; g.fillRect(micX - 6, micY + 30, 12, 48);
        label(g, '电容话筒', micX, micY - 72, 'rgba(255,255,255,.65)', 11);
        vignette(g, w, h, 0.52);
      });
      return;
    }

    /* ---------- S159 Lo-Fi Aesthetic ---------- */
    let on = 1, ageAmt = 0.65, blend = 0.65;
    let pre = null, cleanG = null, lofiG = null, lp = null, hp = null, wowLfoG = null, flutLfoG = null, hissN = null, rainN = null;
    if (A.ok) {
      pre = gainN(ac, 1, null);
      cleanG = gainN(ac, 0, B.input); pre.connect(cleanG);
      // tape wow & flutter delay line
      const dl = ac.createDelay(0.1); dl.delayTime.value = 0.018;
      const wow = oscN(B, ac, 'sine', 0.55, null); wowLfoG = gainN(ac, 0.0022, dl.delayTime); wow.connect(wowLfoG);
      const flut = oscN(B, ac, 'sine', 5.4, null); flutLfoG = gainN(ac, 0.00028, dl.delayTime); flut.connect(flutLfoG);
      hp = bq(ac, 'highpass', 135, 0.7, null);
      lp = bq(ac, 'lowpass', 3100, 0.75, null);
      const ws = ac.createWaveShaper(); ws.curve = curveTanh(1.6);
      lofiG = gainN(ac, 1, B.input);
      pre.connect(dl); dl.connect(hp); hp.connect(lp); lp.connect(ws); ws.connect(lofiG);
      hissN = A.noise('pink', { gain: 0.011, filter: 'bandpass', freq: 3400, q: 0.6, dest: B.input });
      rainN = A.noise('brown', { gain: 0.014, filter: 'bandpass', freq: 950, q: 0.5, dest: B.input });
    }
    const kit = mkKit(A, pre);
    const seq = mkSeq(ctx, {
      bpm: 74, spb: 4, steps: 64,
      onStep(st, w) {
        const bar = st >> 4, s = st & 15, ch = PROG[bar];
        if (s === 0) { kit.keys(w, ch.notes, 0.95, 2.0); kit.bass(w, ch.root, 0.7, 0.9, 0.65); }
        if (s === 10) kit.keys(w, ch.notes.slice(1), 0.55, 0.75);
        if (s === 0 || s === 10) kit.kick(w, 0.72);
        if (s === 4 || s === 12) kit.snare(w, 0.55);
        if (s % 2 === 0) kit.hat(w, s % 4 === 0 ? 0.5 : 0.3);
      },
    });
    // vinyl crackle pops
    const pops = [];
    ctx.every(125, () => {
      if (blend < 0.08 || Math.random() > 0.32 * blend) return;
      if (A.ok) A.click({ filter: 'bandpass', freq: U.rand(2600, 6200), q: 1.5, dur: 0.005, gain: U.rand(0.03, 0.09) * blend, dest: B.input });
      pops.push({ x: U.rand(0.15, 0.85), y: U.rand(0.18, 0.75), a: 1 });
    });

    ui.seg(['干净现代数字', 'Lo-Fi 磁带美学'], 1, (i) => {
      on = i; ctx.caption(i ? '暖频、轻微摇晃与旧磁带底噪，松弛怀旧' : '干净清脆的现代数字直出', 1600);
    });
    ui.slider('磁带老化', 0, 1, 0.65, 0.05, (v) => Math.round(v * 100) + '%', (v) => { ageAmt = v; });

    const drops = Array.from({ length: 55 }, () => ({ x: Math.random(), y: Math.random(), l: U.rand(12, 26), sp: U.rand(0.25, 0.55) }));
    let reelAng = 0, lastUpd = 0;
    ctx.onFrame((t, dt) => {
      const w = C.w, h = C.h; B.update(); seq.pos();
      const target = on ? Math.max(0.2, ageAmt) : 0;
      blend += (target - blend) * Math.min(1, dt * 4);
      const wow = Math.sin(t * 0.55 * TAU) * blend;
      reelAng += dt * (1.5 + wow * 0.18);
      if (A.ok && t - lastUpd > 0.04) {
        lastUpd = t;
        setT(ac, cleanG.gain, 1 - clamp(blend * 1.4, 0, 1), 0.08);
        setT(ac, lofiG.gain, clamp(blend * 1.4, 0, 1), 0.08);
        setT(ac, lp.frequency, clamp(lerp(16000, 2200, blend), 600, 18000), 0.08);
        setT(ac, wowLfoG.gain, 0.0032 * blend, 0.08);
        setT(ac, flutLfoG.gain, 0.00042 * blend, 0.08);
        setT(ac, hissN.gain.gain, 0.016 * blend, 0.08);
        setT(ac, rainN.gain.gain, 0.018 * blend, 0.08);
      }

      const bg0 = mix3([10, 22, 34], [28, 21, 38], blend);
      backdrop(g, w, h, `rgb(${bg0[0] | 0},${bg0[1] | 0},${bg0[2] | 0})`, '#04040a', 0.56, 0.45);
      // cozy rain streaks in background when lofi is active
      if (blend > 0.05) {
        g.strokeStyle = rgb(PAL.b, 0.14 * blend); g.lineWidth = 1.2;
        drops.forEach((d) => {
          d.y = (d.y + d.sp * dt) % 1;
          const rx = d.x * w, ry = d.y * h;
          g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 3, ry + d.l); g.stroke();
        });
      }

      // Cassette Tape Deck centered right-of-left-card
      const cx = w * 0.56, cy = h * 0.47, cw = Math.min(430, w * 0.68), ch = cw * 0.61;
      const wobX = wow * 4.5, wobY = Math.sin(t * 5.4 * TAU) * 1.2 * blend;
      g.save(); g.translate(cx + wobX, cy + wobY);
      glow(g, 0, 0, cw * 0.85, mix3([110, 210, 255], PAL.a, blend), 0.14 + B.level * 0.4);
      // outer shell
      g.fillStyle = 'rgba(18,16,24,.92)'; rrect(g, -cw / 2, -ch / 2, cw, ch, 18); g.fill();
      g.strokeStyle = rgb(mix3([120, 215, 255], PAL.a, blend), 0.45); g.lineWidth = 1.8; g.stroke();
      // label stripe
      g.fillStyle = rgb(mix3([80, 175, 225], PAL.a, blend), 0.18); rrect(g, -cw * 0.43, -ch * 0.4, cw * 0.86, ch * 0.52, 10); g.fill();
      label(g, on ? 'SIDE A · LO-FI CASSETTE · 74 BPM' : 'DIGITAL MASTER · 48 kHz CLEAN', 0, -ch * 0.3, rgb(mix3([140, 225, 255], PAL.a, blend), 0.88), 11, 'center', 600);
      // center window
      g.fillStyle = 'rgba(6,6,10,.88)'; rrect(g, -cw * 0.32, -ch * 0.18, cw * 0.64, ch * 0.34, 8); g.fill();
      // dual spinning reels
      [-1, 1].forEach((side) => {
        const rx = side * cw * 0.19, ry = -ch * 0.01, rr = ch * 0.125;
        g.strokeStyle = rgb(mix3([130, 220, 255], PAL.a, blend), 0.82); g.lineWidth = 2;
        g.beginPath(); g.arc(rx, ry, rr, 0, TAU); g.stroke();
        g.beginPath(); g.arc(rx, ry, rr * 1.65, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 5; g.stroke();
        for (let sp = 0; sp < 6; sp++) {
          const a = reelAng + (sp / 6) * TAU;
          g.strokeStyle = rgb(mix3([130, 220, 255], PAL.a, blend), 0.75); g.lineWidth = 2;
          g.beginPath(); g.moveTo(rx + Math.cos(a) * rr * 0.38, ry + Math.sin(a) * rr * 0.38); g.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr); g.stroke();
        }
      });
      // live wobbling tape waveform inside bottom trapezoid
      g.beginPath();
      for (let i = 0; i <= 70; i++) {
        const u = i / 70, x = lerp(-cw * 0.3, cw * 0.3, u);
        const v = (B.wave[(i * 8) % B.wave.length] || 0) * 26;
        const y = ch * 0.32 + v;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.strokeStyle = rgb(mix3([140, 225, 255], PAL.a, blend), 0.85); g.lineWidth = 1.8; g.stroke();
      g.restore();

      // vinyl crackle sparks
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i]; p.a -= dt * 3.5;
        if (p.a <= 0) { pops.splice(i, 1); continue; }
        glow(g, p.x * w, p.y * h, 10, [255, 230, 180], p.a * 0.75);
      }
      vignette(g, w, h, 0.55);
    });
  });

  /* ====================================================================== */
  /* SCENE as_groove — S160 groove | S161 syncopation | S162 swing | S163 shuffle */
  /* ====================================================================== */
  scene('as_groove', (ctx) => {
    const mode = ctx.params.mode || 'groove';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      groove: { a: [255, 190, 95], b: [130, 230, 200], bg0: '#1d140a', bg1: '#030205' },
      syncopation: { a: [115, 240, 225], b: [255, 115, 175], bg0: '#0a1c22', bg1: '#030207' },
      swing: { a: [255, 195, 110], b: [175, 155, 255], bg0: '#1c140e', bg1: '#040307' },
      shuffle: { a: [255, 155, 90], b: [255, 225, 120], bg0: '#211209', bg1: '#040203' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));
    const kit = mkKit(A, B.input);

    /* ---------- S160 Groove ---------- */
    if (mode === 'groove') {
      let groovy = 1, nod = 0, nodV = 0;
      const pulse = new Float32Array(16);
      const BASE = 0.035;
      const seq = mkSeq(ctx, {
        bpm: 98, spb: 4, steps: 16,
        onStep(st, w) {
          const t0 = Math.max(0.004, w + BASE);
          if (!groovy) {
            // dead-flat robotic grid
            if (st === 0 || st === 8) kit.kick(t0, 0.72);
            if (st === 4 || st === 12) kit.snare(t0, 0.65);
            if (st % 2 === 0) kit.hat(t0, 0.55);
            if (st % 4 === 0) kit.bass(t0, 38, 0.25, 0.7, 0.6);
          } else {
            // infectious pocket groove with ghost notes, velocity wave & laid-back snare
            const laid = (st === 4 || st === 12) ? 0.011 : (st % 2 === 1 ? 0.008 : 0);
            const wt = Math.max(0.004, t0 + laid);
            if (st === 0 || st === 7 || st === 10) kit.kick(wt, st === 0 ? 1.0 : 0.78);
            if (st === 4 || st === 12) kit.snare(wt, 0.92);
            if (st === 9 || st === 15) kit.ghost(wt, 0.75);
            const hv = [0.95, 0.3, 0.65, 0.35][st % 4];
            kit.hat(wt, hv, st === 14);
            // funky interlocking bass
            const bassMap = { 0: [38, 0.28, 1.0], 3: [41, 0.14, 0.75], 6: [43, 0.14, 0.85], 7: [45, 0.16, 0.95], 10: [38, 0.22, 0.9], 13: [48, 0.12, 0.7], 14: [45, 0.16, 0.85] };
            const bm = bassMap[st];
            if (bm) kit.bass(wt, bm[0], bm[1], bm[2], 1.15);
            if (st === 2 || st === 6 || st === 11) kit.stab(wt, [57, 60, 64, 67], st === 6 ? 0.85 : 0.55, 0.1);
          }
        },
        onVisual(st) {
          pulse[st] = 1;
          if (st % 4 === 0) nodV = groovy ? 16 : 6;
          else if (groovy && (st === 7 || st === 10)) nodV = 9;
        },
      });
      ui.seg(['机械死板', '有律动 · 想点头'], 1, (i) => {
        groovy = i;
        ctx.caption(i ? '力度呼吸、幽灵音与微弹性，让人不由自主点头' : '绝对均匀死板，缺少身体的牵引力', 1700);
      });
      let lastTap = 0;
      ctx.on('down', () => { if (ctx.t - lastTap > 0.08) { lastTap = ctx.t; kit.clap(0, 0.85); nodV = 14; } });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update();
        const pos = seq.pos();
        const stiff = groovy ? 95 : 220, damp = groovy ? 8.5 : 22;
        nodV += (-stiff * nod - damp * nodV) * dt;
        nod = clamp(nod + nodV * dt, -1.5, 2.2);

        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.48);
        const cx = w * 0.56, cy = h * 0.47, R = Math.min(w, h) * 0.28;
        // 16-step groove ring
        g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
        const angNow = (pos / 16) * TAU - Math.PI / 2;
        g.strokeStyle = rgb(PAL.a, 0.35); g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(angNow) * R, cy + Math.sin(angNow) * R); g.stroke();

        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 16; i++) {
          pulse[i] *= 0.9;
          const a = (i / 16) * TAU - Math.PI / 2;
          const isAccent = i === 0 || i === 4 || i === 8 || i === 12;
          const isGhost = groovy && (i === 7 || i === 9 || i === 10 || i === 15);
          const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
          const r = (isAccent ? 10 : isGhost ? 7 : 4.5) + pulse[i] * 8;
          const col = isAccent ? PAL.a : isGhost ? PAL.b : [150, 160, 185];
          if (pulse[i] > 0.05) glow(g, x, y, 22 + pulse[i] * 42, col, pulse[i] * 0.7);
          g.fillStyle = rgb(col, isAccent || isGhost ? 0.85 : 0.35);
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
        // head-nod kinetic core
        const bobY = cy + nod * (groovy ? 18 : 5);
        const coreR = 38 + Math.max(0, nod) * (groovy ? 12 : 3);
        glow(g, cx, bobY, coreR * 2.5, groovy ? PAL.a : [140, 160, 190], 0.25 + B.level * 0.6);
        g.fillStyle = rgb(groovy ? PAL.a : [140, 160, 190], 0.9);
        g.beginPath(); g.arc(cx, bobY, coreR, 0, TAU); g.fill();
        g.globalCompositeOperation = 'source-over';
        label(g, groovy ? '点头律动（点击可拍手加入）' : '机械等距节拍', cx, cy + R + 38, rgb(PAL.a, 0.85), 12);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S161 Syncopation ---------- */
    if (mode === 'syncopation') {
      let sync = 1;
      const SYNC_P = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0];
      const STR_P = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
      const userSteps = SYNC_P.slice();
      const pulse = new Float32Array(16);
      const seq = mkSeq(ctx, {
        bpm: 104, spb: 4, steps: 16,
        onStep(st, w) {
          const wt = Math.max(0.004, w);
          // steady pulse reference (soft hat + quiet beat 1/3 kick)
          if (st % 2 === 0) kit.hat(wt, st % 4 === 0 ? 0.65 : 0.32);
          if (st === 0) kit.kick(wt, 0.72);
          if (st === 4 || st === 12) kit.snare(wt, 0.52);
          const pat = sync ? userSteps : STR_P;
          if (pat[st]) {
            const offbeat = st % 4 !== 0;
            kit.stab(wt, offbeat ? [62, 65, 69, 72] : [60, 64, 67, 71], offbeat ? 1.05 : 0.78, 0.11);
            kit.bass(wt, offbeat ? 45 : 38, 0.16, 0.95, offbeat ? 1.3 : 0.8);
            if (offbeat) kit.rim(wt, 0.75);
          }
        },
        onVisual(st) { pulse[st] = 1; },
      });
      ui.seg(['正拍规整 · 意料之中', '切分弹跳 · 重音错位'], 1, (i) => {
        sync = i;
        ctx.caption(i ? '重音抢在弱拍落脚，弹跳与向前牵引感立刻出现' : '重音全落在 1·2·3·4 正拍上，稳重却平直', 1700);
      });
      let gridRect = { x: 0, y: 0, w: 0, h: 0 };
      ctx.on('down', (p) => {
        if (!sync) return;
        const u = (p.x - gridRect.x) / Math.max(1, gridRect.w);
        if (u >= 0 && u <= 1 && Math.abs(p.y - gridRect.y) < 120) {
          const st = clamp(Math.floor(u * 16), 0, 15);
          userSteps[st] = userSteps[st] ? 0 : 1;
          kit.stab(0, [62, 65, 69, 72], 0.8, 0.09);
        }
      });
      ctx.onFrame((t) => {
        const w = C.w, h = C.h; B.update();
        const pos = seq.pos();
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.55, 0.45);
        const gx = Math.max(52, w * 0.08), gw = w - gx * 2, gy = h * 0.48;
        gridRect = { x: gx, y: gy, w: gw, h: 160 };
        const stepW = gw / 16;
        const pat = sync ? userSteps : STR_P;

        // baseline + playhead
        g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + gw, gy); g.stroke();
        const px = gx + (pos / 16) * gw;
        g.strokeStyle = rgb(PAL.a, 0.55); g.lineWidth = 2;
        g.beginPath(); g.moveTo(px, gy - 125); g.lineTo(px, gy + 62); g.stroke();

        // draw syncopation spring arcs jumping across downbeats
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 16; i++) {
          pulse[i] *= 0.9;
          const x = gx + (i + 0.5) * stepW;
          const strong = i % 4 === 0;
          if (strong) {
            g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1;
            g.beginPath(); g.moveTo(x, gy - 95); g.lineTo(x, gy + 36); g.stroke();
            label(g, '拍 ' + (i / 4 + 1), x, gy + 50, 'rgba(255,255,255,.55)', 12, 'center', 600);
          }
          if (pat[i]) {
            const off = !strong;
            const col = off ? PAL.b : PAL.a;
            const lift = off ? 82 + pulse[i] * 38 : 34 + pulse[i] * 18;
            if (off) {
              // elastic spring arc pulling forward into the next beat!
              const nextX = gx + (((i + 1) % 16) + 0.5) * stepW;
              if (i < 15) {
                g.strokeStyle = rgb(PAL.b, 0.35 + pulse[i] * 0.55); g.lineWidth = 2 + pulse[i] * 2;
                g.beginPath(); g.moveTo(x, gy); g.quadraticCurveTo((x + nextX) / 2, gy - lift * 1.45, nextX, gy - 6); g.stroke();
              }
            }
            glow(g, x, gy - lift * 0.55, 18 + pulse[i] * 38, col, 0.35 + pulse[i] * 0.6);
            g.fillStyle = rgb(mix3(col, [255, 255, 255], 0.35), 0.95);
            g.beginPath(); g.arc(x, gy - lift * 0.55, (off ? 9 : 7) + pulse[i] * 5, 0, TAU); g.fill();
            if (off) label(g, '切分', x, gy - lift * 0.55 - 20, rgb(PAL.b, 0.85), 10);
          } else {
            g.fillStyle = 'rgba(255,255,255,.15)';
            g.beginPath(); g.arc(x, gy, 3.5, 0, TAU); g.fill();
          }
        }
        g.globalCompositeOperation = 'source-over';
        label(g, sync ? '点击任意格点可自由开关切分重音' : '所有重音落在 1·2·3·4 正拍', gx + gw, gy - 118, 'rgba(255,255,255,.55)', 11, 'right');
        vignette(g, w, h, 0.48);
      });
      return;
    }

    /* ---------- S162 Swing ---------- */
    if (mode === 'swing') {
      let ratio = 0.66;
      const pulse = new Float32Array(8);
      const walk = [38, 41, 45, 44, 43, 47, 50, 49];
      let beatIdx = 0;
      const seq = mkSeq(ctx, {
        bpm: 114, spb: 2, steps: 8,
        onStep(st, w) {
          const sd = seq.stepDur();
          const off = st % 2 === 1;
          // delay off-beat 8th by (ratio - 0.5) * 2 * sd
          const delay = off ? (ratio - 0.5) * 2 * sd : 0;
          const wt = Math.max(0.004, w + delay);
          // jazz ride pattern: ding (0), ding (2), -a (3), ding (4), ding (6), -a (7)
          if (!off || st === 3 || st === 7) kit.ride(wt, off ? 0.68 : 0.95);
          if (st === 2 || st === 6) kit.hat(wt, 0.9); // chick on 2 & 4
          if (!off) { kit.bass(wt, walk[beatIdx++ % walk.length], 0.38, 0.85, 0.55); }
          if (st === 0 || st === 3 || st === 7) kit.keys(wt, st === 0 ? [50, 57, 60, 64] : [53, 57, 59, 64], off ? 0.55 : 0.72, 0.28);
          ctx.after(Math.max(0, delay * 1000), () => { pulse[st] = 1; });
        },
      });
      const seg = ui.seg(['平直 50%', '轻摇 58%', '经典摇摆 66%', '重摇 72%'], 2, (i) => {
        ratio = [0.5, 0.58, 0.66, 0.72][i]; sl.set(ratio, false);
        ctx.caption(['50:50 等分平直，没有摇摆弹性', '轻微长短摆动，松弛自然', '近似 2:1 经典爵士摇摆', '深重后扯，慵懒带劲'][i], 1500);
      });
      const sl = ui.slider('摇摆比例', 0.5, 0.74, 0.66, 0.01, (v) => Math.round(v * 100) + '%', (v) => {
        ratio = v;
        seg.set(v < 0.54 ? 0 : v < 0.62 ? 1 : v < 0.69 ? 2 : 3, false);
      });

      ctx.onFrame((t) => {
        const w = C.w, h = C.h; B.update();
        const pos = seq.pos();
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.46);
        const cx = w * 0.56, cy = h * 0.47, R = Math.min(w, h) * 0.26;
        g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
        // sweep hand
        const handA = (pos / 8) * TAU - Math.PI / 2;
        g.strokeStyle = rgb(PAL.a, 0.45); g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(handA) * R, cy + Math.sin(handA) * R); g.stroke();

        // 4 downbeats + 4 movable swung off-beats
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 8; i++) {
          pulse[i] *= 0.88;
          const beat = i >> 1, off = i & 1;
          const posBeat = beat + (off ? ratio : 0);
          const a = (posBeat / 4) * TAU - Math.PI / 2;
          const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
          const col = off ? PAL.b : PAL.a;
          if (pulse[i] > 0.05) glow(g, x, y, 22 + pulse[i] * 45, col, pulse[i] * 0.75);
          g.fillStyle = rgb(col, 0.9);
          g.beginPath(); g.arc(x, y, (off ? 7 : 10) + pulse[i] * 5, 0, TAU); g.fill();
          if (!off) label(g, String(beat + 1), cx + Math.cos(a) * (R + 26), cy + Math.sin(a) * (R + 26), 'rgba(255,255,255,.65)', 12, 'center', 600);
          else if (beat === 0) label(g, '反拍', cx + Math.cos(a) * (R + 28), cy + Math.sin(a) * (R + 28), rgb(PAL.b, 0.85), 11);
        }
        // asymmetric swinging pendulum at center
        const cyc = (pos % 2) / 2; // 0..1 per beat pair
        const swingPh = cyc < ratio ? (cyc / ratio) * 0.5 : 0.5 + ((cyc - ratio) / Math.max(0.05, 1 - ratio)) * 0.5;
        const pendA = Math.sin(swingPh * TAU) * 0.65;
        const px = cx + Math.sin(pendA) * (R * 0.62), py = cy + Math.cos(pendA) * (R * 0.62) - R * 0.12;
        g.strokeStyle = rgb(PAL.a, 0.5); g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx, cy - R * 0.12); g.lineTo(px, py); g.stroke();
        glow(g, px, py, 26, PAL.a, 0.5);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 7, 0, TAU); g.fill();
        g.globalCompositeOperation = 'source-over';

        const rStr = `${Math.round(ratio * 100)} : ${Math.round((1 - ratio) * 100)}`;
        label(g, `长短比 ${rStr}（约 ${(ratio / (1 - ratio)).toFixed(2)} : 1）`, cx, cy + R + 44, rgb(PAL.a, 0.9), 13, 'center', 600);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S163 Triplet Shuffle ---------- */
    let shuf = 1;
    const pulse = new Float32Array(12);
    const boogie = [36, 40, 43, 45, 46, 45, 43, 40]; // classic blues boogie
    let bi = 0;
    const seq = mkSeq(ctx, {
      bpm: 112, spb: 3, steps: 12,
      onStep(st, w) {
        const sub = st % 3;
        const sd = seq.stepDur();
        if (shuf) {
          if (sub === 1) return; // skip middle triplet -> 1 · 3 rolling gallop!
          const wt = Math.max(0.004, w);
          kit.hat(wt, sub === 0 ? 0.9 : 0.65);
          if (st === 0 || st === 6) kit.kick(wt, 0.9);
          if (st === 3 || st === 9) kit.snare(wt, 0.78);
          if (sub === 2 && (st === 5 || st === 11)) kit.ghost(wt, 0.65);
          kit.bass(wt, boogie[bi++ % boogie.length], 0.18, sub === 0 ? 0.95 : 0.78, 0.9);
          if (st === 0 || st === 8) kit.stab(wt, [52, 58, 60, 64], 0.65, 0.15);
        } else {
          // straight duple: place off-beat halfway (at 1.5 * sd)
          if (sub === 0) {
            const wt = Math.max(0.004, w);
            kit.hat(wt, 0.85); kit.hat(wt + sd * 1.5, 0.65);
            if (st === 0 || st === 6) kit.kick(wt, 0.85);
            if (st === 3 || st === 9) kit.snare(wt, 0.75);
            kit.bass(wt, boogie[bi++ % boogie.length], 0.18, 0.9, 0.8);
            kit.bass(wt + sd * 1.5, boogie[bi++ % boogie.length], 0.16, 0.75, 0.8);
          }
        }
      },
      onVisual(st) { if (!shuf || st % 3 !== 1) pulse[st] = 1; },
    });
    ui.seg(['平直行进 (二连音)', '三连音摇摆 (Shuffle)'], 1, (i) => {
      shuf = i;
      ctx.caption(i ? '每拍三分、跳过中间音（哒-哒 哒-哒），车轮般滚滚向前' : '均等二连音，变成规整踏步', 1700);
    });
    ctx.onFrame((t) => {
      const w = C.w, h = C.h; B.update();
      const pos = seq.pos();
      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.46);
      const cx = w * 0.56, cy = h * 0.47, R = Math.min(w, h) * 0.27;
      const rot = (pos / 12) * TAU;
      // rolling 12-spoke locomotive triplet flywheel
      g.strokeStyle = rgb(PAL.a, 0.25); g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      g.beginPath(); g.arc(cx, cy, R * 0.35, 0, TAU); g.stroke();
      // top trigger marker
      g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx, cy - R - 18); g.lineTo(cx, cy - R + 12); g.stroke();

      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        pulse[i] *= 0.88;
        const a = (i / 12) * TAU - rot - Math.PI / 2;
        const sub = i % 3;
        const active = shuf ? sub !== 1 : (sub === 0 || sub === 1.5);
        const x0 = cx + Math.cos(a) * R * 0.35, y0 = cy + Math.sin(a) * R * 0.35;
        const x1 = cx + Math.cos(a) * R, y1 = cy + Math.sin(a) * R;
        g.strokeStyle = rgb(sub === 0 ? PAL.b : PAL.a, active ? 0.45 + pulse[i] * 0.5 : 0.08);
        g.lineWidth = sub === 0 ? 3 : active ? 2 : 1;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        if (active) {
          if (pulse[i] > 0.05) glow(g, x1, y1, 20 + pulse[i] * 38, sub === 0 ? PAL.b : PAL.a, pulse[i] * 0.7);
          g.fillStyle = rgb(sub === 0 ? PAL.b : PAL.a, 0.92);
          g.beginPath(); g.arc(x1, y1, (sub === 0 ? 10 : 7.5) + pulse[i] * 5, 0, TAU); g.fill();
        } else {
          g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.4;
          g.beginPath(); g.arc(x1, y1, 5, 0, TAU); g.stroke();
        }
      }
      g.globalCompositeOperation = 'source-over';
      label(g, shuf ? '三连音滚轮：1 · (空) · 3  循环推进' : '平直二连音：1 · 2  均匀推进', cx, cy + R + 40, rgb(PAL.b, 0.88), 13, 'center', 600);
      vignette(g, w, h, 0.5);
    });
  });

  /* ====================================================================== */
  /* SCENE as_beats — S164 backbeat | S165 four-on-the-floor                */
  /*                  S166 half-time | S172 breakbeat                        */
  /* ====================================================================== */
  scene('as_beats', (ctx) => {
    const mode = ctx.params.mode || 'backbeat';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      backbeat: { a: [255, 130, 105], b: [255, 215, 120], bg0: '#21100e', bg1: '#040204' },
      four: { a: [110, 225, 255], b: [215, 115, 255], bg0: '#0b1428', bg1: '#020208' },
      halftime: { a: [255, 175, 95], b: [115, 210, 255], bg0: '#1c1208', bg1: '#020206' },
      breakbeat: { a: [255, 200, 95], b: [115, 240, 205], bg0: '#19140a', bg1: '#030306' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));
    const kit = mkKit(A, B.input);

    /* ---------- S164 Backbeat ---------- */
    if (mode === 'backbeat') {
      let back = 1;
      const bPulse = [0, 0, 0, 0];
      let sway = 0, swayT = 0;
      const seq = mkSeq(ctx, {
        bpm: 106, spb: 4, steps: 16,
        onStep(st, w) {
          const wt = Math.max(0.004, w);
          if (st % 2 === 0) kit.hat(wt, 0.55);
          if (back) {
            if (st === 0 || st === 8 || st === 10) kit.kick(wt, 0.85);
            if (st === 4 || st === 12) {
              kit.snare(wt, 1.05); kit.clap(wt, 0.8);
              kit.stab(wt, [57, 60, 64, 69], 0.9, 0.14);
            }
            if (st === 0 || st === 8) kit.bass(wt, st === 0 ? 45 : 40, 0.3, 0.85, 0.8);
          } else {
            // 1 & 3 march accent
            if (st === 0 || st === 8) {
              kit.kick(wt, 0.95); kit.snare(wt, 0.78); kit.clap(wt, 0.65);
              kit.stab(wt, [57, 60, 64, 69], 0.85, 0.14);
              kit.bass(wt, 45, 0.3, 0.9, 0.8);
            }
            if (st === 4 || st === 12) kit.kick(wt, 0.45);
          }
        },
        onVisual(st) {
          if (st % 4 === 0) {
            const b = st >> 2;
            bPulse[b] = 1;
            if (back && (b === 1 || b === 3)) swayT = b === 1 ? -1 : 1;
            if (!back && (b === 0 || b === 2)) swayT = b === 0 ? -0.5 : 0.5;
          }
        },
      });
      ui.seg(['一·三拍重音 (行进感)', '二·四拍后拍 (摇摆支点)'], 1, (i) => {
        back = i;
        ctx.caption(i ? '重音落在 2·4 拍，身体立刻找到左右摇摆支点' : '重音压在 1·3 拍，像齐步正步走', 1700);
      });
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); seq.pos();
        sway += (swayT - sway) * Math.min(1, dt * 8);
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
        const cx = w * 0.56, baseY = h * 0.66, span = Math.min(w * 0.62, 540);
        // body-sway arc at top
        const arcY = h * 0.25;
        g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx - 150, arcY); g.lineTo(cx + 150, arcY); g.stroke();
        const bx = cx + sway * 125;
        glow(g, bx, arcY, 34, PAL.a, 0.55);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, arcY, 8, 0, TAU); g.fill();
        label(g, back ? '身体重心在 2 ↔ 4 拍间摇摆' : '重心顿在 1 · 3 拍', cx, arcY - 26, 'rgba(255,255,255,.65)', 12);

        // 4 beat pillars
        g.globalCompositeOperation = 'lighter';
        for (let b = 0; b < 4; b++) {
          bPulse[b] *= 0.87;
          const x = cx - span / 2 + (b + 0.5) * (span / 4);
          const isHeavy = back ? (b === 1 || b === 3) : (b === 0 || b === 2);
          const ph = (isHeavy ? 175 : 75) + bPulse[b] * (isHeavy ? 95 : 32);
          const pw = isHeavy ? 62 : 42;
          const col = isHeavy ? PAL.a : [135, 165, 210];
          if (bPulse[b] > 0.05) glow(g, x, baseY - ph * 0.7, 50 + bPulse[b] * 90, col, bPulse[b] * (isHeavy ? 0.7 : 0.3));
          const gr = g.createLinearGradient(0, baseY, 0, baseY - ph);
          gr.addColorStop(0, rgb(col, 0.12)); gr.addColorStop(1, rgb(col, isHeavy ? 0.85 : 0.42));
          g.fillStyle = gr; rrect(g, x - pw / 2, baseY - ph, pw, ph, 10); g.fill();
          label(g, String(b + 1), x, baseY + 24, isHeavy ? rgb(PAL.b, 0.95) : 'rgba(255,255,255,.45)', isHeavy ? 18 : 14, 'center', 700);
          if (isHeavy) label(g, back ? '后拍 SNAP!' : '正拍', x, baseY - ph - 18, rgb(PAL.b, 0.7 + bPulse[b] * 0.3), 11, 'center', 600);
        }
        g.globalCompositeOperation = 'source-over';
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S165 Four-on-the-Floor ---------- */
    if (mode === 'four') {
      let on4 = 1, sideDuck = 1;
      let sideG = null;
      if (A.ok) {
        sideG = gainN(ac, 0.25, B.input);
        const padLp = bq(ac, 'lowpass', 1400, 1.2, sideG);
        [53, 57, 60, 64].forEach((m, i) => oscN(B, ac, 'sawtooth', A.mtof(m), padLp).detune.value = (i - 1.5) * 8);
      }
      const rings = [];
      const bPulse = [0, 0, 0, 0];
      const seq = mkSeq(ctx, {
        bpm: 122, spb: 4, steps: 16,
        onStep(st, w) {
          const wt = Math.max(0.004, w);
          const isKick = on4 ? (st % 4 === 0) : (st === 0 || st === 10);
          if (isKick) {
            A.thump({ when: wt, freq: 165, to: 46, dur: 0.22, gain: 0.85, dest: B.input });
            if (A.ok && sideG) {
              const t0 = ac.currentTime + wt;
              sideG.gain.cancelScheduledValues(t0);
              sideG.gain.setValueAtTime(0.035, t0);
              sideG.gain.linearRampToValueAtTime(0.14, t0 + 0.16);
              sideG.gain.linearRampToValueAtTime(0.24, t0 + 0.36);
            }
          }
          if (st % 4 === 2) kit.hat(wt, 0.85, true); // iconic house off-beat open hat
          if (st === 4 || st === 12) kit.clap(wt, 0.65);
          if (st % 4 === 2) kit.bass(wt, st === 14 ? 43 : 41, 0.16, 0.72, 1.1);
        },
        onVisual(st) {
          const isKick = on4 ? (st % 4 === 0) : (st === 0 || st === 10);
          if (st % 4 === 0) bPulse[st >> 2] = isKick ? 1 : 0.25;
          if (isKick) { sideDuck = 0.12; rings.push({ r: 30, a: 0.95 }); }
        },
      });
      ui.seg(['零散底鼓', '四踩底鼓 (1·2·3·4)'], 1, (i) => {
        on4 = i;
        ctx.caption(i ? '每拍稳踩底鼓 + 侧链呼吸，舞池推力瞬间拉满' : '底鼓零散断续，稳定前推感消失', 1700);
      });
      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update(); seq.pos();
        sideDuck += (1 - sideDuck) * Math.min(1, dt * 6);
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
        const cx = w * 0.56, cy = h * 0.45;

        // neon club pulse tunnel rings
        g.globalCompositeOperation = 'lighter';
        for (let i = rings.length - 1; i >= 0; i--) {
          const rn = rings[i]; rn.r += dt * 360; rn.a -= dt * 1.4;
          if (rn.a <= 0) { rings.splice(i, 1); continue; }
          g.strokeStyle = rgb(mix3(PAL.a, PAL.b, rn.r / 420), rn.a * 0.75);
          g.lineWidth = 3;
          g.beginPath(); g.ellipse(cx, cy, rn.r * 1.25, rn.r * 0.65, 0, 0, TAU); g.stroke();
        }
        // sidechain pumping halo
        const padR = 72 + sideDuck * 55;
        glow(g, cx, cy, padR * 2.2, PAL.b, 0.16 + sideDuck * 0.3);
        g.strokeStyle = rgb(PAL.b, 0.45 + sideDuck * 0.4); g.lineWidth = 2.5;
        g.beginPath(); g.arc(cx, cy, padR, 0, TAU); g.stroke();

        // 4 floor kick pads
        const span = Math.min(w * 0.54, 460), py = h * 0.72;
        for (let b = 0; b < 4; b++) {
          bPulse[b] *= 0.86;
          const x = cx - span / 2 + (b + 0.5) * (span / 4);
          const active = on4 || b === 0;
          const r = 24 + bPulse[b] * 14;
          if (bPulse[b] > 0.08) glow(g, x, py, 36 + bPulse[b] * 55, PAL.a, bPulse[b] * 0.75);
          g.fillStyle = rgb(active ? PAL.a : [90, 100, 125], active ? 0.28 + bPulse[b] * 0.65 : 0.15);
          g.beginPath(); g.arc(x, py, r, 0, TAU); g.fill();
          g.strokeStyle = rgb(active ? PAL.a : [120, 130, 150], 0.6); g.lineWidth = 1.6; g.stroke();
          label(g, 'K' + (b + 1), x, py, '#fff', 12, 'center', 700);
        }
        g.globalCompositeOperation = 'source-over';
        label(g, on4 ? '122 BPM · 1-2-3-4 每拍恒定底鼓推力' : '122 BPM · 缺少连续四拍驱动', cx, py + 48, rgb(PAL.a, 0.85), 12);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S166 Half-Time Feel ---------- */
    if (mode === 'halftime') {
      let half = 1;
      const arp = [57, 60, 64, 69, 64, 60, 62, 67];
      const topPulse = new Float32Array(16);
      let snarePulse = 0, snareX = 0.5;
      const verb = A.ok ? A.reverb(1.8, 2.5, 0.38, B.input) : null;
      const seq = mkSeq(ctx, {
        bpm: 136, spb: 4, steps: 16,
        onStep(st, w) {
          const wt = Math.max(0.004, w);
          // CONSTANT 136 BPM fast hats + dark synth arp in BOTH modes!
          if (st % 2 === 0 || st === 11 || st === 15) kit.hat(wt, st % 4 === 0 ? 0.7 : 0.42);
          if (st % 2 === 0) A.tone(A.mtof(arp[(st >> 1) % arp.length]), { when: wt, type: 'triangle', dur: 0.1, release: 0.12, gain: 0.065, dest: B.input });
          if (half) {
            // HALF-TIME: massive deep kick + ONE huge beat-3 snare (step 8)!
            if (st === 0 || st === 10) {
              A.thump({ when: wt, freq: 140, to: 38, dur: 0.55, gain: 0.9, dest: B.input });
              kit.bass(wt, st === 0 ? 33 : 36, 0.7, 1.0, 0.75);
            }
            if (st === 8) {
              if (A.ok) A.snare({ when: wt, gain: 0.52, dur: 0.28, dest: B.input });
              if (A.ok && verb) A.snare({ when: wt, gain: 0.4, dur: 0.25, dest: verb });
              kit.clap(wt, 0.75);
            }
          } else {
            // FULL-TIME: brisk kick on 0/8, snare on 4 & 12 (beats 2 & 4)
            if (st === 0 || st === 8) { kit.kick(wt, 0.8); kit.bass(wt, 33, 0.22, 0.85, 0.9); }
            if (st === 4 || st === 12) kit.snare(wt, 0.82);
          }
        },
        onVisual(st) {
          topPulse[st] = 1;
          if (half && st === 8) { snarePulse = 1; snareX = 0.5; ctx.shake(4, 140); }
          if (!half && (st === 4 || st === 12)) { snarePulse = 0.85; snareX = st === 4 ? 0.25 : 0.75; }
        },
      });
      ui.seg(['原速 · 军鼓在 2·4 拍', '半速感 · 军鼓移至第 3 拍'], 1, (i) => {
        half = i;
        ctx.caption(i ? 'BPM 仍是 136！军鼓落到第 3 拍，体感瞬间变宽变沉' : '同样 136 BPM，军鼓在 2·4 拍显得紧凑疾走', 1800);
      });
      ctx.onFrame((t) => {
        const w = C.w, h = C.h; B.update();
        const pos = seq.pos();
        snarePulse *= 0.91;
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.48);
        const rx = Math.max(56, w * 0.1), rw = w - rx * 2;
        // Top rail: constant 136 BPM
        const ty = h * 0.31;
        label(g, '实际速度恒定：136 BPM（踩镲与琶音不变）', rx, ty - 28, rgb(PAL.b, 0.82), 12, 'left', 600);
        for (let i = 0; i < 16; i++) {
          topPulse[i] *= 0.85;
          const x = rx + ((i + 0.5) / 16) * rw;
          const hh = (i % 4 === 0 ? 22 : 11) + topPulse[i] * 18;
          g.fillStyle = rgb(PAL.b, 0.22 + topPulse[i] * 0.75);
          rrect(g, x - 4, ty - hh / 2, 8, hh, 4); g.fill();
        }
        // Bottom gravitational wave: 2-beat span vs wide 4-beat half-time span
        const by = h * 0.58;
        label(g, half ? '体感重拍跨度 ×2（68 BPM 半速沉坠感）' : '体感重拍跨度 ×1（136 BPM 紧促感）', rx, by - 68, rgb(PAL.a, 0.9), 12, 'left', 600);
        g.beginPath();
        const cycles = half ? 1 : 2;
        for (let i = 0; i <= 140; i++) {
          const u = i / 140, x = rx + u * rw;
          const y = by - Math.sin(u * TAU * cycles - Math.PI / 2) * (half ? 52 : 28);
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = rgb(PAL.a, 0.65); g.lineWidth = half ? 3.5 : 2; g.stroke();
        // moving playhead bead on wave
        const u = pos / 16, bx = rx + u * rw, bY = by - Math.sin(u * TAU * cycles - Math.PI / 2) * (half ? 52 : 28);
        g.globalCompositeOperation = 'lighter';
        glow(g, bx, bY, 26 + snarePulse * 48, PAL.a, 0.55 + snarePulse * 0.4);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, bY, 7 + snarePulse * 6, 0, TAU); g.fill();
        // giant beat-3 snare beacon
        if (half) {
          const s3x = rx + 0.5 * rw;
          glow(g, s3x, by - 52, 36 + snarePulse * 100, PAL.a, 0.22 + snarePulse * 0.75);
          label(g, '第 3 拍重击', s3x, by - 90, rgb(PAL.a, 0.9), 13, 'center', 700);
        } else {
          [0.25, 0.75].forEach((p, idx) => {
            const sx = rx + p * rw;
            glow(g, sx, by - 28, 22 + snarePulse * 45, PAL.a, 0.2 + snarePulse * 0.5);
            label(g, idx ? '第 4 拍' : '第 2 拍', sx, by - 54, rgb(PAL.a, 0.75), 11);
          });
        }
        g.globalCompositeOperation = 'source-over';
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S172 Breakbeat ---------- */
    // 8 distinct drum slice primitives: K=kick, H=hat, S=snare, G=ghost, O=open-hat+kick, C=crash+kick, R=snare roll, B=boom-kick
    const SLICES = [
      { id: 0, name: '01 KICK', col: [255, 115, 95], play: (w) => { kit.kick(w, 1.0); kit.hat(w, 0.7); } },
      { id: 1, name: '02 RIDE', col: [115, 225, 240], play: (w) => { kit.ride(w, 0.65); kit.hat(w, 0.6); } },
      { id: 2, name: '03 SNARE', col: [255, 210, 95], play: (w) => { kit.snare(w, 1.05); kit.rim(w, 0.55); } },
      { id: 3, name: '04 GHOST', col: [185, 145, 255], play: (w) => { kit.ghost(w, 0.95); kit.hat(w, 0.5); } },
      { id: 4, name: '05 KICK2', col: [255, 145, 105], play: (w) => { kit.kick(w, 0.92); kit.ride(w, 0.45); } },
      { id: 5, name: '06 OPEN', col: [115, 240, 195], play: (w) => { kit.hat(w, 0.95, true); } },
      { id: 6, name: '07 CRACK', col: [255, 175, 120], play: (w) => { kit.snare(w, 0.92); kit.clap(w, 0.55); } },
      { id: 7, name: '08 ROLL', col: [255, 130, 185], play: (w) => { kit.ghost(w, 0.75); kit.ghost(w + 0.058, 0.95); } },
    ];
    const PATS = [
      [0, 1, 1, 1, 2, 1, 1, 1, 0, 1, 1, 1, 2, 1, 1, 1], // straight
      [0, 1, 4, 1, 2, 1, 3, 4, 1, 3, 0, 4, 2, 5, 3, 7], // classic breakbeat A
      [0, 3, 2, 4, 5, 0, 6, 3, 4, 2, 1, 0, 7, 3, 6, 5], // chopped jungle B
    ];
    let patIdx = 1, activeSlice = 0;
    const sPulse = new Float32Array(8);
    const seq = mkSeq(ctx, {
      bpm: 126, spb: 4, steps: 16,
      onStep(st, w) {
        const wt = Math.max(0.004, w);
        const sid = PATS[patIdx][st];
        SLICES[sid].play(wt);
        if (st === 0 || st === 10) kit.bass(wt, st === 0 ? 38 : 41, 0.24, 0.85, 0.9);
      },
      onVisual(st) {
        activeSlice = PATS[patIdx][st];
        sPulse[activeSlice] = 1;
      },
    });
    ui.seg(['规整直拍', '经典碎拍 A', '切片乱序 B'], 1, (i) => {
      patIdx = i;
      ctx.caption(['平直 4/4 鼓点，没有切片跳跃感', '错落底鼓 + 幽灵军鼓 + 切片重排，灵活跳跃！', '高速鼓组切片重组，充满碎拍推进力'][i], 1700);
    });

    let padBoxes = [];
    ctx.on('down', (p) => {
      for (let i = 0; i < padBoxes.length; i++) {
        const b = padBoxes[i];
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          SLICES[i].play(0); sPulse[i] = 1; activeSlice = i;
          return;
        }
      }
    });

    ctx.onFrame((t) => {
      const w = C.w, h = C.h; B.update();
      const pos = seq.pos();
      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
      // 8 clickable sampler waveform slice pads in upper-mid stage
      const gx = Math.max(48, w * 0.08), gw = w - gx * 2, py = h * 0.26, ph = Math.min(138, h * 0.19);
      const gap = 10, pw = (gw - gap * 7) / 8;
      padBoxes = [];
      for (let i = 0; i < 8; i++) {
        sPulse[i] *= 0.86;
        const x = gx + i * (pw + gap), sl = SLICES[i];
        padBoxes.push({ x, y: py, w: pw, h: ph });
        if (sPulse[i] > 0.08) glow(g, x + pw / 2, py + ph / 2, pw * 0.9, sl.col, sPulse[i] * 0.45);
        g.fillStyle = rgb(sl.col, 0.08 + sPulse[i] * 0.35);
        rrect(g, x, py, pw, ph, 10); g.fill();
        g.strokeStyle = rgb(sl.col, 0.35 + sPulse[i] * 0.65); g.lineWidth = sPulse[i] > 0.3 ? 2.2 : 1.2; g.stroke();
        // stylized drum slice transient waveform inside pad
        g.beginPath();
        for (let k = 0; k < 24; k++) {
          const u = k / 23;
          const amp = Math.exp(-u * (i % 2 ? 2.2 : 4.2)) * Math.sin(u * 26 + i * 3) * (ph * 0.32);
          const wx = x + 6 + u * (pw - 12), wy = py + ph * 0.54 + amp;
          k ? g.lineTo(wx, wy) : g.moveTo(wx, wy);
        }
        g.strokeStyle = rgb(mix3(sl.col, [255, 255, 255], 0.4), 0.75 + sPulse[i] * 0.25); g.lineWidth = 1.6; g.stroke();
        label(g, sl.name, x + pw / 2, py + 18, rgb(sl.col, 0.95), 10, 'center', 600);
      }

      // 16-step sequence bar right-of-left-card showing slice jumps
      const sx = Math.max(w * 0.42, 485), sw = Math.max(220, w - sx - 48), sy = h * 0.62, sh = 52;
      g.fillStyle = 'rgba(0,0,0,.38)'; rrect(g, sx - 12, sy - 28, sw + 24, sh + 52, 12); g.fill();
      label(g, '16 步切片重排序列（可点击上方任意切片即兴触发）', sx, sy - 12, 'rgba(255,255,255,.65)', 11, 'left');
      const curSt = Math.floor(pos) % 16;
      for (let i = 0; i < 16; i++) {
        const sid = PATS[patIdx][i], sl = SLICES[sid];
        const bx = sx + (i / 16) * sw, bw = sw / 16 - 3;
        const on = i === curSt;
        g.fillStyle = rgb(sl.col, on ? 0.95 : 0.32);
        rrect(g, bx, sy, bw, sh, 4); g.fill();
        label(g, String(sid + 1), bx + bw / 2, sy + sh / 2, on ? '#08080c' : 'rgba(255,255,255,.75)', 10, 'center', 700);
      }
      vignette(g, w, h, 0.5);
    });
  });

  /* ====================================================================== */
  /* SCENE as_poly — S167 polyrhythm | S168 microtiming | S169 in the pocket*/
  /* ====================================================================== */
  scene('as_poly', (ctx) => {
    const mode = ctx.params.mode || 'polyrhythm';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      polyrhythm: { a: [115, 225, 255], b: [255, 190, 100], bg0: '#0a1828', bg1: '#020308' },
      microtiming: { a: [185, 145, 255], b: [255, 140, 120], bg0: '#150f26', bg1: '#030207' },
      pocket: { a: [255, 200, 105], b: [115, 235, 195], bg0: '#1c1509', bg1: '#030305' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));
    const kit = mkKit(A, B.input);

    /* ---------- S167 Polyrhythm ---------- */
    if (mode === 'polyrhythm') {
      const RATIOS = [
        { a: 3, b: 2, name: '3 对 2', cap: '同一周期内 3 拍对 2 拍，错位又在 12 点重合！' },
        { a: 4, b: 3, name: '4 对 3', cap: '4 对 3 交织推进，每次回归第 1 拍都格外痛快' },
        { a: 5, b: 4, name: '5 对 4', cap: '5 对 4 精密织体，错位张力拉满后再对齐' },
      ];
      let rIdx = 0, cycleDur = 1.9, alignFlash = 0;
      const clock = clockOf(ctx);
      let cycStart = clock() + 0.12, nextA = 0, nextB = 0;
      const pulseA = new Float32Array(8), pulseB = new Float32Array(8);
      const rings = [];

      const verb = A.ok ? A.reverb(1.5, 2.8, 0.2, B.input) : null;
      ctx.every(20, () => {
        const now = clock();
        const R = RATIOS[rIdx];
        if (now > cycStart + cycleDur + 0.3) { cycStart = now + 0.05; nextA = 0; nextB = 0; }
        // schedule voice A
        while (true) {
          const tA = cycStart + (nextA / R.a) * cycleDur;
          if (tA >= now + 0.12) break;
          const rel = Math.max(0.004, tA - now);
          const idx = nextA;
          if (idx === 0) {
            A.chord([50, 57, 62, 69], { midi: true, when: rel, type: 'triangle', dur: 0.25, release: 0.7, gain: 0.22, dest: verb || B.input });
          }
          A.tone(A.mtof(idx === 0 ? 62 : 57), { when: rel, type: 'triangle', dur: 0.08, release: 0.22, gain: idx === 0 ? 0.24 : 0.17, dest: B.input });
          kit.tom(rel, idx === 0 ? 0.85 : 0.55, idx === 0 ? 155 : 120);
          ctx.after(Math.max(0, rel * 1000), () => {
            pulseA[idx] = 1;
            if (idx === 0) { alignFlash = 1; rings.push({ r: 20, a: 0.95, col: [255, 240, 180] }); }
          });
          nextA++;
          if (nextA >= R.a && nextB >= R.b) { cycStart += cycleDur; nextA = 0; nextB = 0; break; }
          if (nextA >= R.a) break;
        }
        // schedule voice B
        while (nextB < R.b) {
          const tB = cycStart + (nextB / R.b) * cycleDur;
          if (tB >= now + 0.12) break;
          const rel = Math.max(0.004, tB - now);
          const idx = nextB;
          kit.wood(rel, idx === 0 ? 0.9 : 0.75, idx === 0 ? 1480 : 1120);
          A.tone(A.mtof(idx === 0 ? 74 : 69), { when: rel, type: 'sine', dur: 0.05, release: 0.28, gain: 0.11, dest: verb || B.input });
          ctx.after(Math.max(0, rel * 1000), () => { pulseB[idx] = 1; });
          nextB++;
          if (nextA >= R.a && nextB >= R.b) { cycStart += cycleDur; nextA = 0; nextB = 0; break; }
        }
      });

      ui.seg(RATIOS.map((r) => r.name), 0, (i) => {
        rIdx = i; cycStart = clock() + 0.08; nextA = 0; nextB = 0;
        ctx.caption(RATIOS[i].cap, 1700);
      });
      ui.slider('周期速度', 0.65, 1.4, 1.0, 0.05, (v) => Math.round(v * 100) + '%', (v) => { cycleDur = 1.9 / v; });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update();
        alignFlash *= 0.91;
        const R = RATIOS[rIdx];
        const ph = (((clock() - cycStart) / cycleDur) % 1 + 1) % 1;
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.48);
        const cx = w * 0.56, cy = h * 0.48, rad = Math.min(w, h) * 0.28;

        // outer circle & radial sweep hand
        g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.stroke();
        const handA = ph * TAU - Math.PI / 2;
        g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(handA) * (rad + 14), cy + Math.sin(handA) * (rad + 14)); g.stroke();

        // draw inscribed polygon helper
        const drawPoly = (n, rr, col, pulses) => {
          g.beginPath();
          for (let i = 0; i <= n; i++) {
            const a = ((i % n) / n) * TAU - Math.PI / 2;
            const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
            i ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = rgb(col, 0.55); g.lineWidth = 2.2; g.stroke();
          for (let i = 0; i < n; i++) {
            pulses[i] *= 0.88;
            const a = (i / n) * TAU - Math.PI / 2;
            const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
            if (pulses[i] > 0.05) glow(g, x, y, 22 + pulses[i] * 48, col, pulses[i] * 0.8);
            g.fillStyle = rgb(mix3(col, [255, 255, 255], 0.35), 0.95);
            g.beginPath(); g.arc(x, y, 7.5 + pulses[i] * 6, 0, TAU); g.fill();
          }
        };
        g.globalCompositeOperation = 'lighter';
        drawPoly(R.a, rad, PAL.a, pulseA);
        drawPoly(R.b, rad * 0.72, PAL.b, pulseB);
        // 12 o'clock alignment summit flare
        if (alignFlash > 0.05) glow(g, cx, cy - rad, 36 + alignFlash * 95, [255, 245, 200], alignFlash * 0.85);
        for (let i = rings.length - 1; i >= 0; i--) {
          const rn = rings[i]; rn.r += dt * 280; rn.a -= dt * 1.4;
          if (rn.a <= 0) { rings.splice(i, 1); continue; }
          g.strokeStyle = rgb(rn.col, rn.a * 0.65); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, rn.r, 0, TAU); g.stroke();
        }
        g.globalCompositeOperation = 'source-over';
        label(g, '▲ 12 点重合拍', cx, cy - rad - 26, `rgba(255,245,200,${0.55 + alignFlash * 0.45})`, 12, 'center', 600);
        label(g, `外圈 ${R.a} 拍（青 · 低鼓）  ×  内圈 ${R.b} 拍（金 · 木鱼）`, cx, cy + rad + 38, 'rgba(255,255,255,.72)', 12);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S168 Microtiming ---------- */
    if (mode === 'microtiming') {
      let preset = 2, msOffset = 22; // -35..+35 ms; preset 3 = sloppy random
      const BASE = 0.05;
      const marks = [];
      const seq = mkSeq(ctx, {
        bpm: 92, spb: 4, steps: 16,
        onStep(st, w) {
          const tGrid = Math.max(0.008, w + BASE);
          // anchor grid: kick + bass + quiet click hat on exact 0 ms
          if (st === 0 || st === 10) kit.kick(tGrid, 0.85);
          if (st % 2 === 0) kit.hat(tGrid, st % 4 === 0 ? 0.55 : 0.3);
          if (st === 0 || st === 8 || st === 10) kit.bass(tGrid, st === 10 ? 43 : 38, 0.25, 0.85, 0.75);
          // microtimed snare & Rhodes chord!
          if (st === 4 || st === 12) {
            const effMs = preset === 3 ? U.rand(-34, 34) : msOffset;
            const tShift = Math.max(0.004, tGrid + effMs / 1000);
            kit.snare(tShift, 0.92);
            kit.keys(tShift, [50, 57, 60, 64], 0.78, 0.45);
            ctx.after(Math.max(0, tShift * 1000), () => {
              marks.push({ ms: effMs, a: 1, col: preset === 3 ? [255, 110, 110] : effMs < -4 ? PAL.b : effMs > 4 ? PAL.a : [140, 235, 200] });
              if (marks.length > 16) marks.shift();
            });
          }
        },
      });
      const seg = ui.seg(['抢拍 -20ms', '机械 0ms', '拖拍 +22ms', '随机不齐'], 2, (i) => {
        preset = i;
        if (i < 3) { msOffset = [-20, 0, 22][i]; sl.set(msOffset, false); }
        ctx.caption(['微微提前 20 毫秒，紧迫前冲、充满急切感', '零偏差机械对齐，工整但少了呼吸弹性', '刻意慢半拍 22 毫秒，松弛慵懒、极富韵味', '毫无规律的随机乱飘 ≠ 好律动！'][i], 1800);
      });
      const sl = ui.slider('微时值', -35, 35, 22, 1, (v) => (v > 0 ? '+' : '') + v + ' ms', (v) => {
        msOffset = v;
        preset = v < -6 ? 0 : v > 6 ? 2 : 1;
        seg.set(preset, false);
      });

      ctx.onFrame((t, dt) => {
        const w = C.w, h = C.h; B.update();
        const pos = seq.pos();
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.46);
        const cx = w * 0.56, cy = h * 0.46, span = Math.min(w * 0.68, 620);
        const msToX = (ms) => cx + (ms / 42) * (span / 2);

        // Vernier background frame
        g.fillStyle = 'rgba(0,0,0,.35)'; rrect(g, cx - span / 2 - 20, cy - 135, span + 40, 270, 16); g.fill();
        // tick marks every 10ms
        for (let m = -40; m <= 40; m += 10) {
          const x = msToX(m);
          g.strokeStyle = m === 0 ? 'rgba(140,240,205,.7)' : 'rgba(255,255,255,.08)';
          g.lineWidth = m === 0 ? 2.2 : 1;
          g.beginPath(); g.moveTo(x, cy - 108); g.lineTo(x, cy + 98); g.stroke();
          label(g, (m > 0 ? '+' : '') + m + 'ms', x, cy + 116, m === 0 ? 'rgba(140,240,205,.95)' : 'rgba(255,255,255,.42)', 10);
        }
        label(g, '← 抢拍（紧迫前冲）', cx - span * 0.36, cy - 118, rgb(PAL.b, 0.8), 11);
        label(g, '网格 0 ms（底鼓基准）', cx, cy - 118, 'rgba(140,240,205,.88)', 11, 'center', 600);
        label(g, '拖拍（松弛慵懒） →', cx + span * 0.36, cy - 118, rgb(PAL.a, 0.85), 11);

        // target cursor line
        if (preset < 3) {
          const tx = msToX(msOffset);
          g.strokeStyle = rgb(msOffset < -4 ? PAL.b : msOffset > 4 ? PAL.a : [140, 235, 200], 0.55);
          g.setLineDash([4, 4]); g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(tx, cy - 95); g.lineTo(tx, cy + 92); g.stroke(); g.setLineDash([]);
        }
        // historical hit markers
        g.globalCompositeOperation = 'lighter';
        marks.forEach((mk, idx) => {
          mk.a = Math.max(0.18, mk.a - dt * 0.25);
          const x = msToX(mk.ms);
          const y = cy - 75 + (idx / Math.max(1, marks.length - 1)) * 150;
          glow(g, x, y, 16 + mk.a * 24, mk.col, mk.a * 0.65);
          g.fillStyle = rgb(mix3(mk.col, [255, 255, 255], 0.4), mk.a);
          g.beginPath(); g.arc(x, y, 5.5 + (idx === marks.length - 1 ? 3 : 0), 0, TAU); g.fill();
        });
        g.globalCompositeOperation = 'source-over';
        const status = preset === 3 ? '军鼓随机飘移 ±34 ms（松散无章）' : `军鼓与和弦相对基准：${msOffset > 0 ? '+' : ''}${msOffset} ms`;
        label(g, status, cx, cy + 158, 'rgba(255,255,255,.78)', 13, 'center', 600);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S169 In the Pocket ---------- */
    let cfg = 2; // 0=loose/off, 1=stiff grid, 2=in the pocket
    const BASE = 0.05;
    const orbs = [
      { name: '鼓组', col: [255, 145, 115], err: 0, pulse: 0, rScale: 1.0 },
      { name: '贝斯', col: [115, 240, 195], err: 0, pulse: 0, rScale: 0.76 },
      { name: '键盘', col: [255, 205, 110], err: 0, pulse: 0, rScale: 0.52 },
    ];
    let lockGlow = 0;
    const seq = mkSeq(ctx, {
      bpm: 96, spb: 4, steps: 16,
      onStep(st, w) {
        const t0 = Math.max(0.008, w + BASE);
        const eD = cfg === 0 ? U.rand(-0.018, 0.018) : cfg === 2 && (st === 4 || st === 12) ? 0.009 : 0;
        const eB = cfg === 0 ? -0.028 : cfg === 2 ? 0.002 : 0;
        const eK = cfg === 0 ? 0.032 : cfg === 2 ? 0.007 : 0;
        const vFlat = cfg === 1;
        // drums
        if (st === 0 || st === 7 || st === 10) { kit.kick(Math.max(0.004, t0 + eD), vFlat ? 0.78 : (st === 0 ? 1.0 : 0.78)); orbs[0].err = eD * 1000; orbs[0].pulse = 1; }
        if (st === 4 || st === 12) { kit.snare(Math.max(0.004, t0 + eD), vFlat ? 0.72 : 0.92); orbs[0].err = eD * 1000; orbs[0].pulse = 1; }
        if (st % 2 === 0) kit.hat(Math.max(0.004, t0 + eD), vFlat ? 0.5 : (st % 4 === 0 ? 0.85 : 0.42));
        if (cfg === 2 && (st === 9 || st === 15)) kit.ghost(Math.max(0.004, t0 + 0.008), 0.7);
        // bass locked to kick!
        const bNotes = { 0: 38, 6: 43, 7: 45, 10: 38, 14: 41 };
        if (bNotes[st] != null) {
          kit.bass(Math.max(0.004, t0 + eB), bNotes[st], 0.22, vFlat ? 0.72 : (st === 0 ? 1.0 : 0.82), cfg === 2 ? 1.05 : 0.8);
          orbs[1].err = eB * 1000; orbs[1].pulse = 1;
        }
        // keys pocket comping
        if (st === 0 || st === 6 || st === 12) {
          kit.stab(Math.max(0.004, t0 + eK), [57, 60, 64, 67], vFlat ? 0.65 : (st === 6 ? 0.85 : 0.68), 0.12);
          orbs[2].err = eK * 1000; orbs[2].pulse = 1;
        }
        if (cfg === 2 && (st === 0 || st === 4 || st === 12)) lockGlow = 1;
      },
    });
    ui.seg(['脱节 · 抢拖不合', '机械网格 · 稳但僵', '卡在律动里 (In the Pocket)'], 2, (i) => {
      cfg = i;
      ctx.caption(['贝斯抢拍、键盘拖拍，声部互相打架', '全员零误差且力度僵平，稳却失去呼吸', '鼓·贝斯·键盘时间与力度严丝合缝，稳而不僵！'][i], 1800);
    });
    ctx.onFrame((t) => {
      const w = C.w, h = C.h; B.update();
      const pos = seq.pos();
      lockGlow *= 0.9;
      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.46);
      const cx = w * 0.56, cy = h * 0.48, R = Math.min(w, h) * 0.28;

      // Golden Pocket Sweet-Spot Zone at 12 o'clock
      const zoneW = 0.26;
      g.fillStyle = rgb(PAL.a, cfg === 2 ? 0.14 + lockGlow * 0.18 : 0.05);
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 1.15, -Math.PI / 2 - zoneW, -Math.PI / 2 + zoneW); g.closePath(); g.fill();
      g.strokeStyle = rgb(PAL.a, cfg === 2 ? 0.7 : 0.22); g.lineWidth = 1.6;
      g.beginPath(); g.arc(cx, cy, R * 1.15, -Math.PI / 2 - zoneW, -Math.PI / 2 + zoneW); g.stroke();
      label(g, 'POCKET 咬合区', cx, cy - R * 1.24, rgb(PAL.a, cfg === 2 ? 0.95 : 0.45), 11, 'center', 700);

      // 3 concentric instrument phase rings
      g.globalCompositeOperation = 'lighter';
      orbs.forEach((o, i) => {
        o.pulse *= 0.87;
        const rr = R * o.rScale;
        g.strokeStyle = rgb(o.col, 0.22 + o.pulse * 0.35); g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke();
        // angle relative to 12 o'clock sweet spot = phase offset
        const phaseA = -Math.PI / 2 + (o.err / 35) * 0.85 + Math.sin(t * 2 + i) * (cfg === 2 ? 0.02 : cfg === 0 ? 0.16 : 0);
        const ox = cx + Math.cos(phaseA) * rr, oy = cy + Math.sin(phaseA) * rr;
        glow(g, ox, oy, 20 + o.pulse * 42, o.col, 0.35 + o.pulse * 0.6);
        g.fillStyle = rgb(mix3(o.col, [255, 255, 255], 0.4), 0.95);
        g.beginPath(); g.arc(ox, oy, 8 + o.pulse * 5, 0, TAU); g.fill();
        label(g, o.name, ox + 22, oy, rgb(o.col, 0.9), 11, 'left', 600);
      });
      if (cfg === 2 && lockGlow > 0.05) glow(g, cx, cy, R * 0.65, PAL.a, lockGlow * 0.38);
      g.globalCompositeOperation = 'source-over';
      label(g, ['各声部错位散开，缺少咬合', '机械重合但力度僵死', '三声部稳稳咬进黄金凹槽，松弛又扎实'][cfg], cx, cy + R * 1.24, rgb(PAL.a, 0.88), 12);
      vignette(g, w, h, 0.5);
    });
  });

  /* ====================================================================== */
  /* SCENE as_motifs — S170 riff | S171 ostinato | S173 walking bass        */
  /* ====================================================================== */
  scene('as_motifs', (ctx) => {
    const mode = ctx.params.mode || 'riff';
    const A = ctx.audio, ac = A.ctx, B = mkBus(ctx);
    const C = ctx.canvas2d(), g = C.g;
    const PAL = {
      riff: { a: [255, 130, 95], b: [255, 215, 110], bg0: '#24100a', bg1: '#040204' },
      ostinato: { a: [135, 195, 255], b: [255, 185, 115], bg0: '#0a1426', bg1: '#020307' },
      walking: { a: [245, 185, 110], b: [115, 225, 205], bg0: '#1a130b', bg1: '#040304' },
    }[mode];
    const ui = mkUI(ctx, rgb(PAL.a));
    const kit = mkKit(A, B.input);

    /* ---------- S170 Riff ---------- */
    if (mode === 'riff') {
      let cfg = 1, boostOct = 0;
      let riffBus = null;
      if (A.ok) {
        const ws = ac.createWaveShaper(); ws.curve = curveTanh(2.3); ws.oversample = '2x';
        const lp = bq(ac, 'lowpass', 2800, 1.3, B.input);
        riffBus = gainN(ac, 0.85, ws); ws.connect(lp);
      }
      // 16-step iconic motifs (midi or 0 for rest)
      const RIFF_A = [52, 0, 52, 55, 0, 52, 0, 50, 48, 0, 0, 0, 47, 0, 0, 0]; // bold rock hook (E3-E3-G3-E3-D3-C3-B2)
      const RIFF_B = [50, 0, 0, 53, 55, 0, 57, 0, 0, 60, 57, 55, 53, 0, 50, 0]; // funky hook (D3-F3-G3-A3-C4-A3-G3-F3-D3)
      const SCALE = [47, 48, 50, 52, 55, 57, 59, 60];
      const activeNotes = new Array(16).fill(0);
      const pulse = new Float32Array(16);
      const seq = mkSeq(ctx, {
        bpm: 108, spb: 4, steps: 16,
        onStep(st, w) {
          const wt = Math.max(0.004, w);
          if (st === 0 || st === 8 || (cfg === 2 && st === 10)) kit.kick(wt, 0.88);
          if (st === 4 || st === 12) kit.snare(wt, 0.82);
          if (st % 2 === 0) kit.hat(wt, 0.55);
          const n = cfg === 0 ? (st % 2 === 0 || Math.random() < 0.35 ? U.pick(SCALE) : 0) : (cfg === 1 ? RIFF_A[st] : RIFF_B[st]);
          activeNotes[st] = n;
          if (n) {
            const pitch = n + (boostOct > 0 ? 12 : 0);
            const f = A.mtof(pitch);
            A.tone(f, { when: wt, type: 'sawtooth', dur: cfg === 1 && (st === 8 || st === 12) ? 0.38 : 0.16, release: 0.12, filter: 'lowpass', freq: 1400, filterEnv: 3600, q: 2.2, gain: 0.24, dest: riffBus || B.input });
            A.tone(f * 0.5, { when: wt, type: 'triangle', dur: 0.18, release: 0.1, gain: 0.16, dest: B.input });
          }
          if (st === 15 && boostOct > 0) boostOct--;
        },
        onVisual(st) { if (activeNotes[st]) pulse[st] = 1; },
      });
      ui.seg(['无主题游走', '摇滚短句 Riff A', '放克短句 Riff B'], 1, (i) => {
        cfg = i;
        ctx.caption(['音符随机飘走，听完记不住钩子', '鲜明利落的标志性短句，一遍就钻进脑海！', '跳跃切分的放克乐句，越循环越上头'][i], 1700);
      });
      ctx.on('down', () => { boostOct = 1; ctx.caption('高八度加力重奏！', 900); });

      ctx.onFrame((t) => {
        const w = C.w, h = C.h; B.update();
        const pos = seq.pos();
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.45);
        const gx = Math.max(54, w * 0.09), gw = w - gx * 2, gy = h * 0.45, gh = Math.min(200, h * 0.26);
        const pat = cfg === 0 ? activeNotes : (cfg === 1 ? RIFF_A : RIFF_B);
        const noteY = (m) => gy + gh * 0.5 - ((m - 46) / 15) * gh;

        // glowing hook contour polyline
        g.globalCompositeOperation = 'lighter';
        if (cfg > 0) {
          g.beginPath();
          let started = false;
          for (let i = 0; i < 16; i++) {
            if (!pat[i]) continue;
            const x = gx + ((i + 0.5) / 16) * gw, y = noteY(pat[i]);
            if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y);
          }
          g.strokeStyle = rgb(PAL.a, 0.42); g.lineWidth = 4; g.stroke();
          g.strokeStyle = rgb(PAL.b, 0.78); g.lineWidth = 1.6; g.stroke();
        }
        // playhead bar
        const px = gx + (pos / 16) * gw;
        g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(px, gy - gh * 0.65); g.lineTo(px, gy + gh * 0.65); g.stroke();

        // note nodes
        for (let i = 0; i < 16; i++) {
          pulse[i] *= 0.88;
          if (!pat[i]) continue;
          const x = gx + ((i + 0.5) / 16) * gw, y = noteY(pat[i]);
          const col = cfg === 0 ? [150, 160, 175] : (i === 0 ? PAL.b : PAL.a);
          if (pulse[i] > 0.05) glow(g, x, y, 22 + pulse[i] * 55, col, pulse[i] * 0.85);
          g.fillStyle = rgb(mix3(col, [255, 255, 255], 0.35), cfg === 0 ? 0.35 + pulse[i] * 0.5 : 0.95);
          g.beginPath(); g.arc(x, y, (cfg === 0 ? 5 : 8.5) + pulse[i] * 6, 0, TAU); g.fill();
        }
        g.globalCompositeOperation = 'source-over';
        label(g, cfg > 0 ? '短小鲜明的轮廓反复刻入记忆（点击可高八度变奏）' : '无重复记忆点 · 听过即散', gx + gw, gy - gh * 0.72, rgb(PAL.b, 0.82), 12, 'right');
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S171 Ostinato ---------- */
    if (mode === 'ostinato') {
      let evolve = 1, bloom = 0.8;
      const OST = [62, 69, 65, 69, 64, 69, 65, 69]; // hypnotic 8-note D minor ostinato motor
      const HARMS = [
        { name: 'Dm', bass: 38, pad: [50, 57, 62, 65] },
        { name: 'B♭', bass: 34, pad: [46, 53, 58, 62] },
        { name: 'F', bass: 41, pad: [48, 53, 57, 60] },
        { name: 'C', bass: 36, pad: [48, 55, 60, 64] },
      ];
      const pulse = new Float32Array(8);
      let curBar = 0;
      const verb = A.ok ? A.reverb(2.5, 2.5, 0.32, B.input) : null;
      const seq = mkSeq(ctx, {
        bpm: 112, spb: 4, steps: 64,
        onStep(st, w) {
          const wt = Math.max(0.004, w);
          const oIdx = st % 8, bar = st >> 4;
          // perpetual crisp repeating ostinato pattern
          const f = A.mtof(OST[oIdx]);
          A.pluck(f, { when: wt, gain: oIdx === 0 ? 0.19 : 0.14, dur: 0.55, damp: 0.993, bright: 0.72, dest: B.input });
          if (verb) A.tone(f, { when: wt, type: 'triangle', dur: 0.06, release: 0.18, gain: 0.05, dest: verb });
          if (evolve && bloom > 0.05) {
            const hObj = HARMS[bar % 4];
            if (st % 16 === 0) {
              // evolving orchestral pad & deep bass bloom above the unchanging ostinato!
              A.tone(A.mtof(hObj.bass), { when: wt, type: 'sawtooth', filter: 'lowpass', freq: 380, attack: 0.12, dur: 1.7, release: 0.7, gain: 0.2 * bloom, dest: B.input });
              hObj.pad.forEach((m, i) => A.tone(A.mtof(m), { when: wt + i * 0.02, type: 'sawtooth', filter: 'lowpass', freq: 950 + bloom * 1400, attack: 0.22, dur: 1.7, release: 0.9, gain: 0.036 * bloom, dest: verb || B.input }));
            }
            if (st % 8 === 0 && bloom > 0.4) kit.tom(wt, 0.45 * bloom, 95);
          }
        },
        onVisual(st) { pulse[st % 8] = 1; curBar = st >> 4; },
      });
      ui.seg(['仅单调重复', '持续音型 + 渐进铺陈'], 1, (i) => {
        evolve = i;
        ctx.caption(i ? '不变的 8 音底纹托起渐进和声，越听越催眠震撼' : '只有单调干复读：缺少变化时重复容易令人疲倦', 1800);
      });
      ui.slider('铺陈层次', 0, 1, 0.8, 0.05, (v) => Math.round(v * 100) + '%', (v) => { bloom = v; });

      ctx.onFrame((t) => {
        const w = C.w, h = C.h; B.update();
        const pos = seq.pos();
        const barFrac = (pos % 16) / 16;
        backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.56, 0.48);
        const cx = w * 0.56, cy = h * 0.48, R = Math.min(w, h) * 0.22;

        // outer blooming harmonic aurora waves (when evolve = 1)
        g.globalCompositeOperation = 'lighter';
        if (evolve && bloom > 0.05) {
          const barCols = [[135, 195, 255], [220, 145, 255], [255, 195, 110], [125, 235, 195]];
          const bCol = barCols[curBar % 4];
          for (let k = 1; k <= 4; k++) {
            const rr = R * (1.2 + k * 0.28 + Math.sin(t * 0.9 + k) * 0.05) * (0.75 + bloom * 0.35);
            g.strokeStyle = rgb(bCol, (0.28 - k * 0.05) * bloom * (0.5 + 0.5 * Math.sin(barFrac * Math.PI)));
            g.lineWidth = 2.4;
            g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke();
          }
          glow(g, cx, cy, R * 2.2, bCol, 0.14 * bloom);
        }

        // inner perpetual 8-node ostinato geometric loom
        g.strokeStyle = rgb(PAL.a, 0.3); g.lineWidth = 1.6;
        g.beginPath();
        for (let i = 0; i <= 8; i++) {
          const a = ((i % 8) / 8) * TAU - Math.PI / 2;
          const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
        const handA = ((pos % 8) / 8) * TAU - Math.PI / 2;
        g.strokeStyle = rgb(PAL.a, 0.5); g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(handA) * R, cy + Math.sin(handA) * R); g.stroke();
        for (let i = 0; i < 8; i++) {
          pulse[i] *= 0.86;
          const a = (i / 8) * TAU - Math.PI / 2;
          const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
          if (pulse[i] > 0.05) glow(g, x, y, 20 + pulse[i] * 40, PAL.a, pulse[i] * 0.8);
          g.fillStyle = rgb(mix3(PAL.a, [255, 255, 255], 0.35), 0.92);
          g.beginPath(); g.arc(x, y, 6.5 + pulse[i] * 5, 0, TAU); g.fill();
        }
        g.globalCompositeOperation = 'source-over';
        label(g, evolve ? `外层和声渐进：${HARMS[curBar % 4].name}  ·  内层 8 音底纹恒定不变` : '仅 8 音持续重复（无上层发展）', cx, cy + R * 1.55, 'rgba(255,255,255,.72)', 12);
        vignette(g, w, h, 0.5);
      });
      return;
    }

    /* ---------- S173 Walking Bass ---------- */
    let walking = 1;
    // 16-beat jazz ii-V-I-VI walking line with authentic chromatic leading tones
    const WALK = [
      { m: 38, ch: 'Dm7', lbl: 'D', chr: false }, { m: 41, ch: 'Dm7', lbl: 'F', chr: false }, { m: 45, ch: 'Dm7', lbl: 'A', chr: false }, { m: 44, ch: 'Dm7', lbl: 'A♭', chr: true },
      { m: 43, ch: 'G7', lbl: 'G', chr: false }, { m: 47, ch: 'G7', lbl: 'B', chr: false }, { m: 50, ch: 'G7', lbl: 'D', chr: false }, { m: 49, ch: 'G7', lbl: 'D♭', chr: true },
      { m: 36, ch: 'Cmaj7', lbl: 'C', chr: false }, { m: 40, ch: 'Cmaj7', lbl: 'E', chr: false }, { m: 43, ch: 'Cmaj7', lbl: 'G', chr: false }, { m: 47, ch: 'Cmaj7', lbl: 'B', chr: false },
      { m: 45, ch: 'A7', lbl: 'A', chr: false }, { m: 43, ch: 'A7', lbl: 'G', chr: false }, { m: 41, ch: 'A7', lbl: 'F', chr: false }, { m: 39, ch: 'A7', lbl: 'E♭', chr: true },
    ];
    const ROOTS = [38, 38, 38, 38, 43, 43, 43, 43, 36, 36, 36, 36, 45, 45, 45, 45];
    const CHORDS = [[53, 57, 60, 64], [53, 57, 59, 64], [52, 55, 59, 62], [52, 55, 58, 61]];
    const bPulse = new Float32Array(16);
    let curStep = 0;

    const upright = (w, midi) => {
      if (!A.ok) return;
      const f = A.mtof(midi);
      // warm woody upright double-bass: sine body + damped triangle warmth + finger pluck click
      A.tone(f, { when: w, type: 'sine', attack: 0.006, dur: 0.42, release: 0.14, gain: 0.4, dest: B.input });
      A.tone(f, { when: w, type: 'triangle', attack: 0.004, dur: 0.28, release: 0.12, filter: 'lowpass', freq: 420, filterEnv: 1100, q: 1.5, gain: 0.24, dest: B.input });
      A.click({ when: w, filter: 'bandpass', freq: 850, q: 2, dur: 0.014, gain: 0.12, dest: B.input });
    };
    const seq = mkSeq(ctx, {
      bpm: 116, spb: 1, steps: 16,
      onStep(st, w) {
        const wt = Math.max(0.004, w);
        const sd = seq.stepDur();
        const m = walking ? WALK[st].m : ROOTS[st];
        upright(wt, m);
        // swung jazz ride + 2/4 hi-hat chick
        kit.ride(wt, 0.82);
        if (st % 2 === 1) { kit.ride(wt + sd * 0.66, 0.52); kit.hat(wt, 0.72); }
        // warm Rhodes jazz comping on bar start + swung offbeat
        if (st % 4 === 0) kit.keys(wt, CHORDS[(st >> 2) % 4], 0.68, 0.55);
        if (st % 4 === 2) kit.keys(wt + sd * 0.66, CHORDS[(st >> 2) % 4], 0.48, 0.26);
      },
      onVisual(st) { curStep = st; bPulse[st] = 1; },
    });
    ui.seg(['原地踏步 (仅根音)', '行进贝斯 (Walking Bass)'], 1, (i) => {
      walking = i;
      ctx.caption(i ? '每拍稳健迈步并半音衔接到下个和弦，持续向前流动！' : '只反复弹根音，停在原地缺少推进感', 1800);
    });

    ctx.onFrame((t) => {
      const w = C.w, h = C.h; B.update();
      const pos = seq.pos();
      backdrop(g, w, h, PAL.bg0, PAL.bg1, 0.55, 0.46);
      const gx = Math.max(54, w * 0.08), gw = w - gx * 2, gy = h * 0.47, gh = Math.min(200, h * 0.28);
      const stepW = gw / 16;
      const pitchY = (m) => gy + gh * 0.5 - ((m - 35) / 16) * gh;

      // 4 chord bar backdrops + headers
      ['Dm7', 'G7', 'Cmaj7', 'A7'].forEach((nm, bar) => {
        const bx = gx + (bar / 4) * gw, bw = gw / 4;
        const active = (curStep >> 2) === bar;
        g.fillStyle = active ? 'rgba(245,185,110,.07)' : 'rgba(255,255,255,.02)';
        rrect(g, bx + 4, gy - gh * 0.72, bw - 8, gh * 1.44, 10); g.fill();
        label(g, nm, bx + bw / 2, gy - gh * 0.58, active ? rgb(PAL.a, 0.95) : 'rgba(255,255,255,.38)', 14, 'center', 700);
      });

      // arched walking stride connectors between consecutive steps
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 15; i++) {
        const m0 = walking ? WALK[i].m : ROOTS[i], m1 = walking ? WALK[i + 1].m : ROOTS[i + 1];
        const x0 = gx + (i + 0.5) * stepW, y0 = pitchY(m0);
        const x1 = gx + (i + 1.5) * stepW, y1 = pitchY(m1);
        const isChr = walking && WALK[i].chr;
        g.strokeStyle = rgb(isChr ? PAL.b : PAL.a, 0.4); g.lineWidth = 2;
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - (walking ? 24 : 4), x1, y1); g.stroke();
      }
      // footsteps
      for (let i = 0; i < 16; i++) {
        bPulse[i] *= 0.88;
        const m = walking ? WALK[i].m : ROOTS[i];
        const x = gx + (i + 0.5) * stepW, y = pitchY(m);
        const isChr = walking && WALK[i].chr;
        const col = isChr ? PAL.b : PAL.a;
        if (bPulse[i] > 0.05) glow(g, x, y, 20 + bPulse[i] * 48, col, bPulse[i] * 0.85);
        g.fillStyle = rgb(mix3(col, [255, 255, 255], 0.35), 0.45 + bPulse[i] * 0.55);
        g.beginPath(); g.arc(x, y, 7 + bPulse[i] * 5.5, 0, TAU); g.fill();
        label(g, walking ? WALK[i].lbl : WALK[i & ~3].lbl, x, y + 20, rgb(col, 0.78), 10, 'center', 600);
      }
      // moving walker bead
      const ci = Math.floor(pos) % 16, ni = (ci + 1) % 16, fr = pos - Math.floor(pos);
      const mA = walking ? WALK[ci].m : ROOTS[ci], mB = walking ? WALK[ni].m : ROOTS[ni];
      const wx = gx + ((ci + 0.5 + (ni > ci ? fr : 0)) / 16) * gw;
      const wy = lerp(pitchY(mA), pitchY(mB), ni > ci ? fr : 0) - Math.sin(fr * Math.PI) * (walking ? 18 : 2);
      glow(g, wx, wy, 28, [255, 240, 190], 0.65);
      g.globalCompositeOperation = 'source-over';
      label(g, walking ? '金点：和弦骨干步进   ·   青点：半音导音衔接下一和弦' : '仅重复和弦根音，原地踏步', gx + gw, gy + gh * 0.86, 'rgba(255,255,255,.55)', 11, 'right');
      vignette(g, w, h, 0.5);
    });
  });

  map({
    // 空间声音与还原 (S128–S145)
    S128: { scene: 'as_dome',     p: { mode: 'atmos' },       hint: '拖动旋转视角，切换对比头顶声道' },
    S129: { scene: 'as_dome',     p: { mode: 'dtsx' },        hint: '拖动声源自由移动，对比对象与声道' },
    S130: { scene: 'as_head',     p: { mode: 'spatial' },     hint: '拖动声源绕头移动，切换空间音频' },
    S131: { scene: 'as_head',     p: { mode: 'track' },       hint: '左右拖动转头，对比头部追踪开关' },
    S132: { scene: 'as_stage',    p: { mode: 'stereo' },      hint: '左右拖动乐器位置，切换单双声道' },
    S133: { scene: 'as_dome',     p: { mode: 'surround' },    hint: '切换2.0与5.1环绕，听四周声源' },
    S134: { scene: 'as_head',     p: { mode: 'binaural' },    hint: '拖动剪刀绕耳移动，对比双耳录音' },
    S135: { scene: 'as_head',     p: { mode: 'dummy' },       hint: '拖动苍蝇贴近双耳，对比人头话筒' },
    S136: { scene: 'as_ambi',     p: {},                      hint: '拖动旋转整圈声场，切换一阶与高阶' },
    S137: { scene: 'as_stage',    p: { mode: 'stage' },       hint: '前后左右拖动乐器，感受舞台宽深' },
    S138: { scene: 'as_stage',    p: { mode: 'imaging' },     hint: '拖动乐器并切换对比，听声像聚焦' },
    S139: { scene: 'as_head',     p: { mode: 'extern' },      hint: '拖动吉他手并切换，对比头内与头外' },
    S140: { scene: 'as_dome',     p: { mode: 'envelop' },     hint: '拖动环顾四周，对比旁观与包围感' },
    S141: { scene: 'as_room',     p: { mode: 'correct' },     hint: '切换房间校正，听低频轰鸣收敛' },
    S142: { scene: 'as_fidelity', p: { mode: 'hifi' },        hint: '切换失真、染色与高保真还原对比' },
    S143: { scene: 'as_fidelity', p: { mode: 'lossless' },    hint: '切换有损、无损或仅听被丢掉的细节' },
    S144: { scene: 'as_fidelity', p: { mode: 'hires' },       hint: '切换三种采样规格，观察阶梯与细节' },
    S145: { scene: 'as_room',     p: { mode: 'treat' },       hint: '点击房间内拍手，切换三种声学处理' },
    // 音色与音质形容 (S146–S159)
    S146: { scene: 'as_spectral', p: { mode: 'transparent' }, hint: '左右拖动或切换，擦去蒙雾听通透感' },
    S147: { scene: 'as_spectral', p: { mode: 'warm' },        hint: '左右拖动或切换，对比冰冷与温暖感' },
    S148: { scene: 'as_spectral', p: { mode: 'silky' },       hint: '左右拖动对比毛刺与丝滑高频' },
    S149: { scene: 'as_spectral', p: { mode: 'air' },         hint: '左右拖动抬起天花板，感受空气感' },
    S150: { scene: 'as_spectral', p: { mode: 'body' },        hint: '左右拖动或切换，对比单薄与饱满度' },
    S151: { scene: 'as_harmonics', p: {},                     hint: '滑动下方泛音柱或切换预设对比' },
    S152: { scene: 'as_separate', p: {},                      hint: '点击光带独奏该乐器，切换分离度' },
    S153: { scene: 'as_dynamics', p: { mode: 'contrast' },    hint: '切换压平与高动态，点击可触发强奏' },
    S154: { scene: 'as_dynamics', p: { mode: 'transient' },   hint: '点击屏幕敲击，对比瞬态清晰度' },
    S155: { scene: 'as_dynamics', p: { mode: 'sub' },         hint: '切换对比截断、轰鸣与深沉下潜' },
    S156: { scene: 'as_dynamics', p: { mode: 'punch' },       hint: '点击屏幕击打，对比紧致冲击力' },
    S157: { scene: 'as_texture',  p: { mode: 'grain' },       hint: '左右拖动调粗糙度，感受声音颗粒感' },
    S158: { scene: 'as_texture',  p: { mode: 'intimate' },    hint: '左右拖动改变麦距，听贴耳呼吸感' },
    S159: { scene: 'as_texture',  p: { mode: 'lofi' },        hint: '切换数字与旧磁带，拖动调老化程度' },
    // 节奏与身体律动 (S160–S173)
    S160: { scene: 'as_groove',   p: { mode: 'groove' },      hint: '切换机械与律动，点击可拍手加入' },
    S161: { scene: 'as_groove',   p: { mode: 'syncopation' }, hint: '点击格点开关切分重音，对比正拍' },
    S162: { scene: 'as_groove',   p: { mode: 'swing' },       hint: '拖动摇摆比例滑杆，听长短弹性变化' },
    S163: { scene: 'as_groove',   p: { mode: 'shuffle' },     hint: '切换二连音与三连音滚轮摇摆' },
    S164: { scene: 'as_beats',    p: { mode: 'backbeat' },    hint: '切换一三拍与二四拍后拍重音' },
    S165: { scene: 'as_beats',    p: { mode: 'four' },        hint: '切换零散底鼓与每拍四踩底鼓' },
    S166: { scene: 'as_beats',    p: { mode: 'halftime' },    hint: '同速136BPM下切换原速与半速' },
    S167: { scene: 'as_poly',     p: { mode: 'polyrhythm' },  hint: '切换3对2、4对3、5对4复节奏' },
    S168: { scene: 'as_poly',     p: { mode: 'microtiming' }, hint: '拖动微时值滑杆，听抢拍与拖拍差别' },
    S169: { scene: 'as_poly',     p: { mode: 'pocket' },      hint: '切换脱节、死板与卡在律动里' },
    S170: { scene: 'as_motifs',   p: { mode: 'riff' },        hint: '切换游走与标志性短句，点击高八度' },
    S171: { scene: 'as_motifs',   p: { mode: 'ostinato' },    hint: '切换干重复与渐进铺陈，调层次滑杆' },
    S172: { scene: 'as_beats',    p: { mode: 'breakbeat' },   hint: '切换碎拍编排，点击上方切片即兴打' },
    S173: { scene: 'as_motifs',   p: { mode: 'walking' },     hint: '切换原地根音与爵士行进贝斯' },
  });
})();
