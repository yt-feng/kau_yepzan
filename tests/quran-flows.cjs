// Load the same scripts in the same order as the static site. No network, GPS or real audio.
const test=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('node:fs'),path=require('node:path');
const file=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function player(t,query='lang=zh&reel=94-5-6',opts={},mobile=false){
  const errors=[],requests=[],geo=[],audio=[],ticks=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e));
  const dom=new JSDOM(file('quran.html'),{url:'https://tiktalk.ac/quran.html?'+query,runScripts:'outside-only',
    pretendToBeVisual:true,virtualConsole:vc});
  const w=dom.window,d=w.document,$=s=>d.querySelector(s),all=s=>Array.from(d.querySelectorAll(s));
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  let now=Date.parse('2026-01-01T04:00:00Z'),seconds=0,seed=431;
  w.Date.now=()=>now;
  w.Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
  w.setInterval=fn=>ticks.push(fn);
  const screen={matches:mobile,addEventListener(type,fn){this.change=fn;}};
  w.matchMedia=rule=>rule.includes('max-width: 760px')?screen:{matches:false,addEventListener(){}};
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.HTMLMediaElement.prototype.load=()=>{};
  w.HTMLMediaElement.prototype.play=async function(){this.dataset.motion='playing';};
  w.HTMLMediaElement.prototype.pause=function(){this.dataset.motion='paused';};
  w.requestAnimationFrame=()=>1;
  w.cancelAnimationFrame=()=>{};
  w.fetch=async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>url};};
  Object.defineProperty(w.navigator,'geolocation',{value:{getCurrentPosition(...args){geo.push(args);}}});
  w.AudioContext=class {
    constructor(){this.destination={};}
    get currentTime(){return seconds;}
    async resume(){}
    async decodeAudioData(url){
      const file=/([0-9]{3})([0-9]{3})\.mp3$/.exec(url);
      if(file){
        const c=w.QuranCatalog.find(x=>x.id===String(+file[1])).cues.find(c=>c.n===+file[2]);
        return {url,duration:file[1]==='001'?6.031:c.end-c.start};
      }
      return {url,duration:Math.max(...w.QuranCatalog.filter(x=>x.audio===url).map(x=>x.cues.at(-1).end))};}
    createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},
      start(when,from,length){this.length=length;this.from=from;audio.push(this);},
      stop(){this.stopped=true;}};}
  };
  for(const [k,v] of Object.entries(opts))w.localStorage.setItem(k,JSON.stringify(v));
  for(const node of all('script[src]'))w.eval(file(node.getAttribute('src').split('?')[0]));
  await flush();
  assert.deepEqual(errors,[]);
  const click=async s=>{assert.ok($(s),s);$(s).click();await flush();assert.deepEqual(errors,[]);};
  const select=(s,v)=>{const e=$(s);e.value=v;assert.equal(e.value,v);e.dispatchEvent(new w.Event('change',{bubbles:true}));};
  const read=k=>JSON.parse(w.localStorage.getItem(k));
  return {w,d,$,all,geo,click,select,read,requests,audio,
    resize:on=>{screen.matches=on;screen.change();},
    async swipe(y,{x=0,on='#qSwipe',cancel=false}={}){
      const send=(type,clientX,clientY)=>{
        const event=new w.Event('touch'+type,{bubbles:true,cancelable:true});
        const points=[{clientX,clientY}];
        return $(on).dispatchEvent(Object.assign(event,{touches:type==='start'||type==='move'?points:[],changedTouches:points}));
      };
      send('start',100,300);send('move',100+x,300+y);
      const consumed=!send(cancel?'cancel':'end',100+x,300+y);
      await flush();assert.deepEqual(errors,[]);return consumed;
    },
    key:()=>new URL(w.location.href).searchParams.get('reel'),
    profile:()=>read(w.QuranPicks.profileKey),place:()=>read(w.QuranPicks.locationKey),
    listen:n=>{seconds+=n;},finish:async()=>{const a=audio.at(-1);seconds+=a.length;a.onended();await flush();},
    to:iso=>{now=Date.parse(iso);ticks.forEach(fn=>fn());}};
}

for(const lang of ['zh','ar','en'])test(lang+' • local clock, five starts, Asr school, next recommendation and removal',async t=>{
  const {w,$,all,select,geo,click,key,place,to}=await player(t,'lang='+lang+'&mode=times');
  assert.equal(geo.length,0);
  assert.ok($('#qSheet').open);
  assert.equal(all('#qpPreview bdi').length,0);
  select('#qpCity','singapore');
  assert.equal(all('#qpPreview bdi').length,5);
  const original=all('#qpPreview bdi')[2].textContent;
  select('#qpSchool','hanafi');
  assert.ok(all('#qpPreview bdi')[2].textContent>original);
  assert.equal(place(),null);
  await click('#qpApply');
  assert.equal(place().madhab,'hanafi');
  assert.equal(place().cityId,'singapore');
  assert.equal(all('#qpSchedule bdi').length,5);
  assert.match($('#qpClock').textContent,/12:00/);
  assert.equal(geo.length,0);
  const current=key();
  to('2026-01-01T21:55:00Z');
  assert.equal(key(),current);
  assert.ok($('#qpNext').textContent.includes(w.QuranCatalog.find(x=>x.id==='OD-073').title[{en:0,zh:1,ar:2}[lang]]));
  await click('#qpNext');assert.equal(key(),'OD-073');
  await click('#qpClock');await click('#qpForget');
  assert.equal(place(),null);assert.equal(all('#qpSchedule bdi').length,0);
});

