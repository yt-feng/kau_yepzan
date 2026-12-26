// jsdom runs the course's actual scripts. No media, recording or network access.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const C=require('../learning-core.js');
const P=require('../chinese-core.js');
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
function start(t,page,query,key,seed={}){
  const w=new JSDOM(file(page),{url:'https://localhost/'+page+'?'+query,runScripts:'outside-only',pretendToBeVisual:true}).window;
  const $=s=>w.document.querySelector(s);
  const play=[],errors=[];
  w.addEventListener('error',e=>errors.push(e.error));
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLMediaElement.prototype.play=async function(){play.push(this);};
  w.HTMLMediaElement.prototype.load=w.HTMLMediaElement.prototype.pause=()=>{};
  w.HTMLMediaElement.prototype.addTextTrack=undefined;
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.fetch=()=>new Promise(()=>{});
  w.localStorage.setItem(key,JSON.stringify(seed));
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  for(const script of w.document.querySelectorAll('script[src]')) w.eval(file(script.getAttribute('src').split('?')[0]));
  return {w,$,play,read:()=>JSON.parse(w.localStorage.getItem(key))};
}
function viewed(w,v){
  Object.defineProperty(v,'duration',{value:10});
  v.currentTime=9;
  v.dispatchEvent(new w.Event('timeupdate'));
  Object.defineProperty(v,'played',{value:{length:2,start:i=>i?4:0,end:i=>i?9:3}});
  v.dispatchEvent(new w.Event('timeupdate'));
}
test('English deep link, actual time watched, read-along, quiz and a harder next clip',t=>{
  const seed=C.defaults();
  for(const id of ['A001','A009'])C.answer(seed,{id,correctIndex:0},0);
  seed.shadowing.A001={ok:true,at:Date.now()};
  const {w,$,play,read}=start(t,'learn.html','lang=zh#A010',C.KEY,seed);
  assert.equal(w.location.hash,'#A010');
  assert.match($('#feedPosition').textContent,/^1 ?\//);
  const v=$('.is-current video');
  v.addEventListener('timeupdate',()=>assert.equal(read().completed.A010,undefined),{once:true});
  viewed(w,v);
  assert.ok(read().completed.A010);
  $('#lessonNotes [data-action=example]').click();
  assert.ok($('#readAlong').hidden);
  play.at(-1).dispatchEvent(new w.Event('ended'));
  assert.ok(!$('#readAlong').hidden);
  $('#readAlong [data-ok=yes]').click();
  assert.equal(read().shadowing.A010.ok,true);
  $('.short-actions [data-action=quiz]').click();
  const answer=w.LEARN_VIDEO_DATA.items.find(i=>i.id==='A010').correctIndex;
  $('#lessonAnswers [data-answer="'+answer+'"]').click();
  assert.equal(C.targetLevel(read()),2);
  $('#continueLearning').click();
  assert.equal(w.LESSON_NOTES[w.location.hash.slice(1)][0],2);
  assert.match($('.why-english').textContent,/进阶/);
  assert.equal(read().level,1);
});
test('The English listening round saves the use of a clue on the first try',t=>{
  const {w,$,read}=start(t,'learn.html','lang=ar&play=round#A010',C.KEY);
  $('[data-r=type]').click();$('[data-r=peek]').click();
  $('#roundInput').value=w.TikExamples.find(i=>i.id==='A010').en;
  $('#roundInput').dispatchEvent(new w.Event('input'));
  $('[data-r=check]').click();$('[data-pick="0"]').click();
  assert.ok(read().answers.A010.firstHelp);
  assert.ok(read().answers.A010.firstCorrect);
});
for(const [track,id] of [['en','E08'],['ar','C02']])test('Mandarin, taught in '+track+' • shadowing feedback and easier next recommendation',t=>{
  const seed=C.normalize({level:2,pinyin:true,captions:'both'});
  for(const suffix of ['01','03'])seed.shadowing[id[0]+suffix]={at:Date.now(),ok:false};
  const {w,$,play,read}=start(t,'chinese.html','lang=zh#'+id,P.keyFor(track),seed);
  $('#zhPractice [data-do=loop]').click();
  assert.ok($('#zhReadAlong').hidden);
  viewed(w,play.at(-1));
  assert.ok(!$('#zhReadAlong').hidden);
  $('#zhReadAlong [data-ok=no]').click();
  assert.equal(read().shadowing[id].ok,false);
  assert.equal(C.targetLevel(read()),1);
  $('#zhStage [data-do=next]').click();
  assert.match($('.zh-reason').textContent,/巩固/);
  assert.ok(read().pinyin);assert.equal(read().captions,'both');
  assert.equal(read().level,2);
  assert.equal(w.localStorage.getItem(P.keyFor(track==='en'?'ar':'en')),null);
});
