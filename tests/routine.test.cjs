const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const R = require('../routine.js');
const root = path.join(__dirname, '..');
const context = vm.createContext({window:{}});
for (const name of ['mandarin-data','study-data']) {
  vm.runInContext(fs.readFileSync(path.join(root, name+'.js'),'utf8'),context);
}
const {MANDARIN, TikStudyData} = context.window;

test('each routine covers the four real turns, their recordings and unambiguous contextual glosses',() => {
  for (const lesson of MANDARIN) {
    const cards = R.deck(lesson.id,TikStudyData.turns);
    assert.equal(cards.length,lesson.lines.length);
    for (const [i,{turn,part}] of cards.entries()) {
      assert.equal(turn.id,lesson.id+'-'+i);
      assert.equal(turn.zh,lesson.lines[i].zh);
      assert.ok(turn.parts.includes(part));
      assert.ok(turn.zh.includes(part.text) && part.en && part.ar && part.pinyin);
      assert.ok(fs.statSync(path.join(root,'assets/audio',turn.id+'.mp3')).size>1000);
      const options = R.choices(cards,i);
      assert.equal(options.length,3);
      assert.ok(options.includes(i));
      for (const lang of ['en','ar']) assert.equal(new Set(options.map(n=>cards[n].part[lang])).size,3);
    }
  }
});
test('switching exercises preserves locale, lesson, referral and fragment, then removes only practice',() => {
  const start = 'https://tiktalk.ac/mandarin.html?lang=ar&from=A018&lesson=tea#intro';
  let url = start;
  for (const name of ['listen','words','speak']) {
    url = R.route(url,'tea',name);
    assert.equal(url.searchParams.get('practice'),name);
    assert.equal(url.searchParams.getAll('practice').length,1);
  }
  assert.equal(R.route(url,'tea',null).href,start);
});
test('resume accepts valid local positions only for the current lesson',() => {
  const progress = {lesson:'friends',practice:'words',word:2,line:3};
  const empty = {word:0,line:0};
  assert.deepEqual(R.resume(progress,'friends',4),{word:2,line:3});
  assert.deepEqual(R.resume(progress,'metro',4),empty);
  assert.deepEqual(R.resume(null,'friends',4),empty);
  assert.deepEqual(R.resume({...progress,practice:'unknown'},'friends',4),empty);
  assert.deepEqual(R.resume({...progress,word:-2,line:4},'friends',4),empty);
  assert.deepEqual(R.resume({...progress,word:2.2,line:'3'},'friends',4),empty);
});
