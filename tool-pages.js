// Public tools never persist queries or send them to an external translation service.
(() => {
  'use strict';
  const lang = document.documentElement.lang;
  const t = (en, ar) => lang === 'ar' ? ar : en;
  const $ = selector => document.querySelector(selector);
  const {turns, all, gloss} = window.TikStudyData;
  const study = window.TikStudy;
  const status = $('[role=status]');
  const results = $('#results');
  const words = Object.entries(gloss).map(([zh,[pinyin,en,ar]]) => ({zh,pinyin,en,ar}));
  const wordLine = word => all.find(line => line.parts.some(part =>
    part.text === word.zh && part.en === word.en));
  const byId = id => turns.find(line => line.id === id);

  function node(tag, text, code) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (code) {
      el.lang = code;
      el.dir = code === 'ar' ? 'rtl' : 'ltr';
    }
    return el;
  }
  function button(text, callback) {
    const b = node('button',text);
    b.type = 'button';
    b.className = 'tool-link';
    b.addEventListener('click',callback);
    return b;
  }
  function bindSave(control, word, line) {
    // Match the notebook identifiers used by the in-lesson reader.
    const code = word.ar ? lang : 'en';
    const card = {zh:word.zh, pinyin:word.pinyin, lang:code, meaning:word[code],
      sense:line?.id || word.pinyin, context:line?.zh || ''};
    const sync = () => {
      const saved = !!study.saved(card);
      control.setAttribute('aria-pressed',String(saved));
      control.textContent = saved ? t('Saved','محفوظ') : t('Save word','احفظ الكلمة');
    };
    control.addEventListener('click', () => {
      const durable = study.toggle(card);
      sync();
      if (!durable) status.textContent = t('Browser storage unavailable. Saved for this visit only.',
        'التخزين غير متاح. الحفظ لهذه الزيارة فقط.');
    });
    sync();
    control.hidden = false;
  }
  document.addEventListener('play', event => {
    for (const other of document.querySelectorAll('audio')) {
      if (event.target !== other && !other.paused) other.pause();
    }
  }, true);
  const save = $('[data-save]');
  if (save) {
    const word = words.find(row => row.zh === save.dataset.save);
    bindSave(save,word,wordLine(word));
    return;
  }

  const form = $('form');
  const input = $('#query');
  const from = $('#from');
  const to = $('#to');
  const engine = window.TikTranslate;
  const dictionary = window.TikDictionary;
  const teachingTracks = [window.CHINESE_CLIPS || [], window.ENGLISH_MANDARIN || []];
  const clips = (lang === 'ar' ? teachingTracks : teachingTracks.reverse()).flat();
  const captions = clips.flatMap(clip => clip.cues
    .filter(([, ,zh]) => !zh.includes('·'))
    .map(([start, ,zh,en,ar]) => ({zh,en,ar,id:clip.id,start})));
  const lines = [...all,...(window.TikExamples || []),...clips,...captions];
  // Count the first usable result per view without exposing the text or its URL.
  let task, translated, reported = false;
  function success(action) {
    if (reported) return;
    reported = true;
    document.dispatchEvent(new CustomEvent('tiktalk:tool',{detail:{action,lang}}));
  }
  function clear() {
    task?.abort();
    translated = '';
    results.replaceChildren();
    status.textContent = '';
  }
  function context(parent,line,example) {
    if (line && /^[CE]\d+$/.test(line.id)) {
      const link = node('a',t('Watch this phrase in the video','شاهد العبارة في الفيديو'));
      link.className = 'tool-link';
      link.href = '/' + lang + '/watch/' + line.id.toLowerCase() + '/?t=' + line.start;
      parent.append(link);
    }
    if (!line?.scene) return;
    if (example) {
      parent.append(node('p',line.zh,'zh'),node('p',line.pinyin,'zh-Latn'),node('p',line[lang],lang));
    }
    if (turns.includes(line)) {
      const audio = node('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = '/assets/audio/' + line.id + '.mp3?v=20261212-2';
      audio.setAttribute('aria-label',line[lang]);
      parent.append(audio);
    }
    const practice = node('a',t('Practice listening','تدرّب على الاستماع'));
    practice.href = '/mandarin.html?lesson=' + line.scene + '&lang=' + lang + '&practice=listen';
    practice.className = 'tool-link';
    parent.append(practice);
  }

  // Arabic diacritics are optional. Match pinyin with or without tone marks.
  const clean = s => study.normalize(s).replace(/[\u0640\u064B-\u065F\u0670؟…]+/g,'').trim();
  const phonetic = s => clean(s).normalize('NFD').replace(/[\u0300\u0301\u0304\u030C\s]/g,'');
  function showWord(word, line) {
    const result = node('article');
    const actions = node('div');
    const control = node('button');
    const code = word.ar ? lang : 'en';
    control.type = 'button';
    control.className = 'tool-link';
    bindSave(control,word,line);
    actions.append(control);
    const link = [...document.querySelectorAll('[data-word]')].find(a => a.dataset.word === word.zh);
    if (link) {
      const detail = node('a',t('Usage and examples','الاستخدام والأمثلة'));
      detail.href = link.getAttribute('href');
      detail.className = 'tool-link';
      actions.append(detail);
    }
    const name = word.traditional && word.zh !== word.traditional ? word.zh + ' · ' + word.traditional : word.zh;
    result.append(node('strong',name,'zh'),' ',node('bdi',word.pinyin,'zh-Latn'),node('p',word[code],code));
    context(result,line,true);
    result.append(actions);
    results.append(result);
    success('word_found');
  }
  async function lookup(query,signal) {
    const key = clean(query);
    const py = phonetic(query);
    const course = words.filter(word => key && (key === word.zh || py === phonetic(word.pinyin) ||
      [word.ar,word.en].some(text => clean(text).split(/[,،] */).includes(key))));
    for (const word of course) showWord(word,wordLine(word));
    const none = t('No match. Try a shorter word, pinyin or English.','لا توجد نتائج. جرّب كلمة أقصر أو البينين أو الإنجليزية.');
    if (study.detect(query) === 'ar') {
      if (!course.length) status.textContent = t('Arabic search covers lesson words only. Try Chinese or English.',
        'يقتصر البحث بالعربية على مفردات الدروس. جرّب الصينية أو الإنجليزية.');
      return;
    }
    async function full() {
      status.textContent = t('Loading the dictionary…','جارٍ تحميل القاموس…');
      try {
        await dictionary.load();
        if (signal.aborted) return;
        const rows = dictionary.search(query,8);
        status.textContent = rows.length ? t('English definitions','التعريفات بالإنجليزية') : none;
        for (const row of rows) {
          showWord({zh:row.simplified, traditional:row.traditional, pinyin:row.pinyin,
            en:row.definitions.slice(0,3).join(' · ')});
        }
      } catch {
        if (!signal.aborted) status.textContent = t('Couldn’t load the dictionary. Try again.',
          'تعذّر تحميل القاموس. حاول مجددًا.');
      }
    }
    if (!course.length) return full();
    const expand = button(t('More English definitions','المزيد من التعريفات بالإنجليزية'), () => {
      expand.remove();
      full();
    });
    results.append(expand);
  }

  // The optional MyMemory integration uses a query URL. Keep that action in
  // the full translator and never carry the visitor's text across the link.
  function offerFullTranslator() {
    const box = node('article');
    const link = node('a',t('Open the full translator','افتح أداة الترجمة الكاملة'));
    link.href = '/tools.html?mode=translate&lang=' + lang;
    link.className = 'tool-link';
    box.append(node('p',t('For online translation, enter your text again in the full translator. Only choosing MyMemory there sends the text and language pair. MyMemory may store the text long term and share it with translation providers. Leave out private details.',
      'للترجمة عبر الإنترنت أعد إدخال النص في أداة الترجمة الكاملة. لا يُرسل النص واللغتان إلا إذا اخترت MyMemory هناك. قد تحتفظ الخدمة بالنص لفترة طويلة وتشاركه مع مزوّدي الترجمة. تجنّب البيانات الخاصة.')),link);
    results.append(box);
  }
  async function translate(query,signal) {
    const a = from.value, b = to.value;
    const tooLong = t('Shorten the text to 500 UTF-8 bytes or less.','اختصر النص إلى ٥٠٠ بايت أو أقل بترميز UTF-8.');
    if (engine.bytes(query) > engine.maxBytes) { status.textContent = tooLong; return; }
    const match = study.match(lines,query,a,b) || lines.find(row => clean(row[a]) === clean(query));
    const word = words.find(row => clean(row[a]) === clean(query));
    const display = (text, label, line) => {
      translated = text;
      status.textContent = label;
      const result = node('article');
      result.append(node('strong',text,b));
      if (line?.pinyin) result.append(node('p',line.pinyin,'zh-Latn'));
      if (line && a !== 'zh' && b !== 'zh') result.prepend(node('p',line.zh,'zh'));
      context(result,line,false);
      results.replaceChildren(result);
      success('phrase_translated');
    };
    if (match) return display(match[b],t('Lesson translation','ترجمة الدرس'),match);
    if (word) return display(word[b],t('Lesson word','مفردة من الدرس'),word);
    status.textContent = t('Checking on-device translation…','جارٍ التحقّق من دعم الترجمة على الجهاز…');
    const state = await engine.availability(a,b);
    if (signal.aborted) return;
    if (state === 'unavailable') {
      status.textContent = t('This text is outside the lessons. This browser has no local translator for this pair. Try a phrase above.',
        'هذه العبارة خارج الدروس ولا يدعم المتصفح الترجمة المحلية بين هاتين اللغتين. جرّب عبارة أعلاه.');
      offerFullTranslator();
      return;
    }
    const run = async () => {
      status.textContent = t('Translating on this device…','جارٍ الترجمة على هذا الجهاز…');
      try {
        const output = await engine.translate(query,a,b,{signal});
        if (!signal.aborted) display(output,t('On-device translation','ترجمة على الجهاز'));
      } catch (error) {
        if (signal.aborted) return;
        status.textContent = error.code === 'length' ? tooLong :
          t('Translation failed. Try again or choose a lesson phrase.','تعذّرت الترجمة. أعد المحاولة أو اختر عبارة من الدروس.');
        if (error.code !== 'length') offerFullTranslator();
      }
    };
    if (state === 'available') return run();
    status.textContent = t('A local language pack is needed.','تحتاج إلى حزمة لغة محلية.');
    const download = button(t('Download pack and translate','نزّل الحزمة وترجم'), () => {
      download.remove();
      run();
    });
    results.append(download);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    clear();
    const query = input.value.trim();
    if (!query) return input.focus();
    task = new AbortController();
    if (from) translate(query,task.signal);
    else lookup(query,task.signal);
  });
  input.addEventListener('input',clear);
  function updateExamples() {
    for (const sample of form.querySelectorAll('[data-try]')) {
      sample.textContent = byId(sample.dataset.try)[from.value];
      sample.lang = from.value;
      sample.dir = from.value === 'ar' ? 'rtl' : 'ltr';
    }
  }
  if (from) {
    updateExamples();
    for (const [changed,other] of [[from,to],[to,from]]) {
      changed.addEventListener('change',() => {
        clear();
        if (from.value === to.value) other.value = changed.value === 'zh' ? lang : 'zh';
        updateExamples();
      });
    }
    $('#swap').addEventListener('click',() => {
      [from.value,to.value] = [to.value,from.value];
      input.value = translated || input.value;
      updateExamples();
      clear();
      input.focus();
    });
  }
  for (const sample of form.querySelectorAll('[data-try]')) {
    sample.addEventListener('click',() => {
      const line = byId(sample.dataset.try);
      input.value = from ? line[from.value] : sample.textContent.trim();
      form.requestSubmit();
    });
  }
  form.hidden = false;
})();
