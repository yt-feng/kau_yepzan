// Exercise the shipped HTML and scripts with virtual video events and a
// controllable clock. No playback, browser process or network access needed.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const R=require('../arabic-review.js');
const earKey=require('../arabic-core.js').key;
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function clock(w){
  let serial=0,now=0;
  const pending=new Map();
  w.setTimeout=(fn,delay=0,...args)=>{
    const id=++serial;
    pending.set(id,{when:now+delay,call:()=>fn(...args)});
    return id;
  };
  w.clearTimeout=id=>pending.delete(id);
  w.requestAnimationFrame=fn=>w.setTimeout(()=>fn(now),16);
  w.cancelAnimationFrame=w.clearTimeout;
  w.performance.now=()=>now;
  return async function advance(ms){
    const stop=now+ms;
    let count=0;
    for(;;){
      const event=[...pending].sort((a,b)=>a[1].when-b[1].when)[0];
      if(!event||event[1].when>stop)break;
      assert.ok(++count<1000,'unexpected timer loop');
      const [id,{when,call}]=event;
      pending.delete(id);now=when;
      call();await Promise.resolve();
    }
    now=stop;await tick();
  };
}

function videoStub(w,denyOnce){
  const proto=w.HTMLMediaElement.prototype,starts=[];
  const emit=(el,name)=>el.dispatchEvent(new w.Event(name));
  const src=Object.getOwnPropertyDescriptor(proto,'src');
  Object.defineProperties(proto,{
    // jsdom does not implement a resource change, including its time reset.
    src:{get:src.get,set(value){src.set.call(this,value);this.load();}},
    currentSrc:{get(){return this.src;}},
    paused:{get(){return !this.running;}},
    ended:{get(){return !!this.complete;}},
    duration:{get(){return w.ArabicShorts?.find(item=>this.src.endsWith('/'+item.id+'.mp4'))?.duration||60;}},
    readyState:{get(){return this.src?4:0;}}
  });
  proto.load=function(){
    this.running=false;this.complete=false;this.currentTime=0;
  };
  proto.pause=function(){
    if(!this.paused){this.running=false;emit(this,'pause');}
  };
  proto.play=async function(){
    if(denyOnce){denyOnce=false;throw new w.DOMException('Tap required','NotAllowedError');}
    starts.push({src:this.src,time:this.currentTime,rate:this.playbackRate,muted:this.muted});
    this.complete=false;
    if(this.paused){this.running=true;emit(this,'play');emit(this,'playing');}
  };
  return {
    starts,
    async time(el,seconds){
      el.currentTime=seconds;
      emit(el,'timeupdate');
      await tick();
    },
    async end(el){
      assert.equal(el.paused,false,'only a playing clip can finish');
      el.currentTime=el.duration;
      el.complete=true;el.running=false;
      emit(el,'timeupdate');emit(el,'pause');emit(el,'ended');
      await tick();
    }
  };
}

async function open(t,{query='lang=zh',records={},blocked=false,denyOnce=false,first=false}={}){
  const errors=[],console=new VirtualConsole();
  console.on('jsdomError',error=>errors.push(error));
  const dom=new JSDOM(file('arabic.html'),{
    url:'https://tiktalk.ac/arabic.html?'+query,runScripts:'outside-only',
    pretendToBeVisual:true,virtualConsole:console
  });
  const w=dom.window,d=w.document,$=s=>d.querySelector(s),all=s=>Array.from(d.querySelectorAll(s));
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  const advance=clock(w),media=videoStub(w,denyOnce);
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  for(const [key,value] of Object.entries(records)){
    w.localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value));
  }
  if(blocked)Object.defineProperty(w,'localStorage',{get(){throw new w.DOMException('Unavailable','SecurityError');}});
  for(const node of all('script[src]'))w.eval(file(node.getAttribute('src').split('?')[0]));
  await tick();
  if(!first)$('#twSkip')?.click();
  const video=$('#shortVideo'),items=w.ArabicShorts;
  async function click(selector){
    const el=$(selector);
    assert.ok(el,selector);
    el.click();await tick();
  }
  const stored=key=>JSON.parse(w.localStorage.getItem(key));
  const state=()=>R.read(w.localStorage,items);
  const time=seconds=>media.time(video,seconds), end=()=>media.end(video);
  const current=()=>items.find(item=>video.src.endsWith('/assets/arabic/shorts/'+item.id+'.mp4'));
  async function start(){
    if(video.paused)await click('#shortPlay');
    assert.equal(video.paused,false);
  }
  function select(selector,value){
    const el=$(selector);
    el.value=value;
    assert.equal(el.value,value);
    el.dispatchEvent(new w.Event('change',{bubbles:true}));
  }
  return {w,d,$,all,video,items,click,stored,state,time,end,advance,current,start,select,starts:media.starts};
}

