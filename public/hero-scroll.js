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
  let direction='down',lastY=scrollY,frame=0,ready=false,duration=0,scrolled=false,idleTimer=0,scrollEndTimer=0,easedProgress=0,lastFrame=0;
  const downEnd=9.2,upStart=5.2,upEnd=13.15;
  const updateDevice=()=>{
    root.dataset.deviceClass=small.matches?'mobile':medium.matches?'tablet':'desktop';
    root.dataset.inputMode=touch.matches?'touch':'pointer';
  };
  updateDevice();
  [small,medium,touch].forEach(query=>query.addEventListener('change',updateDevice));
  // Keep the requested cinematic hero available even for reduced-motion users;\n  // the clip is a background and the scroll-seeking stays tightly bounded.\n  const staticMode=()=>slowConnection;
  const activate=video=>{
    const other=video===down?up:down;
    video.classList.add('is-active');
    other.classList.remove('is-active');
    other.pause();
  };
  const stopIdle=()=>{
    clearTimeout(idleTimer);
    scene.classList.remove('is-idle');
    down.pause();up.pause();
  };
  const startIdle=()=>{
    if(!ready||staticMode()||scrollY>2)return;
    direction='down';scene.classList.add('is-idle');activate(down);
    scene.style.setProperty('--scroll-progress','0');
    scene.querySelector('.hero-copy')?.style.setProperty('opacity','1');
    scene.querySelector('.hero-copy')?.style.setProperty('transform','translate3d(0,0,0)');
    scene.querySelector('.scene-caption')?.style.setProperty('opacity','0');
    try{down.currentTime=0}catch{}
    down.play().catch(()=>{});
  };
  const scheduleIdle=()=>{
    clearTimeout(idleTimer);
    if(!staticMode()&&scrollY<=2)idleTimer=setTimeout(startIdle,450);
  };
  const setStatic=()=>{
    if(staticMode()){
      scene.dataset.static='true';
      scene.querySelectorAll('.hero-copy,.scene-caption').forEach(el=>{el.style.removeProperty('opacity');el.style.removeProperty('transform')});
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
  // The scene becomes sticky during the journey, so its own top stops moving.
  // Measure the non-sticky wrapper to keep scroll progress advancing in both directions.
  const progress=()=>{
    const journey=scene.parentElement||scene;
    const travel=Math.max(1,journey.offsetHeight-innerHeight);
    return Math.max(0,Math.min(1,-journey.getBoundingClientRect().top/travel));
  };
  const sync=(force=false,now=performance.now())=>{
    frame=0;
    if(staticMode()||!ready)return;
    if(scene.classList.contains('is-idle')&&scrollY<=2)return;
    const target=progress();
    const initialized=lastFrame>0;
    const elapsed=initialized?Math.min(.05,(now-lastFrame)/1000):0;
    lastFrame=now;
    if(force||!initialized)easedProgress=target;
    else{
      const blend=1-Math.exp(-elapsed/.12);
      easedProgress+=(target-easedProgress)*blend;
      if(Math.abs(target-easedProgress)<.001)easedProgress=target;
    }
    const amount=easedProgress;
    scene.style.setProperty('--scroll-progress',amount.toFixed(4));
    scene.querySelector('.hero-copy')?.style.setProperty('opacity',Math.max(0,1-amount*2.6).toFixed(3));
    scene.querySelector('.hero-copy')?.style.setProperty('transform',`translate3d(0,${(-amount*34).toFixed(1)}px,0)`);
    scene.querySelector('.scene-caption')?.style.setProperty('opacity',Math.max(0,Math.min(1,(amount-.28)*4)).toFixed(3));
    const active=direction==='up'?up:down;
    const inactive=direction==='up'?down:up;
    if(!active.classList.contains('is-active')){
      active.classList.add('is-active');inactive.classList.remove('is-active');inactive.pause();
    }
    // Keep the downward timing unchanged; accelerate the return journey so
    // the portal reopens sooner while the heading fades back in.
    const time=direction==='up'
      ? upStart+(1-amount)*(Math.min(duration,upEnd)-upStart)
      : amount*Math.min(duration,downEnd);
    const seekableEnd=active.seekable.length?active.seekable.end(active.seekable.length-1):0;
    const bufferedEnd=active.buffered.length?active.buffered.end(active.buffered.length-1):0;
    const seekableStart=active.seekable.length?active.seekable.start(0):0;
    const canSeek=(active.seekable.length>0&&seekableEnd-seekableStart>.25)||(active.buffered.length>0&&bufferedEnd>=time-.05);
    if(canSeek){
      active.pause();
      if(force||Math.abs(active.currentTime-time)>.045){try{active.currentTime=Math.max(0,Math.min(duration,time))}catch{}}
    }else if(scrolled&&active.paused){active.play().catch(()=>{})}
    if(!force&&Math.abs(target-amount)>.001&&!frame)frame=requestAnimationFrame(nextTime=>sync(false,nextTime));
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(now=>sync(false,now))};
  const onScroll=()=>{
    const y=scrollY;
    if(Math.abs(y-lastY)>1){direction=y<lastY?'up':'down';scrolled=true;stopIdle()}
    lastY=y;queue();
    clearTimeout(scrollEndTimer);
    scrollEndTimer=setTimeout(()=>{
      scrolled=false;
      const active=direction==='up'?up:down;
      active.pause();
    },140);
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
  down.addEventListener('timeupdate',()=>{
    if(scene.classList.contains('is-idle')&&down.currentTime>=Math.min(duration||down.duration,downEnd)){
      try{down.currentTime=0}catch{}
      down.play().catch(()=>{});
    }
  });
  down.addEventListener('loadedmetadata',onReady,{once:true});
  up.addEventListener('loadedmetadata',onReady,{once:true});
  down.addEventListener('loadeddata',onReady,{once:true});
  up.addEventListener('loadeddata',onReady,{once:true});
  if(down.readyState>=1&&up.readyState>=1)onReady();
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('resize',()=>{updateDevice();queue()},{passive:true});
  reduce.addEventListener('change',()=>{setStatic();if(staticMode())stopIdle();else scheduleIdle()});
  connection?.addEventListener?.('change',()=>{setStatic();if(staticMode())stopIdle();else scheduleIdle()});
  setStatic();
})();
