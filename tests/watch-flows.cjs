const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {JSDOM} = require('jsdom');
const {build} = require('../scripts/build-watch.cjs');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const origin = 'https://' + read('CNAME').trim();
const source = {};
vm.runInNewContext(read('chinese-data.js'),{window:source});
vm.runInNewContext(read('english-mandarin.js'),{window:source});
const clips = [...source.CHINESE_CLIPS, ...source.ENGLISH_MANDARIN];
const output = build();
const pages = [...output.keys()].filter(file => file.endsWith('index.html'));
const xml = new JSDOM(read('video-sitemap.xml'), {contentType:'application/xml'});
const entries = new Map();
for (const url of xml.window.document.querySelectorAll('url')) {
  const fields = Object.fromEntries([...url.lastElementChild.children].map(el => [el.localName,el.textContent]));
  entries.set(url.querySelector('loc').textContent,fields);
}

test('watch pages, video sitemap and native subtitles stay in sync with the Chinese catalog', () => {
  assert.equal(pages.length,2*(clips.length+1));
  assert.equal([...output.keys()].filter(name => name.endsWith('.vtt')).length,clips.length*3);
  for (const [file,expected] of output) assert.ok(read(file) === expected, 'Run node scripts/build-watch.cjs for '+file);
  assert.equal(xml.window.document.querySelectorAll('url').length,2*clips.length);
  assert.equal(entries.size,2*clips.length);
  assert.equal(xml.window.document.getElementsByTagNameNS('http://www.google.com/schemas/sitemap-video/1.1','video').length,entries.size);
  xml.window.close();
});

