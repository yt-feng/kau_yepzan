const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const R=require('../arabic-review.js');
const day=86400000;
const clip=(id,word=id,topic='social',level='sound')=>({id,word,topics:[topic],level});
const a=clip('a','salam'), a2=clip('a2','salam');
const b=clip('b','shukran','business'), c=clip('c','ma','culture');
const d=clip('d','taxi','city'), e=clip('e','ahla','city','word'), f=clip('f','line','business','verse');
const all=[a,a2,b,c,d,e,f];
const blank=()=>R.read(null,all);
const ids=rows=>rows.map(r=>r.item.id);
const first=(s,n=0,items=all)=>R.plan(items,s,'sound',n)[0];
const storage=value=>({
  getItem(key){assert.equal(key,R.key);return JSON.stringify(value);},
  setItem(key,text){assert.equal(key,R.key);value=JSON.parse(text);}
});

test('one code path for browser and CommonJS, safe before any preferences are saved',()=>{
  const sandbox={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../arabic-review.js'),'utf8'),sandbox);
  assert.equal(sandbox.ArabicReview.key,'tiktalk.arabic.review.v1');
  assert.equal(sandbox.ArabicReview.plan(all,blank(),null)[0].item.id,'a');
  assert.deepEqual(blank(),{topics:[],step:0,history:[],words:{}});
  assert.deepEqual(R.plan([],blank(),'sound'),[]);
  assert.deepEqual(ids(R.plan(all,blank(),'unknown')),['a','b','c','d']);
  assert.deepEqual(R.plan([e,f],blank(),'sound'),[]);
});

test('interests are a union within the chosen stage and cannot unlock harder clips',()=>{
  const state={...blank(),topics:['business','city']};
  assert.deepEqual(ids(R.plan(all,state,'sound')),['b','d']);
  assert.deepEqual(ids(R.plan(all,state,'word')),['e','b','d']);
  assert.deepEqual(ids(R.plan(all,state,'verse')),['f','e','b','d']);
  assert.deepEqual(ids(R.plan([a,e,f],state,'sound')),['a']);
  assert.deepEqual(ids(R.plan([a,clip('g'),c,d],R.record(blank(),a),'sound')),['c','d','g','a']);
  assert.deepEqual(ids(R.plan([a,e,f],{...state,topics:['social']},'verse')),['a']);
});

test('passively finishing a video brings the word back after two others with a new example',()=>{
  let state=blank();
  const items=[a,a2,b,c,d,...Array.from('ghijklm',x=>clip(x))];
  const firstAt=n=>first(state,n,items);
  state=R.record(state,a,undefined,0);
  assert.equal(state.words.salam.rating,'heard');
  assert.equal(state.words.salam.dueStep,3);
  for(const [i,it] of [b,c].entries()){
    assert.equal(firstAt(i+1).reason,'new');
    state=R.record(state,it,'heard',i+1);
  }
  assert.deepEqual(firstAt(3),{item:a2,reason:'repeat'});
  state=R.record(state,a2,'heard',3);
  assert.equal(state.words.salam.dueStep,state.step+5);
  for(const it of items.slice(-5))state=R.record(state,it,'heard',4);
  assert.equal(R.plan(items,state,'sound',5).find(r=>r.item.id==='a').reason,'repeat');
  state=R.record(state,a,'heard',6);
  assert.equal(state.words.salam.dueAt,day+6);
  assert.equal(state.words.salam.dueStep,null);
  assert.equal(first(state,day+6,[a,a2]).reason,'review');
  assert.equal(R.record(state,a2,'heard',day+6).words.salam.dueAt,4*day+6);
});

test('a hard word comes back after one other, a familiar word after two or an elapsed interval',()=>{
  const s=R.record(blank(),a,'again',0);
  assert.equal(first(s).reason,'new');
  assert.deepEqual(first(R.record(s,b,'ok',1),2),{item:a2,reason:'again'});
  assert.deepEqual(first(s,120000),{item:a2,reason:'again'});
  const t=R.record(blank(),a,'ok',0);
  const u=R.record(t,b,'ok',1);
  assert.equal(first(u,2).reason,'new');
  assert.equal(first(R.record(u,c,'ok',2),3).reason,'repeat');
  assert.deepEqual(first(t,600000),{item:a2,reason:'review'});
});

test('same-day optional replay of learned words preserves the review date',()=>{
  let s=R.record(blank(),a,'known',0);
  for(let n=1;n<=10;n++)s=R.record(s,a2,'known',n);
  assert.equal(s.words.salam.streak,1);
  assert.equal(s.words.salam.dueAt,day);
  const store=storage();
  assert.ok(R.write(store,s));
  assert.deepEqual(R.read(store,all),s);
  assert.equal(first(s,day-1).reason,'new');
  assert.deepEqual(first(s,day),{item:a,reason:'review'});
  s=R.record(s,a,'known',day);
  assert.equal(s.words.salam.dueAt,4*day);
  assert.equal(R.record(s,a,'again',day+1).words.salam.streak,0);
});

test('one eligible clip never empties the queue, even when the next review is tomorrow',()=>{
  let s={...blank(),topics:['city']};
  for(let n=0;n<50;n++){
    const queue=R.plan(all,s,'sound',n);
    assert.deepEqual(ids(queue),['d']);
    s=R.record(s,queue[0].item,'heard',n);
  }
  assert.equal(first(s,60).reason,'practice');
  assert.equal(s.words.taxi.streak,3);
  assert.equal(s.words.taxi.count,50);
  assert.equal(s.history.length,20);
  assert.equal(s.words.taxi.dueAt,day+2);
});

test('even continuous retries leave room for new words, and alternate with reviews',()=>{
  const list=Array.from('abcdefghijkl',x=>clip(x));
  for(const rating of ['again','heard']){
    let s=blank();
    const heard=[];
    for(let n=0;n<40;n++){
      const row=first(s,n*30000,list);
      heard.push(row.item.word);
      s=R.record(s,row.item,rating,n*30000);
    }
    assert.equal(new Set(heard).size,list.length);
    assert.ok(heard.every((x,i)=>x!==heard[i-1]));
    assert.ok(heard.filter(x=>x==='a').length>=3);
  }
});

test('progress is immutable, scoped to the live catalog, and tolerates unavailable or corrupt storage',()=>{
  const s=blank();
  const next=R.record(s,a,'heard',0);
  assert.deepEqual(s,blank());
  assert.deepEqual(R.record(next,a,'invalid'),next);
  assert.equal(R.write(null,next),false);
  assert.deepEqual(R.read({getItem:()=>'{bad'},all),blank());
  const broken=storage({step:3,topics:['city','other','city'],history:['a','bad','b'],
    words:{...next.words,ghost:next.words.salam,shukran:{rating:'again',count:-1}}});
  assert.deepEqual(R.read(broken,all),{...next,step:3,topics:['city'],history:['a','b']});
  const after=R.read(storage(next),[a2]);
  assert.equal(after.words.salam.lastId,null);
  assert.equal(after.words.salam.count,1);
  assert.deepEqual(after.history,[]);
});

test('every short has a playable asset pair and a bounded replay in the matching source',()=>{
  const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
  const context={window:{}};
  const root=path.resolve(__dirname,'..');
  vm.runInNewContext(fs.readFileSync(path.join(root,'arabic-shorts-data.js'),'utf8'),context);
  const list=context.window.ArabicShorts;
  assert.equal(new Set(list.map(s=>s.id)).size,list.length);
  assert.ok(list.length>=30);
  const topics=new Set();
  for(const s of list){
    assert.match(s.id,/^D\d\d$/);
    assert.match(s.word,/^[a-z-]+$/);
    assert.match(s.source,/^https:\/\/www\.douyin\.com\/video\/\d+$/);
    assert.ok(s.start>=0&&s.start<s.end&&s.end<=s.duration,s.id);
    assert.ok(s.zh&&s.creator&&s.scene&&s.latin&&s.ar);
    if(s.level==='sound')s.topics.forEach(t=>topics.add(t));
    const asset=path.join(root,'assets','arabic','shorts',s.id);
    for(const ext of ['.jpg','.mp4']){
      const handle=fs.openSync(asset+ext,'r');
      const bytes=Buffer.alloc(16);
      try{assert.equal(fs.readSync(handle,bytes),16);}finally{fs.closeSync(handle);}
      if(ext==='.mp4')assert.equal(bytes.toString('ascii',4,8),'ftyp');
      else assert.equal(bytes.readUInt16BE(0),0xffd8);
    }
  }
  assert.equal(topics.size,4);
});
