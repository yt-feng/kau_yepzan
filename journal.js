// The same editorial collection is used for the home shelf, index and reader.
window.tiktalkJournal = (() => {
  const stories = window.tiktalkStories;
  const href = story => 'journal.html?story=' + story.id;
  const practice = story => 'mandarin.html?lesson='+story.scene+'&practice=listen';
  const journalName = tr => tr('Journal','学习手记','المدوّنة');
  const nameplate = tr => `<bdi dir="ltr" class="wordmark">tiktalk</bdi> ${journalName(tr)}`;
  function cover(story) {
    if(story.id==='fifteen') return `<div class="minute-print" dir="ltr" aria-hidden="true"><div class="clock-face"><b>15</b><span>MIN</span></div></div>`;
    if(story.id==='hsk') return `<div class="exam-print" dir="ltr" aria-hidden="true"><span>HSK</span><span lang="zh">听力</span></div>`;
    return `<div class="scene-art art-${story.scene}" aria-hidden="true"></div>`;
  }
  function tile(story) {
    const {lang,icon}=window.tiktalk, copy=story[lang];
    return `<a class="story-tile" href="${href(story)}">
      <div class="tile-art">${cover(story)}</div>
      <div class="story-label">${copy.category} ${icon('arrow')}</div>
      <h3>${copy.title}</h3>
    </a>`;
  }

  // These notes describe past classes with Yutong.
  function recollections(holder) {
    const {tr,icon}=window.tiktalk;
    const slides=[
      ['Mohammed',tr('King Abdulaziz University','阿卜杜勒阿齐兹国王大学','جامعة الملك عبد العزيز'),
        tr('Mohammed remembers the stories Yutong told in class. They brought the hardest parts of the course to life.',
          'Mohammed 记得 Yutong 在课堂上讲的那些故事。原来最难懂的内容，一放进故事里就活了起来。',
          'يتذكّر محمد القصص التي رواها يوتونغ في الصفّ. كانت تبعث الحياة في أصعب أجزاء الدرس.')],
      ['Manar',tr('Princess Nourah bint Abdulrahman University','努拉公主大学','جامعة الأميرة نورة بنت عبد الرحمن'),
        tr('For Manar, scrolling through short videos took on a new purpose. A clip she enjoyed could also be a language lesson.',
          '以前 Manar 刷短视频只是为了消遣。上过课后，她发现喜欢的短片也可以拿来学语言。',
          'اكتشفت منار أن المقطع القصير الذي تستمتع بمشاهدته يمكن أن يكون درسًا في اللغة أيضًا.')],
      ['Sally',tr('Abu Dhabi','阿布扎比','أبوظبي'),
        tr('Sally saw a new way to study Mandarin in the combination of Yutong’s classes and the practice she could do on her phone.',
          '对 Sally 来说，把 Yutong 的课堂和手机里的练习连起来，让她看到了学中文的新方法。',
          'رأت سالي في الجمع بين دروس يوتونغ والتدريب على الهاتف طريقة جديدة لتعلّم الصينية.')]
    ];
    let n=0;
    holder.innerHTML=`<div class="container">
      <h2>${tr('From Yutong’s classes','Yutong 的课堂回忆','من دروس يوتونغ')}</h2>
      <div class="voices-inner">
        <button aria-label="${tr('Previous student','上一位学员','المشارك السابق')}" data-voice="-1">${icon('back')}</button>
        <div class="voice-copy" aria-live="polite" aria-atomic="true"></div>
        <button aria-label="${tr('Next student','下一位学员','المشارك التالي')}" data-voice="1">${icon('arrow')}</button>
      </div>
      <p class="voice-source">${tr('Adapted from student feedback on Yutong’s earlier classes.','据 Yutong 过往课程的学员反馈整理。','بتصرّف من آراء طلّاب يوتونغ في دروسه السابقة.')}</p>
    </div>`;
    const paint=()=>{
      const [who,where,note]=slides[n];
      holder.querySelector('.voice-copy').innerHTML=`<p>${note}</p><span><bdi>${who}</bdi> · ${where}</span>
        <span class="voice-count" dir="ltr">0${n+1} / 03</span>`;
    };
    holder.querySelectorAll('[data-voice]').forEach(b=>b.onclick=()=>{
      n=(n+Number(b.dataset.voice)+slides.length)%slides.length;
      paint();
    });
    paint();
  }
  function home(holder) {
    const {tr,icon}=window.tiktalk;
    holder.innerHTML=`<section class="journal-shelf"><div class="container">
      <div class="shelf-heading"><h2>${nameplate(tr)}</h2>
        <a class="text-link" href="journal.html">${tr('All stories','全部手记','كل المقالات')} ${icon('arrow')}</a></div>
      <div class="tile-grid">${stories.slice(0,3).map(tile).join('')}</div>
    </div></section>
    <section class="voices"></section>
    <aside class="contact-band"><div class="container">
      <h2>${tr('A question for the teacher?','想问老师一个问题？','هل لديك سؤال للمعلّم؟')}</h2>
      <a href="mailto:info@tiktalk.ac" class="text-link">info@tiktalk.ac ${icon('arrow')}</a>
    </div></aside>`;
    recollections(holder.querySelector('.voices'));
  }
  function shelf(root) {
    const {tr,lang,icon}=window.tiktalk;
    const [lead,...others]=stories;
    document.title=journalName(tr)+' | tiktalk';
    root.innerHTML=`<div class="journal-mast"><div class="container">
      <h1>${nameplate(tr)}</h1>
      <p>${tr('From a group photo to a bowl of noodles, explore six everyday moments through short Mandarin conversations.',
        '从请人拍张合影到点一碗面，读六篇手记，听一听这些日常小事用中文怎么说。',
        'من التقاط صورة جماعية إلى طلب طبق من المعكرونة، عِش ستّة مواقف يومية عبر حوارات صينية قصيرة.')}</p>
    </div></div>
    <div class="container journal-index">
      <a class="journal-feature" href="${href(lead)}">
        <div>${cover(lead)}</div>
        <div><div class="eyebrow">${lead[lang].category}</div><h2>${lead[lang].title}</h2>
        <p>${lead[lang].intro}</p>
        <span class="text-link">${tr('Read the story','阅读手记','اقرأ القصة')} ${icon('arrow')}</span></div>
      </a>
      <section><h2>${tr('From the classroom','课堂笔记','من الصفّ')}</h2>
      <div class="tile-grid">${others.map(tile).join('')}</div></section>
    </div>`;
  }
  function read() {
    const {tr,lang,icon}=window.tiktalk;
    const root=document.getElementById('journal');
    const id=new URLSearchParams(location.search).get('story');
    const story=stories.find(s=>s.id===id);
    if(!story)return shelf(root);
    const next=stories[(stories.indexOf(story)+1)%stories.length];
    const copy=story[lang], scene=window.MANDARIN.find(s=>s.id===story.scene);
    const lines=story.pair.map(key=>window.TikStudyData.all.find(l=>l.id===key));
    document.title=copy.title+' | tiktalk';
    document.querySelector('meta[name="description"]').content=copy.intro;
    const listen=tr('Listen','听发音','استمع');
    const study=tr('Study sentence','拆解这句话','ادرس الجملة');
    root.innerHTML=`<article class="container journal-reader">
      <a class="text-link journal-back" href="journal.html">${icon('back')} ${nameplate(tr)}</a>
      <header><div class="eyebrow">${copy.category}</div><h1>${copy.title}</h1><p>${copy.intro}</p></header>
      <div class="article-grid">
        <div class="journal-text">
          ${copy.paragraphs.map(p=>`<p>${lang==='ar'?p.replace(/[\p{Script=Han}，。？！]+/gu,'<bdi dir="ltr" lang="zh">$&</bdi>'):p}</p>`).join('')}
          <a class="text-link" href="mandarin.html?lesson=${scene.id}">${tr('Open the full dialogue','阅读完整对话','افتح الحوار كاملًا')} ${icon('arrow')}</a>
        </div>
        <aside class="article-practice">
          <div class="scene-art art-${scene.id}" aria-hidden="true"></div>
          <h2>${scene.title[lang]}</h2>
          <p>${tr('Listen, then tap a word to look it up.','先听，再点中文词语查释义。','استمع ثم اضغط على كلمة لمعرفة معناها.')}</p>
          ${lines.map((l,i)=>`<div class="snippet" data-line="${l.id}">
            <button class="hear-line" data-hear="${i}" aria-label="${listen} · ${l.zh}">${icon('sound')}</button>
            <span dir="ltr"><strong lang="zh">${l.parts.map(p=>/\p{Script=Han}/u.test(p.text)?`<button data-lookup="${p.text}">${p.text}</button>`:p.text).join('')}</strong>
            <small lang="zh-Latn">${l.pinyin}</small></span>
            <button data-study-line="${l.id}" title="${study}" aria-label="${study} · ${l.zh}">${icon('book')}</button>
          </div>`).join('')}
          <div role="status"></div>
          <a class="text-link" href="${practice(story)}">${tr('Try the 15-minute routine','用这段对话练 15 分钟','جرّب تدريب الـ١٥ دقيقة')} ${icon('arrow')}</a>
        </aside>
      </div>
      <a class="article-next" href="${href(next)}"><span>${tr('Up next','下一篇','المقال التالي')}</span><strong>${next[lang].title} ${icon('arrow')}</strong></a>
    </article>`;
    const player=new Audio();
    const status=root.querySelector('[role=status]');
    let active=null;
    const stop=()=>{
      player.pause();
      if(!active)return;
      active.innerHTML=icon('sound');
      active.setAttribute('aria-label',listen+' · '+lines[active.dataset.hear].zh);
      active=null;
    };
    document.addEventListener('studyopen',stop);
    window.addEventListener('pagehide',stop);
    player.onended=stop;
    const failed=()=>{
      stop();
      status.textContent=tr('Audio unavailable. Try again.','音频暂时无法加载，请重试。','تعذّر تشغيل الصوت. حاول مرّة أخرى.');
    };
    player.onerror=failed;
    root.querySelectorAll('[data-hear]').forEach(b=>b.onclick=()=>{
      const same=b===active;
      stop();
      if(same)return;
      status.textContent='';
      const line=lines[b.dataset.hear];
      active=b;
      b.innerHTML=icon('stop');
      b.setAttribute('aria-label',tr('Stop','停止','إيقاف')+' · '+line.zh);
      player.src='assets/'+(line.id.startsWith('v')?'study':'audio')+'/'+line.id+'.mp3?v=20261212-2';
      player.play().catch(()=>{if(active===b)failed()});
    });
  }
  return {home,read};
})();
