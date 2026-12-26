// DOM integration suite. Run with jsdom 26 on NODE_PATH and node --test tests/english-flows.cjs.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');
const {JSDOM} = require('jsdom');
const C = require('../learning-core.js');
const file = name => fs.readFileSync(path.join(__dirname,'..',name), 'utf8');
const tick = () => new Promise(resolve=>setImmediate(resolve));
function launch(t, query, seed, page='learn.html', records={}) {
  const dom = new JSDOM(file(page), {
    url:'https://localhost/'+page+'?'+query, runScripts:'outside-only', pretendToBeVisual:true
  });
  const w = dom.window, d = w.document;
  const $ = s => d.querySelector(s);
  const click = s => {assert.ok($(s),s); $(s).click();};
  const played=[], paused=[], errors=[], requests=[];
  w.addEventListener('error',event=>errors.push(event.error));
  w.HTMLElement.prototype.scrollIntoView = ()=>{};
  w.HTMLDialogElement.prototype.showModal = function(){ this.open=true; };
  w.HTMLDialogElement.prototype.close = function(){ this.open=false; this.dispatchEvent(new w.Event('close')); };
  w.HTMLMediaElement.prototype.play = async function(){ played.push(this); };
  w.HTMLMediaElement.prototype.pause = function(){ paused.push(this); };
  w.HTMLMediaElement.prototype.load = ()=>{};
  w.matchMedia = ()=>({matches:false,addEventListener(){}});
  w.fetch = (url, options) => new Promise(resolve=>requests.push({url, options, resolve}));
  for (const [key,value] of Object.entries(records)) w.localStorage.setItem(key,value);
  if (seed) w.localStorage.setItem(C.KEY, JSON.stringify(seed));
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  for(const script of d.querySelectorAll('script[src]')) w.eval(file(script.getAttribute('src').split('?')[0]));
  return {w, $, click, played, paused, requests};
}

for(const lang of ['ar','en','zh']) test(lang+' • local practice before any network response, failure, retry and playback',async t=>{
  const {w,$,click,played,paused,requests}=launch(t,'lang='+lang+'#A010');
  assert.equal($('.video-message').dataset.status,'loading');
  click('.video-message [data-action=example]');
  const sound=played.at(-1);
  assert.ok(sound.src.endsWith('/assets/listening/A010.mp3'));
  requests.at(-1).resolve({ok:false});
  await tick();
  assert.equal($('.video-message').dataset.status,'error');
  assert.equal($('.video-status div').hidden,false);
  assert.equal(paused.includes(sound),false);
  const select=$('#exampleLanguage');
  assert.equal(select.value,lang);
  select.value='ar';
  select.dispatchEvent(new w.Event('change'));
  assert.equal($('.video-message .example-translation').dir,'rtl');
  assert.equal($('.video-message .example-translation').textContent,w.TikExamples.find(x=>x.id==='A010').ar);
  assert.equal(C.read(w.localStorage).exampleLanguage,'ar');
  click('[data-action=retry]');
  assert.ok(paused.includes(sound));
  assert.ok(requests.at(-1).url.searchParams.get('t'));
  click('.video-message [data-action=example]');
  const second=played.at(-1);
  requests.at(-1).resolve({ok:true,json:async()=>({url:'https://test.vzuu.com/example.mp4'})});
  await tick();
  $('video').dispatchEvent(new w.Event('loadeddata'));
  assert.equal($('.video-message').hidden,false);
  assert.equal(played.at(-1),second);
  second.dispatchEvent(new w.Event('ended'));
  assert.equal($('.video-message').hidden,true);
  click('[data-action=play]');
  assert.equal(played.at(-1),$('video'));
  click('#lessonNotes [data-action=example]');
  const third=played.at(-1);
  click('.short-actions [data-action=round]');
  assert.ok(paused.includes(third));
  assert.ok($('#playRound').open);
  click('[data-r=close]');
  click('#nextVideo');
  assert.notEqual(w.location.hash,'#A010');
  assert.equal($('#exampleLanguage').value,'ar');
  assert.ok(requests.at(-2).options.signal.aborted);
});

test('Saved view does not fetch media. Selecting a lesson resumes learning.',t=>{
  const state=C.defaults();
  state.favorites.A010={at:Date.now()};
  const {w,$,click,requests}=launch(t,'mode=saved&lang=ar',state);
  assert.equal(requests.length,0);
  assert.equal($('#matchCount').textContent,'1 / 28');
  click('[data-clip=A010]');
  assert.ok(!$('#feedViewport').hidden);
  assert.ok(!$('#savedFilter').checked);
  assert.equal(w.location.hash,'#A010');
  assert.equal(requests.length,1);
});

test('Review deep link places a matching phrase first and preserves other due questions',t=>{
  const state=C.defaults();
  for (const id of ['A000','A010']) state.answers[id]={dueAt:Date.now()-1000};
  const {w,$,click}=launch(t,'mode=review&lang=ar#A010',state);
  assert.equal(w.location.hash,'#A010');
  assert.equal($('#feedPosition').textContent,'1 / 2');
  click('[data-answer="0"]');
  click('#continueLearning');
  assert.equal(w.location.hash,'#A000');
});

