import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const CONTENT = path.join(ROOT, 'src/content');
const ASSET_PATTERN = /\/src\/assets\/[^\s"'`)<>\]]+/g;
const LEGACY_PATTERN = /(?:^|[\s"'=(])(\/images\/[^\s"'`)<>\]]+)/g;

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(fullPath));
    } else if (/\.(md|mdx|json)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

if (!fs.existsSync(CONTENT)) {
  console.error('check-content-assets: src/content/ does not exist.');
  process.exit(1);
}

const problems = [];

for (const file of walk(CONTENT)) {
  const source = fs.readFileSync(file, 'utf8');
  const relative = path.relative(ROOT, file);

  for (const match of source.matchAll(ASSET_PATTERN)) {
    const assetPath = match[0];
    const onDisk = path.join(ROOT, assetPath.replace(/^\//, ''));
    if (!fs.existsSync(onDisk)) {
      problems.push(`${relative}: brak pliku ${assetPath}`);
    }
  }

  for (const match of source.matchAll(LEGACY_PATTERN)) {
    problems.push(
      `${relative}: ${match[1]} — obrazy treści trzymamy w src/assets/images/, nie w public/images/`
    );
  }
}

if (problems.length > 0) {
  console.error(`check-content-assets: found ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log('check-content-assets: OK');
