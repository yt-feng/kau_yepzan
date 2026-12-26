// The first step lives on the home page. The second lives on the course so
// the learner's tap can start that exact recording, including on mobile Safari.
(function(root){
  'use strict';
  const learner=root.TikLearner, page=document.body.dataset.page;
  const course={quran:'quran',arabic:'arabic',learn:'en',chinese:'zh'}[page];
  const home=page==='home', query=new URLSearchParams(location.search);
  const key='tiktalk.welcome.v1', retry=query.get('start')==='1';
  if(!learner||(!course&&!home)||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
  // Capture before main.js remembers this visit. Language and campaign
  // parameters alone are not evidence of a previous lesson.
  function seen(){
    try{if(sessionStorage.getItem(key))return true;}catch{}
    try{
      const read=k=>localStorage.getItem('tiktalk.'+k);
      if(read('welcome.v1')||['quran','zh','en','music','arabic'].includes(read('lastPath')))return true;
      for(const record of ['learner.v1','journey.v1','quran.deck.1','quran.v1','arabic.shorts.v1','arabic.v1',
        'arabic.review.v1','learning.v1','chinese.v1','chineseEn.v1','music.v1','mandarin.v1','routine.v1']){
        const raw=read(record);
        if(!raw)continue;
        try{
          const data=JSON.parse(raw);
          if(data&&typeof data==='object'&&Object.keys(data).length)return true;
        }catch{}
      }
    }catch{}
    return false;
  }
  if(location.hash||['lesson','clip','reel','verse','mode','place','play','practice','short','cc','teach','focus','topic','saved'].some(k=>query.has(k)))return;
  if((!retry&&seen())||(home&&query.get('course')==='music'))return;

  const {tr,lang,icon}=root.tiktalk, {courses}=learner.labels();
  const dialog=document.createElement('dialog');
  dialog.id='ttWelcome';
  dialog.setAttribute('aria-labelledby','twTitle');
  const get=s=>dialog.querySelector(s);
  const choose=tr('Choose a course','选课程','اختر دورة');
  const skip=tr('Skip for now','先逛逛','تخطَّ الآن');
  const step=home?1:2;
  const header=home?`<strong class="tw-brand" dir="ltr"><img src="./logo.svg" width="35" height="35" alt="">tiktalk</strong>`:
    `<a class="tw-back" href="index.html?lang=${lang}&amp;start=1" hreflang="${lang}">${icon('back')}${tr('Change course','换一门课','تغيير الدورة')}</a>`;
  dialog.innerHTML=`<div class="tw-box">
    <div class="tw-bar">${header}
      ${home?`<label class="tw-lang">${icon('globe')}<select aria-label="${tr('Interface language','界面语言','لغة الواجهة')}">
        <option value="zh" lang="zh">中文</option><option value="en" lang="en">English</option><option value="ar" lang="ar">العربية</option></select></label>`:''}
      <button type="button" id="twSkip">${skip}</button>
    </div>
    <div class="tw-progress" role="progressbar" aria-label="${tr('Getting started','开始学习','البدء')}" aria-valuemin="0" aria-valuemax="2" aria-valuenow="${step}"><i></i><i></i></div>
    <div class="tw-step"><bdi dir="ltr">${step} / 2</bdi> · ${home?choose:courses[course]}</div>
    <h1 id="twTitle" tabindex="-1" autofocus>${home?tr('What would you like to learn?','你想学什么？','ماذا تريد أن تتعلّم؟'):tr('Where should we start?','从什么水平开始？','من أين نبدأ؟')}</h1>
    <div id="twBody"></div>
  </div>`;
  let pending=true, launch, preview;
  function finish(lesson){
    if(!pending)return;
    pending=false;
    const status=lesson?'started':'skipped';
    try{localStorage.setItem(key,status);}catch{try{sessionStorage.setItem(key,status);}catch{}}
    const url=new URL(location.href);
    url.searchParams.delete('start');
    url.searchParams.delete('check');
    url.searchParams.delete('support');
    if(lesson){
      learner.apply(lesson.profile,!!lesson.assessed);
      if(lesson.teacher)url.searchParams.set('mode','teacher');
      else if(course==='quran')url.searchParams.set('reel',lesson.id);
      else if(course==='arabic')url.searchParams.set('short',lesson.id);
      if(course==='zh')url.searchParams.set('teach',lesson.profile.teach);
      if(course==='zh'||course==='en')url.hash=lesson.id;
    }else if(course){
      try{localStorage.setItem('tiktalk.lastPath',course);}catch{}
    }
    try{history.replaceState(history.state,'',url);}catch{}
    dialog.close();
    dialog.remove();
    if(lesson?.teacher&&root.TeacherEntry?.open(course,true))return;
    launch?.(lesson);
    if(home)document.getElementById('ttLearner')?.focus({preventScroll:true});
  }
  get('#twSkip').onclick=()=>finish();
  dialog.oncancel=e=>{e.preventDefault();finish();};
  // Only the course's own initializer can supply the catalogue and start it.
  root.TikWelcome={
    get pending(){return pending;},
    hold(start){
      if(!pending||home)return false;
      launch=start;
      preview();
      return true;
    }
  };

  function pickCourse(){
    if(retry){
      const url=new URL(location.href);
      url.searchParams.delete('start');
      try{history.replaceState(history.state,'',url);}catch{}
    }
    const names={...courses,music:tr('Piano','钢琴','البيانو')};
    const choices={
      quran:['quran','quran/px28580870.jpg',tr('Recitation, Latin letters & meaning','先跟中文老师学词，再听诵读','تلاوة ونطق ومعنى')],
      arabic:['arabic','arabic/shorts/D01.jpg',tr('Everyday clips taught in Chinese','用中文学生活口语','محادثات بشرح صيني')],
      en:['learn','cafe.webp',tr('Everyday English in short videos','看短视频，练英语听力','استمع لمحادثات قصيرة')],
      zh:['chinese','chinese/E01.jpg',tr('Speak along with pinyin','跟着拼音说中文','تحدّث بمساعدة البينيين')],
      music:['music','music/lake.jpg',tr('Play your first few notes','跟着旋律弹一小节','اعزف النغمات الأولى')]
    };
    const preferred=query.get('course');
    const order=lang==='zh'?['quran','arabic','en','zh','music']:['zh','en','quran','arabic','music'];
    if(order.includes(preferred))order.unshift(...order.splice(order.indexOf(preferred),1));
    get('#twBody').innerHTML=`<p class="tw-intro">${tr('Pick one to start. You can switch anytime.','先选一门，随时可以换。','اختر دورة للبدء. يمكنك التبديل في أي وقت.')}</p>
      <div class="tw-courses">${order.map(id=>{
        const [path,image,hint]=choices[id], target=id==='arabic'?'zh':lang;
        return `<a href="${path}.html?lang=${target}${id==='music'?'':'&amp;start=1'}" data-target="${id}" hreflang="${target}">
          <img src="assets/${image}" alt="" width="68" height="68">
          <span><strong>${names[id]}</strong><small>${hint}</small></span>${icon('arrow')}</a>`;
      }).join('')}</div>`;
    const ui=get('.tw-lang select');
    ui.value=lang;
    ui.onchange=()=>{
      const url=new URL(location.href);
      url.searchParams.set('lang',ui.value);
      url.searchParams.set('start','1');
      try{localStorage.setItem('lang',ui.value);}catch{}
      location.replace(url.href);
    };
    // Restoring the home page from the back/forward cache must not restart
    // onboarding after the student has already entered the course.
    root.addEventListener('pageshow',e=>{
      if(e.persisted&&pending&&seen()){
        pending=false;
        dialog.close();
        dialog.remove();
      }
    });
  }

  function pickLevel(){
    // A dashboard can have previewed the Arabic-led Mandarin track without
    // any deliberate selection. Prefer the current interface on first use.
    const check=query.get('check')==='1';
    const p=learner.read(course,check?query.get('support'):course==='zh'?(lang==='ar'?'ar':'en'):undefined), codes=learner.tracks[course];
    if(check){
      try{
        const draft=JSON.parse(sessionStorage.getItem('tiktalk.check.draft'));
        sessionStorage.removeItem('tiktalk.check.draft');
        if(draft?.course===course&&draft.teach===p.teach&&learner.levels.includes(draft.level)){
          p.level=draft.level;
          p.native=draft.native;
        }
      }catch{}
      if(p.level==='starter')p.level='guided';
    }
    const known=tr('I learn best in','我擅长的语言','لغة الشرح');
    const names={zh:'中文',en:'English',ar:'العربية'};
    const levels=tr(['Just starting','I know a little','I can follow along'],['零基础','有基础','能独立听读'],['مبتدئ','لديّ أساسيات','أفهم دون مساعدة']);
    const hints={
      quran:tr(['Short lines with Latin pronunciation and meaning','Read with the meaning. Latin is optional.','Read in Arabic, with help on demand'],
        ['选中文讲解，先跟老师学一个词','对照译文读，需要时打开注音','先看阿语原文，随时打开提示'],
        ['جمل قصيرة مع النطق والمعنى','اقرأ مع المعنى وأظهر النطق عند الحاجة','اقرأ النص العربي واطلب المساعدة عند الحاجة']),
      arabic:['看中文讲解，一个词换场景练','听清一个词，再练它的用法','跟着原声说整句'],
      zh:tr(['Say your first words with pinyin','Try a short conversation','Follow longer everyday phrases'],
        ['看拼音，学说第一个词','听懂简短的日常对话','跟读更长的生活用语'],['ابدأ بالكلمات مع البينيين','جرّب محادثة قصيرة','استمع إلى عبارات أطول']),
      en:tr(['Listen to a familiar phrase','Try a short conversation','Learn new words in context'],
        ['从常用的简短表达开始','听懂一句生活对话','在原声语境中学新词'],['استمع إلى عبارة مألوفة','جرّب محادثة قصيرة','تعلّم كلمات من السياق'])
    };
    const note=course==='arabic'?'日常阿语目前用中文讲解。':course==='zh'?
      tr('Mandarin lessons are available in English and Arabic.','中文课目前支持英语或阿语讲解。','تتوفّر دروس الصينية بالإنجليزية والعربية.'):
      course==='en'?tr('Used for example translations.','例句会用你擅长的语言对照。','سنستخدمها لترجمة الأمثلة.'):
      tr('Choose the language for meanings. It can differ from your native language.','译文用你擅长的语言，可以和母语不同。','اختر لغة المعنى، وقد تختلف عن لغتك الأم.');
    get('#twBody').innerHTML=`<form>
      <p class="tw-intro">${tr('New here? Start right away. Know a little? Try 3 listening questions.','零基础直接看短片。有基础，先听 3 题找起点。','ابدأ مباشرة إن كنت مبتدئًا، أو جرّب ثلاثة أسئلة استماع.')}</p>
      <fieldset class="tw-levels" aria-labelledby="twTitle">${learner.levels.map((id,i)=>
        `<label><input type="radio" name="level" value="${id}" ${p.level===id?'checked':''}>
          <span><strong>${levels[i]}</strong><small>${hints[course][i]}</small></span><i>${icon('check')}</i></label>`).join('')}</fieldset>
      <div class="tw-selects">
        <label>${known}<select name="teach" ${codes.length===1?'disabled':''}>${codes.map(code=>`<option value="${code}" lang="${code}">${names[code]}</option>`).join('')}</select></label>
        <label>${tr('Native language (optional)','母语（可选）','اللغة الأم (اختياري)')}<select name="native">${learner.nativeChoices().map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select></label>
      </div>
      <p class="tw-note">${note}</p>
      <p id="twScore" role="status" hidden></p>
      <div class="tw-preview" aria-live="polite"><img width="68" height="84" alt="" hidden><div>
        <small></small><strong dir="auto"></strong><span dir="auto"></span></div></div>
      <button type="submit" disabled>${tr('Loading your clip…','正在准备第一条短片…','جارٍ تجهيز المقطع…')}</button>
      <button class="tw-alt" type="button" id="twDirect" hidden></button>
    </form>`;
    const form=get('form'), fields=form.elements;
    fields.teach.value=p.teach;
    fields.native.value=p.native;
    let lesson, picked=check, result=null;
    const direct=get('#twDirect'), score=get('#twScore'), title=get('#twTitle');
    const original=title.textContent;
    const canTest=()=>!result&&fields.level.value!=='starter'&&root.TikPlacement&&root.TikPlacementItems;
    preview=()=>{
      if(!launch)return;
      const profile={course,level:fields.level.value,teach:fields.teach.value,native:fields.native.value};
      lesson={...firstClip(profile),profile,assessed:!!result};
      const box=get('.tw-preview'), img=box.querySelector('img');
      img.hidden=false;
      img.src='assets/'+lesson.cover;
      box.querySelector('small').textContent=tr('First clip','第一条','المقطع الأول')+' · '+lesson.name+' · '+tr(lesson.seconds+'s',lesson.seconds+' 秒',lesson.seconds+' ث');
      box.querySelector('strong').textContent=lesson.line;
      box.querySelector('span').textContent=lesson.meaning;
      const button=form.querySelector('button[type=submit]');
      const test=!!canTest();
      box.hidden=test;
      direct.hidden=!test&&!result;
      direct.textContent=result?tr('Choose a different level','自己选择起点','اختيار مستوى آخر'):
        tr('Skip test and start at my level','跳过测试，按所选水平开始','تخطّ الاختبار وابدأ بمستواي');
      score.hidden=!result;
      for(const el of form.querySelectorAll('.tw-levels,.tw-selects,.tw-note,.tw-intro'))el.hidden=!!result;
      title.textContent=original;
      if(result){
        const i=learner.levels.indexOf(profile.level);
        title.textContent=tr('Start here · ','建议从这里开始 · ','ابدأ هنا · ')+levels[i];
        score.textContent=tr(result.score+' of 3 correct. ','答对 '+result.score+' / 3 题。','الإجابات الصحيحة '+result.score+' من 3. ')+hints[course][i];
      }
      button.disabled=false;
      if(test){
        button.innerHTML=icon('audio')+tr('Start listening check · 3 questions','开始听力小测 · 3 题','ابدأ اختبار الاستماع · ٣ أسئلة');
        return;
      }
      button.innerHTML=icon('play')+(lesson.teacher?tr('Start with a Chinese teacher','跟老师学「'+lesson.focus+'」','ابدأ مع معلّم بالصينية'):course==='quran'?tr('Listen now','开始听诵','ابدأ الاستماع'):tr('Play my first clip','播放第一条','شغّل المقطع الأول'));
    };
    form.onchange=e=>{
      if(e.target.name==='level')picked=true;
      if(e.target.name==='teach'&&!picked)fields.level.value=learner.read(course,fields.teach.value).level;
      preview();
    };
    function restore(){
      if(result)fields.level.value=result.original;
      result=null;
      preview();
      dialog.scrollTop=0;
      title.focus();
    }
    direct.onclick=()=>result?restore():finish(lesson);
    form.onsubmit=e=>{
      e.preventDefault();
      if(!launch)return;
      preview();
      if(!canTest()){finish(lesson);return;}
      root.TikPlacement.mount(dialog,{course,teach:fields.teach.value,back:restore,skip:()=>finish(lesson),
        done:out=>{
          result={...out,original:fields.level.value};
          fields.level.value=result.level;
          preview();
          dialog.scrollTop=0;
          title.focus();
        }});
    };
  }

  function firstClip({level,teach}){
    const teacher=root.TeacherEntry?.preview({course,level,teach});
    if(teacher)return teacher;
    const i=learner.levels.indexOf(level);
    if(course==='quran'){
      // Two near-identical lines, a four-line prayer, then a longer passage.
      // Only the first clip is curated. The normal recommender takes over next.
      const key=['94-5-6','20-25-28','27-13-14'][i];
      const r=root.QuranFeed.byKey.get(key), x=root.QuranFeed.cut(r);
      const c=x.cues[0], data=root.QuranReading.lookup(x.id,c);
      return {id:key,name:tr(...x.title),cover:'quran/'+r.scene+'.jpg',seconds:Math.round(x.cues.at(-1).end-c.start),
        line:i===0?data.tokens.join(' '):c.ar,meaning:i===2?'':data[teach]};
    }
    if(course==='arabic'){
      const x=root.ArabicShorts.find(item=>item.level===learner.stages[i]);
      return {id:x.id,name:x.scene,cover:'arabic/shorts/'+x.id+'.jpg',seconds:Math.round(x.duration),line:x.latin,meaning:x.zh};
    }
    if(course==='zh'){
      // The English course currently has two bands. Use its longer phrases
      // for independent practice until a third band becomes available.
      const list=root.ChinesePractice.items(teach);
      const band=Math.min(i+1,Math.max(...list.map(x=>x.level)));
      const matches=list.filter(x=>x.level===band);
      const x=i===2?matches.sort((a,b)=>b.seconds-a.seconds)[0]:matches[0];
      return {id:x.id,name:courses.zh,cover:'chinese/'+x.id+'.jpg',seconds:Math.round(x.seconds),line:x.zh,meaning:x[teach]};
    }
    const x=root.LEARN_VIDEO_DATA.items.find(x=>x.id===['A010','A002','A021'][i]);
    const example=root.TikExamples.find(e=>e.id===x.id);
    const [, ,phrase,line]=root.LESSON_NOTES[x.id];
    return {id:x.id,name:phrase,cover:'cafe.webp',seconds:x.durationSeconds,line,meaning:teach==='en'?'':example?.[teach]||''};
  }
  if(home)pickCourse();else pickLevel();
  document.body.append(dialog);
  dialog.showModal();
})(window);
