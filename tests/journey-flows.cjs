// Run with jsdom 26 on NODE_PATH and node --test tests/journey-flows.cjs.
// Exercise the actual header and progress dialog without loading a media player.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

async function shell(t,page,query,records={}){
  const errors=[];
  const virtualConsole=new VirtualConsole();
  virtualConsole.on('jsdomError',err=>errors.push(err));
  const dom=new JSDOM(file(page+'.html'),{url:'https://localhost/'+page+'.html?'+query,runScripts:'outside-only',virtualConsole});
  const w=dom.window,d=w.document;
  t.after(()=>{w.close();assert.deepEqual(errors,[]);});
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.startChinese=w.startMandarin=w.startLearning=()=>{};
  for(const [k,v] of Object.entries(records))w.localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));
  const shared=/^\.\/(?:learning-core|chinese-core|experience|journey-transfer|journey|main)\.js$/;
  for(const script of d.querySelectorAll('script[src]')){
    const src=script.getAttribute('src').split('?')[0];
    if(shared.test(src))w.eval(file(src));
  }
  await new Promise(resolve=>setImmediate(resolve));
  const $=s=>d.querySelector(s);
  function follow(node){
    node.addEventListener('click',e=>e.preventDefault(),{once:true});
    node.click();
    return new URL(node.href);
  }
  return {w,d,$,follow};
}
const pending={correct:false,at:1,dueAt:1};
const records={
  'tiktalk.teach':'ar','tiktalk.chineseCC':'zh',
  'tiktalk.chinese.v1':{favorites:{C01:true},answers:{C01:pending,C02:pending}},
  'tiktalk.chineseEn.v1':{favorites:{E01:true,E02:true},answers:{E02:pending}},
  'tiktalk.learning.v1':{favorites:{A010:true}}
};

test('Mandarin bookmarks and review links use their own teaching records and retain shared subtitle previews',async t=>{
  const {w,d,$,follow}=await shell(t,'chinese','lang=en&teach=ar&cc=ar#E01',records);
  assert.match(d.title,/Chinese in English/);
  $('#phrasebook').click();
  const links=Array.from(d.querySelectorAll('.beta-saved a'));
  assert.deepEqual(links.map(x=>x.querySelector('b').textContent),['1','2','1','0','0']);
  assert.match(links[0].textContent,/Chinese in Arabic/);
  assert.match(links[1].textContent,/Chinese in English/);
  for(const [i,teach] of ['ar','en'].entries()){
    const target=follow(links[i]);
    assert.equal(target.pathname,'/chinese.html');
    assert.equal(target.searchParams.get('mode'),'saved');
    assert.equal(target.searchParams.get('lang'),'en');
    assert.equal(target.searchParams.get('teach'),teach);
    assert.equal(target.searchParams.get('cc'),'ar');
  }
  assert.equal(follow(links[2]).searchParams.has('teach'),false);
  $('.beta-saved').close();
  w.Journey.award('zh','C01',true);
  w.Journey.award('zh','E01',true);
  $('.jt-bar').click();
  const current=$('.jt-links a');
  const other=$('.jt-other-review');
  assert.equal(current.querySelector('bdi').textContent,'20 XP');
  assert.match(current.textContent,/Review 1/);
  assert.match(other.textContent,/Review 2/);
  for(const [link,teach] of [[current,'en'],[other,'ar']]){
    const url=new URL(link.href);
    assert.equal(url.searchParams.get('teach'),teach);
    assert.equal(url.searchParams.get('cc'),'ar');
    assert.equal(url.searchParams.get('mode'),'review');
  }
  assert.equal(w.localStorage.getItem('tiktalk.teach'),'ar');
  assert.equal(w.localStorage.getItem('tiktalk.chineseCC'),'zh');
});

test('in-place teaching changes update titles, keep C/E lesson links authoritative and leave language guides alone',async t=>{
  const {w,d,$,follow}=await shell(t,'chinese','lang=ar&teach=en&cc=zh#C02');
  assert.match(d.title,/بالعربية/);
  w.history.replaceState(null,'','?lang=ar&teach=en&cc=zh#E01');
  d.dispatchEvent(new w.CustomEvent('chinesetrackchange',{detail:{teach:'en'}}));
  assert.match(d.title,/بالإنجليزية/);
  const home=follow($('.brand'));
  assert.equal(home.searchParams.get('teach'),'en');
  assert.equal(home.searchParams.get('cc'),'zh');
  const lesson=d.createElement('a');
  lesson.href='chinese.html?teach=en#C02';
  d.body.append(lesson);
  assert.equal(follow(lesson).searchParams.get('teach'),'ar');
  lesson.href='guide.html?lang=en';
  lesson.hreflang='en';
  assert.equal(follow(lesson).searchParams.get('lang'),'en');
});

test('another course can open English-taught Mandarin reviews without the Mandarin catalogue',async t=>{
  const {w,$}=await shell(t,'learn','lang=zh',{...records,'tiktalk.teach':'en'});
  assert.equal(w.ChinesePractice,undefined);
  $('.jt-bar').click();
  const link=$('.jt-links a');
  assert.equal(new URL(link.href).searchParams.get('teach'),'en');
  assert.match(link.textContent,/复习 1 项/);
  assert.match($('.jt-other-review').textContent,/复习 2 项/);
});
