const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), zlib=require('node:zlib');
const file=p=>fs.readFileSync(path.join(__dirname,'..',p));
function setup(storage=new Map()){
  const w={localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},Date};
  w.window=w;
  const ctx=vm.createContext(w);
  for(const name of ['mandarin-data','example-translations','study-data','study-core','assets/vendor/fsrs']){
    vm.runInContext(file(name+'.js').toString(),ctx);
  }
  return w;
}
const {TikStudy:S,TikStudyData:data,TikExamples:clips}=setup();
test('42 spoken lessons and variations have exact text boundaries, audio and six translation directions',()=>{
  assert.equal(data.turns.length,24);
  assert.equal(data.more.length,18);
  const all=[...data.all,...clips];
  for(const item of data.all){
    assert.equal(item.parts.map(t=>t.text).join(''),item.zh);
    const audio=file('assets/'+(item.id.startsWith('v')?'study/':'audio/')+item.id+'.mp3');
    assert.ok(audio.length>6000);
    for(const part of item.parts){
      if(!S.han(part.text))continue;
      if(item.scene && !item.id.startsWith('v'))assert.ok(part.en&&part.ar&&part.pinyin,part.text);
      if(part.text.length>1){
        const word=Array.from(part.text,c=>c.codePointAt(0).toString(16)).join('-');
        assert.ok(file('assets/study/'+word+'.mp3').length>1000,part.text);
      }
    }
    const {words,choices}=S.tiles(item.parts);
    assert.equal(words.join(''),item.zh.replace(/\P{Script=Han}/gu,''));
    assert.notEqual(choices.join(''),words.join(''));
    assert.deepEqual(words.sort(),choices.sort());
  }
  for(const l of all)for(const from of ['zh','en','ar'])for(const to of ['zh','en','ar']){
    if(from!==to)assert.equal(S.match(all,l[from],from,to)?.[to],l[to],l.id+' '+from+' to '+to);
  }
  assert.equal(S.match(all,'   ','zh','en'),null);
  assert.equal(S.match(all,'Not from a lesson','en','ar'),null);
  assert.notEqual(data.turns[0].parts[0].en,data.turns[3].parts[3].en);
});
test('a topic match is specific and does not recommend a scene on particles alone',()=>{
  for(const [q,id] of [['最近的火车站在哪里？','metro'],['我想喝咖啡。','tea'],['苹果多少钱？','market'],
    ['可以帮忙拍张照吗？','photo'],['你明天几点有空？','friends'],['来碗牛肉面。','noodles'],['谢谢！'],['我的电脑在哪？']]){
    assert.equal(S.related(q),id);
  }
});
test('vocabulary preserves distinct senses, FSRS due dates, undo and a later review across visits',()=>{
  const mem=new Map(),local=setup(mem).TikStudy;
  const card={zh:'来',context:'来一碗牛肉面。',pinyin:'lái',lang:'en',sense:'noodles-0',meaning:'I’ll have…'};
  const second={...card,sense:'noodles-3',context:'好，马上来。',meaning:'come'};
  local.toggle(card);local.toggle(second);
  assert.equal(local.due().length,2);
  const now=new Date('2026-12-12T00:00:00Z');
  assert.equal(local.grade(card,'Good',now),true);
  assert.equal(local.grade(second,'Again',now),true);
  assert.equal(local.due(+now).length,0);
  const later=setup(mem).TikStudy;
  assert.equal(later.saved(card).card.reps,1);
  const due=Date.parse(later.saved(second).card.due);
  assert.ok(due>Date.parse(now) && due<Date.parse(later.saved(card).card.due));
  assert.equal(later.due(due)[0].meaning,'come');
  const prior=later.saved(second);
  later.toggle(second);
  assert.equal(later.due(due).length,0);
  later.restore(prior);later.grade(second,'Good',new Date(due));
  assert.equal(later.saved(second).card.reps,2);
});
test('all lesson glyphs have local strokes and each compressed chunk can be read',()=>{
  const chars=new Set();
  for(let n=0;n<256;n++){
    const stroke=JSON.parse(zlib.gunzipSync(file('assets/strokes/'+n+'.gz')));
    assert.ok(stroke._notice.includes('Arphic'));
    delete stroke._notice;
    for(const [ch,g] of Object.entries(stroke)){
      assert.equal(ch.codePointAt(0)%256,n);
      assert.ok(g.strokes.length&&g.strokes.length===g.medians.length,ch);
      chars.add(ch);
    }
  }
  assert.equal(chars.size,9574);
  for(const line of [...data.all,...clips]) for(const c of line.zh) if(S.han(c))assert.ok(chars.has(c),c);
});
test('local English recall prompt never initiates a model download and closes its session',async()=>{
  const w=setup();
  let closed=0,created=0;
  assert.equal(await w.TikStudy.canHint(),false);
  w.LanguageModel={availability:async()=>'downloadable',create:async()=>{
    created++;
    return {prompt:async text=>text.includes('noodles')?'Your server asks you to choose a dish.':'',destroy:()=>closed++};
  }};
  assert.equal(await w.TikStudy.canHint(),false);
  assert.equal(created,0);
  w.LanguageModel.availability=async()=>'available';
  assert.equal(await w.TikStudy.canHint(),true);
  assert.match(await w.TikStudy.hint('noodles'),/server/);
  await assert.rejects(w.TikStudy.hint(''));
  assert.equal(closed,2);
});
