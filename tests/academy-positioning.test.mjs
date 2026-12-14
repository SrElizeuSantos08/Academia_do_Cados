import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const home=read('../public/index.html');
const company=read('../public/empresa.html');
const login=read('../public/login.html');
const email=read('../lib/auth-email-template.mjs');
const appLayout=read('../app/layout.tsx');
const brandTheme=read('../public/brand-theme.css');
for(const [name,content] of Object.entries({home,company,login,email,appLayout})){
  assert.match(content,/formação técnica/i,`${name} must describe BBS Academy as technical training`);
  assert.match(content,/BBS ONE/i,`${name} must identify the company`);
}
for(const skill of ['suporte','infraestrutura','cloud','cibersegurança'])assert.match(home,new RegExp(skill,'i'));
assert.match(company,/quem somos/i);
assert.match(company,/qualidade de atendimento/i);
assert.doesNotMatch(home,/empresas parceiras que apoiam a iniciativa/i);
assert.doesNotMatch(login,/preparar você para crescer na área técnica/i);
assert.doesNotMatch(email,/jornada em segurança digital/i);
assert.match(brandTheme,/html\[data-theme="dark"\]\s+dialog#supportDialog[^\n]*\.support-send[^\n]*color:#101113!important/);
assert.match(home,/brand-theme\.css\?v=20261214-student-theme/);
console.log('PASS: BBS Academy positioning is consistent across the institutional home, company page, login, metadata and access emails.');
