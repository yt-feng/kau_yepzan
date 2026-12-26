// The routine is a bookmark into a lesson. Only the lesson's own quiz records mastery.
(() => {
  'use strict';
  const key = 'tiktalk.routine.v1';
  const steps = ['listen', 'words', 'speak'];
  // One expression from each turn. Keep the gloss and recording tied to that exact sentence.
  const picks = {
    noodles: ['牛肉面', '辣椒', '不要', '马上'],
    tea: ['少冰', '几分', '半糖', '稍等'],
    metro: ['地铁站', '往前', '路口', '往左'],
    market: ['多少钱', '块钱', '两斤', '挑'],
    friends: ['几点', '怎么样', '上课', '四点'],
    photo: ['帮', '横着', '竖着', '镜头']
  };
  function deck(id, turns) {
    return turns.filter(turn => turn.scene === id).map((turn,i) => {
      const part = turn.parts.find(p => p.text === picks[id]?.[i]) || turn.parts.find(p => p.en && p.ar);
      return {turn, part};
    });
  }
  function choices(cards, index) {
    const options = [index, (index+1) % cards.length, (index+2) % cards.length];
    for (let i = options.length-1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i+1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return options;
  }
  function resume(saved, lesson, count) {
    const valid = i => Number.isInteger(i) && i >= 0 && i < count ? i : 0;
    if (saved?.lesson !== lesson || !steps.includes(saved.practice)) return {word:0, line:0};
    return {word:valid(saved.word), line:valid(saved.line)};
  }
  function route(href, lesson, practice) {
    const url = new URL(href);
    url.searchParams.set('lesson', lesson);
    if (practice) url.searchParams.set('practice', practice);
    else url.searchParams.delete('practice');
    return url;
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = {deck, choices, resume, route};
    return;
  }

  window.startRoutine = function ({root, lesson, stop}) {
    const params = new URLSearchParams(location.search);
    let practice = params.get('practice');
    if (params.has('saved') || !steps.includes(practice)) return;
    const dialogue = root.querySelector('.dialogue');
    const player = dialogue?.querySelector('.listen-tools');
    if (!player || dialogue.querySelector('.routine')) return;
    const cards = deck(lesson.id, window.TikStudyData.turns);
    if (cards.length < 3 || cards.some(card => !card.part)) return;

    const {lang, tr, icon} = window.tiktalk;
    const gloss = lang === 'ar' ? 'ar' : 'en';
    const minutes = tr('5 min','5 分钟','٥ دقائق');
    const times = [tr('Morning','早上','صباحًا'),tr('Midday','午间','ظهرًا'),tr('Evening','晚上','مساءً')];
    const names = [tr('Listen','听对话','استمع'),tr('Recall words','记词义','راجع الكلمات'),tr('Speak','跟读','تحدّث')];
    const title = tr('15-minute practice','15 分钟练习','تدريب في ١٥ دقيقة');
    const dictionary = tr('Dictionary','查词典','القاموس');
    const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* A session also works without storage. */ }
    let {word, line} = resume(saved, lesson.id, cards.length);
    function remember() {
      history.replaceState(history.state, '', route(location.href,lesson.id,practice));
      try {
        if (practice) localStorage.setItem(key, JSON.stringify({lesson:lesson.id, practice, word, line}));
        else localStorage.removeItem(key);
      } catch { /* The URL still identifies the current step. */ }
    }
    const panel = document.createElement('section');
    panel.className = 'routine';
    panel.setAttribute('aria-label', title);
    panel.innerHTML = `<div class="routine-mast">
        <a href="journal.html?story=fifteen"><bdi dir="ltr" class="wordmark">tiktalk</bdi> · ${title}</a>
        <button type="button" data-routine="exit">${tr('Exit practice','退出练习','إنهاء التدريب')}</button>
      </div>
      <div class="routine-switch" role="group" aria-label="${title}">
        ${steps.map((id,i) => `<button type="button" data-practice="${id}">
          <small>${times[i]} · ${minutes}</small>${names[i]}</button>`).join('')}
      </div>
      <div class="routine-task"></div>`;
    dialogue.prepend(panel);
    const $ = selector => panel.querySelector(selector);
    const task = $('.routine-task');
    function button(action, label, extra='') {
      return `<button type="button" data-routine="${action}" ${extra}>${label}</button>`;
    }
    const advance = (label, disabled=false) => button('next',label+icon('arrow'),disabled?'disabled':'');
    function wordTask() {
      const {part,turn} = cards[word];
      const example = turn.parts.map(p => p===part ? `<mark>${escape(p.text)}</mark>` : escape(p.text)).join('');
      const next = word+1 === cards.length ? tr('Start speaking','开始跟读','ابدأ الترديد') : tr('Next word','下一个词','الكلمة التالية');
      return `<div class="routine-prompt"><span>${tr('What does the highlighted word mean here?','标出的词在这里是什么意思？','ماذا تعني الكلمة المظللة هنا؟')}</span>
          <bdi dir="ltr">${word+1} / ${cards.length}</bdi></div>
        <p class="routine-example" dir="ltr" lang="zh">${example}</p>
        <p class="pinyin" dir="ltr" lang="zh-Latn">${escape(turn.pinyin)}</p>
        <div class="routine-answers">${choices(cards,word).map((i,j) => `<button type="button" data-meaning="${i}">
          <span aria-hidden="true">${'ABC'[j]}</span><bdi lang="${gloss}">${escape(cards[i].part[gloss])}</bdi></button>`).join('')}</div>
        <p class="routine-feedback" role="status"></p>
        <div class="routine-actions">${button('lookup',icon('book')+dictionary)}${advance(next,true)}</div>`;
    }
    function speakTask() {
      return `<label>${tr('Choose a line to repeat and compare.','选一句，听示范后跟读，再对比听。','اختر جملة وردّدها ثم قارن تسجيلك بالنموذج.')}
          <select lang="zh" dir="ltr" class="routine-line">${cards.map(({turn},i) =>
            `<option value="${i}" ${line===i?'selected':''}>${i+1}. ${escape(turn.zh)}</option>`).join('')}</select></label>
        <p lang="zh-Latn" dir="ltr" class="pinyin"></p><p lang="${gloss}" class="translation"></p>
        <div class="routine-actions">
          ${button('repeat',icon('audio')+tr('Listen & repeat','跟读对比','استمع وردّد'))}
          ${button('role',tr('Role-play','角色对练','تبادل الأدوار'))}
          ${advance(tr('Go to the quiz','做课后小测','انتقل إلى الاختبار'))}
        </div>`;
    }
    function updateLine() {
      $('.pinyin').textContent = cards[line].turn.pinyin;
      $('.translation').textContent = cards[line].turn[gloss];
    }
    function render(focus=false) {
      if (panel.contains(player)) panel.after(player);
      panel.dataset.stage = practice;
      for (const b of panel.querySelectorAll('[data-practice]')) b.setAttribute('aria-pressed',String(b.dataset.practice===practice));
      if (practice==='listen') {
        task.innerHTML = `<p>${tr('Listen once without reading. Play it again and follow the words below.',
          '先不看文字听一遍，再对照下面的对话听一遍。','استمع مرة من دون قراءة، ثم أعد الاستماع وتابع الحوار أدناه.')}</p>
          <div class="routine-actions">${advance(tr('Review words','复习词语','راجع الكلمات'))}</div>`;
        // Move the original controls as a unit so pause, speed and hints stay in sync.
        $('.routine-actions').before(player);
      } else if (practice==='words') task.innerHTML = wordTask();
      else {
        task.innerHTML = speakTask();
        updateLine();
      }
      remember();
      if (focus) {
        const first = task.firstElementChild;
        first.tabIndex = -1;
        first.focus({preventScroll:true});
        task.scrollIntoView({block:'nearest'});
      }
    }
    function answer(b, keyboard) {
      const right = Number(b.dataset.meaning)===word;
      if (right) window.Journey?.award('zh',cards[word].turn.id);
      b.disabled = true;
      b.classList.add(right?'correct':'incorrect');
      b.querySelector('span').textContent = right ? '✓' : '×';
      $('.routine-feedback').textContent = right
        ? tr('Correct. ','答对了。','إجابة صحيحة. ')+cards[word].turn[gloss]
        : tr('Try another meaning.','再选一个试试。','جرّب معنى آخر.');
      if (right) {
        for (const option of panel.querySelectorAll('[data-meaning]')) option.disabled = true;
        $('[data-routine="next"]').disabled = false;
      }
      if (keyboard) (right ? $('[data-routine="next"]') : $('[data-meaning]:enabled')).focus();
    }
    function exit(toQuiz) {
      practice = null;
      remember();
      if (panel.contains(player)) panel.after(player);
      panel.remove();
      root.querySelector('.routine-link')?.removeAttribute('hidden');
      const target = toQuiz ? root.querySelector('.check h2') : player.querySelector('[data-play="all"]');
      if (toQuiz) target.tabIndex = -1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest'});
    }
    panel.addEventListener('change',event => {
      if (!event.target.matches('.routine-line')) return;
      stop();
      line = event.target.selectedIndex;
      updateLine();
      remember();
    });
    panel.addEventListener('click',event => {
      const b = event.target.closest('button');
      if (!b || b.disabled || player.contains(b)) return;
      const {practice:selected, meaning, routine} = b.dataset;
      if (selected===practice) return;
      stop();
      if (selected) {
        practice = selected;
        render();
      } else if (meaning !== undefined) answer(b,event.detail===0);
      else if (routine==='lookup') window.TikTools.openWord(cards[word].part.text,cards[word].turn.id);
      else if (routine==='role') window.TikCoach.open(lesson,lang);
      else if (routine==='repeat') {
        const {id,zh,pinyin} = cards[line].turn;
        window.TikShadow.open({zh,pinyin,url:`assets/audio/${id}.mp3?v=20261212-2`},lang);
      } else if (routine==='exit') exit(false);
      else if (routine==='next') {
        if (practice==='speak') return exit(true);
        if (practice==='listen') practice = 'words';
        else if (word+1<cards.length) word++;
        else practice = 'speak';
        render(true);
      }
    });
    render();
  };
})();
