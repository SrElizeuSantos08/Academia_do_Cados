import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({TextEncoder});vm.runInContext(readFileSync(new URL('../public/admin-reporting-core.js',import.meta.url),'utf8'),ctx);const R=ctx.BBSReporting;
const a={user:'u1',course:'c1',title:'Curso A',name:'João',ra:'1',email:'a@test',folder:'Cyber',level:'Básico',active:1,status:'Concluído',percent:100,hours:10,plannedHours:10,grade:80,last:'2026-12-10T00:00:00Z'};
const b={...a,course:'c2',title:'Curso B',status:'Em andamento',percent:50,hours:5,grade:60,last:'2026-12-11T00:00:00Z'};
const c={...a,user:'u2',name:'Ana',active:0,status:'Não iniciado',percent:0,hours:0,grade:null,last:null};
const rows=[{...a,approval:'approved',attemptCount:2,cohort:'t1',teacher:'p1',modules:[{id:'m1'}],assessments:[{id:'q1'}]},{...b,approval:'failed',attemptCount:1},{...c,approval:'in_progress'}],certs=[{id:'1',user:'u1',course:'c1'},{id:'2',user:'u1',course:'c2'},{id:'3',user:'u9',course:'c1'}];
const s=R.summarize(rows,certs);assert.equal(s.students,2);assert.equal(s.enrollments,3);assert.equal(s.completionRate,33);assert.equal(s.averageProgress,50);assert.equal(s.averageGrade,70);assert.equal(s.aboveRate,50);assert.equal(s.ungraded,1);assert.equal(s.hours,15);assert.equal(s.certificates,2);
assert.equal(R.filter(rows,{q:'joao',course:'c1'}).length,1);assert.equal(R.filter(rows,{grade:'none',active:'0'}).length,1);assert.equal(R.filter(rows,{progressMin:0,progressMax:0}).length,1);assert.equal(R.filter(rows,{from:'2026-12-11',to:'2026-12-11'}).length,1);assert.equal(R.filter(rows,{level:'Difícil'}).length,0);
assert.equal(s.approved,1);assert.equal(s.failed,1);assert.equal(s.approvalRate,50);assert.equal(s.attempts,3);assert.equal(R.filter(rows,{approval:'approved',cohort:'t1',teacher:'p1',module:'m1',assessment:'q1',progressMin:75,progressMax:100}).length,1);assert.equal(R.filter(rows,{approval:'failed'}).length,1);
assert.equal(R.summarize([],null).completionRate,null);assert.equal(R.summarize(rows,null).certificates,null);assert.equal(R.group(rows,certs).length,2);
assert(R.csv([{...a,name:'=HYPERLINK("x")'}]).includes("'=HYPERLINK"));assert(R.csv([]).startsWith('\ufeff'));
const admin=readFileSync(new URL('../public/admin.html',import.meta.url),'utf8');assert(admin.includes('admin-reporting.js'));
for(const file of ['aluno.html','portal.html'])assert(!readFileSync(new URL('../public/'+file,import.meta.url),'utf8').includes('admin-reporting.js'));
console.log('PASS: reporting calculations, filters, safe CSV and admin-only loading.');

const bytes=R.xlsx([{...a,name:'=SUM(1,2) & João',approvalLabel:'Aprovado',moduleLabel:'Módulo I',assessmentLabel:'Prova final',assessmentScore:80,assessmentAttempts:2,attemptCount:3,certificateCount:1}]);const zip=new DataView(bytes.buffer);assert.equal(zip.getUint32(0,true),0x04034b50);const files=new Map();let offset=0;while(zip.getUint32(offset,true)===0x04034b50){const size=zip.getUint32(offset+18,true),n=zip.getUint16(offset+26,true),extra=zip.getUint16(offset+28,true),start=offset+30+n+extra;const decoder=new TextDecoder();files.set(decoder.decode(bytes.slice(offset+30,offset+30+n)),decoder.decode(bytes.slice(start,start+size)));offset=start+size;}assert.equal(files.size,5);const sheet=files.get('xl/worksheets/sheet1.xml');assert(sheet.includes('=SUM(1,2) &amp; João'));assert(!sheet.includes('<f>'));assert(sheet.includes('<v>80</v>'));assert(sheet.includes('Tentativas registradas'));assert(sheet.includes('Módulo I'));assert(sheet.includes('Prova final'));assert(sheet.includes('Aprovado'));assert(sheet.includes('Certificados emitidos'));assert(sheet.includes('<autoFilter ref="A1:W2"'));assert.equal(zip.getUint32(bytes.length-22,true),0x06054b50);assert.equal(R.columns.length,23);console.log('PASS: XLSX package, numeric cells, XML escaping, complete filter range and formula safety.');

assert.equal(R.filter([{...a,hasCertificate:true},{...b,hasCertificate:false}],{certificate:'yes'}).length,1);
assert.equal(R.filter([{...a,hasCertificate:true},{...b,hasCertificate:false}],{certificate:'no'}).length,1);
assert.equal(R.attention({...b,approval:'failed'}),'failed');
assert.equal(R.attention({...b,approval:'pending'}),'pending');
assert.equal(R.attention({...c,active:1}),'not_started');
assert.equal(R.attention(c),'');
assert.equal(R.attention({...a,approval:'failed'}),'');
assert.equal(R.filter(rows,{attention:'failed'}).length,1);
console.log('PASS: academic follow-up and certificate filters.');
