import {trainingDeadline} from './training-deadlines.mjs';
import {readStoredCourseDeadline} from './course-deadline-store.mjs';
function fail(status,message){throw Object.assign(new Error(message),{status});}
function authorize(actor){if(actor?.role!=='admin'||actor.active!==1||typeof actor.id!=='string'||!actor.id)fail(403,'Acesso restrito à administração.');}
function validateId(value){if(typeof value!=='string'||!value||value.length>80)fail(400,'Identificador inválido.');}
function validateDate(value){
  if(value===null)return null;
  if(typeof value!=='string')fail(400,'Prazo inválido.');
  try{trainingDeadline({enrollmentDueDate:value},'2000-01-01');}catch{fail(400,'Prazo inválido.');}
  return value;
}
async function enrollment(db,user,course){
  validateId(user);validateId(course);
  const row=await db.prepare('SELECT * FROM enrollments WHERE user=? AND course=?').bind(user,course).first();
  if(!row)fail(404,'Matrícula não encontrada.');
  return row;
}
// Include enrollment creation timestamp to avoid inheriting an old override
// after a student is removed and enrolled again.
function key(row){return 'training:enrollment:'+JSON.stringify([row.user,row.course,row.created]);}
export async function readEnrollmentDeadline(db,actor,user,course){
  if(actor?.role==='student'&&actor.active===1&&actor.id===user){}else authorize(actor);
  const row=await enrollment(db,user,course);
  const stored=await db.prepare('SELECT value FROM settings WHERE key=?').bind(key(row)).first();
  const enrollmentDueDate=stored?validateDate(JSON.parse(stored.value)):null;
  const courseDueDate=await readStoredCourseDeadline(db,course);
  return {user,course,enrollmentDueDate,courseDueDate,effectiveDueDate:enrollmentDueDate??courseDueDate};
}
export async function saveEnrollmentDeadline(db,actor,user,course,dueDate){
  authorize(actor);
  const value=validateDate(dueDate),row=await enrollment(db,user,course);
  // Conditional writes prevent storing or auditing a change to a removed enrollment.
  const params=[user,course,row.created],created=new Date().toISOString();
  const results=await db.batch([
    db.prepare('INSERT INTO settings(key,value) SELECT ?,? WHERE EXISTS(SELECT 1 FROM enrollments WHERE user=? AND course=? AND created=?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key(row),JSON.stringify(value),...params),
    db.prepare('INSERT INTO audit SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM enrollments WHERE user=? AND course=? AND created=?)').bind(globalThis.crypto.randomUUID(),actor.id,value===null?'enrollment-deadline-clear':'enrollment-deadline-save',JSON.stringify([user,course]),created,...params)
  ]);
  if(results.some(r=>Number(r.meta?.changes??r.changes)!==1))fail(409,'Matrícula alterada. Atualize e tente novamente.');
  return {user,course,enrollmentDueDate:value};
}
