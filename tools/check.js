// Usage: node tools/check.js [--ids S001,S002 | --range S001-S035] [--shots dir] [--wait ms]
// Loads the site in headless Chrome, visits each entry, reports JS errors / missing mappings,
// optionally saves screenshots (after an interaction burst) for visual review.
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const site = 'file://' + path.resolve(__dirname, '../site/index.html');
const shots = opt('--shots', null);
const wait = +opt('--wait', 1500);

const guard = setTimeout(() => { console.log('GLOBAL TIMEOUT'); process.exit(2); }, 15 * 60 * 1000);
(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    protocolTimeout: 30000,
    args: ['--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required'],
    defaultViewport: { width: 1280, height: 800 },
  });
  const page = (await browser.pages())[0] || (await browser.newPage());
  await page.setViewport({ width: 1280, height: 800 });
  let errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));
  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await new Promise((r) => setTimeout(r, 500));
  const info = await page.evaluate(() => {
    const ids = window.SENSY_DATA.map((d) => d.id);
    const missingMap = ids.filter((id) => !Sensy.mapping[id]);
    const missingScene = ids.filter((id) => Sensy.mapping[id] && !Sensy.scenes[Sensy.mapping[id].scene]);
    const noHint = ids.filter((id) => Sensy.mapping[id] && !Sensy.mapping[id].hint);
    return { ids, missingMap, missingScene, noHint, nScenes: Object.keys(Sensy.scenes).length };
  });
  if (errs.length) { console.log('LOAD ERRORS:\n  ' + errs.join('\n  ')); }
  let ids = info.ids;
  if (opt('--ids')) ids = opt('--ids').split(',');
  if (opt('--range')) { const [a, b] = opt('--range').split('-'); ids = ids.filter((id) => id >= a && id <= b); }
  console.log(`scenes registered: ${info.nScenes}`);
  const inScope = (arr) => arr.filter((id) => ids.includes(id));
  console.log(`missing mapping (${inScope(info.missingMap).length}): ${inScope(info.missingMap).join(',')}`);
  console.log(`mapped to unknown scene: ${inScope(info.missingScene).join(',')}`);
  console.log(`no hint: ${inScope(info.noHint).join(',')}`);
  if (shots) fs.mkdirSync(shots, { recursive: true });
  // enable audio
  await page.evaluate(() => Sensy.audioHub.ensure());
  let bad = 0;
  for (const id of ids) {
    errs = [];
    await page.evaluate((id) => { location.hash = '#/' + id; }, id);
    await new Promise((r) => setTimeout(r, wait * 0.5));
    // interaction burst: move, press, drag, release, click
    try {
      await page.mouse.move(700, 350);
      await page.mouse.move(900, 300, { steps: 6 });
      await page.mouse.down();
      await page.mouse.move(820, 420, { steps: 8 });
      await new Promise((r) => setTimeout(r, 250));
      await page.mouse.up();
      await page.mouse.click(760, 330);
    } catch (e) {}
    await new Promise((r) => setTimeout(r, wait * 0.5));
    const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 500) requestAnimationFrame(f); else res(Math.round(n * 2)); }; requestAnimationFrame(f); }));
    if (shots) await page.screenshot({ path: path.join(shots, id + '.jpg'), type: 'jpeg', quality: 60 });
    const real = errs.filter((e) => !/AudioContext was not allowed|GPU stall|GroupMarkerNotSet|WebGL: too many|mapping overwritten/i.test(e));
    if (real.length) { bad++; console.log(`✗ ${id}  fps≈${fps}\n    ` + real.slice(0, 6).join('\n    ')); }
    else console.log(`✓ ${id}  fps≈${fps}`);
  }
  console.log(`\nDone. ${ids.length - bad}/${ids.length} clean.`);
  await browser.close();
  clearTimeout(guard);
  process.exit(0);
})().catch((e) => { console.log('CHECKER ERROR', e.message); process.exit(1); });
