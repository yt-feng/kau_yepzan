// Load the same scripts in the same order as the static site. No network, GPS or real audio.
const test=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('node:fs'),path=require('node:path');
const file=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function player(t,query='lang=zh&reel=94-5-6',opts={}){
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
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  w.HTMLMediaElement.prototype.play=async()=>{};
  w.HTMLMediaElement.prototype.pause=()=>{};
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
  for(const name of ['quran.css','quran-now.css']){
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
