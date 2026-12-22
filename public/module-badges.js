(() => {
  'use strict';

  const names = [
    ['Mente Fria', 'mente-fria'],
    ['Guardião dos Anexos', 'guardiao-dos-anexos'],
    ['Identidade Confirmada', 'identidade-confirmada'],
    ['Dupla Proteção', 'dupla-protecao'],
    ['Caçador de Ciladas', 'cacador-de-ciladas'],
    ['Fonte Confiável', 'fonte-confiavel'],
    ['Acesso sob Controle', 'acesso-sob-controle'],
    ['Resposta Rápida', 'resposta-rapida'],
  ];
  const badges = Object.freeze(names.map(([name, slug], index) => Object.freeze({
    name,
    number: String(index + 1).padStart(2, '0'),
    module: 'pilot-m' + (index + 1),
    image: '/assets/badges/modulo-' + String(index + 1).padStart(2, '0') + '-' + slug + '.webp',
  })));
  const intermediateNames = [
    ['Negociação Verificada', 'negociacao-verificada'],
    ['Compartilhamento Consciente', 'compartilhamento-consciente'],
    ['Identidade Protegida', 'identidade-protegida'],
    ['Suporte Validado', 'suporte-validado'],
    ['IA com Critério', 'ia-com-criterio'],
    ['Incidente Comunicado', 'incidente-comunicado'],
  ];
  const intermediateBadges = Object.freeze(intermediateNames.map(([name, slug], index) => Object.freeze({
    name,
    number: String(index + 1).padStart(2, '0'),
    module: 'intermediate-m' + (index + 1),
    courseTitle: 'Segurança Digital no Trabalho',
    image: '/assets/badges/intermediario-' + String(index + 1).padStart(2, '0') + '-' + slug + '.webp',
  })));
  const glpiBadges = Object.freeze(["Navegação consciente", "Atendimento organizado", "Serviço acompanhado", "Contexto rastreável", "Gestão com evidências", "Conhecimento útil", "Configuração responsável", "Operação preparada"].map((name,index)=>Object.freeze({name,number:String(index+1).padStart(2,'0'),module:'glpi-m'+(index+1),courseTitle:'GLPI na Prática: do Atendimento à Configuração',image:'/assets/badges/glpi-modulo-'+String(index+1).padStart(2,'0')+'-ilustrado.webp'})));
  const dattoBadges = Object.freeze(["Acesso responsável", "Inventário confiável", "Sessão validada", "Alerta compreendido", "Escopo controlado", "Atualização planejada", "Automação revisada", "Operação acompanhada"].map((name,index)=>Object.freeze({name,number:String(index+1).padStart(2,'0'),module:'datto-m'+(index+1),courseTitle:'Datto RMM na Prática: Monitoramento e Gestão Remota',image:'/assets/badges/datto-modulo-'+String(index+1).padStart(2,'0')+'-ilustrado.webp'})));
  const catalog = Object.freeze({'cyber-pilot': badges, 'cyber-intermediate': intermediateBadges, 'glpi-practice':glpiBadges, 'datto-rmm-practice':dattoBadges});
  const verification = '<span class="ac-badge-verified"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6z"/><path d="m8 12 3 3 5-6"/></svg>Selo conquistado</span>';

  function forModule(courseId, moduleId) {
    return catalog[courseId]?.find(badge => badge.module === moduleId);
  }

  function isComplete(module, getProgress) {
    return Boolean(module?.lessons?.length && module.lessons.every(lesson => getProgress(lesson.id)?.done));
  }

  const pendingVerification = '<span class="ac-badge-pending"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>Selo bloqueado</span>';

  function card(badge, {earned = true} = {}) {
    if (!badge) return '';
    return `<article class="ac-badge-card ${earned ? 'is-earned' : 'is-locked'}"><div class="ac-badge-art"><img src="${badge.image}" width="128" height="128" loading="lazy" decoding="async" alt="Selo ${badge.name}"></div><div class="ac-badge-details">${earned ? verification : pendingVerification}<small>${badge.courseTitle ? badge.courseTitle + ' · ' : ''}Módulo ${badge.number}${earned ? ' concluído' : ' · em andamento'}</small><h3>${badge.name}</h3>${earned ? '' : '<p class="ac-badge-unlock-hint">Conclua todas as aulas e avaliações deste módulo para conquistar este selo.</p>'}</div></article>`;
  }

  function preview(badge, {earned = false} = {}) {
    if (!badge) return '';
    return `<span class="ac-module-badge-preview ${earned ? 'is-earned' : 'is-locked'}"><img src="${badge.image}" width="72" height="72" loading="lazy" decoding="async" alt=""><span class="ac-module-badge-details"><strong>${badge.name}</strong>${earned ? verification : pendingVerification}</span></span>`;
  }

  function celebrate(badge, {onContinue, onDismiss, continueLabel = 'Continuar aprendizado', description = 'Você concluiu todas as aulas deste módulo. Esta conquista faz parte do seu progresso.'} = {}) {
    if (!badge) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'ac-achievement-dialog';
    dialog.setAttribute('aria-labelledby', 'ac-achievement-title');
    dialog.setAttribute('aria-describedby', 'ac-achievement-description');
    dialog.innerHTML = `<button type="button" class="ac-achievement-close" aria-label="Fechar conquista">×</button><div class="ac-achievement-kicker">UMA NOVA CONQUISTA</div><img class="ac-achievement-image" src="${badge.image}" width="280" height="280" alt="Selo ${badge.name}">${verification}<p class="ac-achievement-module">Módulo ${badge.number} concluído</p><h2 id="ac-achievement-title">${badge.name}</h2><p id="ac-achievement-description"></p><button type="button" class="ac-achievement-continue" autofocus></button>`;
    dialog.querySelector('#ac-achievement-description').textContent = description;
    dialog.querySelector('.ac-achievement-continue').textContent = continueLabel;
    dialog.querySelector('.ac-achievement-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('.ac-achievement-continue').addEventListener('click', () => dialog.close('continue'));
    dialog.addEventListener('close', () => {
      const proceed = dialog.returnValue === 'continue';
      dialog.remove();
      if (proceed) onContinue?.();
      else onDismiss?.();
    }, {once: true});
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }

  window.AcademyBadges = Object.freeze({forModule, forIndex: (index, courseId = 'cyber-pilot') => catalog[courseId]?.[index], isComplete, card, preview, celebrate});
})();
