const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('dictionary-core.js');

function client(fetch) {
  const window = {};
  vm.runInNewContext(source, { window, fetch });
  return window.TikDictionary;
}

const requests = [];
const dictionary = client(async url => {
  requests.push(url);
  assert.match(url, /^assets\/dictionary\/words\.txt\?v=[\d.]+$/);
  return { ok: true, text: () => read(url.split('?')[0]) };
});

test('dictionary loads only once, on demand, and keeps search strings out of requests', async () => {
  assert.equal(requests.length, 0);
  assert.equal(dictionary.size, 0);
  assert.equal(dictionary.lookup('你好'), null);
  await Promise.all([dictionary.load(), dictionary.load()]);
  const notice = read('assets/dictionary/NOTICE.txt');
  const total = Number(notice.match(/Total entries\s+([\d,]+)/)[1].replace(/,/g, ''));
  assert.equal(dictionary.size, total);
  assert.ok(total > 125000);
  assert.match(notice, /creativecommons.org\/licenses\/by-sa\/4.0/);
  assert.match(notice, /drkameleon\/complete-hsk-vocabulary/);
  dictionary.search('milk tea');
  dictionary.segment('你好！');
  await dictionary.load();
  assert.equal(requests.length, 1);
});

test('a failed or truncated download can be retried without reloading the page', async () => {
  let count = 0;
  const retrying = client(async () => {
    if (++count === 1) return { ok: false, status: 503 };
    if (count === 2) return { ok: true, text: () => 'partial' };
    return { ok: true, text: () => '茶\n\ncha2\ncha\n1\ntea\n' };
  });
  await assert.rejects(retrying.load(), /503/);
  await assert.rejects(retrying.load(), /Invalid/);
  assert.equal(retrying.size, 0);
  await retrying.load();
  assert.equal(retrying.lookup('茶').pinyin, 'chá');
  assert.equal(count, 3);
});

test('lookup accepts both scripts and prioritizes common readings over names and variants', async () => {
  await dictionary.load();
  assert.equal(dictionary.lookup(' 地鐵站 ').simplified, '地铁站');
  assert.equal(dictionary.lookup('地铁站').traditional, '地鐵站');
  assert.equal(dictionary.lookup('奶茶').hsk, 3);
  assert.equal(dictionary.lookup('牛肉面').pinyin, 'niú ròu miàn');
  assert.equal(dictionary.lookup('水').definitions[0], 'water');
  assert.equal(dictionary.lookup('汤').pinyin, 'tāng');
  assert.equal(dictionary.lookup('便宜').pinyin, 'pián yi');
  assert.equal(dictionary.lookup('xyxyxy'), null);
  assert.equal(dictionary.search('不存在的虚构词语').length, 0);
  assert.equal(dictionary.search('').length, 0);
});

test('plain, tone-marked, numeric pinyin and everyday English queries find useful first matches', async () => {
  await dictionary.load();
  const queries = {
    'Nǐ Hǎo': '你好', nihao: '你好', 'ni3 hao3': '你好', 'ＮＩ３ＨＡＯ３': '你好',
    'nǚ': '女', 'nv3': '女', 'lu:4cha2': '绿茶', 'lǜ chá': '绿茶',
    'ma3': '马', 'mā': '妈', 'you': '你', 'you3': '有', 'shì': '是',
    'thank you!': '谢谢', 'Beef noodles': '牛肉面', 'milk tea': '奶茶',
    'subway': '地铁', 'less ice': '少冰', 'apple': '苹果', 'chili': '辣椒',
    '你好。': '你好', '地鐵站': '地铁站', '一碗': '一碗', 'water': '水'
  };
  for (const [term, word] of Object.entries(queries)) {
    const matches = dictionary.search(term, 4);
    assert.equal(matches[0]?.simplified, word, term);
    assert.ok(matches.length <= 4);
  }
  assert.equal(dictionary.search('ma', 0).length, 0);
  assert.equal(dictionary.search('ma', 3).length, 3);
});

test('segmentation preserves punctuation and uses the longest available word', async () => {
  await dictionary.load();
  const words = dictionary.segment('A 来一碗牛肉麵。🍜');
  assert.deepEqual(Array.from(words, x => x.text), ['A ', '来', '一碗', '牛肉麵', '。🍜']);
  assert.equal(words[0].entry, null);
  assert.equal(words[3].entry.simplified, '牛肉面');
  assert.equal(words[4].entry, null);
});

test('every lesson and practice variant has a dictionary entry for each tappable word', async () => {
  await dictionary.load();
  const context = { window: {} };
  for (const file of ['mandarin-data.js', 'study-data.js']) vm.runInNewContext(read(file), context);
  const { all } = context.window.TikStudyData;
  assert.ok(all.length >= 42);
  for (const { zh, parts } of all) {
    assert.equal(dictionary.segment(zh).map(p => p.text).join(''), zh);
    for (const { text } of parts) {
      if (/\p{Script=Han}/u.test(text)) assert.ok(dictionary.lookup(text)?.definitions.length, text);
    }
  }
});
