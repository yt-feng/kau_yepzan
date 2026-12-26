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
  const phrases = JSON.parse($('#phrase-data')?.textContent || '[]');
  const words = Object.entries(gloss).map(([zh,[pinyin,en,ar]]) => ({zh,pinyin,en,ar}));
  // Keep existing notebook identifiers when a course word also has a video entry.
  for (const {word,pinyin,meaning} of phrases) {
    if (!gloss[word]) words.push({zh:word,pinyin,...meaning});
  }
  const wordLine = word => all.find(line => line.parts.some(part =>
    part.text === word.zh && part.en === word.en)) || phrases.find(p => p.word === word.zh)?.example[0];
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
  function bindCheck(box) {
    if (!box) return;
    const report = action => box.dispatchEvent(new CustomEvent('tiktalk:check',{bubbles:true,detail:{action}}));
    const feedback = box.querySelector('[role=status]');
    const choices = box.querySelectorAll('button');
    let retry = false;
    for (const choice of choices) choice.addEventListener('click', () => {
      if (choice.hasAttribute('aria-disabled')) return;
      const correct = choice.dataset.correct === 'true';
      const action = correct ? (retry ? 'corrected' : 'first_right') : 'first_wrong';
      const label = correct ? (retry ? t('That’s it!', 'أحسنت!') : t('Correct!', 'إجابة صحيحة!')) :
        t('Try again.', 'حاول مرة أخرى.');
      choice.dataset.picked = correct ? 'right' : 'wrong';
      for (const option of choices) {
        if (correct || option === choice) option.setAttribute('aria-disabled','true');
      }
      feedback.replaceChildren(label+' ',choice.querySelector('[lang=zh]').cloneNode(true),' · '+choice.dataset.feedback);
      retry = true;
      report(action);
    });
    box.hidden = false;
    report('shown');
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
    bindCheck($('.phrase-check'));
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
  const lines = [...all,...(window.TikExamples || []),...clips,...captions,...phrases.flatMap(p => p.example)];
  // Count the first usable result per view without exposing the text or its URL.
  let task, translated, reported = false;
  function attempt(action) {
    document.dispatchEvent(new CustomEvent('tiktalk:attempt',{detail:{action}}));
  }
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
  function context(parent,line,example,headword) {
    if (line && /^[CE]\d+$/.test(line.id)) {
      const link = node('a',headword ? t('Hear the key phrase','استمع للعبارة الأساسية') :
        t('Watch this phrase in the video','شاهد العبارة في الفيديو'));
      if (headword) link.append(' ',node('bdi',headword,'zh'));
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
  const phonetic = s => clean(s).normalize('NFD').replace(/\s/g,'');
  const unmarked = s => s.replace(/[\u0300\u0301\u0304\u030C]/g,'');
  // A request for a reply is distinct from translating the greeting itself.
  // Only complete questions can select a fixed, caption-backed example.
  function reply(query) {
    const language = study.detect(query);
    if (from && (from.value !== language || to.value !== 'zh')) return false;
    const key = clean(query);
    const en = unmarked(key.normalize('NFD')).replace(/ (?:in chinese|in mandarin)$/,'');
    const ar = key.replace(/[أإآ]/g,'ا').replace(/بالصينية$/,'بالصيني');
    let task;
    if (/^how (?:to|do i|should i) (?:answer|reply to|respond to) ni ?hao$/.test(en) ||
        /^(?:الرد|كيف ارد) على ني ?هاو$/.test(ar)) task='greeting';
    if (/^how (?:to|do i|should i) (?:answer|reply to|respond to) ni ?hao ?ma$/.test(en) ||
        /^(?:الرد|كيف ارد) على (?:كيف حالك بالصيني|ني ?هاو ما)$/.test(ar)) task='wellbeing';
    if (/^how (?:to|do i|should i) (?:answer |answer to |reply |reply to |respond to )xie ?xie(?: ni)?$/.test(en) ||
        /^(?:الرد|كيف ارد) على شكرا بالصيني$/.test(ar)) task='thanks';
    if (/^(?:(?:how to say )?hello in chinese on (?:the )?phone|how (?:to|do i) answer the phone)$/.test(en) ||
        /^(?:كيف ارد على الهاتف|الو) بالصيني$/.test(ar)) task='phone';
    const template = task && document.getElementById('reply-'+task);
    if (!template) return false;
    const entry = template.content.firstElementChild.cloneNode(true);
    entry.querySelector('[data-pronounce]').hidden = false;
    results.replaceChildren(entry);
    translated = entry.querySelector('strong').textContent;
    status.textContent = t('Suggested response in Mandarin','ردّ مقترح بالصينية');
    bindCheck(entry.querySelector('.phrase-check'));
    success(from ? 'phrase_translated' : 'word_found');
    return true;
  }
  // Peel off only complete question patterns. The remaining phrase must match
  // an edited entry exactly. Never use a visitor's text in a link.
  function phraseMatch(query, language, dictionary = false) {
    let key = clean(query);
    if (language === 'en') {
      key = key.replace(/^how (?:to|do (?:i|you)) say (.+) in (?:mandarin|chinese)(?: mandarin)?(?: pronunciation| pinyin)?$/, '$1')
        .replace(/^what does (.+) mean(?: in (?:mandarin|chinese))?$/, '$1')
        .replace(/ (?:in chinese|in mandarin|in english|meaning|pronunciation|pinyin)$/, '');
    } else if (language === 'ar') {
      key = key.replace(/^كيف [أا]قول (?:بالصيني(?:ة)? )?/, '')
        .replace(/ بالصيني(?:ة)?(?: نطق| صوت| بالصوت| مع النطق| كتابة| ترجمة| بالعربي)?$/, '');
    }
    if (!key) return;
    const inputPinyin = dictionary && phonetic(key);
    return phrases.find(p => {
      if (language === 'zh') return key === p.word;
      const py = phonetic(p.pinyin);
      if (inputPinyin === py || inputPinyin === unmarked(py)) return true;
      return [p.meaning[language], ...p.aliases[language]].some(value => clean(value) === key ||
        (dictionary && language === 'en' && clean(value).replace(/ /g,'') === key));
    });
  }
  function phraseLinks(parent, phrase) {
    const root = '/' + lang;
    const source = document.getElementById('example-'+phrase.slug)?.querySelector('[data-pronounce]');
    if (source) {
      const play = source.cloneNode(true);
      play.setAttribute('aria-pressed','false');
      parent.append(play);
    }
    for (const [url,text] of [
      [root+'/dictionary/'+phrase.slug+'/',t('Usage and examples','الاستخدام والأمثلة')],
      [root+'/translate/#example-'+phrase.slug,t('See the conversation','شاهد الحوار')]
    ]) {
      const link = node('a',text);
      link.href = url;
      link.className = 'tool-link';
      parent.append(link);
    }
    const template = document.getElementById('check-'+phrase.slug);
    if (template) parent.append(template.content.cloneNode(true));
  }
  // Commas also separate usage notes ("you, politely"). Only offer real
  // alternatives as search terms, keeping the full sense on the result.
  const alternatives = {
    我们:['us','we','نحن','لنا'], 要:['want','would like'], 放:['to add','to put in'],
    好:['okay','sure'], 就好:['will be fine','is enough'], 请问:['عفوًا'], 走:['to go','to walk'],
    一直:['all the way','keep going'], 往前:['forward','ahead'], 到:['to reach','arrive'],
    对:['yes','that’s right'], 就:['then','right away'], 这:['this','these'], 我:['I','me'],
    块钱:['yuan'], 挑:['pick out','choose'], 能:['could','can'],
    横着:['horizontally','landscape'], 竖着:['vertically','portrait']
  };
  // The price and directions guides teach these shorter forms. Restrict
  // translation aliases to complete terms for the selected source language.
  const aliases = {
    en: new Map([['how much','多少钱'],['how much is it','多少钱'],
      ['excuse me','请问'],['may i ask','请问'],['thanks','谢谢']]),
    ar: new Map([['بكم','多少钱'],['بكم هذا','多少钱'],['هل لي أن أسأل','请问']])
  };
  function lessonMatch(query,a,b) {
    const key = clean(query);
    if (!key) return;
    // The phone cue "Hello?" and the greeting "Hello!" lose punctuation
    // during normal matching. Resolve that distinction before ranking clips.
    if (a === 'en' && key === 'hello') {
      const greeting = /\?$/.test(query.normalize('NFKC').trim()) ? '喂' : '你好';
      return captions.find(row => clean(row.zh) === greeting && clean(row.en) === key);
    }
    return study.match(lines,query,a,b) || lines.find(row => clean(row[a]) === key);
  }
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
    const phrase = phrases.find(p => p.word === word.zh);
    if (phrase) {
      context(actions,phrase.video,false);
      phraseLinks(actions,phrase);
    } else if (link) {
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
    bindCheck(result.querySelector('.phrase-check'));
    success('word_found');
  }
  async function lookup(query,signal) {
    const key = clean(query);
    const py = phonetic(query);
    const language = study.detect(query);
    const alias = aliases[language]?.get(key);
    const phrase = phraseMatch(query,language,true);
    const course = words.filter(word => {
      const reading = phonetic(word.pinyin);
      return key && (phrase?.word === word.zh || key === word.zh || alias === word.zh || py === reading || py === unmarked(reading) ||
        [word.ar,word.en,...(alternatives[word.zh] || [])].some(text => clean(text) === key));
    });
    for (const word of course) showWord(word,wordLine(word));
    const none = t('No match. Try a shorter word, pinyin or English.','لا توجد نتائج. جرّب كلمة أقصر أو البينين أو الإنجليزية.');
    if (language === 'ar') {
      if (!course.length) attempt('miss');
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
        if (!course.length && !rows.length) attempt('miss');
        status.textContent = rows.length ? t('English definitions','التعريفات بالإنجليزية') : none;
        for (const row of rows) {
          showWord({zh:row.simplified, traditional:row.traditional, pinyin:row.pinyin,
            en:row.definitions.slice(0,3).join(' · ')});
        }
      } catch {
        if (!signal.aborted) attempt('unavailable');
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
    if (engine.bytes(query) > engine.maxBytes) { attempt('unavailable'); status.textContent = tooLong; return; }
    const match = lessonMatch(query,a,b);
    const key = clean(query);
    const alias = aliases[a]?.get(key);
    const phrase = phraseMatch(query,a);
    const word = key && words.find(row => row.zh === alias || clean(row[a]) === key);
    const display = (text, label, line) => {
      translated = text;
      status.textContent = label;
      const result = node('article');
      result.append(node('strong',text,b));
      const entry = line && phrases.find(p => p.word === clean(line.zh) || p.example.includes(line));
      const pinyin = line?.pinyin || entry?.pinyin;
      if (pinyin) result.append(node('p',pinyin,'zh-Latn'));
      if (line && a !== 'zh' && b !== 'zh') result.prepend(node('p',line.zh,'zh'));
      // A short alias can resolve to a glossary entry rather than a clip.
      // Replay only an exact Chinese cue, never a longer sentence containing it.
      const replay = line && line === word && captions.find(cue => clean(cue.zh) === word.zh);
      // Preserve a matched cue on the correct track. A glossary fallback or
      // another teaching language uses the curated timestamp for this page.
      context(result,entry && line.id !== entry.video.id ? entry.video : replay || line,false,
        entry?.example.includes(line) && entry.word);
      if (entry) phraseLinks(result,entry);
      results.replaceChildren(result);
      bindCheck(result.querySelector('.phrase-check'));
      success('phrase_translated');
    };
    if (phrase && (!match || (match.zh === '谢谢你' && phrase.word === '谢谢'))) {
      const term = {zh:phrase.word, pinyin:phrase.pinyin, ...phrase.meaning};
      return display(term[b],t('Lesson translation','ترجمة الدرس'),term);
    }
    if (match) return display(match[b],t('Lesson translation','ترجمة الدرس'),match);
    if (word) return display(word[b],t('Lesson word','مفردة من الدرس'),word);
    status.textContent = t('Checking on-device translation…','جارٍ التحقّق من دعم الترجمة على الجهاز…');
    const state = await engine.availability(a,b);
    if (signal.aborted) return;
    if (state === 'unavailable') {
      attempt('unavailable');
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
        attempt('unavailable');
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
    attempt('start');
    if (reply(query)) return;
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
    for (const sample of document.querySelectorAll('[data-use-phrase]')) {
      const phrase = phrases.find(p => p.slug === sample.dataset.usePhrase);
      if (!phrase) continue;
      sample.addEventListener('click',() => {
        input.value = from.value === 'zh' ? phrase.word : phrase.meaning[from.value];
        form.requestSubmit();
        results.scrollIntoView?.({block:'nearest'});
      });
      sample.hidden = false;
    }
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
