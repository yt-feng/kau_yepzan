const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('../journey-transfer.js');
const J=require('../journey.js');
const C=require('../learning-core.js');
const P=require('../chinese-core.js');
const M=require('../music-core.js');
const R=require('../rounds-core.js');
const now=new Date(2026,11,26,12).getTime();
const key=name=>'tiktalk.'+name+'.v1';
function memory(records={}){
  const store=new Map([['unrelated','private'],['lang','ar']]);
  for(const [name,data] of Object.entries(records))store.set(key(name),JSON.stringify(data));
  return {store,getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k),
    read:name=>JSON.parse(store.get(key(name)))};
}
function packet(records){return JSON.stringify({format:'tiktalk-progress',version:1,exportedAt:now,records});}
function setup(){
  const storage=memory();
  const w={localStorage:storage,Date};
  w.window=w;
  const ctx=vm.createContext(w);
  for(const script of ['assets/vendor/fsrs','study-core','mandarin-data','study-data','quran-core','video-data','chinese-data']){
    vm.runInContext(fs.readFileSync(script+'.js','utf8'),ctx);
  }
  const zh=P.read(storage,'ar');
  const en=C.defaults();
  const progress=J.read(storage);
  const piano=[];
  for(const {id} of w.CHINESE_CLIPS){
    C.answer(zh,{id,correctIndex:1},1,now);
    J.credit(progress,'zh',id,now);
  }
  for(const item of w.LEARN_VIDEO_DATA.items){
    C.answer(en,item,item.correctIndex,now);
    R.finish(en,item,false,now);
    J.credit(progress,'en',item.id,now);
  }
  for(const [song,data] of Object.entries(M.songs)){
    for(const mode of M.modes)for(let bar=1;bar<=data.bars.length;bar++){
      const k=M.keyFor(song,mode,bar);
      piano.push(k);
      J.credit(progress,'music',k,now);
    }
  }
  for(const turn of w.TikStudyData.turns){
    J.credit(progress,'zh',turn.id,now);
    J.credit(progress,'zh',turn.scene,now);
  }
  const word={zh:'早上好',meaning:'صباح الخير',pinyin:'Zǎoshang hǎo',lang:'ar'};
  w.TikStudy.toggle(word);
  w.TikStudy.grade(word,'Good',new Date(now));
  const Q=w.QuranStudy;
  const quran={saved:['OD-121'],last:'113',cards:{}};
  for(const {m,skill} of Q.exercises){
    Q.grade(quran.cards,m.id,skill,true,new Date(now));
    J.credit(progress,'quran',m.id,now);
  }
  return memory({journey:progress,chinese:{...zh,captions:'both',rate:.75,muted:false},
    learning:{...en,exampleLanguage:'ar',loops:{A001:{start:1,end:4}}},
    quran,music:piano,mandarin:{saved:['tea-2'],done:['tea'],last:'tea',pinyin:true,meaning:false,slow:true},
    vocabulary:storage.read('vocabulary'),routine:{lesson:'tea',practice:'words',line:1,word:2}});
}
test('all playable exercises and real review cards round-trip, unrelated local keys never transfer',()=>{
  const source=setup();
  const raw=T.snapshot(source);
  assert.ok(!raw.includes('private'));
  const target=memory();
  const preview=T.parse(raw);
  assert.equal(Object.keys(preview.records).length,8);
  assert.equal(target.store.size,2);
  T.restore(target,raw);
  assert.deepEqual(target.store,source.store);
  T.restore(target,raw);
  assert.deepEqual(target.store,source.store);
  assert.deepEqual(J.stats(J.read(target),now).counts,[50,28,36,6]);
});
test('a second browser preserves its goal, language settings, and newest reviews without extra XP',()=>{
  const common={correct:true,at:now};
  const local=memory({
    journey:{goal:1,days:{[J.dateKey(now)]:['zh:C01']}},
    chinese:{captions:'ar',answers:{C01:common},favorites:{C03:true}},
    learning:{answers:{A001:{...common,recognizedAt:now-2,recognizedDay:J.dateKey(now),recalledAt:now-1}},exampleLanguage:'en'}
  });
  const raw=packet({
    journey:{goal:5,days:{[J.dateKey(now)]:['zh:C01','en:A001','en:A001']}},
    chinese:{captions:'en',answers:{C01:{correct:false,at:now-1},C02:common},favorites:{C01:true}},
    learning:{answers:{A001:{correct:false,at:now+1}},exampleLanguage:'zh'}
  });
  T.parse(raw);
  const current=J.read(local);
  J.credit(current,'music','lake-ear-2',now);
  local.setItem(J.KEY,JSON.stringify(current));
  T.restore(local,raw);
  assert.equal(J.stats(J.read(local),now).xp,30);
  assert.equal(J.read(local).goal,1);
  const zh=P.read(local,'zh'),en=C.read(local);
  assert.equal(zh.captions,'ar');
  assert.deepEqual(zh.answers,{C01:{...common,firstAt:now-1,firstCorrect:false},C02:common});
  assert.deepEqual(zh.favorites,{C03:true,C01:true});
  assert.equal(en.answers.A001.correct,false);
  assert.equal(en.answers.A001.recalledAt,now-1);
  assert.equal(en.answers.A001.recognizedDay,J.dateKey(now));
  assert.equal(en.exampleLanguage,'en');
  assert.equal(local.store.get('lang'),'ar');
});
test('reviews and favorites alone do not create credits',()=>{
  const local=memory();
  T.restore(local,packet({learning:{answers:{A001:{correct:true,at:now}},likes:{A001:true}}}));
  assert.equal(local.getItem(J.KEY),null);
  assert.equal(J.stats(J.read(local),now).xp,0);
});
test('reject malformed dates, IDs, fields, executable markup, unsupported formats and oversized files before writing',()=>{
  const target=memory({music:['path-ear-7']});
  const before=new Map(target.store);
  const invalid=[{admin:true},{constructor:'x'},{['__proto__']:{polluted:true}},{journey:{goal:1,days:{'2026-02-30':[]}}},
    {journey:{goal:3,days:{'2026-12-25':['zh:A012']}}},{chinese:{focus:'<img onerror=x>'}},
    {chinese:{answers:{constructor:{correct:true,at:1}}}},{learning:{activeId:'C01'}},
    {learning:{loops:{A001:{start:0,end:'3'}}}},{vocabulary:[{zh:'你好',meaning:'<script>alert(1)</script>'}]},
    {music:['lake-ear-7']},{quran:{cards:{'say-listen':{stability:0}}}}];
  for(const raw of [...invalid.map(packet),'[]','{}','{','x'.repeat(T.limit+1),packet({music:[]}).replace('"version":1','"version":2')]){
    assert.throws(()=>T.restore(target,raw));
    assert.deepEqual(target.store,before);
  }
  assert.equal({}.polluted,undefined);
});
test('failed writes restore earlier keys and existing unsupported local records stay intact',()=>{
  const local=memory({music:['lake-ear-1']});
  const before=new Map(local.store);
  const raw=packet({music:['path-ear-1'],mandarin:{done:['tea']},learning:{focus:'balanced'}});
  const write=local.setItem;
  local.setItem=(k,v)=>{if(k===C.KEY)throw Error('quota');write(k,v);};
  assert.throws(()=>T.restore(local,raw),/quota/);
  assert.deepEqual(local.store,before);
  write(C.KEY,'{"other":1}');
  assert.throws(()=>T.restore(local,raw),/local/);
  assert.equal(local.getItem(C.KEY),'{"other":1}');
  assert.deepEqual(local.read('music'),['lake-ear-1']);
});
test('current feed bookmarks, full tracks, all word reviews and their XP survive transfer',()=>{
  const w={Date};
  w.window=w;
  const ctx=vm.createContext(w);
  for(const script of ['assets/vendor/fsrs','quran-catalog','quran-reels','quran-core']){
    vm.runInContext(fs.readFileSync(script+'.js','utf8'),ctx);
  }
  const quran={last:'94',saved:[...new Set([...w.QuranCatalog.map(t=>t.id),...w.QuranReels.map(r=>r.key)])],cards:{}};
  const journey=J.read(null);
  for(const {m,skill} of w.QuranStudy.exercises){
    w.QuranStudy.grade(quran.cards,m.id,skill,true,new Date(now));
    J.credit(journey,'quran',m.id,now);
  }
  const imported=memory();
  T.restore(imported,T.snapshot(memory({quran,journey})));
  assert.deepEqual(imported.read('quran'),JSON.parse(JSON.stringify(quran)));
  assert.deepEqual(imported.read('journey'),journey);
  assert.throws(()=>T.parse(packet({quran:{last:'94',saved:['94-0-999']}})));
});
test('Mandarin taught in English and Arabic keeps independent records and one daily XP total',()=>{
  const source=memory(),journey=J.read(source);
  for(const teach of ['en','ar']){
    const state=P.read(source,'ar',teach);
    state.captions='zh';
    state.focus=teach==='en'?'conversation':'listening';
    for(let n=1;n<=20;n++){
      const id=(teach==='en'?'E':'C')+String(n).padStart(2,'0');
      C.answer(state,{id,correctIndex:0},0,now);
      state.favorites[id]={at:now};
      state.activeId=id;
      assert.equal(J.credit(journey,'zh',id,now),10);
      assert.equal(J.credit(journey,'zh',id,now),0);
    }
    assert.equal(P.save(source,state,teach),true);
  }
  P.remember(source,'en');
  source.setItem(J.KEY,JSON.stringify(journey));
  const raw=T.snapshot(source),target=memory();
  const preview=T.parse(raw);
  assert.equal(preview.records.teach,'en');
  assert.equal(preview.records.chineseCC,'zh');
  T.restore(target,raw);
  T.restore(target,raw);
  assert.deepEqual(target.store,source.store);
  assert.equal(target.getItem('tiktalk.teach'),'en');
  assert.equal(target.getItem('tiktalk.chineseCC'),'zh');
  assert.equal(P.read(target,'en').activeId,'C20');
  assert.equal(P.read(target,'ar','en').activeId,'E20');
  assert.equal(P.read(target,'ar','en').focus,'conversation');
  assert.deepEqual(J.stats(J.read(target),now).counts,[40,0,0,0]);
  assert.equal(J.stats(J.read(target),now).xp,400);
  assert.equal(target.getItem(C.KEY),null);
});

