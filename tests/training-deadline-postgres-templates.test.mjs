import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {postgresSql} from '../lib/postgres-sql.mjs';
const list=JSON.parse(readFileSync(new URL('../lib/postgres-compatibility.json',import.meta.url),'utf8'));
const queries=list.filter(q=>q.includes('enrollments e LEFT JOIN people')||q.includes('IN (?,')||q.includes('WHERE EXISTS(SELECT 1 FROM enrollments'));
assert.equal(queries.length,7);
for(const q of queries){const result=postgresSql(q);assert.ok(result.arity<=100);assert.equal(result.registration,false);assert.equal(result.arity,(q.match(/\?/g)||[]).length);if(q.startsWith('INSERT'))assert.ok(result.write);else assert.equal(result.write,false);}
console.log('PASS: seven fixed deadline query templates and bounded parameter counts');
