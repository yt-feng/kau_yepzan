// Integration tests for the real homepage script order. Run with jsdom 26 on
// NODE_PATH and node --test tests/today-flows.cjs. No server or media downloads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM, VirtualConsole} = require('jsdom');
const base = path.resolve(__dirname, '..');
const file = name => fs.readFileSync(path.join(base, name), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const C = require('../learning-core.js');
const Z = require('../chinese-core.js');
const J = require('../journey.js');
const M = require('../music-core.js');

async function launch(t, query, {records={}, blocked=false, failSound=false, page='index'}={}) {
  const errors=[], played=[], paused=[];
  const virtualConsole=new VirtualConsole();
  virtualConsole.on('jsdomError', error=>errors.push(error));
  const dom=new JSDOM(file(page+'.html'),{
    url:'https://localhost/'+page+'.html?'+query, runScripts:'outside-only',
    pretendToBeVisual:true, virtualConsole
  });
  const w=dom.window, d=w.document;
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.HTMLMediaElement.prototype.play=async function(){
    played.push(this);
    if(failSound&&played.length===1)throw new w.DOMException('Playback denied','NotAllowedError');
  };
  w.HTMLMediaElement.prototype.pause=function(){paused.push(this);};
  if(blocked)Object.defineProperty(w,'localStorage',{get(){throw new w.DOMException('Unavailable','SecurityError');}});
  for(const [key,value] of Object.entries(records)){
    w.localStorage.setItem(key,typeof value==='string'?value:JSON.stringify(value));
  }
  for(const node of d.querySelectorAll('script[src]'))w.eval(file(node.getAttribute('src').split('?')[0]));
  await tick();
  const $=s=>d.querySelector(s);
  // These scenarios exercise the regular dashboard after declining setup.
  $('#twSkip')?.click();
  const all=s=>Array.from(d.querySelectorAll(s));
  const click=s=>{assert.ok($(s),s);$(s).click();};
  const select=(s,value)=>{
    const control=$(s);
    assert.ok(control,s);
    control.value=value;
    assert.equal(control.value,value,s);
    control.dispatchEvent(new w.Event('change',{bubbles:true}));
  };
  function course(id){
    click('.tt-courses [data-course="'+id+'"]');
    assert.equal($('.tt-courses [aria-pressed=true]').dataset.course,id);
    assert.equal(new URL(w.location.href).searchParams.get('course'),id);
  }
  function entry(){
    const link=$('.tt-start');
    assert.equal(link.href,$('.tt-visual').href);
    return new URL(link.href);
  }
  return {w,d,$,all,click,select,course,entry,played,paused};
}
const home=(t,query,options)=>launch(t,query,options);

for(const [lang,heading] of [['ar','دوراتك'],['en','Your courses'],['zh','我的课程']]){
  test(lang+' • localized home opens on Arabic-led Mandarin, plays C02 and honors subtitle choices',async t=>{
    const {w,d,$,all,entry,click,select,played,paused}=await home(t,'lang='+lang+'&teach=ar');
    const clip=w.CHINESE_CLIPS.find(x=>x.id==='C02');
    const initial=lang==='ar'?'ar':'en';
    const resources=all('.learning-links:not([hidden]) a');
    assert.deepEqual(resources.map(a=>a.pathname),['dictionary','translate','watch'].map(key=>'/'+initial+'/'+key+'/'));
    assert.ok(resources.every(a=>a.hreflang===initial && !a.search));
    assert.equal(d.documentElement.lang,lang);
    assert.equal(d.documentElement.dir,lang==='ar'?'rtl':'ltr');
    assert.ok(!$('#today').hidden&&$('#conversationLibrary').hidden);
    assert.equal($('#today .tt-subhead h2').textContent,heading);
    assert.equal($('.tt-courses [aria-pressed=true]').dataset.course,'zh');
    assert.equal(all('.tt-courses button').length,lang==='zh'?5:4);
    assert.equal(!!$('#navArabic'),lang==='zh');
    assert.equal(all('.tt-next-row').length,3);
    assert.equal(entry().pathname,'/chinese.html');
    assert.equal(entry().hash,'#C02');
    assert.equal($('#tt-title').textContent,clip.zh);
    assert.equal($('.tt-reading').textContent,clip.pinyin);
    assert.equal($('.tt-cc select').value,initial);
    assert.equal($('.tt-meaning').textContent,clip[initial]);
    assert.equal($('dialog[open]'),null);
    assert.equal(played.length,0);
    click('.tt-listen');
    const audio=played.at(-1);
    assert.equal(new URL(audio.src).pathname,'/assets/chinese/C02.mp3');
    assert.ok(fs.statSync(path.join(base,'assets/chinese/C02.mp3')).size>0);
    assert.ok($('.tt-listen.tt-on'));
    click('.tt-listen');
    assert.equal(paused.at(-1),audio);
    assert.equal($('.tt-listen.tt-on'),null);
    select('.tt-cc select','both');
    assert.equal($('.tt-meaning [lang=ar]').textContent,clip.ar);
    assert.equal($('.tt-meaning [lang=en]').textContent,clip.en);
    select('.tt-cc select','off');
    assert.equal($('.tt-meaning'),null);
    select('.tt-cc select','en');
    assert.equal($('.tt-meaning').textContent,clip.en);
    assert.equal(Z.read(w.localStorage,'ar').captions,'en');
    assert.equal(w.localStorage.getItem(C.KEY),null);
    assert.equal(w.Journey.summary().xp,0);
    // Exercise shared-link locale propagation without navigating away in jsdom.
    $('.tt-start').addEventListener('click',e=>e.preventDefault(),{once:true});
    click('.tt-start');
    assert.equal(new URL($('.tt-start').href).searchParams.get('lang'),lang);
  });
}

test('food interest and practice focus produce different Mandarin lessons without changing English',async t=>{
  const {w,$,entry,click,select,course}=await home(t,'lang=ar');
  select('.tt-cc select','en');
  for(const [focus,id] of [['listening','C05'],['conversation','C11']]){
    click('.tt-preferences');
    select('.tt-form [name=topic]','food');
    select('.tt-form [name=focus]',focus);
    click('.tt-form .button-primary');
    assert.equal($('.tt-form[open]'),null);
    assert.equal(entry().hash,'#'+id);
    const saved=Z.read(w.localStorage,'ar');
    assert.equal(saved.focus,focus);
    assert.deepEqual(saved.topics,['food']);
    assert.equal(saved.captions,'en');
    assert.equal($('.tt-meaning').textContent,w.CHINESE_CLIPS.find(x=>x.id===id).en);
  }
  course('en');
  assert.equal(entry().hash,'#A010');
  assert.equal(entry().searchParams.get('play'),'round');
  assert.equal($('.tt-meaning [lang=ar]').textContent,w.TikExamples.find(x=>x.id==='A010').ar);
  select('.tt-cc select','zh');
  assert.equal(C.read(w.localStorage).exampleLanguage,'zh');
  assert.equal($('.tt-meaning [lang=zh]').textContent,w.TikExamples.find(x=>x.id==='A010').zh);
  course('zh');
  assert.equal(entry().hash,'#C11');
  assert.equal($('.tt-cc select').value,'en');
});

test('four course routes resume the correct recording, piano bar and Arabic passage',async t=>{
  const records={
    'tiktalk.lastPath':'en',
    [C.KEY]:{activeId:'A012'},[Z.KEY]:{activeId:'C13'},
    'tiktalk.piano.resume':'song=path&mode=rhythm&bar=4',
    'tiktalk.music.v1':['path-rhythm-4'],
    'tiktalk.quran.v1':{last:'114'}
  };
  const {w,$,entry,click,course,played,paused}=await home(t,'lang=en',{records});
  assert.equal(entry().hash,'#A012');
  assert.equal($('.tt-start').textContent.trim(),'Continue');
  click('.tt-listen');
  assert.equal(new URL(played.at(-1).src).pathname,'/assets/listening/A012.mp3');
  course('music');
  assert.equal(paused.at(-1),played.at(-1));
  assert.equal(entry().pathname,'/music.html');
  assert.deepEqual(M.readLesson(entry().searchParams),{song:'path',mode:'rhythm',bar:5});
  assert.equal($('.tt-listen'),null);
  course('quran');
  assert.equal(entry().pathname,'/quran.html');
  assert.equal(entry().searchParams.get('clip'),'114');
  assert.equal($('.tt-cc'),null);
  course('zh');
  assert.equal(entry().hash,'#C13');
  assert.equal($('.tt-start').textContent.trim(),'Continue');
  assert.equal(w.localStorage.getItem('tiktalk.lastPath'),'zh');
  assert.equal(w.Journey.summary().xp,0);
  const total=Object.values(M.songs).reduce((n,s)=>n+s.bars.length*M.modes.length,0);
  const progress=$('[data-course=music] small').textContent;
  assert.ok(progress.includes('1 / '+total),progress);
});

test('preferences preserve newer answers and saved clips from another tab and outlive a locale change',async t=>{
  const {w,$,click,select,entry}=await home(t,'lang=ar');
  select('.tt-cc select','en');
  click('.tt-preferences');
  select('.tt-form [name=topic]','food');
  select('.tt-form [name=focus]','conversation');
  const other=Z.read(w.localStorage,'ar');
  other.favorites.C02={at:Date.now()};
  C.answer(other,{id:'C03',correctIndex:0},0);
  Z.save(w.localStorage,other);
  w.dispatchEvent(new w.StorageEvent('storage',{key:Z.KEY,newValue:w.localStorage.getItem(Z.KEY)}));
  assert.equal($('.tt-form [name=focus]').value,'conversation');
  click('.tt-form .button-primary');
  const saved=Z.read(w.localStorage,'ar');
  assert.deepEqual(saved.favorites,other.favorites);
  assert.deepEqual(saved.answers,other.answers);
  assert.equal(entry().hash,'#C11');
  const second=await home(t,'lang=zh',{records:{[Z.KEY]:saved}});
  assert.equal(second.$('.tt-cc select').value,'en');
  assert.equal(second.entry().hash,entry().hash);
  assert.equal(second.w.Journey.summary().xp,0);
});

test('overdue quizzes outrank unfinished clips without showing the answer, pinyin or translation',async t=>{
  const due={correct:true,at:Date.now()-2*86400000,dueAt:Date.now()-1000};
  const records={
    [Z.KEY]:{activeId:'C01',captions:'both',answers:{C02:due}},
    [C.KEY]:{activeId:'A012',answers:{A010:due}}
  };
  const {w,$,entry,course,click,played}=await home(t,'lang=ar',{records});
  for(const [id,path,clip] of [['zh','chinese','C02'],['en','learn','A010']]){
    course(id);
    assert.equal(entry().pathname,'/'+path+'.html');
    assert.equal(entry().searchParams.get('mode'),'review');
    assert.equal(entry().hash,'#'+clip);
    assert.equal($('#tt-title').textContent,'ماذا سمعت؟');
    assert.equal($('.tt-reading'),null);
    const answer=id==='zh'?w.CHINESE_CLIPS.find(x=>x.id===clip).zh:w.LESSON_NOTES[clip][2];
    assert.ok(!$('.tt-hero').textContent.includes(answer));
    assert.equal($('.tt-meaning bdi'),null);
    click('.tt-listen');
    assert.ok(played.at(-1).src.endsWith('/'+clip+'.mp3'));
  }
  assert.equal(w.Journey.summary().xp,0);
});

test('goal changes and unique daily credits refresh the homepage and survive a progress export',async t=>{
  const {w,$,all,click,select}=await home(t,'lang=zh');
  select('.tt-cc select','both');
  click('.tt-progress');
  assert.ok($('.jt-dialog').open);
  assert.equal(all('.jt-calendar time').length,7);
  assert.equal(all('.jt-links a').length,4);
  click('.jt-goals input[value="1"]');
  assert.equal($('.tt-progress bdi').textContent,'0 / 1');
  $('.jt-dialog').close();
  assert.equal(w.Journey.award('zh','C02'),10);
  assert.equal(w.Journey.award('zh','C02'),0);
  assert.equal($('.tt-progress bdi').textContent,'1 / 1');
  assert.equal($('.tt-next h2').textContent,'加练');
  click('.jt-bar');
  assert.ok($('.jt-calendar .is-done[aria-current]'));
  assert.equal($('.jt-total').textContent,'10 XP');
  assert.equal(J.read(w.localStorage).goal,1);
  click('.jt-dialog summary');
  assert.ok($('.jt-dialog details').open);
  const raw=w.JourneyTransfer.snapshot(w.localStorage);
  const {records}=w.JourneyTransfer.parse(raw);
  assert.equal(records.chinese.captions,'both');
  assert.equal(J.stats(records.journey).xp,10);
  assert.equal(records.journey.goal,1);
  const input=$('.jt-dialog input[type=file]');
  Object.defineProperty(input,'files',{value:[{size:raw.length,text:async()=>raw}]});
  await input.onchange();
  assert.equal($('.jt-preview').hidden,false);
  click('[data-cancel]');
  assert.ok($('.jt-preview').hidden);
  assert.equal(w.Journey.summary().xp,10);
});

test('with storage unavailable, audio failure is recoverable and credit remains in this page only',async t=>{
  const {w,$,course,entry,click,select}=await home(t,'lang=ar',{blocked:true,failSound:true});
  assert.equal(entry().hash,'#C02');
  click('.tt-listen');
  await tick();
  assert.equal($('.tt-listen.tt-on'),null);
  assert.equal($('#tt-status').textContent,w.LEARNING_COPY.ar.sampleError);
  click('.tt-listen');
  assert.ok($('.tt-listen.tt-on'));
  assert.equal($('#tt-status').textContent,'');
  click('.tt-listen');
  select('.tt-cc select','en');
  assert.equal($('#tt-status').textContent,w.LEARNING_COPY.ar.storageError);
  assert.equal($('.tt-meaning').textContent,w.CHINESE_CLIPS.find(x=>x.id==='C02').en);
  assert.equal(entry().searchParams.get('cc'),'en');
  course('en');
  assert.equal(entry().pathname,'/learn.html');
  assert.equal(w.Journey.award('en','A010'),10);
  click('.tt-progress');
  assert.ok($('.jt-dialog').open);
  assert.ok($('.jt-dialog details').hidden);
  assert.equal(w.Journey.summary().xp,10);
});
test('shared Arabic track previews English CC on Arabic UI until the learner makes a choice',async t=>{
  const records={[Z.KEY]:{captions:'ar',favorites:{C02:true}}};
  const {w,$,entry,select,click,course}=await home(t,'lang=ar&cc=en',{records});
  assert.equal($('.tt-cc select').value,'en');
  assert.equal($('.tt-meaning').textContent,'How much is it?');
  assert.equal(entry().searchParams.get('cc'),'en');
  assert.equal(new URL($('#navHome').href).searchParams.get('cc'),'en');
  assert.equal(entry().hash,'#C02');
  course('en');
  assert.equal(entry().searchParams.get('cc'),null);
  course('zh');
  click('.tt-preferences');
  select('.tt-form [name=topic]','food');
  click('.tt-form .button-primary');
  assert.equal($('.tt-cc select').value,'en');
  assert.equal(Z.read(w.localStorage,'ar').captions,'ar');
  select('.tt-cc select','both');
  assert.equal(entry().searchParams.get('cc'),null);
  assert.equal(new URL(w.location.href).searchParams.get('cc'),null);
  assert.equal(Z.read(w.localStorage,'ar').captions,'both');
  assert.ok(Z.read(w.localStorage,'ar').favorites.C02);
});

test('shared navigation opens the matching collection and original dialogue links remain usable',async t=>{
  const {w,$,all,click}=await home(t,'lang=en',{
    records:{[Z.KEY]:{favorites:{C02:true}},[C.KEY]:{favorites:{A010:true}},'tiktalk.quran.v1':{saved:['113']}}
  });
  click('#phrasebook');
  const links=all('.beta-saved a');
  assert.deepEqual(links.map(x=>x.getAttribute('href')),['chinese.html?mode=saved&teach=ar','chinese.html?mode=saved&teach=en','learn.html?mode=saved','mandarin.html?saved','quran.html?mode=saved']);
  assert.deepEqual(links.map(x=>x.querySelector('b').textContent),['1','0','1','0','1']);
  $('.beta-saved').close();
  for(const id of ['conversations','dailyRoute','lessons','journalShelf']){
    w.history.replaceState(null,'','#'+id);
    w.dispatchEvent(new w.HashChangeEvent('hashchange'));
    assert.equal($('#conversationLibrary').hidden,false);
    assert.equal($('#today').hidden,true);
    assert.ok($('#'+id));
  }
  w.history.replaceState(null,'','index.html');
  w.dispatchEvent(new w.HashChangeEvent('hashchange'));
  assert.equal($('#today').hidden,false);
});
test('the continuous Quran feed resumes an exact saved reel, keeping the whole chapter separate',async t=>{
  const records={'tiktalk.lastPath':'quran','tiktalk.quran.v1':{last:'94',saved:['94-5-6']},
    'tiktalk.quran.deck.1':{last:'94-5-6',mode:'all'}};
  const {entry,$,w}=await home(t,'lang=ar',{records});
  assert.equal(entry().searchParams.get('reel'),'94-5-6');
  assert.equal(entry().searchParams.get('clip'),null);
  assert.equal($('.tt-reading').textContent,w.QuranCatalog.find(t=>t.id==='94').cues.find(c=>c.n===5).hint[2]);
  assert.ok($('.tt-visual img').src.endsWith('quran/makkah.jpg'));
  records['tiktalk.quran.deck.1'].whole=true;
  const whole=await home(t,'lang=en',{records});
  assert.equal(whole.entry().searchParams.get('clip'),'94');
});

test('English-speaking newcomers learn Mandarin in English with a separate choice of subtitles',async t=>{
  const {w,$,all,entry,click,select,course}=await home(t,'lang=en');
  assert.equal(entry().hash,'#E01');
  assert.equal(entry().searchParams.get('teach'),'en');
  assert.equal($('.tt-teaching [aria-pressed=true]').dataset.teach,'en');
  assert.ok(all('.tt-next-row').every(a=>/^#E/.test(a.hash)));
  assert.equal($('#tt-title').textContent,w.ENGLISH_MANDARIN[0].zh);
  select('.tt-cc select','ar');
  assert.equal($('.tt-meaning').textContent,w.ENGLISH_MANDARIN[0].ar);
  assert.equal(entry().hash,'#E01');
  click('[data-teach=ar]');
  assert.equal(entry().hash,'#C02');
  assert.equal(entry().searchParams.get('teach'),'ar');
  assert.equal($('.tt-cc select').value,'ar');
  select('.tt-cc select','both');
  click('[data-teach=en]');
  assert.equal(entry().hash,'#E01');
  assert.equal($('.tt-cc select').value,'both');
  assert.equal(w.localStorage.getItem('tiktalk.teach'),'en');
  assert.equal(w.document.documentElement.lang,'en');
  select('.tt-cc select','zh');
  assert.equal($('.tt-meaning'),null);
  course('en');
  assert.equal(entry().hash,'#A010');
  assert.equal($('.tt-teaching'),null);
  course('zh');
  assert.equal(entry().hash,'#E01');
  assert.equal($('.tt-cc select').value,'zh');
});
test('each Mandarin course resumes its own lesson and respects a shared subtitle link',async t=>{
  const {entry,click,$}=await home(t,'lang=ar&teach=en&cc=both',{records:{
    [Z.KEY]:{activeId:'C04',captions:'ar'},[Z.keyFor('en')]:{activeId:'E02',captions:'en'}
  }});
  for(const [teach,id] of [['en','E02'],['ar','C04'],['en','E02']]){
    click('[data-teach='+teach+']');
    assert.equal(entry().hash,'#'+id);
    assert.equal(entry().searchParams.get('cc'),'both');
    assert.equal(new URL($('#navHome').href).searchParams.get('teach'),teach);
  }
});

test('Mandarin users can go straight to a beginner clip or the separate Quran lesson and player',async t=>{
  const {w,$,all,entry,course,played}=await home(t,'lang=zh');
  assert.equal($('.tt-five [data-course=arabic] strong').textContent,'学阿拉伯语');
  assert.equal($('.tt-five [data-course=quran] strong').textContent,'古兰经阿语');
  assert.equal($('.nav-more #navArabic').getAttribute('href'),'arabic.html?lang=zh');
  course('arabic');
  assert.equal(w.localStorage.getItem('tiktalk.lastPath'),'arabic');
  assert.equal(w.localStorage.getItem('tiktalk.arabic.v1'),null);
  assert.equal(entry().pathname,'/arabic.html');
  assert.equal(entry().search,'?lang=zh');
  const R=w.ArabicReview, items=w.ArabicShorts;
  const queue=R.plan(items,R.read(w.localStorage,items),'sound');
  assert.ok(queue.length>=3);
  const first=queue[0].item;
  assert.equal($('#tt-title').textContent,first.latin);
  assert.equal($('.tt-reading').textContent,first.zh);
  assert.equal($('.tt-meaning').textContent,first.scene);
  assert.match($('.tt-start').textContent,/刷短片/);
  assert.equal($('.tt-resume').getAttribute('href'),'arabic.html?lang=zh&lesson=114-2');
  assert.doesNotMatch($('#today').textContent,/\p{Script=Arabic}/u);
  assert.equal($('.tt-cc'),null);
  assert.equal($('.tt-teaching'),null);
  assert.equal($('.tt-preferences'),null);
  assert.equal(played.length,0);
  assert.equal(w.localStorage.getItem(R.key),null);
  assert.equal(w.ArabicLessons.length,16);
  const upcoming=all('.tt-next-row'), covers=all('.tt-shorts a');
  assert.equal(covers.length,3);
  assert.equal(upcoming.length,Math.min(queue.length-1,3));
  for(const [i,link] of covers.entries()){
    assert.equal(queue[i].item.level,'sound');
    assert.equal(link.pathname,'/arabic.html');
    assert.ok(link.querySelector('img').src.endsWith('/assets/arabic/shorts/'+queue[i].item.id+'.jpg'));
    assert.equal(link.href,i?upcoming[i-1].href:entry().href);
  }
  for(const [i,link] of upcoming.entries()){
    const url=new URL(link.href);
    assert.equal(url.pathname,'/arabic.html');
    assert.equal(url.searchParams.get('lang'),'zh');
    assert.equal(url.searchParams.get('short'),queue[i+1].item.id);
  }
  course('quran');
  assert.equal(entry().pathname,'/quran.html');
  assert.equal(w.localStorage.getItem('tiktalk.arabic.v1'),null);
  course('arabic');
  assert.equal(entry().pathname,'/arabic.html');
});

test('a Quran bookmark survives across tabs without changing the Arabic video recommendation',async t=>{
  const key='tiktalk.arabic.v1';
  const {w,$,entry}=await home(t,'lang=zh',{records:{'tiktalk.lastPath':'arabic',[key]:{level:'sound',last:'114-2'}}});
  assert.equal($('.tt-courses [aria-pressed=true]').dataset.course,'arabic');
  const phrase=$('#tt-title').textContent;
  const stages=[['sound','音节跟读'],['word','单词跟读'],['verse','整句跟读']];
  for(const [index,lesson] of w.ArabicLessons.entries()){
    const [level,copy]=stages[index%stages.length];
    const next=JSON.stringify({level,last:lesson.id});
    w.localStorage.setItem(key,next);
    w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:next}));
    assert.equal($('#tt-title').textContent,phrase);
    assert.ok($('.tt-resume').title.includes(copy));
    assert.ok($('.tt-resume').title.includes(lesson.focus));
    assert.ok($('.tt-resume').textContent.includes('第 '+(index+1)+' 课'));
    assert.equal(new URL($('.tt-resume').href).searchParams.get('lesson'),lesson.id);
    assert.doesNotMatch($('#today').textContent,/\p{Script=Arabic}/u);
    assert.equal(entry().search,'?lang=zh');
    assert.equal(w.localStorage.getItem(key),next);
  }
  const bad=JSON.stringify({level:'__proto__',last:'<img src=x>'});
  w.localStorage.setItem(key,bad);
  w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:bad}));
  assert.equal($('.tt-resume').getAttribute('href'),'arabic.html?lang=zh&lesson=114-2');
  assert.doesNotMatch($('.tt-resume').textContent,/第/);
  assert.equal($('#today img[src=x]'),null);
});