test('GPS is explicit, approximate, opt-in and never appended to a URL. Late results are ignored.',async t=>{
  const {w,$,geo,click,place,requests}=await player(t);
  assert.equal(geo.length,0);
  await click('#qpClock');await click('#qpLocate');geo[0][1]({code:1});
  assert.ok($('#qpNotice').textContent);assert.equal(place(),null);
  await click('#qpLocate');await click('#qClose');
  const fix={coords:{latitude:1.29123,longitude:103.851234}};
  geo[1][0](fix);assert.equal(place(),null);
  await click('#qpClock');await click('#qpLocate');geo[2][0](fix);
  assert.equal(place(),null);
  await click('#qpApply');
  assert.equal(place().lat,1.3);assert.equal(place().lon,103.9);
  assert.equal(place().until-w.Date.now(),86400000);
  assert.doesNotMatch(w.location.href,/103|lat=|lon=/);
  assert.deepEqual(requests,[]);
});

test('theme picks change the next clip in place, manual feedback persists, off clears learning only',async t=>{
  const {w,$,click,profile,key}=await player(t);
  await click('#qFav');
  assert.ok(profile().weights['topic:calm']>0);
  await click('#qpTune');await click('[data-vote=more]');await click('[data-topic=travel]');
  assert.equal(profile().votes['94-5-6'],1);
  await click('#qpGo');
  assert.ok(w.QuranTopics.tags[key()].includes('travel'));
  const second=key();
  await click('#qPrev');assert.equal(key(),'94-5-6');
  await click('#qNext');assert.equal(key(),second);
  await click('#qpTune');await click('#qpLearn');
  assert.deepEqual(profile(),{enabled:false});await click('#qpDone');
  await click('#qPrev');assert.equal($('#qFav').getAttribute('aria-pressed'),'true');
  await click('#qNext');assert.deepEqual(profile(),{enabled:false});
});

test('skips, completion, seeking, automatic verse replay and feedback are separate signals',async t=>{
  const {w,$,click,profile,listen,finish,audio}=await player(t);
  await click('#qPlay');assert.equal(profile(),null);
  listen(.6);await click('#qNext');
  assert.ok(profile().weights['topic:calm']<0);
  await click('#qPrev');await click('#qLoop');
  const before=profile();
  await finish();
  const first=profile();
  assert.ok(first.weights['topic:calm']>before.weights['topic:calm'],'returning to a heard clip counts only after playback');
  await finish();assert.deepEqual(profile(),first,'automatic repeats cannot add a second signal');
  await click('#qLoop');await click('#qpTune');await click('#qpReset');await click('#qpDone');
  assert.equal(profile(),null);
  await click('#qPlay');listen(.1);
  const input=$('#qSeek');input.value=String(+input.max-1);input.dispatchEvent(new w.Event('input'));
  input.dispatchEvent(new w.Event('change'));await flush();
  assert.ok(audio.at(-1).length<1.1);
  await finish();
  assert.ok(profile().weights['topic:calm']<0,'seeking to the end did not earn full listening');
  const key=new URL(w.location.href).searchParams.get('reel');
  const cut=w.QuranFeed.cut(w.QuranFeed.byKey.get(key));
  for(let i=0;i<(cut.verseFiles?cut.cues.length:1);i++){
    await finish();
    if(cut.verseFiles&&i+1<cut.cues.length)assert.notEqual(profile().recent[0],key);
  }
  assert.equal(profile().recent[0],key);
  assert.ok(w.QuranTopics.tags[key].some(tag=>profile().weights['topic:'+tag]>0));
});

test('private context and listening weights never enter transferable course progress',async t=>{
  const {w,click,select,profile,place}=await player(t);
  await click('#qpClock');select('#qpCity','makkah');await click('#qpApply');
  await click('#qFav');
  assert.ok(profile());assert.ok(place());
  const file=JSON.stringify(w.JourneyTransfer.snapshot(w.localStorage));
  assert.doesNotMatch(file,/makkah|cityId|madhab|weights|quran.place|quran.taste/);
  await click('#qReview');await click('#qReset');await click('#qConfirm');
  assert.equal(profile(),null);assert.equal(place(),null);
});

