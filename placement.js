(function (root) {
  'use strict';
  // Begin at the midpoint. After each answer probe a different difficulty.
  const steps = {'': 2, '0': 1, '1': 3, '00': 0, '01': 3, '10': 1, '11': 4};
  const next = path => steps[path];
  function result(path) {
    const score = [...path].filter(bit => bit === '1').length;
    return {score, level: score === 3 ? 'independent' : score === 2 ? 'guided' : 'starter'};
  }

  let voice;
  function mount(dialog, {course, teach, back, skip, done}) {
    const {tr, icon} = root.tiktalk;
    const items = root.TikPlacementItems(course, teach);
    const form = dialog.querySelector('.tw-box');
    const label = dialog.getAttribute('aria-labelledby');
    const box = document.createElement('div');
    box.className = 'tw-box tw-test';
    box.innerHTML =
      '<div class="tw-bar"><button type="button" class="tw-back">' + icon('back') + tr('Back', '返回', 'رجوع') + '</button>' +
      '<button type="button" class="tw-pass">' + tr('Skip test', '跳过测试', 'تخطّ الاختبار') + '</button></div>' +
      '<div class="tw-progress" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<div class="tw-step"></div><h1 id="twQuestion" tabindex="-1"></h1>' +
      '<button type="button" id="twReplay" aria-live="polite"></button>' +
      '<div id="twAnswers"></div>' +
      '<button type="button" class="tw-alt" id="twUnsure">' + tr('I’m not sure', '暂时听不出', 'لست متأكدًا') + '</button>' +
      '<p id="twFeedback" role="status"></p><button type="submit" hidden></button>';
    form.hidden = true;
    dialog.append(box);
    dialog.setAttribute('aria-labelledby', 'twQuestion');
    const get = selector => box.querySelector(selector);
    const heading = get('#twQuestion'), replay = get('#twReplay'), answers = get('#twAnswers');
    const unsure = get('#twUnsure'), feedback = get('#twFeedback'), advance = get('[type=submit]');
    const listenAgain = tr('Listen again', '再听一遍', 'استمع مجددًا');
    const playLabel = text => { replay.innerHTML = icon('sound') + text; };
    let path = '', item, heard, answered, closed = false;
    let audio, watchdog, cutoff, serial = 0;

    function stop() {
      serial++;
      clearTimeout(watchdog);
      clearTimeout(cutoff);
      if (course === 'quran') voice?.stop();
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        audio = null;
      }
    }
    function cleanup() {
      if (closed) return false;
      closed = true;
      stop();
      dialog.removeEventListener('cancel', cancel, {capture: true});
      dialog.removeEventListener('close', cleanup);
      document.removeEventListener('visibilitychange', interrupt);
      root.removeEventListener('pagehide', interrupt);
      box.remove();
      form.hidden = false;
      if (label) dialog.setAttribute('aria-labelledby', label);
      else dialog.removeAttribute('aria-labelledby');
      return true;
    }
    function cancel(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (cleanup()) back();
    }
    function interrupt(event) {
      if (event.type !== 'pagehide' && !document.hidden) return;
      stop();
      replay.disabled = false;
      playLabel(heard ? listenAgain : tr('Play', '点击播放', 'تشغيل'));
    }
    dialog.addEventListener('cancel', cancel, {capture: true});
    dialog.addEventListener('close', cleanup);
    document.addEventListener('visibilitychange', interrupt);
    root.addEventListener('pagehide', interrupt);
    get('.tw-back').onclick = cancel;
    get('.tw-pass').onclick = () => { if (cleanup()) skip(); };

    function lock(disabled) {
      for (const button of answers.children) button.disabled = disabled;
      unsure.disabled = disabled;
    }
    function play() {
      if (closed) return;
      stop();
      const id = serial;
      replay.disabled = true;
      playLabel(tr('Loading…', '加载中…', 'جارٍ التحميل…'));
      if (!answered) feedback.textContent = '';
      function start() {
        if (id !== serial) return;
        playLabel(tr('Playing…', '播放中…', 'جارٍ التشغيل…'));
      }
      function end() {
        if (id !== serial) return;
        stop();
        heard = true;
        replay.disabled = false;
        playLabel(listenAgain);
        if (!answered) lock(false);
      }
      function error() {
        if (id !== serial) return;
        stop();
        replay.disabled = false;
        playLabel(tr('Try again', '重新播放', 'أعد المحاولة'));
        if (!answered) feedback.textContent = tr('Audio unavailable. Try again or skip the test.',
          '暂时无法播放，请重试或跳过测试。', 'تعذّر التشغيل. أعد المحاولة أو تخطّ الاختبار.');
      }
      watchdog = setTimeout(error, 20000);
      try {
        if (course === 'quran') {
          voice ||= root.quranVoice();
          voice.play(item.audio, item.from, item.to, 1, {start, end, error})?.catch(error);
          return;
        }
        const player = audio = new Audio();
        player.onerror = error;
        player.onended = () => {
          if (item.to != null && player.currentTime < item.to - .08) error();
          else end();
        };
        // Check the media clock so a buffering pause never counts as hearing
        // the full phrase. The cut may be shorter than a timeupdate interval.
        function checkCut() {
          if (id !== serial || item.to == null) return;
          clearTimeout(cutoff);
          const remaining = item.to - player.currentTime;
          if (remaining <= 0) end();
          else cutoff = setTimeout(checkCut, Math.max(25, remaining * 1000));
        }
        player.onplaying = () => { start(); checkCut(); };
        player.ontimeupdate = checkCut;
        // Some mobile engines reset a seek made before the MP4 metadata loads.
        player.onloadedmetadata = () => {
          if (id !== serial || !item.from || player.currentTime >= item.from) return;
          try { player.currentTime = item.from; } catch { error(); }
        };
        player.src = item.audio;
        if (item.from) player.currentTime = item.from;
        player.play()?.catch(error);
      } catch { error(); }
    }
    replay.onclick = play;

    function answer(index) {
      if (closed || !heard || answered) return;
      answered = true;
      stop();
      replay.disabled = false;
      playLabel(listenAgain);
      lock(true);
      const correct = index === item.correct;
      path += correct ? '1' : '0';
      for (const button of answers.children) {
        const choice = Number(button.dataset.choice);
        if (choice === item.correct) button.classList.add('tw-correct');
        else if (choice === index) button.classList.add('tw-miss');
      }
      const text = document.createElement('bdi');
      text.dir = 'auto';
      text.textContent = item.options[item.correct];
      feedback.textContent = correct ? tr('Correct! ', '答对了！', 'إجابة صحيحة! ') :
        tr('The answer is ', '正确答案是', 'الإجابة الصحيحة هي ');
      feedback.append(text);
      unsure.hidden = true;
      advance.textContent = path.length === 3 ? tr('See my starting point', '看看适合我的起点', 'اعرف من أين أبدأ') :
        tr('Next question', '下一题', 'السؤال التالي');
      advance.hidden = false;
      advance.focus();
    }
    unsure.onclick = () => answer(-1);
    advance.onclick = () => {
      if (closed || !answered) return;
      if (path.length < 3) question();
      else if (cleanup()) done(result(path));
    };

    function question() {
      heard = answered = false;
      item = items[next(path)];
      heading.textContent = item.prompt;
      get('.tw-step').innerHTML = tr('Listening check', '听力小测', 'اختبار الاستماع') +
        ' · <bdi dir="ltr">' + (path.length + 1) + ' / 3</bdi>';
      box.querySelectorAll('.tw-progress i').forEach((bar, i) => bar.classList.toggle('active', i <= path.length));
      feedback.textContent = '';
      advance.hidden = true;
      unsure.hidden = false;
      answers.replaceChildren();
      const order = [0, 1, 2];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      order.forEach((index, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.choice = index;
        button.innerHTML = '<span>' + 'ABC'[i] + '</span><bdi dir="auto"></bdi>';
        button.lastChild.textContent = item.options[index];
        button.onclick = () => answer(index);
        answers.append(button);
      });
      lock(true);
      dialog.scrollTop = 0;
      heading.focus({preventScroll: true});
      play();
    }
    question();
  }
  root.TikPlacement = {mount, next, result};
})(typeof window === 'undefined' ? globalThis : window);
