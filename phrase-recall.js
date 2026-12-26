// A self-check uses a snapshot of the lesson or phrasebook. Only the lesson
// quiz awards progress. No saved phrases or ratings are written by this round.
window.startPhraseRecall = function ({ source, ids, lines, slow, trackUrl }) {
  const { tr, lang, icon } = window.tiktalk;
  const panel = document.createElement('dialog');
  panel.className = 'beta-dialog recall-panel';
  panel.setAttribute('aria-labelledby', 'recall-title');
  const close = tr('Close', '关闭', 'إغلاق');
  panel.innerHTML = `
    <div class="recall-top">
      <span data-scene></span>
      <bdi data-count dir="ltr"></bdi>
      <button data-exit type="button" aria-label="${close}">×</button>
    </div>
    <div data-card></div>`;
  const card = panel.querySelector('[data-card]');
  const sceneName = panel.querySelector('[data-scene]');
  const count = panel.querySelector('[data-count]');
  const audio = new Audio();
  let queue = ids, missed = [], index = 0, playback = 0;
  const listen = tr('Listen', '听发音', 'استمع');
  function stop() {
    ++playback;
    audio.onended = audio.onerror = null;
    audio.pause();
    const button = card.querySelector('[data-hear]');
    if (button) {
      button.setAttribute('aria-pressed', 'false');
      button.innerHTML = icon('sound') + listen;
    }
  }
  function hear(button) {
    const playing = button.getAttribute('aria-pressed') === 'true';
    stop();
    if (playing) return;
    const token = playback;
    const status = card.querySelector('[role=status]');
    status.textContent = '';
    function failed() {
      if (token !== playback) return;
      stop();
      status.textContent = tr('Audio unavailable. Tap Listen to retry.', '音频暂时无法载入，可点“听发音”重试。', 'تعذّر تشغيل الصوت. اضغط على «استمع» للمحاولة مجددًا.');
    }
    audio.src = trackUrl(queue[index]);
    audio.playbackRate = slow ? 0.75 : 1;
    audio.onended = stop;
    audio.onerror = failed;
    button.setAttribute('aria-pressed', 'true');
    button.innerHTML = icon('stop') + tr('Stop', '停止', 'إيقاف');
    audio.play().catch(failed);
  }
  function show() {
    const { scene, line } = lines.get(queue[index]);
    sceneName.textContent = scene.title[lang];
    count.textContent = (index + 1) + ' / ' + queue.length;
    const gloss = lang === 'ar' ? 'ar' : 'en';
    card.innerHTML = `
      <p>${tr('How would you say this in Mandarin?', '试着用中文说出这句话。', 'كيف تقول هذه العبارة بالصينية؟')}</p>
      <h2 tabindex="-1" id="recall-title" lang="${gloss}" dir="auto"></h2>
      <button type="button" data-reveal class="button button-primary">${tr('Show answer', '看答案', 'أظهر الإجابة')}</button>`;
    card.querySelector('h2').textContent = line[gloss];
    card.querySelector('h2').focus();
  }
  function reveal(button) {
    const { line } = lines.get(queue[index]);
    button.remove();
    card.insertAdjacentHTML('beforeend', `
      <div class="recall-answer" tabindex="-1">
        <strong lang="zh" dir="ltr"></strong>
        <span lang="zh-Latn" dir="ltr"></span>
      </div>
      <button type="button" class="text-link" data-hear aria-pressed="false">${icon('sound')}${listen}</button>
      <span role="status"></span>
      <div class="recall-actions">
        <button type="button" data-again class="button button-secondary">${tr('Review again', '再练一次', 'أراجعها لاحقًا')}</button>
        <button type="button" data-known class="button button-primary">${tr('Got it', '记住了', 'تذكّرتها')}</button>
      </div>`);
    const answer = card.querySelector('.recall-answer');
    answer.querySelector('strong').textContent = line.zh;
    answer.querySelector('span').textContent = line.pinyin;
    answer.focus();
  }
  function finish() {
    sceneName.textContent = tr('Round complete', '本轮结束', 'انتهت الجولة');
    count.textContent = '';
    card.innerHTML = `
      <h2 tabindex="-1" id="recall-title">${tr('Remembered', '本轮记住', 'تذكّرت')} <bdi dir="ltr">${queue.length - missed.length} / ${queue.length}</bdi></h2>
      <div class="recall-actions">
        ${missed.length ? `<button type="button" data-repeat class="button button-primary">${tr('Retry missed phrases', '只练没记住的', 'أعِد ما لم تتذكّره')} <bdi>(${missed.length})</bdi></button>` : ''}
        <button type="button" data-exit class="button button-${missed.length ? 'secondary' : 'primary'}">${tr('Done', '完成', 'تمّ')}</button>
      </div>`;
    card.querySelector('h2').focus();
  }
  panel.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.dataset;
    if ('exit' in action) panel.close();
    if ('hear' in action) hear(button);
    if ('reveal' in action) reveal(button);
    if ('known' in action || 'again' in action) {
      stop();
      if ('again' in action) missed.push(queue[index]);
      if (++index < queue.length) show();
      else finish();
    }
    if ('repeat' in action) {
      queue = missed;
      missed = [];
      index = 0;
      show();
    }
  });
  const dismiss = () => panel.close();
  panel.addEventListener('close', () => {
    stop();
    window.removeEventListener('pagehide', dismiss);
    panel.remove();
    source.focus({preventScroll:true});
  }, {once:true});
  window.addEventListener('pagehide', dismiss);
  document.body.append(panel);
  panel.showModal();
  show();
};
