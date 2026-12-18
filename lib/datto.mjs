import content from '../content/datto-course.json' with {type:'json'};

export function dattoLessonText(lesson){
 return ['Público: '+lesson.audience,'Objetivo: '+lesson.objective,content.versionNote,content.videoNote,
  ...lesson.concepts.map(([title,text])=>title+'\n'+text),
  'Passo a passo no laboratório\n'+lesson.steps.map((text,index)=>(index+1)+'. '+text).join('\n'),
  'Prática orientada\n'+lesson.lab,'Checklist\n'+lesson.checks.map(text=>'• '+text).join('\n'),
  'Referências oficiais\n'+lesson.references.join('\n')].join('\n\n');
}
export const dattoCourse={
 id:content.id,title:content.title,
 description:'Formação para novos funcionários e clientes: acesso remoto autorizado, agentes, inventário, alertas, políticas, patches, automação e relatórios. 16 aulas com prática, portfólios e avaliação. Vídeos em pausa.',
 level:'Intermediário',folder:'Monitoramento e Gestão Remota',sort:0,
 modules:content.modules.map(module=>({id:'datto-m'+module.number,title:module.title,hours:1,
  lessons:module.lessons.map(lesson=>({id:'datto-l'+lesson.number,title:lesson.title,
   description:dattoLessonText(lesson),scenario:lesson.scenario,decision:lesson.decision,
   minutes:30,video:'',materials:[{title:'Portfólio Datto RMM · Módulo '+String(module.number).padStart(2,'0')+' (PDF)',url:'/materials/portfolio-datto-'+String(module.number).padStart(2,'0')+'-2026.pdf'}],
   quiz:lesson.questions}))})),
};
export const dattoMaterialText=Object.fromEntries(content.modules.map(module=>[
 '/materials/portfolio-datto-'+String(module.number).padStart(2,'0')+'-2026.pdf',
 module.title+'\n\n'+module.lessons.map(lesson=>lesson.title+'\n'+dattoLessonText(lesson)+'\n\nCenário: '+lesson.scenario+'\nDecisão: '+lesson.decision.prompt+'\nOrientação: '+lesson.decision.orientation).join('\n\n')
]));