test('A missing review ID falls back to the first due item',t=>{
  const state=C.defaults();
  state.answers.A012={dueAt:Date.now()-1000};
  const {w}=launch(t,'mode=review#A010',state);
  assert.equal(w.location.hash,'#A012');
});

test('All 28 lessons work on stalled requests and keep their recordings in sync',t=>{
  const {w,$,click,played,paused,requests}=launch(t,'lang=zh');
  click('#twSkip');
  assert.equal(w.TikExamples.length,28);
  let previous;
  for (const lesson of w.TikExamples) {
    click('[data-clip="'+lesson.id+'"]');
    assert.equal(w.location.hash,'#'+lesson.id);
    assert.equal($('.example-preview p').textContent,lesson.en);
    assert.equal($('.video-message .example-translation').textContent,lesson.zh);
    click('.video-message [data-action=example]');
    assert.ok(played.at(-1).src.endsWith('/assets/listening/'+lesson.id+'.mp3'));
    if(previous) assert.ok(paused.includes(previous));
    previous=played.at(-1);
  }
  assert.ok(requests.slice(0,-1).every(({options})=>options.signal.aborted));
  click('.short-actions [data-action=quiz]');
  assert.ok(paused.includes(previous));
  assert.ok(!$('#practice').hidden);
});

test('Timeout shows retry. A late response can’t take over the new lesson.',async t=>{
  const {w,$,click,played,requests}=launch(t,'lang=en#A010');
  let timeout;
  const schedule=w.setTimeout;
  w.setTimeout=(fn,delay,...args)=>{
    if(delay===8000) {timeout=fn;return;}
    return schedule(fn,delay,...args);
  };
  click('[data-clip=A012]');
  timeout();
  assert.equal($('.video-message').dataset.status,'error');
  click('[data-action=retry]');
  click('.video-message [data-action=example]');
  const audio=played.at(-1);
  requests.at(-2).resolve({ok:true,json:async()=>({url:'https://media.vzuu.com/old.mp4'})});
  await tick();
  assert.equal($('video').getAttribute('src'),null);
  assert.equal(played.at(-1),audio);
  audio.dispatchEvent(new w.Event('error'));
  assert.equal($('#learningToast').textContent,w.LEARNING_COPY.en.sampleError);
  click('.short-actions [data-action=quiz]');
  assert.ok(!$('#practice').hidden);
});

function finishRound({w,$,click},id) {
  const sentence=w.TikExamples.find(row=>row.id===id).en;
  for (const word of w.TikRounds.words(sentence)) {
    const tile=[...w.document.querySelectorAll('[data-tile]:enabled')].find(el=>el.textContent===word);
    assert.ok(tile,word);
    tile.click();
  }
  click('[data-r="check"]');
  assert.equal($('.round-situation').textContent,w.REVIEW_QUESTIONS[id][0][w.tiktalk.lang]);
  click('[data-pick="0"]');
  assert.ok($('.won-card'));
}

test('Home → A010 → postcard, XP, next lesson and home again',t=>{
  const home=launch(t,'course=en&lang=ar',null,'index.html');
  const start=new URL(home.$('.tt-start').href);
  assert.equal(start.pathname,'/learn.html');
  assert.equal(start.searchParams.get('play'),'round');
  assert.equal(start.hash,'#A010');
  start.searchParams.set('lang','ar');
  const game=launch(t,start.search.slice(1)+start.hash,null,'learn.html',home.w.localStorage);
  const {w,$,click}=game;
  assert.ok($('#playRound').open);
  assert.equal(w.Journey.summary().xp,0);
  finishRound(game,'A010');
  const state=C.read(w.localStorage);
  assert.ok(state.answers.A010.correct);
  assert.ok(state.postcards.A010.earned);
  assert.equal(w.Journey.summary().xp,10);
  const returned=launch(t,'lang=ar',null,'index.html',w.localStorage);
  const next=new URL(returned.$('.tt-start').href);
  assert.equal(next.pathname,'/learn.html');
  assert.notEqual(next.hash,start.hash);
  assert.equal(returned.w.Journey.summary().xp,10);
  // A browser may restore the original homepage from its back/forward cache.
  for (const [key,value] of Object.entries(w.localStorage)) home.w.localStorage.setItem(key,value);
  home.w.dispatchEvent(new home.w.PageTransitionEvent('pageshow',{persisted:true}));
  assert.equal(new URL(home.$('.tt-start').href).hash,next.hash);
  assert.equal(home.w.Journey.summary().xp,10);
  click('[data-r="next"]');
  assert.equal(w.location.hash,next.hash);
  assert.equal(C.read(w.localStorage).activeId,next.hash.slice(1));
  finishRound(game,next.hash.slice(1));
  assert.equal(w.Journey.summary().xp,20);
  const replay=launch(t,'play=round#A010',null,'learn.html',w.localStorage);
  finishRound(replay,'A010');
  assert.equal(replay.w.Journey.summary().xp,20);
  assert.equal(C.read(replay.w.localStorage).postcards.A010.earned,state.postcards.A010.earned);
});

