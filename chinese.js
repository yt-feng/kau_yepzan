window.startChinese = function (firstLesson) {
  'use strict';
  if(window.TikWelcome?.hold(window.startChinese))return;
  const {lang,tr,icon}=window.tiktalk;
  const C=window.LearningCore, P=window.ChinesePractice, goals=window.practiceLabels();
  const c=window.LEARNING_COPY[lang];
  const root=document.getElementById('chineseApp');
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const params=new URLSearchParams(location.search);
  const topics=tr(['Daily life','Food','Work','Culture','Sounds & words'],['日常生活','美食','工作','文化','发音与词汇'],['الحياة اليومية','الطعام','العمل','الثقافة','الأصوات والكلمات']);
  const topic=id=>topics[P.topics.indexOf(id)];
  const captionName=tr('Subtitles','辅助字幕','الترجمة');
  const captionCopy={ar:'中文 + العربية',en:'中文 + English',both:'中文 + العربية + English',zh:'中文',off:tr('Off','关闭','إيقاف')};
  const teaching=tr('Explained in','讲解语言','لغة الشرح');
  const language=tr('Interface','界面语言','لغة الواجهة');
  const names={ar:'العربية',en:'English',zh:'中文'};
  const pinyin=tr('Pinyin','拼音','بينين');
  const label=tr('Learn Chinese','学中文','تعلّم الصينية');
  const browse=tr('Library','选片','المكتبة');
  const hear=tr('Hear the phrase','听重点句','استمع للعبارة');
  const loopText=tr('Repeat phrase','循环听','كرّر العبارة');
  const replay=tr('Replay','重播','إعادة');
  const practice=tr('Practice','练一练','تدرّب');
  const follow=tr('Line by line','逐句听','جملة بجملة');
  const showPrefs=tr('Lesson settings','课程设置','إعدادات الدروس');
  const full=tr('Full screen','全屏','ملء الشاشة');
  const glyph={
    mute:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6"/>',
    rewind:'<path d="M4 4v6h6M4 10a8 8 0 1 1 .8 6"/>',
    expand:'<path d="M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
    tune:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
    loop:'<path d="M3 11V9a3 3 0 0 1 3-3h13l-3-3m3 3-3 3M21 13v2a3 3 0 0 1-3 3H5l3 3m-3-3 3-3"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>'
  };
  const symbol=name=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${glyph[name]}</svg>`;
  const choice=(values,fn)=>values.map((k,i)=>`<option value="${k}">${fn(k,i)}</option>`).join('');
  const seconds=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const line=(l,s)=>`<span dir="${l==='ar'?'rtl':'ltr'}" lang="${l}">${esc(s)}</span>`;
  const subtitle=cue=>P.lines(cue,state.captions).map(([l,s])=>line(l,s)).join('');
  const media=(item,ext)=>'assets/chinese/'+item.id+'.'+ext;
  let storage;
  try {storage=window.localStorage;} catch { /* Optional. */ }
  let teach=P.resolve(storage,lang,params,location.hash.slice(1));
  let source=P.items(teach), state=P.read(storage,lang,teach);
  if(firstLesson){
    state.level=window.TikLearner.levels.indexOf(firstLesson.profile.level)+1;
    state.onboarded=true;
    state.captions=teach;
    document.dispatchEvent(new CustomEvent('chinesetrackchange',{detail:{teach}}));
  }
  const sessions=new Map();
  P.remember(storage,teach);
  // A shared caption preview does not overwrite the viewer's saved preference.
  let preferred=state.captions, preview=P.captions.includes(params.get('cc'));
  if(preview)state.captions=params.get('cc');
  const freshPrefs=C.FOCUS.includes(params.get('focus'))||P.topics.includes(params.get('topic'));
  if(C.FOCUS.includes(params.get('focus')))state.focus=params.get('focus');
  if(P.topics.includes(params.get('topic')))state.topics=[params.get('topic')];
  params.delete('focus');params.delete('topic');
  let review=params.get('mode')==='review', queue=[], index=0, asking=false, dirty=false;
  let lastCue, audio, toastTimer, attempted=false, hintUsed=false, track, dueTimer;
  let looping=false, videoId='', priorFeed=null, playRequest=0;
  let resumePoint=history.state?.zhQueue?.active===location.hash.slice(1)?history.state.zhQueue:null;
  const active=()=>queue[index];
  function hint(message) {
    $('zhToast').textContent=message;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('zhToast').textContent='',2200);
  }
  function save() {
    if(!P.save(storage,preview?{...state,captions:preferred}:state,teach)) $('zhLocal').textContent=c.storageError;
  }

  root.innerHTML=`
    <header class="zh-heading">
      <h1>${label}</h1>
      <div class="zh-teaching" role="group" aria-label="${teaching}">
        <span>${teaching}</span>
        <div dir="ltr">
          <button data-teach="en" lang="en">English</button>
          <button data-teach="ar" lang="ar" dir="rtl">العربية</button>
        </div>
      </div>
      <nav aria-label="${label}">
        <button id="zhFeed">${c.discover}</button>
        <button id="zhReview">${c.review}<span id="zhDue"></span></button>
        <button data-do="library" aria-label="${browse}" title="${browse}">${symbol('list')}<span>${browse}</span></button>
        <button data-do="prefs" aria-label="${showPrefs}" title="${showPrefs}">${symbol('tune')}<span>${showPrefs}</span></button>
      </nav>
    </header>
    <div class="zh-layout">
      <section id="zhStage" aria-label="${c.discover}">
        <div class="zh-film">
          <div class="zh-picture">
            <img id="zhBackdrop" alt="" aria-hidden="true">
            <video id="zhFilm" playsinline muted preload="auto" dir="ltr"></video>
            <button id="zhToggle" data-do="play" aria-label="${c.play}" tabindex="-1"></button>
            <div class="zh-top">
              <button id="zhSound" data-do="mute"></button>
              <label class="zh-caption-switch"><bdi id="zhCC" dir="ltr"></bdi>${icon('down')}
                <select id="zhCaptions" dir="ltr" aria-label="${captionName}">${choice(P.captions,k=>captionCopy[k])}</select>
              </label>
            </div>
            <div class="zh-player" dir="ltr">
              <button data-do="play" id="zhPlay"></button>
              <input id="zhTime" type="range" min="0" value="0" step="0.01" aria-label="${c.seek}">
              <bdi id="zhClock"></bdi>
              <button id="zhSpeed" data-do="speed" title="${c.speed}"></button>
              <button data-do="full" id="zhFull" aria-label="${full}">${symbol('expand')}</button>
            </div>
            <button id="zhVideoTest" class="button button-primary" data-do="practice-now" hidden>${practice} ${icon('arrow')}</button>
            <div id="zhError" hidden>
              <p role="status">${c.unavailable}</p>
              <button data-do="retry">${symbol('rewind')} ${c.reload}</button>
              <button data-do="practice-now">${tr('Practice without video','继续无视频练习','تدرّب من دون فيديو')}</button>
            </div>
          </div>
          <div id="zhCaptionsLive" dir="auto"></div>
        </div>
        <div class="zh-page">
          <button data-do="prev" aria-label="${c.previous}" title="${c.previous} (↑)">${icon('down')}</button>
          <bdi id="zhPosition" dir="ltr"></bdi>
          <button data-do="next" aria-label="${c.next}" title="${c.next} (↓)">${icon('down')}</button>
        </div>
      </section>
      <section id="zhPractice"></section>
    </div>
    <div class="zh-bottom"><a href="index.html#conversations">${icon('book')}${tr('Practice a dialogue','练情景对话','تدرّب على محادثة')} ${icon('arrow')}</a>
      <span id="zhProgress"></span><small id="zhLocal">${c.storage}</small></div>
    <dialog id="zhPrefs" aria-labelledby="zhPrefTitle">
      <header><h2 id="zhPrefTitle">${showPrefs}</h2><button data-do="close" aria-label="${c.close}">${symbol('close')}</button></header>
      <p>${tr('Each teaching language has its own goals, saved clips and reviews. Your subtitle choice applies to both.',
        '英语讲解和阿语讲解分别保存目标、收藏和复习记录。字幕偏好在两门课间通用。',
        'لكل لغة شرح أهداف ومقاطع محفوظة ومراجعات مستقلة. ينطبق اختيار الترجمة على الدورتين.')}</p>
      <div class="zh-pref-grid">
      <label>${teaching}<select id="zhPrefTeach" dir="auto">${choice(['en','ar'],k=>names[k])}</select></label>
      <label>${language}<select id="zhPrefLocale" dir="auto">${choice(['en','ar','zh'],k=>names[k])}</select></label>
      <label class="zh-pref-wide">${captionName}<select id="zhPrefCaptions" dir="ltr">${choice(P.captions,k=>captionCopy[k])}</select></label>
      <p class="zh-pref-wide" id="zhProfile"></p>
      <label>${goals.label}<select id="zhFocus">${choice(C.FOCUS,goals.goal)}</select></label>
      <label>${tr('Interest','感兴趣的主题','اهتمامك')}<select id="zhInterest"><option value="">${c.anyTopic}</option>${choice(P.topics,topic)}</select></label>
      <label class="zh-pref-wide">${c.levelLabel}<select id="zhLevel">${choice([1,2,3],(v,i)=>c.levels[i])}</select></label>
      </div>
      <button data-do="apply" class="button button-primary">${tr('Save settings','保存设置','حفظ الإعدادات')} ${icon('arrow')}</button>
    </dialog>
    <dialog id="zhShelf" aria-labelledby="zhLibraryTitle">
      <header><h2 id="zhLibraryTitle">${c.library}</h2><button data-do="close" aria-label="${c.close}">${symbol('close')}</button></header>
      <input id="zhFind" type="search" dir="auto" aria-label="${c.search}" placeholder="${tr('Search Chinese, pinyin, English or Arabic','搜索中文、拼音、英语或阿语','ابحث بالصينية أو البينين أو الإنجليزية أو العربية')}">
      <div class="zh-filter"><label><input type="checkbox" id="zhSaved"> ${c.savedOnly}</label><bdi id="zhCount" dir="ltr"></bdi></div>
      <div id="zhList"></div>
    </dialog>
    <div id="zhToast" role="status"></div>`;
  const film=$('zhFilm'), panel=$('zhPractice'), cap=$('zhCaptionsLive'), slider=$('zhTime');
  const prefs=$('zhPrefs'), shelf=$('zhShelf');
  $('zhFull').hidden=!film.requestFullscreen&&!film.webkitEnterFullscreen;
  function courseName(track) {
    return track==='en'?tr('Chinese in English','英语讲解中文','الصينية بالإنجليزية'):tr('Chinese in Arabic','阿语讲解中文','الصينية بالعربية');
  }
  function courseState(track){
    return track===teach?state:sessions.get(track)?.state||P.read(storage,lang,track);
  }
  function syncGoals(track) {
    const profile=courseState(track);
    $('zhProfile').textContent=courseName(track);
    $('zhFocus').value=profile.focus;
    $('zhInterest').value=profile.topics.length===1 ? profile.topics[0] : '';
    $('zhLevel').value=profile.level;
  }
  function sync() {
    root.dataset.teaching=teach;
    for(const choice of root.querySelectorAll('[data-teach]'))choice.setAttribute('aria-pressed',String(choice.dataset.teach===teach));
    $('zhStage').setAttribute('aria-label',courseName(teach));
    $('zhLibraryTitle').textContent=courseName(teach);
    $('zhPrefTeach').value=teach;
    $('zhPrefLocale').value=lang;
    $('zhPrefCaptions').value=state.captions;
    syncGoals(teach);
    $('zhCaptions').value=state.captions;
    $('zhCC').textContent=({ar:'CC · AR',en:'CC · EN',both:'CC · AR/EN',zh:'CC · 中文',off:'CC'})[state.captions];
    $('zhCC').classList.toggle('cc-off',state.captions==='off');
    $('zhCaptions').title=captionName;
    $('zhSpeed').textContent=state.rate+'×';
    $('zhSpeed').setAttribute('aria-label',c.speed+' '+state.rate+'×');
  }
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
    $('zhProgress').innerHTML=`<strong>${courseName(teach)}</strong> · <bdi dir="ltr">${m.recognized} / ${source.length}</bdi> ${c.recognized} · ${m.saved} ${c.saved} · ${tr('Recalled on a later day','隔天复习答对','تذكّرتها في يوم لاحق')} ${m.recalled}`;
  }
  function updateCaptions(force=false) {
    const item=active();
    if(!item || asking || review) return;
    const cue=P.cueAt(item,film.currentTime);
    if(!force && cue===lastCue) return;
    cap.innerHTML=subtitle(cue);
    cap.hidden=state.captions==='off';
    lastCue=cue;
    panel.querySelectorAll('[data-seek]').forEach(b=>b.classList.toggle('at-cue',Number(b.dataset.seek)===cue?.[0]));
  }
  // Text below the portrait never covers the original captions. Use a native
  // track when the player leaves the page for the system full-screen view.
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
  function fullscreen(on) {
    film.controls=on;
    if(track)track.mode=on?'showing':'hidden';
  }
  film.addEventListener('webkitbeginfullscreen',()=>fullscreen(true));
  film.addEventListener('webkitendfullscreen',()=>fullscreen(false));
  document.addEventListener('fullscreenchange',()=>fullscreen(document.fullscreenElement===film));
  function showControls() {
    const action=film.ended?replay:film.paused?c.play:c.pause;
    const mark=film.ended?symbol('rewind'):film.paused?icon('play'):symbol('pause');
    $('zhToggle').innerHTML=film.paused?`<span>${mark}</span>`:'';
    $('zhPlay').innerHTML=mark;
    for(const id of ['zhToggle','zhPlay'])$(id).setAttribute('aria-label',action);
    $('zhSound').setAttribute('aria-label',film.muted?c.mute:c.sound);
    $('zhSound').innerHTML=film.muted?symbol('mute')+c.mute:icon('sound');
  }
  function stopAudio() {
    audio?.pause();
    audio=null;looping=false;
    panel.querySelector('[data-do=loop]')?.setAttribute('aria-pressed','false');
    panel.querySelector('[data-do=hear]')?.classList.remove('is-playing');
  }
  function stop() { ++playRequest;film.pause();stopAudio(); }
  async function play() {
    if(asking||review||document.hidden||document.querySelector('dialog[open]'))return;
    const key=++playRequest;
    stopAudio();
    try { await film.play(); }
    catch(err) {
      if(key!==playRequest)return;
      // Autoplay may be restricted on a new visit, even after a previous unmute.
      if(err.name==='NotAllowedError'&&!film.muted) {
        film.muted=true;
        try {await film.play();}catch { /* The tap target stays available. */ }
      }
    }
    if(key===playRequest)showControls();
  }
  function seek(t) {
    film.currentTime=t;
    updateCaptions(true);
  }
  function updateTime() {
    const time=film.currentTime;
    const duration=Number.isFinite(film.duration)?film.duration:active()?.seconds||1;
    slider.max=duration;slider.value=time;
    slider.style.setProperty('--elapsed',100*time/duration+'%');
    slider.setAttribute('aria-valuetext',seconds(time)+' / '+seconds(duration));
    $('zhClock').textContent=seconds(time)+' / '+seconds(duration);
  }
  slider.oninput=()=>seek(Number(slider.value));
  film.onplay=()=>{stopAudio();showControls();};
  film.onpause=film.onvolumechange=showControls;
  film.onended=()=>{showControls();$('zhVideoTest').hidden=false;};
  film.onplaying=()=>{$('zhVideoTest').hidden=$('zhError').hidden=true;};
  film.onseeking=()=>{$('zhVideoTest').hidden=true;};
  film.ontimeupdate=()=>{
    if(asking||review||!active())return;
    updateTime();updateCaptions();
    if(!document.hidden&&!state.completed[active().id]&&C.watched(film)){
      state.completed[active().id]={at:Date.now(),date:C.day()};
      dirty=true;
      save();
    }
  };
  film.onseeked=()=>{updateTime();updateCaptions(true);};
  film.onloadedmetadata=()=>{
    film.playbackRate=state.rate;
    if(resumePoint?.active===videoId && Number.isFinite(resumePoint.at) && resumePoint.at>0 && resumePoint.at<film.duration-1) {
      film.currentTime=resumePoint.at;
    }
    resumePoint=null;
    nativeCaptions();updateTime();updateCaptions(true);
  };
  film.onerror=()=>{
    if(!film.hasAttribute('src'))return;
    $('zhVideoTest').hidden=true;
    $('zhError').hidden=false;
    showControls();
  };
  function hearPhrase(repeat=false) {
    const cancel=repeat&&looping;
    stop();
    if(cancel)return;
    const take=new Audio(media(active(),'mp3'));
    audio=take;looping=repeat;
    take.playbackRate=state.rate;
    take.loop=repeat;
    panel.querySelector('[data-do=loop]')?.setAttribute('aria-pressed',String(repeat));
    panel.querySelector('[data-do=hear]')?.classList.add('is-playing');
    function readAlong(){
      if(audio===take&&!document.hidden&&!asking&&!review)$('zhReadAlong').hidden=false;
    }
    if(repeat)take.ontimeupdate=()=>{
      if(C.watched(take)){readAlong();take.ontimeupdate=null;}
    };
    take.onended=()=>{readAlong();if(audio===take)stopAudio();};
    take.play().catch(()=>{if(audio===take){stopAudio();hint(c.sampleError);}});
  }
  function renderList() {
    const items=(review?C.rank(source,state):queue).filter(item=>(!$('zhSaved').checked || state.favorites[item.id]) && P.matches(item,$('zhFind').value));
    $('zhCount').textContent=items.length+' / '+source.length;
    const list=$('zhList');
    const translated=state.captions==='en'||state.captions==='ar'?state.captions:teach;
    const empty=$('zhSaved').checked && !Object.keys(state.favorites).length
      ?tr('Use the bookmark to save a phrase for review.','点句子旁的收藏按钮，方便以后复习。','احفظ العبارة باستخدام رمز الإشارة المرجعية لتراجعها لاحقًا.')
      :c.noMatch;
    list.innerHTML=items.map(item=>`
      <button data-video="${item.id}" aria-current="${item===active()}">
        <img loading="lazy" src="${media(item,'jpg')}" width="42" height="54" alt="">
        <span><strong lang="zh" dir="ltr">${esc(item.zh)}</strong>
          <small>${line(translated,item[translated])}</small>
          <small>${topic(item.topic)} · ${c.levels[item.level-1]}</small></span>
        <small dir="ltr">${state.answers[item.id]?.correct?'✓ ':''}${seconds(item.seconds)}</small>
      </button>`).join('') || `<p>${empty}</p><button class="text-link" data-do="clear">${c.clear}</button>`;
    const btn=list.querySelector('[aria-current=true]');
    if(btn && btn.offsetWidth) {
      const pos=btn.getBoundingClientRect(), rect=list.getBoundingClientRect();
      if(pos.top<rect.top || pos.bottom>rect.bottom) list.scrollTop+=pos.top-rect.top;
    }
  }
  function notes() {
    const item=active();
    const liked=!!state.likes[item.id], saved=!!state.favorites[item.id];
    const rating=state.shadowing[item.id]?.ok;
    const translation=state.captions==='both'?line('en',item.en)+line('ar',item.ar):
      state.captions==='off'||state.captions==='zh'?'':line(state.captions,item[state.captions]);
    const expanded=$('zhScript')?.open;
    panel.innerHTML=`<div class="zh-why">${topic(item.topic)} · ${c.levels[item.level-1]}</div>
      <div class="zh-summary"><div>
      <div class="zh-word"><h2 lang="zh" dir="ltr" class="${item.zh.length>=6?'zh-long':''}">${esc(item.zh)}</h2>
      <button data-do="hear" class="zh-say" aria-label="${hear}" title="${hear}">${icon('sound')}</button>
      <button data-do="save" title="${saved?c.savedButton:c.save}" aria-label="${saved?c.savedButton:c.save}" aria-pressed="${saved}">${icon('bookmark')}</button></div>
      <div class="zh-pinyin"><button data-do="pinyin" aria-pressed="${state.pinyin}">${tr('Pinyin','拼音','بينين')}</button>${state.pinyin?line('zh-Latn',item.pinyin):''}</div>
      <div class="zh-translation">${translation}</div></div>
      <div class="zh-actions"><button class="button button-primary" data-do="test">${practice} ${icon('arrow')}</button>
        ${window.VoiceCoach?.open?`<button type="button" class="zh-repeat" data-do="voice" aria-haspopup="dialog">${icon('audio')} ${tr('AI pronunciation','AI 跟读纠音','تدريب النطق بالذكاء الاصطناعي')}</button>`:''}
        <button class="zh-repeat" data-do="loop" aria-pressed="${looping}">${symbol('loop')} ${loopText}</button></div></div>
      <div id="zhReadAlong" ${rating===undefined?'hidden':''}>
        <div class="zh-tune">
          <small>${tr('Can you repeat it?','试着跟读这句','هل استطعت ترديد الجملة؟')}</small>
          <button data-do="shadow" data-ok="yes" aria-pressed="${rating===true}">${tr('I kept up','跟上了','ردّدتها بسهولة')}</button>
          <button data-do="shadow" data-ok="no" aria-pressed="${rating===false}">${tr('Needs practice','还需练习','أحتاج إلى تدريب')}</button>
        </div>
      </div>
      <details id="zhScript" ${expanded?'open':''}><summary>${follow} ${icon('down')}</summary>
        <div>${item.cues.map(cue=>`<button data-seek="${cue[0]}"><bdi dir="ltr">${seconds(cue[0])}</bdi><span>${state.captions==='off'?line('zh',cue[2]):subtitle(cue)}</span></button>`).join('')}</div>
        <small class="zh-burned">${tr('The CC menu changes the study subtitles. Text in the original video remains visible.','可切换的是教学字幕，原画面中的文字会保留。','يمكن تغيير ترجمة الدرس. تبقى الكتابة الموجودة داخل الفيديو الأصلي ظاهرة.')}</small>
      </details>
      <div class="zh-reason">${tr('Recommended for','推荐理由','نقترحه لك بناءً على')} ${goals.reason(item,state,topic)}</div>
      <div class="zh-by"><a href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">${esc(item.creator)} ↗</bdi></a>
        <span>${courseName(teach)}</span></div>
      <div class="zh-tune">
        <button data-do="like" aria-pressed="${liked}">${liked?'✓':'+'} ${c.like}</button>
        <button data-do="less">− ${c.less}</button>
      </div>
      `;
    updateCaptions(true);
  }
  function quiz() {
    stop();
    asking=true;
    $('zhStage').hidden=$('zhShelf').hidden=true;
    attempted=hintUsed=false;
    root.classList.add('zh-testing');
    const item=active();
    const focus=state.focus==='balanced' ? item.skills[0] : state.focus;
    const listening=focus==='listening';
    const vocabulary=focus==='vocabulary' && !review;
    const gloss=lang==='zh'?teach:lang;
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
      <div class="zh-actions"><button data-do="next" class="button button-primary" hidden>${review?(index===queue.length-1?c.recallFinish:c.recallNext):c.next} ${icon('arrow')}</button>
      <button class="text-link" data-do="watch">${c.watchAgain}</button></div>`;
    panel.querySelector('h2').focus({preventScroll:true});
    if(listening)hearPhrase();
  }
  function answer(b) {
    const item=active();
    if (!asking || b.disabled) return;
    const {correct}=C.answer(state,item,b.dataset.answer,Date.now(),review && !attempted && !hintUsed,hintUsed);
    b.disabled=true;
    b.classList.add(correct?'zh-right':'zh-wrong');
    if(correct) {
      if(attempted||hintUsed) {
        const record=state.answers[item.id];
        record.reviews=0;
        record.dueAt=Math.min(record.dueAt,record.at+600000);
      }
      for(const btn of panel.querySelectorAll('[data-answer]')) btn.disabled=true;
      const gloss=lang==='zh'?teach:lang;
      $('zhResult').innerHTML=`<b>${c.correct}</b> ${line('zh-Latn',item.pinyin)} ${line(gloss,item[gloss])}`;
      if(attempted||hintUsed)$('zhResult').append(' '+tr('Review again in 10 minutes.','10 分钟后可以再复习。','راجع العبارة بعد عشر دقائق.'));
      const next=panel.querySelector('[data-do=next]');
      next.hidden=false;
      next.focus({preventScroll:true});
      window.Journey?.award('zh',item.id);
    } else {
      attempted=true;
      const i=Number(b.dataset.answer), ar=lang==='ar'||(lang==='zh'&&teach==='ar');
      $('zhResult').innerHTML=`<b>${c.retry}</b> ${line('zh',item.answers[i])} · ${line(ar?'ar':'en',item.meanings[i][ar?1:0])}`;
    }
    dirty=true;
    save();
    updateProgress();
  }
  function show(n, auto=true) {
    stop();
    index=n;
    const item=active();
    asking=false;
    root.classList.remove('zh-testing');
    root.classList.toggle('zh-review',review||!item);
    $('zhReview').setAttribute('aria-pressed',String(review));
    $('zhFeed').setAttribute('aria-pressed',String(!review));
    $('zhStage').hidden=shelf.hidden=review||!item;
    params.set('teach',teach);
    if(review)params.set('mode','review');else params.delete('mode');
    const suffix=(params.size?'?'+params:'')+(item?'#'+item.id:'');
    const zhQueue=review||!item?null:{teach,active:item.id, ids:queue.map(i=>i.id)};
    history.replaceState({...history.state,zhQueue},'',location.pathname+suffix);
    updateProgress();
    if(!source.length){
      film.removeAttribute('src');
      panel.innerHTML=`<h2 class="zh-prompt">${courseName(teach)}</h2><p>${tr('Couldn’t load these lessons. Retry or choose the other teaching language.','课程暂时无法加载，请重试或切换讲解语言。','تعذّر تحميل الدروس. أعد المحاولة أو اختر لغة الشرح الأخرى.')}</p><button class="button button-primary" data-do="reload">${c.reload}</button>`;
      return;
    }
    if(!item){
      panel.innerHTML=`<h2 class="zh-prompt">${c.reviewEmpty}</h2><p>${c.reviewLead}</p><button class="button button-primary" data-do="watch">${c.back}</button>`;
      return;
    }
    if(review){quiz();return;}
    $('zhPosition').textContent=(index+1)+' / '+queue.length;
    $('zhStage').querySelector('[data-do=prev]').disabled=index===0;
    state.activeId=item.id;
    save();
    const changed=videoId!==item.id;
    if(changed){
      videoId=item.id;
      $('zhError').hidden=$('zhVideoTest').hidden=true;
      $('zhBackdrop').src=film.poster=media(item,'jpg');
      film.src=media(item,'mp4');
      film.setAttribute('aria-label',item.zh+' · '+item.creator);
      film.muted=state.muted;
      film.playbackRate=state.rate;
      lastCue=null;
    }
    notes();
    renderList();
    showControls();updateTime();
    if(auto)play();
  }
  function start(mode,id,snapshot) {
    if(mode && !review)priorFeed={queue,index,snapshot:currentPosition()};
    review=mode;
    queue=P.order(review?C.review(source,state):C.rank(source,state),id,snapshot);
    dirty=false;
    show(Math.max(0,queue.findIndex(item=>item.id===id)), !navigator.connection?.saveData && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }
  // Keep playback positions tab-local. Each course stores only its own answers,
  // saved clips and preferences, even when browser storage is unavailable.
  function currentPosition() {
    const snapshot=history.state?.zhQueue;
    if(snapshot?.active===videoId)return {...snapshot,at:film.ended?0:film.currentTime};
    return priorFeed?.snapshot||sessions.get(teach)?.snapshot;
  }
  function changeCourse(next,id,profile=courseState(next),retune=false) {
    if(next===teach)return;
    stop();
    sessions.set(teach,{state,snapshot:currentPosition(),reviewId:review?active()?.id:null});
    const {captions,muted}=state;
    teach=next;
    source=P.items(teach);
    state=profile;
    state.captions=captions;
    state.muted=muted;
    P.remember(storage,teach);
    priorFeed=null;
    videoId='';
    dirty=false;
    $('zhFind').value='';
    $('zhSaved').checked=false;
    $('zhToast').textContent='';
    sync();
    if(retune)sessions.delete(teach);
    const previous=sessions.get(teach);
    const keepReview=review&&!retune;
    const saved=!keepReview?previous?.snapshot:null;
    const target=id||(retune?null:keepReview?previous?.reviewId:saved?.active||C.plan(source,state,P.starter(teach))[0]?.item.id);
    resumePoint=saved?.active===target?saved:null;
    start(keepReview,target,saved);
    document.dispatchEvent(new CustomEvent('chinesetrackchange',{detail:{teach}}));
  }
  function backToFeed(id) {
    if(review && priorFeed) {
      ({queue,index}=priorFeed);priorFeed=null;
      review=false;dirty=true;
    }
    if(review){
      const saved=sessions.get(teach)?.snapshot;
      const target=id||saved?.active||state.activeId||C.plan(source,state,P.starter(teach))[0]?.item.id;
      resumePoint=saved?.active===target?saved:null;
      return start(false,target,saved);
    }
    show(id?Math.max(0,queue.findIndex(item=>item.id===id)):index);
  }
  function step(delta) {
    const n=index+delta;
    if(n<0)return;
    if(n>=queue.length){
      if(review)backToFeed();
      else start(false);
      return;
    }
    if(!review && delta>0 && dirty) {
      const seen=queue.slice(0,index+1);
      queue=[...seen,...C.rank(source,state).filter(i=>!seen.includes(i))];
      dirty=false;
    }
    show(n);
    if(!review&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      film.animate?.([{transform:'translateY('+(delta*22)+'px)',opacity:.55},{transform:'none',opacity:1}],{duration:180,easing:'ease-out'});
    }
  }
  function reveal() {
    const target=asking?panel:$('zhStage');
    if(target.getBoundingClientRect().top<0 || target.getBoundingClientRect().top>innerHeight*.55) target.scrollIntoView({block:'start'});
  }
  $('zhFeed').onclick=()=>{if(review||asking)backToFeed();reveal();};
  $('zhReview').onclick=()=>{if(!review)start(true);reveal();};
  $('zhFind').oninput=$('zhSaved').onchange=renderList;
  $('zhPrefTeach').onchange=()=>syncGoals($('zhPrefTeach').value);
  function apply() {
    const next=$('zhPrefTeach').value,locale=$('zhPrefLocale').value,cc=$('zhPrefCaptions').value;
    const profile=courseState(next), focus=$('zhFocus').value, level=Number($('zhLevel').value);
    const interest=$('zhInterest').value;
    const changed=focus!==profile.focus||level!==profile.level||interest!==(profile.topics.length===1?profile.topics[0]:'');
    if(prefs.open)prefs.close(next!==teach||changed?'applied':'');
    if(changed){
      profile.onboarded=true;
      profile.focus=focus;
      profile.topics=interest?[interest]:P.topics.slice();
      if(profile.level!==level)profile.levelSetAt=Date.now();
      profile.level=level;
    }
    if(cc!==state.captions)setCaptions(cc);
    if(next!==teach){
      changeCourse(next,null,profile,changed);
      if(changed)save();
    } else if(changed) {
      save();
      priorFeed=null;
      start(false);
    }
    if(changed)hint(c.tuned);
    if(locale!==lang){
      $('langSelect').value=locale;
      $('langSelect').dispatchEvent(new Event('change',{bubbles:true}));
    }
    reveal();
  }
  for(const key of ['zhFocus','zhInterest','zhLevel'])$(key).onchange=()=>{if(!prefs.open)apply();};
  function setCaptions(cc) {
    preview=false;
    params.delete('cc');
    const url=new URL(location.href);
    url.searchParams.delete('cc');
    history.replaceState(history.state,'',url);
    state.captions=preferred=cc;
    save();sync();
    if(!review&&!asking) {notes();nativeCaptions();}
  }
  $('zhCaptions').onchange=()=>setCaptions($('zhCaptions').value);
  function openDialog(dialog) {
    const resume=!film.paused;
    stop();
    sync();
    dialog.hidden=false;
    dialog.showModal();
    if(dialog===shelf)renderList();
    dialog.addEventListener('close',()=>{
      shelf.hidden=review||asking;
      if(resume&&!dialog.returnValue)play();
      dialog.returnValue='';
    },{once:true});
  }
  function toggle() {
    if(film.paused)play();else stop();
  }
  let swallowClickUntil=0;
  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.teach){changeCourse(b.dataset.teach);return;}
    const item=active(), action=b.dataset.do;
    if(action==='reload'){location.reload();return;}
    if(action==='library'||action==='prefs'){openDialog(action==='library'?shelf:prefs);return;}
    if(action==='apply'){apply();return;}
    if(action==='clear'){$('zhSaved').checked=false;$('zhFind').value='';renderList();$('zhFind').focus();return;}
    if(action==='close'){b.closest('dialog').close();return;}
    if(b.dataset.video){if(shelf.open)shelf.close('selected');backToFeed(b.dataset.video);reveal();return;}
    if(b.hasAttribute('data-seek')){seek(Number(b.dataset.seek));play();reveal();return;}
    if(b.hasAttribute('data-answer')){answer(b);return;}
    if(!action)return;
    if(action==='next'||action==='prev'){step(action==='next'?1:-1);reveal();return;}
    if(action==='watch'){backToFeed(item?.id);reveal();return;}
    if(!item)return;
    if(action==='play' && performance.now()>swallowClickUntil)toggle();
    if(action==='mute'){
      film.muted=!film.muted;
      state.muted=film.muted;
      save();showControls();
      if(!film.muted&&film.paused)play();
    }
    if(action==='speed'){
      const rates=[1,.75,.5,1.25,1.5];
      state.rate=rates[(rates.indexOf(state.rate)+1)%rates.length];
      film.playbackRate=state.rate;
      if(audio)audio.playbackRate=state.rate;
      save();sync();
    }
    if(action==='full'){
      if(film.requestFullscreen)film.requestFullscreen().catch(()=>hint(c.unavailable));
      else film.webkitEnterFullscreen?.();
    }
    if(action==='loop')hearPhrase(true);
    if(action==='voice'&&window.VoiceCoach?.open){
      stop();
      const session=state;
      window.VoiceCoach.open({
        lang:'zh',text:item.zh,latin:item.pinyin,url:media(item,'mp3'),key:item.id,
        onResult:result=>{
          if(session===state&&active()===item&&C.recordSpeech(item.id,result))dirty=true;
        }
      });
    }
    if(action==='shadow'&&!$('zhReadAlong').hidden){
      state.shadowing[item.id]={at:Date.now(),ok:b.dataset.ok==='yes'};
      for(const option of $('zhReadAlong').querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===b));
      dirty=true;
      save();
      hint(tr('We’ll use that for future clips.','下次推荐会参考这次跟读。','سنراعي ذلك في اقتراح المقاطع القادمة.'));
    }
    if(action==='test'||action==='practice-now'){quiz();reveal();}
    if(action==='quiz-pinyin'){
      const show=b.getAttribute('aria-pressed')!=='true';
      if(show && review)hintUsed=true;
      b.setAttribute('aria-pressed',String(show));
      for(const reading of panel.querySelectorAll('.zh-answers small'))reading.hidden=!show;
      if(!review){state.pinyin=show;save();}
    }
    if(action==='hear')hearPhrase();
    if(action==='retry'){film.load();$('zhError').hidden=true;play();}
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
    if(d)step(d);
  },{passive:false});
  let touch;
  const pad=$('zhToggle');
  pad.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null;},{passive:true});
  pad.addEventListener('touchcancel',()=>{touch=null;});
  pad.addEventListener('touchend',e=>{
    if(!touch || document.fullscreenElement)return;
    const end=e.changedTouches[0];
    const d=P.swipe(end.clientX-touch.clientX,end.clientY-touch.clientY,pad.offsetHeight);
    touch=null;
    if(d) {swallowClickUntil=performance.now()+350;step(d);}
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(asking||review||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||
      document.querySelector('dialog[open]')||e.target.closest?.('select,input,textarea,video'))return;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      if(!e.repeat)step(e.key==='ArrowUp'?-1:1);
    }
    if(e.key===' '&&!e.target.closest?.('button,summary,a')){e.preventDefault();if(!e.repeat)toggle();}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',()=>{
    stop();
    const current=history.state?.zhQueue;
    if(current?.active===videoId && !film.ended) {
      history.replaceState({...history.state,zhQueue:{...current,at:film.currentTime}},'');
    }
  });
  window.addEventListener('pageshow',e=>{
    if(e.persisted&&storage){
      sessions.clear();
      P.remember(storage,teach);
      state=P.read(storage,lang,teach);
      preferred=state.captions;
      if(preview)state.captions=params.get('cc');
      sync();start(review,location.hash.slice(1),history.state?.zhQueue);
    }
  });
  window.addEventListener('hashchange',()=>{
    const id=location.hash.slice(1), next=P.forId(id);
    if(!next)return;
    if(next!==teach)changeCourse(next,id);
    else if(active()?.id!==id)start(review,id);
  });
  const saved=params.get('mode')==='saved';
  sync();
  const initial=!freshPrefs&&!review&&!saved?C.plan(source,state,P.starter(teach))[0]:null;
  const requested=location.hash.slice(1);
  start(review,P.forId(requested)===teach?requested:initial?.item.id,history.state?.zhQueue);
  if(saved&&source.length){$('zhSaved').checked=true;openDialog(shelf);}
};