test('old Arabic-only backups remain usable and local teaching and caption choices survive a merge',()=>{
  const target=memory();
  T.restore(target,packet({chinese:{captions:'ar',activeId:'C02',favorites:{C02:true}}}));
  assert.equal(P.resolve(target,'en'),'ar');
  assert.equal(P.read(target,'en').captions,'ar');
  assert.equal(target.getItem('tiktalk.chineseEn.v1'),null);
  T.restore(target,packet({teach:'en',chineseCC:'zh',chineseEn:{favorites:{E03:true}}}));
  assert.equal(P.resolve(target,'en'),'ar');
  assert.equal(P.read(target,'en','en').captions,'ar');
  target.setItem('tiktalk.teach','ar');
  target.setItem('tiktalk.chineseCC','both');
  const incoming=packet({teach:'en',chineseCC:'off',
    chineseEn:{activeId:'E03',favorites:{E03:true},answers:{E03:{at:now,correct:true}}},
    chinese:{activeId:'C19',favorites:{C19:true}}});
  T.restore(target,incoming);
  assert.equal(target.getItem('tiktalk.teach'),'ar');
  assert.equal(target.getItem('tiktalk.chineseCC'),'both');
  assert.equal(P.read(target,'en','en').captions,'both');
  assert.deepEqual(P.read(target,'ar','en').favorites,{E03:true});
  assert.deepEqual(P.read(target,'ar','ar').favorites,{C02:true,C19:true});
  assert.equal(P.read(target,'ar','ar').activeId,'C02');
  assert.equal(J.stats(J.read(target),now).xp,0);
});

