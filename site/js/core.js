/* =========================================================================
 * Sensy core engine
 * - scene registry:  Sensy.scene(name, factory)
 * - entry mapping:   Sensy.map({ S001: { scene:'xxx', p:{...}, hint:'...' } })
 * - runtime ctx passed to each scene factory (see README in scenes/_API.md)
 * ========================================================================= */
(function () {
  'use strict';

  const Sensy = (window.Sensy = window.Sensy || {});
  Sensy.scenes = Sensy.scenes || {};
  Sensy.mapping = Sensy.mapping || {};

  Sensy.scene = function (name, factory) {
    if (Sensy.scenes[name]) console.warn('[Sensy] scene overwritten:', name);
    Sensy.scenes[name] = factory;
  };
  Sensy.map = function (obj) {
    for (const k in obj) {
      if (Sensy.mapping[k]) console.warn('[Sensy] mapping overwritten:', k);
      Sensy.mapping[k] = obj[k];
    }
  };

  /* ------------------------------------------------------------------ */
  /* utilities                                                            */
  /* ------------------------------------------------------------------ */
  const U = (Sensy.util = {
    clamp: (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    smooth: (a, b, x) => { const t = U.clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); },
    rand: (a = 0, b = 1) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    TAU: Math.PI * 2,
    easeInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    easeOut: (t) => 1 - Math.pow(1 - t, 3),
    easeIn: (t) => t * t * t,
    easeOutBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    easeOutElastic: (t) => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1,
    hsl: (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`,
    // seeded PRNG
    seeded(seed = 1) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    // 2D value noise
    noise2: (function () {
      const p = new Uint8Array(512); const r = U_seed(7);
      for (let i = 0; i < 256; i++) p[i] = i;
      for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      for (let i = 0; i < 256; i++) p[i + 256] = p[i];
      const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
      const grad = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
      return function (x, y) {
        const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
        x -= Math.floor(x); y -= Math.floor(y);
        const u = fade(x), v = fade(y);
        const a = p[X] + Y, b = p[X + 1] + Y;
        return 0.5 + 0.5 * ((1 - v) * ((1 - u) * grad(p[a], x, y) + u * grad(p[b], x - 1, y)) + v * ((1 - u) * grad(p[a + 1], x, y - 1) + u * grad(p[b + 1], x - 1, y - 1)));
      };
    })(),
  });
  function U_seed(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ------------------------------------------------------------------ */
  /* global audio                                                         */
  /* ------------------------------------------------------------------ */
  const AudioHub = (Sensy.audioHub = {
    ctx: null, master: null, comp: null, muted: false, volume: 0.8,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.comp = this.ctx.createDynamicsCompressor();
        this.comp.threshold.value = -14; this.comp.knee.value = 12; this.comp.ratio.value = 4;
        this.comp.attack.value = 0.003; this.comp.release.value = 0.25;
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.comp.connect(this.master); this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
    },
  });

  // cache of noise buffers
  const noiseCache = {};
  function noiseBuffer(ac, type) {
    if (noiseCache[type]) return noiseCache[type];
    const len = ac.sampleRate * 4;
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (type === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else if (type === 'brown') {
          last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5;
        } else d[i] = w * 0.5;
      }
    }
    noiseCache[type] = buf;
    return buf;
  }
  const irCache = {};
  function impulse(ac, seconds = 2.5, decay = 2.5, reverse = false) {
    const key = seconds + '_' + decay + '_' + reverse;
    if (irCache[key]) return irCache[key];
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const n = reverse ? len - i : i;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - n / len, decay);
      }
    }
    irCache[key] = buf;
    return buf;
  }

  /** Per-scene audio toolkit. Everything routes to `out`, which is faded and torn down on dispose. */
  function makeAudio(scope) {
    const ac = AudioHub.ensure();
    if (!ac) {
      // silent stub
      const stub = new Proxy(function () {}, { get: () => stub, apply: () => stub });
      return { ok: false, ctx: null, out: null, now: () => 0, mtof: (m) => 440 * Math.pow(2, (m - 69) / 12), __stub: stub,
        noise: () => stub, osc: () => stub, tone: () => {}, click: () => {}, thump: () => {}, reverb: () => null, delay: () => null,
        filter: () => null, pan: () => null, gain: () => null, lfo: () => stub, chord: () => {}, pluck: () => {}, dispose() {} };
    }
    const out = ac.createGain();
    out.gain.value = 0;
    out.connect(AudioHub.comp);
    out.gain.setTargetAtTime(1, ac.currentTime, 0.08);
    const live = new Set();
    const nodes = [];
    const track = (n) => { nodes.push(n); return n; };

    const A = {
      ok: true, ctx: ac, out,
      now: () => ac.currentTime,
      mtof: (m) => 440 * Math.pow(2, (m - 69) / 12),
      gain(v = 1, dest = out) { const g = track(ac.createGain()); g.gain.value = v; if (dest) g.connect(dest); return g; },
      filter(type = 'lowpass', freq = 1000, q = 0.7, dest = out) { const f = track(ac.createBiquadFilter()); f.type = type; f.frequency.value = freq; f.Q.value = q; if (dest) f.connect(dest); return f; },
      pan(v = 0, dest = out) { const p = track(ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain()); if (p.pan) p.pan.value = v; if (dest) p.connect(dest); return p; },
      /** convolution reverb; returns input GainNode. wet signal → dest */
      reverb(seconds = 2.5, decay = 2.5, wet = 0.5, dest = out, reverse = false) {
        const input = track(ac.createGain()); const conv = track(ac.createConvolver());
        conv.buffer = impulse(ac, seconds, decay, reverse);
        const w = track(ac.createGain()); w.gain.value = wet;
        input.connect(conv); conv.connect(w); w.connect(dest);
        input.wetGain = w; return input;
      },
      /** feedback delay; returns input GainNode */
      delay(time = 0.3, feedback = 0.4, wet = 0.5, dest = out) {
        const input = track(ac.createGain()); const d = track(ac.createDelay(5)); const fb = track(ac.createGain()); const w = track(ac.createGain());
        d.delayTime.value = time; fb.gain.value = feedback; w.gain.value = wet;
        input.connect(d); d.connect(fb); fb.connect(d); d.connect(w); w.connect(dest);
        input.delayNode = d; input.feedback = fb; input.wetGain = w; return input;
      },
      /** looping noise source. returns {src, gain, filter?, stop()} */
      noise(type = 'white', opt = {}) {
        const src = ac.createBufferSource(); src.buffer = noiseBuffer(ac, type); src.loop = true;
        src.loopStart = Math.random() * 3; 
        const g = ac.createGain(); g.gain.value = opt.gain ?? 0.3;
        let head = src;
        if (opt.filter) { const f = ac.createBiquadFilter(); f.type = opt.filter; f.frequency.value = opt.freq ?? 1000; f.Q.value = opt.q ?? 0.7; src.connect(f); head = f; src.filterNode = f; }
        head.connect(g); g.connect(opt.dest || out);
        src.start(ac.currentTime + (opt.when || 0), src.loopStart);
        const h = { src, gain: g, filter: src.filterNode, stop(t = 0.2) { try { g.gain.setTargetAtTime(0, ac.currentTime, t / 3); src.stop(ac.currentTime + t + 0.05); } catch (e) {} live.delete(h); } };
        live.add(h); return h;
      },
      /** continuous oscillator. returns {osc, gain, stop()} */
      osc(type = 'sine', freq = 440, opt = {}) {
        const o = ac.createOscillator(); o.type = type; o.frequency.value = freq; if (opt.detune) o.detune.value = opt.detune;
        const g = ac.createGain(); g.gain.value = 0;
        o.connect(g); g.connect(opt.dest || out);
        const t0 = ac.currentTime;
        g.gain.setTargetAtTime(opt.gain ?? 0.2, t0, (opt.attack ?? 0.05) / 3);
        o.start(t0);
        const h = { osc: o, gain: g, stop(t = 0.3) { try { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, t / 3); o.stop(ac.currentTime + t + 0.1); } catch (e) {} live.delete(h); } };
        live.add(h); return h;
      },
      /** LFO connected to an AudioParam: lfo(param, rate, depth, type) */
      lfo(param, rate = 1, depth = 100, type = 'sine') {
        const o = ac.createOscillator(); o.type = type; o.frequency.value = rate;
        const g = ac.createGain(); g.gain.value = depth; o.connect(g); g.connect(param); o.start();
        const h = { osc: o, gain: g, stop() { try { o.stop(); } catch (e) {} live.delete(h); } };
        live.add(h); return h;
      },
      /** one-shot enveloped note */
      tone(freq, opt = {}) {
        const t = ac.currentTime + (opt.when || 0);
        const o = ac.createOscillator(); o.type = opt.type || 'sine'; o.frequency.setValueAtTime(freq, t);
        if (opt.glide) o.frequency.exponentialRampToValueAtTime(Math.max(1, opt.glide), t + (opt.glideTime ?? opt.dur ?? 0.3));
        if (opt.detune) o.detune.value = opt.detune;
        const g = ac.createGain();
        const a = opt.attack ?? 0.005, d = opt.dur ?? 0.4, r = opt.release ?? 0.3, v = opt.gain ?? 0.25;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(v, t + a);
        if (opt.sustain != null) g.gain.setTargetAtTime(v * opt.sustain, t + a, (opt.decay ?? 0.1) / 3);
        g.gain.setTargetAtTime(0.0001, t + d, r / 4);
        let head = o;
        if (opt.filter) { const f = ac.createBiquadFilter(); f.type = opt.filter; f.frequency.value = opt.freq ?? 2000; f.Q.value = opt.q ?? 1; if (opt.filterEnv) { f.frequency.setValueAtTime(opt.filterEnv, t); f.frequency.exponentialRampToValueAtTime(opt.freq ?? 400, t + d); } o.connect(f); head = f; }
        head.connect(g);
        let dest = opt.dest || out;
        if (opt.pan != null && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = opt.pan; g.connect(p); p.connect(dest); } else g.connect(dest);
        o.start(t); o.stop(t + d + r * 2 + 0.1);
        return o;
      },
      /** play several frequencies (or midi numbers if opt.midi) as a chord */
      chord(notes, opt = {}) { notes.forEach((n, i) => A.tone(opt.midi ? A.mtof(n) : n, Object.assign({}, opt, { when: (opt.when || 0) + (opt.strum || 0) * i, gain: (opt.gain ?? 0.2) / Math.sqrt(notes.length) }))); },
      /** Karplus-Strong-ish pluck */
      pluck(freq, opt = {}) {
        const t = ac.currentTime + (opt.when || 0);
        const dur = opt.dur ?? 1.5;
        const len = Math.floor(ac.sampleRate * dur);
        const buf = ac.createBuffer(1, len, ac.sampleRate); const d = buf.getChannelData(0);
        const N = Math.max(2, Math.round(ac.sampleRate / freq)); const damp = opt.damp ?? 0.996; const bright = opt.bright ?? 0.5;
        for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
        for (let i = N; i < len; i++) d[i] = damp * (bright * d[i - N] + (1 - bright) * d[i - N + 1 < i ? i - N + 1 : i - N]);
        const s = ac.createBufferSource(); s.buffer = buf; const g = ac.createGain(); g.gain.value = opt.gain ?? 0.3;
        s.connect(g);
        if (opt.pan != null && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = opt.pan; g.connect(p); p.connect(opt.dest || out); } else g.connect(opt.dest || out);
        s.start(t);
      },
      /** short filtered noise burst — clicks, taps, crunches, snaps */
      click(opt = {}) {
        const t = ac.currentTime + (opt.when || 0);
        const s = ac.createBufferSource(); s.buffer = noiseBuffer(ac, opt.noise || 'white');
        const f = ac.createBiquadFilter(); f.type = opt.filter || 'bandpass'; f.frequency.value = opt.freq ?? 3000; f.Q.value = opt.q ?? 1.5;
        const g = ac.createGain(); const dur = opt.dur ?? 0.03; const v = opt.gain ?? 0.5;
        g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g);
        if (opt.pan != null && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = opt.pan; g.connect(p); p.connect(opt.dest || out); } else g.connect(opt.dest || out);
        s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
      },
      /** kick / thump: pitch-dropping sine */
      thump(opt = {}) {
        const t = ac.currentTime + (opt.when || 0);
        const o = ac.createOscillator(); o.type = 'sine';
        const f0 = opt.freq ?? 150, f1 = opt.to ?? 45, dur = opt.dur ?? 0.35;
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
        const g = ac.createGain(); g.gain.setValueAtTime(opt.gain ?? 0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(opt.dest || out); o.start(t); o.stop(t + dur + 0.05);
        if (opt.click !== false) A.click({ when: opt.when, freq: 4000, dur: 0.008, gain: (opt.gain ?? 0.8) * 0.3, dest: opt.dest });
      },
      /** snare-ish */
      snare(opt = {}) {
        A.click({ when: opt.when, filter: 'highpass', freq: opt.freq ?? 1500, q: 0.5, dur: opt.dur ?? 0.18, gain: opt.gain ?? 0.4, pan: opt.pan, dest: opt.dest });
        A.tone(190, { when: opt.when, type: 'triangle', dur: 0.05, release: 0.08, gain: (opt.gain ?? 0.4) * 0.6, dest: opt.dest });
      },
      hat(opt = {}) { A.click({ when: opt.when, filter: 'highpass', freq: opt.freq ?? 7000, q: 0.7, dur: opt.dur ?? 0.04, gain: opt.gain ?? 0.15, pan: opt.pan, dest: opt.dest }); },
      dispose() {
        const now = ac.currentTime;
        out.gain.cancelScheduledValues(now);
        out.gain.setTargetAtTime(0, now, 0.08);
        live.forEach((h) => { try { h.stop(0.3); } catch (e) {} });
        setTimeout(() => { try { out.disconnect(); } catch (e) {} nodes.forEach((n) => { try { n.disconnect(); } catch (e) {} }); }, 700);
      },
    };
    return A;
  }

  /* ------------------------------------------------------------------ */
  /* WebGL fullscreen shader helper                                      */
  /* ------------------------------------------------------------------ */
  const GLSL_HEADER = `precision highp float;
uniform vec2 u_res; uniform float u_time; uniform vec2 u_mouse; uniform float u_down; uniform vec3 u_click; uniform vec2 u_vel;
varying vec2 v_uv;
#define PI 3.14159265359
#define TAU 6.28318530718
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float hash1(float n){ return fract(sin(n)*43758.5453123); }
vec2 hash2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float v=0., a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ v+=a*noise(p); p=m*p; a*=.5; } return v; }
vec3 hsv2rgb(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(0.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d){ return a + b*cos(TAU*(c*t+d)); }
`;
  function makeShader(scope, frag, opt = {}) {
    const canvas = document.createElement('canvas');
    canvas.className = 'scene-canvas';
    if (opt.z != null) canvas.style.zIndex = opt.z;
    scope.stage.appendChild(canvas);
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, alpha: !!opt.alpha, antialias: false, preserveDrawingBuffer: false });
    if (!gl) { console.warn('WebGL unavailable'); return { canvas, ok: false, set() {} }; }
    const vs = 'attribute vec2 p; varying vec2 v_uv; void main(){ v_uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }';
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error('[Sensy shader]', gl.getShaderInfoLog(s), src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); } return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, GLSL_HEADER + frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error('[Sensy shader link]', gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const locs = {}; const L = (n) => (n in locs ? locs[n] : (locs[n] = gl.getUniformLocation(prog, n)));
    const uniforms = Object.assign({}, opt.uniforms || {});
    const scale = opt.scale || 1;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * scale;
      const w = Math.max(1, Math.floor(scope.stage.clientWidth * dpr)), h = Math.max(1, Math.floor(scope.stage.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    }
    function setU(name, v) {
      const l = L(name); if (l == null) return;
      if (typeof v === 'function') v = v();
      if (typeof v === 'number' || typeof v === 'boolean') gl.uniform1f(l, +v);
      else if (v && v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v && v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else if (v && v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
      else if (v && v.length > 4) gl.uniform1fv(l, v);
    }
    const S = {
      ok: true, canvas, gl, uniforms,
      set(name, v) { uniforms[name] = v; },
      draw(t) {
        if (gl.isContextLost()) return;
        resize();
        gl.useProgram(prog);
        const p = scope.pointer;
        setU('u_res', [canvas.width, canvas.height]);
        setU('u_time', t);
        setU('u_mouse', [p.nx, 1 - p.ny]);
        setU('u_down', p.down ? 1 : 0);
        setU('u_click', [p.cx, 1 - p.cy, t - p.ct]);
        setU('u_vel', [p.vx, -p.vy]);
        for (const k in uniforms) setU(k, uniforms[k]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      },
      dispose() { try { const ext = gl.getExtension('WEBGL_lose_context'); ext && ext.loseContext(); } catch (e) {} canvas.remove(); },
    };
    if (opt.auto !== false) scope.frames.push((t) => S.draw(t));
    scope.disposers.push(() => S.dispose());
    return S;
  }

  /* ------------------------------------------------------------------ */
  /* 2D canvas helper                                                     */
  /* ------------------------------------------------------------------ */
  function makeCanvas2d(scope, opt = {}) {
    const canvas = document.createElement('canvas');
    canvas.className = 'scene-canvas';
    if (opt.z != null) canvas.style.zIndex = opt.z;
    scope.stage.appendChild(canvas);
    const g = canvas.getContext('2d', { alpha: opt.alpha !== false });
    const C = { canvas, g, w: 0, h: 0, dpr: 1 };
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, opt.maxDpr || 2) * (opt.scale || 1);
      const w = scope.stage.clientWidth, h = scope.stage.clientHeight;
      if (C.w !== w || C.h !== h || C.dpr !== dpr) {
        C.w = w; C.h = h; C.dpr = dpr;
        canvas.width = Math.max(1, Math.floor(w * dpr)); canvas.height = Math.max(1, Math.floor(h * dpr));
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        C.onResize && C.onResize(w, h);
      }
    }
    resize();
    scope.frames.unshift(() => resize());
    scope.disposers.push(() => canvas.remove());
    C.resize = resize;
    C.clear = (color) => { if (color) { g.fillStyle = color; g.fillRect(0, 0, C.w, C.h); } else g.clearRect(0, 0, C.w, C.h); };
    return C;
  }

  /* ------------------------------------------------------------------ */
  /* scene runner                                                          */
  /* ------------------------------------------------------------------ */
  Sensy.run = function (stage, entry, ui) {
    const mapping = Sensy.mapping[entry.id] || { scene: '__fallback' };
    let factory = Sensy.scenes[mapping.scene];
    if (!factory) { console.warn('[Sensy] missing scene', mapping.scene, 'for', entry.id); factory = Sensy.scenes.__fallback; }
    const cat = (window.SENSY_CATS || []).find((c) => c.name === entry.cat) || { color: '#fff' };

    const scope = {
      stage, frames: [], disposers: [], timers: [], listeners: {}, alive: true,
      pointer: { x: 0, y: 0, nx: 0.5, ny: 0.5, px: 0, py: 0, vx: 0, vy: 0, down: false, cx: 0.5, cy: 0.5, ct: -99, moved: false },
    };
    const P = scope.pointer;
    let t0 = performance.now(), last = t0, raf = 0, tNow = 0;

    const dom = document.createElement('div');
    dom.className = 'scene-dom';
    stage.appendChild(dom);
    scope.disposers.push(() => dom.remove());
    const styleEl = document.createElement('style');
    document.head.appendChild(styleEl);
    scope.disposers.push(() => styleEl.remove());

    const emit = (type, e) => { (scope.listeners[type] || []).forEach((fn) => { try { fn(P, e); } catch (err) { console.error(err); } }); };
    const rect = () => stage.getBoundingClientRect();
    const updateP = (e) => {
      const r = rect(); const x = e.clientX - r.left, y = e.clientY - r.top;
      P.vx = x - P.x; P.vy = y - P.y; P.px = P.x; P.py = P.y; P.x = x; P.y = y; P.nx = x / r.width; P.ny = y / r.height; P.moved = true;
    };
    const onDown = (e) => {
      if (e.target.closest && e.target.closest('.ui-layer')) return;
      updateP(e); P.vx = P.vy = 0; P.down = true; P.cx = P.nx; P.cy = P.ny; P.ct = tNow; emit('down', e);
    };
    const onMove = (e) => { updateP(e); emit('move', e); };
    const onUp = (e) => { if (!P.down) return; updateP(e); P.down = false; emit('up', e); };
    const onKey = (e) => emit('key', e);
    const onWheel = (e) => emit('wheel', e);
    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    stage.addEventListener('wheel', onWheel, { passive: true });
    // initialise pointer at center
    { const r = rect(); P.x = r.width / 2; P.y = r.height / 2; }

    const audio = makeAudio(scope);

    const ctx = {
      entry, params: mapping.p || {}, mapping, color: cat.color, cat,
      stage, el: dom, pointer: P, util: U, U, audio, A: audio,
      get w() { return stage.clientWidth; }, get h() { return stage.clientHeight; },
      get t() { return tNow; },
      onFrame(fn) { scope.frames.push(fn); },
      on(type, fn) { (scope.listeners[type] = scope.listeners[type] || []).push(fn); },
      after(ms, fn) { const id = setTimeout(() => scope.alive && fn(), ms); scope.timers.push(() => clearTimeout(id)); return id; },
      every(ms, fn) { const id = setInterval(() => scope.alive && fn(), ms); scope.timers.push(() => clearInterval(id)); return id; },
      shader(frag, opt) { return makeShader(scope, frag, opt); },
      canvas2d(opt) { return makeCanvas2d(scope, opt); },
      css(text) { styleEl.textContent += '\n' + text; },
      html(str) { dom.innerHTML = str; return dom; },
      hint(text) { ui && ui.hint && ui.hint(text); },
      caption(text, ms) { ui && ui.caption && ui.caption(text, ms); },
      haptic(pattern) { try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) {} },
      shake(intensity = 8, ms = 300) {
        const start = performance.now();
        const step = () => {
          const k = 1 - (performance.now() - start) / ms;
          if (k <= 0 || !scope.alive) { stage.style.transform = ''; return; }
          const a = intensity * k * k;
          stage.style.transform = `translate(${(Math.random() * 2 - 1) * a}px,${(Math.random() * 2 - 1) * a}px)`;
          requestAnimationFrame(step);
        };
        step();
      },
      flash(color = '#fff', ms = 160, opacity = 0.8) {
        const f = document.createElement('div'); f.className = 'scene-flash'; f.style.background = color; f.style.opacity = opacity;
        stage.appendChild(f); requestAnimationFrame(() => { f.style.transition = `opacity ${ms}ms ease-out`; f.style.opacity = 0; });
        setTimeout(() => f.remove(), ms + 50);
      },
      onDispose(fn) { scope.disposers.push(fn); },
    };

    let inst = null;
    try { inst = factory(ctx) || null; } catch (err) { console.error('[Sensy] scene crashed', mapping.scene, err); }
    if (mapping.hint) ctx.hint(mapping.hint);

    const loop = (now) => {
      if (!scope.alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; tNow = (now - t0) / 1000;
      for (let i = 0; i < scope.frames.length; i++) { try { scope.frames[i](tNow, dt); } catch (err) { console.error(err); scope.frames.splice(i, 1); i--; } }
      P.vx *= 0.85; P.vy *= 0.85;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return {
      ctx,
      dispose() {
        scope.alive = false;
        cancelAnimationFrame(raf);
        try { inst && inst.dispose && inst.dispose(); } catch (e) { console.error(e); }
        scope.timers.forEach((f) => f());
        scope.disposers.forEach((f) => { try { f(); } catch (e) {} });
        audio.dispose();
        stage.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('keydown', onKey);
        stage.removeEventListener('wheel', onWheel);
        stage.style.transform = '';
      },
    };
  };

  /* ------------------------------------------------------------------ */
  /* fallback scene: soft aura in category colour                          */
  /* ------------------------------------------------------------------ */
  Sensy.scene('__fallback', (ctx) => {
    const hex = ctx.color.replace('#', '');
    const c = [0, 2, 4].map((i) => parseInt(hex.substr(i, 2), 16) / 255);
    ctx.shader(`uniform vec3 u_col;
void main(){ vec2 uv=(gl_FragCoord.xy-.5*u_res)/u_res.y; vec2 m=(u_mouse-.5)*vec2(u_res.x/u_res.y,1.);
 float n=fbm(uv*2.+u_time*.1); float d=length(uv-m*.3);
 vec3 col=u_col*(.6/(1.+d*4.))*(.6+.6*n); col+=.03; gl_FragColor=vec4(col,1.); }`, { uniforms: { u_col: c } });
    const A = ctx.audio; if (A.ok) { A.osc('sine', 110, { gain: 0.05 }); A.osc('sine', 165, { gain: 0.03 }); }
  });
})();
