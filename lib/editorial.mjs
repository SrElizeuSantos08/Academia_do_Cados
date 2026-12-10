// Editorial records are immutable, separate from the live course and student progress.
const read=(db,key)=>db.prepare('SELECT value FROM settings WHERE key=?').bind(key).first();
const put=(db,key,value)=>db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').bind(key,JSON.stringify(value));
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const prefix=course=>'editorial:v1:'+encodeURIComponent(course)+':';
const uuid=()=>crypto.randomUUID();
export function editorialStatements(db,u,course,kind,content,base,extra={}){
 const id=uuid(),created=stamp(),record={id,course,kind,actor:{id:u.id,name:u.name},created,base,content,...extra};
 return [put(db,prefix(course)+id,record),db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').bind(uuid(),u.id,'editorial-'+kind,course+':'+id,created)];
}
const stamp=()=>new Date().toISOString();
export function courseSnapshot(c){return {id:c.id,title:c.title,description:c.description,level:c.level,folder:c.folder,published:Number(c.published),sort:c.sort,modules:JSON.parse(c.body)}}
export async function fingerprint(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')}
export async function editorialRoute({db,u,c,verb,action,body,validateModules}){
 if(!['admin','teacher'].includes(u.role))fail(403,'Acesso editorial restrito.');
 const root=prefix(c.id),live=courseSnapshot(c),revision=await fingerprint(live);
 // Immutable linked records: each save has its own ID, so concurrent saves never overwrite one another.
 // Existing fixed-query gateway supports these statements without schema changes.
 const get=async key=>{const row=await read(db,key);return row?JSON.parse(row.value):null};
 const actor={id:u.id,name:u.name};
 if(verb==='GET'&&!action){
   // The existing audit query is globally capped at 100; only editorial records for this course are returned.
   const rows=(await db.prepare('SELECT a.*,p.name FROM audit a JOIN people p ON p.id=a.user ORDER BY a.created DESC LIMIT 100').all()).results;
   const records=[];
   for(const row of rows){if(!row.action.startsWith('editorial-')||!row.target.startsWith(c.id+':'))continue;
     const rid=row.target.slice(c.id.length+1);if(!/^[0-9a-f-]{36}$/i.test(rid))continue;
     const entry=await get(root+rid);if(entry)records.push({id:entry.id,kind:entry.kind,actor:entry.actor,created:entry.created,base:entry.base,stale:entry.stale,text:entry.text,restoredFrom:entry.restoredFrom});
   }
   return {course:live,revision,actor,records};
 }
 if(verb==='GET'&&action==='record'){
   const recordId=body?.id;
   if(!/^[0-9a-f-]{36}$/i.test(recordId||''))fail(400,'Registro inválido.');
   const record=await get(root+recordId);if(!record)fail(404,'Registro não encontrado.');return record;
 }
 if(verb!=='POST')fail(404,'Ação editorial desconhecida.');
 if(action==='prepare-publish'){
   const rid=body?.id;
   if(!/^[0-9a-f-]{36}$/i.test(rid||''))fail(400,'Registro inválido.');
   const record=await get(root+rid);
   if(!record?.content||!['draft','restore'].includes(record.kind))fail(404,'Rascunho não encontrado.');
   return {content:record.content,revision,stale:record.base!==revision||record.stale,recordId:rid};
 }
 const b=body||{},recordId=uuid(),created=stamp();
 if(!['snapshot','draft','comment','restore'].includes(action))fail(400,'Ação editorial inválida.');
 let record={id:recordId,course:c.id,kind:action,actor,created,base:revision};
 if(action==='comment'){
   const text=typeof b.text==='string'?b.text.trim():'';
   if(!text||text.length>4000)fail(400,'Informe um comentário de até 4.000 caracteres.');
   record.text=text;
 }else if(action==='snapshot'){record.content=live;}
 else if(action==='restore'){
   if(!/^[0-9a-f-]{36}$/i.test(b.id||''))fail(400,'Registro inválido.');
   const previous=await get(root+b.id);if(!previous?.content)fail(404,'Versão não encontrada.');
   record.content=previous.content;record.restoredFrom=previous.id;
 }else{
   if(!b.content||typeof b.content!=='object'||Array.isArray(b.content))fail(400,'Rascunho inválido.');
   const d=b.content;
   if(typeof d.title!=='string'||!d.title.trim()||d.title.length>180)fail(400,'Título inválido.');
   record.content={...live,title:d.title.trim(),description:String(d.description??'').slice(0,4000),folder:String(d.folder??live.folder).slice(0,100),level:['Básico','Intermediário','Difícil'].includes(d.level)?d.level:live.level,sort:Math.max(0,Math.min(1000000,Number(d.sort??live.sort)||0)),published:Number(d.published??live.published)?1:0,modules:validateModules(d.modules,c.id)};
 }
 record.stale=typeof b.base==='string'&&b.base!==revision;
 if(action==='draft'&&typeof b.base==='string')record.base=b.base;
 const encoded=JSON.stringify(record);if(encoded.length>1000000)fail(413,'Registro editorial muito extenso.');
 await db.batch([put(db,root+recordId,record),db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').bind(uuid(),u.id,'editorial-'+action,c.id+':'+recordId,created)]);
 return record;
}
