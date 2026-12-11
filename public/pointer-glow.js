/* BBS Academy: subtle pointer light and entrance motion, with reduced-motion support. */
(()=>{
  'use strict';
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer=window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const targets=document.querySelectorAll('.auth-story,.auth-card,.hero-art,.step-card,.important,.help-row');
  if(finePointer&&!reduced)targets.forEach(element=>element.classList.add('pointer-glow'));
  if(!reduced){
    document.documentElement.classList.add('bbs-motion-ready');
    const revealTargets=document.querySelectorAll('.auth-card,.story-copy,.hero-copy,.step-card,.important,.help-row');
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
        if(entry.isIntersecting){entry.target.classList.add('bbs-entered');observer.unobserve(entry.target)}
      }),{threshold:.12,rootMargin:'0px 0px -24px 0px'});
      revealTargets.forEach((element,index)=>{element.classList.add('bbs-reveal');element.style.setProperty('--reveal-order',String(Math.min(index,6)));observer.observe(element)});
    }else revealTargets.forEach(element=>element.classList.add('bbs-entered'));
  }
  if(!finePointer||reduced)return;
  const glowTargets=document.querySelectorAll('.auth-story,.auth-card,.hero-art,.step-card,.important,.help-row');
  let frame=0,lastTarget=null,lastX=0,lastY=0;
  function update(){
    frame=0;
    if(!lastTarget)return;
    const rect=lastTarget.getBoundingClientRect();
    lastTarget.style.setProperty('--pointer-x',`${Math.round(lastX-rect.left)}px`);
    lastTarget.style.setProperty('--pointer-y',`${Math.round(lastY-rect.top)}px`);
  }
  glowTargets.forEach(target=>{
    target.addEventListener('pointerenter',event=>{lastTarget=target;lastX=event.clientX;lastY=event.clientY;if(!frame)frame=requestAnimationFrame(update)},{passive:true});
    target.addEventListener('pointermove',event=>{lastTarget=target;lastX=event.clientX;lastY=event.clientY;if(!frame)frame=requestAnimationFrame(update)},{passive:true});
    target.addEventListener('pointerleave',()=>{if(lastTarget===target)lastTarget=null},{passive:true});
  });
})();
