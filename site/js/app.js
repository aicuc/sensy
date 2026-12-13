(function () {
  'use strict';
  const DATA = window.SENSY_DATA, CATS = window.SENSY_CATS, CURATED = window.SensyCurated;
  const $ = (s) => document.querySelector(s);
  const catOf = (name) => CATS.find((c) => c.name === name) || CATS[0];
  const byId = {}; DATA.forEach((d, i) => { byId[d.id] = d; d._i = i; });
  function escapeHtml(s) { return String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /* ---------------- I18N (ZH / EN) ---------------- */
  let currentLang = 'zh';
  try {
    if (/[?&]lang=en\b/i.test(location.search)) currentLang = 'en';
    else if (/[?&]lang=zh\b/i.test(location.search)) currentLang = 'zh';
    else if (localStorage.getItem('_sensy_lang')) currentLang = localStorage.getItem('_sensy_lang');
    else if (!/^zh\b/i.test(navigator.language || 'zh')) currentLang = 'en';
  } catch (e) {}
  const isEn = () => currentLang === 'en';

  /* ---------------- HOME: LEXICON & NAV ---------------- */
  let filterCat = null, query = '';
  $('#count-total').textContent = DATA.length;

  function renderNav() {
    const nav = $('#sense-nav');
    const counts = {}; DATA.forEach((d) => (counts[d.cat] = (counts[d.cat] || 0) + 1));
    const allLbl = isEn() ? 'All Senses' : '全部感官';
    const unitLbl = isEn() ? '' : ' 词';
    nav.innerHTML = `<button class="sense-tab ${!filterCat ? 'on' : ''}" data-c="" style="--c:#f3efe8"><div class="g">${isEn() ? 'All' : '全'}</div><div class="n">${allLbl}</div><div class="k">${DATA.length}${unitLbl}</div></button>` +
      CATS.map((c) => {
        const ce = (CURATED && CURATED.CAT_EN && CURATED.CAT_EN[c.name]) || {};
        const nm = isEn() ? (ce.name || c.name) : c.name;
        return `<button class="sense-tab ${filterCat === c.name ? 'on' : ''}" data-c="${c.name}" style="--c:${c.color}"><div class="g">${c.glyph}</div><div class="n">${nm}</div><div class="k">${counts[c.name] || 0}${unitLbl}</div></button>`;
      }).join('');
    nav.querySelectorAll('.sense-tab').forEach((b) => b.onclick = () => {
      filterCat = b.dataset.c || null; renderNav(); renderLexicon();
      const top = $('#lexicon').getBoundingClientRect().top + window.scrollY - 110;
      if (window.scrollY > top || filterCat) window.scrollTo({ top, behavior: 'smooth' });
    });
  }

  function match(d) {
    if (filterCat && d.cat !== filterCat) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    const ex = CURATED ? CURATED.enrich(d) : null;
    const extra = ex ? (ex.school + ex.now + ex.trip) : '';
    return (d.zh + d.en + d.sub + d.desc + d.id + extra).toLowerCase().includes(q);
  }

  function renderLexicon() {
    const root = $('#lexicon');
    let html = '';
    CATS.forEach((c) => {
      const items = DATA.filter((d) => d.cat === c.name && match(d));
      if (!items.length) return;
      const subs = [];
      items.forEach((d) => { let s = subs.find((x) => x.name === d.sub); if (!s) subs.push((s = { name: d.sub, items: [] })); s.items.push(d); });
      const ce = (CURATED && CURATED.CAT_EN && CURATED.CAT_EN[c.name]) || {};
      const catTitle = isEn() ? `${ce.name || c.name} · ${c.name}` : c.name;
      const catBlurb = isEn() ? `${ce.blurb || c.blurb} · ${items.length} entries` : `${c.blurb} · ${items.length} 词`;
      html += `<section class="cat-block" style="--c:${c.color}"><div class="cat-head"><div class="g">${c.glyph}</div><div><h3>${catTitle}</h3><p>${catBlurb}</p></div></div>` +
        subs.map((s) => `<div class="sub-block"><div class="sub-title">${s.name}</div><div class="chips">${s.items.map((d) => `<button class="chip" data-id="${d.id}" title="${escapeHtml(d.desc)}"><span class="z">${isEn() ? escapeHtml(d.en) : d.zh}</span><span class="e">${isEn() ? (d.id + ' · ' + d.zh) : escapeHtml(d.en)}</span></button>`).join('')}</div></div>`).join('') +
        `</section>`;
    });
    root.innerHTML = html || `<div class="empty">没有找到「${escapeHtml(query)}」相关的感觉，试试在上方让 AI 帮你开今日爽方？</div>`;
    root.querySelectorAll('.chip').forEach((b) => b.onclick = () => { activeRxQueue = null; go(b.dataset.id, true); });
  }

  $('#search').addEventListener('input', (e) => { query = e.target.value.trim(); renderLexicon(); });
  $('#btn-random').onclick = () => { activeRxQueue = null; go(DATA[Math.floor(Math.random() * DATA.length)].id, true); };

  /* ---------------- HOME: 14-DAY EDITORIAL STRIP ---------------- */
  function renderDailyStrip() {
    const wrap = $('#daily-strip');
    if (!wrap || !CURATED) return;
    wrap.innerHTML = CURATED.DAILY_EDITORIAL_14.map((it) => {
      const d = byId[it.id];
      if (!d) return '';
      return `<button type="button" class="daily-pill" data-id="${d.id}">
        <span class="dp-day">${escapeHtml(it.day)}</span>
        <span class="dp-zh">${escapeHtml(d.zh)}</span>
        <span class="dp-tag">${escapeHtml(it.tag)}</span>
      </button>`;
    }).join('');
    wrap.querySelectorAll('.daily-pill').forEach((b) => {
      b.onclick = () => { activeRxQueue = null; go(b.dataset.id, true); };
    });
  }

  /* ---------------- HOME: AI TODAY'S PLEASURE PRESCRIPTION ---------------- */
  let selectedMood = '', selectedScene = 'home', rxSeed = 0, activeRxQueue = null;

  function initRxStation() {
    if (!CURATED || !$('#rx-mood-chips')) return;
    const renderChips = () => {
      $('#rx-mood-chips').innerHTML = CURATED.MOOD_CHIPS.map((m) =>
        `<button type="button" class="rx-chip ${selectedMood === m.id ? 'on' : ''}" data-mood="${m.id}">${isEn() ? (m.labelEn || m.label) : m.label}</button>`
      ).join('');
      $('#rx-scene-chips').innerHTML = CURATED.SCENE_CHIPS.map((s) =>
        `<button type="button" class="rx-chip ${selectedScene === s.id ? 'on' : ''}" data-scene="${s.id}">${isEn() ? (s.labelEn || s.label) : s.label}</button>`
      ).join('');

      $('#rx-mood-chips').querySelectorAll('.rx-chip').forEach((b) => {
        b.onclick = () => {
          selectedMood = selectedMood === b.dataset.mood ? '' : b.dataset.mood;
          renderChips();
          runPrescription(false);
        };
      });
      $('#rx-scene-chips').querySelectorAll('.rx-chip').forEach((b) => {
        b.onclick = () => {
          selectedScene = b.dataset.scene;
          renderChips();
          if (!$('#rx-result').classList.contains('hidden')) runPrescription(false);
        };
      });
    };
    renderChips();

    $('#rx-form').addEventListener('submit', (e) => {
      e.preventDefault();
      runPrescription(true);
    });
  }

  function buildCandidatePool(localRx, userText) {
    const ids = new Set(localRx.items.map((x) => x.id));
    // Add diverse stars across all 8 sensory categories so LLM has rich academic palette
    const palette = ['S001', 'S002', 'S004', 'S014', 'S016', 'S019', 'S134', 'S198', 'S199', 'S206', 'S209', 'S219', 'S226', 'S229', 'S241', 'S257', 'S260', 'S262', 'S282', 'S302', 'S309', 'S328', 'S329', 'S359', 'S363', 'S366', 'S381', 'S384', 'S393', 'S409', 'S411'];
    if (userText) {
      DATA.forEach((d) => {
        if (ids.size < 22 && userText.split('').some((ch) => ch.trim() && '雨雪茶咖海风夜火木甜脆琴泉寺花酒'.includes(ch) && (d.zh + d.desc).includes(ch))) {
          ids.add(d.id);
        }
      });
    }
    palette.forEach((id) => { if (ids.size < 24 && byId[id]) ids.add(id); });
    return Array.from(ids).map((id) => {
      const d = byId[id];
      const ex = CURATED.enrich(d);
      return { id: d.id, zh: d.zh, en: d.en, cat: d.cat, school: ex.school, desc: d.desc };
    });
  }

  async function runPrescription(preferAi) {
    const text = ($('#rx-input').value || '').trim();
    const btn = $('#rx-submit');
    rxSeed++;
    const localRx = CURATED.localPrescribe({ text, mood: selectedMood, scene: selectedScene, shuffleSeed: rxSeed, lang: currentLang });

    // Show instant local prescription first (or loading state when user submitted custom text for AI)
    if (!preferAi && !text) {
      renderRxResult(localRx);
      return;
    }

    btn.disabled = true;
    btn.textContent = isEn() ? 'Curating Sensory Rx…' : 'AI 正在调配五官爽方…';
    renderRxResult(localRx, true);

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 14000);
      const res = await fetch('/api/sensy-rx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          mood: selectedMood,
          scene: selectedScene,
          lang: currentLang,
          candidates: buildCandidatePool(localRx, text)
        }),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (res.ok) {
        const aiData = await res.json();
        if (aiData && Array.isArray(aiData.items) && aiData.items.length >= 3) {
          const roles = isEn()
            ? ['Primary Visual Reset', 'Psychoacoustic Companion', 'Tactile & Flavor Grounding']
            : ['主感官开爽', '颅内听觉伴侣', '现实落地回血'];
          const mergedItems = aiData.items.slice(0, 3).map((it, idx) => {
            const raw = byId[it.id] || byId[localRx.items[idx].id];
            const ex = CURATED.enrich(raw);
            return {
              role: it.role || roles[idx],
              id: raw.id,
              zh: raw.zh,
              en: raw.en,
              cat: raw.cat,
              school: isEn() ? ex.schoolEn : ex.school,
              why: it.why || (isEn() ? raw.en : raw.desc),
              action: it.action || (isEn() ? ex.nowEn : ex.now),
              goods: ex.goods
            };
          });
          renderRxResult({
            source: 'ai',
            title: aiData.title || localRx.title,
            diagnosis: aiData.diagnosis || localRx.diagnosis,
            ritual: aiData.ritual || localRx.ritual,
            items: mergedItems
          });
        }
      }
    } catch (e) {
      // Seamless fallback to already-rendered localRx
      renderRxResult(localRx);
    } finally {
      btn.disabled = false;
      btn.textContent = isEn() ? 'Get AI Sensory Rx ✦' : 'AI 开今日爽方 ✦';
    }
  }

  function renderRxResult(rx, isStreamingAi) {
    const box = $('#rx-result');
    box.classList.remove('hidden');
    const queueIds = rx.items.map((x) => x.id);
    const badgeTxt = isStreamingAi
      ? (isEn() ? 'AI Curator is tailoring your multisensory triad…' : 'AI 感官主理人正在结合你的描述深层定制…')
      : (rx.source === 'ai' ? (isEn() ? '✦ AI Curator Bespoke Rx' : '✦ AI 感官主理人定制处方') : (isEn() ? '⚡ Instant Sensory Graph Rx' : '⚡ 多感官图谱速配处方'));

    box.innerHTML = `
      <div class="rx-res-top">
        <div class="rx-res-title">
          <span>${escapeHtml(rx.title)}</span>
          <span class="rx-ai-tag">${escapeHtml(badgeTxt)}</span>
        </div>
        <button type="button" class="ui-btn ui-btn-accent" id="rx-play-all">${isEn() ? '▶ Start 3-Scene Journey' : '▶ 开启三联连爽漫游'}</button>
      </div>
      <p class="rx-diag"><strong>${isEn() ? 'Sensory Diagnosis: ' : '中传视听诊断：'}</strong>${escapeHtml(rx.diagnosis)}</p>
      <div class="rx-cards">
        ${rx.items.map((it) => {
          const c = catOf(it.cat);
          const mainT = isEn() ? it.en : it.zh;
          const subT = isEn() ? it.zh : it.en;
          const ex = CURATED ? CURATED.enrich(byId[it.id]) : null;
          const gList = it.goods || (ex && ex.goods) || [];
          const goodsLinks = gList.map((g) => {
            const gName = isEn() ? g.en : g.zh;
            const gTip = isEn() ? g.tagEn : g.tagZh;
            const gUrl = isEn() ? g.urlEn : g.urlZh;
            return `<a class="rx-good-a" href="${escapeHtml(gUrl)}" target="_blank" rel="noopener sponsored" title="${escapeHtml(gTip)}">🛍️ ${escapeHtml(gName)} ↗</a>`;
          }).join('');
          return `<div class="rx-card" role="button" tabindex="0" data-id="${it.id}" style="--c:${c.color};cursor:pointer">
            <div>
              <div class="rx-role">${escapeHtml(it.role)}</div>
              <div class="rx-school">${escapeHtml(it.school)}</div>
              <div class="rx-zh">${escapeHtml(mainT)}</div>
              <div class="rx-en">${escapeHtml(subT)}</div>
              <p class="rx-why">${escapeHtml(it.why)}</p>
              <div class="rx-act">👉 ${escapeHtml(it.action)}</div>
              ${goodsLinks ? `<div class="rx-shop-row">${goodsLinks}</div>` : ''}
            </div>
            <span class="rx-go">${isEn() ? `Launch Simulation (${it.id}) →` : `进入声画体验 (${it.id}) →`}</span>
          </div>`;
        }).join('')}
      </div>
      <p class="rx-ritual">✨ ${escapeHtml(rx.ritual)}</p>
    `;

    box.querySelectorAll('.rx-card').forEach((cardBtn) => {
      cardBtn.onclick = (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('a.rx-good-a')) return;
        activeRxQueue = queueIds;
        go(cardBtn.dataset.id, true);
      };
    });
    box.querySelector('#rx-play-all').onclick = () => {
      activeRxQueue = queueIds;
      go(queueIds[0], true);
    };
  }

  /* ---------------- AMBIENT HOME BACKGROUND ---------------- */
  const bg = $('#home-bg'), bgx = bg.getContext('2d');
  let mx = 0.5, my = 0.3, homeRaf = 0;
  window.addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; });
  function drawBg(now) {
    const t = now / 1000, w = (bg.width = innerWidth * 0.5), h = (bg.height = innerHeight * 0.5);
    bgx.fillStyle = '#07070a'; bgx.fillRect(0, 0, w, h);
    bgx.globalCompositeOperation = 'lighter';
    CATS.forEach((c, i) => {
      const a = t * 0.07 + i * 0.785;
      const x = w * (0.5 + 0.38 * Math.cos(a * 1.3 + i)) + (mx - 0.5) * w * 0.12 * (i % 3 - 1);
      const y = h * (0.45 + 0.35 * Math.sin(a + i * 2.1)) + (my - 0.5) * h * 0.12 * ((i + 1) % 3 - 1);
      const r = Math.min(w, h) * (0.35 + 0.1 * Math.sin(t * 0.3 + i));
      const g = bgx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c.color + '2a'); g.addColorStop(1, c.color + '00');
      bgx.fillStyle = g; bgx.fillRect(0, 0, w, h);
    });
    bgx.globalCompositeOperation = 'source-over';
    homeRaf = requestAnimationFrame(drawBg);
  }

  /* ---------------- EXPERIENCE ---------------- */
  const stage = $('#stage');
  let current = null, currentId = null, homeScroll = 0;

  let hintTimer = 0, capTimer = 0;
  const uiApi = {
    hint(text) { const h = $('#hint'); h.textContent = text; h.classList.toggle('show', !!text); clearTimeout(hintTimer); },
    caption(text, ms = 2600) { const c = $('#caption'); c.textContent = text; c.classList.add('show'); clearTimeout(capTimer); capTimer = setTimeout(() => c.classList.remove('show'), ms); },
  };

  function updateAudioUnlockPill() {
    const pill = $('#audio-unlock-pill');
    if (!pill) return;
    const ac = Sensy.audioHub.ctx;
    const running = ac && ac.state === 'running';
    pill.classList.toggle('hidden', !!running);
  }

  function unlockAudioNow() {
    const ac = Sensy.audioHub.ensure();
    if (ac && ac.state !== 'running' && ac.resume) {
      ac.resume().then(updateAudioUnlockPill).catch(() => {});
    }
    setTimeout(updateAudioUnlockPill, 80);
  }

  function fillCard(d) {
    const c = catOf(d.cat);
    const ex = CURATED ? CURATED.enrich(d) : null;
    const ce = (CURATED && CURATED.CAT_EN && CURATED.CAT_EN[d.cat]) || {};
    $('#exp').style.setProperty('--c', c.color);
    $('#crumb').innerHTML = `<b>${c.glyph}</b>${isEn() ? (ce.name || d.cat) : (d.cat + ' · ' + d.sub)}`;
    $('#c-school').textContent = ex ? (isEn() ? ex.schoolEn : ex.school) : d.cat;
    $('#c-id').textContent = d.id; $('#c-kind').textContent = d.kind;
    $('#c-zh').textContent = isEn() ? d.en : d.zh;
    $('#c-en').textContent = isEn() ? d.zh : d.en;
    $('#c-desc').textContent = d.desc;
    $('#c-now').textContent = ex ? (isEn() ? ex.nowEn : ex.now) : '';
    $('#c-trip').textContent = ex ? (isEn() ? ex.tripEn : ex.trip) : '';
    if ($('#lbl-c-now')) $('#lbl-c-now').textContent = isEn() ? '🏠 Try Now' : '🏠 此刻复刻';
    if ($('#lbl-c-trip')) $('#lbl-c-trip').textContent = isEn() ? '✈️ Best Spot' : '✈️ 满级现场';
    if ($('#lbl-c-shop')) $('#lbl-c-shop').textContent = isEn() ? '🛍️ Feel It IRL' : '🛍️ 开爽好物';

    const goodsEl = $('#c-goods');
    if (!window.HICUC_REVIEW_MODE && goodsEl && ex && Array.isArray(ex.goods)) {
      goodsEl.innerHTML = ex.goods.map((g) => {
        const nm = isEn() ? g.en : g.zh;
        const tip = isEn() ? g.tagEn : g.tagZh;
        const href = isEn() ? g.urlEn : g.urlZh;
        return `<a class="c-good-pill" href="${escapeHtml(href)}" target="_blank" rel="noopener sponsored" title="${escapeHtml(tip)}">${escapeHtml(nm)} ↗</a>`;
      }).join('');
    }

    const pairBtn = $('#c-pair-btn');
    if (ex && byId[ex.pairId]) {
      const p = byId[ex.pairId];
      pairBtn.textContent = isEn()
        ? `🔗 Synesthesia Pair: ${p.en} (${p.id}) ↗`
        : `🔗 通感搭档：${p.zh} (${p.id}) ↗`;
      pairBtn.onclick = () => go(p.id, true);
      pairBtn.classList.remove('hidden');
    } else {
      pairBtn.classList.add('hidden');
    }

    // Rx queue stepper button if user entered from an AI 3-item prescription
    const rxNextBtn = $('#btn-rx-next');
    if (activeRxQueue && activeRxQueue.includes(d.id)) {
      const idx = activeRxQueue.indexOf(d.id);
      const nextId = activeRxQueue[(idx + 1) % activeRxQueue.length];
      rxNextBtn.textContent = isEn()
        ? `Rx (${idx + 1}/${activeRxQueue.length}) · Next: ${byId[nextId].en} →`
        : `爽方 (${idx + 1}/${activeRxQueue.length}) · 下一味：${byId[nextId].zh} →`;
      rxNextBtn.onclick = () => go(nextId, true);
      rxNextBtn.classList.remove('hidden');
    } else {
      rxNextBtn.classList.add('hidden');
    }

    $('#c-note').textContent = d.note || '—';
    $('#c-src').textContent = [d.src1, d.src2].filter(Boolean).length ? '参考来源：' + [d.src1, d.src2].filter(Boolean).join(' · ') : '';
    document.querySelector('.c-note').open = false;
    document.title = `${d.zh} (${d.en}) · 感官爽感 Sensy`;
  }

  function startScene(id) {
    const d = byId[id]; if (!d) return;
    if (current) { current.dispose(); current = null; }
    stage.innerHTML = ''; stage.style.transform = '';
    uiApi.hint(''); $('#caption').classList.remove('show');
    fillCard(d);
    stage.classList.remove('fade-in'); void stage.offsetWidth; stage.classList.add('fade-in');
    uiApi.hint('移动 / 点击画面，去感受它');
    current = Sensy.run(stage, d, uiApi);
    currentId = id;
    updateAudioUnlockPill();
    poke();
  }

  function go(id, fromGesture) {
    if (fromGesture) unlockAudioNow();
    if (location.hash !== '#/' + id) location.hash = '#/' + id; else route();
  }
  function step(dir) {
    if (!currentId) return;
    const i = byId[currentId]._i; const n = DATA.length;
    go(DATA[(i + dir + n) % n].id, true);
  }

  function route() {
    const m = location.hash.match(/^#\/(S\d{3})/);
    if (m && byId[m[1]]) {
      if ($('#exp').classList.contains('hidden')) { homeScroll = window.scrollY; }
      $('#home').classList.add('hidden'); $('#exp').classList.remove('hidden');
      $('#gate').classList.add('hidden');
      cancelAnimationFrame(homeRaf);
      // Sensy 2.0: Zero-black-screen entry! Render live visual scene immediately; audio resumes seamlessly on first touch
      startScene(m[1]);
    } else {
      if (current) { current.dispose(); current = null; stage.innerHTML = ''; }
      currentId = null;
      if (window.SensyPoster) window.SensyPoster.close();
      $('#exp').classList.add('hidden'); $('#home').classList.remove('hidden');
      document.title = '感官爽感 · 沉浸模拟馆 & AI 五官开爽处方台';
      cancelAnimationFrame(homeRaf); homeRaf = requestAnimationFrame(drawBg);
      requestAnimationFrame(() => window.scrollTo(0, homeScroll));
    }
  }
  window.addEventListener('hashchange', route);

  // Unlock suspended WebAudio on first pointerdown anywhere inside #exp
  $('#exp').addEventListener('pointerdown', () => {
    const ac = Sensy.audioHub.ctx;
    if (!ac || ac.state !== 'running') unlockAudioNow();
  }, { passive: true });
  if ($('#audio-unlock-pill')) {
    $('#audio-unlock-pill').onclick = unlockAudioNow;
  }

  const pickRandom = () => {
    activeRxQueue = null;
    let d = DATA[Math.floor(Math.random() * DATA.length)];
    if (DATA.length > 1 && d.id === currentId) d = DATA[(d._i + 1) % DATA.length];
    go(d.id, true);
  };
  const openPoster = () => {
    if (!currentId || !byId[currentId] || !window.SensyPoster) return;
    const d = byId[currentId];
    window.SensyPoster.open(d, catOf(d.cat).color);
  };

  $('#btn-back').onclick = () => { location.hash = '#/'; };
  $('#btn-prev').onclick = () => step(-1);
  $('#btn-next').onclick = () => step(1);
  $('#btn-rand-exp').onclick = pickRandom;
  $('#btn-poster').onclick = openPoster;
  const toggleText = () => { $('#exp').classList.toggle('text-off'); $('#btn-text').classList.toggle('off'); };
  const toggleMute = () => { unlockAudioNow(); Sensy.audioHub.setMuted(!Sensy.audioHub.muted); $('#btn-mute').classList.toggle('off', Sensy.audioHub.muted); };
  $('#btn-text').onclick = toggleText;
  $('#btn-mute').onclick = toggleMute;

  window.addEventListener('keydown', (e) => {
    if ($('#exp').classList.contains('hidden')) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'Escape') {
      const pm = $('#poster-modal');
      if (pm && !pm.classList.contains('hidden')) window.SensyPoster.close();
      else location.hash = '#/';
    }
    else if (e.key === 'h' || e.key === 'H') toggleText();
    else if (e.key === 'm' || e.key === 'M') toggleMute();
    else if (e.key === 'r' || e.key === 'R') pickRandom();
    else if (e.key === 'p' || e.key === 'P') openPoster();
  });

  // idle dimming of UI
  let idleT = 0;
  function poke() { $('#exp').classList.remove('ui-idle'); clearTimeout(idleT); idleT = setTimeout(() => $('#exp').classList.add('ui-idle'), 5500); }
  ['pointermove', 'pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { if (currentId) poke(); }));

  function applyLangChrome() {
    document.documentElement.lang = isEn() ? 'en' : 'zh-CN';
    document.body.classList.toggle('lang-en', isEn());
    if ($('#btn-lang')) $('#btn-lang').textContent = isEn() ? '🌐 中文' : '🌐 EN';
    if ($('#btn-lang-exp')) $('#btn-lang-exp').textContent = isEn() ? '🌐 中' : '🌐 EN';
    if ($('#hero-kicker')) $('#hero-kicker').textContent = isEn()
      ? 'CUC MULTISENSORY AESTHETICS LAB · 415 INTERACTIVE SIMULATIONS'
      : 'CUC MULTISENSORY AESTHETICS · 中传视听与五官美学实验室';
    if ($('#hero-title')) $('#hero-title').innerHTML = isEn()
      ? '<span>Sensy</span><span>Atlas</span>'
      : '<span>感官</span><span>爽感</span>';
    if ($('#hero-sub')) $('#hero-sub').innerHTML = isEn()
      ? `Turn <b>${DATA.length}</b> academic terms from cinematography optics, psychoacoustics, game haptics, flavor rheology &amp; classical garden framing into interactive 60fps WebGL + WebAudio worlds.`
      : `把摄影光学、录音心理声学、游戏打击感与东方造园里的 <b id="count-total">${DATA.length}</b> 个专业学术词，做成点开就能「感到」的小世界与日常开爽说明书。`;
    if ($('#link-atlas')) $('#link-atlas').textContent = isEn() ? '📖 415 Encyclopedia' : '📖 415 百科图谱';
    if ($('#link-b2b')) $('#link-b2b').textContent = isEn() ? '💼 White-Label & Brand Partners' : '💼 机构授权 · 品牌联名';
    if ($('.rx-badge')) $('.rx-badge').textContent = isEn() ? '✦ Today’s Sensory Rx · AI Pleasure Curator' : '✦ 今日怎么爽 · AI 感官主理人问诊';
    if ($('.rx-sub')) $('.rx-sub').textContent = isEn()
      ? 'Describe your mood, weather, or weekend plan — AI prescribes a bespoke 3-sense reset from 415 terms'
      : '写下你今天的状态/天气/想去哪，AI 从 415 个专业感官词里为你定制「三联五官爽方」';
    if ($('#rx-input')) $('#rx-input').placeholder = isEn()
      ? 'Describe how today feels (e.g., brain-fried after 3 hours of Zoom calls on a freezing evening, want a cozy reset at home)…'
      : '自由描述今天的情况（如：刚开完3小时会脑子发木，外面零下刮大风，今晚想宅家回血）…';
    if ($('#rx-submit') && !$('#rx-submit').disabled) $('#rx-submit').textContent = isEn() ? 'Get AI Sensory Rx ✦' : 'AI 开今日爽方 ✦';
    if ($('#btn-random')) $('#btn-random').textContent = isEn() ? '🎲 Surprise Me (Random)' : '🎲 随机盲盒体验一个';
    if ($('#search')) $('#search').placeholder = isEn()
      ? 'Search 415 sensations: Blue hour, Water caustics, Tactile bump, ASMR, Petrichor, Hygge…'
      : '在 415 词库中检索：蓝调时刻、回甘、段落感、声音调味、框景……';
    if ($('#btn-back')) $('#btn-back').textContent = isEn() ? '← Atlas & AI Rx' : '← 问诊与词库';
    if ($('#btn-poster')) $('#btn-poster').textContent = isEn() ? '📸 Export 3:4 Cards' : '📸 生成日签套图';
    if ($('#audio-unlock-pill')) $('#audio-unlock-pill').textContent = isEn() ? '🔊 Tap canvas to enable spatial audio' : '🔊 轻触画面开启通感音效';
  }

  function toggleLang() {
    currentLang = isEn() ? 'zh' : 'en';
    try { localStorage.setItem('_sensy_lang', currentLang); } catch (e) {}
    applyLangChrome();
    renderNav();
    initRxStation();
    renderLexicon();
    if (!$('#rx-result').classList.contains('hidden')) runPrescription(false);
    if (currentId && byId[currentId]) fillCard(byId[currentId]);
  }
  if ($('#btn-lang')) $('#btn-lang').onclick = toggleLang;
  if ($('#btn-lang-exp')) $('#btn-lang-exp').onclick = toggleLang;

  applyLangChrome(); renderNav(); renderDailyStrip(); initRxStation(); renderLexicon(); route();
})();
