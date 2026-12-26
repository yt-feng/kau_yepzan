const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../quran-catalog.js');
require('../quran-reels.js');
require('../quran-feed.js');
require('../quran-topics.js');
require('../quran-core.js');
require('../quran-difficulty.js');
globalThis.QuranTimes={
  methods:[],getCity:id=>id==='test',
  calculate:()=>({ok:true,date:'2026-05-05',hour:5,minute:12,
    current:{id:'fajr',minutes:12},next:{id:'dhuhr',minutes:420}})
};
require('../quran-picks.js');
const {QuranFeed:F,QuranDifficulty:D,QuranPicks:P,QuranTopics:T}=globalThis;
const steady=()=>.5;
const model=()=>P.open(null,()=>+new Date(2026,4,5,10,0));
function size(r){
  const {cues}=F.cut(r),counts=cues.map(c=>c.ar.trim().split(/\s+/).length);
  return {lines:cues.length,longest:Math.max(...counts),words:counts.reduce((a,b)=>a+b),
    seconds:cues.at(-1).end-cues[0].start};
}

test('starter feed begins gently and keeps fresh scenes, short cues and navigation history',()=>{
  const deck=F.create('all',null,steady,D.wrap(model(),()=> 'starter'));
  const seen=[];
  for(let i=0;i<30;i++){
    const r=deck.at(),s=size(r);
    assert.ok(s.lines<=2&&s.longest<=9&&s.words<=11&&s.seconds<=(i<6?13:19),r.key);
    assert.ok(!seen.slice(-16).some(prev=>prev.scene===r.scene),r.scene);
    assert.ok(!seen.includes(r));seen.push(r);
    const preview=deck.at(1);
    assert.equal(deck.move(1),preview);
    assert.equal(deck.move(-1),r);
    assert.equal(deck.move(1),preview);
  }
});

test('level changes unplayed preview without replacing the requested verse or history',()=>{
  let level='starter';
  const wrapped=D.wrap(model(),()=>level);
  const deck=F.create('all','27-13-14',steady,wrapped);
  const pinned=deck.at(),preview=deck.at(1),stamp=wrapped.stamp;
  assert.equal(pinned.key,'27-13-14');
  assert.ok(size(preview).seconds<=13);
  level='guided';
  assert.notEqual(wrapped.stamp,stamp);
  const next=deck.at(1),s=size(next);
  assert.ok(s.lines<=4&&s.longest<=13&&s.words<=20&&s.seconds<=26);
  assert.equal(deck.move(1),next);
  level='independent';
  assert.equal(deck.move(-1),pinned);
  assert.equal(deck.move(1),next);
});

test('shorter eligible clips preserve prayer context and explicit preferences',()=>{
  const picks=model(),wrapped=D.wrap(picks,()=> 'starter');
  picks.setPlace({cityId:'test'});
  assert.equal(F.create('all',null,steady,wrapped).at().key,'OD-073');
  picks.setPlace(null);
  for(const focus of P.focusOptions){
    picks.setFocus(focus);
    const r=F.create('all',null,steady,wrapped).at();
    assert.ok(T.tags[r.key].includes(focus),focus);
    assert.ok(size(r).words<=11);
  }
});

test('ordered fallback serves the final long clip; independent passes candidate pool unchanged',()=>{
  let level='starter';
  const p=D.wrap({pick:pool=>pool},()=>level);
  const [short,medium,long]=['94-5-6','1-1-4','2-255-255'].map(key=>F.byKey.get(key));
  const pool=[long,medium,short];
  assert.deepEqual(p.pick(pool,[]),[short]);
  assert.deepEqual(p.pick([long,medium],[]),[medium]);
  assert.deepEqual(p.pick([long],[]),[long]);
  level='guided';
  assert.deepEqual(p.pick(pool,[]),[medium,short]);
  level='independent';
  assert.equal(p.pick(pool,[]),pool);
});
