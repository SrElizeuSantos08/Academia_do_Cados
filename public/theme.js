/* BBS Academy theme preference: shared across the public site and learning portals. */
(()=>{
  'use strict';
  const root=document.documentElement;
  const mode='dark';
  const meta=document.querySelector('meta[name="theme-color"]');
  function swapLogos(){document.querySelectorAll('.top .brand img,.hero-visual .radar img').forEach(image=>{const current=image.getAttribute('src')||'';const light='bbs-academy-logo-light.png',dark='bbs-academy-logo-dark.png';if(mode==='dark'&&current.includes(light))image.setAttribute('src',current.replace(light,dark));else if(mode==='light'&&current.includes(dark))image.setAttribute('src',current.replace(dark,light))})}
  function swapFavicon(){const href='/assets/favicon-bbs.png?v=20261211-dark-only';document.querySelectorAll('link[data-bbs-theme-icon]').forEach(icon=>icon.setAttribute('href',href))}
  function apply(){
    root.dataset.theme=mode;
    root.style.colorScheme=mode;
    if(meta)meta.content=mode==='dark'?'#111714':'#f5f6f4';
    swapLogos();
    swapFavicon();
    window.dispatchEvent(new CustomEvent('bbs-academy:theme-change',{detail:{theme:mode}}));
  }
  document.querySelectorAll('.bbs-theme-toggle').forEach(button=>button.remove());
  apply();
})();
