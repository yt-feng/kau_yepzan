const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../translation-core.js'), 'utf8');

function engine(window = {}, timers = {}) {
  vm.runInNewContext(source, { window, AbortController, URL, setTimeout, clearTimeout, ...timers });
  return window.TikTranslate;
}
function response(translatedText, extra = {}) {
  return { ok: true, status: 200, async json() {
    return { responseData: { translatedText }, responseStatus: 200, ...extra };
  } };
}

test('text budget uses UTF-8 and validation happens before any network call', async () => {
  let calls = 0;
  const api = engine({ fetch() { calls++; return response('Hello'); } });
  assert.equal(api.maxBytes, 500);
  const mixed = 'مرحبا，茶🍵 & café';
  assert.equal(api.bytes(mixed), Buffer.byteLength(mixed));
  for (const [code, text, from, to] of [
    ['empty', ' \t', 'zh', 'ar'], ['paragraph', 'a\nb', 'en', 'ar'],
    ['language', '你好', 'zh', 'zh'], ['language', '你好', 'zh', 'constructor'],
    ['length', '茶'.repeat(167), 'zh', 'en'], ['length', '🍵'.repeat(126), 'zh', 'ar']
  ]) await assert.rejects(api.translate(text, from, to, { online: true }), { code });
  assert.equal(calls, 0);
  await api.translate('🍵'.repeat(125), 'zh', 'ar', { online: true });
  assert.equal(calls, 1);
});

test('unsupported or failed on-device translation never sends the text online', async () => {
  let calls = 0;
  const browser = { fetch() { calls++; } };
  const api = engine(browser);
  assert.equal(await api.availability('zh', 'en'), 'unavailable');
  await assert.rejects(api.translate('你好', 'zh', 'en', { online: 'true' }), { code: 'unavailable' });
  browser.Translator = {
    availability() { throw new Error('Policy'); },
    create() { throw new DOMException('Policy', 'NotAllowedError'); }
  };
  assert.equal(await api.availability('zh', 'en'), 'unavailable');
  await assert.rejects(api.translate('你好', 'zh', 'en'), { code: 'unavailable' });
  assert.equal(calls, 0);
});

test('the device capability probe is passive and the click starts creation synchronously', async () => {
  const actions = [];
  const api = engine({ Translator: {
    async availability(opts) {
      actions.push('probe');
      assert.equal(opts.sourceLanguage, 'zh');
      assert.equal(opts.targetLanguage, 'ar');
      return 'downloadable';
    },
    async create({ sourceLanguage, targetLanguage, signal, monitor }) {
      actions.push('create');
      assert.equal(sourceLanguage, 'zh');
      assert.equal(targetLanguage, 'ar');
      monitor({ addEventListener(name, callback) {
        assert.equal(name, 'downloadprogress');
        callback({ loaded: 0.25 });
      } });
      return {
        async translate(text, opts) {
          assert.equal(signal, opts.signal);
          assert.equal(text, '谢谢');
          return ' شكراً ';
        },
        destroy() { actions.push('destroy'); }
      };
    }
  } });
  assert.equal(await api.availability('zh', 'ar'), 'downloadable');
  assert.deepEqual(actions, ['probe']);
  const pending = api.translate(' 谢谢 ', 'zh', 'ar', { onProgress: fraction => actions.push(fraction) });
  assert.deepEqual(actions, ['probe', 'create', 0.25]);
  assert.equal(await pending, 'شكراً');
  assert.deepEqual(actions, ['probe', 'create', 0.25, 'destroy']);
});

test('online translation only sends the selected text and language pair to the fixed endpoint', async () => {
  const records = [];
  const api = engine({ fetch(url, options) {
    records.push([new URL(url), options]);
    return response('<g id="1">كيف يمكنني الوصول إلى المتحف؟</g> &amp; &#x8336;', { responseStatus: '200' });
  } });
  const text = 'How do I get to the museum? &q=no#1';
  const result = await api.translate(text, 'en', 'ar', { online: true });
  assert.equal(result, 'كيف يمكنني الوصول إلى المتحف؟ & 茶');
  await api.translate('地铁站', 'zh', 'en', { online: true });
  assert.equal(records.length, 2);
  const [url, options] = records[0];
  assert.equal(url.origin + url.pathname, 'https://api.mymemory.translated.net/get');
  assert.deepEqual([...url.searchParams], [['q', text], ['langpair', 'en|ar']]);
  assert.equal(records[1][0].searchParams.get('langpair'), 'zh-CN|en');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.cache, 'no-store');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.redirect, 'error');
});

test('online limits and invalid responses return stable errors without echoed text or automatic retries', async () => {
  for (const [code, reply] of [
    ['quota', { status: 429 }], ['quota', response('warning', { quotaFinished: true })],
    ['quota', response('MYMEMORY WARNING: limit')], ['quota', response('warning', { responseStatus: '429' })],
    ['failed', { status: 500, ok: false }], ['failed', response(null)],
    ['failed', response('error info', { responseStatus: 403 })], ['failed', response('<g></g>')],
    ['failed', { ok: true, json() { throw new Error('input sentence'); } }]
  ]) {
    let calls = 0;
    const api = engine({ fetch() { calls++; return reply; } });
    await assert.rejects(api.translate('input sentence', 'en', 'zh', { online: true }), { code, message: code });
    assert.equal(calls, 1);
  }
});

test('timeouts and user cancellation release late translators and abort in-flight requests', async () => {
  let fire, resolveCreation, destroyCount = 0, fetchCount = 0, requestSignal;
  const api = engine({
    Translator: { create: () => new Promise(resolve => { resolveCreation = resolve; }) },
    fetch(url, opts) {
      fetchCount++;
      requestSignal = opts.signal;
      return new Promise(() => {});
    }
  }, { setTimeout(fn) { fire = fn; } });
  const pending = api.translate('车站', 'zh', 'en');
  fire();
  await assert.rejects(pending, { code: 'timeout' });
  resolveCreation({ destroy() { destroyCount++; } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(destroyCount, 1);

  const controller = new AbortController();
  const options = { signal: controller.signal, online: true };
  const request = api.translate('hello', 'en', 'zh', options);
  controller.abort();
  await assert.rejects(request, { code: 'aborted' });
  assert.equal(requestSignal.aborted, true);
  await assert.rejects(api.translate('hello', 'en', 'zh', options), { code: 'aborted' });
  assert.equal(fetchCount, 1);
});

test('offline translations cover every video example once and preserve the English source', () => {
  const context = { window: {} };
  for (const file of ['example-translations.js', 'lesson-notes.js', 'video-data.js']) {
    vm.runInNewContext(fs.readFileSync(require.resolve('../' + file), 'utf8'), context);
  }
  const { TikExamples, LESSON_NOTES, LEARN_VIDEO_DATA } = context.window;
  const ids = Array.from(TikExamples, row => row.id).sort();
  assert.deepEqual(ids, Object.keys(LESSON_NOTES).sort());
  assert.deepEqual(ids, Array.from(LEARN_VIDEO_DATA.items, item => item.id).sort());
  for (const { id, zh, en, ar } of TikExamples) {
    assert.equal(en, LESSON_NOTES[id][3], id);
    assert.match(zh, /\p{Script=Han}/u, id);
    assert.match(ar, /\p{Script=Arabic}/u, id);
    for (const translation of [zh, ar]) {
      assert.doesNotMatch(translation, /[<>]/u);
      assert.deepEqual(translation.match(/\d+/g), en.match(/\d+/g));
    }
  }
});