test('turning off learning discards pending progress, even across tabs',async t=>{
  const {w,click,listen,profile}=await player(t);
  await click('#qPlay');listen(5);await click('#qpTune');await click('#qpLearn');await click('#qpDone');
  await click('#qPlay');listen(4);await click('#qpTune');await click('#qpLearn');await click('#qpDone');
  await click('#qNext');assert.deepEqual(profile().weights,{});
  listen(2);await click('#qFav');
  const key=w.QuranPicks.profileKey;
  w.localStorage.setItem(key,JSON.stringify({enabled:false}));
  w.dispatchEvent(new w.StorageEvent('storage',{key}));
  await click('#qNext');assert.deepEqual(profile(),{enabled:false});
});

test('repeated rewinds count the union of audio ranges, not wall time',async t=>{
  const {w,$,click,listen,profile}=await player(t);
  await click('#qPlay');
  const input=$('#qSeek');
  for(let n=0;n<3;n++){
    listen(3);
    input.value='0';
    input.dispatchEvent(new w.Event('input'));input.dispatchEvent(new w.Event('change'));await flush();
  }
  await click('#qNext');
  assert.ok(Math.abs(profile().bands.short.mean-3/11.97)<.001);
  assert.equal(profile().bands.short.n,1);
});

test('the ranking stays unique, reversible and filter-aware when feedback changes in mid-round',async t=>{
  const {w}=await player(t);
  const model=w.QuranPicks.open(w.localStorage);
  const deck=w.QuranFeed.create('all','94-5-6',w.Math.random,model);
  const seen=new Set();
  for(let i=0;i<deck.size;i++){
    const last=deck.at();
    if(i===1)model.setFocus('travel');
    if(i===3)model.setFocus('');
    if(i%9===0)model.note(last,'more');
    const preview=deck.at(1);
    if(i===1)assert.ok(w.QuranTopics.tags[preview.key].includes('travel'));
    assert.equal(deck.move(1),preview);
    assert.equal(deck.move(-1),last);assert.equal(deck.move(1),preview);
    assert.ok(!seen.has(last.key));seen.add(last.key);
  }
  assert.equal(seen.size,w.QuranReels.length);assert.ok(seen.size>3500);
  for(const mode of ['dua','surah']){
    const filtered=w.QuranFeed.create(mode,null,w.Math.random,model);
    assert.equal(w.QuranFeed.cut(filtered.at()).kind,mode);
    assert.equal(w.QuranFeed.cut(filtered.move(1)).kind,mode);
  }
});

test('search 2:255 and listen to a remote ayah, seek across pages and keep the same bookmark',async t=>{
  const {w,$,click,key,requests,profile,audio}=await player(t);
  await click('#qBrowse');
  const field=$('#qSearch');field.value='2:255';
  field.dispatchEvent(new w.Event('input'));
  assert.equal($('#qLibraryList [data-id]:not([hidden])').dataset.id,'2-255-255');
  await click('[data-id="2-255-255"]');
  assert.equal(key(),'2-255-255');
  assert.ok(requests.some(r=>r.endsWith('/002255.mp3')));
  assert.equal(audio[0].from,0);
  assert.match($('#qNumber').textContent,/2:255/);
  const text=$('#qText').textContent;
  const seek=$('#qSeek');seek.value=Number(seek.max)*.82;
  seek.dispatchEvent(new w.Event('input'));seek.dispatchEvent(new w.Event('change'));await flush();
  assert.notEqual($('#qText').textContent,text);
  assert.ok(audio.at(-1).from>15);
  await click('#qFav');
  assert.ok(profile().weights['topic:faith']>0);
  await click('#qWhole');
  assert.ok(requests.some(r=>r.endsWith('/001001.mp3')));
  assert.equal($('#qTitle').textContent,'黄牛章');
});

test('chapter 9 starts at the first verse without an extra opening and streams the next file',async t=>{
  const {click,requests,finish,$,audio}=await player(t,'lang=zh&clip=9');
  await click('#qPlay');
  assert.ok(requests[0].endsWith('009001.mp3'));
  await finish();
  assert.ok(audio.at(-1).buffer.url.endsWith('009002.mp3'));
  assert.equal(audio.at(-1).from,0);
  assert.ok(!requests.some(r=>r.endsWith('001001.mp3')));
  await click('#qPlay');
  assert.match($('#qNumber').textContent,/9:2/);
});

test('browse the editorial selections and find a particular lamp passage by subject and Arabic numerals',async t=>{
  const {w,$,all,key,click}=await player(t,'lang=zh&mode=highlights');
  assert.equal(all('#qLibraryList [data-id]').length,292);
  const field=$('#qSearch');
  field.value='灯龛';field.dispatchEvent(new w.Event('input'));
  assert.ok($('[data-id="24-35-35"]'));
  field.value='٢٤:٣٥';field.dispatchEvent(new w.Event('input'));
  assert.equal(all('#qLibraryList [data-id]').length,1);
  await click('[data-id="24-35-35"]');
  assert.equal(key(),'24-35-35');
  assert.ok($('#qScene').src.endsWith('/lantern.mp4'));
  assert.match($('#qHint').textContent,/灯龛/);
});

