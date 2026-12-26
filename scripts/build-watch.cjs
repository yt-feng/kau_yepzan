// Generate localized, stand-alone lessons, subtitle tracks and a video sitemap.
const fs = require('node:fs');
const path = require('node:path');
const notes = require('./watch-notes.cjs');
const guides = require('./mandarin-guides.cjs');
const {courses, clips} = require('./watch-catalog.cjs');
const {entries} = require('./build-tool-pages.cjs');
const root = path.resolve(__dirname, '..');
const origin = 'https://' + fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim();
const languages = ['ar', 'en'];
const tracks = {zh: [2,'中文'], en: [3,'English'], ar: [4,'العربية']};
const route = (lang, id) => `/${lang}/watch/${id ? id.toLowerCase()+'/' : ''}`;
const asset = (id, ext) => `/assets/chinese/${id}.${ext}`;
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const mixed = value => escape(value).replace(/\p{Script=Han}[\p{Script=Han}，。？！]*/gu,
  text => `<bdi dir="ltr" lang="zh">${text}</bdi>`);
const json = value => `<script type="application/ld+json">${JSON.stringify(value).replaceAll('<','\\u003c')}</script>`;
// First publication of each course edition on tiktalk.ac, using GitHub Pages'
// successful deployment statuses. Arabic 219fd33, deployment 8854023563.
// https://github.com/yt-feng/kau_yepzan/actions/runs/51879909776
// English df3701f, deployment 8855400647.
// https://github.com/yt-feng/kau_yepzan/actions/runs/51892023701
// The dates of the source posts on TikTok aren't known and aren't asserted.
const released = {
  '2026-12-26T01:50:46Z': 'C01 C02 C03 C04 C05 C06 C07 C08 C09 C10 C11 C12 C13 C14 C15 C16 C17 C18 C19 C20',
  '2026-12-26T03:44:13Z': 'E01 E02 E03 E04 E05 E06 E07 E08 E09 E10 E11 E12 E13 E14 E15 E16 E17 E18 E19 E20'
};
const published = Object.fromEntries(Object.entries(released).flatMap(([date, ids]) =>
  ids.split(' ').map(id => [id, date])));

function validate(clip) {
  const {id, creator, sourceUrl, seconds, cues, start, end} = clip;
  const note = notes[id];
  const check = (ok, message) => { if (!ok) throw new Error(id + ' — ' + message); };
  check((clip.teach === 'ar' ? /^C\d\d$/ : /^E\d\d$/).test(id) && note && Date.parse(published[id]), 'Missing lesson or publication evidence');
  check(note.next !== id && courses[clip.teach].some(c => c.id === note.next), 'Broken next lesson');
  check(!note.scene || guides[note.scene], 'Unknown conversation');
  check(/^https:\/\/www\.tiktok\.com\/@[\w.]+\/video\/\d+$/.test(sourceUrl)
    && new URL(sourceUrl).pathname.split('/')[1] === creator, 'Invalid attribution');
  check(Number.isFinite(seconds) && 0 <= start && start < end && end <= seconds, 'Invalid target timing');
  check([clip.zh, clip.pinyin, clip.ar, clip.en, ...note.en, ...note.ar].every(v => v.trim()), 'Incomplete copy');
  let prev = 0;
  for (const [from,to,...lines] of cues) {
    check(from === prev && from < to && to <= seconds && lines.length === 3 &&
      lines.every(line => line.trim() && !/[\r\n]/.test(line)), 'Check subtitles at ' + from);
    prev = to;
  }
  check(prev === seconds, 'Incomplete subtitles');
  // Google Search requires a video of at least 30s to declare key moments.
  let lastMoment = -1;
  for (const moment of note.moments || []) {
    check(seconds >= 30 && moment > lastMoment && cues.some(c => c[0] === moment), 'Invalid key moment');
    lastMoment = moment;
  }
  for (const ext of ['jpg','mp4']) check(fs.statSync(path.join(root, asset(id,ext))).size, 'Missing ' + ext);
}

const clock = seconds => new Date(Math.round(seconds*1000)).toISOString().slice(11,23);
const label = seconds => clock(seconds).slice(3,8);
function vtt(clip, lang) {
  return 'WEBVTT\n\n' + clip.cues.map(c =>
    `${clock(c[0])} --> ${clock(c[1])}\n${escape(c[tracks[lang][0]])}\n`).join('\n');
}

