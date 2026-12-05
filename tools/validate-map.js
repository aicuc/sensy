// Usage: node tools/validate-map.js [file1.js ...]
// Fast static check (Node vm): verifies syntax, registered scenes, mapping completeness, and valid hints.
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const siteDir = path.resolve(__dirname, '../site');
const args = process.argv.slice(2);
const files = args.length
  ? args.map((f) => path.resolve(f))
  : fs.readdirSync(path.join(siteDir, 'scenes')).filter((f) => f.endsWith('.js')).sort().map((f) => path.join(siteDir, 'scenes', f));

const sandbox = {
  window: {},
  console: { log: () => {}, warn: (...a) => warnings.push(a.join(' ')), error: (...a) => errors.push(a.join(' ')) },
  Math, Date, JSON, Array, Object, Number, String, Boolean, RegExp, Map, Set, Float32Array, Uint8Array, Int32Array, Uint32Array,
  document: { createElement: () => ({ getContext: () => null, style: {} }), head: { appendChild: () => {} } },
  navigator: {},
  performance: { now: () => 0 },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
  innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
};
sandbox.window = sandbox;
const warnings = [], errors = [];

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(siteDir, 'js/data.js'), 'utf8'), sandbox, { filename: 'data.js' });
vm.runInContext(fs.readFileSync(path.join(siteDir, 'js/core.js'), 'utf8'), sandbox, { filename: 'core.js' });

const perFile = {};
for (const f of files) {
  const beforeScenes = new Set(Object.keys(sandbox.Sensy.scenes));
  const beforeMaps = new Set(Object.keys(sandbox.Sensy.mapping));
  try {
    vm.runInContext(fs.readFileSync(f, 'utf8'), sandbox, { filename: path.basename(f) });
  } catch (e) {
    errors.push(`${path.basename(f)}: ${e.stack || e.message}`);
  }
  const newScenes = Object.keys(sandbox.Sensy.scenes).filter((k) => !beforeScenes.has(k));
  const newMaps = Object.keys(sandbox.Sensy.mapping).filter((k) => !beforeMaps.has(k));
  perFile[path.basename(f)] = { scenes: newScenes.length, mapped: newMaps.length, newScenes, newMaps };
}

const allIds = sandbox.SENSY_DATA.map((d) => d.id);
const mapping = sandbox.Sensy.mapping;
const scenes = sandbox.Sensy.scenes;

const missingMap = allIds.filter((id) => !mapping[id]);
const unknownScene = allIds.filter((id) => mapping[id] && !scenes[mapping[id].scene]);
const badHint = allIds.filter((id) => mapping[id] && (!mapping[id].hint || mapping[id].hint.trim().length < 3 || mapping[id].hint === 'x'));

for (const [f, info] of Object.entries(perFile)) {
  console.log(`${f.padEnd(20)} scenes=${String(info.scenes).padStart(2)}  mapped=${String(info.mapped).padStart(3)}`);
}
console.log(`TOTAL: scenes=${Object.keys(scenes).length - 1}, mapped=${Object.keys(mapping).length}/${allIds.length}`);
if (missingMap.length && !args.length) console.log(`MISSING MAPPINGS (${missingMap.length}): ${missingMap.slice(0, 30).join(',')}${missingMap.length > 30 ? '...' : ''}`);
if (unknownScene.length) console.log(`UNKNOWN SCENES (${unknownScene.length}): ${unknownScene.join(',')}`);
if (badHint.length) console.log(`BAD/MISSING HINTS (${badHint.length}): ${badHint.join(',')}`);
if (warnings.length) console.log(`WARNINGS:\n  ${warnings.join('\n  ')}`);
if (errors.length) console.log(`ERRORS:\n  ${errors.join('\n  ')}`);

process.exit(errors.length || unknownScene.length || badHint.length || (!args.length && missingMap.length) ? 1 : 0);
