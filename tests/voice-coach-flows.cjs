// The dialog, reference slicing, speech gate and tips run as shipped. No real
// microphone, playback, model downloads or inference take place in these tests.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function mount(t,overrides={}){
  const errors=[],vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e));
  const w=new JSDOM('<body></body>',{url:'https://tiktalk.ac/quran.html?lang=zh',
    pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:vc}).window;
  const $=s=>w.document.querySelector(s);
  const state={requests:[],permissions:0,tracks:[],plays:[],workers:[],outcomes:[]};
  const close=()=>$('#voiceCoach header button')?.click();
  t.after(()=>{close();w.close();assert.deepEqual(errors,[]);});
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.fetch=async(url,options)=>{
    state.requests.push({url,options});
    return {ok:true,arrayBuffer:async()=>new ArrayBuffer(0)};
  };
  w.AudioContext=class{
    constructor(){this.sampleRate=48000;this.audioWorklet={addModule:async src=>{state.module=src;}};}
    async resume(){}
    async close(){state.closed=true;}
    async decodeAudioData(){return {sampleRate:16000,getChannelData:()=>new Float32Array(48000)};}
    createBuffer(channels,length){return {length,copyToChannel(){}};}
    createBufferSource(){
      return {playbackRate:{},connect(){},start(){state.plays.push(this);},stop(){this.stopped=true;},disconnect(){}};
    }
    createMediaStreamSource(){return {connect(){},disconnect(){state.disconnected=true;}};}
  };
  w.navigator.mediaDevices={getUserMedia:async()=>{
    state.permissions++;
    if(state.permit)await state.permit();
    const track={stop(){this.stopped=true;}};
    state.tracks.push(track);
    return {getTracks:()=>[track]};
  }};
  w.AudioWorkletNode=class{
    constructor(){this.port={close(){this.closed=true;},postMessage(value){
      if(value==='finish')queueMicrotask(()=>this.onmessage?.({data:null}));
    }};state.port=this.port;}
    connect(){}
    disconnect(){}
  };
  w.Worker=class{
    constructor(src){this.src=src;state.workers.push(this);}
    postMessage(message){this.message=message;}
    send(data){this.onmessage({data});}
    terminate(){this.terminated=true;}
  };
  for(const name of ['experience','pronunciation-tips','voice-score','voice-coach'])
    w.eval(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'));
  const open=()=>w.VoiceCoach.open({lang:'ar',text:'شُكْرًا',latin:'shuk · ran',meaning:'谢谢',
    url:'assets/arabic/shorts/D02.mp4',from:1,to:2,onResult:out=>state.outcomes.push(out),...overrides});
  open();await tick();
  const rec=$('#vcRecord');
  const begin=async()=>{rec.click();await tick();};
  const record=async(silent=false)=>{
    await begin();
    assert.equal($('#vcPower').hidden,false);
    const data=new Float32Array(48000);
    if(!silent)data.fill(.07,9600,38400);
    state.port.onmessage({data});
    rec.click();await tick();
    return state.workers.at(-1);
  };
  return {w,$,state,rec,open,close,begin,record};
}

test('Voice • opening loads just the public example, denial and late permission never score',async t=>{
  const {w,$,state,open,begin,rec,close}=await mount(t);
  open();
  assert.equal(w.document.querySelectorAll('#voiceCoach').length,1);
  assert.equal(state.requests.length,1);
  assert.equal(state.requests[0].options.credentials,'omit');
  assert.equal(state.permissions,0);
  assert.equal($('#vcMeaning').textContent,'谢谢');
  assert.equal($('#vcLatin').textContent,'shuk · ran');
  state.permit=async()=>{throw new w.DOMException('Denied','NotAllowedError');};
  await begin();
  assert.match($('#vcStatus').textContent,/麦克风/);
  assert.equal(rec.disabled,false);
  for(const cancel of [()=>rec.click(),close]){
    let grant;
    state.permit=()=>new Promise(resolve=>{grant=resolve;});
    await begin();
    assert.match(rec.textContent,/取消/);
    cancel();grant();await tick();
    assert.ok(state.tracks.at(-1).stopped);
  }
  assert.equal(state.module,undefined);
  assert.equal(state.workers.length,0);
  assert.equal(state.outcomes.length,0);
  assert.ok(state.closed&&state.requests[0].options.signal.aborted);
  assert.equal($('#voiceCoach'),null);
});

