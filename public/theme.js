/* BBS Academy theme preference: shared across the public site and learning portals. */
(()=>{
  'use strict';
  const KEY='bbs-academy-theme-v1';
  const root=document.documentElement;
  let mode='light';
  try{const saved=localStorage.getItem(KEY);if(saved==='dark'||saved==='light')mode=saved}catch{}
  const meta=document.querySelector('meta[name="theme-color"]');
  function swapLogos(){document.querySelectorAll('.top .brand img,.hero-visual .radar img').forEach(image=>{const current=image.getAttribute('src')||'';const light='bbs-academy-logo-light.png',dark='bbs-academy-logo-dark.png';if(mode==='dark'&&current.includes(light))image.setAttribute('src',current.replace(light,dark));else if(mode==='light'&&current.includes(dark))image.setAttribute('src',current.replace(dark,light))})}
  function swapFavicon(){const href=mode==='dark'?'/assets/favicon-bbs.png?v=20261210-theme-favicon':'/assets/favicon-bbs-light.png?v=20261210-theme-favicon';document.querySelectorAll('link[data-bbs-theme-icon]').forEach(icon=>icon.setAttribute('href',href))}
  function apply(next){
    mode=next==='dark'?'dark':'light';
    root.dataset.theme=mode;
    root.style.colorScheme=mode;
    if(meta)meta.content=mode==='dark'?'#111714':'#f5f6f4';
    const button=document.querySelector('.bbs-theme-toggle');
    swapLogos();
    swapFavicon();
    if(button){
      const dark=mode==='dark';
      button.setAttribute('aria-label',dark?'Ativar tema claro':'Ativar tema escuro');
      button.setAttribute('aria-pressed',String(dark));
      button.innerHTML=dark
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg><span>Tema claro</span>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.6 8.6 0 1 0 20.2 15.2Z"/></svg><span>Tema escuro</span>';
    }
    try{localStorage.setItem(KEY,mode)}catch{}
    window.dispatchEvent(new CustomEvent('bbs-academy:theme-change',{detail:{theme:mode}}));
  }
  const host=document.querySelector('.head-actions')||document.querySelector('.top nav')||document.querySelector('header nav')||document.querySelector('.top')||document.querySelector('header');
  if(host&&!document.querySelector('.bbs-theme-toggle')){
    const button=document.createElement('button');
    button.className='bbs-theme-toggle';button.type='button';button.addEventListener('click',()=>apply(mode==='dark'?'light':'dark'));
    host.append(button);
  }else if(!host){
    const button=document.createElement('button');button.className='bbs-theme-toggle bbs-theme-floating';button.type='button';button.addEventListener('click',()=>apply(mode==='dark'?'light':'dark'));
    document.body.append(button);
  }
  apply(mode);
})();
