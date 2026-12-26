const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const {build} = require('../scripts/build-guides.cjs');
const root = path.resolve(__dirname, '..');
const base = 'https://' + fs.readFileSync(path.join(root,'CNAME'),'utf8').trim();
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const fileFor = url => url.pathname.endsWith('/') ? url.pathname+'index.html' : url.pathname;
const output = build();
const pages = [...output.keys()].filter(file=>file.endsWith('.html'));

test('all published guides and sitemap match their current lesson sources', () => {
  assert.equal(pages.length,14);
  for (const [file,expected] of output) assert.ok(read(file) === expected, 'Run node scripts/build-guides.cjs for ' + file);
  const xml = new JSDOM(read('sitemap.xml'), {contentType:'application/xml'});
  const namespace = 'http://www.sitemaps.org/schemas/sitemap/0.9';
  const video = new JSDOM(read('video-sitemap.xml'), {contentType:'application/xml'});
  for(const map of [xml,video]){
    const root = map.window.document.documentElement;
    assert.equal(root.namespaceURI,namespace);
    assert.equal(root.localName,'urlset');
    assert.ok(root.children.length > 0);
    for(const row of root.children){
      assert.equal(row.namespaceURI,namespace);
      assert.equal(row.getElementsByTagNameNS(namespace,'loc').length,1);
    }
  }
  video.window.close();
  const locations = Array.from(xml.window.document.querySelectorAll('loc'), el=>el.textContent);
  assert.equal(new Set(locations).size,locations.length);
  assert.ok(locations.includes(base+'/arabic.html'));
  assert.ok(read('index.html').includes('href="/arabic.html"'));
  for (const url of locations) {
    const u = new URL(url);
    assert.equal(u.origin,base);
    assert.equal(u.search+u.hash,'');
    assert.doesNotMatch(u.pathname,/^\/(?:order(?:-success)?|checkout)\.html$/);
    const html = read(fileFor(u));
    assert.doesNotMatch(html,/name="robots" content="noindex/);
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),[url],url);
  }
  assert.ok(read('robots.txt').includes('Sitemap: '+base+'/sitemap.xml'));
  assert.ok(read('robots.txt').includes('Sitemap: '+base+'/video-sitemap.xml'));
  for(const lang of ['ar','en']){
    for(const section of ['mandarin','dictionary','translate','watch']){
      const folder = lang+'/'+section+'/';
      const urls = ['', ...fs.readdirSync(path.join(root,folder),{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name+'/')];
      for(const tail of urls) assert.ok(locations.includes(base+'/'+folder+tail),folder+tail);
      if(section==='mandarin') continue;
      for(const shell of ['index.html','tools.html','chinese.html']) assert.ok(read(shell).includes('href="/'+folder+'"'),shell);
    }
  }
  for (const file of pages) assert.ok(locations.includes(base+'/'+file.replace('index.html','')));
  xml.window.close();
});

test('static pages have readable pairs, working links, matching crumbs and distinct titles', () => {
  const titles = new Set();
  for (const file of pages) {
    const url = base+'/'+file.replace('index.html','');
    const dom = new JSDOM(read(file),{url});
    const d = dom.window.document;
    const lang = d.documentElement.lang;
    assert.equal(d.documentElement.dir,lang==='ar'?'rtl':'ltr');
    assert.equal(d.querySelector('link[rel="canonical"]').href,url);
    assert.equal(d.querySelectorAll('link[hreflang]').length,2);
    for (const locale of ['ar','en']) {
      const alt = d.querySelector(`link[hreflang="${locale}"]`);
      assert.equal(alt.href, url.replace('/'+lang+'/', '/'+locale+'/'));
    }
    assert.equal(d.querySelector('.guide-language').href,d.querySelector(`link[hreflang="${lang==='ar'?'en':'ar'}"]`).href);
    assert.equal(d.querySelectorAll('h1').length,1);
    assert.equal(d.title, d.querySelector('h1').textContent+' | tiktalk');
    titles.add(d.title);
    const crumbs = JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent).itemListElement;
    assert.equal(crumbs.at(-1).item, url);
    assert.deepEqual(crumbs.map(c=>c.name), Array.from(d.querySelectorAll('.guide-trail a,.guide-trail [aria-current]'),e=>e.textContent));
    for (const node of d.querySelectorAll('a[href],audio[src],link[href],script[src]')) {
      const u = new URL(node.href || node.src);
      assert.equal(u.origin,base);
      assert.ok(fs.existsSync(path.join(root,fileFor(u))), u.href);
    }
    if (d.body.dataset.guide==='library') {
      assert.ok(read('index.html').includes('href="/'+lang+'/mandarin/"'));
      assert.equal(new Set(Array.from(d.querySelectorAll('.guide-card'),a=>a.href)).size,6);
    } else {
      assert.equal(d.querySelectorAll('audio[controls]').length,4);
      assert.equal(d.querySelectorAll('[lang="zh-Latn"]').length,7);
      assert.equal(d.querySelector('details [lang="zh"]').textContent,d.querySelectorAll('.guide-quiz li span')[d.querySelector('.guide-quiz').dataset.answer].textContent);
      for(const a of d.querySelectorAll('[data-practice]')) {
        const target = new URL(a.href);
        assert.equal(target.searchParams.get('lesson'), d.body.dataset.guide);
        assert.equal(target.searchParams.get('lang'),lang);
      }
    }
    dom.window.close();
  }
  assert.equal(titles.size,pages.length);
});

test('quiz distinguishes a first attempt from a later solve and never sends telemetry', async t=>{
  for (const lang of ['en','ar']) {
    const file = lang+'/mandarin/asking-prices/index.html';
    const dom = new JSDOM(read(file),{url:base+'/'+file,runScripts:'outside-only'});
    const w = dom.window, d = w.document;
    t.after(()=>w.close());
    const events = [];
    d.addEventListener('tiktalk:guide',e=>events.push(e.detail));
    w.eval(read('guides.js'));
    const options=d.querySelectorAll('.guide-quiz button');
    options[0].click();
    assert.equal(events[0].correct,false);
    assert.ok(!d.querySelector('details').open);
    options[2].click();
    assert.ok(d.querySelector('details').open);
    assert.ok([...options].every(b=>b.disabled));
    const audio = d.querySelector('audio');
    for(let i=0;i<2;i++) audio.dispatchEvent(new w.Event('playing'));
    assert.deepEqual(events.map(e=>e.action),['question_answered','question_solved','audio_started']);
    assert.ok(events.every(e=>e.guide==='market' && e.lang===lang));
    audio.play = async ()=>{throw new w.DOMException('blocked','NotAllowedError');};
    d.querySelector('.guide-play').click();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(audio.hidden,false);
    assert.equal(w.localStorage.length,0);
  }
});