for(const lang of ['zh','ar','en'])test(lang+' • location gallery shows credits, opens the matching clip and returns to the feed',async t=>{
  const {w,$,all,click,key}=await player(t,'lang='+lang+'&reel=94-5-6&mode=sights&place=hajj');
  assert.ok($('#qSheet').open);
  assert.equal($('.q-places button[aria-pressed=true]').dataset.place,'hajj');
  assert.equal(all('#qFilmsList button').length,10);
  const firstGroups=all('#qFilmsList button').slice(0,5).map(b=>w.QuranSights[b.dataset.shot].group);
  assert.equal(new Set(firstGroups).size,5);
  assert.ok($('[data-shot="px35282058"]').textContent.includes('2:196'));
  assert.ok($('#qFilmsList a[href*="Tawaf_Ifadha"]').textContent.includes('Amm Salim'));
  assert.ok($('#qFilmsList a[href*="creativecommons.org/licenses/by/3.0"]'));
  await click('[data-shot="px35155729"]');
  assert.equal(key(),'2-158-158');
  assert.ok(!$('#qSheet').open);
  assert.ok($('#qPlayer').classList.contains('on-location'));
  assert.ok($('#qScene').src.endsWith('/px35155729.mp4'));
  assert.equal($('#qScene').muted || $('#qScene').hasAttribute('muted'),true);
  await click('#qLocation');
  assert.equal($('#qFilmsList button').dataset.shot,'px35155729');
  await click('[data-place="madinah"]');
  assert.equal(all('#qFilmsList button').length,31);
  await click('[data-shot="px13348531"]');
  assert.equal(key(),'1-5-7');
  assert.ok($('#qScene').poster.endsWith('px13348531.jpg'));
  await click('#qNext');
  assert.notEqual(key(),'1-5-7');
  await click('#qPrev');
  assert.equal(key(),'1-5-7');
  await click('#qFilms');
  await click('[data-place="makkah"]');
  assert.equal(all('#qFilmsList button').length,27);
  assert.ok(all('#qFilmsList a').every(a=>a.href.startsWith('https:')));
});

// Browsers silently close an unfinished @container at EOF. Rules appended below it
// then disappear on desktop, even though all the controls still exist in the DOM.
test('Quran styles close all blocks and queries',()=>{
  const {tokenize}=require('@csstools/css-tokenizer');
  const {parseListOfComponentValues}=require('@csstools/css-parser-algorithms');
  for(const name of ['quran.css','quran-now.css','quran-mobile.css','quran-reading.css','learner.css']){
    const css=file(name);
    const opts={onParseError(e){
      const line=css.slice(0,e.sourceStart).split('\n').length;
      assert.fail(name+':'+line+' '+e.message);
    }};
    parseListOfComponentValues(tokenize({css},opts),opts);
  }
});

test('OD-187 reserves the first column for playback with or without the listening course',async t=>{
  for(const lang of ['zh','en','ar']){
    const {w,d,$}=await player(t,'lang='+lang+'&reel=OD-187');
    const sheet=d.createElement('style');
    sheet.textContent=file('quran.css');
    d.head.appendChild(sheet);
    const layout=w.getComputedStyle($('#qDesk'));
    assert.equal(layout.display,'grid');
    assert.deepEqual(layout.gridTemplateAreas.match(/\w+/g),['player','course','player','study']);
    const areas=Array.from($('#qDesk').children,e=>w.getComputedStyle(e).gridArea);
    assert.deepEqual(areas,lang==='zh'?['course','player','study']:['player','study']);
    assert.equal(w.getComputedStyle($('#qPlayer')).gridArea,'player');
    assert.equal(w.getComputedStyle($('.q-panel')).gridArea,'study');
  }
});

test('Phone opens on a silent clip, changes exactly once per swipe and rewinds through history',async t=>{
  const {d,$,key,audio,click,profile,swipe}=await player(t,'lang=zh&reel=1-1-4',{},true);
  assert.ok(d.documentElement.classList.contains('q-immersive'));
  assert.equal($('#qScene').dataset.motion,'playing');
  assert.equal($('#qScene').hasAttribute('muted'),true);
  assert.equal(audio.length,0);assert.equal(profile(),null);
  assert.equal($('#qDrawer').open,false);
  assert.equal($('#qBody').childElementCount,0);
  const first=key();
  assert.equal(await swipe(-15),false);
  assert.equal(await swipe(-80,{x:165}),false);
  assert.equal(await swipe(-145,{on:'#qSeek'}),false);
  assert.equal(await swipe(-135,{cancel:true}),false);
  assert.equal(key(),first);assert.equal(audio.length,0);
  assert.ok(await swipe(-160));
  const second=key();
  assert.notEqual(second,first);
  assert.equal(audio.length,1);
  await click('#qSwipe'); // Synthetic click produced by a swipe must not pause playback.
  assert.equal($('#qPlay').getAttribute('aria-label'),'暂停');
  assert.equal($('#qTip').hidden,true);
  assert.ok(await swipe(-120));assert.notEqual(key(),second);
  assert.ok(await swipe(118));assert.equal(key(),second);
  assert.ok(await swipe(193));assert.equal(key(),first);
  assert.equal(audio.filter(a=>!a.stopped).length,1);
});

