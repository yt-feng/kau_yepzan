// Run with jsdom 26 on NODE_PATH and node --test tests/arabic-flows.cjs.
// Use the actual page, lesson data, controls and sequencer. Media, the network
// and time are simulated so no file is played and no timer needs a real wait.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const {key}=require('../arabic-core.js');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function near(actual,expected) {
  assert.ok(Math.abs(actual-expected)<1e-7,actual+' should be '+expected);
}

function virtualAudio(w) {
  let now=0, serial=0, voice=null;
  const requests=[], starts=[], responses=[], frames=new Map(), timers=new Map();
  w.requestAnimationFrame=fn=>{frames.set(++serial,fn);return serial;};
  w.cancelAnimationFrame=id=>frames.delete(id);
  w.setTimeout=(fn,ms)=>{timers.set(++serial,{fn,at:now+ms/1000});return serial;};
  w.clearTimeout=id=>timers.delete(id);
  w.HTMLMediaElement.prototype.play=async function(){this.running=true;};
  w.HTMLMediaElement.prototype.pause=function(){this.running=false;};
  // The fetch stub resolves or fails on demand, outside the playback clock.
  w.AbortSignal.timeout=()=>new w.AbortController().signal;
  w.fetch=async url=>{
    requests.push(url);
    const result=await responses.shift();
    return {ok:result!=='http',arrayBuffer:async()=>({url,result})};
  };
  w.AudioContext=class {
    get currentTime(){return now;}
    async resume(){}
    async decodeAudioData({url,result}){
      if(result==='decode')throw Error('decode failure');
      const match=/^assets\/arabic\/(\d+-\d+)(-slow)?\.mp3$/.exec(url);
      const lesson=w.ArabicLessons.find(l=>l.id===match[1]);
      return {url,duration:result==='short'?0.01:lesson.duration/(match[2] ? .75 : 1)};
    }
    createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}};}
    createBufferSource(){
      return {
        connect(){}, disconnect(){this.disconnected=true;},
        start(at,offset,duration){
          Object.assign(this,{at,offset,duration});
          starts.push(this);
          voice=this;
        },
        stop(){this.stopped=true;if(voice===this)voice=null;}
      };
    }
  };
  return {
    requests,starts,responses,
    get voice(){return voice;},
    get waiting(){return timers.size;},
    sample(elapsed){
      assert.ok(voice&&elapsed>=0&&elapsed<voice.duration);
      now=voice.at+elapsed;
      const callbacks=[...frames.values()];
      assert.equal(callbacks.length,1);
      frames.clear();
      callbacks.forEach(fn=>fn(now*1000));
    },
    end(){
      const v=voice;
      assert.ok(v,'expected a scheduled recording');
      now=v.at+v.duration;
      voice=null;
      v.onended();
      assert.equal(frames.size,0);
      assert.ok(v.disconnected);
    },
    gap(seconds){
      assert.equal(timers.size,1,'one pause between recordings');
      const [[id,timer]]=[...timers];
      near(timer.at-now,seconds);
      assert.equal(voice,null);
      timers.delete(id);
      now=timer.at;
      timer.fn();
    },
    idle(){
      assert.equal(voice,null);
      assert.equal(timers.size,0);
      assert.equal(frames.size,0);
    }
  };
}

async function launch(t,{query='',seed,blocked=false}={}){
  const dom=new JSDOM(read('arabic.html'),{
    url:'https://tiktalk.ac/arabic.html?'+(query.includes('mode=')?'':'mode=listen&')+query,runScripts:'outside-only',pretendToBeVisual:true
  });
  const w=dom.window,d=w.document,audio=virtualAudio(w),errors=[];
  const $=s=>d.querySelector(s), all=s=>Array.from(d.querySelectorAll(s));
  w.addEventListener('error',event=>errors.push(event.error));
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  if(seed!==undefined)w.localStorage.setItem(key,typeof seed==='string'?seed:JSON.stringify(seed));
  if(blocked)Object.defineProperty(w,'localStorage',{get(){throw new w.DOMException('blocked','SecurityError');}});
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  for(const script of all('script[src]'))w.eval(read(script.getAttribute('src').split('?')[0]));
  await tick();
  const click=async selector=>{
    const el=$(selector);
    assert.ok(el,selector);
    el.click();await tick();
  };
  const select=async(selector,value)=>{
    const el=$(selector);
    el.value=String(value);
    assert.equal(el.value,String(value));
    el.dispatchEvent(new w.Event('change',{bubbles:true}));await tick();
  };
  const state=()=>JSON.parse(w.localStorage.getItem(key));
  const lesson=()=>w.ArabicLessons.find(x=>x.id===new URL(w.location.href).searchParams.get('lesson'));
  return {w,d,$,all,click,select,state,lesson,audio,lessons:w.ArabicLessons};
}

