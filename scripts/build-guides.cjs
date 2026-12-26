// Generate the public, script-independent reading views from the course catalog.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const notes = require('./mandarin-guides.cjs');
const tools = require('./build-tool-pages.cjs');
const watch = require('./build-watch.cjs');
const videoNotes = require('./watch-notes.cjs');
const feature = require('./search-links.json');
const root = path.join(__dirname, '..');
const origin = 'https://' + fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim();
const catalog = {};
for (const name of ['mandarin-data', 'journal-data']) {
  vm.runInNewContext(fs.readFileSync(path.join(root, name + '.js'), 'utf8'), {window:catalog});
}
const scenes = catalog.MANDARIN;
const langs = ['ar', 'en'];
const routes = ['/', ...['chinese','learn','mandarin','journal','quran','arabic','music','tools','products','services',
  'privacy','terms','refund'].map(name => '/' + name + '.html')];
const route = (lang, id) => `/${lang}/mandarin/${id ? notes[id].slug + '/' : ''}`;
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const mixed = value => escape(value).replace(/[\p{Script=Han}][\p{Script=Han}。，？！…]*/gu,
  text => `<bdi dir="ltr" lang="zh">${text}</bdi>`);

// A search signal can select an existing exercise, never supply public copy.
// Keep the labels and allowed URLs in the same editorial catalog as the lessons.
function practiceLinks(lang, target) {
  const t = (en, ar) => lang === 'ar' ? ar : en;
  const dictionary = `/${lang}/dictionary/`, translate = `/${lang}/translate/`;
  const links = new Map([
    [`/${lang}/watch/`,t('Watch a short lesson','شاهد درسًا قصيرًا')],
    [dictionary,t('Look up a word','ابحث عن كلمة')],
    [translate,t('Translate a phrase','ترجم عبارة')]
  ]);
  const anchor = ([href,label]) => `<a class="text-link" href="${href}">${mixed(label)}</a>`;
  let featured = '';
  if (target !== null && !/^\/(ar|en)\//.test(target)) throw new Error('Invalid exercise URL');
  if (target?.startsWith(`/${lang}/`)) {
    const choices = new Map([
      [dictionary,t('Look up 奶茶 and listen to the order','ابحث عن 奶茶 واستمع إلى الطلب')],
      [translate,t('Translate a café order into Chinese','ترجم طلبًا في المقهى إلى الصينية')]
    ]);
    for (const entry of tools.entries) {
      choices.set(dictionary + entry.slug + '/',t('Learn to use','تعلّم استخدام') + ' ' + entry.word + ' · ' + entry.meaning[lang]);
    }
    for (const [key,note] of Object.entries(videoNotes)) {
      if (key[0] === t('E','C')) choices.set(`/${lang}/watch/${key.toLowerCase()}/`,note[lang][0]);
    }
    if (!choices.has(target)) throw new Error('The selected exercise is not in this language catalog');
    links.delete(target);
    featured = `\n      <p><strong>${t('Try this exercise','جرّب هذا التمرين')}</strong> · ${anchor([target,choices.get(target)])}</p>`;
  }
  return '<p>' + [...links].map(anchor).join(' ·\n        ') + '</p>' + featured;
}

function render(lang, scene, target) {
  const ar = lang === 'ar';
  const t = (en, arabic) => ar ? arabic : en;
  const id = scene?.id;
  const other = t('ar', 'en');
  const here = route(lang, id);
  const hub = route(lang);
  const library = t('Everyday Mandarin', 'الصينية في الحياة اليومية');
  const [title, lead, tip] = id ? notes[id][lang] : [
    t('Six Mandarin conversations for beginners', 'ست محادثات صينية للمبتدئين'),
    t('Listen to a short exchange, follow the pinyin and try a different reply. Each conversation has four lines and a question you can answer by ear or by reading.',
      'استمع إلى أربع جمل قصيرة في كل محادثة، وتابع النطق بالحروف اللاتينية والترجمة العربية، ثم جرّب ما تعلّمته في موقف جديد.')
  ];
  const crumbs = [['tiktalk', '/'], [library, hub]];
  if (scene) crumbs.push([scene.title[lang], here]);
  const schema = { '@context':'https://schema.org', '@type':'BreadcrumbList',
    itemListElement:crumbs.map(([name, url], i) => ({'@type':'ListItem', position:i+1, name, item:origin+url})) };
  const art = key => `<div class="scene-art art-${key}" aria-hidden="true"></div>`;
  function directory() {
    return `<section class="guide-intro"><h1>${escape(title)}</h1><p>${escape(lead)}</p>
      ${practiceLinks(lang,target)}
    </section>
    <div class="guide-cards">${scenes.map((s, i) => `
      <a class="guide-card" href="${route(lang,s.id)}"><div class="scene-cover">${art(s.id)}</div>
        <span class="scene-meta">${String(i+1).padStart(2,'0')} · ${escape(s.title[lang])}</span>
        <h2>${escape(notes[s.id][lang][0])}</h2><span lang="zh" dir="ltr">${escape(s.lines[s.focus].zh)}</span>
      </a>`).join('')}
    </div>`;
  }
  function lesson() {
    const story = catalog.tiktalkStories.find(item => item.scene === id);
    const next = notes[id].next;
    const q = scene.quiz;
    const term = tools.entries.find(entry => entry.scene === id);
    const matching = Object.keys(videoNotes).filter(key => videoNotes[key].scene === id);
    const clip = matching.find(key => key.startsWith(ar ? 'C' : 'E')) || matching[0];
    const reader = `/mandarin.html?lesson=${id}&amp;lang=${lang}`;
    return `<section class="guide-hero">
      <div><h1>${escape(title)}</h1>
        <p>${mixed(lead)}</p>
        <a class="button button-primary" data-practice href="${reader}&amp;practice=listen">${t('Practice listening','تدرّب على الاستماع')}</a>
      </div>
      ${art(id)}
    </section>
    <div class="guide-layout">
      <section class="guide-lines">
        <h2>${t('Listen line by line','استمع جملةً جملة')}</h2>
        <p class="guide-caption">${t('Mandarin audio · Two synthetic voices','الصوت بالصينية · صوتان مولّدان آليًا')}</p>
        ${scene.lines.map((line, i) => `<div class="guide-line">
          <div><strong dir="ltr" lang="zh">${escape(line.zh)}</strong><span dir="ltr" lang="zh-Latn">${escape(line.pinyin)}</span><p>${escape(line[lang])}</p></div>
          <audio controls preload="none" aria-label="${escape(line[lang])}" src="/assets/audio/${id}-${i}.mp3?v=20261212-2"></audio>
        </div>`).join('\n        ')}
      </section>
      <div>
        <section class="guide-note"><h2>${t('In conversation','في سياق الحوار')}</h2>
          <p>${mixed(scene.note[lang])}</p><p>${mixed(tip)}</p>
          ${term ? `<p><a class="text-link" href="/${lang}/dictionary/${term.slug}/">${t('Word study','دراسة الكلمة')} · ${mixed(term.word)}</a></p>` : ''}
          ${clip ? `<a class="text-link" href="/${lang}/watch/${clip.toLowerCase()}/">${t('Video','فيديو')} · ${mixed(videoNotes[clip][lang][0])}</a>` : ''}
        </section>
        <section class="guide-quiz" data-answer="${q.correct}" data-retry="${t('Try again','حاول مرة أخرى')}" data-solved="${t('That’s right!','إجابة صحيحة!')}">
          <h2>${t('Your turn','دورك الآن')}</h2><p>${mixed(q.prompt[lang])}</p>
          <ol>${q.choices.map((zh,i) => `<li><span lang="zh" dir="ltr">${escape(zh)}</span><small lang="zh-Latn" dir="ltr">${escape(q.pinyin[i])}</small></li>`).join('')}</ol>
          <p role="status"></p>
          <details><summary>${t('Show the answer','اعرض الإجابة')}</summary>
            <p dir="ltr" lang="zh">${escape(q.choices[q.correct])}</p><p>${mixed(q.why[lang])}</p>
          </details>
        </section>
      </div>
    </div>
    <nav class="guide-related" aria-label="${t('Keep learning','تابع التعلّم')}">
      <a href="${reader}&amp;practice=speak" data-practice><span>${t('Speaking practice','تدريب المحادثة')}</span>${escape(scene.title[lang])}</a>
      <a href="/journal.html?story=${story.id}&amp;lang=${lang}"><span>${t('Read the story','اقرأ القصة')}</span>${escape(story[lang].title)}</a>
      <a href="${route(lang,next)}"><span>${t('Try another scene','موقف آخر')}</span>${escape(notes[next][lang][0])}</a>
    </nav>`;
  }
  return `<!doctype html>
<!-- Generated by scripts/build-guides.cjs. Edit the lesson sources. -->
<html lang="${lang}" dir="${t('ltr','rtl')}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} | tiktalk</title>
  <meta name="description" content="${escape(lead)}">
  <link rel="canonical" href="${origin+here}">
  ${langs.map(code=>`<link rel="alternate" hreflang="${code}" href="${origin+route(code,id)}">`).join('\n  ')}
  <meta property="og:site_name" content="tiktalk">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(lead)}">
  <meta property="og:url" content="${origin+here}">
  <meta property="og:image" content="${origin}/assets/scenes.webp">
  <link rel="icon" href="/logo.svg">
  <link rel="stylesheet" href="/styles.css?v=beta-1">
  <link rel="stylesheet" href="/beta.css?v=beta-1">
  <link rel="stylesheet" href="/guides.css?v=1">
  <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
  ${id ? '<script defer src="/guides.js?v=1"></script>\n  <script defer src="/learning-metrics.js?v=2"></script>' : ''}
</head>
<body data-guide="${id || 'library'}">
  <header class="site-header">
    <div class="guide-wrap guide-header">
      <a class="brand" href="/?lang=${lang}" dir="ltr" aria-label="tiktalk"><img src="/logo.svg" width="35" height="35" alt="">tiktalk</a>
      <a class="guide-language" lang="${other}" hreflang="${other}" href="${route(other,id)}">${t('العربية','English')}</a>
    </div>
  </header>
  <main class="guide-wrap">
    <nav class="guide-trail" aria-label="${t('Breadcrumb','مسار التنقل')}">${crumbs.map(([name,url],i) =>
      i === crumbs.length-1 ? `<span aria-current="page">${escape(name)}</span>` : `<a href="${url}">${escape(name)}</a><span aria-hidden="true">/</span>`).join('')}</nav>
    ${id ? lesson() : directory()}
  </main>
  <footer class="footer"><div class="guide-wrap guide-footer">
    <a href="${hub}">${library}</a><a href="/${lang}/watch/">${t('Chinese videos','فيديوهات الصينية')}</a>
    <a href="/${lang}/dictionary/">${t('Dictionary','القاموس')}</a>
    <a href="/${lang}/translate/">${t('Translator','الترجمة')}</a>
    <a href="/privacy.html">${t('Privacy','الخصوصية')}</a>
  </div></footer>
</body>
</html>
`;
}

function build(libraries = [tools.build(), watch.build()], target = feature.target) {
  const files = new Map();
  const locations = [...routes];
  for (const lang of langs) {
    for (const scene of [null, ...scenes]) {
      const url = route(lang,scene?.id);
      if (locations.includes(url)) throw new Error('Duplicate guide URL ' + url);
      locations.push(url);
      files.set(url.slice(1)+'index.html', render(lang,scene,target).replace(/^[ \t]+\n/gm,''));
    }
  }
  for (const library of libraries) {
    for (const file of library.keys()) {
      if (!file.endsWith('/index.html')) continue;
      const url = '/' + file.slice(0,-'index.html'.length);
      if (locations.includes(url)) throw new Error('Duplicate library URL ' + url);
      locations.push(url);
    }
  }
  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${locations.map(url=>`  <url><loc>${origin+url}</loc></url>`).join('\n')}
</urlset>
`);
  return files;
}
if (require.main === module) {
  // Rebuild all three libraries and both sitemaps together.
  const libraries = [tools.build(), watch.build()];
  const all = [...libraries, build(libraries)];
  for (const [file, html] of all.flatMap(files => [...files])) {
    fs.mkdirSync(path.dirname(path.join(root,file)), {recursive:true});
    fs.writeFileSync(path.join(root,file), html);
  }
}
module.exports = {build};
