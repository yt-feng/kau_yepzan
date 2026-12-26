// Mandarin-led introductions and the complete original teacher demonstrations.
// The planner owns progress and sequencing. This view owns the current media.
(function(root){
  'use strict';
  const svg=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
  const silentMark=svg('<path d="M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5"/>');
  const micMark=svg('<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/>');
  const tuneMark=svg('<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>');
  const home='index.html?lang=zh';
  function open({plan,autoplay=false}){
    if(!plan?.current()?.clip||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return false;
    if(document.getElementById('teacherPlayer')?.open)return true;
    const {icon}=root.tiktalk;
    const dialog=document.createElement('dialog');
    dialog.id='teacherPlayer';
    dialog.lang='zh';
    dialog.dir='ltr';
    dialog.setAttribute('aria-label','中文带你学阿语');
    dialog.innerHTML=`<div class="tp-stage">
      <div class="tp-head">
        <a id="teacherHome" href="${home}" aria-label="返回首页">${icon('back')}</a>
        <button id="teacherProgress" aria-haspopup="dialog" title="学习进度与每日目标"></button>
        <button id="teacherSetup" aria-haspopup="dialog" title="兴趣与学习目标">${tuneMark}兴趣与目标</button>
        <button id="teacherMute"></button>
      </div>
      <div class="tp-film">
        <div class="tp-picture"></div>
        <div id="teacherIntro">
          <span id="teacherTurn"></span>
          <strong id="teacherScene"></strong>
          <p id="teacherGuide"></p>
        </div>
        <button type="button" id="teacherPlay" autofocus><span>${icon('play')}</span></button>
        <div class="tp-timeline" aria-hidden="true"><i></i></div>
      </div>
      <div class="tp-desk">
        <div class="tp-credit">
          <a id="teacherSource" target="_blank" rel="noreferrer noopener"></a>
          <a id="teacherQuran" href="quran.html?lang=zh&amp;reel=94-5-6">直接听诵 ${icon('arrow')}</a>
        </div>
        <div class="tp-word">
          <strong id="teacherFocus"></strong>
          <div id="teacherAnswer" translate="no">
            <bdi id="teacherLatin" lang="ar-Latn" dir="ltr"></bdi>
            <bdi id="teacherArabic" lang="ar" dir="rtl"></bdi>
          </div>
          <button id="teacherReveal">想一想 · 看答案</button>
        </div>
        <p id="teacherStatus" role="status"></p>
        <div class="tp-practice">
          <button id="teacherReplay">${icon('sound')}再听单词</button>
          <button id="teacherCoach" aria-haspopup="dialog">${micMark}AI 跟读</button>
        </div>
        <div class="tp-nav">
          <button id="teacherPrev" aria-label="上一条" title="上一条（↑）">${icon('down')}</button>
          <button id="teacherAgain" aria-pressed="false">再练一次</button>
          <button id="teacherKnown" aria-pressed="false">${icon('check')}记住了</button>
          <button id="teacherNext" aria-label="下一条" title="下一条（↓）">${icon('down')}</button>
        </div>
      </div>
    </div>`;
    const $=id=>dialog.querySelector('#teacher'+id);
    const stage=dialog.querySelector('.tp-stage');
    const film=dialog.querySelector('.tp-film');
    const bar=dialog.querySelector('.tp-timeline i');
    const status=text=>{$('Status').textContent=text||'';};
    const progress=()=>{$('Progress').textContent=plan.progress();};
    let item,video,playing=false,muted=false,heard=false,eligible=false;
    let reveal=false,segment=false,done=false,failed=false,setting=false,disposed=false;
    let autoTimer,ticker,version=0;
    const lift=()=>{
      clearTimeout(autoTimer);
      cancelAnimationFrame(ticker);
      stage.classList.remove('tp-counting');
    };
    function paint(){
      $('Play').setAttribute('aria-label',playing?'暂停':failed?'重新加载短片':done?'重播短片':'播放短片');
      stage.classList.toggle('tp-playing',playing);
      $('Mute').setAttribute('aria-label',muted?'打开声音':'静音');
      $('Mute').innerHTML=muted?silentMark:icon('sound');
      $('Prev').disabled=!plan.backAvailable();
      $('Known').disabled=!heard;
      $('Known').title=heard?'记住了':'开声音听完整条后可标记';
      $('Replay').disabled=failed;
      $('Coach').disabled=!root.VoiceCoach?.open;
      paintCaption();
    }
    function paintCaption(){
      const intro=video.currentTime<item.intro && !segment && !done;
      const hidden=intro&&item.turn>1&&!reveal;
      $('Intro').hidden=!intro;
      stage.classList.toggle('tp-intro',intro);
      stage.classList.toggle('tp-recall',item.turn>1);
      $('Answer').hidden=hidden;
      $('Reveal').hidden=!hidden;
      bar.style.transform='scaleX('+Math.min(1,video.currentTime/(video.duration||item.duration))+')';
    }
    function pause(){
      lift();
      ++version;
      playing=false;
      video?.pause();
      if(video)paint();
    }
    function didFail(){
      pause();
      failed=true;
      eligible=false;
      status('短片没能加载。点播放重试，或上滑换一条。');
      paint();
    }
    function followCut(id){
      if(id!==version||!playing||!segment)return;
      if(video.currentTime>=item.intro+item.clip.end){
        pause();
        done=true;
        paint();
      }else ticker=requestAnimationFrame(()=>followCut(id));
    }
    async function play(){
      if(disposed||setting||document.hidden)return;
      if(failed){show(true);return;}
      lift();
      if(done){
        done=segment=false;
        video.currentTime=0;
        reveal=false;
      }
      if(!segment&&video.currentTime<.03)eligible=!muted;
      const id=++version;
      playing=true;
      paint();
      try{
        await video.play();
        if(id!==version)return;
        if(segment)followCut(id);
      }catch(error){
        if(id!==version)return;
        if(error.name==='NotSupportedError'){didFail();return;}
        pause();
        status('轻点画面，听老师示范。');
      }
    }
    function toggle(){
      if(playing){pause();return;}
      if(!heard)status('上滑换一条 · 下滑回看');
      play();
    }
    function complete(){
      // A quick seek, muted segment, or isolated word never counts as a lesson.
      const ranges=video.played;
      if(!eligible||segment||muted||video.muted||!video.volume||document.hidden)return false;
      if(!ranges?.length)return video.ended&&video.currentTime>=(video.duration||item.duration)-.12;
      let end=0;
      for(let i=0;i<ranges.length;i++){
        if(ranges.start(i)>end+.08)return false;
        end=ranges.end(i);
      }
      return end>=(video.duration||item.duration)-.12;
    }
    function finish(){
      if(done||!playing||disposed)return;
      const full=complete();
      lift();
      ++version;
      done=true;
      playing=false;
      if(full&&!heard){
        heard=true;
        plan.heard();
        progress();
      }
      paint();
      if(segment||document.hidden||setting)return;
      status(heard?'试着自己说一遍 · 即将播放下一条':muted?'打开声音，听完整条再练习':'即将播放下一条');
      stage.classList.add('tp-counting');
      autoTimer=setTimeout(()=>{
        if(!document.hidden&&dialog.open&&!setting)move(1);
      },2600);
    }
    function replay(){
      pause();
      done=false;
      reveal=segment=true;
      muted=eligible=video.muted=false;
      video.currentTime=item.intro+item.clip.start;
      status(item.clip.tip);
      play();
    }
    function move(dir){
      if(setting||disposed||dir<0&&!plan.backAvailable())return;
      pause();
      if(dir>0)plan.next();else plan.prev();
      show(true);
    }
    function phrase(clip){
      // Everyday phrases may introduce only one new word this time.
      const focus=item.focus==='我'?'a · na':item.focus==='谢谢'?'shuk · ran':
        item.focus==='多少钱'?'bi · kam':item.focus==='名字'?'is · mak':'';
      const start=focus?clip.latin.indexOf(focus):-1;
      const line=$('Latin');
      if(start<0||clip.latin===focus){line.textContent=clip.latin;return;}
      const emphasis=document.createElement('strong');
      emphasis.textContent=focus;
      line.replaceChildren(clip.latin.slice(0,start),emphasis,clip.latin.slice(start+focus.length));
    }
    function show(start){
      if(video){
        pause();
        video.onended=video.onerror=video.ontimeupdate=video.onvolumechange=video.onseeking=null;
        video.removeAttribute('src');
        video.load();
        video.remove();
      }
      item=plan.current();
      if(!item?.clip){goHome();return;}
      const {clip}=item;
      stage.dataset.lesson=item.id;
      $('Turn').textContent=item.turn>1?'第 '+item.turn+' 次见 · 试着先说':'听老师说 · 记一个词';
      $('Scene').textContent=item.scene;
      $('Guide').textContent=item.guide;
      $('Focus').textContent=item.focus;
      phrase(clip);
      $('Arabic').textContent=clip.ar;
      $('Source').textContent='@'+clip.creator+' ↗';
      $('Source').href=clip.source;
      $('Source').title='查看原片 · '+clip.creator;
      for(const name of ['Again','Known'])$(name).setAttribute('aria-pressed','false');
      eligible=heard=reveal=done=segment=failed=false;
      progress();
      status('轻点播放 · 上滑换一条');
      // Use a distinct media element per clip, so pending media events for a
      // previous source cannot finish or award credit to the new lesson.
      const v=video=document.createElement('video');
      v.playsInline=true;
      v.preload='auto';
      v.disablePictureInPicture=true;
      v.muted=muted;
      v.id='teacherVideo';
      v.poster='assets/arabic/shorts/'+clip.id+'.jpg';
      v.src='assets/teacher/'+item.id+'.mp4';
      v.onended=finish;
      v.onerror=didFail;
      v.onseeking=()=>{if(v.currentTime>.03)eligible=false;};
      v.onvolumechange=()=>{if(!v.volume||v.muted)eligible=false;};
      v.ontimeupdate=()=>{
        paintCaption();
        if(segment&&playing&&v.currentTime>=item.intro+clip.end){
          pause();
          done=true;
          paint();
        }
      };
      dialog.querySelector('.tp-picture').append(v);
      film.style.setProperty('--cover','url("'+v.poster+'")');
      paint();
      if(start)toggle();
    }
    function rate(rating){
      if(!heard&&rating==='known')return;
      pause();
      const message=plan.rate(rating);
      $('Known').setAttribute('aria-pressed',rating==='known');
      $('Again').setAttribute('aria-pressed',rating==='again');
      progress();
      status(message);
      if(rating==='again'){
        done=true;
        play();
      }
    }
    function coach(){
      pause();
      const {clip}=item, current=video;
      reveal=true; paintCaption();
      const report=out=>{
        if(disposed||current!==video)return;
        status(plan.scored(out));
        progress();
      };
      try{
        const analysis=root.VoiceCoach.open({
          lang:'ar',text:clip.ar,latin:clip.latin,meaning:clip.zh,
          url:'assets/arabic/shorts/'+clip.id+'.mp4',
          from:clip.start,to:clip.end,key:clip.id,onResult:report
        });
        analysis?.catch?.(()=>{if(current===video)status('暂时无法跟读，请先听老师的示范。');});
      }catch{status('暂时无法跟读，请先听老师的示范。');}
    }
    $('Progress').onclick=()=>{pause();root.Journey?.open?.();};
    document.addEventListener('journeychange',progress);
    $('Setup').onclick=async()=>{
      if(setting)return;
      const resume=playing;
      pause();
      setting=true;
      try{
        const changed=await plan.setup();
        setting=false;
        if(disposed)return;
        if(changed||item.id!==plan.current()?.id)show(resume);
        else if(resume)play();
        else progress();
      }catch{
        setting=false;
        status('设置没有保存，请重试。');
      }
    };
    $('Play').onclick=toggle;
    $('Mute').onclick=()=>{
      muted=video.muted=!video.muted;
      if(muted){eligible=false;status('已静音 · 本条不计听完');}
      else {
        status('声音已打开');
        if(video.currentTime>0||done){pause();done=true;play();}
      }
      paint();
    };
    $('Replay').onclick=replay;
    $('Reveal').onclick=()=>{reveal=true;paintCaption();};
    $('Next').onclick=()=>move(1);
    $('Prev').onclick=()=>move(-1);
    $('Again').onclick=()=>rate('again');
    $('Known').onclick=()=>rate('known');
    $('Coach').onclick=coach;
    for(const name of ['Source','Home','Quran'])$(name).onclick=pause;

    let touch,wheel=0,wheelLock=false,wheelTimer;
    film.addEventListener('touchstart',event=>{
      touch=event.touches.length===1?event.touches[0]:null;
    },{passive:true});
    film.addEventListener('touchcancel',()=>{touch=null;});
    film.addEventListener('touchend',event=>{
      if(!touch||!event.changedTouches?.length)return;
      const dx=event.changedTouches[0].clientX-touch.clientX;
      const dy=event.changedTouches[0].clientY-touch.clientY;
      touch=null;
      if(Math.abs(dy)<46||Math.abs(dy)<Math.abs(dx)*1.4)return;
      if(event.cancelable)event.preventDefault();
      move(dy<0?1:-1);
    },{passive:false});
    stage.addEventListener('wheel',event=>{
      if(event.ctrlKey||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
      event.preventDefault();
      clearTimeout(wheelTimer);
      wheelTimer=setTimeout(()=>{wheel=0;wheelLock=false;},170);
      wheel+=event.deltaY*(event.deltaMode===1?18:event.deltaMode===2?480:1);
      if(!wheelLock&&Math.abs(wheel)>=46){wheelLock=true;move(wheel>0?1:-1);}
    },{passive:false});
    dialog.addEventListener('keydown',event=>{
      if(event.ctrlKey||event.metaKey||event.altKey)return;
      if(['ArrowUp','ArrowDown'].includes(event.key)){
        event.preventDefault();event.stopPropagation();
        if(!event.repeat)move(event.key==='ArrowDown'?1:-1);
      }else if(event.code==='Space'&&event.target===dialog){
        event.preventDefault();event.stopPropagation();
        if(!event.repeat)toggle();
      }
    });
    function hidden(){if(document.hidden)pause();}
    function goHome(){
      if(disposed)return;
      pause();
      disposed=true;
      clearTimeout(wheelTimer);
      document.removeEventListener('visibilitychange',hidden);
      document.removeEventListener('journeychange',progress);
      root.removeEventListener('pagehide',pause);
      location.assign(home);
    }
    dialog.oncancel=event=>{event.preventDefault();goHome();};
    dialog.onclose=goHome;
    document.addEventListener('visibilitychange',hidden);
    root.addEventListener('pagehide',pause);
    document.body.append(dialog);
    dialog.showModal();
    root.Journey?.refresh?.();
    show(autoplay);
    return true;
  }
  root.TeacherPlayer={open};
})(window);