test('Voice • rejects silence, compares in memory, shows a Chinese cue and replays both voices',async t=>{
  const {$,state,record,close}=await mount(t);
  await record(true);
  assert.equal(state.workers.length,0);
  assert.match($('#vcStatus').textContent,/未计分/);
  const worker=await record();
  assert.match(state.module,/voice-mic\.js/);
  assert.match(worker.src,/voice-worker\.js/);
  assert.equal(worker.message.pcm.length,16000);
  assert.equal(worker.message.reference.length,16000);
  assert.ok(state.port.closed&&state.disconnected&&state.tracks.every(track=>track.stopped));
  worker.send({fraction:.56});
  assert.match($('#vcStatus').textContent,/56%/);
  worker.send({result:{score:41,reliable:true,results:[{index:0,status:'retry',score:41,selfStart:.2,selfEnd:.8}]}});
  assert.ok(worker.terminated);
  assert.equal(state.outcomes.length,1);
  assert.equal(state.outcomes[0].score,41);
  assert.equal(state.outcomes[0].issues,1);
  assert.match($('.vc-retry').textContent,/舌头中部/);
  $('.vc-retry button').click();
  assert.ok(state.plays[0].playbackRate.value<1);
  $('#vcMine').click();
  assert.ok(state.plays[0].stopped);
  assert.equal(state.plays[1].buffer.length,16000);
  close();
  assert.ok(state.plays[1].stopped&&state.closed);
  assert.equal(state.requests.length,1);
});

test('Voice • recitation reports a word to practise, isolated retries cannot alter full-line difficulty',async t=>{
  const {$,state,record}=await mount(t,{text:'إِنَّ مَعَ',surah:94,ayah:6,
    latin:'Inna maʿa',tokens:['Inna','maʿa'],times:[0,500]});
  const line=await record();
  assert.equal(line.message.surah,94);
  assert.equal(line.message.reference,null);
  line.send({result:{recitation:true,correct:1,verified:2,score:50,reliable:true,results:[
    {index:1,status:'match'},{index:0,status:'retry',reason:'missing_shadda'}]}});
  assert.match($('#vcStatus').textContent,/1 \/ 2/);
  const issue=$('#vcFeedback section');
  assert.match(issue.textContent,/Inna.*叠音.*鼻音/);
  issue.querySelector('button:last-child').click();
  assert.equal($('#vcLatin').textContent,'Inna');
  const word=await record();
  assert.equal(word.message.surah,null);
  assert.equal(word.message.reference.length,8000);
  word.send({result:{score:90,reliable:true,results:[{index:0,status:'match',score:90}]}});
  assert.match($('#vcStatus').textContent,/90/);
  assert.equal(state.outcomes.length,1);
  assert.equal(state.outcomes[0].score,50);
});

test('Voice • hiding releases the mic, uncertain and late worker responses never affect difficulty',async t=>{
  const {w,$,state,begin,record}=await mount(t);
  await begin();
  Object.defineProperty(w.document,'hidden',{configurable:true,value:true});
  w.document.dispatchEvent(new w.Event('visibilitychange'));
  assert.ok(state.tracks[0].stopped&&state.port.closed);
  Object.defineProperty(w.document,'hidden',{configurable:true,value:false});
  const uncertain=await record();
  uncertain.send({result:{score:0,reliable:false}});
  assert.match($('#vcStatus').textContent,/未计分/);
  const pending=await record();
  w.dispatchEvent(new w.Event('pagehide'));
  assert.ok(pending.terminated&&state.closed);
  pending.send({result:{score:90,reliable:true,results:[]}});
  assert.equal(state.outcomes.length,0);
  assert.equal($('#voiceCoach'),null);
});

test('Voice • use a small word recording and fall back to the exact movie cut if unavailable',async t=>{
  const {w,open,close,state,$}=await mount(t,{key:'D02'});
  close();
  w.ArabicShorts=[{id:'D02',start:1,end:2,ar:'شُكْرًا',latin:'shuk · ran'}];
  const requests=[];
  let fail=false;
  w.fetch=async url=>{
    requests.push(url);
    return {ok:!(fail&&url.endsWith('.mp3')),arrayBuffer:async()=>url};
  };
  w.AudioContext.prototype.decodeAudioData=async url=>({sampleRate:16000,getChannelData:()=>new Float32Array(url.endsWith('.mp3')?16000:48000)});
  for(const blocked of [false,true]){
    fail=blocked;
    open();await tick();
    assert.equal($('#vcSample').disabled,false);
    $('#vcSample').click();
    assert.equal(state.plays.at(-1).buffer.length,16000);
    close();
  }
  assert.deepEqual(requests,['assets/voice/words/D02.mp3','assets/voice/words/D02.mp3','assets/arabic/shorts/D02.mp4']);
  assert.equal(state.permissions,0);
});