// Compute the expected interval from the published marks independently of the
// player's plan. Slow files use a longer time axis, including the start offset.
function expectSpan(audio,lesson,unit,rate) {
  const {voice}=audio;
  assert.ok(voice,'expected audio for '+lesson.id+' / '+unit);
  const [first,last]=typeof unit==='number'?[unit,unit]:lesson.target;
  const from=unit==='verse'?0:lesson.parts[first][0];
  const to=unit==='verse'?lesson.duration:lesson.parts[last][1];
  assert.equal(voice.buffer.url,'assets/arabic/'+lesson.id+(rate===1?'':'-slow')+'.mp3');
  near(voice.offset,from/rate);
  near(voice.duration,(to-from)/rate);
  assert.ok(voice.offset>=0&&voice.duration>0&&voice.offset+voice.duration<=voice.buffer.duration+1e-7);
  return voice;
}

test('first visit • preview all three stages without saving a level or marking a lesson heard',async t=>{
  const {w,d,$,all,click,audio,state,lessons}=await launch(t,{query:'lang=en'});
  const first=lessons[0];
  assert.equal(d.documentElement.lang,'zh');
  assert.deepEqual(all('[name=stage]').map(el=>el.value),['sound','word','verse']);
  assert.equal($('[name=stage]:checked').value,'sound');
  assert.ok($('#earStar').hidden&&$('#earOriginal').hidden);
  assert.equal($('#earLatin').dir,'ltr');
  assert.equal($('#earMeaning').textContent,first.meaning);
  assert.equal(audio.requests.length,0);
  await click('#earDemo');
  const sample=expectSpan(audio,first,first.target[0],.75);
  assert.equal($('#earScene').muted,true);
  assert.equal($('#earScene').running,true);
  await click('#earDemo');
  assert.ok(sample.stopped);
  audio.idle();
  await click('[name=stage][value=word]');
  await click('#earDemo');
  expectSpan(audio,first,'word',.75);
  audio.end();audio.gap(.28);audio.idle();
  await click('[name=stage][value=verse]');
  assert.equal($('#earMeaning').textContent,first.gloss);
  assert.deepEqual(all('#earLatin .ear-word').map(x=>x.textContent),['ma·li·ki','n-nās']);
  await click('#earDemo');
  expectSpan(audio,first,'verse',1);
  audio.end();audio.gap(.28);audio.idle();
  assert.equal(state(),null);
  await click('#earBegin');
  assert.equal(state().level,'verse');
  assert.equal($('#earRate').value,'1');
  assert.equal($('#earTimes').value,'1');
  assert.equal(state().heard.length,0);
  assert.equal(new URL(w.location.href).searchParams.get('lesson'),first.id);
  assert.equal($('#earScene').getAttribute('src'),'assets/quran/'+first.scene+'.mp4');
});

test('beginner • syllables first, then the joined word, with timed highlighting and a turn to speak',async t=>{
  const {click,$,audio,state,lesson}=await launch(t);
  await click('#earBegin');
  const l=lesson();
  assert.equal(state().level,'sound');
  assert.equal($('#earRate').value,'0.75');
  assert.equal($('#earTimes').value,'3');
  assert.equal($('#earGap').checked,true);
  assert.equal($('#earPlay').getAttribute('aria-pressed'),'true');
  for(const unit of [0,1,2,'word']){
    for(let round=1;round<=3;round++){
      const voice=expectSpan(audio,l,unit,.75);
      assert.ok($('#earState').textContent.includes(round+' / 3'));
      audio.sample(voice.duration/2);
      const syllable=unit==='word'?1:unit;
      assert.ok($('#earLatin [data-beat="'+syllable+'"].sounding'));
      assert.ok($('[data-sound="'+syllable+'"].sounding'));
      near(Number($('#earMeter i').style.transform.slice(7,-1)),.5);
      audio.end();
      assert.equal($('.sounding'),null);
      assert.match($('#earState').textContent,/轮到你/);
      assert.deepEqual(state().heard,unit==='word'?[l.id]:[]);
      audio.gap(Math.max(.95,voice.duration+.4));
    }
  }
  audio.idle();
  assert.equal(audio.requests.length,1);
  assert.equal(audio.starts.length,12);
  assert.match($('#earCount').textContent,/已听 1 /);
  assert.equal($('#earPlay').getAttribute('aria-pressed'),'false');
  assert.equal($('#earScene').running,false);
});

