// Exercise the full dialog with the real lesson planner and virtual media.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const file=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function mount(t,{autoplay=true,block=false}={}){
  const errors=[],vc=new VirtualConsole();
  vc.on('jsdomError',error=>errors.push(error));
  const w=new JSDOM('<body data-page="arabic"></body>',{
    url:'https://tiktalk.ac/arabic.html?lang=zh',pretendToBeVisual:true,
    runScripts:'outside-only',virtualConsole:vc
  }).window;
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  const $=name=>w.document.getElementById('teacher'+name), click=name=>$(name).click();
  const video=()=>$('Video');
  const event=(el,name,extra={})=>el.dispatchEvent(Object.assign(new w.Event(name,{bubbles:true,cancelable:true}),extra));
  const timers=new Map();
  let serial=0;
  w.setTimeout=(fn,n)=>{timers.set(++serial,{fn,n});return serial;};
  w.clearTimeout=id=>timers.delete(id);
  w.requestAnimationFrame=()=>1;
  w.cancelAnimationFrame=()=>{};
  const expire=()=>{for(const [id,{fn}] of [...timers]){timers.delete(id);fn();}};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  const media=w.HTMLMediaElement.prototype;
  media.play=async function(){
    if(block){block=false;throw new w.DOMException('Gesture required','NotAllowedError');}
    this.running=true;
  };
  media.pause=function(){this.running=false;};
  media.load=()=>{};
  for(const f of ['experience','arabic-shorts-data','teacher-plan','teacher-player'])w.eval(file(f+'.js'));
  const rows=JSON.parse(file('scripts/voice/teacher.json'));
  w.TeacherVideos=rows.map(([source,focus,scene,guide],i)=>{
    const clip=w.ArabicShorts.find(c=>c.id===source);
    return {id:'T'+String(i+1).padStart(2,'0'),source,focus,scene,guide,intro:5,duration:5+clip.duration};
  });
  const credits=[],samples=[],marks=[],ratings=[];
  w.VoiceCoach={open:options=>samples.push(options)};
  w.Journey={award:(...args)=>credits.push(args)};
  const plan=w.TeacherPlan.create('arabic');
  const {heard,rate}=plan;
  plan.heard=()=>{marks.push(plan.current().id);return heard();};
  plan.rate=name=>{ratings.push(name);return rate(name);};
  assert.ok(w.TeacherPlayer.open({plan,autoplay}));
  const at=n=>{video().currentTime=n;event(video(),'timeupdate');};
  const end=(from=0)=>{
    const el=video(),duration=plan.current().duration;
    Object.defineProperty(el,'played',{configurable:true,value:{length:1,start:()=>from,end:()=>duration}});
    at(duration);event(el,'ended');
  };
  const swipe=(y,x=0)=>{
    const film=$('Play');
    event(film,'touchstart',{touches:[{clientX:100,clientY:220}]});
    event(film,'touchend',{changedTouches:[{clientX:100+x,clientY:220+y}]});
  };
  return {w,$,video,plan,click,at,end,expire,swipe,credits,samples,marks,ratings,event};
}

