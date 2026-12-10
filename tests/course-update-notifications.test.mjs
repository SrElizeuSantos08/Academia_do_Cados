import assert from 'node:assert/strict';
import {classifyCourseChange} from '../lib/lms.mjs';
import {courseUpdateEmailTemplate} from '../lib/auth-email-template.mjs';
import {sendCourseUpdateEmail} from '../lib/auth-email.mjs';

const base={id:'course-1',title:'Fundamentos',description:'Introdução',level:'Básico',folder:'Cyber',published:1,modules:[{id:'module-1',title:'Primeiros passos',hours:2,lessons:[{id:'lesson-1',title:'Aula inicial',description:'Conteúdo A',video:'',minutes:10,quiz:[]}]}]};
assert.equal(classifyCourseChange(null,base).type,'new_course');
assert.equal(classifyCourseChange({...base,body:JSON.stringify(base.modules)}, {...base,modules:[{...base.modules[0],title:'Nova grade'}]}).type,'new_grade');
assert.equal(classifyCourseChange({...base,body:JSON.stringify(base.modules)}, {...base,modules:[{...base.modules[0],lessons:[{...base.modules[0].lessons[0],description:'Conteúdo atualizado'}]}]}).type,'lesson_update');
assert.equal(classifyCourseChange({...base,body:JSON.stringify(base.modules)}, {...base,description:'Descrição revisada'}).type,'course_update');
assert.equal(classifyCourseChange({...base,body:JSON.stringify(base.modules)}, {...base}),null);

const template=courseUpdateEmailTemplate({name:'Elizeu <Admin>',courseTitle:'Curso <novo>',changeType:'new_grade',summary:'A grade foi atualizada & revisada.',link:'https://academiadocaos.bbsone.com.br/login.html?space=student'});
assert.match(template.subject,/Nova grade de aulas/);
assert.match(template.html,/Olá, <strong>Elizeu<\/strong>/);
assert.match(template.html,/Curso &lt;novo&gt;/);
assert.match(template.html,/atualizada &amp; revisada/);
assert.match(template.html,/href="https:\/\/academiadocaos\.bbsone\.com\.br\/login\.html\?space=student"/);
assert.match(template.html,/cid:academia-logo/);
assert.match(template.html,/cid:bbs-one-logo/);assert.match(template.html,/cid:well-avatar/);assert.match(template.html,/Well · Branding Persona da BBS Academy/);
assert.match(template.html,/NOVIDADES DE APRENDIZADO/);assert.match(template.html,/CENTRO DE CONTATOS BBS ONE/);assert.match(template.html,/chamados@bbsone\.com\.br/);assert.match(template.html,/AVISO DE CONFIDENCIALIDADE/);

const originalFetch=globalThis.fetch,requests=[];
globalThis.fetch=async (url,options)=>{requests.push({url:String(url),options,body:JSON.parse(options.body)});return Response.json({id:'course-email-test'})};
try{
 const result=await sendCourseUpdateEmail({ACADEMY_EMAIL_PROVIDER:'resend',ACADEMY_PUBLIC_URL:'https://academiadocaos.bbsone.com.br',ACADEMY_EMAIL_FROM:'BBS Academy <sender@example.test>',RESEND_API_KEY:'test-only'}, {email:'student@example.test',name:'Ana Lima',courseTitle:'Fundamentos',changeType:'new_course',summary:'Novo curso publicado.',link:'https://academiadocaos.bbsone.com.br/login.html?space=student',id:'revision-1/student-1'});
 assert.deepEqual(result,{accepted:true});assert.equal(requests.length,1);assert.equal(requests[0].url,'https://api.resend.com/emails');assert.equal(requests[0].body.to[0],'student@example.test');assert.equal(requests[0].body.attachments.length,3);assert.equal(requests[0].body.attachments[2].content_id,'well-avatar');assert.match(requests[0].body.html,/Novo curso na BBS Academy/);assert.equal(requests[0].options.headers['Idempotency-Key'],'academy-course/revision-1/student-1/student@example.test');
 await assert.rejects(()=>sendCourseUpdateEmail({ACADEMY_PUBLIC_URL:'https://academiadocaos.bbsone.com.br'}, {email:'student@example.test',name:'Ana',courseTitle:'Fundamentos',changeType:'new_course',summary:'Novo curso.',link:'https://academiadocaos.bbsone.com.br/login.html?space=student',id:'revision-2'}),error=>error.code==='EMAIL_NOT_CONFIGURED');assert.equal(requests.length,1);
}finally{globalThis.fetch=originalFetch}

console.log('Course update notifications: change detection, branded template, provider request, idempotency and unconfigured email guard passed.');
