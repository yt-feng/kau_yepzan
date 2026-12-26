document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const app = document.getElementById('pianoApp');
  if (!app) return;
  const { tr, icon } = window.tiktalk;
  const { songs, modes, label, readLesson, resumeBar, keyFor, beatMs, barAt, keyboard, rhythm } = window.PianoPractice;
  const $ = id => document.getElementById(id);
  const names = {
    lake: tr('Star Lake','星湖','بحيرة النجوم'),
    path: tr('A Path of Light','浮光小径','درب من نور')
  };
  const modeNames = {
    melody: tr('Melody','弹旋律','اللحن'),
    ear: tr('By ear','听辨','بالسمع'),
    rhythm: tr('Rhythm','打节奏','الإيقاع')
  };
  const prompts = {
    melody: tr('Play the notes from left to right. The green dot guides you.',
      '从左到右，跟着绿点依次弹出旋律。','اعزف النغمات من اليسار إلى اليمين باتباع النقطة الخضراء.'),
    ear: tr('Listen to the melody. Find the last note on the piano.',
      '听一遍旋律，在琴键上找到最后一个音。','استمع إلى اللحن ثم ابحث عن النغمة الأخيرة على البيانو.'),
    rhythm: tr('Listen first. Then tap once per note, starting in your own time.',
      '先听一遍，再按节奏每个音拍一下。第一拍由你开始。','استمع ثم انقر مرة لكل نغمة بالإيقاع نفسه. ابدأ حين تكون مستعدًا.')
  };
  const practice = tr('Piano practice','钢琴练习','تدريب البيانو');
  const listen = tr('Listen','听示范','استمع');
  const again = tr('Try again','重新练习','حاول مجدّدًا');
  const barName = tr('Bar','小节','المازورة');
  const saveKey = 'tiktalk.music.v1';
  const completed = new Set();
  function loadProgress() {
    try {
      const stored = JSON.parse(localStorage.getItem(saveKey) || '[]');
      if (Array.isArray(stored)) stored.forEach(key => completed.add(key));
    } catch { /* The current page still tracks completed bars. */ }
  }
  loadProgress();

  const query = new URLSearchParams(location.search);
  if(!['song','mode','bar'].some(k=>query.has(k))){
    try{
      const last = new URLSearchParams(localStorage.getItem('tiktalk.piano.resume'));
      for(const key of ['song','mode']) if(last.has(key))query.set(key,last.get(key));
      const saved=readLesson(last);
      if(!completed.has(keyFor(saved.song,saved.mode,saved.bar)))query.set('bar',saved.bar);
    }catch{}
  }
  let { song, mode, bar } = readLesson(query);
  if (!query.has('bar')) bar = resumeBar(song,mode,completed);
  const notes = () => songs[song].bars[bar - 1];
  let rate = 0.75, index, taps, done, heard, playing;
  let audio, timers = [], voices = new Set();
  document.title = practice + ' | tiktalk';
  app.innerHTML = `
    <div class="piano-title">
      <div>
        <div class="eyebrow">${practice}</div>
        <h1 id="piece"></h1>
      </div>
      <div class="piano-songs" role="group" aria-label="${tr('Piece','曲目','المقطوعة')}">
        ${Object.keys(songs).map(key => `
          <button data-song="${key}">
            <img src="assets/music/${key}.jpg" width="52" height="40" alt="">
            <span>${names[key]}<small dir="ltr">${songs[key].bpm} BPM</small></span>
          </button>`).join('')}
      </div>
    </div>
    <div class="piano-grid">
      <section class="piano-film" aria-labelledby="piece">
        <video id="performance" controls playsinline preload="none"></video>
        <div class="piano-film-caption">
          <button id="practiceHere" class="text-link"></button>
          <span id="pieceInfo" dir="ltr"></span>
        </div>
      </section>
      <section class="piano-practice" aria-label="${practice}">
        <div class="piano-modes" role="group" aria-label="${tr('Exercise','练习方式','التمرين')}">
          ${modes.map(key => `<button data-mode="${key}">${modeNames[key]}</button>`).join('')}
        </div>
        <div class="piano-bars">
          <span>${barName}</span>
          <div id="bars" dir="ltr" role="group" aria-label="${barName}"></div>
        </div>
        <p id="instructions"></p>
        <div class="piano-transport">
          <button id="preview" class="button button-primary"></button>
          <button id="tempo" dir="ltr"></button>
          <button id="retry" class="text-link">${again}</button>
        </div>
        <div id="score" dir="ltr"></div>
        <div class="piano-cue" id="noteCue" role="status"></div>
        <div id="instrument"></div>
        <div class="piano-result">
          <p id="musicFeedback" role="status"></p>
          <button class="button button-primary" id="advance" hidden></button>
        </div>
      </section>
    </div>`;

  const video = $('performance');
  function updateFilm() {
    const at = barAt(song, video.currentTime);
    $('practiceHere').textContent = at
      ? tr(`Practice bar ${at}`,`练习第 ${at} 小节`,`تدرّب على المازورة ${at}`)
      : tr('Play again','重新播放','أعد التشغيل');
  }
  video.addEventListener('timeupdate',updateFilm);
  $('practiceHere').addEventListener('click', () => {
    const at = barAt(song, video.currentTime);
    if (at) {
      bar = at;
      select();
      $('preview').focus();
    } else {
      video.currentTime = 0;
      video.play().catch(() => video.focus());
    }
  });
  const feedback = (text, state = '') => {
    $('musicFeedback').textContent = text;
    $('musicFeedback').dataset.state = state;
  };
  const updatePreview = () => {
    $('preview').innerHTML = playing
      ? icon('stop') + tr('Stop','停止','إيقاف') : icon('sound') + listen;
  };
  const tick = (fn, ms) => timers.push(setTimeout(fn, ms));
  function clearSound() {
    timers.forEach(clearTimeout);
    timers = [];
    for (const voice of voices) {
      try { voice.stop(); } catch { /* Already ended. */ }
    }
    voices.clear();
    playing = false;
    $('instrument').classList.remove('previewing');
    updatePreview();
    app.querySelectorAll('.sounding').forEach(node => node.classList.remove('sounding'));
  }

  // Browser adaptation of piano/examples/make_demo.py's electric tine.
  // Use the audio clock for attacks. Timers are only for visual cues.
  function unlock() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!audio) audio = new Context();
      if (audio.state === 'suspended' || audio.state === 'interrupted') {
        audio.resume().catch(unavailable);
      }
      return true;
    } catch { unavailable(); return false; }
  }
  function unavailable() {
    clearSound();
    feedback(tr('Audio unavailable. You can still follow the green dot in Melody.',
      '无法播放声音。可在“弹旋律”里跟着绿点练习。','تعذّر تشغيل الصوت. يمكنك متابعة النقطة الخضراء في تمرين اللحن.'), 'miss');
  }
  function tone(key, start, hold) {
    const hz = 440 * 2 ** ((key - 69) / 12);
    for (const [ratio, gain, decay] of [[1,.76,1.4],[1.002,.24,1.4],[2.002,.36,7.4],[3.006,.17,7.4],[5.42,.09,7.4]]) {
      const voice = audio.createOscillator();
      const envelope = audio.createGain();
      voice.frequency.value = hz * ratio;
      const peak = gain * .19;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(peak, start + .008);
      envelope.gain.exponentialRampToValueAtTime(peak * Math.exp(-decay * hold), start + hold);
      envelope.gain.exponentialRampToValueAtTime(.00001, start + hold + .18);
      voice.connect(envelope).connect(audio.destination);
      voice.onended = () => { voices.delete(voice); voice.disconnect(); envelope.disconnect(); };
      voices.add(voice);
      voice.start(start);
      voice.stop(start + hold + .19);
    }
  }

  function renderBars() {
    $('bars').innerHTML = songs[song].bars.map((_, i) => {
      const solved = completed.has(keyFor(song, mode, i + 1));
      const name = barName + ' ' + (i + 1) + (solved ? tr(', complete','，已完成','، مكتملة') : '');
      return `<button data-bar="${i+1}" aria-label="${name}" aria-pressed="${i+1 === bar}" class="${solved ? 'solved' : ''}">${i+1}</button>`;
    }).join('');
  }
  function renderInstrument() {
    const beat = mode === 'rhythm';
    $('score').className = beat ? 'beat-pattern' : 'piano-notes';
    $('score').innerHTML = notes().map(([at, key], i) => {
      const hidden = mode === 'ear' && i === notes().length - 1;
      return beat
        ? `<span data-step="${i}" style="left:${at * 25}%">${i + 1}</span>`
        : `<span data-step="${i}">${hidden ? '?' : label(key)}</span>`;
    }).join('');
    if (beat) {
      $('instrument').innerHTML = `<button id="beatPad">${icon('audio')}${tr('Tap','拍一下','انقر')}<kbd>${tr('Space','空格键','مسافة')}</kbd></button>`;
      return;
    }
    const { keys, whiteCount } = keyboard(notes());
    $('instrument').innerHTML = `<div class="piano-keys" dir="ltr" role="group" aria-label="${tr('Keyboard','琴键','مفاتيح البيانو')}" style="--whites:${whiteCount}">
      ${keys.map(({key, sharp, label, position, shortcut}) => `
        <button class="${sharp ? 'sharp' : 'natural'}" data-key="${key}" data-shortcut="${shortcut}" aria-label="${label}" aria-keyshortcuts="${shortcut}" style="--position:${position}">
          <span>${label}</span><kbd>${shortcut}</kbd>
        </button>`).join('')}
    </div>`;
  }

  function guide() {
    const next = mode === 'melody' && !done ? label(notes()[index][1]) : '';
    $('noteCue').textContent = next ? tr('Play ','请弹 ','اعزف ') + next : '';
    app.querySelectorAll('[data-step]').forEach((node, i) => {
      node.classList.toggle('matched', i < index);
      node.classList.toggle('waiting', i === index);
    });
    app.querySelectorAll('[data-key]').forEach(node => {
      const target = mode === 'melody' && !done && Number(node.dataset.key) === notes()[index]?.[1];
      node.classList.toggle('guide', target);
      if (target) node.setAttribute('aria-current','step');
      else node.removeAttribute('aria-current');
    });
  }
  function restart() {
    clearSound();
    video.pause();
    taps = [];
    done = heard = false;
    index = mode === 'ear' ? notes().length - 1 : 0;
    $('advance').hidden = true;
    $('tempo').textContent = rate + '×';
    $('tempo').setAttribute('aria-label', tr('Practice speed','练习速度','سرعة التمرين') + ' ' + rate + '×');
    feedback('');
    renderInstrument();
    guide();
  }
  function select() {
    $('piece').textContent = names[song];
    $('pieceInfo').textContent = 'D · 4/4 · ' + songs[song].bpm + ' BPM';
    if (video.dataset.song !== song) {
      video.dataset.song = song;
      video.poster = 'assets/music/' + song + '.jpg';
      video.src = 'assets/music/' + song + '.mp4';
      video.setAttribute('aria-label', names[song]);
      updateFilm();
    }
    app.querySelectorAll('[data-song]').forEach(el => el.setAttribute('aria-pressed', el.dataset.song === song));
    app.querySelectorAll('[data-mode]').forEach(el => el.setAttribute('aria-pressed', el.dataset.mode === mode));
    $('instructions').textContent = prompts[mode];
    renderBars();
    restart();
    const url = new URL(location.href);
    for (const [field, value] of Object.entries({song, mode, bar})) url.searchParams.set(field, value);
    try { localStorage.setItem('tiktalk.piano.resume', new URLSearchParams({song, mode, bar}).toString()); } catch {}
    try { history.replaceState(null, '', url); } catch { /* Local file preview. */ }
  }

  function preview() {
    if (playing) { clearSound(); return; }
    if (done || taps.length) restart();
    else clearSound();
    video.pause();
    if (!unlock()) return;
    playing = true;
    $('instrument').classList.add('previewing');
    updatePreview();
    feedback('');
    const unit = beatMs(song,rate);
    const start = audio.currentTime + .04;
    notes().forEach(([at, key], i) => {
      const length = ((notes()[i+1]?.[0] ?? 4) - at) * unit * .94;
      tone(key, start + at * unit / 1000, length / 1000);
      const slot = app.querySelector('[data-step="' + i + '"]');
      const button = mode === 'melody' && app.querySelector('[data-key="' + key + '"]');
      tick(() => {
        slot.classList.add('sounding');
        if (button) button.classList.add('sounding');
        if ($('beatPad')) $('beatPad').classList.add('sounding');
      }, 40 + at * unit);
      tick(() => {
        slot.classList.remove('sounding');
        if (button) button.classList.remove('sounding');
        if ($('beatPad')) $('beatPad').classList.remove('sounding');
      }, 40 + at * unit + Math.min(length, 280));
    });
    tick(() => {
      playing = false;
      $('instrument').classList.remove('previewing');
      heard = true;
      updatePreview();
      feedback(tr('Your turn!','轮到你了！','دورك الآن!'));
      if (mode === 'rhythm' && document.activeElement === $('preview')) $('beatPad').focus({preventScroll:true});
    }, 40 + 4 * unit);
  }
  function finish() {
    if (done) return;
    done = true;
    index = notes().length;
    if (mode === 'ear') $('score').lastElementChild.textContent = label(notes().at(-1)[1]);
    guide();
    const key = keyFor(song, mode, bar);
    loadProgress();
    completed.add(key);
    try { localStorage.setItem(saveKey, JSON.stringify([...completed])); } catch { /* Keep this session. */ }
    renderBars();
    feedback(tr('Bar complete!', '这小节完成了！','أحسنت! أكملت المازورة.'), 'pass');
    $('advance').innerHTML = (bar < songs[song].bars.length
      ? tr('Next bar','下一小节','المازورة التالية')
      : tr('Next piece','下一首','المقطوعة التالية')) + icon('arrow');
    $('advance').hidden = false;
    window.Journey?.award('music', key);
  }
  function playKey(button) {
    if (playing) return;
    video.pause();
    const key = Number(button.dataset.key);
    if (unlock()) tone(key, audio.currentTime, .4);
    button.classList.add('sounding');
    tick(() => button.classList.remove('sounding'), 200);
    if (done) return;
    if (mode === 'ear' && !heard) {
      feedback(tr('Listen to the full bar first.','先听完这一小节。','استمع إلى المازورة كاملة أولًا.'));
      return;
    }
    const target = notes()[index][1];
    if (key !== target) {
      feedback(key < target
        ? tr('Try a higher note →','试试更高的音 →','جرّب نغمة أعلى إلى اليمين')
        : tr('Try a lower note ←','试试更低的音 ←','جرّب نغمة أخفض إلى اليسار'), 'miss');
      return;
    }
    feedback('');
    index++;
    if (index === notes().length) finish();
    else guide();
  }
  function tap() {
    if (playing || done) return;
    if (!heard) {
      feedback(tr('Listen first, then tap along.','先听示范，再打节奏。','استمع أولًا ثم انقر بالإيقاع نفسه.'));
      return;
    }
    const now = performance.now();
    const unit = beatMs(song,rate);
    if (now - taps[0] > 4.5 * unit) taps = [];
    const [ ,key] = notes()[taps.length];
    taps.push(now);
    index = taps.length;
    feedback('');
    video.pause();
    if (unlock()) tone(key, audio.currentTime, .15);
    guide();
    if (taps.length < notes().length) return;
    const result = rhythm(notes(), taps, unit);
    if (result.ok) { finish(); return; }
    const n = result.index + 1;
    feedback(result.worst > 0
      ? tr(`Tap ${n} was late. Try again.`,`第 ${n} 下晚了，再试一次。`,`تأخرت النقرة ${n}. حاول مجدّدًا.`)
      : tr(`Tap ${n} was early. Try again.`,`第 ${n} 下早了，再试一次。`,`سبقت النقرة ${n} إيقاعها. حاول مجدّدًا.`), 'miss');
    taps = [];
    index = 0;
    guide();
  }

  $('preview').addEventListener('click',preview);
  $('retry').addEventListener('click',restart);
  $('tempo').addEventListener('click', () => {
    rate = rate === 1 ? .75 : 1;
    restart();
  });
  $('advance').addEventListener('click', () => {
    if (bar === songs[song].bars.length) { song = song === 'lake' ? 'path' : 'lake'; bar = 1; }
    else bar++;
    select();
    $('preview').focus({preventScroll:true});
  });
  app.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.mode) { mode = data.mode; select(); }
    if (data.song) { song = data.song; bar = resumeBar(song,mode,completed); select(); }
    if (data.bar) {
      bar = Number(data.bar);
      select();
      $('bars').children[bar - 1].focus({preventScroll:true});
    }
    if (event.detail === 0) {
      if (data.key) playKey(button);
      if (button.id === 'beatPad') tap();
    }
  });
  // Pointer down gives immediate attacks. Click handles keyboard and assistive technology.
  $('instrument').addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const button = event.target.closest('button');
    if (button?.dataset.key) playKey(button);
    if (button?.id === 'beatPad') tap();
  });
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat ||
        event.target.closest('input,textarea,select,video,[contenteditable],dialog,.site-header')) return;
    if (mode === 'rhythm' && event.code === 'Space') {
      if (event.target.closest('button') && event.target.id !== 'beatPad') return;
      event.preventDefault();
      tap();
      return;
    }
    if (!/^Key[A-Z]$/.test(event.code)) return;
    const button = app.querySelector('[data-shortcut="' + event.code.slice(-1) + '"]');
    if (button) { event.preventDefault(); playKey(button); }
  });
  video.addEventListener('play', clearSound);
  window.addEventListener('pagehide', clearSound);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearSound(); });
  select();
});
