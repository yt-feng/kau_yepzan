(function(root,make){
  if(typeof module!=='undefined'&&module.exports)module.exports=make();
  else root.ArabicEar=make();
})(globalThis,()=>{
  'use strict';
  const key='tiktalk.arabic.v1';
  const levels=['sound','word','verse'];
  const defaults=level=>({rate:level==='verse'?1:.75,repeat:level==='verse'?1:3,gap:true});
  function read(storage,lessons){
    let raw;
    try{raw=JSON.parse(storage.getItem(key));}catch{}
    const valid=id=>lessons.some(l=>l.id===id);
    const level=levels.includes(raw?.level)?raw.level:null;
    const base=defaults(level);
    const ids=a=>Array.isArray(a)?[...new Set(a.filter(valid))]:[];
    return {
      level,last:valid(raw?.last)?raw.last:lessons[0].id,
      rate:[.75,1].includes(raw?.rate)?raw.rate:base.rate,
      repeat:[0,1,3,5].includes(raw?.repeat)?raw.repeat:base.repeat,
      gap:raw?.gap!==false,original:raw?.original===true,
      advance:raw?.advance===true&&raw.repeat!==0,
      saved:ids(raw?.saved),heard:ids(raw?.heard)
    };
  }
  function write(storage,state){
    try{storage.setItem(key,JSON.stringify(state));return true;}catch{return false;}
  }
  // An audio window is always relative to the verse. Consecutive sounds are
  // joined by playing one span of the original, not splicing phonemes.
  function windowFor(lesson,unit){
    let [a,b]=lesson.target;
    if(unit==='verse')return {unit,from:0,to:lesson.duration};
    if(Number.isInteger(unit))a=b=unit;
    return {unit,from:lesson.parts[a][0],to:lesson.parts[b][1]};
  }
  function plan(lesson,unit,repeat){
    const [a,b]=lesson.target;
    const units=unit==='sound'&&b>a?[...Array.from({length:b-a+1},(_,i)=>a+i),'word']:[unit==='sound'?'word':unit];
    const count=repeat||1;
    return units.flatMap(u=>Array.from({length:count},(_,i)=>({...windowFor(lesson,u),round:i+1})));
  }
  const gap=(seconds,shadow)=>shadow?Math.max(.95,Math.min(7,seconds+.4)):.28;
  function active(lesson,seconds){
    return lesson.parts.findIndex(([a,b])=>a<=seconds&&seconds<b);
  }
  function player(host){
    let ctx, voice, timer, animation, token=0;
    const buffers=new Map();
    function stop(){
      ++token;
      host.clearTimeout(timer);
      host.cancelAnimationFrame(animation);
      if(voice){
        voice.onended=null;
        voice.stop();
        voice.disconnect();
        voice=null;
      }
    }
    async function buffer(url){
      if(!buffers.has(url)){
        const p=host.fetch(url,host.AbortSignal?.timeout?{signal:host.AbortSignal.timeout(12000)}:{})
          .then(res=>{if(!res.ok)throw Error('audio');return res.arrayBuffer();})
          .then(bytes=>ctx.decodeAudioData(bytes));
        buffers.set(url,p);
        if(buffers.size>4)buffers.delete(buffers.keys().next().value);
        p.catch(()=>{if(buffers.get(url)===p)buffers.delete(url);});
      }
      return buffers.get(url);
    }
    async function play(lesson,unit,settings,ui){
      stop();
      const ticket=token,{rate,repeat,gap:shadow}=settings;
      const sequence=plan(lesson,unit,repeat);
      const url='assets/arabic/'+lesson.id+(rate===1?'':'-slow')+'.mp3';
      const fail=()=>{if(ticket===token){buffers.delete(url);stop();ui.error();}};
      try{
        ctx ||= new (host.AudioContext||host.webkitAudioContext)();
        const [,audio]=await Promise.all([ctx.resume(),buffer(url)]);
        if(ticket!==token)return;
        let index=0;
        function step(){
          if(ticket!==token)return;
          try{
            const entry=sequence[index], {from,to}=entry;
            const offset=from/rate;
            const duration=Math.min(audio.duration-offset,(to-from)/rate);
            if(!(duration>0))throw Error('empty');
            const node=voice=ctx.createBufferSource(),gain=ctx.createGain();
            node.buffer=audio;
            node.connect(gain);gain.connect(ctx.destination);
            const start=ctx.currentTime+.012;
            // Gentle edges on extracted consonants. The two tracks have equal pitch.
            gain.gain.setValueAtTime(0,start);
            gain.gain.linearRampToValueAtTime(1,start+.005);
            gain.gain.setValueAtTime(1,start+duration-.009);
            gain.gain.linearRampToValueAtTime(0,start+duration);
            function frame(){
              if(ticket!==token||node!==voice)return;
              const elapsed=Math.max(0,ctx.currentTime-start);
              ui.tick(active(lesson,from+elapsed*rate),Math.min(1,elapsed/duration));
              animation=host.requestAnimationFrame(frame);
            }
            node.onended=()=>{
              if(ticket!==token||node!==voice)return;
              host.cancelAnimationFrame(animation);
              node.disconnect();gain.disconnect();voice=null;
              const finished=++index===sequence.length;
              if(finished)index=0;
              ui.break(entry,shadow);
              if(ticket!==token)return;
              timer=host.setTimeout(()=>{
                if(ticket!==token)return;
                if(finished&&repeat)ui.done();else step();
              },gap(duration,shadow)*1000);
            };
            node.start(start,offset,duration);
            ui.start(entry);
            frame();
          }catch{fail();}
        }
        step();
      }catch{fail();}
    }
    return {play,stop};
  }
  return {key,levels,defaults,read,write,windowFor,plan,gap,active,player};
});
