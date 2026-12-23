import {readCourseDeadline,saveCourseDeadline} from './course-deadline-store.mjs';
import {readEnrollmentDeadline,saveEnrollmentDeadline} from './enrollment-deadline-store.mjs';
import {trainingDeadline} from './training-deadlines.mjs';
import {certificationState,closingAssessment,moduleResult,MIN_SCORE} from './certification.mjs';
import {inDevelopment} from './course-availability.mjs';
const calendarFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
function calendarDate(date){
  const parts=calendarFormatter.formatToParts(date);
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
function authorizeDeadlineRequest(actor,path,verb){
  if(actor?.active!==1||typeof actor.id!=='string'||!actor.id.trim()||!['admin','student'].includes(actor.role))fail(403,'Acesso restrito.');
  const kind=Array.isArray(path)?path[0]:null;
  // Authorize the scope before exposing route details or consulting the database.
  if(actor.role==='student'&&kind!=='me')fail(403,'Acesso restrito à administração.');
  if(actor.role==='admin'&&kind==='me')fail(403,'Acesso restrito ao aluno.');
  const shape={me:2,summary:2,status:3,course:2,enrollment:3};
  if(!Object.hasOwn(shape,kind)||path.length!==shape[kind])fail(404,'Rota de prazo não encontrada.');
  if(path.slice(1).some(id=>typeof id!=='string'||!id.trim()||id.length>80||/[\u0000-\u001f\u007f]/u.test(id)))fail(400,'Identificador inválido.');
  const writable=kind==='course'||kind==='enrollment';
  if(verb!=='GET'&&!(writable&&verb==='PATCH'))fail(405,'Método não permitido.');
  return kind;
}
export async function trainingDeadlineRoute({db,actor,path,verb,json,clock=new Date(),supabaseEnabled=false}){
  const operation=authorizeDeadlineRequest(actor,path,verb);
  const own=operation==='me';
  // Opt-in is server-side only. Probe a newly registered read operation before
  // allowing any deadline route to reach an outdated gateway.
  if(db.provider==='supabase'){
    if(supabaseEnabled!==true)fail(503,'Gestão de prazos indisponível neste provedor de banco.');
    await db.prepare('SELECT e.user,e.course,e.created,p.active FROM enrollments e LEFT JOIN people p ON p.id=e.user WHERE e.course=? ORDER BY e.user LIMIT ?').bind(path[1]||'',0).all();
  }
  if(own){
    if(verb!=='GET')fail(405,'Método não permitido.');
    return classified(db,actor,actor.id,path[1],clock);
  }
  if(operation==='summary'){
    if(verb!=='GET')fail(405,'Método não permitido.');
    const course=path[1];
    const c=await db.prepare('SELECT * FROM courses WHERE id=?').bind(course).first();
    if(!c)fail(404,'Curso não encontrado.');
    const courseDueDate=await readCourseDeadline(db,actor,course);
    // Keyset pages bound working memory and SQL bind counts independently of enrollment volume.
    // D1 permits at most 100 bound parameters per statement.
    const pageSize=64,progressPageSize=512;
    const modules=JSON.parse(c.body),assessment=await closingAssessment(c),today=calendarDate(clock);
    const required=new Set(modules.flatMap(m=>m.lessons.map(l=>l.id)));
    required.add(assessment.key);
    const counts={inactive:0,no_deadline:0,completed_on_time:0,completed_late:0,overdue:0,due_soon:0,on_track:0};
    let cursor=null,total=0;
    for(;;){
      const page=cursor===null
        ?await db.prepare('SELECT e.user,e.course,e.created,p.active FROM enrollments e LEFT JOIN people p ON p.id=e.user WHERE e.course=? ORDER BY e.user LIMIT ?').bind(course,pageSize).all()
        :await db.prepare('SELECT e.user,e.course,e.created,p.active FROM enrollments e LEFT JOIN people p ON p.id=e.user WHERE e.course=? AND e.user>? ORDER BY e.user LIMIT ?').bind(course,cursor,pageSize).all();
      const rows=page.results;
      if(!rows.length)break;
      total+=rows.length;
      const active=rows.filter(r=>r.active===1);
      counts.inactive+=rows.length-active.length;
      if(active.length){
        const keys=active.map(r=>'training:enrollment:'+JSON.stringify([r.user,r.course,r.created]));
        // Pad with NULL, not a sentinel that could match a real identifier.
        const pad=values=>[...values,...Array(pageSize-values.length).fill(null)];
        const slots=Array(pageSize).fill('?').join(',');
        const {results:settings}=await db.prepare('SELECT key,value FROM settings WHERE key IN ('+slots+')').bind(...pad(keys)).all();
        const overrides=new Map(settings.map(r=>[r.key,r.value]));
        const byUser=new Map(active.map(r=>[r.user,[]]));
        const users=pad(active.map(r=>r.user));
        let afterUser=null,afterLesson=null;
        for(;;){
          const base='SELECT user,lesson,done,score,updated FROM progress WHERE course=? AND user IN ('+slots+')';
          const q=afterUser===null
            ?db.prepare(base+' ORDER BY user,lesson LIMIT ?').bind(course,...users,progressPageSize)
            :db.prepare(base+' AND (user>? OR (user=? AND lesson>?)) ORDER BY user,lesson LIMIT ?').bind(course,...users,afterUser,afterUser,afterLesson,progressPageSize);
          const {results:progress}=await q.all();
          for(const p of progress)if(required.has(p.lesson))byUser.get(p.user)?.push(p);
          if(progress.length<progressPageSize)break;
          const last=progress[progress.length-1];afterUser=last.user;afterLesson=last.lesson;
        }
        for(let i=0;i<active.length;i++){
          const row=active[i],raw=overrides.get(keys[i]);
          const enrollmentDueDate=raw===undefined?null:JSON.parse(raw);
          if(enrollmentDueDate!==null&&typeof enrollmentDueDate!=='string')throw new Error('Invalid stored deadline');
          const ps=byUser.get(row.user)||[],record=ps.find(p=>p.lesson===assessment.key);
          const ready=Boolean(modules.length&&modules.every(m=>moduleResult(m,ps).eligible));
          const completedDate=ready&&record?.done&&record.score>=MIN_SCORE&&record.updated?calendarDate(new Date(record.updated)):null;
          counts[trainingDeadline({courseDueDate,enrollmentDueDate,completedDate},today).status]++;
        }
      }
      cursor=rows[rows.length-1].user;
      if(rows.length<pageSize)break;
    }
    const completed=counts.completed_on_time+counts.completed_late;
    return {courseId:course,today,total,...counts,completionOnTimeRate:completed?Math.round(100*counts.completed_on_time/completed):null};
  }
  const course=path[1],user=path[2];
  if(operation==='status')return classified(db,actor,user,course,clock);
  const isCourse=operation==='course';
  const isEnrollment=operation==='enrollment';
  if(!isCourse&&!isEnrollment)fail(404,'Rota de prazo não encontrada.');
  if(verb==='GET')return isCourse?{courseId:course,mandatory_due_date:await readCourseDeadline(db,actor,course)}:readEnrollmentDeadline(db,actor,user,course);
  if(verb!=='PATCH')fail(405,'Método não permitido.');
  const body=await json();
  if(!body||typeof body!=='object'||Array.isArray(body)||!Object.hasOwn(body,'dueDate'))fail(400,'Informe dueDate.');
  return isCourse?saveCourseDeadline(db,actor,course,body.dueDate):saveEnrollmentDeadline(db,actor,user,course,body.dueDate);
}
