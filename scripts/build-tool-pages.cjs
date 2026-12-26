// Public dictionary, phrase entries and translator. Use the same lessons and cards as study.js.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const guides = require('./mandarin-guides.cjs');
const paths = require('./build-phrase-paths.cjs');
const {videosFor} = require('./watch-catalog.cjs');
const root = path.join(__dirname, '..');
const origin = 'https://' + fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim();
const catalog = {};
for (const name of ['mandarin-data', 'study-data']) {
  vm.runInNewContext(fs.readFileSync(path.join(root, name + '.js'), 'utf8'), {window:catalog});
}
const {turns, more, gloss} = catalog.TikStudyData;
const scenes = [
  {word:'奶茶', slug:'naicha', scene:'tea',
    en:'奶 means milk and 茶 means tea. To count drinks, put 杯 before the name. Start with 一杯奶茶, then add 少冰 for less ice or 不要糖 for no sugar.',
    ar:'تعني 奶 الحليب و茶 الشاي. نستخدم 杯 لعدّ الأكواب ونضعها قبل اسم المشروب. ابدأ بعبارة 一杯奶茶 ثم أضف 少冰 لقليل من الثلج أو 不要糖 إذا أردت الشاي بلا سكّر.'},
  {word:'多少钱', slug:'duoshao-qian', scene:'market',
    en:'多少 asks for a quantity. Adding 钱 makes the question about money. Put the item first, then 多少钱. At a fruit stall, add 一斤 to ask for the price per 500 grams in mainland China.',
    ar:'تسأل 多少 عن الكمية، ومع 钱 يصبح السؤال عن السعر. اذكر السلعة أولًا ثم قل 多少钱. في أسواق البر الرئيسي للصين يمكنك إضافة 一斤 لتسأل عن سعر نصف كيلوغرام.'},
  {word:'请问', slug:'qingwen', scene:'metro',
    en:'请 means “please” and 问 means “ask”. Together they open a polite question. Pause briefly after 请问. Keep 怎么走 at the end and change just the destination.',
    ar:'تعني 请 «من فضلك» و问 «يسأل». نبدأ بهما سؤالًا بأدب. توقّف قليلًا بعد 请问 ثم اذكر وجهتك، واختتم بعبارة 怎么走 للسؤال عن الطريق.'},
  {word:'牛肉面', slug:'niuroumian', scene:'noodles',
    en:'牛肉 means beef. Here 面 means noodles. Count portions with 碗, a bowl. When ordering for two people, say 两碗 instead of 一碗 and leave the name of the dish unchanged.',
    ar:'تعني 牛肉 لحم البقر، وتعني 面 هنا النودلز. نعدّ الأطباق بكلمة 碗. لطلب طبقين قل 两碗 بدلًا من 一碗 وأبقِ اسم الطبق كما هو.'},
  {word:'几点', slug:'ji-dian', scene:'friends',
    en:'几 asks for a number and 点 marks the hour. In a reply, replace 几 with a number. 三点 means three o’clock. To change the day of the meeting, change the word before 几点.',
    ar:'تسأل 几 عن عدد، وتدلّ 点 هنا على الساعة. في الإجابة استبدل 几 برقم، فتعني 三点 الساعة الثالثة. ولتغيير يوم اللقاء غيّر الكلمة التي تسبق 几点.'},
  {word:'拍', slug:'pai', scene:'photo',
    en:'In 拍照, 拍 means “take” and 照 refers to a photo. The counting word 张 can go between them. In spoken requests, 拍张照 is short for 拍一张照.',
    ar:'في عبارة 拍照 تعني 拍 «يلتقط» وتشير 照 إلى الصورة. نضع كلمة العدّ 张 بينهما. عند الطلب في الحديث اليومي يمكن اختصار 拍一张照 إلى 拍张照.'}
].map(entry => {
  const [pinyin, en, ar] = gloss[entry.word];
  const contains = line => line.scene === entry.scene && line.parts.some(p => p.text === entry.word);
  const line = turns.find(contains);
  const variant = more.find(contains);
  if (!line || !variant || !fs.existsSync(path.join(root,'assets/audio',line.id + '.mp3'))) {
    throw Error('Missing example or audio for ' + entry.word);
  }
  return {...entry, pinyin, meaning:{en,ar}, line, variant, videos:videosFor(entry.word)};
});
const entries = [...scenes, ...paths.entries];
const langs = ['ar','en'];
const route = (lang, tool, entry) => `/${lang}/${tool}/${entry ? entry.slug + '/' : ''}`;
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const mixed = s => esc(s).replace(/\p{Script=Han}+/gu, zh => `<bdi lang="zh" dir="ltr">${zh}</bdi>`);
const json = value => JSON.stringify(value).replaceAll('<','\\u003c');

