import assert from 'node:assert/strict';
import {editorialRoute,editorialHistoryStatements,fingerprint,courseSnapshot} from '../lib/editorial.mjs';
const settings=new Map(),audit=[];
const like=(value,pattern)=>{const re=new RegExp('^'+pattern.replace(/[.+^${}()|[\\]\\\\]/g,'\\$&').replaceAll('%','.*').replaceAll('_','.')+'$');return re.test(value)};
const db={
 prepare(sql){return {sql,params:[],bind(...params){return {...this,params}},async first(){return settings.has(this.params[0])?{value:settings.get(this.params[0])}:null},async all(){const [pattern,cursor,limit]=this.params;if(this.sql.includes('key<?'))return {results:[...settings].filter(([key])=>like(key,pattern)&&key<cursor).sort(([a],[b])=>b.localeCompare(a)).slice(0,limit).map(([key,value])=>({key,value}))};if(this.sql.includes('key LIKE ?'))return {results:[...settings].filter(([key])=>like(key,pattern)).sort(([a],[b])=>b.localeCompare(a)).slice(0,limit).map(([key,value])=>({key,value}))};return {results:[]}},async run(){const [key,value]=this.params;settings.set(key,value);return {meta:{changes:1}}}}},
 async batch(items){const out=[];for(const item of items){const {sql,params}=item;if(sql.startsWith('INSERT INTO settings')){if(sql.includes('ON CONFLICT'))settings.set(params[0],params[1]);else settings.set(params[0],params[1]);out.push({meta:{changes:1}})}else if(sql.startsWith('INSERT INTO audit')){audit.push({id:params[0],user:params[1],action:params[2],target:params[3],created:params[4]});out.push({meta:{changes:1}})}else out.push({meta:{changes:1}})}return out}
};
const c={id:'course',title:'Original',description:'Descrição',level:'Básico',folder:'Cyber',published:1,sort:0,body:'[]',updated:'2026-01-01T00:00:00.000Z'};
const u={id:'admin',name:'Admin',role:'admin'},teacher={id:'teacher',name:'Professora',role:'teacher'},student={id:'student',name:'Aluno',role:'student'};
const invoke=(verb,action,body,actor=u,course=c,query={})=>editorialRoute({db,u:actor,c:course,verb,action,body,query,validateModules:m=>{assert(Array.isArray(m));return m},publish:async content=>({ok:true,title:content.title})});
const before=await invoke('GET');assert.equal(before.revision,await fingerprint(courseSnapshot(c)));
await assert.rejects(invoke('GET',null,null,student),e=>e.status===403);
const snapshot=await invoke('POST','snapshot',{});assert.equal(snapshot.content.title,'Original');assert.match(snapshot.id,/^editorial:v1:course:/);
const draft=await invoke('POST','draft',{base:before.revision,content:{title:'Novo',description:'Nova',modules:[]}},teacher);assert.equal(draft.actor.id,'teacher');assert.equal(draft.stale,false);assert.equal(c.title,'Original');
const changed={...c,title:'Alterado'};
const stale=await invoke('POST','draft',{base:before.revision,content:{title:'Outro',modules:[]}},u,changed);assert.equal(stale.stale,true);
const comment=await invoke('POST','comment',{text:'Revisar'},teacher);assert.equal(comment.text,'Revisar');
const restore=await invoke('POST','restore',{id:snapshot.id});assert.equal(restore.content.title,'Original');assert.equal(restore.restoredFrom,snapshot.id);
assert.equal((await invoke('GET')).records.length,5);
assert.equal((await invoke('GET','record',{id:draft.id})).content.title,'Novo');
await assert.rejects(invoke('GET','record',{id:draft.id},u,{...c,id:'other'}),e=>e.status===404);
await assert.rejects(invoke('POST','comment',{text:''}),e=>e.status===400);
const published=await invoke('POST','publish',{id:draft.id},u,c);assert.equal(published.title,'Novo');
await assert.rejects(invoke('POST','publish',{id:draft.id},u,changed),e=>e.status===409);
await invoke('POST','presence',{},teacher);const active=await invoke('POST','presence',{},u);assert.equal(active.active[0].id,'teacher');
const history=await editorialHistoryStatements(db,u,{course:{id:c.id},kind:'course_update',before:c,after:{...c,title:'Versão 2',body:'[]'}});assert.equal(history.record.fromVersion,await fingerprint(courseSnapshot(c)));assert.notEqual(history.record.toVersion,history.record.fromVersion);
for(let i=0;i<125;i++){const created=new Date(Date.UTC(2025,0,1,0,0,i)).toISOString(),id='legacy-'+String(i).padStart(4,'0'),key='editorial:v1:course:'+created+':'+id;settings.set(key,JSON.stringify({id,key,course:c.id,kind:'course_update',actor:u,created,fromVersion:'old-'+i,toVersion:'new-'+i,before:{title:'Antes'},after:{title:'Depois'}}))}
let cursor='',seen=0,pages=0;do{const result=await invoke('GET',null,null,u,c,{...(cursor?{cursor}:{}),size:20});seen+=result.records.length;cursor=result.cursor||'';pages++;if(!result.hasMore)break}while(pages<30);assert.equal(seen,130);assert.equal(pages,7);
const filtered=await invoke('GET',null,null,u,c,{kind:'course_update',actor:'admin',version:'new-124',size:20});assert.equal(filtered.records.length,1);assert.equal(filtered.records[0].toVersion,'new-124');
console.log('PASS: staff permissions, independent drafts, stale revision protection, publish validation hook, immutable snapshots, restoration, presence, automatic history fingerprints, and complete filtered cursor pagination beyond 100 records.');

// A malformed or migrated record must never cross the course boundary.
const foreignKey='editorial:v1:course:foreign';
settings.set(foreignKey,JSON.stringify({course:'other',kind:'draft',base:before.revision,content:{title:'Foreign',modules:[]}}));
for(const action of ['prepare-publish','publish','restore']) await assert.rejects(invoke('POST',action,{id:foreignKey}),e=>e.status===404);
await assert.rejects(invoke('GET','record',{id:foreignKey}),e=>e.status===404);
settings.set('editorial:v1:course:presence:foreign',JSON.stringify({course:'other',kind:'presence',actor:{id:'foreign'},expires:Date.now()+60000}));
assert(!(await invoke('POST','presence',{},u)).active.some(actor=>actor.id==='foreign'));
