import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {SupabaseDatabase} from '../../lib/database.mjs';
import {trainingDeadlineRoute as route} from '../../lib/training-deadline-route.mjs';
import {closingAssessment} from '../../lib/certification.mjs';
const container=process.env.PG_CONTAINER;
assert.ok(container,'Disposable PostgreSQL container required');
function pg(sql){return execFileSync('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','academy_test'],{input:sql,encoding:'utf8',timeout:30000}).trim();}
assert.equal(pg('SELECT current_database();'),'academy_test');
const quote=v=>v===null?'NULL':"'"+String(v).replaceAll("'","''")+"'";
const postgres=new SupabaseDatabase({SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test_only'},async(_url,options)=>{
  const payload=JSON.parse(options.body);
  try{
    const result=pg('SET ROLE service_role; SELECT public.academia_backend_batch('+quote(JSON.stringify(payload.statements))+'::jsonb);');
    return new Response(result,{status:200});
  }catch{return new Response('{}',{status:400});}
});
// Invoke the same route logic while retaining the production provider guard.
// This wrapper is test-only; the real adapter still identifies as Supabase.
const pgDb={prepare:postgres.prepare.bind(postgres),batch:postgres.batch.bind(postgres)};
const sqlite=new DatabaseSync(':memory:');
sqlite.exec('CREATE TABLE people(id TEXT PRIMARY KEY,active INTEGER);CREATE TABLE courses(id TEXT PRIMARY KEY,body TEXT,published INTEGER);CREATE TABLE enrollments(user TEXT,course TEXT,created TEXT,PRIMARY KEY(user,course));CREATE TABLE progress(user TEXT,course TEXT,lesson TEXT,done INTEGER,score INTEGER,updated TEXT,PRIMARY KEY(user,course,lesson));CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE audit(id TEXT PRIMARY KEY,user TEXT,action TEXT,target TEXT,created TEXT);');
const db={prepare(q){return {bind(...a){return {first:async()=>sqlite.prepare(q).get(...a)||null,all:async()=>({results:sqlite.prepare(q).all(...a)}),run:async()=>({meta:{changes:Number(sqlite.prepare(q).run(...a).changes)}})}}}},async batch(stmts){sqlite.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());sqlite.exec('COMMIT');return r;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
const course={id:'equivalence-course',published:1,body:JSON.stringify([{id:'m',title:'Module',lessons:[{id:'l'}]}])};
const final=await closingAssessment(course);
sqlite.prepare('INSERT INTO courses VALUES(?,?,?)').run(course.id,course.body,1);
let seed='INSERT INTO academia.courses(id,title,body,published,updated) VALUES('+[course.id,'Equivalence',course.body,1,'2026-12-23'].map(quote).join(',')+');';
for(let i=0;i<70;i++){
 const u='eq-'+String(i).padStart(3,'0'),active=i===0?0:1;
 sqlite.prepare('INSERT INTO people VALUES(?,?)').run(u,active);
 sqlite.prepare('INSERT INTO enrollments VALUES(?,?,?)').run(u,course.id,'g1');
 seed+='INSERT INTO academia.people(id,login_email,email,name,ra,active,created) VALUES('+[u,u+'@example.invalid',u+'@example.invalid',u,'EQ'+i,active,'2026-12-23'].map(quote).join(',')+');';
 seed+='INSERT INTO academia.enrollments("user",course,created) VALUES('+[u,course.id,'g1'].map(quote).join(',')+');';
}
for(const u of ['eq-001','eq-002'])for(const lesson of ['l',final.key]){
 const row=[u,course.id,lesson,1,80,'2026-12-23T10:00:00Z'];
 sqlite.prepare('INSERT INTO progress VALUES(?,?,?,?,?,?)').run(...row);
 seed+='INSERT INTO academia.progress("user",course,lesson,done,score,updated) VALUES('+row.map(quote).join(',')+');';
}
pg('BEGIN;'+seed+'COMMIT;');
const actor={id:'eq-admin',role:'admin',active:1},clock=new Date('2026-12-23T15:00:00Z');
const invoke=(database,path,verb='GET',dueDate,who=actor)=>route({db:database,path,verb,actor:who,clock,json:async()=>({dueDate})});
async function same(path,verb='GET',dueDate,who=actor){
 const a=await invoke(db,path,verb,dueDate,who),b=await invoke(pgDb,path,verb,dueDate,who);
 assert.deepEqual(b,a);return a;
}
await assert.rejects(invoke(postgres,['summary',course.id]),{status:503});
await same(['course',course.id],'PATCH','2026-12-23');
await same(['enrollment',course.id,'eq-002'],'PATCH','2026-12-22');
await same(['enrollment',course.id,'eq-003'],'PATCH','2027-02-01');
const summary=await same(['summary',course.id]);
assert.equal(summary.total,70);assert.equal(summary.inactive,1);assert.equal(summary.completed_on_time,1);assert.equal(summary.completed_late,1);assert.equal(summary.on_track,1);assert.equal(summary.due_soon,66);assert.equal(summary.completionOnTimeRate,50);
for(const u of ['eq-001','eq-002','eq-003','eq-069']){
 await same(['status',course.id,u]);
 await same(['me',course.id],'GET',undefined,{id:u,active:1,role:'student'});
}
await same(['enrollment',course.id,'eq-003'],'PATCH',null);
await same(['course',course.id],'PATCH',null);
await same(['summary',course.id]);
for(const database of [db,pgDb]){
 const student={id:'eq-001',role:'student',active:1};
 await assert.rejects(invoke(database,['summary',course.id],'GET',undefined,student),{status:403});
 await assert.rejects(invoke(database,['course',course.id],'PATCH','2027-01-01',student),{status:403});
 await assert.rejects(invoke(database,['enrollment',course.id,'missing'],'GET'),{status:404});
}
const audit=sqlite.prepare('SELECT user,action,target FROM audit ORDER BY action,target').all().map(r=>({...r}));
const pgAudit=JSON.parse(pg("SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.action,a.target),'[]'::jsonb) FROM (SELECT \"user\",action,target FROM academia.audit WHERE \"user\"='eq-admin') a;"));
assert.deepEqual(pgAudit,audit);
assert.equal(audit.length,5);
pg("BEGIN; DELETE FROM academia.audit WHERE \"user\"='eq-admin'; DELETE FROM academia.settings WHERE key='course:equivalence-course:mandatory_due_date' OR key LIKE 'training:enrollment:%equivalence-course%'; DELETE FROM academia.progress WHERE course='equivalence-course'; DELETE FROM academia.enrollments WHERE course='equivalence-course'; DELETE FROM academia.courses WHERE id='equivalence-course'; DELETE FROM academia.people WHERE id LIKE 'eq-%'; COMMIT;");
sqlite.close();
console.log('PASS: SQLite and PostgreSQL gateway deadline persistence, 70 enrollments, pagination, classification, summary, permissions and audit equivalence');
