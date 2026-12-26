const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

require('../quran-catalog.js');
const catalog = globalThis.QuranCatalog;
const surahs = catalog.filter(item => item.kind === 'surah');
const duas = catalog.filter(item => item.kind === 'dua');

test('the three surahs cover OD-099 once, with the basmala outside the 15 numbered ayahs', () => {
  assert.deepEqual(surahs.map(item => item.id), ['112', '113', '114']);
  const boundaries = [0, 20.61, 50.94, 92.066];
  for (const [i, item] of surahs.entries()) {
    assert.equal(item.audio, 'assets/quran/OD-099.mp3');
    assert.equal(item.slug, 'before-sleeping-1');
    assert.equal(item.cues.length, i + 5);
    assert.equal(item.cues[0].ar, 'بسم الله الرحمن الرحيم');
    assert.equal(item.cues[0].start, boundaries[i]);
    for (const [j, cue] of item.cues.entries()) {
      assert.equal(cue.n, j);
      assert.equal(cue.end, item.cues[j + 1]?.start ?? boundaries[i + 1]);
    }
  }
});

test('all entries have a source, three display languages and playable cues', () => {
  assert.equal(surahs.length + duas.length, catalog.length);
  assert.equal(new Set(catalog.map(item => item.id)).size, catalog.length);
  function checkText(strings) {
    assert.equal(strings.length, 3);
    assert.match(strings[0], /[a-z]/i);
    assert.match(strings[1], /\p{Script=Han}/u);
    assert.match(strings[2], /\p{Script=Arabic}/u);
  }
  for (const item of catalog) {
    checkText(item.title);
    assert.match(item.slug, /^[a-z0-9-]+$/);
    assert.match(item.source, /Hisn al-Muslim \d+$/);
    for (const cue of item.cues) {
      assert.ok(cue.start >= 0 && cue.end > cue.start);
      checkText(cue.hint);
    }
  }
});

// OpenDua data v0.0.5 and recording v0.0.3. Text hashes use the source
// Arabic with a newline between OD-099 segments, preserving diacritics.
const sources = {
  'OD-001': [
    'when-you-wake-up-1', 16.006042,
    'ef73dcc6c49d1446a5f3fa33e22e5d6408b3aea13b750d326ab3eacb5526a70d',
    '5ec821cf0c6538f5fc1f34833af8bdbff4da515849ae6e29a8a9d2430644f128'
  ],
  'OD-017': [
    'when-leaving-the-home-2', 18.170375,
    '05893b62c523dfb26389b58983154b5a9eb83fdba727d12d4e316ebea4f994b8',
    '08d0d9120a9c11b6e2d8483dbb5797e3488c73f9ff8a1d7ee9966c4932c5bce9'
  ],
  'OD-097': [
    'morning-and-evening-23', 8.694542,
    '39bc09969e681187bdbcf4838e2a43c1ad23ed786565f7cc7a9a530c2877e7d7',
    'ada8ec3d2a902ca936e6b913c04d3cc7ae6f72b53448045231efcfc4ddb6d511'
  ],
  'OD-099': [
    'before-sleeping-1', 92.065958,
    '6fadf5c3c62a6c61327a31b4abc22ce1a5c332c4310f03f22ad5ea55a8e7ff65',
    '8f55278bcb19f9cbd114d01dc6c3eb2620f4b6a3809488f5c04d7bf1a119193c'
  ],
  'OD-121': [
    'times-of-worry-and-grief-2', 20.314833,
    '539b097534f5478d255ae05ed10e7d6a07802b4a33c5bc0f52f8c3474fadd7f3',
    'c305ed04b4db27a6c5589e1864090c11f4eb49bc21ef0db81e6023dc1f8b29f7'
  ],
  'OD-139': [
    'when-you-find-something-becoming-difficult-for-you', 13.457708,
    '677864ea73a04809ad5c49086048dcbe4eed58af749be96d16887906f5bd08a1',
    '7af305cfa8543b8df676eb8013e2b1aab91cec859c56d5108a955a5164029828'
  ],
  'OD-180': [
    'after-eating-1', 14.850875,
    '94dc460415a0d6205ab65b3114d15ff48f1aa268268bd7ac9c27716f89207b21',
    '8e4625f842f92725023762f1447bf9c75a7bb8dc9bb8a258b3819198165dabc3'
  ],
  'OD-193': [
    'anger', 5.569958,
    '2f94e22a8ce609aa71feca88ae048a9b87b55c984e3d5224bf95dafa6df44a14',
    '835144308d23c0707da53afcaf1fbe593f00b36be7c5b01c21b61d44a25b8969'
  ],
};

test('each source matches its original Arabic, linked entry, uncut MP3 and measured duration', () => {
  const sha = value => createHash('sha256').update(value).digest('hex');
  for (const [id, [slug, duration, textHash, audioHash]] of Object.entries(sources)) {
    const items = id === 'OD-099' ? surahs : duas.filter(item => item.id === id);
    if (id !== 'OD-099') {
      assert.equal(items.length, 1, id);
      assert.equal(items[0].cues.length, 1, id);
      assert.equal(items[0].cues[0].n, 1, id);
      assert.equal(items[0].cues[0].start, 0, id);
    }
    for (const item of items) {
      assert.equal(item.audio, 'assets/quran/' + id + '.mp3');
      assert.equal(item.slug, slug);
      assert.ok(item.source.endsWith('Hisn al-Muslim ' + Number(id.slice(3))));
    }
    const cues = items.flatMap(item => item.cues);
    assert.ok(Math.abs(cues.at(-1).end - duration) < 0.001, id);
    assert.equal(sha(cues.map(cue => cue.ar).join('\n')), textHash, id);
    assert.equal(sha(fs.readFileSync(path.join(__dirname, '..', items[0].audio))), audioHash, id);
  }
});
