window.startLearning = function (lang,firstLesson) {
  if(window.TikWelcome?.hold(lesson=>window.startLearning(lang,lesson)))return;
  const root = document.getElementById('learningApp');
  if (!root) return;
  const {tr} = window.tiktalk;
  const C = window.LearningCore, c = window.LEARNING_COPY[lang];
  const goals=window.practiceLabels();
  const languageDirection = lang === 'ar' ? 'rtl' : 'ltr';
  const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const $ = id => document.getElementById(id);
  const source = (window.LEARN_VIDEO_DATA?.items || []).filter(i => window.LESSON_NOTES[i.id]).map(item => {
    const [level,topic,phrase,example,zh,ar] = window.LESSON_NOTES[item.id];
    const result = {...item,level,topic,phrase,example,meaning: lang === 'zh' ? zh : lang === 'ar' ? ar : window.LESSON_MEANINGS[item.id]};
    if (item.id === 'A026') {
      result.prompt = 'What does “I feel sick” mean?';
      result.answers = ['I feel ill or nauseous.', 'I feel excited.', 'I feel hungry.', 'I feel relaxed.'];
      result.correctIndex = 0;
      if (lang === 'en') result.meaning = result.answers[0];
    }
    return result;
  });
  let storage;
  try { storage = window.localStorage; } catch { /* Private browsers may deny storage entirely. */ }
  let state = C.read(storage), mode = 'discover', ordered = [], active = 0, observer, toastTimer, dirty = false, quizItem, lastAnswer = null;
  if(firstLesson){
    state.level=window.TikLearner.levels.indexOf(firstLesson.profile.level)+1;
    state.onboarded=true;
    state.exampleLanguage=firstLesson.profile.teach;
  }
  const params = new URLSearchParams(location.search);
  const topicParam = params.get('topic');
  if (C.TOPICS.includes(topicParam)) state.topics = [topicParam];
  const topicName = topic => c.topics[C.TOPICS.indexOf(topic)];
  const getActive = () => ordered[active];
  const currentVideo = () => root.querySelector('.is-current video');
  const persist = () => { const ok=C.write(storage,state); if (!ok) $('localNote').textContent = c.storageError; return ok; };
  const clock = seconds => Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
  const icons = {
    play: '<path d="M6 3v18l15-9z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
    bookmark: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-5Z"/>',
    sliders: '<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
    search: '<circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 6 6"/>',
    prev: '<path d="M20 12H4m7-7-7 7 7 7"/>',
    next: '<path d="M4 12h16m-7 7 7-7-7-7"/>',
    close: '<path d="m5 5 14 14M5 19 19 5"/>'
  };
  const icon = name => `<svg aria-hidden="true" class="clip-icon ${name}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  function toast(message) {
    $('learningToast').textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('learningToast').textContent = ''; }, 2500);
  }
  root.innerHTML = `
    <header class="learning-header">
      <h1>${c.title}</h1>
      <div class="learning-utilities">
        <button id="myCards"><img src="./logo.svg" width="26" height="26" alt=""><span>${tr('Postcards','明信片','البطاقات')}</span><bdi id="cardCount"></bdi></button>
        <button id="openPreferences" aria-label="${c.preferences}">${icon('sliders')}<span>${c.preferences}</span></button></div>
    </header>
    <div class="learning-tabs">
      <button id="discoverTab">${c.discover}</button>
      <button id="reviewTab">${c.review} <span id="reviewCount"></span></button>
      <button id="jumpToLibrary" aria-label="${c.library}">${icon('search')}${c.library}</button>
      <div class="feed-pagination" role="group">
        <button id="previousVideo">${icon('prev')}</button>
        <span id="feedPosition" dir="ltr" aria-live="polite" aria-atomic="true"></span>
        <button id="nextVideo">${icon('next')}</button>
      </div>
    </div>
    <div class="learning-layout">
      <div class="video-stage">
        <div id="feedViewport" class="lesson-viewport" tabindex="0" aria-label="${c.discover}">
          <div id="feedTrack"></div>
        </div>
        <div class="short-actions">
          <button data-action="round">${window.tiktalk.icon('sound')}${c.game}</button>
          <button data-action="quiz">${c.quiz}</button>
        </div>
        <div id="clipLoop" class="clip-loop" hidden></div>
      </div>
      <section id="lessonStudy" tabindex="-1">
        <div id="lessonNotes"></div>
        <div id="practice" hidden>
          <div class="editorial-kicker" id="quizLabel"></div>
          <h2 id="lessonQuestion" tabindex="-1"></h2>
          <div id="lessonAnswers" lang="en" dir="ltr"></div>
          <p id="lessonFeedback" role="status"></p>
          <details id="lessonHint"><summary>${c.recallHint}</summary><div id="lessonTakeaway"></div></details>
          <div class="lesson-actions">
            <button class="button button-primary" id="continueLearning" hidden></button>
            <button class="button button-secondary" id="retryQuestion" hidden>${c.retry}</button>
            <button data-action="save" id="saveFromQuiz"></button>
            <button class="text-link" id="closeQuiz"></button>
          </div>
        </div>
      </section>
      <aside id="clipLibrary">
        <div class="library-heading"><h2>${c.library}</h2><small id="matchCount" role="status"></small></div>
        <label class="clip-search">${icon('search')}<input type="search" id="clipSearch" placeholder="${c.search}" aria-label="${c.search}" dir="auto"></label>
        <div class="library-filters">
          <select id="topicFilter" aria-label="${c.topicLabel}"><option value="">${c.anyTopic}</option>
            ${C.TOPICS.map(id => `<option value="${id}">${topicName(id)}</option>`).join('')}
          </select>
          <select id="levelFilter" aria-label="${c.levelLabel}"><option value="">${c.anyLevel}</option>
            ${c.levels.map((level,index) => `<option value="${index+1}">${level}</option>`).join('')}
          </select>
        </div>
        <div class="library-switches"><label class="saved-filter"><input type="checkbox" id="savedFilter">${c.savedOnly}</label>
        <label class="saved-filter"><input type="checkbox" id="loopsFilter">${tr('Saved loops','收藏的片段','مقاطع التكرار المحفوظة')}</label></div>
        <div id="clipList"></div>
      </aside>
      <section id="learningProgress" aria-label="${c.progress}">
        <div class="clip-totals">
          <span><strong id="todayCount"></strong> ${c.today}</span>
          <span><strong id="recognizedCount"></strong> ${c.recognized}</span>
          <span><strong id="savedCount"></strong> ${c.saved}</span>
          <span><strong id="recalledCount"></strong> ${tr('recalled on a later day','隔天复习答对','تذكّرتها في يوم لاحق')}</span>
        </div>
        <progress id="learningMeter" aria-label="${c.today}"></progress>
        <p id="progressCaption"></p><p id="localNote">${c.storage}</p>
      </section>
    </div>
    <dialog class="learning-dialog" id="preferencesDialog" aria-labelledby="preferencesTitle">
      <div class="dialog-heading">
        <h2 id="preferencesTitle">${c.prefTitle}</h2>
        <button id="closePrefs" aria-label="${c.close}">${icon('close')}</button>
      </div>
      <p>${c.prefLead}</p>
      <form id="preferencesForm">
        <fieldset><legend>${goals.label}</legend><div class="choice-grid">
          ${C.FOCUS.map(id=>`<label><input type="radio" name="focus" value="${id}"><span>${goals.goal(id)}</span></label>`).join('')}
        </div></fieldset>
        <fieldset><legend>${c.levelLabel}</legend><div class="choice-grid">
          ${c.levels.map((label,i)=>`<label><input type="radio" name="level" value="${i+1}"><span>${label}</span></label>`).join('')}
        </div></fieldset>
        <fieldset><legend>${c.topicLabel}</legend><div class="choice-grid">
          ${C.TOPICS.map((id,i)=>`<label><input type="checkbox" name="topic" value="${id}"><span>${c.topics[i]}</span></label>`).join('')}
        </div></fieldset>
        <div class="pref-selects">
          <label>${tr('New English expressions per day','每天新学英语表达','تعبيرات إنجليزية جديدة يوميًا')}<select name="goal">${[3,5,10].map(n=>`<option value="${n}">${n} ${c.goalUnit}</option>`).join('')}</select></label>
          <label>${c.supportLabel}<select name="support">${['any','english','arabic'].map((x,i)=>`<option value="${x}">${c.supportOptions[i]}</option>`).join('')}</select></label>
        </div>
        <button type="submit" class="button button-primary">${c.savePrefs}</button>
      </form>
    </dialog>
    <div id="learningToast" role="status"></div>`;
  const prefs = $('preferencesDialog'), viewport = $('feedViewport');
  // Keep one set of controls and one source of truth for clicks, swipes and keys.
  // At narrow widths and while reviewing, the same buttons live in the tab bar.
  const stage = root.querySelector('.video-stage');
  const tabs = root.querySelector('.learning-tabs');
  const pager = root.querySelector('.feed-pagination');
  const desktop = window.matchMedia('(min-width: 681px)');
  function placePager() {
    const side = desktop.matches && mode === 'discover';
    const slot = side ? stage : tabs;
    if (pager.parentNode !== slot) slot.append(pager);
    pager.setAttribute('aria-label',mode === 'review' ? c.review : c.discover);
    for (const [id,key,symbol] of [['previousVideo','ArrowUp','↑'],['nextVideo','ArrowDown','↓']]) {
      const button = $(id);
      const label = button.getAttribute('aria-label');
      button.title = side ? label + ' (' + symbol + ')' : label;
      button.setAttribute('aria-controls',mode === 'review' ? 'practice' : 'feedViewport');
      if (side) button.setAttribute('aria-keyshortcuts',key);
      else button.removeAttribute('aria-keyshortcuts');
    }
  }
  desktop.addEventListener?.('change', placePager);
  const jump = node => {
    node.focus({preventScroll:true});
    if (node.getBoundingClientRect().top < 75 || node.getBoundingClientRect().bottom > innerHeight) {
      node.scrollIntoView({block:'start'});
    }
  };
  const searchText = value => value.toLowerCase().replace(/[’']/g,'').trim();
  function markCurrentClip() {
    const list = $('clipList');
    list.querySelectorAll('[data-clip]').forEach(button => {
      const isCurrent = button.dataset.clip === getActive()?.id;
      button.setAttribute('aria-current',String(isCurrent));
      if (!isCurrent || $('clipSearch') === document.activeElement) return;
      const row = button.getBoundingClientRect(), bounds = list.getBoundingClientRect();
      if (row.top < bounds.top || row.bottom > bounds.bottom) {
        list.scrollTop += row.top - bounds.top - (bounds.height - row.height)/2;
      }
    });
  }
  function renderLibrary() {
    const q = searchText($('clipSearch').value);
    const catalog = [...ordered, ...source.filter(i => !ordered.includes(i))];
    const items = catalog.filter(i =>
      (!$('loopsFilter').checked || state.loops[i.id]) &&
      (!$('savedFilter').checked || state.favorites[i.id]) &&
      (!$('levelFilter').value || i.level === Number($('levelFilter').value)) &&
      (!$('topicFilter').value || i.topic === $('topicFilter').value) &&
      searchText([i.phrase,i.example,i.meaning,topicName(i.topic)].join(' ')).includes(q)
    );
    $('matchCount').textContent = items.length + ' / ' + source.length;
    $('clipList').innerHTML = items.map(i => `
      <button data-clip="${i.id}">
        <span><b lang="en" dir="ltr">${e(i.phrase)}</b><small>${topicName(i.topic)} · ${c.levels[i.level-1]}</small></span>
        <small dir="ltr">${state.answers[i.id]?.recognizedAt ? '<span class="recognized" role="img" aria-label="'+c.recognized+'">✓</span> ' : ''}${state.loops[i.id]?'↻ ':''}${clock(i.durationSeconds)}</small>
      </button>`).join('') || (mode === 'saved' && !source.some(i=>state.favorites[i.id])
        ? `<p>${tr('Save a phrase during a lesson to find it here.','在课程中收藏的短语会出现在这里。','احفظ عبارة أثناء الدرس لتجدها هنا.')}</p><button class="text-link" data-action="discover">${c.discover}</button>`
        : `<p>${c.noMatch}</p><button class="text-link" data-action="clear">${c.clear}</button>`);
    markCurrentClip();
  }
  for (const id of ['clipSearch','topicFilter','levelFilter','savedFilter','loopsFilter']) $(id).addEventListener('input',renderLibrary);
  $('jumpToLibrary').onclick = () => {
    $('clipSearch').focus({preventScroll:true});
    $('clipLibrary').scrollIntoView({block:'start'});
  };
  let progressTimer;
  function renderProgress() {
    clearTimeout(progressTimer);
    const now=Date.now();
    const upcoming=Object.values(state.answers).map(a=>a?.dueAt).filter(at=>at>now);
    if(upcoming.length)progressTimer=setTimeout(()=>{
      renderProgress();
      if(mode==='review' && !getActive())switchMode('review');
    },Math.min(86400000, Math.min(...upcoming)-now+50));
    const m = C.metrics(source,state);
    $('todayCount').textContent = m.today + ' / ' + state.goal;
    $('recognizedCount').textContent = m.recognized;
    $('savedCount').textContent = m.saved;
    $('recalledCount').textContent = m.recalled;
    $('reviewCount').textContent = C.review(source,state).length;
    $('learningMeter').max = state.goal;
    $('learningMeter').value = Math.min(m.today,state.goal);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate()-1);
    const streak = [C.day(),C.day(yesterday)].includes(state.lastDay) ? state.streak : 0;
    $('progressCaption').textContent = m.today >= state.goal ? c.goalDone : streak ? `${streak} ${streak === 1 && lang === 'en' ? 'day of practice' : c.streak}` : c.emptyProgress;
  }
  function syncSave() {
    const saved = !!state.favorites[getActive()?.id];
    root.querySelectorAll('[data-action="save"]').forEach(button => {
      button.innerHTML = icon('bookmark') + (saved ? c.savedButton : c.save);
      button.setAttribute('aria-pressed',String(saved));
    });
  }
  const examples = new Map(window.TikExamples.map(i => [i.id,i]));
  const translationControl = id => `<select id="${id}" aria-label="${c.translation}" title="${c.translation}">
    <option value="en">${c.original}</option>
    <option value="ar" lang="ar">+ العربية</option>
    <option value="zh" lang="zh">+ 中文</option>
  </select>`;
  function chooseTranslation(event) {
    state.exampleLanguage = event.target.value;
    renderTranslation();
    if (!persist() && $('playRound')?.open) {
      $('playRound').querySelector('.round-error').textContent = c.storageError;
    }
  }
  function renderTranslation() {
    const code = ['en','ar','zh'].includes(state.exampleLanguage) ? state.exampleLanguage : lang;
    const translation = examples.get(getActive()?.id)?.[code];
    for (const control of [$('exampleLanguage'),$('roundLanguage')]) {
      if (!control) continue;
      control.value = code;
      control.onchange = chooseTranslation;
    }
    document.querySelectorAll('#learningApp .example-translation, #playRound .example-translation').forEach(node => {
      node.lang = code;
      node.dir = code === 'ar' ? 'rtl' : 'ltr';
      node.hidden = code === 'en' || !translation;
      node.textContent = node.hidden ? '' : translation;
    });
  }
  // The short recordings follow the editorial examples, not the video soundtrack.
  let sample, sampleTimeout;
  function syncSample() {
    root.querySelectorAll('[data-action="example"]').forEach(button => {
      button.innerHTML = window.tiktalk.icon(sample ? 'stop' : 'sound') + (sample ? c.stop : c.listen);
    });
  }
  function stopSample() {
    if (!sample) return;
    clearTimeout(sampleTimeout);
    sample.onended = sample.onerror = null;
    sample.pause();
    sample = null;
    syncSample();
    const message = root.querySelector('.is-current .video-message');
    if (message?.dataset.status === 'ready') revealVideo(message);
  }
  function pauseMedia() {
    stopSample();
    currentVideo()?.pause();
  }
  function playSample(item) {
    if (sample) { stopSample(); return; }
    currentVideo()?.pause();
    manuallyPaused = true;
    const sound = new Audio('assets/listening/' + item.id + '.mp3');
    sample = sound;
    syncSample();
    const fail = () => {
      if (sample !== sound) return;
      stopSample();
      toast(c.sampleError);
    };
    sound.onended = () => {
      if (sample !== sound) return;
      stopSample();
      if (!document.hidden && getActive()===item && $('practice').hidden) $('readAlong').hidden=false;
    };
    sound.onerror = fail;
    sampleTimeout = setTimeout(fail,15000);
    sound.play().catch(fail);
  }
  function renderNotes(i) {
    $('practice').hidden = true;
    $('lessonNotes').hidden = false;
    const rating=state.shadowing[i.id]?.ok;
    $('lessonNotes').innerHTML = `
      <div class="lesson-heading">
        <div class="editorial-kicker">${topicName(i.topic)} · ${c.levels[i.level-1]}</div>
        <button data-action="save"></button>
      </div>
      <h2 lang="en" dir="ltr">${e(i.phrase)}</h2>
      <p class="clip-meta">${i.voice === 'Pure English' ? c.englishAudio : c.arabicAudio} · <bdi>${clock(i.durationSeconds)}</bdi></p>
      <button class="why-english" data-action="settings">${icon('sliders')}${goals.reason(i,state,topicName)}</button>
      <button class="round-launch" data-action="round">
        <span class="round-art"><span class="scene-art art-${window.TikRounds.picture(i.id)}"></span></span>
        <span><strong>${state.postcards[i.id]?.earned ? tr('Play again','再玩一局','العب من جديد') : c.game}</strong>
        <small>${tr('Listen, build and reply','听一句，拼一句，答一句','استمع ورتّب وأجب')}</small></span>
        ${window.tiktalk.icon('arrow')}
      </button>
      <div class="lesson-actions">
        <button class="button button-secondary" data-action="quiz">${c.quiz}</button>
      </div>
      <div class="clip-example">
        <div class="example-controls">
          <button data-action="example"></button>
          ${window.VoiceCoach?.open?`<button type="button" class="clip-translate" data-action="voice" aria-haspopup="dialog">${window.tiktalk.icon('audio')}${tr('AI pronunciation','AI 跟读纠音','تدريب النطق بالذكاء الاصطناعي')}</button>`:''}
          ${translationControl('exampleLanguage')}
        </div>
        <p lang="en" dir="ltr">${e(i.example)}</p>
        <p class="example-translation" hidden></p>
        <div id="readAlong" class="clip-tailor" ${rating===undefined?'hidden':''}>
          <div class="lesson-actions">
            <small>${tr('Can you repeat it?','试着跟读这句','هل استطعت ترديد الجملة؟')}</small>
            <button data-action="shadow" data-ok="yes" aria-pressed="${rating===true}">${tr('I kept up','跟上了','ردّدتها بسهولة')}</button>
            <button data-action="shadow" data-ok="no" aria-pressed="${rating===false}">${tr('Needs practice','还需练习','أحتاج إلى تدريب')}</button>
          </div>
        </div>
        <button class="clip-translate" data-study-line="${e(i.id)}">${window.tiktalk.icon('book')} ${window.tiktalk.tr('Translate & practice','翻译和练习','ترجم وتدرّب')}</button>
        <details id="clipMeaning"><summary>${c.meaning}</summary><p>${e(i.meaning)}</p></details>
      </div>
      <details class="clip-tailor">
        <summary>${c.tailor}</summary>
        <div class="lesson-actions">
          <button data-action="easy">${c.easy}</button>
          <button data-action="hard">${c.hard}</button>
          <button data-action="like" aria-pressed="${!!state.likes[i.id]}">${c.like}</button>
          <button data-action="less">${c.less}</button>
        </div>
      </details>`;
    renderTranslation();
    syncSample();
    syncSave();
  }
  let hintUsed=false;
  $('lessonHint').addEventListener('toggle',event=>{if(event.currentTarget.open)hintUsed=true;});
  function openQuiz() {
    hintUsed=false;
    const i = getActive(), reviewing = mode === 'review';
    const review = reviewing && window.REVIEW_QUESTIONS[i.id];
    quizItem = reviewing ? {...i,prompt:review[0][lang],answers:review[1],correctIndex:0} : i;
    lastAnswer = null;
    pauseMedia();
    $('lessonNotes').hidden = true;
    $('practice').hidden = false;
    $('quizLabel').textContent = reviewing ? topicName(i.topic) + ' · ' + (C.due(i,state) ? c.due : c.savedButton) : c.checkTitle;
    const q = $('lessonQuestion');
    q.textContent = quizItem.prompt;
    q.lang = reviewing ? lang : 'en';
    q.dir = reviewing ? languageDirection : 'ltr';
    $('lessonAnswers').innerHTML = C.questionChoices(quizItem).map(({text,index},position) =>
      `<button class="learning-answer" data-answer="${index}"><span aria-hidden="true">${String.fromCharCode(65+position)}</span>${e(text)}</button>`).join('');
    $('lessonFeedback').textContent = '';
    $('lessonHint').open = false;
    $('lessonTakeaway').innerHTML = `<strong lang="en" dir="ltr">${e(i.phrase)}</strong><p>${e(i.meaning)}</p><p lang="en" dir="ltr">${e(i.example)}</p><p class="example-translation" hidden></p>`;
    renderTranslation();
    $('retryQuestion').hidden = $('continueLearning').hidden = true;
    $('closeQuiz').textContent = reviewing ? c.watchAgain : c.back;
    syncSave();
  }
  $('lessonAnswers').addEventListener('click',event => {
    const option = event.target.closest('[data-answer]');
    if (!option || lastAnswer !== null) return;
    lastAnswer = Number(option.dataset.answer);
    const helped=hintUsed||$('lessonHint').open;
    const {correct} = C.answer(state,quizItem,lastAnswer,Date.now(),mode==='review'&&!helped,helped);
    if (correct) window.Journey?.award('en',quizItem.id);
    persist();
    dirty = true;
    renderProgress();
    if (mode === 'discover') renderLibrary();
    $('lessonAnswers').querySelectorAll('button').forEach(button => {
      const index = Number(button.dataset.answer);
      button.disabled = true;
      button.classList.toggle('is-correct',index === quizItem.correctIndex);
      button.classList.toggle('is-wrong',index === lastAnswer && !correct);
    });
    $('lessonFeedback').innerHTML = correct ? c.correct : `${c.incorrect} <bdi lang="en">${e(quizItem.answers[quizItem.correctIndex])}</bdi>`;
    $('lessonHint').open = true;
    $('retryQuestion').hidden = correct;
    $('continueLearning').hidden = false;
    const last = active === ordered.length-1;
    $('continueLearning').textContent = mode === 'review' ? (last ? c.recallFinish : c.recallNext) : (last ? c.back : c.next);
    const nextAction = correct ? $('continueLearning') : $('retryQuestion');
    nextAction.focus({preventScroll:true});
    if (nextAction.getBoundingClientRect().bottom > innerHeight) nextAction.scrollIntoView({block:'end'});
  });
  $('retryQuestion').onclick = () => { openQuiz(); jump($('lessonQuestion')); };
  $('continueLearning').onclick = () => {
    if (active + 1 < ordered.length) next();
    else {
      if (mode === 'review') toast(c.reviewDone);
      switchMode('discover',state.activeId);
    }
    jump(mode === 'review' ? $('lessonQuestion') : viewport);
  };
  $('closeQuiz').onclick = () => {
    if (mode === 'review') switchMode('discover',getActive().id);
    else { renderNotes(getActive()); playCurrent(); }
    jump(viewport);
  };

  // Keep just the current video mounted. Swipes and search share the same player.
  let request, manuallyPaused = false;
  function revealVideo(message) {
    const moveFocus = message.contains(document.activeElement);
    message.hidden = true;
    if (moveFocus) message.parentElement.querySelector('[data-action="play"]').focus({preventScroll:true});
  }
  function stopPlayer() {
    request?.abort();
    pauseMedia();
    const previous = root.querySelector('.is-current');
    if (previous) {
      previous.classList.remove('is-current');
      previous.replaceChildren();
    }
  }
  function playCurrent() {
    const v = currentVideo();
    if (!v?.getAttribute('src') || v.error || v.hidden || sample || document.querySelector('dialog[open]') || document.hidden ||
        !$('practice').hidden || manuallyPaused) return;
    v.play().catch(() => { /* A browser may require a tap on the play button. */ });
  }
  async function loadCurrentVideo(force = false) {
    stopPlayer();
    const i = getActive(), node = $('feedTrack').children[active];
    if (!i || !node) return;
    manuallyPaused = false;
    node.classList.add('is-current');
    node.innerHTML = `
      <video playsinline loop muted preload="none" aria-label="${e(i.phrase)}"></video>
      <div class="video-message" data-status="loading">
        <div class="preview-picture" aria-hidden="true"><div class="scene-art art-${window.TikRounds.picture(i.id)}"></div></div>
        <div class="example-preview">
          <p lang="en" dir="ltr">${e(i.example)}</p>
          <p class="example-translation" hidden></p>
          <button data-action="example"></button>
        </div>
        <div class="video-status">
          <small role="status">${c.loading}</small>
          <div hidden><button data-action="retry">${c.reload}</button>
          <a href="${e(i.sourceUrl)}" target="_blank" rel="noopener noreferrer">${c.originalVideo}</a></div>
        </div>
      </div>
      <div class="playback-bar" hidden>
        <input type="range" min="0" max="1000" value="0" dir="ltr" aria-label="${c.seek}">
        <div>
          <button data-action="play" aria-label="${c.play}">${icon('play')}</button>
          <button data-action="mute">${state.muted ? c.mute : c.sound}</button>
          <span dir="ltr">0:00</span>
        </div>
      </div>`;
    const v = currentVideo(), seek = node.querySelector('input');
    const bar = node.querySelector('.playback-bar'), toggle = node.querySelector('[data-action="play"]');
    const message = node.querySelector('.video-message');
    renderTranslation();
    syncSample();
    const controller = new AbortController();
    request = controller;
    const unmountLoop=window.ClipLoop.mount({
      video:v, host:$('clipLoop'), lang,
      saved:state.loops[i.id],
      onSave:range=>{
        const previous=state.loops[i.id];
        if(range)state.loops[i.id]=range;
        else delete state.loops[i.id];
        if(!persist()) {
          if(previous)state.loops[i.id]=previous;
          else delete state.loops[i.id];
          return false;
        }
        renderLibrary();
        return true;
      },
      onRate:rate=>{state.rate=rate;persist();},
      onPlay:()=>{stopSample();manuallyPaused=false;playCurrent();}
    });
    let timeout;
    controller.signal.addEventListener('abort',()=>{
      clearTimeout(timeout);
      unmountLoop();
      v.pause();
      if (v.hasAttribute('src')) {
        v.removeAttribute('src');
        v.load();
      }
    },{once:true});
    function status(value) {
      if (controller.signal.aborted || currentVideo() !== v) return;
      clearTimeout(timeout);
      message.dataset.status = value;
      bar.hidden = v.hidden = value === 'error';
      if (value === 'error') {
        message.hidden = false;
        message.querySelector('small').textContent = c.unavailable;
        message.querySelector('.video-status div').hidden = false;
        controller.abort();
      } else if (!sample) {
        revealVideo(message);
      }
    }
    function updatePlay() {
      toggle.innerHTML = icon(v.paused ? 'play' : 'pause');
      toggle.setAttribute('aria-label',v.paused ? c.play : c.pause);
    }
    v.onloadeddata = () => status('ready');
    v.onplaying = () => { status('ready'); updatePlay(); };
    v.onwaiting = () => {
      if (controller.signal.aborted || message.dataset.status !== 'ready') return;
      clearTimeout(timeout);
      timeout = setTimeout(() => status('error'),8000);
    };
    v.oncanplay = () => status('ready');
    v.onpause = updatePlay;
    v.onerror = () => status('error');
    v.onclick = () => toggle.click();
    v.ontimeupdate = () => {
      if (!Number.isFinite(v.duration) || !v.duration || currentVideo() !== v) return;
      seek.value = Math.round(1000 * v.currentTime / v.duration);
      seek.setAttribute('aria-valuetext',clock(v.currentTime) + ' / ' + clock(v.duration));
      bar.querySelector('span').textContent = clock(v.currentTime);
      if (!document.hidden && !state.completed[i.id] && C.watched(v)) {
        state.completed[i.id] = {at:Date.now(),date:C.day()};
        dirty=true;
        persist();
      }
    };
    seek.oninput = () => { if (Number.isFinite(v.duration)) v.currentTime = v.duration * seek.value / 1000; };
    const endpoint = new URL('https://tiktalk-media-resolver.vercel.app/api/lesson');
    endpoint.searchParams.set('id',i.id);
    if (force) endpoint.searchParams.set('t',String(Date.now()));
    timeout = setTimeout(() => status('error'),8000);
    try {
      const response = await fetch(endpoint,{signal:controller.signal,credentials:'omit'});
      if (!response.ok) throw Error('Video unavailable');
      const media = await response.json();
      const url = new URL(media.url);
      if (url.protocol !== 'https:' || !url.hostname.endsWith('.vzuu.com')) throw Error('Unrecognized video host');
      if (controller.signal.aborted || currentVideo() !== v) return;
      v.src = url.href;
      v.preload = 'auto';
      v.muted = state.muted;
      v.playbackRate = state.rate;
      v.load();
      playCurrent();
    } catch { status('error'); }
  }

  function activate(index) {
    active = index;
    const item = getActive();
    $('previousVideo').disabled = active === 0;
    $('nextVideo').disabled = active >= ordered.length-1;
    $('feedPosition').textContent = item ? `${active+1} / ${ordered.length}` : '';
    if (mode === 'discover') params.delete('mode');
    else params.set('mode',mode);
    const hash = item ? '#' + encodeURIComponent(item.id) : '';
    history.replaceState(null,'',location.pathname + (params.size ? '?' + params : '') + hash);
    if (mode === 'saved') return;
    if (!item) {
      $('practice').hidden = true;
      $('lessonNotes').hidden = false;
      $('lessonNotes').innerHTML = `<h2>${c.reviewEmpty}</h2><p>${c.reviewLead}</p><button data-action="discover" class="button button-primary">${c.back}</button>`;
      return;
    }
    if (mode === 'review') {
      openQuiz();
      return;
    }
    state.activeId = item.id;
    persist();
    renderNotes(item);
    markCurrentClip();
    void loadCurrentVideo();
  }
  function paintFeed() {
    observer?.disconnect();
    stopPlayer();
    const track = $('feedTrack');
    track.innerHTML = mode === 'review' ? '' : ordered.map((i,index) =>
      `<article class="lesson-slide" data-index="${index}" data-id="${i.id}"></article>`).join('');
    viewport.scrollTop = active * viewport.clientHeight;
    activate(active);
    if (mode !== 'discover' || !window.IntersectionObserver) return;
    observer = new IntersectionObserver(entries => {
      const hit = entries.find(x => x.intersectionRatio > .6 && x.target.isConnected);
      if (!hit) return;
      const index = Number(hit.target.dataset.index);
      if (index === active || Math.abs(viewport.scrollTop - viewport.clientHeight*index) > viewport.clientHeight*.4) return;
      if (dirty && index > active) next(index-active);
      else activate(index);
    },{root:viewport,threshold:.6});
    for (const slide of track.children) observer.observe(slide);
  }
  function switchMode(value,keepId) {
    if (mode === 'saved') $('savedFilter').checked = false;
    mode = value;
    dirty = false;
    const reviewing = mode === 'review', saved = mode === 'saved';
    ordered = saved ? [] : reviewing ? C.review(source,state) : C.rank(source,state);
    // A shared clip starts a fresh feed. Clips earlier in rank order haven't
    // been watched yet and must still be available on the next swipe.
    const selected = source.find(i => i.id === keepId);
    if (selected && (mode==='discover'||(reviewing&&ordered.includes(selected)))) ordered=[selected,...ordered.filter(i=>i!==selected)];
    active = Math.max(0,ordered.findIndex(i => i.id === keepId));
    $('discoverTab').setAttribute('aria-pressed',String(mode === 'discover'));
    $('reviewTab').setAttribute('aria-pressed',String(reviewing));
    $('previousVideo').setAttribute('aria-label',reviewing ? c.recallPrevious : c.previous);
    $('nextVideo').setAttribute('aria-label',reviewing ? c.recallNext : c.next);
    root.classList.toggle('is-reviewing',reviewing);
    root.classList.toggle('is-saved',saved);
    stage.hidden = viewport.hidden = $('jumpToLibrary').hidden = reviewing || saved;
    $('lessonStudy').hidden = pager.hidden = saved;
    $('clipLibrary').hidden = reviewing;
    $('clipLibrary').querySelector('h2').textContent = saved ? tr('Saved English lessons','收藏的英语课','دروس الإنجليزية المحفوظة') : c.library;
    $('savedFilter').disabled = saved;
    if (saved) $('savedFilter').checked = true;
    placePager();
    paintFeed();
    renderProgress();
    if (!reviewing) renderLibrary();
  }
  function next(delta=1) {
    const index = active + delta;
    if (index < 0 || index >= ordered.length) return;
    if (delta > 0 && dirty && mode === 'discover') {
      const seen = ordered.slice(0,active+1);
      ordered = [...seen,...C.rank(source,state).filter(i => !seen.includes(i))];
      active = Math.min(index,ordered.length-1);
      dirty = false;
      paintFeed();
    } else {
      viewport.scrollTop = index * viewport.clientHeight;
      activate(index);
    }
  }
  root.addEventListener('click',event => {
    const b = event.target.closest('button');
    if (!b) return;
    if (b.dataset.clip) {
      if (getActive()?.id !== b.dataset.clip) switchMode('discover',b.dataset.clip);
      else if (!$('practice').hidden) { renderNotes(getActive()); playCurrent(); }
      jump(viewport);
      return;
    }
    const action = b.dataset.action;
    if (!action) return;
    if (action === 'settings') { $('openPreferences').click(); return; }
    if (action === 'clear') {
      $('clipSearch').value = $('topicFilter').value = $('levelFilter').value = '';
      $('loopsFilter').checked = false;
      $('savedFilter').checked = mode === 'saved';
      renderLibrary();
      return;
    }
    if (action === 'discover') { switchMode('discover',state.activeId); return; }
    const i = getActive(), v = currentVideo();
    if (!i) return;
    if (action === 'quiz') { openQuiz(); jump($('lessonQuestion')); }
    if (action === 'save') {
      if (state.favorites[i.id]) delete state.favorites[i.id];
      else { state.favorites[i.id] = {at:Date.now()}; toast(c.reviewLater); }
      persist();
      syncSave();
      renderProgress();
      if (mode === 'discover' && $('savedFilter').checked) renderLibrary();
    }
    if (action === 'play') {
      stopSample();
      manuallyPaused = !v.paused;
      if (manuallyPaused) v.pause();
      else playCurrent();
    }
    if (action === 'example') playSample(i);
    if (action === 'voice' && window.VoiceCoach?.open) {
      manuallyPaused=true;
      pauseMedia();
      const session=state;
      window.VoiceCoach.open({
        lang:'en',text:i.example,latin:'',url:'assets/listening/'+i.id+'.mp3',key:i.id,
        onResult:result=>{
          if(session===state && getActive()===i && C.recordSpeech(i.id,result))dirty=true;
        }
      });
    }
    if (action === 'shadow' && !$('readAlong').hidden) {
      state.shadowing[i.id]={at:Date.now(),ok:b.dataset.ok==='yes'};
      for (const option of $('readAlong').querySelectorAll('button')) option.setAttribute('aria-pressed',String(option===b));
      dirty=true;
      persist();
      toast(tr('We’ll use that for future clips.','下次推荐会参考这次跟读。','سنراعي ذلك في اقتراح المقاطع القادمة.'));
    }
    if (action === 'mute') {
      v.muted = state.muted = !state.muted;
      b.textContent = state.muted ? c.mute : c.sound;
      persist();
    }
    if (action === 'round') rounds.start(i);
    if (action === 'retry') {
      void loadCurrentVideo(true);
      viewport.focus({preventScroll:true});
    }
    if (['easy','hard','like','less'].includes(action)) {
      if (action === 'easy' || action === 'hard') {
        state.level = Math.max(1,Math.min(3,C.targetLevel(state)+(action === 'easy' ? 1 : -1)));
        state.levelSetAt = Date.now();
      }
      if (action === 'like') {
        if (state.likes[i.id]) delete state.likes[i.id];
        else state.likes[i.id] = {at:Date.now()};
        delete state.feedback[i.id];
        b.setAttribute('aria-pressed',String(!!state.likes[i.id]));
      } else {
        if (action === 'less') delete state.likes[i.id];
        state.feedback[i.id] = action;
      }
      dirty = true;
      persist();
      toast(c.tuned);
      if (action !== 'like') next();
    }
  });
  $('openPreferences').onclick = () => {
    pauseMedia();
    const f = $('preferencesForm');
    f.elements.focus.value = state.focus;
    f.elements.level.value = state.level;
    f.querySelectorAll('[name="topic"]').forEach(i => i.checked = state.topics.includes(i.value));
    f.elements.goal.value = state.goal;
    f.elements.support.value = state.support;
    prefs.showModal();
  };
  $('preferencesForm').onsubmit = event => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    state = C.normalize({...state,focus:f.get('focus'),level:Number(f.get('level')),levelSetAt:Number(f.get('level'))===state.level?state.levelSetAt:Date.now(),topics:f.getAll('topic'),goal:Number(f.get('goal')),support:f.get('support'),onboarded:true});
    persist();
    prefs.close();
    params.delete('topic');
    switchMode('discover');
  };
  $('closePrefs').onclick = () => prefs.close();
  prefs.onclose = playCurrent;
  prefs.onclick = event => {
    if (event.target !== prefs) return;
    const r = prefs.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) prefs.close();
  };
  $('discoverTab').onclick = () => { if (mode !== 'discover') switchMode('discover',state.activeId); };
  $('reviewTab').onclick = () => switchMode('review');
  $('previousVideo').onclick = () => next(-1);
  $('nextVideo').onclick = () => next();
  const wheelStep = C.createWheelPager();
  stage.addEventListener('wheel',event => {
    if (!desktop.matches || mode !== 'discover' || event.defaultPrevented || !event.cancelable ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
    const step = wheelStep(event.deltaY * unit,event.timeStamp,active,ordered.length);
    if (step === null) return;
    event.preventDefault();
    if (step) next(step);
  },{passive:false});
  document.addEventListener('keydown',event => {
    if (mode !== 'discover' || event.defaultPrevented || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        document.querySelector('dialog[open]')) return;
    const target = event.target;
    const onFilm = target === viewport || target === currentVideo();
    if (onFilm && event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        const preview = stage.querySelector('.video-message:not([hidden]) [data-action="example"]');
        (preview || stage.querySelector('[data-action="play"]'))?.click();
      }
      return;
    }
    const arrow = event.key === 'ArrowUp' || event.key === 'ArrowDown';
    if (!arrow && !(onFilm && ['PageUp','PageDown'].includes(event.key))) return;
    if (!onFilm) {
      // Leave editing, seeking, quiz and library controls to the browser.
      if (!desktop.matches || !$('practice').hidden ||
          !(target === document.body || target === document || stage.contains(target)) ||
          target.closest?.('input,select,textarea,[contenteditable]')) return;
      const bounds = viewport.getBoundingClientRect();
      if (bounds.bottom < bounds.height / 2 || bounds.top > innerHeight - bounds.height / 2) return;
    }
    event.preventDefault();
    if (!event.repeat) next(event.key.endsWith('Up') ? -1 : 1);
  });
  document.addEventListener('visibilitychange',() => document.hidden ? pauseMedia() : playCurrent());
  document.addEventListener('focusin',event=>{
    if (event.target.closest?.('dialog[open]') && (sample || currentVideo()?.paused === false)) pauseMedia();
  });
  document.addEventListener('studyopen',pauseMedia);
  window.addEventListener('pagehide',pauseMedia);
  window.addEventListener('resize',() => { viewport.scrollTop = active*viewport.clientHeight; });
  // Use the same topic, goal, review and unfinished-lesson order as Today.
  const nextRound = except => window.TikRounds.recommend(C.plan(source,state,'A010').map(x=>x.item),state,except);
  const rounds=window.createRounds({
    items:source, getState:()=>state, topicName, nextRound, translationControl, renderTranslation,
    pause:pauseMedia,
    resume:()=>{
      if(mode==='discover' && $('practice').hidden) {
        const launch=getActive() && root.querySelector('.round-launch');
        if(launch && state.postcards[getActive().id]?.earned)
          launch.querySelector('strong').textContent=tr('Play again','再玩一局','العب من جديد');
        playCurrent();
      }
    },
    update:()=>{const ok=persist();dirty=true;renderProgress();if(mode==='discover')renderLibrary();return ok;},
    visit:i=>{if(mode!=='discover'||getActive()?.id!==i.id||!$('practice').hidden)switchMode('discover',i.id);}
  });
  $('myCards').onclick=rounds.album;
  const entry=params.get('play');
  params.delete('play');
  let hashId;
  try { hashId = decodeURIComponent(location.hash.slice(1)); } catch { /* Malformed share link. */ }
  if(entry==='round' && !hashId) hashId=nextRound()?.id;
  const initial = !entry && ['review','saved'].includes(params.get('mode')) ? params.get('mode') : 'discover';
  switchMode(initial, hashId || (initial === 'discover' && !topicParam && !state.answers[state.activeId]?.correct ? state.activeId : null));
  if(entry==='round' && getActive()) rounds.start(getActive(),false);
  else if(entry==='album') rounds.album();
  window.addEventListener('pageshow',ev=>{
    if(!ev.persisted)return;
    if(storage)state=C.read(storage);
    rounds.refresh();renderProgress();syncSave();renderTranslation();if(mode!=='review')renderLibrary();
  });
};
