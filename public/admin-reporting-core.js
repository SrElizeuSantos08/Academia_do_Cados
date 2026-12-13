/* Administrative report calculations; no student or database mutations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BBSReporting=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const num=v=>Number.isFinite(Number(v))?Number(v):0;
 const round=v=>Math.round(v*100)/100;
 const ratio=(a,b)=>b?Math.round(a/b*100):null;
 function gradeBand(r){if(r.grade==null||r.grade===''||!Number.isFinite(Number(r.grade)))return 'none';return Number(r.grade)>=75?'above':'below'}
 function filter(rows,f={}){
  const q=normalize(f.q);
  return rows.filter(r=>(!q||normalize([r.name,r.ra,r.email].join(' ')).includes(q))&&(!f.course||r.course===f.course)&&(!f.status||r.status===f.status)&&(!f.level||r.level===f.level)&&(!f.folder||r.folder===f.folder)&&(!f.grade||gradeBand(r)===f.grade)&&(!f.active||String(Number(!!Number(r.active)))===f.active)&&(!f.from||(r.last&&String(r.last).slice(0,10)>=f.from))&&(!f.to||(r.last&&String(r.last).slice(0,10)<=f.to)));
 }
 function summarize(rows,certificates=null){
  const total=rows.length,complete=rows.filter(r=>r.status==='Concluído').length,started=rows.filter(r=>r.status==='Em andamento').length,graded=rows.filter(r=>gradeBand(r)!=='none'),above=graded.filter(r=>gradeBand(r)==='above').length;
  const pairs=new Map();for(const r of rows){if(!pairs.has(r.user))pairs.set(r.user,new Set());pairs.get(r.user).add(r.course)}
  const certCount=Array.isArray(certificates)?new Set(certificates.filter(c=>pairs.get(c.user)?.has(c.course)).map(c=>c.id)).size:null;
  return {enrollments:total,students:pairs.size,courses:new Set(rows.map(r=>r.course)).size,complete,started,notStarted:total-complete-started,completionRate:ratio(complete,total),averageProgress:total?round(rows.reduce((s,r)=>s+num(r.percent),0)/total):null,hours:round(rows.reduce((s,r)=>s+num(r.hours),0)),plannedHours:round(rows.reduce((s,r)=>s+num(r.plannedHours),0)),graded:graded.length,above,below:graded.length-above,ungraded:total-graded.length,aboveRate:ratio(above,graded.length),averageGrade:graded.length?round(graded.reduce((s,r)=>s+num(r.grade),0)/graded.length):null,certificates:certCount};
 }
 function group(rows,certificates=null){
  const groups=new Map();for(const r of rows){if(!groups.has(r.course))groups.set(r.course,[]);groups.get(r.course).push(r)}
  return [...groups].map(([id,items])=>({id,title:items[0].title,...summarize(items,certificates)})).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
 }
 const columns=[['name','Aluno'],['ra','RA'],['email','E-mail'],['title','Curso'],['folder','Pasta'],['level','Nível'],['status','Situação'],['percent','Progresso (%)'],['completed','Aulas concluídas'],['total','Total de aulas'],['hours','Horas curriculares concluídas'],['plannedHours','Carga horária'],['grade','Nota média (%)'],['last','Última atividade']];
 const csvCell=v=>{let s=String(v??'');if(/^[\s]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 function csv(rows){return '\ufeff'+[columns.map(c=>csvCell(c[1])).join(';'),...rows.map(r=>columns.map(c=>csvCell(r[c[0]])).join(';'))].join('\r\n')}
 return {filter,summarize,group,csv,columns,gradeBand};
});