test('transfer rejects cross-course clip IDs and invalid subtitle or teaching choices before writing',()=>{
  const target=memory();
  const original=new Map(target.store);
  for(const records of [
    {chineseEn:{answers:{C01:{correct:true,at:now}}}},
    {chinese:{favorites:{E20:true}}},{learning:{activeId:'E01'}},
    {chineseEn:{activeId:'E00'}},{chineseEn:{activeId:'E21'}},
    {journey:{goal:3,days:{[J.dateKey(now)]:['en:E01']}}},
    {teach:'zh'},{teach:{en:true}},{chineseCC:'<img>'},{chineseCC:['ar']},
  ]){
    assert.throws(()=>T.restore(target,packet(records)),/invalid/);
    assert.deepEqual(target.store,original);
  }
  const write=target.setItem;
  target.setItem=(k,v)=>{if(k===P.keyFor('en'))throw Error('quota');write(k,v);};
  assert.throws(()=>T.restore(target,packet({teach:'en',chineseCC:'ar',chineseEn:{activeId:'E04'}})),/quota/);
  assert.deepEqual(target.store,original);
});

test('all Arabic listening lessons round-trip independently of Quran and Mandarin progress',()=>{
  const A=require('../arabic-core.js'),window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../arabic-data.js'),'utf8'),{window});
  const ids=Array.from(window.ArabicLessons,l=>l.id);
  assert.equal(new Set(ids).size,16);
  const source=memory({quran:{last:'114',saved:['114-1-6'],cards:{}},chinese:{activeId:'C02'}});
  const learner=A.read(source,window.ArabicLessons);
  Object.assign(learner,{level:'word',last:ids.at(-1),rate:.75,repeat:5,gap:true,
    original:false,advance:true,saved:[...ids].reverse(),heard:ids});
  assert.ok(A.write(source,learner));
  const raw=T.snapshot(source);
  assert.deepEqual(T.parse(raw).records.arabic,learner);
  const target=memory();
  T.restore(target,raw);
  assert.deepEqual(A.read(target,window.ArabicLessons),learner);
  assert.deepEqual(target.read('quran'),source.read('quran'));
  assert.equal(P.read(target,'zh').activeId,'C02');
  assert.equal(target.getItem(J.KEY),null);
});