test('Arabic home brings back heard words and follows selected interests without writing progress',async t=>{
  const {w,$,all,entry}=await home(t,'lang=zh&course=arabic');
  const R=w.ArabicReview, items=w.ArabicShorts;
  let state=R.read(w.localStorage,items);
  const next=()=>R.plan(items,state,'sound')[0].item;
  const refresh=()=>{
    R.write(w.localStorage,state);
    const newValue=w.localStorage.getItem(R.key);
    w.dispatchEvent(new w.StorageEvent('storage',{key:R.key,newValue}));
    assert.equal(w.localStorage.getItem(R.key),newValue);
    assert.equal($('#tt-title').textContent,next().latin);
    assert.equal($('.tt-reading').textContent,next().zh);
    assert.ok($('.tt-visual img').src.endsWith('/'+next().id+'.jpg'));
    assert.equal(entry().search,'?lang=zh');
  };
  const first=next();
  for(let i=0;i<3;i++){
    state=R.record(state,next(),'heard');
    refresh();
  }
  assert.equal(next().word,first.word);
  assert.match($('.tt-context').textContent,/再听/);
  assert.match($('.tt-five [data-course=arabic] small').textContent,/接着/);
  const topic=items.find(item=>item.level==='sound'&&item.topics.length).topics[0];
  state={...state,topics:[topic]};
  refresh();
  assert.ok(next().topics.includes(topic));
  for(const link of all('.tt-next-row')){
    const id=new URL(link.href).searchParams.get('short');
    assert.ok(items.find(item=>item.id===id).topics.includes(topic));
  }
});

