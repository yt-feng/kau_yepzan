const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const A=require('../arabic-core.js');
const file=name=>path.join(__dirname,'..',name);
const catalog={};
catalog.window=catalog;
for(const name of ['quran-catalog.js','quran-reels.js','arabic-data.js']){
  vm.runInNewContext(fs.readFileSync(file(name),'utf8'),catalog);
}
const lessons=JSON.parse(JSON.stringify(catalog.ArabicLessons));

test('every lesson points to the corresponding recitation, scene and unmodified verse',()=>{
  assert.equal(lessons.length,16);
  assert.equal(new Set(lessons.map(l=>l.id)).size,16);
  assert.equal(new Set(lessons.map(l=>l.chapter)).size,8);
  for(const l of lessons){
    assert.equal(l.id,l.chapter+'-'+l.verse);
    const chapter=catalog.QuranCatalog.find(c=>c.id===l.chapter);
    const cue=chapter.cues.find(c=>c.n===l.verse);
    const scene=catalog.QuranReels.find(r=>r.id===l.chapter&&r.first<=l.verse&&l.verse<=r.last);
    assert.equal(l.scene,scene.scene,l.id);
    assert.equal(l.title,chapter.title[1]);
    assert.equal(l.ar,cue.ar);
    assert.ok(Math.abs(l.duration-(cue.end-cue.start))<.0001);
    for(const suffix of ['.mp3','-slow.mp3']){
      assert.ok(fs.statSync(file('assets/arabic/'+l.id+suffix)).size>10000);
    }
    for(const ext of ['.mp4','.jpg'])assert.ok(fs.existsSync(file('assets/quran/'+l.scene+ext)));
  }
});

test('Latin prompts, focus words and segmented sounds agree with each other and the time windows',()=>{
  for(const l of lessons){
    const [a,b]=l.target;
    assert.ok(0<=a&&a<=b&&b<l.parts.length);
    const sounds=l.parts.map(p=>p[2]);
    assert.equal(sounds.slice(a,b+1).join('-'),l.focus);
    const groups=sounds.slice();
    for(const word of l.line.split(' ')){
      let current=groups.shift();
      while(groups.length&&current.length<word.length)current+='-'+groups.shift();
      assert.equal(current,word,l.id);
    }
    assert.equal(groups.length,0);
    let last=0;
    for(const [i,[from,to,sound]] of l.parts.entries()){
      assert.ok(from>=last&&from<to&&to<=l.duration,l.id);
      assert.equal(A.active(l,(from+to)/2),i);
      assert.match(sound,/^ʿ?\p{Script=Latin}[\p{Script=Latin}ʿ-]*$/u);
      last=to;
    }
    for(const text of [l.tip,l.meaning,l.gloss])assert.match(text,/\p{Script=Han}/u);
  }
});

test('the beginner plan contrasts short ma with long mā and joins the original word after imitation',()=>{
  assert.deepEqual(lessons.slice(0,2).map(l=>l.focus),['ma-li-ki','mā-li-ki']);
  const first=lessons[0];
  const units=(u,n)=>A.plan(first,u,n).map(e=>e.unit);
  assert.deepEqual(units('sound',3),[0,0,0,1,1,1,2,2,2,'word','word','word']);
  assert.deepEqual(units(0,3),[0,0,0]);
  assert.deepEqual(units('word',0),['word']);
  assert.deepEqual(units('verse',1),['verse']);
  assert.equal(A.gap(.2,true),.95);
  assert.ok(A.gap(2,true)>=2);
  assert.ok(A.gap(2,false)<.3);
});

test('unavailable and stale preferences fall back to a usable private first visit',()=>{
  const initial=A.read(undefined,lessons);
  assert.equal(initial.level,null);
  assert.equal(initial.original,false);
  assert.equal(initial.rate,.75);
  assert.equal(initial.repeat,3);
  assert.equal(A.write(undefined,initial),false);
  const raw={level:'unknown',last:'0-0',repeat:2,rate:9,heard:['114-2','114-2','xyz'],saved:'bad'};
  assert.deepEqual(A.read({getItem:()=>JSON.stringify(raw)},lessons),{...initial,heard:['114-2']});
});