test('Phone study suspends playback, isolates one line, and resumes exactly where the clip was left',async t=>{
  const {w,$,key,click,audio,listen,finish,swipe}=await player(t,'lang=zh&reel=1-1-4',{},true);
  await click('#qSwipe');
  const original=audio.at(-1);
  listen(3);
  await click('#qToWords');
  assert.equal(original.stopped,true);
  assert.equal($('#qScene').dataset.motion,'paused');
  assert.equal($('#qFollow').getAttribute('aria-pressed'),'true');
  assert.equal($('#qDrawerHeading').textContent,$('#qTitle').textContent);
  const second='[data-line="2"]';
  await click(second);
  assert.equal($(second).getAttribute('aria-pressed'),'true');
  await finish();assert.equal($(second).getAttribute('aria-pressed'),'false');
  assert.equal(key(),'1-1-4');
  await click('#qLearn');assert.ok($('#qListen'));
  await click('#qListen');assert.ok($('#qSheet').open);await click('#qClose');
  assert.ok($('#qDrawer').open);
  w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
  assert.equal(key(),'1-1-4');
  await swipe(97,{on:'#qDrawerBar'});
  assert.equal($('#qDrawer').open,false);
  assert.equal($('#qBody').childElementCount,0);
  assert.equal(audio.at(-1).from,original.from+3);
  assert.equal($('#qScene').dataset.motion,'playing');
  await click('#qPlay');await click('#qToWords');await click('#qDrawerClose');
  assert.equal($('#qPlay').getAttribute('aria-label'),'播放');
});

test('Phone menu preserves recommendations, shortcuts and a single set of controls on resize',async t=>{
  const {w,$,all,key,click,resize}=await player(t,'lang=zh&reel=OD-187&mode=review',{},true);
  assert.ok($('#qDrawer').open);
  assert.equal($('#qReview').getAttribute('aria-pressed'),'true');
  await click('#qDrawerClose');assert.equal(new URL(w.location.href).searchParams.has('mode'),false);
  await click('#qOptions');await click('#qMode');
  assert.ok($('#qSheet').open);await click('#qClose');
  await click('#qAuto');assert.equal($('#qAuto').getAttribute('aria-pressed'),'false');
  await click('#qpNext');
  assert.notEqual(key(),'OD-187');assert.equal($('#qDrawer').open,false);
  await click('#qToWords');resize(false);
  assert.equal($('#qDrawer').open,false);
  assert.ok($('.q-panel #qFollow'));assert.ok($('.q-top #qFav'));assert.ok($('.q-panel #qNow'));
  assert.ok($('#qDesk>.q-ear-link'));assert.ok($('#qBody').childElementCount);
  resize(true);resize(false);resize(true);
  for(const id of ['qFollow','qFav','qLocation','qAuto','qNow','qToWords','langSelect'])assert.equal(all('#'+id).length,1,id);
  assert.equal($('#qAuto').getAttribute('aria-pressed'),'false');
  await click('#qOptions');await click('#qMySaved');assert.ok($('#qSheet').open);
});

for(const [lang,label] of [['zh','学习'],['en','Study'],['ar','تعلّم']]){
  test(lang+' • phone clips without a word lesson offer listening with exact source text',async t=>{
    const {w,$,all,click,key,finish}=await player(t,'lang='+lang+'&reel=2-255-255',{},true);
    assert.equal($('#qToWords').textContent,label);
    await click('#qToWords');await click('#qLearn');await click('#qRecognize');
    const target=w.QuranCatalog.find(x=>x.id==='2').cues.find(c=>c.n===255);
    const choices=all('#qAnswers [data-answer]');
    assert.equal(choices.length,2);
    assert.ok(choices.every(b=>b.disabled));
    assert.notEqual(choices[0].textContent,choices[1].textContent);
    await finish();
    assert.ok(choices.every(b=>!b.disabled));
    await click('[data-answer="'+choices.find(b=>b.querySelector('.q-ar').textContent===target.ar).dataset.answer+'"]');
    assert.equal($('#qAnswers .q-ar').textContent,target.ar);
    const event=JSON.parse(w.localStorage.getItem(w.QuranDifficulty.key)).practice.at(-1);
    assert.deepEqual([event.type,event.id,event.ok],['listen','2:255',true]);
    await click('#qClose');assert.ok($('#qDrawer').open);await click('#qDrawerClose');
    assert.equal(key(),'2-255-255');
  });
}