function videoObject(clip, lang) {
  const {id,seconds,creator,sourceUrl,cues} = clip;
  const [name,description] = notes[id][lang];
  const url = origin + route(lang,id);
  const video = {
    '@context':'https://schema.org', '@type':'VideoObject',
    name, description, url, mainEntityOfPage:url,
    thumbnailUrl:origin + asset(id,'jpg'), contentUrl:origin + asset(id,'mp4'),
    encodingFormat:'video/mp4', duration:`PT${Number(seconds.toFixed(3))}S`, uploadDate:published[id],
    inLanguage:[clip.teach,'zh'], captionLanguage:Object.keys(tracks),
    creator:{'@type':'Person', name:creator, url:sourceUrl.split('/video/')[0]},
    isBasedOn:sourceUrl
  };
  if (notes[id].moments) {
    // Google's Clip parser requires integer seconds. Never round the actual
    // caption or player cue. Use the same precision in the indexed deep link.
    video.hasPart = notes[id].moments.map((time, i, times) => {
      const cue = cues.find(c => c[0] === time);
      const startOffset = Math.round(time);
      const endOffset = Math.min(Math.round(cue[1]), Math.floor(seconds));
      if (endOffset <= startOffset || (i && startOffset <= Math.round(times[i-1]))) {
        throw new Error(id + ' — indistinct key moments at whole-second resolution');
      }
      return {'@type':'Clip', name:cue[tracks[lang][0]], startOffset, endOffset,
        url:`${url}?t=${startOffset}`};
    });
  }
  return video;
}

