// Test the live controls and planner without decoding video.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const R=require('../arabic-review.js');
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const prefs='tiktalk.arabic.shorts.v1';

function feed(t,{query='',values={},level}={}){
  const {window:w}=new JSDOM(file('arabic.html'),{
    url:'https://tiktalk.ac/arabic.html?lang=zh'+query,runScripts:'outside-only',pretendToBeVisual:true
  });
  t.after(()=>w.close());
  for(const [key,value] of Object.entries(values))w.localStorage.setItem(key,JSON.stringify(value));
  w.HTMLMediaElement.prototype.play=async()=>{};
  w.HTMLMediaElement.prototype.pause=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  w.tiktalk={icon:()=>''};
  for(const script of ['learner.js','arabic-shorts-data.js','arabic-review.js','arabic-shorts.js'])w.eval(file(script));
  assert.ok(w.startArabicShorts(level?{profile:{level}}:null));
  const $=id=>w.document.getElementById(id);
  const click=id=>$(id).click();
  const end=()=>$('shortVideo').dispatchEvent(new w.Event('ended'));
  const current=()=>w.ArabicShorts.find(i=>i.id===$('shorts').dataset.short);
  const read=k=>JSON.parse(w.localStorage.getItem(k));
  return {w,$,click,end,current,read,items:w.ArabicShorts,model:()=>read(R.adaptKey),review:()=>read(R.key)};
}

test('passive views, skips, muted clips and extra repeats do not set proficiency',t=>{
  const {$,click,end,model,review}=feed(t,{level:'starter'});
  click('shortNext');click('shortMute');end();
  assert.ok($('shortKnow').disabled);
  click('shortKnow');click('shortMute');
  assert.equal(review().step,0);
  for(let n=0;n<5;n++){click('shortNext');end();}
  click('shortMore');
  assert.equal(review().step,5);
  assert.deepEqual(model(),{base:'sound',level:'sound',auto:true,recent:[]});
});

test('one vote per phrase, including alternate speakers, and spaced recall counts only when due',t=>{
  const {items}=feed(t);
  const [a,b,,other]=items;
  assert.equal(other.word,a.word);
  const before=R.record(R.read(null,items),a,'heard',100);
  const rating=R.assess(R.adapt(null,items,'sound'),a,'known',before,101);
  const replay=R.assess(rating,other,'known',before,102);
  assert.equal(replay.recent.length,1);
  assert.equal(R.assess(replay,b,'known',before,103).level,'sound');
  const recall=R.assess(rating,other,'known',before,before.words[a.word].dueAt);
  assert.equal(R.assess(recall,b,'known',before,700000).level,'word');
  assert.equal(R.assess(rating,b,'heard',before),rating);
});

test('feedback moves the next recommendation both ways, and corrections are reversible',t=>{
  const {w,$,current,click,end,model,review,items}=feed(t,{level:'starter'});
  for(let n=0;n<3;n++){
    assert.equal(current().level,'sound');
    end();click('shortKnow');
    if(n<2)click('shortNext');
  }
  assert.equal(model().level,'word');
  assert.match($('shortWhy').textContent,/常用词组/);
  click('shortKnow');
  assert.equal(model().level,'sound');
  assert.equal(review().words[current().word].rating,'heard');
  click('shortHard');click('shortKnow');
  assert.equal(review().step,3);
  assert.equal(review().words[current().word].count,1);
  assert.equal(review().words[current().word].rating,'known');
  assert.equal(R.adapt(w.localStorage,items,'sound').level,'word');
  for(let n=0;n<2;n++){
    click('shortNext');
    assert.equal(current().level,'word');
    end();click('shortHard');
    assert.equal(review().words[current().word].rating,'again');
  }
  assert.equal(model().level,'sound');
  assert.equal(review().step,5);
  click('shortNext');
  assert.equal(current().level,'sound');
});

test('manual selection locks difficulty independently from playback and retesting preserves progress',t=>{
  const {w,click,end,$,model,review,current,read}=feed(t,{level:'starter'});
  click('shortTune');
  $('shortLevel').value='word';
  $('shortLevel').dispatchEvent(new w.Event('change'));
  assert.equal($('shortAdapt').checked,false);
  assert.equal($('shortAuto').checked,true);
  click('shortApply');
  for(let n=0;n<2;n++){
    assert.equal(current().level,'word');
    end();click('shortHard');click('shortNext');
  }
  assert.equal(model().level,'word');
  assert.equal(model().auto,false);
  const values={[R.key]:review(),[R.adaptKey]:model(),[prefs]:read(prefs)};
  const direct=feed(t,{values,query:'&short=D25'});
  assert.equal(direct.current().id,'D25');
  direct.click('shortNext');
  assert.notEqual(direct.current().level,'verse');
  const fresh=feed(t,{values,level:'guided'});
  assert.deepEqual(fresh.model(),{base:'word',level:'word',auto:true,recent:[]});
  assert.deepEqual(fresh.review(),review());
});

test('stored votes are scoped to the placement level and known items, with storage fallback',t=>{
  const {w,items}=feed(t);
  const value={word:items[0].word,rating:'known',recall:false};
  const data={base:'sound',level:'sound',recent:[value,value,{word:'bogus',rating:'known'}]};
  R.saveAdapt(w.localStorage,data);
  assert.deepEqual(R.adapt(w.localStorage,items,'sound').recent,[value]);
  assert.deepEqual(R.adapt(w.localStorage,items,'verse'),{base:'verse',level:'verse',auto:true,recent:[]});
  assert.equal(R.saveAdapt(null,data),false);
  assert.equal(R.adapt(null,items,'bad').level,'sound');
});

test('the guided track can advance to short conversations and return to word practice',t=>{
  const {items}=feed(t);
  let model=R.adapt(null,items,'word');
  const before=R.read(null,items);
  const clips=level=>items.filter(i=>i.level===level);
  for(const item of clips('sound'))model=R.assess(model,item,'known',before);
  assert.equal(model.level,'word');
  for(const item of clips('word').slice(0,3))model=R.assess(model,item,'known',before);
  assert.equal(model.level,'verse');
  assert.equal(R.plan(items,before,model.level)[0].item.level,'verse');
  for(const item of clips('verse').slice(0,2))model=R.assess(model,item,'again',before);
  assert.equal(model.level,'word');
  assert.deepEqual(model.recent,[]);
});
