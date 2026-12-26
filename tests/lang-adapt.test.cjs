const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../learning-core.js');
const T=require('../journey-transfer.js');
const at=Date.UTC(2026,9,1);
const clips=[1,1,1,1,1,2,2,3].map((level,i)=>({level,id:'C0'+(i+1),correctIndex:0,topic:'daily',course:'zh',skills:['listening']}));
const answer=(s,i,correct=true,helped=false)=>C.answer(s,clips[i],correct?0:1,at+i,false,helped);

test('Watching alone, one self-report and replaying the same question cannot raise difficulty',()=>{
  const s=C.defaults();
  for(const item of clips)s.completed[item.id]={at};
  s.shadowing.C01={ok:true,at};
  for(let i=0;i<6;i++)answer(s,0);
  answer(s,1);
  assert.equal(C.targetLevel(s),1);
  answer(s,2);
  assert.equal(C.targetLevel(s),2);
  assert.equal(C.rank(clips,s,at+10)[0].level,2);
  assert.equal(C.plan(clips,s,'C01',at+10)[0].item.level,2);
  assert.equal(s.level,1);
});

test('Unassisted listening or self-rated read-alongs corroborate correct first answers',()=>{
  const s=C.defaults();
  for(let i=0;i<3;i++)answer(s,i);
  assert.equal(C.targetLevel(s),1);
  for(const id of ['C01','C02'])s.postcards[id]={earned:at,assisted:false};
  assert.equal(C.targetLevel(s),2);
  s.postcards={};
  s.shadowing={C01:{ok:true,at},C02:{ok:true,at}};
  assert.equal(C.targetLevel(s),2);
  s.shadowing={C01:{ok:false,at},C02:{ok:false,at}};
  answer(s,3);
  assert.equal(C.targetLevel(s),1);
  s.shadowing={};
  assert.equal(C.targetLevel(s),2);
  assert.equal(C.targetLevel({...s,level:2},2),2);
});

test('Revealed hints persist through retries without treating help as failure',()=>{
  const s=C.normalize({level:2});
  for(let i=0;i<5;i++){
    answer(s,i,true,true);
    C.answer(s,clips[i],0,at+100+i);
  }
  assert.equal(C.targetLevel(s),2);
  assert.ok(Object.values(s.answers).every(a=>a.firstCorrect&&a.firstHelp));
});

test('A new run of successful clips outweighs earlier read-along difficulties',()=>{
  const s=C.normalize({level:2});
  for(const id of ['C06','C07','C08'])s.shadowing[id]={ok:false,at:at-20};
  assert.equal(C.targetLevel(s),1);
  for(let i=0;i<5;i++)answer(s,i);
  assert.equal(C.targetLevel(s),3);
});

test('Difficulty adapts while preserving aids, bookmarks, review and later manual changes',()=>{
  const s=C.normalize({level:2,pinyin:true,captions:'both',favorites:{C08:true}});
  answer(s,0,false); answer(s,1,false);
  s.shadowing={C01:{ok:false,at},C02:{ok:false,at}};
  assert.equal(C.targetLevel(s),1);
  assert.equal(C.plan(clips,s,'C01',at+10)[0].kind,'review');
  assert.ok(C.review(clips,s,at+10).some(item=>item.id==='C08'));
  assert.ok(s.pinyin);assert.equal(s.captions,'both');
  s.levelSetAt=at+20;
  C.answer(s,clips[0],0,at+21);
  assert.equal(C.targetLevel(s),2);
  for(const id of ['C03','C04','C05'])s.shadowing[id]={ok:false,at:at+30};
  assert.equal(C.targetLevel(s),1);
  for(const id of ['C06','C07','C08'])s.shadowing[id]={ok:true,at:at+40};
  assert.equal(C.targetLevel(s),2);
});

test('Progress transfer keeps the earliest hint and newest self-report within its own course',()=>{
  for(const [name,id] of [['learning','A010'],['chinese','C01'],['chineseEn','E01']]){
    const key='tiktalk.'+name+'.v1';
    let data={answers:{[id]:{correct:true,at:at+50,firstHelp:false}},shadowing:{[id]:{ok:true,at}}};
    const storage={getItem:k=>k===key?JSON.stringify(data):null,setItem:(k,v)=>{assert.equal(k,key);data=JSON.parse(v);}};
    const records={[name]:{answers:{[id]:{correct:true,at,firstHelp:true}},shadowing:{[id]:{ok:false,at:at+100}}}};
    const packet=()=>JSON.stringify({format:'tiktalk-progress',version:1,exportedAt:at,records});
    T.restore(storage,packet());
    assert.ok(data.answers[id].firstHelp);
    assert.equal(data.shadowing[id].ok,false);
    assert.deepEqual(T.parse(T.snapshot(storage)).records[name],data);
    records[name].shadowing[id].ok=1;
    assert.throws(()=>T.parse(packet()));
    records[name].shadowing={[id==='A010'?'C01':'A010']:{ok:true,at}};
    assert.throws(()=>T.parse(packet()));
  }
});
