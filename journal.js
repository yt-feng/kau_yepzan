// The same editorial collection is used for the home shelf, index and reader.
window.YepzanJournal = (() => {
  const stories = window.YepzanStories;
  const href = story => 'journal.html?story=' + story.id;
  const practice = story => 'mandarin.html?lesson='+story.scene+'&practice=listen';
  const photoAlt = tr => tr('Yutong Feng and the other participants at the signing in Jeddah',
    'Yutong Feng 与签约仪式参与者在吉达的合影','يوتـونغ فنغ والمشاركون في حفل التوقيع في جدّة');
  const journalName = tr => tr('Journal','学习手记','المدوّنة');
  const nameplate = tr => `<bdi dir="ltr">YepZan!</bdi> ${journalName(tr)}`;
  function cover(story, eager=false) {
    const {tr} = window.tiktalk;
    if(story.id==='jeddah') return `<img class="journal-photo" src="assets/yepzan-jeddah.png" width="690" height="417" alt="${photoAlt(tr)}" loading="${eager?'eager':'lazy'}">`;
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

  // Paraphrases of the three slides in the original YepZan classroom archive.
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
      <h2>${tr('Notes from the YepZan! classroom','记得那堂 YepZan! 中文课','من صفوف YepZan!')}</h2>
      <div class="voices-inner">
        <button aria-label="${tr('Previous student','上一位学员','المشارك السابق')}" data-voice="-1">${icon('back')}</button>
        <div class="voice-copy" aria-live="polite" aria-atomic="true"></div>
        <button aria-label="${tr('Next student','下一位学员','المشارك التالي')}" data-voice="1">${icon('arrow')}</button>
      </div>
      <a class="voice-source" href="https://y-feng.wixsite.com/yepzan" target="_blank" rel="noopener noreferrer">${tr('Adapted from the original student comments','据 YepZan! 原站学员反馈整理','بتصرّف من آراء المتعلّمين في الموقع الأصلي')} ↗</a>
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
    document.title='YepZan! '+journalName(tr)+' | tiktalk academy';
    root.innerHTML=`<div class="journal-mast"><div class="container">
      <h1>${nameplate(tr)}</h1>
      <p>${tr('Six stories from the original YepZan! journal, each with a Mandarin conversation to try.',
        '从吉达的签约合影到街角的水果摊。六篇旧手记，每一篇都配了一段可以开口练的中文对话。',
        'ستّ مقالات من مدوّنة YepZan! الأصلية، مع حوار صيني تتدرّب عليه في كلّ منها.')}</p>
    </div></div>
    <div class="container journal-index">
      <a class="journal-feature" href="${href(lead)}">
        <div>${cover(lead,true)}</div>
        <div><div class="eyebrow">${lead[lang].category}</div><h2>${lead[lang].title}</h2>
        <p>${tr('What did a signing in Jeddah have to do with learning Mandarin in Arabic? Start with the group photo.',
          '一场在吉达举行的签约仪式，和用阿拉伯语学中文有什么关系？从这张合影讲起。',
          'ما علاقة توقيع اتفاقية في جدّة بتعلّم الصينية بالعربية؟ تبدأ الحكاية بصورة جماعية.')}</p>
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
    const sourceDate=new Intl.DateTimeFormat(lang,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(story.date));
    document.title=copy.title+' | YepZan! · tiktalk academy';
    document.querySelector('meta[name="description"]').content=copy.intro;
    const listen=tr('Listen','听发音','استمع');
    const study=tr('Study sentence','拆解这句话','ادرس الجملة');
    root.innerHTML=`<article class="container journal-reader">
      <a class="text-link journal-back" href="journal.html">${icon('back')} ${nameplate(tr)}</a>
      <header><div class="eyebrow">${copy.category}</div><h1>${copy.title}</h1><p>${copy.intro}</p></header>
      <div class="article-grid">
        <div class="journal-text">
          ${id==='jeddah'?`<figure>${cover(story,true)}<figcaption>${photoAlt(tr)} · YepZan!</figcaption></figure>`:''}
          ${copy.paragraphs.map(p=>`<p>${lang==='ar'?p.replace(/[\p{Script=Han}，。？！]+/gu,'<bdi dir="ltr" lang="zh">$&</bdi>'):p}</p>`).join('')}
          <div class="original"><span>${tr('Adapted from YepZan!','改编自 YepZan! 原文','بتصرّف عن YepZan!')} · <time datetime="${story.date}">${sourceDate}</time></span>
          <a href="${story.source}" target="_blank" rel="noopener noreferrer">${tr('Read original','阅读原文','اقرأ الأصل')} ↗</a></div>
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
