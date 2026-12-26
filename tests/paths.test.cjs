const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const C=require('../learning-core.js');
const P=require('../chinese-core.js');
const J=require('../journey.js');
const context={window:{}};
for (const name of ['chinese-data','english-mandarin','video-data','lesson-notes']) {
  vm.runInNewContext(fs.readFileSync(name+'.js','utf8'),context);
}
const chinese=P.catalog(Array.from(context.window.CHINESE_CLIPS));
const inEnglish=P.catalog(Array.from(context.window.ENGLISH_MANDARIN));
const english=Array.from(context.window.LEARN_VIDEO_DATA.items,item=>{
  const [level,topic]=context.window.LESSON_NOTES[item.id];
  return {...item,level,topic};
});
const noon=new Date(2026,11,31,12).getTime(), day=86400000;
function memory(){
  const values=new Map();
  return {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),get length(){return values.size;},key:n=>[...values.keys()][n]};
}

test('four explicit course routes are available without a locale redirect',()=>{
  for(const page of fs.readdirSync('.').filter(s=>s.endsWith('.html')&&s!=='checkout.html')){
    const html=fs.readFileSync(page,'utf8');
    for(const target of ['chinese','learn','music','quran'])assert.ok(html.includes('href="'+target+'.html"'),page);
  }
  const zh=fs.readFileSync('chinese.html','utf8');
  assert.doesNotMatch(zh,/src=".\/(video-data|lesson-notes|learning)\.js/);
  assert.doesNotMatch(fs.readFileSync('learn.html','utf8'),/src=".\/chinese-data\.js/);
  assert.deepEqual(P.catalog(english),[]);
  assert.equal(chinese.length,20);
  assert.equal(english.length,28);
  assert.ok(english.every(i=>C.skills(i).length));
});

for(const [teach,chinese] of [['ar',P.catalog(Array.from(context.window.CHINESE_CLIPS))],['en',inEnglish]])
test(teach+' • all 20 Mandarin lessons have unique original sources, local media and trilingual scenarios',()=>{
  assert.equal(chinese.length,20);
  assert.equal(new Set(chinese.map(i=>i.sourceUrl)).size,20);
  assert.equal(new Set(chinese.map(i=>i.zh)).size,20);
  for(const clip of chinese){
    const {id,creator,sourceUrl,region,seconds,zh,pinyin,en,ar,skills,situation}=clip;
    assert.equal(P.forId(id),teach);
    assert.equal(clip.teach,teach);
    assert.match(sourceUrl,/^https:\/\/www\.tiktok\.com\/@[\w.]+\/video\/\d+$/);
    assert.equal(sourceUrl.split('/')[3],creator);
    if(teach==='ar')assert.ok(['SA','AE','EG','LB'].includes(region));
    assert.ok(seconds>0&&seconds<60);
    assert.match(zh,/\p{Script=Han}/u);
    assert.match(pinyin,/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/iu);
    assert.match(en,/[a-z]/i);
    assert.match(ar,/\p{Script=Arabic}/u);
    assert.ok(clip.start>=0&&clip.end<=seconds&&clip.end>clip.start);
    assert.equal(new Set(clip.answers).size,3);
    assert.equal(clip.answers[clip.correctIndex],zh);
    assert.equal(clip.readings[clip.correctIndex],pinyin);
    assert.equal(new Set(clip.readings).size,3);
    assert.ok(clip.readings.every(x=>/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/iu.test(x)));
    assert.ok(skills.length&&skills.every(s=>C.FOCUS.includes(s)));
    assert.ok(P.topics.includes(clip.topic));
    assert.match(situation[0],/[a-z]/i);
    assert.match(situation[1],/\p{Script=Han}/u);
    assert.match(situation[2],/\p{Script=Arabic}/u);
    const base='assets/chinese/'+id;
    const file=fs.readFileSync(base+'.mp4');
    assert.equal(file.toString('ascii',4,8),'ftyp',id);
    assert.ok(file.indexOf('moov')<file.indexOf('mdat'),id);
    assert.ok(file.includes('avc1')&&file.includes('mp4a'));
    assert.ok(fs.statSync(base+'.mp3').size>4000);
    assert.equal(fs.readFileSync(base+'.jpg').readUInt16BE(),0xffd8);
  }
});

test('every subtitle interval is contiguous, switches at the boundary and covers its excerpt',()=>{
  assert.equal(chinese.reduce((n,i)=>n+i.cues.length,0),135);
  assert.equal(inEnglish.reduce((n,i)=>n+i.cues.length,0),111);
  for(const clip of [...chinese,...inEnglish]){
    let previous=0;
    for(const cue of clip.cues) {
      const [start,end,zh,en,ar]=cue;
      assert.equal(previous,start);
      assert.ok(start<end);
      assert.equal(P.cueAt(clip,start),cue);
      assert.match(zh,/\p{Script=Han}/u);
      assert.match(en,/[a-z]/i);
      assert.match(ar,/\p{Script=Arabic}/u);
      assert.deepEqual(P.lines(cue,'both'),[['zh',zh],['en',en],['ar',ar]]);
      assert.deepEqual(P.lines(cue,'en'),[['zh',zh],['en',en]]);
      assert.deepEqual(P.lines(cue,'ar'),[['zh',zh],['ar',ar]]);
      assert.deepEqual(P.lines(cue,'zh'),[['zh',zh]]);
      assert.deepEqual(P.lines(cue,'off'),[]);
      previous=end;
    }
    assert.equal(previous,clip.seconds);
    assert.equal(P.cueAt(clip,clip.seconds),undefined);
    const clean=s=>s.replace(/[^\p{Script=Han}]/gu,'');
    assert.ok(clean(P.cueAt(clip,(clip.start+clip.end)/2)[2]).includes(clean(clip.zh)),clip.id);
  }
});

test('the subtitle language survives locale changes while video records remain separate',()=>{
  const store=memory();
  const other=C.normalize({activeId:'A010',level:3,topics:['work'],favorites:{A010:true}});
  C.write(store,other);
  const s=P.read(store,'ar');
  assert.equal(s.captions,'ar');
  assert.equal(s.level,1);
  assert.deepEqual(s.favorites,{});
  s.captions='en';s.focus='listening';s.topics=['food'];
  C.answer(s,chinese[0],0,noon);
  assert.ok(P.save(store,s));
  for(const lang of ['en','ar','zh']){
    const next=P.read(store,lang);
    assert.equal(next.captions,'en');
    assert.equal(next.focus,'listening');
    assert.deepEqual(next.topics,['food']);
    assert.ok(C.rank(chinese,next).every(i=>i.course==='zh'));
  }
  assert.deepEqual(C.read(store),other);
  assert.equal(P.read(null,'en').captions,'en');
  assert.equal(P.save(null,s),false);
  store.setItem('tiktalk.chineseCC','unknown');
  store.setItem(P.KEY,'{"captions":"other","topics":123,"focus":"unknown"}');
  assert.equal(P.read(store,'ar').captions,'ar');
  assert.deepEqual(P.read(store,'ar').topics,P.topics);
});

test('interest and skill have independent effects, for both video courses',()=>{
  const top=(items,topic,focus,level=1)=>C.rank(items,C.normalize({topics:[topic],focus,level}),noon)[0].id;
  assert.equal(top(chinese,'food','conversation'),'C11');
  assert.equal(top(chinese,'food','listening'),'C05');
  assert.equal(top(chinese,'work','conversation'),'C19');
  assert.equal(top(chinese,'work','conversation',3),'C06');
  assert.equal(top(english,'food','listening'),'A022');
  assert.equal(top(english,'food','vocabulary'),'A012');
  for(const focus of C.FOCUS)for(const t of P.topics)for(const level of [1,2,3]){
    const queue=C.rank(chinese,{...C.defaults(),topics:[t],focus,level});
    assert.equal(new Set(queue.map(x=>x.id)).size,20);
  }
});

test('a liked subject, negative feedback, fresh success and due review change the next queue',()=>{
  const s=P.read(null,'ar');
  const queue=()=>C.rank(chinese,s,noon);
  const a=queue()[0];
  s.likes.C05=true;
  assert.equal(queue()[0].topic,'food');
  s.likes={};
  s.feedback[a.id]='less';
  assert.notEqual(queue()[0].topic,a.topic);
  assert.equal(queue().at(-1),a);
  s.feedback={};
  C.answer(s,a,0,noon-10);
  assert.notEqual(queue()[0],a);
  assert.equal(C.rank(chinese,s,noon+day)[0],a);
  assert.deepEqual(C.review(chinese,s,noon+day),[a]);
});

test('delayed recall needs an unaided correct review after an earlier success',()=>{
  const s=C.defaults();
  const [a,b,d]=chinese;
  for(const item of [a,b,d]) C.answer(s,item,0,noon);
  C.answer(s,a,0,noon+100,true);
  assert.equal(C.metrics(chinese,s,noon).recalled,0);
  C.answer(s,a,0,noon+day,true);
  C.answer(s,b,1,noon+day,true);
  C.answer(s,b,0,noon+day+1,true);
  C.answer(s,d,0,noon+day,false);
  assert.equal(C.metrics(chinese,s,noon+day).recalled,1);
});

test('XP spans paths and de-duplicates a daily exercise, independently of streak or goal',()=>{
  const s=J.read(null);
  assert.equal(J.stats(s,noon).streak,0);
  assert.equal(J.credit(s,'zh','C01',noon),10);
  assert.equal(J.credit(s,'zh','C01',noon+1),0);
  assert.equal(J.stats(s,noon).streak,1);
  assert.equal(J.stats(s,noon).today,1);
  J.credit(s,'music','lake-melody-1',noon);
  J.credit(s,'en','A010',noon);
  assert.deepEqual(J.stats(s,noon).counts,[1,1,1,0]);
  assert.equal(J.stats(s,noon).xp,30);
  assert.equal(J.credit(s,'quran','refuge',noon),10);
  assert.equal(J.credit(s,'quran','refuge',noon+1),0);
  const restored=J.read({getItem:()=>JSON.stringify(s)});
  assert.deepEqual(J.stats(restored,noon).counts,[1,1,1,1]);
  assert.equal(J.stats(restored,noon).xp,40);
  assert.equal(J.stats(s,noon+day).streak,1);
  assert.equal(J.stats(s,noon+day).today,0);
  J.credit(s,'zh','C01',noon+day);
  assert.equal(J.stats(s,noon+day).streak,2);
  assert.equal(J.stats(s,noon+3*day).streak,0);
  for(let i=0;i<6;i++)J.credit(s,'zh','C0'+i,noon+3*day);
  assert.equal(J.stats(s,noon+3*day).streak,1);
  assert.equal(J.stats(s,noon+3*day).level,2);
  assert.equal(J.credit(s,'other','C01',noon),0);
  const store=memory();
  store.setItem(J.KEY,JSON.stringify({goal:99,days:{'2026-12-31':['zh:C01','zh:C01','untrusted'],malformed:true}}));
  assert.equal(J.read(store).goal,3);
  assert.equal(J.stats(J.read(store),noon).xp,10);
});

test('two independent Mandarin paths never mix course media, goals, favorites or due questions',()=>{
  const store=memory();
  const params=query=>new URLSearchParams(query);
  assert.equal(P.resolve(store,'en',params('cc=ar')),'en');
  assert.equal(P.resolve(store,'ar',params('cc=en')),'ar');
  const original={activeId:'C02',favorites:{C02:true},captions:'ar',topics:['food']};
  store.setItem(P.KEY,JSON.stringify(original));
  assert.equal(P.resolve(store,'en',params('')),'ar');
  assert.equal(P.resolve(store,'ar',params('teach=en')),'en');
  assert.equal(P.read(store,'en','en').captions,'ar');
  P.remember(store,'en');
  assert.equal(P.resolve(store,'ar',params('')),'en');
  assert.equal(P.resolve(store,'en',params('teach=en'),'C01'),'ar');
  assert.equal(P.resolve(store,'ar',params('teach=ar'),'E02'),'en');
  assert.equal(new Set([...chinese,...inEnglish].map(x=>x.sourceUrl)).size,40);
  const second=P.read(store,'ar','en');
  assert.equal(C.plan(inEnglish,second,P.starter('en'))[0].item.id,'E01');
  second.topics=['work'];
  second.focus='conversation';
  second.captions='both';
  C.answer(second,inEnglish[0],0,noon);
  P.save(store,second,'en');
  const old=P.read(store,'ar','ar');
  assert.equal(old.captions,'both');
  assert.deepEqual(old.topics,['food']);
  assert.deepEqual(old.favorites,original.favorites);
  assert.deepEqual(old.answers,{});
  assert.equal(C.metrics(chinese,old,noon+day).due,0);
  assert.equal(C.metrics(inEnglish,P.read(store,'en','en'),noon+day).due,1);
  for(const topic of P.topics){
    const ranked=C.rank(inEnglish,{...C.defaults(),topics:[topic]});
    assert.equal(ranked[0].topic,topic);
    assert.ok(ranked.every(r=>r.teach==='en'&&r.course==='zh'));
  }
});