test('first visit goes directly to a beginner video with Latin prompts and Chinese meaning',async t=>{
  const {$,video,items,state,stored}=await open(t);
  assert.equal($('#shorts').hidden,false);
  assert.equal($('#earStage').hidden,true);
  assert.equal($('#shortSettings').open,false);
  assert.equal(stored(earKey),null);
  assert.equal(state().step,0);
  const [{item}]=R.plan(items,state(),'sound');
  assert.equal(item.level,'sound');
  assert.ok(video.src.endsWith('/assets/arabic/shorts/'+item.id+'.mp4'));
  assert.equal(video.playsInline,true);
  assert.equal($('#shortScript').hidden,true);
  assert.ok($('#shortCreator').textContent.includes(item.creator));
  assert.equal($('#shortCreator').href,item.source);
  assert.equal($('#shortLatin').textContent.trim(),item.latin);
  assert.equal($('#shortMeaning').textContent.trim(),item.zh);
});

test('existing lesson, saved and listening links still open the Quran player',async t=>{
  for(const query of ['lesson=114-2','mode=listen','mode=saved']){
    const {$,stored,starts}=await open(t,{query:'lang=zh&'+query});
    assert.equal($('#shorts').hidden,true,query);
    assert.equal($('#earStage').hidden,false,query);
    assert.ok($('#earBegin'),query);
    assert.equal(stored(R.key),null);
    assert.equal(starts.length,0);
  }
});

test('skipping a clip and returning to it never marks either word heard',async t=>{
  const {video,state,click}=await open(t);
  const initial=video.src;
  await click('#shortNext');
  assert.notEqual(video.src,initial);
  await click('#shortBack');
  assert.equal(video.src,initial);
  assert.equal(state().step,0);
  assert.deepEqual(state().history,[]);
});

test('play through the original, then two target phrase replays, then advance without a quiz',async t=>{
  const {video,state,current,start,end,time,advance}=await open(t);
  const clip=current();
  await start();
  await time(clip.end+.1);
  assert.equal(video.paused,false,'the original plays through the phrase');
  assert.equal(state().step,0);
  await end();
  for(let n=0;n<2;n++){
    await advance(2000);
    assert.equal(current(),clip);
    assert.equal(video.paused,false);
    assert.ok(Math.abs(video.currentTime-clip.start)<.02,'replay at the annotated phrase');
    await time(clip.end+.05);
  }
  await advance(2000);
  assert.equal(state().step,1);
  assert.deepEqual(state().history,[clip.id]);
  assert.equal(state().words[clip.word].rating,'heard');
  assert.notEqual(current().word,clip.word);
  assert.equal(video.paused,false);
});

test('changing interests filters the video feed and leaves Quran progress intact',async t=>{
  const ear={level:'verse',last:'114-2',saved:['1-4']};
  const {$,all,click,state,current,stored}=await open(t,{records:{[earKey]:ear}});
  await click('#shortTune');
  assert.ok($('#shortSettings').open);
  assert.equal($('#shortLevel').value,'sound');
  assert.equal($('#shortTimes').value,'3');
  assert.ok($('#shortAuto').checked);
  assert.ok(!$('#shortShow').checked);
  for(const el of all('[name=interest]'))if(el.checked!==(el.value==='city'))el.click();
  await click('#shortShow');
  await click('#shortApply');
  assert.ok(!$('#shortSettings').open);
  assert.deepEqual(state().topics,['city']);
  assert.equal($('#shortScript').hidden,false);
  assert.match($('#shortScript').textContent,/\p{Script=Arabic}/u);
  for(let n=0;n<4;n++){
    assert.ok(current().topics.includes('city'));
    assert.equal(current().level,'sound');
    await click('#shortNext');
  }
  assert.equal(state().step,0);
  assert.deepEqual(stored(earKey),ear);
});

test('turning off advancement and choosing one play stops on the same clip',async t=>{
  const {video,state,current,start,end,advance,click,select}=await open(t);
  await click('#shortTune');
  await click('#shortAuto');
  select('#shortTimes','1');
  await click('#shortApply');
  const clip=current();
  await start();
  await end();
  await advance(3000);
  assert.ok(video.paused);
  assert.equal(current(),clip);
  assert.equal(state().step,1);
});