test('the Arabic cover respects the clip stage independently of the Quran reading stage',async t=>{
  const key='tiktalk.arabic.shorts.v1';
  const {w,$,all}=await home(t,'lang=zh&course=arabic',{records:{
    'tiktalk.arabic.v1':{level:'verse',last:'1-4'},[key]:{level:'word'}
  }});
  const R=w.ArabicReview, items=w.ArabicShorts;
  function check(stage){
    const queue=R.plan(items,R.read(w.localStorage,items),stage);
    assert.equal($('#tt-title').textContent,queue[0].item.latin);
    for(const [i,img] of all('.tt-shorts img').entries()){
      assert.ok(img.src.endsWith('/'+queue[i].item.id+'.jpg'));
    }
    assert.equal($('.tt-resume').getAttribute('href'),'arabic.html?lang=zh&lesson=1-4');
    assert.match($('.tt-resume').title,/整句跟读/);
  }
  check('word');
  for(const level of ['verse','sound','__proto__']){
    const newValue=JSON.stringify({level});
    w.localStorage.setItem(key,newValue);
    w.dispatchEvent(new w.StorageEvent('storage',{key,newValue}));
    check(level==='__proto__'?'sound':level);
  }
  w.localStorage.setItem(key,'{broken');
  w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:'{broken'}));
  check('sound');
});

