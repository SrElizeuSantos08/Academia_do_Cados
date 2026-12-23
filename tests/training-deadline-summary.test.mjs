import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {trainingDeadlineRoute as route} from '../lib/training-deadline-route.mjs';
import {closingAssessment} from '../lib/certification.mjs';
const sql=new DatabaseSync(':memory:');
sql.exec("CREATE TABLE courses(id TEXT PRIMARY KEY,body TEXT);CREATE TABLE enrollments(user TEXT,course TEXT,created TEXT);CREATE TABLE people(id TEXT PRIMARY KEY,active INTEGER);CREATE TABLE progress(user TEXT,course TEXT,lesson TEXT,done INTEGER,score INTEGER,updated TEXT);CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);");
const course={id:'c',body:JSON.stringify([{id:'m',title:'M',lessons:[{id:'l'}]}])};
sql.prepare('INSERT INTO courses VALUES(?,?)').run(course.id,course.body);
sql.prepare('INSERT INTO settings VALUES(?,?)').run('course:c:mandatory_due_date','"2026-12-22"');
const final=await closingAssessment(course);
for(let i=0;i<1000;i++){const u='u'+i;sql.prepare('INSERT INTO people VALUES(?,?)').run(u,i===0?0:1);sql.prepare('INSERT INTO enrollments VALUES(?,?,?)').run(u,'c','1');}
for(const u of ['u1','u2']){sql.prepare('INSERT INTO progress VALUES(?,?,?,?,?,?)').run(u,'c','l',1,80,'2026-12-22T10:00:00Z');sql.prepare('INSERT INTO progress VALUES(?,?,?,?,?,?)').run(u,'c',final.key,1,80,'2026-12-22T10:00:00Z');}
for(const [u,created,date] of [['u2','1','2026-12-21'],['u3','1','2027-01-20'],['u4','0','2027-01-20']])sql.prepare('INSERT INTO settings VALUES(?,?)').run('training:enrollment:'+JSON.stringify([u,'c',created]),JSON.stringify(date));
let queries=0;
const db={prepare(q){queries++;return {bind(...a){return {first:async()=>sql.prepare(q).get(...a),all:async()=>({results:sql.prepare(q).all(...a)})}}}}};
const actor={id:'admin',role:'admin',active:1};
const run=(opts={})=>route({db,actor,path:['summary','c'],verb:'GET',clock:new Date('2026-12-22T15:00:00Z'),...opts});
const result=await run();
assert.equal(result.total,1000);assert.equal(result.due_soon,996);assert.equal(result.inactive,1);assert.equal(result.completed_on_time,1);assert.equal(result.completed_late,1);assert.equal(result.on_track,1);assert.equal(result.completionOnTimeRate,50);assert.equal(queries,6);
await assert.rejects(run({actor:{id:'a',role:'student',active:1}}),{status:403});
await assert.rejects(run({verb:'PATCH'}),{status:405});
await assert.rejects(run({path:['summary','missing']}),{status:404});
sql.close();console.log('PASS: course deadline summary, 1000 enrollments, six database queries, isolation and access control');