test('Mobile auto-advance waits for recitation and stays paused during practice',async t=>{
  const {key,$,click,finish,audio,listen}=await player(t,'lang=zh&reel=OD-187',{},true);
  await click('#qSwipe');
  listen(1);
  await click('#qToWords');await click('#qFollow');await click('.q-line');
  await finish();
  assert.equal(key(),'OD-187');
  assert.ok($('#qDrawer').open);
  await click('#qDrawerClose');
  assert.equal(audio.at(-1).from,1);
  await finish();
  assert.notEqual(key(),'OD-187');
  assert.equal($('#qPlay').getAttribute('aria-label'),'暂停');
  assert.equal($('#qDrawer').open,false);
});

test('27:13 starts with full Chinese and Latin, plays distinct short phrases, and follows the timestamp',async t=>{
  const {w,$,click,audio,finish}=await player(t,'lang=zh&reel=27-13-14');
  assert.equal($('#qLatin').textContent,'Falammā jāʾathum āyātunā mubṣiratan qālū hādhā siḥrum mubīn');
  assert.match($('#qTranslate').textContent,/这是明显的魔术/);
  assert.equal($('.q-unit .q-meaning-text').textContent,$('#qTranslate').textContent);
  assert.equal($('.q-unit .q-roman').textContent,$('#qLatin').textContent);
  const phrase='[data-n="13"][data-a="4"]';
  const label=$(phrase).textContent;
  await click(phrase);
  assert.ok(Math.abs(audio.at(-1).from-8.17)<.001);
  assert.equal($('#qLatin .q-now-word').textContent,'qālū');
  assert.equal($('.q-line .q-now-word').textContent,'qālū');
  assert.equal($(phrase).textContent,label);
  await finish();
  assert.equal($('#qLatin .q-now-word').textContent,'Falammā');
  assert.equal($(phrase).textContent,label);
  const seek=$('#qSeek');seek.value=9.18;seek.dispatchEvent(new w.Event('input'));
  assert.equal($('#qLatin .q-now-word').textContent,'hādhā');
  await click('#qLearn');await click('#qRecognize');
  assert.ok($('#qAnswers .q-roman'));assert.ok($('#qAnswers .q-meaning-text'));
});

test('Teaching language and reading aids change without losing the mobile reel, UI language or listening position',async t=>{
  const {w,$,key,click,select,listen,audio}=await player(t,'lang=zh&reel=27-13-14',{},true);
  await click('#qSwipe');listen(4.2);await click('#qQuick');
  assert.ok(audio[0].stopped);
  select('.tl-settings [name=native]','fr');select('.tl-settings [name=teach]','en');
  await click('.tl-settings [value=guided]');await click('.tl-settings button[type=submit]');
  assert.equal($('#qLatin').hidden,true);assert.match($('#qTranslate').textContent,/clear magic/);
  assert.equal(w.document.documentElement.lang,'zh');
  assert.equal(w.TikLearner.read('quran').native,'fr');
  assert.equal(key(),'27-13-14');assert.ok(Math.abs(audio.at(-1).from-4.2)<.001);
  await click('#qToWords');await click('#qRomanToggle');
  assert.equal($('#qLatin').hidden,false);assert.ok($('.q-line .q-roman'));
  await click('#qMeaningToggle');assert.equal($('#qTranslate').hidden,true);
  await click('#qDrawerClose');assert.equal(key(),'27-13-14');
});

test('Self-assessment counts each verse once and never hides beginner aids without consent',async t=>{
  const {w,$,click}=await player(t,'lang=zh&clip=1');
  assert.match($('#qLatin').textContent,/Aʿūdhu/);
  await click('[data-can="1"]');await click('[data-can="1"]');
  assert.match($('#qMilestone').textContent,/0 句/);
  assert.equal($('#qAdvance').hidden,true);
  for(let n=1;n<=5;n++)await click('[data-can="'+n+'"]');
  assert.equal($('#qAdvance').hidden,false);
  assert.equal($('#qLatin').hidden,false);
  await click('#qAdvance');assert.equal(w.TikLearner.read('quran').level,'guided');
  assert.equal($('#qLatin').hidden,true);assert.equal($('#qTranslate').hidden,false);
  await click('#qReview');await click('#qReset');await click('#qConfirm');
  assert.equal(w.TikLearner.read('quran').level,'starter');
  assert.equal($('#qLatin').hidden,false);
});