function render(lang, clip, video) {
  const t = (en, ar) => lang === 'ar' ? ar : en;
  const other = t('ar','en');
  const courseTitle = {en:t('Explained in English','بشرح إنجليزي'),ar:t('Explained in Arabic','بشرح عربي')};
  const id = clip?.id;
  const here = route(lang,id);
  const hub = route(lang);
  const library = t('Mandarin videos','فيديوهات الصينية');
  const [title, lead] = clip ? notes[id][lang] : [
    t('Short Mandarin video lessons','دروس فيديو قصيرة لتعلّم الصينية'),
    t('Choose English or Arabic explanations. Follow the Chinese text and timed subtitles, then select a line to hear it again.',
      'اختر الشرح بالعربية أو الإنجليزية. تابع النص الصيني والترجمة المتزامنة واختر أي جملة لتسمعها من جديد.')
  ];
  const crumbs = [['tiktalk', '/'], [library, hub]];
  if (clip) crumbs.push([clip.zh, here]);
  const trail = {'@context':'https://schema.org','@type':'BreadcrumbList',
    itemListElement:crumbs.map(([name,url], i) => ({'@type':'ListItem', position:i+1, name, item:origin+url}))};
  const practice = `/chinese.html?lang=${lang}&amp;teach=${clip?.teach || lang}`;
  function directory() {
    const order = [lang,other];
    return `<section class="watch-intro"><h1>${title}</h1><p>${lead}</p>
      <nav aria-label="${t('Teaching language','لغة الشرح')}">${order.map(code =>
        `<a href="#teach-${code}">${courseTitle[code]}</a>`).join('')}</nav>
    </section>
    ${order.map(code => `<section class="watch-course" id="teach-${code}">
    <h2>${courseTitle[code]}</h2>
    <div class="watch-grid">${courses[code].map((c,i) => `
      <a class="watch-card" href="${route(lang,c.id)}">
        <div><img src="${asset(c.id,'jpg')}" width="360" height="640" alt=""${i>=4||code!==lang?' loading="lazy"':''}><span dir="ltr">${label(Math.round(c.seconds))}</span></div>
        <strong lang="zh" dir="ltr">${escape(c.zh)}</strong>
        <h3>${mixed(notes[c.id][lang][0])}</h3>
      </a>`).join('')}
    </div></section>`).join('\n    ')}`;
  }
  function lesson() {
    const {scene,next} = notes[id];
    const related = entries.filter(e => e.videos.some(v => v.id === id));
    const term = related.find(e => !e.phrase);
    const spoken = related.filter(e=>e.phrase);
    const guide = guides[scene];
    const date = video.uploadDate.slice(0,10);
    const link = sec => here+'?t='+sec;
    return `<article class="watch-lesson" data-clip="${id}" data-teach="${clip.teach}">
      <div class="watch-player">
        <video src="${asset(id,'mp4')}" poster="${asset(id,'jpg')}" controls playsinline preload="metadata" width="360" height="640" aria-label="${escape(title)}" dir="ltr">
          ${Object.entries(tracks).map(([code,[,name]]) =>
            `<track kind="subtitles" src="${asset(id,code+'.vtt')}" srclang="${code}" label="${name}"${code===lang?' default':''}>`).join('\n          ')}
          <a href="${asset(id,'mp4')}">${t('Open the video','افتح الفيديو')}</a>
        </video>
        <p>${t('Original video by','الفيديو الأصلي من')} <a rel="external" href="${escape(clip.sourceUrl)}" dir="ltr">${escape(clip.creator)}</a></p>
        <small>${t('Published on tiktalk','نُشر على tiktalk')} <time datetime="${video.uploadDate}" dir="ltr">${date}</time></small>
      </div>
      <div class="watch-text">
        <a class="watch-course-link" href="${hub}#teach-${clip.teach}">${courseTitle[clip.teach]}</a>
        <h1>${mixed(title)}</h1>
        <div class="watch-phrase">
          <strong lang="zh" dir="ltr">${escape(clip.zh)}</strong>
          <span dir="ltr" lang="zh-Latn">${escape(clip.pinyin)}</span>
          <span>${escape(clip[lang])}</span>
        </div>
        <p>${mixed(lead)}</p>
        <div class="watch-actions">
          <a class="button button-primary" data-seek="${clip.start}" href="${link(clip.start)}">${t('Hear the phrase','استمع إلى العبارة')} <bdi dir="ltr">${label(clip.start)}</bdi></a>
          <a data-practice href="${practice}#${id}">${t('Practice this clip','تدرّب على هذا المقطع')}</a>
          ${term ? `<a href="/${lang}/dictionary/${term.slug}/">${t('Look up','معنى')} <bdi lang="zh" dir="ltr">${escape(term.word)}</bdi></a>
          <a href="/${lang}/translate/#example-${term.slug}">${t('See a translated sentence','مثال مع الترجمة')}</a>` : ''}
        </div>
        <section>
          <h2>${t('Follow the subtitles','تابع الترجمة')}</h2>
          <p>${t('Choose a line to replay it. Switch languages in the subtitle menu.',
            'اختر سطرًا لتسمعه من جديد. غيّر اللغة من قائمة الترجمة في الفيديو.')}</p>
          <ol class="watch-cues">${clip.cues.map(c => `
            <li><a data-seek="${c[0]}" data-end="${c[1]}" href="${link(c[0])}">
              <span dir="ltr">${label(c[0])}</span>
              <strong lang="zh" dir="ltr">${escape(c[2])}</strong>
              <span lang="${lang}">${mixed(c[tracks[lang][0]])}</span>
            </a></li>`).join('')}
          </ol>
        </section>
        ${spoken.length ? `<section class="watch-terms">
          <h2>${t('Use the phrases','استعمل العبارات في حوار')}</h2>
          ${spoken.map(e=>`<div class="watch-actions">
            <a href="/${lang}/dictionary/${e.slug}/"><bdi lang="zh" dir="ltr">${escape(e.word)}</bdi> · ${escape(e.meaning[lang])}</a>
            <a href="/${lang}/translate/#example-${e.slug}">${escape(e.situation[lang])}</a>
          </div>`).join('')}
        </section>` : ''}
      </div>
    </article>
    <nav class="watch-next" aria-label="${t('Keep learning','تابع التعلّم')}">
      <a href="${route(lang,next)}"><span>${t('Next video','الفيديو التالي')}</span>${mixed(notes[next][lang][0])}</a>
      ${guide ? `<a href="/${lang}/mandarin/${guide.slug}/"><span>${t('Try a conversation','تدرّب على حوار')}</span>${escape(guide[lang][0])}</a>`
        : `<a href="/${lang}/mandarin/"><span>${t('Try a conversation','تدرّب على حوار')}</span>${t('Everyday Mandarin','الصينية في الحياة اليومية')}</a>`}
    </nav>`;
  }
  return `<!doctype html>
<!-- Generated by scripts/build-watch.cjs from the Chinese course and watch notes. -->
<html lang="${lang}" dir="${t('ltr','rtl')}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)}${clip ? ' · '+escape(clip.zh) : ''} | tiktalk</title>
  <meta name="description" content="${escape(lead)}">
  <link rel="canonical" href="${origin+here}">
  ${languages.map(code => `<link rel="alternate" hreflang="${code}" href="${origin+route(code,id)}">`).join('\n  ')}
  <meta property="og:site_name" content="tiktalk">
  <meta property="og:type" content="${clip ? 'video.other':'website'}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(lead)}">
  <meta property="og:url" content="${origin+here}">
  <meta property="og:image" content="${video?.thumbnailUrl || origin+asset(courses[lang][0].id,'jpg')}">
  ${video ? `<meta property="og:video" content="${video.contentUrl}">\n  <meta property="og:video:type" content="video/mp4">` : ''}
  <link rel="icon" href="/logo.svg">
  <link rel="stylesheet" href="/styles.css?v=beta-1">
  <link rel="stylesheet" href="/beta.css?v=beta-1">
  <link rel="stylesheet" href="/watch.css?v=1">
  ${video ? json(video)+'\n  <script defer fetchpriority="high" src="/watch.js?v=2"></script>\n  <script defer src="/learning-metrics.js?v=1"></script>' : ''}
  ${json(trail)}
</head>
<body>
  <header class="site-header">
    <div class="watch-wrap watch-header">
      <a class="brand" href="/?lang=${lang}" dir="ltr" aria-label="tiktalk"><img src="/logo.svg" width="35" height="35" alt="">tiktalk</a>
      <a class="watch-language" lang="${other}" hreflang="${other}" href="${route(other,id)}">${t('العربية','English')}</a>
    </div>
  </header>
  <main class="watch-wrap">
    <nav class="watch-trail" aria-label="${t('Breadcrumb','مسار التنقل')}">${crumbs.map(([name,url],i) =>
      i === crumbs.length-1 ? `<span aria-current="page"${clip?' lang="zh" dir="ltr"':''}>${escape(name)}</span>` :
        `<a href="${url}">${escape(name)}</a><span aria-hidden="true">/</span>`).join('')}</nav>
    ${clip ? lesson() : directory()}
  </main>
  <footer class="footer"><div class="watch-wrap watch-footer">
    <a href="${hub}">${library}</a>
    <a href="${practice}">${t('Practice Chinese','تدرّب على الصينية')}</a>
    <a href="/${lang}/dictionary/">${t('Dictionary','القاموس')}</a>
    <a href="/${lang}/translate/">${t('Translator','الترجمة')}</a>
    <a href="/privacy.html">${t('Privacy','الخصوصية')}</a>
  </div></footer>
</body>
</html>
`.replace(/^[ \t]+\n/gm,'');
}

