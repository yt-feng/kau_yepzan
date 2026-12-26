// Today is a launcher for the same lessons and records used in each course.
window.startToday=function(root,signal){
  'use strict';
  const {lang,tr,icon}=window.tiktalk;
  const C=window.LearningCore, Z=window.ChinesePractice, M=window.PianoPractice, Q=window.QuranStudy;
  const learner=window.TikLearner;
  const c=window.LEARNING_COPY[lang], goals=window.practiceLabels();
  const titles={zh:tr('Chinese','学中文','الصينية'),en:tr('English','学英语','الإنجليزية'),
    music:tr('Piano','钢琴','البيانو'),quran:tr('Quran Arabic','古兰经阿语','لغة القرآن')};
  if(lang==='zh')titles.arabic='学阿拉伯语';
  const topics=id=>c.topics[C.TOPICS.indexOf(id)];
  const captions={ar:'العربية',en:'English',both:'العربية + English',zh:'中文',off:tr('Off','关闭','إيقاف')};
  const modes={melody:tr('Melody','弹旋律','اللحن'),ear:tr('By ear','听辨','بالسمع'),rhythm:tr('Rhythm','打节奏','الإيقاع')};
  const pieces={lake:tr('Star Lake','星湖','بحيرة النجوم'),path:tr('A Path of Light','浮光小径','درب من نور')};
  const catalog={zh:null,en:window.LEARN_VIDEO_DATA.items.map(i=>{
    const [level,topic,phrase,example]=window.LESSON_NOTES[i.id];
    return {...i,level,topic,phrase,example};
  })};
  const query=new URLSearchParams(location.search);
  // A shared subtitle choice is temporary until the learner changes the selector.
  let preview=Z.captions.includes(query.get('cc'))?query.get('cc'):null;
  let storage;
  try {storage=window.localStorage;} catch {}
  function get(key){try{return storage?.getItem('tiktalk.'+key);}catch{return null;}}
  function remember(key,value){try{storage.setItem('tiktalk.'+key,value);return true;}catch{return false;}}
  let teach=Z.resolve(storage,lang,query);
  if(!get('teach')||Z.languages.includes(query.get('teach')))Z.remember(storage,teach);
  const track=()=>course==='zh'?Z.keyFor(teach):course;
  const nameOfTrack=()=>teach==='en'?tr('Chinese in English','英语学中文','الصينية بالإنجليزية'):tr('Chinese in Arabic','阿语学中文','الصينية بالعربية');
  const valid=x=>Object.hasOwn(titles,x);
  let course=[query.get('course'),get('lastPath'),'zh'].find(valid);
  let choseQuranLevel=false;
  const settings=`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7h10m5 0h3M3 17h3m5 0h10"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/></svg>`;
  const paths={
    zh:'<path d="M5 8h14v8H5zM12 4v16"/>',
    en:'<path d="M4 12v-1m4 6V7m4 14V3m4 14V7m4 6v-2"/>',
    music:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16m6-16v16"/><path d="M9 5v8m6-8v8" stroke-width="3.8"/>',
    quran:'<path d="M12 8Q7 5 2 6v12q5-1 10 2 5-3 10-2V6q-5-1-10 2v12"/>',
    arabic:'<path d="M3 15v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/><path d="M11 13v4m2-6v8"/>'
  };
  const symbol=x=>`<svg class="tt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true">${paths[x]}</svg>`;
  const q=sel=>root.querySelector(sel);
  let audio, state, english, zh, current, plan;
  const temporary = {};
  const options=(values,name,selected)=>values.map(v=>`<option value="${v}" ${selected===v?'selected':''}>${name(v)}</option>`).join('');
  const bar=n=>tr('Bar '+n,'第 '+n+' 小节','المازورة '+n);
  const back=tr('Continue','继续学习','تابع');
  const playLesson=tr('Watch & practice','看视频，做练习','شاهد وتدرّب');
  const review=tr('Review now','现在复习','راجِع الآن');
  const listen=tr('Listen','听发音','استمع');
  function languageLesson({item,kind}){
    const isZh=course==='zh', due=kind==='review';
    const hint=goals.reason(item,state,topics);
    const cc=state.captions;
    const meaning=isZh?(cc==='both'?`<bdi lang="ar">${item.ar}</bdi> · <bdi lang="en">${item.en}</bdi>`:
      cc==='off'||cc==='zh'?'':`<bdi lang="${cc}">${item[cc]}</bdi>`):item.example;
    const translation=window.TikExamples.find(e=>e.id===item.id);
    const code=['ar','en','zh'].includes(state.exampleLanguage)?state.exampleLanguage:lang;
    const pic=item.id==='C02'||item.topic==='culture'?'souk.webp':
      item.topic==='food'||item.id==='A010'||item.id==='C03'?'cafe.webp':'city.webp';
    const params=new URLSearchParams();
    if(due)params.set('mode','review');
    else if(!isZh)params.set('play','round');
    if(isZh)params.set('teach',teach);
    if(isZh&&preview)params.set('cc',preview);
    if(isZh && temporary[track()]){
      params.set('cc',cc);
      params.set('focus',state.focus);
      if(state.topics.length===1)params.set('topic',state.topics[0]);
    }
    const url=(isZh?'chinese.html':'learn.html')+(params.size?'?'+params:'')+'#'+item.id;
    const question=tr('What did you hear?','听到了什么？','ماذا سمعت؟');
    return {kind,url,pic,thumb:isZh&&!due?'chinese/'+item.id+'.jpg':pic,
      title:due?question:isZh?item.zh:item.phrase, target:!due?course:lang,
      subtitle:due?'':isZh?(state.pinyin?item.pinyin:''):item.example,
      meaning:due?topics(item.topic):isZh?meaning:code!=='en'&&translation?`<bdi lang="${code}">${translation[code]}</bdi>`:'',
      action:due?review:kind==='resume'?back:isZh?playLesson:tr('Listen & build','听音拼句','استمع ورتّب'),
      meta:due?c.due:kind==='resume'?back:kind==='repeat'?tr('Practice again','再练一遍','تدرّب مجددًا'):hint,
      reason:hint,seconds:isZh&&!due?Math.ceil(item.seconds):0,
      sample:(isZh?'chinese/':'listening/')+item.id+'.mp3'};
  }
  function piano(){
    let done;
    try{done=JSON.parse(get('music.v1'));}catch{}
    const solved=new Set(Array.isArray(done)?done:[]);
    const saved=M.readLesson(new URLSearchParams(get('piano.resume')||''));
    const all=[];
    for(const song of Object.keys(pieces))for(const mode of M.modes){
      for(let i=1;i<=M.songs[song].bars.length;i++)all.push({song,mode,bar:i,key:M.keyFor(song,mode,i)});
    }
    const first=all.findIndex(x=>x.key===M.keyFor(saved.song,saved.mode,saved.bar));
    const order=all.slice(first).concat(all.slice(0,first));
    const fresh=order.filter(x=>!solved.has(x.key));
    return {total:all.length,count:all.length-fresh.length,rows:(fresh.length?fresh:order).map(({song,mode,bar:n})=>({
      url:`music.html?song=${song}&mode=${mode}&bar=${n}`,pic:'music/'+song+'.jpg',title:pieces[song],target:lang,
      subtitle:bar(n)+' · '+modes[mode],reason:modes[mode]+' · '+bar(n),meta:M.songs[song].bpm+' BPM',
      action:tr('Play this bar','练这一小节','اعزف هذه المازورة')
    }))};
  }
  function teacherCard(profile){
    if(!window.TeacherEntry?.eligible(profile))return null;
    const first=window.TeacherEntry.preview(profile);
    return {url:profile.course+'.html?lang=zh&mode=teacher',pic:first.cover,title:first.line,target:'ar-Latn',
      subtitle:first.focus,meaning:first.meaning.split(' · ').at(-1),meta:'中文老师带练',
      reason:first.meaning,action:'跟老师学',seconds:first.seconds};
  }
  function scripture(){
    const list=window.QuranCatalog, reels=window.QuranReels, s=Q.read(storage,list);
    let deck;
    try {deck=JSON.parse(get('quran.deck.1'));} catch {}
    const last=deck?.whole?null:reels.find(r=>r.key===deck?.last && r.id===s.last);
    const start=list.findIndex(x=>x.id===s.last);
    const due=Q.queue(s.cards).length;
    const picks=window.QuranPicks.open(storage);
    const profile=learner.read('quran');
    const ranking=window.QuranDifficulty.wrap(picks,()=>profile.level,
      window.QuranDifficulty.adapt(storage,()=>profile.level,()=>picks.enabled));
    const entries=new Map(list.map(x=>[x.id,x]));
    const now=picks.context();
    const resume=due||(!deck&&get('quran.v1')!=null)||(deck&&(!deck.at||Date.now()-deck.at<1800000));
    // A freshly chosen starting level takes priority over a difficult recent
    // clip. Keep the exact bookmark alongside it and leave reviews alone.
    const moveBookmark=resume&&!due&&choseQuranLevel&&profile.level!=='independent'&&
      (!last||!window.QuranDifficulty.fits(last,profile.level));
    const pool=reels.filter(r=>!['surah','dua'].includes(deck?.mode)||entries.get(r.id).kind===deck.mode);
    const seen=[],rows=[];
    // Stable suggestions for the cover. The player has a fresh randomized queue.
    for(let i=0;i<4;i++){
      const pinned=resume&&i===(moveBookmark?1:0);
      const reel=pinned?(last||reels.find(r=>r.id===list[start].id)):ranking.pick(pool,seen,()=>.5);
      const track=entries.get(reel.id);
      seen.push(reel);
      const index=pool.indexOf(reel);
      if(index>=0)pool.splice(index,1);
      const cue=track.cues.find(x=>x.n===reel.first)||track.cues[0];
      const hint=cue.hint[{en:0,zh:1,ar:2}[profile.teach]];
      const target=pinned&&!last?'clip='+track.id:'reel='+reel.key;
      const info=picks.evaluate(reel,now);
      const tag=tr(...window.QuranTopics.labels[info.tag]);
      const why=info.reason==='time'?tr(...window.QuranPicks.periods[now.slot]):info.reason==='taste'?
        tr('For you','按偏好','لك'):tr('Discover','发现','اكتشف');
      const note=why+' · '+tag;
      rows.push({url:'quran.html?'+target+(due&&!i?'&mode=review':''),pic:'quran/'+reel.scene+'.jpg',
        title:tr(...track.title),target:lang,subtitle:hint,
        reason:pinned?tr('Last listened','上次听到这里','آخر استماع'):note,meta:due&&!i?c.due:pinned?titles.quran:note,
        action:due&&!i?review:tr('Listen & learn','听诵练习','استمع وتعلّم')});
    }
    const teacher=teacherCard(profile);
    if(teacher){
      if(due)rows.splice(1,0,teacher);
      else if(moveBookmark)rows[0]=teacher;
      else rows.unshift(teacher);
    }
    return {rows,due};
  }
  function arabicPlan(){
    const base='arabic.html?lang=zh';
    // Keep the learner's Quran bookmark separate from the short video queue.
    const lessons=window.ArabicLessons||[];
    const levels={sound:'音节跟读',word:'单词跟读',verse:'整句跟读'};
    let saved;
    try{saved=JSON.parse(get('arabic.v1'));}catch{}
    const level=typeof saved?.level==='string'&&Object.hasOwn(levels,saved.level)?levels[saved.level]:null;
    const position=level?Math.max(0,lessons.findIndex(item=>item.id===saved.last)):0;
    const last=lessons[position], lesson=base+'&lesson='+(last?.id||'114-2');
    const resume={url:lesson,label:'古兰经听读'+(level?' · 第 '+(position+1)+' 课':''),
      detail:(level||'音节跟读')+' · '+(last?.focus||'ma-li-ki')};
    const R=window.ArabicReview, items=window.ArabicShorts||[];
    let preference;
    try{preference=JSON.parse(get('arabic.shorts.v1'));}catch{}
    const stage=['sound','word','verse'].includes(preference?.level)?preference.level:'sound';
    const progress=R?.read(storage,items);
    const queue=R?R.plan(items,progress,R.adapt(storage,items,stage).level):items.filter(item=>item.level==='sound').map(item=>({item,reason:'new'}));
    const rows=queue.slice(0,4).map(({item,reason},i)=>({
      url:i?base+'&short='+encodeURIComponent(item.id):base,
      pic:'arabic/shorts/'+item.id+'.jpg',title:item.latin,target:'ar-Latn',
      subtitle:item.zh,meaning:item.scene,reason:item.zh+' · '+item.scene,
      meta:reason==='new'?'中文示范':'再听一次',action:'刷短片',resume
    }));
    const teacher=teacherCard(learner.read('arabic'));
    if(teacher)rows[0]={...teacher,resume};
    // A cached or partially loaded page still has a playable lesson.
    if(!rows.length)rows.push({url:lesson,pic:'quran/'+(last?.scene||'dusk')+'.jpg',
      title:(last?.focus||'ma-li-ki').split('-').join(' · '),target:'ar-Latn',
      subtitle:last?.meaning||'君王',meta:'古兰经听读',action:level?'继续听读':'开始听读'});
    return {rows,status:!queue.length?'音节跟读':progress?.step?'接着刷短片':stage==='sound'?'零基础短片':'中文讲解'};
  }
  function shortCovers(){
    return `<div class="tt-shorts" role="group" aria-label="阿语短片">
      ${plan.slice(0,3).map((row,i)=>`<a class="tt-visual" href="${row.url}" aria-label="看短片 · ${row.subtitle}">
        <img src="assets/${row.pic}" width="360" height="640" alt="" fetchpriority="${i?'auto':'high'}">
        <span>${icon('play')}${i?`<b>${row.subtitle}</b>`:''}</span>
      </a>`).join('')}
    </div>`;
  }
  function load(){
    catalog.zh=Z.items(teach);
    zh=temporary[Z.keyFor(teach)]||Z.read(storage,lang,teach);
    if(preview)zh={...zh,captions:preview};
    english=temporary.en||C.read(storage);
    const pianoPlan=piano(), scripturePlan=scripture();
    const arabic=lang==='zh'?arabicPlan():null;
    state=course==='zh'?zh:english;
    plan=catalog[course]?C.plan(catalog[course],state,course==='zh'?Z.starter(teach):'A010').map(languageLesson):
      course==='music'?pianoPlan.rows:course==='arabic'?arabic.rows:scripturePlan.rows;
    current=plan[0]||{url:'chinese.html?teach='+teach+(preview?'&cc='+preview:''),
      title:titles.zh,meta:'',target:lang,pic:'city.webp',action:playLesson};
    // Opening a course from the header should lead to the same lesson as the cover.
    for(const [id,url] of Object.entries({navHome:'chinese.html',navLearn:'learn.html',
      navMusic:pianoPlan.rows[0].url,navQuran:scripturePlan.rows[0].url})){
      document.getElementById(id).href=id==='navHome'?url+'?teach='+teach+(preview?'&cc='+preview:''):url;
    }
    if(catalog[course])document.getElementById(course==='zh'?'navHome':'navLearn').href=current.url.replace('?play=round','');
    const counts={zh:C.metrics(catalog.zh,zh),en:C.metrics(catalog.en,english)};
    const total=(n,d)=>`<bdi dir="ltr">${n} / ${d}</bdi>`;
    const status=(x,empty)=>counts[x].due?c.due+' · '+counts[x].due:
      counts[x].recognized?total(counts[x].recognized,catalog[x].length)+' '+tr('learned','已学习','تمّ تعلّمها'):empty;
    return {zh:status('zh',teach==='en'?tr('Taught in English','英语讲解','بشرح إنجليزي'):tr('Taught in Arabic','阿语讲解','بشرح عربي')),
      arabic:arabic?.status,
      en:status('en',tr('Listening games','听力游戏','ألعاب الاستماع')),
      music:pianoPlan.count?total(pianoPlan.count,pianoPlan.total)+' '+tr('exercises','练习','تمرينًا'):tr('Two pieces','两首曲子','مقطوعتان'),
      quran:scripturePlan.due?c.due+' · '+scripturePlan.due:tr('Recitations & duas','诵读与祈求','تلاوات وأدعية')};
  }
  function render(){
    stop();
    const status=load();
    const lesson=current, st=window.Journey.summary();
    const greeting=tr('Today','今天','اليوم');
    const tune=tr('Personalize','调整推荐','خصّص دروسك');
    const label=tr('Subtitles','字幕','الترجمة');
    const translation=course==='zh'?captions:{ar:'العربية',zh:'中文',en:c.original};
    const selected=course==='zh'?zh.captions:['ar','zh','en'].includes(english.exampleLanguage)?english.exampleLanguage:lang;
    const pre=course==='zh'?nameOfTrack():titles[course];
    const isLanguage=!!catalog[course]?.length;
    const heroLink=`<a class="button button-primary tt-start" href="${lesson.url}">${icon('play')} ${lesson.action}</a>`;
    root.innerHTML=`<div class="container tt-landing">
      ${learner.homeButton(course,course==='zh'?teach:undefined)}
      <section class="tt-hero" aria-labelledby="tt-title">
        <div class="tt-copy">
          ${course==='zh'?`<div class="tt-teaching" role="group" aria-label="${tr('Teaching language','教学语言','لغة الشرح')}">
            <span>${tr('Taught in','讲解语言','لغة الشرح')}</span>
            <div><button data-teach="en" lang="en" aria-pressed="${teach==='en'}">English</button>
            <button data-teach="ar" lang="ar" dir="rtl" aria-pressed="${teach==='ar'}">العربية</button></div>
          </div>`:''}
          <div class="tt-say">
            <h1 id="tt-title" lang="${lesson.target}" dir="auto" class="${lesson.target==='zh'&&course==='zh'?'tt-han':''}">${lesson.title}</h1>
            ${lesson.sample?`<button class="tt-listen" aria-label="${listen}" title="${listen}">${icon('sound')}</button>`:''}
          </div>
          ${lesson.subtitle?`<p class="tt-reading"><bdi>${lesson.subtitle}</bdi></p>`:''}
          ${lesson.meaning?`<p class="tt-meaning">${lesson.meaning}</p>`:''}
          <div class="tt-context"><span>${pre}</span>${!lesson.meta||pre===lesson.meta?'':' · <bdi>'+lesson.meta+'</bdi>'}</div>
          <div class="tt-actions">${heroLink}
            ${lesson.resume?`<a class="text-link tt-resume" href="${lesson.resume.url}" title="${lesson.resume.detail}">${lesson.resume.label} ${icon('arrow')}</a>`:''}
            ${isLanguage?`<label class="tt-cc"><span>${course==='zh'?label:c.translation}</span>
              <bdi>${translation[selected]||translation[lang]}</bdi>${icon('down')}
              <select aria-label="${course==='zh'?label:c.translation}">${options(Object.keys(translation),v=>translation[v],selected)}</select></label>`:''}
          </div>
        </div>
        ${lesson.resume?shortCovers():`<a class="tt-visual" href="${lesson.url}" aria-label="${lesson.action}" tabindex="-1">
          <img src="assets/${lesson.pic}" fetchpriority="high" width="1536" height="1024" alt="">
          ${lesson.seconds?`<span dir="ltr">${icon('play')} 0:${String(lesson.seconds).padStart(2,'0')}</span>`:''}
        </a>`}
      </section>
      <div role="status" id="tt-status">${temporary[track()]?c.storageError:''}</div>
      <div class="tt-subhead">
        <h2>${tr('Your courses','我的课程','دوراتك')}</h2>
        ${isLanguage?`<button class="tt-preferences">${settings} ${tune}</button>`:''}
      </div>
      <div class="tt-courses${lang==='zh'?' tt-five':''}" role="group" aria-label="${tr('Choose a course','选择课程','اختر دورة')}">
        ${Object.entries(titles).map(([x,title])=>`<button data-course="${x}" aria-pressed="${x===course}">
          ${symbol(x)}<span><strong>${title}</strong><small>${status[x]}</small></span></button>`).join('')}
      </div>
      <section class="tt-next"${course==='arabic'&&plan.length<2?' hidden':''}>
        <div class="tt-subhead"><h2>${lesson.resume?'接着看':st.today>=st.goal?tr('Extra practice','加练','تدريب إضافي'):tr('Up next','接下来','التالي')}</h2>
          <button class="tt-progress">${greeting} <bdi dir="ltr">${st.today} / ${st.goal}</bdi> ${icon('arrow')}</button>
        </div>
        ${plan.slice(1,4).map(row=>`<a class="tt-next-row" href="${row.url}">
          <img src="assets/${row.thumb||row.pic}" alt="" width="62" height="62" loading="lazy"><span><strong><bdi lang="${row.target}">${row.title}</bdi></strong>
          <small>${row.reason}</small></span>${icon('arrow')}</a>`).join('')}
      </section>
      <div class="tt-more">
        <a href="#conversations">${tr('Six Mandarin conversations','六节中文对话课','ست محادثات صينية')} ${icon('arrow')}</a>
        <a hreflang="${lang==='ar'?'ar':'en'}" href="/${lang==='ar'?'ar':'en'}/mandarin/">${tr('Mandarin phrase guides','中文情景指南（英文）','دليل العبارات الصينية')} ${icon('arrow')}</a>
        <a href="learn.html?play=album">${tr('English postcards','英语明信片','بطاقات الإنجليزية')} ${icon('arrow')}</a>
        <a href="journal.html">${tr('Learning journal','学习手记','مدوّنة التعلّم')} ${icon('arrow')}</a>
      </div>
    </div>`;
    q('#ttLearner').onclick=async()=>{
      stop();
      if(!await learner.open(course,course==='zh'?teach:undefined)||signal.aborted)return;
      const next=learner.read();
      if(!valid(next.course))return;
      course=next.course;
      choseQuranLevel=course==='quran';
      const url=new URL(location.href);
      url.searchParams.set('course',course);
      if(course==='zh'){
        if(teach!==next.teach)preview=null;
        teach=next.teach;
        url.searchParams.set('teach',teach);
        if(!preview)url.searchParams.delete('cc');
      }
      try{history.replaceState(null,'',url);}catch{}
      delete temporary[track()];
      render();
      q('.tt-start').focus({preventScroll:true});
      q('.tt-hero').scrollIntoView({block:'nearest'});
      if(course==='zh')document.dispatchEvent(new CustomEvent('chinesetrackchange',{detail:{teach}}));
    };
    q('.tt-progress').onclick=()=>window.Journey.open();
    if(isLanguage){
      q('.tt-preferences').onclick=preferences;
      q('.tt-listen').onclick=sample;
      q('.tt-cc select').onchange=e=>{
        const key=course==='zh'?'captions':'exampleLanguage';
        const value=e.target.value;
        if(course==='zh' && preview){
          preview=null;
          const url=new URL(location.href);
          url.searchParams.delete('cc');
          try{history.replaceState(null,'',url);}catch{}
        }
        update({[key]:value},'.tt-cc select');
      };
    }
    for(const button of root.querySelectorAll('[data-teach]'))button.onclick=()=>{
      if(teach===button.dataset.teach)return;
      const keep=zh.captions;
      teach=button.dataset.teach;
      const url=new URL(location.href);
      url.searchParams.set('course','zh');
      url.searchParams.set('teach',teach);
      Z.remember(storage,teach);
      remember('lastPath','zh');
      if(keep!==Z.read(storage,lang,teach).captions){
        preview=keep;
        url.searchParams.set('cc',keep);
      }
      try{history.replaceState(null,'',url);}catch{}
      render();
      q('[data-teach][aria-pressed=true]').focus({preventScroll:true});
      document.dispatchEvent(new CustomEvent('chinesetrackchange',{detail:{teach}}));
    };
    for(const button of root.querySelectorAll('[data-course]'))button.onclick=()=>{
      course=button.dataset.course;
      remember('lastPath',course);
      const url=new URL(location.href);
      url.searchParams.set('course',course);
      try{ history.replaceState(null,'',url); }catch{}
      render();
      q('.tt-start').focus({preventScroll:true});
      q('.tt-hero').scrollIntoView({block:'nearest'});
    };
  }
  function update(change,focus){
    // Merge into a fresh copy so a tab that was already open keeps its answers.
    const next={...(temporary[track()] || (course==='zh'?Z.read(storage,lang,teach):C.read(storage))),...change};
    const ok=course==='zh'?Z.save(storage,next,teach):C.write(storage,next);
    temporary[track()]=ok?null:next;
    render();
    if(!ok)q('#tt-status').textContent=c.storageError;
    q(focus)?.focus({preventScroll:true});
  }
  function preferences(){
    stop();
    const dialog=document.createElement('dialog');
    dialog.className='beta-dialog tt-form';
    dialog.setAttribute('aria-labelledby','tt-form-title');
    const single=course==='zh';
    dialog.innerHTML=`<form><div><h2 id="tt-form-title">${single?nameOfTrack():titles[course]}</h2>
      <button type="button" aria-label="${c.close}">×</button></div>
      <p>${c.prefLead}</p>
      <label>${goals.label}<select name="focus">${options(C.FOCUS,goals.goal,state.focus)}</select></label>
      <label>${c.levelLabel}<select name="level">${options([1,2,3],i=>c.levels[i-1],state.level)}</select></label>
      ${single?`<label>${c.topicLabel}<select name="topic">${options(['',...Z.topics],v=>v?topics(v):c.anyTopic,state.topics.length===1?state.topics[0]:'')}</select></label>`:
        `<fieldset><legend>${c.topicLabel}</legend>${C.TOPICS.map(id=>`<label><input type="checkbox" name="topic" value="${id}" ${state.topics.includes(id)?'checked':''}>${topics(id)}</label>`).join('')}</fieldset>`}
      <button class="button button-primary">${c.savePrefs} ${icon('arrow')}</button></form>`;
    root.append(dialog);
    dialog.querySelector('[type=button]').onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const f=new FormData(e.target);
      const level=Number(f.get('level'));
      const selected=f.getAll('topic').filter(Boolean);
      dialog.close();
      update({level,focus:f.get('focus'),topics:selected.length?selected:C.TOPICS.slice(),onboarded:true,
        activeId:'',levelSetAt:level===state.level?state.levelSetAt:Date.now()},'.tt-preferences');
      q('.tt-hero').scrollIntoView({block:'nearest'});
    };
    dialog.showModal();
  }
  function stop(){
    if(audio){audio.onended=null;audio.pause();audio=null;}
    const button=q('.tt-listen');
    if(button){
      button.innerHTML=icon('sound');
      button.setAttribute('aria-label',listen);
      button.title=listen;
      button.classList.remove('tt-on');
    }
  }
  function sample(){
    if(audio){stop();return;}
    const player=new Audio('assets/'+current.sample);
    audio=player;
    const button=q('.tt-listen');
    button.innerHTML=icon('stop');
    button.title=c.stop;
    button.setAttribute('aria-label',c.stop);
    button.classList.add('tt-on');
    q('#tt-status').textContent='';
    player.onended=stop;
    player.play().catch(()=>{
      if(player===audio){stop();q('#tt-status').textContent=c.sampleError;}
    });
  }
  window.addEventListener('pagehide',stop,{signal});
  window.addEventListener('hashchange',stop,{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stop();
    else if((course==='quran'||course==='arabic')&&!q('dialog[open]'))render();
    else if(catalog[course]&&!q('dialog[open]')&&plan.some(row=>row.kind==='review')!==catalog[course].some(item=>C.due(item,state)))render();
  },{signal});
  document.addEventListener('studyopen',stop,{signal});
  document.addEventListener('journeychange',()=>{if(!q('dialog[open]'))render();},{signal});
  window.addEventListener('storage',e=>{
    if(lang==='zh'&&['tiktalk.arabic.v1','tiktalk.arabic.shorts.v1',window.ArabicReview?.key,window.ArabicReview?.adaptKey].includes(e.key)&&!q('dialog[open]'))render();
    if(!q('dialog[open]') && [learner.key,Z.keyFor(teach),'tiktalk.chineseCC',C.KEY,'tiktalk.music.v1',Q.key,window.QuranDifficulty.key,window.QuranPicks.profileKey,window.QuranPicks.locationKey].includes(e.key))render();
  },{signal});
  render();
};
