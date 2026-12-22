/* Administrative report calculations; no student or database mutations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BBSReporting=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const num=v=>Number.isFinite(Number(v))?Number(v):0;
 const round=v=>Math.round(v*100)/100;
 const ratio=(a,b)=>b?Math.round(a/b*100):null;
 function gradeBand(r){if(r.grade==null||r.grade===''||!Number.isFinite(Number(r.grade)))return 'none';return Number(r.grade)>=75?'above':'below'}
 // Operational follow-up categories are not deadlines or certification rules.
 function attention(r){
  if(Number(r.active)!==1||r.status==='Concluído'||r.approval==='approved')return '';
  if(r.approval==='failed')return 'failed';
  if(r.approval==='pending')return 'pending';
  if(r.status==='Não iniciado')return 'not_started';
  return '';
 }
 function filter(rows,f={}){
  const q=normalize(f.q);
  return rows.filter(r=>(!f.attention||attention(r)===f.attention)&&(!q||normalize([r.name,r.ra,r.email].join(' ')).includes(q))&&(!f.course||r.course===f.course)&&(!f.status||r.status===f.status)&&(!f.level||r.level===f.level)&&(!f.folder||r.folder===f.folder)&&(!f.grade||gradeBand(r)===f.grade)&&(!f.approval||r.approval===f.approval)&&(!f.module||r.modules?.some(m=>m.id===f.module))&&(!f.assessment||r.assessments?.some(a=>a.id===f.assessment))&&(!f.cohort||r.cohort===f.cohort)&&(!f.teacher||r.teacher===f.teacher)&&(!f.certificate||!!r.hasCertificate===(f.certificate==='yes'))&&(!f.active||String(Number(!!Number(r.active)))===f.active)&&((f.progressMin===''||f.progressMin==null)||Number(r.percent)>=Number(f.progressMin))&&((f.progressMax===''||f.progressMax==null)||Number(r.percent)<=Number(f.progressMax))&&(!f.from||(r.last&&String(r.last).slice(0,10)>=f.from))&&(!f.to||(r.last&&String(r.last).slice(0,10)<=f.to)));
 }
 function summarize(rows,certificates=null){
  const total=rows.length,complete=rows.filter(r=>r.status==='Concluído').length,started=rows.filter(r=>r.status==='Em andamento').length,graded=rows.filter(r=>gradeBand(r)!=='none'),above=graded.filter(r=>gradeBand(r)==='above').length;
  const approved=rows.filter(r=>r.approval==='approved').length,failed=rows.filter(r=>r.approval==='failed').length,decided=approved+failed;
  const pairs=new Map();for(const r of rows){if(!pairs.has(r.user))pairs.set(r.user,new Set());pairs.get(r.user).add(r.course)}
  const certCount=Array.isArray(certificates)?new Set(certificates.filter(c=>pairs.get(c.user)?.has(c.course)).map(c=>c.id)).size:null;
  return {enrollments:total,students:pairs.size,courses:new Set(rows.map(r=>r.course)).size,complete,started,notStarted:total-complete-started,completionRate:ratio(complete,total),averageProgress:total?round(rows.reduce((s,r)=>s+num(r.percent),0)/total):null,hours:round(rows.reduce((s,r)=>s+num(r.hours),0)),plannedHours:round(rows.reduce((s,r)=>s+num(r.plannedHours),0)),graded:graded.length,above,below:graded.length-above,ungraded:total-graded.length,aboveRate:ratio(above,graded.length),averageGrade:graded.length?round(graded.reduce((s,r)=>s+num(r.grade),0)/graded.length):null,approved,failed,pending:rows.filter(r=>r.approval==='pending').length,notEvaluated:rows.filter(r=>r.approval==='in_progress').length,approvalRate:ratio(approved,decided),attempts:rows.reduce((s,r)=>s+num(r.attemptCount),0),certificates:certCount};
 }
 function group(rows,certificates=null){
  const groups=new Map();for(const r of rows){if(!groups.has(r.course))groups.set(r.course,[]);groups.get(r.course).push(r)}
  return [...groups].map(([id,items])=>({id,title:items[0].title,...summarize(items,certificates)})).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
 }
 const columns=[['name','Aluno'],['ra','RA'],['email','E-mail'],['title','Curso'],['cohortName','Turma'],['teacherName','Professor'],['folder','Trilha'],['level','Nível'],['status','Situação da matrícula'],['approvalLabel','Resultado final'],['moduleLabel','Módulo'],['assessmentLabel','Avaliação selecionada'],['assessmentScore','Nota da avaliação (%)'],['assessmentAttempts','Tentativas da avaliação'],['percent','Progresso (%)'],['completed','Aulas concluídas'],['total','Total de aulas'],['grade','Nota média (%)'],['attemptCount','Tentativas registradas'],['certificateCount','Certificados emitidos'],['hours','Horas curriculares concluídas'],['plannedHours','Carga horária'],['last','Última atividade']];
 const csvCell=v=>{let s=String(v??'');if(/^[\s]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 function csv(rows){return '\ufeff'+[columns.map(c=>csvCell(c[1])).join(';'),...rows.map(r=>columns.map(c=>csvCell(r[c[0]])).join(';'))].join('\r\n')}

 // Minimal standards-compliant XLSX (uncompressed ZIP). Text is always inlineString,
 // so spreadsheet formula injection cannot occur.
 function xlsx(rows){
  const enc=new TextEncoder(),xml=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const relpkg='http://schemas.openxmlformats.org/package/2006/relationships';
  const data=[columns.map(c=>c[1]),...rows.map(r=>columns.map(c=>r[c[0]]))];
  const columnName=index=>{let out='';for(let n=index+1;n;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out};
  const sheet=header+'<worksheet xmlns="'+ns+'"><sheetData>'+data.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{const ref=columnName(j)+(i+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'}).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+columnName(columns.length-1)+data.length+'"/></worksheet>';
  const files={
   '[Content_Types].xml':header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
   '_rels/.rels':header+'<Relationships xmlns="'+relpkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
   'xl/workbook.xml':header+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Relatório" sheetId="1" r:id="rId1"/></sheets></workbook>',
   'xl/_rels/workbook.xml.rels':header+'<Relationships xmlns="'+relpkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
   'xl/worksheets/sheet1.xml':sheet
  };
  const crcTable=Array.from({length:256},(_,i)=>{let n=i;for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0});
  const crc=b=>{let n=0xffffffff;for(const v of b)n=(n>>>8)^crcTable[(n^v)&255];return (n^0xffffffff)>>>0};
  const block=(size,fields)=>{const a=new Uint8Array(size),d=new DataView(a.buffer);for(const [offset,value,width] of fields)d[width===2?'setUint16':'setUint32'](offset,value,true);return a};
  const parts=[],central=[];let offset=0,centralSize=0;
  for(const [name,value] of Object.entries(files)){const n=enc.encode(name),v=enc.encode(value),sum=crc(v);
   const local=block(30,[[0,0x04034b50,4],[4,20,2],[14,sum,4],[18,v.length,4],[22,v.length,4],[26,n.length,2]]);
   const entry=block(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[16,sum,4],[20,v.length,4],[24,v.length,4],[28,n.length,2],[42,offset,4]]);
   parts.push(local,n,v);central.push(entry,n);offset+=local.length+n.length+v.length;centralSize+=entry.length+n.length;
  }
  const end=block(22,[[0,0x06054b50,4],[8,central.length/2,2],[10,central.length/2,2],[12,centralSize,4],[16,offset,4]]);
  const result=new Uint8Array(offset+centralSize+22);let pos=0;for(const p of [...parts,...central,end]){result.set(p,pos);pos+=p.length}return result;
 }
 return {filter,summarize,group,csv,xlsx,columns,gradeBand,attention};
});