function videoMap(videos) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${videos.map(v => `  <url>
    <loc>${v.url}</loc>
    <video:video>
      <video:thumbnail_loc>${v.thumbnailUrl}</video:thumbnail_loc>
      <video:title>${escape(v.name)}</video:title>
      <video:description>${escape(v.description)}</video:description>
      <video:content_loc>${v.contentUrl}</video:content_loc>
      <video:duration>${Math.round(Number(v.duration.slice(2,-1)))}</video:duration>
      <video:publication_date>${v.uploadDate}</video:publication_date>
    </video:video>
  </url>`).join('\n')}
</urlset>
`;
}

function build() {
  const files = new Map();
  const videos = [];
  for (const clip of clips) {
    validate(clip);
    for (const lang of Object.keys(tracks)) {
      files.set(asset(clip.id,lang+'.vtt').slice(1),vtt(clip,lang));
    }
  }
  for (const lang of languages) {
    files.set(route(lang).slice(1)+'index.html',render(lang));
    for (const clip of clips) {
      const video = videoObject(clip,lang);
      const file = route(lang,clip.id).slice(1)+'index.html';
      if (files.has(file)) throw new Error('Duplicate watch page ' + file);
      files.set(file, render(lang,clip,video));
      videos.push(video);
    }
  }
  files.set('video-sitemap.xml',videoMap(videos));
  return files;
}
if (require.main === module) {
  for (const [file,content] of build()) {
    const absolute = path.join(root,file);
    fs.mkdirSync(path.dirname(absolute), {recursive:true});
    fs.writeFileSync(absolute, content);
  }
}
module.exports = {build};
