const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const pages = require('../scripts/build-tool-pages.cjs').build();
const {entries} = require('../scripts/build-phrase-paths.cjs');
const answers = {'ni-hao':'你好','ni-hao-ma':'挺好的','xie-xie':'谢谢',
  'bu-ke-qi':'不客气','dui-bu-qi':'对不起','zao-shang-hao':'早'};

function open(t,route) {
  const url = 'https://tiktalk.ac/'+route+'/';
  const {window:w} = new JSDOM(pages.get(route+'/index.html'),{url,runScripts:'outside-only'});
  const doc = w.document;
  const events = [], errors = [], requests = [];
  w.Audio = class { constructor(){requests.push('audio');} };
  w.fetch = file => {requests.push(file);};
  w.addEventListener('error',e=>errors.push(e.error));
  doc.addEventListener('tiktalk:check',e=>{
    events.push({target:e.target,connected:e.target.isConnected && !e.target.hidden,
      detail:JSON.parse(JSON.stringify(e.detail))});
  });
  for (const script of doc.querySelectorAll('script[src]')) {
    const file = new URL(script.src).pathname;
    if (/^\/(mandarin-data|study-data|study-core|chinese-data|english-mandarin|dictionary-core|example-translations|translation-core|phrase-audio|tool-pages)\.js$/.test(file))
      w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
  }
  t.after(()=>{
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    assert.equal(w.location.href,url);
    assert.equal(w.localStorage.length,0);
    w.close();
  });
  function submit(text) {
    doc.querySelector('#query').value = text;
    doc.querySelector('form').requestSubmit();
  }
  function check(slug,miss) {
    const [box,...rest] = doc.querySelectorAll('.phrase-check');
    assert.equal(rest.length,0);
    assert.equal(box.dataset.phrase,slug);
    assert.equal(!!box.closest('#results'),!!doc.querySelector('#results'));
    const buttons = [...box.querySelectorAll('button')];
    assert.equal(buttons.length,2);
    const right = buttons.find(b=>b.querySelector('[lang=zh]').textContent===answers[slug]);
    const wrong = buttons.find(b=>b!==right);
    const feedback = box.querySelector('[role=status]');
    const localized = doc.documentElement.lang==='ar' ? /\p{Script=Arabic}/u : /[a-z]/i;
    assert.match(box.querySelector('legend').textContent,localized);
    assert.equal(feedback.textContent,'');
    assert.equal(events.length,1);
    if (miss) {
      wrong.querySelector('[lang=zh-Latn]').click();
      wrong.click();
      assert.equal(wrong.getAttribute('aria-disabled'),'true');
      assert.equal(right.hasAttribute('aria-disabled'),false);
      assert.match(feedback.textContent,/Try again|حاول مرة أخرى/);
      assert.match(feedback.textContent,/\p{Script=Han}/u);
    }
    right.click();
    right.click();
    wrong.click();
    assert.equal(feedback.querySelector('[lang=zh]').textContent,answers[slug]);
    assert.match(feedback.textContent,localized);
    assert.ok(buttons.every(b=>b.getAttribute('aria-disabled')==='true'));
    for (const e of events) {
      assert.equal(e.target,box);
      assert.equal(e.connected,true);
    }
    const expected = miss ? ['shown','first_wrong','corrected'] : ['shown','first_right'];
    assert.deepEqual(events.splice(0).map(e=>e.detail),expected.map(action=>({action})));
    return buttons.indexOf(right);
  }
  return {check,submit,events,doc};
}

for (const lang of ['en','ar']) {
  test(lang+' phrase pages have distinct situations and alternate the correct choice',t=>{
    const positions = new Set(), prompts = new Set();
    for (const {slug} of entries) {
      const page = open(t,lang+'/dictionary/'+slug);
      positions.add(page.check(slug,true));
      prompts.add(page.doc.querySelector('.phrase-check legend').textContent);
    }
    assert.equal(positions.size,2);
    assert.equal(prompts.size,6);
    assert.deepEqual(open(t,lang+'/dictionary/naicha').events,[]);
  });
  for (const tool of ['dictionary','translate']) {
    test(lang+' '+tool+' gives each result a fresh check and reports only actions',t=>{
      const page = open(t,lang+'/'+tool);
      assert.deepEqual(page.events,[]);
      for (const {slug,word,meaning} of entries) {
        page.submit(tool==='dictionary'?word:meaning[lang]);
        page.check(slug,false);
      }
      page.submit(lang==='ar'?'مرحبا بالصيني نطق':'hello');
      page.check('ni-hao',true);
      page.submit(lang==='ar'?'هل لي أن أسأل؟':'milk tea');
      assert.equal(page.doc.querySelector('.phrase-check'),null);
      assert.deepEqual(page.events,[]);
    });
  }
}
