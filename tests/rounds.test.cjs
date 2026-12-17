const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const C = require('../learning-core.js');
const R = require('../rounds-core.js');
const index = require('../assets/listening/recordings.json');

const context = {window:{}};
for (const file of ['video-data.js', 'lesson-notes.js', 'mandarin-data.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
}
const {LEARN_VIDEO_DATA, LESSON_NOTES, MANDARIN} = context.window;
const items = Array.from(LEARN_VIDEO_DATA.items, ({id}) => {
  const [level, topic, , example] = LESSON_NOTES[id];
  return {id, level, topic, example, correctIndex:0}; // context answers use index 0 before shuffling
});
const ids = items.map(i => i.id).sort();
const noon = new Date(2026, 0, 15, 12).getTime();
const day = 24 * 60 * 60 * 1000;
const tenMinutes = 10 * 60 * 1000;

test('every clip has a matching local sentence recording with verified content', () => {
  const dir = path.join(__dirname, '..', 'assets', 'listening');
  assert.equal(ids.length, 28);
  assert.deepEqual(Object.keys(index.tracks).sort(), ids);
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith('.mp3')).sort(), ids.map(id => id+'.mp3'));
  for (const {id, example} of items) {
    const track = index.tracks[id];
    const bytes = fs.readFileSync(path.join(dir, id+'.mp3'));
    assert.equal(track.text, example, id);
    assert.ok(Number.isInteger(track.durationMs) && track.durationMs > 500 && track.durationMs < 10000, id);
    assert.ok(bytes.length > 1000, id);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), track.sha256, id);
  }
});

test('each postcard uses a real scene and six editorial links cover the Mandarin lessons', () => {
  const lessons = Array.from(MANDARIN, scene => scene.id).sort();
  assert.equal(lessons.length, 6);
  assert.equal(R.pairs.A010, 'tea');
  assert.equal(R.pairs.A022, 'noodles');
  assert.deepEqual(Object.values(R.pairs).sort(), lessons);
  for (const [id, course] of Object.entries(R.pairs)) {
    assert.ok(ids.includes(id), id);
    assert.equal(R.picture(id), course, id);
  }
  for (const id of ids) assert.ok(lessons.includes(R.picture(id)), id);
});

test('all tile banks preserve word counts and avoid giving away the answer', () => {
  for (const {id, example} of items) {
    const words = R.words(example);
    assert.ok(R.compare(example, words.join(' ')).ok, id);
    // The largest draw picks the current index each time, forcing the no-op shuffle fallback.
    for (const draw of [0, 0.5, 0.999999]) {
      const bank = R.scramble(example, () => draw);
      assert.notDeepEqual(bank, words, id);
      assert.deepEqual(bank.sort(), [...words].sort(), id);
    }
  }
});

test('typed answers tolerate punctuation, case, apostrophes and spoken quantities', () => {
  assert.deepEqual(R.words("I’d like the salmon, please."), ["i'd", 'like', 'the', 'salmon', 'please']);
  assert.ok(R.compare("I'd like the salmon, please.", '  I’D LIKE\nthe salmon please!').ok);
  assert.ok(R.compare('This meal has 500 calories.', 'This meal has five hundred calories').ok);
  assert.ok(R.compare('This meal has 500 calories.', 'This meal has ５００ calories.').ok);
  assert.equal(R.compare('This meal has 500 calories.', 'This meal has 50 calories').ok, false);
  assert.equal(R.compare("I'd like the salmon, please.", 'I like the salmon please').ok, false);
});

test('repeated tiles stay distinct and hints point to the first missing or wrong word', () => {
  const example = 'Enough is enough. Please stop.';
  assert.deepEqual(R.words(example), ['enough', 'is', 'enough', 'please', 'stop']);
  assert.deepEqual(R.compare(example, 'Enough is please stop'), {ok:false, match:2, next:'enough'});
  assert.deepEqual(R.compare(example, 'Enough is enough'), {ok:false, match:3, next:'please'});
  assert.deepEqual(R.compare(example, 'Enough is enough please stop stop'), {ok:false, match:5, next:undefined});
  assert.ok(R.compare(example, 'Enough is enough please stop').ok);
});

