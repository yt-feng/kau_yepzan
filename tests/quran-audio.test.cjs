const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'..','quran-audio.js'),'utf8');
const surahs='assets/quran/OD-099.mp3', dua='assets/quran/OD-121.mp3';
const response=url=>({ok:true,arrayBuffer:async()=>({url})});
function pending(){
  let resolve,reject;
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}

// Control decode, resume and playback time independently, without timers or a browser.
function setup({fetch=response,decode,resume,webkit=false}={}){
  const contexts=[],sources=[],requests=[],decodes=[],events=[];
  class AudioContext {
    constructor(){
      this.destination={};
      this.currentTime=10;
      contexts.push(this);
    }
    async resume(){return resume?.();}
    async decodeAudioData(bytes){
      decodes.push(bytes.url);
      if(decode)return decode(bytes);
      return {url:bytes.url,duration:bytes.url===surahs?92.065958:20.314833};
    }
    createBufferSource(){
      const node={
        playbackRate:{value:1},stops:0,disconnects:0,
        connect(target){this.target=target;},
        start(...args){this.args=args;},
        stop(){this.stops++;},
        disconnect(){this.disconnects++;}
      };
      sources.push(node);
      return node;
    }
  }
  const w={fetch:async url=>{requests.push(url);return fetch(url);}};
  w[webkit?'webkitAudioContext':'AudioContext']=AudioContext;
  w.window=w;
  vm.runInNewContext(code,w,{filename:'quran-audio.js'});
  const voice=w.quranVoice();
  const play=(name,url=surahs,from=25.45,to=29.58,rate=1)=>voice.play(url,from,to,rate,{
    start:()=>events.push(name+' start'),end:()=>events.push(name+' end'),
    error:e=>events.push(name+' error '+e.message)
  });
  return {voice,play,contexts,sources,requests,decodes,events};
}

test('an ayah plays at its recording offset for exactly its own duration, independent of frame updates',async()=>{
  const {voice,play,contexts,sources,events}=setup();
  assert.equal(voice.position(),null);
  await play('113:1',surahs,25.45,29.58,0.75);
  const [ctx]=contexts,[node]=sources;
  assert.equal(node.target,ctx.destination);
  assert.equal(node.playbackRate.value,0.75);
  assert.deepEqual(node.args,[0,25.45,29.58-25.45]);
  assert.equal(voice.position(),25.45);
  ctx.currentTime+=2;
  assert.equal(voice.position(),26.95);
  ctx.currentTime+=20;
  assert.equal(voice.position(),29.58);
  node.onended();
  assert.equal(node.disconnects,1);
  assert.equal(voice.position(),null);
  assert.deepEqual(events,['113:1 start','113:1 end']);
});

test('successive clips reuse one decoded recording, clamp its rounded end and silence stale end events',async()=>{
  const {voice,play,contexts,sources,requests,decodes,events}=setup({webkit:true});
  await play('113:1');
  const old=sources[0],lateEnd=old.onended;
  await play('114:6',surahs,87.04,92.066);
  assert.equal(old.stops,1);
  assert.equal(old.disconnects,1);
  assert.equal(old.onended,null);
  assert.equal(contexts.length,1);
  assert.deepEqual(requests,[surahs]);
  assert.deepEqual(decodes,[surahs]);
  assert.equal(sources[1].buffer,old.buffer);
  assert.deepEqual(sources[1].args,[0,87.04,92.065958-87.04]);
  lateEnd();
  assert.equal(voice.position(),87.04);
  assert.equal(sources[1].disconnects,0);
  sources[1].onended();
  assert.deepEqual(events,['113:1 start','114:6 start','114:6 end']);
});

test('only the newest request starts when two verses share an in-flight fetch and decode',async()=>{
  const gate=pending();
  const {play,sources,requests,decodes,events}=setup({fetch:()=>gate.promise});
  const first=play('113:1'),second=play('114:1',surahs,55.72,62.62);
  assert.equal(sources.length,0);
  gate.resolve(response(surahs));
  await Promise.all([first,second]);
  assert.deepEqual(requests,[surahs]);
  assert.deepEqual(decodes,[surahs]);
  assert.equal(sources.length,1);
  assert.deepEqual(sources[0].args,[0,55.72,62.62-55.72]);
  assert.deepEqual(events,['114:1 start']);
});

test('late decode or late rejection of the previous recording cannot interrupt a newer prayer',async()=>{
  for(const fails of [false,true]){
    const gate=pending(),started=pending();
    const {voice,play,events,sources}=setup({decode:({url})=>{
      if(url===dua)return {url,duration:20};
      started.resolve();
      return gate.promise;
    }});
    const first=play('113:1');
    await started.promise;
    await play('dua',dua,0,20);
    if(fails)gate.reject(new Error('bad audio'));
    else gate.resolve({url:surahs,duration:92});
    await first;
    assert.equal(sources.length,1);
    assert.equal(sources[0].buffer.url,dua);
    assert.equal(sources[0].stops,0);
    assert.equal(voice.position(),0);
    sources[0].onended();
    assert.deepEqual(events,['dua start','dua end']);
  }
});

