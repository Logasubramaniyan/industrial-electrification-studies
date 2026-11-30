import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const modelDir = dirname(fileURLToPath(import.meta.url));
const root = dirname(modelDir);
const publicDir = join(root, 'public');

// Each check imports the same calculations as the published interactive study.
for (const name of readdirSync(modelDir).filter(name => /^check-.*\.mjs$/.test(name)).sort()) {
  console.log('Checking', name);
  execFileSync(process.execPath, [join(modelDir, name)], { cwd: root, stdio: 'inherit' });
}

for (const page of readdirSync(publicDir).filter(name => name.endsWith('.html'))) {
  const html = readFileSync(join(publicDir, page), 'utf8');
  for (const [, ref] of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) continue;
    const path = ref.split(/[?#]/)[0].replace(/^\//, '');
    const target = resolve(publicDir, decodeURIComponent(path));
    const available = existsSync(target) || existsSync(target + '.html');
    assert.ok(available, `${basename(page)} links to missing asset ${ref}`);
  }
}
console.log('Study checks and local page links passed.');
