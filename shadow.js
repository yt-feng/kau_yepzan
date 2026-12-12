// Original time-domain YIN implementation for short utterances.
// de Cheveigné & Kawahara (2002), https://doi.org/10.1121/1.1458024
// Pitchy (https://github.com/ianprime0509/pitchy) was a design reference
// for discarding uncertain frames. No third-party implementation is bundled.
(() => {
  'use strict';
  const median = values => [...values].sort((a,b) => a - b)[Math.floor(values.length/2)];

  function pitch(samples, start, rate, diff) {
    const low = Math.floor(rate / 500);
    const high = Math.ceil(rate / 68);
    const span = Math.floor(rate * .022);
    let cumulative = 0;
    diff[0] = 1;
    for (let lag = 1; lag <= high + 1; lag++) {
      let sum = 0;
      for (let j = start; j < start + span; j++) {
        const delta = samples[j] - samples[j + lag];
        sum += delta * delta;
      }
      cumulative += sum;
      diff[lag] = cumulative ? sum * lag / cumulative : 1;
    }
    // First reliable valley suppresses subharmonics. Fit a parabola to
    // the three neighboring differences for sub-sample period estimates.
    let best = low;
    for (let lag = low; lag <= high; lag++) {
      if (diff[lag] < diff[best]) best = lag;
      if (diff[lag] < .18 && diff[lag] <= diff[lag+1]) { best = lag; break; }
    }
    if (diff[best] > .34) return 0;
    const a = diff[best-1], b = diff[best], c = diff[best+1];
    const delta = (a-c) / (2 * (a+c-2*b)) || 0;
    return rate / (best + Math.max(-.5, Math.min(.5,delta)));
  }

  function contour(pcm, sampleRate) {
    if (!pcm?.length || !Number.isFinite(sampleRate) || sampleRate < 8000) return null;
    // Downsample after a low-pass average. Limit work to the recording window.
    const decimate = Math.max(1, Math.floor(sampleRate / 8000));
    const rate = sampleRate / decimate;
    const signal = new Float32Array(Math.floor(Math.min(pcm.length, sampleRate * 12) / decimate));
    for (let i=0; i<signal.length; i++) {
      let total = 0;
      for (let j=0; j<decimate; j++) total += pcm[i * decimate + j];
      // A one-pole filter de-emphasizes fricatives and upper harmonics.
      signal[i] = .4 * total/decimate + .6 * (signal[i-1] || 0);
    }
    const frame = Math.ceil(rate * .04);
    const hop = Math.round(rate * .01);
    const diff = new Float32Array(Math.ceil(rate/68)+2);
    const energy = [];
    for (let i=0; i + frame <= signal.length; i+=hop) {
      let power = 0;
      for (let j=i; j<i+frame; j++) power += signal[j] * signal[j];
      energy.push(Math.sqrt(power/frame));
    }
    const floor = Math.max(.003, Math.max(0,...energy)*.045);
    const raw = energy.map((rms,k) => rms < floor ? 0 : pitch(signal,k*hop,rate,diff));
    const hz = raw.map((f,i) => {
      if (!f) return null;
      const nearby = raw.slice(Math.max(0,i-2),i+3).filter(v => v && Math.abs(Math.log2(v/f)) < .38);
      return nearby.length >= 3 ? median(nearby) : null;
    });
    const first = hz.findIndex(Boolean);
    const last = hz.findLastIndex(Boolean);
    const voiced = hz.filter(Boolean);
    if (voiced.length < 10 || voiced.length < (last-first)*.12) return null;
    const center = median(voiced);
    // Each speaker has their own baseline. Preserve unvoiced breaks and the
    // original temporal spacing between the first and last voiced frames.
    return {
      center,
      onset: (first*hop + frame/2) / rate,
      duration: (last-first)*hop / rate,
      points: hz.slice(first,last+1).map(f => f ? 12*Math.log2(f/center) : null)
    };
  }
  function path(points, scale) {
    let d = '', last = null;
    points.forEach((v,i) => {
      if (v !== null) {
        const x = 8 + 464*i/(points.length-1);
        const y = 76 - 64*v/scale;
        d += (last === null || Math.abs(last-v)>6 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      last = v;
    });
    return d;
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = { contour, path };
    return;
  }

  let current;
  function open({ zh, pinyin, url }, lang='en') {
    current?.close();
    const tr = (en,cn,ar) => lang === 'zh' ? cn : lang === 'ar' ? ar : en;
    const {icon} = window.tiktalk;
    const original = tr('Model','示范','النموذج');
    const mine = tr('My voice','我的录音','تسجيلي');
    const listenBoth = tr('Compare','对比听','استمع وقارن');
    const record = tr('Record','开始录音','سجّل');
    const stop = tr('Stop','停止','إيقاف');
    const unclear = tr('No clear pitch. Speak closer to the mic and try again.','音高不够清晰，请靠近麦克风再读一遍。','النبرة غير واضحة. اقترب من الميكروفون وأعد المحاولة.');
    const unavailable = tr('Recording is unavailable. You can still listen to the model.','暂时无法录音，仍可听示范。','التسجيل غير متاح. يمكنك الاستماع إلى النموذج.');
    const noChart = tr('Pitch display unavailable. You can still compare by ear.','暂时无法显示音高，仍可对比听。','تعذّر عرض النبرة. يمكنك المقارنة بالاستماع.');
    const dialog = document.createElement('dialog');
    dialog.className = 'tk-shadow';
    dialog.lang = lang;
    dialog.dir = lang === 'ar' ? 'rtl' : 'ltr';
    dialog.setAttribute('aria-labelledby','ts-title');
    const action = (id,label,disabled=false) =>
      `<button type="button" data-ts="${id}" aria-pressed="false" ${disabled?'disabled':''}>${icon('play')}<span>${label}</span></button>`;
    dialog.innerHTML = `
      <div class="ts-heading">
        <h2 id="ts-title">${tr('Listen and repeat','跟读对比','استمع وردّد')}</h2>
        <button type="button" data-ts="close" aria-label="${tr('Close','关闭','أغلق')}" autofocus>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="M5 5l14 14M19 5 5 19"/></svg>
        </button>
      </div>
      <div class="ts-line" dir="ltr"><strong lang="zh"></strong><p lang="zh-Latn"></p></div>
      <figure>
        <figcaption>${tr('Pitch','音高走势','مسار النبرة')}<span class="ts-model">${original}</span><span class="ts-self" hidden>${mine}</span></figcaption>
        <svg class="ts-chart" viewBox="0 0 480 152" role="img" aria-label="${tr('Relative pitch from start to finish','从开头到结尾的相对音高','النبرة النسبية من البداية إلى النهاية')}">
          <path class="ts-grid" d="M8 26H472 M8 76H472 M8 126H472"/>
          <path class="ts-model"/><path class="ts-self"/><path class="ts-cursor"/>
        </svg>
        <p class="ts-guide">${tr('Curves align from first to last voiced sound, centered on each speaker’s median pitch. Gaps mark unclear or unvoiced sounds.',
          '两条线按各自的中位音高和发声起止对齐。看升降走势，空白处是清音或音高不清的部分。',
          'يعرض كل منحنى تغيّر النبرة نسبةً إلى وسط صوت المتحدث من البداية إلى النهاية. الفراغات للأصوات المهموسة أو غير الواضحة.')}</p>
      </figure>
      <div class="ts-play">${action('model',original)}${action('self',mine,true)}${action('both',listenBoth,true)}</div>
      <div role="status" class="ts-status"></div>
      <button type="button" class="button button-primary" data-ts="record">${icon('audio')}<span>${record}</span></button>
      <p class="ts-private">${tr('Up to 12 seconds. Your recording stays on this device and is discarded when you close this window.',
        '每次最多录 12 秒。录音只在本机处理，关闭窗口即清除。',
        'حتى ١٢ ثانية. يبقى التسجيل على جهازك ويُحذف عند إغلاق هذه النافذة.')}</p>`;
    const $ = selector => dialog.querySelector(selector);
    const button = key => $('[data-ts="'+key+'"]');
    $('.ts-line strong').textContent = zh;
    $('.ts-line p').textContent = pinyin || '';
    const tell = msg => { $('.ts-status').textContent = msg; };
    const player = new Audio();
    const controller = new AbortController();
    $('figure').hidden = true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    let context, model, self, objectURL, audioId=0, take=0, media, timer, finished=false;
    const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    function chart() {
      const curves = [model,self].filter(Boolean);
      const scale = Math.max(7,...curves.flatMap(c => c.points.map(Math.abs)));
      $('path.ts-model').setAttribute('d',model ? path(model.points, scale) : '');
      $('path.ts-self').setAttribute('d',self ? path(self.points, scale) : '');
      $('span.ts-self').hidden = !self;
      $('span.ts-model').hidden = !model;
      $('figure').hidden = !curves.length;
    }
    async function measure(blob) {
      if (!AudioContext || finished) throw new Error();
      context ||= new AudioContext();
      const bytes = await blob.arrayBuffer();
      if (finished) return;
      const buffer = await context.decodeAudioData(bytes);
      if (!finished) return contour(buffer.getChannelData(0),buffer.sampleRate);
    }
    async function loadModel() {
      try {
        const source = await fetch(url,{signal:controller.signal});
        if (!source.ok) throw new Error();
        const data = await measure(await source.blob());
        if (finished) return;
        model = data;
        chart();
        if (!model && !take) tell(noChart);
      } catch {
        if (!finished) {
          chart();
          if (!take) tell(noChart);
        }
      }
    }
    let frameId;
    function endCursor() {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = null;
      $('.ts-cursor').removeAttribute('d');
      delete dialog.dataset.speaker;
    }
    function cursor(side, id) {
      if (id !== audioId || finished) return;
      const line = side === 'model' ? model : self;
      if (line && Number.isFinite(player.currentTime)) {
        const t = (player.currentTime - line.onset) / line.duration;
        if (t >= 0 && t <= 1) {
          const x = 8 + 464*t;
          $('.ts-cursor').setAttribute('d','M'+x.toFixed(1)+' 4V148');
        } else $('.ts-cursor').removeAttribute('d');
      }
      frameId = window.requestAnimationFrame?.(() => cursor(side,id));
    }
    function silence() {
      ++audioId;
      endCursor();
      player.onended = player.onerror = null;
      player.pause();
      for (const b of dialog.querySelectorAll('.ts-play button')) {
        b.setAttribute('aria-pressed','false');
        b.querySelector('svg').outerHTML = icon('play');
      }
    }
    function listen(key) {
      const b = button(key);
      const active = b.getAttribute('aria-pressed') === 'true';
      silence();
      if (active) return;
      const id = audioId;
      b.setAttribute('aria-pressed','true');
      b.querySelector('svg').outerHTML = icon('stop');
      const queue = key === 'both' ? [url,objectURL] : [key === 'self' ? objectURL : url];
      const error = () => {
        if (id !== audioId) return;
        silence();
        tell(tr('Couldn’t play this audio. Try again.','播放失败，请重试。','تعذّر تشغيل الصوت. أعد المحاولة.'));
      };
      const next = () => {
        if (id !== audioId) return;
        if (!queue.length) return silence();
        endCursor();
        const source = queue.shift();
        player.src = source;
        const side = source === objectURL ? 'self' : 'model';
        dialog.dataset.speaker = side;
        cursor(side,id);
        player.onerror = error;
        player.onended = next;
        player.play().catch(error);
      };
      next();
    }

    function controls(state) {
      const busy = !!state;
      button('model').disabled = busy;
      button('self').disabled = button('both').disabled = busy || !objectURL;
      button('record').disabled = !canRecord || state === 'decoding';
      button('record').querySelector('span').textContent = state === 'pending'
        ? tr('Cancel','取消','إلغاء') : state === 'live' ? stop :
          objectURL ? tr('Record again','重新录音','سجّل مجددًا') : record;
    }
    function release() {
      clearTimeout(timer);
      if (!media) return;
      const {recorder,stream} = media;
      media = null;
      if (recorder) {
        recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
        try { if (recorder.state !== 'inactive') recorder.stop(); } catch {}
      }
      stream?.getTracks().forEach(track => track.stop());
    }
    function discard() {
      if (objectURL) URL.revokeObjectURL(objectURL);
      objectURL = self = null;
    }
    function cancel() {
      ++take;
      release();
      controls();
      tell('');
    }
    function stopRecording() {
      if (!media?.recorder) return cancel();
      clearTimeout(timer);
      const {recorder,stream} = media;
      controls('decoding');
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        cancel();
        tell(unavailable);
      } finally { stream.getTracks().forEach(track => track.stop()); }
    }
    async function startRecording() {
      silence();
      const id = ++take;
      media = {};
      controls('pending');
      tell(tr('Waiting for microphone permission…','等待麦克风授权…','في انتظار إذن الميكروفون…'));
      function fail() {
        if (id !== take) return;
        cancel();
        tell(unavailable);
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio:true});
        if (id !== take) { stream.getTracks().forEach(track => track.stop()); return; }
        media.stream = stream;
        const recorder = media.recorder = new MediaRecorder(stream);
        const chunks = [];
        recorder.ondataavailable = e => { if (id === take && e.data.size) chunks.push(e.data); };
        recorder.onerror = fail;
        recorder.onstop = async () => {
          if (id !== take) return;
          release();
          if (!chunks.length) { controls(); tell(unclear); return; }
          const blob = new Blob(chunks, {type: recorder.mimeType || chunks[0].type});
          discard();
          objectURL = URL.createObjectURL(blob);
          controls();
          chart();
          tell('');
          try {
            const curve = await measure(blob);
            if (id !== take) return;
            self = curve;
            chart();
            if (!curve) tell(unclear);
          } catch { if (id === take) tell(noChart); }
        };
        recorder.start();
        timer = setTimeout(stopRecording,12000);
        controls('live');
        tell(tr('Recording… Tap Stop when you finish.','正在录音，读完请按停止。','جارٍ التسجيل… اضغط على إيقاف عند الانتهاء.'));
      } catch { fail(); }
    }
    function hide() {
      if (document.hidden) {
        silence();
        if (media) cancel();
      }
    }
    function close() {
      if (finished) return;
      finished = true;
      current = null;
      controller.abort();
      cancel();
      silence();
      player.removeAttribute?.('src');
      player.load?.();
      discard();
      model = null;
      context?.close()?.catch(()=>{});
      context = null;
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',close);
      if (dialog.open) dialog.close();
      dialog.remove();
    }
    dialog.addEventListener('click',e => {
      const b = e.target.closest('[data-ts]');
      if (b) {
        const key = b.dataset.ts;
        if (key === 'close') close();
        else if (key === 'record') media ? stopRecording() : startRecording();
        else listen(key);
      } else if (e.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
      }
    });
    dialog.addEventListener('cancel',close);
    dialog.addEventListener('close',close);
    window.addEventListener('pagehide',close);
    document.addEventListener('visibilitychange',hide);
    document.body.append(dialog);
    current = {close};
    controls();
    if (!canRecord) tell(unavailable);
    dialog.showModal();
    listen('model');
    loadModel();
  }
  window.TikShadow = {open,close:()=>current?.close()};
})();
