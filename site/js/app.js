(function () {
  'use strict';
  const DATA = window.SENSY_DATA, CATS = window.SENSY_CATS;
  const $ = (s) => document.querySelector(s);
  const catOf = (name) => CATS.find((c) => c.name === name) || CATS[0];
  const byId = {}; DATA.forEach((d, i) => { byId[d.id] = d; d._i = i; });

  /* ---------------- HOME ---------------- */
  let filterCat = null, query = '';
  $('#count-total').textContent = DATA.length;

  function renderNav() {
    const nav = $('#sense-nav');
    const counts = {}; DATA.forEach((d) => (counts[d.cat] = (counts[d.cat] || 0) + 1));
    nav.innerHTML = `<button class="sense-tab ${!filterCat ? 'on' : ''}" data-c="" style="--c:#f3efe8"><div class="g">全</div><div class="n">全部感官</div><div class="k">${DATA.length} 词</div></button>` +
      CATS.map((c) => `<button class="sense-tab ${filterCat === c.name ? 'on' : ''}" data-c="${c.name}" style="--c:${c.color}"><div class="g">${c.glyph}</div><div class="n">${c.name}</div><div class="k">${counts[c.name] || 0} 词</div></button>`).join('');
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
    return (d.zh + d.en + d.sub + d.desc + d.id).toLowerCase().includes(q);
  }

  function renderLexicon() {
    const root = $('#lexicon');
    let html = '';
    CATS.forEach((c) => {
      const items = DATA.filter((d) => d.cat === c.name && match(d));
      if (!items.length) return;
      const subs = [];
      items.forEach((d) => { let s = subs.find((x) => x.name === d.sub); if (!s) subs.push((s = { name: d.sub, items: [] })); s.items.push(d); });
      html += `<section class="cat-block" style="--c:${c.color}"><div class="cat-head"><div class="g">${c.glyph}</div><div><h3>${c.name}</h3><p>${c.blurb} · ${items.length} 词</p></div></div>` +
        subs.map((s) => `<div class="sub-block"><div class="sub-title">${s.name}</div><div class="chips">${s.items.map((d) => `<button class="chip" data-id="${d.id}" title="${escapeHtml(d.desc)}"><span class="z">${d.zh}</span><span class="e">${escapeHtml(d.en)}</span></button>`).join('')}</div></div>`).join('') +
        `</section>`;
    });
    root.innerHTML = html || `<div class="empty">没有找到「${escapeHtml(query)}」相关的感觉，换个词试试？</div>`;
    root.querySelectorAll('.chip').forEach((b) => b.onclick = () => go(b.dataset.id, true));
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  $('#search').addEventListener('input', (e) => { query = e.target.value.trim(); renderLexicon(); });
  $('#btn-random').onclick = () => go(DATA[Math.floor(Math.random() * DATA.length)].id, true);

  // ambient home background: drifting colour blobs that react to cursor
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
  const stage = $('#stage'), ui = $('#ui');
  let current = null, currentId = null, homeScroll = 0;

  let hintTimer = 0, capTimer = 0;
  const uiApi = {
    hint(text) { const h = $('#hint'); h.textContent = text; h.classList.toggle('show', !!text); clearTimeout(hintTimer); },
    caption(text, ms = 2600) { const c = $('#caption'); c.textContent = text; c.classList.add('show'); clearTimeout(capTimer); capTimer = setTimeout(() => c.classList.remove('show'), ms); },
  };

  function fillCard(d) {
    const c = catOf(d.cat);
    $('#exp').style.setProperty('--c', c.color);
    $('#crumb').innerHTML = `<b>${c.glyph}</b>${d.cat} · ${d.sub}`;
    $('#c-id').textContent = d.id; $('#c-kind').textContent = d.kind;
    $('#c-zh').textContent = d.zh; $('#c-en').textContent = d.en;
    $('#c-desc').textContent = d.desc; $('#c-note').textContent = d.note || '—';
    $('#c-src').textContent = [d.src1, d.src2].filter(Boolean).length ? '参考来源：' + [d.src1, d.src2].filter(Boolean).join(' · ') : '';
    document.querySelector('.c-note').open = false;
    document.title = `${d.zh} · 感官爽感`;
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
    poke();
  }

  function go(id, fromGesture) {
    if (fromGesture) Sensy.audioHub.ensure();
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
      cancelAnimationFrame(homeRaf);
      const ac = Sensy.audioHub.ctx;
      if (!ac || ac.state !== 'running') {
        // need a user gesture for audio
        const gate = $('#gate'); $('#gate-title').textContent = byId[m[1]].zh; gate.classList.remove('hidden');
        gate.onclick = () => { Sensy.audioHub.ensure(); gate.classList.add('hidden'); startScene(m[1]); };
        fillCard(byId[m[1]]);
        if (current) { current.dispose(); current = null; stage.innerHTML = ''; }
        return;
      }
      $('#gate').classList.add('hidden');
      startScene(m[1]);
    } else {
      if (current) { current.dispose(); current = null; stage.innerHTML = ''; }
      currentId = null;
      $('#exp').classList.add('hidden'); $('#home').classList.remove('hidden');
      document.title = '感官爽感 · 沉浸模拟馆';
      cancelAnimationFrame(homeRaf); homeRaf = requestAnimationFrame(drawBg);
      requestAnimationFrame(() => window.scrollTo(0, homeScroll));
    }
  }
  window.addEventListener('hashchange', route);

  const pickRandom = () => {
    let d = DATA[Math.floor(Math.random() * DATA.length)];
    if (DATA.length > 1 && d.id === currentId) d = DATA[(d._i + 1) % DATA.length];
    go(d.id, true);
  };
  $('#btn-back').onclick = () => { location.hash = '#/'; };
  $('#btn-prev').onclick = () => step(-1);
  $('#btn-next').onclick = () => step(1);
  $('#btn-rand-exp').onclick = pickRandom;
  const toggleText = () => { $('#exp').classList.toggle('text-off'); $('#btn-text').classList.toggle('off'); };
  const toggleMute = () => { Sensy.audioHub.setMuted(!Sensy.audioHub.muted); $('#btn-mute').classList.toggle('off', Sensy.audioHub.muted); };
  $('#btn-text').onclick = toggleText;
  $('#btn-mute').onclick = toggleMute;
  window.addEventListener('keydown', (e) => {
    if ($('#exp').classList.contains('hidden')) return;
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'Escape') location.hash = '#/';
    else if (e.key === 'h' || e.key === 'H') toggleText();
    else if (e.key === 'm' || e.key === 'M') toggleMute();
    else if (e.key === 'r' || e.key === 'R') pickRandom();
  });

  // idle dimming of UI
  let idleT = 0;
  function poke() { $('#exp').classList.remove('ui-idle'); clearTimeout(idleT); idleT = setTimeout(() => $('#exp').classList.add('ui-idle'), 5000); }
  ['pointermove', 'pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { if (currentId) poke(); }));

  renderNav(); renderLexicon(); route();
})();