test('one visible native video per lesson, stable URLs, matching alternates and no directory video markup', () => {
  const titles = new Set();
  const descriptions = new Set();
  const names = new Set();
  for (const file of pages) {
    const url = origin+'/'+file.replace('index.html','');
    const {window:w} = new JSDOM(read(file),{url});
    const d = w.document;
    const lang = file.split('/')[0];
    assert.equal(d.documentElement.lang,lang);
    assert.equal(d.documentElement.dir,lang === 'ar'?'rtl':'ltr');
    assert.equal(d.querySelector('link[rel=canonical]').href,url);
    assert.equal(d.querySelectorAll('h1').length,1);
    assert.ok(d.title.includes(d.querySelector('h1').textContent));
    titles.add(d.title);
    descriptions.add(d.querySelector('meta[name=description]').content);
    for (const code of ['ar','en']) {
      assert.equal(d.querySelector('link[hreflang='+code+']').href,url.replace('/'+lang+'/','/'+code+'/'));
    }
    assert.equal(d.querySelector('.watch-language').href,url.replace('/'+lang+'/',lang==='ar'?'/en/':'/ar/'));
    for (const el of d.querySelectorAll('[href],[src]')) {
      const u = new URL(el.getAttribute('href') || el.getAttribute('src'),url);
      if (u.origin !== origin) {
        assert.equal(u.origin,'https://www.tiktok.com');
        continue;
      }
      const fileName = u.pathname.endsWith('/') ? u.pathname+'index.html' : u.pathname;
      assert.ok(fs.existsSync(path.join(root,fileName)),u.href);
    }
    const schema = [...d.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent));
    assert.equal(schema.find(s => s['@type']==='BreadcrumbList').itemListElement.at(-1).item,url);
    const video = schema.find(s => s['@type']==='VideoObject');
    const item = d.querySelector('[data-clip]');
    if (!item) {
      assert.equal(d.querySelector('video'),null);
      assert.equal(video,undefined);
      assert.equal(entries.has(url),false);
      const groups = [...d.querySelectorAll('.watch-course')];
      assert.deepEqual(groups.map(group => group.id),['teach-'+lang, lang==='en'?'teach-ar':'teach-en']);
      for (const group of groups) {
        const records = group.id==='teach-en' ? source.ENGLISH_MANDARIN : source.CHINESE_CLIPS;
        assert.deepEqual([...group.querySelectorAll('.watch-card')].map(a => a.href),
          Array.from(records,c => url+c.id.toLowerCase()+'/'));
      }
      const cards = new Set([...d.querySelectorAll('.watch-card')].map(a => a.href));
      assert.equal(cards.size, clips.length);
      for (const href of cards) assert.ok(entries.has(href));
    } else {
      const c = clips.find(clip => clip.id === item.dataset.clip);
      const teach = c.id.startsWith('E') ? 'en' : 'ar';
      assert.equal(item.dataset.teach, teach);
      assert.deepEqual(video.inLanguage,[teach,'zh']);
      assert.equal(d.querySelector('.watch-course-link').href,origin+'/'+lang+'/watch/#teach-'+teach);
      names.add(video.name);
      const map = entries.get(url);
      assert.ok(map);
      assert.equal(video.url,url);
      assert.equal(video.name,d.querySelector('h1').textContent);
      assert.equal(video.description,d.querySelector('meta[name=description]').content);
      assert.equal(video.uploadDate,d.querySelector('time').dateTime);
      assert.equal(video.creator.name,c.creator);
      assert.equal(video.isBasedOn,c.sourceUrl);
      assert.equal(d.querySelector('a[rel=external]').href,c.sourceUrl);
      assert.equal(map.title,video.name);
      assert.equal(map.description,video.description);
      assert.equal(map.publication_date,video.uploadDate);
      assert.equal(Number(map.duration),Math.round(c.seconds));
      assert.equal(video.duration,'PT'+Number(c.seconds.toFixed(3))+'S');
      assert.equal(d.querySelectorAll('video').length,1);
      const player = item.querySelector('video[controls][playsinline][src][poster]');
      assert.ok(!player.closest('[hidden]') && !player.autoplay);
      assert.equal(player.preload,'metadata');
      assert.equal(player.src,origin+'/assets/chinese/'+c.id+'.mp4');
      assert.equal(player.poster,origin+'/assets/chinese/'+c.id+'.jpg');
      assert.equal(map.content_loc,player.src);
      assert.equal(video.contentUrl,player.src);
      assert.equal(map.thumbnail_loc,player.poster);
      assert.equal(video.thumbnailUrl,player.poster);
      assert.equal(d.querySelector('[data-practice]').href,origin+'/chinese.html?lang='+lang+'&teach='+teach+'#'+c.id);
      if (c.id==='C02' || c.id==='E02') {
        for (const route of ['mandarin/asking-prices','dictionary/duoshao-qian']) {
          assert.ok(d.querySelector('a[href="/'+lang+'/'+route+'/"]'));
        }
      }
      const links = [...d.querySelectorAll('.watch-cues a')];
      assert.equal(links.length,c.cues.length);
      for (const [i, link] of links.entries()) {
        const cue = c.cues[i];
        assert.equal(link.href,url+'?t='+cue[0]);
        assert.equal(Number(link.dataset.end),cue[1]);
        assert.equal(link.querySelector('strong').textContent,cue[2]);
        assert.equal(link.lastElementChild.textContent,cue[lang==='ar'?4:3]);
      }
      assert.equal(player.querySelectorAll('track[default]').length,1);
      assert.equal(player.querySelector('track[default]').srclang,lang);
      for (const [code,index] of [['zh',2],['en',3],['ar',4]]) {
        const track = player.querySelector('track[srclang='+code+']');
        const content = read(new URL(track.src).pathname);
        const blocks = content.trim().split('\n\n');
        assert.equal(blocks.shift(),'WEBVTT');
        assert.equal(blocks.length,c.cues.length);
        const stamp = sec => new Date(Math.round(sec*1000)).toISOString().slice(11,23);
        for (const [i,block] of blocks.entries()) {
          const cue = c.cues[i];
          const [times,subtitle] = block.split('\n');
          assert.equal(times,stamp(cue[0])+' --> '+stamp(cue[1]));
          assert.equal(subtitle,cue[index]);
        }
      }
      if (c.seconds < 30) assert.equal(video.hasPart,undefined);
      else {
        assert.ok(video.hasPart.length >= 2);
        let last = -1;
        for (const moment of video.hasPart) {
          assert.equal(moment['@type'],'Clip');
          assert.ok(Number.isInteger(moment.startOffset) && Number.isInteger(moment.endOffset));
          assert.ok(moment.startOffset >= last && moment.endOffset > moment.startOffset && moment.endOffset <= c.seconds);
          last = moment.endOffset;
          assert.equal(moment.url, url+'?t='+moment.startOffset);
          const line = links.find(a => Math.round(Number(a.dataset.seek))===moment.startOffset &&
            a.lastElementChild.textContent===moment.name);
          assert.ok(line, 'Every search moment must match a visible, precisely timed caption');
          assert.equal(Math.min(Math.round(Number(line.dataset.end)),Math.floor(c.seconds)),moment.endOffset);
        }
      }
    }
    w.close();
  }
  assert.equal(titles.size,pages.length);
  assert.equal(descriptions.size,pages.length);
  assert.equal(names.size,2*clips.length);
});

