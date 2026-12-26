const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function page(t,lang='zh',{records={},blocked=false,query='',first=false}={}){
  const errors=[];
  const console=new VirtualConsole();
  console.on('jsdomError',e=>errors.push(e));
  const dom=new JSDOM(file('index.html'),{url:'https://tiktalk.ac/index.html?lang='+lang+query,
    runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console});
  const w=dom.window,d=w.document,$=s=>d.querySelector(s);
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  if(blocked)Object.defineProperty(w,'localStorage',{get(){throw new Error('blocked');}});
  for(const [k,v] of Object.entries(records))w.localStorage.setItem(k,JSON.stringify(v));
  for(const script of d.querySelectorAll('script[src]'))w.eval(file(script.getAttribute('src').split('?')[0]));
  await tick();
  if(!first)$('#twSkip')?.click();
  const click=selector=>{assert.ok($(selector),selector);$(selector).click();};
  const choose=(name,value)=>{
    const input=$('.tl-settings [name='+name+']');
    if(input.tagName==='SELECT'){
      input.value=value;
      assert.equal(input.value,value);
      input.dispatchEvent(new w.Event('change',{bubbles:true}));
    }else click('.tl-settings [name='+name+'][value='+value+']');
  };
  const save=async()=>{click('.tl-settings [type=submit]');await tick();assert.equal($('dialog[open]'),null);};
  return {w,$,click,choose,save,api:w.TikLearner,entry:()=>new URL($('.tt-start').href)};
}
for(const lang of ['zh','en','ar'])test(lang+' • first visit offers real course links and a working skip',async t=>{
  const {w,$,click}=await page(t,lang,{first:true,query:'&utm_source=bookmark'});
  assert.ok($('#ttWelcome[open]'));
  assert.equal($('.tw-lang select').value,lang);
  assert.equal(w.localStorage.getItem('tiktalk.lastPath'),null);
  assert.equal(w.localStorage.getItem('tiktalk.learner.v1'),null);
  for(const [id,path] of Object.entries({quran:'quran',en:'learn',zh:'chinese',arabic:'arabic',music:'music'})){
    const link=$('#ttWelcome [data-target='+id+']');
    const dest=new URL(link.href);
    assert.equal(dest.pathname,'/'+path+'.html');
    assert.equal(dest.searchParams.get('lang'),id==='arabic'?'zh':lang);
    assert.equal(dest.searchParams.get('start'),id==='music'?null:'1');
  }
  click('#twSkip');
  assert.equal($('#ttWelcome'),null);
  assert.equal(w.localStorage.getItem('tiktalk.welcome.v1'),'skipped');
  assert.equal(w.localStorage.getItem('tiktalk.learner.v1'),null);
  click('#ttLearner');assert.ok($('.tl-settings[open]'));
});
test('returning learners, direct lessons and shared caption links stay out of the flow',async t=>{
  for(const options of [
    {records:{'tiktalk.welcome.v1':'skipped'}},{records:{'tiktalk.learner.v1':{course:'quran'}}},
    {records:{'tiktalk.quran.v1':{last:'27'}}},{query:'#conversations'},{query:'&teach=ar&cc=both'}
  ]){
    const {$}=await page(t,'zh',{...options,first:true});
    assert.equal($('#ttWelcome'),null);
  }
});
test('the back button restores the home page after finishing a lesson without reopening the welcome',async t=>{
  const {w,$}=await page(t,'zh',{first:true});
  w.localStorage.setItem('tiktalk.welcome.v1','started');
  w.dispatchEvent(new w.PageTransitionEvent('pageshow',{persisted:true}));
  assert.equal($('#ttWelcome'),null);
});
for(const lang of ['zh','en','ar'])test(lang+' • choose Quran support independently of UI and mother tongue',async t=>{
  const {w,$,click,choose,save,api,entry}=await page(t,lang);
  assert.equal($('dialog[open]'),null);
  assert.equal(api.read('quran').native,'');
  assert.equal(api.read('quran').teach,lang);
  assert.equal(api.read('quran').level,lang==='ar'?'independent':'starter');
  click('#ttLearner');
  choose('course','quran');choose('native','en');choose('teach','zh');
  assert.equal($('.tl-settings [name=level]:checked').value,'starter');
  choose('level','starter');
  await save();
  assert.equal(w.document.documentElement.lang,lang);
  assert.equal(w.localStorage.getItem('lang'),null);
  assert.equal(entry().pathname,'/quran.html');
  assert.equal(entry().searchParams.get('mode'),'teacher');
  assert.equal(entry().searchParams.has('native'),false);
  assert.match($('#tt-title').textContent,/shuk · ran/);
  const item=w.QuranReels.find(r=>r.key===new URL($('.tt-next-row').href).searchParams.get('reel'));
  assert.ok(item.last-item.first<=1);
  assert.deepEqual({...api.read('quran')},{course:'quran',teach:'zh',native:'en',level:'starter'});
  assert.equal(w.localStorage.getItem('tiktalk.lastPath'),'quran');
  if(lang==='zh')assert.match($('#ttLearner').textContent,/古兰经阿语 · 中文讲解 · 零基础/);
  assert.ok(api.setLevel('quran','guided'));
  const untouched=w.localStorage.getItem(api.key);
  const cancelled=api.open('quran');
  assert.equal($('.tl-settings [name=level]:checked').value,'guided');
  choose('native','fr');
  click('.tl-settings header button');
  assert.equal(await cancelled,false);
  assert.equal(w.localStorage.getItem(api.key),untouched);
  api.reset('quran');
  assert.equal(api.read('quran').native,'en');
  assert.equal(api.read('quran').teach,lang);
  assert.equal(api.read('quran').level,lang==='ar'?'independent':'starter');
});