test('tapping again or slowing the phrase stays with the current word',async t=>{
  const {video,current,click,$}=await open(t);
  const clip=current();
  await click('#shortAgain');
  assert.equal(video.paused,false);
  assert.ok(Math.abs(video.currentTime-clip.start)<.02);
  await click('#shortSpeed');
  assert.ok(video.playbackRate<1);
  assert.equal($('#shortSpeed').getAttribute('aria-pressed'),'true');
  await click('#shortSpeed');
  assert.equal(video.playbackRate,1);
  assert.equal(current(),clip);
});

test('the settings sheet and a hidden tab interrupt playback',async t=>{
  const {video,start,click,d,w,advance}=await open(t);
  await start();
  await click('#shortTune');
  assert.ok(video.paused);
  await click('#shortClose');
  await start();
  Object.defineProperty(d,'hidden',{value:true,configurable:true});
  d.dispatchEvent(new w.Event('visibilitychange'));
  await advance(3000);
  assert.ok(video.paused);
});

test('blocked storage or corrupted progress does not block the first clip',async t=>{
  for(const options of [{blocked:true},{records:{[R.key]:'bad JSON'}}]){
    const {video,start,current,click}=await open(t,options);
    const clip=current();
    assert.equal(clip.level,'sound');
    await start();
    await click('#shortNext');
    assert.notEqual(current(),clip);
    assert.equal(video.paused,false);
  }
});

test('a shared clip link opens that phrase even when it is not the first recommendation',async t=>{
  const {items}=await open(t);
  const target=R.plan(items,R.read(null,items),'sound')[1].item;
  const page=await open(t,{query:'lang=zh&short='+encodeURIComponent(target.id)});
  assert.equal(page.current().id,target.id);
  assert.equal(page.$('#shortLatin').textContent.trim(),target.latin);
  assert.equal(page.state().step,0);
});

test('the feed revisits an earlier word without a quiz or any manual ratings',async t=>{
  const pref={level:'sound',times:1,auto:true,original:false,slow:false};
  const {start,end,current,advance,state,video}=await open(t,{records:{'tiktalk.arabic.shorts.v1':pref}});
  await start();
  const first=current();
  for(let n=1;n<=3;n++){
    await end();
    await advance(2000);
    assert.equal(state().step,n);
    assert.equal(video.paused,false);
    if(n<3)assert.notEqual(current().word,first.word);
  }
  assert.equal(current().word,first.word);
  assert.notEqual(current().id,first.id);
});

test('moving on between plays cancels the previous clip’s delayed replay',async t=>{
  const {start,end,click,advance,current,video}=await open(t);
  await start();
  const first=current();
  await end();
  await click('#shortNext');
  const next=current();
  assert.notEqual(next.id,first.id);
  await advance(3000);
  assert.equal(current(),next);
  assert.equal(video.currentTime,0);
});

test('an active request for more of a phrase returns it after one intervening clip',async t=>{
  const pref={level:'sound',times:1,auto:true,original:false,slow:false};
  const {start,end,current,advance,state,click}=await open(t,{records:{'tiktalk.arabic.shorts.v1':pref}});
  const first=current();
  await start();
  await click('#shortMore');
  await end();
  await advance(2000);
  assert.equal(state().step,1);
  assert.equal(state().words[first.word].rating,'again');
  assert.notEqual(current().word,first.word);
  await end();
  await advance(2000);
  assert.equal(current().word,first.word);
  assert.equal(state().step,2);
});

test('sentence loop stays on the marked phrase and does not multiply progress',async t=>{
  const {video,state,current,time,advance,click,$}=await open(t);
  const first=current();
  await click('#shortLoop');
  assert.equal($('#shortLoop').getAttribute('aria-pressed'),'true');
  for(let i=0;i<5;i++){
    assert.equal(current(),first);
    assert.equal(video.currentTime,first.start);
    assert.equal(video.paused,false);
    await time(first.end+.02);
    await advance(1000);
  }
  assert.equal(state().step,1);
  await click('#shortLoop');
  await advance(2000);
  assert.ok(video.paused);
  assert.equal(current(),first);
  assert.equal($('#shortLoop').getAttribute('aria-pressed'),'false');
  await click('#shortNext');
  assert.equal($('#shortLoop').getAttribute('aria-pressed'),'false');
  assert.notEqual(current(),first);
});

