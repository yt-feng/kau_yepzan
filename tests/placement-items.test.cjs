const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = globalThis;
for (const file of ['quran-catalog', 'quran-reels', 'quran-readings', 'arabic-shorts-data',
  'english-mandarin', 'example-translations', 'placement-items']) require('../' + file + '.js');
const tracks = require('../assets/listening/recordings.json').tracks;
const explain = {quran: ['zh', 'en', 'ar'], arabic: ['zh'], en: ['zh', 'ar', 'en'], zh: ['en', 'ar']};
const scripts = {en: /[a-z]/i, zh: /\p{Script=Han}/u, ar: /\p{Script=Arabic}/u};
const answer = item => item.options[item.correct];
function bank(course, teach = 'zh', ui = 'zh') {
  window.tiktalk = {tr: (en, zh, ar) => ({en, zh, ar}[ui])};
  return window.TikPlacementItems(course, teach);
}

test('Each placement has five independent, playable local questions in every supported UI/teaching pair', () => {
  for (const [course, languages] of Object.entries(explain)) {
    for (const teach of languages) for (const ui of Object.keys(scripts)) {
      const items = bank(course, teach, ui);
      assert.equal(items.length, 5);
      assert.equal(new Set(items.map(item => item.id)).size, 5);
      assert.equal(new Set(items.map(item => item.correct)).size, 3);
      for (const item of items) {
        assert.match(item.prompt, scripts[ui]);
        assert.equal(item.options.length, 3);
        assert.equal(new Set(item.options).size, 3);
        assert.ok(item.options.every(option => option.trim()));
        assert.ok(Number.isInteger(item.correct) && answer(item));
        assert.match(item.audio, /^assets\/[\w/-]+\.mp[34]$/);
        assert.ok(fs.statSync(path.join(__dirname, '..', item.audio)).size > 0);
        if (item.to === null) assert.equal(item.from, 0);
        else assert.ok(item.from >= 0 && item.to > item.from && item.to - item.from <= 8);
      }
      for (const item of items.slice(-2)) for (const option of item.options) assert.match(option, scripts[teach]);
    }
  }
  assert.deepEqual(bank('unknown'), []);
});

test('Quran cues cover the exact verse even when the audio file spans multiple chapters', () => {
  const items = bank('quran');
  const readings = items.map(item => {
    const [chapter, n] = item.id.split(':');
    const track = QuranCatalog.find(x => x.id === chapter);
    const cue = track.cues.find(x => x.n === Number(n));
    assert.deepEqual([item.audio, item.from, item.to], [track.audio, cue.start, cue.end]);
    return QuranReadings[chapter][n - 1];
  });
  for (const item of items.slice(0, 2)) for (const option of item.options) {
    assert.match(option, scripts.en);
    assert.match(option, scripts.ar);
  }
  assert.equal(answer(items[0]).split(' · ')[0], readings[0][0].split('|')[0]);
  assert.equal(answer(items[1]).split(' · ')[0], readings[1][0].split('|').at(-1));
  for (const [i, pattern] of [[2, /正路/], [3, /一千个月/], [4, /崇拜.*助/]]) {
    assert.match(readings[i][1], pattern);
    assert.match(answer(items[i]), pattern);
  }
});

test('Spoken Arabic uses the local clip interval and not the offset in the source video', () => {
  const items = bank('arabic');
  const clips = items.map(item => {
    const clip = ArabicShorts.find(x => x.id === item.id);
    assert.equal(item.audio, 'assets/arabic/shorts/' + clip.id + '.mp4');
    assert.deepEqual([item.from, item.to], [clip.start, clip.end]);
    assert.ok(item.to <= clip.duration);
    return clip;
  });
  assert.ok(answer(items[0]).includes(clips[0].ar));
  for (const option of items[0].options) assert.match(option, scripts.en);
  for (const [i, pattern] of [[1, /早上/], [2, /渴/], [3, /名字/], [4, /我[想要]喝水/]]) {
    assert.match(clips[i].zh, pattern);
    assert.match(answer(items[i]), pattern);
  }
});

test('Mandarin and English phrases match the lesson transcript and answer key', () => {
  const zh = bank('zh', 'en');
  assert.deepEqual(zh.map(item => {
    assert.equal(item.audio, 'assets/chinese/' + item.id + '.mp3');
    return ENGLISH_MANDARIN.find(x => x.id === item.id).zh;
  }), ['谢谢你', '辣吗？', '我不吃肉', '请在这里停车', '请报价']);
  assert.deepEqual(zh.map(answer), ['Xièxie nǐ · 谢谢你', 'Spicy', 'Meat', 'Stop here', 'A price quote']);
  const en = bank('en');
  assert.deepEqual(en.map(item => {
    assert.equal(item.audio, 'assets/listening/' + item.id + '.mp3');
    assert.equal(tracks[item.id].text, TikExamples.find(x => x.id === item.id).en);
    return tracks[item.id].text;
  }), ['The shop is open.', 'You look tired today.', 'I hate the heat.', 'I know this song by heart.', 'I have been here since Monday.']);
  assert.deepEqual(en.map(answer), ['The shop is open.', '很累', 'hate / heat', '已经能背下来了。', '周一到的，现在还在这里。']);
});