for(const [level,id] of [['starter','94-5-6'],['guided','20-25-28'],['independent','27-13-14']])
test('welcome • '+level+' previews the same Quran reel that starts, with a working swipe',async t=>{
  const {w,$,click,select,key,read,swipe,audio,requests}=await player(t,'lang=zh',{},true);
  assert.ok($('#ttWelcome[open]'));
  assert.equal(read('tiktalk.learner.v1'),null);
  assert.equal(w.localStorage.getItem('tiktalk.lastPath'),null);
  assert.equal(audio.length+requests.length,0);
  select('#ttWelcome [name=native]','fr');
  if(level==='starter')select('#ttWelcome [name=teach]','en');
  await click('#ttWelcome [name=level][value='+level+']');
  const line=$('.tw-preview strong').textContent;
  if(level==='starter')assert.match($('.tw-preview span').textContent,/ease|hardship/i);
  await click(level==='starter'?'#ttWelcome [type=submit]':'#twDirect');
  assert.equal(key(),id);assert.equal($('#ttWelcome'),null);
  assert.ok(!w.location.href.includes('native=')&&!w.location.href.includes('start='));
  assert.equal(audio.length,1);
  assert.equal($('#qLatin').hidden,level!=='starter');
  assert.equal($('#qTranslate').hidden,level==='independent');
  assert.equal($(level==='starter'?'#qLatin':'#qText').textContent,line);
  assert.equal(read('tiktalk.learner.v1').native,'fr');
  assert.equal(read('tiktalk.learner.v1').quran.level,level);
  assert.equal(w.localStorage.getItem('tiktalk.welcome.v1'),'started');
  await swipe(-180);assert.notEqual(key(),id);
  assert.equal($('#qLatin').hidden,level!=='starter');
  assert.equal($('#qTranslate').hidden,level==='independent');
});
test('welcome • deep links and returning listeners skip setup, even on a shared URL',async t=>{
  for(const [route,records] of [['lang=zh&reel=27-13-14&start=1',{}],['lang=zh',{'tiktalk.quran.deck.1':{last:'27-13-14',mode:'all'}}]]){
    const {$,key,audio}=await player(t,route,records,true);
    assert.equal($('#ttWelcome'),null);
    assert.equal(key(),'27-13-14');
    assert.equal(audio.length,0);
  }
});

for(const [bits,level,reel] of [['000','starter','94-5-6'],['110','guided','20-25-28'],['111','independent','27-13-14']]){
  test('placement • '+bits+' matches Quran audio, level, player and swipe',async t=>{
    const {w,$,click,key,read,finish,audio,swipe}=await player(t,'lang=zh&start=1&check=1',{},true);
    const bank=w.TikPlacementItems('quran','zh');
    await click('#ttWelcome form [type=submit]');
    let path='';
    for(const bit of bits){
      const item=bank[w.TikPlacement.next(path)];
      assert.ok($('#twUnsure').disabled);
      assert.equal($('#twQuestion').textContent,item.prompt);
      assert.equal(audio.at(-1).from,item.from);
      assert.ok(Math.abs(audio.at(-1).length-(item.to-item.from))<.01);
      await finish();
      await click(bit==='1'?'#twAnswers [data-choice="'+item.correct+'"]':'#twUnsure');
      assert.equal($('.tw-correct bdi').textContent,item.options[item.correct]);
      assert.ok($('#twAnswers button').disabled);
      await click('.tw-test [type=submit]');
      path+=bit;
    }
    assert.equal(read('tiktalk.learner.v1'),null);
    assert.ok(!$('#twScore').hidden);
    assert.equal($('.tw-levels :checked').value,level);
    await click('#ttWelcome form [type=submit]');
    assert.ok(!w.location.search.includes('check='));
    assert.equal(read('tiktalk.learner.v1').quran.level,level);
    if(level==='starter'){
      assert.equal(audio.length,3);
      assert.equal(key(),null);
      assert.equal($('#teacherFocus').textContent,'谢谢');
      assert.equal($('#teacherVideo').dataset.motion,'playing');
      return;
    }
    assert.equal(key(),reel);
    assert.equal(audio.length,4);
    await swipe(-180);
    assert.notEqual(key(),reel);
  });
}
test('placement • interruptions discard attempts, skip keeps the manual choice',async t=>{
  const {w,$,click,key,read,audio}=await player(t,'lang=zh&start=1&check=1');
  await click('#ttWelcome form [type=submit]');
  const audio1=audio.at(-1);
  $('#ttWelcome').dispatchEvent(new w.Event('cancel',{cancelable:true}));
  assert.ok(audio1.stopped);
  assert.equal($('#twQuestion'),null);
  assert.ok($('#ttWelcome').open);
  assert.equal(read('tiktalk.learner.v1'),null);
  await click('#ttWelcome form [type=submit]');
  await click('.tw-pass');
  assert.ok(audio[1].stopped);
  assert.equal(key(),'20-25-28');
});
test('adaptive • three follow ratings change the queue, not hints, undo works and disabling clears evidence',async t=>{
  const {w,$,click,read}=await player(t,'lang=zh&clip=1');
  const k=w.QuranDifficulty.key;
  for(const n of [1,2,3])await click('[data-can="'+n+'"]');
  assert.match($('#qpNext').textContent,/试试进阶/);
  assert.ok(!$('#qLatin').hidden&&!$('#qTranslate').hidden);
  await click('[data-can="3"]');
  assert.doesNotMatch($('#qpNext').textContent,/试试进阶/);
  await click('[data-hard="2"]');await click('[data-hard="3"]');
  assert.match($('#qpNext').textContent,/先巩固/);
  await click('#qpTune');
  assert.match($('#qpDifficulty').textContent,/短句/);
  await click('#qpAdapt');
  assert.deepEqual(read(k),{auto:false});
  await click('#qpDone');await click('[data-can="4"]');
  assert.deepEqual(read(k),{auto:false});
  await click('#qpTune');await click('#qpAdapt');await click('#qpDone');
  await click('[data-can="5"]');
  assert.equal(read(k).practice.length,1);
  await click('#qpTune');await click('#qpLearn');
  assert.equal(read(k),null);
});