test('Home and round share translation preferences through tiles, typing, hint, reward and the next lesson',t=>{
  const home=launch(t,'course=en&lang=ar',null,'index.html');
  const cc=home.$('.tt-cc select');
  cc.value='zh';
  cc.dispatchEvent(new home.w.Event('change'));
  const game=launch(t,'play=round&lang=ar#A010',null,'learn.html',home.w.localStorage);
  const {w,$,click}=game;
  const example=w.TikExamples.find(row=>row.id==='A010');
  assert.equal($('#roundLanguage').value,'zh');
  assert.equal($('#playRound .example-translation').textContent,example.zh);
  assert.equal($('#playRound .example-translation').dir,'ltr');
  click('.round-bank .word-tile');
  const initial=$('.round-answer').textContent;
  const select=lang=>{
    $('#roundLanguage').value=lang;
    $('#roundLanguage').dispatchEvent(new w.Event('change'));
  };
  select('en');
  assert.ok($('#playRound .example-translation').hidden);
  assert.equal($('.round-answer').textContent,initial);
  select('ar');
  assert.equal($('#exampleLanguage').value,'ar');
  assert.equal($('#playRound .example-translation').dir,'rtl');
  assert.equal($('#playRound .example-translation').textContent,example.ar);
  click('[data-r="type"]');
  assert.equal($('#roundLanguage').value,'ar');
  $('#roundInput').value=example.en;
  $('#roundInput').dispatchEvent(new w.Event('input'));
  click('[data-r="check"]');
  assert.ok($('.round-right').hidden);
  click('[data-r="recall"]');
  assert.equal($('.round-right .example-translation').textContent,example.ar);
  click('[data-pick="0"]');
  assert.equal($('.won-card .example-translation').textContent,example.ar);
  assert.equal(C.read(w.localStorage).exampleLanguage,'ar');
  click('[data-r="next"]');
  const next=w.TikExamples.find(row=>row.id===w.location.hash.slice(1));
  assert.equal($('#roundLanguage').value,'ar');
  assert.equal($('#playRound .example-translation').textContent,next.ar);
});

test('A plain round link resumes an unfinished lesson with the same recommendation as Home',t=>{
  const seed={...C.defaults(),activeId:'A025',exampleLanguage:'en',feedback:{A010:'less'}};
  const {w,$}=launch(t,'lang=ar&play=round',seed);
  assert.equal(w.location.hash,'#A025');
  assert.ok($('#playRound .example-translation').hidden);
  assert.equal($('#roundLanguage').value,'en');
});

test('A learner who hid every other lesson can finish without a dead next button',t=>{
  const seed=C.defaults();
  for(let n=0;n<30;n++) if(n!==10) seed.feedback['A'+String(n).padStart(3,'0')]='less';
  const game=launch(t,'play=round#A010',seed);
  finishRound(game,'A010');
  assert.equal(game.$('[data-r="next"]'),null);
  game.click('.round-primary[data-r="close"]');
  assert.equal(game.$('#playRound').open,false);
  assert.equal(game.w.Journey.summary().xp,10);
});

test('welcome • English opens the matching video before the listening game',t=>{
  const {w,$,click}=launch(t,'lang=zh&start=1');
  click('#ttWelcome [value=independent]');
  const line=$('.tw-preview strong').textContent;
  click('#twDirect');
  assert.equal(w.location.hash,'#A021');
  assert.equal($('.example-preview p').textContent,line);
  assert.equal(C.read(w.localStorage).level,3);
  assert.equal($('dialog[open]'),null);
});

test('placement • English retries a failed recording without scoring it and resets only recent difficulty',t=>{
  const s=C.defaults();s.level=3;s.answers.A010={correct:true,at:1,firstAt:1,firstCorrect:true};
  const {w,$,played,click}=launch(t,'lang=zh&start=1&check=1',s);
  click('#ttWelcome form [type=submit]');
  const broken=played.at(-1);
  broken.dispatchEvent(new w.Event('error'));
  assert.match($('#twFeedback').textContent,/重试/);
  assert.ok($('#twUnsure').disabled);
  click('#twReplay');
  broken.dispatchEvent(new w.Event('ended'));
  assert.ok($('#twUnsure').disabled);
  const bank=w.TikPlacementItems('en','zh');
  for(const n of [2,3,4]){
    const audio=played.at(-1);
    assert.ok(audio.src.endsWith(bank[n].audio));
    audio.dispatchEvent(new w.Event('ended'));
    click('[data-choice="'+bank[n].correct+'"]');
    click('.tw-test [type=submit]');
  }
  click('#ttWelcome form [type=submit]');
  assert.equal(w.location.hash,'#A021');
  const state=C.read(w.localStorage);
  assert.ok(state.levelSetAt>1);
  assert.equal(state.answers.A010.firstAt,1);
});
