// DOM interaction suite. Run with jsdom 26 on NODE_PATH and node --test tests/chinese-flows.cjs.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const P=require('../chinese-core.js');
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function launch(t,query,options={}) {
  const dom=new JSDOM(file('chinese.html'),{url:'https://localhost/chinese.html?'+query,runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window, d=w.document;
  const $=s=>d.querySelector(s),click=s=>{assert.ok($(s),s);$(s).click();};
  const sel=(s,value)=>{$(s).value=value;$(s).dispatchEvent(new w.Event('change'));};
  const played=[],paused=[],errors=[];
  w.addEventListener('error',e=>errors.push(e.error));
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(value){
    this.open=false;this.returnValue=value;this.dispatchEvent(new w.Event('close'));
  };
  w.HTMLMediaElement.prototype.addTextTrack=undefined;
  w.HTMLMediaElement.prototype.load=()=>{};
  w.HTMLMediaElement.prototype.play=async function(){
    played.push(this);
    if(options.denySound && !this.muted)throw new w.DOMException('Autoplay blocked','NotAllowedError');
    Object.defineProperty(this,'paused',{value:false,configurable:true});
    this.dispatchEvent(new w.Event('play'));this.dispatchEvent(new w.Event('playing'));
  };
  w.HTMLMediaElement.prototype.pause=function(){
    paused.push(this);
    Object.defineProperty(this,'paused',{value:true,configurable:true});
    this.dispatchEvent(new w.Event('pause'));
  };
  if(options.seed)w.localStorage.setItem(P.KEY,JSON.stringify(options.seed));
  if(options.english)w.localStorage.setItem(P.keyFor('en'),JSON.stringify(options.english));
  if(options.history)w.history.replaceState(options.history,'');
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  for(const script of d.querySelectorAll('script[src]'))w.eval(file(script.getAttribute('src').split('?')[0]));
  const state=(track=$('#chineseApp').dataset.teaching)=>JSON.parse(w.localStorage.getItem(P.keyFor(track)));
  return {w,d,$,click,sel,played,paused,state};
}

for(const lang of ['ar','zh','en'])test(lang+' • all lessons, focus modes, subtitle boundaries, review and daily XP',async t=>{
  const {w,d,$,click,sel,state}=launch(t,'lang='+lang+'&teach=ar');
  await tick();
  assert.equal(d.documentElement.dir,lang==='ar'?'rtl':'ltr');
  assert.equal($('#zhCaptions').value,lang==='ar'?'ar':'en');
  for(const focus of ['conversation','listening','vocabulary','balanced']){
    click('[data-do=prefs]');sel('#zhFocus',focus);click('[data-do=apply]');
    for(const clip of w.CHINESE_CLIPS){
      click('[data-do=library]');click('[data-video='+clip.id+']');
      assert.equal($('.zh-word h2').textContent,clip.zh);
      assert.ok($('#zhFilm').src.endsWith(clip.id+'.mp4'));
      if(focus==='conversation'){
        for(const cc of ['en','ar','both','zh','off']){
          sel('#zhCaptions',cc);
          for(const cue of clip.cues){
            $('#zhFilm').currentTime=cue[0];$('#zhFilm').dispatchEvent(new w.Event('timeupdate'));
            assert.equal($('#zhCaptionsLive').hidden,cc==='off');
            assert.equal($('#zhCaptionsLive').textContent,P.lines(cue,cc).map(v=>v[1]).join(''));
            assert.equal(Number($('.at-cue').dataset.seek),cue[0]);
          }
        }
        click('[data-do=save]');
      }
      click('#zhPractice [data-do=test]');
      assert.equal(d.querySelectorAll('[data-answer]').length,3);
      if(focus==='listening')assert.ok($('#zhPractice [data-do=hear]'));
      if(focus==='conversation'){
        click('[data-answer="1"]');
        const meaning=P.catalog([clip])[0].meanings[1][lang==='en'?0:1];
        assert.ok($('#zhResult').textContent.includes(meaning));
        assert.equal($('#zhPractice [data-do=next]').hidden,true);
      }
      click('[data-answer="0"]');
      assert.ok($('#zhResult').textContent.includes(clip.pinyin));
      click('#zhPractice [data-do=next]');
    }
  }
  assert.equal(Object.keys(state().favorites).length,20);
  assert.equal(w.Journey.summary().xp,200);
  const original=w.location.hash;
  click('#zhReview');
  for(let i=0;i<20;i++){
    assert.ok($('#zhStage').hidden && $('#zhShelf').hidden);
    click('[data-answer="0"]');
    click('#zhPractice [data-do=next]');
  }
  assert.equal($('#zhStage').hidden,false);
  assert.equal(w.location.hash,original);
  assert.equal(w.Journey.summary().xp,200);
  assert.equal(w.localStorage.getItem('tiktalk.learning.v1'),null);
});

test('preview preserves preferred subtitles and reload restores queue and playback position',async t=>{
  const {w,$,click,sel,state}=launch(t,'lang=ar&cc=en#C02',{seed:{captions:'off',muted:false},denySound:true});
  await tick();
  assert.equal($('#zhFilm').muted,true);
  assert.equal($('#zhCaptions').value,'en');
  assert.equal(state().captions,'off');
  assert.equal($('.zh-word h2').textContent,'多少钱？');
  assert.equal($('#zhPosition').textContent,'1 / 20');
  sel('#zhCaptions','both');
  assert.equal(state().captions,'both');
  assert.equal(w.location.search.includes('cc='),false);
  click('#zhStage [data-do=next]');
  assert.equal($('#zhPosition').textContent,'2 / 20');
  $('#zhFilm').currentTime=3.25;
  click('#zhPractice [data-do=test]');click('[data-do=watch]');
  assert.equal($('#zhFilm').currentTime,3.25);
  w.dispatchEvent(new w.Event('pagehide'));
  const reload=launch(t,'lang=ar'+w.location.hash,{seed:state(),history:w.history.state});
  const film=reload.$('#zhFilm');
  Object.defineProperty(film,'duration',{value:10});
  film.dispatchEvent(new reload.w.Event('loadedmetadata'));
  assert.equal(film.currentTime,3.25);
  assert.equal(reload.$('#zhPosition').textContent,'2 / 20');
  reload.click('#zhStage [data-do=prev]');
  assert.equal(reload.w.location.hash,'#C02');
});

test('saved link, searchable library, phrase loop, source cue, play controls and watch accounting',t=>{
  const {w,$,d,state,played,click}=launch(t,'lang=en&mode=saved',{seed:{favorites:{C01:true,C02:true}}});
  assert.equal($('#zhShelf').open,true);
  assert.equal(d.querySelectorAll('[data-video]').length,2);
  $('#zhFind').value='duoshao';$('#zhFind').dispatchEvent(new w.Event('input'));
  assert.equal(d.querySelectorAll('[data-video]').length,1);
  click('[data-video=C02]');
  assert.equal($('#zhShelf').open,false);
  click('#zhSound');assert.equal(state().muted,false);
  click('#zhSpeed');assert.equal(state().rate,.75);
  click('[data-do=loop]');
  const audio=played.at(-1);
  assert.equal(audio.loop,true);assert.equal(audio.playbackRate,.75);
  assert.ok(audio.src.endsWith('C02.mp3'));
  const cue=$('#zhScript [data-seek]:nth-child(2)');
  cue.click();
  const film=$('#zhFilm');
  assert.equal(audio.paused,true);
  assert.equal(played.at(-1),film);
  assert.equal(film.currentTime,Number(cue.dataset.seek));
  Object.defineProperty(film,'duration',{value:10});
  film.currentTime=9;
  film.dispatchEvent(new w.Event('timeupdate'));
  assert.equal(state().completed.C02,undefined);
  Object.defineProperty(film,'played',{value:{length:2,start:i=>i?4:0,end:i=>i?9:3}});
  film.dispatchEvent(new w.Event('timeupdate'));
  assert.ok(state().completed.C02);
  film.dispatchEvent(new w.Event('ended'));
  assert.equal($('#zhVideoTest').hidden,false);
  click('#zhVideoTest');
  assert.ok($('[data-answer]'));
});

test('review link leads with an eligible target, skips ineligible targets and handles an empty queue',t=>{
  const seed={favorites:{C01:true,C02:true}};
  for(const id of ['C02','C08']){
    const {w,$}=launch(t,'lang=ar&mode=review#'+id,{seed});
    assert.equal(w.location.hash,id==='C02'?'#C02':'#C01');
    assert.ok($('[data-answer]'));
  }
  const {click,$}=launch(t,'lang=ar&mode=review#C02');
  assert.equal($('[data-answer]'),null);
  click('[data-do=watch]');assert.ok($('.zh-word h2'));
});

test('video error • retry, listen independently, practice this phrase or skip to the next clip',async t=>{
  for(const lang of ['ar','en','zh']){
    const {w,$,click,state,played}=launch(t,'lang='+lang+'&cc=both#C02');
    const film=$('#zhFilm');
    let loads=0;
    film.load=()=>{loads++;};
    film.dispatchEvent(new w.Event('error'));
    assert.equal($('#zhError').hidden,false);
    const cue=w.CHINESE_CLIPS.find(item=>item.id==='C02').cues[0];
    assert.equal($('#zhCaptionsLive').textContent,P.lines(cue,'both').map(([,text])=>text).join(''));
    click('#zhError [data-do=retry]');
    assert.equal(loads,1);
    assert.equal(played.at(-1),film);
    assert.equal($('#zhError').hidden,true);
    film.dispatchEvent(new w.Event('error'));
    click('#zhPractice [data-do=hear]');
    assert.ok(played.at(-1).src.endsWith('/assets/chinese/C02.mp3'));
    click('#zhError [data-do=practice-now]');
    assert.equal($('#zhStage').hidden,true);
    click('[data-answer="0"]');click('#zhPractice [data-do=next]');
    assert.equal(state().answers.C02.correct,true);
    assert.equal(state().completed.C02,undefined);
    assert.equal($('#zhStage').hidden,false);
    assert.equal($('#zhError').hidden,true);
    assert.notEqual(w.location.hash,'#C02');
    film.dispatchEvent(new w.Event('error'));
    click('#zhStage [data-do=next]');
    assert.equal($('#zhError').hidden,true);
    assert.equal($('#zhPosition').textContent,'3 / 20');
    await tick();
  }
});

test('track switch • choose teaching, interface and captions independently and resume each playlist',async t=>{
  const {w,d,$,click,sel,state,played}=launch(t,'lang=ar&teach=en&cc=ar#E01');
  const events=[];
  d.addEventListener('chinesetrackchange',e=>events.push(e.detail.teach));
  const english=w.ChinesePractice.items('en')[0];
  assert.equal(d.documentElement.dir,'rtl');
  assert.equal($('#langSelect').value,'ar');
  assert.equal($('[data-teach=en]').getAttribute('aria-pressed'),'true');
  assert.ok($('#zhFilm').src.endsWith('E01.mp4'));
  assert.equal($('.zh-word h2').textContent,english.zh);
  assert.equal($('#zhCaptions').value,'ar');
  assert.equal(d.querySelectorAll('[data-video^=E]').length,20);
  assert.equal(d.querySelectorAll('[data-video^=C]').length,0);
  for(const cc of ['zh','en','ar','off','both']){
    sel('#zhCaptions',cc);
    assert.equal($('#zhCaptionsLive').hidden,cc==='off');
    for(const cue of english.cues){
      $('#zhFilm').currentTime=cue[0];
      $('#zhFilm').dispatchEvent(new w.Event('timeupdate'));
      assert.equal($('#zhCaptionsLive').textContent,P.lines(cue,cc).map(pair=>pair[1]).join(''));
    }
    if(cc==='zh')assert.equal($('.zh-translation').textContent,'');
  }
  click('[data-do=loop]');
  assert.ok(played.at(-1).src.endsWith('E01.mp3'));
  const loop=played.at(-1);
  click('[data-do=save]');
  click('#zhPractice [data-do=test]');click('[data-answer="0"]');
  assert.equal(w.Journey.summary().xp,10);
  assert.equal(state().answers.E01.correct,true);
  click('#zhPractice [data-do=next]');
  const second=w.location.hash;
  assert.match(second,/^#E/);
  click('#zhSound');
  assert.equal($('#zhFilm').muted,false);
  $('#zhFilm').currentTime=2;
  click('[data-teach=ar]');
  assert.ok(loop.paused);
  assert.equal(w.location.hash,'#C02');
  assert.equal($('#zhFilm').muted,false);
  assert.equal(new URL(w.location.href).searchParams.get('teach'),'ar');
  assert.equal($('#zhCaptions').value,'both');
  assert.equal($('#zhDue').textContent,'');
  assert.equal(Object.keys(state().favorites).length,0);
  assert.equal(Object.keys(state().answers).length,0);
  click('[data-do=save]');
  click('#zhReview');
  assert.equal(w.location.hash,'#C02');
  click('[data-answer="0"]');click('#zhPractice [data-do=next]');
  assert.equal(w.Journey.summary().xp,20);
  click('[data-teach=en]');
  assert.equal(w.location.hash,second);
  assert.equal($('#zhPosition').textContent,'2 / 20');
  Object.defineProperty($('#zhFilm'),'duration',{value:10});
  $('#zhFilm').dispatchEvent(new w.Event('loadedmetadata'));
  assert.equal($('#zhFilm').currentTime,2);
  assert.deepEqual(Object.keys(state('ar').favorites),['C02']);
  assert.deepEqual(Object.keys(state('en').favorites),['E01']);
  assert.equal($('#zhDue').textContent,'1');
  assert.equal($('#langSelect').value,'ar');
  click('#zhReview');
  assert.equal(w.location.hash,'#E01');
  click('[data-teach=ar]');
  assert.equal(w.location.hash,'#C02');
  click('[data-teach=en]');
  click('#zhFeed');
  assert.equal(w.location.hash,second);
  assert.equal($('#zhPosition').textContent,'2 / 20');
  assert.deepEqual(events,['ar','en','ar','en']);
  await tick();
});

test('track settings • the selected course owns the goal and topic, both courses share subtitle preferences',async t=>{
  const {w,$,click,sel,state}=launch(t,'lang=zh&teach=ar#C02');
  click('[data-do=prefs]');
  sel('#zhPrefTeach','en');
  sel('#zhPrefCaptions','zh');
  sel('#zhFocus','listening');
  sel('#zhInterest','food');
  sel('#zhLevel','2');
  click('[data-do=apply]');
  assert.equal(state('en').focus,'listening');
  assert.equal(state('en').level,2);
  assert.deepEqual(state('en').topics,['food']);
  assert.equal(state('ar').focus,'balanced');
  assert.equal(state('ar').level,1);
  assert.equal(w.localStorage.getItem('tiktalk.chineseCC'),'zh');
  assert.equal($('#zhCaptions').value,'zh');
  click('[data-teach=ar]');
  assert.equal(w.location.hash,'#C02');
  assert.equal($('#zhCaptions').value,'zh');
  sel('#zhCaptions','off');
  click('[data-do=prefs]');
  sel('#zhPrefTeach','en');
  assert.equal($('#zhFocus').value,'listening');
  assert.equal($('#zhInterest').value,'food');
  assert.equal($('#zhLevel').value,'2');
  sel('#zhFocus','vocabulary');
  click('#zhPrefs [data-do=close]');
  assert.equal(state('en').focus,'listening');
  assert.equal($('#chineseApp').dataset.teaching,'ar');
  click('[data-teach=en]');
  assert.equal($('#zhCaptions').value,'off');
  assert.equal($('#zhCaptionsLive').hidden,true);
  assert.equal(w.localStorage.getItem('tiktalk.teach'),'en');
  let locale;
  // Observe the handoff to the site-wide language picker without navigating in jsdom.
  w.document.addEventListener('change',event=>{
    if(event.target.id==='langSelect'){
      event.stopImmediatePropagation();
      locale=event.target.value;
    }
  },true);
  click('[data-do=prefs]');
  sel('#zhPrefLocale','ar');
  click('[data-do=apply]');
  assert.equal(locale,'ar');
  assert.equal($('#zhCaptions').value,'off');
  assert.equal(new URL(w.location.href).searchParams.get('teach'),'en');
  await tick();
});

test('track missing • a missing catalog stays separate, with a working switch back',async t=>{
  const {w,$,click}=launch(t,'lang=ar&teach=ar#C02');
  w.ENGLISH_MANDARIN=undefined;
  click('[data-teach=en]');
  assert.ok($('#zhStage').hidden);
  assert.ok($('#zhPractice [data-do=reload]'));
  assert.equal($('#zhFilm').hasAttribute('src'),false);
  click('[data-teach=ar]');
  assert.equal($('#zhStage').hidden,false);
  assert.equal(w.location.hash,'#C02');
  await tick();
});

test('track links • an existing C or E link opens the matching lesson even with a conflicting preference',async t=>{
  const existing=launch(t,'lang=en&teach=en&cc=zh#C02',{seed:{captions:'ar'}});
  assert.equal(existing.$('#chineseApp').dataset.teaching,'ar');
  assert.equal(existing.state().captions,'ar');
  assert.equal(existing.$('#zhCaptions').value,'zh');
  const shared=launch(t,'lang=en&teach=ar&cc=ar#E01',{seed:{captions:'both'}});
  assert.equal(shared.$('#chineseApp').dataset.teaching,'en');
  assert.equal(shared.$('#langSelect').value,'en');
  assert.equal(shared.$('#zhCaptions').value,'ar');
  // A shared CC preview leaves the returning learner’s original selection intact.
  assert.equal(shared.state().captions,'both');
  assert.equal(shared.w.localStorage.getItem('tiktalk.chineseCC'),'both');
  const saved=launch(t,'lang=ar&teach=en&mode=saved',{seed:{favorites:{C02:true}},english:{favorites:{E04:true}}});
  assert.equal(saved.$('#zhShelf').open,true);
  assert.equal(saved.d.querySelectorAll('[data-video]').length,1);
  assert.ok(saved.$('[data-video=E04]'));
  const review=launch(t,'lang=ar&mode=review#E09',{english:{favorites:{E01:true,E09:true}}});
  assert.equal(review.w.location.hash,'#E09');
  assert.ok(review.$('[data-answer]'));
  await tick();
});

test('English-led catalog • every video, poster, phrase recording, subtitle cue, quiz and source stays in its course',async t=>{
  const {w,click,$,played,state}=launch(t,'lang=en&teach=en&cc=both');
  const lessons=w.ChinesePractice.items('en');
  assert.equal(lessons.length,20);
  for(const item of lessons){
    click('[data-do=library]');
    click('[data-video='+item.id+']');
    assert.equal(w.location.hash,'#'+item.id);
    assert.ok($('#zhFilm').src.endsWith(item.id+'.mp4'));
    assert.ok($('#zhFilm').poster.endsWith(item.id+'.jpg'));
    assert.equal($('.zh-by a').href,item.sourceUrl);
    assert.equal($('.zh-word h2').textContent,item.zh);
    for(const cue of item.cues){
      $('#zhFilm').currentTime=cue[0];
      $('#zhFilm').dispatchEvent(new w.Event('timeupdate'));
      assert.equal($('#zhCaptionsLive').textContent,cue.slice(2).join(''));
    }
    click('#zhPractice [data-do=hear]');
    assert.ok(played.at(-1).src.endsWith(item.id+'.mp3'));
    click('#zhPractice [data-do=test]');
    click('[data-answer="2"]');
    assert.ok($('#zhResult').textContent.includes(item.meanings[2][0]));
    click('[data-answer="0"]');
    assert.ok($('#zhResult').textContent.includes(item.pinyin));
    click('#zhPractice [data-do=next]');
  }
  assert.equal(Object.keys(state().answers).length,20);
  assert.equal(state('ar'),null);
  assert.equal(w.Journey.summary().xp,200);
  await tick();
});

test('welcome • Mandarin uses the selected instruction track and level',async t=>{
  const {w,$,click}=launch(t,'lang=en&start=1');
  const select=$('#ttWelcome [name=teach]');
  select.value='ar';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  click('#ttWelcome [value=independent]');
  const line=$('.tw-preview strong').textContent;
  click('#twDirect');await tick();
  assert.equal($('.zh-word h2').textContent,line);
  assert.equal($('#zhCaptions').value,'ar');
  assert.equal(w.ChinesePractice.items('ar').find(x=>x.id===w.location.hash.slice(1)).level,3);
  assert.equal($('dialog[open]'),null);
});

test('placement • Mandarin from Arabic with the option to change the result before saving',async t=>{
  const {w,$,click,played}=launch(t,'lang=ar&start=1&check=1');
  click('#ttWelcome form [type=submit]');
  for(const n of [2,1,0]){
    assert.ok(played.at(-1).src.endsWith(w.TikPlacementItems('zh','ar')[n].audio));
    played.at(-1).dispatchEvent(new w.Event('ended'));
    click('#twUnsure');click('.tw-test [type=submit]');
  }
  assert.equal($('.tw-levels :checked').value,'starter');
  assert.equal(w.localStorage.getItem('tiktalk.learner.v1'),null);
  click('#twDirect');
  click('#ttWelcome [value=guided]');click('#twDirect');await tick();
  assert.equal($('#zhCaptions').value,'ar');
  assert.equal(w.TikLearner.read('zh','ar').level,'guided');
});
