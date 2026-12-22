import {readCourseDeadline,saveCourseDeadline} from './course-deadline-store.mjs';
import {readEnrollmentDeadline,saveEnrollmentDeadline} from './enrollment-deadline-store.mjs';
import {trainingDeadline} from './training-deadlines.mjs';
import {certificationState} from './certification.mjs';
import {inDevelopment} from './course-availability.mjs';
function calendarDate(date){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const get=type=>parts.find(p=>p.type===type).value;
  return get('year')+'-'+get('month')+'-'+get('day');
}
async function classified(db,actor,user,course,clock){
  const deadlines=await readEnrollmentDeadline(db,actor,user,course);
  const c=await db.prepare('SELECT * FROM courses WHERE id=?').bind(course).first();
  if(!c)fail(404,'Curso não encontrado.');
  if(actor.role==='student'&&(!c.published||await inDevelopment(db,course)))fail(403,'Curso não liberado.');
  const {results}=await db.prepare('SELECT * FROM progress WHERE user=? AND course=?').bind(user,course).all();
  const state=await certificationState(c,results);
  const completedDate=state.ready&&state.passed&&state.completedAt?calendarDate(new Date(state.completedAt)):null;
  const today=calendarDate(clock);
  return {...deadlines,completedDate,today,...trainingDeadline({...deadlines,completedDate},today)};
}
function fail(status,message){throw Object.assign(new Error(message),{status});}
export async function trainingDeadlineRoute({db,actor,path,verb,json,clock=new Date()}){
  if(actor?.active!==1||!actor.id)fail(403,'Acesso restrito.');
  const own=path[0]==='me'&&path.length===2;
  if(!own&&actor.role!=='admin')fail(403,'Acesso restrito à administração.');
  if(own&&actor.role!=='student')fail(403,'Acesso restrito ao aluno.');
  // The Supabase fixed-query gateway requires separate validation before enabling writes.
  if(db.provider==='supabase')fail(503,'Gestão de prazos indisponível neste provedor de banco.');
  if(own){
    if(verb!=='GET')fail(405,'Método não permitido.');
    return classified(db,actor,actor.id,path[1],clock);
  }
  if(path[0]==='summary'&&path.length===2){
    if(verb!=='GET')fail(405,'Método não permitido.');
    const course=path[1];
    if(!await db.prepare('SELECT * FROM courses WHERE id=?').bind(course).first())fail(404,'Curso não encontrado.');
    const {results}=await db.prepare('SELECT * FROM enrollments WHERE course=?').bind(course).all();
    const counts={inactive:0,no_deadline:0,completed_on_time:0,completed_late:0,overdue:0,due_soon:0,on_track:0};
    for(const row of results){
      const person=await db.prepare('SELECT * FROM people WHERE id=?').bind(row.user).first();
      if(!person||person.active!==1){counts.inactive++;continue;}
      const status=await classified(db,actor,row.user,course,clock);
      counts[status.status]++;
    }
    const completed=counts.completed_on_time+counts.completed_late;
    return {courseId:course,today:calendarDate(clock),total:results.length,...counts,completionOnTimeRate:completed?Math.round(100*counts.completed_on_time/completed):null};
  }
  const course=path[1],user=path[2];
  if(path[0]==='status'&&path.length===3&&verb==='GET')return classified(db,actor,user,course,clock);
  const isCourse=path[0]==='course'&&path.length===2;
  const isEnrollment=path[0]==='enrollment'&&path.length===3;
  if(!isCourse&&!isEnrollment)fail(404,'Rota de prazo não encontrada.');
  if(verb==='GET')return isCourse?{courseId:course,mandatory_due_date:await readCourseDeadline(db,actor,course)}:readEnrollmentDeadline(db,actor,user,course);
  if(verb!=='PATCH')fail(405,'Método não permitido.');
  const body=await json();
  if(!body||typeof body!=='object'||Array.isArray(body)||!Object.hasOwn(body,'dueDate'))fail(400,'Informe dueDate.');
  return isCourse?saveCourseDeadline(db,actor,course,body.dueDate):saveEnrollmentDeadline(db,actor,user,course,body.dueDate);
}