test('a retry schedules a ten-minute review without double counting daily recognition', () => {
  const state = C.defaults(), item = items[0];
  C.answer(state, item, 1, noon - 1);
  assert.equal(C.metrics(items, state, noon).today, 0);
  assert.deepEqual(R.collected(items, state), []);
  C.answer(state, item, 0, noon);
  assert.equal(R.finish(state, item, true, noon), true);
  assert.equal(state.answers[item.id].firstCorrect, false);
  assert.equal(state.answers[item.id].dueAt, noon + tenMinutes);
  assert.deepEqual(C.review(items, state, noon + tenMinutes - 1), []);
  assert.deepEqual(C.review(items, state, noon + tenMinutes), [item]);
  // Another assisted round cannot postpone a review already scheduled sooner.
  C.answer(state, item, 0, noon + 1000);
  assert.equal(R.finish(state, item, true, noon + 1000), false);
  assert.equal(state.answers[item.id].dueAt, noon + tenMinutes);
  C.answer(state, item, 0, noon + tenMinutes);
  R.finish(state, item, false, noon + tenMinutes);
  assert.equal(C.metrics(items, state, noon + tenMinutes).today, 1);
  assert.equal(state.answers[item.id].reviews, 0);
  assert.deepEqual(R.collected(items, state), [item]);
  assert.equal(C.metrics(items, state, noon + day).today, 0);
  assert.equal(C.metrics(items, state, noon + day).recognized, 1);
});

test('unassisted success follows standard review timing until a hint shortens the interval', () => {
  const state = C.defaults(), item = items[0];
  C.answer(state, item, 0, noon);
  R.finish(state, item, false, noon);
  assert.equal(state.answers[item.id].dueAt, noon + day);
  C.answer(state, item, 0, noon + day);
  assert.equal(state.answers[item.id].reviews, 1);
  R.finish(state, item, true, noon + day);
  assert.equal(state.answers[item.id].reviews, 0);
  assert.equal(state.answers[item.id].dueAt, noon + day + tenMinutes);
  assert.equal(C.metrics(items, state, noon + day).today, 0);
});

test('legacy learning records gain a durable album that never expires or duplicates a card', () => {
  const [a,b] = items;
  const store = new Map([[C.KEY, JSON.stringify({favorites:{[a.id]:true}})]]);
  const storage = {getItem:k=>store.get(k), setItem:(k,v)=>store.set(k,v)};
  const first = C.read(storage);
  assert.deepEqual(first.postcards, {});
  R.finish(first, a, false, noon);
  assert.equal(C.write(storage, first), true);
  const later = C.read(storage);
  assert.equal(later.favorites[a.id], true);
  const afterBreak = noon + 90 * day;
  assert.equal(R.finish(later, a, true, afterBreak), false);
  assert.equal(R.finish(later, b, false, afterBreak + 1), true);
  C.write(storage, later);
  const saved = C.read(storage);
  assert.deepEqual(R.collected(items, saved), [a,b]);
  assert.equal(saved.postcards[a.id].earned, noon);
  assert.equal(saved.postcards[a.id].last, afterBreak);
  assert.deepEqual(C.normalize({postcards:[]}).postcards, {});
});

test('next round prioritizes overdue practice, unseen cards, then the least recent replay', () => {
  const state = C.defaults(), queue = C.rank(items, state, noon).slice(0, 4);
  const [a,b,c,d] = queue;
  const before = [...queue];
  for (const [i, item] of [a,b].entries()) {
    C.answer(state, item, 0, noon - i);
    R.finish(state, item, true, noon - i);
  }
  assert.equal(R.recommend(queue, state, null, noon), c);
  assert.equal(R.recommend(queue, state, null, noon + tenMinutes), b);
  assert.equal(R.recommend(queue, state, b.id, noon + tenMinutes), a);
  R.finish(state, c, false, noon + 1);
  R.finish(state, d, false, noon + 2);
  assert.equal(R.recommend(queue, state, null, noon + 3), b);
  assert.equal(R.recommend(queue, state, b.id, noon + 3), a);
  assert.equal(R.recommend([a], state, a.id, noon + 3), undefined);
  assert.deepEqual(queue, before);
});
