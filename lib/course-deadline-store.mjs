import {trainingDeadline} from './training-deadlines.mjs';

// Course deadline storage uses the existing private settings table. No schema
// change is required on D1 or on the Supabase fixed-query adapter.
function error(status,message){return Object.assign(new Error(message),{status});}
function keyFor(courseId){
  if(typeof courseId!=='string'||!courseId.length||courseId.length>80)throw error(400,'Curso inválido.');
  return 'course:'+courseId+':mandatory_due_date';
}
function requireAdmin(actor){
  if(actor?.role!=='admin'||typeof actor.id!=='string'||!actor.id||actor.active!==1)throw error(403,'Acesso restrito à administração.');
}
function validate(value){
  if(value===null)return null;
  if(typeof value!=='string')throw error(400,'Prazo inválido. Use AAAA-MM-DD ou null.');
  try{trainingDeadline({courseDueDate:value},'2000-01-01');}
  catch{throw error(400,'Prazo inválido. Use AAAA-MM-DD ou null.');}
  return value;
}
async function requireCourse(db,courseId){
  if(!await db.prepare('SELECT * FROM courses WHERE id=?').bind(courseId).first())throw error(404,'Curso não encontrado.');
}
export async function readCourseDeadline(db,actor,courseId){
  requireAdmin(actor);
  return readStoredCourseDeadline(db,courseId);
}
// Internal read helper; callers must authorize the associated enrollment first.
export async function readStoredCourseDeadline(db,courseId){
  const key=keyFor(courseId);
  await requireCourse(db,courseId);
  const row=await db.prepare('SELECT value FROM settings WHERE key=?').bind(key).first();
  if(!row)return null;
  // An explicit JSON null clears the deadline without deleting the settings row.
  return validate(JSON.parse(row.value));
}
export async function saveCourseDeadline(db,actor,courseId,dueDate){
  requireAdmin(actor);
  const key=keyFor(courseId),value=validate(dueDate);
  await requireCourse(db,courseId);
  const auditId=globalThis.crypto.randomUUID(),created=new Date().toISOString();
  await db.batch([
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify(value)),
    db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').bind(auditId,actor.id,value===null?'course-deadline-clear':'course-deadline-save',courseId,created)
  ]);
  return {courseId,mandatory_due_date:value};
}