test('pause during context resume cancels playback and later reuses the loaded buffer',async()=>{
  const gate=pending();
  const {voice,play,events,sources,requests}=setup({resume:()=>gate.promise});
  const first=play('opening');
  voice.stop();
  gate.resolve();
  await first;
  assert.equal(sources.length,0);
  assert.deepEqual(events,[]);
  assert.equal(voice.position(),null);
  await play('retry');
  assert.deepEqual(events,['retry start']);
  assert.deepEqual(requests,[surahs]);
});

test('repeated pause detaches the playing source once and can resume from the saved offset',async()=>{
  const {voice,play,contexts,sources,events}=setup();
  await play('opening');
  contexts[0].currentTime++;
  const position=voice.position(),lateEnd=sources[0].onended;
  voice.stop();
  voice.stop();
  lateEnd();
  assert.equal(voice.position(),null);
  assert.equal(sources[0].stops,1);
  assert.equal(sources[0].disconnects,1);
  assert.equal(sources[0].onended,null);
  await play('resume',surahs,position,29.58);
  assert.deepEqual(sources[1].args,[0,26.45,29.58-26.45]);
  assert.deepEqual(events,['opening start','resume start']);
});

test('failed HTTP responses and failed decodes evict their cache entry for a clean retry',async()=>{
  let attempt=0;
  const {voice,play,requests,decodes,sources,events}=setup({
    fetch:url=>++attempt===1?{ok:false}:response(url),
    decode:()=>{if(attempt===2)throw new Error('decode failed');return {duration:92};}
  });
  await play('http');
  await play('decode');
  assert.equal(sources.length,0);
  assert.equal(voice.position(),null);
  await play('retry');
  assert.deepEqual(events,['http error Missing audio','decode error decode failed','retry start']);
  assert.deepEqual(requests,[surahs,surahs,surahs]);
  assert.deepEqual(decodes,[surahs,surahs]);
  assert.equal(sources.length,1);
});

test('a blocked AudioContext can resume on the next gesture without another fetch',async()=>{
  let blocked=true;
  const {voice,play,requests,sources,events}=setup({
    resume:()=>{if(blocked)throw new Error('gesture required');}
  });
  await play('blocked');
  assert.equal(voice.position(),null);
  assert.equal(sources.length,0);
  blocked=false;
  await play('gesture');
  assert.deepEqual(events,['blocked error gesture required','gesture start']);
  assert.deepEqual(requests,[surahs]);
});

test('empty or out-of-bounds clips fail before creating a source and leave valid audio cached',async()=>{
  const {voice,play,requests,sources,events}=setup();
  await play('empty',surahs,29.58,29.58);
  await play('past',surahs,93,94);
  assert.equal(sources.length,0);
  assert.equal(voice.position(),null);
  await play('valid');
  assert.deepEqual(events,['empty error Invalid segment','past error Invalid segment','valid start']);
  assert.deepEqual(requests,[surahs]);
});

test('stream fallback, cancellation, and chapter position for separate ayah files',async()=>{
  const calls=[],events=[],buffers=[];
  const first='https://everyayah.com/data/Alafasy_128kbps/002001.mp3';
  const w={QuranCatalog:[{id:'2',verseFiles:true,audio:first,cues:[{n:1,start:0,end:5},{n:2,start:5,end:11}]}],
    navigator:{connection:{saveData:true}},fetch:async(url,opts)=>{
      calls.push(url);
      assert.equal(opts.referrerPolicy,'no-referrer');assert.equal(opts.credentials,'omit');
      if(url.startsWith('https://everyayah.com/'))return {ok:false};
      return response(url);
    }};
  w.AudioContext=class{
    constructor(){this.currentTime=0;}
    async resume(){}
    async decodeAudioData({url}){return {duration:url.endsWith('002001.mp3')?5:6};}
    createBufferSource(){const node={playbackRate:{},connect(){},start(...args){this.args=args;},stop(){},disconnect(){}};buffers.push(node);return node;}
  };
  w.window=w;
  vm.runInNewContext(code,w);
  const v=w.quranVoice(),cb={start:()=>events.push('start'),end:()=>events.push('end'),error:e=>assert.fail(e)};
  await v.play(first,3,11,1,cb);
  assert.equal(calls[1],'https://verses.quran.com/Alafasy/mp3/002001.mp3');
  assert.deepEqual(buffers[0].args,[0,3,2]);
  buffers[0].onended();
  assert.equal(v.position(),5);
  await new Promise(setImmediate);
  assert.deepEqual(buffers[1].args,[0,0,6]);
  assert.deepEqual(events,['start']);
  buffers[1].onended();
  assert.deepEqual(events,['start','end']);
  await v.play(first,7,11,1,cb);
  assert.deepEqual(buffers[2].args,[0,2,4]);
  const late=buffers[2].onended;v.stop();late();
  assert.equal(v.position(),null);assert.deepEqual(events,['start','end','start']);
});