test('tap to pause and resume the original scene at the same point',async t=>{
  const {video,current,time,advance,start,click,$}=await open(t);
  const first=current();
  await start();
  const point=(first.start+first.end)/2;
  await time(point);
  assert.ok($('#shorts').classList.contains('in-phrase'));
  await click('#shortPlay');
  await advance(2000);
  assert.equal(video.paused,true);
  await click('#shortPlay');
  assert.equal(video.paused,false);
  assert.equal(video.currentTime,point);
});

test('touch swipes and arrow keys navigate without giving listening credit for skips',async t=>{
  const {w,d,$,current,state,click}=await open(t);
  function swipe(x,y){
    const surface=$('#shortPlay');
    for(const [event,field,clientX,clientY] of [['touchstart','touches',100,200],['touchend','changedTouches',100+x,200+y]]){
      const e=new w.Event(event,{bubbles:true,cancelable:true});
      e[field]=[{clientX,clientY}];
      surface.dispatchEvent(e);
    }
  }
  function key(key,repeat=false){d.dispatchEvent(new w.KeyboardEvent('keydown',{key,repeat,bubbles:true}));}
  const first=current();
  swipe(60,-20);swipe(0,-20);
  assert.equal(current(),first);
  swipe(2,-80);
  assert.notEqual(current(),first);
  swipe(2,80);
  assert.equal(current(),first);
  key('ArrowDown',true);
  assert.equal(current(),first);
  key('ArrowDown');
  assert.notEqual(current(),first);
  key('ArrowUp');
  assert.equal(current(),first);
  await click('#shortTune');
  key('ArrowDown');
  assert.equal(current(),first);
  assert.equal(state().step,0);
});

test('blocked playback retries on tap, while a media error offers retry of the same clip',async t=>{
  const {w,$,video,current,click,start,state}=await open(t,{denyOnce:true});
  const first=current();
  await click('#shortPlay');
  assert.ok(video.paused);
  assert.ok($('#shortError').hidden);
  await start();
  Object.defineProperty(video,'error',{value:{code:2},configurable:true});
  video.dispatchEvent(new w.Event('error'));
  assert.ok(video.paused);
  assert.equal($('#shortError').hidden,false);
  delete video.error;
  await click('#shortRetry');
  assert.equal(video.paused,false);
  assert.equal(current(),first);
  assert.ok($('#shortError').hidden);
  assert.equal(state().step,0);
});

test('stage, replay count and speed survive a fresh visit independently of Quran lessons',async t=>{
  const {select,click,current,stored}=await open(t);
  await click('#shortTune');
  select('#shortLevel','verse');
  select('#shortTimes','5');
  await click('#shortApply');
  assert.equal(current().level,'verse');
  await click('#shortSpeed');
  const key='tiktalk.arabic.shorts.v1';
  const settings=stored(key);
  assert.equal(settings.slow,true);
  assert.equal(settings.times,5);
  assert.equal(settings.level,'verse');
  const next=await open(t,{records:{[key]:settings}});
  assert.equal(next.current().level,'verse');
  await next.start();
  assert.equal(next.video.playbackRate,.75);
  await next.click('#shortTune');
  assert.equal(next.$('#shortLevel').value,'verse');
  assert.equal(next.$('#shortTimes').value,'5');
  assert.equal(next.stored(earKey),null);
});

test('toggling more before or after a play never awards a second listening event',async t=>{
  const {click,$,start,end,current,state}=await open(t);
  const first=current();
  const before=state();
  await click('#shortMore');
  assert.equal(state().words[first.word].rating,'again');
  assert.equal($('#shortMore').getAttribute('aria-pressed'),'true');
  await click('#shortMore');
  assert.deepEqual(state(),before);
  assert.equal($('#shortMore').getAttribute('aria-pressed'),'false');
  await start();
  await end();
  const finished=state();
  assert.equal(finished.step,1);
  assert.equal(finished.words[first.word].rating,'heard');
  await click('#shortMore');
  assert.equal(state().step,1);
  assert.equal(state().words[first.word].count,1);
  assert.equal(state().words[first.word].rating,'again');
  assert.deepEqual(state().history,[first.id]);
  await click('#shortMore');
  assert.deepEqual(state(),finished);
});

test('withdrawing more after the original ends retains the completed viewing',async t=>{
  const {click,start,end,current,state}=await open(t);
  const first=current();
  await start();
  await click('#shortMore');
  await end();
  await click('#shortMore');
  assert.equal(state().step,1);
  assert.equal(state().words[first.word].rating,'heard');
  assert.equal(state().words[first.word].count,1);
  assert.deepEqual(state().history,[first.id]);
});

