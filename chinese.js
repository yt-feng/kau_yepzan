window.startChinese = function () {
  'use strict';
  const {lang,tr,icon}=window.tiktalk;
  const C=window.LearningCore, P=window.ChinesePractice, goals=window.practiceLabels();
  const c=window.LEARNING_COPY[lang];
  const root=document.getElementById('chineseApp');
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const source=P.catalog(window.CHINESE_CLIPS);
  const params=new URLSearchParams(location.search);
  const topics=tr(['Daily life','Food','Work','Culture','Sounds & words'],['日常生活','美食','工作','文化','发音与词汇'],['الحياة اليومية','الطعام','العمل','الثقافة','الأصوات والكلمات']);
  const topic=id=>topics[P.topics.indexOf(id)];
  const captionName=tr('Subtitles','辅助字幕','الترجمة');
  const captionCopy=['العربية','English','العربية + English',tr('Off','关闭','إيقاف')];
  let storage;
  try {storage=window.localStorage;} catch { /* Optional. */ }
  let state=P.read(storage,lang);
  // A shared link can demonstrate a specific subtitle without overwriting a saved choice.
  let preferred=state.captions;
  let preview=P.captions.includes(params.get('cc'));
  if(preview)state.captions=params.get('cc');
  let review=params.get('mode')==='review', queue=[], index=0, asking=false, dirty=false;
  let lastCue, audio, toastTimer, attempted=false, hintUsed=false;
  const active=()=>queue[index];
  const choice=(values,fn)=>values.map((k,i)=>`<option value="${k}">${fn(k,i)}</option>`).join('');
  const seconds=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const stepLabel=tr('Practice this phrase','练这句话','تدرّب على العبارة');
  const hear=tr('Hear the phrase','听重点句','استمع للعبارة');
  const label=tr('Chinese in Arabic','阿语学中文','تعلّم الصينية بالعربية');
  const line=(l,s)=>`<span dir="${l==='ar'?'rtl':'ltr'}" lang="${l}">${esc(s)}</span>`;
  const subtitle=cue=>P.lines(cue,state.captions).map(([l,s])=>line(l,s)).join('');
  function hint(message) {
    $('zhToast').textContent=message;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('zhToast').textContent='',2400);
  }
  function save() { if(!P.save(storage,preview?{...state,captions:preferred}:state)) $('zhLocal').textContent=c.storageError; }
  root.innerHTML=`
    <header class="zh-heading"><h1>${label}</h1>
      <nav aria-label="${label}">
        <button id="zhFeed">${c.discover}</button>
        <button id="zhReview">${c.review} <span id="zhDue"></span></button>
        <a href="index.html#conversations">${tr('Dialogues','情景对话','المحادثات')} ${icon('arrow')}</a>
      </nav>
    </header>
    <div class="zh-controls">
      <label>${goals.label}<select id="zhFocus">${choice(C.FOCUS,goals.goal)}</select></label>
      <label>${tr('Interest','感兴趣的主题','اهتمامك')}<select id="zhInterest"><option value="">${c.anyTopic}</option>${choice(P.topics,topic)}</select></label>
      <label>${c.levelLabel}<select id="zhLevel">${choice([1,2,3],(v,i)=>c.levels[i])}</select></label>
      <label class="zh-cc">${captionName}<select id="zhCaptions" dir="auto">${choice(P.captions,(_,i)=>captionCopy[i])}</select></label>
    </div>
    <div class="zh-layout">
      <section id="zhStage" aria-label="${c.discover}">
        <div class="zh-film">
          <video id="zhFilm" playsinline controls preload="metadata" dir="ltr"></video>
          <div class="zh-shortcuts">
            <button data-do="test">${icon('check')}${tr('Quiz','小测','اختبار')}</button>
            <button data-do="hear">${icon('sound')}${tr('Listen','听重点','استمع')}</button>
            <button data-do="next">${icon('arrow')}${tr('Next','下一条','التالي')}</button>
          </div>
          <div id="zhCaptionsLive" dir="auto"></div>
          <p id="zhError" role="status" hidden>${c.unavailable} <button data-do="retry">${c.reload}</button></p>
        </div>
        <div class="zh-page">
          <button data-do="prev" aria-label="${c.previous}" title="${c.previous} (↑)">${icon('back')}</button>
          <bdi id="zhPosition" dir="ltr"></bdi>
          <button data-do="next" aria-label="${c.next}" title="${c.next} (↓)">${icon('arrow')}</button>
        </div>
      </section>
      <section id="zhPractice"></section>
      <aside id="zhShelf">
        <div class="zh-library"><h2>${tr('For you','为你推荐','مقترحات لك')}</h2><span id="zhCount"></span></div>
        <label class="zh-filter"><input type="checkbox" id="zhSaved"> ${c.savedOnly}</label>
        <div id="zhList"></div>
      </aside>
    </div>
    <div class="zh-bottom"><span id="zhProgress"></span><span id="zhLocal">${c.storage}</span></div>
    <div id="zhToast" role="status"></div>`;
  const film=$('zhFilm'), panel=$('zhPractice'), cap=$('zhCaptionsLive');
  function sync() {
    $('zhFocus').value=state.focus;
    $('zhInterest').value=state.topics.length===1 ? state.topics[0] : '';
    $('zhLevel').value=state.level;
    $('zhCaptions').value=state.captions;
  }
  let dueTimer;
  function updateProgress() {
    clearTimeout(dueTimer);
    const now=Date.now();
    const upcoming=Object.values(state.answers).map(a=>a?.dueAt).filter(at=>at>now);
    if(upcoming.length)dueTimer=setTimeout(()=>{
      if(review && !active())start(true);
      else updateProgress();
    },Math.min(86400000,Math.min(...upcoming)-now+50));
    $('zhDue').textContent=C.review(source,state).length || '';
    const m=C.metrics(source,state);
    $('zhProgress').innerHTML=`<bdi dir="ltr">${m.recognized} / ${source.length}</bdi> ${c.recognized} · ${m.saved} ${c.saved} · ${tr('Recalled on a later day','隔天复习答对','تذكّرتها في يوم لاحق')} ${m.recalled}`;
  }
  function updateCaptions(force=false) {
    const item=active();
    if(!item || asking) return;
    const cue=P.cueAt(item,film.currentTime);
    if(!force && cue===lastCue) return;
    cap.innerHTML=subtitle(cue);
    cap.hidden=state.captions==='off';
    lastCue=cue;
    panel.querySelectorAll('[data-seek]').forEach(b=>b.classList.toggle('at-cue',Number(b.dataset.seek)===cue?.[0]));
  }
  // Keep captions outside the image so they don't cover the creator's own text.
  // A native text track takes over in the system fullscreen player.
  let track;
  function nativeCaptions() {
    if(!film.addTextTrack || !window.VTTCue || review || !active())return;
    if(!track)track=film.addTextTrack('subtitles',captionName);
    track.mode='hidden';
    for (const cue of Array.from(track.cues||[])) track.removeCue(cue);
    for (const cue of active().cues) {
      const text=P.lines(cue,state.captions).map(([,s])=>s).join('\n');
      if(text)track.addCue(new VTTCue(cue[0],cue[1],text));
    }
    if(document.fullscreenElement===film||film.webkitDisplayingFullscreen) track.mode='showing';
  }
  film.addEventListener('webkitbeginfullscreen',()=>{if(track)track.mode='showing';});
  film.addEventListener('webkitendfullscreen',()=>{if(track)track.mode='hidden';});
  document.addEventListener('fullscreenchange',()=>{
    if(track)track.mode=document.fullscreenElement===film?'showing':'hidden';
  });
  function stop() { film.pause();audio?.pause(); }
  film.onplay=()=>{
    audio?.pause();
    const filmBox=$('zhStage').getBoundingClientRect();
    if(filmBox.bottom>innerHeight || filmBox.top<0) $('zhStage').scrollIntoView({block:'start'});
  };
  film.ontimeupdate=()=>{
    updateCaptions();
    if(!asking && active() && !document.hidden && !film.paused && film.currentTime>film.duration*.8 && !state.completed[active().id]){
      state.completed[active().id]={at:Date.now(),date:C.day()};
      dirty=true;
      save();
    }
  };
  film.onseeked=()=>updateCaptions(true);
  film.onloadedmetadata=()=>{nativeCaptions();updateCaptions(true);};
  film.onerror=()=>{if(film.hasAttribute('src'))$('zhError').hidden=false;};
  function hearPhrase() {
    stop();
    const take=new Audio('assets/chinese/'+active().id+'.mp3');
    audio=take;
    take.play().catch(()=>{if(audio===take)hint(c.unavailable);});
  }
  function renderList() {
    const items=queue.filter(item=>!$('zhSaved').checked || state.favorites[item.id]);
    $('zhCount').textContent=items.length+' / '+source.length;
    const list=$('zhList');
    list.innerHTML=items.map(item=>`
      <button data-video="${item.id}" aria-current="${item===active()}">
        <img loading="lazy" src="assets/chinese/${item.id}.jpg" width="42" height="54" alt="">
        <span><strong lang="zh" dir="ltr">${esc(item.zh)}</strong><small>${topic(item.topic)} · ${c.levels[item.level-1]}</small></span>
        <small dir="ltr">${state.answers[item.id]?.correct?'✓ ':''}${seconds(item.seconds)}</small>
      </button>`).join('') || `<p>${c.noMatch}</p>`;
    const btn=list.querySelector('[aria-current=true]');
    if(btn && btn.offsetWidth) {
      const pos=btn.getBoundingClientRect(), rect=list.getBoundingClientRect();
      if(pos.top<rect.top || pos.bottom>rect.bottom) list.scrollTop+=pos.top-rect.top;
    }
  }
  function notes() {
    const item=active();
    const liked=!!state.likes[item.id], saved=!!state.favorites[item.id];
    const translation=state.captions==='both'?line('en',item.en)+line('ar',item.ar):
      state.captions==='off'?'':line(state.captions,item[state.captions]);
    panel.innerHTML=`<div class="zh-why">${goals.reason(item,state,topic)}</div>
      <div class="zh-word"><h2 lang="zh" dir="ltr">${esc(item.zh)}</h2>
      <button data-do="save" title="${saved?c.savedButton:c.save}" aria-label="${saved?c.savedButton:c.save}" aria-pressed="${saved}">${icon('bookmark')}</button></div>
      <div class="zh-pinyin"><button data-do="pinyin" aria-pressed="${state.pinyin}">${tr('Pinyin','拼音','بينين')}</button>${state.pinyin?line('zh-Latn',item.pinyin):''}</div>
      <div class="zh-translation">${translation}</div>
      <div class="zh-actions"><button class="button button-primary" data-do="test">${stepLabel} ${icon('arrow')}</button>
        <button class="button button-secondary" data-do="hear">${icon('sound')} ${hear}</button></div>
      <div class="zh-by"><a href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">${esc(item.creator)} ↗</bdi></a>
        <span>${tr('Arabic + Mandarin','阿语 + 中文原声','العربية والصينية')}</span></div>
      <div class="zh-tune">
        <button data-do="like" aria-pressed="${liked}">${liked?'✓':'+'} ${c.like}</button>
        <button data-do="less">− ${c.less}</button>
      </div>
      <details id="zhScript"><summary>${tr('Follow along','逐句听','استمع جملة بجملة')}</summary>
        <div>${item.cues.map(cue=>`<button data-seek="${cue[0]}"><bdi dir="ltr">${seconds(cue[0])}</bdi><span>${state.captions==='off'?line('zh',cue[2]):subtitle(cue)}</span></button>`).join('')}</div>
      </details>
      <small class="zh-burned">${tr('These are study subtitles. Text in the original video stays visible.','可切换的是教学字幕，原视频画面中的文字会保留。','يمكن تغيير ترجمة الدرس. تبقى الكتابة الموجودة داخل الفيديو الأصلي ظاهرة.')}</small>`;
  }
  function quiz() {
    stop();
    asking=true;
    attempted=hintUsed=false;
    root.classList.add('zh-testing');
    const item=active();
    const focus=state.focus==='balanced' ? item.skills[0] : state.focus;
    const listening=focus==='listening';
    const vocabulary=focus==='vocabulary' && !review;
    const gloss=lang==='zh'?'en':lang;
    let prompt=tr(...item.situation);
    if(listening)prompt=tr('Which phrase do you hear?','你听到了哪一句？','أي عبارة تسمع؟');
    else if(vocabulary)prompt=tr('How do you say this in Chinese?','用中文怎么说？','كيف تقول هذا بالصينية؟');
    panel.innerHTML=`<div class="zh-why">${review?c.review:c.checkTitle} · <bdi dir="ltr">${index+1} / ${queue.length}</bdi></div>
      <h2 class="zh-prompt" tabindex="-1">${esc(prompt)}</h2>
      ${vocabulary?`<p class="zh-meaning">${line(gloss,item[gloss])}</p>`:''}
      ${listening?`<button data-do="hear" class="text-link">${icon('sound')} ${hear}</button>`:''}
      <div class="zh-pinyin"><button data-do="quiz-pinyin" aria-pressed="${!review && state.pinyin}">${tr('Pinyin','拼音','بينين')}</button></div>
      <div class="zh-answers">${C.questionChoices(item).map(({index:i,text})=>`<button data-answer="${i}" dir="ltr" lang="zh">${esc(text)}<small lang="zh-Latn" ${!review && state.pinyin?'':'hidden'}>${esc(item.readings[i])}</small></button>`).join('')}</div>
      <div id="zhResult" role="status"></div>
      <div class="zh-actions"><button data-do="next" class="button button-primary" hidden>${index===queue.length-1?c.recallFinish:review?c.recallNext:c.next} ${icon('arrow')}</button>
      <button class="text-link" data-do="watch">${c.watchAgain}</button></div>`;
    panel.querySelector('h2').focus({preventScroll:true});
    if(listening)hearPhrase();
  }
  function answer(b) {
    const item=active();
    if (!asking || b.disabled) return;
    const {correct}=C.answer(state,item,b.dataset.answer,Date.now(),review && !attempted && !hintUsed);
    b.disabled=true;
    b.classList.add(correct?'zh-right':'zh-wrong');
    if(correct) {
      if(attempted||hintUsed) {
        const record=state.answers[item.id];
        record.reviews=0;
        record.dueAt=Math.min(record.dueAt,record.at+600000);
      }
      for(const btn of panel.querySelectorAll('[data-answer]')) btn.disabled=true;
      $('zhResult').innerHTML=`<b>${c.correct}</b> ${line('zh-Latn',item.pinyin)} ${line(lang==='ar'?'ar':'en',lang==='ar'?item.ar:item.en)}`;
      if(attempted||hintUsed)$('zhResult').append(' '+tr('Review again in 10 minutes.','10 分钟后可以再复习。','راجع العبارة بعد عشر دقائق.'));
      const next=panel.querySelector('[data-do=next]');
      next.hidden=false;
      next.focus({preventScroll:true});
      window.Journey.award('zh',item.id);
    } else {
      attempted=true;
      $('zhResult').textContent=c.retry;
    }
    dirty=true;
    save();
    updateProgress();
  }
  function show(n) {
    stop();
    index=n;
    const item=active();
    asking=false;
    root.classList.remove('zh-testing');
    root.classList.toggle('zh-review',review);
    $('zhReview').setAttribute('aria-pressed',String(review));
    $('zhFeed').setAttribute('aria-pressed',String(!review));
    $('zhStage').hidden=$('zhShelf').hidden=review;
    if(review)params.set('mode','review');else params.delete('mode');
    const suffix=(params.size?'?'+params:'')+(item?'#'+item.id:'');
    history.replaceState(null,'',location.pathname+suffix);
    updateProgress();
    if(!item){
      panel.innerHTML=`<h2 class="zh-prompt">${c.reviewEmpty}</h2><p>${c.reviewLead}</p><button class="button button-primary" data-do="watch">${c.back}</button>`;
      return;
    }
    if(review){quiz();return;}
    $('zhPosition').textContent=(index+1)+' / '+queue.length;
    $('zhStage').querySelector('[data-do=prev]').disabled=index===0;
    for(const button of $('zhStage').querySelectorAll('[data-do=next]')) button.disabled=index===queue.length-1;
    state.activeId=item.id;
    save();
    notes();
    $('zhError').hidden=true;
    film.poster='assets/chinese/'+item.id+'.jpg';
    film.src='assets/chinese/'+item.id+'.mp4';
    film.setAttribute('aria-label',item.zh+' · '+item.creator);
    cap.hidden=state.captions==='off';
    cap.innerHTML=subtitle(item.cues[0]);
    lastCue=null;
    renderList();
  }
  function start(mode,id) {
    review=mode;
    dirty=false;
    queue=review?C.review(source,state):C.rank(source,state);
    show(Math.max(0,queue.findIndex(i=>i.id===id)));
  }
  function step(delta,play=false) {
    const n=index+delta;
    if(n<0)return;
    if(n>=queue.length){start(false);return;}
    if(!review && delta>0 && dirty) {
      const seen=queue.slice(0,index+1);
      queue=[...seen,...C.rank(source,state).filter(i=>!seen.includes(i))];
      dirty=false;
    }
    show(n);
    if(play&&!review)film.play().catch(()=>{});
  }
  function reveal() {
    const target=asking?panel:$('zhStage');
    if(target.getBoundingClientRect().top<0 || target.getBoundingClientRect().top>innerHeight*.55) target.scrollIntoView({block:'start'});
  }
  $('zhFeed').onclick=()=>start(false);
  $('zhReview').onclick=()=>start(true);
  $('zhSaved').onchange=renderList;
  for(const key of ['zhFocus','zhInterest','zhLevel']){
    $(key).onchange=()=>{
      state.focus=$('zhFocus').value;
      state.topics=$('zhInterest').value?[$('zhInterest').value]:P.topics.slice();
      if(Number($('zhLevel').value)!==state.level)state.levelSetAt=Date.now();
      state.level=Number($('zhLevel').value);
      save();
      start(false);
      hint(c.tuned);
    };
  }
  $('zhCaptions').onchange=()=>{
    preview=false;
    params.delete('cc');
    const url=new URL(location.href);
    url.searchParams.delete('cc');
    history.replaceState(null,'',url);
    state.captions=$('zhCaptions').value;
    save();
    if(!review&&!asking) {
      const open=$('zhScript').open;
      notes();
      $('zhScript').open=open;
      updateCaptions(true);
      nativeCaptions();
    }
  };
  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.video){show(queue.findIndex(i=>i.id===b.dataset.video));reveal();return;}
    if(b.hasAttribute('data-seek')){
      film.currentTime=Number(b.dataset.seek);
      film.play().catch(()=>hint(c.unavailable));
      reveal();
      return;
    }
    if(b.hasAttribute('data-answer')){answer(b);return;}
    const item=active(), action=b.dataset.do;
    if(!action)return;
    if(action==='next'||action==='prev'){step(action==='next'?1:-1,!film.paused);reveal();return;}
    if(action==='watch'){start(false,item?.id);reveal();return;}
    if(!item)return;
    if(action==='test'){quiz();reveal();}
    if(action==='quiz-pinyin'){
      const show=b.getAttribute('aria-pressed')!=='true';
      if(show && review)hintUsed=true;
      b.setAttribute('aria-pressed',String(show));
      for(const reading of panel.querySelectorAll('.zh-answers small'))reading.hidden=!show;
      if(!review){state.pinyin=show;save();}
    }
    if(action==='hear')hearPhrase();
    if(action==='retry'){film.load();$('zhError').hidden=true;}
    if(action==='save'||action==='like'||action==='pinyin') {
      if(action==='pinyin') state.pinyin=!state.pinyin;
      else {
        const map=action==='like'?state.likes:state.favorites;
        if(map[item.id])delete map[item.id];else map[item.id]={at:Date.now()};
        if(action==='like'){dirty=true;delete state.feedback[item.id];hint(c.tuned);}
        else if(map[item.id])hint(c.reviewLater);
      }
      save(); notes(); updateProgress();renderList();
      panel.querySelector('[data-do='+action+']').focus({preventScroll:true});
      updateCaptions(true);
    }
    if(action==='less'){
      delete state.likes[item.id];
      state.feedback[item.id]='less';
      dirty=true;
      save();step(1);hint(c.tuned);reveal();
    }
  });
  const pageStep=C.createWheelPager();
  $('zhStage').addEventListener('wheel',e=>{
    if(asking||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!e.cancelable||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    const d=pageStep(e.deltaY*(e.deltaMode?16:1),e.timeStamp,index,queue.length);
    if(d===null)return;
    e.preventDefault();
    if(d)step(d,!film.paused);
  },{passive:false});
  let touch;
  film.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null;},{passive:true});
  film.addEventListener('touchend',e=>{
    if(!touch || document.fullscreenElement || touch.clientY>film.getBoundingClientRect().bottom-58)return;
    const dy=touch.clientY-e.changedTouches[0].clientY,dx=touch.clientX-e.changedTouches[0].clientX;
    if(Math.abs(dy)>Math.max(62,Math.abs(dx)*1.5) && index+Math.sign(dy)>=0 && index+Math.sign(dy)<queue.length){
      step(Math.sign(dy),!film.paused);
    }
    touch=null;
  });
  document.addEventListener('keydown',e=>{
    if(asking||review||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||
      document.querySelector('dialog[open]')||e.target.closest?.('select,input,textarea,video'))return;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      if(!e.repeat && (e.key==='ArrowUp'||index+1<queue.length))step(e.key==='ArrowUp'?-1:1,!film.paused);
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',e=>{
    if(e.persisted&&storage){
      state=P.read(storage,lang);
      preferred=state.captions;
      if(preview)state.captions=params.get('cc');
      sync();start(review,location.hash.slice(1));
    }
  });
  sync();
  start(review,location.hash.slice(1)||(!review&&!state.answers[state.activeId]?.correct?state.activeId:null));
};