test('Arabic merge keeps the local stage, resume position and playback settings while uniting both lists',()=>{
  const local={level:'verse',last:'1-4',rate:1,repeat:0,gap:false,original:true,advance:false,
    saved:['114-2','1-4'],heard:['109-1']};
  const target=memory({arabic:local});
  const raw=packet({arabic:{level:'sound',last:'93-3',rate:.75,repeat:3,gap:true,original:false,advance:true,
    saved:['1-4','93-3','93-3'],heard:['109-1','113-2','108-2']}});
  T.restore(target,raw);
  T.restore(target,raw);
  assert.deepEqual(target.read('arabic'),{...local,saved:['114-2','1-4','93-3'],heard:['109-1','113-2','108-2']});
  assert.equal(target.getItem(key('quran')),null);
  assert.equal(J.stats(J.read(target),now).xp,0);
});

test('Arabic imports reject invalid lesson IDs, stages, playback options and extra fields before any writes',()=>{
  const target=memory({arabic:{level:'word',last:'1-4'}});
  const before=new Map(target.store);
  for(const change of [
    {level:null},{level:'advanced'},{last:'114-4'},{last:'114-1-6'},{saved:['1-4','1-1']},
    {saved:'1-4'},{heard:['<img>']},{heard:['C02']},{rate:.5},{repeat:2},{advance:'true'},
    {original:1},{gap:null},{notes:'private'},{['__proto__']:{}}
  ]){
    const raw=packet({music:['lake-ear-1'],arabic:{level:'sound',last:'114-2',...change}});
    assert.throws(()=>T.restore(target,raw),/invalid/);
    assert.deepEqual(target.store,before);
  }
});

