/* =========================================================================
 * Sensy 2.0 — 1-Click Xiaohongshu 3:4 (1080×1440) 3-Slide Visual Card Suite
 * & WeChat Caption Generator (includes zero-dependency ISO QR Code encoder)
 * ========================================================================= */
(function () {
  'use strict';

  /* ---------------- Pure JS ISO/IEC 18004 QR Encoder (Version 2-L, 25×25) ---------------- */
  function encodeQrMatrix(text) {
    const utf8 = Array.from(new TextEncoder().encode(text));
    // Version 2-L supports up to 32 bytes; Version 3-L (29×29) supports up to 53 bytes
    const ver = utf8.length <= 32 ? 2 : 3;
    const size = 17 + ver * 4;
    const dataBytesLen = ver === 2 ? 34 : 55;
    const ecBytesLen = ver === 2 ? 10 : 15;
    const alignCenter = ver === 2 ? 18 : 22;

    const grid = Array.from({ length: size }, () => new Uint8Array(size));
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));
    const setMod = (r, c, dark) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        grid[r][c] = dark ? 1 : 0;
        reserved[r][c] = 1;
      }
    };

    // Finder patterns + white separators
    const placeFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r0 + dr, c0 + dc, dark);
        }
      }
    };
    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment pattern
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        setMod(alignCenter + dr, alignCenter + dc, dark);
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!reserved[6][i]) setMod(6, i, i % 2 === 0);
      if (!reserved[i][6]) setMod(i, 6, i % 2 === 0);
    }
    // Dark module & reserve format info slots
    setMod(4 * ver + 9, 8, true);
    for (let i = 0; i < 9; i++) {
      if (!reserved[8][i]) reserved[8][i] = 1;
      if (!reserved[i][8]) reserved[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      reserved[8][size - 1 - i] = 1;
      reserved[size - 1 - i][8] = 1;
    }

    // Build bit stream: Byte mode (0100) + 8-bit length + bytes + terminator + pad
    const bits = [];
    const pushBits = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    pushBits(0b0100, 4);
    pushBits(utf8.length, 8);
    utf8.forEach((b) => pushBits(b, 8));
    const maxBits = dataBytesLen * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    let padIdx = 0;
    while (codewords.length < dataBytesLen) {
      codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
      padIdx++;
    }

    // GF(256) Reed-Solomon EC (poly 0x11d)
    const exp = new Uint8Array(512), log = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
      exp[i] = x; log[x] = i;
      x <<= 1; if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : exp[log[a] + log[b]]);

    let gen = [1];
    for (let i = 0; i < ecBytesLen; i++) {
      const next = new Array(gen.length + 1).fill(0);
      const root = exp[i];
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= gfMul(gen[j], root);
      }
      gen = next;
    }

    const rem = new Uint8Array(ecBytesLen);
    for (const cw of codewords) {
      const factor = cw ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecBytesLen - 1] = 0;
      for (let j = 0; j < ecBytesLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }

    const allBits = [];
    codewords.forEach((b) => { for (let i = 7; i >= 0; i--) allBits.push((b >>> i) & 1); });
    rem.forEach((b) => { for (let i = 7; i >= 0; i--) allBits.push((b >>> i) & 1); });

    // Place data bits in upward/downward 2-column zig-zag with Mask 0 ((r+c)%2===0)
    let bitIdx = 0, upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? (size - 1 - step) : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = right - dc;
          if (!reserved[r][c]) {
            const rawBit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            const masked = ((r + c) % 2 === 0) ? (rawBit ^ 1) : rawBit;
            grid[r][c] = masked;
          }
        }
      }
      upward = !upward;
    }

    // Write Format Info for ECC-L (01) + Mask 0 (000) => 0x77c4 (15 bits, bit 14 MSB .. bit 0 LSB)
    const fmt = 0x77c4;
    const fbit = (i) => (fmt >>> i) & 1;
    // Around top-left
    const tlCoords = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) grid[tlCoords[i][0]][tlCoords[i][1]] = fbit(14 - i);
    // Split bottom-left & top-right
    for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = fbit(14 - i);
    for (let i = 7; i < 15; i++) grid[8][size - 15 + i] = fbit(14 - i);

    return { grid, size };
  }

  function drawQr(ctx, url, x, y, boxSize, fg = '#0b0b10', bg = '#f6f2ea') {
    const { grid, size } = encodeQrMatrix(url);
    ctx.save();
    ctx.fillStyle = bg;
    roundRect(ctx, x, y, boxSize, boxSize, 16);
    ctx.fill();
    const quiet = 2.5;
    const cell = boxSize / (size + quiet * 2);
    ctx.fillStyle = fg;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) {
          ctx.fillRect(
            Math.round(x + (c + quiet) * cell),
            Math.round(y + (r + quiet) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
    ctx.restore();
  }

  /* ---------------- Canvas Typography & Layout Helpers ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 8) {
    const chars = Array.from(String(text || ''));
    let line = '', lineCount = 0;
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lineCount++;
        if (lineCount >= maxLines) {
          ctx.fillText(line.slice(0, -1) + '…', x, y);
          return y + lineHeight;
        }
        ctx.fillText(line, x, y);
        line = chars[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
    }
    return y;
  }

  function drawBaseBackground(ctx, W, H, accentHex) {
    ctx.fillStyle = '#08090e';
    ctx.fillRect(0, 0, W, H);

    const g1 = ctx.createRadialGradient(W * 0.18, H * 0.12, 20, W * 0.18, H * 0.12, W * 0.72);
    g1.addColorStop(0, accentHex + '3a');
    g1.addColorStop(1, accentHex + '00');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W * 0.85, H * 0.88, 20, W * 0.85, H * 0.88, W * 0.65);
    g2.addColorStop(0, '#9fb8ff26');
    g2.addColorStop(1, '#9fb8ff00');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Subtle editorial frame border
    ctx.strokeStyle = 'rgba(255,255,255,0.11)';
    ctx.lineWidth = 2;
    roundRect(ctx, 36, 36, W - 72, H - 72, 32);
    ctx.stroke();
  }

  function drawTopHeader(ctx, W, entry, ex, accentHex, slideTag) {
    ctx.fillStyle = accentHex;
    ctx.font = '600 24px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText(ex.school, 76, 102);

    ctx.fillStyle = 'rgba(243,239,232,0.52)';
    ctx.font = '500 22px system-ui, sans-serif';
    const rightTxt = `${entry.id} / 415 · ${slideTag}`;
    const rw = ctx.measureText(rightTxt).width;
    ctx.fillText(rightTxt, W - 76 - rw, 102);

    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(76, 130);
    ctx.lineTo(W - 76, 130);
    ctx.stroke();
  }

  function captureStageVisual(ctx, x, y, w, h, accentHex, entry) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 28);
    ctx.clip();

    // Dark base
    ctx.fillStyle = '#0d1018';
    ctx.fillRect(x, y, w, h);

    // Capture live WebGL or 2D canvases inside #stage
    const canvases = document.querySelectorAll('#stage canvas.scene-canvas');
    let drewLive = false;
    canvases.forEach((cv) => {
      if (cv.width > 0 && cv.height > 0) {
        try {
          const srcRatio = cv.width / cv.height;
          const dstRatio = w / h;
          let sx = 0, sy = 0, sw = cv.width, sh = cv.height;
          if (srcRatio > dstRatio) {
            sw = cv.height * dstRatio;
            sx = (cv.width - sw) / 2;
          } else {
            sh = cv.width / dstRatio;
            sy = (cv.height - sh) / 2;
          }
          ctx.drawImage(cv, sx, sy, sw, sh, x, y, w, h);
          drewLive = true;
        } catch (e) {}
      }
    });

    if (!drewLive) {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, accentHex + '66');
      grad.addColorStop(0.5, '#171b2e');
      grad.addColorStop(1, '#090a10');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    }

    // Subtle bottom gradient vignette inside frame
    const vig = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h);
    vig.addColorStop(0, 'rgba(8,9,14,0)');
    vig.addColorStop(1, 'rgba(8,9,14,0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(x, y, w, h);

    // Watermark glyph inside artwork corner
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '500 22px "PingFang SC", sans-serif';
    ctx.fillText(`✦ ${entry.cat} · ${entry.sub}`, x + 28, y + h - 26);

    ctx.restore();

    ctx.strokeStyle = accentHex + '66';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 28);
    ctx.stroke();
  }

  /* ---------------- Render 3 Slides (1080 × 1440 each) ---------------- */
  function renderSlides(entry, ex, pairEntry, accentHex, brandSign) {
    const W = 1080, H = 1440;
    const today = new Date().toISOString().slice(0, 10);
    const shareUrl = `https://hicuc.com/#/${entry.id}`;

    // SLIDE 1: Cover Hook + Live Scene Frame
    const c1 = document.createElement('canvas'); c1.width = W; c1.height = H;
    const g1 = c1.getContext('2d');
    drawBaseBackground(g1, W, H, accentHex);
    drawTopHeader(g1, W, entry, ex, accentHex, '01/03 感官日签');

    captureStageVisual(g1, 76, 162, W - 152, 620, accentHex, entry);

    // Giant Serif Title
    g1.fillStyle = '#f6f2ea';
    const titleSize = entry.zh.length > 6 ? 78 : 96;
    g1.font = `900 ${titleSize}px "Songti SC", "STSong", "Noto Serif SC", serif`;
    g1.fillText(entry.zh, 76, 892);

    g1.fillStyle = accentHex;
    g1.font = '500 32px system-ui, -apple-system, sans-serif';
    g1.fillText(entry.en, 78, 944);

    // Curiosity Hook Box
    g1.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(g1, 76, 990, W - 152, 265, 24);
    g1.fill();
    g1.strokeStyle = 'rgba(255,255,255,0.12)';
    g1.stroke();

    g1.fillStyle = accentHex;
    g1.font = '600 23px "PingFang SC", sans-serif';
    g1.fillText('💡 今日五官发问', 110, 1044);

    g1.fillStyle = '#f3efe8';
    g1.font = '600 36px "PingFang SC", "Noto Sans SC", sans-serif';
    wrapText(g1, ex.hook, 110, 1108, W - 220, 54, 3);

    g1.fillStyle = 'rgba(243,239,232,0.48)';
    g1.font = '400 22px "PingFang SC", sans-serif';
    g1.fillText(`${brandSign} · ${today}`, 76, 1348);
    const swipeTxt = '左滑看怎么零成本爽到它 →';
    g1.fillStyle = accentHex;
    g1.fillText(swipeTxt, W - 76 - g1.measureText(swipeTxt).width, 1348);

    // SLIDE 2: CUC Academic Breakdown & Synesthesia Pairing
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    const g2 = c2.getContext('2d');
    drawBaseBackground(g2, W, H, accentHex);
    drawTopHeader(g2, W, entry, ex, accentHex, '02/03 学院派拆解');

    g2.fillStyle = '#f6f2ea';
    g2.font = '900 56px "Songti SC", "Noto Serif SC", serif';
    g2.fillText(`为什么「${entry.zh}」这么爽？`, 76, 224);

    // Block 1: Sensory Mechanism
    g2.fillStyle = 'rgba(255,255,255,0.045)';
    roundRect(g2, 76, 276, W - 152, 310, 26);
    g2.fill();
    g2.fillStyle = accentHex;
    g2.font = '600 25px "PingFang SC", sans-serif';
    g2.fillText(`01 · 五官爽点机制（${entry.kind}）`, 114, 336);
    g2.fillStyle = '#f3efe8';
    g2.font = '500 36px "PingFang SC", sans-serif';
    wrapText(g2, entry.desc, 114, 404, W - 228, 56, 3);

    // Block 2: Academic Boundary / Nuance
    g2.fillStyle = 'rgba(255,255,255,0.045)';
    roundRect(g2, 76, 622, W - 152, 310, 26);
    g2.fill();
    g2.fillStyle = '#9fb8ff';
    g2.font = '600 25px "PingFang SC", sans-serif';
    g2.fillText('02 · 专业辨析（很多人误会的一点）', 114, 682);
    g2.fillStyle = '#e2ddd3';
    g2.font = '400 33px "PingFang SC", sans-serif';
    wrapText(g2, entry.note || '关键在于恰到好处的对比与边界，而非盲目堆叠刺激强度。', 114, 748, W - 228, 52, 3);

    // Block 3: Cross-sensory Pairing
    g2.fillStyle = 'rgba(255,255,255,0.055)';
    roundRect(g2, 76, 968, W - 152, 300, 26);
    g2.fill();
    g2.strokeStyle = accentHex + '55';
    g2.stroke();
    g2.fillStyle = '#95e0a6';
    g2.font = '600 25px "PingFang SC", sans-serif';
    g2.fillText('03 · 跨感官叠 Buff 搭档推荐', 114, 1028);
    if (pairEntry) {
      g2.fillStyle = '#fff';
      g2.font = '700 36px "Songti SC", serif';
      g2.fillText(`${pairEntry.zh} (${pairEntry.en})`, 114, 1092);
      g2.fillStyle = '#cfcac0';
      g2.font = '400 30px "PingFang SC", sans-serif';
      wrapText(g2, `搭配效果：${pairEntry.desc}`, 114, 1152, W - 228, 46, 2);
    }

    g2.fillStyle = 'rgba(243,239,232,0.48)';
    g2.font = '400 22px "PingFang SC", sans-serif';
    g2.fillText(brandSign, 76, 1348);
    const s2Next = '左滑看今晚 3 分钟实操清单 →';
    g2.fillStyle = accentHex;
    g2.fillText(s2Next, W - 76 - g2.measureText(s2Next).width, 1348);

    // SLIDE 3: Real-World 3-Min Action + Travel Spot + Scannable QR Code
    const c3 = document.createElement('canvas'); c3.width = W; c3.height = H;
    const g3 = c3.getContext('2d');
    drawBaseBackground(g3, W, H, accentHex);
    drawTopHeader(g3, W, entry, ex, accentHex, '03/03 开爽实操单');

    g3.fillStyle = '#f6f2ea';
    g3.font = '900 54px "Songti SC", "Noto Serif SC", serif';
    g3.fillText('今日五官开爽行动指南', 76, 224);

    // 0-Yuan Home Action
    g3.fillStyle = 'rgba(255,255,255,0.055)';
    roundRect(g3, 76, 276, W - 152, 360, 26);
    g3.fill();
    g3.strokeStyle = accentHex + '66';
    g3.stroke();
    g3.fillStyle = accentHex;
    g3.font = '600 27px "PingFang SC", sans-serif';
    g3.fillText('🏠 此刻 0 元复刻（今晚就能试）', 114, 340);
    g3.fillStyle = '#f6f2ea';
    g3.font = '500 36px "PingFang SC", sans-serif';
    wrapText(g3, ex.now, 114, 412, W - 228, 56, 4);

    // Full-Level Travel / City Spot
    g3.fillStyle = 'rgba(255,255,255,0.045)';
    roundRect(g3, 76, 672, W - 152, 290, 26);
    g3.fill();
    g3.fillStyle = '#ff9fb8';
    g3.font = '600 27px "PingFang SC", sans-serif';
    g3.fillText('✈️ 满级爽感目的地（周末 / 旅行必去）', 114, 736);
    g3.fillStyle = '#ece7de';
    g3.font = '500 35px "PingFang SC", sans-serif';
    wrapText(g3, ex.trip, 114, 806, W - 228, 54, 3);

    // Bottom QR Callout Box
    g3.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(g3, 76, 1004, W - 152, 276, 28);
    g3.fill();

    drawQr(g3, shareUrl, W - 76 - 236, 1032, 220, '#0a0b10', '#f6f2ea');

    g3.fillStyle = '#fff';
    g3.font = '700 34px "PingFang SC", sans-serif';
    g3.fillText('戴上耳机 · 在线亲手摸到这个感觉', 114, 1084);
    g3.fillStyle = '#cfcac0';
    g3.font = '400 26px "PingFang SC", sans-serif';
    wrapText(g3, `长按/扫码直达 ${shareUrl} 实时声画模拟，或输入你今天的状态让 AI 开专属五官爽方。`, 114, 1138, W - 460, 42, 3);

    g3.fillStyle = accentHex;
    g3.font = '600 24px "PingFang SC", sans-serif';
    g3.fillText(brandSign, 114, 1246);

    return [
      { name: `${entry.id}-${entry.zh}-1-封面.png`, canvas: c1 },
      { name: `${entry.id}-${entry.zh}-2-原理.png`, canvas: c2 },
      { name: `${entry.id}-${entry.zh}-3-实操.png`, canvas: c3 }
    ];
  }

  function buildSocialCaption(entry, ex, pairEntry) {
    return [
      `【标题】${ex.hook}`,
      '',
      `很多人平时都有过这种说不出口的“暗爽瞬间”，但在 ${ex.school.replace(/^[^\s]+\s/, '')} 里，它其实有一个专门的学术名字——「${entry.zh}（${entry.en}）」。`,
      '',
      `✦ 为什么你的五官会觉得爽？`,
      `${entry.desc}`,
      `${entry.note ? '💡 专业冷知识：' + entry.note : ''}`,
      '',
      `🏠 今晚 0 元就能爽到的复刻动作：`,
      `${ex.now}`,
      '',
      `✈️ 这个感觉的旅行/线下满级现场：`,
      `${ex.trip}`,
      pairEntry ? `\n🔗 跨感官叠 Buff 搭配：试试配着「${pairEntry.zh}（${pairEntry.en}）」一起体验，颅内舒适度直接翻倍！` : '',
      '',
      `🎧 我把这 415 个中传专业感官词做成了能直接用手指和耳机交互的小世界，点进 hicuc.com/#/${entry.id} 就能在线感受，还能输入你今天的心情让 AI 给你开今日五官爽方～`,
      '',
      `💬 你生活中最无法抗拒的一个“五官暗爽瞬间”是什么？评论区告诉我，我来帮你查它的学术真名！`,
      '',
      `#感官爽感 #五官开爽指南 #中传美学 #生活松弛感 #${entry.zh.replace(/[／/\s]/g, '')} #周末去哪儿 #审美积累 #解压小技巧`
    ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
  }

  /* ---------------- Modal Controller ---------------- */
  let modalEl = null;
  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.id = 'poster-modal';
    modalEl.className = 'poster-modal hidden';
    modalEl.innerHTML = `
      <div class="poster-dialog" role="dialog" aria-label="生成小红书与公众号日签套图">
        <div class="poster-head">
          <div>
            <div class="poster-kicker">XIAOHONGSHU 3:4 · 1080×1440 高清三联套卡</div>
            <h3 id="poster-title">生成今日爽感日签</h3>
          </div>
          <button type="button" class="ui-btn" id="poster-close">关闭 ✕</button>
        </div>
        <div class="poster-slides" id="poster-slides"></div>
        <div class="poster-controls">
          <label class="poster-brand-lbl">
            <span>海报署名角标：</span>
            <input type="text" id="poster-brand-in" maxlength="36" />
          </label>
          <div class="poster-btns">
            <button type="button" class="btn-primary" id="poster-dl-all">⬇️ 一键下载全套 3 张高清图</button>
          </div>
        </div>
        <div class="poster-copy-box">
          <div class="poster-copy-head">
            <span>📕 配套小红书 / 公众号文案（已自动填好痛点钩子、实操与标签）</span>
            <button type="button" class="ui-btn" id="poster-copy-btn">📋 一键复制文案</button>
          </div>
          <textarea id="poster-caption" rows="5" readonly></textarea>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
    modalEl.addEventListener('click', (e) => { if (e.target === modalEl) close(); });
    modalEl.querySelector('#poster-close').onclick = close;
    return modalEl;
  }

  function close() {
    if (modalEl) modalEl.classList.add('hidden');
  }

  function open(entry, catColor) {
    if (!entry || !window.SensyCurated) return;
    const modal = ensureModal();
    const DATA = window.SENSY_DATA || [];
    const ex = window.SensyCurated.enrich(entry);
    const pairEntry = DATA.find((d) => d.id === ex.pairId) || DATA[0];
    const brandIn = modal.querySelector('#poster-brand-in');
    let savedBrand = '感官爽感实验室 · hicuc.com';
    try { savedBrand = localStorage.getItem('_sensy_brand') || savedBrand; } catch (e) {}
    brandIn.value = savedBrand;

    modal.querySelector('#poster-title').textContent = `${entry.id} ${entry.zh} · 小红书/公众号日签套图`;
    const captionEl = modal.querySelector('#poster-caption');
    captionEl.value = buildSocialCaption(entry, ex, pairEntry);

    let currentSlides = [];
    const drawAll = () => {
      const sign = brandIn.value.trim() || '感官爽感实验室 · hicuc.com';
      try { localStorage.setItem('_sensy_brand', sign); } catch (e) {}
      currentSlides = renderSlides(entry, ex, pairEntry, catColor || '#ffcf6b', sign);
      const wrap = modal.querySelector('#poster-slides');
      wrap.innerHTML = '';
      currentSlides.forEach((sl, idx) => {
        const item = document.createElement('div');
        item.className = 'poster-slide-item';
        const img = document.createElement('img');
        img.src = sl.canvas.toDataURL('image/png');
        img.alt = sl.name;
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'ui-btn poster-single-dl';
        dlBtn.textContent = `下载图 ${idx + 1}`;
        dlBtn.onclick = () => triggerDownload(sl.canvas, sl.name);
        item.appendChild(img);
        item.appendChild(dlBtn);
        wrap.appendChild(item);
      });
    };

    brandIn.oninput = drawAll;
    modal.querySelector('#poster-dl-all').onclick = () => {
      currentSlides.forEach((sl, i) => {
        setTimeout(() => triggerDownload(sl.canvas, sl.name), i * 220);
      });
    };
    const copyBtn = modal.querySelector('#poster-copy-btn');
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(captionEl.value);
        copyBtn.textContent = '✅ 已复制文案！';
        setTimeout(() => { copyBtn.textContent = '📋 一键复制文案'; }, 1800);
      } catch (e) {
        captionEl.select();
        document.execCommand('copy');
        copyBtn.textContent = '✅ 已复制！';
      }
    };

    drawAll();
    modal.classList.remove('hidden');
  }

  function triggerDownload(canvas, filename) {
    const a = document.createElement('a');
    a.download = filename;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  window.SensyPoster = { open, close, encodeQrMatrix };
})();
