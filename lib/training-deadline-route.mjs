import {readCourseDeadline,saveCourseDeadline} from './course-deadline-store.mjs';
import {readEnrollmentDeadline,saveEnrollmentDeadline} from './enrollment-deadline-store.mjs';
function fail(status,message){throw Object.assign(new Error(message),{status});}
export async function trainingDeadlineRoute({db,actor,path,verb,json}){
  if(actor?.role!=='admin'||actor.active!==1)fail(403,'Acesso restrito à administração.');
  // The Supabase fixed-query gateway requires separate validation before enabling writes.
  if(db.provider==='supabase')fail(503,'Gestão de prazos indisponível neste provedor de banco.');
  const course=path[1],user=path[2];
  const isCourse=path[0]==='course'&&path.length===2;
  const isEnrollment=path[0]==='enrollment'&&path.length===3;
  if(!isCourse&&!isEnrollment)fail(404,'Rota de prazo não encontrada.');
  if(verb==='GET')return isCourse?{courseId:course,mandatory_due_date:await readCourseDeadline(db,actor,course)}:readEnrollmentDeadline(db,actor,user,course);
  if(verb!=='PATCH')fail(405,'Método não permitido.');
  const body=await json();
  if(!body||typeof body!=='object'||Array.isArray(body)||!Object.hasOwn(body,'dueDate'))fail(400,'Informe dueDate.');
  return isCourse?saveCourseDeadline(db,actor,course,body.dueDate):saveEnrollmentDeadline(db,actor,user,course,body.dueDate);
}
