// Chinese-guided vertical video feed. One full scene, then its spoken hook.
window.startArabicShorts=function(firstLesson){
  'use strict';
  const url=new URL(location.href), params=url.searchParams, items=window.ArabicShorts, R=window.ArabicReview;
  if(!items?.length||!R||params.has('lesson')||['listen','saved'].includes(params.get('mode')))return false;
  if(window.TikWelcome?.hold(window.startArabicShorts))return true;
  const $=id=>document.getElementById(id), icon=window.tiktalk.icon;
  const feed=$('shorts'), video=$('shortVideo'), dialog=$('shortSettings');
  const prefsKey='tiktalk.arabic.shorts.v1';
  let storage,raw;
  try{storage=localStorage;raw=JSON.parse(storage.getItem(prefsKey));}catch{}
  if(firstLesson)raw={...raw,level:window.TikLearner.stages[window.TikLearner.levels.indexOf(firstLesson.profile.level)]};
  // Muting is a choice for this viewing session only. Ignore old shared mute links.
  params.delete('mute');
  let silent=false;
  function updateMute(){
    video.muted=silent;
    $('shortMute').setAttribute('aria-label',silent?'打开声音':'静音');
    $('shortMute').innerHTML=silent?'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6"/></svg> 静音中':icon('sound');
  }
  $('shortMute').onclick=()=>{
    silent=!silent;
    updateMute();
    if(!live&&!done)status(silent?'点一下，静音看':'点一下，听原声');
  };
  const opts={level:['sound','word','verse'].includes(raw?.level)?raw.level:'sound',
    times:[1,3,5].includes(raw?.times)?raw.times:3,auto:raw?.auto!==false,
    original:raw?.original===true,slow:raw?.slow===true};
  let state=R.read(storage,items);
  function save(){
    let ok=R.write(storage,state);
    try{storage.setItem(prefsKey,JSON.stringify(opts));}catch{ok=false;}
    $('earLocal').hidden=ok;
  }
  for(const id of ['earStage','earSwitch','credits'])$(id).hidden=true;
  $('arabicApp').classList.add('is-feed');
  feed.hidden=false;
  $('shortBack').innerHTML=icon('back');
  $('shortNext').innerHTML='下一条 '+icon('arrow');
  $('shortAgain').innerHTML=icon('sound')+' 再听这句';
  const plan=()=>R.plan(items,state,opts.level);
  const initial=plan();
  const direct=items.find(x=>x.id===params.get('short'));
  const stack=[],skips=[];
  let current,round=0,loop=false,live=false,done=false,marked=false,boost=false;
  let before,heard,reason,manual=false;
  let clock,frame,epoch=0,breakTime=false,resumeSettings=false;
  const status=s=>$('shortStatus').textContent=s;
  const rate=()=>opts.slow ? .75 : 1;
  function paint(){
    const btn=$('shortPlay');
    btn.setAttribute('aria-label',live?'暂停':done?'重播短片':'播放短片');
    btn.innerHTML=live?'':'<span>'+icon('play')+'</span>';
    feed.classList.toggle('is-playing',live);
    $('shortSpeed').textContent=opts.slow?'0.75× 慢速':'慢一点';
    for(const [id,on] of [['shortSpeed',opts.slow],['shortLoop',loop],['shortMore',boost]]){
      $(id).setAttribute('aria-pressed',String(on));
    }
    $('shortMore').textContent=boost?'会再刷到 ✓':'多刷这句';
    $('shortScript').hidden=!opts.original;
    $('shortBack').disabled=!stack.length;
  }
  function cancel(){
    ++epoch;
    clearTimeout(clock);
    cancelAnimationFrame(frame);
    live=false;
    video.pause();
  }
  function pause(){
    cancel();paint();
    status('已暂停');
  }
  function seen(){
    if(heard||silent)return;
    heard=R.record(before,current);
    if(!boost)state=heard;
    marked=true;
    save();
  }
  function show(row,autoplay){
    cancel();
    current=row.item;before=state;heard=null;manual=false;
    loop=done=marked=boost=breakTime=false;
    round=0;
    const path='assets/arabic/shorts/'+current.id;
    video.poster=path+'.jpg';
    feed.style.setProperty('--scene','url('+path+'.jpg)');
    updateMute();
    video.src=path+'.mp4';
    video.playbackRate=rate();
    $('shortMeter').firstElementChild.style.transform='scaleX(0)';
    $('shortMeaning').textContent=current.zh;
    $('shortLatin').textContent=current.latin;
    $('shortScript').textContent=current.ar;
    $('shortScene').textContent=current.scene;
    $('shortTip').textContent=current.tip;
    reason=$('shortWhy').textContent=({again:'你想多听的',review:'回来再听',repeat:'又见面啦',practice:'再听一遍'})[row.reason]||'';
    $('shortCreator').textContent='@'+current.creator+' ↗';
    $('shortCreator').href=current.source;
    $('shortError').hidden=true;
    feed.dataset.short=current.id;
    feed.classList.remove('in-phrase');
    params.set('short',current.id);
    try{history.replaceState(null,'',url);}catch{}
    status(silent?'点一下，静音看':'点一下，听原声');
    paint();
    if(autoplay)play();
  }
  function next(){
    if(!marked){
      skips.push(current.id);
      if(skips.length>items.length)skips.shift();
    }else skips.length=0;
    const rows=plan(), others=rows.filter(r=>r.item.word!==current.word);
    // A fast swipe is not a listening event. Keep showing fresh suggestions
    // even when the user skims several videos without listening to the end.
    const pick=others.find(r=>!skips.includes(r.item.id))||
      others.slice().sort((a,b)=>skips.lastIndexOf(a.item.id)-skips.lastIndexOf(b.item.id))[0]||rows[0];
    stack.push(current);
    if(stack.length>40)stack.shift();
    show(pick,true);
  }
  function prev(){
    if(stack.length)show({item:stack.pop(),reason:'practice'},true);
  }
  function progress(){
    if(!live||breakTime)return;
    const t=video.currentTime;
    const inside=t>=current.start&&t<current.end;
    feed.classList.toggle('in-phrase',inside);
    const fraction=round?(t-current.start)/(current.end-current.start):t/(video.duration||current.duration);
    $('shortMeter').firstElementChild.style.transform='scaleX('+Math.max(0,Math.min(1,fraction))+')';
    if(round&&t>=current.end-.015)finish();
  }
  function animate(){
    progress();
    if(live&&!breakTime)frame=requestAnimationFrame(animate);
  }
  function failed(){
    cancel();paint();status('加载失败');
    $('shortError').hidden=false;
  }
  function play(at){
    if(at===undefined&&breakTime&&!done){
      if(!loop&&round+1>=opts.times){next();return;}
      round=loop?1:round+1;
    }
    if(typeof at==='number'||done||breakTime){
      const pos=typeof at==='number'?at:done?0:current.start;
      if(pos===0){round=0;manual=false;}
      video.currentTime=pos;
    }
    done=breakTime=false;
    live=true;
    $('shortError').hidden=true;
    clearTimeout(clock);
    cancelAnimationFrame(frame);
    const id=++epoch;
    video.muted=silent;
    video.playbackRate=rate();
    paint();
    status(manual?'再听这句':loop?'单句循环':round?'再听 · '+(round+1)+' / '+opts.times:'原片');
    try{
      const attempt=video.play();
      attempt?.catch(err=>{
        if(id!==epoch)return;
        if(err.name==='NotAllowedError'||err.name==='AbortError')pause();
        else failed();
      });
      frame=requestAnimationFrame(animate);
    }catch{failed();}
  }
  function finish(){
    if(!live||breakTime)return;
    seen();
    breakTime=true;
    video.pause();cancelAnimationFrame(frame);
    feed.classList.remove('in-phrase');
    if(manual){
      done=true;cancel();paint();status('再看一次');return;
    }
    const repeat=loop||round+1<opts.times;
    if(!repeat&&!opts.auto){
      done=true;cancel();paint();status('再看一次');return;
    }
    const id=epoch;
    status(repeat?'跟着说一遍':'下一条');
    clock=setTimeout(()=>{
      if(id!==epoch||!live)return;
      if(!repeat){next();return;}
      if(!loop)round++;
      else round=1;
      play(current.start);
    },repeat?650:360);
  }
  video.addEventListener('timeupdate',progress);
  video.addEventListener('ended',finish);
  video.addEventListener('error',()=>{if(video.error)failed();});
  video.addEventListener('waiting',()=>{if(live&&!breakTime)status('加载中…');});
  video.addEventListener('playing',()=>{
    if(!live||breakTime){video.pause();return;}
    status(manual?'再听这句':loop?'单句循环':round?'再听 · '+(round+1)+' / '+opts.times:'原片');
  });
  $('shortPlay').onclick=()=>live?pause():play();
  $('shortRetry').onclick=()=>{video.load();play(0);};
  $('shortAgain').onclick=()=>{
    loop=false;manual=true;round=1;play(current.start);
  };
  $('shortBack').onclick=prev;
  $('shortNext').onclick=next;
  $('shortSpeed').onclick=()=>{
    opts.slow=!opts.slow;video.playbackRate=rate();paint();save();
    if(!live)play();
  };
  $('shortLoop').onclick=()=>{
    manual=false;loop=!loop;
    if(loop){round=1;play(current.start);}
    else{done=true;pause();}
  };
  $('shortMore').onclick=()=>{
    boost=!boost;
    state=boost?R.record(before,current,'again'):heard||before;
    marked=boost||!!heard;
    save();paint();
    $('shortWhy').textContent=boost?'会早点出现':reason;
  };
  const choices=Array.from(dialog.querySelectorAll('[name=interest]'));
  $('shortTune').onclick=()=>{
    resumeSettings=live;
    if(live)pause();
    for(const input of choices)input.checked=!state.topics.length||state.topics.includes(input.value);
    $('shortLevel').value=opts.level;
    $('shortTimes').value=opts.times;
    $('shortShow').checked=opts.original;
    $('shortAuto').checked=opts.auto;
    dialog.showModal();
  };
  $('shortClose').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(resumeSettings&&!document.hidden)play();resumeSettings=false;});
  $('shortApply').onclick=()=>{
    const selected=choices.filter(c=>c.checked).map(c=>c.value);
    const topics=selected.length===choices.length?[]:selected;
    const change=JSON.stringify(topics)!==JSON.stringify(state.topics)||opts.level!==$('shortLevel').value;
    opts.level=$('shortLevel').value;
    opts.auto=$('shortAuto').checked;
    opts.original=$('shortShow').checked;
    opts.times=Number($('shortTimes').value);
    state={...state,topics};save();
    resumeSettings=false;dialog.close();
    if(change){
      stack.length=skips.length=0;
      show(plan()[0],true);
    }else{
      paint();play();
    }
  };
  // A vertical gesture on the film always navigates the feed, while the
  // lower panel remains scrollable on small screens.
  let start;
  const surface=$('shortPlay');
  surface.addEventListener('touchstart',e=>{
    start=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  surface.addEventListener('touchend',e=>{
    if(!start)return;
    const end=e.changedTouches[0],dy=end.clientY-start.clientY,dx=end.clientX-start.clientX;
    start=null;
    if(Math.abs(dy)<45||Math.abs(dy)<Math.abs(dx)*1.4)return;
    e.preventDefault();dy<0?next():prev();
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(dialog.open||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();if(!e.repeat)(e.key==='ArrowDown'?next:prev)();
    }else if(e.key==='Escape'&&live)pause();
    else if(e.code==='Space'&&e.target===document.body){e.preventDefault();surface.click();}
  });
  function leave(){if(live)pause();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();});
  window.addEventListener('pagehide',leave);
  show(direct?{item:direct}:initial[0],!!firstLesson);
  return true;
};
