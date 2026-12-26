const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const file = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const key = 'tiktalk.mandarin.v1';
const tick = () => new Promise(resolve => setImmediate(resolve));

async function openPage(t, lang, query, saved = []) {
  const errors = [], audio = [];
  const log = new VirtualConsole();
  log.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(file('mandarin.html'), {
    url: 'https://tiktalk.ac/mandarin.html?lang=' + lang + '&' + query,
    runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: log
  });
  const w = dom.window;
  const $ = s => w.document.querySelector(s);
  const click = s => { assert.ok($(s), s); $(s).click(); };
  t.after(() => { w.close(); assert.deepEqual(errors, []); });
  w.localStorage.setItem(key, JSON.stringify({ saved, slow: true, done: ['tea'] }));
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
  w.Audio = class {
    constructor() { audio.push(this); }
    play() { this.playing = true; return Promise.resolve(); }
    pause() { this.playing = false; }
  };
  for (const script of w.document.querySelectorAll('script[src]')) {
    w.eval(file(script.getAttribute('src').split('?')[0]));
  }
  await tick();
  return { w, $, click, audio };
}

for (const lang of ['zh', 'en', 'ar']) test(lang + ' • reveal each Mandarin line, retry just the missed one, keep quiz progress', async t => {
  const { w, $, click } = await openPage(t, lang, 'lesson=noodles');
  const before = w.localStorage.getItem(key);
  click('[data-recall]');
  const panel = $('dialog.recall-panel[open]');
  assert.ok(panel);
  const lines = w.MANDARIN[0].lines;
  for (const [i, line] of lines.entries()) {
    assert.equal($('#recall-title').textContent, line[lang === 'ar' ? 'ar' : 'en']);
    assert.equal($('[data-count]').textContent, (i + 1) + ' / 4');
    assert.ok(!panel.textContent.includes(line.zh));
    assert.ok(!panel.textContent.includes(line.pinyin));
    assert.ok(!$('[data-known]'));
    click('[data-reveal]');
    assert.equal($('.recall-answer strong').textContent, line.zh);
    assert.equal($('.recall-answer span').textContent, line.pinyin);
    assert.equal($('.recall-answer strong').dir, 'ltr');
    click(i === 2 ? '[data-again]' : '[data-known]');
  }
  assert.ok($('#recall-title').textContent.includes('3 / 4'));
  click('[data-repeat]');
  assert.equal($('[data-count]').textContent, '1 / 1');
  click('[data-reveal]');
  assert.equal($('.recall-answer strong').textContent, lines[2].zh);
  click('[data-known]');
  assert.ok(!$('[data-repeat]'));
  click('.recall-actions [data-exit]');
  assert.ok(!$('.recall-panel'));
  assert.equal(w.document.activeElement, $('[data-recall]'));
  assert.equal(w.localStorage.getItem(key), before);
});

test('phrasebook review drops unknown and duplicate IDs, handles audio failure, and stops when leaving', async t => {
  const { w, $, click, audio } = await openPage(t, 'ar', 'saved', ['tea-2', 'tea-2', 'missing', 'noodles-0']);
  const before = w.localStorage.getItem(key);
  click('[data-recall]');
  assert.equal($('[data-count]').textContent, '1 / 2');
  const player = audio.at(-1);
  click('[data-reveal]');
  player.play = () => Promise.reject(new Error('offline'));
  click('[data-hear]');
  await tick();
  assert.match($('.recall-panel [role=status]').textContent, /الصوت/);
  player.play = () => { player.playing = true; return Promise.resolve(); };
  click('[data-hear]');
  assert.equal($('.recall-panel [role=status]').textContent, '');
  assert.match(player.src, /tea-2\.mp3/);
  assert.equal(player.playbackRate, 0.75);
  click('[data-known]');
  assert.equal(player.playing, false);
  click('[data-reveal]');
  click('[data-hear]');
  assert.match(player.src, /noodles-0\.mp3/);
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(player.playing, false);
  assert.ok(!$('.recall-panel'));
  assert.equal(w.localStorage.getItem(key), before);
});

test('no empty practice or diversion from a guided lesson', async t => {
  const empty = await openPage(t, 'en', 'saved');
  assert.ok(!empty.$('[data-recall]'));
  assert.ok(empty.$('.empty a'));
  const guided = await openPage(t, 'zh', 'lesson=tea&practice=listen');
  assert.ok(!guided.$('[data-recall]'));
});
