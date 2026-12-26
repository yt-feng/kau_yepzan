window.startMandarin = function () {
  const { tr, lang, icon } = window.tiktalk;
  const root = document.getElementById('mandarinApp');
  const catalog = window.MANDARIN;
  const lines = new Map();
  catalog.forEach(scene => scene.lines.forEach((line, n) => lines.set(scene.id + '-' + n, { scene, line })));
  const key = 'tiktalk.mandarin.v1';
  const params = new URLSearchParams(location.search);
  const home = document.body.dataset.page === 'home';
  const savedView = !home && params.has('saved');
  const lesson = catalog.find(s => s.id === params.get('lesson')) || catalog[0];
  const title = scene => scene.title[lang];
  const url = scene => 'mandarin.html?lesson=' + scene.id;
  const number = scene => String(catalog.indexOf(scene) + 1).padStart(2, '0');
  const plate = scene => `<div class="scene-art art-${scene.id}" aria-hidden="true"></div>`;
  const doneLabel = tr('Completed', '已完成', 'مكتمل');
  const playLabel = tr('Listen', '听发音', 'استمع');
  const stopLabel = tr('Stop', '停止', 'إيقاف');
  const playAll = tr('Play all', '播放全部', 'استمع للكل');
  const add = tr('Save to phrasebook', '加入收藏夹', 'احفظ في عباراتي');
  const remove = tr('Remove from phrasebook', '移出收藏夹', 'احذف من عباراتي');
  const allLabel = tr('All lessons', '全部小课', 'جميع الدروس');
  const phrasebook = tr('My phrasebook', '我的收藏夹', 'عباراتي');
  const local = tr('Saved in this browser.', '仅保存在当前浏览器。', 'محفوظ في هذا المتصفّح.');
  const state = {saved: [], done: [], last: '', pinyin: true, meaning: true, slow: false};
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (!data) return;
      if (Array.isArray(data.saved)) state.saved = [...new Set(data.saved.filter(id => lines.has(id)))];
      if (Array.isArray(data.done)) state.done = catalog.map(s => s.id).filter(id => data.done.includes(id));
      state.last = data.last;
      for (const flag of ['pinyin','meaning','slow']) if (typeof data[flag] === 'boolean') state[flag] = data[flag];
    } catch { /* keep in-memory defaults */ }
  }
  read();
  const notice = document.createElement('div');
  notice.className = 'notice';
  notice.setAttribute('role','status');
  notice.hidden = true;
  root.after(notice);
  let timer;
  function announce(message) {
    clearTimeout(timer);
    notice.textContent = message;
    notice.hidden = false;
    timer = setTimeout(() => { notice.hidden = true; }, 3200);
  }
  function write() {
    try { localStorage.setItem(key, JSON.stringify(state)); }
    catch { announce(tr('This browser can’t keep progress after you leave.', '浏览器无法保存进度，关闭后会丢失。', 'لا يمكن لهذا المتصفح حفظ التقدم بعد المغادرة.')); }
  }
  function nextUp() {
    const current = catalog.find(s => s.id === state.last);
    if (!current) return catalog.find(s => !state.done.includes(s.id));
    return catalog.slice(catalog.indexOf(current)).concat(catalog).find(s => !state.done.includes(s.id));
  }
  function homePage() {
    const first = catalog[0];
    const target = nextUp();
    const returning = Boolean(state.last || state.done.length);
    const categories = [tr('All','全部','الكل'), tr('Food & drink','美食','المأكولات'), tr('Out & about','出行','التنقّل'), tr('Social','社交','التواصل')];
    const tags = {noodles:1, tea:1, market:1, metro:2, friends:3, photo:3};
    let library;
    try { library=window.LearningCore.read(localStorage); } catch { library=window.LearningCore.defaults(); }
    const count=Object.keys(library.postcards).filter(k=>window.TikRounds.picture(k)&&library.postcards[k]?.earned>0).length;
    root.innerHTML = `<section class="path-start container">
        <h1>${tr('What will you learn today?','今天想学什么？','ماذا تريد أن تتعلّم اليوم؟')}</h1>
        <div class="path-grid">
          <a class="path-card" href="chinese.html">
            <div class="path-photo path-zh" aria-hidden="true" dir="ltr"><img src="assets/chinese/C20.jpg" alt=""><img src="assets/chinese/C08.jpg" alt=""><img src="assets/chinese/C13.jpg" alt=""></div>
            <div><h2>${tr('Chinese','学中文','الصينية')} ${icon('arrow')}</h2>
            <p>${tr('20 clips taught in Arabic. Choose Arabic or English subtitles.','20 条阿语讲解短片，阿语、英语字幕自由选。','٢٠ مقطعًا بشرح عربي. اختر الترجمة العربية أو الإنجليزية.')}</p></div>
          </a>
          <a class="path-card" href="learn.html">
            <div class="path-photo path-en" aria-hidden="true"><div class="scene-art art-tea"></div><span lang="en" dir="ltr">As you like!</span></div>
            <div><h2>${tr('English','学英语','الإنجليزية')} ${icon('arrow')}</h2>
            <p>${tr('28 short videos. Listen, build a sentence and test yourself.','28 条英语短片，练听力、拼句子、做小测。','٢٨ فيديو قصيرًا. استمع ورتّب الكلمات واختبر نفسك.')}</p></div>
          </a>
          <a class="path-card" href="music.html">
            <div class="path-photo path-music"><img src="assets/music/lake.jpg" alt=""></div>
            <div><h2>${tr('Music','学音乐','الموسيقى')} ${icon('arrow')}</h2>
            <p>${tr('Play two piano pieces, one bar at a time. Train your ear and rhythm.','从两首钢琴曲开始，逐小节练旋律、听辨和节拍。','اعزف مقطوعتين على البيانو خطوة بخطوة وتمرّن على السمع والإيقاع.')}</p></div>
          </a>
          <a class="path-card" href="quran.html">
            <div class="path-photo path-quran"><img src="assets/quran/night.jpg" alt=""></div>
            <div><h2>${tr('Quran Arabic','古兰经阿语','لغة القرآن')} ${icon('arrow')}</h2>
            <p>${tr('Hear a word in one surah. Recognize it in another or in a daily dua.','听一节经文，在下一章或日常祈求词里认出同一个词。','استمع إلى كلمة في سورة ثم تعرّف عليها في سورة أخرى أو في دعاء يومي.')}</p></div>
          </a>
        </div>
      </section>
      <div class="home-cover" id="conversations"><section class="container home-hero">
        <div class="introduction">
          <div class="eyebrow">${tr('Six free lessons','六节免费小课','ستة دروس مجانية')}</div>
          <h2>${tr('Everyday Mandarin','日常中文对话','محادثات صينية يومية')}</h2>
          <p class="cover-prompt"></p>
          <div class="hero-actions">
            <a class="button button-primary" href="${url(target || first)}">${returning && target ? tr('Continue Mandarin','继续学中文','تابع الصينية') : tr('Try Mandarin','练中文','جرّب الصينية')} ${icon('arrow')}</a>
            <a class="button english-play" href="#lessons">${tr('All lessons','全部小课','كل الدروس')}</a>
          </div>

        </div>
        <div class="cover-print" role="group" aria-label="${tr('Preview a lesson','小课试听','معاينة درس')}">
          <div class="cover-preview" aria-live="polite" aria-atomic="true"></div>
          <div class="print-nav">
            <button data-flip="-1" aria-label="${tr('Previous scene','上个场景','المشهد السابق')}">${icon('back')}</button>
            <button data-flip="1" aria-label="${tr('Next scene','下个场景','المشهد التالي')}">${icon('arrow')}</button>
          </div>
        </div>
      </section></div>
      <div id="dailyRoute" class="daily-route"></div>
      <div class="container study-strip">
        <a href="tools.html?mode=dictionary" data-tool="dictionary">${icon('book')}<strong>${tr('Dictionary','词典','القاموس')}</strong><span>${tr('Chinese, pinyin or English','查中文、拼音或英文','الصينية أو البينين أو الإنجليزية')}</span>${icon('arrow')}</a>
        <a href="tools.html?mode=translate" data-tool="translate"><strong>${tr('Translate','翻译','الترجمة')}</strong><span>${tr('Turn a sentence into practice','把一句话变成练习','حوّل جملة إلى تمرين')}</span>${icon('arrow')}</a>
      </div>
      <section class="container scene-list" id="lessons">
        <div class="lessons-heading">
          <h2>${tr('Free lessons','免费小课','دروس مجانية')}${returning ? `<small>${state.done.length} / ${catalog.length} ${doneLabel}</small>` : ''}</h2>
          <div class="categories" role="group" aria-label="${tr('Filter by topic','按话题筛选','اختر موضوعًا')}">${categories.map((label,i)=>`<button data-category="${i}" aria-pressed="${!i}">${label}</button>`).join('')}</div>
        </div>
        <div class="scenes">${catalog.map(scene => `<a class="scene" data-group="${tags[scene.id]}" href="${url(scene)}">
          <div class="scene-cover">${plate(scene)}</div>
          <div class="scene-meta">${tr('Lesson ','第 ','الدرس ')}${number(scene)}${lang==='zh'?' 课':''}
            ${state.done.includes(scene.id) ? `<span>${icon('check')} ${doneLabel}</span>` : ''}
          </div>
          <h3>${title(scene)} ${icon('arrow')}</h3>
          <p dir="ltr" lang="zh">${scene.lines[scene.focus].zh}</p>
        </a>`).join('')}</div>
      </section>
      <section class="container next-paths">
        <a href="products.html"><h2>${tr('Chinese courses','系统中文课程','دورات الصينية')} ${icon('arrow')}</h2><p>${tr('Study pronunciation, characters and word formation.','系统学习发音、汉字和构词。','ادرس النطق والحروف وتكوين الكلمات.')}</p></a>
        <a href="learn.html?play=album"><h2>${tr('English postcards','英语明信片','بطاقات الإنجليزية')} ${icon('arrow')}</h2><p>${count} / 28 · ${tr('Collect a postcard with each listening round.','完成听力挑战，收集明信片。','اجمع بطاقة بريدية مع كل جولة استماع.')}</p></a>
      </section>
      <div id="journalShelf"></div>`;
    window.tiktalkJournal.home(root.querySelector('#journalShelf'));
    mountPreview(target || first);
    if (['#lessons','#conversations','#dailyRoute','#journalShelf'].includes(location.hash))
      requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView());
  }

  // Keep the picture, sample, lesson link and daily practice on the same scene.
  function mountPreview(target) {
    const labels = [
      ['listen',tr('Morning','早上','صباحًا'),tr('Listen','听对话','استمع')],
      ['words',tr('Midday','午间','ظهرًا'),tr('Recall words','记词义','راجع الكلمات')],
      ['speak',tr('Evening','晚上','مساءً'),tr('Speak','跟读','تحدّث')]
    ];
    let saved;
    try { saved = JSON.parse(localStorage.getItem('tiktalk.routine.v1')); } catch { /* Optional resume point. */ }
    const resume = labels.some(([key])=>key===saved?.practice) && catalog.find(s=>s.id===saved.lesson);
    let index = catalog.indexOf(resume || target);
    const card = root.querySelector('.cover-preview');
    const link = root.querySelector('.hero-actions .button-primary');
    const original = link.innerHTML;
    const strip = root.querySelector('#dailyRoute');
    const prompts = {
      noodles:tr('Order noodles','点碗牛肉面','اطلب طبق نودلز'),
      tea:tr('Order milk tea with less ice','要一杯少冰的奶茶','اطلب شايًا بالحليب مع قليل من الثلج'),
      metro:tr('Ask for directions','问路去地铁站','اسأل عن الطريق إلى المترو'),
      market:tr('Ask how much fruit costs','问问橘子多少钱一斤','اسأل عن سعر اليوسفي'),
      friends:tr('Make plans with a friend','和朋友约个时间','اتّفق على موعد مع صديق'),
      photo:tr('Ask someone to take a photo','请人帮忙拍张照','اطلب من أحدهم أن يلتقط لك صورة')
    };
    function show() {
      const scene=catalog[index], sample=scene.lines[scene.focus], id=scene.id+'-'+scene.focus;
      const art = index===0 ? '<img src="assets/noodle-shop.webp" width="1536" height="1024" fetchpriority="high" alt="">' : plate(scene);
      const lnk = url(scene);
      const prompt = prompts[scene.id];
      root.querySelector('.cover-prompt').textContent = tr(
        prompt+' in Mandarin. Listen and try both sides of the conversation.',
        '用中文'+prompt+'。听一听，再试着扮演对话里的两个人。',
        prompt+' بالصينية. استمع ثم جرّب دور كلّ متحدث.');
      link.href = scene===resume ? lnk+'&practice='+saved.practice : lnk;
      link.innerHTML = scene===resume ? tr('Resume practice','继续练习','تابع التدريب')+' '+icon('arrow') :
        scene===target ? original : tr('Open lesson','进入小课','افتح الدرس')+' '+icon('arrow');
      card.innerHTML = `<a class="print-scene" href="${lnk}" aria-label="${title(scene)}">${art}</a>
        <div class="print-caption">
          <button class="sound-bite" data-play="${id}" aria-label="${playLabel} · ${sample.zh}">
            <span class="listen-icon">${icon('sound')}</span>
            <span class="sample-line" dir="ltr"><strong lang="zh">${sample.zh}</strong><span lang="zh-Latn">${sample.pinyin}</span></span>
          </button>
        </div>
        <span class="print-index" dir="ltr">${number(scene)} / ${String(catalog.length).padStart(2,'0')}</span>`;
      strip.innerHTML = `<div class="container routine-steps">
        <div class="routine-heading">
          <a href="journal.html?story=fifteen"><bdi dir="ltr" class="wordmark">tiktalk</bdi> ${tr('15-minute practice','十五分钟练习','تدريب في ١٥ دقيقة')} ${icon('arrow')}</a>
          <span>${title(scene)}</span>
        </div>
        ${labels.map(([key,time,label],i)=>{
          const current = resume===scene && saved.practice===key;
          return `<a class="daily-step" href="${lnk}&practice=${key}" ${current?'aria-current="step"':''}>
            <span class="step-number" dir="ltr">0${i+1}</span>
            <span><small>${current?tr('Resume','继续上次练习','متابعة التدريب'):time+' · '+tr('5 min','5 分钟','٥ دقائق')}</small><strong>${label}</strong></span>${icon('arrow')}</a>`;
        }).join('')}
      </div>`;
    }
    root.querySelectorAll('[data-flip]').forEach(b=>b.onclick=()=>{
      stop();
      index = (index + Number(b.dataset.flip) + catalog.length) % catalog.length;
      show();
    });
    show();
  }

  function controls() {
    const toggle = (id, label) => `<button class="option" data-flag="${id}" aria-pressed="${state[id]}">${icon('check')}${label}</button>`;
    return `<div class="listen-tools">
      <button class="button button-primary" data-play="all"><span class="listen-icon">${icon('play')}</span><span class="all-label">${playAll}</span></button>
      <button class="rate" data-flag="slow" aria-pressed="${state.slow}" aria-label="${tr('Slow playback','慢速播放','إبطاء الصوت')}" dir="ltr">${state.slow ? '0.75×' : '1×'}</button>
      <div class="hints">${toggle('pinyin',tr('Pinyin','拼音','بينين'))}${toggle('meaning',tr('Translation','英译','الترجمة'))}</div>
    </div>`;
  }
  function row(id) {
    const { scene, line } = lines.get(id);
    const saved = state.saved.includes(id);
    const words = window.TikStudyData?.turns.find(item=>item.id===id)?.parts;
    const zh = words?.map(({text})=>/\p{Script=Han}/u.test(text)?`<button type="button" data-lookup="${text}">${text}</button>`:text).join('')||line.zh;
    const breakdown=tr('Study sentence','拆解这句话','ادرس الجملة');
    return `<div class="line" data-line="${id}">
      <button data-play="${id}" aria-label="${playLabel} · ${line.zh}"><span class="listen-icon">${icon('sound')}</span></button>
      <div class="line-copy">
        <strong dir="ltr" lang="zh">${zh}</strong>
        <span class="pinyin" dir="ltr" lang="zh-Latn">${line.pinyin}</span>
        <span class="translation" lang="${lang === 'zh' ? 'en' : lang}">${lang === 'ar' ? line.ar : line.en}</span>
        ${savedView ? `<a href="${url(scene)}">${title(scene)} ${icon('arrow')}</a>` : ''}
      </div>
      <button data-study-line="${id}" aria-label="${breakdown} · ${line.zh}" title="${breakdown}">${icon('book')}</button>
      <button data-save="${id}" aria-label="${saved ? remove : add} · ${line.zh}" title="${saved ? remove : add}" aria-pressed="${saved}">${icon('bookmark')}</button>
    </div>`;
  }
  const back = `<a class="text-link return" href="index.html#lessons">${icon('back')} ${allLabel}</a>`;
  function book() {
    document.title = phrasebook + ' | tiktalk';
    root.innerHTML = `<div class="container book">${back}<h1>${phrasebook}</h1>
      <div class="book-languages"><strong>${tr('Mandarin','中文','الصينية')}</strong>
        <a class="text-link" href="chinese.html?mode=review">${tr('Review Chinese videos','复习中文短片','راجع مقاطع الصينية')} ${icon('arrow')}</a>
        <a class="text-link" href="learn.html?mode=review">${tr('Review English phrases','复习英语表达','راجع عبارات الإنجليزية')} ${icon('arrow')}</a>
      </div><p>${local}</p>
      <a href="tools.html?mode=review" class="book-review" data-tool="review">${icon('book')} ${tr('My words','生词本','كلماتي')}<span data-word-count></span><small data-word-due hidden></small>${icon('arrow')}</a>
      ${state.saved.length ? controls()+state.saved.map(row).join('') : `<div class="empty">${icon('bookmark')}<p>${tr('Tap the bookmark beside a line to practice it here.','点击对话旁的书签，就可以在这里复习那句话。','اضغط على علامة الحفظ بجانب أي جملة للتدرّب عليها هنا.')}</p><a class="button button-primary" href="${url(nextUp() || catalog[0])}">${tr('Open a lesson','去练习','افتح درسًا')} ${icon('arrow')}</a></div>`}
    </div>`;
  }
  function lessonPage() {
    state.last = lesson.id;
    write();
    document.title = title(lesson) + ' | tiktalk';
    const i = catalog.indexOf(lesson);
    const related = window.tiktalkStories.find(s=>s.scene===lesson.id);
    const clip=Object.keys(window.TikRounds.pairs).find(k=>window.TikRounds.pairs[k]===lesson.id);
    const next = catalog[i+1];
    root.innerHTML = `<div class="container lesson-page">
      <div class="lesson-nav">${back}
        <div class="steps" dir="ltr">${catalog.map(scene => `<a href="${url(scene)}" ${scene===lesson?'aria-current="step"':''} class="${state.done.includes(scene.id)?'complete':''}" title="${title(scene)}" aria-label="${title(scene)}">${number(scene)}</a>`).join('')}</div>
      </div>
      <div class="reading">
        <div class="reading-aside">
          <div class="story">
            ${plate(lesson)}
            <div class="eyebrow">${tr('Lesson ','第 ','الدرس ')}${number(lesson)}${lang === 'zh' ? ' 课' : ''}</div>
            <h1>${title(lesson)}</h1>
          </div>
          <aside class="usage"><h2>${tr('A note on usage','用法笔记','ملاحظة لغوية')}</h2><p>${lesson.note[lang]}</p>
            ${related ? `<a class="text-link" href="journal.html?story=${related.id}">${icon('book')} ${related[lang].title} ${icon('arrow')}</a>` : ''}
          </aside>
          <a class="routine-link text-link" ${guided() ? 'hidden' : ''} href="${url(lesson)}&practice=listen">${icon('audio')} ${tr('Try the 15-minute routine','练习 15 分钟','جرّب تدريب الـ١٥ دقيقة')} ${icon('arrow')}</a>
          <a class="lesson-english" href="chinese.html#${['C11','C05','C02','C02','C08','C10'][i]}">${icon('play')} ${tr('Watch a Chinese clip','看中文短片','شاهد مقطعًا لتعلّم الصينية')} ${icon('arrow')}</a>
          ${clip && params.get('from')===clip ? `<a class="text-link" href="learn.html#${clip}">${tr('Back to the English clip','回到英语短片','العودة إلى الفيديو الإنجليزي')}</a>`:''}
        </div>
        <div class="dialogue">
          ${controls()}
          <div class="dialogue-guide"><span>${tr('Tap a word for its meaning.','点中文词语查释义。','اضغط على الكلمة لمعرفة معناها.')}</span>
          <button class="text-link" data-coach>${icon('audio')} ${tr('Role-play','角色对练','تبادل الأدوار')}</button></div>
          ${lesson.lines.map((line,index) => row(lesson.id + '-' + index)).join('')}
        </div>
        <section class="check">
          <h2>${tr('Your turn','换你来说','دورك الآن')}</h2>
          <p>${lesson.quiz.prompt[lang]}</p>
          <div class="responses">${lesson.quiz.choices.map((phrase,n) => `<button data-choice="${n}" dir="ltr" lang="zh"><span>${'ABC'[n]}</span><b>${phrase}<small class="pinyin" lang="zh-Latn">${lesson.quiz.pinyin[n]}</small></b></button>`).join('')}</div>
          <div id="result" role="status"></div>
          <div class="after-check">
            <a class="text-link" href="mandarin.html?saved">${icon('bookmark')} ${phrasebook}</a>
            <a class="button button-secondary" id="nextScene" href="${next ? url(next) : 'index.html#lessons'}">${next ? title(next) : allLabel} ${icon('arrow')}</a>
          </div>
        </section>
      </div>
    </div>`;
  }
  function answer(button) {
    const correct = Number(button.dataset.choice) === lesson.quiz.correct;
    const feedback = root.querySelector('#result');
    const link = root.querySelector('#nextScene');
    button.classList.add(correct ? 'right' : 'miss');
    button.disabled = true;
    if (!correct) {
      feedback.textContent = tr('Try another answer. The usage note may help.', '再试一次，可以参考用法笔记。', 'جرّب إجابة أخرى. راجع الملاحظة اللغوية.');
      return;
    }
    root.querySelectorAll('[data-choice]').forEach(b => { b.disabled = true; });
    button.insertAdjacentHTML('beforeend',icon('check'));
    feedback.innerHTML = `<strong>${tr('That’s right.','答对了！','صحيح!')}</strong> ${lesson.quiz.why[lang]}`;
    window.Journey?.award('zh',lesson.id);
    if (!state.done.includes(lesson.id)) state.done.push(lesson.id);
    root.querySelector('[aria-current="step"]').classList.add('complete');
    write();
    const next = nextUp();
    link.className = 'button button-primary';
    link.href = next ? url(next) : 'index.html#lessons';
    link.innerHTML = (next ? title(next) : allLabel) + icon('arrow');
    if (!next) feedback.insertAdjacentHTML('beforeend', `<p>${tr('All six lessons complete.','六节课全部完成。','أكملت الدروس الستة.')}</p>`);
    link.focus({preventScroll:true});
    link.scrollIntoView({block:'nearest'});
  }
  function updateFlags() {
    root.classList.toggle('no-pinyin', !state.pinyin);
    root.classList.toggle('no-meaning', !state.meaning);
  }
  const guided = () => ['listen','words','speak'].includes(new URLSearchParams(location.search).get('practice'));
  function draw() {
    if (home) homePage();
    else if (savedView) book();
    else {
      lessonPage();
      if (guided()) window.startRoutine({root,lesson,stop});
    }
    updateFlags();
  }

  // Reuse one player across turns so sequential playback works on mobile.
  const player = new Audio();
  const trackUrl = id => 'assets/audio/' + id + '.mp3?v=20261212-2';
  // Load the next turn while the current speaker is talking. A slow or failed
  // prefetch falls back to the normal player URL, including on replay.
  const prepared = new Map();
  async function prepare(id, token) {
    if (!id || prepared.has(id)) return;
    try {
      const response = await fetch(trackUrl(id));
      if (!response.ok) return;
      const blob = await response.blob();
      if (token === run && !prepared.has(id)) prepared.set(id, URL.createObjectURL(blob));
    } catch { /* Normal playback can still fetch the file directly. */ }
  }
  let active, gap, run = 0;
  draw();
  function mark(button, playing) {
    if (!button) return;
    const all = button.dataset.play === 'all';
    button.classList.toggle('playing', playing);
    button.querySelector('.listen-icon').innerHTML = icon(playing ? 'stop' : all ? 'play' : 'sound');
    if (all) button.querySelector('.all-label').textContent = playing ? stopLabel : playAll;
    else button.setAttribute('aria-label', (playing ? stopLabel : playLabel) + ' · ' + lines.get(button.dataset.play).line.zh);
  }
  function stop() {
    ++run;
    clearTimeout(gap);
    player.onended = player.onerror = null;
    player.pause();
    root.querySelectorAll('.playing').forEach(b => mark(b,false));
    active = null;
  }
  function listen(button) {
    const continuing = active === button || button.classList.contains('playing');
    stop();
    if (continuing) return;
    active = button;
    const token = run;
    const id = button.dataset.play;
    const queue = id === 'all' ? [...root.querySelectorAll('[data-line]')].map(el => el.dataset.line) : [id];
    mark(button,true);
    function playNext() {
      if (run !== token) return;
      const lineId = queue.shift();
      if (!lineId) return stop();
      const current = root.querySelector(`[data-play="${lineId}"]`);
      mark(current,true);
      player.src = prepared.get(lineId) || trackUrl(lineId);
      player.playbackRate = state.slow ? 0.75 : 1;
      player.onended = () => {
        mark(current,false);
        if (queue.length) gap = setTimeout(playNext, state.slow ? 950 : 340);
        else stop();
      };
      const failed = () => {
        if (token !== run) return;
        stop();
        announce(tr('Audio couldn’t load. Tap to try again.', '音频暂时无法载入，请点击重试。', 'تعذّر تحميل الصوت. اضغط للمحاولة مجددًا.'));
      };
      player.onerror = failed;
      player.play().catch(failed);
      if (queue.length) void prepare(queue[0], token);
    }
    playNext();
  }

  root.addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b) return;
    const { category, play, save, choice, flag } = b.dataset;
    if (category !== undefined) {
      root.querySelectorAll('[data-category]').forEach(el => el.setAttribute('aria-pressed', String(el === b)));
      root.querySelectorAll('[data-group]').forEach(el => { el.hidden = category!=='0' && el.dataset.group!==category; });
    }
    if (b.hasAttribute('data-coach')) {stop();window.TikCoach.open(lesson,lang);}
    if (play) listen(b);
    if (choice !== undefined) answer(b);
    if (save) {
      const wasSaved = state.saved.includes(save);
      state.saved = wasSaved ? state.saved.filter(id => id !== save) : [save, ...state.saved];
      b.setAttribute('aria-pressed',String(!wasSaved));
      b.title = wasSaved ? add : remove;
      b.setAttribute('aria-label', b.title + ' · ' + lines.get(save).line.zh);
      announce(wasSaved ? tr('Removed from phrasebook','已移出收藏夹','حُذفت من عباراتك') : tr('Saved to phrasebook','已加入收藏夹','حُفظت في عباراتك'));
      write();
      if (savedView) {
        stop();
        book();
        document.dispatchEvent(new Event('studycount'));
      }
    }
    if (flag) {
      state[flag] = !state[flag];
      b.setAttribute('aria-pressed',String(state[flag]));
      if (flag === 'slow') {
        player.playbackRate = state.slow ? 0.75 : 1;
        b.textContent = player.playbackRate + '×';
      }
      updateFlags();
      write();
    }
  });
  document.addEventListener('studyopen',stop);
  window.addEventListener('pagehide', () => {
    stop();
    prepared.forEach(src => URL.revokeObjectURL(src));
    prepared.clear();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { read(); draw(); }
  });
};