test('AI read-along pauses the whole chapter and only uses clear scores for distinct lines',async t=>{
  const {w,$,click,read,audio}=await player(t,'lang=zh&clip=94');
  let prompt;
  w.VoiceCoach={open:o=>{prompt=o;}};
  const score=async(n,score,reliable=true)=>{
    await click('[data-voice="'+n+'"]');
    prompt.onResult({score,reliable});
  };
  const k=w.QuranDifficulty.key;
  const x=w.QuranCatalog.find(x=>x.id==='94'),c=x.cues.find(c=>c.n===5);
  const info=w.QuranReading.lookup(x.id,c);
  await click('#qFollow');
  assert.equal($('[data-voice="0"]'),null);
  await click('[data-line="5"]');
  await score(5,4,false);
  assert.ok(audio.at(-1).stopped);
  assert.deepEqual([prompt.surah,prompt.ayah,prompt.url,prompt.from,prompt.to],[94,5,x.audio,c.start,c.end]);
  assert.deepEqual([prompt.text,prompt.latin,prompt.meaning,prompt.times],[c.ar,info.tokens.join(' '),info.zh,info.times]);
  await score(5,48);await score(5,73);
  assert.equal(read(k)?.practice.length||0,0);
  await score(5,47);await score(5,39);
  assert.equal(read(k).practice.length,1);
  assert.equal(read(k).practice[0].type,'speech');
  assert.equal(read(k).practice[0].id,'94:5');
  await score(6,30);
  assert.match($('#qpNext').textContent,/先巩固/);
  for(const n of [5,6,7])await score(n,74);
  assert.match($('#qpNext').textContent,/试试进阶/);
  assert.equal($('[data-can="5"]').getAttribute('aria-pressed'),'false');
  await click('#qpTune');await click('#qpAdapt');await click('#qpDone');
  await score(7,20);
  assert.deepEqual(read(k),{auto:false});
});

test('AI read-along in the mobile study sheet stops audio and reads a per-ayah file from zero',async t=>{
  const {w,$,click,audio}=await player(t,'lang=zh&reel=27-13-14',{},true);
  let prompt;
  w.VoiceCoach={open:o=>{prompt=o;}};
  await click('#qToWords');await click('#qFollow');
  await click('[data-n="13"][data-a="4"]');
  await click('#qStudyPane [data-voice="13"]');
  assert.ok(audio.at(-1).stopped);
  assert.match(prompt.url,/027013\.mp3$/);
  assert.deepEqual([prompt.surah,prompt.ayah,prompt.from,prompt.to],[27,13,0,undefined]);
  assert.ok($('#qDrawer').open);
});

test('Chinese beginner • three words in six contexts, no autoplayed recitation and one credit per day',async t=>{
  const {w,$,swipe,click,read,audio}=await player(t,'lang=zh&start=1',{},true);
  await click('#ttWelcome [value=starter]');
  assert.match($('.tw-preview span').textContent,/谢谢/);
  await click('#ttWelcome form [type=submit]');
  assert.equal($('#qPlay'),null);
  assert.equal(audio.length,0);
  assert.equal($('#teacherLatin').textContent,'shuk · ran');
  for(const [i,word] of ['谢谢','走吧','你好','谢谢','走吧','你好'].entries()){
    if(i)await swipe(-180,{on:'.tp-film'});
    assert.equal($('#teacherFocus').textContent,word);
    const v=$('#teacherVideo');
    assert.ok(v.src.endsWith('/T0'+(i+1)+'.mp4'));
    assert.equal($('#teacherAnswer').hidden,i>=3);
    if(word==='谢谢'){
      Object.defineProperty(v,'played',{value:{length:1,start:()=>0,end:()=>20}});
      v.dispatchEvent(new w.Event('ended'));
      await click('#teacherKnown');
      assert.equal(w.Journey.summary().xp,10);
    }
  }
  const state=read('tiktalk.teacher.v1');
  const reopened=await player(t,'lang=zh',{'tiktalk.teacher.v1':state,'tiktalk.learner.v1':read('tiktalk.learner.v1')});
  assert.equal(reopened.$('#teacherFocus').textContent,'你好');
  assert.equal(reopened.$('#teacherVideo').dataset.motion,undefined);
  const deep=await player(t,'lang=zh&reel=94-5-6',{'tiktalk.teacher.v1':state});
  assert.equal(deep.$('#teacherVideo'),null);
  assert.ok(deep.$('#qPlay'));
});
