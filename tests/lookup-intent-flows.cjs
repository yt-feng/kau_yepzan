// Local course lookups must stay usable without a network or a language pack.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');

function tool(t,route) {
  const url = 'https://tiktalk.ac/' + route + '/';
  const {window:w} = new JSDOM(read(route+'/index.html'),{url,runScripts:'outside-only'});
  const $ = selector => w.document.querySelector(selector);
  const requests = [];
  w.fetch = async file => { requests.push(file); return {ok:false,status:404}; };
  for (const script of w.document.querySelectorAll('script[src]')) w.eval(read(new URL(script.src).pathname));
  t.after(() => {
    assert.equal(w.location.href,url);
    assert.deepEqual(requests,[]);
    w.close();
  });
  function search(text) {
    $('#query').value = text;
    $('form').requestSubmit();
    return $('#results strong')?.textContent;
  }
  return {w,$,search};
}

test('a general greeting and a telephone greeting open the correct subtitle', t => {
  const {$,search} = tool(t,'en/translate');
  for (const q of ['Hello','Hello!','HELLO.']) {
    assert.equal(search(q),'你好。');
    assert.equal($('#results a').getAttribute('href'),'/en/watch/e03/?t=0');
  }
  for (const q of ['Hello?', 'Hello？', 'Hello? (on the phone)']) {
    assert.equal(search(q),'喂？');
    assert.match($('#results a').getAttribute('href'),/^\/en\/watch\/e01\/\?t=2\./);
  }
  $('#to').value = 'ar';
  assert.equal(search('hello'),'مرحبًا.');
  assert.equal(search('Hello?'),'ألو؟');
});

test('price and polite question forms match lessons in both interfaces', t => {
  const en = tool(t,'en/translate');
  const ar = tool(t,'ar/translate');
  for (const text of ['How much?', 'How much does it cost?']) assert.equal(en.search(text),'多少钱');
  assert.equal(en.$('#results a').getAttribute('href'),'/en/watch/e02/?t=5.79');
  for (const text of ['Excuse me!', 'May I ask…']) assert.equal(en.search(text),'请问');
  assert.equal(en.$('#results a'),null);
  assert.equal(en.search('Thanks!'),'谢谢');
  assert.equal(ar.search('بِكَم؟'),'多少钱');
  assert.equal(ar.$('#results a').getAttribute('href'),'/ar/watch/c02/?t=17.06');
  assert.equal(ar.search('هل لي أن أسأل؟'),'请问');
  assert.equal(ar.search('بكم هذا؟'),'多少钱？');
  assert.match(ar.$('#results a').getAttribute('href'),/^\/ar\/watch\/c02\/\?t=/);
  assert.equal(ar.search('How much?'),undefined);
  assert.equal(en.search('How much water?'),undefined);
});

test('dictionary keeps real aliases and tones separate from usage qualifiers', async t => {
  const {w,$,search} = tool(t,'ar/dictionary');
  const fallback = [];
  w.TikDictionary.load = async () => {};
  w.TikDictionary.search = q => { fallback.push(q); return []; };
  for (const q of ['بِكَم؟','بكم هذا؟','How much?','How much is it?','duoshao qian','duōshao qián']) {
    assert.equal(search(q),'多少钱');
    assert.ok($('#results a[href="/ar/dictionary/duoshao-qian/"]'));
  }
  assert.equal(search('excuse me'),'请问');
  assert.equal(search('عفوًا'),'请问');
  assert.equal(search('نحن'),'我们');
  assert.equal(search('that’s right'),'对');
  assert.equal(search('nǎi chá'),'奶茶');
  const outside = ['politely','in everyday speech','in a choice question','nài chá'];
  for (const text of outside) {
    assert.equal(search(text),undefined);
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.deepEqual(fallback,outside);
});
