const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const file=p=>fs.readFileSync(path.join(__dirname,'..',p));
function setup(){
  const w={Date};
  w.window=w;
  const ctx=vm.createContext(w);
  for(const name of ['assets/vendor/fsrs','quran-catalog','quran-core']){
    vm.runInContext(file(name+'.js').toString(),ctx,{filename:name+'.js'});
  }
  return w;
}
const {QuranStudy:Q,QuranCatalog:items}=setup();
const byId=new Map(items.map(item=>[item.id,item]));
const cue=([id,n])=>byId.get(id)?.cues.find(c=>c.n===n);
const now=new Date('2026-12-21T23:59:30Z');
const storage=data=>({getItem:key=>key===Q.key?JSON.stringify(data):null});
const dueKeys=(cards,t)=>Array.from(Q.queue(cards,t),x=>x.m.id+'-'+x.skill);

test('cue selection advances exactly at the verse boundary and stays inside the current chapter',()=>{
  for(const item of items){
    for(const [i,c] of item.cues.entries()){
      assert.equal(Q.cueAt(item,c.start),c);
      assert.equal(Q.cueAt(item,c.end-0.001),c);
      assert.equal(Q.cueAt(item,c.end),item.cues[i+1]??c);
    }
    assert.equal(Q.cueAt(item,item.cues[0].start-0.001),item.cues[0]);
    assert.equal(Q.cueAt(item,item.cues.at(-1).end+0.001),item.cues.at(-1));
  }
  assert.equal(Q.cueAt(byId.get('113'),20.61).n,0);
  assert.equal(Q.cueAt(byId.get('113'),25.45).n,1);
  assert.equal(Q.cueAt(byId.get('114'),50.94).n,0);
});

test('all study phrases and endings match whole words and preserve the exact Arabic source',()=>{
  function check(phrase,ref){
    const c=cue(ref);
    assert.ok(c?.n>0,ref.join(':'));
    const parts=Q.locate(c.ar,phrase);
    assert.ok(parts,ref.join(':')+' '+phrase);
    assert.equal(parts.filter(Boolean).join(' '),c.ar);
    assert.equal(Q.plain(parts[1]),Q.plain(phrase));
    assert.deepEqual(Q.locate(c.ar,Q.plain(phrase)),parts);
  }
  for(const m of Q.motifs)for(const ref of m.refs)check(m.ar,ref);
  for(const e of Q.endings)check(e.ar,e.ref);
  assert.equal(Q.locate(cue(['OD-097',1]).ar,'مِن شَرِّ مَا خَلَقَ')[1],'مِنْ شَرِّ مَا خَلَقَ');
  assert.equal(Q.locate('أَعُوذُ'.normalize('NFD'),'أعوذ')[1],'أَعُوذُ'.normalize('NFD'));
  assert.equal(Q.locate('أَعُوذُ','اعوذ'),null);
  assert.equal(Q.locate('النَّاسِ','ناس'),null);
  assert.equal(Q.locate('مِن شَرِّ','من شر ما خلق'),null);
});

test('refuge pairs the two openings, with a different final word and a distinct audio window',()=>{
  const m=Q.motifs.find(m=>m.id==='refuge');
  const refs=Q.pair(m,'113');
  assert.deepEqual(Array.from(refs,r=>r.join(':')),['113:1','114:1']);
  const firstWords=Array.from(refs,(r,i)=>{
    const ending=Q.endings[i];
    assert.deepEqual(r,ending.ref);
    const [prefix,word,rest]=Q.locate(cue(r).ar,ending.ar);
    assert.equal(word,['الْفَلَقِ','النَّاسِ'][i]);
    assert.equal(rest,'');
    return prefix;
  });
  assert.equal(firstWords[0],firstWords[1]);
  assert.ok(cue(refs[0]).end<=cue(refs[1]).start);
});

test('every anchor rotates through the other sources once before repeating',()=>{
  for(const item of items)assert.ok(Q.listFor(item.id).length,item.id);
  for(const m of Q.motifs){
    assert.ok(m.refs.length>=2);
    assert.equal(new Set(m.refs.map(r=>r[0])).size,m.refs.length);
    for(const ref of m.refs){
      const id=ref[0], others=new Set();
      assert.ok(Q.listFor(id).includes(m));
      for(let i=0;i<m.refs.length-1;i++){
        const [first,next]=Q.pair(m,id,i);
        assert.deepEqual(first,ref);
        assert.notEqual(next[0],id);
        others.add(next.join(':'));
      }
      assert.deepEqual(others,new Set(m.refs.filter(r=>r!==ref).map(r=>r.join(':'))));
      assert.deepEqual(Q.pair(m,id,m.refs.length-1),Q.pair(m,id,0));
    }
  }
});

test('FSRS listening and recall have independent first grades, due dates and history across midnight',()=>{
  const cards={};
  const heard=Q.grade(cards,'refuge','listen',true,now);
  assert.equal(heard.changed,true);
  assert.deepEqual(Object.keys(cards),['refuge-listen']);
  const forgot=Q.grade(cards,'refuge','recall',false,now);
  assert.equal(forgot.changed,true);
  assert.equal(heard.card.reps,1);
  assert.equal(forgot.card.reps,1);
  const due=Date.parse(forgot.card.due);
  assert.equal(due,+now+60000);
  assert.ok(Date.parse(heard.card.due)>due);
  const later=setup();
  const state=later.QuranStudy.read(storage({cards,saved:['OD-121'],last:'114'}),later.QuranCatalog);
  assert.equal(state.last,'114');
  assert.deepEqual(Array.from(state.saved),['OD-121']);
  assert.deepEqual(dueKeys(state.cards,due-1),[]);
  assert.deepEqual(dueKeys(state.cards,due),['refuge-recall']);
  const retry=later.QuranStudy.grade(state.cards,'refuge','recall',true,new Date(due));
  assert.equal(retry.changed,true);
  assert.equal(retry.card.reps,2);
  assert.ok(Date.parse(retry.card.due)>due);
  assert.equal(state.cards['refuge-listen'].due,heard.card.due);
  assert.equal(state.cards['refuge-listen'].reps,1);
});

