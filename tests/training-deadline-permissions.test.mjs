import assert from 'node:assert/strict';
import {trainingDeadlineRoute as route} from '../lib/training-deadline-route.mjs';
const admin={id:'admin',active:1,role:'admin'},student={id:'s',active:1,role:'student'};
const operations=[['course','c'],['enrollment','c','s'],['summary','c'],['status','c','s'],['me','c']];
let touched=0;
const db={provider:'supabase',prepare(){touched++;throw Error('Database must not be reached');},batch(){touched++;throw Error('Database must not be reached');}};
const run=(actor,path,verb='GET')=>route({db,actor,path,verb,supabaseEnabled:true,json:async()=>{touched++;throw Error('Body must not be read');}});
for(const actor of [null,undefined,{...admin,active:0},{...student,active:0},{...admin,active:true},{...admin,id:7},{...admin,id:' '},{...admin,role:'manager'},{...admin,role:'teacher'},{...admin,role:'unknown'}]){
 for(const path of operations)for(const verb of ['GET','PATCH'])await assert.rejects(run(actor,path,verb),{status:403});
}
for(const path of operations.filter(p=>p[0]!=='me'))for(const verb of ['GET','PATCH'])await assert.rejects(run(student,path,verb),{status:403});
await assert.rejects(run(admin,['me','c']),{status:403});
await assert.rejects(run(student,['me','c'],'PATCH'),{status:405});
await assert.rejects(run(student,['me','c','other']),{status:404});
for(const path of [['summary','c'],['status','c','s']])await assert.rejects(run(admin,path,'PATCH'),{status:405});
for(const path of [['course','c'],['enrollment','c','s']])for(const method of ['DELETE','PUT','POST','HEAD'])await assert.rejects(run(admin,path,method),{status:405});
for(const path of [[],['course'],['enrollment','c'],['course','c','extra'],['constructor','c']])await assert.rejects(run(admin,path),{status:404});
for(const id of ['', ' ', 'x'.repeat(81), 42, 'bad\nvalue'])await assert.rejects(run(admin,['course',id]),{status:400});
assert.equal(touched,0);
console.log('PASS: deadline permission matrix, strict route shape and methods, invalid identifiers, zero database access on rejection');
