/* =========================================================================
 * Sensy — Audio: Music, Harmony, Effects & Soundscapes (S174–S227, 54 entries)
 * Prefix: am_ (every scene name & injected CSS selector starts with am_)
 * ========================================================================= */
(function () {
  'use strict';

  const { scene, map } = Sensy;
  const U = Sensy.util;
  const TAU = U.TAU;

  const clampF = (f) => U.clamp(Number.isFinite(f) ? f : 440, 20, 18000);
  const safeV = (v) => Math.max(0.0001, Number.isFinite(v) ? v : 0.0001);

  /* ------------------------------------------------------------------ */
  /* Shared visual helpers                                               */
  /* ------------------------------------------------------------------ */
  const V = {
    center(ctx) {
      const w = ctx.w || 1280, h = ctx.h || 800;
      return {
        w, h,
        cx: w >= 900 ? w * 0.56 : w * 0.5,
        cy: w >= 900 ? h * 0.46 : h * 0.4,
        r: Math.min(w, h) * (w >= 900 ? 0.3 : 0.28),
      };
    },
    bg(g, w, h, cInner, cOuter, cx, cy) {
      const x = cx != null ? cx : w * 0.54;
      const y = cy != null ? cy : h * 0.44;
      const gr = g.createRadialGradient(x, y, 10, x, y, Math.max(w, h) * 0.78);
      gr.addColorStop(0, cInner);
      gr.addColorStop(1, cOuter);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    glow(g, x, y, rad, h, s, l, a) {
      if (rad <= 0.5 || a <= 0.002) return;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, U.hsl(h, s, Math.min(96, l + 16), a));
      gr.addColorStop(0.35, U.hsl(h, s, l, a * 0.55));
      gr.addColorStop(1, U.hsl(h, s, l, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, rad, 0, TAU);
      g.fill();
      g.restore();
    },
    ring(g, x, y, r, color, lw = 1.5, alpha = 1) {
      if (r <= 0.5 || alpha <= 0.002) return;
      g.save();
      g.globalAlpha = alpha;
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.stroke();
      g.restore();
    },
    text(g, str, x, y, opt = {}) {
      g.save();
      g.font = opt.font || '500 12px "PingFang SC","Noto Sans SC",system-ui,sans-serif';
      g.fillStyle = opt.color || 'rgba(243,239,232,0.72)';
      g.textAlign = opt.align || 'center';
      g.textBaseline = opt.base || 'middle';
      g.fillText(str, x, y);
      g.restore();
    },
    noteName(midi) {
      const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
      const m = Math.round(midi);
      return names[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
    },
  };

  /* ------------------------------------------------------------------ */
  /* Shared audio synthesis & UI helpers                                 */
  /* ------------------------------------------------------------------ */
  const bufCache = new WeakMap();
  function getCache(ac) {
    let c = bufCache.get(ac);
    if (!c) { c = {}; bufCache.set(ac, c); }
    return c;
  }

  const AM = {
    cssInjected(ctx) {
      ctx.css(`
.am_bar{position:absolute;top:64px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:999px;background:rgba(10,12,20,.62);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);z-index:5;max-width:calc(100vw - 24px);flex-wrap:wrap;justify-content:center}
.am_btn{border:1px solid transparent;background:transparent;color:rgba(243,239,232,.74);padding:5px 12px;border-radius:999px;font-size:12px;letter-spacing:.03em;transition:all .18s;white-space:nowrap}
.am_btn:hover{color:#fff;background:rgba(255,255,255,.09)}
.am_btn.am_on{color:#0b0d14;background:rgba(246,225,174,.96);font-weight:600;box-shadow:0 0 18px rgba(246,225,174,.32)}
.am_sep{width:1px;height:14px;background:rgba(255,255,255,.14);margin:0 2px}
.am_tag{font-size:11.5px;color:rgba(243,239,232,.82);padding:0 6px;font-variant-numeric:tabular-nums;white-space:nowrap}
.am_range{width:106px;accent-color:#f6e1ae;cursor:pointer;margin:0 4px}
      `);
    },

    /** Builds a clean floating pill / slider bar at top-center */
    ui(ctx, cfg) {
      AM.cssInjected(ctx);
      const bar = document.createElement('div');
      bar.className = 'am_bar';
      bar.addEventListener('pointerdown', (e) => e.stopPropagation());
      bar.addEventListener('click', (e) => e.stopPropagation());

      const btns = [];
      let sliderEl = null, tagEl = null;

      if (cfg.pills) {
        cfg.pills.forEach((item, idx) => {
          const b = document.createElement('button');
          b.className = 'am_btn' + (idx === (cfg.active || 0) ? ' am_on' : '');
          b.textContent = item.label;
          b.addEventListener('click', () => {
            if (cfg.momentary && item.momentary) {
              cfg.onPick && cfg.onPick(item.id, idx);
              return;
            }
            btns.forEach((x, j) => {
              if (!cfg.pills[j].momentary) x.classList.toggle('am_on', j === idx);
            });
            cfg.onPick && cfg.onPick(item.id, idx);
          });
          bar.appendChild(b);
          btns.push(b);
        });
      }

      if (cfg.slider) {
        if (cfg.pills) {
          const sep = document.createElement('div');
          sep.className = 'am_sep';
          bar.appendChild(sep);
        }
        const lbl = document.createElement('span');
        lbl.className = 'am_tag';
        lbl.textContent = cfg.slider.label || 'Wet';
        bar.appendChild(lbl);

        sliderEl = document.createElement('input');
        sliderEl.type = 'range';
        sliderEl.className = 'am_range';
        sliderEl.min = cfg.slider.min ?? 0;
        sliderEl.max = cfg.slider.max ?? 100;
        sliderEl.value = cfg.slider.value ?? 50;
        sliderEl.addEventListener('input', () => {
          const v = Number(sliderEl.value) / (cfg.slider.max ?? 100);
          cfg.slider.onChange && cfg.slider.onChange(v, Number(sliderEl.value));
        });
        bar.appendChild(sliderEl);

        tagEl = document.createElement('span');
        tagEl.className = 'am_tag';
        tagEl.textContent = cfg.slider.format ? cfg.slider.format(Number(sliderEl.value)) : (sliderEl.value + '%');
        bar.appendChild(tagEl);
      } else if (cfg.tag != null) {
        if (cfg.pills) {
          const sep = document.createElement('div');
          sep.className = 'am_sep';
          bar.appendChild(sep);
        }
        tagEl = document.createElement('span');
        tagEl.className = 'am_tag';
        tagEl.textContent = cfg.tag;
        bar.appendChild(tagEl);
      }

      ctx.el.appendChild(bar);
      return {
        bar,
        setActive(idOrIdx) {
          btns.forEach((b, j) => {
            const match = typeof idOrIdx === 'number' ? j === idOrIdx : cfg.pills[j].id === idOrIdx;
            if (!cfg.pills[j].momentary) b.classList.toggle('am_on', match);
          });
        },
        setSlider(norm) {
          if (!sliderEl) return;
          const max = Number(sliderEl.max) || 100;
          const val = Math.round(U.clamp(norm, 0, 1) * max);
          sliderEl.value = String(val);
          if (tagEl) tagEl.textContent = cfg.slider.format ? cfg.slider.format(val) : (val + '%');
        },
        setTag(txt) { if (tagEl) tagEl.textContent = txt; },
      };
    },

    /** Track raw AudioNodes / sources for clean dispose */
    track(ctx, node, isSource) {
      ctx.onDispose(() => {
        if (isSource) { try { node.stop(); } catch (e) {} }
        try { node.disconnect(); } catch (e) {}
      });
      return node;
    },

    /** Safe stereo panner */
    panNode(A, val = 0, dest) {
      if (!A.ok) return null;
      return A.pan(U.clamp(val, -1, 1), dest || A.out);
    },

    /** Warm Rhodes / electric-piano note */
    ep(A, midi, opt = {}) {
      if (!A.ok) return;
      const ac = A.ctx;
      const freq = clampF(opt.hz ? midi : A.mtof(midi));
      const t = ac.currentTime + (opt.when || 0);
      const dur = opt.dur ?? 1.2;
      const vel = U.clamp(opt.gain ?? 0.14, 0.001, 0.45);
      const dest = opt.dest || A.out;

      const outG = ac.createGain();
      outG.gain.setValueAtTime(0.0001, t);
      outG.gain.linearRampToValueAtTime(vel, t + (opt.attack ?? 0.009));
      outG.gain.exponentialRampToValueAtTime(safeV(vel * 0.35), t + Math.min(dur * 0.45, 0.4));
      outG.gain.exponentialRampToValueAtTime(0.0001, t + dur + (opt.release ?? 0.5));

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(clampF(opt.bright ?? freq * 5.5), t);
      lp.frequency.exponentialRampToValueAtTime(clampF(freq * 1.9), t + dur * 0.8 + 0.1);

      const o1 = ac.createOscillator();
      o1.type = 'sine';
      o1.frequency.setValueAtTime(freq, t);

      const o2 = ac.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(clampF(freq * 2), t);
      const g2 = ac.createGain();
      g2.gain.setValueAtTime(0.22, t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.45, dur * 0.6));

      // subtle Rhodes tine chime
      const o3 = ac.createOscillator();
      o3.type = 'sine';
      o3.frequency.setValueAtTime(clampF(freq * 4), t);
      const g3 = ac.createGain();
      g3.gain.setValueAtTime(opt.tine ?? 0.08, t);
      g3.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

      o1.connect(lp);
      o2.connect(g2); g2.connect(lp);
      o3.connect(g3); g3.connect(lp);
      lp.connect(outG);

      if (opt.pan != null && ac.createStereoPanner) {
        const p = ac.createStereoPanner();
        p.pan.setValueAtTime(U.clamp(opt.pan, -1, 1), t);
        outG.connect(p);
        p.connect(dest);
        if (opt.send) p.connect(opt.send);
      } else {
        outG.connect(dest);
        if (opt.send) outG.connect(opt.send);
      }

      const endT = t + dur + (opt.release ?? 0.5) + 0.08;
      o1.start(t); o2.start(t); o3.start(t);
      o1.stop(endT); o2.stop(endT); o3.stop(endT);
    },

    /** Warm harp / celesta pluck (lightweight, great for arpeggios & sweeps) */
    harp(A, midi, opt = {}) {
      if (!A.ok) return;
      const ac = A.ctx;
      const freq = clampF(opt.hz ? midi : A.mtof(midi));
      const t = ac.currentTime + (opt.when || 0);
      const dur = opt.dur ?? 1.4;
      const vel = U.clamp(opt.gain ?? 0.13, 0.001, 0.4);
      const dest = opt.dest || A.out;

      const o1 = ac.createOscillator();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t);
      const o2 = ac.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(clampF(freq * 3), t);

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(clampF(freq * (opt.bright ?? 7)), t);
      lp.frequency.exponentialRampToValueAtTime(clampF(freq * 1.4), t + dur * 0.7);

      const g2 = ac.createGain();
      g2.gain.setValueAtTime(0.18, t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      o1.connect(lp);
      o2.connect(g2); g2.connect(lp);
      lp.connect(g);
      if (opt.pan != null && ac.createStereoPanner) {
        const p = ac.createStereoPanner();
        p.pan.setValueAtTime(U.clamp(opt.pan, -1, 1), t);
        g.connect(p);
        p.connect(dest);
        if (opt.send) p.connect(opt.send);
      } else {
        g.connect(dest);
        if (opt.send) g.connect(opt.send);
      }
      o1.start(t); o2.start(t);
      o1.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
    },

    /** Warm sub / bass note */
    bass(A, midi, opt = {}) {
      if (!A.ok) return;
      const freq = clampF(opt.hz ? midi : A.mtof(midi));
      A.tone(freq, {
        type: 'triangle',
        when: opt.when || 0,
        attack: opt.attack ?? 0.012,
        dur: opt.dur ?? 0.65,
        release: opt.release ?? 0.25,
        gain: opt.gain ?? 0.18,
        filter: 'lowpass',
        freq: clampF(opt.cutoff ?? 360),
        filterEnv: clampF((opt.cutoff ?? 360) * 2.2),
        dest: opt.dest || A.out,
      });
    },

    /** Morphable warm polyphonic string/synth pad */
    pad(ctx, A, midis, opt = {}) {
      if (!A.ok) {
        return { setNotes() {}, setFreqs() {}, setGain() {}, setFilter() {}, setDetune() {}, stop() {}, voices: [] };
      }
      const ac = A.ctx;
      const filt = A.filter('lowpass', clampF(opt.cutoff ?? 1400), opt.q ?? 0.7, null);
      const bus = A.gain(0.0001, opt.dest || A.out);
      filt.connect(bus);
      if (opt.send) bus.connect(opt.send);

      const voices = midis.map((m, idx) => {
        const f = clampF(A.mtof(m));
        const spread = opt.detune ?? 7;
        const oA = A.osc(opt.typeA || 'sawtooth', f, { gain: 0.42 / Math.sqrt(midis.length), detune: -spread, attack: 0.08, dest: filt });
        const oB = A.osc(opt.typeB || 'triangle', f, { gain: 0.58 / Math.sqrt(midis.length), detune: spread, attack: 0.08, dest: filt });
        return { oA, oB, idx };
      });

      const targetGain = opt.gain ?? 0.11;
      bus.gain.setTargetAtTime(targetGain, ac.currentTime, (opt.attack ?? 0.45) / 3);

      return {
        bus, filt, voices,
        setNotes(nextMidis, glideSec = 0.08) {
          const now = ac.currentTime;
          const tc = Math.max(0.012, glideSec / 3);
          voices.forEach((v, i) => {
            const m = nextMidis[i % nextMidis.length];
            const f = clampF(A.mtof(m));
            v.oA.osc.frequency.setTargetAtTime(f, now, tc);
            v.oB.osc.frequency.setTargetAtTime(f, now, tc);
          });
        },
        setFreqs(freqs, glideSec = 0.05) {
          const now = ac.currentTime;
          const tc = Math.max(0.01, glideSec / 3);
          voices.forEach((v, i) => {
            const f = clampF(freqs[i % freqs.length]);
            v.oA.osc.frequency.setTargetAtTime(f, now, tc);
            v.oB.osc.frequency.setTargetAtTime(f, now, tc);
          });
        },
        setGain(g, tc = 0.12) {
          bus.gain.setTargetAtTime(Math.max(0.0001, g), ac.currentTime, tc);
        },
        setFilter(hz, tc = 0.12) {
          filt.frequency.setTargetAtTime(clampF(hz), ac.currentTime, tc);
        },
        setDetune(cents) {
          const now = ac.currentTime;
          voices.forEach((v) => {
            v.oA.osc.detune.setTargetAtTime(-cents, now, 0.06);
            v.oB.osc.detune.setTargetAtTime(cents, now, 0.06);
          });
        },
        stop(fade = 0.25) {
          voices.forEach((v) => { v.oA.stop(fade); v.oB.stop(fade); });
        },
      };
    },

    /** Soft-clipping waveshaper curve for saturation / tape */
    clipCurve(drive = 3, asym = 0) {
      const n = 2048;
      const curve = new Float32Array(n);
      const k = Math.max(0.5, drive);
      const norm = Math.tanh(k);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / (n - 1) - 1;
        const shifted = x + asym * x * x;
        curve[i] = Math.tanh(shifted * k) / norm;
      }
      return curve;
    },

    /** Custom architectural Impulse Responses for Convolution Reverb (S199) */
    roomIR(ac, kind) {
      const cache = getCache(ac);
      const key = 'ir_' + kind;
      if (cache[key]) return cache[key];
      const sr = ac.sampleRate;
      const spec = {
        wood: { sec: 0.72, decay: 3.4, damp: 0.35, taps: [[0.009, 0.55], [0.017, 0.4], [0.029, 0.32], [0.043, 0.24]] },
        hall: { sec: 2.4, decay: 2.3, damp: 0.22, taps: [[0.021, 0.48], [0.038, 0.36], [0.064, 0.28], [0.095, 0.22]] },
        cathedral: { sec: 4.5, decay: 1.7, damp: 0.14, taps: [[0.041, 0.52], [0.088, 0.42], [0.142, 0.34], [0.21, 0.26]] },
        tunnel: { sec: 2.8, decay: 2.0, damp: 0.08, taps: [[0.012, 0.72], [0.024, 0.62], [0.036, 0.52], [0.048, 0.44], [0.06, 0.36]] },
      }[kind] || { sec: 2.0, decay: 2.4, damp: 0.2, taps: [] };

      const len = Math.floor(sr * spec.sec);
      const buf = ac.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, spec.decay);
          const raw = (Math.random() * 2 - 1) * env;
          lp += (raw - lp) * (1 - spec.damp * (0.4 + 0.6 * t));
          d[i] = lp * 0.45;
        }
        spec.taps.forEach(([sec, amp], idx) => {
          const pos = Math.floor((sec + (ch ? 0.0023 * (idx + 1) : 0)) * sr);
          if (pos < len) d[pos] += amp * (idx % 2 ? -1 : 1);
        });
      }
      cache[key] = buf;
      return buf;
    },

    /** Lush harmonic PCM source buffer for Granular Synthesis (S208) */
    grainBuf(ac) {
      const cache = getCache(ac);
      if (cache.grain) return cache.grain;
      const sr = ac.sampleRate;
      const dur = 2.6;
      const len = Math.floor(sr * dur);
      const buf = ac.createBuffer(2, len, sr);
      const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 659.25, 783.99];
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          const env = Math.sin(Math.PI * (t / dur));
          let s = 0;
          for (let k = 0; k < notes.length; k++) {
            const f = notes[k] * (1 + (ch ? 0.002 : -0.002) * (k % 3));
            const swell = 0.5 + 0.5 * Math.sin(TAU * (0.4 + k * 0.17) * t + k * 1.1);
            s += Math.sin(TAU * f * t + 0.4 * Math.sin(TAU * f * 2 * t)) * swell / notes.length;
          }
          d[i] = s * env * 0.85;
        }
      }
      cache.grain = buf;
      return buf;
    },

    /** Delicate woodland FM bird chirp */
    bird(A, opt = {}) {
      if (!A.ok) return;
      const ac = A.ctx;
      const t = ac.currentTime + (opt.when || 0);
      const base = clampF(opt.base ?? U.rand(2400, 4100));
      const pan = opt.pan ?? U.rand(-0.85, 0.85);
      const dest = opt.dest || A.out;
      const syllables = opt.syllables ?? U.randi(2, 4);

      for (let i = 0; i < syllables; i++) {
        const st = t + i * U.rand(0.085, 0.13);
        const dur = U.rand(0.055, 0.09);
        const o = ac.createOscillator();
        const mod = ac.createOscillator();
        const modG = ac.createGain();
        const g = ac.createGain();
        o.type = 'sine';
        mod.type = 'sine';
        const f0 = clampF(base * U.rand(0.92, 1.14));
        const f1 = clampF(f0 * U.rand(1.18, 1.48));
        o.frequency.setValueAtTime(f0, st);
        o.frequency.exponentialRampToValueAtTime(f1, st + dur * 0.55);
        o.frequency.exponentialRampToValueAtTime(clampF(f0 * 0.96), st + dur);
        mod.frequency.setValueAtTime(clampF(U.rand(28, 65)), st);
        modG.gain.setValueAtTime(U.rand(90, 260), st);

        const vol = opt.gain ?? 0.045;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(vol, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, st + dur);

        mod.connect(modG); modG.connect(o.frequency);
        o.connect(g);
        if (ac.createStereoPanner) {
          const p = ac.createStereoPanner();
          p.pan.setValueAtTime(U.clamp(pan, -1, 1), st);
          g.connect(p); p.connect(dest);
        } else g.connect(dest);
        o.start(st); mod.start(st);
        o.stop(st + dur + 0.04); mod.stop(st + dur + 0.04);
      }
    },
  };

  /* ================================================================== */
  /* SCENE 1: am_harmony                                                 */
  /* S174 协和感 | S175 不协和后的解决 | S178 延留音 | S179 扩展和弦 | S181 借用和弦 */
  /* ================================================================== */
  scene('am_harmony', (ctx) => {
    const mode = ctx.params.mode || 'consonance';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;
    const rev = A.ok ? A.reverb(3.0, 2.4, 0.36) : null;

    const st = {
      t: 0,
      phase: 0,
      tension: mode === 'resolve' ? 1 : mode === 'suspension' ? 1 : 0,
      targetTension: mode === 'resolve' ? 1 : mode === 'suspension' ? 1 : 0,
      extLevel: 0, // 0..4 for extended chords
      borrowed: false,
      step: 0,
      pulse: 0,
      detuneBlend: 0, // 0 = pure consonance, 1 = detuned dissonance
      autoTimer: 0,
      userTouched: false,
      orbs: [],
      ripples: [],
    };

    const spawnRipple = (hue, strength = 1) => {
      st.ripples.push({ r: 16, maxR: Math.min(ctx.w, ctx.h) * 0.45, alpha: 0.65 * strength, hue });
    };

    // Per-mode chord systems & pads
    let pad = null;
    let ui = null;

    if (mode === 'consonance') {
      const pureFreqs = [261.63, 327.03, 392.44, 523.25]; // Just intonation C-E-G-C (4:5:6:8)
      const roughFreqs = [261.63, 279.0, 372.0, 502.0];   // Beating rough cluster
      pad = AM.pad(ctx, A, [60, 64, 67, 72], { gain: 0.11, cutoff: 1700, detune: 2, send: rev });
      const applyBlend = (b) => {
        st.detuneBlend = U.clamp(b, 0, 1);
        const freqs = pureFreqs.map((pf, i) => U.lerp(pf, roughFreqs[i], st.detuneBlend));
        pad.setFreqs(freqs, 0.08);
        pad.setDetune(2 + st.detuneBlend * 18);
        if (ui) ui.setTag(st.detuneBlend < 0.12 ? '纯律协和 4:5:6' : st.detuneBlend > 0.6 ? '失谐拍频' : '调谐过渡');
      };
      ui = AM.ui(ctx, {
        pills: [
          { id: 'pure', label: '纯律协和' },
          { id: 'rough', label: '失谐对比' },
        ],
        tag: '纯律协和 4:5:6',
        onPick(id) {
          st.userTouched = true;
          applyBlend(id === 'pure' ? 0 : 0.85);
          if (id === 'pure') {
            [60, 64, 67, 72].forEach((m, i) => AM.ep(A, m, { when: i * 0.05, gain: 0.11, dur: 1.8, send: rev }));
            spawnRipple(46, 1.1);
          }
        },
      });
      // Warm gentle introductory bloom
      [60, 64, 67, 72].forEach((m, i) => AM.ep(A, m, { when: 0.08 + i * 0.07, gain: 0.1, dur: 2.0, send: rev }));
      spawnRipple(46, 1.0);
      ctx.on('move', (p) => {
        if (!p.down && !st.userTouched) return;
        if (p.down) {
          st.userTouched = true;
          const b = U.clamp(Math.abs(p.nx - 0.5) * 2.2, 0, 1);
          applyBlend(b);
          ui.setActive(b < 0.25 ? 'pure' : 'rough');
        }
      });
      ctx.on('down', (p) => {
        st.userTouched = true;
        const b = U.clamp(Math.abs(p.nx - 0.5) * 2.2, 0, 1);
        applyBlend(b);
        ui.setActive(b < 0.25 ? 'pure' : 'rough');
      });
    } else if (mode === 'resolve') {
      // S175 Dissonance & Resolution: G7b9#11 -> Cmaj9
      const tenseChord = [55, 61, 65, 68, 71]; // G - Db - F - Ab - B (tritone + b9!)
      const homeChord = [48, 60, 64, 67, 71];  // C - C - E - G - B (Cmaj7)
      pad = AM.pad(ctx, A, tenseChord, { gain: 0.12, cutoff: 2100, detune: 11, send: rev });

      const setTense = () => {
        st.targetTension = 1;
        pad.setNotes(tenseChord, 0.14);
        pad.setFilter(2400, 0.15);
        pad.setDetune(14);
        tenseChord.forEach((m, i) => AM.ep(A, m, { when: i * 0.03, gain: 0.09, dur: 1.4, bright: 3200, send: rev }));
        spawnRipple(12, 0.9);
        if (ui) ui.setActive('tense');
      };
      const setHome = () => {
        st.targetTension = 0;
        pad.setNotes(homeChord, 0.22);
        pad.setFilter(1450, 0.25);
        pad.setDetune(3);
        homeChord.forEach((m, i) => AM.ep(A, m, { when: i * 0.04, gain: 0.12, dur: 2.5, bright: 2200, send: rev }));
        AM.bass(A, 36, { dur: 2.2, gain: 0.2 });
        spawnRipple(168, 1.3);
        ctx.caption('解决 · 终于落定', 1400);
        if (ui) ui.setActive('home');
      };

      ui = AM.ui(ctx, {
        pills: [
          { id: 'tense', label: '悬置不协和 G7♭9' },
          { id: 'home', label: '落定解决 Cmaj7' },
        ],
        onPick(id) {
          st.userTouched = true;
          if (id === 'tense') setTense(); else setHome();
        },
      });
      setTense();
      ctx.every(5200, () => {
        if (ctx.pointer.down || st.userTouched) return;
        setTense();
        ctx.after(2300, () => { if (!ctx.pointer.down && !st.userTouched) setHome(); });
      });
      ctx.after(2300, () => { if (!ctx.pointer.down && !st.userTouched) setHome(); });
      ctx.on('down', () => { st.userTouched = true; setTense(); });
      ctx.on('up', () => { setHome(); });
    } else if (mode === 'suspension') {
      // S178 Suspension: 4-3 suspension progression (Csus4->C, Gsus4->G, Fsus4->F)
      const pairs = [
        { name: 'Csus4 → C', sus: [48, 55, 60, 65], res: [48, 55, 60, 64], susIdx: 3 },
        { name: 'Fsus4 → F', sus: [53, 60, 65, 70], res: [53, 60, 65, 69], susIdx: 3 },
        { name: 'Gsus4 → G', sus: [55, 62, 67, 72], res: [55, 62, 67, 71], susIdx: 3 },
      ];
      let pIdx = 0;
      pad = AM.pad(ctx, A, pairs[0].sus, { gain: 0.11, cutoff: 1650, detune: 5, send: rev });

      const triggerSus = (idx) => {
        pIdx = idx % pairs.length;
        const pr = pairs[pIdx];
        st.targetTension = 1;
        pad.setNotes(pr.sus, 0.1);
        pr.sus.forEach((m, i) => AM.ep(A, m, { when: i * 0.035, gain: i === pr.susIdx ? 0.15 : 0.1, dur: 1.8, send: rev }));
        spawnRipple(38, 0.9);
        if (ui) ui.setTag(pr.name.split('→')[0].trim() + ' (延留中…)');
      };
      const triggerRes = () => {
        const pr = pairs[pIdx];
        st.targetTension = 0;
        pad.setNotes(pr.res, 0.18);
        AM.ep(A, pr.res[pr.susIdx], { gain: 0.16, dur: 2.2, send: rev });
        AM.ep(A, pr.res[0], { gain: 0.11, dur: 2.0, send: rev });
        spawnRipple(156, 1.2);
        if (ui) ui.setTag(pr.name + ' ✓');
      };
      ui = AM.ui(ctx, {
        pills: [{ id: 'next', label: '下一组延留', momentary: true }],
        tag: 'Csus4 (延留中…)',
        momentary: true,
        onPick() {
          st.userTouched = true;
          triggerSus(pIdx + 1);
          ctx.after(1500, () => { if (!ctx.pointer.down) triggerRes(); });
        },
      });
      triggerSus(0);
      ctx.after(1900, () => { if (!ctx.pointer.down) triggerRes(); });
      ctx.every(4600, () => {
        if (ctx.pointer.down || st.userTouched) return;
        triggerSus(pIdx + 1);
        ctx.after(1900, () => { if (!ctx.pointer.down && !st.userTouched) triggerRes(); });
      });
      ctx.on('down', () => { st.userTouched = true; triggerSus(pIdx + 1); });
      ctx.on('up', () => { triggerRes(); });
    } else if (mode === 'extended') {
      // S179 Extended Chords: Triad -> Maj7 -> Maj9 -> Maj9#11 -> Maj13#11
      const layers = [
        { id: 'tri', label: '三和弦', notes: [48, 55, 60, 64, 67], hue: 44, tag: 'C (1-3-5)' },
        { id: '7', label: '+7音', notes: [48, 55, 60, 64, 71], hue: 190, tag: 'Cmaj7' },
        { id: '9', label: '+9音', notes: [48, 55, 62, 64, 71], hue: 255, tag: 'Cmaj9' },
        { id: '11', label: '+#11', notes: [48, 62, 64, 71, 78], hue: 292, tag: 'Cmaj9♯11' },
        { id: '13', label: '+13音', notes: [48, 62, 69, 71, 78], hue: 332, tag: 'Cmaj13♯11' },
      ];
      pad = AM.pad(ctx, A, layers[0].notes, { gain: 0.11, cutoff: 1850, detune: 6, send: rev });
      const setLayer = (idx) => {
        st.extLevel = U.clamp(idx, 0, layers.length - 1);
        const L = layers[st.extLevel];
        pad.setNotes(L.notes, 0.25);
        pad.setFilter(1500 + st.extLevel * 320, 0.2);
        L.notes.forEach((m, i) => AM.ep(A, m, { when: i * 0.055, gain: 0.11, dur: 2.2, pan: (i - 2) * 0.28, send: rev }));
        spawnRipple(L.hue, 1.15);
        if (ui) { ui.setActive(L.id); ui.setTag(L.tag); }
      };
      ui = AM.ui(ctx, {
        pills: layers.map((L) => ({ id: L.id, label: L.label })),
        tag: layers[0].tag,
        onPick(id, idx) { st.userTouched = true; setLayer(idx); },
      });
      setLayer(0);
      ctx.every(2600, () => {
        if (st.userTouched) return;
        setLayer((st.extLevel + 1) % layers.length);
      });
      let lastLvl = 0;
      ctx.on('move', (p) => {
        if (!p.down) return;
        const lvl = Math.min(4, Math.max(0, Math.floor((1 - p.ny) * 5)));
        if (lvl !== lastLvl) { lastLvl = lvl; st.userTouched = true; setLayer(lvl); }
      });
    } else if (mode === 'borrowed') {
      // S181 Borrowed chords (Modal Interchange): C -> Am -> F (diatonic) vs Fm / Abmaj7 (borrowed parallel minor)
      const diatonic = [
        { name: 'I · C', notes: [48, 60, 64, 67], hue: 42, borrow: false },
        { name: 'vi · Am7', notes: [45, 57, 60, 64], hue: 36, borrow: false },
        { name: 'IV · Fmaj7', notes: [53, 60, 64, 69], hue: 48, borrow: false },
        { name: 'V · G6', notes: [55, 62, 64, 67], hue: 44, borrow: false },
      ];
      const modal = [
        { name: 'I · C', notes: [48, 60, 64, 67], hue: 42, borrow: false },
        { name: 'vi · Am7', notes: [45, 57, 60, 64], hue: 36, borrow: false },
        { name: 'iv · Fm6 (借用小下属)', notes: [53, 60, 62, 68], hue: 266, borrow: true },
        { name: '♭VI · A♭maj7 (平行小调)', notes: [44, 56, 60, 67], hue: 286, borrow: true },
      ];
      st.borrowed = true;
      pad = AM.pad(ctx, A, modal[0].notes, { gain: 0.11, cutoff: 1700, detune: 5, send: rev });

      const playStep = () => {
        const seq = st.borrowed ? modal : diatonic;
        const cur = seq[st.step % seq.length];
        st.targetTension = cur.borrow ? 1 : 0;
        pad.setNotes(cur.notes, 0.22);
        pad.setFilter(cur.borrow ? 2200 : 1550, 0.2);
        cur.notes.forEach((m, i) => AM.ep(A, m, { when: i * 0.05, gain: 0.11, dur: 1.9, pan: (i - 1.5) * 0.25, send: rev }));
        AM.bass(A, cur.notes[0] - 12, { dur: 1.6, gain: 0.16 });
        spawnRipple(cur.hue, cur.borrow ? 1.35 : 0.9);
        if (ui) ui.setTag(cur.name);
        if (cur.borrow) ctx.caption('借用和弦 · 光线骤变', 1400);
        st.step++;
      };
      ui = AM.ui(ctx, {
        pills: [
          { id: 'bor', label: '借用和弦 (iv / ♭VI)' },
          { id: 'dia', label: '纯原调对比' },
        ],
        tag: modal[0].name,
        onPick(id) {
          st.borrowed = id === 'bor';
          st.step = 2; // jump directly to the contrasting chord!
          playStep();
        },
      });
      playStep();
      ctx.every(2100, playStep);
      ctx.on('down', () => {
        st.borrowed = !st.borrowed;
        ui.setActive(st.borrowed ? 'bor' : 'dia');
        st.step = 2;
        playStep();
      });
    }

    ctx.onFrame((t, dt) => {
      st.t = t;
      st.tension = U.lerp(st.tension, st.targetTension, Math.min(1, dt * 4.5));
      const { w, h, cx, cy, r } = V.center(ctx);

      const baseHue =
        mode === 'consonance' ? U.lerp(45, 12, st.detuneBlend) :
        mode === 'resolve' ? U.lerp(168, 18, st.tension) :
        mode === 'suspension' ? U.lerp(156, 38, st.tension) :
        mode === 'extended' ? [44, 190, 255, 292, 332][st.extLevel] :
        U.lerp(42, 276, st.tension);

      V.bg(g, w, h, U.hsl(baseHue, 36, 11, 1), '#05060c', cx, cy);

      // Draw Lissajous / harmonic wave interference ring
      const pts = 180;
      const ratioA = mode === 'consonance' ? 3 : mode === 'extended' ? 2 + st.extLevel : 3;
      const ratioB = mode === 'consonance' ? (2 + st.detuneBlend * 0.73) : (2 + st.tension * 0.67);
      const rough = mode === 'consonance' ? st.detuneBlend : mode === 'resolve' ? st.tension : 0;

      g.save();
      g.translate(cx, cy);
      for (let layer = 0; layer < (mode === 'extended' ? st.extLevel + 2 : 3); layer++) {
        const lHue = (baseHue + layer * 24) % 360;
        const rad = r * (0.45 + layer * 0.16);
        g.beginPath();
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * TAU;
          const jitter = rough * Math.sin(a * 17 + t * 9 + layer) * 14;
          const wave = Math.sin(a * ratioA + t * (0.7 + layer * 0.25)) * Math.cos(a * ratioB - t * 0.5) * (18 + layer * 5);
          const rr = rad + wave + jitter;
          const x = Math.cos(a) * rr;
          const y = Math.sin(a) * rr;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath();
        g.strokeStyle = U.hsl(lHue, 75, 68, 0.26 + (layer === 0 ? 0.25 : 0));
        g.lineWidth = layer === 0 ? 2 : 1.1;
        g.stroke();
      }
      g.restore();

      // Chord constellation orbs
      const orbCount = mode === 'extended' ? 3 + st.extLevel : 4;
      const coords = [];
      for (let i = 0; i < orbCount; i++) {
        let ang = (i / orbCount) * TAU - Math.PI / 2 + t * 0.18;
        let rad = r * (0.58 + (i % 2) * 0.16);
        let orbHue = (baseHue + i * 18) % 360;
        let isSus = false;
        if (mode === 'suspension' && i === orbCount - 1) {
          // Suspended orb pulled noticeably off its resting arc
          ang -= st.tension * 0.52;
          rad += st.tension * 42;
          orbHue = U.lerp(156, 36, st.tension);
          isSus = true;
        } else if (mode === 'borrowed' && i === 2) {
          orbHue = st.tension > 0.3 ? 286 : 46;
        }
        const shake = rough * Math.sin(t * 24 + i * 3) * 7;
        const ox = cx + Math.cos(ang) * rad + shake;
        const oy = cy + Math.sin(ang) * rad + Math.cos(t * 1.4 + i) * 5;
        coords.push({ x: ox, y: oy, hue: orbHue, isSus, homeX: cx + Math.cos(ang + st.tension * 0.52) * (rad - st.tension * 42), homeY: cy + Math.sin(ang + st.tension * 0.52) * (rad - st.tension * 42) });
      }

      // Filaments connecting orbs
      g.save();
      for (let i = 0; i < coords.length; i++) {
        for (let j = i + 1; j < coords.length; j++) {
          const a = coords[i], b = coords[j];
          g.beginPath();
          g.moveTo(a.x, a.y);
          const mx = (a.x + b.x) / 2 + (rough ? Math.sin(t * 18 + i + j) * 14 * rough : 0);
          const my = (a.y + b.y) / 2 + (rough ? Math.cos(t * 16 + i) * 14 * rough : 0);
          g.quadraticCurveTo(mx, my, b.x, b.y);
          g.strokeStyle = U.hsl(baseHue, 70, 72, 0.22);
          g.lineWidth = 1.2;
          g.stroke();
        }
      }
      // Elastic tether for suspension orb
      if (mode === 'suspension') {
        const sOrb = coords[coords.length - 1];
        if (st.tension > 0.04) {
          g.setLineDash([4, 5]);
          g.beginPath();
          g.moveTo(sOrb.x, sOrb.y);
          g.lineTo(sOrb.homeX, sOrb.homeY);
          g.strokeStyle = U.hsl(42, 92, 72, 0.65 * st.tension);
          g.lineWidth = 2;
          g.stroke();
          g.setLineDash([]);
          V.ring(g, sOrb.homeX, sOrb.homeY, 11, U.hsl(156, 70, 72, 0.45 * st.tension), 1.5, 1);
        }
      }
      g.restore();

      coords.forEach((o) => {
        V.glow(g, o.x, o.y, o.isSus ? 52 : 40, o.hue, 86, 65, 0.68);
        g.fillStyle = U.hsl(o.hue, 40, 95, 0.94);
        g.beginPath();
        g.arc(o.x, o.y, o.isSus ? 7.5 : 5.5, 0, TAU);
        g.fill();
      });

      // Expanding ripples
      for (let i = st.ripples.length - 1; i >= 0; i--) {
        const rp = st.ripples[i];
        rp.r += dt * 165;
        rp.alpha *= Math.pow(0.28, dt);
        V.ring(g, cx, cy, rp.r, U.hsl(rp.hue, 80, 72, 1), 1.8, rp.alpha);
        if (rp.alpha < 0.01 || rp.r > rp.maxR * 1.6) st.ripples.splice(i, 1);
      }
    });
  });

  /* ================================================================== */
  /* SCENE 2: am_cadence_vl                                              */
  /* S177 终止式 | S180 平滑声部进行                                     */
  /* ================================================================== */
  scene('am_cadence_vl', (ctx) => {
    const mode = ctx.params.mode || 'cadence';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;
    const rev = A.ok ? A.reverb(2.6, 2.5, 0.34) : null;

    if (mode === 'cadence') {
      const cadences = {
        authentic: {
          label: '完全终止 V→I',
          desc: '圆满收束 · 句号',
          hue: 44,
          chords: [
            { n: [48, 60, 64, 67], mel: 72, sym: 'I' },
            { n: [53, 57, 60, 65], mel: 69, sym: 'IV' },
            { n: [55, 59, 62, 65], mel: 71, sym: 'V7' },
            { n: [48, 55, 60, 64], mel: 72, sym: 'I · 完' },
          ],
        },
        half: {
          label: '半终止 →V',
          desc: '悬停呼吸 · 逗号',
          hue: 205,
          chords: [
            { n: [48, 60, 64, 67], mel: 72, sym: 'I' },
            { n: [45, 57, 60, 64], mel: 76, sym: 'vi' },
            { n: [50, 57, 60, 65], mel: 74, sym: 'ii7' },
            { n: [55, 59, 62, 67], mel: 74, sym: 'V · 悬…' },
          ],
        },
        deceptive: {
          label: '阻碍终止 V→vi',
          desc: '意外转折 · 惊叹',
          hue: 312,
          chords: [
            { n: [48, 60, 64, 67], mel: 72, sym: 'I' },
            { n: [53, 57, 60, 65], mel: 69, sym: 'IV' },
            { n: [55, 59, 62, 65], mel: 71, sym: 'V7' },
            { n: [45, 57, 60, 64], mel: 72, sym: 'vi · 转!' },
          ],
        },
      };

      const st = { kind: 'authentic', step: 0, prog: 0, flash: 0 };
      const pad = AM.pad(ctx, A, cadences.authentic.chords[0].n, { gain: 0.1, cutoff: 1650, detune: 4, send: rev });

      const playStep = (idx) => {
        const c = cadences[st.kind];
        const ch = c.chords[idx % 4];
        st.step = idx % 4;
        st.flash = 1;
        pad.setNotes(ch.n, 0.16);
        ch.n.forEach((m, i) => AM.ep(A, m, { when: i * 0.035, gain: 0.1, dur: st.step === 3 ? 2.4 : 1.1, send: rev }));
        AM.ep(A, ch.mel, { when: 0.06, gain: 0.15, dur: st.step === 3 ? 2.6 : 1.1, bright: 3200, send: rev });
        AM.bass(A, ch.n[0] - 12, { dur: st.step === 3 ? 2.2 : 1.0, gain: 0.16 });
        if (st.step === 3) ctx.caption(c.desc, 1600);
      };

      const ui = AM.ui(ctx, {
        pills: [
          { id: 'authentic', label: '完全终止 V→I' },
          { id: 'half', label: '半终止 →V' },
          { id: 'deceptive', label: '阻碍终止 V→vi' },
        ],
        onPick(id) {
          st.kind = id;
          st.step = 0;
          st.prog = 0;
          playStep(0);
        },
      });
      playStep(0);
      ctx.every(1350, () => {
        const next = (st.step + 1) % 4;
        playStep(next);
      });
      ctx.on('down', () => {
        const order = ['authentic', 'half', 'deceptive'];
        st.kind = order[(order.indexOf(st.kind) + 1) % 3];
        ui.setActive(st.kind);
        playStep(0);
      });

      ctx.onFrame((t, dt) => {
        st.flash *= Math.pow(0.15, dt);
        const { w, h, cx, cy } = V.center(ctx);
        const c = cadences[st.kind];
        V.bg(g, w, h, U.hsl(c.hue, 32, 11, 1), '#05060c', cx, cy);

        const left = Math.max(80, cx - Math.min(w * 0.34, 300));
        const right = Math.min(w - 80, cx + Math.min(w * 0.34, 300));
        const span = right - left;

        // Draw calligraphic phrase arc
        const pts = c.chords.map((ch, i) => ({
          x: left + (span * i) / 3,
          y: cy - (ch.mel - 71) * 18 + (i === 3 && st.kind === 'half' ? -22 : 0),
          sym: ch.sym,
        }));

        g.save();
        g.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) g.moveTo(pts[i].x, pts[i].y);
          else {
            const mx = (pts[i - 1].x + pts[i].x) / 2;
            g.bezierCurveTo(mx, pts[i - 1].y, mx, pts[i].y, pts[i].x, pts[i].y);
          }
        }
        g.strokeStyle = U.hsl(c.hue, 78, 70, 0.35);
        g.lineWidth = 3;
        g.stroke();
        g.restore();

        pts.forEach((pt, i) => {
          const active = i === st.step;
          const passed = i <= st.step;
          const rad = active ? 13 + st.flash * 8 : passed ? 7 : 5;
          if (active) V.glow(g, pt.x, pt.y, 68 + st.flash * 26, c.hue, 88, 66, 0.72);
          g.fillStyle = active ? '#fff8e8' : U.hsl(c.hue, 70, 70, passed ? 0.85 : 0.3);
          g.beginPath();
          g.arc(pt.x, pt.y, rad, 0, TAU);
          g.fill();
          V.text(g, pt.sym, pt.x, pt.y + 34, {
            color: active ? '#fff' : 'rgba(243,239,232,0.52)',
            font: active ? '600 14px "PingFang SC",sans-serif' : '400 12px "PingFang SC",sans-serif',
          });
        });

        // Punctuation badge at end
        const endPt = pts[3];
        if (st.step === 3) {
          const glyph = st.kind === 'authentic' ? '●' : st.kind === 'half' ? '…' : '✦';
          V.ring(g, endPt.x, endPt.y, 26 + (1 - st.flash) * 26, U.hsl(c.hue, 85, 72, 1), 1.8, 0.55 * st.flash + 0.2);
          V.text(g, glyph, endPt.x, endPt.y - 34, { color: U.hsl(c.hue, 90, 82, 0.9), font: '700 18px sans-serif' });
        }
      });
    } else {
      // S180 Smooth Voice Leading vs Jumpy Block Chords
      const smoothProg = [
        [48, 60, 64, 71], // Cmaj7
        [45, 60, 64, 67], // Am7 (only 1 note moves!)
        [50, 60, 64, 69], // Dm9 (tiny steps!)
        [55, 59, 62, 69], // G9 (minimal motion!)
      ];
      const jumpProg = [
        [48, 52, 55, 59], // Cmaj7 root pos low
        [57, 60, 64, 67], // Am7 jump +9!
        [50, 53, 57, 60], // Dm7 jump -7!
        [67, 71, 74, 77], // G7 jump +17!
      ];
      const names = ['Cmaj7', 'Am7', 'Dm9', 'G9'];
      const voiceHues = [205, 168, 45, 330];
      const st = { smooth: true, step: 0, history: [[], [], [], []], curNotes: [...smoothProg[0]] };
      const pad = AM.pad(ctx, A, smoothProg[0], { gain: 0.11, cutoff: 1700, detune: 4, send: rev });

      const advance = () => {
        const prog = st.smooth ? smoothProg : jumpProg;
        const ch = prog[st.step % 4];
        pad.setNotes(ch, st.smooth ? 0.24 : 0.03);
        ch.forEach((m, i) => {
          AM.ep(A, m, { when: i * 0.025, gain: 0.1, dur: 1.5, pan: (i - 1.5) * 0.25, send: rev });
        });
        st.step = (st.step + 1) % 4;
      };

      AM.ui(ctx, {
        pills: [
          { id: 'smooth', label: '平滑声部进行' },
          { id: 'jump', label: '大跳阻塞对比' },
        ],
        onPick(id) {
          st.smooth = id === 'smooth';
          advance();
        },
      });
      advance();
      ctx.every(1650, advance);

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy } = V.center(ctx);
        V.bg(g, w, h, st.smooth ? '#0b1824' : '#1b111c', '#05060c', cx, cy);

        const prog = st.smooth ? smoothProg : jumpProg;
        const target = prog[(st.step + 3) % 4];
        const spd = st.smooth ? 5.5 : 18;
        for (let v = 0; v < 4; v++) {
          st.curNotes[v] = U.lerp(st.curNotes[v], target[v], Math.min(1, dt * spd));
          st.history[v].push(st.curNotes[v]);
          if (st.history[v].length > 160) st.history[v].shift();
        }

        const rightX = Math.min(w - 90, cx + Math.min(w * 0.34, 320));
        const leftX = Math.max(60, cx - Math.min(w * 0.38, 360));
        const mapY = (midi) => cy + (61 - midi) * (h * 0.016);

        // Subtle pitch staff lines
        g.strokeStyle = 'rgba(255,255,255,0.05)';
        g.lineWidth = 1;
        for (let m = 48; m <= 76; m += 4) {
          const y = mapY(m);
          g.beginPath(); g.moveTo(leftX, y); g.lineTo(rightX, y); g.stroke();
        }

        // Draw 4 silk voice ribbons
        for (let v = 0; v < 4; v++) {
          const arr = st.history[v];
          if (arr.length < 2) continue;
          const hue = voiceHues[v];
          g.save();
          g.beginPath();
          for (let i = 0; i < arr.length; i++) {
            const x = U.lerp(leftX, rightX, i / 159);
            const y = mapY(arr[i]);
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(hue, 84, 70, 0.85);
          g.lineWidth = st.smooth ? 3.2 : 2.2;
          g.stroke();
          g.restore();

          const headY = mapY(arr[arr.length - 1]);
          V.glow(g, rightX, headY, 34, hue, 85, 68, 0.72);
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(rightX, headY, 4.5, 0, TAU); g.fill();
          V.text(g, V.noteName(target[v]), rightX + 26, headY, { color: U.hsl(hue, 80, 82, 0.9), font: '600 11px monospace' });
        }

        V.text(g, `${names[(st.step + 3) % 4]} · ${st.smooth ? '最小半音级进' : '大幅声部跳跃'}`, cx, Math.max(124, cy - h * 0.28), {
          color: 'rgba(243,239,232,0.75)',
          font: '500 13px "PingFang SC",sans-serif',
        });
      });
    }
  });

  /* ================================================================== */
  /* SCENE 3: am_arpeggio_poly                                           */
  /* S182 琶音 | S183 对位 | S184 呼应 | S185 记忆点／钩子               */
  /* ================================================================== */
  scene('am_arpeggio_poly', (ctx) => {
    const mode = ctx.params.mode || 'arpeggio';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;
    const rev = A.ok ? A.reverb(2.6, 2.4, 0.35) : null;

    if (mode === 'arpeggio') {
      const chords = [
        [48, 55, 60, 64, 67, 71, 74, 79], // Cmaj9
        [45, 52, 57, 60, 64, 67, 71, 76], // Am9
        [53, 57, 60, 64, 67, 72, 76, 81], // Fmaj9
        [55, 59, 62, 67, 71, 74, 79, 83], // Gmaj
      ];
      const st = { cIdx: 0, nIdx: 0, arpMode: true, speed: 0.17, acc: 0, vib: new Array(8).fill(0), sparks: [], lastHover: -1, lastSound: 0 };

      const pluckString = (idx, manual) => {
        const ch = chords[st.cIdx];
        const m = ch[idx % ch.length];
        st.vib[idx] = 1;
        AM.harp(A, m, { gain: manual ? 0.16 : 0.12, dur: 1.7, pan: (idx / 7) * 1.4 - 0.7, send: rev });
        const { cx, cy, r } = V.center(ctx);
        const x = cx + (idx - 3.5) * (r * 0.28);
        const y = cy + (3.5 - idx) * 12;
        for (let k = 0; k < 7; k++) {
          st.sparks.push({ x, y, vx: U.rand(-45, 45), vy: U.rand(-90, -20), life: 1, hue: 175 + idx * 14 });
        }
      };

      AM.ui(ctx, {
        pills: [
          { id: 'arp', label: '依次琶音' },
          { id: 'block', label: '同时柱式对比' },
        ],
        onPick(id) { st.arpMode = id === 'arp'; },
      });

      ctx.on('move', (p) => {
        st.speed = U.lerp(0.085, 0.34, U.clamp(p.ny, 0, 1));
        const { cx, r } = V.center(ctx);
        const stepX = r * 0.28;
        const idx = Math.round((p.x - cx) / stepX + 3.5);
        if (idx >= 0 && idx < 8 && idx !== st.lastHover && (p.down || Math.hypot(p.vx, p.vy) > 4)) {
          if (ctx.t - st.lastSound > 0.05) {
            st.lastHover = idx;
            st.lastSound = ctx.t;
            pluckString(idx, true);
          }
        }
      });
      ctx.on('down', () => { st.cIdx = (st.cIdx + 1) % chords.length; st.nIdx = 0; });

      ctx.onFrame((t, dt) => {
        st.acc += dt;
        if (st.arpMode) {
          if (st.acc >= st.speed) {
            st.acc = 0;
            pluckString(st.nIdx, false);
            st.nIdx++;
            if (st.nIdx >= 8) { st.nIdx = 0; st.cIdx = (st.cIdx + 1) % chords.length; }
          }
        } else if (st.acc >= 1.35) {
          st.acc = 0;
          for (let i = 0; i < 8; i++) pluckString(i, false);
          st.cIdx = (st.cIdx + 1) % chords.length;
        }

        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, '#091826', '#04060c', cx, cy);

        const stepX = r * 0.28;
        for (let i = 0; i < 8; i++) {
          st.vib[i] *= Math.pow(0.08, dt);
          const sx = cx + (i - 3.5) * stepX;
          const topY = cy - r * 0.85;
          const botY = cy + r * 0.85;
          const amp = st.vib[i] * 14 * Math.sin(t * 48 + i);
          const hue = 175 + i * 14;
          g.beginPath();
          g.moveTo(sx, topY);
          g.quadraticCurveTo(sx + amp, cy, sx, botY);
          g.strokeStyle = U.hsl(hue, 80, 68, 0.25 + st.vib[i] * 0.7);
          g.lineWidth = 1.4 + st.vib[i] * 2.2;
          g.stroke();

          if (st.vib[i] > 0.08) {
            V.glow(g, sx, cy + (3.5 - i) * 12, 32 * st.vib[i] + 10, hue, 90, 70, st.vib[i] * 0.75);
          }
          V.text(g, V.noteName(chords[st.cIdx][i]), sx, botY + 18, { color: U.hsl(hue, 60, 78, 0.55), font: '10px monospace' });
        }

        for (let i = st.sparks.length - 1; i >= 0; i--) {
          const sp = st.sparks[i];
          sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt * 1.1;
          if (sp.life <= 0) { st.sparks.splice(i, 1); continue; }
          g.fillStyle = U.hsl(sp.hue, 90, 80, sp.life);
          g.beginPath(); g.arc(sp.x, sp.y, 2.2 * sp.life, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'counterpoint') {
      // S183 Bach-inspired 3-voice contrapuntal fugue canon
      const v1 = [72, 74, 76, 77, 79, 76, 74, 72, 71, 72, 74, 79, 76, 74, 72, 71]; // upper golden
      const v2 = [60, 60, 64, 62, 60, 59, 60, 64, 67, 65, 64, 62, 60, 62, 64, 62]; // lower cyan (contrary motion!)
      const v3 = [67, 65, 64, 65, 67, 71, 69, 67, 65, 64, 62, 64, 65, 67, 64, 67]; // inner rose
      const st = { voices: 2, step: 0, trails: [[], [], []], cur: [72, 60, 67] };

      const tick = () => {
        const s = st.step % 16;
        AM.ep(A, v1[s], { gain: 0.12, dur: 0.42, pan: 0.35, bright: 3200, send: rev });
        st.cur[0] = v1[s];
        if (st.voices >= 2) {
          AM.harp(A, v2[s], { gain: 0.13, dur: 0.48, pan: -0.45, bright: 2400, send: rev });
          st.cur[1] = v2[s];
        }
        if (st.voices >= 3) {
          AM.ep(A, v3[s], { gain: 0.09, dur: 0.42, pan: 0.0, bright: 2600, send: rev });
          st.cur[2] = v3[s];
        }
        st.step++;
      };

      AM.ui(ctx, {
        pills: [
          { id: '1', label: '单声部' },
          { id: '2', label: '二声部对位' },
          { id: '3', label: '三声部赋格' },
        ],
        active: 1,
        onPick(id) { st.voices = Number(id); },
      });
      tick();
      ctx.every(340, tick);

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy } = V.center(ctx);
        V.bg(g, w, h, '#0d1222', '#05060c', cx, cy);
        const hues = [44, 192, 336];
        const left = Math.max(60, cx - Math.min(w * 0.38, 350));
        const right = Math.min(w - 80, cx + Math.min(w * 0.34, 310));
        const mapY = (m) => cy + (67 - m) * (h * 0.02);

        for (let k = 0; k < 3; k++) {
          const prev = st.trails[k].length ? st.trails[k][st.trails[k].length - 1] : st.cur[k];
          const val = U.lerp(prev, st.cur[k], Math.min(1, dt * 11));
          st.trails[k].push(val);
          if (st.trails[k].length > 150) st.trails[k].shift();
          if (k >= st.voices) continue;

          const arr = st.trails[k];
          g.beginPath();
          for (let i = 0; i < arr.length; i++) {
            const x = U.lerp(left, right, i / 149);
            const y = mapY(arr[i]);
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(hues[k], 84, 70, 0.85);
          g.lineWidth = 2.8;
          g.stroke();

          const hy = mapY(arr[arr.length - 1]);
          V.glow(g, right, hy, 34, hues[k], 90, 68, 0.72);
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(right, hy, 4.5, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'callresp') {
      // S184 Call & Response: Left amber speaker throws phrase -> Right cyan choir answers!
      const calls = [
        [60, 64, 67, 69],
        [67, 64, 62, 64],
        [64, 67, 72, 71],
        [69, 67, 64, 62],
      ];
      const resps = [
        [72, 71, 67, 64],
        [60, 62, 64, 67],
        [69, 67, 64, 60],
        [64, 67, 69, 72],
      ];
      const st = { idx: 0, leftGlow: 0, rightGlow: 0, arcs: [], speaker: 'call' };

      const fireDialogue = (idx) => {
        const cSeq = calls[idx % calls.length];
        const rSeq = resps[idx % resps.length];
        st.speaker = 'call';
        cSeq.forEach((m, i) => {
          ctx.after(i * 220, () => {
            st.leftGlow = 1;
            AM.ep(A, m, { gain: 0.14, dur: 0.45, pan: -0.65, bright: 2800, send: rev });
            st.arcs.push({ dir: 1, p: 0, hue: 36, yOff: (m - 66) * 8 });
          });
        });
        ctx.after(1250, () => {
          st.speaker = 'resp';
          rSeq.forEach((m, i) => {
            ctx.after(i * 210, () => {
              st.rightGlow = 1;
              AM.harp(A, m, { gain: 0.13, dur: 0.55, pan: 0.65, bright: 3200, send: rev });
              AM.ep(A, m - 12, { gain: 0.06, dur: 0.5, pan: 0.55, send: rev });
              st.arcs.push({ dir: -1, p: 0, hue: 190, yOff: (m - 66) * 8 });
            });
          });
        });
      };

      fireDialogue(0);
      ctx.every(3200, () => { st.idx++; fireDialogue(st.idx); });
      ctx.on('down', (p) => {
        const chosen = Math.floor(U.clamp(1 - p.ny, 0, 0.99) * calls.length);
        fireDialogue(chosen);
      });

      ctx.onFrame((t, dt) => {
        st.leftGlow *= Math.pow(0.08, dt);
        st.rightGlow *= Math.pow(0.08, dt);
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, '#0e1120', '#05060c', cx, cy);

        const lx = cx - Math.min(w * 0.24, 210);
        const rx = cx + Math.min(w * 0.24, 210);

        V.glow(g, lx, cy, 70 + st.leftGlow * 60, 36, 90, 64, 0.35 + st.leftGlow * 0.55);
        V.glow(g, rx, cy, 70 + st.rightGlow * 60, 190, 90, 64, 0.35 + st.rightGlow * 0.55);
        V.ring(g, lx, cy, 34 + st.leftGlow * 18, U.hsl(36, 85, 72, 1), 2, 0.5 + st.leftGlow * 0.5);
        V.ring(g, rx, cy, 34 + st.rightGlow * 18, U.hsl(190, 85, 72, 1), 2, 0.5 + st.rightGlow * 0.5);
        V.text(g, '呼 · CALL', lx, cy + 62, { color: U.hsl(36, 80, 78, 0.85) });
        V.text(g, '应 · RESPONSE', rx, cy + 62, { color: U.hsl(190, 80, 78, 0.85) });

        for (let i = st.arcs.length - 1; i >= 0; i--) {
          const a = st.arcs[i];
          a.p += dt * 1.15;
          if (a.p > 1.2) { st.arcs.splice(i, 1); continue; }
          const u = U.clamp(a.p, 0, 1);
          const x = a.dir > 0 ? U.lerp(lx, rx, u) : U.lerp(rx, lx, u);
          const curve = Math.sin(u * Math.PI) * (a.dir > 0 ? -75 : 75);
          const y = cy + curve + a.yOff;
          V.glow(g, x, y, 28, a.hue, 90, 72, (1 - Math.abs(u - 0.5) * 1.6) * 0.9);
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
        }
      });
    } else {
      // S185 Hook: irresistibly catchy syncopated 8-step synth-bell earworm!
      const hookSteps = [
        { m: 76, accent: 1 }, { m: 79, accent: 0.7 }, null, { m: 76, accent: 0.9 },
        { m: 81, accent: 1 }, null, { m: 79, accent: 0.85 }, { m: 74, accent: 0.95 },
      ];
      const grooves = [
        { name: '流行律动', bass: [48, 48, 53, 55] },
        { name: '电子舞曲', bass: [45, 45, 53, 55] },
        { name: '轻爵士', bass: [50, 55, 48, 45] },
      ];
      const st = { step: 0, groove: 0, pulse: 0, hitStep: -1 };
      const ui = AM.ui(ctx, {
        pills: grooves.map((gr, i) => ({ id: String(i), label: gr.name })),
        onPick(id) { st.groove = Number(id); },
      });

      const tick = () => {
        const s = st.step % 8;
        const bar = Math.floor(st.step / 8) % 4;
        const item = hookSteps[s];
        if (s % 2 === 0 && A.ok) A.thump({ freq: 130, to: 44, dur: 0.22, gain: 0.32 });
        if (s % 4 === 2 && A.ok) A.hat({ gain: 0.1 });
        if (s === 0) AM.bass(A, grooves[st.groove].bass[bar], { dur: 0.5, gain: 0.16 });
        if (item) {
          st.pulse = item.accent;
          st.hitStep = s;
          AM.ep(A, item.m, { gain: 0.17 * item.accent, dur: 0.34, bright: 4200, tine: 0.18, send: rev });
          AM.harp(A, item.m + 12, { gain: 0.06, dur: 0.25, send: rev });
        }
        st.step++;
      };

      tick();
      ctx.every(215, tick);
      ctx.on('down', () => { st.step = 0; tick(); });
      ctx.on('move', (p) => {
        if (!p.down) return;
        const gi = Math.min(2, Math.floor(U.clamp(p.nx, 0, 0.99) * 3));
        if (gi !== st.groove) { st.groove = gi; ui.setActive(String(gi)); }
      });

      ctx.onFrame((t, dt) => {
        st.pulse *= Math.pow(0.04, dt);
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, '#1b0f22', '#06050b', cx, cy);

        V.ring(g, cx, cy, r * 0.72, 'rgba(255,255,255,0.1)', 2, 1);
        V.glow(g, cx, cy, 65 + st.pulse * 75, 328, 92, 65, 0.32 + st.pulse * 0.55);

        const cur = (st.step + 7) % 8;
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * TAU - Math.PI / 2;
          const item = hookSteps[i];
          const rad = r * 0.72 + (item ? (item.m - 76) * 4.5 : 0);
          const x = cx + Math.cos(ang) * rad;
          const y = cy + Math.sin(ang) * rad;
          const isCur = i === cur;
          if (item) {
            if (isCur) V.glow(g, x, y, 48, 38, 96, 68, 0.9);
            g.fillStyle = isCur ? '#fff' : U.hsl(328 + i * 8, 86, 68, 0.85);
            g.beginPath(); g.arc(x, y, isCur ? 11 : 7, 0, TAU); g.fill();
          } else {
            g.fillStyle = 'rgba(255,255,255,0.18)';
            g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill();
          }
        }
        // Rotating needle
        const needleA = (cur / 8) * TAU - Math.PI / 2;
        g.strokeStyle = 'rgba(255,230,175,0.55)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(needleA) * r * 0.68, cy + Math.sin(needleA) * r * 0.68);
        g.stroke();
        V.text(g, 'HOOK', cx, cy, { color: '#fff8ee', font: '700 14px monospace' });
      });
    }
  });

  /* ================================================================== */
  /* SCENE 4: am_arc_dynamics                                            */
  /* S176 张力与释放 | S186 转调 | S187 渐强                              */
  /* ================================================================== */
  scene('am_arc_dynamics', (ctx) => {
    const mode = ctx.params.mode || 'tension';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;
    const rev = A.ok ? A.reverb(3.2, 2.3, 0.4) : null;

    if (mode === 'tension') {
      const st = { tension: 0.1, manual: false, releaseFlash: 0, pulseAcc: 0, particles: [] };
      const pad = AM.pad(ctx, A, [45, 52, 57, 64], { gain: 0.08, cutoff: 700, detune: 5, send: rev });

      const unleash = () => {
        st.releaseFlash = 1;
        st.tension = 0;
        pad.setNotes([48, 55, 64, 72], 0.14);
        pad.setFilter(2800, 0.1);
        pad.setGain(0.16, 0.06);
        pad.setDetune(4);
        [48, 60, 64, 67, 72, 76].forEach((m, i) => AM.ep(A, m, { when: i * 0.03, gain: 0.13, dur: 2.6, bright: 3800, send: rev }));
        AM.bass(A, 36, { dur: 2.4, gain: 0.24 });
        if (A.ok) A.thump({ freq: 140, to: 42, dur: 0.45, gain: 0.5 });
        ctx.flash('rgba(255,232,185,0.65)', 360, 0.55);
        ctx.haptic([25, 30, 45]);
        ctx.caption('释放 · 情绪倾泻', 1500);
        const { cx, cy } = V.center(ctx);
        for (let i = 0; i < 65; i++) {
          const a = Math.random() * TAU;
          const sp = U.rand(90, 340);
          st.particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, hue: U.rand(32, 62) });
        }
      };

      ctx.on('down', () => { st.manual = true; });
      ctx.on('up', () => {
        if (st.tension > 0.25) unleash();
        st.manual = false;
      });

      ctx.onFrame((t, dt) => {
        st.releaseFlash *= Math.pow(0.16, dt);
        if (ctx.pointer.down) {
          st.tension = Math.min(1, st.tension + dt * 0.34);
        } else if (!st.manual) {
          // Auto emotional cycle
          st.tension += dt * 0.22;
          if (st.tension >= 1) unleash();
        } else {
          st.tension = Math.max(0, st.tension - dt * 0.4);
        }

        // Update harmonic tension continuously
        if (st.tension > 0.05) {
          const lift = st.tension * 7;
          pad.setNotes([45 + lift * 0.4, 52 + lift * 0.6, 58 + lift * 0.8, 63 + lift], 0.12);
          pad.setFilter(500 + st.tension * 3400, 0.12);
          pad.setGain(0.06 + st.tension * 0.11, 0.1);
          pad.setDetune(5 + st.tension * 22);
          st.pulseAcc += dt;
          const beatInt = U.lerp(0.55, 0.14, st.tension);
          if (st.pulseAcc >= beatInt) {
            st.pulseAcc = 0;
            if (A.ok) A.thump({ freq: 100 + st.tension * 80, to: 42, dur: 0.18, gain: 0.16 + st.tension * 0.22 });
          }
        }

        const { w, h, cx, cy, r } = V.center(ctx);
        const hue = st.releaseFlash > 0.2 ? 46 : U.lerp(220, 8, st.tension);
        V.bg(g, w, h, U.hsl(hue, 42, 10 + st.releaseFlash * 10, 1), '#04050a', cx, cy);

        // Tightening orbits under tension, expanding bloom on release
        const coreR = U.lerp(r * 0.55, r * 0.16, st.tension) + st.releaseFlash * r * 0.5;
        V.glow(g, cx, cy, coreR * 2.3, hue, 90, 62, 0.35 + st.tension * 0.45 + st.releaseFlash * 0.5);

        for (let k = 0; k < 5; k++) {
          const rr = coreR * (0.55 + k * 0.24) + Math.sin(t * (2 + st.tension * 14) + k) * (4 + st.tension * 8);
          V.ring(g, cx, cy, rr, U.hsl(hue + k * 10, 85, 70, 1), 1.5, 0.22 + st.tension * 0.45);
        }

        for (let i = st.particles.length - 1; i >= 0; i--) {
          const p = st.particles[i];
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; p.life -= dt * 0.7;
          if (p.life <= 0) { st.particles.splice(i, 1); continue; }
          g.fillStyle = U.hsl(p.hue, 95, 78, p.life);
          g.beginPath(); g.arc(p.x, p.y, 3 * p.life, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'modulation') {
      // S186 Modulation / Key Change
      const melody = [0, 4, 7, 9, 7, 4, 2, 4]; // uplifting chorus contour
      const keys = [
        { root: 60, name: 'C 大调', hue: 215 },
        { root: 62, name: 'D 大调 (+2半音)', hue: 40 },
        { root: 64, name: 'E 大调 (+4半音)', hue: 330 },
        { root: 57, name: 'A 大调 (下行转调)', hue: 170 },
      ];
      const st = { kIdx: 0, step: 0, liftY: 0, targetLift: 0, glow: 0 };
      const pad = AM.pad(ctx, A, [48, 55, 60, 64], { gain: 0.1, cutoff: 1700, detune: 5, send: rev });

      const shiftKey = (nextIdx) => {
        st.kIdx = (nextIdx + keys.length) % keys.length;
        const K = keys[st.kIdx];
        st.targetLift = (K.root - 60) * 14;
        st.glow = 1;
        pad.setNotes([K.root - 12, K.root - 5, K.root, K.root + 4], 0.22);
        AM.bass(A, K.root - 24, { dur: 1.6, gain: 0.18 });
        ctx.caption(`转调 → ${K.name}`, 1400);
        if (ui) ui.setTag(K.name);
      };

      const ui = AM.ui(ctx, {
        pills: [
          { id: 'up', label: '升调 +2半音', momentary: true },
          { id: 'down', label: '下行换调', momentary: true },
        ],
        tag: keys[0].name,
        momentary: true,
        onPick(id) { shiftKey(id === 'up' ? st.kIdx + 1 : st.kIdx - 1); },
      });

      const playNote = () => {
        const K = keys[st.kIdx];
        const semi = melody[st.step % melody.length];
        AM.ep(A, K.root + semi, { gain: 0.14, dur: 0.45, bright: 3200, send: rev });
        if (st.step % 4 === 0) AM.bass(A, K.root - 12 + (st.step % 8 === 4 ? -3 : 0), { dur: 1.2, gain: 0.15 });
        st.step++;
        if (st.step > 0 && st.step % 8 === 0) shiftKey((st.kIdx + 1) % 3);
      };
      playNote();
      ctx.every(380, playNote);
      ctx.on('down', () => shiftKey((st.kIdx + 1) % 3));

      ctx.onFrame((t, dt) => {
        st.liftY = U.lerp(st.liftY, st.targetLift, Math.min(1, dt * 4));
        st.glow *= Math.pow(0.2, dt);
        const { w, h, cx, cy } = V.center(ctx);
        const K = keys[st.kIdx];
        V.bg(g, w, h, U.hsl(K.hue, 40, 12 + st.glow * 10, 1), '#05060c', cx, cy - st.liftY);

        // Luminous horizon strata lifting smoothly upward on key change
        for (let i = -3; i <= 3; i++) {
          const y = cy + i * 44 - st.liftY;
          g.beginPath();
          for (let x = 0; x <= w; x += 28) {
            const wy = y + Math.sin(x * 0.008 + t * 1.4 + i) * 14;
            if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
          }
          g.strokeStyle = U.hsl(K.hue + i * 10, 82, 68, (i === 0 ? 0.65 : 0.22) + st.glow * 0.25);
          g.lineWidth = i === 0 ? 2.5 : 1.2;
          g.stroke();
        }
        // Current melody star
        const curIdx = (st.step + 7) % melody.length;
        const sx = U.lerp(cx - 220, cx + 220, curIdx / 7);
        const sy = cy - melody[curIdx] * 9 - st.liftY;
        V.glow(g, sx, sy, 52, K.hue, 92, 72, 0.85);
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(sx, sy, 6, 0, TAU); g.fill();
      });
    } else {
      // S187 Crescendo — strictly constant BPM pulse, pure dynamic swell ppp -> fff!
      const st = { level: 0.08, manual: false, beatFlash: 0, dir: 1 };
      const pad = AM.pad(ctx, A, [48, 55, 60, 64, 67], { gain: 0.02, cutoff: 420, detune: 5, send: rev });
      const marks = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'];

      const ui = AM.ui(ctx, { tag: '力度: ppp · 恒定 96 BPM' });

      // Constant steady 96 BPM (625ms) pulse proving tempo stays fixed while loudness swells
      ctx.every(625, () => {
        st.beatFlash = 1;
        const v = 0.03 + Math.pow(st.level, 1.5) * 0.36;
        if (A.ok) A.thump({ freq: 95, to: 42, dur: 0.28, gain: v, click: false });
        AM.ep(A, 60, { gain: 0.02 + st.level * 0.14, dur: 0.55, bright: 700 + st.level * 3600, send: rev });
        AM.ep(A, 67, { when: 0.02, gain: 0.02 + st.level * 0.11, dur: 0.55, bright: 700 + st.level * 3600, send: rev });
      });

      ctx.on('move', (p) => {
        if (!p.down) return;
        st.manual = true;
        st.level = U.clamp(1 - p.ny, 0.02, 1);
      });
      ctx.on('down', (p) => { st.manual = true; st.level = U.clamp(1 - p.ny, 0.02, 1); });
      ctx.on('up', () => { st.manual = false; });

      ctx.onFrame((t, dt) => {
        st.beatFlash *= Math.pow(0.06, dt);
        if (!st.manual) {
          st.level += dt * 0.14 * st.dir;
          if (st.level >= 1) { st.level = 1; st.dir = -1; }
          if (st.level <= 0.04) { st.level = 0.04; st.dir = 1; }
        }
        pad.setGain(0.015 + Math.pow(st.level, 1.6) * 0.19, 0.08);
        pad.setFilter(320 + Math.pow(st.level, 1.8) * 4400, 0.08);

        const mk = marks[Math.min(marks.length - 1, Math.floor(st.level * marks.length))];
        ui.setTag(`力度: ${mk} · 恒定 96 BPM`);

        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, U.hsl(38, 45, 5 + st.level * 18, 1), '#040509', cx, cy);

        // Expanding blazing harmonic sun + hairline crescendo wedge `<`
        const sunR = 14 + st.level * r * 1.15 + st.beatFlash * (6 + st.level * 18);
        V.glow(g, cx, cy, sunR * 1.9, 38, 92, 58 + st.level * 22, 0.25 + st.level * 0.72);
        V.ring(g, cx, cy, sunR * 0.65, U.hsl(42, 90, 82, 1), 1.5 + st.level * 2, 0.25 + st.level * 0.6);

        // Classic musical hairpin `<`
        const hw = Math.min(w * 0.42, 340);
        const hx0 = cx - hw * 0.5;
        const spread = 8 + st.level * 48;
        g.strokeStyle = U.hsl(42, 85, 78, 0.45 + st.level * 0.45);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(hx0 + hw, cy + r * 0.78 - spread);
        g.lineTo(hx0, cy + r * 0.78);
        g.lineTo(hx0 + hw, cy + r * 0.78 + spread);
        g.stroke();

        V.text(g, mk, cx, cy, {
          color: '#fff8ea',
          font: `italic 700 ${Math.round(24 + st.level * 28)}px Georgia,serif`,
        });
      });
    }
  });

  /* ================================================================== */
  /* SCENE 5: am_articulation                                            */
  /* S188 连奏 | S189 断奏 | S190 揉音 | S191 滑音 | S192 自由速度 | S193 转音 */
  /* ================================================================== */
  scene('am_articulation', (ctx) => {
    const mode = ctx.params.mode || 'legato';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;
    const rev = A.ok ? A.reverb(1.5, 2.8, mode === 'legato' ? 0.14 : 0.24) : null;

    if (mode === 'legato' || mode === 'portamento' || mode === 'vibrato') {
      // Continuous expressive solo singing voice + visual silk ribbon
      const scale = [60, 62, 64, 67, 69, 72, 74, 76];
      const phrase = [64, 67, 69, 72, 71, 69, 67, 64];
      const st = {
        active: true, // main feature ON by default
        step: 0,
        curMidi: 64,
        targetMidi: 64,
        vibRate: 5.4,
        vibDepth: 24, // cents
        trail: [],
        gapMute: 0,
      };

      // Solo continuous bowed/flute voice
      let osc1 = null, osc2 = null, lp = null, vGain = null, lfo = null;
      if (A.ok) {
        lp = A.filter('lowpass', 1900, 1.1, null);
        vGain = A.gain(0.0001, A.out);
        lp.connect(vGain);
        if (rev) vGain.connect(rev);
        osc1 = A.osc('triangle', A.mtof(64), { gain: 0.7, attack: 0.06, dest: lp });
        osc2 = A.osc('sine', A.mtof(76), { gain: 0.16, attack: 0.06, dest: lp });
        lfo = A.lfo(osc1.osc.detune, st.vibRate, mode === 'vibrato' ? st.vibDepth : 0, 'sine');
        vGain.gain.setTargetAtTime(0.14, A.now(), 0.08);
      }

      const setPitch = (midi, glideSec) => {
        st.targetMidi = midi;
        if (!A.ok || !osc1) return;
        const now = A.now();
        const f = clampF(A.mtof(midi));
        const tc = Math.max(0.005, glideSec / 3);
        osc1.osc.frequency.setTargetAtTime(f, now, tc);
        osc2.osc.frequency.setTargetAtTime(clampF(f * 2), now, tc);
      };

      const labels =
        mode === 'legato' ? [{ id: 'on', label: '连奏 Legato' }, { id: 'off', label: '断离对比' }] :
        mode === 'portamento' ? [{ id: 'on', label: '连续滑音 Glide' }, { id: 'off', label: '阶梯音阶对比' }] :
        [{ id: 'on', label: '揉音 Vibrato' }, { id: 'off', label: '平直音 Straight' }];

      AM.ui(ctx, {
        pills: labels,
        onPick(id) {
          st.active = id === 'on';
          if (mode === 'vibrato' && A.ok && lfo) {
            lfo.gain.gain.setTargetAtTime(st.active ? st.vibDepth : 0, A.now(), 0.05);
          }
        },
      });

      if (mode === 'vibrato') {
        // Long sustained singing notes changing every 3.4s
        const holdNotes = [67, 69, 64, 72];
        ctx.every(3400, () => {
          if (ctx.pointer.down) return;
          st.step = (st.step + 1) % holdNotes.length;
          setPitch(holdNotes[st.step], 0.14);
        });
      } else {
        ctx.every(mode === 'portamento' ? 880 : 620, () => {
          if (ctx.pointer.down) return;
          const m = phrase[st.step % phrase.length];
          st.step++;
          if (mode === 'legato') {
            if (!st.active && A.ok && vGain) {
              // Non-legato gap between notes
              vGain.gain.setTargetAtTime(0.001, A.now(), 0.03);
              st.gapMute = 1;
              ctx.after(150, () => {
                setPitch(m, 0.015);
                vGain.gain.setTargetAtTime(0.14, A.now(), 0.025);
                st.gapMute = 0;
              });
            } else {
              setPitch(m, 0.045);
              if (A.ok && vGain) vGain.gain.setTargetAtTime(0.14, A.now(), 0.04);
            }
          } else {
            // portamento
            setPitch(m, st.active ? 0.38 : 0.01);
          }
        });
      }

      ctx.on('move', (p) => {
        if (!p.down) return;
        if (mode === 'vibrato') {
          st.vibRate = U.lerp(2.5, 8.5, U.clamp(p.nx, 0, 1));
          st.vibDepth = U.lerp(4, 48, U.clamp(1 - p.ny, 0, 1));
          if (A.ok && lfo) {
            lfo.osc.frequency.setTargetAtTime(st.vibRate, A.now(), 0.04);
            lfo.gain.gain.setTargetAtTime(st.active ? st.vibDepth : 0, A.now(), 0.04);
          }
        } else {
          const rawMidi = U.lerp(57, 79, U.clamp(1 - p.ny, 0, 1));
          const snapped = scale.reduce((a, b) => Math.abs(b - rawMidi) < Math.abs(a - rawMidi) ? b : a);
          const m = (mode === 'portamento' && st.active) ? rawMidi : snapped;
          setPitch(m, mode === 'portamento' && st.active ? 0.16 : 0.03);
        }
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy } = V.center(ctx);
        const hue = mode === 'legato' ? 175 : mode === 'portamento' ? 320 : 42;
        V.bg(g, w, h, U.hsl(hue, 32, 11, 1), '#05060c', cx, cy);

        const glideSpd = mode === 'portamento' ? (st.active ? 4.2 : 28) : 10;
        st.curMidi = U.lerp(st.curMidi, st.targetMidi, Math.min(1, dt * glideSpd));
        const vibOff = (mode === 'vibrato' && st.active) ? Math.sin(t * TAU * st.vibRate) * (st.vibDepth / 25) : 0;
        st.trail.push({ m: st.curMidi + vibOff, gap: st.gapMute > 0.5 });
        if (st.trail.length > 180) st.trail.shift();

        const left = Math.max(60, cx - Math.min(w * 0.38, 360));
        const right = Math.min(w - 80, cx + Math.min(w * 0.34, 310));
        const mapY = (m) => cy + (68 - m) * (h * 0.022);

        g.save();
        g.lineWidth = 3.8;
        g.lineCap = 'round';
        for (let i = 1; i < st.trail.length; i++) {
          const a = st.trail[i - 1], b = st.trail[i];
          if (a.gap || b.gap) continue;
          const x0 = U.lerp(left, right, (i - 1) / 179);
          const x1 = U.lerp(left, right, i / 179);
          const alpha = Math.pow(i / st.trail.length, 1.2) * 0.92;
          g.strokeStyle = U.hsl(hue + (b.m - 64) * 3, 86, 70, alpha);
          g.beginPath();
          g.moveTo(x0, mapY(a.m));
          g.lineTo(x1, mapY(b.m));
          g.stroke();
        }
        g.restore();

        const head = st.trail[st.trail.length - 1];
        if (head && !head.gap) {
          const hy = mapY(head.m);
          V.glow(g, right, hy, 48, hue, 92, 68, 0.8);
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(right, hy, 5.5, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'staccato') {
      // S189 Staccato: crisp bouncing pearls vs smooth legato
      const motif = [72, 76, 79, 76, 74, 71, 74, 72, 67, 72, 76, 79];
      const st = { stac: true, idx: 0, pearls: [], lastDrag: 0 };

      const bounce = (midi, xOverride) => {
        const { cx, cy, r } = V.center(ctx);
        const px = xOverride != null ? xOverride : cx + ((st.idx % 8) - 3.5) * (r * 0.28);
        const py = cy + r * 0.32;
        st.pearls.push({ x: px, y: py, vy: st.stac ? -U.rand(240, 340) : -120, life: 1, hue: 46 + (midi - 67) * 10 });
        if (st.stac) {
          AM.harp(A, midi, { gain: 0.16, dur: 0.085, bright: 4200 });
          if (A.ok) A.click({ freq: 2600, q: 3, dur: 0.015, gain: 0.12 });
        } else {
          AM.ep(A, midi, { gain: 0.13, dur: 0.55, send: rev });
        }
      };

      AM.ui(ctx, {
        pills: [
          { id: 'stac', label: '断奏 Staccato' },
          { id: 'leg', label: '连奏对比' },
        ],
        onPick(id) { st.stac = id === 'stac'; },
      });

      bounce(motif[0]);
      ctx.every(240, () => {
        st.idx = (st.idx + 1) % motif.length;
        bounce(motif[st.idx]);
      });
      ctx.on('down', (p) => {
        const m = motif[Math.floor(U.clamp(p.nx, 0, 0.99) * motif.length)];
        bounce(m, p.x);
      });
      ctx.on('move', (p) => {
        if (!p.down || ctx.t - st.lastDrag < 0.085) return;
        st.lastDrag = ctx.t;
        const m = motif[Math.floor(U.clamp(p.nx, 0, 0.99) * motif.length)];
        bounce(m, p.x);
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, '#141121', '#05050b', cx, cy);
        const floorY = cy + r * 0.36;
        g.strokeStyle = 'rgba(255,255,255,0.12)';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx - r * 1.1, floorY); g.lineTo(cx + r * 1.1, floorY); g.stroke();

        for (let i = st.pearls.length - 1; i >= 0; i--) {
          const p = st.pearls[i];
          p.vy += 880 * dt;
          p.y += p.vy * dt;
          if (p.y > floorY) { p.y = floorY; p.vy *= -0.45; }
          p.life -= dt * (st.stac ? 1.1 : 0.7);
          if (p.life <= 0) { st.pearls.splice(i, 1); continue; }
          V.glow(g, p.x, p.y, 26 * p.life, p.hue, 90, 72, p.life * 0.75);
          g.fillStyle = U.hsl(p.hue, 40, 95, p.life);
          g.beginPath(); g.arc(p.x, p.y, 5.5 * p.life + 1.5, 0, TAU); g.fill();
        }
      });
    } else if (mode === 'rubato') {
      // S192 Rubato: Chopin nocturne breathing phrase vs strict metronome
      const phrase = [
        { m: 76, b: 60, w: 1.0 },
        { m: 79, b: 64, w: 1.45 }, // lingers expressively at apex!
        { m: 77, b: 65, w: 0.72 }, // catches back up
        { m: 76, b: 64, w: 0.85 },
        { m: 74, b: 62, w: 1.32 },
        { m: 72, b: 60, w: 0.78 },
        { m: 71, b: 59, w: 0.9 },
        { m: 72, b: 60, w: 1.15 },
      ];
      const st = { rubato: true, idx: 0, acc: 0, dur: 0.5, pend: 0, dots: [] };

      const fire = () => {
        const it = phrase[st.idx % phrase.length];
        st.dur = 0.52 * (st.rubato ? it.w : 1.0);
        AM.ep(A, it.m, { gain: 0.14, dur: st.dur * 1.7, bright: 2400, send: rev });
        AM.ep(A, it.b - 12, { gain: 0.09, dur: st.dur * 1.9, pan: -0.25, send: rev });
        st.dots.push({ idx: st.idx % phrase.length, m: it.m, w: st.rubato ? it.w : 1, life: 1 });
        st.idx = (st.idx + 1) % phrase.length;
      };

      AM.ui(ctx, {
        pills: [
          { id: 'rub', label: '自由速度 Rubato' },
          { id: 'str', label: '严格节拍 Strict' },
        ],
        onPick(id) { st.rubato = id === 'rub'; },
      });
      fire();

      ctx.onFrame((t, dt) => {
        st.acc += dt;
        if (st.acc >= st.dur) { st.acc = 0; fire(); }
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, st.rubato ? '#151226' : '#0f141e', '#05060b', cx, cy);

        // Breathing pendulum (smooth elastic swing vs rigid tick)
        const u = st.acc / Math.max(0.1, st.dur);
        const swing = st.rubato ? Math.sin((st.idx + U.easeInOut(u)) * Math.PI * 0.5) * 0.72 : Math.sin((st.idx + u) * Math.PI * 0.5) * 0.55;
        const pLen = r * 0.82;
        const bx = cx + Math.sin(swing) * pLen;
        const by = cy - r * 0.45 + Math.cos(swing) * pLen;

        g.strokeStyle = 'rgba(255,255,255,0.16)';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx, cy - r * 0.45); g.lineTo(bx, by); g.stroke();
        V.glow(g, bx, by, 44, st.rubato ? 42 : 200, 85, 70, 0.8);
        g.fillStyle = '#fff8ec';
        g.beginPath(); g.arc(bx, by, 7, 0, TAU); g.fill();

        // Elastic timeline dots
        const left = cx - Math.min(w * 0.34, 280);
        const span = Math.min(w * 0.68, 560);
        for (let i = st.dots.length - 1; i >= 0; i--) {
          const d = st.dots[i];
          d.life -= dt * 0.25;
          if (d.life <= 0) { st.dots.splice(i, 1); continue; }
          const x = left + (d.idx / 7) * span;
          const y = cy + r * 0.62 - (d.m - 72) * 8;
          V.ring(g, x, y, 8 + d.w * 10, U.hsl(st.rubato ? 42 : 200, 80, 74, 1), 1.6, d.life * 0.75);
        }
      });
    } else {
      // S193 Melisma: one radiant vocal syllable flowing through rapid ornate runs!
      const runs = [
        [69, 72, 74, 76, 74, 72, 69, 67, 69],
        [72, 76, 79, 81, 79, 76, 74, 72],
        [67, 69, 72, 74, 72, 69, 67, 64, 67],
      ];
      const st = { runIdx: 0, ribbon: [], curM: 69, activeRun: false };
      let vOsc = null, vGain = null, vFormant = null;
      if (A.ok) {
        vFormant = A.filter('bandpass', 1100, 2.2, null);
        const vLp = A.filter('lowpass', 2800, 0.8, null);
        vGain = A.gain(0.0001, A.out);
        vFormant.connect(vGain);
        vLp.connect(vGain);
        if (rev) vGain.connect(rev);
        vOsc = A.osc('sawtooth', A.mtof(69), { gain: 0.4, attack: 0.05, dest: vFormant });
        const vSub = A.osc('triangle', A.mtof(69), { gain: 0.6, attack: 0.05, dest: vLp });
        vOsc.sub = vSub;
        A.lfo(vOsc.osc.detune, 5.8, 16, 'sine');
      }

      const singRun = (idx) => {
        const seq = runs[idx % runs.length];
        st.activeRun = true;
        AM.ep(A, 57, { gain: 0.1, dur: 2.2, send: rev });
        AM.ep(A, 60, { when: 0.03, gain: 0.09, dur: 2.2, send: rev });
        AM.ep(A, 64, { when: 0.06, gain: 0.09, dur: 2.2, send: rev });
        if (A.ok && vGain) vGain.gain.setTargetAtTime(0.15, A.now(), 0.05);
        seq.forEach((m, i) => {
          ctx.after(i * 115, () => {
            st.curM = m;
            if (A.ok && vOsc) {
              const f = clampF(A.mtof(m));
              vOsc.osc.frequency.setTargetAtTime(f, A.now(), 0.025);
              vOsc.sub.osc.frequency.setTargetAtTime(f, A.now(), 0.025);
              vFormant.frequency.setTargetAtTime(clampF(800 + (m - 64) * 45), A.now(), 0.04);
            }
          });
        });
        ctx.after(seq.length * 115 + 320, () => {
          st.activeRun = false;
          if (A.ok && vGain) vGain.gain.setTargetAtTime(0.0001, A.now(), 0.14);
        });
      };

      singRun(0);
      ctx.every(2800, () => { st.runIdx++; singRun(st.runIdx); });
      ctx.on('down', () => { st.runIdx++; singRun(st.runIdx); });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy } = V.center(ctx);
        V.bg(g, w, h, '#1b1024', '#06050c', cx, cy);
        const prev = st.ribbon.length ? st.ribbon[st.ribbon.length - 1].m : st.curM;
        st.ribbon.push({ m: U.lerp(prev, st.curM, Math.min(1, dt * 16)), on: st.activeRun });
        if (st.ribbon.length > 150) st.ribbon.shift();

        const left = cx - Math.min(w * 0.34, 300);
        const right = cx + Math.min(w * 0.34, 300);
        const mapY = (m) => cy + (72 - m) * 14;

        g.save();
        g.lineCap = 'round';
        for (let i = 1; i < st.ribbon.length; i++) {
          const a = st.ribbon[i - 1], b = st.ribbon[i];
          if (!b.on) continue;
          const x0 = U.lerp(left, right, (i - 1) / 149);
          const x1 = U.lerp(left, right, i / 149);
          const u = i / st.ribbon.length;
          g.strokeStyle = U.hsl(320 + (b.m - 67) * 5, 90, 74, u * 0.95);
          g.lineWidth = 2 + u * 5;
          g.beginPath(); g.moveTo(x0, mapY(a.m)); g.lineTo(x1, mapY(b.m)); g.stroke();
        }
        g.restore();

        const head = st.ribbon[st.ribbon.length - 1];
        if (head && head.on) {
          const hy = mapY(head.m);
          V.glow(g, right, hy, 50, 336, 95, 72, 0.85);
          V.text(g, '啊~', right + 28, hy, { color: '#ffe8f4', font: '600 15px "Songti SC",serif' });
        }
      });
    }
  });

  /* ================================================================== */
  /* SCENE 6: am_edm_structure                                           */
  /* S194 蓄势段 | S195 爆发段 | S196 拆解段 | S197 休止与留白           */
  /* ================================================================== */
  scene('am_edm_structure', (ctx) => {
    const mode = ctx.params.mode || 'buildup';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;
    const rev = A.ok ? A.reverb(2.4, 2.4, 0.32) : null;

    if (mode === 'buildup') {
      // S194 Build-up: snare roll doubles 1/4 -> 1/8 -> 1/16 -> 1/32 + rising pitch & filter
      const st = { prog: 0, acc: 0, snareFlash: 0 };
      const pad = AM.pad(ctx, A, [57, 64, 69], { gain: 0.09, cutoff: 450, detune: 9, send: rev });

      ctx.onFrame((t, dt) => {
        const rate = ctx.pointer.down ? 0.25 : 0.16;
        st.prog += dt * rate;
        if (st.prog >= 1.12) st.prog = 0; // brief breath before cycling
        const p = U.clamp(st.prog, 0, 1);
        st.snareFlash *= Math.pow(0.02, dt);

        if (st.prog <= 1.0) {
          pad.setNotes([57 + p * 12, 64 + p * 12, 69 + p * 12], 0.08);
          pad.setFilter(380 + Math.pow(p, 2) * 5800, 0.08);
          pad.setGain(0.05 + p * 0.12, 0.08);

          const div = p < 0.35 ? 0.42 : p < 0.65 ? 0.21 : p < 0.86 ? 0.105 : 0.06;
          st.acc += dt;
          if (st.acc >= div) {
            st.acc = 0;
            st.snareFlash = 1;
            if (A.ok) A.snare({ freq: 1100 + p * 2600, dur: 0.11, gain: 0.14 + p * 0.24 });
          }
        } else {
          pad.setGain(0.0001, 0.04); // dramatic 1-beat breath cut
        }

        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, U.hsl(265 - p * 230, 55, 10 + p * 14, 1), '#04050a', cx, cy);

        // Accelerating converging rings
        for (let k = 0; k < 7; k++) {
          const phase = ((t * (0.7 + p * 3.5) + k / 7) % 1);
          const rr = (1 - phase) * r * 1.45;
          V.ring(g, cx, cy, rr, U.hsl(265 - p * 225, 88, 70, 1), 1.4 + p * 2, phase * (0.3 + p * 0.65));
        }
        V.glow(g, cx, cy, 45 + p * 110 + st.snareFlash * 40, 38, 95, 74, 0.25 + p * 0.7);
        const lbl = st.prog > 1 ? '…吸气!' : p < 0.35 ? '1/4 蓄势' : p < 0.65 ? '1/8 加密' : p < 0.86 ? '1/16 推高' : '1/32 临界!';
        V.text(g, lbl, cx, cy, { color: '#fff', font: '700 16px "PingFang SC",sans-serif' });
      });
    } else if (mode === 'drop') {
      // S195 Drop: 2.1s riser -> 0.35s breath -> MASSIVE DROP groove!
      const st = { stage: 'riser', tStage: 0, beat: 0, impact: 0, shockR: 0, beams: [] };
      const pad = AM.pad(ctx, A, [45, 52, 57, 60], { gain: 0.08, cutoff: 800, detune: 12, send: rev });

      const startCycle = () => {
        st.stage = 'riser';
        st.tStage = 0;
        st.beat = 0;
        pad.setNotes([57, 64, 69, 72], 0.1);
        pad.setFilter(600, 0.05);
        pad.setGain(0.09, 0.05);
      };

      const fireDrop = () => {
        st.stage = 'drop';
        st.tStage = 0;
        st.impact = 1;
        st.shockR = 10;
        ctx.shake(12, 340);
        ctx.flash('rgba(255,215,150,0.85)', 260, 0.65);
        ctx.haptic([45, 25, 65]);
        ctx.caption('DROP!', 1100);
        pad.setNotes([45, 52, 57, 64], 0.04);
        pad.setFilter(3200, 0.04);
        pad.setGain(0.17, 0.03);
        if (A.ok) {
          A.thump({ freq: 170, to: 38, dur: 0.45, gain: 0.62 });
          AM.bass(A, 33, { dur: 0.9, gain: 0.28, cutoff: 500 });
        }
        st.beams = Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * TAU, len: 1 }));
      };

      AM.ui(ctx, {
        pills: [{ id: 'go', label: '再来一次 Drop', momentary: true }],
        momentary: true,
        onPick: startCycle,
      });
      startCycle();
      ctx.on('down', startCycle);

      let acc = 0;
      ctx.onFrame((t, dt) => {
        st.tStage += dt;
        st.impact *= Math.pow(0.06, dt);
        st.shockR += dt * 780;

        if (st.stage === 'riser') {
          const p = U.clamp(st.tStage / 2.0, 0, 1);
          pad.setNotes([57 + p * 12, 64 + p * 12, 69 + p * 12, 72 + p * 12], 0.06);
          pad.setFilter(500 + p * 4600, 0.06);
          acc += dt;
          if (acc >= U.lerp(0.24, 0.075, p)) {
            acc = 0;
            if (A.ok) A.snare({ freq: 1400 + p * 2500, dur: 0.09, gain: 0.16 + p * 0.2 });
          }
          if (st.tStage >= 2.0) {
            st.stage = 'cut';
            st.tStage = 0;
            pad.setGain(0.0001, 0.02);
          }
        } else if (st.stage === 'cut') {
          if (st.tStage >= 0.36) fireDrop();
        } else {
          // Drop groove for 4.2s then loop cleanly
          acc += dt;
          if (acc >= 0.46) {
            acc = 0;
            st.beat++;
            st.impact = 0.72;
            const bassSeq = [33, 33, 36, 38, 33, 33, 40, 38];
            if (A.ok) {
              A.thump({ freq: 150, to: 40, dur: 0.34, gain: 0.55 });
              A.hat({ when: 0.23, gain: 0.12 });
            }
            AM.bass(A, bassSeq[st.beat % bassSeq.length], { dur: 0.4, gain: 0.24, cutoff: 480 });
            // Sidechain breathe
            pad.setGain(0.03, 0.02);
            ctx.after(110, () => { if (st.stage === 'drop') pad.setGain(0.16, 0.12); });
          }
          if (st.tStage >= 4.4) startCycle();
        }

        const { w, h, cx, cy, r } = V.center(ctx);
        const isDrop = st.stage === 'drop';
        const isCut = st.stage === 'cut';
        V.bg(g, w, h, isCut ? '#030306' : isDrop ? '#240f1a' : '#121026', '#040409', cx, cy);

        if (isDrop) {
          g.save();
          g.translate(cx, cy);
          st.beams.forEach((b, i) => {
            g.strokeStyle = U.hsl(340 + i * 6, 92, 68, 0.22 + st.impact * 0.5);
            g.lineWidth = 2 + st.impact * 5;
            g.beginPath();
            g.moveTo(Math.cos(b.a + t * 0.4) * 32, Math.sin(b.a + t * 0.4) * 32);
            g.lineTo(Math.cos(b.a + t * 0.4) * (r * 1.6), Math.sin(b.a + t * 0.4) * (r * 1.6));
            g.stroke();
          });
          g.restore();
          V.ring(g, cx, cy, st.shockR, '#ffe2aa', 3, Math.max(0, 1 - st.shockR / (Math.max(w, h) * 0.7)));
          V.glow(g, cx, cy, 90 + st.impact * 120, 345, 92, 64, 0.5 + st.impact * 0.45);
        } else if (st.stage === 'riser') {
          const p = U.clamp(st.tStage / 2.0, 0, 1);
          V.glow(g, cx, cy, 35 + p * 85, 250 - p * 200, 90, 68, 0.35 + p * 0.55);
          V.ring(g, cx, cy, (1 - p) * r * 1.1 + 18, '#ffdca8', 2, 0.5);
        } else {
          // Total stark silence cut!
          V.ring(g, cx, cy, 18, 'rgba(255,255,255,0.45)', 1.5, 1);
        }
      });
    } else if (mode === 'breakdown') {
      // S196 Breakdown: 4 toggleable musical rings; starts Full then strips to airy Breakdown!
      const layers = [
        { id: 'kick', name: '底鼓', on: true, hue: 14 },
        { id: 'bass', name: '贝斯', on: true, hue: 38 },
        { id: 'arp', name: '琶音', on: true, hue: 182 },
        { id: 'pad', name: '氛围铺底', on: true, hue: 256 },
      ];
      const st = { step: 0, pulses: [0, 0, 0, 0], isBreak: false };
      const pad = AM.pad(ctx, A, [48, 55, 60, 64], { gain: 0.1, cutoff: 1500, detune: 6, send: rev });

      const setMode = (brk) => {
        st.isBreak = brk;
        layers[0].on = !brk;
        layers[1].on = !brk;
        layers[2].on = true;
        layers[3].on = true;
        pad.setFilter(brk ? 2200 : 1400, 0.25);
        pad.setGain(brk ? 0.13 : 0.09, 0.2);
        if (brk) ctx.caption('拆解段 · 留出呼吸空间', 1500);
        if (ui) ui.setActive(brk ? 'brk' : 'full');
      };

      const ui = AM.ui(ctx, {
        pills: [
          { id: 'full', label: '全编配 Full' },
          { id: 'brk', label: '拆解段 Breakdown' },
        ],
        onPick(id) { setMode(id === 'brk'); },
      });

      const arpNotes = [60, 64, 67, 72, 67, 64, 62, 67];
      ctx.every(240, () => {
        const s = st.step % 8;
        if (layers[0].on && s % 2 === 0 && A.ok) { A.thump({ freq: 135, to: 42, dur: 0.25, gain: 0.42 }); st.pulses[0] = 1; }
        if (layers[1].on && s % 4 === 0) { AM.bass(A, s === 0 ? 36 : 41, { dur: 0.42, gain: 0.2 }); st.pulses[1] = 1; }
        if (layers[2].on) { AM.harp(A, arpNotes[s], { gain: st.isBreak ? 0.11 : 0.08, dur: st.isBreak ? 1.2 : 0.45, send: rev }); st.pulses[2] = 1; }
        if (layers[3].on && s === 0) st.pulses[3] = 0.8;
        st.step++;
      });
      // Auto demonstrate breakdown after 2.8s!
      ctx.after(2800, () => setMode(true));

      ctx.on('down', (p) => {
        const { cx, cy, r } = V.center(ctx);
        const d = Math.hypot(p.x - cx, p.y - cy);
        const idx = Math.floor((d / (r * 1.15)) * 4);
        if (idx >= 0 && idx < 4) {
          layers[idx].on = !layers[idx].on;
          pad.setGain(layers[3].on ? 0.12 : 0.0001, 0.15);
        } else {
          setMode(!st.isBreak);
        }
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, st.isBreak ? '#0a1426' : '#181122', '#04050a', cx, cy);

        layers.forEach((L, i) => {
          st.pulses[i] *= Math.pow(0.05, dt);
          const rad = r * (0.28 + i * 0.26) + st.pulses[i] * 10;
          V.ring(g, cx, cy, rad, U.hsl(L.hue, 84, 68, 1), L.on ? 2.5 + st.pulses[i] * 2 : 1, L.on ? 0.45 + st.pulses[i] * 0.5 : 0.12);
          V.text(g, L.name + (L.on ? '' : ' (休)'), cx + rad + 26, cy, {
            color: L.on ? U.hsl(L.hue, 80, 82, 0.85) : 'rgba(255,255,255,0.25)',
            align: 'left',
            font: '11px "PingFang SC",sans-serif',
          });
        });
      });
    } else {
      // S197 Rest / Silence: poignant piano motif suspended by profound ink-black silence!
      const seq = [
        { m: 64, d: 650 },
        { m: 67, d: 650 },
        { m: 71, d: 900 },
        { m: null, d: 2400 }, // THE REST!
        { m: 60, d: 1800, weighty: true }, // Weighty landing after silence
      ];
      const st = { idx: 0, inRest: false, rings: [], timer: 0, silenceHold: false, gen: 0 };

      const playItem = (gId) => {
        if (st.silenceHold || gId !== st.gen) return;
        const it = seq[st.idx % seq.length];
        if (it.m == null) {
          st.inRest = true;
          ctx.caption('…… 休止 · 留白 ……', 2000);
        } else {
          st.inRest = false;
          AM.ep(A, it.m, { gain: it.weighty ? 0.2 : 0.13, dur: it.weighty ? 3.2 : 1.5, bright: it.weighty ? 2600 : 2100, send: rev });
          if (it.weighty) AM.bass(A, 36, { dur: 2.8, gain: 0.22 });
          st.rings.push({ r: 14, maxR: it.weighty ? 360 : 210, alpha: it.weighty ? 0.95 : 0.6, hue: it.weighty ? 44 : 210, lw: it.weighty ? 3 : 1.6 });
        }
        st.idx = (st.idx + 1) % seq.length;
        ctx.after(it.d, () => playItem(gId));
      };
      playItem(++st.gen);

      ctx.on('down', () => {
        st.silenceHold = true;
        st.inRest = true;
        st.gen++;
        ctx.caption('按住留白……', 1200);
      });
      ctx.on('up', () => {
        st.silenceHold = false;
        st.inRest = false;
        const gId = ++st.gen;
        // Weighty return note immediately on release!
        AM.ep(A, 60, { gain: 0.22, dur: 3.4, bright: 2800, send: rev });
        AM.ep(A, 67, { when: 0.04, gain: 0.14, dur: 3.0, send: rev });
        AM.bass(A, 36, { dur: 3.0, gain: 0.25 });
        st.rings.push({ r: 16, maxR: 420, alpha: 1, hue: 44, lw: 3.5 });
        st.idx = 0;
        ctx.after(2000, () => playItem(gId));
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy } = V.center(ctx);
        V.bg(g, w, h, st.inRest ? '#030306' : '#0b0e1a', '#020205', cx, cy);

        for (let i = st.rings.length - 1; i >= 0; i--) {
          const rp = st.rings[i];
          rp.r += dt * (st.inRest ? 22 : 95);
          rp.alpha *= Math.pow(st.inRest ? 0.55 : 0.35, dt);
          V.ring(g, cx, cy, rp.r, U.hsl(rp.hue, 80, 76, 1), rp.lw, rp.alpha);
          if (rp.alpha < 0.008) st.rings.splice(i, 1);
        }

        // Tiny still breathing spark in the center during silence
        if (st.inRest) {
          const b = 0.25 + 0.15 * Math.sin(t * 2.2);
          V.glow(g, cx, cy, 32, 220, 40, 80, b);
          V.text(g, '𝄽', cx, cy, { color: `rgba(243,239,232,${b + 0.2})`, font: '36px serif' });
        }
      });
    }
  });

  /* ================================================================== */
  /* SCENE 7: am_space_fx                                                */
  /* S198 混响 | S199 卷积混响 | S200 延迟 | S209 闪烁混响 | S211 反向混响 */
  /* ================================================================== */
  scene('am_space_fx', (ctx) => {
    const mode = ctx.params.mode || 'reverb';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    const motif = [64, 67, 71, 74, 72, 67, 69, 64];
    const st = { wet: 0.72, delayTime: 0.34, feedback: 0.54, room: 'cathedral', step: 0, echoes: [], sparks: [], suction: 0 };

    // Build mode-specific DSP bus
    let dryBus = null, wetBus = null, convNode = null, delayL = null, delayR = null, fbL = null, fbR = null, revRev = null;
    if (A.ok) {
      dryBus = A.gain(0.85, A.out);
      if (mode === 'reverb') {
        wetBus = A.reverb(3.6, 2.2, st.wet, A.out);
      } else if (mode === 'conv_reverb') {
        convNode = AM.track(ctx, A.ctx.createConvolver());
        convNode.buffer = AM.roomIR(A.ctx, st.room);
        wetBus = A.gain(0.9, null);
        const convG = A.gain(0.9, A.out);
        wetBus.connect(convNode); convNode.connect(convG);
        wetBus.convOut = convG;
      } else if (mode === 'delay') {
        // Stereo ping-pong rhythmic delay
        wetBus = A.gain(1, null);
        delayL = AM.track(ctx, A.ctx.createDelay(2.0));
        delayR = AM.track(ctx, A.ctx.createDelay(2.0));
        fbL = A.gain(st.feedback, null);
        fbR = A.gain(st.feedback, null);
        const panL = A.pan(-0.78, A.out);
        const panR = A.pan(0.78, A.out);
        const dWetL = A.gain(0.75, panL);
        const dWetR = A.gain(0.75, panR);
        delayL.delayTime.value = st.delayTime;
        delayR.delayTime.value = st.delayTime * 1.5;
        wetBus.connect(delayL);
        delayL.connect(dWetL);
        delayL.connect(fbL); fbL.connect(delayR);
        delayR.connect(dWetR);
        delayR.connect(fbR); fbR.connect(delayL);
      } else if (mode === 'shimmer') {
        wetBus = A.reverb(4.8, 1.8, 0.78, A.out);
      } else if (mode === 'reverse_reverb') {
        revRev = A.reverb(1.5, 2.1, 0.95, A.out, true);
      }
    }

    const triggerNote = (midi, panVal = 0) => {
      const { cx, cy } = V.center(ctx);
      if (mode === 'reverse_reverb') {
        st.suction = 1;
        // 1) Fire reverse reverb pre-swell immediately -> sucks upward for 1.3s
        if (A.ok && revRev) {
          AM.ep(A, midi, { gain: 0.18, dur: 0.25, dest: revRev });
          A.click({ freq: 2200, dur: 0.08, gain: 0.14, dest: revRev });
        }
        // Spawn inward rushing mist particles
        for (let i = 0; i < 48; i++) {
          const a = Math.random() * TAU;
          const dist = U.rand(180, 380);
          st.sparks.push({
            x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist,
            tx: cx, ty: cy, life: 1.32, maxLife: 1.32, hue: 282 + U.rand(-20, 30),
          });
        }
        // 2) Crisp dry impact lands right as reverse swell peaks!
        ctx.after(1320, () => {
          AM.ep(A, midi, { gain: 0.2, dur: 1.4, bright: 3600, dest: dryBus });
          AM.bass(A, midi - 24, { dur: 0.9, gain: 0.18, dest: dryBus });
          if (A.ok) A.thump({ freq: 140, to: 44, dur: 0.28, gain: 0.34, dest: dryBus });
          st.echoes.push({ r: 12, alpha: 1, hue: 46, x: cx, y: cy });
        });
        return;
      }

      if (mode === 'conv_reverb') {
        // Crisp acoustic pluck + subtle clap transient to illuminate room IR clearly
        AM.harp(A, midi, { gain: 0.15, dur: 0.45, bright: 3800, dest: dryBus, send: st.room === 'dry' ? null : wetBus });
        if (A.ok) A.click({ freq: 2400, q: 1.2, dur: 0.018, gain: 0.22, dest: st.room === 'dry' ? dryBus : wetBus });
      } else if (mode === 'shimmer') {
        AM.ep(A, midi, { gain: 0.13, dur: 1.6, bright: 2600, pan: panVal, dest: dryBus, send: st.wet > 0.05 ? wetBus : null });
        if (st.wet > 0.05 && A.ok) {
          // Ascending +1 octave & +19 semitones celestial shimmer tail!
          AM.ep(A, midi + 12, { when: 0.22, attack: 0.45, gain: 0.09 * st.wet, dur: 2.6, pan: -0.5, bright: 4200, dest: wetBus });
          AM.ep(A, midi + 19, { when: 0.48, attack: 0.55, gain: 0.055 * st.wet, dur: 2.8, pan: 0.5, bright: 5200, dest: wetBus });
          for (let k = 0; k < 22; k++) {
            st.sparks.push({ x: cx + U.rand(-90, 90), y: cy + U.rand(-30, 50), vy: -U.rand(35, 95), vx: U.rand(-18, 18), life: 1, hue: 265 + U.rand(-40, 60) });
          }
        }
      } else {
        AM.harp(A, midi, { gain: 0.15, dur: mode === 'delay' ? 0.35 : 0.75, pan: panVal, dest: dryBus, send: wetBus });
      }

      if (mode === 'delay') {
        // Spawn discrete receding ping-pong echo orbs
        for (let k = 0; k < 6; k++) {
          ctx.after(k * st.delayTime * 1000, () => {
            const side = k % 2 === 0 ? -1 : 1;
            const amp = Math.pow(st.feedback, k);
            if (amp > 0.06) {
              st.echoes.push({
                x: cx + side * (k === 0 ? 0 : 120 * Math.pow(0.84, k)),
                y: cy - k * 22,
                r: 16 * Math.pow(0.85, k),
                alpha: amp,
                hue: 178 + k * 14,
                isDelay: true,
              });
            }
          });
        }
      } else {
        st.echoes.push({ x: cx, y: cy, r: 16, alpha: 0.9, hue: mode === 'shimmer' ? 286 : 196, tail: st.wet });
      }
    };

    // UI per spatial FX mode
    let ui = null;
    if (mode === 'reverb' || mode === 'shimmer') {
      ui = AM.ui(ctx, {
        pills: [
          { id: 'wet', label: mode === 'shimmer' ? '闪烁混响 Shimmer' : '大厅混响 Wet' },
          { id: 'dry', label: '干声 Dry' },
        ],
        slider: {
          label: '湿度',
          value: Math.round(st.wet * 100),
          onChange(v) {
            st.wet = v;
            if (A.ok && wetBus && wetBus.wetGain) wetBus.wetGain.gain.setTargetAtTime(v * 0.9, A.now(), 0.04);
            ui.setTag(Math.round(v * 100) + '%');
            ui.setActive(v > 0.1 ? 'wet' : 'dry');
          },
        },
        onPick(id) {
          const v = id === 'wet' ? 0.8 : 0;
          st.wet = v;
          if (A.ok && wetBus && wetBus.wetGain) wetBus.wetGain.gain.setTargetAtTime(v * 0.9, A.now(), 0.04);
          ui.setSlider(v);
        },
      });
    } else if (mode === 'conv_reverb') {
      const rooms = [
        { id: 'dry', label: '干声' },
        { id: 'wood', label: '小木屋' },
        { id: 'hall', label: '音乐厅' },
        { id: 'cathedral', label: '石砌教堂' },
        { id: 'tunnel', label: '地下隧道' },
      ];
      ui = AM.ui(ctx, {
        pills: rooms,
        active: 3,
        onPick(id) {
          st.room = id;
          if (A.ok && convNode && id !== 'dry') {
            convNode.buffer = AM.roomIR(A.ctx, id);
          }
          triggerNote(motif[st.step % motif.length]);
        },
      });
    } else if (mode === 'delay') {
      ui = AM.ui(ctx, {
        slider: {
          label: '延迟',
          value: 34,
          format: (val) => Math.round(120 + val * 6.5) + 'ms',
          onChange(v) {
            st.delayTime = 0.12 + v * 0.65;
            if (A.ok && delayL && delayR) {
              delayL.delayTime.setTargetAtTime(st.delayTime, A.now(), 0.05);
              delayR.delayTime.setTargetAtTime(st.delayTime * 1.45, A.now(), 0.05);
            }
            ui.setTag(Math.round(st.delayTime * 1000) + 'ms');
          },
        },
      });
    } else {
      AM.ui(ctx, {
        pills: [{ id: 'go', label: '触发反向吸入', momentary: true }],
        momentary: true,
        onPick: () => triggerNote(motif[st.step++ % motif.length]),
      });
    }

    // Auto play pleasing phrase
    triggerNote(motif[0]);
    const intervalMs = mode === 'reverse_reverb' ? 3000 : mode === 'shimmer' ? 2300 : mode === 'delay' ? 1900 : 1500;
    ctx.every(intervalMs, () => {
      st.step = (st.step + 1) % motif.length;
      triggerNote(motif[st.step], (st.step % 2 ? 0.35 : -0.35));
    });

    ctx.on('down', (p) => {
      const m = motif[Math.floor(U.clamp(1 - p.ny, 0, 0.99) * motif.length)];
      triggerNote(m, (p.nx - 0.5) * 1.4);
    });
    ctx.on('move', (p) => {
      if (!p.down) return;
      if (mode === 'reverb' || mode === 'shimmer') {
        st.wet = U.clamp(p.nx, 0, 1);
        if (A.ok && wetBus && wetBus.wetGain) wetBus.wetGain.gain.setTargetAtTime(st.wet * 0.9, A.now(), 0.04);
        ui && ui.setSlider(st.wet);
      } else if (mode === 'delay') {
        st.delayTime = U.lerp(0.12, 0.72, U.clamp(p.nx, 0, 1));
        st.feedback = U.lerp(0.2, 0.78, U.clamp(1 - p.ny, 0, 1));
        if (A.ok && delayL) {
          delayL.delayTime.setTargetAtTime(st.delayTime, A.now(), 0.04);
          delayR.delayTime.setTargetAtTime(st.delayTime * 1.45, A.now(), 0.04);
          fbL.gain.setTargetAtTime(st.feedback, A.now(), 0.04);
          fbR.gain.setTargetAtTime(st.feedback, A.now(), 0.04);
        }
        ui && ui.setSlider((st.delayTime - 0.12) / 0.65);
      }
    });

    ctx.onFrame((t, dt) => {
      const { w, h, cx, cy, r } = V.center(ctx);
      const bgHue = mode === 'shimmer' ? 275 : mode === 'reverse_reverb' ? 295 : mode === 'delay' ? 186 : 212;
      V.bg(g, w, h, U.hsl(bgHue, 34, 11, 1), '#04050b', cx, cy);

      // Architectural wireframe for Convolution Reverb
      if (mode === 'conv_reverb') {
        const dims = { dry: [0.3, 0.3], wood: [0.65, 0.55], hall: [1.05, 0.8], cathedral: [1.3, 1.15], tunnel: [1.45, 0.48] }[st.room];
        const rw = r * dims[0] * 1.4, rh = r * dims[1] * 1.2;
        g.strokeStyle = 'rgba(170,220,255,0.28)';
        g.lineWidth = 1.4;
        g.strokeRect(cx - rw, cy - rh, rw * 2, rh * 2);
        g.strokeStyle = 'rgba(170,220,255,0.12)';
        g.strokeRect(cx - rw * 0.65, cy - rh * 0.65, rw * 1.3, rh * 1.3);
        // Perspective corner rails
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
          g.beginPath();
          g.moveTo(cx + sx * rw, cy + sy * rh);
          g.lineTo(cx + sx * rw * 0.65, cy + sy * rh * 0.65);
          g.stroke();
        });
      }

      // Echoes / ripples
      for (let i = st.echoes.length - 1; i >= 0; i--) {
        const e = st.echoes[i];
        if (e.isDelay) {
          e.alpha -= dt * 0.52;
          if (e.alpha <= 0) { st.echoes.splice(i, 1); continue; }
          V.glow(g, e.x, e.y, e.r * 2.8, e.hue, 88, 68, e.alpha * 0.8);
          V.ring(g, e.x, e.y, e.r, U.hsl(e.hue, 90, 80, 1), 1.6, e.alpha);
        } else {
          const decay = U.lerp(0.04, 0.42, e.tail ?? 0.6);
          e.r += dt * (85 + (e.tail ?? 0.6) * 85);
          e.alpha *= Math.pow(decay, dt);
          if (e.alpha < 0.008) { st.echoes.splice(i, 1); continue; }
          V.ring(g, e.x, e.y, e.r, U.hsl(e.hue, 84, 72, 1), 1.8, e.alpha);
          V.glow(g, e.x, e.y, e.r * 0.4, e.hue, 70, 62, e.alpha * 0.16);
        }
      }

      // Shimmer ascending stars OR Reverse Reverb inward suction sparks
      for (let i = st.sparks.length - 1; i >= 0; i--) {
        const sp = st.sparks[i];
        if (mode === 'reverse_reverb') {
          sp.life -= dt;
          if (sp.life <= 0) { st.sparks.splice(i, 1); continue; }
          const u = 1 - sp.life / sp.maxLife;
          const ease = u * u * u;
          const x = U.lerp(sp.x, sp.tx, ease);
          const y = U.lerp(sp.y, sp.ty, ease);
          V.glow(g, x, y, 10 + ease * 14, sp.hue, 90, 74, 0.25 + ease * 0.7);
        } else {
          sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt * 0.35;
          if (sp.life <= 0) { st.sparks.splice(i, 1); continue; }
          V.glow(g, sp.x, sp.y, 16 * sp.life, sp.hue, 92, 78, sp.life * 0.65);
        }
      }
    });
  });

  /* ================================================================== */
  /* SCENE 8: am_mod_fx                                                  */
  /* S201 合唱效果 | S202 移相效果 | S203 镶边效果                        */
  /* ================================================================== */
  scene('am_mod_fx', (ctx) => {
    const mode = ctx.params.mode || 'chorus';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    const st = { wet: 0.85, rate: mode === 'phaser' ? 0.45 : mode === 'flanger' ? 0.32 : 0.7, depth: 0.75, step: 0 };

    // Build genuine WebAudio Chorus / 4-stage Allpass Phaser / Comb Flanger!
    let srcBus = null, dryG = null, wetG = null, lfos = [], apFilters = [], flDelay = null;
    if (A.ok) {
      const ac = A.ctx;
      srcBus = A.gain(1, null);
      dryG = A.gain(0.75, A.out);
      wetG = A.gain(st.wet * 0.85, A.out);
      srcBus.connect(dryG);

      if (mode === 'chorus') {
        // 3 stereo modulated short delays (16ms, 23ms, 31ms)
        const cfg = [
          { base: 0.016, rate: 0.65, depth: 0.0032, pan: -0.75 },
          { base: 0.024, rate: 0.92, depth: 0.0038, pan: 0.75 },
          { base: 0.031, rate: 0.51, depth: 0.0028, pan: 0.0 },
        ];
        cfg.forEach((c) => {
          const d = AM.track(ctx, ac.createDelay(0.1));
          d.delayTime.value = c.base;
          const p = A.pan(c.pan, wetG);
          srcBus.connect(d); d.connect(p);
          lfos.push(A.lfo(d.delayTime, c.rate, c.depth, 'sine'));
        });
      } else if (mode === 'phaser') {
        // 4-stage cascaded allpass filters swept by sine LFO
        let prev = srcBus;
        for (let i = 0; i < 4; i++) {
          const ap = A.filter('allpass', 700 + i * 260, 1.4, null);
          prev.connect(ap);
          prev = ap;
          apFilters.push(ap);
          lfos.push(A.lfo(ap.frequency, st.rate, 480 + i * 140, 'sine'));
        }
        const fb = A.gain(0.42, null);
        prev.connect(fb); fb.connect(apFilters[0]);
        prev.connect(wetG);
      } else {
        // Flanger: ultra-short 1.5ms..8.5ms comb delay with metallic feedback!
        flDelay = AM.track(ctx, ac.createDelay(0.05));
        flDelay.delayTime.value = 0.0045;
        const fb = A.gain(0.72, null);
        srcBus.connect(flDelay);
        flDelay.connect(fb); fb.connect(flDelay);
        flDelay.connect(wetG);
        lfos.push(A.lfo(flDelay.delayTime, st.rate, 0.0032, 'sine'));
      }
    }

    // Rich harmonic musical source so modulation is unmistakably vivid
    const padChords = [
      [48, 55, 60, 64, 67],
      [45, 52, 57, 60, 64],
      [53, 57, 60, 64, 69],
      [55, 59, 62, 67, 71],
    ];
    const pad = AM.pad(ctx, A, padChords[0], {
      gain: mode === 'chorus' ? 0.08 : 0.13,
      cutoff: mode === 'chorus' ? 2200 : 4200,
      detune: mode === 'chorus' ? 1.5 : 5,
      typeA: 'sawtooth',
      typeB: 'sawtooth',
      dest: srcBus || A.out,
    });

    const arpSeq = [60, 64, 67, 71, 67, 64, 60, 62];
    ctx.every(mode === 'chorus' ? 420 : 2400, () => {
      if (mode === 'chorus') {
        AM.ep(A, arpSeq[st.step % arpSeq.length], { gain: 0.11, dur: 0.9, bright: 3200, dest: srcBus || A.out });
        if (st.step % 8 === 0) pad.setNotes(padChords[(st.step / 8) % padChords.length], 0.2);
      } else {
        pad.setNotes(padChords[st.step % padChords.length], 0.25);
        AM.harp(A, padChords[st.step % padChords.length][3] + 12, { gain: 0.08, dur: 1.6, dest: srcBus || A.out });
      }
      st.step++;
    });

    const ui = AM.ui(ctx, {
      pills: [
        { id: 'on', label: mode === 'chorus' ? '合唱 Chorus' : mode === 'phaser' ? '移相 Phaser' : '镶边 Flanger' },
        { id: 'off', label: '旁通 Dry' },
      ],
      slider: {
        label: '深度',
        value: 85,
        onChange(v) {
          st.wet = v;
          if (A.ok && wetG) wetG.gain.setTargetAtTime(v * 0.88, A.now(), 0.04);
          ui.setTag(Math.round(v * 100) + '%');
          ui.setActive(v > 0.1 ? 'on' : 'off');
        },
      },
      onPick(id) {
        st.wet = id === 'on' ? 0.88 : 0;
        if (A.ok && wetG) wetG.gain.setTargetAtTime(st.wet * 0.88, A.now(), 0.04);
        ui.setSlider(st.wet);
      },
    });

    ctx.on('move', (p) => {
      if (!p.down) return;
      if (mode === 'chorus') {
        st.wet = U.clamp(p.nx, 0, 1);
        if (A.ok && wetG) wetG.gain.setTargetAtTime(st.wet * 0.88, A.now(), 0.04);
        ui.setSlider(st.wet);
      } else if (mode === 'phaser') {
        st.rate = U.lerp(0.12, 2.2, U.clamp(p.nx, 0, 1));
        lfos.forEach((l) => l.osc.frequency.setTargetAtTime(st.rate, A.now(), 0.05));
      } else if (mode === 'flanger' && A.ok && flDelay) {
        // Manual jet-flange comb sweep!
        const ms = U.lerp(0.001, 0.009, U.clamp(p.nx, 0, 1));
        flDelay.delayTime.setTargetAtTime(ms, A.now(), 0.02);
      }
    });

    ctx.onFrame((t) => {
      const { w, h, cx, cy, r } = V.center(ctx);
      const hue = mode === 'chorus' ? 210 : mode === 'phaser' ? 286 : 184;
      V.bg(g, w, h, U.hsl(hue, 36, 11, 1), '#04050b', cx, cy);

      if (mode === 'chorus') {
        // Single line blooming into 4 shimmering stereo silk waves
        const voices = 4;
        const left = Math.max(50, cx - r * 1.45), right = Math.min(w - 50, cx + r * 1.45);
        for (let v = 0; v < voices; v++) {
          const spread = (v - 1.5) * 34 * st.wet;
          const phase = v * 0.9 * st.wet;
          g.beginPath();
          for (let i = 0; i <= 120; i++) {
            const u = i / 120;
            const x = U.lerp(left, right, u);
            const env = Math.sin(u * Math.PI);
            const y = cy + spread * env + Math.sin(u * 12 - t * (2.6 + v * 0.35) + phase) * (24 + v * 4) * env;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(195 + v * 28, 86, 72, v === 0 ? 0.9 : 0.15 + st.wet * 0.65);
          g.lineWidth = v === 0 ? 2.8 : 2.0;
          g.stroke();
        }
      } else if (mode === 'phaser') {
        // Rotating psychedelic spectral phase-notch rings
        const sweep = t * st.rate * TAU;
        for (let k = 0; k < 6; k++) {
          const rad = r * (0.28 + k * 0.15);
          const notchA = sweep + k * 0.65;
          g.save();
          g.strokeStyle = U.hsl((265 + k * 24 + Math.sin(sweep) * 35) % 360, 86, 68, 0.22 + st.wet * 0.55);
          g.lineWidth = 2.4;
          g.beginPath();
          g.arc(cx, cy, rad, notchA + 0.35 * st.wet, notchA + TAU - 0.35 * st.wet);
          g.stroke();
          g.restore();
        }
        V.glow(g, cx, cy, 70, 290, 90, 68, 0.3 + st.wet * 0.45);
      } else {
        // Flanger metallic harmonic comb-filter teeth sweeping across spectrum
        const sweep = ctx.pointer.down ? ctx.pointer.nx : (0.5 + 0.5 * Math.sin(t * st.rate * TAU));
        const teeth = 28;
        const left = Math.max(60, cx - r * 1.4), right = Math.min(w - 60, cx + r * 1.4);
        const spacing = U.lerp(1.4, 5.2, sweep);
        for (let i = 0; i < teeth; i++) {
          const u = i / (teeth - 1);
          const x = U.lerp(left, right, u);
          const comb = 0.5 + 0.5 * Math.cos(u * TAU * spacing);
          const barH = 18 + Math.pow(comb, 2) * r * (0.3 + st.wet * 0.72);
          const grad = g.createLinearGradient(x, cy - barH, x, cy + barH);
          grad.addColorStop(0, U.hsl(186, 90, 80, 0));
          grad.addColorStop(0.5, U.hsl(186 + comb * 40, 88, 72, 0.25 + st.wet * 0.68));
          grad.addColorStop(1, U.hsl(186, 90, 80, 0));
          g.fillStyle = grad;
          g.fillRect(x - 4, cy - barH, 8, barH * 2);
        }
      }
    });
  });

  /* ================================================================== */
  /* SCENE 9: am_color_fx                                                */
  /* S204 谐波饱和 | S205 磁带饱和 | S206 侧链泵动 | S207 立体声扩展      */
  /* ================================================================== */
  scene('am_color_fx', (ctx) => {
    const mode = ctx.params.mode || 'saturation';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    if (mode === 'saturation' || mode === 'tape') {
      const st = { drive: mode === 'tape' ? 0.72 : 0.62, on: true, step: 0, reelA: 0 };
      let shaper = null, preG = null, postG = null, toneLp = null, hiss = null;
      const rev = A.ok ? A.reverb(1.8, 2.5, 0.22) : null;

      if (A.ok) {
        preG = A.gain(1 + st.drive * 3.5, null);
        shaper = AM.track(ctx, A.ctx.createWaveShaper());
        shaper.curve = AM.clipCurve(1 + st.drive * 4.5, mode === 'tape' ? 0.14 : 0.05);
        shaper.oversample = '2x';
        toneLp = A.filter('lowpass', mode === 'tape' ? 5400 : 11000, 0.7, null);
        postG = A.gain(0.55, A.out);
        preG.connect(shaper); shaper.connect(toneLp); toneLp.connect(postG);
        if (rev) postG.connect(rev);

        if (mode === 'tape') {
          hiss = A.noise('pink', { filter: 'bandpass', freq: 5800, q: 0.6, gain: 0.018 * st.drive });
        }
      }

      const wowLfos = [];
      const updateDrive = (v) => {
        st.drive = U.clamp(v, 0, 1);
        if (!A.ok || !shaper) return;
        const d = st.on ? st.drive : 0;
        preG.gain.setTargetAtTime(1 + d * 3.8, A.now(), 0.04);
        shaper.curve = AM.clipCurve(0.8 + d * 5.2, mode === 'tape' ? 0.16 : 0.04);
        postG.gain.setTargetAtTime(0.72 / (1 + d * 0.55), A.now(), 0.04);
        toneLp.frequency.setTargetAtTime(mode === 'tape' ? U.lerp(14000, 3800, d) : U.lerp(16000, 7200, d), A.now(), 0.05);
        if (hiss) hiss.gain.gain.setTargetAtTime(0.022 * d, A.now(), 0.05);
        wowLfos.forEach((l) => l.gain.gain.setTargetAtTime(11 * d, A.now(), 0.05));
      };

      const chords = [[48, 60, 64, 67], [45, 57, 60, 64], [53, 60, 64, 69], [55, 59, 62, 67]];
      const pad = AM.pad(ctx, A, chords[0], { gain: 0.14, cutoff: 1900, detune: 5, dest: preG || A.out });
      if (mode === 'tape' && A.ok) {
        // Gentle analog wow/flutter pitch wobble scaled by tape drive
        pad.voices.forEach((v) => { wowLfos.push(A.lfo(v.oA.osc.detune, 0.62, 11 * st.drive, 'sine')); });
      }
      ctx.every(1400, () => {
        const ch = chords[st.step % 4];
        pad.setNotes(ch, 0.14);
        AM.ep(A, ch[2], { gain: 0.16, dur: 1.2, dest: preG || A.out });
        AM.bass(A, ch[0] - 12, { dur: 0.9, gain: 0.24, dest: preG || A.out });
        st.step++;
      });

      const ui = AM.ui(ctx, {
        pills: [
          { id: 'on', label: mode === 'tape' ? '复古磁带 Tape' : '谐波饱和 Drive' },
          { id: 'off', label: '数字原声 Clean' },
        ],
        slider: {
          label: mode === 'tape' ? '磁带味' : '饱和度',
          value: Math.round(st.drive * 100),
          onChange(v) { st.on = v > 0.05; updateDrive(v); ui.setTag(Math.round(v * 100) + '%'); ui.setActive(st.on ? 'on' : 'off'); },
        },
        onPick(id) {
          st.on = id === 'on';
          updateDrive(st.on ? Math.max(0.68, st.drive) : 0);
          ui.setSlider(st.on ? Math.max(0.68, st.drive) : 0);
        },
      });
      ctx.on('move', (p) => {
        if (!p.down) return;
        st.on = true;
        updateDrive(U.clamp(p.nx, 0, 1));
        ui.setSlider(st.drive);
        ui.setActive(st.drive > 0.05 ? 'on' : 'off');
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        const d = st.on ? st.drive : 0;
        V.bg(g, w, h, U.hsl(26 + (1 - d) * 185, 36, 10 + d * 6, 1), '#05050a', cx, cy);

        if (mode === 'tape') {
          // Vintage spinning reel-to-reel tape machine
          st.reelA += dt * (1.5 + 0.15 * Math.sin(t * 3.8 * d));
          const sep = Math.min(w * 0.17, 130);
          const rr = Math.min(r * 0.48, 86);
          [cx - sep, cx + sep].forEach((rx) => {
            V.glow(g, rx, cy - 12, rr * 1.4, 32, 75, 58, 0.16 + d * 0.34);
            V.ring(g, rx, cy - 12, rr, U.hsl(34, 65, 68, 1), 2.5, 0.65);
            V.ring(g, rx, cy - 12, rr * 0.62, U.hsl(28, 40, 42, 1), rr * 0.32, 0.5);
            for (let s = 0; s < 3; s++) {
              const a = st.reelA + (s * TAU) / 3;
              g.strokeStyle = 'rgba(246,225,174,0.65)';
              g.lineWidth = 3;
              g.beginPath();
              g.moveTo(rx + Math.cos(a) * 14, cy - 12 + Math.sin(a) * 14);
              g.lineTo(rx + Math.cos(a) * (rr - 6), cy - 12 + Math.sin(a) * (rr - 6));
              g.stroke();
            }
          });
          // Tape ribbon spanning below reels
          g.strokeStyle = U.hsl(32, 78, 65, 0.55 + d * 0.35);
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(cx - sep - rr * 0.6, cy - 12 + rr * 0.8);
          g.lineTo(cx - sep * 0.4, cy + rr * 1.15);
          g.lineTo(cx + sep * 0.4, cy + rr * 1.15);
          g.lineTo(cx + sep + rr * 0.6, cy - 12 + rr * 0.8);
          g.stroke();
          V.text(g, d > 0.1 ? 'ANALOG TAPE · 柔润压缩 + 暖色失真' : 'DIGITAL CLEAN · 线性无染色', cx, cy + rr * 1.48, { color: 'rgba(246,225,174,0.82)' });
        } else {
          // Live soft-clipping transfer curve + glowing harmonic overtone bars
          const left = cx - r * 1.2, right = cx + r * 1.2;
          // Sine wave bending into warm saturated harmonics
          g.beginPath();
          const k = 1 + d * 5.2;
          const norm = Math.tanh(k);
          for (let i = 0; i <= 160; i++) {
            const u = i / 160;
            const x = U.lerp(left, right, u);
            const raw = Math.sin(u * TAU * 2.5 - t * 3.4);
            const yVal = Math.tanh(raw * k) / norm;
            const y = cy - 28 - yVal * (r * 0.42);
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(U.lerp(205, 24, d), 92, 68, 0.92);
          g.lineWidth = 3.2;
          g.stroke();

          // Harmonic overtone bars (1st, 2nd, 3rd, 4th, 5th) lighting up as drive rises
          const harms = [1, 0.12 + d * 0.45, 0.04 + d * 0.72, 0.02 + d * 0.34, 0.01 + d * 0.48];
          harms.forEach((amp, idx) => {
            const bx = cx + (idx - 2) * 52;
            const bh = amp * 82;
            g.fillStyle = U.hsl(36 - idx * 6, 88, 65, 0.25 + amp * 0.7);
            g.fillRect(bx - 12, cy + r * 0.82 - bh, 24, bh);
            V.text(g, (idx + 1) + 'x', bx, cy + r * 0.82 + 16, { color: 'rgba(243,239,232,0.68)', font: '11px monospace' });
          });
        }
      });
    } else if (mode === 'sidechain') {
      // S206 Sidechain Pumping: 124 BPM kick ducks lush supersaw pad!
      const st = { depth: 0.92, env: 1, beat: 0, wave: [] };
      const rev = A.ok ? A.reverb(2.4, 2.2, 0.28) : null;
      const duckG = A.ok ? A.gain(0.24, A.out) : null;
      if (A.ok && rev && duckG) duckG.connect(rev);

      const chords = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]];
      const pad = AM.pad(ctx, A, chords[0], { gain: 0.2, cutoff: 2600, detune: 11, dest: duckG || A.out });

      const kick = () => {
        if (st.beat % 4 === 0) pad.setNotes(chords[(st.beat / 4) % 4], 0.08);
        if (A.ok) {
          A.thump({ freq: 160, to: 42, dur: 0.32, gain: 0.56 });
          A.hat({ when: 0.24, gain: 0.1 });
          if (duckG) {
            const now = A.now();
            const floor = Math.max(0.015, 0.24 * (1 - st.depth * 0.92));
            duckG.gain.cancelScheduledValues(now);
            duckG.gain.setValueAtTime(floor, now);
            duckG.gain.exponentialRampToValueAtTime(0.24, now + 0.38);
          }
        }
        st.env = 1 - st.depth * 0.9;
        st.beat++;
      };

      const ui = AM.ui(ctx, {
        pills: [{ id: 'on', label: '侧链泵动 ON' }, { id: 'off', label: '无侧链 OFF' }],
        slider: {
          label: '泵动',
          value: 92,
          onChange(v) { st.depth = v; ui.setTag(Math.round(v * 100) + '%'); ui.setActive(v > 0.1 ? 'on' : 'off'); },
        },
        onPick(id) { st.depth = id === 'on' ? 0.92 : 0; ui.setSlider(st.depth); },
      });
      kick();
      ctx.every(484, kick); // 124 BPM
      ctx.on('move', (p) => { if (p.down) { st.depth = U.clamp(p.nx, 0, 1); ui.setSlider(st.depth); ui.setActive(st.depth > 0.1 ? 'on' : 'off'); } });

      ctx.onFrame((t, dt) => {
        st.env = U.lerp(st.env, 1, Math.min(1, dt * 6.2));
        st.wave.push(st.env);
        if (st.wave.length > 160) st.wave.shift();

        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, '#170c22', '#05040a', cx, cy);

        // Breathing luminous lung rings contracting on kick & swelling back up!
        const rad = r * (0.28 + st.env * 0.62);
        V.glow(g, cx, cy, rad * 1.9, 322, 92, 62, 0.25 + st.env * 0.55);
        for (let k = 0; k < 4; k++) {
          V.ring(g, cx, cy, rad * (0.55 + k * 0.22), U.hsl(322 + k * 14, 88, 70, 1), 2.2, 0.2 + st.env * 0.55);
        }

        // Gain-envelope pumping curve below
        const left = cx - r * 1.25, right = cx + r * 1.25, baseY = cy + r * 0.95;
        g.beginPath();
        for (let i = 0; i < st.wave.length; i++) {
          const x = U.lerp(left, right, i / 159);
          const y = baseY - st.wave[i] * 56;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = 'rgba(255,168,218,0.85)';
        g.lineWidth = 2.4;
        g.stroke();
      });
    } else {
      // S207 Stereo Widening: real L/R Haas + stereo spread modulation from Mono (0) to Wide (1)
      const st = { width: 0.85, step: 0, dots: [] };
      const rev = A.ok ? A.reverb(2.2, 2.5, 0.25) : null;
      let panL = null, panR = null, haasR = null;
      if (A.ok) {
        panL = A.pan(-st.width, A.out);
        panR = A.pan(st.width, A.out);
        haasR = AM.track(ctx, A.ctx.createDelay(0.05));
        haasR.delayTime.value = 0.014 * st.width;
        haasR.connect(panR);
      }

      const setWidth = (wVal) => {
        st.width = U.clamp(wVal, 0, 1);
        if (A.ok && panL && panR) {
          if (panL.pan) panL.pan.setTargetAtTime(-st.width, A.now(), 0.04);
          if (panR.pan) panR.pan.setTargetAtTime(st.width, A.now(), 0.04);
          haasR.delayTime.setTargetAtTime(0.0001 + st.width * 0.018, A.now(), 0.04);
        }
      };

      const notes = [60, 64, 67, 71, 74, 71, 67, 64];
      const padL = AM.pad(ctx, A, [48, 60, 67], { gain: 0.08, cutoff: 1800, detune: 4, dest: panL || A.out });
      const padR = AM.pad(ctx, A, [48, 64, 71], { gain: 0.08, cutoff: 1950, detune: 9, dest: haasR || A.out });

      ctx.every(380, () => {
        const m = notes[st.step % notes.length];
        const side = st.step % 2 === 0 ? -1 : 1;
        AM.ep(A, m, { gain: 0.12, dur: 0.85, pan: side * st.width, send: rev });
        st.dots.push({ side, y: (67 - m) * 14, life: 1, hue: side < 0 ? 192 : 38 });
        st.step++;
      });

      const ui = AM.ui(ctx, {
        pills: [{ id: 'mono', label: '单声道 Mono' }, { id: 'wide', label: '宽阔立体声 Wide' }],
        active: 1,
        slider: {
          label: '宽度',
          value: 85,
          onChange(v) { setWidth(v); ui.setTag(Math.round(v * 100) + '%'); ui.setActive(v > 0.25 ? 'wide' : 'mono'); },
        },
        onPick(id) {
          const v = id === 'wide' ? 0.95 : 0;
          setWidth(v); ui.setSlider(v);
        },
      });
      ctx.on('move', (p) => { if (p.down) { setWidth(U.clamp(p.nx, 0, 1)); ui.setSlider(st.width); ui.setActive(st.width > 0.25 ? 'wide' : 'mono'); } });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, '#091522', '#04050b', cx, cy);

        // Stereo panorama arc & vectorscope
        const span = r * 1.45 * st.width;
        V.glow(g, cx - span, cy, 55 + st.width * 45, 192, 86, 65, 0.22 + st.width * 0.45);
        V.glow(g, cx + span, cy, 55 + st.width * 45, 38, 86, 65, 0.22 + st.width * 0.45);

        g.save();
        g.strokeStyle = 'rgba(255,255,255,0.14)';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx - r * 1.5, cy); g.lineTo(cx + r * 1.5, cy); g.stroke();
        // Animated Lissajous stereo field ellipse
        g.beginPath();
        for (let i = 0; i <= 120; i++) {
          const a = (i / 120) * TAU;
          const x = cx + Math.sin(a * 2 + t * 2.2) * (10 + span * 0.92);
          const y = cy + Math.cos(a * 3 - t * 1.7) * (r * 0.55);
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = U.hsl(U.lerp(42, 192, st.width), 82, 72, 0.65);
        g.lineWidth = 2;
        g.stroke();
        g.restore();

        for (let i = st.dots.length - 1; i >= 0; i--) {
          const d = st.dots[i];
          d.life -= dt * 0.7;
          if (d.life <= 0) { st.dots.splice(i, 1); continue; }
          const x = cx + d.side * span * (0.6 + (1 - d.life) * 0.45);
          V.glow(g, x, cy + d.y, 24 * d.life, d.hue, 90, 74, d.life * 0.85);
        }
        V.text(g, 'L', cx - r * 1.55, cy, { color: 'rgba(130,220,255,0.75)' });
        V.text(g, 'R', cx + r * 1.55, cy, { color: 'rgba(255,212,140,0.75)' });
      });
    }
  });

  /* ================================================================== */
  /* SCENE 10: am_granular_riser                                         */
  /* S208 颗粒合成 | S210 上升音效                                       */
  /* ================================================================== */
  scene('am_granular_riser', (ctx) => {
    const mode = ctx.params.mode || 'granular';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    if (mode === 'granular') {
      const rev = A.ok ? A.reverb(3.2, 2.1, 0.42) : null;
      const gBuf = A.ok ? AM.grainBuf(A.ctx) : null;
      const st = { pos: 0.4, pitch: 1.0, freeze: false, grains: [] };

      const spawnGrain = () => {
        if (!A.ok || !gBuf) return;
        const ac = A.ctx;
        const now = ac.currentTime;
        const dur = U.rand(0.055, 0.13);
        const offset = U.clamp(st.pos * (gBuf.duration - 0.25) + U.rand(-0.08, 0.08), 0, gBuf.duration - dur - 0.02);
        const rate = U.clamp(st.pitch * U.pick([0.5, 1, 1, 1.5, 2]) * U.rand(0.985, 1.015), 0.35, 3.0);

        const src = ac.createBufferSource();
        src.buffer = gBuf;
        src.playbackRate.setValueAtTime(rate, now);

        const env = ac.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.065, now + dur * 0.45);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
        const pVal = U.rand(-0.85, 0.85);
        src.connect(env);
        if (pan) {
          pan.pan.setValueAtTime(pVal, now);
          env.connect(pan); pan.connect(A.out); if (rev) pan.connect(rev);
        } else {
          env.connect(A.out); if (rev) env.connect(rev);
        }
        src.start(now, offset, dur + 0.02);

        const { cx, cy, r } = V.center(ctx);
        st.grains.push({
          x: cx + (st.pos - 0.5) * r * 2.2 + U.rand(-45, 45),
          y: cy + (1 - st.pitch / 1.5) * r * 0.9 + U.rand(-55, 55),
          vx: U.rand(-22, 22), vy: U.rand(-28, -6),
          rad: U.rand(4, 14), life: 1, hue: 175 + rate * 62,
        });
      };

      ctx.every(58, spawnGrain);
      ctx.on('move', (p) => {
        st.pos = U.clamp(p.nx, 0.05, 0.95);
        st.pitch = U.lerp(0.65, 1.55, U.clamp(1 - p.ny, 0, 1));
      });
      ctx.on('down', () => { st.freeze = true; });
      ctx.on('up', () => { st.freeze = false; });

      ctx.onFrame((t, dt) => {
        if (!ctx.pointer.moved && !st.freeze) {
          st.pos = 0.5 + 0.34 * Math.sin(t * 0.32);
        }
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, '#091624', '#04050b', cx, cy);

        // Background source waveform ribbon
        const left = cx - r * 1.35, right = cx + r * 1.35;
        g.strokeStyle = 'rgba(140,220,255,0.14)';
        g.lineWidth = 1.5;
        g.beginPath();
        for (let i = 0; i <= 120; i++) {
          const u = i / 120;
          const x = U.lerp(left, right, u);
          const y = cy + Math.sin(u * 26) * Math.sin(u * Math.PI) * 34;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();

        // Playhead scrub bar
        const px = U.lerp(left, right, st.pos);
        g.strokeStyle = st.freeze ? 'rgba(255,225,155,0.8)' : 'rgba(140,235,255,0.45)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(px, cy - r * 0.8); g.lineTo(px, cy + r * 0.8); g.stroke();

        // Floating micro-grain cloud
        for (let i = st.grains.length - 1; i >= 0; i--) {
          const gr = st.grains[i];
          gr.x += gr.vx * dt; gr.y += gr.vy * dt; gr.life -= dt * (st.freeze ? 0.32 : 0.65);
          if (gr.life <= 0) { st.grains.splice(i, 1); continue; }
          V.glow(g, gr.x, gr.y, gr.rad * 2.2, gr.hue, 88, 72, gr.life * 0.65);
        }
      });
    } else {
      // S210 Riser: upward pitch + resonant wind sweep + rising light beam!
      const st = { prog: 0, burst: 0 };
      let synth = null, synth2 = null, noise = null, lfo = null;
      if (A.ok) {
        const rev = A.reverb(2.5, 2.2, 0.35);
        const bus = A.gain(1, A.out);
        bus.connect(rev);
        synth = A.osc('sawtooth', 110, { gain: 0.05, dest: bus });
        synth2 = A.osc('triangle', 165, { gain: 0.05, dest: bus });
        noise = A.noise('white', { filter: 'bandpass', freq: 240, q: 3.5, gain: 0.04, dest: bus });
        lfo = A.lfo(synth.gain.gain, 3, 0.018, 'sine');
      }

      const climax = () => {
        st.burst = 1;
        st.prog = 0;
        if (A.ok) A.click({ filter: 'highpass', freq: 3500, dur: 0.35, gain: 0.28 });
        ctx.flash('rgba(200,238,255,0.65)', 300, 0.45);
      };

      ctx.on('up', () => { if (st.prog > 0.6) climax(); });

      ctx.onFrame((t, dt) => {
        st.burst *= Math.pow(0.08, dt);
        st.prog += dt * (ctx.pointer.down ? 0.24 : 0.165);
        if (st.prog >= 1) climax();

        const p = st.prog;
        if (A.ok && synth) {
          const now = A.now();
          const f = clampF(110 * Math.pow(2, p * 3.1));
          synth.osc.frequency.setTargetAtTime(f, now, 0.05);
          synth2.osc.frequency.setTargetAtTime(clampF(f * 1.498), now, 0.05);
          synth.gain.gain.setTargetAtTime(0.02 + p * 0.08, now, 0.06);
          synth2.gain.gain.setTargetAtTime(0.02 + p * 0.07, now, 0.06);
          noise.filter.frequency.setTargetAtTime(clampF(200 * Math.pow(2, p * 5.2)), now, 0.05);
          noise.gain.gain.setTargetAtTime(0.02 + p * 0.11, now, 0.06);
          lfo.osc.frequency.setTargetAtTime(2 + p * 14, now, 0.06);
        }

        const { w, h, cx, cy } = V.center(ctx);
        const hue = U.lerp(225, 42, p);
        V.bg(g, w, h, U.hsl(hue, 45, 10 + p * 12, 1), '#04050a', cx, cy);

        // Rising light shaft + ascending horizontal strata
        const beamY = h * (0.88 - p * 0.72);
        const grad = g.createLinearGradient(cx, h, cx, beamY - 90);
        grad.addColorStop(0, U.hsl(hue, 85, 60, 0));
        grad.addColorStop(0.6, U.hsl(hue, 90, 68, 0.18 + p * 0.4));
        grad.addColorStop(1, U.hsl(hue, 95, 88, 0.55 + p * 0.4));
        g.fillStyle = grad;
        const bw = 24 + p * 140;
        g.fillRect(cx - bw / 2, beamY, bw, h - beamY);
        V.glow(g, cx, beamY, 60 + p * 100, hue, 92, 74, 0.45 + p * 0.5);

        for (let i = 0; i < 8; i++) {
          const ly = ((1 - ((t * (0.4 + p * 2.2) + i / 8) % 1)) * h);
          g.strokeStyle = U.hsl(hue, 80, 76, 0.08 + p * 0.25);
          g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(cx - bw * 1.4, ly); g.lineTo(cx + bw * 1.4, ly); g.stroke();
        }
      });
    }
  });

  /* ================================================================== */
  /* SCENE 11: am_asmr_tactile                                           */
  /* S212 ASMR | S214 耳语 | S215 轻敲 | S216 窸窣褶皱 | S217 绕耳声      */
  /* ================================================================== */
  scene('am_asmr_tactile', (ctx) => {
    const mode = ctx.params.mode || 'asmr';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    const st = {
      mat: 'wood',
      ripples: [],
      tingles: [],
      orbitA: 0,
      lastMoveSound: 0,
      whisperPan: -0.7,
      creasePts: Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * TAU, r: U.rand(0.45, 0.92), v: 0 })),
    };

    const spawnRipple = (x, y, hue, rMax = 120) => {
      st.ripples.push({ x, y, r: 8, maxR: rMax, alpha: 0.78, hue });
    };

    // Close-mic gentle brush / tap / crinkle primitives
    const fireTap = (x, y, panVal) => {
      if (!A.ok) return;
      const spec = {
        wood: { f1: 720, f2: 1950, q: 7.5, dur: 0.028, hue: 36 },
        glass: { f1: 2400, f2: 4900, q: 16, dur: 0.055, hue: 192 },
        ceramic: { f1: 1480, f2: 3350, q: 11, dur: 0.036, hue: 280 },
      }[st.mat] || { f1: 800, f2: 2000, q: 7, dur: 0.03, hue: 36 };

      const jitter = U.rand(0.92, 1.1);
      A.click({ filter: 'bandpass', freq: clampF(spec.f1 * jitter), q: spec.q, dur: spec.dur, gain: 0.24, pan: panVal });
      A.click({ filter: 'bandpass', freq: clampF(spec.f2 * jitter), q: spec.q * 0.8, dur: spec.dur * 0.7, gain: 0.14, pan: panVal });
      A.tone(clampF(spec.f1 * jitter), { type: 'sine', attack: 0.002, dur: spec.dur * 0.9, release: spec.dur * 1.4, gain: 0.075, pan: panVal });
      spawnRipple(x, y, spec.hue, 110);
    };

    const fireCrinkleBurst = (x, y, panVal, density = 4) => {
      if (!A.ok) return;
      for (let i = 0; i < density; i++) {
        A.click({
          when: U.rand(0, 0.08),
          filter: 'bandpass',
          freq: U.rand(2600, 7600),
          q: U.rand(1.6, 4.5),
          dur: U.rand(0.006, 0.022),
          gain: U.rand(0.05, 0.13),
          pan: U.clamp(panVal + U.rand(-0.2, 0.2), -1, 1),
        });
      }
      spawnRipple(x, y, 48, 75);
    };

    const fireWhisperSyllable = (panVal) => {
      if (!A.ok) return;
      // Soft breathy multi-formant unvoiced cadence (strictly gentle volume, GC-clean panner!)
      const ac = A.ctx;
      const formants = [U.rand(950, 1450), U.rand(2200, 3100), U.rand(4200, 5200)];
      const dur = U.rand(0.28, 0.55);
      let dest = A.out;
      if (ac.createStereoPanner) {
        const p = ac.createStereoPanner();
        p.pan.setValueAtTime(U.clamp(panVal, -0.95, 0.95), A.now());
        p.connect(A.out);
        dest = p;
        ctx.after(dur * 1000 + 240, () => { try { p.disconnect(); } catch (e) {} });
      }
      formants.forEach((f, idx) => {
        const n = A.noise('pink', { filter: 'bandpass', freq: clampF(f), q: 3.5 + idx, gain: 0.0001, dest });
        const now = A.now();
        const peak = idx === 0 ? 0.055 : idx === 1 ? 0.04 : 0.022;
        n.gain.gain.setValueAtTime(0.0001, now);
        n.gain.gain.linearRampToValueAtTime(peak, now + dur * 0.35);
        n.gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        ctx.after(dur * 1000 + 80, () => n.stop(0.05));
      });
    };

    // Setup per ASMR sub-mode
    let earOsc = null, earNoise = null, earPan = null, earLp = null;

    if (mode === 'tapping') {
      AM.ui(ctx, {
        pills: [
          { id: 'wood', label: '木盒 Wood' },
          { id: 'glass', label: '玻璃 Glass' },
          { id: 'ceramic', label: '陶杯 Ceramic' },
        ],
        onPick(id) {
          st.mat = id;
          const { cx, cy } = V.center(ctx);
          fireTap(cx, cy, 0);
        },
      });
      // Soothing rhythmic close-mic finger-tapping pattern (L-L-R-L-R)
      const pat = [-0.65, -0.55, 0.65, -0.45, 0.55];
      let pi = 0;
      ctx.every(380, () => {
        const p = pat[pi++ % pat.length];
        const { cx, cy, r } = V.center(ctx);
        fireTap(cx + p * r * 0.75, cy + U.rand(-30, 30), p);
      });
    } else if (mode === 'whisper') {
      ctx.every(1150, () => {
        const p = ctx.pointer.moved ? U.clamp((ctx.pointer.nx - 0.5) * 1.9, -0.95, 0.95) : (st.whisperPan = -st.whisperPan * U.rand(0.85, 1.05));
        fireWhisperSyllable(p);
        const { cx, cy, r } = V.center(ctx);
        spawnRipple(cx + p * r * 0.9, cy + U.rand(-25, 25), 265, 140);
      });
      fireWhisperSyllable(-0.75);
    } else if (mode === 'crinkling') {
      ctx.every(950, () => {
        const { cx, cy, r } = V.center(ctx);
        const p = U.rand(-0.8, 0.8);
        fireCrinkleBurst(cx + p * r * 0.7, cy + U.rand(-40, 40), p, 5);
        st.creasePts.forEach((pt) => { pt.v += U.rand(-0.08, 0.08); });
      });
    } else if (mode === 'ear2ear') {
      if (A.ok) {
        earLp = A.filter('lowpass', 2400, 0.8, null);
        earPan = A.pan(-0.85, A.out);
        earLp.connect(earPan);
        earNoise = A.noise('pink', { filter: 'bandpass', freq: 1800, q: 1.4, gain: 0.045, dest: earLp });
        earOsc = A.osc('sine', 432, { gain: 0.032, dest: earLp });
      }
      ctx.every(520, () => {
        if (!A.ok) return;
        const p = Math.sin(st.orbitA);
        A.click({ filter: 'bandpass', freq: 2400 + Math.cos(st.orbitA) * 900, q: 5, dur: 0.025, gain: 0.09, pan: p * 0.95 });
      });
    } else {
      // S212 ASMR: alternating ultra-delicate brush + tap + spine-tingle ripples
      let k = 0;
      ctx.every(880, () => {
        const { cx, cy, r } = V.center(ctx);
        const side = (k++ % 2 === 0) ? -0.78 : 0.78;
        const x = cx + side * r * 0.75, y = cy - r * 0.3 + U.rand(-20, 20);
        if (k % 3 === 0) fireWhisperSyllable(side);
        else fireCrinkleBurst(x, y, side, 3);
        for (let i = 0; i < 6; i++) {
          st.tingles.push({ x: cx + side * 40 + U.rand(-50, 50), y: cy - r * 0.55 + i * 16, vy: U.rand(24, 52), life: 1, hue: 285 + i * 14 });
        }
      });
    }

    ctx.on('down', (p) => {
      const pan = U.clamp((p.nx - 0.5) * 1.9, -0.95, 0.95);
      if (mode === 'tapping') fireTap(p.x, p.y, pan);
      else if (mode === 'crinkling') fireCrinkleBurst(p.x, p.y, pan, 7);
      else if (mode === 'whisper') { fireWhisperSyllable(pan); spawnRipple(p.x, p.y, 265, 130); }
      else if (mode === 'asmr') { fireTap(p.x, p.y, pan); }
    });
    ctx.on('move', (p) => {
      if (mode === 'ear2ear') {
        const { cx, cy } = V.center(ctx);
        if (p.down || Math.hypot(p.vx, p.vy) > 1.5) st.orbitA = Math.atan2(p.x - cx, -(p.y - cy));
        return;
      }
      if (ctx.t - st.lastMoveSound < 0.075) return;
      const spd = Math.hypot(p.vx, p.vy);
      if (spd < 3) return;
      st.lastMoveSound = ctx.t;
      const pan = U.clamp((p.nx - 0.5) * 1.9, -0.95, 0.95);
      if (mode === 'crinkling' && p.down) {
        fireCrinkleBurst(p.x, p.y, pan, 4);
        st.creasePts.forEach((pt) => { pt.v += U.rand(-0.07, 0.07); });
      } else if (mode === 'asmr') {
        fireCrinkleBurst(p.x, p.y, pan, 2);
        st.tingles.push({ x: p.x, y: p.y, vy: U.rand(28, 60), life: 1, hue: 280 + U.rand(-30, 50) });
      } else if (mode === 'whisper' && spd > 6) {
        fireWhisperSyllable(pan);
        spawnRipple(p.x, p.y, 265, 95);
      }
    });

    ctx.onFrame((t, dt) => {
      const { w, h, cx, cy, r } = V.center(ctx);
      V.bg(g, w, h, mode === 'crinkling' ? '#141219' : '#0b0a16', '#030307', cx, cy);

      if (mode === 'ear2ear') {
        if (!ctx.pointer.down) st.orbitA += dt * 0.85;
        const p = Math.sin(st.orbitA); // -1 left ear, +1 right ear
        const front = Math.cos(st.orbitA); // +1 front, -1 behind head (subtly darker lowpass!)
        if (A.ok && earPan && earLp) {
          if (earPan.pan) earPan.pan.setTargetAtTime(U.clamp(p * 0.96, -1, 1), A.now(), 0.03);
          earLp.frequency.setTargetAtTime(clampF(1650 + front * 1100), A.now(), 0.05);
        }
        // Stylized top-down listener head silhouette + left/right ear cues
        V.ring(g, cx, cy, r * 0.34, 'rgba(243,239,232,0.22)', 2, 1);
        V.ring(g, cx, cy, r * 0.82, 'rgba(180,220,255,0.12)', 1.2, 1);
        V.text(g, 'L 左耳', cx - r * 0.92, cy, { color: `rgba(145,220,255,${0.35 + Math.max(0, -p) * 0.65})` });
        V.text(g, 'R 右耳', cx + r * 0.92, cy, { color: `rgba(255,212,145,${0.35 + Math.max(0, p) * 0.65})` });

        const sx = cx + Math.sin(st.orbitA) * r * 0.82;
        const sy = cy - Math.cos(st.orbitA) * r * 0.82;
        V.glow(g, sx, sy, 60, U.lerp(195, 38, p * 0.5 + 0.5), 90, 70, 0.88);
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(sx, sy, 6.5, 0, TAU); g.fill();
      } else if (mode === 'crinkling') {
        // Dynamic translucent origami paper-mesh creasing softly
        g.save();
        g.translate(cx, cy);
        const pts = st.creasePts.map((pt) => {
          pt.r = U.clamp(pt.r + pt.v, 0.35, 1.05);
          pt.v *= 0.9;
          pt.r = U.lerp(pt.r, 0.72, dt * 1.2);
          return { x: Math.cos(pt.a) * r * pt.r, y: Math.sin(pt.a) * r * pt.r };
        });
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length], c = pts[(i + 5) % pts.length];
          g.beginPath();
          g.moveTo(0, 0); g.lineTo(a.x, a.y); g.lineTo(b.x, b.y); g.closePath();
          g.fillStyle = U.hsl(42 + i * 3, 28, 18 + (i % 3) * 5, 0.25);
          g.fill();
          g.strokeStyle = 'rgba(246,225,180,0.22)';
          g.lineWidth = 1;
          g.stroke();
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y);
          g.strokeStyle = 'rgba(246,225,180,0.08)';
          g.stroke();
        }
        g.restore();
      } else {
        // Subtle L / R intimate ear halos for ASMR, Whisper, Tapping
        V.glow(g, cx - r * 0.85, cy, 85, 275, 55, 55, 0.14);
        V.glow(g, cx + r * 0.85, cy, 85, 32, 55, 55, 0.14);
      }

      // Spine-tingle cascading motes (S212 ASMR)
      for (let i = st.tingles.length - 1; i >= 0; i--) {
        const tg = st.tingles[i];
        tg.y += tg.vy * dt;
        tg.x += Math.sin(t * 6 + i) * 14 * dt;
        tg.life -= dt * 0.42;
        if (tg.life <= 0) { st.tingles.splice(i, 1); continue; }
        V.glow(g, tg.x, tg.y, 18 * tg.life, tg.hue, 88, 76, tg.life * 0.7);
      }

      // Expanding delicate acoustic ripples
      for (let i = st.ripples.length - 1; i >= 0; i--) {
        const rp = st.ripples[i];
        rp.r += dt * 105;
        rp.alpha *= Math.pow(0.18, dt);
        V.ring(g, rp.x, rp.y, rp.r, U.hsl(rp.hue, 78, 76, 1), 1.4, rp.alpha);
        if (rp.alpha < 0.01) st.ripples.splice(i, 1);
      }
    });
  });

  /* ================================================================== */
  /* SCENE 12: am_frisson                                                */
  /* S213 音乐性寒颤／审美战栗                                           */
  /* ================================================================== */
  scene('am_frisson', (ctx) => {
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;
    const rev = A.ok ? A.reverb(4.5, 1.9, 0.48) : null;

    // Intimate quiet solo piano -> unexpected transcendent Dmaj9/F# orchestral chill bloom!
    const intimate = [69, 72, 76, 71, 69, 72, 76, 74];
    const st = { step: 0, bloom: 0, chills: [], stars: Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), s: U.rand(0.6, 2), ph: Math.random() * TAU })) };

    const choir = AM.pad(ctx, A, [57, 64, 69, 72], { gain: 0.0001, cutoff: 900, detune: 8, send: rev });

    const triggerChills = () => {
      st.bloom = 1;
      // Transcendent unexpected harmonic lift (F# - D - A - E - F# - A soaring shimmer!)
      choir.setNotes([54, 62, 69, 76], 0.25);
      choir.setFilter(3600, 0.35);
      choir.setGain(0.18, 0.2);
      [42, 54, 62, 69, 73, 76, 81].forEach((m, i) => {
        AM.ep(A, m, { when: i * 0.05, gain: 0.12, dur: 3.8, pan: (i - 3) * 0.22, bright: 3800, send: rev });
      });
      AM.bass(A, 42, { dur: 3.6, gain: 0.24 });
      ctx.haptic([18, 35, 22, 45, 30]);
      ctx.caption('寒颤涌起 · 审美战栗', 2000);
      const { w, h } = V.center(ctx);
      for (let i = 0; i < 85; i++) {
        st.chills.push({ x: Math.random() * w, y: Math.random() * h * 0.75, vy: U.rand(18, 62), life: 1, hue: U.rand(185, 235) });
      }
      ctx.after(3400, () => {
        choir.setGain(0.015, 0.9);
        choir.setFilter(900, 0.8);
      });
    };

    const tick = () => {
      const s = st.step % 16;
      if (s < 8) {
        // Vulnerable intimate solo piano
        AM.ep(A, intimate[s], { gain: 0.085, dur: 1.5, bright: 1600, send: rev });
        if (s === 0) AM.ep(A, 57, { gain: 0.06, dur: 2.8, send: rev });
      } else if (s === 8) {
        triggerChills();
      } else if (s === 12) {
        AM.ep(A, 81, { gain: 0.11, dur: 2.2, bright: 3600, send: rev });
        AM.ep(A, 78, { when: 0.25, gain: 0.1, dur: 2.2, send: rev });
      }
      st.step++;
    };

    tick();
    ctx.every(560, tick);
    ctx.on('down', triggerChills);

    ctx.onFrame((t, dt) => {
      st.bloom *= Math.pow(0.42, dt);
      const { w, h, cx, cy, r } = V.center(ctx);
      V.bg(g, w, h, U.hsl(216, 48, 8 + st.bloom * 16, 1), '#030409', cx, cy);

      // Starry nocturnal field
      st.stars.forEach((s) => {
        const tw = 0.35 + 0.65 * Math.sin(t * 2 + s.ph);
        g.fillStyle = `rgba(225,240,255,${tw * (0.35 + st.bloom * 0.65)})`;
        g.beginPath(); g.arc(s.x * w, s.y * h, s.s * (1 + st.bloom * 0.7), 0, TAU); g.fill();
      });

      // Shivering silver-gold aurora waves during frisson bloom
      if (st.bloom > 0.03) {
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          for (let x = 0; x <= w; x += 22) {
            const y = cy + (k - 2) * 34 + Math.sin(x * 0.012 + t * (3.5 + k) + k) * (22 + st.bloom * 48) + Math.sin(x * 0.07 + t * 22) * st.bloom * 5;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(195 + k * 22, 85, 78, st.bloom * 0.55);
          g.lineWidth = 2.2;
          g.stroke();
        }
        V.glow(g, cx, cy, r * 1.9 * st.bloom + 40, 204, 85, 74, st.bloom * 0.55);
      }

      for (let i = st.chills.length - 1; i >= 0; i--) {
        const c = st.chills[i];
        c.y += c.vy * dt;
        c.x += Math.sin(t * 14 + i) * 18 * dt;
        c.life -= dt * 0.35;
        if (c.life <= 0) { st.chills.splice(i, 1); continue; }
        V.glow(g, c.x, c.y, 12 * c.life, c.hue, 90, 82, c.life * 0.7);
      }
    });
  });

  /* ================================================================== */
  /* SCENE 13: am_noise_colors                                           */
  /* S218 白噪音 | S219 粉红噪音 | S220 棕噪音                           */
  /* ================================================================== */
  scene('am_noise_colors', (ctx) => {
    const initType = ctx.params.type || 'white';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    const specs = {
      white: { label: '白噪音 0 dB/oct', hue: 210, sat: 18, gain: 0.065, cut: 9500, slope: 0 },
      pink:  { label: '粉红噪音 -3 dB/oct', hue: 344, sat: 64, gain: 0.095, cut: 6200, slope: -0.45 },
      brown: { label: '棕噪音 -6 dB/oct', hue: 28, sat: 62, gain: 0.13, cut: 2200, slope: -0.88 },
    };

    const st = {
      type: initType,
      bright: 0.72,
      motes: Array.from({ length: 180 }, () => ({ x: Math.random(), y: Math.random(), z: U.rand(0.4, 1.4), ph: Math.random() * TAU })),
    };

    let src = null, analyser = null, freqData = null;
    if (A.ok) {
      analyser = AM.track(ctx, A.ctx.createAnalyser());
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.84;
      analyser.connect(A.out);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    }

    const startNoise = (type) => {
      st.type = type;
      const sp = specs[type];
      if (src) src.stop(0.18);
      if (A.ok) {
        src = A.noise(type, { filter: 'lowpass', freq: clampF(sp.cut * (0.4 + st.bright * 0.9)), q: 0.7, gain: sp.gain, dest: analyser });
      }
      if (ui) ui.setTag(sp.label);
    };

    const ui = AM.ui(ctx, {
      pills: [
        { id: 'white', label: '白 White' },
        { id: 'pink', label: '粉红 Pink' },
        { id: 'brown', label: '棕 Brown' },
      ],
      active: initType === 'white' ? 0 : initType === 'pink' ? 1 : 2,
      tag: specs[initType].label,
      onPick(id) { startNoise(id); },
    });
    startNoise(initType);

    ctx.on('move', (p) => {
      if (!p.down) return;
      st.bright = U.clamp(1 - p.ny, 0.12, 1);
      const sp = specs[st.type];
      if (A.ok && src && src.filter) {
        src.filter.frequency.setTargetAtTime(clampF(sp.cut * (0.25 + st.bright * 1.15)), A.now(), 0.05);
      }
    });

    ctx.onFrame((t, dt) => {
      const { w, h, cx, cy, r } = V.center(ctx);
      const sp = specs[st.type];
      V.bg(g, w, h, U.hsl(sp.hue, sp.sat * 0.55, 11, 1), '#040509', cx, cy);

      // Tactile noise particle field (fine static snow -> soft rose veil -> heavy rolling brown clouds)
      const spd = st.type === 'white' ? 0.45 : st.type === 'pink' ? 0.16 : 0.06;
      const radScale = st.type === 'white' ? 1.8 : st.type === 'pink' ? 5.5 : 22;
      st.motes.forEach((m) => {
        if (st.type === 'white') {
          m.x = (m.x + U.rand(-0.02, 0.02) + 1) % 1;
          m.y = (m.y + U.rand(-0.02, 0.02) + 1) % 1;
        } else {
          m.x = (m.x + dt * spd * m.z * 0.25) % 1;
          m.y = (m.y + Math.sin(t * 0.6 + m.ph) * dt * spd * 0.08 + 1) % 1;
        }
        const px = m.x * w, py = m.y * h;
        g.fillStyle = U.hsl(sp.hue, sp.sat, st.type === 'white' ? 84 : 68, st.type === 'brown' ? 0.08 : st.type === 'pink' ? 0.18 : 0.28);
        g.beginPath(); g.arc(px, py, radScale * m.z, 0, TAU); g.fill();
      });

      // Real-time FFT spectrum analyzer + acoustic slope line
      const left = Math.max(70, cx - Math.min(w * 0.34, 300));
      const right = Math.min(w - 70, cx + Math.min(w * 0.34, 300));
      const baseY = cy + r * 0.62;
      const maxH = r * 0.95;

      if (analyser && freqData) analyser.getByteFrequencyData(freqData);

      const bars = 44;
      for (let i = 0; i < bars; i++) {
        const u = i / (bars - 1);
        const x = U.lerp(left, right, u);
        let mag = 0.2;
        if (freqData) {
          // Log-ish bin mapping so low vs high frequencies match octave perception
          const bin = Math.min(freqData.length - 1, Math.floor(Math.pow(u, 1.8) * (freqData.length * 0.78)) + 1);
          mag = freqData[bin] / 255;
        } else {
          mag = U.clamp(0.68 + sp.slope * u * 0.72 + Math.sin(t * 7 + i) * 0.06, 0.06, 0.95);
        }
        const bh = Math.max(4, mag * maxH);
        const bw = (right - left) / bars * 0.68;
        g.fillStyle = U.hsl(sp.hue, sp.sat + 15, 72, 0.25 + mag * 0.65);
        g.fillRect(x - bw / 2, baseY - bh, bw, bh);
      }

      // Reference acoustic slope guide line
      g.save();
      g.setLineDash([5, 6]);
      g.strokeStyle = U.hsl(sp.hue, 80, 84, 0.72);
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(left, baseY - maxH * 0.68);
      g.lineTo(right, baseY - maxH * (0.68 + sp.slope * 0.6));
      g.stroke();
      g.restore();

      V.text(g, '低频 Low', left + 22, baseY + 18, { color: 'rgba(243,239,232,0.52)', font: '11px sans-serif' });
      V.text(g, '高频 High', right - 24, baseY + 18, { color: 'rgba(243,239,232,0.52)', font: '11px sans-serif' });
    });
  });

  /* ================================================================== */
  /* SCENE 14: am_soundscapes                                            */
  /* S221 自然声景 | S222 实地录音 | S225 声音漫步                        */
  /* ================================================================== */
  scene('am_soundscapes', (ctx) => {
    const mode = ctx.params.mode || 'natural';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    if (mode === 'natural') {
      // S221 Natural Soundscape: Forest breeze + babbling brook + woodland FM bird calls!
      const rev = A.ok ? A.reverb(2.6, 2.5, 0.3) : null;
      let wind = null, brook = null, windLfo = null;
      if (A.ok) {
        wind = A.noise('pink', { filter: 'bandpass', freq: 520, q: 1.8, gain: 0.055 });
        windLfo = A.lfo(wind.filter.frequency, 0.14, 260, 'sine');
        brook = A.noise('brown', { filter: 'bandpass', freq: 880, q: 0.9, gain: 0.055 });
      }
      const st = {
        birds: [],
        fireflies: Array.from({ length: 42 }, () => ({ x: Math.random(), y: U.rand(0.18, 0.78), ph: Math.random() * TAU })),
        drops: [],
      };

      const callBird = (panVal, x, y) => {
        AM.bird(A, { pan: panVal, gain: 0.048, dest: rev || A.out });
        AM.bird(A, { pan: panVal, gain: 0.032, dest: A.out });
        st.birds.push({ x, y, r: 8, alpha: 0.9 });
      };

      // Periodic bubbling stream droplets + distant birds
      ctx.every(260, () => {
        if (!A.ok) return;
        if (Math.random() < 0.65) {
          A.tone(U.rand(780, 1950), {
            type: 'sine', glide: U.rand(1200, 2600), glideTime: 0.055,
            attack: 0.005, dur: 0.05, release: 0.04, gain: 0.018, pan: U.rand(-0.8, 0.8),
          });
        }
      });
      ctx.every(2700, () => {
        const pan = U.rand(-0.82, 0.82);
        const { cx, cy, r } = V.center(ctx);
        callBird(pan, cx + pan * r * 1.2, cy - U.rand(20, r * 0.7));
      });
      ctx.after(450, () => {
        const { cx, cy } = V.center(ctx);
        callBird(0.35, cx + 110, cy - 80);
      });

      ctx.on('down', (p) => callBird(U.clamp((p.nx - 0.5) * 1.8, -0.95, 0.95), p.x, p.y));
      ctx.on('move', (p) => {
        if (!A.ok || !wind || !brook) return;
        // Lean toward forest wind (top/left) or stream (bottom/right)
        wind.gain.gain.setTargetAtTime(U.lerp(0.08, 0.03, p.ny), A.now(), 0.15);
        brook.gain.gain.setTargetAtTime(U.lerp(0.025, 0.085, p.ny), A.now(), 0.15);
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy } = V.center(ctx);
        V.bg(g, w, h, '#0b1e1c', '#04080a', cx, cy * 0.8);

        // Layered twilight pine ridges
        for (let layer = 0; layer < 3; layer++) {
          const baseY = h * (0.58 + layer * 0.11);
          g.fillStyle = U.hsl(168 + layer * 8, 32, 7 - layer * 1.6, 0.9);
          g.beginPath();
          g.moveTo(0, h);
          for (let x = 0; x <= w; x += 24) {
            const ridge = Math.sin(x * 0.006 + layer * 2.1) * 32 + Math.sin(x * 0.022 + layer) * 10;
            g.lineTo(x, baseY + ridge);
          }
          g.lineTo(w, h); g.closePath(); g.fill();
        }

        // Shimmering stream ripples in lower-right foreground
        for (let i = 0; i < 6; i++) {
          const ry = h * 0.76 + i * 16;
          g.beginPath();
          for (let x = w * 0.35; x <= w; x += 18) {
            const y = ry + Math.sin(x * 0.025 - t * (2.2 + i * 0.3) + i) * 4;
            if (x === w * 0.35) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(178, 72, 68, 0.14 + (i % 2) * 0.08);
          g.lineWidth = 1.3;
          g.stroke();
        }

        // Drifting woodland fireflies
        st.fireflies.forEach((f) => {
          const fx = ((f.x + Math.sin(t * 0.3 + f.ph) * 0.04 + 1) % 1) * w;
          const fy = f.y * h + Math.cos(t * 0.6 + f.ph) * 12;
          const b = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.8 + f.ph), 2);
          V.glow(g, fx, fy, 16, 78, 92, 74, b * 0.55);
        });

        // Bird song sound rings
        for (let i = st.birds.length - 1; i >= 0; i--) {
          const b = st.birds[i];
          b.r += dt * 75; b.alpha *= Math.pow(0.28, dt);
          V.ring(g, b.x, b.y, b.r, U.hsl(152, 85, 76, 1), 1.5, b.alpha);
          if (b.alpha < 0.01) st.birds.splice(i, 1);
        }
      });
    } else if (mode === 'field') {
      // S222 Field Recording: 3 vivid documentary environments (Rain Street, Ocean Shore, Night Train)
      const st = { loc: 'rain', micPan: 0, drops: Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), l: U.rand(12, 26), sp: U.rand(0.6, 1.3) })), wavePhase: 0, trainBeat: 0 };
      let layers = [];
      const clearAudio = () => { layers.forEach((n) => { try { n.stop(0.2); } catch (e) {} }); layers = []; };
      let masterPan = A.ok ? A.pan(0, A.out) : null;

      const loadLoc = (loc) => {
        st.loc = loc;
        clearAudio();
        if (!A.ok) return;
        if (loc === 'rain') {
          layers.push(A.noise('pink', { filter: 'bandpass', freq: 2400, q: 0.55, gain: 0.075, dest: masterPan }));
          layers.push(A.noise('brown', { filter: 'lowpass', freq: 420, gain: 0.05, dest: masterPan }));
        } else if (loc === 'ocean') {
          const surf = A.noise('brown', { filter: 'lowpass', freq: 520, gain: 0.085, dest: masterPan });
          const foam = A.noise('pink', { filter: 'bandpass', freq: 1400, q: 0.7, gain: 0.035, dest: masterPan });
          layers.push(surf, foam, A.lfo(surf.filter.frequency, 0.11, 320, 'sine'), A.lfo(foam.gain.gain, 0.11, 0.025, 'sine'));
        } else {
          // Night train: cozy low cabin hum + gentle wind
          layers.push(A.noise('brown', { filter: 'lowpass', freq: 220, gain: 0.095, dest: masterPan }));
          layers.push(A.osc('sine', 58, { gain: 0.03, dest: masterPan }));
        }
      };

      AM.ui(ctx, {
        pills: [
          { id: 'rain', label: '雨夜街角' },
          { id: 'ocean', label: '海边礁石' },
          { id: 'train', label: '深夜电车' },
        ],
        onPick: loadLoc,
      });
      loadLoc('rain');

      // Periodic realistic environmental micro-events per location
      ctx.every(520, () => {
        if (!A.ok) return;
        if (st.loc === 'rain') {
          if (Math.random() < 0.7) {
            A.click({ filter: 'bandpass', freq: U.rand(2400, 5600), q: 6, dur: 0.015, gain: 0.045, pan: U.clamp(st.micPan + U.rand(-0.7, 0.7), -1, 1) });
          }
        } else if (st.loc === 'train') {
          // Classic hypnotic "ka-chunk... ka-chunk" steel rail rhythm!
          const s = st.trainBeat++ % 4;
          if (s === 0 || s === 1) {
            A.thump({ freq: 105, to: 48, dur: 0.14, gain: s === 0 ? 0.22 : 0.16, click: false, dest: masterPan });
            A.click({ when: 0.12, filter: 'bandpass', freq: 1350, q: 3, dur: 0.035, gain: 0.09, dest: masterPan });
          }
        }
      });

      ctx.on('move', (p) => {
        st.micPan = U.clamp((p.nx - 0.5) * 1.4, -0.85, 0.85);
        if (A.ok && masterPan && masterPan.pan) masterPan.pan.setTargetAtTime(st.micPan, A.now(), 0.08);
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        const hue = st.loc === 'rain' ? 214 : st.loc === 'ocean' ? 196 : 252;
        V.bg(g, w, h, U.hsl(hue, 34, 11, 1), '#040509', cx, cy);

        if (st.loc === 'rain') {
          g.strokeStyle = 'rgba(170,215,255,0.28)';
          g.lineWidth = 1.1;
          st.drops.forEach((d) => {
            d.y = (d.y + dt * d.sp) % 1;
            const x = d.x * w, y = d.y * h;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + d.l); g.stroke();
          });
        } else if (st.loc === 'ocean') {
          for (let k = 0; k < 5; k++) {
            const crest = Math.sin(t * 0.7 + k * 0.9) * 30;
            const y0 = cy + 20 + k * 34 + crest;
            g.beginPath();
            for (let x = 0; x <= w; x += 24) {
              const y = y0 + Math.sin(x * 0.012 + t * 1.2 + k) * 12;
              if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.strokeStyle = U.hsl(194, 72, 70, 0.16 + k * 0.07);
            g.lineWidth = 2;
            g.stroke();
          }
        } else {
          // Passing warm night window light-streaks from a moving train
          for (let i = 0; i < 9; i++) {
            const lx = ((1 - ((t * 0.55 + i / 9) % 1)) * (w + 180)) - 90;
            V.glow(g, lx, cy - 30 + (i % 3) * 42, 48, 36, 90, 68, 0.35);
          }
        }

        // Minimalist stereo field-recorder mic compass
        V.ring(g, cx, cy, 46, 'rgba(243,239,232,0.22)', 1.5, 1);
        const ang = st.micPan * 1.1 - Math.PI / 2;
        g.strokeStyle = '#f6e1ae';
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(ang) * 42, cy + Math.sin(ang) * 42);
        g.stroke();
        V.text(g, 'REC · STEREO FIELD MIC', cx, cy + 68, { color: 'rgba(243,239,232,0.62)', font: '600 11px monospace' });
      });
    } else {
      // S225 Soundwalk: mindful walk past 5 spatial ambient sound landmarks!
      const spots = [
        { x: 0.28, y: 0.34, name: '庭院风铃', hue: 192, type: 'chime' },
        { x: 0.56, y: 0.28, name: '林荫风叶', hue: 146, type: 'leaves' },
        { x: 0.78, y: 0.42, name: '石泉水声', hue: 208, type: 'fountain' },
        { x: 0.46, y: 0.62, name: '街角咖啡杯', hue: 36, type: 'cafe' },
        { x: 0.74, y: 0.7,  name: '远处钟楼', hue: 282, type: 'bell' },
      ];
      const st = { ux: 0.54, uy: 0.48, stepPhase: 0, pulses: [0, 0, 0, 0, 0] };
      const rev = A.ok ? A.reverb(2.4, 2.4, 0.32) : null;

      // Ambient continuous layers modulated by listener proximity!
      let leavesN = null, fountainN = null;
      if (A.ok) {
        leavesN = A.noise('pink', { filter: 'bandpass', freq: 1100, q: 1.5, gain: 0.02 });
        fountainN = A.noise('white', { filter: 'bandpass', freq: 2400, q: 1.1, gain: 0.02 });
      }

      // Trigger proximity-weighted acoustic landmark events
      ctx.every(720, () => {
        if (!A.ok) return;
        spots.forEach((sp, i) => {
          const dist = Math.hypot(sp.x - st.ux, sp.y - st.uy);
          const prox = U.clamp(1 - dist * 2.1, 0, 1);
          if (prox < 0.08) return;
          const pan = U.clamp((sp.x - st.ux) * 2.4, -0.95, 0.95);
          if (sp.type === 'chime' && Math.random() < 0.65) {
            AM.harp(A, U.pick([79, 81, 84, 86, 88]), { gain: 0.08 * prox, dur: 1.8, pan, send: rev });
            st.pulses[i] = 1;
          } else if (sp.type === 'cafe' && Math.random() < 0.5) {
            A.click({ filter: 'bandpass', freq: U.rand(2800, 4200), q: 12, dur: 0.03, gain: 0.14 * prox, pan });
            st.pulses[i] = 1;
          } else if (sp.type === 'bell' && Math.random() < 0.32) {
            AM.ep(A, 55, { gain: 0.12 * prox, dur: 3.0, bright: 1800, pan, send: rev });
            st.pulses[i] = 1;
          }
        });
      });

      ctx.on('move', (p) => { st.ux = U.clamp(p.nx, 0.12, 0.92); st.uy = U.clamp(p.ny, 0.16, 0.86); });

      ctx.onFrame((t, dt) => {
        if (!ctx.pointer.moved) {
          // Gentle autonomous walking figure-eight path
          st.ux = 0.56 + Math.cos(t * 0.24) * 0.24;
          st.uy = 0.48 + Math.sin(t * 0.48) * 0.18;
        }
        if (A.ok && leavesN && fountainN) {
          const dLeaves = Math.hypot(spots[1].x - st.ux, spots[1].y - st.uy);
          const dFount = Math.hypot(spots[2].x - st.ux, spots[2].y - st.uy);
          leavesN.gain.gain.setTargetAtTime(0.012 + U.clamp(1 - dLeaves * 2.2, 0, 1) * 0.065, A.now(), 0.1);
          fountainN.gain.gain.setTargetAtTime(0.008 + U.clamp(1 - dFount * 2.2, 0, 1) * 0.055, A.now(), 0.1);
        }

        const { w, h } = V.center(ctx);
        V.bg(g, w, h, '#0d151e', '#04060a', st.ux * w, st.uy * h);

        // Draw landmarks & proximity hearing field
        spots.forEach((sp, i) => {
          st.pulses[i] *= Math.pow(0.14, dt);
          const sx = sp.x * w, sy = sp.y * h;
          const dist = Math.hypot(sp.x - st.ux, sp.y - st.uy);
          const prox = U.clamp(1 - dist * 2.0, 0.1, 1);
          V.glow(g, sx, sy, 34 + prox * 65 + st.pulses[i] * 30, sp.hue, 82, 65, 0.18 + prox * 0.55);
          V.ring(g, sx, sy, 18 + st.pulses[i] * 38, U.hsl(sp.hue, 84, 74, 1), 1.4, 0.25 + prox * 0.55);
          V.text(g, sp.name, sx, sy + 28, { color: U.hsl(sp.hue, 65, 84, 0.35 + prox * 0.65), font: '12px "PingFang SC",sans-serif' });
        });

        // Listener glowing footsteps / radar circle
        const ux = st.ux * w, uy = st.uy * h;
        V.ring(g, ux, uy, 84, 'rgba(246,225,174,0.16)', 1.2, 1);
        V.glow(g, ux, uy, 28, 42, 85, 76, 0.75);
        g.fillStyle = '#fff9ec';
        g.beginPath(); g.arc(ux, uy, 5, 0, TAU); g.fill();
      });
    }
  });

  /* ================================================================== */
  /* SCENE 15: am_ambient_drone                                          */
  /* S223 环境音乐 | S224 持续音音乐                                      */
  /* ================================================================== */
  scene('am_ambient_drone', (ctx) => {
    const mode = ctx.params.mode || 'ambient';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    if (mode === 'ambient') {
      // S223 Generative Eno-style Lydian Ambient sanctuary
      const rev = A.ok ? A.reverb(5.2, 1.8, 0.58) : null;
      const scale = [60, 62, 64, 66, 67, 71, 74, 76, 79]; // C Lydian dreamy shimmer
      const pad = AM.pad(ctx, A, [48, 55, 62, 67], { gain: 0.085, cutoff: 1150, detune: 9, send: rev });
      const st = { blooms: [] };

      const plantBloom = (x, y, midi) => {
        const hue = 175 + ((midi - 60) * 11) % 140;
        st.blooms.push({ x, y, r: 10, maxR: U.rand(120, 220), alpha: 0.75, hue, vx: U.rand(-10, 10), vy: U.rand(-12, -3) });
        const pan = U.clamp((x / (ctx.w || 1280) - 0.5) * 1.6, -0.9, 0.9);
        AM.ep(A, midi, { attack: 0.35, dur: 3.4, release: 2.0, gain: 0.075, bright: 2200, pan, send: rev });
      };

      // Slow asynchronous polyrhythmic generative notes
      const autoPlant = () => {
        const { cx, cy, r } = V.center(ctx);
        plantBloom(cx + U.rand(-r * 1.1, r * 1.1), cy + U.rand(-r * 0.7, r * 0.7), U.pick(scale));
      };
      autoPlant();
      ctx.every(2350, autoPlant);
      ctx.every(3700, () => {
        const chord = U.pick([[48, 55, 62, 67], [45, 52, 59, 64], [53, 60, 64, 69]]);
        pad.setNotes(chord, 1.4);
      });
      ctx.on('down', (p) => {
        const m = scale[Math.floor(U.clamp(1 - p.ny, 0, 0.99) * scale.length)];
        plantBloom(p.x, p.y, m);
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy } = V.center(ctx);
        V.bg(g, w, h, '#081828', '#03050a', cx, cy);

        // Drifting nocturnal aurora ribbons
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          for (let x = 0; x <= w; x += 28) {
            const y = cy + (k - 1.5) * 65 + Math.sin(x * 0.004 + t * 0.25 + k) * 48;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.strokeStyle = U.hsl(188 + k * 24, 72, 64, 0.14);
          g.lineWidth = 26;
          g.stroke();
        }

        for (let i = st.blooms.length - 1; i >= 0; i--) {
          const b = st.blooms[i];
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.r += dt * 28;
          b.alpha *= Math.pow(0.68, dt);
          V.glow(g, b.x, b.y, b.r * 1.1, b.hue, 84, 68, b.alpha * 0.45);
          V.ring(g, b.x, b.y, b.r * 0.65, U.hsl(b.hue, 82, 78, 1), 1.2, b.alpha * 0.65);
          if (b.alpha < 0.01) st.blooms.splice(i, 1);
        }
      });
    } else {
      // S224 Drone Music: monolithic sustained overtones with smooth tension/darkness morphing!
      const st = { tension: 0.12, bright: 0.42 };
      const rev = A.ok ? A.reverb(4.2, 2.0, 0.45) : null;
      let filt = null, voices = [];

      if (A.ok) {
        filt = A.filter('lowpass', 720, 1.4, A.out);
        if (rev) filt.connect(rev);
        // C2 (65.4Hz), G2 (98Hz), C3 (130.8Hz), E3/Db3 morphable overtone, G3
        const baseFreqs = [65.41, 98.0, 130.81, 196.0, 261.63];
        voices = baseFreqs.map((f, i) => {
          const o = A.osc(i < 2 ? 'sawtooth' : 'triangle', f, { gain: i === 0 ? 0.065 : 0.036, detune: (i - 2) * 4, attack: 0.8, dest: filt });
          A.lfo(o.osc.detune, 0.09 + i * 0.04, 6 + i * 2, 'sine');
          return o;
        });
        A.lfo(filt.frequency, 0.07, 180, 'sine');
      }

      const updateDrone = () => {
        if (!A.ok || !voices.length) return;
        const now = A.now();
        // Tension bends the 4th voice from open fifth (196Hz) toward eerie minor-2nd/tritone beating (185Hz & 138.6Hz)
        voices[2].osc.frequency.setTargetAtTime(U.lerp(130.81, 138.59, st.tension), now, 0.25);
        voices[3].osc.frequency.setTargetAtTime(U.lerp(196.0, 185.0, st.tension), now, 0.25);
        filt.frequency.setTargetAtTime(clampF(280 + st.bright * 2200), now, 0.12);
      };

      AM.ui(ctx, {
        pills: [
          { id: 'calm', label: '悬浮纯五度' },
          { id: 'dark', label: '暗涌压迫张力' },
        ],
        onPick(id) { st.tension = id === 'calm' ? 0.06 : 0.92; updateDrone(); },
      });

      ctx.on('move', (p) => {
        if (!p.down) return;
        st.tension = U.clamp(p.nx, 0, 1);
        st.bright = U.clamp(1 - p.ny, 0.08, 1);
        updateDrone();
      });

      ctx.onFrame((t) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        const hue = U.lerp(212, 8, st.tension);
        V.bg(g, w, h, U.hsl(hue, 38, 9 + st.bright * 8, 1), '#030306', cx, cy);

        // Vast breathing concentric standing-wave mandala
        for (let k = 0; k < 12; k++) {
          const breath = Math.sin(t * (0.45 + k * 0.06) + k) * (8 + st.tension * 14);
          const rr = r * (0.2 + k * 0.11) + breath;
          const wobble = st.tension * Math.sin(t * 9 + k * 1.7) * 5;
          V.ring(g, cx + wobble, cy, rr, U.hsl(hue + k * 7, 72, 62 + st.bright * 18, 1), 1.4, 0.14 + (1 - k / 12) * 0.42);
        }
        V.glow(g, cx, cy, r * (0.9 + st.bright * 0.5), hue, 80, 56, 0.35 + st.bright * 0.25);
      });
    }
  });

  /* ================================================================== */
  /* SCENE 16: am_psycho_acoustics                                       */
  /* S226 双耳节拍 | S227 声掩蔽                                         */
  /* ================================================================== */
  scene('am_psycho_acoustics', (ctx) => {
    const mode = ctx.params.mode || 'binaural';
    const C = ctx.canvas2d();
    const { g } = C;
    const A = ctx.audio;

    if (mode === 'binaural') {
      // S226 True ChannelMerger stereo split: Pure Left 200Hz vs Pure Right (200 + diff)Hz!
      const st = { base: 200, diff: 6.0, padOn: false };
      let oscL = null, oscR = null, pad = null;

      if (A.ok) {
        const ac = A.ctx;
        const merger = AM.track(ctx, ac.createChannelMerger(2));
        const gL = A.gain(0.065, null);
        const gR = A.gain(0.065, null);
        oscL = A.osc('sine', st.base, { gain: 1, attack: 0.4, dest: gL });
        oscR = A.osc('sine', st.base + st.diff, { gain: 1, attack: 0.4, dest: gR });
        gL.connect(merger, 0, 0);
        gR.connect(merger, 0, 1);
        merger.connect(A.out);
        pad = AM.pad(ctx, A, [55, 62, 67], { gain: 0.0001, cutoff: 750, detune: 5 });
      }

      const setDiff = (df) => {
        st.diff = U.clamp(df, 1.5, 16);
        if (A.ok && oscR) oscR.osc.frequency.setTargetAtTime(clampF(st.base + st.diff), A.now(), 0.05);
        if (ui) ui.setTag(`L ${st.base}Hz · R ${(st.base + st.diff).toFixed(1)}Hz → Δ${st.diff.toFixed(1)}Hz`);
      };

      const ui = AM.ui(ctx, {
        pills: [
          { id: 'pure', label: '纯双耳节拍' },
          { id: 'amb', label: '+ 氛围底衬' },
        ],
        tag: 'L 200Hz · R 206.0Hz → Δ6.0Hz',
        onPick(id) {
          st.padOn = id === 'amb';
          if (pad) pad.setGain(st.padOn ? 0.055 : 0.0001, 0.25);
        },
      });

      ctx.on('move', (p) => { if (p.down) setDiff(U.lerp(1.5, 15, U.clamp(p.nx, 0, 1))); });
      ctx.on('down', (p) => setDiff(U.lerp(1.5, 15, U.clamp(p.nx, 0, 1))));

      ctx.onFrame((t) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        const beat = 0.5 + 0.5 * Math.cos(TAU * st.diff * t);
        V.bg(g, w, h, U.hsl(230, 42, 8 + beat * 7, 1), '#03040a', cx, cy);

        const off = r * 0.34;
        // Left 200Hz cyan rings & Right (200+Δf)Hz amber rings interfering at center!
        for (let k = 0; k < 6; k++) {
          const pL = ((t * 0.65 + k / 6) % 1);
          const pR = ((t * (0.65 + st.diff * 0.025) + k / 6) % 1);
          V.ring(g, cx - off, cy, pL * r * 1.35, U.hsl(192, 85, 70, 1), 1.5, (1 - pL) * 0.45);
          V.ring(g, cx + off, cy, pR * r * 1.35, U.hsl(38, 85, 70, 1), 1.5, (1 - pR) * 0.45);
        }

        // Central perceptual phantom beat halo pulsing at exact Δf Hz!
        V.glow(g, cx, cy, 48 + beat * 82, 260, 88, 72, 0.22 + beat * 0.58);
        V.text(g, `${st.diff.toFixed(1)} Hz`, cx, cy, { color: '#fff', font: '600 18px monospace' });
        V.text(g, 'L 200 Hz', cx - off - 60, cy + r * 0.9, { color: 'rgba(135,220,255,0.75)', font: '12px monospace' });
        V.text(g, `R ${(st.base + st.diff).toFixed(1)} Hz`, cx + off + 60, cy + r * 0.9, { color: 'rgba(255,212,140,0.75)', font: '12px monospace' });
      });
    } else {
      // S227 Sound Masking: Distracting spiky office chatter blips smoothed out by a comforting speech-band masking curtain!
      const st = { mask: 0.72, spikes: [] };
      let maskNoise = null;
      if (A.ok) {
        // Speech-band contoured pink masking sound (soft warm 300–3000Hz canopy)
        maskNoise = A.noise('pink', { filter: 'bandpass', freq: 1150, q: 0.45, gain: 0.0001 });
        maskNoise.gain.gain.setTargetAtTime(0.085 * st.mask, A.now(), 0.2);
      }

      const setMask = (v) => {
        st.mask = U.clamp(v, 0, 1);
        if (A.ok && maskNoise) maskNoise.gain.gain.setTargetAtTime(Math.max(0.0001, 0.095 * st.mask), A.now(), 0.08);
      };

      // Distracting irregular speech-like formant chatter blips
      ctx.every(420, () => {
        if (Math.random() < 0.72) {
          const pan = U.rand(-0.75, 0.75);
          const f = U.rand(520, 1950);
          if (A.ok) {
            A.tone(f, {
              type: 'sawtooth', filter: 'bandpass', freq: f * 1.4, q: 5,
              attack: 0.008, dur: U.rand(0.07, 0.16), release: 0.04,
              gain: 0.075, pan,
            });
          }
          const { cx, cy, r } = V.center(ctx);
          st.spikes.push({ x: cx + pan * r * 1.35, y: cy + U.rand(-30, 30), h: U.rand(45, 115), life: 1 });
        }
      });

      const ui = AM.ui(ctx, {
        pills: [
          { id: 'on', label: '开启声掩蔽' },
          { id: 'off', label: '无掩蔽（听干扰）' },
        ],
        slider: {
          label: '掩蔽幕',
          value: 72,
          onChange(v) { setMask(v); ui.setTag(Math.round(v * 100) + '%'); ui.setActive(v > 0.15 ? 'on' : 'off'); },
        },
        onPick(id) {
          const v = id === 'on' ? 0.78 : 0;
          setMask(v); ui.setSlider(v);
        },
      });

      ctx.on('move', (p) => {
        if (!p.down) return;
        setMask(U.clamp(p.nx, 0, 1));
        ui.setSlider(st.mask);
        ui.setActive(st.mask > 0.15 ? 'on' : 'off');
      });

      ctx.onFrame((t, dt) => {
        const { w, h, cx, cy, r } = V.center(ctx);
        V.bg(g, w, h, U.hsl(U.lerp(18, 198, st.mask), 32, 10, 1), '#040509', cx, cy);

        const baseY = cy + r * 0.45;
        // Jagged distracting chatter spikes
        for (let i = st.spikes.length - 1; i >= 0; i--) {
          const sp = st.spikes[i];
          sp.life -= dt * 1.4;
          if (sp.life <= 0) { st.spikes.splice(i, 1); continue; }
          const vis = 1 - st.mask * 0.78; // Visually submerged under the smooth masking veil!
          g.strokeStyle = U.hsl(22, 92, 64, sp.life * (0.25 + vis * 0.75));
          g.lineWidth = 2.6;
          g.beginPath();
          g.moveTo(sp.x - 10, baseY);
          g.lineTo(sp.x, baseY - sp.h * sp.life);
          g.lineTo(sp.x + 10, baseY);
          g.stroke();
        }

        // Smooth comforting acoustic masking canopy rising smoothly over the spikes
        const canopyH = st.mask * 135;
        if (canopyH > 2) {
          const topY = baseY - canopyH;
          const grad = g.createLinearGradient(0, topY, 0, baseY + 30);
          grad.addColorStop(0, U.hsl(196, 65, 68, 0.42 * st.mask));
          grad.addColorStop(1, U.hsl(196, 55, 42, 0.14 * st.mask));
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(0, baseY + 30);
          for (let x = 0; x <= w; x += 24) {
            const wy = topY + Math.sin(x * 0.015 + t * 2.2) * 6;
            g.lineTo(x, wy);
          }
          g.lineTo(w, baseY + 30);
          g.closePath();
          g.fill();

          g.strokeStyle = U.hsl(196, 85, 82, 0.65 * st.mask);
          g.lineWidth = 1.8;
          g.beginPath();
          for (let x = 0; x <= w; x += 24) {
            const wy = topY + Math.sin(x * 0.015 + t * 2.2) * 6;
            if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
          }
          g.stroke();
        }

        V.text(g, st.mask > 0.45 ? '平滑声幕已盖住尖锐交谈干扰' : '无声掩蔽 · 杂乱人声突兀刺耳', cx, baseY + 52, {
          color: st.mask > 0.45 ? 'rgba(170,230,255,0.85)' : 'rgba(255,175,130,0.85)',
        });
      });
    }
  });

  /* ================================================================== */
  /* Complete Entry Mapping: ALL 54 entries (S174–S227)                  */
  /* ================================================================== */
  map({
    // 旋律、和声与情绪结构 (S174–S197)
    S174: { scene: 'am_harmony',         p: { mode: 'consonance' },     hint: '左右拖动调谐，听波形锁入协和' },
    S175: { scene: 'am_harmony',         p: { mode: 'resolve' },        hint: '按住拉紧不协和，松手听和声落定' },
    S176: { scene: 'am_arc_dynamics',    p: { mode: 'tension' },        hint: '按住蓄满张力，松手瞬间释放高潮' },
    S177: { scene: 'am_cadence_vl',      p: { mode: 'cadence' },        hint: '切换终止式，听乐句收束、停顿或转折' },
    S178: { scene: 'am_harmony',         p: { mode: 'suspension' },     hint: '按住拖长延留音，松手看它归位' },
    S179: { scene: 'am_harmony',         p: { mode: 'extended' },       hint: '点选或上下拖动，逐层叠加色彩音' },
    S180: { scene: 'am_cadence_vl',      p: { mode: 'voicelead' },      hint: '切换平滑/跳跃，听四条声部自然衔接' },
    S181: { scene: 'am_harmony',         p: { mode: 'borrowed' },       hint: '点击切换，感受旋律里突然换了光线' },
    S182: { scene: 'am_arpeggio_poly',   p: { mode: 'arpeggio' },       hint: '划过琴弦拨出琶音，上下调流速' },
    S183: { scene: 'am_arpeggio_poly',   p: { mode: 'counterpoint' },   hint: '点选增减声部，看独立旋律彼此追逐' },
    S184: { scene: 'am_arpeggio_poly',   p: { mode: 'callresp' },       hint: '点左侧抛出一句，听右侧即时应答' },
    S185: { scene: 'am_arpeggio_poly',   p: { mode: 'hook' },           hint: '点击重播钩子，拖动换伴奏听它抓耳' },
    S186: { scene: 'am_arc_dynamics',    p: { mode: 'modulation' },     hint: '点击随时转调，感受空间骤然抬升' },
    S187: { scene: 'am_arc_dynamics',    p: { mode: 'crescendo' },      hint: '按住或上下拖动，在稳拍中推向顶点' },
    S188: { scene: 'am_articulation',    p: { mode: 'legato' },         hint: '滑动拉出连贯丝线，可切换对比' },
    S189: { scene: 'am_articulation',    p: { mode: 'staccato' },       hint: '点击或划动弹跳，感受轻巧颗粒感' },
    S190: { scene: 'am_articulation',    p: { mode: 'vibrato' },        hint: '拖动调揉音幅速，或切换平直音对比' },
    S191: { scene: 'am_articulation',    p: { mode: 'portamento' },     hint: '上下滑动连续滑音，可切阶梯音对比' },
    S192: { scene: 'am_articulation',    p: { mode: 'rubato' },         hint: '切换自由/严格节拍，听乐句如呼吸' },
    S193: { scene: 'am_articulation',    p: { mode: 'melisma' },        hint: '点击或滑动，听一字流转出细腻转音' },
    S194: { scene: 'am_edm_structure',   p: { mode: 'buildup' },        hint: '按住加速蓄势，感受节奏音高吊起期待' },
    S195: { scene: 'am_edm_structure',   p: { mode: 'drop' },           hint: '点击触发铺垫爆发，感受低频瞬间落地' },
    S196: { scene: 'am_edm_structure',   p: { mode: 'breakdown' },      hint: '切换或点按音轨，抽离元素留出呼吸' },
    S197: { scene: 'am_edm_structure',   p: { mode: 'rest' },           hint: '按住制造留白停顿，松手听下一声分量' },

    // 声音制作与特效 (S198–S211)
    S198: { scene: 'am_space_fx',        p: { mode: 'reverb' },         hint: '左右拖动调混响深度，点击拨响新音' },
    S199: { scene: 'am_space_fx',        p: { mode: 'conv_reverb' },    hint: '切换真实空间脉冲，点击听房声变化' },
    S200: { scene: 'am_space_fx',        p: { mode: 'delay' },          hint: '点击投音入回声廊，拖动调间隔反馈' },
    S201: { scene: 'am_mod_fx',          p: { mode: 'chorus' },         hint: '左右拖动调合唱，看单线化为梦幻声群' },
    S202: { scene: 'am_mod_fx',          p: { mode: 'phaser' },         hint: '拖动调移相扫速，听频谱如漩涡流动' },
    S203: { scene: 'am_mod_fx',          p: { mode: 'flanger' },        hint: '左右拖动扫频，感受金属喷气波纹掠过' },
    S204: { scene: 'am_color_fx',        p: { mode: 'saturation' },     hint: '左右拖动加驱动，听声音变厚并生谐波' },
    S205: { scene: 'am_color_fx',        p: { mode: 'tape' },           hint: '切换数字/磁带，感受柔和压缩与暖色' },
    S206: { scene: 'am_color_fx',        p: { mode: 'sidechain' },      hint: '左右拖动调泵动深度，听声浪随鼓呼吸' },
    S207: { scene: 'am_color_fx',        p: { mode: 'stereo_wide' },    hint: '左右拖动展宽声场，对比单声道与全景' },
    S208: { scene: 'am_granular_riser',  p: { mode: 'granular' },       hint: '移动擦洗音频颗粒，按住定格成音云' },
    S209: { scene: 'am_space_fx',        p: { mode: 'shimmer' },        hint: '点击拨响音符，听尾音向上泛出空灵光' },
    S210: { scene: 'am_granular_riser',  p: { mode: 'riser' },          hint: '按住持续拉升，感受音高滤波不断上扬' },
    S211: { scene: 'am_space_fx',        p: { mode: 'reverse_reverb' }, hint: '点击触发，感受尾音倒吸卷入主体' },

    // 声景、细节声与心理反应 (S212–S227)
    S212: { scene: 'am_asmr_tactile',    p: { mode: 'asmr' },           hint: '轻慢移动划过耳畔，感受细微酥麻涟漪' },
    S213: { scene: 'am_frisson',         p: { mode: 'frisson' },        hint: '静听片刻或长按，感受情绪骤涌微颤' },
    S214: { scene: 'am_asmr_tactile',    p: { mode: 'whisper' },        hint: '左右移动贴近双耳，细听轻柔气声起伏' },
    S215: { scene: 'am_asmr_tactile',    p: { mode: 'tapping' },        hint: '轻点表面敲出节奏，可切换不同材质' },
    S216: { scene: 'am_asmr_tactile',    p: { mode: 'crinkling' },      hint: '拖动揉搓细碎纹理，听纸膜窸窣掠过' },
    S217: { scene: 'am_asmr_tactile',    p: { mode: 'ear2ear' },        hint: '绕中心拖动声源，感受声音贴耳游走' },
    S218: { scene: 'am_noise_colors',    p: { type: 'white' },          hint: '上下拖动微调明暗，看全频段均匀分布' },
    S219: { scene: 'am_noise_colors',    p: { type: 'pink' },           hint: '上下拖动调柔和度，听每倍频程均衡' },
    S220: { scene: 'am_noise_colors',    p: { type: 'brown' },          hint: '上下拖动潜入深处，感受厚重低频底色' },
    S221: { scene: 'am_soundscapes',     p: { mode: 'natural' },        hint: '移动倾听风溪鸟鸣，点击林间唤起回应' },
    S222: { scene: 'am_soundscapes',     p: { mode: 'field' },          hint: '切换真实实地场景，左右转动麦克风' },
    S223: { scene: 'am_ambient_drone',   p: { mode: 'ambient' },        hint: '静听氛围展开，点击夜空种下漂浮微光' },
    S224: { scene: 'am_ambient_drone',   p: { mode: 'drone' },          hint: '拖动调泛音张力，感受悬浮包裹持续音' },
    S225: { scene: 'am_soundscapes',     p: { mode: 'soundwalk' },      hint: '移动脚步漫步声景，靠近不同环境声' },
    S226: { scene: 'am_psycho_acoustics',p: { mode: 'binaural' },       hint: '戴耳机左右拖动调差频，听脑中起伏' },
    S227: { scene: 'am_psycho_acoustics',p: { mode: 'masking' },        hint: '拖动拉起声掩蔽幕布，抚平交谈干扰' },
  });
})();