const review=require('../arabic-review.js');
const teacher=(id,word)=>({id,word,level:'sound',topics:['social']});
const greet=teacher('D01','salam'),coffee=teacher('D02','gah-wa'),hello=teacher('D03','salam');
const teacherClips=[greet,coffee,hello];
const shortSettings={level:'sound',times:3,auto:false,original:false,slow:true};
test('teacher clips preserve repetitions, dates and interests without altering Arabic listening or other courses',()=>{
  let state={...review.read(null,teacherClips),topics:['city','business','culture','social']};
  for(let i=0;i<24;i++)state=review.record(state,coffee,'heard',now+i);
  for(const [i,rating] of ['again','ok','known','known'].entries()){
    state=review.record(state,greet,rating,now+30+i);
    const probe=memory();
    T.restore(probe,T.snapshot(memory({'arabic.review':state})));
    assert.deepEqual(review.read(probe,teacherClips),state);
  }
  assert.equal(state.history.length,20);
  assert.equal(state.words.salam.dueAt,now+32+86400000);
  const source=memory({'arabic.review':state,'arabic.shorts':shortSettings});
  const backup=T.snapshot(source);
  const target=memory({arabic:{level:'verse',last:'1-4'},quran:{last:'114'},chinese:{activeId:'C01'}});
  const old=T.snapshot(target);
  T.restore(target,backup);
  T.restore(target,backup);
  T.restore(target,old);
  assert.equal(target.getItem(review.key),source.getItem(review.key));
  assert.deepEqual(target.read('arabic.shorts'),shortSettings);
  assert.deepEqual(target.read('arabic'),{level:'verse',last:'1-4',saved:[],heard:[]});
  assert.equal(target.read('quran').last,'114');
  assert.equal(target.read('chinese').activeId,'C01');
  assert.equal(target.getItem(J.KEY),null);
});
test('Arabic word reviews use the latest rating and preserve due intervals across devices with different step counts',()=>{
  let a={...review.read(null,teacherClips),topics:['city']};
  for(let i=0;i<12;i++)a=review.record(a,coffee,'heard',now+i);
  a=review.record(a,greet,'known',now+12);
  let b={...review.read(null,teacherClips),topics:['social']};
  b=review.record(b,greet,'ok',now+20);
  b=review.record(b,hello,'again',now+21);
  const local=memory({'arabic.shorts':shortSettings,'arabic.review':a});
  const incoming=packet({'arabic.shorts':{level:'verse',times:1,auto:true,original:true,slow:false},'arabic.review':b});
  T.restore(local,incoming);
  const after=new Map(local.store);
  T.restore(local,incoming);
  assert.deepEqual(local.store,after);
  const merged=review.read(local,teacherClips);
  assert.deepEqual(local.read('arabic.shorts'),shortSettings);
  assert.deepEqual(merged.topics,a.topics);
  assert.deepEqual(merged.history,b.history);
  assert.equal(merged.step,a.step);
  assert.deepEqual(merged.words[coffee.word],a.words[coffee.word]);
  assert.deepEqual(merged.words.salam,{...b.words.salam,lastStep:a.step,dueStep:a.step+1});
  assert.deepEqual(local.read('arabic.review'),merged);
  const reverse=memory({'arabic.review':b});
  T.restore(reverse,packet({'arabic.review':a}));
  assert.deepEqual(reverse.read('arabic.review'),{...merged,topics:b.topics});
  assert.equal(local.getItem(key('arabic')),null);
  assert.equal(local.getItem(J.KEY),null);
});
test('Arabic teacher transfer rejects invalid playback, untrusted word keys, clip IDs and malformed review counters',()=>{
  const state=review.record(review.read(null,teacherClips),greet,'heard',now);
  const entry=state.words.salam;
  const target=memory({music:['lake-ear-1']});
  const before=new Map(target.store);
  const badShorts=[{level:'native'},{level:null},{times:0},{times:2},{auto:'false'},{slow:1},{original:null},{name:'private'}];
  const badWords=[{count:0},{count:2},{streak:2},{streak:0},{dueAt:now-1},{dueStep:0},{dueStep:null},
    {lastStep:2},{lastId:'C01'},{lastId:'D00'},{lastAt:false},{rating:'skip'},{text:'private'}];
  const badState=[{topics:['other']},{topics:['social','social']},{step:0},{step:1.1},{step:1e9+1},{history:['E01']},
    {history:['D01','D02']},{history:Array(21).fill('D01'),step:21},{words:[]},{name:'private'},
    ...['constructor','__proto__','<img>','A','a1','-a','x'.repeat(49)].map(k=>({words:{[k]:entry}})),
    ...badWords.map(p=>({words:{salam:{...entry,...p}}}))];
  for(const data of [
    ...badShorts.map(x=>({'arabic.shorts':{...shortSettings,...x}})),
    ...badState.map(x=>({'arabic.review':{...state,...x}}))
  ]){
    assert.throws(()=>T.restore(target,packet({music:['path-ear-1'],...data})),/invalid/);
    assert.deepEqual(target.store,before);
  }
  const write=target.setItem;
  target.setItem=(k,v)=>{if(k===review.key)throw Error('quota');write(k,v);};
  assert.throws(()=>T.restore(target,packet({'arabic.shorts':shortSettings,'arabic.review':state})),/quota/);
  assert.deepEqual(target.store,before);
});