test('a manual replay plays only the target phrase and stays put even with auto-advance',async t=>{
  const {click,video,time,current,advance,starts}=await open(t);
  const clip=current();
  await click('#shortAgain');
  assert.equal(video.currentTime,clip.start);
  await time(clip.end+.01);
  await advance(3000);
  assert.equal(current(),clip);
  assert.ok(video.paused);
  assert.equal(starts.length,1);
});

test('resuming a pause in the first gap starts round two and never replays the full scene',async t=>{
  const {click,start,video,time,end,current,advance,$}=await open(t);
  const clip=current();
  await start();
  await end();
  await click('#shortPlay');
  await advance(2000);
  assert.ok(video.paused);
  await click('#shortPlay');
  for(const n of [2,3]){
    await advance(1000);
    assert.equal(current(),clip);
    assert.equal(video.paused,false);
    assert.equal(video.currentTime,clip.start);
    assert.ok($('#shortStatus').textContent.replaceAll(' ','').includes(n+'/3'));
    await time(clip.end+.01);
  }
  await advance(1000);
  assert.notEqual(current(),clip);
});

test('the feed and previously shared mute links both start with sound on the first tap',async t=>{
  for(const query of ['lang=zh','lang=zh&short=D01&mute=1']){
    const {w,$,video,starts,start,end,advance,time,current}=await open(t,{query});
    assert.equal(starts.length,0);
    assert.equal(video.autoplay,false);
    assert.equal(video.hasAttribute('muted'),false);
    assert.equal(video.muted,false);
    assert.equal($('#shortMute').getAttribute('aria-label'),'静音');
    assert.equal(new URL(w.location.href).searchParams.has('mute'),false);
    const clip=current();
    await start();await end();
    for(let i=0;i<2;i++){
      await advance(900);
      await time(clip.end+.05);
    }
    await advance(900);
    assert.notEqual(current(),clip);
    assert.deepEqual(starts.map(p=>p.muted),[false,false,false,false]);
  }
});

test('explicitly muting stays local across skips and loops and leaves the link clean',async t=>{
  const {w,video,starts,start,click,end,advance,state}=await open(t);
  await click('#shortMute');
  assert.equal(starts.length,0);
  assert.ok(video.muted);
  assert.equal(new URL(w.location.href).searchParams.has('mute'),false);
  await start();await end();await advance(800);
  assert.ok(video.muted);
  assert.equal(state().step,0);
  await click('#shortNext');
  assert.ok(video.muted);
  await click('#shortAgain');
  assert.ok(video.muted);
  assert.ok(starts.every(p=>p.muted));
  const url=new URL(w.location.href);
  assert.equal(url.searchParams.has('mute'),false);
  const reopened=await open(t,{query:url.searchParams.toString()});
  assert.equal(reopened.video.muted,false);
  await click('#shortMute');
  assert.equal(video.muted,false);
});

test('welcome • Arabic starts the exact selected practice level on tap',async t=>{
  const {video,current,click,$,starts}=await open(t,{first:true});
  assert.equal(starts.length,0);
  await click('#ttWelcome [value=guided]');
  const line=$('.tw-preview strong').textContent;
  await click('#twDirect');
  assert.equal(current().level,'word');
  assert.equal(current().latin,line);
  assert.equal(video.paused,false);
  assert.equal($('#ttWelcome'),null);
});

test('placement • everyday Arabic plays exact cuts, then a level-matched short',async t=>{
  const {w,click,$,current,starts}=await open(t,{query:'lang=zh&start=1&check=1',first:true});
  const bank=w.TikPlacementItems('arabic','zh'), Audio=w.Audio;
  let audio;
  w.Audio=function(){return audio=new Audio();};
  await click('#ttWelcome form [type=submit]');
  for(const n of [2,3,4]){
    assert.ok(starts.at(-1).src.endsWith(bank[n].audio));
    assert.equal(starts.at(-1).time,bank[n].from);
    assert.ok($('#twUnsure').disabled);
    audio.currentTime=bank[n].to;
    audio.dispatchEvent(new w.Event('timeupdate'));
    await click('[data-choice="'+bank[n].correct+'"]');
    await click('.tw-test [type=submit]');
  }
  await click('#ttWelcome form [type=submit]');
  assert.equal(current().level,'verse');
});
