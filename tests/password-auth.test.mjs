import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleLms} from '../lib/lms.mjs';
const sql=new DatabaseSync(':memory:');for(const f of ['0000_brainy_dreaming_celestial.sql','0006_password_login.sql','0008_secure_email_access.sql'])sql.exec(readFileSync(new URL('./fixtures/site-drizzle/'+f,import.meta.url),'utf8'));
sql.exec(readFileSync(new URL('./fixtures/main-drizzle/0014_totp_two_factor.sql',import.meta.url),'utf8'));
sql.exec(readFileSync(new URL('../drizzle/0015_email_two_factor.sql',import.meta.url),'utf8'));
class Statement{constructor(q,args=[]){this.q=q;this.args=args}bind(...args){return new Statement(this.q,args)}async run(){return {meta:{changes:sql.prepare(this.q).run(...this.args).changes}}}async first(){return sql.prepare(this.q).get(...this.args)||null}async all(){return {results:sql.prepare(this.q).all(...this.args)}}}
const env={RESEND_API_KEY:'fixture-email-key-not-a-secret',ACADEMY_EMAIL_FROM:'Academia <academy@example.test>',ACADEMY_PUBLIC_URL:'https://academy.test',DB:{prepare:q=>new Statement(q),batch:async stmts=>{sql.exec('BEGIN');try{const results=[];for(const s of stmts)results.push(await s.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}}};
const admin={id:'verified-admin',email:'admin@example.test'};sql.prepare('INSERT INTO people(id,identity,login_email,email,name,ra,role,active,created) VALUES(?,?,?,?,?,?,?,1,?)').run('admin',admin.id,admin.email,admin.email,'Admin Teste','AC-EXISTENTE','admin',new Date().toISOString());
sql.prepare('INSERT INTO courses VALUES(?,?,?,?,?,?,?,?,?)').run('course','Curso aberto','Descrição','Básico','Cyber',1,1,'[{"id":"module","title":"Módulo","hours":1,"lessons":[]}]',new Date().toISOString());sql.prepare('INSERT INTO courses VALUES(?,?,?,?,?,?,?,?,?)').run('draft','Rascunho','Não publicado','Básico','Cyber',0,2,'[]',new Date().toISOString());
async function request(path,method='GET',body,session='',identity,status=200,origin='https://academy.test') {if(path==='auth/register'&&body)body={acceptTerms:'on',privacyAcknowledged:'on',termsVersion:'2026-11-05-v3',privacyVersion:'2026-11-05-v3',...body};const headers={origin,'cf-connecting-ip':'192.0.2.40'};if(session)headers.cookie=session;if(identity){headers['oai-authenticated-user-id']=identity.id;headers['oai-authenticated-user-email']=identity.email}if(body)headers['content-type']='application/json';const response=await handleLms(new Request('https://academy.test/api/lms/'+path,{method,headers,body:body?JSON.stringify(body):undefined}),env);const data=await response.json();assert.equal(response.status,status,method+' '+path+' '+JSON.stringify(data));return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]||'',header:response.headers.get('set-cookie')}}
const emails=[],originalFetch=globalThis.fetch;
function emailMock(url,options){assert.equal(url,'https://api.resend.com/emails');assert.match(options.headers['Idempotency-Key'],/^academy-(?:access|mfa)\//);const content=JSON.parse(options.body);assert.deepEqual(content.attachments.map(a=>a.content_id),['academia-logo','bbs-one-logo','bbs-mascote-bbs-guardiao']);assert(content.html.includes('cid:bbs-one-logo'));emails.push(content);return Promise.resolve(Response.json({id:'fixture-message-'+emails.length}))}
const temporary=email=>emails.filter(m=>m.to[0]===email).at(-1).text.match(/\n([a-f0-9]{32})\n/)[1];
globalThis.fetch=emailMock;
try{
await request('bootstrap','GET',null,'',admin,401);const badCredential=await request('auth/login','POST',{identifier:admin.email,password:'legacy-universal-password'},'',admin,401);assert.match(badCredential.data.error,/senha pessoal/i);
assert.equal((await request('auth/session')).data.authenticated,false);assert.equal((await request('auth/courses')).data.courses.length,1);
const response=await request('auth/request-access','POST',{identifier:'AC-EXISTENTE'},'',undefined,202);assert(!response.cookie);assert(!JSON.stringify(response.data).includes(temporary(admin.email)));assert.equal(sql.prepare('SELECT * FROM auth_passwords').all().length,0);const accessEvent=sql.prepare('SELECT * FROM auth_email_events ORDER BY created DESC LIMIT 1').get();assert.deepEqual({kind:accessEvent.kind,recipient_masked:accessEvent.recipient_masked,provider:accessEvent.provider,status:accessEvent.status,error_code:accessEvent.error_code},{kind:'access',recipient_masked:'a***@example.test',provider:'resend',status:'accepted',error_code:''});
const initialPassword=temporary(admin.email);assert.match(initialPassword,/^[a-f0-9]{32}$/);assert(!JSON.stringify(sql.prepare('SELECT * FROM auth_email_challenges').all()).includes(initialPassword));
const initial=await request('auth/login','POST',{identifier:'AC-EXISTENTE',password:initialPassword,space:'company'});assert(initial.data.mustChange);assert.match(initial.header,/HttpOnly/);assert.match(initial.header,/Secure/);assert.match(initial.header,/Partitioned/);assert.match(initial.header,/Max-Age=8\d\d/);await request('bootstrap','GET',null,initial.cookie,admin,428);await request('auth/login','POST',{identifier:admin.email,password:initialPassword},'',admin,401);await request('auth/password','POST',{password:initialPassword},initial.cookie,admin,400);
const changed=await request('auth/password','POST',{password:'Senha pessoal nova 2026!'},initial.cookie,admin);await request('bootstrap','GET',null,initial.cookie,admin,401);assert.equal((await request('bootstrap','GET',null,changed.cookie,admin)).data.me.role,'admin');
// Requesting email never overwrites a permanent password or revokes its sessions.
await request('auth/request-access','POST',{identifier:admin.email},'',undefined,202);const resetPassword=temporary(admin.email);assert.notEqual(resetPassword,initialPassword);assert.equal((await request('bootstrap','GET',null,changed.cookie,admin)).data.me.id,'admin');const secondLogin=await request('auth/login','POST',{identifier:admin.email,password:'Senha pessoal nova 2026!'});
sql.prepare('UPDATE auth_email_challenges SET expires=0').run();await request('auth/login','POST',{identifier:admin.email,password:resetPassword},'',undefined,401);
await request('auth/password','POST',{currentPassword:'Incorreta',password:'Outra senha pessoal 2026!'},changed.cookie,admin,400);const rotated=await request('auth/password','POST',{currentPassword:'Senha pessoal nova 2026!',password:'Outra senha pessoal 2026!'},changed.cookie,admin);await request('bootstrap','GET',null,secondLogin.cookie,admin,401);
// A long-idle account's browser session expires, but its permanent password remains valid.
const realNow=Date.now;try{Date.now=()=>realNow()+31*24*60*60*1000;assert.equal((await request('auth/session','GET',null,rotated.cookie)).data.authenticated,false)}finally{Date.now=realNow}const idleLogin=await request('auth/login','POST',{identifier:admin.email,password:'Outra senha pessoal 2026!'});assert.equal(idleLogin.data.mustChange,false);assert.equal((await request('auth/session','GET',null,idleLogin.cookie)).data.user.username,admin.email)
await request('auth/register','POST',{name:'Novo Aluno',email:'student@example.test',course:'draft'},'',undefined,400);await request('auth/register','POST',{name:'Aviso não confirmado',email:'notice@example.test',course:'course',privacyAcknowledged:null},'',undefined,400);
const registered=await request('auth/register','POST',{name:'Novo Aluno',email:'student@example.test',company:'Empresa de teste',course:'course',role:'admin',password:'Ignored supplied secret'},'',undefined,202);assert(!registered.cookie);const person=sql.prepare('SELECT * FROM people WHERE login_email=?').get('student@example.test');assert.equal(person.role,'student');assert.equal(sql.prepare('SELECT company FROM auth_profiles WHERE user=?').get(person.id).company,'Empresa de teste');assert.equal(JSON.parse(sql.prepare('SELECT value FROM settings WHERE key=?').get('legal-consent:'+person.id).value).termsVersion,'2026-11-05-v3');const studentPassword=temporary(person.login_email);
await request('auth/login','POST',{identifier:person.ra,password:studentPassword,space:'company'},'',undefined,403);
const studentTemp=await request('auth/login','POST',{identifier:person.ra.toLowerCase(),password:studentPassword,space:'student'});
await request('bootstrap','GET',null,studentTemp.cookie,undefined,428);
const studentSession=await request('auth/password','POST',{password:'Senha estudante segura!'},studentTemp.cookie);
const boot=(await request('bootstrap','GET',null,studentSession.cookie)).data;
assert.equal(boot.me.role,'student');assert.equal(boot.courses.length,1);assert.equal(boot.registrationPending,null);
assert.equal(sql.prepare('SELECT count(*) n FROM enrollments WHERE user=? AND course=?').get(person.id,'course').n,1);
await request('people','POST',{name:'Não autorizado',email:'blocked@example.test'},studentSession.cookie,undefined,403);
const adminSession=(await request('auth/login','POST',{identifier:admin.email,password:'Outra senha pessoal 2026!'})).cookie;
assert((await request('bootstrap','GET',null,adminSession)).data.notifications.some(n=>n.title==='Novo aluno cadastrado'));
const pending=await request('registration-requests','GET',null,adminSession);assert(!pending.data.some(r=>r.id===person.id));
// Legacy pending students are released on their next verified login/bootstrap.
const registration=JSON.parse(sql.prepare('SELECT value FROM settings WHERE key=?').get('registration:'+person.id).value);
registration.status='pending';sql.prepare('UPDATE settings SET value=? WHERE key=?').run(JSON.stringify(registration),'registration:'+person.id);
sql.prepare('DELETE FROM enrollments WHERE user=?').run(person.id);
assert.equal((await request('bootstrap','GET',null,studentSession.cookie)).data.courses.length,1);
assert.equal(JSON.parse(sql.prepare('SELECT value FROM settings WHERE key=?').get('registration:'+person.id).value).status,'approved');
// An already approved account must not silently regain a revoked enrollment.
sql.prepare('DELETE FROM enrollments WHERE user=?').run(person.id);
assert.equal((await request('bootstrap','GET',null,studentSession.cookie)).data.courses.length,0);
sql.prepare('INSERT INTO enrollments(user,course,created) VALUES(?,?,?)').run(person.id,'course',new Date().toISOString());
await request('auth/register','POST',{name:'Empresa Teste',email:'company@example.test',company:'Minha Empresa',course:'course',space:'company',role:'admin'},'',undefined,202);
const business=sql.prepare('SELECT * FROM people WHERE login_email=?').get('company@example.test');assert.equal(business.role,'student');
assert.equal(sql.prepare('SELECT account_type FROM auth_profiles WHERE user=?').get(business.id).account_type,'company');
const companyLogin=await request('auth/login','POST',{identifier:business.login_email,password:temporary(business.login_email),space:'company'});assert.equal(companyLogin.data.companyPending,false);
const businessSession=await request('auth/password','POST',{password:'Senha empresa segura 2026!'},companyLogin.cookie);
const businessBoot=(await request('bootstrap','GET',null,businessSession.cookie)).data;
assert.equal(businessBoot.registrationPending,null);assert.equal(businessBoot.courses.length,1);
await request('people','POST',{name:'Escalada',email:'bad@example.test'},businessSession.cookie,undefined,403);
assert.equal(sql.prepare('SELECT role FROM people WHERE id=?').get(business.id).role,'student');
await request('auth/logout','POST',{},studentSession.cookie);await request('bootstrap','GET',null,studentSession.cookie,undefined,401);
// Missing transport blocks creation, never fakes a successful send.
const key=env.RESEND_API_KEY;delete env.RESEND_API_KEY;await request('auth/register','POST',{name:'Sem Transporte',email:'nomail@example.test',course:'course'},'',undefined,503);assert.equal(sql.prepare('SELECT * FROM people WHERE login_email=?').get('nomail@example.test'),undefined);await request('auth/request-access','POST',{identifier:'unknown@example.test'},'',undefined,503);env.RESEND_API_KEY=key;
globalThis.fetch=async()=>Response.json({error:'denied'},{status:403});await request('auth/request-access','POST',{identifier:business.login_email},'',undefined,502);assert.equal(sql.prepare('SELECT count(*) n FROM auth_email_challenges WHERE user=? AND consumed=0').get(business.id).n,0);const failedEvent=sql.prepare('SELECT * FROM auth_email_events ORDER BY created DESC LIMIT 1').get();assert.equal(failedEvent.status,'failed');assert.equal(failedEvent.error_code,'EMAIL_DELIVERY_FAILED');assert(failedEvent.recipient_masked.startsWith('c***@'));globalThis.fetch=emailMock;
// Email text is escaped and login URL never comes from request headers.
await request('auth/register','POST',{name:'<img src=x onerror=alert(1)>',email:'escape@example.test',course:'course'},'',undefined,202);assert(!emails.at(-1).html.includes('<img src=x'));assert(emails.at(-1).html.includes('&lt;img')); assert(emails.at(-1).html.includes('https://academy.test/login.html'));const absent=await request('auth/request-access','POST',{identifier:'absent@example.test'},'',undefined,202);assert.deepEqual(absent.data,response.data);
await request('auth/password','POST',{currentPassword:'Outra senha pessoal 2026!',password:'Outra senha pessoal 2026!'},rotated.cookie,admin,403,'https://evil.example');
sql.prepare("DELETE FROM auth_limits").run();for(let i=0;i<10;i++)await request('auth/login','POST',{identifier:admin.email,password:'Falha'},'',undefined,401);await request('auth/login','POST',{identifier:'AC-EXISTENTE',password:'Falha'},'',undefined,429);sql.prepare('DELETE FROM auth_limits').run();
// Email second factor is enabled only after a one-time code sent to the account email is verified.
const mfaCode=()=>emails.at(-1).text.match(/Código: (\d{6})/)[1];
const setup=await request('auth/totp-status','GET',null,rotated.cookie);assert.equal(setup.data.enabled,false);assert.equal(setup.data.configured,true);assert.equal(setup.data.email,admin.email);
await request('auth/totp-setup','POST',{currentPassword:'senha errada'},rotated.cookie,undefined,401);
const enrollment=await request('auth/totp-setup','POST',{currentPassword:'Outra senha pessoal 2026!'},rotated.cookie);assert.match(enrollment.data.challenge,/^[a-f0-9]{64}$/);assert.equal(emails.at(-1).to[0],admin.email);assert.match(emails.at(-1).subject,/autenticação em duas etapas/);const mfaEvent=sql.prepare('SELECT * FROM auth_email_events ORDER BY created DESC LIMIT 1').get();assert.equal(mfaEvent.kind,'mfa');assert.equal(mfaEvent.status,'accepted');assert.equal(mfaEvent.recipient_masked,'a***@example.test');
await request('auth/totp-enable','POST',{challenge:enrollment.data.challenge,code:'000000'},rotated.cookie,undefined,400);
await request('auth/totp-enable','POST',{challenge:enrollment.data.challenge,code:mfaCode()},rotated.cookie);
assert.equal((await request('auth/totp-status','GET',null,rotated.cookie)).data.enabled,true);
const pendingLogin=await request('auth/login','POST',{identifier:admin.email,password:'Outra senha pessoal 2026!'});assert.equal(pendingLogin.data.requiresMfa,true);assert(!pendingLogin.cookie);assert.equal(emails.at(-1).to[0],admin.email);assert.equal((await request('auth/session')).data.authenticated,false);
const loginCode=mfaCode(),verified=await request('auth/totp-verify','POST',{challenge:pendingLogin.data.challenge,code:loginCode});assert(verified.cookie);assert.equal((await request('auth/session','GET',null,verified.cookie)).data.authenticated,true);await request('auth/totp-verify','POST',{challenge:pendingLogin.data.challenge,code:loginCode},'',undefined,401);
// Password recovery still requires the email factor after the temporary password is changed.
await request('auth/request-access','POST',{identifier:admin.email},'',undefined,202);const recoveryPassword=temporary(admin.email),recoveryLogin=await request('auth/login','POST',{identifier:admin.email,password:recoveryPassword});assert(recoveryLogin.data.mustChange);const recovered=await request('auth/password','POST',{password:'Nova senha recuperada 2026!'},recoveryLogin.cookie);assert.equal(recovered.data.requiresMfa,true);assert(!recovered.cookie);const afterRecovery=await request('auth/totp-verify','POST',{challenge:recovered.data.challenge,code:mfaCode()});assert(afterRecovery.cookie);
await request('auth/totp-disable','POST',{currentPassword:'Senha incorreta'},afterRecovery.cookie,undefined,401);await request('auth/totp-disable','POST',{currentPassword:'Nova senha recuperada 2026!'},afterRecovery.cookie);assert.equal((await request('auth/totp-status','GET',null,afterRecovery.cookie)).data.enabled,false);
console.log('PASS: cryptographic temporary passwords, email acceptance/error paths, no plaintext persistence/response, single use and expiration, forced change, permanent password preservation, company privilege isolation, restricted sessions, session revocation, CSRF, email privacy, escaping and canonical account throttling.');
}finally{globalThis.fetch=originalFetch}
export {env,sql,admin,request,emails,temporary,emailMock};
export const currentAdminPassword='Nova senha recuperada 2026!';
