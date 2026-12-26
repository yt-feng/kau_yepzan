// Exercise player-to-coach handoff and queue updates without a real microphone.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const C=require('../learning-core.js'),P=require('../chinese-core.js');
const file=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function open(t,page,id,key,state){
  const w=new JSDOM(file(page),{url:'https://tiktalk.ac/'+page+'?lang=zh#'+id,runScripts:'outside-only',pretendToBeVisual:true}).window;
  const $=s=>w.document.querySelector(s), errors=[], requests=[],playing=new Set();
  w.addEventListener('error',e=>errors.push(e.error));
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLMediaElement.prototype.play=async function(){playing.add(this);};
  w.HTMLMediaElement.prototype.pause=function(){playing.delete(this);};
  w.HTMLMediaElement.prototype.load=()=>{};
  w.HTMLMediaElement.prototype.addTextTrack=undefined;
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.fetch=()=>new Promise(()=>{});
  w.localStorage.setItem(key,JSON.stringify(state));
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  for(const script of w.document.querySelectorAll('script[src]')){
    const src=script.getAttribute('src').split('?')[0];
    if(src.endsWith('/main.js'))w.VoiceCoach={open:q=>requests.push({q,active:playing.size})};
    w.eval(file(src));
  }
  return {w,$,requests,playing,read:()=>JSON.parse(w.localStorage.getItem(key))};
}

test('English voice button pauses the lesson and sample, opens exact line and reranks only the next clip',t=>{
  const seed=C.defaults();
  for(const id of ['A001','A009','A011'])C.answer(seed,{id,correctIndex:0},0);
  const {w,$,requests,playing,read}=open(t,'learn.html','A010',C.KEY,seed);
  const core=w.LearningCore;
  for(const id of ['A001','A009'])core.recordSpeech(id,{score:90,reliable:true});
  $('#lessonNotes [data-action=example]').click();
  assert.ok(playing.size);
  $('#lessonNotes [data-action=voice]').click();
  const {q,active}=requests[0];
  assert.equal(active,0);assert.equal(q.lang,'en');assert.equal(q.key,'A010');
  assert.equal(q.text,w.TikExamples.find(i=>i.id===q.key).en);
  assert.equal(q.url,'assets/listening/A010.mp3');
  q.onResult({score:94,reliable:false});
  assert.equal(core.targetLevel(read()),1);
  q.onResult({score:91,reliable:true});
  assert.equal(core.targetLevel(read()),2);
  assert.equal(w.location.hash,'#A010');
  $('#nextVideo').click();
  assert.equal(w.LESSON_NOTES[w.location.hash.slice(1)][0],2);
  assert.match($('.why-english').textContent,/进阶/);
  assert.deepEqual(read().shadowing,{});
  assert.equal(read().level,1);
  q.onResult({score:10,reliable:true});
  assert.equal(core.targetLevel(read()),2);
});

for(const [teach,id] of [['ar','C02'],['en','E08']])test('Mandarin '+teach+' voice feedback stays on its track and preserves captions',t=>{
  const seed=C.normalize({level:2,pinyin:true,captions:'both'});
  const {w,$,requests,playing,read}=open(t,'chinese.html',id,P.keyFor(teach),seed);
  for(const suffix of ['01','03'])w.LearningCore.recordSpeech(id[0]+suffix,{score:31,reliable:true});
  $('#zhPractice [data-do=loop]').click();
  assert.ok(playing.size);
  $('#zhPractice [data-do=voice]').click();
  const {q,active}=requests[0];
  assert.equal(active,0);
  const clip=w.ChinesePractice.items(teach).find(i=>i.id===id);
  assert.equal(q.lang,'zh');assert.equal(q.key,id);
  assert.equal(q.text,clip.zh);assert.equal(q.latin,clip.pinyin);
  assert.equal(q.url,'assets/chinese/'+id+'.mp3');
  q.onResult({score:40,reliable:true});
  assert.equal(w.location.hash,'#'+id);
  $('#zhStage [data-do=next]').click();
  assert.match($('.zh-reason').textContent,/巩固/);
  assert.ok(read().pinyin);assert.equal(read().captions,'both');
  assert.equal(read().level,2);assert.deepEqual(read().shadowing,{});
  assert.equal(w.localStorage.getItem('tiktalk.voice.zh-'+(teach==='en'?'ar':'en')+'.v1'),null);
});
