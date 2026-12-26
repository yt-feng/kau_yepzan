const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const P=require('../chinese-core.js');
const C=require('../learning-core.js');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../chinese-data.js'),'utf8'),{window});
const source=P.catalog(Array.from(window.CHINESE_CLIPS));
const ranked=C.rank(source,C.defaults());
const ids=queue=>queue.map(item=>item.id);

test('deep links include every clip, even when the linked clip used to rank last',()=>{
  for(const item of source) {
    const queue=P.order(ranked,item.id);
    assert.equal(queue[0],item);
    assert.equal(queue.length,source.length);
    assert.deepEqual(queue.slice(1),ranked.filter(i=>i!==item));
  }
  assert.deepEqual(P.order(ranked,'unknown'),ranked);
  assert.deepEqual(P.order([],source[0].id),[]);
});

test('restore the current tab order only when its ids are valid and the active clip agrees',()=>{
  const saved=P.order(ranked,'C02');
  const active=saved[4].id;
  const snapshot={active,ids:ids(saved)};
  const refreshed=[...ranked].reverse();
  assert.deepEqual(P.order(refreshed,active,snapshot),saved);
  assert.equal(P.order(refreshed,'C02',snapshot)[0].id,'C02');
  for(const invalid of [[...snapshot.ids].fill(active),['unknown',...snapshot.ids.slice(1)],snapshot.ids.slice(1)]) {
    assert.deepEqual(P.order(refreshed,active,{active,ids:invalid}),P.order(refreshed,active));
  }
  const review=C.review(source,{...C.defaults(),favorites:{C01:true,C02:true}});
  assert.deepEqual(ids(P.order(review,'C02')),['C02','C01']);
  assert.deepEqual(ids(P.order(review,'C16')),['C01','C02']);
});

test('library lookup tolerates missing tones, punctuation, capitalization, vowels and spaces',()=>{
  const price=source.find(item=>item.id==='C02');
  for(const query of ['多少','duoshao qian','DuōshaoQIÁN','بِكَمْ هذَا','HOW MUCH','?',' ',price.creator]) {
    assert.ok(P.matches(price,query),query);
  }
  assert.equal(P.matches(price,'早上好'),false);
});

test('a vertical flick changes one lesson, a tap or horizontal drag does not',()=>{
  assert.equal(P.swipe(0,-96,600),1);
  assert.equal(P.swipe(1,96,600),-1);
  assert.equal(P.swipe(3,-12,320),0);
  assert.equal(P.swipe(120,120,450),0);
  assert.equal(P.swipe(-26,-48,320),1);
});

test('the selected distractor always has an Arabic and English explanation of its own',()=>{
  for(const item of source){
    assert.equal(item.meanings.length,item.answers.length);
    assert.deepEqual(item.meanings[item.correctIndex],[item.en,item.ar]);
    assert.equal(new Set(item.meanings.map(pair=>pair[0])).size,item.answers.length);
    for(const [en,ar] of item.meanings){
      assert.match(en,/[a-z]/i);
      assert.match(ar,/\p{Script=Arabic}/u);
    }
  }
});

test('playback uses safe defaults with blocked storage and restores valid saved settings',()=>{
  const blocked={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
  const state=P.read(blocked,'ar');
  assert.equal(state.muted,true);
  assert.equal(state.captions,'ar');
  assert.equal(state.pinyin,true);
  assert.equal(P.save(blocked,state),false);
  const saved=P.read({getItem:()=>JSON.stringify({muted:false,rate:.75,captions:'both'})},'zh');
  assert.equal(saved.rate,.75);
  assert.equal(saved.captions,'both');
  assert.equal(saved.muted,false);
});
