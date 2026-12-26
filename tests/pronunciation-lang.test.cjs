const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'..','learning-core.js'),'utf8');
function core(){
  const memory=new Map();
  const context={localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}};
  vm.runInNewContext(code,context);
  return {C:context.LearningCore,memory};
}
const at=Date.UTC(2026,10,20);
const rating=score=>({score,reliable:true});

test('Only three reliable, distinct, recent sentences can lower the target from speech alone',()=>{
  const {C,memory}=core();
  const state=C.normalize({level:2});
  const check=(id='A001',t=at)=>C.targetLevel(state,3,id,t);
  for(const data of [{score:5},null,{score:2,reliable:false},rating(NaN),rating(-1),rating(101),rating('4')]){
    assert.equal(C.recordSpeech('A001',data,at),false);
  }
  assert.equal(memory.size,0);
  for(let i=0;i<3;i++)C.recordSpeech('A001',rating(25),at);
  C.recordSpeech('A002',rating(33),at);
  C.recordSpeech('E01',rating(22),at);
  C.recordSpeech('C02',rating(12),at);
  assert.equal(memory.size,3);
  assert.equal(check(),2);
  C.recordSpeech('A003',rating(48),at);
  assert.equal(check(),2);
  C.recordSpeech('A003',{...rating(47),audio:'private',words:['test']},at);
  assert.equal(check(),1);
  assert.equal(check('E05'),2);
  assert.equal(check('C08'),2);
  assert.equal(state.level,2);
  const voices=JSON.parse(memory.get('tiktalk.voice.en.v1'));
  assert.equal(voices.length,3);
  assert.deepEqual(Object.keys(voices[0]).sort(),['at','id','score']);
  assert.doesNotMatch(JSON.stringify(state),/speech|voice|score|private/);
  assert.equal(check('A002',at+22*86400000),2);
  state.levelSetAt=at;
  assert.equal(check(),2);
  state.levelSetAt=at-1;
  C.recordSpeech('A003',rating(78),at);
  assert.equal(check(),2);
});
test('Three high scores can support unaided answers, never promote alone, and preserve the track ceiling',()=>{
  const {C}=core();
  const state=C.normalize({level:2});
  for(const id of ['C01','C02','C03'])C.recordSpeech(id,rating(74),at);
  assert.equal(C.targetLevel(state,3,'C05',at),2);
  for(const id of ['C04','C05'])C.answer(state,{id,correctIndex:0},0,at);
  assert.equal(C.targetLevel(state,3,'C05',at),2);
  C.answer(state,{id:'C06',correctIndex:0},0,at);
  assert.equal(C.targetLevel(state,3,'C05',at),3);
  assert.equal(C.targetLevel(state,2,'C05',at),2);
  assert.equal(C.targetLevel(state,3,'E05',at),2);
  state.answers.C06.firstHelp=true;
  assert.equal(C.targetLevel(state,3,'C05',at),2);
});
test('Corrupt, missing or denied browser storage leaves other practice available',()=>{
  const {C,memory}=core(), s=C.normalize({level:2});
  memory.set('tiktalk.voice.en.v1','broken');
  assert.equal(C.targetLevel(s),2);
  const context={get localStorage(){throw new Error('blocked');}};
  vm.runInNewContext(code,context);
  assert.equal(context.LearningCore.recordSpeech('A010',rating(1)),false);
  assert.equal(context.LearningCore.targetLevel(s),2);
});
