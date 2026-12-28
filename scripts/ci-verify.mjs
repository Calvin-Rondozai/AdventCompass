/**
 * Release-gate checks for GitHub Actions. Confirms the local SQLite + bundled-asset
 * pipeline is intact (the files the app copies into maranatha_one.db on first launch)
 * and that legal URLs / version metadata still match.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

function abs(rel) {
  return path.join(root, rel);
}

function read(rel) {
  return fs.readFileSync(abs(rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(abs(rel));
}

function fail(msg) {
  failures.push(msg);
}

function requiredModules(rel) {
  const src = read(rel);
  const dir = path.dirname(abs(rel));
  const files = [];
  const re = /require\('\.\/([^']+)'\)/g;
  let match;
  while ((match = re.exec(src))) {
    files.push(path.join(dir, match[1]));
  }
  return files;
}

const pkg = JSON.parse(read('package.json'));
const app = JSON.parse(read('app.json'));

if (!pkg.dependencies['expo-sqlite']) fail('package.json is missing expo-sqlite');
if (pkg.version !== app.expo.version) {
  fail(`package.json version ${pkg.version} != app.json expo.version ${app.expo.version}`);
}
if (app.expo.android?.package !== 'com.rondozaicalvin.adventcompass') {
  fail('app.json android.package must stay com.rondozaicalvin.adventcompass');
}
if (typeof app.expo.android?.versionCode !== 'number') {
  fail('app.json android.versionCode is required for Play Store AABs');
}

const migrate = read('database/migrate.ts');
if (!migrate.includes("DATABASE_NAME = 'maranatha_one.db'")) {
  fail('database/migrate.ts must keep DATABASE_NAME = maranatha_one.db');
}
if (!read('database/schema.ts').includes('CREATE TABLE IF NOT EXISTS bible')) {
  fail('database/schema.ts must define the bible table');
}
if (!read('metro.config.js').includes('datjson')) {
  fail('metro.config.js must register the datjson asset extension');
}

const assetSources = [
  'database/loadFullBible.ts',
  'database/sdaCommentary.ts',
  'database/hymnal.ts',
  'database/childrensSermons.ts',
  'database/fundamentalBeliefs.ts',
  'database/crossReferences.ts',
];

for (const source of assetSources) {
  const modules = requiredModules(source);
  if (modules.length === 0) fail(`${source} has no require('./...') bundled assets`);
  for (const file of modules) {
    if (!fs.existsSync(file)) {
      fail(`missing bundled offline asset: ${path.relative(root, file)} (from ${source})`);
    }
  }
}

// Offline AI was removed in favor of the online Groq-backed assistant only.
if (pkg.dependencies['llama.rn']) {
  fail('package.json must not include llama.rn (offline AI was removed)');
}
for (const rel of ['services/aiModel.ts', 'services/llm.ts', 'services/aiSettings.ts']) {
  if (exists(rel)) {
    fail(`${rel} should be removed (offline AI was removed)`);
  }
}

if (!exists('terms.html') || !exists('privacy.html')) {
  fail('terms.html and privacy.html must exist at the repo root for GitHub Pages / Play Console');
}
if (!exists('LICENSE') || !read('LICENSE').includes('Apache License')) {
  fail('LICENSE must exist at the repo root (Apache 2.0) so GitHub can show it next to README');
}
if (!exists('DEV_MODE.md')) {
  fail('DEV_MODE.md must exist at the repo root');
}
if (pkg.license !== 'Apache-2.0') {
  fail('package.json license must be Apache-2.0');
}

const legal = read('constants/legal.ts');
if (!legal.includes('calvin-rondozai.github.io/AdventCompass/terms.html')) {
  fail('constants/legal.ts TERMS_URL must point at the AdventCompass GitHub Pages site');
}

const readme = read('README.md').toLowerCase();
for (const needle of [
  'sqlite',
  'maranatha_one.db',
  'offline-first',
  'sabbath school',
  'hello c',
  'groq',
  'background',
  'play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass',
  'dev_mode.md',
  'apache',
]) {
  if (!readme.includes(needle)) {
    fail(`README.md must describe current offline/online behaviour (missing “${needle}”)`);
  }
}

if (failures.length) {
  console.error('ci-verify failed:\n' + failures.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}

console.log('ci-verify passed: SQLite schema, bundled offline assets, legal pages, and README checks are OK.');
