document.addEventListener('DOMContentLoaded',()=>{
  if(window.TeacherEntry?.resume('quran'))return;
  if(!window.TikWelcome?.hold(startQuran))startQuran();
});
function startQuran(firstLesson){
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
  const time=n=>(n>=3600?Math.floor(n/3600)+':'+String(Math.floor(n/60)%60).padStart(2,'0'):Math.floor(n/60))+':'+String(Math.floor(n%60)).padStart(2,'0');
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
  const original=(x,c=current)=>'<a rel="noreferrer" href="'+window.quranFile(x,c)+'">'+icon('sound')+' '+tr('Recording','原录音','التسجيل')+'</a>';
  document.title=langTitle+' | tiktalk';
  let store;
  try {store=localStorage;} catch {}
  const state=Q.read(store,catalog);
  function save(){
    try {store.setItem(Q.key,JSON.stringify(state));}
    catch { $('qLocal').textContent=tr('Progress lasts only in this tab.','进度只在当前页面保留。','التقدّم متاح في هذه الصفحة فقط.'); }
  }
  const query=new URLSearchParams(location.search);
  const F=window.QuranFeed, reels=window.QuranReels, feedKey='tiktalk.quran.deck.1';
  const types={all:tr('For you','精选','مختارات'),surah,dua};
  const totals={all:reels.length,surah:catalog.filter(x=>x.kind==='surah').length,dua:catalog.filter(x=>x.kind==='dua').length};
  for(const r of reels) Q.themes[r.id] ||= r.scene;
  let prefs;
  try {prefs=JSON.parse(store.getItem(feedKey));}catch{}
  const requested=F.byKey.get(query.get('reel'));
  const restore=Object.hasOwn(types,prefs?.mode)&&(!requested||
    (requested.key===prefs.last && (prefs.mode==='all'||prefs.mode===item(requested.id).kind)));
  const mode=restore?prefs.mode:'all';
  const picks=window.QuranPicks.open(store);
  const reading=window.QuranReading.init(store);
  const adaptive=window.QuranDifficulty.adapt(store,()=>reading.level,()=>picks.enabled);
  const rank=window.QuranDifficulty.wrap(picks,()=>reading.level,adaptive);
  const newFeed=(selected,pin)=>F.create(selected,pin,Math.random,rank);
  // Explicit links and recent sessions take precedence over a cold start.
  const recent=prefs&&(!prefs.at||Date.now()-prefs.at<30*60000);
  let feed=newFeed(mode,requested?.key||(recent?prefs?.last:null));
  let auto=prefs?.auto!==false;
  const remember=()=>{try{store.setItem(feedKey,JSON.stringify({last:track.reel?.key||feed.at().key,whole:!track.reel,mode:feed.mode,auto,at:Date.now()}));}catch{}};
  let track=item(query.get('clip'))||F.cut(feed.at());
  let line=track.cues.find(c=>c.n===Number(query.get('verse')))||track.cues[0];
  let position=line.start, current=null, playing=false, looping=false, trilogy=false, frame;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const sheet=$('qSheet');
  $('qReadingSource').textContent=tr(
    'Latin pronunciation is a machine-generated guide. Follow the recording for pronunciation. Supplication readings are adapted from OpenDua with Chinese study paraphrases.',
    '经文中文对照采用马坚译本。拉丁注音由程序生成，连读和停顿请以原声为准。祈求词采用 OpenDua 转写，经本站校订并配中文学习意译。',
    'النطق بالحروف اللاتينية مولّد آليًا. اتّبع التسجيل عند التلاوة. نُقل نطق الأدعية عن OpenDua مع مراجعات.');
  $('qDesk').innerHTML=`
    ${lang==='zh'?`<a class="q-ear-link" href="quran.html?lang=zh&amp;mode=teacher">${icon('audio')}<strong>零基础学阿语</strong>
      <span>中文老师带练 · 换场景记单词</span>${icon('arrow')}</a>`:''}
    <section id="qPlayer" aria-label="${langTitle}">
      <div id="qBehind"></div><video muted loop playsinline preload="none" aria-hidden="true" id="qScene"></video>
      <div class="q-top"><button id="qLibrary">${grid}<span></span>${icon('down')}</button>
        <button id="qQuick" aria-haspopup="dialog"></button><button id="qToWords">${tr('Practice','练习','تدرّب')}${icon('down')}</button>
        <button id="qFav" aria-label="${tr('Save this clip','收藏这段','احفظ المقطع')}">${icon('bookmark')}</button></div>
      <div id="qSwipe" aria-hidden="true"></div>
      <div id="qTip" aria-hidden="true">${tr('Swipe up for the next clip','上滑听下一段','مرّر لأعلى للمقطع التالي')}</div>
      <div id="qVerse"><div id="qText" class="q-ar" lang="ar" dir="rtl"></div><div id="qLatin" lang="ar-Latn" dir="ltr"></div>
        <div id="qGloss"><div id="qTranslate" dir="auto"></div><button id="qReadMore" hidden>${tr('Read all','查看全文','النص الكامل')}</button></div>
        <p id="qHint" hidden></p></div>
      <div class="q-base">
        <div class="q-stream"><button id="qMode"></button><button id="qLocation"></button><button id="qAuto"></button></div>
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
      <header class="q-head"><div><h1>${langTitle}</h1><p>${tr(totals.all+' clips · '+totals.surah+' surahs · '+totals.dua+' supplications',totals.all+' 条短片 · '+totals.surah+' 章 · '+totals.dua+' 条祈求词',totals.all+' مقطعًا · '+totals.surah+' سورة · '+totals.dua+' دعاء')}</p></div>
        <button id="qBrowse">${grid}${more}</button></header>
      <div id="qReadingPrefs"><button id="qSetup" aria-haspopup="dialog"></button><div>
        <button id="qRomanToggle">${tr('Latin','拉丁注音','النطق')}</button><button id="qMeaningToggle"></button>
      </div></div>
      <section id="qNow" aria-label="${tr('For this moment','此刻推荐','اقتراحات الآن')}"></section>
      <div class="q-shortcuts" id="qShortcuts"><button id="qBed">${moon} ${tr('Bedtime · 3 surahs','睡前三章','سور قبل النوم')} <bdi>1:32</bdi></button>
      <button id="qDaily">${icon('book')} ${dua}</button><button id="qWhole"></button></div>
      <div class="q-tabs">
        <button id="qLearn" aria-pressed="true">${tr('Word connections','对照听辨','روابط الكلمات')}</button>
        <button id="qFollow" aria-pressed="false">${tr('Read along','逐句跟读','تابع النص')}</button>
        <button id="qReview" aria-pressed="false"></button>
      </div>
      <div id="qBody"></div>
      <div id="qClipWarning" role="alert"></div><div id="qLocal" role="status"></div>
    </section>`;
  const video=$('qScene'), range=$('qSeek');
  const nowPanel=window.quranNow({picks,adaptive,getFeed:()=>feed,getTrack:()=>track,dialog,dismiss,
    advance:()=>{step(1,true);bringPlayer();},icon,tr,lang});
  // Merge covered ranges so seeking over the same audio cannot inflate completion.
  const impression=()=>({anchor:null,spans:[],counted:false,replayed:false,generation:picks.generation});
  let heard=impression();
  const heardKeys=new Set();
  function resetMeter(){
    heardKeys.clear();heard=impression();
  }
  function measuring(){
    if(heard.generation!==picks.generation)resetMeter();
    return picks.enabled&&!!track.reel;
  }
  function checkReplay(until){
    if(until==null||!measuring()||heard.replayFrom==null||
       until-heard.replayFrom<.4||document.hidden)return;
    heard.replayed=true;heard.replayFrom=null;
    picks.note(track.reel,'replay',0,heard.slot);
    nowPanel.paint();
  }
  function meter(until=voice.position()){
    if(!measuring())return;
    checkReplay(until);
    if(heard.anchor!=null&&until>heard.anchor){
      const merged=[];
      for(const [a,b] of [...heard.spans,[heard.anchor,until]].sort((a,b)=>a[0]-b[0])){
        const prev=merged.at(-1);
        if(prev&&prev[1]>=a)prev[1]=Math.max(prev[1],b);else merged.push([a,b]);
      }
      heard.spans=merged;
      if(merged.some(([a,b])=>b-a>=.4))heardKeys.add(track.reel.key);
    }
    heard.anchor=heard.replayFrom=null;
  }
  function finishListening(){
    if(!measuring()||heard.counted||!heard.spans.length||document.hidden)return;
    heard.counted=true;
    const seconds=heard.spans.reduce((total,[a,b])=>total+b-a,0);
    picks.note(track.reel,'listen',seconds/duration(track),heard.slot);
    const ratio=seconds/duration(track);
    if(seconds>=.4&&(ratio>=.8||ratio<=.2))adaptive.note('view',track.reel.key,ratio>=.8);
  }
  function heardAnswer(id,ok){
    adaptive.note('listen',id,ok);
    nowPanel.paint();
  }
  $('qSources').textContent=tr('Recordings, sources & credits','译文、注音与录音出处','التسجيلات والمصادر والحقوق');
  const credit=x=>x.verseFiles?'Mishary Alafasy · Tanzil':x.commons?'Aaqib Azeez · Tanzil':'Muhammad Jumah · OpenDua';
  $('qNotes').innerHTML=`<p>${tr('Short study cues may refer to a group of verses. OD-001 and OD-124 include a repeated phrase in the audio.','简短提示用于助记，有些提示概括连续几节。OD-001 和 OD-124 的诵读包含短语复读，原文只列一次。','العبارات الموجزة تعين على التعلّم وقد تتعلق بعدة آيات. يكرّر القارئ عبارة في التسجيلين OD-001 وOD-124.')}</p>
    <p>${tr('Surahs 2–77 use streamed verse recordings. Study cues are not translations. Long verses have timed pages, with approximate breaks when alignment is unavailable.','第 2–77 章按节在线播放。文字提示供学习参考，长节分屏显示，未对齐的部分按词数估算换页时间。','تُبثّ السور ٢–٧٧ آيةً آيةً. العناوين للتعلّم، وتوقيت الانتقال داخل الآية الطويلة تقريبي عند غياب المحاذاة.')}</p>
    <p><a href="https://everyayah.com/data/Alafasy_128kbps/">Mishary Rashid Alafasy · EveryAyah</a> · <a href="https://quran.com/">Quran.com</a> · <a href="https://tanzil.net/">Tanzil</a> · <a href="https://github.com/cpfair/quran-align">Caption timing adapted from cpfair/quran-align</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>
    <div>${catalog.map(x=>'<a rel="noreferrer" href="'+(x.verseFiles?x.audio:x.commons||'https://opendua.org/dua/'+x.slug)+'">'+t(x.title)+' · <bdi>'+x.source+'</bdi></a>').join('')}</div>`;
  for(const el of document.querySelectorAll('#qPlayer button[aria-label]')) el.title=el.ariaLabel||el.getAttribute('aria-label');
  function syncUrl() {
    const url=new URL(location.href);
    url.searchParams.delete(track.reel?'clip':'reel');
    url.searchParams.set(track.reel?'reel':'clip',track.reel?.key||track.id);
    url.searchParams.delete('verse');
    url.searchParams.delete('place');
    if(tab==='Review')url.searchParams.set('mode','review');
    else url.searchParams.delete('mode');
    history.replaceState(null,'',url);
  }
  const bookmark=()=>track.reel?.key||track.id;
  function fav(){
    const yes=state.saved.includes(bookmark());
    $('qFav').setAttribute('aria-pressed',yes);
    $('qFav').title=yes?tr('Remove bookmark','取消收藏','إلغاء الحفظ'):tr('Save this clip','收藏这段','احفظ المقطع');
    $('qFav').setAttribute('aria-label',$('qFav').title);
  }
  const sights=window.openSightBrowser({dialog,svg,select(r){
    dismiss();
    feed=newFeed(feed.mode===item(r.id).kind?feed.mode:'all',r.key);
    choose(F.cut(r),true);
    bringPlayer();
  }});
  function syncTrack(){
    $('qTip').hidden=!track.reel||(mobile.active?!!current:!!prefs?.last);
    const scene=track.reel?.scene||Q.themes[track.id];
    sights.sync(scene);
    const path='assets/quran/'+scene;
    if(video.getAttribute('poster')!==path+'.jpg') {
      video.poster=path+'.jpg';
      video.src=path+'.mp4';
    }
    $('qLibrary').querySelector('span').textContent=track.kind==='surah'?surah+' · '+track.id:dua;
    $('qTitle').textContent=t(track.title);
    const chapter=track.reel && track.kind==='surah';
    const full=tr('Full surah','听完整章','السورة كاملة');
    const back=tr('Back to clips','回到短片','العودة للمقاطع');
    $('qTitle').title=chapter?full:more;
    $('qWhole').hidden=!!track.reel&&!chapter;
    $('qWhole').textContent=chapter?full:back;
    $('qMode').innerHTML=types[feed.mode]+' '+icon('down');
    if(!track.reel) $('qMode').textContent=back;
    showAuto();
    range.max=duration(track);
    $('qLength').textContent=time(Math.round(duration(track)));
    $('qError').hidden=true;
    $('qClipWarning').textContent='';
    current=null;
    fav();
    nowPanel.paint();
    syncLine();
    renderTab();
  }
  // Chapters 78–89 use one study topic per editorial group, even in full-chapter mode.
  function studyHint(c){
    if(!c.theme&&(!c.n||!(+track.id>=78&&+track.id<=89)))return t(c.hint);
    return tr('Passage theme','本段主题','موضوع المقطع')+' · '+t(c.hint);
  }
  let pageIndex=-1;
  function syncLine(){
    range.value=position-start(track);
    range.style.setProperty('--read',100*(position-start(track))/duration(track)+'%');
    $('qAt').textContent=position>=end(track)-.001?$('qLength').textContent:time(position-start(track));
    const next=Q.cueAt(track,position);
    const page=next.pages?Math.max(0,next.pages.findLastIndex(p=>p[0]<=position)):-1;
    if(next===current&&pageIndex===page){reading.tick(position);return;}
    pageIndex=page;
    current=next;
    if(state.last!==track.id){state.last=track.id;save();}
    const text=page<0?current.ar:current.pages[page][1];
    $('qText').textContent=text;
    $('qVerse').className=text.length>70?'long':text.length>43?'medium':'';
    $('qHint').textContent=studyHint(current);
    reading.show(track.id,current,page);
    $('qNumber').textContent=track.kind==='surah'?(current.n?track.id+':'+current.n:tr('Opening','开篇词','الافتتاح')):'';
    if(page>=0)$('qNumber').textContent+='  ·  '+(page+1)+'/'+current.pages.length;
    $('qNumber').dir='ltr';
    for(const el of document.querySelectorAll('.q-line')) el.setAttribute('aria-current',el.dataset.line===String(current.n));
    reading.tick(position);
  }
  function showAuto(){
    $('qAuto').hidden=!track.reel;
    $('qAuto').textContent=tr('Autoplay','自动连播','تشغيل تلقائي');
    $('qAuto').setAttribute('aria-pressed',auto);
  }
  let preview=false,singleLine=false;
  function showStatus(){
    $('qPlay').innerHTML=playing?pauseIcon:icon('play');
    $('qPlay').setAttribute('aria-label',playing?pause:play);
    $('qPlay').title=playing?pause:play;
    $('qBed').setAttribute('aria-pressed',trilogy);
    $('qLoop').setAttribute('aria-pressed',looping);
    if(playing)$('qTip').hidden=true;
    for(const line of document.querySelectorAll('.q-line')){
      line.setAttribute('aria-pressed',playing&&singleLine&&line.dataset.line===String(current.n));
    }
    // Silent previews never advance the recitation or count as a listen.
    if((!playing&&!preview)||motion.matches||mobile.visible||sheet.open||document.hidden)video.pause();
    else video.play().catch(()=>{}); // The poster stays if motion is unavailable.
  }
  function pauseMain(){
    preview=false;
    cancelAnimationFrame(frame);
    if(playing){meter();position=voice.position()??position;}
    stopAux();
    voice.stop();
    playing=false;
    syncLine();
    showStatus();
  }
  function tick(){
    if(!playing) return;
    position=voice.position()??position;
    if(heard.replayFrom!=null)checkReplay(position);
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
    singleLine=single;
    preview=false;
    stopAux();
    cancelAnimationFrame(frame);
    if(playing)meter();
    if(position>=end(track)-0.035){
      position=start(track);
    }
    syncLine();
    const segmentStart=current.start;
    const target=looping||single ? current.end : trilogy ? end(item('114')) : end(track);
    playing=true;
    $('qError').hidden=true;
    showStatus();
    voice.play(track.audio,position,target,1,{
      start(){
        if(measuring()&&!single&&!trilogy){
          heard.slot ||= picks.context().slot;
          if(!looping)heard.anchor=position;
          const repeated=heard.spans.some(([a,b])=>a<=position&&position+.4<b);
          if(!heard.replayed&&(repeated||heard.returning))heard.replayFrom=position;
        }
        tick();
        if(track.reel&&!single&&!looping&&!navigator.connection?.saveData){
          const next=feed.at(1);
          const poster=new Image();
          poster.src='assets/quran/'+next.scene+'.jpg';
          if(auto&&!(track.verseFiles&&track.cues.length>1)){
            const source=item(next.id);
            voice.warm(source.audio,source.cues.find(c=>c.n===next.first)?.start||0);
          }
        }
      },
      end(){
        cancelAnimationFrame(frame);
        meter(target);
        if(looping&&!single) {position=segmentStart; run();return;}
        if(auto&&track.reel&&!single&&!trilogy&&!document.hidden&&!sheet.open&&!mobile.visible){step(1);return;}
        if(!single){finishListening();nowPanel.paint();}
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
  function choose(x,autoplay=false,all=false,from=start(x),returning=false) {
    mobile.hide(false);
    pauseMain();
    heard=impression();
    heard.returning=returning&&heardKeys.has(x.reel?.key);
    track=x;
    context=0;
    position=from;
    looping=false;
    trilogy=all;
    state.last=x.id;
    remember();
    save();
    syncUrl();
    syncTrack();
    showStatus();
    if(autoplay) run();
  }
  function step(n,swipe=false,travel=0) {
    // Honor the visible next preview. Apply this listen to the suggestion after it.
    const reel=track.reel?feed.move(n):feed.at();
    const slide=mobile.active&&!motion.matches;
    const previous=video.poster;
    const height=slide?player.clientHeight:0;
    if(n===1&&track.reel){meter();finishListening();}
    const autoplay=swipe||navigator.userActivation?.hasBeenActive!==false||playing;
    const silent=preview&&!autoplay;
    choose(F.cut(reel),autoplay,false,undefined,n<0);
    if(silent){preview=true;showStatus();}
    if(slide){
      const behind=$('qBehind');
      behind.style.backgroundImage='url("'+previous+'")';
      const pan=(el,from,to)=>el.animate?.([{transform:'translateY('+from+'px)',opacity:1},{transform:'translateY('+to+'px)',opacity:1}],
        {duration:240,easing:'cubic-bezier(.22,.75,.24,1)'});
      pan(behind,travel,-n*height);
      pan(video,n*height+travel,0);
      $('qVerse').animate?.([{opacity:0,transform:'translateY('+(n*24)+'px)'},{opacity:1,transform:'none'}],{duration:250});
    }else if(!motion.matches)for(const el of [video,$('qVerse')]){
      el.animate?.([{transform:'translateY('+(n*26)+'%)',opacity:.35},{transform:'translateY(0)',opacity:1}],{duration:235,easing:'ease-out'});
    }
  }
  $('qAuto').onclick=()=>{auto=!auto;remember();showAuto();};
  $('qWhole').onclick=()=>{
    if(track.reel)return choose(item(track.id),true);
    const r=reels.find(r=>r.id===track.id&&r.first<=Math.max(1,current.n)&&r.last>=Math.max(1,current.n));
    if(r&&feed.at().key!==r.key)feed=newFeed(feed.mode===track.kind?feed.mode:'all',r.key);
    choose(F.cut(feed.at()),true);
  };
  $('qMode').onclick=()=>{
    if(!track.reel){$('qWhole').click();return;}
    dialog(tr('Choose a feed','选择播放内容','اختر المقاطع'),Object.entries(types).map(([key,label])=>
      `<button class="q-track" data-mode="${key}" aria-current="${key===feed.mode}"><span>${label}</span><bdi>${reels.filter(r=>key==='all'||item(r.id).kind===key).length}</bdi>${icon('play')}</button>`).join(''));
    for(const b of sheet.querySelectorAll('[data-mode]')) b.onclick=()=>{
      dismiss();
      if(feed.mode!==b.dataset.mode) feed=newFeed(b.dataset.mode);
      choose(F.cut(feed.at()),true);
    };
  };
  let ignoreTapUntil=0;
  $('qSwipe').onclick=()=>{if(Date.now()>=ignoreTapUntil)$('qPlay').click();};
  $('qPrev').onclick=()=>step(-1);
  $('qNext').onclick=()=>step(1);
  $('qPlay').onclick=()=>{
    if(playing)return pauseMain();
    bringPlayer();
    run();
  };
  $('qBed').onclick=()=>{
    if(trilogy){
      if(mobile.visible)mobile.hide(false);
      if(playing)pauseMain();else run();
    }
    else choose(item('112'),true,true);
  };
  $('qLoop').onclick=()=>{
    const live=playing;
    pauseMain();
    trilogy=false;
    looping=!looping;
    if(looping)position=current.start;
    if(live||looping) run(); else showStatus();
  };
  $('qFav').onclick=()=>{
    state.saved=state.saved.includes(bookmark())?state.saved.filter(id=>id!==bookmark()):[...state.saved,bookmark()];
    if(track.reel)picks.note(track.reel,state.saved.includes(bookmark())?'save':'unsave');
    fav();save();nowPanel.paint();
  };
  $('qHide').onclick=()=>{
    $('qVerse').hidden=!$('qVerse').hidden;reading.schedule();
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
  let touch,wheelTimer,locked=false,delta=0,travel=0;
  const player=$('qPlayer');
  function drag(y){
    travel=y;
    if(motion.matches&&y)return;
    $('qBehind').classList.toggle('dragging',!!y);
    if(y){
      const r=feed.at(track.reel?(y<0?1:-1):0);
      $('qBehind').style.backgroundImage='url("assets/quran/'+r.scene+'.jpg")';
    }
    $('qBehind').style.transform=mobile.active&&y?'translateY('+(y-Math.sign(y)*player.clientHeight)+'px)':'';
    for(const el of [video,$('qVerse')]) el.style.transform=y?'translateY('+y+'px)':'';
  }
  player.addEventListener('touchstart',e=>{
    ignoreTapUntil=0;
    touch=e.target.closest('button,input,a')||e.touches.length!==1?null:e.touches[0];
  },{passive:true});
  player.addEventListener('touchmove',e=>{
    if(!touch||e.touches.length!==1){touch=null;drag(0);return;}
    const dy=e.touches[0].clientY-touch.clientY,dx=e.touches[0].clientX-touch.clientX;
    if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){
      ignoreTapUntil=Date.now()+400;
      drag(Math.sign(dy)*Math.min(player.clientHeight*.85,Math.abs(dy)*(mobile.active ? .92 : .6)));
    }else if(travel)drag(0);
  },{passive:true});
  player.addEventListener('touchcancel',()=>{touch=null;drag(0);});
  player.addEventListener('touchend',e=>{
    if(!touch) return;
    const x=e.changedTouches[0].clientX-touch.clientX, y=e.changedTouches[0].clientY-touch.clientY;
    const offset=travel;
    drag(0);
    if(Math.abs(y)>48 && Math.abs(y)>1.35*Math.abs(x)) {
      ignoreTapUntil=Date.now()+400;
      if(e.cancelable)e.preventDefault();
      step(y<0?1:-1,true,offset);
    }
    touch=null;
  },{passive:false});
  player.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||sheet.open||mobile.visible)return;
    e.preventDefault();
    clearTimeout(wheelTimer);
    wheelTimer=setTimeout(()=>{locked=false;delta=0;},170);
    delta+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?500:1);
    if(!locked&&Math.abs(delta)>=40){locked=true;step(delta>0?1:-1);}
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(sheet.open||mobile.visible||document.querySelector('.tl-settings[open],#voiceCoach[open]')||e.target.closest?.('input,select,summary')||(e.code==='Space'&&e.target.closest?.('button,a'))||e.metaKey||e.ctrlKey||e.altKey) return;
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
    const highlights=reels.filter(r=>r.featured);
    const tabs={all:tr('Surahs','章节','السور')+' '+totals.surah,
      highlights:tr('Picks','精选','مختارات')+' '+highlights.length,
      daily:tr('Duas','祈求','الأدعية')+' '+totals.dua,saved:tr('Saved','收藏','المحفوظات')};
    dialog(more,`<div class="q-tabs q-library-tabs">${Object.entries(tabs).map(([k,title])=>`<button data-filter="${k}">${title}</button>`).join('')}</div><input id="qSearch" type="search" aria-label="${more}" placeholder="${tr('Find a surah, verse (2:255) or occasion','搜索章名、节号（2:255）或场景','ابحث بالسورة أو الآية (2:255) أو المناسبة')}"><div id="qLibraryList"></div><p class="q-note" role="status" id="qNoMatch" hidden>${tr('No matches in this tab. Try another title or number.','当前分类没有匹配项，请换个名称或编号。','لا توجد نتائج في هذا القسم. جرّب اسمًا أو رقمًا آخر.')}</p>`);
    function show(f){
      for(const b of sheet.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed',b.dataset.filter===f);
      const tracks=f==='highlights'?highlights.map(F.cut):f==='saved'?state.saved.map(key=>F.byKey.has(key)?F.cut(F.byKey.get(key)):item(key)):
        catalog.filter(x=>x.kind===(f==='all'?'surah':'dua'));
      tracks.sort((a,b)=>a.kind!==b.kind?(a.kind==='surah'?-1:1):a.kind==='surah'?+a.id- +b.id:a.id.localeCompare(b.id));
      const list=$('qLibraryList'),field=$('qSearch');
      const simple=s=>Q.plain(s).normalize('NFD').replace(/\p{Mark}/gu,'').toLowerCase().replace(/[٠-٩]/g,x=>x.charCodeAt(0)-1632);
      const search=tracks.map(x=>simple([x.id,...x.title,...x.cues.map(c=>c.ar),
        ...(x.reel?[...x.cues[0].hint,...window.QuranTopics.tags[x.reel.key].flatMap(k=>window.QuranTopics.labels[k])]:[])].join(' ')));
      const row=x=>{
        const r=x.reel,key=r?.key||x.id;
        const ref=x.id+(r?':'+r.first+(r.last!==r.first?'–'+r.last:''):'');
        const title=r?.featured?t(x.cues[0].hint):t(x.title);
        const sub=x.kind==='dua'?dua:(r?.featured?t(x.title):surah)+' · <bdi dir="ltr">'+ref+'</bdi>';
        return `<button data-id="${key}" class="q-track" aria-current="${key===bookmark()}">
          <img loading="lazy" src="assets/quran/${r?.scene||Q.themes[x.id]}.jpg" alt=""><span>${title}<small>${sub}</small></span>
          <bdi dir="ltr">${time(Math.round(duration(x)))}</bdi>${icon('play')}</button>`;
      };
      field.oninput=()=>{
        const q=simple(field.value.trim());
        const pair=/^(\d+)[：:](\d+)$/.exec(q);
        let rows;
        if(pair&&f==='all'){
          const r=reels.find(r=>r.id===pair[1]&&r.first<=+pair[2]&&r.last>=+pair[2]);
          rows=r?[F.cut(r)]:[];
        }else rows=tracks.filter((x,i)=>pair?x.id===pair[1]&&x.reel?.first<=+pair[2]&&x.reel.last>=+pair[2]:
          /^\d+$/.test(q)&&x.kind==='surah'?x.id===q:search[i].includes(q));
        list.innerHTML=rows.map(row).join('');
        if(!tracks.length&&f==='saved')list.innerHTML='<p class="q-note">'+tr('Bookmark a clip with the ribbon above the words.','点播放器右上方的书签，收藏想再听的片段。','احفظ مقطعًا من علامة الحفظ أعلى النص.')+'</p>';
        $('qNoMatch').hidden=!tracks.length||!!rows.length;
      };
      field.oninput();
      list.onclick=e=>{
        const id=e.target.closest('button[data-id]')?.dataset.id;
        if(!id)return;
        dismiss();
        const saved=F.byKey.get(id);
        if(saved) {
          const mode=feed.mode===item(saved.id).kind?feed.mode:'all';
          feed=newFeed(mode,saved.key);
          choose(F.cut(saved),true);
        }else choose(item(id),true);
        bringPlayer();
      };
    }
    for(const b of sheet.querySelectorAll('[data-filter]')) b.onclick=()=>show(b.dataset.filter);
    show(filter);
  }
  function bringPlayer(){
    if(!mobile.active&&$('qPlayer').getBoundingClientRect().top<0) $('qPlayer').scrollIntoView({block:'start'});
  }
  $('qToWords').onclick=()=>{
    if(mobile.active){tab='Follow';mobile.open('study');return;}
    tab='Learn';
    renderTab();
    $($('qLearn').hidden?'qFollow':'qLearn').focus({preventScroll:true});
    $('qLearn').closest('.q-panel').scrollIntoView({block:'start'});
  };
  $('qReadMore').onclick=()=>{
    tab='Follow';
    if(mobile.active)mobile.open('study');else renderTab();
    const meaning=$('qBody').querySelector('.q-line[aria-current=true] .q-meaning-text');
    if(meaning)meaning.scrollIntoView({block:'center'});
  };
  $('qBrowse').onclick=()=>library();
  $('qDaily').onclick=()=>library('daily');
  $('qLibrary').onclick=()=>library(track.kind==='surah'?'all':'daily');
  $('qTitle').onclick=()=>track.reel&&track.kind==='surah'?$('qWhole').click():$('qLibrary').click();
  $('qBed').addEventListener('click',bringPlayer);
  let tab=query.get('mode')==='review'?'Review':'Follow',selected=Q.motifs[0],aux=null,context=0;
  let beforePhrase=null,phraseFrame;
  function stopAux(){
    if(aux){voice.stop();aux.querySelector('svg')?.remove();aux.insertAdjacentHTML('afterbegin',icon('play'));aux.setAttribute('aria-pressed',false);aux=null;}
    if(beforePhrase!==null){
      cancelAnimationFrame(phraseFrame);
      position=beforePhrase;
      beforePhrase=null;
      syncLine();
    }
  }
  function excerpt(r,button,complete,from,to){
    if(button===aux){stopAux();return;}
    pauseMain();
    stopAux();
    const warning=sheet.open?$('qAudioWarning'):$('qClipWarning');
    warning.textContent='';
    aux=button;
    aux.querySelector('svg')?.remove();aux.insertAdjacentHTML('afterbegin',icon('stop'));
    aux.setAttribute('aria-pressed',true);
    const x=item(r[0]),c=cue(r);
    voice.play(x.audio,from??c.start,to??c.end,1,{
      start(){
        if(from==null)return;
        // Preview the selected phrase in both captions without losing the
        // listener's place in the full recording.
        beforePhrase=position;
        function followPhrase(){
          if(aux!==button)return;
          position=Math.min(to-.001,voice.position()??from);
          syncLine();
          phraseFrame=requestAnimationFrame(followPhrase);
        }
        followPhrase();
      },
      end(){stopAux();complete?.();},
      error(){stopAux(); warning.innerHTML=err+' '+original(x,c);}
    });
  }
  const format=d=>new Date(d).toLocaleString(lang,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  function renderTab() {
    stopAux();
    const due=Q.queue(state.cards);
    $('qReview').textContent=review+(due.length?' · '+due.length:'');
    const related=Q.listFor(track.id).filter(m=>m.refs.some(([id,n])=>id===track.id&&track.cues.some(c=>c.n===n)));
    $('qLearn').hidden=false;
    $('qLearn').textContent=mobile.active||!related.length?tr('Listen','听辨','الاستماع'):tr('Word connections','对照听辨','روابط الكلمات');
    const activeTab=tab==='Learn'&&$('qLearn').hidden?'Follow':tab;
    if(!mobile.active)$('qToWords').firstChild.nodeValue=related.length?tr('Practice','练习','تدرّب'):tr('Read','跟读','اقرأ');
    for(const name of ['Learn','Follow','Review']){
      const b=$('q'+name);
      b.setAttribute('aria-pressed',activeTab===name);
      b.onclick=()=>{
        if(mobile.visible){
          if(playing)pauseMain();
          $('qDrawer').scrollTop=0;
        }
        tab=name;
        const url=new URL(location.href);
        if(name==='Review')url.searchParams.set('mode','review');
        else url.searchParams.delete('mode');
        history.replaceState(null,'',url);
        renderTab();
      };
    }
    const body=$('qBody');
    if(mobile.active&&(!mobile.visible||$('qDrawer').dataset.view!=='study')){
      body.replaceChildren();
      return;
    }
    const address=track.kind==='surah'?'https://quran.com/'+track.id:'https://opendua.org/dua/'+track.slug;
    if(activeTab==='Follow'){
      const note=reading.latin?tr('Tap to listen. Hold ā, ī and ū longer.','点句子听原声，ā、ī、ū 拉长读。','اضغط للاستماع. مدّ ā وī وū.'):
        tr('Tap a line to listen.','点一句，听一句。','اضغط على السطر للاستماع.');
      body.innerHTML=`<div class="q-meta">${note}
        <a href="${address}" target="_blank" rel="noreferrer">${tr('Source','看出处','المصدر')} ↗</a></div>
        <div class="q-text-list">${track.cues.map(c=>{
          const line=reading.follow(track.id,c);
          return `<div class="q-unit"><button class="q-line" data-line="${c.n}" aria-current="${current===c}">
            <span>${c.n||icon('play')}</span><span>${ar(c.ar)}${line.content}</span>
          </button>${line.extra}</div>`;
        }).join('')}</div>
        ${reading.level==='independent'?'':'<div class="q-next-level"><span id="qMilestone"></span><button id="qAdvance" hidden></button></div>'}`;
      reading.bind(track,(r,b,a,z)=>excerpt(r,b,null,a,z),updateReading,adaptive,nowPanel.paint);
      for(const b of body.querySelectorAll('[data-voice]'))b.onclick=()=>{
        pauseMain();
        const lesson=track,c=lesson.cues.find(c=>c.n===+b.dataset.voice);
        const info=window.QuranReading.lookup(lesson.id,c),key=lesson.id+':'+c.n;
        window.VoiceCoach.open({
          lang:'ar',key,text:c.ar,latin:info.tokens.join(' '),meaning:info[reading.teach],
          tokens:info.tokens,times:info.times,url:window.quranFile(lesson,c),
          from:lesson.verseFiles?0:c.start,to:lesson.verseFiles?undefined:c.end,
          surah:lesson.kind==='surah'?Number(lesson.id):null,ayah:c.n,
          onResult({reliable,score}){
            if(lesson!==track||!reliable||!Number.isFinite(score)||score<0||score>100)return;
            if(score>=48&&score<74)return;
            adaptive.note('speech',key,score>=74);
            nowPanel.paint();
          }
        });
      };
      reading.tick(position);
      for(const b of body.querySelectorAll('[data-line]')) b.onclick=()=>{
        if(playing&&current.n===+b.dataset.line&&singleLine){pauseMain();return;}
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
          <span>${ar(m.ar)}${reading.roman(m.latin||Q.endings.map(x=>x.latin).join(' / '))}<small>${skill==='recall'?recall:m.id==='endings'?endingLabel:listen}</small></span>
          <span>${Date.parse(card.due)<=Date.now()?tr('Due now','现在复习','حان الموعد'):format(card.due)}</span>${icon('arrow')}</button>`).join(''):
          '<button class="q-primary" id="qBegin">'+listen+' '+icon('arrow')+'</button>'}
        <div class="q-meta">${tr('Saved in this browser only','仅保存在此浏览器','محفوظ في هذا المتصفح فقط')}
        <button id="qReset">${tr('Clear my data','清除本地记录','امسح بياناتي')}</button></div>`;
      for(const b of body.querySelectorAll('[data-index]')) b.onclick=()=>{
        const {m,skill}=graded[b.dataset.index];
        practice(m,skill);
      };
      if($('qBegin')) $('qBegin').onclick=()=>practice(related[0]||Q.motifs[0],'listen');
      $('qReset').onclick=()=>{
        dialog(tr('Clear this channel?','清除本频道的记录？','هل تمسح بيانات هذا القسم؟'),
          '<p class="q-note">'+tr('This clears this channel’s saved clips, reviews, location and listening preferences.','将清除本频道的收藏、复习进度、位置信息和收听偏好。','ستُحذف المقاطع المحفوظة والمراجعات والموقع وتفضيلات الاستماع لهذا القسم.')+'</p><button class="q-primary" id="qConfirm">'+tr('Clear data','确认清除','مسح البيانات')+'</button>');
        $('qConfirm').onclick=()=>{
          Object.assign(state,{saved:[],cards:{},last:'113'});
          try{store.removeItem(Q.key);store.removeItem(feedKey);}catch{}
          reading.reset();current=null;syncLine();picks.clear(true);adaptive.clear();resetMeter();
          fav();dismiss();nowPanel.paint();
        };
      };
      return;
    }
    if(!related.length)return window.quranRecognize({body,track,current,dialog,excerpt,tr,icon,stopAux,reading,heardAnswer});
    if(!related.includes(selected)) {selected=related[0];context=0;}
    const m=selected;
    const pair=Q.pair(m,track.id,context,track.cues);
    body.innerHTML=`
      <div class="q-words">${related.map(x=>`<button aria-pressed="${m===x}" data-motif="${x.id}">${ar(x.ar)}${reading.roman(x.latin)}</button>`).join('')}</div>
      <div class="q-meaning"><span><bdi dir="ltr">${m.latin}</bdi> · ${reading.lesson(m.hint)}</span>
        ${m.refs.length>2?'<button id="qContext">'+tr('Another passage','换个场景','سياق آخر')+' <bdi>'+(context+1)+' / '+(m.refs.length-1)+'</bdi> '+icon('arrow')+'</button>':''}
      </div>
      <div class="q-pairs">${pair.map((r,i)=>`<div><button class="q-sample" data-ref="${i}" aria-label="${play+' '+t(item(r[0]).title)}">${icon('play')}</button>
        <div><button class="q-link" data-jump="${i}">${name(r)} ↗</button>${ref(r,m)}${reading.text(r[0],cue(r))}</div></div>`).join('')}</div>
      <div class="q-actions"><button id="qListen" class="q-primary">${icon('audio')}${Q.target(m,'listen',pair)==='endings'?endingLabel:listen}</button>
      <button id="qRecall">${recall} ${icon('arrow')}</button></div>
      <div class="q-meta"><span>${credit(track)}</span><a href="#qCredits" id="qMore">${tr('Sources','出处','المصادر')}</a></div>`;
    $('qMore').onclick=e=>{
      if(mobile.active){e.preventDefault();stopAux();mobile.open('menu');}
      $('qCredits').open=true;
      if(mobile.active)$('qCredits').scrollIntoView({block:'start'});
    };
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
    const [a,b]=Q.pair(m,track.id,tab==='Learn'?context:count,track.cues);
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
    const answers=options.map((o,i)=>`<button data-answer="${i}" disabled>${ar(o.ar)}${reading.roman(o.latin)}<small>${reading.lesson(o.hint)}</small></button>`).join('');
    dialog(compare?endingLabel:hearing?listen:recall,`<div class="q-task"><p class="q-note" id="qPrompt">${question}</p><div id="qAudioWarning" role="alert"></div>
      ${hearing?'':'<strong>'+reading.lesson(m.hint)+'</strong>'}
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
      $('qPrompt').textContent=compare?tr('Same opening, different last word.','开头相同，结尾不同。','البداية واحدة والكلمة الأخيرة مختلفة.'):reading.lesson(word.hint);
      $('qResult').innerHTML=`<div class="q-solution"><bdi>${name(r)}</bdi>${ref(r,word)}${reading.text(r[0],cue(r))}<bdi dir="ltr">${word.latin}</bdi> · ${reading.lesson(word.hint)}</div>
        <div class="q-feedback" id="qFeedback"></div><button class="q-go" id="qGoto">${tr('Open this passage','回到这一段','افتح المقطع')} ${icon('arrow')}</button>`;
      $('qGoto').onclick=()=>{dismiss();choose(item(r[0]),false,false,cue(r).start);bringPlayer();};
    }
    function answer(yes) {
      if(hearing)heardAnswer(r.join(':'),yes);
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
  window.addEventListener('storage',event=>{
    if(event.key===window.TikLearner.key&&!sheet.open){
      reading.refresh();updateReading();return;
    }
    if(event.key!==null&&![window.QuranPicks.profileKey,window.QuranPicks.locationKey,window.QuranDifficulty.key].includes(event.key))return;
    picks.sync();measuring();nowPanel.paint();
    if(sheet.open&&$('qpLearn'))dismiss();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) pauseMain();
    else if(!sheet.open){picks.sync();measuring();nowPanel.paint();if(tab==='Review')renderTab();if(preview)showStatus();}
  });
  window.addEventListener('pagehide',pauseMain);
  let updatedMinute=Math.floor(Date.now()/60000);
  setInterval(()=>{
    if(!document.hidden&&!sheet.open){
      const minute=Math.floor(Date.now()/60000);
      if(minute!==updatedMinute){updatedMinute=minute;nowPanel.paint();}
      const due=Q.queue(state.cards);
      const label=review+(due.length?' · '+due.length:'');
      if($('qReview').textContent!==label){
        $('qReview').textContent=label;
        if(tab==='Review') renderTab();
      }
    }
  },15000);
  const mobile=window.quranMobile({tr,lang,icon,svg,openLibrary:library,renderTab,
    suspend(){
      const snapshot={playing,preview,trilogy,looping};
      pauseMain();
      snapshot.position=position;
      return snapshot;
    },
    restore(snapshot){
      position=snapshot.position;
      trilogy=snapshot.trilogy;
      looping=snapshot.looping;
      syncLine();
      if(snapshot.playing&&!document.hidden&&!sheet.open)run();
      else{preview=snapshot.preview&&mobile.active;showStatus();}
    },
    onClose(){
      pauseMain();
      if(tab==='Review'){tab='Follow';syncUrl();}
      if(mobile.active)$('qBody').replaceChildren();
    },
    onLayout(active){
      if(!active){
        preview=false;
        $('qToWords').innerHTML=tr('Practice','练习','تدرّب')+icon('down');
      }
      if(current){renderTab();showStatus();}
    }
  });
  function updateReading(){
    current=null;
    syncLine();
    renderTab();
    nowPanel.paint();
  }
  reading.controls(async()=>{
    const live=playing, silent=preview, wasLine=singleLine;
    pauseMain();
    if(await window.TikLearner.open('quran')){
      reading.refresh();
      updateReading();
    }
    if(live&&!document.hidden)run(wasLine);
    else{preview=silent;showStatus();}
  },updateReading);
  mobile.init();
  syncTrack();
  preview=mobile.active&&!navigator.connection?.saveData;
  showStatus();
  if(!query.has('verse'))syncUrl();
  if(['saved','highlights','all'].includes(query.get('mode')))library(query.get('mode'));
  if(query.get('mode')==='sights')sights.open(query.get('place'));
  if(query.get('mode')==='times')nowPanel.settings();
  if(query.get('mode')==='tune')nowPanel.tune();
  if(requested||query.has('clip'))remember();
  if(firstLesson){
    run();
    if(mobile.active){
      const tip=$('qTip');
      tip.textContent=tr('Swipe up · Tap Learn to repeat','上滑换一条 · 点「学习」跟读','مرّر لأعلى · اضغط على تعلّم للتكرار');
      tip.hidden=false;
      setTimeout(()=>{tip.hidden=true;},4300);
    }
  }
  else if(tab==='Review'){
    if(mobile.active)mobile.open('study');
    else $('qReview').scrollIntoView({block:'center'});
  }
}
