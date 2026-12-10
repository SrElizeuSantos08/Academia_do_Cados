(()=>{'use strict';
let assessmentAdvance=null;
function assessmentFeedback(items){return (items||[]).map((q,i)=>`<section class="notice"><strong>${i+1}. ${esc(q.question)} · ${q.correct?'Correta':'Reveja'}</strong><p>${esc(q.explanation)}</p></section>`).join('')}
function catalogImports(){return isAdmin()?(S.catalog||[]).filter(c=>!S.courses.some(x=>x.id===c.id)).map(c=>btn('Importar '+c.title,'seed',c.id,'secondary')).join(''):''}

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const requestedAdmin=/\/admin(?:\.html)?\/?$/.test(location.pathname);
let S=null,mode=requestedAdmin?'admin':'student',page='dashboard',courseId='',lessonId='',forumParent='',recording=null,recordStream=null,recordTimer=null,pendingAudio=null,videoEnded=false,videoSave=0,editor=null,editorBaseUpdated='',editorialEditing=null,editorialPresenceTimer=0,editorModuleIndex=0,documentUrls=[],recordBusy=false,audioPreviewUrl='',soundContext=null,soundEnabled=localStorage.getItem('academy-notification-sound')!=='off',seenNotices=new Set(),pollBusy=false,forumTopic='',forumTopics=[],reportRows=[],lastTutor=null;
const moduleBadges=window.AcademyBadges;
let completingLesson=false;
let vimeoController=null;
const roles={student:'Aluno',teacher:'Professor',admin:'Administrador',assistant:'Assistente IA'},date=s=>new Date(s).toLocaleDateString('pt-BR'),dateTime=s=>new Date(s).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}),uid=()=>crypto.randomUUID();
const isStaff=()=>S&&['admin','teacher'].includes(S.me.role),isAdmin=()=>S?.me.role==='admin',adminView=()=>mode==='admin'&&isStaff();
const asset=id=>({'static:aula-01-calma-dedo-nervoso.mp4':'/assets/videos/modulo-01-aula-01.mp4','static:aula-01-calma-dedo-nervoso-v2.mp4':'/assets/videos/modulo-01-aula-01.mp4','static:modulo-03-aula-01.mp4':'/assets/videos/modulo-03-aula-01.mp4'}[id]||'/api/lms/assets/'+encodeURIComponent(id)),avatar=(u,big=false)=>u.photo?`<img class="avatar ${big?'big':''}" src="${asset(u.photo)}" alt="Foto de ${esc(u.name)}">`:`<span class="avatar ${big?'big':''}">${esc(u.name?.split(' ').filter(Boolean).slice(0,2).map(x=>x[0]).join('')||'AC')}</span>`;
function toast(message,error=false){const el=$('#toast');el.textContent=message;el.className='show'+(error?' error':'');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className='',5000)}
async function api(path,method='GET',body){const r=await fetch('/api/lms/'+path,{method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok){if(r.status===401||r.status===428){location.assign('/login.html?space='+(mode==='admin'?'company':'student')+(r.status===428?'&mode=password':''));}const e=new Error(data.error||'Falha na operação.');e.status=r.status;throw e}return data}
function btn(text,action,id='',cls=''){return `<button type="button" class="btn ${cls}" data-action="${action}" data-id="${esc(id)}">${text}</button>`}
const empty=(title,text,extra='')=>`<div class="empty"><strong>${title}</strong><p>${text}</p>${extra}</div>`;
const title=(eye,h,p='',actions='')=>`<div class="page-title"><div><div class="eyebrow">${eye}</div><h1>${h}</h1><p class="sub">${p}</p></div><div class="actions">${actions}</div></div>`;
const hours=c=>c.modules.reduce((n,m)=>n+Number(m.hours),0),lessons=c=>c.modules.flatMap(m=>m.lessons.map(l=>({...l,module:m.id}))),progress=(c,l)=>S.progress.find(p=>p.course===c&&p.lesson===l),completed=c=>lessons(c).filter(l=>progress(c.id,l.id)?.done).length,pct=c=>lessons(c).length?Math.round(completed(c)/lessons(c).length*100):0;
function moduleComplete(c,m){return moduleBadges.isComplete(m,id=>progress(c.id,id))}
function moduleAchievement(c,m){return moduleComplete(c,m)?moduleBadges.forModule(c.id,m.id):undefined}
function lessonRecognition(c,l){
 const p=progress(c.id,l.id);if(!p?.done)return '';
 const badge=moduleBadges.forModule(c.id,l.module);
 return `<article class="lesson-award"><img src="${esc(badge?.image||'/assets/favicon.svg?v=20261210-bbs-one')}" alt="Selo digital da aula"><div><div class="eyebrow">✓ AULA CONCLUÍDA · SELO DIGITAL</div><h3>${esc(l.title)}</h3><p>${esc(S.me.name)} · progresso registrado${p.score==null?'':' · aproveitamento '+p.score+'%'}</p></div></article>`;
}
function courseRecognition(c){
 const state=c.certification;if(c.development&&!isStaff()||!state?.ready)return '';
 if(!state.passed)return `<section class="card"><div class="eyebrow">ÚLTIMA ETAPA</div><h3>Todos os módulos concluídos</h3><p>Faça a avaliação de fechamento de ${esc(c.title)} para conquistar o certificado final. Mínimo de ${state.minimumScore}%.</p>${state.available?btn('Realizar avaliação final →','course-assessment',c.id):'<p>Avaliação de fechamento em preparação.</p>'}</section>`;
 return `<article class="course-finish"><div class="finish-plaque"><img class="finish-mark" src="/assets/favicon.svg?v=20261210-bbs-one" alt=""><div class="eyebrow">FORMAÇÃO CONCLUÍDA · ${esc(c.level)}</div><h2>Conhecimento para agir.</h2><div class="finish-name">${esc(S.me.name)}</div><p>${esc(c.title)}</p><p>${Number(hours(c)).toLocaleString('pt-BR')} horas · avaliação final: ${state.score}%<br>Todos os módulos e avaliações concluídos.</p><div class="actions">${btn('Emitir certificado do curso →','issue-cert',c.id+'|course')}</div></div></article>`;
}
async function openClosingAssessment(cid){
 const data=await api('course-assessment?course='+encodeURIComponent(cid));
 openDialog(`<h2>Avaliação de fechamento</h2><p>${esc(data.title)} · ${data.questions.length} perguntas · mínimo de ${data.minimumScore}%.</p><form id="closingAssessment" data-course="${esc(cid)}">${data.questions.map((q,i)=>`<fieldset class="quiz-question"><legend>PERGUNTA ${i+1} · ${esc(q.topic||'Decisão prática')}</legend><strong>${esc(q.question)}</strong>${q.options.map((o,j)=>`<label class="quiz-option"><input type="radio" name="q${i}" value="${j}" required>${esc(o)}</label>`).join('')}</fieldset>`).join('')}<div id="closingResult" class="final-assessment-result" role="status"></div><button class="btn">Enviar avaliação final →</button></form>`,true);
}
async function submitClosingAssessment(form){
 const answers=[...form.querySelectorAll('fieldset')].map((_,i)=>Number(new FormData(form).get('q'+i)));
 const result=await api('course-assessment','POST',{course:form.dataset.course,answers});await refresh();
 const c=S.courses.find(c=>c.id===form.dataset.course);
 if(result.passed){openDialog('<h2>Avaliação final concluída · '+result.score+'%</h2>'+courseRecognition(c)+assessmentFeedback(result.feedback),true);if(page==='classroom')renderClassroom();else await navigate(page)}
 else{$('#closingResult').innerHTML='<h3>Resultado: '+result.score+'%. Revise e tente novamente.</h3>'+assessmentFeedback(result.feedback);$('#closingResult').scrollIntoView({behavior:'smooth',block:'start'})}
}
function renderEarnedBadges(){const earned=S.courses.flatMap(c=>c.modules.map(m=>moduleAchievement(c,m)).filter(Boolean));return earned.length?'<section class="ac-badge-gallery" aria-labelledby="ac-earned-title"><h2 id="ac-earned-title">Minhas conquistas</h2><p class="small">Seus selos por módulos concluídos.</p><div class="ac-badge-grid">'+earned.map(badge=>moduleBadges.card(badge)).join('')+'</div></section>':''}
function allowed(c,l){if(progress(c.id,l.id)?.done)return true;const ls=lessons(c),i=ls.findIndex(x=>x.id===l.id);return isStaff()||ls.slice(0,i).every(x=>progress(c.id,x.id)?.done)}
function courseLocked(c){return !isStaff()&&(c.development||c.locked)}
function courseCard(c){const pc=pct(c),locked=courseLocked(c);return `<article class="course-card"><div class="course-cover"><span>${icon("shield")}</span><div class="pill dark">${esc(c.level)}</div></div><div class="course-content"><div class="eyebrow">${esc(c.folder)} ${c.development?'· EM DESENVOLVIMENTO':!c.published?'· RASCUNHO':''}</div><h3>${esc(c.title)}</h3><p>${esc(c.description.slice(0,115))}</p><div cl