test('choosing beginner on the home page retains a long bookmark after an easier first clip',async t=>{
  const {w,$,click,choose,save,entry}=await page(t,'zh',{records:{
    'tiktalk.quran.v1':{last:'2'},'tiktalk.quran.deck.1':{last:'2-255-255',mode:'surah'}
  }});
  click('#ttLearner');choose('course','quran');choose('level','starter');await save();
  assert.equal(entry().searchParams.get('mode'),'teacher');
  assert.match($('.tt-reading').textContent,/谢谢/);
  assert.equal(new URL($('.tt-next-row').href).searchParams.get('reel'),'2-255-255');
  assert.match($('.tt-next-row').textContent,/上次听到这里/);
});

test('switching courses connects each language to the existing channel and preserves review history',async t=>{
  const {w,$,click,choose,save,api,entry}=await page(t,'zh',{records:{
    'tiktalk.learning.v1':{favorites:{A010:true}},
    'tiktalk.arabic.shorts.v1':{slow:true},
    'tiktalk.quran.v1':{saved:['94-5-6']}
  }});
  click('#ttLearner');choose('course','en');choose('teach','ar');choose('level','guided');await save();
  assert.equal(entry().pathname,'/learn.html');
  assert.equal($('.tt-cc select').value,'ar');
  assert.equal(w.LearningCore.read(w.localStorage).level,2);
  assert.ok(w.LearningCore.read(w.localStorage).favorites.A010);
  click('#ttLearner');choose('course','zh');choose('teach','en');choose('level','independent');await save();
  assert.equal(entry().pathname,'/chinese.html');
  assert.equal(entry().searchParams.get('teach'),'en');
  assert.equal(w.ChinesePractice.read(w.localStorage,'zh','en').level,3);
  assert.equal(w.ChinesePractice.read(w.localStorage,'zh','ar').level,1);
  click('#ttLearner');choose('course','arabic');
  assert.equal($('.tl-settings [name=teach]').disabled,true);
  choose('level','guided');await save();
  assert.equal(entry().pathname,'/arabic.html');
  const daily=JSON.parse(w.localStorage.getItem('tiktalk.arabic.shorts.v1'));
  assert.equal(daily.level,'word');assert.equal(daily.slow,true);
  assert.equal(api.read('en').teach,'ar');assert.equal(api.read('en').level,'guided');
  assert.equal(api.read('zh').level,'independent');
  assert.deepEqual(JSON.parse(w.localStorage.getItem('tiktalk.quran.v1')),{saved:['94-5-6']});
});

test('invalid profile data is ignored and blocked storage still allows selection in the current view',async t=>{
  const bad=await page(t,'zh',{records:{'tiktalk.learner.v1':{course:'constructor',native:'<img>',quran:{teach:'other',level:'__proto__'}}}});
  assert.deepEqual({...bad.api.read()},{course:'quran',teach:'zh',native:'',level:'starter'});
  const {click,choose,save,api,entry}=await page(t,'zh',{blocked:true});
  click('#ttLearner');choose('course','quran');choose('level','guided');await save();
  assert.equal(entry().pathname,'/quran.html');
  assert.equal(api.read().level,'guided');
});

test('placement • settings offer a course-specific retest without saving a new profile',async t=>{
  const {w,$,choose,click}=await page(t);
  click('#ttLearner');
  for(const course of ['en','zh','arabic','quran']){
    choose('course',course);
    const url=new URL($('#tl-check').href);
    assert.equal(url.pathname,'/'+({en:'learn',zh:'chinese'}[course]||course)+'.html');
    assert.equal(url.searchParams.get('check'),'1');
    assert.equal(url.searchParams.get('start'),'1');
    assert.ok(!['play','native','teach'].some(k=>url.searchParams.has(k)));
    assert.equal(w.localStorage.getItem('tiktalk.learner.v1'),null);
  }
});
