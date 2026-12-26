const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const run=(ctx,file)=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
const videos=require('../scripts/voice/teacher.json').map(([source,focus,scene,guide],i)=>({
  id:'T'+String(i+1).padStart(2,'0'),source,focus,scene,guide,intro:3,duration:10
}));
function make(){
  let day=0;
  const values=new Map(),awards=[];
  const win={
    TeacherVideos:videos,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},
    Journey:{summary:()=>({goal:3}),award:(...args)=>{awards.push(args);return 10;}}
  };
  class Clock extends Date{static now(){return +new Date(2026,11,21+day,9);}}
  const ctx=vm.createContext({window:win,Date:Clock});
  run(ctx,'arabic-shorts-data.js');
  run(ctx,'teacher-plan.js');
  return {win,values,awards,create:win.TeacherPlan.create,tomorrow(){day++;}};
}
function advance(plan,n){for(let i=0;i<n;i++)plan.next();return plan.current();}

test('shared read-only preview, fixed six encounters, back and refresh',()=>{
  const {create,win,values}=make();
  const plan=create('quran');
  assert.equal(plan.backAvailable(),false);
  assert.equal(plan.prev().clip,win.ArabicShorts.find(v=>v.id==='D02'));
  assert.equal(plan.progress(),'今天 0 / 3 词');
  assert.equal(values.size,0);
  for(let i=0;i<6;i++){
    const v=i?plan.next():plan.current();
    assert.equal(v.id,videos[i].id);
    assert.equal(v.turn,i<3?1:2);
    assert.ok(v.clip.latin&&v.guide&&v.scene);
  }
  assert.equal(plan.prev().id,'T05');
  const back=create('arabic');
  assert.equal(back.current().id,'T05');
  assert.equal(back.next().turn,2);
  assert.equal(back.current().id,'T06');
});

test('one reward per target word per day, only after active practice',()=>{
  const {create,awards,tomorrow}=make();
  const p=create('arabic');
  p.rate('known');
  p.heard();
  for(const score of [null,-1,101,NaN,'90',73])p.scored({score,reliable:true});
  p.scored({score:88,reliable:false});
  p.rate('again');
  assert.equal(awards.length,0);
  assert.match(p.rate('known'),/\+10 XP/);
  assert.doesNotMatch(p.scored({score:84,reliable:true}),/XP/);
  p.next();
  assert.match(p.scored({score:74,reliable:true}),/\+10 XP/);
  assert.equal(advance(p,2).focus,'谢谢');
  p.heard();
  assert.doesNotMatch(p.rate('known'),/XP/);
  const resume=create('quran');
  assert.equal(resume.progress(),'今天 2 / 3 词');
  assert.deepEqual(awards,[['arabic','teacher-T01',true],['arabic','teacher-T02',true]]);
  tomorrow();
  assert.equal(resume.progress(),'今天 0 / 3 词');
  resume.rate('known');
  assert.equal(awards.length,2);
  resume.heard();
  assert.match(resume.rate('known'),/XP/);
  assert.equal(resume.progress(),'今天 1 / 3 词');
});

test('spaced practice changes scene without adjacent words or repeat traps',()=>{
  for(const feedback of ['again','known','weak','skip']){
    const {create,values}=make(),p=create('arabic');
    const seen=new Set(),recent=[];
    for(let i=0;i<110;i++){
      const {focus,id}=p.current();
      assert.ok(!recent.includes(focus));
      seen.add(id);
      recent.push(focus);
      if(recent.length>2)recent.shift();
      if(feedback==='weak')p.scored({score:30,reliable:true});
      if(feedback==='again'||feedback==='known'){p.heard();p.rate(feedback);}
      p.next();
    }
    assert.equal(seen.size,videos.length,feedback);
    assert.ok(JSON.parse([...values.values()][0]).history.length<=36);
  }
  const p=make().create('quran');
  assert.equal(advance(p,6).id,'T07');
  p.rate('again');
  assert.equal(advance(p,3).id,'T22');
});

test('three strong distinct words unlock longer phrases sooner, noise is ignored',()=>{
  function afterSix(score,reliable){
    const p=make().create('arabic');
    for(let i=0;i<6;i++){
      p.scored({score,reliable});
      p.next();
    }
    return p.current();
  }
  assert.equal(afterSix(90,false).id,'T07');
  assert.equal(afterSix(43,true).clip.level,'sound');
  assert.notEqual(afterSix(82,true).clip.level,'sound');
});

test('save preferences without changing this scene, cancel without writing',async()=>{
  async function pick(interest,goal,save=true){
    const {create,win,values}=make();
    const dialog={
      addEventListener:(_,fn)=>{dialog.close=fn;},setAttribute(){},showModal(){},remove(){},
      querySelectorAll:()=>[{value:interest}],querySelector:()=>({value:goal})
    };
    win.document={createElement:()=>dialog,body:{append(){}}};
    const p=create('arabic');
    const pending=p.setup();
    dialog.returnValue=save?'save':'cancel';
    dialog.close();
    assert.equal(await pending,save);
    assert.equal(p.current().id,'T01');
    assert.equal(values.size,save?1:0);
    const q=create('quran');
    assert.equal(advance(q,5).id,'T06');
    return q.next().id;
  }
  assert.equal(await pick('business','listen'),'T19');
  assert.equal(await pick('travel','listen'),'T07');
  assert.equal(await pick('travel','speak'),'T11');
  assert.equal(await pick('social','speak'),'T09');
  assert.equal(await pick('business','listen',false),'T07');
});

test('storage and asset failures do not block the regular player',()=>{
  const {win,create}=make();
  Object.defineProperty(win,'localStorage',{get(){throw Error('disabled');}});
  assert.equal(create('quran').next().id,'T02');
  delete win.TeacherVideos;
  const plan=create('arabic');
  assert.equal(plan.current(),null);
  assert.equal(plan.next(),null);
});

test('published teacher index matches the spoken scripts and ships every video, word cut and cover',()=>{
  const ctx=vm.createContext({window:{}});
  run(ctx,'arabic-shorts-data.js');
  run(ctx,'assets/teacher/catalog.js');
  const {TeacherVideos,ArabicShorts}=ctx.window;
  const size=file=>fs.statSync(path.resolve(__dirname,'../assets',file)).size;
  assert.equal(TeacherVideos.length,videos.length);
  for(const [index,v] of TeacherVideos.entries()){
    for(const k of ['source','focus','scene','guide','id'])assert.equal(v[k],videos[index][k]);
    const clip=ArabicShorts.find(c=>c.id===v.source);
    assert.ok(clip?.source&&clip?.creator&&clip?.ar&&clip?.latin);
    assert.ok(v.intro>=3&&v.duration>=v.intro+clip.end-.1);
    assert.ok(size('teacher/'+v.id+'.mp4')>10000);
    assert.ok(size('arabic/shorts/'+v.source+'.jpg')>1024);
  }
  for(const c of ArabicShorts)assert.ok(size('voice/words/'+c.id+'.mp3')>1000);
});
