// Editorial records are immutable, separate from the live course and student progress.
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const prefix=course=>'editorial:v1:'+encodeURIComponent(course)+':';
const uuid=()=>crypto.randomUUID();
const stamp=()=>new Date().toISOString();
const setting=(db,key,value)=>db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').bind(key,JSON.stringify(value));
const audit=(db,u,kind,course,id,created)=>db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').bind(uuid(),u.id,'editorial-'+kind,course+':'+id,created);
const bounded=(value,min,max,fallback)=>{const number=Number(value);return Number.isFinite(number)?Math.max(min,Math.min(max,Math.floor(number))):fallback};

export function courseSnapshot(c){return {id:c.id,title:c.title,description:c.description,level:c.level,folder:c.folder,published:Number(c.published),sort:c.sort,modules:typeof c.body==='string'?JSON.parse(c.body):c.modules,...(typeof c.development==='boolean'?{development:c.development}:{})}}
export async function fingerprint(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')}

export async function editorialHistoryStatements(db,u,{course,kind,before,after,created=stamp(),guard}){
 const id=uuid(),root=prefix(course.id),prior=before?courseSnapshot(before):null,next=courseSnapshot(after);
 const key=root+created+':'+id,record={id,key,course:course.id,kind,actor:{id:u.id,name:u.name},created,fromVersion:prior?await fingerprint(prior):null,toVersion:await fingerprint(next),before:prior,after:next};
 const statements=guard?[
  db.prepare('INSERT INTO settings(key,value) SELECT ?,? WHERE EXISTS(SELECT 1 FROM courses WHERE id=? AND updated=? AND body=?)').bind(key,JSON.stringify(record),guard.id,guard.updated,guard.body),
  db.prepare('INSERT INTO audit SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM courses WHERE id=? AND updated=? AND body=?)').bind(uuid(),u.id,'editorial-'+kind,course.id+':'+id,created,guard.id,guard.updated,guard.body)
 ]:[setting(db,key,record),audit(db,u,kind,course.id,id,created)];
 return {record,key,statements};
}

function matches(record,filters){
 if(filters.kind&&record.kind!==filters.kind)return false;
 if(filters.actor&&!(record.actor?.id===filters.actor||record.actor?.name?.toLocaleLowerCase('pt-BR').includes(filters.actor.toLocaleLowerCase('pt-BR'))))return false;
 if(filters.from&&record.created<filters.from)return false;
 if(filters.to&&record.created.slice(0,10)>filters.to)return false;
 if(filters.version&&!JSON.stringify([record.id,record.fromVersion,record.toVersion,record.base,record.restoredFrom]).includes(filters.version))return false;
 if(filters.q&&!JSON.stringify([record.kind,record.actor?.name,record.text,record.before?.title,record.after?.title,record.content?.title]).toLocaleLowerCase('pt-BR').includes(filters.q.toLocaleLowerCase('pt-BR')))return false;
 return true;
}

export async function editorialRoute({db,u,c,verb,action,body,validateModules,query={},publish}){
 if(!['admin','teacher'].includes(u.role))fail(403,'Acesso editorial restrito.');
 const root=prefix(c.id),live=courseSnapshot(c),revision=await fingerprint(live);
 const get=async key=>{const full=typeof key==='string'&&key.startsWith(root)?key:root+String(key||'');const row=await db.prepare('SELECT value FROM settings WHERE key=?').bind(full).first();try{const record=row?JSON.parse(row.value):null;return record?.course===c.id?record:null}catch{return null}};
 const actor={id:u.id,name:u.name};
 if(verb==='GET'&&!action){
  const page=bounded(query.page,1,1000000,1),size=bounded(query.size,1,50,20),cursor=typeof query.cursor==='string'?query.cursor:'\uffff';
  const filters={kind:String(query.kind||''),actor:String(query.actor||''),from:String(query.from||''),to:String(query.to||''),version:String(query.version||''),q:String(query.q||'')};
  const records=[];let seek=cursor,scanned=0,hasMore=false;
  // Read the course-scoped key range in bounded chunks. Unlike the old global audit LIMIT 100,
  // every older record remains pageable without loading unrelated audit events.
  while(records.length<size+1&&scanned<10000){
   const rows=(await db.prepare('SELECT key,value FROM settings WHERE key LIKE ? AND key<? ORDER BY key DESC LIMIT ?').bind(root+'%',seek,Math.min(250,10000-scanned)).all()).results||[];
   if(!rows.length)break;
   for(const row of rows){seek=row.key;scanned++;let entry;try{entry=JSON.parse(row.value)}catch{continue}if(entry?.course===c.id&&entry.kind!=='presence'&&matches({...entry,key:row.key},filters))records.push({...entry,key:row.key})}
   if(rows.length<Math.min(250,10000-(scanned-rows.length)))break;
  }
  hasMore=records.length>size||scanned>=10000;
  const pageRecords=records.slice(0,size);
  return {course:live,revision,actor,records:pageRecords.map(summarize),page,size,hasMore,cursor:hasMore?(records.length>size?pageRecords.at(-1)?.key:seek):null,scanned};
 }
 if(verb==='GET'&&action==='record'){
  const recordId=body?.id;if(typeof recordId!=='string'||recordId.length>300)fail(400,'Registro inválido.');
  const record=await get(recordId);if(!record||record.course!==c.id)fail(404,'Registro não encontrado.');return record;
 }
 if(verb==='POST'&&action==='presence'){
  const id=u.id,created=stamp(),key=root+'presence:'+encodeURIComponent(id),presence={course:c.id,kind:'presence',actor,updated:created,expires:Date.now()+60000};
  await db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify(presence)).run();
  const rows=(await db.prepare('SELECT key,value FROM settings WHERE key LIKE ? ORDER BY key DESC LIMIT ?').bind(root+'presence:%',100).all()).results||[];
  return {active:rows.flatMap(row=>{try{const item=JSON.parse(row.value);return item.course===c.id&&item.kind==='presence'&&item.expires>Date.now()&&item.actor?.id!==u.id?[item.actor]:[]}catch{return []}})};
 }
 if(verb!=='POST')fail(404,'Ação editorial desconhecida.');
 if(action==='prepare-publish'){
  const rid=body?.id;if(typeof rid!=='string'||rid.length>300)fail(400,'Registro inválido.');
  const record=await get(rid);if(!record?.content||!['draft','restore'].includes(record.kind))fail(404,'Rascunho não encontrado.');
  return {content:record.content,revision,stale:record.base!==revision||record.stale,recordId:record.id};
 }
 if(action==='publish'){
  if(typeof publish!=='function')fail(503,'A publicação editorial não está disponível.');
  const rid=body?.id;if(typeof rid!=='string'||rid.length>300)fail(400,'Registro inválido.');
  const record=await get(rid);if(!record?.content||!['draft','restore'].includes(record.kind))fail(404,'Rascunho não encontrado.');
  const latest=courseSnapshot(c),latestRevision=await fingerprint(latest);
  if(record.base!==latestRevision)fail(409,'O curso foi alterado desde a criação deste rascunho. Reabra o editor visual e salve uma nova versão antes de publicar.');
  const content=record.content,draft={...latest,...content,modules:validateModules(content.modules,c.id)};
  const result=await publish(draft,latestRevision);
  return {...result,recordId:record.id};
 }
 const b=body||{},recordId=uuid(),created=stamp();
 if(!['snapshot','draft','comment','restore'].includes(action))fail(400,'Ação editorial inválida.');
 let record={id:recordId,course:c.id,kind:action,actor,created,base:revision};
 if(action==='comment'){
  const text=typeof b.text==='string'?b.text.trim():'';if(!text||text.length>4000)fail(400,'Informe um comentário de até 4.000 caracteres.');record.text=text;
 }else if(action==='snapshot')record.content=live;
 else if(action==='restore'){
  const previous=typeof b.id==='string'?await get(b.id):null;if(!previous?.content&&!previous?.after)fail(404,'Versão não encontrada.');
  record.content=previous.content||previous.after;record.restoredFrom=previous.id;
 }else{
  if(!b.content||typeof b.content!=='object'||Array.isArray(b.content))fail(400,'Rascunho inválido.');const d=b.content;
  if(typeof d.title!=='string'||!d.title.trim()||d.title.length>180)fail(400,'Título inválido.');
  record.content={...live,title:d.title.trim(),description:String(d.description??'').slice(0,4000),folder:String(d.folder??live.folder).slice(0,100),level:['Básico','Intermediário','Difícil'].includes(d.level)?d.level:live.level,sort:bounded(d.sort,0,1000000,live.sort),published:Number(d.published??live.published)?1:0,modules:validateModules(d.modules,c.id)};
 }
 record.stale=typeof b.base==='string'&&b.base!==revision;if(action==='draft'&&typeof b.base==='string')record.base=b.base;
 const encoded=JSON.stringify(record);if(encoded.length>1000000)fail(413,'Registro editorial muito extenso.');
 const key=root+created+':'+recordId;record.id=key;record.key=key;await db.batch([setting(db,key,record),audit(db,u,action,c.id,recordId,created)]);return record;
}

function summarize(record){return {id:record.id,key:record.key,kind:record.kind,actor:record.actor,created:record.created,base:record.base,fromVersion:record.fromVersion,toVersion:record.toVersion,stale:record.stale,text:record.text,restoredFrom:record.restoredFrom,content:record.content?{title:record.content.title}:undefined,before:record.before?{title:record.before.title}:undefined,after:record.after?{title:record.after.title}:undefined}}
