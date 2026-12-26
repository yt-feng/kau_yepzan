// Use the same subtitle boundaries for pronunciation, watch links and lookup results.
const {clips} = require('./watch-catalog.cjs');
const lessons = require('./phrase-lessons.cjs');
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
  function listen(e) {
    const v = primary(e,lang);
    return `<button hidden type="button" class="phrase-sound" data-pronounce="${v.id}" data-start="${v.start}" data-end="${v.end}" aria-pressed="false" aria-label="${t('Listen to','استمع إلى')} ${e.word}">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/><path d="M8 6v12M16 6v12"/></svg>
    </button>`;
  }
  function clipLink(e, v=primary(e,lang)) {
    return `<a class="phrase-clip" href="${watch(v)}"><img loading="lazy" alt="" width="46" height="56" src="/assets/chinese/${v.id}.jpg">
      <span>${t('Watch','شاهد')} <bdi lang="zh" dir="ltr">${e.word}</bdi> · <bdi dir="ltr">${time(v)}</bdi><small>${teach(v)}</small></span></a>`;
  }
  function section(dict) {
    const heading = dict ? t('Everyday Mandarin with audio','عبارات صينية بالصوت') :
      t('Chinese phrases in conversation','عبارات صينية بالصوت في مواقف يومية');
    return `<section class="tool-samples term-bank">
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
