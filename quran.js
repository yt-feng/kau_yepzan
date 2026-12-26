document.addEventListener('DOMContentLoaded',()=>{
  'use strict';
  const {tr,lang,icon}=window.tiktalk;
  const Q=window.QuranStudy, catalog=window.QuranCatalog;
  const voice=window.quranVoice();
  const $=id=>document.getElementById(id);
  const t=a=>tr(...a);
  const item=id=>catalog.find(i=>i.id===id);
  const cue=([id,n])=>item(id).cues.find(c=>c.n===n);
  const name=([id,n])=>t(item(id).title)+(item(id).kind==='surah'?' · <bdi>'+id+':'+n+'</bdi>':'');
  const start=x=>x.cues[0].start, end=x=>x.cues.at(-1).end;
  const duration=x=>end(x)-start(x);
  const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const svg=path=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const pauseIcon=svg('<path d="M8 6v12m8-12v12" stroke-width="4"/>');
  const grid=svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>');
  const eye=svg('<path d="M2 12q10-16 20 0-10 16-20 0Z"/><circle cx="12" cy="12" r="3"/>');
  const loopIcon=svg('<path d="M3 12V9a3 3 0 0 1 3-3h13m-3-3 3 3-3 3m5 3v3a3 3 0 0 1-3 3H5m3-3-3 3 3 3"/>');
  const moon=svg('<path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Zm-3-12v6m-3-3h6"/>');
  const ar=(text,css='')=>'<span lang="ar" dir="rtl" class="q-ar '+css+'">'+text+'</span>';
  const ref=(r,m)=>{
    const a=cue(r).ar,parts=Q.locate(a,m.ar);
    return ar(parts ? [parts[0],'<mark>'+parts[1]+'</mark>',parts[2]].filter(Boolean).join(' ') : a);
  };
  const surah=tr('Qur’an','古兰经','القرآن الكريم');
  const dua=tr('Daily duʿāʾ','日常祈求','أدعية يومية');
  const play=tr('Play','播放','تشغيل'), pause=tr('Pause','暂停','إيقاف مؤقت');
  const more=tr('Browse all','全部篇目','تصفّح الكل');
  const langTitle=tr('Quran Arabic','古兰经阿语','لغة القرآن');
  const again=tr('Listen again','再听一遍','أعد الاستماع');
  const listen=tr('Listen for a word','听辨单词','ميّز الكلمة');
  const endingLabel=tr('Listen for the ending','听辨末词','ميّز آخر كلمة');
  const recall=tr('Recall a word','回忆单词','استرجع الكلمة');
  const err=tr('Audio unavailable. Try again or open the recording.','暂时无法播放，请重试或打开原录音。','تعذّر التشغيل. حاول مجددًا أو افتح التسجيل.');
  const close=tr('Close','关闭','إغلاق');
  const review=tr('Review','复习','مراجعة');
  const original=x=>'<a href="'+x.audio+'">'+icon('sound')+' '+tr('Recording','原录音','التسجيل')+'</a>';
  document.title=langTitle+' | tiktalk';
  let store;
  try {store=localStorage;} catch {}
  const state=Q.read(store,catalog);
  function save(){
    try {store.setItem(Q.key,JSON.stringify(state));}
    catch { $('qLocal').textContent=tr('Progress lasts only in this tab.','进度只在当前页面保留。','التقدّم متاح في هذه الصفحة فقط.'); }
  }
  const query=new URLSearchParams(location.search);
  let track=item(query.get('clip'))||item(state.last);
  let line=track.cues.find(c=>c.n===Number(query.get('verse')))||track.cues[0];
  let position=line.start, current=null, playing=false, looping=false, trilogy=false, frame;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const sheet=$('qSheet');
  $('qDesk').innerHTML=`
    <section id="qPlayer" aria-label="${langTitle}">
      <video muted loop playsinline preload="none" aria-hidden="true" id="qScene"></video>
      <div class="q-top"><button id="qLibrary">${grid}<span></span>${icon('down')}</button>
        <button id="qToWords">${tr('Practice','练习','تدرّب')}${icon('down')}</button>
        <button id="qFav" aria-label="${tr('Save this clip','收藏这段','احفظ المقطع')}">${icon('bookmark')}</button></div>
      <div id="qSwipe" aria-hidden="true"></div>
      <div id="qVerse"><div id="qText" class="q-ar" lang="ar" dir="rtl"></div><p id="qHint"></p></div>
      <div class="q-base">
        <div class="q-caption"><button id="qTitle"></button><small id="qNumber"></small></div>
        <div class="q-range" dir="ltr"><time id="qAt"></time>
          <input type="range" id="qSeek" min="0" step="0.01" value="0" aria-label="${tr('Position','播放位置','موضع التشغيل')}"><time id="qLength"></time>
        </div>
        <div class="q-controls" dir="ltr">
          <button id="qHide" aria-pressed="false" aria-label="${tr('Hide words','隐藏字幕','أخفِ النص')}">${eye}</button>
          <button id="qPrev" aria-label="${tr('Previous clip','上一段','المقطع السابق')}">${svg('<path d="M5 5v14m14-14L8 12l11 7Z" fill="currentColor"/>')}</button>
          <button id="qPlay"></button>
          <button id="qNext" aria-label="${tr('Next clip','下一段','المقطع التالي')}">${svg('<path d="M19 5v14M5 5l11 7-11 7Z" fill="currentColor"/>')}</button>
          <button id="qLoop" aria-pressed="false" aria-label="${tr('Repeat this verse or dua','单节或单条循环','كرّر الآية أو الدعاء')}">${loopIcon}</button>
        </div>
      </div>
      <div id="qError" role="alert" hidden></div>
    </section>
    <section class="q-panel">
      <header class="q-head"><div><h1>${langTitle}</h1><p>${tr('Hear a familiar word in a new passage.','换一段，听懂刚才那个词。','اكتشف كلمة مألوفة في سياق جديد.')}</p></div>
        <button id="qBrowse">${grid}${more}</button></header>
      <div class="q-shortcuts"><button id="qBed">${moon} ${tr('Bedtime · 3 surahs','睡前三章','سور قبل النوم')} <bdi>1:32</bdi></button>
      <button id="qDaily">${icon('book')} ${dua}</button></div>
      <div class="q-tabs">
        <button id="qLearn" aria-pressed="true">${tr('Word connections','对照听辨','روابط الكلمات')}</button>
        <button id="qFollow" aria-pressed="false">${tr('Read along','逐句跟读','تابع النص')}</button>
        <button id="qReview" aria-pressed="false"></button>
      </div>
      <div id="qBody"></div>
      <div id="qClipWarning" role="alert"></div><div id="qLocal" role="status"></div>
    </section>`;
  const video=$('qScene'), range=$('qSeek');
  $('qSources').textContent=tr('Recordings, sources & credits','录音、出处与署名','التسجيلات والمصادر والحقوق');
  $('qNotes').innerHTML=`<p>${tr('Short prompts are for study. For the full text, open a source below. In the waking prayer the reciter repeats a short phrase that appears once in print.','简短提示用于助记，完整文本见下方出处。醒来时的祈求词中，诵读者复读了一小段，原文仅列一次。','العبارات الموجزة تعين على التعلّم. للاطّلاع على النصوص الكاملة افتح المصادر أدناه. يكرّر القارئ في دعاء الاستيقاظ عبارة قصيرة وردت مرة واحدة في النص.')}</p>
    <div>${catalog.map(x=>'<a href="https://opendua.org/dua/'+x.slug+'">'+t(x.title)+' · <bdi>'+x.source+'</bdi></a>').join('')}</div>`;
  for(const el of document.querySelectorAll('#qPlayer button[aria-label]')) el.title=el.ariaLabel||el.getAttribute('aria-label');
  function syncUrl() {
    const url=new URL(location.href);
    url.searchParams.set('clip',track.id);
    url.searchParams.delete('verse');
    history.replaceState(null,'',url);
  }
  function fav(){
    const yes=state.saved.includes(track.id);
    $('qFav').setAttribute('aria-pressed',yes);
    $('qFav').title=yes?tr('Remove bookmark','取消收藏','إلغاء الحفظ'):tr('Save this clip','收藏这段','احفظ المقطع');
    $('qFav').setAttribute('aria-label',$('qFav').title);
  }
  function syncTrack(){
    const path='assets/quran/'+Q.themes[track.id];
    if(video.getAttribute('poster')!==path+'.jpg') {
      video.poster=path+'.jpg';
      video.src=path+'.mp4';
    }
    $('qLibrary').querySelector('span').textContent=track.kind==='surah'?surah+' · '+track.id:dua;
    $('qTitle').textContent=t(track.title);
    $('qTitle').title=more;
    range.max=duration(track);
    $('qLength').textContent=time(Math.round(duration(track)));
    $('qError').hidden=true;
    $('qClipWarning').textContent='';
    current=null;
    fav();
    syncLine();
    renderTab();
  }
  function syncLine(){
    range.value=position-start(track);
    range.style.setProperty('--read',100*(position-start(track))/duration(track)+'%');
    $('qAt').textContent=position>=end(track)-.001?$('qLength').textContent:time(position-start(track));
    const next=Q.cueAt(track,position);
    if(next===current) return;
    current=next;
    $('qText').textContent=current.ar;
    $('qVerse').className=current.ar.length>96?'long':current.ar.length>48?'medium':'';
    $('qHint').textContent=t(current.hint);
    $('qNumber').textContent=track.kind==='surah'?(current.n?current.n+' / '+(track.cues.length-1):tr('Opening','开篇词','البسملة')):'';
    for(const el of document.querySelectorAll('.q-line')) el.setAttribute('aria-current',el.dataset.line===String(current.n));
  }
  function showStatus(){
    $('qPlay').innerHTML=playing?pauseIcon:icon('play');
    $('qPlay').setAttribute('aria-label',playing?pause:play);
    $('qPlay').title=playing?pause:play;
    $('qBed').setAttribute('aria-pressed',trilogy);
    $('qLoop').setAttribute('aria-pressed',looping);
    if(!playing||motion.matches) video.pause();
    else video.play().catch(()=>{}); // The illustrated poster stays if motion is unavailable.
  }
  function pauseMain(){
    cancelAnimationFrame(frame);
    if(playing) position=voice.position()??position;
    stopAux();
    voice.stop();
    playing=false;
    syncLine();
    showStatus();
  }
  function tick(){
    if(!playing) return;
    position=voice.position()??position;
    if(trilogy) advanceTrilogy();
    syncLine();
    frame=requestAnimationFrame(tick);
  }
  function advanceTrilogy(){
    while(track.id!=='114' && position>=end(track)) {
      track=item(String(+track.id+1));
      context=0;
      syncTrack();
      syncUrl();
      state.last=track.id;
      save();
      showStatus();
    }
  }
  function run(single=false) {
    stopAux();
    cancelAnimationFrame(frame);
    if(position>=end(track)-0.035) position=start(track);
    syncLine();
    const segmentStart=current.start;
    const target=looping||single ? current.end : trilogy ? end(item('114')) : end(track);
    playing=true;
    $('qError').hidden=true;
    showStatus();
    voice.play(track.audio,position,target,1,{
      start:tick,
      end(){
        cancelAnimationFrame(frame);
        if(looping) {position=segmentStart; run();return;}
        position=target;
        if(trilogy) advanceTrilogy();
        trilogy=false;
        playing=false;
        if(single) position=track.cues.find(c=>c.end===target).start;
        syncLine();
        showStatus();
      },
      error(){
        playing=false;
        trilogy=false;
        showStatus();
        $('qError').innerHTML=err+' '+original(track);
        $('qError').hidden=false;
      }
    });
  }
  function choose(x,autoplay=false,all=false,from=start(x)) {
    pauseMain();
    track=x;
    context=0;
    position=from;
    looping=false;
    trilogy=all;
    state.last=x.id;
    save();
    syncUrl();
    syncTrack();
    showStatus();
    if(autoplay) run();
  }
  function step(n) {
    choose(catalog[(catalog.indexOf(track)+n+catalog.length)%catalog.length],playing);
  }
  $('qSwipe').onclick=()=>$('qPlay').click();
  $('qPrev').onclick=()=>step(-1);
  $('qNext').onclick=()=>step(1);
  $('qPlay').onclick=()=>playing?pauseMain():run();
  $('qBed').onclick=()=>{
    if(trilogy){ if(playing) pauseMain(); else run(); }
    else choose(item('112'),true,true);
  };
  $('qLoop').onclick=()=>{
    const live=playing;
    pauseMain();
    trilogy=false;
    looping=!looping;
    if(looping) position=current.start;
    if(live||looping) run(); else showStatus();
  };
  $('qFav').onclick=()=>{
    state.saved=state.saved.includes(track.id)?state.saved.filter(id=>id!==track.id):[...state.saved,track.id];
    fav();save();
  };
  $('qHide').onclick=()=>{
    $('qVerse').hidden=!$('qVerse').hidden;
    $('qHide').setAttribute('aria-pressed',$('qVerse').hidden);
    $('qHide').title=$('qVerse').hidden?tr('Show words','显示字幕','أظهر النص'):tr('Hide words','隐藏字幕','أخفِ النص');
    $('qHide').setAttribute('aria-label',$('qHide').title);
  };
  let resume=false;
  range.oninput=()=>{
    const value=Number(range.value);
    if(playing){resume=true; pauseMain();}
    position=start(track)+value;
    syncLine();
  };
  range.onchange=()=>{if(resume){resume=false;run();}};
  motion.addEventListener('change',showStatus);
  let touch;
  $('qPlayer').addEventListener('touchstart',e=>{
    touch=e.target.closest('button,input,a')||e.touches.length!==1?null:e.touches[0];
  },{passive:true});
  $('qPlayer').addEventListener('touchcancel',()=>{touch=null;});
  $('qPlayer').addEventListener('touchend',e=>{
    if(!touch) return;
    const x=e.changedTouches[0].clientX-touch.clientX, y=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(y)>60 && Math.abs(y)>1.6*Math.abs(x)) {if(e.cancelable) e.preventDefault();step(y<0?1:-1);}
    touch=null;
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(sheet.open||e.target.closest('input,select,button,a,summary')||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.code==='Space'){e.preventDefault(); $('qPlay').click();}
    if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();step(e.key==='ArrowDown'?1:-1);}
  });
  // Opening the library or an exercise suspends the main voice.
  function dialog(title,body){
    pauseMain();
    sheet.innerHTML=`<div class="q-sheet-head"><h2 id="sheetTitle">${title}</h2><button id="qClose" aria-label="${close}">×</button></div>${body}`;
    $('qClose').onclick=()=>dismiss();
    sheet.showModal();
    sheet.scrollTop=0;
  }
  sheet.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  sheet.addEventListener('click',e=>{
    const r=sheet.getBoundingClientRect();
    if(e.target===sheet&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) dismiss();
  });
  function library(filter='all') {
    const tabs={all:surah,daily:dua,saved:tr('Saved','我的收藏','المحفوظات')};
    dialog(more,`<div class="q-tabs">${Object.entries(tabs).map(([k,title])=>`<button data-filter="${k}">${title}</button>`).join('')}</div><div id="qLibraryList"></div>`);
    function show(f){
      for(const b of sheet.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed',b.dataset.filter===f);
      const tracks=catalog.filter(x=>f==='saved'?state.saved.includes(x.id):x.kind===(f==='all'?'surah':'dua'));
      $('qLibraryList').innerHTML=tracks.map(x=>`<button data-id="${x.id}" class="q-track" aria-current="${x===track}">
        <img src="assets/quran/${Q.themes[x.id]}.jpg" alt=""><span>${t(x.title)}<small>${x.kind==='surah'?surah+' · '+x.id:dua}</small></span>
        <bdi>${time(Math.round(duration(x)))}</bdi>${icon('play')}</button>`).join('')||'<p class="q-note">'+tr('Bookmark a clip with the ribbon above the words.','点播放器右上方的书签，收藏想再听的片段。','احفظ مقطعًا من علامة الحفظ أعلى النص.')+'</p>';
      for(const b of sheet.querySelectorAll('[data-id]')) b.onclick=()=>{
        dismiss();
        choose(item(b.dataset.id),true);
        bringPlayer();
      };
    }
    for(const b of sheet.querySelectorAll('[data-filter]')) b.onclick=()=>show(b.dataset.filter);
    show(filter);
  }
  function bringPlayer(){
    if($('qPlayer').getBoundingClientRect().top<0) $('qPlayer').scrollIntoView({block:'start'});
  }
  $('qToWords').onclick=()=>{
    tab='Learn';
    renderTab();
    $('qLearn').focus({preventScroll:true});
    $('qLearn').closest('.q-panel').scrollIntoView({block:'start'});
  };
  $('qBrowse').onclick=()=>library();
  $('qDaily').onclick=()=>library('daily');
  $('qTitle').onclick=$('qLibrary').onclick=()=>library(track.kind==='surah'?'all':'daily');
  $('qBed').addEventListener('click',bringPlayer);
  let tab='Learn',selected=Q.motifs[0],aux=null,context=0;
  function stopAux(){
    if(aux){voice.stop();aux.innerHTML=icon('play');aux.setAttribute('aria-pressed',false);aux=null;}
  }
  function excerpt(r,button,complete){
    if(button===aux){stopAux();return;}
    pauseMain();
    stopAux();
    const warning=sheet.open?$('qAudioWarning'):$('qClipWarning');
    warning.textContent='';
    aux=button;
    aux.innerHTML=icon('stop');
    aux.setAttribute('aria-pressed',true);
    const x=item(r[0]),c=cue(r);
    voice.play(x.audio,c.start,c.end,1,{
      end(){stopAux();complete?.();},
      error(){stopAux(); warning.innerHTML=err+' '+original(x);}
    });
  }
  const format=d=>new Date(d).toLocaleString(lang,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  function renderTab() {
    stopAux();
    const due=Q.queue(state.cards);
    $('qReview').textContent=review+(due.length?' · '+due.length:'');
    for(const name of ['Learn','Follow','Review']){
      const b=$('q'+name);
      b.setAttribute('aria-pressed',tab===name);
      b.onclick=()=>{tab=name;renderTab();};
    }
    const body=$('qBody');
    const address=track.kind==='surah'?'https://quran.com/'+track.id:'https://opendua.org/dua/'+track.slug;
    if(tab==='Follow'){
      body.innerHTML=`<div class="q-meta">${tr('Tap a line to hear it on its own.','轻点一行，单独听这一句。','انقر على السطر لسماعه منفردًا.')}
        <a href="${address}" target="_blank" rel="noreferrer">${tr('Source','看出处','المصدر')} ↗</a></div>
        <div class="q-text-list">${track.cues.map(c=>`
        <button class="q-line" data-line="${c.n}" aria-current="${current===c}">
          <span>${c.n||icon('play')}</span><span>${ar(c.ar)}<small>${t(c.hint)}</small></span>
        </button>`).join('')}</div>`;
      for(const b of body.querySelectorAll('[data-line]')) b.onclick=()=>{
        pauseMain();
        trilogy=false;
        position=track.cues.find(c=>c.n===+b.dataset.line).start;
        run(true);
      };
      return;
    }
    if(tab==='Review'){
      const graded=Q.exercises.map(({m,skill})=>({m,skill,card:state.cards[m.id+'-'+skill]}))
        .filter(x=>x.card).sort((a,b)=>Date.parse(a.card.due)-Date.parse(b.card.due));
      body.innerHTML=`<p class="q-note">${graded.length?
          tr('Listening and recall have separate review dates. Early practice keeps the same date.','听辨和回忆分别排期。提前练习会保留原复习时间。','لكل من الاستماع والاسترجاع موعده. التمرين المبكّر لا يغيّر الموعد.'):
          tr('Try a word by ear or recall it from memory. Your next review will appear here.','试一次听辨或回忆，这里就会出现下次复习的时间。','جرّب تمييز كلمة أو استرجاعها، وسيظهر موعد المراجعة هنا.')}</p>
        ${graded.length?graded.map(({m,skill,card},i)=>`<button class="q-review" data-index="${i}">
          <span>${ar(m.ar)}<small>${skill==='recall'?recall:m.id==='endings'?endingLabel:listen}</small></span>
          <span>${Date.parse(card.due)<=Date.now()?tr('Due now','现在复习','حان الموعد'):format(card.due)}</span>${icon('arrow')}</button>`).join(''):
          '<button class="q-primary" id="qBegin">'+listen+' '+icon('arrow')+'</button>'}
        <div class="q-meta">${tr('Saved in this browser only','仅保存在此浏览器','محفوظ في هذا المتصفح فقط')}
        <button id="qReset">${tr('Clear my data','清除本地记录','امسح بياناتي')}</button></div>`;
      for(const b of body.querySelectorAll('[data-index]')) b.onclick=()=>{
        const {m,skill}=graded[b.dataset.index];
        practice(m,skill);
      };
      if($('qBegin')) $('qBegin').onclick=()=>practice(Q.listFor(track.id)[0],'listen');
      $('qReset').onclick=()=>{
        dialog(tr('Clear this channel?','清除本频道的记录？','هل تمسح بيانات هذا القسم؟'),
          '<p class="q-note">'+tr('This removes saved clips and Quran Arabic reviews from this browser.','将移除此浏览器里的古兰经收藏和复习进度。','ستُحذف المقاطع المحفوظة والمراجعات في هذا القسم من المتصفح.')+'</p><button class="q-primary" id="qConfirm">'+tr('Clear data','确认清除','مسح البيانات')+'</button>');
        $('qConfirm').onclick=()=>{
          Object.assign(state,{saved:[],cards:{},last:'113'});
          try{store.removeItem(Q.key);}catch{}
          fav();dismiss();
        };
      };
      return;
    }
    const related=Q.listFor(track.id);
    if(!related.includes(selected)) {selected=related[0];context=0;}
    const m=selected;
    const pair=Q.pair(m,track.id,context);
    body.innerHTML=`
      <div class="q-words">${related.map(x=>`<button aria-pressed="${m===x}" data-motif="${x.id}">${ar(x.ar)}</button>`).join('')}</div>
      <div class="q-meaning"><span><bdi dir="ltr">${m.latin}</bdi> · ${t(m.hint)}</span>
        ${m.refs.length>2?'<button id="qContext">'+tr('Another passage','换个场景','سياق آخر')+' <bdi>'+(context+1)+' / '+(m.refs.length-1)+'</bdi> '+icon('arrow')+'</button>':''}
      </div>
      <div class="q-pairs">${pair.map((r,i)=>`<div><button class="q-sample" data-ref="${i}" aria-label="${play+' '+t(item(r[0]).title)}">${icon('play')}</button>
        <div><button class="q-link" data-jump="${i}">${name(r)} ↗</button>${ref(r,m)}</div></div>`).join('')}</div>
      <div class="q-actions"><button id="qListen" class="q-primary">${icon('audio')}${Q.target(m,'listen',pair)==='endings'?endingLabel:listen}</button>
      <button id="qRecall">${recall} ${icon('arrow')}</button></div>
      <div class="q-meta"><span>Muhammad Jumah · OpenDua</span><a href="#qCredits" id="qMore">${tr('Sources','出处','المصادر')}</a></div>`;
    $('qMore').onclick=()=>{$('qCredits').open=true;};
    for(const b of body.querySelectorAll('[data-motif]')) b.onclick=()=>{selected=related.find(x=>x.id===b.dataset.motif);context=0;renderTab();};
    for(const b of body.querySelectorAll('[data-ref]')) b.onclick=()=>excerpt(pair[b.dataset.ref],b);
    for(const b of body.querySelectorAll('[data-jump]')) b.onclick=()=>{
      const r=pair[b.dataset.jump];
      choose(item(r[0]),true,false,cue(r).start);
      bringPlayer();
    };
    if($('qContext')) $('qContext').onclick=()=>{context=(context+1)%(m.refs.length-1); renderTab(); $('qContext').focus({preventScroll:true});};
    $('qListen').onclick=()=>practice(m,'listen');
    $('qRecall').onclick=()=>practice(m,'recall');
  }
  function practice(m,skill) {
    const hearing=skill==='listen';
    const count=state.cards[m.id+'-'+skill]?.reps||0;
    const [a,b]=Q.pair(m,track.id,tab==='Learn'?context:count);
    const target=tab==='Review' ? m.id : Q.target(m,skill,[a,b]);
    const compare=target==='endings';
    const r=compare && Math.random()<.5?a:b;
    const word=compare?Q.endings.find(x=>x.ref[0]===r[0]):m;
    const foils=compare?Q.endings.filter(x=>x!==word):Q.motifs.filter(x=>!Q.locate(cue(r).ar,x.ar));
    const out=foils[Math.floor(Math.random()*foils.length)];
    const options=Math.random()<.5?[word,out]:[out,word];
    const question=compare?tr('Which word ends this verse?','这一节以哪个词结尾？','بأي كلمة تنتهي هذه الآية؟'):
      hearing?tr('Which phrase did you hear?','刚才听到了哪一项？','أيّ عبارة سمعت؟'):
      tr('What is the Arabic for this? Say it before you look.','先试着用阿语说出来，再看原文。','ما الكلمة المقصودة؟ قلها قبل عرض الجواب.');
    const answers=options.map((o,i)=>`<button data-answer="${i}" disabled>${ar(o.ar)}<small>${t(o.hint)}</small></button>`).join('');
    dialog(compare?endingLabel:hearing?listen:recall,`<div class="q-task"><p class="q-note" id="qPrompt">${question}</p><div id="qAudioWarning" role="alert"></div>
      ${hearing?'':'<strong>'+t(m.hint)+'</strong>'}
      <button id="qReplay" class="q-sample" aria-label="${again}" ${hearing?'':'hidden'}>${icon('play')}</button>
      <div id="qAnswers" class="q-answers">${hearing?answers:'<button class="q-primary" id="qReveal">'+tr('Reveal and listen','揭晓并聆听','أظهر الإجابة واستمع')+'</button>'}</div>
      <div id="qResult" aria-live="polite"></div></div>`);
    function replay(){
      excerpt(r,$('qReplay'),()=>{
        for(const el of sheet.querySelectorAll('[data-answer]')) el.disabled=false;
      });
    }
    $('qReplay').onclick=replay;
    function reveal(){
      $('qPrompt').textContent=compare?tr('Same opening, different last word.','开头相同，结尾不同。','البداية واحدة والكلمة الأخيرة مختلفة.'):t(word.hint);
      $('qResult').innerHTML=`<div class="q-solution"><bdi>${name(r)}</bdi>${ref(r,word)}<bdi dir="ltr">${word.latin}</bdi> · ${t(word.hint)}</div>
        <div class="q-feedback" id="qFeedback"></div><button class="q-go" id="qGoto">${tr('Open this passage','回到这一段','افتح المقطع')} ${icon('arrow')}</button>`;
      $('qGoto').onclick=()=>{dismiss();choose(item(r[0]),false,false,cue(r).start);bringPlayer();};
    }
    function answer(yes) {
      if(hearing && yes) window.Journey.award('quran',target,true);
      const {card,changed}=Q.grade(state.cards,target,skill,yes);
      save();
      $('qAnswers').innerHTML='';
      $('qFeedback').innerHTML='<strong>'+(yes?tr('Remembered','记住了','تذكّرت'):tr('Try it again soon','稍后再练一次','حاول مجددًا بعد قليل'))+
        '</strong><p>'+(changed?tr('Next review','下次复习','المراجعة التالية'):tr('Review date unchanged','复习时间保持不变','موعد المراجعة لم يتغيّر'))+' · '+format(card.due)+'</p>';
    }
    if(hearing){
      for(const btn of sheet.querySelectorAll('[data-answer]')) btn.onclick=()=>{
        reveal();
        answer(options[btn.dataset.answer]===word);
      };
      replay();
    }else $('qReveal').onclick=()=>{
      $('qReplay').hidden=false;
      reveal();
      $('qAnswers').innerHTML='';
      $('qFeedback').innerHTML='<div class="q-answers"><button id="qForgot">'+tr('Still learning','还要再练','أحتاج للتدرّب')+'</button><button id="qGot">'+tr('I remembered','想起来了','تذكّرت')+'</button></div>';
      $('qForgot').onclick=()=>answer(false);
      $('qGot').onclick=()=>answer(true);
      replay();
    };
  }
  function dismiss(){
    stopAux();
    sheet.close();
    renderTab();
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) pauseMain();
    else if(!sheet.open && tab==='Review') renderTab();
  });
  window.addEventListener('pagehide',pauseMain);
  setInterval(()=>{
    if(!document.hidden&&!sheet.open){
      const due=Q.queue(state.cards);
      const label=review+(due.length?' · '+due.length:'');
      if($('qReview').textContent!==label){
        $('qReview').textContent=label;
        if(tab==='Review') renderTab();
      }
    }
  },15000);
  syncTrack();
  showStatus();
});