test('Teacher player • starts in Chinese, keeps attribution and a way home, reintroduces the word without showing the answer',t=>{
  const {$,video,click,plan,event,at,swipe}=mount(t);
  assert.ok($('Player').open&&video().running);
  assert.match(video().src,/teacher\/T01.mp4$/);
  assert.match($('Home').href,/index.html\?lang=zh$/);
  assert.match($('Quran').href,/quran.html\?lang=zh&reel=94-5-6$/);
  assert.equal($('Source').href,plan.current().clip.source);
  assert.match($('Guide').textContent,/咖啡/);
  assert.equal($('Latin').textContent,'shuk · ran');
  assert.equal($('Focus').textContent,'谢谢');
  assert.equal($('Answer').hidden,false);
  assert.ok($('Prev').disabled);
  swipe(-100,120);
  assert.equal(plan.current().id,'T01');
  swipe(-100);assert.equal(plan.current().id,'T02');
  swipe(100);assert.equal(plan.current().id,'T01');
  event($('Play'),'keydown',{key:'ArrowDown'});
  click('Next');click('Next');
  assert.equal(plan.current().id,'T04');
  assert.match($('Turn').textContent,/第 2 次/);
  assert.ok($('Answer').hidden&&!$('Reveal').hidden);
  at(5.01);
  assert.ok(!$('Answer').hidden&&$('Intro').hidden);
  event($('Play'),'keydown',{key:'ArrowUp'});
  assert.equal(plan.current().id,'T03');
});
test('Teacher player • a full listen unlocks self-rating and auto-advance, never a skip, mute or sample',async t=>{
  const {w,$,click,video,at,plan,end,expire,marks,ratings,event}=mount(t);
  click('Known');assert.deepEqual(ratings,[]);
  click('Mute');end();expire();
  assert.ok(video().muted);
  click('Mute');
  end(3);expire();
  assert.deepEqual(marks,[]);
  click('Replay');await tick();
  const row=plan.current();
  assert.equal(video().currentTime,row.intro+row.clip.start);
  at(row.intro+row.clip.end+.03);expire();
  assert.ok(!video().running);
  assert.deepEqual(marks,[]);
  click('Play');end();expire();
  assert.deepEqual(marks,['T03']);
  assert.equal(plan.current().id,'T04');
  const old=video();
  click('Next');event(old,'ended');
  end();click('Known');expire();
  assert.equal(plan.current().id,'T05');
  assert.deepEqual(ratings,['known']);
  assert.match($('Progress').textContent,/1 \/ 3/);
  click('Again');
  assert.ok(video().running);
  assert.deepEqual(ratings,['known','again']);
  assert.equal(video().currentTime,0);
  end();assert.deepEqual(marks,['T03','T05']);
  Object.defineProperty(w.document,'hidden',{value:true});
  event(w.document,'visibilitychange');expire();
  assert.equal(plan.current().id,'T05');
});
test('Teacher player • coach pauses the video and uses the exact word cut, ignoring late responses after a swipe',t=>{
  const {$,video,plan,samples,click}=mount(t);
  click('Coach');
  const call=samples[0];
  assert.ok(!video().running);
  assert.equal(call.lang,'ar');
  assert.equal(call.text,plan.current().clip.ar);
  assert.equal(call.latin,plan.current().clip.latin);
  assert.equal(call.meaning,plan.current().clip.zh);
  assert.deepEqual([call.key,call.url,call.from,call.to],['D02','assets/arabic/shorts/D02.mp4',5.92,7.48]);
  call.onResult({reliable:false});
  assert.match($('Progress').textContent,/0 \/ 3/);
  call.onResult({reliable:true,score:85});
  assert.match($('Progress').textContent,/1 \/ 3/);
  click('Next');
  const status=$('Status').textContent;
  call.onResult({reliable:true,score:92});
  assert.equal($('Status').textContent,status);
  assert.match($('Progress').textContent,/1 \/ 3/);
});
test('Teacher player • blocked playback, settings, a new clip and a failed media retry',async t=>{
  const {$,plan,video,click,event,marks}=mount(t,{block:true});
  await tick();
  assert.equal($('Play').getAttribute('aria-label'),'播放短片');
  click('Play');await tick();
  assert.ok(video().running);
  let save;
  plan.setup=()=>new Promise(resolve=>{save=resolve;});
  click('Setup');
  assert.ok(!video().running);
  plan.next();save(true);await tick();
  assert.equal($('Focus').textContent,'走吧');
  assert.ok(video().running);
  event(video(),'error');
  assert.match($('Status').textContent,/重试/);
  click('Play');
  assert.ok(video().running);
  assert.deepEqual(marks,[]);
});
