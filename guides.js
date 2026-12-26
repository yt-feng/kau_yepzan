// The transcript, native audio, answer and links also work without this enhancement.
(() => {
  const quiz = document.querySelector('.guide-quiz');
  const ar = document.documentElement.lang === 'ar';
  const tracks = [...document.querySelectorAll('.guide-line audio')];
  const seen = new Set();
  function once(action, info = {}) {
    if (seen.has(action)) return;
    seen.add(action);
    // Local event only. The page does not send, identify or persist the learner.
    document.dispatchEvent(new CustomEvent('tiktalk:guide', {detail:{
      action, guide:document.body.dataset.guide, lang:document.documentElement.lang, ...info
    }}));
  }

  for (const audio of tracks) {
    const row = audio.closest('.guide-line');
    const play = document.createElement('button');
    play.className = 'guide-play';
    play.innerHTML = '<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"><path fill="currentColor" d="M6 3 21 12 6 21Z"/><path fill="currentColor" d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>';
    const sync = () => {
      const playing = !audio.paused && !audio.ended;
      play.setAttribute('aria-pressed',String(playing));
      const label = playing ? (ar?'إيقاف':'Pause') : (ar?'استمع':'Listen');
      play.setAttribute('aria-label', label + ' · ' + audio.getAttribute('aria-label'));
    };
    function fallback() {
      play.hidden = true;
      audio.hidden = false;
      row.classList.remove('enhanced');
    }
    play.addEventListener('click', async () => {
      if (!audio.paused) return audio.pause();
      try { await audio.play(); } catch (error) {
        if (error.name !== 'AbortError') fallback();
      }
    });
    audio.addEventListener('play', () => {
      for (const other of tracks) if (audio !== other && !other.paused) other.pause();
      sync();
    });
    audio.addEventListener('playing', () => once('audio_started'));
    audio.addEventListener('pause', sync);
    audio.addEventListener('ended', sync);
    audio.addEventListener('error', fallback);
    sync();
    row.classList.add('enhanced');
    row.append(play);
    audio.hidden = true;
  }

  for (const link of document.querySelectorAll('a[data-practice]')) {
    link.addEventListener('click', () => once('practice_clicked', {mode:new URL(link.href).searchParams.get('practice')}));
  }
  const answer = quiz.querySelector('details');
  const status = quiz.querySelector('[role=status]');
  let revealed = answer.open;
  answer.addEventListener('toggle', () => { if (answer.open) revealed = true; });
  const buttons = [];
  quiz.querySelectorAll('li').forEach((item, index) => {
    const button = document.createElement('button');
    buttons.push(button);
    button.append(...item.childNodes);
    item.append(button);
    button.addEventListener('click', () => {
      const correct = index === Number(quiz.dataset.answer);
      once('question_answered', {correct, revealed:revealed || answer.open});
      for (const option of buttons) option.removeAttribute('data-state');
      button.dataset.state = correct ? 'correct' : 'retry';
      status.textContent = correct ? quiz.dataset.solved : quiz.dataset.retry;
      if (correct) {
        once('question_solved', {revealed:revealed || answer.open});
        answer.open = true;
        for (const option of buttons) option.disabled = true;
      }
    });
  });
})();
