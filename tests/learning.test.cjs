const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const C = require('../learning-core.js');
test('a large flick steps once and consumes its tail even when it reaches the end', () => {
  const step = C.createWheelPager();
  assert.equal(step(720,0,1,3),1);
  assert.equal(step(120,40,2,3),0);
  assert.equal(step(20,110,2,3),0);
  assert.equal(step(60,340,2,3),null);
  assert.equal(step(-90,380,2,3),-1);
  assert.equal(step(-90,600,1,3),-1);
  assert.equal(step(-90,900,0,3),null);
});
test('small trackpad deltas accumulate only within the same direction and gesture', () => {
  const step = C.createWheelPager();
  assert.equal(step(-20,0,1,3),0);
  assert.equal(step(-10,300,1,3),0);
  assert.equal(step(20,320,1,3),0);
  assert.equal(step(12,340,1,3),1);
  assert.equal(step(-45,370,2,3),-1);
});
const lensIds = require('../media-resolver/lens-ids.json');
const { playableSource } = require('../media-resolver/api/lesson');
const context = {window:{}};
vm.runInNewContext(fs.readFileSync('video-data.js','utf8'),context);
vm.runInNewContext(fs.readFileSync('lesson-notes.js','utf8'),context);
const items = context.window.LEARN_VIDEO_DATA.items.map(item => {
  const note=context.window.LESSON_NOTES[item.id];
  assert.ok(note, `Missing editorial notes: ${item.id}`);
  return {...item,level:note[0],topic:note[1]};
});
test('every published video has valid learning notes and an answer',()=> {
  assert.ok(items.length>0);
  for(const item of items) {
    assert.ok([1,2,3].includes(item.level)); assert.ok(C.TOPICS.includes(item.topic));
    assert.ok(item.answers[item.correctIndex]);
    assert.ok(context.window.LESSON_MEANINGS[item.id], `Missing English meaning: ${item.id}`);
    assert.ok(context.window.LESSON_NOTES[item.id].slice(2).every(s=>typeof s==='string' && s.length));
  }
});
test('the full lesson catalog stays usable without signed URLs in the static assets', () => {
  assert.deepEqual([...items.map(item => item.id)].sort(), Object.keys(lensIds).sort());
  for (const item of items) {
    assert.match(item.sourceUrl, /^https:\/\/www\.zhihu\.com\/zvideo\/\d+$/);
    assert.equal(item.videoUrl, undefined);
  }
});
test('the media resolver prefers a usable stream and discards stale and foreign streams', () => {
  const now = 1_800_000_000_000;
  const fresh = 'https://vdn3.vzuu.com/clip.mp4?auth_key=1800003600-sample';
  assert.deepEqual(playableSource({
    SD: {play_url: 'https://vdn3.vzuu.com/clip.mp4?expiration=1799999999'},
    LD: {play_url: 'https://example.org/wrong.mp4'},
    HD: {play_url: fresh},
  }, now), {url: fresh, expiresAt: 1_800_003_600_000});
  assert.equal(playableSource({SD: {play_url: 'https://vdn3.vzuu.com/clip.mp4?expiration=1800000001'}}, now), null);
});
test('topic and learning stage materially change the leading recommendations',()=> {
  const daily=C.defaults(), food=C.normalize({...daily,topics:['food']});
  assert.equal(C.rank(items,food)[0].topic,'food');
  assert.equal(C.rank(items,daily)[0].level,1);
  const advanced=C.normalize({...daily,level:3,topics:['work']});
  assert.equal(C.rank(items,advanced)[0].id,'A020');
  assert.ok(!C.rank(items,daily).some(i=>i.topic==='culture'));
  assert.ok(C.rank(items,{...daily,topics:['culture']}).some(i=>i.topic==='culture'));
});
test('recent first attempts adapt difficulty; manual changes establish a fresh starting point',()=> {
  const s=C.defaults();const now=Date.now();
  for (let n=0;n<5;n++) C.answer(s,items[n],items[n].correctIndex,now+n);
  assert.equal(C.targetLevel(s),2);
  s.level=1;s.levelSetAt=now+10;
  assert.equal(C.targetLevel(s),1);
  for (let n=0;n<5;n++) C.answer(s,items[n],items[n].correctIndex,now+20+n);
  assert.equal(C.targetLevel(s),1, 'Reviewing old items must not undo a manual level reset');
});
test('first recognition, retry, and review do not inflate unique or daily progress',()=> {
  const s=C.defaults(),i=items[0],at=new Date(2026,8,15,12).getTime();
  C.answer(s,i,(i.correctIndex+1)%4,at);
  assert.equal(C.metrics(items,s,at).recognized,0);
  assert.ok(C.review(items,s,at).some(x=>x.id===i.id));
  C.answer(s,i,i.correctIndex,at+1);
  C.answer(s,i,i.correctIndex,at+2);
  assert.equal(C.metrics(items,s,at).today,1); assert.equal(s.answers[i.id].firstCorrect,false);
  assert.equal(s.answers[i.id].reviews,0);
  assert.equal(C.review(items,s,at+3).length,0);
  const later=at+2*86400000;
  assert.ok(C.due(i,s,later)); C.answer(s,i,i.correctIndex,later);
  assert.equal(C.metrics(items,s,later).today,0); assert.equal(C.metrics(items,s,later).recognized,1);
  assert.equal(s.answers[i.id].reviews,1);
  assert.ok(s.answers[i.id].dueAt>later+86400000);
});
test('quiz options can change order while answers retain their original meaning', () => {
  const item = {id: 'sample', answers: ['first', 'correct', '', 'last'], correctIndex: 1};
  const choices = C.questionChoices(item, () => 0);
  assert.deepEqual(choices.map(option => option.index), [1, 3, 0]);
  assert.equal(C.answer(C.defaults(), item, choices[0].index).correct, true);
  assert.equal(C.answer(C.defaults(), item, choices[1].index).correct, false);
});
test('every review has a new context in all supported languages and three usable choices', () => {
  const questions = context.window.REVIEW_QUESTIONS;
  for (const item of items) {
    const [prompts, choices] = questions[item.id];
    assert.ok(prompts.en.length > 15 && prompts.en !== item.prompt, item.id);
    assert.match(prompts.zh, /\p{Script=Han}/u, item.id);
    assert.match(prompts.ar, /\p{Script=Arabic}/u, item.id);
    assert.equal(new Set(choices).size, 3, item.id);
    assert.ok(choices.every(choice => choice.trim()), item.id);
  }
});
test('saved phrases remain reviewable and old learner records migrate without loss',()=> {
  const old={favorites:{A000:{at:10}},answers:{A001:{correct:true,at:20}},xp:40};
  const data=new Map([['lang','en'],['previousShortsState.v2',JSON.stringify(old)]]);
  const storage={get length(){return data.size;},key:i=>Array.from(data.keys())[i],getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const s=C.read(storage);assert.ok(s.favorites.A000);assert.ok(s.answers.A001.correct);
  assert.ok(C.review(items,s).some(i=>i.id==='A000'));
  assert.equal(s.onboarded,false);
  s.onboarded=true;
  assert.ok(C.write(storage,s));
  assert.equal(C.read(storage).onboarded,true);
  assert.deepEqual(JSON.parse(data.get('previousShortsState.v2')),old);
});
test('unavailable storage and invalid preferences do not prevent learning',()=> {
  const storage={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
  assert.deepEqual(C.read(storage).topics,['daily','food']);assert.equal(C.write(storage,C.defaults()),false);
  const s=C.normalize({level:99,topics:['invalid'],goal:-1,answers:null});assert.equal(s.level,1);assert.equal(s.goal,3);assert.deepEqual(s.answers,{});
});
