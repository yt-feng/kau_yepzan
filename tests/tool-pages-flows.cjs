// Run with jsdom 26 on NODE_PATH and node --test tests/tool-pages-flows.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const pages = require('../scripts/build-tool-pages.cjs').build();
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

function open(t,route) {
  const url = 'https://tiktalk.ac/' + route;
  const {window:w} = new JSDOM(read(route + 'index.html'),{url,runScripts:'outside-only'});
  const $ = s => w.document.querySelector(s);
  const requests = [], errors = [];
  w.addEventListener('error', event => errors.push(event.error));
  w.fetch = async file => {
    const resolved = new URL(file,w.document.baseURI);
    requests.push(resolved.href);
    return resolved.pathname === '/assets/dictionary/words.txt'
      ? {ok:true,text:() => read(resolved.pathname)} : {ok:false,status:404};
  };
  t.after(() => {
    assert.deepEqual(errors,[]);
    assert.equal(w.location.href,url);
    w.close();
  });
  for (const script of w.document.querySelectorAll('script[src]')) w.eval(read(new URL(script.src).pathname));
  const submit = text => {
    $('#query').value = text;
    $('form').requestSubmit();
  };
  return {w,$,submit,requests};
}

test('every generated route has matching canonical, bilingual siblings, structured data and usable lesson links', () => {
  assert.equal(pages.size,28);
  for (const [file,html] of pages) {
    assert.equal(read(file),html);
    const lang = file.split('/')[0];
    const url = 'https://tiktalk.ac/' + file.replace('index.html','');
    const {window:w} = new JSDOM(html,{url});
    const d = w.document;
    assert.equal(d.documentElement.lang,lang);
    assert.equal(d.documentElement.dir,lang === 'ar' ? 'rtl' : 'ltr');
    assert.equal(d.querySelector('[rel=canonical]').href,url);
    for (const code of ['ar','en']) {
      assert.equal(d.querySelector('link[hreflang=' + code + ']').href,url.replace('/'+lang+'/','/'+code+'/'));
    }
    const graph = JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
    assert.equal(graph[1].url,url);
    assert.ok(d.querySelector('footer a[href="/' + lang + '/watch/"]'));
    for (const a of d.querySelectorAll('a')) {
      if (/^\/(en|ar)\/(dictionary|translate)\//.test(a.pathname)) assert.ok(pages.has(a.pathname.slice(1)+'index.html'));
    }
    if (graph[1]['@type'] === 'DefinedTerm') {
      assert.equal(d.querySelectorAll('.guide-line').length,2);
      if (d.querySelector('.phrase-detail')) {
        assert.ok(d.querySelector('[data-pronounce]'));
        const practice = d.querySelector('a[data-practice]');
        assert.equal(practice.pathname,'/chinese.html');
        assert.match(practice.hash,/^#[CE]\d\d$/);
        assert.ok(d.querySelector('.phrase-example a[href*="/translate/#example-"]'));
      } else {
        assert.equal(d.querySelector('audio').preload,'none');
        assert.ok(d.querySelector('a[data-practice]').search.includes('practice=listen'));
      }
    }
    w.close();
  }
});

test('Arabic and pinyin find the same course term, with audio and a shared notebook card', (t) => {
  const {w,$,submit,requests} = open(t,'ar/dictionary/');
  for (const q of ['شَاي بالحليب','nai cha','nǎichá','奶茶','milk tea']) {
    submit(q);
    assert.equal($('#results strong').textContent,'奶茶');
    assert.match($('#results audio').src,/tea-0\.mp3/);
    assert.ok($('#results a[href="/ar/dictionary/naicha/"]'));
  }
  $('#results article button').click();
  const card = w.TikStudy.items[0];
  assert.equal(card.meaning,'شاي بالحليب');
  assert.equal(card.sense,'tea-0');
  assert.equal(card.lang,'ar');
  assert.deepEqual(requests,[]);
  const detail = open(t,'ar/dictionary/naicha/');
  detail.$('[data-save]').click();
  assert.equal(detail.w.TikStudy.savedId(detail.w.TikStudy.items[0]),w.TikStudy.savedId(card));
});

test('lazy dictionary loads from site root, keeps the query local and ignores stale results', async (t) => {
  const {w,$,submit,requests} = open(t,'en/dictionary/');
  submit('private-example <script>');
  submit('牛肉面');
  await tick();
  assert.equal($('#results article').textContent.includes('beef noodles'),true);
  assert.equal(w.document.querySelectorAll('#results article').length,1);
  submit('學習');
  await tick();
  assert.match($('#results strong').textContent,/学习/);
  assert.deepEqual(requests,['https://tiktalk.ac/assets/dictionary/words.txt?v=20261211.1']);
  assert.equal(w.localStorage.length,0);
});

test('lesson translations work both ways and in every pair without an online service', async (t) => {
  const {w,$,submit,requests} = open(t,'ar/translate/');
  const events = [];
  w.document.addEventListener('tiktalk:tool',e => events.push(e.detail));
  $('[data-try]').click();
  assert.equal($('#results strong').textContent,'一杯奶茶，少冰。');
  assert.ok($('#results audio'));
  $('#swap').click();
  assert.equal($('#query').value,'一杯奶茶，少冰。');
  assert.equal($('[data-try]').textContent,$('#query').value);
  $('form').requestSubmit();
  assert.match($('#results strong').textContent,/شاي بالحليب/);
  const line = w.TikExamples[0];
  for (const from of ['zh','en','ar']) for (const to of ['zh','en','ar']) {
    if (from === to) continue;
    $('#from').value = from;
    $('#to').value = to;
    submit(line[from]);
    assert.equal($('#results strong').textContent,line[to]);
    assert.equal($('#results strong').dir,to === 'ar' ? 'rtl' : 'ltr');
  }
  submit('خارج الدرس');
  await tick();
  assert.match($('[role=status]').textContent,/خارج الدروس/);
  assert.match($('#results').textContent,/MyMemory/);
  assert.equal($('#results a').getAttribute('href'),'/tools.html?mode=translate&lang=ar');
  submit('مرحبا');
  assert.match($('#results strong').textContent,/Hello/);
  assert.equal($('#results a').getAttribute('href'),'/ar/watch/c02/?t=4.37');
  submit('كيف حالك؟');
  assert.equal($('#results strong').textContent,'How are you?');
  assert.equal($('#results a').getAttribute('href'),'/ar/watch/c09/?t=3.05');
  assert.deepEqual(JSON.parse(JSON.stringify(events)),[{action:'phrase_translated',lang:'ar'}]);
  assert.deepEqual(requests,[]);
});

test('English-led captions open at the matched line in the English library', t => {
  const {$,submit} = open(t,'en/translate/');
  submit('Hello? (on the phone)');
  assert.equal($('#results strong').textContent,'喂？');
  assert.match($('#results a').getAttribute('href'),/^\/en\/watch\/e01\/\?t=\d/);
});

test('on-device output stays text, cannot override a new submission, and needs consent to download', async (t) => {
  const {w,$,submit,requests} = open(t,'en/translate/');
  let created = 0;
  w.Translator = {
    availability:async () => 'downloadable',
    create:async () => { created++; return {translate:async () => '<img src=example>'}; }
  };
  submit('A private phrase.');
  await tick();
  assert.equal(created,0);
  $('#results button').click();
  await tick();
  assert.equal($('#results strong').textContent,'<img src=example>');
  assert.equal($('#results img'),null);
  w.Translator.availability = async () => 'available';
  submit('Another phrase.');
  const events = [];
  w.document.addEventListener('tiktalk:tool',e => events.push(e.detail));
  $('[data-try]').click();
  await tick();
  assert.equal($('#results strong').textContent,'一杯奶茶，少冰。');
  submit('語'.repeat(168));
  assert.match($('[role=status]').textContent,/500/);
  assert.deepEqual(requests,[]);
  assert.equal(w.localStorage.length,0);
});
