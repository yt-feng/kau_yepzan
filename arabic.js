document.addEventListener('DOMContentLoaded',()=>{
  'use strict';
  if(window.startArabicShorts?.())return;
  const lessons=window.ArabicLessons, A=window.ArabicEar;
  const $=id=>document.getElementById(id);
  const desk=$('earDesk'),app=$('arabicApp'),scene=$('earScene'),lib=$('earLibrary');
  if(!lessons?.length||!A){
    desk.innerHTML='<h2>课程未能载入</h2><button id="earRetry">重新载入</button> · <a href="quran.html?lang=zh">打开原片</a>';
    $('earDemo').hidden=true;
    $('earRetry').onclick=()=>location.reload();
    return;
  }
  const params=new URLSearchParams(location.search);
  const speaker=A.player(window);
  const {icon}=window.tiktalk;
  const labels={sound:'音节跟读',word:'单词跟读',verse:'整句跟读'};
  const instructions={sound:'我刚开始学，想一个音一个音听',word:'我能跟着注音读短词',verse:'我能听出几个词，想跟上整句'};
  let storage;
  try{storage=window.localStorage;}catch{}
  const state=A.read(storage,lessons);
  let lesson=lessons.find(x=>x.id===params.get('lesson'))||lessons.find(x=>x.id===state.last);
  let choosing=!state.level,level=state.level||'sound',playing=false,preview=false,unit=level;
  let savedOnly=params.get('mode')==='saved';
  const index=()=>lessons.indexOf(lesson);
  const position=()=>String(index()+1).padStart(2,'0')+' / '+lessons.length;
  const saved=()=>state.saved.includes(lesson.id);
  function persist(){
    if(!state.level)return;
    state.last=lesson.id;
    $('earLocal').hidden=A.write(storage,state);
    const url=new URL(location.href);
    url.searchParams.set('lesson',lesson.id);
    url.searchParams.delete('mode');
    try{history.replaceState(null,'',url);}catch{}
  }
  function wordParts(){
    return lesson.parts.map((part,i)=>i).slice(lesson.target[0],lesson.target[1]+1);
  }
  function mark(){
    $('earStar').setAttribute('aria-pressed',String(saved()));
    $('earStar').setAttribute('aria-label',saved()?'取消收藏':'收藏本课');
    $('earStar').innerHTML=icon('bookmark');
  }
  const sounds=indices=>indices.map(i=>`<span data-beat="${i}">${lesson.parts[i][2]}</span>`).join('<i>·</i>');
  function verseWords(){
    // Some connected sounds (e.g. n-nās) include their own hyphen.
    let i=0;
    return lesson.line.split(' ').map(word=>{
      const beats=[];
      let remaining=word.length;
      while(remaining>0&&i<lesson.parts.length){
        remaining-=lesson.parts[i][2].length+1;
        beats.push(i++);
      }
      return '<span class="ear-word">'+sounds(beats)+'</span>';
    }).join(' ');
  }
  function caption(mode){
    const all=mode==='verse'||(typeof mode==='number'&&level==='verse');
    const words=$('earLatin');
    words.classList.toggle('is-verse',all);
    words.innerHTML=all?verseWords():sounds(wordParts());
    $('earMeaning').textContent=all?lesson.gloss:lesson.meaning;
    $('earOriginal').textContent=lesson.ar;
    $('earOriginal').hidden=choosing||!state.original;
    $('earSource').textContent='《古兰经》'+lesson.title+' · '+lesson.chapter+':'+lesson.verse+' ↗';
    $('earSource').href='quran.html?lang=zh&clip='+lesson.chapter+'&verse='+lesson.verse;
    $('earStar').hidden=choosing;
    mark();
  }
  function film(){
    const base='assets/quran/'+lesson.scene;
    if(scene.getAttribute('src')!==base+'.mp4'){
      scene.poster=base+'.jpg';
      scene.src=base+'.mp4';
    }
    caption(level);
  }
  function status(value){$('earState').textContent=value;}
  let highlighted=-1;
  function highlight(i){
    if(i===highlighted)return;
    highlighted=i;
    for(const el of app.querySelectorAll('[data-beat]'))el.classList.toggle('sounding',Number(el.dataset.beat)===i);
  }
  const meter=value=>$('earMeter').firstElementChild.style.transform='scaleX('+value+')';
  function label(){
    $('earDemo').innerHTML=playing&&preview?icon('stop')+' 停止':icon('sound')+(choosing?' 试听这一步':' 听原句');
    if(!$('earPlay'))return;
    const times=state.repeat===0?'循环听':'听 '+state.repeat+' 遍';
    $('earPlay').innerHTML=playing&&!preview?icon('stop')+' 停止播放':icon('play')+' '+(state.level==='sound'?'分音跟读':state.level==='word'?'整词跟读':'整句跟读')+' · '+times;
    $('earPlay').setAttribute('aria-pressed',String(playing&&!preview));
  }
  function stop(){
    speaker.stop();
    playing=preview=false;
    scene.pause();
    highlight(-1);meter(0);status('');caption(level);
    $('earError').hidden=true;
    label();
  }
  function play(next,once=false){
    stop();
    unit=next;preview=once;playing=true;
    caption(unit);showCaption();
    const prefs=choosing?A.defaults(level):state;
    const settings=once?{...prefs,rate:choosing?prefs.rate:1,repeat:1,gap:false}:prefs;
    label();status('正在载入原声…');
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData){
      scene.muted=true;
      scene.play().catch(()=>{ /* The still illustration remains available. */ });
    }
    speaker.play(lesson,unit,settings,{
      start(entry){
        const text=typeof entry.unit==='number'?lesson.parts[entry.unit][2]:entry.unit==='word'?lesson.focus:'整句';
        status(text+(settings.repeat?' · '+entry.round+' / '+settings.repeat:' · 循环'));
      },
      tick(i,progress){highlight(i);meter(progress);},
      break(entry,shadow){
        highlight(-1);meter(1);
        if(shadow)status(typeof entry.unit==='number'?'轮到你读 '+lesson.parts[entry.unit][2]:'轮到你跟读');
        if(!choosing&&!once&&typeof entry.unit==='string'&&!state.heard.includes(lesson.id)){
          state.heard.push(lesson.id);persist();count();
        }
      },
      done(){
        stop();
        if(!once&&state.advance&&typeof next==='string'&&next===level&&index()<lessons.length-1){
          go(lessons[index()+1],true);return;
        }
        status(once?'再听一次？':state.advance&&index()===lessons.length-1?'已听到最后一课':'听完了，可以再来一遍');
      },
      error(){
        stop();
        $('earError').hidden=false;
        $('earError').innerHTML='原声暂时无法播放。<button type="button" id="earRetry">再试一次</button> · <a href="assets/arabic/'+lesson.id+'.mp3">直接听录音</a>';
        $('earRetry').onclick=()=>play(next,once);
      }
    });
  }
  $('earDemo').onclick=()=>playing&&preview?stop():play(choosing?level:'verse',true);
  $('earStar').onclick=()=>{
    state.saved=saved()?state.saved.filter(id=>id!==lesson.id):[...state.saved,lesson.id];
    persist();mark();
  };
  function showCaption(){
    if($('earLatin').getBoundingClientRect().top < 70 && window.scrollY>0){
      window.scrollTo({top:0,behavior:'instant'});
    }
  }
  function choose(){
    choosing=true;stop();app.classList.add('is-choosing');film();
    desk.innerHTML=`
      <div class="ear-top"><span>学阿拉伯语 · 古兰经听读 ${lessons.length} 课</span>${state.level?'<button id="earCancel">返回练习</button>':''}</div>
      <h2>从哪一步开始？</h2>
      <p class="ear-lead">不用先认阿文字母。先听原声，看拉丁注音，跟着读。</p>
      <fieldset class="ear-choices"><legend>选择当前的学习阶段</legend>
        ${A.levels.map((k,i)=>`<label><input type="radio" name="stage" value="${k}" ${k===level?'checked':''}>
          <span><b>${i===0?'零基础 · ':''}${labels[k]}</b><small>${instructions[k]}</small></span></label>`).join('')}
      </fieldset>
      <button class="ear-primary" id="earBegin">${icon('play')} 开始跟听</button>
      <p class="ear-footnote">随时可以换阶段，练习记录保留在这台设备上。</p>`;
    showCaption();
    desk.querySelector('fieldset').onchange=e=>{
      stop();level=e.target.value;caption(level);
    };
    if($('earCancel'))$('earCancel').onclick=()=>{level=state.level;practice();};
    $('earBegin').onclick=()=>{
      if(level!==state.level)Object.assign(state,A.defaults(level),{level,advance:false,original:false});
      practice();play(level);
    };
  }
  function count(){
    $('earCount').textContent='已听 '+state.heard.length+' / '+lessons.length;
  }
  function options(values,selected){
    return values.map(([a,b])=>`<option value="${a}" ${a===selected?'selected':''}>${b}</option>`).join('');
  }
  function practice(){
    stop();choosing=false;unit=level;app.classList.remove('is-choosing');film();persist();
    const focus=wordParts(),all=lesson.parts.map((p,i)=>i);
    desk.innerHTML=`
      <div class="ear-top">
        <button id="earLevel">${labels[level]} ${icon('down')}</button>
        <button id="earList">选课 · ${position()} ${icon('down')}</button>
      </div>
      <h2>${level==='sound'?'点一个音，反复听':level==='word'?'听清这个词':'跟着原声读整句'}</h2>
      <div class="ear-tiles ${level==='verse'?'is-full':''}" aria-label="分段听读" dir="ltr">
        ${(level==='verse'?all:focus).map(i=>`<button data-beat="${i}" data-sound="${i}" aria-label="单独听 ${lesson.parts[i][2]}"><b lang="ar-Latn">${lesson.parts[i][2]}</b>${icon('sound')}</button>`).join('')}
      </div>
      <p class="ear-tip">${lesson.tip}</p>
      <div class="ear-config">
        <label>语速<select id="earRate">${options([[.75,'0.75× 慢速'],[1,'1× 原速']],state.rate)}</select></label>
        <label>重复<select id="earTimes">${options([[1,'1 遍'],[3,'3 遍'],[5,'5 遍'],[0,'一直循环']],state.repeat)}</select></label>
      </div>
      <div class="ear-checks">
        <label><input type="checkbox" id="earGap" ${state.gap?'checked':''}>留空跟读</label>
        <label><input type="checkbox" id="earAuto" ${state.advance?'checked':''}>连续听课</label>
        <label><input type="checkbox" id="earShow" ${state.original?'checked':''}>显示原文</label>
      </div>
      <div class="ear-actions"><button class="ear-primary" id="earPlay"></button>
        <button class="ear-extra" id="earJoin">${level==='sound'&&focus.length>1?'连成词听':level==='verse'?'只听重点词':'整句跟读'}</button></div>
      <div class="ear-pager"><button id="earBack" ${index()===0?'disabled':''}>← 上一课</button>
        <span id="earCount"></span><button id="earNext">${index()===lessons.length-1?'回到第一课':'下一课'} →</button></div>`;
    label();count();
    $('earLevel').onclick=choose;
    $('earList').onclick=()=>library(false);
    $('earPlay').onclick=()=>playing&&!preview?stop():play(level);
    $('earJoin').onclick=()=>play(level==='verse'||(level==='sound'&&focus.length>1)?'word':'verse');
    desk.querySelectorAll('[data-sound]').forEach(btn=>btn.onclick=()=>play(Number(btn.dataset.sound)));
    $('earBack').onclick=()=>go(lessons[index()-1],true);
    $('earNext').onclick=()=>go(lessons[(index()+1)%lessons.length],true);
    function update(){
      const restart=playing&&!preview;
      state.rate=Number($('earRate').value);
      state.repeat=Number($('earTimes').value);
      state.gap=$('earGap').checked;
      state.advance=$('earAuto').checked;
      persist();label();
      if(restart)play(unit);
    }
    $('earRate').onchange=$('earGap').onchange=update;
    $('earTimes').onchange=()=>{
      if($('earTimes').value==='0')$('earAuto').checked=false;
      update();
    };
    $('earAuto').onchange=()=>{
      if($('earAuto').checked&&state.repeat===0)$('earTimes').value='3';
      update();
    };
    $('earShow').onchange=()=>{
      state.original=$('earShow').checked;
      $('earOriginal').hidden=!state.original;persist();
      if(state.original)showCaption();
    };
  }
  function go(next,listen){
    if(!next)return;
    lesson=next;practice();
    if(listen)play(level);
  }
  function library(only){
    stop();savedOnly=only;
    lib.innerHTML=`<header><h2 id="earLibTitle">选择听读内容</h2><button id="earClose" aria-label="关闭">×</button></header>
      <label><input type="checkbox" id="earOnly" ${only?'checked':''}> 只看收藏（${state.saved.length}）</label>
      <div id="earRows"></div>`;
    function draw(){
      $('earRows').innerHTML=lessons.map((l,i)=>savedOnly&&!state.saved.includes(l.id)?'':`
        <button data-choice="${i}" ${l.id===lesson.id?'aria-current="true"':''}>
        <span>${String(i+1).padStart(2,'0')}</span><b lang="ar-Latn">${l.focus}</b>
        <span>${l.meaning}</span><small>${state.heard.includes(l.id)?'听过':''}</small></button>`).join('')||'<p>还没有收藏。点视频右上角的书签就能收藏本课。</p>';
    }
    $('earOnly').onchange=e=>{savedOnly=e.target.checked;draw();};
    $('earRows').onclick=e=>{
      const btn=e.target.closest('button');
      if(btn){lib.close();go(lessons[Number(btn.dataset.choice)],true);}
    };
    $('earClose').onclick=()=>lib.close();
    draw();lib.showModal();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&playing)stop();});
  if(choosing)choose();
  else{practice();if(savedOnly)library(true);}
});
