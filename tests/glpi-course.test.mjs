import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {handleLms,validateModules} from '../lib/lms.mjs';
import {glpiCourse} from '../lib/glpi.mjs';
import {courseCatalog} from '../lib/catalog.mjs';
import {courseMaterialText} from '../lib/course-materials.mjs';
import {closingAssessment} from '../lib/certification.mjs';

assert(readFileSync(new URL('../public/index.html',import.meta.url),'utf8').includes('Conhecer o curso GLPI na Prática'));
assert(courseCatalog.some(c=>c.id==='cyber-pilot'));
assert(courseCatalog.some(c=>c.id==='cyber-intermediate'));
assert.equal(glpiCourse.modules.length,8);
assert.equal(glpiCourse.modules.flatMap(m=>m.lessons).length,16);
assert.equal(glpiCourse.modules.reduce((hours,m)=>hours+m.hours,0),8);
assert.notEqual(glpiCourse.folder,courseCatalog[0].folder,'GLPI does not inherit the cybersecurity folder prerequisite');
assert.deepEqual(validateModules(glpiCourse.modules,glpiCourse.id),glpiCourse.modules);
const badgeContext={window:{}};
vm.runInNewContext(readFileSync(new URL('../public/module-badges.js',import.meta.url),'utf8'),badgeContext);
for(const module of glpiCourse.modules){
 const badge=badgeContext.window.AcademyBadges.forModule(glpiCourse.id,module.id);
 assert(badge&&existsSync(new URL('../public'+badge.image,import.meta.url)));
 for(const lesson of module.lessons){
  assert.equal(lesson.video,'');assert(!lesson.plannedVideoMinutes);
  assert(lesson.description.length>1500&&lesson.description.includes('Vídeos com produção pausada'));
  assert.equal(lesson.quiz.length,5);
  for(const q of lesson.quiz){assert(q.options.length===3&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<3);assert(q.explanation.length>80);}
  assert.equal(lesson.materials.length,1);
  const url=lesson.materials[0].url;
  assert(existsSync(new URL('../public'+url,import.meta.url)));
  assert(courseMaterialText[url].includes(lesson.title),'Tutor can consult the study material');
 }
}

const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('./fixtures/local-drizzle/0000_brainy_dreaming_celestial.sql',import.meta.url),'utf8'));
class Statement{
 constructor(q,args=[]){this.q=q;this.args=args}bind(...args){return new Statement(this.q,args)}
 async run(){return {success:true,meta:{changes:sql.prepare(this.q).run(...this.args).changes}}}
 async first(){return sql.prepare(this.q).get(...this.args)||null}
 async all(){return {results:sql.prepare(this.q).all(...this.args)}}
}
const env={BOOTSTRAP_ADMIN_EMAILS:'admin-glpi@example.test',DB:{prepare:q=>new Statement(q),batch:async statements=>{
 sql.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());sql.exec('COMMIT');return out}catch(error){sql.exec('ROLLBACK');throw error}
}}};
const admin={id:'glpi-admin',email:'admin-glpi@example.test'},student={id:'glpi-student',email:'student-glpi@example.test'};
async function call(path,method='GET',body,user=admin,status=200){
 const headers={origin:'https://academy.test','oai-authenticated-user-id':user.id,'oai-authenticated-user-email':user.email};
 if(body)headers['content-type']='application/json';
 const response=await handleLms(new Request('https://academy.test/api/lms/'+path,{method,headers,body:body?JSON.stringify(body):undefined}),env);
 const payload=await response.json();assert.equal(response.status,status,`${method} ${path}: ${JSON.stringify(payload)}`);return payload;
}
await call('bootstrap');
const person=await call('people','POST',{name:'Aluno GLPI de laboratório',email:student.email,role:'student'},admin,201);
await call('seed','POST',{course:glpiCourse.id},student,403);
await call('seed','POST',{course:'cyber-pilot'});
const before=JSON.stringify((await call('bootstrap')).courses.find(c=>c.id==='cyber-pilot'));
await call('seed','POST',{course:glpiCourse.id});await call('seed','POST',{course:glpiCourse.id});
assert.equal(JSON.stringify((await call('bootstrap')).courses.find(c=>c.id==='cyber-pilot')),before);
await call('enrollments','POST',{user:person.id,course:glpiCourse.id});
const boot=await call('bootstrap','GET',null,student),course=boot.courses.find(c=>c.id===glpiCourse.id);
assert(!course.locked&&!course.development);
assert(!course.modules[0].lessons[0].locked);
assert(course.modules[0].lessons[1].locked);
assert.equal(course.modules[0].lessons[0].quiz[0].answer,undefined);
assert.equal(course.modules[0].lessons[0].quiz[0].explanation,undefined);
await call('progress','POST',{course:glpiCourse.id,lesson:'glpi-l2',complete:true,answers:glpiCourse.modules[0].lessons[1].quiz.map(q=>q.answer)},student,403);
await call('certificates','POST',{course:glpiCourse.id,module:'course'},student,403);
for(const module of glpiCourse.modules){
 for(const [index,lesson] of module.lessons.entries()){
  const answers=lesson.quiz.map(q=>q.answer);
  const wrong=answers.map((a,i)=>i<2?(a+1)%3:a);
  const failed=await call('progress','POST',{course:glpiCourse.id,lesson:lesson.id,complete:true,answers:wrong},student);
  assert.equal(failed.passed,false);assert.equal(failed.score,60);assert.equal(failed.feedback.length,5);
  const passed=await call('progress','POST',{course:glpiCourse.id,lesson:lesson.id,complete:true,answers},student);
  assert(passed.done&&passed.passed,'Reading lesson completes without a videoEnded flag');
  if(index===0)await call('certificates','POST',{course:glpiCourse.id,module:module.id},student,403);
 }
 const cert=await call('certificates','POST',{course:glpiCourse.id,module:module.id},student);
 const issued=await call('certificates/'+cert.id,'GET',undefined,student);
 assert.equal(issued.snapshot.name,'Aluno GLPI de laboratório');assert.equal(issued.snapshot.hours,1);assert.equal(issued.snapshot.course,glpiCourse.title);
 assert.equal((await call('certificates','POST',{course:glpiCourse.id,module:module.id},student)).id,cert.id);
}
await call('certificates','POST',{course:glpiCourse.id,module:'course'},student,403);
const final=await closingAssessment({body:JSON.stringify(glpiCourse.modules)});
await call('course-assessment','POST',{course:glpiCourse.id,answers:final.questions.map(q=>q.answer)},student);
const certificate=await call('certificates','POST',{course:glpiCourse.id,module:'course'},student);
const issued=await call('certificates/'+certificate.id,'GET',undefined,student);
assert.equal(issued.snapshot.hours,8);assert.equal(issued.snapshot.score,100);
assert.equal((await call('certificates','POST',{course:glpiCourse.id,module:'course'},student)).id,certificate.id);
sql.close();
console.log('PASS: GLPI 8 modules, 16 reading lessons, 80 explained questions, portfolios/tutor, badges, role boundaries, independent release, sequential completion without videos, module and final certificates; cybersecurity content preserved.');