test('changing speed and repeats restarts exactly the selected syllable, without advancing or crediting a verse',async t=>{
  const {click,select,$,audio,lesson,state}=await launch(t,{query:'lesson=94-4',seed:{level:'word',advance:true}});
  const l=lesson(),i=l.target[1];
  assert.ok(i>0);
  await click('[data-sound="'+i+'"]');
  const slow=expectSpan(audio,l,i,.75);
  await select('#earRate',1);
  assert.ok(slow.stopped&&slow.disconnected);
  expectSpan(audio,l,i,1);
  await select('#earTimes',5);
  await click('#earGap');
  for(let round=1;round<=5;round++){
    expectSpan(audio,l,i,1);
    audio.end();
    assert.doesNotMatch($('#earState').textContent,/轮到你/);
    audio.gap(.28);
  }
  audio.idle();
  assert.equal(audio.requests.length,2);
  assert.equal(lesson().id,l.id);
  assert.deepEqual(state().heard,[]);
  await click('#earJoin');
  expectSpan(audio,l,'verse',1);
  await click('#earPlay');audio.idle();
  await click('#earPlay');
  expectSpan(audio,l,'word',1);
});

test('original text, full-speed preview, changing stage and listening outside the focus word',async t=>{
  const {click,$,all,audio,lesson,state}=await launch(t,{query:'lesson=94-4',seed:{level:'sound',repeat:5}});
  const l=lesson();
  assert.equal($('#earOriginal').hidden,true);
  await click('#earShow');
  assert.equal(state().original,true);
  assert.equal($('#earOriginal').hidden,false);
  assert.equal($('#earOriginal').textContent,l.ar);
  assert.equal($('#earOriginal').dir,'rtl');
  const link=new URL($('#earSource').href);
  assert.equal(link.searchParams.get('clip'),String(l.chapter));
  assert.equal(link.searchParams.get('verse'),String(l.verse));
  await click('#earDemo');
  expectSpan(audio,l,'verse',1);
  assert.equal($('#earMeaning').textContent,l.gloss);
  await click('#earDemo');
  audio.idle();
  assert.equal($('#earMeaning').textContent,l.meaning);
  assert.deepEqual(state().heard,[]);
  assert.equal(state().rate,.75);
  assert.equal(state().repeat,5);
  await click('#earJoin');
  expectSpan(audio,l,'word',.75);
  await click('#earLevel');
  await click('[name=stage][value=verse]');
  await click('#earCancel');
  assert.equal(state().level,'sound');
  assert.equal($('#earOriginal').hidden,false);
  await click('#earLevel');await click('[name=stage][value=verse]');await click('#earBegin');
  assert.equal(state().level,'verse');
  assert.equal(state().repeat,1);
  assert.equal(all('[data-sound]').length,l.parts.length);
  await click('[data-sound="0"]');
  const syllable=expectSpan(audio,l,0,1);
  audio.sample(syllable.duration/2);
  assert.ok($('#earLatin [data-beat="0"].sounding'));
  assert.equal($('#earMeaning').textContent,l.gloss);
  await click('#earJoin');
  expectSpan(audio,l,'word',1);
});

