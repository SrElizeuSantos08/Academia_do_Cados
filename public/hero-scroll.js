/* Scroll-linked cinematic entry. Device class is local UI adaptation only. */
(()=>{
  const root=document.documentElement;
  const scene=document.querySelector('[data-scroll-scene]');
  if(!scene)return;
  const down=scene.querySelector('.scene-video-down');
  const up=scene.querySelector('.scene-video-up');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const touch=matchMedia('(hover: none), (pointer: coarse)');
  const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
  const slowConnection=Boolean(connection&&(connection.saveData||/^(slow-2g|2g)$/.test(connection.effectiveType||'')));
  const small=matchMedia('(max-width: 699px)');
  const medium=matchMedia('(min-width: 700px) and (max-width: 1099px)');
  let direction='down',lastY=scrollY,frame=0,ready=false,duration=0,scrolled=false,idleLoop=false,idleTimer=0;
  const updateDevice=()=>{
    root.dataset.deviceClass=small.matches?'mobile':medium.matches?'tablet':'desktop';
    root.dataset.inputMode=touch.matches?'touch':'pointer';
  };
  updateDevice();
  [small,medium,touch].forEach(query=>query.addEventListener('change',updateDevice));
  const staticMode=()=>reduce.matches||slowConnection;
  const activate=video=>{
    const other=video===down?up:down;
    video.classList.add('is-active');
    other.classList.remove('is-active');
    other.pause();
  };
  const stopIdle=()=>{
    idleLoop=false;
    clearTimeout(idleTimer);
    scene.classList.remove('is-idle');
    down.pause();up.pause();
  };
  const startIdle=()=>{
    if(!ready||staticMode()||scrollY>2)return;
    idleLoop=true;direction='down';scene.classList.add('is-idle');activate(down);
    try{down.currentTime=0}catch{}
    down.play().catch(()=>{});
  };
  const scheduleIdle=()=>{
    clearTimeout(idleTimer);
    if(!staticMode()&&scrollY<=2)idleTimer=setTimeout(startIdle,450);
  };
  const advanceIdle=video=>{
    if(!idleLoop||scrollY>2||staticMode())return;
    const next=video===down?up:down;
    next.pause();
    try{next.currentTime=0}catch{}
    activate(next);next.play().catch(()=>{});
  };
  const setStatic=()=>{
    if(staticMode()){
      scene.dataset.static='true';
      scene.querySelectorAll('.hero-copy,.scene-caption,.hero-scroll-cue').forEach(el=>{el.style.removeProperty('opacity');el.style.removeProperty('transform')});
      scene.classList.remove('is-ready');
      root.removeAttribute('data-scroll-scene-ready');
      down.pause();up.pause();
      down.currentTime=0;
    }else if(ready){
      delete scene.dataset.static;
      scene.classList.add('is-ready');
      root.dataset.scrollSceneReady='true';
      sync(true);
    }
  };
  const progress=()=>{
    const travel=Math.max(1,scene.offsetHeight-innerHeight);
    return Math.max(0,Math.min(1,-scene.getBoundingClientRect().top/travel));
  };
  const sync=(force=false)=>{
    frame=0;
    if(staticMode()||!ready)return;
    const amount=progress();
    scene.style.setProperty('--scroll-progress',amount.toFixed(4));
    scene.querySelector('.hero-copy')?.style.setProperty('opacity',Math.max(0,1-amount*2.6).toFixed(3));
    scene.querySelector('.hero-copy')?.style.setProperty('transform',`translate3d(0,${(-amount*34).toFixed(1)}px,0)`);
    scene.querySelector('.scene-caption')?.style.setProperty('opacity',Math.max(0,Math.min(1,(amount-.28)*4)).toFixed(3));
    scene.querySelector('.hero-scroll-cue')?.style.setProperty('opacity',Math.max(0,1-amount*5).toFixed(3));
    const active=direction==='up'?up:down;
    const inactive=direction==='up'?down:up;
    if(!active.classList.contains('is-active')){
      active.classList.add('is-active');inactive.classList.remove('is-active');inactive.pause();
    }
    const canSeek=active.seekable.length>0&&active.seekable.end(active.seekable.length-1)-active.seekable.start(0)>.25;
    if(canSeek){
      // Keep the downward timing unchanged; accelerate the return journey so
      // the portal reopens sooner while the heading fades back in.
      const time=direction==='up'
        ? Math.min(duration,(1-amount)*duration*1.55)
        : amount*duration;
      if(force||Math.abs(active.currentTime-time)>.045){try{active.currentTime=Math.max(0,Math.min(duration,time))}catch{}}
    }else if(scrolled&&active.paused){active.play().catch(()=>{})}
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(()=>sync())};
  const onScroll=()=>{
    const y=scrollY;
    if(Math.abs(y-lastY)>1){direction=y<lastY?'up':'down';scrolled=true;stopIdle()}
    lastY=y;queue();
    if(y<=2)scheduleIdle();
  };
  const onReady=()=>{
    if(ready||!down.duration||!up.duration)return;
    ready=true;duration=Math.min(down.duration,up.duration,13.15);
    if(!staticMode()){
      scene.classList.add('is-ready');
      root.dataset.scrollSceneReady='true';
      down.classList.add('is-active');
      up.classList.remove('is-active');
      sync(true);
      scheduleIdle();
    }
  };
  down.addEventListener('loadedmetadata',onReady,{once:true});
  up.addEventListener('loadedmetadata',onReady,{once:true});
  down.addEventListener('loadeddata',onReady,{once:true});
  up.addEventListener('loadeddata',onReady,{once:true});
  down.addEventListener('timeupdate',()=>{if(idleLoop&&down.currentTime>=duration-.08)advanceIdle(down)});
  up.addEventListener('timeupdate',()=>{if(idleLoop&&up.currentTime>=duration-.08)advanceIdle(up)});
  if(down.readyState>=1&&up.readyState>=1)onReady();
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('resize',()=>{updateDevice();queue()},{passive:true});
  reduce.addEventListener('change',()=>{setStatic();if(staticMode())stopIdle();else scheduleIdle()});
  connection?.addEventListener?.('change',()=>{setStatic();if(staticMode())stopIdle();else scheduleIdle()});
  setStatic();
})();
