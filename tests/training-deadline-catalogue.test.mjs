import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import catalogue from '../lib/postgres-catalogue.json' with {type:'json'};
import compatibility from '../lib/postgres-compatibility.json' with {type:'json'};
import {postgresSql,normalizeSql} from '../lib/postgres-sql.mjs';
for(const q of compatibility){const sqlite=normalizeSql(q),entry=catalogue.find(e=>e.sqlite===sqlite);assert.ok(entry);assert.equal(entry.id,createHash('sha256').update(sqlite).digest('hex'));const {id,...rest}=entry;assert.deepEqual(rest,{sqlite,...postgresSql(sqlite)});}
console.log('PASS: exact query IDs and PostgreSQL conversion for compatibility catalogue');