test('continuous replay and auto-advance are mutually exclusive, and stopping in the gap cancels replay',async t=>{
  const {click,select,$,audio,lesson,state}=await launch(t,{seed:{level:'word',repeat:0,advance:true,gap:false}});
  const l=lesson();
  assert.equal($('#earTimes').value,'0');
  assert.equal($('#earAuto').checked,false);
  await click('#earPlay');
  for(let i=0;i<7;i++){
    expectSpan(audio,l,'word',.75);
    assert.match($('#earState').textContent,/循环/);
    audio.end();audio.gap(.28);
  }
  assert.equal(lesson().id,l.id);
  assert.deepEqual(state().heard,[l.id]);
  audio.end();
  assert.equal(audio.waiting,1);
  await click('#earPlay');audio.idle();
  await click('#earAuto');
  assert.equal(state().repeat,3);
  assert.equal(state().advance,true);
  await select('#earTimes',0);
  assert.equal(state().advance,false);
  await click('#earPlay');
  expectSpan(audio,l,'word',.75);
  await click('#earPlay');audio.idle();
});

test('automatic next lesson follows the final pause, manual paging wraps, and the last lesson stops',async t=>{
  const {click,$,audio,lesson,lessons,state}=await launch(t,{seed:{level:'verse',rate:1,repeat:1,advance:true,gap:true}});
  const first=lessons[0],last=lessons.at(-1);
  assert.ok($('#earBack').disabled);
  await click('#earPlay');
  expectSpan(audio,first,'verse',1);
  audio.end();
  assert.equal(lesson().id,first.id);
  assert.equal(audio.starts.length,1);
  audio.gap(Math.min(7,first.duration+.4));await tick();
  expectSpan(audio,lessons[1],'verse',1);
  assert.equal(state().last,lessons[1].id);
  await click('#earBack');
  expectSpan(audio,first,'verse',1);
  await click('#earList');
  audio.idle();
  await click('[data-choice="'+(lessons.length-1)+'"] b');
  assert.equal($('#earLibrary').open,false);
  assert.equal(lesson().id,last.id);
  expectSpan(audio,last,'verse',1);
  audio.end();audio.gap(Math.min(7,last.duration+.4));await tick();
  audio.idle();
  assert.equal(lesson().id,last.id);
  assert.match($('#earState').textContent,/最后一课/);
  await click('#earNext');
  expectSpan(audio,first,'verse',1);
  assert.ok($('#earBack').disabled);
  assert.deepEqual(state().heard,[first.id,last.id]);
});

test('saved library opens from its link, filters, keeps the current lesson, and removes bookmarks',async t=>{
  const {click,$,all,state,lesson,lessons,audio}=await launch(t,{
    query:'mode=saved&lesson=1-4',seed:{level:'word',last:'114-2',saved:['114-2','114-2','bad','1-4'],heard:['1-4']}
  });
  assert.ok($('#earLibrary').open&&$('#earOnly').checked);
  assert.equal(all('#earRows button').length,2);
  assert.equal($('#earRows [aria-current=true]').dataset.choice,'1');
  assert.match($('#earRows [aria-current=true] small').textContent,/听过/);
  assert.equal(state().last,'1-4');
  await click('[data-choice="0"]');
  assert.equal(lesson().id,lessons[0].id);
  assert.equal($('#earStar').getAttribute('aria-pressed'),'true');
  await click('#earStar');
  assert.deepEqual(state().saved,['1-4']);
  await click('#earNext');
  await click('#earStar');
  assert.deepEqual(state().saved,[]);
  await click('#earList');
  audio.idle();
  assert.equal(all('#earRows button').length,lessons.length);
  await click('#earOnly');
  assert.match($('#earRows').textContent,/没有收藏/);
  await click('#earClose');
  assert.equal($('#earLibrary').open,false);
  await click('#earStar');
  assert.deepEqual(state().saved,['1-4']);
  const restored=await launch(t,{seed:state()});
  assert.equal(restored.lesson().id,'1-4');
  assert.equal(restored.$('#earStar').getAttribute('aria-pressed'),'true');
  restored.audio.idle();
});