function render(lang, tool, entry) {
  const t = (en, ar) => lang === 'ar' ? ar : en;
  const other = t('ar','en');
  const dict = tool === 'dictionary';
  const dictionary = t('Chinese dictionary','قاموس اللغة الصينية');
  const translate = t('Translator','الترجمة');
  const library = t('Everyday Mandarin','الصينية في الحياة اليومية');
  const here = route(lang, tool, entry);
  const terms = route(lang, 'dictionary');
  const translator = route(lang, 'translate');
  const listenerTitle = {
    'ni-hao': t('你好 (nǐ hǎo) meaning and pronunciation · Hello in person and on the phone','مرحبًا بالصينية · نطق 你好 والردّ على الهاتف'),
    'ni-hao-ma': t('How to answer 你好吗 (nǐ hǎo ma) in Chinese · Audio and pinyin','كيف حالك بالصينية مع النطق والردّ · 你好吗'),
    'bu-ke-qi': t('How to reply to xièxie in Chinese · 不客气 (bú kèqi) with audio','الردّ على شكرًا بالصينية · نطق 不客气 ومعناها')
  }[entry?.slug];
  const title = listenerTitle || (entry?.phrase ? t(
    `${entry.word} (${entry.pinyin}) · “${entry.meaning.en}” in Chinese with pronunciation`,
    `${entry.meaning.ar} بالصينية · ${entry.word} مع النطق ومثال`) : entry ? `${entry.word} (${entry.pinyin}) · ${entry.meaning[lang]}` : dict
    ? t('Chinese–English dictionary with pinyin and audio','قاموس صيني إنجليزي مع النطق بالبينين')
    : t('Chinese, English and Arabic translator','ترجمة من العربية إلى الصينية مع النطق'));
  const lead = entry?.phrase ? entry.note[lang] : entry ? entry[lang] : dict
    ? t('Look up a word in Chinese, pinyin or English. Hear how it sounds in a short video, then try a reply. Arabic search covers lesson words.',
      'ابحث بالحروف الصينية أو بالبينين أو بالإنجليزية، وابحث في مفردات الدروس بالعربية أيضًا. استمع إلى الكلمة في حوار واحفظها للمراجعة.')
    : t('Translate a lesson phrase, listen to the Chinese and follow the pinyin. For other sentences, use on-device translation in supported browsers.',
      'ترجم بين العربية والصينية والإنجليزية. استمع إلى «شكرًا» بالصينية ثم جرّب الردّ عليها في موقف جديد. تحتاج النصوص خارج الدروس إلى متصفّح يدعم الترجمة على الجهاز.');
  const crumbs = [['tiktalk','/'],[dict ? dictionary : translate,dict ? terms : translator]];
  if (entry) crumbs.push([entry.word,here]);
  const schema = {'@context':'https://schema.org','@graph':[
    {'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,url],i) =>
      ({'@type':'ListItem',position:i+1,name,item:origin+url}))},
    entry ? {'@type':'DefinedTerm',name:entry.word,alternateName:entry.pinyin,
      description:entry.meaning[lang] + ' · ' + lead,url:origin+here,inDefinedTermSet:origin+terms}
    : {'@type':'WebPage',url:origin+here,name:title,description:lead,inLanguage:lang}
  ]};
  const engines = dict ? ['dictionary-core'] : ['example-translations','chinese-data','english-mandarin','translation-core'];
  const scripts = ['mandarin-data','study-data','study-core', ...(entry ? [] : engines), 'tool-pages'];
  const audioNote = t('Synthetic Mandarin audio','نطق صيني مولّد آليًا');
  const practice = e => `/mandarin.html?lesson=${e.scene}&amp;lang=${lang}&amp;practice=listen`;
  const lesson = e => `/${lang}/mandarin/${guides[e.scene].slug}/`;
  const word = e => `<bdi lang="zh" dir="ltr">${e.word}</bdi> <bdi lang="zh-Latn" dir="ltr">${e.pinyin}</bdi>`;
  const meaning = e => `<span>${esc(e.meaning[lang])}</span>`;
  function videoLinks(e, compact = false) {
    if (!e.videos.length) return '';
    const ordered = [...e.videos].sort((a,b) => Number(b.teach === lang) - Number(a.teach === lang));
    const labels = {en:t('English explanation','شرح بالإنجليزية'), ar:t('Arabic explanation','شرح بالعربية')};
    const links = (compact ? ordered.slice(0,1) : ordered).map(v => {
      const href = `/${lang}/watch/${v.id.toLowerCase()}/?t=${v.start}`;
      const time = new Date(Math.floor(v.start)*1000).toISOString().slice(14,19);
      return `<a class="tool-link" href="${href}">${compact ? t('Video · ','فيديو · ') : ''}${esc(v[lang])} · ${labels[v.teach]} <bdi dir="ltr">${time}</bdi></a>`;
    });
    if (compact) return links[0];
    return `<section class="tool-samples">
      <h2>${t('Hear the question on video','استمع إلى السؤال في الفيديو')}</h2>
      ${links.join('\n      ')}
    </section>`;
  }
  const phrase = line => `<div class="guide-line">
        <strong dir="ltr" lang="zh">${esc(line.zh)}</strong>
        <span dir="ltr" lang="zh-Latn">${esc(line.pinyin)}</span>
        <p>${esc(line[lang])}</p>
        ${turns.includes(line) ? `<audio controls preload="none" aria-label="${esc(line[lang])}" src="/assets/audio/${line.id}.mp3?v=20261212-2"></audio>` : ''}
      </div>`;
  const pathsView = paths.views(lang,{t,esc,mixed,word,phrase});
  function directory() {
    return `<section class="tool-samples">
      <h2>${t('Words from everyday conversations','كلمات من حوارات يومية')}</h2>
      <div class="tool-grid">${scenes.filter(e => e !== entry).map(e => `
        <a class="tool-word" data-word="${e.word}" href="${route(lang,tool,e)}">${word(e)}${meaning(e)}</a>`).join('')}
      </div>
    </section>`;
  }
  function detail() {
    return `<section class="tool-entry">
      <h1>${word(entry)}${meaning(entry)}</h1>
      <p>${mixed(lead)}</p>
      <div class="tool-row">
        <button type="button" class="button button-primary" data-save="${entry.word}" hidden>${t('Save word','احفظ الكلمة')}</button>
        <a class="button button-secondary" data-practice href="${practice(entry)}">${t('Practice listening','تدرّب على الاستماع')}</a>
      </div>
      <p role="status"></p>
    </section>
    <section class="tool-pair">
      <div><h2>${t('Listen in context','استمع إلى الكلمة في جملة')}</h2>
        ${phrase(entry.line)}
        <p class="guide-caption">${audioNote}</p></div>
      <div><h2>${t('Change the sentence','جرّب صياغة أخرى')}</h2>
        ${phrase(entry.variant)}
        <a class="tool-link" href="${translator}#example-${entry.slug}">${t('See the translation','شاهد الترجمة')}</a>
        <a class="tool-link" href="${lesson(entry)}">${esc(guides[entry.scene][lang][0])}</a>
      </div>
    </section>
    ${videoLinks(entry)}
    ${directory()}`;
  }
  function form() {
    const options = selected => [['zh',t('Chinese','الصينية')],['en',t('English','الإنجليزية')],['ar',t('Arabic','العربية')]]
      .map(([code,name]) => `<option value="${code}"${code === selected ? ' selected' : ''}>${name}</option>`).join('');
    const label = dict ? t('Word or phrase','كلمة أو عبارة') : t('Text to translate','النص المراد ترجمته');
    return `<section class="tool-entry">
      <h1>${esc(title)}</h1><p>${esc(lead)}</p>
      <form autocomplete="off" hidden${dict ? ' role="search"' : ''}>
        ${dict ? '' : `<div class="tool-row">
          <select id="from" aria-label="${t('From','من')}">${options(lang)}</select>
          <button type="button" id="swap" aria-label="${t('Swap languages','بدّل اللغتين')}">⇄</button>
          <select id="to" aria-label="${t('To','إلى')}">${options('zh')}</select>
        </div>`}
        <div class="tool-row">
          ${dict ? `<input type="search" id="query" aria-label="${label}" dir="auto" maxlength="180" placeholder="${t('奶茶, nǎichá, milk tea','奶茶، nǎichá، شاي بالحليب')}" autocapitalize="none" spellcheck="false" required>`
            : `<textarea id="query" aria-label="${label}" dir="auto" rows="2" maxlength="500" placeholder="${label}" spellcheck="false" required></textarea>`}
          <button class="button button-primary" type="submit">${dict ? t('Look up','ابحث') : t('Translate','ترجم')}</button>
        </div>
        <div class="tool-row tool-tries">${t('Try','جرّب')}
        ${entries.slice(0,3).map(e => `<button type="button" data-try="${e.line.id}">${dict ? `<bdi lang="zh" dir="ltr">${e.word}</bdi>` : esc(e.line[lang])}</button>`).join('')}
        </div>
        <p role="status"></p>
        <div id="results"></div>
        <p class="guide-caption">${dict
            ? `${t('Full English definitions load on demand.','تُحمّل التعريفات الإنجليزية الكاملة عند الطلب.')} <a class="tool-link" href="/assets/dictionary/NOTICE.txt" dir="ltr">CC-CEDICT · CC BY-SA 4.0</a>`
            : t('Your text stays on this page. A language pack may be required. Limit of 500 UTF-8 bytes.','يبقى النص على هذه الصفحة. قد تحتاج إلى حزمة لغة. الحدّ الأقصى ٥٠٠ بايت بترميز UTF-8.')} </p>
      </form>
      <noscript>${t('Enable JavaScript for the interactive tools. You can still read and listen below.','فعّل جافاسكربت لاستخدام الأدوات. يمكنك القراءة والاستماع أدناه.')}</noscript>
    </section>`;
  }
  function examples() {
    return `<section class="tool-samples">
      <h2>${t('Listen and translate','استمع وترجم')}</h2><p class="guide-caption">${audioNote}</p>
      <div class="tool-grid">${scenes.map(e => `
        <article id="example-${e.slug}">${phrase(e.line)}
          <a class="tool-link" href="${route(lang,'dictionary',e)}">${word(e)}</a>
          <a class="tool-link" data-practice href="${practice(e)}">${t('Practice listening','تدرّب على الاستماع')}</a>
          ${videoLinks(e,true)}
        </article>`).join('')}
      </div>
    </section>`;
  }
  return `<!doctype html>
<!-- Generated by scripts/build-tool-pages.cjs. Edit the lesson sources and builder. -->
<html lang="${lang}" dir="${t('ltr','rtl')}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${dict && !entry ? '<base href="/">' : ''}
  <title>${esc(title)} | tiktalk</title>
  <meta name="description" content="${esc(lead)}">
  <link rel="canonical" href="${origin+here}">
  ${langs.map(code => `<link rel="alternate" hreflang="${code}" href="${origin+route(code,tool,entry)}">`).join('\n  ')}
  <meta property="og:site_name" content="tiktalk">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(lead)}">
  <meta property="og:url" content="${origin+here}">
  <meta property="og:image" content="${origin}/assets/scenes.webp">
  <link rel="icon" href="/logo.svg">
  <link rel="stylesheet" href="/styles.css?v=beta-1">
  <link rel="stylesheet" href="/beta.css?v=beta-1">
  <link rel="stylesheet" href="/guides.css?v=1">
  <link rel="stylesheet" href="/tool-pages.css?v=3">
  ${!entry || entry.phrase ? '<link rel="stylesheet" href="/phrase-check.css?v=1">' : ''}
  <script type="application/json" id="phrase-data">${json(paths.data(lang))}</script>
  <script defer src="/learning-metrics.js?v=2"></script>
  <script defer src="/phrase-audio.js?v=2"></script>
  <script type="application/ld+json">${json(schema)}</script>
  ${scripts.map(name => `<script defer src="/${name}.js?v=${name === 'tool-pages' ? '5' : 'tt-2'}"></script>`).join('\n  ')}
</head>
<body data-public-tool="${entry ? 'word' : tool}">
  <header class="site-header">
    <div class="guide-wrap guide-header">
      <a class="brand" href="/?lang=${lang}" dir="ltr" aria-label="tiktalk"><img src="/logo.svg" width="35" height="35" alt="">tiktalk</a>
      <div class="tool-row">
        <a href="${dict ? translator : terms}">${dict ? translate : dictionary}</a>
        <a class="guide-language" lang="${other}" hreflang="${other}" href="${route(other,tool,entry)}">${t('العربية','English')}</a>
      </div>
    </div>
  </header>
  <main class="guide-wrap">
    <nav class="guide-trail" aria-label="${t('Breadcrumb','مسار التنقل')}">${crumbs.map(([name,url],i) =>
      i === crumbs.length-1 ? `<span aria-current="page">${mixed(name)}</span>` : `<a href="${url}">${esc(name)}</a><span aria-hidden="true">/</span>`).join('')}</nav>
    ${entry?.phrase ? pathsView.detail(entry) : entry ? detail() : form() + '\n    ' + pathsView.section(dict) + '\n    ' + (dict ? directory() : examples())}
  </main>
  <footer class="footer"><div class="guide-wrap guide-footer">
    <a href="${terms}">${dictionary}</a>
    <a href="${translator}">${translate}</a>
    <a href="/${lang}/mandarin/">${library}</a>
    <a href="/${lang}/watch/">${t('Chinese videos','فيديوهات الصينية')}</a>
    <a href="/tools.html?mode=review&amp;lang=${lang}">${t('My words','كلماتي')}</a>
    <a href="/tools.html?mode=${tool}&amp;lang=${lang}">${t('More study tools','المزيد من أدوات الدراسة')}</a>
    <a href="/privacy.html">${t('Privacy','الخصوصية')}</a>
  </div></footer>
</body>
</html>
`;
}

function build() {
  const files = new Map();
  for (const lang of langs) {
    for (const tool of ['dictionary','translate']) {
      for (const entry of tool === 'dictionary' ? [null,...entries] : [null]) {
        const file = route(lang,tool,entry).slice(1) + 'index.html';
        if (files.has(file)) throw Error('Duplicate tool URL ' + file);
        files.set(file,render(lang,tool,entry).replace(/^[ \t]+\n/gm,''));
      }
    }
  }
  return files;
}

if (require.main === module) {
  for (const [file,html] of build()) {
    fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});
    fs.writeFileSync(path.join(root,file),html);
  }
}
module.exports = {build, entries};