test('early practice cannot upgrade or downgrade a card even after a reload',()=>{
  const cards={};
  Q.grade(cards,'say','listen',false,now);
  Q.grade(cards,'say','recall',true,now);
  const restored=Q.read(storage({cards}),items).cards;
  const before=JSON.stringify(restored);
  for(const skill of ['listen','recall']){
    const prior=restored['say-'+skill];
    for(const t of [+now,Date.parse(prior.due)-1])for(const remembered of [true,false]){
      const result=Q.grade(restored,'say',skill,remembered,new Date(t));
      assert.equal(result.changed,false);
      assert.equal(result.card,prior);
    }
  }
  assert.equal(JSON.stringify(restored),before);
});

test('forgetting a previously learned phrase schedules the five-minute relearning step',()=>{
  const cards={};
  const first=Q.grade(cards,'from','recall',true,now).card;
  const review=new Date(first.due);
  const missed=Q.grade(cards,'from','recall',false,review).card;
  assert.equal(missed.reps,2);
  assert.equal(missed.lapses,1);
  assert.equal(Date.parse(missed.due),+review+300000);
  const restored=Q.read(storage({cards}),items).cards;
  assert.deepEqual(dueKeys(restored,+review+299999),[]);
  assert.deepEqual(dueKeys(restored,+review+300000),['from-recall']);
});

test('the queue is oldest first and excludes future, unseen and unrelated cards',()=>{
  const cards={};
  Q.grade(cards,'from','listen',false,new Date(+now+5000));
  Q.grade(cards,'refuge','recall',true,now);
  Q.grade(cards,'say','recall',false,new Date(+now-1000));
  Q.grade(cards,'praise','listen',false,now);
  cards['unknown-listen']=cards['say-recall'];
  assert.deepEqual(dueKeys(cards,+now+65000),['say-recall','praise-listen','from-listen']);
  assert.deepEqual(dueKeys(cards,Date.parse(cards['refuge-recall'].due)),
    ['say-recall','praise-listen','from-listen','refuge-recall']);
});

test('a blocked or unreadable store starts a clean lesson',()=>{
  for(const store of [null,{getItem(){throw new Error('blocked');}},{getItem:()=>'{broken'},storage(null)]){
    const state=Q.read(store,items);
    assert.equal(state.last,'113');
    assert.equal(state.saved.length,0);
    assert.deepEqual(Object.keys(state.cards),[]);
  }
});

test('dirty saved state drops invalid IDs and cards without losing valid reviews',()=>{
  const good=Q.grade({},'say','listen',true,now).card;
  const cards={'say-listen':good,'unknown-listen':good,'say-browse':good,
    'say-recall':{...good,reps:0},'call-listen':{...good,reps:1.5},
    'call-recall':{...good,due:'invalid'},'from-listen':{...good,due:{toString:null}},
    'from-recall':{...good,due:0},'refuge-listen':{due:good.due,reps:1},
    'praise-listen':{...good,stability:'bad'},'praise-recall':{...good,last_review:'bad'}};
  const state=Q.read(storage({saved:['114','gone','114',null],last:'missing',cards}),items);
  assert.deepEqual(Array.from(state.saved),['114']);
  assert.equal(state.last,'113');
  assert.deepEqual(Object.keys(state.cards),['say-listen']);
  assert.deepEqual(state.cards['say-listen'],good);
});

test('invalid exercises cannot create a review record',()=>{
  const cards={};
  for(const args of [['other','listen',true],['say','watch',false],['say','recall','false']]){
    assert.throws(()=>Q.grade(cards,...args),/Unknown exercise/);
  }
  assert.deepEqual(cards,{});
});

test('distinguishing verse endings has its own due date, even from another clip',()=>{
  const refuge=Q.motifs.find(m=>m.id==='refuge');
  const ending=Q.exercises.find(({m})=>m.id==='endings').m;
  assert.equal(Q.target(refuge,'listen',Q.pair(refuge,'113')),'endings');
  assert.equal(Q.target(refuge,'listen',Q.pair(refuge,'114')),'endings');
  assert.equal(Q.target(refuge,'recall',Q.pair(refuge,'113')),'refuge');
  assert.equal(Q.target(refuge,'listen',Q.pair(refuge,'113',1)),'refuge');
  assert.deepEqual(Array.from(Q.pair(ending,'OD-121',3),r=>r.join(':')),['113:1','114:1']);
  const cards={};
  Q.grade(cards,'endings','listen',false,now);
  Q.grade(cards,'refuge','listen',true,now);
  assert.throws(()=>Q.grade(cards,'endings','recall',true,now),/Unknown exercise/);
  assert.deepEqual(dueKeys(Q.read(storage({cards}),items).cards,+now+60000),['endings-listen']);
});