test('storage • malformed JSON, invalid values and disabled localStorage still allow a new session',async t=>{
  const malformed=await launch(t,{query:'lesson=unknown',seed:'{"level":'});
  assert.ok(malformed.$('#earBegin'));
  await malformed.click('[name=stage][value=word]');await malformed.click('#earBegin');
  assert.equal(malformed.state().level,'word');
  assert.equal(malformed.lesson().id,malformed.lessons[0].id);
  const bad=await launch(t,{seed:{level:'verse',last:'invalid',heard:['114-2',null,'114-2','bogus'],saved:{},repeat:-2,rate:5}});
  assert.deepEqual(bad.state().heard,['114-2']);
  assert.deepEqual(bad.state().saved,[]);
  assert.equal(bad.state().last,bad.lessons[0].id);
  assert.equal(bad.state().rate,1);
  assert.equal(bad.state().repeat,1);
  const blocked=await launch(t,{blocked:true});
  await blocked.click('#earBegin');
  assert.equal(blocked.$('#earLocal').hidden,false);
  expectSpan(blocked.audio,blocked.lessons[0],0,.75);
  await blocked.click('#earNext');
  assert.equal(blocked.lesson().id,blocked.lessons[1].id);
  await blocked.click('#earStar');
  assert.equal(blocked.$('#earStar').getAttribute('aria-pressed'),'true');
});

test('loading interruption • a late response cannot restart an old lesson after paging, Escape, hiding or leaving',async t=>{
  const {click,$,audio,lessons,w,d}=await launch(t,{seed:{level:'word'}});
  let resolve;
  audio.responses.push(new Promise(done=>{resolve=done;}));
  await click('#earPlay');
  assert.equal(audio.voice,null);
  await click('#earNext');
  const next=expectSpan(audio,lessons[1],'word',.75);
  resolve();await tick();
  assert.equal(audio.voice,next);
  assert.equal(audio.starts.length,1);
  d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));
  audio.idle();
  assert.equal($('#earPlay').getAttribute('aria-pressed'),'false');
  await click('#earPlay');
  Object.defineProperty(d,'hidden',{value:true,configurable:true});
  d.dispatchEvent(new w.Event('visibilitychange'));
  audio.idle();
  Object.defineProperty(d,'hidden',{value:false});
  await click('#earPlay');
  w.dispatchEvent(new w.Event('pagehide'));
  audio.idle();
});

for(const failure of ['http','decode','short'])test('audio recovery • '+failure+' errors expose the original file and retry the same segment',async t=>{
  const {click,$,audio,lesson,state}=await launch(t,{query:'lesson=94-4',seed:{level:'sound',repeat:1}});
  const l=lesson(),i=l.target[1];
  audio.responses.push(failure);
  await click('[data-sound="'+i+'"]');
  assert.equal($('#earError').hidden,false);
  assert.equal($('#earError a').getAttribute('href'),'assets/arabic/'+l.id+'.mp3');
  assert.equal($('#earPlay').getAttribute('aria-pressed'),'false');
  assert.deepEqual(state().heard,[]);
  audio.idle();
  await click('#earRetry');
  assert.equal(audio.requests.length,2);
  assert.equal($('#earError').hidden,true);
  expectSpan(audio,l,i,.75);
});

test('every lesson • the recording, word boundaries, picture and original stay together when navigating',async t=>{
  const {click,$,audio,lessons,state}=await launch(t,{seed:{level:'verse',original:true,repeat:1}});
  for(const [index,l] of lessons.entries()){
    await click(index?'#earNext':'#earPlay');
    expectSpan(audio,l,'verse',1);
    assert.equal(state().last,l.id);
    assert.equal($('#earOriginal').hidden,false);
    assert.equal($('#earOriginal').textContent,l.ar);
    assert.equal($('#earScene').getAttribute('src'),'assets/quran/'+l.scene+'.mp4');
    assert.equal($('#earScene').getAttribute('poster'),'assets/quran/'+l.scene+'.jpg');
    await click('#earJoin');
    expectSpan(audio,l,'word',1);
    assert.equal($('#earMeaning').textContent,l.meaning);
  }
  assert.equal(audio.requests.length,lessons.length);
  assert.deepEqual(state().heard,[]);
});

test('single-syllable focus plays once without a duplicate word, and the additional button opens the verse',async t=>{
  const {click,audio,lesson,state}=await launch(t,{query:'lesson=109-2',seed:{level:'sound',repeat:1,gap:false}});
  const l=lesson();
  assert.equal(l.target[0],l.target[1]);
  await click('#earPlay');
  expectSpan(audio,l,l.target[0],.75);
  audio.end();audio.gap(.28);
  audio.idle();
  assert.equal(audio.starts.length,1);
  assert.deepEqual(state().heard,[l.id]);
  await click('#earJoin');
  expectSpan(audio,l,'verse',.75);
});
