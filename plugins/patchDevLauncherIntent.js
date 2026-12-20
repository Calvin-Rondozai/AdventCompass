const fs = require('fs');
const path = require('path');

const BROKEN = /intent\.categories\?\.let \{\s*categories\.addAll\(it\)\s*\}/;
const FIXED = `intent.categories?.forEach { category ->
      addCategory(category)
    }`;

const RELATIVE_PATHS = [
  path.join('android', 'src', 'main', 'java', 'expo', 'modules', 'devlauncher', 'DevLauncherController.kt'),
  path.join('android', 'src', 'debug', 'java', 'expo', 'modules', 'devlauncher', 'DevLauncherController.kt'),
];

function patchFile(file) {
  if (!fs.existsSync(file)) return false;
  const src = fs.readFileSync(file, 'utf8');
  if (!src.includes('categories.addAll')) return false;
  const next = src.replace(BROKEN, FIXED);
  if (next === src) return false;
  fs.writeFileSync(file, next);
  return true;
}

function patchDevLauncherIntent(projectRoot = path.join(__dirname, '..')) {
  const root = path.join(projectRoot, 'node_modules', 'expo-dev-launcher');
  let patched = 0;
  for (const rel of RELATIVE_PATHS) {
    if (patchFile(path.join(root, rel))) patched += 1;
  }
  return patched;
}

if (require.main === module) {
  const count = patchDevLauncherIntent();
  if (count) console.log(`[patchDevLauncherIntent] patched ${count} file(s)`);
}

module.exports = { patchDevLauncherIntent };
