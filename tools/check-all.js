// Fast full-coverage Chrome runtime & WebGL checker for Sensy.
// Usage: node tools/check-all.js --range S001-S210 [--shots dir] [--shot-ids S001,S019,...]
const puppeteer = require('./node_modules/puppeteer-core');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const site = 'file://' + path.resolve(__dirname, '../site/index.html');
const shots = opt('--shots', null);
const shotIds = new Set((opt('--shot-ids', '') || '').split(',').filter(Boolean));
const range = opt('--range', null);

const guard = setTimeout(() => { console.log('GLOBAL TIMEOUT'); process.exit(2); }, 10 * 60 * 1000);

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    protocolTimeout: 45000,
    args: ['--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required'],
    defaultViewport: { width: 1280, height: 800 },
  });
  const page = (await browser.pages())[0] || (await browser.newPage());
  await page.setViewport({ width: 1280, height: 800 });

  let errs = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(`[error] ${m.text()}`);
    else if (m.type() === 'warning' && /Sensy|shader|GL/i.test(m.text())) errs.push(`[warn] ${m.text()}`);
  });
  page.on('pageerror', (e) => errs.push('[pageerror] ' + (e.stack || e.message).split('\n')[0]));

  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await new Promise((r) => setTimeout(r, 400));
  if (shots) fs.mkdirSync(shots, { recursive: true });
  if (shots && (!range || range.startsWith('S001'))) {
    await page.screenshot({ path: path.join(shots, '_home.jpg'), type: 'jpeg', quality: 75 });
  }
  if (errs.length) console.log('LOAD ERRORS:\n  ' + errs.join('\n  '));

  let ids = await page.evaluate(() => window.SENSY_DATA.map((d) => d.id));
  if (range) {
    const [a, b] = range.split('-');
    ids = ids.filter((id) => id >= a && id <= b);
  }
  if (opt('--ids')) ids = opt('--ids').split(',');

  await page.evaluate(() => Sensy.audioHub.ensure());

  const failures = [];
  const blanks = [];
  let clean = 0;

  for (let idx = 0; idx < ids.length; idx++) {
    const id = ids[idx];
    errs = [];
    await page.evaluate((id) => { location.hash = '#/' + id; }, id);
    await new Promise((r) => setTimeout(r, 220));
    try {
      await page.mouse.move(740, 340);
      await page.mouse.down();
      await page.mouse.move(860, 410, { steps: 4 });
      await new Promise((r) => setTimeout(r, 100));
      await page.mouse.up();
      await page.mouse.click(780, 320);
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 150));

    // Check stage has children (canvas or dom content)
    const stageState = await page.evaluate(() => {
      const st = document.getElementById('stage');
      const canvases = st.querySelectorAll('canvas').length;
      const dom = st.querySelector('.scene-dom');
      const domChildren = dom ? dom.children.length : 0;
      return { canvases, domChildren };
    });

    if (shots && shotIds.has(id)) {
      await page.screenshot({ path: path.join(shots, id + '.jpg'), type: 'jpeg', quality: 72 });
    }

    const real = errs.filter((e) => !/AudioContext was not allowed|GPU stall|GroupMarkerNotSet|WebGL: too many|status of 404/i.test(e));
    if (stageState.canvases === 0 && stageState.domChildren === 0) {
      blanks.push(id);
    }
    if (real.length) {
      failures.push({ id, errs: real.slice(0, 6) });
      console.log(`✗ ${id}: ${real[0]}`);
    } else {
      clean++;
    }
    if ((idx + 1) % 50 === 0) console.log(`... checked ${idx + 1}/${ids.length} (clean=${clean}, fail=${failures.length})`);
  }

  console.log(`\nRANGE ${range || 'ALL'} DONE: ${clean}/${ids.length} clean, ${failures.length} failed, ${blanks.length} empty-stage`);
  if (blanks.length) console.log('EMPTY STAGE:', blanks.join(','));
  if (failures.length) {
    console.log('\nFAILURE DETAILS:');
    for (const f of failures) console.log(`  ${f.id}:\n    ${f.errs.join('\n    ')}`);
  }
  await browser.close();
  clearTimeout(guard);
  process.exit(failures.length || blanks.length ? 1 : 0);
})().catch((e) => { console.log('CHECKER CRASH:', e.stack || e.message); process.exit(1); });
