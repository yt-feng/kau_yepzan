const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
require('../quran-catalog.js');
require('../quran-reels.js');
require('../quran-topics.js');

const {QuranCatalog:catalog,QuranReels:reels,QuranTopics:{tags,labels}}=globalThis;
const sources=new Map(catalog.map(x=>[x.id,x]));
const extended=r=>Number(r.id)>=2&&Number(r.id)<=77;
const withTag=(tag,pool=reels)=>pool.filter(r=>tags[r.key].includes(tag)).map(r=>r.key).sort();
const originalTag=tag=>withTag(tag,reels.filter(r=>!extended(r)));

test('every reel key has a primary topic and at most three distinct related topics',()=>{
  assert.deepEqual(Object.keys(tags).sort(),reels.map(r=>r.key).sort());
  for(const [key,topics] of Object.entries(tags)){
    assert.ok(Array.isArray(topics)&&topics.length>=1&&topics.length<=4,key);
    assert.equal(new Set(topics).size,topics.length,key);
    for(const topic of topics){
      assert.match(topic,/^[a-z][A-Za-z]*$/);
      assert.ok(Object.hasOwn(labels,topic),key+' contains unknown topic '+topic);
    }
  }
  assert.deepEqual([...new Set(Object.values(tags).flat())].sort(),Object.keys(labels).sort());
});

test('label order matches the English, Chinese and Arabic catalog convention',()=>{
  const scripts=[/\p{Script=Latin}/u,/\p{Script=Han}/u,/\p{Script=Arabic}/u];
  for(const [tag,triple] of Object.entries(labels)){
    assert.equal(triple.length,3,tag);
    triple.forEach((label,i)=>{
      assert.match(label,scripts[i],tag);
      assert.equal(label,label.trim());
      assert.doesNotMatch(label,/[<>\r\n]/);
    });
  }
});

test('new passages use editorial tags for specific occasions and read-along as a standalone fallback',()=>{
  const features=require('../scripts/reels/highlights114.json');
  const highlights=new Map(features.map(f=>[[f.id,f.first,f.last].join('-'),f]));
  assert.equal(highlights.size,features.length);
  const selected=reels.filter(r=>extended(r)&&r.featured);
  assert.deepEqual(selected.map(r=>r.key).sort(),[...highlights.keys()].sort());
  assert.equal(new Set(selected.map(r=>r.id)).size,76);
  for(const r of reels){
    const subjects=tags[r.key];
    if(subjects.includes('recitation')){
      assert.ok(extended(r)&&!r.featured,r.key);
      assert.deepEqual(subjects,['recitation']);
    }
    if(!extended(r))continue;
    if(!r.featured){
      assert.ok(subjects.length<=3,r.key);
      continue;
    }
    const f=highlights.get(r.key);
    assert.equal(r.featured,true);
    assert.deepEqual(subjects,f.tags,r.key);
    for(const c of sources.get(r.id).cues.filter(c=>c.n>=r.first&&c.n<=r.last)){
      assert.equal(c.theme,true,r.key);
      assert.deepEqual(c.hint,f.hint,r.key);
    }
  }
});

test('specific occasions require a supplication or a curated verse, with distinct Fajr and after-prayer labels',()=>{
  for(const occasion of ['morning','evening','sleep','night','prayer','afterPrayer','fajr',
    'waking','fasting','pilgrimage','travel','meals','weather','health','leavingHome']){
    for(const reel of reels.filter(x=>tags[x.key].includes(occasion))){
      if(extended(reel))assert.equal(reel.featured,true,reel.key+' / '+occasion);
      else assert.equal(sources.get(reel.id).kind,'dua',reel.key+' / '+occasion);
    }
  }
  assert.deepEqual(withTag('fajr'),['OD-073']);
  assert.deepEqual(withTag('afterPrayer'),['62-10-10','OD-073']);
  for(const k of ['OD-059','OD-061']){
    assert.ok(tags[k].includes('prayer'));
    assert.match(sources.get(k).slug,/before-ending-the-prayer/);
  }
  assert.deepEqual(originalTag('sleep'),['OD-104','OD-105','OD-108','OD-113']);
  assert.deepEqual(originalTag('night'),['OD-104','OD-105','OD-108','OD-112','OD-113']);
  assert.deepEqual(originalTag('waking'),['OD-001','OD-003','OD-112']);
  assert.ok(tags['OD-086'].includes('morning')&&tags['OD-086'].includes('evening'));
  assert.ok(tags['OD-094'].includes('morning')&&!tags['OD-094'].includes('evening'));
  assert.ok(tags['OD-097'].includes('evening')&&!tags['OD-097'].includes('morning'));
  assert.ok(!tags['OD-215'].includes('fajr'));
});

test('travel, meals, home and family follow the explicit occasion',()=>{
  assert.deepEqual(originalTag('travel'),['OD-211','OD-212','OD-213','OD-215']);
  assert.deepEqual(originalTag('leavingHome'),['OD-016','OD-017']);
  assert.deepEqual(originalTag('fasting'),['OD-177','OD-184']);
  assert.deepEqual(originalTag('pilgrimage'),['OD-233','OD-235']);
  assert.deepEqual(originalTag('health'),['OD-147','OD-148']);
  assert.ok(tags['OD-146'].includes('family')&&tags['OD-146'].includes('protection'));
  assert.ok(tags['OD-180'].includes('meals')&&tags['OD-180'].includes('gratitude'));
  assert.ok(tags['OD-190'].includes('family')&&tags['OD-190'].includes('blessing'));
});

test('different passages in one chapter have distinct subjects, separate from scene artwork',()=>{
  assert.deepEqual(tags['94-5-6'],['hardship','calm']);
  assert.ok(!tags['94-7-8'].includes('hardship'));
  assert.ok(tags['96-1-5'].includes('learning'));
  assert.ok(tags['97-1-5'].includes('revelation'));
  assert.ok(tags['103-1-3'].includes('patience'));
  assert.ok(tags['107-1-3'].includes('kindness'));
  assert.ok(tags['107-4-7'].includes('worship'));
  assert.ok(tags['113-1-5'].includes('protection')&&tags['114-1-6'].includes('protection'));
  for(const key of ['79-15-19','79-20-26','91-11-15','105-1-5','111-1-5']){
    assert.equal(tags[key][0],'stories',key);
    assert.ok(!tags[key].includes('calm')&&!tags[key].includes('family'),key);
  }
});

test('topic data is available on window without a DOM or playback dependencies',()=>{
  const ctx={window:{}};
  runInNewContext(readFileSync(require.resolve('../quran-topics.js'),'utf8'),ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.QuranTopics)),{tags,labels});
});
