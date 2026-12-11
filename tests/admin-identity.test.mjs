import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL('../public/' + name, import.meta.url), 'utf8');
const admin = read('admin.html');
assert.match(admin, /<body class="bbs-admin-identity">/);
assert.match(admin, /href="\/admin-identity\.css\?v=\d+(?:-[a-z-]+)?"/);
for (const name of ['aluno.html', 'portal.html']) {
  assert.doesNotMatch(read(name), /bbs-admin-identity|admin-identity\.css/);
}
const css = read('admin-identity.css').replace(/\/\*[\s\S]*?\*\//g, '');
for (const match of css.matchAll(/([^{}]+)\{/g)) {
  const selector = match[1].trim();
  if (selector.startsWith('@media')) continue;
  assert.ok(selector.includes('body.bbs-admin-identity'), 'Unscoped CSS: ' + selector);
}
assert.match(css, /html\[data-theme="dark"\] body\.bbs-admin-identity/);
assert.match(css, /prefers-reduced-motion: reduce/);
console.log('PASS: administrative identity is isolated from student entry points.');
