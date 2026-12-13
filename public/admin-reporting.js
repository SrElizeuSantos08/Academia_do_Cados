/* Enhances only the existing staff report screen, using its authenticated read-only API. */
(function(){
 'use strict';
 const R=window.BBSReporting,view=document.querySelector('#view');if(!R||!view)return;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const format=n=>n==null?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
 const percent=n=>n==null?'—':format(n)+'%';
 const request=async path=>{const res=await fetch('/api/lms/'+path,{credentials:'same-origin',cache:'no-store'});if(!res.ok)throw Error('Não foi possível consultar os relatórios.');return res.json()};
 let attached=null;
 function download(rows,excel=false){const url=URL.createObjectURL(new Blob([excel?R.xlsx(rows):R.csv(rows)],{type:excel?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv;charset=utf-8'}));const a=el('a');a.href=url;a.download='bbs-academy-relatorio.'+(excel?'xlsx':'csv');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function mount(anchor){
  const panel=el('section',null,'bbs-reporting');panel.setAttribute('aria-label','Indicadores gerenciais');anchor.before(panel);panel.append(el('p','Carregando indicadores...'));
  try{
   const [rows,boot]=await Promise.all([request('reports'),request('bootstrap')]);
   if(!panel.isConnected)return;if(!['admin','teacher'].includes(boot.me?.role)){panel.remove();return}
   const certs=boot.me.role==='admin'?boot.certificates:null;
   panel.replaceChildren(el('h2','Indicadores gerenciais'));
   const controls=el('div',null,'toolbar');panel.append(controls);
   const fields={};
   const select=(key,label,options)=>{const l=el('label',label),s=el('select');s.append(new Option('Todos',''));for(const [value,name] of options)s.append(new Option(name,value));l.append(s);controls.append(l);fields[key]=s;return s};
   const values=k=>[...new Set(rows.map(r=>r[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(v=>[v,v]);
   select('level','Nível',values('level'));select('folder','Pasta',values('folder'));select('grade','Nota média',[['above','75% ou mais'],['below','Abaixo de 75%'],['none','Sem avaliação']]);select('active','Cadastro',[['1','Ativo'],['0','Inativo']]);
   for(const [key,label] of [['from','Última atividade desde'],['to','Última atividade até']]){const l=el('label',label),input=el('input');input.type='date';l.append(input);controls.append(l);fields[key]=input}
   const note=el('p','As faixas de nota média não representam aprovação ou reprovação final. Horas são curriculares, não tempo de presença. Datas filtram a última atividade, não a data de matrícula ou emissão.','small muted');panel.append(note);
   const actions=el('div',null,'actions');panel.append(actions);
   const button=(label,fn)=>{const b=el('button',label,'btn secondary');b.type='button';b.addEventListener('click',fn);actions.append(b);return b};
   let filtered=[];
   button('Exportar CSV filtrado',()=>download(filtered));
   button('Exportar Excel (.xlsx)',()=>download(filtered,true));
   button('Imprimir / salvar PDF',()=>window.print());
   button('Limpar filtros avançados',()=>{Object.values(fields).forEach(f=>f.value='');render()});
   const cards=el('div',null,'stat-grid'),charts=el('div',null,'bbs-report-charts'),tableWrap=el('div',null,'table-wrap');panel.append(cards,charts,tableWrap);
   const studentWrap=el('div',null,'table-wrap');panel.append(el('h3','Detalhamento por aluno e curso'),studentWrap);
   const summary=anchor,legacyTable=document.querySelector('#reportBody')?.closest('.table-wrap'),legacyExport=document.querySelector('#exportReport');
   function render(){
    if(!panel.isConnected)return;
    const f=Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,n.value]));for(const [k,id] of [['q','reportSearch'],['course','reportCourse'],['status','reportStatus']])f[k]=document.getElementById(id)?.value||'';
    filtered=R.filter(rows,f);const s=R.summarize(filtered,certs);cards.replaceChildren();charts.replaceChildren();tableWrap.replaceChildren();studentWrap.replaceChildren();
    for(const [name,value,detail] of [['Alunos únicos',format(s.students),'Com matrícula no recorte'],['Matrículas',format(s.enrollments),'Aluno × curso'],['Conclusão',percent(s.completionRate),format(s.complete)+' matrículas concluídas'],['Progresso médio',percent(s.averageProgress),'Por matrícula'],['Horas curriculares',format(s.hours)+' h','De '+format(s.plannedHours)+' h previstas'],['Nota média',percent(s.averageGrade),format(s.graded)+' matrículas avaliadas'],['Média ≥ 75%',percent(s.aboveRate),'Entre matrículas com nota'],['Certificados',s.certificates==null?'Restrito':format(s.certificates),'Registros vinculados às matrículas']]){const c=el('div',null,'stat');c.append(el('small',name),el('b',value),el('span',detail));cards.append(c)}
    function bars(title,items,total){const c=el('article',null,'card');c.append(el('h3',title));for(const [label,n] of items){const p=el('p',label+' · '+n),meter=el('progress');meter.max=Math.max(1,total);meter.value=n;meter.setAttribute('aria-label',label);c.append(p,meter)}charts.append(c)}
    bars('Situação das matrículas',[['Concluídas',s.complete],['Em andamento',s.started],['Não iniciadas',s.notStarted]],s.enrollments);bars('Faixas de nota média',[['75% ou mais',s.above],['Abaixo de 75%',s.below],['Sem avaliação',s.ungraded]],s.enrollments);
    function table(target,headers,data){const t=el('table'),head=el('thead'),tr=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';tr.append(th)}head.append(tr);t.append(head);const body=el('tbody');for(const row of data){const line=el('tr');for(const cell of row)line.append(el('td',cell));body.append(line)}if(!data.length){const line=el('tr'),cell=el('td','Nenhum registro encontrado.');cell.colSpan=headers.length;line.append(cell);body.append(line)}t.append(body);target.append(t)}
    tableWrap.append(el('h3','Desempenho por curso'));table(tableWrap,['Curso','Alunos','Matrículas','Conclusão','Nota média','Horas','Certificados'],R.group(filtered,certs).map(g=>[g.title,format(g.students),format(g.enrollments),percent(g.completionRate),percent(g.averageGrade),format(g.hours),format(g.certificates)]));
    table(studentWrap,['Aluno / RA','Curso','Situação','Progresso','Nota média','Horas','Última atividade'],filtered.map(r=>[r.name+' / '+r.ra,r.title,r.status,percent(r.percent),percent(r.grade),format(r.hours)+' / '+format(r.plannedHours),r.last||'Sem atividade']));
   }
   for(const f of [...Object.values(fields),...['reportSearch','reportCourse','reportStatus'].map(id=>document.getElementById(id)).filter(Boolean)]){f.addEventListener('input',render);f.addEventListener('change',render)}
   summary.hidden=true;if(legacyTable)legacyTable.hidden=true;if(legacyExport)legacyExport.hidden=true;render();
  }catch(e){if(panel.isConnected)panel.replaceChildren(el('p','Indicadores indisponíveis. O relatório original continua acessível.','notice'))}
 }
 function inspect(){const anchor=view.querySelector('#reportSummary');if(!anchor||anchor===attached)return;attached=anchor;void mount(anchor)}
 new MutationObserver(inspect).observe(view,{childList:true,subtree:true});inspect();
})();