test('the Arabic cover degrades to the matching listening lesson if the shorts catalogue is missing',async t=>{
  const {w,$,entry,course}=await home(t,'lang=zh',{records:{'tiktalk.arabic.v1':{level:'word',last:'1-4'}}});
  w.ArabicShorts=undefined;
  course('arabic');
  assert.equal(entry().search,'?lang=zh&lesson=1-4');
  assert.equal($('#tt-title').textContent,'mā · li · ki');
  assert.ok($('.tt-visual img').src.endsWith('/assets/quran/'+w.ArabicLessons[1].scene+'.jpg'));
  assert.equal($('.tt-shorts'),null);
  assert.equal($('.tt-next').hidden,true);
});

test('a direct Arabic course link works without storage and remains specific to the Mandarin interface',async t=>{
  const blocked=await home(t,'lang=zh&course=arabic',{blocked:true});
  assert.equal(blocked.entry().pathname,'/arabic.html');
  assert.equal(blocked.entry().search,'?lang=zh');
  assert.ok(blocked.$('.tt-shorts img'));
  assert.ok(blocked.$('.tt-resume'));
  for(const lang of ['ar','en']){
    const {all,$,entry}=await home(t,'lang='+lang+'&course=arabic',{records:{'tiktalk.lastPath':'arabic'}});
    assert.equal(all('.tt-courses button').length,4);
    assert.equal($('#navArabic'),null);
    assert.equal(entry().pathname,'/chinese.html');
  }
});

test('the Chinese Quran page offers a separate listening course outside the existing playback controls',async t=>{
  for(const lang of ['zh','en','ar']){
    const {w,$}=await launch(t,'lang='+lang+'&clip=114&verse=2',{page:'quran'});
    assert.ok($('#qPlayer #qPlay')&&$('#qPlayer #qLoop')&&$('#qPlayer #qSwipe'));
    assert.equal(w.localStorage.getItem('tiktalk.lastPath'),'quran');
    const link=$('.q-ear-link');
    if(lang==='zh'){
      assert.ok(link&&!$('#qPlayer').contains(link));
      assert.equal(link.getAttribute('href'),'quran.html?lang=zh&mode=teacher');
      assert.match(link.textContent,/零基础学阿语/);
      assert.match(link.textContent,/中文老师带练 · 换场景记单词/);
      assert.equal($('#navArabic').getAttribute('href'),'arabic.html?lang=zh');
    }else{
      assert.equal(link,null);
      assert.equal($('#navArabic'),null);
    }
  }
});