test('poster dimensions and movie durations match the published assets without decoding video', () => {
  function header(file) {
    const buffer = Buffer.alloc(8192);
    const fd = fs.openSync(path.join(root,'assets/chinese',file),'r');
    try { fs.readSync(fd, buffer); } finally { fs.closeSync(fd); }
    return buffer;
  }
  for (const clip of clips) {
    const jpg = header(clip.id+'.jpg');
    const frame = jpg.indexOf(Buffer.from([0xff,0xc0]));
    assert.ok(frame > 0 && jpg.readUInt16BE(frame+7) >= 160 && jpg.readUInt16BE(frame+5) >= 90);
    const mp4 = header(clip.id+'.mp4');
    const box = mp4.indexOf('mvhd');
    assert.ok(box > 0 && mp4[box+4] === 0,'Expected fast-start MP4 v0 in '+clip.id);
    const duration = mp4.readUInt32BE(box+20) / mp4.readUInt32BE(box+16);
    assert.ok(Math.abs(duration-clip.seconds)<0.01,clip.id);
  }
});

test('an Arabic dialogue deep link survives incomplete metadata and an ignored initial seek', t => {
  const url = origin+'/ar/watch/c02/?t=7.23';
  const {window:w} = new JSDOM(read('ar/watch/c02/index.html'),{url,runScripts:'outside-only'});
  t.after(() => w.close());
  const d = w.document;
  const player = d.querySelector('video');
  let duration = NaN, time = 0, attempts = 0;
  Object.defineProperties(player,{
    readyState:{value:1},
    duration:{get:() => duration},
    currentTime:{get:() => time, set(value) {
      attempts++;
      if (attempts === 1) throw new w.DOMException('not ready','InvalidStateError');
      if (attempts >= 3) time = value;
    }}
  });
  const emit = name => player.dispatchEvent(new w.Event(name));
  w.eval(read('watch.js'));
  assert.equal(d.querySelector('.watch-language').href,origin+'/en/watch/c02/?t=7.23');
  emit('loadedmetadata');
  assert.equal(attempts,0);
  duration = 45.7;
  emit('durationchange');
  emit('loadeddata');
  assert.equal(time,0);
  emit('canplay');
  assert.equal(time,7.23);
  assert.equal(d.querySelector('.watch-cues [aria-current]').dataset.seek,'7.23');
  assert.equal(player.paused,true);
  time = 25;
  emit('play');
  emit('canplay');
  assert.equal(time,25);
  assert.equal(attempts,3);
});

test('seek handles direct visits, delayed metadata, cue clicks, language changes and malformed times', t => {
  for (const [query,expected] of [['17.06',17.06],['-1',0],['no',0],['999',0]]) {
    const url = origin+'/ar/watch/c02/?t='+query;
    const {window:w} = new JSDOM(read('ar/watch/c02/index.html'),{url,runScripts:'outside-only'});
    t.after(() => w.close());
    const d = w.document;
    const player = d.querySelector('video');
    const actions = [];
    d.addEventListener('tiktalk:watch',e => actions.push(e.detail));
    let plays = 0;
    player.play = async () => { plays++; player.dispatchEvent(new w.Event('playing')); };
    w.eval(read('watch.js'));
    assert.equal(player.currentTime,0);
    assert.equal(d.querySelector('.watch-language').search,expected ? '?t=17.06' : '');
    Object.defineProperties(player,{duration:{value:45.7},readyState:{value:1}});
    player.dispatchEvent(new w.Event('loadedmetadata'));
    assert.equal(player.currentTime,expected);
    assert.equal(plays,0);
    const row = d.querySelector('.watch-cues a[data-seek="24.95"]');
    row.click();
    assert.equal(player.currentTime,24.95);
    assert.equal(row.getAttribute('aria-current'),'time');
    assert.equal(w.location.search,'?t=24.95');
    assert.equal(d.querySelector('.watch-language').href,origin+'/en/watch/c02/?t=24.95');
    player.currentTime = 30;
    player.dispatchEvent(new w.Event('timeupdate'));
    assert.equal(d.querySelector('.watch-cues [aria-current]').dataset.seek,'29.01');
    d.querySelector('.watch-actions [data-seek]').click();
    assert.equal(player.currentTime,18.05);
    assert.equal(plays,2);
    assert.equal(actions.length,1);
    assert.equal(actions[0].clip,'C02');
    assert.equal(actions[0].action,'video_started');
    assert.equal(w.localStorage.length,0);
  }
});
