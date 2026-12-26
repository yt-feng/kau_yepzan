// Use the same subtitle boundaries for pronunciation, watch links and lookup results.
const {clips} = require('./watch-catalog.cjs');
const lessons = require('./phrase-lessons.cjs');
const questions = require('./listening-questions.cjs');
const entries = lessons.map(lesson => {
  const videos = lesson.clips.map(id => {
    const clip = clips.find(c => c.id === id);
    const cue = clip?.cues.find(c => c[2].replace(/[？！。]+$/u,'') === lesson.word);
    if (!cue) throw Error('No full caption for '+lesson.word+' in '+id);
    return {id,teach:clip.teach,start:cue[0],end:cue[1]};
  });
  if (!videos.length || !lessons.some(e => e.slug===lesson.next) ||
      !lesson.example[0].zh.includes(lesson.word)) throw Error('Incomplete teaching path '+lesson.word);
  return {...lesson, phrase:true, videos};
});
const primary = (e,lang) => e.videos.find(v=>v.teach===lang) || e.videos[0];
function data(lang) {
  return entries.map(e => ({
    word:e.word,slug:e.slug,pinyin:e.pinyin,meaning:e.meaning,aliases:e.aliases,
    video:primary(e,lang),example:e.example
  }));
}

function views(lang, {t,esc,mixed,word,phrase}) {
  const term = e => '/'+lang+'/dictionary/'+e.slug+'/';
  const context = e => '/'+lang+'/translate/#example-'+e.slug;
  const watch = v => '/'+lang+'/watch/'+v.id.toLowerCase()+'/?t='+v.start;
  const title = e => esc(e.situation[lang]);
  const teach = v => v.teach==='ar' ? t('Arabic explanation','شرح بالعربية') : t('English explanation','شرح بالإنجليزية');
  const time = v => new Date(Math.floor(v.start)*1000).toISOString().slice(14,19);
  const checks = {
    'ni-hao': {
      ask:t('You meet a new neighbor in the lift. How do you greet them?', 'تلتقي بجار جديد في المصعد. كيف تحيّيه؟'),
      choices:[['喂','wéi'],['你好','nǐ hǎo']], answer:1,
      why:t('A friendly way to greet someone in person.', 'تحيّة ودّية عند لقاء شخص وجهًا لوجه.'),
      hint:t('You often hear this when someone answers the phone.', 'تسمع هذه الكلمة عادةً عند الردّ على الهاتف.')
    },
    'ni-hao-ma': {
      ask:t('A friend asks 你好吗？ How do you say you’re doing well?', 'يسألك صديق «你好吗؟» كيف تقول إنك بخير؟'),
      choices:[['挺好的','tǐng hǎo de'],['你呢','nǐ ne']], answer:0,
      why:t('This means “pretty good.” Now ask how your friend is.', 'تعني «بخير». يمكنك الآن أن تسأل صديقك عن حاله.'),
      hint:t('This asks “And you?” Answer your friend’s question first.', 'تعني «وأنت؟». أجِب عن سؤال صديقك أولًا.')
    },
    'xie-xie': {
      ask:t('Someone hands you the keys you dropped. What do you say?', 'أعاد إليك شخص مفاتيحك التي سقطت منك. ماذا تقول له؟'),
      choices:[['谢谢','xièxie'],['不客气','bú kèqi']], answer:0,
      why:t('You’re thanking the person who helped you.', 'هكذا تشكر من ساعدك.'),
      hint:t('The person who helped you might say this in reply.', 'هذا ما قد يقوله من ساعدك ردًّا على شكرك.')
    },
    'bu-ke-qi': {
      ask:t('You hold the door and hear 谢谢. How do you reply?', 'تفتح الباب لشخص فيقول لك «谢谢». كيف تردّ؟'),
      choices:[['没关系','méi guānxi'],['不客气','bú kèqi']], answer:1,
      why:t('“You’re welcome” is a natural reply to thanks.', '«عفوًا» ردّ طبيعي على الشكر.'),
      hint:t('This means “It’s okay” when someone apologizes.', 'تعني «لا بأس» عندما يعتذر لك شخص.')
    },
    'dui-bu-qi': {
      ask:t('You step on someone’s foot on the bus. What do you say?', 'دُست على قدم شخص في الحافلة. ماذا تقول له؟'),
      choices:[['没关系','méi guānxi'],['对不起','duìbuqǐ']], answer:1,
      why:t('A direct apology for stepping on someone’s foot.', 'هكذا تعتذر مباشرةً لمن دُست على قدمه.'),
      hint:t('The other passenger might say this to accept your apology.', 'قد يقول الراكب الآخر هذا ليُطمئنك بعد اعتذارك.')
    },
    'zao-shang-hao': {
      ask:t('At 8 am a colleague says 早上好. Which short greeting fits?', 'في الثامنة صباحًا يقول زميلك «早上好». كيف تردّ باختصار؟'),
      choices:[['早','zǎo'],['晚安','wǎn’ān']], answer:0,
      why:t('A quick “Morning!” works well with colleagues.', 'تحيّة صباحية مختصرة وشائعة بين الزملاء.'),
      hint:t('This means “Good night.” Save it for bedtime.', 'تعني «تصبح على خير». تُقال قبل النوم.')
    }
  };
  function check(e) {
    const {ask,choices,answer,why,hint} = checks[e.slug];
    return `<fieldset class="phrase-check" data-phrase="${e.slug}" hidden>
      <legend>${mixed(ask)}</legend>
      <div>${choices.map(([zh,py],i)=>`<button type="button" data-correct="${i===answer}" data-feedback="${esc(i===answer ? why : hint)}">${word({word:zh,pinyin:py})}</button>`).join('')}</div>
      <div role="status" aria-atomic="true"></div>
    </fieldset>`;
  }
  function listen(e, v = primary(e,lang)) {
    return `<button hidden type="button" class="phrase-sound" data-pronounce="${v.id}" data-start="${v.start}" data-end="${v.end}" aria-pressed="false" aria-label="${t('Listen to','استمع إلى')} ${e.word}">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/><path d="M8 6v12M16 6v12"/></svg>
    </button>`;
  }
  function clipLink(e, v=primary(e,lang)) {
    return `<a class="phrase-clip" href="${watch(v)}"><img loading="lazy" alt="" width="46" height="56" src="/assets/chinese/${v.id}.jpg">
      <span>${t('Watch','شاهد')} <bdi lang="zh" dir="ltr">${e.word}</bdi> · <bdi dir="ltr">${time(v)}</bdi><small>${teach(v)}</small></span></a>`;
  }
  function comparison(e) {
    const q = questions.find(item=>item.slug===e.slug);
    if (!q) return '';
    return `<section id="listening" class="hear-pair" data-pair="${q.key}">
      <h2>${esc(q.title[lang])}</h2><p>${mixed(q.answer[lang])}</p>
      <div>${q.pair.map(line=>`<div class="hear-cue">
        ${listen(line,line.video)}
        <div>${word(line)}<small>${esc(line[lang])}</small>
          <a class="tool-link" href="${watch(line.video)}">${t('Video','الفيديو')} · <bdi dir="ltr">${time(line.video)}</bdi> · ${teach(line.video)}</a>
        </div></div>`).join('')}</div>
    </section>`;
  }
  function routes() {
    return `<nav class="hear-topics" aria-label="${t('Listen and reply','استمع وردّ')}">
      <h2>${t('Listen and reply','استمع وردّ')}</h2>
      ${questions.map(q=>`<a href="${term(q)}#listening" data-topic="${q.key}">${esc(q.title[lang])}</a>`).join('')}
    </nav>
    ${questions.flatMap(q=>q.pair.map((line,index)=>{
      if (!index && q.key !== 'greeting') return '';
      const key = q.key === 'greeting' && index ? 'phone' : q.key;
      return `<template id="reply-${key}"><article>
        <strong dir="ltr" lang="zh">${line.word}</strong> <bdi dir="ltr" lang="zh-Latn">${line.pinyin}</bdi>
        <p>${mixed(q.answer[lang])}</p>${listen(line,line.video)}
        <a class="tool-link" href="${watch(line.video)}">${t('Watch','شاهد')} · <bdi dir="ltr">${time(line.video)}</bdi> · ${teach(line.video)}</a>
        <a class="tool-link" href="${term(q)}#listening">${t('Compare both recordings','قارن بين التسجيلين')}</a>
        <a class="tool-link" href="${context(q)}">${t('See the conversation','شاهد الحوار')}</a>
        ${check(q)}
      </article></template>`;
    })).join('')}`;
  }
  function section(dict) {
    const heading = dict ? t('Everyday Mandarin with audio','عبارات صينية بالصوت') :
      t('Chinese phrases in conversation','عبارات صينية بالصوت في مواقف يومية');
    return `${routes()}
    <section class="tool-samples term-bank">
      <h2>${heading}</h2>
      <div class="phrase-grid">${entries.map(e => `
        <article id="example-${e.slug}" class="phrase-item">
          <div class="phrase-label">${listen(e)}
            <a data-word="${e.word}" class="phrase-term" href="${term(e)}">${word(e)}<span>${esc(e.meaning[lang])}</span></a>
          </div>
          ${dict ? `<a class="tool-link" href="${context(e)}">${title(e)}</a>` :
            `<h3>${title(e)}</h3>${phrase(e.example[0])}
            <details><summary>${t('See the reply','اعرض الردّ')}</summary>${phrase(e.example[1])}</details>
            <div class="tool-row"><button class="tool-link" type="button" hidden data-use-phrase="${e.slug}">${t('Try in translator','جرّب في المترجم')}</button>
              <a class="tool-link" href="${term(e)}">${t('Usage','شرح العبارة')}</a></div>`}
          ${clipLink(e)}
        </article>`).join('')}
      </div>
      ${entries.map(e=>`<template id="check-${e.slug}">${check(e)}</template>`).join('\n      ')}
    </section>`;
  }
  function detail(e) {
    const next = entries.find(other=>other.slug===e.next);
    const v = primary(e,lang);
    const practice = '/chinese.html?lang='+lang+'&amp;teach='+v.teach+'#'+v.id;
    return `<section class="tool-entry phrase-detail">
      <div class="phrase-label"><h1>${word(e)}<span>${esc(e.meaning[lang])}</span></h1>${listen(e)}</div>
      <p>${mixed(e.note[lang])}</p>
      <div class="tool-row">
        <button type="button" class="button button-primary" data-save="${e.word}" hidden>${t('Save word','احفظ الكلمة')}</button>
        <a class="button button-secondary" data-practice href="${practice}">${t('Practice the clip','تدرّب على المقطع')}</a>
      </div>
      <p role="status"></p>
      ${comparison(e)}
      ${check(e)}
    </section>
    <section class="tool-pair phrase-example">
      <div><h2>${title(e)}</h2>
        ${phrase(e.example[0])}${phrase(e.example[1])}
        <a class="tool-link" href="${context(e)}">${t('Translate this phrase','ترجم هذه العبارة')}</a>
      </div>
      <div>
        <h2>${t('Hear the pronunciation','استمع إلى النطق')}</h2>
        ${[v,...e.videos.filter(other=>other!==v)].map(video=>clipLink(e,video)).join('\n        ')}
        <a class="tool-link" href="${term(next)}">${t('Related phrase','عبارة مرتبطة')} · ${word(next)}</a>
      </div>
    </section>`;
  }
  return {section,detail};
}
module.exports = {entries, data, views};
